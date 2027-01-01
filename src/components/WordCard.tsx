import type { ReactNode } from 'react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { WordRecord } from '../domain/types';
import { radius, spacing } from '../theme';
import type { Palette } from '../theme';
import { useTheme } from '../themeContext';
import { SpeakerIcon } from './SpeakerIcon';

interface WordCardProps {
  word: WordRecord;
  partOfSpeechLabel: string;
  revealed: boolean;
  /** Префикс testID: `card` для изучения, `detail` для просмотра. */
  testIDPrefix: 'card' | 'detail';
  onSpeak: (word: WordRecord) => void;
  /** Кнопки внизу карточки. Если не передать — место под них сохраняется пустым. */
  actions?: ReactNode;
}

/**
 * Единая карточка слова: одинаковая вёрстка для изучения и просмотра.
 * Отличаются только заголовок, индикаторы (скрыты) и кнопки (место сохраняется).
 */
export function WordCard({
  word,
  partOfSpeechLabel,
  revealed,
  testIDPrefix,
  onSpeak,
  actions,
}: WordCardProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const testID = (name: string): string => `${testIDPrefix}-${name}`;

  return (
    <View style={styles.card}>
      {!revealed ? (
        <View style={styles.faceCenter}>
          <Text style={styles.russianWord} testID={testID('russian')}>
            {word.russian}
          </Text>
          <Text style={styles.partOfSpeech}>{partOfSpeechLabel}</Text>
        </View>
      ) : (
        <View style={styles.revealedBody}>
          <View style={styles.spacerLarge} />

          <View style={styles.revealedTop}>
            <Text style={styles.englishWord} testID={testID('english')}>
              {word.english}
            </Text>
            <Text style={styles.transcription} testID={testID('transcription')}>
              {word.transcription}
            </Text>
          </View>

          <View style={styles.spacerSmall} />

          <Pressable
            testID={testID('audio-button')}
            accessibilityRole="button"
            accessibilityLabel={t('study.audio')}
            onPress={() => onSpeak(word)}
            style={({ pressed }) => [
              styles.audioButton,
              pressed && styles.audioButtonPressed,
            ]}
          >
            <SpeakerIcon size={60} color={colors.white} />
          </Pressable>

          <View style={styles.spacerSmall} />

          <View style={styles.revealedBottom}>
            <Text style={styles.russianWord}>{word.russian}</Text>
            <Text style={styles.partOfSpeech}>{partOfSpeechLabel}</Text>
          </View>

          <View style={styles.spacerLarge} />
        </View>
      )}

      {actions !== undefined ? (
        <View style={styles.actions}>{actions}</View>
      ) : (
        <View style={styles.actionsPlaceholder} />
      )}
    </View>
  );
}

function makeStyles(colors: Palette) {
  return StyleSheet.create({
    card: {
      flex: 1,
      marginHorizontal: spacing.sm,
      marginBottom: spacing.sm,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.lg,
      borderRadius: radius.card,
      backgroundColor: colors.card,
    },
    faceCenter: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    revealedBody: {
      flex: 1,
      alignItems: 'center',
    },
    revealedTop: {
      alignItems: 'center',
    },
    revealedBottom: {
      alignItems: 'center',
    },
    spacerLarge: {
      flex: 2,
    },
    spacerSmall: {
      flex: 1,
    },
    englishWord: {
      fontSize: 42,
      fontWeight: '400',
      color: colors.text,
      textAlign: 'center',
    },
    russianWord: {
      fontSize: 42,
      fontWeight: '400',
      color: colors.text,
      textAlign: 'center',
    },
    transcription: {
      marginTop: spacing.xs,
      fontSize: 22,
      fontWeight: '400',
      color: colors.textMuted,
      textAlign: 'center',
    },
    partOfSpeech: {
      marginTop: spacing.xs,
      fontSize: 20,
      fontWeight: '400',
      color: colors.textMuted,
      textAlign: 'center',
    },
    audioButton: {
      width: 92,
      height: 92,
      borderRadius: radius.circle,
      backgroundColor: colors.pink,
      alignItems: 'center',
      justifyContent: 'center',
    },
    audioButtonPressed: {
      backgroundColor: colors.pinkPressed,
    },
    actions: {
      marginTop: 'auto',
    },
    actionsPlaceholder: {
      marginTop: 'auto',
      height: 56,
    },
  });
}
