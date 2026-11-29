import { describe, expect, it } from 'vitest';
import { applyGrade, intervalDaysFor, isMastered, newFsrsCard, seedFromPlacement, State } from './scheduler';

describe('FSRS scheduler wrapper', () => {
  it('schedules a new card into learning on Again and into review on Easy', () => {
    const now = new Date('2026-01-01T10:00:00Z');
    const again = applyGrade(newFsrsCard(now), 1, now).card;
    expect(again.state).toBe(State.Learning);
    expect(new Date(again.due).getTime() - now.getTime()).toBeLessThan(10 * 60_000);
    const easy = applyGrade(newFsrsCard(now), 4, now).card;
    expect(easy.state).toBe(State.Review);
    expect(new Date(easy.due).getTime() - now.getTime()).toBeGreaterThan(24 * 3600_000);
  });

  it('gives increasing intervals for higher grades', () => {
    const now = new Date('2026-01-01T10:00:00Z');
    let card = newFsrsCard(now);
    card = applyGrade(card, 3, now).card;
    const later = new Date(now.getTime() + 3 * 86_400_000);
    const d = [1, 2, 3, 4].map(g => intervalDaysFor(card, g as 1 | 2 | 3 | 4, later));
    expect(d[0]).toBeLessThan(d[1]);
    expect(d[1]).toBeLessThanOrEqual(d[2]);
    expect(d[2]).toBeLessThanOrEqual(d[3]);
  });

  it('counts lapses when a review card is forgotten', () => {
    const now = new Date('2026-01-01T10:00:00Z');
    let card = applyGrade(newFsrsCard(now), 4, now).card;
    const dueAt = new Date(card.due);
    card = applyGrade(card, 1, dueAt).card;
    expect(card.lapses).toBe(1);
    expect(card.state).toBe(State.Relearning);
  });

  it('seeds placement answers without inflating stability', () => {
    const now = new Date('2026-01-01T10:00:00Z');
    const know = seedFromPlacement('know', now);
    const unsure = seedFromPlacement('unsure', now);
    expect(know.stability).toBeGreaterThan(unsure.stability);
    expect(isMastered(know)).toBe(false); // a single answer is never "mastered"
    const dueDays = (new Date(know.due).getTime() - now.getTime()) / 86_400_000;
    expect(dueDays).toBeGreaterThan(0.5);
    expect(dueDays).toBeLessThan(30);
  });

  it('mastered requires review state, stability >= 21d and 3 reps', () => {
    const now = new Date('2026-01-01T10:00:00Z');
    let card = newFsrsCard(now);
    let t = now;
    for (let i = 0; i < 6; i++) { card = applyGrade(card, 4, t).card; t = new Date(card.due); }
    expect(card.reps).toBeGreaterThanOrEqual(3);
    expect(card.stability).toBeGreaterThan(21);
    expect(isMastered(card)).toBe(true);
  });
});
