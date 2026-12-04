// The menu (D140): tapping the logo slides a sheet up from below. Items: Mic-Modus, Freunde einladen
// (the phone's share dialog with the game's link; a QR code of the link on the right, D153), Sprache
// (the language's flag; each tap goes on to the next language, D156), Neues
// Tamamoji (in red; asks in the same sheet, the sheet's height changing smoothly). A tap beside it or
// Escape closes it (no ✗ since D153).

import { t, languages, language, setLanguage } from './copy.js';
import { qrUrlSvg } from './qr.js';

const MIC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/></svg>';
const SHARE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7.5 7.5 12 3l4.5 4.5"/><path d="M8 10H6.5A1.5 1.5 0 0 0 5 11.5v8A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5v-8a1.5 1.5 0 0 0-1.5-1.5H16"/></svg>';

/**
 * @param {HTMLElement} root  the sheet's backdrop (#sheet)
 * @param {{ onMic: () => void, onRelease: () => void, inTutorial: () => boolean }} on
 */
export function buildMenu(root, on) {
  const sheet = root.querySelector('.sheet');
  const body = root.querySelector('.sheet-body');
  const list = root.querySelector('#sheet-menu');
  const ask = root.querySelector('#sheet-release');
  const micItem = root.querySelector('#menu-mic');
  const invite = root.querySelector('#menu-invite');
  root.querySelector('#menu-mic .icon').innerHTML = MIC;
  root.querySelector('#menu-invite .icon').innerHTML = SHARE;
  eggIcon(root.querySelector('#menu-new .icon'));
  // the game's link as a QR code, at the right end of "Freunde einladen", as tall as the item (D153)
  const link = location.origin + location.pathname;
  try {
    invite.insertAdjacentHTML('beforeend', `<span class="qr">${qrUrlSvg(link)}</span>`);
  } catch {
    // no QR code then
  }

  let open = false;
  function show() {
    if (open) return;
    open = true;
    micItem.hidden = on.inTutorial(); // nothing to listen yet in the tutorial
    list.hidden = false;
    ask.hidden = true;
    body.style.height = '';
    root.hidden = false;
    root.getBoundingClientRect(); // start the slide from below
    root.classList.add('open');
  }
  function hide() {
    if (!open) return;
    open = false;
    root.classList.remove('open');
    setTimeout(() => !open && (root.hidden = true), 360);
  }

  /** Show the other view (the list or the question), the sheet's height changing smoothly. */
  function swap(to) {
    const from = body.offsetHeight;
    list.hidden = to !== list;
    ask.hidden = to !== ask;
    body.style.height = 'auto';
    const goal = body.offsetHeight;
    body.style.height = `${from}px`;
    body.getBoundingClientRect();
    body.style.height = `${goal}px`;
  }
  body.addEventListener('transitionend', (e) => e.target === body && (body.style.height = ''));

  root.addEventListener('click', (e) => e.target === root && hide()); // a tap beside the sheet
  micItem.addEventListener('click', () => {
    hide();
    on.onMic();
  });
  invite.addEventListener('click', async () => {
    const url = link;
    try {
      if (navigator.share) await navigator.share({ title: t('share.title'), url });
      else {
        // no share dialog here: the link is copied instead
        await navigator.clipboard.writeText(url);
        const label = invite.querySelector('[data-copy]');
        label.textContent = t('share.copied');
        setTimeout(() => (label.textContent = t('menu.invite')), 2000);
      }
    } catch {
      // the share dialog was closed: nothing to do
    }
  });
  root.querySelector('#menu-language').addEventListener('click', () => {
    const ls = languages();
    setLanguage(ls[(ls.indexOf(language()) + 1) % ls.length]); // the texts (and this item's flag) change at once
  });
  root.querySelector('#menu-new').addEventListener('click', () => swap(ask));
  root.querySelector('#release-no').addEventListener('click', hide);
  root.querySelector('#release-yes').addEventListener('click', () => {
    hide();
    on.onRelease();
  });

  return { show, hide, isOpen: () => open };
}

/** The "Neues Tamamoji" icon: one of the tutorial's egg drawings, small. */
async function eggIcon(el) {
  try {
    const art = await (await fetch('assets/eggs.json')).json();
    const d = art.eggs[0];
    // only the egg itself (its outline's box), in the item's colour
    const v = d.match(/-?\d+(?:\.\d+)?/g).map(Number);
    const xs = v.filter((_, i) => i % 2 === 0);
    const ys = v.filter((_, i) => i % 2 === 1);
    const [x0, y0] = [Math.min(...xs), Math.min(...ys)];
    el.innerHTML = `<svg viewBox="${x0} ${y0} ${Math.max(...xs) - x0} ${Math.max(...ys) - y0}"><path fill="currentColor" fill-rule="evenodd" d="${d}"/></svg>`;
  } catch {
    // no icon then
  }
}
