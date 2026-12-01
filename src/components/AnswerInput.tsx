import { useEffect, useState } from 'react';
import { checkAnswer } from '../features/review/grade';

export type AnswerResult = 'exact' | 'close' | 'wrong';

interface Props {
  kind: 'choice' | 'typing';
  expected: string;
  choices?: string[];
  lang: 'en' | 'sk';
  resetKey: string;
  onAnswer: (answer: string, result: AnswerResult) => void;
}

/** Active-recall input used before a card flips: four options to tap, or a text field. */
export function AnswerInput({ kind, expected, choices = [], lang, resetKey, onAnswer }: Props) {
  const [typed, setTyped] = useState('');
  const [picked, setPicked] = useState<string | null>(null);
  useEffect(() => { setTyped(''); setPicked(null); }, [resetKey]);

  if (kind === 'choice') {
    const long = choices.some(c => c.length > 18);
    return (
      <div className={`choices${long ? ' one-col' : ''}`} role="group" aria-label="Vyberte správnu odpoveď" data-testid="choices">
        {choices.map(c => {
          const isCorrect = c === expected;
          const state = picked === null ? '' : isCorrect ? ' correct' : c === picked ? ' wrong' : ' dim';
          return (
            <button key={c} type="button" lang={lang} className={`choice${state}`} disabled={picked !== null} data-testid="choice"
              onClick={() => { setPicked(c); onAnswer(c, isCorrect ? 'exact' : 'wrong'); }}>{c}</button>
          );
        })}
      </div>
    );
  }
  return (
    <form className="typing" onSubmit={(e) => { e.preventDefault(); if (!typed.trim()) return; onAnswer(typed, checkAnswer(typed, expected)); }}>
      <input className="input" data-testid="typing-input" autoCapitalize="none" autoCorrect="off" autoComplete="off" spellCheck={false} lang={lang}
        placeholder={lang === 'en' ? 'Napíšte po anglicky…' : 'Napíšte po slovensky…'} value={typed} onChange={e => setTyped(e.target.value)} />
      <button type="submit" className="btn primary" aria-label="Skontrolovať">OK</button>
    </form>
  );
}

export function resultLabel(result: AnswerResult, answer: string): string {
  const base = result === 'exact' ? 'Správne' : result === 'close' ? 'Takmer – skontrolujte pravopis' : 'Nesprávne';
  return answer ? `${base}: „${answer}“` : base;
}
