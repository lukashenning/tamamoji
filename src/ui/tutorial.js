// The tutorial (D126): played whenever a new creature is made, before it exists. An egg (the user's
// drawings, assets/eggs.json) teaches the gestures and the keyboard in eight steps; then it hatches and
// only then is the creature made (main.js). Nothing that happens here goes into a creature's history.
// Its progress is saved (src/ui/store.js), so closing the app picks up at the same step.
//
// Inputs (from main.js): 'egg' (tap on the egg = ✓), 'beside' (tap next to it = ❓), 'swipe' (= ✗),
// 'pick' (a key). Each step accepts only its own; hints show what to do (green tap on the egg, blue
// tap beside it, red swipe below it).

import { GBC1 } from '../core/palettes.js';
import { inkColor } from '../core/look.js';
import { YES, NO, ASK } from '../core/tokens.js';
import { DEFAULT_VOICE, PLAYER_VOICE } from '../core/voice.js';
import { fillSign } from './signs.js';
import { saveTutorial } from './store.js';

const CHICK = '🐣';
const DREAMS = ['🥚', '⏲️', CHICK, '🍳'];
const SOUND = { egg: YES, beside: ASK, swipe: NO };

const STEPS = [
  {
    text: 'Da ist es, dein Tamamoji!<br>Noch ist es nicht geschlüpft. Aber bald.<br>Tippe es an, um ihm gut zuzureden.',
    accept: ['egg'],
    hints: ['egg'],
  },
  {
    text: 'Tamamoji sind Wesen, die aus Eiern schlüpfen und sich von Symbolen ernähren.<br>Tippe neben das Ei, um auf ein Lebenszeichen zu warten.',
    accept: ['beside'],
    hints: ['beside'],
  },
  {
    text: 'Hm? Dein Tamamoji will noch etwas im Ei bleiben?<br>Wische über den Bildschirm, um es zurechtzuweisen.',
    accept: ['swipe'],
    hints: ['swipe'],
    says: '🥚',
  },
  {
    text: 'Es langweilt sich.<br>Dir stehen jede Stunde 16 frische Emoji zur Verfügung, um es zu füttern. Versuch es!',
    accept: ['pick'],
    keys: true,
    says: '🍳',
  },
  {
    text: 'Dein Tamamoji hat geantwortet. Mit jedem Zeichen lernt es dazu. Wenn du es regelmäßig fütterst, wächst es und verändert sich.<br>Mach weiter!',
    accept: ['pick', 'egg', 'beside', 'swipe'],
    keys: true,
    says: '⏲️',
    fed: true, // your 🐣 is shown before its answer
  },
  {
    text: 'Auch Lob (Antippen), Schelte (Wischen) oder Fragen (Danebentippen) hilft, dem Tamamoji etwas zu erklären.<br>Versuch es!',
    accept: ['egg', 'beside', 'swipe'],
    hints: ['egg', 'beside', 'swipe'],
    all: true, // each once, in any order
  },
  {
    text: 'Wenn es müde ist, schläft das Tamamoji einfach ein. Bei großer Erschöpfung benötigt es bis zu einer Stunde Schlaf.<br>Tipp es an, um es vorher aufzuwecken.',
    accept: ['egg'],
    asleep: true,
  },
  {
    text: 'Nanu? Es schlüpft!',
    accept: ['egg', 'beside'],
    hatching: true,
  },
];

/** A new tutorial's state: a random colour and a random order of the egg drawings. */
export function newTutorial(eggCount = 12) {
  const order = [...Array(eggCount).keys()];
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return { v: 1, step: 0, color: Math.floor(Math.random() * GBC1.length), order, done: [] };
}

/**
 * @param {object} state  saved progress (or a newTutorial())
 * @param {object} ui     the game's pieces and helpers (main.js)
 */
export function buildTutorial(state, ui) {
  const { phone, stage, wrap, signs } = ui;
  phone.classList.add('tutorial');
  const text = document.createElement('div');
  text.className = 'tut-text';
  stage.insertBefore(text, stage.firstChild);
  const egg = document.createElement('div');
  egg.className = 'egg';
  wrap.append(egg);
  const hintLayer = document.createElement('div');
  hintLayer.className = 'hints';
  wrap.append(hintLayer);

  let art = null; // { frame, eggs, cracks }
  let busy = false; // between a right answer and the next step
  let dreamTimer = 0;
  let crackTimer = 0;
  let crack = -1;
  const color = inkColor(GBC1[state.color % GBC1.length]);
  const ready = loadEggs().then((a) => {
    art = a;
    show(false);
  });

  function save() {
    saveTutorial(state);
  }

  function drawEgg(d) {
    if (!art || !d) return;
    const [fw, fh] = art.frame;
    egg.innerHTML = `<svg viewBox="0 0 ${fw} ${fh}" preserveAspectRatio="none"><path fill="${color}" fill-rule="evenodd" d="${d}"/></svg>`;
  }

  function eggPath(step) {
    return art.eggs[state.order[step % state.order.length] % art.eggs.length];
  }

  /** The signs above it: yours (half strength) and its, newest in the middle. */
  function showSigns(list) {
    signs.replaceChildren();
    list.forEach(({ tok, mine }, k) => {
      const node = document.createElement('span');
      node.className = 'sign';
      fillSign(node, tok);
      node.style.transform = `translateX(${-(list.length - 1 - k) * 74}px)`;
      node.style.opacity = mine ? '0.5' : '1';
      signs.append(node);
    });
  }

  /** Hints where the egg is: green on it, blue beside it, red swiping below it. */
  function showHints(kinds) {
    hintLayer.replaceChildren();
    const path = egg.querySelector('path');
    if (!path || !kinds?.length) return;
    const w = wrap.getBoundingClientRect();
    const b = path.getBoundingClientRect();
    const x = (v) => ((v - w.left) / w.width) * 100 + '%';
    const y = (v) => ((v - w.top) / w.height) * 100 + '%';
    const at = {
      egg: [b.left + b.width * 0.55, b.top + b.height * 0.55],
      beside: [b.right + Math.max(34, b.width * 0.35), b.top + b.height * 0.45],
      swipe: [b.left + b.width / 2, b.bottom + 34],
    };
    for (const kind of kinds) {
      if (state.done.includes(kind)) continue;
      const h = document.createElement('div');
      h.className = `hint hint-${kind}`;
      h.dataset.kind = kind;
      h.style.left = x(at[kind][0]);
      h.style.top = y(at[kind][1]);
      h.innerHTML = '<span class="dot"></span>';
      hintLayer.append(h);
    }
  }

  /** Show the current step (fresh: it has just begun, so it plays its sign). */
  function show(fresh) {
    const step = STEPS[state.step];
    text.style.opacity = '0';
    setTimeout(() => {
      text.innerHTML = step.text;
      text.style.opacity = '1';
    }, fresh ? 220 : 0);
    if (!step.hatching) drawEgg(eggPath(state.step));
    egg.classList.toggle('asleep', !!step.asleep);
    egg.classList.toggle('hatching', !!step.hatching);
    ui.keyboard(!!step.keys);
    ui.night(!!step.asleep);
    const list = [];
    if (step.fed) list.push({ tok: CHICK, mine: true });
    if (step.says) list.push({ tok: step.says });
    showSigns(list);
    if (fresh && step.says) ui.melody(step.says, DEFAULT_VOICE);
    requestAnimationFrame(() => showHints(step.hints));
    clearInterval(dreamTimer);
    clearInterval(crackTimer);
    if (step.asleep) {
      ui.dreaming(true);
      dreamTimer = setInterval(() => ui.dream(DREAMS[Math.floor(Math.random() * DREAMS.length)]), ui.dreamMs());
    } else ui.dreaming(false);
    if (step.hatching) {
      const next = () => {
        let k = crack;
        while (art.cracks.length > 1 && k === crack) k = Math.floor(Math.random() * art.cracks.length);
        crack = k;
        drawEgg(art.cracks[crack]);
      };
      next();
      crackTimer = setInterval(next, 1000);
    }
  }

  function advance() {
    busy = true;
    setTimeout(() => {
      busy = false;
      state.step++;
      state.done = [];
      save();
      show(true);
    }, 650);
  }

  /** An input from the player: 'egg' | 'beside' | 'swipe' | 'pick'. */
  function input(kind) {
    const step = STEPS[state.step];
    if (busy || !art || !step.accept.includes(kind)) return;
    if (SOUND[kind]) ui.melody(SOUND[kind], PLAYER_VOICE, 0.8, -1); // your ✓ ✗ ❓ as in the game
    if (kind === 'pick') showSigns([{ tok: CHICK, mine: true }]);
    if (step.all) {
      if (!state.done.includes(kind)) state.done.push(kind);
      save();
      hintLayer.querySelector(`[data-kind="${kind}"]`)?.classList.add('gone');
      if (state.done.length < step.hints.length) return;
    }
    if (step.asleep) ui.dreaming(false); // the dream sounds stop the moment you wake it
    if (step.hatching) {
      busy = true;
      clearInterval(crackTimer);
      egg.classList.add('hatched');
      return void setTimeout(ui.hatch, 450);
    }
    hintLayer.querySelectorAll('.hint').forEach((h) => h.classList.add('gone'));
    advance();
  }

  /** Is this screen point on the egg? (its drawing's box, a little bigger) */
  function onEgg(x, y) {
    const path = egg.querySelector('path');
    if (!path) return false;
    const b = path.getBoundingClientRect();
    const m = 12;
    return x >= b.left - m && x <= b.right + m && y >= b.top - m && y <= b.bottom + m;
  }

  function destroy() {
    removeEventListener('resize', onResize);
    clearInterval(dreamTimer);
    clearInterval(crackTimer);
    phone.classList.remove('tutorial');
    text.remove();
    hintLayer.remove();
    signs.replaceChildren();
    egg.remove();
  }

  const onResize = () => requestAnimationFrame(() => showHints(STEPS[state.step]?.hints));
  addEventListener('resize', onResize);

  return { ready, input, onEgg, destroy };
}

async function loadEggs() {
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch('assets/eggs.json', { cache: 'no-cache' });
      if (res.ok) {
        const art = await res.json();
        if (art?.eggs?.length) return art;
      }
    } catch {
      // try again below
    }
    await new Promise((ok) => setTimeout(ok, Math.min(8000, 1000 * 2 ** attempt)));
  }
}
