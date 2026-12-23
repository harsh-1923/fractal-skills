#!/usr/bin/env node
// node film.mjs <piece folder> [out.mp4] [--preview]
// Films a piece to the lines recorded by voice.py: its views alone, driven by
// the cues in film.json on a clock that only moves a frame at a time, so the
// picture meets the words exactly. 4K at 60 frames a second, or 720p at 15
// with --preview. Needs Node 22, Chrome and ffmpeg.
import { execFile, spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { promisify } from "node:util";
import { lineId, plain, soundtrack } from "./timing.mjs";

const args = process.argv.slice(2), preview = args.includes("--preview"), [piece, outArg] = args.filter((a) => a !== "--preview");
if (!piece) throw new Error("usage: film.mjs <piece folder> [out.mp4] [--preview]");
const run = promisify(execFile), name = path.basename(path.resolve(piece));
const out = path.resolve(outArg ?? path.join(piece, "film", `${name}${preview ? "-preview" : ""}.mp4`));
const FPS = preview ? 15 : 60, SCALE = preview ? 4 / 3 : 4;
const chrome = [process.env.CHROME, "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/google-chrome", "/usr/bin/chromium"].find((p) => p && existsSync(p));
if (!chrome) throw new Error("Chrome not found. Set CHROME to its path.");

// ---- when everything happens ----------------------------------------------
const film = JSON.parse(await readFile(path.join(piece, "film.json"), "utf8"));
const book = JSON.parse(await readFile(path.join(piece, "film/voice/lines.json"), "utf8"));
const LEAD = 0.7, GAP = 0.35, TURN = 0.95, FADE = 0.5;
const parts = [];
let at = LEAD;
film.lines.forEach((line, i) => {
  const id = lineId(film, line);
  const rec = book[id];
  if (!rec) throw new Error(`line ${i + 1} isn't recorded yet: run voice.py`);
  if (i) at += line.step ? TURN : GAP;
  if (line.step) parts.push({ step: line.step - 1, from: i ? at - FADE - 0.1 : 0, set: line.set ?? {}, cues: [], lines: [] });
  const part = parts.at(-1), said = rec.words.flatMap(([w, a]) => plain(w).map((p) => [p, a]));
  for (const cue of line.cues ?? []) {
    const want = plain(cue.at), j = said.findIndex((_, k) => want.every((w, n) => said[k + n]?.[0] === w));
    if (j < 0) throw new Error(`line ${i + 1}: "${cue.at}" isn't in what was said: ${said.map((w) => w[0]).join(" ")}`);
    part.cues.push({ ...cue, t: at + said[j][1] + (cue.delay ?? 0) });
  }
  part.lines.push({ at, file: path.resolve(piece, "film/voice", `${id}.wav`) });
  at += rec.secs + (line.after ?? 0);
});
const end = at + 0.6;
parts.forEach((p, i) => (p.to = parts[i + 1]?.from ?? end));

// ---- in the page ------------------------------------------------------------
// A clock that moves only when told to.
const CLOCK = () => {
  let now = 0, queue = [];
  const real = window.requestAnimationFrame.bind(window);
  performance.now = () => now;
  window.requestAnimationFrame = (f) => queue.push(f);
  window.cancelAnimationFrame = (n) => delete queue[n - 1];
  window.__clock = {
    step(ms) { now += ms; const q = queue; queue = []; for (const f of q) f?.(now); },
    settle: () => new Promise((ok) => real(() => real(() => setTimeout(ok, 30)))),
  };
};
const DIRECTOR = () => {
  const X = window.__explain, C = window.__clock, ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
  let moves = [], veil = null, busy = 0;
  /** Holds the picture as it is, over the new one, and lets it go. */
  const fade = (t, secs) => {
    veil?.node.remove();
    X.paint();
    const stage = X.fig.querySelector(".x-stage"), copy = stage.cloneNode(true), from = stage.querySelectorAll("canvas");
    copy.querySelectorAll("canvas").forEach((c, i) => c.getContext("2d").drawImage(from[i], 0, 0));
    const b = stage.getBoundingClientRect();
    Object.assign(copy.style, { position: "fixed", left: `${b.left}px`, top: `${b.top}px`, width: `${b.width}px`, height: `${b.height}px`, background: "var(--x-bg)", zIndex: 9 });
    X.fig.append(copy);
    veil = { node: copy, t, secs };
  };
  const apply = (set, t, over = 0, how) => {
    const now = {}, slow = {};
    for (const k in set) (over && !X.spec.params[k].options ? slow : now)[k] = set[k];
    if (Object.keys(now).some((k) => X.spec.params[k].options && X.state[k] !== now[k])) fade(t, 0.35);
    moves = moves.filter((m) => !(m.k in set));
    X.drive(now);
    for (const k in slow) moves.push({ k, a: X.state[k], b: slow[k], t, over, how });
    busy = Math.max(busy, t + 0.1);
  };
  window.__film = {
    /** Everything a part has done by its end, at once: what the next one fades from. */
    async stand(p) {
      X.show(p.step, { instant: true });
      X.stop();
      await C.settle();
      X.drive(Object.assign({}, p.set, ...p.cues.map((c) => c.set)));
      X.paint();
    },
    async open(p, cut) {
      if (cut) fade(p.from, cut);
      X.show(p.step, { instant: true });
      if (Object.keys(p.set).some((k) => X.spec.params[k].seconds)) X.stop();
      X.drive(p.set);
      await C.settle();
      busy = p.from + 0.2;
    },
    /** One frame. Says whether anything moved, so a still can be reused. */
    frame(t, ms, cues) {
      for (const c of cues) apply(c.set, t, c.over, c.ease);
      for (const m of moves) {
        const f = Math.min(1, (t - m.t) / m.over);
        X.drive({ [m.k]: m.a + (m.b - m.a) * (m.how === "none" ? f : ease(f)) });
        if (f === 1) m.done = true, (busy = t + 0.05);
      }
      const moving = moves.length || veil || X.playing || t <= busy;
      moves = moves.filter((m) => !m.done);
      C.step(ms);
      X.paint();
      if (veil) {
        const f = Math.min(1, (t - veil.t) / veil.secs);
        veil.node.style.opacity = 1 - ease(f);
        if (f === 1) veil.node.remove(), (veil = null), (busy = t + 0.05);
      }
      return !!moving;
    },
  };
};

const work = await mkdtemp(path.join(tmpdir(), "fractal-explain-film-"));
await run("node", [path.join(import.meta.dirname, "../pack.mjs"), piece, path.join(work, "piece.html")]);

async function shoot(i) {
  const p = parts[i], profile = path.join(work, `profile-${i}`), file = path.join(work, `${i}.mp4`);
  const proc = spawn(chrome, ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--no-first-run", "--hide-scrollbars", ...(process.platform === "darwin" ? ["--use-angle=metal"] : []), "about:blank"]);
  try {
    const port = await new Promise((ok, no) => {
      let log = "";
      proc.stderr.on("data", (d) => ((log += d), log.match(/127\.0\.0\.1:(\d+)/) && ok(log.match(/127\.0\.0\.1:(\d+)/)[1])));
      setTimeout(() => no(new Error("Chrome didn't start:\n" + log)), 15000).unref();
    });
    const [tab] = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).filter((t) => t.type === "page");
    const ws = new WebSocket(tab.webSocketDebuggerUrl), waiting = new Map();
    await new Promise((ok) => (ws.onopen = ok));
    let id = 0;
    ws.onmessage = ({ data }) => { const m = JSON.parse(data); waiting.get(m.id)?.(m); waiting.delete(m.id); };
    const send = (method, params = {}) => new Promise((ok, no) => {
      waiting.set(++id, (m) => (m.error ? no(new Error(m.error.message)) : ok(m.result)));
      ws.send(JSON.stringify({ id, method, params }));
    });
    const js = async (expression) => {
      const r = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
      return r.result.value;
    };
    await send("Page.enable");
    await send("Emulation.setDeviceMetricsOverride", { width: 960, height: 540, deviceScaleFactor: SCALE, mobile: false });
    await send("Page.addScriptToEvaluateOnNewDocument", { source: `(${CLOCK})()` });
    await send("Page.navigate", { url: `${pathToFileURL(path.join(work, "piece.html")).href}?as=film#${p.step + 1}` });
    for (let n = 0; n < 100 && !(await js("!!window.__explain").catch(() => false)); n++) await new Promise((ok) => setTimeout(ok, 100));
    await js(`(${DIRECTOR})()`);
    if (i) await js(`__film.stand(${JSON.stringify(parts[i - 1])})`);
    await js(`__film.open(${JSON.stringify(p)}, ${i ? FADE : 0})`);

    const enc = spawn("ffmpeg", ["-loglevel", "error", "-y", "-f", "image2pipe", "-framerate", `${FPS}`, "-c:v", "mjpeg", "-i", "-", "-c:v", "libx264", "-preset", preview ? "veryfast" : "medium", "-crf", "16", "-pix_fmt", "yuv420p", "-r", `${FPS}`, file], { stdio: ["pipe", "inherit", "inherit"] });
    const closed = once(enc, "close");
    let still = null, last = -1;
    for (let n = Math.round(p.from * FPS); n < Math.round(p.to * FPS); n++) {
      const t = n / FPS, cues = p.cues.filter((c) => c.t > last && c.t <= t);
      last = t;
      const moved = await js(`__film.frame(${t}, ${1000 / FPS}, ${JSON.stringify(cues)})`);
      if (moved || !still) still = Buffer.from((await send("Page.captureScreenshot", { format: "jpeg", quality: 96 })).data, "base64");
      if (!enc.stdin.write(still)) await once(enc.stdin, "drain");
    }
    enc.stdin.end();
    if ((await closed)[0]) throw new Error("ffmpeg failed");
    ws.close();
    console.log(`step ${p.step + 1}: ${p.from.toFixed(1)} to ${p.to.toFixed(1)}s`);
    return file;
  } finally {
    proc.kill();
    if (proc.exitCode === null && !proc.signalCode) await once(proc, "exit");
  }
}

try {
  const files = [], next = parts.map((_, i) => i);
  await Promise.all(Array.from({ length: Math.min(4, parts.length) }, async () => { while (next.length) { const i = next.shift(); files[i] = await shoot(i); } }));
  await writeFile(path.join(work, "list.txt"), files.map((f) => `file '${f}'`).join("\n"));
  const lines = parts.flatMap((p) => p.lines);
  await mkdir(path.dirname(out), { recursive: true });
  const sound = soundtrack(lines, end);
  await run("ffmpeg", ["-loglevel", "error", "-y", "-f", "concat", "-safe", "0", "-i", path.join(work, "list.txt"), ...sound.inputs, "-filter_complex", sound.filter,
    "-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-t", `${end}`, "-movflags", "+faststart", out]);
  console.log(`${out}  ${end.toFixed(1)}s`);
} finally {
  await rm(work, { recursive: true, force: true, maxRetries: 5 }).catch(() => {});
}
