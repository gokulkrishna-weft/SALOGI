import { motion } from 'framer-motion';
import { Check, CreditCard, Eraser, PenLine, Smartphone, Type, Wallet } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { STORAGE_TYPES } from '../data/catalog';
import { findWarehouse } from '../data/warehouses';
import { addDays, addMonths, cn, fmtDate, fmtDateTime, num, sar, unitLabel } from '../lib/format';
import { bookingDuration, calcPrice, durationLabel } from '../lib/pricing';
import { checkAvailability, simulate } from '../services/api';
import { toast, useApp } from '../store';
import type { Booking, PriceBreakdown } from '../types';
import { Button, Img, Modal } from './ui';

/* ---------- Price summary ---------- */

export function PriceSummary({ p, compact }: { p: PriceBreakdown; compact?: boolean }) {
  // show halalas on every line as soon as any amount has them, so the column adds up
  const decimals = [p.storage, p.subtotal, ...p.services.map((x) => x.amount)].some((x) => x % 1 !== 0);
  return (
    <div className={cn('space-y-2.5 text-sm', compact && 'text-[13px]')}>
      <Row label={`Storage for ${durationLabel(p.months, p.extraDays)}`} value={sar(p.storage, { decimals })} />
      {p.services.map((s) => (
        <Row key={s.label} label={s.label} value={sar(s.amount, { decimals })} />
      ))}
      <div className="border-t border-dashed border-ink-200 pt-2.5">
        <Row label="Subtotal" value={sar(p.subtotal, { decimals })} />
      </div>
      <Row label="VAT (15%)" value={sar(p.vat, { decimals: true })} />
      <div className="flex items-end justify-between border-t border-ink-200 pt-3">
        <span className="font-semibold">Total due in advance</span>
        <span className="font-display text-2xl font-bold text-ink-900">{sar(p.total, { decimals: true })}</span>
      </div>
    </div>
  );
}

const Row = ({ label, value }: { label: string; value: string }) => (
  <div className="flex items-start justify-between gap-4">
    <span className="text-ink-500">{label}</span>
    <span className="shrink-0 font-medium text-ink-900">{value}</span>
  </div>
);

/* ---------- Booking mini summary card ---------- */

export function BookingSummaryCard({ b }: { b: Booking }) {
  const w = findWarehouse(b.warehouseId)!;
  const z = w.zones.find((x) => x.id === b.zoneId)!;
  const T = STORAGE_TYPES[z.type];
  return (
    <div className="card overflow-hidden">
      <div className="relative h-32">
        <Img src={w.images[0]} alt={w.name} className="h-full w-full" />
        <div className="absolute inset-0 bg-gradient-to-t from-brand-950/80 to-transparent" />
        <div className="absolute bottom-3 left-4 right-4 text-white">
          <p className="text-xs font-medium text-white/70">{b.ref}</p>
          <p className="font-display text-lg font-bold leading-tight">{w.name}</p>
        </div>
      </div>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 p-5 text-sm">
        <Info label="Zone" value={z.name} />
        <Info label="Type" value={<span className="inline-flex items-center gap-1"><T.icon className="h-3.5 w-3.5" />{T.short}</span>} />
        <Info label="Capacity" value={`${num(b.capacity)} ${unitLabel(z.unit, b.capacity)}`} />
        <Info label="Duration" value={bookingDuration(b)} />
        <Info label="Start" value={fmtDate(b.startDate)} />
        <Info label="End" value={fmtDate(b.endDate)} />
      </dl>
    </div>
  );
}

export const Info = ({ label, value }: { label: string; value: React.ReactNode }) => (
  <div>
    <dt className="text-[11px] font-semibold text-ink-400">{label}</dt>
    <dd className="mt-0.5 font-medium text-ink-900">{value}</dd>
  </div>
);

/* ---------- Progress steps for the booking journey ---------- */

const JOURNEY = ['Request', 'Owner approval', 'Sign agreement', 'Payment', 'Confirmed'];

export function JourneySteps({ current }: { current: number }) {
  return (
    <ol className="-mx-5 flex items-center gap-1 overflow-x-auto px-5 pb-1 no-scrollbar sm:mx-0 sm:px-0">
      {JOURNEY.map((s, i) => {
        const done = i < current;
        const active = i === current;
        return (
          <li key={s} className="flex shrink-0 items-center gap-1">
            <span
              className={cn(
                'flex items-center gap-2 rounded-full py-1.5 pl-1.5 pr-3 text-xs font-semibold transition',
                done && 'bg-emerald-50 text-emerald-700',
                active && 'bg-brand-600 text-white shadow-soft',
                !done && !active && 'bg-ink-100 text-ink-400',
              )}
            >
              <span className={cn('grid h-5 w-5 place-items-center rounded-full text-[10px]', done ? 'bg-emerald-500 text-white' : active ? 'bg-white text-brand-700' : 'bg-white text-ink-400')}>
                {done ? <Check className="h-3 w-3" /> : i + 1}
              </span>
              {s}
            </span>
            {i < JOURNEY.length - 1 && <span className={cn('h-px w-4', done ? 'bg-emerald-300' : 'bg-ink-200')} />}
          </li>
        );
      })}
    </ol>
  );
}

export const journeyIndex = (b: Booking) =>
  ({ pending: 1, approved: 2, signed: 3, paid: 5, rejected: 1, cancelled: 0 })[b.status];

/* ---------- Timeline ---------- */

export function Timeline({ b }: { b: Booking }) {
  const items: { label: string; date?: string; done: boolean; tone?: 'bad' }[] = [
    { label: 'Booking request submitted', date: b.createdAt, done: true },
    b.status === 'rejected'
      ? { label: 'Declined by warehouse owner', date: b.rejectedAt, done: true, tone: 'bad' }
      : { label: 'Approved by warehouse owner', date: b.approvedAt, done: !!b.approvedAt },
    { label: 'Rental agreement e-signed', date: b.signedAt, done: !!b.signedAt },
    { label: 'Full advance payment received', date: b.paidAt, done: !!b.paidAt },
    { label: `Space allocated from ${fmtDate(b.startDate)}`, date: b.paidAt && b.startDate <= new Date().toISOString().slice(0, 10) ? b.startDate : undefined, done: !!b.paidAt && b.startDate <= new Date().toISOString().slice(0, 10) },
    ...b.extensions.map((e) => ({ label: `Extended to ${fmtDate(e.toDate)}`, date: e.paidAt, done: true })),
    { label: `Space released after ${fmtDate(b.endDate)}`, done: !!b.paidAt && b.endDate < new Date().toISOString().slice(0, 10) },
  ];
  if (b.status === 'rejected') items.splice(2);
  if (b.status === 'cancelled') items.splice(1, items.length, { label: 'Request cancelled', done: true, tone: 'bad' });

  return (
    <ol className="relative space-y-5 pl-7">
      <span className="absolute bottom-2 left-[9px] top-2 w-px bg-ink-200" />
      {items.map((it, i) => (
        <li key={i} className="relative">
          <span
            className={cn(
              'absolute -left-7 top-0.5 grid h-[18px] w-[18px] place-items-center rounded-full ring-4 ring-white',
              it.tone === 'bad' ? 'bg-rose-500' : it.done ? 'bg-emerald-500' : 'border-2 border-ink-200 bg-white',
            )}
          >
            {it.done && <Check className="h-2.5 w-2.5 text-white" />}
          </span>
          <p className={cn('text-sm font-semibold', !it.done && 'text-ink-400')}>{it.label}</p>
          {it.date && <p className="text-xs text-ink-400">{fmtDateTime(it.date.length === 10 ? it.date + 'T08:00:00' : it.date)}</p>}
        </li>
      ))}
    </ol>
  );
}

/* ---------- Signature pad ---------- */

export function SignaturePad({ name, onChange }: { name: string; onChange: (sig: { kind: 'draw' | 'type'; value: string } | null) => void }) {
  const [mode, setMode] = useState<'draw' | 'type'>('draw');
  const [typed, setTyped] = useState(name);
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const hasInk = useRef(false);

  useEffect(() => {
    if (mode === 'type') onChange(typed.trim().length > 2 ? { kind: 'type', value: typed.trim() } : null);
    else onChange(hasInk.current && canvas.current ? { kind: 'draw', value: canvas.current.toDataURL() } : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, typed]);

  useEffect(() => {
    const c = canvas.current;
    if (!c || mode !== 'draw') return;
    const ratio = window.devicePixelRatio || 1;
    c.width = c.offsetWidth * ratio;
    c.height = c.offsetHeight * ratio;
    const ctx = c.getContext('2d')!;
    ctx.scale(ratio, ratio);
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#001570';
    hasInk.current = false;
  }, [mode]);

  const pos = (e: React.PointerEvent) => {
    const r = canvas.current!.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top] as const;
  };
  const start = (e: React.PointerEvent) => {
    drawing.current = true;
    canvas.current!.setPointerCapture(e.pointerId);
    const ctx = canvas.current!.getContext('2d')!;
    ctx.beginPath();
    ctx.moveTo(...pos(e));
  };
  const move = (e: React.PointerEvent) => {
    if (!drawing.current) return;
    const ctx = canvas.current!.getContext('2d')!;
    ctx.lineTo(...pos(e));
    ctx.stroke();
    hasInk.current = true;
  };
  const end = () => {
    if (!drawing.current) return;
    drawing.current = false;
    if (hasInk.current) onChange({ kind: 'draw', value: canvas.current!.toDataURL() });
  };
  const clear = () => {
    const c = canvas.current!;
    c.getContext('2d')!.clearRect(0, 0, c.width, c.height);
    hasInk.current = false;
    onChange(null);
  };

  return (
    <div>
      <div className="mb-3 inline-flex rounded-md bg-ink-100 p-1">
        {(
          [
            ['draw', 'Draw', PenLine],
            ['type', 'Type', Type],
          ] as const
        ).map(([k, l, I]) => (
          <button key={k} onClick={() => setMode(k)} className={cn('flex items-center gap-1.5 rounded-lg px-4 py-1.5 text-sm font-semibold transition', mode === k ? 'bg-white text-ink-900 shadow-sm' : 'text-ink-500')}>
            <I className="h-4 w-4" /> {l}
          </button>
        ))}
      </div>
      {mode === 'draw' ? (
        <div className="relative">
          <canvas
            ref={canvas}
            onPointerDown={start}
            onPointerMove={move}
            onPointerUp={end}
            onPointerLeave={end}
            className="h-40 w-full cursor-crosshair touch-none rounded-lg border-2 border-dashed border-ink-200 bg-[linear-gradient(transparent_75%,#E3E7EF_75%,#E3E7EF_calc(75%+1px),transparent_calc(75%+1px))] bg-white"
          />
          <span className="pointer-events-none absolute bottom-3 left-4 text-xs text-ink-300">Sign above the line</span>
          <button onClick={clear} className="absolute right-3 top-3 flex items-center gap-1 rounded-lg bg-white px-2 py-1 text-xs font-semibold text-ink-500 shadow-sm ring-1 ring-ink-200 hover:text-ink-900">
            <Eraser className="h-3.5 w-3.5" /> Clear
          </button>
        </div>
      ) : (
        <div>
          <input className="input" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="Type your full name" />
          <div className="mt-3 grid h-28 place-items-center rounded-lg border-2 border-dashed border-ink-200 bg-white font-sign text-5xl text-brand-800">{typed || ' '}</div>
        </div>
      )}
    </div>
  );
}

/* ---------- Payment method picker ---------- */

export const PAY_METHODS = [
  { id: 'mada', label: 'mada', sub: 'Saudi debit card', icon: CreditCard },
  { id: 'card', label: 'Visa / Mastercard', sub: 'Credit or debit card', icon: CreditCard },
  { id: 'apple', label: 'Apple Pay', sub: 'Pay with Face ID', icon: Smartphone },
  { id: 'stc', label: 'STC Pay', sub: 'Digital wallet', icon: Wallet },
] as const;

export function MethodPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="grid gap-2.5 sm:grid-cols-2">
      {PAY_METHODS.map((m) => (
        <button
          key={m.id}
          onClick={() => onChange(m.id)}
          className={cn('flex items-center gap-3 rounded-lg border-2 p-4 text-left transition', value === m.id ? 'border-brand-600 bg-brand-50/60' : 'border-ink-200 hover:border-ink-300')}
        >
          <span className={cn('grid h-10 w-10 place-items-center rounded-md', value === m.id ? 'bg-brand-600 text-white' : 'bg-ink-100 text-ink-500')}>
            <m.icon className="h-5 w-5" />
          </span>
          <span className="flex-1">
            <span className="block text-sm font-semibold">{m.label}</span>
            <span className="block text-xs text-ink-400">{m.sub}</span>
          </span>
          <span className={cn('grid h-5 w-5 place-items-center rounded-full border-2', value === m.id ? 'border-brand-600 bg-brand-600' : 'border-ink-300')}>
            {value === m.id && <Check className="h-3 w-3 text-white" />}
          </span>
        </button>
      ))}
    </div>
  );
}

export const methodLabel = (id: string) =>
  ({ mada: 'mada •••• 4821', card: 'Visa •••• 4242', apple: 'Apple Pay', stc: 'STC Pay' })[id] ?? id;

/* ---------- Extend rental modal ---------- */

const EXTEND_PRESETS = [
  { id: '7d', label: '1 week', days: 7 },
  { id: '14d', label: '2 weeks', days: 14 },
  { id: '1m', label: '1 month', months: 1 },
  { id: '3m', label: '3 months', months: 3 },
] as const;

export function ExtendModal({ b, open, onClose }: { b: Booking; open: boolean; onClose: () => void }) {
  const extendBooking = useApp((s) => s.extendBooking);
  const w = findWarehouse(b.warehouseId)!;
  const z = w.zones.find((x) => x.id === b.zoneId)!;
  // the end date the extension starts from, frozen when the dialog opens
  const [fromDate, setFromDate] = useState(b.endDate);
  const [preset, setPreset] = useState<string>('1m');
  const [newEnd, setNewEnd] = useState(addMonths(b.endDate, 1));
  const [step, setStep] = useState<'choose' | 'pay' | 'done'>('choose');
  const [checking, setChecking] = useState(false);
  const [avail, setAvail] = useState<{ ok: boolean; message: string } | null>(null);
  const [method, setMethod] = useState('mada');
  const [paying, setPaying] = useState(false);

  const valid = newEnd > fromDate;
  const price = calcPrice(w, b.zoneId, b.capacity, fromDate, valid ? newEnd : addDays(fromDate, 1), b.serviceIds, { includeOneOff: false });
  const dailyRate = Math.round((z.pricePerUnit / 30) * 100) / 100;

  useEffect(() => {
    if (!open) return;
    setFromDate(b.endDate);
    setPreset('1m');
    setNewEnd(addMonths(b.endDate, 1));
    setStep('choose');
    setAvail(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open || step !== 'choose') return;
    if (!valid) {
      setAvail({ ok: false, message: `Choose a date after ${fmtDate(fromDate)}.` });
      return;
    }
    let live = true;
    setChecking(true);
    checkAvailability(w, b.zoneId, b.capacity, addDays(fromDate, 1), newEnd).then((r) => {
      if (live) {
        setAvail(r.ok ? { ok: true, message: `${num(b.capacity)} ${unitLabel(z.unit, b.capacity)} free until ${fmtDate(newEnd)}.` } : r);
        setChecking(false);
      }
    });
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [newEnd, open, fromDate]);

  const choose = (p: (typeof EXTEND_PRESETS)[number]) => {
    setPreset(p.id);
    setNewEnd('days' in p ? addDays(fromDate, p.days) : addMonths(fromDate, p.months));
  };

  const pay = async () => {
    setPaying(true);
    await simulate(true, 1500);
    extendBooking(b.id, newEnd, price.total, methodLabel(method));
    setPaying(false);
    setStep('done');
    toast('Rental extended', `Now ends on ${fmtDate(newEnd)}.`);
  };

  return (
    <Modal open={open} onClose={onClose} title="Extend rental">
      {step === 'choose' && (
        <div className="space-y-5">
          <p className="text-[14px] text-ink-500">
            Your rental at <b className="text-ink-900">{w.name}</b> ends on <b className="text-ink-900">{fmtDate(fromDate)}</b>. Extend by days or months. Whole months are charged at the monthly rate and extra days at SAR {dailyRate} {z.unit === 'sqm' ? 'per m²' : 'per pallet'} a day.
          </p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {EXTEND_PRESETS.map((p) => (
              <button
                key={p.id}
                onClick={() => choose(p)}
                className={cn('rounded-md border-2 px-2 py-3 text-center text-[14px] font-semibold transition-colors', preset === p.id ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-ink-200 hover:border-ink-400')}
              >
                {p.label}
              </button>
            ))}
          </div>
          <label className="block">
            <span className="label">Or pick an exact end date</span>
            <input
              type="date"
              className="input"
              min={addDays(fromDate, 1)}
              value={newEnd}
              onChange={(e) => {
                setPreset('custom');
                setNewEnd(e.target.value);
              }}
            />
          </label>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-ink-50 px-4 py-3 text-[14px]">
            <span className="text-ink-500">
              {fmtDate(fromDate)} to {valid ? fmtDate(newEnd) : '…'}
            </span>
            <span className="font-semibold">{valid ? `+ ${durationLabel(price.months, price.extraDays)}` : ''}</span>
          </div>
          <div className={cn('rounded-md px-4 py-3 text-[14px] font-medium', checking ? 'bg-ink-50 text-ink-500' : avail?.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-700')} aria-live="polite">
            {checking ? `Checking ${num(b.capacity)} ${unitLabel(z.unit, b.capacity)} for the extra period` : avail?.message}
          </div>
          <PriceSummary p={price} compact />
          <Button full size="lg" disabled={checking || !valid || !avail?.ok} onClick={() => setStep('pay')}>
            Continue to payment
          </Button>
        </div>
      )}
      {step === 'pay' && (
        <div className="space-y-5">
          <MethodPicker value={method} onChange={setMethod} />
          <div className="flex items-center justify-between rounded-md bg-brand-50 px-4 py-3">
            <span className="text-[14px] font-medium text-brand-800">Extension to {fmtDate(newEnd)}</span>
            <span className="text-xl font-bold text-brand-800 tabular-nums">{sar(price.total, { decimals: true })}</span>
          </div>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => setStep('choose')}>
              Back
            </Button>
            <Button full loading={paying} onClick={pay}>
              Pay {sar(price.total, { decimals: true })}
            </Button>
          </div>
        </div>
      )}
      {step === 'done' && (
        <div className="py-4 text-center">
          <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring' }} className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-emerald-500 text-white">
            <Check className="h-8 w-8" />
          </motion.div>
          <h4 className="mt-4 text-xl font-bold">Extension confirmed</h4>
          <p className="mt-1 text-[14px] text-ink-500">Your space is reserved until {fmtDate(newEnd)}.</p>
          <Button className="mt-6" onClick={onClose}>
            Done
          </Button>
        </div>
      )}
    </Modal>
  );
}
