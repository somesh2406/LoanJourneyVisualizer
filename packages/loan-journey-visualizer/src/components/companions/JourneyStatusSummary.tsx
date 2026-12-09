import { useMemo } from 'react';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { ErrorState } from '../shared/ErrorState';
import { Root } from '../shared/Root';
import { useJourneyModel } from '../shared/useJourneyModel';
import { useNow } from '../shared/useNow';
import type { CommonProps } from '../types';
import { SummaryContent } from './SummaryContent';

export interface JourneyStatusSummaryProps extends CommonProps {
  /** Called when the user activates the current stage link. */
  onStageSelect?: (stageId: string) => void;
  /** Show process metadata (definition, version, lanes, systems). Default true. */
  showMetadata?: boolean;
}

/** "Where is it?" summary: current stage and activity, owner, system, waiting reason, neighbours. */
export function JourneyStatusSummary(props: JourneyStatusSummaryProps) {
  const reducedMotion = useReducedMotion(props.motion);
  const now = useNow(props.now);
  const { model, validation } = useJourneyModel(props.data, props.onValidationError);
  const format = useMemo(() => ({ ...(props.locale ? { locale: props.locale } : {}), ...(props.timeZone ? { timeZone: props.timeZone } : {}) }), [props.locale, props.timeZone]);
  const theme = props.theme ?? 'dark';
  if (!model) {
    const fb = props.errorFallback;
    return (
      <Root theme={theme} reducedMotion={reducedMotion} className={props.className} style={props.style}>
        {fb !== undefined ? (typeof fb === 'function' ? fb(validation.errors) : fb) : <ErrorState issues={validation.errors} compact />}
      </Root>
    );
  }
  return (
    <Root theme={theme} reducedMotion={reducedMotion} className={`ljv-panel ljv-summary${props.className ? ` ${props.className}` : ''}`} style={props.style}>
      <SummaryContent model={model} format={format} now={now} showMetadata={props.showMetadata ?? true} {...(props.onStageSelect ? { onSelectStage: props.onStageSelect } : {})} />
    </Root>
  );
}
