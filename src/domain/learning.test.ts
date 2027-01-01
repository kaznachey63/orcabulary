import { describe, expect, test } from 'bun:test';

import { dictionary } from '../data/dictionary';
import { createMemoryRepository } from '../storage/memoryRepository';
import {
  applyAnswer,
  difficultWordIds,
  filledSegments,
  markWordDifficult,
  markWordLearned,
  markWordsLearned,
  pickNextWord,
} from './learning';
import type { WordRecord } from './types';

const words: WordRecord[] = dictionary.slice(0, 7).map((entry) => ({
  ...entry,
  status: 'new',
  difficultAt: null,
  reviewStage: 0,
  reviewDueAt: null,
}));

function ids(list: readonly WordRecord[]): string[] {
  return list.map((word) => word.id);
}

describe('pickNextWord', () => {
  test('в начале сессии возвращает первое слово', () => {
    expect(pickNextWord(words, null)?.id).toBe(ids(words)[0]);
  });

  test('пропускает выученные слова', () => {
    const updated = markWordLearned(words, ids(words)[0] as string);
    expect(pickNextWord(updated, null)?.id).toBe(ids(words)[1]);
  });

  test('пропускает слова из очереди «Не помню»', () => {
    const updated = markWordDifficult(words, ids(words)[0] as string);
    expect(pickNextWord(updated, null)?.id).toBe(ids(words)[1]);
  });

  test('берёт только слова после afterId', () => {
    expect(pickNextWord(words, ids(words)[2] as string)?.id).toBe(ids(words)[3]);
  });

  test('возвращает undefined, когда слов больше нет', () => {
    expect(pickNextWord(words, ids(words)[6] as string)).toBeUndefined();
  });

  test('не повторяет слово через afterId, даже если оно не выучено', () => {
    const current = ids(words)[0] as string;
    const result = applyAnswer({ words, currentWordId: current, answer: 'forget' });
    expect(result.nextWord?.id).toBe(ids(words)[1]);
    expect(result.words.find((word) => word.id === current)?.status).toBe('difficult');
  });
});

describe('markWordDifficult / difficultWordIds', () => {
  test('переводит слово в difficult и не дублирует', () => {
    const first = markWordDifficult(words, ids(words)[0] as string, 100);
    const second = markWordDifficult(first, ids(words)[0] as string, 200);
    expect(difficultWordIds(second)).toEqual([ids(words)[0]!]);
    expect(second.find((word) => word.id === ids(words)[0])?.difficultAt).toBe(100);
  });

  test('сохраняет порядок попадания в очередь', () => {
    let updated = markWordDifficult(words, ids(words)[2] as string, 100);
    updated = markWordDifficult(updated, ids(words)[0] as string, 200);
    expect(difficultWordIds(updated)).toEqual([ids(words)[2]!, ids(words)[0]!]);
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
    const current = ids(words)[0] as string;
    const result = applyAnswer({ words, currentWordId: current, answer: 'remember' });
    expect(result.words.find((word) => word.id === current)?.status).toBe('learned');
    expect(result.difficultIds).toEqual([]);
    expect(result.nextWord?.id).toBe(ids(words)[1]);
  });

  test('«Не помню» уводит слово в очередь репетиции и не выучивает его', () => {
    const current = ids(words)[0] as string;
    const result = applyAnswer({ words, currentWordId: current, answer: 'forget' });
    expect(result.words.find((word) => word.id === current)?.status).toBe('difficult');
    expect(result.difficultIds).toEqual([current]);
    expect(result.nextWord?.id).toBe(ids(words)[1]);
  });

  test('пятый ответ «Не помню» поднимает reachedThreshold', () => {
    let state = words;
    for (let index = 0; index < 4; index += 1) {
      state = markWordDifficult(state, ids(words)[index] as string, index + 1);
    }
    const result = applyAnswer({
      words: state,
      currentWordId: ids(words)[4] as string,
      answer: 'forget',
    });
    expect(result.difficultIds).toHaveLength(5);
    expect(result.reachedThreshold).toBe(true);
    expect(result.nextWord?.id).toBe(ids(words)[5]);
  });

  test('шестой ответ «Не помню» не поднимает порог повторно', () => {
    let state = words;
    for (let index = 0; index < 5; index += 1) {
      state = markWordDifficult(state, ids(words)[index] as string, index + 1);
    }
    const result = applyAnswer({
      words: state,
      currentWordId: ids(words)[5] as string,
      answer: 'forget',
    });
    expect(result.difficultIds).toHaveLength(6);
    expect(result.reachedThreshold).toBe(false);
  });

  test('последнее слово сессии даёт nextWord = undefined', () => {
    const tailWords = words.slice(0, 2);
    const result = applyAnswer({
      words: tailWords,
      currentWordId: ids(tailWords)[1] as string,
      answer: 'remember',
    });
    expect(result.nextWord).toBeUndefined();
  });
});

describe('markWordsLearned', () => {
  test('помечает слова выученными и убирает их из очереди difficult', () => {
    const first = ids(words)[0] as string;
    const second = ids(words)[1] as string;
    let state = markWordDifficult(words, first, 100);
    state = markWordDifficult(state, second, 200);
    state = markWordsLearned(state, [first, second]);
    expect(difficultWordIds(state)).toEqual([]);
    expect(state.find((word) => word.id === first)?.status).toBe('learned');
    expect(state.find((word) => word.id === second)?.status).toBe('learned');
  });
});

describe('memoryRepository', () => {
  test('сохраняет прогресс, очередь и журнал ответов', async () => {
    const repo = createMemoryRepository();
    await repo.init();

    const all = await repo.getWords();
    expect(all).toHaveLength(dictionary.length);
    expect(all[0]?.status).toBe('new');
    expect(await repo.getDifficultWordIds()).toEqual([]);

    const [first, second, third] = ids(all) as [string, string, string];

    await repo.recordAnswer(first as string, 'remember');
    expect((await repo.getWords())[0]?.status).toBe('learned');

    await repo.recordAnswer(second as string, 'forget');
    await repo.recordAnswer(second as string, 'forget');
    await repo.recordAnswer(third as string, 'forget');
    expect(await repo.getDifficultWordIds()).toEqual([second, third]);

    const events = await repo.getReviewEvents();
    expect(events).toHaveLength(4);
    expect(events[0]?.answer).toBe('remember');
    expect(events[1]?.wordId).toBe(second);

    await repo.markWordsLearned([second, third]);
    expect(await repo.getDifficultWordIds()).toEqual([]);
    const after = await repo.getWords();
    expect(after.find((word) => word.id === second)?.status).toBe('learned');
    expect(after.find((word) => word.id === third)?.status).toBe('learned');
  });
});
