import assert from "node:assert/strict";
import { averageWait, kingman, people } from "./model.mjs";

assert.equal(averageWait(0.95, 0), 0, "no spread, no waiting, however busy");
for (const load of [0.5, 0.7, 0.8]) {
  const [sim, theory] = [averageWait(load, 1), kingman(load, 1)];
  assert.ok(Math.abs(sim / theory - 1) < 0.3, `load ${load}: simulated ${sim.toFixed(2)}, Kingman ${theory.toFixed(2)}`);
}
const p = people(0.8, 1);
const busy = p.reduce((s, q) => s + q.job, 0) / p.at(-1).end;
assert.ok(Math.abs(busy - 0.8) < 0.04, `desk busy ${busy.toFixed(3)} of the time`);
console.log("ok", [0.5, 0.8, 0.9, 0.95].map((l) => [l, averageWait(l, 1).toFixed(1), kingman(l, 1).toFixed(1)].join(" ")).join(" | "));
