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
    <View style={[styles.flex, { paddingTop: insets.top }]}>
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
          style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
        >
          <BackIcon size={26} color={colors.pink} />
        </Pressable>
        <Text style={styles.headerTitle}>{t('vocabulary.wordTitle')}</Text>
      </View>

      {word && (
        <View style={styles.detailCard}>
          <View style={styles.detailTop}>
            <Text style={styles.detailEnglish} testID="detail-english">
              {word.english}
            </Text>
            <Text style={styles.detailTranscription} testID="detail-transcription">
              {word.transcription}
            </Text>
          </View>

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

          <View style={styles.detailBottom}>
            <Text style={styles.detailRussian}>{word.russian}</Text>
            <Text style={styles.detailPartOfSpeech}>
              {t(`partOfSpeech.${word.partOfSpeech}`)}
            </Text>
          </View>
        </View>
      )}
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
    detailCard: {
      marginHorizontal: spacing.md,
      marginBottom: spacing.md,
      borderRadius: radius.card,
      backgroundColor: colors.card,
      flex: 1,
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: spacing.xl,
      paddingHorizontal: spacing.md,
    },
    detailTop: {
      alignItems: 'center',
    },
    detailEnglish: {
      fontSize: 42,
      fontWeight: '400',
      color: colors.text,
      textAlign: 'center',
    },
    detailTranscription: {
      marginTop: spacing.xs,
      fontSize: 22,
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
    detailBottom: {
      alignItems: 'center',
    },
    detailRussian: {
      fontSize: 42,
      fontWeight: '400',
      color: colors.text,
      textAlign: 'center',
    },
    detailPartOfSpeech: {
      marginTop: spacing.xs,
      fontSize: 20,
      color: colors.textMuted,
    },
  });
}
