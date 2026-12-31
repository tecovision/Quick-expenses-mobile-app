import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, typography, spacing, radius } from '../constants/theme';

interface Props {
  budget: number | undefined;
  spent: number;
  formatAmount: (amount: number) => string;
  onPress: () => void;
  /** Compact mode drops the "Set a budget" prompt when none is set, so an
   *  unused budget never adds clutter to a file card on Home. */
  compact?: boolean;
}

export function BudgetBar({ budget, spent, formatAmount, onPress, compact }: Props) {
  if (!budget) {
    if (compact) return null;
    return (
      <TouchableOpacity style={styles.setRow} onPress={onPress} activeOpacity={0.7}>
        <Ionicons name="add-circle-outline" size={14} color={colors.textMuted} />
        <Text style={styles.setText}>Set a budget</Text>
      </TouchableOpacity>
    );
  }

  const ratio = Math.min(spent / budget, 1);
  const over = spent > budget;

  return (
    <TouchableOpacity style={styles.row} onPress={onPress} activeOpacity={0.7}>
      <View style={styles.labelRow}>
        <Text style={styles.label}>Budget</Text>
        <Text style={[styles.amounts, over && styles.amountsOver]}>
          {formatAmount(spent)} / {formatAmount(budget)}
        </Text>
      </View>
      <View style={styles.track}>
        <View
          style={[
            styles.fill,
            { width: `${ratio * 100}%` },
            over && styles.fillOver,
          ]}
        />
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  setRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
  },
  setText: {
    fontSize: typography.sizes.xs,
    color: colors.textMuted,
  },
  row: { gap: 4 },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  label: {
    fontSize: typography.sizes.xs,
    color: colors.textMuted,
    fontWeight: typography.weights.medium,
  },
  amounts: {
    fontSize: typography.sizes.xs,
    color: colors.textMuted,
  },
  amountsOver: {
    color: colors.danger,
    fontWeight: typography.weights.semibold,
  },
  track: {
    height: 5,
    borderRadius: radius.full,
    backgroundColor: colors.borderLight,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: radius.full,
    backgroundColor: colors.accent,
  },
  fillOver: {
    backgroundColor: colors.danger,
  },
});
