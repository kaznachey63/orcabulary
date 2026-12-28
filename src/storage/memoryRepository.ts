import { dictionary } from '../data/dictionary';
import type { WordRecord } from '../domain/types';
import type { LearningRepository } from './types';

/**
 * In-memory реализация репозитория — для тестов и отладки без SQLite.
 */
export function createMemoryRepository(
  entries: readonly WordRecord[] = dictionary.map((entry) => ({
    ...entry,
    learned: false,
  })),
): LearningRepository {
  let words: WordRecord[] = entries.map((entry) => ({ ...entry }));
  const difficultIds: number[] = [];

  return {
    async init(): Promise<void> {
      // nothing to do
    },

    async getWords(): Promise<WordRecord[]> {
      return words.map((word) => ({ ...word }));
    },

    async getDifficultWordIds(): Promise<number[]> {
      return [...difficultIds];
    },

    async markLearned(wordId: number): Promise<void> {
      words = words.map((word) =>
        word.id === wordId ? { ...word, learned: true } : word,
      );
    },

    async addDifficultWord(wordId: number): Promise<number> {
      if (!difficultIds.includes(wordId)) {
        difficultIds.push(wordId);
      }
      return difficultIds.length;
    },
  };
}
