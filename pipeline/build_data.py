import json
from pathlib import Path

DATA = Path(__file__).resolve().parents[1] / "data"
DOCS = Path(__file__).resolve().parents[1] / "docs"


def main():
    aln = json.loads((DATA / "alignment.json").read_text())
    pairs = json.loads((DATA / "raw" / "timetree_pairs.json").read_text())
    out = {
        "genes": aln["genes"],
        "species": aln["species"],
        "timetree": [{k: p[k] for k in ("a", "b", "age", "ci_low", "ci_high", "studies")} for p in pairs],
    }
    (DOCS / "data.json").write_text(json.dumps(out, separators=(",", ":")), encoding="utf-8")


if __name__ == "__main__":
    main()
