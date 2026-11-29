import Papa from 'papaparse';
import { db } from '../../db/db';
import type { Card, CardState, DailyStat, Level, PlacementResult, Pos, ReviewLog, CustomCategory, Settings } from '../../db/types';
import { LEVELS } from '../../db/types';

const POS_SET = new Set<Pos>(['noun', 'verb', 'adjective', 'adverb', 'pronoun', 'preposition', 'determiner', 'conjunction', 'number', 'interjection', 'phrase', 'other']);
const POS_ALIASES: Record<string, Pos> = {
  n: 'noun', 'podstatné meno': 'noun', v: 'verb', sloveso: 'verb', adj: 'adjective', 'prídavné meno': 'adjective', adv: 'adverb',
  príslovka: 'adverb', fráza: 'phrase', phr: 'phrase', prep: 'preposition', predložka: 'preposition', pron: 'pronoun', zámeno: 'pronoun',
  conj: 'conjunction', spojka: 'conjunction', num: 'number', číslovka: 'number', int: 'interjection', citoslovce: 'interjection',
};

export interface ImportRow {
  en: string; sk: string; pron?: string; ipa?: string; exEn?: string; exSk?: string;
  pos?: string; level?: string; category?: string; note?: string; tags?: string[] | string;
}

export interface PreviewRow {
  index: number;
  card: Omit<Card, 'id' | 'createdAt' | 'updatedAt' | 'source' | 'userEdited' | 'rank'>;
  errors: string[];
  warnings: string[];
  duplicateOf?: string;      // id of existing card with the same EN (and POS)
  duplicateInBatch?: boolean;
}

export interface ImportPreview { rows: PreviewRow[]; valid: number; invalid: number; duplicates: number; format: 'csv' | 'json' | 'text' }

const HEADER_ALIASES: Record<string, keyof ImportRow> = {
  en: 'en', english: 'en', word: 'en', anglicky: 'en', front: 'en',
  sk: 'sk', slovak: 'sk', slovensky: 'sk', translation: 'sk', preklad: 'sk', back: 'sk',
  pron: 'pron', pronunciation: 'pron', vyslovnost: 'pron', výslovnosť: 'pron',
  ipa: 'ipa',
  exen: 'exEn', example: 'exEn', example_en: 'exEn', priklad: 'exEn', príklad: 'exEn', exampleen: 'exEn',
  exsk: 'exSk', example_sk: 'exSk', examplesk: 'exSk', priklad_sk: 'exSk',
  pos: 'pos', 'part of speech': 'pos', slovnydruh: 'pos', 'slovný druh': 'pos', type: 'pos',
  level: 'level', cefr: 'level', uroven: 'level', úroveň: 'level',
  category: 'category', kategoria: 'category', kategória: 'category', deck: 'category',
  note: 'note', poznamka: 'note', poznámka: 'note', tags: 'tags',
};

function normHeader(h: string): keyof ImportRow | null {
  const k = h.trim().toLowerCase().replace(/[\s_-]+/g, (m) => (m.includes(' ') ? ' ' : ''));
  return HEADER_ALIASES[k] ?? HEADER_ALIASES[k.replace(/\s/g, '')] ?? null;
}

/** Detects the format and parses raw text into rows. */
export function parseImportText(text: string): { rows: ImportRow[]; format: 'csv' | 'json' | 'text'; errors: string[] } {
  const trimmed = text.trim();
  const errors: string[] = [];
  if (!trimmed) return { rows: [], format: 'text', errors: ['Prázdny vstup.'] };
  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    try {
      const data = JSON.parse(trimmed);
      const arr = Array.isArray(data) ? data : Array.isArray(data.cards) ? data.cards : null;
      if (!arr) return { rows: [], format: 'json', errors: ['JSON musí byť pole kartičiek alebo objekt s poľom "cards".'] };
      return { rows: arr as ImportRow[], format: 'json', errors };
    } catch (e) {
      return { rows: [], format: 'json', errors: ['Neplatný JSON: ' + (e as Error).message] };
    }
  }
  // CSV / TSV / "en ; sk" lines
  const firstLine = trimmed.split(/\r?\n/)[0];
  const delimiter = firstLine.includes('\t') ? '\t' : firstLine.includes(';') ? ';' : firstLine.includes('|') ? '|' : ',';
  const parsed = Papa.parse<string[]>(trimmed, { delimiter, skipEmptyLines: true });
  if (parsed.errors.length) errors.push(...parsed.errors.slice(0, 3).map(e => `Riadok ${e.row}: ${e.message}`));
  const data = parsed.data;
  if (!data.length) return { rows: [], format: 'csv', errors };
  const headerMapped = data[0].map(normHeader);
  const hasHeader = headerMapped.filter(Boolean).length >= 2;
  const rows: ImportRow[] = [];
  if (hasHeader) {
    for (const line of data.slice(1)) {
      const row: Record<string, string> = {};
      line.forEach((cell, i) => { const key = headerMapped[i]; if (key) row[key] = cell?.trim() ?? ''; });
      rows.push(row as unknown as ImportRow);
    }
  } else {
    // positional: en, sk, [exEn], [exSk], [pos], [level], [category]
    for (const line of data) {
      const [en, sk, exEn, exSk, pos, level, category] = line.map(c => c?.trim() ?? '');
      rows.push({ en, sk, exEn, exSk, pos, level, category });
    }
  }
  return { rows, format: delimiter === ',' || delimiter === ';' || delimiter === '\t' ? 'csv' : 'text', errors };
}

export function normalizeEn(s: string): string {
  return s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim();
}

export async function buildPreview(rows: ImportRow[], format: 'csv' | 'json' | 'text', defaultCategory = 'custom:import'): Promise<ImportPreview> {
  const existing = await db.cards.toArray();
  const byEn = new Map<string, Card>();
  for (const c of existing) { const k = normalizeEn(c.en); if (!byEn.has(k)) byEn.set(k, c); }
  const seenBatch = new Set<string>();
  const out: PreviewRow[] = [];
  rows.forEach((r, index) => {
    const errors: string[] = [], warnings: string[] = [];
    const en = (r.en ?? '').toString().trim();
    const sk = (r.sk ?? '').toString().trim();
    if (!en) errors.push('Chýba anglický výraz.');
    if (!sk) errors.push('Chýba slovenský preklad.');
    if (en.length > 200) errors.push('Anglický výraz je príliš dlhý.');
    let pos: Pos = 'other';
    const rawPos = (r.pos ?? '').toString().trim().toLowerCase();
    if (rawPos) {
      if (POS_SET.has(rawPos as Pos)) pos = rawPos as Pos;
      else if (POS_ALIASES[rawPos]) pos = POS_ALIASES[rawPos];
      else warnings.push(`Neznámy slovný druh „${rawPos}“ → „iné“.`);
    } else pos = en.includes(' ') ? 'phrase' : 'other';
    let level: Level = 'A2';
    const rawLevel = (r.level ?? '').toString().trim().toUpperCase();
    if (rawLevel) {
      if ((LEVELS as string[]).includes(rawLevel)) level = rawLevel as Level;
      else if (rawLevel.startsWith('C')) { level = 'B2'; warnings.push(`Úroveň ${rawLevel} → B2.`); }
      else warnings.push(`Neznáma úroveň „${rawLevel}“ → A2.`);
    }
    const category = (r.category ?? '').toString().trim() || defaultCategory;
    const tags = Array.isArray(r.tags) ? r.tags.map(String) : typeof r.tags === 'string' && r.tags ? r.tags.split(/[;,]/).map(t => t.trim()).filter(Boolean) : [];
    const key = normalizeEn(en);
    const dup = key ? byEn.get(key) : undefined;
    const dupInBatch = key ? seenBatch.has(key) : false;
    if (key) seenBatch.add(key);
    out.push({
      index,
      card: { en, sk, pron: (r.pron ?? '').toString().trim(), ipaUK: (r.ipa ?? '').toString().trim(), ipaUS: '', exEn: (r.exEn ?? '').toString().trim(), exSk: (r.exSk ?? '').toString().trim(), pos, level, category, tags, note: (r.note ?? '').toString().trim() },
      errors, warnings, duplicateOf: dup?.id, duplicateInBatch: dupInBatch,
    });
  });
  return { rows: out, format, valid: out.filter(r => !r.errors.length).length, invalid: out.filter(r => r.errors.length).length, duplicates: out.filter(r => r.duplicateOf || r.duplicateInBatch).length };
}

export type DuplicateStrategy = 'skip' | 'update' | 'add';

/** Commits a preview. Returns counts. */
export async function commitImport(preview: ImportPreview, strategy: DuplicateStrategy): Promise<{ added: number; updated: number; skipped: number }> {
  const now = Date.now();
  let added = 0, updated = 0, skipped = 0;
  const cats = new Set((await db.categories.toArray()).map(c => c.id));
  await db.transaction('rw', db.cards, db.categories, async () => {
    const seen = new Set<string>();
    for (const row of preview.rows) {
      if (row.errors.length) { skipped++; continue; }
      const key = normalizeEn(row.card.en);
      if (seen.has(key) && strategy !== 'add') { skipped++; continue; }
      seen.add(key);
      const cat = row.card.category;
      if (cat.startsWith('custom:') && !cats.has(cat)) {
        await db.categories.put({ id: cat, name: cat.slice(7).replace(/[-_]/g, ' '), createdAt: now });
        cats.add(cat);
      }
      if (row.duplicateOf && strategy === 'skip') { skipped++; continue; }
      if (row.duplicateOf && strategy === 'update') {
        const prev = await db.cards.get(row.duplicateOf);
        if (prev) {
          await db.cards.put({ ...prev, ...row.card, ipaUS: prev.ipaUS, userEdited: true, updatedAt: now, tags: Array.from(new Set([...prev.tags, ...row.card.tags])) });
          updated++; continue;
        }
      }
      const id = `u-${now.toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
      await db.cards.add({ id, ...row.card, rank: 99999, source: 'import', userEdited: false, createdAt: now, updatedAt: now });
      added++;
    }
  });
  return { added, updated, skipped };
}

// ---------------- Full backup / restore ----------------

export interface BackupFile {
  app: 'english-cards';
  schema: 1;
  exportedAt: string;
  cards: Card[];
  states: CardState[];
  logs: ReviewLog[];
  placement: PlacementResult[];
  daily: DailyStat[];
  categories: CustomCategory[];
  meta: { key: string; value: unknown }[];
}

export async function exportBackup(): Promise<BackupFile> {
  const [cards, states, logs, placement, daily, categories, meta] = await Promise.all([
    db.cards.toArray(), db.states.toArray(), db.logs.toArray(), db.placement.toArray(), db.daily.toArray(), db.categories.toArray(), db.meta.toArray(),
  ]);
  return { app: 'english-cards', schema: 1, exportedAt: new Date().toISOString(), cards, states, logs, placement, daily, categories, meta };
}

export function validateBackup(data: unknown): data is BackupFile {
  const d = data as Partial<BackupFile>;
  return !!d && d.app === 'english-cards' && d.schema === 1 && Array.isArray(d.cards) && Array.isArray(d.states) && Array.isArray(d.logs);
}

/** Dates inside FSRS cards are serialised as strings; restore them. */
function reviveState(st: CardState): CardState {
  const f = st.fsrs;
  return { ...st, fsrs: { ...f, due: new Date(f.due), last_review: f.last_review ? new Date(f.last_review) : undefined } };
}

export async function restoreBackup(data: BackupFile, mode: 'replace' | 'merge'): Promise<void> {
  await db.transaction('rw', [db.cards, db.states, db.logs, db.placement, db.daily, db.categories, db.meta], async () => {
    if (mode === 'replace') {
      await Promise.all([db.cards.clear(), db.states.clear(), db.logs.clear(), db.placement.clear(), db.daily.clear(), db.categories.clear(), db.meta.clear()]);
    }
    await db.cards.bulkPut(data.cards);
    await db.states.bulkPut(data.states.map(reviveState));
    if (mode === 'replace') await db.logs.bulkAdd(data.logs.map(l => { const { id: _id, ...rest } = l; return rest; }));
    else {
      // merge: avoid duplicate log entries by (cardId, dir, reviewedAt)
      const existing = await db.logs.toArray();
      const keys = new Set(existing.map(l => `${l.cardId}|${l.dir}|${l.reviewedAt}`));
      const fresh = data.logs.filter(l => !keys.has(`${l.cardId}|${l.dir}|${l.reviewedAt}`)).map(l => { const { id: _id, ...rest } = l; return rest; });
      await db.logs.bulkAdd(fresh);
    }
    await db.placement.bulkPut(data.placement ?? []);
    if (mode === 'replace') await db.daily.bulkPut(data.daily ?? []);
    else {
      for (const d of data.daily ?? []) {
        const cur = await db.daily.get(d.date);
        await db.daily.put(cur ? { ...cur, reviews: Math.max(cur.reviews, d.reviews), correct: Math.max(cur.correct, d.correct), again: Math.max(cur.again, d.again), newCards: Math.max(cur.newCards, d.newCards), timeMs: Math.max(cur.timeMs, d.timeMs), placement: Math.max(cur.placement, d.placement) } : d);
      }
    }
    await db.categories.bulkPut(data.categories ?? []);
    for (const m of data.meta ?? []) {
      if (m.key === 'settings') {
        const cur = (await db.meta.get('settings'))?.value as Partial<Settings> | undefined;
        await db.meta.put({ key: 'settings', value: { ...(cur ?? {}), ...(m.value as object) } });
      } else await db.meta.put(m);
    }
  });
}

/** Export of cards only (CSV) – handy for sharing or editing in a spreadsheet. */
export function cardsToCsv(cards: Card[]): string {
  return Papa.unparse(cards.map(c => ({ en: c.en, sk: c.sk, pron: c.pron, ipa: c.ipaUK, exEn: c.exEn, exSk: c.exSk, pos: c.pos, level: c.level, category: c.category, note: c.note, tags: c.tags.join(';') })));
}

export function downloadText(filename: string, text: string, type = 'application/json') {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; a.rel = 'noopener';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
