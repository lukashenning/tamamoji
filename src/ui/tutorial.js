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
import { CREATURE_VOLUME } from './sound.js';
import { tHTML, onLanguage } from './copy.js';
import { hourlySet } from '../core/keyboard.js';

const CHICK = '🐣';
const DREAMS = ['🥚', '⏲️', CHICK, '🍳'];
const SOUND = { egg: YES, beside: ASK, swipe: NO };
const GREETING = [72, 74, 76, 77, 79]; // C D E F G (MIDI)
const SPEAKER = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16 9.5a3.5 3.5 0 0 1 0 5M18.5 7a7 7 0 0 1 0 10"/></svg>';
const TEXT_MARGIN = 22; // px left and right of the step's text
const MIN_EGG = 0.68; // the egg shrinks at most to this (170 of 252 px) to make room for the text

const STEPS = [
  {
    text: 'tutorial.1', // assets/copy.md
    accept: ['egg'],
    hints: ['egg'],
  },
  {
    text: 'tutorial.2', // assets/copy.md
    accept: ['beside'],
    hints: ['beside'],
  },
  {
    text: 'tutorial.3', // assets/copy.md
    accept: ['swipe'],
    hints: ['swipe'],
    says: '🥚',
  },
  {
    text: 'tutorial.4', // assets/copy.md
    accept: ['pick'],
    keys: true,
    says: '🍳',
  },
  {
    text: 'tutorial.5', // assets/copy.md
    accept: ['pick'], // only a key (no gestures here)
    keys: true,
    says: '⏲️',
    fed: true, // your 🐣 is shown before its answer
  },
  {
    text: 'tutorial.6', // assets/copy.md
    accept: ['egg', 'beside', 'swipe'],
    says: DREAMS, // it answers your second emoji with one of its signs (picked at random, then kept; D154)
    fed: true, // your second emoji is shown before it
    hints: ['egg', 'beside', 'swipe'],
    swipeText: 'tutorial.6.swipe', // shown instead after 5 s with only the swipe left (D160)
    labels: true, // each dot with its label above it: Loben, Zuhören, Schimpfen (D157)
    all: true, // each once, in any order
  },
  {
    text: 'tutorial.7', // assets/copy.md
    accept: ['egg'],
    asleep: true,
  },
  {
    text: 'tutorial.8', // assets/copy.md
    accept: [], // no input: it hatches by itself, 5 s after the text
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
 * Nothing shows until begin() (main.js calls it once the screen has turned blank).
 */
export function buildTutorial(state, ui) {
  const { phone, wrap, signs } = ui;
  phone.classList.add('tutorial');
  const egg = document.createElement('div');
  egg.className = 'egg';
  wrap.append(egg);
  // step 1 only: a note above the egg to switch the sound on (D143)
  const soundNote = document.createElement('div');
  soundNote.className = 'tut-sound';
  soundNote.innerHTML = `${SPEAKER}<span>${tHTML('tutorial.sound')}</span>`;
  wrap.append(soundNote);
  // a tap on it turns the game's sound on, with its blip (D154), and the note goes
  for (const type of ['pointerdown', 'pointerup', 'pointercancel']) soundNote.addEventListener(type, (e) => e.stopPropagation());
  soundNote.addEventListener('click', (e) => {
    e.stopPropagation();
    ui.turnSoundOn();
    soundNote.classList.remove('shown');
    setTimeout(() => (soundNote.style.display = 'none'), 400); // after its fade; it doesn't come back
  });
  const hintLayer = document.createElement('div');
  hintLayer.className = 'hints';
  wrap.append(hintLayer);
  // the step's text, below the egg (outside the layout: it doesn't move anything)
  const text = document.createElement('div');
  text.className = 'tut-text';
  wrap.append(text);

  let art = null; // { frame, eggs, cracks }
  let begun = false;
  let ended = false; // destroyed: anything still pending does nothing (and saves nothing)
  let busy = false; // between a right answer and the next step
  let night = false;
  let keys = false; // the keyboard is in
  let lift = 0; // px the egg, its signs and the text are lifted so the text clears the keyboard
  let textTimer = 0;
  let layoutTimer = 0;
  let hintTimer = 0;
  let hatchTimer = 0;
  let dreamTimer = 0;
  let swipeTimer = 0;
  let textKey = null; // the step's text shown now (its own, or step 6's swipe text)
  const color = inkColor(GBC1[state.color % GBC1.length]);
  const ready = loadEggs().then((a) => (art = a));

  const save = () => ended || saveTutorial(state);

  function drawEgg(d) {
    if (!art || !d) return;
    const [fw, fh] = art.frame;
    egg.innerHTML = `<svg viewBox="0 0 ${fw} ${fh}" preserveAspectRatio="none"><path fill="${color}" fill-rule="evenodd" d="${d}"/></svg>`;
  }

  // ── the signs above it, as in the game: since your last ✓ or ✗ (with it), its newest on the right of
  // the middle; a ✓ ✗ ❓ shows only while it is the newest. Yours at half strength. ──
  let row = []; // { tok, mine, node }
  const ELEMENTAL = [YES, NO, ASK];
  function addSign(tok, mine) {
    const last = row[row.length - 1];
    if (last && ELEMENTAL.includes(last.tok)) drop(row.pop()); // a ✓ ✗ ❓ shows only while newest
    if (mine && (tok === YES || tok === NO)) while (row.length) drop(row.shift()); // your ✓ ✗ start afresh
    const node = document.createElement('span');
    node.className = 'sign';
    fillSign(node, tok);
    node.style.transform = 'translateX(74px)'; // comes in from the right
    node.style.opacity = '0';
    signs.append(node);
    node.getBoundingClientRect();
    row.push({ tok, mine, node });
    while (row.length > 5) drop(row.shift());
    placeRow();
  }
  function drop(r) {
    r.node.style.opacity = '0';
    setTimeout(() => r.node.remove(), 450);
  }
  function clearRow() {
    while (row.length) drop(row.shift());
  }
  function placeRow() {
    row.forEach((r, k) => {
      r.node.style.transform = `translateX(${-(row.length - 1 - k) * 74}px)`;
      r.node.style.opacity = r.mine ? '0.5' : '1';
    });
  }

  /** Hints where the egg is: green on it, blue beside it, red swiping below it (with labels in step 6). */
  const LABELS = { egg: 'tutorial.praise', beside: 'tutorial.listen', swipe: 'tutorial.scold' }; // assets/copy.md
  function showHints(kinds, labels) {
    hintLayer.replaceChildren();
    const path = egg.querySelector('path');
    if (!path || !kinds?.length) return;
    const w = wrap.getBoundingClientRect();
    const b = path.getBoundingClientRect();
    const x = (v) => ((v - w.left) / w.width) * 100 + '%';
    const y = (v) => ((v - w.top) / w.height) * 100 + '%';
    const at = {
      egg: [b.left + b.width * 0.55, b.top + b.height * 0.5],
      beside: [b.right + Math.max(40, b.width * 0.38), b.top + b.height * 0.45],
      swipe: [b.left + b.width / 2, b.bottom - b.height * 0.08],
    };
    for (const kind of kinds) {
      if (state.done.includes(kind)) continue;
      const h = document.createElement('div');
      h.className = `hint hint-${kind}`;
      h.dataset.kind = kind;
      h.style.left = x(at[kind][0]);
      h.style.top = y(at[kind][1]);
      h.innerHTML = '<span class="dot"></span>';
      if (labels) h.insertAdjacentHTML('beforeend', `<span class="hint-label" data-copy="${LABELS[kind]}">${tHTML(LABELS[kind])}</span>`);
      hintLayer.append(h);
      keepOnScreen(h.querySelector('.hint-label'));
    }
  }

  /** A dot's label: moved sideways so it stays on the screen (the blue dot is near its right edge). */
  function keepOnScreen(label) {
    if (!label || label.parentElement.dataset.kind === 'swipe') return; // that one moves, within the screen
    label.style.marginLeft = '';
    const st = ui.stage.getBoundingClientRect();
    const r = label.getBoundingClientRect();
    const shift = Math.max(0, st.left + 8 - r.left) - Math.max(0, r.right - (st.right - 8));
    if (shift) label.style.marginLeft = `${shift}px`;
  }

  /**
   * The text is below the egg, outside the layout: if it would reach under the keyboard (or past the
   * bottom), the egg, its signs and the text are lifted that far (visually only, into the free space
   * above). Measured once things have settled.
   */
  /**
   * Make room for the step's text below the egg, for where things will be once the keyboard has slid
   * in or out: lift the egg, its signs and the text (never past the logo); if that isn't enough, the egg
   * shrinks towards its bottom (down to MIN_EGG), so its signs can come down with it; then smaller text
   * (down to 16 px). All of it glides in the keyboard's own timing (CSS), so nothing jumps afterwards.
   * Measured from the layout (offsets), so the movements themselves don't disturb it.
   */
  function fit() {
    text.style.width = `${ui.stage.clientWidth - 2 * TEXT_MARGIN}px`; // the screen's width, less a margin
    text.style.fontSize = '';
    const st = ui.stage.getBoundingClientRect(); // in the tutorial the keyboard lies over the stage's bottom
    const bottom = st.bottom - (keys ? ui.keyboardHeight() : 0);
    const room = Math.max(0, st.top + signs.offsetTop - ui.top() - 4);
    const H = wrap.offsetHeight;
    const need = () => st.top + wrap.offsetTop + text.offsetTop + text.offsetHeight + 10 - bottom;
    const scaleFor = (n) => (n <= room ? 1 : Math.max(MIN_EGG, 1 - (n - room) / H));
    let n = need();
    let s = scaleFor(n);
    let size = parseFloat(getComputedStyle(text).fontSize);
    while (n - (1 - s) * H > room && size > 16) {
      size -= 1;
      text.style.fontSize = `${size}px`;
      n = need();
      s = scaleFor(n);
    }
    const liftWrap = Math.max(0, Math.ceil(n));
    const liftSigns = Math.min(room, Math.max(0, Math.ceil(n - (1 - s) * H)));
    lift = liftWrap;
    const before = `${wrap.style.transform}|${signs.style.transform}|${egg.style.getPropertyValue('--egg-scale')}`;
    wrap.style.transform = liftWrap ? `translateY(${-liftWrap}px)` : '';
    signs.style.transform = liftSigns ? `translateY(${-liftSigns}px)` : '';
    egg.style.setProperty('--egg-scale', s.toFixed(3));
    return before !== `${wrap.style.transform}|${signs.style.transform}|${egg.style.getPropertyValue('--egg-scale')}`; // does it move?
  }

  function setNight(on) {
    night = on;
    ui.night(on);
  }

  /**
   * Show the current step (fresh: it has just begun, so it plays its sign). In this order, so nothing
   * jumps: the old text fades out; its sign and the new egg come right away; then the new text is put
   * in place (still invisible) and the keyboard, the night and the egg with its signs move where they
   * need to be, all together; the text appears once everything has settled.
   */
  function show(fresh) {
    const step = STEPS[state.step];
    clearTimeout(layoutTimer);
    clearTimeout(textTimer);
    clearTimeout(hintTimer);
    clearTimeout(hatchTimer);
    clearInterval(dreamTimer);
    clearTimeout(swipeTimer);
    textKey = step.text;
    const hadText = text.classList.contains('shown');
    text.classList.remove('shown');
    soundNote.classList.remove('shown');
    hintLayer.replaceChildren();
    if (step.hatching) {
      // one cracking egg, picked at random (and kept)
      if (state.crack === undefined) {
        state.crack = Math.floor(Math.random() * art.cracks.length);
        save();
      }
      drawEgg(art.cracks[state.crack % art.cracks.length]);
    } else drawEgg(art.eggs[eggNow() % art.eggs.length]);
    egg.classList.toggle('asleep', !!step.asleep);
    egg.classList.toggle('hatching', !!step.hatching);
    if (step.asleep) clearRow(); // a new session after sleep, as in the game
    let says = step.says;
    if (Array.isArray(says)) {
      if (!says.includes(state.said)) {
        state.said = says[Math.floor(Math.random() * says.length)];
        save();
      }
      says = state.said;
    }
    if (fresh) {
      if (says) {
        addSign(says, false);
        ui.melody(says, DEFAULT_VOICE, CREATURE_VOLUME);
      }
    } else {
      if (step.fed) addSign(state.fed || CHICK, true);
      if (says) addSign(says, false);
    }
    if (step.asleep) {
      ui.dreaming(true);
      dreamTimer = setInterval(() => ui.dream(DREAMS[Math.floor(Math.random() * DREAMS.length)]), ui.dreamMs());
    } else ui.dreaming(false);

    layoutTimer = setTimeout(
      () => {
        const keysMove = !!step.keys !== keys;
        keys = !!step.keys;
        if (keys && !state.keys) {
          // the keyboard: a real random set of the hour, drawn now (and kept, also after a reload)
          state.keys = hourlySet(Math.floor(Math.random() * 4294967296) >>> 0, Date.now());
          save();
        }
        ui.keyboard(keys, state.keys);
        const turnsNight = !!step.asleep !== night;
        setNight(!!step.asleep);
        text.innerHTML = tHTML(textKey);
        const moved = fit();
        // the text appears once the screen has settled: the night (2.5 s), the keyboard or the egg's glide (1.6 s)
        textTimer = setTimeout(
          () => {
            text.classList.add('shown');
            soundNote.classList.toggle('shown', state.step === 0 && soundNote.style.display !== 'none');
            // the hints come a while after the text (1 s)
            hintTimer = setTimeout(() => showHints(step.hints, step.labels), 1000);
            waitForSwipe();
            // the last step: it hatches by itself, 5 s after the text (the creature takes the egg's place)
            if (step.hatching) hatchTimer = setTimeout(() => !ended && !busy && ((busy = true), ui.hatch()), 5000);
          },
          turnsNight && step.asleep ? 2600 : keysMove || moved ? 1700 : 300,
        );
      },
      hadText ? 380 : 0, // the old text has faded out
    );
  }

  /** Start showing it (the screen has turned blank). */
  async function begin() {
    if (begun || ended) return;
    begun = true;
    await ready;
    if (ended) return;
    egg.classList.add('in');
    // the very first time it appears, the egg greets you: five notes up a major scale (no sign)
    if (!state.started) ui.notes(GREETING, DEFAULT_VOICE, CREATURE_VOLUME, 750);
    show(state.step === 0 && !state.started);
    state.started = true;
    save();
  }

  /** Step 6 with only the swipe left (D160). */
  function onlySwipeLeft() {
    const step = STEPS[state.step];
    return !!step.swipeText && step.hints.filter((k) => !state.done.includes(k)).join() === 'swipe';
  }

  /** In step 6, once only the swipe is left: after 5 s without it, the text tells how to swipe (D160). */
  function waitForSwipe() {
    clearTimeout(swipeTimer);
    if (!onlySwipeLeft() || textKey === STEPS[state.step].swipeText) return;
    swipeTimer = setTimeout(() => {
      if (ended || busy || !onlySwipeLeft()) return;
      textKey = STEPS[state.step].swipeText;
      text.classList.remove('shown'); // fades out, then in with the new text
      textTimer = setTimeout(() => {
        if (ended) return;
        text.innerHTML = tHTML(textKey);
        const moved = fit();
        text.classList.add('shown');
        // the egg may glide (shorter text): the swipe's dot follows once it is there
        if (moved) hintTimer = setTimeout(() => showHints(STEPS[state.step].hints, STEPS[state.step].labels), 1700);
      }, 380);
    }, 5000);
  }

  /** The egg drawing shown now: the step's own, or the one its last answer in step 6 changed it to. */
  const eggNow = () => state.egg ?? state.order[state.step % state.order.length];

  function advance() {
    busy = true;
    setTimeout(() => {
      if (ended) return;
      busy = false;
      state.step++;
      state.done = [];
      delete state.said;
      delete state.egg;
      save();
      show(true);
    }, 650);
  }

  /** An input from the player: 'egg' | 'beside' | 'swipe' | 'pick' (tok: the key's sign). */
  function input(kind, tok) {
    const step = STEPS[state.step];
    if (!begun || busy || !art || !step.accept.includes(kind)) return;
    if (step.all && state.done.includes(kind)) return; // done already in this step: not taken again (D160)
    soundNote.style.display = 'none'; // gone at once (it would overlap your ✓)
    // your sign, shown and played as in the game (waking it counts as your ❓, as in the game)
    const sign = step.asleep ? ASK : SOUND[kind];
    if (step.asleep) ui.dreaming(false); // the dream sounds stop the moment you wake it
    if (sign) {
      ui.melody(sign, PLAYER_VOICE, 0.8, -1);
      addSign(sign, true);
    } else {
      addSign(tok || CHICK, true);
      state.fed = tok; // your key, shown again before its answer if the app is reopened
      save();
    }
    if (step.all) {
      state.done.push(kind);
      save();
      hintLayer.querySelector(`[data-kind="${kind}"]`)?.classList.add('gone');
      // it answers each of your signs with one of its own (🥚 ⏲️ 🐣 🍳), as in the game
      const last = state.done.length >= step.hints.length;
      busy = true;
      return void setTimeout(() => {
        if (ended) return;
        const tok = DREAMS[Math.floor(Math.random() * DREAMS.length)];
        // with each answer the egg turns into another of its drawings (D155; kept after a reload)
        const others = state.order.filter((i) => i % art.eggs.length !== eggNow() % art.eggs.length);
        state.egg = others[Math.floor(Math.random() * others.length)];
        save();
        drawEgg(art.eggs[state.egg % art.eggs.length]);
        addSign(tok, false);
        ui.melody(tok, DEFAULT_VOICE, CREATURE_VOLUME);
        busy = false;
        if (last) {
          clearTimeout(hintTimer);
          clearTimeout(swipeTimer);
          advance();
        } else waitForSwipe();
      }, 900);
    }
    hintLayer.querySelectorAll('.hint').forEach((h) => h.classList.add('gone'));
    clearTimeout(hintTimer); // a hint not shown yet won't come any more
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
    ended = true;
    clearTimeout(layoutTimer);
    removeEventListener('resize', onResize);
    stopLanguage();
    clearTimeout(textTimer);
    clearTimeout(hintTimer);
    clearTimeout(hatchTimer);
    clearInterval(dreamTimer);
    clearTimeout(swipeTimer);
    phone.classList.remove('tutorial');
    wrap.style.transform = signs.style.transform = '';
    text.remove();
    soundNote.remove();
    hintLayer.remove();
    egg.remove();
    for (const r of row) r.node.remove();
    row = [];
  }

  const onResize = () =>
    requestAnimationFrame(() => {
      fit();
      if (hintLayer.children.length) showHints(STEPS[state.step]?.hints, STEPS[state.step]?.labels);
    });
  addEventListener('resize', onResize);
  // the language switched in the menu (D156): the step's text and the sound note in the new one
  const stopLanguage = onLanguage(() => {
    soundNote.querySelector('span').innerHTML = tHTML('tutorial.sound');
    hintLayer.querySelectorAll('.hint-label').forEach(keepOnScreen); // their texts are new (data-copy)
    if (text.innerHTML) {
      text.innerHTML = tHTML(textKey || STEPS[state.step].text);
      onResize();
    }
  });

  return { ready, begin, input, onEgg, destroy };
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
