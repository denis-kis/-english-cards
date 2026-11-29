import { db, getMeta, setMeta, stateId } from '../../db/db';
import type { Card, CardState, Direction, Level, PlacementAnswer } from '../../db/types';
import { newFsrsCard, seedFromPlacement } from '../../fsrs/scheduler';
import { todayKey } from '../../lib/date';

export interface PlacementProgress {
  index: number;             // position in the ordered candidate list
  total: number;
  answered: number;
  know: number; unsure: number; dont: number;
  finished: boolean;
  startedAt: number | null;
  recentDont: number;        // "nepoznám" in last 20 answers
  stageHint: 'A1' | 'A2' | 'done';
}

const META_KEY = 'placementProgress';
const LEVEL_ORDER: Record<Level, number> = { A1: 0, A2: 1, B1: 2, B2: 3 };

/** Ordered candidate list: A1 then A2 built-in single words/short phrases, by frequency. */
export async function placementCandidates(): Promise<Card[]> {
  const cards = await db.cards.toArray();
  // Built-in single words/short items from the CEFR-J list (ids w0001…); phrase sets and irregular-verb triples are skipped.
  const pool = cards.filter(c => (c.level === 'A1' || c.level === 'A2') && c.source === 'builtin' && /^w\d{4}$/.test(c.id));
  pool.sort((a, b) => LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level] || a.rank - b.rank);
  return pool;
}

export async function getProgress(): Promise<PlacementProgress> {
  const total = (await placementCandidates()).length;
  const stored = await getMeta<Partial<PlacementProgress> | null>(META_KEY, null);
  const p: PlacementProgress = { index: 0, total, answered: 0, know: 0, unsure: 0, dont: 0, finished: false, startedAt: null, recentDont: 0, stageHint: 'A1', ...(stored ?? {}) };
  p.total = total;
  return p;
}

async function saveProgress(p: PlacementProgress) { await setMeta(META_KEY, p); }

/** Returns the next card to test or null when done. */
export async function nextPlacementCard(): Promise<{ card: Card; progress: PlacementProgress } | null> {
  const p = await getProgress();
  if (p.finished) return null;
  const list = await placementCandidates();
  const answered = new Set((await db.placement.toArray()).map(r => r.cardId));
  let i = p.index;
  while (i < list.length && answered.has(list[i].id)) i++;
  if (i >= list.length) { p.finished = true; p.stageHint = 'done'; await saveProgress(p); return null; }
  p.index = i;
  p.stageHint = list[i].level === 'A1' ? 'A1' : 'A2';
  return { card: list[i], progress: p };
}

/**
 * Records an answer and seeds learning states:
 *  - know   → both directions get a "known" FSRS state (due in a few days for a control review)
 *  - unsure → both directions seeded as Hard (due soon)
 *  - dont   → stays new; will be introduced through daily training in frequency order
 */
export async function answerPlacement(card: Card, answer: PlacementAnswer, recalledActively: boolean | null): Promise<PlacementProgress> {
  const now = new Date();
  const p = await getProgress();
  const recent = await getMeta<number[]>('placementRecent', []);
  recent.push(answer === 'dont' ? 1 : 0);
  while (recent.length > 20) recent.shift();
  await db.transaction('rw', db.placement, db.states, db.daily, db.meta, async () => {
    await db.placement.put({ cardId: card.id, answer, recalledActively, at: now.getTime() });
    for (const dir of ['en-sk', 'sk-en'] as Direction[]) {
      const id = stateId(card.id, dir);
      const existing = await db.states.get(id);
      if (existing && existing.introducedAt) continue; // already learning – do not reset real progress
      // Active recall matters for production: if the user only recognised the word, the sk→en side is seeded as "unsure".
      const effective: PlacementAnswer = answer === 'know' && dir === 'sk-en' && recalledActively === false ? 'unsure' : answer;
      const st: CardState = {
        id, cardId: card.id, dir,
        fsrs: effective === 'dont' ? newFsrsCard(now) : seedFromPlacement(effective, now),
        suspended: false,
        introducedAt: effective === 'dont' ? null : now.getTime(),
        updatedAt: now.getTime(),
      };
      await db.states.put(st);
    }
    const key = todayKey(now);
    const d = (await db.daily.get(key)) ?? { date: key, reviews: 0, correct: 0, again: 0, newCards: 0, timeMs: 0, placement: 0 };
    d.placement += 1;
    await db.daily.put(d);
    await setMeta('placementRecent', recent);
  });
  p.answered += 1;
  p[answer] += 1;
  p.index += 1;
  p.startedAt = p.startedAt ?? now.getTime();
  p.recentDont = recent.reduce((a, b) => a + b, 0);
  await saveProgress(p);
  return p;
}

export async function finishPlacement(): Promise<void> {
  const p = await getProgress();
  p.finished = true; p.stageHint = 'done';
  await saveProgress(p);
}

export async function resetPlacement(): Promise<void> {
  await db.placement.clear();
  await setMeta(META_KEY, null);
  await setMeta('placementRecent', []);
}

export interface VocabProfile { known: number; unsure: number; unknown: number; byLevel: Record<Level, { known: number; unsure: number; unknown: number }>; estimatedKnownWords: number }

export async function vocabProfile(): Promise<VocabProfile> {
  const results = await db.placement.toArray();
  const cards = new Map((await db.cards.toArray()).map(c => [c.id, c]));
  const prof: VocabProfile = { known: 0, unsure: 0, unknown: 0, byLevel: { A1: { known: 0, unsure: 0, unknown: 0 }, A2: { known: 0, unsure: 0, unknown: 0 }, B1: { known: 0, unsure: 0, unknown: 0 }, B2: { known: 0, unsure: 0, unknown: 0 } }, estimatedKnownWords: 0 };
  for (const r of results) {
    const c = cards.get(r.cardId); if (!c) continue;
    const k = r.answer === 'know' ? 'known' : r.answer === 'unsure' ? 'unsure' : 'unknown';
    prof[k] += 1; prof.byLevel[c.level][k] += 1;
  }
  prof.estimatedKnownWords = prof.known + Math.round(prof.unsure * 0.5);
  return prof;
}
