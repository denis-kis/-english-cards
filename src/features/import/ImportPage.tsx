import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { buildPreview, commitImport, parseImportText, type DuplicateStrategy, type ImportPreview } from './importExport';
import { toast } from '../../components/ui';
import { IconBack } from '../../components/Icons';

export function ImportPage() {
  const nav = useNavigate();
  const [text, setText] = useState('');
  const [errors, setErrors] = useState<string[]>([]);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [strategy, setStrategy] = useState<DuplicateStrategy>('skip');
  const [category, setCategory] = useState('custom:chatgpt');
  const fileRef = useRef<HTMLInputElement>(null);

  const analyse = async (src: string) => {
    const parsed = parseImportText(src);
    setErrors(parsed.errors);
    if (!parsed.rows.length) { setPreview(null); return; }
    setPreview(await buildPreview(parsed.rows, parsed.format, category));
  };
  const onFile = async (f: File | undefined) => { if (!f) return; const t = await f.text(); setText(t); analyse(t); };
  const paste = async () => {
    try { const t = await navigator.clipboard.readText(); setText(t); analyse(t); }
    catch { toast('Schránku sa nepodarilo prečítať – vložte text dlhým podržaním do poľa.'); }
  };
  const commit = async () => {
    if (!preview) return;
    const r = await commitImport(preview, strategy);
    toast(`Importované: ${r.added} nových, ${r.updated} upravených, ${r.skipped} preskočených`);
    nav('/vocab');
  };

  return (
    <main className="page">
      <header className="page-header">
        <button type="button" className="btn icon" aria-label="Späť" onClick={() => nav(-1)}><IconBack /></button>
        <h1 style={{ fontSize: '1.2rem' }}>Import kartičiek</h1><span />
      </header>
      <section className="card stack">
        <p className="muted small">Podporované: CSV/TSV s hlavičkou (<span className="kbd">en, sk, exEn, exSk, pos, level, category</span>), JSON pole kartičiek alebo jednoduché riadky <span className="kbd">anglicky ; slovensky</span>. Presný prompt pre ChatGPT je v súbore <strong>CHATGPT_IMPORT.md</strong>.</p>
        <textarea className="input" data-testid="import-text" placeholder={'en;sk;exEn;exSk\nbollard;kotviaci stĺpik;Tie the rope to the bollard.;Priviaž lano ku kotviacemu stĺpiku.'} value={text} onChange={e => setText(e.target.value)} />
        <div className="row wrap">
          <button type="button" className="btn outline" onClick={paste}>Vložiť zo schránky</button>
          <button type="button" className="btn outline" onClick={() => fileRef.current?.click()}>Vybrať súbor</button>
          <input ref={fileRef} type="file" accept=".csv,.tsv,.txt,.json,text/csv,application/json,text/plain" hidden onChange={e => onFile(e.target.files?.[0])} data-testid="import-file" />
          <button type="button" className="btn primary grow" data-testid="import-analyse" disabled={!text.trim()} onClick={() => analyse(text)}>Skontrolovať</button>
        </div>
        <div className="field"><label htmlFor="imp-cat">Predvolená kategória (ak riadok nemá vlastnú)</label><input id="imp-cat" className="input" value={category} onChange={e => setCategory(e.target.value)} /></div>
      </section>
      {errors.length > 0 && <div className="notice danger">{errors.map((e, i) => <div key={i}>{e}</div>)}</div>}
      {preview && (
        <section className="card stack" data-testid="import-preview">
          <h2>Náhľad</h2>
          <div className="row wrap">
            <span className="chip good">{preview.valid} platných</span>
            {preview.invalid > 0 && <span className="chip again">{preview.invalid} chybných</span>}
            {preview.duplicates > 0 && <span className="chip hard">{preview.duplicates} duplicít</span>}
            <span className="chip">{preview.format.toUpperCase()}</span>
          </div>
          {preview.duplicates > 0 && (
            <div className="field"><label>Duplicity (rovnaký anglický výraz už existuje)</label>
              <div className="seg" role="radiogroup">
                {([['skip', 'Preskočiť'], ['update', 'Aktualizovať'], ['add', 'Pridať znova']] as [DuplicateStrategy, string][]).map(([v, l]) => (
                  <button key={v} type="button" role="radio" aria-checked={strategy === v} className={strategy === v ? 'active' : ''} onClick={() => setStrategy(v)}>{l}</button>
                ))}
              </div>
            </div>
          )}
          <div className="list">
            {preview.rows.slice(0, 50).map(r => (
              <div key={r.index} className="list-item" style={{ alignItems: 'flex-start' }}>
                <div className="grow">
                  <div><strong>{r.card.en || '—'}</strong> <span className="muted">→ {r.card.sk || '—'}</span></div>
                  {r.card.exEn && <div className="small muted">{r.card.exEn}</div>}
                  <div className="row wrap small" style={{ gap: 6 }}>
                    <span className="chip level">{r.card.level}</span><span className="chip">{r.card.pos}</span><span className="chip">{r.card.category.replace(/^custom:/, '')}</span>
                    {r.duplicateOf && <span className="chip hard">duplicita</span>}{r.duplicateInBatch && <span className="chip hard">opakuje sa v súbore</span>}
                  </div>
                  {r.errors.map((e, i) => <div key={i} className="small" style={{ color: 'var(--again)' }}>{e}</div>)}
                  {r.warnings.map((w, i) => <div key={i} className="small" style={{ color: 'var(--hard)' }}>{w}</div>)}
                </div>
              </div>
            ))}
            {preview.rows.length > 50 && <div className="list-item muted small">… a ďalších {preview.rows.length - 50}</div>}
          </div>
          <button type="button" className="btn primary lg block" data-testid="import-commit" disabled={!preview.valid} onClick={commit}>Importovať {preview.valid} kartičiek</button>
        </section>
      )}
      <p className="small muted center"><Link to="/settings/backup">Kompletná záloha a obnova</Link> je v nastaveniach.</p>
    </main>
  );
}
