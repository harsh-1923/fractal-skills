# The kit

`Explain({...})` in `index.html`. `start.html` has the skeleton. The kit's files
don't need copying: `pack.mjs` finds them.

```js
Explain({
  title, lede,                              // lede: one or two sentences
  shells: ["lesson", "slides", "panel"],    // the first is the default; ?as= picks another
  three: { THREE, OrbitControls },          // only if a view has `scene`
  colors: { wait: "oklch(0.52 0.2 350)" },  // named by meaning
  params: {
    t:    { value: 0, min: 0, max: 60, step: 0.1, label: "Time", seconds: 20 },  // seconds: it can play
    load: { value: 0.8, min: 0.3, max: 0.95, step: 0.01, label: "How busy", format: pct, color: "load" },
    mode: { value: "a", label: "Rule", options: [["a", "First come"], ["b", "Shortest first"]] },
  },
  model: (s) => ({ ... }),                  // from the params, for every view
  views: { ... },
  readouts: { wait: { label: "Average wait", value: (s, m) => "4 min", color: "wait" } },
  steps: [ ... ],
  panel: { views, controls, readouts, presets, set, play },
  assumptions: ["One desk, and nobody gives up."],
});
```

Keep option names to one or two short words. On a phone all the pills share one
row, and the checker fails names that wrap.

`cyclic: true` on a playing param wraps without a pause (a crank, a year).

## Views

```js
curve: {
  label: "Average wait against load",       // read by screen readers
  describe: (s, m) => "4 minutes at 80%",   // the current value, for the same
  draw({ ctx, w, h, s, m, c, fs }) {},      // 2D; or scene(), see 3d.md
  point(d) { return { load: 0.8 } },        // d: x, y, w, h, fs, s, m. Return params, or null for a miss
}
```

- `s` is the state, `m` the model's result, `c` the colours (`c.ink`, `c.mute`,
  `c.line`, `c.bg`, yours, and `c.alpha(name, 0.2)`), `fs` the type size. The font
  is already set.
- A view is drawn at any size from 320 × 120 up. Lay it out from `w` and `h`.
- `s.on.<layer>` runs from 0 to 1 as a layer comes in. Multiply opacity or length by
  it. A step lists its layers in `layers`. This is how one picture is built up part
  by part.
- A layer can also drive a zoom: scale by `1 + s.on.wide` and the picture opens
  out as the step begins.
- `model` runs whenever a param changes, so on every frame while time plays. Wrap
  anything heavy in `Explain.memo(fn)`, keyed on the arguments it really needs.

Plots, with the same mapping for drawing and pointing:

```js
const A = Explain.axes({ x: [0, 60], y: [0, 16], xTicks: [0, 30, 60], yTicks: [0, 8, 16],
  fx: (v) => `${v}s`, xLabel: "minutes", yLabel: "people waiting", pad: { l: 30 } });
draw(d) { const a = A(d); a.line([[x, y], ...], { color, width, alpha, dash }); a.dot(x, y, { color }); }
point: (d) => ({ t: A.at(d).x })
```

More marks, so labels and maps are never written by hand:

```js
a.tag("96 m", x, y, { color, gap })                 // text beside a point, kept inside the plot
a.guide({ x: 45, color, text: "best 45°", low })    // dashed line at x or y. low: its text at the foot
const g = Explain.memo(() => A.grid(60, 40, (x, y) => value0to1))();
a.heat(g, { color: "far" })                         // a map of two controls. from, to: the values drawn clear and solid
```

`a.x(v)` and `a.y(v)` give pixels. `a.l`, `a.r`, `a.t`, `a.b`, `a.iw`, `a.ih` are the plot's box.

## Steps

```js
{
  title: "Every level of busy",
  line: "One sentence, for the slide.",
  text: `<p>For the lesson, and the presenter's notes.</p>`,
  views: ["curve", "trace"],   // the first is the main one. 1 or 2, at most 3
  controls: ["load", "t"],     // everything a view here can be pointed at must be listed
  readouts: ["wait"],
  layers: ["road", "car"],
  set: { t: 30 },              // carried into later steps
  play: "t",
  camera: { globe: { position: [0, 6, 0] } },
}
```

In `text` and `line`:

- `{load}`: the live number, draggable
- `{load|busy}`: the word in that thing's colour (a param's or a colour's name)
- `[[with no tilt|tilt=0]]`: previews that case on hover, keeps it on press

In a lesson every step has a figure of its own beside its words, or under them on
a phone, and it scrolls away with them. Nothing is pinned. Each keeps its own
state, so a change in one step leaves the others alone, and a step opens on every
`set` up to its own. Slides and the panel have one figure.

## Panel

`views`: the first is large, up to three more stack beside it. `controls` takes
param names or `{ label: "Fuel", items: ["throttle", "mix"] }`. `presets` are
`{ label, set }`, applied over the defaults without touching the clock.

## Already handled, so never rebuild it

Play and pause, Reset, hover preview and drag, touch, arrow keys, clickers, deep
links (`#3`), reduced motion, sharp canvases, resizing, one WebGL context per view.
To restyle, override the `--x-*` tokens on `:root` in `index.html`.
