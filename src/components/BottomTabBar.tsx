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

import { CollectionsIcon, GearIcon, LearnIcon } from './TabIcons';
import { spacing } from '../theme';
import type { Palette } from '../theme';
import { useTheme } from '../themeContext';

export type MainTab = 'collections' | 'learn' | 'settings';

interface BottomTabBarProps {
  active: MainTab;
  onChange: (tab: MainTab) => void;
}

const TAB_ORDER: MainTab[] = ['collections', 'learn', 'settings'];
const TAB_PADDING = 3;
const TAB_GAP = 16;
const THUMB_INSET = 8;
const THUMB_VERTICAL_INSET = 1;

export function BottomTabBar({ active, onChange }: BottomTabBarProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const insets = useSafeAreaInsets();
  const [trackWidth, setTrackWidth] = useState(0);

  const activeIndex = Math.max(0, TAB_ORDER.indexOf(active));
  const activeIndexRef = useRef(activeIndex);
  activeIndexRef.current = activeIndex;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const tabWidth =
    trackWidth > 0
      ? (trackWidth - TAB_PADDING * 2 - TAB_GAP * (TAB_ORDER.length - 1)) /
        TAB_ORDER.length
      : 0;
  const tabWidthRef = useRef(tabWidth);
  tabWidthRef.current = tabWidth;

  const translateX = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (tabWidth <= 0) return;
    Animated.timing(translateX, {
      toValue: activeIndex * (tabWidth + TAB_GAP),
      duration: 200,
      useNativeDriver: true,
    }).start();
  }, [activeIndex, tabWidth, translateX]);

  function handleLayout(event: LayoutChangeEvent): void {
    setTrackWidth(event.nativeEvent.layout.width);
  }

  function settle(dx: number): void {
    const width = tabWidthRef.current;
    if (width <= 0) return;
    const start = activeIndexRef.current;
    const target = Math.max(
      0,
      Math.min(
        TAB_ORDER.length - 1,
        Math.round(start + dx / (width + TAB_GAP)),
      ),
    );
    Animated.timing(translateX, {
      toValue: target * (width + TAB_GAP),
      duration: 180,
      useNativeDriver: true,
    }).start();
    const tab = TAB_ORDER[target];
    if (tab && target !== start) onChangeRef.current(tab);
  }

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponderCapture: (_event, gesture) =>
        Math.abs(gesture.dx) > 8 && Math.abs(gesture.dx) > Math.abs(gesture.dy),
      onPanResponderGrant: () => {
        Animated.spring(scale, {
          toValue: 1.05,
          speed: 30,
          bounciness: 0,
          useNativeDriver: true,
        }).start();
      },
      onPanResponderMove: (_event, gesture) => {
        const width = tabWidthRef.current;
        if (width <= 0) return;
        const start = activeIndexRef.current;
        const clamped = Math.max(
          0,
          Math.min(
            TAB_ORDER.length - 1,
            start + gesture.dx / (width + TAB_GAP),
          ),
        );
        translateX.setValue(clamped * (width + TAB_GAP));
      },
      onPanResponderRelease: (_event, gesture) => {
        settle(gesture.dx);
        Animated.spring(scale, {
          toValue: 1,
          speed: 20,
          bounciness: 6,
          useNativeDriver: true,
        }).start();
      },
      onPanResponderTerminate: () => {
        settle(0);
        Animated.spring(scale, {
          toValue: 1,
          speed: 20,
          bounciness: 6,
          useNativeDriver: true,
        }).start();
      },
    }),
  ).current;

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
      <View style={styles.bar} onLayout={handleLayout} {...panResponder.panHandlers}>
        {tabWidth > 0 && (
          <Animated.View
            style={[
              styles.thumb,
              {
                width: Math.max(0, tabWidth - THUMB_INSET * 2),
                transform: [{ translateX }, { scale }],
              },
            ]}
          />
        )}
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
      gap: TAB_GAP,
      padding: TAB_PADDING,
    },
    thumb: {
      position: 'absolute',
      top: THUMB_VERTICAL_INSET,
      bottom: THUMB_VERTICAL_INSET,
      left: TAB_PADDING + THUMB_INSET,
      borderRadius: 999,
      backgroundColor: colors.glass,
      borderWidth: 1,
      borderColor: colors.glassBorder,
      shadowColor: '#000000',
      shadowOpacity: 0.18,
      shadowRadius: 6,
      shadowOffset: { width: 0, height: 2 },
      elevation: 3,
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
