import { AnimatePresence, animate, motion, useInView, useMotionValue, useReducedMotion } from 'framer-motion';
import { ArrowRight, BadgeCheck, Building2, ChevronDown, FileCheck2, Flame, Search } from 'lucide-react';
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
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

// Your pallets take free slots in this order; rented slots come last because the crane can free them up.
const PREFERRED = [...FREE_ORDER, ...Array.from(OCCUPIED)];
type Ease = [number, number, number, number];
const CRANE_EASE: Ease = [0.65, 0, 0.35, 1];
const SOFT_EASE: Ease = [0.22, 1, 0.36, 1];

const pick = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)];
const col = (i: number) => i % PER_LEVEL;
const row = (i: number) => Math.floor(i / PER_LEVEL);
const without = (s: Set<number>, i: number) => {
  const n = new Set(s);
  n.delete(i);
  return n;
};

const Seams = ({ mine }: { mine: boolean }) => (
  <>
    <span className={cn('absolute inset-x-0 top-1/2 h-px', mine ? 'bg-accent-500/40' : 'bg-white/10')} />
    <span className={cn('absolute inset-y-0 left-1/2 w-px', mine ? 'bg-accent-500/40' : 'bg-white/10')} />
  </>
);

/** Crane assembly on first sight, in seconds. The first job starts after INTRO.end. */
const INTRO = {
  rail: { delay: 0.9, duration: 0.7 },
  drive: { delay: 1.45, duration: 0.4 },
  mast: { delay: 1.6, duration: 0.7 },
  lock: { delay: 2.2, duration: 0.35 },
  end: 2.6,
};

/** A crane job: carry a rented pallet from one slot to another. `holding` is true once it is on the carriage. */
type Job = { from: number; to: number; holding: boolean };

function Rack({ capacity }: { capacity: number }) {
  const reduce = useReducedMotion();
  const fill = Math.min(capacity, FREE_ORDER.length);

  // Slots rented by other tenants. The stacker crane moves these around; your pallets never move.
  const [rented, setRented] = useState<Set<number>>(() => new Set(OCCUPIED));
  const [job, setJob] = useState<Job | null>(null);
  const [mine, setMine] = useState<number[]>(() => FREE_ORDER.slice(0, fill));
  const mineSet = useMemo(() => new Set(mine), [mine]);
  const growFrom = useRef(0);

  // Your pallets keep their slots: fewer removes from the end, more fill the next free slots.
  useEffect(() => {
    setMine((prev) => {
      if (prev.length > fill) return prev.slice(0, fill);
      if (prev.length === fill) return prev;
      const taken = new Set(prev);
      const add = PREFERRED.filter((i) => !taken.has(i) && !rented.has(i) && i !== job?.to).slice(0, fill - prev.length);
      if (!add.length) return prev;
      growFrom.current = prev.length;
      return [...prev, ...add];
    });
  }, [fill, rented, job]);

  // After the first drop-in, pallets the crane sets down appear in place, with no drop.
  const settled = useRef(false);
  useEffect(() => {
    settled.current = true;
  }, []);

  /* ---- stacker crane ---- */
  const box = useRef<HTMLDivElement>(null);
  const slotEls = useRef<(HTMLDivElement | null)[]>([]);
  const at = useRef(0); // slot the crane is in front of
  const cx = useMotionValue(0);
  const cy = useMotionValue(0);
  const lift = useMotionValue(1);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [moving, setMoving] = useState(false);
  const inView = useInView(box);
  const [visible, setVisible] = useState(true);
  const active = !reduce && inView && visible && !!size;
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (inView) setSeen(true);
  }, [inView]);
  const ranBefore = useRef(false);

  const state = useRef({ rented, mineSet, job });
  state.current = { rented, mineSet, job };

  const measure = (idx: number) => {
    const c = box.current?.getBoundingClientRect();
    const s = slotEls.current[idx]?.getBoundingClientRect();
    if (!c || !s) return null;
    // slotEls hold each slot's carton footprint, so the carried carton matches the ones in the rack at every screen size
    return { x: s.left - c.left + s.width / 2, y: s.top - c.top, w: s.width, h: s.height };
  };

  // keep the crane in place when the layout changes size
  useLayoutEffect(() => {
    if (reduce || !box.current) return;
    const place = () => {
      const m = measure(at.current);
      if (!m) return;
      cx.set(m.x);
      cy.set(m.y);
      setSize((s) => (s && s.w === m.w && s.h === m.h ? s : { w: m.w, h: m.h }));
    };
    place();
    const ro = new ResizeObserver(place);
    ro.observe(box.current);
    return () => ro.disconnect();
  }, [reduce]);

  useEffect(() => {
    const onVis = () => setVisible(document.visibilityState === 'visible');
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  useEffect(() => {
    if (!active) return;
    let alive = true;
    const running: { stop: () => void }[] = [];
    const timers: number[] = [];
    const wait = (ms: number) => new Promise<void>((r) => timers.push(window.setTimeout(r, ms)));
    const tween = (mv: typeof cx, to: number, duration: number, ease: Ease) => {
      const c = animate(mv, to, { duration, ease });
      running.push(c);
      return c;
    };
    const travel = async (idx: number) => {
      const m = measure(idx);
      if (!m) return;
      const dist = Math.hypot(m.x - cx.get(), m.y - cy.get());
      const d = Math.min(1.7, 0.55 + dist / 420);
      setMoving(true);
      await Promise.all([tween(cx, m.x, d, CRANE_EASE), tween(cy, m.y, d, CRANE_EASE)]);
      at.current = idx;
      setMoving(false);
    };

    (async () => {
      await wait(ranBefore.current ? 900 : INTRO.end * 1000);
      ranBefore.current = true;
      while (alive) {
        const { rented: r, mineSet: m } = state.current;
        const free = Array.from({ length: SLOTS }, (_, i) => i).filter((i) => !r.has(i) && !m.has(i));
        if (!free.length) {
          await wait(1500);
          continue;
        }
        const from = pick(Array.from(r));
        // prefer a slot a little way off so the move reads clearly
        const far = free.filter((i) => Math.abs(col(i) - col(from)) + Math.abs(row(i) - row(from)) >= 3);
        const to = pick(far.length ? far : free);

        setJob({ from, to, holding: false });
        await travel(from);
        if (!alive) return;
        // pull the pallet out onto the carriage
        setRented((s) => without(s, from));
        setJob({ from, to, holding: true });
        await tween(lift, 1.07, 0.32, SOFT_EASE);
        if (!alive) return;
        await travel(to);
        if (!alive) return;
        await tween(lift, 1, 0.28, SOFT_EASE);
        if (!alive) return;
        setRented((s) => new Set(s).add(to));
        setJob(null);
        await wait(1400 + Math.random() * 1400);
      }
    })();

    return () => {
      alive = false;
      running.forEach((c) => c.stop());
      timers.forEach(clearTimeout);
      setMoving(false);
      // finish an interrupted job at once, so no pallet is lost
      const j = state.current.job;
      if (j) {
        if (j.holding) setRented((s) => new Set(s).add(j.to));
        setJob(null);
        lift.set(1);
        const m = measure(j.holding ? j.to : at.current);
        if (m) {
          if (j.holding) at.current = j.to;
          cx.set(m.x);
          cy.set(m.y);
        }
      }
    };
  }, [active]);

  // level 0 is the floor, so render top level first
  const rows = Array.from({ length: LEVELS }, (_, r) => LEVELS - 1 - r);
  const holding = !!job?.holding;
  const busy = !!job;

  return (
    <div className="relative select-none">
      <Reveal delay={0.5} className="mb-7 flex flex-wrap items-end justify-between gap-x-6 gap-y-3 px-3">
        <div>
          <p className="text-[14px] text-white/70">
            {DEMO_ZONE.name}, {DEMO.city}
          </p>
          <p className="wide mt-1 text-[20px] font-extrabold leading-tight sm:text-[24px]">{DEMO.name}</p>
        </div>
        {/* live status that follows the crane; both labels share one grid cell so the box never changes width */}
        <p className="flex items-center gap-2.5 rounded-md border border-white/20 px-3 py-1.5 text-[14px] text-white/85">
          <span className="relative flex h-2 w-2">
            <motion.span
              className="absolute inset-0 rounded-full bg-accent-400"
              animate={busy ? { scale: [1, 2.2], opacity: [0.6, 0] } : { scale: 1, opacity: 0 }}
              transition={busy ? { duration: 1.2, repeat: Infinity, ease: 'easeOut' } : { duration: 0.3 }}
            />
            <span className={cn('relative h-2 w-2 rounded-full transition-colors duration-300', busy ? 'bg-accent-400' : 'bg-white/60')} />
          </span>
          <span className="grid">
            <motion.span className="col-start-1 row-start-1" animate={{ opacity: busy ? 1 : 0, y: busy ? 0 : 4 }} transition={{ duration: 0.3 }}>
              Crane at work
            </motion.span>
            <motion.span className="col-start-1 row-start-1" animate={{ opacity: busy ? 0 : 1, y: busy ? -4 : 0 }} transition={{ duration: 0.3 }}>
              Space held for you
            </motion.span>
          </span>
        </p>
      </Reveal>

      <div ref={box} className="relative px-3">
        {rows.map((level) => (
          <div key={level} className="relative">
            <div className="grid grid-cols-3 gap-0">
              {[0, 1, 2].map((bay) => (
                <div key={bay} className="grid grid-cols-4 gap-[3px] border-x-[3px] border-white/80 px-[3px] pt-[6px] sm:gap-[6px] sm:border-x-[4px] sm:px-[6px] sm:pt-[12px]">
                  {[0, 1, 2, 3].map((pos) => {
                    const idx = level * PER_LEVEL + bay * 4 + pos;
                    const occupied = rented.has(idx);
                    const isMine = mineSet.has(idx);
                    const drop = isMine ? Math.max(0, mine.indexOf(idx) - growFrom.current) * 0.03 : 0.25 + idx * 0.012;
                    return (
                      <div key={pos} className="relative flex aspect-square flex-col justify-end">
                        {/* the carton's footprint: drawn as a dashed outline when the slot is free, and measured to place the crane */}
                        <div
                          ref={(el) => (slotEls.current[idx] = el)}
                          className={cn('absolute inset-x-0 bottom-[5px] top-[1px] rounded-[2px] border border-dashed sm:bottom-[8px] sm:top-[2px]', !occupied && !isMine ? 'border-white/25' : 'border-transparent')}
                        />
                        <AnimatePresence>
                          {(occupied || isMine) && (
                            <motion.div
                              key={isMine ? 'mine' : 'occ'}
                              initial={reduce || (!isMine && settled.current) ? false : { y: -26, opacity: 0 }}
                              animate={{ y: 0, opacity: 1 }}
                              exit={{ y: -14, opacity: 0, transition: { duration: 0.15 } }}
                              transition={{ type: 'spring', stiffness: 520, damping: 30, delay: reduce ? 0 : drop }}
                              className={cn('relative mb-[2px] mt-[1px] flex-1 rounded-[2px] sm:mb-[4px] sm:mt-[2px]', isMine ? 'bg-white' : 'bg-brand-900/70')}
                            >
                              <Seams mine={isMine} />
                            </motion.div>
                          )}
                        </AnimatePresence>
                        {/* pallet base */}
                        <div className={cn('h-[3px] rounded-[1px] sm:h-[4px]', isMine ? 'bg-accent-400' : 'bg-white/30')} />
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
            {/* orange beam */}
            <div className="h-[5px] bg-accent-500 sm:h-[8px]" />
          </div>
        ))}
        {/* floor */}
        <div className="-mx-3 mt-0 h-[3px] bg-white/50" />

        {/* stacker crane: runs on the floor rail in the aisle in front of the rack */}
        {!reduce && size && (
          // The crane assembles once, the first time the rack is seen: the guide rail draws across,
          // the drive unit sets down on the floor rail, the mast rises to the rail, then the trolley and forks lock in.
          <div aria-hidden className="pointer-events-none absolute inset-0 z-10">
            {/* top guide rail */}
            <motion.div
              className="absolute -top-[8px] left-0 right-0 h-[2px] origin-left rounded-full bg-white/25"
              initial={{ scaleX: 0 }}
              animate={seen ? { scaleX: 1 } : undefined}
              transition={{ ...INTRO.rail, ease: SOFT_EASE }}
            />
            <motion.div className="absolute -top-[10px] bottom-0 left-0" style={{ x: cx }}>
              {/* twin-rail mast, rising from the floor */}
              <motion.div
                className="absolute inset-y-0 -left-[3px] w-[6px] origin-bottom sm:-left-[4px] sm:w-[8px]"
                initial={{ scaleY: 0 }}
                animate={seen ? { scaleY: 1 } : undefined}
                transition={{ ...INTRO.mast, ease: SOFT_EASE }}
              >
                <div className="absolute inset-y-0 left-0 w-[1.5px] bg-white/90" />
                <div className="absolute inset-y-0 right-0 w-[1.5px] bg-white/90" />
              </motion.div>
              {/* top trolley */}
              <motion.div
                className="absolute -left-[7px] top-0 h-[4px] w-[14px] rounded-[2px] bg-white sm:-left-[9px] sm:h-[5px] sm:w-[18px]"
                initial={{ opacity: 0, y: -4 }}
                animate={seen ? { opacity: 1, y: 0 } : undefined}
                transition={{ ...INTRO.lock, ease: SOFT_EASE }}
              />
              {/* drive unit with beacon */}
              <motion.div className="absolute inset-0" initial={{ opacity: 0, y: 6 }} animate={seen ? { opacity: 1, y: 0 } : undefined} transition={{ ...INTRO.drive, ease: SOFT_EASE }}>
                <div className="absolute -bottom-[3px] -left-[11px] h-[7px] w-[22px] rounded-[2px] bg-white sm:-bottom-[4px] sm:-left-[15px] sm:h-[9px] sm:w-[30px]" />
                <motion.div
                  className="absolute bottom-[4px] left-[5px] h-[3px] w-[5px] rounded-t-full bg-accent-400 sm:bottom-[5px] sm:left-[7px] sm:h-[4px] sm:w-[6px]"
                  animate={moving ? { opacity: [1, 0.25, 1] } : { opacity: 0.35 }}
                  transition={moving ? { duration: 0.9, repeat: Infinity, ease: 'easeInOut' } : { duration: 0.3 }}
                />
              </motion.div>
            </motion.div>

            {/* carriage, with the pallet it is carrying */}
            <motion.div
              className="absolute left-0 top-0"
              style={{ x: cx, y: cy }}
              initial={{ opacity: 0 }}
              animate={seen ? { opacity: 1 } : undefined}
              transition={{ ...INTRO.lock, ease: SOFT_EASE }}
            >
              <div className="relative -translate-x-1/2" style={{ width: size.w, height: size.h }}>
                <AnimatePresence>
                  {holding && (
                    <motion.div
                      key="load"
                      initial={false}
                      exit={{ opacity: 0, transition: { duration: 0.12 } }}
                      style={{ scale: lift }}
                      className="absolute inset-0 overflow-hidden rounded-[2px] bg-brand-600 shadow-[0_8px_16px_-6px_rgba(0,8,40,0.6)]"
                    >
                      <div className="absolute inset-0 bg-brand-900/70">
                        <Seams mine={false} />
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
                {/* forks */}
                <div className="absolute -left-[3px] -right-[3px] top-full mt-px h-[2px] rounded-[1px] bg-white sm:-left-[5px] sm:-right-[5px] sm:h-[3px]" />
              </div>
            </motion.div>
          </div>
        )}
      </div>

      <Reveal delay={1} className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-1 px-3 text-[14px] text-white/75">
        <Legend className="bg-white" label="Yours" />
        <Legend className="bg-brand-900/70 ring-1 ring-white/20" label="Rented" />
        <Legend className="border border-dashed border-white/40" label="Free" />
      </Reveal>
    </div>
  );
}

/** Hero headline: each word rises out of its own mask, one after another. */
function Headline({ text, className, go }: { text: string; className: string; go: boolean }) {
  const reduce = useReducedMotion();
  const words = text.split(' ');
  return (
    <h1 className={className} aria-label={text}>
      {words.map((w, i) => (
        <Fragment key={i}>
          {/* the padding keeps descenders (y, p) inside the mask */}
          <span aria-hidden className="-mb-[0.14em] inline-block overflow-hidden pb-[0.14em] align-top">
            <motion.span className="inline-block" initial={reduce ? false : { y: '110%' }} animate={go || reduce ? { y: 0 } : undefined} transition={{ duration: 0.9, ease: SOFT_EASE, delay: 0.1 + i * 0.07 }}>
              {w}
            </motion.span>
          </span>
          {i < words.length - 1 && ' '}
        </Fragment>
      ))}
    </h1>
  );
}

/** True once the brand font has loaded (or after a short wait), so the headline never animates in a fallback font and then jumps. */
function useFontsReady(maxWait = 800) {
  const [ready, setReady] = useState(() => typeof document === 'undefined' || !document.fonts || document.fonts.status === 'loaded');
  useEffect(() => {
    if (ready) return;
    let done = false;
    const finish = () => {
      if (!done) {
        done = true;
        setReady(true);
      }
    };
    document.fonts.ready.then(finish);
    const t = window.setTimeout(finish, maxWait);
    return () => {
      done = true;
      clearTimeout(t);
    };
  }, [ready, maxWait]);
  return ready;
}

/** Soft fade-up for hero blocks on first load. */
function enter(delay: number, reduce: boolean | null, go: boolean) {
  return { initial: reduce ? false : { opacity: 0, y: 16 }, animate: go || reduce ? { opacity: 1, y: 0 } : undefined, transition: { duration: 0.8, ease: SOFT_EASE, delay } };
}

const Legend = ({ className, label }: { className: string; label: string }) => (
  <span className="flex items-center gap-1.5">
    <span className={cn('h-3 w-3 rounded-[2px]', className)} />
    {label}
  </span>
);

function Hero() {
  const navigate = useNavigate();
  const reduce = useReducedMotion();
  const go = useFontsReady();
  const [city, setCity] = useState('Riyadh');
  const [type, setType] = useState<StorageType | ''>('dry');
  const [capacity, setCapacity] = useState('16');
  const [start, setStart] = useState(today());
  const [end, setEnd] = useState(addMonths(today(), 3));
  const cap = Number(capacity) || 0;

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
          <Headline go={go} text="Rent warehouse space by the pallet." className="wide max-w-[13ch] text-[44px] font-black leading-[0.98] tracking-[-0.025em] sm:text-[64px] lg:text-[length:clamp(44px,min(7.4vh,5vw),64px)]" />
          <motion.p {...enter(0.55, reduce, go)} className="mt-6 max-w-[46ch] text-[18px] leading-relaxed text-white/80 lg:mt-[clamp(16px,2.6vh,28px)] lg:text-[length:clamp(16px,2.2vh,18px)]">
            Verified warehouses in Riyadh, Jeddah, Dammam and Khobar. Check free space for your dates, sign the agreement online and pay once.
          </motion.p>

          <motion.form {...enter(0.7, reduce, go)} onSubmit={submit} className="mt-10 overflow-hidden lg:mt-[clamp(20px,4vh,40px)] rounded-lg bg-white text-ink-900 shadow-float">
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
          </motion.form>
        </div>

        <div className="flex flex-col justify-end">
          <Rack capacity={cap} />
          {cap > FREE_ORDER.length && <p className="mt-3 px-3 text-[14px] text-white/75">This rack is full. Search to see warehouses with more free space.</p>}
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
