import Dexie, { type Table } from 'dexie';
import type { Card, CardState, ReviewLog, PlacementResult, DailyStat, CustomCategory, MetaRow } from './types';

export class EnglishCardsDB extends Dexie {
  cards!: Table<Card, string>;
  states!: Table<CardState, string>;
  logs!: Table<ReviewLog, number>;
  placement!: Table<PlacementResult, string>;
  daily!: Table<DailyStat, string>;
  categories!: Table<CustomCategory, string>;
  meta!: Table<MetaRow, string>;

  constructor(name = 'english-cards') {
    super(name);
    this.version(1).stores({
      cards: 'id, en, level, category, pos, rank, source, *tags, updatedAt',
      states: 'id, cardId, dir, fsrs.due, fsrs.state, [dir+fsrs.state], suspended, updatedAt',
      logs: '++id, cardId, dir, reviewedAt, grade, kind, [cardId+dir]',
      placement: 'cardId, answer, at',
      daily: 'date',
      categories: 'id',
      meta: 'key',
    });
  }
}

export const db = new EnglishCardsDB();

export async function getMeta<T>(key: string, fallback: T): Promise<T> {
  const row = await db.meta.get(key);
  return row ? (row.value as T) : fallback;
}
export async function setMeta(key: string, value: unknown): Promise<void> {
  await db.meta.put({ key, value });
}

export function stateId(cardId: string, dir: 'sk-en' | 'en-sk'): string {
  return `${cardId}|${dir}`;
}
