import type { WordRecord } from '../domain/types';

export interface LearningRepository {
  init(): Promise<void>;
  getWords(): Promise<WordRecord[]>;
  getDifficultWordIds(): Promise<number[]>;
  markLearned(wordId: number): Promise<void>;
  /** Добавляет слово в список «Не помню» (если ещё нет). Возвращает итоговое количество. */
  addDifficultWord(wordId: number): Promise<number>;
}
