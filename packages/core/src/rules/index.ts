import type { HeuristicRule } from '../types.js';
import { confirmshamingRule } from './confirmshaming.js';
import { fakeScarcityRule } from './fakeScarcity.js';
import { fakeSocialProofRule } from './fakeSocialProof.js';
import { fakeUrgencyRule } from './fakeUrgency.js';
import { hiddenCostsRule } from './hiddenCosts.js';
import { obstructionRule } from './obstruction.js';
import { preselectionRule } from './preselection.js';
import { visualInterferenceRule } from './visualInterference.js';

export const ALL_RULES: HeuristicRule[] = [
  visualInterferenceRule,
  fakeUrgencyRule,
  fakeScarcityRule,
  fakeSocialProofRule,
  preselectionRule,
  hiddenCostsRule,
  confirmshamingRule,
  obstructionRule,
];

export {
  visualInterferenceRule,
  fakeUrgencyRule,
  fakeScarcityRule,
  fakeSocialProofRule,
  preselectionRule,
  hiddenCostsRule,
  confirmshamingRule,
  obstructionRule,
};
