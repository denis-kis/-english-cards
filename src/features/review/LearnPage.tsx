import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { db } from '../../db/db';
import { BUILTIN_CATEGORIES, LEVELS, type CustomCategory, type Direction } from '../../db/types';
import { useSettings } from '../../store/settings';
import { getProgress, type PlacementProgress } from '../placement/placement';
import { Segmented } from '../../components/ui';
import { IconChevron } from '../../components/Icons';

export function LearnPage() {
  const nav = useNavigate();
  const { settings } = useSettings();
  const [pl, setPl] = useState<PlacementProgress | null>(null);
  const [custom, setCustom] = useState<CustomCategory[]>([]);
  const [dir, setDir] = useState<Direction>('en-sk');
  const [activity, setActivity] = useState<'cards' | 'pairs'>('cards');
  const [variant, setVariant] = useState<'listen' | 'read' | 'reverse'>('listen');
  const [counts, setCounts] = useState<Record<string, number>>({});
  useEffect(() => {
    getProgress().then(setPl);
    db.categories.toArray().then(setCustom);
    db.cards.toArray().then(cards => {
      const c: Record<string, number> = {};
      for (const card of cards) { c[card.category] = (c[card.category] ?? 0) + 1; for (const t of card.tags) c[t] = (c[t] ?? 0) + 1; c['L' + card.level] = (c['L' + card.level] ?? 0) + 1; }
      setCounts(c);
    });
  }, []);
  const go = (params: Record<string, string>) => nav(activity === 'pairs'
    ? '/pairs?' + new URLSearchParams({ variant, ...params }).toString()
    : '/session?' + new URLSearchParams({ mode: 'practice', dir, ...params }).toString());

  return (
    <main className="page">
      <header className="page-header"><h1>Učenie</h1></header>

      <section className="card stack">
        <h2>Vstupný test</h2>
        {pl && (pl.finished || settings.placementDone) ? (
          <p className="muted">Hotovo – poznám {pl.know}, neisté {pl.unsure}, nepoznám {pl.dont}. Výsledky nájdete v štatistikách.</p>
        ) : (
          <p className="muted">{pl?.answered ? `Rozpracované: ${pl.answered} slov. ` : ''}Zistí, čo už poznáte (A1 → A2), a nastaví opakovanie.</p>
        )}
        <Link className="btn outline block" to="/placement">{pl?.answered ? 'Pokračovať / prezrieť' : 'Spustiť vstupný test'}</Link>
      </section>

      <section className="card stack">
        <h2>Denný tréning</h2>
        <p className="muted">Opakovanie podľa FSRS + {settings.dailyNewLimit} nových slov denne.</p>
        <Link className="btn primary block" to="/session?mode=daily">Začať denný tréning</Link>
      </section>

      <section className="card stack">
        <h2>Precvičovanie</h2>
        <Segmented value={activity} onChange={setActivity} ariaLabel="Typ cvičenia" options={[{ value: 'cards', label: 'Kartičky' }, { value: 'pairs', label: 'Dvojice' }]} />
        {activity === 'cards' ? (
          <>
            <p className="small muted">Smer prekladu pre precvičovanie:</p>
            <Segmented value={dir} onChange={setDir} ariaLabel="Smer" options={[{ value: 'en-sk', label: 'EN → SK' }, { value: 'sk-en', label: 'SK → EN' }]} />
            <button type="button" className="btn outline block" onClick={() => go({ difficult: '1' })}>Najťažšie slová</button>
          </>
        ) : (
          <>
            <p className="small muted">Spárujte slová ako v Duolingu – ťuknite na slovo vľavo a jeho preklad vpravo.</p>
            <Segmented value={variant} onChange={setVariant} ariaLabel="Variant dvojíc" options={[{ value: 'listen', label: 'Počúvanie' }, { value: 'read', label: 'EN → SK' }, { value: 'reverse', label: 'SK → EN' }]} />
            <button type="button" className="btn primary block" data-testid="pairs-start" onClick={() => go({})}>Hrať s mojimi slovami</button>
          </>
        )}
        <p className="small muted">…alebo vyberte úroveň či kategóriu nižšie.</p>
        <div className="row wrap">
          {LEVELS.map(l => <button key={l} type="button" className="btn sm outline" onClick={() => go({ level: l })}>{l} <span className="muted">({counts['L' + l] ?? 0})</span></button>)}
        </div>
      </section>

      <section className="stack">
        <h2>Kategórie</h2>
        <div className="list">
          {BUILTIN_CATEGORIES.map(c => (
            <button key={c.id} type="button" className="list-item" onClick={() => go({ category: c.id })}>
              <div className="grow"><div>{c.name}</div><div className="small muted">{c.desc}</div></div>
              <span className="chip">{counts[c.id] ?? 0}</span><IconChevron className="muted" width={18} />
            </button>
          ))}
          {custom.map(c => (
            <button key={c.id} type="button" className="list-item" onClick={() => go({ category: c.id })}>
              <div className="grow"><div>{c.name}</div><div className="small muted">Vlastná kategória</div></div>
              <span className="chip">{counts[c.id] ?? 0}</span><IconChevron className="muted" width={18} />
            </button>
          ))}
        </div>
      </section>
    </main>
  );
}
