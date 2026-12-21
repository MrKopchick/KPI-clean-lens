import type {
  BrignullCategory,
  RiskLevel,
  Severity,
  TelemetryMetric,
} from '@cleanlens/core';

export const HIGHLIGHTS_STORAGE_KEY = 'cleanlens_highlights_visible';

export const RISK_LABELS_UK: Record<RiskLevel, string> = {
  clean: 'Чистий інтерфейс',
  low: 'Низький ризик',
  moderate: 'Помірний тиск',
  high: 'Висока маніпулятивність',
};

export const SEVERITY_LABELS_UK: Record<Severity, string> = {
  high: 'Висока',
  medium: 'Середня',
  low: 'Низька',
};

export const CATEGORY_LABELS_UK: Record<BrignullCategory, string> = {
  Misdirection: 'Маніпуляція увагою',
  Urgency: 'Терміновість',
  Scarcity: 'Штучний дефіцит',
  'Social Proof': 'Соціальний доказ',
  Sneaking: 'Приховане нав’язування',
  Obstruction: 'Перешкоджання',
};

/** High-contrast badge backgrounds (WCAG AA+ with white badge text). */
export const BADGE_COLORS: Record<RiskLevel, string> = {
  clean: '#047857',
  low: '#1d4ed8',
  moderate: '#b45309',
  high: '#b91c1c',
};

export const RISK_ACCENT_COLORS: Record<RiskLevel, string> = {
  clean: '#10b981',
  low: '#38bdf8',
  moderate: '#f59e0b',
  high: '#f87171',
};

export const SEVERITY_COLORS: Record<Severity, string> = {
  high: '#ef4444',
  medium: '#f59e0b',
  low: '#38bdf8',
};

const UNSUPPORTED_PREFIXES: ReadonlyArray<{ prefix: string; reasonUk: string }> = [
  {
    prefix: 'chrome://',
    reasonUk:
      'Браузер обмежує роботу розширень на системних сторінках Chrome (chrome://). Відкрийте звичайний вебсайт.',
  },
  {
    prefix: 'chrome-extension://',
    reasonUk:
      'CleanLens не сканує службові сторінки інших розширень (chrome-extension://).',
  },
  {
    prefix: 'edge://',
    reasonUk:
      'Браузер обмежує роботу розширень на системних сторінках Edge (edge://). Відкрийте звичайний вебсайт.',
  },
  {
    prefix: 'about:',
    reasonUk:
      'На порожній або службовій сторінці браузера (about:) сканування недоступне.',
  },
  {
    prefix: 'devtools://',
    reasonUk: 'Сканування недоступне на сторінках інструментів розробника.',
  },
  {
    prefix: 'view-source:',
    reasonUk:
      'CleanLens аналізує інтерактивний DOM сторінки, а не режим перегляду вихідного коду.',
  },
  {
    prefix: 'https://chromewebstore.google.com/',
    reasonUk:
      'Політика безпеки Chrome Web Store забороняє виконання content scripts на сторінках магазину.',
  },
  {
    prefix: 'https://chrome.google.com/webstore',
    reasonUk:
      'Політика безпеки Chrome Web Store забороняє виконання content scripts на сторінках магазину.',
  },
  {
    prefix: 'https://microsoftedge.microsoft.com/addons',
    reasonUk:
      'Політика безпеки магазину доповнень забороняє виконання content scripts на цій сторінці.',
  },
];

export function getUnsupportedReasonUk(url: string | undefined): string | null {
  if (!url) {
    return 'Не вдалося визначити адресу активної вкладки.';
  }
  const normalized = url.toLowerCase();
  for (const rule of UNSUPPORTED_PREFIXES) {
    if (normalized.startsWith(rule.prefix)) {
      return rule.reasonUk;
    }
  }
  if (
    !normalized.startsWith('http://') &&
    !normalized.startsWith('https://') &&
    !normalized.startsWith('file://')
  ) {
    return 'CleanLens підтримує вебсторінки http://, https:// та локальні файли file://.';
  }
  return null;
}

export function formatConfidencePercent(confidence: number): string {
  const clamped = Math.max(0, Math.min(1, confidence));
  return `${Math.round(clamped * 100)}%`;
}

export function formatMetricValue(metric: TelemetryMetric): string {
  let formatted: string;
  if (typeof metric.value === 'boolean') {
    formatted = metric.value ? 'Так' : 'Ні';
  } else {
    formatted = String(metric.value);
  }
  return metric.unit ? `${formatted} ${metric.unit}` : formatted;
}
