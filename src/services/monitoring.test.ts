import AsyncStorage from '@react-native-async-storage/async-storage';
import { captureError, getRecentErrors, clearErrorLog } from './monitoring';

describe('error log', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    await clearErrorLog(); // also resets the in-memory cache between tests
  });

  it('records a captured error, most recent first', async () => {
    captureError(new Error('first'));
    captureError(new Error('second'));

    const entries = await getRecentErrors();
    expect(entries[0].message).toBe('second');
    expect(entries[1].message).toBe('first');
  });

  it('keeps context alongside the message', async () => {
    captureError(new Error('boom'), { op: 'downloadBackup' });

    const [entry] = await getRecentErrors();
    expect(entry.context).toEqual({ op: 'downloadBackup' });
  });

  it('stringifies a non-Error value instead of crashing', async () => {
    captureError('just a string');

    const [entry] = await getRecentErrors();
    expect(entry.message).toBe('just a string');
  });

  it('serializes a burst of concurrent captures without losing any', async () => {
    for (let i = 0; i < 55; i++) captureError(new Error(`e${i}`));

    const entries = await getRecentErrors();
    expect(entries).toHaveLength(50); // capped, but none silently dropped by a race
    expect(entries[0].message).toBe('e54');
  });

  it('clearErrorLog empties the log', async () => {
    captureError(new Error('boom'));

    await clearErrorLog();

    expect(await getRecentErrors()).toEqual([]);
  });
});
