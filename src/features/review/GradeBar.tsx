import type { Grade } from '../../db/types';
import type { FsrsCard } from '../../fsrs/scheduler';
import { intervalDaysFor } from '../../fsrs/scheduler';
import { formatInterval } from '../../lib/date';

const LABELS: { grade: Grade; cls: string; label: string }[] = [
  { grade: 1, cls: 'again', label: 'Neviem' },
  { grade: 2, cls: 'hard', label: 'Ťažké' },
  { grade: 3, cls: 'good', label: 'Dobre' },
  { grade: 4, cls: 'easy', label: 'Ľahké' },
];

export function GradeBar({ fsrs, onGrade, suggested, disabled }: { fsrs: FsrsCard; onGrade: (g: Grade) => void; suggested?: Grade | null; disabled?: boolean }) {
  const now = new Date();
  return (
    <div className="grade-bar" role="group" aria-label="Hodnotenie">
      {LABELS.map(({ grade, cls, label }) => (
        <button key={grade} type="button" className={`grade ${cls}`} data-testid={`grade-${grade}`} disabled={disabled}
          style={suggested === grade ? { borderColor: 'currentColor' } : undefined} onClick={() => onGrade(grade)}>
          <span>{label}</span>
          <small>{formatInterval(intervalDaysFor(fsrs, grade, now))}</small>
        </button>
      ))}
    </div>
  );
}
