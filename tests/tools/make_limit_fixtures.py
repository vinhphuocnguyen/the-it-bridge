# V0.3.4.0 — builds the hostile-file fixtures used by e2e/test_workbook_browser.js.
# Dev-only. Run with: python3 -I tools/make_limit_fixtures.py  (from tests/)
# Output is committed under fixtures/limits/ so the test does not need Python at run time.
import zipfile, os, io
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "fixtures", "limits")
os.makedirs(OUT, exist_ok=True)

def write(name, parts):
    path = os.path.join(OUT, name)
    with zipfile.ZipFile(path, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        for n, data in parts:
            z.writestr(n, data)
    print(name, os.path.getsize(path), "bytes")

# 1. One part that is far too large once decompressed (zip bomb, per-part limit).
write("part_too_large.xlsx", [("xl/worksheets/sheet1.xml", b"<x/>" + b"0" * (12 * 1024 * 1024))])
# 2. Extreme compression ratio, under the per-part size limit (ratio limit).
write("bad_ratio.xlsx", [("xl/worksheets/sheet1.xml", b"<x/>" + b"0" * (6 * 1024 * 1024))])
# 3. Many parts (package part-count limit).
write("too_many_parts.xlsx", [("xl/part%03d.xml" % i, b"<x/>") for i in range(150)])
# 4. Total uncompressed size over the package limit, each part under the per-part limit and ratio.
# Each part repeats a 16 KB random block, so its ratio stays under the limit (about 60:1) while the
# package total is about 25.9 MB uncompressed, above the 24 MB package limit.
import random
rng = random.Random(340)
block = bytes(rng.randrange(256) for _ in range(16 * 1024))
part = b"<x/>" + block * (3700 * 1024 // len(block))
write("total_too_large.xlsx", [("xl/worksheets/s%d.xml" % i, part) for i in range(7)])
