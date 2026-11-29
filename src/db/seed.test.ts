import { beforeEach, describe, expect, it } from 'vitest';
import { db } from './db';
import { ensureSeeded, BUILTIN_COUNT } from './seed';
import vocab from '../data/vocab.json';

beforeEach(async () => { await Promise.all([db.cards.clear(), db.meta.clear()]); });

describe('built-in vocabulary', () => {
  it('contains at least 3000 cards with all required fields, no duplicate ids', () => {
    const cards = (vocab as unknown as { cards: Record<string, string>[] }).cards;
    expect(cards.length).toBeGreaterThanOrEqual(3000);
    const ids = new Set(cards.map(c => c.id));
    expect(ids.size).toBe(cards.length);
    for (const c of cards) {
      for (const f of ['en', 'sk', 'pron', 'exEn', 'exSk', 'pos', 'category', 'level']) expect(c[f], `${c.id}.${f}`).toBeTruthy();
      expect(['A1', 'A2', 'B1', 'B2']).toContain(c.level);
      expect(c.ipaUK || c.ipaUS, `${c.id} ipa`).toBeTruthy();
    }
    const levels = cards.reduce<Record<string, number>>((a, c) => { a[c.level] = (a[c.level] ?? 0) + 1; return a; }, {});
    expect(levels.A1).toBeGreaterThan(900);
    expect(levels.A2).toBeGreaterThan(900);
    expect(levels.B1).toBeGreaterThan(300);
    expect(levels.B2).toBeGreaterThan(100);
  });

  it('seeds once and keeps user edits on re-seed', async () => {
    const r1 = await ensureSeeded();
    expect(r1.added).toBe(BUILTIN_COUNT);
    const r2 = await ensureSeeded();
    expect(r2.seeded).toBe(false);
    const first = (await db.cards.toCollection().first())!;
    await db.cards.put({ ...first, sk: 'moja úprava', userEdited: true });
    await db.meta.put({ key: 'builtinVersion', value: 'old' });
    const r3 = await ensureSeeded();
    expect(r3.updated).toBe(BUILTIN_COUNT - 1);
    expect((await db.cards.get(first.id))?.sk).toBe('moja úprava');
  });
});
