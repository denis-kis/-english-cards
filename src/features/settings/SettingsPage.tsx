import { Link } from 'react-router-dom';
import { useSettings } from '../../store/settings';
import { BUILTIN_CATEGORIES, LEVELS, type Direction, type Level } from '../../db/types';
import { Segmented, Toggle } from '../../components/ui';
import { useTts } from '../../hooks/useTts';
import { BUILTIN_VERSION, BUILTIN_COUNT } from '../../db/seed';

export function SettingsPage() {
  const { settings: s, update } = useSettings();
  const { say, warning, status } = useTts();
  const toggleIn = <T,>(arr: T[], v: T, min = 1): T[] => (arr.includes(v) ? (arr.length > min ? arr.filter(x => x !== v) : arr) : [...arr, v]);
  return (
    <main className="page">
      <header className="page-header"><h1>Nastavenia</h1></header>

      <section className="card stack">
        <h2>Denný tréning</h2>
        <div className="field"><label htmlFor="s-new">Nové slová denne: <strong>{s.dailyNewLimit}</strong></label>
          <input id="s-new" type="range" min={0} max={40} step={1} value={s.dailyNewLimit} onChange={e => update({ dailyNewLimit: Number(e.target.value) })} /></div>
        <div className="field"><label htmlFor="s-rev">Max. opakovaní za deň: <strong>{s.dailyReviewLimit === 0 ? 'bez limitu' : s.dailyReviewLimit}</strong></label>
          <input id="s-rev" type="range" min={0} max={300} step={10} value={s.dailyReviewLimit} onChange={e => update({ dailyReviewLimit: Number(e.target.value) })} /></div>
        <p className="small muted">Pri 10 nových slovách a opakovaní podľa FSRS vychádza učenie na približne 15 minút denne.</p>
        <div className="field"><label>Smery prekladu</label>
          <div className="row wrap">
            {(['en-sk', 'sk-en'] as Direction[]).map(d => <button key={d} type="button" className={`btn sm ${s.directions.includes(d) ? 'primary' : 'outline'}`} aria-pressed={s.directions.includes(d)} onClick={() => update({ directions: toggleIn(s.directions, d) })}>{d === 'en-sk' ? 'EN → SK' : 'SK → EN'}</button>)}
          </div></div>
        <Toggle checked={s.listeningMode} onChange={v => update({ listeningMode: v })} label="Počúvanie" hint="Časť kartičiek EN → SK sa najprv len prehrá" />
        <Toggle checked={s.clozeMode} onChange={v => update({ clozeMode: v })} label="Dopĺňanie slova vo vete" hint="Časť kartičiek SK → EN ako veta s medzerou" />
        <div className="field"><label>Spôsob odpovede</label>
          <Segmented value={s.answerMode} onChange={v => update({ answerMode: v })} ariaLabel="Spôsob odpovede" options={[{ value: 'reveal', label: 'Odkryť' }, { value: 'choice', label: 'Výber zo 4' }, { value: 'typing', label: 'Písanie' }, { value: 'mixed', label: 'Striedať' }]} />
          <p className="small muted">Striedať = EN → SK výber zo 4 možností, SK → EN písanie. Odpoveď môžete vždy aj len odkryť. Platí aj pre vstupný test.</p></div>
        <div className="field"><label>Úrovne nových slov</label>
          <div className="row wrap">{LEVELS.map(l => <button key={l} type="button" className={`btn sm ${s.newCardLevels.includes(l) ? 'primary' : 'outline'}`} aria-pressed={s.newCardLevels.includes(l)} onClick={() => update({ newCardLevels: toggleIn(s.newCardLevels, l as Level) })}>{l}</button>)}</div></div>
        <div className="field"><label>Kategórie pre nové slová</label>
          <div className="row wrap">{BUILTIN_CATEGORIES.map(c => <button key={c.id} type="button" className={`btn sm ${s.enabledCategories.includes(c.id) ? 'primary' : 'outline'}`} aria-pressed={s.enabledCategories.includes(c.id)} onClick={() => update({ enabledCategories: toggleIn(s.enabledCategories, c.id) })}>{c.name}</button>)}</div></div>
      </section>

      <section className="card stack">
        <h2>Výslovnosť</h2>
        <Segmented value={s.ttsAccent} onChange={v => update({ ttsAccent: v })} ariaLabel="Prízvuk" options={[{ value: 'en-GB', label: 'Britská' }, { value: 'en-US', label: 'Americká' }]} />
        <div className="field"><label htmlFor="s-rate">Rýchlosť: <strong>{s.ttsRate.toFixed(2)}×</strong></label>
          <input id="s-rate" type="range" min={0.6} max={1.3} step={0.05} value={s.ttsRate} onChange={e => update({ ttsRate: Number(e.target.value) })} /></div>
        <Toggle checked={s.ttsAutoplay} onChange={v => update({ ttsAutoplay: v })} label="Automaticky prehrať" hint="Pri zobrazení anglického slova" />
        <Toggle checked={s.showPron} onChange={v => update({ showPron: v })} label="Približná výslovnosť" hint="napr. [bjútiful]" />
        <Toggle checked={s.showIpa} onChange={v => update({ showIpa: v })} label="IPA prepis" hint="napr. /ˈbjuːtɪfl/" />
        <div className="row"><button type="button" className="btn outline" onClick={() => say('Welcome aboard. The ship departs at six.')}>Vyskúšať hlas</button><span className="small muted">{status.voices.filter(v => v.lang.toLowerCase().startsWith('en')).length} anglických hlasov</span></div>
        {warning && <div className="notice">{warning}</div>}
      </section>

      <section className="card stack">
        <h2>Vzhľad a čitateľnosť</h2>
        <Segmented value={s.theme} onChange={v => update({ theme: v })} ariaLabel="Režim" options={[{ value: 'system', label: 'Systém' }, { value: 'light', label: 'Svetlý' }, { value: 'dark', label: 'Tmavý' }]} />
        <div className="field"><label htmlFor="s-font">Veľkosť písma: <strong>{Math.round(s.fontScale * 100)} %</strong></label>
          <input id="s-font" type="range" min={0.85} max={1.5} step={0.05} value={s.fontScale} onChange={e => update({ fontScale: Number(e.target.value) })} /></div>
        <div className="field"><label htmlFor="s-ls">Rozostup písmen: <strong>{s.letterSpacing.toFixed(2)} em</strong></label>
          <input id="s-ls" type="range" min={0} max={0.12} step={0.01} value={s.letterSpacing} onChange={e => update({ letterSpacing: Number(e.target.value) })} /></div>
        <div className="field"><label htmlFor="s-lh">Rozostup riadkov: <strong>{s.lineHeight.toFixed(1)}</strong></label>
          <input id="s-lh" type="range" min={1.3} max={2.1} step={0.1} value={s.lineHeight} onChange={e => update({ lineHeight: Number(e.target.value) })} /></div>
        <Toggle checked={s.animations} onChange={v => update({ animations: v })} label="Animácie" hint="Vypnite pre menej rušivé prostredie" />
      </section>

      <section className="card stack">
        <h2>Dáta</h2>
        <Link to="/settings/backup" className="btn outline block">Záloha a obnova</Link>
        <Link to="/import" className="btn outline block">Import kartičiek</Link>
        <Link to="/settings/guide" className="btn outline block">Inštalácia na iPhone a návod</Link>
        <Toggle checked={s.placementDone} onChange={v => update({ placementDone: v })} label="Vstupný test hotový" hint="Vypnite, ak chcete znova zobraziť výzvu na Dnes" />
        <p className="small muted">Vstavaný slovník: {BUILTIN_COUNT} kartičiek, verzia {BUILTIN_VERSION}. Zdroje: CEFR-J Wordlist (úrovne, slovné druhy), ipa-dict (IPA), vlastné preklady a príklady.</p>
      </section>
    </main>
  );
}
