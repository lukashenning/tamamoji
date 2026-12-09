// App: the time loop, player input, and the game view.
// The history is the creature: every event is appended to it and observed by the mind.

import './ui/migrate.js'; // first: carries saved data over from the old name (Tamago-ji)
import { Mind } from './core/mind.js';
import { ENGINE_VERSION } from './core/params.js';
import { SLEEP, WAKE, YES, NO, ASK, ELEMENTALS, ENERGY } from './core/tokens.js';
import { recentEmojis, hourlySet, HOUR } from './core/keyboard.js';
import { voiceFor, ARCHETYPES, PLAYER_VOICE } from './core/voice.js';
import { buildPalette } from './ui/palette.js';
import { buildPanel } from './ui/panel.js';
import { buildCreature } from './ui/creature.js';
import { buildMic } from './ui/mic.js';
import { fillSign } from './ui/signs.js';
import { playMelody, playNotes, playDreamMelody, setDreaming, unlockAudio, setSound, soundOn, playingNow, CREATURE_VOLUME } from './ui/sound.js';
import { newCreature, loadCreature, saveCreature, loadParams, saveParams, exportFile, importFile, loadTutorial, saveTutorial, clearTutorial, clearCreature } from './ui/store.js';
import { buildTutorial, newTutorial } from './ui/tutorial.js';
import { loadCopy, applyCopy, t, onLanguage } from './ui/copy.js';
import { buildMenu } from './ui/menu.js';
import { showLetter, letterLength } from './ui/letter.js';
import { randomMove } from './core/look.js';
import { buildHints } from './ui/hints.js';

// the game's texts first (assets/copy.md, D128): the page's and the tutorial's
await loadCopy();
applyCopy();

// ── clock (with fast-forward for testing) ──
class Clock {
  constructor(offset = 0) {
    this.offset = offset;
    this.warp = 1;
    this.lastReal = Date.now();
  }
  tick() {
    const r = Date.now();
    this.offset += (r - this.lastReal) * (this.warp - 1);
    this.lastReal = r;
  }
  now() {
    return Date.now() + this.offset;
  }
}

const rand = ([a, b]) => a + Math.random() * (b - a);

const s = {
  engine: ENGINE_VERSION,
  params: loadParams(),
  save: null,
  mind: null,
  clock: null,
  why: null,
  replyAt: null,
  wakeAt: null,
  dreamShown: -1,
  saveInfo: { bytes: 0, pruned: 0 },
};

function load(save) {
  s.save = save;
  s.clock = new Clock(save.clockOffset || 0);
  s.mind = Mind.replay(save, s.params);
  s.why = null;
  s.replyAt = s.wakeAt = null;
  s.dreamShown = -1;
  persist();
}

function persist() {
  s.save.clockOffset = s.clock.offset;
  const info = saveCreature(s.save, s.params.maxSaveMB);
  s.saveInfo = info;
  if (info.pruned) s.mind = Mind.replay(s.save, s.params); // the oldest history was dropped: rebuild
}

function append(entry) {
  s.save.history.push(entry);
  s.mind.observe(entry);
  if (entry.tok === SLEEP) {
    s.dreamShown = -1;
    s.wakeAt = null;
    if (s.mic) setMic(false); // falling asleep ends mic mode (D132)
  }
  if (entry.tok === WAKE) {
    s.clock.warp = 1; // back to normal time when it wakes up
    s.wakeAt = null;
  }
  persist();
}

// ── player input ──
/** Your sign (keyboard, gesture, or heard through the microphone: `heard`, then it plays nothing). */
function playerSend(tok, { heard = false } = {}) {
  unlockAudio();
  const now = s.clock.now();
  const m = s.mind;
  if (heard && (!m.awake || m.turn !== 'P')) return; // heard while it sleeps or is about to answer: ignored
  if (!m.awake) {
    // asleep: any tap or swipe on the stage wakes it, always as your ❓ (the keyboard is hidden).
    // Woken with little energy, it soon nods off again by itself.
    setDreaming(false); // the dream sounds stop the moment you wake it
    append({ t: now, who: 'S', tok: WAKE, m: 'manual' });
    tok = ASK;
  } else if (m.turn !== 'P') return;
  append({ t: s.clock.now(), who: 'P', tok });
  if (ELEMENTALS.includes(tok) && !heard) playMelody(tok, PLAYER_VOICE, 0.8, -1); // your ✓ ✗ ❓: an octave lower, in your own sound
  s.replyAt = null;
  render();
}

// ── gestures on the stage ──
// tap the creature (hat, eyes, face, middle, legs) = ✓ · tap anywhere else = ❓ · swipe sideways anywhere = ✗
function gestures(stage, creature) {
  let g = null;
  // the creature: the middle of its frame from the top of its hat down to just above its legs, plus
  // the wider band where its eyes are (arms, legs and object don't count). Shares of its frame.
  const BODY = [
    { left: 0.3, right: 0.7, top: 0.04, bottom: 0.66 }, // hat, face, middle
    { left: 0.15, right: 0.85, top: 0.2, bottom: 0.46 }, // its eyes, out to the sides
    { left: 0.2, right: 0.8, top: 0.6, bottom: 0.98 }, // its legs and feet
  ];
  const inside = (r, x, y) => {
    const fx = (x - r.left) / r.width;
    const fy = (y - r.top) / r.height;
    return BODY.some((b) => fx >= b.left && fx <= b.right && fy >= b.top && fy <= b.bottom);
  };
  stage.addEventListener('pointerdown', (e) => {
    if (e.button > 0) return;
    if (s.mind && !s.mind.awake) {
      // touching the stage while it sleeps wakes it: the dream sounds stop right at the touch
      s.waking = true;
      setDreaming(false);
      sleepHints(false); // the hint goes with the touch too
    }
    g = { x0: e.clientX, y0: e.clientY, t0: performance.now(), far: false };
    stage.setPointerCapture?.(e.pointerId);
  });
  stage.addEventListener('pointermove', (e) => {
    if (g && Math.hypot(e.clientX - g.x0, e.clientY - g.y0) > 12) g.far = true;
  });
  const end = (e) => {
    if (!g) return;
    const d = g;
    g = null;
    if (e.type === 'pointercancel') return void (s.waking = false);
    const dx = e.clientX - d.x0;
    const dy = e.clientY - d.y0;
    if (s.tut) {
      // the tutorial (D126): tap on the egg, tap beside it, swipe
      unlockAudio();
      if (!d.far && performance.now() - d.t0 < 700) s.tut.input(s.tut.onEgg(d.x0, d.y0) ? 'egg' : 'beside');
      else if (Math.abs(dx) > Math.max(40, 1.5 * Math.abs(dy))) s.tut.input('swipe');
      return;
    }
    if (!d.far && performance.now() - d.t0 < 700) playerSend(inside(creature.getBoundingClientRect(), d.x0, d.y0) ? YES : ASK);
    else if (Math.abs(dx) > Math.max(40, 1.5 * Math.abs(dy))) playerSend(NO); // a mostly sideways swipe
    else if (!s.mind.awake) playerSend(ASK); // asleep, any touch wakes it (as your ❓)
    s.waking = false;
  };
  stage.addEventListener('pointerup', end);
  stage.addEventListener('pointercancel', end);
}

// ── time loop ──
function tick() {
  if (s.tut || s.letter) return; // the tutorial runs by itself (src/ui/tutorial.js); the letter: it is gone
  s.clock.tick();
  const now = s.clock.now();
  const m = s.mind;
  const idleMs = m.idleSleepMs(); // at most 30 s, shorter the more tired

  // left alone since: its last entry; in mic mode your (or a heard) last sign, its waking, or switching
  // mic mode on, since its own ❓ calls don't count as company
  const alone = s.mic ? Math.max(m.lastActivity, s.micSince) : m.lastEntryT;
  if (m.awake) {
    if (now - alone > idleMs) {
      // left alone (also when the app was closed): it fell asleep back then
      append({ t: alone + idleMs, who: 'S', tok: SLEEP });
    } else if (s.heardLater && m.turn === 'P' && !playingNow()) {
      // a sign heard while it was busy: it takes it now (if it isn't too old)
      const h = s.heardLater;
      s.heardLater = null;
      if (performance.now() - h.at < 4000) playerSend(h.tok, { heard: true });
    } else if (s.mic && m.turn === 'P' && now - m.lastEntryT > s.callAfter) {
      // mic mode: after a few quiet seconds it calls out ❓, so other creatures nearby hear it; when
      // tired it may nod off instead (the same chance as when it answers)
      const e = m.energy / m.capacity;
      const p = s.params;
      if (e < p.sleepyBelow && Math.random() < p.nodOffMax * ((p.sleepyBelow - e) / p.sleepyBelow) ** 2) append({ t: now, who: 'S', tok: SLEEP });
      else {
        append({ t: now, who: 'C', tok: ASK });
        playMelody(ASK, voiceFor(m.seats), CREATURE_VOLUME, 0, { mic: true });
      }
      s.callAfter = 2000 + Math.random() * 8000;
    } else if (m.turn === 'C') {
      if (s.replyAt === null) s.replyAt = now + rand(s.params.replyDelaySec) * 1000;
      if (now >= s.replyAt) {
        s.replyAt = null;
        const d = m.decide(Math.random, now);
        s.why = d.why;
        append({ t: now, who: d.tok === SLEEP ? 'S' : 'C', tok: d.tok, ...(d.m ? { m: d.m } : {}) });
        if (d.tok !== SLEEP) playMelody(d.tok, voiceFor(m.seats), CREATURE_VOLUME, 0, { mic: s.mic }); // louder in mic mode (D164)
      }
    }
  } else if (m.sleep) {
    // dream display: catch up quickly if time passed while away
    const target = m.dreamIndex(now);
    if (s.dreamShown < target) s.dreamShown = Math.min(target, s.dreamShown + Math.max(1, Math.ceil((target - s.dreamShown) / 30)));
    // rested (energy full) → wakes up by itself a few real seconds later while the app is open
    if (m.isRested(now) && s.dreamShown >= m.dreamIndex(now)) {
      if (s.wakeAt === null) s.wakeAt = Date.now() + rand(s.params.wakeDelaySec) * 1000;
      if (Date.now() >= s.wakeAt) append({ t: now, who: 'S', tok: WAKE });
    }
  }
  render();
}

// ── game view ──
const el = {
  creature: document.getElementById('creature'),
  signs: document.getElementById('signs'),
  dreams: document.getElementById('dreams'),
  label: document.getElementById('label'),
  stageWidth: () => document.querySelector('.stage').clientWidth,
  stageHeight: () => document.querySelector('.stage').clientHeight,
};

function lastEntry(who) {
  const h = s.save.history;
  for (let i = h.length - 1; i >= 0; i--) {
    const e = h[i];
    if (e.tok === SLEEP || e.tok === WAKE) return null; // only within the current session
    if (e.who === who) return e;
  }
  return null;
}

/** The bottom-left row: the real signs of the current exchange, yours and its (its dimmer), since
 * your last ✓ or ✗ (your ❓ and its own specials don't clear the row). Starts fresh after sleep.
 * While you answer with ✗ (once or several times in a row), it keeps showing what came before the
 * sign your first ✗ rejected, plus its newest try, so you see the "not that, this" context until you
 * send something other than ✗. */
const ROW_MAX = 5;
const real = (e) => e.who !== 'S' && !ELEMENTALS.includes(e.tok);
const boundary = (e) => e.who === 'S' && e.tok !== ENERGY; // sleep, wake, birth end an exchange (setting energy doesn't)

/** The row's history indices as they stand just before history index `end`. */
function rowBefore(h, end) {
  const row = [];
  for (let i = end - 1; i >= 0 && row.length < ROW_MAX; i--) {
    const e = h[i];
    if (boundary(e)) break;
    if (ELEMENTALS.includes(e.tok)) {
      if (e.who === 'P' && e.tok !== ASK) break;
      continue;
    }
    if (!s.mind.takenBack.has(i)) row.unshift(i);
  }
  return row;
}

/**
 * The sign row above its head (history indices, oldest first): the real signs of the current exchange,
 * yours and its, since your last ✓ or ✗ (your ❓ and its own ✓ ✗ ❓ don't clear it). While you answer
 * with ✗ it keeps what came before the sign your first ✗ rejected, plus its newest try. The very latest
 * sign, if it is a ✓ ✗ ❓ (yours or its), is shown at the end until the next sign. Starts fresh after sleep.
 */
function exchangeRow() {
  const h = s.save.history;
  const tail = h.length - 1;
  const withLast = (row) => (tail >= 0 && ELEMENTALS.includes(h[tail].tok) && !row.includes(tail) ? [...row, tail] : row).slice(-ROW_MAX);
  // your latest answer (❓ doesn't count): only a ✗ keeps the context
  let last = -1;
  for (let i = tail; i >= 0 && !boundary(h[i]); i--) {
    if (h[i].who === 'P' && h[i].tok !== ASK) {
      last = i;
      break;
    }
  }
  if (last < 0 || h[last].tok !== NO) return withLast(rowBefore(h, h.length));
  // the first ✗ of your run of ✗ (❓ in between allowed), and the sign it rejected
  let first = last;
  for (let i = last - 1; i >= 0 && !boundary(h[i]); i--) {
    if (h[i].who !== 'P') continue;
    if (h[i].tok === NO) first = i;
    else if (h[i].tok !== ASK) break;
  }
  let rejected = first - 1;
  while (rejected >= 0 && !boundary(h[rejected]) && !real(h[rejected])) rejected--;
  if (rejected < 0 || boundary(h[rejected])) return withLast(rowBefore(h, h.length));
  // what came before it, plus its newest try after your latest ✗
  const tries = [];
  for (let i = last + 1; i <= tail; i++) if (real(h[i])) tries.push(i);
  return withLast([...rowBefore(h, rejected), ...tries]);
}

// the row is drawn above its head: the newest sign in the middle (right above the head), older ones to
// its left. A new sign slides in from the right and pushes the others left. Its signs are fully
// visible, yours at half strength.
const SLOT = 74; // px from one sign to the next
const shownSigns = new Map(); // history index -> node
function renderSigns(row) {
  const h = s.save.history;
  const want = new Set(row);
  for (const [i, node] of shownSigns)
    if (!want.has(i)) {
      shownSigns.delete(i);
      node.style.opacity = '0';
      setTimeout(() => node.remove(), 450);
    }
  row.forEach((i, k) => {
    const x = -(row.length - 1 - k) * SLOT;
    const alpha = h[i].who === 'C' ? '1' : '0.5';
    let node = shownSigns.get(i);
    if (!node) {
      node = document.createElement('span');
      node.className = 'sign';
      fillSign(node, h[i].tok);
      node.style.transform = `translateX(${x + SLOT}px)`; // comes in from the right
      node.style.opacity = '0';
      el.signs.append(node);
      shownSigns.set(i, node);
      node.getBoundingClientRect(); // start the slide from there
    }
    node.style.transform = `translateX(${x}px)`;
    node.style.opacity = alpha;
  });
}

// dreaming: dream emojis rise straight up from its head, growing as they go. They come out at the
// normal (1×) dream pace, one every dreamIntervalSec real seconds, also when time runs faster: then
// each one shows the dream emoji of that moment (the dream itself is not affected).
let dreamSpawned = -1;
let lastSpawn = 0;
const flying = []; // { node, born (real ms) }
const RISE_PX = 200;
const riseMs = () => 3 * s.params.dreamIntervalSec * 1000; // about 3 visible at a time

function showDream(m) {
  if (s.dreamShown < dreamSpawned) dreamSpawned = -1; // a new sleep
  const t = performance.now();
  if (s.dreamShown <= dreamSpawned || t - lastSpawn < 0.95 * s.params.dreamIntervalSec * 1000) return;
  const tok = m.sleep.dream[s.dreamShown];
  dreamSpawned = s.dreamShown;
  if (!tok) return;
  lastSpawn = t;
  spawnDream(tok);
}

/** One dream sign rising from its head, with its melody slowed to last until the next one. */
function spawnDream(tok) {
  const node = document.createElement('span');
  node.className = 'dream-emoji';
  fillSign(node, tok);
  el.dreams.append(node);
  flying.push({ node, born: performance.now() });
  playDreamMelody(tok, s.params.dreamIntervalSec * 1000);
}

function clearDreams() {
  flying.length = 0;
  el.dreams.replaceChildren();
}

function animateDreams() {
  const now = performance.now();
  for (let i = flying.length - 1; i >= 0; i--) {
    const f = flying[i];
    const p = (now - f.born) / riseMs(); // 0…1 of the way up
    if (p >= 1) {
      f.node.remove();
      flying.splice(i, 1);
      continue;
    }
    f.node.style.transform = `translateY(${(-RISE_PX * p).toFixed(1)}px) scale(${(0.7 + 1.2 * p).toFixed(3)})`;
    f.node.style.opacity = String(Math.min(1, p / 0.1) * (p > 0.7 ? (1 - p) / 0.3 : 1) * 0.75);
  }
  requestAnimationFrame(animateDreams); // first, so a problem in one frame never stops the loop
  driftClouds(now);
  if (s.mind) look.animate(now, !s.mind.awake); // the parts breathe, the object floats (once it is loaded)
}
requestAnimationFrame(animateDreams);

function render() {
  if (s.tut || s.letter) return;
  const m = s.mind;
  const now = s.clock.now();
  el.creature.classList.toggle('asleep', !m.awake);
  look.render({ seats: m.look(), pose: m.pose, level: m.shownLevel(), spot: m.objectSpot });

  if (!m.awake && m.sleep) {
    el.label.textContent = ''; // the clouds show it's sleeping
    showDream(m);
    renderSigns([]);
  } else {
    if (flying.length) clearDreams(); // woke up: dreams vanish
    el.label.textContent = m.label();
    const row = exchangeRow();
    renderSigns(s.mic ? row.slice(-1) : row); // in mic mode only the newest sign, above its head
  }

  sleepHints(!m.awake && !s.waking); // hints below it while it sleeps (D148)
  // … and while a level-1 creature is awake and seen (loading screen gone, page in view; D157, D159)
  awakeHints(m.awake && Math.round(m.shownLevel()) <= 1 && booted && !document.hidden);
  setDreaming(!m.awake && !s.waking); // waking cuts the dream sounds off at once; falling asleep opens them (unless muted)

  // keyboard: most recent emojis | the hour's random set (✅ ❌ ❓ are gestures, not keys).
  // It slides away while it sleeps and slides back when it wakes.
  palette.setRecent(recentEmojis(s.save.history, undefined, Math.floor(now / HOUR) * HOUR)); // empty again each new hour
  palette.setRandom(hourlySet(s.save.seed, now));
  palette.setLocked(m.awake && m.turn !== 'P');
  slideKeyboard(m.awake);
  sleepClouds(1 - m.energyAt(now) / m.capacity, !m.awake);
}

// the keyboard slides down out of view (the stage grows into its place) and back up
const kbWrap = document.getElementById('palette-wrap');
// only the end of its own height slide counts (the keys' own little fades end earlier and bubble up)
kbWrap.addEventListener('transitionend', (e) => {
  if (e.target === kbWrap && e.propertyName === 'height' && kbShown) kbWrap.style.height = '';
});
let kbShown = null;
function slideKeyboard(show) {
  if (show === kbShown) return;
  const first = kbShown === null;
  kbShown = show;
  const full = kbWrap.firstElementChild.getBoundingClientRect().height; // exact (no rounding: no snap at the end)
  if (first) {
    kbWrap.style.height = show ? '' : '0px';
    return;
  }
  kbWrap.style.height = (show ? 0 : full) + 'px';
  kbWrap.offsetHeight; // start the transition from here
  kbWrap.style.height = (show ? full : 0) + 'px';
  // (when it has fully slid in it goes back to its natural height; see the listener below)
}

// clouds float slowly across the stage from right to left (born outside on the right, gone outside
// on the left), some behind the creature, some in front of it. They float all the time, but are only
// visible while it sleeps: falling asleep they slowly fade in (already spread out), waking they fade
// out. How many: from a few at full energy to many when it's empty, following its energy.
const CLOUDS_RESTED = 4; // clouds on the stage at full energy
const CLOUDS_EMPTY = 24; // … and at no energy
const clouds = []; // { node, x, fy (height of its centre, share of the stage), size, w, speed }
const cloudBack = document.getElementById('clouds-back');
const cloudFront = document.getElementById('clouds-front');
let cloudWant = 0;
let lastCloudFrame = 0;
let nextCloudBirth = 0;

/**
 * Hints below it (src/ui/hints.js): while it sleeps (D148), ending above the screen's bottom; while a
 * level-1 creature is awake (D157), ending above the keyboard's top (where it is once it has slid in),
 * only after 7 s without a touch or key: any touch or key fades it out and starts the 7 s again (D158).
 * The 7 s start when the awake creature can be seen: the loading screen gone, the page in view (D159).
 * On / off; each made on first use.
 */
const AWAKE_IDLE_MS = 7000;
let booted = false; // the loading screen has gone: the creature can be seen (set in endBoot)
const awakeActivity = () => awakeHintsSet?.restart();
addEventListener('pointerdown', awakeActivity, true);
addEventListener('keydown', awakeActivity, true);
let sleepHintsSet = null;
let awakeHintsSet = null;
const hintArgs = () => [document.querySelector('.creature-wrap'), document.querySelector('.stage')];
function sleepHints(on) {
  if (!sleepHintsSet && !on) return;
  sleepHintsSet ??= buildHints(...hintArgs(), () => kbWrap.getBoundingClientRect().bottom, 'assets/hints.md', 'tamamoji.hintsShown');
  sleepHintsSet(on);
}
function awakeHints(on) {
  if (!awakeHintsSet && !on) return;
  awakeHintsSet ??= buildHints(
    ...hintArgs(),
    () => kbWrap.getBoundingClientRect().bottom - kbWrap.firstElementChild.offsetHeight,
    'assets/awake-hints.md',
    'tamamoji.awakeHintsShown',
    AWAKE_IDLE_MS,
  );
  awakeHintsSet(on);
}

/** tiredness 0 (full) … 1 (empty); asleep: show them */
function sleepClouds(tiredness, asleep) {
  const first = !cloudWant;
  cloudWant = Math.round(CLOUDS_RESTED + (CLOUDS_EMPTY - CLOUDS_RESTED) * Math.max(0, Math.min(1, tiredness)));
  if (first) {
    // the page just opened: fill the sky at once, spread out
    for (let i = clouds.length; i < cloudWant; i++) addCloud(null);
    nextCloudBirth = performance.now() + cloudGap() * (0.5 + Math.random());
  }
  document.querySelector('.stage').classList.toggle('sleeping', asleep);
  document.querySelector('.phone').classList.toggle('night', asleep); // the night sky (fades in and out)
  // the page and the browser's bars too (CSS: .game-only.night)
  if (document.documentElement.classList.contains('night') !== asleep) {
    document.documentElement.classList.toggle('night', asleep);
    setTheme(asleep);
  }
}

/**
 * The browser's bar colour (theme-color): the night sky's blue while it sleeps, else the light game
 * colour. The tag is replaced rather than changed: iPhones (especially the home-screen app) don't
 * always notice a changed one.
 */
function setTheme(night) {
  const color = '#000000'; // black by day and by night (D141); it used to follow the sky
  const old = document.getElementById('theme-color');
  if (old.content === color) return;
  const meta = document.createElement('meta');
  meta.name = 'theme-color';
  meta.id = 'theme-color';
  meta.content = color;
  old.replaceWith(meta);
}

/** Milliseconds between new clouds, so that about cloudWant are on the stage at a time. */
const cloudGap = () => (((el.stageWidth() + 200) / 12) * 1000) / Math.max(1, cloudWant);

/** Height of a cloud's centre, as a share of the stage: mostly low, below the creature, never up at the logo. */
const cloudHeight = () => 0.28 + 0.74 * Math.sqrt(Math.random());

/**
 * A new cloud at x (null: anywhere across the stage). Its place is the best of a few random tries:
 * the one farthest from the clouds already there (so they spread out instead of clumping).
 */
function addCloud(x) {
  const W = el.stageWidth();
  const H = el.stageHeight();
  const size = 40 + 220 * Math.random() ** 2.5; // 40–260 px: mostly small and medium, now and then a big one
  let best = null;
  for (let k = 0; k < 8; k++) {
    const cx = x === null ? Math.random() * W : x + size * 0.65;
    const fy = cloudHeight();
    const room = clouds.reduce((mn, c) => Math.min(mn, Math.hypot(cx - (c.x + c.w / 2), (fy - c.fy) * H) - (c.size + size) / 3), Infinity);
    if (!best || room > best.room) best = { cx, fy, room };
  }
  const node = document.createElement('span');
  node.className = 'cloud';
  node.textContent = '☁️';
  const front = Math.random() < 0.35; // some float in front of the creature
  node.style.fontSize = size.toFixed(0) + 'px';
  node.style.zIndex = String(Math.round(size));
  node.style.opacity = (front ? 0.22 + Math.random() * 0.3 : 0.35 + Math.random() * 0.45).toFixed(2);
  const w = size * 1.3;
  const c = { node, size, w, x: best.cx - w / 2, fy: best.fy, speed: 5 + size * 0.045 };
  place(c, H); // in place from the start (no flash at the top left)
  (front ? cloudFront : cloudBack).append(node);
  clouds.push(c);
}

/** Its height follows the stage's height (which grows when the keyboard slides away). */
function place(c, H) {
  const y = Math.max(H * 0.1, c.fy * H - c.size / 2);
  c.node.style.transform = `translate(${c.x.toFixed(1)}px, ${y.toFixed(1)}px)`;
}

function driftClouds(now) {
  const dt = Math.min(0.1, (now - (lastCloudFrame || now)) / 1000);
  lastCloudFrame = now;
  if (!cloudWant) return;
  const W = el.stageWidth();
  const H = el.stageHeight();
  for (let i = clouds.length - 1; i >= 0; i--) {
    const c = clouds[i];
    c.x -= c.speed * dt; // px per second, bigger (closer) clouds a bit faster
    if (c.x < -c.w) {
      c.node.remove();
      clouds.splice(i, 1);
      continue;
    }
    place(c, H);
  }
  // new ones come in from the right at a steady pace (a little irregular), about cloudWant on the stage
  if (now >= nextCloudBirth) {
    if (clouds.length < cloudWant + 2) addCloud(W + 10);
    nextCloudBirth = now + cloudGap() * (0.75 + 0.5 * Math.random());
  }
}

// ── tutorial (D126, src/ui/tutorial.js): before a creature exists ──
const tutorialUI = {
  phone: document.querySelector('.phone'),
  stage: document.querySelector('.stage'),
  top: () => document.getElementById('logo').getBoundingClientRect().bottom, // the egg is never lifted past it
  keyboardHeight: () => kbWrap.firstElementChild.getBoundingClientRect().height, // its full height, also while hidden
  wrap: document.querySelector('.creature-wrap'),
  creature: el.creature,
  signs: el.signs,
  keyboard(show, keys) {
    palette.setRecent([]);
    if (keys) palette.setRandom(keys);
    palette.setLocked(false);
    slideKeyboard(show);
  },
  night(on) {
    sleepClouds(on ? 0.3 : 0.15, on); // a few clouds, so the egg stays in sight
    if (!on) clearDreams();
  },
  dreaming: (on) => setDreaming(on),
  dream: spawnDream,
  dreamMs: () => s.params.dreamIntervalSec * 1000,
  melody: playMelody,
  notes: playNotes,
  turnSoundOn: () => switchSound(true), // a tap on "Schalte den Ton ein!"
  hatch,
};

/**
 * Start the tutorial (or go on with a saved one). There is no creature while it runs. The screen first
 * turns blank (the creature, its signs and the keyboard go, night turns to day); only then does the
 * first step show: after `beginAfter` ms, or (null) when main.js calls begin() itself (at startup,
 * once the loading screen has gone).
 */
function startTutorial(saved, beginAfter = null) {
  if (s.mic) setMic(false);
  sleepHints(false);
  awakeHints(false);
  if (s.tut) s.tut.destroy();
  if (s.save) renderSigns([]);
  const wasNight = document.querySelector('.phone').classList.contains('night');
  const keysShown = kbShown;
  clearDreams();
  setDreaming(false);
  el.label.textContent = '';
  slideKeyboard(false);
  sleepClouds(0.15, false);
  s.save = s.mind = null;
  s.why = null;
  s.replyAt = s.wakeAt = null;
  const state = saved || newTutorial();
  if (!saved) {
    saveTutorial(state);
    // a new tutorial turns the sound on (it starts with "Schalte den Ton ein!")
    setSound(true);
    drawMute();
  }
  s.tut = buildTutorial(state, tutorialUI);
  if (beginAfter !== null) {
    const tut = s.tut;
    // wait for the slowest of: the night fading (2.5 s), the keyboard sliding away (1.6 s), the creature fading (0.6 s)
    setTimeout(() => tut.begin(), wasNight ? 2700 : keysShown ? 1800 : Math.max(beginAfter, 800));
  }
}

/** The egg hatches: only now is the creature made, and the game begins. */
function hatch() {
  s.tut.destroy();
  s.tut = null;
  clearTutorial();
  load(newCreature(Date.now(), s.params));
  render();
  if (!gameOnly()) updatePanel(s);
}

// ── panel handlers ──
let replayTimer = null;
let labLookCount = 0;
const handlers = {
  // lab panel (D162): re-calculate the look as at a complexity measurement, with a top 10 typed in
  // (not saved: a reload rebuilds the look from the history)
  labLook(toks) {
    if (!s.mind) return null;
    const r = s.mind.changeLook(s.clock.now() + ++labLookCount, toks);
    render();
    return r;
  },
  labTop() {
    return s.mind ? s.mind.topSigns().slice(0, 10).map((r) => r.tok) : [];
  },
  setWarp(w) {
    s.clock.tick();
    s.clock.warp = w;
  },
  skip(ms) {
    s.clock.offset += ms;
    persist();
  },
  sleepNow() {
    if (s.mind.awake) append({ t: s.clock.now(), who: 'S', tok: SLEEP });
  },
  setEnergy(share) {
    append({ t: s.clock.now(), who: 'S', tok: ENERGY, m: String(share) });
  },
  wakeNow() {
    if (!s.mind.awake) append({ t: s.clock.now(), who: 'S', tok: WAKE, m: 'manual' });
  },
  exportCreature() {
    exportFile(s.save);
  },
  // no browser popups (confirm/alert); reset happens right away (user's choice).
  async importCreature(file) {
    try {
      const save = await importFile(file);
      if (s.tut) {
        // an imported creature ends the tutorial
        s.tut.destroy();
        s.tut = null;
        clearTutorial();
      }
      load(save);
      return 'imported';
    } catch (e) {
      return 'could not import: ' + e.message;
    }
  },
  // lab panel: a new creature right away, without the tutorial (D131)
  reset() {
    if (s.tut) {
      s.tut.destroy();
      s.tut = null;
      clearTutorial();
    }
    load(newCreature(Date.now(), s.params));
    render();
  },
  toggleSound() {
    unlockAudio();
    setSound(!soundOn());
    drawMute();
    return soundOn();
  },
  // listen: its last sign (or ❓) in its voice, or in each archetype voice one after another
  hearVoice() {
    unlockAudio();
    playMelody(lastEntry('C')?.tok || ASK, voiceFor(s.mind.seats));
  },
  hearInstruments(show) {
    unlockAudio();
    const tok = lastEntry('C')?.tok || ASK;
    const voice = voiceFor(s.mind.seats);
    Object.entries(ARCHETYPES).forEach(([name, a], i) =>
      setTimeout(() => {
        show(`${tok} as ${name}`);
        playMelody(tok, { ...voice, ...a });
      }, i * 800),
    );
  },
  setParam(key, value) {
    handlers.setParams({ ...s.params, [key]: value });
  },
  setParams(params) {
    s.params = params;
    saveParams(params);
    clearTimeout(replayTimer);
    // re-run: rebuild the mind from the same history with the new settings
    replayTimer = setTimeout(() => (s.mind = Mind.replay(s.save, s.params)), 250);
  },
};

// ── logo: the menu (D140, src/ui/menu.js): Mic-Modus · Freunde einladen · Neues Tamamoji ──
const menu = buildMenu(document.getElementById('sheet'), {
  onMic: () => setMic(true),
  onRelease: release,
  inTutorial: () => !!s.tut,
});
document.getElementById('logo').addEventListener('click', () => menu.show());

/**
 * "Neues Tamamoji" → "Ja sicher": the creature is set free. It leaves a farewell letter (a random pose
 * of it and a dream, 8…24 signs by level); a tap on it starts the tutorial for the next one. In the
 * tutorial there is no creature yet: it simply starts again.
 */
function release() {
  if (s.tut || !s.mind) return void startTutorial(null, 0);
  const m = s.mind;
  const level = m.shownLevel();
  const look = {
    seats: m.look(),
    level,
    pose: randomMove(Math.random),
    spot: m.objectSpot,
    dream: m.dream(letterLength(level), s.clock.now(), s.params.dreamIntervalSec * 1000),
  };
  if (s.mic) setMic(false);
  clearCreature(); // it's gone now (closing the app here starts the next one's tutorial)
  s.letter = true; // the game stands still under the letter
  setDreaming(false);
  sleepHints(false);
  awakeHints(false);
  showLetter(document.querySelector('.phone'), look, () => {
    s.letter = false;
    startTutorial(null, 0);
  });
}

// ── mic mode: the keyboard area listens instead (src/ui/mic.js) ──
const micPanel = document.getElementById('mic-panel');
const mic = buildMic(micPanel, { onSign: heardSign, onExit: () => setMic(false) });
/**
 * A sign heard through the microphone. If it can't take it right now (it is about to answer, or is
 * playing its own melody), it keeps it for a few seconds and takes it as soon as it is ready (D116).
 */
function heardSign(tok) {
  const m = s.mind;
  if (m.awake && m.turn === 'P' && !playingNow()) playerSend(tok, { heard: true });
  else if (m.awake) s.heardLater = { tok, at: performance.now() };
}
async function setMic(on) {
  if (on === !!s.mic || (on && s.tut)) return; // no mic mode in the tutorial (nothing to listen yet)
  s.mic = on;
  s.micSince = s.clock.now();
  s.callAfter = 2000 + Math.random() * 8000;
  document.querySelector('.kb-inner').classList.toggle('mic', on);
  micPanel.hidden = !on;
  if (on) {
    unlockAudio();
    if (!s.mind.awake) {
      // switching mic mode on wakes it (it then waits; after a few quiet seconds it calls out ❓)
      setDreaming(false);
      append({ t: s.clock.now(), who: 'S', tok: WAKE, m: 'manual' });
    }
    render();
    await mic.start();
  } else mic.stop();
}
// leaving the app ends mic mode (the phone stops the microphone in the background anyway)
document.addEventListener('visibilitychange', () => document.hidden && setMic(false));

// ── sound on / off (D153): the speaker button, always shown (top right, below the logo); remembered ──
const muteBtn = document.getElementById('sound-toggle');
const SPEAKER = '<path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/>';
const SOUND_ON = [79, 84]; // a little blip up (G C) when the sound comes on …
const SOUND_OFF = [84, 79]; // … and down just before it goes off
function drawMute(on = soundOn()) {
  muteBtn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">${SPEAKER}${
    on ? '<path d="M16 9.5a3.5 3.5 0 0 1 0 5M18.5 7a7 7 0 0 1 0 10"/>' : '<path d="M16.5 9.5l5 5M21.5 9.5l-5 5"/>'
  }</svg>`;
  muteBtn.setAttribute('aria-label', t(on ? 'sound.mute' : 'sound.unmute'));
}
drawMute();
onLanguage(() => drawMute()); // its label for screen readers (D156)
// its own taps must not reach the stage (where a tap would wake the creature)
for (const type of ['pointerdown', 'pointerup', 'pointercancel']) muteBtn.addEventListener(type, (e) => e.stopPropagation());
muteBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  switchSound(!soundOn());
});
let muteTimer = 0;
/** Sound on or off with its blip (the button, "Ton einschalten", the tutorial's sound note). */
function switchSound(on) {
  unlockAudio();
  clearTimeout(muteTimer);
  if (on) {
    setSound(true);
    playNotes(SOUND_ON, PLAYER_VOICE, 0.6, 180);
    hideSoundHint();
  } else {
    playNotes(SOUND_OFF, PLAYER_VOICE, 0.6, 180);
    muteTimer = setTimeout(() => setSound(false), 320); // after its blip
  }
  drawMute(on); // the icon changes at once
}
// leaving the game (tab, browser or app closed or in the background) turns the sound off (D154); when
// it is opened again it stays off, and "Ton einschalten" shows left of the button for 10 s (gone once
// the sound is turned on; a tap on it turns it on too)
const soundHint = document.getElementById('sound-hint');
let soundHintTimer = 0;
function showSoundHint() {
  if (soundOn()) return;
  clearTimeout(soundHintTimer);
  soundHint.hidden = false;
  requestAnimationFrame(() => requestAnimationFrame(() => soundHint.classList.add('shown')));
  soundHintTimer = setTimeout(hideSoundHint, 10000);
}
function hideSoundHint() {
  if (soundHint.hidden) return;
  clearTimeout(soundHintTimer);
  soundHint.classList.remove('shown');
  soundHintTimer = setTimeout(() => (soundHint.hidden = true), 1000); // after its fade
}
for (const type of ['pointerdown', 'pointerup', 'pointercancel']) soundHint.addEventListener(type, (e) => e.stopPropagation());
soundHint.addEventListener('click', (e) => {
  e.stopPropagation();
  switchSound(true);
});
function leave() {
  clearTimeout(muteTimer);
  if (soundOn()) setSound(false);
  drawMute(false);
}
document.addEventListener('visibilitychange', () => (document.hidden ? leave() : setTimeout(showSoundHint, 300)));
addEventListener('pagehide', leave);
addEventListener('pageshow', (e) => e.persisted && showSoundHint());

// ── start ──
// always the newest files (see sw.js); also keeps a copy of all of them, so the game starts without a
// connection, or when the server takes over 5 s (D163). Only on the real site (https), in the app and in
// the browser alike: on the local dev server it would quietly show an old copy when the server is off.
const offline = 'serviceWorker' in navigator && location.protocol === 'https:';
if (offline) navigator.serviceWorker.register('sw.js').catch(() => {});
else navigator.serviceWorker?.getRegistrations().then((rs) => rs.forEach((r) => r.unregister())).catch(() => {});
// files the game only loads later (or the browser itself), kept too
const KEEP_TOO = ['./', 'index.html', 'manifest.json', 'assets/eggs.json', 'assets/hints.md', 'assets/awake-hints.md',
  'assets/icons/icon-192.png', 'assets/icons/icon-512.png', 'assets/icons/apple-touch-icon.png'];
/** Once it runs: tells the service worker all the game's files, so it keeps the ones it hasn't yet. */
function keepOffline() {
  if (!offline) return;
  const loaded = performance.getEntriesByType('resource').map((r) => r.name.split('#')[0]);
  const urls = [...new Set([...KEEP_TOO, ...loaded])].map((u) => new URL(u, location.href))
    .filter((u) => u.origin === location.origin).map((u) => u.href);
  navigator.serviceWorker.ready.then((reg) => reg.active?.postMessage({ type: 'keep', urls })).catch(() => {});
}
const look = buildCreature(el.creature);
s.styleCount = look.styleCount;
const palette = buildPalette(document.getElementById('palette'), {
  onPick: (tok) => (s.tut ? s.tut.input('pick', tok) : playerSend(tok)),
});
gestures(document.querySelector('.stage'), el.creature);
const updatePanel = buildPanel(document.getElementById('panel'), handlers);
// game only, without the lab panel: always on phones and tablets (touch, no mouse) and very narrow
// windows; on desktop too until Shift+Escape brings the lab panel up (and takes it away again; D162)
const touchDevice = matchMedia('(hover: none) and (pointer: coarse), (max-width: 700px)');
let desktopGameOnly = true;
const gameOnly = () => touchDevice.matches || desktopGameOnly;
function applyLayout() {
  document.documentElement.classList.toggle('game-only', gameOnly());
}
touchDevice.addEventListener?.('change', applyLayout);
// no double-tap zoom anywhere: iOS zooms on two quick taps even where CSS says not to, so the second
// tap's default is cancelled (the game's own gestures use pointer events and still get it)
let lastTouchEnd = 0;
document.addEventListener('touchend', (e) => {
  if (e.timeStamp - lastTouchEnd < 350 && e.cancelable) e.preventDefault();
  lastTouchEnd = e.timeStamp;
}, { passive: false });
// the game stays put on phones: no dragging the whole app up or down (iOS needs this besides the CSS)
document.addEventListener('touchmove', (e) => gameOnly() && e.cancelable && e.preventDefault(), { passive: false });
addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (menu.isOpen()) return void menu.hide(); // Escape closes the menu first
  if (!e.shiftKey || touchDevice.matches) return;
  desktopGameOnly = !desktopGameOnly;
  applyLayout();
  if (!gameOnly() && s.mind) updatePanel(s);
});
applyLayout();

// let the loading screen (index.html) appear first: replaying a long history can keep the browser busy
// for a moment, and it would otherwise draw nothing until then (two frames, so it is surely on screen;
// the pause also lets Safari, which waits for the page's scripts before it draws, show it)
await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(ok, 0))));
// a creature, or the tutorial (D126): the first time, after "New creature", or to finish one that was
// left half-way (it picks up at the same step)
const tutorialSaved = loadTutorial();
const creatureSaved = tutorialSaved ? null : loadCreature();
if (creatureSaved) load(creatureSaved);
else startTutorial(tutorialSaved);
setInterval(tick, 100);
setInterval(() => gameOnly() || !s.mind || updatePanel(s), 400);
tick();
if (s.mind) updatePanel(s);

// the loading screen (index.html, D124) ends once the creature's art has loaded, shown for at least a
// moment so it doesn't just flicker: its logo glides from the middle to the game's logo (and takes its
// colour), while the night sky fades away (to the day, or the same night sky if it sleeps)
Promise.all([look.ready, s.tut?.ready]).then(() => {
  setTimeout(() => {
    tick(); // its look and sleep state are in place under the loading sky
    requestAnimationFrame(() => {
      endBoot();
      showSoundHint(); // the sound was turned off when the game was last left
      // the tutorial's first step shows once the loading screen has gone
      if (s.tut) setTimeout(() => s.tut?.begin(), 1500);
    });
  }, Math.max(0, 700 - performance.now())); // performance.now() counts from the page's start
});

function endBoot() {
  booted = true;
  setTimeout(keepOffline, 3000); // once the first files are in
  const boot = document.getElementById('boot');
  const logo = document.getElementById('boot-logo');
  const mark = document.querySelector('.logo-mark');
  document.documentElement.classList.remove('booting');
  if (!logo.classList.contains('shown')) {
    // no logo to move (it didn't load): just fade away
    boot.classList.add('leaving');
    return void setTimeout(() => boot.remove(), 1500);
  }
  const from = logo.getBoundingClientRect();
  const to = mark.getBoundingClientRect();
  mark.style.visibility = 'hidden'; // the moving logo stands in for it until it arrives
  const dx = to.left + to.width / 2 - (from.left + from.width / 2);
  const dy = to.top + to.height / 2 - (from.top + from.height / 2);
  logo.style.transition = 'transform 1.4s cubic-bezier(0.45, 0, 0.25, 1), color 1.4s ease-in-out';
  logo.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) scale(${(to.width / from.width).toFixed(4)})`;
  logo.style.color = document.querySelector('.phone').classList.contains('night') ? '#e7ebdf' : '#525152';
  boot.classList.add('leaving');
  setTimeout(() => {
    mark.style.visibility = '';
    boot.remove();
  }, 1450);
}
