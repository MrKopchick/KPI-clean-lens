import { BADGE_COLORS } from '../shared/labels.js';
import type { ExtensionMessage, ExtensionResponse, ExtensionUiState } from '../shared/messages.js';

const tabStates = new Map<number, ExtensionUiState>();

function safePromiseCall(result: Promise<void> | undefined): void {
  if (result && typeof result.catch === 'function') {
    result.catch(() => {
      // Tab may have been closed before badge update finished.
    });
  }
}

function clearBadge(tabId: number): void {
  try {
    safePromiseCall(chrome.action.setBadgeText({ tabId, text: '' }));
  } catch {
    // Ignore stale tab errors.
  }
}

function updateBadge(tabId: number, state: ExtensionUiState | undefined): void {
  if (!state || !state.supportedPage || !state.scan) {
    clearBadge(tabId);
    return;
  }

  const activeCount = Math.max(0, state.scan.totalCount - state.scan.neutralizedCount);
  const badgeText =
    activeCount === 0 ? '✓' : activeCount > 99 ? '99+' : String(activeCount);
  const badgeColor =
    activeCount === 0 ? BADGE_COLORS.clean : BADGE_COLORS[state.scan.riskLevel];

  try {
    safePromiseCall(chrome.action.setBadgeText({ tabId, text: badgeText }));
    safePromiseCall(chrome.action.setBadgeBackgroundColor({ tabId, color: badgeColor }));
    if (typeof chrome.action.setBadgeTextColor === 'function') {
      safePromiseCall(chrome.action.setBadgeTextColor({ tabId, color: '#ffffff' }));
    }
  } catch {
    // Ignore errors if tab was closed or API unavailable.
  }
}

chrome.runtime.onMessage.addListener(
  (
    message: ExtensionMessage,
    sender: chrome.runtime.MessageSender,
    sendResponse: (response: ExtensionResponse) => void
  ) => {
    if (!message || typeof message !== 'object' || !('type' in message)) {
      return false;
    }

    if (message.type === 'CLEANLENS_STATE_UPDATED') {
      const tabId = sender.tab?.id;
      if (typeof tabId === 'number') {
        tabStates.set(tabId, message.state);
        updateBadge(tabId, message.state);
      }
      sendResponse({ ok: true, data: message.state });
      return false;
    }

    if (message.type === 'CLEANLENS_GET_STATE') {
      const tabId = sender.tab?.id;
      if (typeof tabId === 'number') {
        const cached = tabStates.get(tabId);
        if (cached) {
          sendResponse({ ok: true, data: cached });
          return false;
        }
      }
    }

    return false;
  }
);

chrome.tabs.onRemoved.addListener((tabId) => {
  tabStates.delete(tabId);
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (changeInfo.status === 'loading') {
    tabStates.delete(tabId);
    clearBadge(tabId);
  }
});
