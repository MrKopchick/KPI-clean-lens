import { DETECTION_THRESHOLDS } from '../constants.js';
import type { HeuristicRule, RuleContext, RuleDetectionMatch } from '../types.js';
import {
  getCleanText,
  isElementVisible,
  isNeutralizedElement,
  roundTo,
} from '../utils/dom.js';
import {
  computePriceDelta,
  extractPrices,
  formatPrice,
  type CurrencyCode,
  type ParsedPrice,
} from '../utils/price.js';

const FEE_ROW_RE =
  /(комісі[а-яіїєґ]*|сервісн[а-яіїєґ]*\s+збір|збір\s+за|адміністративн[а-яіїєґ]*\s+збір|технічн[а-яіїєґ]*\s+збір|платформн[а-яіїєґ]*\s+збір|обробк[а-яіїєґ]*|пакуван[а-яіїєґ]*|обов'?язков[а-яіїєґ]*\s+доплат|додатков[а-яіїєґ]*\s+збір|прихован[а-яіїєґ]*\s+(?:збір|доплат|коміс)|еквайринг|доплата\s+за|service\s+fee|handling(?:\s+fee)?|processing\s+fee|packaging(?:\s+fee)?|mandatory\s+fee|convenience\s+fee|booking\s+fee|admin\s+fee|platform\s+fee|surcharge|hidden\s+fee|extra\s+fee|payment\s+fee)/i;

const ZERO_FEE_CUE_RE = /(без\s+коміс|без\s+доплат|безкоштовн|no\s+fees?|free)/i;

const SUBTOTAL_OR_BASE_RE =
  /(проміжн[а-яіїєґ]*\s+підсум|підсум[а-яіїєґ]*\s+товар|базов[а-яіїєґ]*\s+цін|ціна\s+товар|вартість\s+товар|сума\s+товар|товар[а-яіїєґ]*\s*:|subtotal|items?\s+total|base\s+price|product\s+price|item\s+price|declared\s+price)/i;

const TOTAL_ROW_RE =
  /(до\s+сплати|разом|всього|остаточн[а-яіїєґ]*\s+сум|фінальн[а-яіїєґ]*\s+(?:цін|сум)|загалом|підсумок\s+до\s+оплат|grand\s+total|total\s+due|amount\s+due|final\s+price|pay\s+now|\btotal\b)/i;

const CONTAINER_TAG_SELECTOR = 'section, article, aside, form, div, table, tbody, ul, dl';
const ROW_TAG_SELECTOR = 'tr, li, p, div, dd';

interface PriceRow {
  el: HTMLElement;
  text: string;
  price: ParsedPrice;
  kind: 'base' | 'fee' | 'total' | 'other';
}

function classifyPriceRow(text: string): 'base' | 'fee' | 'total' | 'other' {
  if (SUBTOTAL_OR_BASE_RE.test(text)) return 'base';
  if (FEE_ROW_RE.test(text) && !ZERO_FEE_CUE_RE.test(text)) return 'fee';
  if (TOTAL_ROW_RE.test(text)) return 'total';
  return 'other';
}

function extractRowsInContainer(container: HTMLElement, ctx: RuleContext): PriceRow[] {
  const candidates = Array.from(container.querySelectorAll<HTMLElement>(ROW_TAG_SELECTOR)).filter(
    (el) => {
      if (el === container) return false;
      if (ctx.isIgnored(el)) return false;
      if (!isElementVisible(el, ctx.win)) return false;
      // Exclude interactive add-on checkbox/switch rows handled by preselection rule.
      if (el.querySelector('input[type="checkbox"], [role="switch"]')) return false;
      const text = getCleanText(el);
      if (!text || text.length > 180) return false;
      return extractPrices(text).length === 1;
    }
  );

  // Keep innermost rows that carry a single price.
  const leafRows = candidates.filter(
    (row) => !candidates.some((other) => other !== row && row.contains(other))
  );

  const parsed: PriceRow[] = [];
  for (const el of leafRows) {
    const text = getCleanText(el);
    const prices = extractPrices(text);
    const price = prices[0];
    if (!price) continue;
    const kind = classifyPriceRow(text);
    if (kind === 'fee' && price.amount <= 0) continue;
    parsed.push({ el, text, price, kind });
  }
  return parsed;
}

function pickDominantCurrency(rows: PriceRow[]): CurrencyCode | null {
  const counts = new Map<CurrencyCode, number>();
  for (const row of rows) {
    counts.set(row.price.currency, (counts.get(row.price.currency) ?? 0) + 1);
  }
  let best: CurrencyCode | null = null;
  let bestCount = 0;
  for (const [currency, count] of counts.entries()) {
    if (count > bestCount) {
      best = currency;
      bestCount = count;
    }
  }
  return best;
}

export const hiddenCostsRule: HeuristicRule = {
  id: 'rule-hidden-costs',
  type: 'hidden-costs',
  defaultSeverity: 'high',

  detect(ctx: RuleContext): RuleDetectionMatch[] {
    const containers = Array.from(
      ctx.root.querySelectorAll<HTMLElement>(CONTAINER_TAG_SELECTOR)
    ).filter((el) => {
      if (ctx.isIgnored(el)) return false;
      if (!isElementVisible(el, ctx.win)) return false;
      const text = getCleanText(el);
      if (!text || text.length > 2600) return false;
      if (!FEE_ROW_RE.test(text)) return false;
      return extractPrices(text).length >= 2;
    });

    // Include root itself in case a focused HTML snippet places rows directly inside the root.
    const rootText = getCleanText(ctx.root);
    if (
      !ctx.isIgnored(ctx.root) &&
      rootText.length <= 2600 &&
      FEE_ROW_RE.test(rootText) &&
      extractPrices(rootText).length >= 2
    ) {
      containers.push(ctx.root);
    }

    // Scan smallest containers first to avoid reporting outer page wrappers twice.
    containers.sort((a, b) => a.querySelectorAll('*').length - b.querySelectorAll('*').length);

    const matchedContainers: HTMLElement[] = [];
    const matchedBaseElements = new Set<HTMLElement>();
    const matches: RuleDetectionMatch[] = [];

    for (const container of containers) {
      if (matchedContainers.some((prev) => container.contains(prev))) continue;

      const allRows = extractRowsInContainer(container, ctx);
      if (allRows.length < 2) continue;

      const currency = pickDominantCurrency(allRows);
      if (!currency) continue;
      const rows = allRows.filter((r) => r.price.currency === currency);

      const feeRows = rows.filter((r) => r.kind === 'fee');
      if (feeRows.length === 0) continue;

      const baseRow = rows.find((r) => r.kind === 'base') ?? rows.find((r) => r.kind === 'other');
      const totalRow = [...rows].reverse().find((r) => r.kind === 'total');

      const feeSum = roundTo(
        feeRows.reduce((acc, r) => acc + r.price.amount, 0),
        2
      );
      if (feeSum <= 0) continue;

      let baseAmount = baseRow?.price.amount ?? 0;
      if (baseAmount <= 0 && totalRow && totalRow.price.amount > feeSum) {
        baseAmount = roundTo(totalRow.price.amount - feeSum, 2);
      }
      if (baseAmount <= 0) continue;

      const targetElement = baseRow?.el ?? feeRows[0]!.el;
      if (isNeutralizedElement(targetElement) || matchedBaseElements.has(targetElement)) {
        matchedContainers.push(container);
        continue;
      }

      const feeDelta = computePriceDelta(baseAmount, baseAmount + feeSum);
      if (feeDelta.deltaPercent < DETECTION_THRESHOLDS.hiddenCostDeltaPercentMin) {
        continue;
      }

      const finalAmount =
        totalRow && totalRow.price.amount >= baseAmount + feeSum
          ? roundTo(totalRow.price.amount, 2)
          : roundTo(baseAmount + feeSum, 2);
      const totalDelta = computePriceDelta(baseAmount, finalAmount);

      matchedContainers.push(container);
      matchedBaseElements.add(targetElement);

      const baseFormatted = formatPrice(baseAmount, currency);
      const feeFormatted = formatPrice(feeSum, currency);
      const finalFormatted = formatPrice(finalAmount, currency);
      const confidence = roundTo(
        Math.min(
          0.97,
          0.78 +
            (baseRow ? 0.06 : 0) +
            (totalRow ? 0.06 : 0) +
            (feeRows.length >= 2 ? 0.04 : 0) +
            (feeDelta.deltaPercent >= 12 ? 0.03 : 0)
        ),
        2
      );

      matches.push({
        element: targetElement,
        relatedElements: [
          ...feeRows.map((r) => r.el),
          ...(totalRow ? [totalRow.el] : []),
        ],
        confidence,
        severity: 'high',
        summaryUk: `Приховані обов’язкові збори: +${feeFormatted} (+${feeDelta.deltaPercent}%) до базової ціни ${baseFormatted}.`,
        telemetry: [
          {
            key: 'basePrice',
            labelUk: 'Базова (заявлена) ціна',
            value: baseFormatted,
          },
          {
            key: 'hiddenFeesTotal',
            labelUk: 'Сума прихованих зборів',
            value: feeFormatted,
            severityHint: 'high',
          },
          {
            key: 'finalPrice',
            labelUk: 'Фінальна сума до сплати',
            value: finalFormatted,
            severityHint: 'high',
          },
          {
            key: 'deltaAmount',
            labelUk: 'Дельта суми',
            value: feeSum,
            unit: currency,
          },
          {
            key: 'deltaPercent',
            labelUk: 'Націнка прихованих зборів',
            value: feeDelta.deltaPercent,
            unit: '%',
            severityHint: feeDelta.deltaPercent >= 10 ? 'high' : 'medium',
          },
          {
            key: 'totalDeltaPercent',
            labelUk: 'Загальна різниця з підсумком',
            value: totalDelta.deltaPercent,
            unit: '%',
          },
          {
            key: 'feeCount',
            labelUk: 'Кількість рядків зборів',
            value: feeRows.length,
          },
        ],
        meta: {
          basePriceElement: targetElement,
          feeElements: feeRows.map((r) => r.el),
          currency,
          baseAmount,
          feesTotal: feeSum,
          finalAmount,
          deltaAmount: feeSum,
          deltaPercent: feeDelta.deltaPercent,
        },
      });
    }

    return matches;
  },
};
