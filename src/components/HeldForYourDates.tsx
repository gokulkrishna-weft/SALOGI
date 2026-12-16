import { animate, motion, useInView, useMotionValue, useMotionValueEvent, useReducedMotion, useTransform } from 'framer-motion';
import { ArrowRight, CalendarCheck, CalendarPlus, PackageCheck } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { WAREHOUSES } from '../data/warehouses';
import { cn } from '../lib/format';
import { Reveal } from './Reveal';

/* =========================================================================
   "Your space, held for your dates": a small two-column section. Text on the
   left; on the right a pallet rack drawn like the hero's, with a rental
   timeline under it. As a marker runs along the timeline the space is held
   (orange outlines), your pallets move in on the start date, the rental is
   extended, and the space is released after the end date. This is the
   proposal's stock-in, extension and stock-out by date. Paused off screen and
   in hidden tabs; reduced motion shows the pallets moved in.
   ========================================================================= */

const COLS = 6; // two bays of three
// top level first: 'm' your slot, 'o' another tenant's pallet, '' free
const LAYOUT = [
  ['o', 'm', 'm', '', 'o', ''],
  ['', 'o', 'm', 'm', 'o', 'o'],
];
const MINE = LAYOUT.flatMap((row, r) => row.map((k, c) => (k === 'm' ? r * COLS + c : -1))).filter((i) => i >= 0);
const DEMO = WAREHOUSES[0];
const SOFT: [number, number, number, number] = [0.22, 1, 0.36, 1];

// timeline positions, as a share of the track
const START = 0.16;
const END = 0.62;
const EXTENDED = 0.8;
const EXTEND_AT = 0.48; // the marker's place when the extension is added
const LOOP = 9; // seconds for the marker to cross

const PHASES = ['Space held for your dates', 'Moved in on your start date', 'Rental extended', 'Space released after your end date'];
const phaseAt = (t: number) => (t < START ? 0 : t < EXTEND_AT ? 1 : t < EXTENDED ? 2 : 3);

function Rack() {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref);
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const onVis = () => setVisible(document.visibilityState === 'visible');
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);
  const running = !reduce && inView && visible;

  // time along the rental: the marker's place on the track
  const t = useMotionValue(reduce ? 0.3 : 0.04);
  const markerLeft = useTransform(t, (v) => v * 100 + '%');
  const [phase, setPhase] = useState(() => phaseAt(t.get()));
  useMotionValueEvent(t, 'change', (v) => {
    const p = phaseAt(v);
    setPhase((o) => (o === p ? o : p));
  });
  const [showMarker, setShowMarker] = useState(true); // hidden for a moment while the loop resets

  useEffect(() => {
    if (!running) return;
    let alive = true;
    const ctl: { stop: () => void }[] = [];
    const timers: number[] = [];
    const wait = (ms: number) => new Promise<void>((r) => timers.push(window.setTimeout(r, ms)));
    (async () => {
      await wait(700);
      while (alive) {
        setShowMarker(true);
        const c = animate(t, 0.96, { duration: LOOP * (0.96 - t.get()), ease: 'linear' });
        ctl.push(c);
        await c;
        if (!alive) return;
        await wait(1800);
        if (!alive) return;
        setShowMarker(false);
        await wait(450);
        t.set(0.04);
        await wait(500);
      }
    })();
    return () => {
      alive = false;
      ctl.forEach((c) => c.stop());
      timers.forEach(clearTimeout);
      setShowMarker(true);
    };
  }, [running]);

  const inStock = phase === 1 || phase === 2;
  const held = phase < 3;
  const endAt = phase >= 2 ? EXTENDED : END;

  return (
    <div ref={ref} className="select-none rounded-lg border border-ink-200 bg-white p-5 sm:p-7">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div>
          <p className="text-[14px] text-ink-500">
            {DEMO.zones[0].name}, {DEMO.city}
          </p>
          <p className="wide mt-1 text-[18px] font-extrabold leading-tight sm:text-[20px]">{DEMO.name}</p>
        </div>
        {/* live status; the labels share one grid cell so the box never changes width */}
        <p className="flex items-center gap-2.5 rounded-md border border-ink-200 px-3 py-1.5 text-[14px] text-ink-700">
          <span className={cn('h-2 w-2 shrink-0 rounded-full transition-colors duration-300', phase === 3 ? 'bg-ink-300' : 'bg-accent-500')} />
          <span className="grid">
            {PHASES.map((label, i) => (
              <motion.span key={label} className="col-start-1 row-start-1" initial={false} animate={{ opacity: phase === i ? 1 : 0, y: phase === i ? 0 : phase > i ? -4 : 4 }} transition={{ duration: 0.3 }} aria-hidden={phase !== i}>
                {label}
              </motion.span>
            ))}
          </span>
        </p>
      </div>

      {/* rack */}
      <div className="mt-6">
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
                    const order = MINE.indexOf(idx);
                    return (
                      <div key={pos} className="relative flex aspect-[5/4] flex-col justify-end">
                        {/* footprint: orange while held for you, grey when free */}
                        {kind !== 'o' && (
                          <div className={cn('absolute inset-x-0 bottom-[5px] top-[1px] rounded-[2px] border border-dashed transition-colors duration-500 sm:bottom-[7px]', mine && held ? 'border-accent-500' : 'border-ink-300')} />
                        )}
                        {kind === 'o' && (
                          <div className="relative mb-[2px] flex-1 rounded-[2px] bg-brand-600 sm:mb-[3px]">
                            <span className="absolute inset-x-0 top-1/2 h-px bg-white/20" />
                            <span className="absolute inset-y-0 left-1/2 w-px bg-white/20" />
                          </div>
                        )}
                        {mine && (
                          <motion.div
                            className="relative mb-[2px] flex-1 rounded-[2px] border border-ink-300 bg-white sm:mb-[3px]"
                            initial={false}
                            animate={inStock ? { y: 0, opacity: 1 } : { y: -18, opacity: 0 }}
                            transition={{ duration: inStock ? 0.55 : 0.4, ease: SOFT, delay: reduce ? 0 : order * (inStock ? 0.09 : 0.06) }}
                          >
                            <span className="absolute inset-x-0 top-1/2 h-px bg-accent-500/40" />
                            <span className="absolute inset-y-0 left-1/2 w-px bg-accent-500/40" />
                          </motion.div>
                        )}
                        <div className={cn('h-[3px] rounded-[1px] transition-colors duration-500 sm:h-[4px]', kind === 'o' ? 'bg-ink-300' : mine && inStock ? 'bg-accent-500' : 'bg-transparent')} />
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
            <div className="h-[6px] bg-accent-500 sm:h-[8px]" />
          </div>
        ))}
        <div className="h-[3px] bg-ink-300" />
      </div>

      {/* rental timeline */}
      <div className="relative mt-8 pb-7">
        <div className="relative h-[6px] rounded-full bg-ink-100">
          {/* your dates, then the extension */}
          <div className="absolute inset-y-0 rounded-full bg-brand-600" style={{ left: START * 100 + '%', width: (END - START) * 100 + '%' }} />
          <motion.div
            className="absolute inset-y-0 origin-left rounded-r-full bg-brand-300"
            style={{ left: END * 100 + '%', width: (EXTENDED - END) * 100 + '%' }}
            initial={false}
            animate={{ scaleX: phase >= 2 ? 1 : 0 }}
            transition={{ duration: 0.6, ease: SOFT }}
          />
          {/* now */}
          <motion.div className="absolute top-1/2 z-10 -translate-x-1/2 -translate-y-1/2" style={{ left: markerLeft }} animate={{ opacity: showMarker ? 1 : 0 }} transition={{ duration: 0.3 }}>
            <span className="block h-[16px] w-[16px] rounded-full border-[3px] border-white bg-ink-900 shadow-[0_0_0_1px_rgba(10,18,64,.2)]" />
          </motion.div>
        </div>
        <span className="absolute top-[14px] -translate-x-1/2 text-[12px] font-medium text-ink-500" style={{ left: START * 100 + '%' }}>
          Start
        </span>
        <motion.span className="absolute top-[14px] -translate-x-1/2 text-[12px] font-medium text-ink-500" initial={false} animate={{ left: endAt * 100 + '%' }} transition={{ duration: 0.6, ease: SOFT }}>
          End
        </motion.span>
      </div>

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
          <span className="h-3 w-3 rounded-[2px] border border-dashed border-ink-300" />
          Free
        </span>
      </div>
    </div>
  );
}

const POINTS = [
  { icon: CalendarCheck, t: 'Held for you as soon as you pay' },
  { icon: PackageCheck, t: 'Yours from the start date' },
  { icon: CalendarPlus, t: 'Extend while the space is free' },
];

export default function HeldForYourDates() {
  return (
    <section className="section-y">
      <div className="container-x grid items-center gap-10 lg:grid-cols-[1fr_1.2fr] lg:gap-16">
        <Reveal>
          <h2 className="semi-wide section-h font-extrabold leading-[1.05]">
            Your space,
            <br />
            held for your dates.
          </h2>
          <p className="mt-4 max-w-[42ch] text-[17px] leading-relaxed text-ink-500">Once you pay, the space comes off the owner’s list for your dates. Nobody else can book it, and it is released after your rental ends.</p>
          <ul className="mt-6 space-y-3">
            {POINTS.map((pt) => (
              <li key={pt.t} className="flex items-center gap-3 text-[15px] font-medium text-ink-900">
                <pt.icon className="h-5 w-5 shrink-0 text-brand-600" />
                {pt.t}
              </li>
            ))}
          </ul>
          <Link to="/search" className="mt-7 inline-flex items-center gap-1.5 text-[15px] font-semibold text-brand-600 hover:text-brand-800">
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
