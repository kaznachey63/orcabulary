import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { COLLECTION_KEYS } from '../domain/types';
import type { AppSettings, WordRecord } from '../domain/types';
import type { LearningRepository } from '../storage/types';
import { radius, spacing } from '../theme';
import type { Palette } from '../theme';
import { useTheme } from '../themeContext';

interface CollectionsScreenProps {
  repository: LearningRepository;
  settings: AppSettings;
  active: boolean;
  onChangeSettings: (next: AppSettings) => void;
  onOpenCollection: (group: string) => void;
}

export function CollectionsScreen({
  repository,
  settings,
  active,
  onChangeSettings,
  onOpenCollection,
}: CollectionsScreenProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [words, setWords] = useState<WordRecord[] | null>(null);
  const selected = settings.selectedCollections;

  useFocusEffect(
    useCallback(() => {
      if (!active) return undefined;
      let cancelled = false;
      async function load(): Promise<void> {
        try {
          const all = await repository.getWords();
          if (!cancelled) setWords(all);
        } catch (error) {
          console.error('[CollectionsScreen] load words failed', error);
          // Не показываем заведомо неверный 0: оставляем предыдущие данные
          // либо помечаем загрузку завершённой с пустым списком.
          if (!cancelled) setWords((prev) => prev ?? []);
        }
      }
      void load();
      return () => {
        cancelled = true;
      };
    }, [repository, active]),
  );

  const statsByGroup = useMemo(() => {
    const stats = new Map<string, { total: number; learned: number }>();
    for (const key of COLLECTION_KEYS) {
      stats.set(key, { total: 0, learned: 0 });
    }
    for (const word of words ?? []) {
      const stat = stats.get(word.group) ?? { total: 0, learned: 0 };
      stat.total += 1;
      if (word.status === 'learned') stat.learned += 1;
      stats.set(word.group, stat);
    }
    return stats;
  }, [words]);

  function toggle(group: string): void {
    const next = selected.includes(group)
      ? selected.filter((key) => key !== group)
      : [...selected, group];
    onChangeSettings({ ...settings, selectedCollections: next });
  }

  function selectAll(): void {
    onChangeSettings({ ...settings, selectedCollections: [...COLLECTION_KEYS] });
  }

  function clearAll(): void {
    onChangeSettings({ ...settings, selectedCollections: [] });
  }

  return (
    <ScrollView style={styles.flex} contentContainerStyle={styles.content}>
      <View style={styles.toolbar}>
        <Text style={styles.selectedCount}>
          {t('collections.selectedCount', {
            selected: selected.length,
            total: COLLECTION_KEYS.length,
          })}
        </Text>
        <View style={styles.toolbarButtons}>
          <Pressable
            testID="collections-select-all"
            accessibilityRole="button"
            onPress={selectAll}
            style={({ pressed }) => [styles.chip, pressed && styles.chipPressed]}
          >
            <Text style={styles.chipText}>{t('collections.selectAll')}</Text>
          </Pressable>
          <Pressable
            testID="collections-clear-all"
            accessibilityRole="button"
            onPress={clearAll}
            style={({ pressed }) => [styles.chip, pressed && styles.chipPressed]}
          >
            <Text style={styles.chipText}>{t('collections.clearAll')}</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.listCard}>
        {COLLECTION_KEYS.map((key, index) => {
          const isSelected = selected.includes(key);
          const stat = statsByGroup.get(key) ?? { total: 0, learned: 0 };
          const loaded = words !== null;
          return (
            <View
              key={key}
              style={[styles.row, index < COLLECTION_KEYS.length - 1 && styles.rowDivider]}
            >
              <Pressable
                testID={`collection-toggle-${key}`}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: isSelected }}
                hitSlop={8}
                onPress={() => toggle(key)}
                style={[
                  styles.checkbox,
                  isSelected && styles.checkboxChecked,
                ]}
              >
                {isSelected && <Text style={styles.checkmark}>✓</Text>}
              </Pressable>
              <Pressable
                testID={`collection-open-${key}`}
                accessibilityRole="button"
                onPress={() => onOpenCollection(key)}
                style={({ pressed }) => [styles.rowMain, pressed && styles.pressed]}
              >
                <Text style={styles.rowTitle}>
                  {t(`collections.groups.${key}`)} ({loaded ? stat.total : '…'})
                </Text>
                <View style={styles.progressRow}>
                  <View style={styles.progressBar}>
                    <View
                      style={[
                        styles.progressFill,
                        {
                          width: `${stat.total > 0 ? Math.round((stat.learned / stat.total) * 100) : 0}%`,
                        },
                      ]}
                    />
                  </View>
                  <Text style={styles.progressPercent}>
                    {stat.total > 0
                      ? `${Math.round((stat.learned / stat.total) * 100)}%`
                      : '0%'}
                  </Text>
                </View>
              </Pressable>
              <Text style={styles.chevronText}>›</Text>
            </View>
          );
        })}
      </View>
    </ScrollView>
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
    toolbar: {
      marginBottom: spacing.sm,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    selectedCount: {
      flexShrink: 1,
      fontSize: 14,
      color: colors.textMuted,
    },
    toolbarButtons: {
      flexDirection: 'row',
      gap: spacing.xs,
    },
    chip: {
      paddingVertical: 6,
      paddingHorizontal: spacing.sm,
      borderRadius: radius.button,
      backgroundColor: colors.button,
    },
    chipPressed: {
      backgroundColor: colors.buttonPressed,
    },
    chipText: {
      fontSize: 13,
      fontWeight: '500',
      color: colors.buttonText,
    },
    listCard: {
      borderRadius: radius.card,
      backgroundColor: colors.card,
      overflow: 'hidden',
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: spacing.md,
      paddingVertical: 12,
      gap: spacing.sm,
    },
    rowDivider: {
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.segment,
    },
    checkbox: {
      width: 24,
      height: 24,
      borderRadius: 7,
      borderWidth: 2,
      borderColor: colors.textMuted,
      alignItems: 'center',
      justifyContent: 'center',
    },
    checkboxChecked: {
      backgroundColor: colors.pink,
      borderColor: colors.pink,
    },
    checkmark: {
      color: colors.white,
      fontSize: 14,
      fontWeight: '700',
      lineHeight: 16,
    },
    rowMain: {
      flex: 1,
    },
    pressed: {
      opacity: 0.6,
    },
    rowTitle: {
      fontSize: 17,
      fontWeight: '500',
      color: colors.text,
    },
    progressRow: {
      marginTop: 6,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    progressBar: {
      flex: 1,
      height: 6,
      borderRadius: 3,
      backgroundColor: colors.segment,
      overflow: 'hidden',
    },
    progressFill: {
      height: '100%',
      borderRadius: 3,
      backgroundColor: colors.pink,
    },
    progressPercent: {
      minWidth: 38,
      fontSize: 13,
      color: colors.textMuted,
      textAlign: 'right',
    },
    chevronText: {
      fontSize: 24,
      color: colors.textMuted,
    },
  });
}
