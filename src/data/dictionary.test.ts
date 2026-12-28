import { describe, expect, test } from 'bun:test';

import { dictionary } from './dictionary';
import ru from '../i18n/locales/ru.json';

const validParts = Object.keys(ru.partOfSpeech);

describe('dictionary', () => {
  test('содержит 100 слов', () => {
    expect(dictionary).toHaveLength(100);
  });

  test('id идут подряд с 1', () => {
    dictionary.forEach((entry, index) => {
      expect(entry.id).toBe(index + 1);
    });
  });

  test('английские слова уникальны', () => {
    const unique = new Set(dictionary.map((entry) => entry.english));
    expect(unique.size).toBe(dictionary.length);
  });

  test('все поля заполнены и часть речи валидна', () => {
    for (const entry of dictionary) {
      expect(entry.english.trim().length).toBeGreaterThan(0);
      expect(entry.transcription.startsWith('/')).toBe(true);
      expect(entry.russian.trim().length).toBeGreaterThan(0);
      expect(validParts).toContain(entry.partOfSpeech);
    }
  });

  test('есть разные части речи', () => {
    const parts = new Set(dictionary.map((entry) => entry.partOfSpeech));
    expect(parts.has('noun')).toBe(true);
    expect(parts.has('verb')).toBe(true);
    expect(parts.has('adjective')).toBe(true);
    expect(parts.has('adverb')).toBe(true);
  });
});
