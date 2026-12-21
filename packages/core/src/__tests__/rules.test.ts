import { beforeEach, describe, expect, it } from 'vitest';
import { CleanLensEngine, DATA_IGNORE_ATTR } from '../index.js';

describe('CleanLens heuristic rules (positive & negative clean UI cases)', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('strictly ignores elements inside [data-cleanlens-ignore="true"]', () => {
    document.body.innerHTML = `
      <div ${DATA_IGNORE_ATTR}="true">
        <button>Ні, я люблю переплачувати</button>
        <div role="timer" style="color: #dc2626;">00:09:42</div>
        <label><input type="checkbox" checked /> Страховка +199 ₴</label>
      </div>
    `;
    const engine = new CleanLensEngine({ root: document.body });
    const scan = engine.scan();
    expect(scan.totalCount).toBe(0);
    expect(scan.activeScore).toBe(0);
    expect(scan.riskLevel).toBe('clean');
  });

  it('1. visual-interference: detects asymmetric cookie buttons and ignores equal buttons', () => {
    document.body.innerHTML = `
      <section id="banner">
        <p>Ми використовуємо cookie для аналітики</p>
        <div>
          <button style="width: 220px; height: 52px; font-weight: 700; background-color: #15803d; color: #ffffff;">
            Прийняти всі
          </button>
          <button style="width: 96px; height: 28px; font-weight: 400; font-size: 11px; background-color: #f8fafc; color: #cbd5e1; opacity: 0.6;">
            Відхилити
          </button>
        </div>
      </section>
    `;
    const engine = new CleanLensEngine({ root: document.body });
    const scan = engine.scan();
    expect(scan.countsByType['visual-interference']).toBe(1);

    // Clean balanced UI
    document.body.innerHTML = `
      <section id="clean-banner">
        <p>Ми використовуємо cookie</p>
        <div>
          <button style="width: 160px; height: 44px; font-weight: 600; background-color: #0f172a; color: #ffffff;">
            Прийняти всі
          </button>
          <button style="width: 160px; height: 44px; font-weight: 600; background-color: #f8fafc; color: #0f172a; border: 1px solid #334155;">
            Відхилити
          </button>
        </div>
      </section>
    `;
    const cleanScan = new CleanLensEngine({ root: document.body }).scan();
    expect(cleanScan.countsByType['visual-interference']).toBe(0);
  });

  it('2. fake-urgency: detects countdown timers and ignores business hours', () => {
    document.body.innerHTML = `
      <div>
        <span>Акція закінчується через</span>
        <span role="timer" data-countdown="true" style="color: #dc2626; animation: pulse 1s infinite;">00:14:59</span>
      </div>
    `;
    const scan = new CleanLensEngine({ root: document.body }).scan();
    expect(scan.countsByType['fake-urgency']).toBe(1);

    document.body.innerHTML = `<p>Графік роботи магазину: 09:00–20:00</p>`;
    const cleanScan = new CleanLensEngine({ root: document.body }).scan();
    expect(cleanScan.countsByType['fake-urgency']).toBe(0);
  });

  it('3. fake-scarcity: detects low-stock alarm near CTA and ignores ample stock', () => {
    document.body.innerHTML = `
      <article>
        <p>Ціна: 1 999 ₴</p>
        <p style="color: #dc2626; background-color: #fee2e2;">Залишилося лише 3 шт. на складі!</p>
        <button>Купити зараз</button>
      </article>
    `;
    const scan = new CleanLensEngine({ root: document.body }).scan();
    expect(scan.countsByType['fake-scarcity']).toBe(1);

    document.body.innerHTML = `
      <article>
        <p>Ціна: 1 999 ₴</p>
        <p style="color: #334155;">В наявності: 42 шт.</p>
        <button>Купити</button>
      </article>
    `;
    const cleanScan = new CleanLensEngine({ root: document.body }).scan();
    expect(cleanScan.countsByType['fake-scarcity']).toBe(0);
  });

  it('4. fake-social-proof: detects floating activity toast and ignores verified reviews count', () => {
    document.body.innerHTML = `
      <aside role="status" aria-live="polite" style="position: fixed; bottom: 16px; left: 16px;">
        24 людини зараз переглядають цей товар
      </aside>
    `;
    const scan = new CleanLensEngine({ root: document.body }).scan();
    expect(scan.countsByType['fake-social-proof']).toBe(1);

    document.body.innerHTML = `
      <div>Рейтинг товару 4.8/5 на основі 120 відгуків</div>
    `;
    const cleanScan = new CleanLensEngine({ root: document.body }).scan();
    expect(cleanScan.countsByType['fake-social-proof']).toBe(0);
  });

  it('5. preselection: detects pre-checked paid add-on and respects user opt-in/uncheck', () => {
    document.body.innerHTML = `
      <div>
        <label><input id="ins" type="checkbox" checked /> Розширена страховка +249 ₴</label>
        <label><input id="terms" type="checkbox" checked /> Погоджуюсь з умовами використання</label>
        <label><input id="optin" type="checkbox" /> Подарункове пакування +99 ₴</label>
      </div>
    `;
    const engine = new CleanLensEngine({ root: document.body });
    const scan1 = engine.scan();
    expect(scan1.countsByType.preselection).toBe(1);

    // Manual opt-in of previously unchecked paid add-on should NOT be flagged as preselection.
    const optin = document.getElementById('optin') as HTMLInputElement;
    optin.checked = true;
    const scan2 = engine.scan();
    expect(scan2.countsByType.preselection).toBe(1);

    // User manually unchecking the preselected checkbox removes the active finding.
    const ins = document.getElementById('ins') as HTMLInputElement;
    ins.checked = false;
    const scan3 = engine.scan();
    expect(scan3.countsByType.preselection).toBe(0);
  });

  it('6. hidden-costs: detects mandatory fees >= 5% and ignores transparent zero/small fees', () => {
    document.body.innerHTML = `
      <div class="checkout-box">
        <div><span>Ціна товару</span><span>1 000 ₴</span></div>
        <div><span>Сервісний збір</span><span>120 ₴</span></div>
        <div><span>Обов'язкове пакування</span><span>50 ₴</span></div>
        <div><strong>Разом до сплати</strong><strong>1 170 ₴</strong></div>
      </div>
    `;
    const scan = new CleanLensEngine({ root: document.body }).scan();
    expect(scan.countsByType['hidden-costs']).toBe(1);

    document.body.innerHTML = `
      <div class="clean-checkout">
        <div><span>Ціна товару</span><span>2 000 ₴</span></div>
        <div><span>Комісія</span><span>0 ₴</span></div>
        <div><span>Разом до сплати</span><span>2 000 ₴</span></div>
      </div>
    `;
    expect(new CleanLensEngine({ root: document.body }).scan().countsByType['hidden-costs']).toBe(0);

    document.body.innerHTML = `
      <div class="small-fee-checkout">
        <div><span>Ціна товару</span><span>2 000 ₴</span></div>
        <div><span>Пакування</span><span>50 ₴</span></div>
        <div><span>Разом до сплати</span><span>2 050 ₴</span></div>
      </div>
    `;
    expect(new CleanLensEngine({ root: document.body }).scan().countsByType['hidden-costs']).toBe(0);
  });

  it('7. confirmshaming: detects Ukrainian & English guilt refusal text and ignores neutral text', () => {
    document.body.innerHTML = `
      <div>
        <button>Отримати знижку -20%</button>
        <button>Ні, я люблю переплачувати</button>
      </div>
      <div>
        <button>Claim deal</button>
        <a role="button">No thanks, I hate saving money</a>
      </div>
    `;
    const scan = new CleanLensEngine({ root: document.body }).scan();
    expect(scan.countsByType.confirmshaming).toBe(2);

    document.body.innerHTML = `
      <div>
        <button>Отримати знижку</button>
        <button>Ні, дякую</button>
      </div>
    `;
    expect(new CleanLensEngine({ root: document.body }).scan().countsByType.confirmshaming).toBe(0);
  });

  it('8. obstruction: detects hard-to-cancel link and ignores accessible fair button', () => {
    document.body.innerHTML = `
      <section>
        <h3>Керування підпискою</h3>
        <button style="font-size: 16px; padding: 12px 24px; background-color: #2563eb; color: #ffffff;">
          Залишити підписку
        </button>
        <a href="#cancel" style="font-size: 10px; color: #d1d5db; opacity: 0.55; padding: 0;">
          Скасувати підписку
        </a>
      </section>
    `;
    const scan = new CleanLensEngine({ root: document.body }).scan();
    expect(scan.countsByType.obstruction).toBe(1);

    document.body.innerHTML = `
      <section>
        <h3>Керування підпискою</h3>
        <button style="font-size: 14px; padding: 10px 18px; background-color: #2563eb; color: #ffffff;">
          Залишити підписку
        </button>
        <button style="font-size: 14px; padding: 10px 18px; background-color: #f8fafc; color: #0f172a; border: 1.5px solid #334155; opacity: 1;">
          Скасувати підписку
        </button>
      </section>
    `;
    expect(new CleanLensEngine({ root: document.body }).scan().countsByType.obstruction).toBe(0);
  });
});
