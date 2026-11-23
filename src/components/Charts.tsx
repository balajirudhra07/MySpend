import { useState } from 'react';
import { formatINR } from '../utils/format';

export interface PieSlice {
  id: string;
  label: string;
  value: number;
  color: string;
  count: number;
}

interface CategoryPieChartProps {
  slices: PieSlice[];
  emptyLabel?: string;
}

export function CategoryPieChart({ slices, emptyLabel = 'No expenses recorded yet' }: CategoryPieChartProps) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const total = slices.reduce((sum, s) => sum + s.value, 0);

  if (slices.length === 0 || total <= 0) {
    return (
      <div className="py-10 text-center text-sm text-slate-500">
        {emptyLabel}
      </div>
    );
  }

  const size = 200;
  const cx = size / 2;
  const cy = size / 2;
  const radius = 76;
  const strokeWidth = 28;
  const circumference = 2 * Math.PI * radius;

  let cumulativePercent = 0;
  const segments = slices.map((slice, idx) => {
    const pct = slice.value / total;
    const dashLength = pct * circumference;
    const dashOffset = -cumulativePercent * circumference;
    cumulativePercent += pct;
    return {
      ...slice,
      idx,
      pct,
      dashArray: `${Math.max(dashLength - 1.5, 1)} ${circumference}`,
      dashOffset,
    };
  });

  const activeSlice = activeIndex !== null ? segments[activeIndex] : null;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-6">
      <div className="relative shrink-0 w-[200px] h-[200px]">
        <svg viewBox={`0 0 ${size} ${size}`} className="w-full h-full -rotate-90" role="img" aria-label="Category spending pie chart">
          <circle
            cx={cx}
            cy={cy}
            r={radius}
            fill="none"
            stroke="#f1f5f9"
            strokeWidth={strokeWidth}
          />
          {segments.map((seg) => {
            const isActive = activeIndex === seg.idx;
            return (
              <circle
                key={seg.id}
                cx={cx}
                cy={cy}
                r={radius}
                fill="none"
                stroke={seg.color}
                strokeWidth={isActive ? strokeWidth + 5 : strokeWidth}
                strokeDasharray={seg.dashArray}
                strokeDashoffset={seg.dashOffset}
                className="cursor-pointer transition-all duration-150"
                style={{
                  opacity: activeIndex === null || isActive ? 1 : 0.35,
                }}
                onMouseEnter={() => setActiveIndex(seg.idx)}
                onMouseLeave={() => setActiveIndex(null)}
                onClick={() => setActiveIndex((prev) => (prev === seg.idx ? null : seg.idx))}
              />
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none px-4 text-center">
          <span className="text-[11px] font-medium text-slate-500 truncate max-w-[110px]">
            {activeSlice ? activeSlice.label : 'Total Spent'}
          </span>
          <span className="text-base font-bold text-slate-900 font-mono-num mt-0.5">
            {formatINR(activeSlice ? activeSlice.value : total, false)}
          </span>
          {activeSlice && (
            <span className="text-[11px] font-medium text-emerald-700 font-mono-num">
              {(activeSlice.pct * 100).toFixed(1)}%
            </span>
          )}
        </div>
      </div>

      <div className="flex-1 w-full space-y-2 max-h-[220px] overflow-y-auto pr-1">
        {segments.map((seg) => {
          const isActive = activeIndex === seg.idx;
          return (
            <button
              key={seg.id}
              type="button"
              onMouseEnter={() => setActiveIndex(seg.idx)}
              onMouseLeave={() => setActiveIndex(null)}
              onClick={() => setActiveIndex((prev) => (prev === seg.idx ? null : seg.idx))}
              className={`w-full flex items-center justify-between gap-3 px-2.5 py-1.5 rounded-xl text-left transition-colors ${
                isActive ? 'bg-emerald-50' : 'hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: seg.color }}
                />
                <span className="text-sm font-medium text-slate-800 truncate">{seg.label}</span>
              </div>
              <div className="flex items-center gap-2.5 shrink-0 font-mono-num">
                <span className="text-xs text-slate-500">{(seg.pct * 100).toFixed(0)}%</span>
                <span className="text-sm font-semibold text-slate-900">{formatINR(seg.value, false)}</span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export interface BarDatum {
  key: string;
  label: string;
  value: number;
  highlight?: boolean;
}

interface MonthlyBarChartProps {
  data: BarDatum[];
  emptyLabel?: string;
}

export function MonthlyBarChart({ data, emptyLabel = 'No trend data available' }: MonthlyBarChartProps) {
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const maxVal = Math.max(...data.map((d) => d.value), 0);

  if (data.length === 0 || maxVal <= 0) {
    return <div className="py-10 text-center text-sm text-slate-500">{emptyLabel}</div>;
  }

  const activeDatum = data.find((d) => d.key === selectedKey) ?? null;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between min-h-[24px] text-xs">
        <span className="text-slate-500">
          {activeDatum ? `${activeDatum.label} spending` : 'Tap or hover a bar for exact total'}
        </span>
        {activeDatum && (
          <span className="font-semibold text-emerald-700 font-mono-num">
            {formatINR(activeDatum.value)}
          </span>
        )}
      </div>

      <div className="relative pt-2">
        <div className="h-44 flex items-end gap-1.5 sm:gap-2 border-b border-slate-200 pb-1">
          {data.map((d) => {
            const pct = maxVal > 0 ? Math.max((d.value / maxVal) * 100, d.value > 0 ? 4 : 0) : 0;
            const isSelected = selectedKey === d.key;
            return (
              <button
                key={d.key}
                type="button"
                onMouseEnter={() => setSelectedKey(d.key)}
                onMouseLeave={() => setSelectedKey(null)}
                onClick={() => setSelectedKey((prev) => (prev === d.key ? null : d.key))}
                className="flex-1 h-full flex flex-col justify-end items-center group focus:outline-none"
                title={`${d.label}: ${formatINR(d.value)}`}
              >
                <div
                  className={`w-full max-w-[32px] rounded-t-lg transition-all duration-150 ${
                    isSelected
                      ? 'bg-emerald-800'
                      : d.highlight
                      ? 'bg-emerald-600'
                      : d.value > 0
                      ? 'bg-emerald-500/80 group-hover:bg-emerald-600'
                      : 'bg-slate-100'
                  }`}
                  style={{ height: `${pct}%`, minHeight: d.value > 0 ? '4px' : '2px' }}
                />
              </button>
            );
          })}
        </div>
        <div className="flex items-center gap-1.5 sm:gap-2 pt-2">
          {data.map((d) => (
            <span
              key={d.key}
              className={`flex-1 text-center text-[11px] font-medium truncate ${
                selectedKey === d.key || d.highlight ? 'text-emerald-700 font-semibold' : 'text-slate-500'
              }`}
            >
              {d.label}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
