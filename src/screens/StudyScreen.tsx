import * as Haptics from 'expo-haptics';
import * as Speech from 'expo-speech';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Keyboard, Pressable, StyleSheet, Text, View } from 'react-native';

import { BackIcon } from '../components/BackIcon';
import { ComposeStage } from '../components/ComposeStage';
import { ProgressSegments } from '../components/ProgressSegments';
import { SpeakerIcon } from '../components/SpeakerIcon';
import { TypeStage } from '../components/TypeStage';
import {
  completeComposeTask,
  createComposeState,
  currentComposeTask,
} from '../domain/compose';
import type { ComposeState } from '../domain/compose';
import {
  applyAnswer,
  difficultWords,
  filledSegments,
  markWordsLearned,
  pickNextWord,
} from '../domain/learning';
import { buildTranslationOptions, shuffle } from '../domain/quiz';
import { applyReviewAnswer, dueReviewWords } from '../domain/srs';
import { localDateKey } from '../domain/stats';
import type {
  Answer,
  RepetitionStage,
  WordRecord,
} from '../domain/types';
import type { LearningRepository } from '../storage/types';
import { radius, spacing } from '../theme';
import type { Palette } from '../theme';
import { useTheme } from '../themeContext';

interface StudyScreenProps {
  repository: LearningRepository;
  /** Сколько карточек в группе усиленной репетиции. */
  repetitionSize: number;
  /** Дневная норма карточек. */
  dailyGoal: number;
  onExit: () => void;
}

interface RepetitionState {
  memorizeOrder: WordRecord[];
  quizOrder: WordRecord[];
  compose: ComposeState | null;
  type: ComposeState | null;
  stage: RepetitionStage;
  index: number;
  options: WordRecord[];
  wrongIds: string[];
  correctId: string | null;
}

/** Собирает состояние репетиции с начала указанного этапа. */
function buildRepetitionAtStage(
  stage: RepetitionStage,
  group: readonly WordRecord[],
  allWords: readonly WordRecord[],
): RepetitionState {
  const quizOrder = [...group];
  const first = quizOrder[0];
  return {
    memorizeOrder: shuffle(group),
    quizOrder,
    compose: stage === 'compose' ? createComposeState(quizOrder) : null,
    type: stage === 'type' ? createComposeState(quizOrder) : null,
    stage,
    index: 0,
    options:
      stage === 'quiz' && first
        ? buildTranslationOptions(first, allWords.length > 0 ? allWords : quizOrder)
        : [],
    wrongIds: [],
    correctId: null,
  };
}

export function StudyScreen({
  repository,
  repetitionSize,
  dailyGoal,
  onExit,
}: StudyScreenProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const [words, setWords] = useState<WordRecord[] | null>(null);
  const [difficultIds, setDifficultIds] = useState<string[]>([]);
  const [currentWord, setCurrentWord] = useState<WordRecord | undefined>(undefined);
  const [revealed, setRevealed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [repetition, setRepetition] = useState<RepetitionState | null>(null);
  const [summary, setSummary] = useState<WordRecord[] | null>(null);
  const [detailWord, setDetailWord] = useState<WordRecord | null>(null);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wrongTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load(): Promise<void> {
      try {
        const [loadedWords, loadedDifficultIds, session] = await Promise.all([
          repository.getWords(),
          repository.getDifficultWordIds(),
          repository.getRepetitionSession(),
        ]);
        if (cancelled) return;
        setWords(loadedWords);
        setDifficultIds(loadedDifficultIds);
        setCurrentWord(pickNextWord(loadedWords, null));

        if (session) {
          const byId = new Map(loadedWords.map((word) => [word.id, word]));
          const group = session.wordIds
            .map((id) => byId.get(id))
            .filter(
              (word): word is WordRecord =>
                word !== undefined && word.status === 'difficult',
            );
          if (group.length > 0) {
            setRepetition(
              buildRepetitionAtStage(session.stage, group, loadedWords),
            );
          } else {
            void repository.clearRepetitionSession().catch((error) => {
              console.error('[StudyScreen] clear stale session failed', error);
            });
          }
        } else if (loadedDifficultIds.length >= repetitionSize) {
          // Сессия не сохранилась (например, приложение закрыли сразу после 5-го «Не помню»),
          // но группа уже набрана — сразу встречаем усиленную репетицию.
          const list = difficultWords(loadedWords);
          if (list.length > 0) {
            const state = buildRepetitionAtStage(
              'memorize',
              shuffle(list),
              loadedWords,
            );
            void repository
              .saveRepetitionSession(
                'memorize',
                state.quizOrder.map((word) => word.id),
              )
              .catch((error) => {
                console.error('[StudyScreen] save repetition session failed', error);
              });
            setRepetition(state);
          }
        }
      } catch (error) {
        console.error('[StudyScreen] load failed', error);
        if (!cancelled) setFailed(true);
      }
    }

    void load();
    return () => {
      cancelled = true;
      if (timerRef.current) clearTimeout(timerRef.current);
      if (wrongTimerRef.current) clearTimeout(wrongTimerRef.current);
      void Speech.stop();
    };
  }, [repository]);

  useEffect(() => {
    const showSub = Keyboard.addListener('keyboardWillShow', (event) => {
      setKeyboardHeight(event.endCoordinates.height);
    });
    const hideSub = Keyboard.addListener('keyboardWillHide', () => {
      setKeyboardHeight(0);
    });
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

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

  function persistSession(
    stage: RepetitionStage,
    order: readonly WordRecord[],
  ): void {
    void repository
      .saveRepetitionSession(
        stage,
        order.map((word) => word.id),
      )
      .catch((error) => {
        console.error('[StudyScreen] save repetition session failed', error);
      });
  }

  function startMemorize(updatedWords: readonly WordRecord[]): void {
    const list = difficultWords(updatedWords);
    if (list.length === 0) return;
    const state = buildRepetitionAtStage('memorize', shuffle(list), updatedWords);
    persistSession('memorize', state.quizOrder);
    setRepetition(state);
    setRevealed(false);
  }

  function handleContinueMemorize(): void {
    if (!repetition || repetition.stage !== 'memorize') return;
    void Speech.stop();
    const nextIndex = repetition.index + 1;

    if (nextIndex >= repetition.memorizeOrder.length) {
      const first = repetition.quizOrder[0];
      if (!first) {
        setRepetition(null);
        return;
      }
      persistSession('quiz', repetition.quizOrder);
      setRepetition({
        ...repetition,
        stage: 'quiz',
        compose: null,
        type: null,
        index: 0,
        options: buildTranslationOptions(first, words ?? repetition.quizOrder),
        wrongIds: [],
        correctId: null,
      });
    } else {
      setRepetition({ ...repetition, index: nextIndex });
    }
  }

  function advanceQuiz(rep: RepetitionState): void {
    const nextIndex = rep.index + 1;

    if (nextIndex >= rep.quizOrder.length) {
      persistSession('compose', rep.quizOrder);
      setRepetition({
        ...rep,
        stage: 'compose',
        compose: createComposeState(rep.quizOrder),
        type: null,
        index: 0,
        options: [],
        wrongIds: [],
        correctId: null,
      });
      return;
    }

    const nextWord = rep.quizOrder[nextIndex];
    if (!nextWord) {
      setRepetition(null);
      return;
    }

    setRepetition({
      ...rep,
      index: nextIndex,
      options: buildTranslationOptions(nextWord, words ?? rep.quizOrder),
      wrongIds: [],
      correctId: null,
    });
  }

  /** Начисляет карточки в дневную норму и один раз в день показывает алерт о выполнении. */
  async function recordDailyCards(count: number): Promise<void> {
    const today = localDateKey();
    try {
      const stats = await repository.addDailyCards(today, count);
      if (!stats.goalAlertShown && stats.cards >= dailyGoal) {
        await repository.markGoalAlertShown(today);
        Alert.alert(t('profile.goalAlertTitle'), t('profile.goalAlertMessage'), [
          { text: t('study.ok') },
        ]);
      }
    } catch (error) {
      console.error('[StudyScreen] record daily cards failed', error);
    }
  }

  function finishRepetition(order: readonly WordRecord[]): void {
    Keyboard.dismiss();
    const learnedIds = order.map((word) => word.id);
    void recordDailyCards(order.length);
    void repository.markWordsLearned(learnedIds).catch((error) => {
      console.error('[StudyScreen] mark memorized words failed', error);
    });
    void repository.clearRepetitionSession().catch((error) => {
      console.error('[StudyScreen] clear repetition session failed', error);
    });
    setWords((previous) =>
      previous ? markWordsLearned(previous, learnedIds) : previous,
    );
    setDifficultIds((previous) =>
      previous.filter((id) => !learnedIds.includes(id)),
    );
    setRepetition(null);
    setSummary([...order]);
    void Speech.stop();
  }

  function handleContinueLearning(): void {
    setSummary(null);
    setDetailWord(null);
  }

  function handleComposeSolved(usedHint: boolean): void {
    if (!repetition || repetition.stage !== 'compose' || !repetition.compose) {
      return;
    }
    const next = completeComposeTask(repetition.compose, usedHint);
    if (next.tasks.length === 0) {
      persistSession('type', repetition.quizOrder);
      setRepetition({
        ...repetition,
        stage: 'type',
        compose: null,
        type: createComposeState(repetition.quizOrder),
      });
      return;
    }
    setRepetition({ ...repetition, compose: next });
  }

  function handleTypeSolved(usedHint: boolean): void {
    if (!repetition || repetition.stage !== 'type' || !repetition.type) {
      return;
    }
    const next = completeComposeTask(repetition.type, usedHint);
    if (next.tasks.length === 0) {
      finishRepetition(repetition.quizOrder);
      return;
    }
    setRepetition({ ...repetition, type: next });
  }

  function handleQuizOption(option: WordRecord): void {
    if (!repetition || repetition.stage !== 'quiz' || repetition.correctId) return;
    const current = repetition.quizOrder[repetition.index];
    if (!current) return;

    if (option.id === current.id) {
      void Speech.stop();
      if (wrongTimerRef.current) {
        clearTimeout(wrongTimerRef.current);
        wrongTimerRef.current = null;
      }
      const snapshot = repetition;
      setRepetition({ ...repetition, correctId: option.id, wrongIds: [] });
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        advanceQuiz(snapshot);
      }, 450);
      return;
    }

    // Неверный ответ: красная подсветка и вибрация ненадолго, затем гаснут.
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(
      (error) => {
        console.error('[StudyScreen] haptics failed', error);
      },
    );
    setRepetition({ ...repetition, wrongIds: [option.id] });
    if (wrongTimerRef.current) clearTimeout(wrongTimerRef.current);
    const wrongId = option.id;
    wrongTimerRef.current = setTimeout(() => {
      wrongTimerRef.current = null;
      setRepetition((previous) =>
        previous && previous.wrongIds.includes(wrongId)
          ? {
              ...previous,
              wrongIds: previous.wrongIds.filter((id) => id !== wrongId),
            }
          : previous,
      );
    }, 500);
  }

  const reviewWords = useMemo(
    () => (words ? dueReviewWords(words) : []),
    [words],
  );
  const reviewWord =
    !repetition && !summary && reviewWords.length > 0
      ? reviewWords[0]
      : undefined;

  async function handleReviewAnswer(answer: Answer): Promise<void> {
    if (!reviewWord || !words || busy) return;
    setBusy(true);

    const difficultBefore = difficultIds.length;
    const result = applyReviewAnswer({
      words,
      currentWordId: reviewWord.id,
      answer,
    });

    try {
      await repository.recordReviewAnswer(reviewWord.id, answer);
    } catch (error) {
      console.error('[StudyScreen] persist review answer failed', error);
    }

    void recordDailyCards(1);
    void Speech.stop();

    const nextDifficultIds = result.words
      .filter((word) => word.status === 'difficult')
      .sort((a, b) => (a.difficultAt ?? 0) - (b.difficultAt ?? 0))
      .map((word) => word.id);
    const reachedThreshold =
      difficultBefore < repetitionSize &&
      nextDifficultIds.length >= repetitionSize;

    setWords(result.words);
    setDifficultIds(nextDifficultIds);
    setRevealed(false);
    setBusy(false);

    if (reachedThreshold) {
      startMemorize(result.words);
    }
  }

  async function handleAnswer(answer: Answer): Promise<void> {
    if (!currentWord || !words || busy) return;
    setBusy(true);

    const result = applyAnswer({
      words,
      currentWordId: currentWord.id,
      answer,
      threshold: repetitionSize,
    });

    try {
      await repository.recordAnswer(currentWord.id, answer);
    } catch (error) {
      console.error('[StudyScreen] persist answer failed', error);
    }

    void recordDailyCards(1);

    void Speech.stop();

    setWords(result.words);
    setDifficultIds(result.difficultIds);
    setCurrentWord(result.nextWord);
    setRevealed(false);
    setBusy(false);

    if (result.reachedThreshold) {
      // Тихий и мгновенный переход к усиленной репетиции, без задержки.
      startMemorize(result.words);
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

  if (summary) {
    if (detailWord) {
      return (
        <View style={styles.container}>
          <View style={styles.header}>
            <Pressable
              testID="detail-back-button"
              accessibilityRole="button"
              accessibilityLabel={t('study.back')}
              hitSlop={12}
              onPress={() => {
                void Speech.stop();
                setDetailWord(null);
              }}
              style={({ pressed }) => [
                styles.headerBack,
                pressed && styles.headerBackPressed,
              ]}
            >
              <BackIcon size={26} color={colors.pink} />
            </Pressable>
            <Text style={styles.headerTitle}>{t('study.cardView')}</Text>
          </View>

          <View style={styles.card}>
            <View style={styles.revealedBody}>
              <View style={styles.spacerLarge} />

              <View style={styles.revealedTop}>
                <Text style={styles.englishWord} testID="detail-english">
                  {detailWord.english}
                </Text>
                <Text style={styles.transcription} testID="detail-transcription">
                  {detailWord.transcription}
                </Text>
              </View>

              <View style={styles.spacerSmall} />

              <Pressable
                testID="detail-audio-button"
                accessibilityRole="button"
                accessibilityLabel={t('study.audio')}
                onPress={() => speakWord(detailWord)}
                style={({ pressed }) => [
                  styles.audioButton,
                  pressed && styles.audioButtonPressed,
                ]}
              >
                <SpeakerIcon size={60} color={colors.white} />
              </Pressable>

              <View style={styles.spacerSmall} />

              <View style={styles.revealedBottom}>
                <Text style={styles.russianWord}>{detailWord.russian}</Text>
                <Text style={styles.partOfSpeech}>
                  {t(`partOfSpeech.${detailWord.partOfSpeech}`)}
                </Text>
              </View>

              <View style={styles.spacerLarge} />
            </View>
          </View>
        </View>
      );
    }

    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <Pressable
            testID="summary-back-button"
            accessibilityRole="button"
            accessibilityLabel={t('study.back')}
            hitSlop={12}
            onPress={onExit}
            style={({ pressed }) => [
              styles.headerBack,
              pressed && styles.headerBackPressed,
            ]}
          >
            <BackIcon size={26} color={colors.pink} />
          </Pressable>
          <Text style={styles.headerTitle} testID="study-header">
            {t('study.greatJob')}
          </Text>
        </View>

        <Text style={styles.summaryLabel} testID="summary-count">
          {t('study.flashcardsLabel', { n: summary.length })}
        </Text>

        <View style={styles.summaryList}>
          {summary.map((word, index) => (
            <Pressable
              key={word.id}
              testID={`summary-card-${index}`}
              accessibilityRole="button"
              onPress={() => setDetailWord(word)}
              style={({ pressed }) => [
                styles.summaryRow,
                index < summary.length - 1 && styles.summaryRowDivider,
                pressed && styles.summaryRowPressed,
              ]}
            >
              <View style={styles.summaryRowText}>
                <Text style={styles.summaryEnglish}>{word.english}</Text>
                <Text style={styles.summaryRussian}>{word.russian}</Text>
              </View>
              <View style={styles.summaryChevron}>
                <BackIcon size={20} color={colors.textMuted} />
              </View>
            </Pressable>
          ))}
        </View>

        <View style={styles.summaryFooter}>
          <Pressable
            testID="continue-learning-button"
            accessibilityRole="button"
            onPress={handleContinueLearning}
            style={({ pressed }) => [
              styles.primaryButton,
              pressed && styles.primaryButtonPressed,
            ]}
          >
            <Text style={styles.primaryButtonText}>
              {t('study.continueLearning')}
            </Text>
          </Pressable>
        </View>
      </View>
    );
  }

  const composeTask =
    repetition?.stage === 'compose' && repetition.compose
      ? currentComposeTask(repetition.compose)
      : undefined;
  const typeTask =
    repetition?.stage === 'type' && repetition.type
      ? currentComposeTask(repetition.type)
      : undefined;
  const repetitionWord = repetition
    ? repetition.stage === 'memorize'
      ? repetition.memorizeOrder[repetition.index]
      : repetition.stage === 'quiz'
        ? repetition.quizOrder[repetition.index]
        : repetition.stage === 'compose'
          ? composeTask?.word
          : typeTask?.word
    : undefined;
  const displayedWord = repetitionWord ?? reviewWord ?? currentWord;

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

  const isMemorize = repetition?.stage === 'memorize';
  const isQuiz = repetition?.stage === 'quiz';
  const isCompose = repetition?.stage === 'compose';
  const isType = repetition?.stage === 'type';
  const partOfSpeech = t(`partOfSpeech.${displayedWord.partOfSpeech}`);
  const cardRevealed = isMemorize || revealed;

  const headerTitle = isType
    ? t('study.typeTitle')
    : isCompose
      ? t('study.composeTitle')
      : isQuiz
        ? t('study.selectTranslation')
        : isMemorize
          ? t('study.memorizeTitle')
          : reviewWord
            ? t('study.reviewTitle', { count: reviewWords.length })
            : t('study.newCard');

  const segments = repetition
    ? {
        total:
          (repetition.memorizeOrder.length + repetition.quizOrder.length) * 2,
        filled:
          repetition.stage === 'memorize'
            ? repetition.index
            : repetition.stage === 'quiz'
              ? repetition.memorizeOrder.length + repetition.index
              : repetition.stage === 'compose'
                ? repetition.memorizeOrder.length +
                  repetition.quizOrder.length +
                  (repetition.compose?.filled ?? 0)
                : repetition.memorizeOrder.length +
                  repetition.quizOrder.length * 2 +
                  (repetition.type?.filled ?? 0),
      }
    : {
        total: repetitionSize,
        filled: filledSegments(difficultIds.length, repetitionSize),
      };

  return (
    <View
      style={[
        styles.container,
        keyboardHeight > 0 && { paddingBottom: keyboardHeight },
      ]}
    >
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
          {headerTitle}
        </Text>
      </View>

      <View style={styles.segments}>
        <ProgressSegments filled={segments.filled} total={segments.total} />
      </View>

      <View style={styles.card}>
        {isType && typeTask ? (
          <TypeStage
            taskId={typeTask.id}
            word={typeTask.word}
            onSolved={handleTypeSolved}
          />
        ) : isCompose && composeTask ? (
          <ComposeStage
            key={composeTask.id}
            word={composeTask.word}
            onSpeak={() => speakWord(composeTask.word)}
            onSolved={handleComposeSolved}
          />
        ) : isQuiz && repetition ? (
          <View style={styles.quizBody}>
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

            <View style={styles.spacerLarge} />

            <View style={styles.optionsGrid}>
              {repetition.options.map((option) => {
                const isWrong = repetition.wrongIds.includes(option.id);
                const isCorrect = repetition.correctId === option.id;
                return (
                  <Pressable
                    key={option.id}
                    testID={`option-${option.id}`}
                    accessibilityRole="button"
                    disabled={repetition.correctId !== null}
                    onPress={() => handleQuizOption(option)}
                    style={({ pressed }) => [
                      styles.optionButton,
                      isWrong && styles.optionWrong,
                      isCorrect && styles.optionCorrect,
                      pressed && !isWrong && !isCorrect && styles.grayButtonPressed,
                    ]}
                  >
                    <Text
                      style={[
                        styles.optionText,
                        (isWrong || isCorrect) && styles.optionTextActive,
                      ]}
                      numberOfLines={2}
                    >
                      {option.russian}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : !cardRevealed ? (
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

        {!isQuiz && !isCompose && !isType && (
          <View style={styles.actions}>
            {isMemorize ? (
              <Pressable
                testID="continue-button"
                accessibilityRole="button"
                onPress={handleContinueMemorize}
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
                  onPress={() =>
                    void (reviewWord
                      ? handleReviewAnswer('remember')
                      : handleAnswer('remember'))
                  }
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
                  onPress={() =>
                    void (reviewWord
                      ? handleReviewAnswer('forget')
                      : handleAnswer('forget'))
                  }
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
        )}
      </View>
    </View>
  );
}

function makeStyles(colors: Palette) {
  return StyleSheet.create({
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
  quizBody: {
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
  optionsGrid: {
    width: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: spacing.sm,
  },
  optionButton: {
    width: '48.5%',
    height: 56,
    borderRadius: radius.button,
    backgroundColor: colors.button,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xs,
  },
  optionWrong: {
    backgroundColor: colors.danger,
  },
  optionCorrect: {
    backgroundColor: colors.success,
  },
  optionText: {
    fontSize: 19,
    fontWeight: '500',
    color: colors.buttonText,
    textAlign: 'center',
  },
  optionTextActive: {
    color: colors.white,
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
  summaryChevron: {
    transform: [{ rotate: '180deg' }],
    marginLeft: spacing.sm,
  },
  summaryLabel: {
    marginHorizontal: spacing.lg,
    marginBottom: spacing.sm,
    fontSize: 14,
    fontWeight: '500',
    color: colors.textMuted,
    letterSpacing: 0.5,
  },
  summaryList: {
    marginHorizontal: spacing.sm,
    borderRadius: radius.card,
    backgroundColor: colors.card,
    overflow: 'hidden',
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: spacing.md,
  },
  summaryRowDivider: {
    borderBottomWidth: 1,
    borderBottomColor: colors.background,
  },
  summaryRowPressed: {
    backgroundColor: colors.background,
  },
  summaryRowText: {
    flex: 1,
  },
  summaryEnglish: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.text,
  },
  summaryRussian: {
    marginTop: 2,
    fontSize: 20,
    fontWeight: '400',
    color: colors.text,
  },
  summaryFooter: {
    marginTop: 'auto',
    paddingHorizontal: spacing.sm,
    paddingBottom: spacing.lg,
  },
  primaryButton: {
    width: '100%',
    height: 60,
    borderRadius: radius.button,
    backgroundColor: colors.pink,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
  primaryButtonPressed: {
    backgroundColor: colors.pinkPressed,
  },
  primaryButtonText: {
    fontSize: 19,
    fontWeight: '500',
    color: colors.white,
    textAlign: 'center',
  },
});
}
