import type { Answer, ReviewEvent, WordRecord } from '../domain/types';

export interface LearningRepository {
  init(): Promise<void>;
  getWords(): Promise<WordRecord[]>;
  /** id слов, ожидающих усиленной репетиции, в порядке попадания. */
  getDifficultWordIds(): Promise<string[]>;
  /** Фиксирует ответ пользователя: обновляет прогресс слова и пишет событие в журнал. */
  recordAnswer(wordId: string, answer: Answer): Promise<void>;
  /** Журнал ответов (только на добавление). */
  getReviewEvents(): Promise<ReviewEvent[]>;
}
