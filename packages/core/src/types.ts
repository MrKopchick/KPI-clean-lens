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

export interface CleanLensEngineOptions extends ScanOptions {
  /** Override rule registry (primarily for unit testing). Defaults to all 8 rules. */
  rules?: HeuristicRule[];
}
