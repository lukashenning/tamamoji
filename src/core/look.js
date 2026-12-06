// The creature's look (D77, D149): it is made of up to 7 parts, each with the style and colour of one sign.
//
//  - Its look is kept as one sign per part (mind.appearance): its seed signs at birth; each time
//    complexity is measured, one sign new in or risen within its top 10 (picked at random) gives its
//    own part its style (D161). Every emoji has a fixed part (partOf), the same for every creature.
//  - Level 1–5 from complexity: level L shows the first L + 2 parts (level 1: eyes, hat, mouth;
//    then legs, arms, nose, object).
//  - Each sign maps to one style + colour per part (the same for every creature), spread over the whole
//    emoji list: neighbouring emojis (the same category) get different styles and colours (D149).
//  - Each style has up to 6 variants; variant 1 is the default. Fixed variants: eyes 2 = closed (asleep),
//    mouth 2 = ✓, mouth 3 = ✗, arms 2 = ? .
//  - A move = 7 digits 1–6, one variant per part. Every sign it says has its own move (random when it
//    first says it). Your answer to its sign changes that sign's move: ✓ keeps it, ✗ re-rolls it,
//    anything else changes one digit. A digit beyond the style's variants shows variant 1.
//  - The pose (what is shown now) = the move of its current sign, or a fixed pose after ✓ ✗ ❓ (yours
//    or its), 2111111 while asleep, all 1 after waking.

import { ALL } from './emojiIndex.js';
import { hashString, mulberry32 } from './rng.js';
import { YES, NO, ASK } from './tokens.js';
import { GBC1 } from './palettes.js';

export const PARTS = ['eyes', 'hat', 'mouth', 'legs', 'arms', 'nose', 'object'];
export const PART_EMOJI = ['👀', '🎩', '👄', '🦵', '🦾', '🐽', '🎸'];
export const VARIANTS = 6;

const pose = (part, variant) => PARTS.map((p) => (p === part ? variant : 1));
export const DEFAULT_POSE = pose(null, 1);
export const SLEEP_POSE = pose('eyes', 2);
/** Fixed poses for ✓ ✗ ❓, yours or its. */
export const SPECIAL_POSE = { [YES]: pose('mouth', 2), [NO]: pose('mouth', 3), [ASK]: pose('arms', 2) };

export const MAX_LEVEL = 5;

/** Level 1–5 for a complexity value. `at` = the complexity needed for levels 2…5. */
export function levelFor(complexity, at) {
  let level = 1;
  for (const x of at) if (complexity >= x) level++;
  return level;
}

/** How many parts a level shows. */
export const partsShown = (level) => Math.min(PARTS.length, Math.min(level, MAX_LEVEL) + 2);

// every sign's place in the emoji list (grouped by category, as on a keyboard)
const INDEX = new Map(ALL.map((tok, i) => [tok, i]));

// per part a fixed shuffle of its styles and of the colours (the same for every creature)
const SHUFFLES = new Map();
function shufflesFor(part, n) {
  const key = `${part}|${n}`;
  if (!SHUFFLES.has(key)) {
    const rng = mulberry32(hashString('look:' + key));
    const shuffle = (k) => {
      const a = [...Array(k).keys()];
      for (let i = k - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    };
    SHUFFLES.set(key, [shuffle(n), shuffle(GBC1.length)]);
  }
  return SHUFFLES.get(key);
}

// every emoji's own part (D161): the emoji list shuffled once and dealt round the 7 parts, so each part
// has the same number of emojis (±1), from every category; the same for every creature
const PART_OF = new Map();
{
  const rng = mulberry32(hashString('look:partOf'));
  const order = ALL.slice();
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  order.forEach((tok, i) => PART_OF.set(tok, i % PARTS.length));
}

/** The part a sign styles when it changes the look (index into PARTS; signs outside the list: by hash). */
export const partOf = (tok) => PART_OF.get(tok) ?? hashString('look:partOf:' + tok) % PARTS.length;

/**
 * A sign's style and colour for a part that has `styles` styles (D149). Going through the emoji list
 * in order, the styles and the colours each come round in turn (shuffled per part), so every category
 * has every style about equally often, and with 25 styles and 64 colours no two of 1600 neighbouring
 * signs look the same. Signs outside the list get a place from their hash.
 */
export function lookOf(tok, styles, part = PARTS[0]) {
  const i = INDEX.get(tok) ?? hashString('look:' + tok);
  const n = Math.max(1, styles);
  const [styleOrder, colorOrder] = shufflesFor(part, n);
  const colorIndex = colorOrder[i % GBC1.length];
  return { style: styleOrder[i % n], colorIndex, color: GBC1[colorIndex] };
}

/** A random move: 7 digits 1–6. */
export const randomMove = (rng) => PARTS.map(() => 1 + Math.floor(rng() * VARIANTS));

/** The same move with one digit changed to a different digit. */
export function mutateMove(move, rng) {
  const out = move.slice();
  const k = Math.floor(rng() * out.length);
  out[k] = 1 + ((out[k] - 1 + 1 + Math.floor(rng() * (VARIANTS - 1))) % VARIANTS);
  return out;
}

export const moveText = (move) => move.join('');

/**
 * Where the object can stand, as the centre of its (half-size) frame in the creature's frame
 * (0…1 across, 0…1 down). Whenever the creature says something, it moves to another one.
 */
export const OBJECT_SPOTS = [
  { name: 'right of it', at: [0.99, 0.5] },
  { name: 'left of it', at: [0.01, 0.5] },
  { name: 'right of its feet', at: [0.86, 0.84] },
  { name: 'left of its feet', at: [0.14, 0.84] },
  { name: 'right of its hat', at: [0.8, 0.14] },
  { name: 'left of its hat', at: [0.2, 0.14] },
  { name: 'on its feet', at: [0.5, 0.86] },
];

// ── colours for line art ──
// Thin monochrome lines in very light gbc1 colours (cream, off-white, pale blue …) would hardly show
// on the light background, so the parts are drawn in a darker shade of such colours: the colour scaled
// towards black (same hue and tone, like the colour in shadow) until its contrast with the background
// is at least INK_CONTRAST.
const BACKGROUND = '#f8f8f8';
const INK_CONTRAST = 2.5;

const rgbOf = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const luminance = ([r, g, b]) => {
  const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
};
const hexOf = (rgb) => '#' + rgb.map((c) => Math.round(c * 255).toString(16).padStart(2, '0')).join('');

/** The colour a part is drawn in: its gbc1 colour, darkened if it is too light for thin lines. */
export function inkColor(hex) {
  const maxL = (luminance(rgbOf(BACKGROUND)) + 0.05) / INK_CONTRAST - 0.05;
  const rgb = rgbOf(hex);
  if (luminance(rgb) <= maxL) return hex;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 20; i++) {
    const k = (lo + hi) / 2;
    if (luminance(rgb.map((c) => c * k)) <= maxL) lo = k;
    else hi = k;
  }
  return hexOf(rgb.map((c) => c * lo));
}
