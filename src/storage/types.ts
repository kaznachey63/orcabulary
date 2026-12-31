import type {
  Answer,
  AppSettings,
  DailyStats,
  RepetitionSession,
  RepetitionStage,
  ReviewEvent,
  WordRecord,
} from '../domain/types';

export interface LearningRepository {
  init(): Promise<void>;
  getWords(): Promise<WordRecord[]>;
  /** id слов, ожидающих усиленной репетиции, в порядке попадания. */
  getDifficultWordIds(): Promise<string[]>;
  /** Фиксирует ответ пользователя: обновляет прогресс слова и пишет событие в журнал. */
  recordAnswer(wordId: string, answer: Answer): Promise<void>;
  /** Помечает слова выученными (например, после прохождения «Запоминания слова»). */
  markWordsLearned(wordIds: readonly string[]): Promise<void>;
  /** Журнал ответов (только на добавление). */
  getReviewEvents(): Promise<ReviewEvent[]>;
  /** Сохранённая сессия усиленной репетиции, если есть. */
  getRepetitionSession(): Promise<RepetitionSession | null>;
  /** Сохраняет (перезаписывает) текущий этап усиленной репетиции. */
  saveRepetitionSession(
    stage: RepetitionStage,
    wordIds: readonly string[],
  ): Promise<void>;
  /** Очищает сохранённую сессию усиленной репетиции. */
  clearRepetitionSession(): Promise<void>;
  /** Настройки приложения (отсутствующие — по умолчанию). */
  getSettings(): Promise<AppSettings>;
  saveSettings(settings: AppSettings): Promise<void>;
  /** Статистика за конкретный день (локальная дата YYYY-MM-DD). */
  getDailyStats(date: string): Promise<DailyStats>;
  /** Начисляет карточки за день, возвращает обновлённую статистику. */
  addDailyCards(date: string, count: number): Promise<DailyStats>;
  /** Добавляет секунды обучения за день. */
  addLearningSeconds(date: string, seconds: number): Promise<void>;
  /** Помечает, что алерт о выполненной норме за этот день уже показан. */
  markGoalAlertShown(date: string): Promise<void>;
  /** Всего секунд обучения за всё время. */
  getTotalLearningSeconds(): Promise<number>;
  /** Экспорт прогресса в JSON-строку. */
  exportProgress(): Promise<string>;
  /** Импорт прогресса из JSON-строки (заменяет текущий прогресс, настройки не трогает). */
  importProgress(json: string): Promise<void>;
  /** Сброс прогресса (статусы, события, сессия, статистика); настройки остаются. */
  resetProgress(): Promise<void>;
}
