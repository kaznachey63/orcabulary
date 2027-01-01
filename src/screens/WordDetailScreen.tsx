import * as Speech from 'expo-speech';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BackIcon } from '../components/BackIcon';
import { SpeakerIcon } from '../components/SpeakerIcon';
import type { WordRecord } from '../domain/types';
import type { LearningRepository } from '../storage/types';
import { radius, spacing } from '../theme';
import type { Palette } from '../theme';
import { useTheme } from '../themeContext';

interface WordDetailScreenProps {
  repository: LearningRepository;
  wordId: string;
  onBack: () => void;
}

/** Просмотр карточки слова — точная копия экрана из итогов усиленной репетиции. */
export function WordDetailScreen({
  repository,
  wordId,
  onBack,
}: WordDetailScreenProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const insets = useSafeAreaInsets();
  const [word, setWord] = useState<WordRecord | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load(): Promise<void> {
      try {
        const all = await repository.getWords();
        if (cancelled) return;
        setWord(all.find((item) => item.id === wordId) ?? null);
      } catch (error) {
        console.error('[WordDetailScreen] load word failed', error);
      }
    }
    void load();
    return () => {
      cancelled = true;
      void Speech.stop();
    };
  }, [repository, wordId]);

  function speakWord(target: WordRecord): void {
    void Speech.stop()
      .then(() => {
        Speech.speak(target.english, { language: 'en-US', rate: 0.9 });
      })
      .catch((error) => {
        console.error('[WordDetailScreen] speech failed', error);
      });
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable
          testID="word-detail-back-button"
          accessibilityRole="button"
          accessibilityLabel={t('study.back')}
          hitSlop={12}
          onPress={() => {
            void Speech.stop();
            onBack();
          }}
          style={({ pressed }) => [styles.headerBack, pressed && styles.headerBackPressed]}
        >
          <BackIcon size={26} color={colors.pink} />
        </Pressable>
        <Text style={styles.headerTitle}>{t('study.cardView')}</Text>
      </View>

      {word && (
        <View style={styles.card}>
          <View style={styles.revealedBody}>
            <View style={styles.spacerLarge} />

            <View style={styles.revealedTop}>
              <Text style={styles.englishWord} testID="detail-english">
                {word.english}
              </Text>
              <Text style={styles.transcription} testID="detail-transcription">
                {word.transcription}
              </Text>
            </View>

            <View style={styles.spacerSmall} />

            <Pressable
              testID="detail-audio-button"
              accessibilityRole="button"
              accessibilityLabel={t('study.audio')}
              onPress={() => speakWord(word)}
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
              <Text style={styles.partOfSpeech}>
                {t(`partOfSpeech.${word.partOfSpeech}`)}
              </Text>
            </View>

            <View style={styles.spacerLarge} />
          </View>
        </View>
      )}
    </View>
  );
}

function makeStyles(colors: Palette) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    header: {
      alignItems: 'center',
      justifyContent: 'center',
      height: 34,
      marginBottom: spacing.sm,
    },
    headerBack: {
      position: 'absolute',
      top: -5,
      left: spacing.sm,
      width: 44,
      height: 44,
      alignItems: 'center',
      justifyContent: 'center',
    },
    headerBackPressed: {
      opacity: 0.5,
    },
    headerTitle: {
      fontSize: 18,
      fontWeight: '600',
      color: colors.text,
      textAlign: 'center',
    },
    card: {
      flex: 1,
      marginHorizontal: spacing.sm,
      marginBottom: spacing.sm,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.lg,
      borderRadius: radius.card,
      backgroundColor: colors.card,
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
  });
}
