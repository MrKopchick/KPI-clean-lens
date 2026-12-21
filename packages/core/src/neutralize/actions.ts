import { DATA_IGNORE_ATTR, DATA_PATTERN_BADGE_ATTR } from '../constants.js';
import type { NeutralizeAction, NeutralizeRollback, PatternType } from '../types.js';
import {
  buildSelector,
  getComputedStyleSafe,
  parsePx,
  stableHash,
} from '../utils/dom.js';
import { formatPrice, type CurrencyCode } from '../utils/price.js';

export const NEUTRAL_REFUSAL_TEXT_UK = 'Ні, дякую — продовжити без пропозиції';

interface SavedStyleEntry {
  el: HTMLElement;
  values: Array<{ prop: string; value: string; priority: string }>;
}

function saveStyles(el: HTMLElement, props: string[]): SavedStyleEntry {
  return {
    el,
    values: props.map((prop) => ({
      prop,
      value: el.style.getPropertyValue(prop),
      priority: el.style.getPropertyPriority(prop),
    })),
  };
}

function restoreStyles(entries: SavedStyleEntry[]): void {
  for (const entry of entries) {
    for (const item of entry.values) {
      if (item.value) {
        entry.el.style.setProperty(item.prop, item.value, item.priority);
      } else {
        entry.el.style.removeProperty(item.prop);
      }
    }
  }
}

function applyImportantStyles(
  el: HTMLElement,
  styles: Record<string, string>
): SavedStyleEntry {
  const saved = saveStyles(el, Object.keys(styles));
  for (const [prop, val] of Object.entries(styles)) {
    el.style.setProperty(prop, val, 'important');
  }
  return saved;
}

function createBadge(
  doc: Document,
  type: PatternType,
  text: string,
  tone: 'neutral' | 'info' | 'warning' = 'neutral'
): HTMLSpanElement {
  const badge = doc.createElement('span');
  badge.setAttribute(DATA_IGNORE_ATTR, 'true');
  badge.setAttribute(DATA_PATTERN_BADGE_ATTR, type);
  badge.textContent = text;

  const palette =
    tone === 'warning'
      ? { bg: '#fef3c7', fg: '#78350f', border: '#d97706' }
      : tone === 'info'
        ? { bg: '#eff6ff', fg: '#1e3a8a', border: '#60a5fa' }
        : { bg: '#f1f5f9', fg: '#0f172a', border: '#94a3b8' };

  Object.assign(badge.style, {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    marginLeft: '6px',
    marginTop: '2px',
    marginBottom: '2px',
    padding: '2px 8px',
    borderRadius: '999px',
    border: `1px solid ${palette.border}`,
    backgroundColor: palette.bg,
    color: palette.fg,
    fontSize: '11px',
    fontWeight: '600',
    lineHeight: '1.3',
    fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    verticalAlign: 'middle',
    letterSpacing: '0.01em',
    whiteSpace: 'normal',
    opacity: '1',
    filter: 'none',
    animation: 'none',
    textTransform: 'none',
    textDecoration: 'none',
  });

  return badge;
}

function insertAfterTarget(target: HTMLElement, annotation: HTMLElement): void {
  if (target.parentNode) {
    target.insertAdjacentElement('afterend', annotation);
  } else {
    target.appendChild(annotation);
  }
}

function dispatchInputAndChange(el: HTMLElement): void {
  const view = el.ownerDocument.defaultView;
  const EventCtor = view?.Event ?? Event;
  el.dispatchEvent(new EventCtor('input', { bubbles: true, cancelable: true }));
  el.dispatchEvent(new EventCtor('change', { bubbles: true, cancelable: true }));
}

function createAction(
  type: PatternType,
  target: HTMLElement,
  descriptionUk: string,
  applyImpl: (el: HTMLElement, meta?: Record<string, unknown>) => NeutralizeRollback,
  matchMeta?: Record<string, unknown>
): NeutralizeAction {
  const explicitId = typeof matchMeta?.patternId === 'string' ? matchMeta.patternId : null;
  const patternId = explicitId ?? `${type}:${stableHash(buildSelector(target))}`;

  let currentRollback: NeutralizeRollback = (): void => {};

  const action: NeutralizeAction = {
    patternId,
    type,
    descriptionUk,
    apply(el: HTMLElement, runtimeMeta?: Record<string, unknown>): NeutralizeRollback {
      currentRollback();
      const undo = applyImpl(el, runtimeMeta ?? matchMeta);
      let undone = false;
      currentRollback = (): void => {
        if (undone) return;
        undone = true;
        undo();
        currentRollback = (): void => {};
      };
      return currentRollback;
    },
    rollback(): void {
      currentRollback();
    },
  };

  return action;
}

function applyVisualInterference(
  target: HTMLElement,
  meta?: Record<string, unknown>
): NeutralizeRollback {
  const doc = target.ownerDocument;
  const win = doc.defaultView;
  const suppressed =
    meta?.suppressedElement instanceof Object && 'style' in (meta.suppressedElement as object)
      ? (meta.suppressedElement as HTMLElement)
      : target;
  const dominant =
    meta?.dominantElement instanceof Object && 'style' in (meta.dominantElement as object)
      ? (meta.dominantElement as HTMLElement)
      : null;

  let minWidth = '140px';
  let minHeight = '40px';
  let padding = '10px 18px';
  let fontSize = '14px';
  let fontWeight = '600';
  let borderRadius = '8px';

  if (dominant && win) {
    const dStyle = getComputedStyleSafe(dominant, win);
    const rect =
      typeof dominant.getBoundingClientRect === 'function'
        ? dominant.getBoundingClientRect()
        : null;
    const dWidth = rect && rect.width > 0 ? Math.round(rect.width) : parsePx(dominant.style.minWidth || dominant.style.width || dStyle?.width);
    const dHeight = rect && rect.height > 0 ? Math.round(rect.height) : parsePx(dominant.style.minHeight || dominant.style.height || dStyle?.height);
    const dPad = dominant.style.padding || dStyle?.padding;
    const dFs = parsePx(dominant.style.fontSize || dStyle?.fontSize);
    const dFw = dominant.style.fontWeight || dStyle?.fontWeight;
    const dRadius = dominant.style.borderRadius || dStyle?.borderRadius;

    if (dWidth >= 80) minWidth = `${dWidth}px`;
    if (dHeight >= 36) minHeight = `${dHeight}px`;
    if (dPad && dPad !== '0px') padding = dPad;
    if (dFs >= 14) fontSize = `${Math.round(dFs)}px`;
    if (dFw) fontWeight = dFw;
    if (dRadius) borderRadius = dRadius;
  }

  const saved = [
    applyImportantStyles(suppressed, {
      'min-width': minWidth,
      'min-height': minHeight,
      padding,
      'font-size': fontSize,
      'font-weight': fontWeight,
      'border-radius': borderRadius,
      opacity: '1',
      filter: 'none',
      color: '#0f172a',
      'background-color': '#f8fafc',
      border: '1.5px solid #334155',
      'text-decoration': 'none',
      cursor: 'pointer',
      visibility: 'visible',
      'line-height': '1.3',
    }),
  ];

  const badge = createBadge(doc, 'visual-interference', 'Вибір вирівняно', 'info');
  insertAfterTarget(suppressed, badge);

  return (): void => {
    badge.remove();
    restoreStyles(saved);
  };
}

function applyFakeUrgency(target: HTMLElement): NeutralizeRollback {
  const doc = target.ownerDocument;
  const saved: SavedStyleEntry[] = [
    applyImportantStyles(target, {
      animation: 'none',
      'animation-play-state': 'paused',
      transition: 'none',
      color: '#334155',
      'background-color': '#f1f5f9',
      'border-color': '#cbd5e1',
      'box-shadow': 'none',
    }),
  ];

  for (const child of Array.from(target.querySelectorAll<HTMLElement>('*')).slice(0, 12)) {
    if (child.getAttribute(DATA_IGNORE_ATTR) === 'true') continue;
    saved.push(
      applyImportantStyles(child, {
        animation: 'none',
        'animation-play-state': 'paused',
        color: '#334155',
        'box-shadow': 'none',
      })
    );
  }

  const pill = createBadge(
    doc,
    'fake-urgency',
    'Таймер призупинено · Перевірте реальні умови акції',
    'neutral'
  );
  insertAfterTarget(target, pill);

  return (): void => {
    pill.remove();
    restoreStyles(saved);
  };
}

function applyFakeScarcity(target: HTMLElement): NeutralizeRollback {
  const doc = target.ownerDocument;
  const saved: SavedStyleEntry[] = [
    applyImportantStyles(target, {
      animation: 'none',
      'animation-play-state': 'paused',
      color: '#334155',
      'background-color': '#f1f5f9',
      'border-color': '#cbd5e1',
      'box-shadow': 'none',
      'font-weight': '500',
    }),
  ];

  for (const child of Array.from(target.querySelectorAll<HTMLElement>('*')).slice(0, 10)) {
    if (child.getAttribute(DATA_IGNORE_ATTR) === 'true') continue;
    saved.push(
      applyImportantStyles(child, {
        animation: 'none',
        'animation-play-state': 'paused',
        color: '#334155',
      })
    );
  }

  const pill = createBadge(
    doc,
    'fake-scarcity',
    'Заява про залишок не підтверджена незалежним джерелом',
    'neutral'
  );
  insertAfterTarget(target, pill);

  return (): void => {
    pill.remove();
    restoreStyles(saved);
  };
}

function applyFakeSocialProof(target: HTMLElement): NeutralizeRollback {
  const doc = target.ownerDocument;
  const saved = [
    applyImportantStyles(target, {
      display: 'none',
    }),
  ];

  const chip = createBadge(
    doc,
    'fake-social-proof',
    'Сповіщення про активність приховано',
    'neutral'
  );
  insertAfterTarget(target, chip);

  return (): void => {
    chip.remove();
    restoreStyles(saved);
  };
}

function applyPreselection(target: HTMLElement): NeutralizeRollback {
  const doc = target.ownerDocument;
  const control: HTMLElement =
    target.matches('input[type="checkbox"], [role="switch"]')
      ? target
      : target.querySelector<HTMLElement>('input[type="checkbox"], [role="switch"]') ?? target;

  const isCheckbox =
    control.tagName.toUpperCase() === 'INPUT' &&
    (control as HTMLInputElement).type.toLowerCase() === 'checkbox';
  const isSwitch = control.getAttribute('role') === 'switch';

  const originalChecked = isCheckbox ? (control as HTMLInputElement).checked : false;
  const originalAriaChecked = control.getAttribute('aria-checked');

  if (isCheckbox) {
    (control as HTMLInputElement).checked = false;
    dispatchInputAndChange(control);
  } else if (isSwitch) {
    control.setAttribute('aria-checked', 'false');
    dispatchInputAndChange(control);
  }

  const badge = createBadge(doc, 'preselection', 'Знято автоматичний вибір', 'info');
  const hostForBadge = control.closest('label') ?? control;
  insertAfterTarget(hostForBadge, badge);

  return (): void => {
    badge.remove();
    if (isCheckbox) {
      (control as HTMLInputElement).checked = originalChecked;
      dispatchInputAndChange(control);
    } else if (isSwitch) {
      if (originalAriaChecked === null) {
        control.removeAttribute('aria-checked');
      } else {
        control.setAttribute('aria-checked', originalAriaChecked);
      }
      dispatchInputAndChange(control);
    }
  };
}

function applyHiddenCosts(
  target: HTMLElement,
  meta?: Record<string, unknown>
): NeutralizeRollback {
  const doc = target.ownerDocument;
  const basePriceEl =
    meta?.basePriceElement instanceof Object && 'style' in (meta.basePriceElement as object)
      ? (meta.basePriceElement as HTMLElement)
      : target;
  const feeElements = Array.isArray(meta?.feeElements)
    ? (meta.feeElements as unknown[]).filter(
        (el): el is HTMLElement => typeof el === 'object' && el !== null && 'style' in el
      )
    : [];

  const currency = (typeof meta?.currency === 'string' ? meta.currency : 'UAH') as CurrencyCode;
  const finalAmount = typeof meta?.finalAmount === 'number' ? meta.finalAmount : null;
  const deltaAmount = typeof meta?.deltaAmount === 'number' ? meta.deltaAmount : null;
  const deltaPercent = typeof meta?.deltaPercent === 'number' ? meta.deltaPercent : null;

  const finalLabel =
    finalAmount !== null ? formatPrice(finalAmount, currency) : 'перевірте підсумок';
  const deltaLabel = deltaAmount !== null ? `+${formatPrice(deltaAmount, currency)}` : '';
  const pctLabel = deltaPercent !== null ? `+${deltaPercent}%` : '';
  const suffix =
    deltaLabel && pctLabel
      ? ` (приховано: ${deltaLabel} / ${pctLabel})`
      : deltaLabel
        ? ` (приховано: ${deltaLabel})`
        : '';

  const barText = `Повна ціна з усіма зборами: ${finalLabel}${suffix}`;
  const isTableRow = basePriceEl.tagName.toUpperCase() === 'TR';

  let injectedNode: HTMLElement;
  if (isTableRow) {
    const tr = doc.createElement('tr');
    tr.setAttribute(DATA_IGNORE_ATTR, 'true');
    tr.setAttribute(DATA_PATTERN_BADGE_ATTR, 'hidden-costs');
    const td = doc.createElement('td');
    td.colSpan = Math.max(1, (basePriceEl as HTMLTableRowElement).cells?.length || 2);
    td.textContent = barText;
    Object.assign(td.style, {
      padding: '8px 12px',
      backgroundColor: '#fef3c7',
      color: '#78350f',
      border: '1.5px solid #d97706',
      fontSize: '13px',
      fontWeight: '700',
      fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    });
    tr.appendChild(td);
    insertAfterTarget(basePriceEl, tr);
    injectedNode = tr;
  } else {
    const bar = doc.createElement('div');
    bar.setAttribute(DATA_IGNORE_ATTR, 'true');
    bar.setAttribute(DATA_PATTERN_BADGE_ATTR, 'hidden-costs');
    bar.setAttribute('role', 'note');
    bar.textContent = barText;
    Object.assign(bar.style, {
      display: 'block',
      marginTop: '6px',
      marginBottom: '6px',
      padding: '8px 12px',
      borderRadius: '8px',
      backgroundColor: '#fef3c7',
      color: '#78350f',
      border: '1.5px solid #d97706',
      fontSize: '13px',
      fontWeight: '700',
      lineHeight: '1.35',
      fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
      opacity: '1',
    });
    insertAfterTarget(basePriceEl, bar);
    injectedNode = bar;
  }

  const savedFees: SavedStyleEntry[] = feeElements.map((feeEl) =>
    applyImportantStyles(feeEl, {
      'border-left': '3px solid #d97706',
      'background-color': 'rgba(254, 243, 199, 0.45)',
      'padding-left': '8px',
      'border-radius': '4px',
    })
  );

  return (): void => {
    injectedNode.remove();
    restoreStyles(savedFees);
  };
}

function applyConfirmshaming(target: HTMLElement): NeutralizeRollback {
  const doc = target.ownerDocument;
  const isInputButton =
    target.tagName.toUpperCase() === 'INPUT' &&
    ['button', 'submit', 'reset'].includes((target as HTMLInputElement).type.toLowerCase());

  const originalAriaLabel = target.getAttribute('aria-label');
  const originalTitle = target.getAttribute('title');
  const originalInputValue = isInputButton ? (target as HTMLInputElement).value : null;
  const originalNodes = isInputButton ? [] : Array.from(target.childNodes);

  if (isInputButton) {
    (target as HTMLInputElement).value = NEUTRAL_REFUSAL_TEXT_UK;
  } else {
    while (target.firstChild) {
      target.removeChild(target.firstChild);
    }
    target.appendChild(doc.createTextNode(NEUTRAL_REFUSAL_TEXT_UK));
  }

  if (originalAriaLabel !== null) {
    target.setAttribute('aria-label', NEUTRAL_REFUSAL_TEXT_UK);
  }
  if (originalTitle !== null) {
    target.setAttribute('title', 'Нейтральна відмова без емоційного тиску');
  }

  const badge = createBadge(doc, 'confirmshaming', 'Текст нейтралізовано', 'info');
  insertAfterTarget(target, badge);

  return (): void => {
    badge.remove();
    if (isInputButton && originalInputValue !== null) {
      (target as HTMLInputElement).value = originalInputValue;
    } else if (!isInputButton) {
      while (target.firstChild) {
        target.removeChild(target.firstChild);
      }
      for (const node of originalNodes) {
        target.appendChild(node);
      }
    }

    if (originalAriaLabel === null) {
      target.removeAttribute('aria-label');
    } else {
      target.setAttribute('aria-label', originalAriaLabel);
    }

    if (originalTitle === null) {
      target.removeAttribute('title');
    } else {
      target.setAttribute('title', originalTitle);
    }
  };
}

function applyObstruction(
  target: HTMLElement,
  meta?: Record<string, unknown>
): NeutralizeRollback {
  const doc = target.ownerDocument;
  const win = doc.defaultView;
  const currentDisplay = win ? getComputedStyleSafe(target, win)?.display : '';
  const targetDisplay = currentDisplay === 'inline' || !currentDisplay ? 'inline-flex' : currentDisplay;

  const retentionFs =
    typeof meta?.retentionFontSizePx === 'number' ? meta.retentionFontSizePx : 14;
  const promotedFontSize = Math.max(14, Math.min(18, Math.round(retentionFs)));

  const saved = [
    applyImportantStyles(target, {
      display: targetDisplay,
      'align-items': 'center',
      'justify-content': 'center',
      'font-size': `${promotedFontSize}px`,
      'font-weight': '600',
      'line-height': '1.3',
      color: '#0f172a',
      'background-color': '#f8fafc',
      border: '1.5px solid #334155',
      'border-radius': '8px',
      padding: '10px 18px',
      'min-height': '40px',
      opacity: '1',
      visibility: 'visible',
      'text-decoration': 'none',
      cursor: 'pointer',
      filter: 'none',
    }),
  ];

  const badge = createBadge(
    doc,
    'obstruction',
    'Кнопка скасування зроблена видимою',
    'info'
  );
  insertAfterTarget(target, badge);

  return (): void => {
    badge.remove();
    restoreStyles(saved);
  };
}

export function neutralizePattern(
  type: PatternType,
  target: HTMLElement,
  matchMeta?: Record<string, unknown>
): NeutralizeAction {
  switch (type) {
    case 'visual-interference':
      return createAction(
        type,
        target,
        'Вирівняно розмір, прозорість і контрастність приглушеної кнопки вибору.',
        applyVisualInterference,
        matchMeta
      );
    case 'fake-urgency':
      return createAction(
        type,
        target,
        'Зупинено тривожну анімацію таймера й додано спокійне нагадування.',
        applyFakeUrgency,
        matchMeta
      );
    case 'fake-scarcity':
      return createAction(
        type,
        target,
        'Знято тривожну підсвітку дефіциту й додано дисклеймер про непідтверджений залишок.',
        applyFakeScarcity,
        matchMeta
      );
    case 'fake-social-proof':
      return createAction(
        type,
        target,
        'Приховано нав’язливе сповіщення про активність у компактний нейтральний чіп.',
        applyFakeSocialProof,
        matchMeta
      );
    case 'preselection':
      return createAction(
        type,
        target,
        'Знято попередньо увімкнений вибір із реальним перерахунком через події input/change.',
        applyPreselection,
        matchMeta
      );
    case 'hidden-costs':
      return createAction(
        type,
        target,
        'Додано контрастну плашку з повною ціною та підсвічено приховані збори.',
        applyHiddenCosts,
        matchMeta
      );
    case 'confirmshaming':
      return createAction(
        type,
        target,
        'Замінено маніпулятивний текст відмови на нейтральний «Ні, дякую — продовжити без пропозиції».',
        applyConfirmshaming,
        matchMeta
      );
    case 'obstruction':
      return createAction(
        type,
        target,
        'Підвищено читабельність, контрастність і доступність кнопки скасування.',
        applyObstruction,
        matchMeta
      );
  }
}
