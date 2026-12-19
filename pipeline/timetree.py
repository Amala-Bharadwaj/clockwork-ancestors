import csv
import io
import itertools
import json
import time
import urllib.request
from pathlib import Path

RAW = Path(__file__).resolve().parents[1] / "data" / "raw"
SPECIES_TAXID = {9595: 9593, 9615: 9612}


def pairwise(a, b):
    url = f"https://timetree.org/api/pairwise/{a}/{b}"
    with urllib.request.urlopen(url, timeout=60) as r:
        rows = list(csv.DictReader(io.StringIO(r.read().decode())))
    return rows[0] if rows else None


def main():
    species = json.loads((RAW / "species.json").read_text())
    out = []
    for x, y in itertools.combinations(species, 2):
        a, b = (SPECIES_TAXID.get(s["taxid"], s["taxid"]) for s in (x, y))
        row = pairwise(a, b)
        time.sleep(0.3)
        out.append({"a": x["accession"], "b": y["accession"], "taxid_a": a, "taxid_b": b,
                    "age": float(row["precomputed_age"]) if row and row["precomputed_age"] else None,
                    "ci_low": float(row["precomputed_ci_low"]) if row and row["precomputed_ci_low"] else None,
                    "ci_high": float(row["precomputed_ci_high"]) if row and row["precomputed_ci_high"] else None,
                    "studies": int(row["all_total"]) if row and row["all_total"] else None})
        print(x["common"], y["common"], out[-1]["age"])
    (RAW / "timetree_pairs.json").write_text(json.dumps(out, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main()
