export type EntryType = 'expense' | 'income';

export interface Expense {
  id: string;
  particular: string;
  amount: number;
  createdAt: string;
  /** 'expense' (default) or 'income'. Absent on entries saved before income
   *  tracking existed — every read site treats a missing type as 'expense'. */
  type?: EntryType;
  note?: string;
  photoUri?: string;
}

export interface ExpenseFile {
  id: string;
  name: string;
  expenses: Expense[];
  createdAt: string;
  updatedAt: string;
  favorite?: boolean;
  /** Optional monthly-style spending limit for this file. Compared against
   *  the file's expense total (not net balance) — undefined/0 means unset. */
  budget?: number;
}

export interface DeletedExpenseFile extends ExpenseFile {
  deletedAt: string;
}

export interface Currency {
  code: string;
  symbol: string;
  name: string;
  locale: string;
}

export interface TodoItem {
  id: string;
  text: string;
  done: boolean;
  createdAt: string;
}

export interface Note {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  updatedAt: string;
}

export type RecurringFrequency = 'daily' | 'weekly' | 'monthly';

export interface RecurringTemplate {
  id: string;
  fileId: string;
  particular: string;
  amount: number;
  type: EntryType;
  frequency: RecurringFrequency;
  /** ISO date (yyyy-mm-dd) of the next occurrence still owed. */
  nextDueDate: string;
  createdAt: string;
}
