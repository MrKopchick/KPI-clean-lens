import type { BrignullCategory, ConfidenceLevel, PatternType, RiskLevel, Severity } from '@cleanlens/core';

export interface RiskMeta {
  labelUk: string;
  descriptionUk: string;
  strokeColor: string;
  bgClass: string;
  textClass: string;
  borderClass: string;
}

export const RISK_META: Record<RiskLevel, RiskMeta> = {
  clean: {
    labelUk: 'Чистий інтерфейс',
    descriptionUk: 'Активних маніпулятивних патернів не виявлено.',
    strokeColor: '#059669',
    bgClass: 'bg-emerald-50',
    textClass: 'text-emerald-800',
    borderClass: 'border-emerald-200',
  },
  low: {
    labelUk: 'Низький ризик',
    descriptionUk: 'Виявлено незначні ознаки візуального чи текстового тиску.',
    strokeColor: '#0284c7',
    bgClass: 'bg-sky-50',
    textClass: 'text-sky-800',
    borderClass: 'border-sky-200',
  },
  moderate: {
    labelUk: 'Помірний тиск',
    descriptionUk: 'Присутні помітні маніпулятивні прийоми — перевірте вибір.',
    strokeColor: '#d97706',
    bgClass: 'bg-amber-50',
    textClass: 'text-amber-800',
    borderClass: 'border-amber-200',
  },
  high: {
    labelUk: 'Висока маніпулятивність',
    descriptionUk: 'Активний комплексний тиск на рішення користувача (Система 1).',
    strokeColor: '#dc2626',
    bgClass: 'bg-rose-50',
    textClass: 'text-rose-800',
    borderClass: 'border-rose-200',
  },
};

export const SEVERITY_META: Record<
  Severity,
  { labelUk: string; badgeClass: string; badgeHex: string }
> = {
  high: {
    labelUk: 'Висока',
    badgeClass: 'bg-rose-100 text-rose-800 border-rose-200',
    badgeHex: '#dc2626',
  },
  medium: {
    labelUk: 'Середня',
    badgeClass: 'bg-amber-100 text-amber-800 border-amber-200',
    badgeHex: '#d97706',
  },
  low: {
    labelUk: 'Низька',
    badgeClass: 'bg-sky-100 text-sky-800 border-sky-200',
    badgeHex: '#0284c7',
  },
};

export const CONFIDENCE_LABELS: Record<ConfidenceLevel, string> = {
  high: 'Висока впевненість',
  medium: 'Середня впевненість',
  low: 'Низька впевненість',
};

export const PATTERN_SHORT_LABELS_UK: Record<PatternType, string> = {
  'visual-interference': 'Візуальна асиметрія',
  'fake-urgency': 'Фейкова терміновість',
  'fake-scarcity': 'Штучний дефіцит',
  'fake-social-proof': 'Сумнівний соцдоказ',
  preselection: 'Автовибір опцій',
  'hidden-costs': 'Приховані доплати',
  confirmshaming: 'Confirmshaming',
  obstruction: 'Перешкода скасуванню',
};

export const CATEGORY_BADGE_CLASSES: Record<BrignullCategory, string> = {
  Misdirection: 'bg-purple-50 text-purple-800 border-purple-200',
  Urgency: 'bg-orange-50 text-orange-800 border-orange-200',
  Scarcity: 'bg-red-50 text-red-800 border-red-200',
  'Social Proof': 'bg-blue-50 text-blue-800 border-blue-200',
  Sneaking: 'bg-amber-50 text-amber-900 border-amber-200',
  Obstruction: 'bg-rose-50 text-rose-800 border-rose-200',
};

export function formatCurrencyUah(amount: number): string {
  const formatted = Math.round(amount)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return `${formatted} ₴`;
}

export function formatCountdown(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(clamped / 3600);
  const mins = Math.floor((clamped % 3600) / 60);
  const secs = clamped % 60;
  return [hrs, mins, secs].map((n) => String(n).padStart(2, '0')).join(':');
}

export function getQuestRankMeta(score: number): {
  titleUk: string;
  descriptionUk: string;
  colorClass: string;
} {
  if (score >= 85) {
    return {
      titleUk: 'Вартовий Системи 2',
      descriptionUk: 'Блискуче! Ви розпізнали майже всі маніпулятивні прийоми та не піддалися тиску.',
      colorClass: 'bg-emerald-50 text-emerald-900 border-emerald-200',
    };
  }
  if (score >= 60) {
    return {
      titleUk: 'Уважний споживач',
      descriptionUk: 'Гарний результат! Більшість темних патернів виявлено, але частина ще маскується.',
      colorClass: 'bg-sky-50 text-sky-900 border-sky-200',
    };
  }
  if (score >= 35) {
    return {
      titleUk: 'На шляху до пильності',
      descriptionUk: 'Кілька хитрощів спрацювали. Перегляньте наукові картки пропущених патернів нижче.',
      colorClass: 'bg-amber-50 text-amber-900 border-amber-200',
    };
  }
  return {
    titleUk: 'Система 1 ще керує',
    descriptionUk: 'Дизайн навмисно відволікає увагу — спробуйте ще раз, шукаючи дрібний шрифт, таймери й автовибір.',
    colorClass: 'bg-rose-50 text-rose-900 border-rose-200',
  };
}
