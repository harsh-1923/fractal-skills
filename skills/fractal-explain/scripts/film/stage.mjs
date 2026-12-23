#!/usr/bin/env node
// node stage.mjs <story folder> [out.mp4] [--preview] [--at 12.5,40]
// Films a story: film.json (the lines, recorded by voice.py) and scene.mjs, whose
// default export takes { lines, cue, g, end } and returns draw(t). 4K at 60 frames a
// second, or 720p at 15 with --preview. --at saves single frames instead.
import { execFile, spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { soundtrack, timeline } from "./timing.mjs";

const args = process.argv.slice(2), preview = args.includes("--preview"), stills = args.includes("--at") ? args[args.indexOf("--at") + 1].split(",").map(Number) : null;
const [story, outArg] = args.filter((a, i) => !a.startsWith("--") && args[i - 1] !== "--at");
if (!story) throw new Error("usage: stage.mjs <story folder> [out.mp4] [--preview] [--at seconds,seconds]");
const run = promisify(execFile), folder = path.resolve(story), out = path.resolve(outArg ?? path.join(folder, "film", preview ? "preview.mp4" : "film.mp4"));
const FPS = preview ? 15 : 60, SCALE = preview || stills ? 2 / 3 : 2, JOBS = 4;
const chrome = [process.env.CHROME, "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/google-chrome", "/usr/bin/chromium"].find((p) => p && existsSync(p));
if (!chrome) throw new Error("Chrome not found. Set CHROME to its path.");
const { lines, end } = await timeline(folder);
const total = Math.round(end * FPS);

// The scene may import from the piece above it, so the folder one up is served, to this machine only.
const root = path.dirname(folder), kit = path.resolve(import.meta.dirname, "../../kit/stage.js");
const page = `<!doctype html><meta charset="utf-8"><style>body{margin:0;-webkit-font-smoothing:antialiased}canvas{display:block;width:1920px;height:1080px}</style><canvas width="${1920 * SCALE}" height="${1080 * SCALE}"></canvas>
<script type="module">
import scene from "/${path.basename(folder)}/scene.mjs"; import { pen, cues } from "/stage.js";
const ctx = document.querySelector("canvas").getContext("2d"); ctx.scale(${SCALE}, ${SCALE});
try { const lines = ${JSON.stringify(lines.map(({ n, say, start, end: e, words }) => ({ n, say, start, end: e, words })))}, g = pen(ctx), draw = scene({ lines, cue: cues(lines), g, end: ${end} });
let was = null; window.__frame = (t) => { g.start(); draw(t); const n = g.note(), moved = n !== was; was = n; return moved; }; } catch (e) { window.__failed = e.stack; }
</script>`;
const server = createServer(async (req, res) => {
  const url = new URL(req.url, "http://x").pathname, file = url === "/stage.js" ? kit : path.join(root, path.normalize(decodeURIComponent(url)));
  try {
    const body = url === "/" ? page : file === kit || (file.startsWith(root + path.sep) && file.endsWith(".mjs")) ? await readFile(file) : null;
    res.writeHead(body === null ? 404 : 200, { "content-type": url === "/" ? "text/html" : "text/javascript" }).end(body ?? "");
  } catch { res.writeHead(404).end(); }
}).listen(0, "127.0.0.1");
await once(server, "listening");
const work = await mkdtemp(path.join(tmpdir(), "fractal-explain-stage-"));

async function open(i) {
  const proc = spawn(chrome, ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${path.join(work, `profile-${i}`)}`, "--no-first-run", "--hide-scrollbars", ...(process.platform === "darwin" ? ["--use-angle=metal"] : []), "about:blank"]);
  const port = await new Promise((ok, no) => {
    let log = "";
    proc.stderr.on("data", (d) => { log += d; const m = log.match(/127\.0\.0\.1:(\d+)/); if (m) ok(m[1]); });
    setTimeout(() => no(new Error("Chrome didn't start:\n" + log)), 15000).unref();
  });
  const [tab] = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).filter((t) => t.type === "page");
  const ws = new WebSocket(tab.webSocketDebuggerUrl), waiting = new Map();
  await new Promise((ok) => (ws.onopen = ok));
  let id = 0;
  ws.onmessage = ({ data }) => { const m = JSON.parse(data); waiting.get(m.id)?.(m); waiting.delete(m.id); };
  const send = (method, params = {}) => new Promise((ok, no) => { waiting.set(++id, (m) => (m.error ? no(new Error(m.error.message)) : ok(m.result))); ws.send(JSON.stringify({ id, method, params })); });
  const js = async (expression) => { const r = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result.value; };
  await send("Emulation.setDeviceMetricsOverride", { width: 1920, height: 1080, deviceScaleFactor: SCALE, mobile: false });
  await send("Page.navigate", { url: `http://127.0.0.1:${server.address().port}/` });
  for (let n = 0; n < 100 && !(await js("!!(window.__frame || window.__failed)").catch(() => false)); n++) await new Promise((ok) => setTimeout(ok, 100));
  if (!(await js("!!window.__frame"))) throw new Error((await js("window.__failed")) ?? "the scene didn't load");
  const close = async () => { ws.close(); proc.kill(); if (proc.exitCode === null && !proc.signalCode) await once(proc, "exit"); };
  return { js, close, shot: async () => Buffer.from((await send("Page.captureScreenshot", { format: "jpeg", quality: 96 })).data, "base64") };
}

async function shoot(i) {
  const from = Math.round((total * i) / JOBS), to = Math.round((total * (i + 1)) / JOBS), file = path.join(work, `${i}.mp4`), tab = await open(i);
  try {
    const enc = spawn("ffmpeg", ["-loglevel", "error", "-y", "-f", "image2pipe", "-framerate", `${FPS}`, "-c:v", "mjpeg", "-i", "-", "-c:v", "libx264", "-preset", preview ? "veryfast" : "medium", "-crf", "16", "-pix_fmt", "yuv420p", "-r", `${FPS}`, file], { stdio: ["pipe", "inherit", "inherit"] });
    const closed = once(enc, "close");
    let still = null;
    for (let n = from; n < to; n++) {
      if ((await tab.js(`__frame(${n / FPS})`)) || !still) still = await tab.shot();
      if (!enc.stdin.write(still)) await once(enc.stdin, "drain");
    }
    enc.stdin.end();
    if ((await closed)[0]) throw new Error("ffmpeg failed");
    return file;
  } finally { await tab.close(); }
}

try {
  if (stills) {
    const tab = await open(0);
    await mkdir(path.join(folder, "film"), { recursive: true });
    try { for (const [i, t] of stills.entries()) { await tab.js(`__frame(${t})`); await writeFile(path.join(folder, "film", `at-${i}.jpg`), await tab.shot()); } } finally { await tab.close(); }
  } else {
    const files = await Promise.all(Array.from({ length: JOBS }, (_, i) => shoot(i)));
    await writeFile(path.join(work, "list.txt"), files.map((f) => `file '${f}'`).join("\n"));
    const sound = soundtrack(lines, end);
    await mkdir(path.dirname(out), { recursive: true });
    await run("ffmpeg", ["-loglevel", "error", "-y", "-f", "concat", "-safe", "0", "-i", path.join(work, "list.txt"), ...sound.inputs, "-filter_complex", sound.filter,
      "-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-t", `${end}`, "-movflags", "+faststart", out]);
    console.log(`${out}  ${end.toFixed(1)}s`);
  }
} finally {
  server.close();
  await rm(work, { recursive: true, force: true, maxRetries: 5 }).catch(() => {});
}
