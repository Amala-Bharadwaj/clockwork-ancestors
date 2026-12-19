import { readFileSync, writeFileSync } from "node:fs";
import { ageTable, buildTree, cladeCheck, date, distances, grade } from "../docs/clock.js";

const data = JSON.parse(readFileSync(new URL("../docs/data.json", import.meta.url)));
const species = data.species;
const { T } = ageTable(species, data.timetree);
const idx = n => species.findIndex(s => s.common === n);
const pins = [
  ["Human and chimpanzee", "Human", "Chimpanzee"],
  ["Mouse and rat", "House mouse", "Brown rat"],
  ["Whales and hippos", "Hippopotamus", "Blue whale"],
  ["Cats and dogs", "Cat", "Dog"],
  ["Horse and rhino", "Horse", "White rhinoceros"],
  ["Primates and rodents", "Human", "House mouse"],
];
const rows = ["| Count | Correction | Pinned split | Splits within 25 percent | Median DNA date / TimeTree age | Real groups |", "|---|---|---|---|---|---|"];
for (const measure of ["dna", "protein"]) {
  for (const corrected of [false, true]) {
    const nodes = buildTree(distances(species, measure, corrected), idx("Platypus"));
    const clades = cladeCheck(nodes, T);
    for (const [label, a, b] of pins) {
      date(nodes, T, [[idx(a), idx(b)]]);
      const g = grade(nodes);
      rows.push(`| ${measure === "dna" ? "DNA letters" : "Protein letters"} | ${corrected ? "on" : "off"} | ${label} | ${g.within} of ${g.total} | ${g.medianRatio.toFixed(2)} | ${clades.correct} of ${clades.total} |`);
    }
  }
}
const nodes = buildTree(distances(species, "dna", true), idx("Platypus"));
cladeCheck(nodes, T);
const wrong = nodes.filter(nd => nd.real === false).map(nd => nd.members.map(i => species[i].common).join(", "));
const out = `${rows.join("\n")}\n\nGroups in the DNA tree (corrected) that TimeTree says are not real:\n\n${wrong.map(w => `- ${w}`).join("\n")}\n`;
writeFileSync(new URL("../results.md", import.meta.url), out);
console.log(out);
