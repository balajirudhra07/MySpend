import { useMemo, useState } from 'react';
import { Pencil, ReceiptText, Search, Trash2, X } from 'lucide-react';
import type { Category, Expense, PaymentMethod } from '../types/expense';
import { formatDateDDMMYYYY, formatINR } from '../utils/format';
import { CategoryIcon } from './CategoryIcon';

interface TransactionsViewProps {
  expenses: Expense[];
  categories: Category[];
  onEditExpense: (expense: Expense) => void;
  onDeleteExpense: (expenseId: string) => Promise<void>;
}

const PAYMENT_FILTER_OPTIONS: ('All' | PaymentMethod)[] = ['All', 'UPI', 'Cash', 'Card'];

export function TransactionsView({
  expenses,
  categories,
  onEditExpense,
  onDeleteExpense,
}: TransactionsViewProps) {
  const [searchShop, setSearchShop] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');
  const [selectedPayment, setSelectedPayment] = useState<'All' | PaymentMethod>('All');
  const [confirmDeleteExp, setConfirmDeleteExp] = useState<Expense | null>(null);
  const [deleting, setDeleting] = useState(false);

  const categoryMap = useMemo(() => {
    const map = new Map<string, Category>();
    for (const c of categories) map.set(c.id, c);
    return map;
  }, [categories]);

  const filtered = useMemo(() => {
    const q = searchShop.trim().toLowerCase();
    return expenses.filter((exp) => {
      if (q) {
        const matchShop = exp.shopName.toLowerCase().includes(q);
        const matchDesc = (exp.description || '').toLowerCase().includes(q);
        if (!matchShop && !matchDesc) return false;
      }
      if (selectedCategoryId !== 'all' && exp.categoryId !== selectedCategoryId) {
        return false;
      }
      if (selectedPayment !== 'All' && exp.paymentMethod !== selectedPayment) {
        return false;
      }
      return true;
    });
  }, [expenses, searchShop, selectedCategoryId, selectedPayment]);

  const groupedByDate = useMemo(() => {
    const groups = new Map<string, { date: string; total: number; items: Expense[] }>();
    for (const exp of filtered) {
      const existing = groups.get(exp.date) || { date: exp.date, total: 0, items: [] };
      existing.total += exp.amount;
      existing.items.push(exp);
      groups.set(exp.date, existing);
    }
    return Array.from(groups.values()).sort((a, b) => b.date.localeCompare(a.date));
  }, [filtered]);

  const filteredTotal = useMemo(
    () => filtered.reduce((sum, e) => sum + e.amount, 0),
    [filtered]
  );

  const hasActiveFilters =
    searchShop.trim() !== '' || selectedCategoryId !== 'all' || selectedPayment !== 'All';

  const handleConfirmDelete = async () => {
    if (!confirmDeleteExp) return;
    setDeleting(true);
    try {
      await onDeleteExpense(confirmDeleteExp.id);
      setConfirmDeleteExp(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Search and Filters */}
      <section className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Search by shop name or notes..."
              value={searchShop}
              onChange={(e) => setSearchShop(e.target.value)}
              className="w-full min-h-[44px] pl-10 pr-9 py-2 rounded-xl border border-slate-200 focus:border-emerald-600 outline-none text-sm text-slate-900"
            />
            {searchShop && (
              <button
                type="button"
                onClick={() => setSearchShop('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-slate-400 hover:text-slate-700"
                aria-label="Clear search"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <select
            aria-label="Filter by category"
            value={selectedCategoryId}
            onChange={(e) => setSelectedCategoryId(e.target.value)}
            className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-700 focus:border-emerald-600 outline-none sm:w-52"
          >
            <option value="all">All Categories</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
            {PAYMENT_FILTER_OPTIONS.map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => setSelectedPayment(opt)}
                className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  selectedPayment === opt
                    ? 'bg-white text-emerald-800 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3 text-xs text-slate-600 font-mono-num">
            <span>
              {filtered.length} {filtered.length === 1 ? 'entry' : 'entries'} ·{' '}
              <strong className="text-slate-900">{formatINR(filteredTotal)}</strong>
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearchShop('');
                  setSelectedCategoryId('all');
                  setSelectedPayment('All');
                }}
                className="text-emerald-700 font-semibold hover:underline"
              >
                Reset
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Date-wise Expense List */}
      {groupedByDate.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 py-14 px-6 text-center">
          <ReceiptText className="w-9 h-9 text-slate-300 mx-auto mb-2.5" />
          <p className="text-sm font-semibold text-slate-800">
            {hasActiveFilters ? 'No matching transactions' : 'No expenses recorded yet'}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {hasActiveFilters
              ? 'Try clearing your search or category/payment filters.'
              : 'Use the Add Expense tab to log your first purchase.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {groupedByDate.map((group) => (
            <section
              key={group.date}
              className="bg-white rounded-2xl border border-slate-200 overflow-hidden"
            >
              <div className="px-4 sm:px-5 py-3 bg-slate-50 border-b border-slate-100 flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-slate-700 font-mono-num">
                  {formatDateDDMMYYYY(group.date)}
                </h3>
                <span className="text-xs font-bold text-slate-900 font-mono-num">
                  {formatINR(group.total)}
                </span>
              </div>

              <div className="divide-y divide-slate-100">
                {group.items.map((exp) => {
                  const cat = categoryMap.get(exp.categoryId);
                  const color = cat?.color || '#16a34a';
                  return (
                    <div
                      key={exp.id}
                      className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 text-white"
                          style={{ backgroundColor: color }}
                        >
                          <CategoryIcon name={cat?.icon || 'Tag'} className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 truncate">
                            {exp.shopName}
                          </p>
                          <p className="text-xs text-slate-500 truncate mt-0.5">
                            {exp.categoryName}
                            <span aria-hidden="true"> · </span>
                            {exp.paymentMethod}
                            {exp.description ? (
                              <>
                                <span aria-hidden="true"> · </span>
                                <span>{exp.description}</span>
                              </>
                            ) : null}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                        <span className="text-sm font-bold text-slate-900 font-mono-num mr-1">
                          {formatINR(exp.amount)}
                        </span>
                        <button
                          type="button"
                          onClick={() => onEditExpense(exp)}
                          className="min-h-[44px] min-w-[44px] rounded-xl text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 flex items-center justify-center transition-colors"
                          aria-label={`Edit ${exp.shopName}`}
                          title="Edit"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteExp(exp)}
                          className="min-h-[44px] min-w-[44px] rounded-xl text-slate-500 hover:text-red-700 hover:bg-red-50 flex items-center justify-center transition-colors"
                          aria-label={`Delete ${exp.shopName}`}
                          title="Delete"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {confirmDeleteExp && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 max-w-sm w-full p-6 shadow-xl">
            <h3 className="text-base font-bold text-slate-900">Delete Transaction?</h3>
            <p className="text-sm text-slate-600 mt-1.5">
              Remove <strong className="text-slate-900">{confirmDeleteExp.shopName}</strong> (
              <span className="font-mono-num">{formatINR(confirmDeleteExp.amount)}</span> on{' '}
              <span className="font-mono-num">{formatDateDDMMYYYY(confirmDeleteExp.date)}</span>)?
            </p>
            <div className="flex items-center gap-3 mt-5">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setConfirmDeleteExp(null)}
                className="flex-1 min-h-[44px] rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="flex-1 min-h-[44px] rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-sm font-semibold"
              >
                {deleting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
