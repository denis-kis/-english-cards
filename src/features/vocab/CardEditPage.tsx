import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, stateId } from '../../db/db';
import { BUILTIN_CATEGORIES, LEVELS, POS_LABELS, type Card, type CardState, type Level, type Pos } from '../../db/types';
import { toast } from '../../components/ui';
import { IconBack } from '../../components/Icons';
import { SpeakButton } from '../../components/SpeakButton';
import { cardHistory } from '../stats/stats';
import { formatInterval } from '../../lib/date';
import { State, newFsrsCard } from '../../fsrs/scheduler';
import type { ReviewLog } from '../../db/types';

const empty = (): Card => ({ id: '', en: '', sk: '', pron: '', ipaUK: '', ipaUS: '', exEn: '', exSk: '', pos: 'other', level: 'A2', category: 'custom:moje', tags: [], note: '', rank: 99999, source: 'user', userEdited: false, createdAt: 0, updatedAt: 0 });

export function CardEditPage() {
  const { id } = useParams();
  const nav = useNavigate();
  const [card, setCard] = useState<Card | null>(id ? null : empty());
  const [history, setHistory] = useState<ReviewLog[]>([]);
  const [newCat, setNewCat] = useState('');
  const custom = useLiveQuery(() => db.categories.toArray(), []);
  const states = useLiveQuery<CardState[]>(() => (id ? db.states.where('cardId').equals(id).toArray() : Promise.resolve([] as CardState[])), [id]);
  useEffect(() => {
    if (!id) return;
    db.cards.get(id).then(c => setCard(c ?? empty()));
    cardHistory(id).then(setHistory);
  }, [id]);
  if (!card) return <main className="page"><div className="empty">Načítavam…</div></main>;
  const set = (patch: Partial<Card>) => setCard({ ...card, ...patch });

  const save = async () => {
    if (!card.en.trim() || !card.sk.trim()) { toast('Vyplňte anglický výraz a slovenský preklad.'); return; }
    const now = Date.now();
    let category = card.category;
    if (newCat.trim()) {
      category = 'custom:' + newCat.trim().toLowerCase().replace(/\s+/g, '-');
      await db.categories.put({ id: category, name: newCat.trim(), createdAt: now });
    }
    if (card.id) {
      await db.cards.put({ ...card, category, userEdited: card.source === 'builtin' ? true : card.userEdited, updatedAt: now });
    } else {
      await db.cards.add({ ...card, category, id: `u-${now.toString(36)}-${Math.random().toString(36).slice(2, 8)}`, source: 'user', createdAt: now, updatedAt: now });
    }
    toast('Uložené'); nav(-1);
  };
  const remove = async () => {
    if (!card.id || !confirm('Vymazať kartičku aj s históriou učenia?')) return;
    await db.transaction('rw', db.cards, db.states, db.logs, db.placement, async () => {
      await db.cards.delete(card.id);
      await db.states.bulkDelete([stateId(card.id, 'en-sk'), stateId(card.id, 'sk-en')]);
      await db.logs.where('cardId').equals(card.id).delete();
      await db.placement.delete(card.id);
    });
    toast('Vymazané'); nav('/vocab');
  };
  const resetProgress = async () => {
    if (!card.id || !confirm('Vynulovať pokrok učenia tejto kartičky? Začne sa učiť ako nová.')) return;
    await db.states.bulkDelete([stateId(card.id, 'en-sk'), stateId(card.id, 'sk-en')]);
    toast('Pokrok vynulovaný');
  };
  const toggleSuspend = async () => {
    const sts = states ?? [];
    const suspended = sts.length > 0 && sts.every(s => s.suspended);
    for (const dir of ['en-sk', 'sk-en'] as const) {
      const st = await db.states.get(stateId(card.id, dir));
      if (st) await db.states.put({ ...st, suspended: !suspended });
      else if (!suspended) await db.states.put({ id: stateId(card.id, dir), cardId: card.id, dir, fsrs: newFsrsCard(), suspended: true, introducedAt: null, updatedAt: Date.now() });
    }
    toast(suspended ? 'Kartička je opäť aktívna' : 'Kartička je pozastavená');
  };
  const isSuspended = (states?.length ?? 0) > 0 && states!.every(s => s.suspended);

  return (
    <main className="page">
      <header className="page-header">
        <button type="button" className="btn icon" aria-label="Späť" onClick={() => nav(-1)}><IconBack /></button>
        <h1 style={{ fontSize: '1.2rem' }}>{card.id ? 'Upraviť kartičku' : 'Nová kartička'}</h1>
        <button type="button" className="btn sm primary" onClick={save} data-testid="save-card">Uložiť</button>
      </header>

      <section className="card stack">
        <div className="field"><label htmlFor="f-en">Anglicky</label><div className="row"><input id="f-en" className="input" lang="en" value={card.en} onChange={e => set({ en: e.target.value })} data-testid="f-en" />{card.en && <SpeakButton text={card.en} />}</div></div>
        <div className="field"><label htmlFor="f-sk">Slovensky</label><input id="f-sk" className="input" lang="sk" value={card.sk} onChange={e => set({ sk: e.target.value })} data-testid="f-sk" /></div>
        <div className="field"><label htmlFor="f-pron">Približná výslovnosť</label><input id="f-pron" className="input" value={card.pron} onChange={e => set({ pron: e.target.value })} placeholder="napr. bjútiful" /></div>
        <div className="field"><label htmlFor="f-ipa">IPA</label><input id="f-ipa" className="input" value={card.ipaUK} onChange={e => set({ ipaUK: e.target.value })} placeholder="/ˈbjuːtɪfl/" /></div>
        <div className="field"><label htmlFor="f-exen">Príklad (EN)</label><div className="row"><input id="f-exen" className="input" lang="en" value={card.exEn} onChange={e => set({ exEn: e.target.value })} />{card.exEn && <SpeakButton text={card.exEn} />}</div></div>
        <div className="field"><label htmlFor="f-exsk">Príklad (SK)</label><input id="f-exsk" className="input" lang="sk" value={card.exSk} onChange={e => set({ exSk: e.target.value })} /></div>
        <div className="row">
          <div className="field grow"><label htmlFor="f-pos">Slovný druh</label>
            <select id="f-pos" className="input" value={card.pos} onChange={e => set({ pos: e.target.value as Pos })}>{(Object.keys(POS_LABELS) as Pos[]).map(p => <option key={p} value={p}>{POS_LABELS[p]}</option>)}</select></div>
          <div className="field" style={{ width: 100 }}><label htmlFor="f-level">Úroveň</label>
            <select id="f-level" className="input" value={card.level} onChange={e => set({ level: e.target.value as Level })}>{LEVELS.map(l => <option key={l} value={l}>{l}</option>)}</select></div>
        </div>
        <div className="field"><label htmlFor="f-cat">Kategória</label>
          <select id="f-cat" className="input" value={card.category} onChange={e => set({ category: e.target.value })}>
            {BUILTIN_CATEGORIES.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            {custom?.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            {!custom?.some(c => c.id === card.category) && !BUILTIN_CATEGORIES.some(c => c.id === card.category) && <option value={card.category}>{card.category.replace(/^custom:/, '')}</option>}
          </select>
          <input className="input" placeholder="…alebo nová vlastná kategória" value={newCat} onChange={e => setNewCat(e.target.value)} />
        </div>
        <div className="field"><label htmlFor="f-note">Poznámka</label><input id="f-note" className="input" value={card.note} onChange={e => set({ note: e.target.value })} /></div>
        {card.source === 'builtin' && <p className="small muted">Vstavaná kartička. Po uložení sa označí ako upravená a budúce aktualizácie slovníka ju neprepíšu.</p>}
      </section>

      {card.id && (
        <section className="card stack">
          <h2>Pokrok učenia</h2>
          {(states ?? []).filter(s => s.introducedAt).length === 0 && <p className="muted">Ešte sa neučila.</p>}
          {(states ?? []).filter(s => s.introducedAt).map(s => (
            <div key={s.id} className="row between small">
              <span className="chip">{s.dir === 'en-sk' ? 'EN → SK' : 'SK → EN'}</span>
              <span className="muted">{s.fsrs.state === State.Review ? 'opakovanie' : s.fsrs.state === State.New ? 'nové' : 'učím sa'} · stabilita {formatInterval(s.fsrs.stability)} · obťažnosť {s.fsrs.difficulty.toFixed(1)} · výpadky {s.fsrs.lapses}</span>
            </div>
          ))}
          {history.length > 0 && <p className="small muted">História: {history.length} opakovaní, posledné {new Date(history[history.length - 1].reviewedAt).toLocaleDateString('sk-SK')}.</p>}
          <div className="row wrap">
            <button type="button" className="btn sm outline" onClick={toggleSuspend}>{isSuspended ? 'Obnoviť' : 'Pozastaviť'}</button>
            <button type="button" className="btn sm outline" onClick={resetProgress}>Vynulovať pokrok</button>
            <button type="button" className="btn sm danger" onClick={remove}>Vymazať</button>
          </div>
        </section>
      )}
    </main>
  );
}
