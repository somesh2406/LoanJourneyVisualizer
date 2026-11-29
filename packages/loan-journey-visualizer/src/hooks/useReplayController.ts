import { useState, useEffect, useRef, useCallback } from 'react';

export type ReplayState = 'idle' | 'playing' | 'paused' | 'completed';

export interface UseReplayControllerOptions {
  actualPath: string[];
  replaySpeed?: number;
  onStepChange?: (stepIndex: number, token: string) => void;
  onComplete?: () => void;
}

export function useReplayController({
  actualPath,
  replaySpeed = 700,
  onStepChange,
  onComplete,
}: UseReplayControllerOptions) {
  const [state, setState] = useState<ReplayState>('idle');
  const [stepIndex, setStepIndex] = useState<number>(-1);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stepIndexRef = useRef<number>(-1);
  stepIndexRef.current = stepIndex;

  const totalSteps = actualPath.length;
  const totalStepsRef = useRef<number>(totalSteps);
  totalStepsRef.current = totalSteps;

  const actualPathRef = useRef<string[]>(actualPath);
  actualPathRef.current = actualPath;

  const onStepChangeRef = useRef(onStepChange);
  onStepChangeRef.current = onStepChange;

  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const currentToken = stepIndex >= 0 && stepIndex < totalSteps ? actualPath[stepIndex] : null;

  // Stop & reset replay when actualPath changes (e.g., when switching loans)
  useEffect(() => {
    clearTimer();
    setState('idle');
    setStepIndex(-1);
  }, [actualPath, clearTimer]);

  // Clean up timer on unmount
  useEffect(() => {
    return () => {
      clearTimer();
    };
  }, [clearTimer]);

  // Advance to next step with pure state updates and isolated side effects
  const stepNext = useCallback(() => {
    const next = stepIndexRef.current + 1;
    if (next >= totalStepsRef.current) {
      clearTimer();
      setState('completed');
      onCompleteRef.current?.();
      return;
    }
    setStepIndex(next);
    onStepChangeRef.current?.(next, actualPathRef.current[next]);
  }, [clearTimer]);

  const startReplay = useCallback(() => {
    clearTimer();
    if (totalStepsRef.current === 0) return;

    setState('playing');
    setStepIndex(0);
    onStepChangeRef.current?.(0, actualPathRef.current[0]);

    timerRef.current = setInterval(() => {
      const next = stepIndexRef.current + 1;
      if (next >= totalStepsRef.current) {
        clearTimer();
        setState('completed');
        onCompleteRef.current?.();
        return;
      }
      setStepIndex(next);
      onStepChangeRef.current?.(next, actualPathRef.current[next]);
    }, replaySpeed);
  }, [clearTimer, replaySpeed]);

  const pauseReplay = useCallback(() => {
    clearTimer();
    setState('paused');
  }, [clearTimer]);

  const resumeReplay = useCallback(() => {
    if (stepIndexRef.current >= totalStepsRef.current - 1) {
      startReplay();
      return;
    }
    clearTimer();
    setState('playing');
    timerRef.current = setInterval(() => {
      const next = stepIndexRef.current + 1;
      if (next >= totalStepsRef.current) {
        clearTimer();
        setState('completed');
        onCompleteRef.current?.();
        return;
      }
      setStepIndex(next);
      onStepChangeRef.current?.(next, actualPathRef.current[next]);
    }, replaySpeed);
  }, [clearTimer, replaySpeed, startReplay]);

  const restartReplay = useCallback(() => {
    startReplay();
  }, [startReplay]);

  const stopReplay = useCallback(() => {
    clearTimer();
    setState('idle');
    setStepIndex(-1);
  }, [clearTimer]);

  const isNodeActive = useCallback(
    (stageId: string, activityId?: string): boolean => {
      if (state === 'idle' || stepIndex < 0 || !currentToken) return false;
      if (activityId) {
        return currentToken === `${stageId}:${activityId}`;
      }
      return currentToken === stageId || currentToken.startsWith(`${stageId}:`);
    },
    [state, stepIndex, currentToken]
  );

  return {
    state,
    stepIndex,
    currentToken,
    totalSteps,
    isPlaying: state === 'playing',
    isPaused: state === 'paused',
    isCompleted: state === 'completed',
    isIdle: state === 'idle',
    startReplay,
    pauseReplay,
    resumeReplay,
    restartReplay,
    stopReplay,
    stepNext,
    isNodeActive,
  };
}
