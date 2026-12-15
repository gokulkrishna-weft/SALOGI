import { AnimatePresence, motion } from 'framer-motion';
import { Bell, CalendarPlus, ChevronDown, CreditCard, Download, FileSignature, Headphones, Mail, MessageCircle, PackageOpen, Phone, Receipt, RotateCcw, Search as SearchIcon, Warehouse } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ExtendModal } from '../components/booking';
import { Button, EmptyState, Field, Img, PageHeader, StatusBadge } from '../components/ui';
import { findWarehouse } from '../data/warehouses';
import { cn, fmtDate, num, sar, timeAgo, unitLabel } from '../lib/format';
import { displayStatus } from '../lib/pricing';
import { simulate } from '../services/api';
import { toast, useApp } from '../store';
import type { Booking, DisplayStatus } from '../types';
import { FAQS } from './Landing';

/* =============================== My bookings =============================== */

const TABS: { id: string; label: string; match: DisplayStatus[] }[] = [
  { id: 'action', label: 'Needs action', match: ['approved', 'signed'] },
  { id: 'pending', label: 'Waiting', match: ['pending'] },
  { id: 'active', label: 'Active', match: ['active', 'upcoming'] },
  { id: 'past', label: 'Past', match: ['completed', 'rejected', 'cancelled'] },
];

export function MyBookings() {
  const bookings = useApp((s) => s.bookings);
  const counts = useMemo(() => Object.fromEntries(TABS.map((t) => [t.id, bookings.filter((b) => t.match.includes(displayStatus(b))).length])), [bookings]);
  const [tab, setTab] = useState(() => TABS.find((t) => counts[t.id] > 0)?.id ?? 'active');
  const [extending, setExtending] = useState<Booking | null>(null);
  const list = bookings.filter((b) => TABS.find((t) => t.id === tab)!.match.includes(displayStatus(b)));

  const active = bookings.filter((b) => displayStatus(b) === 'active');
  const stored = active.reduce((a, b) => a + b.capacity, 0);

  return (
    <div className="container-x pb-24">
      <PageHeader title="My bookings" subtitle={active.length ? `${active.length} active rental${active.length > 1 ? 's' : ''}, ${num(stored)} units in storage right now.` : 'Track requests, sign agreements and manage your rentals.'} actions={<Button to="/search" icon={SearchIcon}>Find more space</Button>} />

      <div className="no-scrollbar -mx-5 flex gap-1 overflow-x-auto border-b border-ink-200 px-5 sm:mx-0 sm:px-0" role="tablist">
        {TABS.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)} className={cn('relative flex shrink-0 items-center gap-2 px-4 pb-3 pt-1 text-[15px] font-semibold transition-colors', tab === t.id ? 'text-ink-900' : 'text-ink-500 hover:text-ink-900')}>
            {t.label}
            {counts[t.id] > 0 && <span className={cn('rounded-full px-1.5 text-[12px] tabular-nums', t.id === 'action' ? 'bg-accent-500 text-white' : 'bg-ink-200 text-ink-700')}>{counts[t.id]}</span>}
            {tab === t.id && <motion.span layoutId="tab-line" className="absolute inset-x-2 -bottom-px h-[3px] rounded-full bg-brand-600" />}
          </button>
        ))}
      </div>

      <div className="mt-6 space-y-4">
        {list.length === 0 ? (
          <EmptyState
            icon={PackageOpen}
            title={tab === 'action' ? 'Nothing needs your attention' : tab === 'pending' ? 'No requests waiting' : tab === 'active' ? 'No active rentals' : 'No past bookings yet'}
            body={tab === 'action' ? 'Approved bookings that need a signature or payment appear here.' : 'Find a warehouse and send a request to get started.'}
            action={<Button to="/search">Find space</Button>}
          />
        ) : (
          list.map((b) => <BookingRow key={b.id} b={b} onExtend={() => setExtending(b)} />)
        )}
      </div>

      {extending && <ExtendModal b={extending} open={!!extending} onClose={() => setExtending(null)} />}
    </div>
  );
}

function BookingRow({ b, onExtend }: { b: Booking; onExtend: () => void }) {
  const w = findWarehouse(b.warehouseId)!;
  const z = w.zones.find((x) => x.id === b.zoneId)!;
  const s = displayStatus(b);
  const navigate = useNavigate();

  const action =
    s === 'approved' ? (
      <Button size="sm" icon={FileSignature} to={`/bookings/${b.id}/agreement`}>
        Sign agreement
      </Button>
    ) : s === 'signed' ? (
      <Button size="sm" icon={CreditCard} to={`/bookings/${b.id}/pay`}>
        Pay {sar(b.pricing.total)}
      </Button>
    ) : s === 'active' || s === 'upcoming' ? (
      <Button size="sm" variant="secondary" icon={CalendarPlus} onClick={onExtend}>
        Extend
      </Button>
    ) : s === 'completed' ? (
      <Button size="sm" variant="secondary" icon={RotateCcw} onClick={() => navigate(`/warehouses/${w.id}?capacity=${b.capacity}`)}>
        Book again
      </Button>
    ) : null;

  return (
    <div className="flex flex-col overflow-hidden rounded-lg border border-ink-200 bg-white transition-colors hover:border-ink-400 sm:flex-row">
      <Link to={`/bookings/${b.id}`} className="shrink-0 sm:w-48">
        <Img src={w.images[0]} alt={w.name} className="h-36 w-full sm:h-full" />
      </Link>
      <div className="flex flex-1 flex-col gap-4 p-5 md:flex-row md:items-center">
        <Link to={`/bookings/${b.id}`} className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={s} />
            <span className="text-[13px] text-ink-500">{b.ref}</span>
          </div>
          <h3 className="mt-2 truncate text-[18px] font-bold">{w.name}</h3>
          <p className="text-[14px] text-ink-500">
            {num(b.capacity)} {unitLabel(z.unit, b.capacity)} in {z.name}, {w.city}
          </p>
        </Link>
        <div className="grid grid-cols-2 gap-6 text-[14px] md:w-64">
          <div>
            <p className="text-[12px] text-ink-500">Dates</p>
            <p className="font-semibold">
              {fmtDate(b.startDate, false)} to {fmtDate(b.endDate)}
            </p>
          </div>
          <div>
            <p className="text-[12px] text-ink-500">Total</p>
            <p className="font-semibold tabular-nums">{sar(b.pricing.total)}</p>
          </div>
        </div>
        <div className="flex gap-2 md:w-44 md:justify-end">{action ?? <Button size="sm" variant="secondary" to={`/bookings/${b.id}`}>View</Button>}</div>
      </div>
    </div>
  );
}

/* =============================== Payments =============================== */

export function Payments() {
  const tx = useApp((s) => s.transactions);
  const total = tx.reduce((a, t) => a + t.amount, 0);
  const year = new Date().getFullYear();
  const thisYear = tx.filter((t) => new Date(t.date).getFullYear() === year).reduce((a, t) => a + t.amount, 0);

  return (
    <div className="container-x pb-24">
      <PageHeader title="Payments" subtitle="Every rental and extension payment, with receipts and VAT invoices." />
      <div className="mb-8 grid grid-cols-2 border-y border-ink-200 sm:grid-cols-3">
        <Stat v={sar(thisYear)} l={`Paid in ${year}`} />
        <Stat v={sar(total)} l="Paid all time" className="border-l border-ink-200 pl-6" />
        <Stat v={String(tx.length)} l="Transactions" className="hidden border-l border-ink-200 pl-6 sm:block" />
      </div>

      {tx.length === 0 ? (
        <EmptyState icon={Receipt} title="No payments yet" body="Payments appear here once you confirm a booking." action={<Button to="/search">Find space</Button>} />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-ink-200 bg-white">
          <table className="w-full min-w-[720px] text-left text-[14px]">
            <thead className="border-b border-ink-200 bg-ink-50 text-[13px] text-ink-500">
              <tr>
                <th className="px-5 py-3 font-medium">Date</th>
                <th className="px-5 py-3 font-medium">Description</th>
                <th className="px-5 py-3 font-medium">Method</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3 text-right font-medium">Amount</th>
                <th className="px-5 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-200">
              {tx.map((t) => (
                <tr key={t.id} className="hover:bg-ink-50">
                  <td className="whitespace-nowrap px-5 py-4 text-ink-700">{fmtDate(t.date)}</td>
                  <td className="px-5 py-4">
                    <Link to={`/bookings/${t.bookingId}`} className="font-semibold hover:text-brand-600">
                      {t.type}
                    </Link>
                    <p className="text-[13px] text-ink-500">
                      {t.bookingRef}, {t.warehouseName}
                    </p>
                  </td>
                  <td className="px-5 py-4 text-ink-700">{t.method}</td>
                  <td className="px-5 py-4">
                    <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[12px] font-semibold text-emerald-700">{t.status}</span>
                  </td>
                  <td className="px-5 py-4 text-right font-semibold tabular-nums">{sar(t.amount, { decimals: true })}</td>
                  <td className="px-5 py-4 text-right">
                    <button onClick={() => toast('Download started', `Receipt ${t.bookingRef}.pdf`, 'info')} className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-brand-600 hover:text-brand-800">
                      <Download className="h-4 w-4" /> Receipt
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

const Stat = ({ v, l, className }: { v: string; l: string; className?: string }) => (
  <div className={cn('py-5', className)}>
    <p className="semi-wide text-[24px] font-extrabold tabular-nums">{v}</p>
    <p className="text-[13px] text-ink-500">{l}</p>
  </div>
);

/* =============================== Notifications =============================== */

export function Notifications() {
  const { notifications, markRead, markAllRead } = useApp();
  const navigate = useNavigate();
  const unread = notifications.filter((n) => !n.read).length;
  return (
    <div className="container-x max-w-3xl pb-24">
      <PageHeader
        title="Notifications"
        subtitle={unread ? `${unread} unread` : 'You’re up to date.'}
        actions={
          unread > 0 && (
            <Button variant="secondary" size="sm" onClick={markAllRead}>
              Mark all as read
            </Button>
          )
        }
      />
      {notifications.length === 0 ? (
        <EmptyState icon={Bell} title="No notifications" body="Updates about your bookings and payments appear here." />
      ) : (
        <ul className="divide-y divide-ink-200 overflow-hidden rounded-lg border border-ink-200 bg-white">
          {notifications.map((n) => (
            <li key={n.id}>
              <button
                onClick={() => {
                  markRead(n.id);
                  if (n.link) navigate(n.link);
                }}
                className={cn('flex w-full gap-4 px-5 py-4 text-left transition-colors hover:bg-ink-50', !n.read && 'bg-brand-50/50')}
              >
                <span className={cn('mt-2 h-2 w-2 shrink-0 rounded-full', n.read ? 'bg-transparent' : 'bg-accent-500')} />
                <span className="flex-1">
                  <span className="flex items-start justify-between gap-4">
                    <span className="font-semibold">{n.title}</span>
                    <span className="shrink-0 text-[13px] text-ink-500">{timeAgo(n.date)}</span>
                  </span>
                  <span className="mt-0.5 block text-[14px] text-ink-500">{n.body}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* =============================== Profile =============================== */

export function Profile() {
  const { user, updateProfile, logout, resetDemo } = useApp();
  const navigate = useNavigate();
  const [f, setF] = useState(user!);
  const [saving, setSaving] = useState(false);
  const [prefs, setPrefs] = useState({ email: true, sms: true, expiry: true });
  const dirty = JSON.stringify(f) !== JSON.stringify(user);

  const save = async () => {
    setSaving(true);
    await simulate(true, 700);
    updateProfile(f);
    setSaving(false);
    toast('Profile saved');
  };

  const fields: [keyof typeof f, string, string?][] = [
    ['name', 'Full name'],
    ['email', 'Work email'],
    ['phone', 'Mobile'],
  ];
  const company: [keyof typeof f, string, string?][] = [
    ['company', 'Company name'],
    ['cr', 'Commercial registration', '10 digits'],
    ['vat', 'VAT number', '15 digits, shown on your invoices'],
    ['city', 'City'],
    ['address', 'Billing address'],
  ];

  return (
    <div className="container-x max-w-4xl pb-24">
      <PageHeader title="Profile" subtitle="Your details are used on rental agreements and VAT invoices." />
      <div className="space-y-6">
        <Section title="Personal details">
          <div className="grid gap-4 sm:grid-cols-2">
            {fields.map(([k, l, h]) => (
              <Field key={k} label={l} hint={h}>
                <input className="input" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
              </Field>
            ))}
          </div>
        </Section>
        <Section title="Company and billing">
          <div className="grid gap-4 sm:grid-cols-2">
            {company.map(([k, l, h]) => (
              <div key={k} className={k === 'address' ? 'sm:col-span-2' : ''}>
                <Field label={l} hint={h}>
                  <input className="input" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
                </Field>
              </div>
            ))}
          </div>
        </Section>
        <Section title="Notifications">
          <div className="divide-y divide-ink-200">
            {(
              [
                ['email', 'Email updates', 'Approvals, signatures and receipts'],
                ['sms', 'SMS alerts', 'When an owner approves or declines'],
                ['expiry', 'Rental reminders', '30 and 7 days before a rental ends'],
              ] as const
            ).map(([k, t, d]) => (
              <label key={k} className="flex cursor-pointer items-center justify-between gap-4 py-3.5">
                <span>
                  <span className="block font-semibold">{t}</span>
                  <span className="block text-[14px] text-ink-500">{d}</span>
                </span>
                <input type="checkbox" className="peer sr-only" checked={prefs[k]} onChange={(e) => setPrefs({ ...prefs, [k]: e.target.checked })} />
                <span className="relative h-6 w-10 shrink-0 rounded-full bg-ink-200 transition-colors peer-checked:bg-brand-600 peer-focus-visible:ring-2 peer-focus-visible:ring-accent-500 after:absolute after:left-0.5 after:top-0.5 after:h-5 after:w-5 after:rounded-full after:bg-white after:shadow after:transition-all peer-checked:after:left-[18px]" />
              </label>
            ))}
          </div>
        </Section>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-2">
            <Button
              variant="danger"
              onClick={() => {
                logout();
                navigate('/');
                toast('Logged out', undefined, 'info');
              }}
            >
              Log out
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                resetDemo();
                toast('Demo data reset', 'Bookings, payments and notifications are back to the start.', 'info');
              }}
            >
              Reset demo data
            </Button>
          </div>
          <Button variant="brand" disabled={!dirty} loading={saving} onClick={save}>
            Save changes
          </Button>
        </div>
      </div>
    </div>
  );
}

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="rounded-lg border border-ink-200 bg-white">
    <h2 className="border-b border-ink-200 px-6 py-4 text-[18px] font-bold">{title}</h2>
    <div className="p-6">{children}</div>
  </section>
);

/* =============================== Support =============================== */

export function Support() {
  const user = useApp((s) => s.user);
  const bookings = useApp((s) => s.bookings);
  const [open, setOpen] = useState<number | null>(null);
  const [topic, setTopic] = useState('Booking');
  const [ref, setRef] = useState('');
  const [msg, setMsg] = useState('');
  const [email, setEmail] = useState(user?.email ?? '');
  const [sending, setSending] = useState(false);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    await simulate(true, 900);
    setSending(false);
    setMsg('');
    toast('Message sent', `We’ll reply to ${email} within one business hour.`);
  };

  return (
    <div className="container-x pb-24">
      <PageHeader title="Help and support" subtitle="Our team is available Sunday to Thursday, 8:00 to 20:00, and Saturday 10:00 to 16:00." />
      <div className="grid gap-10 lg:grid-cols-[1.3fr_1fr]">
        <div>
          <div className="grid gap-3 sm:grid-cols-3">
            {[
              { i: Phone, t: 'Call us', d: '800 123 4567' },
              { i: MessageCircle, t: 'WhatsApp', d: '+966 55 000 1234' },
              { i: Mail, t: 'Email', d: 'help@salogi.sa' },
            ].map((c) => (
              <button key={c.t} onClick={() => toast(c.t, c.d, 'info')} className="rounded-lg border border-ink-200 bg-white p-5 text-left transition-colors hover:border-ink-400">
                <c.i className="h-5 w-5 text-brand-600" />
                <p className="mt-3 font-semibold">{c.t}</p>
                <p className="text-[14px] text-ink-500">{c.d}</p>
              </button>
            ))}
          </div>

          <h2 className="mt-12 text-[22px] font-bold">Common questions</h2>
          <div className="mt-4 border-t border-ink-900">
            {FAQS.map((f, i) => (
              <div key={f.q} className="border-b border-ink-200">
                <button onClick={() => setOpen(open === i ? null : i)} aria-expanded={open === i} className="flex w-full items-center justify-between gap-4 py-4 text-left font-semibold">
                  {f.q}
                  <ChevronDown className={cn('h-5 w-5 shrink-0 text-ink-400 transition-transform', open === i && 'rotate-180')} />
                </button>
                <AnimatePresence initial={false}>
                  {open === i && (
                    <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} transition={{ duration: 0.2 }} className="overflow-hidden">
                      <p className="max-w-[64ch] pb-5 text-[15px] leading-relaxed text-ink-500">{f.a}</p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ))}
          </div>
        </div>

        <form onSubmit={send} className="h-fit rounded-lg border border-ink-200 bg-white p-6 lg:sticky lg:top-[96px]">
          <div className="flex items-center gap-3">
            <Headphones className="h-5 w-5 text-brand-600" />
            <h2 className="text-[18px] font-bold">Send us a message</h2>
          </div>
          <div className="mt-5 space-y-4">
            <Field label="Topic">
              <select className="input" value={topic} onChange={(e) => setTopic(e.target.value)}>
                {['Booking', 'Payment or refund', 'Agreement', 'Account', 'Something else'].map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </Field>
            {bookings.length > 0 && (
              <Field label="Related booking (optional)">
                <select className="input" value={ref} onChange={(e) => setRef(e.target.value)}>
                  <option value="">None</option>
                  {bookings.map((b) => (
                    <option key={b.id} value={b.ref}>
                      {b.ref}, {findWarehouse(b.warehouseId)?.name}
                    </option>
                  ))}
                </select>
              </Field>
            )}
            <Field label="Your email">
              <input type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </Field>
            <Field label="Message">
              <textarea className="input min-h-[140px]" value={msg} onChange={(e) => setMsg(e.target.value)} placeholder="Tell us what happened and what you need." required />
            </Field>
            <Button type="submit" variant="brand" full loading={sending} disabled={msg.trim().length < 5 || !email.includes('@')}>
              Send message
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* =============================== 404 =============================== */

export function NotFound() {
  return (
    <div className="container-x py-24">
      <div className="max-w-xl">
        <Warehouse className="h-10 w-10 text-brand-600" />
        <h1 className="wide mt-6 text-[44px] font-black leading-[1]">This aisle is empty.</h1>
        <p className="mt-4 text-[17px] text-ink-500">The page you’re looking for has moved or never existed. Check the address, or start a new search.</p>
        <div className="mt-8 flex gap-3">
          <Button to="/search">Find space</Button>
          <Button to="/" variant="secondary">
            Home
          </Button>
        </div>
      </div>
    </div>
  );
}

