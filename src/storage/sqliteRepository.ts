import * as SQLite from 'expo-sqlite';

import { dictionary } from '../data/dictionary';
import type { PartOfSpeech, WordRecord } from '../domain/types';
import type { LearningRepository } from './types';

const DB_NAME = 'orcabulary.db';

interface WordRow {
  id: number;
  english: string;
  transcription: string;
  russian: string;
  part_of_speech: string;
  learned: number;
}

interface CountRow {
  count: number;
}

interface IdRow {
  word_id: number;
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
      await database.execAsync(`
        PRAGMA journal_mode = WAL;
        CREATE TABLE IF NOT EXISTS words (
          id INTEGER PRIMARY KEY NOT NULL,
          english TEXT NOT NULL,
          transcription TEXT NOT NULL,
          russian TEXT NOT NULL,
          part_of_speech TEXT NOT NULL,
          learned INTEGER NOT NULL DEFAULT 0
        );
        CREATE TABLE IF NOT EXISTS difficult_words (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          word_id INTEGER NOT NULL UNIQUE
        );
      `);

      await database.withTransactionAsync(async () => {
        for (const entry of dictionary) {
          await database.runAsync(
            `INSERT INTO words (id, english, transcription, russian, part_of_speech)
             VALUES (?, ?, ?, ?, ?)
             ON CONFLICT(id) DO UPDATE SET
               english = excluded.english,
               transcription = excluded.transcription,
               russian = excluded.russian,
               part_of_speech = excluded.part_of_speech`,
            [
              entry.id,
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
        `SELECT id, english, transcription, russian, part_of_speech, learned
         FROM words ORDER BY id ASC`,
      );
      return rows.map((row) => ({
        id: row.id,
        english: row.english,
        transcription: row.transcription,
        russian: row.russian,
        partOfSpeech: row.part_of_speech as PartOfSpeech,
        learned: row.learned === 1,
      }));
    },

    async getDifficultWordIds(): Promise<number[]> {
      const database = await getDb();
      const rows = await database.getAllAsync<IdRow>(
        'SELECT word_id FROM difficult_words ORDER BY id ASC',
      );
      return rows.map((row) => row.word_id);
    },

    async markLearned(wordId: number): Promise<void> {
      const database = await getDb();
      await database.runAsync('UPDATE words SET learned = 1 WHERE id = ?', [wordId]);
    },

    async addDifficultWord(wordId: number): Promise<number> {
      const database = await getDb();
      await database.runAsync(
        'INSERT OR IGNORE INTO difficult_words (word_id) VALUES (?)',
        [wordId],
      );
      const row = await database.getFirstAsync<CountRow>(
        'SELECT COUNT(*) AS count FROM difficult_words',
      );
      return row?.count ?? 0;
    },
  };
}
