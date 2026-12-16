import { animate, easeIn, easeOut, motion, useInView, useMotionValue, useMotionValueEvent, useReducedMotion, useScroll, useSpring, useTransform, type MotionValue } from 'framer-motion';
import { Moon, Sun, Sunrise, Sunset } from 'lucide-react';
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { cn } from '../lib/format';

/* =========================================================================
   "Watched day and night": one day at a warehouse we list, told by scrolling.
   The scene pins under the navbar while the page scrolls through it. The sky
   moves from morning to night in flat colour: a truck is checked in at the
   gate, a dock door opens at midday, lights come on at dusk, and at night the
   cameras sweep and a guard walks the fence. Reduced motion: no pinning, the
   four times of day are buttons.
   ========================================================================= */

const W = 1600; // drawing size in its own units
const H = 900;
const BASE = 600; // buildings stand here
const TRUCK_Y = 668; // truck wheels touch the yard here
const YARD = 728; // people and lamp posts in the yard
const FENCE = 740;
const NAV = 72; // fixed navbar height
const LIT = '#FFD89E';
const ORANGE = '#FA6400';
const INK = '#0A1240';

// time of day: 0 is morning, 1 is late night
const T = [0, 0.25, 0.46, 0.555, 0.6, 0.64, 0.76, 1]; // morning, midday, late afternoon, golden hour, sunset, blue hour, night, late night
const PAL = {
  sky: ['#E4EBF4', '#D4E3F6', '#D9E3F2', '#F4D3B3', '#F2A98A', '#3A3B8E', '#141D55', '#0A1240'],
  far: ['#CBD5E3', '#C0D0E5', '#C5D2E6', '#E9C2A6', '#DE927A', '#2F2F78', '#192260', '#111947'],
  shed: ['#B9C5D7', '#AFC0D8', '#B4C4DB', '#DDB298', '#CC7F68', '#28296C', '#151E57', '#0E1543'],
  ground: ['#D6DBE2', '#D3D9E1', '#D6DBE3', '#E2CBB8', '#D9A58E', '#34357A', '#222A5F', '#182050'],
  pave: ['#C8CED7', '#C5CCD6', '#C9CFD9', '#D6BCA8', '#C9937D', '#2D2E6E', '#1C2456', '#141B47'],
  wall: ['#FFFFFF', '#FFFFFF', '#FFFFFF', '#FDF0E4', '#F9DCC8', '#4E4E98', '#2E366E', '#283065'],
  clad: ['#E2E5EB', '#E2E5EB', '#E2E5EB', '#F3DDCB', '#EEC4AB', '#43438C', '#283068', '#222A5E'],
  shutter: ['#D3D8E1', '#D3D8E1', '#D3D8E1', '#EAD3C1', '#E3B9A2', '#3F3F86', '#252D63', '#20285A'],
  line: ['#0A1240', '#0A1240', '#0A1240', '#1E1A40', '#2A1B3A', '#141545', '#0B1033', '#080C2A'],
  glass: ['#C9D8EE', '#BED2EE', '#C3D5EE', '#F2D2B8', '#F0AE90', '#35367F', '#1A2157', '#141A49'],
  fascia: ['#0022B5', '#0022B5', '#0022B5', '#1B2BAA', '#2A2E9E', '#1A1E86', '#121A6C', '#0F165F'],
  palm: ['#8C96AB', '#8590A8', '#8994AB', '#A88E86', '#9A6A62', '#22236A', '#0D1339', '#090E2E'],
  fence: ['#8F98AC', '#8A94AA', '#8F98AC', '#AE9488', '#A47A6C', '#34367A', '#2A3266', '#232A5A'],
  cloud: ['#FFFFFF', '#FFFFFF', '#FFFFFF', '#FDEBDD', '#FBD0BB', '#4D4C99', '#1E2861', '#18204F'],
  person: ['#0A1240', '#0A1240', '#0A1240', '#1E1A40', '#2A1B3A', '#2A2B70', '#3A4480', '#3A4480'],
} satisfies Record<string, string[]>;
type PalKey = keyof typeof PAL;
const PAL_KEYS = Object.keys(PAL) as PalKey[];

const STAGES = [
  { label: 'Morning', icon: Sunrise, at: 0.12, title: 'Every truck checked in', text: 'Guards log each driver and vehicle before the barrier lifts.' },
  { label: 'Midday', icon: Sun, at: 0.38, title: 'Halls kept as cool as you booked', text: 'Air-conditioned and chilled halls hold their temperature through the summer.' },
  { label: 'Evening', icon: Sunset, at: 0.64, title: 'Lights on across the yard', text: 'Floodlit docks and yards, so late deliveries unload safely.' },
  { label: 'Night', icon: Moon, at: 0.9, title: 'Guards patrol, cameras record', text: 'Night guards walk the fence and CCTV covers every corner.' },
];
const BOUNDS = [0, 0.25, 0.5, 0.75, 1];
const stageOf = (v: number) => (v < 0.25 ? 0 : v < 0.5 ? 1 : v < 0.75 ? 2 : 3);

// each light is on between its two times of day
const LIGHTS = {
  gate: [0.57, 9], head: [0.5, 9], lamp1: [0.6, 9], lamp2: [0.632, 9],
  pack0: [0.61, 9], pack1: [0.622, 9], pack2: [0.642, 9],
  hi0: [0.618, 9], hi1: [0.6, 9], hi2: [0.63, 9], hi3: [0.608, 9], hi4: [0.638, 9], hi5: [0.612, 9], hi6: [0.626, 9],
  of0: [0.565, 0.86], of1: [0.578, 0.9], of2: [0.586, 9], of3: [0.572, 0.88], of4: [0.592, 0.93], door: [0.575, 9],
} satisfies Record<string, [number, number]>;
type LightKey = keyof typeof LIGHTS;
const LIGHT_KEYS = Object.keys(LIGHTS) as LightKey[];
const lightsAt = (v: number) => LIGHT_KEYS.map((k) => (v >= LIGHTS[k][0] && v < LIGHTS[k][1] ? '1' : '0')).join('');

// stars; the ones behind the paragraph only show on phones, where the paragraph is hidden
const STARS = Array.from({ length: 64 }, (_, i) => ({ x: (i * 397 + 83) % W, y: 24 + ((i * 233) % 420), r: i % 5 === 0 ? 2.2 : i % 2 ? 1.2 : 1.6, d: (i % 7) * 0.45 })).map((st) => ({ ...st, phoneOnly: st.x < 680 && st.y > 200 }));
const CLOUDS = [
  { x: 1240, y: 272, s: 1, dur: 46, delay: 0 },
  { x: 1450, y: 318, s: 0.65, dur: 38, delay: -12 },
  { x: 780, y: 262, s: 0.8, dur: 54, delay: -30 },
  { x: 250, y: 196, s: 0.7, dur: 42, delay: -20, phoneOnly: true }, // would sit behind the paragraph on wider screens
];
const roofY = (x: number) => (x <= 1020 ? 400 - ((x - 700) * 48) / 320 : 352 + ((x - 1020) * 48) / 320);
const PATROL = [372, 664];
const FLICK = [0, 1, 0.35, 1]; // lamps flicker once as they switch on
const FLICK_TIMES = [0, 0.2, 0.4, 1];

function usePalette(p: MotionValue<number>) {
  const out = {} as Record<PalKey, MotionValue<string>>;
  // the key list never changes, so the hooks always run in the same order
  for (const k of PAL_KEYS) out[k] = useTransform(p, T, PAL[k]); // eslint-disable-line react-hooks/rules-of-hooks
  return out;
}

const Cloud = () => <path d="M0 0 H160 A22 22 0 0 0 138 -22 A34 34 0 0 0 78 -38 A26 26 0 0 0 30 -24 A24 24 0 0 0 0 0 Z" />;

function Palm({ x, base, h, fill }: { x: number; base: number; h: number; fill: MotionValue<string> }) {
  const fronds = [-172, -146, -120, -96, -70, -44, -16, 10, 168];
  return (
    <motion.g style={{ fill }}>
      <path d={`M${x - 5} ${base} Q${x + 10} ${base - h / 2} ${x + 2} ${base - h} L${x + 9} ${base - h} Q${x + 18} ${base - h / 2} ${x + 5} ${base} Z`} />
      <g transform={`translate(${x + 5} ${base - h})`}>
        {fronds.map((a) => {
          const r = (a * Math.PI) / 180;
          const L = 74 - Math.abs(Math.sin(r)) * 14;
          const tx = L * Math.cos(r);
          const ty = L * Math.sin(r) + 0.42 * L * (1 - Math.abs(Math.sin(r)));
          const mx = (L / 2) * Math.cos(r);
          const my = (L / 2) * Math.sin(r);
          return <path key={a} d={`M0 0 Q${mx} ${my - 20} ${tx} ${ty} Q${mx} ${my - 4} 0 0 Z`} />;
        })}
        <circle r={7} />
      </g>
    </motion.g>
  );
}

/** a figure standing at (x, base), facing right; vest is the torso colour */
function Person({ vest, body, band, legsMoving, children }: { vest: string; body: MotionValue<string>; band?: boolean; legsMoving?: boolean; children?: ReactNode }) {
  return (
    <g>
      <motion.g style={{ fill: body }}>
        <rect x={-5} y={-22} width={4} height={22} className={legsMoving ? 'dn-step' : undefined} />
        <rect x={1} y={-22} width={4} height={22} className={legsMoving ? 'dn-step dn-step-b' : undefined} />
        <circle cx={0} cy={-52} r={6} />
      </motion.g>
      <rect x={-7} y={-45} width={14} height={25} rx={4} fill={vest} />
      {band && <rect x={-7} y={-35} width={14} height={2.5} fill="#fff" opacity={0.85} />}
      {children}
    </g>
  );
}

function Camera({ x, y, dir, angle, cone }: { x: number; y: number; dir: 1 | -1; angle: number; cone: MotionValue<number> }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${dir} 1)`}>
      <g transform={`rotate(${angle})`}>
        <motion.g style={{ opacity: cone }}>
          <g className="dn-sweep">
            <path d="M0 0 L230 -36 L230 36 Z" fill="#D5E1FF" opacity={0.13} />
          </g>
        </motion.g>
        <rect x={-4} y={-5} width={22} height={10} rx={2} fill={INK} />
        <circle cx={17} cy={0} r={2.5} fill="#5A6276" />
      </g>
      <rect x={-10} y={-1.5} width={10} height={3} fill={INK} />
      <circle cx={-2} cy={-7} r={2.2} fill={ORANGE} className="dn-blink" />
    </g>
  );
}

function Lamp({ x, on, line, reduce }: { x: number; on: boolean; line: MotionValue<string>; reduce: boolean | null }) {
  const top = YARD - 250;
  const flick = reduce ? { duration: 0 } : { duration: 0.5, times: FLICK_TIMES };
  return (
    <g>
      <motion.g initial={false} animate={{ opacity: on ? FLICK : 0 }} transition={on ? flick : { duration: 0.3 }}>
        <path d={`M${x + 30} ${top + 9} L${x + 50} ${top + 9} L${x + 130} ${YARD} L${x - 50} ${YARD} Z`} fill={LIT} opacity={0.13} />
        <ellipse cx={x + 40} cy={YARD} rx={96} ry={10} fill={LIT} opacity={0.24} />
      </motion.g>
      <motion.g style={{ fill: line }}>
        <rect x={x - 3} y={top} width={6} height={YARD - top} />
        <rect x={x - 7} y={YARD - 6} width={14} height={6} />
      </motion.g>
      <motion.path d={`M${x} ${top + 8} Q${x} ${top} ${x + 12} ${top} H${x + 30}`} fill="none" strokeWidth={4} style={{ stroke: line }} />
      <motion.rect x={x + 26} y={top - 3} width={28} height={10} rx={2} style={{ fill: line }} />
      <motion.rect x={x + 29} y={top + 6} width={22} height={3.5} rx={1} initial={false} animate={{ fill: on ? LIT : '#5A6276' }} transition={{ duration: on ? 0.15 : 0.3 }} />
    </g>
  );
}

/** a window: glass that follows the sky, and a warm light that switches on */
function Win({ x, y, w, h, on, glass, line }: { x: number; y: number; w: number; h: number; on: boolean; glass: MotionValue<string>; line: MotionValue<string> }) {
  return (
    <g>
      <motion.rect x={x} y={y} width={w} height={h} style={{ fill: glass, stroke: line }} strokeWidth={2} />
      <motion.rect x={x + 1} y={y + 1} width={w - 2} height={h - 2} fill={LIT} initial={false} animate={{ opacity: on ? 1 : 0 }} transition={{ duration: 0.45 }} />
    </g>
  );
}

function Wheel({ x, rot }: { x: number; rot: MotionValue<number> }) {
  return (
    <g transform={`translate(${x} -15)`}>
      <motion.g style={{ rotate: rot }}>
        <circle r={15} fill={INK} />
        <circle r={6.5} fill="#9AA2B5" />
        <path d="M-11 0 H11 M0 -11 V11" stroke="#9AA2B5" strokeWidth={2} />
      </motion.g>
    </g>
  );
}

function Seg({ p, from, to }: { p: MotionValue<number>; from: number; to: number }) {
  const scaleX = useTransform(p, [from, to], [0, 1]);
  return (
    <span className="block h-[3px] overflow-hidden rounded-full bg-ink-100">
      <motion.span className="block h-full origin-left bg-accent-500" style={{ scaleX }} />
    </span>
  );
}

export default function DayNight() {
  const reduce = useReducedMotion();
  const uid = useId().replace(/:/g, '');
  const outer = useRef<HTMLElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  /* ---- the drawing fills the panel with its fence line just above the card; the pavement runs on
     under the card. On narrow screens it is wider than the panel and the camera pans with the story ---- */
  const card = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0, card: 0 });
  useLayoutEffect(() => {
    const el = panel.current;
    if (!el || !card.current) return;
    const read = () => setSize({ w: el.clientWidth, h: el.clientHeight, card: card.current?.offsetHeight ?? 0 });
    const ro = new ResizeObserver(read);
    ro.observe(el);
    ro.observe(card.current);
    return () => ro.disconnect();
  }, []);
  const above = size.h - size.card; // room above the card
  const s = size.w ? Math.max(size.w / W, above / (FENCE + 12)) : 0;
  const svgTop = above - (FENCE + 12) * s;
  const over = Math.max(0, W * s - size.w);

  /* ---- progress through the pinned scroll: 0 morning, 1 night ---- */
  const raw = useMotionValue(reduce ? 0.9 : 0);
  const measure = () => {
    if (reduce || !outer.current || !panel.current) return;
    const r = outer.current.getBoundingClientRect();
    const run = r.height - panel.current.offsetHeight;
    if (run > 0) raw.set(Math.min(1, Math.max(0, (NAV - r.top) / run)));
  };
  const { scrollY } = useScroll();
  useMotionValueEvent(scrollY, 'change', measure);
  useEffect(() => {
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [reduce]);
  const smooth = useSpring(raw, { stiffness: 150, damping: 30, mass: 0.7, restDelta: 0.0005 });
  const p = reduce ? raw : smooth;

  const [lights, setLights] = useState(() => lightsAt(p.get()));
  const [stage, setStage] = useState(() => stageOf(p.get()));
  useMotionValueEvent(p, 'change', (v) => {
    const l = lightsAt(v);
    setLights((o) => (o === l ? o : l));
    const st = stageOf(v);
    setStage((o) => (o === st ? o : st));
  });
  const on = (k: LightKey) => lights[LIGHT_KEYS.indexOf(k)] === '1';

  // where the camera looks on narrow screens, following the story
  const focusX = useTransform(p, [0, 0.12, 0.22, 0.32, 0.46, 0.56, 0.6, 0.68, 0.85, 1], [420, 520, 640, 1120, 1200, 1380, 1300, 600, 470, 600]);
  const panX = useMotionValue(0);
  const geo = useRef({ s, over, w: size.w });
  geo.current = { s, over, w: size.w };
  const pan = (fx: number) => panX.set(-Math.min(geo.current.over, Math.max(0, fx * geo.current.s - geo.current.w / 2)));
  useMotionValueEvent(focusX, 'change', pan);
  useEffect(() => pan(focusX.get()), [s, over, size.w]);

  /* ---- pause the loops off screen and in hidden tabs ---- */
  const inView = useInView(panel);
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const onVis = () => setVisible(document.visibilityState === 'visible');
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);
  const running = !reduce && inView && visible;

  /* ---- the night guard walks the fence ---- */
  const night = stage === 3;
  const gx = useMotionValue(PATROL[0]);
  const [face, setFace] = useState<1 | -1>(1);
  const [walking, setWalking] = useState(false);
  useEffect(() => {
    if (!running || !night) return;
    let alive = true;
    const ctl: { stop: () => void }[] = [];
    const timers: number[] = [];
    const wait = (ms: number) => new Promise<void>((r) => timers.push(window.setTimeout(r, ms)));
    const walk = async (to: number) => {
      setFace(to > gx.get() ? 1 : -1);
      setWalking(true);
      const c = animate(gx, to, { duration: Math.abs(to - gx.get()) / 46, ease: [0.3, 0, 0.7, 1] });
      ctl.push(c);
      await c;
      setWalking(false);
    };
    (async () => {
      await wait(500);
      while (alive) {
        await walk(gx.get() < (PATROL[0] + PATROL[1]) / 2 ? PATROL[1] : PATROL[0]);
        if (!alive) return;
        await wait(1800);
      }
    })();
    return () => {
      alive = false;
      ctl.forEach((c) => c.stop());
      timers.forEach(clearTimeout);
      setWalking(false);
    };
  }, [running, night]);

  /* ---- everything driven by the time of day ---- */
  const c = usePalette(p);
  // the sun rises behind the palm by the dock, crosses over the hall and sets behind the palm on the right
  const SUN_T = [0, 0.15, 0.31, 0.46, 0.555, 0.6, 0.625];
  const sunX = useTransform(p, SUN_T, [650, 820, 1060, 1320, 1530, 1566, 1580]);
  const sunY = useTransform(p, SUN_T, [520, 330, 250, 300, 466, 560, 640]);
  const sunFill = useTransform(p, [0, 0.2, 0.45, 0.555, 0.6], ['#FFE2A0', '#FFF2CC', '#FFE7B0', '#FFB062', '#FA6400']);
  const moonX = useTransform(p, [0.62, 1], [900, 800]);
  const moonY = useTransform(p, [0.62, 1], [520, 272]);
  const moonOp = useTransform(p, [0.62, 0.7], [0, 1]);
  const starOp = useTransform(p, [0.66, 0.82], [0, 1]);
  const cloudOp = useTransform(p, [0.6, 0.8], [1, 0.75]);
  const birdX = useTransform(p, [0, 0.24], [780, 1320]);
  const birdY = useTransform(p, [0, 0.24], [300, 210]);
  const birdOp = useTransform(p, [0.17, 0.24], [1, 0]);
  const heat = useTransform(p, [0.24, 0.3, 0.44, 0.5], [0, 1, 1, 0]);
  const truckX = useTransform(p, [0, 0.03, 0.2, 0.52, 0.63], [-90, -90, 696, 696, -90], { ease: [(t) => t, easeOut, (t) => t, easeIn] });
  const wheelRot = useTransform(truckX, (x) => (x / (2 * Math.PI * 15)) * 360);
  const barrier = useTransform(truckX, (r) => -84 * Math.min(1, Math.max(0, (r - 50) / 60)) * Math.min(1, Math.max(0, (650 - r) / 60)));
  const shutterY = useTransform(p, [0.22, 0.3, 0.5, 0.58], [0, -120, -120, 0]);
  const worker = useTransform(p, [0.27, 0.31, 0.49, 0.53], [0, 1, 1, 0]);
  const dayGuard = useTransform(p, [0.5, 0.56], [1, 0]);
  const nightGuard = useTransform(p, [0.75, 0.8], [0, 1]);
  const cones = useTransform(p, [0.68, 0.76], [0, 1]);
  const headColor = useTransform(p, [0, 0.61, 0.64, 1], [INK, INK, '#FFFFFF', '#FFFFFF']);
  const paraColor = useTransform(p, [0, 0.61, 0.64, 1], ['#5A6276', '#5A6276', '#C3C8E4', '#C3C8E4']);

  const go = (i: number) => {
    const target = STAGES[i].at;
    if (reduce) return raw.set(target);
    const o = outer.current;
    const pn = panel.current;
    if (!o || !pn) return;
    const r = o.getBoundingClientRect();
    window.scrollTo({ top: window.scrollY + r.top - NAV + target * (r.height - pn.offsetHeight), behavior: 'smooth' });
  };

  const hiWindows = ['hi0', 'hi1', 'hi2', 'hi3', 'hi4', 'hi5', 'hi6'] as const;
  const office: { x: number; y: number; k: LightKey }[] = [
    { x: 1356, y: 474, k: 'of0' }, { x: 1404, y: 474, k: 'of1' }, { x: 1452, y: 474, k: 'of2' },
    { x: 1356, y: 528, k: 'of3' }, { x: 1404, y: 528, k: 'of4' },
  ];

  return (
    <section
      ref={outer}
      aria-labelledby={uid + '-h'}
      className={cn('relative', !reduce && 'h-[calc(100svh_-_134px_+_170vh)] min-h-[calc(500px_+_170vh)] md:h-[calc(100svh_-_72px_+_170vh)]')}
    >
      <div
        ref={panel}
        className={cn('top-[72px] h-[calc(100svh_-_134px)] min-h-[500px] overflow-hidden md:h-[calc(100svh_-_72px)]', reduce ? 'relative' : 'sticky')}
      >
        <motion.div className="absolute inset-0" style={{ backgroundColor: c.sky }} />

        {s > 0 && (
          <motion.svg
            viewBox={`0 0 ${W} ${H}`}
            width={W * s}
            height={H * s}
            overflow="visible"
            style={{ x: panX, top: svgTop }}
            className={cn('dn absolute left-0 block max-w-none select-none', !running && 'dn-paused')}
            role="img"
            aria-label="A warehouse yard through one day: a truck is checked in at the gate in the morning, a dock door opens at midday, floodlights come on in the evening and a guard patrols at night."
          >
            <defs>
              <mask id={uid + '-moon'}>
                <circle r={30} fill="#fff" />
                <circle cx={12} cy={-9} r={26} fill="#000" />
              </mask>
              <pattern id={uid + '-mesh'} width={12} height={12} patternUnits="userSpaceOnUse">
                <path d="M0 0 L12 12 M12 0 L0 12" stroke="rgba(130,140,170,.5)" strokeWidth={1} />
              </pattern>
              <clipPath id={uid + '-door'}>
                <rect x={1080} y={470} width={120} height={130} />
              </clipPath>
            </defs>

            {/* sky, stars, moon, sun, clouds, birds */}
            <motion.rect width={W} height={H} style={{ fill: c.sky }} />
            <motion.g style={{ opacity: starOp }}>
              {STARS.map((st, i) => (
                <circle key={i} cx={st.x} cy={st.y} r={st.r} fill="#fff" className={cn(i % 3 === 0 && 'dn-twinkle', st.phoneOnly && 'sm:hidden')} style={{ animationDelay: st.d + 's' }} />
              ))}
            </motion.g>
            <motion.g style={{ x: moonX, y: moonY, opacity: moonOp }}>
              <circle r={52} fill="#F3EEDD" opacity={0.05} />
              <circle r={30} fill="#F3EEDD" mask={`url(#${uid}-moon)`} />
            </motion.g>
            <motion.g style={{ x: sunX, y: sunY }}>
              <motion.circle r={66} opacity={0.18} style={{ fill: sunFill }} />
              <motion.circle r={40} style={{ fill: sunFill }} />
            </motion.g>
            <motion.g style={{ opacity: cloudOp, fill: c.cloud }}>
              {CLOUDS.map((cl) => (
                <g key={cl.x} transform={`translate(${cl.x} ${cl.y}) scale(${cl.s})`} className={cl.phoneOnly ? 'sm:hidden' : undefined}>
                  <g className="dn-drift" style={{ animationDuration: cl.dur + 's', animationDelay: cl.delay + 's' }}>
                    <Cloud />
                  </g>
                </g>
              ))}
            </motion.g>
            <motion.g style={{ x: birdX, y: birdY, opacity: birdOp }}>
              {[[0, 0], [26, 10], [50, -6], [74, 12]].map(([bx, by], i) => (
                <g key={i} transform={`translate(${bx} ${by})`}>
                  <path className="dn-flap" style={{ animationDelay: i * 0.13 + 's' }} d="M-9 -4 Q-4 -7 0 0 Q4 -7 9 -4" fill="none" stroke="#5A6276" strokeWidth={2} strokeLinecap="round" />
                </g>
              ))}
            </motion.g>

            {/* far dunes and sheds */}
            <motion.path d="M0 600 V556 C140 536 260 560 380 548 C520 534 640 566 800 552 C980 536 1100 520 1260 540 C1400 556 1500 534 1600 540 V600 Z" style={{ fill: c.far }} />
            <motion.g style={{ fill: c.shed }}>
              <path d="M210 600 V570 L250 560 L290 570 V600 Z" />
              <rect x={290} y={578} width={120} height={22} />
              <path d="M430 600 V574 L480 564 L530 574 V600 Z" />
              <rect x={1500} y={572} width={100} height={28} />
            </motion.g>

            {/* yard and pavement */}
            <motion.rect y={BASE} width={W} height={FENCE - BASE} style={{ fill: c.ground }} />
            <motion.rect y={FENCE} width={W} height={H - FENCE + 900} style={{ fill: c.pave }} />
            <motion.line x1={0} x2={W} y1={FENCE + 2} y2={FENCE + 2} strokeWidth={2} opacity={0.35} style={{ stroke: c.line }} />

            <line x1={0} x2={W} y1={652} y2={652} stroke="#fff" strokeWidth={3} strokeDasharray="34 26" opacity={0.45} />

            <Palm x={22} base={FENCE} h={200} fill={c.palm} />
            <Palm x={1548} base={712} h={176} fill={c.palm} />

            {/* main hall */}
            <motion.path d="M700 600 V400 L1020 352 L1340 400 V600 Z" strokeWidth={3} strokeLinejoin="round" style={{ fill: c.wall, stroke: c.line }} />
            <motion.g strokeWidth={2} style={{ stroke: c.clad }}>
              {Array.from({ length: 31 }, (_, i) => 720 + i * 20).map((x) => (
                <line key={x} x1={x} x2={x} y1={roofY(x) + 16} y2={598} />
              ))}
            </motion.g>
            <motion.path d="M692 398 L1020 340 L1348 398 V412 L1020 354 L692 412 Z" style={{ fill: c.fascia }} />
            {hiWindows.map((k, i) => (
              <Win key={k} x={752 + i * 80} y={420} w={56} h={20} on={on(k)} glass={c.glass} line={c.line} />
            ))}

            {/* dock on the left wall: canopy, seal and a floodlight */}
            <motion.rect x={660} y={494} width={44} height={8} style={{ fill: c.line }} />
            <rect x={690} y={506} width={12} height={94} fill="#1B1F3A" />

            {/* door A opens at midday: racks inside, a forklift at work */}
            <g clipPath={`url(#${uid}-door)`}>
              <rect x={1080} y={470} width={120} height={130} fill="#E3E8F0" />
              <rect x={1080} y={470} width={120} height={130} fill="#0A1240" opacity={0.04} />
              {[1092, 1186].map((x) => (
                <rect key={x} x={x} y={476} width={3} height={124} fill="#868DA0" />
              ))}
              {[
                [1098, 494, '#0022B5'], [1124, 494, '#fff'], [1150, 494, '#0022B5'],
                [1098, 532, '#fff'], [1124, 532, '#0022B5'], [1158, 532, '#0022B5'],
              ].map(([x, y, f], i) => (
                <rect key={i} x={x as number} y={y as number} width={24} height={30} rx={1.5} fill={f as string} stroke={f === '#fff' ? '#AEB3C2' : 'none'} />
              ))}
              {[524, 562].map((y) => (
                <rect key={y} x={1086} y={y} width={108} height={5} fill={ORANGE} />
              ))}
              <g className="dn-fork">
                <g transform="translate(1104 600)">
                  <rect x={0} y={-24} width={30} height={16} rx={2} fill="#0022B5" />
                  <rect x={24} y={-32} width={8} height={24} rx={1.5} fill="#0022B5" />
                  <rect x={-3} y={-44} width={3} height={42} fill={INK} />
                  <rect x={-22} y={-4} width={22} height={2.5} fill={INK} />
                  <circle cx={8} cy={-5} r={5} fill={INK} />
                  <circle cx={25} cy={-5} r={5} fill={INK} />
                </g>
              </g>
              <motion.g style={{ y: shutterY }}>
                <motion.rect x={1080} y={470} width={120} height={130} style={{ fill: c.shutter }} />
                <motion.g strokeWidth={1.5} style={{ stroke: c.line }} opacity={0.22}>
                  {Array.from({ length: 16 }, (_, i) => 478 + i * 8).map((y) => (
                    <line key={y} x1={1080} x2={1200} y1={y} y2={y} />
                  ))}
                </motion.g>
              </motion.g>
            </g>
            <motion.rect x={1080} y={470} width={120} height={130} fill="none" strokeWidth={3} style={{ stroke: c.line }} />
            <motion.rect x={1074} y={460} width={132} height={11} rx={2} style={{ fill: c.line }} />
            <rect x={1078} y={586} width={8} height={14} fill="#1B1F3A" />
            <rect x={1194} y={586} width={8} height={14} fill="#1B1F3A" />

            {/* personnel door */}
            <motion.rect x={1262} y={540} width={32} height={60} strokeWidth={2.5} style={{ fill: c.glass, stroke: c.line }} />
            <motion.rect x={1263} y={541} width={30} height={58} fill={LIT} initial={false} animate={{ opacity: on('door') ? 0.9 : 0 }} transition={{ duration: 0.45 }} />

            {/* office block with AC units on the roof */}
            <motion.rect x={1340} y={450} width={160} height={150} strokeWidth={3} style={{ fill: c.wall, stroke: c.line }} />
            <motion.rect x={1336} y={444} width={168} height={12} style={{ fill: c.fascia }} />
            {office.map((o) => (
              <Win key={o.k} x={o.x} y={o.y} w={34} h={32} on={on(o.k)} glass={c.glass} line={c.line} />
            ))}
            <Win x={1452} y={528} w={34} h={72} on={on('of2')} glass={c.glass} line={c.line} />
            {[1362, 1424].map((x) => (
              <g key={x}>
                <motion.rect x={x} y={412} width={50} height={32} rx={3} strokeWidth={2.5} style={{ fill: c.wall, stroke: c.line }} />
                <g transform={`translate(${x + 17} 428)`}>
                  <motion.circle r={11} fill="none" strokeWidth={2} style={{ stroke: c.line }} />
                  <g className="dn-spin">
                    <motion.path d="M0 -9 L3 0 L0 9 L-3 0 Z M-9 0 L0 -3 L9 0 L0 3 Z" style={{ fill: c.line }} />
                  </g>
                </g>
                <motion.g strokeWidth={1.5} style={{ stroke: c.line }}>
                  {[36, 40, 44].map((d) => (
                    <line key={d} x1={x + d} x2={x + d} y1={419} y2={437} />
                  ))}
                </motion.g>
              </g>
            ))}

            {/* floodlights on the building: fixtures and their light */}
            {[
              { k: 'pack0' as const, x: 676, y: 486, cx: 676, spill: 'M668 492 L692 492 L742 600 L610 600 Z' },
              { k: 'pack1' as const, x: 1132, y: 450, cx: 1138, spill: 'M1124 456 L1148 456 L1214 600 L1062 600 Z' },
              { k: 'pack2' as const, x: 1270, y: 526, cx: 1275, spill: 'M1264 532 L1284 532 L1318 600 L1232 600 Z' },
            ].map((f) => (
              <g key={f.k}>
                <motion.g initial={false} animate={{ opacity: on(f.k) ? 1 : 0 }} transition={{ duration: 0.4 }}>
                  <path d={f.spill} fill={LIT} opacity={0.16} />
                  <ellipse cx={f.cx} cy={603} rx={70} ry={6} fill={LIT} opacity={0.22} />
                </motion.g>
                <motion.rect x={f.x} y={f.y} width={16} height={7} rx={1.5} style={{ fill: c.line }} />
                <motion.rect x={f.x + 2} y={f.y + 6} width={12} height={2.5} initial={false} animate={{ fill: on(f.k) ? LIT : '#5A6276' }} />
              </g>
            ))}

            {/* worker at the open door */}
            <g transform="translate(1222 600)">
              <motion.g style={{ opacity: worker }}>
                <Person vest={ORANGE} body={c.person} band />
              </motion.g>
            </g>

            {/* heat rising from the yard at midday */}
            <motion.g style={{ opacity: heat }} fill="none" stroke="#E9B58E" strokeWidth={2} strokeLinecap="round">
              {[800, 1010, 1240, 1430].map((x, i) => (
                <g key={x} transform={`translate(${x} 700)`}>
                  <path className="dn-rise" style={{ animationDelay: i * 0.5 + 's' }} d="M0 0 q-5 -7 0 -14 q5 -7 0 -14 q-5 -7 0 -14" />
                </g>
              ))}
            </motion.g>

            <Palm x={612} base={712} h={190} fill={c.palm} />

            {/* the truck: reverses in through the gate in the morning, leaves at dusk */}
            <motion.g style={{ x: truckX, y: TRUCK_Y }}>
              <motion.path d="M-268 -42 L-268 -34 L-430 -4 L-430 -74 Z" fill={LIT} initial={false} animate={{ opacity: on('head') ? 0.24 : 0 }} />
              <motion.rect x={-206} y={-128} width={206} height={100} rx={3} strokeWidth={3} style={{ fill: c.wall, stroke: c.line }} />
              <rect x={-204} y={-52} width={202} height={7} fill={ORANGE} />
              <motion.line x1={-6} x2={-6} y1={-126} y2={-30} strokeWidth={2} style={{ stroke: c.line }} />
              <motion.rect x={-262} y={-30} width={262} height={8} style={{ fill: c.line }} />
              <motion.path d="M-214 -104 H-246 Q-256 -104 -260 -94 L-270 -64 V-24 H-214 Z" strokeWidth={2} style={{ fill: c.fascia, stroke: c.line }} />
              <motion.path d="M-232 -96 H-248 L-258 -68 H-232 Z" style={{ fill: c.glass }} />
              <motion.rect x={-273} y={-44} width={6} height={9} rx={1} initial={false} animate={{ fill: on('head') ? LIT : '#E6E8ED' }} />
              <Wheel x={-242} rot={wheelRot} />
              <Wheel x={-64} rot={wheelRot} />
              <Wheel x={-31} rot={wheelRot} />
            </motion.g>

            <Lamp x={430} on={on('lamp1')} line={c.line} reduce={reduce} />
            <Lamp x={940} on={on('lamp2')} line={c.line} reduce={reduce} />

            {/* cameras: blink all day, sweep the yard at night */}
            <Camera x={700} y={424} dir={-1} angle={28} cone={cones} />
            <Camera x={1500} y={470} dir={1} angle={30} cone={cones} />
            <Camera x={150} y={648} dir={1} angle={14} cone={cones} />

            {/* night guard with a torch */}
            <motion.g style={{ x: gx, y: YARD, opacity: nightGuard }}>
              <g transform={`scale(${face} 1)`}>
                <path d="M13 -36 L13 -31 L120 0 L44 0 Z" fill={LIT} opacity={0.26} />
                <Person vest="#0022B5" body={c.person} band legsMoving={walking && running}>
                  <rect x={4} y={-38} width={10} height={4} rx={1.5} fill={INK} />
                  <path d="M-7 -58 H6 L9 -55 H-7 Z" fill={INK} />
                </Person>
              </g>
            </motion.g>

            {/* fence */}
            <rect x={344} y={680} width={W - 344} height={58} fill={`url(#${uid}-mesh)`} />
            <motion.g style={{ fill: c.fence }}>
              <rect x={344} y={678} width={W - 344} height={4} />
              <rect x={344} y={734} width={W - 344} height={3} />
              {Array.from({ length: 19 }, (_, i) => 344 + i * 70).map((x) => (
                <rect key={x} x={x - 2} y={672} width={5} height={68} />
              ))}
            </motion.g>

            {/* gatehouse, guard at the window, barrier */}
            <motion.rect x={40} y={652} width={110} height={88} strokeWidth={3} style={{ fill: c.wall, stroke: c.line }} />
            <motion.rect x={32} y={640} width={126} height={14} rx={2} style={{ fill: c.fascia }} />
            <Win x={56} y={668} w={64} h={32} on={on('gate')} glass={c.glass} line={c.line} />
            <motion.g style={{ fill: c.person }}>
              <circle cx={82} cy={683} r={6} />
              <path d="M72 700 Q82 688 92 700 Z" />
            </motion.g>
            <motion.rect x={158} y={700} width={8} height={40} style={{ fill: c.line }} />
            <motion.rect x={330} y={714} width={6} height={26} style={{ fill: c.line }} />
            <g transform="translate(162 708)">
              <motion.g style={{ rotate: barrier, originX: 0, originY: 0.5 }}>
                <rect x={-16} y={-6} width={16} height={12} rx={1} fill={INK} />
                {Array.from({ length: 8 }, (_, i) => (
                  <rect key={i} x={i * 21.5} y={-4} width={21.5} height={8} fill={i % 2 ? '#fff' : ORANGE} />
                ))}
                <rect x={0} y={-4} width={172} height={8} fill="none" stroke={INK} strokeWidth={1.2} />
              </motion.g>
              <motion.circle r={5} style={{ fill: c.line }} />
            </g>

            {/* day guard by the barrier with a clipboard */}
            <g transform={`translate(196 ${FENCE})`}>
            <motion.g style={{ opacity: dayGuard }}>
              <Person vest="#0022B5" body={c.person} band>
                <rect x={5} y={-42} width={9} height={12} rx={1} fill="#fff" stroke={INK} strokeWidth={1.5} />
                <path d="M-7 -58 H6 L9 -55 H-7 Z" fill={INK} />
              </Person>
            </motion.g>
            </g>
          </motion.svg>
        )}

        {/* heading in the sky */}
        <div className="container-x relative pt-[clamp(20px,5vh,56px)]">
          <motion.h2 id={uid + '-h'} style={{ color: headColor }} className="semi-wide section-h max-w-[13ch] font-extrabold leading-[1.05]">
            Watched day and night.
          </motion.h2>
          <motion.p style={{ color: paraColor }} className="mt-3 hidden max-w-[40ch] text-[17px] leading-relaxed sm:block">
            Every warehouse we list keeps guards on site, cameras recording and alarms armed, whatever the hour.
          </motion.p>
        </div>

        {/* the four times of day */}
        <div ref={card} className="absolute inset-x-0 bottom-0 pb-[clamp(12px,3vh,28px)]">
          <div className="container-x">
            {/* desktop: all four, the current one bright */}
            <div className="hidden overflow-hidden rounded-lg border border-ink-200 bg-white lg:block">
              <div className="h-[3px] bg-ink-100">
                <motion.div className="h-full origin-left bg-accent-500" style={{ scaleX: p }} />
              </div>
              <div className="grid grid-cols-4 divide-x divide-ink-200">
                {STAGES.map((st, i) => (
                  <button
                    key={st.label}
                    type="button"
                    onClick={() => go(i)}
                    aria-current={stage === i ? 'step' : undefined}
                    className={cn('px-5 py-4 text-left transition-opacity duration-300 hover:opacity-100', stage === i ? 'opacity-100' : 'opacity-45')}
                  >
                    <span className="flex items-center gap-2 text-[13px] font-semibold text-ink-500">
                      <st.icon className={cn('h-4 w-4', stage === i && 'text-accent-500')} />
                      {st.label}
                    </span>
                    <span className="mt-1.5 block text-[15px] font-semibold text-ink-900">{st.title}</span>
                    <span className="mt-1 block text-[13px] leading-relaxed text-ink-500">{st.text}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* phones and tablets: the current one, with progress */}
            <div className="rounded-lg border border-ink-200 bg-white px-4 pb-4 pt-3.5 lg:hidden">
              <div className="grid grid-cols-4 gap-2">
                {STAGES.map((st, i) => (
                  <button key={st.label} type="button" onClick={() => go(i)} aria-current={stage === i ? 'step' : undefined} className="text-left">
                    <Seg p={p} from={BOUNDS[i]} to={BOUNDS[i + 1]} />
                    <span className={cn('mt-1.5 block text-[12px] font-semibold transition-colors', stage === i ? 'text-ink-900' : 'text-ink-400')}>{st.label}</span>
                  </button>
                ))}
              </div>
              <div className="mt-2 grid">
                {STAGES.map((st, i) => (
                  <div key={st.label} className={cn('[grid-area:1/1] transition-opacity duration-300', stage === i ? 'opacity-100' : 'pointer-events-none opacity-0')}>
                    <p className="text-[15px] font-semibold text-ink-900">{st.title}</p>
                    <p className="mt-0.5 text-[13px] leading-snug text-ink-500">{st.text}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
