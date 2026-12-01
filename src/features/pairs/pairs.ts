import { db, stateId } from '../../db/db';
import type { Card, Settings } from '../../db/types';
import { State } from 'ts-fsrs';
import { gradeCard } from '../review/grade';
import { shuffle } from '../review/queue';
import { todayKey } from '../../lib/date';

export type PairsVariant = 'listen' | 'read' | 'reverse';
export const PAIRS_PER_ROUND = 5;
const LEVEL_ORDER = { A1: 0, A2: 1, B1: 2, B2: 3 } as const;
const norm = (s: string) => s.toLowerCase().replace(/\(.*?\)/g, '').replace(/[^\p{L}\p{N} ]/gu, ' ').replace(/\s+/g, ' ').trim();

/**
 * Cards for a matching game: cards already being learned come first (soonest due), then new cards by
 * level and frequency. Multi-word items longer than 28 characters are skipped so buttons stay readable.
 */
export async function selectPairsCards(s: Settings, filter: { category?: string; level?: string }, count = 20): Promise<Card[]> {
  let cards = await db.cards.toArray();
  if (filter.category) cards = cards.filter(c => c.category === filter.category || c.tags.includes(filter.category!));
  if (filter.level) cards = cards.filter(c => c.level === filter.level);
  cards = cards.filter(c => c.en.length <= 28 && c.sk.length <= 40 && !c.en.includes(' – '));
  const states = await db.states.toArray();
  const due = new Map<string, number>();
  for (const st of states) if (st.introducedAt && !st.suspended) due.set(st.cardId, Math.min(due.get(st.cardId) ?? Infinity, new Date(st.fsrs.due).getTime()));
  const learning = cards.filter(c => due.has(c.id)).sort((a, b) => due.get(a.id)! - due.get(b.id)!);
  const cats = new Set(s.enabledCategories);
  // function words (the, of, to…) make poor matching items, so new cards are content words only
  const FUNCTION_POS = new Set(['determiner', 'pronoun', 'preposition', 'conjunction', 'other']);
  const fresh = cards.filter(c => !due.has(c.id) && !FUNCTION_POS.has(c.pos) && (filter.category || cats.has(c.category) || c.tags.some(t => cats.has(t))))
    .sort((a, b) => LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level] || a.rank - b.rank);
  return [...learning, ...fresh].slice(0, count);
}

/** Splits cards into rounds of 5 without two cards sharing the same English or Slovak text inside a round. */
export function buildRounds(cards: Card[], size = PAIRS_PER_ROUND): Card[][] {
  const rounds: Card[][] = [];
  const remaining = shuffle(cards);
  while (remaining.length) {
    const round: Card[] = [];
    const en = new Set<string>(), sk = new Set<string>();
    for (let i = 0; i < remaining.length && round.length < size; ) {
      const c = remaining[i];
      const e = norm(c.en), k = norm(c.sk);
      if (en.has(e) || sk.has(k)) { i++; continue; }
      en.add(e); sk.add(k); round.push(c); remaining.splice(i, 1);
    }
    if (!round.length) break;
    rounds.push(round);
  }
  // merge a tiny last round into the previous one when possible
  if (rounds.length > 1 && rounds[rounds.length - 1].length < 3) {
    const last = rounds.pop()!;
    rounds[rounds.length - 1].push(...last);
  }
  return rounds;
}

export interface PairResult { cardId: string; errors: number; elapsedMs: number }

/**
 * Records a finished game. Cards already in learning get an FSRS review in the recognition direction
 * (no errors → Good, otherwise Hard); cards never introduced only count toward today's activity.
 */
export async function recordPairsResults(results: PairResult[], variant: PairsVariant, now = new Date()): Promise<void> {
  let plain = 0, plainCorrect = 0, plainTime = 0;
  for (const r of results) {
    const dir = variant === 'reverse' ? 'sk-en' : 'en-sk';
    const st = await db.states.get(stateId(r.cardId, dir));
    if (st && st.introducedAt && st.fsrs.state !== State.New) {
      await gradeCard({ state: st, mode: variant === 'listen' ? 'listen' : variant === 'reverse' ? 'recall' : 'read', grade: r.errors ? 2 : 3, elapsedMs: r.elapsedMs, isNew: false, kind: 'practice' }, now);
    } else { plain++; if (!r.errors) plainCorrect++; plainTime += r.elapsedMs; }
  }
  if (plain) {
    const key = todayKey(now);
    const d = (await db.daily.get(key)) ?? { date: key, reviews: 0, correct: 0, again: 0, newCards: 0, timeMs: 0, placement: 0 };
    d.reviews += plain; d.correct += plainCorrect; d.timeMs += Math.min(plainTime, 120_000);
    await db.daily.put(d);
  }
}
