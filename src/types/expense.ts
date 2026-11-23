export type PaymentMethod = 'Cash' | 'UPI' | 'Card';

export type NavTab = 'dashboard' | 'transactions' | 'add' | 'reports' | 'settings';

export type ReportPeriod = 'daily' | 'weekly' | 'monthly' | 'yearly' | 'custom';

export interface UserProfile {
  userId: string;
  displayName: string;
  email?: string;
  currency: 'INR';
  dateFormat: 'DD-MM-YYYY';
}

export interface Expense {
  id: string;
  userId: string;
  amount: number;
  /** Canonical YYYY-MM-DD for sorting and date range queries; always rendered as DD-MM-YYYY */
  date: string;
  categoryId: string;
  categoryName: string;
  shopName: string;
  paymentMethod: PaymentMethod;
  description: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface Category {
  id: string;
  userId: string;
  name: string;
  icon: string;
  color: string;
  isCustom: boolean;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface Merchant {
  id: string;
  userId: string;
  name: string;
  normalizedName: string;
  categoryId: string;
  categoryName: string;
  usageCount: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface Budget {
  id: string;
  userId: string;
  categoryId: string;
  categoryName: string;
  limitAmount: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface BudgetStatus {
  budget: Budget;
  spent: number;
  remaining: number;
  percentUsed: number;
  state: 'ok' | 'warning' | 'exceeded';
}

export const SCHEMA_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  ID_MAX: 128,
  DATE_PATTERN: /^\d{4}-\d{2}-\d{2}$/,
  CATEGORY_NAME_MAX: 60,
  SHOP_NAME_MAX: 100,
  DESCRIPTION_MAX: 300,
  AMOUNT_MAX: 100000000,
  COLOR_PATTERN: /^#[0-9a-fA-F]{6}$/,
} as const;
