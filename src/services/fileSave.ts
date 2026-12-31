import { Platform } from 'react-native';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system/legacy';
import * as IntentLauncher from 'expo-intent-launcher';
import { loadDownloadDir, saveDownloadDir, clearDownloadDir } from './storage';

/** Result of a "save to device" request. */
export type SaveResult =
  | { status: 'saved'; uri: string; mimeType: string }  // written to the folder the user picked (Android)
  | { status: 'shared' }                                // handed to the system (iOS — no shared folder)
  | { status: 'cancelled' };                            // user dismissed the folder picker

export const cacheDir = (): string => {
  const dir = FileSystem.cacheDirectory;
  if (!dir) throw new Error('Cache directory unavailable');
  return dir;
};

/**
 * Open a just-saved file in whatever app the device uses for that type.
 * Android: an ACTION_VIEW intent with a temporary read grant. iOS: the
 * share sheet. Throws if nothing can handle the file.
 */
export async function openSavedFile(uri: string, mimeType: string): Promise<void> {
  if (Platform.OS === 'android') {
    await IntentLauncher.startActivityAsync('android.intent.action.VIEW', {
      data: uri,
      flags: 1, // FLAG_GRANT_READ_URI_PERMISSION
      type: mimeType,
    });
    return;
  }
  await Sharing.shareAsync(uri, { mimeType });
}

// Android: write into a folder the user grants once via the Storage Access
// Framework (typically Downloads). The grant is remembered so later
// downloads are silent. iOS has no shared Downloads folder, so there we
// fall back to the system sheet, where "Save to Files" is the equivalent.

const SAF = FileSystem.StorageAccessFramework;

async function writeToUserFolder(
  baseName: string,
  mimeType: string,
  data: string,
  encoding: FileSystem.EncodingType,
): Promise<SaveResult> {
  let dirUri = await loadDownloadDir();

  const createAndWrite = async (dir: string): Promise<string> => {
    const fileUri = await SAF.createFileAsync(dir, baseName, mimeType);
    await FileSystem.writeAsStringAsync(fileUri, data, { encoding });
    return fileUri;
  };

  if (dirUri) {
    try {
      const uri = await createAndWrite(dirUri);
      return { status: 'saved', uri, mimeType };
    } catch {
      // The saved grant is stale (folder deleted, permission revoked, OS
      // cleared it). Drop it and fall through to ask again.
      await clearDownloadDir();
      dirUri = null;
    }
  }

  const perm = await SAF.requestDirectoryPermissionsAsync();
  if (!perm.granted) return { status: 'cancelled' };
  await saveDownloadDir(perm.directoryUri);
  const uri = await createAndWrite(perm.directoryUri);
  return { status: 'saved', uri, mimeType };
}

/** `baseName` has no extension — the caller's `mimeType`/encoding determine the file's actual bytes. */
export async function saveToDevice(
  baseName: string,
  mimeType: string,
  data: string,
  encoding: FileSystem.EncodingType,
  /** Extension for the iOS cache-file fallback path (no SAF there). */
  iosExt: string,
): Promise<SaveResult> {
  if (Platform.OS === 'android') {
    return writeToUserFolder(baseName, mimeType, data, encoding);
  }
  // iOS: hand the file to the system sheet ("Save to Files").
  const path = `${cacheDir()}${baseName}.${iosExt}`;
  await FileSystem.writeAsStringAsync(path, data, { encoding });
  await Sharing.shareAsync(path, { mimeType });
  return { status: 'shared' };
}
