// node tries.build.mjs: pours every width 100 times and writes tries.mjs. About a minute, on eight cores.
import { existsSync, writeFileSync } from "node:fs";
import { Worker, isMainThread, parentPort } from "node:worker_threads";
import { R } from "../../scripts/rapier.mjs";
if (isMainThread) {
  const file = new URL("./tries.mjs", import.meta.url);
  if (!existsSync(file)) writeFileSync(file, "export const OUT = [];\n"); // model.mjs imports it
  const { WIDTHS, TRIES } = await import("./model.mjs");
  const OUT = WIDTHS.map(() => []), todo = WIDTHS.flatMap((w, i) => Array.from({ length: TRIES }, (_, k) => [i, w, k + 1]));
  await Promise.all(Array.from({ length: 8 }, () => new Promise((ok, no) => {
    const w = new Worker(new URL(import.meta.url));
    const next = () => { const job = todo.pop(); if (job) w.postMessage(job); else w.terminate().then(ok); };
    w.on("message", (m) => { if (m) OUT[m[0]][m[1] - 1] = m[2]; next(); });
    w.on("error", no);
  })));
  writeFileSync(file, `// Made by tries.build.mjs: grains out, for each width, for tries 1 to ${TRIES}.\nexport const OUT = [\n${OUT.map((r) => `  [${r}],`).join("\n")}\n];\n`);
} else {
  const { hopper, out, SECONDS, HZ } = await import("./model.mjs");
  parentPort.on("message", ([i, w, seed]) => {
    const sim = hopper(R, w, seed);
    for (let k = 0; k < SECONDS * HZ; k++) sim.step();
    parentPort.postMessage([i, seed, out(sim.read())]);
    sim.free();
  });
  parentPort.postMessage(null);
}
