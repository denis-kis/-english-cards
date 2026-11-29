import { db } from '../../db/db';
import type { CardState, Grade, ReviewLog, ReviewMode } from '../../db/types';
import { applyGrade } from '../../fsrs/scheduler';
import { todayKey } from '../../lib/date';

export interface GradeInput {
  state: CardState;
  mode: ReviewMode;
  grade: Grade;
  elapsedMs: number;
  isNew: boolean;
  kind?: ReviewLog['kind'];
  typedAnswer?: string;
  typedCorrect?: boolean;
}

/** Applies a grade, persists the new FSRS state, the review log and the daily aggregate. */
export async function gradeCard(input: GradeInput, now = new Date()): Promise<CardState> {
  const { state, grade } = input;
  const { card: after, log } = applyGrade(state.fsrs, grade, now);
  const next: CardState = { ...state, fsrs: after, introducedAt: state.introducedAt ?? now.getTime(), updatedAt: now.getTime() };
  const entry: ReviewLog = {
    cardId: state.cardId, dir: state.dir, mode: input.mode, grade,
    reviewedAt: now.getTime(), elapsedMs: Math.min(input.elapsedMs, 120_000),
    stateBefore: log.state, scheduledDays: log.scheduled_days,
    stability: after.stability, difficulty: after.difficulty,
    typedAnswer: input.typedAnswer, typedCorrect: input.typedCorrect,
    kind: input.kind ?? 'review',
  };
  await db.transaction('rw', db.states, db.logs, db.daily, async () => {
    await db.states.put(next);
    await db.logs.add(entry);
    const key = todayKey(now);
    const d = (await db.daily.get(key)) ?? { date: key, reviews: 0, correct: 0, again: 0, newCards: 0, timeMs: 0, placement: 0 };
    d.reviews += 1;
    if (grade >= 3) d.correct += 1;
    if (grade === 1) d.again += 1;
    d.timeMs += entry.elapsedMs;
    if (input.isNew && !state.introducedAt) {
      const others = await db.states.where('cardId').equals(state.cardId).toArray();
      const alreadyIntroduced = others.some(o => o.id !== state.id && o.introducedAt);
      if (!alreadyIntroduced) d.newCards += 1;
    }
    await db.daily.put(d);
  });
  return next;
}

/** Normalises typed answers for comparison: case, diacritics, punctuation, leading articles. */
export function normalizeAnswer(s: string): string {
  return s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/[.,!?;:"'()\-–]/g, ' ').replace(/\s+/g, ' ').trim()
    .replace(/^(to|the|a|an) /, '');
}

export function levenshtein(a: string, b: string): number {
  const m = a.length, n = b.length;
  if (!m) return n; if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n];
}

/** 'exact' | 'close' (1–2 typos) | 'wrong'. Accepts any of several comma/slash-separated expected answers. */
export function checkAnswer(typed: string, expected: string): 'exact' | 'close' | 'wrong' {
  const t = normalizeAnswer(typed);
  if (!t) return 'wrong';
  const options = expected.split(/[,;/]|\s–\s|\(.*?\)/).map(normalizeAnswer).filter(Boolean);
  let best: 'exact' | 'close' | 'wrong' = 'wrong';
  for (const o of options) {
    if (o === t) return 'exact';
    if (levenshtein(t, o) <= (o.length > 5 ? 2 : 1)) best = 'close';
  }
  return best;
}
