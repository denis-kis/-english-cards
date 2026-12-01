import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../../db/db';
import { DEFAULT_SETTINGS, type Card } from '../../db/types';
import { buildRounds, recordPairsResults, selectPairsCards } from './pairs';
import { buildQueue } from '../review/queue';
import { gradeCard } from '../review/grade';

const mk = (id: string, rank: number, extra: Partial<Card> = {}): Card => ({
  id, en: id, sk: 'sk-' + id, pron: '', ipaUK: '', ipaUS: '', exEn: '', exSk: '', pos: 'noun', level: 'A1', category: 'core', tags: [], note: '', rank,
  source: 'builtin', userEdited: false, createdAt: 1, updatedAt: 1, ...extra,
});

beforeEach(async () => { await Promise.all([db.cards.clear(), db.states.clear(), db.logs.clear(), db.daily.clear(), db.meta.clear()]); });

describe('pairs game', () => {
  it('builds rounds of 5 without duplicate texts and merges a tiny last round', () => {
    const cards = [...Array.from({ length: 11 }, (_, i) => mk('w' + i, i)), mk('dup', 99, { sk: 'sk-w0' })];
    const rounds = buildRounds(cards);
    expect(rounds.map(r => r.length).reduce((a, b) => a + b, 0)).toBe(12);
    for (const r of rounds) {
      expect(r.length).toBeLessThanOrEqual(7);
      expect(new Set(r.map(c => c.sk)).size).toBe(r.length);
    }
    expect(rounds[rounds.length - 1].length).toBeGreaterThanOrEqual(3);
  });

  it('prefers cards already in learning, then new ones by frequency, and skips long items', async () => {
    await db.cards.bulkAdd([mk('a', 1), mk('b', 2), mk('c', 3), mk('long', 0, { en: 'a very very long phrase that is too wide' })]);
    const q = await buildQueue({ ...DEFAULT_SETTINGS, dailyNewLimit: 1, directions: ['en-sk'] });
    await gradeCard({ state: q[0].state, mode: 'read', grade: 3, elapsedMs: 100, isNew: true });
    const sel = await selectPairsCards(DEFAULT_SETTINGS, {}, 10);
    expect(sel.map(c => c.id)).toEqual(['a', 'b', 'c']);
  });

  it('records results: FSRS review for learning cards, daily counters for the rest', async () => {
    await db.cards.bulkAdd([mk('a', 1), mk('b', 2)]);
    const q = await buildQueue({ ...DEFAULT_SETTINGS, dailyNewLimit: 1, directions: ['en-sk'] });
    await gradeCard({ state: q[0].state, mode: 'read', grade: 3, elapsedMs: 100, isNew: true });
    const before = (await db.states.get('a|en-sk'))!;
    await recordPairsResults([{ cardId: 'a', errors: 0, elapsedMs: 2000 }, { cardId: 'b', errors: 1, elapsedMs: 2000 }], 'listen', new Date(Date.now() + 60_000));
    const after = (await db.states.get('a|en-sk'))!;
    expect(after.fsrs.reps).toBe(before.fsrs.reps + 1);
    expect(await db.states.get('b|en-sk')).toBeUndefined(); // new card is not introduced by the game
    const daily = (await db.daily.toArray())[0];
    expect(daily.reviews).toBe(3); // 1 real review + 1 FSRS practice + 1 plain
    expect((await db.logs.toArray()).filter(l => l.kind === 'practice')).toHaveLength(1);
  });
});
