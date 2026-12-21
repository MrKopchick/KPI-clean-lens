import {
  CleanLensEngine,
  DATA_IGNORE_ATTR,
  type DetectedPattern,
  type ScanResult,
} from '@cleanlens/core';
import {
  CATEGORY_LABELS_UK,
  HIGHLIGHTS_STORAGE_KEY,
  SEVERITY_LABELS_UK,
  formatConfidencePercent,
  formatMetricValue,
} from '../shared/labels.js';
import type {
  ExtensionMessage,
  ExtensionResponse,
  ExtensionUiState,
  TogglePatternResponse,
} from '../shared/messages.js';
import { OVERLAY_STYLES } from './overlayStyles.js';

declare global {
  interface Window {
    __CLEANLENS_MOUNTED__?: boolean;
  }
}

const HOST_TAG = 'cleanlens-overlay';
const POPOVER_WIDTH = 344;
const POPOVER_MARGIN = 12;

function createEl<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (className) {
    el.className = className;
  }
  if (text !== undefined) {
    el.textContent = text;
  }
  return el;
}

function bootstrap(): void {
  if (window.__CLEANLENS_MOUNTED__) {
    return;
  }
  window.__CLEANLENS_MOUNTED__ = true;

  const rootTarget = document.documentElement ?? document.body;
  if (!rootTarget) {
    return;
  }

  // Mount strictly isolated Shadow DOM host
  const host = document.createElement(HOST_TAG);
  host.setAttribute(DATA_IGNORE_ATTR, 'true');
  host.setAttribute('data-cleanlens-host', 'true');
  rootTarget.appendChild(host);

  const shadowRoot = host.attachShadow({ mode: 'open' });
  const styleEl = document.createElement('style');
  styleEl.textContent = OVERLAY_STYLES;
  shadowRoot.appendChild(styleEl);

  const overlayRoot = createEl('div', 'cl-overlay-root');
  const boxesLayer = createEl('div', 'cl-boxes-layer');
  const badgesLayer = createEl('div', 'cl-badges-layer');
  const popoverSlot = createEl('div');
  const toastSlot = createEl('div');
  overlayRoot.append(boxesLayer, badgesLayer, popoverSlot, toastSlot);
  shadowRoot.appendChild(overlayRoot);

  const scanRoot = document.body ?? document.documentElement;
  const engine = new CleanLensEngine({
    root: scanRoot,
    observeMutations: true,
    observerSampleMs: 350,
    ignoreAttribute: DATA_IGNORE_ATTR,
  });

  let currentScan: ScanResult | null = null;
  let highlightsVisible = true;
  let activePatternId: string | null = null;
  let focusedPatternId: string | null = null;
  let focusClearTimer: number | null = null;
  let toastClearTimer: number | null = null;
  let syncDebounceTimer: number | null = null;
  let rafPending = false;
  let popoverEl: HTMLElement | null = null;
  let popoverPatternId: string | null = null;

  function buildUiState(): ExtensionUiState {
    const engineState = engine.getState();
    return {
      scan: currentScan ?? engineState.lastScan,
      fairModeEnabled: engineState.fairModeEnabled,
      highlightsVisible,
      supportedPage: true,
    };
  }

  function readLatestScan(): ScanResult {
    const state = engine.getState();
    if (!state.lastScan) {
      return engine.scan();
    }
    if (state.lastScan.neutralizedCount !== state.neutralizedIds.length) {
      return engine.scan();
    }
    return state.lastScan;
  }

  function notifyBackground(): void {
    try {
      if (typeof chrome === 'undefined' || !chrome.runtime?.sendMessage) {
        return;
      }
      const msg: ExtensionMessage = {
        type: 'CLEANLENS_STATE_UPDATED',
        state: buildUiState(),
      };
      const maybePromise = chrome.runtime.sendMessage(msg) as
        | Promise<unknown>
        | undefined;
      if (maybePromise && typeof maybePromise.catch === 'function') {
        maybePromise.catch(() => {
          // Service worker may be asleep or context reloaded; ignore safely.
        });
      }
    } catch {
      // Ignore invalidated extension context errors.
    }
  }

  function saveHighlightsPreference(visible: boolean): void {
    try {
      if (typeof chrome !== 'undefined' && chrome.storage?.local) {
        const res = chrome.storage.local.set({ [HIGHLIGHTS_STORAGE_KEY]: visible }) as
          | Promise<void>
          | undefined;
        if (res && typeof res.catch === 'function') {
          res.catch(() => {
            // Storage unavailable; keep in-memory state.
          });
        }
      }
    } catch {
      // Ignore storage access failures on restricted contexts.
    }
  }

  function loadHighlightsPreference(): void {
    try {
      if (typeof chrome === 'undefined' || !chrome.storage?.local) {
        return;
      }
      chrome.storage.local.get([HIGHLIGHTS_STORAGE_KEY], (items) => {
        try {
          if (chrome.runtime?.lastError) {
            return;
          }
          const stored = items?.[HIGHLIGHTS_STORAGE_KEY];
          if (typeof stored === 'boolean' && stored !== highlightsVisible) {
            highlightsVisible = stored;
            renderOverlay();
            notifyBackground();
          }
        } catch {
          // Ignore safely.
        }
      });
    } catch {
      // Ignore storage access failures.
    }
  }

  function showToast(message: string): void {
    toastSlot.textContent = '';
    const toast = createEl('div', 'cl-toast', message);
    toastSlot.appendChild(toast);
    if (toastClearTimer !== null) {
      window.clearTimeout(toastClearTimer);
    }
    toastClearTimer = window.setTimeout(() => {
      toastSlot.textContent = '';
      toastClearTimer = null;
    }, 2400);
  }

  function resolveElement(pattern: DetectedPattern): HTMLElement | null {
    const mapped = engine.getElement(pattern.id);
    if (mapped && mapped.isConnected) {
      return mapped;
    }
    try {
      const candidate = document.querySelector(pattern.selector);
      if (candidate instanceof HTMLElement && !candidate.closest(`[${DATA_IGNORE_ATTR}="true"]`)) {
        return candidate;
      }
    } catch {
      // Invalid or dynamic CSS selector; ignore safely.
    }
    return null;
  }

  function isNearViewport(rect: DOMRect): boolean {
    const pad = 120;
    return (
      rect.width > 0 &&
      rect.height > 0 &&
      rect.bottom >= -pad &&
      rect.top <= window.innerHeight + pad &&
      rect.right >= -pad &&
      rect.left <= window.innerWidth + pad
    );
  }

  function positionPopover(card: HTMLElement, targetRect: DOMRect | null): void {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const cardRect = card.getBoundingClientRect();
    const width = Math.min(POPOVER_WIDTH, vw - POPOVER_MARGIN * 2);
    const height = Math.min(cardRect.height || 380, vh - POPOVER_MARGIN * 2);

    let left = Math.round((vw - width) / 2);
    let top = Math.round(Math.max(POPOVER_MARGIN, (vh - height) / 2));

    if (targetRect && targetRect.width > 0 && targetRect.height > 0) {
      if (targetRect.right + POPOVER_MARGIN + width <= vw - POPOVER_MARGIN) {
        left = targetRect.right + POPOVER_MARGIN;
        top = targetRect.top;
      } else if (targetRect.left - POPOVER_MARGIN - width >= POPOVER_MARGIN) {
        left = targetRect.left - POPOVER_MARGIN - width;
        top = targetRect.top;
      } else if (targetRect.bottom + POPOVER_MARGIN + height <= vh - POPOVER_MARGIN) {
        left = targetRect.left;
        top = targetRect.bottom + POPOVER_MARGIN;
      } else if (targetRect.top - POPOVER_MARGIN - height >= POPOVER_MARGIN) {
        left = targetRect.left;
        top = targetRect.top - POPOVER_MARGIN - height;
      } else {
        left = Math.round((vw - width) / 2);
        top = Math.round(targetRect.bottom + POPOVER_MARGIN);
      }
    }

    const clampedLeft = Math.max(
      POPOVER_MARGIN,
      Math.min(left, vw - width - POPOVER_MARGIN)
    );
    const clampedTop = Math.max(
      POPOVER_MARGIN,
      Math.min(top, vh - height - POPOVER_MARGIN)
    );

    card.style.left = `${Math.round(clampedLeft)}px`;
    card.style.top = `${Math.round(clampedTop)}px`;
  }

  function closePopover(): void {
    activePatternId = null;
    popoverPatternId = null;
    popoverEl = null;
    popoverSlot.textContent = '';
    renderBoxesAndBadges();
  }

  function buildScientificCard(
    pattern: DetectedPattern,
    index: number
  ): HTMLElement {
    const card = createEl('section', 'cl-card');
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-modal', 'false');
    card.setAttribute('aria-label', `Наукова картка: ${pattern.scientific.titleUk}`);

    // Header
    const header = createEl('div', 'cl-card-header');
    const titleWrap = createEl('div', 'cl-card-title-wrap');
    const titleRow = createEl('div', 'cl-card-title-row');

    const indexBadge = createEl(
      'span',
      pattern.neutralized
        ? 'cl-card-index cl-card-index--neutralized'
        : 'cl-card-index',
      pattern.neutralized ? '✓' : String(index + 1)
    );
    const title = createEl('h2', 'cl-card-title', pattern.scientific.titleUk);
    titleRow.append(indexBadge, title);

    const pills = createEl('div', 'cl-card-pills');
    const sevPill = createEl(
      'span',
      `cl-pill cl-pill--${pattern.severity}`,
      `Ризик: ${SEVERITY_LABELS_UK[pattern.severity]}`
    );
    const confPill = createEl(
      'span',
      'cl-pill cl-pill--meta',
      `Впевненість: ${formatConfidencePercent(pattern.confidence)}`
    );
    pills.append(sevPill, confPill);

    if (pattern.neutralized) {
      pills.appendChild(
        createEl('span', 'cl-pill cl-pill--neutralized', 'Нейтралізовано')
      );
    }

    titleWrap.append(titleRow, pills);

    const closeBtn = createEl('button', 'cl-close-btn', '×');
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', 'Закрити наукову картку');
    closeBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      closePopover();
    });

    header.append(titleWrap, closeBtn);

    // Body
    const body = createEl('div', 'cl-card-body');
    body.appendChild(createEl('p', 'cl-summary', pattern.summaryUk));

    // Brignull taxonomy section
    const brignullSec = createEl('div', 'cl-section');
    brignullSec.append(
      createEl('div', 'cl-section-label', 'Таксономія Harry Brignull'),
      createEl(
        'div',
        'cl-section-title',
        `${pattern.scientific.brignullCategory} (${CATEGORY_LABELS_UK[pattern.scientific.brignullCategory]}) · ${pattern.scientific.brignullName}`
      )
    );
    if (pattern.scientific.shortDescriptionUk) {
      brignullSec.appendChild(
        createEl('p', 'cl-section-text', pattern.scientific.shortDescriptionUk)
      );
    }
    body.appendChild(brignullSec);

    // Kahneman (2011) section
    const kahnemanSec = createEl('div', 'cl-section cl-section--kahneman');
    kahnemanSec.appendChild(
      createEl('div', 'cl-section-label', 'Daniel Kahneman (2011) · Система 1 vs Система 2')
    );
    if (pattern.scientific.cognitiveBiasName) {
      kahnemanSec.appendChild(
        createEl('div', 'cl-section-title', pattern.scientific.cognitiveBiasName)
      );
    }
    const s1Row = createEl('div', 'cl-kahneman-row');
    s1Row.append(
      createEl('span', 'cl-kahneman-tag', 'Система 1:'),
      document.createTextNode(
        pattern.scientific.system1TriggerUk || 'Автоматична емоційна реакція.'
      )
    );
    const s2Row = createEl('div', 'cl-kahneman-row');
    s2Row.append(
      createEl('span', 'cl-kahneman-tag cl-kahneman-tag--s2', 'Система 2:'),
      document.createTextNode(
        pattern.scientific.system2PromptUk || 'Зробіть паузу й перевірте реальні умови.'
      )
    );
    kahnemanSec.append(s1Row, s2Row);
    body.appendChild(kahnemanSec);

    // Mathur et al. (2019) section
    const mathurSec = createEl('div', 'cl-section cl-section--mathur');
    mathurSec.append(
      createEl('div', 'cl-section-label', 'Mathur et al. (2019, Princeton) · 11K сайтів'),
      createEl(
        'p',
        'cl-section-text',
        pattern.scientific.mathurFactUk ||
          'Категорія досліджена у масштабному краулінгу ~11K інтернет-магазинів.'
      ),
      createEl('p', 'cl-citation', pattern.scientific.mathurCitation)
    );
    body.appendChild(mathurSec);

    // Telemetry grid
    if (pattern.telemetry.length > 0) {
      const telSec = createEl('div', 'cl-section');
      telSec.appendChild(createEl('div', 'cl-section-label', 'Телеметрія DOM / CSS'));
      const grid = createEl('div', 'cl-telemetry-grid');
      for (const metric of pattern.telemetry) {
        const cell = createEl('div', 'cl-metric');
        cell.append(
          createEl('div', 'cl-metric-key', metric.labelUk),
          createEl('div', 'cl-metric-val', formatMetricValue(metric))
        );
        grid.appendChild(cell);
      }
      telSec.appendChild(grid);
      body.appendChild(telSec);
    }

    // Footer action button
    const footer = createEl('div', 'cl-card-footer');
    const actionBtn = createEl(
      'button',
      pattern.neutralized
        ? 'cl-action-btn cl-action-btn--restore'
        : 'cl-action-btn cl-action-btn--neutralize',
      pattern.neutralized ? 'Повернути оригінал' : 'Нейтралізувати'
    );
    actionBtn.type = 'button';
    actionBtn.disabled = !pattern.neutralizable;
    actionBtn.setAttribute('aria-pressed', String(pattern.neutralized));
    actionBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      togglePattern(pattern.id, !pattern.neutralized);
    });
    footer.appendChild(actionBtn);

    card.append(header, body, footer);
    return card;
  }

  function renderPopover(): void {
    if (!activePatternId || !currentScan) {
      popoverSlot.textContent = '';
      popoverEl = null;
      popoverPatternId = null;
      return;
    }

    const index = currentScan.patterns.findIndex((p) => p.id === activePatternId);
    const pattern = index >= 0 ? currentScan.patterns[index] : undefined;
    if (!pattern) {
      popoverSlot.textContent = '';
      popoverEl = null;
      popoverPatternId = null;
      activePatternId = null;
      return;
    }

    const card = buildScientificCard(pattern, index);
    popoverSlot.textContent = '';
    popoverSlot.appendChild(card);
    popoverEl = card;
    popoverPatternId = pattern.id;

    const target = resolveElement(pattern);
    const rect = target ? target.getBoundingClientRect() : null;
    positionPopover(card, rect);
  }

  function repositionPopoverOnly(): void {
    if (!popoverEl || !popoverPatternId || !currentScan) {
      return;
    }
    const pattern = currentScan.patterns.find((p) => p.id === popoverPatternId);
    if (!pattern) {
      return;
    }
    const target = resolveElement(pattern);
    const rect = target ? target.getBoundingClientRect() : null;
    positionPopover(popoverEl, rect);
  }

  function renderBoxesAndBadges(): void {
    boxesLayer.textContent = '';
    badgesLayer.textContent = '';

    if (!currentScan) {
      return;
    }

    currentScan.patterns.forEach((pattern, index) => {
      const isFocused = focusedPatternId === pattern.id;
      const isActive = activePatternId === pattern.id;
      if (!highlightsVisible && !isFocused && !isActive) {
        return;
      }

      const target = resolveElement(pattern);
      if (!target) {
        return;
      }
      const rect = target.getBoundingClientRect();
      if (!isNearViewport(rect)) {
        return;
      }

      // Highlight box
      const boxClasses = ['cl-box'];
      if (pattern.neutralized) {
        boxClasses.push('cl-box--neutralized');
      } else {
        boxClasses.push(`cl-box--${pattern.severity}`);
      }
      if (isActive) {
        boxClasses.push('cl-box--active');
      }
      if (isFocused) {
        boxClasses.push('cl-box--focused');
      }

      const box = createEl('div', boxClasses.join(' '));
      box.style.top = `${Math.round(rect.top - 2)}px`;
      box.style.left = `${Math.round(rect.left - 2)}px`;
      box.style.width = `${Math.round(rect.width + 4)}px`;
      box.style.height = `${Math.round(rect.height + 4)}px`;
      boxesLayer.appendChild(box);

      // Clickable numbered badge
      const badgeClasses = ['cl-badge'];
      if (pattern.neutralized) {
        badgeClasses.push('cl-badge--neutralized');
      } else {
        badgeClasses.push(`cl-badge--${pattern.severity}`);
      }
      if (isActive) {
        badgeClasses.push('cl-badge--active');
      }

      const badgeLabel = pattern.neutralized ? `✓ ${index + 1}` : String(index + 1);
      const badge = createEl('button', badgeClasses.join(' '), badgeLabel);
      badge.type = 'button';
      badge.setAttribute(
        'aria-label',
        `Патерн ${index + 1}: ${pattern.scientific.titleUk}. Натисніть для наукової картки.`
      );
      badge.setAttribute('aria-expanded', String(isActive));

      const clampedTop = Math.max(
        4,
        Math.min(rect.top - 11, window.innerHeight - 28)
      );
      const clampedLeft = Math.max(
        4,
        Math.min(rect.left - 6, window.innerWidth - 46)
      );
      badge.style.top = `${Math.round(clampedTop)}px`;
      badge.style.left = `${Math.round(clampedLeft)}px`;

      badge.addEventListener('click', (event) => {
        event.stopPropagation();
        if (activePatternId === pattern.id) {
          closePopover();
        } else {
          activePatternId = pattern.id;
          renderOverlay();
        }
      });

      badgesLayer.appendChild(badge);
    });
  }

  function renderOverlay(): void {
    renderBoxesAndBadges();
    renderPopover();
  }

  function syncFromEngine(shouldNotify = true): void {
    currentScan = readLatestScan();
    renderOverlay();
    if (shouldNotify) {
      notifyBackground();
    }
  }

  function scheduleSync(nextScan: ScanResult): void {
    currentScan = nextScan;
    if (syncDebounceTimer !== null) {
      window.clearTimeout(syncDebounceTimer);
    }
    syncDebounceTimer = window.setTimeout(() => {
      syncDebounceTimer = null;
      renderBoxesAndBadges();
      if (activePatternId) {
        renderPopover();
      }
      notifyBackground();
    }, 120);
  }

  function togglePattern(patternId: string, neutralize: boolean): TogglePatternResponse {
    const result = neutralize
      ? engine.neutralize(patternId)
      : engine.restore(patternId);
    syncFromEngine(true);
    if (result.applied) {
      showToast(
        neutralize
          ? 'Патерн нейтралізовано (оборотний відкат збережено)'
          : 'Оригінальний елемент відновлено'
      );
    } else if (result.error) {
      showToast(result.error);
    }
    return {
      ok: true,
      data: {
        result,
        state: buildUiState(),
      },
    };
  }

  function focusPattern(patternId: string): ExtensionResponse {
    const scan = currentScan ?? readLatestScan();
    const pattern = scan.patterns.find((p) => p.id === patternId);
    if (!pattern) {
      showToast('Патерн більше не знайдено на сторінці');
      return { ok: false, error: 'Патерн не знайдено на поточній сторінці.' };
    }

    activePatternId = patternId;
    focusedPatternId = patternId;

    const target = resolveElement(pattern);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
    } else {
      showToast('Елемент тимчасово приховано або переміщено на сторінці');
    }

    renderOverlay();

    // Reposition smoothly while scrollIntoView settles
    for (const delay of [140, 380, 680]) {
      window.setTimeout(() => {
        renderBoxesAndBadges();
        repositionPopoverOnly();
      }, delay);
    }

    if (focusClearTimer !== null) {
      window.clearTimeout(focusClearTimer);
    }
    focusClearTimer = window.setTimeout(() => {
      focusedPatternId = null;
      focusClearTimer = null;
      renderBoxesAndBadges();
    }, 2800);

    return { ok: true, data: buildUiState() };
  }

  function scheduleReposition(): void {
    if (rafPending) {
      return;
    }
    rafPending = true;
    window.requestAnimationFrame(() => {
      rafPending = false;
      renderBoxesAndBadges();
      repositionPopoverOnly();
    });
  }

  // Global passive scroll/resize repositioning
  window.addEventListener('scroll', scheduleReposition, { passive: true, capture: true });
  window.addEventListener('resize', scheduleReposition, { passive: true });

  // Close popover on Escape or click outside overlay
  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && activePatternId) {
      closePopover();
    }
  });

  document.addEventListener(
    'click',
    (event) => {
      if (!activePatternId) {
        return;
      }
      const path = event.composedPath();
      if (path.includes(host)) {
        return;
      }
      closePopover();
    },
    { capture: true }
  );

  // Re-sync after bfcache restore
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) {
      syncFromEngine(true);
    }
  });

  // Handle messages from popup / background
  if (typeof chrome !== 'undefined' && chrome.runtime?.onMessage) {
    chrome.runtime.onMessage.addListener(
      (
        message: ExtensionMessage,
        _sender: chrome.runtime.MessageSender,
        sendResponse: (response: ExtensionResponse | TogglePatternResponse) => void
      ) => {
        if (!message || typeof message !== 'object' || !('type' in message)) {
          return false;
        }
        if (message.type === 'CLEANLENS_STATE_UPDATED') {
          return false;
        }

        try {
          switch (message.type) {
            case 'CLEANLENS_GET_STATE': {
              sendResponse({ ok: true, data: buildUiState() });
              return false;
            }
            case 'CLEANLENS_RESCAN': {
              currentScan = engine.scan();
              renderOverlay();
              notifyBackground();
              sendResponse({ ok: true, data: buildUiState() });
              return false;
            }
            case 'CLEANLENS_SET_FAIR_MODE': {
              if (message.enabled) {
                engine.neutralizeAll();
                showToast('Режим Чесного Інтерфейсу увімкнено');
              } else {
                engine.restoreAll();
                showToast('Повернуто оригінальний стан сторінки');
              }
              syncFromEngine(true);
              sendResponse({ ok: true, data: buildUiState() });
              return false;
            }
            case 'CLEANLENS_TOGGLE_PATTERN': {
              const resp = togglePattern(message.patternId, message.neutralize);
              sendResponse(resp);
              return false;
            }
            case 'CLEANLENS_SET_HIGHLIGHTS': {
              highlightsVisible = message.visible;
              saveHighlightsPreference(message.visible);
              renderOverlay();
              notifyBackground();
              sendResponse({ ok: true, data: buildUiState() });
              return false;
            }
            case 'CLEANLENS_FOCUS_PATTERN': {
              const resp = focusPattern(message.patternId);
              sendResponse(resp);
              return false;
            }
            default: {
              return false;
            }
          }
        } catch (err) {
          sendResponse({
            ok: false,
            error: err instanceof Error ? err.message : 'Невідома помилка content script.',
          });
          return false;
        }
      }
    );
  }

  // Initial preference load, scan, overlay render, and MutationObserver startup
  loadHighlightsPreference();
  currentScan = engine.scan();
  renderOverlay();
  notifyBackground();
  engine.startObserving((result) => {
    scheduleSync(result);
  });
}

bootstrap();
