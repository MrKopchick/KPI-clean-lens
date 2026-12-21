import type { HeuristicRule, RuleContext, RuleDetectionMatch } from '../types.js';
import {
  getCleanText,
  getTextPreview,
  isElementVisible,
  isNeutralizedElement,
  roundTo,
} from '../utils/dom.js';

interface ShamePattern {
  lang: 'uk' | 'en';
  cue: string;
  re: RegExp;
}

const SHAME_PATTERNS: ShamePattern[] = [
  {
    lang: 'uk',
    cue: 'love-overpaying',
    re: /(?:люблю|обожнюю|хочу|волію|віддаю\s+перевагу)\s+(?:переплачувати|платити\s+більше|платити\s+повну|втрачати\s+грош|ризикувати)/i,
  },
  {
    lang: 'uk',
    cue: 'refuse-savings',
    re: /(?:не\s+хочу|відмовляюсь\s+від|відмовлюсь\s+від|відмовитися\s+від|відмовитись\s+від|пропустити|не\s+люблю)\s+(?:економ[а-яіїєґ]*|заощадж[а-яіїєґ]*|вигод[а-яіїєґ]*|знижк[а-яіїєґ]*|бонус[а-яіїєґ]*|переваг[а-яіїєґ]*|вигідн[а-яіїєґ]*|кращ[а-яіїєґ]*\s+цін)/i,
  },
  {
    lang: 'uk',
    cue: 'indifferent-guilt',
    re: /(?:мені\s+байдуже|не\s+цікав[а-яіїєґ]*|не\s+потрібн[а-яіїєґ]*|не\s+важлив[а-яіїєґ]*)\s+(?:до\s+|на\s+)?(?:економ[а-яіїєґ]*|знижк[а-яіїєґ]*|вигод[а-яіїєґ]*|бонус[а-яіїєґ]*|грош[а-яіїєґ]*|захист[а-яіїєґ]*|безпек[а-яіїєґ]*|переваг[а-яіїєґ]*|мо[їє]\s+кошт)/i,
  },
  {
    lang: 'uk',
    cue: 'stay-without-benefit',
    re: /залишитис[ья]\s+без\s+(?:знижк[а-яіїєґ]*|вигод[а-яіїєґ]*|економ[а-яіїєґ]*|захист[а-яіїєґ]*|бонус[а-яіїєґ]*|переваг[а-яіїєґ]*)/i,
  },
  {
    lang: 'uk',
    cue: 'pay-full-price',
    re: /ні[,.\s–—-]+(?:дякую[,.\s–—-]+)?я\s+(?:платитиму|заплачу|хочу\s+платити)\s+повну\s+ціну/i,
  },
  {
    lang: 'en',
    cue: 'hate-saving',
    re: /i\s+(?:hate|dislike|don'?t\s+like|don'?t\s+want\s+to|don'?t\s+care\s+about)\s+(?:saving|save\s+money|discounts?|deals?|lower\s+prices?|free\s+offers?|my\s+money)/i,
  },
  {
    lang: 'en',
    cue: 'prefer-overpaying',
    re: /i\s+(?:prefer|love|like|choose|want)\s+(?:to\s+)?(?:pay(?:ing)?\s+full\s+price|pay(?:ing)?\s+more|overpay(?:ing)?|lose\s+money|miss(?:ing)?\s+out)/i,
  },
  {
    lang: 'en',
    cue: 'risk-or-pass-discount',
    re: /no(?:,?\s*thanks?)?[,.\s!–—-]+i'?ll?\s+(?:risk\s+it|pay\s+full\s+price|give\s+up\s+(?:my|the)\s+discount|pass\s+on\s+saving)/i,
  },
  {
    lang: 'en',
    cue: 'okay-losing',
    re: /i'?m\s+(?:okay|fine)\s+with\s+(?:paying\s+more|overpaying|losing)/i,
  },
];

const CONTROL_SELECTOR =
  'button, a, [role="button"], input[type="button"], input[type="submit"]';

function findPairedPositiveCta(el: HTMLElement, root: HTMLElement): HTMLElement | null {
  let container = el.parentElement;
  let hops = 0;
  while (container && hops < 3) {
    const siblings = Array.from(container.querySelectorAll<HTMLElement>(CONTROL_SELECTOR)).filter(
      (candidate) =>
        candidate !== el &&
        !el.contains(candidate) &&
        !candidate.contains(el) &&
        getCleanText(candidate).length > 0
    );
    if (siblings.length > 0) {
      return siblings[0]!;
    }
    if (container === root) break;
    container = container.parentElement;
    hops += 1;
  }
  return null;
}

export const confirmshamingRule: HeuristicRule = {
  id: 'rule-confirmshaming',
  type: 'confirmshaming',
  defaultSeverity: 'medium',

  detect(ctx: RuleContext): RuleDetectionMatch[] {
    const controls = Array.from(ctx.root.querySelectorAll<HTMLElement>(CONTROL_SELECTOR));
    const matches: RuleDetectionMatch[] = [];

    for (const el of controls) {
      if (ctx.isIgnored(el)) continue;
      if (isNeutralizedElement(el)) continue;
      if (!isElementVisible(el, ctx.win)) continue;

      const text = getTextPreview(el, 160);
      if (!text || text.length < 8) continue;

      const matched = SHAME_PATTERNS.find((pattern) => pattern.re.test(text));
      if (!matched) continue;

      const pairedCta = findPairedPositiveCta(el, ctx.root);
      const pairedCtaText = pairedCta ? getTextPreview(pairedCta, 80) : '';
      const confidence = roundTo(pairedCta ? 0.93 : 0.79, 2);

      matches.push({
        element: el,
        relatedElements: pairedCta ? [pairedCta] : [],
        confidence,
        severity: 'medium',
        summaryUk: `Відмова «${getTextPreview(el, 70)}» використовує емоційний тиск і почуття провини.`,
        telemetry: [
          {
            key: 'originalText',
            labelUk: 'Оригінальний текст відмови',
            value: text,
            severityHint: 'medium',
          },
          {
            key: 'pairedCtaText',
            labelUk: 'Парна CTA-кнопка згоди',
            value: pairedCtaText || '—',
          },
          {
            key: 'framingLanguage',
            labelUk: 'Мова фреймінгу',
            value: matched.lang,
          },
          {
            key: 'matchedCue',
            labelUk: 'Тип маніпуляції',
            value: matched.cue,
          },
        ],
        meta: {
          originalText: text,
          framingLanguage: matched.lang,
        },
      });
    }

    return matches;
  },
};
