import json
from pathlib import Path

from Bio import Align, SeqIO
from Bio.Align import substitution_matrices

DATA = Path(__file__).resolve().parents[1] / "data"
REFERENCE = "NC_012920"
GENES = ["ND1", "ND2", "COX1", "COX2", "ATP8", "ATP6", "COX3", "ND3", "ND4L", "ND4", "ND5", "ND6", "CYTB"]


def genes(path):
    record = SeqIO.read(path, "genbank")
    out = {}
    for f in record.features:
        if f.type == "CDS":
            protein = f.qualifiers["translation"][0]
            nt = str(f.extract(record.seq)).upper()
            out[f.qualifiers["gene"][0]] = (protein, nt[: 3 * len(protein)].ljust(3 * len(protein), "N"))
    return out


def main():
    species = json.loads((DATA / "raw" / "species.json").read_text())
    by_acc = {s["accession"]: genes(DATA / "raw" / f"{s['accession']}.gb") for s in species}
    aligner = Align.PairwiseAligner(mode="global", open_gap_score=-10, extend_gap_score=-0.5,
                                    substitution_matrix=substitution_matrices.load("BLOSUM62"))
    aa = {s["accession"]: [] for s in species}
    nt = {s["accession"]: [] for s in species}
    bounds = []
    for gene in GENES:
        ref_prot = by_acc[REFERENCE][gene][0]
        bounds.append({"gene": gene, "start": sum(len(x) for x in aa[REFERENCE]), "length": len(ref_prot)})
        for acc, g in by_acc.items():
            prot, seq = g[gene]
            aln = aligner.align(ref_prot, prot)[0]
            col_aa = ["-"] * len(ref_prot)
            col_nt = ["---"] * len(ref_prot)
            for (r0, r1), (q0, q1) in zip(*aln.aligned):
                for k in range(r1 - r0):
                    col_aa[r0 + k] = prot[q0 + k]
                    col_nt[r0 + k] = seq[3 * (q0 + k): 3 * (q0 + k) + 3]
            aa[acc].append("".join(col_aa))
            nt[acc].append("".join(col_nt))
    out = {
        "reference": REFERENCE,
        "genes": bounds,
        "species": [{**s, "aa": "".join(aa[s["accession"]]), "nt": "".join(nt[s["accession"]])} for s in species],
    }
    (DATA / "alignment.json").write_text(json.dumps(out), encoding="utf-8")
    for s in out["species"]:
        print(s["common"], len(s["aa"]), s["aa"].count("-"))


if __name__ == "__main__":
    main()
