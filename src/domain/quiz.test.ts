import { describe, expect, test } from 'bun:test';

import { dictionary } from '../data/dictionary';
import { buildTranslationOptions, pickDistractors, QUIZ_OPTION_COUNT, shuffle } from './quiz';
import type { WordRecord } from './types';

const words: WordRecord[] = dictionary.map((entry) => ({
  ...entry,
  status: 'new',
  difficultAt: null,
  reviewStage: 0,
  reviewDueAt: null,
}));

describe('dictionary semantic groups', () => {
  test('у каждого слова есть группа, в группе не меньше 6 слов', () => {
    const counts = new Map<string, number>();
    for (const entry of dictionary) {
      expect(entry.group.trim().length).toBeGreaterThan(0);
      counts.set(entry.group, (counts.get(entry.group) ?? 0) + 1);
    }
    for (const [group, count] of counts) {
      expect(count, group).toBeGreaterThanOrEqual(QUIZ_OPTION_COUNT);
    }
  });
});

describe('pickDistractors', () => {
  test('возвращает 5 стабильных дистракторов из своей группы', () => {
    const word = words.find((entry) => entry.english === 'apple')!;
    const first = pickDistractors(word, words);
    const second = pickDistractors(word, words);
    expect(first).toHaveLength(5);
    expect(first.map((entry) => entry.id)).toEqual(second.map((entry) => entry.id));
    for (const distractor of first) {
      expect(distractor.id).not.toBe(word.id);
      expect(distractor.russian).not.toBe(word.russian);
      expect(distractor.group).toBe(word.group);
    }
  });

  test('не подбирает в дистракторы то же слово', () => {
    for (const word of words.slice(0, 20)) {
      const distractors = pickDistractors(word, words);
      expect(distractors.some((entry) => entry.id === word.id)).toBe(false);
      expect(new Set(distractors.map((entry) => entry.id)).size).toBe(distractors.length);
    }
  });
});

describe('buildTranslationOptions', () => {
  test('6 вариантов, правильный ровно один', () => {
    const word = words.find((entry) => entry.english === 'house')!;
    const options = buildTranslationOptions(word, words);
    expect(options).toHaveLength(QUIZ_OPTION_COUNT);
    expect(options.filter((entry) => entry.id === word.id)).toHaveLength(1);
    expect(new Set(options.map((entry) => entry.id)).size).toBe(QUIZ_OPTION_COUNT);
  });

  test('shuffle возвращает все элементы', () => {
    const source = [1, 2, 3, 4, 5, 6];
    const result = shuffle(source);
    expect([...result].sort()).toEqual(source);
  });
});
