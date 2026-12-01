#!/usr/bin/env python3
"""Trace the hand-drawn logo into one vector outline (docs/09-creature-art.md, "Logo").

The whole image is the drawing: its dark blue ink (paper and anything light dropped, like the part
sheets) is traced the same way as the parts (scripts/vectorize.py) and cropped to the ink with a small
margin. The game colours it (src/style.css: dark grey, light grey while it sleeps).

Writes  assets/logo.svg   (one filled path, even-odd; width 1000 units)
and keeps the drawing as art/sheets/logo-<n>.<ext>.

Run:  python3 scripts/extract_logo.py <image>
"""

import os
import shutil
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pngio import read_rgba  # noqa: E402
from vectorize import trace  # noqa: E402
from extract_parts import ink, ROOT, SHEETS  # noqa: E402

WIDTH = 1000  # units across
PAD = 6  # px of paper kept around the ink


def main():
    src = sys.argv[1]
    w, h, rows = read_rgba(src)
    grid = [[ink(*rows[y][x * 4:x * 4 + 3]) if rows[y][x * 4 + 3] > 0 else 0.0 for x in range(w)] for y in range(h)]
    ys = [y for y in range(h) if max(grid[y]) > 0.3]
    xs = [x for x in range(w) if any(grid[y][x] > 0.3 for y in ys)]
    x0, x1, y0, y1 = max(0, xs[0] - PAD), min(w, xs[-1] + PAD + 1), max(0, ys[0] - PAD), min(h, ys[-1] + PAD + 1)
    crop = [r[x0:x1] for r in grid[y0:y1]]
    k = WIDTH / (x1 - x0)
    d = trace(crop, k, k)
    vw, vh = WIDTH, round((y1 - y0) * k, 1)
    out = os.path.join(ROOT, 'assets', 'logo.svg')
    open(out, 'w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {vw} {vh}" width="{vw}" height="{vh}">'
                         f'<path fill-rule="evenodd" d="{d}"/></svg>\n')
    print(f'→ {os.path.relpath(out, ROOT)} ({os.path.getsize(out) // 1024 + 1} KB), {vw}×{vh}')
    if not os.path.abspath(src).startswith(SHEETS + os.sep):
        n = sum(f.startswith('logo-') for f in os.listdir(SHEETS)) + 1
        keep = os.path.join(SHEETS, f'logo-{n}{os.path.splitext(src)[1]}')
        shutil.copy(src, keep)
        print(f'drawing kept as {os.path.relpath(keep, ROOT)}')


if __name__ == '__main__':
    main()
