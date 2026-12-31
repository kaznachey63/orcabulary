import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { LayoutChangeEvent } from 'react-native';

import { radius, spacing } from '../theme';
import type { Palette } from '../theme';
import { useTheme } from '../themeContext';

export interface SegmentOption<T extends string | number> {
  value: T;
  label: string;
}

interface SegmentedControlProps<T extends string | number> {
  options: readonly SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  testIDPrefix: string;
}

const PADDING = 4;

export function SegmentedControl<T extends string | number>({
  options,
  value,
  onChange,
  testIDPrefix,
}: SegmentedControlProps<T>) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [trackWidth, setTrackWidth] = useState(0);
  const selectedIndex = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  );
  const selectedIndexRef = useRef(selectedIndex);
  selectedIndexRef.current = selectedIndex;

  const segmentWidth = trackWidth > 0 ? (trackWidth - PADDING * 2) / options.length : 0;
  const translateX = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(1)).current;

  const segWidthRef = useRef(segmentWidth);
  segWidthRef.current = segmentWidth;
  const optionsRef = useRef(options);
  optionsRef.current = options;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  // Анимируем ползунок к выбранному значению (в т.ч. после тапа).
  useEffect(() => {
    if (segmentWidth <= 0) return;
    Animated.timing(translateX, {
      toValue: selectedIndex * segmentWidth,
      duration: 180,
      useNativeDriver: true,
    }).start();
  }, [selectedIndex, segmentWidth, translateX]);

  function handleLayout(event: LayoutChangeEvent): void {
    setTrackWidth(event.nativeEvent.layout.width);
  }

  function settle(dx: number): void {
    const width = segWidthRef.current;
    if (width <= 0) return;
    const opts = optionsRef.current;
    const start = selectedIndexRef.current;
    const target = Math.max(
      0,
      Math.min(opts.length - 1, Math.round(start + dx / width)),
    );
    Animated.timing(translateX, {
      toValue: target * width,
      duration: 160,
      useNativeDriver: true,
    }).start();
    const option = opts[target];
    if (option && target !== start) onChangeRef.current(option.value);
  }

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponderCapture: (_event, gesture) =>
        Math.abs(gesture.dx) > 8 && Math.abs(gesture.dx) > Math.abs(gesture.dy),
      onPanResponderGrant: () => {
        Animated.spring(scale, {
          toValue: 1.06,
          speed: 30,
          bounciness: 0,
          useNativeDriver: true,
        }).start();
      },
      onPanResponderMove: (_event, gesture) => {
        const width = segWidthRef.current;
        if (width <= 0) return;
        const opts = optionsRef.current;
        const start = selectedIndexRef.current;
        const clamped = Math.max(
          0,
          Math.min(opts.length - 1, start + gesture.dx / width),
        );
        translateX.setValue(clamped * width);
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

  return (
    <View style={styles.track} onLayout={handleLayout} {...panResponder.panHandlers}>
      {segmentWidth > 0 && (
        <Animated.View
          style={[
            styles.thumb,
            {
              width: segmentWidth,
              transform: [{ translateX }, { scale }],
            },
          ]}
        />
      )}
      {options.map((option) => {
        const active = option.value === value;
        return (
          <Pressable
            key={String(option.value)}
            testID={`${testIDPrefix}-${option.value}`}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(option.value)}
            style={styles.segment}
          >
            <Text style={[styles.label, active && styles.labelActive]}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function makeStyles(colors: Palette) {
  return StyleSheet.create({
    track: {
      flexDirection: 'row',
      padding: PADDING,
      borderRadius: radius.button,
      backgroundColor: colors.button,
    },
    thumb: {
      position: 'absolute',
      top: PADDING,
      bottom: PADDING,
      left: PADDING,
      borderRadius: radius.button - 2,
      backgroundColor: colors.glass,
      borderWidth: 1,
      borderColor: colors.glassBorder,
      shadowColor: '#000000',
      shadowOpacity: 0.18,
      shadowRadius: 6,
      shadowOffset: { width: 0, height: 2 },
      elevation: 3,
    },
    segment: {
      flex: 1,
      minHeight: 40,
      paddingHorizontal: spacing.sm,
      alignItems: 'center',
      justifyContent: 'center',
    },
    label: {
      fontSize: 16,
      fontWeight: '500',
      color: colors.buttonText,
      textAlign: 'center',
    },
    labelActive: {
      color: colors.text,
      fontWeight: '600',
    },
  });
}
