import { useEffect, useState, type ReactNode } from 'react';

export function Toggle({ checked, onChange, label, hint, testId }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string; testId?: string }) {
  return (
    <div className="toggle-row">
      <div className="label"><span>{label}</span>{hint && <small>{hint}</small>}</div>
      <button type="button" role="switch" aria-checked={checked} aria-label={label} className="switch" data-testid={testId} onClick={() => onChange(!checked)} />
    </div>
  );
}

export function Segmented<T extends string>({ value, options, onChange, ariaLabel }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; ariaLabel?: string }) {
  return (
    <div className="seg" role="radiogroup" aria-label={ariaLabel}>
      {options.map(o => (
        <button key={o.value} type="button" role="radio" aria-checked={value === o.value} className={value === o.value ? 'active' : ''} onClick={() => onChange(o.value)}>{o.label}</button>
      ))}
    </div>
  );
}

export function Progress({ value, max }: { value: number; max: number }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return <div className="progress" role="progressbar" aria-valuenow={value} aria-valuemax={max}><div style={{ width: `${pct}%` }} /></div>;
}

export function Stat({ value, label, tone }: { value: ReactNode; label: string; tone?: string }) {
  return <div className="stat"><div className="value" style={tone ? { color: `var(--${tone})` } : undefined}>{value}</div><div className="label">{label}</div></div>;
}

let toastListener: ((msg: string) => void) | null = null;
export function toast(msg: string) { toastListener?.(msg); }
export function ToastHost() {
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    toastListener = (m) => { setMsg(m); clearTimeout(t); t = setTimeout(() => setMsg(null), 2600); };
    return () => { toastListener = null; clearTimeout(t); };
  }, []);
  if (!msg) return null;
  return <div className="toast" role="status">{msg}</div>;
}

export function Spinner() { return <div className="empty" aria-busy="true">Načítavam…</div>; }
