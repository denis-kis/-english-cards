import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import type { Card, Direction, Grade } from '../../db/types';
import { db } from '../../db/db';
import { useSettings } from '../../store/settings';
import { buildPracticeQueue, buildQueue, type QueueItem } from './queue';
import { gradeCard } from './grade';
import { Flashcard, inputKindFor, type TypedAnswer } from './Flashcard';
import { GradeBar } from './GradeBar';
import { Progress } from '../../components/ui';
import { IconClose } from '../../components/Icons';
import { formatDuration } from '../../lib/date';
import { stop as stopTts } from '../../lib/tts';

const REQUEUE_WINDOW_MS = 20 * 60_000;
const MAX_REPEATS = 4;

export function SessionPage() {
  const { settings } = useSettings();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const [queue, setQueue] = useState<QueueItem[] | null>(null);
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [typed, setTyped] = useState<TypedAnswer | null>(null);
  const [pool, setPool] = useState<Card[]>([]);
  const [done, setDone] = useState<{ reviews: number; again: number; timeMs: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const shownAt = useRef<number>(Date.now());
  const repeats = useRef<Map<string, number>>(new Map());
  const stats = useRef({ reviews: 0, again: 0, timeMs: 0 });
  const mode = params.get('mode') ?? 'daily';

  useEffect(() => {
    let alive = true;
    (async () => {
      const q = mode === 'daily'
        ? await buildQueue(settings)
        : await buildPracticeQueue(settings, {
            category: params.get('category') ?? undefined, level: params.get('level') ?? undefined,
            onlyDifficult: params.get('difficult') === '1', dir: (params.get('dir') as Direction) ?? 'en-sk', limit: 20,
          });
      const all = await db.cards.toArray();
      if (alive) { setPool(all); setQueue(q); shownAt.current = Date.now(); }
    })();
    return () => { alive = false; stopTts(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const current = queue && index < queue.length ? queue[index] : null;

  const onGrade = useCallback(async (grade: Grade) => {
    if (!current || busy) return;
    setBusy(true);
    const elapsed = Date.now() - shownAt.current;
    const next = await gradeCard({
      state: current.state, mode: current.mode, grade, elapsedMs: elapsed, isNew: current.isNew,
      kind: mode === 'daily' ? 'review' : 'practice', typedAnswer: typed?.answer, typedCorrect: typed ? typed.result !== 'wrong' : undefined,
    });
    stats.current.reviews += 1; stats.current.timeMs += Math.min(elapsed, 120_000); if (grade === 1) stats.current.again += 1;
    const q = [...queue!];
    const dueMs = new Date(next.fsrs.due).getTime() - Date.now();
    const count = repeats.current.get(current.state.id) ?? 0;
    if (dueMs < REQUEUE_WINDOW_MS && count < MAX_REPEATS) {
      repeats.current.set(current.state.id, count + 1);
      q.push({ ...current, state: next, isNew: false, mode: current.mode === 'listen' ? 'read' : current.mode });
    }
    setQueue(q);
    setTyped(null);
    setRevealed(false);
    if (index + 1 >= q.length) setDone({ ...stats.current });
    setIndex(index + 1);
    shownAt.current = Date.now();
    setBusy(false);
  }, [current, busy, queue, index, typed, mode]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!current) return;
      if (!revealed && (e.key === ' ' || e.key === 'Enter') && !(e.target instanceof HTMLInputElement)) { e.preventDefault(); setRevealed(true); }
      else if (revealed && ['1', '2', '3', '4'].includes(e.key)) onGrade(Number(e.key) as Grade);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [current, revealed, onGrade]);

  if (!queue) return <main className="page full"><div className="empty">Pripravujem kartičky…</div></main>;

  if (done || !current) {
    const s = done ?? stats.current;
    const success = s.reviews ? Math.round(((s.reviews - s.again) / s.reviews) * 100) : 0;
    return (
      <main className="page full">
        <div className="flashcard" style={{ flex: 'none' }} data-testid="session-done">
          <h1>{s.reviews ? 'Hotovo!' : 'Nie je čo opakovať'}</h1>
          {s.reviews > 0 && (
            <>
              <div className="stat-grid" style={{ width: '100%' }}>
                <div className="stat"><div className="value">{s.reviews}</div><div className="label">kartičiek</div></div>
                <div className="stat"><div className="value" style={{ color: success >= 80 ? 'var(--good)' : 'var(--hard)' }}>{success} %</div><div className="label">úspešnosť</div></div>
              </div>
              <p className="muted">Čas: {formatDuration(s.timeMs)}</p>
            </>
          )}
          {!s.reviews && <p className="muted">Pre tento výber momentálne nie sú žiadne kartičky.</p>}
          <button type="button" className="btn primary lg block" onClick={() => nav('/')}>Späť na Dnes</button>
        </div>
      </main>
    );
  }

  const suggested: Grade | null = typed ? (typed.result === 'exact' ? 3 : typed.result === 'close' ? 2 : 1) : null;
  const total = queue.length;
  return (
    <main className="page full">
      <div className="row">
        <button type="button" className="btn icon" aria-label="Ukončiť" onClick={() => nav(-1)}><IconClose /></button>
        <div className="grow"><Progress value={index} max={total} /></div>
        <span className="chip" data-testid="progress-label">{index + 1} / {total}</span>
      </div>
      <div className="session">
        <Flashcard card={current.card} mode={current.mode} dir={current.dir} revealed={revealed} isNew={current.isNew} pool={pool} typed={typed}
          onReveal={(t) => { setTyped(t ?? null); setRevealed(true); }} />
        {!revealed ? (
          <button type="button" className={`btn lg block ${inputKindFor(settings.answerMode, current.dir) ? 'outline' : 'primary'}`} data-testid="reveal" onClick={() => setRevealed(true)}>
            {inputKindFor(settings.answerMode, current.dir) ? 'Neviem – zobraziť odpoveď' : 'Zobraziť odpoveď'}
          </button>
        ) : (
          <GradeBar fsrs={current.state.fsrs} onGrade={onGrade} suggested={suggested} disabled={busy} />
        )}
      </div>
    </main>
  );
}
