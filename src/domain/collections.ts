import { COLLECTION_KEYS, DEFAULT_SETTINGS } from './types';

/** Оставляет только известные ключи коллекций без дублей. */
export function normalizeSelectedCollections(value: unknown): string[] {
  if (!Array.isArray(value)) return [...DEFAULT_SETTINGS.selectedCollections];
  const allowed = new Set<string>(COLLECTION_KEYS);
  const result: string[] = [];
  for (const item of value) {
    if (typeof item === 'string' && allowed.has(item) && !result.includes(item)) {
      result.push(item);
    }
  }
  return result;
}

/** Входит ли слово в выбранные коллекции. */
export function isWordSelected(
  group: string,
  selectedCollections: readonly string[],
): boolean {
  return selectedCollections.includes(group);
}

/** Фильтрует словарь по выбранным коллекциям. */
export function filterWordsByCollections<T extends { group: string }>(
  words: readonly T[],
  selectedCollections: readonly string[],
): T[] {
  const selected = new Set(selectedCollections);
  return words.filter((word) => selected.has(word.group));
}
