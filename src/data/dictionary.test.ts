import { describe, expect, test } from 'bun:test';

import { dictionary } from './dictionary';
import ru from '../i18n/locales/ru.json';

const validParts = Object.keys(ru.partOfSpeech);

describe('dictionary', () => {
  test('содержит не менее 100 слов', () => {
    expect(dictionary.length).toBeGreaterThanOrEqual(100);
  });

  test('id — UUID, key — естественный ключ en:<english>', () => {
    const uuidPattern =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
    for (const entry of dictionary) {
      expect(entry.id).toMatch(uuidPattern);
      expect(entry.key).toBe(`en:${entry.english}`);
    }
  });

  test('id, key и английские слова уникальны', () => {
    expect(new Set(dictionary.map((entry) => entry.id)).size).toBe(
      dictionary.length,
    );
    expect(new Set(dictionary.map((entry) => entry.key)).size).toBe(
      dictionary.length,
    );
    expect(new Set(dictionary.map((entry) => entry.english)).size).toBe(
      dictionary.length,
    );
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
