import type { SQLiteDatabase } from 'expo-sqlite';

export interface Migration {
  version: number;
  up(db: SQLiteDatabase): Promise<void>;
}

/**
 * Последовательные миграции схемы. Версия хранится в `PRAGMA user_version`.
 * Каждая миграция выполняется один раз в транзакции.
 * Историю не переписываем: новые изменения — только новыми миграциями.
 */
export const migrations: Migration[] = [
  {
    version: 1,
    async up(db: SQLiteDatabase): Promise<void> {
      // v0 — ранняя dev-схема нулевого этапа (words + difficult_words),
      // данные прогресса не переносим: словарь заливается заново.
      await db.execAsync(`
        DROP TABLE IF EXISTS difficult_words;
        DROP TABLE IF EXISTS words;
        DROP TABLE IF EXISTS word_progress;
        DROP TABLE IF EXISTS review_events;

        CREATE TABLE words (
          id TEXT PRIMARY KEY NOT NULL,
          key TEXT UNIQUE,
          position INTEGER NOT NULL,
          english TEXT NOT NULL,
          transcription TEXT NOT NULL,
          russian TEXT NOT NULL,
          part_of_speech TEXT NOT NULL
        );

        CREATE TABLE word_progress (
          word_id TEXT PRIMARY KEY NOT NULL REFERENCES words(id) ON DELETE CASCADE,
          status TEXT NOT NULL CHECK (status IN ('new', 'difficult', 'learned')),
          difficult_at INTEGER,
          learned_at INTEGER,
          updated_at INTEGER NOT NULL
        );

        CREATE INDEX idx_word_progress_status ON word_progress(status);

        CREATE TABLE review_events (
          id TEXT PRIMARY KEY NOT NULL,
          word_id TEXT NOT NULL REFERENCES words(id),
          answer TEXT NOT NULL CHECK (answer IN ('remember', 'forget')),
          created_at INTEGER NOT NULL
        );

        CREATE INDEX idx_review_events_word ON review_events(word_id);
      `);
    },
  },
  {
    version: 2,
    async up(db: SQLiteDatabase): Promise<void> {
      await db.execAsync(
        `ALTER TABLE words ADD COLUMN semantic_group TEXT NOT NULL DEFAULT '';`,
      );
    },
  },
  {
    // Сброс прогресса для ручного тестирования (31.12.2026):
    // очищаем статусы и журнал, словарь остаётся.
    version: 3,
    async up(db: SQLiteDatabase): Promise<void> {
      await db.execAsync(`
        DELETE FROM review_events;
        DELETE FROM word_progress;
      `);
    },
  },
  {
    // Dev-режим: сбрасываем достижения перед ручной проверкой этапа «Собрать слово».
    version: 4,
    async up(db: SQLiteDatabase): Promise<void> {
      await db.execAsync(`
        DELETE FROM review_events;
        DELETE FROM word_progress;
      `);
    },
  },
  {
    // Dev-режим: сброс прогресса перед проверкой счётчиков повторяющихся букв (31.12.2026).
    version: 6,
    async up(db: SQLiteDatabase): Promise<void> {
      await db.execAsync(`
        DELETE FROM review_events;
        DELETE FROM word_progress;
      `);
    },
  },
  {
    // Dev-режим: сброс прогресса перед проверкой этапа «Написать слово» (31.12.2026).
    version: 7,
    async up(db: SQLiteDatabase): Promise<void> {
      await db.execAsync(`
        DELETE FROM review_events;
        DELETE FROM word_progress;
      `);
    },
  },
  {
    // Dev-режим: сброс прогресса перед проверкой правок «Собрать слово»/«Написать слово» (31.12.2026).
    version: 8,
    async up(db: SQLiteDatabase): Promise<void> {
      await db.execAsync(`
        DELETE FROM review_events;
        DELETE FROM word_progress;
      `);
    },
  },
  {
    // Dev-режим: сброс прогресса перед проверкой увеличенных кружков и клавиатуры (31.12.2026).
    version: 9,
    async up(db: SQLiteDatabase): Promise<void> {
      await db.execAsync(`
        DELETE FROM review_events;
        DELETE FROM word_progress;
      `);
    },
  },
  {
    // Dev-режим: ручной сброс прогресса по просьбе пользователя (31.12.2026).
    version: 10,
    async up(db: SQLiteDatabase): Promise<void> {
      await db.execAsync(`
        DELETE FROM review_events;
        DELETE FROM word_progress;
      `);
    },
  },
  {
    // Dev-режим: сброс прогресса перед проверкой правок «Написать слово» (31.12.2026).
    version: 11,
    async up(db: SQLiteDatabase): Promise<void> {
      await db.execAsync(`
        DELETE FROM review_events;
        DELETE FROM word_progress;
      `);
    },
  },
  {
    // Dev-режим: сброс прогресса перед проверкой палитры букв и подсказок клавиатуры (31.12.2026).
    version: 12,
    async up(db: SQLiteDatabase): Promise<void> {
      await db.execAsync(`
        DELETE FROM review_events;
        DELETE FROM word_progress;
      `);
    },
  },
  {
    // Dev-режим: сброс прогресса перед проверкой плитки ответов и шрифтов (31.12.2026).
    version: 13,
    async up(db: SQLiteDatabase): Promise<void> {
      await db.execAsync(`
        DELETE FROM review_events;
        DELETE FROM word_progress;
      `);
    },
  },
  {
    // Dev-режим: сброс прогресса перед проверкой экрана «Отличная работа!» (31.12.2026).
    version: 14,
    async up(db: SQLiteDatabase): Promise<void> {
      await db.execAsync(`
        DELETE FROM review_events;
        DELETE FROM word_progress;
      `);
    },
  },
  {
    // Сессия усиленной репетиции (этап + слова) для возобновления после выхода/закрытия.
    // Dev-режим: заодно сбрасываем прогресс.
    version: 15,
    async up(db: SQLiteDatabase): Promise<void> {
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS repetition_session (
          id INTEGER PRIMARY KEY CHECK (id = 1),
          stage TEXT NOT NULL CHECK (stage IN ('memorize', 'quiz', 'compose', 'type')),
          word_ids TEXT NOT NULL,
          updated_at INTEGER NOT NULL
        );
        DELETE FROM review_events;
        DELETE FROM word_progress;
        DELETE FROM repetition_session;
      `);
    },
  },
  {
    // Dev-режим: сброс прогресса перед проверкой «Собрать слово» (слово + 5 кружков в ряд) (31.12.2026).
    version: 16,
    async up(db: SQLiteDatabase): Promise<void> {
      await db.execAsync(`
        DELETE FROM review_events;
        DELETE FROM word_progress;
        DELETE FROM repetition_session;
      `);
    },
  },
  {
    // Dev-режим: сброс прогресса перед проверкой мгновенного старта репетиции (31.12.2026).
    version: 17,
    async up(db: SQLiteDatabase): Promise<void> {
      await db.execAsync(`
        DELETE FROM review_events;
        DELETE FROM word_progress;
        DELETE FROM repetition_session;
      `);
    },
  },
  {
    // Dev-режим: сброс прогресса перед проверкой клавиатуры и свайпа от края (31.12.2026).
    version: 18,
    async up(db: SQLiteDatabase): Promise<void> {
      await db.execAsync(`
        DELETE FROM review_events;
        DELETE FROM word_progress;
        DELETE FROM repetition_session;
      `);
    },
  },
  {
    // Dev-режим: сброс прогресса перед проверкой заголовка «Просмотр карточки» (31.12.2026).
    version: 19,
    async up(db: SQLiteDatabase): Promise<void> {
      await db.execAsync(`
        DELETE FROM review_events;
        DELETE FROM word_progress;
        DELETE FROM repetition_session;
      `);
    },
  },
  {
    // Настройки (язык, размер репетиции, дневная норма) и дневная статистика.
    // Dev-режим: заодно сбрасываем прогресс, сессию и статистику.
    version: 20,
    async up(db: SQLiteDatabase): Promise<void> {
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS app_settings (
          key TEXT PRIMARY KEY NOT NULL,
          value TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS daily_stats (
          date TEXT PRIMARY KEY NOT NULL,
          cards INTEGER NOT NULL DEFAULT 0,
          learning_seconds INTEGER NOT NULL DEFAULT 0,
          goal_alert_shown INTEGER NOT NULL DEFAULT 0
        );

        DELETE FROM review_events;
        DELETE FROM word_progress;
        DELETE FROM repetition_session;
        DELETE FROM daily_stats;
      `);
    },
  },
  {
    // Dev-режим: сброс прогресса перед проверкой клавиатуры, свайпа и отступа букв (31.12.2026).
    version: 21,
    async up(db: SQLiteDatabase): Promise<void> {
      await db.execAsync(`
        DELETE FROM review_events;
        DELETE FROM word_progress;
        DELETE FROM repetition_session;
        DELETE FROM daily_stats;
      `);
    },
  },
  {
    // Dev-режим: сброс прогресса перед проверкой тёмной темы и настроек (31.12.2026).
    version: 22,
    async up(db: SQLiteDatabase): Promise<void> {
      await db.execAsync(`
        DELETE FROM review_events;
        DELETE FROM word_progress;
        DELETE FROM repetition_session;
        DELETE FROM daily_stats;
      `);
    },
  },
  {
    // Dev-режим: сброс прогресса перед проверкой системного свайпа и панели вкладок (31.12.2026).
    version: 23,
    async up(db: SQLiteDatabase): Promise<void> {
      await db.execAsync(`
        DELETE FROM review_events;
        DELETE FROM word_progress;
        DELETE FROM repetition_session;
        DELETE FROM daily_stats;
      `);
    },
  },
  {
    // Dev-режим: сброс прогресса перед проверкой сегментов с ползунком и нижнего отступа (31.12.2026).
    version: 24,
    async up(db: SQLiteDatabase): Promise<void> {
      await db.execAsync(`
        DELETE FROM review_events;
        DELETE FROM word_progress;
        DELETE FROM repetition_session;
        DELETE FROM daily_stats;
      `);
    },
  },
  {
    // Dev-режим: сброс прогресса перед проверкой «стеклянных» ползунков (31.12.2026).
    version: 25,
    async up(db: SQLiteDatabase): Promise<void> {
      await db.execAsync(`
        DELETE FROM review_events;
        DELETE FROM word_progress;
        DELETE FROM repetition_session;
        DELETE FROM daily_stats;
      `);
    },
  },
  {
    // Dev-режим: сброс прогресса перед проверкой перетаскивания ползунков и карточки (31.12.2026).
    version: 26,
    async up(db: SQLiteDatabase): Promise<void> {
      await db.execAsync(`
        DELETE FROM review_events;
        DELETE FROM word_progress;
        DELETE FROM repetition_session;
        DELETE FROM daily_stats;
      `);
    },
  },
  {
    // Dev-режим: сброс прогресса перед проверкой настроек через контекст и ползунков (31.12.2026).
    version: 27,
    async up(db: SQLiteDatabase): Promise<void> {
      await db.execAsync(`
        DELETE FROM review_events;
        DELETE FROM word_progress;
        DELETE FROM repetition_session;
        DELETE FROM daily_stats;
      `);
    },
  },
  {
    // Dev-режим: сброс прогресса перед проверкой системного UISegmentedControl (31.12.2026).
    version: 28,
    async up(db: SQLiteDatabase): Promise<void> {
      await db.execAsync(`
        DELETE FROM review_events;
        DELETE FROM word_progress;
        DELETE FROM repetition_session;
        DELETE FROM daily_stats;
      `);
    },
  },
  {
    // Dev-режим: сброс прогресса перед проверкой скругления сегмент-контролов (31.12.2026).
    version: 29,
    async up(db: SQLiteDatabase): Promise<void> {
      await db.execAsync(`
        DELETE FROM review_events;
        DELETE FROM word_progress;
        DELETE FROM repetition_session;
        DELETE FROM daily_stats;
      `);
    },
  },
  {
    // Dev-режим: сброс прогресса перед проверкой формы трека сегмент-контролов и позиции кнопки (01.01.2027).
    version: 30,
    async up(db: SQLiteDatabase): Promise<void> {
      await db.execAsync(`
        DELETE FROM review_events;
        DELETE FROM word_progress;
        DELETE FROM repetition_session;
        DELETE FROM daily_stats;
      `);
    },
  },
  {
    // Dev-режим: сброс прогресса перед проверкой объединения вкладок (01.01.2027).
    version: 31,
    async up(db: SQLiteDatabase): Promise<void> {
      await db.execAsync(`
        DELETE FROM review_events;
        DELETE FROM word_progress;
        DELETE FROM repetition_session;
        DELETE FROM daily_stats;
      `);
    },
  },
  {
    // Dev-режим: сброс прогресса перед проверкой словаря и панели (01.01.2027).
    version: 32,
    async up(db: SQLiteDatabase): Promise<void> {
      await db.execAsync(`
        DELETE FROM review_events;
        DELETE FROM word_progress;
        DELETE FROM repetition_session;
        DELETE FROM daily_stats;
      `);
    },
  },
  {
    // Dev-режим: сброс прогресса перед проверкой словаря (01.01.2027).
    version: 33,
    async up(db: SQLiteDatabase): Promise<void> {
      await db.execAsync(`
        DELETE FROM review_events;
        DELETE FROM word_progress;
        DELETE FROM repetition_session;
        DELETE FROM daily_stats;
      `);
    },
  },
  {
    // Dev-режим: сброс прогресса перед проверкой UI (01.01.2027).
    version: 34,
    async up(db: SQLiteDatabase): Promise<void> {
      await db.execAsync(`
        DELETE FROM review_events;
        DELETE FROM word_progress;
        DELETE FROM repetition_session;
        DELETE FROM daily_stats;
      `);
    },
  },
  {
    // Dev-режим: сброс прогресса перед проверкой UI (01.01.2027).
    version: 35,
    async up(db: SQLiteDatabase): Promise<void> {
      await db.execAsync(`
        DELETE FROM review_events;
        DELETE FROM word_progress;
        DELETE FROM repetition_session;
        DELETE FROM daily_stats;
      `);
    },
  },
  {
    // Dev-режим: сброс прогресса перед проверкой UI (01.01.2027).
    version: 36,
    async up(db: SQLiteDatabase): Promise<void> {
      await db.execAsync(`
        DELETE FROM review_events;
        DELETE FROM word_progress;
        DELETE FROM repetition_session;
        DELETE FROM daily_stats;
      `);
    },
  },
  {
    // Интервальное повторение (01.01.2027): ступень и дата следующего повторения слова.
    // Dev-сброс прогресса перед ручной проверкой.
    version: 37,
    async up(db: SQLiteDatabase): Promise<void> {
      await db.execAsync(`
        ALTER TABLE word_progress ADD COLUMN review_stage INTEGER NOT NULL DEFAULT 0;
        ALTER TABLE word_progress ADD COLUMN review_due_at INTEGER;
        ALTER TABLE word_progress ADD COLUMN last_reviewed_at INTEGER;
        DELETE FROM review_events;
        DELETE FROM word_progress;
        DELETE FROM repetition_session;
        DELETE FROM daily_stats;
      `);
    },
  },
  {
    // Dev-режим: сброс прогресса перед проверкой настроек (01.01.2027).
    version: 38,
    async up(db: SQLiteDatabase): Promise<void> {
      await db.execAsync(`
        DELETE FROM review_events;
        DELETE FROM word_progress;
        DELETE FROM repetition_session;
        DELETE FROM daily_stats;
      `);
    },
  },
  {
    // Dev-режим: сброс прогресса перед проверкой словаря (01.01.2027).
    version: 39,
    async up(db: SQLiteDatabase): Promise<void> {
      await db.execAsync(`
        DELETE FROM review_events;
        DELETE FROM word_progress;
        DELETE FROM repetition_session;
        DELETE FROM daily_stats;
      `);
    },
  },
  {
    // Dev-режим: сброс прогресса перед проверкой UI (01.01.2027).
    version: 40,
    async up(db: SQLiteDatabase): Promise<void> {
      await db.execAsync(`
        DELETE FROM review_events;
        DELETE FROM word_progress;
        DELETE FROM repetition_session;
        DELETE FROM daily_stats;
      `);
    },
  },
  {
    // Dev-режим: сброс прогресса перед проверкой UI (01.01.2027).
    version: 41,
    async up(db: SQLiteDatabase): Promise<void> {
      await db.execAsync(`
        DELETE FROM review_events;
        DELETE FROM word_progress;
        DELETE FROM repetition_session;
        DELETE FROM daily_stats;
      `);
    },
  },
  {
    // Dev-режим: сброс прогресса перед проверкой карточки (01.01.2027).
    version: 42,
    async up(db: SQLiteDatabase): Promise<void> {
      await db.execAsync(`
        DELETE FROM review_events;
        DELETE FROM word_progress;
        DELETE FROM repetition_session;
        DELETE FROM daily_stats;
      `);
    },
  },
  {
    // Dev-режим: сброс прогресса перед проверкой переключения вкладок (01.01.2027).
    version: 43,
    async up(db: SQLiteDatabase): Promise<void> {
      await db.execAsync(`
        DELETE FROM review_events;
        DELETE FROM word_progress;
        DELETE FROM repetition_session;
        DELETE FROM daily_stats;
      `);
    },
  },
  {
    // Dev-режим: сброс прогресса перед проверкой шапки (01.01.2027).
    version: 44,
    async up(db: SQLiteDatabase): Promise<void> {
      await db.execAsync(`
        DELETE FROM review_events;
        DELETE FROM word_progress;
        DELETE FROM repetition_session;
        DELETE FROM daily_stats;
      `);
    },
  },
  {
    // Dev-режим: сброс прогресса перед проверкой коллекций (01.01.2027).
    version: 45,
    async up(db: SQLiteDatabase): Promise<void> {
      await db.execAsync(`
        DELETE FROM review_events;
        DELETE FROM word_progress;
        DELETE FROM repetition_session;
        DELETE FROM daily_stats;
      `);
    },
  },
  {
    // Dev-режим: сброс прогресса перед проверкой UI (01.01.2027).
    version: 46,
    async up(db: SQLiteDatabase): Promise<void> {
      await db.execAsync(`
        DELETE FROM review_events;
        DELETE FROM word_progress;
        DELETE FROM repetition_session;
        DELETE FROM daily_stats;
      `);
    },
  },
  {
    // Dev-режим: сброс прогресса перед проверкой UI (01.01.2027).
    version: 47,
    async up(db: SQLiteDatabase): Promise<void> {
      await db.execAsync(`
        DELETE FROM review_events;
        DELETE FROM word_progress;
        DELETE FROM repetition_session;
        DELETE FROM daily_stats;
      `);
    },
  },
  {
    // Dev-режим: сброс прогресса перед проверкой UI (01.01.2027).
    version: 48,
    async up(db: SQLiteDatabase): Promise<void> {
      await db.execAsync(`
        DELETE FROM review_events;
        DELETE FROM word_progress;
        DELETE FROM repetition_session;
        DELETE FROM daily_stats;
      `);
    },
  },
  {
    // Dev-режим: сброс прогресса перед проверкой UI (01.01.2027).
    version: 49,
    async up(db: SQLiteDatabase): Promise<void> {
      await db.execAsync(`
        DELETE FROM review_events;
        DELETE FROM word_progress;
        DELETE FROM repetition_session;
        DELETE FROM daily_stats;
      `);
    },
  },
  {
    // Dev-режим: сброс прогресса перед проверкой UI (01.01.2027).
    version: 50,
    async up(db: SQLiteDatabase): Promise<void> {
      await db.execAsync(`
        DELETE FROM review_events;
        DELETE FROM word_progress;
        DELETE FROM repetition_session;
        DELETE FROM daily_stats;
      `);
    },
  },
  {
    // Dev-режим: сброс прогресса перед проверкой UI (01.01.2027).
    version: 51,
    async up(db: SQLiteDatabase): Promise<void> {
      await db.execAsync(`
        DELETE FROM review_events;
        DELETE FROM word_progress;
        DELETE FROM repetition_session;
        DELETE FROM daily_stats;
      `);
    },
  },
  {
    // Примеры употребления слова (01.01.2027). Dev-сброс прогресса.
    version: 52,
    async up(db: SQLiteDatabase): Promise<void> {
      await db.execAsync(`
        ALTER TABLE words ADD COLUMN examples TEXT NOT NULL DEFAULT '[]';
        DELETE FROM review_events;
        DELETE FROM word_progress;
        DELETE FROM repetition_session;
        DELETE FROM daily_stats;
      `);
    },
  },
  {
    // Dev-режим: сброс прогресса перед проверкой UI (02.01.2027).
    version: 53,
    async up(db: SQLiteDatabase): Promise<void> {
      await db.execAsync(`
        DELETE FROM review_events;
        DELETE FROM word_progress;
        DELETE FROM repetition_session;
        DELETE FROM daily_stats;
      `);
    },
  },
  {
    // Dev-режим: сброс прогресса перед проверкой UI (02.01.2027).
    version: 54,
    async up(db: SQLiteDatabase): Promise<void> {
      await db.execAsync(`
        DELETE FROM review_events;
        DELETE FROM word_progress;
        DELETE FROM repetition_session;
        DELETE FROM daily_stats;
      `);
    },
  },
  {
    // Dev-режим: сброс прогресса перед проверкой UI (02.01.2027).
    version: 55,
    async up(db: SQLiteDatabase): Promise<void> {
      await db.execAsync(`
        DELETE FROM review_events;
        DELETE FROM word_progress;
        DELETE FROM repetition_session;
        DELETE FROM daily_stats;
      `);
    },
  },
  {
    // Dev-режим: сброс прогресса перед проверкой UI (02.01.2027).
    version: 56,
    async up(db: SQLiteDatabase): Promise<void> {
      await db.execAsync(`
        DELETE FROM review_events;
        DELETE FROM word_progress;
        DELETE FROM repetition_session;
        DELETE FROM daily_stats;
      `);
    },
  },
  {
    // Dev-режим: сброс прогресса перед проверкой UI (02.01.2027).
    version: 57,
    async up(db: SQLiteDatabase): Promise<void> {
      await db.execAsync(`
        DELETE FROM review_events;
        DELETE FROM word_progress;
        DELETE FROM repetition_session;
        DELETE FROM daily_stats;
      `);
    },
  },
  {
    // Dev-режим: сброс прогресса перед проверкой UI (02.01.2027).
    version: 58,
    async up(db: SQLiteDatabase): Promise<void> {
      await db.execAsync(`
        DELETE FROM review_events;
        DELETE FROM word_progress;
        DELETE FROM repetition_session;
        DELETE FROM daily_stats;
      `);
    },
  },
  {
    // Dev-режим: сброс прогресса перед проверкой UI (02.01.2027).
    version: 59,
    async up(db: SQLiteDatabase): Promise<void> {
      await db.execAsync(`
        DELETE FROM review_events;
        DELETE FROM word_progress;
        DELETE FROM repetition_session;
        DELETE FROM daily_stats;
      `);
    },
  },
];

export function getSchemaVersion(): number {
  return migrations[migrations.length - 1]?.version ?? 0;
}

/** Доводит схему БД до последней версии. Возвращает итоговую версию. */
export async function runMigrations(db: SQLiteDatabase): Promise<number> {
  const row = await db.getFirstAsync<{ user_version: number }>(
    'PRAGMA user_version',
  );
  let current = row?.user_version ?? 0;

  // Dev-страховка: ранняя ревизия миграции v1 создавала words без колонки key.
  // Если такая база осталась на устройстве — пересоздаём её с нуля.
  if (current >= 1) {
    const columns = await db.getAllAsync<{ name: string }>(
      'PRAGMA table_info(words)',
    );
    const hasKey = columns.some((column) => column.name === 'key');
    if (columns.length > 0 && !hasKey) {
      await db.execAsync(`
        DROP TABLE IF EXISTS review_events;
        DROP TABLE IF EXISTS word_progress;
        DROP TABLE IF EXISTS words;
        PRAGMA user_version = 0;
      `);
      current = 0;
    }
  }

  for (const migration of migrations) {
    if (migration.version <= current) continue;

    await db.withTransactionAsync(async () => {
      await migration.up(db);
    });
    await db.execAsync(`PRAGMA user_version = ${migration.version}`);
    current = migration.version;
  }

  return current;
}
