import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { localDateKey, splitDuration } from '../domain/stats';
import {
  DAILY_GOAL_OPTIONS,
  REPETITION_SIZE_OPTIONS,
} from '../domain/types';
import type { AppLanguage, AppSettings } from '../domain/types';
import type { LearningRepository } from '../storage/types';
import { colors, radius, spacing } from '../theme';

interface SettingsScreenProps {
  repository: LearningRepository;
  settings: AppSettings;
  onChangeSettings: (next: AppSettings) => void;
}

const LANGUAGES: { code: AppLanguage; label: string }[] = [
  { code: 'ru', label: 'Русский' },
  { code: 'en', label: 'English' },
];

function Chip({
  label,
  active,
  onPress,
  testID,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
  testID: string;
}) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        active && styles.chipActive,
        pressed && !active && styles.chipPressed,
      ]}
    >
      <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
    </Pressable>
  );
}

export function SettingsScreen({
  repository,
  settings,
  onChangeSettings,
}: SettingsScreenProps) {
  const { t } = useTranslation();
  const [totalSeconds, setTotalSeconds] = useState<number | null>(null);
  const [todaySeconds, setTodaySeconds] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load(): Promise<void> {
      try {
        const [total, today] = await Promise.all([
          repository.getTotalLearningSeconds(),
          repository.getDailyStats(localDateKey()),
        ]);
        if (cancelled) return;
        setTotalSeconds(total);
        setTodaySeconds(today.learningSeconds);
      } catch (error) {
        console.error('[SettingsScreen] load stats failed', error);
        if (!cancelled) {
          setTotalSeconds(0);
          setTodaySeconds(0);
        }
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [repository]);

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

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title} testID="settings-header">
        {t('settings.title')}
      </Text>

      <Text style={styles.sectionLabel}>{t('settings.language')}</Text>
      <View style={styles.row}>
        {LANGUAGES.map((lang) => (
          <Chip
            key={lang.code}
            testID={`language-${lang.code}`}
            label={lang.label}
            active={settings.language === lang.code}
            onPress={() => onChangeSettings({ ...settings, language: lang.code })}
          />
        ))}
      </View>

      <Text style={styles.sectionLabel}>{t('settings.repetitionSize')}</Text>
      <View style={styles.row}>
        {REPETITION_SIZE_OPTIONS.map((size) => (
          <Chip
            key={size}
            testID={`repetition-size-${size}`}
            label={String(size)}
            active={settings.repetitionSize === size}
            onPress={() => onChangeSettings({ ...settings, repetitionSize: size })}
          />
        ))}
      </View>

      <Text style={styles.sectionLabel}>{t('settings.dailyGoal')}</Text>
      <View style={styles.row}>
        {DAILY_GOAL_OPTIONS.map((goal) => (
          <Chip
            key={goal}
            testID={`daily-goal-${goal}`}
            label={String(goal)}
            active={settings.dailyGoal === goal}
            onPress={() => onChangeSettings({ ...settings, dailyGoal: goal })}
          />
        ))}
      </View>

      <Text style={styles.sectionLabel}>{t('settings.statistics')}</Text>
      <View style={styles.card}>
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
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    padding: spacing.md,
    paddingBottom: spacing.xl,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: colors.text,
    textAlign: 'center',
    marginBottom: spacing.lg,
  },
  sectionLabel: {
    marginTop: spacing.md,
    marginBottom: spacing.sm,
    fontSize: 14,
    fontWeight: '500',
    color: colors.textMuted,
    letterSpacing: 0.5,
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  chip: {
    minWidth: 64,
    paddingVertical: 12,
    paddingHorizontal: spacing.md,
    borderRadius: radius.button,
    backgroundColor: colors.button,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipActive: {
    backgroundColor: colors.pink,
  },
  chipPressed: {
    backgroundColor: colors.buttonPressed,
  },
  chipText: {
    fontSize: 17,
    fontWeight: '500',
    color: colors.buttonText,
  },
  chipTextActive: {
    color: colors.white,
  },
  card: {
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
});
