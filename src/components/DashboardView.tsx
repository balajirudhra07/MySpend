import { useMemo } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowUpRight,
  Plus,
  ReceiptText,
  TrendingUp,
} from 'lucide-react';
import type { BudgetStatus, Category, Expense, NavTab } from '../types/expense';
import {
  formatDateDDMMYYYY,
  formatINR,
  formatMonthShort,
  formatMonthYear,
  getMonthKey,
  getTodayISO,
  getYearKey,
} from '../utils/format';
import { CategoryIcon } from './CategoryIcon';
import { CategoryPieChart, MonthlyBarChart, type BarDatum, type PieSlice } from './Charts';

interface DashboardViewProps {
  expenses: Expense[];
  categories: Category[];
  budgetStatuses: BudgetStatus[];
  onNavigate: (tab: NavTab) => void;
  onEditExpense: (expense: Expense) => void;
}

export function DashboardView({
  expenses,
  categories,
  budgetStatuses,
  onNavigate,
  onEditExpense,
}: DashboardViewProps) {
  const todayIso = getTodayISO();
  const currentMonthKey = getMonthKey(todayIso);
  const currentYearKey = getYearKey(todayIso);

  const categoryMap = useMemo(() => {
    const map = new Map<string, Category>();
    for (const c of categories) map.set(c.id, c);
    return map;
  }, [categories]);

  const totals = useMemo(() => {
    let todayTotal = 0;
    let monthTotal = 0;
    let yearTotal = 0;
    let todayCount = 0;
    let monthCount = 0;

    for (const exp of expenses) {
      if (exp.date === todayIso) {
        todayTotal += exp.amount;
        todayCount += 1;
      }
      if (getMonthKey(exp.date) === currentMonthKey) {
        monthTotal += exp.amount;
        monthCount += 1;
      }
      if (getYearKey(exp.date) === currentYearKey) {
        yearTotal += exp.amount;
      }
    }

    return { todayTotal, monthTotal, yearTotal, todayCount, monthCount };
  }, [expenses, todayIso, currentMonthKey, currentYearKey]);

  const monthExpenses = useMemo(
    () => expenses.filter((e) => getMonthKey(e.date) === currentMonthKey),
    [expenses, currentMonthKey]
  );

  const categorySlices: PieSlice[] = useMemo(() => {
    const source = monthExpenses.length > 0 ? monthExpenses : expenses;
    const grouped = new Map<string, { label: string; value: number; color: string; count: number }>();

    for (const exp of source) {
      const cat = categoryMap.get(exp.categoryId);
      const color = cat?.color || '#16a34a';
      const label = cat?.name || exp.categoryName;
      const prev = grouped.get(exp.categoryId) || { label, value: 0, color, count: 0 };
      prev.value += exp.amount;
      prev.count += 1;
      grouped.set(exp.categoryId, prev);
    }

    return Array.from(grouped.entries())
      .map(([id, data]) => ({ id, ...data }))
      .sort((a, b) => b.value - a.value);
  }, [monthExpenses, expenses, categoryMap]);

  const highestCategory = categorySlices[0] ?? null;
  const pieTotal = categorySlices.reduce((s, c) => s + c.value, 0);

  const monthlyTrendData: BarDatum[] = useMemo(() => {
    const sums = new Map<string, number>();
    for (const exp of expenses) {
      if (getYearKey(exp.date) === currentYearKey) {
        const mk = getMonthKey(exp.date);
        sums.set(mk, (sums.get(mk) || 0) + exp.amount);
      }
    }

    return Array.from({ length: 12 }, (_, idx) => {
      const mStr = String(idx + 1).padStart(2, '0');
      const mk = `${currentYearKey}-${mStr}`;
      return {
        key: mk,
        label: formatMonthShort(mk),
        value: sums.get(mk) || 0,
        highlight: mk === currentMonthKey,
      };
    });
  }, [expenses, currentYearKey, currentMonthKey]);

  const alertBudgets = useMemo(
    () => budgetStatuses.filter((b) => b.state === 'warning' || b.state === 'exceeded'),
    [budgetStatuses]
  );

  const recentTransactions = useMemo(() => expenses.slice(0, 6), [expenses]);

  return (
    <div className="space-y-6">
      {/* Top Hero Totals Row */}
      <section aria-label="Expense Summary" className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-emerald-700 text-white rounded-2xl p-5 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-emerald-100">Today&apos;s Spend</span>
            <span className="text-xs text-emerald-100 font-mono-num">
              {formatDateDDMMYYYY(todayIso)}
            </span>
          </div>
          <div className="mt-3">
            <p className="text-2xl sm:text-3xl font-bold tracking-tight font-mono-num">
              {formatINR(totals.todayTotal)}
            </p>
            <p className="text-xs text-emerald-100 mt-1">
              {totals.todayCount} {totals.todayCount === 1 ? 'transaction' : 'transactions'} today
            </p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500">Monthly Spend</span>
            <span className="text-xs text-slate-500">{formatMonthYear(currentMonthKey)}</span>
          </div>
          <div className="mt-3">
            <p className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 font-mono-num">
              {formatINR(totals.monthTotal)}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {totals.monthCount} {totals.monthCount === 1 ? 'transaction' : 'transactions'} this month
            </p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500">Yearly Spend</span>
            <span className="text-xs text-slate-500 font-mono-num">{currentYearKey}</span>
          </div>
          <div className="mt-3">
            <p className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 font-mono-num">
              {formatINR(totals.yearTotal)}
            </p>
            <p className="text-xs text-slate-500 mt-1">Cumulative spending in {currentYearKey}</p>
          </div>
        </div>
      </section>

      {/* Budget Alerts Banner (80% warning or Exceeded) */}
      {alertBudgets.length > 0 && (
        <section
          aria-label="Budget Alerts"
          className="bg-white rounded-2xl border border-amber-200 p-4 sm:p-5 space-y-3"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
              <h2 className="text-sm font-semibold text-slate-900">Monthly Budget Alerts</h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('settings')}
              className="text-xs font-medium text-emerald-700 hover:text-emerald-800 whitespace-nowrap"
            >
              Manage Budgets
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {alertBudgets.map((item) => {
              const isExceeded = item.state === 'exceeded';
              return (
                <div
                  key={item.budget.id}
                  className={`rounded-xl p-3 border ${
                    isExceeded
                      ? 'bg-red-50/70 border-red-200'
                      : 'bg-amber-50/70 border-amber-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="text-sm font-semibold text-slate-900">
                      {item.budget.categoryName}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-semibold font-mono-num ${
                        isExceeded ? 'text-red-700' : 'text-amber-800'
                      }`}
                    >
                      {isExceeded ? (
                        <AlertCircle className="w-3.5 h-3.5" />
                      ) : (
                        <AlertTriangle className="w-3.5 h-3.5" />
                      )}
                      {item.percentUsed.toFixed(0)}% {isExceeded ? 'Exceeded' : 'Used'}
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-white/80 rounded-full overflow-hidden mb-1.5">
                    <div
                      className={`h-full rounded-full ${isExceeded ? 'bg-red-600' : 'bg-amber-500'}`}
                      style={{ width: `${Math.min(item.percentUsed, 100)}%` }}
                    />
                  </div>
                  <p className="text-xs text-slate-600 font-mono-num">
                    {formatINR(item.spent, false)} of {formatINR(item.budget.limitAmount, false)}
                    {' · '}
                    {isExceeded
                      ? `Over by ${formatINR(Math.abs(item.remaining), false)}`
                      : `${formatINR(item.remaining, false)} left`}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Highest Spending Category Spotlight + Quick Action */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          {highestCategory ? (
            <>
              <div className="flex items-center gap-4">
                <div
                  className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 text-white"
                  style={{ backgroundColor: highestCategory.color }}
                >
                  <CategoryIcon
                    name={categoryMap.get(highestCategory.id)?.icon || 'Layers'}
                    className="w-6 h-6"
                  />
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500">
                    Highest Spending Category {monthExpenses.length > 0 ? `(${formatMonthYear(currentMonthKey)})` : '(Overall)'}
                  </p>
                  <h2 className="text-lg font-bold text-slate-900 mt-0.5">
                    {highestCategory.label}
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5 font-mono-num">
                    {highestCategory.count} {highestCategory.count === 1 ? 'expense' : 'expenses'}
                    {' · '}
                    {pieTotal > 0 ? `${((highestCategory.value / pieTotal) * 100).toFixed(1)}% of spending` : ''}
                  </p>
                </div>
              </div>
              <div className="sm:text-right">
                <p className="text-xl font-bold text-slate-900 font-mono-num">
                  {formatINR(highestCategory.value)}
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('reports')}
                  className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:text-emerald-800 mt-1"
                >
                  View full report
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </>
          ) : (
            <div className="flex items-center gap-3 text-slate-500">
              <TrendingUp className="w-5 h-5 text-emerald-700" />
              <div>
                <p className="text-sm font-semibold text-slate-900">No spending recorded yet</p>
                <p className="text-xs text-slate-500">
                  Add your first expense to reveal category insights and spending trends.
                </p>
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => onNavigate('add')}
          className="bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-2xl p-5 flex items-center justify-between text-left transition-colors min-h-[72px]"
        >
          <div>
            <p className="text-sm font-semibold text-emerald-900">Quick Add Expense</p>
            <p className="text-xs text-emerald-700 mt-0.5">
              Smart shop auto-categorization enabled
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-700 text-white flex items-center justify-center shrink-0">
            <Plus className="w-5 h-5" />
          </div>
        </button>
      </section>

      {/* Charts Row: Category Pie Chart + Monthly Spending Trends Bar Chart */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Category Breakdown</h2>
              <p className="text-xs text-slate-500">
                {monthExpenses.length > 0 ? formatMonthYear(currentMonthKey) : 'All recorded expenses'}
              </p>
            </div>
          </div>
          <CategoryPieChart
            slices={categorySlices}
            emptyLabel="Add expenses to visualize category spending."
          />
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Monthly Spending Trends</h2>
              <p className="text-xs text-slate-500">Year {currentYearKey} month-by-month comparison</p>
            </div>
          </div>
          <MonthlyBarChart
            data={monthlyTrendData}
            emptyLabel="Record expenses to view monthly spending trends."
          />
        </div>
      </section>

      {/* Recent Transactions */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5">
        <div className="flex items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Recent Transactions</h2>
            <p className="text-xs text-slate-500">Latest recorded daily expenses</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('transactions')}
            className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 whitespace-nowrap min-h-[36px] px-2"
          >
            View All ({expenses.length})
          </button>
        </div>

        {recentTransactions.length === 0 ? (
          <div className="py-10 text-center">
            <ReceiptText className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-medium text-slate-700">No transactions yet</p>
            <p className="text-xs text-slate-500 mt-1 mb-4">
              Start tracking daily expenses in ₹ with automatic shop recognition.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('add')}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-700 text-white text-sm font-medium hover:bg-emerald-800 transition-colors min-h-[44px]"
            >
              <Plus className="w-4 h-4" />
              Add First Expense
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {recentTransactions.map((exp) => {
              const cat = categoryMap.get(exp.categoryId);
              const color = cat?.color || '#16a34a';
              return (
                <button
                  key={exp.id}
                  type="button"
                  onClick={() => onEditExpense(exp)}
                  className="w-full py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50/80 rounded-xl px-2 -mx-2 transition-colors min-h-[58px]"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 text-white"
                      style={{ backgroundColor: color }}
                    >
                      <CategoryIcon name={cat?.icon || 'Tag'} className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">{exp.shopName}</p>
                      <p className="text-xs text-slate-500 truncate mt-0.5">
                        {exp.categoryName}
                        <span aria-hidden="true"> · </span>
                        {exp.paymentMethod}
                        <span aria-hidden="true"> · </span>
                        <span className="font-mono-num">{formatDateDDMMYYYY(exp.date)}</span>
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-bold text-slate-900 font-mono-num">
                      {formatINR(exp.amount)}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
