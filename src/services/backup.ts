import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import JSZip from 'jszip';
import {
  loadFiles, saveFiles,
  loadDeletedFiles, saveDeletedFiles,
  loadCurrency, saveCurrency,
  loadReminderPrefs, saveReminderPrefs, ReminderPrefs,
  loadTodos, saveTodos,
  loadNotes, saveNotes,
  loadConverterPrefs, saveConverterPrefs, ConverterPrefs,
  loadRecurring, saveRecurring,
  saveLastBackupAt,
} from './storage';
import { attachmentPath, writeAttachment, deleteAllAttachments } from './attachments';
import { cacheDir, saveToDevice, SaveResult } from './fileSave';
import { ExpenseFile, DeletedExpenseFile, Currency, Note, TodoItem, RecurringTemplate } from '../types';

/**
 * Manual backup/restore — a single .zip the user saves anywhere they like
 * (including Google Drive, via the normal "Save to Drive" share-sheet
 * option or a Drive-synced folder), with every attached photo bundled
 * inside it rather than just referenced. No account, no login, no
 * automatic sync: the app stays exactly as offline as it's always been —
 * it's the user who chooses to put the file somewhere durable.
 */

const BACKUP_FORMAT_VERSION = 1;
const MANIFEST_NAME = 'backup.json';
const ATTACHMENTS_PREFIX = 'attachments/';

interface BackupData {
  files: ExpenseFile[];
  deletedFiles: DeletedExpenseFile[];
  currency: Currency;
  reminder: ReminderPrefs;
  todos: TodoItem[];
  notes: Note[];
  converter: ConverterPrefs;
  /** Absent in a backup made before recurring entries existed. */
  recurring?: RecurringTemplate[];
}

interface BackupManifest {
  formatVersion: number;
  exportedAt: string;
  data: BackupData;
}

export interface ParsedBackup {
  manifest: BackupManifest;
  zip: JSZip;
}

export interface RestorePreview {
  exportedAt: string;
  fileCount: number;
  entryCount: number;
}

function basenameOf(uri: string): string {
  return uri.split('/').pop() ?? uri;
}

/** Rewrites every photoUri in a set of files to just its basename, so the
 *  reference is portable — a device-specific absolute path means nothing
 *  on whatever device eventually restores this backup. */
function toPortable<T extends ExpenseFile>(files: T[]): T[] {
  return files.map((f) => ({
    ...f,
    expenses: f.expenses.map((e) => (e.photoUri ? { ...e, photoUri: basenameOf(e.photoUri) } : e)),
  }));
}

/** Resolves a backup's basename-only photoUri back to this device's real path. */
function toDevicePaths<T extends ExpenseFile>(files: T[]): T[] {
  return files.map((f) => ({
    ...f,
    expenses: f.expenses.map((e) => (e.photoUri ? { ...e, photoUri: attachmentPath(e.photoUri) } : e)),
  }));
}

async function buildBackupBase64(): Promise<string> {
  const [files, deletedFiles, currency, reminder, todos, notes, converter, recurring] = await Promise.all([
    loadFiles(), loadDeletedFiles(), loadCurrency(), loadReminderPrefs(), loadTodos(), loadNotes(), loadConverterPrefs(), loadRecurring(),
  ]);

  const zip = new JSZip();

  const photoUris = new Set<string>();
  for (const f of [...files, ...deletedFiles]) {
    for (const e of f.expenses) if (e.photoUri) photoUris.add(e.photoUri);
  }
  await Promise.all(
    [...photoUris].map(async (uri) => {
      try {
        const b64 = await FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.Base64 });
        zip.file(`${ATTACHMENTS_PREFIX}${basenameOf(uri)}`, b64, { base64: true });
      } catch {
        // Missing/unreadable photo — the backup still proceeds without it,
        // same "never block on one bad file" rule the PDF export follows.
      }
    })
  );

  const manifest: BackupManifest = {
    formatVersion: BACKUP_FORMAT_VERSION,
    exportedAt: new Date().toISOString(),
    data: {
      files: toPortable(files),
      deletedFiles: toPortable(deletedFiles),
      currency, reminder, todos, notes, converter, recurring,
    },
  };
  zip.file(MANIFEST_NAME, JSON.stringify(manifest));

  return zip.generateAsync({ type: 'base64' });
}

const backupFileName = (): string => `QuickExpenses_Backup_${new Date().toISOString().slice(0, 10)}`;

/** Hands the backup to the system share sheet — "Save to Drive" is a direct
 *  one-tap option there on most devices, alongside every other share target. */
export async function shareBackup(): Promise<void> {
  const base64Zip = await buildBackupBase64();
  const path = `${cacheDir()}${backupFileName()}.zip`;
  await FileSystem.writeAsStringAsync(path, base64Zip, { encoding: FileSystem.EncodingType.Base64 });
  await Sharing.shareAsync(path, { mimeType: 'application/zip', UTI: 'public.zip-archive' });
  await saveLastBackupAt(new Date().toISOString());
}

/** Saves the backup straight into a folder the user grants (Android SAF). */
export async function downloadBackup(): Promise<SaveResult> {
  const base64Zip = await buildBackupBase64();
  const result = await saveToDevice(backupFileName(), 'application/zip', base64Zip, FileSystem.EncodingType.Base64, 'zip');
  if (result.status !== 'cancelled') await saveLastBackupAt(new Date().toISOString());
  return result;
}

/**
 * Reads and validates a backup file without applying it yet — for showing
 * a confirmation prompt before anything is touched. Throws a message
 * suitable for displaying directly to the user if the file isn't a
 * recognizable QuickExpenses backup.
 */
export async function readBackup(fileUri: string): Promise<ParsedBackup> {
  let zip: JSZip;
  try {
    const base64 = await FileSystem.readAsStringAsync(fileUri, { encoding: FileSystem.EncodingType.Base64 });
    zip = await JSZip.loadAsync(base64, { base64: true });
  } catch {
    throw new Error('That file isn\'t a valid backup (couldn\'t be read as a zip).');
  }

  const manifestFile = zip.file(MANIFEST_NAME);
  if (!manifestFile) {
    throw new Error('That doesn\'t look like a QuickExpenses backup file.');
  }

  let manifest: BackupManifest;
  try {
    manifest = JSON.parse(await manifestFile.async('string'));
  } catch {
    throw new Error('This backup file is damaged and can\'t be read.');
  }

  if (
    !manifest || typeof manifest !== 'object' ||
    !manifest.data || typeof manifest.data !== 'object' ||
    !Array.isArray(manifest.data.files) || !Array.isArray(manifest.data.deletedFiles)
  ) {
    throw new Error('This backup file is damaged and can\'t be read.');
  }

  return { manifest, zip };
}

export function previewOf({ manifest }: ParsedBackup): RestorePreview {
  const fileCount = manifest.data.files.length;
  const entryCount = manifest.data.files.reduce((sum, f) => sum + f.expenses.length, 0);
  return { exportedAt: manifest.exportedAt, fileCount, entryCount };
}

/**
 * Replaces every file, deleted file, and preference with what's in the
 * backup — a full restore, not a merge, so there's no ID-collision logic
 * to get wrong. Irreversible: the caller must confirm with the user first.
 * Does not reload the live app state — call the store's loadData() after.
 */
export async function applyBackup({ manifest, zip }: ParsedBackup): Promise<void> {
  await deleteAllAttachments();

  await Promise.all(
    Object.keys(zip.files)
      .filter((path) => path.startsWith(ATTACHMENTS_PREFIX) && !zip.files[path].dir)
      .map(async (path) => {
        const base64 = await zip.files[path].async('base64');
        await writeAttachment(path.slice(ATTACHMENTS_PREFIX.length), base64);
      })
  );

  const { data } = manifest;
  await Promise.all([
    saveFiles(toDevicePaths(data.files)),
    saveDeletedFiles(toDevicePaths(data.deletedFiles)),
    saveCurrency(data.currency),
    saveReminderPrefs(data.reminder),
    saveTodos(data.todos),
    saveNotes(data.notes),
    saveConverterPrefs(data.converter),
    saveRecurring(data.recurring ?? []),
  ]);
}
