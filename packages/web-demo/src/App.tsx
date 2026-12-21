import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import { CleanLensEngine, DATA_IGNORE_ATTR } from '@cleanlens/core';
import type { ScanResult } from '@cleanlens/core';
import { BadgeOverlay } from './components/BadgeOverlay';
import { ExtensionGuideModal } from './components/ExtensionGuideModal';
import { HeaderBar } from './components/HeaderBar';
import { HtmlLabMode } from './components/HtmlLabMode';
import { InspectorPanel } from './components/InspectorPanel';
import { QuestMode } from './components/QuestMode';
import { ScoreGauge } from './components/ScoreGauge';
import { AeroFastScenario } from './scenarios/AeroFastScenario';
import { SCENARIO_CATALOG } from './scenarios/catalog';
import { DarkShopFullScenario } from './scenarios/DarkShopFullScenario';
import { RoachMotelScenario } from './scenarios/RoachMotelScenario';
import { ToxicCartScenario } from './scenarios/ToxicCartScenario';
import type { AppMode, ScenarioId } from './types/demo';
import { downloadAuditReport } from './utils/exportReport';

function cloneScan(result: ScanResult): ScanResult {
  return { ...result, patterns: [...result.patterns] };
}

function renderScenario(scenarioId: ScenarioId) {
  switch (scenarioId) {
    case 'airline':
      return <AeroFastScenario />;
    case 'cart':
      return <ToxicCartScenario />;
    case 'subscription':
      return <RoachMotelScenario />;
    case 'full':
    default:
      return <DarkShopFullScenario />;
  }
}

export function App() {
  const [mode, setMode] = useState<AppMode>('auditor');
  const [scenarioId, setScenarioId] = useState<ScenarioId>('full');
  const [instanceKey, setInstanceKey] = useState(0);

  const [scan, setScan] = useState<ScanResult | null>(null);
  const [fairModeEnabled, setFairModeEnabled] = useState(false);
  const [xrayVisible, setXrayVisible] = useState(true);
  const [selectedPatternId, setSelectedPatternId] = useState<string | null>(null);
  const [layoutTick, setLayoutTick] = useState(0);

  const [extModalOpen, setExtModalOpen] = useState(false);
  const [exportNotice, setExportNotice] = useState<string | null>(null);
  const [externalCanExport, setExternalCanExport] = useState(false);

  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const sandboxRef = useRef<HTMLDivElement | null>(null);
  const auditorEngineRef = useRef<CleanLensEngine | null>(null);
  const externalEngineRef = useRef<CleanLensEngine | null>(null);

  const activeScenario =
    SCENARIO_CATALOG.find((item) => item.id === scenarioId) ?? SCENARIO_CATALOG[0]!;

  const handleRegisterExternalEngine = useCallback(
    (engine: CleanLensEngine | null, hasScan: boolean) => {
      externalEngineRef.current = engine;
      setExternalCanExport(Boolean(engine) && hasScan);
    },
    []
  );

  // Auditor mode CleanLensEngine lifecycle.
  useEffect(() => {
    if (mode !== 'auditor') return;
    const rootEl = sandboxRef.current;
    if (!rootEl) return;

    setFairModeEnabled(false);
    setSelectedPatternId(null);

    const rafId = window.requestAnimationFrame(() => {
      const engine = new CleanLensEngine({
        root: rootEl,
        observeMutations: true,
        observerSampleMs: 350,
      });
      auditorEngineRef.current = engine;

      const initialScan = engine.scan({ root: rootEl });
      setScan(cloneScan(initialScan));
      setFairModeEnabled(engine.getState().fairModeEnabled);
      setLayoutTick((t) => t + 1);

      engine.startObserving((nextScan) => {
        setScan(cloneScan(nextScan));
        setFairModeEnabled(engine.getState().fairModeEnabled);
        setLayoutTick((t) => t + 1);
      });
    });

    return () => {
      window.cancelAnimationFrame(rafId);
      auditorEngineRef.current?.destroy();
      auditorEngineRef.current = null;
    };
  }, [mode, scenarioId, instanceKey]);

  const handleModeChange = (nextMode: AppMode): void => {
    setMode(nextMode);
    setSelectedPatternId(null);
  };

  const handleScenarioChange = (nextScenario: ScenarioId): void => {
    setScenarioId(nextScenario);
    setInstanceKey((k) => k + 1);
  };

  const handleResetScenario = (): void => {
    setInstanceKey((k) => k + 1);
  };

  const handleToggleFairMode = (): void => {
    const engine = auditorEngineRef.current;
    if (!engine) return;
    if (fairModeEnabled) {
      engine.restoreAll();
    } else {
      engine.neutralizeAll();
    }
    const updated = engine.getState().lastScan ?? engine.scan();
    setScan(cloneScan(updated));
    setFairModeEnabled(engine.getState().fairModeEnabled);
    setLayoutTick((t) => t + 1);
  };

  const handleToggleSinglePattern = (patternId: string, shouldNeutralize: boolean): void => {
    const engine = auditorEngineRef.current;
    if (!engine) return;
    if (shouldNeutralize) {
      engine.neutralize(patternId);
    } else {
      engine.restore(patternId);
    }
    const updated = engine.getState().lastScan ?? engine.scan();
    setScan(cloneScan(updated));
    setFairModeEnabled(engine.getState().fairModeEnabled);
    setLayoutTick((t) => t + 1);
  };

  const handleLocatePattern = (patternId: string): void => {
    setSelectedPatternId(patternId);
    const el = auditorEngineRef.current?.getElement(patternId);
    if (el && el.isConnected) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.classList.add('cleanlens-demo-focus-pulse');
      window.setTimeout(() => {
        el.classList.remove('cleanlens-demo-focus-pulse');
      }, 2200);
    }
  };

  const handleExportJson = (): void => {
    const engine = mode === 'auditor' ? auditorEngineRef.current : externalEngineRef.current;
    if (!engine) return;
    const filename = downloadAuditReport(engine, `cleanlens-${mode}`);
    setExportNotice(`Звіт завантажено: ${filename}`);
    window.setTimeout(() => {
      setExportNotice(null);
    }, 3500);
  };

  const canExport = mode === 'auditor' ? Boolean(scan) : externalCanExport;

  return (
    <div className="min-h-screen overflow-x-clip bg-slate-50 text-slate-900">
      <HeaderBar
        mode={mode}
        onModeChange={handleModeChange}
        onExportJson={handleExportJson}
        onOpenExtensionModal={() => setExtModalOpen(true)}
        canExport={canExport}
      />

      {exportNotice && (
        <div
          data-cleanlens-ignore="true"
          role="status"
          aria-live="polite"
          className="fixed right-4 bottom-4 z-50 flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-900 px-4 py-2.5 text-xs font-bold text-white shadow-xl"
        >
          <CheckCircle2 className="h-4 w-4 text-emerald-300" aria-hidden="true" />
          <span>{exportNotice}</span>
        </div>
      )}

      <main className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6">
        {mode === 'auditor' && (
          <div className="space-y-4">
            {/* 5-second Quick-Start Orientation Bar for Judges */}
            <div
              data-cleanlens-ignore="true"
              className="rounded-xl border border-indigo-200/80 bg-indigo-50/80 px-3.5 py-2.5 text-xs text-indigo-950"
            >
              <div className="flex flex-col gap-1 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-3">
                <span className="font-extrabold text-indigo-900">Швидкий тест за 5 с:</span>
                <span>
                  <strong className="font-bold">1.</strong> Клікніть на X-Ray бейдж
                </span>
                <span className="hidden text-indigo-400 sm:inline" aria-hidden="true">
                  →
                </span>
                <span>
                  <strong className="font-bold">2.</strong> Читайте наукову картку (Brignull · Mathur · Kahneman)
                </span>
                <span className="hidden text-indigo-400 sm:inline" aria-hidden="true">
                  →
                </span>
                <span>
                  <strong className="font-bold">3.</strong> Натисніть «Знешкодити темні патерни»
                </span>
              </div>
            </div>

            {/* Control Strip + Scenario Switcher */}
            <section
              data-cleanlens-ignore="true"
              aria-label="Панель керування аудитором"
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
                <ScoreGauge
                  activeScore={scan?.activeScore ?? 0}
                  rawScore={scan?.rawScore ?? 0}
                  totalCount={scan?.totalCount ?? 0}
                  neutralizedCount={scan?.neutralizedCount ?? 0}
                />

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    data-cleanlens-ignore="true"
                    aria-pressed={xrayVisible}
                    onClick={() => setXrayVisible((v) => !v)}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-xs font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                      xrayVisible
                        ? 'border-indigo-300 bg-indigo-50 text-indigo-900'
                        : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                    }`}
                  >
                    {xrayVisible ? (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    )}
                    X-Ray сканер
                  </button>

                  <button
                    type="button"
                    data-cleanlens-ignore="true"
                    aria-pressed={fairModeEnabled}
                    disabled={(scan?.totalCount ?? 0) === 0}
                    onClick={handleToggleFairMode}
                    className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold shadow-xs transition focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50 ${
                      fairModeEnabled
                        ? 'border border-slate-300 bg-white text-slate-900 hover:bg-slate-100 focus-visible:ring-slate-500'
                        : 'bg-emerald-700 text-white hover:bg-emerald-800 focus-visible:ring-emerald-600'
                    }`}
                  >
                    {fairModeEnabled ? (
                      <>
                        <RotateCcw className="h-4 w-4" aria-hidden="true" />
                        Повернути оригінал
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                        Знешкодити темні патерни
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    data-cleanlens-ignore="true"
                    onClick={handleResetScenario}
                    aria-label="Скинути поточне демо до початкового стану"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    Скинути демо
                  </button>
                </div>
              </div>

              {/* 4 Storefront Scenario Tabs */}
              <div
                data-cleanlens-ignore="true"
                role="tablist"
                aria-label="Вибір демонстраційного сценарію"
                className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4"
              >
                {SCENARIO_CATALOG.map((item) => {
                  const active = item.id === scenarioId;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      data-cleanlens-ignore="true"
                      onClick={() => handleScenarioChange(item.id)}
                      className={`rounded-xl border px-3.5 py-2.5 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                        active
                          ? 'border-indigo-500 bg-indigo-50 text-indigo-950 shadow-xs'
                          : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-slate-300 hover:bg-white'
                      }`}
                    >
                      <span className="block text-xs font-extrabold">{item.labelUk}</span>
                      <span className="mt-0.5 line-clamp-2 block text-[11px] text-slate-600">
                        {item.descriptionUk}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Desktop split-view / Mobile stacked */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_390px] xl:grid-cols-[minmax(0,1fr)_420px]">
              {/* Live Storefront Browser Frame */}
              <div className="overflow-hidden rounded-2xl border border-slate-300 bg-white shadow-sm">
                <div
                  data-cleanlens-ignore="true"
                  className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-100 px-4 py-2 text-xs text-slate-600"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="flex shrink-0 gap-1.5" aria-hidden="true">
                      <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
                      <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                      <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                    </span>
                    <span className="inline-flex min-w-0 items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-0.5 font-mono text-[11px] text-slate-700">
                      <Lock className="h-3 w-3 shrink-0 text-emerald-600" aria-hidden="true" />
                      <span className="truncate">{activeScenario.fakeUrl}</span>
                    </span>
                  </div>

                  <span
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      fairModeEnabled
                        ? 'bg-emerald-100 text-emerald-900'
                        : 'bg-indigo-100 text-indigo-900'
                    }`}
                  >
                    <Activity className="h-3 w-3" aria-hidden="true" />
                    {fairModeEnabled
                      ? 'Режим Чесного Інтерфейсу'
                      : 'MutationObserver активний'}
                  </span>
                </div>

                {/* Scanned Sandbox Wrapper (NO data-cleanlens-ignore here!) */}
                <div ref={wrapperRef} className="relative">
                  <div ref={sandboxRef} key={`${scenarioId}-${instanceKey}`}>
                    {renderScenario(scenarioId)}
                  </div>

                  <BadgeOverlay
                    wrapperRef={wrapperRef}
                    engine={auditorEngineRef.current}
                    patterns={scan?.patterns ?? []}
                    visible={xrayVisible}
                    selectedPatternId={selectedPatternId}
                    layoutTick={layoutTick}
                    onSelectPattern={handleLocatePattern}
                  />
                </div>
              </div>

              {/* Sticky Inspector Sidebar */}
              <div className="lg:sticky lg:top-28 lg:self-start">
                <InspectorPanel
                  scan={scan}
                  selectedPatternId={selectedPatternId}
                  onSelectPattern={handleLocatePattern}
                  onClearSelection={() => setSelectedPatternId(null)}
                  onToggleNeutralize={handleToggleSinglePattern}
                  onLocateElement={handleLocatePattern}
                />
              </div>
            </div>
          </div>
        )}

        {mode === 'quest' && <QuestMode onRegisterEngine={handleRegisterExternalEngine} />}

        {mode === 'lab' && <HtmlLabMode onRegisterEngine={handleRegisterExternalEngine} />}
      </main>

      <footer
        {...{ [DATA_IGNORE_ATTR]: 'true' }}
        className="mt-10 border-t border-slate-200 bg-white px-4 py-5 text-xs text-slate-600 sm:px-6"
      >
        <div className="mx-auto flex max-w-[1440px] flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <p>
            <strong className="text-slate-900">CleanLens («Прозорий Шар»)</strong> · Працює наживо на{' '}
            <code className="font-mono">@cleanlens/core</code> без хардкод-детекцій.
          </p>
          <p className="text-slate-500">
            Наукові джерела: Harry Brignull (deceptive.design) · Mathur et al. (2019, Princeton, 11K сайтів) · Daniel Kahneman (2011)
          </p>
        </div>
      </footer>

      <ExtensionGuideModal open={extModalOpen} onClose={() => setExtModalOpen(false)} />
    </div>
  );
}
