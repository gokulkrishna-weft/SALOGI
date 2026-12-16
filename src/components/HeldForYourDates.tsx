import { AnimatePresence, animate, motion, useInView, useMotionValue, useReducedMotion, useTransform, type MotionValue } from 'framer-motion';
import { ArrowRight, CalendarCheck, CalendarPlus, PackageCheck } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { cn } from '../lib/format';
import { Reveal } from './Reveal';

/* =========================================================================
   "Your space, held for your dates": text on the left; on the right a small
   flat drawing of an overhead gantry crane above floor bays, with a rental
   timeline below. Your bays are held (orange outlines); on the start date the
   crane lifts your cartons off the dock on its hook and lowers them into your
   bays; the rental is extended; after the end date it takes them back to the
   dock. Other tenants' cartons never move. This is the proposal's stock-in,
   extension and stock-out by date. Paused off screen and in hidden tabs;
   reduced motion shows your cartons in place and the crane at rest.
   ========================================================================= */

const INK = '#0A1240';
const BLUE = '#0022B5';
const ORANGE = '#FA6400';
const STEEL = '#AEB3C2';

const FLOOR = 262; // the floor line, in drawing units
const CW = 60; // carton width
const CH = 50; // carton height, pallet included
const DOCK = 64; // dock centre
const HOOK_UP = 70; // hook height while travelling, clear of every stack
const TROLLEY_Y = 52; // where the cables leave the trolley
// a carton hangs this far below the top of the hook block
const HANG = 30;

// other tenants' stacks: bay centre and how many high
const OTHERS = [
  { x: 160, n: 2 },
  { x: 300, n: 1 },
  { x: 440, n: 2 },
];
// your cartons, in the order the crane brings them in
const MINE = [
  { x: 230, level: 0 },
  { x: 370, level: 0 },
  { x: 230, level: 1 },
];
const bottomAt = (level: number) => FLOOR - level * CH; // a carton's bottom edge
const hookFor = (level: number) => bottomAt(level) - CH - HANG; // hook height that sets a carton down there

type Ease = [number, number, number, number];
const CRANE: Ease = [0.65, 0, 0.35, 1];
const SOFT: Ease = [0.22, 1, 0.36, 1];

// timeline positions, as a share of the track
const START = 0.16;
const END = 0.62;
const EXTENDED = 0.8;
const EXTEND_AT = 0.5;
const PHASES = ['Space held for your dates', 'Moving in on your start date', 'Rental extended', 'Moving out after your end date'];

/** a carton on its pallet, drawn with its top-left corner at (0, 0) */
function Carton({ mine }: { mine: boolean }) {
  return (
    <g>
      <rect width={CW} height={CH - 5} rx={2} fill={mine ? '#fff' : BLUE} stroke={mine ? STEEL : 'none'} />
      <line x1={0} x2={CW} y1={(CH - 5) / 2} y2={(CH - 5) / 2} stroke={mine ? 'rgba(250,100,0,.45)' : 'rgba(255,255,255,.22)'} />
      <line x1={CW / 2} x2={CW / 2} y1={0} y2={CH - 5} stroke={mine ? 'rgba(250,100,0,.45)' : 'rgba(255,255,255,.22)'} />
      <rect x={3} y={CH - 4} width={CW - 6} height={4} rx={1} fill={mine ? ORANGE : STEEL} />
    </g>
  );
}

function Timeline({ t, phase, showDot }: { t: MotionValue<number>; phase: number; showDot: boolean }) {
  const left = useTransform(t, (v) => v * 100 + '%');
  return (
    <div className="relative mt-5 pb-6">
      <div className="relative h-[5px] rounded-full bg-ink-100">
        <div className="absolute inset-y-0 rounded-full bg-brand-600" style={{ left: START * 100 + '%', width: (END - START) * 100 + '%' }} />
        <motion.div
          className="absolute inset-y-0 origin-left rounded-r-full bg-brand-300"
          style={{ left: END * 100 + '%', width: (EXTENDED - END) * 100 + '%' }}
          initial={false}
          animate={{ scaleX: phase >= 2 ? 1 : 0 }}
          transition={{ duration: 0.6, ease: SOFT }}
        />
        <motion.div className="absolute top-1/2 z-10 -translate-x-1/2 -translate-y-1/2" style={{ left }} initial={false} animate={{ opacity: showDot ? 1 : 0 }} transition={{ duration: 0.3 }}>
          <span className="block h-[14px] w-[14px] rounded-full border-[3px] border-white bg-ink-900 shadow-[0_0_0_1px_rgba(10,18,64,.2)]" />
        </motion.div>
      </div>
      <span className="absolute top-[12px] -translate-x-1/2 text-[12px] font-medium text-ink-500" style={{ left: START * 100 + '%' }}>
        Start
      </span>
      <motion.span className="absolute top-[12px] -translate-x-1/2 text-[12px] font-medium text-ink-500" initial={false} animate={{ left: (phase >= 2 ? EXTENDED : END) * 100 + '%' }} transition={{ duration: 0.6, ease: SOFT }}>
        End
      </motion.span>
    </div>
  );
}

function CraneScene() {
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

  const t = useMotionValue(reduce ? 0.55 : 0.04); // time along the rental
  const tx = useMotionValue(DOCK); // trolley position along the beam
  const hy = useMotionValue(HOOK_UP); // top of the hook block
  const sway = useMotionValue(0); // the load swings a little when the trolley stops
  const cable = useTransform(hy, (y) => Math.max(1, y - TROLLEY_Y));
  const loadY = useTransform(hy, (y) => y + 14);

  const [phase, setPhase] = useState(reduce ? 2 : 0);
  const [placed, setPlaced] = useState<number[]>(reduce ? MINE.map((_, i) => i) : []);
  const [holding, setHolding] = useState(false);
  const [atDock, setAtDock] = useState(false);
  const [moving, setMoving] = useState(false);
  const [showDot, setShowDot] = useState(true);

  useEffect(() => {
    if (!running) return;
    let alive = true;
    const ctl: { stop: () => void }[] = [];
    const timers: number[] = [];
    const wait = (ms: number) => new Promise<void>((r) => timers.push(window.setTimeout(r, ms)));
    const tween = (mv: MotionValue<number>, to: number | number[], duration: number, ease: Ease | 'linear') => {
      const c = animate(mv, to, { duration, ease });
      ctl.push(c);
      return c;
    };
    const travel = async (x: number, swing: boolean) => {
      setMoving(true);
      await tween(tx, x, 0.5 + Math.abs(x - tx.get()) / 380, CRANE);
      setMoving(false);
      if (swing) tween(sway, [2.6, -1.4, 0.6, 0], 1.1, 'linear');
    };
    const hoist = (y: number) => tween(hy, y, 0.3 + Math.abs(y - hy.get()) / 300, SOFT);

    (async () => {
      await wait(700);
      while (alive) {
        // held for your dates, until the start date
        setPhase(0);
        await tween(t, START, 1.5, 'linear');
        if (!alive) return;
        // start date: the crane lifts each carton off the dock and lowers it into your bay
        setPhase(1);
        for (let i = 0; i < MINE.length; i++) {
          setAtDock(true);
          await travel(DOCK, false);
          await hoist(hookFor(0));
          if (!alive) return;
          setAtDock(false);
          setHolding(true);
          await hoist(HOOK_UP);
          await travel(MINE[i].x, true);
          await wait(250);
          await hoist(hookFor(MINE[i].level));
          if (!alive) return;
          setHolding(false);
          setPlaced((p) => [...p, i]);
          await hoist(HOOK_UP);
        }
        await travel(DOCK, false);
        if (!alive) return;
        // the rental is extended while the space is free
        await tween(t, EXTEND_AT, 1.5, 'linear');
        if (!alive) return;
        setPhase(2);
        await wait(1400);
        await tween(t, EXTENDED + 0.07, 1.4, 'linear');
        if (!alive) return;
        // after the end date: back to the dock, top carton first
        setPhase(3);
        for (let i = MINE.length - 1; i >= 0; i--) {
          await travel(MINE[i].x, false);
          await hoist(hookFor(MINE[i].level));
          if (!alive) return;
          setPlaced((p) => p.filter((x) => x !== i));
          setHolding(true);
          await hoist(HOOK_UP);
          await travel(DOCK, true);
          await wait(250);
          await hoist(hookFor(0));
          if (!alive) return;
          setHolding(false);
          setAtDock(true);
          await hoist(HOOK_UP);
          setAtDock(false);
          await wait(300);
        }
        await wait(1200);
        if (!alive) return;
        setShowDot(false);
        await wait(350);
        t.set(0.04);
        setShowDot(true);
        await wait(400);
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
      tx.set(DOCK);
      hy.set(HOOK_UP);
      sway.set(0);
    };
  }, [running]);

  // your bays: outlined while held for you and still empty
  const heldOutlines = MINE.map((m, i) => ({ ...m, i })).filter((m) => phase < 3 && !placed.includes(m.i));

  return (
    <div ref={ref} className="select-none rounded-lg border border-ink-200 bg-white p-5 sm:p-6">
      {/* live status; the labels share one grid cell so the box never changes width */}
      <p className="inline-flex items-center gap-2.5 rounded-md border border-ink-200 px-3 py-1.5 text-[14px] text-ink-700">
        <span className="relative flex h-2 w-2">
          <motion.span
            className="absolute inset-0 rounded-full bg-accent-500"
            animate={moving ? { scale: [1, 2.2], opacity: [0.6, 0] } : { scale: 1, opacity: 0 }}
            transition={moving ? { duration: 1.2, repeat: Infinity, ease: 'easeOut' } : { duration: 0.3 }}
          />
          <span className={cn('relative h-2 w-2 rounded-full transition-colors duration-300', phase === 3 && !moving && !holding ? 'bg-ink-300' : 'bg-accent-500')} />
        </span>
        <span className="grid">
          {PHASES.map((label, i) => (
            <motion.span key={label} className="col-start-1 row-start-1" initial={false} animate={{ opacity: phase === i ? 1 : 0, y: phase === i ? 0 : phase > i ? -4 : 4 }} transition={{ duration: 0.3 }} aria-hidden={phase !== i}>
              {label}
            </motion.span>
          ))}
        </span>
      </p>

      <svg viewBox="0 18 520 272" className="mt-4 block h-auto w-full" role="img" aria-label="An overhead crane lifts your cartons from the dock into your floor bays on your start date and takes them back out after your end date.">
        {/* floor and bay markings */}
        <rect x={0} y={FLOOR} width={520} height={4} fill={STEEL} />
        {[...OTHERS.map((o) => o.x), ...MINE.map((m) => m.x)].map((x, i) => (
          <g key={i} fill={ORANGE}>
            <rect x={x - CW / 2 - 4} y={FLOOR + 6} width={10} height={3} />
            <rect x={x + CW / 2 - 6} y={FLOOR + 6} width={10} height={3} />
          </g>
        ))}
        {/* dock */}
        <rect x={DOCK - 34} y={FLOOR} width={68} height={6} fill="#868DA0" />
        <text x={DOCK} y={FLOOR + 26} textAnchor="middle" fontSize={12} fill="#5A6276" fontFamily="Archivo, system-ui, sans-serif">
          Dock
        </text>

        {/* other tenants' stacks */}
        {OTHERS.map((o) =>
          Array.from({ length: o.n }, (_, k) => (
            <g key={o.x + '-' + k} transform={`translate(${o.x - CW / 2} ${bottomAt(k) - CH})`}>
              <Carton mine={false} />
            </g>
          )),
        )}

        {/* your bays: held outlines, then your cartons */}
        {heldOutlines.map((m) => (
          <rect key={'h' + m.i} x={m.x - CW / 2} y={bottomAt(m.level) - CH} width={CW} height={CH - 1} rx={2} fill="none" stroke={ORANGE} strokeDasharray="4 3" />
        ))}
        {MINE.map((m, i) =>
          placed.includes(i) ? (
            <g key={'m' + i} transform={`translate(${m.x - CW / 2} ${bottomAt(m.level) - CH})`}>
              <Carton mine />
            </g>
          ) : null,
        )}

        {/* a carton waiting on the dock: arrives from the left, leaves to the left */}
        <AnimatePresence>
          {atDock && (
            <motion.g key="dock" initial={{ x: -40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: -40, opacity: 0 }} transition={{ duration: 0.45, ease: SOFT }}>
              <g transform={`translate(${DOCK - CW / 2} ${FLOOR - CH})`}>
                <Carton mine />
              </g>
            </motion.g>
          )}
        </AnimatePresence>

        {/* gantry crane: legs on floor rails, beam across the top */}
        <g fill={INK}>
          <path d="M10 262 L20 40 H28 L24 262 Z" />
          <path d="M510 262 L500 40 H492 L496 262 Z" />
          <rect x={2} y={258} width={32} height={6} rx={2} />
          <rect x={486} y={258} width={32} height={6} rx={2} />
          <rect x={6} y={30} width={508} height={14} rx={2} />
          <path d="M27 44 H50 L26 66 Z" />
          <path d="M493 44 H470 L494 66 Z" />
        </g>
        <rect x={6} y={44} width={508} height={2} fill={ORANGE} />

        {/* trolley and cables */}
        <motion.g style={{ x: tx }}>
          <rect x={-20} y={38} width={40} height={14} rx={2} fill={INK} />
          <rect x={-14} y={41} width={4} height={4} rx={1} fill={moving ? ORANGE : '#5A6276'} />
          <motion.rect x={-7} y={TROLLEY_Y} width={1.5} height={1} fill={INK} style={{ scaleY: cable, originY: 0 }} />
          <motion.rect x={5.5} y={TROLLEY_Y} width={1.5} height={1} fill={INK} style={{ scaleY: cable, originY: 0 }} />
        </motion.g>

        {/* hook block and the load hanging from it */}
        <motion.g style={{ x: tx, y: hy }}>
          <rect x={-10} y={0} width={20} height={10} rx={2} fill={ORANGE} />
          <path d="M0 10 V16 a3.5 3.5 0 1 1 -3.5 3.5" fill="none" stroke={INK} strokeWidth={2} />
        </motion.g>
        <motion.g style={{ x: tx, y: loadY }}>
          <motion.g style={{ rotate: sway, originX: 0.5, originY: 0 }}>
            <rect x={-CW / 2} y={0} width={CW} height={1} fill="none" />
            {holding && (
              <g>
                <line x1={0} y1={0} x2={-CW / 2 + 4} y2={HANG - 14} stroke={INK} strokeWidth={1.2} />
                <line x1={0} y1={0} x2={CW / 2 - 4} y2={HANG - 14} stroke={INK} strokeWidth={1.2} />
                <g transform={`translate(${-CW / 2} ${HANG - 14})`}>
                  <Carton mine />
                </g>
              </g>
            )}
          </motion.g>
        </motion.g>
      </svg>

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
      <div className="container-x grid items-center gap-10 lg:grid-cols-[1.1fr_1fr] lg:gap-16">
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
        <Reveal delay={0.1} className="w-full max-w-[520px] lg:justify-self-end">
          <CraneScene />
        </Reveal>
      </div>
    </section>
  );
}
