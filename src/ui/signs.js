// The elemental signs ✅ ❌ ❓ are shown as the user's hand-drawn marks (D117): 7 drawings each, traced
// from a drawing sheet by scripts/extract_signs.py into assets/signs/signs.json. Every time one appears
// it gets one of its drawings at random. ✓ green, ✗ red, ? blue (gbc1 colours). Other signs stay emojis.
// Until the drawings have loaded (or if they can't), the emoji is shown.

import { YES, NO, ASK } from '../core/tokens.js';
import { inkColor } from '../core/look.js';

// the darkest green and blue of gbc1, for contrast on the light background; gbc1's darkest red
// (#b9676d) was too faint, so the red is a deeper shade of it
const COLOR = { [YES]: inkColor('#5f703a'), [NO]: '#a3434b', [ASK]: inkColor('#456889') };
const THICKEN = 16; // units (of ~300 across) added to the traced pen line, so it holds up at emoji size

let art = null;
fetch('assets/signs/signs.json', { cache: 'no-cache' })
  .then((r) => r.json())
  .then((j) => (art = j))
  .catch(() => {});

/** Show `tok` in `node`: a random hand-drawn variant for ✅ ❌ ❓, else the emoji itself. */
export function fillSign(node, tok) {
  const variants = art?.signs[tok];
  if (!variants?.length) {
    node.textContent = tok;
    return node;
  }
  const d = variants[Math.floor(Math.random() * variants.length)];
  const c = COLOR[tok];
  node.innerHTML = `<svg class="drawn-sign" viewBox="${art.viewBox.join(' ')}" aria-label="${tok}"><path d="${d}" fill="${c}" fill-rule="evenodd" stroke="${c}" stroke-width="${THICKEN}" stroke-linejoin="round"/></svg>`;
  return node;
}
