// A small QR code maker (D153), for the menu's "Freunde einladen": the game's link as a QR code.
// Versions 1–10; the mask with the fewest penalty points is used. Follows the QR standard (ISO 18004) in
// the style of Project Nayuki's reference code. qrSvg(text) gives an SVG drawing with dark squares on a
// transparent ground.
// Fewer dots (D154): the smallest version that holds the text at error correction level L (7% may be
// damaged; plenty for a screen), raised to M (15%) when that still fits the same size. For a link,
// qrUrlSvg(url) writes "HTTPS://HOST/" in capitals in the QR alphanumeric mode (5.5 bits a character
// instead of 8; scheme and host don't care about case), the rest as it is: the game's link
// https://lukashenning.github.io/tamamoji/ fits 25 × 25 squares instead of 29 × 29.

// per version 1–10: [error correction codewords per block, [[blocks, data codewords], …]]
const BLOCKS_L = [
  null,
  [7, [[1, 19]]],
  [10, [[1, 34]]],
  [15, [[1, 55]]],
  [20, [[1, 80]]],
  [26, [[1, 108]]],
  [18, [[2, 68]]],
  [20, [[2, 78]]],
  [24, [[2, 97]]],
  [30, [[2, 116]]],
  [18, [[2, 68], [2, 69]]],
];
const BLOCKS_M = [
  null,
  [10, [[1, 16]]],
  [16, [[1, 28]]],
  [26, [[1, 44]]],
  [18, [[2, 32]]],
  [24, [[2, 43]]],
  [16, [[4, 27]]],
  [18, [[4, 31]]],
  [22, [[2, 38], [2, 39]]],
  [22, [[3, 36], [2, 37]]],
  [26, [[4, 43], [1, 44]]],
];
const ALIGN = [null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];

const LEVELS = { L: { blocks: BLOCKS_L, bits: 0b01 }, M: { blocks: BLOCKS_M, bits: 0b00 } };
const dataCapacity = (v, ecl) => LEVELS[ecl].blocks[v][1].reduce((a, [n, d]) => a + n * d, 0);

const ALNUM = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:';
const isAlnum = (text) => [...text].every((c) => ALNUM.includes(c));

/** The bits of the segments ({ mode: 'alnum' | 'byte', text }) at version v. */
function segmentBits(segments, v) {
  const bits = [];
  const put = (val, n) => {
    for (let i = n - 1; i >= 0; i--) bits.push((val >>> i) & 1);
  };
  for (const { mode, text } of segments) {
    if (mode === 'alnum') {
      put(0b0010, 4);
      put(text.length, v < 10 ? 9 : 11);
      for (let i = 0; i + 1 < text.length; i += 2) put(ALNUM.indexOf(text[i]) * 45 + ALNUM.indexOf(text[i + 1]), 11);
      if (text.length % 2) put(ALNUM.indexOf(text[text.length - 1]), 6);
    } else {
      const bytes = new TextEncoder().encode(text);
      put(0b0100, 4);
      put(bytes.length, v < 10 ? 8 : 16);
      for (const b of bytes) put(b, 8);
    }
  }
  return bits;
}

// ── Reed–Solomon over GF(256) ──
function mul(x, y) {
  let z = 0;
  for (let i = 7; i >= 0; i--) {
    z = (z << 1) ^ ((z >>> 7) * 0x11d);
    z ^= ((y >>> i) & 1) * x;
  }
  return z;
}
function divisor(degree) {
  const r = new Array(degree).fill(0);
  r[degree - 1] = 1;
  let root = 1;
  for (let i = 0; i < degree; i++) {
    for (let j = 0; j < degree; j++) {
      r[j] = mul(r[j], root);
      if (j + 1 < degree) r[j] ^= r[j + 1];
    }
    root = mul(root, 2);
  }
  return r;
}
function remainder(data, div) {
  const r = new Array(div.length).fill(0);
  for (const b of data) {
    const f = b ^ r.shift();
    r.push(0);
    div.forEach((c, i) => (r[i] ^= mul(c, f)));
  }
  return r;
}

/** The codewords at version v: data (segments, padding) + error correction, interleaved. */
function codewords(segments, v, ecl) {
  const bits = segmentBits(segments, v);
  const put = (val, n) => {
    for (let i = n - 1; i >= 0; i--) bits.push((val >>> i) & 1);
  };
  const cap = dataCapacity(v, ecl) * 8;
  put(0, Math.min(4, cap - bits.length));
  put(0, (8 - (bits.length % 8)) % 8);
  for (let pad = 0xec; bits.length < cap; pad ^= 0xec ^ 0x11) put(pad, 8);
  const data = [];
  for (let i = 0; i < bits.length; i += 8) data.push(bits.slice(i, i + 8).reduce((a, b) => (a << 1) | b, 0));

  const [ec, groups] = LEVELS[ecl].blocks[v];
  const div = divisor(ec);
  const blocks = [];
  let k = 0;
  for (const [n, d] of groups)
    for (let i = 0; i < n; i++) {
      const block = data.slice(k, (k += d));
      blocks.push({ data: block, ec: remainder(block, div) });
    }
  const out = [];
  const longest = Math.max(...blocks.map((b) => b.data.length));
  for (let i = 0; i < longest; i++) for (const b of blocks) if (i < b.data.length) out.push(b.data[i]);
  for (let i = 0; i < ec; i++) for (const b of blocks) out.push(b.ec[i]);
  return out;
}

const MASKS = [
  (x, y) => (x + y) % 2 === 0,
  (x, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

/** The QR code of `text` (a string, or segments: [{ mode: 'alnum' | 'byte', text }]) as rows of booleans (true = dark). */
export function qrMatrix(text) {
  const segments = typeof text === 'string' ? [{ mode: isAlnum(text) ? 'alnum' : 'byte', text }] : text;
  const fits = (v, ecl) => segmentBits(segments, v).length <= dataCapacity(v, ecl) * 8;
  let v = 1;
  while (v <= 10 && !fits(v, 'L')) v++;
  if (v > 10) throw new Error('text too long for a QR code here');
  const ecl = fits(v, 'M') ? 'M' : 'L';
  const size = 17 + 4 * v;
  const grid = Array.from({ length: size }, () => new Array(size).fill(false));
  const fixed = Array.from({ length: size }, () => new Array(size).fill(false));
  const set = (x, y, dark) => {
    grid[y][x] = dark;
    fixed[y][x] = true;
  };

  // timing lines, finder patterns (with their white border), alignment patterns
  for (let i = 0; i < size; i++) {
    set(6, i, i % 2 === 0);
    set(i, 6, i % 2 === 0);
  }
  for (const [cx, cy] of [
    [3, 3],
    [size - 4, 3],
    [3, size - 4],
  ])
    for (let dy = -4; dy <= 4; dy++)
      for (let dx = -4; dx <= 4; dx++) {
        const x = cx + dx;
        const y = cy + dy;
        const d = Math.max(Math.abs(dx), Math.abs(dy));
        if (x >= 0 && x < size && y >= 0 && y < size) set(x, y, d !== 2 && d !== 4);
      }
  const al = ALIGN[v];
  al.forEach((ay, i) =>
    al.forEach((ax, j) => {
      const last = al.length - 1;
      if ((i === 0 && j === 0) || (i === 0 && j === last) || (i === last && j === 0)) return;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(ax + dx, ay + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }),
  );

  // format bits (level and mask) and, from version 7, version bits
  const drawFormat = (mask) => {
    const data = (LEVELS[ecl].bits << 3) | mask;
    let r = data;
    for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
    const bits = ((data << 10) | r) ^ 0x5412;
    const bit = (i) => ((bits >>> i) & 1) === 1;
    for (let i = 0; i <= 5; i++) set(8, i, bit(i));
    set(8, 7, bit(6));
    set(8, 8, bit(7));
    set(7, 8, bit(8));
    for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) set(size - 1 - i, 8, bit(i));
    for (let i = 8; i < 15; i++) set(8, size - 15 + i, bit(i));
    set(8, size - 8, true); // the dark module
  };
  drawFormat(0);
  if (v >= 7) {
    let r = v;
    for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25);
    const bits = (v << 12) | r;
    for (let i = 0; i < 18; i++) {
      const dark = ((bits >>> i) & 1) === 1;
      const a = size - 11 + (i % 3);
      const b = Math.floor(i / 3);
      set(a, b, dark);
      set(b, a, dark);
    }
  }

  // the codewords, in the zigzag from the bottom right
  const words = codewords(segments, v, ecl);
  let n = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++)
      for (let j = 0; j < 2; j++) {
        const x = right - j;
        const y = ((right + 1) & 2) === 0 ? size - 1 - vert : vert;
        if (!fixed[y][x] && n < words.length * 8) {
          grid[y][x] = ((words[n >>> 3] >>> (7 - (n & 7))) & 1) === 1;
          n++;
        }
      }
  }

  // try every mask, keep the one with the fewest penalty points
  const applyMask = (m) => {
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (!fixed[y][x] && MASKS[m](x, y)) grid[y][x] = !grid[y][x];
  };
  let best = 0;
  let bestScore = Infinity;
  for (let m = 0; m < 8; m++) {
    applyMask(m);
    drawFormat(m);
    const s = penalty(grid);
    if (s < bestScore) [best, bestScore] = [m, s];
    applyMask(m); // undo
  }
  applyMask(best);
  drawFormat(best);
  return grid;
}

/** Penalty points (rules 1, 2 and 4 of the standard): long runs, 2 × 2 blocks, dark/light balance. */
function penalty(g) {
  const size = g.length;
  let s = 0;
  for (let pass = 0; pass < 2; pass++)
    for (let a = 0; a < size; a++) {
      let run = 1;
      for (let b = 1; b <= size; b++) {
        const cur = b < size ? (pass ? g[b][a] : g[a][b]) : null;
        const prev = pass ? g[b - 1][a] : g[a][b - 1];
        if (cur === prev) run++;
        else {
          if (run >= 5) s += run - 2;
          run = 1;
        }
      }
    }
  for (let y = 0; y + 1 < size; y++) for (let x = 0; x + 1 < size; x++) if (g[y][x] === g[y][x + 1] && g[y][x] === g[y + 1][x] && g[y][x] === g[y + 1][x + 1]) s += 3;
  const dark = g.flat().filter(Boolean).length;
  s += Math.floor(Math.abs((dark * 20) / (size * size) - 10)) * 10;
  return s;
}

/** The QR code of `text` as SVG markup (dark squares in currentColor, `margin` light modules around). */
export function qrSvg(text, margin = 1) {
  const g = qrMatrix(text);
  const n = g.length + 2 * margin;
  let d = '';
  g.forEach((row, y) => row.forEach((dark, x) => dark && (d += `M${x + margin} ${y + margin}h1v1h-1z`)));
  return `<svg viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="${d}"/></svg>`;
}

/** A link as QR segments: scheme and host in capitals (alphanumeric mode, fewer squares), the rest as it is. */
export function urlSegments(url) {
  const m = /^([a-z][a-z0-9+.-]*:\/\/[^/?#]*\/?)(.*)$/i.exec(url);
  const head = m?.[1].toUpperCase();
  if (!head || !isAlnum(head)) return url;
  return m[2] ? [{ mode: 'alnum', text: head }, { mode: 'byte', text: m[2] }] : [{ mode: 'alnum', text: head }];
}

/** A link's QR code as SVG (see urlSegments). */
export const qrUrlSvg = (url, margin = 1) => qrSvg(urlSegments(url), margin);
