import { useStore } from './useStore';
import * as storage from '../services/storage';
import * as attachments from '../services/attachments';
import * as notifications from '../services/notifications';
import * as biometric from '../services/biometric';
import { ExpenseFile } from '../types';

jest.mock('../services/storage');
jest.mock('../services/attachments');
jest.mock('../services/notifications');
jest.mock('../services/biometric');

const mockedStorage = storage as jest.Mocked<typeof storage>;
const mockedAttachments = attachments as jest.Mocked<typeof attachments>;
const mockedNotifications = notifications as jest.Mocked<typeof notifications>;
const mockedBiometric = biometric as jest.Mocked<typeof biometric>;

const DAY = 24 * 60 * 60 * 1000;

const DEFAULT_CONVERTER = { primary: 'USD', secondary: 'INR', rate: 83 };

function resetStore() {
  useStore.setState({
    files: [],
    deletedFiles: [],
    isLoading: true,
    showCurrencyPickerOnLaunch: false,
    showFirstRunNotice: false,
    reminder: { enabled: false, hour: 20, minute: 0 },
    todos: [],
    notes: [],
    converter: DEFAULT_CONVERTER,
    biometricSupported: false,
    biometricEnabled: false,
    showBiometricPrompt: false,
    isAppLocked: false,
  });
}

function makeFile(over: Partial<ExpenseFile> = {}): ExpenseFile {
  const now = new Date().toISOString();
  return {
    id: 'f1',
    name: 'Trip',
    expenses: [],
    createdAt: now,
    updatedAt: now,
    ...over,
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  resetStore();
  mockedStorage.loadFiles.mockResolvedValue([]);
  mockedStorage.loadDeletedFiles.mockResolvedValue([]);
  mockedStorage.loadCurrency.mockResolvedValue({
    code: 'INR', name: 'Indian Rupee', symbol: '₹', locale: 'en-IN',
  });
  mockedStorage.isFirstLaunch.mockResolvedValue(false);
  mockedStorage.hasSeeded.mockResolvedValue(true);
  mockedStorage.loadReminderPrefs.mockResolvedValue({ enabled: false, hour: 20, minute: 0 });
  mockedStorage.hasAcknowledgedNotice.mockResolvedValue(true);
  mockedNotifications.requestNotificationPermission.mockResolvedValue(true);
  mockedNotifications.scheduleDailyReminder.mockResolvedValue(undefined);
  mockedNotifications.cancelDailyReminder.mockResolvedValue(undefined);
  mockedStorage.loadTodos.mockResolvedValue([]);
  mockedStorage.loadNotes.mockResolvedValue([]);
  mockedStorage.loadConverterPrefs.mockResolvedValue(DEFAULT_CONVERTER);
  mockedStorage.loadBiometricEnabled.mockResolvedValue(false);
  mockedStorage.hasSeenBiometricPrompt.mockResolvedValue(true);
  mockedStorage.loadRecurring.mockResolvedValue([]);
  mockedBiometric.isBiometricAvailable.mockResolvedValue(false);
  mockedBiometric.authenticate.mockResolvedValue(true);
});

describe('loadData — default file seeding', () => {
  it('seeds two starter files when never seeded and no files exist', async () => {
    mockedStorage.hasSeeded.mockResolvedValue(false);

    await useStore.getState().loadData();

    const names = useStore.getState().files.map(f => f.name);
    expect(names).toEqual(['Project 1', 'Project 2']);
    expect(mockedStorage.markSeeded).toHaveBeenCalled();
  });

  it('seeds even when firstLaunch is false (install predates the feature)', async () => {
    mockedStorage.hasSeeded.mockResolvedValue(false);
    mockedStorage.isFirstLaunch.mockResolvedValue(false);

    await useStore.getState().loadData();

    expect(useStore.getState().files).toHaveLength(2);
  });

  it('never seeds once already seeded — deleting the defaults sticks', async () => {
    mockedStorage.hasSeeded.mockResolvedValue(true);

    await useStore.getState().loadData();

    expect(useStore.getState().files).toEqual([]);
    expect(mockedStorage.saveFiles).not.toHaveBeenCalled();
  });

  it('does not overwrite existing user files', async () => {
    mockedStorage.hasSeeded.mockResolvedValue(false);
    mockedStorage.loadFiles.mockResolvedValue([makeFile({ name: 'My Real Data' })]);

    await useStore.getState().loadData();

    expect(useStore.getState().files.map(f => f.name)).toEqual(['My Real Data']);
  });
});

describe('first-run notice', () => {
  it('shows on load when never acknowledged', async () => {
    mockedStorage.hasAcknowledgedNotice.mockResolvedValue(false);
    await useStore.getState().loadData();
    expect(useStore.getState().showFirstRunNotice).toBe(true);
  });

  it('stays hidden once acknowledged, and persists the flag', async () => {
    mockedStorage.hasAcknowledgedNotice.mockResolvedValue(false);
    await useStore.getState().loadData();

    useStore.getState().acknowledgeFirstRunNotice();

    expect(useStore.getState().showFirstRunNotice).toBe(false);
    expect(mockedStorage.markNoticeAcknowledged).toHaveBeenCalled();
  });
});

describe('loadData — 30-day retention', () => {
  it('prunes deleted files older than 30 days and frees their photos', async () => {
    const stale = {
      ...makeFile({ id: 'old', expenses: [
        { id: 'e1', particular: 'x', amount: 1, createdAt: '', photoUri: 'file:///p.jpg' },
      ] }),
      deletedAt: new Date(Date.now() - 31 * DAY).toISOString(),
    };
    const fresh = {
      ...makeFile({ id: 'new' }),
      deletedAt: new Date(Date.now() - 2 * DAY).toISOString(),
    };
    mockedStorage.loadDeletedFiles.mockResolvedValue([stale, fresh]);

    await useStore.getState().loadData();

    expect(useStore.getState().deletedFiles.map(f => f.id)).toEqual(['new']);
    expect(mockedAttachments.deleteAttachment).toHaveBeenCalledWith('file:///p.jpg');
  });

  it('keeps everything when nothing has expired', async () => {
    const fresh = {
      ...makeFile({ id: 'new' }),
      deletedAt: new Date(Date.now() - 1 * DAY).toISOString(),
    };
    mockedStorage.loadDeletedFiles.mockResolvedValue([fresh]);

    await useStore.getState().loadData();

    expect(useStore.getState().deletedFiles).toHaveLength(1);
    expect(mockedStorage.saveDeletedFiles).not.toHaveBeenCalled();
  });
});

describe('delete / restore lifecycle', () => {
  it('moves a deleted file into Recently Deleted rather than dropping it', () => {
    useStore.setState({ files: [makeFile({ id: 'f1' })] });

    useStore.getState().deleteFile('f1');

    expect(useStore.getState().files).toHaveLength(0);
    expect(useStore.getState().deletedFiles.map(f => f.id)).toEqual(['f1']);
  });

  it('restores a file back to the active list', () => {
    useStore.setState({ files: [makeFile({ id: 'f1' })] });
    useStore.getState().deleteFile('f1');

    useStore.getState().restoreFile('f1');

    expect(useStore.getState().files.map(f => f.id)).toEqual(['f1']);
    expect(useStore.getState().deletedFiles).toHaveLength(0);
  });

  it('frees photos when a file is permanently deleted', () => {
    const withPhoto = makeFile({
      id: 'f1',
      expenses: [
        { id: 'e1', particular: 'x', amount: 1, createdAt: '', photoUri: 'file:///a.jpg' },
      ],
    });
    useStore.setState({ files: [withPhoto] });
    useStore.getState().deleteFile('f1');

    useStore.getState().permanentlyDeleteFile('f1');

    expect(useStore.getState().deletedFiles).toHaveLength(0);
    expect(mockedAttachments.deleteAttachment).toHaveBeenCalledWith('file:///a.jpg');
  });

  it('frees photos for every file when clearing all', () => {
    useStore.setState({
      files: [
        makeFile({ id: 'f1', expenses: [
          { id: 'e1', particular: 'x', amount: 1, createdAt: '', photoUri: 'file:///a.jpg' },
        ] }),
        makeFile({ id: 'f2', expenses: [
          { id: 'e2', particular: 'y', amount: 2, createdAt: '', photoUri: 'file:///b.jpg' },
        ] }),
      ],
    });
    useStore.getState().deleteFile('f1');
    useStore.getState().deleteFile('f2');

    useStore.getState().clearDeletedFiles();

    expect(useStore.getState().deletedFiles).toHaveLength(0);
    expect(mockedAttachments.deleteAttachment).toHaveBeenCalledWith('file:///a.jpg');
    expect(mockedAttachments.deleteAttachment).toHaveBeenCalledWith('file:///b.jpg');
  });
});

describe('expenses', () => {
  it('appends an expense with its note and photo', () => {
    useStore.setState({ files: [makeFile({ id: 'f1' })] });

    useStore.getState().addExpense('f1', 'Coffee', 4.5, 'expense', {
      note: 'with the team',
      photoUri: 'file:///c.jpg',
    });

    const [e] = useStore.getState().getFile('f1')!.expenses;
    expect(e.particular).toBe('Coffee');
    expect(e.amount).toBe(4.5);
    expect(e.type).toBe('expense');
    expect(e.note).toBe('with the team');
    expect(e.photoUri).toBe('file:///c.jpg');
  });

  it('appends an income entry', () => {
    useStore.setState({ files: [makeFile({ id: 'f1' })] });

    useStore.getState().addExpense('f1', 'Freelance payment', 500, 'income');

    const [e] = useStore.getState().getFile('f1')!.expenses;
    expect(e.type).toBe('income');
  });

  it('updateExpense can change an entry from expense to income', () => {
    useStore.setState({ files: [makeFile({ id: 'f1' })] });
    useStore.getState().addExpense('f1', 'Refund', 50, 'expense');
    const [added] = useStore.getState().getFile('f1')!.expenses;

    useStore.getState().updateExpense('f1', added.id, 'Refund', 50, 'income');

    const [updated] = useStore.getState().getFile('f1')!.expenses;
    expect(updated.type).toBe('income');
  });

  it('removes only the targeted expense', () => {
    useStore.setState({ files: [makeFile({ id: 'f1' })] });
    const add = useStore.getState().addExpense;
    add('f1', 'A', 1, 'expense');
    add('f1', 'B', 2, 'expense');
    const [first] = useStore.getState().getFile('f1')!.expenses;

    useStore.getState().deleteExpense('f1', first.id);

    const left = useStore.getState().getFile('f1')!.expenses.map(e => e.particular);
    expect(left).toEqual(['B']);
  });
});

describe('budgets', () => {
  it('sets a budget on a file', () => {
    useStore.setState({ files: [makeFile({ id: 'f1' })] });

    useStore.getState().setFileBudget('f1', 5000);

    expect(useStore.getState().getFile('f1')?.budget).toBe(5000);
  });

  it('clears a budget when given undefined', () => {
    useStore.setState({ files: [makeFile({ id: 'f1', budget: 5000 })] });

    useStore.getState().setFileBudget('f1', undefined);

    expect(useStore.getState().getFile('f1')?.budget).toBeUndefined();
  });

  it('treats a budget of 0 as unset', () => {
    useStore.setState({ files: [makeFile({ id: 'f1' })] });

    useStore.getState().setFileBudget('f1', 0);

    expect(useStore.getState().getFile('f1')?.budget).toBeUndefined();
  });
});

describe('recurring entries', () => {
  it('adds a template and immediately creates its first occurrence', () => {
    useStore.setState({ files: [makeFile({ id: 'f1' })], recurring: [] });

    useStore.getState().addRecurring('f1', 'Rent', 1000, 'expense', 'monthly');

    const file = useStore.getState().getFile('f1')!;
    expect(file.expenses).toHaveLength(1);
    expect(file.expenses[0]).toMatchObject({ particular: 'Rent', amount: 1000, type: 'expense' });
    expect(useStore.getState().recurringForFile('f1')).toHaveLength(1);
    expect(mockedStorage.saveFiles).toHaveBeenCalled();
    expect(mockedStorage.saveRecurring).toHaveBeenCalled();
  });

  it('ignores a blank particular or non-positive amount', () => {
    useStore.setState({ files: [makeFile({ id: 'f1' })], recurring: [] });

    useStore.getState().addRecurring('f1', '   ', 1000, 'expense', 'monthly');
    useStore.getState().addRecurring('f1', 'Rent', 0, 'expense', 'monthly');

    expect(useStore.getState().recurring).toHaveLength(0);
  });

  it('deletes a recurring template without touching past entries', () => {
    useStore.setState({ files: [makeFile({ id: 'f1' })], recurring: [] });
    useStore.getState().addRecurring('f1', 'Rent', 1000, 'expense', 'monthly');
    const [template] = useStore.getState().recurring;

    useStore.getState().deleteRecurring(template.id);

    expect(useStore.getState().recurring).toHaveLength(0);
    expect(useStore.getState().getFile('f1')!.expenses).toHaveLength(1); // unaffected
  });

  it('loadData creates a due occurrence and drops a template whose file was deleted', async () => {
    const todayIso = new Date().toISOString().slice(0, 10);
    mockedStorage.loadFiles.mockResolvedValue([makeFile({ id: 'f1' })]);
    mockedStorage.loadRecurring.mockResolvedValue([
      {
        id: 'r1', fileId: 'f1', particular: 'Rent', amount: 1000, type: 'expense',
        frequency: 'monthly', nextDueDate: todayIso, createdAt: '',
      },
      {
        id: 'r2', fileId: 'missing-file', particular: 'Gym', amount: 50, type: 'expense',
        frequency: 'monthly', nextDueDate: todayIso, createdAt: '',
      },
    ]);

    await useStore.getState().loadData();

    expect(useStore.getState().getFile('f1')!.expenses).toHaveLength(1);
    expect(useStore.getState().recurring).toHaveLength(1);
    expect(useStore.getState().recurring[0].id).toBe('r1');
  });
});

describe('daily reminder', () => {
  it('schedules and persists when enabled with permission granted', async () => {
    const ok = await useStore.getState().setReminderEnabled(true);

    expect(ok).toBe(true);
    expect(useStore.getState().reminder.enabled).toBe(true);
    expect(mockedNotifications.scheduleDailyReminder).toHaveBeenCalledWith(20, 0);
    expect(mockedStorage.saveReminderPrefs).toHaveBeenCalledWith(
      expect.objectContaining({ enabled: true })
    );
  });

  it('stays off and does not schedule when permission is denied', async () => {
    mockedNotifications.requestNotificationPermission.mockResolvedValue(false);

    const ok = await useStore.getState().setReminderEnabled(true);

    expect(ok).toBe(false);
    expect(useStore.getState().reminder.enabled).toBe(false);
    expect(mockedNotifications.scheduleDailyReminder).not.toHaveBeenCalled();
  });

  it('cancels the scheduled reminder when turned off', async () => {
    await useStore.getState().setReminderEnabled(true);
    await useStore.getState().setReminderEnabled(false);

    expect(mockedNotifications.cancelDailyReminder).toHaveBeenCalled();
    expect(useStore.getState().reminder.enabled).toBe(false);
  });

  it('reschedules at the new time only while enabled', async () => {
    await useStore.getState().setReminderTime(7, 30);
    expect(mockedNotifications.scheduleDailyReminder).not.toHaveBeenCalled();
    expect(useStore.getState().reminder).toMatchObject({ hour: 7, minute: 30 });

    await useStore.getState().setReminderEnabled(true);
    await useStore.getState().setReminderTime(9, 0);
    expect(mockedNotifications.scheduleDailyReminder).toHaveBeenLastCalledWith(9, 0);
  });

  it('re-asserts the schedule on load when previously enabled', async () => {
    mockedStorage.loadReminderPrefs.mockResolvedValue({ enabled: true, hour: 8, minute: 30 });

    await useStore.getState().loadData();

    expect(useStore.getState().reminder).toEqual({ enabled: true, hour: 8, minute: 30 });
    expect(mockedNotifications.scheduleDailyReminder).toHaveBeenCalledWith(8, 30);
  });
});

describe('to-do list', () => {
  it('adds a task to the front of the list', () => {
    useStore.getState().addTodo('Buy milk');
    useStore.getState().addTodo('Pay rent');

    const texts = useStore.getState().todos.map(t => t.text);
    expect(texts).toEqual(['Pay rent', 'Buy milk']);
    expect(mockedStorage.saveTodos).toHaveBeenCalled();
  });

  it('ignores a blank task', () => {
    useStore.getState().addTodo('   ');
    expect(useStore.getState().todos).toHaveLength(0);
  });

  it('toggles done without touching other tasks', () => {
    useStore.getState().addTodo('A');
    useStore.getState().addTodo('B');
    const [second] = useStore.getState().todos; // 'B', added last -> at the front

    useStore.getState().toggleTodo(second.id);

    const todos = useStore.getState().todos;
    expect(todos.find(t => t.id === second.id)?.done).toBe(true);
    expect(todos.find(t => t.id !== second.id)?.done).toBe(false);
  });

  it('deletes a task', () => {
    useStore.getState().addTodo('A');
    const [item] = useStore.getState().todos;

    useStore.getState().deleteTodo(item.id);

    expect(useStore.getState().todos).toHaveLength(0);
  });

  it('restores a deleted task at its original position', () => {
    useStore.getState().addTodo('A');
    useStore.getState().addTodo('B');
    useStore.getState().addTodo('C'); // order: C, B, A
    const middle = useStore.getState().todos[1]; // 'B'

    useStore.getState().deleteTodo(middle.id);
    useStore.getState().restoreTodo(middle, 1);

    const texts = useStore.getState().todos.map(t => t.text);
    expect(texts).toEqual(['C', 'B', 'A']);
  });

  it('clears only completed tasks', () => {
    useStore.getState().addTodo('Keep');
    useStore.getState().addTodo('Done');
    const [done] = useStore.getState().todos;
    useStore.getState().toggleTodo(done.id);

    useStore.getState().clearCompletedTodos();

    const texts = useStore.getState().todos.map(t => t.text);
    expect(texts).toEqual(['Keep']);
  });
});

describe('notepad', () => {
  it('adds a note to the front of the list', () => {
    useStore.getState().addNote('Groceries', 'Milk, eggs');
    useStore.getState().addNote('Ideas', 'Ship it');

    const titles = useStore.getState().notes.map(n => n.title);
    expect(titles).toEqual(['Ideas', 'Groceries']);
    expect(mockedStorage.saveNotes).toHaveBeenCalled();
  });

  it('ignores a completely empty note', () => {
    useStore.getState().addNote('  ', '  ');
    expect(useStore.getState().notes).toHaveLength(0);
  });

  it('updates an existing note', () => {
    useStore.getState().addNote('Old title', 'Old body');
    const [note] = useStore.getState().notes;

    useStore.getState().updateNote(note.id, 'New title', 'New body');

    const updated = useStore.getState().notes[0];
    expect(updated.title).toBe('New title');
    expect(updated.body).toBe('New body');
    expect(updated.createdAt).toBe(note.createdAt); // unchanged
  });

  it('deletes a note', () => {
    useStore.getState().addNote('A', 'B');
    const [note] = useStore.getState().notes;

    useStore.getState().deleteNote(note.id);

    expect(useStore.getState().notes).toHaveLength(0);
  });

  it('restores a deleted note at its original position', () => {
    useStore.getState().addNote('First', '');
    useStore.getState().addNote('Second', '');
    const [second] = useStore.getState().notes;

    useStore.getState().deleteNote(second.id);
    useStore.getState().restoreNote(second, 0);

    const titles = useStore.getState().notes.map(n => n.title);
    expect(titles).toEqual(['Second', 'First']);
  });
});

describe('currency converter', () => {
  it('merges partial preference updates and persists them', () => {
    useStore.getState().setConverterPrefs({ rate: 90 });

    expect(useStore.getState().converter).toEqual({ primary: 'USD', secondary: 'INR', rate: 90 });
    expect(mockedStorage.saveConverterPrefs).toHaveBeenCalledWith(
      expect.objectContaining({ rate: 90 })
    );
  });

  it('swaps currencies and inverts the rate', () => {
    useStore.setState({ converter: { primary: 'USD', secondary: 'INR', rate: 80 } });

    useStore.getState().swapConverterCurrencies();

    const { primary, secondary, rate } = useStore.getState().converter;
    expect(primary).toBe('INR');
    expect(secondary).toBe('USD');
    expect(rate).toBeCloseTo(1 / 80, 6);
  });
});

describe('app lock (Face ID / fingerprint)', () => {
  it('requires a live auth check before turning on, and persists on success', async () => {
    const ok = await useStore.getState().setBiometricEnabled(true);

    expect(ok).toBe(true);
    expect(mockedBiometric.authenticate).toHaveBeenCalled();
    expect(useStore.getState().biometricEnabled).toBe(true);
    expect(mockedStorage.saveBiometricEnabled).toHaveBeenCalledWith(true);
  });

  it('stays off when the auth check fails or is cancelled', async () => {
    mockedBiometric.authenticate.mockResolvedValue(false);

    const ok = await useStore.getState().setBiometricEnabled(true);

    expect(ok).toBe(false);
    expect(useStore.getState().biometricEnabled).toBe(false);
    expect(mockedStorage.saveBiometricEnabled).not.toHaveBeenCalled();
  });

  it('turns off without requiring auth (already inside the unlocked app)', async () => {
    useStore.setState({ biometricEnabled: true });
    mockedBiometric.authenticate.mockClear();

    const ok = await useStore.getState().setBiometricEnabled(false);

    expect(ok).toBe(true);
    expect(mockedBiometric.authenticate).not.toHaveBeenCalled();
    expect(useStore.getState().biometricEnabled).toBe(false);
  });

  it('unlockApp clears isAppLocked only on a successful auth', async () => {
    useStore.setState({ isAppLocked: true });
    mockedBiometric.authenticate.mockResolvedValueOnce(false);
    expect(await useStore.getState().unlockApp()).toBe(false);
    expect(useStore.getState().isAppLocked).toBe(true);

    mockedBiometric.authenticate.mockResolvedValueOnce(true);
    expect(await useStore.getState().unlockApp()).toBe(true);
    expect(useStore.getState().isAppLocked).toBe(false);
  });

  it('lockApp only re-locks when the lock feature is actually on', () => {
    useStore.setState({ biometricEnabled: false, isAppLocked: false });
    useStore.getState().lockApp();
    expect(useStore.getState().isAppLocked).toBe(false);

    useStore.setState({ biometricEnabled: true, isAppLocked: false });
    useStore.getState().lockApp();
    expect(useStore.getState().isAppLocked).toBe(true);
  });

  it('loadData starts the app locked whenever the lock was left on', async () => {
    mockedStorage.loadBiometricEnabled.mockResolvedValue(true);

    await useStore.getState().loadData();

    expect(useStore.getState().isAppLocked).toBe(true);
  });

  it('offers the one-time biometric prompt only when supported, off, and unseen', async () => {
    mockedBiometric.isBiometricAvailable.mockResolvedValue(true);
    mockedStorage.hasSeenBiometricPrompt.mockResolvedValue(false);

    await useStore.getState().loadData();

    expect(useStore.getState().showBiometricPrompt).toBe(true);
  });

  it('dismissing the prompt persists so it never reappears', async () => {
    useStore.setState({ showBiometricPrompt: true });

    useStore.getState().dismissBiometricPrompt();

    expect(useStore.getState().showBiometricPrompt).toBe(false);
    expect(mockedStorage.markBiometricPromptSeen).toHaveBeenCalled();
  });
});

describe('resetAllData', () => {
  it('cancels the reminder, wipes storage, and reloads exactly like a fresh install', async () => {
    // clearAllData wipes the "seeded" and files keys too, so the reload
    // after it should behave as if nothing had ever been saved.
    mockedStorage.hasSeeded.mockResolvedValue(false);
    mockedStorage.loadFiles.mockResolvedValue([]);

    await useStore.getState().resetAllData();

    expect(mockedNotifications.cancelDailyReminder).toHaveBeenCalled();
    expect(mockedStorage.clearAllData).toHaveBeenCalled();
    expect(useStore.getState().files.map(f => f.name)).toEqual(['Project 1', 'Project 2']);
    expect(useStore.getState().isLoading).toBe(false);
  });

  it('cancels the reminder before wiping storage', async () => {
    const order: string[] = [];
    mockedNotifications.cancelDailyReminder.mockImplementation(async () => { order.push('cancel'); });
    mockedStorage.clearAllData.mockImplementation(async () => { order.push('clear'); });

    await useStore.getState().resetAllData();

    expect(order).toEqual(['cancel', 'clear']);
  });
});
