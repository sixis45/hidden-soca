"""DRSI annual average daily traffic (PLDP) from podatki.gov.si (OPSI).

Downloads the most recent PLDP spreadsheet in the OPSI dataset
'pldp-karte-prometnih-obremenitev' and keeps counting sites whose name matches
keywords for each destination. Output: site/data/traffic-pldp.json
Run with: python3 -I sources/pldp.py <out_dir>
"""
import io, json, re, sys, urllib.request

OUT = sys.argv[1]
UA = {"User-Agent": "SloveniaVisitorIntel/0.1 (open-data dashboard)"}
KEYWORDS = {
    "soca": ["bovec", "kobarid", "tolmin", "predel", "log pod mang", "žaga", "zaga", "trenta", "most na soči", "idrsko", "kal-koritnica", "čezsoča", "srpenica", "vršič"],
    "postojna-karst": ["postojna", "divača", "divaca", "sežana", "sezana", "razdrto", "unec", "senožeče", "kozina", "predjama"],
    "ljubljana": ["ljubljana", "lj (", "lj(", "tomačevo", "malence", "kozarje", "zadobrova"],
    "bled": ["bled", "lesce", "zasip", "mlino", "spodnje gorje", "rečica", "vintgar"],
    "bohinj": ["bohinj", "boh.", "soteska", "nomenj", "ribčev", "stara fužina", "ukanc"],
    "kranjska-gora": ["kranjska gora", "podkoren", "rateče", "korensko", "mojstrana", "gozd martuljek", "vršič", "jasna"],
}

def get(url, binary=False):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120) as r:
        b = r.read()
    return b if binary else json.loads(b)

def main():
    pkg = get("https://podatki.gov.si/api/3/action/package_show?id=pldp-karte-prometnih-obremenitev")["result"]
    sheets = []
    for res in pkg["resources"]:
        fmt = (res.get("format") or "").lower()
        m = re.search(r"(19|20)\d{2}", (res.get("name") or "") + " " + res["url"])
        if fmt in ("xlsx",) and m:
            sheets.append((int(m.group(0)), res))
    sheets.sort(key=lambda x: x[0])
    resources = [{"year": y, "url": r["url"], "format": r.get("format")} for y, r in sheets]
    if not sheets:
        raise SystemExit("no xlsx resources found")
    year, res = sheets[-1]
    import openpyxl
    wb = openpyxl.load_workbook(io.BytesIO(get(res["url"], binary=True)), read_only=True, data_only=True)
    ws = wb.worksheets[0]
    rows = [[c for c in row] for row in ws.iter_rows(values_only=True)]
    # find header row: the first row that mentions PLDP
    hi = next(i for i, r in enumerate(rows[:40]) if any(isinstance(c, str) and "PLDP" in c.upper() for c in r))
    header = [str(c).strip() if c is not None else "" for c in rows[hi]]
    # some files use two header rows; merge with the next row when it has text
    nxt = rows[hi + 1] if hi + 1 < len(rows) else []
    pcol = next(i for i, h in enumerate(header) if "PLDP" in h.upper())
    if pcol < len(nxt) and isinstance(nxt[pcol], str) and sum(isinstance(c, str) for c in nxt) > len(header) / 2:
        header = [(h + " " + (str(n).strip() if n else "")).strip() for h, n in zip(header, nxt)]
        start = hi + 2
    else:
        start = hi + 1
    name_cols = [i for i, h in enumerate(header) if re.search(r"(PROMETNI ODSEK|IME ŠTEVNEGA|IME STEVNEGA)", h.upper())]
    pldp_col = next(i for i, h in enumerate(header) if "PLDP" in h.upper())
    out = {k: [] for k in KEYWORDS}
    for r in rows[start:]:
        if not r or r[pldp_col] in (None, ""):
            continue
        label = " / ".join(str(r[i]) for i in name_cols if i < len(r) and r[i]) or " ".join(str(c) for c in r[:6] if isinstance(c, str))
        low = label.lower()
        try:
            pldp = int(float(r[pldp_col]))
        except (TypeError, ValueError):
            continue
        for dest, kws in KEYWORDS.items():
            if any(k in low for k in kws):
                out[dest].append({"site": label, "motorway": " AC" in label or str(r[0]).strip().upper() in ("AC", "HC"), "pldp": pldp, "row": {header[i]: (r[i] if not hasattr(r[i], "isoformat") else r[i].isoformat()) for i in range(min(len(header), len(r))) if header[i]}})
    for k in out:
        out[k].sort(key=lambda x: -x["pldp"])
    json.dump({"source": "DRSI — Prometne obremenitve (PLDP), via podatki.gov.si", "dataset": "https://podatki.gov.si/dataset/pldp-karte-prometnih-obremenitev",
               "year": year, "file": res["url"], "header": header, "availableYears": resources, "sites": out},
              open(f"{OUT}/traffic-pldp.json", "w"), ensure_ascii=False)
    print("pldp", year, {k: len(v) for k, v in out.items()})
    return {"id": "pldp", "ok": True, "latestPeriod": str(year), "records": sum(len(v) for v in out.values())}


def record_status(entry):
    import datetime, os
    path = f"{OUT}/status.json"
    st = json.load(open(path)) if os.path.exists(path) else {"sources": {}}
    entry["fetchedAt"] = datetime.datetime.now(datetime.timezone.utc).isoformat()
    st["sources"]["pldp"] = {**st["sources"].get("pldp", {}), **entry} if not entry["ok"] else entry
    json.dump(st, open(path, "w"))


try:
    record_status(main())
except Exception as e:  # keep the previous traffic file; report the failure in status.json
    record_status({"id": "pldp", "ok": False, "error": repr(e)[:300]})
    raise
