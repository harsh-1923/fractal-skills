// One description of a subject (params, model, views, steps), three shells
// around it: lesson, slides, panel. Classic script, so a page opened straight
// from disk works. API: references/kit.md.
(() => {
  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };
  const clamp = (v, a, b) => Math.min(Math.max(v, a), b);
  const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
  const calm = matchMedia("(prefers-reduced-motion: reduce)");

  // Canvas and three.js disagree about OKLCH, so every colour is resolved to
  // sRGB once, by painting a pixel.
  const px = el("canvas").getContext("2d", { willReadFrequently: true });
  px.canvas.width = px.canvas.height = 1;
  const rgb = (css) => {
    px.clearRect(0, 0, 1, 1);
    px.fillStyle = css;
    px.fillRect(0, 0, 1, 1);
    return [...px.getImageData(0, 0, 1, 1).data].slice(0, 3);
  };

  /** Caches a pure function by its arguments. For sweeps: a heatmap must not be recomputed per frame. */
  const memo = (fn, size = 200) => {
    const seen = new Map();
    return (...args) => {
      const key = JSON.stringify(args);
      if (!seen.has(key)) {
        if (seen.size >= size) seen.delete(seen.keys().next().value);
        seen.set(key, fn(...args));
      }
      return seen.get(key);
    };
  };

  /** A plot area that maps both ways, so draw() and point() can't disagree. */
  const axes = (o) => {
    const map = (w, h, fs) => {
      // Slides use bigger type, so the margins grow with it.
      const pad = Object.fromEntries(Object.entries({ l: 44, r: 12, t: 30, b: 38, ...o.pad }).map(([k, v]) => [k, (v * fs) / 12]));
      const [x0, x1] = o.x, [y0, y1] = o.y;
      const iw = w - pad.l - pad.r, ih = h - pad.t - pad.b;
      return {
        l: pad.l, t: pad.t, r: w - pad.r, b: h - pad.b, iw, ih,
        x: (v) => pad.l + ((v - x0) / (x1 - x0)) * iw,
        y: (v) => h - pad.b - ((v - y0) / (y1 - y0)) * ih,
        ix: (p) => clamp(x0 + ((p - pad.l) / iw) * (x1 - x0), Math.min(x0, x1), Math.max(x0, x1)),
        iy: (p) => clamp(y0 + ((h - pad.b - p) / ih) * (y1 - y0), Math.min(y0, y1), Math.max(y0, y1)),
      };
    };
    const A = ({ ctx, w, h, c, fs }) => {
      const p = map(w, h, fs);
      ctx.save();
      ctx.strokeStyle = c.line;
      ctx.fillStyle = c.mute;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(p.l, p.b + 0.5);
      ctx.lineTo(p.r, p.b + 0.5);
      ctx.stroke();
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      for (const v of o.xTicks ?? []) ctx.fillText((o.fx ?? String)(v), p.x(v), p.b + 5);
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      for (const v of o.yTicks ?? []) ctx.fillText((o.fy ?? String)(v), p.l - 6, p.y(v));
      ctx.textBaseline = "alphabetic";
      if (o.xLabel) ctx.fillText(o.xLabel, p.r, h - 3);
      ctx.textAlign = "left";
      if (o.yLabel) ctx.fillText(o.yLabel, 0, fs);
      ctx.restore();
      return Object.assign(p, {
        line(pts, { color = c.ink, width = 2, alpha = 1, dash = [] } = {}) {
          ctx.save();
          ctx.beginPath();
          ctx.rect(p.l - 1, p.t - 4, p.iw + 2, p.ih + 8);
          ctx.clip();
          ctx.beginPath();
          pts.forEach(([x, y], i) => ctx[i ? "lineTo" : "moveTo"](p.x(x), p.y(y)));
          Object.assign(ctx, { strokeStyle: color, lineWidth: width, globalAlpha: ctx.globalAlpha * alpha, lineJoin: "round" });
          ctx.setLineDash(dash);
          ctx.stroke();
          ctx.restore();
        },
        dot(x, y, { color = c.ink, r = 5 } = {}) {
          ctx.beginPath();
          ctx.arc(p.x(x), p.y(y), r, 0, 7);
          ctx.fillStyle = color;
          ctx.fill();
          ctx.strokeStyle = c.bg;
          ctx.lineWidth = 2;
          ctx.stroke();
        },
        /** Text beside a point, on whichever side has room. */
        tag(text, x, y, { color = c.ink, gap = 10 } = {}) {
          const wide = ctx.measureText(text).width, at = p.x(x);
          const left = at + gap + wide > p.r;
          ctx.save();
          Object.assign(ctx, { textAlign: "left", fillStyle: color, strokeStyle: c.bg, lineWidth: 4, lineJoin: "round" });
          const [tx, ty] = [Math.max(p.l + 2, left ? at - gap - wide : at + gap), clamp(p.y(y) - gap * 0.7, p.t + fs * 0.6, p.b - 5)];
          ctx.strokeText(text, tx, ty);
          ctx.fillText(text, tx, ty);
          ctx.restore();
        },
        /** A dashed line across the plot, at one x or one y. `low` names it at the foot, clear of a peak. */
        guide({ x, y, color = c.mute, text, low = false } = {}) {
          ctx.save();
          Object.assign(ctx, { strokeStyle: color, fillStyle: color, lineWidth: 1 });
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          x == null ? (ctx.moveTo(p.l, p.y(y)), ctx.lineTo(p.r, p.y(y))) : (ctx.moveTo(p.x(x), p.b), ctx.lineTo(p.x(x), p.t));
          ctx.stroke();
          if (text) {
            const right = x == null || p.x(x) + 6 + ctx.measureText(text).width > p.r;
            ctx.textAlign = right ? "right" : "left";
            ctx.fillText(text, x == null ? p.r : p.x(x) + (right ? -6 : 6), x == null ? p.y(y) - 5 : low ? p.b - 6 : p.t + fs * 0.6);
          }
          ctx.restore();
        },
        /** A map from A.grid(): one colour, stronger where the number is bigger. */
        heat(grid, { color, from = 0, to = 1 }) {
          const key = `${color}|${from}|${to}`;
          if (grid.key !== key) {
            const img = Object.assign(el("canvas"), { width: grid.nx, height: grid.ny }), g = img.getContext("2d");
            grid.v.forEach((v, i) => {
              g.fillStyle = c.alpha(color, clamp((v - from) / (to - from), 0, 1).toFixed(3));
              g.fillRect(i % grid.nx, grid.ny - 1 - Math.floor(i / grid.nx), 1, 1);
            });
            Object.assign(grid, { key, img });
          }
          ctx.drawImage(grid.img, p.l, p.t, p.iw, p.ih);
        },
      });
    };
    /** fn at the middle of every cell. Slow for a slow fn, so wrap it in memo. */
    A.grid = (nx, ny, fn) => ({
      nx, ny,
      v: Array.from({ length: nx * ny }, (_, i) => fn(o.x[0] + (((i % nx) + 0.5) / nx) * (o.x[1] - o.x[0]), o.y[0] + ((Math.floor(i / nx) + 0.5) / ny) * (o.y[1] - o.y[0]))),
    });
    /** Takes point()'s argument, gives back values on the axes. */
    A.at = ({ x, y, w, h, fs }) => {
      const p = map(w, h, fs);
      return { x: p.ix(x), y: p.iy(y) };
    };
    return A;
  };

  function explain(spec) {
    const root = document.querySelector(spec.mount ?? "#explain") ?? document.body.appendChild(el("main"));
    root.classList.add("x");
    const P = spec.params;
    const shells = spec.shells ?? ["lesson", "slides", "panel"];
    const steps = spec.steps ?? [];
    const layerNames = [...new Set(steps.flatMap((s) => s.layers ?? []))];

    // ---- colours -----------------------------------------------------------
    const css = getComputedStyle(root);
    const named = { ink: "", mute: "", line: "", bg: "" };
    for (const k in named) named[k] = css.getPropertyValue(`--x-${k}`).trim();
    Object.assign(named, spec.colors);
    const c = {};
    for (const k in named) {
      c[k] = `rgb(${rgb(named[k]).join(" ")})`;
      root.style.setProperty(`--c-${k}`, c[k]);
    }
    const parts = Object.fromEntries(Object.entries(named).map(([k, v]) => [k, rgb(v).join(" ")]));
    c.alpha = (k, a) => `rgb(${parts[k]} / ${a})`;
    c.hex = (k) => rgb(named[k]).reduce((n, v) => n * 256 + v, 0);
    const colorOf = (k) => (P[k]?.color ? c[P[k].color] : c[k]) ?? c.ink;

    const defaults = Object.fromEntries(Object.entries(P).map(([k, p]) => [k, p.value]));
    const derive = spec.model ?? (() => ({}));
    const fmt = (k, v) => (P[k].options ? P[k].options.find((o) => o[0] === v)?.[1] : (P[k].format ?? ((n) => String(+n.toFixed(2))))(v));
    const snap = (k, v) => {
      const p = P[k];
      if (p.options) return v;
      const st = p.step ?? (p.max - p.min) / 200;
      return +clamp(p.min + Math.round((v - p.min) / st) * st, p.min, p.max).toFixed(6);
    };

    // ==== one figure, with its own state, clock and controls ================
    // Slides and the panel have one. A lesson has one per step.
    let count = 0;
    const engine = (shell, { onStep = () => {}, lazy = false } = {}) => {
      const uid = `x${count++}`;
      // ---- state: what is locked in, and what is only being peeked at --------
      let locked = { ...defaults };
      let peeked = {};
      let on = Object.fromEntries(layerNames.map((k) => [k, 1]));
      let step = 0, playing = null, holdLeft = 0, tween = null, dirty = false, onScreen = !lazy, awake = !lazy, dead = false;
      const state = () => ({ ...locked, ...peeked, on, step, shell });
      let lastKey, lastModel;
      const model = (s) => {
        const key = JSON.stringify(Object.keys(P).map((k) => s[k]));
        if (key !== lastKey) [lastKey, lastModel] = [key, derive(s)];
        return lastModel;
      };

      const syncs = new Set(); // controls, prose numbers, readouts
      let views = [];
      let queued = false;
      const paint = () => {
        queued = false;
        const s = state(), m = model(s);
        for (const v of views) v.paint(s, m);
        for (const f of syncs) f(s, m);
      };
      const invalidate = () => {
        if (!queued) requestAnimationFrame(paint);
        queued = true;
      };
      const touched = () => {
        dirty = true;
        reset.hidden = false;
      };
      /** Lands a step's tween at once, so touching a control never leaves a layer half drawn. */
      const settle = (except = {}) => {
        if (!tween) return;
        for (const k in tween.to) if (!(k in except)) locked[k] = tween.to[k];
        on = { ...on, ...tween.on };
        tween = null;
      };
      const set = (patch, { user = true } = {}) => {
        for (const k in patch) if (k in P) locked[k] = snap(k, patch[k]);
        if (user) {
          settle(patch);
          if (playing && playing in patch) stop();
          touched();
        }
        invalidate();
      };
      /** For a film: a small step would show as a stutter, so only whole numbers are kept whole. */
      const drive = (patch) => {
        for (const k in patch) if (k in P) locked[k] = P[k].step >= 1 || P[k].options ? snap(k, patch[k]) : patch[k];
        invalidate();
      };
      const peek = (patch) => {
        peeked = {};
        for (const k in patch) if (k in P) peeked[k] = snap(k, patch[k]);
        invalidate();
      };
      const unpeek = () => peek({});

      // ---- time --------------------------------------------------------------
      const play = (k) => {
        playing = k;
        if (!P[k].cyclic && locked[k] >= P[k].max) locked[k] = P[k].min;
        holdLeft = 0;
        invalidate();
      };
      const stop = () => {
        playing = null;
        invalidate();
      };
      let last = 0;
      const tick = (now) => {
        if (dead) return;
        const dt = Math.min((now - last) / 1000, 0.1);
        last = now;
        requestAnimationFrame(tick);
        if (tween) {
          const t = clamp((now - tween.at) / tween.ms, 0, 1);
          for (const k in tween.to) locked[k] = tween.from[k] + (tween.to[k] - tween.from[k]) * ease(t);
          for (const k in tween.on) on[k] = tween.onFrom[k] + (tween.on[k] - tween.onFrom[k]) * ease(t);
          for (const v of views) v.fly?.(ease(t));
          if (t === 1) tween = null;
          invalidate();
        } else if (playing && onScreen && !(playing in peeked)) {
          const p = P[playing];
          if (holdLeft > 0) {
            holdLeft -= dt;
            if (holdLeft <= 0) locked[playing] = p.min;
          } else {
            let v = locked[playing] + (dt * (p.max - p.min)) / p.seconds;
            if (v >= p.max) p.cyclic ? (v -= p.max - p.min) : ((v = p.max), (holdLeft = 1));
            locked[playing] = v;
          }
          invalidate();
        }
      };

      const goto = (i, { instant = false } = {}) => {
        step = clamp(i, 0, Math.max(steps.length - 1, 0));
        const here = shell === "panel" ? { ...spec.panel, layers: layerNames } : (steps[step] ?? {});
        const target = { ...defaults };
        if (shell !== "panel") for (const s of steps.slice(0, step + 1)) Object.assign(target, s.set);
        Object.assign(target, here.set);
        const layers = new Set(here.layers ?? layerNames);
        peeked = {};
        playing = null;
        const to = {}, from = {};
        for (const k in target) {
          if (P[k].options || P[k].seconds) locked[k] = target[k];
          else if (locked[k] !== target[k]) [from[k], to[k]] = [locked[k], target[k]];
        }
        const lay = Object.fromEntries(layerNames.map((k) => [k, layers.has(k) ? 1 : 0]));
        figure(here);
        for (const v of views) v.aim?.(here.camera?.[v.id]);
        if (instant || calm.matches) {
          Object.assign(locked, to);
          on = lay;
          tween = null;
          for (const v of views) v.fly?.(1);
        } else tween = { at: performance.now(), ms: 600, from, to, onFrom: { ...on }, on: lay };
        dirty = false;
        reset.hidden = true;
        const k = here.play;
        if (k && !calm.matches) play(k);
        onStep(step);
        invalidate();
      };

      // ---- views -------------------------------------------------------------
      const made = {};
      const type = () => (shell === "film" ? 16 : shell === "slides" && innerWidth >= 1024 ? 15 : 12);
      const makeView = (id) => {
        const def = spec.views[id];
        const box = el("div", "x-view");
        const canvas = el("canvas");
        canvas.setAttribute("role", "img");
        box.append(canvas);
        const v = { id, box, canvas, def, w: 0, h: 0 };
        const dpr = Math.min(devicePixelRatio || 1, 2);
        const describe = (s, m) => canvas.setAttribute("aria-label", def.describe ? `${def.label}. ${def.describe(s, m)}` : def.label);

        if (def.scene) make3d(v, def, describe);
        else {
          const ctx = canvas.getContext("2d");
          v.paint = (s, m) => {
            if (!v.w) return;
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            ctx.clearRect(0, 0, v.w, v.h);
            const fs = type();
            ctx.font = `${fs}px ${css.fontFamily}`;
            ctx.fillStyle = c.ink;
            ctx.save();
            def.draw({ ctx, w: v.w, h: v.h, s, m, c, fs });
            ctx.restore();
            describe(s, m);
          };
          v.size = () => {
            canvas.width = v.w * dpr;
            canvas.height = v.h * dpr;
          };
        }

        if (def.point) {
          canvas.classList.add("x-point");
          const at = (e) => {
            const r = canvas.getBoundingClientRect();
            const s = { ...locked, on, step, shell };
            return def.point({ x: e.clientX - r.left, y: e.clientY - r.top, w: v.w, h: v.h, fs: type(), s, m: model(s) });
          };
          let down = false, touch = null;
          const keep_ = (e) => {
            const p = at(e);
            if (p) (peeked = {}), set(p);
          };
          canvas.addEventListener("pointerdown", (e) => {
            // A finger landing here may be starting a scroll. Wait for a sideways
            // move or a clean tap before changing anything.
            if (e.pointerType !== "mouse") return void (touch = e.clientX);
            down = true;
            canvas.setPointerCapture(e.pointerId);
            keep_(e);
          });
          canvas.addEventListener("pointermove", (e) => {
            if (touch != null && Math.abs(e.clientX - touch) > 6) [down, touch] = [true, null];
            if (down) keep_(e);
            else if (e.pointerType === "mouse") {
              const p = at(e);
              p ? peek(p) : unpeek();
            }
          });
          canvas.addEventListener("pointerup", (e) => {
            if (touch != null) keep_(e);
            down = false;
            touch = null;
          });
          canvas.addEventListener("pointercancel", () => ((down = false), (touch = null)));
          canvas.addEventListener("pointerleave", () => !down && unpeek());
        }

        new ResizeObserver(() => {
          const w = Math.round(box.clientWidth), h = Math.round(box.clientHeight);
          if (!w || !h || (w === v.w && h === v.h)) return;
          [v.w, v.h] = [w, h];
          v.size();
          paint();
        }).observe(box);
        return v;
      };

      const make3d = (v, def, describe) => {
        const { THREE, OrbitControls } = spec.three;
        let renderer;
        try {
          renderer = new THREE.WebGLRenderer({ canvas: v.canvas, antialias: true, alpha: true });
        } catch {
          v.box.append(el("p", "x-nogl", "This view needs WebGL, which this browser has turned off."));
          v.paint = v.size = () => {};
          return;
        }
        renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
        const scene = new THREE.Scene();
        const cam = { position: [4, 3, 6], target: [0, 0, 0], fov: 35, ...def.camera };
        const camera = new THREE.PerspectiveCamera(cam.fov, 1, 0.1, 1000);
        const home = { position: new THREE.Vector3(...cam.position), target: new THREE.Vector3(...cam.target) };
        camera.position.copy(home.position);
        camera.lookAt(home.target);
        let controls;
        if (def.orbit !== false) {
          controls = new OrbitControls(camera, v.canvas);
          controls.enableZoom = controls.enablePan = false;
          controls.target.copy(home.target);
          controls.update();
          // OrbitControls takes every touch; give vertical swipes back to the page.
          v.canvas.style.touchAction = "pan-y";
          v.canvas.classList.add("x-orbit");
          let held = null, moved = false;
          controls.addEventListener("start", () => ((held = camera.position.clone()), (moved = false)));
          controls.addEventListener("end", () => {
            held = null;
            if (moved) touched();
          });
          controls.addEventListener("change", () => {
            if (held) settle(), (moved = true);
            invalidate();
          });
          // The browser took the touch to scroll, so undo the nudge it began with.
          v.canvas.addEventListener("pointercancel", () => {
            if (!held) return;
            camera.position.copy(held);
            controls.update();
            moved = false;
          }, { capture: true });
        }
        const labels = [];
        const tmp = new THREE.Vector3();
        const label = (text, at, { color = "ink" } = {}) => {
          const n = el("span", "x-label", text);
          n.style.color = c[color] ?? color;
          v.box.append(n);
          const l = { at, node: n, visible: true, set text(t) { n.textContent = t; } };
          labels.push(l);
          return l;
        };
        const update = def.scene({ THREE, scene, camera, renderer, c, label });
        v.size = () => {
          renderer.setSize(v.w, v.h, false);
          camera.aspect = v.w / v.h;
          // Keep the horizontal extent when the box is taller than wide, or a
          // phone crops the subject.
          const f = (cam.fov * Math.PI) / 360;
          camera.fov = (Math.atan(Math.tan(f) * Math.max(1, (cam.aspect ?? 1.3) / camera.aspect)) * 360) / Math.PI;
          camera.updateProjectionMatrix();
        };
        v.paint = (s, m) => {
          if (!v.w) return;
          update({ s, m, w: v.w, h: v.h });
          renderer.render(scene, camera);
          for (const l of labels) {
            l.at.isVector3 ? tmp.copy(l.at) : l.at.getWorldPosition(tmp);
            tmp.project(camera);
            const show = l.visible && tmp.z < 1;
            l.node.style.visibility = show ? "visible" : "hidden";
            l.node.style.transform = `translate(${((tmp.x + 1) / 2) * v.w}px, ${((1 - tmp.y) / 2) * v.h}px) translate(-50%, -50%)`;
          }
          describe(s, m);
        };
        v.free = () => {
          controls?.dispose();
          renderer.dispose();
          renderer.forceContextLoss();
        };
        let fromP, fromT, toP, toT;
        v.aim = (a) => {
          [fromP, fromT] = [camera.position.clone(), controls?.target.clone() ?? home.target.clone()];
          toP = a?.position ? new THREE.Vector3(...a.position) : home.position;
          toT = a?.target ? new THREE.Vector3(...a.target) : home.target;
        };
        v.fly = (t) => {
          if (!toP) return;
          camera.position.lerpVectors(fromP, toP, t);
          if (controls) {
            controls.target.lerpVectors(fromT, toT, t);
            controls.update();
          } else camera.lookAt(toT);
        };
      };

      // ---- controls ----------------------------------------------------------
      const control = (k) => {
        const p = P[k];
        const row = el("div", "x-ctl");
        row.dataset.k = k;
        row.style.setProperty("--k", colorOf(k));
        const id = `${uid}-${k}`;
        const name = el(p.options ? "span" : "label", "x-name", p.label);
        name.id = `${id}-n`;
        row.append(name);
        if (p.options) {
          const group = el("div", "x-opts");
          group.setAttribute("role", "radiogroup");
          group.setAttribute("aria-labelledby", name.id);
          const inputs = p.options.map(([val, text]) => {
            const l = el("label");
            const i = Object.assign(el("input"), { type: "radio", name: id, value: val });
            i.addEventListener("change", () => set({ [k]: val }));
            l.append(i, el("span", null, text));
            group.append(l);
            return [i, val];
          });
          row.append(group);
          syncs.add((s) => inputs.forEach(([i, val]) => (i.checked = s[k] === val)));
          return row;
        }
        name.htmlFor = id;
        const wrap = el("div", "x-track");
        const input = Object.assign(el("input"), { type: "range", id, min: p.min, max: p.max, step: p.step ?? "any" });
        const ghost = el("i", "x-ghost");
        wrap.append(input, ghost);
        const out = el("output", "x-val");
        out.style.minWidth = `${Math.max(...[p.min, p.max, p.value].map((v) => fmt(k, v).length)) + 0.5}ch`;
        input.addEventListener("input", () => set({ [k]: +input.value }));
        // A swipe that starts on a slider jumps it before the browser decides to
        // scroll. When it does, put everything back.
        let before = null;
        input.addEventListener("pointerdown", () => (before = { v: locked[k], dirty, playing }));
        input.addEventListener("pointercancel", () => {
          if (!before) return;
          locked[k] = before.v;
          playing = before.playing;
          dirty = before.dirty;
          reset.hidden = !dirty;
          before = null;
          invalidate();
        });
        row.append(wrap, out);
        if (p.seconds) {
          const b = el("button", "x-btn x-play");
          b.type = "button";
          b.addEventListener("click", () => (playing === k ? stop() : play(k), touched()));
          row.append(b);
          syncs.add(() => {
            b.toggleAttribute("data-playing", playing === k);
            b.setAttribute("aria-label", `${playing === k ? "Pause" : "Play"} ${p.label}`);
          });
        }
        const frac = (v) => (v - p.min) / (p.max - p.min);
        syncs.add((s) => {
          input.value = s[k];
          input.style.setProperty("--f", frac(s[k]));
          input.setAttribute("aria-valuetext", fmt(k, s[k]));
          ghost.style.setProperty("--f", frac(locked[k]));
          ghost.hidden = !(k in peeked);
          out.textContent = fmt(k, s[k]);
        });
        return row;
      };

      // {rate} is a number you can drag, {rate|words} a coloured name, and
      // [[words|rate=0,bend=75]] shows that case.
      const prose = (html) => {
        const box = el("div", "x-text");
        box.innerHTML = html
          .replace(/\[\[([^|\]]+)\|([^\]]+)\]\]/g, (_, t, q) => `<a role="button" tabindex="0" class="x-ref" data-set="${q}">${t}</a>`)
          .replace(/\{(\w+)\|([^}]+)\}/g, (_, k, t) => `<b class="x-term" data-k="${k}">${t}</b>`)
          .replace(/\{(\w+)\}/g, (_, k) => `<span class="x-num" data-k="${k}"></span>`);
        for (const n of box.querySelectorAll(".x-term")) n.style.setProperty("--k", colorOf(n.dataset.k));
        for (const n of box.querySelectorAll(".x-ref")) {
          const patch = Object.fromEntries(
            n.dataset.set.split(",").map((q) => {
              const [k, v] = q.split("=").map((t) => t.trim());
              return [k, P[k]?.options ? v : +v];
            }),
          );
          n.addEventListener("pointerenter", (e) => e.pointerType === "mouse" && peek(patch));
          n.addEventListener("pointerleave", unpeek);
          const lock = () => ((peeked = {}), set(patch));
          n.addEventListener("click", lock);
          n.addEventListener("keydown", (e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), lock()));
        }
        for (const n of box.querySelectorAll(".x-num")) {
          const k = n.dataset.k, p = P[k];
          n.tabIndex = 0;
          n.setAttribute("role", "slider");
          n.setAttribute("aria-label", p.label);
          n.setAttribute("aria-valuemin", p.min);
          n.setAttribute("aria-valuemax", p.max);
          n.style.setProperty("--k", colorOf(k));
          n.style.minWidth = `${Math.max(...[p.min, p.max].map((v) => fmt(k, v).length))}ch`;
          const st = p.step ?? (p.max - p.min) / 200;
          let from;
          n.addEventListener("pointerdown", (e) => {
            from = [e.clientX, locked[k]];
            n.setPointerCapture(e.pointerId);
          });
          n.addEventListener("pointermove", (e) => from && set({ [k]: from[1] + ((e.clientX - from[0]) / 200) * (p.max - p.min) }));
          for (const t of ["pointerup", "pointercancel"]) n.addEventListener(t, () => (from = null));
          n.addEventListener("keydown", (e) => {
            const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
            if (!d) return;
            e.preventDefault();
            set({ [k]: locked[k] + d * st });
          });
          syncs.add((s) => {
            n.textContent = fmt(k, s[k]);
            n.setAttribute("aria-valuenow", s[k]);
            n.setAttribute("aria-valuetext", fmt(k, s[k]));
          });
        }
        return box;
      };

      // ---- the figure --------------------------------------------------------
      const fig = el("section", "x-fig");
      fig.setAttribute("aria-label", "Interactive figure");
      const stage = el("div", "x-stage");
      const reads = el("dl", "x-reads");
      const ctls = el("div", "x-ctls");
      const reset = el("button", "x-btn x-reset", "Reset");
      reset.type = "button";
      reset.hidden = true;
      reset.addEventListener("click", () => {
        (ctls.querySelector("input") ?? fig).focus?.();
        goto(step);
      });
      fig.append(reset, stage, reads, ctls);
      const seen = new IntersectionObserver(([e]) => (onScreen = e.isIntersecting), { threshold: 0.2 });
      seen.observe(fig);

      let shown = "", ids = [];
      const show = () => {
        views = awake ? ids.map((id) => (made[id] ??= makeView(id))) : [];
        stage.replaceChildren(...views.map((v) => v.box));
      };
      /** Drops the views and gives their WebGL contexts back. The state stays. */
      const sleep = () => {
        awake = false;
        show();
        for (const k in made) made[k].free?.(), delete made[k];
      };
      const wake = () => {
        if (awake) return;
        awake = true;
        show();
        for (const v of views) v.aim?.(steps[step]?.camera?.[v.id]), v.fly?.(1);
        invalidate();
      };
      const figure = (here) => {
        const key = JSON.stringify([here.views, here.controls, here.readouts, here.presets]);
        if (key === shown) return;
        shown = key;
        syncs.clear();
        ids = here.views ?? Object.keys(spec.views);
        show();
        stage.dataset.n = ids.length;
        // A 3D subject is about as wide as it is tall, so two of them share a phone's width.
        stage.toggleAttribute("data-side", ids.length === 2 && ids.every((id) => spec.views[id].scene));
        ctls.replaceChildren();
        const groups = here.controls ?? Object.keys(P);
        for (const g of groups) {
          if (typeof g === "string") ctls.append(control(g));
          else {
            const set_ = el("fieldset", "x-group");
            set_.append(el("legend", null, g.label), ...g.items.map(control));
            ctls.append(set_);
          }
        }
        if (here.presets) {
          const set_ = el("div", "x-presets");
          for (const p of here.presets) {
            const b = el("button", "x-btn", p.label);
            b.type = "button";
            b.addEventListener("click", () => {
              // A preset changes the case, not the clock.
              const clock = Object.keys(P).filter((k) => P[k].seconds);
              const base = Object.fromEntries(Object.entries(defaults).filter(([k]) => !clock.includes(k)));
              set({ ...base, ...here.set, ...p.set });
            });
            set_.append(b);
          }
          ctls.prepend(set_);
        }
        ctls.hidden = !ctls.children.length;
        reads.replaceChildren();
        for (const id of here.readouts ?? []) {
          const r = spec.readouts[id];
          const d = el("div");
          const dt = el("dt", null, r.label), dd = el("dd");
          if (r.color) d.style.setProperty("--k", c[r.color]);
          d.classList.toggle("x-keyed", !!r.color);
          d.append(dt, dd);
          reads.append(d);
          let widest = 0;
          syncs.add((s, m) => {
            const t = r.value(s, m);
            if (t === dd.textContent) return;
            dd.textContent = t;
            // Only ever widens, so a changing value can't push its neighbours about.
            if (d.offsetWidth > widest) d.style.minWidth = `${(widest = d.offsetWidth)}px`;
          });
        }
        reads.hidden = !reads.children.length;
      };
      requestAnimationFrame((t) => ((last = t), tick(t)));

      return {
        fig, syncs, prose, goto, set, drive, peek, unpeek, play, stop, paint, wake, sleep,
        get step() { return step; }, get playing() { return playing; }, get dirty() { return dirty; }, get awake() { return awake; },
        get state() { return state(); }, get views() { return views; },
        scenes: () => ids.filter((id) => spec.views[id].scene).length,
        destroy: () => ((dead = true), seen.disconnect(), sleep()),
        model: (s) => derive({ ...state(), ...s }),
        /** The view's pixels, drawn now: WebGL clears its buffer after the frame. */
        shot: (id) => (paint(), made[id].canvas.toDataURL()),
      };
    };

    // ---- shells ------------------------------------------------------------
    const names = { lesson: "Read", slides: "Present", panel: "Explore" };
    const nav = () => {
      const n = el("nav", "x-nav");
      if (shells.length > 1)
        for (const k of shells) {
          const b = el("button", "x-btn", names[k]);
          b.type = "button";
          b.setAttribute("aria-pressed", k === shell);
          b.addEventListener("click", () => as(k));
          n.append(b);
        }
      return n;
    };
    const limits = () => {
      const d = el("details", "x-limits");
      const ul = el("ul");
      for (const t of spec.assumptions ?? []) ul.append(Object.assign(el("li"), { innerHTML: t }));
      d.append(el("summary", null, "What this model leaves out"), ul);
      return d;
    };
    let shell, step = 0, engines = [], undo = () => {};
    const now = () => engines[shell === "lesson" ? step : 0];
    const mark = (i) => {
      step = i;
      if (shell !== "panel") history.replaceState(null, "", `#${step + 1}`);
    };

    const shellOf = {
      lesson() {
        const head = el("header", "x-head");
        head.append(nav(), el("h1", null, spec.title));
        if (spec.lede) head.append(Object.assign(el("p", "x-lede"), { innerHTML: spec.lede }));
        const start = step;
        const arts = steps.map((s, i) => {
          const a = el("article", "x-step"), words = el("div", "x-words"), e = engine("lesson", { lazy: true });
          engines.push(e);
          e.goto(i, { instant: true });
          // The first figure stands beside the title too, so it's whole on the first screen.
          if (!i) words.append(head);
          words.append(el("h2", null, s.title), e.prose(s.text));
          a.append(words, e.fig);
          root.append(a);
          return a;
        });
        root.append(limits());
        // A phone allows about eight WebGL contexts, so the oldest 3D figures out of sight are let go.
        const recent = [];
        const wake = (e) => {
          e.wake();
          if (!e.scenes()) return;
          if (recent.includes(e)) recent.splice(recent.indexOf(e), 1);
          recent.push(e);
          while (recent.length > 1 && recent.reduce((n, x) => n + x.scenes(), 0) > 6) recent.shift().sleep();
        };
        const near = new IntersectionObserver((all) => {
          for (const x of all) if (x.isIntersecting) wake(engines[arts.indexOf(x.target.parentNode)]);
        }, { rootMargin: "60% 0px" });
        for (const e of engines) near.observe(e.fig);
        // Which step is being read, so the slides open on the same one.
        let raf = 0;
        const find = () => {
          raf = 0;
          const i = Math.max(0, arts.findLastIndex((a) => a.getBoundingClientRect().top <= innerHeight * 0.5));
          if (i !== step) mark(i);
        };
        const onScroll = () => (raf ||= requestAnimationFrame(find));
        addEventListener("scroll", onScroll, { passive: true });
        undo = () => {
          near.disconnect();
          cancelAnimationFrame(raf);
          removeEventListener("scroll", onScroll);
        };
        api.show = (i) => {
          mark(clamp(i, 0, arts.length - 1));
          wake(engines[step]);
          engines[step].goto(step, { instant: true });
          if (step || scrollY) scrollTo({ top: step ? arts[step].getBoundingClientRect().top + scrollY - 24 : 0, behavior: "instant" });
        };
        // After the page has its height.
        requestAnimationFrame(() => shell === "lesson" && engines[start]?.fig.isConnected && start && api.show(start));
        step = start;
      },
      slides() {
        const head = el("header", "x-head");
        head.setAttribute("aria-live", "polite");
        const h = el("h1"), line = el("div");
        head.append(h, line);
        const notes = el("aside", "x-notes");
        notes.hidden = true;
        const foot = el("footer", "x-foot");
        const prev = el("button", "x-btn", "Back"), next = el("button", "x-btn x-main", "Next"), place = el("span", "x-count");
        prev.type = next.type = "button";
        let mine = [];
        const e = engine("slides", { onStep(i) {
          mark(i);
          const s = steps[i];
          for (const f of mine) e.syncs.delete(f);
          const before = new Set(e.syncs);
          h.textContent = s.title;
          line.replaceChildren(e.prose(s.line ?? ""));
          notes.replaceChildren(e.prose(s.text));
          place.textContent = `${i + 1} / ${steps.length}`;
          prev.disabled = i === 0;
          next.disabled = i === steps.length - 1;
          mine = [...e.syncs].filter((f) => !before.has(f));
        } });
        engines.push(e);
        prev.addEventListener("click", () => e.goto(step - 1));
        next.addEventListener("click", () => e.goto(step + 1));
        foot.append(prev, place, next, nav());
        if (spec.assumptions) foot.append(limits());
        root.append(head, e.fig, notes, foot);
        // Clickers send PageUp and PageDown, so those always turn the slide.
        // Arrows belong to a slider while one has focus.
        const keys = (ev) => {
          if (ev.metaKey || ev.ctrlKey || ev.altKey) return;
          const busy = ev.target.matches?.("input, [role=slider]");
          const d = { PageDown: 1, PageUp: -1, ...(!busy && { ArrowRight: 1, ArrowLeft: -1 }) }[ev.key];
          if (d) {
            ev.preventDefault();
            e.goto(step + d);
          } else if (ev.key === "n") notes.hidden = !notes.hidden;
          else if (ev.key === "f") document.fullscreenElement ? document.exitFullscreen() : root.requestFullscreen?.();
        };
        addEventListener("keydown", keys);
        undo = () => removeEventListener("keydown", keys);
        api.show = e.goto;
        e.goto(step, { instant: true });
      },
      panel() {
        const head = el("header", "x-head");
        head.append(el("h1", null, spec.title), nav());
        const e = engine("panel");
        engines.push(e);
        root.append(head, e.fig, limits());
        api.show = () => e.goto(0, { instant: true });
        api.show();
      },
    };

    // The views alone, for scripts/film. Not offered to readers.
    shellOf.film = () => {
      const e = engine("film");
      engines.push(e);
      root.append(e.fig);
      api.show = e.goto;
      e.goto(step, { instant: true });
    };

    const as = (k) => {
      undo();
      undo = () => {};
      for (const e of engines) e.destroy();
      engines = [];
      shell = k === "film" || shells.includes(k) ? k : shells[0];
      root.replaceChildren();
      root.dataset.as = shell;
      const u = new URL(location.href);
      u.searchParams.set("as", shell);
      history.replaceState(null, "", u);
      scrollTo(0, 0);
      shellOf[shell]();
    };

    // In a lesson this drives the step being read.
    const api = { spec, shells, as, get shell() { return shell; }, get step() { return step; } };
    for (const k of ["state", "views", "playing", "dirty", "fig"]) Object.defineProperty(api, k, { get: () => now()[k] });
    for (const k of ["set", "drive", "peek", "unpeek", "play", "stop", "model", "paint", "shot"]) api[k] = (...a) => now()[k](...a);
    step = clamp((parseInt(location.hash.slice(1)) || 1) - 1, 0, Math.max(steps.length - 1, 0));
    as(new URL(location.href).searchParams.get("as") ?? shells[0]);
    window.__explain = api;
    return api;
  }

  window.Explain = Object.assign(explain, { axes, memo, clamp });
})();
