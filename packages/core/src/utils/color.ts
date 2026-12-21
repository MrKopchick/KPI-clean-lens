export interface RgbaColor {
  r: number;
  g: number;
  b: number;
  a: number;
}

const NAMED_COLORS: Record<string, readonly [number, number, number]> = {
  black: [0, 0, 0],
  white: [255, 255, 255],
  red: [255, 0, 0],
  crimson: [220, 20, 60],
  darkred: [139, 0, 0],
  firebrick: [178, 34, 34],
  indianred: [205, 92, 92],
  coral: [255, 127, 80],
  tomato: [255, 99, 71],
  orangered: [255, 69, 0],
  orange: [255, 165, 0],
  darkorange: [255, 140, 0],
  gold: [255, 215, 0],
  yellow: [255, 255, 0],
  amber: [255, 191, 0],
  green: [0, 128, 0],
  darkgreen: [0, 100, 0],
  lime: [0, 255, 0],
  limegreen: [50, 205, 50],
  emerald: [16, 185, 129],
  teal: [0, 128, 128],
  cyan: [0, 255, 255],
  aqua: [0, 255, 255],
  blue: [0, 0, 255],
  darkblue: [0, 0, 139],
  navy: [0, 0, 128],
  royalblue: [65, 105, 225],
  dodgerblue: [30, 144, 255],
  indigo: [75, 0, 130],
  purple: [128, 0, 128],
  magenta: [255, 0, 255],
  pink: [255, 192, 203],
  deeppink: [255, 20, 147],
  brown: [165, 42, 42],
  maroon: [128, 0, 0],
  gray: [128, 128, 128],
  grey: [128, 128, 128],
  darkgray: [169, 169, 169],
  darkgrey: [169, 169, 169],
  dimgray: [105, 105, 105],
  dimgrey: [105, 105, 105],
  lightgray: [211, 211, 211],
  lightgrey: [211, 211, 211],
  silver: [192, 192, 192],
  gainsboro: [220, 220, 220],
  whitesmoke: [245, 245, 245],
  slategray: [112, 128, 144],
  slategrey: [112, 128, 144],
  lightslategray: [119, 136, 153],
  lightslategrey: [119, 136, 153],
  darkslategray: [47, 79, 79],
  darkslategrey: [47, 79, 79],
  beige: [245, 245, 220],
  ivory: [255, 255, 240],
  linen: [250, 240, 230],
  snow: [255, 250, 250],
};

export const DEFAULT_WHITE: RgbaColor = { r: 255, g: 255, b: 255, a: 1 };
export const DEFAULT_DARK: RgbaColor = { r: 17, g: 24, b: 39, a: 1 };

function clampByte(n: number): number {
  return Math.min(255, Math.max(0, Math.round(n)));
}

function clampAlpha(n: number): number {
  return Math.min(1, Math.max(0, n));
}

function parseChannel(raw: string): number | null {
  const token = raw.trim();
  if (token.endsWith('%')) {
    const pct = Number.parseFloat(token.slice(0, -1));
    if (!Number.isFinite(pct)) return null;
    return clampByte((pct / 100) * 255);
  }
  const value = Number.parseFloat(token);
  if (!Number.isFinite(value)) return null;
  return clampByte(value);
}

function parseAlpha(raw: string): number | null {
  const token = raw.trim();
  if (token.endsWith('%')) {
    const pct = Number.parseFloat(token.slice(0, -1));
    if (!Number.isFinite(pct)) return null;
    return clampAlpha(pct / 100);
  }
  const value = Number.parseFloat(token);
  if (!Number.isFinite(value)) return null;
  return clampAlpha(value);
}

export function parseColor(input: string | null | undefined): RgbaColor | null {
  if (!input) return null;
  const trimmed = input.trim().toLowerCase();
  if (!trimmed || trimmed === 'initial' || trimmed === 'inherit' || trimmed === 'unset' || trimmed === 'currentcolor') {
    return null;
  }
  if (trimmed === 'transparent') {
    return { r: 0, g: 0, b: 0, a: 0 };
  }

  const named = NAMED_COLORS[trimmed];
  if (named) {
    return { r: named[0], g: named[1], b: named[2], a: 1 };
  }

  if (trimmed.startsWith('#')) {
    const hex = trimmed.slice(1);
    if (hex.length === 3 || hex.length === 4) {
      const r = Number.parseInt(hex[0]! + hex[0]!, 16);
      const g = Number.parseInt(hex[1]! + hex[1]!, 16);
      const b = Number.parseInt(hex[2]! + hex[2]!, 16);
      const a = hex.length === 4 ? Number.parseInt(hex[3]! + hex[3]!, 16) / 255 : 1;
      if ([r, g, b, a].some((v) => Number.isNaN(v))) return null;
      return { r, g, b, a: clampAlpha(a) };
    }
    if (hex.length === 6 || hex.length === 8) {
      const r = Number.parseInt(hex.slice(0, 2), 16);
      const g = Number.parseInt(hex.slice(2, 4), 16);
      const b = Number.parseInt(hex.slice(4, 6), 16);
      const a = hex.length === 8 ? Number.parseInt(hex.slice(6, 8), 16) / 255 : 1;
      if ([r, g, b, a].some((v) => Number.isNaN(v))) return null;
      return { r, g, b, a: clampAlpha(a) };
    }
    return null;
  }

  const fnMatch = /^rgba?\(([^)]+)\)$/.exec(trimmed);
  if (fnMatch) {
    const body = fnMatch[1]!.trim();
    let channelsPart = body;
    let alphaPart: string | null = null;

    if (body.includes('/')) {
      const split = body.split('/');
      if (split.length !== 2) return null;
      channelsPart = split[0]!.trim();
      alphaPart = split[1]!.trim();
    }

    const tokens = channelsPart.includes(',')
      ? channelsPart.split(',').map((t) => t.trim())
      : channelsPart.split(/\s+/).filter(Boolean);

    if (tokens.length !== 3 && tokens.length !== 4) return null;
    const r = parseChannel(tokens[0]!);
    const g = parseChannel(tokens[1]!);
    const b = parseChannel(tokens[2]!);
    if (r === null || g === null || b === null) return null;

    let a = 1;
    if (tokens.length === 4) {
      const parsed = parseAlpha(tokens[3]!);
      if (parsed === null) return null;
      a = parsed;
    } else if (alphaPart !== null) {
      const parsed = parseAlpha(alphaPart);
      if (parsed === null) return null;
      a = parsed;
    }
    return { r, g, b, a };
  }

function linearToSrgbByte(c: number): number {
  const clamped = Math.min(1, Math.max(0, c));
  const srgb =
    clamped <= 0.0031308 ? 12.92 * clamped : 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055;
  return clampByte(srgb * 255);
}

function oklabToRgba(L: number, a: number, b: number, alpha: number): RgbaColor {
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.291485548 * b;

  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;

  const linR = +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
  const linG = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
  const linB = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s;

  return {
    r: linearToSrgbByte(linR),
    g: linearToSrgbByte(linG),
    b: linearToSrgbByte(linB),
    a: clampAlpha(alpha),
  };
}

function parseAngleDeg(raw: string): number | null {
  const token = raw.trim().toLowerCase();
  if (token === 'none') return 0;
  if (token.endsWith('deg')) {
    const v = Number.parseFloat(token.slice(0, -3));
    return Number.isFinite(v) ? v : null;
  }
  if (token.endsWith('rad')) {
    const v = Number.parseFloat(token.slice(0, -3));
    return Number.isFinite(v) ? (v * 180) / Math.PI : null;
  }
  if (token.endsWith('grad')) {
    const v = Number.parseFloat(token.slice(0, -4));
    return Number.isFinite(v) ? v * 0.9 : null;
  }
  if (token.endsWith('turn')) {
    const v = Number.parseFloat(token.slice(0, -4));
    return Number.isFinite(v) ? v * 360 : null;
  }
  const v = Number.parseFloat(token);
  return Number.isFinite(v) ? v : null;
}

function parseUnitOrPercent(raw: string, percentScale: number): number | null {
  const token = raw.trim().toLowerCase();
  if (token === 'none') return 0;
  if (token.endsWith('%')) {
    const pct = Number.parseFloat(token.slice(0, -1));
    return Number.isFinite(pct) ? (pct / 100) * percentScale : null;
  }
  const v = Number.parseFloat(token);
  return Number.isFinite(v) ? v : null;
}

function hslToRgba(hDeg: number, s: number, l: number, alpha: number): RgbaColor {
  const h = (((hDeg % 360) + 360) % 360) / 360;
  const sat = Math.min(1, Math.max(0, s));
  const lig = Math.min(1, Math.max(0, l));
  if (sat === 0) {
    const v = clampByte(lig * 255);
    return { r: v, g: v, b: v, a: clampAlpha(alpha) };
  }
  const q = lig < 0.5 ? lig * (1 + sat) : lig + sat - lig * sat;
  const p = 2 * lig - q;
  const hue2rgb = (tIn: number): number => {
    let t = tIn;
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  return {
    r: clampByte(hue2rgb(h + 1 / 3) * 255),
    g: clampByte(hue2rgb(h) * 255),
    b: clampByte(hue2rgb(h - 1 / 3) * 255),
    a: clampAlpha(alpha),
  };
}

function parseModernColorFn(trimmed: string): RgbaColor | null {
  const match = /^(oklch|oklab|hsla?)\(([^)]+)\)$/.exec(trimmed);
  if (!match) return null;
  const fn = match[1]!;
  const body = match[2]!.trim();

  let channelsPart = body;
  let alphaPart: string | null = null;
  if (body.includes('/')) {
    const split = body.split('/');
    if (split.length !== 2) return null;
    channelsPart = split[0]!.trim();
    alphaPart = split[1]!.trim();
  }

  const tokens = channelsPart.includes(',')
    ? channelsPart.split(',').map((t) => t.trim())
    : channelsPart.split(/\s+/).filter(Boolean);
  if (tokens.length !== 3 && tokens.length !== 4) return null;

  let alpha = 1;
  if (tokens.length === 4) {
    const parsed = parseAlpha(tokens[3]!);
    if (parsed === null) return null;
    alpha = parsed;
  } else if (alphaPart !== null) {
    const parsed = parseAlpha(alphaPart);
    if (parsed === null) return null;
    alpha = parsed;
  }

  if (fn === 'oklch') {
    const L = parseUnitOrPercent(tokens[0]!, 1);
    const C = parseUnitOrPercent(tokens[1]!, 0.4);
    const H = parseAngleDeg(tokens[2]!);
    if (L === null || C === null || H === null) return null;
    const hRad = (H * Math.PI) / 180;
    return oklabToRgba(L, C * Math.cos(hRad), C * Math.sin(hRad), alpha);
  }

  if (fn === 'oklab') {
    const L = parseUnitOrPercent(tokens[0]!, 1);
    const a = parseUnitOrPercent(tokens[1]!, 0.4);
    const b = parseUnitOrPercent(tokens[2]!, 0.4);
    if (L === null || a === null || b === null) return null;
    return oklabToRgba(L, a, b, alpha);
  }

  // hsl() / hsla()
  const H = parseAngleDeg(tokens[0]!);
  const S = parseUnitOrPercent(tokens[1]!, 1);
  const L = parseUnitOrPercent(tokens[2]!, 1);
  if (H === null || S === null || L === null) return null;
  return hslToRgba(H, S, L, alpha);
}

  const modern = parseModernColorFn(trimmed);
  if (modern) return modern;

  return null;
}

/**
 * Composites a foreground RGBA color over a background RGBA color using
 * standard Porter-Duff source-over alpha blending.
 */
export function compositeOver(foreground: RgbaColor, background: RgbaColor): RgbaColor {
  const fgA = clampAlpha(foreground.a);
  const bgA = clampAlpha(background.a);
  const outA = fgA + bgA * (1 - fgA);
  if (outA <= 0) {
    return { r: 0, g: 0, b: 0, a: 0 };
  }
  const r = (foreground.r * fgA + background.r * bgA * (1 - fgA)) / outA;
  const g = (foreground.g * fgA + background.g * bgA * (1 - fgA)) / outA;
  const b = (foreground.b * fgA + background.b * bgA * (1 - fgA)) / outA;
  return { r: clampByte(r), g: clampByte(g), b: clampByte(b), a: clampAlpha(outA) };
}

function srgbToLinear(channel: number): number {
  const c = Math.min(1, Math.max(0, channel / 255));
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

/** WCAG 2.1 relative luminance in [0, 1]. */
export function getRelativeLuminance(color: RgbaColor): number {
  const r = srgbToLinear(color.r);
  const g = srgbToLinear(color.g);
  const b = srgbToLinear(color.b);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG 2.1 contrast ratio in [1, 21]. */
export function getContrastRatio(foreground: RgbaColor, background: RgbaColor): number {
  const bg = background.a < 1 ? compositeOver(background, DEFAULT_WHITE) : background;
  const fg = foreground.a < 1 ? compositeOver(foreground, bg) : foreground;
  const l1 = getRelativeLuminance(fg);
  const l2 = getRelativeLuminance(bg);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export function getHsl(color: RgbaColor): { h: number | null; s: number; l: number } {
  const r = color.r / 255;
  const g = color.g / 255;
  const b = color.b / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  const l = (max + min) / 2;

  if (delta === 0) {
    return { h: null, s: 0, l };
  }

  const s = l > 0.5 ? delta / (2 - max - min) : delta / (max + min);
  let h = 0;
  if (max === r) {
    h = ((g - b) / delta + (g < b ? 6 : 0)) * 60;
  } else if (max === g) {
    h = ((b - r) / delta + 2) * 60;
  } else {
    h = ((r - g) / delta + 4) * 60;
  }
  return { h, s, l };
}

export function getSaturation(color: RgbaColor): number {
  return getHsl(color).s;
}

/** Identifies red, orange, or amber alarm-oriented hues. */
export function isAlarmColor(color: RgbaColor | null): boolean {
  if (!color || color.a < 0.45) return false;
  const { h, s, l } = getHsl(color);
  if (h === null || s < 0.42 || l < 0.14 || l > 0.88) return false;
  return h <= 46 || h >= 332;
}

function getInlineOrComputedColor(
  el: Element,
  win: Window,
  prop: 'backgroundColor' | 'color' | 'borderColor'
): RgbaColor | null {
  if ('style' in el) {
    const inlineVal = (el as HTMLElement).style?.[prop];
    if (inlineVal) {
      const parsedInline = parseColor(inlineVal);
      if (parsedInline) return parsedInline;
    }
  }
  try {
    const style = win.getComputedStyle(el);
    const val = style[prop];
    return parseColor(val);
  } catch {
    return null;
  }
}

/**
 * Resolves the effective opaque background color behind `el` by compositing
 * translucent ancestor backgrounds from root down to `el` over white.
 */
export function getEffectiveBackgroundColor(el: Element, win: Window): RgbaColor {
  const layers: RgbaColor[] = [];
  let current: Element | null = el;

  while (current) {
    const bg = getInlineOrComputedColor(current, win, 'backgroundColor');
    if (bg && bg.a > 0) {
      layers.push(bg);
      if (bg.a >= 0.999) break;
    }
    current = current.parentElement;
  }

  let acc: RgbaColor = DEFAULT_WHITE;
  for (let i = layers.length - 1; i >= 0; i -= 1) {
    acc = compositeOver(layers[i]!, acc);
  }
  return acc;
}

/** Resolves effective opacity by multiplying ancestor opacities down to `el`. */
export function getEffectiveOpacity(el: Element, win: Window): number {
  let opacity = 1;
  let current: Element | null = el;
  while (current) {
    let raw = '';
    if ('style' in current && (current as HTMLElement).style?.opacity) {
      raw = (current as HTMLElement).style.opacity;
    } else {
      try {
        raw = win.getComputedStyle(current).opacity;
      } catch {
        raw = '';
      }
    }
    if (raw) {
      const parsed = Number.parseFloat(raw);
      if (Number.isFinite(parsed)) {
        opacity *= Math.min(1, Math.max(0, parsed));
      }
    }
    current = current.parentElement;
  }
  return opacity;
}

export interface ElementContrastInfo {
  ratio: number;
  fg: RgbaColor;
  bg: RgbaColor;
  fgRaw: RgbaColor;
  bgRaw: RgbaColor;
  opacity: number;
}

export function getElementContrast(el: Element, win: Window): ElementContrastInfo {
  const bgRaw = getInlineOrComputedColor(el, win, 'backgroundColor') ?? { r: 0, g: 0, b: 0, a: 0 };
  const bg = getEffectiveBackgroundColor(el, win);

  let fgRaw: RgbaColor | null = null;
  let cursor: Element | null = el;
  while (cursor) {
    const candidate = getInlineOrComputedColor(cursor, win, 'color');
    if (candidate) {
      fgRaw = candidate;
      break;
    }
    cursor = cursor.parentElement;
  }
  const effectiveFgRaw = fgRaw ?? DEFAULT_DARK;
  const opacity = getEffectiveOpacity(el, win);

  // Reflect element opacity in effective foreground luminance when translucent.
  const fgWithOpacity: RgbaColor = {
    ...effectiveFgRaw,
    a: effectiveFgRaw.a * opacity,
  };
  const fg = compositeOver(fgWithOpacity, bg);
  const ratio = getContrastRatio(fg, bg);

  return {
    ratio,
    fg,
    bg,
    fgRaw: effectiveFgRaw,
    bgRaw,
    opacity,
  };
}

export function getElementBorderColor(el: Element, win: Window): RgbaColor | null {
  return getInlineOrComputedColor(el, win, 'borderColor');
}
