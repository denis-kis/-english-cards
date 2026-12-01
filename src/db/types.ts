import type { Card as FsrsCard } from 'ts-fsrs';

export type Level = 'A1' | 'A2' | 'B1' | 'B2';
export type Pos =
  | 'noun' | 'verb' | 'adjective' | 'adverb' | 'pronoun' | 'preposition'
  | 'determiner' | 'conjunction' | 'number' | 'interjection' | 'phrase' | 'other';

export type CategoryId =
  | 'core' | 'daily' | 'travel' | 'ship' | 'river' | 'interview' | 'shopping'
  | 'restaurant' | 'irregular' | 'phrases' | 'grammar' | string; // string = custom category id (custom:xyz)

export type Direction = 'sk-en' | 'en-sk';
export type ReviewMode = 'read' | 'recall' | 'listen' | 'cloze';
/** How the learner answers before the card flips: just reveal, choose from 4 options, type, or alternate. */
export type AnswerMode = 'reveal' | 'choice' | 'typing' | 'mixed';

export interface Card {
  id: string;
  en: string;
  sk: string;
  pron: string;        // approximate pronunciation for Slovak reader
  ipaUK: string;
  ipaUS: string;
  exEn: string;
  exSk: string;
  pos: Pos;
  level: Level;
  category: CategoryId;
  tags: string[];
  note: string;
  rank: number;        // frequency rank, lower = more common (99999 = unknown)
  source: 'builtin' | 'import' | 'user';
  userEdited: boolean; // true => builtin updates must not overwrite
  createdAt: number;
  updatedAt: number;
}

/** Learning state – one per card per direction. */
export interface CardState {
  id: string;          // `${cardId}|${dir}`
  cardId: string;
  dir: Direction;
  fsrs: FsrsCard;      // ts-fsrs card (due, stability, difficulty, reps, lapses, state, ...)
  suspended: boolean;
  introducedAt: number | null;
  updatedAt: number;
}

export type Grade = 1 | 2 | 3 | 4; // Again, Hard, Good, Easy

export interface ReviewLog {
  id?: number;
  cardId: string;
  dir: Direction;
  mode: ReviewMode;
  grade: Grade;
  reviewedAt: number;
  elapsedMs: number;
  stateBefore: number;   // ts-fsrs State enum
  scheduledDays: number;
  stability: number;
  difficulty: number;
  typedAnswer?: string;
  typedCorrect?: boolean;
  kind: 'review' | 'placement' | 'practice';
}

export type PlacementAnswer = 'know' | 'unsure' | 'dont';

export interface PlacementResult {
  cardId: string;
  answer: PlacementAnswer;
  recalledActively: boolean | null; // user confirmed they produced the EN word before flipping
  at: number;
}

export interface DailyStat {
  date: string;        // YYYY-MM-DD (local)
  reviews: number;
  correct: number;     // grade >= Good
  again: number;
  newCards: number;    // cards introduced this day
  timeMs: number;
  placement: number;
}

export interface CustomCategory {
  id: string;          // custom:<slug>
  name: string;
  createdAt: number;
}

export interface MetaRow {
  key: string;
  value: unknown;
}

export interface Settings {
  theme: 'system' | 'light' | 'dark';
  fontScale: number;           // 0.9 .. 1.5
  letterSpacing: number;       // em, 0 .. 0.12
  lineHeight: number;          // 1.3 .. 2
  animations: boolean;
  dailyNewLimit: number;
  dailyReviewLimit: number;    // 0 = unlimited
  directions: Direction[];     // which directions to learn
  listeningMode: boolean;      // use audio-first cards for en-sk
  clozeMode: boolean;          // use fill-the-gap cards for sk-en
  answerMode: AnswerMode;      // reveal | choice | typing | mixed
  ttsAccent: 'en-GB' | 'en-US';
  ttsRate: number;             // 1 = normal
  ttsAutoplay: boolean;
  showPron: boolean;
  showIpa: boolean;
  enabledCategories: CategoryId[]; // for introducing new cards
  newCardLevels: Level[];          // which levels to introduce
  placementDone: boolean;
  lastBackupAt: number | null;
}

export const DEFAULT_SETTINGS: Settings = {
  theme: 'system',
  fontScale: 1,
  letterSpacing: 0.02,
  lineHeight: 1.6,
  animations: true,
  dailyNewLimit: 10,
  dailyReviewLimit: 0,
  directions: ['en-sk', 'sk-en'],
  listeningMode: true,
  clozeMode: true,
  answerMode: 'mixed',
  ttsAccent: 'en-GB',
  ttsRate: 1,
  ttsAutoplay: false,
  showPron: true,
  showIpa: true,
  enabledCategories: ['core', 'daily', 'travel', 'ship', 'river', 'interview', 'shopping', 'restaurant', 'irregular', 'phrases', 'grammar'],
  newCardLevels: ['A1', 'A2', 'B1', 'B2'],
  placementDone: false,
  lastBackupAt: null,
};

export const BUILTIN_CATEGORIES: { id: CategoryId; name: string; desc: string }[] = [
  { id: 'core', name: 'Najpoužívanejšie slová', desc: 'Najčastejšie anglické slová podľa frekvencie' },
  { id: 'daily', name: 'Každodenná komunikácia', desc: 'Pozdravy, zdvorilosť, bežné situácie' },
  { id: 'travel', name: 'Cestovanie', desc: 'Letisko, vlak, hotel, orientácia' },
  { id: 'ship', name: 'Práca na lodi', desc: 'Posádka, paluba, povinnosti, hostia' },
  { id: 'river', name: 'Riečna plavba', desc: 'Plavebné komory, kotvenie, navigácia' },
  { id: 'interview', name: 'Pracovné pohovory', desc: 'Otázky a odpovede na pohovore' },
  { id: 'shopping', name: 'Nakupovanie', desc: 'Obchody, ceny, platba' },
  { id: 'restaurant', name: 'Reštaurácie', desc: 'Objednávanie a obsluha hostí' },
  { id: 'irregular', name: 'Nepravidelné slovesá', desc: 'Tri tvary najčastejších slovies' },
  { id: 'phrases', name: 'Praktické frázy', desc: 'Užitočné frázy a spojenia' },
  { id: 'grammar', name: 'Gramatické frázy', desc: 'Vzorové vety s gramatickými javmi' },
];

export const LEVELS: Level[] = ['A1', 'A2', 'B1', 'B2'];
export const POS_LABELS: Record<Pos, string> = {
  noun: 'podstatné meno', verb: 'sloveso', adjective: 'prídavné meno', adverb: 'príslovka',
  pronoun: 'zámeno', preposition: 'predložka', determiner: 'určovník / člen', conjunction: 'spojka',
  number: 'číslovka', interjection: 'citoslovce', phrase: 'fráza', other: 'iné',
};
