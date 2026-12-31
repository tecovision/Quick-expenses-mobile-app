import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  Modal, Pressable, KeyboardAvoidingView, Platform, Alert, ScrollView,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useStore } from '../store/useStore';
import { colors, typography, spacing, radius } from '../constants/theme';
import { parseAmount, MAX_PARTICULAR_LENGTH } from '../utils/helpers';
import { EntryType, RecurringFrequency } from '../types';

interface Props {
  visible: boolean;
  fileId: string;
  formatAmount: (amount: number) => string;
  onClose: () => void;
}

const FREQUENCIES: { value: RecurringFrequency; label: string }[] = [
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
];

export function RecurringModal({ visible, fileId, formatAmount, onClose }: Props) {
  const recurring = useStore((s) => s.recurringForFile(fileId));
  const addRecurring = useStore((s) => s.addRecurring);
  const deleteRecurring = useStore((s) => s.deleteRecurring);

  const [adding, setAdding] = useState(false);
  const [particular, setParticular] = useState('');
  const [amount, setAmount] = useState('');
  const [type, setType] = useState<EntryType>('expense');
  const [frequency, setFrequency] = useState<RecurringFrequency>('monthly');

  const resetForm = () => {
    setAdding(false);
    setParticular('');
    setAmount('');
    setType('expense');
    setFrequency('monthly');
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const handleSave = () => {
    const trimmed = particular.trim();
    const parsed = parseAmount(amount);
    if (!trimmed || parsed === null) {
      Alert.alert('Missing Details', 'Enter a description and a valid amount.');
      return;
    }
    addRecurring(fileId, trimmed, parsed, type, frequency);
    resetForm();
  };

  const confirmDelete = (id: string, label: string) => {
    Alert.alert('Stop Recurring Entry', `Stop repeating "${label}"? Entries already added stay as they are.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Stop', style: 'destructive', onPress: () => deleteRecurring(id) },
    ]);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={handleClose}>
      <Pressable style={styles.overlay} onPress={handleClose}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.kav}>
          <Pressable style={styles.dialog} onPress={() => {}}>
            <Text style={styles.title}>Recurring Entries</Text>
            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              {recurring.length === 0 && !adding && (
                <Text style={styles.emptyText}>
                  No recurring entries in this file yet — add one for things like rent or a subscription.
                </Text>
              )}

              {recurring.map((t) => (
                <View key={t.id} style={styles.row}>
                  <View style={styles.rowText}>
                    <Text style={styles.rowTitle} numberOfLines={1}>{t.particular}</Text>
                    <Text style={styles.rowSub}>
                      {formatAmount(t.amount)} · {FREQUENCIES.find((f) => f.value === t.frequency)?.label}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => confirmDelete(t.id, t.particular)}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    accessibilityLabel={`Stop repeating ${t.particular}`}
                  >
                    <Ionicons name="close-circle" size={20} color={colors.danger} />
                  </TouchableOpacity>
                </View>
              ))}

              {adding ? (
                <View style={styles.form}>
                  <View style={styles.typeRow}>
                    <TouchableOpacity
                      style={[styles.typePill, type === 'expense' && styles.typePillExpenseActive]}
                      onPress={() => setType('expense')}
                    >
                      <Text style={[styles.typePillText, type === 'expense' && styles.typePillTextActive]}>Expense</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.typePill, type === 'income' && styles.typePillIncomeActive]}
                      onPress={() => setType('income')}
                    >
                      <Text style={[styles.typePillText, type === 'income' && styles.typePillTextActive]}>Income</Text>
                    </TouchableOpacity>
                  </View>

                  <TextInput
                    style={styles.input}
                    value={particular}
                    onChangeText={setParticular}
                    placeholder="Description (e.g. Rent)"
                    placeholderTextColor={colors.textLabel}
                    maxLength={MAX_PARTICULAR_LENGTH}
                    autoFocus
                  />
                  <TextInput
                    style={styles.input}
                    value={amount}
                    onChangeText={setAmount}
                    placeholder="Amount"
                    placeholderTextColor={colors.textLabel}
                    keyboardType="decimal-pad"
                  />

                  <View style={styles.freqRow}>
                    {FREQUENCIES.map((f) => (
                      <TouchableOpacity
                        key={f.value}
                        style={[styles.freqPill, frequency === f.value && styles.freqPillActive]}
                        onPress={() => setFrequency(f.value)}
                      >
                        <Text style={[styles.freqPillText, frequency === f.value && styles.freqPillTextActive]}>
                          {f.label}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>

                  <Text style={styles.hint}>Starts today, then repeats automatically.</Text>

                  <View style={styles.formButtons}>
                    <TouchableOpacity style={styles.cancelBtn} onPress={resetForm}>
                      <Text style={styles.cancelBtnText}>Cancel</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
                      <Text style={styles.saveBtnText}>Save</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ) : (
                <TouchableOpacity style={styles.addRow} onPress={() => setAdding(true)}>
                  <Ionicons name="add-circle-outline" size={18} color={colors.accent} />
                  <Text style={styles.addRowText}>Add Recurring Entry</Text>
                </TouchableOpacity>
              )}
            </ScrollView>

            {!adding && (
              <TouchableOpacity style={styles.doneBtn} onPress={handleClose}>
                <Text style={styles.doneBtnText}>Done</Text>
              </TouchableOpacity>
            )}
          </Pressable>
        </KeyboardAvoidingView>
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
  kav: { width: '100%', maxWidth: 420, maxHeight: '85%' },
  dialog: {
    backgroundColor: colors.bgCard,
    borderRadius: radius.xl,
    padding: spacing.xl,
  },
  title: {
    fontSize: typography.sizes.lg,
    fontWeight: typography.weights.semibold,
    color: colors.textPrimary,
    marginBottom: spacing.md,
  },
  emptyText: {
    fontSize: typography.sizes.sm,
    color: colors.textMuted,
    marginBottom: spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
    gap: spacing.sm,
  },
  rowText: { flex: 1 },
  rowTitle: {
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.medium,
    color: colors.textPrimary,
  },
  rowSub: {
    fontSize: typography.sizes.xs,
    color: colors.textMuted,
    marginTop: 1,
  },
  addRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.md,
  },
  addRowText: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.semibold,
    color: colors.accent,
  },
  form: { paddingTop: spacing.sm, gap: spacing.sm },
  typeRow: { flexDirection: 'row', gap: spacing.sm },
  typePill: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  typePillExpenseActive: { backgroundColor: colors.expenseSoft, borderColor: colors.expense },
  typePillIncomeActive: { backgroundColor: colors.incomeSoft, borderColor: colors.income },
  typePillText: { fontSize: typography.sizes.sm, fontWeight: typography.weights.semibold, color: colors.textMuted },
  typePillTextActive: { color: colors.textPrimary },
  input: {
    backgroundColor: colors.bgSurface,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    fontSize: typography.sizes.base,
    color: colors.textPrimary,
  },
  freqRow: { flexDirection: 'row', gap: spacing.sm },
  freqPill: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderRadius: radius.full,
    backgroundColor: colors.bgSurface,
  },
  freqPillActive: { backgroundColor: colors.accent },
  freqPillText: { fontSize: typography.sizes.xs, fontWeight: typography.weights.semibold, color: colors.textMuted },
  freqPillTextActive: { color: colors.white },
  hint: { fontSize: typography.sizes.xs, color: colors.textLabel },
  formButtons: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xs },
  cancelBtn: {
    flex: 1,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    alignItems: 'center',
    backgroundColor: colors.bgSurface,
  },
  cancelBtnText: { fontSize: typography.sizes.base, fontWeight: typography.weights.medium, color: colors.textMuted },
  saveBtn: {
    flex: 1,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    alignItems: 'center',
    backgroundColor: colors.accent,
  },
  saveBtnText: { fontSize: typography.sizes.base, fontWeight: typography.weights.semibold, color: colors.white },
  doneBtn: { alignItems: 'center', paddingTop: spacing.md },
  doneBtnText: { fontSize: typography.sizes.base, fontWeight: typography.weights.semibold, color: colors.accent },
});
