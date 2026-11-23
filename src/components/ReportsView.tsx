import { useMemo, useState } from 'react';
import { Download, FileSpreadsheet, Store, TrendingUp } from 'lucide-react';
import { exportExpensesToCSV, exportReportToPDF } from '../services/exportService';
import type { Category, Expense, PaymentMethod, ReportPeriod } from '../types/expense';
import {
  formatDateDDMMYYYY,
  formatINR,
  formatMonthShort,
  formatMonthYear,
  getMonthKey,
  getTodayISO,
  getWeekBoundsISO,
  getYearKey,
} from '../utils/format';
import { CategoryPieChart, MonthlyBarChart, type BarDatum, type PieSlice } from './Charts';

interface ReportsViewProps {
  expenses: Expense[];
  categories: Category[];
}

const PERIOD_OPTIONS: { key: ReportPeriod; label: string }[] = [
  { key: 'daily', label: 'Daily' },
  { key: 'weekly', label: 'Weekly' },
  { key: 'monthly', label: 'Monthly' },
  { key: 'yearly', label: 'Yearly' },
  { key: 'custom', label: 'Custom' },
];

export function ReportsView({ expenses, categories }: ReportsViewProps) {
  const todayIso = getTodayISO();
  const [period, setPeriod] = useState<ReportPeriod>('monthly');
  const [refDate, setRefDate] = useState(todayIso);
  const [refMonth, setRefMonth] = useState(getMonthKey(todayIso));
  const [refYear, setRefYear] = useState(getYearKey(todayIso));
  const [customFrom, setCustomFrom] = useState(`${getMonthKey(todayIso)}-01`);
  const [customTo, setCustomTo] = useState(todayIso);

  const categoryMap = useMemo(() => {
    const map = new Map<string, Category>();
    for (const c of categories) map.set(c.id, c);
    return map;
  }, [categories]);

  const { filteredExpenses, periodTitle, dateRangeLabel } = useMemo(() => {
    if (period === 'daily') {
      return {
        filteredExpenses: expenses.filter((e) => e.date === refDate),
        periodTitle: 'Daily Expense Report',
        dateRangeLabel: formatDateDDMMYYYY(refDate),
      };
    }
    if (period === 'weekly') {
      const { start, end } = getWeekBoundsISO(refDate);
      return {
        filteredExpenses: expenses.filter((e) => e.date >= start && e.date <= end),
        periodTitle: 'Weekly Expense Report',
        dateRangeLabel: `${formatDateDDMMYYYY(start)} to ${formatDateDDMMYYYY(end)}`,
      };
    }
    if (period === 'monthly') {
      return {
        filteredExpenses: expenses.filter((e) => getMonthKey(e.date) === refMonth),
        periodTitle: 'Monthly Expense Report',
        dateRangeLabel: formatMonthYear(refMonth),
      };
    }
    if (period === 'yearly') {
      return {
        filteredExpenses: expenses.filter((e) => getYearKey(e.date) === refYear),
        periodTitle: 'Yearly Expense Report',
        dateRangeLabel: `Year ${refYear}`,
      };
    }
    const start = customFrom <= customTo ? customFrom : customTo;
    const end = customFrom <= customTo ? customTo : customFrom;
    return {
      filteredExpenses: expenses.filter((e) => e.date >= start && e.date <= end),
      periodTitle: 'Custom Range Expense Report',
      dateRangeLabel: `${formatDateDDMMYYYY(start)} to ${formatDateDDMMYYYY(end)}`,
    };
  }, [expenses, period, refDate, refMonth, refYear, customFrom, customTo]);

  const totalAmount = useMemo(
    () => filteredExpenses.reduce((sum, e) => sum + e.amount, 0),
    [filteredExpenses]
  );

  const byCategory = useMemo(() => {
    const map = new Map<string, { id: string; name: string; color: string; amount: number; count: number }>();
    for (const exp of filteredExpenses) {
      const cat = categoryMap.get(exp.categoryId);
      const prev = map.get(exp.categoryId) || {
        id: exp.categoryId,
        name: cat?.name || exp.categoryName,
        color: cat?.color || '#16a34a',
        amount: 0,
        count: 0,
      };
      prev.amount += exp.amount;
      prev.count += 1;
      map.set(exp.categoryId, prev);
    }
    return Array.from(map.values())
      .map((item) => ({
        ...item,
        share: totalAmount > 0 ? (item.amount / totalAmount) * 100 : 0,
      }))
      .sort((a, b) => b.amount - a.amount);
  }, [filteredExpenses, categoryMap, totalAmount]);

  const categorySlices: PieSlice[] = useMemo(
    () =>
      byCategory.map((c) => ({
        id: c.id,
        label: c.name,
        value: c.amount,
        color: c.color,
        count: c.count,
      })),
    [byCategory]
  );

  const byShop = useMemo(() => {
    const map = new Map<string, { name: string; amount: number; count: number }>();
    for (const exp of filteredExpenses) {
      const key = exp.shopName.trim().toLowerCase();
      const prev = map.get(key) || { name: exp.shopName, amount: 0, count: 0 };
      prev.amount += exp.amount;
      prev.count += 1;
      map.set(key, prev);
    }
    return Array.from(map.values()).sort((a, b) => b.amount - a.amount);
  }, [filteredExpenses]);

  const byPaymentMethod = useMemo(() => {
    const methods: PaymentMethod[] = ['UPI', 'Cash', 'Card'];
    const map = new Map<PaymentMethod, { amount: number; count: number }>();
    for (const m of methods) map.set(m, { amount: 0, count: 0 });
    for (const exp of filteredExpenses) {
      const prev = map.get(exp.paymentMethod) || { amount: 0, count: 0 };
      prev.amount += exp.amount;
      prev.count += 1;
      map.set(exp.paymentMethod, prev);
    }
    return methods.map((method) => {
      const item = map.get(method)!;
      return {
        method,
        amount: item.amount,
        count: item.count,
        share: totalAmount > 0 ? (item.amount / totalAmount) * 100 : 0,
      };
    });
  }, [filteredExpenses, totalAmount]);

  const comparisonYear = period === 'yearly' ? refYear : period === 'monthly' ? refMonth.slice(0, 4) : getYearKey(todayIso);
  const monthlyComparisonData: BarDatum[] = useMemo(() => {
    const sums = new Map<string, number>();
    for (const exp of expenses) {
      if (getYearKey(exp.date) === comparisonYear) {
        const mk = getMonthKey(exp.date);
        sums.set(mk, (sums.get(mk) || 0) + exp.amount);
      }
    }
    return Array.from({ length: 12 }, (_, idx) => {
      const mk = `${comparisonYear}-${String(idx + 1).padStart(2, '0')}`;
      return {
        key: mk,
        label: formatMonthShort(mk),
        value: sums.get(mk) || 0,
        highlight: mk === (period === 'monthly' ? refMonth : getMonthKey(todayIso)),
      };
    });
  }, [expenses, comparisonYear, period, refMonth, todayIso]);

  const topCategory = byCategory[0] ? { name: byCategory[0].name, amount: byCategory[0].amount } : null;
  const topShop = byShop[0] ? { name: byShop[0].name, amount: byShop[0].amount } : null;

  const availableYears = useMemo(() => {
    const yrs = new Set<string>([getYearKey(todayIso)]);
    for (const e of expenses) yrs.add(getYearKey(e.date));
    return Array.from(yrs).sort((a, b) => b.localeCompare(a));
  }, [expenses, todayIso]);

  const handleExportPDF = () => {
    exportReportToPDF({
      title: periodTitle,
      dateRangeLabel,
      totalAmount,
      transactionCount: filteredExpenses.length,
      topCategory,
      topShop,
      byCategory,
      byShop,
      byPaymentMethod,
      expenses: filteredExpenses,
    });
  };

  const handleExportCSV = () => {
    exportExpensesToCSV(filteredExpenses, `myspend-${period}`);
  };

  return (
    <div className="space-y-6">
      {/* Period Selector & Exports */}
      <section className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-xl">
            {PERIOD_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setPeriod(opt.key)}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  period === opt.key
                    ? 'bg-emerald-700 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleExportCSV}
              className="min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-2 whitespace-nowrap"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={handleExportPDF}
              className="min-h-[42px] px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              Export PDF
            </button>
          </div>
        </div>

        {/* Date Filter Controls */}
        <div className="flex flex-wrap items-center gap-3 pt-1 border-t border-slate-100">
          {(period === 'daily' || period === 'weekly') && (
            <div className="flex items-center gap-2.5">
              <label htmlFor="report-ref-date" className="text-xs font-medium text-slate-600">
                {period === 'daily' ? 'Day:' : 'Week containing:'}
              </label>
              <input
                id="report-ref-date"
                type="date"
                value={refDate}
                onChange={(e) => e.target.value && setRefDate(e.target.value)}
                className="min-h-[40px] px-3 rounded-xl border border-slate-200 text-xs font-mono-num text-slate-900"
              />
            </div>
          )}

          {period === 'monthly' && (
            <div className="flex items-center gap-2.5">
              <label htmlFor="report-ref-month" className="text-xs font-medium text-slate-600">
                Month:
              </label>
              <input
                id="report-ref-month"
                type="month"
                value={refMonth}
                onChange={(e) => e.target.value && setRefMonth(e.target.value)}
                className="min-h-[40px] px-3 rounded-xl border border-slate-200 text-xs font-mono-num text-slate-900"
              />
            </div>
          )}

          {period === 'yearly' && (
            <div className="flex items-center gap-2.5">
              <label htmlFor="report-ref-year" className="text-xs font-medium text-slate-600">
                Year:
              </label>
              <select
                id="report-ref-year"
                value={refYear}
                onChange={(e) => setRefYear(e.target.value)}
                className="min-h-[40px] px-3 rounded-xl border border-slate-200 text-xs font-mono-num text-slate-900 bg-white"
              >
                {availableYears.map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>
            </div>
          )}

          {period === 'custom' && (
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <label htmlFor="report-from" className="text-xs font-medium text-slate-600">
                  From:
                </label>
                <input
                  id="report-from"
                  type="date"
                  value={customFrom}
                  onChange={(e) => e.target.value && setCustomFrom(e.target.value)}
                  className="min-h-[40px] px-3 rounded-xl border border-slate-200 text-xs font-mono-num text-slate-900"
                />
              </div>
              <div className="flex items-center gap-2">
                <label htmlFor="report-to" className="text-xs font-medium text-slate-600">
                  To:
                </label>
                <input
                  id="report-to"
                  type="date"
                  value={customTo}
                  onChange={(e) => e.target.value && setCustomTo(e.target.value)}
                  className="min-h-[40px] px-3 rounded-xl border border-slate-200 text-xs font-mono-num text-slate-900"
                />
              </div>
            </div>
          )}

          <span className="text-xs text-slate-500 ml-auto font-mono-num">
            {periodTitle} · {dateRangeLabel}
          </span>
        </div>
      </section>

      {/* Report KPI Summary */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <p className="text-xs font-medium text-slate-500">Total Spent</p>
          <p className="text-xl font-bold text-slate-900 font-mono-num mt-1.5">
            {formatINR(totalAmount)}
          </p>
          <p className="text-xs text-slate-500 mt-1 font-mono-num">
            {filteredExpenses.length} {filteredExpenses.length === 1 ? 'entry' : 'entries'}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <p className="text-xs font-medium text-slate-500">Avg. Transaction</p>
          <p className="text-xl font-bold text-slate-900 font-mono-num mt-1.5">
            {filteredExpenses.length > 0
              ? formatINR(totalAmount / filteredExpenses.length)
              : formatINR(0)}
          </p>
          <p className="text-xs text-slate-500 mt-1">Per expense</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
            <TrendingUp className="w-3.5 h-3.5 text-emerald-700" />
            <span>Top Category</span>
          </div>
          <p className="text-base font-bold text-slate-900 truncate mt-1.5">
            {topCategory ? topCategory.name : '—'}
          </p>
          <p className="text-xs text-emerald-700 font-semibold font-mono-num mt-1">
            {topCategory ? formatINR(topCategory.amount) : formatINR(0)}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
            <Store className="w-3.5 h-3.5 text-emerald-700" />
            <span>Top Shop</span>
          </div>
          <p className="text-base font-bold text-slate-900 truncate mt-1.5">
            {topShop ? topShop.name : '—'}
          </p>
          <p className="text-xs text-emerald-700 font-semibold font-mono-num mt-1">
            {topShop ? formatINR(topShop.amount) : formatINR(0)}
          </p>
        </div>
      </section>

      {/* Pie Chart & Monthly Comparison Bar Chart */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <h2 className="text-base font-semibold text-slate-900 mb-1">Category-wise Spending</h2>
          <p className="text-xs text-slate-500 mb-4">{dateRangeLabel}</p>
          <CategoryPieChart slices={categorySlices} emptyLabel="No expenses in this period." />
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <h2 className="text-base font-semibold text-slate-900 mb-1">
            Monthly Spending Comparison
          </h2>
          <p className="text-xs text-slate-500 mb-4">Year {comparisonYear} monthly totals</p>
          <MonthlyBarChart data={monthlyComparisonData} />
        </div>
      </section>

      {/* Shop-wise & Payment-Method-wise Reports */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Shop-wise Expense Report */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Shop-wise Expense Report</h2>
              <p className="text-xs text-slate-500">Highest spending merchants ranked</p>
            </div>
          </div>

          {byShop.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">No shop data in this period.</p>
          ) : (
            <div className="space-y-3 max-h-[340px] overflow-y-auto pr-1">
              {byShop.map((shop, idx) => {
                const maxShop = byShop[0]?.amount || 1;
                const widthPct = (shop.amount / maxShop) * 100;
                return (
                  <div key={shop.name + idx} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span className="font-medium text-slate-900 truncate">
                        {idx + 1}. {shop.name}
                      </span>
                      <span className="font-mono-num text-xs text-slate-500 shrink-0">
                        {shop.count} {shop.count === 1 ? 'visit' : 'visits'} ·{' '}
                        <strong className="text-sm text-slate-900">{formatINR(shop.amount)}</strong>
                      </span>
                    </div>
                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${idx === 0 ? 'bg-emerald-700' : 'bg-emerald-500'}`}
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Payment-Method-wise Report */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <h2 className="text-base font-semibold text-slate-900 mb-1">
            Payment-Method-wise Report
          </h2>
          <p className="text-xs text-slate-500 mb-4">Breakdown across UPI, Cash, and Card</p>

          <div className="space-y-4">
            {byPaymentMethod.map((pm) => (
              <div
                key={pm.method}
                className="p-3.5 rounded-xl border border-slate-100 bg-slate-50/70 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{pm.method}</p>
                    <p className="text-xs text-slate-500 font-mono-num">
                      {pm.count} {pm.count === 1 ? 'transaction' : 'transactions'} ·{' '}
                      {pm.share.toFixed(1)}%
                    </p>
                  </div>
                  <p className="text-base font-bold text-slate-900 font-mono-num">
                    {formatINR(pm.amount)}
                  </p>
                </div>
                <div className="w-full h-2 bg-white rounded-full overflow-hidden border border-slate-200/70">
                  <div
                    className="h-full bg-emerald-600 rounded-full"
                    style={{ width: `${pm.share}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Category-wise Summary Table */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5 overflow-x-auto">
        <h2 className="text-base font-semibold text-slate-900 mb-4">
          Category-wise Detailed Summary
        </h2>
        {byCategory.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">No expenses to tabulate.</p>
        ) : (
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                <th className="pb-2.5 pr-4">Category</th>
                <th className="pb-2.5 px-3 text-right">Entries</th>
                <th className="pb-2.5 px-3 text-right">Share</th>
                <th className="pb-2.5 pl-3 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {byCategory.map((row) => (
                <tr key={row.id}>
                  <td className="py-3 pr-4 font-medium text-slate-900">
                    <span className="inline-flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: row.color }}
                      />
                      {row.name}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-right text-slate-600 font-mono-num">{row.count}</td>
                  <td className="py-3 px-3 text-right text-slate-600 font-mono-num">
                    {row.share.toFixed(1)}%
                  </td>
                  <td className="py-3 pl-3 text-right font-semibold text-slate-900 font-mono-num">
                    {formatINR(row.amount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
