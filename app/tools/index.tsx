import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { IconButton } from '@/components/IconButton';
import { colors, typography, spacing, radius, shadows, layout } from '@/constants/theme';

const TOOLS: {
  href: '/tools/converter' | '/tools/calculator' | '/tools/todo' | '/tools/notes' | '/tools/insights';
  icon: React.ComponentProps<typeof Ionicons>['name'];
  title: string;
  subtitle: string;
  tint: string;
  color: string;
}[] = [
  {
    href: '/tools/insights',
    icon: 'bar-chart-outline',
    title: 'Insights',
    subtitle: 'Compare spending across files',
    tint: colors.toolTealSoft,
    color: colors.toolTeal,
  },
  {
    href: '/tools/converter',
    icon: 'swap-horizontal-outline',
    title: 'Currency Converter',
    subtitle: 'Convert between two currencies',
    tint: colors.accentSoft,
    color: colors.accent,
  },
  {
    href: '/tools/calculator',
    icon: 'calculator-outline',
    title: 'Calculator',
    subtitle: 'Quick arithmetic',
    tint: colors.toolPurpleSoft,
    color: colors.toolPurple,
  },
  {
    href: '/tools/todo',
    icon: 'checkbox-outline',
    title: 'To-Do List',
    subtitle: 'Keep track of tasks',
    tint: colors.toolGreenSoft,
    color: colors.toolGreen,
  },
  {
    href: '/tools/notes',
    icon: 'document-text-outline',
    title: 'Notepad',
    subtitle: 'Jot down anything',
    tint: colors.toolAmberSoft,
    color: colors.toolAmber,
  },
];

export default function ToolsScreen() {
  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <IconButton name="chevron-back" onPress={() => router.back()} accessibilityLabel="Go back" />
        <Text style={styles.title}>Tools</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} style={layout.content}>
        <View style={styles.grid}>
          {TOOLS.map((t) => (
            <TouchableOpacity
              key={t.href}
              style={styles.card}
              onPress={() => router.push(t.href)}
              activeOpacity={0.75}
            >
              <View style={[styles.iconWrap, { backgroundColor: t.tint }]}>
                <Ionicons name={t.icon} size={24} color={t.color} />
              </View>
              <Text style={styles.cardTitle}>{t.title}</Text>
              <Text style={styles.cardSubtitle}>{t.subtitle}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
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
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
    padding: spacing.base,
  },
  card: {
    width: '47%',
    backgroundColor: colors.bgCard,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.borderLight,
    padding: spacing.base,
    ...shadows.sm,
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  cardTitle: {
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.semibold,
    color: colors.textPrimary,
    marginBottom: 2,
  },
  cardSubtitle: {
    fontSize: typography.sizes.xs,
    color: colors.textMuted,
  },
});
