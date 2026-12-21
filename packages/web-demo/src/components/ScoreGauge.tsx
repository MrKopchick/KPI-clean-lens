import { classifyRiskLevel } from '@cleanlens/core';
import { RISK_META } from '../utils/labels';

interface ScoreGaugeProps {
  activeScore: number;
  rawScore: number;
  totalCount: number;
  neutralizedCount: number;
  compact?: boolean;
}

export function ScoreGauge({
  activeScore,
  rawScore,
  totalCount,
  neutralizedCount,
  compact = false,
}: ScoreGaugeProps) {
  const safeActive = Math.max(0, Math.min(100, Math.round(activeScore)));
  const safeRaw = Math.max(0, Math.min(100, Math.round(rawScore)));
  const riskLevel = classifyRiskLevel(safeActive);
  const meta = RISK_META[riskLevel];

  const size = compact ? 64 : 84;
  const stroke = compact ? 7 : 8;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (safeActive / 100) * circumference;
  const hasReduction = neutralizedCount > 0 && safeActive < safeRaw;

  return (
    <div
      data-cleanlens-ignore="true"
      className={`flex items-center gap-3 rounded-xl border ${meta.borderClass} ${meta.bgClass} ${
        compact ? 'px-3 py-2' : 'px-4 py-3'
      }`}
    >
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="-rotate-90"
          role="img"
          aria-label={`Індекс ризику маніпулятивності: ${safeActive} зі 100 (${meta.labelUk})`}
        >
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#e2e8f0"
            strokeWidth={stroke}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={meta.strokeColor}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            style={{ transition: 'stroke-dashoffset 450ms ease, stroke 300ms ease' }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
          <span
            className={`cleanlens-tabular font-bold ${meta.textClass} ${
              compact ? 'text-lg' : 'text-2xl'
            }`}
          >
            {safeActive}
          </span>
          <span className="mt-0.5 text-[10px] font-medium text-slate-600">/100</span>
        </div>
      </div>

      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-600">
          Індекс ризику
        </p>
        <p className={`leading-tight font-bold ${meta.textClass} ${compact ? 'text-sm' : 'text-base'}`}>
          {meta.labelUk}
        </p>
        <p className="cleanlens-tabular mt-0.5 text-xs text-slate-700">
          {hasReduction ? (
            <>
              Знижено з <strong className="line-through decoration-slate-500">{safeRaw}</strong> до{' '}
              <strong className="text-emerald-700">{safeActive}</strong>
            </>
          ) : (
            <>
              Виявлено: <strong>{totalCount}</strong>
              {neutralizedCount > 0 ? ` · знешкоджено ${neutralizedCount}` : ''}
            </>
          )}
        </p>
      </div>
    </div>
  );
}
