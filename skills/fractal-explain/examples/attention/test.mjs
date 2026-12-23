import assert from "node:assert/strict";
import { attend, dot, run, softmax, LAST } from "./model.mjs";
import { normal, seeded } from "./seeded.mjs";
const near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m}: ${a}, expected ${b}`);

// The worked example in Alammar's "The Illustrated Transformer":
// scores 112 and 96, keys 64 long, so divided by 8, give 0.88 and 0.12.
const [a, b] = softmax([112 / Math.sqrt(64), 96 / Math.sqrt(64)]);
near(a, 0.88, 0.005, "published share"); near(b, 0.12, 0.005, "published share");

// Vaswani et al. 2017, footnote 4: with random parts of variance 1, q·k has variance d.
// That is why the scores are divided by √d.
const u = seeded(4), row = (d) => Array.from({ length: d }, () => normal(u));
for (const d of [4, 64]) {
  let n = 0; const N = 20000;
  for (let i = 0; i < N; i++) n += dot(row(d), row(d)) ** 2;
  near(n / N / d, 1, 0.05, `variance of q·k at d = ${d}`);
}

// Without places, shuffling the words only shuffles the answers.
const Q = [0, 1, 2, 3].map(() => row(3)), K = Q.map(() => row(3)), V = Q.map(() => row(2)), p = [2, 0, 3, 1];
const one = attend(Q, K, V, 1.7).out, two = attend(p.map((i) => Q[i]), p.map((i) => K[i]), p.map((i) => V[i]), 1.7).out;
p.forEach((i, j) => one[i].forEach((v, d) => near(two[j][d], v, 1e-12, "shuffled")));

// Limits: a huge divisor gives a plain average, a tiny one gives the best match alone.
for (const n of run({ div: 1e9 }).shares[LAST]) near(n, 1 / 6, 1e-6, "average");
near(Math.max(...run({ div: 1e-3 }).shares[LAST]), 1, 1e-6, "winner takes all");

// With no looking ahead, changing a later word can't change an earlier answer.
const K2 = K.with(3, row(3)), V2 = V.with(3, row(2)), before = (i, j) => j <= i;
const m1 = attend(Q, K, V, 1, before).out, m2 = attend(Q, K2, V2, 1, before).out;
assert.deepEqual(m1.slice(0, 3), m2.slice(0, 3)); assert.notDeepEqual(m1[3], m2[3]);
assert.deepEqual(run({ see: "past" }).shares[0], [1, 0, 0, 0, 0, 0]);

for (const text of ["river", "cash"]) for (const head of ["topic", "prev"]) for (const see of ["all", "past"])
  for (const r of run({ text, head, see, turn: 70, word: 2 }).shares) near(r.reduce((x, y) => x + y), 1, 1e-12, "shares add up");

// What the piece says about its own sentences.
const r = run({ text: "river" }), c = run({ text: "cash" });
assert.deepEqual(r.at[LAST], c.at[LAST]);
assert.ok(r.after[LAST][0] > 2 * r.after[LAST][1] && c.after[LAST][1] > 2 * c.after[LAST][0]);
for (let i = 1; i < 6; i++) { const s = run({ head: "prev", see: "past" }).shares[i]; assert.equal(s.indexOf(Math.max(...s)), i - 1); }
if (process.argv[2]) for (const o of [{}, { turn: 107 }, { turn: 222 }, { see: "past" }, { head: "prev", see: "past" }, { head: "prev" }, {div:.25},{div:16}]) {
  const m = run(o); console.log(JSON.stringify(o), "bank ->", m.after[LAST].map((v) => v.toFixed(2)).join()); for (const s of m.shares) console.log("  ", s.map((v) => String(Math.round(v * 100)).padStart(4)).join(""));
}
console.log("attention ok");
