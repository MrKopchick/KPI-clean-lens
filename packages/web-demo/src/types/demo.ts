import type { PatternType } from '@cleanlens/core';

export type AppMode = 'auditor' | 'quest' | 'lab';

export type ScenarioId = 'full' | 'airline' | 'cart' | 'subscription';

export interface ScenarioMeta {
  id: ScenarioId;
  labelUk: string;
  shortLabelUk: string;
  descriptionUk: string;
  fakeUrl: string;
  expectedTypes: PatternType[];
}

export interface HtmlPreset {
  id: string;
  titleUk: string;
  subtitleUk: string;
  expectedTypes: PatternType[];
  html: string;
}

export type QuestStatus = 'idle' | 'playing' | 'finished';

export interface QuestClickFeedback {
  id: number;
  x: number;
  y: number;
  kind: 'hit' | 'duplicate' | 'miss';
  labelUk: string;
}
