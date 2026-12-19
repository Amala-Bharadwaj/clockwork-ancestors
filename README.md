# Clockwork Ancestors

Clockwork Ancestors dates the mammal family tree from mitochondrial DNA in the browser and grades every date against the TimeTree answer key.

Live site: https://amala-bharadwaj.github.io/clockwork-ancestors/

## What it does

The page loads the complete mitochondrial genomes of 27 mammals from NCBI RefSeq, from humans and chimpanzees to whales, bats, an opossum and the platypus. It counts how many DNA letters (or protein letters) differ between every pair of species and builds a family tree from those differences. You pin one split whose age you trust, for example whales and hippos at 53 million years. That split sets the clock rate, and every other split in the tree gets a date from its DNA alone.

Each date is then compared with the TimeTree 5 consensus age for the same split. A green bar means the DNA date is within 25 percent of TimeTree, red means the DNA says the split is too young, and purple means too old. The page also checks whether each branching group in the DNA tree is a real group according to TimeTree, and it names the whale's closest living relative as the DNA sees it.

A second chart plots DNA difference against TimeTree age for all 351 species pairs. A perfect clock would put every pair on a straight line. Old pairs fall below it because a DNA letter can change more than once, so differences stop piling up. This is called saturation, and the correction switch (Jukes-Cantor for DNA, Poisson for protein) estimates the hidden changes.

## Results

All numbers below come from `pipeline/results.mjs` run on the data in `docs/data.json`, and the full table is in `results.md`.

The whale's closest living relative in the DNA tree is the hippopotamus, which matches the accepted result and the TimeTree ages. 21 of the 25 branching groups in the tree are real groups according to TimeTree. The four that are not all come from the same known weak spot: mitochondrial DNA places the mouse and rat outside the other placental mammals instead of next to primates and rabbits.

Where you pin the clock matters more than which letters you count. With corrected DNA distances, pinning the 6.5 million year human and chimpanzee split dates the other splits at a median of 0.26 times their TimeTree age, and only 1 of 25 lands within 25 percent. Pinning whales and hippos (53 million years) gives a median of 0.91 and 10 of 25 within 25 percent. Pinning primates and rodents (84 million years) gives 13 of 25. A shallow pin sets the rate from a part of the tree where saturation has not happened yet, so every deep split looks far too young.

## How it works

1. `pipeline/fetch.py` downloads the 27 RefSeq mitochondrial genomes from NCBI E-utilities.
2. `pipeline/timetree.py` fetches the TimeTree pairwise age for all 351 species pairs from the TimeTree API.
3. `pipeline/align.py` aligns each of the 13 protein-coding genes to the human gene by amino acid (Biopython, BLOSUM62) and carries the codons along with their amino acids.
4. `pipeline/build_data.py` writes `docs/data.json`.
5. In the browser, `docs/clock.js` computes the distances, builds the tree by neighbor joining rooted on the platypus, sets each split's height to half the average distance between its two sides, divides by the clock rate from the pinned split, and grades every split.

To rebuild the data, run the four Python scripts in order from the `pipeline` folder (Python 3.11 with Biopython). To run the site, serve the `docs` folder with any static server.

## Limitations

The clock is a strict clock with one rate for the whole tree, so fast-evolving lineages such as rodents come out too old or too young depending on the pin. Split heights are averages, and where a child split comes out older than its parent the parent is raised to match, so a few splits sit at the same date. Mitochondrial DNA is one maternally inherited genome and does not recover every deep branch. The 25 percent tolerance is a fixed choice for the display, not a statistical test.

## Sources

NCBI RefSeq mitochondrial genomes: NC_012920, NC_001643, NC_011120, NC_002083, NC_005943, NC_025586, NC_005089, NC_001665, NC_001913, NC_002008, NC_001700, NC_003427, NC_001325, NC_001640, NC_001808, NC_000845, NC_006853, NC_001941, NC_000889, NC_001601, NC_012059, NC_002612, NC_029346, NC_000934, NC_001821, NC_006299, NC_000891.

Kumar S, Suleski M, Craig JM, et al. TimeTree 5: An Expanded Resource for Species Divergence Times. Molecular Biology and Evolution 39 (2022), msac174. Pairwise ages from https://timetree.org/api.

Jukes TH, Cantor CR. Evolution of protein molecules. In Mammalian Protein Metabolism (1969), 21 to 132.

Saitou N, Nei M. The neighbor-joining method: a new method for reconstructing phylogenetic trees. Molecular Biology and Evolution 4 (1987), 406 to 425.

D3 (https://d3js.org) draws the charts.
