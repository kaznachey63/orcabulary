import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { localDateKey } from '../domain/stats';
import type { AppSettings } from '../domain/types';
import type { LearningRepository } from '../storage/types';
import { radius, spacing } from '../theme';
import type { Palette } from '../theme';
import { useTheme } from '../themeContext';

interface ProfileScreenProps {
  repository: LearningRepository;
  settings: AppSettings;
}

export function ProfileScreen({ repository, settings }: ProfileScreenProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [cards, setCards] = useState<number | null>(null);
  const goal = settings.dailyGoal;

  useEffect(() => {
    let cancelled = false;
    async function load(): Promise<void> {
      try {
        const stats = await repository.getDailyStats(localDateKey());
        if (!cancelled) setCards(stats.cards);
      } catch (error) {
        console.error('[ProfileScreen] load stats failed', error);
        if (!cancelled) setCards(0);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [repository]);

  const done = cards ?? 0;
  const reached = cards !== null && done >= goal;
  const left = Math.max(0, goal - done);
  const progress = Math.min(1, done / Math.max(1, goal));

  return (
    <View style={styles.container}>
      <Text style={styles.title} testID="profile-header">
        {t('profile.title')}
      </Text>

      <View style={styles.card}>
        <Text style={styles.goalLabel}>{t('profile.todayGoal')}</Text>
        <Text style={styles.progressText} testID="profile-progress">
          {t('profile.progress', { done, goal })}
        </Text>

        <View style={styles.bar}>
          <View style={[styles.barFill, { width: `${progress * 100}%` }]} />
        </View>

        <Text
          style={[styles.message, reached && styles.messageDone]}
          testID="profile-message"
        >
          {reached
            ? t('profile.goalDone')
            : cards === null
              ? ''
              : t('profile.goalInProgress', { left })}
        </Text>
      </View>
    </View>
  );
}

function makeStyles(colors: Palette) {
  return StyleSheet.create({
  container: {
    flex: 1,
    padding: spacing.md,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: colors.text,
    textAlign: 'center',
    marginBottom: spacing.lg,
  },
  card: {
    borderRadius: radius.card,
    backgroundColor: colors.card,
    padding: spacing.lg,
    alignItems: 'center',
  },
  goalLabel: {
    fontSize: 15,
    color: colors.textMuted,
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
  message: {
    marginTop: spacing.md,
    fontSize: 17,
    color: colors.textMuted,
    textAlign: 'center',
  },
  messageDone: {
    color: colors.success,
    fontWeight: '600',
  },
});
}
