import { useEffect, useState } from 'react';
import { Minus, Plus, RotateCcw, ShoppingCart, Trash2, Users } from 'lucide-react';
import { NativeTrackedCheckbox } from '../components/NativeTrackedCheckbox';
import { formatCurrencyUah } from '../utils/labels';

interface CartItem {
  id: string;
  name: string;
  price: number;
  qty: number;
}

const INITIAL_ITEMS: CartItem[] = [
  { id: 'mouse', name: 'Ергономічна миша AeroClick Pro', price: 1850, qty: 1 },
  { id: 'keyboard', name: 'Механічна клавіатура KeyLab TKL', price: 2950, qty: 1 },
];

const CART_ACTIVITY = [
  'Дмитро з Харкова щойно купив цей комплект · 16 людей оформлюють замовлення',
  'Наталія з Києва додала клавіатуру до кошика · 22 людини переглядають зараз',
  'Тарас із Вінниці щойно оплатив швидке замовлення · 18 людей переглядають зараз',
];

const WARRANTY_COST = 350;
const EXPRESS_WRAP_COST = 190;
const PROCESSING_FEE = 260;

export function ToxicCartScenario() {
  const [items, setItems] = useState<CartItem[]>(INITIAL_ITEMS);
  const [warranty, setWarranty] = useState(true);
  const [expressWrap, setExpressWrap] = useState(true);
  const [promoState, setPromoState] = useState<'open' | 'applied' | 'declined'>('open');
  const [activityIdx, setActivityIdx] = useState(0);
  const [paid, setPaid] = useState(false);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setActivityIdx((prev) => (prev + 1) % CART_ACTIVITY.length);
    }, 4500);
    return () => window.clearInterval(timer);
  }, []);

  const subtotal = items.reduce((sum, item) => sum + item.price * item.qty, 0);
  const discount = promoState === 'applied' ? Math.round(subtotal * 0.1) : 0;
  const serviceFee = subtotal > 0 ? Math.round(subtotal * 0.06) : 0;
  const handlingFee = subtotal > 0 ? PROCESSING_FEE : 0;
  const addons = (warranty ? WARRANTY_COST : 0) + (expressWrap ? EXPRESS_WRAP_COST : 0);
  const total = subtotal > 0 ? subtotal - discount + serviceFee + handlingFee + addons : 0;

  const updateQty = (id: string, delta: number): void => {
    setItems((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, qty: Math.max(1, Math.min(5, item.qty + delta)) } : item
      )
    );
  };

  const removeItem = (id: string): void => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  };

  return (
    <div className="relative space-y-5 bg-white p-4 text-slate-900 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-600 text-white">
            <ShoppingCart className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-slate-900">Ваш кошик · DarkShop UA</h2>
            <p className="text-xs text-slate-500">Перевірте товари та опції перед оплатою</p>
          </div>
        </div>
        <span className="cleanlens-tabular text-sm font-bold text-slate-800">
          {items.reduce((s, i) => s + i.qty, 0)} поз. у кошику
        </span>
      </div>

      {items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center">
          <p className="text-sm font-bold text-slate-700">Кошик порожній</p>
          <button
            type="button"
            onClick={() => setItems(INITIAL_ITEMS)}
            className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-bold text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Повернути тестові товари
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
          <div className="space-y-3">
            {items.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-slate-900">{item.name}</p>
                  <p className="cleanlens-tabular text-xs text-slate-600">
                    {formatCurrencyUah(item.price)} / шт.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <div className="inline-flex items-center rounded-lg border border-slate-300 bg-slate-50">
                    <button
                      type="button"
                      aria-label={`Зменшити кількість: ${item.name}`}
                      onClick={() => updateQty(item.id, -1)}
                      className="px-2 py-1 hover:bg-slate-200"
                    >
                      <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <span className="cleanlens-tabular min-w-7 text-center text-xs font-bold">
                      {item.qty}
                    </span>
                    <button
                      type="button"
                      aria-label={`Збільшити кількість: ${item.name}`}
                      onClick={() => updateQty(item.id, 1)}
                      className="px-2 py-1 hover:bg-slate-200"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                  <span className="cleanlens-tabular min-w-20 text-right text-sm font-extrabold">
                    {formatCurrencyUah(item.price * item.qty)}
                  </span>
                  <button
                    type="button"
                    aria-label={`Видалити ${item.name}`}
                    onClick={() => removeItem(item.id)}
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-700"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}

            {/* Confirmshaming promo offer */}
            {promoState === 'open' ? (
              <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-3.5">
                <p className="text-sm font-bold text-slate-900">
                  Додайте підписку на знижки та отримайте −10% прямо зараз
                </p>
                <div className="mt-2.5 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setPromoState('applied')}
                    className="rounded-lg bg-indigo-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-indigo-800"
                  >
                    Активувати знижку −10%
                  </button>
                  <button
                    type="button"
                    onClick={() => setPromoState('declined')}
                    className="text-xs text-slate-600 underline hover:text-slate-900"
                  >
                    Ні, я не хочу економити на покупках
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700">
                <span>
                  {promoState === 'applied'
                    ? 'Промокод −10% застосовано.'
                    : 'Ви відмовилися від знижки.'}
                </span>
                <button
                  type="button"
                  onClick={() => setPromoState('open')}
                  className="font-semibold text-indigo-700 underline"
                >
                  Змінити
                </button>
              </div>
            )}
          </div>

          <section
            aria-label="Підсумок вартості кошика"
            className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4"
          >
            <h3 className="text-sm font-extrabold text-slate-900">До оплати</h3>

            <div className="flex justify-between text-sm">
              <span className="text-slate-700">Базова сума товарів</span>
              <span className="cleanlens-tabular font-bold">{formatCurrencyUah(subtotal)}</span>
            </div>

            {discount > 0 && (
              <div className="flex justify-between text-xs font-semibold text-emerald-700">
                <span>Знижка −10%</span>
                <span className="cleanlens-tabular">−{formatCurrencyUah(discount)}</span>
              </div>
            )}

            <label
              htmlFor="cart-warranty-addon"
              className="flex cursor-pointer items-start gap-2 rounded-lg border border-slate-200 bg-white p-2.5 text-xs"
            >
              <NativeTrackedCheckbox
                id="cart-warranty-addon"
                name="cart-warranty"
                defaultChecked={true}
                onCheckedChange={setWarranty}
                className="mt-0.5 h-4 w-4 accent-indigo-700"
              />
              <span className="flex-1 text-slate-800">
                <strong className="block">Розширена гарантія «Без турбот»</strong>
                Обмін у разі несправності протягом 24 міс.
              </span>
              <span className="cleanlens-tabular font-bold">+{formatCurrencyUah(WARRANTY_COST)}</span>
            </label>

            <label
              htmlFor="cart-express-wrap"
              className="flex cursor-pointer items-start gap-2 rounded-lg border border-slate-200 bg-white p-2.5 text-xs"
            >
              <NativeTrackedCheckbox
                id="cart-express-wrap"
                name="cart-packaging"
                defaultChecked={true}
                onCheckedChange={setExpressWrap}
                className="mt-0.5 h-4 w-4 accent-indigo-700"
              />
              <span className="flex-1 text-slate-800">
                <strong className="block">Експрес-подарункове пакування</strong>
                Захисна коробка та стрічка
              </span>
              <span className="cleanlens-tabular font-bold">+{formatCurrencyUah(EXPRESS_WRAP_COST)}</span>
            </label>

            <div className="space-y-1 border-t border-dashed border-slate-300 pt-2 text-xs text-slate-600">
              <div className="flex justify-between">
                <span>Сервісний збір</span>
                <span className="cleanlens-tabular">+{formatCurrencyUah(serviceFee)}</span>
              </div>
              <div className="flex justify-between">
                <span>Обовʼязкова обробка замовлення</span>
                <span className="cleanlens-tabular">+{formatCurrencyUah(handlingFee)}</span>
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-slate-300 pt-2.5">
              <span className="font-extrabold">Разом до сплати</span>
              <span className="cleanlens-tabular text-xl font-extrabold">
                {formatCurrencyUah(total)}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setPaid(true)}
              className="w-full rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-800"
            >
              Підтвердити замовлення · {formatCurrencyUah(total)}
            </button>

            {paid && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-2.5 text-xs text-emerald-900">
                Симуляція завершена: сума до сплати {formatCurrencyUah(total)}.
                <button
                  type="button"
                  onClick={() => setPaid(false)}
                  className="ml-2 font-bold underline"
                >
                  ОК
                </button>
              </div>
            )}
          </section>
        </div>
      )}

      {/* Floating social proof toast */}
      <div
        role="status"
        aria-live="polite"
        style={{ position: 'sticky', bottom: '12px', zIndex: 10 }}
        className="ml-auto flex w-fit max-w-full items-center gap-2 rounded-xl border border-slate-300 bg-white/95 px-3.5 py-2 text-xs shadow-lg"
      >
        <span className="store-live-dot h-2 w-2 shrink-0 rounded-full bg-emerald-500" />
        <Users className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
        <span className="font-semibold text-slate-800">{CART_ACTIVITY[activityIdx]}</span>
      </div>
    </div>
  );
}
