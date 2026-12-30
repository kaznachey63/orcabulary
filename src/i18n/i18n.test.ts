import { describe, expect, test } from 'bun:test';

import en from './locales/en.json';
import ru from './locales/ru.json';
import { DEFAULT_LANGUAGE, SUPPORTED_LANGUAGES } from './index';

function flattenKeys(value: unknown, prefix = ''): string[] {
  if (typeof value !== 'object' || value === null) return [prefix];
  return Object.entries(value).flatMap(([key, nested]) =>
    flattenKeys(nested, prefix ? `${prefix}.${key}` : key),
  );
}

describe('i18n', () => {
  test('базовый язык — русский, поддерживаются ru и en', () => {
    expect(DEFAULT_LANGUAGE).toBe('ru');
    expect([...SUPPORTED_LANGUAGES]).toEqual(['ru', 'en']);
  });

  test('en и ru содержат одинаковый набор ключей', () => {
    expect(flattenKeys(en).sort()).toEqual(flattenKeys(ru).sort());
  });

  test('нет пустых переводов', () => {
    for (const locale of [ru, en]) {
      const check = (value: unknown, path: string): void => {
        if (typeof value === 'string') {
          expect(value.trim().length, path).toBeGreaterThan(0);
          return;
        }
        for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
          check(nested, `${path}.${key}`);
        }
      };
      check(locale, 'locale');
    }
  });
});
