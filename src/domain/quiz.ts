import type { WordRecord } from './types';

export const QUIZ_OPTION_COUNT = 6;

/** Перемешивает копию массива (Фишер—Йетс). Можно передать свой random для тестов. */
export function shuffle<T>(
  items: readonly T[],
  random: () => number = Math.random,
): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    const current = result[index] as T;
    result[index] = result[swapIndex] as T;
    result[swapIndex] = current;
  }
  return result;
}

/** Множество вариантов перевода для слова: 1 правильный + 5 дистракторов. */
export function pickDistractors(
  word: WordRecord,
  allWords: readonly WordRecord[],
): WordRecord[] {
  const needed = QUIZ_OPTION_COUNT - 1;
  const picked: WordRecord[] = [];
  const others = allWords.filter((candidate) => candidate.id !== word.id);

  const tryAdd = (candidate: WordRecord): void => {
    if (picked.length >= needed) return;
    if (picked.some((entry) => entry.id === candidate.id)) return;
    if (candidate.russian === word.russian) return;
    picked.push(candidate);
  };

  // 1. Стабильные дистракторы из той же смысловой группы (в порядке словаря).
  for (const candidate of others) {
    if (candidate.group === word.group) tryAdd(candidate);
  }
  // 2. Добор той же частью речи.
  for (const candidate of others) {
    if (candidate.partOfSpeech === word.partOfSpeech) tryAdd(candidate);
  }
  // 3. Добор из остальных слов словаря.
  for (const candidate of others) tryAdd(candidate);

  return picked;
}

/** Варианты ответа для экрана «Выберите перевод», перемешанные. */
export function buildTranslationOptions(
  word: WordRecord,
  allWords: readonly WordRecord[],
  random: () => number = Math.random,
): WordRecord[] {
  return shuffle([word, ...pickDistractors(word, allWords)], random);
}
