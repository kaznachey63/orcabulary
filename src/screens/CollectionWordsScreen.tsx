import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';

import { BackIcon } from '../components/BackIcon';
import type { WordRecord } from '../domain/types';
import type { LearningRepository } from '../storage/types';
import { radius, spacing } from '../theme';
import type { Palette } from '../theme';
import { useTheme } from '../themeContext';

interface CollectionWordsScreenProps {
  repository: LearningRepository;
  group: string;
  onOpenWord: (wordId: string) => void;
  onBack: () => void;
}

export function CollectionWordsScreen({
  repository,
  group,
  onOpenWord,
  onBack,
}: CollectionWordsScreenProps) {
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
        console.error('[CollectionWordsScreen] load words failed', error);
        if (!cancelled) setWords([]);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [repository]);

  const groupWords = useMemo(
    () => words.filter((word) => word.group === group),
    [words, group],
  );

  function statusLabel(word: WordRecord): string {
    if (word.status === 'learned') return t('vocabulary.statusLearned');
    if (word.status === 'difficult') return t('vocabulary.statusDifficult');
    return t('vocabulary.statusNew');
  }

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return groupWords;
    return groupWords.filter(
      (word) =>
        word.english.toLowerCase().includes(needle) ||
        word.russian.toLowerCase().includes(needle),
    );
  }, [groupWords, query]);

  return (
    <View style={[styles.flex, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable
          testID="collection-words-back-button"
          accessibilityRole="button"
          accessibilityLabel={t('study.back')}
          hitSlop={12}
          onPress={onBack}
          style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
        >
          <BackIcon size={26} color={colors.pink} />
        </Pressable>
        <Text style={styles.headerTitle} numberOfLines={1}>
          {t(`collections.groups.${group}`)} ({groupWords.length})
        </Text>
      </View>

      <View style={styles.searchWrapper}>
        <SearchIcon size={20} color={colors.textMuted} />
        <TextInput
          testID="collection-words-search"
          accessibilityLabel={t('vocabulary.searchLabel')}
          value={query}
          onChangeText={setQuery}
          autoCapitalize="none"
          autoCorrect={false}
          clearButtonMode="while-editing"
          style={styles.searchInput}
        />
      </View>

      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        {visible.length === 0 ? (
          <Text style={styles.emptyText}>
            {query.trim()
              ? t('vocabulary.wordNotFound')
              : t('vocabulary.emptyCollection')}
          </Text>
        ) : (
          <View style={styles.listCard}>
            {visible.map((item, index) => (
              <Pressable
                key={item.id}
                testID={`collection-word-${index}`}
                accessibilityRole="button"
                onPress={() => onOpenWord(item.id)}
                style={({ pressed }) => [
                  styles.row,
                  index < visible.length - 1 && styles.rowDivider,
                  pressed && styles.rowPressed,
                ]}
              >
                <View style={styles.rowText}>
                  <Text style={styles.english}>{item.english}</Text>
                  <Text style={styles.russian}>{item.russian}</Text>
                  <Text style={styles.status}>{statusLabel(item)}</Text>
                </View>
                <Text style={styles.chevronText}>›</Text>
              </Pressable>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

function SearchIcon({ size, color }: { size: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx={11} cy={11} r={6.5} stroke={color} strokeWidth={1.8} />
      <Path
        d="M16 16l5.5 5.5"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
      />
    </Svg>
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
      paddingHorizontal: 48,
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
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      marginHorizontal: spacing.md,
      marginBottom: spacing.sm,
      height: 40,
      borderRadius: radius.button,
      backgroundColor: colors.card,
      paddingHorizontal: spacing.md,
    },
    searchInput: {
      flex: 1,
      height: '100%',
      fontSize: 16,
      color: colors.text,
    },
    scrollContent: {
      paddingBottom: spacing.xl,
    },
    listCard: {
      marginHorizontal: spacing.md,
      borderRadius: radius.card,
      backgroundColor: colors.card,
      overflow: 'hidden',
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: spacing.md,
      paddingVertical: 12,
    },
    rowDivider: {
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.segment,
    },
    rowPressed: {
      backgroundColor: colors.buttonPressed,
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
      marginTop: 6,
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
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.xl,
      fontSize: 16,
      color: colors.textMuted,
      textAlign: 'center',
    },
  });
}
