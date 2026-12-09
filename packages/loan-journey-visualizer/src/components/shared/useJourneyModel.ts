import { useEffect, useMemo } from 'react';
import type { JourneyData } from '../../core/contract/types';
import { buildJourneyModel, type JourneyModel } from '../../core/model/model';
import { validateJourneyData, type ValidationResult } from '../../core/validation/validate';

export interface ModelResult {
  model: JourneyModel | null;
  validation: ValidationResult;
}

// Payload objects are treated as immutable: the same object always yields the same model,
// so several components fed with one payload validate and build it once.
const cache = new WeakMap<object, ModelResult>();

export function getJourneyModel(data: unknown): ModelResult {
  if (typeof data === 'object' && data !== null) {
    const hit = cache.get(data);
    if (hit) return hit;
  }
  const validation = validateJourneyData(data);
  const result: ModelResult = { model: validation.valid && validation.data ? buildJourneyModel(validation.data) : null, validation };
  if (typeof data === 'object' && data !== null) cache.set(data, result);
  return result;
}

export function useJourneyModel(data: JourneyData | unknown, onValidationError?: (result: ValidationResult) => void): ModelResult {
  const result = useMemo(() => getJourneyModel(data), [data]);
  useEffect(() => {
    if (!result.validation.valid) onValidationError?.(result.validation);
    // Report once per payload; the callback identity is intentionally not a dependency.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result]);
  return result;
}
