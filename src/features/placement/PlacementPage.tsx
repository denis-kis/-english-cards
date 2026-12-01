import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Card, PlacementAnswer } from '../../db/types';
import { POS_LABELS } from '../../db/types';
import { useSettings } from '../../store/settings';
import { answerPlacement, finishPlacement, nextPlacementCard, placementCandidates, resetPlacement, type PlacementProgress } from './placement';
import { AnswerInput, resultLabel, type AnswerResult } from '../../components/AnswerInput';
import { buildChoices } from '../review/queue';
import { Progress } from '../../components/ui';
import { IconClose, IconSpeaker } from '../../components/Icons';
import { useTts } from '../../hooks/useTts';

export function PlacementPage() {
  const nav = useNavigate();
  const { settings, update } = useSettings();
  const { say, status } = useTts();
  const [item, setItem] = useState<{ card: Card; progress: PlacementProgress } | null | undefined>(undefined);
  const [revealed, setRevealed] = useState(false);
  const [recalled, setRecalled] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [pool, setPool] = useState<Card[]>([]);
  const [typed, setTyped] = useState<{ answer: string; result: AnswerResult } | null>(null);
  useEffect(() => { placementCandidates().then(setPool); }, []);

  const load = useCallback(async () => { setItem(await nextPlacementCard()); setRevealed(false); setRecalled(null); setTyped(null); }, []);
  useEffect(() => { load(); }, [load]);

  const answer = async (a: PlacementAnswer) => {
    if (!item || busy) return;
    setBusy(true);
    await answerPlacement(item.card, a, a === 'know' ? recalled : null);
    setBusy(false);
    await load();
  };
  const finish = async () => { await finishPlacement(); await update({ placementDone: true }); nav('/'); };

  // Active answer before revealing: typing, 4 options, or alternating per card (mixed).
  const inputKind = settings.answerMode === 'reveal' ? null : settings.answerMode === 'mixed' ? ((item?.progress.answered ?? 0) % 2 === 0 ? 'choice' : 'typing') : settings.answerMode;
  const choices = useMemo(() => (item && inputKind === 'choice' ? buildChoices(item.card, pool, 'en') : []), [item, pool, inputKind]);

  if (item === undefined) return <main className="page full"><div className="empty">Načítavam…</div></main>;

  if (item === null) {
    return (
      <main className="page full">
        <div className="flashcard" style={{ flex: 'none' }}>
          <h1>Vstupný test je dokončený</h1>
          <p className="muted">Slová označené „poznám“ sa objavia v kontrolnom opakovaní o niekoľko dní. Ostatné sa budete učiť postupne v dennom tréningu.</p>
          <button type="button" className="btn primary lg block" onClick={finish}>Pokračovať na Dnes</button>
          <button type="button" className="btn ghost" onClick={async () => { if (confirm('Naozaj vymazať výsledky vstupného testu a začať odznova?')) { await resetPlacement(); await update({ placementDone: false }); load(); } }}>Začať test odznova</button>
        </div>
      </main>
    );
  }

  const { card, progress } = item;
  const manyUnknown = progress.answered >= 20 && progress.recentDont >= 14;
  return (
    <main className="page full">
      <div className="row">
        <button type="button" className="btn icon" aria-label="Prerušiť test" onClick={() => nav('/')}><IconClose /></button>
        <div className="grow"><Progress value={progress.index} max={progress.total} /></div>
        <span className="chip level">{progress.stageHint}</span>
      </div>
      <p className="small muted center">Zodpovedané {progress.answered} · poznám {progress.know} · neisté {progress.unsure} · nepoznám {progress.dont}</p>
      {manyUnknown && (
        <div className="notice">Posledné slová väčšinou nepoznáte. Môžete test ukončiť – zvyšné slová sa budete učiť v dennom tréningu.
          <div style={{ marginTop: 8 }}><button type="button" className="btn sm outline" onClick={finish}>Ukončiť test teraz</button></div>
        </div>
      )}
      <div className="session">
        <div className="flashcard enter" key={card.id} data-testid="placement-card">
          <div className="meta"><span className="chip">Vstupný test</span><span className="chip level">{card.level}</span></div>
          {!revealed ? (
            <>
              <div className="muted small">Ako sa povie po anglicky…</div>
              <div className={`prompt${card.sk.length > 24 ? ' long' : ''}`} lang="sk">{card.sk}</div>
              <div className="small muted">{POS_LABELS[card.pos]}</div>
              {inputKind ? (
                <AnswerInput kind={inputKind} expected={card.en} choices={choices} lang="en" resetKey={card.id}
                  onAnswer={(answer, result) => { setTyped({ answer, result }); setRecalled(result !== 'wrong'); setRevealed(true); }} />
              ) : (
                <p className="muted small">Skúste si slovo najprv vybaviť (povedať nahlas alebo v duchu), potom ho odkryte.</p>
              )}
            </>
          ) : (
            <>
              <div className="prompt" lang="en">{card.en}</div>
              {settings.showPron && card.pron && <div className="pron">[{card.pron}]</div>}
              {settings.showIpa && card.ipaUK && <div className="ipa">{card.ipaUK}</div>}
              <button type="button" className="btn icon outline" aria-label="Prehrať" disabled={!status.supported} onClick={() => say(card.en)}><IconSpeaker /></button>
              <hr />
              <div className="answer" lang="sk">{card.sk}</div>
              <div className="example"><div>{card.exEn}</div><div className="sk">{card.exSk}</div></div>
              {typed && <div className={`chip ${typed.result === 'exact' ? 'good' : typed.result === 'close' ? 'hard' : 'again'}`} data-testid="typed-result">{resultLabel(typed.result, typed.answer)}</div>}
              {!typed && <div className="row" style={{ justifyContent: 'center' }} role="radiogroup" aria-label="Vybavili ste si slovo?">
                <span className="small muted">Vybavili ste si ho pred odkrytím?</span>
                <button type="button" className={`btn sm ${recalled === true ? 'primary' : 'outline'}`} onClick={() => setRecalled(true)}>Áno</button>
                <button type="button" className={`btn sm ${recalled === false ? 'primary' : 'outline'}`} onClick={() => setRecalled(false)}>Nie</button>
              </div>}
            </>
          )}
        </div>
        {!revealed ? (
          <button type="button" className={`btn lg block ${inputKind ? 'outline' : 'primary'}`} data-testid="placement-reveal" onClick={() => { setRecalled(inputKind ? false : null); setRevealed(true); }}>{inputKind ? 'Neviem – odkryť slovo' : 'Odkryť anglické slovo'}</button>
        ) : (
          <div className="grade-bar" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
            <button type="button" className="grade again" data-testid="placement-dont" disabled={busy} style={typed?.result === 'wrong' ? { borderColor: 'currentColor' } : undefined} onClick={() => answer('dont')}>Nepoznám</button>
            <button type="button" className="grade hard" data-testid="placement-unsure" disabled={busy} style={typed?.result === 'close' ? { borderColor: 'currentColor' } : undefined} onClick={() => answer('unsure')}>Nie som si istý</button>
            <button type="button" className="grade good" data-testid="placement-know" disabled={busy} style={typed?.result === 'exact' ? { borderColor: 'currentColor' } : undefined} onClick={() => answer('know')}>Poznám</button>
          </div>
        )}
      </div>
    </main>
  );
}
