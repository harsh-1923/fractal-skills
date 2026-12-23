---
name: fractal-explain
description: Explains a complex concept as an interactive illustration the reader can play with, in 2D or 3D (three.js), as a scrolling lesson, a stage-by-stage slide deck, or a one-screen control panel, and films it as a narrated video explainer. Use when someone wants to explain, teach, demonstrate or visualise how something works (an algorithm, a physical system, a formula, a machine, a process, an interaction), prepare a class or lecture, build a simulator, an explorable explanation, a video explainer with a voiceover, or a page "like Ladder of Abstraction" or Bret Victor. Triggers on - explain visually, interactive explanation, explorable, illustration, simulation, simulator, control panel, knobs, sliders, how does X work, teach, lecture, lesson, class slides, step by step breakdown, 3D model of, show what happens when.
---

# Fractal Explain

The reader changes something, sees what it does, and works out why. You write
one description of the subject: a model, its controls, its views and its steps.
The kit in `kit/` turns it into any of three forms.

The result is one HTML file that opens offline. Build with the kit even inside
a project that has its own demo components: only the kit gives all three forms
and can be checked. Use the project's components only when the piece is going
into one of its own articles, and then do steps 1 to 5 here. To show pieces on
a site, pack each with `--hosted` into one folder and put the page in an iframe.

## 1. Pick the form

```
Did they ask for a simulator, dashboard, control panel, or "all of it at once"?
├── Yes → panel. shells: ["panel"]. Skip step 4: no stages.
└── No
    Will someone present it (class, lecture, talk, slides)?
    ├── Yes → slides first. shells: ["slides", "lesson", "panel"]
    └── No  → lesson first. shells: ["lesson", "slides", "panel"]
```

A lesson gives each step its own figure, which scrolls with its words, so every
step has to make sense with only its own views and controls.

The other forms cost nothing, and a teacher needs all three: slides in the
room, the lesson for whoever missed it, the panel for questions.

Asked for a video, or a voiceover? Build the lesson first, then read
`references/film.md`: a film that teaches has its own drawings and a script the user
reads before anything moves.

Never stop to ask which form. Ask one question only if two readings of the
topic would need different models ("explain entropy": heat or information?).
Assume a reader who is new to the subject, and say so when you hand it over.

## 2. Write the model before any picture

Put the rule in `model.mjs` as pure functions from the controls to numbers. No
DOM, no `Math.random` (seed it), no clock (time is an argument).

Why: every view reads the same numbers, so none can drift from another, and any
moment can be jumped to. An animation drawn by hand shows what you believe
happens. A model shows what happens, and it answers settings you never tried.

Then write `test.mjs` with at least three checks against facts from outside your
code: a published value, a conservation law, a limit where the answer is known.
Run it with `node`. **Never draw a view until it passes.** A wrong picture that
moves smoothly is believed.

- **A fact used to set a constant is not a check.** If you tuned a number until
  water came out at 104.5°, water passes whatever the model does. Test on facts
  you didn't tune with.
- **Show a number only where the model has earned it.** Where it gets the shape
  right but the value wrong, draw the shape, print the measured value, and say so
  in `assumptions`.
- **Anything that moves is added up over time, never speed × time.** With
  `position = speed * t`, moving the speed control halfway through makes
  everything jump. Step from the last position, or keep speed out of the controls
  while time plays.

If the answer depends on many solid things touching (grains, stacks, gears,
collisions), read `references/physics.md`: a physics engine, recorded. For
everything else write the rule yourself: it is exact and instant at any moment.

If the subject has no numbers (a protocol, a state machine, a grammar), the
model is the list of steps: `(input, step) → state`. Step is the time control.

If the user gave source material, the model follows it. Look up any constant you
are not sure of, and never invent one. Write down everything you simplified. It
goes in `assumptions`, which the reader can open.

## 3. Sort what can change

List every quantity in the model and put each in one row:

| Kind | What it is | Example |
|---|---|---|
| Time | The order things happen in | seconds, steps, crank angle |
| Rule | A number inside the system | turning rate, tilt, spark timing |
| Situation | What the system is given | the road, the latitude, the load |

A quantity becomes a control only if moving it changes the point being made.
Compute the rest. Use three at most. More than three in one step means
the step is explaining two things. A phone fits two views with three controls,
or two views with two controls and one row of readouts, never all of it. A panel may have up to eight, in groups.

Then read `references/ladder.md` and choose, for each control, how it will be
shown across all its values.

## 4. Order the steps

Write this table before any code and show it in one message, then carry on
without waiting:

| Step | The one idea | What's drawn | What moves |
|---|---|---|---|

```
Is the subject something built out of parts (a machine, an effect, a protocol)?
├── Yes → build order. Start with the plainest version that works. Each step
│         adds one part, and the picture so far stays on screen.
└── No, it's a behaviour (a law, an algorithm, a trade-off)
    → ladder order:
      1. one case, playing                     (concrete)
      2. the same case, all of time at once    (one step up)
      3. every value of the main control       (two steps up)
      4. every value of two controls           (three steps up)
      Stop at the first one that makes the point.
```

- **Start with something the reader has already seen.** One person at a desk
  before a waiting-time curve. An abstract picture means nothing until the reader
  has watched one case of what it summarises.
- **Every step up keeps the step below beside it, linked.** Pointing at a spot on
  the curve sets the concrete case. The pattern is on the curve, but the reason
  for it is only visible in the case.
- **Break the simple version first, if you can.** "If the Earth stood upright,
  there would be no seasons" makes the tilt matter before it is introduced.
- 3 to 7 steps. If two steps have the same view and the same controls, merge them.

## 5. Choose 2D or 3D for each view

```
Does the thing exist in space, and would a flat drawing hide the part that
explains it (what's behind, what leans, what fits inside)?
├── No → 2D canvas
└── Yes
    Is one cross-section enough to show the cause?
    ├── Yes → 2D canvas of that section
    └── No  → 3D. Read references/3d.md first.
```

Three quantities are not a reason for 3D. Two on the axes and one as colour, as
a flat map, can be read exactly. A 3D surface hides its own back and nobody can
read a value off it. Give every 3D view that has a number to
read a 2D plot beside it: the scene shows what happens, the plot shows how much.

## 6. Build

Read `references/kit.md`. Make a folder with `index.html` (from `kit/start.html`)
and `model.mjs`. For a working example, read the closest one:

- `examples/queue`: 2D, ladder order, up to a two-control map
- `examples/seasons`: 3D and 2D, for a class
- `examples/engine`: a control panel in one go
- `examples/hopper`: many solid things touching, with a physics engine
- `examples/attention`: a subject with no picture of its own, and the film made from it

### Pictures

- **One colour means one thing** in every view, control and sentence. Name
  colours after what they mean (`wait`, `tilt`) in `colors`, never after the hue.
- **The first frame already shows the idea.** Set the clock to a moment when
  something is happening. An empty stage looks broken.
- Type real characters in every string a reader sees: ’ not ', “ ” not ", … not
  three dots. The kit prints strings as they are.
- **Fix the axes** to the control's whole range. If an axis rescales as a slider
  moves, the curve looks still while its meaning changes.
- **Label the thing, not a legend.** Legends make the reader look away.
- No frames, cards or tinted boxes around views. Space separates them.
- Fill the box. Size marks from `w` and `h`, never from fixed pixels.
- Give a view with rows of text a one-line version for when it's short. The
  checker can't see text drawn on a canvas, so rows that overlap on a phone pass.

### Controls

- Anything that happens over time plays on its own at first. Give time
  `seconds`, and name it in the step's `play`.
- If a value is a place on a picture, make the picture pointable with `point`,
  and keep its slider too, because a keyboard can't point.
- Slow the clock until one cycle can be followed: 8 to 20 seconds.
- For a panel, add 3 or 4 `presets` named after what they show ("Spark too
  late"). A newcomer doesn't know which settings are interesting, and a named case
  shows them.

### Words

- Plain cause and effect, one idea per sentence. "If the free time is halved,
  every burst takes twice as long to clear."
- Never tell the reader to drag, hover or try. If a control isn't obvious, fix
  the control.
- A slide's `line` is one sentence that states the finding, never the topic.
  "The last few percent cost more than all the rest", not "Utilisation vs wait".
- The lesson's `text` says why, in one to three short paragraphs. Presenters see
  it as notes.
- Link claims to the picture: `[[the North Pole in June|day=91,lat=90]]`. Set
  each one and look. A claim the picture doesn't show gets cut.

## 7. Check it

```bash
node <skill>/scripts/pack.mjs <folder>            # → <folder>/<folder>.html
node <skill>/scripts/check.mjs <folder>/<folder>.html
```

For a site, check this offline page first, then pack again with `--hosted`:
that one only runs from a web server.

`check.mjs` needs Node 22 and Chrome (set `CHROME` if it isn't found). The first
3D pack downloads three.js, and later ones use the cached copy. If the checker
can't run, say so in the handover. Never report a piece as checked without it.

The checker opens every step at desktop and phone size, moves every control and
reports dead controls, empty views, clipped labels and overflow. Fix everything
it prints. Then **open the screenshots and look at every one**, because it can't
tell whether a picture makes sense. Look at the phone ones too. For each, ask:

- With the words covered, is it clear what is being shown?
- What would a newcomer misread? (Something hidden behind something, a colour
  used twice, a mark with no name.)
- Does moving the main control from end to end tell the step's story?

Hand over the packed HTML, the step table, what you checked the model against,
and what it leaves out. For slides, add the keys: arrows or a clicker to move,
`n` for notes, `f` for full screen. If they need PowerPoint or a PDF, use the
checker's desktop slide screenshots as the pages and link the live file.
