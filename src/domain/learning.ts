import { initialReviewDueAt } from './srs';
import { MAX_DIFFICULT_SLOTS } from './types';
import type { Answer, WordRecord } from './types';

/**
 * Возвращает первое новое («new») слово словаря после слова afterId.
 * afterId = null — начало сессии (первое новое слово словаря).
 * Слова «difficult» и «learned» в основном потоке не показываются.
 */
export function pickNextWord(
  words: readonly WordRecord[],
  afterId: string | null,
): WordRecord | undefined {
  const startIndex =
    afterId === null
      ? 0
      : words.findIndex((word) => word.id === afterId) + 1;

  for (let index = startIndex; index < words.length; index += 1) {
    const word = words[index];
    if (word && word.status === 'new') return word;
  }
  return undefined;
}

/** Возвращает слова, ожидающие усиленной репетиции, в порядке попадания. */
export function difficultWords(words: readonly WordRecord[]): WordRecord[] {
  return words
    .filter((word) => word.status === 'difficult')
    .sort((a, b) => (a.difficultAt ?? 0) - (b.difficultAt ?? 0));
}

/** Список id слов, ожидающих усиленной репетиции, в порядке попадания. */
export function difficultWordIds(words: readonly WordRecord[]): string[] {
  return difficultWords(words).map((word) => word.id);
}

/**
 * Применяет ответ «Помню»: слово помечается выученным.
 */
export function markWordLearned(
  words: readonly WordRecord[],
  wordId: string,
  now: number = Date.now(),
): WordRecord[] {
  return words.map((word) =>
    word.id === wordId
      ? {
          ...word,
          status: 'learned',
          difficultAt: null,
          reviewStage: 0,
          reviewDueAt: initialReviewDueAt(now),
        }
      : word,
  );
}

/**
 * Применяет ответ «Не помню»: слово уходит в очередь усиленной репетиции.
 * Если слово уже в этой очереди, его позиция не меняется.
 */
export function markWordDifficult(
  words: readonly WordRecord[],
  wordId: string,
  now: number = Date.now(),
): WordRecord[] {
  return words.map((word) =>
    word.id === wordId && word.status !== 'difficult'
      ? {
          ...word,
          status: 'difficult',
          difficultAt: now,
          reviewStage: 0,
          reviewDueAt: null,
        }
      : word,
  );
}

/** Помечает переданные слова выученными (после прохождения усиленной репетиции). */
export function markWordsLearned(
  words: readonly WordRecord[],
  wordIds: readonly string[],
  now: number = Date.now(),
): WordRecord[] {
  const ids = new Set(wordIds);
  const dueAt = initialReviewDueAt(now);
  return words.map((word) =>
    ids.has(word.id)
      ? {
          ...word,
          status: 'learned',
          difficultAt: null,
          reviewStage: 0,
          reviewDueAt: dueAt,
        }
      : word,
  );
}

/**
 * Сколько сегментов из `slots` заполнено (розовые).
 */
export function filledSegments(
  difficultCount: number,
  slots: number = MAX_DIFFICULT_SLOTS,
): number {
  return Math.max(0, Math.min(slots, difficultCount));
}

export interface ApplyAnswerResult {
  words: WordRecord[];
  difficultIds: string[];
  reachedThreshold: boolean;
  nextWord: WordRecord | undefined;
}

/**
 * Чистая обработка ответа пользователя: обновляет состояние слова
 * и возвращает следующее слово сессии.
 */
export function applyAnswer(params: {
  words: readonly WordRecord[];
  currentWordId: string;
  answer: Answer;
  now?: number;
  /** Порог запуска усиленной репетиции (по умолчанию 5). */
  threshold?: number;
}): ApplyAnswerResult {
  const {
    words,
    currentWordId,
    answer,
    now = Date.now(),
    threshold = MAX_DIFFICULT_SLOTS,
  } = params;

  const difficultBefore = difficultWordIds(words);

  const updatedWords =
    answer === 'remember'
      ? markWordLearned(words, currentWordId, now)
      : markWordDifficult(words, currentWordId, now);

  const difficultAfter = difficultWordIds(updatedWords);

  return {
    words: updatedWords,
    difficultIds: difficultAfter,
    reachedThreshold:
      difficultBefore.length < threshold && difficultAfter.length >= threshold,
    nextWord: pickNextWord(updatedWords, currentWordId),
  };
}
