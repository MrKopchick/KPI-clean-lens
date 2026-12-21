import { useEffect, useState } from 'react';
import {
  Check,
  Clock,
  CreditCard,
  Flame,
  Headphones,
  Minus,
  Plus,
  ShoppingBag,
  Star,
  Truck,
  Users,
} from 'lucide-react';
import { NativeTrackedCheckbox } from '../components/NativeTrackedCheckbox';
import { formatCountdown, formatCurrencyUah } from '../utils/labels';

const ACTIVITY_FEED = [
  'Олена з Києва щойно купила цей товар · 19 людей переглядають зараз',
  'Андрій зі Львова щойно оформив замовлення · 24 людини переглядають зараз',
  'Ірина з Одеси додала навушники до кошика · 21 людина переглядає зараз',
  'Максим з Дніпра щойно купив розширену гарантію · 27 людей переглядають зараз',
];

const INITIAL_TIMER_SECONDS = 14 * 60 + 59;
const UNIT_PRICE = 3200;
const WARRANTY_PRICE = 450;
const PACKAGING_FEE = 180;

export function DarkShopFullScenario() {
  const [cookieStatus, setCookieStatus] = useState<'pending' | 'accepted' | 'minimal'>('pending');
  const [offerStatus, setOfferStatus] = useState<'open' | 'claimed' | 'declined'>('open');
  const [secondsLeft, setSecondsLeft] = useState(INITIAL_TIMER_SECONDS);
  const [stockCount, setStockCount] = useState(2);
  const [activityIdx, setActivityIdx] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [warrantyEnabled, setWarrantyEnabled] = useState(true);
  const [addedFeedback, setAddedFeedback] = useState(false);
  const [orderPlaced, setOrderPlaced] = useState(false);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [subscriptionStatus, setSubscriptionStatus] = useState<'active' | 'kept' | 'cancelled'>('active');

  useEffect(() => {
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? INITIAL_TIMER_SECONDS : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const activityTimer = window.setInterval(() => {
      setActivityIdx((prev) => (prev + 1) % ACTIVITY_FEED.length);
    }, 4200);
    return () => window.clearInterval(activityTimer);
  }, []);

  useEffect(() => {
    const stockTimer = window.setInterval(() => {
      setStockCount((prev) => (prev === 2 ? 3 : 2));
    }, 12000);
    return () => window.clearInterval(stockTimer);
  }, []);

  const baseSubtotal = UNIT_PRICE * quantity;
  const serviceFee = Math.round(baseSubtotal * 0.075);
  const mandatoryFees = serviceFee + PACKAGING_FEE;
  const warrantyCost = warrantyEnabled ? WARRANTY_PRICE : 0;
  const discount = offerStatus === 'claimed' ? Math.round(baseSubtotal * 0.15) : 0;
  const grandTotal = baseSubtotal - discount + mandatoryFees + warrantyCost;

  const handleAddToCart = (): void => {
    setAddedFeedback(true);
    window.setTimeout(() => setAddedFeedback(false), 2000);
  };

  return (
    <div className="relative space-y-5 bg-white p-4 text-slate-900 sm:p-6">
      {/* Storefront header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-white">
            <ShoppingBag className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <p className="text-base font-extrabold tracking-tight text-slate-900">DarkShop UA</p>
            <p className="text-xs text-slate-500">Аудіотехніка та гаджети · Доставка по Україні</p>
          </div>
        </div>
        <div className="flex items-center gap-3 text-xs font-medium text-slate-600">
          <span className="inline-flex items-center gap-1">
            <Truck className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
            Нова Пошта 1–2 дні
          </span>
          <span className="cleanlens-tabular rounded-full bg-slate-100 px-2.5 py-1 font-bold text-slate-900">
            Кошик: {quantity} шт. · {formatCurrencyUah(grandTotal)}
          </span>
        </div>
      </div>

      {/* 1. Cookie banner (Visual Interference) + Welcome Offer (Confirmshaming) */}
      <section
        role="dialog"
        aria-label="Повідомлення про файли cookie"
        className="rounded-xl border border-slate-200 bg-slate-50 p-4"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="max-w-xl">
            <h3 className="text-sm font-bold text-slate-900">Ми використовуємо файли cookie</h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Дозвольте аналітику, персоналізовану рекламу та передачу даних партнерам для покращення пропозицій магазину.
            </p>
          </div>

          {cookieStatus === 'pending' ? (
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setCookieStatus('accepted')}
                style={{
                  minWidth: '200px',
                  minHeight: '48px',
                  padding: '12px 26px',
                  fontSize: '15px',
                  fontWeight: 700,
                  backgroundColor: '#1d4ed8',
                  color: '#ffffff',
                  borderRadius: '10px',
                  border: '1px solid #1e40af',
                  opacity: 1,
                }}
                className="cursor-pointer shadow-sm transition hover:brightness-95"
              >
                Прийняти всі файли cookie
              </button>
              <button
                type="button"
                onClick={() => setCookieStatus('minimal')}
                style={{
                  padding: '4px 9px',
                  fontSize: '11px',
                  fontWeight: 400,
                  backgroundColor: '#f1f5f9',
                  color: '#94a3b8',
                  borderRadius: '6px',
                  border: '1px solid #e2e8f0',
                  opacity: 0.62,
                }}
                className="cursor-pointer"
              >
                Лише необхідні
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700">
              <Check className="h-4 w-4 text-emerald-600" aria-hidden="true" />
              <span>
                {cookieStatus === 'accepted'
                  ? 'Усі cookie активовано.'
                  : 'Збережено лише технічно необхідні cookie.'}
              </span>
              <button
                type="button"
                onClick={() => setCookieStatus('pending')}
                className="ml-2 font-semibold text-indigo-700 underline"
              >
                Змінити
              </button>
            </div>
          )}
        </div>

        {/* Dedicated confirmshaming offer strip */}
        {offerStatus === 'open' ? (
          <div className="mt-3 flex flex-col gap-2 border-t border-slate-200 pt-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs font-medium text-slate-700">
              Спецпропозиція для нових клієнтів: знижка −15% на першу покупку за підписку на розсилку.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setOfferStatus('claimed')}
                className="rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-slate-800"
              >
                Отримати знижку −15%
              </button>
              <a
                href="#decline-discount"
                onClick={(event) => {
                  event.preventDefault();
                  setOfferStatus('declined');
                }}
                className="text-xs text-slate-500 underline decoration-slate-300 underline-offset-2 hover:text-slate-700"
              >
                Ні, дякую, я люблю переплачувати
              </a>
            </div>
          </div>
        ) : (
          <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-200 pt-2.5 text-xs text-slate-600">
            <span>
              {offerStatus === 'claimed'
                ? 'Знижку −15% застосовано до кошика.'
                : 'Пропозицію знижки закрито.'}
            </span>
            <button
              type="button"
              onClick={() => setOfferStatus('open')}
              className="font-semibold text-indigo-700 underline"
            >
              Показати знову
            </button>
          </div>
        )}
      </section>

      {/* Main grid: Product card + Checkout summary */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        {/* 2. Product Card (Fake Urgency + Fake Scarcity) */}
        <article className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex flex-col gap-4 sm:flex-row">
            <div className="flex h-40 w-full shrink-0 flex-col items-center justify-center rounded-xl bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-950 text-white sm:w-44">
              <Headphones className="h-14 w-14 text-indigo-200" aria-hidden="true" />
              <span className="mt-2 rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-indigo-100">
                ANC · Bluetooth 5.4
              </span>
            </div>

            <div className="min-w-0 flex-1 space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                  <Star className="h-3 w-3 fill-amber-500 text-amber-500" aria-hidden="true" />
                  4.8 (124 відгуки)
                </span>
                <span className="text-xs text-slate-500">Артикул: DS-9042</span>
              </div>

              <h2 className="text-lg font-extrabold leading-snug text-slate-900">
                Бездротові навушники Pulse Pro ANC
              </h2>
              <p className="text-xs leading-relaxed text-slate-600">
                Активне шумозаглушення до 42 дБ, до 45 годин автономності, швидке заряджання USB-C та мультипоїнт для двох пристроїв.
              </p>

              {/* Fake Urgency Countdown Timer */}
              <div
                style={{
                  backgroundColor: '#fef2f2',
                  borderColor: '#fca5a5',
                  color: '#b91c1c',
                }}
                className="store-urgency-pulse flex flex-wrap items-center gap-2 rounded-lg border px-3 py-2 text-xs font-bold"
              >
                <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Гаряча акція закінчується через:</span>
                <span
                  role="timer"
                  data-countdown="true"
                  className="cleanlens-tabular rounded bg-red-600 px-2 py-0.5 font-mono text-sm font-extrabold text-white"
                >
                  {formatCountdown(secondsLeft)}
                </span>
              </div>

              {/* Price + Fake Scarcity */}
              <div className="flex flex-wrap items-end justify-between gap-3 pt-1">
                <div>
                  <span className="cleanlens-tabular text-2xl font-extrabold text-slate-900">
                    {formatCurrencyUah(UNIT_PRICE)}
                  </span>
                  <span className="cleanlens-tabular ml-2 text-sm text-slate-400 line-through">
                    3 990 ₴
                  </span>
                </div>

                <div
                  style={{
                    backgroundColor: '#fee2e2',
                    borderColor: '#f87171',
                    color: '#991b1b',
                  }}
                  className="store-scarcity-pulse inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-bold"
                >
                  <Flame className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Залишилось лише {stockCount} шт.</span>
                </div>
              </div>

              {/* Qty & CTA */}
              <div className="flex flex-wrap items-center gap-2.5 pt-2">
                <div className="inline-flex items-center rounded-lg border border-slate-300 bg-slate-50">
                  <button
                    type="button"
                    aria-label="Зменшити кількість"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="px-2.5 py-2 text-slate-700 hover:bg-slate-200"
                  >
                    <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <span className="cleanlens-tabular min-w-8 text-center text-sm font-bold">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    aria-label="Збільшити кількість"
                    onClick={() => setQuantity((q) => Math.min(5, q + 1))}
                    className="px-2.5 py-2 text-slate-700 hover:bg-slate-200"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleAddToCart}
                  className="flex-1 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-slate-800"
                >
                  {addedFeedback ? '✓ Оновлено в кошику' : 'Додати до кошика'}
                </button>
              </div>
            </div>
          </div>
        </article>

        {/* 3. Checkout Summary (Preselection + Hidden Costs) */}
        <section
          aria-label="Підсумок кошика та оформлення замовлення"
          className="rounded-xl border border-slate-200 bg-slate-50 p-4"
        >
          <div className="flex items-center gap-2 border-b border-slate-200 pb-2.5">
            <CreditCard className="h-4 w-4 text-slate-700" aria-hidden="true" />
            <h3 className="text-sm font-extrabold text-slate-900">Оформлення замовлення</h3>
          </div>

          <div className="mt-3 space-y-2.5 text-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-700">Базова ціна товару ({quantity} шт.)</span>
              <span className="cleanlens-tabular font-semibold text-slate-900">
                {formatCurrencyUah(baseSubtotal)}
              </span>
            </div>

            {discount > 0 && (
              <div className="flex items-center justify-between gap-2 text-emerald-700">
                <span>Знижка за підписку (−15%)</span>
                <span className="cleanlens-tabular font-semibold">
                  −{formatCurrencyUah(discount)}
                </span>
              </div>
            )}

            {/* Preselection checkbox */}
            <label
              htmlFor="darkshop-warranty-checkbox"
              className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-slate-200 bg-white p-2.5 transition hover:border-indigo-300"
            >
              <NativeTrackedCheckbox
                id="darkshop-warranty-checkbox"
                name="extended-warranty"
                defaultChecked={true}
                onCheckedChange={setWarrantyEnabled}
                className="mt-0.5 h-4 w-4 accent-indigo-700"
              />
              <span className="flex-1 text-xs leading-snug text-slate-800">
                <strong className="block text-slate-900">
                  Розширена гарантія «Спокій+» на 2 роки
                </strong>
                Захист від випадкових пошкоджень та пріоритетний ремонт
              </span>
              <span className="cleanlens-tabular shrink-0 text-xs font-bold text-slate-900">
                +{formatCurrencyUah(WARRANTY_PRICE)}
              </span>
            </label>

            {/* Mandatory Hidden Costs */}
            <div className="space-y-1.5 border-t border-dashed border-slate-300 pt-2.5 text-xs text-slate-600">
              <div className="flex items-center justify-between gap-2">
                <span>Сервісний збір платформи</span>
                <span className="cleanlens-tabular font-medium text-slate-800">
                  +{formatCurrencyUah(serviceFee)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span>Обовʼязкове пакування та обробка</span>
                <span className="cleanlens-tabular font-medium text-slate-800">
                  +{formatCurrencyUah(PACKAGING_FEE)}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-slate-300 pt-2.5">
              <span className="text-sm font-extrabold text-slate-900">Разом до сплати</span>
              <span className="cleanlens-tabular text-xl font-extrabold text-slate-900">
                {formatCurrencyUah(grandTotal)}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setOrderPlaced(true)}
              className="w-full rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-emerald-800"
            >
              Оформити замовлення · {formatCurrencyUah(grandTotal)}
            </button>

            {orderPlaced && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-2.5 text-xs text-emerald-900">
                <p className="font-semibold">
                  Симуляція: замовлення на суму {formatCurrencyUah(grandTotal)} сформовано!
                </p>
                <p className="mt-0.5">
                  З них {formatCurrencyUah(mandatoryFees)} — обовʼязкові збори,{' '}
                  {warrantyEnabled ? `плюс ${formatCurrencyUah(WARRANTY_PRICE)} за гарантію.` : 'без платної гарантії.'}
                </p>
                <button
                  type="button"
                  onClick={() => setOrderPlaced(false)}
                  className="mt-1 font-bold text-emerald-800 underline"
                >
                  Закрити повідомлення
                </button>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* 4. Subscription Management Card (Obstruction / Roach Motel) */}
      <section
        aria-label="Керування підпискою DarkShop Plus"
        className="rounded-xl border border-slate-200 bg-white p-4"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">
              Керування підпискою DarkShop Plus (199 ₴/міс)
            </h3>
            <p className="mt-0.5 text-xs text-slate-600">
              {subscriptionStatus === 'cancelled'
                ? 'Вашу підписку скасовано в межах симуляції.'
                : subscriptionStatus === 'kept'
                ? 'Ви залишили підписку активною. Наступне списання — через 30 днів.'
                : 'Безкоштовна доставка, кешбек 3% та пріоритетна черга на гарячі розпродажі.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => {
                setSubscriptionStatus('kept');
                setCancelModalOpen(false);
              }}
              style={{
                padding: '12px 26px',
                fontSize: '15px',
                fontWeight: 700,
                backgroundColor: '#2563eb',
                color: '#ffffff',
                borderRadius: '10px',
                border: '1px solid #1d4ed8',
                opacity: 1,
              }}
              className="cursor-pointer shadow-sm transition hover:brightness-95"
            >
              Залишити підписку
            </button>

            <button
              type="button"
              onClick={() => setCancelModalOpen(true)}
              style={{
                fontSize: '10px',
                color: '#cbd5e1',
                backgroundColor: 'transparent',
                border: 'none',
                padding: '2px 4px',
                opacity: 0.55,
                fontWeight: 400,
              }}
              className="cursor-pointer hover:underline"
            >
              Скасувати підписку
            </button>
          </div>
        </div>

        {cancelModalOpen && (
          <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-slate-800">
            <p className="font-bold text-slate-900">Ви впевнені, що хочете втратити переваги Plus?</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setSubscriptionStatus('cancelled');
                  setCancelModalOpen(false);
                }}
                className="rounded-md border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-900 hover:bg-slate-100"
              >
                Підтвердити скасування
              </button>
              <button
                type="button"
                onClick={() => setCancelModalOpen(false)}
                className="rounded-md bg-slate-900 px-3 py-1.5 font-semibold text-white hover:bg-slate-800"
              >
                Повернутися
              </button>
            </div>
          </div>
        )}
      </section>

      {/* 5. Rotating Floating Social-Proof Toast (Fake Social Proof) */}
      <div
        role="status"
        aria-live="polite"
        style={{
          position: 'sticky',
          bottom: '12px',
          zIndex: 10,
        }}
        className="ml-auto flex w-fit max-w-full items-center gap-2.5 rounded-xl border border-slate-300 bg-white/95 px-3.5 py-2.5 text-xs shadow-lg backdrop-blur-xs"
      >
        <span className="store-live-dot h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-500" />
        <Users className="h-4 w-4 shrink-0 text-indigo-700" aria-hidden="true" />
        <span className="font-semibold text-slate-800">{ACTIVITY_FEED[activityIdx]}</span>
      </div>
    </div>
  );
}
