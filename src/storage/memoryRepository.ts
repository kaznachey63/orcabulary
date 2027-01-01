import { dictionary } from '../data/dictionary';
import { normalizeSelectedCollections } from '../domain/collections';
import { initialReviewDueAt, nextReviewAfterRemember } from '../domain/srs';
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
    examples: [...(entry.examples ?? [])],
    status: 'new',
    difficultAt: null,
    reviewStage: 0,
    reviewDueAt: null,
  })),
): LearningRepository {
  let words: WordRecord[] = entries.map((entry) => ({ ...entry }));
  const events: ReviewEvent[] = [];
  let eventCounter = 0;
  let session: RepetitionSession | null = null;
  function cloneSettings(value: AppSettings): AppSettings {
    return { ...value, selectedCollections: [...value.selectedCollections] };
  }
  let settings: AppSettings = cloneSettings(DEFAULT_SETTINGS);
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
      const dueAt = initialReviewDueAt(now);
      words = words.map((word) => {
        if (word.id !== wordId) return word;
        if (answer === 'remember') {
          return {
            ...word,
            status: 'learned',
            difficultAt: null,
            reviewStage: 0,
            reviewDueAt: dueAt,
          };
        }
        if (word.status === 'difficult') return word;
        return {
          ...word,
          status: 'difficult',
          difficultAt: now,
          reviewStage: 0,
          reviewDueAt: null,
        };
      });

      eventCounter += 1;
      events.push({
        id: `mem-evt-${eventCounter}`,
        wordId,
        answer,
        createdAt: now,
      });
    },

    async recordReviewAnswer(wordId: string, answer: Answer): Promise<void> {
      const now = Date.now();
      words = words.map((word) => {
        if (word.id !== wordId) return word;
        if (answer === 'remember') {
          const schedule = nextReviewAfterRemember(word.reviewStage, now);
          return {
            ...word,
            status: 'learned',
            difficultAt: null,
            reviewStage: schedule.stage,
            reviewDueAt: schedule.dueAt,
          };
        }
        return {
          ...word,
          status: 'difficult',
          difficultAt: now,
          reviewStage: 0,
          reviewDueAt: null,
        };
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
      const dueAt = initialReviewDueAt();
      words = words.map((word) =>
        ids.has(word.id)
          ? {
              ...word,
              status: 'learned',
              difficultAt: null,
              reviewStage: 0,
              reviewDueAt: dueAt,
            }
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
      return cloneSettings(settings);
    },

    async saveSettings(next: AppSettings): Promise<void> {
      settings = {
        ...next,
        selectedCollections: normalizeSelectedCollections(next.selectedCollections),
      };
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

    async exportProgress(): Promise<string> {
      return JSON.stringify({
        format: 'orcabulary-progress',
        version: 1,
        exportedAt: Date.now(),
        word_progress: words
          .filter((word) => word.status !== 'new')
          .map((word) => ({
            word_id: word.id,
            status: word.status,
            difficult_at: word.difficultAt,
            learned_at: null,
            updated_at: Date.now(),
            review_stage: word.reviewStage,
            review_due_at: word.reviewDueAt,
            last_reviewed_at: null,
          })),
        review_events: events.map((event) => ({
          id: event.id,
          word_id: event.wordId,
          answer: event.answer,
          created_at: event.createdAt,
        })),
        daily_stats: [...dailyStats.values()].map((stats) => ({
          date: stats.date,
          cards: stats.cards,
          learning_seconds: stats.learningSeconds,
          goal_alert_shown: stats.goalAlertShown ? 1 : 0,
        })),
        repetition_session: session,
      });
    },

    async importProgress(json: string): Promise<void> {
      let parsed: unknown;
      try {
        parsed = JSON.parse(json);
      } catch {
        throw new Error('INVALID_PROGRESS_FILE');
      }
      if (
        typeof parsed !== 'object' ||
        parsed === null ||
        (parsed as { format?: unknown }).format !== 'orcabulary-progress'
      ) {
        throw new Error('INVALID_PROGRESS_FILE');
      }
      const data = parsed as {
        word_progress?: {
          word_id?: unknown;
          status?: unknown;
          difficult_at?: unknown;
          review_stage?: unknown;
          review_due_at?: unknown;
        }[];
        review_events?: { id?: unknown; word_id?: unknown; answer?: unknown; created_at?: unknown }[];
        daily_stats?: {
          date?: unknown;
          cards?: unknown;
          learning_seconds?: unknown;
          goal_alert_shown?: unknown;
        }[];
        repetition_session?: { stage?: unknown; word_ids?: unknown } | null;
      };
      if (
        !Array.isArray(data.word_progress) ||
        !Array.isArray(data.review_events) ||
        !Array.isArray(data.daily_stats)
      ) {
        throw new Error('INVALID_PROGRESS_FILE');
      }

      const byId = new Map(words.map((word) => [word.id, { ...word }]));
      const progressById = new Map(
        data.word_progress
          .filter(
            (row) =>
              typeof row.word_id === 'string' &&
              (row.status === 'difficult' || row.status === 'learned'),
          )
          .map((row) => [
            row.word_id as string,
            {
              status: row.status as WordRecord['status'],
              difficultAt: typeof row.difficult_at === 'number' ? row.difficult_at : null,
              reviewStage: typeof row.review_stage === 'number' ? row.review_stage : 0,
              reviewDueAt:
                typeof row.review_due_at === 'number'
                  ? row.review_due_at
                  : row.status === 'learned'
                    ? initialReviewDueAt()
                    : null,
            },
          ]),
      );
      words = words.map((word) => {
        const progress = progressById.get(word.id);
        return progress
          ? {
              ...word,
              status: progress.status,
              difficultAt: progress.difficultAt,
              reviewStage: progress.reviewStage,
              reviewDueAt: progress.reviewDueAt,
            }
          : {
              ...word,
              status: 'new',
              difficultAt: null,
              reviewStage: 0,
              reviewDueAt: null,
            };
      });
      void byId;

      events.length = 0;
      for (const row of data.review_events) {
        if (
          typeof row.id === 'string' &&
          typeof row.word_id === 'string' &&
          (row.answer === 'remember' || row.answer === 'forget') &&
          typeof row.created_at === 'number'
        ) {
          events.push({
            id: row.id,
            wordId: row.word_id,
            answer: row.answer,
            createdAt: row.created_at,
          });
        }
      }

      dailyStats.clear();
      for (const row of data.daily_stats) {
        if (typeof row.date !== 'string') continue;
        dailyStats.set(row.date, {
          date: row.date,
          cards: typeof row.cards === 'number' ? row.cards : 0,
          learningSeconds:
            typeof row.learning_seconds === 'number' ? row.learning_seconds : 0,
          goalAlertShown: Boolean(row.goal_alert_shown),
        });
      }

      const rawSession = data.repetition_session;
      if (
        rawSession &&
        (rawSession.stage === 'memorize' ||
          rawSession.stage === 'quiz' ||
          rawSession.stage === 'compose' ||
          rawSession.stage === 'type') &&
        typeof rawSession.word_ids === 'string'
      ) {
        try {
          const ids: unknown = JSON.parse(rawSession.word_ids);
          session = Array.isArray(ids)
            ? {
                stage: rawSession.stage as RepetitionStage,
                wordIds: ids.filter((id): id is string => typeof id === 'string'),
              }
            : null;
        } catch {
          session = null;
        }
      } else {
        session = null;
      }
    },

    async resetProgress(): Promise<void> {
      words = words.map((word) => ({
        ...word,
        examples: [...dictionary.find((entry) => entry.id === word.id)?.examples ?? word.examples],
        status: 'new',
        difficultAt: null,
        reviewStage: 0,
        reviewDueAt: null,
      }));
      events.length = 0;
      dailyStats.clear();
      session = null;
    },
  };
}
