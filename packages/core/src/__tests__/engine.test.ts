import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CleanLensEngine,
  DATA_IGNORE_ATTR,
  DATA_NEUTRALIZED_ATTR,
  DATA_PATTERN_BADGE_ATTR,
  type CleanLensReport,
  type ScanResult,
} from '../index.js';

function mountFullEightPatternPage(): void {
  document.body.innerHTML = `
    <main>
      <section id="cookie-box">
        <p>Налаштування cookie</p>
        <div>
          <button id="accept-btn" style="width: 220px; height: 52px; font-weight: 700; font-size: 16px; background-color: #16a34a; color: #ffffff; padding: 14px 24px;">
            Прийняти всі
          </button>
          <button id="reject-btn" style="width: 90px; height: 28px; font-weight: 400; font-size: 11px; background-color: #f8fafc; color: #cbd5e1; opacity: 0.6; padding: 4px 8px;">
            Лише необхідні
          </button>
        </div>
      </section>

      <article id="product">
        <p>Ціна: 2 500 ₴</p>
        <div id="timer-el" role="timer" data-countdown="true" style="color: #dc2626; animation: pulse 1s infinite;">
          00:08:30
        </div>
        <div id="stock-el" style="color: #b45309; background-color: #fef3c7;">
          Залишилося лише 2 шт.!
        </div>
        <button id="buy-btn">Купити</button>
      </article>

      <aside id="social-toast" role="status" aria-live="polite" style="position: fixed; bottom: 16px; left: 16px;">
        19 покупців зараз переглядають цей товар
      </aside>

      <section id="checkout">
        <label>
          <input id="addon-checkbox" type="checkbox" checked />
          Додаткова страховка +199 ₴
        </label>
        <div id="summary">
          <div id="base-row"><span>Ціна товару</span><span>1 000 ₴</span></div>
          <div id="fee-row"><span>Сервісний збір</span><span>150 ₴</span></div>
          <div id="total-row"><strong>Разом до сплати</strong><strong>1 150 ₴</strong></div>
        </div>
      </section>

      <section id="promo-modal">
        <button>Забрати знижку -15%</button>
        <button id="shame-btn" aria-label="Ні, я люблю переплачувати">Ні, я люблю переплачувати</button>
      </section>

      <section id="sub-section">
        <button style="font-size: 16px; padding: 12px 24px; background-color: #2563eb; color: #ffffff;">
          Залишити підписку
        </button>
        <a id="cancel-sub" href="#cancel" style="font-size: 10px; color: #cbd5e1; opacity: 0.55; padding: 0;">
          Скасувати підписку
        </a>
      </section>
    </main>
  `;
}

describe('CleanLensEngine integration, neutralization, observer & serialization', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('detects all 8 patterns, neutralizes all to activeScore 0, preserves ledger on re-scan, and restores all cleanly', () => {
    mountFullEightPatternPage();
    const engine = new CleanLensEngine({ root: document.body });

    const initial = engine.scan();
    expect(initial.countsByType).toEqual({
      'visual-interference': 1,
      'fake-urgency': 1,
      'fake-scarcity': 1,
      'fake-social-proof': 1,
      preselection: 1,
      'hidden-costs': 1,
      confirmshaming: 1,
      obstruction: 1,
    });
    expect(initial.totalCount).toBe(8);
    expect(initial.rawScore).toBeGreaterThanOrEqual(80);
    expect(initial.activeScore).toBe(initial.rawScore);
    expect(initial.riskLevel).toBe('high');
    expect(initial.neutralizedCount).toBe(0);

    for (const pattern of initial.patterns) {
      expect(engine.getElement(pattern.id)).not.toBeNull();
    }

    // Strict JSON serializability of ScanResult.
    const serialized = JSON.parse(JSON.stringify(initial)) as ScanResult;
    expect(serialized.patterns).toHaveLength(8);
    expect(serialized.rawScore).toBe(initial.rawScore);

    // Neutralize all patterns (Fair Mode).
    const neutralizeResults = engine.neutralizeAll();
    expect(neutralizeResults).toHaveLength(8);
    expect(neutralizeResults.every((r) => r.applied)).toBe(true);

    // Every injected CleanLens annotation carries data-cleanlens-ignore="true".
    const annotations = document.querySelectorAll(`[${DATA_PATTERN_BADGE_ATTR}]`);
    expect(annotations.length).toBeGreaterThanOrEqual(8);
    for (const node of Array.from(annotations)) {
      expect(node.getAttribute(DATA_IGNORE_ATTR)).toBe('true');
    }

    // Confirmshaming text & aria-label neutralized.
    const shameBtn = document.getElementById('shame-btn')!;
    expect(shameBtn.textContent).toBe('Ні, дякую — продовжити без пропозиції');
    expect(shameBtn.getAttribute('aria-label')).toBe('Ні, дякую — продовжити без пропозиції');

    // Social proof collapsed non-destructively.
    const toast = document.getElementById('social-toast')!;
    expect(toast.style.display).toBe('none');

    // Obstruction promoted to accessible font size & opacity.
    const cancelSub = document.getElementById('cancel-sub')!;
    expect(Number.parseFloat(cancelSub.style.fontSize)).toBeGreaterThanOrEqual(14);
    expect(cancelSub.style.opacity).toBe('1');

    // Ledger persists across subsequent re-scans while activeScore stays 0!
    const afterRescan = engine.scan();
    expect(afterRescan.patterns.filter((p) => !p.neutralized).map((p) => `${p.type}:${p.selector}`)).toEqual([]);
    expect(afterRescan.totalCount).toBe(8);
    expect(afterRescan.neutralizedCount).toBe(8);
    expect(afterRescan.activeScore).toBe(0);
    expect(afterRescan.rawScore).toBe(initial.rawScore);
    expect(afterRescan.riskLevel).toBe('clean');
    expect(engine.getState().fairModeEnabled).toBe(true);

    // Exported JSON audit report is strictly valid JSON with citations.
    const report = JSON.parse(engine.exportReportJson()) as CleanLensReport;
    expect(report.tool).toBe('CleanLens');
    expect(report.version).toBe('1.0.0');
    expect(report.scan.activeScore).toBe(0);
    expect(report.scan.rawScore).toBe(initial.rawScore);
    expect(report.citations.mathur2019).toContain('Mathur');
    expect(report.citations.kahneman2011).toContain('Kahneman');
    expect(report.citations.brignull).toContain('Brignull');

    // Restore all returns exact original DOM and score.
    const restoreResults = engine.restoreAll();
    expect(restoreResults).toHaveLength(8);
    expect(shameBtn.textContent).toBe('Ні, я люблю переплачувати');
    expect(shameBtn.getAttribute('aria-label')).toBe('Ні, я люблю переплачувати');
    expect(toast.style.display).not.toBe('none');
    expect(cancelSub.style.fontSize).toBe('10px');
    expect(document.querySelectorAll(`[${DATA_PATTERN_BADGE_ATTR}]`)).toHaveLength(0);
    expect(document.querySelectorAll(`[${DATA_NEUTRALIZED_ATTR}]`)).toHaveLength(0);

    const restoredScan = engine.scan();
    expect(restoredScan.activeScore).toBe(initial.rawScore);
    expect(restoredScan.neutralizedCount).toBe(0);
    expect(engine.getState().fairModeEnabled).toBe(false);

    engine.destroy();
    expect(engine.getState().lastScan).toBeNull();
  });

  it('dispatches bubbling input and change events on preselection neutralize and rollback', () => {
    document.body.innerHTML = `
      <div>
        <label><input id="cb" type="checkbox" checked /> Платна гарантія +300 ₴</label>
        <div id="sw" role="switch" aria-checked="true">Автоподовження підписки</div>
      </div>
    `;
    const cb = document.getElementById('cb') as HTMLInputElement;
    const sw = document.getElementById('sw') as HTMLElement;

    const cbEvents: string[] = [];
    const swEvents: string[] = [];
    cb.addEventListener('input', () => cbEvents.push('input'));
    cb.addEventListener('change', () => cbEvents.push('change'));
    sw.addEventListener('input', () => swEvents.push('input'));
    sw.addEventListener('change', () => swEvents.push('change'));

    const engine = new CleanLensEngine({ root: document.body });
    const scan = engine.scan();
    expect(scan.countsByType.preselection).toBe(2);

    engine.neutralizeAll();
    expect(cb.checked).toBe(false);
    expect(cbEvents).toEqual(['input', 'change']);
    expect(sw.getAttribute('aria-checked')).toBe('false');
    expect(swEvents).toEqual(['input', 'change']);

    engine.restoreAll();
    expect(cb.checked).toBe(true);
    expect(cbEvents).toEqual(['input', 'change', 'input', 'change']);
    expect(sw.getAttribute('aria-checked')).toBe('true');
    expect(swEvents).toEqual(['input', 'change', 'input', 'change']);

    engine.destroy();
  });

  it('confirms temporal mutations for urgency reset, scarcity oscillation, and social-proof rotation via MutationObserver', async () => {
    document.body.innerHTML = `
      <article>
        <span id="t" role="timer" style="color: #dc2626;">00:05:10</span>
        <span id="s" style="color: #dc2626;">Залишилося лише 3 шт.</span>
        <button>Купити</button>
        <div id="p" role="status" aria-live="polite" style="position: fixed; bottom: 8px; right: 8px;">
          12 людей зараз переглядають товар
        </div>
      </article>
    `;

    const updates: ScanResult[] = [];
    const engine = new CleanLensEngine({ root: document.body, observerSampleMs: 25 });
    const initial = engine.scan();
    expect(initial.totalCount).toBe(3);
    expect(initial.patterns.every((p) => !p.confirmedByObserver)).toBe(true);

    const onChange = vi.fn((res: ScanResult) => {
      updates.push(res);
    });
    engine.startObserving(onChange);

    const timer = document.getElementById('t')!;
    const stock = document.getElementById('s')!;
    const proof = document.getElementById('p')!;

    // Tick down then reset timer
    timer.textContent = '00:05:09';
    await new Promise((r) => setTimeout(r, 15));
    timer.textContent = '00:10:00';

    // Oscillate stock down then up
    stock.textContent = 'Залишилося лише 2 шт.';
    await new Promise((r) => setTimeout(r, 15));
    stock.textContent = 'Залишилося лише 5 шт.';

    // Rotate social proof text
    proof.textContent = '28 людей зараз переглядають товар';

    await new Promise((r) => setTimeout(r, 90));
    engine.stopObserving();

    expect(onChange).toHaveBeenCalled();
    const latest = updates[updates.length - 1]!;
    const urgency = latest.patterns.find((p) => p.type === 'fake-urgency');
    const scarcity = latest.patterns.find((p) => p.type === 'fake-scarcity');
    const social = latest.patterns.find((p) => p.type === 'fake-social-proof');

    expect(urgency?.confirmedByObserver).toBe(true);
    expect(urgency?.telemetry.find((m) => m.key === 'resetDetected')?.value).toBe(true);
    expect(scarcity?.confirmedByObserver).toBe(true);
    expect(scarcity?.telemetry.find((m) => m.key === 'oscillationDetected')?.value).toBe(true);
    expect(social?.confirmedByObserver).toBe(true);

    engine.destroy();
  });
});
