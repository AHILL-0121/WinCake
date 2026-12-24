"use client";

import { animate, motion, useMotionValue, useReducedMotion, useSpring } from "framer-motion";
import { useCallback, useEffect, useRef, useState } from "react";
import type { MascotMood } from "@/lib/config";

const INK = "#3B2621";
const CHERRY = "#C8243F";
const CONFETTI = [CHERRY, "#5E8C4A", INK, "#E7B98E", "#FFFFFF"];

export type CrumbActionName =
  | "hop" | "bounce" | "nod" | "wiggle" | "tilt" | "spin" | "backflip" | "flinch" | "shrug"
  | "cheer" | "yum" | "wink" | "dizzy" | "cherrypop" | "tongue" | "wow" | "wake" | "poke";

export type CrumbAction = { name: CrumbActionName; n: number };

/** Fire one-off reactions: `const [act, fire] = useCrumbAction(); <Crumb action={act} />; fire("cheer")`. */
export function useCrumbAction() {
  const [action, setAction] = useState<CrumbAction>({ name: "hop", n: 0 });
  const fire = useCallback((name: CrumbActionName) => setAction((p) => ({ name, n: p.n + 1 })), []);
  return [action, fire] as const;
}

type Face = MascotMood | "wow" | "tongue" | "wink" | "dizzy" | "oops" | "yum" | "meh";

const LABEL: Record<MascotMood, string> = {
  sleepy: "Crumb the cupcake, asleep",
  curious: "Crumb the cupcake, curious",
  happy: "Crumb the cupcake, happy",
  overjoyed: "Crumb the cupcake, overjoyed",
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const pick = <T,>(xs: readonly T[]) => xs[Math.floor(Math.random() * xs.length)];
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

type Particle = { id: number; kind: "confetti" | "heart"; dx: number; dy: number; rot: number; color: string };

export function Crumb({
  mood,
  size = 120,
  action,
  gaze,
  cherry = CHERRY,
  interactive,
}: {
  mood: MascotMood;
  size?: number;
  action?: CrumbAction;
  /** Look somewhere on purpose (for example down at a text field). Overrides cursor tracking. */
  gaze?: "down" | "up" | "left" | "right" | null;
  cherry?: string;
  /** Tap or press Enter to poke Crumb. Defaults to on for sizes of 64 and up. */
  interactive?: boolean;
}) {
  const reduce = useReducedMotion();
  const canPoke = interactive ?? size >= 64;

  const svgRef = useRef<SVGSVGElement>(null);
  const hopRef = useRef<SVGGElement>(null);
  const spinRef = useRef<SVGGElement>(null);
  const breatheRef = useRef<SVGGElement>(null);
  const cherryRef = useRef<SVGGElement>(null);
  const shadowRef = useRef<SVGEllipseElement>(null);

  const [override, setOverride] = useState<Face | null>(null);
  const [blink, setBlink] = useState(false);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const [particles, setParticles] = useState<Particle[]>([]);
  const runId = useRef(0);
  const busy = useRef(false);
  const lastPoke = useRef<CrumbActionName | null>(null);
  const pid = useRef(0);

  const gx = useSpring(useMotionValue(0), { stiffness: 180, damping: 18 });
  const gy = useSpring(useMotionValue(0), { stiffness: 180, damping: 18 });

  const face: Face = override ?? mood;

  /* ---- gaze: follow the cursor, or look where told ---- */
  useEffect(() => {
    if (reduce) return;
    if (gaze) {
      gx.set(gaze === "left" ? -3 : gaze === "right" ? 3 : 0);
      gy.set(gaze === "down" ? 3 : gaze === "up" ? -3 : 0);
      return;
    }
    let raf = 0;
    const onMove = (e: PointerEvent) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const r = svgRef.current?.getBoundingClientRect();
        if (!r) return;
        const dx = e.clientX - (r.left + r.width / 2);
        const dy = e.clientY - (r.top + r.height / 2);
        const d = Math.hypot(dx, dy) || 1;
        const k = Math.min(1, d / 260);
        gx.set((dx / d) * 3 * k);
        gy.set((dy / d) * 3 * k);
      });
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => { window.removeEventListener("pointermove", onMove); cancelAnimationFrame(raf); };
  }, [gaze, reduce, gx, gy]);

  /* ---- blinking ---- */
  useEffect(() => {
    if (reduce) return;
    let t: ReturnType<typeof setTimeout>;
    const loop = () => {
      t = setTimeout(() => { setBlink(true); setTimeout(() => setBlink(false), 130); loop(); }, rnd(2500, 5500));
    };
    loop();
    return () => clearTimeout(t);
  }, [reduce]);

  /* ---- breathing ---- */
  useEffect(() => {
    if (reduce || !breatheRef.current) return;
    const slow = mood === "sleepy";
    const c = animate(breatheRef.current, { scaleY: [1, slow ? 1.035 : 1.025, 1], scaleX: [1, slow ? 0.99 : 0.992, 1] }, { duration: slow ? 3.4 : 2.4, repeat: Infinity, ease: "easeInOut" });
    return () => c.stop();
  }, [mood, reduce]);

  /* ---- helpers for sequences ---- */
  const A = (el: Element | null, kf: object, opts: object = {}) => (el ? animate(el, kf as never, opts as never) : Promise.resolve());

  const showFace = useCallback(async (f: Face, ms: number) => {
    setOverride(f);
    const id = runId.current;
    await sleep(ms);
    if (runId.current === id) setOverride(null);
  }, []);

  const burst = useCallback((kind: Particle["kind"], n: number) => {
    const fresh: Particle[] = Array.from({ length: n }, () => ({
      id: ++pid.current,
      kind,
      dx: kind === "heart" ? rnd(-22, 22) : rnd(-48, 48),
      dy: kind === "heart" ? rnd(-48, -26) : rnd(-62, -18),
      rot: rnd(-240, 240),
      color: kind === "heart" ? CHERRY : pick(CONFETTI),
    }));
    setParticles((p) => [...p, ...fresh]);
    setTimeout(() => setParticles((p) => p.filter((x) => !fresh.includes(x))), 1400);
  }, []);

  const hopOnce = useCallback(async (h: number) => {
    void A(shadowRef.current, { scale: 0.7, opacity: 0.6 }, { duration: 0.17 });
    await A(hopRef.current, { y: -h, scaleX: 0.92, scaleY: 1.1 }, { duration: 0.17, ease: "easeOut" });
    void A(shadowRef.current, { scale: 1, opacity: 1 }, { duration: 0.15 });
    await A(hopRef.current, { y: 0, scaleX: 1.12, scaleY: 0.86 }, { duration: 0.15, ease: "easeIn" });
    await A(hopRef.current, { scaleX: 1, scaleY: 1 }, { type: "spring", stiffness: 600, damping: 10 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const run = useCallback(async (name: CrumbActionName) => {
    // Reduced motion: change the face only, no movement or particles.
    if (reduce) {
      const f: Partial<Record<CrumbActionName, Face>> = { cheer: "overjoyed", yum: "yum", wink: "wink", dizzy: "dizzy", flinch: "oops", shrug: "meh", wow: "wow", wake: "wow", tongue: "tongue", poke: "tongue", hop: "happy", backflip: "overjoyed", spin: "tongue", cherrypop: "wow" };
      const ff = f[name];
      if (ff) void showFace(ff, 900);
      return;
    }
    const me = ++runId.current;
    const live = () => runId.current === me;
    busy.current = true;
    // reset to a clean pose
    await Promise.all([
      A(hopRef.current, { y: 0, x: 0, scaleX: 1, scaleY: 1, rotate: 0 }, { duration: 0 }),
      A(spinRef.current, { rotate: 0, scaleX: 1, x: 0 }, { duration: 0 }),
      A(cherryRef.current, { y: 0, rotate: 0 }, { duration: 0 }),
    ]);
    setOverride(null);
    try {
      switch (name) {
        case "hop": void showFace("happy", 700); await hopOnce(18); break;
        case "bounce":
          await A(hopRef.current, { scaleY: 0.9, scaleX: 1.07 }, { duration: 0.07 });
          await A(hopRef.current, { scaleY: 1, scaleX: 1 }, { type: "spring", stiffness: 700, damping: 9 });
          break;
        case "nod": await A(hopRef.current, { y: [0, 4, 0, 4, 0], scaleY: [1, 0.93, 1, 0.93, 1] }, { duration: 0.5 }); break;
        case "wiggle": await A(spinRef.current, { rotate: [0, -9, 9, -7, 7, 0] }, { duration: 0.55 }); break;
        case "tilt":
          void showFace("curious", 900);
          await A(spinRef.current, { rotate: -12 }, { duration: 0.18 });
          await sleep(450);
          if (live()) await A(spinRef.current, { rotate: 0 }, { type: "spring", stiffness: 300, damping: 12 });
          break;
        case "spin": {
          void showFace("tongue", 1000);
          const p = A(spinRef.current, { scaleX: [1, 0.05, -1, 0.05, 1, 0.05, -1, 0.05, 1] }, { duration: 0.95 });
          await hopOnce(24);
          await p;
          break;
        }
        case "backflip": {
          void showFace("wow", 450);
          const p = A(spinRef.current, { rotate: -360 }, { duration: 0.75, ease: "easeInOut" });
          void A(hopRef.current, { y: -34 }, { duration: 0.35, ease: "easeOut" });
          await sleep(350);
          await A(hopRef.current, { y: 0, scaleX: 1.12, scaleY: 0.86 }, { duration: 0.3, ease: "easeIn" });
          await p;
          await A(spinRef.current, { rotate: 0 }, { duration: 0 });
          burst("confetti", 10);
          void showFace("overjoyed", 900);
          await A(hopRef.current, { scaleX: 1, scaleY: 1 }, { type: "spring", stiffness: 600, damping: 9 });
          break;
        }
        case "flinch":
          void showFace("oops", 1200);
          await A(hopRef.current, { scaleX: 0.84, scaleY: 1.12, y: -3 }, { duration: 0.08 });
          void A(spinRef.current, { x: [0, -3, 3, -3, 3, 0] }, { duration: 0.4 });
          await A(hopRef.current, { scaleX: 1, scaleY: 1, y: 0 }, { type: "spring", stiffness: 700, damping: 6 });
          break;
        case "shrug":
          void showFace("meh", 1100);
          await A(spinRef.current, { rotate: [0, 10, -10, 0] }, { duration: 0.9 });
          break;
        case "cheer":
          void showFace("overjoyed", 1500);
          burst("confetti", 22);
          void A(spinRef.current, { rotate: [0, -6, 6, -6, 0] }, { duration: 0.8 });
          await hopOnce(22);
          if (live()) await hopOnce(16);
          break;
        case "yum":
          void showFace("yum", 1400);
          burst("heart", 3);
          await A(hopRef.current, { scaleY: [1, 1.08, 1, 1.08, 1], scaleX: [1, 0.96, 1, 0.96, 1] }, { duration: 0.8 });
          break;
        case "wink": void showFace("wink", 900); await hopOnce(8); break;
        case "dizzy":
          void showFace("dizzy", 1600);
          await A(spinRef.current, { rotate: [0, 10, -10, 8, -8, 4, 0] }, { duration: 1.3 });
          break;
        case "cherrypop":
          void showFace("wow", 700);
          await A(cherryRef.current, { y: -44, rotate: 360 }, { duration: 0.35, ease: "easeOut" });
          await A(cherryRef.current, { y: 0, rotate: 720 }, { duration: 0.3, ease: "easeIn" });
          await A(cherryRef.current, { rotate: 0 }, { duration: 0 });
          await A(hopRef.current, { scaleY: [1, 0.9, 1] }, { duration: 0.2 });
          void showFace("happy", 600);
          break;
        case "tongue":
          void showFace("tongue", 1200);
          await A(spinRef.current, { rotate: [0, -6, 6, -4, 4, 0] }, { duration: 0.6 });
          break;
        case "wow":
          void showFace("wow", 1000);
          await A(hopRef.current, { scaleX: 1.1, scaleY: 1.1 }, { duration: 0.12 });
          await A(hopRef.current, { scaleX: 1, scaleY: 1 }, { type: "spring", stiffness: 400, damping: 10 });
          break;
        case "wake":
          void showFace("wow", 800);
          await hopOnce(14);
          break;
        case "poke": {
          const options: CrumbActionName[] = ["spin", "tongue", "cherrypop", "dizzy", "wink", "wiggle", "yum", "backflip"];
          let next = pick(options);
          if (next === lastPoke.current) next = pick(options.filter((o) => o !== lastPoke.current));
          lastPoke.current = next;
          busy.current = false;
          void run(next);
          return;
        }
      }
    } finally {
      if (live()) busy.current = false;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduce, showFace, burst, hopOnce]);

  /* ---- external actions ---- */
  const lastN = useRef(action?.n ?? 0);
  useEffect(() => {
    if (action && action.n !== lastN.current) {
      lastN.current = action.n;
      void run(action.name);
    }
  }, [action, run]);

  /* ---- waking up / perking up when the mood changes ---- */
  const prevMood = useRef(mood);
  useEffect(() => {
    const prev = prevMood.current;
    prevMood.current = mood;
    if (prev === mood) return;
    if (prev === "sleepy") void run("wake");
    else if (mood === "overjoyed") void run("cheer");
    else if (mood === "happy" && prev === "curious") void run("hop");
  }, [mood, run]);

  /* ---- goofy idle behaviour ---- */
  useEffect(() => {
    if (reduce) return;
    let t: ReturnType<typeof setTimeout>;
    const loop = () => {
      t = setTimeout(() => {
        if (!busy.current && document.visibilityState === "visible" && (svgRef.current?.getClientRects().length ?? 0) > 0) {
          void run(mood === "sleepy" ? "wiggle" : pick(["wiggle", "tilt", "tongue", "hop", "wink", "nod"] as const));
        }
        loop();
      }, rnd(6500, 12000));
    };
    loop();
    return () => clearTimeout(t);
  }, [mood, reduce, run]);

  const open = !blink;
  const cherryColor = cherry === "#FBE3D6" ? CHERRY : cherry;

  const svg = (
    <svg
      ref={svgRef}
      width={size}
      height={size}
      viewBox="-8 -10 116 112"
      role="img"
      aria-label={LABEL[mood]}
      style={{ overflow: "visible", display: "block" }}
    >
      <ellipse ref={shadowRef} cx="50" cy="91" rx="28" ry="3.2" fill={INK} opacity=".14" style={{ transformBox: "fill-box", transformOrigin: "center" }} />
      <g ref={hopRef} style={{ transformBox: "fill-box", transformOrigin: "50% 100%" }}>
        <g ref={spinRef} style={{ transformBox: "fill-box", transformOrigin: "50% 62%" }}>
          <g ref={breatheRef} style={{ transformBox: "fill-box", transformOrigin: "50% 100%" }}>
            {/* liner */}
            <path d="M22 52 L30 88 H70 L78 52Z" fill="#E7B98E" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
            <path d="M38 56 V86 M50 56 V86 M62 56 V86" stroke={INK} strokeWidth="2" opacity=".35" />
            {/* frosting */}
            <path d="M16 54 C10 38 24 28 34 30 C36 18 64 18 66 30 C78 28 90 40 84 54Z" fill="#fff" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
            {/* cherry */}
            <g ref={cherryRef} style={{ transformBox: "fill-box", transformOrigin: "center" }}>
              <circle cx="50" cy="16" r="6" fill={cherryColor} stroke={INK} strokeWidth="3" style={{ transition: "fill .25s" }} />
            </g>
            <FaceArt face={face} open={open} gx={gx} gy={gy} />
            {mounted && mood === "sleepy" && !override && !reduce && <Zs />}
          </g>
        </g>
      </g>
      {particles.map((p) => <Bit key={p.id} p={p} />)}
    </svg>
  );

  if (!canPoke) return svg;
  return (
    <button
      type="button"
      onClick={() => void run("poke")}
      aria-label="Poke Crumb"
      style={{ background: "none", border: 0, padding: 0, cursor: "pointer", lineHeight: 0, borderRadius: 16 }}
    >
      {svg}
    </button>
  );
}

/* ------------------------------------------------------------------ */

function Eye({ cx, cy = 43, r = 4.5, gx, gy }: { cx: number; cy?: number; r?: number; gx: ReturnType<typeof useSpring>; gy: ReturnType<typeof useSpring> }) {
  return (
    <motion.g style={{ x: gx, y: gy }}>
      <circle cx={cx} cy={cy} r={r} fill={INK} />
      <circle cx={cx + 1.6} cy={cy - 1.8} r={Math.max(1.2, r / 3)} fill="#fff" />
    </motion.g>
  );
}

function FaceArt({ face, open, gx, gy }: { face: Face; open: boolean; gx: ReturnType<typeof useSpring>; gy: ReturnType<typeof useSpring> }) {
  const line = { fill: "none", stroke: INK, strokeWidth: 3, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  const blush = (
    <>
      <circle cx="28" cy="52" r="4" fill={CHERRY} opacity=".35" />
      <circle cx="72" cy="52" r="4" fill={CHERRY} opacity=".35" />
    </>
  );
  const blinkable = (el: React.ReactNode) => (
    <g style={{ transformBox: "fill-box", transformOrigin: "center", transform: open ? "scaleY(1)" : "scaleY(.12)", transition: "transform .06s" }}>{el}</g>
  );
  switch (face) {
    case "sleepy":
      return (
        <>
          <path d="M32 44 q6 5 12 0 M56 44 q6 5 12 0" {...line} />
          <circle cx="50" cy="52" r="3" fill={INK} />
        </>
      );
    case "curious":
      return (
        <>
          {blinkable(<><Eye cx={38} r={5} gx={gx} gy={gy} /><Eye cx={62} r={5} gx={gx} gy={gy} /></>)}
          <ellipse cx="50" cy="55" rx="3.5" ry="4.5" fill={INK} />
        </>
      );
    case "happy":
      return (
        <>
          {blinkable(<><Eye cx={38} gx={gx} gy={gy} /><Eye cx={62} gx={gx} gy={gy} /></>)}
          <path d="M40 53 Q50 63 60 53" {...line} />
          {blush}
        </>
      );
    case "overjoyed":
      return (
        <>
          <path d="M32 44 Q38 36 44 44 M56 44 Q62 36 68 44" {...line} strokeWidth={3.2} />
          <path d="M38 52 Q50 68 62 52Z" fill={INK} />
          <path d="M44 58 Q50 62 56 58" fill={CHERRY} />
          <path d="M12 30 l-6 -6 M88 30 l6 -6 M50 4 v-6" stroke={CHERRY} strokeWidth="3" strokeLinecap="round" />
          {blush}
        </>
      );
    case "wow":
      return (
        <>
          <circle cx="38" cy="43" r="7.5" fill="#fff" stroke={INK} strokeWidth="2.5" />
          <circle cx="62" cy="43" r="7.5" fill="#fff" stroke={INK} strokeWidth="2.5" />
          <motion.g style={{ x: gx, y: gy }}>
            <circle cx="38" cy="43" r="3" fill={INK} />
            <circle cx="62" cy="43" r="3" fill={INK} />
          </motion.g>
          <ellipse cx="50" cy="58" rx="5" ry="7" fill={INK} />
        </>
      );
    case "tongue":
      return (
        <>
          <circle cx="38" cy="43" r="4.5" fill={INK} />
          <path d="M57 38 l10 5 l-10 5" {...line} />
          <path d="M38 52 Q50 64 62 52Z" fill={INK} />
          <path d="M54 56 q1 12 9 9 q4 -3 0 -9Z" fill={CHERRY} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
        </>
      );
    case "wink":
      return (
        <>
          <circle cx="38" cy="43" r="4.5" fill={INK} />
          <path d="M57 44 q5 -6 10 0" {...line} />
          <path d="M38 52 Q50 64 62 52" {...line} />
          {blush}
        </>
      );
    case "dizzy":
      return (
        <>
          <path d="M33 38 l10 10 M43 38 l-10 10 M57 38 l10 10 M67 38 l-10 10" {...line} strokeWidth={2.6} />
          <path d="M38 57 q4 -5 8 0 t8 0 t8 0" {...line} strokeWidth={2.6} />
        </>
      );
    case "oops":
      return (
        <>
          <circle cx="37" cy="44" r="3.6" fill={INK} />
          <circle cx="63" cy="44" r="3.6" fill={INK} />
          <path d="M30 36 l10 -3 M70 36 l-10 -3" {...line} strokeWidth={2.4} />
          <path d="M40 57 q3 -4 6 0 t6 0 t6 0" {...line} strokeWidth={2.6} />
          <path d="M80 30 q-5 8 0 11 q5 -3 0 -11Z" fill="#fff" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
        </>
      );
    case "yum":
      return (
        <>
          <path d="M33 43 q5 -6 10 0 M57 43 q5 -6 10 0" {...line} />
          <path d="M40 53 Q50 62 60 53" {...line} />
          <path d="M58 55 q7 -1 7 5 q-4 4 -8 -1Z" fill={CHERRY} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
          {blush}
        </>
      );
    case "meh":
      return (
        <>
          <path d="M33 44 h10 M57 44 h10" {...line} />
          <path d="M42 57 h16" {...line} />
        </>
      );
  }
}

function Zs() {
  return (
    <g fill="none" stroke={INK} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      {[0, 1, 2].map((i) => (
        <motion.path
          key={i}
          d="M0 0 h7 l-7 8 h7"
          initial={{ x: 74 + i * 5, y: 26 - i * 2, opacity: 0, scale: 0.6 + i * 0.2 }}
          animate={{ y: [26 - i * 2, 6 - i * 8], opacity: [0, 1, 0] }}
          transition={{ duration: 2.8, repeat: Infinity, delay: i * 0.9, ease: "easeOut" }}
        />
      ))}
    </g>
  );
}

function Bit({ p }: { p: Particle }) {
  return (
    <motion.g
      initial={{ x: 50, y: 22, opacity: 1, scale: 0.4, rotate: 0 }}
      animate={{ x: 50 + p.dx, y: 22 + p.dy + (p.kind === "confetti" ? 22 : 0), opacity: [1, 1, 1, 0], scale: p.kind === "heart" ? 1.5 : 1.7, rotate: p.rot }}
      transition={{ duration: p.kind === "heart" ? 1.3 : 1.25, ease: "easeOut", opacity: { duration: p.kind === "heart" ? 1.3 : 1.25, times: [0, 0.5, 0.8, 1], ease: "linear" } }}
    >
      {p.kind === "heart" ? (
        <path d="M0 3.5 C-6 -2 -6 -8 0 -4.5 C6 -8 6 -2 0 3.5Z" fill={p.color} stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
      ) : (
        <rect x="-2.2" y="-3.4" width="4.4" height="6.8" rx="1" fill={p.color} stroke={INK} strokeWidth="1.2" />
      )}
    </motion.g>
  );
}
