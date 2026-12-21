import {
  Activity,
  BookOpen,
  Brain,
  CheckCircle2,
  FlaskConical,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import type { DetectedPattern } from '@cleanlens/core';
import {
  CATEGORY_BADGE_CLASSES,
  CONFIDENCE_LABELS,
  SEVERITY_META,
} from '../utils/labels';

interface ScientificCardProps {
  pattern: DetectedPattern;
  patternIndex: number;
  onToggleNeutralize: (patternId: string, shouldNeutralize: boolean) => void;
  onLocateElement?: (patternId: string) => void;
  onClose?: () => void;
}

function formatTelemetryValue(value: string | number | boolean, unit?: string): string {
  if (typeof value === 'boolean') {
    return value ? 'Так' : 'Ні';
  }
  const str = String(value);
  return unit ? `${str} ${unit}` : str;
}

export function ScientificCard({
  pattern,
  patternIndex,
  onToggleNeutralize,
  onLocateElement,
  onClose,
}: ScientificCardProps) {
  const severity = SEVERITY_META[pattern.severity];
  const categoryClass = CATEGORY_BADGE_CLASSES[pattern.scientific.brignullCategory];
  const confidencePct = Math.round(pattern.confidence * 100);

  return (
    <article
      data-cleanlens-ignore="true"
      aria-label={`Наукова картка: ${pattern.scientific.titleUk}`}
      className="rounded-xl border border-indigo-200 bg-white shadow-sm"
    >
      {/* Top header */}
      <div className="flex items-start justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3 rounded-t-xl">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className="cleanlens-tabular inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-bold text-white"
              style={{
                backgroundColor: pattern.neutralized ? '#059669' : severity.badgeHex,
              }}
            >
              {patternIndex}
            </span>
            <span
              className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${categoryClass}`}
            >
              {pattern.scientific.brignullCategory}
            </span>
            <span
              className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${severity.badgeClass}`}
            >
              Важливість: {severity.labelUk}
            </span>
            {pattern.confirmedByObserver && (
              <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-800">
                <Activity className="h-3 w-3" aria-hidden="true" />
                Observer
              </span>
            )}
          </div>
          <h3 className="mt-1.5 text-base font-bold text-slate-900">
            {pattern.scientific.titleUk}
          </h3>
          <p className="text-xs font-medium text-slate-600">
            Harry Brignull · Deceptive Design:{' '}
            <span className="font-semibold text-slate-900">{pattern.scientific.brignullName}</span>
          </p>
        </div>

        {onClose && (
          <button
            type="button"
            data-cleanlens-ignore="true"
            onClick={onClose}
            aria-label="Закрити наукову картку"
            className="rounded-lg p-1 text-slate-500 transition hover:bg-slate-200 hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="space-y-3.5 p-4 text-sm">
        {/* Summary */}
        <div>
          <p className="leading-relaxed text-slate-800">{pattern.summaryUk}</p>
          {pattern.scientific.shortDescriptionUk && (
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              {pattern.scientific.shortDescriptionUk}
            </p>
          )}
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
            <span className="cleanlens-tabular font-medium text-slate-700">
              Впевненість: {confidencePct}% ({CONFIDENCE_LABELS[pattern.confidenceLevel]})
            </span>
            <span className="font-mono text-[11px] text-slate-500 truncate max-w-full">
              &lt;{pattern.elementTag.toLowerCase()}&gt; {pattern.selector}
            </span>
          </div>
        </div>

        {/* Kahneman (2011) dual-process block */}
        <div className="rounded-lg border border-violet-200 bg-violet-50/70 p-3">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-violet-900">
            <Brain className="h-4 w-4 shrink-0 text-violet-700" aria-hidden="true" />
            Daniel Kahneman (2011) · Система 1 vs Система 2
          </div>
          {pattern.scientific.cognitiveBiasName && (
            <p className="mt-1.5 text-xs font-semibold text-violet-950">
              Когнітивне упередження: {pattern.scientific.cognitiveBiasName}
            </p>
          )}
          <p className="mt-1.5 text-xs leading-relaxed text-slate-800">
            <strong className="text-rose-800">Система 1 (тригер):</strong>{' '}
            {pattern.scientific.system1TriggerUk || 'Автоматична емоційна реакція користувача.'}
          </p>
          <p className="mt-1.5 rounded-md border border-emerald-200 bg-white px-2.5 py-2 text-xs leading-relaxed text-slate-900">
            <strong className="inline-flex items-center gap-1 text-emerald-800">
              <Sparkles className="h-3 w-3 shrink-0" aria-hidden="true" />
              Система 2 (питання-охолоджувач):
            </strong>{' '}
            «{pattern.scientific.system2PromptUk || 'Чи справді цей вибір вигідний саме мені?'}»
          </p>
        </div>

        {/* Mathur et al. (2019) empirical fact */}
        <div className="rounded-lg border border-sky-200 bg-sky-50/70 p-3">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-sky-900">
            <BookOpen className="h-4 w-4 shrink-0 text-sky-700" aria-hidden="true" />
            Mathur et al. (2019, Princeton) · 11K сайтів
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-800">
            {pattern.scientific.mathurFactUk ||
              'Описано в дослідженні ~11K торгових сайтів (1 818 випадків на 1 254 сайтах / ~11,1%).'}
          </p>
          <p className="mt-1 text-[11px] text-slate-600">{pattern.scientific.mathurCitation}</p>
        </div>

        {/* Raw telemetry metrics */}
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
          <div className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-700">
            <FlaskConical className="h-3.5 w-3.5 shrink-0 text-slate-600" aria-hidden="true" />
            Сира DOM/CSS телеметрія ({pattern.telemetry.length})
          </div>
          {pattern.telemetry.length > 0 ? (
            <dl className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {pattern.telemetry.map((metric) => {
                const metricColor =
                  metric.severityHint === 'high'
                    ? 'text-rose-800 bg-rose-50 border-rose-200'
                    : metric.severityHint === 'medium'
                    ? 'text-amber-900 bg-amber-50 border-amber-200'
                    : 'text-slate-900 bg-white border-slate-200';
                return (
                  <div
                    key={metric.key}
                    className={`rounded-md border px-2.5 py-1.5 ${metricColor}`}
                  >
                    <dt className="text-[11px] font-medium opacity-80">{metric.labelUk}</dt>
                    <dd className="cleanlens-tabular mt-0.5 text-xs font-bold break-words">
                      {formatTelemetryValue(metric.value, metric.unit)}
                    </dd>
                  </div>
                );
              })}
            </dl>
          ) : (
            <p className="text-xs text-slate-600">Телеметричні метрики не передано.</p>
          )}
        </div>

        {/* Action controls */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            data-cleanlens-ignore="true"
            disabled={!pattern.neutralizable}
            aria-pressed={pattern.neutralized}
            onClick={() => onToggleNeutralize(pattern.id, !pattern.neutralized)}
            className={`inline-flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 ${
              pattern.neutralized
                ? 'border border-slate-300 bg-white text-slate-900 hover:bg-slate-100 focus-visible:ring-slate-500'
                : 'bg-emerald-700 text-white hover:bg-emerald-800 focus-visible:ring-emerald-600'
            } disabled:cursor-not-allowed disabled:opacity-50`}
          >
            {pattern.neutralized ? (
              <>
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Повернути оригінал
              </>
            ) : (
              <>
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Нейтралізувати
              </>
            )}
          </button>

          {onLocateElement && (
            <button
              type="button"
              data-cleanlens-ignore="true"
              onClick={() => onLocateElement(pattern.id)}
              className="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-800 transition hover:bg-indigo-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              Показати в DOM
            </button>
          )}
        </div>

        {pattern.neutralized && (
          <p className="flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-900">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
            Патерн знешкоджено оборотно. Ви можете повернути оригінал у будь-який момент.
          </p>
        )}
      </div>
    </article>
  );
}
