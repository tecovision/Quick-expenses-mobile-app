import * as FileSystem from 'expo-file-system/legacy';
import * as Print from 'expo-print';
import * as storage from './storage';
import { safeFileName, escapeHtml, downloadPDF, exportToPDF } from './export';
import { ExpenseFile } from '../types';

jest.mock('./storage');
jest.mock('expo-print', () => ({ printToFileAsync: jest.fn() }));
jest.mock('expo-sharing', () => ({ shareAsync: jest.fn() }));
jest.mock('expo-intent-launcher', () => ({ startActivityAsync: jest.fn() }));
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
const SAF = FileSystem.StorageAccessFramework as jest.Mocked<typeof FileSystem.StorageAccessFramework>;
const writeAsStringAsync = FileSystem.writeAsStringAsync as jest.Mock;
const readAsStringAsync = FileSystem.readAsStringAsync as jest.Mock;
const printToFileAsync = Print.printToFileAsync as jest.Mock;

const makeFile = (): ExpenseFile => ({
  id: 'f1', name: 'June Trip', createdAt: '', updatedAt: '',
  expenses: [{ id: 'e1', particular: 'Taxi', amount: 12.5, createdAt: '2026-06-01T10:00:00Z' }],
});

describe('escapeHtml', () => {
  it('neutralizes a script tag injected via a file or expense name', () => {
    const out = escapeHtml('<script>alert(1)</script>');
    expect(out).toBe('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(out).not.toContain('<script>');
  });

  it('escapes attribute-breaking quotes', () => {
    expect(escapeHtml('" onerror="x')).toBe('&quot; onerror=&quot;x');
  });

  it('escapes ampersands first so entities are not double-broken', () => {
    expect(escapeHtml('a & <b>')).toBe('a &amp; &lt;b&gt;');
  });

  it('leaves ordinary text untouched', () => {
    expect(escapeHtml('Office supplies 2024')).toBe('Office supplies 2024');
  });
});

describe('safeFileName', () => {
  it('strips path traversal sequences', () => {
    const out = safeFileName('../../etc/passwd');
    expect(out).not.toContain('..');
    expect(out).not.toContain('/');
  });

  it('replaces spaces with underscores', () => {
    expect(safeFileName('My Expenses 2024')).toBe('My_Expenses_2024');
  });

  it('falls back when the name has no usable characters', () => {
    expect(safeFileName('///')).toBe('expense_file');
    expect(safeFileName('')).toBe('expense_file');
  });

  it('caps the length', () => {
    expect(safeFileName('a'.repeat(200)).length).toBeLessThanOrEqual(80);
  });
});

describe('downloadPDF (Android)', () => {
  const ORIGINAL_OS = require('react-native').Platform.OS;

  beforeEach(() => {
    jest.clearAllMocks();
    require('react-native').Platform.OS = 'android';
    printToFileAsync.mockResolvedValue({ uri: 'file:///cache/tmp.pdf' });
    readAsStringAsync.mockResolvedValue('ZmFrZXBkZg==');
    SAF.createFileAsync.mockResolvedValue('content://downloads/June_Trip.pdf');
    SAF.requestDirectoryPermissionsAsync.mockResolvedValue({
      granted: true, directoryUri: 'content://tree/downloads',
    } as any);
  });

  afterAll(() => { require('react-native').Platform.OS = ORIGINAL_OS; });

  it('writes straight into a previously granted folder without prompting', async () => {
    mockedStorage.loadDownloadDir.mockResolvedValue('content://tree/downloads');

    const res = await downloadPDF(makeFile());

    expect(res).toEqual({
      status: 'saved',
      uri: 'content://downloads/June_Trip.pdf',
      mimeType: 'application/pdf',
    });
    expect(SAF.requestDirectoryPermissionsAsync).not.toHaveBeenCalled();
    expect(SAF.createFileAsync).toHaveBeenCalledWith(
      'content://tree/downloads', 'June_Trip', 'application/pdf'
    );
    expect(writeAsStringAsync).toHaveBeenCalled();
  });

  it('asks for a folder the first time and remembers it', async () => {
    mockedStorage.loadDownloadDir.mockResolvedValue(null);

    const res = await downloadPDF(makeFile());

    expect(res.status).toBe('saved');
    expect(SAF.requestDirectoryPermissionsAsync).toHaveBeenCalled();
    expect(mockedStorage.saveDownloadDir).toHaveBeenCalledWith('content://tree/downloads');
  });

  it('drops a stale grant, re-asks, and still saves', async () => {
    mockedStorage.loadDownloadDir.mockResolvedValue('content://tree/gone');
    SAF.createFileAsync
      .mockRejectedValueOnce(new Error('permission revoked'))
      .mockResolvedValueOnce('content://tree/downloads/June_Trip.pdf');

    const res = await downloadPDF(makeFile());

    expect(res.status).toBe('saved');
    expect(mockedStorage.clearDownloadDir).toHaveBeenCalled();
    expect(SAF.requestDirectoryPermissionsAsync).toHaveBeenCalled();
  });

  it('reports cancellation when the user dismisses the folder picker', async () => {
    mockedStorage.loadDownloadDir.mockResolvedValue(null);
    SAF.requestDirectoryPermissionsAsync.mockResolvedValue({ granted: false } as any);

    const res = await downloadPDF(makeFile());

    expect(res).toEqual({ status: 'cancelled' });
    expect(writeAsStringAsync).not.toHaveBeenCalled();
  });
});

describe('exportToPDF — attached photos', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    printToFileAsync.mockResolvedValue({ uri: 'file:///cache/out.pdf' });
  });

  const makeFileWithPhoto = (photoUri: string): ExpenseFile => ({
    id: 'f1', name: 'Trip', createdAt: '', updatedAt: '',
    expenses: [{
      id: 'e1', particular: 'Taxi', amount: 12.5, createdAt: '2026-06-01T10:00:00Z',
      photoUri,
    }],
  });

  it('embeds the attached photo as a base64 data URI in the generated HTML', async () => {
    readAsStringAsync.mockResolvedValue('ZmFrZWJhc2U2NA==');

    await exportToPDF(makeFileWithPhoto('file:///documents/attachments/abc.jpg'));

    expect(readAsStringAsync).toHaveBeenCalledWith(
      'file:///documents/attachments/abc.jpg',
      { encoding: 'base64' }
    );
    const html = printToFileAsync.mock.calls[0][0].html as string;
    expect(html).toContain('data:image/jpeg;base64,ZmFrZWJhc2U2NA==');
    expect(html).toContain('class="attachment"');
  });

  it('omits the image without throwing when the photo file cannot be read', async () => {
    readAsStringAsync.mockRejectedValue(new Error('file missing'));

    await expect(exportToPDF(makeFileWithPhoto('file:///documents/attachments/gone.jpg')))
      .resolves.toBeUndefined();

    const html = printToFileAsync.mock.calls[0][0].html as string;
    expect(html).not.toContain('<img');
  });
});

describe('exportToPDF — income tracking', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    printToFileAsync.mockResolvedValue({ uri: 'file:///cache/out.pdf' });
  });

  it('keeps the single plain Total row for an expense-only file, unchanged', async () => {
    await exportToPDF(makeFile());

    const html = printToFileAsync.mock.calls[0][0].html as string;
    expect(html).toContain('>Total<');
    expect(html).not.toContain('>Income<');
    expect(html).not.toContain('>Balance<');
  });

  it('shows an Income/Expenses/Balance breakdown once the file has any income', async () => {
    const file: ExpenseFile = {
      id: 'f1', name: 'Freelance', createdAt: '', updatedAt: '',
      expenses: [
        { id: 'e1', particular: 'Client payment', amount: 500, type: 'income', createdAt: '2026-06-01T10:00:00Z' },
        { id: 'e2', particular: 'Software', amount: 200, type: 'expense', createdAt: '2026-06-02T10:00:00Z' },
      ],
    };

    await exportToPDF(file);

    const html = printToFileAsync.mock.calls[0][0].html as string;
    expect(html).toContain('>Income<');
    expect(html).toContain('>Expenses<');
    expect(html).toContain('>Balance<');
    expect(html).not.toContain('>Total<');
    // Income row shows the + sign on the per-entry amount too.
    expect(html).toContain('+₹500.00');
    expect(html).toContain('−₹200.00');
  });
});
