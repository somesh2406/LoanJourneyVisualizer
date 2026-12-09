import type { ReactElement, SVGProps } from 'react';
import type { SystemIcon } from '../../core/contract/types';

/** Internal icon set (24-unit grid, 1.75 stroke). Decorative: always aria-hidden. */
type P = SVGProps<SVGSVGElement> & { size?: number };

function Svg({ size = 16, children, ...rest }: P & { children: ReactElement | ReactElement[] }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" {...rest}>
      {children}
    </svg>
  );
}

export const IconExpand = (p: P) => (<Svg {...p}><path d="M7 15l5 5 5-5" /><path d="M7 9l5-5 5 5" /></Svg>);
export const IconCollapse = (p: P) => (<Svg {...p}><path d="M7 20l5-5 5 5" /><path d="M7 4l5 5 5-5" /></Svg>);
export const IconPlus = (p: P) => (<Svg {...p}><path d="M12 5v14" /><path d="M5 12h14" /></Svg>);
export const IconMinus = (p: P) => (<Svg {...p}><path d="M5 12h14" /></Svg>);
export const IconFit = (p: P) => (<Svg {...p}><path d="M4 9V5a1 1 0 0 1 1-1h4" /><path d="M15 4h4a1 1 0 0 1 1 1v4" /><path d="M20 15v4a1 1 0 0 1-1 1h-4" /><path d="M9 20H5a1 1 0 0 1-1-1v-4" /><rect x="8.5" y="8.5" width="7" height="7" rx="1.5" /></Svg>);
export const IconTarget = (p: P) => (<Svg {...p}><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3" /></Svg>);
export const IconPlay = (p: P) => (<Svg {...p}><path d="M7 4.5v15a1 1 0 0 0 1.5.86l12-7.5a1 1 0 0 0 0-1.72l-12-7.5A1 1 0 0 0 7 4.5z" fill="currentColor" stroke="none" /></Svg>);
export const IconPause = (p: P) => (<Svg {...p}><rect x="6" y="4.5" width="4" height="15" rx="1" fill="currentColor" stroke="none" /><rect x="14" y="4.5" width="4" height="15" rx="1" fill="currentColor" stroke="none" /></Svg>);
export const IconPrev = (p: P) => (<Svg {...p}><path d="M18 5.5v13a.8.8 0 0 1-1.2.7L8 13a1.2 1.2 0 0 1 0-2l8.8-6.2a.8.8 0 0 1 1.2.7z" fill="currentColor" stroke="none" /><path d="M6 5v14" /></Svg>);
export const IconNext = (p: P) => (<Svg {...p}><path d="M6 5.5v13a.8.8 0 0 0 1.2.7L16 13a1.2 1.2 0 0 0 0-2L7.2 4.8A.8.8 0 0 0 6 5.5z" fill="currentColor" stroke="none" /><path d="M18 5v14" /></Svg>);
export const IconRestart = (p: P) => (<Svg {...p}><path d="M3 12a9 9 0 1 0 3-6.7" /><path d="M3 4v5h5" /></Svg>);
export const IconReplay = (p: P) => (<Svg {...p}><path d="M4 12a8 8 0 1 0 2.3-5.6" /><path d="M4 4v4h4" /><path d="M10.5 9.2v5.6a.5.5 0 0 0 .76.43l4.4-2.8a.5.5 0 0 0 0-.86l-4.4-2.8a.5.5 0 0 0-.76.43z" fill="currentColor" stroke="none" /></Svg>);
export const IconFullscreen = (p: P) => (<Svg {...p}><path d="M8 3H5a2 2 0 0 0-2 2v3" /><path d="M21 8V5a2 2 0 0 0-2-2h-3" /><path d="M3 16v3a2 2 0 0 0 2 2h3" /><path d="M16 21h3a2 2 0 0 0 2-2v-3" /></Svg>);
export const IconExitFullscreen = (p: P) => (<Svg {...p}><path d="M8 3v3a2 2 0 0 1-2 2H3" /><path d="M21 8h-3a2 2 0 0 1-2-2V3" /><path d="M3 16h3a2 2 0 0 1 2 2v3" /><path d="M16 21v-3a2 2 0 0 1 2-2h3" /></Svg>);
export const IconClose = (p: P) => (<Svg {...p}><path d="M18 6L6 18" /><path d="M6 6l12 12" /></Svg>);
export const IconChevronDown = (p: P) => (<Svg {...p}><path d="M6 9l6 6 6-6" /></Svg>);
export const IconChevronRight = (p: P) => (<Svg {...p}><path d="M9 6l6 6-6 6" /></Svg>);
export const IconChevronLeft = (p: P) => (<Svg {...p}><path d="M15 6l-6 6 6 6" /></Svg>);
export const IconArrowRight = (p: P) => (<Svg {...p}><path d="M5 12h14" /><path d="M13 6l6 6-6 6" /></Svg>);
export const IconLoop = (p: P) => (<Svg {...p}><path d="M17 2l4 4-4 4" /><path d="M3 11v-1a4 4 0 0 1 4-4h14" /><path d="M7 22l-4-4 4-4" /><path d="M21 13v1a4 4 0 0 1-4 4H3" /></Svg>);
export const IconUser = (p: P) => (<Svg {...p}><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></Svg>);
export const IconBot = (p: P) => (<Svg {...p}><rect x="4" y="8" width="16" height="12" rx="3" /><path d="M12 4v4" /><circle cx="9" cy="14" r="1" fill="currentColor" /><circle cx="15" cy="14" r="1" fill="currentColor" /></Svg>);
export const IconClock = (p: P) => (<Svg {...p}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></Svg>);
export const IconLegend = (p: P) => (<Svg {...p}><circle cx="6" cy="7" r="2" /><circle cx="6" cy="17" r="2" /><path d="M11 7h9" /><path d="M11 17h9" /></Svg>);
export const IconInfo = (p: P) => (<Svg {...p}><circle cx="12" cy="12" r="9" /><path d="M12 11v5" /><path d="M12 7.5v.5" /></Svg>);
export const IconLocate = (p: P) => (<Svg {...p}><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></Svg>);
export const IconLayers = (p: P) => (<Svg {...p}><path d="M12 3l9 5-9 5-9-5 9-5z" /><path d="M3 13l9 5 9-5" /></Svg>);
export const IconAlert = (p: P) => (<Svg {...p}><path d="M10.3 3.9L2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" /><path d="M12 9v4" /><path d="M12 17v.5" /></Svg>);
export const IconSidebar = (p: P) => (<Svg {...p}><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M9 4v16" /></Svg>);
export const IconMap = (p: P) => (<Svg {...p}><rect x="3" y="5" width="18" height="14" rx="2" /><rect x="12" y="11" width="6" height="5" rx="1" /></Svg>);

const SYSTEM_ICONS: Record<SystemIcon, (p: P) => ReactElement> = {
  mobile: (p) => (<Svg {...p}><rect x="7" y="2.5" width="10" height="19" rx="2.2" /><path d="M11 18.5h2" /></Svg>),
  web: (p) => (<Svg {...p}><rect x="2.5" y="4" width="19" height="14" rx="2" /><path d="M2.5 8h19" /><path d="M9 21h6" /></Svg>),
  engine: (p) => (<Svg {...p}><circle cx="12" cy="12" r="3" /><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1" /></Svg>),
  core: (p) => (<Svg {...p}><ellipse cx="12" cy="5.5" rx="7.5" ry="2.8" /><path d="M4.5 5.5v13c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8v-13" /><path d="M4.5 12c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8" /></Svg>),
  database: (p) => (<Svg {...p}><ellipse cx="12" cy="5.5" rx="7.5" ry="2.8" /><path d="M4.5 5.5v13c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8v-13" /></Svg>),
  signature: (p) => (<Svg {...p}><path d="M3 17c3-1 4-6 6-6s-1 7 2 7 3-4 5-4 2 2 5 2" /><path d="M3 21h18" /></Svg>),
  bank: (p) => (<Svg {...p}><path d="M3 9.5L12 4l9 5.5" /><path d="M5 10v8M9.5 10v8M14.5 10v8M19 10v8" /><path d="M3 20.5h18" /></Svg>),
  api: (p) => (<Svg {...p}><path d="M8 7l-5 5 5 5" /><path d="M16 7l5 5-5 5" /><path d="M14 4l-4 16" /></Svg>),
  person: (p) => <IconUser {...p} />,
  generic: (p) => (<Svg {...p}><rect x="4" y="4" width="16" height="16" rx="3" /><path d="M9 9h6v6H9z" /></Svg>),
};

export function SystemIconGlyph({ icon, ...p }: P & { icon?: string | undefined }) {
  const C = (icon && SYSTEM_ICONS[icon as SystemIcon]) || SYSTEM_ICONS.generic;
  return <C {...p} />;
}
