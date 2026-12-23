// One desk, first come first served. Jobs average 1 minute, so the gap between
// arrivals is 1 / load. Both are lognormal with the same spread.
const N = 6000;
const z = (() => {
  // Seeded, so the same settings always give the same crowd, and moving a
  // slider bends one story instead of drawing a new one.
  let a = 11;
  const u = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return (((t ^ (t >>> 14)) >>> 0) + 0.5) / 4294967296;
  };
  return Array.from({ length: N * 2 }, () => Math.sqrt(-2 * Math.log(u())) * Math.cos(2 * Math.PI * u()));
})();
const spreadOut = (cv, zi) => {
  const v = Math.log(1 + cv * cv);
  return Math.exp(Math.sqrt(v) * zi - v / 2);
};

export const HOUR = 60;

export function people(load, spread, n = N) {
  const out = [];
  let at = 0, free = 0;
  for (let i = 0; i < n; i++) {
    at += spreadOut(spread, z[2 * i]) / load;
    const job = spreadOut(spread, z[2 * i + 1]);
    const start = Math.max(at, free);
    free = start + job;
    out.push({ i, at, start, end: free, job });
  }
  return out;
}

export function averageWait(load, spread) {
  const all = people(load, spread);
  return all.reduce((s, p) => s + p.start - p.at, 0) / all.length;
}

/** Kingman's approximation, for checking the simulation. */
export const kingman = (load, spread) => (load / (1 - load)) * spread * spread;

export function model({ load, spread }) {
  const hour = people(load, spread, 90).filter((p) => p.at < HOUR);
  const waitingAt = (t) => hour.filter((p) => p.at <= t && p.start > t);
  const trace = [];
  for (let t = 0; t <= HOUR; t += 0.25) trace.push([t, waitingAt(t).length]);
  return { hour, trace };
}
