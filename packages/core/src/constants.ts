export const DATA_IGNORE_ATTR = 'data-cleanlens-ignore';
export const DATA_NEUTRALIZED_ATTR = 'data-cleanlens-neutralized';
export const DATA_PATTERN_BADGE_ATTR = 'data-cleanlens-annotation';

export const SEVERITY_WEIGHTS = {
  high: 22,
  medium: 14,
  low: 8,
} as const;

export const RISK_THRESHOLDS = {
  cleanMax: 0,
  lowMax: 29,
  moderateMax: 59,
} as const;

export const DETECTION_THRESHOLDS = {
  visualAreaRatioMin: 1.6,
  visualContrastDeltaMin: 2.0,
  wcagAaNormalText: 4.5,
  suppressedOpacityMax: 0.78,
  hiddenCostDeltaPercentMin: 5,
  obstructionFontSizeMaxPx: 12,
  obstructionContrastMax: 3.5,
  obstructionOpacityMax: 0.72,
  scarcityStockMin: 1,
  scarcityStockMax: 9,
} as const;
