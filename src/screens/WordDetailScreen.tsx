import * as Speech from 'expo-speech';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BackIcon } from '../components/BackIcon';
import { WordCard } from '../components/WordCard';
import type { WordRecord } from '../domain/types';
import type { LearningRepository } from '../storage/types';
import { spacing } from '../theme';
import type { Palette } from '../theme';
import { useTheme } from '../themeContext';

interface WordDetailScreenProps {
  repository: LearningRepository;
  wordId: string;
  onBack: () => void;
}

/** Просмотр карточки: та же карточка, что при изучении, без индикаторов и кнопок. */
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

  function speakSentence(english: string): void {
    void Speech.stop()
      .then(() => {
        Speech.speak(english, { language: 'en-US', rate: 0.9 });
      })
      .catch((error) => {
        console.error('[WordDetailScreen] speech failed', error);
      });
  }

  return (
    <View
      style={[
        styles.container,
        {
          paddingTop: insets.top,
          paddingBottom: Math.max(insets.bottom - spacing.lg, spacing.xs),
        },
      ]}
    >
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

      <View style={styles.segmentsPlaceholder} />

      {word && (
        <WordCard
          word={word}
          partOfSpeechLabel={t(`partOfSpeech.${word.partOfSpeech}`)}
          revealed
          testIDPrefix="detail"
          onSpeak={speakWord}
          onSpeakSentence={speakSentence}
        />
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
    segmentsPlaceholder: {
      height: 6,
      marginBottom: spacing.sm,
    },
  });
}
