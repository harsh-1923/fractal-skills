# Showing a quantity across all its values

Three moves, from Bret Victor's "Up and Down the Ladder of Abstraction". Do them
in this order for each control.

1. **Control it.** The reader sets it and sees one case.
2. **Step up.** Draw every value at once, so the pattern shows. The control's job
   moves into the picture.
3. **Step down.** Pointing at the picture picks one value, and the concrete view
   next to it shows that case.

Never do 2 without 3. A pattern the reader can't look inside has to be taken on
trust.

## Choosing the step up

```
What are you spreading out?
├── Time
│   ├── Something moves through space → its path, with the thing itself on it
│   ├── A number changes             → a line over time, with a dot at now
│   └── It repeats                   → one cycle, or a loop of one number against
│                                      another (pressure against volume)
├── One control
│   ├── The result is one number → a curve: the control across, the number up
│   └── The result is a shape    → all the shapes faintly on top of each other,
│                                  the current one drawn strongly
├── A situation, where each case has its own setting (each road is different)
│   ├── Can they be lined up on something shared? → straighten them onto it, overlay
│   └── No → small multiples, 6 to 16, in order
└── Two controls → a map: one across, one up, the number as one colour getting
                   darker. Never a rainbow: its bands look like edges in the data.
```

**The one number.** A curve or map needs a single number that sums up a case: time
to finish, average wait, torque. Pick what the person in the situation would care
about. If two candidates tell different stories, the difference is a step.

## Linking the views

- All views read one state. Moving anything updates everything in the same frame.
- Pointing previews, and pressing keeps. The slider marks the kept value while a
  preview is up, so letting go never loses the reader's place.
- Highlight the current case in every step up: a dot on the curve, a ring on the
  map, a strong line among faint ones.
- Look for spots that differ from their neighbours. They are the best cases to
  name in the prose, because the explanation is never on the curve itself.
