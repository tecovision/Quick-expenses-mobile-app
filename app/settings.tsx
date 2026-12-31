import React, { useState, useEffect } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  Alert, ActivityIndicator, Switch, Linking, ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import * as DocumentPicker from 'expo-document-picker';
import Ionicons from '@expo/vector-icons/Ionicons';
import Constants from 'expo-constants';
import { useStore } from '@/store/useStore';
import { CurrencyPicker } from '@/components/CurrencyPicker';
import { TimePicker } from '@/components/TimePicker';
import { IconButton } from '@/components/IconButton';
import { colors, typography, spacing, radius, shadows, layout } from '@/constants/theme';
import { Currency } from '@/types';
import { formatTime, formatDate, timeAgo } from '@/utils/helpers';
import { PRIVACY_POLICY_URL, TERMS_URL } from '@/constants/legal';
import { exportAllAsZip } from '@/services/export';
import { shareBackup, downloadBackup, readBackup, previewOf, ParsedBackup } from '@/services/backup';
import { loadLastBackupAt } from '@/services/storage';
import { captureError } from '@/services/monitoring';
import { tapSuccess, tapWarning } from '@/utils/haptics';

export default function SettingsScreen() {
  const currency      = useStore(s => s.currency);
  const setCurrency   = useStore(s => s.setCurrency);
  const deletedFiles  = useStore(s => s.deletedFiles);
  const files         = useStore(s => s.files);

  const reminder           = useStore(s => s.reminder);
  const setReminderEnabled = useStore(s => s.setReminderEnabled);
  const setReminderTime    = useStore(s => s.setReminderTime);

  const biometricSupported = useStore(s => s.biometricSupported);
  const biometricEnabled   = useStore(s => s.biometricEnabled);
  const setBiometricEnabled = useStore(s => s.setBiometricEnabled);
  const resetAllData       = useStore(s => s.resetAllData);
  const restoreFromBackup  = useStore(s => s.restoreFromBackup);

  const [showCurrencyPicker, setShowCurrencyPicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [bulkExporting, setBulkExporting] = useState(false);
  const [togglingReminder, setTogglingReminder] = useState(false);
  const [togglingBiometric, setTogglingBiometric] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [backingUp, setBackingUp] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [lastBackupAt, setLastBackupAt] = useState<string | null>(null);

  useEffect(() => {
    loadLastBackupAt().then(setLastBackupAt);
  }, []);

  const handleReminderToggle = async (next: boolean) => {
    if (togglingReminder) return;
    setTogglingReminder(true);
    try {
      const ok = await setReminderEnabled(next);
      if (next && !ok) {
        Alert.alert(
          'Notifications Off',
          'Turn on notifications for QuickExpenses in system settings to get daily reminders.',
          [
            { text: 'Open Settings', onPress: () => Linking.openSettings() },
            { text: 'Not Now', style: 'cancel' },
          ]
        );
      }
    } finally {
      setTogglingReminder(false);
    }
  };

  const handleTimeSelect = (hour: number, minute: number) => {
    setShowTimePicker(false);
    setReminderTime(hour, minute);
  };

  const handleBiometricToggle = async (next: boolean) => {
    if (togglingBiometric) return;
    setTogglingBiometric(true);
    try {
      const ok = await setBiometricEnabled(next);
      if (next && !ok) {
        Alert.alert(
          'Could Not Enable',
          "Verification failed or was cancelled. Make sure Face ID or a fingerprint is set up in your phone's system settings, then try again."
        );
      }
    } finally {
      setTogglingBiometric(false);
    }
  };

  const handleEraseAll = () => {
    Alert.alert(
      'Erase All Data?',
      'Every file, expense, attached photo, note and to-do will be permanently deleted. This cannot be undone — export anything you want to keep first.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Erase Everything',
          style: 'destructive',
          onPress: () => {
            // Second confirmation — this is the one truly irreversible action
            // in the app (no undo, no Recently Deleted), so a single tap from
            // a settings list isn't enough friction on its own.
            Alert.alert(
              'Are You Sure?',
              'This is permanent. All your data will be gone.',
              [
                { text: 'Cancel', style: 'cancel' },
                {
                  text: 'Erase Everything',
                  style: 'destructive',
                  onPress: async () => {
                    tapWarning();
                    setResetting(true);
                    try {
                      await resetAllData();
                      router.replace('/');
                    } finally {
                      setResetting(false);
                    }
                  },
                },
              ]
            );
          },
        },
      ]
    );
  };

  const runBulkExport = async () => {
    if (files.length === 0) {
      Alert.alert('Nothing to Export', 'You have no expense files yet.');
      return;
    }
    setBulkExporting(true);
    try {
      await exportAllAsZip(files, currency);
    } catch (e) {
      captureError(e, { op: 'exportAllAsZip', format: 'pdf', fileCount: files.length });
      Alert.alert('Failed', 'Could not build the archive. Please try again.');
    } finally {
      setBulkExporting(false);
    }
  };

  const runBackupDownload = async () => {
    setBackingUp(true);
    try {
      const result = await downloadBackup();
      if (result.status === 'saved') {
        tapSuccess();
        setLastBackupAt(new Date().toISOString());
        Alert.alert(
          'Backed Up',
          'Your backup was saved to your device. Move it to Google Drive (or anywhere else you trust) to keep it safe if you lose this phone.'
        );
      }
      // 'shared' (iOS) / 'cancelled' — no extra message needed
    } catch (e) {
      captureError(e, { op: 'downloadBackup' });
      Alert.alert('Failed', 'Could not create the backup. Please try again.');
    } finally {
      setBackingUp(false);
    }
  };

  const runBackupShare = async () => {
    setBackingUp(true);
    try {
      await shareBackup();
      tapSuccess();
      setLastBackupAt(new Date().toISOString());
    } catch (e) {
      captureError(e, { op: 'shareBackup' });
      Alert.alert('Failed', 'Could not create the backup. Please try again.');
    } finally {
      setBackingUp(false);
    }
  };

  const promptBackup = () => {
    Alert.alert(
      'Back Up Everything',
      'Save every project, expense, photo, note and to-do into a single file you can store anywhere — including Google Drive.',
      [
        { text: 'Download', onPress: runBackupDownload },
        { text: 'Share (e.g. to Drive)', onPress: runBackupShare },
        { text: 'Cancel', style: 'cancel' },
      ]
    );
  };

  const confirmAndRestore = (parsed: ParsedBackup) => {
    const preview = previewOf(parsed);
    Alert.alert(
      'Restore This Backup?',
      `From ${formatDate(preview.exportedAt)} — ${preview.fileCount} project${preview.fileCount !== 1 ? 's' : ''}, ` +
        `${preview.entryCount} entr${preview.entryCount !== 1 ? 'ies' : 'y'}.\n\n` +
        'This replaces everything currently in the app with what\'s in this backup. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Restore',
          style: 'destructive',
          onPress: async () => {
            setRestoring(true);
            try {
              await restoreFromBackup(parsed);
              tapSuccess();
              router.replace('/');
            } catch (e) {
              captureError(e, { op: 'restoreFromBackup' });
              Alert.alert('Failed', 'Could not restore this backup. Please try again.');
            } finally {
              setRestoring(false);
            }
          },
        },
      ]
    );
  };

  const handleRestore = async () => {
    const picked = await DocumentPicker.getDocumentAsync({ type: '*/*' });
    if (picked.canceled || !picked.assets?.[0]) return;

    setRestoring(true);
    try {
      const parsed = await readBackup(picked.assets[0].uri);
      setRestoring(false);
      confirmAndRestore(parsed);
    } catch (e) {
      setRestoring(false);
      const message = e instanceof Error ? e.message : 'This file could not be read as a QuickExpenses backup.';
      Alert.alert('Can\u2019t Restore', message);
    }
  };

  const handleCurrencySelect = (c: Currency) => {
    setCurrency(c);
    setShowCurrencyPicker(false);
  };

  const version = Constants.expoConfig?.version ?? '1.0.0';

  return (
    <SafeAreaView style={styles.safe}>

      {/* Header */}
      <View style={styles.header}>
        <IconButton name="chevron-back" onPress={() => router.back()} accessibilityLabel="Go back" />
        <Text style={styles.title}>Settings</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        style={[styles.body, layout.content]}
        contentContainerStyle={styles.bodyContent}
        showsVerticalScrollIndicator={false}
      >

        {/* Preferences */}
        <Text style={styles.sectionLabel}>PREFERENCES</Text>
        <View style={styles.card}>
          <TouchableOpacity style={styles.row} onPress={() => setShowCurrencyPicker(true)} activeOpacity={0.7}>
            <View style={styles.rowLeft}>
              <View style={styles.iconWrap}>
                <Text style={styles.currencySymbol}>{currency.symbol}</Text>
              </View>
              <View>
                <Text style={styles.rowTitle}>Currency</Text>
                <Text style={styles.rowSub}>{currency.name} ({currency.code})</Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </TouchableOpacity>
        </View>

        {/* Reminders */}
        <Text style={[styles.sectionLabel, { marginTop: spacing.xl }]}>REMINDERS</Text>
        <View style={styles.card}>
          <View style={[styles.row, reminder.enabled ? null : { borderBottomWidth: 0 }]}>
            <View style={styles.rowLeft}>
              <View style={[styles.iconWrap, { backgroundColor: colors.accentSoft }]}>
                <Ionicons name="notifications-outline" size={18} color={colors.accent} />
              </View>
              <View style={styles.rowTextWrap}>
                <Text style={styles.rowTitle}>Daily reminder</Text>
                <Text style={styles.rowSub}>A nudge to log the day's expenses</Text>
              </View>
            </View>
            {togglingReminder ? (
              <ActivityIndicator size="small" color={colors.accent} />
            ) : (
              <Switch
                value={reminder.enabled}
                onValueChange={handleReminderToggle}
                trackColor={{ true: colors.accent, false: colors.borderLight }}
              />
            )}
          </View>

          {reminder.enabled && (
            <TouchableOpacity
              style={[styles.row, { borderBottomWidth: 0 }]}
              onPress={() => setShowTimePicker(true)}
              activeOpacity={0.7}
            >
              <View style={styles.rowLeft}>
                <View style={styles.iconWrap}>
                  <Ionicons name="time-outline" size={18} color={colors.textMuted} />
                </View>
                <Text style={styles.rowTitle}>Reminder time</Text>
              </View>
              <View style={styles.rowRight}>
                <Text style={styles.rowValue}>{formatTime(reminder.hour, reminder.minute)}</Text>
                <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
              </View>
            </TouchableOpacity>
          )}
        </View>

        {/* Security */}
        {biometricSupported && (
          <>
            <Text style={[styles.sectionLabel, { marginTop: spacing.xl }]}>SECURITY</Text>
            <View style={styles.card}>
              <View style={[styles.row, { borderBottomWidth: 0 }]}>
                <View style={styles.rowLeft}>
                  <View style={[styles.iconWrap, { backgroundColor: colors.accentSoft }]}>
                    <Ionicons name="finger-print-outline" size={18} color={colors.accent} />
                  </View>
                  <View style={styles.rowTextWrap}>
                    <Text style={styles.rowTitle}>App Lock</Text>
                    <Text style={styles.rowSub}>Require Face ID / fingerprint to open the app</Text>
                  </View>
                </View>
                {togglingBiometric ? (
                  <ActivityIndicator size="small" color={colors.accent} />
                ) : (
                  <Switch
                    value={biometricEnabled}
                    onValueChange={handleBiometricToggle}
                    trackColor={{ true: colors.accent, false: colors.borderLight }}
                  />
                )}
              </View>
            </View>
          </>
        )}

        {/* Backup */}
        <Text style={[styles.sectionLabel, { marginTop: spacing.xl }]}>BACKUP</Text>
        <View style={styles.card}>
          <TouchableOpacity
            style={styles.row}
            onPress={promptBackup}
            activeOpacity={0.7}
            disabled={backingUp || restoring}
          >
            <View style={styles.rowLeft}>
              <View style={[styles.iconWrap, { backgroundColor: colors.accentSoft }]}>
                <Ionicons name="cloud-upload-outline" size={18} color={colors.accent} />
              </View>
              <View>
                <Text style={styles.rowTitle}>Back Up Everything</Text>
                <Text style={styles.rowSub}>
                  {lastBackupAt ? `Last backed up ${timeAgo(lastBackupAt)}` : 'Never backed up — save a copy you can restore from'}
                </Text>
              </View>
            </View>
            {backingUp ? (
              <ActivityIndicator size="small" color={colors.accent} />
            ) : (
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.row}
            onPress={handleRestore}
            activeOpacity={0.7}
            disabled={backingUp || restoring}
          >
            <View style={styles.rowLeft}>
              <View style={[styles.iconWrap, { backgroundColor: colors.accentSoft }]}>
                <Ionicons name="cloud-download-outline" size={18} color={colors.accent} />
              </View>
              <View>
                <Text style={styles.rowTitle}>Restore From Backup</Text>
                <Text style={styles.rowSub}>Replace everything with a backup file</Text>
              </View>
            </View>
            {restoring ? (
              <ActivityIndicator size="small" color={colors.accent} />
            ) : (
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.row, { borderBottomWidth: 0 }]}
            onPress={runBulkExport}
            activeOpacity={0.7}
            disabled={bulkExporting}
          >
            <View style={styles.rowLeft}>
              <View style={[styles.iconWrap, { backgroundColor: colors.accentSoft }]}>
                <Ionicons name="archive-outline" size={18} color={colors.accent} />
              </View>
              <View>
                <Text style={styles.rowTitle}>Export All Files</Text>
                <Text style={styles.rowSub}>
                  {files.length} file{files.length !== 1 ? 's' : ''} as PDF (.zip) — for reading, not restoring
                </Text>
              </View>
            </View>
            {bulkExporting ? (
              <ActivityIndicator size="small" color={colors.accent} />
            ) : (
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            )}
          </TouchableOpacity>
        </View>

        {/* Data */}
        <Text style={[styles.sectionLabel, { marginTop: spacing.xl }]}>DATA</Text>
        <View style={styles.card}>
          <TouchableOpacity
            style={styles.row}
            onPress={() => router.push('/recently-deleted')}
            activeOpacity={0.7}
          >
            <View style={styles.rowLeft}>
              <View style={[styles.iconWrap, { backgroundColor: colors.dangerSoft }]}>
                <Ionicons name="trash-outline" size={18} color={colors.danger} />
              </View>
              <Text style={styles.rowTitle}>Recently Deleted</Text>
            </View>
            <View style={styles.rowRight}>
              {deletedFiles.length > 0 && (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{deletedFiles.length}</Text>
                </View>
              )}
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.row, { borderBottomWidth: 0 }]}
            onPress={handleEraseAll}
            activeOpacity={0.7}
            disabled={resetting}
          >
            <View style={styles.rowLeft}>
              <View style={[styles.iconWrap, { backgroundColor: colors.dangerSoft }]}>
                <Ionicons name="warning-outline" size={18} color={colors.danger} />
              </View>
              <Text style={[styles.rowTitle, { color: colors.danger }]}>Erase All Data</Text>
            </View>
            {resetting ? (
              <ActivityIndicator size="small" color={colors.danger} />
            ) : (
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            )}
          </TouchableOpacity>
        </View>

        {/* About */}
        <Text style={[styles.sectionLabel, { marginTop: spacing.xl }]}>ABOUT</Text>
        <View style={styles.card}>
          <TouchableOpacity
            style={styles.row}
            onPress={() => Linking.openURL(PRIVACY_POLICY_URL)}
            activeOpacity={0.7}
          >
            <View style={styles.rowLeft}>
              <View style={[styles.iconWrap, { backgroundColor: colors.accentSoft }]}>
                <Ionicons name="shield-checkmark-outline" size={18} color={colors.accent} />
              </View>
              <Text style={styles.rowTitle}>Privacy Policy</Text>
            </View>
            <Ionicons name="open-outline" size={16} color={colors.textMuted} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.row}
            onPress={() => Linking.openURL(TERMS_URL)}
            activeOpacity={0.7}
          >
            <View style={styles.rowLeft}>
              <View style={[styles.iconWrap, { backgroundColor: colors.accentSoft }]}>
                <Ionicons name="document-text-outline" size={18} color={colors.accent} />
              </View>
              <Text style={styles.rowTitle}>Terms of Use</Text>
            </View>
            <Ionicons name="open-outline" size={16} color={colors.textMuted} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.row}
            onPress={() => router.push('/diagnostics')}
            activeOpacity={0.7}
          >
            <View style={styles.rowLeft}>
              <View style={[styles.iconWrap, { backgroundColor: colors.accentSoft }]}>
                <Ionicons name="bug-outline" size={18} color={colors.accent} />
              </View>
              <Text style={styles.rowTitle}>Error Log</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </TouchableOpacity>

          <View style={[styles.row, { borderBottomWidth: 0 }]}>
            <View style={styles.rowLeft}>
              <View style={[styles.iconWrap, { backgroundColor: colors.accentSoft }]}>
                <Ionicons name="information-circle-outline" size={18} color={colors.accent} />
              </View>
              <Text style={styles.rowTitle}>Version</Text>
            </View>
            <Text style={styles.rowValue}>{version}</Text>
          </View>
        </View>

      </ScrollView>

      {/* Currency picker */}
      <CurrencyPicker
        visible={showCurrencyPicker}
        selectedCode={currency.code}
        onSelect={handleCurrencySelect}
        onClose={() => setShowCurrencyPicker(false)}
      />

      {/* Reminder time picker */}
      <TimePicker
        visible={showTimePicker}
        hour={reminder.hour}
        minute={reminder.minute}
        onSelect={handleTimeSelect}
        onClose={() => setShowTimePicker(false)}
      />

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bgApp },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.base,
    paddingTop: spacing.base,
    paddingBottom: spacing.sm,
  },
  title: {
    fontSize: typography.sizes.md,
    fontWeight: typography.weights.semibold,
    color: colors.textPrimary,
  },

  body: { flex: 1 },
  bodyContent: { padding: spacing.base, paddingBottom: spacing.xxl },

  sectionLabel: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.semibold,
    color: colors.textMuted,
    letterSpacing: 0.8,
    marginBottom: spacing.sm,
  },

  card: {
    backgroundColor: colors.bgCard,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.borderLight,
    overflow: 'hidden',
    ...shadows.sm,
  },

  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  rowLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  rowTextWrap: { flex: 1 },
  rowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    backgroundColor: colors.bgSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  currencySymbol: {
    fontSize: typography.sizes.md,
    fontWeight: typography.weights.bold,
    color: colors.textPrimary,
  },
  rowTitle: {
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.medium,
    color: colors.textPrimary,
  },
  rowSub: {
    fontSize: typography.sizes.xs,
    color: colors.textMuted,
    marginTop: 2,
  },
  rowValue: {
    fontSize: typography.sizes.sm,
    color: colors.textMuted,
  },
  badge: {
    backgroundColor: colors.danger,
    borderRadius: radius.full,
    minWidth: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: typography.weights.bold,
    color: colors.white,
  },
});
