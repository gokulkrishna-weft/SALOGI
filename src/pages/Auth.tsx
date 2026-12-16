import { ArrowLeft, Check, Eye, EyeOff, Loader2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { formatMobile, GoogleButton, isSaudiMobile, MOBILE_ERROR, OtpInput, PhoneInput, useResend, type GoogleProfile } from '../components/auth';
import { Button, Field, Logo } from '../components/ui';
import { simulate } from '../services/api';
import { toast, useApp } from '../store';

function Shell({ title, sub, children }: { title: string; sub: ReactNode; children: ReactNode }) {
  return (
    <div className="grid min-h-[calc(100vh-72px)] lg:grid-cols-2">
      <div className="flex items-center justify-center px-5 py-14 sm:px-8">
        <div className="w-full max-w-[420px]">
          <h1 className="semi-wide text-[32px] font-extrabold leading-tight">{title}</h1>
          <p className="mt-2 text-[15px] text-ink-500">{sub}</p>
          <div className="mt-8">{children}</div>
        </div>
      </div>
      <div className="relative hidden flex-col justify-between overflow-hidden bg-brand-600 p-12 text-white lg:flex">
        <Logo light className="self-start" />
        <div>
          <p className="wide max-w-[14ch] text-[44px] font-black leading-[1]">Your space, your paperwork, one place.</p>
          <ul className="mt-10 space-y-4 text-[16px] text-white/85">
            {['Track every request and approval', 'Sign rental agreements on screen', 'Download receipts and VAT invoices', 'Extend a rental in two clicks'].map((t) => (
              <li key={t} className="flex items-center gap-3">
                <span className="grid h-6 w-6 place-items-center rounded-full bg-white/15">
                  <Check className="h-3.5 w-3.5" />
                </span>
                {t}
              </li>
            ))}
          </ul>
        </div>
        <p className="text-[13px] text-white/60">This is a demo. Any email and password will work, and any 6-digit code verifies your phone.</p>
        <div className="tape absolute inset-x-0 bottom-0 h-2" />
      </div>
    </div>
  );
}

function PasswordInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input type={show ? 'text' : 'password'} className="input pr-11" value={value} onChange={(e) => onChange(e.target.value)} placeholder="At least 8 characters" autoComplete="current-password" />
      <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-400 hover:text-ink-900" aria-label={show ? 'Hide password' : 'Show password'}>
        {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}

const Divider = ({ label }: { label: string }) => (
  <div className="flex items-center gap-3 text-[13px] text-ink-400">
    <span className="h-px flex-1 bg-ink-200" />
    {label}
    <span className="h-px flex-1 bg-ink-200" />
  </div>
);

/* ---------------- New accounts: finish details, then verify the mobile number ---------------- */

interface Draft {
  name: string;
  email: string;
  company: string;
  cr: string;
  phone: string; // 9 national digits
  via: 'google' | 'email';
}
type Step = 'start' | 'details' | 'verify';

/** Shared by Login and Register, so a new Google user gets the same two short steps from either page. */
function useNewAccount(next: string) {
  const register = useApp((s) => s.register);
  const login = useApp((s) => s.login);
  const navigate = useNavigate();
  const [step, setStep] = useState<Step>('start');
  const [draft, setDraft] = useState<Draft | null>(null);

  const withGoogle = (p: GoogleProfile) => {
    if (p.existing) {
      login(p.email);
      toast('Logged in with Google', `Welcome back, ${p.name.split(' ')[0]}.`);
      return navigate(next, { replace: true });
    }
    setDraft({ name: p.name, email: p.email, company: '', cr: '', phone: '', via: 'google' });
    setStep('details');
  };
  const finish = (d: Draft) => {
    register({ name: d.name, email: d.email, company: d.company, cr: d.cr, phone: formatMobile(d.phone) });
    toast('Account created', `Welcome to Salogi, ${d.name.split(' ')[0]}. Your mobile number is verified.`);
    navigate(next, { replace: true });
  };
  return { step, setStep, draft, setDraft, withGoogle, finish };
}

function FinishDetails({ draft, onBack, onDone }: { draft: Draft; onBack: () => void; onDone: (d: Draft) => void }) {
  const [d, setD] = useState(draft);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const er: Record<string, string> = {};
    if (!isSaudiMobile(d.phone)) er.phone = MOBILE_ERROR;
    if (d.company.trim().length < 2) er.company = 'Enter your company name.';
    if (!/^\d{10}$/.test(d.cr)) er.cr = 'Commercial registration numbers have 10 digits.';
    setErrors(er);
    if (!Object.keys(er).length) onDone(d);
  };
  return (
    <Shell title="Finish your account" sub={<>Signed in with Google as <b className="font-semibold text-ink-900">{d.email}</b>. Owners use your mobile number to arrange move-in.</>}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Field label="Mobile number" error={errors.phone} hint="We’ll text you a code to confirm it.">
          <PhoneInput value={d.phone} onChange={(phone) => setD({ ...d, phone })} invalid={!!errors.phone} />
        </Field>
        <Field label="Company" error={errors.company}>
          <input className="input" value={d.company} onChange={(e) => setD({ ...d, company: e.target.value })} autoComplete="organization" />
        </Field>
        <Field label="Commercial registration" error={errors.cr} hint="10 digits, used on your rental agreements">
          <input className="input" inputMode="numeric" value={d.cr} onChange={(e) => setD({ ...d, cr: e.target.value.replace(/\D/g, '').slice(0, 10) })} />
        </Field>
        <Button full size="lg" type="submit" variant="brand">
          Send code
        </Button>
        <button type="button" onClick={onBack} className="flex w-full items-center justify-center gap-1.5 text-[14px] font-semibold text-ink-500 hover:text-ink-900">
          <ArrowLeft className="h-4 w-4" /> Use another account
        </button>
      </form>
    </Shell>
  );
}

function VerifyPhone({ draft, onBack, onVerified }: { draft: Draft; onBack: () => void; onVerified: () => void }) {
  const [checking, setChecking] = useState(false);
  const [round, setRound] = useState(0); // remounts the boxes after "Send a new code"
  const { left, restart } = useResend(30);
  const verify = async () => {
    setChecking(true);
    await simulate(true, 700); // demo: any 6 digits are accepted
    onVerified();
  };
  return (
    <Shell title="Check your phone" sub={<>Enter the 6-digit code we sent to <b className="font-semibold tabular-nums text-ink-900">{formatMobile(draft.phone)}</b>.</>}>
      <div className="space-y-5">
        <OtpInput key={round} onComplete={verify} disabled={checking} />
        <p className="flex min-h-5 items-center gap-2 text-[14px] text-ink-500" aria-live="polite">
          {checking ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" /> Checking your code
            </>
          ) : (
            'Demo: any 6 digits work.'
          )}
        </p>
        <div className="flex items-center justify-between border-t border-ink-200 pt-5 text-[14px]">
          <button type="button" onClick={onBack} className="flex items-center gap-1.5 font-semibold text-ink-500 hover:text-ink-900">
            <ArrowLeft className="h-4 w-4" /> Change number
          </button>
          {left > 0 ? (
            <span className="tabular-nums text-ink-400">Send a new code in 0:{String(left).padStart(2, '0')}</span>
          ) : (
            <button
              type="button"
              onClick={() => {
                restart();
                setRound((r) => r + 1);
                toast('New code sent', `Check your messages on ${formatMobile(draft.phone)}.`, 'info');
              }}
              className="font-semibold text-brand-600 hover:text-brand-800"
            >
              Send a new code
            </button>
          )}
        </div>
      </div>
    </Shell>
  );
}

/* ---------------- Log in ---------------- */

export function Login() {
  const login = useApp((s) => s.login);
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = params.get('next') || '/bookings';
  const flow = useNewAccount(next);
  const [email, setEmail] = useState('faisal@najdtrading.sa');
  const [password, setPassword] = useState('demo1234');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (flow.step === 'details' && flow.draft)
    return <FinishDetails draft={flow.draft} onBack={() => flow.setStep('start')} onDone={(d) => (flow.setDraft(d), flow.setStep('verify'))} />;
  if (flow.step === 'verify' && flow.draft) return <VerifyPhone draft={flow.draft} onBack={() => flow.setStep('details')} onVerified={() => flow.finish(flow.draft!)} />;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.includes('@')) return setError('Enter the email you registered with.');
    if (password.length < 4) return setError('Enter your password.');
    setError('');
    setLoading(true);
    await simulate(true, 700);
    login(email);
    toast('Logged in', 'Welcome back.');
    navigate(next, { replace: true });
  };

  return (
    <Shell
      title="Log in"
      sub={
        <>
          New to Salogi?{' '}
          <Link to={`/register${params.toString() ? `?${params}` : ''}`} className="font-semibold text-brand-600 hover:text-brand-800">
            Create an account
          </Link>
        </>
      }
    >
      <div className="space-y-3">
        <GoogleButton onProfile={flow.withGoogle} />
        <Button
          type="button"
          full
          size="lg"
          variant="secondary"
          onClick={async () => {
            setLoading(true);
            await simulate(true, 900);
            login('');
            toast('Logged in with Nafath', 'Identity verified.');
            navigate(next, { replace: true });
          }}
        >
          Log in with Nafath
        </Button>
      </div>
      <div className="my-6">
        <Divider label="or log in with email" />
      </div>
      <form onSubmit={submit} className="space-y-5">
        <Field label="Work email">
          <input type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
        </Field>
        <Field label="Password">
          <PasswordInput value={password} onChange={setPassword} />
        </Field>
        <div className="flex items-center justify-between text-[14px]">
          <label className="flex items-center gap-2 text-ink-700">
            <input type="checkbox" defaultChecked className="h-4 w-4 accent-brand-600" /> Keep me logged in
          </label>
          <button type="button" onClick={() => toast('Reset link sent', `Check ${email} for a link to reset your password.`, 'info')} className="font-semibold text-brand-600 hover:text-brand-800">
            Forgot password?
          </button>
        </div>
        {error && <p className="rounded-md bg-rose-50 px-3.5 py-2.5 text-[14px] text-rose-700">{error}</p>}
        <Button full size="lg" loading={loading} type="submit" variant="brand">
          Log in
        </Button>
      </form>
    </Shell>
  );
}

/* ---------------- Register ---------------- */

export function Register() {
  const [params] = useSearchParams();
  const next = params.get('next') || '/search';
  const flow = useNewAccount(next);
  const [f, setF] = useState({ name: '', company: '', email: '', phone: '', cr: '', password: '' });
  const [agree, setAgree] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const up = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  if (flow.step === 'details' && flow.draft)
    return <FinishDetails draft={flow.draft} onBack={() => flow.setStep('start')} onDone={(d) => (flow.setDraft(d), flow.setStep('verify'))} />;
  if (flow.step === 'verify' && flow.draft)
    // email sign-ups go back to the form to change the number; Google sign-ups go back to the details step
    return <VerifyPhone draft={flow.draft} onBack={() => flow.setStep(flow.draft!.via === 'google' ? 'details' : 'start')} onVerified={() => flow.finish(flow.draft!)} />;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const er: Record<string, string> = {};
    if (f.name.trim().length < 3) er.name = 'Enter your full name.';
    if (f.company.trim().length < 2) er.company = 'Enter your company name.';
    if (!f.email.includes('@')) er.email = 'Enter a valid email.';
    if (!isSaudiMobile(f.phone)) er.phone = MOBILE_ERROR;
    if (!/^\d{10}$/.test(f.cr)) er.cr = 'Commercial registration numbers have 10 digits.';
    if (f.password.length < 8) er.password = 'Use at least 8 characters.';
    if (!agree) er.agree = 'Accept the terms to continue.';
    setErrors(er);
    if (Object.keys(er).length) return;
    flow.setDraft({ name: f.name.trim(), email: f.email.trim(), company: f.company.trim(), cr: f.cr, phone: f.phone, via: 'email' });
    flow.setStep('verify');
  };

  return (
    <Shell
      title="Create your account"
      sub={
        <>
          Already registered?{' '}
          <Link to={`/login${params.toString() ? `?${params}` : ''}`} className="font-semibold text-brand-600 hover:text-brand-800">
            Log in
          </Link>
        </>
      }
    >
      <GoogleButton onProfile={flow.withGoogle} label="Sign up with Google" />
      <div className="my-6">
        <Divider label="or sign up with email" />
      </div>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name" error={errors.name}>
            <input className="input" value={f.name} onChange={up('name')} autoComplete="name" />
          </Field>
          <Field label="Company" error={errors.company}>
            <input className="input" value={f.company} onChange={up('company')} autoComplete="organization" />
          </Field>
        </div>
        <Field label="Work email" error={errors.email}>
          <input type="email" className="input" value={f.email} onChange={up('email')} autoComplete="email" />
        </Field>
        <Field label="Mobile number" error={errors.phone} hint="We’ll text you a code to confirm it.">
          <PhoneInput value={f.phone} onChange={(phone) => setF({ ...f, phone })} invalid={!!errors.phone} />
        </Field>
        <Field label="Commercial registration" error={errors.cr} hint="10 digits">
          <input className="input" inputMode="numeric" value={f.cr} onChange={(e) => setF({ ...f, cr: e.target.value.replace(/\D/g, '').slice(0, 10) })} />
        </Field>
        <Field label="Password" error={errors.password}>
          <PasswordInput value={f.password} onChange={(v) => setF({ ...f, password: v })} />
        </Field>
        <label className="flex items-start gap-2.5 pt-1 text-[14px] text-ink-700">
          <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 h-4 w-4 accent-brand-600" />
          <span>
            I agree to the Salogi terms of use and privacy policy.
            {errors.agree && <span className="block text-rose-600">{errors.agree}</span>}
          </span>
        </label>
        <Button full size="lg" type="submit" variant="brand">
          Create account
        </Button>
      </form>
    </Shell>
  );
}
