import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BackIcon } from '../components/BackIcon';
import { radius, spacing } from '../theme';
import type { Palette } from '../theme';
import { useTheme } from '../themeContext';

interface AboutScreenProps {
  onBack: () => void;
}

export function AboutScreen({ onBack }: AboutScreenProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.flex, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable
          testID="about-back-button"
          accessibilityRole="button"
          accessibilityLabel={t('study.back')}
          hitSlop={12}
          onPress={onBack}
          style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
        >
          <BackIcon size={26} color={colors.pink} />
        </Pressable>
        <Text style={styles.headerTitle}>{t('settings.about')}</Text>
      </View>

      <View style={styles.aboutCard}>
        <View style={styles.logoCircle}>
          <Text style={styles.logoText}>orc</Text>
        </View>
        <View style={styles.aboutInfo}>
          <Text style={styles.appName}>{t('app.name')}</Text>
          <Text style={styles.appVersion}>
            {t('settings.aboutVersion', { year: 2026, version: '1.0.0' })}
          </Text>
        </View>
      </View>

      <View style={styles.group}>
        <Pressable
          testID="privacy-policy-button"
          accessibilityRole="button"
          onPress={() => Alert.alert(t('settings.privacyPolicy'), t('settings.stub'))}
          style={({ pressed }) => [styles.rowButton, styles.rowDivider, pressed && styles.pressed]}
        >
          <Text style={styles.rowLabel}>{t('settings.privacyPolicy')}</Text>
        </Pressable>
        <Pressable
          testID="terms-button"
          accessibilityRole="button"
          onPress={() => Alert.alert(t('settings.termsOfUse'), t('settings.stub'))}
          style={({ pressed }) => [styles.rowButton, pressed && styles.pressed]}
        >
          <Text style={styles.rowLabel}>{t('settings.termsOfUse')}</Text>
        </Pressable>
      </View>
    </View>
  );
}

function makeStyles(colors: Palette) {
  return StyleSheet.create({
    flex: {
      flex: 1,
      backgroundColor: colors.background,
    },
    header: {
      height: 44,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: spacing.sm,
    },
    backButton: {
      position: 'absolute',
      left: spacing.sm,
      width: 44,
      height: 44,
      alignItems: 'center',
      justifyContent: 'center',
    },
    pressed: {
      opacity: 0.6,
    },
    headerTitle: {
      fontSize: 18,
      fontWeight: '600',
      color: colors.text,
      textAlign: 'center',
    },
    aboutCard: {
      marginHorizontal: spacing.md,
      marginBottom: spacing.md,
      flexDirection: 'row',
      alignItems: 'center',
      borderRadius: radius.card,
      backgroundColor: colors.card,
      padding: spacing.md,
      gap: spacing.md,
    },
    logoCircle: {
      width: 64,
      height: 64,
      borderRadius: 32,
      backgroundColor: colors.background,
      alignItems: 'center',
      justifyContent: 'center',
    },
    logoText: {
      fontSize: 18,
      fontWeight: '700',
      color: colors.pink,
    },
    aboutInfo: {
      flex: 1,
    },
    appName: {
      fontSize: 22,
      fontWeight: '600',
      color: colors.text,
    },
    appVersion: {
      marginTop: 2,
      fontSize: 15,
      color: colors.textMuted,
    },
    group: {
      marginHorizontal: spacing.md,
      borderRadius: radius.card,
      backgroundColor: colors.card,
      paddingHorizontal: spacing.md,
      overflow: 'hidden',
    },
    rowButton: {
      paddingVertical: 14,
    },
    rowDivider: {
      borderBottomWidth: 1,
      borderBottomColor: colors.background,
    },
    rowLabel: {
      fontSize: 17,
      color: colors.text,
    },
  });
}
