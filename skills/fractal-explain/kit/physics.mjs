/**
 * Records a physics engine, so a run can be read at any moment. An engine only
 * steps forward: this steps it as far as the latest moment asked for, keeps every
 * frame, and frees it at the end. Reading backwards costs nothing.
 *
 * make(...args) returns { step(), read(), free() }: one tick of 1 / hz seconds, the
 * state as an array of numbers of a fixed length, and the clean-up.
 */
export function recorder(make, { seconds, hz = 240, fps = 60, keep = 8 }) {
  const tapes = new Map(), ticks = Math.round(hz / fps), last = Math.round(seconds * fps);
  if (Math.abs(ticks * fps - hz) > 1e-9) throw new Error("hz must be a multiple of fps");
  const start = (args) => {
    let sim = make(...args);
    const frames = [Float32Array.from(sim.read())];
    const stop = () => { sim?.free(); sim = null; };
    const frame = (n) => {
      n = Math.max(0, Math.min(last, n));
      while (frames.length <= n) {
        for (let i = 0; i < ticks; i++) sim.step();
        frames.push(Float32Array.from(sim.read()));
        if (frames.length > last) stop();
      }
      return frames[n];
    };
    /** The state at t seconds, between frames where it falls between them. */
    const at = (t) => {
      const x = Math.max(0, Math.min(last, t * fps)), n = Math.floor(x + 1e-6), f = x - n;
      if (f < 1e-3) return frame(n);
      const b = frame(n + 1), a = frame(n);
      return a.map((v, i) => v + (b[i] - v) * f);
    };
    return { at, stop };
  };
  return (...args) => {
    const key = JSON.stringify(args), tape = tapes.get(key) ?? start(args);
    tapes.delete(key);
    tapes.set(key, tape);
    if (tapes.size > keep) { const [old, t] = tapes.entries().next().value; t.stop(); tapes.delete(old); }
    return tape;
  };
}
