import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radius, spacing } from '../theme';

interface HomeScreenProps {
  onStart: () => void;
}

export function HomeScreen({ onStart }: HomeScreenProps) {
  const { t } = useTranslation();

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

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  startButton: {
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
