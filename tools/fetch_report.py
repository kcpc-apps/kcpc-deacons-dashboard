import json, subprocess, sys

CLI = "/opt/hatch/bin/hatch_gws_cli"
SID = "1O2ByDPxbS4e2KhesoTaUtiWJ5G8pmxo7i7ZFm0g_i5A"

chunks = []
MAX_ROWS = 200
for row in range(1, MAX_ROWS + 1):
    rng = f"Financial Report!A{row}"
    params = json.dumps({"spreadsheetId": SID, "range": rng})
    out = subprocess.run([CLI, "sheets", "spreadsheets", "values", "get", "--params", params],
                         capture_output=True, text=True)
    if out.returncode != 0:
        print(f"row {row}: CLI error: {out.stderr[:300]}", file=sys.stderr)
        break
    data = json.loads(out.stdout)
    vals = data.get("values") or []
    if not vals or not vals[0]:
        print(f"row {row}: empty, stop")
        break
    cell = vals[0][0]
    print(f"row {row}: cell len {len(cell)}, first char {cell[:1]!r}")
    chunks.append(cell[1:] if cell.startswith("~") else cell)

else:
    print(f"WARNING: hit MAX_ROWS={MAX_ROWS} without an empty row — report may be truncated", file=sys.stderr)

html = "".join(chunks)
path = sys.argv[1] if len(sys.argv) > 1 else "officer-report.html"
with open(path, "w", encoding="utf-8") as f:
    f.write(html)
print(f"total html len {len(html)} -> {path}")
