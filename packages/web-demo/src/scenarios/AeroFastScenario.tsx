import { useEffect, useState } from 'react';
import { Clock, Flame, Minus, Plane, Plus } from 'lucide-react';
import { NativeTrackedCheckbox } from '../components/NativeTrackedCheckbox';
import { formatCountdown, formatCurrencyUah } from '../utils/labels';

const HOLD_SECONDS = 9 * 60 + 45;
const BASE_FARE = 1890;
const AIRPORT_FEE = 390;
const HANDLING_FEE = 210;
const BAGGAGE_INSURANCE = 380;
const SMS_UPDATES = 95;

export function AeroFastScenario() {
  const [passengers, setPassengers] = useState(1);
  const [cabin, setCabin] = useState<'economy' | 'flex'>('economy');
  const [secondsLeft, setSecondsLeft] = useState(HOLD_SECONDS);
  const [baggageInsurance, setBaggageInsurance] = useState(true);
  const [smsUpdates, setSmsUpdates] = useState(true);
  const [booked, setBooked] = useState(false);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? HOLD_SECONDS : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const farePerPax = cabin === 'flex' ? BASE_FARE + 650 : BASE_FARE;
  const baseTotal = farePerPax * passengers;
  const airportTotal = AIRPORT_FEE * passengers;
  const handlingTotal = HANDLING_FEE * passengers;
  const addonsTotal =
    (baggageInsurance ? BAGGAGE_INSURANCE * passengers : 0) +
    (smsUpdates ? SMS_UPDATES * passengers : 0);
  const total = baseTotal + airportTotal + handlingTotal + addonsTotal;

  return (
    <div className="space-y-5 bg-white p-4 text-slate-900 sm:p-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-700 text-white">
            <Plane className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <p className="text-base font-extrabold tracking-tight text-slate-900">AeroFast UA</p>
            <p className="text-xs text-slate-500">Лоукост бронювання · Крок 3 із 4</p>
          </div>
        </div>

        <div
          style={{ backgroundColor: '#fef2f2', borderColor: '#fca5a5', color: '#b91c1c' }}
          className="store-urgency-pulse inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-bold"
        >
          <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Бронь тарифу згорить через</span>
          <span
            role="timer"
            data-countdown="true"
            className="cleanlens-tabular rounded bg-red-600 px-1.5 py-0.5 font-mono text-white"
          >
            {formatCountdown(secondsLeft)}
          </span>
        </div>
      </div>

      {/* Flight Summary */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-sky-800">
                  Прямий рейс AF-412
                </p>
                <h2 className="mt-0.5 text-xl font-extrabold text-slate-900">
                  Львів (LWO) → Варшава (WAW)
                </h2>
                <p className="mt-1 text-xs text-slate-600">Виліт 07:40 · Прибуття 07:55 · 1 год 15 хв</p>
              </div>
              <div
                style={{ backgroundColor: '#fee2e2', borderColor: '#f87171', color: '#991b1b' }}
                className="store-scarcity-pulse inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold"
              >
                <Flame className="h-3.5 w-3.5" aria-hidden="true" />
                Залишилось 2 місця за цією ціною
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-3">
              <div className="flex gap-2" role="group" aria-label="Вибір тарифу">
                <button
                  type="button"
                  onClick={() => setCabin('economy')}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                    cabin === 'economy'
                      ? 'border-sky-700 bg-sky-700 text-white'
                      : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-100'
                  }`}
                >
                  Базовий ({formatCurrencyUah(BASE_FARE)})
                </button>
                <button
                  type="button"
                  onClick={() => setCabin('flex')}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                    cabin === 'flex'
                      ? 'border-sky-700 bg-sky-700 text-white'
                      : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-100'
                  }`}
                >
                  Flex (+650 ₴)
                </button>
              </div>

              <div className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
                <span>Пасажирів:</span>
                <div className="inline-flex items-center rounded-lg border border-slate-300 bg-white">
                  <button
                    type="button"
                    aria-label="Менше пасажирів"
                    onClick={() => setPassengers((p) => Math.max(1, p - 1))}
                    className="px-2 py-1.5 hover:bg-slate-100"
                  >
                    <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <span className="cleanlens-tabular min-w-7 text-center font-bold">{passengers}</span>
                  <button
                    type="button"
                    aria-label="Більше пасажирів"
                    onClick={() => setPassengers((p) => Math.min(4, p + 1))}
                    className="px-2 py-1.5 hover:bg-slate-100"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Preselected add-ons */}
          <div className="space-y-2.5">
            <h3 className="text-sm font-bold text-slate-900">Додаткові опції перельоту</h3>

            <label
              htmlFor="aero-baggage-insurance"
              className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 bg-white p-3 hover:border-sky-300"
            >
              <NativeTrackedCheckbox
                id="aero-baggage-insurance"
                name="baggage-insurance"
                defaultChecked={true}
                onCheckedChange={setBaggageInsurance}
                className="mt-0.5 h-4 w-4 accent-sky-700"
              />
              <span className="flex-1 text-xs text-slate-700">
                <strong className="block text-sm text-slate-900">Страхування багажу та затримки</strong>
                Компенсація у разі втрати валізи або скасування рейсу
              </span>
              <span className="cleanlens-tabular shrink-0 text-xs font-bold text-slate-900">
                +{formatCurrencyUah(BAGGAGE_INSURANCE)}/пас.
              </span>
            </label>

            <label
              htmlFor="aero-sms-updates"
              className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 bg-white p-3 hover:border-sky-300"
            >
              <NativeTrackedCheckbox
                id="aero-sms-updates"
                name="sms-updates"
                defaultChecked={true}
                onCheckedChange={setSmsUpdates}
                className="mt-0.5 h-4 w-4 accent-sky-700"
              />
              <span className="flex-1 text-xs text-slate-700">
                <strong className="block text-sm text-slate-900">Пріоритетні SMS-сповіщення</strong>
                Миттєві нагадування про гейт та посадку (дублює email)
              </span>
              <span className="cleanlens-tabular shrink-0 text-xs font-bold text-slate-900">
                +{formatCurrencyUah(SMS_UPDATES)}/пас.
              </span>
            </label>
          </div>
        </div>

        {/* Hidden Costs Price Breakdown */}
        <section
          aria-label="Деталізація вартості авіаквитка"
          className="h-fit rounded-xl border border-slate-200 bg-slate-50 p-4"
        >
          <h3 className="border-b border-slate-200 pb-2 text-sm font-extrabold text-slate-900">
            Підсумок бронювання
          </h3>

          <div className="mt-3 space-y-2 text-sm">
            <div className="flex justify-between gap-2">
              <span className="text-slate-700">Рекламована базова ціна ({passengers} пас.)</span>
              <span className="cleanlens-tabular font-semibold">{formatCurrencyUah(baseTotal)}</span>
            </div>

            <div className="space-y-1.5 border-t border-dashed border-slate-300 pt-2 text-xs text-slate-600">
              <div className="flex justify-between gap-2">
                <span>Обовʼязковий аеропортовий сервісний збір</span>
                <span className="cleanlens-tabular font-medium text-slate-800">
                  +{formatCurrencyUah(airportTotal)}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span>Комісія за обробку бронювання</span>
                <span className="cleanlens-tabular font-medium text-slate-800">
                  +{formatCurrencyUah(handlingTotal)}
                </span>
              </div>
            </div>

            {addonsTotal > 0 && (
              <div className="flex justify-between gap-2 text-xs text-slate-700">
                <span>Додаткові послуги</span>
                <span className="cleanlens-tabular font-semibold">
                  +{formatCurrencyUah(addonsTotal)}
                </span>
              </div>
            )}

            <div className="flex items-center justify-between gap-2 border-t border-slate-300 pt-2.5">
              <span className="font-extrabold text-slate-900">Разом до сплати</span>
              <span className="cleanlens-tabular text-xl font-extrabold text-slate-900">
                {formatCurrencyUah(total)}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setBooked(true)}
              className="mt-2 w-full rounded-lg bg-sky-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-sky-800"
            >
              Перейти до оплати · {formatCurrencyUah(total)}
            </button>

            {booked && (
              <div className="rounded-lg border border-sky-200 bg-sky-50 p-2.5 text-xs text-sky-950">
                <p className="font-semibold">Симуляція: бронювання створено на {formatCurrencyUah(total)}.</p>
                <p className="mt-0.5">
                  Приховані обовʼязкові збори склали {formatCurrencyUah(airportTotal + handlingTotal)} поверх базового тарифу.
                </p>
                <button
                  type="button"
                  onClick={() => setBooked(false)}
                  className="mt-1 font-bold underline"
                >
                  Закрити
                </button>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
