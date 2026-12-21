import { RISK_THRESHOLDS, SEVERITY_WEIGHTS } from './constants.js';
import type { BrignullCategory, ConfidenceLevel, DetectedPattern, PatternType, RiskLevel } from './types.js';

export function createEmptyCountsByType(): Record<PatternType, number> {
  return {
    'visual-interference': 0,
    'fake-urgency': 0,
    'fake-scarcity': 0,
    'fake-social-proof': 0,
    preselection: 0,
    'hidden-costs': 0,
    confirmshaming: 0,
    obstruction: 0,
  };
}

export function createEmptyCountsByCategory(): Record<BrignullCategory, number> {
  return {
    Misdirection: 0,
    Urgency: 0,
    Scarcity: 0,
    'Social Proof': 0,
    Sneaking: 0,
    Obstruction: 0,
  };
}

export function classifyRiskLevel(score: number): RiskLevel {
  if (score <= RISK_THRESHOLDS.cleanMax) return 'clean';
  if (score <= RISK_THRESHOLDS.lowMax) return 'low';
  if (score <= RISK_THRESHOLDS.moderateMax) return 'moderate';
  return 'high';
}

export function classifyConfidenceLevel(confidence: number): ConfidenceLevel {
  if (confidence >= 0.8) return 'high';
  if (confidence >= 0.55) return 'medium';
  return 'low';
}

function clampConfidenceForScore(confidence: number): number {
  if (!Number.isFinite(confidence)) return 0.5;
  return Math.min(1, Math.max(0.5, confidence));
}

function sumWeightedScore(
  patterns: Pick<DetectedPattern, 'severity' | 'confidence'>[]
): number {
  let total = 0;
  for (const pattern of patterns) {
    const weight = SEVERITY_WEIGHTS[pattern.severity];
    total += weight * clampConfidenceForScore(pattern.confidence);
  }
  return Math.min(100, Math.round(total));
}

export function computeScanScore(
  patterns: Pick<DetectedPattern, 'severity' | 'confidence' | 'neutralized'>[]
): { rawScore: number; activeScore: number; riskLevel: RiskLevel } {
  const rawScore = sumWeightedScore(patterns);
  const activePatterns = patterns.filter((p) => !p.neutralized);
  const activeScore = sumWeightedScore(activePatterns);
  return {
    rawScore,
    activeScore,
    riskLevel: classifyRiskLevel(activeScore),
  };
}
