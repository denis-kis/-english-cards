import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { db } from '../../db/db';
import { useSettings } from '../../store/settings';
import { cardsToCsv, downloadText, exportBackup, restoreBackup, validateBackup, type BackupFile } from '../import/importExport';
import { toast } from '../../components/ui';
import { IconBack } from '../../components/Icons';
import { todayKey } from '../../lib/date';

export function BackupPage() {
  const nav = useNavigate();
  const { settings, update } = useSettings();
  const [pending, setPending] = useState<BackupFile | null>(null);
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const doExport = async () => {
    const data = await exportBackup();
    downloadText(`english-cards-zaloha-${todayKey()}.json`, JSON.stringify(data));
    await update({ lastBackupAt: Date.now() });
    toast(`Záloha: ${data.cards.length} kartičiek, ${data.logs.length} záznamov histórie`);
  };
  const doExportCsv = async () => { downloadText(`english-cards-karticky-${todayKey()}.csv`, cardsToCsv(await db.cards.toArray()), 'text/csv'); };
  const onFile = async (f: File | undefined) => {
    if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      if (!validateBackup(data)) { toast('Toto nie je záloha English Cards.'); return; }
      setPending(data);
    } catch { toast('Súbor sa nepodarilo prečítať.'); }
  };
  const restore = async (mode: 'replace' | 'merge') => {
    if (!pending) return;
    if (mode === 'replace' && !confirm('Nahradiť VŠETKY súčasné dáta zálohou? Táto akcia je nevratná.')) return;
    await restoreBackup(pending, mode);
    await useSettings.getState().load();
    setPending(null);
    toast('Obnovené. Aplikácia sa znovu načíta.');
    setTimeout(() => window.location.reload(), 800);
  };
  const askPersist = async () => {
    if (!navigator.storage?.persist) { setPersisted(false); return; }
    setPersisted(await navigator.storage.persist());
  };

  return (
    <main className="page">
      <header className="page-header">
        <button type="button" className="btn icon" aria-label="Späť" onClick={() => nav(-1)}><IconBack /></button>
        <h1 style={{ fontSize: '1.2rem' }}>Záloha a obnova</h1><span />
      </header>
      <div className="notice danger">
        <strong>Dôležité:</strong> všetky dáta (kartičky, história učenia, výsledky testu, nastavenia) sú uložené iba v tomto prehliadači/zariadení. Ak vymažete dáta Safari alebo odstránite aplikáciu z plochy, pokrok sa stratí. Zálohujte si ich pravidelne – súbor si uložte do iCloud Drive alebo Súborov.
      </div>
      <section className="card stack">
        <h2>Export</h2>
        <button type="button" className="btn primary lg block" onClick={doExport} data-testid="export-backup">Stiahnuť kompletnú zálohu (JSON)</button>
        <button type="button" className="btn outline block" onClick={doExportCsv}>Exportovať len kartičky (CSV)</button>
        <p className="small muted">Posledná záloha: {settings.lastBackupAt ? new Date(settings.lastBackupAt).toLocaleString('sk-SK') : 'ešte žiadna'}</p>
      </section>
      <section className="card stack">
        <h2>Obnova zo zálohy</h2>
        <button type="button" className="btn outline block" onClick={() => fileRef.current?.click()}>Vybrať súbor zálohy</button>
        <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={e => onFile(e.target.files?.[0])} data-testid="restore-file" />
        {pending && (
          <div className="stack" data-testid="restore-preview">
            <p className="small">Záloha z {new Date(pending.exportedAt).toLocaleString('sk-SK')}: {pending.cards.length} kartičiek, {pending.states.length} stavov učenia, {pending.logs.length} záznamov histórie.</p>
            <button type="button" className="btn primary block" onClick={() => restore('merge')} data-testid="restore-merge">Zlúčiť so súčasnými dátami</button>
            <button type="button" className="btn danger block" onClick={() => restore('replace')} data-testid="restore-replace">Nahradiť všetko zálohou</button>
          </div>
        )}
      </section>
      <section className="card stack">
        <h2>Trvalé úložisko</h2>
        <p className="small muted">Požiadajte prehliadač, aby dáta aplikácie nemazal automaticky pri nedostatku miesta.</p>
        <button type="button" className="btn outline block" onClick={askPersist}>Požiadať o trvalé úložisko</button>
        {persisted === true && <div className="notice ok">Úložisko je označené ako trvalé.</div>}
        {persisted === false && <div className="notice">Prehliadač to nepovolil alebo nepodporuje. Na iPhone pomáha pridať aplikáciu na plochu a pravidelne ju používať.</div>}
      </section>
    </main>
  );
}
