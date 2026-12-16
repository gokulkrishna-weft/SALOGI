import { AnimatePresence, animate, motion, useInView, useMotionValue, useReducedMotion, useTransform, type MotionValue } from 'framer-motion';
import { ArrowRight, CalendarCheck, CalendarPlus, PackageCheck } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { WAREHOUSES } from '../data/warehouses';
import { cn } from '../lib/format';
import { Reveal } from './Reveal';

/* =========================================================================
   "Your space, held for your dates": text on the left; on the right a pallet
   rack with a dock beside it and a stacker crane, drawn like the hero's, with
   a rental timeline below. Your slots are held (orange outlines); on the start
   date the crane carries your cartons in from the dock one by one; the rental
   is extended; after the end date the crane takes them back out to the dock.
   Other tenants' cartons never move. This is the proposal's stock-in,
   extension and stock-out by date. Paused off screen and in hidden tabs;
   reduced motion shows the pallets moved in and no crane movement.
   ========================================================================= */

const COLS = 6; // two bays of three
// top level first: 'm' your slot, 'o' another tenant's pallet, '' free
const LAYOUT = [
  ['o', 'm', 'm', '', 'o', ''],
  ['', 'o', '', 'o', '', 'o'],
  ['o', '', 'o', 'm', 'o', 'o'],
];
const MINE = LAYOUT.flatMap((row, r) => row.map((k, c) => (k === 'm' ? r * COLS + c : -1))).filter((i) => i >= 0);
const DEMO = WAREHOUSES[0];
type Ease = [number, number, number, number];
const CRANE: Ease = [0.65, 0, 0.35, 1];
const SOFT: Ease = [0.22, 1, 0.36, 1];

// timeline positions, as a share of the track
const START = 0.16;
const END = 0.62;
const EXTENDED = 0.8;
const EXTEND_AT = 0.5;

const PHASES = ['Space held for your dates', 'Moving in on your start date', 'Rental extended', 'Moving out after your end date'];

const Seams = ({ mine }: { mine: boolean }) => (
  <>
    <span className={cn('absolute inset-x-0 top-1/2 h-px', mine ? 'bg-accent-500/40' : 'bg-white/20')} />
    <span className={cn('absolute inset-y-0 left-1/2 w-px', mine ? 'bg-accent-500/40' : 'bg-white/20')} />
  </>
);

function Timeline({ t, phase, showDot }: { t: MotionValue<number>; phase: number; showDot: boolean }) {
  const left = useTransform(t, (v) => v * 100 + '%');
  return (
    <div className="relative mt-8 pb-7">
      <div className="relative h-[6px] rounded-full bg-ink-200">
        <div className="absolute inset-y-0 rounded-full bg-brand-600" style={{ left: START * 100 + '%', width: (END - START) * 100 + '%' }} />
        <motion.div
          className="absolute inset-y-0 origin-left rounded-r-full bg-brand-300"
          style={{ left: END * 100 + '%', width: (EXTENDED - END) * 100 + '%' }}
          initial={false}
          animate={{ scaleX: phase >= 2 ? 1 : 0 }}
          transition={{ duration: 0.6, ease: SOFT }}
        />
        <motion.div className="absolute top-1/2 z-10 -translate-x-1/2 -translate-y-1/2" style={{ left }} initial={false} animate={{ opacity: showDot ? 1 : 0 }} transition={{ duration: 0.3 }}>
          <span className="block h-[16px] w-[16px] rounded-full border-[3px] border-white bg-ink-900 shadow-[0_0_0_1px_rgba(10,18,64,.2)]" />
        </motion.div>
      </div>
      <span className="absolute top-[14px] -translate-x-1/2 text-[12px] font-medium text-ink-500" style={{ left: START * 100 + '%' }}>
        Start
      </span>
      <motion.span className="absolute top-[14px] -translate-x-1/2 text-[12px] font-medium text-ink-500" initial={false} animate={{ left: (phase >= 2 ? EXTENDED : END) * 100 + '%' }} transition={{ duration: 0.6, ease: SOFT }}>
        End
      </motion.span>
    </div>
  );
}

function Rack() {
  const reduce = useReducedMotion();
  const box = useRef<HTMLDivElement>(null);
  const dockEl = useRef<HTMLDivElement>(null);
  const slotEls = useRef<Record<number, HTMLDivElement | null>>({});
  const inView = useInView(box);
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const onVis = () => setVisible(document.visibilityState === 'visible');
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);
  const running = !reduce && inView && visible;

  const t = useMotionValue(reduce ? 0.55 : 0.04); // time along the rental
  const cx = useMotionValue(0); // crane carriage: centre x and top y, in the rack box
  const cy = useMotionValue(0);
  const lift = useMotionValue(1);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [phase, setPhase] = useState(reduce ? 2 : 0);
  const [placed, setPlaced] = useState<number[]>(reduce ? MINE : []);
  const [holding, setHolding] = useState(false);
  const [atDock, setAtDock] = useState(false);
  const [moving, setMoving] = useState(false);
  const [showDot, setShowDot] = useState(true);

  const measure = (el: HTMLElement | null | undefined) => {
    const b = box.current;
    if (!el || !b) return null;
    const r = el.getBoundingClientRect();
    const o = b.getBoundingClientRect();
    return { x: r.left - o.left + r.width / 2, y: r.top - o.top, w: r.width, h: r.height };
  };
  // park the crane at the dock and size its load like a rack slot
  const park = () => {
    const m = measure(dockEl.current);
    const s = measure(slotEls.current[MINE[0]]);
    if (m) {
      cx.set(m.x);
      cy.set(m.y);
    }
    if (s) setSize({ w: s.w, h: s.h });
  };
  useLayoutEffect(() => {
    park();
    const ro = new ResizeObserver(park);
    if (box.current) ro.observe(box.current);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!running) return;
    let alive = true;
    const ctl: { stop: () => void }[] = [];
    const timers: number[] = [];
    const wait = (ms: number) => new Promise<void>((r) => timers.push(window.setTimeout(r, ms)));
    const tween = (mv: MotionValue<number>, to: number, duration: number, ease: Ease | 'linear') => {
      const c = animate(mv, to, { duration, ease });
      ctl.push(c);
      return c;
    };
    const go = async (el: HTMLElement | null | undefined) => {
      const m = measure(el);
      if (!m) return;
      const d = 0.5 + Math.hypot(m.x - cx.get(), m.y - cy.get()) / 520;
      setMoving(true);
      await Promise.all([tween(cx, m.x, d, CRANE), tween(cy, m.y, d, CRANE)]);
      setMoving(false);
    };
    (async () => {
      await wait(700);
      while (alive) {
        // held for your dates, until the start date
        setPhase(0);
        await tween(t, START, 1.6, 'linear');
        if (!alive) return;
        // start date: the crane brings each carton in from the dock
        setPhase(1);
        for (const i of MINE) {
          setAtDock(true);
          await wait(500);
          await go(dockEl.current);
          if (!alive) return;
          setAtDock(false);
          setHolding(true);
          await tween(lift, 1.07, 0.3, SOFT);
          await go(slotEls.current[i]);
          if (!alive) return;
          await tween(lift, 1, 0.25, SOFT);
          setHolding(false);
          setPlaced((p) => [...p, i]);
          await wait(250);
        }
        await go(dockEl.current);
        if (!alive) return;
        // the rental is extended while the space is free
        await tween(t, EXTEND_AT, 1.6, 'linear');
        if (!alive) return;
        setPhase(2);
        await wait(1500);
        await tween(t, EXTENDED + 0.07, 1.5, 'linear');
        if (!alive) return;
        // after the end date: the crane takes each carton back to the dock
        setPhase(3);
        for (const i of [...MINE].reverse()) {
          await go(slotEls.current[i]);
          if (!alive) return;
          setPlaced((p) => p.filter((x) => x !== i));
          setHolding(true);
          await tween(lift, 1.07, 0.3, SOFT);
          await go(dockEl.current);
          if (!alive) return;
          await tween(lift, 1, 0.25, SOFT);
          setHolding(false);
          setAtDock(true);
          await wait(550);
          setAtDock(false);
          await wait(400);
        }
        await wait(1400);
        if (!alive) return;
        setShowDot(false);
        await wait(350);
        t.set(0.04);
        setShowDot(true);
        await wait(500);
      }
    })();
    return () => {
      alive = false;
      ctl.forEach((c) => c.stop());
      timers.forEach(clearTimeout);
      // start again cleanly next time it is seen
      setMoving(false);
      setHolding(false);
      setAtDock(false);
      setPlaced([]);
      setPhase(0);
      setShowDot(true);
      t.set(0.04);
      lift.set(1);
      park();
    };
  }, [running]);

  return (
    <div className="select-none rounded-lg border border-ink-200 bg-ink-50 p-5 sm:p-7">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div>
          <p className="text-[14px] text-ink-500">
            {DEMO.zones[0].name}, {DEMO.city}
          </p>
          <p className="wide mt-1 text-[18px] font-extrabold leading-tight sm:text-[20px]">{DEMO.name}</p>
        </div>
        {/* live status; the labels share one grid cell so the box never changes width */}
        <p className="flex items-center gap-2.5 rounded-md border border-ink-200 bg-white px-3 py-1.5 text-[14px] text-ink-700">
          <span className="relative flex h-2 w-2">
            <motion.span
              className="absolute inset-0 rounded-full bg-accent-500"
              animate={moving ? { scale: [1, 2.2], opacity: [0.6, 0] } : { scale: 1, opacity: 0 }}
              transition={moving ? { duration: 1.2, repeat: Infinity, ease: 'easeOut' } : { duration: 0.3 }}
            />
            <span className={cn('relative h-2 w-2 rounded-full transition-colors duration-300', phase === 3 && !moving ? 'bg-ink-300' : 'bg-accent-500')} />
          </span>
          <span className="grid">
            {PHASES.map((label, i) => (
              <motion.span key={label} className="col-start-1 row-start-1" initial={false} animate={{ opacity: phase === i ? 1 : 0, y: phase === i ? 0 : phase > i ? -4 : 4 }} transition={{ duration: 0.3 }} aria-hidden={phase !== i}>
                {label}
              </motion.span>
            ))}
          </span>
        </p>
      </div>

      <div ref={box} className="relative mt-8">
        <div className="flex items-end gap-3 sm:gap-5">
          {/* dock: cartons arrive and leave here */}
          <div className="w-[12.5%] shrink-0">
            <div className="relative aspect-[5/4]">
              <div ref={dockEl} className="absolute inset-x-0 bottom-[5px] top-[1px] sm:bottom-[7px]" />
              <AnimatePresence>
                {atDock && (
                  <motion.div
                    key="dock"
                    className="absolute inset-x-0 bottom-[5px] top-[1px] rounded-[2px] border border-ink-300 bg-white sm:bottom-[7px]"
                    initial={{ x: -22, opacity: 0 }}
                    animate={{ x: 0, opacity: 1 }}
                    exit={{ x: -22, opacity: 0 }}
                    transition={{ duration: 0.4, ease: SOFT }}
                  >
                    <Seams mine />
                  </motion.div>
                )}
              </AnimatePresence>
              <div className={cn('absolute inset-x-0 bottom-[2px] h-[3px] rounded-[1px] transition-colors duration-300 sm:h-[4px]', atDock ? 'bg-accent-500' : 'bg-transparent')} />
            </div>
            <div className="h-[6px] bg-ink-300 sm:h-[8px]" />
          </div>

          {/* rack */}
          <div className="min-w-0 flex-1">
            {LAYOUT.map((row, level) => (
              <div key={level}>
                <div className="grid grid-cols-2">
                  {[0, 1].map((bay) => (
                    <div key={bay} className="grid grid-cols-3 gap-[4px] border-x-[3px] border-ink-900 px-[4px] pt-[8px] sm:gap-[7px] sm:border-x-[4px] sm:px-[7px] sm:pt-[12px]">
                      {[0, 1, 2].map((pos) => {
                        const c = bay * 3 + pos;
                        const kind = row[c];
                        const idx = level * COLS + c;
                        const mine = kind === 'm';
                        const full = mine && placed.includes(idx);
                        return (
                          <div key={pos} className="relative flex aspect-[5/4] flex-col justify-end">
                            {/* footprint: orange while held for you, grey when free; measured to place the crane */}
                            <div
                              ref={(el) => {
                                if (mine) slotEls.current[idx] = el;
                              }}
                              className={cn(
                                'absolute inset-x-0 bottom-[5px] top-[1px] rounded-[2px] border border-dashed transition-colors duration-500 sm:bottom-[7px]',
                                kind === 'o' || full ? 'border-transparent' : mine && phase < 3 ? 'border-accent-500' : 'border-ink-300',
                              )}
                            />
                            {kind === 'o' && (
                              <div className="relative mb-[2px] flex-1 rounded-[2px] bg-brand-600 sm:mb-[3px]">
                                <Seams mine={false} />
                              </div>
                            )}
                            {full && (
                              <div className="relative mb-[2px] flex-1 rounded-[2px] border border-ink-300 bg-white sm:mb-[3px]">
                                <Seams mine />
                              </div>
                            )}
                            <div className={cn('h-[3px] rounded-[1px] sm:h-[4px]', kind === 'o' ? 'bg-ink-300' : full ? 'bg-accent-500' : 'bg-transparent')} />
                          </div>
                        );
                      })}
                    </div>
                  ))}
                </div>
                <div className="h-[6px] bg-accent-500 sm:h-[8px]" />
              </div>
            ))}
          </div>
        </div>
        {/* floor */}
        <div className="h-[3px] bg-ink-300" />
        <p className="mt-1.5 w-[12.5%] text-center text-[12px] text-ink-500">Dock</p>

        {/* stacker crane: guide rail on top, mast running in front of the rack */}
        {size && (
          <div aria-hidden className="pointer-events-none absolute inset-x-0 -top-[14px] bottom-[23px] z-10">
            <div className="absolute inset-x-0 top-0 h-[3px] rounded-full bg-ink-300" />
            <motion.div className="absolute inset-y-0 left-0" style={{ x: cx }}>
              <div className="absolute inset-y-0 -left-[4px] w-[8px]">
                <div className="absolute inset-y-0 left-0 w-[2px] bg-ink-900" />
                <div className="absolute inset-y-0 right-0 w-[2px] bg-ink-900" />
              </div>
              <div className="absolute -left-[9px] top-0 h-[5px] w-[18px] rounded-[2px] bg-ink-900" />
              <div className="absolute -bottom-[3px] -left-[15px] h-[9px] w-[30px] rounded-[2px] bg-ink-900" />
              <motion.div
                className="absolute bottom-[6px] left-[7px] h-[4px] w-[6px] rounded-t-full bg-accent-500"
                animate={moving ? { opacity: [1, 0.25, 1] } : { opacity: 0.35 }}
                transition={moving ? { duration: 0.9, repeat: Infinity, ease: 'easeInOut' } : { duration: 0.3 }}
              />
            </motion.div>
          </div>
        )}
        {/* carriage, with the carton it is carrying */}
        {size && (
          <motion.div aria-hidden className="pointer-events-none absolute left-0 top-0 z-20" style={{ x: cx, y: cy }}>
            <div className="relative -translate-x-1/2" style={{ width: size.w, height: size.h }}>
              <AnimatePresence>
                {holding && (
                  <motion.div
                    key="load"
                    initial={false}
                    exit={{ opacity: 0, transition: { duration: 0.12 } }}
                    style={{ scale: lift }}
                    className="absolute inset-0 rounded-[2px] border border-ink-300 bg-white shadow-[0_8px_16px_-8px_rgba(10,18,64,0.45)]"
                  >
                    <Seams mine />
                  </motion.div>
                )}
              </AnimatePresence>
              <div className="absolute -left-[4px] -right-[4px] top-full mt-px h-[3px] rounded-[1px] bg-ink-900" />
            </div>
          </motion.div>
        )}
      </div>

      <Timeline t={t} phase={phase} showDot={showDot} />

      <div className="flex flex-wrap gap-x-5 gap-y-2 text-[13px] text-ink-500">
        <span className="flex items-center gap-2">
          <span className="h-3 w-3 rounded-[2px] border border-ink-300 bg-white" />
          Yours
        </span>
        <span className="flex items-center gap-2">
          <span className="h-3 w-3 rounded-[2px] bg-brand-600" />
          Other tenants
        </span>
        <span className="flex items-center gap-2">
          <span className="h-3 w-3 rounded-[2px] border border-dashed border-accent-500" />
          Held for you
        </span>
      </div>
    </div>
  );
}

const STEPS = [
  { icon: CalendarCheck, t: 'Held when you pay', d: 'Once your payment goes through, the space comes off the owner’s list for your dates. Nobody else can book it.' },
  { icon: PackageCheck, t: 'Moved in on your start date', d: 'Warehouse staff put your pallets into the space set aside for you, ready from day one.' },
  { icon: CalendarPlus, t: 'Extend, or move out', d: 'Need longer? Extend while the space is still free. After your end date the space is released.' },
];

export default function HeldForYourDates() {
  return (
    <section className="section-y border-y border-ink-200 bg-white">
      <div className="container-x grid items-center gap-10 lg:grid-cols-[1fr_1.3fr] lg:gap-14">
        <Reveal>
          <h2 className="semi-wide section-h font-extrabold leading-[1.05]">
            Your space,
            <br />
            held for your dates.
          </h2>
          <p className="mt-4 max-w-[44ch] text-[17px] leading-relaxed text-ink-500">
            Every booking is tied to your dates in the owner’s inventory. You see the free space before you book, and what you book is kept for you.
          </p>
          <ul className="mt-7 space-y-5">
            {STEPS.map((s) => (
              <li key={s.t} className="flex gap-4">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-md border border-ink-200 bg-ink-50 text-brand-600">
                  <s.icon className="h-5 w-5" />
                </span>
                <span>
                  <span className="block text-[16px] font-semibold text-ink-900">{s.t}</span>
                  <span className="mt-1 block max-w-[46ch] text-[15px] leading-relaxed text-ink-500">{s.d}</span>
                </span>
              </li>
            ))}
          </ul>
          <Link to="/search" className="mt-8 inline-flex items-center gap-1.5 text-[15px] font-semibold text-brand-600 hover:text-brand-800">
            Find space <ArrowRight className="h-4 w-4" />
          </Link>
        </Reveal>
        <Reveal delay={0.1}>
          <Rack />
        </Reveal>
      </div>
    </section>
  );
}
