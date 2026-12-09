import { forwardRef, useMemo, useRef, useState } from 'react';
import { useContainerSize } from '../hooks/useContainerSize';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { JourneyCard } from './card/JourneyCard';
import { JourneyCompact } from './compact/JourneyCompact';
import { JourneyFull } from './full/JourneyFull';
import { Dialog } from './shared/Dialog';
import { ErrorState } from './shared/ErrorState';
import { Root } from './shared/Root';
import { useJourneyModel } from './shared/useJourneyModel';
import { useNow } from './shared/useNow';
import type { JourneyVisualizerHandle, LoanJourneyVisualizerProps } from './types';

/**
 * Journey visualization. Validates `data`, then renders the requested variant.
 *
 * ```tsx
 * <LoanJourneyVisualizer data={data} variant="full" theme="dark" onStageSelect={(s) => …} />
 * ```
 */
export const LoanJourneyVisualizer = forwardRef<JourneyVisualizerHandle, LoanJourneyVisualizerProps>(function LoanJourneyVisualizer(props, ref) {
  const theme = props.theme ?? 'dark';
  const reducedMotion = useReducedMotion(props.motion);
  const now = useNow(props.now);
  const format = useMemo(() => ({ ...(props.locale ? { locale: props.locale } : {}), ...(props.timeZone ? { timeZone: props.timeZone } : {}) }), [props.locale, props.timeZone]);
  const { model, validation } = useJourneyModel(props.data, props.onValidationError);

  const variant = props.variant ?? 'full';
  const measureRef = useRef<HTMLDivElement>(null);
  const size = useContainerSize(measureRef, variant === 'auto');
  const [fullOpen, setFullOpen] = useState(false);

  if (!model) {
    const fb = props.errorFallback;
    return (
      <Root theme={theme} reducedMotion={reducedMotion} className={props.className} style={props.style}>
        {fb !== undefined ? (typeof fb === 'function' ? fb(validation.errors) : fb) : <ErrorState issues={validation.errors} compact={variant === 'card'} />}
      </Root>
    );
  }

  const common = { model, theme, reducedMotion, format, now, className: props.className, style: props.style };

  if (variant === 'card') {
    return (
      <>
        <JourneyCard {...common} onOpen={props.onOpenFullView ?? (() => setFullOpen(true))} />
        {!props.onOpenFullView && (
          <Dialog open={fullOpen} onClose={() => setFullOpen(false)} title={model.data.context?.title ?? model.data.definition.name} subtitle={model.data.context?.reference ?? model.data.execution.instanceId} theme={theme} reducedMotion={reducedMotion} placement="full">
            <JourneyFull {...props} {...common} className={undefined} style={undefined} height="100%" />
          </Dialog>
        )}
      </>
    );
  }

  const compactBelow = props.compactBelow ?? 640;
  if (variant === 'auto') {
    const useCompact = size.width > 0 && size.width < compactBelow;
    return (
      <div ref={measureRef} className="ljv-auto">
        {size.width === 0 ? null : useCompact ? <JourneyCompact {...props} {...common} /> : <JourneyFull ref={ref} {...props} {...common} />}
      </div>
    );
  }
  if (variant === 'compact') return <JourneyCompact {...props} {...common} />;
  return <JourneyFull ref={ref} {...props} {...common} />;
});
