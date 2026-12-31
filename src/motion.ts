/**
 * The choreography. Every value here is a pure function of the clock, never of
 * the previous frame, so the machine is always exactly where the time says it
 * should be: after a reload, a throttled tab or a seek.
 *
 * `s` is the second within the minute, 0 <= s < 60.
 * Scene units: 1600 x 900, y down.
 */

export const G = 560;
export const R = 15; // ball radius
export const FLOOR = 880;
export const SHELF = 690;

export interface Pt {
  x: number;
  y: number;
}

export const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const span = (s: number, a: number, b: number) => clamp((s - a) / (b - a));
export const smooth = (t: number) => t * t * (3 - 2 * t);
export const outCubic = (t: number) => 1 - (1 - t) ** 3;
export const outBack = (t: number) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;
/** Damped wobble that starts at `at` with amplitude 1. */
export const ring = (s: number, at: number, freq = 20, decay = 5) =>
  s < at ? 0 : Math.exp(-(s - at) * decay) * Math.sin((s - at) * freq);

/** Free flight from p to q in T seconds, sampled at t. */
function fly(p: Pt, q: Pt, T: number, t: number): Pt {
  const vy = (q.y - p.y - 0.5 * G * T * T) / T;
  return { x: lerp(p.x, q.x, t / T), y: p.y + vy * t + 0.5 * G * t * t };
}

/** Roll from p to q in T seconds, accelerating from speed fraction k (1 = constant). */
function roll(p: Pt, q: Pt, T: number, t: number, k = 0.5): Pt {
  const u = clamp(t / T);
  const f = k * u + (1 - k) * u * u;
  return { x: lerp(p.x, q.x, f), y: lerp(p.y, q.y, f) };
}

// ---- 1. Trigger tray and chimes -------------------------------------------

export const TRAY = { x: 160, y: 107, left: 100, right: 236 };
const TRAY_REST = 171;

export function trayAngle(s: number) {
  const press = smooth(span(s, 59.45, 59.95));
  if (s > 30) return 0.21 * press;
  return 0.21 * (1 - smooth(span(s, 1.2, 2.6)));
}
const onTray = (x: number, s: number): Pt => ({
  x,
  y: TRAY.y - R + (x - TRAY.x) * Math.tan(trayAngle(s)),
});

/** Bar n is struck at second n. */
export const CHIMES = Array.from({ length: 8 }, (_, i) => ({
  n: i + 1,
  x: 290 + i * 118,
  y: 151 + i * 7,
  w: 96 - i * 4,
}));

// ---- 2. Zigzag rails -------------------------------------------------------

export const RAILS: { a: Pt; b: Pt }[] = [
  { a: { x: 1236, y: 232 }, b: { x: 1500, y: 264 } },
  { a: { x: 1546, y: 326 }, b: { x: 1282, y: 358 } },
  { a: { x: 1236, y: 420 }, b: { x: 1500, y: 452 } },
  { a: { x: 1546, y: 516 }, b: { x: 1306, y: SHELF } },
];
/** Ball centre when resting on a rail at x. */
function onRail(i: number, x: number): Pt {
  const { a, b } = RAILS[i];
  const m = (b.y - a.y) / (b.x - a.x);
  return { x, y: a.y + (x - a.x) * m - R * Math.hypot(1, m) };
}

// ---- 3. Dominoes -----------------------------------------------------------

export const DOMINO = { n: 9, x0: 1235, d: 34, h: 84, w: 14, t0: 16, tau: 0.47 };
const CONTACT = Math.asin((DOMINO.d - DOMINO.w) / DOMINO.h);

/** Lean of each domino in radians, 0 = upright, falling to the left. */
export function dominoAngles(s: number): number[] {
  const { n, d, h, w, t0, tau } = DOMINO;
  const a = new Array<number>(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    const t = Math.max(0, s - t0 - i * tau);
    const free = Math.min(Math.PI / 2, CONTACT * (t / tau) ** 2.2);
    if (i === n - 1) a[i] = free;
    else {
      // The leading corner may not pass the trailing face of the next slab.
      const next = a[i + 1];
      const reach = next + Math.asin(clamp((d * Math.cos(next) - w) / h, -1, 1));
      a[i] = Math.min(free, reach);
    }
  }
  if (s > DOMINO_RESET.t0) {
    for (let i = 0; i < n; i++) a[i] *= 1 - smooth(span(s, resetAt(i), resetAt(i) + 0.75));
  }
  return a;
}
export const DOMINO_RESET = { t0: 42, step: 0.8 };
export const resetAt = (i: number) => DOMINO_RESET.t0 + 1 + i * DOMINO_RESET.step;

// ---- 4. Wind-up car, balloon, weight ---------------------------------------

export const BALLOON = { x: 600, y: 640, r: 34 };
export const WEIGHT = { x: 540, top: 588, w: 42, h: 48 };
export const POP = 25;
export const LAUNCH = 26;
const CAR_START = 849;
const CAR_END = BALLOON.x + BALLOON.r + 63;
const CAR_GO = 20.55;
/** It backs up only once the last domino is out of its way. */
export const CAR_BACK = [51.4, 56.4] as const;

export function carX(s: number) {
  if (s < CAR_BACK[0]) {
    const u = span(s, CAR_GO, POP);
    const overshoot = 16 * outCubic(span(s, POP, POP + 0.6));
    return lerp(CAR_START, CAR_END, 0.35 * u + 0.65 * u * u) - overshoot;
  }
  return lerp(CAR_END - 16, CAR_START, smooth(span(s, ...CAR_BACK)));
}

/** 0 = gone, 1 = full. */
export function balloonSize(s: number) {
  if (s < POP) return 1;
  return outBack(span(s, 46, 49));
}

/** Height at which the falling weight meets the raised end of the seesaw. */
const HIT_Y = 793;
const DROP_T = Math.sqrt((2 * (HIT_Y - WEIGHT.top - WEIGHT.h)) / G);
/** How far the weight hangs below its rest position. */
export function weightDrop(s: number) {
  const full = HIT_Y - WEIGHT.top - WEIGHT.h;
  const t0 = LAUNCH - DROP_T;
  if (s < t0) return 0;
  if (s < LAUNCH) return 0.5 * G * (s - t0) ** 2;
  if (s < 31) return full + 38 * outCubic(span(s, LAUNCH, LAUNCH + 0.16));
  return (full + 38) * (1 - smooth(span(s, 38, 45)));
}

// ---- 5. Gutter and seesaw ---------------------------------------------------

export const SEESAW = { x: 478, y: 818, half: 78, cup: 415 };
const TILT = 0.27;
export function seesawAngle(s: number) {
  if (s < LAUNCH) return -TILT;
  if (s < 38) return lerp(-TILT, TILT, outCubic(span(s, LAUNCH, LAUNCH + 0.16)));
  return lerp(TILT, -TILT, smooth(span(s, 38.4, 39.8)));
}

/** Three stepped planks under the shelf; the ball drops a step on a full second. */
export const GUTTERS: { a: Pt; b: Pt }[] = [
  { a: { x: 1318, y: 748 }, b: { x: 1030, y: 762 } },
  { a: { x: 1030, y: 776 }, b: { x: 740, y: 790 } },
  { a: { x: 740, y: 804 }, b: { x: 446, y: 818 } },
];
const CUP: Pt = { x: SEESAW.cup, y: 818 };

// ---- 6. Funnel ----------------------------------------------------------------

export const FUNNEL = { x: 215, y: 375, rx: 95, ry: 24, spout: 486, end: 512 };
function inFunnel(u: number): Pt & { depth: number } {
  const rho = 0.8 * (1 - u) ** 0.62;
  const phi = -1.09 - Math.PI * 2 * (2.1 * u + 4.4 * u ** 3.2);
  const drop = (1 - rho / 0.8) * (FUNNEL.spout - FUNNEL.y);
  return {
    x: FUNNEL.x + FUNNEL.rx * rho * Math.cos(phi),
    y: FUNNEL.y - 9 + drop + FUNNEL.ry * rho * Math.sin(phi),
    depth: Math.sin(phi) * rho,
  };
}

// ---- 7. Pocket wheel ------------------------------------------------------------

export const WHEEL = { x: 215, y: 634, r: 66, step: Math.PI / 6 };
/**
 * Pockets the wheel has turned this minute. The ball's weight carries it round
 * one pocket a second, slowly enough to be seen turning; once the ball is off
 * and clear it runs on to complete the full turn of twelve.
 */
export function wheelStep(s: number) {
  let k = 0;
  for (let i = 35; i <= 39; i++) k += smooth(span(s, i - 0.4, i + 0.3));
  return k + 7 * outCubic(span(s, 40.2, 44.2));
}
const onWheel = (k: number): Pt => {
  const a = -Math.PI / 2 - k * WHEEL.step;
  return { x: WHEEL.x + WHEEL.r * Math.cos(a), y: WHEEL.y + WHEEL.r * Math.sin(a) };
};
export const RAMP = { a: { x: 212, y: 716 }, b: { x: 108, y: 752 } };

// ---- 8. Ratchet lift, driven by the pecking bird -----------------------------------

export const LIFT = { x: 78, bottom: 760, step: 48, from: 42, notches: 14 };
/** Notches climbed this minute (0..14): one on each second from :42 to :55. */
export function liftStep(s: number) {
  if (s < LIFT.from - 0.5) return 0;
  const i = Math.floor(s + 0.1) - LIFT.from;
  if (i < 0) return 0;
  if (i >= LIFT.notches) return LIFT.notches;
  return i + outCubic(clamp((s - LIFT.from - i + 0.1) / 0.3));
}
/** 0 = upright, 1 = beak on the lever. Touches down on each lift second. */
export function peck(s: number) {
  if (s < LIFT.from - 1 || s > LIFT.from + LIFT.notches) return 0;
  const f = s - Math.floor(s); // 0 exactly at the peck
  if (s > LIFT.from + LIFT.notches - 0.5) return 0;
  const down = f > 0.72 ? ((f - 0.72) / 0.28) ** 2 : 0;
  const up = s >= LIFT.from - 0.01 ? 1 - outCubic(clamp(f / 0.45)) : 0;
  return Math.max(down, up);
}

// ---- The ball ------------------------------------------------------------------------

export interface Ball extends Pt {
  scale: number;
  /** Drawn between the back and the front of the funnel / behind the lift lip. */
  inside: 'funnel' | null;
}

function path(s: number): Pt & { depth?: number } {
  // Trigger tray: rolls off, then lands on bar n on second n.
  if (s < 0.7) {
    const u = s / 0.7;
    return onTray(lerp(TRAY_REST, TRAY.right, u * u), s);
  }
  const first = { x: CHIMES[0].x, y: CHIMES[0].y - R };
  if (s < 1) return fly(onTray(TRAY.right, 0.7), first, 0.3, s - 0.7);
  if (s < 8) {
    const i = Math.floor(s) - 1;
    const p = CHIMES[i];
    const q = CHIMES[i + 1];
    return fly({ x: p.x, y: p.y - R }, { x: q.x, y: q.y - R }, 1, s - i - 1);
  }
  const last = CHIMES[7];
  if (s < 9) return fly({ x: last.x, y: last.y - R }, onRail(0, 1264), 1, s - 8);

  // Zigzag.
  if (s < 10.4) return roll(onRail(0, 1264), onRail(0, 1504), 1.4, s - 9);
  if (s < 10.75) return bumper(onRail(0, 1504), 1541, onRail(1, 1510), 0.35, s - 10.4);
  if (s < 12.15) return roll(onRail(1, 1510), onRail(1, 1278), 1.4, s - 10.75);
  if (s < 12.5) return bumper(onRail(1, 1278), 1241, onRail(2, 1272), 0.35, s - 12.15);
  if (s < 13.9) return roll(onRail(2, 1272), onRail(2, 1504), 1.4, s - 12.5);
  if (s < 14.25) return bumper(onRail(2, 1504), 1541, onRail(3, 1512), 0.35, s - 13.9);
  const foot = { x: 1300, y: SHELF - R };
  if (s < 15.75) return roll(onRail(3, 1512), foot, 1.5, s - 14.25, 0.35);
  const hit = { x: DOMINO.x0 + DOMINO.w + R, y: SHELF - R };
  if (s < 16) return roll(foot, hit, 0.25, s - 15.75, 1);

  // Bounces off the first domino into the gap and down to the gutter.
  const gap = { x: 1289, y: SHELF - R };
  if (s < 16.25) return roll(hit, gap, 0.25, s - 16, 1);
  const g0 = GUTTERS[0];
  const land = { x: 1284, y: gutterY(0, 1284) };
  if (s < 16.65) {
    const t = (s - 16.25) / 0.4;
    return { x: lerp(gap.x, land.x, t), y: lerp(gap.y, land.y, t * t) };
  }
  const at = (i: number, x: number) => ({ x, y: gutterY(i, x) });
  const stepT = 0.18;
  if (s < 19) return roll(land, at(0, g0.b.x), 2.35, s - 16.65, 0.6);
  if (s < 19 + stepT) return hop(at(0, 1030), at(1, 1006), stepT, s - 19);
  if (s < 21.5) return roll(at(1, 1006), at(1, 740), 2.5 - stepT, s - 19 - stepT, 0.9);
  if (s < 21.5 + stepT) return hop(at(1, 740), at(2, 716), stepT, s - 21.5);
  if (s < 24) return roll(at(2, 716), at(2, 446), 2.5 - stepT, s - 21.5 - stepT, 0.9);
  if (s < 24.3) return hop(at(2, 446), CUP, 0.3, s - 24);
  if (s < LAUNCH) return CUP;

  // Launched into the funnel.
  const entry = inFunnel(0);
  if (s < 27.9) return fly(CUP, entry, 27.9 - LAUNCH, s - LAUNCH);
  if (s < 33.6) return inFunnel((s - 27.9) / 5.7);
  const out = inFunnel(1);
  const top = onWheel(0);
  if (s < 34) {
    const t = (s - 33.6) / 0.4;
    return { x: lerp(out.x, top.x, t), y: lerp(out.y, top.y, t * (0.5 + 0.5 * t)) };
  }
  if (s < 39.35) return onWheel(wheelStep(s));
  const slope = (RAMP.b.y - RAMP.a.y) / (RAMP.b.x - RAMP.a.x);
  const onRamp = (x: number) => ({ x, y: RAMP.a.y + (x - RAMP.a.x) * slope - R * Math.hypot(1, slope) });
  const drop = onWheel(5);
  if (s < 39.5) return hop(drop, onRamp(drop.x - 4), 0.15, s - 39.35);
  if (s < 41) return roll(onRamp(drop.x - 4), onRamp(108), 1.5, s - 39.5, 0.2);
  if (s < 41.3) return hop(onRamp(108), { x: LIFT.x + 14, y: LIFT.bottom }, 0.3, s - 41);

  // Lift, then across to the tray.
  if (s < 56) return { x: LIFT.x + 14, y: LIFT.bottom - LIFT.step * liftStep(s) };
  const topOut = { x: LIFT.x + 14, y: LIFT.bottom - LIFT.step * LIFT.notches };
  if (s < 57.6) {
    const u = smooth(span(s, 56.1, 57.6));
    return { x: lerp(topOut.x, TRAY_REST, u), y: lerp(topOut.y, TRAY.y - R, clamp(u * 4)) };
  }
  return onTray(TRAY_REST, s);
}

function gutterY(i: number, x: number) {
  const { a, b } = GUTTERS[i];
  return lerp(a.y, b.y, (x - a.x) / (b.x - a.x)) - R;
}
/** Short drop with constant horizontal speed. */
function hop(p: Pt, q: Pt, T: number, t: number): Pt {
  const u = clamp(t / T);
  return { x: lerp(p.x, q.x, u), y: lerp(p.y, q.y, u * u) };
}
/** Off the end of a rail, into the bumper at x = wall, back onto the next rail. */
function bumper(p: Pt, wall: number, q: Pt, T: number, t: number): Pt {
  const u = t / T;
  const total = Math.abs(wall - p.x) + Math.abs(wall - q.x);
  const turn = Math.abs(wall - p.x) / total;
  const x = u < turn ? lerp(p.x, wall, u / turn) : lerp(wall, q.x, (u - turn) / (1 - turn));
  return { x, y: lerp(p.y, q.y, u * (0.35 + 0.65 * u)) };
}

export function ballAt(s: number): Ball {
  const p = path(s);
  const inside = s >= 27.9 && s < 33.9 ? 'funnel' : null;
  return { x: p.x, y: p.y, scale: 1 + 0.1 * (p.depth ?? 0), inside };
}

// ---- Camera target for narrow screens -----------------------------------------------------

/** What is worth watching: usually the ball, sometimes the chain it set off. */
export function focusAt(s: number): Pt {
  // Average the raw target over a window so cuts turn into pans.
  let x = 0;
  let y = 0;
  const N = 16;
  for (let i = 0; i < N; i++) {
    const p = rawFocus((s + (i / (N - 1) - 0.35) * 1.8 + 60) % 60);
    x += p.x / N;
    y += p.y / N;
  }
  return { x, y };
}
function rawFocus(s: number): Pt {
  if (s >= 16 && s < CAR_GO) return { x: lerp(1235, 930, span(s, 16, CAR_GO)), y: 660 };
  if (s >= CAR_GO && s < LAUNCH) return { x: carX(s) - 90, y: 690 };
  return ballAt(s);
}

// ---- Clockwork ------------------------------------------------------------------------------

/**
 * Progress of the change into minute boundary at u = 0 (u in seconds, negative
 * before). Slats cascade by `order` 0..1 and are half way round at the boundary.
 */
export const flipProgress = (u: number, order: number) =>
  smooth(clamp((u + 0.32 - order * 0.24) / 0.4));

/** Which segments a digit lights: a b c d e f g. */
export const SEGMENTS = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg'];
