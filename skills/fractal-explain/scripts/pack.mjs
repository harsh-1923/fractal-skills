#!/usr/bin/env node
// node pack.mjs <folder|index.html> [out.html] [--hosted]
// Folds a piece's css, scripts, modules and three.js into one HTML file that
// opens from disk with no network. Browsers refuse module imports between
// file:// pages, so the packed file is the one to open, check and hand over.
// --hosted is for a site: three.js goes beside the page as its own files, so
// ten pieces in one folder share one copy. That page needs a web server.
import { readFile, writeFile, mkdir, stat } from "node:fs/promises";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import path from "node:path";

if (!import.meta.dirname) throw new Error(`pack.mjs needs Node 20.11 or newer, this is ${process.version}`);
const args = process.argv.slice(2), hosted = args.includes("--hosted"), [src, outArg] = args.filter((a) => a !== "--hosted");
if (!src) throw new Error("usage: pack.mjs <folder|index.html> [out.html] [--hosted]");
const page = (await stat(src)).isDirectory() ? path.join(src, "index.html") : src;
const dir = path.resolve(path.dirname(page));
const out = outArg ?? path.join(dir, `${path.basename(dir)}.html`);
const kit = path.resolve(import.meta.dirname, "../kit");
const isUrl = (s) => /^https?:/.test(s);

const cache = path.join(tmpdir(), "fractal-explain-cache");
async function read(at) {
  if (!isUrl(at)) {
    // The kit's own files don't have to be copied next to the piece.
    return readFile(at, "utf8").catch(() => readFile(path.join(kit, path.basename(at)), "utf8"));
  }
  const file = path.join(cache, createHash("sha1").update(at).digest("hex"));
  try {
    return await readFile(file, "utf8");
  } catch {
    const res = await fetch(at);
    if (!res.ok) throw new Error(`${res.status} ${at}`);
    const text = await res.text();
    await mkdir(cache, { recursive: true });
    await writeFile(file, text);
    return text;
  }
}

let html = await readFile(page, "utf8");
const swap = async (re, fn) => {
  for (const m of [...html.matchAll(re)]) {
    const next = await fn(...m);
    html = html.replace(m[0], () => next);
  }
};
const safe = (js) => js.replace(/<\/script/gi, "<\\/script");

await swap(/<link rel="stylesheet" href="([^"]+)">/g, async (tag, href) => (isUrl(href) ? tag : `<style>\n${await read(path.join(dir, href))}\n</style>`));
await swap(/<script src="([^"]+)"><\/script>/g, async (tag, href) => (isUrl(href) ? tag : `<script>\n${safe(await read(path.join(dir, href)))}\n</script>`));

// Modules become data: URLs behind an import map. A data: URL has no base to
// resolve "./x" against, so relative imports are renamed to mapped names.
const imports = {};
const names = new Map();
const FROM = /(\b(?:from|import)\s*\(?\s*)(["'])(\.{1,2}\/[^"']+)\2/g;
async function add(at, name = `packed/${names.size}/${path.basename(at)}`) {
  if (names.has(at)) return names.get(at);
  names.set(at, name);
  let code = await read(at);
  for (const m of [...code.matchAll(FROM)]) {
    const dep = isUrl(at) ? new URL(m[3], at).href : path.resolve(path.dirname(at), m[3]);
    const to = await add(dep);
    code = code.replaceAll(m[0], `${m[1]}${m[2]}${to}${m[2]}`);
  }
  if (hosted && isUrl(at)) {
    await writeFile(path.join(path.dirname(out), path.basename(at)), code);
    imports[name] = `./${path.basename(at)}`;
  } else imports[name] = `data:text/javascript;base64,${Buffer.from(code).toString("base64")}`;
  return name;
}
const mapTag = html.match(/<script type="importmap">([\s\S]*?)<\/script>/);
for (const [name, at] of Object.entries(mapTag ? JSON.parse(mapTag[1]).imports : {})) await add(isUrl(at) ? at : path.join(dir, at), name);
await swap(/<script type="module">([\s\S]*?)<\/script>/g, async (tag, code) => {
  for (const m of [...code.matchAll(FROM)]) code = code.replaceAll(m[0], `${m[1]}${m[2]}${await add(path.resolve(dir, m[3]))}${m[2]}`);
  return `<script type="module">${code}</script>`;
});
const map = `<script type="importmap">\n${JSON.stringify({ imports })}\n</script>`;
if (mapTag) html = html.replace(mapTag[0], () => map);
else if (Object.keys(imports).length) html = html.replace("</head>", () => `${map}\n</head>`);

await writeFile(out, html);
console.log(`${out}  ${(html.length / 1024).toFixed(0)} KB`);
