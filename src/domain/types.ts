export type PartOfSpeech =
  | 'noun'
  | 'verb'
  | 'adjective'
  | 'adverb'
  | 'pronoun'
  | 'preposition'
  | 'conjunction'
  | 'interjection';

export interface DictionaryEntry {
  id: number;
  english: string;
  transcription: string;
  russian: string;
  partOfSpeech: PartOfSpeech;
}

export interface WordRecord extends DictionaryEntry {
  learned: boolean;
}

export type Answer = 'remember' | 'forget';

export const MAX_DIFFICULT_SLOTS = 5;
