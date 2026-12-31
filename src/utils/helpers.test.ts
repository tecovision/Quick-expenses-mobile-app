import {
  parseAmount,
  MAX_EXPENSE_AMOUNT,
  fileTotals,
  fileHeadlineTotal,
  formatSignedAmount,
  formatCurrency,
  uid,
  daysSince,
} from './helpers';

describe('daysSince', () => {
  it('returns 0 for a timestamp from today', () => {
    expect(daysSince(new Date().toISOString())).toBe(0);
  });

  it('returns the whole number of days elapsed', () => {
    const tenDaysAgo = new Date(Date.now() - 10 * 86_400_000).toISOString();
    expect(daysSince(tenDaysAgo)).toBe(10);
  });
});

describe('parseAmount', () => {
  it('accepts plain positive numbers', () => {
    expect(parseAmount('10')).toBe(10);
    expect(parseAmount('0.01')).toBe(0.01);
    expect(parseAmount('1234.56')).toBe(1234.56);
  });

  it('tolerates surrounding whitespace', () => {
    expect(parseAmount('  42  ')).toBe(42);
  });

  it('rejects empty and non-numeric input', () => {
    expect(parseAmount('')).toBeNull();
    expect(parseAmount('   ')).toBeNull();
    expect(parseAmount('abc')).toBeNull();
    expect(parseAmount('12abc')).toBeNull();
  });

  it('rejects zero and negatives', () => {
    expect(parseAmount('0')).toBeNull();
    expect(parseAmount('-5')).toBeNull();
  });

  it('rejects non-finite values', () => {
    // Number('1e999') === Infinity — this used to slip through and poison totals
    expect(parseAmount('1e999')).toBeNull();
    expect(parseAmount('Infinity')).toBeNull();
    expect(parseAmount('NaN')).toBeNull();
  });

  it('enforces the upper bound', () => {
    expect(parseAmount(String(MAX_EXPENSE_AMOUNT))).toBe(MAX_EXPENSE_AMOUNT);
    expect(parseAmount(String(MAX_EXPENSE_AMOUNT + 1))).toBeNull();
  });

  it('rounds to 2 decimals at entry so stored = displayed = exported', () => {
    expect(parseAmount('100.005')).toBe(100.01);
    expect(parseAmount('100.004')).toBe(100);
    expect(parseAmount('1.999')).toBe(2);
  });

  it('rejects amounts that round down to zero', () => {
    expect(parseAmount('0.004')).toBeNull();
    expect(parseAmount('0.0000001')).toBeNull();
  });
});

describe('fileTotals', () => {
  it('sums expenses when there is no income', () => {
    const t = fileTotals([
      { amount: 1, type: 'expense' }, { amount: 2.5, type: 'expense' }, { amount: 3, type: 'expense' },
    ]);
    expect(t).toEqual({ income: 0, expense: 6.5, balance: -6.5 });
  });

  it('treats an entry with no type as an expense (pre-income-tracking data)', () => {
    const t = fileTotals([{ amount: 5 }]);
    expect(t).toEqual({ income: 0, expense: 5, balance: -5 });
  });

  it('separates income from expense and computes the net balance', () => {
    const t = fileTotals([
      { amount: 500, type: 'income' },
      { amount: 200, type: 'expense' },
      { amount: 100, type: 'income' },
    ]);
    expect(t).toEqual({ income: 600, expense: 200, balance: 400 });
  });

  it('returns zeros for an empty list', () => {
    expect(fileTotals([])).toEqual({ income: 0, expense: 0, balance: 0 });
  });

  it('rounds away accumulated float drift', () => {
    const t = fileTotals([{ amount: 0.1, type: 'expense' }, { amount: 0.2, type: 'expense' }]);
    expect(t.expense).toBe(0.3);
  });
});

describe('fileHeadlineTotal', () => {
  it('is the plain expense total when the file has no income (unchanged from before income tracking)', () => {
    expect(fileHeadlineTotal([{ amount: 10, type: 'expense' }, { amount: 5, type: 'expense' }])).toBe(15);
  });

  it('is the net balance once the file has any income', () => {
    expect(fileHeadlineTotal([{ amount: 500, type: 'income' }, { amount: 200, type: 'expense' }])).toBe(300);
  });
});

describe('formatSignedAmount', () => {
  it('prefixes income with a plus sign', () => {
    expect(formatSignedAmount(500, 'income')).toBe(`+${formatCurrency(500)}`);
  });

  it('prefixes expense (or no type) with a minus sign', () => {
    expect(formatSignedAmount(200, 'expense')).toBe(`−${formatCurrency(200)}`);
    expect(formatSignedAmount(200, undefined)).toBe(`−${formatCurrency(200)}`);
  });
});

describe('formatCurrency', () => {
  it('formats with the given symbol and two decimals', () => {
    const out = formatCurrency(1234.5, { symbol: '$', locale: 'en-US' });
    expect(out).toBe('$1,234.50');
  });

  it('defaults to the rupee symbol when no currency is given', () => {
    expect(formatCurrency(5)).toContain('₹');
  });

  it('falls back gracefully on an invalid locale', () => {
    const out = formatCurrency(5, { symbol: '$', locale: 'not-a-locale' });
    expect(out).toContain('5');
    expect(out).toContain('$');
  });
});

describe('uid', () => {
  it('produces unique values across many calls', () => {
    const ids = new Set(Array.from({ length: 1000 }, () => uid()));
    expect(ids.size).toBe(1000);
  });
});
