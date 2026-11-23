import initSqlJs, { type Database, type SqlJsStatic } from 'sql.js';
import sqlWasmUrl from 'sql.js/dist/sql-wasm.wasm?url';
import { DEFAULT_MERCHANT_RULES, PREDEFINED_CATEGORIES } from '../constants/defaults';
import type { Budget, Category, Expense, Merchant, PaymentMethod } from '../types/expense';
import { normalizeMerchantName } from '../utils/format';

const IDB_NAME = 'myspend_sqlite_db';
const IDB_STORE = 'sqlite_snapshots';

function openIDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function readBinaryFromIDB(key: string): Promise<Uint8Array | null> {
  try {
    const db = await openIDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(key);
      req.onsuccess = () => resolve(req.result instanceof Uint8Array ? req.result : null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

async function writeBinaryToIDB(key: string, data: Uint8Array): Promise<void> {
  try {
    const db = await openIDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      const req = store.put(data, key);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch (err) {
    console.warn('IndexedDB SQLite persistence warning:', err);
  }
}

export class LocalSQLiteStore {
  private SQL: SqlJsStatic | null = null;
  private db: Database | null = null;
  private activeKey = 'local_guest';

  async init(storageKey: string): Promise<void> {
    this.activeKey = storageKey || 'local_guest';
    if (!this.SQL) {
      this.SQL = await initSqlJs({
        locateFile: () => sqlWasmUrl,
        useOldExtensionFunctions: false,
      });
    }
    const existingBytes = await readBinaryFromIDB(this.activeKey);
    if (this.db) {
      this.db.close();
    }
    this.db = existingBytes ? new this.SQL.Database(existingBytes) : new this.SQL.Database();
    this.createSchema();
    if (!existingBytes) {
      await this.seedDefaultsIfEmpty(this.activeKey);
    }
    await this.persist();
  }

  private createSchema(): void {
    if (!this.db) return;
    this.db.run(`
      CREATE TABLE IF NOT EXISTS expenses (
        id TEXT PRIMARY KEY,
        userId TEXT NOT NULL,
        amount REAL NOT NULL,
        date TEXT NOT NULL,
        categoryId TEXT NOT NULL,
        categoryName TEXT NOT NULL,
        shopName TEXT NOT NULL,
        paymentMethod TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        createdAtMs INTEGER NOT NULL,
        updatedAtMs INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_expenses_date ON expenses(date DESC);
      CREATE INDEX IF NOT EXISTS idx_expenses_category ON expenses(categoryId);

      CREATE TABLE IF NOT EXISTS categories (
        id TEXT PRIMARY KEY,
        userId TEXT NOT NULL,
        name TEXT NOT NULL,
        icon TEXT NOT NULL,
        color TEXT NOT NULL,
        isCustom INTEGER NOT NULL DEFAULT 0,
        createdAtMs INTEGER NOT NULL,
        updatedAtMs INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS merchants (
        id TEXT PRIMARY KEY,
        userId TEXT NOT NULL,
        name TEXT NOT NULL,
        normalizedName TEXT NOT NULL,
        categoryId TEXT NOT NULL,
        categoryName TEXT NOT NULL,
        usageCount INTEGER NOT NULL DEFAULT 1,
        createdAtMs INTEGER NOT NULL,
        updatedAtMs INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS budgets (
        id TEXT PRIMARY KEY,
        userId TEXT NOT NULL,
        categoryId TEXT NOT NULL,
        categoryName TEXT NOT NULL,
        limitAmount REAL NOT NULL,
        createdAtMs INTEGER NOT NULL,
        updatedAtMs INTEGER NOT NULL
      );
    `);
  }

  private async persist(): Promise<void> {
    if (!this.db) return;
    const binary = this.db.export();
    await writeBinaryToIDB(this.activeKey, binary);
  }

  async seedDefaultsIfEmpty(userId: string): Promise<void> {
    if (!this.db) return;
    const catCountRes = this.db.exec('SELECT COUNT(*) FROM categories');
    const catCount = Number(catCountRes[0]?.values?.[0]?.[0] ?? 0);
    const now = Date.now();

    if (catCount === 0) {
      const stmt = this.db.prepare(
        'INSERT OR IGNORE INTO categories (id, userId, name, icon, color, isCustom, createdAtMs, updatedAtMs) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
      );
      for (const cat of PREDEFINED_CATEGORIES) {
        stmt.run([cat.id, userId, cat.name, cat.icon, cat.color, 0, now, now]);
      }
      stmt.free();
    }

    const merCountRes = this.db.exec('SELECT COUNT(*) FROM merchants');
    const merCount = Number(merCountRes[0]?.values?.[0]?.[0] ?? 0);
    if (merCount === 0) {
      const stmt = this.db.prepare(
        'INSERT OR IGNORE INTO merchants (id, userId, name, normalizedName, categoryId, categoryName, usageCount, createdAtMs, updatedAtMs) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
      );
      for (const mer of DEFAULT_MERCHANT_RULES) {
        stmt.run([
          mer.id,
          userId,
          mer.name,
          normalizeMerchantName(mer.name),
          mer.categoryId,
          mer.categoryName,
          1,
          now,
          now,
        ]);
      }
      stmt.free();
    }

    await this.persist();
  }

  getAllExpenses(): Expense[] {
    if (!this.db) return [];
    const res = this.db.exec(
      'SELECT id, userId, amount, date, categoryId, categoryName, shopName, paymentMethod, description, createdAtMs, updatedAtMs FROM expenses ORDER BY date DESC, createdAtMs DESC'
    );
    if (!res[0]) return [];
    return res[0].values.map((row) => ({
      id: String(row[0]),
      userId: String(row[1]),
      amount: Number(row[2]),
      date: String(row[3]),
      categoryId: String(row[4]),
      categoryName: String(row[5]),
      shopName: String(row[6]),
      paymentMethod: String(row[7]) as PaymentMethod,
      description: String(row[8] ?? ''),
      createdAtMs: Number(row[9]),
      updatedAtMs: Number(row[10]),
    }));
  }

  getAllCategories(): Category[] {
    if (!this.db) return [];
    const res = this.db.exec(
      'SELECT id, userId, name, icon, color, isCustom, createdAtMs, updatedAtMs FROM categories ORDER BY isCustom ASC, name ASC'
    );
    if (!res[0]) return [];
    return res[0].values.map((row) => ({
      id: String(row[0]),
      userId: String(row[1]),
      name: String(row[2]),
      icon: String(row[3]),
      color: String(row[4]),
      isCustom: Number(row[5]) === 1,
      createdAtMs: Number(row[6]),
      updatedAtMs: Number(row[7]),
    }));
  }

  getAllMerchants(): Merchant[] {
    if (!this.db) return [];
    const res = this.db.exec(
      'SELECT id, userId, name, normalizedName, categoryId, categoryName, usageCount, createdAtMs, updatedAtMs FROM merchants ORDER BY usageCount DESC, name ASC'
    );
    if (!res[0]) return [];
    return res[0].values.map((row) => ({
      id: String(row[0]),
      userId: String(row[1]),
      name: String(row[2]),
      normalizedName: String(row[3]),
      categoryId: String(row[4]),
      categoryName: String(row[5]),
      usageCount: Number(row[6]),
      createdAtMs: Number(row[7]),
      updatedAtMs: Number(row[8]),
    }));
  }

  getAllBudgets(): Budget[] {
    if (!this.db) return [];
    const res = this.db.exec(
      'SELECT id, userId, categoryId, categoryName, limitAmount, createdAtMs, updatedAtMs FROM budgets ORDER BY categoryName ASC'
    );
    if (!res[0]) return [];
    return res[0].values.map((row) => ({
      id: String(row[0]),
      userId: String(row[1]),
      categoryId: String(row[2]),
      categoryName: String(row[3]),
      limitAmount: Number(row[4]),
      createdAtMs: Number(row[5]),
      updatedAtMs: Number(row[6]),
    }));
  }

  async upsertExpense(exp: Expense): Promise<void> {
    if (!this.db) return;
    this.db.run(
      `INSERT OR REPLACE INTO expenses (id, userId, amount, date, categoryId, categoryName, shopName, paymentMethod, description, createdAtMs, updatedAtMs)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        exp.id,
        exp.userId,
        exp.amount,
        exp.date,
        exp.categoryId,
        exp.categoryName,
        exp.shopName,
        exp.paymentMethod,
        exp.description || '',
        exp.createdAtMs,
        exp.updatedAtMs,
      ]
    );
    await this.persist();
  }

  async deleteExpense(id: string): Promise<void> {
    if (!this.db) return;
    this.db.run('DELETE FROM expenses WHERE id = ?', [id]);
    await this.persist();
  }

  async upsertCategory(cat: Category): Promise<void> {
    if (!this.db) return;
    this.db.run(
      `INSERT OR REPLACE INTO categories (id, userId, name, icon, color, isCustom, createdAtMs, updatedAtMs)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        cat.id,
        cat.userId,
        cat.name,
        cat.icon,
        cat.color,
        cat.isCustom ? 1 : 0,
        cat.createdAtMs,
        cat.updatedAtMs,
      ]
    );
    await this.persist();
  }

  async deleteCategory(id: string): Promise<void> {
    if (!this.db) return;
    this.db.run('DELETE FROM categories WHERE id = ?', [id]);
    await this.persist();
  }

  async upsertMerchant(mer: Merchant): Promise<void> {
    if (!this.db) return;
    this.db.run(
      `INSERT OR REPLACE INTO merchants (id, userId, name, normalizedName, categoryId, categoryName, usageCount, createdAtMs, updatedAtMs)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        mer.id,
        mer.userId,
        mer.name,
        mer.normalizedName,
        mer.categoryId,
        mer.categoryName,
        mer.usageCount,
        mer.createdAtMs,
        mer.updatedAtMs,
      ]
    );
    await this.persist();
  }

  async upsertBudget(b: Budget): Promise<void> {
    if (!this.db) return;
    this.db.run(
      `INSERT OR REPLACE INTO budgets (id, userId, categoryId, categoryName, limitAmount, createdAtMs, updatedAtMs)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [b.id, b.userId, b.categoryId, b.categoryName, b.limitAmount, b.createdAtMs, b.updatedAtMs]
    );
    await this.persist();
  }

  async deleteBudget(id: string): Promise<void> {
    if (!this.db) return;
    this.db.run('DELETE FROM budgets WHERE id = ?', [id]);
    await this.persist();
  }

  async replaceExpenses(list: Expense[]): Promise<void> {
    if (!this.db) return;
    this.db.run('DELETE FROM expenses');
    const stmt = this.db.prepare(
      `INSERT OR REPLACE INTO expenses (id, userId, amount, date, categoryId, categoryName, shopName, paymentMethod, description, createdAtMs, updatedAtMs)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const exp of list) {
      stmt.run([
        exp.id,
        exp.userId,
        exp.amount,
        exp.date,
        exp.categoryId,
        exp.categoryName,
        exp.shopName,
        exp.paymentMethod,
        exp.description || '',
        exp.createdAtMs,
        exp.updatedAtMs,
      ]);
    }
    stmt.free();
    await this.persist();
  }

  async replaceCategories(list: Category[]): Promise<void> {
    if (!this.db) return;
    this.db.run('DELETE FROM categories');
    const stmt = this.db.prepare(
      `INSERT OR REPLACE INTO categories (id, userId, name, icon, color, isCustom, createdAtMs, updatedAtMs)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const cat of list) {
      stmt.run([
        cat.id,
        cat.userId,
        cat.name,
        cat.icon,
        cat.color,
        cat.isCustom ? 1 : 0,
        cat.createdAtMs,
        cat.updatedAtMs,
      ]);
    }
    stmt.free();
    await this.persist();
  }

  async replaceMerchants(list: Merchant[]): Promise<void> {
    if (!this.db) return;
    this.db.run('DELETE FROM merchants');
    const stmt = this.db.prepare(
      `INSERT OR REPLACE INTO merchants (id, userId, name, normalizedName, categoryId, categoryName, usageCount, createdAtMs, updatedAtMs)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const mer of list) {
      stmt.run([
        mer.id,
        mer.userId,
        mer.name,
        mer.normalizedName,
        mer.categoryId,
        mer.categoryName,
        mer.usageCount,
        mer.createdAtMs,
        mer.updatedAtMs,
      ]);
    }
    stmt.free();
    await this.persist();
  }

  async replaceBudgets(list: Budget[]): Promise<void> {
    if (!this.db) return;
    this.db.run('DELETE FROM budgets');
    const stmt = this.db.prepare(
      `INSERT OR REPLACE INTO budgets (id, userId, categoryId, categoryName, limitAmount, createdAtMs, updatedAtMs)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    );
    for (const b of list) {
      stmt.run([b.id, b.userId, b.categoryId, b.categoryName, b.limitAmount, b.createdAtMs, b.updatedAtMs]);
    }
    stmt.free();
    await this.persist();
  }
}

export const sqliteStore = new LocalSQLiteStore();
