// Service worker: always load the newest version of the game's files, and keep a copy of all of them
// so the game also runs without a connection (D163). It works the same in the installed app and in an
// open browser tab (on the https site; the local dev server runs without it).
// GitHub Pages lets browsers reuse files for 10 minutes, so right after an update a phone could run a
// mix of old and new files. Here every file is fetched fresh first (a quick check with the server;
// unchanged files aren't downloaded again), and every file that comes in is kept. The kept copy is used
// when the server can't be reached, answers with an error, or hasn't answered within 5 seconds; after
// that the connection counts as gone for 30 seconds (or until a file comes in again), so the other files
// come straight from the copy instead of each waiting its 5 seconds. A file with no copy yet still
// waits for the server.

const CACHE = 'tamamoji';
const WAIT_MS = 5000; // how long a file may take before the kept copy is used
const GONE_MS = 30000; // after that: how long the connection counts as gone

let goneUntil = 0;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

/** The kept copy of a request (for the page itself also under another query, or as index.html). */
async function kept(req) {
  const page = req.mode === 'navigate';
  return (
    (await caches.match(req, { ignoreSearch: page })) ||
    (page ? (await caches.match('./')) || (await caches.match('index.html')) : undefined)
  );
}

/** Fetches a file fresh and keeps a copy of it. */
function fresh(req) {
  return fetch(req, { cache: 'no-cache' }).then((res) => {
    if (res.ok) {
      goneUntil = 0; // a file came in: the connection is back
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(req, copy));
    }
    return res;
  });
}

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return; // other sites
  const req = e.request;
  e.respondWith(
    new Promise((resolve) => {
      let done = false;
      const answer = (res) => {
        if (!done && res) {
          done = true;
          resolve(res);
        }
      };
      const net = fresh(req);
      const useKept = () => kept(req).then(answer);
      // no connection lately: the kept copy right away (the fresh one still replaces it for next time)
      const timer = setTimeout(() => {
        goneUntil = Date.now() + GONE_MS;
        useKept();
      }, Date.now() < goneUntil ? 0 : WAIT_MS);
      net.then(
        (res) => {
          clearTimeout(timer);
          // a server error: the kept copy, if there is one
          if (res.ok) answer(res);
          else kept(req).then((k) => answer(k || res));
        },
        () => {
          clearTimeout(timer);
          goneUntil = Date.now() + GONE_MS;
          kept(req).then((k) => answer(k || Response.error()));
        },
      );
    }),
  );
});

// the game sends the list of its files once it is running (src/main.js): any not kept yet (on the very
// first visit the page loads before this worker runs; some files are only loaded later) are fetched now
self.addEventListener('message', (e) => {
  if (!e.data || e.data.type !== 'keep' || !Array.isArray(e.data.urls)) return;
  e.waitUntil(
    caches.open(CACHE).then((c) =>
      Promise.all(
        e.data.urls.map(async (u) => {
          const url = new URL(u, self.location.href);
          if (url.origin !== self.location.origin || (await c.match(url.href))) return;
          try {
            const res = await fetch(url.href, { cache: 'no-cache' });
            if (res.ok) await c.put(url.href, res);
          } catch {}
        }),
      ),
    ),
  );
});
