# Technology decisions

Each choice was weighed against the brief: production-grade, small, framework-agnostic data, no host coupling, accessible and fast.

| Concern | Decision | Rejected alternatives | Why |
|---|---|---|---|
| Graph rendering | Custom DOM cards + one SVG connector layer + CSS-transform camera | React Flow / XYFlow, D3-zoom, canvas/WebGL | The layout is a fixed swimlane grid, not a free-form graph editor. React Flow would add a sizeable dependency with its own state store and styling, and an editor-oriented interaction model. DOM cards keep semantics and focus. Canvas/WebGL would lose both. |
| Animation | CSS transitions/keyframes, `requestAnimationFrame` for the camera tween, SVG `pathLength` draws, CSS `offset-path` pulses | Motion (Framer Motion), GSAP | The motion needed (camera easing, connector draw, pulses, drawer slide) is covered by the platform. A motion library would be the largest dependency, and reduced-motion handling is simpler when all motion lives in one stylesheet. |
| Dialogs / focus | Small internal `Dialog` (portal, focus trap, Escape, focus restore, scroll lock, exit animation) | Radix UI, Headless UI, `<dialog>` | One component with three placements. Radix would add several packages for it. Native `<dialog>` top-layer and animation behaviour still varies across supported browsers. |
| Validation | Hand-written validator + JSON Schema generated from the TS types (ts-json-schema-generator, build-time) + Ajv in tests only | Zod / Valibot / Ajv at runtime | Zero runtime dependencies. The validator also checks referential rules no schema can express. Messages can be precise and never echo payload values. Parity with the schema is tested. |
| Icons | Internal SVG icon set | lucide-react | About 30 icons are needed. The original prototype depended on all of lucide. |
| Charts | Internal SVG ring + HTML bars (table semantics) | Recharts, Chart.js | Two simple figures. A table with bars doubles as the accessible data view. |
| Styling | One stylesheet, every selector under `.ljv-root`, tokens as custom properties, light/dark/auto blocks | CSS-in-JS, Tailwind, CSS modules | No runtime style injection, no global CSS, CSP friendly. Hosts theme with plain custom properties. |
| Build | Vite library mode (ESM, React external) + `tsc` declarations, separate `style.css` | tsup, Rollup by hand | Vite is already in the repo. ESM-only matches React 18/19 tooling. CSS stays a separate import, so there are no side effects on import. |
| Fixtures | Subpath export `./fixtures` | Bundled in the main entry | Keeps sample data out of production bundles unless imported. |
| Tests | Vitest + Testing Library (jsdom), Ajv schema parity, Playwright against the packed tarball | Jest, Cypress | One toolchain with Vite. Playwright exercises the real build in a real browser, including mobile emulation. |
| Fonts | Inter and JetBrains Mono via `--ljv-font-*` tokens; the host loads them (the showcase self-hosts via @fontsource) | Bundling font files in the SDK | Hosts usually have a font policy. Shipping fonts would add well over 100 kB (the showcase's Latin subsets alone are ~175 kB woff2) and requests the host did not ask for. |

## Constraints held
- Runtime dependencies: **none** (React and React DOM are peers).
- No network access, storage or telemetry. No `innerHTML`.
- Strict TypeScript (`strict`, `noUncheckedIndexedAccess`); no disabled checks.
