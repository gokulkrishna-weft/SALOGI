import { Loader2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { simulate } from '../services/api';
import { cn } from '../lib/format';
import { Modal } from './ui';

/* ---------------- Saudi mobile numbers ---------------- */

/** Keeps only the 9 national digits: strips +966 / 966 / a leading 0 and anything that isn't a digit. */
export function mobileDigits(raw: string) {
  let d = raw.replace(/\D/g, '');
  if (d.startsWith('966')) d = d.slice(3);
  if (d.startsWith('0')) d = d.slice(1);
  return d.slice(0, 9);
}
export const isSaudiMobile = (d: string) => /^5\d{8}$/.test(d);
/** "551234567" → "+966 55 123 4567" */
export const formatMobile = (d: string) => `+966 ${d.slice(0, 2)} ${d.slice(2, 5)} ${d.slice(5)}`.trim();
export const MOBILE_ERROR = 'Enter a Saudi mobile number that starts with 5, for example 55 123 4567.';

export function PhoneInput({ value, onChange, invalid }: { value: string; onChange: (digits: string) => void; invalid?: boolean }) {
  const shown = value.replace(/^(\d{2})(\d{0,3})(\d{0,4}).*/, (_, a, b, c) => [a, b, c].filter(Boolean).join(' '));
  return (
    <div className={cn('flex overflow-hidden rounded-md border bg-white transition-colors focus-within:border-brand-600 focus-within:ring-2 focus-within:ring-brand-100', invalid ? 'border-rose-400' : 'border-ink-200')}>
      <span className="grid place-items-center border-r border-ink-200 bg-ink-50 px-3 text-[15px] font-medium text-ink-700">+966</span>
      <input
        className="w-full bg-transparent px-3.5 py-2.5 text-[15px] tabular-nums text-ink-900 outline-none placeholder:text-ink-400"
        inputMode="numeric"
        autoComplete="tel-national"
        placeholder="55 123 4567"
        value={shown}
        onChange={(e) => onChange(mobileDigits(e.target.value))}
        aria-invalid={invalid}
      />
    </div>
  );
}

/* ---------------- Continue with Google (mocked: there is no backend yet) ---------------- */

export interface GoogleProfile {
  name: string;
  email: string;
  /** true when this email already has a Salogi account, so we can log straight in */
  existing: boolean;
}

// Demo accounts shown in the mock chooser. A real build replaces this with Google Identity Services.
const DEMO_GOOGLE_ACCOUNTS: GoogleProfile[] = [
  { name: 'Faisal Al-Harbi', email: 'faisal@najdtrading.sa', existing: true },
  { name: 'Sara Al-Qahtani', email: 'sara.alqahtani@gmail.com', existing: false },
];

const GoogleMark = () => (
  <svg viewBox="0 0 48 48" className="h-[18px] w-[18px]" aria-hidden="true">
    <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.2-.1-2.3-.4-3.5z" />
    <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
    <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
    <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.2-.1-2.3-.4-3.5z" />
  </svg>
);

export function GoogleButton({ onProfile, label = 'Continue with Google' }: { onProfile: (p: GoogleProfile) => void; label?: string }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [other, setOther] = useState({ name: '', email: '' });
  const [error, setError] = useState('');

  const pick = async (p: GoogleProfile) => {
    setBusy(p.email);
    await simulate(true, 700);
    setBusy(null);
    setOpen(false);
    onProfile(p);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex h-[52px] w-full items-center justify-center gap-3 rounded-md border border-ink-300 bg-white text-base font-semibold text-ink-900 transition-colors hover:border-ink-900"
      >
        <GoogleMark />
        {label}
      </button>

      <Modal open={open} onClose={() => setOpen(false)} title="Choose a Google account">
        <p className="-mt-1 text-[14px] text-ink-500">to continue to Salogi</p>
        <ul className="mt-4 divide-y divide-ink-100 overflow-hidden rounded-lg border border-ink-200">
          {DEMO_GOOGLE_ACCOUNTS.map((a) => (
            <li key={a.email}>
              <button type="button" disabled={!!busy} onClick={() => pick(a)} className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-ink-50 disabled:opacity-60">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand-600 text-[13px] font-bold text-white">{a.name[0]}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[14px] font-semibold">{a.name}</span>
                  <span className="block truncate text-[13px] text-ink-500">{a.email}</span>
                </span>
                {busy === a.email ? <Loader2 className="h-4 w-4 animate-spin text-ink-400" /> : <span className="text-[12px] text-ink-400">{a.existing ? 'Has an account' : 'New to Salogi'}</span>}
              </button>
            </li>
          ))}
        </ul>

        <form
          className="mt-5 space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (other.name.trim().length < 3) return setError('Enter the name on the Google account.');
            if (!/^\S+@\S+\.\S+$/.test(other.email)) return setError('Enter a valid Google email.');
            setError('');
            pick({ name: other.name.trim(), email: other.email.trim(), existing: false });
          }}
        >
          <p className="text-[13px] font-semibold text-ink-700">Use another account</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <input className="input" placeholder="Full name" value={other.name} onChange={(e) => setOther({ ...other, name: e.target.value })} />
            <input className="input" type="email" placeholder="name@gmail.com" value={other.email} onChange={(e) => setOther({ ...other, email: e.target.value })} />
          </div>
          {error && <p className="text-[13px] text-rose-600">{error}</p>}
          <button type="submit" disabled={!!busy} className="h-10 w-full rounded-md bg-ink-900 text-[14px] font-semibold text-white hover:bg-ink-700 disabled:opacity-60">
            Continue
          </button>
        </form>
        <p className="mt-4 text-[12px] text-ink-400">Demo only. Nothing is sent to Google. A live build uses Google sign-in, which shares your name and email but not your phone number.</p>
      </Modal>
    </>
  );
}

/* ---------------- SMS code ---------------- */

export function OtpInput({ onComplete, disabled }: { onComplete: (code: string) => void; disabled?: boolean }) {
  const [digits, setDigits] = useState(['', '', '', '', '', '']);
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  useEffect(() => refs.current[0]?.focus(), []);

  const set = (next: string[]) => {
    setDigits(next);
    if (next.every(Boolean)) onComplete(next.join(''));
  };
  const fill = (from: number, text: string) => {
    const chars = text.replace(/\D/g, '').slice(0, 6 - from).split('');
    if (!chars.length) return;
    const next = [...digits];
    chars.forEach((c, i) => (next[from + i] = c));
    set(next);
    refs.current[Math.min(from + chars.length, 5)]?.focus();
  };

  return (
    <div className="flex gap-2 sm:gap-3" onPaste={(e) => (e.preventDefault(), fill(0, e.clipboardData.getData('text')))}>
      {digits.map((d, i) => (
        <input
          key={i}
          ref={(el) => (refs.current[i] = el)}
          value={d}
          disabled={disabled}
          inputMode="numeric"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          maxLength={6}
          aria-label={`Digit ${i + 1}`}
          onChange={(e) => {
            const v = e.target.value.replace(/\D/g, '');
            if (v.length > 1) return fill(i, v);
            const next = [...digits];
            next[i] = v;
            set(next);
            if (v && i < 5) refs.current[i + 1]?.focus();
          }}
          onKeyDown={(e) => {
            if (e.key === 'Backspace' && !digits[i] && i > 0) refs.current[i - 1]?.focus();
          }}
          className="h-14 w-full min-w-0 rounded-md border border-ink-200 bg-white text-center text-[22px] font-bold tabular-nums outline-none transition-colors focus:border-brand-600 focus:ring-2 focus:ring-brand-100 disabled:bg-ink-50"
        />
      ))}
    </div>
  );
}

/** Countdown for "Send a new code". */
export function useResend(seconds = 30) {
  const [left, setLeft] = useState(seconds);
  useEffect(() => {
    if (left <= 0) return;
    const t = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);
  return { left, restart: () => setLeft(seconds) };
}
