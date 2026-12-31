import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { SegmentedControl } from '../components/SegmentedControl';
import { localDateKey, splitDuration } from '../domain/stats';
import {
  DAILY_GOAL_OPTIONS,
  REPETITION_SIZE_OPTIONS,
  THEME_OPTIONS,
} from '../domain/types';
import type { AppLanguage, AppSettings, ThemeMode } from '../domain/types';
import type { LearningRepository } from '../storage/types';
import { radius, spacing } from '../theme';
import type { Palette } from '../theme';
import { useTheme } from '../themeContext';

interface SettingsScreenProps {
  repository: LearningRepository;
  settings: AppSettings;
  onChangeSettings: (next: AppSettings) => void;
  onOpenAbout: () => void;
}

const LANGUAGES: { code: AppLanguage; label: string }[] = [
  { code: 'ru', label: 'Русский' },
  { code: 'en', label: 'English' },
];

export function SettingsScreen({
  repository,
  settings,
  onChangeSettings,
  onOpenAbout,
}: SettingsScreenProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [totalSeconds, setTotalSeconds] = useState<number | null>(null);
  const [todaySeconds, setTodaySeconds] = useState<number | null>(null);

  const loadStats = useCallback(async (): Promise<void> => {
    try {
      const [total, today] = await Promise.all([
        repository.getTotalLearningSeconds(),
        repository.getDailyStats(localDateKey()),
      ]);
      setTotalSeconds(total);
      setTodaySeconds(today.learningSeconds);
    } catch (error) {
      console.error('[SettingsScreen] load stats failed', error);
      setTotalSeconds(0);
      setTodaySeconds(0);
    }
  }, [repository]);

  useEffect(() => {
    void loadStats();
  }, [loadStats]);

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

  function handleSaveProgress(): void {
    void (async () => {
      try {
        const json = await repository.exportProgress();
        const file = new File(Paths.cache, 'orcabulary-progress.json');
        await file.write(json);
        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(file.uri, {
            mimeType: 'application/json',
            dialogTitle: t('settings.saveProgress'),
            UTI: 'public.json',
          });
        } else {
          Alert.alert(t('settings.title'), t('settings.shareUnavailable'));
        }
      } catch (error) {
        console.error('[SettingsScreen] save progress failed', error);
        Alert.alert(t('settings.title'), t('settings.saveProgressError'));
      }
    })();
  }

  function handleRestoreProgress(): void {
    void (async () => {
      try {
        const result = await DocumentPicker.getDocumentAsync({
          type: ['application/json', 'text/plain', '*/*'],
          copyToCacheDirectory: true,
        });
        if (result.canceled) return;
        const asset = result.assets[0];
        if (!asset) return;
        const file = new File(asset.uri);
        const text = await file.text();
        await repository.importProgress(text);
        await loadStats();
        Alert.alert(t('settings.title'), t('settings.restoreProgressDone'));
      } catch (error) {
        console.error('[SettingsScreen] restore progress failed', error);
        Alert.alert(t('settings.title'), t('settings.restoreProgressError'));
      }
    })();
  }

  function handleResetProgress(): void {
    Alert.alert(t('settings.resetProgress'), t('settings.resetProgressConfirm'), [
      { text: t('settings.cancel'), style: 'cancel' },
      {
        text: t('settings.reset'),
        style: 'destructive',
        onPress: () => {
          void (async () => {
            try {
              await repository.resetProgress();
              await loadStats();
            } catch (error) {
              console.error('[SettingsScreen] reset progress failed', error);
            }
          })();
        },
      },
    ]);
  }

  function handleAccountStub(): void {
    Alert.alert(t('settings.account'), t('settings.accountStub'));
  }

  function handleDeleteAccount(): void {
    Alert.alert(t('settings.deleteAccount'), t('settings.deleteAccountConfirm'), [
      { text: t('settings.cancel'), style: 'cancel' },
      {
        text: t('settings.delete'),
        style: 'destructive',
        onPress: () => {
          Alert.alert(t('settings.deleteAccount'), t('settings.accountStub'));
        },
      },
    ]);
  }

  return (
    <ScrollView style={styles.flex} contentContainerStyle={styles.content}>
      <Text style={styles.title} testID="settings-header">
        {t('settings.title')}
      </Text>

      <Text style={styles.sectionLabel}>{t('settings.account')}</Text>
      <View style={styles.group}>
        <Text style={styles.accountEmail}>orcabulary@example.com</Text>
        <View style={styles.divider} />
        <Row
          label={t('settings.signOut')}
          onPress={handleAccountStub}
          testID="sign-out-button"
          divider={false}
          styles={styles}
        />
      </View>
      <Text style={styles.hint}>{t('settings.accountStub')}</Text>

      <Text style={styles.sectionLabel}>{t('settings.theme')}</Text>
      <SegmentedControl<ThemeMode>
        options={THEME_OPTIONS.map((mode) => ({
          value: mode,
          label: t(`settings.themeOptions.${mode}`),
        }))}
        value={settings.theme}
        onChange={(theme) => onChangeSettings({ ...settings, theme })}
        testIDPrefix="theme"
      />

      <Text style={styles.sectionLabel}>{t('settings.language')}</Text>
      <SegmentedControl<AppLanguage>
        options={LANGUAGES.map((lang) => ({ value: lang.code, label: lang.label }))}
        value={settings.language}
        onChange={(language) => onChangeSettings({ ...settings, language })}
        testIDPrefix="language"
      />

      <Text style={styles.sectionLabel}>{t('settings.repetitionSize')}</Text>
      <SegmentedControl<number>
        options={REPETITION_SIZE_OPTIONS.map((size) => ({
          value: size,
          label: String(size),
        }))}
        value={settings.repetitionSize}
        onChange={(repetitionSize) => onChangeSettings({ ...settings, repetitionSize })}
        testIDPrefix="repetition-size"
      />

      <Text style={styles.sectionLabel}>{t('settings.dailyGoal')}</Text>
      <SegmentedControl<number>
        options={DAILY_GOAL_OPTIONS.map((goal) => ({
          value: goal,
          label: String(goal),
        }))}
        value={settings.dailyGoal}
        onChange={(dailyGoal) => onChangeSettings({ ...settings, dailyGoal })}
        testIDPrefix="daily-goal"
      />

      <Text style={styles.sectionLabel}>{t('settings.statistics')}</Text>
      <View style={styles.group}>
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

      <Text style={styles.sectionLabel}>{t('settings.progress')}</Text>
      <View style={styles.group}>
        <Row
          label={t('settings.saveProgress')}
          onPress={handleSaveProgress}
          testID="save-progress-button"
          styles={styles}
        />
        <Row
          label={t('settings.restoreProgress')}
          onPress={handleRestoreProgress}
          testID="restore-progress-button"
          styles={styles}
        />
        <Row
          label={t('settings.resetProgress')}
          onPress={handleResetProgress}
          testID="reset-progress-button"
          divider={false}
          styles={styles}
        />
      </View>

      <View style={styles.singleGroup}>
        <Row
          label={t('settings.about')}
          onPress={onOpenAbout}
          testID="about-button"
          chevron
          divider={false}
          styles={styles}
        />
      </View>

      <View style={styles.singleGroup}>
        <Row
          label={t('settings.deleteAccount')}
          onPress={handleDeleteAccount}
          testID="delete-account-button"
          destructive
          divider={false}
          styles={styles}
        />
      </View>
    </ScrollView>
  );
}

function Row({
  label,
  onPress,
  testID,
  chevron = false,
  destructive = false,
  divider = true,
  styles,
}: {
  label: string;
  onPress: () => void;
  testID: string;
  chevron?: boolean;
  destructive?: boolean;
  divider?: boolean;
  styles: ReturnType<typeof makeStyles>;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.rowButton,
        divider && styles.rowDivider,
        pressed && styles.pressed,
      ]}
    >
      <Text style={[styles.rowLabel, destructive && { color: colors.danger }]}>
        {label}
      </Text>
      {chevron && <Text style={styles.chevronText}>›</Text>}
    </Pressable>
  );
}

function makeStyles(colors: Palette) {
  return StyleSheet.create({
    flex: {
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
      marginBottom: spacing.md,
    },
    headerTitle: {
      fontSize: 18,
      fontWeight: '600',
      color: colors.text,
      textAlign: 'center',
    },
    aboutHeader: {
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
    group: {
      borderRadius: radius.card,
      backgroundColor: colors.card,
      paddingHorizontal: spacing.md,
      overflow: 'hidden',
    },
    singleGroup: {
      marginTop: spacing.md,
      borderRadius: radius.card,
      backgroundColor: colors.card,
      paddingHorizontal: spacing.md,
      overflow: 'hidden',
    },
    divider: {
      height: 1,
      backgroundColor: colors.background,
    },
    accountEmail: {
      paddingVertical: 14,
      fontSize: 17,
      color: colors.text,
    },
    rowButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 14,
    },
    rowDivider: {
      borderBottomWidth: 1,
      borderBottomColor: colors.background,
    },
    rowLabel: {
      fontSize: 17,
      color: colors.text,
    },
    chevronText: {
      marginLeft: spacing.sm,
      fontSize: 24,
      color: colors.textMuted,
    },
    hint: {
      marginTop: spacing.xs,
      marginLeft: spacing.xs,
      marginRight: spacing.xs,
      fontSize: 13,
      color: colors.textMuted,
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
    aboutCard: {
      marginHorizontal: spacing.md,
      marginBottom: spacing.md,
      flexDirection: 'row',
      alignItems: 'center',
      borderRadius: radius.card,
      backgroundColor: colors.card,
      padding: spacing.md,
      gap: spacing.md,
    },
    logoCircle: {
      width: 64,
      height: 64,
      borderRadius: 32,
      backgroundColor: colors.background,
      alignItems: 'center',
      justifyContent: 'center',
    },
    logoText: {
      fontSize: 18,
      fontWeight: '700',
      color: colors.pink,
    },
    aboutInfo: {
      flex: 1,
    },
    appName: {
      fontSize: 22,
      fontWeight: '600',
      color: colors.text,
    },
    appVersion: {
      marginTop: 2,
      fontSize: 15,
      color: colors.textMuted,
    },
  });
}
