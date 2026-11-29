/**
 * Text-to-speech via the Web Speech API (system voices, works offline when the device has voices installed).
 */
export type Accent = 'en-GB' | 'en-US';

export interface TtsStatus {
  supported: boolean;
  voices: SpeechSynthesisVoice[];
  hasAccent: Record<Accent, boolean>;
  hasOffline: Record<Accent, boolean>;
}

const synth = typeof window !== 'undefined' ? window.speechSynthesis : undefined;
let voicesCache: SpeechSynthesisVoice[] = [];
const listeners = new Set<() => void>();

function refresh() {
  if (!synth) return;
  voicesCache = synth.getVoices();
  listeners.forEach(l => l());
}
if (synth) {
  refresh();
  synth.addEventListener?.('voiceschanged', refresh);
  // iOS Safari sometimes needs a kick
  setTimeout(refresh, 300);
  setTimeout(refresh, 1500);
}

export function onVoicesChanged(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function getStatus(): TtsStatus {
  const voices = voicesCache;
  const forAccent = (a: Accent) => voices.filter(v => v.lang.replace('_', '-').toLowerCase().startsWith(a.toLowerCase()));
  return {
    supported: !!synth,
    voices,
    hasAccent: { 'en-GB': forAccent('en-GB').length > 0, 'en-US': forAccent('en-US').length > 0 },
    hasOffline: { 'en-GB': forAccent('en-GB').some(v => v.localService), 'en-US': forAccent('en-US').some(v => v.localService) },
  };
}

/** Preferred voice: exact accent + local first, then exact accent, then any English voice. */
export function pickVoice(accent: Accent, preferredName?: string): SpeechSynthesisVoice | undefined {
  const voices = voicesCache;
  if (preferredName) { const v = voices.find(x => x.name === preferredName); if (v) return v; }
  const norm = (l: string) => l.replace('_', '-').toLowerCase();
  const exact = voices.filter(v => norm(v.lang) === accent.toLowerCase());
  const quality = (v: SpeechSynthesisVoice) => (v.localService ? 2 : 0) + (/premium|enhanced|siri|natural|neural/i.test(v.name) ? 1 : 0);
  exact.sort((a, b) => quality(b) - quality(a));
  if (exact[0]) return exact[0];
  const anyEn = voices.filter(v => norm(v.lang).startsWith('en'));
  anyEn.sort((a, b) => quality(b) - quality(a));
  return anyEn[0];
}

export interface SpeakOptions { accent: Accent; rate: number; voiceName?: string; onEnd?: () => void; onError?: (e: unknown) => void }

export function speak(text: string, opts: SpeakOptions): boolean {
  if (!synth) return false;
  try {
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const voice = pickVoice(opts.accent, opts.voiceName);
    if (voice) u.voice = voice;
    u.lang = voice?.lang ?? opts.accent;
    u.rate = Math.min(2, Math.max(0.5, opts.rate));
    u.pitch = 1;
    u.onend = () => opts.onEnd?.();
    u.onerror = (e) => opts.onError?.(e);
    synth.speak(u);
    return true;
  } catch (e) {
    opts.onError?.(e);
    return false;
  }
}

export function stop() { synth?.cancel(); }
export function isSpeaking() { return !!synth?.speaking; }
