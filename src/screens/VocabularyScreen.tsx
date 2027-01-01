import * as Speech from 'expo-speech';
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
import { SpeakerIcon } from '../components/SpeakerIcon';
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
  const [selectedWord, setSelectedWord] = useState<WordRecord | null>(null);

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
      void Speech.stop();
    };
  }, [repository]);

  function speakWord(word: WordRecord): void {
    void Speech.stop()
      .then(() => {
        Speech.speak(word.english, { language: 'en-US', rate: 0.9 });
      })
      .catch((error) => {
        console.error('[VocabularyScreen] speech failed', error);
      });
  }

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return words.filter((word) => {
      const matchesMode =
        mode === 'learned' ? word.status === 'learned' : word.status === 'difficult';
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

  if (selectedWord) {
    return (
      <View style={[styles.flex, { paddingTop: insets.top }]}>
        <View style={styles.header}>
          <Pressable
            testID="word-detail-back-button"
            accessibilityRole="button"
            accessibilityLabel={t('study.back')}
            hitSlop={12}
            onPress={() => {
              void Speech.stop();
              setSelectedWord(null);
            }}
            style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
          >
            <BackIcon size={26} color={colors.pink} />
          </Pressable>
          <Text style={styles.headerTitle}>{t('study.cardView')}</Text>
        </View>

        <View style={styles.detailCard}>
          <View style={styles.detailTop}>
            <Text style={styles.detailEnglish} testID="detail-english">
              {selectedWord.english}
            </Text>
            <Text style={styles.detailTranscription} testID="detail-transcription">
              {selectedWord.transcription}
            </Text>
          </View>

          <Pressable
            testID="detail-audio-button"
            accessibilityRole="button"
            accessibilityLabel={t('study.audio')}
            onPress={() => speakWord(selectedWord)}
            style={({ pressed }) => [
              styles.audioButton,
              pressed && styles.audioButtonPressed,
            ]}
          >
            <SpeakerIcon size={60} color={colors.white} />
          </Pressable>

          <View style={styles.detailBottom}>
            <Text style={styles.detailRussian}>{selectedWord.russian}</Text>
            <Text style={styles.detailPartOfSpeech}>
              {t(`partOfSpeech.${selectedWord.partOfSpeech}`)}
            </Text>
          </View>
        </View>
      </View>
    );
  }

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
        <SearchIcon size={20} color={colors.textMuted} />
        <TextInput
          testID="vocabulary-search"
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
              : mode === 'learned'
                ? t('vocabulary.emptyLearned')
                : t('vocabulary.emptyLearning')}
          </Text>
        ) : (
          <View style={styles.listCard}>
            {visible.map((item, index) => (
              <Pressable
                key={item.id}
                testID={`vocabulary-item-${index}`}
                accessibilityRole="button"
                onPress={() => setSelectedWord(item)}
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
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.xl,
      fontSize: 16,
      color: colors.textMuted,
      textAlign: 'center',
    },
    detailCard: {
      marginHorizontal: spacing.md,
      borderRadius: radius.card,
      backgroundColor: colors.card,
      flex: 1,
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: spacing.xl,
      paddingHorizontal: spacing.md,
    },
    detailTop: {
      alignItems: 'center',
    },
    detailEnglish: {
      fontSize: 42,
      fontWeight: '400',
      color: colors.text,
      textAlign: 'center',
    },
    detailTranscription: {
      marginTop: spacing.xs,
      fontSize: 22,
      color: colors.textMuted,
      textAlign: 'center',
    },
    audioButton: {
      width: 92,
      height: 92,
      borderRadius: radius.circle,
      backgroundColor: colors.pink,
      alignItems: 'center',
      justifyContent: 'center',
    },
    audioButtonPressed: {
      backgroundColor: colors.pinkPressed,
    },
    detailBottom: {
      alignItems: 'center',
    },
    detailRussian: {
      fontSize: 42,
      fontWeight: '400',
      color: colors.text,
      textAlign: 'center',
    },
    detailPartOfSpeech: {
      marginTop: spacing.xs,
      fontSize: 20,
      color: colors.textMuted,
    },
  });
}
