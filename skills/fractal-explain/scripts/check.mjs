#!/usr/bin/env node
// node check.mjs <packed.html> [shots-dir]
// Opens every shell and step in headless Chrome at desktop and phone size,
// moves every control and every pointable view, and fails on what a reader
// would notice: errors, dead controls, dead views, overflow, small targets.
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

const [, , file, shots = path.join(path.dirname(file ?? "."), "shots")] = process.argv;
if (!file) throw new Error("usage: check.mjs <packed.html> [shots-dir]");
if (+process.versions.node.split(".")[0] < 22) throw new Error(`check.mjs needs Node 22 or newer, this is ${process.version}`);
const chrome = [
  process.env.CHROME,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser",
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
].find((p) => p && existsSync(p));
if (!chrome) throw new Error("Chrome not found. Set CHROME to its path.");

const problems = [];
await mkdir(shots, { recursive: true });
// Clears only an earlier run's screenshots, whatever else is in the folder.
for (const f of await readdir(shots)) if (/^(desktop|phone)-(lesson|slides|panel)-\d\d\.png$/.test(f)) await rm(path.join(shots, f));

async function open() {
  const profile = await mkdtemp(path.join(tmpdir(), "fractal-explain-"));
  const proc = spawn(chrome, [
    "--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--no-first-run", "--hide-scrollbars",
    "--enable-unsafe-swiftshader", ...(process.platform === "darwin" ? ["--use-angle=metal"] : []), "about:blank",
  ]);
  const port = await new Promise((ok, no) => {
    let log = "";
    proc.stderr.on("data", (d) => {
      log += d;
      const m = log.match(/127\.0\.0\.1:(\d+)/);
      if (m) ok(m[1]);
    });
    setTimeout(() => no(new Error("Chrome didn't start:\n" + log)), 15000).unref();
  });
  const [tab] = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).filter((t) => t.type === "page");
  const ws = new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((ok) => (ws.onopen = ok));
  let id = 0;
  const waiting = new Map();
  const b = { where: "" };
  b.fail = (t) => problems.push([t, b.where]);
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.id) return waiting.get(m.id)?.(m), waiting.delete(m.id);
    if (m.method === "Runtime.exceptionThrown") b.fail(`error: ${m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text}`);
    if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") b.fail(`console.error: ${m.params.args.map((a) => a.value ?? a.description).join(" ")}`);
    if (m.method === "Network.requestWillBeSent" && /^https?:/.test(m.params.request.url)) b.fail(`goes to the network: ${m.params.request.url}`);
  };
  b.send = (method, params = {}) => new Promise((ok, no) => {
    waiting.set(++id, (m) => (m.error ? no(new Error(`${method}: ${m.error.message}`)) : ok(m.result)));
    ws.send(JSON.stringify({ id, method, params }));
  });
  b.js = async (fn, ...args) => {
    const r = await b.send("Runtime.evaluate", { expression: `(${fn})(...${JSON.stringify(args)})`, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  };
  b.shoot = async (name) => {
    const { data } = await b.send("Page.captureScreenshot", { format: "png", optimizeForSpeed: true });
    await writeFile(path.join(shots, `${name}.png`), Buffer.from(data, "base64"));
  };
  b.close = async () => {
    ws.close();
    proc.kill();
    await new Promise((ok) => proc.once("exit", ok));
    await rm(profile, { recursive: true, force: true, maxRetries: 5 }).catch(() => {});
  };
  for (const d of ["Page", "Runtime", "Network"]) await b.send(`${d}.enable`);
  return b;
}
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
const frames = () => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(ok, 40))));

// Runs in the page: does every control, and every pointable view, change what's drawn?
const probe = async () => {
  const X = window.__explain, out = [], fig = X.fig;
  X.stop();
  // Back to the moment the step opens on. Left where the play head happened to be, the verdict changes from run to run.
  const sets = X.shell === "panel" ? [X.spec.panel?.set] : X.spec.steps.slice(0, X.step + 1).map((s) => s.set), start = Object.assign({}, ...sets);
  const clock = Object.keys(X.spec.params).filter((k) => X.spec.params[k].seconds);
  X.set(Object.fromEntries(clock.map((k) => [k, start[k] ?? X.spec.params[k].value])), { user: false });
  const base = X.state;
  // Small copies: encoding full canvases is most of the run time.
  const small = Object.assign(document.createElement("canvas"), { width: 480, height: 300 }).getContext("2d", { willReadFrequently: true });
  const pixels = (v) => {
    X.paint();
    small.clearRect(0, 0, 480, 300);
    small.drawImage(v.canvas, 0, 0, 480, 300);
    return small.getImageData(0, 0, 480, 300).data;
  };
  const look = () => X.views.map((v) => new Uint32Array(pixels(v).buffer).reduce((h, n) => (Math.imul(h, 31) + n) | 0, 7)).join();
  const back = (k) => X.set({ [k]: base[k] }, { user: false });
  const keys = [...fig.querySelectorAll(".x-ctl")].map((n) => n.dataset.k);
  for (const k of keys) {
    const p = X.spec.params[k];
    // Uneven, because evenly spaced samples of a cycle can be mirror images of each other.
    const vals = p.options ? p.options.map((o) => o[0]) : [0, 0.29, 0.62, 1].map((f) => p.min + (p.max - p.min) * f);
    const seen = new Set();
    for (const v of vals) {
      try {
        X.set({ [k]: v }, { user: false });
        seen.add(look());
      } catch (e) {
        out.push(`${k} = ${v} throws: ${e.message}`);
      }
      const bad = JSON.stringify(X.model({ [k]: v }), (_, n) => (typeof n === "number" && !Number.isFinite(n) ? "!!bad" : n))?.includes("!!bad");
      if (bad) out.push(`the model gives NaN or Infinity at ${k} = ${v}`);
    }
    if (seen.size < Math.min(vals.length, 3)) out.push(`control "${k}" gives ${seen.size} distinct pictures over ${vals.length} values`);
    back(k);
  }
  for (const v of X.views) {
    // How much of its box the drawing spans, on the first frame a reader sees.
    const d = pixels(v);
    let [l, r, t, b] = [480, 0, 300, 0];
    for (let i = 3, n = 0; i < d.length; i += 4, n++) if (d[i] > 20) (l = Math.min(l, n % 480)), (r = Math.max(r, n % 480)), (t = Math.min(t, (n / 480) | 0)), (b = Math.max(b, (n / 480) | 0));
    if (r <= l) out.push(`view "${v.id}" is blank`);
    else if ((r - l) / 480 < 0.4 && (b - t) / 300 < 0.6) out.push(`view "${v.id}" fills only ${Math.round((r - l) / 4.8)}% by ${Math.round((b - t) / 3)}% of its box on its first frame`);
    if (!v.def.point) continue;
    const s = X.state, m = X.model({});
    const got = [0.2, 0.4, 0.6, 0.8].flatMap((x) => [0.25, 0.5, 0.75].map((y) => v.def.point({ x: x * v.w, y: y * v.h, w: v.w, h: v.h, fs: 12, s, m }))).filter(Boolean);
    if (new Set(got.map((g) => JSON.stringify(g))).size < 3) out.push(`pointing at "${v.id}" gives fewer than 3 different values`);
    for (const k of new Set(got.flatMap(Object.keys))) if (!keys.includes(k)) out.push(`pointing at "${v.id}" sets "${k}", which has no slider here, so a keyboard can't reach it`);
  }
  const wide = document.documentElement.scrollWidth - innerWidth;
  if (wide > 0) out.push(`scrolls sideways by ${wide}px`);
  for (const n of fig.querySelectorAll(".x-view")) {
    const r = n.getBoundingClientRect();
    if (r.height < 120 || r.width < 150) out.push(`a view is only ${Math.round(r.width)} by ${Math.round(r.height)}`);
  }
  for (const n of fig.querySelectorAll(".x-opts")) if (new Set([...n.children].map((l) => Math.round(l.getBoundingClientRect().top))).size > 1) out.push(`the choices for "${n.closest(".x-ctl").dataset.k}" wrap onto two lines, so shorten their names`);
  // Labels move with what they name, so look at four fixed moments.
  const shown = [...fig.querySelectorAll(".x-ctl")].map((n) => n.dataset.k).find((k) => clock.includes(k)), said = new Set();
  for (const f of shown ? [null, 0.17, 0.46, 0.79] : [null]) {
  if (f !== null) X.set({ [shown]: X.spec.params[shown].min + (X.spec.params[shown].max - X.spec.params[shown].min) * f }, { user: false });
  // A flat map may run to its edge. A 3D subject that does is cut off.
  for (const v of X.views) if (v.def.scene) {
    const d = pixels(v);
    // A few rows can be one stray dot of a cloud.
    const rows = [3, 1919].map((x) => Array.from({ length: 300 }, (_, y) => d[y * 1920 + x] > 20).filter(Boolean).length);
    if (Math.max(...rows) > 8) said.add(`the subject of "${v.id}" runs off the side of its view`);
  }
  X.paint();
  const labels = X.views.flatMap((v) => [...v.box.querySelectorAll(".x-label")].filter((l) => l.style.visibility !== "hidden").map((l) => [l.textContent, l.getBoundingClientRect(), v.box.getBoundingClientRect()]));
  labels.forEach(([t, r, b], i) => {
    if (r.left < b.left - 1 || r.right > b.right + 1 || r.top < b.top - 1 || r.bottom > b.bottom + 1) said.add(`label "${t}" is cut off by its view`);
    for (const [u, q] of labels.slice(i + 1)) if (Math.min(r.right, q.right) - Math.max(r.left, q.left) > 2 && Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top) > 2) said.add(`labels "${t}" and "${u}" overlap`);
  });
  }
  if (shown) back(shown);
  out.push(...said);
  if (X.shell !== "panel" || innerWidth >= 1024)
    for (const n of fig.querySelectorAll(".x-ctl")) {
      const q = n.getBoundingClientRect();
      if (q.bottom > innerHeight + 1 || q.top < 0) out.push(`control "${n.dataset.k}" is off screen`);
      const w = n.querySelector(".x-track")?.offsetWidth;
      if (w < 100) out.push(`slider "${n.dataset.k}" is only ${w}px long`);
    }
  if (X.shell !== "lesson" && innerWidth >= 1024) {
    const tall = document.documentElement.scrollHeight - innerHeight;
    if (tall > 0) out.push(`doesn't fit the screen, ${tall}px too tall`);
  }
  return out;
};

const url = pathToFileURL(path.resolve(file)).href;
let probed = 0;
async function run(size, width, height, mobile) {
  const b = await open();
  const { js, send, fail } = b;
  try {
    b.where = size;
    await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: mobile ? 2 : 1, mobile });
    await send("Emulation.setTouchEmulationEnabled", { enabled: mobile });
    await send("Page.navigate", { url });
    for (let i = 0; i < 100 && !(await js(() => !!window.__explain)); i++) await wait(100);
    const shells = await js(() => window.__explain?.shells ?? []);
    if (!shells.length) return fail("the piece never started");
    for (const shell of shells) {
      const n = await js((s) => (window.__explain.as(s), s === "panel" ? 1 : window.__explain.spec.steps.length), shell);
      await js(frames);
      for (let i = 0; i < n; i++) {
        b.where = `${size} ${shell} ${i + 1}`;
        await js((k) => window.__explain.show(k, { instant: true }), i);
        await js(frames);
        // Each step of a lesson has its own figure, below the words on a phone.
        if (shell === "lesson") await js(() => window.__explain.fig.scrollIntoView({ block: "center", behavior: "instant" })), await js(frames);
        await b.shoot(`${size}-${shell}-${String(i + 1).padStart(2, "0")}`);
        try {
          for (const t of await js(probe)) fail(t);
        } catch (e) {
          fail(e.message);
        }
        probed++;
      }
    }
    b.where = "spec";
    if (!mobile && !(await js(() => window.__explain.spec.assumptions?.length))) fail("no assumptions listed: say what the model leaves out");
    if (!mobile) await resets(b);
  } finally {
    await b.close();
  }
}

// One real click on the first slider: Reset must appear, and undo it.
async function resets(b) {
  const { js, send, fail } = b;
  b.where = "reset";
  await js(() => window.__explain.as(window.__explain.shells[0]));
  await js(frames);
  await js(() => (window.__explain.show(0, { instant: true }), window.__explain.fig.scrollIntoView({ block: "center", behavior: "instant" })));
  await js(frames);
  const spot = await js(() => {
    const n = window.__explain.fig.querySelector(".x-ctl input[type=range]");
    if (!n) return null;
    window.__explain.stop();
    const r = n.getBoundingClientRect();
    const p = n.closest(".x-ctl").dataset.k, f = +getComputedStyle(n).getPropertyValue("--f");
    return { k: p, x: r.left + r.width * (f > 0.5 ? 0.15 : 0.85), y: r.top + r.height / 2, was: window.__explain.state[p] };
  });
  if (!spot) return;
  for (const type of ["mousePressed", "mouseReleased"]) await send("Input.dispatchMouseEvent", { type, x: spot.x, y: spot.y, button: "left", clickCount: 1 });
  await js(frames);
  const now = (k) => [window.__explain.state[k], window.__explain.playing === k, window.__explain.fig.querySelector(".x-reset").hidden];
  const after = await js(now, spot.k);
  if (after[0] === spot.was) fail("clicking the slider changed nothing");
  if (after[2]) return fail("Reset didn't appear");
  await js(() => window.__explain.fig.querySelector(".x-reset").click());
  await wait(800);
  const end = await js(now, spot.k);
  if (!end[1] && end[0] !== spot.was) fail(`Reset left ${spot.k} at ${end[0]}, not ${spot.was}`);
  if (!end[2]) fail("Reset stayed on screen");
}

await Promise.all([run("desktop", 1440, 900, false), run("phone", 375, 812, true)]);
const unique = [...Map.groupBy(problems, (p) => p[0])];
console.log(unique.length ? unique.map(([t, at]) => `✗ ${t}\n    ${[...new Set(at.map((p) => p[1]))].join(", ")}`).join("\n") : `✓ ${probed} screens clean`);
console.log(`Screenshots: ${shots}`);
process.exit(unique.length ? 1 : 0);
