import { shuffle } from './quiz';
import type { WordRecord } from './types';

/** Через сколько карточек после подсказки слово возвращается на повтор. */
export const HINT_GAP = 2;

export interface ComposeTask {
  id: number;
  word: WordRecord;
  /** Засчитывается ли этот показ в индикатор этапа. */
  countsSegment: boolean;
}

export interface ComposeState {
  tasks: ComposeTask[];
  nextId: number;
  /** Сколько сегментов этапа «Собрать слово» заполнено (0..5). */
  filled: number;
}

/** Кружок с буквой: одна буква и сколько раз она встречается в слове. */
export interface LetterTile {
  char: string;
  count: number;
}

/** Стартовая очередь этапа «Собрать слово»: слова перемешаны, все засчитываются. */
export function createComposeState(
  words: readonly WordRecord[],
  random: () => number = Math.random,
): ComposeState {
  const tasks = shuffle(words, random).map((word, index) => ({
    id: index,
    word,
    countsSegment: true,
  }));
  return { tasks, nextId: tasks.length, filled: 0 };
}

export function currentComposeTask(state: ComposeState): ComposeTask | undefined {
  return state.tasks[0];
}

/**
 * Завершает текущую (первую в очереди) карточку.
 * Если подсказка не использовалась — карточка уходит из очереди.
 * Если использовалась — слово возвращается после ближайших HINT_GAP карточек
 * (или в конец, если карточек осталось меньше); повтор не заполняет индикатор.
 */
export function completeComposeTask(
  state: ComposeState,
  usedHint: boolean,
): ComposeState {
  const current = state.tasks[0];
  if (!current) return state;

  const rest = state.tasks.slice(1);
  const filled = state.filled + (current.countsSegment ? 1 : 0);

  if (!usedHint) {
    return { ...state, tasks: rest, filled };
  }

  const repeat: ComposeTask = {
    id: state.nextId,
    word: current.word,
    countsSegment: false,
  };
  const insertAt = Math.min(HINT_GAP, rest.length);
  const tasks = [
    ...rest.slice(0, insertAt),
    repeat,
    ...rest.slice(insertAt),
  ];
  return { ...state, tasks, nextId: state.nextId + 1, filled };
}

/**
 * Уникальные буквы слова в перемешанном порядке с количеством вхождений.
 * Одна буква — один кружок; повторяющиеся буквы помечаются счётчиком.
 */
export function buildLetterTiles(
  word: string,
  random: () => number = Math.random,
): LetterTile[] {
  const counts = new Map<string, number>();
  for (const char of word) {
    counts.set(char, (counts.get(char) ?? 0) + 1);
  }
  const original = [...counts.keys()];
  if (original.length < 2) {
    return original.map((char) => ({ char, count: counts.get(char) ?? 1 }));
  }

  const matchesOriginal = (candidate: readonly string[]): boolean =>
    candidate.every((char, index) => char === original[index]);

  let shuffled = shuffle(original, random);
  for (let attempt = 0; attempt < 20 && matchesOriginal(shuffled); attempt += 1) {
    shuffled = shuffle(original, random);
  }
  if (matchesOriginal(shuffled)) {
    const swapIndex = original.findIndex((char) => char !== original[0]);
    if (swapIndex > 0) {
      shuffled = [...original];
      shuffled[0] = shuffled[swapIndex] as string;
      shuffled[swapIndex] = original[0] as string;
    }
  }

  return shuffled.map((char) => ({ char, count: counts.get(char) ?? 1 }));
}

/** Сколько раз ещё можно нажать на букву (сколько вхождений не использовано). */
export function letterRemaining(
  tile: LetterTile,
  selected: readonly string[],
): number {
  const used = selected.filter((char) => char === tile.char).length;
  return Math.max(0, tile.count - used);
}

/**
 * Подсказка: оставляет совпавший с началом слова префикс и добавляет
 * следующую правильную букву.
 */
export function applyHint(
  target: string,
  selected: readonly string[],
  tiles: readonly LetterTile[],
): string[] {
  let matched = 0;
  while (
    matched < selected.length &&
    matched < target.length &&
    selected[matched] === target[matched]
  ) {
    matched += 1;
  }

  const result = selected.slice(0, matched);
  if (result.length >= target.length) return result;

  const needed = target[result.length];
  if (needed === undefined) return result;

  const tile = tiles.find((item) => item.char === needed);
  if (!tile) return result;
  if (letterRemaining(tile, result) > 0) result.push(needed);
  return result;
}
