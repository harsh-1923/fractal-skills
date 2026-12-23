// The drawing side of a film. A scene is a function of time: every frame is worked
// out from the clock alone, so any moment can be drawn, in any order.
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const ease = (f) => (f < 0.5 ? 4 * f ** 3 : 1 - (-2 * f + 2) ** 3 / 2);
export const mix = (a, b, f) => (Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * f) : a + (b - a) * f);

/** A value that changes at given times: track(0).to(time, value, seconds). A move begun mid-move starts from where it is. */
export function track(first) {
  const moves = [];
  const at = (t) => {
    let v = first;
    for (const m of moves) if (t >= m.t) v = mix(m.from, m.v, m.how((t - m.t) / m.secs));
    return v;
  };
  at.to = (t, v, secs = 0.8, how = ease) => {
    if (moves.length && t < moves.at(-1).t) throw new Error(`moves out of order: ${t.toFixed(2)} after ${moves.at(-1).t.toFixed(2)}`);
    moves.push({ t, v, secs, from: at(t), how: (f) => how(clamp(f)) });
    return at;
  };
  return at;
}

/** When something is said: at(10, "river goes") is the moment line 10 gets to those words. */
export const cues = (lines) => {
  const words = (s) => s.toLowerCase().replaceAll("’", "'").match(/[a-z0-9']+/g);
  const at = (n, phrase, delay = 0) => {
    const l = lines[n - 1], want = words(phrase), i = l.words.findIndex((_, k) => want.every((w, j) => l.words[k + j]?.[0] === w));
    if (i < 0) throw new Error(`line ${n}: "${phrase}" isn't in what was said: ${l.words.map((w) => w[0]).join(" ")}`);
    return l.words[i][1] + delay;
  };
  return Object.assign(at, { start: (n, d = 0) => lines[n - 1].start + d, end: (n, d = 0) => lines[n - 1].end + d });
};

const rgb = (h) => (h[0] === "#" ? [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) : h.match(/\d+/g).map(Number));
export const blend = (a, b, f) => `rgb(${mix(rgb(a), rgb(b), clamp(f)).map(Math.round)})`;

/** Draws on a 1920 × 1080 stage, and keeps a note of what it drew, so a still frame is known to be one. */
export function pen(ctx) {
  const FONT = "-apple-system, system-ui, sans-serif";
  let note = [];
  const go = (alpha, args, fn) => {
    if (!(alpha > 0.004)) return;
    note.push(JSON.stringify(args, (_, v) => (typeof v === "number" ? Math.round(v * 100) / 100 : v)));
    ctx.save();
    ctx.globalAlpha = Math.min(1, alpha);
    fn();
    ctx.restore();
  };
  const g = {
    start(bg = "#ffffff") { note = []; ctx.fillStyle = bg; ctx.fillRect(0, 0, 1920, 1080); },
    note: () => note.join("|"),
    width(s, size, weight = 400) { ctx.font = `${weight} ${size}px ${FONT}`; return ctx.measureText(s).width; },
    text(s, x, y, { size = 44, color = "#1b1d22", align = "center", weight = 400, alpha = 1 } = {}) {
      go(alpha, ["t", s, x, y, size, color, align, weight, alpha], () => {
        ctx.font = `${weight} ${size}px ${FONT}`; ctx.textAlign = align; ctx.fillStyle = color; ctx.fillText(s, x, y);
      });
    },
    dot(x, y, r, { color = "#1b1d22", alpha = 1 } = {}) {
      go(alpha, ["d", x, y, r, color, alpha], () => { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, Math.max(0, r), 0, 7); ctx.fill(); });
    },
    rect(x, y, w, h, { color, alpha = 1 } = {}) { go(alpha, ["r", x, y, w, h, color, alpha], () => { ctx.fillStyle = color; ctx.fillRect(x, y, w, h); }); },
    /** grow runs from 0 to 1 as the line is drawn. */
    line(a, b, { color = "#1b1d22", w = 4, alpha = 1, dash = [], head = 0, grow = 1 } = {}) {
      const e = mix(a, b, grow), len = Math.hypot(e[0] - a[0], e[1] - a[1]);
      if (len < 1) return;
      go(alpha, ["l", a, e, color, w, alpha, dash, head], () => {
        const u = [(e[0] - a[0]) / len, (e[1] - a[1]) / len], h = Math.min(head, len), s = [e[0] - u[0] * h * 0.8, e[1] - u[1] * h * 0.8];
        ctx.strokeStyle = ctx.fillStyle = color; ctx.lineWidth = w; ctx.lineCap = "round"; ctx.setLineDash(dash);
        ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...(head ? s : e)); ctx.stroke();
        if (!head) return;
        ctx.beginPath(); ctx.moveTo(...e);
        for (const k of [1, -1]) ctx.lineTo(e[0] - u[0] * h - u[1] * h * 0.42 * k, e[1] - u[1] * h + u[0] * h * 0.42 * k);
        ctx.fill();
      });
    },
    /** A bridge from a to b, h high. Beads run along it if `beads` is a phase. */
    arc(a, b, h, { color, w = 3, alpha = 1, grow = 1, bead = null, r = 7 } = {}) {
      const at = (f) => { const k = 1 - f; return [k ** 3 * a[0] + 3 * k * k * f * a[0] + 3 * k * f * f * b[0] + f ** 3 * b[0], k ** 3 * a[1] + 3 * k * k * f * (a[1] - h) + 3 * k * f * f * (b[1] - h) + f ** 3 * b[1]]; };
      go(alpha, ["a", a, b, h, color, w, alpha, grow], () => {
        ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(...at(0));
        for (let i = 1; i <= 48; i++) ctx.lineTo(...at((i / 48) * grow));
        ctx.stroke();
      });
      if (bead !== null && grow === 1) { const f = ((bead % 1) + 1) % 1; g.dot(...at(f), r, { color, alpha: alpha * Math.sin(f * Math.PI) ** 0.5 }); }
    },
  };
  return g;
}
