import { randomUUID } from 'expo-crypto';
import * as SQLite from 'expo-sqlite';

import { dictionary } from '../data/dictionary';
import type {
  Answer,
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
  };
}
