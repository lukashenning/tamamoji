// Hints below the creature (not in the tutorial), in the tutorial's font and size: while it sleeps one
// from assets/hints.md (D148), while a level-1 creature is awake one from assets/awake-hints.md (D157),
// the first after 7 s without any touch or key, gone at the next one (D158).
// Every 10 s another one, picked at random (none comes back before 10 others have been shown, D153),
// with a slow fade between them. A long hint gets a smaller font (down to 16 px) so it ends above a line
// (the screen's bottom while it sleeps, the keyboard's top while it is awake).
// The hints are in the game's language; when it is switched in the menu, the next one comes at once (D156).

import { language, toHTML, onLanguage } from './copy.js';

const SHOW_MS = 10000; // each hint's turn
const FADE_MS = 1000; // its fade out and in (CSS .sleep-hint)
const FIRST_MS = 2600; // the first one waits for the night sky (2.5 s)
const MARGIN = 22; // px left and right, as in the tutorial
const MIN_SIZE = 16;

/** The hints of the chosen language (or the other one's if it has none). */
export function parseHints(md, lang) {
  const out = {};
  let block = null;
  for (const raw of md.split('\n')) {
    const line = raw.trim();
    if (line.startsWith('## ')) out[(block = line.slice(3).trim().toLowerCase())] = [];
    else if (block && line.startsWith('- ') && line.length > 2) out[block].push(line.slice(2).trim());
  }
  return out[lang]?.length ? out[lang] : Object.values(out).find((l) => l.length) || [];
}

/**
 * @param {HTMLElement} wrap      the creature's box (the hint sits below it)
 * @param {HTMLElement} stage     for its width
 * @param {() => number} limit    the hint must end above this (px from the window's top)
 * @param {string} file           the hints file (assets/hints.md, assets/awake-hints.md)
 * @param {string} key            where the last hints shown are kept on the device
 * @param {number} first          ms before the first one shows
 * @returns {((on: boolean) => void) & { restart: () => void }}  on / off; restart(): the shown hint
 *   fades out and the first one comes again after `first` ms (if on)
 */
export function buildHints(wrap, stage, limit, file, key, first = FIRST_MS) {
  const el = document.createElement('div');
  el.className = 'tut-text sleep-hint';
  el.setAttribute('aria-live', 'polite');
  wrap.append(el);

  let hints = [];
  let md = ''; // the hints file, kept for a switch of language
  // the last hints shown (up to 10), which are not picked again yet; kept on the device, so this holds
  // across closing and reopening the app too
  const KEY = key;
  let recent = [];
  try {
    recent = JSON.parse(localStorage.getItem(KEY) || '[]').filter((x) => typeof x === 'string');
  } catch {}
  let on = false;
  let timer = 0;
  let due = false; // a hint's turn came before the file had arrived: it shows once it is here
  load(file).then((text) => {
    md = text;
    hints = parseHints(md, language());
    if (on && due) next();
  });
  onLanguage(() => {
    hints = parseHints(md, language());
    if (on && el.classList.contains('shown')) next();
  });

  function fit() {
    el.style.width = `${stage.clientWidth - 2 * MARGIN}px`;
    el.style.fontSize = '';
    const end = limit() - 12;
    let size = parseFloat(getComputedStyle(el).fontSize);
    while (el.getBoundingClientRect().bottom > end && size > MIN_SIZE) el.style.fontSize = `${--size}px`;
  }

  function next() {
    clearTimeout(timer);
    due = on && !hints.length;
    if (!on || !hints.length) return;
    // remembered by their text, so adding hints to the file doesn't mix them up
    recent = recent.filter((h) => hints.includes(h));
    while (recent.length > Math.min(10, hints.length - 1)) recent.shift();
    const free = hints.map((_, k) => k).filter((k) => !recent.includes(hints[k]));
    const i = free[Math.floor(Math.random() * free.length)];
    recent.push(hints[i]);
    try {
      localStorage.setItem(KEY, JSON.stringify(recent));
    } catch {}
    el.innerHTML = toHTML(hints[i]);
    fit();
    el.classList.add('shown');
    timer = setTimeout(() => {
      el.classList.remove('shown');
      timer = setTimeout(next, FADE_MS);
    }, SHOW_MS - FADE_MS);
  }

  addEventListener('resize', () => on && el.classList.contains('shown') && fit());

  function set(want) {
    if (want === on) return;
    on = want;
    due = false;
    clearTimeout(timer);
    el.classList.remove('shown');
    if (on) timer = setTimeout(next, first);
  }
  set.restart = () => {
    if (!on) return;
    on = false;
    set(true);
  };
  return set;
}

async function load(file) {
  for (let attempt = 0; attempt < 6; attempt++) {
    try {
      const res = await fetch(file, { cache: 'no-cache' });
      if (res.ok) return await res.text();
    } catch {
      // try again below
    }
    await new Promise((ok) => setTimeout(ok, 1000 * 2 ** attempt));
  }
  return '';
}
