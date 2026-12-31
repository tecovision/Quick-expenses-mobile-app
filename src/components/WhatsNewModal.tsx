import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Modal, Pressable } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, typography, spacing, radius, shadows } from '../constants/theme';

interface Highlight {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  body: string;
}

// Update this list whenever a release adds something worth calling out.
// Shown once per version bump (see loadLastSeenVersion/saveLastSeenVersion
// in services/storage.ts) — it isn't a full changelog, just the headlines.
const HIGHLIGHTS: Highlight[] = [
  {
    icon: 'cloud-upload-outline',
    title: 'Back up everything, no account needed',
    body: "Settings → Back Up Everything saves one file with all your data — put it in Google Drive or anywhere you trust, and restore it any time.",
  },
  {
    icon: 'speedometer-outline',
    title: 'Set a budget per file',
    body: 'A progress bar shows spending against a limit you set, right under the file name and on its Home card.',
  },
  {
    icon: 'repeat-outline',
    title: 'Recurring entries',
    body: 'Rent, subscriptions, or anything repeating — set it up once and matching entries appear automatically from then on.',
  },
  {
    icon: 'moon-outline',
    title: 'Dark mode',
    body: 'The app now follows your phone\u2019s system dark mode setting.',
  },
];

interface Props {
  visible: boolean;
  onDismiss: () => void;
}

export function WhatsNewModal({ visible, onDismiss }: Props) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onDismiss}>
      <Pressable style={styles.overlay} onPress={onDismiss}>
        <Pressable style={styles.dialog} onPress={() => {}}>
          <Text style={styles.title}>What's New</Text>

          {HIGHLIGHTS.map((h, i) => (
            <View key={i} style={styles.row}>
              <View style={styles.iconWrap}>
                <Ionicons name={h.icon} size={18} color={colors.accent} />
              </View>
              <View style={styles.rowText}>
                <Text style={styles.rowTitle}>{h.title}</Text>
                <Text style={styles.rowBody}>{h.body}</Text>
              </View>
            </View>
          ))}

          <TouchableOpacity style={styles.button} onPress={onDismiss} accessibilityRole="button">
            <Text style={styles.buttonText}>Got It</Text>
          </TouchableOpacity>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.base,
  },
  dialog: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: colors.bgCard,
    borderRadius: radius.xl,
    padding: spacing.xl,
    ...shadows.md,
  },
  title: {
    fontSize: typography.sizes.lg,
    fontWeight: typography.weights.bold,
    color: colors.textPrimary,
    marginBottom: spacing.lg,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: { flex: 1 },
  rowTitle: {
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.semibold,
    color: colors.textPrimary,
    marginBottom: 2,
  },
  rowBody: {
    fontSize: typography.sizes.sm,
    color: colors.textMuted,
    lineHeight: 19,
  },
  button: {
    backgroundColor: colors.accent,
    borderRadius: radius.md,
    paddingVertical: spacing.md,
    alignItems: 'center',
    marginTop: spacing.xs,
  },
  buttonText: {
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.semibold,
    color: colors.white,
  },
});
