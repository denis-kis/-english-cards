import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import { BUILTIN_CATEGORIES, LEVELS, type Card, type CardState } from '../../db/types';
import { isMastered, State } from '../../fsrs/scheduler';
import { IconChevron, IconPlus } from '../../components/Icons';

type Filter = 'all' | 'new' | 'learning' | 'mastered';

function statusOf(states: CardState[] | undefined): Filter {
  const sts = (states ?? []).filter(s => s.introducedAt || s.fsrs.state !== State.New);
  if (!sts.length) return 'new';
  return sts.every(s => isMastered(s.fsrs)) ? 'mastered' : 'learning';
}

export function VocabPage() {
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const [level, setLevel] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [limit, setLimit] = useState(60);
  const cards = useLiveQuery(() => db.cards.toArray(), []);
  const states = useLiveQuery(() => db.states.toArray(), []);
  const custom = useLiveQuery(() => db.categories.toArray(), []);
  const byCard = useMemo(() => { const m = new Map<string, CardState[]>(); for (const s of states ?? []) { const l = m.get(s.cardId) ?? []; l.push(s); m.set(s.cardId, l); } return m; }, [states]);
  useEffect(() => setLimit(60), [q, cat, level, filter]);

  const list = useMemo(() => {
    if (!cards) return [];
    const needle = q.trim().toLowerCase();
    const res = cards.filter((c: Card) =>
      (!needle || c.en.toLowerCase().includes(needle) || c.sk.toLowerCase().includes(needle)) &&
      (!cat || c.category === cat || c.tags.includes(cat)) && (!level || c.level === level) &&
      (filter === 'all' || statusOf(byCard.get(c.id)) === filter));
    const lv = { A1: 0, A2: 1, B1: 2, B2: 3 };
    res.sort((a, b) => (needle ? Number(b.en.toLowerCase().startsWith(needle)) - Number(a.en.toLowerCase().startsWith(needle)) : 0) || lv[a.level] - lv[b.level] || a.rank - b.rank || a.en.localeCompare(b.en));
    return res;
  }, [cards, q, cat, level, filter, byCard]);

  const catName = (id: string) => BUILTIN_CATEGORIES.find(c => c.id === id)?.name ?? custom?.find(c => c.id === id)?.name ?? id;

  return (
    <main className="page">
      <header className="page-header">
        <h1>Slovná zásoba</h1>
        <Link to="/vocab/new" className="btn sm primary" aria-label="Pridať kartičku"><IconPlus /> Pridať</Link>
      </header>
      <div className="search stack" style={{ gap: 8 }}>
        <input className="input" type="search" placeholder="Hľadať anglicky alebo slovensky…" value={q} onChange={e => setQ(e.target.value)} aria-label="Hľadať" data-testid="vocab-search" />
        <div className="row" style={{ gap: 8 }}>
          <select className="input" value={cat} onChange={e => setCat(e.target.value)} aria-label="Kategória" style={{ flex: 1 }}>
            <option value="">Všetky kategórie</option>
            {BUILTIN_CATEGORIES.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            {custom?.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <select className="input" value={level} onChange={e => setLevel(e.target.value)} aria-label="Úroveň" style={{ width: 90 }}>
            <option value="">Úroveň</option>{LEVELS.map(l => <option key={l} value={l}>{l}</option>)}
          </select>
        </div>
        <div className="seg" role="radiogroup" aria-label="Stav">
          {([['all', 'Všetky'], ['new', 'Nové'], ['learning', 'Učím sa'], ['mastered', 'Zvládnuté']] as [Filter, string][]).map(([v, l]) => (
            <button key={v} type="button" role="radio" aria-checked={filter === v} className={filter === v ? 'active' : ''} onClick={() => setFilter(v)}>{l}</button>
          ))}
        </div>
      </div>
      <p className="small muted">{list.length} kartičiek{cards ? ` z ${cards.length}` : ''}</p>
      <div className="list" data-testid="vocab-list">
        {list.slice(0, limit).map(c => {
          const st = statusOf(byCard.get(c.id));
          return (
            <Link key={c.id} to={`/vocab/${c.id}`} className="list-item">
              <div className="grow" style={{ minWidth: 0 }}>
                <div className="row" style={{ gap: 8 }}><strong lang="en">{c.en}</strong><span className="chip level">{c.level}</span>{c.userEdited && <span className="chip">upravené</span>}</div>
                <div className="muted" lang="sk" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.sk}</div>
                <div className="small muted">{catName(c.category)}</div>
              </div>
              <span className={`chip ${st === 'mastered' ? 'good' : st === 'learning' ? 'accent' : ''}`}>{st === 'new' ? 'nové' : st === 'learning' ? 'učím sa' : 'zvládnuté'}</span>
              <IconChevron className="muted" width={18} />
            </Link>
          );
        })}
        {!list.length && <div className="empty">Nič sa nenašlo.</div>}
      </div>
      {list.length > limit && <button type="button" className="btn outline block" onClick={() => setLimit(l => l + 100)}>Zobraziť ďalšie ({list.length - limit})</button>}
      <Link to="/import" className="btn outline block">Importovať kartičky (CSV / JSON / text)</Link>
    </main>
  );
}
