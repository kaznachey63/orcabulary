import { randomUUID } from 'expo-crypto';
import * as SQLite from 'expo-sqlite';

import { dictionary } from '../data/dictionary';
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
  id: string;
  key: string | null;
  semantic_group: string;
  english: string;
  transcription: string;
  russian: string;
  part_of_speech: string;
  status: string;
  difficult_at: number | null;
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
            `INSERT INTO words (id, key, position, semantic_group, english, transcription, russian, part_of_speech)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)
             ON CONFLICT(key) DO UPDATE SET
               position = excluded.position,
               semantic_group = excluded.semantic_group,
               english = excluded.english,
               transcription = excluded.transcription,
               russian = excluded.russian,
               part_of_speech = excluded.part_of_speech`,
            [
              entry.id,
              entry.key,
              index,
              entry.group,
              entry.english,
              entry.transcription,
              entry.russian,
              entry.partOfSpeech,
            ],
          );
        }
      });
    },

    async getWords(): Promise<WordRecord[]> {
      const database = await getDb();
      const rows = await database.getAllAsync<WordRow>(
        `SELECT w.id, w.key, w.semantic_group, w.english, w.transcription, w.russian, w.part_of_speech,
                COALESCE(p.status, 'new') AS status,
                p.difficult_at AS difficult_at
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
        status: row.status as WordRecord['status'],
        difficultAt: row.difficult_at,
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

      await database.withTransactionAsync(async () => {
        if (answer === 'remember') {
          await database.runAsync(
            `INSERT INTO word_progress (word_id, status, difficult_at, learned_at, updated_at)
             VALUES (?, 'learned', NULL, ?, ?)
             ON CONFLICT(word_id) DO UPDATE SET
               status = 'learned',
               difficult_at = NULL,
               learned_at = excluded.learned_at,
               updated_at = excluded.updated_at`,
            [wordId, now, now],
          );
        } else {
          await database.runAsync(
            `INSERT INTO word_progress (word_id, status, difficult_at, learned_at, updated_at)
             VALUES (?, 'difficult', ?, NULL, ?)
             ON CONFLICT(word_id) DO UPDATE SET
               status = 'difficult',
               difficult_at = CASE
                 WHEN word_progress.status = 'difficult' THEN word_progress.difficult_at
                 ELSE excluded.difficult_at
               END,
               updated_at = excluded.updated_at`,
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

    async markWordsLearned(wordIds: readonly string[]): Promise<void> {
      if (wordIds.length === 0) return;
      const database = await getDb();
      const now = Date.now();

      await database.withTransactionAsync(async () => {
        for (const wordId of wordIds) {
          await database.runAsync(
            `INSERT INTO word_progress (word_id, status, difficult_at, learned_at, updated_at)
             VALUES (?, 'learned', NULL, ?, ?)
             ON CONFLICT(word_id) DO UPDATE SET
               status = 'learned',
               difficult_at = NULL,
               learned_at = excluded.learned_at,
               updated_at = excluded.updated_at`,
            [wordId, now, now],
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
      };
    },

    async saveSettings(settings: AppSettings): Promise<void> {
      const database = await getDb();
      const entries: [string, string][] = [
        ['language', settings.language],
        ['repetitionSize', String(settings.repetitionSize)],
        ['dailyGoal', String(settings.dailyGoal)],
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
  };
}
