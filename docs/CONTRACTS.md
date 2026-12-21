# CleanLens — Technical Contracts & Monorepo Architecture

**Version:** 1.0.0  
**Source of Truth:** Strict contract for all isolated sub-agents. Do not deviate from exported names, types, file paths, or invariants without updating this file first.  
**Language Rule:** All TypeScript code, identifiers, file paths, and comments MUST be in **English**. User-facing Ukrainian copy is strictly carried in `*Uk` fields and UI modules.

---

## 1. Environment & Monorepo Layout

### 1.1. Verified Local Environment
- **Node.js:** `v22.24.0`
- **Package Manager:** `npm` `10.9.9` (`pnpm` is NOT installed on this machine; use **npm workspaces**).
- **Git:** `2.56.0.windows.2`
- **Windows PowerShell ExecutionPolicy Pitfall:** Local PowerShell policy blocks `npm.ps1`. On Windows PowerShell, ALL npm commands MUST invoke **`npm.cmd`** (e.g., `npm.cmd install`, `npm.cmd run test`, `npm.cmd run typecheck`, `npm.cmd run build`). Never assume bare `npm` works in PowerShell.

### 1.2. Workspace Directory Tree
```text
kpi/
├── package.json                        # Root npm workspaces config ("packages/*")
├── tsconfig.base.json                  # Shared strict TypeScript compiler options
├── README.md                           # Ukrainian project overview & jury guide
├── docs/
│   ├── SPEC.md                         # Product spec, science grounding, 8 patterns, flows
│   ├── CONTRACTS.md                    # This file (single source of truth)
│   └── TASKS.md                        # Clean-room task breakdown & ownership
└── packages/
    ├── core/                           # @cleanlens/core — zero runtime dependencies
    │   ├── package.json
    │   ├── tsconfig.json
    │   ├── vitest.config.ts
    │   └── src/
    │       ├── index.ts                # Public barrel export
    │       ├── types.ts                # Strict contracts defined in Section 2
    │       ├── constants.ts            # DATA_IGNORE_ATTR, DATA_NEUTRALIZED_ATTR, thresholds
    │       ├── taxonomy.ts             # Brignull + Mathur et al. (2019) + Kahneman metadata
    │       ├── scoring.ts              # Risk score & RiskLevel calculation
    │       ├── utils/
    │       │   ├── color.ts            # CSS color parsing, alpha compositing, WCAG 2.1 contrast
    │       │   ├── dom.ts              # Ignore checks, visibility, selector builder, text utils
    │       │   └── price.ts            # Multi-currency parser (UAH/₴/грн, $, €) & delta math
    │       ├── neutralize/
    │       │   └── actions.ts          # Reversible NeutralizeAction builders for all 8 patterns
    │       ├── rules/
    │       │   ├── index.ts            # Registry of all 8 HeuristicRules
    │       │   ├── visualInterference.ts
    │       │   ├── fakeUrgency.ts
    │       │   ├── fakeScarcity.ts
    │       │   ├── fakeSocialProof.ts
    │       │   ├── preselection.ts
    │       │   ├── hiddenCosts.ts
    │       │   ├── confirmshaming.ts
    │       │   └── obstruction.ts
    │       ├── engine.ts               # CleanLensEngine class
    │       └── __tests__/              # Vitest + jsdom unit & integration tests
    ├── web-demo/                       # @cleanlens/web-demo — React 19 + Vite 6 + Tailwind v4
    │   ├── package.json
    │   ├── tsconfig.json
    │   ├── vite.config.ts
    │   ├── index.html
    │   └── src/
    │       ├── main.tsx
    │       ├── App.tsx
    │       ├── index.css
    │       ├── components/             # Inspector, ScientificCard, BadgeOverlay, ScoreGauge, etc.
    │       ├── scenarios/              # DarkShop UA full showcase + focused views + HTML lab presets
    │       └── utils/                  # HTML sanitizer for live lab & JSON report download
    └── extension/                      # @cleanlens/extension — Manifest V3 Chrome Extension
        ├── package.json
        ├── tsconfig.json
        ├── vite.config.ts
        ├── manifest.json               # MV3 manifest (copied to dist/manifest.json)
        ├── popup.html
        ├── icons/                      # Valid PNG icons (16, 48, 128)
        └── src/
            ├── shared/
            │   └── messages.ts         # ExtensionMessage / ExtensionResponse / ExtensionUiState
            ├── background/
            │   └── serviceWorker.ts    # Action badge updates & tab state relay
            ├── content/
            │   ├── index.ts            # Engine runner + Shadow DOM <cleanlens-overlay> host
            │   └── overlayStyles.ts    # Isolated CSS string injected into ShadowRoot
            └── popup/
                ├── main.ts             # Ukrainian popup UI controller (or React entry)
                └── popup.css
```

### 1.3. Package Dependency Boundaries
- `@cleanlens/core`: **zero runtime dependencies**. Dev dependencies: `typescript`, `vitest`, `jsdom`, `@types/jsdom`.
- `@cleanlens/web-demo`: depends on `@cleanlens/core` (workspace `*`), `react`, `react-dom`, `lucide-react`; dev: `vite`, `@vitejs/plugin-react`, `tailwindcss`, `@tailwindcss/vite`, `typescript`, `@types/react`, `@types/react-dom`.
- `@cleanlens/extension`: depends on `@cleanlens/core` (workspace `*`); dev: `vite`, `typescript`, `@types/chrome`.
- Cross-imports from `web-demo` into `extension` or vice versa are **strictly forbidden**. Both consume ONLY the public exports of `@cleanlens/core`.

---

## 2. Strict TypeScript Contracts (`packages/core/src/types.ts`)

```ts
export type PatternType =
  | 'visual-interference'
  | 'fake-urgency'
  | 'fake-scarcity'
  | 'fake-social-proof'
  | 'preselection'
  | 'hidden-costs'
  | 'confirmshaming'
  | 'obstruction';

export type BrignullCategory =
  | 'Misdirection'
  | 'Urgency'
  | 'Scarcity'
  | 'Social Proof'
  | 'Sneaking'
  | 'Obstruction';

export type Severity = 'low' | 'medium' | 'high';

export type ConfidenceLevel = 'low' | 'medium' | 'high';

export type RiskLevel = 'clean' | 'low' | 'moderate' | 'high';

export interface ScientificMetadata {
  /** Exact Harry Brignull / deceptive.design taxonomy name (English). */
  brignullName: string;
  /** Exact Harry Brignull category (English). */
  brignullCategory: BrignullCategory;
  /** Short Ukrainian display title for UI badges and cards. */
  titleUk: string;
  /** Concise Ukrainian explanation of how the pattern manipulates users. */
  shortDescriptionUk: string;
  /** Daniel Kahneman (2011) cognitive bias name (English + optional Ukrainian gloss). */
  cognitiveBiasName: string;
  /** System 1 fast/automatic trigger description in Ukrainian. */
  system1TriggerUk: string;
  /** System 2 analytical "cooling question" prompt in Ukrainian. */
  system2PromptUk: string;
  /** Verified empirical fact from Mathur et al. (2019) in Ukrainian. */
  mathurFactUk: string;
  /** Full academic citation reference string. */
  mathurCitation: string;
}

export interface TelemetryMetric {
  key: string;
  labelUk: string;
  value: string | number | boolean;
  unit?: string;
  severityHint?: Severity;
}

export interface ElementRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

export interface ElementSnapshot {
  selector: string;
  tagName: string;
  textPreview: string;
  rect: ElementRect;
}

/**
 * Strictly JSON-serializable representation of a detected dark pattern.
 * DOM references MUST NOT be stored here; retrieve live nodes via
 * `CleanLensEngine.getElement(pattern.id)`.
 */
export interface DetectedPattern {
  id: string;
  ruleId: string;
  type: PatternType;
  severity: Severity;
  /** Normalized numeric confidence score in [0, 1]. */
  confidence: number;
  confidenceLevel: ConfidenceLevel;
  selector: string;
  elementTag: string;
  textPreview: string;
  summaryUk: string;
  telemetry: TelemetryMetric[];
  scientific: ScientificMetadata;
  neutralizable: boolean;
  neutralized: boolean;
  detectedAt: number;
  confirmedByObserver: boolean;
}

export interface ScanOptions {
  /** Root container to scan; defaults to `document.body`. */
  root?: HTMLElement | Document;
  /** Enable live MutationObserver updates after initial scan. */
  observeMutations?: boolean;
  /** Sampling debounce interval for MutationObserver updates in ms. */
  observerSampleMs?: number;
  /** Attribute marking nodes ignored by CleanLens. Defaults to `'data-cleanlens-ignore'`. */
  ignoreAttribute?: string;
}

/**
 * Strictly JSON-serializable scan result suitable for Chrome Extension
 * messaging and downloadable JSON audit reports.
 */
export interface ScanResult {
  scanId: string;
  timestamp: number;
  url: string;
  durationMs: number;
  /** Score (0-100) across all detected patterns regardless of neutralization. */
  rawScore: number;
  /** Score (0-100) across currently active (non-neutralized) patterns. */
  activeScore: number;
  /** Derived from `activeScore`. */
  riskLevel: RiskLevel;
  totalCount: number;
  neutralizedCount: number;
  countsByType: Record<PatternType, number>;
  countsByCategory: Record<BrignullCategory, number>;
  patterns: DetectedPattern[];
}

export interface RuleContext {
  root: HTMLElement;
  doc: Document;
  win: Window;
  isIgnored(el: Element): boolean;
  getSelector(el: Element): string;
}

export interface RuleDetectionMatch {
  element: HTMLElement;
  relatedElements?: HTMLElement[];
  /** Confidence in [0, 1]. */
  confidence: number;
  severity: Severity;
  summaryUk: string;
  telemetry: TelemetryMetric[];
  confirmedByObserver?: boolean;
  /** Internal structured metadata passed to NeutralizeAction.apply(). */
  meta?: Record<string, unknown>;
}

export interface HeuristicRule {
  id: string;
  type: PatternType;
  defaultSeverity: Severity;
  detect(ctx: RuleContext): RuleDetectionMatch[];
  /**
   * Optional temporal observer hook (used by fake-urgency, fake-scarcity,
   * fake-social-proof). Returns a cleanup function.
   */
  observe?(
    ctx: RuleContext,
    onUpdate: (matches: RuleDetectionMatch[]) => void
  ): () => void;
}

export type NeutralizeRollback = () => void;

export interface NeutralizeAction {
  patternId: string;
  type: PatternType;
  descriptionUk: string;
  apply(
    target: HTMLElement,
    matchMeta?: Record<string, unknown>
  ): NeutralizeRollback;
  rollback: NeutralizeRollback;
}

export interface NeutralizeResult {
  patternId: string;
  applied: boolean;
  descriptionUk: string;
  error?: string;
}

export interface EngineState {
  lastScan: ScanResult | null;
  isObserving: boolean;
  fairModeEnabled: boolean;
  neutralizedIds: string[];
}

export interface CleanLensReport {
  tool: 'CleanLens';
  version: '1.0.0';
  exportedAt: string;
  scan: ScanResult;
  citations: {
    brignull: string;
    mathur2019: string;
    kahneman2011: string;
  };
}
```

---

## 3. `CleanLensEngine` Public API Contract (`packages/core/src/engine.ts`)

```ts
export interface CleanLensEngineOptions extends ScanOptions {
  /** Override rule registry (primarily for unit testing). Defaults to all 8 rules. */
  rules?: HeuristicRule[];
}

export declare class CleanLensEngine {
  constructor(options?: CleanLensEngineOptions);

  /** Runs synchronous detection across all registered rules and returns a JSON-serializable ScanResult. */
  scan(overrideOptions?: ScanOptions): ScanResult;

  /**
   * Starts MutationObserver (DOM changes + rule-level temporal hooks).
   * Calls `onChange` whenever the ScanResult changes (debounced).
   */
  startObserving(onChange: (result: ScanResult) => void): void;

  /** Stops all MutationObservers and rule-level temporal timers. */
  stopObserving(): void;

  /** Applies reversible neutralization for a single pattern ID. */
  neutralize(patternId: string): NeutralizeResult;

  /** Restores a single previously neutralized pattern ID. */
  restore(patternId: string): NeutralizeResult;

  /** Neutralizes all currently active patterns and enables Fair Mode. */
  neutralizeAll(): NeutralizeResult[];

  /** Restores all neutralized patterns and disables Fair Mode. */
  restoreAll(): NeutralizeResult[];

  /** Resolves the live DOM element for a pattern ID from the engine's internal map. */
  getElement(patternId: string): HTMLElement | null;

  /** Returns a JSON-serializable snapshot of engine state. */
  getState(): EngineState;

  /** Serializes the latest scan and academic citations into a formatted JSON audit report string. */
  exportReportJson(): string;

  /** Stops observers, clears internal element/action maps, and releases references. */
  destroy(): void;
}
```

### 3.1. Public Barrel Exports (`packages/core/src/index.ts`)
All consumers (`@cleanlens/web-demo`, `@cleanlens/extension`, external tests) MUST import exclusively from `@cleanlens/core`:

```ts
export * from './types.js';
export * from './constants.js';
export { SCIENTIFIC_TAXONOMY } from './taxonomy.js';
export {
  computeScanScore,
  classifyRiskLevel,
  createEmptyCountsByType,
  createEmptyCountsByCategory,
} from './scoring.js';
export { neutralizePattern } from './neutralize/actions.js';
export { CleanLensEngine } from './engine.js';
```

Exact helper signatures:
- `SCIENTIFIC_TAXONOMY: Record<PatternType, ScientificMetadata>`
- `classifyRiskLevel(score: number): RiskLevel`
- `createEmptyCountsByType(): Record<PatternType, number>`
- `createEmptyCountsByCategory(): Record<BrignullCategory, number>`
- `computeScanScore(patterns: Pick<DetectedPattern, 'severity' | 'confidence' | 'neutralized'>[]): { rawScore: number; activeScore: number; riskLevel: RiskLevel }`
- `neutralizePattern(type: PatternType, target: HTMLElement, matchMeta?: Record<string, unknown>): NeutralizeAction`

---

## 4. Shared Constants (`packages/core/src/constants.ts`)

```ts
export const DATA_IGNORE_ATTR = 'data-cleanlens-ignore';
export const DATA_NEUTRALIZED_ATTR = 'data-cleanlens-neutralized';
export const DATA_PATTERN_BADGE_ATTR = 'data-cleanlens-annotation';

export const SEVERITY_WEIGHTS = {
  high: 22,
  medium: 14,
  low: 8,
} as const;

export const RISK_THRESHOLDS = {
  cleanMax: 0,
  lowMax: 29,
  moderateMax: 59,
} as const;

export const DETECTION_THRESHOLDS = {
  visualAreaRatioMin: 1.6,
  visualContrastDeltaMin: 2.0,
  wcagAaNormalText: 4.5,
  suppressedOpacityMax: 0.78,
  hiddenCostDeltaPercentMin: 5,
  obstructionFontSizeMaxPx: 12,
  obstructionContrastMax: 3.5,
  obstructionOpacityMax: 0.72,
  scarcityStockMin: 1,
  scarcityStockMax: 9,
} as const;
```

---

## 5. Critical Engineering Invariants (Anti-Pitfall Contracts)

1. **Strict Self-Exclusion:**  
   Every node matching `[data-cleanlens-ignore="true"]` or inside an ancestor with `[data-cleanlens-ignore="true"]` MUST be ignored by every `HeuristicRule` and by `MutationObserver`. All CleanLens UI chrome, badge overlays, injected neutral annotations, and the Chrome Extension Shadow DOM host (`<cleanlens-overlay data-cleanlens-ignore="true">`) MUST carry `data-cleanlens-ignore="true"`.

2. **Neutralized Ledger Preservation (No Disappearing Rollbacks):**  
   When a pattern is neutralized, the engine:
   - stamps `target.setAttribute('data-cleanlens-neutralized', patternId)`;
   - keeps the `NeutralizeAction` rollback callback in an internal `Map<string, NeutralizeAction>`;
   - keeps the `DetectedPattern` entry in `lastScan.patterns` across subsequent `scan()` calls with `neutralized: true` (preventing duplicate re-detection while neutralized).  
   Therefore, `activeScore` cleanly drops to `0` while `rawScore`, `totalCount`, `neutralizedCount`, and individual/global **restore** toggles remain accurate.

3. **Zero Demo-Specific Coupling in `@cleanlens/core`:**  
   Rules MUST NOT query demo-specific IDs, classes, or attributes (e.g., `.darkshop-*`, `#demo-*`). Detection MUST rely solely on DOM structure, computed styles, geometry, WCAG 2.1 luminance math, price parsing, form `defaultChecked` / `aria-checked` state, multilingual (Ukrainian + English) semantic cues, and `MutationObserver` telemetry.

4. **Real Event Dispatch on `preselection` Neutralization & Rollback:**  
   Neutralizing `preselection`:
   - for `input[type="checkbox"]`: sets `el.checked = false` and dispatches `new Event('input', { bubbles: true })` and `new Event('change', { bubbles: true })`;
   - for `[role="switch"]`: updates `aria-checked="false"` (and triggers click fallback only if an explicit switch listener is needed) and dispatches bubbling `input`/`change`.  
   Rollback restores the original checked state and re-dispatches `input`/`change` so React/vanilla checkout totals recalculate dynamically in both directions.

5. **Strict JSON Serializability Boundary:**  
   `DetectedPattern`, `ScanResult`, `EngineState`, and `CleanLensReport` MUST contain ZERO DOM nodes, Window references, or functions. Live element handles reside exclusively inside `CleanLensEngine`'s private `Map<string, HTMLElement>`, accessed via `engine.getElement(patternId)`.

6. **Determinism & Pattern ID Stability:**  
   Pattern IDs MUST be deterministic within a page state (e.g., derived from `${type}:${selector}` hash/slug) so React list keys, badge overlays, neutralized ledgers, and `ExtensionMessage` updates stay stable across observer re-scans.

7. **Safe HTML Rendering in Web Demo Lab:**  
   The custom HTML lab in `@cleanlens/web-demo` MUST strip `<script>`, `<iframe>`, `<object>`, `<embed>`, and inline `on*` event attributes before injecting user HTML into the live sandbox container, ensuring zero arbitrary JS execution while preserving all DOM/CSS/form structures for live scanning.

8. **Verified Citations Only:**  
   `packages/core/src/taxonomy.ts` MUST contain only the verified Mathur et al. (2019) figures documented in `docs/SPEC.md` (~11K shopping sites, ~53K product pages, 1,818 instances, 1,254 sites / ~11.1%, 15 types, 7 categories, 22 third-party entities, 632 low-stock / 581 sites, 393 countdown timers / 361 sites, 140 deceptive timers, 313 activity notifications / 264 sites, 169 confirmshaming). No fabricated numbers.

---

## 6. Chrome Extension Messaging Protocol (`packages/extension/src/shared/messages.ts`)

```ts
import type { NeutralizeResult, ScanResult } from '@cleanlens/core';

export interface ExtensionUiState {
  scan: ScanResult | null;
  fairModeEnabled: boolean;
  highlightsVisible: boolean;
  supportedPage: boolean;
  unsupportedReasonUk?: string;
}

export type ExtensionMessage =
  | { type: 'CLEANLENS_GET_STATE' }
  | { type: 'CLEANLENS_RESCAN' }
  | { type: 'CLEANLENS_SET_FAIR_MODE'; enabled: boolean }
  | { type: 'CLEANLENS_TOGGLE_PATTERN'; patternId: string; neutralize: boolean }
  | { type: 'CLEANLENS_SET_HIGHLIGHTS'; visible: boolean }
  | { type: 'CLEANLENS_FOCUS_PATTERN'; patternId: string }
  | { type: 'CLEANLENS_STATE_UPDATED'; state: ExtensionUiState };

export type ExtensionResponse<T = ExtensionUiState> =
  | { ok: true; data: T }
  | { ok: false; error: string };

export type TogglePatternResponse = ExtensionResponse<{
  result: NeutralizeResult;
  state: ExtensionUiState;
}>;
```

### Content Script Shadow DOM Contract
- Host element tag: `<cleanlens-overlay>` appended to `document.documentElement` (or `document.body`).
- Required attribute on host: `data-cleanlens-ignore="true"`.
- Shadow root mode: `attachShadow({ mode: 'open' })`.
- All overlay CSS injected strictly inside `ShadowRoot` (`overlayStyles.ts`); zero global CSS leakage into host sites.
- Unsupported URL schemes (`chrome://`, `chrome-extension://`, `edge://`, `about:`, `https://chromewebstore.google.com/`): popup returns `supportedPage: false` with Ukrainian explanation (`unsupportedReasonUk`) and zero runtime errors.

---

## 7. Root Scripts & Verification Contract

Root `package.json` MUST define:
```json
{
  "name": "cleanlens-monorepo",
  "private": true,
  "workspaces": ["packages/*"],
  "scripts": {
    "test": "npm --workspace @cleanlens/core run test",
    "typecheck": "npm --workspace @cleanlens/core run typecheck && npm --workspace @cleanlens/web-demo run typecheck && npm --workspace @cleanlens/extension run typecheck",
    "build": "npm --workspace @cleanlens/core run build && npm --workspace @cleanlens/web-demo run build && npm --workspace @cleanlens/extension run build"
  }
}
```

### Verification Commands (Windows PowerShell)
- **Unit & Integration Tests:** `npm.cmd run test` (Vitest in `@cleanlens/core`)
- **Strict Typecheck (all 3 packages):** `npm.cmd run typecheck`
- **Full Monorepo Build:** `npm.cmd run build`
- **Required Build Artifacts:**
  - `packages/core/dist/` (compiled JS + `.d.ts` declarations)
  - `packages/web-demo/dist/index.html` (+ bundled assets)
  - `packages/extension/dist/` containing valid `manifest.json`, `background.js`, `content.js`, `popup.html`, `popup.js`, `icons/icon16.png`, `icons/icon48.png`, `icons/icon128.png`
