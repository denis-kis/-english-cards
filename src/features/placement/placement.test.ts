import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { db } from '../../db/db';
import { ensureSeeded } from '../../db/seed';
import { answerPlacement, getProgress, nextPlacementCard, placementCandidates, vocabProfile } from './placement';
import { buildQueue } from '../review/queue';
import { DEFAULT_SETTINGS } from '../../db/types';
import { State } from 'ts-fsrs';

beforeAll(async () => { await db.cards.clear(); await db.meta.clear(); await ensureSeeded(); });
beforeEach(async () => {
  await Promise.all([db.states.clear(), db.logs.clear(), db.daily.clear(), db.placement.clear(), db.meta.where('key').notEqual('builtinVersion').delete()]);
});

describe('placement test', () => {
  it('starts with the most frequent A1 words and can be resumed', async () => {
    const cands = await placementCandidates();
    expect(cands[0].level).toBe('A1');
    expect(cands.slice(0, 50).every(c => c.level === 'A1')).toBe(true);
    const first = (await nextPlacementCard())!;
    expect(first.card.id).toBe(cands[0].id);
    await answerPlacement(first.card, 'know', true);
    const second = (await nextPlacementCard())!;
    expect(second.card.id).toBe(cands[1].id);
    const p = await getProgress();
    expect(p.answered).toBe(1);
    expect(p.know).toBe(1);
  });

  it('seeds FSRS states: known words get a later control review, unknown stay new', async () => {
    const [a, b, c] = await placementCandidates();
    await answerPlacement(a, 'know', true);
    await answerPlacement(b, 'unsure', null);
    await answerPlacement(c, 'dont', null);
    const st = async (id: string, dir: 'en-sk' | 'sk-en') => (await db.states.get(`${id}|${dir}`))!;
    expect((await st(a.id, 'en-sk')).fsrs.state).toBe(State.Review);
    expect((await st(a.id, 'en-sk')).introducedAt).not.toBeNull();
    expect((await st(c.id, 'en-sk')).fsrs.state).toBe(State.New);
    expect((await st(c.id, 'en-sk')).introducedAt).toBeNull();
    // known word is not due today, so today's queue introduces the unknown one as new
    const q = await buildQueue({ ...DEFAULT_SETTINGS, dailyNewLimit: 1, directions: ['en-sk'] });
    expect(q.filter(i => i.isNew).map(i => i.card.id)).toEqual([c.id]);
    const prof = await vocabProfile();
    expect(prof).toMatchObject({ known: 1, unsure: 1, unknown: 1 });
  });

  it('treats recognised-only words as unsure for the production direction', async () => {
    const [a] = await placementCandidates();
    await answerPlacement(a, 'know', false);
    const enSk = (await db.states.get(`${a.id}|en-sk`))!;
    const skEn = (await db.states.get(`${a.id}|sk-en`))!;
    expect(skEn.fsrs.stability).toBeLessThan(enSk.fsrs.stability);
  });
});
