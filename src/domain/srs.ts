import type { Answer, WordRecord } from './types';

/** Интервалы повторения в днях: 1 → 3 → 7 → 14 → 30 → 60 → 120. */
export const REVIEW_INTERVALS_DAYS = [1, 3, 7, 14, 30, 60, 120] as const;

export const DAY_MS = 24 * 60 * 60 * 1000;

/** Срок следующего повторения после успешного ответа на новом слове / репетиции. */
export function initialReviewDueAt(now: number = Date.now()): number {
  return now + (REVIEW_INTERVALS_DAYS[0] ?? 1) * DAY_MS;
}

export interface NextReview {
  stage: number;
  dueAt: number;
}

/**
 * Следующая ступень после ответа «Помню» на репетиции.
 * stage — число успешных повторений (0 у только что выученного слова).
 */
export function nextReviewAfterRemember(
  stage: number,
  now: number = Date.now(),
): NextReview {
  const lastIndex = REVIEW_INTERVALS_DAYS.length - 1;
  const nextStage = Math.max(0, Math.min(lastIndex, stage + 1));
  const days = REVIEW_INTERVALS_DAYS[nextStage] ?? 120;
  return { stage: nextStage, dueAt: now + days * DAY_MS };
}

/** Слово ждёт интервального повторения прямо сейчас. */
export function isReviewDue(word: WordRecord, now: number = Date.now()): boolean {
  return (
    word.status === 'learned' &&
    word.reviewDueAt !== null &&
    word.reviewDueAt <= now
  );
}

/** Слова к повторению: сначала самые просроченные. */
export function dueReviewWords(
  words: readonly WordRecord[],
  now: number = Date.now(),
): WordRecord[] {
  return words
    .filter((word) => isReviewDue(word, now))
    .sort(
      (a, b) =>
        (a.reviewDueAt ?? 0) - (b.reviewDueAt ?? 0) ||
        a.english.localeCompare(b.english),
    );
}

/**
 * Применяет ответ на ревью-карточке.
 * «Помню» — следующая ступень интервала; «Не помню» — сброс в difficult.
 */
export function applyReviewAnswer(params: {
  words: readonly WordRecord[];
  currentWordId: string;
  answer: Answer;
  now?: number;
}): { words: WordRecord[]; nextStage: number; nextDueAt: number | null } {
  const { words, currentWordId, answer, now = Date.now() } = params;
  let nextStage = 0;
  let nextDueAt: number | null = null;

  const updated = words.map((word) => {
    if (word.id !== currentWordId) return word;
    if (answer === 'remember') {
      const schedule = nextReviewAfterRemember(word.reviewStage, now);
      nextStage = schedule.stage;
      nextDueAt = schedule.dueAt;
      return {
        ...word,
        status: 'learned' as const,
        difficultAt: null,
        reviewStage: schedule.stage,
        reviewDueAt: schedule.dueAt,
      };
    }
    return {
      ...word,
      status: 'difficult' as const,
      difficultAt: now,
      reviewStage: 0,
      reviewDueAt: null,
    };
  });

  return { words: updated, nextStage, nextDueAt };
}
