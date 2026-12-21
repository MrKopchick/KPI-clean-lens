import type { NeutralizeResult, ScanResult } from '@cleanlens/core';

export interface ExtensionUiState {
  scan: ScanResult | null;
  fairModeEnabled: boolean;
  highlightsVisible: boolean;
  supportedPage: boolean;
  unsupportedReasonUk?: string;
}

export type ExtensionMessage =
  | { type: 'CLEANLENS_GET_STATE' }
  | { type: 'CLEANLENS_RESCAN' }
  | { type: 'CLEANLENS_SET_FAIR_MODE'; enabled: boolean }
  | { type: 'CLEANLENS_TOGGLE_PATTERN'; patternId: string; neutralize: boolean }
  | { type: 'CLEANLENS_SET_HIGHLIGHTS'; visible: boolean }
  | { type: 'CLEANLENS_FOCUS_PATTERN'; patternId: string }
  | { type: 'CLEANLENS_STATE_UPDATED'; state: ExtensionUiState };

export type ExtensionResponse<T = ExtensionUiState> =
  | { ok: true; data: T }
  | { ok: false; error: string };

export type TogglePatternResponse = ExtensionResponse<{
  result: NeutralizeResult;
  state: ExtensionUiState;
}>;
