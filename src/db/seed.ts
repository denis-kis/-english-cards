import vocab from '../data/vocab.json';
import { db, getMeta, setMeta } from './db';
import type { Card, Level, Pos } from './types';

interface RawCard {
  id: string; en: string; sk: string; pron: string; ipaUK: string; ipaUS: string; exEn: string; exSk: string;
  pos: string; level: string; category: string; note: string; tags: string[]; rank: number;
}

export const BUILTIN_VERSION: string = (vocab as { version: string }).version;
export const BUILTIN_COUNT: number = (vocab as { cards: RawCard[] }).cards.length;

export function toCard(r: RawCard, now: number): Card {
  return {
    id: r.id, en: r.en, sk: r.sk, pron: r.pron, ipaUK: r.ipaUK ?? '', ipaUS: r.ipaUS ?? '',
    exEn: r.exEn, exSk: r.exSk, pos: r.pos as Pos, level: r.level as Level, category: r.category,
    tags: r.tags ?? [], note: r.note ?? '', rank: r.rank ?? 99999, source: 'builtin', userEdited: false,
    createdAt: now, updatedAt: now,
  };
}

/**
 * Loads the built-in vocabulary into IndexedDB. Runs on first start and whenever the
 * bundled dataset version changes. Cards the user edited are never overwritten.
 */
export async function ensureSeeded(): Promise<{ seeded: boolean; added: number; updated: number }> {
  const installed = await getMeta<string | null>('builtinVersion', null);
  if (installed === BUILTIN_VERSION) return { seeded: false, added: 0, updated: 0 };
  const now = Date.now();
  const raw = (vocab as { cards: RawCard[] }).cards;
  let added = 0, updated = 0;
  await db.transaction('rw', db.cards, db.meta, async () => {
    const existing = new Map((await db.cards.where('source').equals('builtin').toArray()).map(c => [c.id, c]));
    const toPut: Card[] = [];
    for (const r of raw) {
      const prev = existing.get(r.id);
      if (!prev) { toPut.push(toCard(r, now)); added++; continue; }
      if (prev.userEdited) continue;
      const next = { ...toCard(r, now), createdAt: prev.createdAt };
      toPut.push(next); updated++;
    }
    if (toPut.length) await db.cards.bulkPut(toPut);
    await setMeta('builtinVersion', BUILTIN_VERSION);
  });
  return { seeded: true, added, updated };
}
