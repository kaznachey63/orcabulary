import NativeSegmentedControl from '@react-native-segmented-control/segmented-control';
import type {
  NativeSegmentedControlIOSChangeEvent,
  SegmentedControlProps,
} from '@react-native-segmented-control/segmented-control';
import type { ComponentType } from 'react';
import { StyleSheet, View } from 'react-native';
import type { NativeSyntheticEvent } from 'react-native';

import { useTheme } from '../themeContext';

/** Согласовано с системным ползунком UISegmentedControl (прямоугольный, чуть скруглённые углы). */
const TRACK_RADIUS = 8;

const SystemSegmentedControl = NativeSegmentedControl as unknown as ComponentType<SegmentedControlProps>;

export interface SegmentOption<T extends string | number> {
  value: T;
  label: string;
}

interface SegmentedControlPropsValue<T extends string | number> {
  options: readonly SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  testIDPrefix: string;
}

/**
 * Системный UISegmentedControl (нативный контрол iOS) в стиле классического
 * iOS-сегмента: серый трек, светлый ползунок, поддержка тапа и перетаскивания.
 */
export function SegmentedControl<T extends string | number>({
  options,
  value,
  onChange,
  testIDPrefix,
}: SegmentedControlPropsValue<T>) {
  const { colors, isDark } = useTheme();

  const selectedIndex = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  );

  const nativeProps: Partial<SegmentedControlProps> = {
    appearance: isDark ? 'dark' : 'light',
    tintColor: colors.glass,
  };

  return (
    <View
      style={[
        styles.wrapper,
        { backgroundColor: colors.button, borderRadius: TRACK_RADIUS },
      ]}
    >
      <SystemSegmentedControl
        {...nativeProps}
        testID={testIDPrefix}
        values={options.map((option) => option.label)}
        selectedIndex={selectedIndex}
        fontStyle={{ color: colors.textMuted, fontSize: 15, fontWeight: '500' }}
        activeFontStyle={{ color: colors.text, fontSize: 15, fontWeight: '600' }}
        onChange={(event: NativeSyntheticEvent<NativeSegmentedControlIOSChangeEvent>) => {
          const index = event.nativeEvent.selectedSegmentIndex;
          const option = options[index];
          if (option) onChange(option.value);
        }}
        style={styles.control}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    overflow: 'hidden',
  },
  control: {
    height: 40,
    borderRadius: TRACK_RADIUS,
  },
});
