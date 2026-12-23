# A physics engine

Rapier, a 2D rigid-body engine, for one kind of subject. Example: `examples/hopper`.

```
Does the answer depend on many solid things touching (grains, stacks, gears,
linkages, collisions of more than two)?
├── No  → no engine. A formula or your own small step loop is exact, instant at
│         any moment, and can be checked. Orbits, pendulums, throws, waves, gases.
└── Yes → Rapier, recorded
```

Never p5.js or a particle library: p5 draws no faster than the canvas the kit
already gives, and decorative particles follow no rule. If one view has more
moving marks than the 2D canvas can draw in 8 ms (measure it), draw them as one
`InstancedMesh` or `Points` in three.js.

## Recording

An engine only steps forward, but the kit needs any moment at once: to scrub, to
play backwards, to film. So a run is recorded and the views read the recording.

```html
<script type="importmap">
{ "imports": { "rapier": "https://cdn.jsdelivr.net/npm/@dimforge/rapier2d-deterministic-compat@0.21.0/dist/rapier.mjs" } }
</script>
```
```js
import * as R from "rapier";
import { recorder } from "./physics.mjs";   // the kit's; pack.mjs finds it
import { hopper } from "./model.mjs";
await R.init();
const pour = recorder((width, seed) => hopper(R, width, seed), { seconds: 7, hz: 240 });
model: (s) => ({ state: pour(s.width, s.seed).at(s.t) }),
```

`hopper` builds the world and returns `{ step, read, free }`: one tick, the state
as a fixed-length array of numbers, and `world.free()`. Pass `R` in, so the same
model runs in Node: `import { R } from "<skill>/scripts/rapier.mjs"`.

- **Always the `deterministic` build**, with a fixed `hz` and seeded starts. A
  table made on one machine then matches the run on another.
- **One body is 0.05 to 10 units wide.** The engine is tuned for metres. Scale the
  picture instead, and say in `assumptions` what that does to the clock.
- A removed body leaves the array the same length: park it at a far-off number.
- A new setting runs the whole recording up to the current moment. Keep that under
  about 150 ms: fewer bodies, a shorter run, or steps on the slider.

## Never trust it as it comes

The contacts are soft by default. In the hopper, loaded grains sank a fifth of the
way into each other, and it jammed half as often as it should. It looked fine.

1. Set `world.integrationParameters.contact_natural_frequency` (30 by default) to
   about 90 at 240 ticks a second.
2. In `test.mjs`, measure the deepest overlap. Fail above a tenth of a body.
3. Run the number the piece is about again at four times the ticks and twice the
   stiffness. If it moves by more than the piece's claim can bear, go finer.
4. Test one published result about the subject, and one fall: 4.9 m in a second.

## Many runs

A chart over every setting needs hundreds of runs, which is too slow in the page.
Make a table ahead with a script (`tries.build.mjs`, one worker per core), save it
beside the model, and test that the page's own runs give the same numbers.

The packed page is about 4.5 MB, because it carries the engine.
