import { IconSpeaker, IconSlow } from './Icons';
import { useTts } from '../hooks/useTts';

export function SpeakButton({ text, slow, size = 'icon', label }: { text: string; slow?: boolean; size?: 'icon' | 'sm'; label?: string }) {
  const { say, status } = useTts();
  const disabled = !status.supported;
  const aria = slow ? `Prehrať pomaly: ${text}` : `Prehrať: ${text}`;
  return (
    <button type="button" className={`btn ${size === 'icon' ? 'icon outline' : 'sm outline'}`} aria-label={aria} title={aria} disabled={disabled} onClick={(e) => { e.stopPropagation(); say(text, { slow }); }}>
      {slow ? <IconSlow /> : <IconSpeaker />}{label && <span>{label}</span>}
    </button>
  );
}
