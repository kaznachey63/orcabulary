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

describe('settings and daily stats in memory repository', () => {
  test('настройки по умолчанию и сохранение', async () => {
    const repo = createMemoryRepository();
    const defaults = await repo.getSettings();
    expect(defaults.repetitionSize).toBe(5);
    expect(defaults.dailyGoal).toBe(15);
    await repo.saveSettings({ language: 'en', repetitionSize: 7, dailyGoal: 10 });
    expect(await repo.getSettings()).toEqual({
      language: 'en',
      repetitionSize: 7,
      dailyGoal: 10,
    });
  });

  test('карточки и время за день суммируются', async () => {
    const repo = createMemoryRepository();
    expect((await repo.getDailyStats('2026-12-31')).cards).toBe(0);
    await repo.addDailyCards('2026-12-31', 5);
    const after = await repo.addDailyCards('2026-12-31', 3);
    expect(after.cards).toBe(8);
    await repo.addLearningSeconds('2026-12-31', 60);
    await repo.addLearningSeconds('2026-12-31', 30);
    expect((await repo.getDailyStats('2026-12-31')).learningSeconds).toBe(90);
    expect((await repo.getDailyStats('2027-01-01')).cards).toBe(0);
    await repo.markGoalAlertShown('2026-12-31');
    expect((await repo.getDailyStats('2026-12-31')).goalAlertShown).toBe(true);
    expect(await repo.getTotalLearningSeconds()).toBe(90);
  });
});
