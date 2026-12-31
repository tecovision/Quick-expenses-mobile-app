import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Crash/error reporting hook point.
 *
 * v1 ships without a third-party crash reporter — see docs/RELEASE.md, Step 7,
 * for why (Play's own Android vitals covers v1; a dedicated service adds a
 * privacy-policy obligation that isn't worth it yet, and needs its own
 * account/DSN this codebase can't create on its own). This keeps a single,
 * stable `captureError` call site everywhere an error is handled, so adding a
 * real reporter later (Sentry or otherwise) is a one-file change instead of a
 * search-and-replace across the app.
 *
 * In the meantime, every captured error is also kept in a small on-device
 * log (Settings → About → Error Log) — not sent anywhere, just visible on
 * the phone it happened on, so a real failure isn't completely invisible
 * before a proper reporter exists.
 *
 * Do not attach expense data (names, amounts, notes, photo URIs) to
 * `context` even after a real reporter is wired in — see the privacy policy.
 */

const LOG_KEY = '@quickexpenses/error_log';
const MAX_LOG_ENTRIES = 50;

export interface ErrorLogEntry {
  timestamp: string;
  message: string;
  context?: Record<string, string | number | boolean>;
}

export function initMonitoring(): void {
  // No-op until a crash reporter is added.
}

export function captureError(
  error: unknown,
  context?: Record<string, string | number | boolean>,
): void {
  if (__DEV__) console.warn('[error]', error, context ?? '');
  const message = error instanceof Error ? error.message : String(error);
  appendToLog({ timestamp: new Date().toISOString(), message, context });
}

// Appends are fire-and-forget from every call site, and more than one can
// land in the same tick (e.g. several promises in a batch all rejecting).
// A plain read-AsyncStorage/modify/write-AsyncStorage per call would race —
// two concurrent appends can both read the same "before" state and the
// second write clobbers the first. Chaining every append onto one promise
// serializes them so each one only starts once the previous has fully
// finished writing.
let cachedLog: ErrorLogEntry[] | null = null;
let writeQueue: Promise<void> = Promise.resolve();

function appendToLog(entry: ErrorLogEntry): void {
  writeQueue = writeQueue.then(async () => {
    try {
      if (cachedLog === null) {
        const raw = await AsyncStorage.getItem(LOG_KEY);
        cachedLog = raw ? JSON.parse(raw) : [];
      }
      cachedLog = [entry, ...cachedLog!].slice(0, MAX_LOG_ENTRIES);
      await AsyncStorage.setItem(LOG_KEY, JSON.stringify(cachedLog));
    } catch {
      // Logging a failure must never itself throw or block the real error path.
    }
  });
}

/** Most recent first. Kept purely on-device — never transmitted anywhere. */
export async function getRecentErrors(): Promise<ErrorLogEntry[]> {
  await writeQueue; // wait for any in-flight append so this reflects it
  if (cachedLog !== null) return cachedLog;
  try {
    const raw = await AsyncStorage.getItem(LOG_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export async function clearErrorLog(): Promise<void> {
  await writeQueue;
  cachedLog = [];
  try {
    await AsyncStorage.removeItem(LOG_KEY);
  } catch {
    // non-critical
  }
}
