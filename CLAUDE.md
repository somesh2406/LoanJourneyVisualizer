# LoanJourneyVisualizer — Project Instructions

Work exclusively on prod-readiness.

## Project structure
- `examples/react-demo/`: Showcase app and Playwright tests; consumes the packed SDK.
- `packages/loan-journey-visualizer/`: Primary reusable SDK.
- `docs/`: Product and technical documentation.
- `packages/loan-journey-visualizer/schema/`: Data contracts and schemas.

## Engineering priorities
1. Correctness before appearance.
2. Canvas interaction and rendering performance.
3. Responsive UX and accessibility.
4. SDK API stability and distribution.
5. Maintainability and documentation.

## Engineering rules
- Strict TypeScript.
- Avoid unnecessary dependencies.
- Preserve existing public APIs unless a change is justified.
- Never silently swallow errors.
- Never disable tests or compiler checks to obtain a passing build.
- Avoid unnecessary abstractions and large rewrites.
- Keep SDK code independent of the host application.
- Avoid global CSS and global mutable state.
- Clean up event listeners, observers and animation frames.
- Verify behavior rather than assuming it works.

## Git safety
- Work only on `production-readiness`.
- Never commit to main.
- Never force-push.
- Preserve existing user changes.
- Never commit secrets or dependency directories.
- Review the complete diff before committing.

## Context efficiency
- Inspect only files relevant to the current task.
- Avoid repeatedly reading unchanged files.
- Do not print entire source files or large dependency/build outputs.
- Prefer concise test summaries.
- Delegate independent read-only investigations when beneficial.
- Record completed work, decisions, test results and remaining tasks in `docs/production-readiness/progress.md`.
- Before context compaction or ending a session, update the progress file.
- On resuming, read the progress file and inspect Git status before continuing.

## Verification
- Run relevant tests after each meaningful change.
- Run full builds before final delivery.
- Report actual test results and distinguish existing failures from newly introduced failures.
- Never claim unverified functionality works.j