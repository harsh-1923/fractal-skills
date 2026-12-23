export const seeded = (a) => () => {
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return (((t ^ (t >>> 14)) >>> 0) + 0.5) / 4294967296;
};
export const normal = (u) => Math.sqrt(-2 * Math.log(u())) * Math.cos(2 * Math.PI * u());
/** Where something moving steadily is, between two walls at 0 and w. */
export const bounce = (x, w) => { const m = ((x % (2 * w)) + 2 * w) % (2 * w); return m > w ? 2 * w - m : m; };
