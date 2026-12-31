import { describe, expect, test } from 'bun:test';

import { dictionary } from '../data/dictionary';
import {
  applyHint,
  completeComposeTask,
  createComposeState,
  currentComposeTask,
  HINT_GAP,
  shuffleLetters,
} from './compose';
import type { WordRecord } from './types';

const baseWords: WordRecord[] = dictionary.slice(0, 5).map((entry) => ({
  ...entry,
  status: 'difficult',
  difficultAt: 1,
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
    // [w2, w3, w1(repeat), w4, w5]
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
    // filled не вырос за повтор
    expect(afterRepeatHint.filled).toBe(2);
    const afterRepeatClean = completeComposeTask(afterSecond, false);
    expect(afterRepeatClean.filled).toBe(2);
    expect(afterRepeatClean.tasks).toHaveLength(0);
    expect(second.word.id).toBeDefined();
  });
});

describe('shuffleLetters', () => {
  test('сохраняет все буквы и старается отличаться от исходного порядка', () => {
    for (const word of ['house', 'obligation', 'see', 'a']) {
      const letters = shuffleLetters(word, sequenceRandom([0.1, 0.7, 0.3]));
      expect(letters.join('')).not.toBe(
        word.length > 1 && word !== 'aa' ? word : '',
      );
      expect([...letters].sort().join('')).toBe([...word].sort().join(''));
    }
  });

  test('слово из одинаковых букв остаётся как есть', () => {
    expect(shuffleLetters('aaa', sequenceRandom([0.5])).join('')).toBe('aaa');
  });
});

describe('applyHint', () => {
  test('добавляет следующую правильную букву', () => {
    const letters = ['o', 'h', 'u', 's', 'e'];
    expect(applyHint('house', [], letters)).toEqual([1]);
    expect(applyHint('house', [1, 0], letters)).toEqual([1, 0, 2]);
  });

  test('сбрасывает неверный хвост и подставляет следующую букву', () => {
    const letters = ['o', 'h', 'u', 's', 'e'];
    expect(applyHint('house', [1, 2], letters)).toEqual([1, 0]);
  });

  test('не подставляет букву сверх длины слова', () => {
    const letters = ['e', 's', 'u', 'o', 'h'];
    expect(applyHint('house', [4, 3, 2, 1, 0], letters)).toEqual([4, 3, 2, 1, 0]);
  });
});
