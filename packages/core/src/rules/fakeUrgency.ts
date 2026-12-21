import type { HeuristicRule, RuleContext, RuleDetectionMatch } from '../types.js';
import { getElementContrast, isAlarmColor } from '../utils/color.js';
import {
  getCleanText,
  hasAlarmAnimation,
  isElementVisible,
  isNeutralizedElement,
  roundTo,
} from '../utils/dom.js';

const HMS_RE = /\b(\d{1,2}):([0-5]\d):([0-5]\d)\b/;
const MS_RE = /\b([0-5]?\d):([0-5]\d)\b/;
const LOCALIZED_HM_RE =
  /(\d{1,2})\s*(?:год|г\.|hr|hrs|h)\s*([0-5]?\d)\s*(?:хв|мин|min|m)/i;
const LOCALIZED_MS_RE =
  /([0-5]?\d)\s*(?:хв|мин|min)\s*([0-5]?\d)\s*(?:сек|sec|s)/i;

const URGENCY_CUE_RE =
  /(залиш|акц|зниж|пропозиц|встиг|до\s+кінц|сплива|закінч|згорит|бронь|таймер|останн|термінов|поспішай|розпродаж|timer|countdown|offer|ends|left|expires?|hurry|limited|flash|deal|sale|only\s+for|до\s+заверш)/i;

const NON_URGENCY_CUE_RE =
  /(графік\s+робот|години\s+робот|відчинено|зачинено|опубліковано|оновлено|тривалість\s+відео|доставка\s+о|виліт|прибутт|відправленн|переліт|рейс\s+[a-z0-9-]+|opening\s+hours|business\s+hours|published|updated|duration|departure|arrival|flight)/i;

const TIME_RANGE_RE = /\b\d{1,2}:\d{2}\s*[–—-]\s*\d{1,2}:\d{2}\b/;

interface TimerObservationState {
  lastText: string;
  lastSeconds: number;
  lastTimestamp: number;
  ticksObserved: number;
  intervalsMs: number[];
  resetDetected: boolean;
  lowestSeconds: number;
  initialSeconds: number;
}

function parseCountdownSeconds(text: string): { seconds: number; rawTime: string; isHms: boolean } | null {
  const hms = HMS_RE.exec(text);
  if (hms) {
    const h = Number.parseInt(hms[1]!, 10);
    const m = Number.parseInt(hms[2]!, 10);
    const s = Number.parseInt(hms[3]!, 10);
    return { seconds: h * 3600 + m * 60 + s, rawTime: hms[0], isHms: true };
  }

  const locHm = LOCALIZED_HM_RE.exec(text);
  if (locHm) {
    const h = Number.parseInt(locHm[1]!, 10);
    const m = Number.parseInt(locHm[2]!, 10);
    return { seconds: h * 3600 + m * 60, rawTime: locHm[0], isHms: false };
  }

  const locMs = LOCALIZED_MS_RE.exec(text);
  if (locMs) {
    const m = Number.parseInt(locMs[1]!, 10);
    const s = Number.parseInt(locMs[2]!, 10);
    return { seconds: m * 60 + s, rawTime: locMs[0], isHms: false };
  }

  const ms = MS_RE.exec(text);
  if (ms && !TIME_RANGE_RE.test(text)) {
    const m = Number.parseInt(ms[1]!, 10);
    const s = Number.parseInt(ms[2]!, 10);
    return { seconds: m * 60 + s, rawTime: ms[0], isHms: false };
  }

  return null;
}

function hasExplicitTimerAttr(el: Element): boolean {
  return (
    el.getAttribute('role') === 'timer' ||
    el.hasAttribute('data-countdown') ||
    el.hasAttribute('data-timer') ||
    el.hasAttribute('data-deadline')
  );
}

function getContextText(el: Element, root: HTMLElement): string {
  const chunks: string[] = [getCleanText(el)];
  let parent = el.parentElement;
  let depth = 0;
  while (parent && parent !== root && depth < 2) {
    const text = getCleanText(parent);
    if (text.length <= 240) {
      chunks.push(text);
    }
    parent = parent.parentElement;
    depth += 1;
  }
  return chunks.join(' ');
}

function findTimerCandidateElements(root: HTMLElement): HTMLElement[] {
  const all = Array.from(root.querySelectorAll<HTMLElement>('*'));
  return all.filter((el) => {
    const tag = el.tagName.toUpperCase();
    if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT' || tag === 'SVG') return false;
    const text = getCleanText(el);
    if (!text || text.length > 140) return false;
    return parseCountdownSeconds(text) !== null || hasExplicitTimerAttr(el);
  });
}

function buildUrgencyMatch(
  el: HTMLElement,
  win: Window,
  parsed: { seconds: number; rawTime: string; isHms: boolean },
  obsState?: TimerObservationState
): RuleDetectionMatch {
  const contrastInfo = getElementContrast(el, win);
  const parentBg = el.parentElement ? getElementContrast(el.parentElement, win).bgRaw : null;
  const alarmStyling =
    isAlarmColor(contrastInfo.fgRaw) ||
    isAlarmColor(contrastInfo.bgRaw) ||
    isAlarmColor(parentBg);
  const alarmAnimation = hasAlarmAnimation(el, win);
  const explicitAttr = hasExplicitTimerAttr(el);

  const ticksObserved = obsState?.ticksObserved ?? 0;
  const avgIntervalMs =
    obsState && obsState.intervalsMs.length > 0
      ? Math.round(
          obsState.intervalsMs.reduce((acc, v) => acc + v, 0) / obsState.intervalsMs.length
        )
      : 0;
  const resetDetected = obsState?.resetDetected ?? false;
  const confirmedByObserver = ticksObserved >= 1 || resetDetected;

  let confidence = 0.62;
  if (parsed.isHms) confidence += 0.08;
  if (explicitAttr) confidence += 0.08;
  if (parsed.seconds > 0 && parsed.seconds <= 3600) confidence += 0.07;
  else if (parsed.seconds > 3600 && parsed.seconds <= 86400) confidence += 0.04;
  if (alarmStyling) confidence += 0.06;
  if (alarmAnimation) confidence += 0.05;
  if (confirmedByObserver) confidence = Math.max(confidence, 0.9);
  if (resetDetected) confidence = Math.max(confidence, 0.97);
  confidence = roundTo(Math.min(0.99, confidence), 2);

  const summaryUk = resetDetected
    ? `Виявлено циклічний таймер (${parsed.rawTime}): зафіксовано скидання відліку під час спостереження.`
    : confirmedByObserver
      ? `Живий таймер зворотного відліку (${parsed.rawTime}), підтверджений MutationObserver (${ticksObserved} тік.).`
      : `Виявлено таймер терміновості (${parsed.rawTime}), що створює штучний тиск часу.`;

  return {
    element: el,
    confidence,
    severity: 'high',
    summaryUk,
    confirmedByObserver,
    telemetry: [
      {
        key: 'currentValue',
        labelUk: 'Поточне значення таймера',
        value: parsed.rawTime,
      },
      {
        key: 'ticksObserved',
        labelUk: 'Зафіксовані тіки',
        value: ticksObserved,
        severityHint: ticksObserved > 0 ? 'high' : 'low',
      },
      {
        key: 'intervalMs',
        labelUk: 'Середній інтервал',
        value: avgIntervalMs,
        unit: 'мс',
      },
      {
        key: 'resetDetected',
        labelUk: 'Скидання таймера',
        value: resetDetected,
        severityHint: resetDetected ? 'high' : 'low',
      },
      {
        key: 'alarmStyling',
        labelUk: 'Тривожний колір / анімація',
        value: alarmStyling || alarmAnimation,
        severityHint: alarmStyling || alarmAnimation ? 'medium' : 'low',
      },
      {
        key: 'confirmedByObserver',
        labelUk: 'Підтверджено observer',
        value: confirmedByObserver,
      },
    ],
  };
}

function evaluateCandidate(
  el: HTMLElement,
  ctx: RuleContext,
  allowNeutralized = false
): { parsed: { seconds: number; rawTime: string; isHms: boolean } } | null {
  if (ctx.isIgnored(el)) return null;
  if (!allowNeutralized && isNeutralizedElement(el)) return null;
  if (!isElementVisible(el, ctx.win)) return null;

  const ownText = getCleanText(el);
  if (!ownText || ownText.length > 140) return null;
  const parsed = parseCountdownSeconds(ownText);
  if (!parsed) return null;

  if (TIME_RANGE_RE.test(ownText)) return null;

  const explicitAttr = hasExplicitTimerAttr(el);
  if (!explicitAttr && NON_URGENCY_CUE_RE.test(ownText)) return null;

  const contextText = getContextText(el, ctx.root);
  const hasUrgencyCue = URGENCY_CUE_RE.test(contextText);
  const hasNonUrgencyCue = NON_URGENCY_CUE_RE.test(contextText);

  if (hasNonUrgencyCue && !hasUrgencyCue && !explicitAttr) return null;
  if (!parsed.isHms && !explicitAttr && !hasUrgencyCue) return null;
  if (parsed.seconds <= 0 && !explicitAttr) return null;
  if (parsed.seconds > 86400 * 3 && !explicitAttr) return null;

  return { parsed };
}

export const fakeUrgencyRule: HeuristicRule = {
  id: 'rule-fake-urgency',
  type: 'fake-urgency',
  defaultSeverity: 'high',

  detect(ctx: RuleContext): RuleDetectionMatch[] {
    const candidates = findTimerCandidateElements(ctx.root);
    const valid: Array<{ el: HTMLElement; parsed: { seconds: number; rawTime: string; isHms: boolean } }> = [];

    // Include already-neutralized elements while finding innermost leaves so parent containers are never promoted.
    for (const el of candidates) {
      const evaluated = evaluateCandidate(el, ctx, true);
      if (!evaluated) continue;
      valid.push({ el, parsed: evaluated.parsed });
    }

    const leafValid = valid.filter(
      (item) => !valid.some((other) => other.el !== item.el && item.el.contains(other.el))
    );

    return leafValid
      .filter((item) => !isNeutralizedElement(item.el))
      .map((item) => buildUrgencyMatch(item.el, ctx.win, item.parsed));
  },

  observe(ctx: RuleContext, onUpdate: (matches: RuleDetectionMatch[]) => void): () => void {
    const win = ctx.win;
    const ObserverCtor = (win as unknown as { MutationObserver?: typeof MutationObserver }).MutationObserver ?? MutationObserver;
    const states = new WeakMap<HTMLElement, TimerObservationState>();

    const seedInitial = (): void => {
      for (const el of findTimerCandidateElements(ctx.root)) {
        const evaluated = evaluateCandidate(el, ctx);
        if (!evaluated) continue;
        states.set(el, {
          lastText: evaluated.parsed.rawTime,
          lastSeconds: evaluated.parsed.seconds,
          lastTimestamp: Date.now(),
          ticksObserved: 0,
          intervalsMs: [],
          resetDetected: false,
          lowestSeconds: evaluated.parsed.seconds,
          initialSeconds: evaluated.parsed.seconds,
        });
      }
    };

    seedInitial();

    const observer = new ObserverCtor((mutations) => {
      const touched = new Set<HTMLElement>();
      for (const mutation of mutations) {
        const rawTarget = mutation.target;
        const targetEl = rawTarget.nodeType === 1 ? (rawTarget as HTMLElement) : rawTarget.parentElement;
        if (!targetEl || ctx.isIgnored(targetEl)) continue;

        let cursor: HTMLElement | null = targetEl;
        let hops = 0;
        while (cursor && hops < 3) {
          if (ctx.isIgnored(cursor)) break;
          const text = getCleanText(cursor);
          if (text && text.length <= 140 && (parseCountdownSeconds(text) || hasExplicitTimerAttr(cursor))) {
            touched.add(cursor);
            break;
          }
          if (cursor === ctx.root) break;
          cursor = cursor.parentElement;
          hops += 1;
        }
      }

      if (touched.size === 0) return;

      const updatedMatches: RuleDetectionMatch[] = [];
      const now = Date.now();

      for (const el of touched) {
        const evaluated = evaluateCandidate(el, ctx);
        if (!evaluated) continue;
        const prev = states.get(el);
        if (!prev) {
          states.set(el, {
            lastText: evaluated.parsed.rawTime,
            lastSeconds: evaluated.parsed.seconds,
            lastTimestamp: now,
            ticksObserved: 0,
            intervalsMs: [],
            resetDetected: false,
            lowestSeconds: evaluated.parsed.seconds,
            initialSeconds: evaluated.parsed.seconds,
          });
          continue;
        }

        if (evaluated.parsed.rawTime === prev.lastText && evaluated.parsed.seconds === prev.lastSeconds) {
          continue;
        }

        const deltaMs = Math.max(0, now - prev.lastTimestamp);
        if (evaluated.parsed.seconds < prev.lastSeconds) {
          prev.ticksObserved += 1;
          if (deltaMs > 0) prev.intervalsMs.push(deltaMs);
          prev.lowestSeconds = Math.min(prev.lowestSeconds, evaluated.parsed.seconds);
        } else if (
          evaluated.parsed.seconds > prev.lastSeconds &&
          (prev.ticksObserved >= 1 || evaluated.parsed.seconds - prev.lowestSeconds >= 10)
        ) {
          prev.resetDetected = true;
          prev.ticksObserved += 1;
          if (deltaMs > 0) prev.intervalsMs.push(deltaMs);
        }

        prev.lastText = evaluated.parsed.rawTime;
        prev.lastSeconds = evaluated.parsed.seconds;
        prev.lastTimestamp = now;

        if (prev.ticksObserved >= 1 || prev.resetDetected) {
          updatedMatches.push(buildUrgencyMatch(el, win, evaluated.parsed, prev));
        }
      }

      if (updatedMatches.length > 0) {
        onUpdate(updatedMatches);
      }
    });

    observer.observe(ctx.root, {
      subtree: true,
      childList: true,
      characterData: true,
    });

    return (): void => {
      observer.disconnect();
    };
  },
};
