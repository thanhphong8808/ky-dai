"""Đổi chữ Hán trên quân cờ và sông thành đường SVG, từ phông LXGW WenKai TC (giấy phép OFL 1.1).

Kết quả đã nằm sẵn trong apps/web/src/board/glyphs.ts. Chỉ chạy lại khi muốn đổi phông:
  npm i --no-save @expo-google-fonts/lxgw-wenkai-tc && python3 tools/make_glyphs.py
"""
import glob, sys
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen

CHARS = "帥仕相傌俥炮兵將士象馬車砲卒楚河漢界"
files = sys.argv[1:] or glob.glob("node_modules/@expo-google-fonts/lxgw-wenkai-tc/700Bold/*.ttf")
out = {}
for path in files:
    font = TTFont(path)
    cmap = font.getBestCmap()
    todo = [c for c in CHARS if ord(c) in cmap and c not in out]
    if not todo:
        continue
    gs = font.getGlyphSet()
    for c in todo:
        g = gs[cmap[ord(c)]]
        bp = BoundsPen(gs); g.draw(bp)
        x0, y0, x1, y1 = bp.bounds
        # Căn tâm theo khung chữ thật, cỡ chữ 100 đơn vị, lật trục y
        s = 100 / font["head"].unitsPerEm
        cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
        pen = SVGPathPen(gs, ntos=lambda v: ("%.1f" % v).rstrip("0").rstrip("."))
        g.draw(TransformPen(pen, (s, 0, 0, -s, -cx * s, cy * s)))
        out[c] = pen.getCommands()
missing = [c for c in CHARS if c not in out]
assert not missing, missing
body = "\n".join(f"  {c}: '{out[c]}'," for c in CHARS)
open("apps/web/src/board/glyphs.ts", "w").write(
    "// Tạo bằng tools/make_glyphs.py từ phông LXGW WenKai TC (SIL OFL 1.1). Không sửa tay.\n"
    "// Mỗi đường nằm quanh gốc (0,0), khung chữ khoảng 100 đơn vị.\n"
    f"export const GLYPHS: Record<string, string> = {{\n{body}\n}};\n")
print({c: len(out[c]) for c in CHARS})
