import { useCallback, useEffect, useState } from 'react';
import type { CleanLensEngine, DetectedPattern } from '@cleanlens/core';
import { PATTERN_SHORT_LABELS_UK, SEVERITY_META } from '../utils/labels';

interface BadgePosition {
  patternId: string;
  index: number;
  top: number;
  left: number;
  width: number;
  height: number;
  neutralized: boolean;
  severity: DetectedPattern['severity'];
  labelUk: string;
}

interface BadgeOverlayProps {
  wrapperRef: React.RefObject<HTMLElement | null>;
  engine: CleanLensEngine | null;
  patterns: DetectedPattern[];
  visible: boolean;
  selectedPatternId: string | null;
  layoutTick: number;
  onSelectPattern: (patternId: string) => void;
}

export function BadgeOverlay({
  wrapperRef,
  engine,
  patterns,
  visible,
  selectedPatternId,
  layoutTick,
  onSelectPattern,
}: BadgeOverlayProps) {
  const [badges, setBadges] = useState<BadgePosition[]>([]);
  const [wrapperWidth, setWrapperWidth] = useState(0);

  const measure = useCallback(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper || !engine || !visible || patterns.length === 0) {
      setBadges([]);
      return;
    }

    const wrapperRect = wrapper.getBoundingClientRect();
    setWrapperWidth(wrapperRect.width);
    const next: BadgePosition[] = [];

    patterns.forEach((pattern, idx) => {
      const target = engine.getElement(pattern.id);
      if (!target || !target.isConnected) return;

      const rects = target.getClientRects();
      const rect = target.getBoundingClientRect();
      if (rects.length === 0 || (rect.width === 0 && rect.height === 0)) {
        return;
      }

      const top = rect.top - wrapperRect.top + wrapper.scrollTop;
      const left = rect.left - wrapperRect.left + wrapper.scrollLeft;

      next.push({
        patternId: pattern.id,
        index: idx + 1,
        top: Math.max(0, top),
        left: Math.max(0, left),
        width: rect.width,
        height: rect.height,
        neutralized: pattern.neutralized,
        severity: pattern.severity,
        labelUk: PATTERN_SHORT_LABELS_UK[pattern.type],
      });
    });

    setBadges(next);
  }, [engine, patterns, visible, wrapperRef]);

  useEffect(() => {
    if (!visible) {
      setBadges([]);
      return;
    }

    let rafId = 0;
    const scheduleMeasure = (): void => {
      if (rafId) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(() => {
        measure();
      });
    };

    scheduleMeasure();
    // Re-measure once more after transitions/annotations settle.
    const settleTimer = window.setTimeout(scheduleMeasure, 180);

    window.addEventListener('resize', scheduleMeasure);
    window.addEventListener('scroll', scheduleMeasure, true);

    const wrapper = wrapperRef.current;
    let resizeObserver: ResizeObserver | null = null;
    if (wrapper && typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(scheduleMeasure);
      resizeObserver.observe(wrapper);
    }

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.clearTimeout(settleTimer);
      window.removeEventListener('resize', scheduleMeasure);
      window.removeEventListener('scroll', scheduleMeasure, true);
      resizeObserver?.disconnect();
    };
  }, [measure, visible, wrapperRef, layoutTick]);

  if (!visible || badges.length === 0) {
    return null;
  }

  return (
    <div
      data-cleanlens-ignore="true"
      aria-hidden="false"
      className="pointer-events-none absolute inset-0 z-20 overflow-hidden rounded-b-2xl"
    >
      {badges.map((badge) => {
        const isSelected = selectedPatternId === badge.patternId;
        const borderColor = badge.neutralized ? '#059669' : SEVERITY_META[badge.severity].badgeHex;
        const badgeBg = badge.neutralized ? '#059669' : SEVERITY_META[badge.severity].badgeHex;
        const fillTint = badge.neutralized
          ? 'rgba(5, 150, 105, 0.05)'
          : isSelected
          ? `${borderColor}18`
          : `${borderColor}0d`;
        // Anchor badge to top-right corner of the highlighted box so leading text is never covered.
        const preferredLeft = badge.left + badge.width - 14;
        const maxLeft = wrapperWidth > 32 ? wrapperWidth - 28 : preferredLeft;
        const badgeLeft = Math.max(4, Math.min(preferredLeft, maxLeft));

        return (
          <div key={badge.patternId} data-cleanlens-ignore="true">
            {/* Highlight outline around detected DOM element */}
            <div
              data-cleanlens-ignore="true"
              style={{
                top: badge.top - 2,
                left: badge.left - 2,
                width: Math.max(badge.width + 4, 24),
                height: Math.max(badge.height + 4, 20),
                borderColor,
                backgroundColor: fillTint,
                boxShadow: isSelected ? `0 0 0 3px ${borderColor}40` : undefined,
              }}
              className={`cleanlens-xray-box pointer-events-none absolute rounded-md border-2 ${
                badge.neutralized ? 'border-dashed opacity-75' : 'border-solid'
              }`}
            />

            {/* Clickable numbered X-Ray badge */}
            <button
              type="button"
              data-cleanlens-ignore="true"
              onClick={() => onSelectPattern(badge.patternId)}
              aria-label={`Патерн №${badge.index}: ${badge.labelUk}. ${
                badge.neutralized ? 'Нейтралізовано.' : 'Активний.'
              } Відкрити наукову картку`}
              title={`#${badge.index} · ${badge.labelUk}`}
              style={{
                top: Math.max(2, badge.top - 12),
                left: badgeLeft,
                backgroundColor: badgeBg,
              }}
              className={`cleanlens-xray-badge pointer-events-auto absolute flex h-6 min-w-6 items-center justify-center rounded-full border-2 border-white px-1.5 text-[11px] font-bold text-white shadow-md hover:scale-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-1 ${
                isSelected ? 'scale-110 ring-2 ring-indigo-500' : ''
              }`}
            >
              {badge.neutralized ? '✓' : badge.index}
            </button>
          </div>
        );
      })}
    </div>
  );
}
