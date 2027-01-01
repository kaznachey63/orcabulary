import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Palette } from '../theme';
import { useTheme } from '../themeContext';

/**
 * Овальный «Dynamic Island» по центру в зоне чёлки с названием приложения —
 * чтобы на скриншотах было видно, какое приложение открыто.
 */
export function DynamicIsland() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const top = insets.top > 20 ? Math.max(insets.top - 42, 4) : 8;

  return (
    <View pointerEvents="none" style={[styles.wrapper, { top }]}>
      <View style={styles.island}>
        <Text style={styles.label} numberOfLines={1}>
          {t('app.name')}
        </Text>
      </View>
    </View>
  );
}

function makeStyles(_colors: Palette) {
  return StyleSheet.create({
    wrapper: {
      position: 'absolute',
      left: 0,
      right: 0,
      alignItems: 'center',
      zIndex: 1000,
      elevation: 1000,
    },
    island: {
      minWidth: 128,
      height: 32,
      paddingHorizontal: 16,
      borderRadius: 16,
      backgroundColor: '#000000',
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: 'rgba(255, 255, 255, 0.12)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    label: {
      color: '#FFFFFF',
      fontSize: 13,
      fontWeight: '600',
      letterSpacing: 0.2,
    },
  });
}
