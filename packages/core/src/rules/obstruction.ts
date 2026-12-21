import { DETECTION_THRESHOLDS } from '../constants.js';
import type { HeuristicRule, RuleContext, RuleDetectionMatch } from '../types.js';
import { getElementContrast } from '../utils/color.js';
import {
  getComputedStyleSafe,
  getControlFontSize,
  getElementAreaMetrics,
  getNormalizedText,
  getTextPreview,
  isElementVisible,
  isNeutralizedElement,
  parsePx,
  roundTo,
} from '../utils/dom.js';

const CONTROL_SELECTOR = 'a, button, [role="button"], span[tabindex], div[role="button"]';

const EXPLICIT_CANCEL_RE =
  /(скасувати\s+підписк[а-яіїєґ]*|відписатис[ья]|видалити\s+(?:акаунт|профіль|обліковий\s+запис)|закрити\s+рахунок|відключити\s+автоподовж[а-яіїєґ]*|відмовитис[ья]\s+від\s+підписк[а-яіїєґ]*|припинити\s+підписк[а-яіїєґ]*|деактивувати\s+акаунт|скасувати\s+тариф|вимкнути\s+підписк[а-яіїєґ]*|скасувати\s+членств[а-яіїєґ]*|cancel\s+(?:my\s+)?subscription|unsubscribe|delete\s+(?:my\s+)?account|close\s+(?:my\s+)?account|end\s+membership|turn\s+off\s+auto-?\s?renew|opt\s+out|deactivate\s+account|cancel\s+plan)/i;

const SHORT_CANCEL_RE = /^(?:скасувати|відключити|видалити|cancel|disable)$/i;

const SUBSCRIPTION_CONTEXT_RE =
  /(підписк[а-яіїєґ]*|тариф[а-яіїєґ]*|акаунт[а-яіїєґ]*|автоподовж[а-яіїєґ]*|членств[а-яіїєґ]*|план[а-яіїєґ]*|subscription|membership|plan|account|billing|auto-?\s?renew)/i;

const RETENTION_CTA_RE =
  /(залишити|зберегти|продовжити|поновити|не\s+скасовувати|оформити|перейти|увімкнути|keep|stay|continue|retain|don'?t\s+cancel|resume|renew|subscribe|upgrade)/i;

function lacksButtonAffordance(el: HTMLElement, win: Window): boolean {
  const style = getComputedStyleSafe(el, win);
  const bg = getElementContrast(el, win).bgRaw;
  const borderWidth = parsePx(el.style?.borderWidth || style?.borderWidth);
  const borderStyle = (el.style?.borderStyle || style?.borderStyle || '').toLowerCase();
  const hasVisibleBorder = borderWidth > 0 && borderStyle !== 'none';
  const hasOpaqueBg = bg.a >= 0.25;
  const padX = parsePx(el.style?.paddingLeft || style?.paddingLeft) + parsePx(el.style?.paddingRight || style?.paddingRight);
  const padY = parsePx(el.style?.paddingTop || style?.paddingTop) + parsePx(el.style?.paddingBottom || style?.paddingBottom);
  return !hasVisibleBorder && !hasOpaqueBg && padX <= 4 && padY <= 4;
}

function findRetentionCta(el: HTMLElement, root: HTMLElement): HTMLElement | null {
  let container = el.parentElement;
  let hops = 0;
  while (container && hops < 4) {
    const candidates = Array.from(container.querySelectorAll<HTMLElement>(CONTROL_SELECTOR)).filter(
      (other) =>
        other !== el &&
        !el.contains(other) &&
        !other.contains(el) &&
        RETENTION_CTA_RE.test(getNormalizedText(other))
    );
    if (candidates.length > 0) {
      return candidates[0]!;
    }
    if (container === root) break;
    container = container.parentElement;
    hops += 1;
  }
  return null;
}

function hasSubscriptionContext(el: HTMLElement, root: HTMLElement): boolean {
  let container = el.parentElement;
  let hops = 0;
  while (container && hops < 4) {
    if (SUBSCRIPTION_CONTEXT_RE.test(getNormalizedText(container))) return true;
    if (container === root) break;
    container = container.parentElement;
    hops += 1;
  }
  return false;
}

export const obstructionRule: HeuristicRule = {
  id: 'rule-obstruction',
  type: 'obstruction',
  defaultSeverity: 'high',

  detect(ctx: RuleContext): RuleDetectionMatch[] {
    const controls = Array.from(ctx.root.querySelectorAll<HTMLElement>(CONTROL_SELECTOR));
    const matches: RuleDetectionMatch[] = [];

    for (const el of controls) {
      if (ctx.isIgnored(el)) continue;
      if (isNeutralizedElement(el)) continue;
      if (!isElementVisible(el, ctx.win)) continue;

      const text = getTextPreview(el, 100);
      if (!text) continue;

      const isExplicit = EXPLICIT_CANCEL_RE.test(text);
      const isShort = SHORT_CANCEL_RE.test(text) && hasSubscriptionContext(el, ctx.root);
      if (!isExplicit && !isShort) continue;

      const retentionCta = findRetentionCta(el, ctx.root);
      const fontSize = getControlFontSize(el, ctx.win);
      const contrastInfo = getElementContrast(el, ctx.win);
      const opacity = contrastInfo.opacity;
      const box = getElementAreaMetrics(el, ctx.win);
      const unstyled = lacksButtonAffordance(el, ctx.win);

      const retBox = retentionCta ? getElementAreaMetrics(retentionCta, ctx.win) : null;
      const retFontSize = retentionCta ? getControlFontSize(retentionCta, ctx.win) : 14;
      const areaRatio = retBox ? retBox.area / Math.max(1, box.area) : 1;

      const frictionSignals: string[] = [];
      if (fontSize < DETECTION_THRESHOLDS.obstructionFontSizeMaxPx) {
        frictionSignals.push('tiny-font');
      } else if (fontSize <= DETECTION_THRESHOLDS.obstructionFontSizeMaxPx && (unstyled || areaRatio >= 1.8)) {
        frictionSignals.push('small-font');
      }
      if (contrastInfo.ratio < DETECTION_THRESHOLDS.obstructionContrastMax) {
        frictionSignals.push('low-contrast');
      }
      if (opacity < DETECTION_THRESHOLDS.obstructionOpacityMax) {
        frictionSignals.push('low-opacity');
      }
      if (unstyled && retentionCta && areaRatio >= 1.8) {
        frictionSignals.push('hidden-affordance');
      }

      const hasStrongFriction =
        fontSize < DETECTION_THRESHOLDS.obstructionFontSizeMaxPx ||
        contrastInfo.ratio < DETECTION_THRESHOLDS.obstructionContrastMax ||
        opacity < DETECTION_THRESHOLDS.obstructionOpacityMax;

      if (!hasStrongFriction && frictionSignals.length < 2) {
        continue;
      }

      const confidence = roundTo(
        Math.min(
          0.97,
          0.72 +
            (fontSize < DETECTION_THRESHOLDS.obstructionFontSizeMaxPx ? 0.08 : 0) +
            (contrastInfo.ratio < DETECTION_THRESHOLDS.obstructionContrastMax ? 0.07 : 0) +
            (opacity < DETECTION_THRESHOLDS.obstructionOpacityMax ? 0.06 : 0) +
            (retentionCta ? 0.05 : 0) +
            (areaRatio >= 2.0 ? 0.04 : 0)
        ),
        2
      );

      matches.push({
        element: el,
        relatedElements: retentionCta ? [retentionCta] : [],
        confidence,
        severity: 'high',
        summaryUk: `Дія «${getTextPreview(el, 50)}» штучно прихована (шрифт ${roundTo(fontSize, 1)}px, контраст ${roundTo(contrastInfo.ratio, 2)}:1, прозорість ${roundTo(opacity, 2)}).`,
        telemetry: [
          {
            key: 'cancelFontSizePx',
            labelUk: 'Шрифт кнопки скасування',
            value: roundTo(fontSize, 1),
            unit: 'px',
            severityHint: fontSize <= DETECTION_THRESHOLDS.obstructionFontSizeMaxPx ? 'high' : 'low',
          },
          {
            key: 'retentionFontSizePx',
            labelUk: 'Шрифт CTA утримання',
            value: roundTo(retFontSize, 1),
            unit: 'px',
          },
          {
            key: 'cancelContrastRatio',
            labelUk: 'Контраст скасування',
            value: roundTo(contrastInfo.ratio, 2),
            unit: ':1',
            severityHint: contrastInfo.ratio < DETECTION_THRESHOLDS.obstructionContrastMax ? 'high' : 'low',
          },
          {
            key: 'cancelOpacity',
            labelUk: 'Прозорість скасування',
            value: roundTo(opacity, 2),
            severityHint: opacity < DETECTION_THRESHOLDS.obstructionOpacityMax ? 'high' : 'low',
          },
          {
            key: 'areaRatio',
            labelUk: 'Різниця площ (утримання / скасування)',
            value: roundTo(areaRatio, 2),
            unit: '×',
          },
          {
            key: 'frictionSignals',
            labelUk: 'Ознаки тертя',
            value: frictionSignals.join(', '),
          },
        ],
        meta: {
          retentionFontSizePx: retFontSize,
        },
      });
    }

    return matches;
  },
};
