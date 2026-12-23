import assert from "node:assert/strict";
import { R } from "../../scripts/rapier.mjs";
import { recorder } from "../../kit/physics.mjs";
import { hopper, out, share, row, jammed, arch, radii, WIDTHS, GRAINS, SECONDS, HZ, FEW } from "./model.mjs";
const near = (a, b, e, t) => assert.ok(Math.abs(a - b) <= e, `${t}: ${a} vs ${b}`);
// The engine: a dropped ball falls g t² / 2.
const w = new R.World({ x: 0, y: -9.81 }); w.timestep = 1 / HZ;
const b = w.createRigidBody(R.RigidBodyDesc.dynamic()); w.createCollider(R.ColliderDesc.ball(0.05), b);
for (let i = 0; i < HZ; i++) w.step();
near(-b.translation().y, 4.905, 0.03, "falls 4.9 m in a second"); w.free();
// Discs in a flat hopper (To, Lai & Pak, 2001): nearly always jams at 2 wide, and seldom past about 5.
assert.ok(share(2) > 0.97, `2 wide: ${share(2)}`);
for (const x of WIDTHS.filter((x) => x >= 5)) assert.ok(share(x) <= 0.2, `${x} wide: ${share(x)}`);
assert.equal(share(7), 0, "7 wide never jams");
WIDTHS.slice(1).forEach((x, i) => assert.ok(share(x) <= share(WIDTHS[i]) + 0.1, `wider jams less at ${x}`));
// What the page pours is what the table says, in any order.
const pour = recorder((width, seed) => hopper(R, width, seed), { seconds: SECONDS, hz: HZ });
let arches = 0;
for (const [x, seed] of [[2, 1], [2.5, 3], [3.5, 4], [4.5, 1], [4.5, 3], [7, 5]]) {
  const tape = pour(x, seed), mid = [...tape.at(3.21)];
  assert.equal(out(tape.at(SECONDS)), row(x)[seed - 1], `${x} wide, try ${seed}`);
  assert.deepEqual([...tape.at(3.21)], mid, "reading back changes nothing");
  const end = tape.at(SECONDS), stuck = GRAINS - row(x)[seed - 1] > FEW;
  assert.equal(jammed(tape, SECONDS), stuck, `${x} wide jammed`);
  if (stuck) { const a = arch(end, x, seed); assert.ok(a.length >= 1, `an arch at ${x}`); arches++; }
  // Grains don't pass through each other.
  let deep = 0; const r = radii(seed);
  for (let i = 0; i < GRAINS; i++) for (let j = 0; j < i; j++) if (end[2 * i + 1] > -1 && end[2 * j + 1] > -1) deep = Math.max(deep, r[i] + r[j] - Math.hypot(end[2 * i] - end[2 * j], end[2 * i + 1] - end[2 * j + 1]));
  assert.ok(deep < 0.1, `overlap ${deep}`);
}
console.log("hopper ok", arches, "arches;", WIDTHS.map((x) => `${x}:${Math.round(share(x) * 100)}%`).join(" "));
