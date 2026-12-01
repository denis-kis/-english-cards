import { useEffect, useState } from 'react';
import { checkAnswer } from '../features/review/grade';
import { isRecognitionSupported, recognizeOnce } from '../lib/speech';
import { useSettings } from '../store/settings';
import { IconMic } from './Icons';
import { toast } from './ui';

export type AnswerResult = 'exact' | 'close' | 'wrong';

interface Props {
  kind: 'choice' | 'typing';
  expected: string;
  choices?: string[];
  lang: 'en' | 'sk';
  resetKey: string;
  onAnswer: (answer: string, result: AnswerResult) => void;
}

/** Active-recall input used before a card flips: four options to tap, or a text field with optional dictation. */
export function AnswerInput({ kind, expected, choices = [], lang, resetKey, onAnswer }: Props) {
  const { settings } = useSettings();
  const [typed, setTyped] = useState('');
  const [picked, setPicked] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  useEffect(() => { setTyped(''); setPicked(null); setListening(false); }, [resetKey]);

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

  const submit = (text: string) => { if (!text.trim()) return; onAnswer(text, checkAnswer(text, expected)); };
  const dictate = async () => {
    if (listening) return;
    setListening(true);
    try {
      const text = await recognizeOnce(lang === 'en' ? settings.ttsAccent : 'sk-SK');
      setTyped(text);
      submit(text);
    } catch (e) {
      const err = (e as Error).message;
      toast(err === 'not-allowed' ? 'Povoľte mikrofón pre Safari (Nastavenia → Safari → Mikrofón).'
        : err === 'unsupported' ? 'Diktovanie tu nie je podporované – použite mikrofón na klávesnici.'
        : 'Nerozumel som – skúste znova alebo použite mikrofón na klávesnici.');
    } finally { setListening(false); }
  };
  return (
    <form className="typing" onSubmit={(e) => { e.preventDefault(); submit(typed); }}>
      <input className="input" data-testid="typing-input" autoCapitalize="none" autoCorrect="off" autoComplete="off" spellCheck={false} lang={lang}
        placeholder={lang === 'en' ? 'Napíšte alebo nadiktujte po anglicky…' : 'Napíšte alebo nadiktujte po slovensky…'} value={typed} onChange={e => setTyped(e.target.value)} />
      {isRecognitionSupported() && (
        <button type="button" className={`btn icon ${listening ? 'primary' : 'outline'}`} aria-label={listening ? 'Počúvam…' : 'Nadiktovať odpoveď'} aria-pressed={listening} data-testid="dictate" onClick={dictate}><IconMic /></button>
      )}
      <button type="submit" className="btn primary" aria-label="Skontrolovať">OK</button>
    </form>
  );
}

export function resultLabel(result: AnswerResult, answer: string): string {
  const base = result === 'exact' ? 'Správne' : result === 'close' ? 'Takmer – skontrolujte pravopis' : 'Nesprávne';
  return answer ? `${base}: „${answer}“` : base;
}
