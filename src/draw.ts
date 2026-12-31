/** The drawing kit: flat painted wood and steel, lit from the upper left. */
import type { Pt } from './motion';

export type Ctx = CanvasRenderingContext2D;

export const C = {
  wood: '#e9b872',
  woodLight: '#f6d49c',
  woodDark: '#b8793a',
  red: '#ef4b32',
  yellow: '#ffc533',
  cream: '#fff3d9',
  sky: '#92d4e6',
  ink: '#15292d',
  steel: '#c9d6d6',
  steelDark: '#7f9496',
  orange: '#f0502d',
};

export function mix(a: string, b: string, t: number): string {
  const p = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  return '#' + [0, 1, 2].map((i) => Math.round(p(a, i) + (p(b, i) - p(a, i)) * t).toString(16).padStart(2, '0')).join('');
}
export const darker = (c: string, t = 0.22) => mix(c, '#0c1a26', t);

export function at(c: Ctx, x: number, y: number, rot: number, f: () => void) {
  c.save();
  c.translate(x, y);
  if (rot) c.rotate(rot);
  f();
  c.restore();
}
export function disc(c: Ctx, x: number, y: number, r: number, fill: string) {
  c.fillStyle = fill;
  c.beginPath();
  c.arc(x, y, Math.max(0, r), 0, Math.PI * 2);
  c.fill();
}
export function poly(c: Ctx, pts: number[], fill: string) {
  c.fillStyle = fill;
  c.beginPath();
  for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.closePath();
  c.fill();
}
export function line(c: Ctx, pts: number[], stroke: string, w: number) {
  c.strokeStyle = stroke;
  c.lineWidth = w;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.beginPath();
  for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.stroke();
}
/** A painted block with a lit top edge and a shaded underside. */
export function block(c: Ctx, x: number, y: number, w: number, h: number, fill: string, r = 4, edge = 4) {
  c.save();
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fillStyle = fill;
  c.fill();
  c.clip();
  c.fillStyle = darker(fill);
  c.fillRect(x, y + h - edge, w, edge);
  c.fillStyle = 'rgba(255,255,255,.35)';
  c.fillRect(x, y, w, Math.min(2.5, edge / 2));
  c.restore();
}
export function screw(c: Ctx, x: number, y: number, r = 4) {
  disc(c, x, y, r, C.steelDark);
  disc(c, x - 0.6, y - 0.6, r * 0.78, C.steel);
  line(c, [x - r * 0.45, y - r * 0.45, x + r * 0.45, y + r * 0.45], C.steelDark, 1.2);
}
/** A plank whose top surface runs from a to b. */
export function plank(c: Ctx, a: Pt, b: Pt, t = 13, fill = C.wood) {
  const ang = Math.atan2(b.y - a.y, b.x - a.x);
  const flip = Math.abs(ang) > Math.PI / 2;
  const [p, q] = flip ? [b, a] : [a, b];
  const len = Math.hypot(q.x - p.x, q.y - p.y);
  at(c, p.x, p.y, Math.atan2(q.y - p.y, q.x - p.x), () => {
    block(c, 0, 0, len, t, fill, 3, 4);
    screw(c, 14, t / 2, 3.4);
    screw(c, len - 14, t / 2, 3.4);
  });
}
export function pulley(c: Ctx, x: number, y: number, r: number, rot: number, fill = C.red) {
  disc(c, x, y, r, darker(fill));
  disc(c, x, y, r - 3, fill);
  for (let i = 0; i < 3; i++) {
    const a = rot + (i * Math.PI * 2) / 3;
    disc(c, x + Math.cos(a) * r * 0.52, y + Math.sin(a) * r * 0.52, r * 0.18, darker(fill, 0.4));
  }
  screw(c, x, y, Math.max(2.6, r * 0.2));
}
export function gear(c: Ctx, x: number, y: number, r: number, teeth: number, rot: number, fill: string, saw = 0) {
  c.fillStyle = fill;
  c.beginPath();
  for (let i = 0; i < teeth; i++) {
    const a = rot + (i * Math.PI * 2) / teeth;
    const p = (Math.PI * 2) / teeth;
    c.lineTo(x + Math.cos(a) * r * 0.84, y + Math.sin(a) * r * 0.84);
    c.lineTo(x + Math.cos(a + p * (0.2 + saw * 0.6)) * r, y + Math.sin(a + p * (0.2 + saw * 0.6)) * r);
    c.lineTo(x + Math.cos(a + p * (0.5 + saw * 0.35)) * r, y + Math.sin(a + p * (0.5 + saw * 0.35)) * r);
    c.lineTo(x + Math.cos(a + p * (0.7 + saw * 0.28)) * r * 0.84, y + Math.sin(a + p * (0.7 + saw * 0.28)) * r * 0.84);
  }
  c.closePath();
  c.fill();
  c.strokeStyle = darker(fill);
  c.lineWidth = 2;
  c.beginPath();
  c.arc(x, y, r * 0.62, 0, Math.PI * 2);
  c.stroke();
  for (let i = 0; i < 4; i++) {
    const a = rot + (i * Math.PI) / 2 + 0.4;
    disc(c, x + Math.cos(a) * r * 0.4, y + Math.sin(a) * r * 0.4, r * (i ? 0.11 : 0.15), i ? darker(fill, 0.35) : C.cream);
  }
  screw(c, x, y, Math.max(3, r * 0.14));
}
export function text(c: Ctx, s: string, x: number, y: number, size: number, fill: string) {
  c.font = `${size}px "Do Hyeon", sans-serif`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = fill;
  c.fillText(s, x, y + size * 0.04);
}
/** Enamel tag with the second at which the machine gets here. */
export function tag(c: Ctx, n: number, x: number, y: number) {
  disc(c, x, y, 15, C.cream);
  c.strokeStyle = C.red;
  c.lineWidth = 2;
  c.beginPath();
  c.arc(x, y, 12.2, 0, Math.PI * 2);
  c.stroke();
  text(c, String(n), x, y, 15, C.ink);
}
