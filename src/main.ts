import './style.css';
import { focusAt } from './motion';
import {
  drawBall, drawDisplay, drawDisplayFrame, drawFixed, drawFront, drawMoving, drawShaft, drawWall, momentAt, nightness, wallColor, type Moment,
} from './machine';
import type { Ctx } from './draw';
import { now, sync } from './time';
import * as sound from './sound';

const canvas = document.querySelector<HTMLCanvasElement>('#machine')!;
const main = canvas.getContext('2d', { alpha: false })!;
const readout = document.querySelector<HTMLTimeElement>('#now')!;

const layer = () => document.createElement('canvas').getContext('2d')!;
const SHADOW = 'rgba(6,22,34,.34)';
const SHADOW_X = 6;
const SHADOW_Y = 9;

/** A window onto the scene: a rectangle of the canvas and the part of the scene it shows. */
interface View {
  px: number; py: number; pw: number; ph: number; // canvas pixels
  k: number; // pixels per scene unit
  x: number; y: number; // scene point at the top left
  parts: 'all' | 'display' | 'machine';
  still: Ctx; // everything that does not move, pre-painted
  sx: number; sy: number; // scene point at the top left of `still`
  key: string;
}
let views: View[] = [];
const moving = layer();
const shade = layer();

function fit(px: number, py: number, pw: number, ph: number, box: [number, number, number, number], parts: View['parts']): View {
  const [x0, y0, x1, y1] = box;
  const k = Math.min(pw / (x1 - x0), ph / (y1 - y0));
  return {
    px, py, pw, ph, k, parts, still: layer(), key: '',
    x: (x0 + x1) / 2 - pw / k / 2, y: (y0 + y1) / 2 - ph / k / 2, sx: 0, sy: 0,
  };
}

function layout() {
  const w = innerWidth;
  const h = innerHeight;
  // Full resolution, within reason: about 6 megapixels is where it stops paying off.
  const dpr = Math.min(devicePixelRatio || 1, 2, Math.sqrt(6e6 / (w * h)));
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const W = canvas.width;
  const H = canvas.height;
  if (w / h >= 1) views = [fit(0, 0, W, H, [14, 14, 1586, 916], 'all')];
  else {
    // Tall screens: the time on top, a camera following the action below.
    const top = Math.round(Math.min(W * 0.43, H * 0.4));
    const follow = fit(0, top, W, H - top, [0, 0, 1, 1], 'machine');
    follow.k = Math.max((H - top) / 920, W / 620);
    views = [fit(0, 0, W, top, [380, 226, 1214, 556], 'display'), follow];
  }
  const big = views.reduce((a, v) => (v.pw * v.ph > a.pw * a.ph ? v : a));
  for (const c of [moving, shade]) {
    c.canvas.width = big.pw;
    c.canvas.height = Math.max(...views.map((v) => v.ph));
  }
}

/** Paint `draw` with one hard shadow under all of it. */
function cast(target: Ctx, scratch: Ctx, sil: Ctx, k: number, w: number, h: number) {
  sil.setTransform(1, 0, 0, 1, 0, 0);
  sil.globalCompositeOperation = 'copy';
  sil.drawImage(scratch.canvas, 0, 0);
  sil.globalCompositeOperation = 'source-in';
  sil.fillStyle = SHADOW;
  sil.fillRect(0, 0, w, h);
  target.drawImage(sil.canvas, 0, 0, w, h, SHADOW_X * k, SHADOW_Y * k, w, h);
  target.drawImage(scratch.canvas, 0, 0, w, h, 0, 0, w, h);
}

function paintStill(v: View, t: Moment, wall: string) {
  let w = v.pw;
  let h = v.ph;
  v.sx = v.x;
  v.sy = v.y;
  if (v.parts === 'machine') {
    v.sx = 0;
    v.sy = FOLLOW_TOP;
    w = Math.ceil(1600 * v.k);
    h = Math.ceil((FOLLOW_BOTTOM - FOLLOW_TOP) * v.k);
  }
  const c = v.still;
  c.canvas.width = w;
  c.canvas.height = h;
  const place = (q: Ctx) => q.setTransform(v.k, 0, 0, v.k, -v.sx * v.k, -v.sy * v.k);
  place(c);
  drawWall(c, v.sx, v.sy, v.sx + w / v.k, v.sy + h / v.k, wall);
  const parts = layer();
  const sil = layer();
  for (const q of [parts, sil]) {
    q.canvas.width = w;
    q.canvas.height = h;
  }
  place(parts);
  if (v.parts !== 'display') drawFixed(parts, t);
  if (v.parts !== 'machine') drawDisplayFrame(parts);
  c.setTransform(1, 0, 0, 1, 0, 0);
  cast(c, parts, sil, v.k, w, h);
}
const FOLLOW_TOP = 0;
const FOLLOW_BOTTOM = 960;

function paint(v: View, t: Moment, wall: string, night: number) {
  const key = `${t.minute}|${wall}`;
  if (v.parts === 'machine') {
    const f = focusAt(t.s);
    const vw = v.pw / v.k;
    const vh = v.ph / v.k;
    v.x = Math.max(0, Math.min(1600 - vw, f.x - vw / 2));
    v.y = vh >= 920 ? 920 - vh : Math.max(FOLLOW_TOP, Math.min(920 - vh, f.y - vh / 2));
  }
  if (v.key !== key) {
    paintStill(v, t, wall);
    v.key = key;
  }
  moving.setTransform(1, 0, 0, 1, 0, 0);
  moving.clearRect(0, 0, v.pw, v.ph);
  moving.setTransform(v.k, 0, 0, v.k, -v.x * v.k, -v.y * v.k);
  drawShaft(moving, t);
  if (v.parts !== 'machine') drawDisplay(moving, t, wall);
  if (v.parts !== 'display') drawMoving(moving, t);

  main.save();
  main.setTransform(1, 0, 0, 1, v.px, v.py);
  main.beginPath();
  main.rect(0, 0, v.pw, v.ph);
  main.clip();
  main.fillStyle = wall;
  main.fillRect(0, 0, v.pw, v.ph);
  main.drawImage(v.still.canvas, Math.round((v.sx - v.x) * v.k), Math.round((v.sy - v.y) * v.k));
  cast(main, moving, shade, v.k, v.pw, v.ph);
  main.setTransform(v.k, 0, 0, v.k, v.px - v.x * v.k, v.py - v.y * v.k);
  if (v.parts !== 'display') {
    drawFront(main);
    // Falling out of the spout it is in front of the glass again.
    if (t.s > 33.72 && t.s < 34) drawBall(main, t.s);
  }

  // Evening: the lamp over the time stays on, the corners go dark.
  if (night > 0.01 && v.parts === 'all') {
    const g = main.createRadialGradient(800, 380, 260, 800, 420, 1050);
    g.addColorStop(0, `rgba(255,196,96,${0.05 * night})`);
    g.addColorStop(0.35, `rgba(8,16,40,${0.1 * night})`);
    g.addColorStop(1, `rgba(8,14,38,${0.62 * night})`);
    main.fillStyle = g;
    main.fillRect(v.x, v.y, v.pw / v.k, v.ph / v.k);
  }
  main.restore();
  if (v.parts === 'machine') {
    // The shelf between the two views.
    const h = Math.max(4, 9 * v.k);
    main.fillStyle = '#d39a55';
    main.fillRect(0, v.py - h, v.pw, h);
    main.fillStyle = '#7d4f2a';
    main.fillRect(0, v.py - h * 0.35, v.pw, h * 0.35);
  }
}

let previous = 0;
let shownMinute = -1;
function frame() {
  const ms = now();
  const t = momentAt(ms);
  // The room's light follows the clock too, in steps of a minute.
  const night = nightness(t.hour + t.min / 60);
  const wall = wallColor(night);
  for (const v of views) paint(v, t, wall, night);
  if (previous) sound.between(previous, ms, momentAt(ms + 1000).strikes);
  previous = ms;
  if (t.minute !== shownMinute) {
    shownMinute = t.minute;
    const label = `${String(t.hour).padStart(2, '0')}:${String(t.min).padStart(2, '0')}`;
    document.title = `${label} 골드버그 시계`;
    readout.textContent = `현재 시각 ${t.hour}시 ${t.min}분`;
    readout.dateTime = label;
  }
  requestAnimationFrame(frame);
}

const button = document.querySelector<HTMLButtonElement>('#sound')!;
button.addEventListener('click', async () => {
  const on = await sound.toggle();
  button.setAttribute('aria-pressed', String(on));
  button.setAttribute('aria-label', on ? '소리 끄기' : '소리 켜기');
});
const full = document.querySelector<HTMLButtonElement>('#full')!;
if (!document.fullscreenEnabled) full.hidden = true;
full.addEventListener('click', () =>
  document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(),
);
// Controls fade while nobody is pointing at anything.
let idle = 0;
const wake = () => {
  document.body.classList.remove('idle');
  clearTimeout(idle);
  idle = window.setTimeout(() => document.body.classList.add('idle'), 4000);
};
for (const e of ['pointermove', 'pointerdown', 'keydown']) addEventListener(e, wake);
wake();

addEventListener('resize', layout);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) void sync();
});
void sync();
setInterval(() => void sync(), 10 * 60_000);

layout();
const glyphs = '0123456789년월일화수목금토요시정각자오딩!t';
Promise.race([document.fonts.load('20px "Do Hyeon"', glyphs), new Promise((r) => setTimeout(r, 2500))]).finally(() => {
  requestAnimationFrame(frame);
  // If the font was slow, repaint the fixed parts once it is here.
  void document.fonts.ready.then(() => views.forEach((v) => (v.key = '')));
});
