#!/usr/bin/env python3
"""Convert a vector PDF plot (e.g. an AutoCAD "plot to PDF" of a slab plan) into a DXF that DETRO can analyse.

  pip install pymupdf
  python3 pdf2dxf.py plan.pdf plan.dxf --dim-text 41520      # auto-scale from a known overall dimension
  python3 pdf2dxf.py plan.pdf plan.dxf --scale 43.4          # or give millimetres per PDF point

Layers are named by stroke colour (C_ff0000 ...), so choose the beam colour in DETRO's layer list.
Only works on vector PDFs (not scans). Units of the output DXF are millimetres.
"""
import argparse, collections, sys
try:
    import pymupdf as fitz
except ImportError:
    try:
        import fitz
    except ImportError:
        sys.exit("Install PyMuPDF first:  pip install pymupdf")

ap = argparse.ArgumentParser()
ap.add_argument("pdf"); ap.add_argument("dxf")
ap.add_argument("--page", type=int, default=1)
ap.add_argument("--scale", type=float, help="millimetres per PDF point")
ap.add_argument("--dim-text", type=float, help="a dimension value printed on the plan (mm), used to find the scale")
ap.add_argument("--min-len", type=float, default=3.0, help="drop segments shorter than this many PDF points (removes hatch noise)")
ap.add_argument("--dot-cell", type=float, default=20.0, help="mm; layers drawn as dense dots are re-vectorised on this grid")
ap.add_argument("--skip-colors", default="", help="comma list of hex colours to drop, e.g. 808080")
a = ap.parse_args()

doc = fitz.open(a.pdf); page = doc[a.page - 1]; M = page.rotation_matrix
hexc = lambda c: "%02x%02x%02x" % tuple(round(v * 255) for v in (c or (0, 0, 0)))
skip = {s.strip().lower() for s in a.skip_colors.split(",") if s.strip()}

segs = []  # (x1,y1,x2,y2,layer) in PDF points (rotated, y down)
for d in page.get_drawings():
    col = d.get("color") or d.get("fill")
    if col is None: continue
    layer = "C_" + hexc(col)
    if layer[2:] in skip: continue
    for it in d["items"]:
        pts = []
        if it[0] == "l": pts = [it[1], it[2]]
        elif it[0] == "c": pts = [it[1], it[4]]
        elif it[0] == "qu":
            q = it[1]; pts = [q.ul, q.ur, q.lr, q.ll, q.ul]
        elif it[0] == "re":
            r = it[1]; pts = [r.tl, r.tr, r.br, r.bl, r.tl]
        pts = [fitz.Point(p) * M for p in pts]
        for p, q in zip(pts, pts[1:]):
            segs.append((p.x, p.y, q.x, q.y, layer))

texts = []  # (string, cx, cy, height) in points
for b in page.get_text("dict")["blocks"]:
    for ln in b.get("lines", []):
        for sp in ln["spans"]:
            s = sp["text"].strip()
            if s:
                r = fitz.Rect(sp["bbox"]) * M
                texts.append((s, (r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2, max(1.0, min(r.width, r.height) * 0.9 if len(s) > 1 else r.height)))

scale = a.scale
if not scale and a.dim_text:
    key = str(int(a.dim_text)); cand = [t for t in texts if t[0].replace(",", "") == key]
    if not cand: sys.exit("dimension text %s not found in the PDF" % key)
    _, tx, ty, _ = cand[0]
    best = 0
    for horiz in (True, False):
        xs = []
        for x1, y1, x2, y2, _ in segs:
            if horiz and abs(y1 - y2) < .5 and abs(y1 - ty) < 25 and abs(x1 - x2) > 20: xs += [x1, x2]
            if not horiz and abs(x1 - x2) < .5 and abs(x1 - tx) < 25 and abs(y1 - y2) > 20: xs += [y1, y2]
        if xs and max(xs) - min(xs) > best: best = max(xs) - min(xs)
    if not best: sys.exit("could not find the dimension line near the text; pass --scale instead")
    scale = a.dim_text / best
if not scale: sys.exit("give --scale or --dim-text")
# Layers made of many tiny dashes (a plot trick for thick or hatched lines): rasterise on a grid and re-vectorise into runs.
g = a.dot_cell / scale  # cell size in PDF points
bylayer = collections.defaultdict(list)
for sg in segs: bylayer[sg[4]].append(sg)
final = []
for l, lst in bylayer.items():
    tiny = sum(1 for x1, y1, x2, y2, _ in lst if (x1 - x2) ** 2 + (y1 - y2) ** 2 < 1.0)
    if len(lst) > 200 and tiny > 0.5 * len(lst):
        occ = set()
        for x1, y1, x2, y2, _ in lst:
            n = max(1, int(max(abs(x2 - x1), abs(y2 - y1)) / g) + 1)
            for i in range(n + 1):
                t = i / n; occ.add((int((x1 + (x2 - x1) * t) // g), int((y1 + (y2 - y1) * t) // g)))
        for axis in (0, 1):
            rows = collections.defaultdict(list)
            for c in occ: rows[c[1 - axis]].append(c[axis])
            for k, v in rows.items():
                v.sort(); st = pr = v[0]
                for c in v[1:] + [None]:
                    if c is None or c != pr + 1:
                        a0, a1 = (st + .5) * g, (pr + .5) * g
                        final.append((a0, (k + .5) * g, a1, (k + .5) * g, l) if axis == 0 else ((k + .5) * g, a0, (k + .5) * g, a1, l))
                        if c is not None: st = c
                    pr = c if c is not None else pr
    else:
        final += [x for x in lst if (x[0] - x[2]) ** 2 + (x[1] - x[3]) ** 2 >= a.min_len ** 2]
segs = final
print("scale: %.4f mm per PDF point (about 1:%.0f on paper)" % (scale, scale / 0.352778))

out = []; add = lambda c, v: out.extend([str(c).rjust(3), str(v)])
add(0, "SECTION"); add(2, "HEADER"); add(9, "$ACADVER"); add(1, "AC1009"); add(9, "$INSUNITS"); add(70, 4); add(0, "ENDSEC")
layers = sorted({s[4] for s in segs} | {"TEXT"})
add(0, "SECTION"); add(2, "TABLES"); add(0, "TABLE"); add(2, "LTYPE"); add(70, 1); add(0, "LTYPE"); add(2, "CONTINUOUS"); add(70, 0); add(3, "Solid line"); add(72, 65); add(73, 0); add(40, 0); add(0, "ENDTAB")
add(0, "TABLE"); add(2, "LAYER"); add(70, len(layers))
for l in layers: add(0, "LAYER"); add(2, l); add(70, 0); add(62, 7); add(6, "CONTINUOUS")
add(0, "ENDTAB"); add(0, "ENDSEC")
add(0, "SECTION"); add(2, "ENTITIES")
X = lambda x: "%.2f" % (x * scale); Y = lambda y: "%.2f" % (-y * scale)
for x1, y1, x2, y2, l in segs:
    add(0, "LINE"); add(8, l); add(10, X(x1)); add(20, Y(y1)); add(30, 0); add(11, X(x2)); add(21, Y(y2)); add(31, 0)
for s, cx, cy, h in texts:
    add(0, "TEXT"); add(8, "TEXT"); add(10, X(cx)); add(20, Y(cy)); add(30, 0); add(40, "%.1f" % (h * scale)); add(1, s)
    add(72, 1); add(73, 2); add(11, X(cx)); add(21, Y(cy)); add(31, 0)
add(0, "ENDSEC"); add(0, "EOF")
open(a.dxf, "w").write("\n".join(out) + "\n")
cnt = collections.Counter(s[4] for s in segs)
print("wrote %s: %d segments, %d texts" % (a.dxf, len(segs), len(texts)))
for l, n in cnt.most_common(8): print("  layer", l, n)
