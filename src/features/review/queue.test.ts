import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../../db/db';
import { DEFAULT_SETTINGS, type Card } from '../../db/types';
import { buildQueue, countToday, findInSentence, clozeable, newCandidates, pickDistractors, buildChoices } from './queue';
import { gradeCard, checkAnswer, normalizeAnswer } from './grade';
import { State } from 'ts-fsrs';

const mk = (id: string, rank: number, level: Card['level'] = 'A1', extra: Partial<Card> = {}): Card => ({
  id, en: id, sk: 'sk-' + id, pron: '', ipaUK: '', ipaUS: '', exEn: `I like ${id}.`, exSk: 'x', pos: 'noun', level, category: 'core', tags: [], note: '', rank,
  source: 'builtin', userEdited: false, createdAt: 1, updatedAt: 1, ...extra,
});

beforeEach(async () => {
  await Promise.all([db.cards.clear(), db.states.clear(), db.logs.clear(), db.daily.clear(), db.meta.clear()]);
});

describe('findInSentence / cloze', () => {
  it('finds exact words, inflections and phrases', () => {
    expect(findInSentence('go', 'She went home.')).toBeNull(); // irregular forms are not guessed
    expect(findInSentence('work', 'He works on a ship.')).toEqual([3, 8]);
    expect(findInSentence('beautiful', 'What a beautiful day!')).toEqual([7, 16]);
    expect(findInSentence('credit card', 'Can I pay by credit card?')).toEqual([13, 24]);
    expect(findInSentence('play', 'They played football.')).toEqual([5, 11]);
    expect(clozeable(mk('ship', 1, 'A1', { exEn: 'The ship is big.' }))).toBe(true);
  });
});

describe('answer checking', () => {
  it('normalises and tolerates small typos', () => {
    expect(normalizeAnswer('  The Ship! ')).toBe('ship');
    expect(checkAnswer('ship', 'ship')).toBe('exact');
    expect(checkAnswer('shpi', 'ship')).toBe('wrong');
    expect(checkAnswer('beutiful', 'beautiful')).toBe('close');
    expect(checkAnswer('loď', 'loď, plavidlo')).toBe('exact');
    expect(checkAnswer('plavidlo', 'loď, plavidlo')).toBe('exact');
    expect(checkAnswer('to go', 'go')).toBe('exact');
    expect(checkAnswer('', 'go')).toBe('wrong');
  });
});

describe('queue building', () => {
  it('introduces new cards by level then frequency, limited by daily limit and directions', async () => {
    await db.cards.bulkAdd([mk('b', 20), mk('a', 10), mk('c', 5, 'A2'), mk('d', 1, 'B1')]);
    const s = { ...DEFAULT_SETTINGS, dailyNewLimit: 2 };
    const q = await buildQueue(s);
    expect(q.map(i => i.card.id + ':' + i.dir)).toEqual(['a:en-sk', 'b:en-sk', 'a:sk-en', 'b:sk-en']);
    expect(q.every(i => i.isNew)).toBe(true);
    const counts = await countToday(s);
    expect(counts.due).toBe(0);
    expect(counts.newAvailable).toBe(2);
  });

  it('respects enabled categories and levels for new cards', async () => {
    await db.cards.bulkAdd([mk('a', 1, 'A1', { category: 'ship' }), mk('b', 2, 'A1', { category: 'core' }), mk('c', 3, 'B2', { category: 'core' })]);
    const cands = await newCandidates({ ...DEFAULT_SETTINGS, enabledCategories: ['core'], newCardLevels: ['A1'] }, 10);
    expect(cands.map(c => c.id)).toEqual(['b']);
  });

  it('puts due reviews first and counts new cards once per day', async () => {
    await db.cards.bulkAdd([mk('a', 1), mk('b', 2), mk('c', 3)]);
    const s = { ...DEFAULT_SETTINGS, dailyNewLimit: 1, directions: ['en-sk'] as const };
    const settings = { ...s, directions: [...s.directions] };
    const q1 = await buildQueue(settings);
    expect(q1).toHaveLength(1);
    expect(q1[0].card.id).toBe('a');
    const now = new Date();
    await gradeCard({ state: q1[0].state, mode: 'read', grade: 3, elapsedMs: 3000, isNew: true }, now);
    const daily = await db.daily.toArray();
    expect(daily[0].newCards).toBe(1);
    expect(daily[0].reviews).toBe(1);
    // limit reached – no more new cards today
    const q2 = await buildQueue(settings, now);
    expect(q2.filter(i => i.isNew)).toHaveLength(0);
    // tomorrow: 'a' is due (learning card due in minutes) and comes before new card 'b'
    const tomorrow = new Date(now.getTime() + 86_400_000);
    const q3 = await buildQueue(settings, tomorrow);
    expect(q3[0].card.id).toBe('a');
    expect(q3[0].isNew).toBe(false);
    expect(q3.some(i => i.card.id === 'b' && i.isNew)).toBe(true);
  });

  it('stores learning state separately per direction', async () => {
    await db.cards.bulkAdd([mk('a', 1)]);
    const q = await buildQueue({ ...DEFAULT_SETTINGS, dailyNewLimit: 1 });
    const enSk = q.find(i => i.dir === 'en-sk')!;
    await gradeCard({ state: enSk.state, mode: 'read', grade: 4, elapsedMs: 1000, isNew: true });
    const states = await db.states.toArray();
    const a1 = states.find(s => s.dir === 'en-sk')!, a2 = states.find(s => s.dir === 'sk-en')!;
    expect(a1.fsrs.state).toBe(State.Review);
    expect(a2.fsrs.state).toBe(State.New);
    const logs = await db.logs.toArray();
    expect(logs).toHaveLength(1);
    expect(logs[0].dir).toBe('en-sk');
  });
});

describe('multiple choice', () => {
  it('prefers same pos/level, never repeats the correct answer, and shuffles 4 options', () => {
    const pool = [
      mk('ship', 1, 'A1', { sk: 'loď', pos: 'noun' }), mk('boat', 2, 'A1', { sk: 'čln', pos: 'noun' }), mk('vessel', 3, 'B1', { sk: 'plavidlo', pos: 'noun' }),
      mk('sail', 4, 'A1', { sk: 'plachtiť', pos: 'verb' }), mk('swim', 5, 'A1', { sk: 'plávať', pos: 'verb' }), mk('ship2', 6, 'A1', { sk: 'loď', pos: 'noun' }),
      mk('port', 7, 'A1', { sk: 'prístav', pos: 'noun' }),
    ];
    const d = pickDistractors(pool[0], pool, 'sk');
    expect(d).toHaveLength(3);
    expect(d).not.toContain('loď');
    expect(new Set(d).size).toBe(3);
    expect(d).toContain('čln'); expect(d).toContain('prístav'); // same pos + level first
    const choices = buildChoices(pool[0], pool, 'en');
    expect(choices).toHaveLength(4);
    expect(choices).toContain('ship');
    expect(pickDistractors(pool[0], pool.slice(0, 2), 'sk')).toEqual(['čln']); // small pool: as many as possible
  });
});
