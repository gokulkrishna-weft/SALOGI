import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { CalendarCheck, Check, Lock, Receipt, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { BookingSummaryCard, JourneySteps, MethodPicker, PriceSummary, methodLabel } from '../components/booking';
import { Button, Field } from '../components/ui';
import { findWarehouse } from '../data/warehouses';
import { cn, fmtDate, num, sar, unitLabel } from '../lib/format';
import { simulate } from '../services/api';
import { toast, useApp } from '../store';

export default function Payment() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { bookings, payBooking } = useApp();
  const b = bookings.find((x) => x.id === id);
  const [method, setMethod] = useState('mada');
  const [card, setCard] = useState({ number: '4890 4700 0000 4821', name: '', exp: '08/29', cvv: '' });
  const [stage, setStage] = useState<'idle' | 'processing' | 'otp'>('idle');
  const [otp, setOtp] = useState('');

  if (!b) return <Navigate to="/bookings" replace />;
  if (b.status === 'paid') return <Navigate to={`/bookings/${b.id}/confirmed`} replace />;
  if (b.status !== 'signed') return <Navigate to={`/bookings/${b.id}`} replace />;

  const isCard = method === 'mada' || method === 'card';
  const cardOk = !isCard || (card.number.replace(/\s/g, '').length >= 15 && card.name.trim().length > 2 && /^\d{2}\/\d{2}$/.test(card.exp) && card.cvv.length >= 3);

  const pay = async () => {
    setStage('processing');
    await simulate(true, 1200);
    if (isCard) setStage('otp');
    else finish();
  };
  const finish = async () => {
    setStage('processing');
    await simulate(true, 900);
    payBooking(b.id, methodLabel(method));
    toast('Payment received', `Booking ${b.ref} is confirmed.`);
    navigate(`/bookings/${b.id}/confirmed`, { replace: true });
  };

  const fmtCard = (v: string) =>
    v
      .replace(/\D/g, '')
      .slice(0, 16)
      .replace(/(.{4})/g, '$1 ')
      .trim();

  return (
    <div className="container-x pb-24">
      <div className="pt-8">
        <JourneySteps current={3} />
        <h1 className="semi-wide mt-6 text-[30px] font-extrabold leading-tight sm:text-[38px]">Pay and confirm</h1>
        <p className="mt-2 text-[15px] text-ink-500">The full rental is paid once, in advance. Your space is confirmed straight away.</p>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <section className="rounded-lg border border-ink-200 bg-white p-6">
            <h2 className="text-[18px] font-bold">Payment method</h2>
            <div className="mt-4">
              <MethodPicker value={method} onChange={setMethod} />
            </div>

            <AnimatePresence mode="wait" initial={false}>
              {isCard ? (
                <motion.div key="card" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                  <div className="grid gap-4 pt-6 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <Field label="Card number">
                        <input className="input tabular-nums" inputMode="numeric" value={card.number} onChange={(e) => setCard({ ...card, number: fmtCard(e.target.value) })} autoComplete="cc-number" />
                      </Field>
                    </div>
                    <div className="sm:col-span-2">
                      <Field label="Name on card">
                        <input className="input" value={card.name} onChange={(e) => setCard({ ...card, name: e.target.value })} placeholder="As printed on the card" autoComplete="cc-name" />
                      </Field>
                    </div>
                    <Field label="Expiry (MM/YY)">
                      <input
                        className="input tabular-nums"
                        inputMode="numeric"
                        value={card.exp}
                        onChange={(e) => {
                          const d = e.target.value.replace(/\D/g, '').slice(0, 4);
                          setCard({ ...card, exp: d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d });
                        }}
                        autoComplete="cc-exp"
                      />
                    </Field>
                    <Field label="Security code">
                      <input className="input tabular-nums" inputMode="numeric" type="password" value={card.cvv} onChange={(e) => setCard({ ...card, cvv: e.target.value.replace(/\D/g, '').slice(0, 4) })} placeholder="3 digits on the back" autoComplete="cc-csc" />
                    </Field>
                  </div>
                </motion.div>
              ) : (
                <motion.div key="wallet" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                  <p className="pt-6 text-[15px] text-ink-500">{method === 'apple' ? 'You’ll confirm with Face ID or Touch ID on your device.' : 'You’ll get a request in the STC Pay app to approve the payment.'}</p>
                </motion.div>
              )}
            </AnimatePresence>
          </section>

          <section className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[13px] text-ink-500">
            <span className="flex items-center gap-1.5">
              <Lock className="h-4 w-4" /> Card details are encrypted and never stored by Salogi
            </span>
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4" /> 3-D Secure verification
            </span>
          </section>
        </div>

        <aside>
          <div className="space-y-5 lg:sticky lg:top-[96px]">
            <BookingSummaryCard b={b} />
            <div className="rounded-lg border border-ink-200 bg-white p-6">
              <PriceSummary p={b.pricing} compact />
              <Button full size="lg" className="mt-6" disabled={!cardOk} loading={stage === 'processing'} onClick={pay}>
                Pay {sar(b.pricing.total, { decimals: true })}
              </Button>
              {!cardOk && <p className="mt-2 text-center text-[13px] text-ink-500">Fill in all card details to pay.</p>}
            </div>
          </div>
        </aside>
      </div>

      {/* 3-D Secure step */}
      <AnimatePresence>
        {stage === 'otp' && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[70] grid place-items-center bg-ink-900/60 p-4 backdrop-blur-sm">
            <motion.div initial={{ y: 16, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="w-full max-w-sm rounded-lg bg-white p-7 shadow-float">
              <p className="text-[13px] text-ink-500">Your bank</p>
              <h3 className="mt-1 text-[20px] font-bold">Confirm this payment</h3>
              <p className="mt-2 text-[14px] text-ink-700">
                Enter the code sent to your phone ending 4567 to pay <b>{sar(b.pricing.total, { decimals: true })}</b> to Salogi.
              </p>
              <input
                autoFocus
                className="input mt-5 text-center text-[22px] font-bold tracking-[.5em] tabular-nums"
                inputMode="numeric"
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                placeholder="••••••"
                aria-label="Verification code"
              />
              <p className="mt-2 text-center text-[12px] text-ink-500">Demo: any 6 digits</p>
              <div className="mt-5 flex gap-2">
                <Button variant="secondary" onClick={() => setStage('idle')}>
                  Cancel
                </Button>
                <Button full variant="brand" disabled={otp.length < 6} onClick={finish}>
                  Confirm
                </Button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ---------------- Confirmation ---------------- */

export function Confirmed() {
  const { id = '' } = useParams();
  const b = useApp((s) => s.bookings.find((x) => x.id === id));
  const reduce = useReducedMotion();
  if (!b) return <Navigate to="/bookings" replace />;
  if (b.status !== 'paid') return <Navigate to={`/bookings/${b.id}`} replace />;
  const w = findWarehouse(b.warehouseId)!;
  const z = w.zones.find((x) => x.id === b.zoneId)!;
  const shown = Math.min(b.capacity, 30);

  return (
    <div>
      <section className="bg-brand-600 text-white">
        <div className="container-x grid gap-12 py-16 lg:grid-cols-[1.2fr_1fr] lg:items-end lg:py-20">
          <div>
            <span className="grid h-12 w-12 place-items-center rounded-full bg-white text-brand-600">
              <Check className="h-6 w-6" strokeWidth={3} />
            </span>
            <h1 className="wide mt-6 text-[40px] font-black leading-[1] sm:text-[56px]">Booking confirmed.</h1>
            <p className="mt-4 max-w-[48ch] text-[17px] text-white/80">
              {num(b.capacity)} {unitLabel(z.unit, b.capacity)} at {w.name} are yours from {fmtDate(b.startDate)} to {fmtDate(b.endDate)}. We’ve emailed the receipt and agreement to {b.company.email}.
            </p>
          </div>
          {/* the pallets land in their slots: the one moment of motion on this page */}
          <div className="grid grid-cols-10 gap-1.5 rounded-md border-b-[6px] border-accent-500 p-1" aria-hidden>
            {Array.from({ length: 30 }).map((_, i) => (
              <div key={i} className="relative aspect-[4/5]">
                <div className="absolute inset-0 rounded-[2px] border border-dashed border-white/20" />
                {i < shown && <motion.div initial={reduce ? false : { y: -30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.2 + i * 0.035, type: 'spring', stiffness: 500, damping: 28 }} className="absolute inset-0 rounded-[2px] bg-white" />}
              </div>
            ))}
          </div>
        </div>
        <div className="tape h-2" />
      </section>

      <div className="container-x grid gap-8 py-14 lg:grid-cols-[1fr_380px]">
        <div>
          <h2 className="text-[22px] font-bold">Before you move in</h2>
          <ol className="mt-6 space-y-5">
            {[
              ['Book a delivery slot', `Message ${w.owner.company} with your first delivery date and the number of trucks.`],
              ['Prepare your pallets', 'Use standard 120 × 100 cm pallets, wrapped and labelled with your company name and booking reference.'],
              ['Bring the booking reference', `Drivers show ${b.ref} at the gate. The full address is now in your booking.`],
            ].map(([t, d], i) => (
              <li key={t} className="flex gap-4">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-ink-900 text-[14px] font-bold text-white">{i + 1}</span>
                <div>
                  <p className="font-semibold">{t}</p>
                  <p className="mt-0.5 max-w-[60ch] text-[15px] text-ink-500">{d}</p>
                </div>
              </li>
            ))}
          </ol>
          <div className="mt-10 flex flex-wrap gap-3">
            <Button to={`/bookings/${b.id}`} variant="brand" icon={CalendarCheck}>
              View booking
            </Button>
            <Button to="/bookings" variant="secondary">
              All bookings
            </Button>
          </div>
        </div>
        <aside className="rounded-lg border border-ink-200 bg-white p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-[16px] font-bold">Payment</h2>
            <span className="flex items-center gap-1 text-[13px] font-semibold text-emerald-700">
              <Check className="h-4 w-4" /> Paid
            </span>
          </div>
          <dl className="mt-4 space-y-2 text-[14px]">
            <div className="flex justify-between">
              <dt className="text-ink-500">Reference</dt>
              <dd className="font-semibold">{b.ref}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-ink-500">Paid with</dt>
              <dd className="font-semibold">{b.paymentMethod}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-ink-500">Date</dt>
              <dd className="font-semibold">{b.paidAt && fmtDate(b.paidAt)}</dd>
            </div>
          </dl>
          <div className="mt-4 border-t border-ink-200 pt-4">
            <PriceSummary p={b.pricing} compact />
          </div>
          <Link to="/payments" className={cn('mt-5 flex items-center justify-center gap-1.5 text-[14px] font-semibold text-brand-600 hover:text-brand-800')}>
            <Receipt className="h-4 w-4" /> All receipts
          </Link>
        </aside>
      </div>
    </div>
  );
}

