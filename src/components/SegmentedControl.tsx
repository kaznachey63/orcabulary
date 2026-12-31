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
const DRAG_THRESHOLD = 6;

export function SegmentedControl<T extends string | number>({
  options,
  value,
  onChange,
  testIDPrefix,
}: SegmentedControlProps<T>) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [trackWidth, setTrackWidth] = useState(0);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const viewRef = useRef<any>(null);
  const originXRef = useRef(0);
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  const selectedIndex = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  );
  const selectedIndexRef = useRef(selectedIndex);
  selectedIndexRef.current = selectedIndex;

  const segmentWidth =
    trackWidth > 0 ? (trackWidth - PADDING * 2) / options.length : 0;
  const segWidthRef = useRef(segmentWidth);
  segWidthRef.current = segmentWidth;
  const optionsRef = useRef(options);
  optionsRef.current = options;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const translateX = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(1)).current;
  const currentXRef = useRef(0);
  const draggingRef = useRef(false);

  // Анимируем ползунок к выбранному значению (в т.ч. после тапа).
  useEffect(() => {
    if (segmentWidth <= 0 || draggingRef.current) return;
    Animated.timing(translateX, {
      toValue: selectedIndex * segmentWidth,
      duration: 180,
      useNativeDriver: true,
    }).start();
  }, [selectedIndex, segmentWidth, translateX]);

  function handleLayout(event: LayoutChangeEvent): void {
    setTrackWidth(event.nativeEvent.layout.width);
    viewRef.current?.measureInWindow?.((x: number) => {
      originXRef.current = x;
    });
  }

  function indexFromPageX(pageX: number): number {
    const width = segWidthRef.current;
    const count = optionsRef.current.length;
    if (width <= 0) return selectedIndexRef.current;
    const raw = (pageX - originXRef.current - PADDING) / width;
    return Math.max(0, Math.min(count - 1, Math.floor(raw)));
  }

  function settle(finalPageX: number): void {
    const width = segWidthRef.current;
    if (width <= 0) return;
    const opts = optionsRef.current;
    const count = opts.length;
    const raw = (finalPageX - originXRef.current - PADDING) / width;
    const clamped = Math.max(0, Math.min(count - 1, Math.round(raw)));
    Animated.timing(translateX, {
      toValue: clamped * width,
      duration: 160,
      useNativeDriver: true,
    }).start();
    const option = opts[clamped];
    if (option && option.value !== opts[selectedIndexRef.current]?.value) {
      onChangeRef.current(option.value);
    }
  }

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponderCapture: (_event, gesture) =>
        Math.abs(gesture.dx) > DRAG_THRESHOLD &&
        Math.abs(gesture.dx) > Math.abs(gesture.dy),
      onPanResponderGrant: (_event, gesture) => {
        const width = segWidthRef.current;
        if (width <= 0) return;
        draggingRef.current = true;
        const startIndex = indexFromPageX(gesture.x0);
        setDragIndex(startIndex);
        const startX = startIndex * width;
        currentXRef.current = startX;
        translateX.setValue(startX);
        Animated.spring(scale, {
          toValue: 1.06,
          speed: 30,
          bounciness: 0,
          useNativeDriver: true,
        }).start();
      },
      onPanResponderMove: (event) => {
        const width = segWidthRef.current;
        if (width <= 0 || !draggingRef.current) return;
        const count = optionsRef.current.length;
        const rawX = event.nativeEvent.pageX - originXRef.current - PADDING - width / 2;
        const clamped = Math.max(0, Math.min((count - 1) * width, rawX));
        currentXRef.current = clamped;
        translateX.setValue(clamped);
      },
      onPanResponderRelease: (event) => {
        draggingRef.current = false;
        setDragIndex(null);
        settle(event.nativeEvent.pageX);
        Animated.spring(scale, {
          toValue: 1,
          speed: 20,
          bounciness: 6,
          useNativeDriver: true,
        }).start();
      },
      onPanResponderTerminate: (event) => {
        draggingRef.current = false;
        setDragIndex(null);
        settle(event.nativeEvent.pageX);
        Animated.spring(scale, {
          toValue: 1,
          speed: 20,
          bounciness: 6,
          useNativeDriver: true,
        }).start();
      },
    }),
  ).current;

  const activeIndex = dragIndex ?? selectedIndex;

  return (
    <View
      ref={viewRef}
      style={styles.track}
      onLayout={handleLayout}
      {...panResponder.panHandlers}
    >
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
            <Text
              style={[
                styles.label,
                active && option.value === options[activeIndex]?.value && styles.labelActive,
              ]}
            >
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
