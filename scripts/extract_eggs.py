#!/usr/bin/env python3
"""Cut the egg sheet into the tutorial's eggs (D126, docs/09-creature-art.md "Tutorial eggs").

The sheet (a PDF page, rendered large, or an image) has rows of red boxes like the part sheets: the
first rows are eggs (each box one egg), the last row the cracking egg. Like the parts
(scripts/extract_parts.py, same box finding and tracing), the dark blue drawing in each box is traced
into a vector outline on the creature's frame (art/parts/frame.json), so an egg sits where it was drawn.

Writes  art/eggs/egg/<NN>.svg, art/eggs/crack/<NN>.svg   and   assets/eggs.json
        { frame: [w, h], eggs: ["<path data>", …], cracks: ["<path data>", …] }
and keeps the sheet as art/sheets/eggs-<n>.<ext>.

Run:  python3 scripts/extract_eggs.py <sheet image or PDF> [--crack-rows 1] [--preview out.svg]
      (a PDF is rendered at 2600 px, so a box is ~220 px like the part sheets, with macOS's Quick Look first)
"""

import argparse
import json
import os
import shutil
import subprocess
import sys
import tempfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pngio import read_rgba  # noqa: E402
from vectorize import trace, svg_file  # noqa: E402
from extract_parts import find_boxes, ink_grid, ROOT, SHEETS, ART  # noqa: E402


def render_pdf(path):
    out = tempfile.mkdtemp()
    subprocess.run(['qlmanage', '-t', '-s', '2600', '-o', out, path], check=True, capture_output=True)
    return os.path.join(out, os.path.basename(path) + '.png')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('sheet')
    ap.add_argument('--crack-rows', type=int, default=1, help='how many rows at the end are the cracking egg')
    ap.add_argument('--preview', help='write a preview (SVG) of what was extracted here')
    a = ap.parse_args()

    image = render_pdf(a.sheet) if a.sheet.lower().endswith('.pdf') else a.sheet
    w, h, rows = read_rgba(image)
    lines = find_boxes(w, h, rows)
    frame = json.load(open(os.path.join(ART, 'frame.json')))
    fw, fh = frame['w'], frame['h']
    traced = []
    for line in lines:
        out = []
        for box in line:
            grid = ink_grid(rows, box)
            d = trace(grid, fw / (box[2] - box[0]), fh / (box[3] - box[1])) if max(max(r) for r in grid) > 0.3 else ''
            if d:
                out.append(d)
        traced.append(out)
    eggs = [d for line in traced[: len(traced) - a.crack_rows] for d in line]
    cracks = [d for line in traced[len(traced) - a.crack_rows:] for d in line]
    print(f'{len(lines)} rows · {len(eggs)} eggs · {len(cracks)} cracking eggs')

    for kind, ds in (('egg', eggs), ('crack', cracks)):
        folder = os.path.join(ROOT, 'art', 'eggs', kind)
        if os.path.isdir(folder):
            shutil.rmtree(folder)
        os.makedirs(folder)
        for i, d in enumerate(ds, 1):
            open(os.path.join(folder, f'{i:02d}.svg'), 'w').write(svg_file(d, fw, fh))
    path = os.path.join(ROOT, 'assets', 'eggs.json')
    json.dump({'frame': [fw, fh], 'eggs': eggs, 'cracks': cracks}, open(path, 'w'), separators=(',', ':'))
    print(f'→ art/eggs/, {os.path.relpath(path, ROOT)} ({os.path.getsize(path) // 1024 + 1} KB)')

    if a.preview:
        allds = eggs + cracks
        pad, cols = 8, 6
        W = cols * (fw + pad) + pad
        H = ((len(allds) + cols - 1) // cols) * (fh + pad) + pad
        svg = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}"><rect width="{W}" height="{H}" fill="#ececec"/>']
        for k, d in enumerate(allds):
            x, y = pad + (k % cols) * (fw + pad), pad + (k // cols) * (fh + pad)
            svg.append(f'<rect x="{x}" y="{y}" width="{fw}" height="{fh}" fill="#fff"/>')
            svg.append(f'<path transform="translate({x} {y})" fill="#1a0a6e" fill-rule="evenodd" d="{d}"/>')
        svg.append('</svg>')
        open(a.preview, 'w').write('\n'.join(svg))
        print(f'preview: {a.preview}')

    if not os.path.abspath(a.sheet).startswith(SHEETS + os.sep):
        n = sum(f.startswith('eggs-') for f in os.listdir(SHEETS)) + 1
        keep = os.path.join(SHEETS, f'eggs-{n}{os.path.splitext(a.sheet)[1]}')
        shutil.copy(a.sheet, keep)
        print(f'sheet kept as {os.path.relpath(keep, ROOT)}')


if __name__ == '__main__':
    main()
