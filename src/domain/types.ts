export type PartOfSpeech =
  | 'noun'
  | 'verb'
  | 'adjective'
  | 'adverb'
  | 'pronoun'
  | 'preposition'
  | 'conjunction'
  | 'interjection';

/**
 * Контент слова из словаря.
 * `id` — UUID (стабильный идентификатор для связей и синхронизации).
 * `key` — естественный ключ для обновления словаря (например, `en:obligation`); у пользовательских слов может быть null.
 */
export interface WordExample {
  russian: string;
  english: string;
}

export interface DictionaryEntry {
  id: string;
  key: string | null;
  /** Смысловая группа для подбора дистракторов (например, `home`, `movement`). */
  group: string;
  english: string;
  transcription: string;
  russian: string;
  partOfSpeech: PartOfSpeech;
  /** Примеры употребления (русский + английский). */
  examples: WordExample[];
}

/** Состояние обучения слова у пользователя. */
export type WordStatus = 'new' | 'difficult' | 'learned';

/** Слово словаря вместе с состоянием обучения (join `words` + `word_progress`). */
export interface WordRecord extends DictionaryEntry {
  status: WordStatus;
  /** Время попадания в очередь «Не помню» (мс), если status = 'difficult'. */
  difficultAt: number | null;
  /** Ступень интервального повторения (0 — первый интервал 1 день). */
  reviewStage: number;
  /** Когда слово снова нужно повторить (мс), null — не запланировано. */
  reviewDueAt: number | null;
}

/** Запись текущего состояния прогресса слова. */
export interface WordProgress {
  wordId: string;
  status: WordStatus;
  difficultAt: number | null;
  learnedAt: number | null;
  updatedAt: number;
  reviewStage: number;
  reviewDueAt: number | null;
  lastReviewedAt: number | null;
}

export type Answer = 'remember' | 'forget';

/** Языки интерфейса (совпадают с локалями i18n). */
export type AppLanguage = 'ru' | 'en';

export type ThemeMode = 'system' | 'light' | 'dark';

/** Ключи встроенных коллекций (совпадают с `words.semantic_group`). */
export const COLLECTION_KEYS = [
  'abstract',
  'body',
  'communication',
  'earth',
  'family',
  'food',
  'home',
  'leisure',
  'mind_body',
  'movement',
  'perception',
  'quality',
  'school',
  'sky',
  'time',
  'travel',
] as const;

export type CollectionKey = (typeof COLLECTION_KEYS)[number];

/** Настройки приложения (хранятся в SQLite app_settings). */
export interface AppSettings {
  language: AppLanguage;
  /** Сколько карточек в группе усиленной репетиции. */
  repetitionSize: number;
  /** Дневная норма карточек. */
  dailyGoal: number;
  /** Тема оформления. */
  theme: ThemeMode;
  /** Выбранные коллекции для изучения и повторения. */
  selectedCollections: string[];
}

export const REPETITION_SIZE_OPTIONS = [5, 7, 10] as const;
export const DAILY_GOAL_OPTIONS = [5, 10, 15, 20, 30] as const;

export const DEFAULT_SETTINGS: AppSettings = {
  language: 'ru',
  repetitionSize: 5,
  dailyGoal: 20,
  theme: 'system',
  selectedCollections: [...COLLECTION_KEYS],
};

export const THEME_OPTIONS: readonly ThemeMode[] = ['system', 'light', 'dark'];

/** Статистика за день (локальная дата YYYY-MM-DD). */
export interface DailyStats {
  date: string;
  cards: number;
  learningSeconds: number;
  goalAlertShown: boolean;
}

/** Этапы усиленной репетиции. */
export type RepetitionStage = 'memorize' | 'quiz' | 'compose' | 'type';

/** Сохранённая сессия усиленной репетиции (возобновляется с начала этапа). */
export interface RepetitionSession {
  stage: RepetitionStage;
  wordIds: string[];
}

/** Событие ответа пользователя (журнал только на добавление). */
export interface ReviewEvent {
  id: string;
  wordId: string;
  answer: Answer;
  createdAt: number;
}

export const MAX_DIFFICULT_SLOTS = 5;
