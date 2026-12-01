// The game was called Tamago-ji until 2026-12-01 (D115); it is Tamamoji now. What the browser saved
// under the old names (your creature, the lab settings, sound and dream-sound choices) is copied to
// the new names once, on the first start after the rename. The old entries are left as they were.
// Imported first by main.js, before anything reads the saved values.

const RENAMED = [
  ['tamagoji.creature.exp1', 'tamamoji.creature'],
  ['tamagoji.params.exp1', 'tamamoji.params'],
  ['tamagoji.sound', 'tamamoji.sound'],
  ['tamagoji.dreamSound', 'tamamoji.dreamSound'],
];

try {
  for (const [old, now] of RENAMED) {
    const v = localStorage.getItem(old);
    if (v !== null && localStorage.getItem(now) === null) localStorage.setItem(now, v);
  }
} catch {
  // no storage (private mode): nothing to carry over
}
