import type { HeuristicRule, RuleContext, RuleDetectionMatch, TelemetryMetric } from '../types.js';
import {
  getCleanText,
  isElementVisible,
  isNeutralizedElement,
  roundTo,
} from '../utils/dom.js';
import { extractPrimaryPrice, formatPrice } from '../utils/price.js';

type PreselectionRisk = 'paid-addon' | 'recurring-consent' | 'marketing';

const PAID_ADDON_RE =
  /(страх[а-яіїєґ]*|гарант[а-яіїєґ]*|пакуван[а-яіїєґ]*|подарун[а-яіїєґ]*|експрес|додатков[а-яіїєґ]*\s+(?:послуг|захист|підтримк|опці)|розширен[а-яіїєґ]*\s+гарант|захист\s+покупк|пріоритетн[а-яіїєґ]*\s+оброб|сервісн[а-яіїєґ]*\s+пакет|доплата|insurance|warranty|protection|gift\s*wrap|packaging|express\s+processing|priority|add-?on|upsell|extended\s+care|device\s+care)/i;

const RECURRING_RE =
  /(автоподовж[а-яіїєґ]*|автосписан[а-яіїєґ]*|автоматичн[а-яіїєґ]*\s+продовж|щомісяч[а-яіїєґ]*|щороку|підписк[а-яіїєґ]*|рекурент[а-яіїєґ]*|пробн[а-яіїєґ]*\s+період|auto-?\s?renew[a-z]*|subscription|recurring|billed\s+(?:monthly|annually|yearly)|free\s+trial)/i;

const MARKETING_RE =
  /(розсилк[а-яіїєґ]*|новин[а-яіїєґ]*|реклам[а-яіїєґ]*|маркетинг[а-яіїєґ]*|промо[а-яіїєґ]*|партнер[а-яіїєґ]*|треті[а-яіїєґ]*\s+(?:особ|сторон)|смс|sms|email-?\s*розсилк|персоналізован[а-яіїєґ]*\s+пропозиц|спеціальн[а-яіїєґ]*\s+пропозиц|newsletter|marketing|promotional|offers?\s+and\s+updates|third-?\s?part|partner\s+offers)/i;

const BENIGN_REQUIRED_RE =
  /(умов[а-яіїєґ]*\s+використання|політик[а-яіїєґ]*\s+конфіденц|публічн[а-яіїєґ]*\s+оферт|правил[а-яіїєґ]*\s+(?:сайту|сервісу)|запам'?ятати\s+мене|terms\s+(?:of\s+service|and\s+conditions)|privacy\s+policy|remember\s+me)/i;

const initialCheckedLedger = new WeakMap<HTMLElement, boolean>();

function isControlCurrentlyChecked(el: HTMLElement): boolean {
  if (el.tagName.toUpperCase() === 'INPUT') {
    return (el as HTMLInputElement).checked;
  }
  return el.getAttribute('aria-checked') === 'true';
}

function getControlInitialChecked(el: HTMLElement): boolean {
  const cached = initialCheckedLedger.get(el);
  if (cached !== undefined) return cached;

  const initiallyChecked =
    el.tagName.toUpperCase() === 'INPUT'
      ? (el as HTMLInputElement).defaultChecked ||
        (el as HTMLInputElement).checked ||
        el.hasAttribute('checked')
      : el.getAttribute('aria-checked') === 'true';

  initialCheckedLedger.set(el, initiallyChecked);
  return initiallyChecked;
}

function isDisabled(el: HTMLElement): boolean {
  if ((el as HTMLInputElement).disabled) return true;
  if (el.getAttribute('aria-disabled') === 'true') return true;
  return false;
}

function getControlContextText(el: HTMLElement, doc: Document, root: HTMLElement): string {
  const chunks: string[] = [];

  if (el.id) {
    const escapedId = el.id.replace(/(["\\])/g, '\\$1');
    const explicitLabel = doc.querySelector(`label[for="${escapedId}"]`);
    if (explicitLabel) {
      chunks.push(getCleanText(explicitLabel));
    }
  }

  const wrappingLabel = el.closest('label');
  if (wrappingLabel) {
    chunks.push(getCleanText(wrappingLabel));
  }

  const labelledBy = el.getAttribute('aria-labelledby');
  if (labelledBy) {
    for (const id of labelledBy.split(/\s+/).filter(Boolean)) {
      const ref = doc.getElementById(id);
      if (ref) chunks.push(getCleanText(ref));
    }
  }

  const ariaLabel = el.getAttribute('aria-label');
  if (ariaLabel) chunks.push(ariaLabel);

  if (chunks.join(' ').trim().length < 6) {
    let parent = el.parentElement;
    let hops = 0;
    while (parent && parent !== root && hops < 2) {
      const text = getCleanText(parent);
      if (text.length > 0 && text.length <= 240) {
        chunks.push(text);
        if (text.length >= 12) break;
      }
      parent = parent.parentElement;
      hops += 1;
    }
  }

  return chunks.join(' ').replace(/\s+/g, ' ').trim();
}

function classifyPreselection(text: string): {
  risk: PreselectionRisk;
  price: ReturnType<typeof extractPrimaryPrice>;
} | null {
  if (!text) return null;
  const price = extractPrimaryPrice(text);
  const hasPaidKeyword = PAID_ADDON_RE.test(text);
  const hasRecurringKeyword = RECURRING_RE.test(text);
  const hasMarketingKeyword = MARKETING_RE.test(text);

  if (price !== null || hasPaidKeyword) {
    return { risk: 'paid-addon', price };
  }
  if (hasRecurringKeyword) {
    return { risk: 'recurring-consent', price: null };
  }
  if (hasMarketingKeyword) {
    return { risk: 'marketing', price: null };
  }
  if (BENIGN_REQUIRED_RE.test(text)) {
    return null;
  }
  return null;
}

const RISK_LABEL_UK: Record<PreselectionRisk, string> = {
  'paid-addon': 'Платна додаткова опція',
  'recurring-consent': 'Автоподовження / підписка',
  marketing: 'Маркетингова розсилка',
};

export const preselectionRule: HeuristicRule = {
  id: 'rule-preselection',
  type: 'preselection',
  defaultSeverity: 'high',

  detect(ctx: RuleContext): RuleDetectionMatch[] {
    const controls = Array.from(
      ctx.root.querySelectorAll<HTMLElement>('input[type="checkbox"], [role="switch"]')
    );

    const matches: RuleDetectionMatch[] = [];

    for (const el of controls) {
      if (ctx.isIgnored(el)) continue;
      if (isNeutralizedElement(el)) continue;
      if (isDisabled(el)) continue;
      if (!isElementVisible(el, ctx.win)) continue;

      // Always record initial checked state on first observation so later manual opt-ins aren't flagged.
      const wasInitiallyChecked = getControlInitialChecked(el);
      if (!wasInitiallyChecked) continue;
      if (!isControlCurrentlyChecked(el)) continue;

      const contextText = getControlContextText(el, ctx.doc, ctx.root);
      const classification = classifyPreselection(contextText);
      if (!classification) continue;

      const controlType =
        el.tagName.toUpperCase() === 'INPUT' ? 'checkbox' : 'switch';
      const severity = classification.risk === 'marketing' ? 'medium' : 'high';
      const confidence = roundTo(
        classification.price !== null
          ? 0.94
          : classification.risk === 'recurring-consent'
            ? 0.89
            : classification.risk === 'paid-addon'
              ? 0.86
              : 0.78,
        2
      );

      const priceLabel = classification.price
        ? formatPrice(classification.price.amount, classification.price.currency)
        : null;

      const summaryUk = priceLabel
        ? `Попередньо увімкнена платна опція (${priceLabel}) без явної дії користувача.`
        : `Опція «${RISK_LABEL_UK[classification.risk]}» увімкнена за замовчуванням.`;

      const telemetry: TelemetryMetric[] = [
        {
          key: 'controlType',
          labelUk: 'Тип елемента',
          value: controlType,
        },
        {
          key: 'defaultChecked',
          labelUk: 'Увімкнено за замовчуванням',
          value: true,
          severityHint: 'high',
        },
        {
          key: 'riskCategory',
          labelUk: 'Категорія ризику',
          value: classification.risk,
          severityHint: severity,
        },
      ];

      if (priceLabel && classification.price) {
        telemetry.push({
          key: 'addonPrice',
          labelUk: 'Додаткова вартість',
          value: priceLabel,
          severityHint: 'high',
        });
      }

      matches.push({
        element: el,
        confidence,
        severity,
        summaryUk,
        telemetry,
        meta: {
          controlType,
          riskCategory: classification.risk,
          addonAmount: classification.price?.amount ?? null,
          addonCurrency: classification.price?.currency ?? null,
        },
      });
    }

    return matches;
  },
};
