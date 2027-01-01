import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { filterWordsByCollections } from '../domain/collections';
import { localDateKey, splitDuration } from '../domain/stats';
import type { AppSettings, WordRecord } from '../domain/types';
import type { LearningRepository } from '../storage/types';
import { radius, spacing } from '../theme';
import type { Palette } from '../theme';
import { useTheme } from '../themeContext';

export type VocabularyMode = 'learned' | 'learning';

interface HomeScreenProps {
  repository: LearningRepository;
  settings: AppSettings;
  /** Видима ли вкладка «Изучение» (экран остаётся смонтированным между вкладками). */
  active: boolean;
  onStart: () => void;
  onOpenVocabulary: (mode: VocabularyMode) => void;
}

export function HomeScreen({
  repository,
  settings,
  active,
  onStart,
  onOpenVocabulary,
}: HomeScreenProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [cards, setCards] = useState<number | null>(null);
  const [totalSeconds, setTotalSeconds] = useState<number | null>(null);
  const [todaySeconds, setTodaySeconds] = useState<number | null>(null);
  const [words, setWords] = useState<WordRecord[]>([]);
  const goal = settings.dailyGoal;

  useFocusEffect(
    useCallback(() => {
      if (!active) return undefined;
      let cancelled = false;
      async function load(): Promise<void> {
        try {
          const [today, total, allWords] = await Promise.all([
            repository.getDailyStats(localDateKey()),
            repository.getTotalLearningSeconds(),
            repository.getWords(),
          ]);
          if (cancelled) return;
          setCards(today.cards);
          setTotalSeconds(total);
          setTodaySeconds(today.learningSeconds);
          setWords(allWords);
        } catch (error) {
          console.error('[HomeScreen] load stats failed', error);
          if (cancelled) return;
          setCards(0);
          setTotalSeconds(0);
          setTodaySeconds(0);
        }
      }
      void load();
      return () => {
        cancelled = true;
      };
    }, [repository, active]),
  );

  function formatDuration(seconds: number): string {
    const { hours, minutes, seconds: secs } = splitDuration(seconds);
    if (hours > 0) {
      return t('settings.durationHoursMinutes', { h: hours, m: minutes });
    }
    if (minutes > 0) {
      return t('settings.durationMinutes', { m: minutes });
    }
    return t('settings.durationSeconds', { s: secs });
  }

  const done = cards ?? 0;
  const shownDone = Math.min(done, goal);
  const reached = cards !== null && done >= goal;
  const progress = Math.min(1, done / Math.max(1, goal));
  const scopedWords = filterWordsByCollections(words, settings.selectedCollections);
  const learnedCount = scopedWords.filter((word) => word.status === 'learned').length;
  const learningCount = scopedWords.filter((word) => word.status === 'difficult').length;

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.card}>
          <Text style={styles.goalLabel}>{t('profile.todayGoal')}</Text>
          <Text style={styles.progressText} testID="profile-progress">
            {t('profile.progress', {
              done: cards === null ? '…' : shownDone,
              goal,
            })}
          </Text>

          <View style={styles.bar}>
            <View
              style={[
                styles.barFill,
                {
                  width: `${progress * 100}%`,
                  backgroundColor: reached ? colors.success : colors.pink,
                },
              ]}
            />
          </View>
        </View>

        <Text style={styles.sectionLabel}>{t('vocabulary.progressSection')}</Text>
        <View style={styles.vocabularyCard}>
          <Pressable
            testID="vocabulary-learned-button"
            accessibilityRole="button"
            onPress={() => onOpenVocabulary('learned')}
            style={({ pressed }) => [
              styles.vocabularyRow,
              styles.vocabularyDivider,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.vocabularyLabel}>{t('vocabulary.learnedCount')}</Text>
            <Text style={styles.vocabularyCount}>{learnedCount}</Text>
            <Text style={styles.chevronText}>›</Text>
          </Pressable>
          <Pressable
            testID="vocabulary-learning-button"
            accessibilityRole="button"
            onPress={() => onOpenVocabulary('learning')}
            style={({ pressed }) => [styles.vocabularyRow, pressed && styles.pressed]}
          >
            <Text style={styles.vocabularyLabel}>{t('vocabulary.learningCount')}</Text>
            <Text style={styles.vocabularyCount}>{learningCount}</Text>
            <Text style={styles.chevronText}>›</Text>
          </Pressable>
        </View>

        <Text style={styles.sectionLabel}>{t('settings.statistics')}</Text>
        <View style={styles.statsCard}>
          <View style={styles.statsRow}>
            <Text style={styles.statsLabel}>{t('settings.timeTotal')}</Text>
            <Text style={styles.statsValue} testID="stats-total-time">
              {totalSeconds === null ? '…' : formatDuration(totalSeconds)}
            </Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.statsRow}>
            <Text style={styles.statsLabel}>{t('settings.timeToday')}</Text>
            <Text style={styles.statsValue} testID="stats-today-time">
              {todaySeconds === null ? '…' : formatDuration(todaySeconds)}
            </Text>
          </View>
        </View>
      </ScrollView>

      <Pressable
        testID="start-learning-button"
        accessibilityRole="button"
        onPress={onStart}
        style={({ pressed }) => [styles.startButton, pressed && styles.startButtonPressed]}
      >
        <Text style={styles.startButtonText}>{t('home.start')}</Text>
      </Pressable>
    </View>
  );
}

function makeStyles(colors: Palette) {
  return StyleSheet.create({
    container: {
      flex: 1,
    },
    flex: {
      flex: 1,
    },
    content: {
      paddingHorizontal: spacing.md,
      paddingTop: spacing.md,
      paddingBottom: 120,
    },
    card: {
      borderRadius: radius.card,
      backgroundColor: colors.card,
      padding: spacing.lg,
      alignItems: 'center',
    },
    goalLabel: {
      fontSize: 24,
      fontWeight: '700',
      color: colors.text,
    },
    progressText: {
      marginTop: spacing.sm,
      fontSize: 36,
      fontWeight: '700',
      color: colors.text,
    },
    bar: {
      marginTop: spacing.md,
      width: '100%',
      height: 10,
      borderRadius: 5,
      backgroundColor: colors.segment,
      overflow: 'hidden',
    },
    barFill: {
      height: '100%',
      borderRadius: 5,
      backgroundColor: colors.pink,
    },
    sectionLabel: {
      marginTop: spacing.md,
      marginBottom: spacing.sm,
      marginLeft: spacing.xs,
      fontSize: 13,
      fontWeight: '500',
      color: colors.textMuted,
      letterSpacing: 0.5,
      textTransform: 'uppercase',
    },
    statsCard: {
      borderRadius: radius.card,
      backgroundColor: colors.card,
      paddingHorizontal: spacing.md,
    },
    statsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 14,
    },
    statsLabel: {
      fontSize: 17,
      color: colors.text,
    },
    statsValue: {
      fontSize: 17,
      fontWeight: '600',
      color: colors.text,
    },
    divider: {
      height: 1,
      backgroundColor: colors.background,
    },
    vocabularyCard: {
      marginTop: 0,
      borderRadius: radius.card,
      backgroundColor: colors.card,
      paddingHorizontal: spacing.md,
      overflow: 'hidden',
    },
    vocabularyRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 14,
    },
    vocabularyDivider: {
      borderBottomWidth: 1,
      borderBottomColor: colors.background,
    },
    vocabularyLabel: {
      flex: 1,
      fontSize: 17,
      color: colors.text,
    },
    vocabularyCount: {
      fontSize: 17,
      color: colors.textMuted,
    },
    chevronText: {
      marginLeft: spacing.xs,
      fontSize: 24,
      color: colors.textMuted,
    },
    pressed: {
      opacity: 0.6,
    },
    startButton: {
      position: 'absolute',
      bottom: '4%',
      alignSelf: 'center',
      width: '100%',
      maxWidth: 360,
      paddingVertical: 18,
      paddingHorizontal: spacing.xl,
      borderRadius: radius.button,
      backgroundColor: colors.pink,
      alignItems: 'center',
      justifyContent: 'center',
    },
    startButtonPressed: {
      backgroundColor: colors.pinkPressed,
    },
    startButtonText: {
      color: colors.white,
      fontSize: 20,
      fontWeight: '600',
    },
  });
}
