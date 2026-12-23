// The physics engine for test.mjs and for tables made ahead, in Node:
//   import { R } from "<skill>/scripts/rapier.mjs";
// Downloaded once, the same file the page uses, and checked against its hash.
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

export const URL_2D = "https://cdn.jsdelivr.net/npm/@dimforge/rapier2d-deterministic-compat@0.21.0/dist/rapier.mjs";
const SHA = "3cdab94005c1c90f18579715e14747982271ca50c3caa2ee6c996b4e2874d0c8";
const file = path.join(tmpdir(), "fractal-explain-cache", "rapier2d-0.21.0.mjs");
const good = (b) => createHash("sha256").update(b).digest("hex") === SHA;
const have = await readFile(file).catch(() => null);
if (!have || !good(have)) {
  const res = await fetch(URL_2D);
  if (!res.ok) throw new Error(`${res.status} ${URL_2D}`);
  const got = Buffer.from(await res.arrayBuffer());
  if (!good(got)) throw new Error("Rapier isn't the file that was checked. Don't run it.");
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, got);
}
export const R = await import(pathToFileURL(file).href);
await R.init();
