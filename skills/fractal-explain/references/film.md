# A narrated film

Voiced by Caramel-2, a text-to-speech model that runs offline. It needs a Mac with
Apple Silicon and macOS 26 or newer, Xcode's command line tools, Node 22, Chrome,
ffmpeg and Caramel-2. On any other machine, say films aren't possible there and
offer the lesson and slides.

Look for Caramel-2 at `$CARAMEL`, then `~/caramel-2`. If it isn't there, ask the user
whether they have it somewhere, and if not, whether to install it: the model is a
2.4 GB download. Then follow the "do it by hand" steps in
https://github.com/naklecha/caramel-2, and set `CARAMEL` if it isn't in `~/caramel-2`.

Is the film meant to teach the idea to someone who doesn't know it?
├── Yes → **a story**: its own drawings, script first. Sections 1 to 3.
└── No, it shows the piece itself (a trailer, a walkthrough) → **a tour** of the
    piece's own views. Section 4.

A tour doesn't teach. The views were made to be played with at the reader's pace,
so a film of them shows everything at once and changes picture at every step.

## 1. Write the story, and have it read before animating

Write the lines, what is on screen during each one, and how long to stay quiet
after it. Give that to the user as a storyboard and wait for "I followed it".
A confusing line costs a minute to fix here and a new recording later.
`examples/attention/story/` is the worked example: `story.mjs` is the script, and
`build.mjs` turns it into the storyboard page and `film.json`.

- **Open with a puzzle the viewer can feel**, not with the topic's name.
- **Try the obvious answer and let it fail.** The real idea is then the fix for
  something, and the viewer half invents it.
- **Name a thing after it has been used**, never before. "That question is called
  the query" lands; "a query is a question" doesn't.
- **One example from start to finish**, then change one thing in it to prove the idea.
- **One picture that keeps changing.** The words, dots and arrows carry over from
  scene to scene, so the viewer never has to work out a new screen.
- **Nothing is on screen before the voice mentions it**, and it goes when it's done with.
- One idea a line, spoken at 180 to 190 words a minute, with 0.3 to 1 second of
  quiet after a line that asks or shows something. Slow the ideas down, never the
  voice: at 150 words a minute with long gaps it sounded drunk. Five minutes for four or five ideas.
- Numbers come from the piece's tested model, never typed in.

### The voice

Set these at the top of `film.json`. The defaults are flat.

- `"voice"`: `caramel-2-male` or `caramel-2-female`.
- `"tone"`: describe the delivery ("upbeat, confident and lively video host, fast
  and expressive"). Caramel's own names work too, but `normal` is flat, and
  `excited` asks for "an easy pace".
- `"pitch"`: the voice's middle pitch in Hz, about 134 for the male and 179 for the
  female. Lines are recorded one at a time, so without it the voice jumps between them.
- `"pace"`: 190. `"gap"`: seconds between lines, 0.2.

## 2. Draw it

In the story's folder, beside `film.json` (`{ voice, tone, pace, lines: [{ say,
after, scene }] }`: `after` is the quiet, `scene` marks a scene's first line), write
`scene.mjs`:

```js
import { track, mix } from "/stage.js";
export default function scene({ cue, g, end }) {
  const slide = track(0).to(cue(31, "slides"), 1, 2.4); // line 31, on that word, over 2.4 s
  return (t) => g.dot(mix(300, 900, slide(t)), 500, 15);
}
```

The stage is 1920 × 1080. `draw(t)` works everything out from `t`, so any frame can
be drawn in any order. `cue` stops with an error if the line doesn't say the words.
`cue.start(n)` and `cue.end(n)` give a line's edges. A track's moves go in time order.
The drawing calls are in `kit/stage.js`. A scene can import `.mjs` files from its
own folder and the one above it.

## 3. Record, look, film

```bash
<caramel>/.venv/bin/python <skill>/scripts/film/voice.py <story>      # in the background: about 15 s a line
node <skill>/scripts/film/stage.mjs <story> --at 12.5,40              # single frames, into <story>/film/
node <skill>/scripts/film/stage.mjs <story> preview.mp4 --preview     # 720p
node <skill>/scripts/film/stage.mjs <story> out.mp4                   # 4K, 60 fps
```

Look at a frame from the middle and the end of every line against its words. Then
do the checks at the end of section 4.

## 4. A tour of the piece's own views

It needs a finished piece that passes the checker. Write `film.json` in the
piece's folder:

```json
{
  "voice": "caramel-2-female",
  "tone": "normal",
  "pace": 165,
  "lines": [
    { "step": 1, "say": "Take the word bank." },
    { "say": "Swap river for cash, and it moves towards money.",
      "cues": [{ "at": "river for", "set": { "text": "cash", "mix": 0 } },
               { "at": "it moves", "set": { "mix": 1 }, "over": 2.4 }],
      "after": 0.8 }
  ]
}
```

- `step` starts a new step (1-based) with a fade; `set` beside it gives its first state.
- A cue fires on the first word of `at`, which must be words the line says.
  `over` is the seconds a slide takes; without it the change is at once, and a
  choice between options cross-fades. `"ease": "none"` moves evenly.
- `after` holds the picture once the line ends. `voice`, `tone` and `pace` can
  be set on a line too. The other voice is `caramel-2-male`.

Rules:

- **Write for the ear.** Don't read the slide's `line` aloud: it was written to
  be read. One idea a line, one or two short sentences, numbers as words.
- **Put the cue on the word that names the change.** The eye should see it as the
  ear hears it. A move that ends in the next line gets `after`.
- **Nothing sits still for more than about 8 seconds.** If a line has nothing to
  show, cut it, or move something it mentions.
- Say what was simplified if the picture would mislead without it.

### Record, preview, film

```bash
<caramel>/.venv/bin/python <skill>/scripts/film/voice.py <piece>      # run in the background: about 15 s a line
node <skill>/scripts/film/film.mjs <piece> preview.mp4 --preview      # 720p, seconds
node <skill>/scripts/film/film.mjs <piece> out.mp4                    # 4K, 60 fps
```

`voice.py` records several takes of each line, has the Mac's own speech
recognition write down what it hears, and keeps the take with the right words at
the right pace. Only new or changed lines are recorded. If one prints `WRONG`, or
its pace is over 210 words a minute, split or reword it.
`voice.py <piece> --check` listens again to everything recorded.

Then transcribe the finished film's whole track and read it against the script: a
stray sound between two lines only shows up there.

Tile the preview (`ffmpeg -i preview.mp4 -vf "fps=1/3,scale=600:-1,tile=6x7" -frames:v 1 sheet.png`)
and look at every frame against the words. Film in 4K only once it's right.

You can't hear it. Say so when you hand it over: the words were checked, and how
it sounds wasn't.
