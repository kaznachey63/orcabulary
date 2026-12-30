import { dictionary } from '../data/dictionary';
import type { Answer, ReviewEvent, WordRecord } from '../domain/types';
import type { LearningRepository } from './types';

/**
 * In-memory реализация репозитория — для тестов и отладки без SQLite.
 */
export function createMemoryRepository(
  entries: readonly WordRecord[] = dictionary.map((entry) => ({
    ...entry,
    status: 'new',
    difficultAt: null,
  })),
): LearningRepository {
  let words: WordRecord[] = entries.map((entry) => ({ ...entry }));
  const events: ReviewEvent[] = [];
  let eventCounter = 0;

  return {
    async init(): Promise<void> {
      // nothing to do
    },

    async getWords(): Promise<WordRecord[]> {
      return words.map((word) => ({ ...word }));
    },

    async getDifficultWordIds(): Promise<string[]> {
      return words
        .filter((word) => word.status === 'difficult')
        .sort((a, b) => (a.difficultAt ?? 0) - (b.difficultAt ?? 0))
        .map((word) => word.id);
    },

    async recordAnswer(wordId: string, answer: Answer): Promise<void> {
      const now = Date.now();
      words = words.map((word) => {
        if (word.id !== wordId) return word;
        if (answer === 'remember') {
          return { ...word, status: 'learned', difficultAt: null };
        }
        if (word.status === 'difficult') return word;
        return { ...word, status: 'difficult', difficultAt: now };
      });

      eventCounter += 1;
      events.push({
        id: `mem-evt-${eventCounter}`,
        wordId,
        answer,
        createdAt: now,
      });
    },

    async markWordsLearned(wordIds: readonly string[]): Promise<void> {
      const ids = new Set(wordIds);
      words = words.map((word) =>
        ids.has(word.id)
          ? { ...word, status: 'learned', difficultAt: null }
          : word,
      );
    },

    async getReviewEvents(): Promise<ReviewEvent[]> {
      return events.map((event) => ({ ...event }));
    },
  };
}
