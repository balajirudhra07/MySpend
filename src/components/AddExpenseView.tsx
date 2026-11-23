import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Check, Plus, Sparkles, Store, X } from 'lucide-react';
import { CUSTOM_CATEGORY_ICONS, CUSTOM_CATEGORY_PALETTE } from '../constants/defaults';
import { SCHEMA_LIMITS, type Category, type Expense, type Merchant, type PaymentMethod } from '../types/expense';
import { formatDateDDMMYYYY, formatINR, getTodayISO, normalizeMerchantName } from '../utils/format';
import { CategoryIcon } from './CategoryIcon';

interface AddExpenseViewProps {
  categories: Category[];
  merchants: Merchant[];
  editingExpense: Expense | null;
  onSaveExpense: (payload: {
    id?: string;
    amount: number;
    date: string;
    categoryId: string;
    categoryName: string;
    shopName: string;
    paymentMethod: PaymentMethod;
    description: string;
  }) => Promise<void>;
  onAddCategory: (name: string, icon: string, color: string) => Promise<Category>;
  onCancelEdit: () => void;
}

const PAYMENT_METHODS: PaymentMethod[] = ['UPI', 'Cash', 'Card'];
const QUICK_AMOUNTS = [50, 100, 250, 500, 1000];

export function AddExpenseView({
  categories,
  merchants,
  editingExpense,
  onSaveExpense,
  onAddCategory,
  onCancelEdit,
}: AddExpenseViewProps) {
  const [amountStr, setAmountStr] = useState('');
  const [dateIso, setDateIso] = useState(getTodayISO());
  const [shopName, setShopName] = useState('');
  const [categoryId, setCategoryId] = useState(categories[0]?.id || 'cat_grocery');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI');
  const [description, setDescription] = useState('');
  const [autoMatchedNote, setAutoMatchedNote] = useState<string | null>(null);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [manualCategoryLock, setManualCategoryLock] = useState(false);

  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Inline custom category modal state
  const [showNewCatModal, setShowNewCatModal] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatIcon, setNewCatIcon] = useState(CUSTOM_CATEGORY_ICONS[0]);
  const [newCatColor, setNewCatColor] = useState(CUSTOM_CATEGORY_PALETTE[0]);
  const [savingCat, setSavingCat] = useState(false);

  useEffect(() => {
    if (editingExpense) {
      setAmountStr(String(editingExpense.amount));
      setDateIso(editingExpense.date);
      setShopName(editingExpense.shopName);
      setCategoryId(editingExpense.categoryId);
      setPaymentMethod(editingExpense.paymentMethod);
      setDescription(editingExpense.description || '');
      setManualCategoryLock(true);
      setAutoMatchedNote(null);
      setFormError(null);
    } else {
      setAmountStr('');
      setDateIso(getTodayISO());
      setShopName('');
      setCategoryId(categories[0]?.id || 'cat_grocery');
      setPaymentMethod('UPI');
      setDescription('');
      setManualCategoryLock(false);
      setAutoMatchedNote(null);
    }
  }, [editingExpense, categories]);

  const matchingMerchants = useMemo(() => {
    const q = normalizeMerchantName(shopName);
    if (!q) return merchants.slice(0, 6);
    return merchants
      .filter((m) => m.normalizedName.includes(q))
      .slice(0, 6);
  }, [shopName, merchants]);

  const handleShopNameChange = (val: string) => {
    setShopName(val.slice(0, SCHEMA_LIMITS.SHOP_NAME_MAX));
    setShowSuggestions(true);
    setSuccessMsg(null);

    if (!manualCategoryLock) {
      const normalized = normalizeMerchantName(val);
      const exact = merchants.find((m) => m.normalizedName === normalized);
      if (exact) {
        const exists = categories.find((c) => c.id === exact.categoryId);
        if (exists) {
          setCategoryId(exists.id);
          setAutoMatchedNote(`Suggested "${exists.name}" for ${exact.name}`);
          return;
        }
      }
      setAutoMatchedNote(null);
    }
  };

  const handleSelectMerchantSuggestion = (merchant: Merchant) => {
    setShopName(merchant.name);
    setShowSuggestions(false);
    const cat = categories.find((c) => c.id === merchant.categoryId);
    if (cat) {
      setCategoryId(cat.id);
      setManualCategoryLock(false);
      setAutoMatchedNote(`Auto-selected "${cat.name}" from saved shop ${merchant.name}`);
    }
  };

  const handleSelectCategory = (id: string) => {
    setCategoryId(id);
    setManualCategoryLock(true);
    setAutoMatchedNote(null);
  };

  const handleQuickAddAmount = (delta: number) => {
    const current = parseFloat(amountStr) || 0;
    const next = Math.min(current + delta, SCHEMA_LIMITS.AMOUNT_MAX);
    setAmountStr(String(next));
  };

  const handleCreateCustomCategory = async () => {
    const trimmed = newCatName.trim();
    if (!trimmed) return;
    setSavingCat(true);
    try {
      const created = await onAddCategory(trimmed, newCatIcon, newCatColor);
      setCategoryId(created.id);
      setManualCategoryLock(true);
      setNewCatName('');
      setShowNewCatModal(false);
    } finally {
      setSavingCat(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSuccessMsg(null);

    const parsedAmount = Number(amountStr);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setFormError('Please enter a valid amount greater than ₹0.');
      return;
    }
    if (!SCHEMA_LIMITS.DATE_PATTERN.test(dateIso)) {
      setFormError('Please choose a valid expense date.');
      return;
    }
    const cleanShop = shopName.trim();
    if (!cleanShop) {
      setFormError('Please enter a shop or merchant name.');
      return;
    }
    const selectedCategory = categories.find((c) => c.id === categoryId) || categories[0];
    if (!selectedCategory) {
      setFormError('Please select an expense category.');
      return;
    }

    setSaving(true);
    try {
      await onSaveExpense({
        id: editingExpense?.id,
        amount: Math.round(parsedAmount * 100) / 100,
        date: dateIso,
        categoryId: selectedCategory.id,
        categoryName: selectedCategory.name,
        shopName: cleanShop,
        paymentMethod,
        description: description.trim().slice(0, SCHEMA_LIMITS.DESCRIPTION_MAX),
      });

      if (!editingExpense) {
        setSuccessMsg(`Saved ${formatINR(parsedAmount)} at ${cleanShop}`);
        setAmountStr('');
        setShopName('');
        setDescription('');
        setManualCategoryLock(false);
        setAutoMatchedNote(null);
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save expense.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto">
      <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-7">
        <div className="flex items-center justify-between gap-3 mb-6">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              {editingExpense ? 'Edit Expense' : 'Record New Expense'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Fast entry in Indian Rupees (₹) · Dates displayed as DD-MM-YYYY
            </p>
          </div>
          {editingExpense && (
            <button
              type="button"
              onClick={onCancelEdit}
              className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel Edit
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Amount (₹) */}
          <div>
            <label htmlFor="expense-amount" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Amount (₹)
            </label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-2xl font-bold text-emerald-700">
                ₹
              </span>
              <input
                id="expense-amount"
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0.01"
                max={SCHEMA_LIMITS.AMOUNT_MAX}
                required
                placeholder="0"
                value={amountStr}
                onChange={(e) => {
                  setAmountStr(e.target.value);
                  setSuccessMsg(null);
                }}
                className="w-full pl-11 pr-4 py-3.5 rounded-2xl border border-slate-200 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 outline-none text-2xl font-bold text-slate-900 font-mono-num"
              />
            </div>
            <div className="flex flex-wrap gap-2 mt-2">
              {QUICK_AMOUNTS.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => handleQuickAddAmount(amt)}
                  className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-emerald-50 hover:text-emerald-800 text-xs font-medium text-slate-700 font-mono-num transition-colors min-h-[36px]"
                >
                  +₹{amt}
                </button>
              ))}
            </div>
          </div>

          {/* Date & Payment Method Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="expense-date" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Date ({formatDateDDMMYYYY(dateIso)})
              </label>
              <input
                id="expense-date"
                type="date"
                required
                value={dateIso}
                onChange={(e) => setDateIso(e.target.value)}
                className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 outline-none text-sm font-medium text-slate-900 font-mono-num"
              />
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                Payment Method
              </span>
              <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-xl">
                {PAYMENT_METHODS.map((method) => {
                  const active = paymentMethod === method;
                  return (
                    <button
                      key={method}
                      type="button"
                      onClick={() => setPaymentMethod(method)}
                      className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors ${
                        active
                          ? 'bg-emerald-700 text-white shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {method}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Shop / Merchant Name with Smart Recognition */}
          <div className="relative">
            <label htmlFor="expense-shop" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Shop / Merchant Name
            </label>
            <div className="relative">
              <Store className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="expense-shop"
                type="text"
                required
                maxLength={SCHEMA_LIMITS.SHOP_NAME_MAX}
                placeholder="e.g. D-Mart, Indian Oil, Aavin, Local Kirana"
                value={shopName}
                onFocus={() => setShowSuggestions(true)}
                onBlur={() => setTimeout(() => setShowSuggestions(false), 160)}
                onChange={(e) => handleShopNameChange(e.target.value)}
                className="w-full min-h-[46px] pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 outline-none text-sm text-slate-900"
              />
            </div>

            {showSuggestions && matchingMerchants.length > 0 && (
              <div className="absolute z-20 left-0 right-0 mt-1.5 bg-white border border-slate-200 rounded-2xl shadow-lg overflow-hidden max-h-56 overflow-y-auto">
                <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-100 text-[11px] font-medium text-slate-500">
                  Saved Shops (auto-selects category)
                </div>
                {matchingMerchants.map((mer) => (
                  <button
                    key={mer.id}
                    type="button"
                    onMouseDown={() => handleSelectMerchantSuggestion(mer)}
                    className="w-full px-3.5 py-2.5 flex items-center justify-between text-left hover:bg-emerald-50/70 transition-colors min-h-[44px]"
                  >
                    <span className="text-sm font-medium text-slate-900">{mer.name}</span>
                    <span className="text-xs text-emerald-700 font-medium">{mer.categoryName}</span>
                  </button>
                ))}
              </div>
            )}

            {autoMatchedNote && (
              <p className="mt-1.5 inline-flex items-center gap-1.5 text-xs text-emerald-700 font-medium">
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                {autoMatchedNote}
              </p>
            )}
          </div>

          {/* Expense Category Grid + Add Custom */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <label className="text-xs font-semibold text-slate-700">Expense Category</label>
              <button
                type="button"
                onClick={() => setShowNewCatModal(true)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:text-emerald-800 py-1 px-2"
              >
                <Plus className="w-3.5 h-3.5" />
                Custom Category
              </button>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-[250px] overflow-y-auto pr-0.5">
              {categories.map((cat) => {
                const selected = categoryId === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => handleSelectCategory(cat.id)}
                    className={`min-h-[48px] px-2.5 py-2 rounded-xl border text-left flex items-center gap-2 transition-colors ${
                      selected
                        ? 'border-emerald-700 bg-emerald-50 text-emerald-950'
                        : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <span
                      className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 text-white"
                      style={{ backgroundColor: cat.color }}
                    >
                      <CategoryIcon name={cat.icon} className="w-3.5 h-3.5" />
                    </span>
                    <span className="text-xs font-medium truncate">{cat.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Optional Description */}
          <div>
            <label htmlFor="expense-desc" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Description (Optional)
            </label>
            <input
              id="expense-desc"
              type="text"
              maxLength={SCHEMA_LIMITS.DESCRIPTION_MAX}
              placeholder="e.g. Monthly rice & oil, morning milk packet"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 outline-none text-sm text-slate-900"
            />
          </div>

          {formError && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
              {formError}
            </div>
          )}

          {successMsg && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 font-medium flex items-center gap-2">
              <Check className="w-4 h-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white font-semibold text-sm transition-colors shadow-sm"
          >
            {saving
              ? 'Saving...'
              : editingExpense
              ? 'Update Expense'
              : 'Save Expense'}
          </button>
        </form>
      </div>

      {/* Inline Custom Category Modal */}
      {showNewCatModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 max-w-sm w-full p-5 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-900">Add Custom Category</h3>
              <button
                type="button"
                onClick={() => setShowNewCatModal(false)}
                className="w-9 h-9 rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Category Name
                </label>
                <input
                  type="text"
                  maxLength={SCHEMA_LIMITS.CATEGORY_NAME_MAX}
                  placeholder="e.g. Tuition, Pet Care, Gym"
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 focus:border-emerald-600 outline-none text-sm"
                />
              </div>
              <div>
                <span className="block text-xs font-semibold text-slate-700 mb-1.5">Color</span>
                <div className="flex flex-wrap gap-2">
                  {CUSTOM_CATEGORY_PALETTE.map((col) => (
                    <button
                      key={col}
                      type="button"
                      onClick={() => setNewCatColor(col)}
                      className={`w-8 h-8 rounded-full border-2 transition-transform ${
                        newCatColor === col ? 'border-slate-900 scale-110' : 'border-transparent'
                      }`}
                      style={{ backgroundColor: col }}
                      aria-label={`Select color ${col}`}
                    />
                  ))}
                </div>
              </div>
              <div>
                <span className="block text-xs font-semibold text-slate-700 mb-1.5">Icon</span>
                <div className="flex flex-wrap gap-2">
                  {CUSTOM_CATEGORY_ICONS.map((ic) => (
                    <button
                      key={ic}
                      type="button"
                      onClick={() => setNewCatIcon(ic)}
                      className={`w-10 h-10 rounded-xl border flex items-center justify-center ${
                        newCatIcon === ic
                          ? 'border-emerald-700 bg-emerald-50 text-emerald-800'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <CategoryIcon name={ic} className="w-4 h-4" />
                    </button>
                  ))}
                </div>
              </div>
              <button
                type="button"
                disabled={savingCat || !newCatName.trim()}
                onClick={handleCreateCustomCategory}
                className="w-full min-h-[44px] rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-sm font-semibold"
              >
                {savingCat ? 'Creating...' : 'Create Category'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
