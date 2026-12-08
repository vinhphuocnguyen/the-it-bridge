# Dev-only reader for THE-IT-BRIDGE_Vocabulary_Master_V1.1.xlsx (independent of the browser parser). Produces the JSON used by
# the database and browser tests as the reference output. Run with -I.
# Usage: python3 -I workbook_to_json.py <in.xlsx> <out.json>
import json, sys, openpyxl

SHEETS = {
    "01_Vocabulary": "vocabularies",
    "02_Examples": "examples",
    "03_Patterns": "patterns",
    "04_RelatedWords": "related_words",
    "05_Categories": "categories",
}

def clean(v):
    if v is None:
        return ""
    if isinstance(v, float) and v.is_integer():
        return int(v)
    return v

def main(src, dst):
    wb = openpyxl.load_workbook(src, data_only=True)
    missing = [s for s in SHEETS if s not in wb.sheetnames]
    if missing:
        raise SystemExit("missing sheets: " + ", ".join(missing))
    out = {}
    for sheet, key in SHEETS.items():
        ws = wb[sheet]
        rows = list(ws.iter_rows(values_only=True))
        header = [str(h).strip() for h in rows[0]]
        items = []
        for raw in rows[1:]:
            if all(c is None or str(c).strip() == "" for c in raw):
                continue
            item = {h: clean(v) for h, v in zip(header, raw) if h}
            if key == "vocabularies":
                item["is_published"] = str(item.get("is_published", "")).strip().lower() in ("true", "1", "yes")
            items.append(item)
        out[key] = items
    with open(dst, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
    print({k: len(v) for k, v in out.items()})

if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
