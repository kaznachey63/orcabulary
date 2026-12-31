import type {
  Answer,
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
}
