import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Award,
  Brain,
  CheckCircle2,
  Eye,
  EyeOff,
  Play,
  RotateCcw,
  Target,
  Timer,
  XCircle,
} from 'lucide-react';
import { CleanLensEngine, DATA_IGNORE_ATTR } from '@cleanlens/core';
import type { DetectedPattern, ScanResult } from '@cleanlens/core';
import { DarkShopFullScenario } from '../scenarios/DarkShopFullScenario';
import { BadgeOverlay } from './BadgeOverlay';
import { ScientificCard } from './ScientificCard';
import type { QuestClickFeedback, QuestStatus } from '../types/demo';
import { getQuestRankMeta } from '../utils/labels';

const QUEST_DURATION_SECONDS = 30;

interface QuestModeProps {
  onRegisterEngine: (engine: CleanLensEngine | null, hasScan: boolean) => void;
}

function cloneScan(result: ScanResult): ScanResult {
  return { ...result, patterns: [...result.patterns] };
}

function matchesTargetElement(
  pattern: DetectedPattern,
  targetEl: HTMLElement,
  clickedNode: HTMLElement,
  clickX: number,
  clickY: number,
  allElements: Map<string, HTMLElement>
): boolean {
  if (targetEl === clickedNode || targetEl.contains(clickedNode)) {
    return true;
  }

  // Allow clicking the wrapping <label> for checkbox/switch preselection controls.
  if (pattern.type === 'preselection') {
    const label = targetEl.closest('label');
    if (label && label.contains(clickedNode)) {
      return true;
    }
  }

  // Generous 14px hit padding for tiny/obscured elements (e.g., <12px cancel links).
  const rect = targetEl.getBoundingClientRect();
  if (rect.width > 0 && rect.height > 0) {
    const pad = 14;
    if (
      clickX >= rect.left - pad &&
      clickX <= rect.right + pad &&
      clickY >= rect.top - pad &&
      clickY <= rect.bottom + pad
    ) {
      return true;
    }
  }

  // Single-pattern parent container fallback (avoids unfair misses when clicking adjacent text).
  const parent = targetEl.parentElement;
  if (parent && parent.contains(clickedNode) && parent.getBoundingClientRect().height < 140) {
    let siblingPatterns = 0;
    allElements.forEach((otherEl) => {
      if (otherEl !== targetEl && parent.contains(otherEl)) {
        siblingPatterns += 1;
      }
    });
    if (siblingPatterns === 0) {
      return true;
    }
  }

  return false;
}

export function QuestMode({ onRegisterEngine }: QuestModeProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const sandboxRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<CleanLensEngine | null>(null);
  const feedbackSeq = useRef(0);

  const [instanceKey, setInstanceKey] = useState(0);
  const [scan, setScan] = useState<ScanResult | null>(null);
  const [status, setStatus] = useState<QuestStatus>('idle');
  const [remainingSeconds, setRemainingSeconds] = useState(QUEST_DURATION_SECONDS);
  const [foundIds, setFoundIds] = useState<string[]>([]);
  const [falseClicks, setFalseClicks] = useState(0);
  const [revealOverlay, setRevealOverlay] = useState(false);
  const [selectedPatternId, setSelectedPatternId] = useState<string | null>(null);
  const [feedbacks, setFeedbacks] = useState<QuestClickFeedback[]>([]);
  const [layoutTick, setLayoutTick] = useState(0);

  // Initialize live CleanLensEngine scanning the storefront silently.
  useEffect(() => {
    const rootEl = sandboxRef.current;
    if (!rootEl) return;

    const rafId = window.requestAnimationFrame(() => {
      const engine = new CleanLensEngine({
        root: rootEl,
        observeMutations: true,
        observerSampleMs: 400,
      });
      engineRef.current = engine;
      const initial = engine.scan({ root: rootEl });
      setScan(cloneScan(initial));
      setLayoutTick((t) => t + 1);
      onRegisterEngine(engine, initial.totalCount >= 0);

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
  }, [instanceKey, onRegisterEngine]);

  // Countdown timer during active gameplay.
  useEffect(() => {
    if (status !== 'playing') return;

    const interval = window.setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          setStatus('finished');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, [status]);

  const patterns = scan?.patterns ?? [];
  const totalCount = patterns.length;

  // Finish early when all detected patterns are discovered.
  useEffect(() => {
    if (status === 'playing' && totalCount > 0 && foundIds.length >= totalCount) {
      setStatus('finished');
    }
  }, [foundIds.length, status, totalCount]);

  const pushFeedback = useCallback(
    (x: number, y: number, kind: QuestClickFeedback['kind'], labelUk: string) => {
      feedbackSeq.current += 1;
      const id = feedbackSeq.current;
      setFeedbacks((prev) => [...prev.slice(-4), { id, x, y, kind, labelUk }]);
      window.setTimeout(() => {
        setFeedbacks((prev) => prev.filter((item) => item.id !== id));
      }, 1500);
    },
    []
  );

  const handleStart = (): void => {
    setFoundIds([]);
    setFalseClicks(0);
    setRemainingSeconds(QUEST_DURATION_SECONDS);
    setRevealOverlay(false);
    setSelectedPatternId(null);
    setFeedbacks([]);
    setStatus('playing');
    if (engineRef.current && sandboxRef.current) {
      const refreshed = engineRef.current.scan({ root: sandboxRef.current });
      setScan(cloneScan(refreshed));
    }
  };

  const handleReplay = (): void => {
    setFoundIds([]);
    setFalseClicks(0);
    setRemainingSeconds(QUEST_DURATION_SECONDS);
    setRevealOverlay(false);
    setSelectedPatternId(null);
    setFeedbacks([]);
    setStatus('playing');
    setInstanceKey((k) => k + 1);
  };

  const handleCaptureClick = (event: React.MouseEvent<HTMLDivElement>): void => {
    if (status !== 'playing') return;

    const target = event.target as HTMLElement | null;
    if (!target || target.closest(`[${DATA_IGNORE_ATTR}="true"]`)) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();

    const engine = engineRef.current;
    const wrapper = wrapperRef.current;
    if (!engine || !wrapper || patterns.length === 0) return;

    const wrapperRect = wrapper.getBoundingClientRect();
    const relX = event.clientX - wrapperRect.left + wrapper.scrollLeft;
    const relY = event.clientY - wrapperRect.top + wrapper.scrollTop;

    const liveElements = new Map<string, HTMLElement>();
    patterns.forEach((pattern) => {
      const el = engine.getElement(pattern.id);
      if (el) liveElements.set(pattern.id, el);
    });

    // Pass 1: exact containment matches first (highest precision).
    let matchedPattern: DetectedPattern | null = null;
    for (const pattern of patterns) {
      const el = liveElements.get(pattern.id);
      if (el && (el === target || el.contains(target))) {
        matchedPattern = pattern;
        break;
      }
    }

    // Pass 2: label / hit padding / single-pattern parent fallback.
    if (!matchedPattern) {
      for (const pattern of patterns) {
        const el = liveElements.get(pattern.id);
        if (
          el &&
          matchesTargetElement(pattern, el, target, event.clientX, event.clientY, liveElements)
        ) {
          matchedPattern = pattern;
          break;
        }
      }
    }

    if (matchedPattern) {
      if (foundIds.includes(matchedPattern.id)) {
        pushFeedback(relX, relY, 'duplicate', 'Вже знайдено!');
      } else {
        setFoundIds((prev) => [...prev, matchedPattern.id]);
        pushFeedback(relX, relY, 'hit', `+1 · ${matchedPattern.scientific.titleUk}`);
      }
    } else {
      setFalseClicks((c) => c + 1);
      pushFeedback(relX, relY, 'miss', 'Тут чисто — шукайте ознаки тиску');
    }
  };

  const handleToggleNeutralize = (patternId: string, shouldNeutralize: boolean): void => {
    const engine = engineRef.current;
    if (!engine) return;
    if (shouldNeutralize) {
      engine.neutralize(patternId);
    } else {
      engine.restore(patternId);
    }
    const next = engine.getState().lastScan ?? engine.scan();
    setScan(cloneScan(next));
    setLayoutTick((t) => t + 1);
  };

  const handleLocatePattern = (patternId: string): void => {
    setSelectedPatternId(patternId);
    setRevealOverlay(true);
    const el = engineRef.current?.getElement(patternId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.classList.add('cleanlens-demo-focus-pulse');
      window.setTimeout(() => {
        el.classList.remove('cleanlens-demo-focus-pulse');
      }, 2200);
    }
  };

  // Compute System 2 Defense Rating (0–100%).
  const recallBase = totalCount > 0 ? (foundIds.length / totalCount) * 85 : 0;
  const speedBonus =
    totalCount > 0 && foundIds.length === totalCount
      ? (remainingSeconds / QUEST_DURATION_SECONDS) * 15
      : (foundIds.length / Math.max(1, totalCount)) * 5;
  const penalty = Math.min(30, falseClicks * 4);
  const defenseScore = Math.max(0, Math.min(100, Math.round(recallBase + speedBonus - penalty)));
  const rank = getQuestRankMeta(defenseScore);

  const foundPatterns = patterns.filter((p) => foundIds.includes(p.id));
  const missedPatterns = patterns.filter((p) => !foundIds.includes(p.id));
  const selectedIndex = patterns.findIndex((p) => p.id === selectedPatternId);
  const selectedPattern = selectedIndex >= 0 ? patterns[selectedIndex] ?? null : null;

  return (
    <div className="space-y-4">
      {/* Quest HUD */}
      <section
        data-cleanlens-ignore="true"
        aria-label="Панель квесту"
        className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
              <Target className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                Квест: Знайди маніпуляцію за 30 секунд
              </h2>
              <p className="mt-0.5 text-xs text-slate-600">
                Перевірка кліків виконується наживо проти реальних знахідок <code className="font-mono">@cleanlens/core</code> — жодних підготовлених координат.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {status !== 'idle' && (
              <>
                <div
                  className={`cleanlens-tabular inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-bold ${
                    remainingSeconds <= 8 && status === 'playing'
                      ? 'border-rose-300 bg-rose-50 text-rose-800'
                      : 'border-slate-200 bg-slate-50 text-slate-900'
                  }`}
                >
                  <Timer className="h-4 w-4" aria-hidden="true" />
                  <span>{remainingSeconds} с</span>
                </div>

                <div className="cleanlens-tabular rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-900">
                  Знайдено: {foundIds.length} / {totalCount}
                </div>

                <div className="cleanlens-tabular rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900">
                  Хибні кліки: {falseClicks}
                </div>
              </>
            )}

            {status === 'idle' && (
              <button
                type="button"
                data-cleanlens-ignore="true"
                onClick={handleStart}
                disabled={totalCount === 0}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-700 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-indigo-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Play className="h-4 w-4" aria-hidden="true" />
                Почати квест ({totalCount} цілей)
              </button>
            )}

            {status === 'playing' && (
              <button
                type="button"
                data-cleanlens-ignore="true"
                onClick={() => setStatus('finished')}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100"
              >
                Завершити достроково
              </button>
            )}

            {status === 'finished' && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-cleanlens-ignore="true"
                  aria-pressed={revealOverlay}
                  onClick={() => setRevealOverlay((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-bold text-indigo-800 hover:bg-indigo-100"
                >
                  {revealOverlay ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  {revealOverlay ? 'Сховати X-Ray' : 'Показати всі на вітрині'}
                </button>
                <button
                  type="button"
                  data-cleanlens-ignore="true"
                  onClick={handleReplay}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Грати ще раз
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Finished Summary Panel */}
      {status === 'finished' && (
        <section
          data-cleanlens-ignore="true"
          aria-label="Результати квесту"
          className={`rounded-2xl border p-5 shadow-sm ${rank.colorClass}`}
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/80 shadow-xs">
                <Award className="h-6 w-6" aria-hidden="true" />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wide opacity-80">
                  Рейтинг захисту Системи 2
                </p>
                <h3 className="text-xl font-extrabold">{rank.titleUk}</h3>
                <p className="mt-0.5 text-sm opacity-90">{rank.descriptionUk}</p>
              </div>
            </div>

            <div className="cleanlens-tabular rounded-2xl bg-white/90 px-5 py-3 text-center shadow-xs">
              <span className="block text-3xl font-black text-slate-900">{defenseScore}%</span>
              <span className="text-[11px] font-semibold text-slate-600">
                {foundIds.length}/{totalCount} знайдено · {falseClicks} хибн.
              </span>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="rounded-xl border border-emerald-200 bg-white p-4 text-slate-900">
              <h4 className="flex items-center gap-1.5 text-sm font-extrabold text-emerald-800">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                Знайдені ({foundPatterns.length})
              </h4>
              {foundPatterns.length === 0 ? (
                <p className="mt-2 text-xs text-slate-600">Жодного патерну не знайдено цього разу.</p>
              ) : (
                <ul className="mt-2.5 space-y-2 text-xs">
                  {foundPatterns.map((p) => (
                    <li
                      key={p.id}
                      className="rounded-lg border border-emerald-100 bg-emerald-50/60 p-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <strong className="text-slate-900">{p.scientific.titleUk}</strong>
                        <button
                          type="button"
                          data-cleanlens-ignore="true"
                          onClick={() => handleLocatePattern(p.id)}
                          className="font-semibold text-indigo-700 underline"
                        >
                          Наукова картка
                        </button>
                      </div>
                      <p className="mt-0.5 text-slate-700">
                        {p.scientific.brignullName} · {p.scientific.cognitiveBiasName || 'Kahneman (2011)'}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-xl border border-rose-200 bg-white p-4 text-slate-900">
              <h4 className="flex items-center gap-1.5 text-sm font-extrabold text-rose-800">
                <XCircle className="h-4 w-4" aria-hidden="true" />
                Пропущені ({missedPatterns.length})
              </h4>
              {missedPatterns.length === 0 ? (
                <p className="mt-2 text-xs text-emerald-800 font-semibold">
                  Ідеально! Жодної маніпуляції не пропущено.
                </p>
              ) : (
                <ul className="mt-2.5 space-y-2 text-xs">
                  {missedPatterns.map((p) => (
                    <li
                      key={p.id}
                      className="rounded-lg border border-rose-100 bg-rose-50/60 p-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <strong className="text-slate-900">{p.scientific.titleUk}</strong>
                        <button
                          type="button"
                          data-cleanlens-ignore="true"
                          onClick={() => handleLocatePattern(p.id)}
                          className="font-semibold text-indigo-700 underline"
                        >
                          Показати
                        </button>
                      </div>
                      <p className="mt-0.5 text-slate-700">
                        <strong>{p.scientific.brignullName}</strong> ({p.scientific.brignullCategory})
                      </p>
                      <p className="mt-1 inline-flex items-start gap-1 text-slate-600">
                        <Brain className="mt-0.5 h-3 w-3 shrink-0 text-violet-700" aria-hidden="true" />
                        <span>«{p.scientific.system2PromptUk || p.summaryUk}»</span>
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {selectedPattern && (
            <div className="mt-4">
              <ScientificCard
                pattern={selectedPattern}
                patternIndex={selectedIndex + 1}
                onToggleNeutralize={handleToggleNeutralize}
                onLocateElement={handleLocatePattern}
                onClose={() => setSelectedPatternId(null)}
              />
            </div>
          )}
        </section>
      )}

      {/* Interactive Quest Storefront */}
      <div className="overflow-hidden rounded-2xl border border-slate-300 bg-white shadow-sm">
        <div
          data-cleanlens-ignore="true"
          className="flex items-center justify-between gap-2 border-b border-slate-200 bg-slate-100 px-4 py-2 text-xs text-slate-600"
        >
          <span className="font-mono truncate">https://darkshop.ua/quest-arena</span>
          <span className="shrink-0 font-semibold">
            {status === 'playing'
              ? 'Клікайте по підозрілих елементах!'
              : status === 'finished'
              ? revealOverlay
                ? 'X-Ray увімкнено'
                : 'Перегляд результатів'
              : 'Натисніть «Почати квест» вище'}
          </span>
        </div>

        <div
          ref={wrapperRef}
          onClickCapture={handleCaptureClick}
          className={`relative ${status === 'playing' ? 'cursor-crosshair select-none' : ''}`}
        >
          <div ref={sandboxRef} key={instanceKey}>
            <DarkShopFullScenario />
          </div>

          {/* Floating click hit/miss feedback chips */}
          {feedbacks.length > 0 && (
            <div data-cleanlens-ignore="true" className="pointer-events-none absolute inset-0 z-30 overflow-hidden">
              {feedbacks.map((fb) => {
                const maxLeft = Math.max(8, (wrapperRef.current?.clientWidth ?? 340) - 210);
                return (
                  <div
                    key={fb.id}
                    data-cleanlens-ignore="true"
                    style={{
                      left: Math.max(8, Math.min(fb.x, maxLeft)),
                      top: Math.max(8, fb.y - 26),
                    }}
                    className={`absolute max-w-[200px] truncate rounded-full border px-3 py-1 text-xs font-bold shadow-md ${
                      fb.kind === 'hit'
                        ? 'border-emerald-300 bg-emerald-700 text-white'
                        : fb.kind === 'duplicate'
                        ? 'border-sky-300 bg-sky-700 text-white'
                        : 'border-amber-300 bg-amber-600 text-white'
                    }`}
                  >
                    {fb.labelUk}
                  </div>
                );
              })}
            </div>
          )}

          {/* Idle briefing veil — anchored near top so CTA stays above the fold on desktop and mobile */}
          {status === 'idle' && (
            <div
              data-cleanlens-ignore="true"
              className="absolute inset-0 z-20 flex items-start justify-center bg-slate-950/35 p-4 pt-8 backdrop-blur-[2px] sm:pt-12"
            >
              <div
                data-cleanlens-ignore="true"
                className="max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-2xl"
              >
                <Target className="mx-auto h-10 w-10 text-indigo-700" aria-hidden="true" />
                <h3 className="mt-3 text-lg font-extrabold text-slate-900">
                  Перевірте свою пильність проти Системи 1
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">
                  На цій вітрині «DarkShop UA» заховано <strong>{totalCount}</strong> реальних темних патернів, виявлених двигуном <code className="font-mono">@cleanlens/core</code>. У вас буде <strong>30 секунд</strong>, щоб знайти їх без X-Ray підказок!
                </p>
                <button
                  type="button"
                  data-cleanlens-ignore="true"
                  onClick={handleStart}
                  disabled={totalCount === 0}
                  className="mt-4 inline-flex items-center gap-2 rounded-xl bg-indigo-700 px-6 py-3 text-sm font-bold text-white shadow-sm hover:bg-indigo-800 disabled:opacity-50"
                >
                  <Play className="h-4 w-4" aria-hidden="true" />
                  Почати 30-секундний квест
                </button>
              </div>
            </div>
          )}

          {/* X-Ray overlay (hidden during playing!) */}
          <BadgeOverlay
            wrapperRef={wrapperRef}
            engine={engineRef.current}
            patterns={patterns}
            visible={status === 'finished' && revealOverlay}
            selectedPatternId={selectedPatternId}
            layoutTick={layoutTick}
            onSelectPattern={handleLocatePattern}
          />
        </div>
      </div>
    </div>
  );
}
