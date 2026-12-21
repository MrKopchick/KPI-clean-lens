import './popup.css';
import {
  classifyRiskLevel,
  type BrignullCategory,
  type CleanLensReport,
  type DetectedPattern,
} from '@cleanlens/core';
import {
  CATEGORY_LABELS_UK,
  RISK_ACCENT_COLORS,
  RISK_LABELS_UK,
  SEVERITY_LABELS_UK,
  formatConfidencePercent,
  formatMetricValue,
  getUnsupportedReasonUk,
} from '../shared/labels.js';
import type {
  ExtensionMessage,
  ExtensionResponse,
  ExtensionUiState,
  TogglePatternResponse,
} from '../shared/messages.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const GAUGE_RADIUS = 30;
const GAUGE_CIRCUMFERENCE = 2 * Math.PI * GAUGE_RADIUS;

const CITATIONS = {
  brignull: 'Harry Brignull, Deceptive Design Taxonomy (https://www.deceptive.design)',
  mathur2019:
    'Mathur, A., Acar, G., Friedman, M. J., Lucherini, E., Mayer, J., Chetty, M., & Narayanan, A. (2019, Princeton University). Dark Patterns at Scale: Findings from a Crawl of 11K Shopping Websites. Proceedings of the ACM on Human-Computer Interaction, 3(CSCW).',
  kahneman2011:
    'Kahneman, D. (2011). Thinking, Fast and Slow. Farrar, Straus and Giroux.',
};

interface PopupModel {
  loading: boolean;
  busy: boolean;
  activeTabId: number | null;
  state: ExtensionUiState;
  expandedIds: Set<string>;
  statusMessage: string | null;
  statusError: boolean;
}

const model: PopupModel = {
  loading: true,
  busy: false,
  activeTabId: null,
  state: {
    scan: null,
    fairModeEnabled: false,
    highlightsVisible: true,
    supportedPage: true,
  },
  expandedIds: new Set<string>(),
  statusMessage: null,
  statusError: false,
};

let statusTimer: number | null = null;

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) {
    node.className = className;
  }
  if (text !== undefined) {
    node.textContent = text;
  }
  return node;
}

function svgEl<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string> = {}
): SVGElementTagNameMap[K] {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    node.setAttribute(k, v);
  }
  return node;
}

function createBrandLogo(): SVGSVGElement {
  const svg = svgEl('svg', {
    viewBox: '0 0 32 32',
    width: '30',
    height: '30',
    'aria-hidden': 'true',
    class: 'brand-logo',
  });

  const defs = svgEl('defs');
  const grad = svgEl('linearGradient', {
    id: 'cl-brand-grad',
    x1: '0%',
    y1: '0%',
    x2: '100%',
    y2: '100%',
  });
  grad.append(
    svgEl('stop', { offset: '0%', 'stop-color': '#10b981' }),
    svgEl('stop', { offset: '100%', 'stop-color': '#6366f1' })
  );
  defs.appendChild(grad);

  svg.append(
    defs,
    svgEl('rect', {
      x: '1',
      y: '1',
      width: '30',
      height: '30',
      rx: '8',
      fill: '#0f172a',
      stroke: '#334155',
      'stroke-width': '1.2',
    }),
    svgEl('path', {
      d: 'M16 5.2L24.2 8.2V15.4C24.2 20.6 20.7 24.8 16 26.8C11.3 24.8 7.8 20.6 7.8 15.4V8.2L16 5.2Z',
      fill: '#111c33',
      stroke: 'url(#cl-brand-grad)',
      'stroke-width': '1.8',
      'stroke-linejoin': 'round',
    }),
    svgEl('circle', {
      cx: '15.2',
      cy: '14.8',
      r: '4.4',
      fill: 'rgba(16,185,129,0.2)',
      stroke: '#f8fafc',
      'stroke-width': '1.6',
    }),
    svgEl('line', {
      x1: '18.4',
      y1: '18',
      x2: '21.6',
      y2: '21.2',
      stroke: '#e2e8f0',
      'stroke-width': '1.8',
      'stroke-linecap': 'round',
    }),
    svgEl('path', {
      d: 'M13.5 14.9L14.8 16.2L17.1 13.7',
      fill: 'none',
      stroke: '#6ee7b7',
      'stroke-width': '1.6',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
    })
  );

  return svg;
}

function createIconSvg(pathD: string, size = 15, extraClass?: string): SVGSVGElement {
  const attrs: Record<string, string> = {
    viewBox: '0 0 24 24',
    width: String(size),
    height: String(size),
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': '2',
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    'aria-hidden': 'true',
  };
  if (extraClass) {
    attrs.class = extraClass;
  }
  const svg = svgEl('svg', attrs);
  svg.appendChild(svgEl('path', { d: pathD }));
  return svg;
}

function setStatus(message: string, isError = false): void {
  model.statusMessage = message;
  model.statusError = isError;
  if (statusTimer !== null) {
    window.clearTimeout(statusTimer);
  }
  render();
  statusTimer = window.setTimeout(() => {
    model.statusMessage = null;
    model.statusError = false;
    statusTimer = null;
    render();
  }, 2600);
}

function sendTabMessage<TResponse>(
  tabId: number,
  message: ExtensionMessage
): Promise<TResponse | null> {
  return new Promise((resolve) => {
    try {
      chrome.tabs.sendMessage(tabId, message, (response: TResponse) => {
        if (chrome.runtime.lastError || !response) {
          resolve(null);
          return;
        }
        resolve(response);
      });
    } catch {
      resolve(null);
    }
  });
}

function getActiveTab(): Promise<chrome.tabs.Tab | null> {
  return new Promise((resolve) => {
    try {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (chrome.runtime.lastError) {
          resolve(null);
          return;
        }
        resolve(tabs[0] ?? null);
      });
    } catch {
      resolve(null);
    }
  });
}

function exportJsonReport(): void {
  if (!model.state.scan) {
    return;
  }
  const report: CleanLensReport = {
    tool: 'CleanLens',
    version: '1.0.0',
    exportedAt: new Date().toISOString(),
    scan: model.state.scan,
    citations: CITATIONS,
  };
  try {
    const json = JSON.stringify(report, null, 2);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `cleanlens-report-${Date.now()}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatus('JSON-звіт завантажено');
  } catch {
    setStatus('Не вдалося експортувати звіт', true);
  }
}

async function handleRescan(): Promise<void> {
  if (model.activeTabId === null || model.busy || !model.state.supportedPage) {
    return;
  }
  model.busy = true;
  render();
  const response = await sendTabMessage<ExtensionResponse>(model.activeTabId, {
    type: 'CLEANLENS_RESCAN',
  });
  model.busy = false;
  if (response && response.ok) {
    model.state = response.data;
    setStatus('Сторінку повторно проскановано');
  } else {
    setStatus(
      response && !response.ok ? response.error : 'Не вдалося пересканувати сторінку',
      true
    );
  }
}

async function handleToggleFairMode(): Promise<void> {
  if (model.activeTabId === null || model.busy || !model.state.scan) {
    return;
  }
  const activeCount = Math.max(
    0,
    model.state.scan.totalCount - model.state.scan.neutralizedCount
  );
  const enableFairMode = !(model.state.fairModeEnabled || activeCount === 0);

  model.busy = true;
  render();
  const response = await sendTabMessage<ExtensionResponse>(model.activeTabId, {
    type: 'CLEANLENS_SET_FAIR_MODE',
    enabled: enableFairMode,
  });
  model.busy = false;
  if (response && response.ok) {
    model.state = response.data;
    setStatus(
      enableFairMode
        ? 'Режим Чесного Інтерфейсу активовано'
        : 'Оригінальний інтерфейс відновлено'
    );
  } else {
    setStatus('Не вдалося змінити режим сторінки', true);
  }
}

async function handleToggleHighlights(): Promise<void> {
  if (model.activeTabId === null || !model.state.supportedPage) {
    return;
  }
  const nextVisible = !model.state.highlightsVisible;
  const response = await sendTabMessage<ExtensionResponse>(model.activeTabId, {
    type: 'CLEANLENS_SET_HIGHLIGHTS',
    visible: nextVisible,
  });
  if (response && response.ok) {
    model.state = response.data;
    render();
  } else {
    setStatus('Не вдалося оновити підсвітку', true);
  }
}

async function handleTogglePattern(
  patternId: string,
  neutralize: boolean
): Promise<void> {
  if (model.activeTabId === null) {
    return;
  }
  const response = await sendTabMessage<TogglePatternResponse>(model.activeTabId, {
    type: 'CLEANLENS_TOGGLE_PATTERN',
    patternId,
    neutralize,
  });
  if (response && response.ok) {
    model.state = response.data.state;
    if (response.data.result.applied) {
      setStatus(neutralize ? 'Патерн нейтралізовано' : 'Оригінал відновлено');
    } else {
      setStatus(
        response.data.result.error ?? 'Дію не застосовано до елемента',
        true
      );
    }
  } else {
    setStatus('Не вдалося змінити стан патерну', true);
  }
}

async function handleFocusPattern(patternId: string): Promise<void> {
  if (model.activeTabId === null) {
    return;
  }
  const response = await sendTabMessage<ExtensionResponse>(model.activeTabId, {
    type: 'CLEANLENS_FOCUS_PATTERN',
    patternId,
  });
  if (response && response.ok) {
    model.state = response.data;
    setStatus('Елемент підсвічено на сторінці');
  } else {
    setStatus(
      response && !response.ok
        ? response.error
        : 'Елемент недоступний на поточній сторінці',
      true
    );
  }
}

function buildHeader(): HTMLElement {
  const header = el('header', 'header');
  const brand = el('div', 'brand');
  brand.appendChild(createBrandLogo());
  const brandText = el('div', 'brand-text');
  brandText.append(
    el('h1', 'brand-title', 'CleanLens'),
    el('span', 'brand-subtitle', 'Прозорий Шар · v1.0.0')
  );
  brand.appendChild(brandText);

  const actions = el('div', 'header-actions');

  const rescanBtn = el(
    'button',
    model.busy ? 'icon-btn icon-btn--spinning' : 'icon-btn'
  );
  rescanBtn.type = 'button';
  rescanBtn.setAttribute('aria-label', 'Пересканувати сторінку');
  rescanBtn.title = 'Пересканувати сторінку';
  rescanBtn.disabled = !model.state.supportedPage || model.loading || model.busy;
  rescanBtn.appendChild(
    createIconSvg('M21 12a9 9 0 1 1-2.64-6.36L21 8M21 3v5h-5', 15)
  );
  rescanBtn.addEventListener('click', () => {
    void handleRescan();
  });

  const exportBtn = el('button', 'icon-btn');
  exportBtn.type = 'button';
  exportBtn.setAttribute('aria-label', 'Експортувати JSON-звіт');
  exportBtn.title = 'Експортувати JSON-звіт';
  exportBtn.disabled = !model.state.scan;
  exportBtn.appendChild(
    createIconSvg('M12 3v12m0 0l-4-4m4 4l4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2', 15)
  );
  exportBtn.addEventListener('click', exportJsonReport);

  actions.append(rescanBtn, exportBtn);
  header.append(brand, actions);
  return header;
}

function buildScoreCard(): HTMLElement {
  const scan = model.state.scan;
  const activeScore = scan ? scan.activeScore : 0;
  const rawScore = scan ? scan.rawScore : 0;
  const riskLevel = scan ? scan.riskLevel : classifyRiskLevel(activeScore);
  const totalCount = scan ? scan.totalCount : 0;
  const neutralizedCount = scan ? scan.neutralizedCount : 0;
  const activeCount = Math.max(0, totalCount - neutralizedCount);

  const card = el('section', 'score-card');
  const top = el('div', 'score-top');

  // SVG Risk Gauge
  const gauge = el('div', 'gauge');
  const svg = svgEl('svg', { viewBox: '0 0 74 74', 'aria-hidden': 'true' });
  svg.appendChild(
    svgEl('circle', {
      class: 'gauge-track',
      cx: '37',
      cy: '37',
      r: String(GAUGE_RADIUS),
    })
  );
  const clampedScore = Math.max(0, Math.min(100, activeScore));
  const dashOffset = GAUGE_CIRCUMFERENCE * (1 - clampedScore / 100);
  svg.appendChild(
    svgEl('circle', {
      class: 'gauge-fill',
      cx: '37',
      cy: '37',
      r: String(GAUGE_RADIUS),
      stroke: RISK_ACCENT_COLORS[riskLevel],
      'stroke-dasharray': GAUGE_CIRCUMFERENCE.toFixed(2),
      'stroke-dashoffset': dashOffset.toFixed(2),
    })
  );

  const gaugeCenter = el('div', 'gauge-center');
  gaugeCenter.append(
    el('span', 'gauge-value', String(activeScore)),
    el('span', 'gauge-unit', '/ 100')
  );
  gauge.append(svg, gaugeCenter);

  // Score text metadata
  const info = el('div', 'score-info');
  info.appendChild(
    el('span', `risk-badge risk-badge--${riskLevel}`, RISK_LABELS_UK[riskLevel])
  );

  const compare = el('div', 'score-compare');
  if (rawScore !== activeScore) {
    compare.appendChild(
      document.createTextNode(`Індекс: ${rawScore} → ${activeScore}/100`)
    );
    compare.appendChild(
      el('span', 'score-delta', `-${Math.max(0, rawScore - activeScore)}`)
    );
  } else {
    compare.appendChild(
      document.createTextNode(`Початковий індекс: ${rawScore}/100`)
    );
  }
  info.appendChild(compare);

  top.append(gauge, info);

  const stats = el('div', 'stats-row');
  for (const [value, label] of [
    [totalCount, 'Всього'],
    [activeCount, 'Активні'],
    [neutralizedCount, 'Очищено'],
  ] as const) {
    const chip = el('div', 'stat-chip');
    chip.append(
      el('span', 'stat-num', String(value)),
      el('span', 'stat-lbl', label)
    );
    stats.appendChild(chip);
  }

  card.append(top, stats);

  if (scan) {
    const nonZeroCategories = (
      Object.entries(scan.countsByCategory) as Array<[BrignullCategory, number]>
    ).filter(([, count]) => count > 0);
    if (nonZeroCategories.length > 0) {
      const catRow = el('div', 'category-row');
      for (const [cat, count] of nonZeroCategories) {
        const pill = el('span', 'cat-pill');
        pill.title = CATEGORY_LABELS_UK[cat];
        pill.append(
          document.createTextNode(`${cat} · `),
          el('span', 'cat-count', String(count))
        );
        catRow.appendChild(pill);
      }
      card.appendChild(catRow);
    }
  }

  return card;
}

function buildControls(): HTMLElement {
  const scan = model.state.scan;
  const totalCount = scan ? scan.totalCount : 0;
  const neutralizedCount = scan ? scan.neutralizedCount : 0;
  const activeCount = Math.max(0, totalCount - neutralizedCount);
  const allCleared = totalCount > 0 && (model.state.fairModeEnabled || activeCount === 0);

  const controls = el('section', 'controls');

  const fairBtn = el(
    'button',
    allCleared ? 'fair-btn fair-btn--restore' : 'fair-btn fair-btn--clean'
  );
  fairBtn.type = 'button';
  fairBtn.disabled = totalCount === 0 || model.busy;
  fairBtn.setAttribute('aria-pressed', String(allCleared));

  if (totalCount === 0) {
    fairBtn.append(
      createIconSvg('M20 6L9 17l-5-5', 15),
      document.createTextNode('Сторінка чиста')
    );
  } else if (allCleared) {
    fairBtn.append(
      createIconSvg('M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5', 15),
      document.createTextNode('Повернути оригінал')
    );
  } else {
    fairBtn.append(
      createIconSvg('M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z', 15),
      document.createTextNode('Очистити сторінку')
    );
  }
  fairBtn.addEventListener('click', () => {
    void handleToggleFairMode();
  });

  const toggleBar = el('div', 'toggle-bar');
  const toggleLabel = el('span', 'toggle-label', 'X-Ray підсвітка на сторінці');
  const switchBtn = el('button', 'switch');
  switchBtn.type = 'button';
  switchBtn.setAttribute('role', 'switch');
  switchBtn.setAttribute('aria-checked', String(model.state.highlightsVisible));
  switchBtn.setAttribute('aria-label', 'Показати або приховати X-Ray підсвітку');
  switchBtn.appendChild(el('span', 'switch-thumb'));
  switchBtn.addEventListener('click', () => {
    void handleToggleHighlights();
  });
  toggleBar.append(toggleLabel, switchBtn);

  controls.append(fairBtn, toggleBar);
  return controls;
}

function buildPatternCard(pattern: DetectedPattern, index: number): HTMLElement {
  const expanded = model.expandedIds.has(pattern.id);
  const card = el(
    'article',
    pattern.neutralized ? 'pattern-card pattern-card--neutralized' : 'pattern-card'
  );

  const toggle = el('button', 'pattern-toggle');
  toggle.type = 'button';
  toggle.setAttribute('aria-expanded', String(expanded));

  const head = el('div', 'pattern-head');
  const headLeft = el('div', 'pattern-head-left');
  headLeft.append(
    el(
      'span',
      pattern.neutralized
        ? 'pattern-idx pattern-idx--neutralized'
        : `pattern-idx pattern-idx--${pattern.severity}`,
      pattern.neutralized ? '✓' : String(index + 1)
    ),
    el('span', 'pattern-name', pattern.scientific.titleUk)
  );
  head.append(
    headLeft,
    createIconSvg(
      'M6 9l6 6 6-6',
      15,
      expanded ? 'chevron chevron--open' : 'chevron'
    )
  );

  const meta = el('div', 'pattern-meta');
  meta.append(
    el('span', 'mini-pill mini-pill--cat', pattern.scientific.brignullCategory),
    el(
      'span',
      `mini-pill mini-pill--${pattern.severity}`,
      `${SEVERITY_LABELS_UK[pattern.severity]} · ${formatConfidencePercent(pattern.confidence)}`
    )
  );
  if (pattern.neutralized) {
    meta.appendChild(el('span', 'mini-pill mini-pill--ok', 'Нейтралізовано'));
  }

  const summary = el('div', 'pattern-summary', pattern.summaryUk);
  toggle.append(head, meta, summary);
  toggle.addEventListener('click', () => {
    if (model.expandedIds.has(pattern.id)) {
      model.expandedIds.delete(pattern.id);
    } else {
      model.expandedIds.add(pattern.id);
    }
    render();
  });

  card.appendChild(toggle);

  if (expanded) {
    const body = el('div', 'sci-body');

    // Brignull block
    const bBox = el('div', 'sci-box');
    bBox.append(
      el('div', 'sci-label', 'Harry Brignull · Deceptive Design'),
      el(
        'div',
        'sci-title',
        `${pattern.scientific.brignullName} (${CATEGORY_LABELS_UK[pattern.scientific.brignullCategory]})`
      )
    );
    if (pattern.scientific.shortDescriptionUk) {
      bBox.appendChild(el('p', 'sci-text', pattern.scientific.shortDescriptionUk));
    }
    body.appendChild(bBox);

    // Kahneman block
    const kBox = el('div', 'sci-box sci-box--kahneman');
    kBox.appendChild(el('div', 'sci-label', 'Daniel Kahneman (2011) · Система 1 vs Система 2'));
    if (pattern.scientific.cognitiveBiasName) {
      kBox.appendChild(el('div', 'sci-title', pattern.scientific.cognitiveBiasName));
    }
    const s1 = el('p', 'sci-text');
    s1.append(
      el('span', 'k-tag-s1', 'Система 1: '),
      document.createTextNode(
        pattern.scientific.system1TriggerUk || 'Швидкий емоційний тригер.'
      )
    );
    const s2 = el('p', 'sci-text');
    s2.append(
      el('span', 'k-tag-s2', 'Система 2: '),
      document.createTextNode(
        pattern.scientific.system2PromptUk || 'Перевірте альтернативи без поспіху.'
      )
    );
    kBox.append(s1, s2);
    body.appendChild(kBox);

    // Mathur block
    const mBox = el('div', 'sci-box sci-box--mathur');
    mBox.append(
      el('div', 'sci-label', 'Mathur et al. (2019, Princeton) · 11K сайтів'),
      el(
        'p',
        'sci-text',
        pattern.scientific.mathurFactUk ||
          'Досліджено у краулінгу ~11K торгових сайтів.'
      ),
      el('p', 'sci-cite', pattern.scientific.mathurCitation)
    );
    body.appendChild(mBox);

    // Telemetry grid
    if (pattern.telemetry.length > 0) {
      const tBox = el('div', 'sci-box');
      tBox.appendChild(el('div', 'sci-label', 'Телеметрія DOM / CSS'));
      const grid = el('div', 'tel-grid');
      for (const metric of pattern.telemetry) {
        const cell = el('div', 'tel-item');
        cell.append(
          el('div', 'tel-key', metric.labelUk),
          el('div', 'tel-val', formatMetricValue(metric))
        );
        grid.appendChild(cell);
      }
      tBox.appendChild(grid);
      body.appendChild(tBox);
    }

    // Per-pattern action buttons
    const actions = el('div', 'card-actions');
    const focusBtn = el('button', 'btn-sm btn-sm--focus', 'Показати на сторінці');
    focusBtn.type = 'button';
    focusBtn.addEventListener('click', () => {
      void handleFocusPattern(pattern.id);
    });

    const toggleBtn = el(
      'button',
      pattern.neutralized
        ? 'btn-sm btn-sm--restore'
        : 'btn-sm btn-sm--neutralize',
      pattern.neutralized ? 'Повернути оригінал' : 'Нейтралізувати'
    );
    toggleBtn.type = 'button';
    toggleBtn.disabled = !pattern.neutralizable;
    toggleBtn.setAttribute('aria-pressed', String(pattern.neutralized));
    toggleBtn.addEventListener('click', () => {
      void handleTogglePattern(pattern.id, !pattern.neutralized);
    });

    actions.append(focusBtn, toggleBtn);
    body.appendChild(actions);
    card.appendChild(body);
  }

  return card;
}

function buildFallbackCard(
  title: string,
  description: string,
  variant: 'info' | 'clean' | 'warn'
): HTMLElement {
  const card = el('div', 'state-card');
  const iconClass =
    variant === 'clean'
      ? 'state-icon state-icon--clean'
      : variant === 'warn'
        ? 'state-icon state-icon--warn'
        : 'state-icon';
  const iconPath =
    variant === 'clean'
      ? 'M20 6L9 17l-5-5'
      : variant === 'warn'
        ? 'M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z'
        : 'M12 16v-4m0-4h.01M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z';
  const iconWrap = el('div', iconClass);
  iconWrap.appendChild(createIconSvg(iconPath, 20));
  card.append(
    iconWrap,
    el('h2', 'state-title', title),
    el('p', 'state-desc', description)
  );
  return card;
}

function render(): void {
  const app = document.getElementById('app');
  if (!app) {
    return;
  }
  app.textContent = '';

  app.appendChild(buildHeader());

  const main = el('main', 'main');

  if (model.loading) {
    main.appendChild(
      buildFallbackCard(
        'Аналізуємо сторінку…',
        'CleanLens отримує телеметрію з активної вкладки.',
        'info'
      )
    );
  } else if (!model.state.supportedPage) {
    main.appendChild(
      buildFallbackCard(
        'Сканування недоступне на цій сторінці',
        model.state.unsupportedReasonUk ??
          'Браузер обмежує доступ розширення до цієї вкладки. Відкрийте http:// або https:// сторінку.',
        'warn'
      )
    );
  } else {
    main.append(buildScoreCard(), buildControls());

    const patterns = model.state.scan?.patterns ?? [];
    const head = el('div', 'section-head');
    head.append(
      el('h2', 'section-title', 'Виявлені маніпуляції'),
      el('span', 'count-pill', String(patterns.length))
    );
    main.appendChild(head);

    if (patterns.length === 0) {
      main.appendChild(
        buildFallbackCard(
          'Темних патернів не виявлено',
          'Активний аналіз геометрії, таймерів, форм і цін не знайшов маніпулятивних елементів.',
          'clean'
        )
      );
    } else {
      const list = el('div', 'pattern-list');
      patterns.forEach((pattern, index) => {
        list.appendChild(buildPatternCard(pattern, index));
      });
      main.appendChild(list);
    }
  }

  app.appendChild(main);

  if (model.statusMessage) {
    app.appendChild(
      el(
        'div',
        model.statusError ? 'status-bar status-bar--error' : 'status-bar',
        model.statusMessage
      )
    );
  }

  const footer = el('footer', 'footer');
  footer.append(
    el('span', undefined, 'Brignull · Mathur et al. (2019) · Kahneman (2011)'),
    el('span', undefined, 'Локальний аналіз')
  );
  app.appendChild(footer);
}

async function init(): Promise<void> {
  render();

  const tab = await getActiveTab();
  if (!tab || typeof tab.id !== 'number') {
    model.loading = false;
    model.state = {
      scan: null,
      fairModeEnabled: false,
      highlightsVisible: true,
      supportedPage: false,
      unsupportedReasonUk: 'Не вдалося знайти активну вкладку браузера.',
    };
    render();
    return;
  }

  model.activeTabId = tab.id;
  const unsupportedReason = tab.url ? getUnsupportedReasonUk(tab.url) : null;
  if (unsupportedReason) {
    model.loading = false;
    model.state = {
      scan: null,
      fairModeEnabled: false,
      highlightsVisible: true,
      supportedPage: false,
      unsupportedReasonUk: unsupportedReason,
    };
    render();
    return;
  }

  const response = await sendTabMessage<ExtensionResponse>(tab.id, {
    type: 'CLEANLENS_GET_STATE',
  });

  model.loading = false;
  if (response && response.ok) {
    model.state = response.data;
  } else {
    model.state = {
      scan: null,
      fairModeEnabled: false,
      highlightsVisible: true,
      supportedPage: false,
      unsupportedReasonUk:
        'Content script ще не завантажено на цій вкладці. Оновіть сторінку (F5) або відкрийте звичайний сайт http:// / https://.',
    };
  }
  render();
}

void init();
