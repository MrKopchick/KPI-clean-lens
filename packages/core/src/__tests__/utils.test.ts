import { describe, expect, it } from 'vitest';
import {
  SCIENTIFIC_TAXONOMY,
  classifyRiskLevel,
  computeScanScore,
  createEmptyCountsByCategory,
  createEmptyCountsByType,
} from '../index.js';
import {
  compositeOver,
  getContrastRatio,
  getElementContrast,
  getRelativeLuminance,
  isAlarmColor,
  parseColor,
} from '../utils/color.js';
import { computePriceDelta, extractPrices, extractPrimaryPrice, formatPrice } from '../utils/price.js';

describe('color & WCAG 2.1 contrast utilities', () => {
  it('parses hex, rgb, rgba, modern slash syntax, transparent, and named colors', () => {
    expect(parseColor('#fff')).toEqual({ r: 255, g: 255, b: 255, a: 1 });
    expect(parseColor('#000000')).toEqual({ r: 0, g: 0, b: 0, a: 1 });
    expect(parseColor('#ff000080')).toMatchObject({ r: 255, g: 0, b: 0 });
    expect(parseColor('#ff000080')?.a).toBeCloseTo(128 / 255, 2);
    expect(parseColor('rgb(16, 185, 129)')).toEqual({ r: 16, g: 185, b: 129, a: 1 });
    expect(parseColor('rgba(17, 24, 39, 0.5)')).toEqual({ r: 17, g: 24, b: 39, a: 0.5 });
    expect(parseColor('rgb(255 0 0 / 50%)')).toEqual({ r: 255, g: 0, b: 0, a: 0.5 });
    expect(parseColor('transparent')).toEqual({ r: 0, g: 0, b: 0, a: 0 });
    expect(parseColor('crimson')).toEqual({ r: 220, g: 20, b: 60, a: 1 });
    expect(parseColor('not-a-color')).toBeNull();
  });

  it('parses CSS Color 4 oklch(), oklab(), and hsl() colors accurately (Tailwind v4)', () => {
    // Tailwind v4 emerald-700: oklch(0.508 0.118 165.612) -> dark emerald (~#047857)
    const emerald = parseColor('oklch(0.508 0.118 165.612)');
    expect(emerald).not.toBeNull();
    expect(emerald!.g).toBeGreaterThan(emerald!.r);
    expect(emerald!.g).toBeGreaterThan(emerald!.b);
    expect(getContrastRatio({ r: 255, g: 255, b: 255, a: 1 }, emerald!)).toBeGreaterThan(4.5);

    // Pure white and black in oklch / oklab
    expect(parseColor('oklch(1 0 0)')).toEqual({ r: 255, g: 255, b: 255, a: 1 });
    expect(parseColor('oklab(0 0 0 / 50%)')).toEqual({ r: 0, g: 0, b: 0, a: 0.5 });
    expect(parseColor('hsl(0 100% 50%)')).toEqual({ r: 255, g: 0, b: 0, a: 1 });
  });

  it('computes exact WCAG 2.1 luminance and contrast ratios', () => {
    const black = { r: 0, g: 0, b: 0, a: 1 };
    const white = { r: 255, g: 255, b: 255, a: 1 };
    expect(getRelativeLuminance(black)).toBeCloseTo(0, 5);
    expect(getRelativeLuminance(white)).toBeCloseTo(1, 5);
    expect(getContrastRatio(black, white)).toBeCloseTo(21, 2);
    expect(getContrastRatio(white, white)).toBeCloseTo(1, 2);
    // Mid-gray text (#767676) on white is ~4.54:1 (passes WCAG AA)
    expect(getContrastRatio(parseColor('#767676')!, white)).toBeGreaterThanOrEqual(4.5);
  });

  it('composites alpha-blended ancestor backgrounds accurately', () => {
    const fg = { r: 0, g: 0, b: 0, a: 0.5 };
    const bg = { r: 255, g: 255, b: 255, a: 1 };
    expect(compositeOver(fg, bg)).toEqual({ r: 128, g: 128, b: 128, a: 1 });

    document.body.innerHTML = `
      <div style="background-color: #0f172a;">
        <div style="background-color: rgba(255, 255, 255, 0.9);">
          <button id="btn" style="color: #94a3b8; opacity: 0.7; background-color: transparent;">Skip</button>
        </div>
      </div>
    `;
    const btn = document.getElementById('btn')!;
    const info = getElementContrast(btn, window);
    expect(info.bg.r).toBeGreaterThan(220);
    expect(info.opacity).toBeCloseTo(0.7, 2);
    expect(info.ratio).toBeLessThan(3.5);
  });

  it('identifies alarm colors (red/orange/amber) without flagging neutral grays or greens', () => {
    expect(isAlarmColor(parseColor('#dc2626'))).toBe(true);
    expect(isAlarmColor(parseColor('#ea580c'))).toBe(true);
    expect(isAlarmColor(parseColor('#f59e0b'))).toBe(true);
    expect(isAlarmColor(parseColor('#64748b'))).toBe(false);
    expect(isAlarmColor(parseColor('#16a34a'))).toBe(false);
  });
});

describe('multi-currency price parser', () => {
  it('parses UAH, USD, and EUR formats with spaces, NBSP, commas, and dots', () => {
    expect(extractPrimaryPrice('1 299 ₴')).toMatchObject({ amount: 1299, currency: 'UAH' });
    expect(extractPrimaryPrice('12\u00A0500,50 грн')).toMatchObject({ amount: 12500.5, currency: 'UAH' });
    expect(extractPrimaryPrice('UAH 499.90')).toMatchObject({ amount: 499.9, currency: 'UAH' });
    expect(extractPrimaryPrice('$1,299.99')).toMatchObject({ amount: 1299.99, currency: 'USD' });
    expect(extractPrimaryPrice('€1.299,50')).toMatchObject({ amount: 1299.5, currency: 'EUR' });
    expect(extractPrimaryPrice('99.00 EUR')).toMatchObject({ amount: 99, currency: 'EUR' });
    expect(extractPrimaryPrice('25$')).toMatchObject({ amount: 25, currency: 'USD' });
  });

  it('extracts adjacent prices without cross-pairing sentence punctuation', () => {
    const prices = extractPrices('100 грн. 200 грн.');
    expect(prices).toHaveLength(2);
    expect(prices[0]?.amount).toBe(100);
    expect(prices[1]?.amount).toBe(200);

    const prefixed = extractPrices('Товар №1 1 000 ₴');
    expect(prefixed).toHaveLength(1);
    expect(prefixed[0]?.amount).toBe(1000);
  });

  it('formats prices and computes accurate percentage deltas', () => {
    expect(formatPrice(1499, 'UAH')).toBe('1 499 ₴');
    expect(formatPrice(129.99, 'USD')).toBe('$129.99');
    expect(formatPrice(89.5, 'EUR')).toBe('€89,50');
    expect(computePriceDelta(1000, 1149)).toEqual({ deltaAmount: 149, deltaPercent: 14.9 });
  });
});

describe('scoring & taxonomy contracts', () => {
  it('computes rawScore, activeScore, and riskLevel per formula', () => {
    expect(classifyRiskLevel(0)).toBe('clean');
    expect(classifyRiskLevel(1)).toBe('low');
    expect(classifyRiskLevel(29)).toBe('low');
    expect(classifyRiskLevel(30)).toBe('moderate');
    expect(classifyRiskLevel(59)).toBe('moderate');
    expect(classifyRiskLevel(60)).toBe('high');
    expect(classifyRiskLevel(100)).toBe('high');

    const result = computeScanScore([
      { severity: 'high', confidence: 0.9, neutralized: false },
      { severity: 'medium', confidence: 0.2, neutralized: false }, // clamped to 0.5 -> 7
      { severity: 'high', confidence: 1.0, neutralized: true },
    ]);
    // rawScore = round(22*0.9 + 14*0.5 + 22*1.0) = round(19.8 + 7 + 22) = 49
    // activeScore = round(19.8 + 7) = 27
    expect(result.rawScore).toBe(49);
    expect(result.activeScore).toBe(27);
    expect(result.riskLevel).toBe('low');

    expect(Object.keys(createEmptyCountsByType())).toHaveLength(8);
    expect(Object.keys(createEmptyCountsByCategory())).toHaveLength(6);
  });

  it('contains all 8 taxonomy entries with verified Mathur et al. (2019) figures only', () => {
    const keys = Object.keys(SCIENTIFIC_TAXONOMY);
    expect(keys).toHaveLength(8);
    expect(SCIENTIFIC_TAXONOMY['fake-scarcity'].mathurFactUk).toContain('632');
    expect(SCIENTIFIC_TAXONOMY['fake-scarcity'].mathurFactUk).toContain('581');
    expect(SCIENTIFIC_TAXONOMY['fake-urgency'].mathurFactUk).toContain('393');
    expect(SCIENTIFIC_TAXONOMY['fake-urgency'].mathurFactUk).toContain('361');
    expect(SCIENTIFIC_TAXONOMY['fake-urgency'].mathurFactUk).toContain('140');
    expect(SCIENTIFIC_TAXONOMY['fake-social-proof'].mathurFactUk).toContain('313');
    expect(SCIENTIFIC_TAXONOMY['fake-social-proof'].mathurFactUk).toContain('264');
    expect(SCIENTIFIC_TAXONOMY.confirmshaming.mathurFactUk).toContain('169');
    expect(SCIENTIFIC_TAXONOMY['fake-social-proof'].mathurFactUk).toContain('22');

    for (const meta of Object.values(SCIENTIFIC_TAXONOMY)) {
      expect(meta.brignullName.length).toBeGreaterThan(3);
      expect(meta.titleUk.length).toBeGreaterThan(3);
      expect(meta.system1TriggerUk.length).toBeGreaterThan(10);
      expect(meta.system2PromptUk.endsWith('?')).toBe(true);
      expect(meta.mathurFactUk).toContain('11K');
    }
  });
});
