import { ExpenseFile, RecurringTemplate } from '../types';
import { uid } from './helpers';

// A long-untouched daily/weekly recurring item could otherwise "owe" an
// unbounded backlog of entries (e.g. not opening the app for two years).
// Catch up at most this many occurrences per template, then skip the rest
// of the backlog straight to the next future occurrence.
const MAX_CATCHUP_PER_TEMPLATE = 24;

function addPeriod(dateIso: string, frequency: RecurringTemplate['frequency']): string {
  const d = new Date(`${dateIso}T00:00:00.000Z`);
  if (frequency === 'daily') d.setUTCDate(d.getUTCDate() + 1);
  else if (frequency === 'weekly') d.setUTCDate(d.getUTCDate() + 7);
  else d.setUTCMonth(d.getUTCMonth() + 1);
  return d.toISOString().slice(0, 10);
}

/**
 * Creates any entries a recurring template owes as of `todayIso` (yyyy-mm-dd),
 * advancing each template's nextDueDate past today. This is how recurring
 * entries actually get created — there's no background execution in an
 * offline app, so this runs on every app launch/refresh (loadData) instead.
 * A template whose file no longer exists (the file was deleted) is dropped.
 */
export function advanceRecurring(
  templates: RecurringTemplate[],
  files: ExpenseFile[],
  todayIso: string
): { files: ExpenseFile[]; templates: RecurringTemplate[]; changed: boolean } {
  const fileIds = new Set(files.map((f) => f.id));
  let changed = false;
  const nextFiles = files.map((f) => ({ ...f, expenses: [...f.expenses] }));
  const nextTemplates: RecurringTemplate[] = [];

  for (const t of templates) {
    const file = nextFiles.find((f) => f.id === t.fileId);
    if (!file) {
      changed = true; // orphaned — its file was deleted
      continue;
    }

    let due = t.nextDueDate;
    let count = 0;
    while (due <= todayIso && count < MAX_CATCHUP_PER_TEMPLATE) {
      file.expenses.push({
        id: uid(),
        particular: t.particular,
        amount: t.amount,
        type: t.type,
        createdAt: `${due}T00:00:00.000Z`,
      });
      file.updatedAt = new Date().toISOString();
      due = addPeriod(due, t.frequency);
      count++;
      changed = true;
    }
    // Still behind after the cap — skip the rest of the backlog rather than
    // leaving nextDueDate stuck in the past forever.
    while (due <= todayIso) due = addPeriod(due, t.frequency);

    nextTemplates.push(due === t.nextDueDate ? t : { ...t, nextDueDate: due });
  }

  return {
    files: changed ? nextFiles : files,
    templates: changed ? nextTemplates : templates,
    changed,
  };
}
