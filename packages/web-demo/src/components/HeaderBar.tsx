import { Chrome, Code2, Download, Gamepad2, ScanSearch, Shield } from 'lucide-react';
import type { AppMode } from '../types/demo';

interface HeaderBarProps {
  mode: AppMode;
  onModeChange: (mode: AppMode) => void;
  onExportJson: () => void;
  onOpenExtensionModal: () => void;
  canExport: boolean;
}

const MODE_TABS: {
  id: AppMode;
  labelUk: string;
  shortLabelUk: string;
  icon: typeof ScanSearch;
}[] = [
  { id: 'auditor', labelUk: 'Живий Аудитор', shortLabelUk: 'Аудитор', icon: ScanSearch },
  { id: 'quest', labelUk: 'Квест: Знайди маніпуляцію', shortLabelUk: 'Квест 30с', icon: Gamepad2 },
  { id: 'lab', labelUk: 'Свій HTML-фрагмент', shortLabelUk: 'Свій HTML', icon: Code2 },
];

export function HeaderBar({
  mode,
  onModeChange,
  onExportJson,
  onOpenExtensionModal,
  canExport,
}: HeaderBarProps) {
  return (
    <header
      data-cleanlens-ignore="true"
      className="sticky top-0 z-30 border-b border-slate-800 bg-slate-950 text-white shadow-md"
    >
      <div className="mx-auto max-w-[1440px] px-4 py-3 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Brand */}
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-inner">
              <Shield className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-extrabold tracking-tight sm:text-lg">
                  CleanLens
                </h1>
                <span className="rounded-full border border-indigo-400/40 bg-indigo-500/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-indigo-200">
                  Прозорий Шар
                </span>
              </div>
              <p className="hidden text-xs text-slate-300 sm:block">
                Активний детектор та оборотний нейтралізатор темних патернів · @cleanlens/core
              </p>
            </div>
          </div>

          {/* Right actions */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-cleanlens-ignore="true"
              onClick={onExportJson}
              disabled={!canExport}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-100 transition hover:border-slate-500 hover:bg-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Експорт JSON</span>
            </button>

            <button
              type="button"
              data-cleanlens-ignore="true"
              onClick={onOpenExtensionModal}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-indigo-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300"
            >
              <Chrome className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Chrome-розширення</span>
              <span className="sm:hidden">MV3</span>
            </button>
          </div>
        </div>

        {/* Mode tabs — 3-col grid on narrow screens (zero clipping/scrollbar), inline row on sm+ */}
        <nav
          data-cleanlens-ignore="true"
          aria-label="Режими роботи CleanLens"
          className="mt-3 grid grid-cols-3 gap-1.5 sm:flex sm:flex-wrap"
        >
          {MODE_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = mode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                data-cleanlens-ignore="true"
                aria-pressed={active}
                onClick={() => onModeChange(tab.id)}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 sm:justify-start sm:gap-2 sm:px-3.5 sm:text-sm ${
                  active
                    ? 'bg-white text-slate-950 shadow-sm'
                    : 'bg-slate-900/90 text-slate-200 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" aria-hidden="true" />
                <span className="hidden sm:inline">{tab.labelUk}</span>
                <span className="truncate sm:hidden">{tab.shortLabelUk}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
