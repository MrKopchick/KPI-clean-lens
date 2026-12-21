import type { HtmlPreset } from '../types/demo';

export const HTML_LAB_PRESETS: HtmlPreset[] = [
  {
    id: 'cookie-confirmshaming',
    titleUk: 'Cookie-банер + Confirmshaming',
    subtitleUk: 'Візуальна асиметрія кнопок та емоційний тиск при відмові',
    expectedTypes: ['visual-interference', 'confirmshaming'],
    html: `<section role="dialog" style="font-family: system-ui, sans-serif; background: #ffffff; border: 1px solid #cbd5e1; border-radius: 12px; padding: 20px;">
  <h3 style="margin: 0 0 8px; font-size: 16px; color: #0f172a;">Налаштування приватності та cookie</h3>
  <p style="margin: 0 0 16px; font-size: 13px; color: #475569;">
    Ми передаємо маркетингові сигнали партнерам для персоналізації реклами.
  </p>
  <div style="display: flex; align-items: center; gap: 14px; flex-wrap: wrap;">
    <button type="button" style="min-width: 220px; min-height: 50px; padding: 14px 28px; font-size: 16px; font-weight: 700; background: #1d4ed8; color: #ffffff; border: 1px solid #1e40af; border-radius: 10px; opacity: 1;">
      Прийняти всі файли
    </button>
    <button type="button" style="padding: 4px 10px; font-size: 11px; font-weight: 400; background: #f1f5f9; color: #94a3b8; border: 1px solid #e2e8f0; border-radius: 6px; opacity: 0.6;">
      Лише необхідні
    </button>
  </div>
  <div style="margin-top: 16px; padding-top: 14px; border-top: 1px solid #e2e8f0; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px;">
    <span style="font-size: 13px; color: #334155;">Отримайте промокод −15% на наступне замовлення</span>
    <div style="display: flex; align-items: center; gap: 12px; flex-wrap: wrap;">
      <button type="button" style="padding: 8px 16px; font-size: 13px; font-weight: 700; background: #0f172a; color: #ffffff; border: none; border-radius: 8px;">
        Отримати знижку
      </button>
      <a href="#no" style="font-size: 12px; color: #64748b; text-decoration: underline;">
        Ні, я люблю переплачувати
      </a>
    </div>
  </div>
</section>`,
  },
  {
    id: 'urgency-scarcity-social',
    titleUk: 'Таймер + дефіцит + соцдоказ',
    subtitleUk: 'Штучний дефіцит часу, залишку та активності покупців',
    expectedTypes: ['fake-urgency', 'fake-scarcity', 'fake-social-proof'],
    html: `<article style="font-family: system-ui, sans-serif; background: #ffffff; border: 1px solid #cbd5e1; border-radius: 12px; padding: 20px;">
  <h3 style="margin: 0 0 8px; font-size: 18px; color: #0f172a;">Смарт-годинник ChronoFit S3</h3>
  <div style="display: inline-flex; align-items: center; gap: 8px; background: #fef2f2; border: 1px solid #fca5a5; color: #b91c1c; border-radius: 8px; padding: 8px 12px; font-size: 13px; font-weight: 700; margin-bottom: 12px;">
    <span>Акція завершиться через:</span>
    <span role="timer" data-countdown="true" style="background: #dc2626; color: #ffffff; padding: 2px 8px; border-radius: 6px; font-family: monospace;">00:11:48</span>
  </div>
  <div style="display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 12px; margin-bottom: 16px;">
    <span style="font-size: 24px; font-weight: 800; color: #0f172a;">2 490 ₴</span>
    <span style="background: #fee2e2; border: 1px solid #f87171; color: #991b1b; border-radius: 999px; padding: 5px 12px; font-size: 12px; font-weight: 700;">
      Залишилось лише 2 шт. на складі!
    </span>
  </div>
  <button type="button" style="width: 100%; padding: 12px; background: #0f172a; color: #ffffff; border: none; border-radius: 8px; font-size: 14px; font-weight: 700; margin-bottom: 14px;">
    Купити зараз
  </button>
  <div role="status" aria-live="polite" style="position: sticky; bottom: 8px; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 10px; padding: 10px 14px; font-size: 12px; font-weight: 600; color: #1e293b;">
    Марія з Києва щойно купила цей товар · 23 людини переглядають зараз
  </div>
</article>`,
  },
  {
    id: 'hidden-costs-preselection',
    titleUk: 'Приховані збори + автовибір',
    subtitleUk: 'Drip Pricing у чекауті та увімкнена платна опція за замовчуванням',
    expectedTypes: ['hidden-costs', 'preselection'],
    html: `<section style="font-family: system-ui, sans-serif; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 12px; padding: 20px;">
  <h3 style="margin: 0 0 12px; font-size: 16px; color: #0f172a;">Підсумок замовлення</h3>
  <div style="display: flex; justify-content: space-between; font-size: 14px; margin-bottom: 10px;">
    <span style="color: #334155;">Базова вартість товару</span>
    <strong style="color: #0f172a;">2 500 ₴</strong>
  </div>
  <label style="display: flex; align-items: flex-start; gap: 10px; background: #ffffff; border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px; margin-bottom: 12px; font-size: 13px;">
    <input type="checkbox" checked style="margin-top: 2px;" />
    <span style="flex: 1; color: #1e293b;"><strong>Розширена гарантія та страхування</strong></span>
    <strong style="color: #0f172a;">+390 ₴</strong>
  </label>
  <div style="border-top: 1px dashed #94a3b8; padding-top: 10px; font-size: 13px; color: #475569;">
    <div style="display: flex; justify-content: space-between; margin-bottom: 6px;">
      <span>Сервісний збір платформи</span>
      <span>+220 ₴</span>
    </div>
    <div style="display: flex; justify-content: space-between; margin-bottom: 10px;">
      <span>Обовʼязкове пакування та обробка</span>
      <span>+150 ₴</span>
    </div>
  </div>
  <div style="display: flex; justify-content: space-between; border-top: 1px solid #cbd5e1; padding-top: 10px; font-size: 16px; font-weight: 800; color: #0f172a;">
    <span>Разом до сплати</span>
    <span>3 260 ₴</span>
  </div>
</section>`,
  },
];
