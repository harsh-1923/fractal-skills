// node story/build.mjs: story.mjs → storyboard.html, to read and mark up before
// anything is animated, and film.json, the lines for the voice.
import { writeFileSync } from "node:fs";
import { run, LAST } from "../model.mjs";
import { GOAL, SCENES, LEFT_OUT, SIMPLER } from "./story.mjs";

const M = { river: run({ text: "river" }), cash: run({ text: "cash" }) };
const C = { ink: "#1b1d22", mute: "#8b9099", line: "#d5d8dd", bank: "#c2410c", ask: "#b5177a", key: "#0b63c4", give: "#0b8050" };
const esc = (s) => String(s).replaceAll("&", "&amp;").replaceAll("<", "&lt;");
const T = (x, y, s, { size = 12, fill = C.ink, at = "middle", w = 400 } = {}) => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-size="${size}" fill="${fill}" text-anchor="${at}" font-weight="${w}">${esc(s)}</text>`;
const L = (a, b, { stroke = C.ink, w = 1.5, dash = "", head = false } = {}) => {
  const an = Math.atan2(b[1] - a[1], b[0] - a[0]), h = 5 + w, p = (d) => `${(b[0] - h * Math.cos(an + d)).toFixed(1)},${(b[1] - h * Math.sin(an + d)).toFixed(1)}`;
  return `<line x1="${a[0].toFixed(1)}" y1="${a[1].toFixed(1)}" x2="${b[0].toFixed(1)}" y2="${b[1].toFixed(1)}" stroke="${stroke}" stroke-width="${w}" stroke-dasharray="${dash}" stroke-linecap="round"/>` + (head ? `<polygon points="${b.map((v) => v.toFixed(1))} ${p(0.45)} ${p(-0.45)}" fill="${stroke}"/>` : "");
};
const X = [52, 98, 146, 201, 252, 298], W = 350, H = 197, KIND = { the: "helper", above: "helper", into: "helper", river: "a thing", cash: "a thing", rose: "an action", went: "an action" };
const px = (p) => [92 + p[0] * 118, 124 - p[1] * 70]; // the map
const pct = (v) => (v < 0.01 ? "<1%" : `${Math.round(v * 100)}%`);

function sketch(d) {
  if (d.big) return T(W / 2, H / 2 + 9, "bank", { size: 28, fill: C.bank, w: 600 });
  const m = M[d.row], out = [], y = d.map || d.low || d.keys ? 180 : d.shares ? 150 : d.question ? 128 : d.arcs ? 140 : H / 2 + 5, share = m.shares[LAST], lit = d.lit ?? [];
  const arc = (i, j, w, stroke, o) => { const a = X[i], b = X[j], top = y - 14, r = Math.min(d.map ? 20 : 34, Math.abs(b - a) * 0.3); return `<path d="M${a} ${top} C${a} ${top - r},${b} ${top - r},${b} ${top}" fill="none" stroke="${stroke}" stroke-width="${w.toFixed(1)}" opacity="${o}"/>`; };
  if (d.arcs === "all") m.shares.forEach((r, i) => r.forEach((s, j) => i !== j && out.push(arc(j, i, 0.4 + s * 5, C.give, 0.25 + s * 0.6))));
  else if (d.arcs) share.forEach((s, j) => { if (j === LAST) return; const on = m.words[j] === lit[0]; if (d.arcs !== "one" || on) out.push(arc(j, LAST, d.arcs === "even" ? 1.6 : d.arcs === "one" ? 3 : 0.5 + s * 6, C.give, d.arcs === "even" ? 0.6 : 0.85)); });
  m.words.forEach((w, i) => {
    const on = lit.includes(w), dim = d.verdict && !on && i !== LAST;
    out.push(T(X[i], y, w, { size: 15, fill: i === LAST ? C.bank : on ? C.give : dim ? C.mute : C.ink, w: i === LAST || on ? 600 : 400 }));
    if (d.numbers) out.push(T(X[i], y + 12, pct(share[i]), { size: 9, fill: C.give }));
    if (d.labels && i !== LAST) out.push(T(X[i], y + 19, KIND[w.toLowerCase()], { size: 10, fill: dim ? C.mute : C.key }));
    if (d.shares) { const h = Math.max(1.5, share[i] * 105); out.push(`<rect x="${X[i] - 11}" y="${y - 18 - h}" width="22" height="${h}" fill="${C.give}"/>`); if (!d.bare) out.push(T(X[i], y + 16, pct(share[i]), { size: 11, fill: C.give })); }
  });
  if (d.question) { out.push(T(X[LAST] + 22, y - 42, d.question, { size: 13, fill: C.ask, at: "end" }), L([X[LAST], y - 35], [X[LAST], y - 17], { stroke: C.ask, w: 1.2 })); }
  if (d.names) out.push(T(X[LAST] + 22, y - 60, "query", { size: 11, fill: C.ask, at: "end", w: 600 }), T(X[2] + 25, y + 38, "keys", { size: 11, fill: C.key, w: 600 }));
  if (d.keys) {
    const o = [168, 82], to = (v, k = 30) => [o[0] + v[0] * k, o[1] - v[1] * k], q = to(m.q[LAST]);
    if (d.angle) out.push(`<g opacity="0.22">${L(o, to(m.q[LAST]), { stroke: C.give, w: 16 })}${L(o, to(m.k[1]), { stroke: C.give, w: 16 })}</g>`);
    for (const w of d.keys) { const e = to(m.k[m.words.indexOf(w)]), best = w === "river"; out.push(L(o, e, { stroke: best || d.keys.at(-1) === w || w === "rose" ? C.key : C.mute, w: 2, head: true }), T(e[0] + (best ? 8 : w === "rose" ? -4 : -14), e[1] + (best ? 9 : w === "rose" ? -6 : 8), w === "The" ? "the" : w, { size: 11, fill: C.key, at: best ? "start" : "middle" })); }
    out.push(L(o, q, { stroke: C.ask, w: 3, head: true }), T(q[0] - 6, q[1] - 9, "bank’s question", { size: 11, fill: C.ask, at: "end" }));
  }
  if (d.map) {
    const g = d.map, a = px([0, 0]), bank = m.at[LAST], dot = (p, s, fill, at = "start") => { const c = px(p); out.push(`<circle cx="${c[0].toFixed(1)}" cy="${c[1].toFixed(1)}" r="4" fill="${fill}"/>`, T(c[0] + (at === "start" ? 8 : 0), c[1] + (at === "start" ? 4 : -9), s, { size: 12, fill, at, w: 600 })); };
    out.push(L(a, px([1.75, 0]), { stroke: C.line }), L(a, px([0, 1.5]), { stroke: C.line }));
    if (g.axes) out.push(T(px([1.75, 0])[0], a[1] + 13, "more about water", { size: 9.5, fill: C.mute, at: "end" }), T(a[0] - 3, px([0, 1.5])[1] - 5, "more about money", { size: 9.5, fill: C.mute, at: "start" }));
    if (g.dots?.includes("river")) dot(M.river.at[1], "river", C.ink, "up");
    if (g.dots?.includes("cash")) dot(M.cash.at[1], "cash", C.ink);
    if (g.hope) { const p = px(bank); out.push(L([p[0] + 8, p[1]], [px([1.28, 0])[0], p[1] - 4], { stroke: C.mute, dash: "3 5", head: true })); }
    if (g.ask) out.push(T(px([0.75, 0])[0], px([0, 1.22])[1], "bank ?", { size: 15, fill: C.bank, w: 600 }));
    const moved = { even: bank.map((v, k) => v + m.v.reduce((s, r) => s + r[k], 0) / 6), real: m.after[LAST] };
    const slide = (to, s, at) => { const p = px(bank), e = px(to); out.push(`<circle cx="${p[0]}" cy="${p[1]}" r="4" fill="${C.bank}" opacity="0.3"/>`, L(p, e, { stroke: C.give, w: 2.5 })); dot(to, s, C.bank, at); };
    if (g.move === "both") { slide(M.river.after[LAST], "bank", "up"); slide(M.cash.after[LAST], "bank"); }
    else if (g.move) slide(moved[g.move], "bank", "up");
    else if (g.dots?.includes("bank")) dot(bank, "bank", C.bank, "up");
  }
  return out.join("");
}

let n = 0, secs = 0, words = 0;
const body = SCENES.map((s, i) => {
  const from = secs;
  const rows = s.lines.map((l) => {
    const w = l.say.split(/\s+/).length;
    words += w; secs += (w / 150) * 60 + 0.35 + l.rest;
    return `<li data-n="${++n}"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(l.see)}">${sketch(l.draw)}</svg><div><p class="say"><span>${n}</span>${esc(l.say)}</p><p class="see">${esc(l.see)}${l.rest >= 1.5 ? ` <b>${l.rest} seconds of quiet.</b>` : ""}</p><button type="button" aria-pressed="false">Lost me here</button></div></li>`;
  }).join("\n");
  const clock = (t) => `${Math.floor(t / 60)}:${String(Math.round(t % 60)).padStart(2, "0")}`;
  return `<section><h2>${i + 1}. ${esc(s.title)}</h2><p class="idea">${esc(s.idea)} <span>${clock(from)} to ${clock(secs)}</span></p><ol>${rows}</ol></section>`;
}).join("\n");
const list = (a) => `<ul>${a.map((s) => `<li>${esc(s)}</li>`).join("")}</ul>`;
writeFileSync(new URL("./storyboard.html", import.meta.url), `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Attention, the film: script and storyboard</title>
<style>
*{box-sizing:border-box}body{margin:0;font:17px/1.55 -apple-system,system-ui,sans-serif;color:${C.ink};background:#fff;-webkit-font-smoothing:antialiased}
main{max-width:980px;margin:0 auto;padding:64px 24px 140px}h1{font-size:38px;line-height:1.15;letter-spacing:-.02em;margin:0 0 12px;text-wrap:balance}h2{font-size:24px;letter-spacing:-.01em;margin:72px 0 0}
.lede{color:#555b66;max-width:62ch;margin:0 0 8px}.idea{color:#555b66;margin:2px 0 20px}.idea span{color:${C.mute};font-variant-numeric:tabular-nums;margin-left:8px}
section ol{list-style:none;margin:0;padding:0;display:grid;gap:28px}section li{display:grid;grid-template-columns:minmax(0,440px) minmax(0,1fr);gap:28px;align-items:center}
svg{width:100%;height:auto;display:block;background:#f6f7f8;border-radius:8px;font-family:inherit}p{margin:0}.say{font-size:19px;line-height:1.45;text-wrap:pretty}.say span{color:${C.mute};font-size:14px;margin-right:10px;font-variant-numeric:tabular-nums}
.see{color:#666c77;font-size:15px;margin-top:8px}.see b{font-weight:500;color:${C.ink}}
button{font:500 14px/1 inherit;font-family:inherit;color:${C.ink};border:0;border-radius:99px;background:#eceef1;padding:13px 16px;margin-top:12px;cursor:pointer;transition:transform .15s ease-out}button:active{transform:scale(.97)}
button[aria-pressed=true]{background:${C.ask};color:#fff}.end{margin-top:80px;color:#444a55;max-width:70ch}.end h2{margin:32px 0 8px;font-size:20px;color:${C.ink}}.end ul{margin:0;padding-left:20px}
#bar{position:fixed;left:0;right:0;bottom:0;background:#fff;border-top:1px solid ${C.line};padding:10px 24px;display:flex;gap:16px;align-items:center;justify-content:center;font-size:15px}#bar[hidden]{display:none}#bar button{margin:0;background:${C.ink};color:#fff}
@media(max-width:720px){main{padding-top:36px}section li{grid-template-columns:1fr;gap:12px}h1{font-size:30px}}
</style></head><body><main>
<h1>Attention, the film</h1>
<p class="lede">${esc(GOAL)}</p>
<p class="lede">${n} lines, about ${Math.round(secs / 30) / 2} minutes. The sketches show what’s on screen, not how it will look. Read it as if you were watching, and mark any line where you stop following.</p>
${body}
<div class="end"><h2>Left for another video</h2>${list(LEFT_OUT)}<h2>Made simpler than the real thing</h2>${list(SIMPLER)}</div>
</main><div id="bar" hidden><span></span><button type="button">Copy for Claude</button></div>
<script>
const key="attention-story-marks",bar=document.getElementById("bar"),rows=[...document.querySelectorAll("li[data-n]")];let on=new Set();try{on=new Set(JSON.parse(localStorage.getItem(key)||"[]"))}catch{}
const show=()=>{rows.forEach(r=>r.querySelector("button").setAttribute("aria-pressed",on.has(r.dataset.n)));bar.hidden=!on.size;bar.firstElementChild.textContent=on.size===1?"1 line marked":on.size+" lines marked";try{localStorage.setItem(key,JSON.stringify([...on]))}catch{}};
rows.forEach(r=>r.querySelector("button").onclick=()=>{const n=r.dataset.n;on.has(n)?on.delete(n):on.add(n);show()});
bar.querySelector("button").onclick=async e=>{const t="I got lost at these lines of the attention script:\\n"+rows.filter(r=>on.has(r.dataset.n)).map(r=>r.dataset.n+". "+r.querySelector(".say").textContent.replace(/^\\d+/,"")).join("\\n");try{await navigator.clipboard.writeText(t);e.target.textContent="Copied"}catch{prompt("Copy this:",t)}setTimeout(()=>e.target.textContent="Copy for Claude",1500)};show();
</script></body></html>`);
writeFileSync(new URL("./film.json", import.meta.url), JSON.stringify({ voice: "caramel-2-male", tone: "upbeat, confident and lively video host, fast and expressive", pace: 190, pitch: 134, gap: 0.2, lines: SCENES.flatMap((s, i) => s.lines.map((l, k) => ({ ...(k ? {} : { scene: i + 1 }), say: l.say, after: +(l.rest * 0.55).toFixed(2) }))) }, null, 1));
const r = M.river;
console.log(`${n} lines, ${words} words, ${(secs / 60).toFixed(1)} min`, "shares", r.shares[LAST].map(pct).join(" "), "cash", M.cash.shares[LAST].map(pct).join(" "), "after", r.after[LAST].map((v) => v.toFixed(2)), M.cash.after[LAST].map((v) => v.toFixed(2)), "even", r.v[0].map((_, k) => (r.at[LAST][k] + r.v.reduce((s, x) => s + x[k], 0) / 6).toFixed(2)));
console.log("angles from the question", r.k.map((k, i) => `${r.words[i]} ${Math.round(Math.acos((k[0] * r.q[LAST][0] + k[1] * r.q[LAST][1]) / Math.hypot(...k) / Math.hypot(...r.q[LAST])) * 57.3)}°`).join(", "));
