import type { ReactElement } from 'react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CollectionsIcon, GearIcon, LearnIcon } from './TabIcons';
import { spacing } from '../theme';
import type { Palette } from '../theme';
import { useTheme } from '../themeContext';

export type MainTab = 'collections' | 'learn' | 'settings';

interface BottomTabBarProps {
  active: MainTab;
  onChange: (tab: MainTab) => void;
}

export function BottomTabBar({ active, onChange }: BottomTabBarProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const insets = useSafeAreaInsets();

  const tabs: { key: MainTab; label: string; icon: (color: string) => ReactElement }[] = [
    {
      key: 'collections',
      label: t('tabs.collections'),
      icon: (color) => <CollectionsIcon size={28} color={color} />,
    },
    {
      key: 'learn',
      label: t('tabs.learn'),
      icon: (color) => <LearnIcon size={28} color={color} />,
    },
    {
      key: 'settings',
      label: t('tabs.settings'),
      icon: (color) => <GearIcon size={28} color={color} />,
    },
  ];

  return (
    <View style={[styles.wrapper, { paddingBottom: spacing.xs + insets.bottom }]}>
      <View style={styles.bar}>
        {tabs.map((tab) => {
          const isActive = tab.key === active;
          const color = isActive ? colors.pink : colors.textMuted;
          return (
            <Pressable
              key={tab.key}
              testID={`tab-${tab.key}`}
              accessibilityRole="button"
              accessibilityLabel={tab.label}
              onPress={() => onChange(tab.key)}
              style={styles.tab}
            >
              {tab.icon(color)}
              <Text style={[styles.label, { color }]}>{tab.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function makeStyles(colors: Palette) {
  return StyleSheet.create({
    wrapper: {
      borderTopWidth: 1,
      borderTopColor: colors.segment,
      backgroundColor: colors.card,
      paddingTop: 2,
      paddingHorizontal: spacing.sm,
    },
    bar: {
      flexDirection: 'row',
      alignSelf: 'center',
      width: '100%',
      maxWidth: 360,
      gap: 16,
    },
    tab: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 1,
      paddingTop: 4,
      paddingBottom: 0,
    },
    label: {
      fontSize: 12,
      fontWeight: '500',
    },
  });
}
