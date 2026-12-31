import { advanceRecurring } from './recurring';
import { ExpenseFile, RecurringTemplate } from '../types';

function makeFile(over: Partial<ExpenseFile> = {}): ExpenseFile {
  return {
    id: 'f1',
    name: 'File',
    expenses: [],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...over,
  };
}

function makeTemplate(over: Partial<RecurringTemplate> = {}): RecurringTemplate {
  return {
    id: 't1',
    fileId: 'f1',
    particular: 'Rent',
    amount: 1000,
    type: 'expense',
    frequency: 'monthly',
    nextDueDate: '2026-06-01',
    createdAt: '2026-01-01T00:00:00.000Z',
    ...over,
  };
}

describe('advanceRecurring', () => {
  it('does nothing when the next due date is in the future', () => {
    const files = [makeFile()];
    const templates = [makeTemplate({ nextDueDate: '2026-07-01' })];

    const result = advanceRecurring(templates, files, '2026-06-15');

    expect(result.changed).toBe(false);
    expect(result.files[0].expenses).toHaveLength(0);
    expect(result.templates[0].nextDueDate).toBe('2026-07-01');
  });

  it('creates one entry and advances to the next period when due today', () => {
    const files = [makeFile()];
    const templates = [makeTemplate({ frequency: 'daily', nextDueDate: '2026-06-15' })];

    const result = advanceRecurring(templates, files, '2026-06-15');

    expect(result.changed).toBe(true);
    expect(result.files[0].expenses).toHaveLength(1);
    expect(result.files[0].expenses[0]).toMatchObject({ particular: 'Rent', amount: 1000, type: 'expense' });
    expect(result.templates[0].nextDueDate).toBe('2026-06-16');
  });

  it('catches up every elapsed weekly occurrence', () => {
    const files = [makeFile()];
    // 3 weeks overdue as of today
    const templates = [makeTemplate({ frequency: 'weekly', nextDueDate: '2026-06-01' })];

    const result = advanceRecurring(templates, files, '2026-06-22');

    expect(result.files[0].expenses).toHaveLength(4); // 06-01, 06-08, 06-15, 06-22
    expect(result.templates[0].nextDueDate).toBe('2026-06-29');
  });

  it('caps catch-up and skips the rest of a long backlog', () => {
    const files = [makeFile()];
    // Hasn't been opened in ~2 years of a daily recurring item
    const templates = [makeTemplate({ frequency: 'daily', nextDueDate: '2024-01-01' })];

    const result = advanceRecurring(templates, files, '2026-06-15');

    expect(result.files[0].expenses).toHaveLength(24);
    // Due date is skipped ahead past today, not left stuck in the past
    expect(result.templates[0].nextDueDate > '2026-06-15').toBe(true);
  });

  it('drops a template whose file no longer exists', () => {
    const files = [makeFile({ id: 'f1' })];
    const templates = [makeTemplate({ fileId: 'deleted-file', nextDueDate: '2026-06-01' })];

    const result = advanceRecurring(templates, files, '2026-06-15');

    expect(result.changed).toBe(true);
    expect(result.templates).toHaveLength(0);
  });
});
