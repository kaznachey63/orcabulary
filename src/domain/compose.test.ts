import { describe, expect, test } from 'bun:test';

import { dictionary } from '../data/dictionary';
import {
  applyHint,
  buildLetterTiles,
  completeComposeTask,
  createComposeState,
  currentComposeTask,
  HINT_GAP,
  letterRemaining,
} from './compose';
import type { WordRecord } from './types';

const baseWords: WordRecord[] = dictionary.slice(0, 5).map((entry) => ({
  ...entry,
  status: 'difficult',
  difficultAt: 1,
  reviewStage: 0,
  reviewDueAt: null,
}));

function sequenceRandom(values: number[]): () => number {
  let index = 0;
  return () => {
    const value = values[index % values.length] ?? 0;
    index += 1;
    return value;
  };
}

describe('createComposeState', () => {
  test('перемешивает слова, все засчитываются, filled = 0', () => {
    const state = createComposeState(baseWords, () => 0);
    expect(state.tasks).toHaveLength(baseWords.length);
    expect(state.tasks.every((task) => task.countsSegment)).toBe(true);
    expect(state.filled).toBe(0);
    expect(new Set(state.tasks.map((task) => task.word.id)).size).toBe(
      baseWords.length,
    );
  });
});

describe('completeComposeTask', () => {
  test('без подсказки карточка уходит из очереди и заполняет сегмент', () => {
    const state = createComposeState(baseWords, () => 0);
    const first = currentComposeTask(state)!;
    const next = completeComposeTask(state, false);
    expect(next.filled).toBe(1);
    expect(next.tasks).toHaveLength(baseWords.length - 1);
    expect(currentComposeTask(next)?.word.id).not.toBe(first.word.id);
  });

  test('после подсказки слово возвращается через HINT_GAP карточек, повтор без сегмента', () => {
    const state = createComposeState(baseWords, () => 0);
    const first = currentComposeTask(state)!;
    const afterHint = completeComposeTask(state, true);

    expect(afterHint.filled).toBe(1);
    expect(afterHint.tasks).toHaveLength(baseWords.length);
    expect(afterHint.tasks.map((task) => task.word.id)).toEqual([
      ...state.tasks.slice(1, 1 + HINT_GAP).map((task) => task.word.id),
      first.word.id,
      ...state.tasks.slice(1 + HINT_GAP).map((task) => task.word.id),
    ]);
    const repeat = afterHint.tasks[HINT_GAP]!;
    expect(repeat.word.id).toBe(first.word.id);
    expect(repeat.countsSegment).toBe(false);
    expect(repeat.id).not.toBe(first.id);
  });

  test('если карточек меньше HINT_GAP, повтор ставится в конец', () => {
    const state = createComposeState(baseWords.slice(0, 2), () => 0);
    const first = currentComposeTask(state)!;
    const afterHint = completeComposeTask(state, true);
    expect(afterHint.tasks.map((task) => task.word.id)).toEqual([
      state.tasks[1]!.word.id,
      first.word.id,
    ]);
    expect(afterHint.tasks[1]!.countsSegment).toBe(false);
  });

  test('повтор с подсказкой снова возвращается, повтор без подсказки не добавляет сегмент', () => {
    const state = createComposeState(baseWords.slice(0, 2), () => 0);
    const first = currentComposeTask(state)!;
    const withRepeat = completeComposeTask(state, true);
    const second = currentComposeTask(withRepeat)!;
    const afterSecond = completeComposeTask(withRepeat, false);
    expect(currentComposeTask(afterSecond)?.word.id).toBe(first.word.id);
    expect(afterSecond.filled).toBe(2);

    const repeatTask = currentComposeTask(afterSecond)!;
    expect(repeatTask.countsSegment).toBe(false);
    const afterRepeatHint = completeComposeTask(afterSecond, true);
    expect(afterRepeatHint.filled).toBe(2);
    const afterRepeatClean = completeComposeTask(afterSecond, false);
    expect(afterRepeatClean.filled).toBe(2);
    expect(afterRepeatClean.tasks).toHaveLength(0);
    expect(second.word.id).toBeDefined();
  });
});

describe('buildLetterTiles', () => {
  test('одна плитка на букву, count = число вхождений', () => {
    const tiles = buildLetterTiles('obligation', sequenceRandom([0.1, 0.7, 0.3]));
    expect(tiles).toHaveLength(8);
    const o = tiles.find((tile) => tile.char === 'o');
    const i = tiles.find((tile) => tile.char === 'i');
    expect(o?.count).toBe(2);
    expect(i?.count).toBe(2);
    expect(tiles.filter((tile) => tile.char === 'o')).toHaveLength(1);
    expect(tiles.reduce((sum, tile) => sum + tile.count, 0)).toBe(
      'obligation'.length,
    );
  });

  test('порядок уникальных букв перемешан и отличается от исходного', () => {
    for (const word of ['house', 'obligation', 'see', 'a']) {
      const tiles = buildLetterTiles(word, sequenceRandom([0.1, 0.7, 0.3]));
      const unique = [...new Set(word.split(''))];
      expect(tiles.map((tile) => tile.char).sort()).toEqual([...unique].sort());
      if (unique.length > 1) {
        expect(tiles.map((tile) => tile.char).join('')).not.toBe(unique.join(''));
      }
    }
  });
});

describe('letterRemaining', () => {
  test('уменьшается с каждым использованием и не уходит в минус', () => {
    const tiles = buildLetterTiles('book', () => 0);
    const o = tiles.find((tile) => tile.char === 'o')!;
    expect(letterRemaining(o, [])).toBe(2);
    expect(letterRemaining(o, ['o'])).toBe(1);
    expect(letterRemaining(o, ['o', 'o'])).toBe(0);
    expect(letterRemaining(o, ['o', 'o', 'o'])).toBe(0);
  });
});

describe('applyHint', () => {
  test('добавляет следующую правильную букву', () => {
    const tiles = buildLetterTiles('house', () => 0);
    expect(applyHint('house', [], tiles)).toEqual(['h']);
    expect(applyHint('house', ['h', 'o'], tiles)).toEqual(['h', 'o', 'u']);
  });

  test('сбрасывает неверный хвост и подставляет следующую букву', () => {
    const tiles = buildLetterTiles('house', () => 0);
    expect(applyHint('house', ['h', 'u'], tiles)).toEqual(['h', 'o']);
  });

  test('не подставляет букву сверх длины слова', () => {
    const tiles = buildLetterTiles('house', () => 0);
    expect(applyHint('house', ['h', 'o', 'u', 's', 'e'], tiles)).toEqual([
      'h',
      'o',
      'u',
      's',
      'e',
    ]);
  });

  test('учитывает оставшееся количество повторяющейся буквы', () => {
    const tiles = buildLetterTiles('book', () => 0);
    expect(applyHint('book', ['b', 'o'], tiles)).toEqual(['b', 'o', 'o']);
    expect(applyHint('book', ['b', 'o', 'o'], tiles)).toEqual(['b', 'o', 'o', 'k']);
  });
});
