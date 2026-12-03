// The farewell letter (D140): when you set your creature free ("Neues Tamamoji" → "Ja sicher"), it
// leaves you a letter: a sheet of paper (with a shadow) with the creature in a random pose on top and
// a dream of it below, longer the higher its level (8 signs at level 1 … 24 at level 5). Below the
// paper: "Dein Tamamoji hat dir einen Abschiedsbrief geschrieben. Adieu!" A tap anywhere goes on (the
// tutorial for the next one starts).

import { buildCreature } from './creature.js';
import { fillSign } from './signs.js';
import { tHTML } from './copy.js';

/** How many dream signs the letter has at a level (1…5): 8, 12, 16, 20, 24. */
const SKY_MS = 2500; // the night sky's fade (as in the game)

export const letterLength = (level) => 8 + (Math.min(5, Math.max(1, Math.round(level))) - 1) * 4;

/**
 * @param {HTMLElement} phone  where it is shown (over the whole game)
 * @param {{ seats, pose, level, spot, dream: string[] }} look  the creature and its dream
 * @param {() => void} onDone  after the tap (the letter then fades away by itself)
 */
export function showLetter(phone, look, onDone) {
  const el = document.createElement('div');
  el.className = 'letter';
  el.innerHTML = `
    <div class="paper">
      <div class="creature letter-creature"></div>
      <div class="letter-signs"></div>
    </div>
    <p class="letter-text">${tHTML('letter.text')}</p>`;
  phone.append(el);
  const paper = el.querySelector('.paper');
  const box = el.querySelector('.letter-creature');
  const text = el.querySelector('.letter-text');
  const signs = el.querySelector('.letter-signs');
  for (const tok of look.dream) {
    const s = document.createElement('span');
    s.className = 'letter-sign';
    fillSign(s, tok);
    signs.append(s);
  }
  el.getBoundingClientRect();
  el.classList.add('shown'); // the night sky fades in

  const creature = buildCreature(box);
  creature.ready.then(() => {
    creature.render({ seats: look.seats, pose: look.pose, level: look.level, spot: look.spot });
    fitToDrawing(box, signs);
    // first the sky turns to night (as when it falls asleep), then the paper flies up from the lower
    // edge to the middle, and once it is there the text appears below it
    setTimeout(() => {
      paper.classList.add('in');
      paper.addEventListener('transitionend', () => text.classList.add('shown'), { once: true });
    }, SKY_MS);
  });

  let done = false;
  el.addEventListener('click', () => {
    if (done || !text.classList.contains('shown')) return;
    done = true;
    onDone();
    el.classList.remove('shown');
    setTimeout(() => el.remove(), 700);
  });
}

/**
 * The creature's box is as big as its frame, but the drawing doesn't fill it: the box is trimmed to what
 * is drawn (so the paper is only as tall as its contents) and centred on it, with a gap of two emoji
 * lines to the signs below.
 */
function fitToDrawing(box, signs) {
  // positions from the layout (offsets), not the screen: the paper is still rotated and far below
  const r = { width: box.offsetWidth, height: box.offsetHeight };
  const at = (el) => {
    let x = 0;
    let y = 0;
    for (let e = el; e && e !== box; e = e.offsetParent) {
      x += e.offsetLeft;
      y += e.offsetTop;
    }
    return { left: x, top: y, width: el.offsetWidth };
  };
  let l = Infinity;
  let t = Infinity;
  let rt = -Infinity;
  let b = -Infinity;
  for (const c of box.querySelectorAll('.part:not([hidden]) canvas')) {
    const g = c.getContext('2d');
    const { width: w, height: h } = c;
    if (!w || !h) continue;
    const data = g.getImageData(0, 0, w, h).data;
    let x0 = w;
    let y0 = h;
    let x1 = -1;
    let y1 = -1;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++)
        if (data[(y * w + x) * 4 + 3] > 20) {
          if (x < x0) x0 = x;
          if (x > x1) x1 = x;
          if (y < y0) y0 = y;
          if (y > y1) y1 = y;
        }
    if (x1 < 0) continue;
    const cr = at(c);
    const k = cr.width / w;
    l = Math.min(l, cr.left + x0 * k);
    rt = Math.max(rt, cr.left + (x1 + 1) * k);
    t = Math.min(t, cr.top + y0 * k);
    b = Math.max(b, cr.top + (y1 + 1) * k);
  }
  if (!Number.isFinite(l)) return;
  const line = parseFloat(getComputedStyle(signs).lineHeight) || 34;
  box.style.marginTop = `${-t}px`;
  box.style.marginBottom = `${b - r.height + 2 * line}px`;
  box.style.transform = `translateX(${r.width / 2 - (l + rt) / 2}px)`;
}
