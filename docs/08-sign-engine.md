# 08 · The sign engine (branch `experiment`, engine 1.0)

A new engine built from the user's sketch (2026-11-24). It **replaces** the simple core of
`docs/07`; controls, keyboard, sleep/energy, melodies and visuals stay. Not compatible with
creatures from `main` (separate browser storage).

## Signs

- **Real signs**: every ordinary emoji. Only they form patterns.
- **Special signs**: ✅ (✓), ❌ (✗) and ❓ (☐, "wait / your turn"; ❓ and ☐ are the same sign).
  They are never part of a pattern: context skips over them, nothing is linked *to* them.

## Learning: associations on 4 levels

When **you** use a real sign `s`, the creature strengthens its links from what came before, on four
levels (both speakers' real signs count as context; special signs are skipped):

| level | link |
|---|---|
| 1 | `x → s` |
| 2 | `a x → s` |
| 3 | `b a x → s` |
| 4 | `c b a x → s` |

**Special signs cut chains** (D68): levels 2–4 only change if no special sign (✓ ✗ ☐, yours or its)
came anywhere between the signs of that chain; level 1 always changes. When you enter the final D,
`Z A B C D` strengthens `ZABC→D`, `ABC→D`, `BC→D` and `C→D`, but `Z A ✗ B C D` only `BC→D` and
`C→D`. This holds for your signs, ✓ / ✗ (yours and its) and dreams. Its expectation still reads
across special signs. A take-back removes the rejected sign together with the ✗ after it, so the
retried sign joins the chain before it.

Each repeat adds **+1** to that link. Its own signs are learned only through ✓ / ✗ (and a little
in dreams).

**Slow fading** (D67, D92): while it's awake, every link drifts **0.005 towards 0 per turn of yours**
(any input of yours counts as a turn). A +3 or −3 link is back at 0 after about 600 turns (several
sessions), a +1 link after 200. Not while it sleeps. Slider "fading". (Until D92 it was 0.03, which
let it keep only about the last session's teaching.)

## Expecting the next sign: votes

For the current context, each level votes for the signs that followed that context:

- **vote = level weight × strength(link)**, strength = log₂(1 + w) (negative links vote against:
  −log₂(1 + |w|)). Repeats keep adding, with diminishing returns (1 → 1, 3 → 2, 7 → 3, 15 → 4).
- **Level weights grow ×1.5 per level**: 1, 1.5, 2.25, 3.4 (slider; D69, was ×2). A sign learned
  after a whole 4-sign chain B U E A (so on all four levels) against one only linked to A, same
  strength 1: about 10 : 1 in its expectation (was ~100 : 1). The longer the matching context, the
  more it says, but not overwhelmingly.
- The votes per sign are added up. Signs with a positive total are its **expectations**; their
  chances come from a softmax (temperature "chaos", default 3): clearly more votes → much likelier,
  never certain.

## What it answers (its turn)

1. **Tired?** Falls asleep at no energy; can nod off below 25%.
2. **React with its own ✓ / ✗** (only right after your real sign):
   - ✓ 35% if your sign had been at least 40% expected (slider),
   - ✗ 25% if it expected something else at ≥ 60% and your sign was below 10%,
   - otherwise 2% (✓ if your sign was among its expectations, else ✗).
   Its ✓ / ✗ strengthens (+3) or weakens (−3) the link of your sign to what came before it, like yours.
3. **☐ (wait)**: 5% base, rising to 25% when its top two expectations are within 5 points.
4. **Surprise**: a random emoji from this hour's keyboard set (16 emojis; unused ones first). Chance:
   - always at least **10%**,
   - **+ repetition** (D149): for a pattern of length k (1–4) repeating at the end of the real signs
     (☐ ✓ ✗ ignored), m = how many signs at the end repeat the sign k places earlier. Once the pattern
     has repeated in full (m ≥ k), each sign of the repeating run beyond its first two is a step
     (steps = m + k − 2), and each step adds `repeatSurprise` (50% at level 1) of what is left:
     1 − 0.5^steps. Totals at level 1 (with the 10% base): `a a` 10%, `a b a` 10%, `a a a` 60%,
     `a a a a` 85%, `a b a b` 85%, `a b a b a` and longer 90% (the cap). With its level the 50% rises
     in equal steps to 75% at level 5 (`levelRepeatSurprise` 1.5): `a a a` 66 / 73 / 79 / 85% at
     levels 2–5, `a b a b` 90% from level 2.
     Dreams keep the earlier rule (pressure = max over k of m / k², × 0.3, capped at 70%), so dreams
     and complexity are as before.
   - **+ waiting**: from your 4th ☐ in a row, +5% per further ☐ (max +40%), so it gets playful,
   - at most 90% in total (D149; was 70%).
5. **Otherwise its expectation**, but in **10%** of cases **cross-associated** (D92, slider): it
   pretends the sign it picked had just been said and says what it would expect to follow that
   instead (the user's idea; in simulation roughly neutral for complexity, a little more variety); with no expectation at all (e.g. after a sign it has never seen
   followed): mostly one of its **familiar signs**, its seats (its top signs; for a newborn its 6
   random seed emojis), by use, so it finds its way back into its patterns; sometimes a surprise.

When you press ☐ again and again, it simply chains predictions, like dreaming, while awake.

## ✓ and ✗

- Your ✓ / ✗ acts on the **last real sign** (skipping special signs) and its links on all 4
  levels: ✓ **+3**, ✗ **−3** (links can go negative).
- Right after **its** ✓ / ✗: your ✗ **inverts** that effect (+3 becomes −3), your ✓ applies it
  **once more**.
- **"Not that, this"**: `A ✗ B ✓` takes **A back**: A stays in the history but becomes invisible
  as context (like ☐) and no longer counts as its output. So B's ✓ strengthens B's links to the
  signs *before* A. `A ✗ B ✗ C ✓` takes back A and B. A keeps its ✗ weakening. Anything else in
  between (your real sign or ☐, its ☐ or reaction) ends this.

## Sleep

- **Left alone** it falls asleep after 30 s × its energy (D121): at 100% after 30 s, at 50% after 15 s
  (never sooner than 10 s). Even at full energy it drifts off after at most 30 s without activity.
- **Mid-conversation** it can nod off below 40% energy, the more tired the likelier: per turn of its
  50% × ((40% − energy) / 40%)²: at 30% 3%, at 20% 13%, at 10% 28%; at 0% it falls asleep.
- **Waking by itself**: once rested (100%), 1–4 s later (while the app is open).
- When it **wakes up by itself**, it greets you with a **surprise** sign (from this hour's set).
  Woken by you, it waits for your sign.
- **While it sleeps** the keyboard slides away (the stage grows into its place) and slides back when it
  wakes. Any tap or swipe on the stage wakes it, always as your ❓ (D76). Woken with little energy, it
  soon nods off again by itself (the nod-off chance and idle time depend on energy).
- **Sleep clouds**: ☁️ float slowly across the stage from right to left (born outside on the right,
  gone outside on the left; ~10 px/s, bigger ones a bit faster), mostly in the lower part (denser
  towards the bottom, never up at the logo), some behind the creature and some (fainter) in front of
  it. Sizes 40–260 px: mostly small and medium, now and then a big one. How many: 4 at full energy up
  to 24 when it's empty, smoothly in between. They come in at a steady pace, each placed where there
  is the most room, so they spread out instead of clumping. They float all the time but are only
  visible while it sleeps: falling asleep they fade in slowly (4 s), already spread out; waking they
  fade out (D99). The keyboard slides away and back in 1.6 s.
- **Night sky** (D102): while it sleeps the whole game view turns into a night sky (deep blue,
  lighter towards the bottom, not black), fading in and out over 2.5 s.

## Dreams

It answers itself with the same rules (votes, repetition surprise), without ✓ ✗ ☐ and without
cross-association. On waking, the dreamed signs it got to are learned at **+0.1** each (sleep
consolidates). Dreams don't count as its outputs.

**Dream jumps (D92):** a dream surprise is not a keyboard emoji but a random sign it already knows a
follower for (each equally likely), so the dream wanders through all of its memory instead of
circling its strongest chains. Together with the slower fading this makes complexity grow with a
growing, consistent language (docs/simulations/2026-11-26-complexity-fixes.md).

**Proximity (D70).** Dreams also link each sign to its neighbours the other way round, at **+0.04**
(`proximityWeight`, slider). In the dream C A B D E S G D, the D after B gets, besides the usual
B → D and A B → D: after E comes D (one after), after S E comes D (two after, read backwards) and
after B E comes D (around it). Never a sign to itself. So repeated A → B also teaches a little B → A.
Check: `jsc -m tests/proximity.js` (40 creatures × 1500 steps per weight). At 0.04 its top choice
after a learned chain is unchanged (98%), the next sign after the chain is expected 94% (was 98%),
and after a single chain sign the previous one is now expected 18% (was 0%), as its top choice 6%.
At 0.1 the sequence learning starts to suffer (next after one sign 68%, was 96%).

The dream emojis rising above it come out at the 1× dream pace (one per 3 real seconds, rising in
9 s), also when time runs faster; then each shows the dream sign of that moment.
Each one also plays its melody as a very quiet glockenspiel in a roomy space (a short, soft reverb:
~1.6 s tail, high tones damped; the notes ring ~0.5 s, so they don't blur into each other), slowed down so it lasts exactly until the
next dream emoji appears (3 s instead of 0.5 s). The dream channel is open only while it sleeps: waking
up cuts it off at once (when you wake it: the moment your finger touches the stage), ringing notes and
reverb included. A small speaker button at the top right (below the logo), always shown (D153), turns
all of the game's sound off and on; tapping it plays a short two-note blip (up when it turns on, down
when it turns off); the choice is remembered on the device. Leaving the game (tab, browser or app
closed or in the background) turns the sound off (D154); when it is opened again it stays off, and
"Ton einschalten" (copy `sound.hint`) shows left of the button: it fades after 10 s, goes when the
sound is turned on, and a tap on it turns the sound on too.

## Your side: the corner row and gestures

**The sign row above its head** (D101; replaces the speech bubble and the small row bottom left): the
real signs of the current exchange, yours and its, the newest right above its head, older ones to its
left. A new sign slides in from the right and pushes the others left. Its signs are fully visible,
yours at half strength. The row clears with your ✓ or ✗ (your ❓ and its own ✓ ✗ ❓ don't clear it);
while you answer with ✗ (also several times) it keeps what came before the sign your first ✗ rejected,
plus its newest try (the "not that, this" context). The very latest sign, if it is a ✓ ✗ ❓ (yours or
its), shows at the end until the next sign. At most 5; it starts fresh after sleep.

✓ ✗ ❓ are not on the keyboard (both halves are 16 emojis); you give them only with gestures.
On the stage: **tap the creature = ✓** (its hat, eyes, face, middle and legs: the middle 40% across, 4–66% down its
frame; its eyes 15–85% across, 20–46% down; its legs 20–80% across, 60–98% down; arms and object
don't count), **tap anywhere else = ❓**, **swipe sideways anywhere on the stage = ✗**.
On phones the app stays put (no dragging, rubber-banding or pull-to-refresh).
Your ✓ ✗ ❓ (also from the keyboard) play their melodies an octave below its voice, in one steady,
soft, hollow sound of your own (`PLAYER_VOICE`).

**Layout.** On phones and tablets (touch, no mouse) and in windows narrower than 700 px, only the game
is shown, filling the whole screen; the keys grow with the screen (8 across, keyboard at most ~45% of
the height, 34–84 px). On desktop the game is alone too until **Shift+Escape** brings the lab panel
up (and takes it away again; D162, before: Escape, with the panel shown at first).

**Logo.** "TAMAGOJI" across the top of the game view; tapping it asks whether to start over with a new
creature (the lab panel's reset button does it right away).

## Complexity (D75)

Measured on its dreams (what it produces on its own). After a dream in which it learned at least
**700** signs (about 35 min of sleep; shorter dreams don't change it), the last 700 of them are measured
(`src/core/complexity.js`):

- **known (K)**: different signs that appear at least 3 times *and* at least once come right where they
  usually come (after a sign they usually follow). Surprise signs that happen to recur don't count.
- **order (O, 0–100%)**: how often the next sign could have been guessed from what usually follows the
  previous one elsewhere in those 700 signs (each step judged without itself, so a sign seen once can
  never look ordered).
- **complexity = K × O**: roughly "the number of signs it uses in an orderly way".

Checks: a 4-sign loop → 4 (4 × 100%); random babbling from 60 signs → 0.1; 40 signs in 8 chains with
10% surprises → 20 (36 × 56%). Simulated play (12-sign player language): 3–10 (≈ 11 known × 70%).
Shown in the panel (association memory) with the earlier values; stored per measurement, rebuilt from
the history like everything else. Not used for anything else yet.

## Top 7 → parts → look and voice

- Its signs are ranked by how often it used them in its **last 500 outputs** (awake real signs,
  minus taken-back ones; ties → the more recently used).
- **Its look** (D149) is kept as one sign per part (eyes, hat, mouth, legs, arms, nose, object), its seed
  signs at birth. It changes only when complexity is measured, by one part at most (D161): one sign
  new in or risen within its top 10 since the last measurement, picked at random, restyles its own
  part (every emoji has a fixed part). Its level decides how many parts are shown. Each sign has its own **move** (which variant each part shows when it says that sign).
  Details: **docs/09-creature-art.md**.
- Its top 7 (recomputed at birth and after each sleep) are its familiar signs and give its **voice**:
  a blend of their synth settings, weighted by their usage (unchanged by D149).

## Not in this engine

Complexity score, ❓-streak rules, special retry rule, loop avoidance,
pattern strength rankings (all `main`, docs/07). Growth measurement comes later.

## Mic mode (D108)

Tap the logo → menu: **Mic** · **New creature** (asks first). **Mic** turns the keyboard area into a
small live picture of the microphone (a soft line for loudness, dots for the notes it hears) with a
**Mic** switch at its top left; switching it off brings the keyboard back. Leaving the app ends mic
mode.

- **Listening** (`src/core/hearing.js`): every ~10 ms the last ~21 ms of sound get a pitch (YIN), snapped
  to the nearest of the melodies' pitches. When sound rises after a quiet moment, the next 5 steps
  (100 ms each) are read: each step's note is the median pitch of its later part (after a note's start
  has settled), or a pause; an unsteady step drops the melody. If the 5 steps are exactly some sign's
  melody (also your ✓ ✗ ❓ an octave lower), that sign is entered **exactly like keyboard input** (no
  mark in the history), but silently (your ✓ ✗ ❓ melody isn't played back).
- **Guessing (D109):** if no melody fits exactly, it guesses the closest one, allowing up to 2 misheard
  steps, as long as they were only slightly off (together at most 2 semitones; an unclear step counts
  1, a pause heard as a note or the other way round counts as far off) and at least 3 notes fit
  exactly. Among equally close melodies the one with the smallest pitch differences wins.
- **Unique melodies:** no two signs share a melody and any two differ in at least 2 of the 5 steps
  (except the fixed ✅ / ❌, whose last notes are an octave apart), so one misheard note gives nothing
  rather than a wrong sign (`src/core/melody.js`). This changed every emoji's melody.
- It **doesn't hear itself**: while this device plays a melody (and ~0.45 s after), the microphone is
  ignored. Heard signs are ignored while it sleeps. A sign heard while it is about to answer (or
  playing) is kept for up to 4 s and taken as soon as it is ready (D116).
- A melody that was heard (3+ notes) but couldn't be read shows a small grey **?** in the mic panel.
- **Calling out:** in mic mode, after 2–10 s with nothing said, it says ❓ (D163; before 5–10 s). Its melodies are much louder in
  mic mode (D165: the same limiter driven ×5 instead of ×1.3, so everything below the peaks comes up;
  D164's raised ceiling hardly helped). iPhones play all sound quieter while the microphone is on., so creatures nearby hear it
  and answer; two devices in mic mode keep a dialogue going by themselves.
- Switching mic mode on **wakes it** if it sleeps. In mic mode the sign row above its head shows only
  the newest sign (D111).
- **Sleep in mic mode** works as with the keyboard (D110): its own ❓ calls don't count as company, so
  left without heard or typed signs it falls asleep after the usual idle time; when tired it may nod
  off instead of calling out (the same chance as when it answers).
- The bell-like shimmer of voices is now only in the strike of a note (~12 ms), so pitches are clear.
- **Sensitivity and loudness (D113):** the listener has no fixed minimum loudness any more; it follows
  the room's background level (sound without a clear pitch, averaged over ~0.2 s) and counts sound
  clearly above it, however quiet. In the test, melodies arriving 30 dB quieter are recognised ~100%,
  40 dB quieter ~90% (except quickly fading struck voices). All melodies play about 30% louder than originally (D119; twice as loud was too much),
  through a limiter that catches the peaks (no distortion); the dream sounds are unchanged.
- Offline check: `jsc -m tests/hearing.js` (melodies synthesised in 10 voices, in a simulated room with
  echo and noise): 92–100% recognised (with guessing), at most 4% wrong signs; noise alone gives no
  signs, random tone sequences (other music, whistling) about one sign every 8 s.
- The microphone needs a secure page: it works on the live site (https) and on `localhost`, not on the
  local network address (http://192.168.…). On iPhone, Safari is asked to keep playing through the
  loudspeaker while the microphone is on (`navigator.audioSession`).

## Behaviour by level (D112)

With rising level a few awake traits are turned up in equal steps from level 1 (as before) to level 5:

| trait | level 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| surprise when repetitive (×) | 1 | 1.25 | 1.5 | 1.75 | 2 |
| cross-association | 10% | 12.5% | 15% | 17.5% | 20% |
| its ☐ (×) | 1 | 1.125 | 1.25 | 1.375 | 1.5 |

(`levelRepeatSurprise`, `levelCross`, `levelWait`.) Dreams, and so complexity, are not affected. The
level panel buttons apply too. The keyboard's recents half starts empty with each new hourly set.

## Tutorial (D126)

Whenever a new creature is made (the first time the game is opened, and after "New creature"), an
egg teaches the game in eight steps before the creature exists (`src/ui/tutorial.js`). Nothing that
happens in it goes into a creature's history: the creature is made only when the egg hatches. The
step, the egg's colour and its drawings are saved (`tamamoji.tutorial`), so closing the app picks up
at the same step. Each step accepts only its own input (tap on the egg = ✓, tap beside it = ❓, swipe
= ✗, a key) and shows hints for it: a green tap on the egg, a blue tap beside it, a red swipe below it.

1. "Da ist es, dein Tamamoji! …" — tap the egg. No keyboard.
2. "Tamamoji sind Wesen, … Tippe neben das Ei …" — tap beside it.
3. "Hm? Dein Tamamoji will noch etwas im Ei bleiben? …" — it says 🥚; swipe.
4. "Es langweilt sich. …" — it says 🍳; the keyboard comes in with 16 × 🐣; tap one.
5. "Mit jedem Emoji lernt das Tamamoji dazu. …" — your 🐣, its ⏲️; only a key goes on (gestures do
   nothing here, D147).
6. "Dein Tamamoji lernt auch, wenn du es … lobst …" — it answers your second emoji with one of 🥚 ⏲️ 🐣 🍳
   (random, kept after a reload; D154); no keyboard; all three hints at once, each
   disappears when done; the egg answers each of your signs with one of 🥚 ⏲️ 🐣 🍳 and turns into another
   of its drawings each time (D155); all three go on.
7. "Wenn es müde ist, schläft das Tamamoji einfach ein. …" — it sleeps (night sky, a few clouds,
   dreams of 🥚 ⏲️ 🐣 🍳 with dream sounds); tap the egg to wake it.
8. "Nanu? Es schlüpft!" — the egg cracks (one cracking drawing, wobbling); it takes no input and
   hatches by itself 5 s after the text (D147): the creature is made, the hour's keyboard comes in, the
   game begins.

Your ✓ ✗ ❓ sound and show above the egg as in the game (waking it counts as your ❓), and its 🥚 🍳 ⏲️
have their melodies. Mic mode isn't available during the tutorial.

How it looks (D127): entering it, the screen first turns blank (the creature, its signs and the keyboard
go, night turns to day); only then does the first step show. Each step's text is below the egg,
left-aligned, across the screen's width (22 px margin each side), outside the layout (if it would reach under the keyboard, the egg, its signs and the
text are lifted just enough, visually only). The text comes once the screen has settled: after the
night has come in (sleep step) or the keyboard has slid in. The hint circles come 1 s after the text (D147; was 5 s), in gbc1
colours (green #5f703a, blue #456889, red #b9676d), slow and gentle; the red swipe covers 200 px (D129).
While it hatches it shows one cracking egg, picked at random. Hatching makes the
creature at once: the text goes and the creature takes the egg's place right away. Two corrections to the user's texts: "müde" (lower case) and "zur Verfügung".

## Copy and sounds (D128)

All texts the game shows are in `assets/copy.md`: one `## key` per text with a `### de` and a `### en`
block (lines starting with `>` are notes; `**…**` is bold); `language: de` at the top picks the language, and a text
missing in it falls back to its other version. The game reads it when it starts (`src/ui/copy.js`;
`data-copy` / `data-copy-aria` in `index.html`, the tutorial's texts `tutorial.1`…`8`); the loading
screen reads its "loading" text from it too. German is filled in everywhere (the former English UI
texts were translated; they are kept as the English versions), English for the tutorial is still to
come. The lab panel (desktop testing) stays English.

The creature's melodies play at 70% (`CREATURE_VOLUME`), yours as before. When the egg first appears in
a new tutorial it greets you with five notes up a major scale (C D E F G, 0.75 s), without a sign; a
new tutorial also turns the sound on.

Falling asleep ends mic mode (D132). The game's text uses the font Unkempt (Google Fonts, regular and bold; D136;
before: Combo, then Cherry Cream Soda), loaded without holding up the first paint (the system font until
it is there); the lab panel keeps the system font. Sizes: tutorial 25 px (line height 1.15; "Siehe da, dein neues
Tamamoji!" fits one line on a 375 px wide screen) with automatic hyphenation, loading 20 px, menu and
dialog 16–19 px; bold words use Unkempt's bold.
If a tutorial text doesn't fit above the keyboard, the egg is lifted (never past the logo), then on
small screens made smaller (down to 170 px), then the text (down to 16 px) — D133.

## Menu and farewell letter (D140)

Tapping the logo slides a sheet up from below (`src/ui/menu.js`), with left-aligned items and icons:
**Mic-Modus** (microphone; not shown in the tutorial), **Freunde einladen** (share icon; opens the
phone's share sheet with the game's link, e.g. for WhatsApp; phones only allow it on https, so not on
the local network address; elsewhere the link is copied) and **Neues Tamamoji** (one of the egg
drawings as icon, in red). The sheet is off-white like the day background, the items have no box. A
tap beside it or Escape closes it (D153: no ✗ any more, so the sheet is shorter). At the right end of
"Freunde einladen" is a QR code of the game's link, as tall as the item (`src/ui/qr.js`, a small QR
maker; D153). It is 3/4 as tall as the item, centred (D154). Fewer squares (D154): the smallest size
that holds the link at error correction L (7%; raised to M when that fits the same size), and
"HTTPS://HOST/" written in capitals in the QR alphanumeric mode (scheme and host ignore case), the
path as it is: the game's link takes 25 × 25 squares instead of 29 × 29. (Micro QR codes can't hold
a link this long.) "Neues Tamamoji" asks in the same sheet, its height changing smoothly:
"Möchtest du dein Tamamoji freilassen und ein neues besorgen?" — "Ja sicher" / "Nein, doch nicht".

"Ja sicher" sets the creature free (it is deleted at once) and it leaves a **farewell letter**
(`src/ui/letter.js`): a sheet of paper with a shadow, the creature in a random pose on top and a dream
of it below, 8 signs at level 1 up to 24 at level 5 (D154) (`letterLength`). The paper is as tall as its
contents (the creature's box is trimmed to what is drawn), with two emoji lines between creature and
signs. First the screen turns to a night sky (2.5 s, as when it falls asleep), then the paper floats up
from the lower edge to the middle (2.4 s), and only then does the text appear below it (light):
"Dein Tamamoji hat dir einen Abschiedsbrief geschrieben. Adieu!" A tap starts the tutorial for the
next one.
In the tutorial (no creature yet), "Ja sicher" simply starts it again.

In mic mode a hint next to the sound wave ("Nähere dich einem anderen Tamamoji im Mic-Modus und mach den
Ton laut.") fades away after 10 s. The tutorial's keyboard is a real random set of the hour (16
emojis drawn when it first appears, kept on reload); the key you feed it shows again before its answer.

D141: in the tutorial the keyboard slides in over the stage's bottom (the stage keeps its height), and
the egg, its signs and the text glide to where the text fits in the keyboard's own timing (the egg may
shrink towards its bottom), computed when the step begins, so nothing jumps; the tutorial texts have no
written line breaks. Behind the game (beside the notch, under the browser's bars) it is black; the game
stays inside the safe area.

D142: a step change in the tutorial runs in order: the old text fades out, then the new text is placed
(invisible) and the keyboard, the night and the egg move together, then the text appears once all has
settled (no jump before "Es hat geantwortet …"). The mic graph's line is thicker (3 px).

D143: in tutorial step 1 a note above the egg, centred, with a speaker icon and a step smaller than the
text: "Schalte den Ton ein!" (copy `tutorial.sound`). Black edges on iPhones: current iOS colours its
bars by sampling what is at the screen's edges (it kept the loading screen's night sky), so thin black
strips sit at the very top and bottom edge above everything; the home-screen app gets the black status
bar setting (`apple-mobile-web-app-status-bar-style`, takes effect when it is added anew) and its
keyboard panel reaches the bottom edge (keys clear of the home indicator); in Safari the strip under
its toolbar stays black.

D144: the edge strips were not enough while taps passed through them: Safari colours its bars after the
element it finds at the screen's edge by hit-testing, so the strips now catch taps and are 4 px tall
(only covering spare margin). The "Schalte den Ton ein!" note vanishes at once with the first tap.
A tap on the note itself turns the game's sound on, with its blip, and the note goes (D154).

D145: how iOS 26 Safari colours its bars (third-party write-ups, not Apple docs: hawkshift.com/research/
ios-26-safari-status-bar, domfly.com/blog/ios-safari-toolbar-color, gist fozzedout/5e779253…): it ignores
theme-color in a tab; it takes the first fixed, full-width element about 4 px from the top (3 px from the
bottom) edge that is taller than about 10 px, else the body's background; it reads that early and again
only on scrolling or when the theme-color tag changes. So: the black edge strips are 12 px tall and hang
mostly off the screen (about 6 px show), the phone layout (which shows them) is set in <head> before the
first paint, and after loading the theme-color tag is changed briefly so Safari reads the colour again.

D146: the edge strips and the theme-color re-read are gone again. Instead the loading screen is pure
black (was a night sky): Safari samples its bar colour while the loading screen is up and keeps it, as
the game never scrolls, so the bars stay black without anything at the edges.

D147: sound like a video's: on iPhones, web sound counts as "ambient" by default, so the mute switch
silences it; the game sets the page's audio session to "playback" (`navigator.audioSession`, Safari 17+)
before it makes its audio context, so its sound plays with the switch on mute (mic mode already did this
with "play-and-record", and now goes back to "playback" when it ends). Side effect: like a video, its
sound pauses music playing from other apps. Tutorial: hints 1 s after the text; step 5 takes only a key
(no gestures), step 8 hatches by itself 5 s after its text. New copy (assets/copy.md): step 3 "Wische
einmal quer über den Bildschirm", step 5 without "Es hat geantwortet.", step 6 with "Das Tamamoji prägt
sich die Abfolge von Emojis ein.", step 7 "Dein Tamamoji ist eingeschlafen. …"; "Mic-Modus" for
"Mic-Mode".

D148: hints while it sleeps. While the creature sleeps (not in the tutorial), a hint shows below it in
the tutorial's font and size (light on the night sky; a long one gets smaller, down to 16 px, so it
ends above the screen's bottom). The first comes once the night has faded in (2.6 s); every 10 s
another one, picked at random (none comes back before 10 others have been shown, remembered on the device; D153), with a 1 s fade out and in. A touch that
wakes it fades it out. The hints are in `assets/hints.md`: one line per hint starting with `- `, under
`## de` / `## en` (the language set in copy.md; `**bold**` works), read by `src/ui/hints.js` (was sleephints.js).
Spelling fixed in a few of the user's hints (commas, "neugeborenes", "Gesagte", "für am
wahrscheinlichsten", "beieinander", „…“ quotes). Tutorial step 6 now starts with "Das Tamamoji prägt
sich die Abfolge von Emojis ein."

D149: the look is kept as one sign per part and changes only when complexity is measured (each sign new
in its top 10 restyles a random shown part); a stronger reaction to repetition (`a b a b` 85% surprise
at level 1, rising with the level; dreams keep the old rule); styles and colours spread evenly over the
emoji list (neighbours always differ). See Surprise above, "Top 7 → parts" and docs/09.

D150: sound without delay. While the page is open, the audio plays a constant tone too quiet and too low
to hear (25 Hz at −70 dB), so the phone's audio never goes idle and melodies sound at once. The audio
starts as soon as the page opens if the browser allows it (most only after the first touch: no web page
can make sound before that). While the page is hidden (other app or tab, phone locked) the audio is
suspended, so nothing sounds; closing the tab or app ends it. Back on screen it resumes at once if the
browser lets it, and the next touch makes it fresh anyway. Melodies asked for while the audio can't play
are dropped instead of being saved up and sounding all at once later. Side effect (with D147's
"playback"): music from other apps stays paused while the app is open.

D153: the menu has no ✗ (shorter sheet) and a QR code of the game's link next to "Freunde einladen";
the speaker button is always shown and mutes all sound, with a blip when tapped; sleep hints don't
repeat within 10; new tutorial copy for all 8 steps (the user's texts; bold on the instructions).

D155: home-screen icon. The user's egg drawing (`art/icon/egg.png`) on a white tile, placed as in
their reference (the 636 px drawing in an 824 px tile: the egg fills ~71% of the height), built by
`swift scripts/build_icons.swift` into `assets/icons/` (180 px apple-touch-icon for iPhone and iPad,
192 and 512 px in manifest.json for Android, also as maskable: the egg stays inside the round safe
zone). In tutorial step 6 the egg changes to another drawing with each answer.

D156: languages. Every text has an English version (copy.md and hints.md, translated from the German).
The game's language: the one picked in the menu (remembered on the device), else the device's own
(navigator.languages, first one the copy file has), else `fallback: en` in copy.md. The menu has
"Sprache" / "Language" below "Freunde einladen", with the language's flag (copy `language.flag`: 🇩🇪,
🇬🇧) as its icon; each tap goes on to the next language in the file's order, and everything changes at
once (page texts, the tutorial's text, the next sleep hint, labels). Text over the background
(tutorial, hints, sound notes, the letter's line) has a subtle drop shadow, darker at night.

D157: awake hints and the step-6 labels. While a level-1 creature is awake (not in the tutorial, not
under the letter), a hint from `assets/awake-hints.md` shows below it, in the same way as the sleep
hints (every 10 s, none back within 10, kept on the device under `tamamoji.awakeHintsShown`; a long
one shrinks to 16 px so it ends above the keyboard's top). They stop once it shows level 2; while it
sleeps the sleep hints take over. Both come from `src/ui/hints.js` (given a file, a key and the line to
end above). "etwas Unpassendes", "etwas Schönes oder Lustiges" capitalised in the user's texts. In
tutorial step 6 each dot has a label above it, the size of "Schalte den Ton ein!": "Loben" (green, on
the egg), "Zuhören" (blue, beside it), "Schimpfen" (red, the swipe; the label stays still), moved
sideways if it would leave the screen (copy `tutorial.praise`, `tutorial.listen`, `tutorial.scold`).

D158: the awake hints wait for a pause. The first one shows after 7 s without a touch or key press
(anywhere on the page) while the level-1 creature is awake; the next touch or key fades it out, and
after another 7 s without one a new hint comes. While the player stays idle they change every 10 s as
before (`restart()` in `src/ui/hints.js`). The step-6 labels take their dot's colour (green, blue, red),
and the swipe's label moves and fades with its dot.

D159: fix. When the hints file arrived after the hints had been switched on (the first time on
startup, after a reload or on waking), a hint showed at once; now a hint only shows when its turn has
come (if the file is still loading then, as soon as it is there). The awake hints' 7 s start only when
the creature can be seen: once the loading screen goes and while the page is in view (a hidden page
turns them off, and coming back starts the 7 s again).

D160: tutorial step 6. A gesture already done in this step is not taken again: no sign of yours, no
answer from the egg. Once only the swipe is left (also after a reload), 5 s without it fade the step's
text over to "Wische von links nach rechts über den Bildschirm." (copy `tutorial.6.swipe`); if the
egg glides for the shorter text, the swipe's dot follows it.

D161: which part changes. Every emoji has its own part, the same for every creature (`partOf` in
`src/core/look.js`: the emoji list shuffled once and dealt round eyes, hat, mouth, legs, arms, nose,
object, so each has ~233 emojis from every category). At each complexity measurement the candidates are
the signs in its top 10 that are new since the last measurement or have a better rank than then, and
that don't style their own part already; one of them, picked at random (from its seed), gives its own
part its style and colour, even a part not shown yet at its level (it shows once that part appears). So
the look changes by at most one part per measurement. Existing creatures keep their look until then.

D162: lab panel. Hidden by default everywhere; on desktop **Shift+Escape** shows and hides it (plain
Escape only closes the menu). A new row **top 10**: a field with its top 10 (filled with its current
one at first; "its top 10 now" fills it again), where you type up to 10 emojis, most used first; "re-
calculate look" changes the look as at a complexity measurement, with that top 10 instead of its own
(D161: one sign new in or risen within it, picked at random, restyles its own part) and says which
signs were new or risen (each with its own part's emoji) and which part changed. The panel also shows
the top 10 of the last look change. For trying things out only: nothing is saved, and a reload
rebuilds the look from the history.

D163: mic calls and offline. In mic mode it calls out ❓ after **2–10 s** of quiet (random each time;
before 5–10 s). Offline (`sw.js`, in the home-screen app and in a browser tab alike, on the https site):
every file is still fetched fresh first, and a copy of every file is kept. The copy is used when the
server can't be reached, answers with an error, or hasn't answered within **5 s**; after that the
connection counts as gone for 30 s (or until a file comes in again), so the other files come straight
from the copy instead of each waiting 5 s. Once the game runs, it sends the service worker the list of
its files (all it loaded plus those it only loads later: eggs, hints, icons), and any not kept yet are
fetched, so even after a single visit the whole game is kept (about 3.7 MB). The creature itself is in
the browser storage anyway. With a flaky connection the game may run a mix of old and new files for a
moment after an update. The local dev server (http) runs without the service worker.
