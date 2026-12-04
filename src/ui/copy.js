// The game's texts (D128): all copy lives in assets/copy.md, one `## key` per text with a `### de` and a
// `### en` block. Read once when the game starts. The language (D156): the one picked in the menu
// ("Sprache", remembered on the device), else the device's own if the file has it, else the file's
// `fallback:` language. Elements in index.html name their text with data-copy="key" (their content) or
// data-copy-aria="key" (their aria-label); setLanguage() puts the new texts in and tells the others
// (onLanguage).

const KEY = 'tamamoji.language';
let lang = 'en';
let langs = []; // the languages in the file, in its order (the menu goes round them)
let texts = {}; // key -> { de, en }

/** Parse the copy file: { fallback, langs, texts }. */
export function parseCopy(md) {
  const out = {};
  let fallback = 'en';
  const seen = [];
  let key = null;
  let block = null;
  for (const raw of md.split('\n')) {
    const line = raw.replace(/\s+$/, '');
    const m = line.match(/^(?:fallback|language):\s*(\w+)/i);
    if (m && !key) fallback = m[1].toLowerCase();
    else if (line.startsWith('## ')) {
      key = line.slice(3).trim();
      out[key] = {};
      block = null;
    } else if (line.startsWith('### ') && key) {
      block = line.slice(4).trim().toLowerCase();
      out[key][block] = [];
      if (!seen.includes(block)) seen.push(block);
    } else if (key && block && !line.startsWith('>')) out[key][block].push(line);
  }
  // each text: its lines, without blank lines at the start and end
  for (const k of Object.keys(out))
    for (const l of Object.keys(out[k])) {
      const lines = out[k][l];
      while (lines.length && !lines[0].trim()) lines.shift();
      while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
      out[k][l] = lines.join('\n');
    }
  return { fallback, langs: seen, texts: out };
}

/** The language to show: the one picked in the menu, else the device's, else the fallback. */
function choose(fallback) {
  let saved = null;
  try {
    saved = localStorage.getItem(KEY);
  } catch {}
  if (langs.includes(saved)) return saved;
  for (const l of navigator.languages?.length ? navigator.languages : [navigator.language || '']) {
    const base = String(l).slice(0, 2).toLowerCase();
    if (langs.includes(base)) return base;
  }
  return langs.includes(fallback) ? fallback : langs[0] || 'en';
}

/** Load the copy file (tried again until it arrives: the tutorial needs its texts). */
export async function loadCopy(url = 'assets/copy.md') {
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch(url, { cache: 'no-cache' });
      if (res.ok) {
        const parsed = parseCopy(await res.text());
        ({ langs, texts } = parsed);
        lang = choose(parsed.fallback);
        document.documentElement.lang = lang;
        return;
      }
    } catch {
      // try again below
    }
    await new Promise((ok) => setTimeout(ok, Math.min(8000, 1000 * 2 ** attempt)));
  }
}

/** A text in the chosen language (or its other version if that one is empty). */
export function t(key) {
  const x = texts[key];
  if (!x) return '';
  return x[lang] || Object.values(x).find(Boolean) || '';
}

/** The chosen language ('de', 'en'). */
export const language = () => lang;

/** The languages the copy file has, in its order. */
export const languages = () => langs;

/** Switch the language (the menu's "Sprache"): remembered, the page's texts replaced, others told. */
export function setLanguage(l) {
  if (!langs.includes(l)) return;
  lang = l;
  try {
    localStorage.setItem(KEY, l);
  } catch {}
  document.documentElement.lang = l;
  applyCopy();
  dispatchEvent(new Event('tamamoji:language'));
}

/** Call fn whenever the language changes; returns a function that stops it. */
export function onLanguage(fn) {
  addEventListener('tamamoji:language', fn);
  return () => removeEventListener('tamamoji:language', fn);
}

/** A text as HTML: escaped, its lines as line breaks, **…** in bold. */
export function tHTML(key) {
  return toHTML(t(key));
}

/** Any text as HTML: escaped, its lines as line breaks, **…** in bold. */
export function toHTML(text) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\n/g, '<br>');
}

/** Put the texts into the page: data-copy (content), data-copy-aria (aria-label). */
export function applyCopy(root = document) {
  root.querySelectorAll('[data-copy]').forEach((el) => {
    const v = tHTML(el.dataset.copy);
    if (v) el.innerHTML = v;
  });
  root.querySelectorAll('[data-copy-aria]').forEach((el) => {
    const v = t(el.dataset.copyAria);
    if (v) el.setAttribute('aria-label', v);
  });
}
