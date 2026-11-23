import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  IndianRupee,
  LayoutDashboard,
  ListOrdered,
  PieChart,
  PlusCircle,
  Settings,
} from 'lucide-react';
import { AddExpenseView } from './components/AddExpenseView';
import { AuthGate } from './components/AuthGate';
import { DashboardView } from './components/DashboardView';
import { ReportsView } from './components/ReportsView';
import { SettingsView } from './components/SettingsView';
import { TransactionsView } from './components/TransactionsView';
import { auth, googleProvider, testConnection } from './firebase';
import {
  createCategoryInFirestore,
  createExpenseInFirestore,
  deleteBudgetInFirestore,
  deleteCategoryInFirestore,
  deleteExpenseInFirestore,
  ensureUserProfileAndDefaults,
  subscribeUserCollections,
  syncLocalRecordsToFirestore,
  updateExpenseInFirestore,
  upsertBudgetInFirestore,
  upsertMerchantInFirestore,
} from './services/firestoreService';
import { sqliteStore } from './services/sqliteStore';
import type {
  Budget,
  BudgetStatus,
  Category,
  Expense,
  Merchant,
  NavTab,
  PaymentMethod,
} from './types/expense';
import { generateDocId, getMonthKey, getTodayISO, makeSafeId, normalizeMerchantName } from './utils/format';

const LOCAL_MODE_KEY = 'myspend_local_mode_enabled';

const NAV_ITEMS: { id: NavTab; label: string; shortLabel: string }[] = [
  { id: 'dashboard', label: 'Dashboard', shortLabel: 'Dashboard' },
  { id: 'transactions', label: 'Transactions', shortLabel: 'History' },
  { id: 'add', label: 'Add Expense', shortLabel: 'Add' },
  { id: 'reports', label: 'Reports', shortLabel: 'Reports' },
  { id: 'settings', label: 'Settings', shortLabel: 'Settings' },
];

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [localMode, setLocalMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(LOCAL_MODE_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [asyncError, setAsyncError] = useState<Error | null>(null);

  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);

  const [sqliteReady, setSqliteReady] = useState(false);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [merchants, setMerchants] = useState<Merchant[]>([]);
  const [budgets, setBudgets] = useState<Budget[]>([]);

  if (asyncError) {
    throw asyncError;
  }

  useEffect(() => {
    void testConnection();
  }, []);

  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return () => unsubAuth();
  }, []);

  // Load SQLite & subscribe to Cloud Firestore when authenticated
  useEffect(() => {
    if (!authReady) return;
    if (!user && !localMode) return;

    let cancelled = false;
    let unsubFirestore: (() => void) | undefined;

    const bootstrap = async () => {
      try {
        if (user) {
          // Check if any local guest data exists to migrate
          await sqliteStore.init('local_guest');
          const guestExpenses = sqliteStore.getAllExpenses();
          const guestCategories = sqliteStore.getAllCategories();
          const guestBudgets = sqliteStore.getAllBudgets();
          const guestMerchants = sqliteStore.getAllMerchants();

          // Switch SQLite store to authenticated user's namespace
          await sqliteStore.init(user.uid);
          if (!cancelled) {
            setSqliteReady(true);
            setExpenses(sqliteStore.getAllExpenses());
            setCategories(sqliteStore.getAllCategories());
            setMerchants(sqliteStore.getAllMerchants());
            setBudgets(sqliteStore.getAllBudgets());
          }

          await ensureUserProfileAndDefaults(user);

          if (guestExpenses.length > 0 || guestBudgets.length > 0) {
            await syncLocalRecordsToFirestore(user.uid, {
              expenses: guestExpenses,
              categories: guestCategories,
              budgets: guestBudgets,
              merchants: guestMerchants,
            });
            await sqliteStore.init('local_guest');
            await sqliteStore.replaceExpenses([]);
            await sqliteStore.replaceBudgets([]);
            await sqliteStore.init(user.uid);
          }

          if (cancelled) return;

          unsubFirestore = subscribeUserCollections(user.uid, {
            onExpenses: (list) => {
              setExpenses(list);
              void sqliteStore.replaceExpenses(list);
            },
            onCategories: (list) => {
              setCategories(list);
              void sqliteStore.replaceCategories(list);
            },
            onMerchants: (list) => {
              setMerchants(list);
              void sqliteStore.replaceMerchants(list);
            },
            onBudgets: (list) => {
              setBudgets(list);
              void sqliteStore.replaceBudgets(list);
            },
            onError: (err) => setAsyncError(err),
          });
        } else {
          await sqliteStore.init('local_guest');
          if (!cancelled) {
            setSqliteReady(true);
            setExpenses(sqliteStore.getAllExpenses());
            setCategories(sqliteStore.getAllCategories());
            setMerchants(sqliteStore.getAllMerchants());
            setBudgets(sqliteStore.getAllBudgets());
          }
        }
      } catch (err) {
        if (!cancelled) {
          setAsyncError(err instanceof Error ? err : new Error(String(err)));
        }
      }
    };

    void bootstrap();

    return () => {
      cancelled = true;
      if (unsubFirestore) unsubFirestore();
    };
  }, [authReady, user, localMode]);

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
      try {
        localStorage.removeItem(LOCAL_MODE_KEY);
      } catch {
        // ignore
      }
      setLocalMode(false);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Google Sign-In failed.');
    } finally {
      setSigningIn(false);
    }
  };

  const handleContinueLocal = () => {
    try {
      localStorage.setItem(LOCAL_MODE_KEY, '1');
    } catch {
      // ignore
    }
    setLocalMode(true);
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setExpenses([]);
    setCategories([]);
    setMerchants([]);
    setBudgets([]);
    setActiveTab('dashboard');
  };

  const activeUserId = user?.uid || 'local_guest';

  const handleSaveMerchantRule = useCallback(
    async (shopName: string, category: Category) => {
      const normalized = normalizeMerchantName(shopName);
      if (!normalized) return;

      const existing = merchants.find((m) => m.normalizedName === normalized);
      const now = Date.now();
      const docId = existing?.id || makeSafeId('mer', normalized);
      const nextMerchant: Merchant = {
        id: docId,
        userId: activeUserId,
        name: shopName.trim(),
        normalizedName: normalized,
        categoryId: category.id,
        categoryName: category.name,
        usageCount: existing ? existing.usageCount + 1 : 1,
        createdAtMs: existing?.createdAtMs ?? now,
        updatedAtMs: now,
      };

      await sqliteStore.upsertMerchant(nextMerchant);
      setMerchants((prev) => {
        const filtered = prev.filter((m) => m.id !== nextMerchant.id);
        return [nextMerchant, ...filtered].sort((a, b) => b.usageCount - a.usageCount);
      });

      if (user) {
        await upsertMerchantInFirestore(user.uid, {
          id: nextMerchant.id,
          name: nextMerchant.name,
          categoryId: nextMerchant.categoryId,
          categoryName: nextMerchant.categoryName,
          usageCount: nextMerchant.usageCount,
          isExisting: Boolean(existing),
        });
      }
    },
    [merchants, activeUserId, user]
  );

  const handleSaveExpense = async (payload: {
    id?: string;
    amount: number;
    date: string;
    categoryId: string;
    categoryName: string;
    shopName: string;
    paymentMethod: PaymentMethod;
    description: string;
  }) => {
    const now = Date.now();
    const isEdit = Boolean(payload.id);
    const id = payload.id || generateDocId('exp');
    const existingExp = isEdit ? expenses.find((e) => e.id === id) : undefined;

    const nextExp: Expense = {
      id,
      userId: activeUserId,
      amount: payload.amount,
      date: payload.date,
      categoryId: payload.categoryId,
      categoryName: payload.categoryName,
      shopName: payload.shopName,
      paymentMethod: payload.paymentMethod,
      description: payload.description,
      createdAtMs: existingExp?.createdAtMs ?? now,
      updatedAtMs: now,
    };

    await sqliteStore.upsertExpense(nextExp);
    setExpenses((prev) => {
      const filtered = prev.filter((e) => e.id !== nextExp.id);
      return [nextExp, ...filtered].sort((a, b) =>
        b.date !== a.date ? b.date.localeCompare(a.date) : b.createdAtMs - a.createdAtMs
      );
    });

    if (user) {
      if (isEdit) {
        await updateExpenseInFirestore(user.uid, nextExp);
      } else {
        await createExpenseInFirestore(user.uid, nextExp);
      }
    }

    // Learn / update Smart Shop Recognition rule
    const catObj = categories.find((c) => c.id === payload.categoryId);
    if (catObj) {
      await handleSaveMerchantRule(payload.shopName, catObj);
    }

    if (isEdit) {
      setEditingExpense(null);
      setActiveTab('transactions');
    }
  };

  const handleDeleteExpense = async (expenseId: string) => {
    await sqliteStore.deleteExpense(expenseId);
    setExpenses((prev) => prev.filter((e) => e.id !== expenseId));
    if (user) {
      await deleteExpenseInFirestore(user.uid, expenseId);
    }
  };

  const handleAddCategory = async (name: string, icon: string, color: string): Promise<Category> => {
    const now = Date.now();
    const id = makeSafeId('cat', `${name}_${now.toString().slice(-4)}`);
    const newCat: Category = {
      id,
      userId: activeUserId,
      name: name.trim(),
      icon,
      color,
      isCustom: true,
      createdAtMs: now,
      updatedAtMs: now,
    };

    await sqliteStore.upsertCategory(newCat);
    setCategories((prev) => [...prev, newCat]);

    if (user) {
      await createCategoryInFirestore(user.uid, newCat);
    }
    return newCat;
  };

  const handleDeleteCategory = async (categoryId: string) => {
    await sqliteStore.deleteCategory(categoryId);
    setCategories((prev) => prev.filter((c) => c.id !== categoryId));
    if (user) {
      await deleteCategoryInFirestore(user.uid, categoryId);
    }
  };

  const handleSaveBudget = async (category: Category, limitAmount: number) => {
    const now = Date.now();
    const existing = budgets.find((b) => b.categoryId === category.id);
    const id = existing?.id || makeSafeId('bud', category.id);
    const nextBudget: Budget = {
      id,
      userId: activeUserId,
      categoryId: category.id,
      categoryName: category.name,
      limitAmount,
      createdAtMs: existing?.createdAtMs ?? now,
      updatedAtMs: now,
    };

    await sqliteStore.upsertBudget(nextBudget);
    setBudgets((prev) => {
      const filtered = prev.filter((b) => b.id !== nextBudget.id);
      return [...filtered, nextBudget].sort((a, b) => a.categoryName.localeCompare(b.categoryName));
    });

    if (user) {
      await upsertBudgetInFirestore(user.uid, {
        id: nextBudget.id,
        categoryId: nextBudget.categoryId,
        categoryName: nextBudget.categoryName,
        limitAmount: nextBudget.limitAmount,
        isExisting: Boolean(existing),
      });
    }
  };

  const handleDeleteBudget = async (budgetId: string) => {
    await sqliteStore.deleteBudget(budgetId);
    setBudgets((prev) => prev.filter((b) => b.id !== budgetId));
    if (user) {
      await deleteBudgetInFirestore(user.uid, budgetId);
    }
  };

  const budgetStatuses: BudgetStatus[] = useMemo(() => {
    const currentMonth = getMonthKey(getTodayISO());
    const spentByCat = new Map<string, number>();
    for (const exp of expenses) {
      if (getMonthKey(exp.date) === currentMonth) {
        spentByCat.set(exp.categoryId, (spentByCat.get(exp.categoryId) || 0) + exp.amount);
      }
    }

    return budgets.map((budget) => {
      const spent = spentByCat.get(budget.categoryId) || 0;
      const remaining = budget.limitAmount - spent;
      const percentUsed = budget.limitAmount > 0 ? (spent / budget.limitAmount) * 100 : 0;
      const state: BudgetStatus['state'] =
        percentUsed >= 100 ? 'exceeded' : percentUsed >= 80 ? 'warning' : 'ok';
      return {
        budget,
        spent,
        remaining,
        percentUsed,
        state,
      };
    });
  }, [budgets, expenses]);

  const handleEditExpense = (exp: Expense) => {
    setEditingExpense(exp);
    setActiveTab('add');
  };

  const handleNavigate = (tab: NavTab) => {
    if (tab !== 'add') {
      setEditingExpense(null);
    }
    setActiveTab(tab);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-sm font-medium text-slate-500">Loading MySpend...</div>
      </div>
    );
  }

  if (!user && !localMode) {
    return (
      <AuthGate
        onGoogleSignIn={handleGoogleSignIn}
        onContinueLocal={handleContinueLocal}
        signingIn={signingIn}
        authError={authError}
      />
    );
  }

  const activeTitle =
    activeTab === 'add' && editingExpense
      ? 'Edit Expense'
      : NAV_ITEMS.find((n) => n.id === activeTab)?.label || 'MySpend';

  const renderTabIcon = (id: NavTab, active: boolean) => {
    const cls = `w-5 h-5 ${active ? 'stroke-[2.25]' : 'stroke-[1.75]'}`;
    switch (id) {
      case 'dashboard':
        return <LayoutDashboard className={cls} />;
      case 'transactions':
        return <ListOrdered className={cls} />;
      case 'add':
        return <PlusCircle className={cls} />;
      case 'reports':
        return <PieChart className={cls} />;
      case 'settings':
        return <Settings className={cls} />;
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-20 md:pb-8">
      {/* Sticky Top Header (Mobile compact 52px + Desktop 3-zone navigation) */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-[52px] md:h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => handleNavigate('dashboard')}
            className="flex items-center gap-2 text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            <span className="w-8 h-8 rounded-xl bg-emerald-700 text-white flex items-center justify-center">
              <IndianRupee className="w-4 h-4" />
            </span>
            <span>MySpend</span>
          </button>

          {/* Mobile page title */}
          <span className="md:hidden text-sm font-semibold text-slate-700 truncate">
            {activeTitle}
          </span>

          {/* Zone 2: Desktop Navigation Links */}
          <nav aria-label="Primary Navigation" className="hidden md:flex items-center gap-6">
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  className={`text-sm font-medium whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                    active
                      ? 'border-emerald-700 text-emerald-800 font-semibold'
                      : 'border-transparent text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Primary Action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => {
                setEditingExpense(null);
                setActiveTab('add');
              }}
              className="hidden md:inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors min-h-[40px]"
            >
              <PlusCircle className="w-4 h-4" />
              Add Expense
            </button>

            <button
              type="button"
              onClick={() => handleNavigate('settings')}
              className="md:hidden min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-xs font-semibold text-emerald-700"
              aria-label="Account and Settings"
            >
              {user ? user.displayName?.split(' ')[0] || 'Account' : 'Local'}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-5 sm:py-7">
        {activeTab === 'dashboard' && (
          <DashboardView
            expenses={expenses}
            categories={categories}
            budgetStatuses={budgetStatuses}
            onNavigate={handleNavigate}
            onEditExpense={handleEditExpense}
          />
        )}

        {activeTab === 'transactions' && (
          <TransactionsView
            expenses={expenses}
            categories={categories}
            onEditExpense={handleEditExpense}
            onDeleteExpense={handleDeleteExpense}
          />
        )}

        {activeTab === 'add' && (
          <AddExpenseView
            categories={categories}
            merchants={merchants}
            editingExpense={editingExpense}
            onSaveExpense={handleSaveExpense}
            onAddCategory={handleAddCategory}
            onCancelEdit={() => {
              setEditingExpense(null);
              setActiveTab('transactions');
            }}
          />
        )}

        {activeTab === 'reports' && (
          <ReportsView expenses={expenses} categories={categories} />
        )}

        {activeTab === 'settings' && (
          <SettingsView
            user={user}
            storageMode={user ? 'cloud' : 'local'}
            sqliteReady={sqliteReady}
            categories={categories}
            merchants={merchants}
            budgetStatuses={budgetStatuses}
            onSignInGoogle={handleGoogleSignIn}
            onSignOut={handleSignOut}
            onSaveBudget={handleSaveBudget}
            onDeleteBudget={handleDeleteBudget}
            onAddCategory={handleAddCategory}
            onDeleteCategory={handleDeleteCategory}
            onSaveMerchantRule={handleSaveMerchantRule}
          />
        )}
      </main>

      {/* Mobile 5-Tab Fixed Bottom Navigation Bar */}
      <nav
        aria-label="Mobile Bottom Navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-white/95 backdrop-blur-md border-t border-slate-200 grid grid-cols-5 items-center px-1"
      >
        {NAV_ITEMS.map((item) => {
          const active = activeTab === item.id;
          const isAdd = item.id === 'add';
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavigate(item.id)}
              className={`min-h-[48px] flex flex-col items-center justify-center rounded-xl transition-colors ${
                active
                  ? 'text-emerald-700'
                  : isAdd
                  ? 'text-emerald-700/80 hover:text-emerald-800'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              {renderTabIcon(item.id, active)}
              <span
                className={`text-[10px] tracking-tight mt-0.5 whitespace-nowrap ${
                  active ? 'font-bold text-emerald-700' : 'font-medium'
                }`}
              >
                {item.shortLabel}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
