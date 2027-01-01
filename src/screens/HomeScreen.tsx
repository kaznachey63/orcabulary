import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { radius, spacing } from '../theme';
import type { Palette } from '../theme';
import { useTheme } from '../themeContext';

interface HomeScreenProps {
  onStart: () => void;
}

export function HomeScreen({ onStart }: HomeScreenProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  return (
    <View style={styles.container}>
      <Pressable
        testID="start-learning-button"
        accessibilityRole="button"
        onPress={onStart}
        style={({ pressed }) => [styles.startButton, pressed && styles.startButtonPressed]}
      >
        <Text style={styles.startButtonText}>{t('home.start')}</Text>
      </Pressable>
    </View>
  );
}

function makeStyles(colors: Palette) {
  return StyleSheet.create({
    container: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'flex-end',
      paddingHorizontal: spacing.lg,
    },
    startButton: {
      position: 'absolute',
      bottom: '8%',
      width: '100%',
      maxWidth: 360,
      paddingVertical: 18,
      paddingHorizontal: spacing.xl,
      borderRadius: radius.button,
      backgroundColor: colors.pink,
      alignItems: 'center',
      justifyContent: 'center',
    },
    startButtonPressed: {
      backgroundColor: colors.pinkPressed,
    },
    startButtonText: {
      color: colors.white,
      fontSize: 20,
      fontWeight: '600',
    },
  });
}
