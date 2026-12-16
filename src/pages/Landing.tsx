import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, BadgeCheck, Building2, ChevronDown, FileCheck2, Flame, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Reveal, RevealGroup, RevealItem } from '../components/Reveal';
import { Button, Img } from '../components/ui';
import { WarehouseCard } from '../components/WarehouseCard';
import { CITIES, STORAGE_TYPES } from '../data/catalog';
import { WAREHOUSES } from '../data/warehouses';
import { addMonths, cn, num, sar, today } from '../lib/format';
import type { StorageType } from '../types';

/* =========================================================================
   Hero: the search form drives a live pallet rack.
   The rack is the one bold element on the page: type a capacity and the
   free slots fill with your pallets.
   ========================================================================= */

const LEVELS = 4;
const PER_LEVEL = 12; // 3 bays x 4 pallet positions
const SLOTS = LEVELS * PER_LEVEL;
// deterministic "already rented" pattern
const OCCUPIED = new Set(Array.from({ length: SLOTS }, (_, i) => i).filter((i) => (i * 7 + Math.floor(i / 3)) % 5 < 2 || i % 11 === 3));
const FREE_ORDER = Array.from({ length: SLOTS }, (_, i) => i).filter((i) => !OCCUPIED.has(i));
const DEMO = WAREHOUSES[0];
const DEMO_ZONE = DEMO.zones[0];

function Rack({ capacity }: { capacity: number }) {
  const reduce = useReducedMotion();
  const fill = Math.min(capacity, FREE_ORDER.length);
  const mine = useMemo(() => new Set(FREE_ORDER.slice(0, fill)), [fill]);

  // level 0 is the floor, so render top level first
  const rows = Array.from({ length: LEVELS }, (_, r) => LEVELS - 1 - r);

  return (
    <div className="relative select-none">
      <div className="relative px-3">
        {rows.map((level) => (
          <div key={level} className="relative">
            <div className="grid grid-cols-3 gap-0">
              {[0, 1, 2].map((bay) => (
                <div key={bay} className="grid grid-cols-4 gap-[6px] border-x-[4px] border-white/80 px-[6px] pt-[12px]">
                  {[0, 1, 2, 3].map((pos) => {
                    const idx = level * PER_LEVEL + bay * 4 + pos;
                    const occupied = OCCUPIED.has(idx);
                    const isMine = mine.has(idx);
                    const order = FREE_ORDER.indexOf(idx);
                    return (
                      <div key={pos} className="relative flex aspect-square flex-col justify-end">
                        {/* empty slot outline */}
                        {!occupied && !isMine && <div className="absolute inset-x-0 bottom-[4px] top-[2px] rounded-[2px] border border-dashed border-white/25" />}
                        <AnimatePresence>
                          {(occupied || isMine) && (
                            <motion.div
                              key={isMine ? 'mine' : 'occ'}
                              initial={reduce ? false : { y: -26, opacity: 0 }}
                              animate={{ y: 0, opacity: 1 }}
                              exit={{ y: -14, opacity: 0, transition: { duration: 0.15 } }}
                              transition={{ type: 'spring', stiffness: 520, damping: 30, delay: reduce ? 0 : occupied ? 0.25 + idx * 0.012 : order * 0.018 }}
                              className={cn('relative mb-[4px] mt-[2px] flex-1 rounded-[2px]', isMine ? 'bg-white' : 'bg-brand-900/70')}
                            >
                              {/* carton seams */}
                              <span className={cn('absolute inset-x-0 top-1/2 h-px', isMine ? 'bg-accent-500/40' : 'bg-white/10')} />
                              <span className={cn('absolute inset-y-0 left-1/2 w-px', isMine ? 'bg-accent-500/40' : 'bg-white/10')} />
                            </motion.div>
                          )}
                        </AnimatePresence>
                        {/* pallet base */}
                        <div className={cn('h-[4px] rounded-[1px]', isMine ? 'bg-accent-400' : 'bg-white/30')} />
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
            {/* orange beam */}
            <div className="h-[8px] bg-accent-500" />
          </div>
        ))}
        {/* floor */}
        <div className="-mx-3 mt-0 h-[3px] bg-white/50" />
      </div>

      <div className="mt-5 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 px-3 text-[14px] text-white/75">
        <p>
          {DEMO.name}, {DEMO_ZONE.name}
        </p>
        <p className="flex items-center gap-4">
          <Legend className="bg-brand-900/70 ring-1 ring-white/20" label="Rented" />
          <Legend className="bg-white" label="Yours" />
        </p>
      </div>
    </div>
  );
}

const Legend = ({ className, label }: { className: string; label: string }) => (
  <span className="flex items-center gap-1.5">
    <span className={cn('h-3 w-3 rounded-[2px]', className)} />
    {label}
  </span>
);

function Hero() {
  const navigate = useNavigate();
  const [city, setCity] = useState('Riyadh');
  const [type, setType] = useState<StorageType | ''>('dry');
  const [capacity, setCapacity] = useState('24');
  const [start, setStart] = useState(today());
  const [end, setEnd] = useState(addMonths(today(), 3));
  const cap = Number(capacity) || 0;
  const monthly = cap * DEMO_ZONE.pricePerUnit;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const p = new URLSearchParams();
    if (city) p.set('city', city);
    if (type) p.set('type', type);
    if (cap) p.set('capacity', String(cap));
    p.set('start', start);
    p.set('end', end);
    navigate(`/search?${p}`);
  };

  const field = 'group relative flex flex-col justify-center border-ink-200 px-4 py-3 focus-within:bg-ink-50';
  const lbl = 'text-[12px] font-medium text-ink-500';
  const ctl = 'mt-0.5 w-full bg-transparent text-[15px] font-semibold text-ink-900 outline-none';

  return (
    <section className="relative overflow-hidden bg-brand-600 text-white">
      {/* Desktop: type and spacing scale with viewport height, so the whole hero fits on short laptop screens and keeps the same layout on large monitors. */}
      <div className="container-x relative grid gap-14 pb-16 pt-28 lg:grid-cols-[1fr_1.05fr] lg:gap-16 lg:pb-[clamp(32px,6vh,72px)] lg:pt-[calc(72px+clamp(24px,5vh,64px))]">
        <div className="flex flex-col">
          <h1 className="wide max-w-[13ch] text-[44px] font-black leading-[0.98] tracking-[-0.025em] sm:text-[64px] lg:text-[length:clamp(44px,min(7.4vh,5vw),64px)]">Rent warehouse space by the pallet.</h1>
          <p className="mt-6 max-w-[46ch] text-[18px] leading-relaxed text-white/80 lg:mt-[clamp(16px,2.6vh,28px)] lg:text-[length:clamp(16px,2.2vh,18px)]">
            Verified warehouses in Riyadh, Jeddah, Dammam and Khobar. Check free space for your dates, sign the agreement online and pay once.
          </p>

          <form onSubmit={submit} className="mt-10 overflow-hidden lg:mt-[clamp(20px,4vh,40px)] rounded-lg bg-white text-ink-900 shadow-float">
            <div className="grid grid-cols-2 divide-ink-200 sm:grid-cols-4 sm:divide-x">
              <label className={cn(field, 'border-b sm:border-b-0')}>
                <span className={lbl}>City</span>
                <select value={city} onChange={(e) => setCity(e.target.value)} className={ctl}>
                  <option value="">Any city</option>
                  {CITIES.map((c) => (
                    <option key={c.name}>{c.name}</option>
                  ))}
                </select>
              </label>
              <label className={cn(field, 'border-b border-l sm:border-b-0 sm:border-l-0')}>
                <span className={lbl}>Storage</span>
                <select value={type} onChange={(e) => setType(e.target.value as StorageType)} className={ctl}>
                  <option value="">Any type</option>
                  {(Object.keys(STORAGE_TYPES) as StorageType[]).map((k) => (
                    <option key={k} value={k}>
                      {STORAGE_TYPES[k].label}
                    </option>
                  ))}
                </select>
              </label>
              <label className={cn(field, 'border-b sm:border-b-0')}>
                <span className={lbl}>Pallets</span>
                <input value={capacity} onChange={(e) => setCapacity(e.target.value.replace(/\D/g, '').slice(0, 4))} inputMode="numeric" placeholder="How many?" className={ctl} />
              </label>
              <label className={cn(field, 'border-b border-l sm:border-b-0 sm:border-l-0')}>
                <span className={lbl}>From</span>
                <input type="date" min={today()} value={start} onChange={(e) => setStart(e.target.value)} className={ctl} />
              </label>
            </div>
            <div className="flex flex-col gap-3 border-t border-ink-200 p-3 sm:flex-row sm:items-center">
              <label className="flex flex-1 items-center gap-3 px-1 text-[14px] text-ink-500">
                Until
                <input type="date" min={start} value={end} onChange={(e) => setEnd(e.target.value)} className="rounded-md border border-ink-200 px-2.5 py-1.5 font-semibold text-ink-900 outline-none focus:border-brand-600" />
              </label>
              <button type="submit" className="flex h-12 items-center justify-center gap-2 rounded-md bg-accent-500 px-7 text-[15px] font-semibold text-white transition-colors hover:bg-accent-600">
                <Search className="h-[18px] w-[18px]" />
                Find space
              </button>
            </div>
          </form>
        </div>

        <div className="flex flex-col justify-end">
          <div className="mb-6 flex items-end justify-between gap-6 px-3">
            <div>
              <p className="text-[14px] text-white/70">Your request</p>
              <p className="wide mt-1 text-[32px] font-extrabold leading-none tabular-nums">
                {num(cap)} <span className="text-[18px] font-semibold text-white/70">pallets</span>
              </p>
            </div>
            <div className="text-right">
              <p className="text-[14px] text-white/70">From</p>
              <p className="mt-1 text-[20px] font-bold tabular-nums">
                {sar(monthly)}
                <span className="text-[14px] font-medium text-white/70"> a month</span>
              </p>
            </div>
          </div>
          <Rack capacity={cap} />
          {cap > FREE_ORDER.length && <p className="mt-3 px-3 text-[14px] text-white/75">This rack holds {FREE_ORDER.length} more. Search to see warehouses with {num(cap)} free pallets.</p>}
        </div>
      </div>
      <div className="tape h-2" />
    </section>
  );
}

/* ---------------- Verification line ---------------- */

function Verification() {
  const items = [
    { icon: Building2, t: 'Commercial registration' },
    { icon: Flame, t: 'Civil Defence certificate' },
    { icon: FileCheck2, t: 'Municipality and SFDA licences' },
    { icon: BadgeCheck, t: 'Owner-signed agreement template' },
  ];
  return (
    <section className="border-b border-ink-200 bg-white">
      <div className="container-x flex flex-col gap-5 py-7 lg:flex-row lg:items-center lg:justify-between">
        <p className="max-w-[34ch] text-[15px] font-semibold">Every warehouse is checked by our team before it can take bookings.</p>
        <ul className="grid grid-cols-2 gap-x-8 gap-y-3 text-[14px] text-ink-500 sm:flex sm:flex-wrap">
          {items.map((i) => (
            <li key={i.t} className="flex items-center gap-2">
              <i.icon className="h-4 w-4 text-brand-600" />
              {i.t}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ---------------- Storage types as a temperature index ---------------- */

function StorageIndex() {
  const rows = (Object.keys(STORAGE_TYPES) as StorageType[]).map((k) => ({
    k,
    t: STORAGE_TYPES[k],
    n: WAREHOUSES.filter((w) => w.zones.some((z) => z.type === k)).length,
    from: Math.min(...WAREHOUSES.flatMap((w) => w.zones.filter((z) => z.type === k).map((z) => z.pricePerUnit))),
  }));
  return (
    <section id="types" className="section-y scroll-mt-24">
      <div className="container-x">
        <Reveal className="grid gap-6 lg:grid-cols-[1fr_1.4fr] lg:items-end">
          <h2 className="semi-wide max-w-[16ch] section-h font-extrabold leading-[1.05]">Pick the climate your goods need.</h2>
          <p className="max-w-[52ch] text-[17px] leading-relaxed text-ink-500 lg:justify-self-end">Each warehouse lists its storage zones separately, so you book the exact temperature range and pay only for that zone.</p>
        </Reveal>

        <RevealGroup className="section-gap overflow-hidden rounded-lg border border-ink-200 bg-white" stagger={0.05}>
          {rows.map(({ k, t, n, from }) => (
            <RevealItem key={k} className="border-b border-ink-200 last:border-0">
            <Link to={`/search?type=${k}`} className="group grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-1 px-5 py-5 transition-colors hover:bg-ink-50 sm:px-7 md:grid-cols-[200px_1fr_190px_140px_24px] lg:py-[clamp(12px,2.2vh,20px)]">
              <span className="flex items-center gap-3">
                <t.icon className="h-5 w-5 text-brand-600" />
                <span className="text-[17px] font-bold">{t.label}</span>
              </span>
              <span className="order-3 col-span-2 text-[15px] text-ink-500 md:order-none md:col-span-1">{t.description}</span>
              <span className="semi-wide hidden text-[15px] font-bold tabular-nums md:block">{t.temp}</span>
              <span className="text-right text-[14px] text-ink-500 md:text-left">
                {n} warehouses
                <span className="block font-semibold text-ink-900">from SAR {from}</span>
              </span>
              <ArrowRight className="hidden h-5 w-5 text-ink-300 transition-colors group-hover:text-accent-500 md:block" />
            </Link>
            </RevealItem>
          ))}
        </RevealGroup>
      </div>
    </section>
  );
}

/* ---------------- How it works (a real sequence, so it is numbered) ---------------- */

const STEPS = [
  { t: 'Search', d: 'Filter by city, storage type, capacity and price. Every listing shows its real rate and free space.' },
  { t: 'Request', d: 'Choose a zone, capacity and dates. We check the space is free for the whole period and price it, VAT included.' },
  { t: 'Owner approves', d: 'The warehouse owner checks your goods fit their licences and reserves the space, usually within hours.' },
  { t: 'Sign', d: 'Your agreement is filled in from the owner’s template. Read it and sign on screen.' },
  { t: 'Pay and move in', d: 'Pay the full rental with mada, card or Apple Pay. The space is yours from the start date.' },
];

function HowItWorks() {
  return (
    <section id="how" className="section-y scroll-mt-24 bg-ink-900 text-white">
      <div className="container-x">
        <Reveal className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <h2 className="semi-wide max-w-[18ch] section-h font-extrabold leading-[1.05]">From search to stored, all online.</h2>
          <p className="max-w-[44ch] text-[17px] leading-relaxed text-white/65">No site visits or email chains. Every document and receipt stays in your account.</p>
        </Reveal>
        <RevealGroup as="ol" className="section-gap grid gap-px overflow-hidden rounded-lg bg-white/10 sm:grid-cols-2 lg:grid-cols-5">
          {STEPS.map((s, i) => (
            <RevealItem as="li" key={s.t} className="relative bg-ink-900 p-6 lg:min-h-[clamp(190px,28vh,240px)]">
              <span className="wide block text-[40px] font-black leading-none text-accent-500 tabular-nums">{i + 1}</span>
              <h3 className="mt-6 text-[18px] font-bold lg:mt-[clamp(16px,3vh,24px)]">{s.t}</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-white/65">{s.d}</p>
            </RevealItem>
          ))}
        </RevealGroup>
      </div>
    </section>
  );
}

/* ---------------- Featured ---------------- */

function Featured() {
  const list = WAREHOUSES.filter((w) => w.featured);
  return (
    <section className="section-y">
      <div className="container-x">
        <Reveal className="flex items-end justify-between gap-4">
          <h2 className="semi-wide section-h font-extrabold leading-[1.05]">Highest rated this month</h2>
          <Link to="/search" className="hidden shrink-0 items-center gap-1.5 text-[15px] font-semibold text-brand-600 hover:text-brand-800 sm:flex">
            See all warehouses <ArrowRight className="h-4 w-4" />
          </Link>
        </Reveal>
        <RevealGroup className="section-gap grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {list.map((w) => (
            <RevealItem key={w.id} className="[&>a]:h-full">
              <WarehouseCard w={w} />
            </RevealItem>
          ))}
        </RevealGroup>
        <Button to="/search" variant="secondary" full className="mt-6 sm:hidden">
          See all warehouses
        </Button>
      </div>
    </section>
  );
}

/* ---------------- Pricing, explained with a worked example ---------------- */

function PricingExplained() {
  const z = DEMO_ZONE;
  const qty = 40;
  const months = 3;
  const storage = z.pricePerUnit * qty * months;
  const handling = 450 * months;
  const sub = storage + handling;
  const vat = sub * 0.15;
  const lines: [string, string, string][] = [
    ['', 'Rate per pallet a month', sar(z.pricePerUnit)],
    ['×', 'Pallets', String(qty)],
    ['×', 'Months', String(months)],
    ['+', `Handling, optional (SAR 450 a month)`, sar(handling)],
    ['+', 'VAT at 15%', sar(vat)],
  ];
  return (
    <section className="section-y border-y border-ink-200 bg-white">
      <div className="container-x grid gap-12 lg:grid-cols-[1fr_1.2fr] lg:gap-24">
        <Reveal>
          <h2 className="semi-wide max-w-[14ch] section-h font-extrabold leading-[1.05]">The price you see is the price you pay.</h2>
          <p className="mt-5 max-w-[44ch] text-[17px] leading-relaxed text-ink-500">Owners set a rate per pallet or square metre. You see the full total before you send a request, and there are no broker fees.</p>
        </Reveal>
        <Reveal delay={0.1}>
          <p className="text-[14px] text-ink-500">
            Example: {qty} pallets of dry storage at {DEMO.name} for {months} months
          </p>
          <dl className="mt-4 border-t border-ink-200">
            {lines.map(([op, l, v]) => (
              <div key={l} className="grid grid-cols-[24px_1fr_auto] items-baseline gap-2 border-b border-ink-200 py-3.5">
                <span className="text-[18px] text-ink-400">{op}</span>
                <dt className="text-[15px] text-ink-700">{l}</dt>
                <dd className="semi-wide text-[20px] font-bold tabular-nums">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-1 flex items-end justify-between gap-6 border-t-2 border-ink-900 pt-5">
            <p className="text-[15px] font-semibold">Total, paid once in advance</p>
            <p className="section-h wide font-black leading-none tabular-nums text-brand-600">{sar(sub + vat)}</p>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/* ---------------- Cities ---------------- */

function Cities() {
  return (
    <section className="section-y">
      <div className="container-x">
        <Reveal>
          <h2 className="semi-wide section-h font-extrabold leading-[1.05]">Four cities, close to ports and highways.</h2>
        </Reveal>
        <RevealGroup className="section-gap grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {CITIES.map((c) => {
            const list = WAREHOUSES.filter((w) => w.city === c.name);
            const free = list.reduce((a, w) => a + w.zones.reduce((b, z) => b + z.available, 0), 0);
            return (
              <RevealItem key={c.name} className="[&>a]:h-full">
              <Link to={`/search?city=${c.name}`} className="group block overflow-hidden rounded-lg border border-ink-200 bg-white">
                <div className="aspect-[4/3] overflow-hidden">
                  <Img src={c.image} alt={c.name} className="h-full w-full transition-transform duration-700 group-hover:scale-[1.04]" />
                </div>
                <div className="flex items-end justify-between p-5">
                  <div>
                    <p className="semi-wide text-[22px] font-extrabold">{c.name}</p>
                    <p className="text-[14px] text-ink-500">{c.region}</p>
                  </div>
                  <p className="text-right text-[14px] text-ink-500">
                    <span className="block font-semibold text-ink-900 tabular-nums">{num(free)} units free</span>
                    in {list.length} warehouses
                  </p>
                </div>
              </Link>
              </RevealItem>
            );
          })}
        </RevealGroup>
      </div>
    </section>
  );
}

/* ---------------- One customer voice ---------------- */

function Quote() {
  return (
    <section className="section-y bg-brand-600 text-white">
      <div className="container-x grid gap-10 lg:grid-cols-[1.6fr_1fr] lg:items-end">
        <Reveal as="div">
        <blockquote className="semi-wide text-[28px] font-bold leading-[1.25] sm:text-[36px] lg:text-[length:clamp(28px,4.4vh,36px)]">
          “Ramadan used to mean two weeks of phone calls to find overflow space. Now we add 60 pallets for two months and extend if sales run long.”
        </blockquote>
        </Reveal>
        <Reveal delay={0.1} className="flex items-center gap-4 lg:justify-self-end">
          <span className="grid h-12 w-12 place-items-center rounded-full bg-white text-[15px] font-bold text-brand-700">OH</span>
          <div>
            <p className="font-semibold">Omar Haddad</p>
            <p className="text-[14px] text-white/70">Founder, Oud &amp; Co., Riyadh</p>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/* ---------------- FAQ ---------------- */

export const FAQS = [
  { q: 'What is the minimum rental period?', a: 'Each owner sets their own minimum. Smaller urban warehouses rent from one week, most from one month, and frozen storage can ask for two. The minimum is shown on every listing.' },
  { q: 'How is the price calculated?', a: 'Rate per pallet or m², multiplied by capacity and months, plus any services you add, plus 15% VAT. You see the full breakdown before you send a request.' },
  { q: 'Why does the owner approve my booking?', a: 'Owners check that your goods match their licences and handling equipment. Approval usually takes a few hours, and the space is held for you once approved.' },
  { q: 'How do I pay?', a: 'After you sign the agreement, you pay the full rental in advance with mada, Visa, Mastercard, Apple Pay or STC Pay. The booking is confirmed straight away.' },
  { q: 'Can I extend my rental?', a: 'Yes. Open the booking, choose Extend, pick the extra months and pay the difference. Extensions depend on the space still being free.' },
  { q: 'Is the agreement legally binding?', a: 'Yes. It is generated from the owner’s signed template and signed by you on screen, with a timestamped record. You can download it at any time.' },
];

function FAQ() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <section className="section-y">
      <div className="container-x grid gap-12 lg:grid-cols-[1fr_1.6fr]">
        <Reveal>
          <h2 className="semi-wide section-h font-extrabold leading-[1.05]">Common questions</h2>
          <p className="mt-4 max-w-[36ch] text-[17px] text-ink-500">Something else? Our team answers within one business hour.</p>
          <Link to="/support" className="mt-6 inline-flex items-center gap-1.5 text-[15px] font-semibold text-brand-600 hover:text-brand-800">
            Contact support <ArrowRight className="h-4 w-4" />
          </Link>
        </Reveal>
        <Reveal delay={0.1} className="border-t border-ink-900">
          {FAQS.map((f, i) => (
            <div key={f.q} className="border-b border-ink-200">
              <button onClick={() => setOpen(open === i ? null : i)} aria-expanded={open === i} className="flex w-full items-center justify-between gap-4 py-5 text-left text-[17px] font-semibold">
                {f.q}
                <ChevronDown className={cn('h-5 w-5 shrink-0 text-ink-400 transition-transform', open === i && 'rotate-180 text-ink-900')} />
              </button>
              <AnimatePresence initial={false}>
                {open === i && (
                  <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} transition={{ duration: 0.2 }} className="overflow-hidden">
                    <p className="max-w-[64ch] pb-6 text-[16px] leading-relaxed text-ink-500">{f.a}</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ))}
        </Reveal>
      </div>
    </section>
  );
}

/* ---------------- Closing ---------------- */

function Closing() {
  return (
    <section className="section-b">
      <div className="container-x">
        <Reveal className="flex flex-col gap-8 rounded-lg bg-ink-900 px-7 py-12 text-white lg:py-[clamp(36px,6vh,48px)] sm:px-12 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="wide max-w-[20ch] text-[30px] font-black leading-[1.05] sm:text-[38px]">Need space next week? Start with one pallet.</h2>
            <p className="mt-3 text-[16px] text-white/65">Creating an account is free. You only pay when a booking is confirmed.</p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-3">
            <Button to="/search" size="lg">
              Find space
            </Button>
            <Button to="/register" size="lg" variant="outline-light">
              Create account
            </Button>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

export default function Landing() {
  return (
    <>
      <Hero />
      <Verification />
      <StorageIndex />
      <HowItWorks />
      <Featured />
      <PricingExplained />
      <Cities />
      <Quote />
      <FAQ />
      <Closing />
    </>
  );
}
