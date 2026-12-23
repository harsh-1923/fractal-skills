// Scaled dot-product attention, softmax(QKᵀ / √d) V, on six words with vectors
// picked by hand. The arithmetic is the real thing; the vectors are not learned.
export const rad = (deg) => (deg * Math.PI) / 180;
export const deg = (r) => (r * 180) / Math.PI;
const dir = (d, len = 1) => [len * Math.cos(rad(d)), len * Math.sin(rad(d))];
export const dot = (a, b) => a.reduce((n, v, i) => n + v * b[i], 0);
const times = (W, x) => W.map((row) => dot(row, x));

export function softmax(scores) {
  const top = Math.max(...scores), e = scores.map((v) => Math.exp(v - top)), sum = e.reduce((a, b) => a + b, 0);
  return e.map((v) => v / sum);
}

/** q, k and v are one row per word. seen(i, j): may word i read word j? */
export function attend(q, k, v, div, seen = () => true) {
  const scores = q.map((a) => k.map((b) => dot(a, b)));
  const shares = scores.map((row, i) => softmax(row.map((n, j) => (seen(i, j) ? n / div : -Infinity))));
  return { scores, shares, out: shares.map((row) => v[0].map((_, d) => row.reduce((n, a, j) => n + a * v[j][d], 0))) };
}

// What a word is, before it has read anything:
// water, money, thing, action, little word, not sure yet
const WORDS = {
  the: [0.02, 0.02, 0, 0, 1, 0],
  above: [0.02, 0.02, 0, 0, 1, 0],
  into: [0.02, 0.02, 0, 0, 1, 0],
  river: [1, 0.03, 1, 0, 0, 0],
  cash: [0.03, 1, 1, 0, 0, 0],
  rose: [0.4, 0.12, 0, 1, 0, 0],
  went: [0.12, 0.4, 0, 1, 0, 0],
  bank: [0.5, 0.5, 0.45, 0, 0, 1],
};
export const TEXTS = {
  river: ["The", "river", "rose", "above", "the", "bank"],
  cash: ["The", "cash", "went", "into", "the", "bank"],
};
export const HEADS = ["topic", "prev"];
export const LAST = 5;

const THING = 20, ACTION = 135, LITTLE = 250, TURN = 50; // directions, in degrees
const byColumn = (cols) => [0, 1].map((r) => cols.map((c) => c[r]));
const O = [0, 0], sub = (a, b) => a.map((v, i) => v - b[i]);
const toQuery = {
  // things look for actions, actions for things, and a word that isn't sure for a clear thing
  topic: byColumn([O, O, dir(ACTION, 1.9), dir(THING, 2.2), dir(60, 1.2), sub(dir(28, 2.4), dir(ACTION, 1.9 * 0.45)), O, O]),
  // my own place, turned back by one word
  prev: byColumn([O, O, O, O, O, O, dir(-TURN, 4), dir(90 - TURN, 4)]),
};
const toKey = {
  topic: byColumn([O, O, dir(THING, 2), dir(ACTION, 2), dir(LITTLE, 1.2), O, O, O]),
  prev: byColumn([O, O, O, O, O, O, [2, 0], [0, 2]]),
};
const toValue = byColumn([[0.9, 0], [0, 0.9], O, O, O, O, O, O]);

/** turn swings one word's query round, in degrees. 0 is as given. */
export function run({ text = "river", head = "topic", word = LAST, turn = 0, div = Math.SQRT2, see = "all" } = {}) {
  const words = TEXTS[text];
  const x = words.map((w, i) => [...WORDS[w.toLowerCase()], ...dir(i * TURN)]);
  const q = x.map((v) => times(toQuery[head], v)), k = x.map((v) => times(toKey[head], v)), v = x.map((a) => times(toValue, a));
  const c = Math.cos(rad(turn)), s = Math.sin(rad(turn)), [a, b] = q[word], given = deg(Math.atan2(b, a));
  q[word] = [a * c - b * s, a * s + b * c];
  const r = attend(q, k, v, div, (i, j) => see === "all" || j <= i);
  const at = x.map((n) => n.slice(0, 2));
  return { words, q, k, v, given, at, after: at.map((p, i) => p.map((n, d) => n + r.out[i][d])), ...r };
}
