#!/usr/bin/env python3
"""Country shapes for the Algemeen view of the news map: site/data/world.geojson.

Natural Earth 1:50m admin-0 countries (public domain), simplified (Douglas-Peucker) and rounded to keep
the file near 800 kB. Properties: iso (ISO 3166-1 alpha-2, lowercase), lx/ly (label point for the
country's news bubble). Run by hand when the shapes need refreshing: python scripts/make_world.py
"""
import json
import sys
import urllib.request
from pathlib import Path

SRC = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_admin_0_countries.geojson"
OUT = Path(__file__).resolve().parent.parent / "site" / "data" / "world.geojson"
TOL = 0.015  # degrees


def rdp(pts, tol):
    if len(pts) < 4:
        return pts
    keep = [False] * len(pts)
    keep[0] = keep[-1] = True
    stack = [(0, len(pts) - 1)]
    while stack:
        a, b = stack.pop()
        (x1, y1), (x2, y2) = pts[a], pts[b]
        dx, dy = x2 - x1, y2 - y1
        norm = (dx * dx + dy * dy) ** 0.5 or 1e-12
        best, idx = 0.0, None
        for i in range(a + 1, b):
            x, y = pts[i]
            d = abs(dy * x - dx * y + x2 * y1 - y2 * x1) / norm if (dx or dy) else ((x - x1) ** 2 + (y - y1) ** 2) ** 0.5
            if d > best:
                best, idx = d, i
        if idx is not None and best > tol:
            keep[idx] = True
            stack += [(a, idx), (idx, b)]
    return [p for p, k in zip(pts, keep) if k]


def ring(r):
    out = []
    for x, y in rdp(r, TOL):
        p = [round(x, 2), round(y, 2)]
        if not out or p != out[-1]:
            out.append(p)
    return out if len(out) >= 4 else None


def main():
    src = sys.argv[1] if len(sys.argv) > 1 else SRC
    raw = Path(src).read_bytes() if Path(src).exists() else urllib.request.urlopen(src, timeout=60).read()
    feats = []
    for f in json.loads(raw)["features"]:
        p, g = f["properties"], f["geometry"]
        iso = (p.get("ISO_A2_EH") or p.get("ISO_A2") or "").lower()
        if len(iso) != 2:
            continue
        polys = g["coordinates"] if g["type"] == "MultiPolygon" else [g["coordinates"]]
        keep = []
        for poly in polys:
            rings = [ring(r) for r in poly]
            if rings[0]:
                keep.append([r for r in rings if r])
        if not keep:
            continue
        feats.append({"type": "Feature", "properties": {"iso": iso, "lx": round(p.get("LABEL_X") or 0, 2), "ly": round(p.get("LABEL_Y") or 0, 2)},
                      "geometry": {"type": "MultiPolygon", "coordinates": keep}})
    OUT.write_text(json.dumps({"type": "FeatureCollection", "features": feats}, separators=(",", ":")), encoding="utf-8")
    print(f"{OUT}: {len(feats)} countries, {OUT.stat().st_size // 1024} kB")


if __name__ == "__main__":
    main()
