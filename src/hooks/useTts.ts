import { useCallback, useEffect, useState } from 'react';
import { getStatus, onVoicesChanged, speak, stop, type TtsStatus } from '../lib/tts';
import { useSettings } from '../store/settings';

export function useTts() {
  const { settings } = useSettings();
  const [status, setStatus] = useState<TtsStatus>(() => getStatus());
  const [speaking, setSpeaking] = useState(false);
  useEffect(() => onVoicesChanged(() => setStatus(getStatus())), []);

  const say = useCallback((text: string, opts?: { slow?: boolean; accent?: 'en-GB' | 'en-US' }) => {
    const rate = (opts?.slow ? 0.65 : 1) * settings.ttsRate;
    setSpeaking(true);
    const ok = speak(text, { accent: opts?.accent ?? settings.ttsAccent, rate, onEnd: () => setSpeaking(false), onError: () => setSpeaking(false) });
    if (!ok) setSpeaking(false);
    return ok;
  }, [settings.ttsAccent, settings.ttsRate]);

  const accentAvailable = status.hasAccent[settings.ttsAccent];
  const anyEnglish = status.voices.some(v => v.lang.toLowerCase().startsWith('en'));
  const warning = !status.supported ? 'Toto zariadenie nepodporuje syntézu reči (Web Speech API).'
    : status.voices.length > 0 && !anyEnglish ? 'V systéme nie je žiadny anglický hlas. V iPhone: Nastavenia → Prístupnosť → Hovorený obsah → Hlasy → Angličtina.'
    : status.voices.length > 0 && !accentAvailable ? `Hlas pre ${settings.ttsAccent === 'en-GB' ? 'britskú' : 'americkú'} angličtinu nie je k dispozícii, použije sa iný anglický hlas.`
    : status.voices.length > 0 && !status.hasOffline[settings.ttsAccent] ? 'Dostupný hlas nie je offline – bez internetu môže byť výslovnosť nedostupná.'
    : null;

  return { say, stop, speaking, status, warning };
}
