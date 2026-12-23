import { OUT } from "./tries.mjs";
// Lengths are in grains: 1 is the average grain's width.
export const GRAINS = 220, SECONDS = 7, HZ = 240, BIN = 14, TRIES = 100, WIDTHS = Array.from({ length: 21 }, (_, i) => 2 + i / 4);
const UNIT = 0.1, GONE = -99, SLOPE = Math.tan((40 * Math.PI) / 180);
/** Fewer than this left behind is a few grains resting on the slope, not a jam. */
export const FEW = 22;
const seeded = (a) => () => {
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return (((t ^ (t >>> 14)) >>> 0) + 0.5) / 4294967296;
};
/** Where the slope meets the upright wall. */
export const shoulder = (width) => ((BIN - width) / 2) * SLOPE;
const sizes = (seed) => { const u = seeded(seed + 1000); return Array.from({ length: GRAINS }, () => 0.45 + 0.1 * u()); };
const cache = new Map();
export const radii = (seed) => cache.get(seed) ?? cache.set(seed, sizes(seed)).get(seed);

/** A bin filled with the gate shut, then opened at 0 s. State: x, y of each grain. */
export function hopper(R, width, seed, hz = HZ) {
  const u = seeded(seed), r = radii(seed), world = new R.World({ x: 0, y: -9.81 }), top = shoulder(width);
  world.timestep = 1 / hz;
  // As it comes, the engine lets loaded grains sink a fifth of the way into each
  // other, and soft grains squeeze out of arches: half as many jams at 4 wide.
  world.integrationParameters.contact_natural_frequency = 90;
  const wall = (ax, ay, bx, by) => world.createCollider(R.ColliderDesc.segment({ x: ax * UNIT, y: ay * UNIT }, { x: bx * UNIT, y: by * UNIT }).setFriction(0.5).setRestitution(0.1));
  for (const s of [-1, 1]) {
    wall((s * width) / 2, 0, (s * BIN) / 2, top);
    wall((s * BIN) / 2, top, (s * BIN) / 2, 90);
  }
  const gate = wall(-width / 2, 0, width / 2, 0);
  const grains = r.map((radius, i) => {
    const x = -BIN / 2 + 1 + (i % 11) * 1.19 + 0.15 * u(), y = top + 1 + Math.floor(i / 11) * 1.15;
    const body = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(x * UNIT, y * UNIT));
    world.createCollider(R.ColliderDesc.ball(radius * UNIT).setFriction(0.5).setRestitution(0.1), body);
    return body;
  });
  for (let i = 0; i < 1.5 * hz; i++) world.step();
  world.removeCollider(gate, true);
  return {
    step() {
      world.step();
      grains.forEach((b, i) => { if (b && b.translation().y < -8 * UNIT) { world.removeRigidBody(b); grains[i] = null; } });
    },
    read: () => grains.flatMap((b) => { if (!b) return [0, GONE]; const p = b.translation(); return [p.x / UNIT, p.y / UNIT]; }),
    free: () => world.free(),
  };
}
export const out = (state) => { let n = 0; for (let i = 1; i < state.length; i += 2) n += state[i] < -1; return n; };
/** Stuck: nothing has left for a second, and there's plenty still to come. */
export const jammed = (tape, t) => { const n = out(tape.at(t)); return t >= 1 && GRAINS - n > FEW && out(tape.at(t - 1)) === n; };

/** The grains that bridge the gap: the lowest chain of touching grains from one side to the other. */
export function arch(state, width, seed) {
  const r = radii(seed), len = Math.hypot((BIN - width) / 2, shoulder(width)), nx = shoulder(width) / len, ny = (BIN - width) / 2 / len;
  const g = r.map((q, i) => ({ i, x: state[2 * i], y: state[2 * i + 1], r: q })).filter((p) => p.y > -1);
  // Distance to a sloping side, whose foot is the edge of the opening.
  const side = (p, s) => {
    const dx = s * p.x - width / 2, along = (dx * (BIN - width)) / 2 / len + (p.y * shoulder(width)) / len;
    return along < 0 ? Math.hypot(dx, p.y) : Math.abs(p.y * ny - dx * nx);
  };
  const cost = (p) => 1 + Math.max(0, p.y) ** 2, best = new Map(), from = new Map(), open = new Set();
  for (const p of g) if (side(p, -1) < p.r + 0.06) { best.set(p, cost(p)); open.add(p); }
  while (open.size) {
    let p = null;
    for (const q of open) if (!p || best.get(q) < best.get(p)) p = q;
    open.delete(p);
    if (side(p, 1) < p.r + 0.06) { const path = []; for (let q = p; q; q = from.get(q)) path.push(q.i); return path; }
    for (const q of g) {
      if (q === p || Math.hypot(q.x - p.x, q.y - p.y) > p.r + q.r + 0.05) continue;
      const c = best.get(p) + cost(q);
      if (c < (best.get(q) ?? Infinity)) { best.set(q, c); from.set(q, p); open.add(q); }
    }
  }
  return [];
}

/** Every pour made ahead by tries.build.mjs: how many grains got out. */
export const row = (width) => OUT[WIDTHS.indexOf(width)];
export const share = (width) => row(width).filter((n) => GRAINS - n > FEW).length / TRIES;
