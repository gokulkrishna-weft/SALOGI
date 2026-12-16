import { AnimatePresence, motion } from 'framer-motion';
import { BadgeCheck, Check, ChevronLeft, ChevronRight, Clock, Images, Loader2, MapPin, Minus, Plus, Share2, ShieldCheck, Star, X, Zap } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Button, EmptyState, Img, Skeleton, StickyPanel } from '../components/ui';
import { STORAGE_TYPES } from '../data/catalog';
import { minRentalLabel } from '../data/warehouses';
import { addMonths, cn, fmtDate, minEndDate, num, perUnit, sar, today, unitLabel } from '../lib/format';
import { calcPrice, durationLabel } from '../lib/pricing';
import { checkAvailability, getWarehouse, type AvailabilityResult } from '../services/api';
import { toast, useApp } from '../store';
import type { Warehouse } from '../types';

export default function WarehouseDetail() {
  const { id = '' } = useParams();
  const [w, setW] = useState<Warehouse | null | undefined>(undefined);

  useEffect(() => {
    setW(undefined);
    getWarehouse(id).then((r) => setW(r ?? null));
  }, [id]);

  if (w === undefined)
    return (
      <div className="container-x py-10">
        <Skeleton className="h-8 w-80" />
        <Skeleton className="mt-6 aspect-[21/9] w-full" />
        <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_400px]">
          <Skeleton className="h-96" />
          <Skeleton className="h-96" />
        </div>
      </div>
    );
  if (w === null)
    return (
      <div className="container-x py-16">
        <EmptyState icon={MapPin} title="This warehouse isn’t listed any more" body="The owner may have paused the listing. Search for other warehouses in the same city." action={<Button to="/search">Search warehouses</Button>} />
      </div>
    );
  return <Detail w={w} />;
}

function Detail({ w }: { w: Warehouse }) {
  const [gallery, setGallery] = useState<number | null>(null);
  const share = () => {
    navigator.clipboard?.writeText(window.location.href);
    toast('Link copied', 'Share it with your team.', 'info');
  };

  return (
    <div className="pb-40 lg:pb-24">
      <div className="container-x">
        <nav className="flex items-center gap-1.5 pt-8 text-[13px] text-ink-500">
          <Link to="/search" className="hover:text-ink-900">
            Warehouses
          </Link>
          <span>/</span>
          <Link to={`/search?city=${w.city}`} className="hover:text-ink-900">
            {w.city}
          </Link>
          <span>/</span>
          <span className="text-ink-900">{w.name}</span>
        </nav>

        <div className="mt-4 flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <h1 className="semi-wide text-[32px] font-extrabold leading-tight sm:text-[42px]">{w.name}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-[15px] text-ink-500">
              <span className="flex items-center gap-1.5">
                <Star className="h-4 w-4 fill-ink-900 text-ink-900" />
                <b className="text-ink-900">{w.rating}</b> from {w.reviews} reviews
              </span>
              <span className="flex items-center gap-1.5">
                <MapPin className="h-4 w-4" />
                {w.district}, {w.city}
              </span>
              {w.verified && (
                <span className="flex items-center gap-1.5 text-brand-700">
                  <BadgeCheck className="h-4 w-4" /> Verified by Salogi
                </span>
              )}
            </div>
          </div>
          <Button variant="secondary" size="sm" icon={Share2} onClick={share} className="self-start md:self-auto">
            Share
          </Button>
        </div>

        {/* gallery */}
        <div className="mt-7 grid h-[300px] gap-2 overflow-hidden rounded-lg sm:h-[440px] sm:grid-cols-4 sm:grid-rows-2">
          {w.images.slice(0, 3).map((src, i) => (
            <button key={src + i} onClick={() => setGallery(i)} className={cn('relative overflow-hidden bg-ink-100', i === 0 ? 'sm:col-span-3 sm:row-span-2' : 'hidden sm:block')}>
              <Img src={src} alt={`${w.name} photo ${i + 1}`} className="h-full w-full transition-transform duration-700 hover:scale-[1.02]" />
              {i === 0 && (
                <span className="absolute bottom-4 left-4 flex items-center gap-1.5 rounded bg-white px-3 py-1.5 text-[13px] font-semibold text-ink-900 sm:hidden">
                  <Images className="h-4 w-4" /> {w.images.length} photos
                </span>
              )}
              {i === 2 && w.images.length > 3 && <span className="absolute inset-0 grid place-items-center bg-ink-900/55 text-[15px] font-semibold text-white">+{w.images.length - 3} photos</span>}
            </button>
          ))}
        </div>

        <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_400px] lg:gap-14">
          <div className="min-w-0 space-y-12">
            <Facts w={w} />
            <section>
              <h2 className="text-[22px] font-bold">About this warehouse</h2>
              <p className="mt-3 max-w-[68ch] text-[16px] leading-relaxed text-ink-700">{w.description}</p>
            </section>
            <Zones w={w} />
            <section>
              <h2 className="text-[22px] font-bold">Facilities</h2>
              <ul className="mt-4 grid gap-x-6 gap-y-3 sm:grid-cols-2">
                {w.facilities.map((f) => (
                  <li key={f} className="flex items-center gap-2.5 text-[15px]">
                    <Check className="h-4 w-4 text-brand-600" /> {f}
                  </li>
                ))}
              </ul>
            </section>
            <section>
              <h2 className="text-[22px] font-bold">Optional services</h2>
              <p className="mt-1 text-[15px] text-ink-500">Add these when you send your request.</p>
              <ul className="mt-4 divide-y divide-ink-200 rounded-lg border border-ink-200 bg-white">
                {w.services.map((s) => (
                  <li key={s.id} className="flex items-start justify-between gap-4 px-5 py-4">
                    <div>
                      <p className="font-semibold">{s.name}</p>
                      <p className="text-[14px] text-ink-500">{s.description}</p>
                    </div>
                    <p className="shrink-0 text-right text-[15px] font-semibold tabular-nums">
                      SAR {s.price}
                      <span className="block text-[12px] font-normal text-ink-500">{s.billing === 'monthly' ? 'a month' : 'one time'}</span>
                    </p>
                  </li>
                ))}
              </ul>
            </section>
            <section className="grid gap-10 md:grid-cols-2">
              <div>
                <h2 className="text-[22px] font-bold">Rental conditions</h2>
                <ul className="mt-4 space-y-3 text-[15px] text-ink-700">
                  {w.conditions.map((c) => (
                    <li key={c} className="flex gap-2.5">
                      <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-ink-400" />
                      {c}
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h2 className="text-[22px] font-bold">Licences on file</h2>
                <ul className="mt-4 space-y-3 text-[15px]">
                  {w.licences.map((l) => (
                    <li key={l} className="flex items-center gap-2.5">
                      <ShieldCheck className="h-4 w-4 text-emerald-600" />
                      {l}
                    </li>
                  ))}
                </ul>
                <p className="mt-4 text-[13px] text-ink-500">Checked by Salogi when the warehouse was listed. You’ll get the documents with your agreement.</p>
              </div>
            </section>
            <section className="rounded-lg border border-ink-200 bg-white p-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <span className="grid h-12 w-12 place-items-center rounded-full bg-brand-600 text-[15px] font-bold text-white">
                    {w.owner.company.split(' ').map((p) => p[0]).slice(0, 2).join('')}
                  </span>
                  <div>
                    <p className="font-semibold">Managed by {w.owner.company}</p>
                    <p className="text-[14px] text-ink-500">On Salogi since {w.owner.since}</p>
                  </div>
                </div>
                <p className="flex items-center gap-2 text-[14px] text-ink-700">
                  <Clock className="h-4 w-4 text-ink-400" /> Usually responds {w.owner.responseTime}
                </p>
              </div>
            </section>
            <section>
              <h2 className="text-[22px] font-bold">Location</h2>
              <p className="mt-1 text-[15px] text-ink-500">{w.address}</p>
              <div className="relative mt-4 h-64 overflow-hidden rounded-lg border border-ink-200 bg-[#E4E8EE]">
                <svg className="absolute inset-0 h-full w-full" preserveAspectRatio="none" viewBox="0 0 400 200">
                  <path d="M0 120 L400 90" stroke="#fff" strokeWidth="10" />
                  <path d="M120 0 L170 200" stroke="#fff" strokeWidth="7" />
                  <path d="M0 40 L400 60 M260 0 L300 200 M0 170 L400 150" stroke="#fff" strokeWidth="3" />
                  <rect x="190" y="70" width="40" height="26" fill="#D3D8E1" />
                  <rect x="60" y="130" width="50" height="30" fill="#D3D8E1" />
                  <rect x="310" y="100" width="44" height="34" fill="#D3D8E1" />
                </svg>
                <span className="absolute left-1/2 top-1/2 grid h-12 w-12 place-items-center rounded-full rounded-bl-none bg-brand-600 text-white shadow-lift [transform:translate(-50%,-100%)_rotate(-45deg)]">
                  <MapPin className="h-5 w-5 rotate-45" />
                </span>
                <span className="absolute bottom-3 right-3 rounded bg-white px-2.5 py-1 text-[12px] text-ink-500">Exact address shared after confirmation</span>
              </div>
            </section>
          </div>

          <aside id="book" className="scroll-mt-24">
            <StickyPanel offset={84}>
              <BookingPanel w={w} />
            </StickyPanel>
          </aside>
        </div>
      </div>

      {/* phones and tablets: the booking panel sits below the details, so keep a way to reach it */}
      <div className="fixed inset-x-0 bottom-[60px] z-30 border-t border-ink-200 bg-white/95 backdrop-blur md:bottom-0 lg:hidden">
        <div className="container-x flex items-center justify-between gap-4 py-3">
          <p className="text-[13px] text-ink-500">
            From <span className="text-[18px] font-extrabold text-ink-900 tabular-nums">SAR {Math.min(...w.zones.map((z) => z.pricePerUnit))}</span> a month
          </p>
          <a href="#book" onClick={(e) => { e.preventDefault(); document.getElementById('book')?.scrollIntoView({ behavior: 'smooth' }); }} className="flex h-11 items-center rounded-md bg-accent-500 px-5 text-[15px] font-semibold text-white hover:bg-accent-600">
            Choose space
          </a>
        </div>
      </div>

      <AnimatePresence>
        {gallery !== null && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[70] flex items-center justify-center bg-brand-950/95 p-4">
            <button onClick={() => setGallery(null)} className="absolute right-5 top-5 grid h-11 w-11 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20" aria-label="Close gallery">
              <X className="h-5 w-5" />
            </button>
            <button onClick={() => setGallery((g) => ((g ?? 0) - 1 + w.images.length) % w.images.length)} className="absolute left-4 grid h-11 w-11 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20" aria-label="Previous photo">
              <ChevronLeft className="h-5 w-5" />
            </button>
            <motion.div key={gallery} initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} className="w-full max-w-5xl">
              <Img src={w.images[gallery]} alt={w.name} className="aspect-[16/10] w-full rounded-lg" />
              <p className="mt-3 text-center text-[14px] text-white/60">
                {gallery + 1} of {w.images.length}
              </p>
            </motion.div>
            <button onClick={() => setGallery((g) => ((g ?? 0) + 1) % w.images.length)} className="absolute right-4 grid h-11 w-11 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20" aria-label="Next photo">
              <ChevronRight className="h-5 w-5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Facts({ w }: { w: Warehouse }) {
  const facts = [
    { v: `${num(w.totalArea)} m²`, l: 'Total area' },
    { v: `${w.clearHeight} m`, l: 'Clear height' },
    { v: String(w.loadingDocks), l: 'Loading docks' },
    { v: minRentalLabel(w.minDays), l: 'Minimum rental' },
  ];
  return (
    <div className="grid grid-cols-2 border-y border-ink-200 sm:grid-cols-4">
      {facts.map((f, i) => (
        <div key={f.l} className={cn('py-5', i > 0 && 'sm:border-l sm:border-ink-200 sm:pl-6', i % 2 === 1 && 'border-l border-ink-200 pl-6')}>
          <p className="semi-wide text-[22px] font-extrabold tabular-nums">{f.v}</p>
          <p className="text-[13px] text-ink-500">{f.l}</p>
        </div>
      ))}
    </div>
  );
}

function Zones({ w }: { w: Warehouse }) {
  return (
    <section>
      <h2 className="text-[22px] font-bold">Storage zones</h2>
      <p className="mt-1 text-[15px] text-ink-500">Each zone is priced and booked separately.</p>
      <div className="mt-4 overflow-x-auto rounded-lg border border-ink-200 bg-white">
        <table className="w-full min-w-[560px] text-left text-[14px]">
          <thead className="border-b border-ink-200 bg-ink-50 text-[13px] text-ink-500">
            <tr>
              <th className="px-5 py-3 font-medium">Zone</th>
              <th className="px-5 py-3 font-medium">Temperature</th>
              <th className="px-5 py-3 font-medium">Free now</th>
              <th className="px-5 py-3 text-right font-medium">Price</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ink-200">
            {w.zones.map((z) => {
              const T = STORAGE_TYPES[z.type];
              const pct = Math.round((z.available / z.total) * 100);
              return (
                <tr key={z.id}>
                  <td className="px-5 py-4">
                    <p className="font-semibold">{z.name}</p>
                    <p className="flex items-center gap-1 text-[13px] text-ink-500">
                      <T.icon className="h-3.5 w-3.5" /> {T.label}
                    </p>
                  </td>
                  <td className="px-5 py-4 tabular-nums text-ink-700">{z.temperature ?? T.temp}</td>
                  <td className="px-5 py-4">
                    <p className="font-semibold tabular-nums">
                      {num(z.available)} <span className="font-normal text-ink-500">of {num(z.total)} {unitLabel(z.unit)}</span>
                    </p>
                    <div className="mt-1.5 h-1 w-28 overflow-hidden rounded-full bg-ink-100">
                      <div className="h-full bg-brand-600" style={{ width: `${pct}%` }} />
                    </div>
                  </td>
                  <td className="px-5 py-4 text-right">
                    <p className="font-bold tabular-nums">SAR {z.pricePerUnit}</p>
                    <p className="text-[12px] text-ink-500">{perUnit(z.unit)}</p>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/* ---------------- Booking panel ---------------- */

function BookingPanel({ w }: { w: Warehouse }) {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const user = useApp((s) => s.user);

  const preferType = params.get('type');
  const [zoneId, setZoneId] = useState(() => w.zones.find((z) => z.type === preferType)?.id ?? w.zones[0].id);
  const zone = w.zones.find((z) => z.id === zoneId)!;
  const [capacity, setCapacity] = useState(() => Math.max(1, Number(params.get('capacity')) || (zone.unit === 'sqm' ? 100 : 20)));
  const [start, setStart] = useState(() => (params.get('start') && params.get('start')! >= today() ? params.get('start')! : today()));
  const [end, setEnd] = useState(() => params.get('end') ?? addMonths(start, 3));
  const [avail, setAvail] = useState<AvailabilityResult | null>(null);
  const [checking, setChecking] = useState(false);

  const minEnd = minEndDate(start, w.minDays);
  const tooShort = end < minEnd;
  const price = useMemo(() => calcPrice(w, zoneId, capacity, start, end), [w, zoneId, capacity, start, end]);

  useEffect(() => {
    let live = true;
    setChecking(true);
    const t = setTimeout(() => {
      checkAvailability(w, zoneId, capacity, start, end).then((r) => {
        if (!live) return;
        setAvail(r);
        setChecking(false);
      });
    }, 300);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [w, zoneId, capacity, start, end]);

  const ok = !checking && avail?.ok && !tooShort && capacity > 0;

  const request = () => {
    const q = new URLSearchParams({ zone: zoneId, qty: String(capacity), start, end });
    const target = `/book/${w.id}?${q}`;
    if (!user) {
      toast('Log in to send your request', 'We’ll bring you straight back.', 'info');
      navigate(`/login?next=${encodeURIComponent(target)}`);
    } else navigate(target);
  };

  const statusText = checking
    ? 'Checking free space for your dates'
    : tooShort
      ? `The shortest rental here is ${minRentalLabel(w.minDays)}. Choose an end date on or after ${fmtDate(minEnd)}.`
      : avail?.ok
        ? `${num(capacity)} ${unitLabel(zone.unit, capacity)} free for your dates`
        : avail?.message;
  const bad = !checking && (tooShort || !avail?.ok);

  // Compact on purpose: on desktop the whole panel, including "Request booking", fits a laptop screen
  // while it sticks beside the page, so there is never a scroll area inside it.
  return (
    <div className="rounded-lg border border-ink-200 bg-white shadow-lift">
      <div className="border-b border-ink-200 px-5 py-[clamp(12px,1.8vh,16px)]">
        <p className="text-[14px] text-ink-500">
          <span className="semi-wide text-[24px] font-extrabold text-ink-900 tabular-nums">SAR {zone.pricePerUnit}</span> {perUnit(zone.unit)}
        </p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[12px] text-ink-500">
          <span>Shortest rental: {minRentalLabel(w.minDays)}</span>
          {w.instantApproval && (
            <span className="flex items-center gap-1 font-medium text-ink-700">
              <Zap className="h-3 w-3 text-accent-500" /> Approves within 2 hours
            </span>
          )}
        </p>
      </div>

      <div className="space-y-[clamp(10px,1.9vh,16px)] px-5 py-[clamp(14px,2.4vh,20px)]">
        <fieldset>
          <legend className="label">Storage zone</legend>
          <div className="grid grid-cols-2 gap-2">
            {w.zones.map((z) => {
              const on = z.id === zoneId;
              return (
                <button
                  key={z.id}
                  type="button"
                  aria-pressed={on}
                  title={`${z.name}, ${STORAGE_TYPES[z.type].label}`}
                  onClick={() => {
                    setZoneId(z.id);
                    if (z.unit !== zone.unit) setCapacity(z.unit === 'sqm' ? 100 : 20);
                  }}
                  className={cn('rounded-md border px-3 py-2 text-left transition-colors', on ? 'border-brand-600 bg-brand-50 ring-1 ring-brand-600' : 'border-ink-200 hover:border-ink-400')}
                >
                  <span className="block truncate text-[13px] font-semibold">{z.name}</span>
                  <span className="mt-0.5 flex items-baseline justify-between gap-2 text-[12px]">
                    <span className="font-semibold tabular-nums text-ink-900">SAR {z.pricePerUnit}</span>
                    <span className="truncate text-ink-500">
                      {num(z.available)} {z.unit === 'sqm' ? 'm² free' : 'free'}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </fieldset>

        <div>
          <p className="label">How much space ({zone.unit === 'sqm' ? 'm²' : 'pallets'})</p>
          <div className="flex items-center rounded-md border border-ink-200">
            <button onClick={() => setCapacity((c) => Math.max(1, c - (zone.unit === 'sqm' ? 10 : 1)))} className="grid h-10 w-11 place-items-center text-ink-500 hover:text-ink-900" aria-label="Less">
              <Minus className="h-4 w-4" />
            </button>
            <input value={capacity} onChange={(e) => setCapacity(Math.max(0, Number(e.target.value.replace(/\D/g, '')) || 0))} inputMode="numeric" className="h-10 flex-1 border-x border-ink-200 text-center text-[16px] font-semibold tabular-nums outline-none" aria-label="Capacity" />
            <button onClick={() => setCapacity((c) => c + (zone.unit === 'sqm' ? 10 : 1))} className="grid h-10 w-11 place-items-center text-ink-500 hover:text-ink-900" aria-label="More">
              <Plus className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label>
            <span className="label">Start</span>
            <input
              type="date"
              className="input py-2"
              min={today()}
              value={start}
              onChange={(e) => {
                setStart(e.target.value);
                if (end < minEndDate(e.target.value, w.minDays)) setEnd(minEndDate(e.target.value, w.minDays));
              }}
            />
          </label>
          <label>
            <span className="label">End</span>
            <input type="date" className="input py-2" min={minEnd} value={end} onChange={(e) => setEnd(e.target.value)} />
          </label>
        </div>

        <p className={cn('flex items-start gap-2 text-[13px] font-medium', checking ? 'text-ink-500' : bad ? 'text-rose-700' : 'text-emerald-700')} aria-live="polite">
          {checking ? <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin" /> : bad ? <X className="mt-0.5 h-4 w-4 shrink-0" /> : <Check className="mt-0.5 h-4 w-4 shrink-0" />}
          {statusText}
        </p>

        <div className="border-t border-ink-200 pt-[clamp(10px,1.9vh,16px)]">
          <div className="flex items-end justify-between gap-4">
            <span className="text-[13px] font-semibold">Total due in advance</span>
            <span className="font-display text-2xl font-bold tabular-nums text-ink-900">{sar(price.total, { decimals: true })}</span>
          </div>
          <p className="mt-1 text-right text-[12px] text-ink-500">
            Storage for {durationLabel(price.months, price.extraDays)} {sar(price.storage)} + VAT {sar(price.vat, { decimals: true })}
          </p>
        </div>

        <div>
          <Button full size="lg" disabled={!ok} onClick={request}>
            Request booking
          </Button>
          <p className="mt-2 text-center text-[12px] text-ink-500">You won’t pay anything until the owner approves and you sign.</p>
        </div>
      </div>
    </div>
  );
}

