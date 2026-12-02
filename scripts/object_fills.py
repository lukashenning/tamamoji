#!/usr/bin/env python3
"""The objects' fills (D123): the area each object drawing encloses, so the game can hide the body
parts behind it (the background shows there instead, like a cut-out sticker).

For every kept object sheet (art/sheets/object-<n>.*, in order) the boxes are found again and each
drawing's ink is read as in scripts/extract_parts.py. Small gaps in the pen line are closed (the ink is
grown by GAP px), everything the outside can't reach is "inside", it shrinks back by the same amount,
and that shape is traced like the drawings. Writes art/parts/object/<NN>/<variant>-fill.svg next to the
drawings (same frame); scripts/build_parts.py adds them to assets/parts/parts.json.

Run:  python3 scripts/object_fills.py   then   python3 scripts/build_parts.py
"""

import json
import os
import re
import sys
from collections import deque

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pngio import read_rgba  # noqa: E402
from vectorize import trace, svg_file  # noqa: E402
from extract_parts import find_boxes, ink_grid, ART, SHEETS  # noqa: E402

GAP = 4  # px on the sheet (a box is ~215 px): pen gaps up to about twice this are closed
INK = 0.25  # ink amount that counts as a line


def grow(mask, r):
    """Every cell within r (square) of a True cell (separable: rows, then columns)."""
    h, w = len(mask), len(mask[0])
    rows = []
    for y in range(h):
        row = mask[y]
        cum = [0]
        for v in row:
            cum.append(cum[-1] + v)
        rows.append([cum[min(w, x + r + 1)] - cum[max(0, x - r)] > 0 for x in range(w)])
    out = [[False] * w for _ in range(h)]
    for x in range(w):
        cum = [0]
        for y in range(h):
            cum.append(cum[-1] + rows[y][x])
        for y in range(h):
            out[y][x] = cum[min(h, y + r + 1)] - cum[max(0, y - r)] > 0
    return out


def shrink(mask, r):
    inv = [[not v for v in row] for row in mask]
    return [[not v for v in row] for row in grow(inv, r)]


def fill_of(grid):
    """The enclosed area of a drawing (ink grid 0…1) as a 0/1 grid."""
    h, w = len(grid), len(grid[0])
    lines = grow([[v > INK for v in row] for row in grid], GAP)
    outside = [[False] * w for _ in range(h)]
    q = deque((x, y) for x in range(w) for y in (0, h - 1)) + deque((x, y) for y in range(h) for x in (0, w - 1))
    for x, y in q:
        outside[y][x] = not lines[y][x]
    q = deque((x, y) for x, y in q if outside[y][x])
    while q:
        x, y = q.popleft()
        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if 0 <= nx < w and 0 <= ny < h and not outside[ny][nx] and not lines[ny][nx]:
                outside[ny][nx] = True
                q.append((nx, ny))
    inside = shrink([[not v for v in row] for row in outside], GAP + 1)  # back to just inside the lines
    return [[1.0 if v else 0.0 for v in row] for row in inside]


def main():
    frame = json.load(open(os.path.join(ART, 'frame.json')))
    fw, fh = frame['w'], frame['h']
    sheets = sorted((f for f in os.listdir(SHEETS) if f.startswith('object-')), key=lambda f: int(re.findall(r'\d+', f)[0]))
    style = 0
    for name in sheets:
        w, h, rows = read_rgba(os.path.join(SHEETS, name))
        for line in find_boxes(w, h, rows):
            style += 1
            folder = os.path.join(ART, 'object', f'{style:02d}')
            done = []
            for v, box in enumerate(line[:6], 1):
                if not os.path.exists(os.path.join(folder, f'{v}.svg')):
                    continue  # no drawing in this box
                d = trace(fill_of(ink_grid(rows, box)), fw / (box[2] - box[0]), fh / (box[3] - box[1]))
                path = os.path.join(folder, f'{v}-fill.svg')
                if d:
                    open(path, 'w').write(svg_file(d, fw, fh, '#c8c4cc'))
                    done.append(str(v))
                elif os.path.exists(path):
                    os.remove(path)
            print(f'object/{style:02d}: fill for variants {", ".join(done) or "none (nothing enclosed)"}  ({name})')


if __name__ == '__main__':
    main()
