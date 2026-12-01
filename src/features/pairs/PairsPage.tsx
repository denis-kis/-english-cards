import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import type { Card } from '../../db/types';
import { useSettings } from '../../store/settings';
import { useTts } from '../../hooks/useTts';
import { shuffle } from '../review/queue';
import { buildRounds, recordPairsResults, selectPairsCards, type PairResult, type PairsVariant } from './pairs';
import { Progress } from '../../components/ui';
import { IconClose, IconSpeaker } from '../../components/Icons';
import { formatDuration } from '../../lib/date';

type Side = 'left' | 'right';
const WAVE = [3, 6, 9, 14, 10, 16, 12, 18, 9, 15, 11, 7, 4];

function Wave({ seed }: { seed: number }) {
  return (
    <span className="wave" aria-hidden="true">
      {WAVE.map((h, i) => <i key={i} style={{ height: `${((h + seed * 3 + i * 5) % 16) + 4}px` }} />)}
    </span>
  );
}

export function PairsPage() {
  const nav = useNavigate();
  const [params] = useSearchParams();
  const { settings } = useSettings();
  const { say, status } = useTts();
  const variant = (params.get('variant') as PairsVariant) || 'listen';
  const [rounds, setRounds] = useState<Card[][] | null>(null);
  const [round, setRound] = useState(0);
  const [left, setLeft] = useState<Card[]>([]);
  const [right, setRight] = useState<Card[]>([]);
  const [selected, setSelected] = useState<{ side: Side; id: string } | null>(null);
  const [matched, setMatched] = useState<Set<string>>(new Set());
  const [wrong, setWrong] = useState<{ left: string; right: string } | null>(null);
  const [done, setDone] = useState<{ pairs: number; errors: number; timeMs: number } | null>(null);
  const results = useRef<Map<string, PairResult>>(new Map());
  const roundStart = useRef(Date.now());
  const startedAt = useRef(Date.now());

  useEffect(() => {
    let alive = true;
    (async () => {
      const cards = await selectPairsCards(settings, { category: params.get('category') ?? undefined, level: params.get('level') ?? undefined }, Number(params.get('count') ?? 20));
      if (alive) setRounds(buildRounds(cards));
    })();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!rounds || !rounds[round]) return;
    setLeft(shuffle(rounds[round])); setRight(shuffle(rounds[round]));
    setMatched(new Set()); setSelected(null); setWrong(null);
    roundStart.current = Date.now();
    for (const c of rounds[round]) if (!results.current.has(c.id)) results.current.set(c.id, { cardId: c.id, errors: 0, elapsedMs: 0 });
  }, [rounds, round]);

  const leftShowsText = variant !== 'listen';
  const leftIsEnglish = variant !== 'reverse';
  const labelOf = (c: Card, side: Side) => (side === 'left' ? (leftIsEnglish ? c.en : c.sk) : (leftIsEnglish ? c.sk : c.en));
  const playIfEnglish = (c: Card, side: Side) => { if ((side === 'left') === leftIsEnglish) say(c.en); };

  const tap = (side: Side, c: Card) => {
    if (matched.has(c.id) || wrong) return;
    playIfEnglish(c, side);
    if (!selected) { setSelected({ side, id: c.id }); return; }
    if (selected.side === side) { setSelected({ side, id: c.id }); return; }
    const leftId = side === 'left' ? c.id : selected.id;
    const rightId = side === 'right' ? c.id : selected.id;
    if (leftId === rightId) {
      const next = new Set(matched); next.add(c.id); setMatched(next); setSelected(null);
      if (rounds && next.size === rounds[round].length) {
        const elapsed = Date.now() - roundStart.current;
        for (const card of rounds[round]) { const r = results.current.get(card.id)!; r.elapsedMs += Math.round(elapsed / rounds[round].length); }
        setTimeout(async () => {
          if (round + 1 < rounds.length) setRound(round + 1);
          else {
            const all = Array.from(results.current.values());
            await recordPairsResults(all, variant);
            setDone({ pairs: all.length, errors: all.reduce((a, r) => a + r.errors, 0), timeMs: Date.now() - startedAt.current });
          }
        }, 650);
      }
    } else {
      const r = results.current.get(leftId); if (r) r.errors += 1;
      setWrong({ left: leftId, right: rightId });
      setTimeout(() => { setWrong(null); setSelected(null); }, 700);
    }
  };

  const title = useMemo(() => ({ listen: 'Počúvaj a spáruj', read: 'Spáruj EN → SK', reverse: 'Spáruj SK → EN' })[variant], [variant]);

  if (!rounds) return <main className="page full"><div className="empty">Pripravujem dvojice…</div></main>;
  if (!rounds.length) return <main className="page full"><div className="empty">Pre tento výber nie sú žiadne vhodné kartičky.</div><button type="button" className="btn primary" onClick={() => nav(-1)}>Späť</button></main>;

  if (done) {
    const acc = done.pairs ? Math.round(((done.pairs - Math.min(done.pairs, done.errors)) / done.pairs) * 100) : 0;
    return (
      <main className="page full">
        <div className="flashcard" style={{ flex: 'none' }} data-testid="pairs-done">
          <h1>Hotovo!</h1>
          <div className="stat-grid" style={{ width: '100%' }}>
            <div className="stat"><div className="value">{done.pairs}</div><div className="label">dvojíc</div></div>
            <div className="stat"><div className="value" style={{ color: acc >= 80 ? 'var(--good)' : 'var(--hard)' }}>{done.errors}</div><div className="label">chýb</div></div>
          </div>
          <p className="muted">Čas: {formatDuration(done.timeMs)}</p>
          <button type="button" className="btn primary lg block" onClick={() => nav(0)}>Hrať znova</button>
          <button type="button" className="btn outline block" onClick={() => nav('/learn')}>Späť na Učenie</button>
        </div>
      </main>
    );
  }

  const cls = (side: Side, c: Card) => {
    const isSel = selected?.side === side && selected.id === c.id;
    const isWrong = wrong && (side === 'left' ? wrong.left : wrong.right) === c.id;
    return `pair${matched.has(c.id) ? ' matched' : ''}${isSel ? ' selected' : ''}${isWrong ? ' wrong' : ''}`;
  };

  return (
    <main className="page full">
      <div className="row">
        <button type="button" className="btn icon" aria-label="Ukončiť" onClick={() => nav(-1)}><IconClose /></button>
        <div className="grow"><Progress value={round} max={rounds.length} /></div>
        <span className="chip" data-testid="pairs-progress">{round + 1} / {rounds.length}</span>
      </div>
      <h2 className="center" style={{ marginTop: 8 }}>{title}</h2>
      {variant === 'listen' && !status.supported && <div className="notice">Toto zariadenie nevie prehrať výslovnosť – zvoľte variant s textom.</div>}
      <div className="pairs" data-testid="pairs">
        <div className="pairs-col">
          {left.map((c, i) => (
            <button key={c.id} type="button" className={cls('left', c)} data-testid="pair-left" data-card={c.id} lang={leftIsEnglish ? 'en' : 'sk'}
              aria-label={leftShowsText ? labelOf(c, 'left') : `Prehrať slovo ${i + 1}`} onClick={() => tap('left', c)}>
              {leftShowsText ? labelOf(c, 'left') : <><IconSpeaker /><Wave seed={i} /></>}
            </button>
          ))}
        </div>
        <div className="pairs-col">
          {right.map(c => (
            <button key={c.id} type="button" className={cls('right', c)} data-testid="pair-right" data-card={c.id} lang={leftIsEnglish ? 'sk' : 'en'} onClick={() => tap('right', c)}>
              {labelOf(c, 'right')}
            </button>
          ))}
        </div>
      </div>
      <p className="small muted center">Ťuknite na slovo vľavo a potom na jeho preklad vpravo.</p>
    </main>
  );
}
