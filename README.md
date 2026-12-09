# Loan Journey Visualizer

A React SDK that shows where a loan application (or any staged business process) is, how it got there, and what happened on the way. It renders swimlanes, the executed path, rework loops, rejections, replay, a timeline and evidence-based insights.

| Path | What it is |
|---|---|
| [`packages/loan-journey-visualizer`](packages/loan-journey-visualizer) | **The SDK** (`@loan-journey-visualizer/sdk`): components, data contract, validator, JSON Schema, tests. Start with its [README](packages/loan-journey-visualizer/README.md). |
| [`examples/react-demo`](examples/react-demo) | Showcase app that installs the packed SDK tarball like an external consumer would. It also holds the Playwright browser tests. |
| [`docs/`](docs) | Product and technical documentation. |
| `src/` | The original prototype application, kept for reference. Its features are catalogued in [`docs/legacy-feature-inventory.md`](docs/legacy-feature-inventory.md). |

## Quick start

```bash
# SDK: install, then typecheck, test, build and run the SSR check
cd packages/loan-journey-visualizer
npm install
npm run verify

# Showcase: packs the SDK, installs the tarball, starts the app
cd ../../examples/react-demo
npm install
npm run setup
npm run dev            # http://localhost:5175
npm run test:e2e       # Playwright (desktop + mobile projects)
```

All people, companies, amounts and identifiers in fixtures and the showcase are fictional.

## Documentation
- [Component API](docs/component-api.md) · [Data contract](docs/data-contract.md) · [Integration](docs/integration.md) · [Troubleshooting](docs/troubleshooting.md)
- [Customization](docs/customization.md) · [Design system](docs/design-system.md) · [Animation and replay](docs/animation-and-replay.md)
- [Accessibility](docs/accessibility.md) · [Performance](docs/performance.md)
- [Architecture](docs/architecture.md) · [Technology decisions](docs/technology-decisions.md) · [Legacy feature inventory](docs/legacy-feature-inventory.md)
- [Changelog and 1.x migration](packages/loan-journey-visualizer/CHANGELOG.md) · [Production-readiness log](docs/production-readiness/progress.md)

## Original prototype (`src/`)
Requires Node.js.
1. `npm install`
2. Set `GEMINI_API_KEY` in `.env.local`.
3. `npm run dev` serves it at http://localhost:3000.
