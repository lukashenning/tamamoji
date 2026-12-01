#!/usr/bin/env python3
"""Cut the sign sheet into the hand-drawn ✓ ✗ ? (docs/09-creature-art.md, "Elemental signs").

The sheet has 3 rows of red boxes: checkmark (✅), x (❌), wait/question (❓); each box is one variant.
Like the part sheets (scripts/extract_parts.py, same box finding and tracing), the dark blue drawing
inside each box is traced into a vector outline (boxes listed in SKIP are left out). All drawings share one square viewBox around the
boxes' centre, big enough for the largest, so sizes and positions stay as drawn.

Writes  art/signs/<yes|no|ask>/<variant>.svg   (one filled path each)
        assets/signs/signs.json                { viewBox, signs: { "✅": ["<path data>", …], … } }
and keeps the sheet as art/sheets/signs-<n>.<ext>.

Run:  python3 scripts/extract_signs.py <sheet image> [--preview out.svg]
"""

import argparse
import json
import os
import re
import shutil
import statistics
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pngio import read_rgba  # noqa: E402
from vectorize import trace, svg_file  # noqa: E402
from extract_parts import find_boxes, ink_grid, ROOT, SHEETS  # noqa: E402

ROWS = [('yes', '✅'), ('no', '❌'), ('ask', '❓')]
SKIP = {'ask': [7]}  # drawings left out (sign: box numbers from the left), user 2026-12-01
DOT_DROP = {'ask': 12}  # the question marks' dots are moved this far down (units), a bit apart from the curve
LONG_SIDE = 320
MARGIN = 6  # units around the largest drawing


def numbers(d):
    v = [float(x) for x in re.findall(r'-?\d+(?:\.\d+)?', d)]
    return v[0::2], v[1::2]


def drop_dot(d, dy):
    """Move the parts of a path that lie wholly below its biggest part (the dot of a ?) down by dy."""
    subs = [p for p in re.split(r'(?=M)', d) if p.strip()]
    boxes = []
    for p in subs:
        xs, ys = numbers(p)
        boxes.append((min(ys), max(ys), (max(xs) - min(xs)) * (max(ys) - min(ys))))
    bottom = max(boxes, key=lambda b: b[2])[1]

    def shift(p):
        k = [0]

        def num(m):
            k[0] += 1
            v = float(m.group())
            return f'{v + dy:g}' if k[0] % 2 == 0 else m.group()
        return re.sub(r'-?\d+(?:\.\d+)?', num, p)
    return ''.join(shift(p) if b[0] > bottom else p for p, b in zip(subs, boxes))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('sheet')
    ap.add_argument('--preview', help='write a preview (SVG) of what was extracted here')
    a = ap.parse_args()

    w, h, rows = read_rgba(a.sheet)
    lines = find_boxes(w, h, rows)
    if len(lines) != len(ROWS):
        sys.exit(f'{len(lines)} rows of boxes found, expected {len(ROWS)} (checkmark, x, wait)')
    ratio = statistics.median((b[2] - b[0]) / (b[3] - b[1]) for line in lines for b in line)
    fw, fh = (LONG_SIDE, round(LONG_SIDE / ratio)) if ratio >= 1 else (round(LONG_SIDE * ratio), LONG_SIDE)

    drawn = []  # per row: [path data]
    for (name, _), line in zip(ROWS, lines):
        out = []
        for k, box in enumerate(line, 1):
            if k in SKIP.get(name, []):
                continue
            grid = ink_grid(rows, box)
            if max(max(r) for r in grid) > 0.3 and sum(map(sum, grid)) > 5:
                d = trace(grid, fw / (box[2] - box[0]), fh / (box[3] - box[1]))
                if d:
                    out.append(d)
        drawn.append(out)
    print(' · '.join(f'{name} {len(ds)} variants' for (name, _), ds in zip(ROWS, drawn)))

    # one square viewBox around the frame's centre that fits every drawing
    cx, cy = fw / 2, fh / 2
    half = 0
    for ds in drawn:
        for d in ds:
            xs, ys = numbers(d)
            half = max(half, max(abs(x - cx) for x in xs), max(abs(y - cy) for y in ys))
    half = round(half + MARGIN, 1)
    view = [round(cx - half, 1), round(cy - half, 1), round(2 * half, 1), round(2 * half, 1)]

    # (after the viewBox, so moving the dots doesn't change the size the signs are shown at)
    for (name, _), ds in zip(ROWS, drawn):
        if DOT_DROP.get(name):
            ds[:] = [drop_dot(d, DOT_DROP[name]) for d in ds]

    art = os.path.join(ROOT, 'art', 'signs')
    for (name, _), ds in zip(ROWS, drawn):
        folder = os.path.join(art, name)
        if os.path.isdir(folder):
            shutil.rmtree(folder)
        os.makedirs(folder)
        for v, d in enumerate(ds, 1):
            s = svg_file(d, view[2], view[3]).replace(f'viewBox="0 0 {view[2]} {view[3]}"', f'viewBox="{" ".join(map(str, view))}"')
            open(os.path.join(folder, f'{v}.svg'), 'w').write(s)
    out_dir = os.path.join(ROOT, 'assets', 'signs')
    os.makedirs(out_dir, exist_ok=True)
    out = {'viewBox': view, 'signs': {tok: ds for (_, tok), ds in zip(ROWS, drawn)}}
    path = os.path.join(out_dir, 'signs.json')
    json.dump(out, open(path, 'w'), separators=(',', ':'), ensure_ascii=False)
    print(f'→ art/signs/, {os.path.relpath(path, ROOT)} ({os.path.getsize(path) // 1024 + 1} KB), viewBox {view}')

    if a.preview:
        n = max(len(ds) for ds in drawn)
        S, pad = view[2], 8
        W, H = n * (S + pad) + pad, len(drawn) * (S + pad) + pad
        svg = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}"><rect width="{W}" height="{H}" fill="#ececec"/>']
        for r, ds in enumerate(drawn):
            for c, d in enumerate(ds):
                x, y = pad + c * (S + pad), pad + r * (S + pad)
                svg.append(f'<rect x="{x}" y="{y}" width="{S}" height="{S}" fill="#fff"/>')
                svg.append(f'<path transform="translate({x - view[0]} {y - view[1]})" fill="#1a0a6e" fill-rule="evenodd" d="{d}"/>')
        svg.append('</svg>')
        open(a.preview, 'w').write('\n'.join(svg))
        print(f'preview: {a.preview}')

    if not os.path.abspath(a.sheet).startswith(SHEETS + os.sep):
        k = sum(f.startswith('signs-') for f in os.listdir(SHEETS)) + 1
        keep = os.path.join(SHEETS, f'signs-{k}{os.path.splitext(a.sheet)[1]}')
        shutil.copy(a.sheet, keep)
        print(f'sheet kept as {os.path.relpath(keep, ROOT)}')


if __name__ == '__main__':
    main()
