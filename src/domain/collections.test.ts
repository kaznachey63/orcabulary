import { describe, expect, test } from 'bun:test';

import {
  filterWordsByCollections,
  isWordSelected,
  normalizeSelectedCollections,
} from './collections';
import { COLLECTION_KEYS } from './types';

describe('коллекции', () => {
  test('нормализация: неизвестные ключи и дубли отбрасываются', () => {
    expect(normalizeSelectedCollections(['food', 'food', 'unknown'])).toEqual(['food']);
    expect(normalizeSelectedCollections(undefined)).toEqual([...COLLECTION_KEYS]);
    expect(normalizeSelectedCollections([])).toEqual([]);
  });

  test('фильтрация слов по выбранным коллекциям', () => {
    const words = [
      { id: '1', group: 'food' },
      { id: '2', group: 'home' },
      { id: '3', group: 'travel' },
    ];
    expect(isWordSelected('food', ['food'])).toBe(true);
    expect(isWordSelected('home', ['food'])).toBe(false);
    expect(filterWordsByCollections(words, ['food', 'travel']).map((w) => w.id)).toEqual([
      '1',
      '3',
    ]);
    expect(filterWordsByCollections(words, [])).toEqual([]);
  });
});
