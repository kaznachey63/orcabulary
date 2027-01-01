import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BackIcon } from '../components/BackIcon';
import type { WordRecord } from '../domain/types';
import type { VocabularyMode } from './HomeScreen';
import type { LearningRepository } from '../storage/types';
import { radius, spacing } from '../theme';
import type { Palette } from '../theme';
import { useTheme } from '../themeContext';

interface VocabularyScreenProps {
  repository: LearningRepository;
  mode: VocabularyMode;
  onBack: () => void;
}

export function VocabularyScreen({
  repository,
  mode,
  onBack,
}: VocabularyScreenProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const insets = useSafeAreaInsets();
  const [words, setWords] = useState<WordRecord[]>([]);
  const [query, setQuery] = useState('');

  useEffect(() => {
    let cancelled = false;
    async function load(): Promise<void> {
      try {
        const all = await repository.getWords();
        if (!cancelled) setWords(all);
      } catch (error) {
        console.error('[VocabularyScreen] load words failed', error);
        if (!cancelled) setWords([]);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [repository]);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return words.filter((word) => {
      const matchesMode =
        mode === 'learned' ? word.status === 'learned' : word.status !== 'learned';
      if (!matchesMode) return false;
      if (!needle) return true;
      return (
        word.english.toLowerCase().includes(needle) ||
        word.russian.toLowerCase().includes(needle)
      );
    });
  }, [words, mode, query]);

  function statusLabel(word: WordRecord): string {
    if (word.status === 'learned') return t('vocabulary.statusLearned');
    if (word.status === 'difficult') return t('vocabulary.statusDifficult');
    return t('vocabulary.statusNew');
  }

  const title =
    mode === 'learned' ? t('vocabulary.learnedTitle') : t('vocabulary.learningTitle');

  return (
    <View style={[styles.flex, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable
          testID="vocabulary-back-button"
          accessibilityRole="button"
          accessibilityLabel={t('study.back')}
          hitSlop={12}
          onPress={onBack}
          style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
        >
          <BackIcon size={26} color={colors.pink} />
        </Pressable>
        <Text style={styles.headerTitle}>{title}</Text>
      </View>

      <View style={styles.searchWrapper}>
        <TextInput
          testID="vocabulary-search"
          value={query}
          onChangeText={setQuery}
          placeholder={t('vocabulary.searchPlaceholder')}
          placeholderTextColor={colors.textMuted}
          autoCapitalize="none"
          autoCorrect={false}
          clearButtonMode="while-editing"
          style={styles.searchInput}
        />
      </View>

      <FlatList
        data={visible}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          <Text style={styles.emptyText}>{t('vocabulary.empty')}</Text>
        }
        renderItem={({ item }) => (
          <View style={styles.row}>
            <View style={styles.rowText}>
              <Text style={styles.english}>{item.english}</Text>
              <Text style={styles.russian}>{item.russian}</Text>
              <Text style={styles.status}>{statusLabel(item)}</Text>
            </View>
            <Text style={styles.chevronText}>›</Text>
          </View>
        )}
      />
    </View>
  );
}

function makeStyles(colors: Palette) {
  return StyleSheet.create({
    flex: {
      flex: 1,
      backgroundColor: colors.background,
    },
    header: {
      height: 44,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: spacing.sm,
    },
    backButton: {
      position: 'absolute',
      left: spacing.sm,
      width: 44,
      height: 44,
      alignItems: 'center',
      justifyContent: 'center',
    },
    pressed: {
      opacity: 0.6,
    },
    headerTitle: {
      fontSize: 18,
      fontWeight: '600',
      color: colors.text,
      textAlign: 'center',
    },
    searchWrapper: {
      marginHorizontal: spacing.md,
      marginBottom: spacing.sm,
    },
    searchInput: {
      height: 40,
      borderRadius: radius.button,
      backgroundColor: colors.card,
      paddingHorizontal: spacing.md,
      fontSize: 16,
      color: colors.text,
    },
    listContent: {
      marginHorizontal: spacing.md,
      paddingBottom: spacing.xl,
      borderRadius: radius.card,
      backgroundColor: colors.card,
      overflow: 'hidden',
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: spacing.md,
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: colors.background,
    },
    rowText: {
      flex: 1,
    },
    english: {
      fontSize: 20,
      fontWeight: '600',
      color: colors.text,
    },
    russian: {
      marginTop: 2,
      fontSize: 18,
      color: colors.text,
    },
    status: {
      marginTop: 4,
      fontSize: 14,
      color: colors.textMuted,
    },
    chevronText: {
      marginLeft: spacing.sm,
      fontSize: 24,
      color: colors.textMuted,
    },
    emptyText: {
      padding: spacing.lg,
      fontSize: 16,
      color: colors.textMuted,
      textAlign: 'center',
    },
  });
}
