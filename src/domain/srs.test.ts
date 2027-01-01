import { describe, expect, test } from 'bun:test';

import { dictionary } from '../data/dictionary';
import { createMemoryRepository } from '../storage/memoryRepository';
import {
  applyReviewAnswer,
  DAY_MS,
  dueReviewWords,
  initialReviewDueAt,
  nextReviewAfterRemember,
  REVIEW_INTERVALS_DAYS,
} from './srs';
import type { WordRecord } from './types';

const words: WordRecord[] = dictionary.slice(0, 4).map((entry) => ({
  ...entry,
  status: 'new',
  difficultAt: null,
  reviewStage: 0,
  reviewDueAt: null,
}));

describe('интервалы повторения', () => {
  test('лестница интервалов 1/3/7/14/30/60/120 дней', () => {
    expect([...REVIEW_INTERVALS_DAYS]).toEqual([1, 3, 7, 14, 30, 60, 120]);
  });

  test('новое слово получает повторение через 1 день', () => {
    expect(initialReviewDueAt(1000)).toBe(1000 + DAY_MS);
  });

  test('«Помню» двигает по ступеням и упирается в максимум', () => {
    let stage = 0;
    const now = 10_000;
    for (let index = 1; index < REVIEW_INTERVALS_DAYS.length; index += 1) {
      const next = nextReviewAfterRemember(stage, now);
      stage = next.stage;
      expect(stage).toBe(index);
      expect(next.dueAt).toBe(now + REVIEW_INTERVALS_DAYS[index]! * DAY_MS);
    }
    const capped = nextReviewAfterRemember(stage, now);
    expect(capped.stage).toBe(REVIEW_INTERVALS_DAYS.length - 1);
    expect(capped.dueAt).toBe(now + 120 * DAY_MS);
  });
});

describe('dueReviewWords', () => {
  const now = 100 * DAY_MS;

  test('берёт только learned с наступившим сроком, сначала просроченные', () => {
    const list: WordRecord[] = words.map((word, index) => ({
      ...word,
      status: index === 3 ? 'new' : 'learned',
      reviewDueAt:
        index === 0
          ? now - DAY_MS
          : index === 1
            ? now - 2 * DAY_MS
            : index === 2
              ? now + DAY_MS
              : null,
    }));
    const due = dueReviewWords(list, now);
    expect(due.map((word) => word.id)).toEqual([words[1]!.id, words[0]!.id]);
  });

  test('слово со сроком ровно сейчас считается должником', () => {
    const list: WordRecord[] = [
      { ...words[0]!, status: 'learned', reviewDueAt: now },
    ];
    expect(dueReviewWords(list, now)).toHaveLength(1);
  });
});

describe('applyReviewAnswer', () => {
  const now = 50 * DAY_MS;

  test('«Помню» повышает ступень и ставит следующий срок', () => {
    const word: WordRecord = {
      ...words[0]!,
      status: 'learned',
      reviewStage: 0,
      reviewDueAt: now - 1,
    };
    const result = applyReviewAnswer({
      words: [word],
      currentWordId: word.id,
      answer: 'remember',
      now,
    });
    const updated = result.words[0]!;
    expect(updated.status).toBe('learned');
    expect(updated.reviewStage).toBe(1);
    expect(updated.reviewDueAt).toBe(now + 3 * DAY_MS);
    expect(result.nextStage).toBe(1);
  });

  test('«Не помню» сбрасывает ступень и уводит в difficult', () => {
    const word: WordRecord = {
      ...words[0]!,
      status: 'learned',
      reviewStage: 4,
      reviewDueAt: now - 1,
    };
    const result = applyReviewAnswer({
      words: [word],
      currentWordId: word.id,
      answer: 'forget',
      now,
    });
    const updated = result.words[0]!;
    expect(updated.status).toBe('difficult');
    expect(updated.reviewStage).toBe(0);
    expect(updated.reviewDueAt).toBeNull();
    expect(updated.difficultAt).toBe(now);
  });
});

describe('интервальное повторение в memoryRepository', () => {
  test('новое слово после «Помню» попадает в очередь через день', async () => {
    const repo = createMemoryRepository();
    const word = dictionary[0]!;

    await repo.recordAnswer(word.id, 'remember');
    const learned = (await repo.getWords()).find((w) => w.id === word.id)!;
    expect(learned.status).toBe('learned');
    expect(learned.reviewStage).toBe(0);
    expect(learned.reviewDueAt).toBeGreaterThan(Date.now());

    // «Помню» на ревью сдвигает ступень.
    await repo.recordReviewAnswer(word.id, 'remember');
    const reviewed = (await repo.getWords()).find((w) => w.id === word.id)!;
    expect(reviewed.reviewStage).toBe(1);

    // «Не помню» на ревью уводит в difficult.
    await repo.recordReviewAnswer(word.id, 'forget');
    const difficult = (await repo.getWords()).find((w) => w.id === word.id)!;
    expect(difficult.status).toBe('difficult');
    expect(difficult.reviewStage).toBe(0);
    expect(difficult.reviewDueAt).toBeNull();

    // После усиленной репетиции снова learned со сроком +1 день.
    await repo.markWordsLearned([word.id]);
    const relearned = (await repo.getWords()).find((w) => w.id === word.id)!;
    expect(relearned.status).toBe('learned');
    expect(relearned.reviewDueAt).toBeGreaterThan(Date.now());
  });
});
