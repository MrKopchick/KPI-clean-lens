import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Eye, Filter, Layers, Search, ShieldCheck } from 'lucide-react';
import type { BrignullCategory, DetectedPattern, ScanResult } from '@cleanlens/core';
import { CATEGORY_BADGE_CLASSES, SEVERITY_META } from '../utils/labels';
import { ScientificCard } from './ScientificCard';

interface InspectorPanelProps {
  scan: ScanResult | null;
  selectedPatternId: string | null;
  onSelectPattern: (patternId: string) => void;
  onClearSelection: () => void;
  onToggleNeutralize: (patternId: string, shouldNeutralize: boolean) => void;
  onLocateElement: (patternId: string) => void;
}

export function InspectorPanel({
  scan,
  selectedPatternId,
  onSelectPattern,
  onClearSelection,
  onToggleNeutralize,
  onLocateElement,
}: InspectorPanelProps) {
  const [categoryFilter, setCategoryFilter] = useState<BrignullCategory | 'all'>('all');

  const patterns = scan?.patterns ?? [];
  const categoriesPresent = useMemo(() => {
    const present = new Set<BrignullCategory>();
    patterns.forEach((p) => present.add(p.scientific.brignullCategory));
    return Array.from(present);
  }, [patterns]);

  // Reset stale category filter automatically when switching scenarios or HTML snippets.
  useEffect(() => {
    if (categoryFilter !== 'all' && !categoriesPresent.includes(categoryFilter)) {
      setCategoryFilter('all');
    }
  }, [categoriesPresent, categoryFilter]);

  const filteredPatterns = useMemo(() => {
    if (categoryFilter === 'all') return patterns;
    return patterns.filter((p) => p.scientific.brignullCategory === categoryFilter);
  }, [categoryFilter, patterns]);

  const selectedIndex = patterns.findIndex((p) => p.id === selectedPatternId);
  const selectedPattern: DetectedPattern | null =
    selectedIndex >= 0 ? patterns[selectedIndex] ?? null : null;

  return (
    <aside
      data-cleanlens-ignore="true"
      aria-label="Інспектор темних патернів"
      className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
    >
      <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-3">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-700">
            <Search className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">Інспектор CleanLens</h2>
            <p className="cleanlens-tabular text-xs text-slate-600">
              {scan
                ? `${scan.totalCount} знайдено · ${scan.durationMs.toFixed(1)} мс`
                : 'Очікування сканування…'}
            </p>
          </div>
        </div>

        {scan && scan.neutralizedCount > 0 && (
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            {scan.neutralizedCount}/{scan.totalCount}
          </span>
        )}
      </div>

      {/* Category filter chips */}
      {categoriesPresent.length > 1 && (
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Фільтр за категорією Brignull">
          <Filter className="mr-0.5 h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
          <button
            type="button"
            data-cleanlens-ignore="true"
            aria-pressed={categoryFilter === 'all'}
            onClick={() => setCategoryFilter('all')}
            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
              categoryFilter === 'all'
                ? 'border-slate-900 bg-slate-900 text-white'
                : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
            }`}
          >
            Усі ({patterns.length})
          </button>
          {categoriesPresent.map((cat) => (
            <button
              key={cat}
              type="button"
              data-cleanlens-ignore="true"
              aria-pressed={categoryFilter === cat}
              onClick={() => setCategoryFilter(cat)}
              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                categoryFilter === cat
                  ? 'border-indigo-700 bg-indigo-700 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {cat} ({scan?.countsByCategory[cat] ?? 0})
            </button>
          ))}
        </div>
      )}

      {/* Selected Scientific Card */}
      {selectedPattern && (
        <ScientificCard
          pattern={selectedPattern}
          patternIndex={selectedIndex + 1}
          onToggleNeutralize={onToggleNeutralize}
          onLocateElement={onLocateElement}
          onClose={onClearSelection}
        />
      )}

      {/* Detected patterns list */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <Layers className="h-3.5 w-3.5" aria-hidden="true" />
            Виявлені сигнали ({filteredPatterns.length})
          </span>
          {!selectedPattern && patterns.length > 0 && (
            <span className="text-[11px] font-normal text-slate-500">
              Натисніть для Наукової картки
            </span>
          )}
        </div>

        {filteredPatterns.length === 0 ? (
          <div
            data-cleanlens-ignore="true"
            className={`rounded-xl border border-dashed p-5 text-center ${
              categoryFilter === 'all'
                ? 'border-emerald-300 bg-emerald-50/70'
                : 'border-slate-300 bg-slate-50'
            }`}
          >
            <ShieldCheck
              className={`mx-auto h-7 w-7 ${
                categoryFilter === 'all' ? 'text-emerald-600' : 'text-slate-400'
              }`}
              aria-hidden="true"
            />
            <p className="mt-2 text-sm font-bold text-slate-900">
              {categoryFilter !== 'all'
                ? `У категорії «${categoryFilter}» сигналів немає`
                : 'Чистий інтерфейс — маніпуляцій не виявлено'}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              {categoryFilter !== 'all'
                ? 'Скиньте активний фільтр, щоб переглянути всі знайдені патерни.'
                : 'Усі 8 евристичних правил @cleanlens/core перевірили DOM — ознак візуального, часового чи цінового тиску не знайдено.'}
            </p>
            {categoryFilter !== 'all' && (
              <button
                type="button"
                data-cleanlens-ignore="true"
                onClick={() => setCategoryFilter('all')}
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-slate-800"
              >
                Скинути фільтр
              </button>
            )}
          </div>
        ) : (
          <ul className="cleanlens-scroll max-h-[420px] space-y-2 overflow-y-auto pr-1">
            {filteredPatterns.map((pattern) => {
              const globalIdx = patterns.findIndex((item) => item.id === pattern.id) + 1;
              const isSelected = pattern.id === selectedPatternId;
              const severity = SEVERITY_META[pattern.severity];
              const categoryClass = CATEGORY_BADGE_CLASSES[pattern.scientific.brignullCategory];

              return (
                <li key={pattern.id} data-cleanlens-ignore="true">
                  <button
                    type="button"
                    data-cleanlens-ignore="true"
                    onClick={() => onSelectPattern(pattern.id)}
                    aria-expanded={isSelected}
                    className={`w-full rounded-xl border p-3 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                      isSelected
                        ? 'border-indigo-400 bg-indigo-50/70 shadow-sm'
                        : pattern.neutralized
                        ? 'border-emerald-200 bg-emerald-50/40 hover:bg-emerald-50/70'
                        : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <span
                        className="cleanlens-tabular mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                        style={{
                          backgroundColor: pattern.neutralized ? '#059669' : severity.badgeHex,
                        }}
                      >
                        {globalIdx}
                      </span>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-1">
                          <span className="truncate text-sm font-bold text-slate-900">
                            {pattern.scientific.titleUk}
                          </span>
                          <span
                            className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                              pattern.neutralized
                                ? 'border-emerald-200 bg-emerald-100 text-emerald-800'
                                : severity.badgeClass
                            }`}
                          >
                            {pattern.neutralized ? 'Знешкоджено' : severity.labelUk}
                          </span>
                        </div>

                        <p className="mt-1 line-clamp-2 text-xs text-slate-600">
                          {pattern.summaryUk}
                        </p>

                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${categoryClass}`}
                          >
                            {pattern.scientific.brignullCategory}
                          </span>
                          <span className="cleanlens-tabular text-[11px] font-medium text-slate-500">
                            {Math.round(pattern.confidence * 100)}%
                          </span>
                          <span className="ml-auto inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-700">
                            <Eye className="h-3 w-3" aria-hidden="true" />
                            Деталі
                          </span>
                        </div>
                      </div>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </aside>
  );
}
