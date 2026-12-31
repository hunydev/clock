import { describe, expect, it } from 'vitest';
import { momentAt } from '../src/machine';
import * as m from '../src/motion';

const DT = 1 / 240;
const wrap = (s: number) => ((s % 60) + 60) % 60;

describe('ball', () => {
  it('never teleports, including over the minute boundary', () => {
    const jumps: string[] = [];
    for (let s = 0; s < 60; s += DT) {
      const a = m.ballAt(s);
      const b = m.ballAt(wrap(s + DT));
      const v = Math.hypot(b.x - a.x, b.y - a.y) / DT;
      if (!(v < 1100)) jumps.push(`${s.toFixed(3)}s ${v.toFixed(0)}u/s`);
    }
    expect(jumps).toEqual([]);
  });

  it('strikes chime n on second n', () => {
    for (const c of m.CHIMES) {
      const b = m.ballAt(c.n);
      expect(b.x).toBeCloseTo(c.x, 3);
      expect(b.y + m.R).toBeCloseTo(c.y, 3);
    }
  });

  it('stays inside the scene', () => {
    for (let s = 0; s < 60; s += DT) {
      const b = m.ballAt(s);
      expect(b.x).toBeGreaterThan(20);
      expect(b.x).toBeLessThan(1580);
      expect(b.y).toBeGreaterThan(20);
      expect(b.y).toBeLessThan(m.FLOOR);
    }
  });
});

describe('chain', () => {
  it('returns every part to its start by the end of the minute', () => {
    const e = 59.999;
    expect(m.dominoAngles(e).every((a) => Math.abs(a) < 1e-6)).toBe(true);
    expect(m.carX(e)).toBeCloseTo(m.carX(0), 3);
    expect(m.weightDrop(e)).toBeCloseTo(0, 3);
    expect(m.balloonSize(e)).toBeCloseTo(1, 3);
    expect(m.seesawAngle(e)).toBeCloseTo(m.seesawAngle(0), 3);
    expect(m.trayAngle(e)).toBeCloseTo(m.trayAngle(0), 2);
  });

  it('moves every part continuously', () => {
    const parts: [string, (s: number) => number, number][] = [
      ['car', m.carX, 160],
      ['weight', m.weightDrop, 900],
      ['seesaw', m.seesawAngle, 12],
      ['tray', m.trayAngle, 2],
      ['wheel', m.wheelStep, 9],
      ['lift', m.liftStep, 14],
      ['peck', m.peck, 12],
      ['domino0', (s) => m.dominoAngles(s)[0], 8],
      ['domino8', (s) => m.dominoAngles(s)[8], 8],
    ];
    const bad: string[] = [];
    for (const [name, f, max] of parts) {
      for (let s = 0; s < 60 - DT; s += DT) {
        const v = Math.abs(f(s + DT) - f(s)) / DT;
        if (!(v <= max)) bad.push(`${name} ${s.toFixed(3)} ${v.toFixed(1)}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it('turns the pocket wheel with the ball, and all the way round by the end', () => {
    for (let s = 34; s < 39.3; s += 0.05) {
      const b = m.ballAt(s);
      const a = Math.atan2(b.y - m.WHEEL.y, b.x - m.WHEEL.x);
      const turned = (((-Math.PI / 2 - a) % (Math.PI * 2)) + Math.PI * 2 + 1e-9) % (Math.PI * 2);
      expect(turned / m.WHEEL.step).toBeCloseTo(m.wheelStep(s), 4);
    }
    expect(m.wheelStep(39.35)).toBeCloseTo(5, 6);
    expect(m.wheelStep(59.99)).toBeCloseTo(12, 6);
  });

  it('never lets a domino pass through the next one', () => {
    const { d, h, w } = m.DOMINO;
    for (let s = 16; s < 42; s += 0.02) {
      const a = m.dominoAngles(s);
      for (let i = 0; i < a.length - 1; i++) {
        const depth = (h * Math.sin(a[i]) - d) * Math.cos(a[i + 1]) - h * Math.cos(a[i]) * Math.sin(a[i + 1]);
        expect(depth).toBeLessThan(-w + 0.01);
      }
    }
  });
});

describe('display', () => {
  it('is half way through the flip exactly on the minute, and settled soon after', () => {
    expect(m.flipProgress(0, 0.5)).toBeCloseTo(0.5, 2);
    expect(m.flipProgress(-0.33, 0)).toBe(0);
    expect(m.flipProgress(0.33, 1)).toBe(1);
  });
  it('shows the old and new minute either side of the boundary', () => {
    const noon = new Date(2026, 11, 31, 12, 0, 0).getTime();
    const before = momentAt(noon - 100);
    const after = momentAt(noon + 100);
    expect([before.from, before.to]).toEqual(['1159', '1200']);
    expect([after.from, after.to]).toEqual(['1159', '1200']);
    expect(before.u).toBeCloseTo(-0.1, 3);
    expect(after.u).toBeCloseTo(0.1, 3);
    expect(momentAt(noon + 40_000).from).toBe('1200');
    expect(after.strikes).toBe(12);
    const newYear = momentAt(new Date(2027, 0, 1).getTime() - 100);
    expect([newYear.from, newYear.to]).toEqual(['2359', '0000']);
  });
  it('has ten distinct digits', () => {
    const key = (x: string) => [...x].sort().join('');
    expect(new Set(m.SEGMENTS.map(key)).size).toBe(10);
  });
});
