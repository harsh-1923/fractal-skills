// What was said and when, shared by film.mjs and stage.mjs.
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";

// The recogniser writes "84%": turned back into words, as in voice.py.
const SAID = { "100%": "a hundred percent", "1st": "first", toward: "towards" };
const ONES = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" ");
const TENS = "twenty thirty forty fifty sixty seventy eighty ninety".split(" ");
const spoken = (w) => {
  const m = w.match(/^(\d\d?)(%?)$/);
  if (w in SAID || !m) return SAID[w];
  const n = +m[1];
  return (n < 20 ? ONES[n] : TENS[Math.floor(n / 10) - 2] + (n % 10 ? ` ${ONES[n % 10]}` : "")) + (m[2] ? " percent" : "");
};
export const plain = (t) => t.split(/\s+/).map((w) => spoken(w.replace(/[.,?!:]+$/, "")) ?? w).join(" ").toLowerCase().replaceAll("’", "'").match(/[a-z0-9']+/g) ?? [];
export const lineId = (film, line) => createHash("sha1").update([line.voice ?? film.voice ?? "caramel-2-female", line.tone ?? film.tone ?? "normal", line.say].join("|")).digest("hex").slice(0, 10);

/** Every line with its start, its end and the time of each word, in seconds from the film's start. */
export async function timeline(folder, { lead = 0.8, scene = 0.5, tail = 1 } = {}) {
  const film = JSON.parse(await readFile(path.join(folder, "film.json"), "utf8")), gap = film.gap ?? 0.35;
  const book = JSON.parse(await readFile(path.join(folder, "film/voice/lines.json"), "utf8"));
  let at = lead;
  const lines = film.lines.map((line, i) => {
    const id = lineId(film, line), rec = book[id];
    if (!rec) throw new Error(`line ${i + 1} isn't recorded yet: run voice.py`);
    if (i) at += line.scene ? gap + scene : gap;
    const start = at, words = rec.words.flatMap(([w, a]) => plain(w).map((p) => [p, start + a]));
    at += rec.secs;
    const l = { n: i + 1, say: line.say, start, end: at, words, file: path.resolve(folder, "film/voice", `${id}.wav`) };
    at += line.after ?? 0;
    return l;
  });
  return { lines, end: at + tail };
}
/** The sound track, as ffmpeg arguments: the lines at their times, at -16 LUFS. */
export const soundtrack = (lines, end, first = 1) => ({
  inputs: lines.flatMap((l) => ["-i", l.file]),
  filter: lines.map((l, i) => `[${i + first}:a]aresample=48000,aformat=channel_layouts=stereo,adelay=${Math.round((l.start ?? l.at) * 1000)}:all=1[a${i}]`).join(";") + `;${lines.map((_, i) => `[a${i}]`).join("")}amix=inputs=${lines.length}:normalize=0:duration=longest,loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000,apad,atrim=0:${end}[a]`,
});
