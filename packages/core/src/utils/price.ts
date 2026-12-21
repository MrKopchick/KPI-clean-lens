export type CurrencyCode = 'UAH' | 'USD' | 'EUR';

export interface ParsedPrice {
  amount: number;
  currency: CurrencyCode;
  raw: string;
  index: number;
}

const NUMBER_TOKEN =
  '(?:\\d{1,3}(?:[\\s\\u00A0\\u202F]\\d{3})+(?:[.,]\\d{1,2})?|\\d+(?:[.,]\\d{1,3})*)';
const CURRENCY_PREFIX_RE = new RegExp(
  `(₴|€|\\$|uah|usd|eur)\\s*(${NUMBER_TOKEN})`,
  'gi'
);
const CURRENCY_SUFFIX_RE = new RegExp(
  `(${NUMBER_TOKEN})\\s*(₴|€|\\$|uah|usd|eur|грн\\.?)(?![a-zA-Zа-яА-ЯіІїЇєЄґҐ])`,
  'gi'
);

function mapCurrency(token: string): CurrencyCode | null {
  const norm = token.trim().toLowerCase().replace(/\.$/, '');
  if (norm === '₴' || norm === 'грн' || norm === 'uah') return 'UAH';
  if (norm === '$' || norm === 'usd') return 'USD';
  if (norm === '€' || norm === 'eur') return 'EUR';
  return null;
}

function parseLocalizedNumber(rawNum: string): number | null {
  const cleaned = rawNum.trim().replace(/[\s\u00A0\u202F]+/g, '');
  if (!cleaned) return null;

  // Strip trailing punctuation left over from sentence endings (e.g., "100 грн.").
  const trimmed = cleaned.replace(/[.,]+$/, '');
  if (!trimmed || !/^\d[\d.,]*$/.test(trimmed)) return null;

  const hasComma = trimmed.includes(',');
  const hasDot = trimmed.includes('.');

  let normalized = trimmed;
  if (hasComma && hasDot) {
    const lastComma = trimmed.lastIndexOf(',');
    const lastDot = trimmed.lastIndexOf('.');
    if (lastComma > lastDot) {
      // European format: 1.299,50
      normalized = trimmed.replace(/\./g, '').replace(',', '.');
    } else {
      // US format: 1,299.50
      normalized = trimmed.replace(/,/g, '');
    }
  } else if (hasComma) {
    const parts = trimmed.split(',');
    const lastPart = parts[parts.length - 1]!;
    if (parts.length > 2) {
      normalized = trimmed.replace(/,/g, '');
    } else if (lastPart.length === 3 && parts[0]!.length >= 1 && parts[0]!.length <= 3) {
      normalized = trimmed.replace(/,/g, '');
    } else {
      normalized = trimmed.replace(',', '.');
    }
  } else if (hasDot) {
    const parts = trimmed.split('.');
    const lastPart = parts[parts.length - 1]!;
    if (parts.length > 2) {
      normalized = trimmed.replace(/\./g, '');
    } else if (lastPart.length === 3 && parts[0]!.length >= 1 && parts[0]!.length <= 3) {
      normalized = trimmed.replace(/\./g, '');
    } else {
      normalized = trimmed;
    }
  }

  const value = Number.parseFloat(normalized);
  if (!Number.isFinite(value) || value < 0) return null;
  return value;
}

export function extractPrices(text: string): ParsedPrice[] {
  if (!text) return [];
  const results: ParsedPrice[] = [];
  const occupiedRanges: Array<[number, number]> = [];

  const overlaps = (start: number, end: number): boolean =>
    occupiedRanges.some(([s, e]) => start < e && end > s);

  const collect = (regex: RegExp, isPrefix: boolean): void => {
    regex.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = regex.exec(text)) !== null) {
      const start = match.index;
      const end = start + match[0].length;
      if (overlaps(start, end)) continue;

      const currencyToken = isPrefix ? match[1]! : match[2]!;
      const numToken = isPrefix ? match[2]! : match[1]!;
      const currency = mapCurrency(currencyToken);
      if (!currency) continue;

      const amount = parseLocalizedNumber(numToken);
      if (amount === null) continue;

      occupiedRanges.push([start, end]);
      results.push({
        amount,
        currency,
        raw: match[0].trim(),
        index: start,
      });
    }
  };

  // Match suffix amounts first so adjacent prices like "100 грн. 200 грн." never cross-pair.
  collect(CURRENCY_SUFFIX_RE, false);
  collect(CURRENCY_PREFIX_RE, true);

  results.sort((a, b) => a.index - b.index);
  return results;
}

export function extractPrimaryPrice(text: string): ParsedPrice | null {
  const prices = extractPrices(text);
  return prices.length > 0 ? prices[0]! : null;
}

export function formatPrice(amount: number, currency: CurrencyCode): string {
  const hasFraction = Math.abs(amount - Math.round(amount)) > 0.005;
  const fixed = hasFraction ? amount.toFixed(2) : Math.round(amount).toString();
  const [intPart, fracPart] = fixed.split('.');
  const grouped = intPart!.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

  if (currency === 'USD') {
    return fracPart ? `$${grouped}.${fracPart}` : `$${grouped}`;
  }
  if (currency === 'EUR') {
    return fracPart ? `€${grouped},${fracPart}` : `€${grouped}`;
  }
  return fracPart ? `${grouped},${fracPart} ₴` : `${grouped} ₴`;
}

export function computePriceDelta(
  base: number,
  final: number
): { deltaAmount: number; deltaPercent: number } {
  const deltaAmount = Math.round((final - base) * 100) / 100;
  const deltaPercent = base > 0 ? Math.round(((final - base) / base) * 1000) / 10 : 0;
  return { deltaAmount, deltaPercent };
}
