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
      <div className="container-x grid gap-10 pt-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-12">
        <div>
          <Skeleton className="h-4 w-48" />
          <Skeleton className="mt-4 h-10 w-80" />
          <Skeleton className="mt-6 aspect-[2/1] w-full" />
        </div>
        <Skeleton className="hidden h-[600px] lg:block" />
      </div>
    );
  if (w === null)
    return (
      <div className="container-x py-16">
        <EmptyState icon={MapPin} title="This warehouse isn’t listed any more" body="The owner may have paused the listing. Search for other warehouses in the same city." action={<Button to="/search">Search warehouses</Button>} />
      </div>
    );
  return <Detail key={w.id} w={w} />;
}

/* ---------------- Booking state, shared by the zones table, services list and booking panel ---------------- */

function useBooking(w: Warehouse) {
  const [params] = useSearchParams();
  const preferType = params.get('type');
  const [zoneId, setZoneId] = useState(() => w.zones.find((z) => z.type === preferType)?.id ?? w.zones[0].id);
  const zone = w.zones.find((z) => z.id === zoneId)!;
  const [capacity, setCapacity] = useState(() => Math.max(1, Number(params.get('capacity')) || (zone.unit === 'sqm' ? 100 : 20)));
  const [start, setStart] = useState(() => (params.get('start') && params.get('start')! >= today() ? params.get('start')! : today()));
  const [end, setEnd] = useState(() => params.get('end') ?? addMonths(start, 3));
  const [services, setServices] = useState<string[]>([]);
  const [avail, setAvail] = useState<AvailabilityResult | null>(null);
  const [checking, setChecking] = useState(false);

  const minEnd = minEndDate(start, w.minDays);
  const tooShort = end < minEnd;
  const price = useMemo(() => calcPrice(w, zoneId, capacity, start, end, services), [w, zoneId, capacity, start, end, services]);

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

  const selectZone = (id: string) => {
    const next = w.zones.find((z) => z.id === id)!;
    if (next.unit !== zone.unit) setCapacity(next.unit === 'sqm' ? 100 : 20);
    setZoneId(id);
  };
  const toggleService = (id: string) => setServices((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const changeStart = (v: string) => {
    setStart(v);
    if (end < minEndDate(v, w.minDays)) setEnd(minEndDate(v, w.minDays));
  };

  return {
    zone, zoneId, selectZone, capacity, setCapacity, start, changeStart, end, setEnd, services, toggleService,
    minEnd, tooShort, price, avail, checking, ok: !checking && !!avail?.ok && !tooShort && capacity > 0,
  };
}
type Booking = ReturnType<typeof useBooking>;

/* ---------------- Page ---------------- */

const SECTIONS = [
  { id: 'overview', label: 'Overview' },
  { id: 'zones', label: 'Storage zones' },
  { id: 'services', label: 'Services' },
  { id: 'terms', label: 'Terms and licences' },
  { id: 'location', label: 'Location' },
];

function Detail({ w }: { w: Warehouse }) {
  const b = useBooking(w);
  const [viewer, setViewer] = useState<number | null>(null);
  const share = () => {
    navigator.clipboard?.writeText(window.location.href);
    toast('Link copied', 'Share it with your team.', 'info');
  };
  const toPanel = () => document.getElementById('book')?.scrollIntoView({ behavior: 'smooth' });

  return (
    <div className="pb-40 lg:pb-24">
      <div className="container-x grid gap-10 pt-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-12">
        <div className="min-w-0">
          <nav className="flex items-center gap-1.5 text-[13px] text-ink-500" aria-label="Breadcrumb">
            <Link to="/search" className="hover:text-ink-900">
              Warehouses
            </Link>
            <span>/</span>
            <Link to={`/search?city=${w.city}`} className="hover:text-ink-900">
              {w.city}
            </Link>
            <span>/</span>
            <span className="truncate text-ink-900">{w.name}</span>
          </nav>

          <header className="mt-3 flex items-start justify-between gap-4">
            <div className="min-w-0">
              <h1 className="semi-wide text-[30px] font-extrabold leading-[1.1] sm:text-[38px]">{w.name}</h1>
              <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-[14px] text-ink-500">
                <span className="flex items-center gap-1.5">
                  <Star className="h-4 w-4 fill-ink-900 text-ink-900" />
                  <b className="text-ink-900">{w.rating}</b> from {w.reviews} reviews
                </span>
                <span className="flex items-center gap-1.5">
                  <MapPin className="h-4 w-4" />
                  {w.district}, {w.city}
                </span>
                {w.verified && (
                  <span className="flex items-center gap-1.5 font-medium text-brand-700">
                    <BadgeCheck className="h-4 w-4" /> Verified by Salogi
                  </span>
                )}
              </div>
            </div>
            <Button variant="secondary" size="sm" icon={Share2} onClick={share} className="shrink-0">
              Share
            </Button>
          </header>

          <Gallery w={w} onOpen={setViewer} />
          <SpecStrip w={w} />
          <SectionNav />

          <div className="mt-10 space-y-16">
            <Overview w={w} />
            <Zones w={w} b={b} />
            <Services w={w} b={b} />
            <Terms w={w} />
            <Location w={w} />
          </div>
        </div>

        <aside id="book" className="scroll-mt-24">
          <StickyPanel offset={84}>
            <BookingPanel w={w} b={b} />
          </StickyPanel>
        </aside>
      </div>

      {/* phones and tablets: the booking panel sits below the details, so keep a way to reach it */}
      <div className="fixed inset-x-0 bottom-[60px] z-30 border-t border-ink-200 bg-white/95 backdrop-blur md:bottom-0 lg:hidden">
        <div className="container-x flex items-center justify-between gap-4 py-3">
          <div className="min-w-0">
            <p className="truncate text-[12px] text-ink-500">{b.zone.name}</p>
            <p className="text-[13px] text-ink-500">
              <span className="text-[18px] font-extrabold text-ink-900 tabular-nums">SAR {b.zone.pricePerUnit}</span> {perUnit(b.zone.unit)}
            </p>
          </div>
          <button onClick={toPanel} className="flex h-11 shrink-0 items-center rounded-md bg-accent-500 px-5 text-[15px] font-semibold text-white hover:bg-accent-600">
            Choose space
          </button>
        </div>
      </div>

      <AnimatePresence>{viewer !== null && <Viewer w={w} index={viewer} setIndex={setViewer} />}</AnimatePresence>
    </div>
  );
}

/* ---------------- Gallery: one main photo and a thumbnail row ---------------- */

function Gallery({ w, onOpen }: { w: Warehouse; onOpen: (i: number) => void }) {
  const [active, setActive] = useState(0);
  return (
    <div className="mt-6">
      <button onClick={() => onOpen(active)} className="group relative block aspect-[16/10] w-full overflow-hidden rounded-lg bg-ink-100 sm:aspect-[2/1]" aria-label="Open photos">
        <Img src={w.images[active]} alt={`${w.name}, photo ${active + 1}`} className="h-full w-full transition-transform duration-700 group-hover:scale-[1.02]" />
        <span className="absolute bottom-3 left-3 flex items-center gap-1.5 rounded bg-white px-2.5 py-1.5 text-[13px] font-semibold text-ink-900">
          <Images className="h-4 w-4" /> View {w.images.length} photos
        </span>
      </button>
      {w.images.length > 1 && (
        <div className="mt-2 grid grid-cols-4 gap-2 sm:grid-cols-6">
          {w.images.map((src, i) => (
            <button
              key={src + i}
              onClick={() => setActive(i)}
              aria-label={`Show photo ${i + 1}`}
              aria-current={i === active}
              className={cn('aspect-[3/2] overflow-hidden rounded-md bg-ink-100 transition', i === active ? 'ring-2 ring-brand-600 ring-offset-2 ring-offset-ink-50' : 'opacity-70 hover:opacity-100')}
            >
              <Img src={src} alt="" className="h-full w-full" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Viewer({ w, index, setIndex }: { w: Warehouse; index: number; setIndex: (i: number | null) => void }) {
  const n = w.images.length;
  const go = (d: number) => setIndex((index + d + n) % n);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIndex(null);
      if (e.key === 'ArrowRight') setIndex((index + 1) % n);
      if (e.key === 'ArrowLeft') setIndex((index - 1 + n) % n);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [index, n, setIndex]);

  const btn = 'absolute grid h-11 w-11 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20';
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[70] flex items-center justify-center bg-brand-950/95 p-4" role="dialog" aria-modal="true" aria-label={`${w.name} photos`}>
      <button onClick={() => setIndex(null)} className={cn(btn, 'right-5 top-5')} aria-label="Close photos">
        <X className="h-5 w-5" />
      </button>
      <button onClick={() => go(-1)} className={cn(btn, 'left-4')} aria-label="Previous photo">
        <ChevronLeft className="h-5 w-5" />
      </button>
      <motion.div key={index} initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} className="w-full max-w-5xl">
        <Img src={w.images[index]} alt={w.name} className="aspect-[16/10] w-full rounded-lg" />
        <p className="mt-3 text-center text-[14px] text-white/60">
          {index + 1} of {n}
        </p>
      </motion.div>
      <button onClick={() => go(1)} className={cn(btn, 'right-4')} aria-label="Next photo">
        <ChevronRight className="h-5 w-5" />
      </button>
    </motion.div>
  );
}

/* ---------------- Spec strip: the facts a logistics manager checks first ---------------- */

function SpecStrip({ w }: { w: Warehouse }) {
  const specs = [
    { v: `${num(w.totalArea)} m²`, l: 'Total area' },
    { v: `${w.clearHeight} m`, l: 'Clear height' },
    { v: String(w.loadingDocks), l: 'Loading docks' },
    { v: minRentalLabel(w.minDays), l: 'Shortest rental' },
    { v: w.owner.responseTime.replace(/^within /, ''), l: 'Owner replies within' },
  ];
  return (
    <dl className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-ink-200 bg-ink-200 sm:grid-cols-5">
      {specs.map((s, i) => (
        <div key={s.l} className={cn('bg-white px-4 py-3.5', i === specs.length - 1 && 'col-span-2 sm:col-span-1')}>
          <dt className="text-[12px] text-ink-500">{s.l}</dt>
          <dd className="semi-wide mt-0.5 text-[18px] font-extrabold tabular-nums">{s.v}</dd>
        </div>
      ))}
    </dl>
  );
}

/* ---------------- Section links that stay below the navbar ---------------- */

function SectionNav() {
  const [current, setCurrent] = useState(SECTIONS[0].id);
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        const hit = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (hit) setCurrent(hit.target.id);
      },
      { rootMargin: '-130px 0px -55% 0px' },
    );
    SECTIONS.forEach((s) => {
      const el = document.getElementById(s.id);
      if (el) io.observe(el);
    });
    return () => io.disconnect();
  }, []);

  return (
    <nav className="sticky top-[72px] z-20 mt-8 border-b border-ink-200 bg-ink-50/95 backdrop-blur" aria-label="Sections">
      <ul className="no-scrollbar -mb-px flex gap-6 overflow-x-auto">
        {SECTIONS.map((s) => (
          <li key={s.id} className="shrink-0">
            <a
              href={`#${s.id}`}
              onClick={(e) => {
                e.preventDefault();
                document.getElementById(s.id)?.scrollIntoView({ behavior: 'smooth' });
              }}
              aria-current={current === s.id ? 'true' : undefined}
              className={cn('block border-b-2 py-3.5 text-[14px] font-semibold transition-colors', current === s.id ? 'border-brand-600 text-ink-900' : 'border-transparent text-ink-500 hover:text-ink-900')}
            >
              {s.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

const sectionCls = 'scroll-mt-[136px]';
const H2 = ({ children }: { children: React.ReactNode }) => <h2 className="text-[22px] font-bold">{children}</h2>;

/* ---------------- Overview ---------------- */

function Overview({ w }: { w: Warehouse }) {
  return (
    <section id="overview" className={sectionCls}>
      <H2>About this warehouse</H2>
      <p className="mt-3 max-w-[68ch] text-[16px] leading-relaxed text-ink-700">{w.description}</p>
      <h3 className="mt-8 text-[15px] font-semibold">Facilities on site</h3>
      <ul className="mt-3 grid grid-cols-2 gap-x-6 gap-y-2.5 md:grid-cols-3">
        {w.facilities.map((f) => (
          <li key={f} className="flex items-center gap-2.5 text-[15px]">
            <Check className="h-4 w-4 shrink-0 text-brand-600" /> {f}
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ---------------- Zones: picking a row selects it in the booking panel ---------------- */

function Zones({ w, b }: { w: Warehouse; b: Booking }) {
  return (
    <section id="zones" className={sectionCls}>
      <H2>Storage zones</H2>
      <p className="mt-1 text-[15px] text-ink-500">Each zone is priced and booked separately. Pick one to price it.</p>
      <div className="mt-4 overflow-hidden rounded-lg border border-ink-200 bg-white">
        <div className="hidden gap-4 border-b border-ink-200 bg-ink-50 px-5 py-2.5 text-[13px] text-ink-500 md:grid md:grid-cols-[28px_minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1.2fr)_minmax(96px,auto)] lg:hidden xl:grid xl:grid-cols-[28px_minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1.2fr)_minmax(96px,auto)]">
          <span />
          <span>Zone</span>
          <span>Temperature</span>
          <span>Free now</span>
          <span className="text-right">Price</span>
        </div>
        {/* stacked rows on phones and beside the booking panel on small laptops (1024 to 1279 px); full columns otherwise */}
        <ul className="divide-y divide-ink-200">
          {w.zones.map((z) => {
            const T = STORAGE_TYPES[z.type];
            const pct = Math.round((z.available / z.total) * 100);
            const on = z.id === b.zoneId;
            return (
              <li key={z.id}>
                <button
                  onClick={() => b.selectZone(z.id)}
                  aria-pressed={on}
                  className={cn(
                    'grid w-full grid-cols-[28px_1fr_auto] items-center gap-x-4 gap-y-2 px-5 py-4 text-left transition-colors md:grid-cols-[28px_minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1.2fr)_minmax(96px,auto)] lg:grid-cols-[28px_1fr_auto] xl:grid-cols-[28px_minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1.2fr)_minmax(96px,auto)]',
                    on ? 'bg-brand-50' : 'hover:bg-ink-50',
                  )}
                >
                  <span className={cn('grid h-5 w-5 place-items-center rounded-full border-2', on ? 'border-brand-600' : 'border-ink-300')}>{on && <span className="h-2.5 w-2.5 rounded-full bg-brand-600" />}</span>
                  <span className="min-w-0">
                    <span className="block font-semibold">{z.name}</span>
                    <span className="flex items-center gap-1 text-[13px] text-ink-500">
                      <T.icon className="h-3.5 w-3.5" /> {T.label}
                    </span>
                  </span>
                  <span className="col-start-2 text-[14px] tabular-nums text-ink-700 md:col-start-auto lg:col-start-2 xl:col-start-auto">{z.temperature ?? T.temp}</span>
                  <span className="col-start-2 md:col-start-auto lg:col-start-2 xl:col-start-auto">
                    <span className="block text-[14px] font-semibold tabular-nums">
                      {num(z.available)} <span className="font-normal text-ink-500">of {num(z.total)} {unitLabel(z.unit)}</span>
                    </span>
                    <span className="mt-1.5 block h-1 w-28 overflow-hidden rounded-full bg-ink-100">
                      <span className="block h-full bg-brand-600" style={{ width: `${pct}%` }} />
                    </span>
                  </span>
                  <span className="col-start-3 row-start-1 text-right md:col-start-auto md:row-start-auto lg:col-start-3 lg:row-start-1 xl:col-start-auto xl:row-start-auto">
                    <span className="block font-bold tabular-nums">SAR {z.pricePerUnit}</span>
                    <span className="block text-[12px] text-ink-500">{perUnit(z.unit)}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

/* ---------------- Services: ticking one adds it to the price ---------------- */

function Services({ w, b }: { w: Warehouse; b: Booking }) {
  return (
    <section id="services" className={sectionCls}>
      <H2>Optional services</H2>
      <p className="mt-1 text-[15px] text-ink-500">Tick the ones you need and they’re added to your price. You can change them before you send the request.</p>
      <ul className="mt-4 divide-y divide-ink-200 overflow-hidden rounded-lg border border-ink-200 bg-white">
        {w.services.map((s) => {
          const on = b.services.includes(s.id);
          return (
            <li key={s.id}>
              <button onClick={() => b.toggleService(s.id)} aria-pressed={on} className={cn('flex w-full items-start gap-4 px-5 py-4 text-left transition-colors', on ? 'bg-brand-50' : 'hover:bg-ink-50')}>
                <span className={cn('mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-md border-2 transition', on ? 'border-brand-600 bg-brand-600' : 'border-ink-300')}>{on && <Check className="h-3 w-3 text-white" />}</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{s.name}</span>
                  <span className="block text-[14px] text-ink-500">{s.description}</span>
                </span>
                <span className="shrink-0 text-right text-[15px] font-semibold tabular-nums">
                  SAR {s.price}
                  <span className="block text-[12px] font-normal text-ink-500">{s.billing === 'monthly' ? 'a month' : 'one time'}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/* ---------------- Terms, licences and the owner: everything that builds trust, in one place ---------------- */

function Terms({ w }: { w: Warehouse }) {
  const initials = w.owner.company
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('');
  return (
    <section id="terms" className={sectionCls}>
      <H2>Before you book</H2>
      <div className="mt-4 overflow-hidden rounded-lg border border-ink-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-ink-200 px-6 py-5">
          <div className="flex items-center gap-4">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-brand-600 text-[15px] font-bold text-white">{initials}</span>
            <div>
              <p className="font-semibold">Managed by {w.owner.company}</p>
              <p className="text-[14px] text-ink-500">On Salogi since {w.owner.since}</p>
            </div>
          </div>
          <p className="flex items-center gap-2 text-[14px] text-ink-700">
            <Clock className="h-4 w-4 text-ink-400" /> Usually replies {w.owner.responseTime}
          </p>
        </div>
        <div className="grid gap-px bg-ink-200 md:grid-cols-2">
          <div className="bg-white px-6 py-5">
            <h3 className="text-[15px] font-semibold">Licences on file</h3>
            <ul className="mt-3 space-y-2.5 text-[15px]">
              {w.licences.map((l) => (
                <li key={l} className="flex items-center gap-2.5">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
                  {l}
                </li>
              ))}
            </ul>
            <p className="mt-4 text-[13px] text-ink-500">Salogi checked these when the warehouse was listed. Copies come with your agreement.</p>
          </div>
          <div className="bg-white px-6 py-5">
            <h3 className="text-[15px] font-semibold">Rental conditions</h3>
            <ul className="mt-3 space-y-2.5 text-[15px] text-ink-700">
              {w.conditions.map((c) => (
                <li key={c} className="flex gap-2.5">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-ink-400" />
                  {c}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------------- Location ---------------- */

function Location({ w }: { w: Warehouse }) {
  return (
    <section id="location" className={sectionCls}>
      <H2>Location</H2>
      <p className="mt-1 text-[15px] text-ink-500">{w.address}</p>
      <div className="relative mt-4 h-64 overflow-hidden rounded-lg border border-ink-200 bg-[#E4E8EE]">
        <svg className="absolute inset-0 h-full w-full" preserveAspectRatio="none" viewBox="0 0 400 200" aria-hidden="true">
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
  );
}

/* ---------------- Booking panel ---------------- */

function BookingPanel({ w, b }: { w: Warehouse; b: Booking }) {
  const navigate = useNavigate();
  const user = useApp((s) => s.user);
  const { zone, price } = b;
  const servicesTotal = price.services.reduce((a, s) => a + s.amount, 0);

  const request = () => {
    const q = new URLSearchParams({ zone: b.zoneId, qty: String(b.capacity), start: b.start, end: b.end });
    if (b.services.length) q.set('services', b.services.join(','));
    const target = `/book/${w.id}?${q}`;
    if (!user) {
      toast('Log in to send your request', 'We’ll bring you straight back.', 'info');
      navigate(`/login?next=${encodeURIComponent(target)}`);
    } else navigate(target);
  };

  const statusText = b.checking
    ? 'Checking free space for your dates'
    : b.tooShort
      ? `The shortest rental here is ${minRentalLabel(w.minDays)}. Choose an end date on or after ${fmtDate(b.minEnd)}.`
      : b.avail?.ok
        ? `${num(b.capacity)} ${unitLabel(zone.unit, b.capacity)} free for your dates`
        : b.avail?.message;
  const bad = !b.checking && (b.tooShort || !b.avail?.ok);
  const step = zone.unit === 'sqm' ? 10 : 1;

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
              const on = z.id === b.zoneId;
              return (
                <button
                  key={z.id}
                  type="button"
                  aria-pressed={on}
                  title={`${z.name}, ${STORAGE_TYPES[z.type].label}`}
                  onClick={() => b.selectZone(z.id)}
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
            <button onClick={() => b.setCapacity((c) => Math.max(1, c - step))} className="grid h-10 w-11 place-items-center text-ink-500 hover:text-ink-900" aria-label="Less">
              <Minus className="h-4 w-4" />
            </button>
            <input value={b.capacity} onChange={(e) => b.setCapacity(Math.max(0, Number(e.target.value.replace(/\D/g, '')) || 0))} inputMode="numeric" className="h-10 flex-1 border-x border-ink-200 text-center text-[16px] font-semibold tabular-nums outline-none" aria-label="Capacity" />
            <button onClick={() => b.setCapacity((c) => c + step)} className="grid h-10 w-11 place-items-center text-ink-500 hover:text-ink-900" aria-label="More">
              <Plus className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label>
            <span className="label">Start</span>
            <input type="date" className="input py-2" min={today()} value={b.start} onChange={(e) => b.changeStart(e.target.value)} />
          </label>
          <label>
            <span className="label">End</span>
            <input type="date" className="input py-2" min={b.minEnd} value={b.end} onChange={(e) => b.setEnd(e.target.value)} />
          </label>
        </div>

        <p className={cn('flex items-start gap-2 text-[13px] font-medium', b.checking ? 'text-ink-500' : bad ? 'text-rose-700' : 'text-emerald-700')} aria-live="polite">
          {b.checking ? <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin" /> : bad ? <X className="mt-0.5 h-4 w-4 shrink-0" /> : <Check className="mt-0.5 h-4 w-4 shrink-0" />}
          {statusText}
        </p>

        <div className="border-t border-ink-200 pt-[clamp(10px,1.9vh,16px)]">
          <div className="flex items-end justify-between gap-4">
            <span className="text-[13px] font-semibold">Total due in advance</span>
            <span className="font-display text-2xl font-bold tabular-nums text-ink-900">{sar(price.total, { decimals: true })}</span>
          </div>
          <p className="mt-1 text-right text-[12px] leading-relaxed text-ink-500">
            Storage for {durationLabel(price.months, price.extraDays)} {sar(price.storage)}
            {servicesTotal > 0 && (
              <>
                {' '}+ {price.services.length} {price.services.length === 1 ? 'service' : 'services'} {sar(servicesTotal)}
              </>
            )}{' '}
            + VAT {sar(price.vat, { decimals: true })}
          </p>
        </div>

        <div>
          <Button full size="lg" disabled={!b.ok} onClick={request}>
            Request booking
          </Button>
          <p className="mt-2 text-center text-[12px] text-ink-500">You won’t pay anything until the owner approves and you sign.</p>
        </div>
      </div>
    </div>
  );
}
