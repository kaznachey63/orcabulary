import { describe, expect, test } from 'bun:test';

import { dictionary } from '../data/dictionary';
import { createMemoryRepository } from '../storage/memoryRepository';
import {
  addDifficultWord,
  applyAnswer,
  filledSegments,
  markWordLearned,
  pickNextWord,
} from './learning';
import type { WordRecord } from './types';

const words: WordRecord[] = dictionary.slice(0, 7).map((entry) => ({
  ...entry,
  learned: false,
}));

describe('pickNextWord', () => {
  test('в начале сессии возвращает первое слово', () => {
    expect(pickNextWord(words, 0)?.id).toBe(1);
  });

  test('пропускает выученные слова', () => {
    const updated = markWordLearned(words, 1);
    expect(pickNextWord(updated, 0)?.id).toBe(2);
  });

  test('берёт только слова с id больше afterId', () => {
    expect(pickNextWord(words, 3)?.id).toBe(4);
  });

  test('возвращает undefined, когда слов больше нет', () => {
    expect(pickNextWord(words, 7)).toBeUndefined();
  });

  test('не повторяет слово через afterId, даже если оно не выучено', () => {
    const result = applyAnswer({
      words,
      difficultIds: [],
      currentWordId: 1,
      answer: 'forget',
    });
    expect(result.nextWord?.id).toBe(2);
    expect(result.words.find((word) => word.id === 1)?.learned).toBe(false);
  });
});

describe('addDifficultWord', () => {
  test('добавляет слово и не дублирует', () => {
    const first = addDifficultWord([], 1);
    expect(first.ids).toEqual([1]);
    expect(first.added).toBe(true);
    expect(first.reachedThreshold).toBe(false);

    const second = addDifficultWord(first.ids, 1);
    expect(second.ids).toEqual([1]);
    expect(second.added).toBe(false);
    expect(second.reachedThreshold).toBe(false);
  });

  test('достигает порога на пятом слове', () => {
    const afterFour = addDifficultWord([1, 2, 3, 4], 5);
    expect(afterFour.ids).toHaveLength(5);
    expect(afterFour.reachedThreshold).toBe(true);

    const afterFive = addDifficultWord([1, 2, 3, 4, 5], 6);
    expect(afterFive.reachedThreshold).toBe(false);
  });
});

describe('filledSegments', () => {
  test('ограничивает количество сегментов пятью', () => {
    expect(filledSegments(0)).toBe(0);
    expect(filledSegments(3)).toBe(3);
    expect(filledSegments(5)).toBe(5);
    expect(filledSegments(8)).toBe(5);
  });
});

describe('applyAnswer', () => {
  test('«Помню» помечает слово выученным', () => {
    const result = applyAnswer({
      words,
      difficultIds: [],
      currentWordId: 1,
      answer: 'remember',
    });
    expect(result.words.find((word) => word.id === 1)?.learned).toBe(true);
    expect(result.difficultIds).toEqual([]);
    expect(result.nextWord?.id).toBe(2);
  });

  test('«Не помню» добавляет слово в сложные и не выучивает его', () => {
    const result = applyAnswer({
      words,
      difficultIds: [],
      currentWordId: 1,
      answer: 'forget',
    });
    expect(result.words.find((word) => word.id === 1)?.learned).toBe(false);
    expect(result.difficultIds).toEqual([1]);
    expect(result.nextWord?.id).toBe(2);
  });

  test('пятый ответ «Не помню» поднимает reachedThreshold', () => {
    const result = applyAnswer({
      words,
      difficultIds: [1, 2, 3, 4],
      currentWordId: 5,
      answer: 'forget',
    });
    expect(result.reachedThreshold).toBe(true);
    expect(result.nextWord?.id).toBe(6);
  });

  test('последнее слово сессии даёт nextWord = undefined', () => {
    const tailWords = words.slice(0, 2);
    const result = applyAnswer({
      words: tailWords,
      difficultIds: [],
      currentWordId: 2,
      answer: 'remember',
    });
    expect(result.nextWord).toBeUndefined();
  });
});

describe('memoryRepository', () => {
  test('сохраняет прогресс и счётчик', async () => {
    const repo = createMemoryRepository();
    await repo.init();

    expect(await repo.getWords()).toHaveLength(dictionary.length);
    expect(await repo.getDifficultWordIds()).toEqual([]);

    await repo.markLearned(1);
    expect((await repo.getWords()).find((word) => word.id === 1)?.learned).toBe(true);

    expect(await repo.addDifficultWord(2)).toBe(1);
    expect(await repo.addDifficultWord(2)).toBe(1);
    expect(await repo.addDifficultWord(3)).toBe(2);
    expect(await repo.getDifficultWordIds()).toEqual([2, 3]);
  });
});
