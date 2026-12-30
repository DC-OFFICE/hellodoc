import { useState } from 'react';
import { formatLkr, formatLkrCompact } from './finance-api';

type Point = { date: string; credit: number; debit: number };

export function CashFlowChart({ series }: { series: Point[] }) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  if (!series || series.length === 0) {
    return (
      <div className="flex h-48 items-center justify-center rounded-lg border border-dashed text-sm text-muted-foreground">
        No cash flow activity in this date range.
      </div>
    );
  }

  const W = 720;
  const H = 220;
  const PAD_L = 56;
  const PAD_R = 20;
  const PAD_T = 18;
  const PAD_B = 34;
  const innerW = W - PAD_L - PAD_R;
  const innerH = H - PAD_T - PAD_B;

  const maxVal = Math.max(
    1,
    ...series.map((p) => Math.max(p.credit, p.debit)),
  );
  const niceMax = Math.ceil(maxVal * 1.15);

  const xFor = (i: number) =>
    series.length === 1 ? PAD_L + innerW / 2 : PAD_L + (i / (series.length - 1)) * innerW;
  const yFor = (v: number) => PAD_T + innerH - (v / niceMax) * innerH;

  const creditPath = series
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xFor(i).toFixed(1)} ${yFor(p.credit).toFixed(1)}`)
    .join(' ');
  const debitPath = series
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xFor(i).toFixed(1)} ${yFor(p.debit).toFixed(1)}`)
    .join(' ');

  const ticks = [0, 0.25, 0.5, 0.75, 1];
  const hovered = hoverIdx !== null ? series[hoverIdx] : null;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-xs">
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-1.5 font-medium text-emerald-600">
            <span className="inline-block h-2 w-2 rounded-full bg-emerald-500" />
            Credit (Money In)
          </span>
          <span className="flex items-center gap-1.5 font-medium text-rose-600">
            <span className="inline-block h-2 w-2 rounded-full bg-rose-500" />
            Debit (Money Out)
          </span>
        </div>
        {hovered ? (
          <span
            className="rounded bg-muted px-2 py-0.5 tabular-nums text-foreground"
            title={`In ${formatLkr(hovered.credit)} · Out ${formatLkr(hovered.debit)}`}
          >
            {hovered.date} · In {formatLkrCompact(hovered.credit)} · Out {formatLkrCompact(hovered.debit)}
          </span>
        ) : (
          <span className="text-muted-foreground">Hover a point for daily totals</span>
        )}
      </div>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-56 w-full select-none overflow-visible"
        role="img"
        aria-label="Cash flow chart"
      >
        {ticks.map((t) => {
          const val = niceMax * t;
          const y = yFor(val);
          return (
            <g key={t}>
              <line
                x1={PAD_L}
                y1={y}
                x2={W - PAD_R}
                y2={y}
                stroke="currentColor"
                strokeOpacity={0.12}
                strokeDasharray={t === 0 ? undefined : '4 4'}
              />
              <text
                x={PAD_L - 8}
                y={y + 4}
                textAnchor="end"
                fontSize={10}
                fill="currentColor"
                opacity={0.55}
              >
                {val >= 1_000_000_000
                  ? `${(val / 1_000_000_000).toFixed(1).replace(/\.0$/, '')}B`
                  : val >= 1_000_000
                    ? `${(val / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`
                    : val >= 1000
                      ? `${Math.round(val / 1000)}K`
                      : Math.round(val)}
              </text>
            </g>
          );
        })}

        <path d={creditPath} fill="none" stroke="#10b981" strokeWidth={2.5} strokeLinejoin="round" />
        <path d={debitPath} fill="none" stroke="#f43f5e" strokeWidth={2.5} strokeLinejoin="round" />

        {series.map((p, i) => {
          const x = xFor(i);
          const showLabel =
            series.length <= 8 || i === 0 || i === series.length - 1 || i % Math.ceil(series.length / 6) === 0;
          return (
            <g key={p.date}>
              <circle
                cx={x}
                cy={yFor(p.credit)}
                r={hoverIdx === i ? 5 : 3.2}
                fill="#10b981"
                className="transition-all"
              />
              <circle
                cx={x}
                cy={yFor(p.debit)}
                r={hoverIdx === i ? 5 : 3.2}
                fill="#f43f5e"
                className="transition-all"
              />
              <rect
                x={x - Math.max(10, innerW / Math.max(1, series.length * 2))}
                y={PAD_T}
                width={Math.max(20, innerW / Math.max(1, series.length))}
                height={innerH}
                fill="transparent"
                onMouseEnter={() => setHoverIdx(i)}
                onMouseLeave={() => setHoverIdx(null)}
              />
              {showLabel ? (
                <text
                  x={x}
                  y={H - 10}
                  textAnchor="middle"
                  fontSize={10}
                  fill="currentColor"
                  opacity={0.6}
                >
                  {p.date.slice(5)}
                </text>
              ) : null}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
