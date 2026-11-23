import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { DEFAULT_MERCHANT_RULES, PREDEFINED_CATEGORIES } from '../constants/defaults';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  SCHEMA_LIMITS,
  type Budget,
  type Category,
  type Expense,
  type Merchant,
  type PaymentMethod,
} from '../types/expense';
import { makeSafeId, normalizeMerchantName } from '../utils/format';

function toMillis(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  return Date.now();
}

function clampString(val: string, max: number): string {
  return val.trim().slice(0, max);
}

function sanitizeDocId(id: string, fallbackPrefix: string): string {
  const cleaned = id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, SCHEMA_LIMITS.ID_MAX);
  return cleaned.length > 0 ? cleaned : makeSafeId(fallbackPrefix, String(Date.now()));
}

export async function ensureUserProfileAndDefaults(user: User): Promise<void> {
  const userPath = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);

  let exists = false;
  try {
    const snap = await getDoc(userRef);
    exists = snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  if (!exists) {
    try {
      await setDoc(userRef, {
        userId: user.uid,
        displayName: clampString(user.displayName || user.email?.split('@')[0] || 'MySpend User', 100),
        email: clampString(user.email || '', 200),
        currency: 'INR',
        dateFormat: 'DD-MM-YYYY',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, userPath);
    }
  }

  // Seed default categories if empty
  const catsPath = `users/${user.uid}/categories`;
  try {
    const catSnap = await getDocs(
      query(collection(db, 'users', user.uid, 'categories'), where('userId', '==', user.uid))
    );
    if (catSnap.empty) {
      const batch = writeBatch(db);
      for (const cat of PREDEFINED_CATEGORIES) {
        const ref = doc(db, 'users', user.uid, 'categories', cat.id);
        batch.set(ref, {
          userId: user.uid,
          name: clampString(cat.name, SCHEMA_LIMITS.CATEGORY_NAME_MAX),
          icon: clampString(cat.icon, 40),
          color: cat.color,
          isCustom: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, catsPath);
  }

  // Seed default smart shop recognition mappings if empty
  const mersPath = `users/${user.uid}/merchants`;
  try {
    const merSnap = await getDocs(
      query(collection(db, 'users', user.uid, 'merchants'), where('userId', '==', user.uid))
    );
    if (merSnap.empty) {
      const batch = writeBatch(db);
      for (const mer of DEFAULT_MERCHANT_RULES) {
        const ref = doc(db, 'users', user.uid, 'merchants', mer.id);
        batch.set(ref, {
          userId: user.uid,
          name: clampString(mer.name, SCHEMA_LIMITS.SHOP_NAME_MAX),
          normalizedName: clampString(normalizeMerchantName(mer.name), SCHEMA_LIMITS.SHOP_NAME_MAX),
          categoryId: mer.categoryId,
          categoryName: clampString(mer.categoryName, SCHEMA_LIMITS.CATEGORY_NAME_MAX),
          usageCount: 1,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, mersPath);
  }
}

export function subscribeUserCollections(
  userId: string,
  callbacks: {
    onExpenses: (items: Expense[]) => void;
    onCategories: (items: Category[]) => void;
    onMerchants: (items: Merchant[]) => void;
    onBudgets: (items: Budget[]) => void;
    onError: (err: Error) => void;
  }
): Unsubscribe {
  const expPath = `users/${userId}/expenses`;
  const catPath = `users/${userId}/categories`;
  const merPath = `users/${userId}/merchants`;
  const budPath = `users/${userId}/budgets`;

  const unsubExp = onSnapshot(
    query(collection(db, 'users', userId, 'expenses'), where('userId', '==', userId)),
    (snapshot) => {
      const list: Expense[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          userId: String(data.userId),
          amount: Number(data.amount),
          date: String(data.date),
          categoryId: String(data.categoryId),
          categoryName: String(data.categoryName),
          shopName: String(data.shopName),
          paymentMethod: String(data.paymentMethod) as PaymentMethod,
          description: String(data.description ?? ''),
          createdAtMs: toMillis(data.createdAt),
          updatedAtMs: toMillis(data.updatedAt),
        };
      });
      list.sort((a, b) => (b.date !== a.date ? b.date.localeCompare(a.date) : b.createdAtMs - a.createdAtMs));
      callbacks.onExpenses(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, expPath);
      } catch (wrapped) {
        callbacks.onError(wrapped as Error);
      }
    }
  );

  const unsubCat = onSnapshot(
    query(collection(db, 'users', userId, 'categories'), where('userId', '==', userId)),
    (snapshot) => {
      const list: Category[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          userId: String(data.userId),
          name: String(data.name),
          icon: String(data.icon),
          color: String(data.color),
          isCustom: Boolean(data.isCustom),
          createdAtMs: toMillis(data.createdAt),
          updatedAtMs: toMillis(data.updatedAt),
        };
      });
      list.sort((a, b) =>
        a.isCustom === b.isCustom ? a.name.localeCompare(b.name) : Number(a.isCustom) - Number(b.isCustom)
      );
      callbacks.onCategories(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, catPath);
      } catch (wrapped) {
        callbacks.onError(wrapped as Error);
      }
    }
  );

  const unsubMer = onSnapshot(
    query(collection(db, 'users', userId, 'merchants'), where('userId', '==', userId)),
    (snapshot) => {
      const list: Merchant[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          userId: String(data.userId),
          name: String(data.name),
          normalizedName: String(data.normalizedName),
          categoryId: String(data.categoryId),
          categoryName: String(data.categoryName),
          usageCount: Number(data.usageCount ?? 1),
          createdAtMs: toMillis(data.createdAt),
          updatedAtMs: toMillis(data.updatedAt),
        };
      });
      list.sort((a, b) => b.usageCount - a.usageCount || a.name.localeCompare(b.name));
      callbacks.onMerchants(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, merPath);
      } catch (wrapped) {
        callbacks.onError(wrapped as Error);
      }
    }
  );

  const unsubBud = onSnapshot(
    query(collection(db, 'users', userId, 'budgets'), where('userId', '==', userId)),
    (snapshot) => {
      const list: Budget[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          userId: String(data.userId),
          categoryId: String(data.categoryId),
          categoryName: String(data.categoryName),
          limitAmount: Number(data.limitAmount),
          createdAtMs: toMillis(data.createdAt),
          updatedAtMs: toMillis(data.updatedAt),
        };
      });
      list.sort((a, b) => a.categoryName.localeCompare(b.categoryName));
      callbacks.onBudgets(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, budPath);
      } catch (wrapped) {
        callbacks.onError(wrapped as Error);
      }
    }
  );

  return () => {
    unsubExp();
    unsubCat();
    unsubMer();
    unsubBud();
  };
}

export async function createExpenseInFirestore(
  userId: string,
  expense: Omit<Expense, 'userId' | 'createdAtMs' | 'updatedAtMs'>
): Promise<void> {
  const safeId = sanitizeDocId(expense.id, 'exp');
  const path = `users/${userId}/expenses/${safeId}`;
  const amount = Math.min(Math.max(Number(expense.amount), 0.01), SCHEMA_LIMITS.AMOUNT_MAX);
  const categoryId = sanitizeDocId(expense.categoryId, 'cat');
  try {
    await setDoc(doc(db, 'users', userId, 'expenses', safeId), {
      userId,
      amount,
      date: expense.date,
      categoryId,
      categoryName: clampString(expense.categoryName, SCHEMA_LIMITS.CATEGORY_NAME_MAX),
      shopName: clampString(expense.shopName, SCHEMA_LIMITS.SHOP_NAME_MAX),
      paymentMethod: expense.paymentMethod,
      description: clampString(expense.description || '', SCHEMA_LIMITS.DESCRIPTION_MAX),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateExpenseInFirestore(
  userId: string,
  expense: Pick<Expense, 'id' | 'amount' | 'date' | 'categoryId' | 'categoryName' | 'shopName' | 'paymentMethod' | 'description'>
): Promise<void> {
  const safeId = sanitizeDocId(expense.id, 'exp');
  const path = `users/${userId}/expenses/${safeId}`;
  const amount = Math.min(Math.max(Number(expense.amount), 0.01), SCHEMA_LIMITS.AMOUNT_MAX);
  const categoryId = sanitizeDocId(expense.categoryId, 'cat');
  try {
    await updateDoc(doc(db, 'users', userId, 'expenses', safeId), {
      amount,
      date: expense.date,
      categoryId,
      categoryName: clampString(expense.categoryName, SCHEMA_LIMITS.CATEGORY_NAME_MAX),
      shopName: clampString(expense.shopName, SCHEMA_LIMITS.SHOP_NAME_MAX),
      paymentMethod: expense.paymentMethod,
      description: clampString(expense.description || '', SCHEMA_LIMITS.DESCRIPTION_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteExpenseInFirestore(userId: string, expenseId: string): Promise<void> {
  const safeId = sanitizeDocId(expenseId, 'exp');
  const path = `users/${userId}/expenses/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'expenses', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createCategoryInFirestore(
  userId: string,
  cat: Omit<Category, 'userId' | 'createdAtMs' | 'updatedAtMs'>
): Promise<void> {
  const safeId = sanitizeDocId(cat.id, 'cat');
  const path = `users/${userId}/categories/${safeId}`;
  const safeColor = SCHEMA_LIMITS.COLOR_PATTERN.test(cat.color) ? cat.color : '#15803d';
  try {
    await setDoc(doc(db, 'users', userId, 'categories', safeId), {
      userId,
      name: clampString(cat.name, SCHEMA_LIMITS.CATEGORY_NAME_MAX),
      icon: clampString(cat.icon || 'Tag', 40),
      color: safeColor,
      isCustom: Boolean(cat.isCustom),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteCategoryInFirestore(userId: string, categoryId: string): Promise<void> {
  const safeId = sanitizeDocId(categoryId, 'cat');
  const path = `users/${userId}/categories/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'categories', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertMerchantInFirestore(
  userId: string,
  merchant: { id: string; name: string; categoryId: string; categoryName: string; usageCount: number; isExisting: boolean }
): Promise<void> {
  const safeId = sanitizeDocId(merchant.id, 'mer');
  const path = `users/${userId}/merchants/${safeId}`;
  const cleanName = clampString(merchant.name, SCHEMA_LIMITS.SHOP_NAME_MAX);
  const normalized = clampString(normalizeMerchantName(cleanName), SCHEMA_LIMITS.SHOP_NAME_MAX);
  const categoryId = sanitizeDocId(merchant.categoryId, 'cat');
  const categoryName = clampString(merchant.categoryName, SCHEMA_LIMITS.CATEGORY_NAME_MAX);
  const usageCount = Math.min(Math.max(Math.round(merchant.usageCount), 0), 1000000);

  try {
    const ref = doc(db, 'users', userId, 'merchants', safeId);
    if (merchant.isExisting) {
      await updateDoc(ref, {
        name: cleanName,
        normalizedName: normalized,
        categoryId,
        categoryName,
        usageCount,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        userId,
        name: cleanName,
        normalizedName: normalized,
        categoryId,
        categoryName,
        usageCount,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, merchant.isExisting ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function upsertBudgetInFirestore(
  userId: string,
  budget: { id: string; categoryId: string; categoryName: string; limitAmount: number; isExisting: boolean }
): Promise<void> {
  const safeId = sanitizeDocId(budget.id, 'bud');
  const path = `users/${userId}/budgets/${safeId}`;
  const categoryId = sanitizeDocId(budget.categoryId, 'cat');
  const categoryName = clampString(budget.categoryName, SCHEMA_LIMITS.CATEGORY_NAME_MAX);
  const limitAmount = Math.min(Math.max(Number(budget.limitAmount), 1), SCHEMA_LIMITS.AMOUNT_MAX);

  try {
    const ref = doc(db, 'users', userId, 'budgets', safeId);
    if (budget.isExisting) {
      await updateDoc(ref, {
        categoryId,
        categoryName,
        limitAmount,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        userId,
        categoryId,
        categoryName,
        limitAmount,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, budget.isExisting ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteBudgetInFirestore(userId: string, budgetId: string): Promise<void> {
  const safeId = sanitizeDocId(budgetId, 'bud');
  const path = `users/${userId}/budgets/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'budgets', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function syncLocalRecordsToFirestore(
  userId: string,
  localData: {
    expenses: Expense[];
    categories: Category[];
    budgets: Budget[];
    merchants: Merchant[];
  }
): Promise<void> {
  if (
    localData.expenses.length === 0 &&
    localData.budgets.length === 0 &&
    localData.categories.filter((c) => c.isCustom).length === 0
  ) {
    return;
  }

  for (const cat of localData.categories.filter((c) => c.isCustom)) {
    await createCategoryInFirestore(userId, cat);
  }
  for (const exp of localData.expenses) {
    await createExpenseInFirestore(userId, exp);
  }
  for (const b of localData.budgets) {
    await upsertBudgetInFirestore(userId, { ...b, isExisting: false });
  }
  for (const m of localData.merchants) {
    if (m.usageCount > 1) {
      await upsertMerchantInFirestore(userId, { ...m, isExisting: false });
    }
  }
}
