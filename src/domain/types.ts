export type PartOfSpeech =
  | 'noun'
  | 'verb'
  | 'adjective'
  | 'adverb'
  | 'pronoun'
  | 'preposition'
  | 'conjunction'
  | 'interjection';

/** Контент слова из словаря. `id` — стабильный строковый ключ (например, `en:obligation`). */
export interface DictionaryEntry {
  id: string;
  english: string;
  transcription: string;
  russian: string;
  partOfSpeech: PartOfSpeech;
}

/** Состояние обучения слова у пользователя. */
export type WordStatus = 'new' | 'difficult' | 'learned';

/** Слово словаря вместе с состоянием обучения (join `words` + `word_progress`). */
export interface WordRecord extends DictionaryEntry {
  status: WordStatus;
  /** Время попадания в очередь «Не помню» (мс), если status = 'difficult'. */
  difficultAt: number | null;
}

/** Запись текущего состояния прогресса слова. */
export interface WordProgress {
  wordId: string;
  status: WordStatus;
  difficultAt: number | null;
  learnedAt: number | null;
  updatedAt: number;
}

export type Answer = 'remember' | 'forget';

/** Событие ответа пользователя (журнал только на добавление). */
export interface ReviewEvent {
  id: string;
  wordId: string;
  answer: Answer;
  createdAt: number;
}

export const MAX_DIFFICULT_SLOTS = 5;
