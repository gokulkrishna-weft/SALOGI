import { Check, Eye, EyeOff } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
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
        <Logo light />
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
        <p className="text-[13px] text-white/60">This is a demo. Any email and password will work.</p>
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

export function Login() {
  const login = useApp((s) => s.login);
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = params.get('next') || '/bookings';
  const [email, setEmail] = useState('faisal@najdtrading.sa');
  const [password, setPassword] = useState('demo1234');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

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
        <div className="flex items-center gap-3 text-[13px] text-ink-400">
          <span className="h-px flex-1 bg-ink-200" />
          or
          <span className="h-px flex-1 bg-ink-200" />
        </div>
        <Button
          type="button"
          full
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
      </form>
    </Shell>
  );
}

export function Register() {
  const register = useApp((s) => s.register);
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = params.get('next') || '/search';
  const [f, setF] = useState({ name: '', company: '', email: '', phone: '+966 ', cr: '', password: '' });
  const [agree, setAgree] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const up = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const er: Record<string, string> = {};
    if (f.name.trim().length < 3) er.name = 'Enter your full name.';
    if (f.company.trim().length < 2) er.company = 'Enter your company name.';
    if (!f.email.includes('@')) er.email = 'Enter a valid email.';
    if (f.phone.replace(/\D/g, '').length < 11) er.phone = 'Enter a Saudi mobile number, for example +966 55 123 4567.';
    if (!/^\d{10}$/.test(f.cr)) er.cr = 'Commercial registration numbers have 10 digits.';
    if (f.password.length < 8) er.password = 'Use at least 8 characters.';
    if (!agree) er.agree = 'Accept the terms to continue.';
    setErrors(er);
    if (Object.keys(er).length) return;
    setLoading(true);
    await simulate(true, 900);
    register({ name: f.name, company: f.company, email: f.email, phone: f.phone, cr: f.cr });
    toast('Account created', `Welcome to Salogi, ${f.name.split(' ')[0]}.`);
    navigate(next, { replace: true });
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
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Mobile" error={errors.phone}>
            <input className="input" value={f.phone} onChange={up('phone')} autoComplete="tel" />
          </Field>
          <Field label="Commercial registration" error={errors.cr} hint="10 digits">
            <input className="input" inputMode="numeric" value={f.cr} onChange={(e) => setF({ ...f, cr: e.target.value.replace(/\D/g, '').slice(0, 10) })} />
          </Field>
        </div>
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
        <Button full size="lg" loading={loading} type="submit" variant="brand">
          Create account
        </Button>
      </form>
    </Shell>
  );
}
