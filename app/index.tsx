import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  View,
  Text,
  Image,
  SectionList,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  TextInput,
  Modal,
  Pressable,
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import Constants from 'expo-constants';
import { useStore } from '@/store/useStore';
import { FileCard } from '@/components/FileCard';
import { EmptyState } from '@/components/EmptyState';
import { CurrencyPicker } from '@/components/CurrencyPicker';
import { WhatsNewModal } from '@/components/WhatsNewModal';
import { ExpenseForm } from '@/components/ExpenseForm';
import { IconButton } from '@/components/IconButton';
import { Button } from '@/components/Button';
import { colors, typography, spacing, radius, shadows, layout } from '@/constants/theme';
import { Currency, EntryType, ExpenseFile } from '@/types';
import { MAX_FILE_NAME_LENGTH, daysSince } from '@/utils/helpers';
import { loadLastSeenVersion, saveLastSeenVersion, loadLastBackupAt } from '@/services/storage';
import { tapSuccess } from '@/utils/haptics';

const BACKUP_NUDGE_AFTER_DAYS = 30;

export default function HomeScreen() {
  const files           = useStore(s => s.files);
  const addFile         = useStore(s => s.addFile);
  const addExpense      = useStore(s => s.addExpense);
  const setCurrency     = useStore(s => s.setCurrency);
  const currency        = useStore(s => s.currency);
  const showOnLaunch    = useStore(s => s.showCurrencyPickerOnLaunch);
  const markPickerShown = useStore(s => s.markCurrencyPickerShown);
  const loadData        = useStore(s => s.loadData);
  const noticeVisible   = useStore(s => s.showFirstRunNotice);

  const [refreshing, setRefreshing] = useState(false);

  const [showModal, setShowModal]             = useState(false);
  const [name, setName]                       = useState('');
  const [query, setQuery]                     = useState('');
  const [searchOpen, setSearchOpen]           = useState(false);
  const [showCurrencyPicker, setShowCurrencyPicker] = useState(false);
  const [isFirstLaunch, setIsFirstLaunch]     = useState(false);
  const [showWhatsNew, setShowWhatsNew]       = useState(false);
  const [showBackupNudge, setShowBackupNudge] = useState(false);
  const [showFilePicker, setShowFilePicker]   = useState(false);
  const [quickAddFileId, setQuickAddFileId]   = useState<string | null>(null);

  const searchRef = useRef<TextInput>(null);
  const version = Constants.expoConfig?.version ?? '1.0.0';

  useEffect(() => {
    // Wait for the one-time privacy / terms notice to be dismissed before
    // popping the currency picker, so two full-screen modals never stack.
    if (showOnLaunch && !noticeVisible) {
      setIsFirstLaunch(true);
      setShowCurrencyPicker(true);
      markPickerShown();
    }
  }, [showOnLaunch, noticeVisible]);

  useEffect(() => {
    // A version the user has never seen before means there's a real update
    // to call out. The very first time this check ever runs (seen === null,
    // true for every install until now), there's nothing to compare against
    // yet, so it just starts tracking silently instead of popping up.
    loadLastSeenVersion().then((seen) => {
      if (seen !== null && seen !== version) setShowWhatsNew(true);
      if (seen !== version) saveLastSeenVersion(version);
    });
  }, []);

  useEffect(() => {
    if (files.length < 2) return;
    loadLastBackupAt().then((lastBackupAt) => {
      if (lastBackupAt === null || daysSince(lastBackupAt) >= BACKUP_NUDGE_AFTER_DAYS) {
        setShowBackupNudge(true);
      }
    });
  }, [files.length]);

  const toggleSearch = () => {
    if (searchOpen) {
      setQuery('');
      setSearchOpen(false);
    } else {
      setSearchOpen(true);
      setTimeout(() => searchRef.current?.focus(), 50);
    }
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return files;
    return files.filter(f => f.name.toLowerCase().includes(q));
  }, [files, query]);

  // Favorited files get their own section up top; the rest follow below,
  // with its own header only when there's a Favorites section to tell it
  // apart from (otherwise it'd be a redundant label over the whole list).
  const sections = useMemo(() => {
    const favorites = filtered.filter(f => f.favorite);
    const rest = filtered.filter(f => !f.favorite);
    const out: { title: string; data: typeof filtered }[] = [];
    if (favorites.length > 0) out.push({ title: 'Favorites', data: favorites });
    if (rest.length > 0) out.push({ title: favorites.length > 0 ? 'All Files' : '', data: rest });
    return out;
  }, [filtered]);

  const recentFiles = useMemo(
    () => [...files].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [files]
  );

  const openQuickAdd = () => {
    if (files.length === 0) return;
    if (files.length === 1) {
      setQuickAddFileId(files[0].id);
    } else {
      setShowFilePicker(true);
    }
  };

  const pickQuickAddFile = (file: ExpenseFile) => {
    setShowFilePicker(false);
    setQuickAddFileId(file.id);
  };

  const handleQuickAddSubmit = (
    particular: string,
    amount: number,
    type: EntryType,
    extras: { note?: string; photoUri?: string }
  ) => {
    if (!quickAddFileId) return;
    tapSuccess();
    addExpense(quickAddFileId, particular, amount, type, extras);
    setQuickAddFileId(null);
  };

  const handleCreate = () => {
    if (name.trim()) {
      addFile(name.trim());
      setName('');
      setShowModal(false);
    }
  };

  const closeModal = () => { setName(''); setShowModal(false); };

  const handleCurrencySelect = (c: Currency) => {
    setCurrency(c);
    if (isFirstLaunch) {
      setIsFirstLaunch(false);
      setShowCurrencyPicker(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>

      {/* ── Header ── */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Image
            source={require('../assets/logo.png')}
            style={styles.logo}
            resizeMode="contain"
          />
          <Text style={styles.title} numberOfLines={1} maxFontSizeMultiplier={1.4}>
            QuickExpenses
          </Text>
        </View>
        <View style={styles.headerRight}>
          {files.length > 0 && (
            <IconButton
              name="flash-outline"
              onPress={openQuickAdd}
              accessibilityLabel="Quick add an entry"
            />
          )}
          <IconButton
            name={searchOpen ? 'close-outline' : 'search-outline'}
            onPress={toggleSearch}
            variant={searchOpen ? 'tinted' : 'surface'}
            color={searchOpen ? colors.accent : colors.textPrimary}
            accessibilityLabel={searchOpen ? 'Close search' : 'Search files'}
          />
          <IconButton
            name="grid-outline"
            onPress={() => router.push('/tools')}
            accessibilityLabel="Tools"
          />
          <IconButton
            name="settings-outline"
            onPress={() => router.push('/settings')}
            accessibilityLabel="Settings"
          />
        </View>
      </View>

      {/* ── Collapsible search bar ── */}
      {searchOpen && (
        <View style={[styles.searchWrap, layout.content]}>
          <Ionicons name="search-outline" size={16} color={colors.textMuted} style={styles.searchIcon} />
          <TextInput
            ref={searchRef}
            style={styles.searchInput}
            value={query}
            onChangeText={setQuery}
            placeholder="Search files…"
            placeholderTextColor={colors.textLabel}
            returnKeyType="search"
            clearButtonMode="while-editing"
          />
          {query.length > 0 && Platform.OS === 'android' && (
            <TouchableOpacity onPress={() => setQuery('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Ionicons name="close-circle" size={16} color={colors.textMuted} />
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* ── Backup nudge ── */}
      {showBackupNudge && (
        <TouchableOpacity
          style={[styles.nudge, layout.content]}
          onPress={() => { setShowBackupNudge(false); router.push('/settings'); }}
          activeOpacity={0.8}
        >
          <Ionicons name="cloud-upload-outline" size={18} color={colors.accent} />
          <Text style={styles.nudgeText} numberOfLines={2}>
            You haven't backed up in a while — tap to back up your data
          </Text>
          <TouchableOpacity
            onPress={() => setShowBackupNudge(false)}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityLabel="Dismiss"
          >
            <Ionicons name="close" size={16} color={colors.textMuted} />
          </TouchableOpacity>
        </TouchableOpacity>
      )}

      {/* ── File list ── */}
      <SectionList
        sections={sections}
        keyExtractor={item => item.id}
        renderItem={({ item }) => <FileCard file={item} />}
        renderSectionHeader={({ section }) =>
          section.title ? (
            <Text style={styles.sectionHeader}>
              {section.title === 'Favorites' && (
                <Ionicons name="star" size={13} color={colors.star} />
              )}
              {' '}{section.title}
            </Text>
          ) : null
        }
        stickySectionHeadersEnabled={false}
        style={layout.content}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true);
              await loadData();
              setRefreshing(false);
            }}
            tintColor={colors.accent}
            colors={[colors.accent]}
          />
        }
        ListEmptyComponent={
          searchOpen && query.trim() ? (
            <EmptyState
              icon="search-outline"
              title="No results"
              subtitle={`No files match "${query}"`}
            />
          ) : (
            <EmptyState
              icon="folder-open-outline"
              title="No expense files"
              subtitle="Tap the + button below to create one"
            />
          )
        }
      />

      {/* ── Add file FAB ── */}
      <TouchableOpacity
        style={styles.fab}
        onPress={() => setShowModal(true)}
        activeOpacity={0.85}
        accessibilityRole="button"
        accessibilityLabel="Add new file"
      >
        <Ionicons name="add" size={28} color={colors.white} />
      </TouchableOpacity>

      {/* ── New file modal ── */}
      <Modal visible={showModal} transparent animationType="fade" onRequestClose={closeModal}>
        <Pressable style={styles.overlay} onPress={closeModal}>
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={styles.kav}
          >
            <Pressable style={styles.dialog} onPress={() => {}}>
              <Text style={styles.dialogTitle}>New Expense File</Text>
              <Text style={styles.label}>File Name</Text>
              <TextInput
                style={styles.input}
                value={name}
                onChangeText={setName}
                placeholder="e.g. January 2025"
                placeholderTextColor={colors.textLabel}
                autoFocus
                returnKeyType="done"
                onSubmitEditing={handleCreate}
                maxLength={MAX_FILE_NAME_LENGTH}
              />
              <View style={styles.buttons}>
                <Button title="Cancel" variant="secondary" onPress={closeModal} style={styles.flexBtn} />
                <Button title="Create" onPress={handleCreate} style={styles.flexBtn} />
              </View>
            </Pressable>
          </KeyboardAvoidingView>
        </Pressable>
      </Modal>

      {/* ── Currency picker ── */}
      <CurrencyPicker
        visible={showCurrencyPicker}
        selectedCode={currency.code}
        onSelect={handleCurrencySelect}
        onClose={() => setShowCurrencyPicker(false)}
        isFirstLaunch={isFirstLaunch}
      />

      {/* ── What's new ── */}
      <WhatsNewModal visible={showWhatsNew} onDismiss={() => setShowWhatsNew(false)} />

      {/* ── Quick add: pick which file, when there's more than one ── */}
      <Modal visible={showFilePicker} transparent animationType="fade" onRequestClose={() => setShowFilePicker(false)}>
        <Pressable style={styles.overlay} onPress={() => setShowFilePicker(false)}>
          <Pressable style={styles.pickerDialog} onPress={() => {}}>
            <Text style={styles.dialogTitle}>Add To Which File?</Text>
            <ScrollView showsVerticalScrollIndicator={false}>
              {recentFiles.map((f) => (
                <TouchableOpacity key={f.id} style={styles.pickerRow} onPress={() => pickQuickAddFile(f)} activeOpacity={0.7}>
                  <Ionicons name="document-text-outline" size={18} color={colors.accent} />
                  <Text style={styles.pickerRowText} numberOfLines={1}>{f.name}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

      {/* ── Quick add: the entry form itself, reused from the file screen ── */}
      <ExpenseForm
        visible={quickAddFileId !== null}
        editingExpense={null}
        onSubmit={handleQuickAddSubmit}
        onClose={() => setQuickAddFileId(null)}
      />

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bgApp },

  // ── Header ──────────────────────────────────────────────────
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.base,
    paddingTop: spacing.lg,
    paddingBottom: spacing.sm,
  },
  headerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  logo:  { width: 36, height: 36, borderRadius: 10 },
  title: {
    flexShrink: 1,
    fontSize: typography.sizes.xxl,
    fontWeight: typography.weights.bold,
    color: colors.textPrimary,
    letterSpacing: -0.5,
  },
  // ── Search ──────────────────────────────────────────────────
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.bgCard,
    borderRadius: radius.md,
    marginHorizontal: spacing.base,
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.borderLight,
    height: 42,
  },
  nudge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.accentSoft,
    borderRadius: radius.md,
    marginHorizontal: spacing.base,
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  nudgeText: {
    flex: 1,
    fontSize: typography.sizes.xs,
    color: colors.textPrimary,
  },
  searchIcon:  { marginRight: spacing.sm },
  searchInput: {
    flex: 1,
    fontSize: typography.sizes.base,
    color: colors.textPrimary,
    paddingVertical: 0,
  },

  // ── List ─────────────────────────────────────────────────────
  // Extra bottom padding keeps the last card clear of the FAB.
  list: { paddingHorizontal: spacing.base, paddingBottom: 96, paddingTop: spacing.sm },
  sectionHeader: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.semibold,
    color: colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: spacing.sm,
    marginTop: spacing.xs,
  },

  // ── Floating action button ────────────────────────────────────
  fab: {
    position: 'absolute',
    right: spacing.base,
    bottom: spacing.xl,
    width: 58,
    height: 58,
    borderRadius: radius.full,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.md,
  },

  // ── Modal ─────────────────────────────────────────────────────
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.base,
  },
  pickerDialog: {
    width: '100%',
    maxWidth: 400,
    maxHeight: '70%',
    backgroundColor: colors.bgCard,
    borderRadius: radius.xl,
    padding: spacing.xl,
  },
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  pickerRowText: {
    flex: 1,
    fontSize: typography.sizes.base,
    color: colors.textPrimary,
  },
  kav:    { width: '100%', maxWidth: 400 },
  dialog: {
    backgroundColor: colors.bgCard,
    borderRadius: radius.xl,
    padding: spacing.xl,
  },
  dialogTitle: {
    fontSize: typography.sizes.lg,
    fontWeight: typography.weights.semibold,
    color: colors.textPrimary,
    marginBottom: spacing.lg,
  },
  label: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.medium,
    color: colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: spacing.xs,
  },
  input: {
    backgroundColor: colors.bgSurface,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    fontSize: typography.sizes.base,
    color: colors.textPrimary,
  },
  buttons:  { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xl },
  flexBtn:  { flex: 1 },
});
