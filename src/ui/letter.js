// The farewell letter (D140): when you set your creature free ("Neues Tamamoji" → "Ja sicher"), it
// leaves you a letter: a sheet of paper (with a shadow) with the creature in a random pose on top and
// a dream of it below, longer the higher its level (9 signs at level 1 … 24 at level 5). Below the
// paper: "Dein Tamamoji hat dir einen Abschiedsbrief geschrieben. Adieu!" A tap anywhere goes on (the
// tutorial for the next one starts).

import { buildCreature } from './creature.js';
import { fillSign } from './signs.js';
import { tHTML } from './copy.js';

/** How many dream signs the letter has at a level (1…5): 9 … 24. */
export const letterLength = (level) => Math.round(9 + ((Math.min(5, Math.max(1, level)) - 1) * 15) / 4);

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
  const creature = buildCreature(el.querySelector('.letter-creature'));
  creature.ready.then(() => creature.render({ seats: look.seats, pose: look.pose, level: look.level, spot: look.spot }));
  const signs = el.querySelector('.letter-signs');
  for (const tok of look.dream) {
    const s = document.createElement('span');
    s.className = 'letter-sign';
    fillSign(s, tok);
    signs.append(s);
  }
  el.getBoundingClientRect();
  el.classList.add('shown');
  let done = false;
  el.addEventListener('click', () => {
    if (done) return;
    done = true;
    onDone();
    el.classList.remove('shown');
    setTimeout(() => el.remove(), 700);
  });
}
