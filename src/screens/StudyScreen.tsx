import * as Speech from 'expo-speech';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { BackIcon } from '../components/BackIcon';
import { ProgressSegments } from '../components/ProgressSegments';
import { SpeakerIcon } from '../components/SpeakerIcon';
import {
  applyAnswer,
  difficultWords,
  filledSegments,
  markWordsLearned,
  pickNextWord,
} from '../domain/learning';
import type { Answer, WordRecord } from '../domain/types';
import type { LearningRepository } from '../storage/types';
import { colors, radius, spacing } from '../theme';

interface StudyScreenProps {
  repository: LearningRepository;
  onExit: () => void;
}

export function StudyScreen({ repository, onExit }: StudyScreenProps) {
  const { t } = useTranslation();

  const [words, setWords] = useState<WordRecord[] | null>(null);
  const [difficultIds, setDifficultIds] = useState<string[]>([]);
  const [currentWord, setCurrentWord] = useState<WordRecord | undefined>(undefined);
  const [revealed, setRevealed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [memorizeWords, setMemorizeWords] = useState<WordRecord[] | null>(null);
  const [memorizeIndex, setMemorizeIndex] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function load(): Promise<void> {
      try {
        const [loadedWords, loadedDifficultIds] = await Promise.all([
          repository.getWords(),
          repository.getDifficultWordIds(),
        ]);
        if (cancelled) return;
        setWords(loadedWords);
        setDifficultIds(loadedDifficultIds);
        setCurrentWord(pickNextWord(loadedWords, null));
      } catch (error) {
        console.error('[StudyScreen] load failed', error);
        if (!cancelled) setFailed(true);
      }
    }

    void load();
    return () => {
      cancelled = true;
      void Speech.stop();
    };
  }, [repository]);

  function speakWord(word: WordRecord | undefined): void {
    if (!word) return;
    void Speech.stop()
      .then(() => {
        Speech.speak(word.english, {
          language: 'en-US',
          rate: 0.9,
        });
      })
      .catch((error) => {
        console.error('[StudyScreen] speech failed', error);
      });
  }

  function startMemorize(updatedWords: readonly WordRecord[]): void {
    const list = difficultWords(updatedWords);
    if (list.length === 0) return;
    setMemorizeWords(list);
    setMemorizeIndex(0);
    setRevealed(false);
  }

  function handleContinue(): void {
    if (!memorizeWords) return;
    void Speech.stop();
    const nextIndex = memorizeIndex + 1;
    if (nextIndex >= memorizeWords.length) {
      const learnedIds = memorizeWords.map((word) => word.id);
      void repository.markWordsLearned(learnedIds).catch((error) => {
        console.error('[StudyScreen] mark memorized words failed', error);
      });
      setWords((previous) =>
        previous ? markWordsLearned(previous, learnedIds) : previous,
      );
      setDifficultIds((previous) =>
        previous.filter((id) => !learnedIds.includes(id)),
      );
      setMemorizeWords(null);
      setMemorizeIndex(0);
    } else {
      setMemorizeIndex(nextIndex);
    }
  }

  async function handleAnswer(answer: Answer): Promise<void> {
    if (!currentWord || !words || busy) return;
    setBusy(true);

    const result = applyAnswer({
      words,
      currentWordId: currentWord.id,
      answer,
    });

    try {
      await repository.recordAnswer(currentWord.id, answer);
    } catch (error) {
      console.error('[StudyScreen] persist answer failed', error);
    }

    void Speech.stop();

    setWords(result.words);
    setDifficultIds(result.difficultIds);
    setCurrentWord(result.nextWord);
    setRevealed(false);
    setBusy(false);

    if (result.reachedThreshold) {
      Alert.alert(t('study.enhancedTitle'), t('study.enhancedMessage'), [
        { text: t('study.ok'), onPress: () => startMemorize(result.words) },
      ]);
    }
  }

  if (failed) {
    return (
      <View style={styles.centered}>
        <Text style={styles.doneText}>{t('error.load')}</Text>
        <Pressable onPress={onExit} style={styles.secondaryButton}>
          <Text style={styles.secondaryButtonText}>{t('study.backHome')}</Text>
        </Pressable>
      </View>
    );
  }

  if (words === null) {
    return (
      <View style={styles.centered}>
        <Text style={styles.mutedText}>{t('loading')}</Text>
      </View>
    );
  }

  const memorizeWord = memorizeWords?.[memorizeIndex];
  const isMemorize = memorizeWord !== undefined;
  const displayedWord = memorizeWord ?? currentWord;

  if (!displayedWord) {
    return (
      <View style={styles.centered}>
        <Text style={styles.doneText}>{t('study.allDone')}</Text>
        <Pressable
          testID="back-home-button"
          onPress={onExit}
          style={styles.secondaryButton}
        >
          <Text style={styles.secondaryButtonText}>{t('study.backHome')}</Text>
        </Pressable>
      </View>
    );
  }

  const partOfSpeech = t(`partOfSpeech.${displayedWord.partOfSpeech}`);
  const cardRevealed = isMemorize || revealed;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Pressable
          testID="back-button"
          accessibilityRole="button"
          accessibilityLabel={t('study.back')}
          hitSlop={12}
          onPress={onExit}
          style={({ pressed }) => [styles.headerBack, pressed && styles.headerBackPressed]}
        >
          <BackIcon size={26} color={colors.pink} />
        </Pressable>
        <Text style={styles.headerTitle} testID="study-header">
          {isMemorize ? t('study.memorizeTitle') : t('study.newCard')}
        </Text>
      </View>

      <View style={styles.segments}>
        <ProgressSegments filled={filledSegments(difficultIds.length)} />
      </View>

      <View style={styles.card}>
        {!cardRevealed ? (
          <View style={styles.faceCenter}>
            <Text style={styles.russianWord} testID="card-russian">
              {displayedWord.russian}
            </Text>
            <Text style={styles.partOfSpeech}>{partOfSpeech}</Text>
          </View>
        ) : (
          <View style={styles.revealedBody}>
            <View style={styles.spacerLarge} />

            <View style={styles.revealedTop}>
              <Text style={styles.englishWord} testID="card-english">
                {displayedWord.english}
              </Text>
              <Text style={styles.transcription} testID="card-transcription">
                {displayedWord.transcription}
              </Text>
            </View>

            <View style={styles.spacerSmall} />

            <Pressable
              testID="audio-button"
              accessibilityRole="button"
              accessibilityLabel={t('study.audio')}
              onPress={() => speakWord(displayedWord)}
              style={({ pressed }) => [
                styles.audioButton,
                pressed && styles.audioButtonPressed,
              ]}
            >
              <SpeakerIcon size={60} color={colors.white} />
            </Pressable>

            <View style={styles.spacerSmall} />

            <View style={styles.revealedBottom}>
              <Text style={styles.russianWord}>{displayedWord.russian}</Text>
              <Text style={styles.partOfSpeech}>{partOfSpeech}</Text>
            </View>

            <View style={styles.spacerLarge} />
          </View>
        )}

        <View style={styles.actions}>
          {isMemorize ? (
            <Pressable
              testID="continue-button"
              accessibilityRole="button"
              onPress={handleContinue}
              style={({ pressed }) => [
                styles.grayButton,
                pressed && styles.grayButtonPressed,
              ]}
            >
              <Text style={styles.grayButtonText}>{t('study.continue')}</Text>
            </Pressable>
          ) : !revealed ? (
            <Pressable
              testID="show-button"
              accessibilityRole="button"
              onPress={() => setRevealed(true)}
              style={({ pressed }) => [
                styles.grayButton,
                pressed && styles.grayButtonPressed,
              ]}
            >
              <Text style={styles.grayButtonText}>{t('study.show')}</Text>
            </Pressable>
          ) : (
            <View style={styles.actionsRow}>
              <Pressable
                testID="remember-button"
                accessibilityRole="button"
                disabled={busy}
                onPress={() => void handleAnswer('remember')}
                style={({ pressed }) => [
                  styles.answerButton,
                  (pressed || busy) && styles.grayButtonPressed,
                ]}
              >
                <Text style={styles.grayButtonText} numberOfLines={1}>
                  {t('study.remember')}
                </Text>
              </Pressable>
              <Pressable
                testID="forget-button"
                accessibilityRole="button"
                disabled={busy}
                onPress={() => void handleAnswer('forget')}
                style={({ pressed }) => [
                  styles.answerButton,
                  (pressed || busy) && styles.grayButtonPressed,
                ]}
              >
                <Text style={styles.grayButtonText} numberOfLines={1}>
                  {t('study.forget')}
                </Text>
              </Pressable>
            </View>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingTop: 0,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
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
  segments: {
    marginBottom: spacing.sm,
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
  russianWord: {
    fontSize: 42,
    fontWeight: '400',
    color: colors.text,
    textAlign: 'center',
  },
  englishWord: {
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
  actionsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  grayButton: {
    width: '100%',
    height: 56,
    borderRadius: radius.button,
    backgroundColor: colors.button,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
  answerButton: {
    flex: 1,
    flexBasis: 0,
    minWidth: 0,
    height: 56,
    borderRadius: radius.button,
    backgroundColor: colors.button,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xs,
  },
  grayButtonPressed: {
    backgroundColor: colors.buttonPressed,
  },
  grayButtonText: {
    fontSize: 17,
    fontWeight: '500',
    color: colors.buttonText,
    textAlign: 'center',
  },
  mutedText: {
    fontSize: 16,
    color: colors.textMuted,
  },
  doneText: {
    fontSize: 22,
    fontWeight: '600',
    color: colors.text,
    textAlign: 'center',
    marginBottom: spacing.lg,
  },
  secondaryButton: {
    marginTop: spacing.lg,
    paddingVertical: 14,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.button,
    backgroundColor: colors.pink,
  },
  secondaryButtonText: {
    color: colors.white,
    fontSize: 17,
    fontWeight: '600',
  },
});
