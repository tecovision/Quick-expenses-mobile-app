import React, { useMemo } from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useStore } from '@/store/useStore';
import { EmptyState } from '@/components/EmptyState';
import { IconButton } from '@/components/IconButton';
import { colors, typography, spacing, radius, shadows, layout } from '@/constants/theme';
import { useCurrency } from '@/hooks/useCurrency';
import { fileTotals } from '@/utils/helpers';

// Most recent files first, capped so the chart stays readable rather than
// a long scroll of every file the user has ever made.
const MAX_FILES_SHOWN = 12;

export default function InsightsScreen() {
  const files = useStore((s) => s.files);
  const { formatAmount } = useCurrency();

  const rows = useMemo(() => {
    const withTotals = files.map((f) => ({
      id: f.id,
      name: f.name,
      createdAt: f.createdAt,
      ...fileTotals(f.expenses),
    }));
    withTotals.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return withTotals.slice(0, MAX_FILES_SHOWN).reverse(); // oldest-to-newest, top-to-bottom reading order
  }, [files]);

  const maxExpense = Math.max(1, ...rows.map((r) => r.expense));
  const totalSpent = rows.reduce((sum, r) => sum + r.expense, 0);

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <IconButton name="chevron-back" onPress={() => router.back()} accessibilityLabel="Go back" />
        <Text style={styles.title}>Insights</Text>
        <View style={{ width: 40 }} />
      </View>

      {rows.length === 0 ? (
        <EmptyState
          icon="bar-chart-outline"
          title="Nothing to show yet"
          subtitle="Add a few expense files to see spending compared across them"
        />
      ) : (
        <ScrollView style={layout.content} contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryLabel}>TOTAL SPENT ACROSS {rows.length === files.length ? 'ALL' : `LAST ${rows.length}`} FILES</Text>
            <Text style={styles.summaryAmount}>{formatAmount(totalSpent)}</Text>
          </View>

          <Text style={styles.sectionLabel}>SPENDING BY FILE</Text>
          <View style={styles.chartCard}>
            {rows.map((r) => (
              <View key={r.id} style={styles.row}>
                <View style={styles.rowHeader}>
                  <Text style={styles.rowName} numberOfLines={1}>{r.name}</Text>
                  <Text style={styles.rowAmount}>{formatAmount(r.expense)}</Text>
                </View>
                <View style={styles.track}>
                  <View style={[styles.fill, { width: `${(r.expense / maxExpense) * 100}%` }]} />
                </View>
                {r.income > 0 && (
                  <Text style={styles.rowIncome}>+{formatAmount(r.income)} income</Text>
                )}
              </View>
            ))}
          </View>
        </ScrollView>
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
  body: { padding: spacing.base, paddingBottom: spacing.xxl },

  summaryCard: {
    backgroundColor: colors.bgCard,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.borderLight,
    padding: spacing.lg,
    marginBottom: spacing.xl,
    ...shadows.sm,
  },
  summaryLabel: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.semibold,
    color: colors.textMuted,
    letterSpacing: 0.6,
    marginBottom: spacing.xs,
  },
  summaryAmount: {
    fontSize: typography.sizes.xxl,
    fontWeight: typography.weights.bold,
    color: colors.textPrimary,
  },

  sectionLabel: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.semibold,
    color: colors.textMuted,
    letterSpacing: 0.8,
    marginBottom: spacing.sm,
  },
  chartCard: {
    backgroundColor: colors.bgCard,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.borderLight,
    padding: spacing.base,
    ...shadows.sm,
  },
  row: { marginBottom: spacing.md },
  rowHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.xs,
    gap: spacing.sm,
  },
  rowName: {
    flex: 1,
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.medium,
    color: colors.textPrimary,
  },
  rowAmount: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.semibold,
    color: colors.textPrimary,
  },
  track: {
    height: 10,
    borderRadius: radius.full,
    backgroundColor: colors.bgSurface,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: radius.full,
    backgroundColor: colors.toolTeal,
  },
  rowIncome: {
    fontSize: typography.sizes.xs,
    color: colors.income,
    marginTop: 2,
  },
});
