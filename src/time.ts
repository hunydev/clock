/** Real time, corrected for the error of the device clock. */

let offset = 0; // applied, ms
let target = 0; // measured, ms
let last = performance.now();

const params = new URLSearchParams(location.search);
/** ?at=23:59:50 starts the machine at that time of day, for a look at one moment. */
const at = params.get('at')?.match(/^(\d{1,2}):(\d{2})(?::(\d{2}(?:\.\d+)?))?$/);
/** ?still freezes it there. */
const still = params.has('still');
let shift = 0;
let frozen = 0;
if (at) {
  const d = new Date();
  const from = d.getTime();
  d.setHours(+at[1], +at[2], 0, 0);
  frozen = d.getTime() + Number(at[3] ?? 0) * 1000;
  shift = frozen - from;
}

export function now(): number {
  if (at && still) return frozen;
  const t = performance.now();
  const dt = t - last;
  last = t;
  const gap = target - offset;
  // Large errors jump; small ones are worked off at 5% so nothing visibly skips.
  if (Math.abs(gap) > 1500) offset = target;
  else offset += Math.sign(gap) * Math.min(Math.abs(gap), dt * 0.05);
  return Date.now() + offset + shift;
}

/** Ask the server for the time a few times and trust the quickest answer. */
export async function sync(): Promise<void> {
  let best = Infinity;
  let error = 0;
  for (let i = 0; i < 4; i++) {
    try {
      const sent = performance.now();
      const res = await fetch('/now', { cache: 'no-store' });
      const server = Number(await res.text());
      const trip = performance.now() - sent;
      if (!res.ok || !(server > 1.7e12)) return;
      if (trip < best) {
        best = trip;
        error = server + trip / 2 - Date.now();
      }
    } catch {
      return; // offline: the device clock is all there is
    }
  }
  // Within the measuring error the device clock is as good as the answer.
  target = Math.abs(error) > best / 2 + 20 ? error : 0;
}
