import { dictionary } from '../data/dictionary';
import { DEFAULT_SETTINGS } from '../domain/types';
import type {
  Answer,
  AppSettings,
  DailyStats,
  RepetitionSession,
  RepetitionStage,
  ReviewEvent,
  WordRecord,
} from '../domain/types';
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
  let session: RepetitionSession | null = null;
  let settings: AppSettings = { ...DEFAULT_SETTINGS };
  const dailyStats = new Map<string, DailyStats>();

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

    async getRepetitionSession(): Promise<RepetitionSession | null> {
      return session ? { stage: session.stage, wordIds: [...session.wordIds] } : null;
    },

    async saveRepetitionSession(
      stage: RepetitionStage,
      wordIds: readonly string[],
    ): Promise<void> {
      session = { stage, wordIds: [...wordIds] };
    },

    async clearRepetitionSession(): Promise<void> {
      session = null;
    },

    async getSettings(): Promise<AppSettings> {
      return { ...settings };
    },

    async saveSettings(next: AppSettings): Promise<void> {
      settings = { ...next };
    },

    async getDailyStats(date: string): Promise<DailyStats> {
      return (
        dailyStats.get(date) ?? {
          date,
          cards: 0,
          learningSeconds: 0,
          goalAlertShown: false,
        }
      );
    },

    async addDailyCards(date: string, count: number): Promise<DailyStats> {
      const current = await this.getDailyStats(date);
      const next: DailyStats = {
        ...current,
        cards: current.cards + Math.max(0, Math.floor(count)),
      };
      dailyStats.set(date, next);
      return { ...next };
    },

    async addLearningSeconds(date: string, seconds: number): Promise<void> {
      if (seconds <= 0) return;
      const current = await this.getDailyStats(date);
      dailyStats.set(date, {
        ...current,
        learningSeconds: current.learningSeconds + Math.floor(seconds),
      });
    },

    async markGoalAlertShown(date: string): Promise<void> {
      const current = await this.getDailyStats(date);
      dailyStats.set(date, { ...current, goalAlertShown: true });
    },

    async getTotalLearningSeconds(): Promise<number> {
      let total = 0;
      for (const stats of dailyStats.values()) {
        total += stats.learningSeconds;
      }
      return total;
    },
  };
}
