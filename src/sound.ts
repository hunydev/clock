/** Everything you hear is synthesised, and fired by the same clock as the picture. */
import { CHIMES, LAUNCH, LIFT, POP, DOMINO } from './motion';

type Voice = 'tick' | 'chime' | 'wood' | 'clack' | 'pop' | 'thud' | 'peck' | 'flip' | 'bell';
interface Cue {
  s: number;
  voice: Voice;
  note?: number;
}

const SCALE = [1046.5, 987.8, 880, 784, 698.5, 659.3, 587.3, 523.3];
const cues: Cue[] = [
  ...CHIMES.map((c, i) => ({ s: c.n, voice: 'chime' as const, note: SCALE[i] })),
  ...[9, 10.45, 10.75, 12.2, 12.5, 13.95, 14.25, 16.65, 19.18, 21.68, 24.3, 39.5, 41.3].map((s) => ({ s, voice: 'wood' as const })),
  ...Array.from({ length: DOMINO.n }, (_, i) => ({ s: DOMINO.t0 + i * DOMINO.tau, voice: 'clack' as const, note: 900 + i * 60 })),
  { s: POP, voice: 'pop' },
  { s: LAUNCH, voice: 'thud' },
  { s: 27.9, voice: 'wood' },
  ...[34, 35, 36, 37, 38, 39].map((s) => ({ s, voice: 'clack' as const, note: 420 })),
  ...Array.from({ length: LIFT.notches }, (_, i) => ({ s: LIFT.from + i, voice: 'peck' as const, note: 500 + i * 35 })),
  { s: 59.75, voice: 'flip' },
];

let ctx: AudioContext | null = null;
let out: GainNode;
let noise: AudioBuffer;

export const isOn = () => ctx?.state === 'running';

export async function toggle(): Promise<boolean> {
  if (!ctx) {
    ctx = new AudioContext();
    out = ctx.createGain();
    out.gain.value = 0.5;
    out.connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate * 0.3, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    await ctx.resume();
  } else if (ctx.state === 'running') await ctx.suspend();
  else await ctx.resume();
  return isOn();
}

function tone(freq: number, gain: number, decay: number, type: OscillatorType = 'sine', bend = 1) {
  const t = ctx!.currentTime;
  const o = ctx!.createOscillator();
  const g = ctx!.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (bend !== 1) o.frequency.exponentialRampToValueAtTime(freq * bend, t + decay);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + decay);
}
function hiss(freq: number, gain: number, decay: number, q = 1) {
  const t = ctx!.currentTime;
  const n = ctx!.createBufferSource();
  const f = ctx!.createBiquadFilter();
  const g = ctx!.createGain();
  n.buffer = noise;
  f.type = 'bandpass';
  f.frequency.value = freq;
  f.Q.value = q;
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
  n.connect(f).connect(g).connect(out);
  n.start(t);
  n.stop(t + decay);
}

function play(v: Voice, note = 600) {
  if (v === 'tick') hiss(3800, 0.12, 0.03, 4);
  if (v === 'chime') {
    tone(note, 0.32, 1.1);
    tone(note * 3.93, 0.08, 0.25);
    hiss(2500, 0.1, 0.02);
  }
  if (v === 'wood') {
    tone(320, 0.22, 0.09, 'triangle', 0.7);
    hiss(900, 0.18, 0.04, 2);
  }
  if (v === 'clack') {
    tone(note, 0.12, 0.06, 'triangle');
    hiss(note * 2, 0.3, 0.05, 3);
  }
  if (v === 'pop') {
    hiss(1200, 1, 0.12, 0.5);
    tone(260, 0.5, 0.14, 'sine', 0.3);
  }
  if (v === 'thud') {
    tone(110, 0.8, 0.28, 'sine', 0.5);
    tone(300, 0.25, 0.35, 'triangle', 3);
  }
  if (v === 'peck') {
    tone(note, 0.12, 0.07, 'square');
    hiss(1800, 0.2, 0.03, 3);
  }
  if (v === 'flip') for (let i = 0; i < 9; i++) setTimeout(() => ctx && hiss(1500 + i * 130, 0.28, 0.035, 3), i * 45);
  if (v === 'bell') {
    for (const [m, g, d] of [[1, 0.35, 2.4], [2.76, 0.16, 1.2], [5.4, 0.07, 0.5]]) tone(784 * m, g, d);
  }
}

/** Fire everything between two moments of the same run. */
export function between(from: number, to: number, strikes: number) {
  if (!isOn() || to <= from || to - from > 500) return;
  const a = (from / 1000) % 60;
  const b = a + (to - from) / 1000;
  const hit = (s: number) => (s >= a && s < b) || (s + 60 >= a && s + 60 < b);
  if (Math.floor(from / 1000) !== Math.floor(to / 1000)) play('tick');
  for (const c of cues) if (hit(c.s)) play(c.voice, c.note);
  for (let i = 0; i < strikes; i++) if (hit(i)) play('bell');
}
