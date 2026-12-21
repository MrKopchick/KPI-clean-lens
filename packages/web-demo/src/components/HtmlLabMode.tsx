import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Code2,
  Eye,
  EyeOff,
  RotateCcw,
  ShieldCheck,
  ShieldOff,
  Sparkles,
} from 'lucide-react';
import { CleanLensEngine } from '@cleanlens/core';
import type { ScanResult } from '@cleanlens/core';
import { HTML_LAB_PRESETS } from '../scenarios/htmlPresets';
import { sanitizeHtmlFragment } from '../utils/sanitizeHtml';
import { BadgeOverlay } from './BadgeOverlay';
import { InspectorPanel } from './InspectorPanel';
import { ScoreGauge } from './ScoreGauge';

interface HtmlLabModeProps {
  onRegisterEngine: (engine: CleanLensEngine | null, hasScan: boolean) => void;
}

function hashString(input: string): string {
  let hash = 5381;
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash * 33) ^ input.charCodeAt(i);
  }
  return (hash >>> 0).toString(36);
}

function cloneScan(result: ScanResult): ScanResult {
  return { ...result, patterns: [...result.patterns] };
}

export function HtmlLabMode({ onRegisterEngine }: HtmlLabModeProps) {
  const defaultPreset = HTML_LAB_PRESETS[0]!;
  const [activePresetId, setActivePresetId] = useState<string>(defaultPreset.id);
  const [rawHtml, setRawHtml] = useState<string>(defaultPreset.html);
  const [debouncedHtml, setDebouncedHtml] = useState<string>(defaultPreset.html);
  const [renderKey, setRenderKey] = useState(0);

  const [scan, setScan] = useState<ScanResult | null>(null);
  const [fairModeEnabled, setFairModeEnabled] = useState(false);
  const [xrayVisible, setXrayVisible] = useState(true);
  const [selectedPatternId, setSelectedPatternId] = useState<string | null>(null);
  const [layoutTick, setLayoutTick] = useState(0);

  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const sandboxRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<CleanLensEngine | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedHtml(rawHtml);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [rawHtml]);

  const sanitized = useMemo(() => sanitizeHtmlFragment(debouncedHtml), [debouncedHtml]);
  const contentHash = useMemo(() => hashString(sanitized.html), [sanitized.html]);
  // Memoize the innerHTML descriptor so React never clobbers neutralized DOM nodes on state updates.
  const dangerousHtmlProp = useMemo(() => ({ __html: sanitized.html }), [sanitized.html]);

  useEffect(() => {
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
      engineRef.current = engine;
      const result = engine.scan({ root: rootEl });
      setScan(cloneScan(result));
      setLayoutTick((t) => t + 1);
      onRegisterEngine(engine, true);

      engine.startObserving((next) => {
        setScan(cloneScan(next));
        setLayoutTick((t) => t + 1);
      });
    });

    return () => {
      window.cancelAnimationFrame(rafId);
      engineRef.current?.destroy();
      engineRef.current = null;
      onRegisterEngine(null, false);
    };
  }, [sanitized.html, renderKey, onRegisterEngine]);

  const handleSelectPreset = (presetId: string): void => {
    const preset = HTML_LAB_PRESETS.find((item) => item.id === presetId);
    if (!preset) return;
    setActivePresetId(preset.id);
    setRawHtml(preset.html);
    setDebouncedHtml(preset.html);
    setRenderKey((k) => k + 1);
  };

  const handleToggleFairMode = (): void => {
    const engine = engineRef.current;
    if (!engine) return;
    if (fairModeEnabled) {
      engine.restoreAll();
    } else {
      engine.neutralizeAll();
    }
    const next = engine.getState().lastScan ?? engine.scan();
    setScan(cloneScan(next));
    setFairModeEnabled(engine.getState().fairModeEnabled);
    setLayoutTick((t) => t + 1);
  };

  const handleToggleSinglePattern = (patternId: string, shouldNeutralize: boolean): void => {
    const engine = engineRef.current;
    if (!engine) return;
    if (shouldNeutralize) {
      engine.neutralize(patternId);
    } else {
      engine.restore(patternId);
    }
    const next = engine.getState().lastScan ?? engine.scan();
    setScan(cloneScan(next));
    setFairModeEnabled(engine.getState().fairModeEnabled);
    setLayoutTick((t) => t + 1);
  };

  const handleLocatePattern = (patternId: string): void => {
    setSelectedPatternId(patternId);
    const el = engineRef.current?.getElement(patternId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.classList.add('cleanlens-demo-focus-pulse');
      window.setTimeout(() => {
        el.classList.remove('cleanlens-demo-focus-pulse');
      }, 2200);
    }
  };

  const strippedCount = sanitized.removedElements + sanitized.removedAttributes;

  return (
    <div className="space-y-4">
      {/* Lab Controls & Presets */}
      <section
        data-cleanlens-ignore="true"
        aria-label="Швидкі пресети HTML-лабораторії"
        className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <ScoreGauge
            activeScore={scan?.activeScore ?? 0}
            rawScore={scan?.rawScore ?? 0}
            totalCount={scan?.totalCount ?? 0}
            neutralizedCount={scan?.neutralizedCount ?? 0}
            compact
          />

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-cleanlens-ignore="true"
              aria-pressed={xrayVisible}
              onClick={() => setXrayVisible((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                xrayVisible
                  ? 'border-indigo-300 bg-indigo-50 text-indigo-900'
                  : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
              }`}
            >
              {xrayVisible ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
              X-Ray сканер
            </button>

            <button
              type="button"
              data-cleanlens-ignore="true"
              aria-pressed={fairModeEnabled}
              disabled={(scan?.totalCount ?? 0) === 0}
              onClick={handleToggleFairMode}
              className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50 ${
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
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {HTML_LAB_PRESETS.map((preset) => {
            const active = preset.id === activePresetId;
            return (
              <button
                key={preset.id}
                type="button"
                data-cleanlens-ignore="true"
                aria-pressed={active}
                onClick={() => handleSelectPreset(preset.id)}
                className={`rounded-xl border px-3 py-2 text-left text-xs transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                  active
                    ? 'border-indigo-500 bg-indigo-50 text-indigo-950'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-white'
                }`}
              >
                <span className="flex items-center gap-1.5 font-bold">
                  <Sparkles className="h-3.5 w-3.5 text-indigo-700" aria-hidden="true" />
                  {preset.titleUk}
                </span>
                <span className="mt-0.5 block text-[11px] opacity-80">{preset.subtitleUk}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Main Split Grid: Editor + Live Preview | Inspector */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_390px] xl:grid-cols-[minmax(0,1fr)_420px]">
        <div className="space-y-4">
          {/* HTML Editor */}
          <section
            data-cleanlens-ignore="true"
            className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-900 px-4 py-2.5 text-xs text-slate-100">
              <span className="inline-flex items-center gap-2 font-bold">
                <Code2 className="h-4 w-4 text-indigo-300" aria-hidden="true" />
                Редактор HTML-фрагмента (живе сканування)
              </span>
              <div className="flex items-center gap-2">
                {strippedCount > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-amber-200">
                    <ShieldOff className="h-3 w-3" aria-hidden="true" />
                    Очищено небезпечних вузлів/атрибутів: {strippedCount}
                  </span>
                )}
                <button
                  type="button"
                  data-cleanlens-ignore="true"
                  onClick={() => handleSelectPreset(activePresetId === 'custom' ? defaultPreset.id : activePresetId)}
                  className="rounded-md bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:bg-slate-700"
                >
                  Скинути демо
                </button>
              </div>
            </div>

            <label htmlFor="cleanlens-html-lab-input" className="sr-only">
              HTML-фрагмент для перевірки
            </label>
            <textarea
              id="cleanlens-html-lab-input"
              data-cleanlens-ignore="true"
              value={rawHtml}
              onChange={(event) => {
                setActivePresetId('custom');
                setRawHtml(event.target.value);
              }}
              spellCheck={false}
              rows={11}
              className="cleanlens-scroll block w-full resize-y bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-500"
              placeholder="Вставте сюди довільний HTML-фрагмент із кнопками, формою, таймером або цінами..."
            />
            <p className="border-t border-slate-200 bg-slate-50 px-4 py-2 text-[11px] text-slate-600">
              Безпечна санітизація: теги <code className="font-mono">&lt;script&gt;</code>,{' '}
              <code className="font-mono">&lt;iframe&gt;</code>,{' '}
              <code className="font-mono">&lt;object&gt;</code>,{' '}
              <code className="font-mono">&lt;embed&gt;</code> та inline-обробники{' '}
              <code className="font-mono">on*</code> автоматично вирізаються перед рендером у пісочницю.
            </p>
          </section>

          {/* Sanitized Live Preview Sandbox */}
          <div className="overflow-hidden rounded-2xl border border-slate-300 bg-white shadow-sm">
            <div
              data-cleanlens-ignore="true"
              className="flex items-center justify-between border-b border-slate-200 bg-slate-100 px-4 py-2 text-xs text-slate-600"
            >
              <span className="font-mono">sandbox://live-html-lab</span>
              <span className="font-semibold">
                {fairModeEnabled ? 'Режим Чесного Інтерфейсу активний' : 'Ізольований живий рендер'}
              </span>
            </div>

            <div ref={wrapperRef} className="relative p-4 sm:p-6 bg-slate-50 min-h-[220px]">
              <div
                ref={sandboxRef}
                key={`${activePresetId}-${renderKey}-${contentHash}`}
                dangerouslySetInnerHTML={dangerousHtmlProp}
              />

              <BadgeOverlay
                wrapperRef={wrapperRef}
                engine={engineRef.current}
                patterns={scan?.patterns ?? []}
                visible={xrayVisible}
                selectedPatternId={selectedPatternId}
                layoutTick={layoutTick}
                onSelectPattern={handleLocatePattern}
              />
            </div>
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
  );
}
