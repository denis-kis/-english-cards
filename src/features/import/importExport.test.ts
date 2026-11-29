import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../../db/db';
import { buildPreview, commitImport, exportBackup, parseImportText, restoreBackup, validateBackup } from './importExport';
import { gradeCard } from '../review/grade';
import { buildQueue } from '../review/queue';
import { DEFAULT_SETTINGS } from '../../db/types';
import { ensureSeeded } from '../../db/seed';

beforeEach(async () => {
  await Promise.all([db.cards.clear(), db.states.clear(), db.logs.clear(), db.daily.clear(), db.meta.clear(), db.categories.clear(), db.placement.clear()]);
});

describe('parseImportText', () => {
  it('parses CSV with header and aliases', () => {
    const r = parseImportText('en,sk,exEn,exSk,pos,level,category\nbollard,kotviaci stĺpik,"Tie it to the bollard.",Priviaž to k stĺpiku.,noun,B1,river');
    expect(r.format).toBe('csv');
    expect(r.rows[0]).toMatchObject({ en: 'bollard', sk: 'kotviaci stĺpik', level: 'B1', category: 'river' });
  });
  it('parses semicolon lines without header', () => {
    const r = parseImportText('hello ; ahoj\nthank you ; ďakujem');
    expect(r.rows).toHaveLength(2);
    expect(r.rows[1]).toMatchObject({ en: 'thank you', sk: 'ďakujem' });
  });
  it('parses JSON arrays and {cards:[]}', () => {
    expect(parseImportText('[{"en":"a","sk":"b"}]').rows).toHaveLength(1);
    expect(parseImportText('{"cards":[{"en":"a","sk":"b"}]}').rows).toHaveLength(1);
    expect(parseImportText('{"en":').errors[0]).toMatch(/JSON/);
  });
});

describe('preview + commit', () => {
  it('validates, detects duplicates and imports', async () => {
    await db.cards.add({ id: 'x1', en: 'Hello', sk: 'ahoj', pron: '', ipaUK: '', ipaUS: '', exEn: '', exSk: '', pos: 'interjection', level: 'A1', category: 'daily', tags: [], note: '', rank: 1, source: 'builtin', userEdited: false, createdAt: 1, updatedAt: 1 });
    const parsed = parseImportText('en;sk;pos;level\nhello;ahoj!;int;A1\nquay;nábrežie;n;B1\n;chýba\nquay;mólo;noun;B1');
    const prev = await buildPreview(parsed.rows, parsed.format, 'custom:test');
    expect(prev.valid).toBe(3);
    expect(prev.invalid).toBe(1);
    expect(prev.rows[0].duplicateOf).toBe('x1');
    expect(prev.rows[0].card.pos).toBe('interjection');
    expect(prev.rows[3].duplicateInBatch).toBe(true);
    const r = await commitImport(prev, 'skip');
    expect(r).toEqual({ added: 1, updated: 0, skipped: 3 });
    const cards = await db.cards.toArray();
    expect(cards).toHaveLength(2);
    expect(cards.find(c => c.en === 'quay')?.category).toBe('custom:test');
    expect((await db.categories.toArray()).map(c => c.id)).toEqual(['custom:test']);
    const r2 = await commitImport(prev, 'update');
    expect(r2.updated).toBe(1);
    expect((await db.cards.get('x1'))?.sk).toBe('ahoj!');
  });
});

describe('backup round trip', () => {
  it('restores cards, states, logs and daily stats without loss', async () => {
    await ensureSeeded();
    const q = await buildQueue({ ...DEFAULT_SETTINGS, dailyNewLimit: 2 });
    for (const item of q) await gradeCard({ state: item.state, mode: item.mode, grade: 3, elapsedMs: 1500, isNew: item.isNew });
    const before = await exportBackup();
    expect(validateBackup(before)).toBe(true);
    expect(before.cards.length).toBeGreaterThan(3000);
    expect(before.logs).toHaveLength(q.length);
    const json = JSON.parse(JSON.stringify(before)); // simulate file
    await Promise.all([db.cards.clear(), db.states.clear(), db.logs.clear(), db.daily.clear(), db.meta.clear()]);
    await restoreBackup(json, 'replace');
    const after = await exportBackup();
    expect(after.cards.length).toBe(before.cards.length);
    expect(after.logs.length).toBe(before.logs.length);
    expect(after.daily).toEqual(before.daily);
    const st = after.states.find(s => s.id === before.states[0].id)!;
    expect(st.fsrs.due instanceof Date).toBe(true);
    expect(st.fsrs.stability).toBe(before.states[0].fsrs.stability);
    // merge does not duplicate logs
    await restoreBackup(json, 'merge');
    expect((await db.logs.count())).toBe(before.logs.length);
  });
});
