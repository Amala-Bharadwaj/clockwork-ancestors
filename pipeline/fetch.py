import json
import time
import urllib.parse
import urllib.request
from pathlib import Path

RAW = Path(__file__).resolve().parents[1] / "data" / "raw"
EUTILS = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/"

SPECIES = [
    ("NC_012920", "Homo sapiens", "Human", "Primates"),
    ("NC_001643", "Pan troglodytes", "Chimpanzee", "Primates"),
    ("NC_011120", "Gorilla gorilla", "Gorilla", "Primates"),
    ("NC_002083", "Pongo abelii", "Sumatran orangutan", "Primates"),
    ("NC_005943", "Macaca mulatta", "Rhesus macaque", "Primates"),
    ("NC_025586", "Callithrix jacchus", "Marmoset", "Primates"),
    ("NC_005089", "Mus musculus", "House mouse", "Rodents and rabbits"),
    ("NC_001665", "Rattus norvegicus", "Brown rat", "Rodents and rabbits"),
    ("NC_001913", "Oryctolagus cuniculus", "Rabbit", "Rodents and rabbits"),
    ("NC_002008", "Canis lupus familiaris", "Dog", "Carnivores"),
    ("NC_001700", "Felis catus", "Cat", "Carnivores"),
    ("NC_003427", "Ursus arctos", "Brown bear", "Carnivores"),
    ("NC_001325", "Phoca vitulina", "Harbor seal", "Carnivores"),
    ("NC_001640", "Equus caballus", "Horse", "Hoofed mammals"),
    ("NC_001808", "Ceratotherium simum", "White rhinoceros", "Hoofed mammals"),
    ("NC_000845", "Sus scrofa", "Pig", "Hoofed mammals"),
    ("NC_006853", "Bos taurus", "Cow", "Hoofed mammals"),
    ("NC_001941", "Ovis aries", "Sheep", "Hoofed mammals"),
    ("NC_000889", "Hippopotamus amphibius", "Hippopotamus", "Hoofed mammals"),
    ("NC_001601", "Balaenoptera musculus", "Blue whale", "Whales"),
    ("NC_012059", "Tursiops truncatus", "Bottlenose dolphin", "Whales"),
    ("NC_002612", "Pteropus dasymallus", "Ryukyu flying fox", "Bats"),
    ("NC_029346", "Myotis myotis", "Greater mouse-eared bat", "Bats"),
    ("NC_000934", "Loxodonta africana", "African elephant", "Afrotheria and Xenarthra"),
    ("NC_001821", "Dasypus novemcinctus", "Nine-banded armadillo", "Afrotheria and Xenarthra"),
    ("NC_006299", "Monodelphis domestica", "Gray short-tailed opossum", "Marsupials and monotremes"),
    ("NC_000891", "Ornithorhynchus anatinus", "Platypus", "Marsupials and monotremes"),
]


def get(url):
    with urllib.request.urlopen(url, timeout=60) as r:
        return r.read().decode()


def main():
    RAW.mkdir(parents=True, exist_ok=True)
    meta = []
    for acc, sci, common, group in SPECIES:
        gb = get(EUTILS + "efetch.fcgi?" + urllib.parse.urlencode({"db": "nuccore", "id": acc, "rettype": "gb", "retmode": "text"}))
        time.sleep(0.4)
        organism = gb.split("  ORGANISM  ")[1].split("\n")[0].strip()
        taxid = gb.split('/db_xref="taxon:')[1].split('"')[0]
        (RAW / f"{acc}.gb").write_text(gb, encoding="utf-8")
        meta.append({"scientific": organism, "common": common, "group": group, "accession": acc, "taxid": int(taxid)})
        print(acc, organism, taxid)
    (RAW / "species.json").write_text(json.dumps(meta, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main()
