import { db } from '../../db/db';
import type { Card, CardState, Level, ReviewLog } from '../../db/types';
import { LEVELS } from '../../db/types';
import { isMastered, State } from '../../fsrs/scheduler';
import { daysAgoKey, todayKey } from '../../lib/date';

export interface Overview {
  totalCards: number;
  newCards: number;       // never introduced in any direction
  learning: number;       // introduced, not mastered (in at least one direction)
  mastered: number;       // mastered in all learned directions
  dueNow: number;
  todaySuccess: number | null; // 0..1
  todayReviews: number;
  todayTimeMs: number;
  totalTimeMs: number;
  streakDays: number;
  byLevel: Record<Level, { total: number; introduced: number; mastered: number }>;
  byCategory: Record<string, { total: number; introduced: number; mastered: number }>;
  week: { date: string; reviews: number; correct: number; newCards: number; timeMs: number }[];
  month: { date: string; reviews: number; correct: number; newCards: number; timeMs: number }[];
  problematic: { card: Card; lapses: number; again: number; difficulty: number }[];
}

export async function computeOverview(now = new Date()): Promise<Overview> {
  const [cards, states, daily, logs] = await Promise.all([db.cards.toArray(), db.states.toArray(), db.daily.toArray(), db.logs.toArray()]);
  const byCard = new Map<string, CardState[]>();
  for (const st of states) { const l = byCard.get(st.cardId) ?? []; l.push(st); byCard.set(st.cardId, l); }

  const byLevel = Object.fromEntries(LEVELS.map(l => [l, { total: 0, introduced: 0, mastered: 0 }])) as Overview['byLevel'];
  const byCategory: Overview['byCategory'] = {};
  let newCards = 0, learning = 0, mastered = 0;
  for (const c of cards) {
    const sts = (byCard.get(c.id) ?? []).filter(s => s.introducedAt || s.fsrs.state !== State.New);
    const introduced = sts.length > 0;
    const allMastered = introduced && sts.every(s => isMastered(s.fsrs));
    if (!introduced) newCards++; else if (allMastered) mastered++; else learning++;
    byLevel[c.level].total++; if (introduced) byLevel[c.level].introduced++; if (allMastered) byLevel[c.level].mastered++;
    const cat = byCategory[c.category] ?? (byCategory[c.category] = { total: 0, introduced: 0, mastered: 0 });
    cat.total++; if (introduced) cat.introduced++; if (allMastered) cat.mastered++;
  }
  const dueNow = states.filter(s => !s.suspended && s.fsrs.state !== State.New && new Date(s.fsrs.due) <= now).length;
  const today = daily.find(d => d.date === todayKey(now));
  const dailyMap = new Map(daily.map(d => [d.date, d]));
  const series = (n: number) => Array.from({ length: n }, (_, i) => { const date = daysAgoKey(n - 1 - i, now); const d = dailyMap.get(date); return { date, reviews: d?.reviews ?? 0, correct: d?.correct ?? 0, newCards: d?.newCards ?? 0, timeMs: d?.timeMs ?? 0 }; });
  let streak = 0;
  for (let i = 0; i < 400; i++) { const d = dailyMap.get(daysAgoKey(i, now)); if (d && (d.reviews > 0 || d.placement > 0)) streak++; else if (i === 0) continue; else break; }

  const againByCard = new Map<string, number>();
  for (const l of logs) if (l.grade === 1) againByCard.set(l.cardId, (againByCard.get(l.cardId) ?? 0) + 1);
  const cardMap = new Map(cards.map(c => [c.id, c]));
  const problematic = Array.from(byCard.entries()).map(([cardId, sts]) => ({
    card: cardMap.get(cardId)!,
    lapses: Math.max(...sts.map(s => s.fsrs.lapses)),
    again: againByCard.get(cardId) ?? 0,
    difficulty: Math.max(...sts.map(s => s.fsrs.difficulty)),
  })).filter(p => p.card && (p.again > 0 || p.lapses > 0)).sort((a, b) => b.again - a.again || b.lapses - a.lapses || b.difficulty - a.difficulty).slice(0, 15);

  return {
    totalCards: cards.length, newCards, learning, mastered, dueNow,
    todaySuccess: today && today.reviews ? today.correct / today.reviews : null,
    todayReviews: today?.reviews ?? 0, todayTimeMs: today?.timeMs ?? 0,
    totalTimeMs: daily.reduce((a, d) => a + d.timeMs, 0),
    streakDays: streak, byLevel, byCategory, week: series(7), month: series(30), problematic,
  };
}

export async function cardHistory(cardId: string): Promise<ReviewLog[]> {
  return db.logs.where('cardId').equals(cardId).sortBy('reviewedAt');
}
