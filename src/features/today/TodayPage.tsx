import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useSettings } from '../../store/settings';
import { countToday, type QueueCounts } from '../review/queue';
import { computeOverview, type Overview } from '../stats/stats';
import { getProgress, type PlacementProgress } from '../placement/placement';
import { Stat } from '../../components/ui';
import { IconFlame } from '../../components/Icons';
import { formatDuration } from '../../lib/date';

export function TodayPage() {
  const { settings } = useSettings();
  const nav = useNavigate();
  const [counts, setCounts] = useState<QueueCounts | null>(null);
  const [ov, setOv] = useState<Overview | null>(null);
  const [pl, setPl] = useState<PlacementProgress | null>(null);
  useEffect(() => {
    let alive = true;
    (async () => {
      const [c, o, p] = await Promise.all([countToday(settings), computeOverview(), getProgress()]);
      if (alive) { setCounts(c); setOv(o); setPl(p); }
    })();
    return () => { alive = false; };
  }, [settings]);

  const total = counts ? counts.due + Math.min(counts.newAvailable, counts.newRemaining) * settings.directions.length : 0;
  const minutes = Math.max(1, Math.round(total * 0.45));
  const showPlacement = !settings.placementDone && pl && !pl.finished;

  return (
    <main className="page">
      <header className="page-header">
        <h1>Dnes</h1>
        {ov && ov.streakDays > 0 && <span className="chip hard"><IconFlame width={16} height={16} /> {ov.streakDays} {ov.streakDays === 1 ? 'deň' : ov.streakDays < 5 ? 'dni' : 'dní'}</span>}
      </header>

      {showPlacement && (
        <section className="card stack" data-testid="placement-cta">
          <h2>{pl.answered ? 'Pokračovať vo vstupnom teste' : 'Začnite vstupným testom'}</h2>
          <p className="muted">Rýchlo zistíme, ktoré slová už poznáte z Duolinga, aby ste sa neučili to, čo už viete. Test môžete kedykoľvek prerušiť a pokračovať neskôr.</p>
          {pl.answered > 0 && <p className="small muted">Zodpovedané: {pl.answered} · poznám {pl.know} · neisté {pl.unsure} · nepoznám {pl.dont}</p>}
          <div className="row">
            <button type="button" className="btn primary grow" onClick={() => nav('/placement')}>{pl.answered ? 'Pokračovať' : 'Spustiť test'}</button>
            <button type="button" className="btn outline" onClick={() => useSettings.getState().update({ placementDone: true })}>Preskočiť</button>
          </div>
        </section>
      )}

      <section className="card stack">
        <div className="row between">
          <h2>Denný tréning</h2>
          {counts && <span className="chip">{minutes} min</span>}
        </div>
        {counts ? (
          <div className="stat-grid">
            <Stat value={counts.due} label="na zopakovanie" tone={counts.due ? 'hard' : undefined} />
            <Stat value={Math.min(counts.newAvailable, counts.newRemaining)} label={`nových (limit ${settings.dailyNewLimit}/deň)`} tone="accent" />
          </div>
        ) : <p className="muted">Načítavam…</p>}
        <button type="button" className="btn primary lg block" data-testid="start-session" disabled={!counts || total === 0} onClick={() => nav('/session?mode=daily')}>
          {total === 0 && counts ? 'Dnes máte všetko hotové 🎉' : 'Začať učenie'}
        </button>
        <Link to="/pairs?variant=listen" className="btn outline block">Dvojice: počúvaj a spáruj (5 min)</Link>
        {counts && total === 0 && (
          <p className="small muted center">Chcete sa učiť viac? <Link to="/learn">Precvičte si kategóriu</Link> alebo zvýšte denný limit v nastaveniach.</p>
        )}
      </section>

      {ov && (
        <section className="stat-grid">
          <Stat value={ov.todayReviews} label="dnes zopakované" />
          <Stat value={ov.todaySuccess == null ? '–' : `${Math.round(ov.todaySuccess * 100)} %`} label="dnešná úspešnosť" tone={ov.todaySuccess == null ? undefined : ov.todaySuccess >= 0.8 ? 'good' : 'hard'} />
          <Stat value={formatDuration(ov.todayTimeMs)} label="čas dnes" />
          <Stat value={ov.mastered} label="zvládnuté slová" tone="good" />
        </section>
      )}

      {!settings.lastBackupAt && ov && ov.todayReviews + ov.mastered + ov.learning > 30 && (
        <div className="notice">Vaše dáta sú uložené len v tomto zariadení. <Link to="/settings/backup">Urobte si zálohu</Link>, aby ste pri vymazaní dát prehliadača neprišli o pokrok.</div>
      )}
    </main>
  );
}
