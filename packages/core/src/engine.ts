import { DATA_IGNORE_ATTR, DATA_NEUTRALIZED_ATTR } from './constants.js';
import { neutralizePattern } from './neutralize/actions.js';
import { ALL_RULES } from './rules/index.js';
import {
  classifyConfidenceLevel,
  computeScanScore,
  createEmptyCountsByCategory,
  createEmptyCountsByType,
} from './scoring.js';
import { ACADEMIC_CITATIONS, SCIENTIFIC_TAXONOMY } from './taxonomy.js';
import type {
  CleanLensEngineOptions,
  CleanLensReport,
  DetectedPattern,
  EngineState,
  HeuristicRule,
  NeutralizeAction,
  NeutralizeResult,
  RuleContext,
  RuleDetectionMatch,
  ScanOptions,
  ScanResult,
} from './types.js';
import { buildSelector, getTextPreview, isIgnored, stableHash } from './utils/dom.js';

interface NeutralizedLedgerEntry {
  pattern: DetectedPattern;
  element: HTMLElement;
  action: NeutralizeAction;
  meta?: Record<string, unknown>;
}

function nowMs(): number {
  if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
    return performance.now();
  }
  return Date.now();
}

function getSafeUrl(doc: Document): string {
  try {
    return doc.location?.href || (typeof location !== 'undefined' ? location.href : '');
  } catch {
    return '';
  }
}

function resolveRoot(options: ScanOptions): { root: HTMLElement; doc: Document; win: Window } {
  const globalDoc = typeof document !== 'undefined' ? document : null;
  const candidate = options.root;

  if (candidate) {
    if ('documentElement' in candidate) {
      const doc = candidate as Document;
      const root = (doc.body ?? doc.documentElement) as HTMLElement;
      const win = doc.defaultView ?? window;
      return { root, doc, win };
    }
    const root = candidate;
    const doc = root.ownerDocument ?? globalDoc!;
    const win = doc.defaultView ?? window;
    return { root, doc, win };
  }

  if (!globalDoc) {
    throw new Error('CleanLensEngine requires a DOM Document or options.root.');
  }
  return {
    root: (globalDoc.body ?? globalDoc.documentElement) as HTMLElement,
    doc: globalDoc,
    win: globalDoc.defaultView ?? window,
  };
}

function serializeScanSignature(result: ScanResult): string {
  const compact = result.patterns.map((p) => ({
    id: p.id,
    c: p.confidence,
    n: p.neutralized,
    o: p.confirmedByObserver,
    t: p.telemetry.map((m) => `${m.key}:${String(m.value)}`).join('|'),
  }));
  return JSON.stringify({
    r: result.rawScore,
    a: result.activeScore,
    p: compact,
  });
}

function clonePattern(pattern: DetectedPattern): DetectedPattern {
  return {
    ...pattern,
    telemetry: pattern.telemetry.map((metric) => ({ ...metric })),
    scientific: { ...pattern.scientific },
  };
}

function cloneScanResult(scan: ScanResult): ScanResult {
  return {
    ...scan,
    countsByType: { ...scan.countsByType },
    countsByCategory: { ...scan.countsByCategory },
    patterns: scan.patterns.map(clonePattern),
  };
}

export class CleanLensEngine {
  private readonly defaultOptions: CleanLensEngineOptions;
  private readonly rules: HeuristicRule[];
  private readonly elementMap = new Map<string, HTMLElement>();
  private readonly matchMetaMap = new Map<string, Record<string, unknown> | undefined>();
  private readonly actionsMap = new Map<string, NeutralizeAction>();
  private readonly neutralizedLedger = new Map<string, NeutralizedLedgerEntry>();
  private readonly observerConfirmedMap = new Map<string, RuleDetectionMatch>();

  private lastScan: ScanResult | null = null;
  private domObserver: MutationObserver | null = null;
  private ruleCleanups: Array<() => void> = [];
  private debounceTimer: ReturnType<typeof setTimeout> | null = null;
  private isObserving = false;
  private fairModeEnabled = false;
  private lastSignature = '';
  private scanCounter = 0;

  constructor(options?: CleanLensEngineOptions) {
    this.defaultOptions = { ...options };
    this.rules = options?.rules ? [...options.rules] : [...ALL_RULES];
  }

  private createRuleContext(options: ScanOptions): {
    ctx: RuleContext;
    ignoreAttr: string;
  } {
    const { root, doc, win } = resolveRoot(options);
    const ignoreAttr = options.ignoreAttribute ?? DATA_IGNORE_ATTR;

    const ctx: RuleContext = {
      root,
      doc,
      win,
      isIgnored: (el: Element): boolean => isIgnored(el, ignoreAttr),
      getSelector: (el: Element): string => buildSelector(el, root),
    };

    return { ctx, ignoreAttr };
  }

  private buildPatternId(rule: HeuristicRule, selector: string): string {
    return `${rule.type}:${stableHash(selector)}`;
  }

  private toDetectedPattern(
    rule: HeuristicRule,
    match: RuleDetectionMatch,
    selector: string,
    patternId: string,
    timestamp: number,
    neutralized: boolean
  ): DetectedPattern {
    const confidence = Math.min(1, Math.max(0, Math.round(match.confidence * 100) / 100));
    return {
      id: patternId,
      ruleId: rule.id,
      type: rule.type,
      severity: match.severity,
      confidence,
      confidenceLevel: classifyConfidenceLevel(confidence),
      selector,
      elementTag: match.element.tagName.toLowerCase(),
      textPreview: getTextPreview(match.element, 120),
      summaryUk: match.summaryUk,
      telemetry: match.telemetry.map((m) => ({ ...m })),
      scientific: { ...SCIENTIFIC_TAXONOMY[rule.type] },
      neutralizable: true,
      neutralized,
      detectedAt: timestamp,
      confirmedByObserver: Boolean(match.confirmedByObserver),
    };
  }

  private rebuildScanResult(
    patterns: DetectedPattern[],
    url: string,
    durationMs: number,
    timestamp: number
  ): ScanResult {
    const countsByType = createEmptyCountsByType();
    const countsByCategory = createEmptyCountsByCategory();
    let neutralizedCount = 0;

    for (const pattern of patterns) {
      countsByType[pattern.type] += 1;
      countsByCategory[pattern.scientific.brignullCategory] += 1;
      if (pattern.neutralized) {
        neutralizedCount += 1;
      }
    }

    const { rawScore, activeScore, riskLevel } = computeScanScore(patterns);
    this.scanCounter += 1;

    return {
      scanId: `scan-${timestamp}-${this.scanCounter}`,
      timestamp,
      url,
      durationMs: Math.max(0, Math.round(durationMs * 100) / 100),
      rawScore,
      activeScore,
      riskLevel,
      totalCount: patterns.length,
      neutralizedCount,
      countsByType,
      countsByCategory,
      patterns,
    };
  }

  scan(overrideOptions?: ScanOptions): ScanResult {
    const merged: ScanOptions = {
      ...this.defaultOptions,
      ...overrideOptions,
    };
    const start = nowMs();
    const timestamp = Date.now();
    const { ctx } = this.createRuleContext(merged);

    // Preserve neutralized ledger entries whose elements still live within the current root.
    const nextElementMap = new Map<string, HTMLElement>();
    const nextMetaMap = new Map<string, Record<string, unknown> | undefined>();
    const patterns: DetectedPattern[] = [];
    const seenIds = new Set<string>();

    for (const [id, entry] of this.neutralizedLedger.entries()) {
      const stillInRoot = ctx.root.contains(entry.element);
      if (!stillInRoot) continue;
      seenIds.add(id);
      nextElementMap.set(id, entry.element);
      nextMetaMap.set(id, entry.meta);
      patterns.push(clonePattern({ ...entry.pattern, neutralized: true }));
    }

    const isElementNeutralizedForType = (el: HTMLElement, type: HeuristicRule['type']): boolean => {
      for (const entry of this.neutralizedLedger.values()) {
        if (entry.pattern.type === type && entry.element === el) {
          return true;
        }
      }
      return false;
    };

    for (const rule of this.rules) {
      const matches = rule.detect(ctx);
      for (const match of matches) {
        if (ctx.isIgnored(match.element)) continue;

        const selector = ctx.getSelector(match.element);
        const patternId = this.buildPatternId(rule, selector);

        // Skip duplicates and any element already tracked in the neutralized ledger for this rule type.
        if (seenIds.has(patternId)) continue;
        if (isElementNeutralizedForType(match.element, rule.type)) continue;
        if (match.element.getAttribute(DATA_NEUTRALIZED_ATTR) === patternId) continue;
        if (
          match.relatedElements?.some((rel) => isElementNeutralizedForType(rel, rule.type))
        ) {
          continue;
        }

        const obsMatch = this.observerConfirmedMap.get(patternId);
        const effectiveMatch =
          obsMatch && obsMatch.element === match.element && obsMatch.confirmedByObserver
            ? obsMatch
            : match;

        seenIds.add(patternId);
        nextElementMap.set(patternId, match.element);
        nextMetaMap.set(patternId, effectiveMatch.meta);

        patterns.push(
          this.toDetectedPattern(rule, effectiveMatch, selector, patternId, timestamp, false)
        );
      }
    }

    this.elementMap.clear();
    for (const [id, el] of nextElementMap.entries()) {
      this.elementMap.set(id, el);
    }

    this.matchMetaMap.clear();
    for (const [id, meta] of nextMetaMap.entries()) {
      this.matchMetaMap.set(id, meta);
    }

    // Keep fairModeEnabled aligned when all patterns in a non-empty scan are neutralized.
    if (patterns.length > 0 && patterns.every((p) => p.neutralized)) {
      this.fairModeEnabled = true;
    } else if (patterns.some((p) => !p.neutralized)) {
      this.fairModeEnabled = false;
    }

    const durationMs = nowMs() - start;
    const result = this.rebuildScanResult(patterns, getSafeUrl(ctx.doc), durationMs, timestamp);
    this.lastScan = result;
    this.lastSignature = serializeScanSignature(result);

    return cloneScanResult(result);
  }

  private mergeObserverUpdates(
    rule: HeuristicRule,
    updates: RuleDetectionMatch[],
    onChange: (result: ScanResult) => void
  ): void {
    const { ctx } = this.createRuleContext(this.defaultOptions);
    const timestamp = Date.now();
    let changed = false;

    for (const match of updates) {
      if (ctx.isIgnored(match.element)) continue;
      if (!ctx.root.contains(match.element)) continue;
      if (match.element.hasAttribute(DATA_NEUTRALIZED_ATTR)) continue;

      const selector = ctx.getSelector(match.element);
      const patternId = this.buildPatternId(rule, selector);
      if (this.neutralizedLedger.has(patternId)) continue;

      this.observerConfirmedMap.set(patternId, match);
      this.elementMap.set(patternId, match.element);
      this.matchMetaMap.set(patternId, match.meta);
      changed = true;

      if (this.lastScan) {
        const idx = this.lastScan.patterns.findIndex((p) => p.id === patternId);
        const updated = this.toDetectedPattern(rule, match, selector, patternId, timestamp, false);
        if (idx >= 0) {
          this.lastScan.patterns[idx] = updated;
        } else {
          this.lastScan.patterns.push(updated);
        }
      }
    }

    if (!changed) return;

    const refreshed = this.lastScan
      ? this.rebuildScanResult(
          this.lastScan.patterns.map(clonePattern),
          this.lastScan.url,
          0,
          timestamp
        )
      : this.scan();

    const sig = serializeScanSignature(refreshed);
    if (sig !== this.lastSignature) {
      this.lastScan = refreshed;
      this.lastSignature = sig;
      onChange(cloneScanResult(refreshed));
    }
  }

  startObserving(onChange: (result: ScanResult) => void): void {
    this.stopObserving();
    const { ctx, ignoreAttr } = this.createRuleContext(this.defaultOptions);
    const sampleMs = this.defaultOptions.observerSampleMs ?? 120;
    const ObserverCtor =
      (ctx.win as unknown as { MutationObserver?: typeof MutationObserver }).MutationObserver ??
      MutationObserver;

    const scheduleRescan = (): void => {
      if (!this.isObserving) return;
      if (this.debounceTimer !== null) {
        clearTimeout(this.debounceTimer);
      }
      this.debounceTimer = setTimeout(() => {
        this.debounceTimer = null;
        if (!this.isObserving) return;
        const prevSig = this.lastSignature;
        const next = this.scan();
        if (this.lastSignature !== prevSig) {
          onChange(next);
        }
      }, sampleMs);
    };

    const observer = new ObserverCtor((mutations) => {
      let relevant = false;
      for (const mutation of mutations) {
        const raw = mutation.target;
        const el = raw.nodeType === 1 ? (raw as Element) : raw.parentElement;
        if (!el || isIgnored(el, ignoreAttr)) continue;

        if (mutation.type === 'attributes') {
          const attrName = mutation.attributeName;
          if (attrName === DATA_NEUTRALIZED_ATTR || attrName === ignoreAttr) continue;
        }

        if (mutation.type === 'childList') {
          const nodes = [...Array.from(mutation.addedNodes), ...Array.from(mutation.removedNodes)];
          const hasNonIgnoredNode = nodes.some((node) => {
            if (node.nodeType !== 1) return true;
            return !isIgnored(node as Element, ignoreAttr);
          });
          if (!hasNonIgnoredNode) continue;
        }

        relevant = true;
        break;
      }

      if (relevant) {
        scheduleRescan();
      }
    });

    observer.observe(ctx.root, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['checked', 'aria-checked', 'class', 'style', 'hidden'],
    });

    this.domObserver = observer;
    this.isObserving = true;

    for (const rule of this.rules) {
      if (typeof rule.observe === 'function') {
        const cleanup = rule.observe(ctx, (matches) => {
          this.mergeObserverUpdates(rule, matches, onChange);
        });
        this.ruleCleanups.push(cleanup);
      }
    }
  }

  stopObserving(): void {
    this.isObserving = false;
    if (this.debounceTimer !== null) {
      clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }
    if (this.domObserver) {
      this.domObserver.disconnect();
      this.domObserver = null;
    }
    for (const cleanup of this.ruleCleanups) {
      cleanup();
    }
    this.ruleCleanups = [];
  }

  private refreshLastScanAfterLedgerChange(): void {
    if (!this.lastScan) return;
    const patterns = this.lastScan.patterns.map((p) => ({
      ...clonePattern(p),
      neutralized: this.neutralizedLedger.has(p.id),
    }));
    const updated = this.rebuildScanResult(
      patterns,
      this.lastScan.url,
      this.lastScan.durationMs,
      Date.now()
    );
    this.lastScan = updated;
    this.lastSignature = serializeScanSignature(updated);
    this.fairModeEnabled = patterns.length > 0 && patterns.every((p) => p.neutralized);
  }

  neutralize(patternId: string): NeutralizeResult {
    const existingEntry = this.neutralizedLedger.get(patternId);
    if (existingEntry) {
      return {
        patternId,
        applied: true,
        descriptionUk: existingEntry.action.descriptionUk,
      };
    }

    const pattern = this.lastScan?.patterns.find((p) => p.id === patternId);
    const target = this.elementMap.get(patternId);

    if (!pattern || !target) {
      return {
        patternId,
        applied: false,
        descriptionUk: '',
        error: `Pattern not found: ${patternId}`,
      };
    }

    try {
      const meta = this.matchMetaMap.get(patternId);
      const action = neutralizePattern(pattern.type, target, {
        ...meta,
        patternId,
      });
      action.apply(target, meta);
      target.setAttribute(DATA_NEUTRALIZED_ATTR, patternId);

      this.actionsMap.set(patternId, action);
      this.neutralizedLedger.set(patternId, {
        pattern: clonePattern({ ...pattern, neutralized: true }),
        element: target,
        action,
        ...(meta !== undefined ? { meta } : {}),
      });

      this.refreshLastScanAfterLedgerChange();

      return {
        patternId,
        applied: true,
        descriptionUk: action.descriptionUk,
      };
    } catch (err) {
      return {
        patternId,
        applied: false,
        descriptionUk: '',
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }

  restore(patternId: string): NeutralizeResult {
    const entry = this.neutralizedLedger.get(patternId);
    const action = this.actionsMap.get(patternId) ?? entry?.action;

    if (!entry && !action) {
      return {
        patternId,
        applied: false,
        descriptionUk: '',
        error: `Pattern is not currently neutralized: ${patternId}`,
      };
    }

    try {
      action?.rollback();
      const target = entry?.element ?? this.elementMap.get(patternId);
      this.neutralizedLedger.delete(patternId);
      this.actionsMap.delete(patternId);

      if (target) {
        const remainingEntry = Array.from(this.neutralizedLedger.entries()).find(
          ([, item]) => item.element === target
        );
        if (remainingEntry) {
          target.setAttribute(DATA_NEUTRALIZED_ATTR, remainingEntry[0]);
        } else {
          target.removeAttribute(DATA_NEUTRALIZED_ATTR);
        }
      }

      this.refreshLastScanAfterLedgerChange();

      return {
        patternId,
        applied: true,
        descriptionUk: 'Повернуто початковий стан елемента.',
      };
    } catch (err) {
      return {
        patternId,
        applied: false,
        descriptionUk: '',
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }

  neutralizeAll(): NeutralizeResult[] {
    if (!this.lastScan) {
      this.scan();
    }
    const results: NeutralizeResult[] = [];
    const patterns = this.lastScan ? [...this.lastScan.patterns] : [];
    for (const pattern of patterns) {
      if (pattern.neutralized) continue;
      results.push(this.neutralize(pattern.id));
    }
    this.fairModeEnabled = true;
    return results;
  }

  restoreAll(): NeutralizeResult[] {
    const ids = Array.from(this.neutralizedLedger.keys());
    const results: NeutralizeResult[] = [];
    for (const id of ids) {
      results.push(this.restore(id));
    }
    this.fairModeEnabled = false;
    return results;
  }

  getElement(patternId: string): HTMLElement | null {
    return this.neutralizedLedger.get(patternId)?.element ?? this.elementMap.get(patternId) ?? null;
  }

  getState(): EngineState {
    return {
      lastScan: this.lastScan ? cloneScanResult(this.lastScan) : null,
      isObserving: this.isObserving,
      fairModeEnabled: this.fairModeEnabled,
      neutralizedIds: Array.from(this.neutralizedLedger.keys()),
    };
  }

  exportReportJson(): string {
    const scan = this.lastScan ? cloneScanResult(this.lastScan) : this.scan();
    const report: CleanLensReport = {
      tool: 'CleanLens',
      version: '1.0.0',
      exportedAt: new Date().toISOString(),
      scan,
      citations: {
        brignull: ACADEMIC_CITATIONS.brignull,
        mathur2019: ACADEMIC_CITATIONS.mathur2019,
        kahneman2011: ACADEMIC_CITATIONS.kahneman2011,
      },
    };
    return JSON.stringify(report, null, 2);
  }

  destroy(): void {
    this.stopObserving();
    this.elementMap.clear();
    this.matchMetaMap.clear();
    this.actionsMap.clear();
    this.neutralizedLedger.clear();
    this.observerConfirmedMap.clear();
    this.lastScan = null;
    this.lastSignature = '';
    this.fairModeEnabled = false;
  }
}
