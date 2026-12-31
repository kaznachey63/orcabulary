import type { ReactElement } from 'react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GearIcon, LearnIcon, ProfileIcon } from './TabIcons';
import { spacing } from '../theme';
import type { Palette } from '../theme';
import { useTheme } from '../themeContext';

export type MainTab = 'learn' | 'settings' | 'profile';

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
      key: 'learn',
      label: t('tabs.learn'),
      icon: (color) => <LearnIcon size={24} color={color} />,
    },
    {
      key: 'settings',
      label: t('tabs.settings'),
      icon: (color) => <GearIcon size={24} color={color} />,
    },
    {
      key: 'profile',
      label: t('tabs.profile'),
      icon: (color) => <ProfileIcon size={24} color={color} />,
    },
  ];

  return (
    <View style={[styles.bar, { paddingBottom: spacing.sm + insets.bottom }]}>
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
  );
}

function makeStyles(colors: Palette) {
  return StyleSheet.create({
    bar: {
      flexDirection: 'row',
      borderTopWidth: 1,
      borderTopColor: colors.segment,
      backgroundColor: colors.card,
      paddingTop: spacing.sm,
    },
    tab: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 2,
    },
    label: {
      fontSize: 12,
      fontWeight: '500',
    },
  });
}
