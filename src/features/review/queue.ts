import { db, stateId } from '../../db/db';
import type { Card, CardState, Direction, ReviewMode, Settings } from '../../db/types';
import { State } from 'ts-fsrs';
import { newFsrsCard } from '../../fsrs/scheduler';
import { todayKey } from '../../lib/date';

export interface QueueItem {
  card: Card;
  state: CardState;
  dir: Direction;
  mode: ReviewMode;
  isNew: boolean;
}

const LEVEL_ORDER = { A1: 0, A2: 1, B1: 2, B2: 3 } as const;

function pickMode(dir: Direction, card: Card, s: Settings, seed: number): ReviewMode {
  if (dir === 'en-sk') {
    return s.listeningMode && seed % 3 === 0 ? 'listen' : 'read';
  }
  const canCloze = s.clozeMode && clozeable(card);
  return canCloze && seed % 2 === 0 ? 'cloze' : 'recall';
}

/** A card can be used for a fill-the-gap exercise if its example contains the headword (or a close inflection). */
export function clozeable(card: Card): boolean {
  return findInSentence(card.en, card.exEn) !== null;
}

/** Finds the headword (or inflected form) inside the example; returns [start, end] or null. */
export function findInSentence(head: string, sentence: string): [number, number] | null {
  const words = head.toLowerCase().split(/[\s–]+/).filter(Boolean);
  const h = words[0]?.replace(/[^a-z']/g, '') ?? '';
  if (!h) return null;
  const lower = sentence.toLowerCase();
  const phrase = head.toLowerCase().replace(/[.?!]$/, '');
  const pi = lower.indexOf(phrase);
  if (phrase.length > 2 && pi >= 0 && (pi === 0 || !/[a-z]/.test(lower[pi - 1]))) {
    let end = pi + phrase.length;
    while (end < lower.length && /[a-z']/.test(lower[end])) end++; // extend to the inflected form (work -> works)
    return [pi, end];
  }
  const stem = h.length <= 4 ? h : h.slice(0, Math.max(3, h.length - 2));
  const re = new RegExp(`\\b${stem.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&')}[a-z']*`, 'i');
  const m = re.exec(sentence);
  if (!m) return null;
  return [m.index, m.index + m[0].length];
}

export async function getOrCreateState(cardId: string, dir: Direction): Promise<CardState> {
  const id = stateId(cardId, dir);
  const existing = await db.states.get(id);
  if (existing) return existing;
  const st: CardState = { id, cardId, dir, fsrs: newFsrsCard(), suspended: false, introducedAt: null, updatedAt: Date.now() };
  await db.states.put(st);
  return st;
}

export interface QueueCounts { due: number; newAvailable: number; newToday: number; newRemaining: number; learning: number }

export async function countToday(s: Settings, now = new Date()): Promise<QueueCounts> {
  const daily = await db.daily.get(todayKey(now));
  const newToday = daily?.newCards ?? 0;
  const dueStates = await dueStatesNow(s, now);
  const learning = dueStates.filter(st => st.fsrs.state === State.Learning || st.fsrs.state === State.Relearning).length;
  const newRemaining = Math.max(0, s.dailyNewLimit - newToday);
  const candidates = await newCandidates(s, newRemaining);
  return { due: dueStates.length, newAvailable: candidates.length, newToday, newRemaining, learning };
}

async function dueStatesNow(s: Settings, now: Date): Promise<CardState[]> {
  const states = await db.states.where('fsrs.due').belowOrEqual(now).toArray();
  return states.filter(st => !st.suspended && st.fsrs.state !== State.New && s.directions.includes(st.dir));
}

/** Cards never introduced in any direction, ordered by level then frequency, limited to enabled categories/levels. */
export async function newCandidates(s: Settings, limit: number): Promise<Card[]> {
  if (limit <= 0) return [];
  const introduced = new Set((await db.states.toArray()).filter(st => st.fsrs.state !== State.New || st.introducedAt).map(st => st.cardId));
  const all = await db.cards.toArray();
  const cats = new Set(s.enabledCategories);
  const pool = all.filter(c => !introduced.has(c.id) && s.newCardLevels.includes(c.level) && (cats.has(c.category) || c.tags.some(t => cats.has(t)) || c.source !== 'builtin'));
  pool.sort((a, b) => LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level] || a.rank - b.rank || a.createdAt - b.createdAt);
  return pool.slice(0, limit);
}

/**
 * Builds today's session: due reviews first (sorted by due), then new cards up to the daily limit.
 * New cards are introduced in all enabled directions; en→sk (recognition) comes before sk→en (production).
 */
export async function buildQueue(s: Settings, now = new Date()): Promise<QueueItem[]> {
  const cardsById = new Map((await db.cards.toArray()).map(c => [c.id, c]));
  const due = await dueStatesNow(s, now);
  due.sort((a, b) => new Date(a.fsrs.due).getTime() - new Date(b.fsrs.due).getTime());
  const limited = s.dailyReviewLimit > 0 ? due.slice(0, s.dailyReviewLimit) : due;
  const items: QueueItem[] = [];
  let seed = 0;
  for (const st of limited) {
    const card = cardsById.get(st.cardId);
    if (!card) continue;
    items.push({ card, state: st, dir: st.dir, mode: pickMode(st.dir, card, s, seed++), isNew: false });
  }
  const daily = await db.daily.get(todayKey(now));
  const newRemaining = Math.max(0, s.dailyNewLimit - (daily?.newCards ?? 0));
  const fresh = await newCandidates(s, newRemaining);
  const dirs: Direction[] = (['en-sk', 'sk-en'] as Direction[]).filter(d => s.directions.includes(d));
  const enSk: QueueItem[] = [], skEn: QueueItem[] = [];
  for (const card of fresh) {
    for (const dir of dirs) {
      const st = await getOrCreateState(card.id, dir);
      (dir === 'en-sk' ? enSk : skEn).push({ card, state: st, dir, mode: dir === 'en-sk' ? 'read' : 'recall', isNew: true });
    }
  }
  return [...items, ...enSk, ...skEn];
}

/** Practice queue for a category/level filter (graded by FSRS, does not use the new-card limit). */
export async function buildPracticeQueue(s: Settings, filter: { category?: string; level?: string; onlyDifficult?: boolean; dir?: Direction; limit?: number }): Promise<QueueItem[]> {
  let cards = await db.cards.toArray();
  if (filter.category) cards = cards.filter(c => c.category === filter.category || c.tags.includes(filter.category!));
  if (filter.level) cards = cards.filter(c => c.level === filter.level);
  const states = await db.states.toArray();
  const byCard = new Map<string, CardState[]>();
  for (const st of states) { const l = byCard.get(st.cardId) ?? []; l.push(st); byCard.set(st.cardId, l); }
  if (filter.onlyDifficult) {
    cards = cards.filter(c => (byCard.get(c.id) ?? []).some(st => st.fsrs.lapses >= 2 || st.fsrs.difficulty >= 7));
    cards.sort((a, b) => maxLapses(byCard.get(b.id)) - maxLapses(byCard.get(a.id)));
  } else {
    cards.sort((a, b) => LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level] || a.rank - b.rank);
  }
  const dir: Direction = filter.dir ?? 'en-sk';
  const items: QueueItem[] = [];
  let seed = 0;
  for (const card of cards.slice(0, filter.limit ?? 20)) {
    const st = await getOrCreateState(card.id, dir);
    items.push({ card, state: st, dir, mode: pickMode(dir, card, s, seed++), isNew: st.fsrs.state === State.New });
  }
  return items;
}
function maxLapses(l?: CardState[]) { return Math.max(0, ...(l ?? []).map(s => s.fsrs.lapses)); }

export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

const norm = (s: string) => s.toLowerCase().replace(/\(.*?\)/g, '').replace(/[^\p{L}\p{N} ]/gu, ' ').replace(/\s+/g, ' ').trim();

/**
 * Picks `n` wrong answers for a multiple-choice question. Prefers cards with the same part of speech
 * and level (plausible distractors), never repeats the correct answer or each other.
 */
export function pickDistractors(card: Card, pool: Card[], field: 'en' | 'sk', n = 3): string[] {
  const correct = norm(card[field]);
  const seen = new Set<string>([correct]);
  const out: string[] = [];
  const take = (cands: Card[]) => {
    for (const c of shuffle(cands)) {
      if (out.length >= n) return;
      const v = c[field].trim();
      const k = norm(v);
      if (!v || seen.has(k) || c.id === card.id) continue;
      seen.add(k); out.push(v);
    }
  };
  const others = pool.filter(c => c.id !== card.id);
  take(others.filter(c => c.pos === card.pos && c.level === card.level));
  take(others.filter(c => c.pos === card.pos));
  take(others);
  return out;
}

/** Correct answer + distractors in random order. */
export function buildChoices(card: Card, pool: Card[], field: 'en' | 'sk'): string[] {
  return shuffle([card[field], ...pickDistractors(card, pool, field)]);
}
