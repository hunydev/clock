import * as m from './motion';
import { SHELF, FLOOR, clamp, lerp, ring, smooth, span } from './motion';
import { C, at, block, darker, disc, gear, line, mix, plank, poly, pulley, screw, tag, text, type Ctx } from './draw';

/** Everything the picture depends on, derived once per frame from the time. */
export interface Moment {
  s: number; // second in the minute
  abs: number; // seconds since the epoch in local time, for parts that never reset
  minute: number; // minutes since the epoch, local
  u: number; // seconds from the nearest minute boundary
  from: string; // HHMM before that boundary
  to: string; // and after it
  strikes: number; // bell strokes at the start of this minute
  hour: number;
  min: number;
  date: Date;
}

const two = (n: number) => String(n).padStart(2, '0');
const hhmm = (d: Date) => two(d.getHours()) + two(d.getMinutes());
export const strikesAt = (d: Date) => (d.getMinutes() === 0 ? d.getHours() % 12 || 12 : 1);

export function momentAt(ms: number): Moment {
  const date = new Date(ms);
  const abs = ms / 1000 - date.getTimezoneOffset() * 60;
  const s = date.getSeconds() + (ms - Math.floor(ms / 1000) * 1000) / 1000;
  const start = ms - s * 1000;
  const late = s > 30;
  return {
    s,
    abs,
    minute: Math.floor(abs / 60),
    u: late ? s - 60 : s,
    from: hhmm(new Date(late ? ms : start - 30_000)),
    to: hhmm(new Date(late ? start + 90_000 : ms)),
    strikes: strikesAt(date),
    hour: date.getHours(),
    min: date.getMinutes(),
    date,
  };
}

/** 0 = midday, 1 = deep night. */
export function nightness(h: number) {
  const dawn = smooth(span(h, 5.5, 8));
  const dusk = smooth(span(h, 17.5, 20.5));
  return 1 - dawn + dusk;
}
export const wallColor = (n: number) => mix('#2f8580', '#17474f', n);

// ---- Fixed parts -----------------------------------------------------------------

export function drawWall(c: Ctx, x0: number, y0: number, x1: number, y1: number, wall: string) {
  c.fillStyle = wall;
  c.fillRect(x0, y0, x1 - x0, y1 - y0);
  const hole = darker(wall, 0.34);
  const lip = mix(wall, '#ffffff', 0.13);
  for (let x = Math.floor(x0 / 40) * 40; x < x1; x += 40) {
    for (let y = Math.floor(y0 / 40) * 40 + 20; y < Math.min(y1, FLOOR); y += 40) {
      disc(c, x + 0.7, y + 1, 3, lip);
      disc(c, x, y, 2.8, hole);
    }
  }
  if (y1 > FLOOR) {
    c.fillStyle = '#7d4f2a';
    c.fillRect(x0, FLOOR, x1 - x0, y1 - FLOOR);
    c.fillStyle = '#d39a55';
    c.fillRect(x0, FLOOR, x1 - x0, 14);
    c.fillStyle = '#f0c283';
    c.fillRect(x0, FLOOR, x1 - x0, 3);
    c.fillStyle = 'rgba(0,0,0,.16)';
    c.fillRect(x0, FLOOR + 14, x1 - x0, 7);
  }
}

const DIGITS = [400, 555, 754, 909];
const D = { y: 276, w: 135, h: 258, t: 31 };
const SHAFT = { y: 252, a: 348, b: 1206 };
const BELL = { x: 1342, y: 112, r: 44 };
const HAMMER = { x: 1284, y: 46, len: 58 };
const FLAG = { x: 1424, y: 178 };
const CAL = { x: 1435, y: 786, w: 178, h: 164 };

function segmentEnds(x: number, k: string): [number, number, number, number] {
  const l = x + D.t / 2;
  const r = x + D.w - D.t / 2;
  const t = D.y + D.t / 2;
  const b = D.y + D.h - D.t / 2;
  const mid = (t + b) / 2;
  return ({
    a: [l, t, r, t], b: [r, t, r, mid], c: [r, mid, r, b], d: [l, b, r, b],
    e: [l, mid, l, b], f: [l, t, l, mid], g: [l, mid, r, mid],
  } as Record<string, [number, number, number, number]>)[k];
}

export function drawDisplayFrame(c: Ctx) {
  for (const x of DIGITS) {
    const [l, t] = segmentEnds(x, 'a');
    const r = x + D.w - D.t / 2;
    const b = D.y + D.h - D.t / 2;
    for (const px of [l, r]) line(c, [px, SHAFT.y, px, b], C.steelDark, 3);
    for (const py of [t, (t + b) / 2, b]) line(c, [l, py, r, py], C.steelDark, 3);
  }
  line(c, [722, SHAFT.y, 722, 470], C.steelDark, 3);
  line(c, [1130, SHAFT.y, 1130, 300], C.steelDark, 5);
  block(c, 1066, 282, 128, 96, C.wood, 8, 6);
  for (const [x, y] of [[1076, 292], [1184, 292], [1076, 366], [1184, 366]]) screw(c, x, y, 3.4);
}

export function drawFixed(c: Ctx, now: Moment) {
  // Trigger tray: bracket and guide pulleys for its cord.
  block(c, 148, 96, 24, 84, C.woodDark, 5);
  pulley(c, 236, 252, 11, 0, C.yellow);

  // Chime beam.
  plank(c, { x: 238, y: 184 }, { x: 1166, y: 239 }, 9);
  for (const b of m.CHIMES) {
    const y = 184 + ((b.x - 238) / 928) * 55;
    line(c, [b.x, b.y + 12, b.x, y + 3], C.steelDark, 5);
  }

  // Bell with its board.
  block(c, 1296, 30, 96, 152, C.wood, 8, 6);
  pulley(c, 1206, 46, 10, 0, C.yellow);
  block(c, FLAG.x - 12, FLAG.y - 10, 24, 20, C.woodDark, 4);

  // Zigzag rails and the bumpers that turn the ball round.
  for (const r of m.RAILS) plank(c, r.a, r.b, 13);
  for (const [x, y] of [[1556, 236], [1212, 330], [1556, 424]]) {
    block(c, x, y, 14, 92, C.red, 5);
    screw(c, x + 7, y + 14, 3.2);
    screw(c, x + 7, y + 76, 3.2);
  }

  // Domino and car shelf.
  plank(c, { x: 638, y: SHELF }, { x: 1272, y: SHELF }, 15);
  for (const x of [720, 960, 1200]) poly(c, [x - 5, SHELF + 15, x + 5, SHELF + 15, x + 5, SHELF + 42, x - 5, SHELF + 30], C.woodDark);

  // Reset trolley rail.
  line(c, [880, 574, 1262, 574], C.steelDark, 5);
  for (const x of [880, 1262]) screw(c, x, 574, 6);

  // Gutters.
  for (const g of m.GUTTERS) plank(c, g.a, g.b, 11, C.sky);
  block(c, 1312, 716, 11, 40, C.sky, 3);

  // Balloon ring and weight pulleys.
  block(c, 520, 548, 104, 13, C.woodDark, 5);
  line(c, [628, 555, 628, 599, 614, 599], C.steelDark, 5);
  line(c, [586, 599, 614, 599], C.red, 6);

  // Seesaw foot.
  poly(c, [m.SEESAW.x, m.SEESAW.y, m.SEESAW.x + 34, FLOOR, m.SEESAW.x - 34, FLOOR], C.red);
  poly(c, [m.SEESAW.x, m.SEESAW.y, m.SEESAW.x + 34, FLOOR, m.SEESAW.x + 12, FLOOR], darker(C.red));

  // Funnel, far side.
  const f = m.FUNNEL;
  block(c, f.x - 118, f.y + 24, 236, 13, C.woodDark, 5);
  c.fillStyle = '#1d5a72';
  c.beginPath();
  c.ellipse(f.x, f.y, f.rx + 5, f.ry + 5, 0, 0, Math.PI * 2);
  c.fill();
  poly(c, [f.x - f.rx, f.y + 8, f.x + f.rx, f.y + 8, f.x + 19, f.spout, f.x + 19, f.end, f.x - 19, f.end, f.x - 19, f.spout], '#1d5a72');

  // Pocket wheel: post and the guard that keeps the ball in.
  const w = m.WHEEL;
  block(c, w.x - 7, w.y, 14, 74, C.woodDark, 4);
  c.strokeStyle = C.steel;
  c.lineWidth = 5;
  c.lineCap = 'round';
  c.beginPath();
  c.arc(w.x, w.y, w.r + 22, Math.PI * 1.4, Math.PI * 0.74, true);
  c.stroke();
  plank(c, m.RAMP.a, m.RAMP.b, 11);

  // Lift tower, each notch marked with its second.
  block(c, 22, 34, 88, FLOOR - 34, C.wood, 8, 5);
  block(c, m.LIFT.x - 6, 48, 12, 770, darker(C.wood, 0.35), 5, 2);
  for (let i = 0; i <= m.LIFT.notches; i++) {
    const y = m.LIFT.bottom - i * m.LIFT.step;
    if (i < m.LIFT.notches) text(c, String(m.LIFT.from + i), 44, y - m.LIFT.step / 2, 17, darker(C.wood, 0.62));
    line(c, [58, y, 66, y], C.woodDark, 2);
  }

  // Bird stand.
  poly(c, [236, 806, 244, 806, 258, FLOOR, 222, FLOOR], C.ink);

  // Tear-off calendar.
  const { x, y, w: cw, h } = CAL;
  line(c, [x - 50, y - h / 2, x, y - h / 2 - 16, x + 50, y - h / 2], C.steelDark, 3);
  screw(c, x, y - h / 2 - 16, 5);
  block(c, x - cw / 2 + 4, y - h / 2 + 5, cw - 8, h, '#dccfb4', 6);
  block(c, x - cw / 2, y - h / 2, cw, h, C.cream, 6);
  c.save();
  c.beginPath();
  c.roundRect(x - cw / 2, y - h / 2, cw, 38, [6, 6, 0, 0]);
  c.fillStyle = C.red;
  c.fill();
  c.restore();
  const d = now.date;
  const day = d.getDay();
  text(c, `${d.getFullYear()}년 ${d.getMonth() + 1}월`, x, y - h / 2 + 20, 22, '#ffffff');
  const ink = day === 0 ? '#d2341d' : day === 6 ? '#1f6fa3' : C.ink;
  text(c, String(d.getDate()), x, y + 14, 84, ink);
  text(c, '일월화수목금토'[day] + '요일', x, y + h / 2 - 20, 22, ink);

  for (const [n, tx, ty] of [
    [10, 1392, 288], [15, 1386, 594], [20, 1000, 724], [25, 484, 606], [30, 330, 420], [35, 318, 634], [40, 142, 712],
  ]) tag(c, n, tx, ty);
}

// ---- Moving parts ------------------------------------------------------------------

/** One slat of a digit, turned by p half-turns from `a` to `b` (lit or not). */
function slat(c: Ctx, e: [number, number, number, number], a: boolean, b: boolean, p: number, off: string) {
  const [x1, y1, x2, y2] = e;
  const turning = a !== b && p > 0 && p < 1;
  const lit = p < 0.5 ? a : b;
  const half = (D.t / 2) * (turning ? Math.max(0.16, Math.abs(Math.cos(Math.PI * p))) : 1);
  const len = Math.hypot(x2 - x1, y2 - y1);
  at(c, x1, y1, Math.atan2(y2 - y1, x2 - x1), () => {
    const g = 3;
    const k = D.t / 2 + g - 1;
    const shape = [g, 0, k, -half, len - k, -half, len - g, 0, len - k, half, k, half];
    let face = lit ? C.cream : off;
    if (turning) face = mix(face, lit ? '#ffffff' : C.yellow, 0.25 * Math.sin(Math.PI * p));
    poly(c, shape, face);
    // Lower bevel; which side is "down" depends on how the slat lies.
    const side = x1 === x2 ? -1 : 1;
    poly(c, [k, half * side, len - k, half * side, len - k - 3, half * side * 0.72, k + 3, half * side * 0.72], darker(face, lit ? 0.16 : 0.12));
    if (lit) for (const q of [k + 4, len - k - 4]) disc(c, q, 0, 2.2, '#c9b48c');
  });
}

/** The shaft that turns the slats: a barber pole, so its turning shows. */
export function drawShaft(c: Ctx, now: Moment) {
  const turn = now.minute + smooth(clamp((now.u + 0.45) / 0.8)) - (now.s > 30 ? 0 : 1);
  block(c, SHAFT.a, SHAFT.y - 6, SHAFT.b - SHAFT.a, 12, C.steel, 5, 4);
  c.save();
  c.beginPath();
  c.rect(SHAFT.a + 6, SHAFT.y - 6, SHAFT.b - SHAFT.a - 12, 12);
  c.clip();
  for (let x = SHAFT.a - 40 + ((turn * 3) % 1) * 40; x < SHAFT.b; x += 40) {
    poly(c, [x, SHAFT.y + 6, x + 11, SHAFT.y + 6, x + 23, SHAFT.y - 6, x + 12, SHAFT.y - 6], C.red);
  }
  c.restore();
  pulley(c, 364, SHAFT.y, 17, turn * 4.2, C.red);
  pulley(c, 1200, SHAFT.y, 15, turn * 4.2, C.red);
}

export function drawDisplay(c: Ctx, now: Moment, wall: string) {
  const { s, u } = now;
  const off = darker(wall, 0.08);

  DIGITS.forEach((x, i) => {
    const a = m.SEGMENTS[+now.from[i]];
    const b = m.SEGMENTS[+now.to[i]];
    for (const [j, k] of [...'gfebcad'].entries()) {
      const p = m.flipProgress(u, (i * 7 + j) / 27);
      slat(c, segmentEnds(x, k), a.includes(k), b.includes(k), p, off);
    }
  });

  // Colon: two discs that spin once a second, one after the other.
  for (const [i, y] of [360, 450].entries()) {
    const p = smooth(clamp(((s + 0.12 - i * 0.08) % 1) / 0.3));
    const k = Math.max(0.12, Math.abs(Math.cos(Math.PI * p)));
    c.fillStyle = C.cream;
    c.beginPath();
    c.ellipse(722, y, 15 * k, 15, 0, 0, Math.PI * 2);
    c.fill();
  }

  // Pendulum and escape wheel; the bob is lowest on the full second.
  const tick = Math.floor(now.abs + 0.06) + smooth(clamp(((now.abs + 0.06) % 1) / 0.14));
  at(c, 1130, 394, 0.3 * Math.sin(Math.PI * (now.abs % 2)), () => {
    line(c, [0, 0, 0, 122], C.steel, 5);
    disc(c, 0, 124, 25, darker(C.yellow));
    disc(c, -1, 122, 22, C.yellow);
    disc(c, -8, 114, 5, '#ffe9a8');
  });
  gear(c, 1130, 396, 27, 15, (tick * Math.PI * 2) / 15, C.red, 0.6);

  // Seconds drums.
  const roll = smooth(clamp(((s + 0.1) % 1) / 0.2));
  const sec = Math.floor(s + 0.1) % 60;
  const prev = (sec + 59) % 60;
  for (const i of [0, 1]) {
    const x = 1078 + i * 54;
    const cur = two(sec)[i];
    const old = two(prev)[i];
    c.save();
    c.beginPath();
    c.roundRect(x, 294, 50, 68, 5);
    c.clip();
    c.fillStyle = C.cream;
    c.fillRect(x, 294, 50, 68);
    const y = 328;
    if (cur === old) text(c, cur, x + 25, y, 62, C.ink);
    else {
      text(c, old, x + 25, y - 68 * roll, 62, C.ink);
      text(c, cur, x + 25, y + 68 * (1 - roll), 62, C.ink);
    }
    const g = c.createLinearGradient(0, 294, 0, 362);
    g.addColorStop(0, 'rgba(21,41,45,.5)');
    g.addColorStop(0.25, 'rgba(21,41,45,0)');
    g.addColorStop(0.75, 'rgba(21,41,45,0)');
    g.addColorStop(1, 'rgba(21,41,45,.5)');
    c.fillStyle = g;
    c.fillRect(x, 294, 50, 68);
    c.restore();
  }
}

export function drawBall(c: Ctx, s: number) {
  const b = m.ballAt(s);
  at(c, b.x, b.y, b.x / m.R, () => {
    const r = m.R * b.scale;
    disc(c, 0, 0, r, C.red);
    c.fillStyle = C.cream;
    c.beginPath();
    c.arc(0, 0, r, -0.42, 0.42);
    c.arc(0, 0, r, Math.PI - 0.42, Math.PI + 0.42);
    c.fill();
  });
  // Lighting stays put while the ball turns.
  c.save();
  c.beginPath();
  c.arc(b.x, b.y, m.R * b.scale + 0.3, 0, Math.PI * 2);
  c.arc(b.x - 4, b.y - 5, m.R * b.scale, 0, Math.PI * 2, true);
  c.clip('evenodd');
  disc(c, b.x, b.y, m.R * b.scale + 0.3, 'rgba(60,8,20,.32)');
  c.restore();
  disc(c, b.x - 5, b.y - 6, 3.4, 'rgba(255,255,255,.9)');
}

const BAR_COLORS = [C.red, C.yellow, C.sky, C.cream];

export function drawMoving(c: Ctx, now: Moment) {
  const { s } = now;

  // Tray, its arm and the cord to the shaft.
  const tilt = m.trayAngle(s);
  const armX = m.TRAY.x - Math.sin(tilt) * 60;
  const armY = m.TRAY.y + Math.cos(tilt) * 60;
  line(c, [armX, armY, 236, 263, 364, 264], C.cream, 2.4);
  at(c, m.TRAY.x, m.TRAY.y, tilt, () => {
    block(c, -5, 4, 10, 62, C.yellow, 5);
    block(c, m.TRAY.left - m.TRAY.x, 0, m.TRAY.right - m.TRAY.left, 11, C.yellow, 4);
    screw(c, 0, 6, 4.5);
  });

  // Chimes.
  for (const b of m.CHIMES) {
    const dip = 5 * ring(s, b.n);
    const at0 = s >= b.n ? Math.exp(-(s - b.n) * 4) : 0;
    const fill = mix(BAR_COLORS[(b.n - 1) % 4], '#ffffff', 0.55 * at0);
    block(c, b.x - b.w / 2, b.y + dip, b.w, 15, fill, 5, 4);
    screw(c, b.x - b.w / 2 + 9, b.y + dip + 7, 2.8);
    screw(c, b.x + b.w / 2 - 9, b.y + dip + 7, 2.8);
    text(c, String(b.n), b.x, b.y + dip + 7.5, 14, C.ink);
  }

  drawBell(c, now);

  // Balloon, weight, and the string that joins them until the pop.
  const B = m.BALLOON;
  const W = m.WEIGHT;
  const size = m.balloonSize(s);
  const drop = m.weightDrop(s);
  const turned = drop / 13;
  const wy = W.top + drop;
  const loose = s >= m.POP && s < 45.5;
  const free = loose ? drop + 34 * m.outCubic(span(s, m.POP, m.POP + 0.25)) : 0;
  const cord = [W.x, wy, W.x, 560];
  if (free < 46) cord.push(W.x, 543, B.x, 543, B.x, 606 - Math.max(0, free - 4));
  else if (free < 106) cord.push(W.x, 543, lerp(B.x, W.x, (free - 46) / 60), 543);
  line(c, cord, C.cream, 2.4);
  pulley(c, W.x, 555, 12, -turned, C.yellow);
  pulley(c, B.x, 555, 12, -turned, C.yellow);
  if (size > 0.01) {
    const wob = 1 + 0.03 * Math.sin(s * 2.4);
    c.fillStyle = C.yellow;
    c.beginPath();
    c.ellipse(B.x, B.y + (1 - size) * -28, B.r * size * wob, (B.r * size * 1.02) / wob, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = 'rgba(255,255,255,.75)';
    c.beginPath();
    c.ellipse(B.x - 12 * size, B.y - 13 * size - 28 * (1 - size), 5 * size, 9 * size, 0.6, 0, Math.PI * 2);
    c.fill();
  }
  if (s >= m.POP && s < m.POP + 1.1) {
    const t = s - m.POP;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + 0.2;
      const d = 34 + 70 * m.outCubic(clamp(t / 0.5));
      if (t < 0.35) line(c, [B.x + Math.cos(a) * d * 0.8, B.y + Math.sin(a) * d * 0.8, B.x + Math.cos(a) * d, B.y + Math.sin(a) * d], C.cream, 5 * (1 - t / 0.35));
      const v = 90 + (i % 4) * 28;
      at(c, B.x + Math.cos(a) * v * t * 1.4, B.y + Math.sin(a) * v * t + 0.5 * m.G * t * t, a + t * 9, () =>
        poly(c, [-8, -4, 7, -6, 3, 7], C.yellow));
    }
  }
  poly(c, [W.x - 14, wy + 2, W.x + 14, wy + 2, W.x + W.w / 2, wy + W.h, W.x - W.w / 2, wy + W.h], C.ink);
  poly(c, [W.x - W.w / 2, wy + W.h, W.x + W.w / 2, wy + W.h, W.x + W.w / 2 - 2, wy + W.h - 6, W.x - W.w / 2 + 2, wy + W.h - 6], '#071417');
  text(c, '1t', W.x, wy + W.h * 0.58, 21, C.cream);

  // The ball rolls behind the seesaw and in front of nearly everything else.
  const inGutter = s > 16.2 && s < 24.05;
  if (inGutter) drawBall(c, s);

  // Seesaw.
  const S = m.SEESAW;
  at(c, S.x, S.y, m.seesawAngle(s), () => {
    block(c, -S.half, -2, S.half * 2, 11, C.yellow, 4);
    line(c, [-S.half + 2, -3, -S.half - 3, -17], darker(C.yellow), 5);
    line(c, [-S.half + 34, -3, -S.half + 38, -13], darker(C.yellow), 5);
    screw(c, 0, 4, 5);
  });

  drawDominoes(c, s);
  drawCar(c, s);
  drawWheel(c, now);
  drawLift(c, now);
  drawBird(c, s);
  if (!inGutter) drawBall(c, s);
}

function drawBell(c: Ctx, now: Moment) {
  const { s } = now;
  // The hammer winds back before the first stroke and falls on every full second.
  let swing = 0; // 1 = drawn back
  if (s > 59.4) swing = s < 59.86 ? smooth(span(s, 59.4, 59.86)) : 1 - span(s, 59.86, 60) ** 2;
  else if (s < now.strikes) {
    const f = s % 1;
    const again = Math.floor(s) + 1 < now.strikes;
    if (again && f > 0.3) swing = f < 0.86 ? smooth(span(f, 0.3, 0.86)) : 1 - span(f, 0.86, 1) ** 2;
  }
  const rest = 0.12 * (1 - Math.exp(-3 * s));
  const ang = 0.75 * swing + (s < 30 ? rest : 0.12 * (1 - swing));
  let shake = 0;
  let glow = 0;
  if (s < now.strikes + 2) {
    const since = Math.min(s, s - Math.min(Math.floor(s), now.strikes - 1));
    shake = Math.exp(-since * 3) * Math.sin(since * 42) * 3;
    glow = Math.exp(-since * 4);
  }
  const { x, y, r } = BELL;
  line(c, [1200, SHAFT.y, 1196, 46], C.cream, 2.4);
  line(c, [1206, 36, HAMMER.x - 8 * swing, 36], C.cream, 2.4);
  at(c, x + shake, y, 0, () => {
    const body = mix(C.yellow, '#ffffff', glow * 0.6);
    disc(c, 0, 0, r, darker(C.yellow, 0.3));
    disc(c, -1.5, -2, r - 3, body);
    c.strokeStyle = darker(C.yellow, 0.18);
    c.lineWidth = 3;
    c.beginPath();
    c.arc(-1, -1, r * 0.62, 0, Math.PI * 2);
    c.stroke();
    screw(c, 0, 0, 7);
  });
  at(c, HAMMER.x, HAMMER.y, ang, () => {
    line(c, [0, -10, 0, HAMMER.len], C.woodDark, 6);
    block(c, -13, HAMMER.len - 6, 26, 24, C.red, 5);
    screw(c, 0, 0, 5);
  });

  // The flag: springs up at the end of every run, for longer on the hour.
  const oclock = now.min === 0;
  const stay = oclock ? 24 : 6;
  const up = s > 59 ? 0 : m.outBack(span(s, 0.05, 0.6)) * (1 - smooth(span(s, stay, stay + 0.8)));
  const label = oclock ? (now.hour === 0 ? '자정!' : now.hour === 12 ? '정오!' : `${now.hour}시 정각!`) : '딩!';
  at(c, FLAG.x, FLAG.y, (1 - up) * 1.5, () => {
    line(c, [0, 0, 0, -128], C.woodLight, 6);
    disc(c, 0, -131, 6, C.red);
    if (up > 0.03) {
      const w = (oclock ? 132 : 74) * clamp(up, 0, 1);
      const wave = (q: number) => Math.sin(q * 5 - s * 6) * 3.5 * q;
      c.fillStyle = C.cream;
      c.beginPath();
      for (let i = 0; i <= 10; i++) c.lineTo(3 + (w * i) / 10, -122 + wave(i / 10));
      for (let i = 10; i >= 0; i--) c.lineTo(3 + (w * i) / 10, -78 + wave(i / 10));
      c.fill();
      if (up > 0.7) text(c, label, 4 + w / 2, -100 + wave(0.5), 28, C.red);
    }
  });
  disc(c, FLAG.x, FLAG.y, 6, C.steel);

  if (oclock && s < 9) {
    const count = now.hour === 0 ? 260 : 120;
    const tint = [C.red, C.yellow, C.sky, C.cream];
    for (let i = 0; i < count; i++) {
      const h = (n: number) => { const v = Math.sin(i * 127.1 + n * 311.7) * 43758.5453; return v - Math.floor(v); };
      const t = s - h(4) * (now.hour === 0 ? 2.2 : 0.3);
      if (t < 0) continue;
      const slow = 1 - Math.exp(-1.6 * t);
      const px = x + (h(1) - 0.62) * 1500 * slow + Math.sin(t * 3 + i) * 12;
      const py = y - h(2) * 260 * slow + 95 * t * (0.7 + h(3) * 0.6);
      if (py > FLOOR - 4) continue;
      at(c, px, py, t * (3 + h(5) * 5) + i, () => {
        c.fillStyle = tint[i % 4];
        c.scale(1, Math.cos(t * 7 + i));
        c.fillRect(-6, -4, 12, 8);
      });
    }
  }
}

function drawDominoes(c: Ctx, s: number) {
  const { n, d, h, w, x0 } = m.DOMINO;
  const lean = m.dominoAngles(s);
  const fills = [C.cream, C.red, C.sky, C.yellow];
  // The trolley picks them up one by one, then parks.
  const r = m.DOMINO_RESET;
  const end = m.resetAt(n - 1) + 0.75;
  let tx = 1254;
  if (s > r.t0 && s < end + 2) {
    const k = clamp((s - m.resetAt(0)) / r.step, 0, n - 1);
    const i = Math.floor(k);
    const go = smooth(clamp((k - i - 0.55) / 0.45));
    const top = (j: number) => x0 - j * d + w / 2 - 20;
    tx = s < m.resetAt(0) ? lerp(1254, top(0), smooth(span(s, r.t0, m.resetAt(0) - 0.1))) : lerp(top(i), top(Math.min(n - 1, i + 1)), go);
    if (s > end) tx = lerp(top(n - 1), 1254, smooth(span(s, end, end + 1.9)));
    const j = clamp(Math.floor((s - m.resetAt(0)) / r.step), 0, n - 1);
    const p = span(s, m.resetAt(j), m.resetAt(j) + 0.75);
    if (s >= m.resetAt(0) && s < end) {
      const a = lean[j];
      const px = x0 - j * d - h * Math.sin(a) + w * Math.cos(a);
      const py = SHELF - h * Math.cos(a) - w * Math.sin(a);
      if (p < 0.98) line(c, [tx, 584, px, py], C.cream, 2.4);
    }
  }
  for (let i = n - 1; i >= 0; i--) {
    at(c, x0 - i * d, SHELF, -lean[i], () => {
      block(c, 0, -h, w, h, fills[i % 4], 3, 3);
      c.fillStyle = 'rgba(21,41,45,.14)';
      c.fillRect(w - 4, -h + 2, 4, h - 4);
    });
  }
  block(c, tx - 16, 565, 32, 17, C.red, 5);
  disc(c, tx - 8, 565, 4, C.steel);
  disc(c, tx + 8, 565, 4, C.steel);
}

function drawCar(c: Ctx, s: number) {
  const x = m.carX(s);
  const moving = (s > 20.6 && s < m.POP) || (s > m.CAR_BACK[0] && s < m.CAR_BACK[1]);
  const bob = moving ? Math.sin(s * 38) * 1.1 : 0;
  const key = s < 33 ? span(s, 20.5, m.POP) * 14 : 14 * (1 - span(s, ...m.CAR_BACK));
  at(c, x, SHELF - 12 + bob, 0, () => {
    // Pin.
    poly(c, [-40, -42, -64, -38.5, -40, -35], C.steel);
    block(c, -43, -45, 12, 15, C.steelDark, 3);
    block(c, -43, -30, 86, 26, C.sky, 9, 6);
    poly(c, [-22, -29, -10, -52, 20, -52, 30, -29], C.sky);
    poly(c, [-14, -30, -6, -46, 4, -46, 4, -30], C.ink);
    poly(c, [9, -30, 9, -46, 17, -46, 23, -30], C.ink);
    disc(c, -40, -19, 4, C.yellow);
    // Clockwork key.
    line(c, [43, -18, 52, -18], C.steelDark, 5);
    const k = Math.cos(key);
    c.fillStyle = C.yellow;
    c.beginPath();
    c.ellipse(55, -18 - 8 * k, 4, 8 * Math.abs(k) + 1.5, 0, 0, Math.PI * 2);
    c.ellipse(55, -18 + 8 * k, 4, 8 * Math.abs(k) + 1.5, 0, 0, Math.PI * 2);
    c.fill();
  });
  for (const wx of [-25, 25]) {
    disc(c, x + wx, SHELF - 12, 12, C.ink);
    at(c, x + wx, SHELF - 12, x / 12, () => {
      disc(c, 0, 0, 6.5, C.cream);
      line(c, [-4, 0, 4, 0], C.steelDark, 2);
    });
  }
}

function drawWheel(c: Ctx, now: Moment) {
  const w = m.WHEEL;
  const rot = -m.wheelStep(now.s) * w.step;
  at(c, w.x, w.y, rot, () => {
    disc(c, 0, 0, w.r - 15, darker(C.yellow));
    disc(c, -1, -1.5, w.r - 18, C.yellow);
    for (let i = 0; i < 12; i++) {
      at(c, 0, 0, (i + 0.5) * w.step, () => {
        // Unlike neighbours, or a turn of one pocket would look like no turn at all.
        block(c, w.r - 20, -3.5, 36, 7, [C.red, C.cream, C.sky][i % 3], 3, 2);
      });
    }
    for (let i = 0; i < 6; i++) disc(c, Math.cos((i * Math.PI) / 3) * 29, Math.sin((i * Math.PI) / 3) * 29, 9, i ? darker(C.yellow, 0.35) : C.red);
  });
  screw(c, w.x, w.y, 7);
}

function drawLift(c: Ctx, now: Moment) {
  const { s } = now;
  const L = m.LIFT;
  const up = m.liftStep(s) * L.step;
  c.save();
  c.beginPath();
  c.rect(L.x - 7, 48, 14, 768);
  c.clip();
  for (let y = 816 - (up % 16); y > 32; y -= 16) block(c, L.x - 4, y - 5, 8, 10, C.steel, 3, 2);
  c.restore();
  const pitch = L.step * 7;
  for (let i = -1; i < 4; i++) {
    const y = L.bottom + pitch - i * pitch - up;
    if (y < 78 || y > 800) continue;
    // Only the bucket that carried the ball pours, once it is up.
    const pour = Math.abs(y - (L.bottom - L.step * L.notches)) < 1 && s > 55.5 ? smooth(span(s, 55.6, 56.1)) * (1 - smooth(span(s, 57.4, 58.4))) : 0;
    at(c, L.x + 14, y + 17, pour * 0.1, () => {
      line(c, [-16, -14, -18, 0, 16, 0, 20 - pour * 2, -11 + pour * 10], C.yellow, 6);
      screw(c, -14, -2, 3.4);
    });
  }
  block(c, 30, 30, 76, 34, C.red, 8, 6);
  screw(c, 42, 45, 3.6);
  screw(c, 94, 45, 3.6);
  // Ratchet: one tooth per peck.
  const k = now.minute * L.notches + m.liftStep(s);
  gear(c, 78, 838, 36, 14, -(k * Math.PI * 2) / 14, C.red, 0.7);
  const press = m.peck(s);
  at(c, 136, 836, 0.32 * press - 0.12, () => {
    block(c, -30, -4, 66, 9, C.yellow, 4, 3);
    disc(c, 30, -5, 7, C.cream);
  });
  screw(c, 136, 836, 5);
  line(c, [136, 842, 136, FLOOR], C.woodDark, 8);
}

function drawBird(c: Ctx, s: number) {
  const p = m.peck(s);
  // Idles with a slow nod until its turn comes.
  const idle = 0.07 * Math.sin((s / 60) * Math.PI * 2 * 15) * (s < 41 || s > 56.5 ? 1 : 0);
  at(c, 240, 808, -0.08 - 0.98 * p + idle, () => {
    line(c, [0, 0, 6, 34], C.orange, 9);
    disc(c, 7, 40, 15, darker(C.orange));
    disc(c, 6, 38.5, 13.5, C.orange);
    line(c, [0, 0, 0, -26], C.orange, 11);
    // Head.
    poly(c, [8, -62, 25, -70, 16, -52], darker(C.orange));
    disc(c, 0, -46, 20, darker(C.orange));
    disc(c, -0.6, -47, 18.6, C.orange);
    disc(c, -7, -44, 11, C.cream);
    disc(c, -9, -49, 3.4, C.ink);
    disc(c, -10, -50.2, 1.1, '#ffffff');
    poly(c, [-15, -49, -38, -41, -15, -37], C.yellow);
    poly(c, [-15, -42, -38, -41, -15, -37], darker(C.yellow));
  });
  screw(c, 240, 808, 5);
}

/** Near side of the funnel: translucent, so the ball shows as it circles. */
export function drawFront(c: Ctx) {
  const f = m.FUNNEL;
  c.fillStyle = 'rgba(146,212,230,.5)';
  c.beginPath();
  c.moveTo(f.x - f.rx, f.y);
  c.ellipse(f.x, f.y, f.rx, f.ry, 0, Math.PI, 0, true);
  c.lineTo(f.x + 19, f.spout);
  c.lineTo(f.x + 19, f.end);
  c.lineTo(f.x - 19, f.end);
  c.lineTo(f.x - 19, f.spout);
  c.closePath();
  c.fill();
  poly(c, [f.x - f.rx + 16, f.y + 22, f.x - f.rx + 32, f.y + 28, f.x - 10, f.spout - 6, f.x - 14, f.spout - 4], 'rgba(255,255,255,.4)');
  c.strokeStyle = C.sky;
  c.lineWidth = 6;
  c.beginPath();
  c.ellipse(f.x, f.y, f.rx + 1, f.ry + 1, 0, 0, Math.PI * 2);
  c.stroke();
  c.fillStyle = C.sky;
  c.fillRect(f.x - 22, f.end - 6, 44, 7);
}
