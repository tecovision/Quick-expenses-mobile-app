import * as FileSystem from 'expo-file-system/legacy';
import * as storage from './storage';
import { saveToDevice } from './fileSave';

jest.mock('./storage');
jest.mock('expo-sharing', () => ({ shareAsync: jest.fn() }));
jest.mock('expo-intent-launcher', () => ({ startActivityAsync: jest.fn() }));
jest.mock('expo-file-system/legacy', () => ({
  cacheDirectory: 'file:///cache/',
  EncodingType: { UTF8: 'utf8', Base64: 'base64' },
  writeAsStringAsync: jest.fn(),
  StorageAccessFramework: {
    requestDirectoryPermissionsAsync: jest.fn(),
    createFileAsync: jest.fn(),
  },
}));

const mockedStorage = storage as jest.Mocked<typeof storage>;
const SAF = FileSystem.StorageAccessFramework as jest.Mocked<typeof FileSystem.StorageAccessFramework>;
const writeAsStringAsync = FileSystem.writeAsStringAsync as jest.Mock;

describe('saveToDevice (Android)', () => {
  const ORIGINAL_OS = require('react-native').Platform.OS;

  beforeEach(() => {
    jest.clearAllMocks();
    require('react-native').Platform.OS = 'android';
    SAF.createFileAsync.mockResolvedValue('content://downloads/backup.zip');
    SAF.requestDirectoryPermissionsAsync.mockResolvedValue({
      granted: true, directoryUri: 'content://tree/downloads',
    } as any);
  });

  afterAll(() => { require('react-native').Platform.OS = ORIGINAL_OS; });

  it('writes straight into a previously granted folder without prompting', async () => {
    mockedStorage.loadDownloadDir.mockResolvedValue('content://tree/downloads');

    const res = await saveToDevice('backup', 'application/zip', 'base64data', FileSystem.EncodingType.Base64, 'zip');

    expect(res).toEqual({
      status: 'saved',
      uri: 'content://downloads/backup.zip',
      mimeType: 'application/zip',
    });
    expect(SAF.requestDirectoryPermissionsAsync).not.toHaveBeenCalled();
    expect(SAF.createFileAsync).toHaveBeenCalledWith(
      'content://tree/downloads', 'backup', 'application/zip'
    );
    expect(writeAsStringAsync).toHaveBeenCalled();
  });

  it('asks for a folder the first time and remembers it', async () => {
    mockedStorage.loadDownloadDir.mockResolvedValue(null);

    const res = await saveToDevice('backup', 'application/zip', 'base64data', FileSystem.EncodingType.Base64, 'zip');

    expect(res.status).toBe('saved');
    expect(SAF.requestDirectoryPermissionsAsync).toHaveBeenCalled();
    expect(mockedStorage.saveDownloadDir).toHaveBeenCalledWith('content://tree/downloads');
  });

  it('drops a stale grant, re-asks, and still saves', async () => {
    mockedStorage.loadDownloadDir.mockResolvedValue('content://tree/gone');
    SAF.createFileAsync
      .mockRejectedValueOnce(new Error('permission revoked'))
      .mockResolvedValueOnce('content://tree/downloads/backup.zip');

    const res = await saveToDevice('backup', 'application/zip', 'base64data', FileSystem.EncodingType.Base64, 'zip');

    expect(res.status).toBe('saved');
    expect(mockedStorage.clearDownloadDir).toHaveBeenCalled();
    expect(SAF.requestDirectoryPermissionsAsync).toHaveBeenCalled();
  });

  it('reports cancellation when the user dismisses the folder picker', async () => {
    mockedStorage.loadDownloadDir.mockResolvedValue(null);
    SAF.requestDirectoryPermissionsAsync.mockResolvedValue({ granted: false } as any);

    const res = await saveToDevice('backup', 'application/zip', 'base64data', FileSystem.EncodingType.Base64, 'zip');

    expect(res).toEqual({ status: 'cancelled' });
    expect(writeAsStringAsync).not.toHaveBeenCalled();
  });
});
