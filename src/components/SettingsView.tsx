import { useState, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Database,
  LogIn,
  LogOut,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { CUSTOM_CATEGORY_ICONS, CUSTOM_CATEGORY_PALETTE } from '../constants/defaults';
import {
  SCHEMA_LIMITS,
  type BudgetStatus,
  type Category,
  type Merchant,
} from '../types/expense';
import { formatINR, formatMonthYear, getMonthKey, getTodayISO } from '../utils/format';
import { CategoryIcon } from './CategoryIcon';

interface SettingsViewProps {
  user: User | null;
  storageMode: 'cloud' | 'local';
  sqliteReady: boolean;
  categories: Category[];
  merchants: Merchant[];
  budgetStatuses: BudgetStatus[];
  onSignInGoogle: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onSaveBudget: (category: Category, limitAmount: number) => Promise<void>;
  onDeleteBudget: (budgetId: string) => Promise<void>;
  onAddCategory: (name: string, icon: string, color: string) => Promise<Category>;
  onDeleteCategory: (categoryId: string) => Promise<void>;
  onSaveMerchantRule: (shopName: string, category: Category) => Promise<void>;
}

export function SettingsView({
  user,
  storageMode,
  sqliteReady,
  categories,
  merchants,
  budgetStatuses,
  onSignInGoogle,
  onSignOut,
  onSaveBudget,
  onDeleteBudget,
  onAddCategory,
  onDeleteCategory,
  onSaveMerchantRule,
}: SettingsViewProps) {
  const currentMonthLabel = formatMonthYear(getMonthKey(getTodayISO()));

  // Budget form state
  const [budgetCatId, setBudgetCatId] = useState(categories[0]?.id || 'cat_grocery');
  const [budgetLimitStr, setBudgetLimitStr] = useState('');
  const [savingBudget, setSavingBudget] = useState(false);

  // Custom category form state
  const [catName, setCatName] = useState('');
  const [catIcon, setCatIcon] = useState(CUSTOM_CATEGORY_ICONS[0]);
  const [catColor, setCatColor] = useState(CUSTOM_CATEGORY_PALETTE[0]);
  const [savingCat, setSavingCat] = useState(false);

  // Smart shop rule form state
  const [ruleShop, setRuleShop] = useState('');
  const [ruleCatId, setRuleCatId] = useState(categories[0]?.id || 'cat_grocery');
  const [savingRule, setSavingRule] = useState(false);

  const handleBudgetSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const limit = Number(budgetLimitStr);
    const cat = categories.find((c) => c.id === budgetCatId);
    if (!cat || !Number.isFinite(limit) || limit <= 0) return;
    setSavingBudget(true);
    try {
      await onSaveBudget(cat, Math.round(limit * 100) / 100);
      setBudgetLimitStr('');
    } finally {
      setSavingBudget(false);
    }
  };

  const handleCategorySubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;
    setSavingCat(true);
    try {
      await onAddCategory(catName.trim(), catIcon, catColor);
      setCatName('');
    } finally {
      setSavingCat(false);
    }
  };

  const handleMerchantRuleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cat = categories.find((c) => c.id === ruleCatId);
    if (!cat || !ruleShop.trim()) return;
    setSavingRule(true);
    try {
      await onSaveMerchantRule(ruleShop.trim(), cat);
      setRuleShop('');
    } finally {
      setSavingRule(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Account & Storage Persistence */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                {user ? user.displayName || user.email : 'Local SQLite Mode'}
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                {user
                  ? `${user.email} · Synced with Cloud Firestore & Local SQLite`
                  : 'Stored in local SQLite database. Sign in with Google for Cloud Firestore sync.'}
              </p>
              <p className="text-xs text-emerald-700 font-medium mt-1">
                Storage: {storageMode === 'cloud' ? 'Cloud Firestore + Local SQLite' : 'Local SQLite'}
                {sqliteReady ? ' (SQLite Ready)' : ''}
              </p>
            </div>
          </div>

          {user ? (
            <button
              type="button"
              onClick={onSignOut}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center justify-center gap-2 shrink-0"
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignInGoogle}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 shrink-0"
            >
              <LogIn className="w-4 h-4" />
              Sign in with Google
            </button>
          )}
        </div>
      </section>

      {/* Monthly Budget Management */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-5">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Monthly Category Budgets</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Track spending limits for {currentMonthLabel} · Alerts trigger at 80% used and when exceeded
          </p>
        </div>

        <form onSubmit={handleBudgetSubmit} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <select
            aria-label="Select category for budget"
            value={budgetCatId}
            onChange={(e) => setBudgetCatId(e.target.value)}
            className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-800 outline-none focus:border-emerald-600"
          >
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>

          <input
            type="number"
            min="1"
            step="1"
            max={SCHEMA_LIMITS.AMOUNT_MAX}
            required
            placeholder="Monthly limit (₹)"
            value={budgetLimitStr}
            onChange={(e) => setBudgetLimitStr(e.target.value)}
            className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm font-mono-num text-slate-900 outline-none focus:border-emerald-600"
          />

          <button
            type="submit"
            disabled={savingBudget}
            className="min-h-[44px] px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-sm font-semibold"
          >
            {savingBudget ? 'Saving...' : 'Set Budget'}
          </button>
        </form>

        {budgetStatuses.length === 0 ? (
          <p className="text-xs text-slate-500 py-4 text-center border-t border-slate-100">
            No monthly budgets configured yet. Select a category above to set a limit.
          </p>
        ) : (
          <div className="space-y-3 pt-2 border-t border-slate-100">
            {budgetStatuses.map((status) => {
              const isExceeded = status.state === 'exceeded';
              const isWarning = status.state === 'warning';
              return (
                <div
                  key={status.budget.id}
                  className="p-4 rounded-xl border border-slate-200 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        {status.budget.categoryName}
                      </p>
                      <p className="text-xs text-slate-500 font-mono-num">
                        Limit: {formatINR(status.budget.limitAmount, false)} · Spent:{' '}
                        {formatINR(status.spent, false)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-semibold font-mono-num ${
                          isExceeded
                            ? 'text-red-700'
                            : isWarning
                            ? 'text-amber-800'
                            : 'text-emerald-700'
                        }`}
                      >
                        {isExceeded ? (
                          <AlertCircle className="w-3.5 h-3.5" />
                        ) : isWarning ? (
                          <AlertTriangle className="w-3.5 h-3.5" />
                        ) : (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        )}
                        {status.percentUsed.toFixed(0)}%{' '}
                        {isExceeded ? 'Exceeded' : isWarning ? 'Warning' : 'On Track'}
                      </span>
                      <button
                        type="button"
                        onClick={() => onDeleteBudget(status.budget.id)}
                        className="min-h-[36px] min-w-[36px] rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 flex items-center justify-center"
                        aria-label={`Delete budget for ${status.budget.categoryName}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        isExceeded
                          ? 'bg-red-600'
                          : isWarning
                          ? 'bg-amber-500'
                          : 'bg-emerald-600'
                      }`}
                      style={{ width: `${Math.min(status.percentUsed, 100)}%` }}
                    />
                  </div>

                  <p className="text-xs text-slate-600 font-mono-num">
                    {isExceeded
                      ? `Budget exceeded by ${formatINR(Math.abs(status.remaining), false)}`
                      : `Remaining balance: ${formatINR(status.remaining, false)}`}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Custom Categories & Smart Shop Recognition */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Categories */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Expense Categories</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              18 predefined categories plus your custom categories
            </p>
          </div>

          <form onSubmit={handleCategorySubmit} className="space-y-3">
            <div className="flex gap-2">
              <input
                type="text"
                maxLength={SCHEMA_LIMITS.CATEGORY_NAME_MAX}
                required
                placeholder="New custom category name"
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                className="flex-1 min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm outline-none focus:border-emerald-600"
              />
              <button
                type="submit"
                disabled={savingCat || !catName.trim()}
                className="min-h-[44px] px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                Add
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {CUSTOM_CATEGORY_PALETTE.map((col) => (
                <button
                  key={col}
                  type="button"
                  onClick={() => setCatColor(col)}
                  className={`w-6 h-6 rounded-full border-2 ${
                    catColor === col ? 'border-slate-900 scale-110' : 'border-transparent'
                  }`}
                  style={{ backgroundColor: col }}
                  aria-label={`Color ${col}`}
                />
              ))}
              <span className="text-slate-300 mx-1">|</span>
              {CUSTOM_CATEGORY_ICONS.slice(0, 5).map((ic) => (
                <button
                  key={ic}
                  type="button"
                  onClick={() => setCatIcon(ic)}
                  className={`w-8 h-8 rounded-lg border flex items-center justify-center ${
                    catIcon === ic
                      ? 'border-emerald-700 bg-emerald-50 text-emerald-800'
                      : 'border-slate-200 text-slate-500'
                  }`}
                >
                  <CategoryIcon name={ic} className="w-3.5 h-3.5" />
                </button>
              ))}
            </div>
          </form>

          <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 border-t border-slate-100 pt-2">
            {categories.map((cat) => (
              <div key={cat.id} className="py-2.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-7 h-7 rounded-lg flex items-center justify-center text-white shrink-0"
                    style={{ backgroundColor: cat.color }}
                  >
                    <CategoryIcon name={cat.icon} className="w-3.5 h-3.5" />
                  </span>
                  <span className="text-sm font-medium text-slate-800 truncate">{cat.name}</span>
                  <span className="text-[11px] text-slate-400">
                    {cat.isCustom ? 'Custom' : 'Default'}
                  </span>
                </div>
                {cat.isCustom && (
                  <button
                    type="button"
                    onClick={() => onDeleteCategory(cat.id)}
                    className="min-h-[36px] min-w-[36px] rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 flex items-center justify-center"
                    aria-label={`Delete category ${cat.name}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Smart Shop Recognition Rules */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <div className="flex items-start gap-2">
            <Sparkles className="w-5 h-5 text-emerald-700 mt-0.5 shrink-0" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">Smart Shop Recognition</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Automatically suggests categories when you enter familiar shop names
              </p>
            </div>
          </div>

          <form onSubmit={handleMerchantRuleSubmit} className="space-y-2.5">
            <input
              type="text"
              maxLength={SCHEMA_LIMITS.SHOP_NAME_MAX}
              required
              placeholder="Shop name (e.g. Nilgiris, Shell)"
              value={ruleShop}
              onChange={(e) => setRuleShop(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm outline-none focus:border-emerald-600"
            />
            <div className="flex gap-2">
              <select
                aria-label="Select category for shop rule"
                value={ruleCatId}
                onChange={(e) => setRuleCatId(e.target.value)}
                className="flex-1 min-h-[44px] px-3.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-800 outline-none focus:border-emerald-600"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                disabled={savingRule || !ruleShop.trim()}
                className="min-h-[44px] px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-sm font-semibold"
              >
                Save Rule
              </button>
            </div>
          </form>

          <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 border-t border-slate-100 pt-2">
            {merchants.map((mer) => (
              <div key={mer.id} className="py-2.5 flex items-center justify-between gap-2 text-sm">
                <span className="font-medium text-slate-900 truncate">{mer.name}</span>
                <span className="text-xs text-emerald-700 font-medium shrink-0">
                  → {mer.categoryName}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
