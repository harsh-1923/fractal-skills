// The attention film. Everything on screen is worked out from t; numbers come from
// ../model.mjs. The line numbers are story.mjs's.
import { run, LAST } from "../model.mjs";
import { track, mix, blend, ease } from "/stage.js";

const M = { river: run({ text: "river" }), cash: run({ text: "cash" }) };
const INK = "#1b1d22", MUTE = "#8b9099", FAINT = "#d5d8dd", BANK = "#c2410c", ASK = "#b5177a", KEY = "#0b63c4", GIVE = "#0b8050";
const KIND = ["helper", "a thing", "an action", "helper", "helper"], SIZE = 64, GAP = 58;
const pct = (v) => (v < 0.01 ? "<1%" : `${Math.round(v * 100)}%`);
const map = (p) => [560 + p[0] * 600, 690 - p[1] * 385];

export default function scene({ cue, g, end }) {
  const on = (n, phrase, d) => cue(n, phrase, d), S = cue.start, E = cue.end;
  const row = (text) => {
    const w = M[text].words.map((s) => g.width(s, SIZE, s === "bank" ? 600 : 400)), all = w.reduce((a, b) => a + b, 0) + GAP * 5;
    let x = 960 - all / 2;
    return w.map((v) => { const c = x + v / 2; x += v + GAP; return c; });
  };
  const XS = { river: row("river"), cash: row("cash") };
  const swap = track(0).to(on(33, "change the sentence"), 1, 0.9), X = (i, t) => mix(XS.river[i], XS.cash[i], swap(t));

  // ---- the sentence
  const rowY = track(560).to(on(7, "the part that"), 950, 1.4).to(E(17, 0.5), 620, 1.2).to(on(23, "so the question"), 950, 1.2).to(S(38, -0.3), 700, 1.3);
  const words = [0, 1, 2, 3, 4].map((i) => track(0).to(on(4, "the rest") + i * 0.12, 1, 0.7));
  const bankIn = track(0).to(on(1, "bank", -0.1), 1, 0.7), bankSize = track(2.4).to(on(4, "here's"), 1, 1.1).to(S(41, -0.5), 2.4, 1.4);
  const bankAt = track(0).to(on(4, "here's"), 1, 1.1).to(S(41, -0.5), 0, 1.4);
  const lit = [0, 1, 2, 3, 4].map(() => track(0)), dim = [0, 1, 2, 3, 4].map(() => track(0));
  const light = (i, t, v, s = 0.5) => lit[i].to(t, v, s), fade = (list, t, v, s = 0.5) => list.forEach((i) => dim[i].to(t, v, s));
  light(1, on(6, "another word"), 1); light(1, on(7, "the part that"), 0);
  fade([0, 2, 3, 4], on(15, "nothing to say"), 0.75); fade([0, 2, 3, 4], E(15, 0.6), 0);
  light(1, on(16, "picked out river"), 1); fade([0, 2, 3, 4], on(16, "skipped"), 0.75);
  light(1, S(17), 0); fade([0, 2, 3, 4], S(17), 0);
  fade([2], on(20, "so no", 0.1), 0.75); fade([0, 3, 4], on(20, "helpers so no", 0.6), 0.75); light(1, on(20, "yes"), 1);
  fade([0, 2, 3, 4], S(23), 0); light(1, S(23), 0);
  light(1, on(24, "here is"), 1); light(1, S(29), 0);
  light(1, on(31, "river means"), 1); light(1, S(33), 0);
  light(1, on(35, "cash"), 1); fade([0, 2, 3, 4], on(35, "cash"), 0.5); light(1, S(38, -0.3), 0); fade([0, 2, 3, 4], S(38, -0.3), 0);
  light(1, on(40, "finds"), 1); fade([0, 2, 3, 4], on(40, "each word"), 0.8);
  const gone = track(1).to(S(41, -0.6), 0, 0.9); // everything but bank, at the end
  const close = track(1).to(end - 0.9, 0, 0.8);

  // ---- scene 1 and 2
  const name = track(0).to(on(7, "attention", -0.1), 1, 0.8).to(S(8, -0.7), 0, 0.6);
  const nums = track(0).to(on(8, "it only has numbers"), 1, 0.7).to(S(9), 0, 0.6);
  const axes = track(0).to(on(8, "a map"), 1, 1.2), right = track(0).to(on(9, "right"), 1, 0.7), up = track(0).to(on(9, "up"), 1, 0.7);
  const mapOn = track(1).to(S(17), 0, 0.8).to(S(29), 1, 0.9).to(on(34, "which of you"), 0.16, 0.6).to(S(35), 1, 0.7).to(S(38, -0.3), 0, 0.8);
  const river = track(0).to(on(10, "river"), 1, 1.3), riverOn = track(1).to(S(33, 0.4), 0, 0.6).to(on(37, "two meanings"), 1, 0.7);
  const cash = track(0).to(on(10, "cash"), 1, 1.1), cashOn = track(1).to(S(13), 0, 0.7).to(on(33, "change the sentence"), 1, 0.9);
  const lift = track(0).to(on(11, "where"), 1, 1.2), land = track(0).to(on(12, "somewhere"), 1, 1.1);
  const either = track(0).to(on(12, "could be either"), 1, 0.8).to(S(13), 0, 0.6);
  const hope = track(0).to(on(13, "should slide"), 1, 1.2), hopeOn = track(1).to(S(16), 0, 0.6);
  const B0 = M.river.at[LAST], even = B0.map((v, k) => v + M.river.v.reduce((s, r) => s + r[k], 0) / 6);
  const pos = track(B0).to(on(15, "only moves"), even, 1.6).to(S(16), B0, 1).to(on(31, "slides", -0.1), M.river.after[LAST], 2.4).to(S(33, 0.2), B0, 1.2).to(on(36, "goes up"), M.cash.after[LAST], 2.4);
  const trail = track(0).to(on(15, "only moves"), 1, 0.2).to(S(16), 0, 0.6).to(on(31, "slides", -0.1), 1, 0.2).to(S(33), 0, 0.5).to(on(36, "goes up"), 1, 0.2);
  const say1 = track(0).to(on(32, "riverbank"), 1, 0.6).to(S(33), 0, 0.5), both = track(0).to(on(37, "two meanings"), 1, 0.8);

  // ---- lines between words
  const evenArcs = track(0).to(on(14, "listen to"), 1, 1), evenOff = track(1).to(S(16), 0, 0.6);
  const oneArc = track(0).to(on(16, "picked out river"), 1, 0.9).to(S(17), 0, 0.6);
  const real = track(0).to(on(30, "passes on"), 1, 1).to(S(32, 0.6), 0, 0.8).to(on(35, "cash"), 1, 0.9).to(S(37), 0, 0.7).to(on(40, "finds"), 1, 0.9);
  const value = track(0).to(on(30, "its value"), 1, 0.6).to(S(32, 0.6), 0, 0.6);
  const flow = track(0).to(on(30, "passes on"), 1, 0.6);
  const turn = [1, 2, 3, 4, 0].map((_, i) => track(0).to(on(38, "every word") + i * 0.45, 1, 0.5)), allOff = track(1).to(S(40), 0, 0.7);
  const waves = [on(39, "does it again"), on(39, "dozens"), on(39, "each time")].map((t) => track(0).to(t, 1, 0.35).to(t + 0.4, 0, 1));

  // ---- the question and the labels
  const ask = track(0).to(on(18, "which of you"), 1, 0.8), askOut = track(0).to(on(23, "becomes"), 1, 0.9);
  const ask2 = track(0).to(on(34, "which of you"), 1, 0.7).to(S(35), 0, 0.5);
  const tags = [0, 1, 2, 3, 4].map((i) => track(0).to(on(19, "a label") + i * 0.32, 1, 0.6).to(i === 1 ? on(24, "here is") : on(23, "becomes"), 0, 0.5).to(on(34, "a thing") + i * 0.1, 1, 0.5).to(on(35, "cash") - 0.2, 0, 0.4));
  const query = track(0).to(on(21, "the query"), 1, 0.6).to(S(23), 0, 0.5), keys = track(0).to(on(21, "a key"), 1, 0.6).to(S(23), 0, 0.5);
  const look = [[2, on(20, "rose"), on(20, "so no", 0.6)], [4, on(20, "the words the"), on(20, "helpers so no", 0.9)], [3, on(20, "above"), on(20, "helpers so no", 0.9)], [0, on(20, "the words the"), on(20, "helpers so no", 0.9)], [1, on(20, "river"), S(21)]].map(([i, a, b]) => [i, track(0).to(a, 1, 0.45).to(b, 0, 0.4)]);

  // ---- arrows
  const O = [860, 500], tip = (v, k = 172) => [O[0] + v[0] * k, O[1] - v[1] * k], Q = M.river.q[LAST], K = M.river.k;
  const qa = track(0).to(on(23, "becomes"), 1, 1.1), arrows = track(1).to(on(27, "the more"), 0, 0.7);
  const ka = [[1, on(24, "here is"), "river"], [2, on(26, "here's rose"), "rose"], [4, on(26, "here's the word"), "the"]].map(([i, t, s]) => [i, s, track(0).to(t, 1, 1)]);
  const glow = track(0).to(on(25, "same way"), 1, 0.6).to(S(26), 0, 0.5), no = track(1).to(on(26, "no match"), 0.3, 0.6);

  // ---- shares
  const bars = track(0).to(on(27, "the more"), 1, 1.3).to(S(29, -0.2), 0, 0.8), counts = [0, 1, 2, 3, 4, 5].map((i) => {
    const n = i === 1 ? on(28, "eighty") : i === LAST ? on(28, "thirteen") : on(28, "the other four");
    return track(0).to(n, 1, 0.5).to(S(32, 0.6), 0, 0.6).to(on(35, "cash", 0.3), 1, 0.5).to(S(37), 0, 0.6);
  });
  const recap = [["ask", ASK, on(40, "asks")], ["match", KEY, on(40, "finds")], ["move", GIVE, on(40, "takes on")]].map(([s, c, t]) => [s, c, track(0).to(t, 1, 0.6)]);

  return (t) => {
    const fin = close(t), y = rowY(t), sw = swap(t), rest = gone(t) * fin, m = sw < 0.5 ? M.river : M.cash, x = (i) => X(i, t);
    const top = (i) => [x(i), y - 62], tall = (i, j, most) => Math.min(most, Math.abs(x(i) - x(j)) * 0.34 + 24);
    const inMap = mapOn(t) * axes(t) > 0.5;

    // ---- the map
    const mo = mapOn(t) * rest;
    if (mo > 0) {
      const o = map([0, 0]);
      g.line(o, map([1.62, 0]), { color: FAINT, alpha: mo, grow: axes(t) });
      g.line(o, map([0, 1.5]), { color: FAINT, alpha: mo, grow: axes(t) });
      g.text("more about water →", map([1.62, 0])[0], o[1] + 48, { size: 32, color: MUTE, align: "right", alpha: mo * right(t) });
      g.text("↑ more about money", o[0] - 12, map([0, 1.5])[1] - 20, { size: 32, color: MUTE, align: "left", alpha: mo * up(t) });
      const place = (p, s, f, from, a, side) => {
        const c = map(p), l = side ? [c[0] + 24 + g.width(s, 42, 600) / 2, c[1] + 14] : [c[0], c[1] - 28];
        g.dot(c[0], c[1], 13 * ease(Math.max(0, f * 2 - 1)), { alpha: a });
        const w = mix(from, l, f);
        g.text(s, w[0], w[1], { size: mix(SIZE, 42, f), weight: 600, alpha: a * Math.min(1, f * 5) });
      };
      if (river(t) > 0) place(M.river.at[1], "river", river(t), [XS.river[1], 950], mo * riverOn(t));
      if (cash(t) > 0) place(M.cash.at[1], "cash", cash(t), [map(M.cash.at[1])[0] + 100, -60], mo * cashOn(t), true);
      const b = map(B0), e = either(t);
      for (const to of [M.river.at[1], M.cash.at[1]]) g.line(mix(b, map(to), 0.2), mix(b, map(to), 0.8), { color: BANK, w: 3, dash: [4, 14], alpha: mo * 0.6 * e, grow: e });
      const goal = map([1.28, 0.575]);
      g.line([b[0] + 26, b[1] - 1], goal, { color: MUTE, w: 4, dash: [4, 16], head: 24, alpha: mo * hopeOn(t), grow: hope(t) });
      if (both(t) > 0) {
        const r = map(M.river.after[LAST]);
        g.line(b, r, { color: GIVE, w: 6, alpha: mo * both(t) });
        g.dot(r[0], r[1], 15, { color: BANK, alpha: mo * both(t) });
        g.text("bank", r[0], r[1] - 32, { size: 46, weight: 600, color: BANK, alpha: mo * both(t) });
      }
      const c = map(pos(t)), tr = trail(t);
      g.line(b, c, { color: GIVE, w: 6, alpha: mo * tr });
      g.dot(b[0], b[1], 13, { color: BANK, alpha: mo * tr * 0.28 });
      const l = land(t), up1 = lift(t), hover = [980, 210 + Math.sin(t * 2.2) * 7 * (1 - l)], lab = [c[0], c[1] - 32];
      g.dot(c[0], c[1], 15 * ease(Math.max(0, l * 2 - 1)), { color: BANK, alpha: mo });
      const w = mix([mix(XS.river[LAST], hover[0], up1 ** 4), mix(950, hover[1], up1)], lab, l), s1 = say1(t);
      g.text("bank", w[0], w[1], { size: mix(SIZE, 46, Math.max(up1 * 0.3, l)), weight: 600, color: BANK, alpha: mo * Math.min(1, up1 * 5) * (1 - s1) });
      g.text("river bank", w[0], w[1], { size: 46, weight: 600, color: BANK, alpha: mo * s1 });
      g.text("?", w[0] + 105, w[1], { size: 64, weight: 600, color: BANK, alpha: mo * up1 * (1 - l) });
    }

    // ---- lines between words
    const share = m.shares[LAST], bridge = (i, j, w, a, grow, most, bead) => g.arc(top(i), top(j), tall(i, j, most), { color: GIVE, w, alpha: a * rest, grow, bead, r: 8 + w * 0.5 });
    const ev = evenArcs(t) * evenOff(t);
    for (let i = 0; i < LAST; i++) {
      if (ev > 0) bridge(i, LAST, 4, ev * 0.7, evenArcs(t), 110, t * 0.45 + i * 0.19);
      if (real(t) > 0) bridge(i, LAST, 1.5 + share[i] * 15, real(t) * (share[i] > 0.1 ? 0.9 : 0.4), real(t), inMap ? 110 : 250, flow(t) && share[i] > 0.1 ? t * 0.55 : null);
    }
    if (oneArc(t) > 0) bridge(1, LAST, 10, oneArc(t) * 0.9, oneArc(t), 110, t * 0.5);
    const pulse = Math.max(...waves.map((w) => w(t)));
    turn.forEach((f, i) => {
      const a = f(t) * allOff(t);
      if (a > 0) m.shares[i].concat().forEach((s, j) => { if (i !== j) bridge(j, i, 1.2 + s * 9 + pulse * s * 7, a * (0.22 + s * 0.6 + pulse * 0.2), f(t), 250, s > 0.3 ? t * 0.5 + i * 0.2 : null); });
    });
    // The last word has no turn of its own above: its lines are the ones we followed.
    const own = turn[4](t) * allOff(t);
    if (own > 0) m.shares[LAST].forEach((s, j) => { if (j !== LAST) bridge(j, LAST, 1.2 + s * 9 + pulse * s * 7, own * (0.22 + s * 0.6 + pulse * 0.2), own, 250, s > 0.3 ? t * 0.5 : null); });
    g.text("value", mix(x(1), x(LAST), 0.5), y - 166, { size: 40, weight: 600, color: GIVE, alpha: value(t) * rest });

    // ---- the question and the labels
    const q1 = ask(t) * (1 - askOut(t)), q2 = ask2(t), qy = y - 165, qx = x(LAST) + 74, say = "Which of you names a thing?";
    if (q1 + q2 > 0) {
      const a = Math.max(q1, q2) * rest, f = q2 > 0 ? 0 : askOut(t), p = mix([qx - g.width(say, 54) / 2, qy], [O[0] + 180, O[1] - 90], f);
      g.text(say, p[0], p[1] + (1 - Math.max(ask(t) * (q1 > 0), q2)) * 18, { size: mix(54, 16, f), color: ASK, alpha: a });
      g.line([x(LAST), qy + 24], [x(LAST), y - 70], { color: ASK, w: 4, alpha: a * (1 - f) });
      g.text("query", qx, qy - 66, { size: 44, weight: 600, color: ASK, align: "right", alpha: query(t) * rest });
    }
    for (const [i, f] of look) if (f(t) > 0) g.arc([x(LAST), y - 62], [x(i), y - 62], tall(i, LAST, 74), { color: i === 1 ? GIVE : ASK, w: 5, alpha: f(t) * rest, grow: f(t) });
    tags.forEach((f, i) => { const v = f(t), k = dim[i](t); g.text(KIND[i], x(i), y + 62 + (1 - v) * 12, { size: 33, color: blend(KEY, MUTE, k), alpha: v * rest * (1 - k * 0.3) }); });
    g.text("keys", mix(x(1), x(3), 0.5), y + 130, { size: 44, weight: 600, color: KEY, alpha: keys(t) * rest });

    // ---- arrows
    const ar = arrows(t) * rest;
    if (qa(t) > 0 && ar > 0) {
      const gl = glow(t);
      for (const v of [Q, K[1]]) g.line(O, tip(v), { color: GIVE, w: 54, alpha: ar * gl * 0.16 });
      for (const [i, s, f] of ka) {
        const v = f(t), e = tip(K[i]), a = ar * (i === 1 ? 1 : no(t)), u = Math.hypot(...K[i]);
        if (v <= 0) continue;
        g.line(O, e, { color: KEY, w: 7, head: 32, alpha: a, grow: v });
        const l = i === 1 ? [e[0] + 74, e[1] + 34] : [e[0] + (K[i][0] / u) * 50, e[1] - (K[i][1] / u) * 50 + 14], w = i === 1 ? mix([x(1), y + 62], l, v) : l;
        g.text(s, w[0], w[1], { size: 44, color: KEY, alpha: a * v });
      }
      const e = tip(Q);
      g.line(O, e, { color: ASK, w: 10, head: 40, alpha: ar, grow: qa(t) });
      g.text("bank’s question", e[0] - 70, e[1] - 34, { size: 44, color: ASK, alpha: ar * Math.max(0, qa(t) * 2 - 1) });
    }

    // ---- shares
    for (let i = 0; i <= LAST; i++) {
      const h = Math.max(4, share[i] * 640) * bars(t);
      if (bars(t) > 0) g.rect(x(i) - 42, y - 78 - h, 84, h, { color: GIVE, alpha: Math.min(1, bars(t) * 4) * rest });
      g.text(pct(share[i]), x(i), y + 62, { size: 38, color: GIVE, weight: share[i] > 0.1 ? 600 : 400, alpha: counts[i](t) * rest });
      if (nums(t) > 0) g.text(m.at[i].map((v) => v.toFixed(2)).join("  "), x(i), y + 58, { size: 27, color: MUTE, alpha: nums(t) * rest });
    }

    // ---- the words
    for (let i = 0; i < LAST; i++) {
      const color = blend(blend(INK, "#a9adb5", dim[i](t)), GIVE, lit[i](t)), a = words[i](t) * rest, weight = lit[i](t) > 0.5 ? 600 : 400, [r, c] = [M.river.words[i], M.cash.words[i]];
      const yy = y + (1 - words[i](t)) * 14;
      if (r === c) g.text(r, x(i), yy, { size: SIZE, color, weight, alpha: a });
      else {
        g.text(r, x(i), yy - sw * 26, { size: SIZE, color, weight, alpha: a * Math.max(0, 1 - sw * 2) });
        g.text(c, x(i), yy + (1 - sw) * 26, { size: SIZE, color, weight, alpha: a * Math.max(0, sw * 2 - 1) });
      }
    }
    const f = bankAt(t), bs = bankSize(t);
    g.text("bank", mix(960, x(LAST), f), mix(575, y, f), { size: SIZE * bs, color: BANK, weight: 600, alpha: bankIn(t) * fin });
    g.text("attention", 960, 560, { size: 150, weight: 600, alpha: name(t) * fin });
    recap.forEach(([s, c, v], i) => g.text(s, 560 + i * 400, 300 + (1 - v(t)) * 18, { size: 88, weight: 600, color: c, alpha: v(t) * rest }));
  };
}
