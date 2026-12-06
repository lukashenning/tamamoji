# 09 · Creature art: parts, levels, moves, and the art workflow

The creature has no body: it is made of up to 7 **parts** that stack on one frame (D77).
Code: `src/core/look.js` (rules), `src/ui/creature.js` (drawing), `scripts/build_parts.py` (art).

## Parts and levels

| # | part | shown from level |
|---|---|---|
| 1 | 👀 eyes | 1 |
| 2 | 🎩 hat | 1 |
| 3 | 👄 mouth | 1 |
| 4 | 🦵 legs | 2 |
| 5 | 🦾 arms | 3 |
| 6 | 🐽 nose | 4 |
| 7 | 🎸 object | 5 (stands somewhere around it, outside its layout; see Motion) |

There are **5 levels** (D81).

- **Its look is kept as one sign per part** (D149, `mind.appearance`): each part shows that sign's
  style and colour. At birth these are its 7 seed signs. The look changes **only when complexity is
  measured** (after a dream of 700+ signs), and by **one part at most** (D161). Every emoji has its
  own part, the same for every creature (`partOf`: the emoji list shuffled once and dealt round the 7
  parts, ~233 each). The candidates are the signs that have entered its **top 10** since the last
  measurement or **risen** in it (its seed signs count as the first top 10) and don't style their own
  part already; one of them, picked at random, gives its own part its style and colour. If ☀️'s part
  is the hat, ☀️ new in its top 10 can only ever restyle the hat. A part not shown yet at its level
  takes the sign anyway and shows it once it appears. The random pick comes from its seed, so
  replaying the history gives the same look. (D149, before: every new sign restyled a random shown part.)
- "Top" = most used in its last 500 awake outputs (D114). Before D149 the top 7 drove the parts by rank
  after every sleep.
- **Level** comes from complexity (docs/08), checked at each measurement; it grows or shrinks towards
  the level its complexity calls for by **at most one level per sleep** (D97):
  level 2 from complexity 6, level 3 from 10, level 4 from 15, level 5 from 19
  (`levelAt`; in simulation a consistent teacher reaches level 5 after about 2 days, D92). The lab panel can set a
  level directly (`level: auto 1 2 3 4 5`).

## Motion

- **Breathing**: all body parts swell together, one breath every 3.6 s (scale ±1.2%, rising
  0.6 px when breathing in), and each part also wobbles a tiny bit on its own (±0.6% scale, under a
  pixel of movement), with its own irregular rhythm.
- The **object** moves just as subtly. But when the creature says something (a sign or ✓ ✗ ❓), with
  a 33% chance (`objectMoveChance`) it glides (0.8 s) to another spot around the creature, never the same one twice in a row: right or
  left of it, right or left of its feet, right or left of its hat, or on its feet
  (`OBJECT_SPOTS` in `src/core/look.js`). The spot is picked with the creature's seed, so it is
  rebuilt from the history like everything else.
- The object **hides what is behind it** (D123): the area its lines enclose (its fill) is cut out of the
  body parts, so the background (day, night sky, clouds) shows there, like a sticker. The fills are
  computed from the sheets by `python3 scripts/object_fills.py` (small gaps in the pen line are
  closed; drawings whose lines enclose nothing, like a star or a sketchy dog, have no fill) and saved
  as `art/parts/object/<NN>/<variant>-fill.svg`; `build_parts.py` adds them to `parts.json`.
- Asleep, all motion runs at a bit over half speed. Movements are given for a 252 px wide creature and
  scale with it. With the system setting "reduce motion", nothing moves.
- Code: `animate()` in `src/ui/creature.js`, called every frame.

## Style and colour

Every emoji has one fixed **style + colour** per part, the same for every creature (D149): the 1,633
emojis are taken in their keyboard order (grouped by category); emoji number *i* gets style
*i* mod *S* (*S* = how many styles that part has, now 25) and colour *i* mod 64 of the 64 **gbc1**
colours, both through a fixed shuffle per part (so a sign's eyes and hat get different styles). So
neighbouring emojis, which are in the same category, always differ: every category has every style
about equally often (each of the 22 subgroups with at least 25 emojis has all 25), and 25 × 64 = 1,600
combinations give each emoji its own style + colour per part, except 33 that share one with another
emoji. (Before D149 the emojis were in a hash-shuffled order with style *i* mod *S* and colour
⌊*i* / *S*⌋: spread at random, so some styles were rare in some categories, e.g. no activity emoji
had eyes style 4.)

## Variants, moves, poses

Each style has up to **6 variants**. Variant 1 is the default. Fixed meanings:

| part | variant | meaning |
|---|---|---|
| eyes | 2 | closed (always while it sleeps) |
| mouth | 2 | ✓ (whenever you or it give ✓) |
| mouth | 3 | ✗ (whenever you or it give ✗) |
| arms | 2 | ? (whenever you or it give ❓) |

A **move** = 7 digits 1–6, one variant per part (eyes, hat, mouth, legs, arms, nose, object). Every
sign it says has its own move, random the first time it says it. A digit beyond the variants of that
part's style shows variant 1; digits of parts not shown at its level have no effect. Fixed variants can
also come up in moves.

Your answer to its sign changes that sign's move (for the next time): **✓** keeps it, **✗** re-rolls
it, **anything else** changes one digit to another.

The **pose** (what is shown now):

| moment | pose |
|---|---|
| it says a sign | that sign's move, until its next sign (your real sign doesn't change it) |
| you or it give ✓ | 1121111 |
| you or it give ✗ | 1131111 |
| you or it give ❓ | 1111211 |
| asleep | 2111111 |
| woken up, newborn | 1111111 |

(The user's example "✓ → 1211111" put the mouth in position 2; with the part order above the mouth
is position 3, so ✓ is 1121111.)

## Drawing sheets (the user's format)

- A sheet holds **rows of 6 red boxes**: each row is **one style** of a part, the boxes are its
  **variants 1–6**, left to right. One sheet = one part (e.g. 5 eye styles), unless said otherwise.
- **Red** only marks the boxes, plus the labels around them (part name at the left of a row, variant
  number and a reminder above a box). Red is never part of the creature. It may also be used inside a
  box as an alignment guide (e.g. the default figure); it is ignored.
- **Dark blue** inside a box is the drawing. Its place inside the box is its place on the creature:
  all parts share the box as their frame and are stacked, back to front: legs, arms, eyes, nose,
  mouth, hat. The **object** is drawn the same way (filling its box is fine); in the game it is shown
  at half size to the creature's right (its frame starts at 74% of the creature's frame width), so it
  fits on a phone. The creature is shown 252 px wide.
- An **empty box** (no dark blue) = that variant doesn't exist → the game shows variant 1 instead.
  If variant 1 is empty, the row is skipped.
- Fixed variants (see above): eyes 2 closed, mouth 2 ✓, mouth 3 ✗, arms 2 ?.
- In the game every drawing becomes **one colour**: the sign's gbc1 colour. Colours too light for thin
  lines on the light background (30 of the 64) are drawn darker: scaled towards black until their
  contrast with the background is at least 2.5 : 1 (same hue, like the colour in shadow; cream → tan).
- **Forgiving boxes**: a box whose outline has a gap, or that misses its top or bottom line, is still
  found when the other boxes of its row are there (its missing edges are taken from them; the script
  prints a note). Pen strokes only ~1 px wide are kept (outline threshold 0.15), and where the blue pen
  runs over a red template line (purple) it still counts as drawing (D122).
- **Detail**: the outlines are traced from the sheet, so a sharper sheet gives more exact curves (on a
  ~2000 px wide sheet a box is ~210–220 px). Sheets saved straight into the project folder (e.g.
  `art/incoming/`) at full resolution keep more detail than images pasted into the chat.

## Workflow (what happens when you send a sheet)

1. Claude saves the sheet and reads the row labels (which part each row is).
2. `python3 scripts/extract_parts.py <sheet> <part> --preview <preview.png>` (or `--rows eyes,hat,…`
   for mixed sheets):
   - finds the red boxes (hand-drawn lines are fine: each side is taken where its line mostly runs,
     overshoots and slight slants don't matter), groups them into rows, left to right;
   - takes the dark blue inside each box (grid lines, paper, red and grey writing are dropped),
     scales it to the **frame** (320 units on the longer side, the shape of the boxes; fixed by the
     first sheet in `art/parts/frame.json`, later sheets are scaled to the same frame). A box side is a
     long red line across the whole box, so labels next to boxes are never mistaken for sides; all
     boxes on a sheet are assumed to be the same size;
   - **traces the drawing into vector outlines** (`scripts/vectorize.py`): a light blur so outlines
     follow the strokes rather than the scan's pixel steps, marching-squares contours, simplified and
     joined by smooth curves; where a red guide line crosses the drawing, the ink is bridged across;
   - writes one SVG per variant to `art/parts/<part>/<NN>/<variant>.svg` (viewBox = the frame, one
     filled path; can be opened and edited in any vector program),
     continuing the style numbers, and keeps the sheet in `art/sheets/` (e.g. `eyes-2.webp`);
   - writes a preview of everything it extracted, which Claude checks (and can show you).
3. `python3 scripts/build_parts.py` collects the SVGs into what the game loads:
   `assets/parts/parts.json` (frame, and per part its styles with the path data of each variant).
   The game fills the paths in the sign's colour, sharp at any size and screen density.
4. Check in the game (lab panel, Shift+Escape on desktop: level buttons; the parts table shows style,
   colour, variant; the "top 10" row re-calculates the look with a top 10 you type in, D162), then
   commit the sheet, the extracted images and the built files together.

Only the Python standard library and macOS's `sips` (for other image formats) are used.
Nothing is drawn until the art has loaded; if `parts.json` can't be fetched, the game tries again
(after 1, 2, 4, 8, 8, … s) and the loading screen stays until it has it (the old placeholder shapes
are gone).

## High-resolution sheets (D130)

The part sheets also exist as sharp PDFs (one page per sheet, in the order of `art/sheets/<part>-<n>`),
kept as `art/sheets/<part>.pdf`. `python3 scripts/rextract_hires.py <part> <sheets.pdf> --render <bin>`
(`<bin>`: `swiftc -O scripts/render_pdf.swift -o <bin>`, a small macOS page renderer) renders each page
at 2600 px to find the boxes and at 5200 px to read the ink, so every drawing is traced from 4× as
many pixels (the tracer's simplifying scales along: `trace(…, px=2)`). Every row is checked against
the drawings it replaces (their outlines must overlap) before anything is written; objects get their
fills again too. It takes ~4 min per part, so the parts are best run at the same time (one process
each). On the nose PDF's page 3 the last row is cut off at the page's edge, so nose style 15 keeps
its earlier drawings.

## Elemental signs ✓ ✗ ? (D117)

✅ ❌ ❓ are not shown as emojis but as the user's hand-drawn marks, wherever they appear (the sign row
above its head, yours and its, and the mic panel). Each has 7 drawings (? has 6: the 7th, the spiral one, was left out via `SKIP` in the script; its dots are moved 12 units further down, `DOT_DROP`); every time one appears, one of
them is picked at random. Colours (gbc1, the darkest of each for contrast): ✓ green `#5f703a`, ✗ red `#a3434b` (a deeper shade of gbc1's `#b9676d`, which was too faint), ? blue `#456889`. They are drawn ~1.5× the size of an emoji (the emojis keep their size), with a thick line.

- Sheet: 3 rows of red boxes (checkmark, x, wait), one drawing per box, as many boxes as you like.
- `python3 scripts/extract_signs.py <sheet> --preview <preview.svg>` finds the boxes and traces the
  drawings the same way as the parts, then writes `art/signs/<yes|no|ask>/<n>.svg` and
  `assets/signs/signs.json` (it replaces the earlier drawings). All drawings share one square viewBox
  around the boxes' centre, so their sizes and positions stay as drawn. The sheet is kept as
  `art/sheets/signs-<n>`.
- Game: `src/ui/signs.js` (`fillSign`); the traced line is thickened a little (`THICKEN`) so it holds up
  at emoji size. Until the drawings have loaded, the emoji is shown.

## Logo (D118)

The logo at the top is the user's hand-drawn "Tamamoji". `python3 scripts/extract_logo.py <image>`
traces the whole image's dark blue ink the same way as the parts (no boxes: the image is the drawing),
crops it to the ink and writes `assets/logo.svg` (1000 units wide); the drawing is kept as
`art/sheets/logo-<n>`. The game uses it as a stencil (CSS mask) so it can be coloured: gbc1's darkest
grey `#525152`, fading (2.5 s, with the night sky) to its very light grey `#e7ebdf` while it sleeps.
The web font of the old type logo is no longer loaded.

## Loading screen (D124, black since D146)

While the app loads it shows a pure black screen with the logo smaller in the middle (light), a small
spinner and "Loading..." below it. It is black because iOS 26 Safari takes its bars' colour from what it
sees early on, and keeps it (the game never scrolls): so its bars stay black. Everything the loading
screen needs is written into `index.html` itself, so the black screen, spinner and text are there with
the very first paint. Then, in this order:

1. the logo (`assets/logo.svg`) is loaded and appears in the middle as soon as it is there;
2. only then the game's stylesheet, and once that is in, the game (`src/main.js`);
3. the game lets the loading screen stay on screen while it replays the history and loads the art
   (`parts.json`); when that is done (and at least 0.7 s after start) the loading screen's logo glides
   from the middle to the game's logo and takes its colour, while the black screen fades away (to
   the day, or the night sky if it sleeps).

The browser's bar colour (theme-color) is not touched while loading: it only follows sleep (night
blue) and waking (light), by replacing the tag (iPhones don't always notice a changed one).

## Tutorial eggs (D126)

The tutorial (`src/ui/tutorial.js`) shows an egg instead of a creature: the user's drawings on one sheet
(a PDF: 2 rows of eggs, 12 in all, and a row of 6 cracking eggs). `python3 scripts/extract_eggs.py
<sheet.pdf>` renders the page (Quick Look, 2600 px, so a box is ~220 px like the part sheets), finds the
boxes and traces the drawings on the creature's frame, like the parts; it writes `art/eggs/egg/NN.svg`,
`art/eggs/crack/NN.svg` and `assets/eggs.json`, and keeps the sheet as `art/sheets/eggs-<n>.pdf`.
Each tutorial gets one random gbc1 colour (darkened like the parts if too light) and a random order
of the 12 eggs (one per step); while it hatches, it shows one cracking egg, picked at random.
(Two boxes one above the other whose lines touch, e.g. through a bold number between them, are now
split into both boxes by `find_boxes`.)

