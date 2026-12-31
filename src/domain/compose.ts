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
 * Перемешивает буквы слова. Если возможно, результат отличается от исходного
 * порядка букв. Для слова из одинаковых букв порядок не изменить.
 */
export function shuffleLetters(
  word: string,
  random: () => number = Math.random,
): string[] {
  const original = word.split('');
  if (original.length < 2) return original;

  const matchesOriginal = (candidate: readonly string[]): boolean =>
    candidate.every((letter, index) => letter === original[index]);

  for (let attempt = 0; attempt < 20; attempt += 1) {
    const candidate = shuffle(original, random);
    if (!matchesOriginal(candidate)) return candidate;
  }

  const swapIndex = original.findIndex((letter) => letter !== original[0]);
  if (swapIndex > 0) {
    const candidate = [...original];
    candidate[0] = candidate[swapIndex] as string;
    candidate[swapIndex] = original[0] as string;
    return candidate;
  }
  return original;
}

/**
 * Подсказка: оставляет совпавший с началом слова префикс и добавляет
 * следующую правильную букву. Возвращает новые индексы выбранных букв.
 */
export function applyHint(
  target: string,
  selected: readonly number[],
  letters: readonly string[],
): number[] {
  let matched = 0;
  while (
    matched < selected.length &&
    matched < target.length &&
    letters[selected[matched] as number] === target[matched]
  ) {
    matched += 1;
  }

  const result = selected.slice(0, matched);
  if (result.length >= target.length) return result;

  const needed = target[result.length];
  if (needed === undefined) return result;

  const used = new Set(result);
  const found = letters.findIndex(
    (letter, index) => !used.has(index) && letter === needed,
  );
  if (found >= 0) result.push(found);
  return result;
}
