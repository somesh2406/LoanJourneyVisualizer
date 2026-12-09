import { forwardRef, memo, useImperativeHandle, useRef, type PointerEvent } from 'react';
import type { JourneyLayout } from '../../core/layout/layout';
import type { CameraView } from '../../hooks/useCamera';
import type { SceneDisplay } from './display';

export interface MinimapHandle {
  /** Updates the viewport rectangle; called from the camera frame callback (no React render). */
  update(view: CameraView, viewport: { width: number; height: number }): void;
}

const W = 184;
const H = 96;

export const Minimap = memo(
  forwardRef<MinimapHandle, { layout: JourneyLayout; display: SceneDisplay; onNavigate: (worldX: number, worldY: number) => void }>(function Minimap({ layout, display, onNavigate }, ref) {
    const rectRef = useRef<SVGRectElement>(null);
    const s = Math.min(W / layout.width, H / layout.height);
    const w = layout.width * s;
    const h = layout.height * s;

    useImperativeHandle(
      ref,
      () => ({
        update(view, vp) {
          const r = rectRef.current;
          if (!r) return;
          const x = (-view.x / view.zoom) * s;
          const y = (-view.y / view.zoom) * s;
          r.setAttribute('x', x.toFixed(1));
          r.setAttribute('y', y.toFixed(1));
          r.setAttribute('width', ((vp.width / view.zoom) * s).toFixed(1));
          r.setAttribute('height', ((vp.height / view.zoom) * s).toFixed(1));
        },
      }),
      [s],
    );

    const nav = (e: PointerEvent<SVGSVGElement>) => {
      const b = e.currentTarget.getBoundingClientRect();
      onNavigate((e.clientX - b.left) / s, (e.clientY - b.top) / s);
    };

    return (
      <div className="ljv-minimap" data-ljv-nopan="" data-ljv-nowheel="" aria-hidden="true">
        <svg
          width={w}
          height={h}
          viewBox={`0 0 ${w} ${h}`}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            nav(e);
          }}
          onPointerMove={(e) => {
            if (e.buttons & 1) nav(e);
          }}
        >
          {layout.lanes.map((l) => (
            <rect key={l.id} x={0} y={l.y * s} width={w} height={l.h * s} className={l.index % 2 ? 'ljv-mm-lane ljv-mm-lane--odd' : 'ljv-mm-lane'} />
          ))}
          {[...layout.stages.values()].map((b) => (
            <rect key={b.stageId} x={b.x * s} y={b.y * s} width={Math.max(2, b.w * s)} height={Math.max(2, b.h * s)} rx={1.5} className="ljv-mm-node" data-tone={display.ghost(b.stageId) ? 'ghost' : display.stageStatus(b.stageId).tone} />
          ))}
          <rect ref={rectRef} className="ljv-mm-view" rx={2} />
        </svg>
      </div>
    );
  }),
);
