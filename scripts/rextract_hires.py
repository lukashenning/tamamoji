#!/usr/bin/env python3
"""Re-trace a part's drawings from a high-resolution PDF of its sheets (D130).

The PDF holds the same sheets as before (one page per sheet, in the order of art/sheets/<part>-<n>),
now sharp. Each page is rendered twice: at BASE px wide to find the boxes (the box finder is tuned for
boxes of ~220 px) and SCALE times larger to read the ink, so a drawing is traced from SCALE² as many
pixels. Every row is matched to the style it was extracted as before (page p, row r → style
(p-1)·5 + r); the match is checked against the existing drawings (their outlines must overlap), and a
row that doesn't match stops the run. The drawings replace art/parts/<part>/<NN>/<v>.svg; objects get
their fills again too (scripts/object_fills.py). The PDF is kept as art/sheets/<part>.pdf.

Run:  python3 scripts/rextract_hires.py <part> <sheets.pdf> [--dry]   then   python3 scripts/build_parts.py
Needs the page renderer: swiftc -O scripts/render_pdf.swift -o <bin>; pass it with --render <bin>.
"""

import argparse
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pngio import read_rgba  # noqa: E402
from vectorize import trace, svg_file  # noqa: E402
from extract_parts import find_boxes, ink_grid, ROOT, SHEETS, ART, PARTS  # noqa: E402
import object_fills  # noqa: E402

BASE = 2600
SCALE = 2
ROWS_PER_SHEET = 5


def bbox(d):
    v = [float(x) for x in re.findall(r'-?\d+(?:\.\d+)?', d)]
    xs, ys = v[0::2], v[1::2]
    return (min(xs), min(ys), max(xs), max(ys)) if xs else None


def overlap(a, b):
    """Intersection over union of two boxes (0…1)."""
    if not a or not b:
        return 0.0
    ix = max(0.0, min(a[2], b[2]) - max(a[0], b[0]))
    iy = max(0.0, min(a[3], b[3]) - max(a[1], b[1]))
    inter = ix * iy
    union = (a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1]) - inter
    return inter / union if union > 0 else 0.0


def old_path(part, style, v):
    f = os.path.join(ART, part, f'{style:02d}', f'{v}.svg')
    return ' '.join(re.findall(r'\sd="([^"]*)"', open(f).read())) if os.path.exists(f) else None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('part', choices=PARTS)
    ap.add_argument('pdf')
    ap.add_argument('--render', required=True, help='the compiled scripts/render_pdf.swift')
    ap.add_argument('--dry', action='store_true', help='only check the matching')
    a = ap.parse_args()

    frame = json.load(open(os.path.join(ART, 'frame.json')))
    fw, fh = frame['w'], frame['h']
    tmp = tempfile.mkdtemp()
    subprocess.run([a.render, a.pdf, str(BASE), os.path.join(tmp, 'base')], check=True, capture_output=True)
    subprocess.run([a.render, a.pdf, str(BASE * SCALE), os.path.join(tmp, 'hi')], check=True, capture_output=True)
    name = os.path.splitext(os.path.basename(a.pdf))[0]
    pages = sorted(int(m.group(1)) for f in os.listdir(os.path.join(tmp, 'base')) if (m := re.search(r'-(\d+)\.png$', f)))
    object_fills.GAP *= SCALE  # the fills' gap closing in hi-res pixels

    results = []  # (style, {v: d}, {v: fill})
    for p in pages:
        bw, bh, brows = read_rgba(os.path.join(tmp, 'base', f'{name}-{p}.png'))
        hw, hh, hrows = read_rgba(os.path.join(tmp, 'hi', f'{name}-{p}.png'))
        k = hw / bw
        lines = find_boxes(bw, bh, brows)
        if len(lines) > ROWS_PER_SHEET:
            sys.exit(f'page {p}: {len(lines)} rows of boxes found, expected {ROWS_PER_SHEET}')
        if len(lines) < ROWS_PER_SHEET:
            # the last rows are missing (e.g. cut off at the page's edge): those styles keep their
            # earlier drawings (the rows found are still checked against theirs below)
            gone = [(p - 1) * ROWS_PER_SHEET + r + 1 for r in range(len(lines), ROWS_PER_SHEET)]
            print(f'  note: page {p}: only {len(lines)} rows of boxes found; styles {gone} keep their earlier drawings')
        for r, line in enumerate(lines):
            style = (p - 1) * ROWS_PER_SHEET + r + 1
            drawn, fills = {}, {}
            for v, box in enumerate(line[:6], 1):
                hb = tuple(round(c * k) for c in box)
                grid = ink_grid(hrows, hb)
                if max(max(row) for row in grid) > 0.3 and sum(map(sum, grid)) > 5 * k * k:
                    d = trace(grid, fw / (hb[2] - hb[0]), fh / (hb[3] - hb[1]), px=k)
                    if d:
                        drawn[v] = d
                        if a.part == 'object':
                            fill = trace(object_fills.fill_of(grid), fw / (hb[2] - hb[0]), fh / (hb[3] - hb[1]), px=k)
                            if fill:
                                fills[v] = fill
            # the same drawings as before? (their outlines overlap)
            scores = [overlap(bbox(d), bbox(old_path(a.part, style, v) or '')) for v, d in drawn.items() if old_path(a.part, style, v)]
            score = sum(scores) / len(scores) if scores else 0.0
            old_vs = {v for v in range(1, 7) if old_path(a.part, style, v)}
            note = '' if set(drawn) == old_vs else f'  (variants before {sorted(old_vs)}, now {sorted(drawn)})'
            print(f'{a.part}/{style:02d} ← page {p} row {r + 1}: match {score:.2f}{note}')
            if score < 0.6:
                sys.exit(f'{a.part}/{style:02d}: page {p} row {r + 1} does not look like the drawings it replaces')
            results.append((style, drawn, fills))

    if a.dry:
        return
    for style, drawn, fills in results:
        folder = os.path.join(ART, a.part, f'{style:02d}')
        for v, d in drawn.items():
            open(os.path.join(folder, f'{v}.svg'), 'w').write(svg_file(d, fw, fh))
        for v, d in fills.items():
            open(os.path.join(folder, f'{v}-fill.svg'), 'w').write(svg_file(d, fw, fh, '#c8c4cc'))
    keep = os.path.join(SHEETS, f'{a.part}.pdf')
    if os.path.abspath(a.pdf) != os.path.abspath(keep):
        shutil.copy(a.pdf, keep)
    print(f'{a.part}: {len(results)} styles re-traced from {os.path.basename(a.pdf)} (kept as {os.path.relpath(keep, ROOT)})')
    shutil.rmtree(tmp, ignore_errors=True)


if __name__ == '__main__':
    main()
