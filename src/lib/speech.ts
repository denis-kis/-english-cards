/** Speech recognition (dictation) via the Web Speech API. On iOS Safari this is `webkitSpeechRecognition`. */
type RecognitionCtor = new () => SpeechRecognitionLike;
interface SpeechRecognitionLike {
  lang: string; interimResults: boolean; maxAlternatives: number; continuous: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void; stop(): void; abort(): void;
}

function ctor(): RecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function isRecognitionSupported(): boolean { return ctor() !== null; }

/** Listens once and resolves with the best transcript. Rejects with the API error name ('not-allowed', 'no-speech', …). */
export function recognizeOnce(lang: string, timeoutMs = 8000): Promise<string> {
  const C = ctor();
  if (!C) return Promise.reject(new Error('unsupported'));
  return new Promise((resolve, reject) => {
    const r = new C();
    r.lang = lang; r.interimResults = false; r.maxAlternatives = 3; r.continuous = false;
    let done = false;
    const finish = (fn: () => void) => { if (done) return; done = true; clearTimeout(t); fn(); };
    const t = setTimeout(() => { try { r.abort(); } catch { /* ignore */ } finish(() => reject(new Error('no-speech'))); }, timeoutMs);
    r.onresult = (e) => { const best = e.results[0]?.[0]?.transcript ?? ''; finish(() => resolve(best.trim())); };
    r.onerror = (e) => finish(() => reject(new Error(e.error || 'error')));
    r.onend = () => finish(() => reject(new Error('no-speech')));
    try { r.start(); } catch (e) { finish(() => reject(e as Error)); }
  });
}
