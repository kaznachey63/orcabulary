import { describe, expect, test } from 'bun:test';

import { dictionary } from '../data/dictionary';
import { createMemoryRepository } from './memoryRepository';

describe('repetition session in memory repository', () => {
  test('по умолчанию сессии нет', async () => {
    const repo = createMemoryRepository();
    expect(await repo.getRepetitionSession()).toBeNull();
  });

  test('сохранение, перезапись и очистка сессии', async () => {
    const repo = createMemoryRepository();
    const ids = dictionary.slice(0, 5).map((entry) => entry.id);
    await repo.saveRepetitionSession('memorize', ids);
    expect(await repo.getRepetitionSession()).toEqual({
      stage: 'memorize',
      wordIds: ids,
    });

    await repo.saveRepetitionSession('compose', ids);
    expect(await repo.getRepetitionSession()).toEqual({
      stage: 'compose',
      wordIds: ids,
    });

    await repo.clearRepetitionSession();
    expect(await repo.getRepetitionSession()).toBeNull();
  });
});
