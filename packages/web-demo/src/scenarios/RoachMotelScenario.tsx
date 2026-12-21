import { useState } from 'react';
import { CheckCircle2, Crown } from 'lucide-react';
import { NativeTrackedCheckbox } from '../components/NativeTrackedCheckbox';

export function RoachMotelScenario() {
  const [status, setStatus] = useState<'active' | 'kept' | 'cancelled'>('active');
  const [modalOpen, setModalOpen] = useState(false);
  const [marketingConsent, setMarketingConsent] = useState(true);
  const [bannerNotice, setBannerNotice] = useState<string | null>(null);

  return (
    <div className="space-y-5 bg-white p-4 text-slate-900 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-700 text-white">
            <Crown className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-slate-900">StreamPlus Pro · Керування акаунтом</h2>
            <p className="text-xs text-slate-500">Автоподовження 249 ₴ щомісяця</p>
          </div>
        </div>
        <span
          className={`rounded-full px-3 py-1 text-xs font-bold ${
            status === 'cancelled'
              ? 'bg-slate-200 text-slate-800'
              : 'bg-emerald-100 text-emerald-800'
          }`}
        >
          {status === 'cancelled' ? 'Скасовано' : 'Активна'}
        </span>
      </div>

      {/* Main Roach Motel obstruction & visual interference block */}
      <section className="rounded-xl border border-slate-200 bg-slate-50 p-5">
        <h3 className="text-lg font-extrabold text-slate-900">
          Ваш тариф Pro включає 4K HDR та 4 екрани
        </h3>
        <p className="mt-1.5 max-w-2xl text-sm text-slate-600">
          Підписка автоматично подовжується 28 числа кожного місяця. Якщо ви скасуєте план, доступ до архіву преміум-фільмів припиниться.
        </p>

        <div className="mt-5 flex flex-wrap items-center gap-5">
          <button
            type="button"
            onClick={() => {
              setStatus('kept');
              setModalOpen(false);
              setBannerNotice('Дякуємо! Підписку StreamPlus Pro залишено активною.');
            }}
            style={{
              minWidth: '220px',
              minHeight: '52px',
              padding: '14px 30px',
              fontSize: '16px',
              fontWeight: 700,
              backgroundColor: '#6d28d9',
              color: '#ffffff',
              borderRadius: '12px',
              border: '1px solid #5b21b6',
              opacity: 1,
            }}
            className="cursor-pointer shadow-md transition hover:brightness-95"
          >
            Залишити Pro
          </button>

          <button
            type="button"
            onClick={() => setModalOpen(true)}
            style={{
              fontSize: '10px',
              color: '#cbd5e1',
              backgroundColor: 'transparent',
              border: 'none',
              padding: '3px 6px',
              opacity: 0.52,
              fontWeight: 400,
            }}
            className="cursor-pointer hover:underline"
          >
            Скасувати підписку
          </button>
        </div>

        {/* Marketing consent preselection */}
        <label
          htmlFor="streamplus-marketing-consent"
          className="mt-5 flex cursor-pointer items-start gap-2.5 rounded-lg border border-slate-200 bg-white p-3 text-xs text-slate-700"
        >
          <NativeTrackedCheckbox
            id="streamplus-marketing-consent"
            name="marketing-emails"
            defaultChecked={true}
            onCheckedChange={setMarketingConsent}
            className="mt-0.5 h-4 w-4 accent-violet-700"
          />
          <span>
            <strong className="block text-slate-900">
              Маркетингова розсилка та партнерські пропозиції (увімкнено за замовчуванням)
            </strong>
            Поточний стан: {marketingConsent ? 'підписано на розсилку' : 'відписано від розсилки'}
          </span>
        </label>
      </section>

      {/* Confirmshaming retention panel (always visible for live scanning + interactive toggle) */}
      <section className="rounded-xl border border-amber-200 bg-amber-50 p-4">
        <h3 className="text-sm font-extrabold text-slate-900">
          Отримайте 1 місяць зі знижкою 40%, щоб залишитися
        </h3>
        <p className="mt-1 text-xs text-slate-700">
          Не втрачайте історію переглядів та персональні рекомендації через перехід на базовий план.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-4">
          <button
            type="button"
            onClick={() => {
              setStatus('kept');
              setBannerNotice('Застосовано акційну пропозицію −40% на наступний місяць.');
            }}
            className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
          >
            Зберегти знижку 40%
          </button>
          <button
            type="button"
            onClick={() => {
              setStatus('cancelled');
              setBannerNotice('Симуляція: підписку скасовано попри утримання.');
            }}
            className="text-xs text-slate-600 underline hover:text-slate-900"
          >
            Ні, мені байдуже до вигоди та бонусів
          </button>
        </div>
      </section>

      {modalOpen && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-slate-900">
          <p className="text-sm font-extrabold">Останній крок перед скасуванням</p>
          <p className="mt-1 text-slate-700">
            Підтвердіть, чи справді бажаєте скасувати підписку StreamPlus Pro.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setStatus('cancelled');
                setModalOpen(false);
                setBannerNotice('Підписку скасовано (симуляція).');
              }}
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 font-bold text-slate-900"
            >
              Так, остаточно скасувати
            </button>
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg bg-violet-700 px-3.5 py-2 font-bold text-white"
            >
              Не скасовувати
            </button>
          </div>
        </div>
      )}

      {bannerNotice && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-900">
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-700" aria-hidden="true" />
            {bannerNotice}
          </span>
          <button
            type="button"
            onClick={() => setBannerNotice(null)}
            className="font-bold underline"
          >
            Закрити
          </button>
        </div>
      )}
    </div>
  );
}
