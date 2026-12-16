import { animate, motion, useInView, useMotionValue, useReducedMotion, useTransform, type MotionValue } from 'framer-motion';
import { ArrowRight, Cctv, Lightbulb, ShieldCheck } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Reveal } from './Reveal';

/* =========================================================================
   "Watched day and night": a small two-column section. Text on the left; on
   the right a flat warehouse where the sun and moon turn on one wheel, so the
   sky slowly loops from day to night: windows and the lamp light up, stars
   come out. Paused off screen and in hidden tabs; reduced motion shows night.
   ========================================================================= */

const LOOP = 20; // seconds for one full day
const ORANGE = '#FA6400';
const INK = '#0A1240';
const LIT = '#FFD89E';
const BASE = 330; // the warehouse stands here

// night amount 0 (midday) to 1 (midnight)
const N = [0, 0.1, 0.24, 0.42, 0.62, 1]; // midday, afternoon, golden hour, sunset, blue hour, midnight
const PAL = {
  sky: ['#D4E3F6', '#D9E3F2', '#F4D3B3', '#F2A98A', '#3A3B8E', '#0A1240'],
  far: ['#C0D0E5', '#C5D2E6', '#E9C2A6', '#DE927A', '#2F2F78', '#111947'],
  ground: ['#D3D9E1', '#D6DBE3', '#E2CBB8', '#D9A58E', '#34357A', '#182050'],
  wall: ['#FFFFFF', '#FFFFFF', '#FDF0E4', '#F9DCC8', '#4E4E98', '#283065'],
  clad: ['#E2E5EB', '#E2E5EB', '#F3DDCB', '#EEC4AB', '#43438C', '#222A5E'],
  line: ['#0A1240', '#0A1240', '#1E1A40', '#2A1B3A', '#141545', '#080C2A'],
  glass: ['#BED2EE', '#C3D5EE', '#F2D2B8', '#F0AE90', '#35367F', '#141A49'],
  fascia: ['#0022B5', '#0022B5', '#1B2BAA', '#2A2E9E', '#1A1E86', '#0F165F'],
  shutter: ['#D3D8E1', '#D3D8E1', '#EAD3C1', '#E3B9A2', '#3F3F86', '#20285A'],
  palm: ['#8590A8', '#8994AB', '#A88E86', '#9A6A62', '#22236A', '#090E2E'],
  fence: ['#8A94AA', '#8F98AC', '#AE9488', '#A47A6C', '#34367A', '#232A5A'],
} satisfies Record<string, string[]>;
type PalKey = keyof typeof PAL;
const PAL_KEYS = Object.keys(PAL) as PalKey[];

const STARS = Array.from({ length: 22 }, (_, i) => ({ x: (i * 173 + 31) % 640, y: 18 + ((i * 97) % 150), r: i % 4 === 0 ? 1.8 : 1.2 }));
const roofY = (x: number) => (x <= 400 ? 200 - ((x - 260) * 28) / 140 : 172 + ((x - 400) * 28) / 140);

function usePalette(n: MotionValue<number>) {
  const out = {} as Record<PalKey, MotionValue<string>>;
  // the key list never changes, so the hooks always run in the same order
  for (const k of PAL_KEYS) out[k] = useTransform(n, N, PAL[k]); // eslint-disable-line react-hooks/rules-of-hooks
  return out;
}

/** a window whose light comes on as night falls; `at` staggers the windows */
function Win({ x, y, w, h, n, at, c }: { x: number; y: number; w: number; h: number; n: MotionValue<number>; at: number; c: Record<PalKey, MotionValue<string>> }) {
  const lit = useTransform(n, [at, at + 0.06], [0, 1]);
  return (
    <g>
      <motion.rect x={x} y={y} width={w} height={h} strokeWidth={1.5} style={{ fill: c.glass, stroke: c.line }} />
      <motion.rect x={x + 1} y={y + 1} width={w - 2} height={h - 2} fill={LIT} style={{ opacity: lit }} />
    </g>
  );
}

function Scene() {
  const reduce = useReducedMotion();
  const uid = useId().replace(/:/g, '');
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref);
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const onVis = () => setVisible(document.visibilityState === 'visible');
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  // the sun and moon sit on opposite ends of one wheel that turns once a day
  const angle = useMotionValue(reduce ? 180 : 0);
  const running = !reduce && inView && visible;
  useEffect(() => {
    if (!running) return;
    const from = angle.get() % 360;
    const c = animate(angle, [from, from + 360], { duration: LOOP, ease: 'linear', repeat: Infinity });
    return () => c.stop();
  }, [running]);

  const n = useTransform(angle, (a) => (1 - Math.cos((a * Math.PI) / 180)) / 2);
  const c = usePalette(n);
  const sun = useTransform(n, [0, 0.12, 0.22, 0.32], ['#FFF2CC', '#FFE2A0', '#FFB062', ORANGE]);
  const stars = useTransform(n, [0.62, 0.9], [0, 1]);
  const lamp = useTransform(n, [0.56, 0.6, 0.62, 0.66], [0, 1, 0.4, 1]);

  return (
    <div ref={ref} className="overflow-hidden rounded-lg border border-ink-200">
      <svg viewBox="0 0 640 420" className={'dn block h-auto w-full' + (running ? '' : ' dn-paused')} role="img" aria-label="A warehouse with a guard house, lamp and fence, shown from day to night: the windows and the lamp light up after sunset.">
        <defs>
          <mask id={uid + '-moon'}>
            <circle r={22} fill="#fff" />
            <circle cx={9} cy={-7} r={19} fill="#000" />
          </mask>
        </defs>

        <motion.rect width={640} height={420} style={{ fill: c.sky }} />
        <motion.g style={{ opacity: stars }} fill="#fff">
          {STARS.map((s, i) => (
            <circle key={i} cx={s.x} cy={s.y} r={s.r} />
          ))}
        </motion.g>

        {/* the sun and moon wheel, turning around a point below the ground */}
        <g transform="translate(400 470)">
          <motion.g style={{ rotate: angle }}>
            <circle r={360} fill="none" />
            <g transform="translate(0 -340)">
              <motion.circle r={48} opacity={0.18} style={{ fill: sun }} />
              <motion.circle r={28} style={{ fill: sun }} />
            </g>
            <g transform="translate(0 340) rotate(180)">
              <circle r={40} fill="#F3EEDD" opacity={0.06} />
              <circle r={22} fill="#F3EEDD" mask={`url(#${uid}-moon)`} />
            </g>
          </motion.g>
        </g>

        {/* far dunes and the yard */}
        <motion.path d="M0 330 V300 C90 288 170 304 250 296 C340 287 430 306 520 294 C570 288 610 292 640 296 V330 Z" style={{ fill: c.far }} />
        <motion.rect y={BASE} width={640} height={90} style={{ fill: c.ground }} />
        <line x1={0} x2={640} y1={352} y2={352} stroke="#fff" strokeWidth={2} strokeDasharray="22 16" opacity={0.4} />

        {/* palm on the right */}
        <motion.g style={{ fill: c.palm }}>
          <path d="M590 372 Q600 300 594 246 L600 246 Q608 300 598 372 Z" />
          <g transform="translate(597 246)">
            {[-170, -140, -110, -80, -50, -20, 8, 165].map((a) => {
              const r = (a * Math.PI) / 180;
              const L = 54 - Math.abs(Math.sin(r)) * 10;
              const tx = L * Math.cos(r);
              const ty = L * Math.sin(r) + 0.42 * L * (1 - Math.abs(Math.sin(r)));
              const mx = (L / 2) * Math.cos(r);
              const my = (L / 2) * Math.sin(r);
              return <path key={a} d={`M0 0 Q${mx} ${my - 14} ${tx} ${ty} Q${mx} ${my - 3} 0 0 Z`} />;
            })}
          </g>
        </motion.g>

        {/* warehouse */}
        <motion.path d={`M260 ${BASE} V200 L400 172 L540 200 V${BASE} Z`} strokeWidth={2.5} strokeLinejoin="round" style={{ fill: c.wall, stroke: c.line }} />
        <motion.g strokeWidth={1.5} style={{ stroke: c.clad }}>
          {Array.from({ length: 13 }, (_, i) => 280 + i * 20).map((x) => (
            <line key={x} x1={x} x2={x} y1={roofY(x) + 12} y2={BASE - 1} />
          ))}
        </motion.g>
        <motion.path d="M254 198 L400 168 L546 198 V207 L400 177 L254 207 Z" style={{ fill: c.fascia }} />
        {[0, 1, 2, 3, 4].map((i) => (
          <Win key={i} x={284 + i * 50} y={214} w={32} h={14} n={n} at={0.55 + ((i * 3) % 5) * 0.025} c={c} />
        ))}
        <motion.rect x={300} y={256} width={84} height={74} style={{ fill: c.shutter }} />
        <motion.g strokeWidth={1.2} opacity={0.25} style={{ stroke: c.line }}>
          {Array.from({ length: 9 }, (_, i) => 263 + i * 7.5).map((y) => (
            <line key={y} x1={300} x2={384} y1={y} y2={y} />
          ))}
        </motion.g>
        <motion.rect x={300} y={256} width={84} height={74} fill="none" strokeWidth={2.5} style={{ stroke: c.line }} />
        <motion.rect x={296} y={249} width={92} height={8} rx={1.5} style={{ fill: c.line }} />
        <Win x={480} y={290} w={22} h={40} n={n} at={0.58} c={c} />
        {/* camera on the corner, recording */}
        <rect x={538} y={214} width={8} height={2.5} fill={INK} />
        <rect x={544} y={210} width={16} height={8} rx={1.5} fill={INK} transform="rotate(24 544 214)" />
        <circle cx={549} cy={206} r={2} fill={ORANGE} className="dn-blink" />

        {/* lamp post and its light */}
        <motion.g style={{ opacity: lamp }}>
          <path d="M196 196 L212 196 L262 372 L132 372 Z" fill={LIT} opacity={0.14} />
          <ellipse cx={200} cy={372} rx={70} ry={7} fill={LIT} opacity={0.24} />
        </motion.g>
        <motion.g style={{ fill: c.line }}>
          <rect x={174} y={186} width={5} height={186} />
          <rect x={186} y={182} width={26} height={9} rx={2} />
        </motion.g>
        <motion.path d="M176 194 Q176 186 186 186" fill="none" strokeWidth={3.5} style={{ stroke: c.line }} />
        <motion.rect x={190} y={190} width={18} height={3} rx={1} fill={LIT} style={{ opacity: lamp }} />

        {/* fence */}
        <motion.g style={{ fill: c.fence }}>
          <rect x={120} y={346} width={520} height={3} />
          <rect x={120} y={386} width={520} height={2.5} />
          {Array.from({ length: 11 }, (_, i) => 122 + i * 52).map((x) => (
            <rect key={x} x={x - 1.5} y={342} width={4} height={46} />
          ))}
        </motion.g>
        <g stroke="rgba(130,140,170,.45)" strokeWidth={1}>
          {Array.from({ length: 52 }, (_, i) => 120 + i * 10).map((x) => (
            <path key={x} d={`M${x} 349 l10 37 M${x + 10} 349 l-10 37`} />
          ))}
        </g>

        {/* gatehouse with the guard at the window */}
        <motion.rect x={24} y={318} width={84} height={70} strokeWidth={2.5} style={{ fill: c.wall, stroke: c.line }} />
        <motion.rect x={18} y={309} width={96} height={11} rx={2} style={{ fill: c.fascia }} />
        <Win x={38} y={332} w={50} h={26} n={n} at={0.52} c={c} />
        <motion.g style={{ fill: c.line }}>
          <circle cx={58} cy={344} r={5} />
          <path d="M50 358 Q58 348 66 358 Z" />
        </motion.g>
        <rect x={110} y={356} width={6} height={32} fill={INK} />
        {Array.from({ length: 4 }, (_, i) => (
          <rect key={i} x={116 + i * 13} y={360} width={13} height={6} fill={i % 2 ? '#fff' : ORANGE} stroke={INK} strokeWidth={0.8} />
        ))}
      </svg>
    </div>
  );
}

const POINTS = [
  { icon: ShieldCheck, t: 'Guards on site, day and night' },
  { icon: Cctv, t: 'CCTV inside and out, recorded' },
  { icon: Lightbulb, t: 'Floodlit yards and docks' },
];

export default function Watched() {
  return (
    <section className="section-y">
      <div className="container-x grid items-center gap-10 lg:grid-cols-[1fr_1.2fr] lg:gap-16">
        <Reveal>
          <h2 className="semi-wide section-h font-extrabold leading-[1.05]">
            Watched day
            <br />
            and night.
          </h2>
          <p className="mt-4 max-w-[42ch] text-[17px] leading-relaxed text-ink-500">Your stock is looked after whatever the hour. Every warehouse we list has guards, cameras and lighting in place.</p>
          <ul className="mt-6 space-y-3">
            {POINTS.map((pt) => (
              <li key={pt.t} className="flex items-center gap-3 text-[15px] font-medium text-ink-900">
                <pt.icon className="h-5 w-5 shrink-0 text-brand-600" />
                {pt.t}
              </li>
            ))}
          </ul>
          <Link to="/search" className="mt-7 inline-flex items-center gap-1.5 text-[15px] font-semibold text-brand-600 hover:text-brand-800">
            See warehouses <ArrowRight className="h-4 w-4" />
          </Link>
        </Reveal>
        <Reveal delay={0.1}>
          <Scene />
        </Reveal>
      </div>
    </section>
  );
}
