export const MEASURES = {
  dna: { label: "DNA letters", unit: "differences per DNA letter" },
  protein: { label: "Protein letters", unit: "differences per amino acid" },
};

export function pDistance(a, b, measure) {
  let n = 0;
  let d = 0;
  if (measure === "protein") {
    for (let i = 0; i < a.length; i++) {
      const x = a[i];
      const y = b[i];
      if (x === "-" || y === "-" || x === "X" || y === "X") continue;
      n++;
      if (x !== y) d++;
    }
  } else {
    for (let i = 0; i < a.length; i++) {
      const x = a[i];
      const y = b[i];
      if (!"ACGT".includes(x) || !"ACGT".includes(y)) continue;
      n++;
      if (x !== y) d++;
    }
  }
  return d / n;
}

export function correct(p, measure) {
  if (measure === "protein") return -Math.log(1 - p);
  return -0.75 * Math.log(1 - (4 / 3) * p);
}

export function distances(species, measure, corrected) {
  const key = measure === "protein" ? "aa" : "nt";
  const n = species.length;
  const D = Array.from({ length: n }, () => new Float64Array(n));
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const p = pDistance(species[i][key], species[j][key], measure);
      D[i][j] = D[j][i] = corrected ? correct(p, measure) : p;
    }
  }
  return D;
}

export function njClades(D) {
  let nodes = D.map((_, i) => [i]);
  let M = D.map(row => Array.from(row));
  const clades = [];
  while (nodes.length > 2) {
    const m = nodes.length;
    const r = M.map(row => row.reduce((a, b) => a + b, 0));
    let best = Infinity;
    let bi = 0;
    let bj = 1;
    for (let i = 0; i < m; i++) {
      for (let j = i + 1; j < m; j++) {
        const q = (m - 2) * M[i][j] - r[i] - r[j];
        if (q < best) {
          best = q;
          bi = i;
          bj = j;
        }
      }
    }
    const joined = [...nodes[bi], ...nodes[bj]];
    clades.push(joined);
    const keep = nodes.map((_, k) => k).filter(k => k !== bi && k !== bj);
    const dn = keep.map(k => (M[bi][k] + M[bj][k] - M[bi][bj]) / 2);
    M = [...keep.map((k, x) => [...keep.map(l => M[k][l]), dn[x]]), [...dn, 0]];
    nodes = [...keep.map(k => nodes[k]), joined];
  }
  return clades;
}

export function buildTree(D, outgroup) {
  const n = D.length;
  const all = D.map((_, i) => i);
  const seen = new Set();
  const sets = [];
  for (const c of njClades(D)) {
    const side = c.includes(outgroup) ? all.filter(i => !c.includes(i)) : c;
    const key = [...side].sort((a, b) => a - b).join(",");
    if (side.length > 1 && side.length < n && !seen.has(key)) {
      seen.add(key);
      sets.push(side);
    }
  }
  sets.push(all);
  sets.sort((a, b) => a.length - b.length);
  const nodes = all.map(i => ({ id: i, leaf: true, height: 0, members: [i] }));
  const top = new Map(all.map(i => [i, i]));
  for (const members of sets) {
    const kids = [...new Set(members.map(i => top.get(i)))];
    let id = kids[0];
    for (let k = 1; k < kids.length; k++) {
      const a = nodes[id];
      const b = nodes[kids[k]];
      let sum = 0;
      for (const x of a.members) for (const y of b.members) sum += D[x][y];
      const height = Math.max(sum / (a.members.length * b.members.length) / 2, a.height, b.height);
      nodes.push({ id: nodes.length, leaf: false, left: a.id, right: b.id, height, members: [...a.members, ...b.members] });
      id = nodes.length - 1;
    }
    for (const i of members) top.set(i, id);
  }
  return nodes;
}

export function ageTable(species, timetree) {
  const index = new Map(species.map((s, i) => [s.accession, i]));
  const n = species.length;
  const T = Array.from({ length: n }, () => new Float64Array(n));
  const S = Array.from({ length: n }, () => new Int32Array(n));
  for (const t of timetree) {
    const i = index.get(t.a);
    const j = index.get(t.b);
    T[i][j] = T[j][i] = t.age;
    S[i][j] = S[j][i] = t.studies;
  }
  return { T, S };
}

const median = xs => {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

export function lca(nodes, i, j) {
  let best = null;
  for (const node of nodes) {
    if (node.leaf) continue;
    if (node.members.includes(i) && node.members.includes(j) && (!best || node.members.length < best.members.length)) best = node;
  }
  return best;
}

export function date(nodes, T, anchors) {
  const internal = nodes.filter(nd => !nd.leaf);
  for (const nd of internal) {
    const left = nodes[nd.left].members;
    const right = nodes[nd.right].members;
    const ages = [];
    for (const a of left) for (const b of right) ages.push(T[a][b]);
    nd.trueAge = median(ages);
    nd.anchor = false;
  }
  const rates = anchors.map(([i, j]) => {
    const nd = lca(nodes, i, j);
    nd.anchor = true;
    return nd.height / T[i][j];
  });
  const rate = median(rates);
  for (const nd of nodes) nd.age = nd.height / rate;
  return rate;
}

export const TOLERANCE = 1.25;

export function grade(nodes) {
  const graded = nodes.filter(nd => !nd.leaf && !nd.anchor);
  const ratios = graded.map(nd => nd.age / nd.trueAge);
  for (const nd of graded) nd.verdict = verdict(nd.age / nd.trueAge);
  return {
    total: graded.length,
    within: ratios.filter(r => Math.abs(Math.log(r)) < Math.log(TOLERANCE)).length,
    medianRatio: median(ratios),
  };
}

export function verdict(ratio) {
  if (ratio < 1 / TOLERANCE) return "young";
  if (ratio > TOLERANCE) return "old";
  return "ok";
}

export function cladeCheck(nodes, T) {
  const n = nodes.filter(nd => nd.leaf).length;
  const internal = nodes.filter(nd => !nd.leaf && nd.members.length < n);
  let correct = 0;
  for (const nd of internal) {
    const inside = new Set(nd.members);
    let maxIn = 0;
    let minOut = Infinity;
    for (const a of nd.members) {
      for (let b = 0; b < n; b++) {
        if (a === b) continue;
        if (inside.has(b)) maxIn = Math.max(maxIn, T[a][b]);
        else minOut = Math.min(minOut, T[a][b]);
      }
    }
    nd.real = maxIn < minOut;
    if (nd.real) correct++;
  }
  return { correct, total: internal.length };
}

export function tripletAgreement(nodes, T) {
  const n = nodes.filter(nd => nd.leaf).length;
  const depth = (i, j) => lca(nodes, i, j).members.length;
  let agree = 0;
  let total = 0;
  for (let a = 0; a < n; a++) {
    for (let b = a + 1; b < n; b++) {
      for (let c = b + 1; c < n; c++) {
        const t = [[T[a][b], 0], [T[a][c], 1], [T[b][c], 2]].sort((x, y) => x[0] - y[0]);
        if (t[1][0] - t[0][0] < 1e-6) continue;
        const h = [[depth(a, b), 0], [depth(a, c), 1], [depth(b, c), 2]].sort((x, y) => x[0] - y[0]);
        total++;
        if (h[0][1] === t[0][1]) agree++;
      }
    }
  }
  return { agree, total };
}

export function closestRelative(nodes, i, exclude) {
  let best = null;
  for (let j = 0; j < nodes.filter(nd => nd.leaf).length; j++) {
    if (j === i || exclude.includes(j)) continue;
    const h = lca(nodes, i, j).members.length;
    if (!best || h < best.h) best = { j, h };
  }
  return best.j;
}
