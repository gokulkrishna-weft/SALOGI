import {
  AnimatePresence,
  animate,
  motion,
  useInView,
  useMotionValue,
  useReducedMotion,
  useTransform,
  type MotionValue,
} from "framer-motion";
import {
  ArrowRight,
  CalendarCheck,
  CalendarPlus,
  PackageCheck,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { cn } from "../lib/format";
import { Reveal } from "./Reveal";

/* =========================================================================
   "Your space, held for your dates": text on the left; on the right a small
   flat drawing of a one-armed robot beside a dock conveyor and floor bays.
   Your bays are held (orange outlines); on the start date the arm picks your
   cartons off the conveyor, turns and sets them into your bays; the rental is
   extended; after the end date it takes them back to the conveyor. Other
   tenants' cartons never move. This is the proposal's stock-in, extension and
   stock-out by date. The first time it is seen the scene builds itself
   (floor, conveyor, stacks, pedestal, then the arm link by link) and the arm
   unfolds before its first job. Paused off screen and in hidden tabs; reduced
   motion shows your cartons in place and the arm at rest, with no build.
   ========================================================================= */

const INK = "#0A1240";
const BLUE = "#0022B5";
const ORANGE = "#FA6400";
const STEEL = "#AEB3C2";

const FLOOR = 200; // the floor line, in drawing units
const CW = 44; // carton width
const CH = 38; // carton height, pallet included
const BELT = 160; // top of the conveyor belt
const PICK = 60; // where cartons wait on the conveyor

// the arm: shoulder on the pedestal, upper arm and forearm lengths
const SX = 172;
const SY = 120;
const L1 = 82;
const L2 = 74;
// the gripper holds a carton this far below the wrist
const GRIP_Y = 12;
const TRAVEL = 62; // wrist height while carrying, clear of every stack
const REST = { x: SX + 56, y: 70 };
const PARK = { x: SX + 34, y: 96 }; // folded, before the arm first wakes up
const OPEN = CW / 2 + 5;
const CLOSED = CW / 2;

// other tenants' stacks: bay centre and how many high
const OTHERS = [
  { x: 348, n: 2 },
  { x: 402, n: 1 },
];
// your cartons, in the order the arm brings them in
const MINE = [
  { x: 240, level: 0 },
  { x: 294, level: 0 },
  { x: 240, level: 1 },
];
const bottomAt = (level: number) => FLOOR - level * CH; // a carton's bottom edge
const wristFor = (bottom: number) => bottom - CH - GRIP_Y; // wrist height that holds a carton there

type Ease = [number, number, number, number];
const SMOOTH: Ease = [0.65, 0, 0.35, 1];
const SOFT: Ease = [0.22, 1, 0.36, 1];

const PHASES = [
  "Space held for your dates",
  "Moving in on your start date",
  "Rental extended",
  "Moving out after your end date",
];

/**
 * Two-link arm in its own vertical plane: the wrist is `reach` out from the
 * shoulder and at height `y`. Returns the elbow offset in that plane, elbow up.
 * The plane is turned by `yaw` (0 faces right, 180 faces left) and drawn side on.
 */
function elbow(reach: number, y: number) {
  const dy = y - SY;
  const d = Math.min(
    Math.max(Math.hypot(reach, dy), L1 - L2 + 0.5),
    L1 + L2 - 0.5,
  );
  const a = Math.atan2(dy, reach);
  const b = Math.acos(
    Math.min(1, Math.max(-1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d))),
  );
  return { px: L1 * Math.cos(a - b), py: L1 * Math.sin(a - b) };
}
const facing = (yaw: number) => Math.cos((yaw * Math.PI) / 180);

/** a carton on its pallet, drawn with its top-left corner at (0, 0) */
function Carton({ mine }: { mine: boolean }) {
  const line = mine ? "rgba(250,100,0,.45)" : "rgba(255,255,255,.22)";
  return (
    <g>
      <rect
        width={CW}
        height={CH - 4}
        rx={2}
        fill={mine ? "#fff" : BLUE}
        stroke={mine ? STEEL : "none"}
      />
      <line x1={0} x2={CW} y1={(CH - 4) / 2} y2={(CH - 4) / 2} stroke={line} />
      <line x1={CW / 2} x2={CW / 2} y1={0} y2={CH - 4} stroke={line} />
      <rect
        x={3}
        y={CH - 3}
        width={CW - 6}
        height={3}
        rx={1}
        fill={mine ? ORANGE : STEEL}
      />
    </g>
  );
}

function ArmScene() {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref);
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const onVis = () => setVisible(document.visibilityState === "visible");
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);
  const running = !reduce && inView && visible;

  // the arm's pose: which way it faces, how far the wrist reaches, how high it is
  const introDone = useRef(!!reduce);
  const [built, setBuilt] = useState(!!reduce);
  const yaw = useMotionValue(0);
  const reach = useMotionValue((reduce ? REST.x : PARK.x) - SX);
  const wy = useMotionValue(reduce ? REST.y : PARK.y);
  const grip = useMotionValue(OPEN);
  const gripLeft = useTransform(grip, (g) => -g);

  const wx = useTransform(
    [yaw, reach],
    ([a, r]: number[]) => SX + r * facing(a),
  );
  const ex = useTransform(
    [yaw, reach, wy],
    ([a, r, y]: number[]) => SX + elbow(r, y).px * facing(a),
  );
  const ey = useTransform(
    [reach, wy],
    ([r, y]: number[]) => SY + elbow(r, y).py,
  );
  const upper = useTransform(
    [ex, ey],
    ([x, y]: number[]) => `M${SX} ${SY} L${x} ${y}`,
  );
  const fore = useTransform(
    [ex, ey, wx, wy],
    ([x, y, x2, y2]: number[]) => `M${x} ${y} L${x2} ${y2}`,
  );

  const [phase, setPhase] = useState(reduce ? 2 : 0);
  const [placed, setPlaced] = useState<number[]>(
    reduce ? MINE.map((_, i) => i) : [],
  );
  const [holding, setHolding] = useState(false);
  // the carton on the conveyor: riding in, set down by the arm, or riding out
  const [belt, setBelt] = useState<null | "in" | "sit" | "out">(null);
  const [working, setWorking] = useState(false);

  useEffect(() => {
    if (!running) return;
    let alive = true;
    const ctl: { stop: () => void }[] = [];
    const timers: number[] = [];
    const wait = (ms: number) =>
      new Promise<void>((r) => timers.push(window.setTimeout(r, ms)));
    const tween = (
      mv: MotionValue<number>,
      to: number,
      duration: number,
      ease: Ease,
    ) => {
      const c = animate(mv, to, { duration, ease });
      ctl.push(c);
      return c;
    };
    // move the wrist to (x, y); turns the arm round when the target is on the other side
    const move = async (x: number, y: number) => {
      const toYaw = x >= SX ? 0 : 180;
      const turn = Math.abs(toYaw - yaw.get()) > 1;
      const from = { x: SX + reach.get() * facing(yaw.get()), y: wy.get() };
      const vertical = !turn && Math.abs(x - from.x) < 1;
      const dur = turn ? 1.25 : 0.25 + Math.hypot(x - from.x, y - from.y) / 260;
      await Promise.all([
        tween(yaw, toYaw, dur, SMOOTH),
        tween(reach, Math.abs(x - SX), dur, SMOOTH),
        tween(wy, y, dur, vertical ? SOFT : SMOOTH),
      ]);
    };
    const close = () => tween(grip, CLOSED, 0.22, SOFT);
    const open = () => tween(grip, OPEN, 0.22, SOFT);

    (async () => {
      if (!introDone.current) {
        // first time seen: the scene builds itself, then the arm unfolds
        setBuilt(true);
        await wait(2300);
        if (!alive) return;
        await move(REST.x, REST.y);
        if (!alive) return;
        introDone.current = true;
      }
      await wait(700);
      while (alive) {
        // held for your dates, until the start date
        setPhase(0);
        await wait(1800);
        if (!alive) return;
        // start date: pick each carton off the conveyor and set it into your bay
        setPhase(1);
        setWorking(true);
        for (let i = 0; i < MINE.length; i++) {
          setBelt("in");
          await move(PICK, TRAVEL);
          await move(PICK, wristFor(BELT));
          await close();
          if (!alive) return;
          setBelt(null);
          setHolding(true);
          await move(PICK, TRAVEL);
          await move(MINE[i].x, TRAVEL);
          await move(MINE[i].x, wristFor(bottomAt(MINE[i].level)));
          await open();
          if (!alive) return;
          setHolding(false);
          setPlaced((p) => [...p, i]);
          await move(MINE[i].x, TRAVEL);
        }
        await move(REST.x, REST.y);
        if (!alive) return;
        setWorking(false);
        await wait(1600);
        // the rental is extended while the space is free
        setPhase(2);
        await wait(2600);
        if (!alive) return;
        // after the end date: back onto the conveyor, top carton first
        setPhase(3);
        setWorking(true);
        for (let i = MINE.length - 1; i >= 0; i--) {
          await move(MINE[i].x, TRAVEL);
          await move(MINE[i].x, wristFor(bottomAt(MINE[i].level)));
          await close();
          if (!alive) return;
          setPlaced((p) => p.filter((x) => x !== i));
          setHolding(true);
          await move(MINE[i].x, TRAVEL);
          await move(PICK, TRAVEL);
          await move(PICK, wristFor(BELT));
          await open();
          if (!alive) return;
          setHolding(false);
          setBelt("sit");
          await move(PICK, TRAVEL);
          setBelt("out");
          await wait(250);
        }
        await move(REST.x, REST.y);
        if (!alive) return;
        setWorking(false);
        await wait(1800);
      }
    })();
    return () => {
      alive = false;
      ctl.forEach((c) => c.stop());
      timers.forEach(clearTimeout);
      // start again cleanly next time it is seen
      setWorking(false);
      setHolding(false);
      setBelt(null);
      setPlaced([]);
      setPhase(0);
      const pose = introDone.current ? REST : PARK;
      yaw.set(0);
      reach.set(pose.x - SX);
      wy.set(pose.y);
      grip.set(OPEN);
    };
  }, [running]);

  // the build: each part comes in from `from` after `delay` seconds, once
  const build = (
    delay: number,
    from: Record<string, number>,
    duration = 0.45,
  ) => ({
    initial: reduce ? false : from,
    animate: built
      ? Object.fromEntries(
          Object.keys(from).map((k) => [k, k === "x" || k === "y" ? 0 : 1]),
        )
      : undefined,
    transition: { delay, duration, ease: SOFT },
  });

  // your bays: outlined while held for you and still empty
  const heldOutlines = MINE.map((m, i) => ({ ...m, i })).filter(
    (m) => phase < 3 && !placed.includes(m.i),
  );

  return (
    <div
      ref={ref}
      className="select-none rounded-lg border border-ink-200 bg-white p-4 sm:p-5"
    >
      {/* live status; the labels share one grid cell so the box never changes width */}
      <p className="inline-flex items-center gap-2.5 rounded-md border border-ink-200 px-3 py-1.5 text-[13px] text-ink-700 sm:text-[14px]">
        <span className="relative flex h-2 w-2">
          <motion.span
            className="absolute inset-0 rounded-full bg-accent-500"
            animate={
              working
                ? { scale: [1, 2.2], opacity: [0.6, 0] }
                : { scale: 1, opacity: 0 }
            }
            transition={
              working
                ? { duration: 1.2, repeat: Infinity, ease: "easeOut" }
                : { duration: 0.3 }
            }
          />
          <span
            className={cn(
              "relative h-2 w-2 rounded-full transition-colors duration-300",
              phase === 3 && !working ? "bg-ink-300" : "bg-accent-500",
            )}
          />
        </span>
        <span className="grid">
          {PHASES.map((label, i) => (
            <motion.span
              key={label}
              className="col-start-1 row-start-1"
              initial={false}
              animate={{
                opacity: phase === i ? 1 : 0,
                y: phase === i ? 0 : phase > i ? -4 : 4,
              }}
              transition={{ duration: 0.3 }}
              aria-hidden={phase !== i}
            >
              {label}
            </motion.span>
          ))}
        </span>
      </p>

      <svg
        viewBox="0 22 440 206"
        className="mt-3 block h-auto w-full"
        role="img"
        aria-label="A robot arm moves your cartons from the dock conveyor into your floor bays on your start date and back out after your end date."
      >
        {/* floor and bay markings */}
        <motion.rect
          x={0}
          y={FLOOR}
          width={440}
          height={3}
          fill={STEEL}
          style={{ originX: 0 }}
          {...build(0, { scaleX: 0 }, 0.7)}
        />
        {[...OTHERS.map((o) => o.x), 240, 294].map((x, i) => (
          <motion.g
            key={x}
            fill={ORANGE}
            {...build(0.3 + i * 0.06, { opacity: 0 })}
          >
            <rect x={x - CW / 2 - 3} y={FLOOR + 5} width={9} height={3} />
            <rect x={x + CW / 2 - 6} y={FLOOR + 5} width={9} height={3} />
          </motion.g>
        ))}

        {/* dock conveyor */}
        <motion.g {...build(0.2, { x: -40, opacity: 0 }, 0.6)}>
          <rect
            x={14}
            y={BELT + 8}
            width={5}
            height={FLOOR - BELT - 8}
            fill={STEEL}
          />
          <rect
            x={98}
            y={BELT + 8}
            width={5}
            height={FLOOR - BELT - 8}
            fill={STEEL}
          />
          <rect x={0} y={BELT} width={118} height={8} rx={4} fill={INK} />
          {Array.from({ length: 8 }, (_, k) => (
            <circle
              key={k}
              cx={10 + k * 14}
              cy={BELT + 4}
              r={1.6}
              fill="#5A6276"
            />
          ))}
          <text
            x={PICK}
            y={FLOOR + 20}
            textAnchor="middle"
            fontSize={11}
            fill="#5A6276"
            fontFamily="Archivo, system-ui, sans-serif"
          >
            Dock
          </text>
        </motion.g>

        {/* other tenants' stacks */}
        {OTHERS.map((o, j) =>
          Array.from({ length: o.n }, (_, k) => (
            <motion.g
              key={o.x + "-" + k}
              {...build(0.45 + j * 0.12 + k * 0.1, { y: -12, opacity: 0 })}
            >
              <g transform={`translate(${o.x - CW / 2} ${bottomAt(k) - CH})`}>
                <Carton mine={false} />
              </g>
            </motion.g>
          )),
        )}

        {/* your bays: held outlines, then your cartons */}
        {heldOutlines.map((m) => (
          <motion.rect
            key={"h" + m.i}
            {...build(0.75 + m.i * 0.08, { opacity: 0 })}
            x={m.x - CW / 2}
            y={bottomAt(m.level) - CH}
            width={CW}
            height={CH - 1}
            rx={2}
            fill="none"
            stroke={ORANGE}
            strokeDasharray="4 3"
          />
        ))}
        {MINE.map((m, i) =>
          placed.includes(i) ? (
            <g
              key={"m" + i}
              transform={`translate(${m.x - CW / 2} ${bottomAt(m.level) - CH})`}
            >
              <Carton mine />
            </g>
          ) : null,
        )}

        {/* a carton on the conveyor: rides in from the left, rides out to the left */}
        <AnimatePresence>
          {belt && (
            <motion.g
              key="belt"
              initial={belt === "in" ? { x: -50, opacity: 0 } : false}
              animate={
                belt === "out" ? { x: -50, opacity: 0 } : { x: 0, opacity: 1 }
              }
              exit={{ opacity: 0, transition: { duration: 0 } }}
              transition={{ duration: 0.5, ease: SOFT }}
            >
              <g transform={`translate(${PICK - CW / 2} ${BELT - CH})`}>
                <Carton mine />
              </g>
            </motion.g>
          )}
        </AnimatePresence>

        {/* pedestal */}
        <g fill={INK}>
          <motion.path
            d={`M${SX - 24} ${FLOOR} L${SX - 18} ${FLOOR - 12} H${SX + 18} L${SX + 24} ${FLOOR} Z`}
            {...build(0.6, { y: -14, opacity: 0 })}
          />
          <motion.rect
            x={SX - 9}
            y={SY + 4}
            width={18}
            height={FLOOR - SY - 14}
            style={{ originY: 1 }}
            {...build(0.85, { scaleY: 0 }, 0.4)}
          />
          <motion.circle
            cx={SX}
            cy={SY}
            r={13}
            {...build(1.15, { scale: 0 }, 0.3)}
          />
        </g>

        {/* the arm */}
        <motion.path
          d={upper}
          stroke={INK}
          strokeWidth={13}
          strokeLinecap="round"
          fill="none"
          {...build(1.3, { pathLength: 0, opacity: 0 }, 0.4)}
        />
        <motion.path
          d={fore}
          stroke={INK}
          strokeWidth={9}
          strokeLinecap="round"
          fill="none"
          {...build(1.65, { pathLength: 0, opacity: 0 }, 0.35)}
        />
        <motion.g
          {...build(1.2, { scale: 0 }, 0.3)}
          style={{ originX: 0.5, originY: 0.5 }}
        >
          <circle cx={SX} cy={SY} r={5} fill={ORANGE} />
          <circle cx={SX} cy={SY} r={2} fill="#fff" />
        </motion.g>
        <motion.g style={{ x: ex, y: ey }}>
          <motion.g {...build(1.6, { scale: 0 }, 0.3)}>
            <circle r={8} fill={INK} />
            <circle r={4.5} fill={ORANGE} />
            <circle r={1.8} fill="#fff" />
          </motion.g>
        </motion.g>

        {/* wrist, gripper and the carton it holds */}
        <motion.g style={{ x: wx, y: wy }}>
          {holding && (
            <g transform={`translate(${-CW / 2} ${GRIP_Y})`}>
              <Carton mine />
            </g>
          )}
          <motion.g {...build(1.95, { y: -8, opacity: 0 }, 0.35)}>
            <circle r={5.5} fill={INK} />
            <rect x={-3} y={0} width={6} height={8} fill={INK} />
            <rect
              x={-OPEN - 4}
              y={6}
              width={(OPEN + 4) * 2}
              height={4}
              rx={1}
              fill={INK}
            />
            <motion.g style={{ x: grip }}>
              <rect x={0} y={8} width={4} height={18} fill={INK} />
              <rect x={0} y={22} width={4} height={4} fill={ORANGE} />
            </motion.g>
            <motion.g style={{ x: gripLeft }}>
              <rect x={-4} y={8} width={4} height={18} fill={INK} />
              <rect x={-4} y={22} width={4} height={4} fill={ORANGE} />
            </motion.g>
          </motion.g>
        </motion.g>
      </svg>

      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-[13px] text-ink-500">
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
  {
    icon: CalendarCheck,
    t: "Held when you pay",
    d: "Once you pay, the space comes off the owner’s list for your dates.",
  },
  {
    icon: PackageCheck,
    t: "Moved in on your start date",
    d: "Your pallets go into the space set aside for you, ready from day one.",
  },
  {
    icon: CalendarPlus,
    t: "Extend, or move out",
    d: "Extend while the space is still free. After your end date it is released.",
  },
];

export default function HeldForYourDates() {
  return (
    <section className="border-y border-ink-200 bg-white py-12 sm:py-14 lg:py-16">
      <div className="container-x grid items-center gap-8 lg:grid-cols-[1fr_440px] lg:gap-14">
        <Reveal>
          <h2 className="semi-wide text-[30px] font-extrabold leading-[1.05] sm:text-[36px]">
            Your space,
            <br />
            held for your dates.
          </h2>
          <p className="mt-3 max-w-[46ch] text-[16px] leading-relaxed text-ink-500">
            Every booking is tied to your dates in the owner’s inventory, so the
            space you book is kept for you.
          </p>
          <ul className="mt-6 space-y-4">
            {STEPS.map((s) => (
              <li key={s.t} className="flex gap-3.5">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-md border border-ink-200 bg-ink-50 text-brand-600">
                  <s.icon className="h-[18px] w-[18px]" />
                </span>
                <span>
                  <span className="block text-[15px] font-semibold text-ink-900">
                    {s.t}
                  </span>
                  <span className="mt-0.5 block max-w-[54ch] text-[14px] leading-relaxed text-ink-500">
                    {s.d}
                  </span>
                </span>
              </li>
            ))}
          </ul>
          <Link
            to="/search"
            className="mt-6 inline-flex items-center gap-1.5 text-[15px] font-semibold text-brand-600 hover:text-brand-800"
          >
            Find space <ArrowRight className="h-4 w-4" />
          </Link>
        </Reveal>
        <Reveal
          delay={0.1}
          className="w-full max-w-[440px] lg:justify-self-end"
        >
          <ArmScene />
        </Reveal>
      </div>
    </section>
  );
}
