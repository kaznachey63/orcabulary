import { MAX_DIFFICULT_SLOTS } from './types';
import type { Answer, WordRecord } from './types';

/**
 * Возвращает первое невыученное слово с id > afterId.
 * afterId = 0 — начало сессии (первое невыученное слово словаря).
 */
export function pickNextWord(
  words: readonly WordRecord[],
  afterId: number,
): WordRecord | undefined {
  return words
    .filter((word) => !word.learned && word.id > afterId)
    .sort((a, b) => a.id - b.id)[0];
}

/**
 * Применяет ответ «Помню»: слово помечается выученным.
 */
export function markWordLearned(
  words: readonly WordRecord[],
  wordId: number,
): WordRecord[] {
  return words.map((word) =>
    word.id === wordId ? { ...word, learned: true } : word,
  );
}

export interface DifficultUpdate {
  ids: number[];
  added: boolean;
  reachedThreshold: boolean;
}

/**
 * Добавляет слово в список «Не помню».
 * reachedThreshold = true в момент, когда счётчик впервые достигает 5.
 */
export function addDifficultWord(
  difficultIds: readonly number[],
  wordId: number,
): DifficultUpdate {
  if (difficultIds.includes(wordId)) {
    return {
      ids: [...difficultIds],
      added: false,
      reachedThreshold: false,
    };
  }

  const ids = [...difficultIds, wordId];
  return {
    ids,
    added: true,
    reachedThreshold:
      difficultIds.length < MAX_DIFFICULT_SLOTS && ids.length >= MAX_DIFFICULT_SLOTS,
  };
}

/**
 * Сколько сегментов из 5 заполнено (розовые).
 */
export function filledSegments(difficultCount: number): number {
  return Math.max(0, Math.min(MAX_DIFFICULT_SLOTS, difficultCount));
}

export interface ApplyAnswerResult {
  words: WordRecord[];
  difficultIds: number[];
  reachedThreshold: boolean;
  nextWord: WordRecord | undefined;
}

/**
 * Чистая обработка ответа пользователя: обновляет слова, список сложных слов
 * и возвращает следующее слово сессии.
 */
export function applyAnswer(params: {
  words: readonly WordRecord[];
  difficultIds: readonly number[];
  currentWordId: number;
  answer: Answer;
}): ApplyAnswerResult {
  const { words, difficultIds, currentWordId, answer } = params;

  let updatedWords: WordRecord[] = [...words];
  let updatedDifficultIds: number[] = [...difficultIds];
  let reachedThreshold = false;

  if (answer === 'remember') {
    updatedWords = markWordLearned(updatedWords, currentWordId);
  } else {
    const update = addDifficultWord(updatedDifficultIds, currentWordId);
    updatedDifficultIds = update.ids;
    reachedThreshold = update.reachedThreshold;
  }

  const nextWord = pickNextWord(updatedWords, currentWordId);

  return {
    words: updatedWords,
    difficultIds: updatedDifficultIds,
    reachedThreshold,
    nextWord,
  };
}
