# @loan-journey-visualizer/sdk

> Production-ready, framework-agnostic React visualization SDK for loan origination journeys, operational swimlanes, progressive sub-activity disclosure, and animated execution replay.

[![npm version](https://img.shields.io/badge/version-1.0.0-blue.svg)](package.json)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-blue.svg)](tsconfig.json)
[![Tests](https://img.shields.io/badge/tests-32%20passed-brightgreen.svg)](tests/)

---

## 1. What the SDK Does

* **Swimlane Process Visualization:** Renders multi-role operational swimlanes (Field Officer, Branch Manager, Credit Underwriter, Automated Systems) with status badges and guidelines.
* **Dynamic Curved Transitions:** Generates SVG cubic bezier transitions between stages with status-driven arrow styling (completed, active, pending).
* **Rework & Clarification Cycles:** Visualizes backward clarification loops (e.g., return from Underwriting to Branch/Field) with attempt counters and pulsing indicators.
* **Policy Termination Branches:** Visualizes rejection drop-off paths with terminal status badges.
* **Progressive Disclosure:** Supports expandable/collapsible sub-activities inside complex stages (e.g. Credit Underwriting score checks, bureau pulls, FOIR calculation).
* **Animated Step Replay:** Plays back the actual historical execution path (`actualPath`) with auto-centering camera tracking across both X and Y axes.
* **Accessible Details Modal:** Internal, accessible dialog with keyboard focus trap, Escape key dismiss, and focus restoration to inspect stage/activity metadata.
* **Responsive Variants:** Offers full horizontal swimlane canvas, container-aware auto mode, and compact card stepper.
* **Zero Tailwind Dependency:** Distributed with isolated, namespaced CSS (`ljv-*`) and CSS variables (`--ljv-*`).

---

## 2. What It Intentionally Does Not Do

* Does **not** include the original application's System View or system topology diagram.
* Does **not** make network requests or authenticate users (the host application fetches data and passes it as props).
* Does **not** embed an iframe or require a separate visualization server runtime.
* Does **not** provide a workflow designer or journey builder (it is a visualizer for backend-defined workflows).
* Does **not** depend on or leak Tailwind CSS classes into the host application.

---

## 3. Installation

```bash
# npm
npm install @loan-journey-visualizer/sdk

# yarn
yarn add @loan-journey-visualizer/sdk

# pnpm
pnpm add @loan-journey-visualizer/sdk
```

### Peer Dependencies
* `react`: `^18.0.0 || ^19.0.0`
* `react-dom`: `^18.0.0 || ^19.0.0`

---

## 4. CSS Import

The SDK provides an isolated stylesheet. Import it once in your app:

```tsx
import '@loan-journey-visualizer/sdk/style.css';
```

---

## 5. Quick Start Example

```tsx
import React from 'react';
import {
  LoanJourneyVisualizer,
  LoanJourneyData,
} from '@loan-journey-visualizer/sdk';
import '@loan-journey-visualizer/sdk/style.css';

export function LoanDetails({ journeyData }: { journeyData: LoanJourneyData }) {
  return (
    <div style={{ width: '100%', height: '750px' }}>
      <LoanJourneyVisualizer
        data={journeyData}
        variant="full"
        theme="dark"
        replayEnabled={true}
        detailsMode="modal"
        onStageSelect={(stage, runtime) => {
          console.log('Selected stage:', stage.id, runtime?.status);
        }}
      />
    </div>
  );
}
```

---

## 6. Public Component API Reference

```tsx
export interface LoanJourneyVisualizerProps {
  data: LoanJourneyData;
  variant?: 'full' | 'compact' | 'auto';
  theme?: 'dark' | 'light' | 'auto';
  replayEnabled?: boolean;
  replaySpeed?: number;
  detailsMode?: 'modal' | 'none';
  initialSelectedId?: string;
  onStageSelect?: (stage: StageDefinition, runtime?: StageRuntimeState) => void;
  onActivitySelect?: (stage: StageDefinition, activity: ActivityDefinition, runtime?: ActivityRuntimeState) => void;
  onSelectionChange?: (selected: SelectedItemDetails | null) => void;
  errorFallback?: (errors: ValidationError[]) => React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
  ariaLabel?: string;
}
```

---

## 7. Data Contract Specification

The visualizer enforces a versioned JSON schema (`schemaVersion: "1.0.0"`). It separates process definition from execution instance:

```ts
export interface LoanJourneyData {
  schemaVersion: '1.0.0';
  journey: {
    id: string;
    name: string;
    version: string;
    swimlanes: SwimlaneDefinition[];
    stages: StageDefinition[];
  };
  instance: {
    instanceId: string;
    applicationId: string;
    overallStatus: 'COMPLETED' | 'IN_PROGRESS' | 'PENDING' | 'SENT_BACK' | 'REJECTED';
    currentStageId: string;
    currentActivityId?: string;
    stageInstances: Record<string, StageRuntimeState>;
    activityInstances?: Record<string, ActivityRuntimeState>;
    actualPath: string[]; // ['lead_creation', 'credit_underwriting:uw_bureau_report', ...]
    clarificationHistory?: ClarificationCycle[];
  };
}
```

For full contract specifications and validation rules, see [docs/data-contract.md](../../docs/data-contract.md).

---

## 8. Variants & Responsive Web Behavior

* **`variant="full"`:** Multi-lane horizontal canvas with drag-to-pan, zoom in/out, fit-to-view, and fullscreen toggle.
* **`variant="compact"`:** Vertical responsive stepper list with step indicators, status badges, and expandable checklist.
* **`variant="auto"`:** Evaluates container width in real time via `ResizeObserver`; switches dynamically to compact mode when width drops below `768px`.

---

## 9. Replay Controls

Clicking **Replay Journey** animates the borrower's actual path step-by-step:
* Cycles sequentially through `instance.actualPath`.
* Smoothly moves the camera to center the active node in both horizontal and vertical axes.
* Pulsing highlight ring on the active card.
* Replay controls: Play, Pause, Resume, Step, and configurable speed (`replaySpeed`, default `700ms`).
* Respects `prefers-reduced-motion` to prevent motion sickness.

---

## 10. Theming & CSS Custom Properties

Override tokens on your parent wrapper to match your brand:

```css
.my-custom-theme {
  --ljv-accent-primary: #0052cc;
  --ljv-status-completed: #00875a;
  --ljv-bg-card: #ffffff;
  --ljv-font-sans: 'Inter', sans-serif;
}
```

See [docs/customization.md](../../docs/customization.md) for the complete list of tokens.

---

## 11. Error Handling

Invalid payloads do not crash the application. If validation fails, the component renders an accessible error banner detailing the mismatched properties, or invokes your custom `errorFallback`:

```tsx
<LoanJourneyVisualizer
  data={untrustedData}
  errorFallback={(errors) => (
    <div className="error-box">
      <h4>Workflow data incompatible ({errors.length} errors)</h4>
    </div>
  )}
/>
```

---

## 12. Local Development & Verification

```bash
# Run all unit, contract, and component tests
npm run test

# Build SDK package
npm run build
```

---

## 13. License

Apache-2.0
