import * as FileSystem from 'expo-file-system/legacy';
import JSZip from 'jszip';
import * as storage from './storage';
import * as attachments from './attachments';
import { shareBackup, downloadBackup, readBackup, previewOf, applyBackup } from './backup';
import { ExpenseFile } from '../types';

jest.mock('./storage');
jest.mock('./attachments');
jest.mock('expo-sharing', () => ({ shareAsync: jest.fn() }));
jest.mock('expo-file-system/legacy', () => ({
  cacheDirectory: 'file:///cache/',
  EncodingType: { UTF8: 'utf8', Base64: 'base64' },
  writeAsStringAsync: jest.fn(),
  readAsStringAsync: jest.fn(),
  deleteAsync: jest.fn(),
  StorageAccessFramework: {
    requestDirectoryPermissionsAsync: jest.fn(),
    createFileAsync: jest.fn(),
  },
}));

const mockedStorage = storage as jest.Mocked<typeof storage>;
const mockedAttachments = attachments as jest.Mocked<typeof attachments>;
const readAsStringAsync = FileSystem.readAsStringAsync as jest.Mock;

const DEFAULT_CURRENCY = { code: 'INR', symbol: '₹', name: 'Indian Rupee', locale: 'en-IN' };
const DEFAULT_REMINDER = { enabled: false, hour: 20, minute: 0 };
const DEFAULT_CONVERTER = { primary: 'USD', secondary: 'INR', rate: 83 };

const makeFile = (over: Partial<ExpenseFile> = {}): ExpenseFile => ({
  id: 'f1', name: 'Trip', createdAt: '', updatedAt: '', expenses: [], ...over,
});

beforeEach(() => {
  jest.clearAllMocks();
  mockedStorage.loadFiles.mockResolvedValue([]);
  mockedStorage.loadDeletedFiles.mockResolvedValue([]);
  mockedStorage.loadCurrency.mockResolvedValue(DEFAULT_CURRENCY);
  mockedStorage.loadReminderPrefs.mockResolvedValue(DEFAULT_REMINDER);
  mockedStorage.loadTodos.mockResolvedValue([]);
  mockedStorage.loadNotes.mockResolvedValue([]);
  mockedStorage.loadConverterPrefs.mockResolvedValue(DEFAULT_CONVERTER);
  mockedStorage.loadRecurring.mockResolvedValue([]);
  mockedStorage.saveLastBackupAt.mockResolvedValue(undefined);
  mockedAttachments.attachmentPath.mockImplementation((basename: string) => `file:///documents/attachments/${basename}`);
});

describe('readBackup', () => {
  it('rejects a file that cannot be read as a zip', async () => {
    readAsStringAsync.mockResolvedValue('not actually a zip');
    await expect(readBackup('file:///picked.zip')).rejects.toThrow(/valid backup/i);
  });

  it('rejects a zip with no backup.json manifest', async () => {
    const zip = new JSZip();
    zip.file('something-else.txt', 'hello');
    readAsStringAsync.mockResolvedValue(await zip.generateAsync({ type: 'base64' }));

    await expect(readBackup('file:///picked.zip')).rejects.toThrow(/doesn.t look like/i);
  });

  it('rejects a manifest with malformed JSON', async () => {
    const zip = new JSZip();
    zip.file('backup.json', '{not valid json');
    readAsStringAsync.mockResolvedValue(await zip.generateAsync({ type: 'base64' }));

    await expect(readBackup('file:///picked.zip')).rejects.toThrow(/damaged/i);
  });

  it('rejects a manifest missing the expected data shape', async () => {
    const zip = new JSZip();
    zip.file('backup.json', JSON.stringify({ formatVersion: 1 }));
    readAsStringAsync.mockResolvedValue(await zip.generateAsync({ type: 'base64' }));

    await expect(readBackup('file:///picked.zip')).rejects.toThrow(/damaged/i);
  });

  it('accepts a valid backup, and previewOf summarizes its file/entry counts', async () => {
    const zip = new JSZip();
    const manifest = {
      formatVersion: 1,
      exportedAt: '2026-12-01T00:00:00Z',
      data: {
        files: [
          makeFile({ expenses: [{ id: 'e1' }, { id: 'e2' }] as any }),
          makeFile({ id: 'f2', expenses: [{ id: 'e3' }] as any }),
        ],
        deletedFiles: [],
        currency: DEFAULT_CURRENCY, reminder: DEFAULT_REMINDER,
        todos: [], notes: [], converter: DEFAULT_CONVERTER,
      },
    };
    zip.file('backup.json', JSON.stringify(manifest));
    readAsStringAsync.mockResolvedValue(await zip.generateAsync({ type: 'base64' }));

    const parsed = await readBackup('file:///picked.zip');
    const preview = previewOf(parsed);

    expect(preview.exportedAt).toBe('2026-12-01T00:00:00Z');
    expect(preview.fileCount).toBe(2);
    expect(preview.entryCount).toBe(3);
  });
});

describe('applyBackup', () => {
  it('wipes existing attachments, restores bundled photos under their original name, rewrites paths to this device, and saves every preference', async () => {
    const zip = new JSZip();
    zip.file('attachments/abc123.jpg', 'ZmFrZXBob3Rv', { base64: true });
    const manifest = {
      formatVersion: 1,
      exportedAt: '2026-12-01T00:00:00Z',
      data: {
        files: [makeFile({
          expenses: [{
            id: 'e1', particular: 'Taxi', amount: 10, createdAt: '', type: 'expense' as const,
            photoUri: 'abc123.jpg',
          }],
        })],
        deletedFiles: [],
        currency: { code: 'USD', symbol: '$', name: 'US Dollar', locale: 'en-US' },
        reminder: { enabled: true, hour: 9, minute: 30 },
        todos: [{ id: 't1', text: 'Buy milk', done: false, createdAt: '' }],
        notes: [{ id: 'n1', title: 'Note', body: 'body', createdAt: '', updatedAt: '' }],
        converter: { primary: 'EUR', secondary: 'INR', rate: 90 },
      },
    };

    mockedAttachments.writeAttachment.mockResolvedValue('file:///documents/attachments/abc123.jpg');

    await applyBackup({ manifest, zip });

    expect(mockedAttachments.deleteAllAttachments).toHaveBeenCalled();
    expect(mockedAttachments.writeAttachment).toHaveBeenCalledWith('abc123.jpg', 'ZmFrZXBob3Rv');

    expect(mockedStorage.saveFiles).toHaveBeenCalledWith([
      expect.objectContaining({
        expenses: [expect.objectContaining({ photoUri: 'file:///documents/attachments/abc123.jpg' })],
      }),
    ]);
    expect(mockedStorage.saveCurrency).toHaveBeenCalledWith(manifest.data.currency);
    expect(mockedStorage.saveReminderPrefs).toHaveBeenCalledWith(manifest.data.reminder);
    expect(mockedStorage.saveTodos).toHaveBeenCalledWith(manifest.data.todos);
    expect(mockedStorage.saveNotes).toHaveBeenCalledWith(manifest.data.notes);
    expect(mockedStorage.saveConverterPrefs).toHaveBeenCalledWith(manifest.data.converter);
    // A backup made before recurring entries existed has no `recurring`
    // field at all -- must default to an empty list, not crash.
    expect(mockedStorage.saveRecurring).toHaveBeenCalledWith([]);
  });

  it('restores recurring templates when the backup has them', async () => {
    const zip = new JSZip();
    const recurring = [{
      id: 'r1', fileId: 'f1', particular: 'Rent', amount: 500, type: 'expense' as const,
      frequency: 'monthly' as const, nextDueDate: '2026-07-01', createdAt: '',
    }];
    const manifest = {
      formatVersion: 1,
      exportedAt: '2026-12-01T00:00:00Z',
      data: {
        files: [makeFile()],
        deletedFiles: [],
        currency: DEFAULT_CURRENCY, reminder: DEFAULT_REMINDER,
        todos: [], notes: [], converter: DEFAULT_CONVERTER,
        recurring,
      },
    };

    await applyBackup({ manifest, zip });

    expect(mockedStorage.saveRecurring).toHaveBeenCalledWith(recurring);
  });

  it('restores an entry with no photo untouched', async () => {
    const zip = new JSZip();
    const manifest = {
      formatVersion: 1,
      exportedAt: '2026-12-01T00:00:00Z',
      data: {
        files: [makeFile({ expenses: [{ id: 'e1', particular: 'Coffee', amount: 4, createdAt: '', type: 'expense' as const }] })],
        deletedFiles: [], currency: DEFAULT_CURRENCY, reminder: DEFAULT_REMINDER,
        todos: [], notes: [], converter: DEFAULT_CONVERTER,
      },
    };

    await applyBackup({ manifest, zip });

    const [[savedFiles]] = mockedStorage.saveFiles.mock.calls;
    expect(savedFiles[0].expenses[0]).toMatchObject({ particular: 'Coffee' });
    expect(savedFiles[0].expenses[0]).not.toHaveProperty('photoUri');
  });
});

describe('shareBackup / downloadBackup', () => {
  it('shareBackup builds a zip containing bundled photos and the manifest, then records the backup time', async () => {
    mockedStorage.loadFiles.mockResolvedValue([
      makeFile({ expenses: [{ id: 'e1', particular: 'Taxi', amount: 10, createdAt: '', type: 'expense', photoUri: 'file:///documents/attachments/abc123.jpg' } as any] }),
    ]);
    readAsStringAsync.mockResolvedValue('ZmFrZXBob3Rv'); // the "photo" bytes read off disk

    await shareBackup();

    expect(readAsStringAsync).toHaveBeenCalledWith(
      'file:///documents/attachments/abc123.jpg',
      { encoding: 'base64' }
    );
    const Sharing = require('expo-sharing');
    expect(Sharing.shareAsync).toHaveBeenCalledWith(
      expect.stringContaining('QuickExpenses_Backup_'),
      { mimeType: 'application/zip', UTI: 'public.zip-archive' }
    );
    expect(mockedStorage.saveLastBackupAt).toHaveBeenCalled();
  });

  it('downloadBackup does not record a backup time when the user cancels the folder picker', async () => {
    const SAF = FileSystem.StorageAccessFramework as any;
    mockedStorage.loadDownloadDir.mockResolvedValue(null);
    SAF.requestDirectoryPermissionsAsync.mockResolvedValue({ granted: false });
    const ORIGINAL_OS = require('react-native').Platform.OS;
    require('react-native').Platform.OS = 'android';

    const result = await downloadBackup();

    expect(result).toEqual({ status: 'cancelled' });
    expect(mockedStorage.saveLastBackupAt).not.toHaveBeenCalled();
    require('react-native').Platform.OS = ORIGINAL_OS;
  });
});
