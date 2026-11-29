import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { computeOverview, type Overview } from './stats';
import { vocabProfile, type VocabProfile } from '../placement/placement';
import { BUILTIN_CATEGORIES, LEVELS } from '../../db/types';
import { MASTERED_STABILITY_DAYS } from '../../fsrs/scheduler';
import { Stat, Progress, Segmented } from '../../components/ui';
import { formatDuration } from '../../lib/date';

function Bars({ data }: { data: Overview['week'] }) {
  const max = Math.max(1, ...data.map(d => d.reviews));
  const labelEvery = data.length > 10 ? 5 : 1;
  return (
    <div className="bars" role="img" aria-label="Počet opakovaní po dňoch">
      {data.map((d, i) => (
        <div key={d.date} className="bar" title={`${d.date}: ${d.reviews} opakovaní, ${d.correct} správne`}>
          <div style={{ height: `${(d.reviews / max) * 85}%` }}>{d.reviews > 0 && <i style={{ height: `${(d.correct / d.reviews) * 100}%` }} />}</div>
          <span>{i % labelEvery === 0 || i === data.length - 1 ? d.date.slice(8) + '.' : ''}</span>
        </div>
      ))}
    </div>
  );
}

export function StatsPage() {
  const [ov, setOv] = useState<Overview | null>(null);
  const [prof, setProf] = useState<VocabProfile | null>(null);
  const [range, setRange] = useState<'week' | 'month'>('week');
  useEffect(() => { computeOverview().then(setOv); vocabProfile().then(setProf); }, []);
  if (!ov) return <main className="page"><div className="empty">Počítam…</div></main>;
  const series = ov[range];
  const sum = series.reduce((a, d) => ({ reviews: a.reviews + d.reviews, correct: a.correct + d.correct, newCards: a.newCards + d.newCards, timeMs: a.timeMs + d.timeMs }), { reviews: 0, correct: 0, newCards: 0, timeMs: 0 });
  return (
    <main className="page">
      <header className="page-header"><h1>Štatistiky</h1></header>
      <section className="stat-grid">
        <Stat value={ov.totalCards} label="kartičiek spolu" />
        <Stat value={ov.newCards} label="nových (neučené)" />
        <Stat value={ov.learning} label="rozpracovaných" tone="accent" />
        <Stat value={ov.mastered} label="zvládnutých" tone="good" />
      </section>
      <p className="small muted">Zvládnuté = kartička je v stave opakovania so stabilitou aspoň {MASTERED_STABILITY_DAYS} dní a aspoň 3 opakovaniami, a to v každom učenom smere.</p>

      <section className="card stack">
        <div className="row between"><h2>Aktivita</h2><Segmented value={range} onChange={setRange} options={[{ value: 'week', label: '7 dní' }, { value: 'month', label: '30 dní' }]} /></div>
        <Bars data={series} />
        <div className="row wrap small muted">
          <span>{sum.reviews} opakovaní</span><span>·</span>
          <span>úspešnosť {sum.reviews ? Math.round((sum.correct / sum.reviews) * 100) : 0} %</span><span>·</span>
          <span>{sum.newCards} nových</span><span>·</span>
          <span>{formatDuration(sum.timeMs)}</span>
        </div>
        <div className="row wrap small muted"><span>Dnes: {ov.todayReviews} opakovaní, {ov.todaySuccess == null ? '–' : Math.round(ov.todaySuccess * 100) + ' %'}, {formatDuration(ov.todayTimeMs)}</span></div>
        <div className="row wrap small muted"><span>Celkový čas učenia: {formatDuration(ov.totalTimeMs)} · séria {ov.streakDays} dní</span></div>
      </section>

      <section className="card stack">
        <h2>Pokrok podľa úrovní</h2>
        <p className="small muted">Úrovne A1–B2 sú orientačné (zdroj: CEFR-J Wordlist a vlastný odhad), nie oficiálna certifikácia.</p>
        {LEVELS.map(l => (
          <div key={l} className="level-row">
            <span className="chip level">{l}</span>
            <Progress value={ov.byLevel[l].introduced} max={ov.byLevel[l].total} />
            <span className="small muted">{ov.byLevel[l].mastered}/{ov.byLevel[l].introduced}/{ov.byLevel[l].total}</span>
          </div>
        ))}
        <p className="small muted">zvládnuté / rozpracované / spolu</p>
      </section>

      {prof && prof.known + prof.unsure + prof.unknown > 0 && (
        <section className="card stack">
          <h2>Profil slovnej zásoby (vstupný test)</h2>
          <div className="row wrap"><span className="chip good">poznám {prof.known}</span><span className="chip hard">neisté {prof.unsure}</span><span className="chip again">nepoznám {prof.unknown}</span></div>
          <p className="small muted">Odhad aktívne známych slov z otestovaných: ~{prof.estimatedKnownWords}. A1: {prof.byLevel.A1.known}/{prof.byLevel.A1.known + prof.byLevel.A1.unsure + prof.byLevel.A1.unknown}, A2: {prof.byLevel.A2.known}/{prof.byLevel.A2.known + prof.byLevel.A2.unsure + prof.byLevel.A2.unknown}.</p>
        </section>
      )}

      <section className="card stack">
        <h2>Kategórie</h2>
        {BUILTIN_CATEGORIES.map(c => { const s = ov.byCategory[c.id]; if (!s) return null; return (
          <div key={c.id} className="level-row" style={{ gridTemplateColumns: '1fr 90px' }}>
            <div><div className="small">{c.name}</div><Progress value={s.introduced} max={s.total} /></div>
            <span className="small muted">{s.mastered}/{s.introduced}/{s.total}</span>
          </div>
        ); })}
      </section>

      <section className="card stack">
        <h2>Najproblematickejšie slovíčka</h2>
        {!ov.problematic.length && <p className="muted">Zatiaľ žiadne – skvelé!</p>}
        <div className="list">
          {ov.problematic.map(p => (
            <Link key={p.card.id} to={`/vocab/${p.card.id}`} className="list-item">
              <div className="grow"><strong>{p.card.en}</strong> <span className="muted">– {p.card.sk}</span></div>
              <span className="chip again">{p.again}× neviem</span>
            </Link>
          ))}
        </div>
        {ov.problematic.length > 0 && <Link to="/session?mode=practice&difficult=1&dir=sk-en" className="btn outline block">Precvičiť ťažké slová</Link>}
      </section>
    </main>
  );
}
