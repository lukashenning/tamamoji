// The game's texts (D128): all copy lives in assets/copy.md, one `## key` per text with a `### de` and a
// `### en` block; the line `language: de` picks the language. Read once when the game starts.
// Elements in index.html name their text with data-copy="key" (their content) or
// data-copy-aria="key" (their aria-label).

let lang = 'de';
let texts = {}; // key -> { de, en }

/** Parse the copy file: { lang, texts }. */
export function parseCopy(md) {
  const out = {};
  let language = 'de';
  let key = null;
  let block = null;
  for (const raw of md.split('\n')) {
    const line = raw.replace(/\s+$/, '');
    const m = line.match(/^language:\s*(\w+)/i);
    if (m && !key) language = m[1].toLowerCase();
    else if (line.startsWith('## ')) {
      key = line.slice(3).trim();
      out[key] = {};
      block = null;
    } else if (line.startsWith('### ') && key) {
      block = line.slice(4).trim().toLowerCase();
      out[key][block] = [];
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
  return { lang: language, texts: out };
}

/** Load the copy file (tried again until it arrives: the tutorial needs its texts). */
export async function loadCopy(url = 'assets/copy.md') {
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch(url, { cache: 'no-cache' });
      if (res.ok) {
        ({ lang, texts } = parseCopy(await res.text()));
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
