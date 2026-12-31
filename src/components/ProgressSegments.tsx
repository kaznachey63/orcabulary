import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { MAX_DIFFICULT_SLOTS } from '../domain/types';
import { radius, spacing } from '../theme';
import type { Palette } from '../theme';
import { useTheme } from '../themeContext';

interface ProgressSegmentsProps {
  filled: number;
  total?: number;
}

export function ProgressSegments({ filled, total = MAX_DIFFICULT_SLOTS }: ProgressSegmentsProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  return (
    <View style={styles.row} testID="progress-segments">
      {Array.from({ length: total }, (_, index) => (
        <View
          key={index}
          testID={`progress-segment-${index}`}
          style={[styles.segment, index < filled && styles.segmentFilled]}
        />
      ))}
    </View>
  );
}

function makeStyles(colors: Palette) {
  return StyleSheet.create({
    row: {
      flexDirection: 'row',
      gap: spacing.sm,
      paddingHorizontal: spacing.sm,
    },
    segment: {
      flex: 1,
      height: 6,
      borderRadius: radius.segment,
      backgroundColor: colors.segment,
    },
    segmentFilled: {
      backgroundColor: colors.pink,
    },
  });
}
