import { randomUUID } from 'expo-crypto';
import * as SQLite from 'expo-sqlite';

import { dictionary } from '../data/dictionary';
import type { WordExample } from '../domain/types';
import { normalizeSelectedCollections } from '../domain/collections';
import { initialReviewDueAt, nextReviewAfterRemember } from '../domain/srs';
import { DEFAULT_SETTINGS } from '../domain/types';
import type {
  Answer,
  AppSettings,
  DailyStats,
  PartOfSpeech,
  RepetitionSession,
  RepetitionStage,
  ReviewEvent,
  WordRecord,
} from '../domain/types';
import type { LearningRepository } from './types';
import { runMigrations } from './migrations';

const DB_NAME = 'orcabulary.db';

interface WordRow {
  examples: string | null;
  id: string;
  key: string | null;
  semantic_group: string;
  english: string;
  transcription: string;
  russian: string;
  part_of_speech: string;
  status: string;
  difficult_at: number | null;
  review_stage: number;
  review_due_at: number | null;
}

interface IdRow {
  word_id: string;
}

interface EventRow {
  id: string;
  word_id: string;
  answer: string;
  created_at: number;
}

interface SessionRow {
  stage: string;
  word_ids: string;
}

interface SettingRow {
  key: string;
  value: string;
}

interface DailyStatsRow {
  date: string;
  cards: number;
  learning_seconds: number;
  goal_alert_shown: number;
}

function parseExamples(raw: string | null): WordExample[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is { russian: string; english: string } =>
          typeof item === 'object' &&
          item !== null &&
          typeof (item as { russian?: unknown }).russian === 'string' &&
          typeof (item as { english?: unknown }).english === 'string',
      )
      .map((item) => ({ russian: item.russian, english: item.english }));
  } catch {
    return [];
  }
}

export function createSqliteRepository(): LearningRepository {
  let db: SQLite.SQLiteDatabase | null = null;

  async function getDb(): Promise<SQLite.SQLiteDatabase> {
    if (!db) {
      db = await SQLite.openDatabaseAsync(DB_NAME);
    }
    return db;
  }

  return {
    async init(): Promise<void> {
      const database = await getDb();
      await database.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

      await runMigrations(database);

      // Контент словаря доливаем/обновляем, прогресс пользователя не трогаем.
      await database.withTransactionAsync(async () => {
        for (const [index, entry] of dictionary.entries()) {
          await database.runAsync(
            `INSERT INTO words (id, key, position, semantic_group, english, transcription, russian, part_of_speech, examples)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
             ON CONFLICT(key) DO UPDATE SET
               position = excluded.position,
               semantic_group = excluded.semantic_group,
               english = excluded.english,
               transcription = excluded.transcription,
               russian = excluded.russian,
               part_of_speech = excluded.part_of_speech,
               examples = excluded.examples`,
            [
              entry.id,
              entry.key,
              index,
              entry.group,
              entry.english,
              entry.transcription,
              entry.russian,
              entry.partOfSpeech,
              JSON.stringify(entry.examples),
            ],
          );
        }
      });
    },

    async getWords(): Promise<WordRecord[]> {
      const database = await getDb();
      const rows = await database.getAllAsync<WordRow>(
        `SELECT w.examples, w.id, w.key, w.semantic_group, w.english, w.transcription, w.russian, w.part_of_speech,
                COALESCE(p.status, 'new') AS status,
                p.difficult_at AS difficult_at,
                COALESCE(p.review_stage, 0) AS review_stage,
                p.review_due_at AS review_due_at
         FROM words w
         LEFT JOIN word_progress p ON p.word_id = w.id
         ORDER BY w.position ASC`,
      );
      return rows.map((row) => ({
        id: row.id,
        key: row.key,
        group: row.semantic_group,
        english: row.english,
        transcription: row.transcription,
        russian: row.russian,
        partOfSpeech: row.part_of_speech as PartOfSpeech,
        examples: parseExamples(row.examples),
        status: row.status as WordRecord['status'],
        difficultAt: row.difficult_at,
        reviewStage: row.review_stage,
        reviewDueAt: row.review_due_at,
      }));
    },

    async getDifficultWordIds(): Promise<string[]> {
      const database = await getDb();
      const rows = await database.getAllAsync<IdRow>(
        `SELECT word_id FROM word_progress
         WHERE status = 'difficult'
         ORDER BY difficult_at ASC, word_id ASC`,
      );
      return rows.map((row) => row.word_id);
    },

    async recordAnswer(wordId: string, answer: Answer): Promise<void> {
      const database = await getDb();
      const now = Date.now();
      const dueAt = initialReviewDueAt(now);

      await database.withTransactionAsync(async () => {
        if (answer === 'remember') {
          await database.runAsync(
            `INSERT INTO word_progress
               (word_id, status, difficult_at, learned_at, updated_at, review_stage, review_due_at, last_reviewed_at)
             VALUES (?, 'learned', NULL, ?, ?, 0, ?, ?)
             ON CONFLICT(word_id) DO UPDATE SET
               status = 'learned',
               difficult_at = NULL,
               learned_at = excluded.learned_at,
               updated_at = excluded.updated_at,
               review_stage = 0,
               review_due_at = excluded.review_due_at,
               last_reviewed_at = excluded.last_reviewed_at`,
            [wordId, now, now, dueAt, now],
          );
        } else {
          await database.runAsync(
            `INSERT INTO word_progress
               (word_id, status, difficult_at, learned_at, updated_at, review_stage, review_due_at, last_reviewed_at)
             VALUES (?, 'difficult', ?, NULL, ?, 0, NULL, NULL)
             ON CONFLICT(word_id) DO UPDATE SET
               status = 'difficult',
               difficult_at = CASE
                 WHEN word_progress.status = 'difficult' THEN word_progress.difficult_at
                 ELSE excluded.difficult_at
               END,
               updated_at = excluded.updated_at,
               review_stage = 0,
               review_due_at = NULL`,
            [wordId, now, now],
          );
        }

        await database.runAsync(
          `INSERT INTO review_events (id, word_id, answer, created_at)
           VALUES (?, ?, ?, ?)`,
          [randomUUID(), wordId, answer, now],
        );
      });
    },

    async recordReviewAnswer(wordId: string, answer: Answer): Promise<void> {
      const database = await getDb();
      const now = Date.now();

      await database.withTransactionAsync(async () => {
        const row = await database.getFirstAsync<{ review_stage: number | null }>(
          `SELECT review_stage FROM word_progress WHERE word_id = ?`,
          [wordId],
        );
        if (answer === 'remember') {
          const schedule = nextReviewAfterRemember(row?.review_stage ?? 0, now);
          await database.runAsync(
            `INSERT INTO word_progress
               (word_id, status, difficult_at, learned_at, updated_at, review_stage, review_due_at, last_reviewed_at)
             VALUES (?, 'learned', NULL, ?, ?, ?, ?, ?)
             ON CONFLICT(word_id) DO UPDATE SET
               status = 'learned',
               difficult_at = NULL,
               learned_at = COALESCE(word_progress.learned_at, excluded.learned_at),
               updated_at = excluded.updated_at,
               review_stage = excluded.review_stage,
               review_due_at = excluded.review_due_at,
               last_reviewed_at = excluded.last_reviewed_at`,
            [wordId, now, now, schedule.stage, schedule.dueAt, now],
          );
        } else {
          await database.runAsync(
            `INSERT INTO word_progress
               (word_id, status, difficult_at, learned_at, updated_at, review_stage, review_due_at, last_reviewed_at)
             VALUES (?, 'difficult', ?, NULL, ?, 0, NULL, ?)
             ON CONFLICT(word_id) DO UPDATE SET
               status = 'difficult',
               difficult_at = excluded.difficult_at,
               updated_at = excluded.updated_at,
               review_stage = 0,
               review_due_at = NULL,
               last_reviewed_at = excluded.last_reviewed_at`,
            [wordId, now, now, now],
          );
        }

        await database.runAsync(
          `INSERT INTO review_events (id, word_id, answer, created_at)
           VALUES (?, ?, ?, ?)`,
          [randomUUID(), wordId, answer, now],
        );
      });
    },

    async markWordsLearned(wordIds: readonly string[]): Promise<void> {
      if (wordIds.length === 0) return;
      const database = await getDb();
      const now = Date.now();
      const dueAt = initialReviewDueAt(now);

      await database.withTransactionAsync(async () => {
        for (const wordId of wordIds) {
          await database.runAsync(
            `INSERT INTO word_progress
               (word_id, status, difficult_at, learned_at, updated_at, review_stage, review_due_at, last_reviewed_at)
             VALUES (?, 'learned', NULL, ?, ?, 0, ?, ?)
             ON CONFLICT(word_id) DO UPDATE SET
               status = 'learned',
               difficult_at = NULL,
               learned_at = excluded.learned_at,
               updated_at = excluded.updated_at,
               review_stage = 0,
               review_due_at = excluded.review_due_at,
               last_reviewed_at = excluded.last_reviewed_at`,
            [wordId, now, now, dueAt, now],
          );
        }
      });
    },

    async getReviewEvents(): Promise<ReviewEvent[]> {
      const database = await getDb();
      const rows = await database.getAllAsync<EventRow>(
        `SELECT id, word_id, answer, created_at
         FROM review_events
         ORDER BY created_at ASC, id ASC`,
      );
      return rows.map((row) => ({
        id: row.id,
        wordId: row.word_id,
        answer: row.answer as Answer,
        createdAt: row.created_at,
      }));
    },

    async getRepetitionSession(): Promise<RepetitionSession | null> {
      const database = await getDb();
      const row = await database.getFirstAsync<SessionRow>(
        `SELECT stage, word_ids FROM repetition_session WHERE id = 1`,
      );
      if (!row) return null;
      try {
        const parsed: unknown = JSON.parse(row.word_ids);
        if (!Array.isArray(parsed)) return null;
        const wordIds = parsed.filter(
          (value): value is string => typeof value === 'string',
        );
        return { stage: row.stage as RepetitionStage, wordIds };
      } catch (error) {
        console.error('[sqliteRepository] bad repetition session', error);
        return null;
      }
    },

    async saveRepetitionSession(
      stage: RepetitionStage,
      wordIds: readonly string[],
    ): Promise<void> {
      const database = await getDb();
      await database.runAsync(
        `INSERT INTO repetition_session (id, stage, word_ids, updated_at)
         VALUES (1, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           stage = excluded.stage,
           word_ids = excluded.word_ids,
           updated_at = excluded.updated_at`,
        [stage, JSON.stringify(wordIds), Date.now()],
      );
    },

    async clearRepetitionSession(): Promise<void> {
      const database = await getDb();
      await database.runAsync(`DELETE FROM repetition_session WHERE id = 1`);
    },

    async getSettings(): Promise<AppSettings> {
      const database = await getDb();
      const rows = await database.getAllAsync<SettingRow>(
        `SELECT key, value FROM app_settings`,
      );
      const map = new Map(rows.map((row) => [row.key, row.value]));
      const language = map.get('language');
      const repetitionSize = Number(map.get('repetitionSize'));
      const dailyGoal = Number(map.get('dailyGoal'));
      const theme = map.get('theme');
      const selectedRaw = map.get('selectedCollections');
      let selectedCollections = normalizeSelectedCollections(undefined);
      if (selectedRaw !== undefined) {
        try {
          selectedCollections = normalizeSelectedCollections(JSON.parse(selectedRaw));
        } catch {
          selectedCollections = normalizeSelectedCollections(undefined);
        }
      }

      return {
        language:
          language === 'ru' || language === 'en'
            ? language
            : DEFAULT_SETTINGS.language,
        repetitionSize:
          Number.isFinite(repetitionSize) && repetitionSize > 0
            ? repetitionSize
            : DEFAULT_SETTINGS.repetitionSize,
        dailyGoal:
          Number.isFinite(dailyGoal) && dailyGoal > 0
            ? dailyGoal
            : DEFAULT_SETTINGS.dailyGoal,
        theme:
          theme === 'system' || theme === 'light' || theme === 'dark'
            ? theme
            : DEFAULT_SETTINGS.theme,
        selectedCollections,
      };
    },

    async saveSettings(settings: AppSettings): Promise<void> {
      const database = await getDb();
      const entries: [string, string][] = [
        ['language', settings.language],
        ['repetitionSize', String(settings.repetitionSize)],
        ['dailyGoal', String(settings.dailyGoal)],
        ['theme', settings.theme],
        [
          'selectedCollections',
          JSON.stringify(normalizeSelectedCollections(settings.selectedCollections)),
        ],
      ];
      await database.withTransactionAsync(async () => {
        for (const [key, value] of entries) {
          await database.runAsync(
            `INSERT INTO app_settings (key, value) VALUES (?, ?)
             ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
            [key, value],
          );
        }
      });
    },

    async getDailyStats(date: string): Promise<DailyStats> {
      const database = await getDb();
      const row = await database.getFirstAsync<DailyStatsRow>(
        `SELECT date, cards, learning_seconds, goal_alert_shown
         FROM daily_stats WHERE date = ?`,
        [date],
      );
      if (!row) {
        return {
          date,
          cards: 0,
          learningSeconds: 0,
          goalAlertShown: false,
        };
      }
      return {
        date: row.date,
        cards: row.cards,
        learningSeconds: row.learning_seconds,
        goalAlertShown: row.goal_alert_shown !== 0,
      };
    },

    async addDailyCards(date: string, count: number): Promise<DailyStats> {
      const database = await getDb();
      const delta = Math.max(0, Math.floor(count));
      await database.runAsync(
        `INSERT INTO daily_stats (date, cards, learning_seconds, goal_alert_shown)
         VALUES (?, ?, 0, 0)
         ON CONFLICT(date) DO UPDATE SET cards = cards + excluded.cards`,
        [date, delta],
      );
      return this.getDailyStats(date);
    },

    async addLearningSeconds(date: string, seconds: number): Promise<void> {
      const delta = Math.floor(seconds);
      if (delta <= 0) return;
      const database = await getDb();
      await database.runAsync(
        `INSERT INTO daily_stats (date, cards, learning_seconds, goal_alert_shown)
         VALUES (?, 0, ?, 0)
         ON CONFLICT(date) DO UPDATE SET learning_seconds = learning_seconds + excluded.learning_seconds`,
        [date, delta],
      );
    },

    async markGoalAlertShown(date: string): Promise<void> {
      const database = await getDb();
      await database.runAsync(
        `INSERT INTO daily_stats (date, cards, learning_seconds, goal_alert_shown)
         VALUES (?, 0, 0, 1)
         ON CONFLICT(date) DO UPDATE SET goal_alert_shown = 1`,
        [date],
      );
    },

    async getTotalLearningSeconds(): Promise<number> {
      const database = await getDb();
      const row = await database.getFirstAsync<{ total: number | null }>(
        `SELECT SUM(learning_seconds) AS total FROM daily_stats`,
      );
      return row?.total ?? 0;
    },

    async exportProgress(): Promise<string> {
      const database = await getDb();
      const [progress, events, stats, session] = await Promise.all([
        database.getAllAsync(`SELECT * FROM word_progress`),
        database.getAllAsync(`SELECT * FROM review_events`),
        database.getAllAsync(`SELECT * FROM daily_stats`),
        database.getFirstAsync(`SELECT stage, word_ids FROM repetition_session WHERE id = 1`),
      ]);
      return JSON.stringify(
        {
          format: 'orcabulary-progress',
          version: 1,
          exportedAt: Date.now(),
          word_progress: progress,
          review_events: events,
          daily_stats: stats,
          repetition_session: session ?? null,
        },
        null,
        2,
      );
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
        word_progress?: unknown[];
        review_events?: unknown[];
        daily_stats?: unknown[];
        repetition_session?: { stage?: unknown; word_ids?: unknown } | null;
      };
      if (
        !Array.isArray(data.word_progress) ||
        !Array.isArray(data.review_events) ||
        !Array.isArray(data.daily_stats)
      ) {
        throw new Error('INVALID_PROGRESS_FILE');
      }

      const progressRows = data.word_progress ?? [];
      const eventRows = data.review_events ?? [];
      const statsRows = data.daily_stats ?? [];
      const database = await getDb();
      await database.withTransactionAsync(async () => {
        await database.execAsync(`
          DELETE FROM word_progress;
          DELETE FROM review_events;
          DELETE FROM daily_stats;
          DELETE FROM repetition_session;
        `);

        for (const raw of progressRows) {
          const row = raw as Record<string, unknown>;
          if (
            typeof row.word_id !== 'string' ||
            typeof row.status !== 'string' ||
            typeof row.updated_at !== 'number'
          ) {
            continue;
          }
          const reviewDueAt =
            typeof row.review_due_at === 'number'
              ? row.review_due_at
              : row.status === 'learned'
                ? initialReviewDueAt()
                : null;
          await database.runAsync(
            `INSERT OR REPLACE INTO word_progress
               (word_id, status, difficult_at, learned_at, updated_at, review_stage, review_due_at, last_reviewed_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              row.word_id,
              row.status,
              typeof row.difficult_at === 'number' ? row.difficult_at : null,
              typeof row.learned_at === 'number' ? row.learned_at : null,
              row.updated_at,
              typeof row.review_stage === 'number' ? row.review_stage : 0,
              reviewDueAt,
              typeof row.last_reviewed_at === 'number' ? row.last_reviewed_at : null,
            ],
          );
        }

        for (const raw of eventRows) {
          const row = raw as Record<string, unknown>;
          if (
            typeof row.id !== 'string' ||
            typeof row.word_id !== 'string' ||
            typeof row.answer !== 'string' ||
            typeof row.created_at !== 'number'
          ) {
            continue;
          }
          await database.runAsync(
            `INSERT OR REPLACE INTO review_events (id, word_id, answer, created_at)
             VALUES (?, ?, ?, ?)`,
            [row.id, row.word_id, row.answer, row.created_at],
          );
        }

        for (const raw of statsRows) {
          const row = raw as Record<string, unknown>;
          if (typeof row.date !== 'string') continue;
          await database.runAsync(
            `INSERT OR REPLACE INTO daily_stats
               (date, cards, learning_seconds, goal_alert_shown)
             VALUES (?, ?, ?, ?)`,
            [
              row.date,
              typeof row.cards === 'number' ? row.cards : 0,
              typeof row.learning_seconds === 'number' ? row.learning_seconds : 0,
              row.goal_alert_shown ? 1 : 0,
            ],
          );
        }

        const session = data.repetition_session;
        if (
          session &&
          typeof session.stage === 'string' &&
          typeof session.word_ids === 'string'
        ) {
          await database.runAsync(
            `INSERT OR REPLACE INTO repetition_session (id, stage, word_ids, updated_at)
             VALUES (1, ?, ?, ?)`,
            [session.stage, session.word_ids, Date.now()],
          );
        }
      });
    },

    async resetProgress(): Promise<void> {
      const database = await getDb();
      await database.execAsync(`
        DELETE FROM review_events;
        DELETE FROM word_progress;
        DELETE FROM repetition_session;
        DELETE FROM daily_stats;
      `);
    },
  };
}
