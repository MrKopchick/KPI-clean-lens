import { DETECTION_THRESHOLDS } from '../constants.js';
import type { HeuristicRule, RuleContext, RuleDetectionMatch } from '../types.js';
import { getElementBorderColor, getElementContrast, isAlarmColor } from '../utils/color.js';
import {
  getCleanText,
  getDomDistance,
  hasAlarmAnimation,
  isElementVisible,
  isNeutralizedElement,
  roundTo,
} from '../utils/dom.js';
import { extractPrimaryPrice } from '../utils/price.js';

const SCARCITY_CUE_RE =
  /(залишил(?:ося|ось|ся|ась)|лише|тільки|останн(?:ій|я|є|і)|на\s+складі|в\s+наявності|закінчується|розкупили|розбирають|only\s+\d+|just\s+\d+|\d+\s+left|\d+\s+remaining|low\s+stock|almost\s+gone|running\s+out|selling\s+fast|last\s+\d+|few\s+left)/i;

const URGENT_PHRASE_RE =
  /(залишил(?:ося|ось|ся|ась)|лише|тільки|останн(?:ій|я|є|і)|закінчується|розкупили|розбирають|only|left|remaining|almost\s+gone|running\s+out|low\s+stock|last\s+\d+)/i;

const UNIT_CUE_RE =
  /(шт\.?|штук[а-яіїєґ]*|одиниц[а-яіїєґ]*|од\.|номер[а-яіїєґ]*|місц[а-яіїєґ]*|квит[а-яіїєґ]*|товар[а-яіїєґ]*|позиц[а-яіїєґ]*|примірник[а-яіїєґ]*|набор[а-яіїєґ]*|пар[а-яіїєґ]*|екземпляр[а-яіїєґ]*|items?|units?|pcs|rooms?|tickets?|seats?|spots?|left|remaining|in\s+stock)/i;

const EXCLUDE_RE =
  /(зірок|зірки|зірка|stars?|відгук[а-яіїєґ]*|reviews?|рейтинг|rating|крок|step|у\s+кошику|in\s+cart|in\s+basket|кількість\s+у\s+кошику|хв|сек|год|min|sec|hour|days?|дн\.?|днів|дні|тиж|міс|рок)/i;

const CTA_RE =
  /(купити|в\s+кошик|додати\s+в\s+кошик|замовити|оформити|забронювати|buy|add\s+to\s+cart|order|book|checkout|purchase)/i;

interface StockObservationState {
  lastStock: number;
  lowestStock: number;
  highestStock: number;
  mutationsObserved: number;
  oscillationDetected: boolean;
  trendDown: boolean;
}

function extractScarcityCount(text: string): number | null {
  if (!text || text.length < 5 || text.length > 160) return null;
  if (!SCARCITY_CUE_RE.test(text)) return null;
  if (!UNIT_CUE_RE.test(text)) return null;
  if (EXCLUDE_RE.test(text) && !URGENT_PHRASE_RE.test(text)) return null;

  // Strip currency prices, ratings (4.8/5), and percentages before extracting stock integer.
  const sanitized = text
    .replace(/\d+(?:[.,]\d+)?\s*(?:₴|€|\$|грн\.?|uah|usd|eur|%)/gi, ' ')
    .replace(/\d+(?:[.,]\d+)?\s*\/\s*\d+/g, ' ')
    .replace(/\d+[.,]\d+/g, ' ');

  // Prefer number adjacent to unit or scarcity word.
  const contextualRe =
    /(?:лише|тільки|залишил(?:ося|ось|ся|ась)|останн(?:ій|я|є|і)|only|just|last)?\s*\b(\d{1,3})\b\s*(?:шт\.?|штук[а-яіїєґ]*|одиниц[а-яіїєґ]*|од\.|номер[а-яіїєґ]*|місц[а-яіїєґ]*|квит[а-яіїєґ]*|товар[а-яіїєґ]*|позиц[а-яіїєґ]*|примірник[а-яіїєґ]*|набор[а-яіїєґ]*|пар[а-яіїєґ]*|екземпляр[а-яіїєґ]*|items?|units?|pcs|rooms?|tickets?|seats?|spots?|left|remaining)/gi;

  let match: RegExpExecArray | null;
  let found: number | null = null;
  while ((match = contextualRe.exec(sanitized)) !== null) {
    const val = Number.parseInt(match[1]!, 10);
    if (Number.isFinite(val)) {
      found = val;
      break;
    }
  }

  if (found === null) return null;
  if (
    found < DETECTION_THRESHOLDS.scarcityStockMin ||
    found > DETECTION_THRESHOLDS.scarcityStockMax
  ) {
    return null;
  }

  // Require urgent wording for plain "в наявності: 5 шт" only when stock is low (1..5), or always if urgent phrase present.
  if (!URGENT_PHRASE_RE.test(text) && found > 5) {
    return null;
  }

  return found;
}

function findNearestPriceOrCtaDistance(el: HTMLElement, root: HTMLElement): number {
  let bestDistance = Number.POSITIVE_INFINITY;
  let container: HTMLElement | null = el.parentElement;
  let depth = 0;

  while (container && depth < 5) {
    const nodes = Array.from(container.querySelectorAll<HTMLElement>('button, a, [role="button"], span, div, p, strong'));
    for (const node of nodes.slice(0, 60)) {
      if (node === el || el.contains(node) || node.contains(el)) continue;
      const text = getCleanText(node);
      if (!text || text.length > 80) continue;
      const isCta =
        (node.tagName === 'BUTTON' || node.tagName === 'A' || node.getAttribute('role') === 'button') &&
        CTA_RE.test(text);
      const isPrice = extractPrimaryPrice(text) !== null;
      if (isCta || isPrice) {
        const dist = getDomDistance(el, node);
        if (dist < bestDistance) bestDistance = dist;
      }
    }
    if (bestDistance <= 12 || container === root) break;
    container = container.parentElement;
    depth += 1;
  }

  return bestDistance;
}

function buildScarcityMatch(
  el: HTMLElement,
  win: Window,
  root: HTMLElement,
  stockValue: number,
  obsState?: StockObservationState
): RuleDetectionMatch {
  const contrastInfo = getElementContrast(el, win);
  const borderColor = getElementBorderColor(el, win);
  const alarmStyling =
    isAlarmColor(contrastInfo.fgRaw) ||
    isAlarmColor(contrastInfo.bgRaw) ||
    isAlarmColor(borderColor);
  const alarmAnimation = hasAlarmAnimation(el, win);
  const domDistance = findNearestPriceOrCtaDistance(el, root);
  const nearProduct = Number.isFinite(domDistance) && domDistance <= 14;

  const mutationsObserved = obsState?.mutationsObserved ?? 0;
  const oscillationDetected = obsState?.oscillationDetected ?? false;
  const confirmedByObserver = mutationsObserved >= 1 || oscillationDetected;

  let confidence = 0.62;
  if (nearProduct) confidence += 0.12;
  if (alarmStyling) confidence += 0.08;
  if (alarmAnimation) confidence += 0.06;
  if (stockValue <= 3) confidence += 0.04;
  if (confirmedByObserver) confidence = Math.max(confidence, 0.9);
  if (oscillationDetected) confidence = Math.max(confidence, 0.96);
  confidence = roundTo(Math.min(0.98, confidence), 2);

  const summaryUk = oscillationDetected
    ? `Штучний дефіцит (${stockValue} од.): зафіксовано коливання заявленого залишку.`
    : `Заява про критично малий залишок (${stockValue} од.)${nearProduct ? ' поруч із кнопкою покупки' : ''}.`;

  return {
    element: el,
    confidence,
    severity: oscillationDetected ? 'high' : 'medium',
    summaryUk,
    confirmedByObserver,
    telemetry: [
      {
        key: 'stockValue',
        labelUk: 'Заявлений залишок',
        value: stockValue,
        unit: 'од.',
        severityHint: stockValue <= 3 ? 'high' : 'medium',
      },
      {
        key: 'domDistanceToCta',
        labelUk: 'Відстань до ціни / CTA',
        value: Number.isFinite(domDistance) ? domDistance : '—',
        ...(Number.isFinite(domDistance) ? { unit: 'кроків' } : {}),
      },
      {
        key: 'alarmStyling',
        labelUk: 'Тривожний стиль',
        value: alarmStyling,
      },
      {
        key: 'alarmAnimation',
        labelUk: 'Тривожна анімація',
        value: alarmAnimation,
      },
      {
        key: 'mutationsObserved',
        labelUk: 'Змін лічильника',
        value: mutationsObserved,
      },
      {
        key: 'oscillationDetected',
        labelUk: 'Коливання залишку',
        value: oscillationDetected,
        severityHint: oscillationDetected ? 'high' : 'low',
      },
      {
        key: 'confirmedByObserver',
        labelUk: 'Підтверджено observer',
        value: confirmedByObserver,
      },
    ],
  };
}

function findScarcityCandidates(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>('*')).filter((el) => {
    const tag = el.tagName.toUpperCase();
    if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'BUTTON' || tag === 'INPUT' || tag === 'SELECT') {
      return false;
    }
    const text = getCleanText(el);
    return extractScarcityCount(text) !== null;
  });
}

export const fakeScarcityRule: HeuristicRule = {
  id: 'rule-fake-scarcity',
  type: 'fake-scarcity',
  defaultSeverity: 'medium',

  detect(ctx: RuleContext): RuleDetectionMatch[] {
    // Include already-neutralized elements during leaf selection so ancestor cards are never promoted.
    const raw = findScarcityCandidates(ctx.root).filter(
      (el) => !ctx.isIgnored(el) && isElementVisible(el, ctx.win)
    );

    const leaves = raw.filter(
      (item) => !raw.some((other) => other !== item && item.contains(other))
    );

    const matches: RuleDetectionMatch[] = [];
    for (const el of leaves) {
      if (isNeutralizedElement(el)) continue;
      const stock = extractScarcityCount(getCleanText(el));
      if (stock === null) continue;
      // Avoid plain neutral stock indicator far from any price/CTA unless strongly styled/urgent.
      const text = getCleanText(el);
      const dist = findNearestPriceOrCtaDistance(el, ctx.root);
      const alarm = isAlarmColor(getElementContrast(el, ctx.win).fgRaw) ||
        isAlarmColor(getElementContrast(el, ctx.win).bgRaw) ||
        hasAlarmAnimation(el, ctx.win);

      if (!URGENT_PHRASE_RE.test(text) && !alarm && !Number.isFinite(dist)) continue;
      matches.push(buildScarcityMatch(el, ctx.win, ctx.root, stock));
    }

    return matches;
  },

  observe(ctx: RuleContext, onUpdate: (matches: RuleDetectionMatch[]) => void): () => void {
    const win = ctx.win;
    const ObserverCtor = (win as unknown as { MutationObserver?: typeof MutationObserver }).MutationObserver ?? MutationObserver;
    const states = new WeakMap<HTMLElement, StockObservationState>();

    for (const el of findScarcityCandidates(ctx.root)) {
      if (ctx.isIgnored(el)) continue;
      const stock = extractScarcityCount(getCleanText(el));
      if (stock === null) continue;
      states.set(el, {
        lastStock: stock,
        lowestStock: stock,
        highestStock: stock,
        mutationsObserved: 0,
        oscillationDetected: false,
        trendDown: false,
      });
    }

    const observer = new ObserverCtor((mutations) => {
      const touched = new Set<HTMLElement>();
      for (const mutation of mutations) {
        const raw = mutation.target;
        const target = raw.nodeType === 1 ? (raw as HTMLElement) : raw.parentElement;
        if (!target || ctx.isIgnored(target)) continue;

        let cursor: HTMLElement | null = target;
        let hops = 0;
        while (cursor && hops < 3) {
          if (ctx.isIgnored(cursor)) break;
          if (extractScarcityCount(getCleanText(cursor)) !== null) {
            touched.add(cursor);
            break;
          }
          if (cursor === ctx.root) break;
          cursor = cursor.parentElement;
          hops += 1;
        }
      }

      if (touched.size === 0) return;
      const updates: RuleDetectionMatch[] = [];

      for (const el of touched) {
        if (isNeutralizedElement(el) || !isElementVisible(el, win)) continue;
        const stock = extractScarcityCount(getCleanText(el));
        if (stock === null) continue;

        const prev = states.get(el);
        if (!prev) {
          states.set(el, {
            lastStock: stock,
            lowestStock: stock,
            highestStock: stock,
            mutationsObserved: 0,
            oscillationDetected: false,
            trendDown: false,
          });
          continue;
        }

        if (stock === prev.lastStock) continue;
        prev.mutationsObserved += 1;
        if (stock < prev.lastStock) {
          prev.trendDown = true;
          prev.lowestStock = Math.min(prev.lowestStock, stock);
        } else if (stock > prev.lastStock) {
          if (prev.trendDown || stock > prev.lowestStock) {
            prev.oscillationDetected = true;
          }
          prev.highestStock = Math.max(prev.highestStock, stock);
        }
        prev.lastStock = stock;

        updates.push(buildScarcityMatch(el, win, ctx.root, stock, prev));
      }

      if (updates.length > 0) {
        onUpdate(updates);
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
