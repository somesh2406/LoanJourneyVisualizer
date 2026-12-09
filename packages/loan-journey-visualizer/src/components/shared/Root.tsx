import { forwardRef, type CSSProperties, type HTMLAttributes, type ReactNode } from 'react';

export type ThemeMode = 'dark' | 'light' | 'auto';

export interface RootProps extends HTMLAttributes<HTMLDivElement> {
  theme?: ThemeMode;
  reducedMotion?: boolean;
  children?: ReactNode;
  style?: CSSProperties;
}

/** Scoping root: every SDK surface renders inside one, so tokens never leak into the host. */
export const Root = forwardRef<HTMLDivElement, RootProps>(function Root({ theme = 'dark', reducedMotion = false, className, children, ...rest }, ref) {
  return (
    <div ref={ref} className={`ljv-root${className ? ` ${className}` : ''}`} data-theme={theme} data-motion={reducedMotion ? 'reduced' : 'full'} {...rest}>
      {children}
    </div>
  );
});
