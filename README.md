# Fractal

Skills for coding agents. Each one covers one job, works on its own, and starts
with `fractal-`.

```bash
npx skills add harsh-1923/fractal-skills                          # choose from the list
npx skills add harsh-1923/fractal-skills --skill fractal-explain  # just one
```

| Skill | What it does |
|---|---|
| [`fractal-explain`](skills/fractal-explain) | Explains a complex idea with an interactive page: a lesson, slides or a control panel, in 2D or 3D. It can also film it as a narrated video. |

## fractal-explain

![A lesson about waiting in line, with a slider and two linked pictures](media/fractal-explain.png)

Ask your agent for things like:

- "Explain how attention works in a language model."
- "Make slides that show my class why there are seasons."
- "Build a control panel for a four-stroke engine."

You get one HTML file that opens offline. The agent writes the rule behind the
subject first and tests it against known facts, then draws from it, so the
pictures show what happens, not what someone believes happens. Working examples
are in [`examples/`](skills/fractal-explain/examples).

**You need** Node 22 and Chrome. A page that uses 3D or physics downloads its
library once, the first time it's built.

**Narrated films are optional**, and need a Mac with Apple Silicon, macOS 26,
ffmpeg, Xcode's command line tools and
[Caramel-2](https://github.com/naklecha/caramel-2), a free voice model that runs
offline (a 2.4 GB download).

## Adding a skill

Put it in `skills/fractal-<job>/SKILL.md`, with `name` the same as its folder, and
add it to the table above. A skill can be installed without the others, so it
never uses a file from outside its own folder.

## Licence

[MIT](LICENSE)
