import type { ReactElement } from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Animated,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { LayoutChangeEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GearIcon, LearnIcon } from './TabIcons';
import { spacing } from '../theme';
import type { Palette } from '../theme';
import { useTheme } from '../themeContext';

export type MainTab = 'learn' | 'settings';

interface BottomTabBarProps {
  active: MainTab;
  onChange: (tab: MainTab) => void;
}

const TAB_ORDER: MainTab[] = ['learn', 'settings'];
const TAB_PADDING = 3;
const TAB_GAP = 16;
const THUMB_INSET = 12;
const THUMB_VERTICAL_INSET = -1;

export function BottomTabBar({ active, onChange }: BottomTabBarProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(color{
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
      maxWidth: 320,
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
