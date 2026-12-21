import { DATA_IGNORE_ATTR, DATA_NEUTRALIZED_ATTR } from '../constants.js';

const SKIP_TAGS = new Set([
  'SCRIPT',
  'STYLE',
  'NOSCRIPT',
  'TEMPLATE',
  'META',
  'LINK',
  'HEAD',
  'TITLE',
  'SVG',
  'PATH',
  'CIRCLE',
  'RECT',
  'LINE',
  'POLYLINE',
  'POLYGON',
]);

export function isSkippableTag(el: Element): boolean {
  return SKIP_TAGS.has(el.tagName.toUpperCase());
}

export function isIgnored(el: Element | null | undefined, ignoreAttr = DATA_IGNORE_ATTR): boolean {
  if (!el) return true;
  let current: Element | null = el;
  while (current) {
    if (current.getAttribute(ignoreAttr) === 'true') {
      return true;
    }
    current = current.parentElement;
  }
  return false;
}

export function isNeutralizedElement(el: Element | null | undefined): boolean {
  return Boolean(el && el.hasAttribute(DATA_NEUTRALIZED_ATTR));
}

export function parsePx(value: string | null | undefined, rootFontSize = 16): number {
  if (!value) return 0;
  const trimmed = value.trim().toLowerCase();
  if (!trimmed || trimmed === 'auto' || trimmed === 'none') return 0;
  const num = Number.parseFloat(trimmed);
  if (!Number.isFinite(num)) return 0;
  if (trimmed.endsWith('rem') || trimmed.endsWith('em')) {
    return num * rootFontSize;
  }
  if (trimmed.endsWith('pt')) {
    return num * (4 / 3);
  }
  return num;
}

export function parseFontWeight(value: string | null | undefined): number {
  if (!value) return 400;
  const trimmed = value.trim().toLowerCase();
  if (trimmed === 'normal') return 400;
  if (trimmed === 'bold' || trimmed === 'bolder') return 700;
  if (trimmed === 'lighter') return 300;
  const num = Number.parseInt(trimmed, 10);
  return Number.isFinite(num) ? num : 400;
}

export function getComputedStyleSafe(el: Element, win: Window): CSSStyleDeclaration | null {
  try {
    return win.getComputedStyle(el);
  } catch {
    return null;
  }
}

export function isElementVisible(el: HTMLElement, win: Window): boolean {
  if (isSkippableTag(el)) return false;
  if (el.hidden) return false;
  if (el.getAttribute('aria-hidden') === 'true') return false;

  const style = getComputedStyleSafe(el, win);
  if (style) {
    if (style.display === 'none') return false;
    if (style.visibility === 'hidden' || style.visibility === 'collapse') return false;
    const opacityRaw = el.style?.opacity || style.opacity;
    if (opacityRaw) {
      const opacity = Number.parseFloat(opacityRaw);
      if (Number.isFinite(opacity) && opacity <= 0) return false;
    }
  }
  return true;
}

function escapeIdent(raw: string): string {
  if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') {
    return CSS.escape(raw);
  }
  return raw.replace(/([^a-zA-Z0-9_-])/g, '\\$1');
}

export function buildSelector(el: Element, root?: Element): string {
  if (el.id) {
    const scope = root ?? el.ownerDocument;
    try {
      const idSel = `#${escapeIdent(el.id)}`;
      const matches = scope ? scope.querySelectorAll(idSel) : [];
      if (matches.length <= 1) {
        return idSel;
      }
    } catch {
      return `#${escapeIdent(el.id)}`;
    }
  }

  const segments: string[] = [];
  let current: Element | null = el;

  while (current && current !== root && current.nodeType === 1) {
    const tag = current.tagName.toLowerCase();
    if (current.id) {
      segments.unshift(`#${escapeIdent(current.id)}`);
      break;
    }
    const parent: Element | null = current.parentElement;
    if (!parent) {
      segments.unshift(tag);
      break;
    }
    const siblings = Array.from(parent.children).filter(
      (child) => child.tagName.toLowerCase() === tag
    );
    if (siblings.length > 1) {
      const index = siblings.indexOf(current) + 1;
      segments.unshift(`${tag}:nth-of-type(${index})`);
    } else {
      segments.unshift(tag);
    }
    if (tag === 'body' || tag === 'html') break;
    current = parent;
  }

  return segments.join(' > ') || el.tagName.toLowerCase();
}

/** Deterministic FNV-1a 32-bit hash formatted as base36. */
export function stableHash(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(36).padStart(7, '0');
}

export function getCleanText(el: Element, ignoreAttr = DATA_IGNORE_ATTR): string {
  const parts: string[] = [];
  const walk = (node: Node): void => {
    if (node.nodeType === 3) {
      parts.push(node.nodeValue ?? '');
      return;
    }
    if (node.nodeType !== 1) return;
    const elem = node as Element;
    if (elem.getAttribute(ignoreAttr) === 'true') return;
    if (isSkippableTag(elem)) return;
    for (const child of Array.from(elem.childNodes)) {
      walk(child);
    }
    const tag = elem.tagName.toUpperCase();
    if (tag === 'BR' || tag === 'DIV' || tag === 'P' || tag === 'LI' || tag === 'TR' || tag === 'TD') {
      parts.push(' ');
    }
  };
  walk(el);
  return parts.join('').replace(/\s+/g, ' ').trim();
}

export function getTextPreview(el: Element, maxLen = 120): string {
  let raw = '';
  if (el.tagName.toUpperCase() === 'INPUT') {
    const input = el as HTMLInputElement;
    raw = input.value || input.getAttribute('aria-label') || input.placeholder || '';
  } else {
    raw = getCleanText(el) || el.getAttribute('aria-label') || el.getAttribute('title') || '';
  }
  const normalized = raw.replace(/\s+/g, ' ').trim();
  if (normalized.length <= maxLen) return normalized;
  return `${normalized.slice(0, maxLen - 1).trimEnd()}…`;
}

export function getNormalizedText(el: Element): string {
  return getCleanText(el).toLowerCase();
}

export function getDomDistance(a: Element, b: Element): number {
  if (a === b) return 0;
  const ancestorsA = new Map<Element, number>();
  let cur: Element | null = a;
  let step = 0;
  while (cur) {
    ancestorsA.set(cur, step);
    cur = cur.parentElement;
    step += 1;
  }
  cur = b;
  step = 0;
  while (cur) {
    const distA = ancestorsA.get(cur);
    if (distA !== undefined) {
      return distA + step;
    }
    cur = cur.parentElement;
    step += 1;
  }
  return Number.POSITIVE_INFINITY;
}

export interface ElementAreaMetrics {
  width: number;
  height: number;
  area: number;
  fontSize: number;
  fontWeight: number;
  isEstimated: boolean;
}

function resolvePaddingHorizontal(style: CSSStyleDeclaration | null, inline: CSSStyleDeclaration | undefined): number {
  const pl = parsePx(inline?.paddingLeft || style?.paddingLeft);
  const pr = parsePx(inline?.paddingRight || style?.paddingRight);
  if (pl > 0 || pr > 0) return pl + pr;
  const shorthand = inline?.padding || style?.padding || '';
  const parts = shorthand.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parsePx(parts[0]) * 2;
  if (parts.length === 2 || parts.length === 3) return parsePx(parts[1]) * 2;
  if (parts.length >= 4) return parsePx(parts[1]) + parsePx(parts[3]);
  return 0;
}

function resolvePaddingVertical(style: CSSStyleDeclaration | null, inline: CSSStyleDeclaration | undefined): number {
  const pt = parsePx(inline?.paddingTop || style?.paddingTop);
  const pb = parsePx(inline?.paddingBottom || style?.paddingBottom);
  if (pt > 0 || pb > 0) return pt + pb;
  const shorthand = inline?.padding || style?.padding || '';
  const parts = shorthand.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parsePx(parts[0]) * 2;
  if (parts.length >= 2) return parsePx(parts[0]) * 2;
  return 0;
}

/**
 * Returns real layout box metrics via `getBoundingClientRect()`, falling back
 * to CSS-derived box estimation in headless DOM environments (e.g. jsdom) where
 * unmocked rects report 0x0.
 */
export function getElementAreaMetrics(el: HTMLElement, win: Window): ElementAreaMetrics {
  const style = getComputedStyleSafe(el, win);
  const inline = el.style;
  const fontSize = parsePx(inline?.fontSize || style?.fontSize) || 16;
  const fontWeight = parseFontWeight(inline?.fontWeight || style?.fontWeight);

  let width = 0;
  let height = 0;
  let isEstimated = false;

  if (typeof el.getBoundingClientRect === 'function') {
    const rect = el.getBoundingClientRect();
    width = rect.width;
    height = rect.height;
  }

  if (width <= 0 || height <= 0) {
    isEstimated = true;
    const explicitW = parsePx(inline?.width || style?.width) || parsePx(inline?.minWidth || style?.minWidth);
    const explicitH = parsePx(inline?.height || style?.height) || parsePx(inline?.minHeight || style?.minHeight);
    const padX = resolvePaddingHorizontal(style, inline);
    const padY = resolvePaddingVertical(style, inline);
    const textLen = Math.max(1, getTextPreview(el, 48).length);

    if (width <= 0) {
      width = explicitW > 0 ? explicitW : textLen * fontSize * 0.56 + padX;
    }
    if (height <= 0) {
      height = explicitH > 0 ? explicitH : fontSize * 1.25 + padY;
    }
  }

  return {
    width,
    height,
    area: Math.max(1, width * height),
    fontSize,
    fontWeight,
    isEstimated,
  };
}

export function hasAlarmAnimation(el: Element, win: Window): boolean {
  const checkSingle = (node: Element): boolean => {
    const style = getComputedStyleSafe(node, win);
    const animName = (
      (node as HTMLElement).style?.animationName ||
      style?.animationName ||
      ''
    ).trim().toLowerCase();
    const animShorthand = (
      (node as HTMLElement).style?.animation ||
      style?.animation ||
      ''
    ).trim().toLowerCase();

    if (animName && animName !== 'none') return true;
    if (animShorthand && animShorthand !== 'none' && !animShorthand.startsWith('none ')) return true;

    const className = typeof node.className === 'string' ? node.className.toLowerCase() : '';
    if (/\b(animate-pulse|animate-bounce|animate-ping|pulse|pulsing|blink|flash|shake|urgency-pulse)\b/.test(className)) {
      return true;
    }
    return false;
  };

  if (checkSingle(el)) return true;
  for (const child of Array.from(el.querySelectorAll('*')).slice(0, 8)) {
    if (checkSingle(child)) return true;
  }
  return false;
}

export function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function getControlFontSize(el: HTMLElement, win: Window): number {
  const style = getComputedStyleSafe(el, win);
  return parsePx(el.style?.fontSize || style?.fontSize) || 16;
}
