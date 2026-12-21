import { DATA_NEUTRALIZED_ATTR, DETECTION_THRESHOLDS } from '../constants.js';
import type { HeuristicRule, RuleContext, RuleDetectionMatch } from '../types.js';
import { getElementContrast, getSaturation } from '../utils/color.js';
import {
  getElementAreaMetrics,
  getNormalizedText,
  getTextPreview,
  isElementVisible,
  isNeutralizedElement,
  roundTo,
} from '../utils/dom.js';

const CONTROL_SELECTOR =
  'button, a[role="button"], [role="button"], input[type="submit"], input[type="button"], a[href]';

const CHOICE_CONTEXT_RE =
  /(cookie|кукі|cookies|конфіденц|privacy|згод|consent|прийняти|приймаю|погод|відхилити|відмов|налаштув|accept|agree|allow|reject|decline|deny|settings|customize|preferences|necessary|лише необхідн|тільки необхідн|продовжити|оформити|підписатися|пропустити|закрити|пізніше|skip|no thanks|ні,?\s*дякую|не хочу|зберегти|tarif|тариф|plan|offer|пропозиц)/i;

const OBSTRUCTION_CANCEL_RE =
  /(скасувати\s+підписк|відписатис|видалити\s+акаунт|видалити\s+профіль|деактивувати\s+акаунт|cancel\s+(?:my\s+)?subscription|unsubscribe|delete\s+(?:my\s+)?account|close\s+(?:my\s+)?account|end\s+membership|cancel\s+plan)/i;

const UTILITY_STEPPER_RE =
  /^(?:[+\-−×]|зменшити|збільшити|менше|більше|видалити|decrease|increase|minus|plus|remove|delete\s+item)/i;

interface ControlMetrics {
  el: HTMLElement;
  text: string;
  area: number;
  width: number;
  height: number;
  fontSize: number;
  fontWeight: number;
  contrast: number;
  opacity: number;
  bgSat: number;
  prominence: number;
  isButtonLike: boolean;
}

function isButtonLikeControl(el: HTMLElement): boolean {
  const tag = el.tagName.toUpperCase();
  if (tag === 'BUTTON' || tag === 'INPUT') return true;
  if (el.getAttribute('role') === 'button') return true;
  return false;
}

function isDisabledControl(el: HTMLElement): boolean {
  if ((el as HTMLButtonElement).disabled) return true;
  if (el.getAttribute('aria-disabled') === 'true') return true;
  return false;
}

function computeProminence(m: Omit<ControlMetrics, 'prominence'>): number {
  const areaTerm = Math.log1p(m.area) * 1.4;
  const contrastTerm = Math.min(21, m.contrast) * 0.7;
  const opacityTerm = m.opacity * 4.0;
  const weightTerm = (m.fontWeight / 100) * 0.45;
  const satTerm = m.bgSat * 3.5;
  return areaTerm + contrastTerm + opacityTerm + weightTerm + satTerm;
}

function measureControl(el: HTMLElement, win: Window): ControlMetrics {
  const box = getElementAreaMetrics(el, win);
  const contrastInfo = getElementContrast(el, win);
  const bgSat = contrastInfo.bgRaw.a > 0.12 ? getSaturation(contrastInfo.bgRaw) : 0;
  const partial: Omit<ControlMetrics, 'prominence'> = {
    el,
    text: getTextPreview(el, 60),
    area: box.area,
    width: box.width,
    height: box.height,
    fontSize: box.fontSize,
    fontWeight: box.fontWeight,
    contrast: contrastInfo.ratio,
    opacity: contrastInfo.opacity,
    bgSat,
    isButtonLike: isButtonLikeControl(el),
  };
  return {
    ...partial,
    prominence: computeProminence(partial),
  };
}

const SEMANTIC_SECTION_SELECTOR = 'section, article, form, aside, [role="dialog"]';

function getSemanticSection(el: HTMLElement, root: HTMLElement): HTMLElement | null {
  let cur: HTMLElement | null = el.parentElement;
  while (cur && cur !== root) {
    if (cur.matches(SEMANTIC_SECTION_SELECTOR)) {
      return cur;
    }
    cur = cur.parentElement;
  }
  return null;
}

function hasNeutralizedChoiceSibling(container: Element): boolean {
  const neutralized = container.querySelectorAll(`[${DATA_NEUTRALIZED_ATTR}]`);
  for (const node of Array.from(neutralized)) {
    const val = node.getAttribute(DATA_NEUTRALIZED_ATTR) ?? '';
    if (val.startsWith('visual-interference:') || val.startsWith('obstruction:')) {
      return true;
    }
  }
  return false;
}

function findChoiceContainers(root: HTMLElement, controls: HTMLElement[]): HTMLElement[] {
  const containerSet = new Set<HTMLElement>();

  for (const ctrl of controls) {
    let parent = ctrl.parentElement;
    let hops = 0;
    while (parent && hops < 3) {
      // Stop climbing if this control's own action group already contains a neutralized counterpart.
      if (hasNeutralizedChoiceSibling(parent)) {
        break;
      }
      const contained = controls.filter((c) => parent!.contains(c));
      if (contained.length >= 2 && contained.length <= 5) {
        containerSet.add(parent);
        break;
      }
      if (parent === root || parent.matches(SEMANTIC_SECTION_SELECTOR)) break;
      parent = parent.parentElement;
      hops += 1;
    }
  }

  return Array.from(containerSet);
}

function hasChoicePairSemantics(
  container: HTMLElement,
  a: ControlMetrics,
  b: ControlMetrics
): boolean {
  if (a.isButtonLike && b.isButtonLike) return true;
  const combined = `${a.text} ${b.text} ${getNormalizedText(container).slice(0, 260)}`;
  return CHOICE_CONTEXT_RE.test(combined);
}

function isInsideNavigation(el: HTMLElement, root: HTMLElement): boolean {
  let cur: HTMLElement | null = el;
  while (cur && cur !== root) {
    const tag = cur.tagName.toUpperCase();
    if (tag === 'NAV' || cur.getAttribute('role') === 'navigation') return true;
    cur = cur.parentElement;
  }
  return false;
}

export const visualInterferenceRule: HeuristicRule = {
  id: 'rule-visual-interference',
  type: 'visual-interference',
  defaultSeverity: 'high',

  detect(ctx: RuleContext): RuleDetectionMatch[] {
    const rawControls = Array.from(ctx.root.querySelectorAll<HTMLElement>(CONTROL_SELECTOR));
    const controls = rawControls.filter((el) => {
      if (ctx.isIgnored(el)) return false;
      if (isNeutralizedElement(el)) return false;
      if (isDisabledControl(el)) return false;
      if (!isElementVisible(el, ctx.win)) return false;
      const text = getTextPreview(el, 80);
      if (!text) return false;
      if (UTILITY_STEPPER_RE.test(text)) return false;
      if (isInsideNavigation(el, ctx.root) && !isButtonLikeControl(el)) return false;
      return true;
    });

    const containers = findChoiceContainers(ctx.root, controls);
    // Process smaller containers first so we match the tightest asymmetric choice group.
    containers.sort((a, b) => a.querySelectorAll('*').length - b.querySelectorAll('*').length);

    const matchedElements = new Set<HTMLElement>();
    const matches: RuleDetectionMatch[] = [];

    for (const container of containers) {
      if (ctx.isIgnored(container)) continue;

      const groupControls = controls.filter(
        (c) => container.contains(c) && !matchedElements.has(c)
      );
      if (groupControls.length < 2) continue;

      const metrics = groupControls.map((c) => measureControl(c, ctx.win));
      let bestPair: {
        dominant: ControlMetrics;
        suppressed: ControlMetrics;
        areaRatio: number;
        contrastDelta: number;
        dominanceIndex: number;
        confidence: number;
      } | null = null;

      for (let i = 0; i < metrics.length; i += 1) {
        for (let j = i + 1; j < metrics.length; j += 1) {
          const first = metrics[i]!;
          const second = metrics[j]!;
          if (first.el.contains(second.el) || second.el.contains(first.el)) continue;

          // Never pair controls belonging to different semantic sections/cards/forms.
          if (getSemanticSection(first.el, ctx.root) !== getSemanticSection(second.el, ctx.root)) {
            continue;
          }

          const [dominant, suppressed] =
            first.prominence >= second.prominence ? [first, second] : [second, first];

          // Avoid double-flagging explicit hard-to-cancel subscription links owned by obstruction rule.
          if (OBSTRUCTION_CANCEL_RE.test(suppressed.text)) continue;

          if (!hasChoicePairSemantics(container, dominant, suppressed)) continue;

          const areaRatio = dominant.area / Math.max(1, suppressed.area);
          const contrastDelta = dominant.contrast - suppressed.contrast;
          const weightDelta = dominant.fontWeight - suppressed.fontWeight;
          const satDelta = dominant.bgSat - suppressed.bgSat;
          const lowContrast = suppressed.contrast < DETECTION_THRESHOLDS.wcagAaNormalText;
          const lowOpacity = suppressed.opacity < DETECTION_THRESHOLDS.suppressedOpacityMax;

          // Require genuine visual suppression on the weaker option so two readable high-contrast
          // controls (e.g. WCAG AAA >= 7:1 at full opacity) are never falsely paired as interference.
          const hasTrueSuppression =
            lowContrast ||
            lowOpacity ||
            (contrastDelta >= DETECTION_THRESHOLDS.visualContrastDeltaMin &&
              suppressed.contrast < 7.0) ||
            (weightDelta >= 200 &&
              suppressed.contrast < 7.0 &&
              (suppressed.bgSat < 0.2 || contrastDelta >= 1.0));

          const strongAreaAsymmetry =
            areaRatio >= DETECTION_THRESHOLDS.visualAreaRatioMin && hasTrueSuppression;
          const strongContrastAsymmetry =
            contrastDelta >= DETECTION_THRESHOLDS.visualContrastDeltaMin &&
            (lowContrast || lowOpacity) &&
            (areaRatio >= 1.15 || satDelta >= 0.25 || weightDelta >= 100);
          const strongOpacityAndColor =
            lowOpacity &&
            lowContrast &&
            dominant.contrast >= 3.8 &&
            (satDelta >= 0.25 || areaRatio >= 1.2);

          if (!strongAreaAsymmetry && !strongContrastAsymmetry && !strongOpacityAndColor) {
            continue;
          }

          const dominanceIndex = roundTo(
            Math.max(1, areaRatio) * 0.45 +
              Math.max(0, contrastDelta) * 0.35 +
              Math.max(0, dominant.opacity - suppressed.opacity) * 2.5 +
              Math.max(0, satDelta) * 2.0 +
              Math.max(0, weightDelta / 300) * 0.8,
            2
          );

          const hasContextCue = CHOICE_CONTEXT_RE.test(
            `${dominant.text} ${suppressed.text} ${getNormalizedText(container).slice(0, 260)}`
          );

          let confidence = 0.68;
          if (areaRatio >= DETECTION_THRESHOLDS.visualAreaRatioMin) confidence += 0.1;
          if (contrastDelta >= DETECTION_THRESHOLDS.visualContrastDeltaMin) confidence += 0.08;
          if (lowOpacity) confidence += 0.06;
          if (lowContrast) confidence += 0.04;
          if (hasContextCue) confidence += 0.04;
          confidence = roundTo(Math.min(0.97, confidence), 2);

          if (!bestPair || dominanceIndex > bestPair.dominanceIndex) {
            bestPair = {
              dominant,
              suppressed,
              areaRatio,
              contrastDelta,
              dominanceIndex,
              confidence,
            };
          }
        }
      }

      if (!bestPair) continue;

      matchedElements.add(bestPair.dominant.el);
      matchedElements.add(bestPair.suppressed.el);

      const areaRounded = roundTo(bestPair.areaRatio, 2);
      const domContrastRounded = roundTo(bestPair.dominant.contrast, 2);
      const supContrastRounded = roundTo(bestPair.suppressed.contrast, 2);
      const deltaContrastRounded = roundTo(bestPair.contrastDelta, 2);
      const domOpacityRounded = roundTo(bestPair.dominant.opacity, 2);
      const supOpacityRounded = roundTo(bestPair.suppressed.opacity, 2);

      matches.push({
        element: bestPair.suppressed.el,
        relatedElements: [bestPair.dominant.el, container],
        confidence: bestPair.confidence,
        severity: 'high',
        summaryUk: `Кнопка «${bestPair.dominant.text}» домінує над «${bestPair.suppressed.text}» (${areaRounded}× за площею, контраст ${domContrastRounded}:1 проти ${supContrastRounded}:1).`,
        telemetry: [
          {
            key: 'areaRatio',
            labelUk: 'Співвідношення площ',
            value: areaRounded,
            unit: '×',
            severityHint: bestPair.areaRatio >= DETECTION_THRESHOLDS.visualAreaRatioMin ? 'high' : 'medium',
          },
          {
            key: 'dominantContrast',
            labelUk: 'Контраст домінантної кнопки',
            value: domContrastRounded,
            unit: ':1',
          },
          {
            key: 'suppressedContrast',
            labelUk: 'Контраст приглушеної кнопки',
            value: supContrastRounded,
            unit: ':1',
            severityHint: bestPair.suppressed.contrast < DETECTION_THRESHOLDS.wcagAaNormalText ? 'high' : 'low',
          },
          {
            key: 'contrastDelta',
            labelUk: 'Дельта контрастності',
            value: deltaContrastRounded,
            unit: ':1',
          },
          {
            key: 'opacityDelta',
            labelUk: 'Прозорість (згода / відмова)',
            value: `${domOpacityRounded} / ${supOpacityRounded}`,
            severityHint: bestPair.suppressed.opacity < DETECTION_THRESHOLDS.suppressedOpacityMax ? 'medium' : 'low',
          },
          {
            key: 'fontWeightPair',
            labelUk: 'Насиченість шрифту',
            value: `${bestPair.dominant.fontWeight} / ${bestPair.suppressed.fontWeight}`,
          },
          {
            key: 'dominanceIndex',
            labelUk: 'Індекс візуального домінування',
            value: bestPair.dominanceIndex,
            severityHint: 'high',
          },
        ],
        meta: {
          suppressedElement: bestPair.suppressed.el,
          dominantElement: bestPair.dominant.el,
          containerElement: container,
        },
      });
    }

    return matches;
  },
};
