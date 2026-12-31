import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, FlatList, Alert, Share } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { IconButton } from '@/components/IconButton';
import { EmptyState } from '@/components/EmptyState';
import { colors, typography, spacing, radius, shadows, layout } from '@/constants/theme';
import { formatDateTime } from '@/utils/helpers';
import { getRecentErrors, clearErrorLog, ErrorLogEntry } from '@/services/monitoring';

export default function DiagnosticsScreen() {
  const [entries, setEntries] = useState<ErrorLogEntry[]>([]);
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(() => {
    getRecentErrors().then((e) => {
      setEntries(e);
      setLoaded(true);
    });
  }, []);

  useFocusEffect(load);

  const handleShare = () => {
    const text = entries
      .map((e) => `${formatDateTime(e.timestamp)} — ${e.message}${e.context ? ` ${JSON.stringify(e.context)}` : ''}`)
      .join('\n');
    Share.share({ message: text });
  };

  const handleClear = () => {
    Alert.alert('Clear Error Log?', 'This only clears the on-device log — nothing is sent anywhere either way.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Clear', style: 'destructive', onPress: async () => { await clearErrorLog(); load(); } },
    ]);
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <IconButton name="chevron-back" onPress={() => router.back()} accessibilityLabel="Go back" />
        <Text style={styles.title}>Error Log</Text>
        <View style={{ width: 40 }} />
      </View>

      <Text style={[styles.blurb, layout.content]}>
        Kept only on this device, never sent anywhere — just so a real problem isn't completely invisible.
      </Text>

      {loaded && entries.length === 0 ? (
        <EmptyState icon="checkmark-circle-outline" title="Nothing logged" subtitle="No errors have been recorded" />
      ) : (
        <FlatList
          data={entries}
          keyExtractor={(_, i) => String(i)}
          style={layout.content}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => (
            <View style={styles.card}>
              <Text style={styles.cardTime}>{formatDateTime(item.timestamp)}</Text>
              <Text style={styles.cardMessage}>{item.message}</Text>
              {item.context && (
                <Text style={styles.cardContext}>{JSON.stringify(item.context)}</Text>
              )}
            </View>
          )}
        />
      )}

      {entries.length > 0 && (
        <View style={[styles.footer, layout.content]}>
          <TouchableOpacity style={styles.footerBtn} onPress={handleShare}>
            <Text style={styles.footerBtnText}>Share</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.footerBtn, styles.footerBtnDanger]} onPress={handleClear}>
            <Text style={[styles.footerBtnText, styles.footerBtnDangerText]}>Clear</Text>
          </TouchableOpacity>
        </View>
      )}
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
  blurb: {
    fontSize: typography.sizes.xs,
    color: colors.textMuted,
    paddingHorizontal: spacing.base,
    marginBottom: spacing.sm,
  },
  list: { padding: spacing.base, paddingTop: 0, paddingBottom: spacing.xxl },
  card: {
    backgroundColor: colors.bgCard,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.borderLight,
    padding: spacing.base,
    marginBottom: spacing.sm,
    ...shadows.sm,
  },
  cardTime: {
    fontSize: typography.sizes.xs,
    color: colors.textLabel,
    marginBottom: 2,
  },
  cardMessage: {
    fontSize: typography.sizes.sm,
    color: colors.textPrimary,
    fontWeight: typography.weights.medium,
  },
  cardContext: {
    fontSize: typography.sizes.xs,
    color: colors.textMuted,
    marginTop: 4,
  },
  footer: {
    flexDirection: 'row',
    gap: spacing.sm,
    padding: spacing.base,
  },
  footerBtn: {
    flex: 1,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    alignItems: 'center',
    backgroundColor: colors.bgSurface,
  },
  footerBtnText: {
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.semibold,
    color: colors.textPrimary,
  },
  footerBtnDanger: { backgroundColor: colors.dangerSoft },
  footerBtnDangerText: { color: colors.danger },
});
