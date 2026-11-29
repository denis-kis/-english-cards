import { fsrs, createEmptyCard, generatorParameters, Rating, State, type Card as FsrsCard, type Grade as FsrsGrade, type RecordLog } from 'ts-fsrs';
import type { Grade } from '../db/types';

// Desired retention 0.9 is the FSRS default; max interval 365 days keeps old cards from vanishing for years.
const params = generatorParameters({ request_retention: 0.9, maximum_interval: 365, enable_fuzz: true, enable_short_term: true });
export const scheduler = fsrs(params);

export const GRADE_TO_RATING: Record<Grade, FsrsGrade> = { 1: Rating.Again, 2: Rating.Hard, 3: Rating.Good, 4: Rating.Easy };

export function newFsrsCard(now: Date = new Date()): FsrsCard {
  return createEmptyCard(now);
}

/** Preview the four possible outcomes for a card reviewed now. */
export function preview(card: FsrsCard, now: Date = new Date()): RecordLog {
  return scheduler.repeat(card, now);
}

/** Apply a grade; returns updated card + ts-fsrs review log. */
export function applyGrade(card: FsrsCard, grade: Grade, now: Date = new Date()) {
  const result = scheduler.next(card, now, GRADE_TO_RATING[grade]);
  return { card: result.card, log: result.log };
}

/** Days until due (negative = overdue). */
export function daysUntilDue(card: FsrsCard, now: Date = new Date()): number {
  return (new Date(card.due).getTime() - now.getTime()) / 86_400_000;
}

export function intervalDaysFor(card: FsrsCard, grade: Grade, now: Date = new Date()): number {
  const p = preview(card, now)[GRADE_TO_RATING[grade]];
  return (new Date(p.card.due).getTime() - now.getTime()) / 86_400_000;
}

/**
 * Transparent "mastered" criterion (shown in the UI):
 * card is in Review state, stability >= 21 days and it has at least 3 successful repetitions.
 */
export const MASTERED_STABILITY_DAYS = 21;
export function isMastered(card: FsrsCard): boolean {
  return card.state === State.Review && card.stability >= MASTERED_STABILITY_DAYS && card.reps >= 3;
}
export function isLearningState(card: FsrsCard): boolean {
  return card.state !== State.New && !isMastered(card);
}

/** Seed a state from the placement test without a real review: "know" => Good, "unsure" => Hard. */
export function seedFromPlacement(answer: 'know' | 'unsure', now: Date = new Date()): FsrsCard {
  const empty = createEmptyCard(now);
  const grade: Grade = answer === 'know' ? 3 : 2;
  // Two quick passes model "seen and recognised" without inflating stability too much.
  const first = scheduler.next(empty, now, GRADE_TO_RATING[grade]).card;
  if (answer === 'know') {
    const later = new Date(now.getTime() + 10 * 60_000);
    return scheduler.next(first, later, Rating.Good).card;
  }
  return first;
}

export { State, Rating };
export type { FsrsCard };
