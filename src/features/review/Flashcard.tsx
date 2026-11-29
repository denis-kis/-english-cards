import { useEffect, useMemo, useRef, useState } from 'react';
import type { Card, Grade, ReviewMode } from '../../db/types';
import { POS_LABELS } from '../../db/types';
import { useSettings } from '../../store/settings';
import { useTts } from '../../hooks/useTts';
import { IconSlow, IconSpeaker } from '../../components/Icons';
import { findInSentence } from './queue';
import { checkAnswer } from './grade';

export interface FlashcardProps {
  card: Card;
  mode: ReviewMode;
  dir: 'sk-en' | 'en-sk';
  revealed: boolean;
  onReveal: (typed?: { answer: string; result: 'exact' | 'close' | 'wrong' }) => void;
  isNew?: boolean;
  suggestedGrade?: Grade | null;
}

function Example({ card, highlight }: { card: Card; highlight: boolean }) {
  const range = highlight ? findInSentence(card.en, card.exEn) : null;
  return (
    <div className="example">
      <div>
        {range ? <>{card.exEn.slice(0, range[0])}<mark>{card.exEn.slice(range[0], range[1])}</mark>{card.exEn.slice(range[1])}</> : card.exEn}
      </div>
      <div className="sk">{card.exSk}</div>
    </div>
  );
}

function Cloze({ card }: { card: Card }) {
  const range = findInSentence(card.en, card.exEn);
  if (!range) return <div className="prompt long">{card.exEn}</div>;
  return (
    <div className="prompt long">
      {card.exEn.slice(0, range[0])}<span className="gap" aria-label="chýbajúce slovo">{' '.repeat(Math.min(10, Math.max(4, range[1] - range[0])))}</span>{card.exEn.slice(range[1])}
    </div>
  );
}

export function Flashcard({ card, mode, dir, revealed, onReveal, isNew }: FlashcardProps) {
  const { settings } = useSettings();
  const { say, status } = useTts();
  const [typed, setTyped] = useState('');
  const [typedResult, setTypedResult] = useState<'exact' | 'close' | 'wrong' | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const expectEn = dir === 'sk-en';
  const sentenceToSay = card.exEn;

  useEffect(() => { setTyped(''); setTypedResult(null); }, [card.id, mode]);
  useEffect(() => {
    if (!revealed && (mode === 'listen' || (settings.ttsAutoplay && mode === 'read'))) {
      const t = setTimeout(() => say(card.en), 150);
      return () => clearTimeout(t);
    }
    if (revealed && settings.ttsAutoplay && dir === 'sk-en') { const t = setTimeout(() => say(card.en), 150); return () => clearTimeout(t); }
    return undefined;
  }, [card.id, mode, revealed, say, settings.ttsAutoplay, dir, card.en]);

  const submitTyped = () => {
    const res = checkAnswer(typed, expectEn ? card.en : card.sk);
    setTypedResult(res);
    onReveal({ answer: typed, result: res });
  };

  const ipa = settings.showIpa ? (settings.ttsAccent === 'en-US' && card.ipaUS ? card.ipaUS : card.ipaUK) : '';
  const longPrompt = card.en.length > 24;
  const pronBlock = (
    <>
      {settings.showPron && card.pron && <div className="pron">[{card.pron}]</div>}
      {ipa && <div className="ipa">{ipa}</div>}
    </>
  );
  const speakRow = (
    <div className="row" style={{ justifyContent: 'center' }}>
      <button type="button" className="btn icon outline" aria-label="Prehrať slovo" disabled={!status.supported} onClick={() => say(card.en)}><IconSpeaker /></button>
      <button type="button" className="btn icon outline" aria-label="Prehrať pomaly" disabled={!status.supported} onClick={() => say(card.en, { slow: true })}><IconSlow /></button>
      {card.exEn && <button type="button" className="btn sm outline" aria-label="Prehrať vetu" disabled={!status.supported} onClick={() => say(sentenceToSay)}>Veta</button>}
    </div>
  );
  const modeLabel = useMemo(() => ({ read: 'EN → SK', recall: 'SK → EN', listen: 'Počúvanie', cloze: 'Doplň slovo' })[mode], [mode]);

  return (
    <div className="flashcard enter" key={card.id + mode} data-testid="flashcard">
      <div className="meta">
        <span className="chip">{modeLabel}</span>
        <span className="row" style={{ gap: 6 }}>
          {isNew && <span className="chip accent">nové</span>}
          <span className="chip level">{card.level}</span>
        </span>
      </div>

      {!revealed && (
        <>
          {mode === 'read' && (<><div className={`prompt${longPrompt ? ' long' : ''}`} lang="en" data-testid="prompt">{card.en}</div>{pronBlock}{speakRow}</>)}
          {mode === 'listen' && (
            <>
              <button type="button" className="btn primary lg" style={{ borderRadius: 999, width: 120, height: 120 }} aria-label="Prehrať znova" onClick={() => say(card.en)}><IconSpeaker width={48} height={48} /></button>
              <p className="muted">Počúvajte a vybavte si význam.</p>
              <div className="row" style={{ justifyContent: 'center' }}>
                <button type="button" className="btn sm outline" onClick={() => say(card.en, { slow: true })}>Pomaly</button>
                {card.exEn && <button type="button" className="btn sm outline" onClick={() => say(sentenceToSay)}>Veta</button>}
              </div>
            </>
          )}
          {mode === 'recall' && (<><div className={`prompt${card.sk.length > 24 ? ' long' : ''}`} lang="sk" data-testid="prompt">{card.sk}</div><div className="muted small">{POS_LABELS[card.pos]}</div></>)}
          {mode === 'cloze' && (<><Cloze card={card} /><div className="example"><div className="sk">{card.exSk}</div></div><div className="muted small">Doplňte: {card.sk}</div></>)}

          {settings.typingMode && mode !== 'listen' && (
            <form className="typing" onSubmit={(e) => { e.preventDefault(); submitTyped(); }}>
              <input ref={inputRef} className="input" data-testid="typing-input" autoCapitalize="none" autoCorrect="off" autoComplete="off" spellCheck={false}
                placeholder={expectEn ? 'Napíšte po anglicky…' : 'Napíšte po slovensky…'} value={typed} onChange={e => setTyped(e.target.value)} lang={expectEn ? 'en' : 'sk'} />
              <button type="submit" className="btn primary">OK</button>
            </form>
          )}
        </>
      )}

      {revealed && (
        <>
          <div className={`prompt${longPrompt ? ' long' : ''}`} lang="en">{card.en}</div>
          {pronBlock}
          <hr />
          <div className="answer" lang="sk" data-testid="answer">{card.sk}</div>
          {typedResult && (
            <div className={`chip ${typedResult === 'exact' ? 'good' : typedResult === 'close' ? 'hard' : 'again'}`} data-testid="typed-result">
              {typedResult === 'exact' ? 'Správne' : typedResult === 'close' ? 'Takmer – skontrolujte pravopis' : 'Nesprávne'}{typed ? `: „${typed}“` : ''}
            </div>
          )}
          {card.exEn && <Example card={card} highlight />}
          {card.note && <div className="small muted">{card.note}</div>}
          <div className="small muted">{POS_LABELS[card.pos]}</div>
          {speakRow}
        </>
      )}
    </div>
  );
}
