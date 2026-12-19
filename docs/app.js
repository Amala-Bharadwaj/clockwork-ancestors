import { ageTable, buildTree, cladeCheck, closestRelative, date, distances, grade, verdict, MEASURES } from "./clock.js";

const d3 = window.d3;
const data = await (await fetch("data.json")).json();
const species = data.species;
const { T } = ageTable(species, data.timetree);
const idx = name => species.findIndex(s => s.common === name);
const OUTGROUP = idx("Platypus");

const PRESETS = [
  { id: "hc", label: "Human and chimpanzee", pair: ["Human", "Chimpanzee"] },
  { id: "mr", label: "Mouse and rat", pair: ["House mouse", "Brown rat"] },
  { id: "wh", label: "Whales and hippos", pair: ["Hippopotamus", "Blue whale"] },
  { id: "cd", label: "Cats and dogs", pair: ["Cat", "Dog"] },
  { id: "hr", label: "Horse and rhino", pair: ["Horse", "White rhinoceros"] },
  { id: "hm", label: "Primates and rodents", pair: ["Human", "House mouse"] },
];

const GROUPS = [
  ["African apes", "Human,Chimpanzee,Gorilla"],
  ["Great apes", "Human,Chimpanzee,Gorilla,Sumatran orangutan"],
  ["Apes and Old World monkeys", "Human,Chimpanzee,Gorilla,Sumatran orangutan,Rhesus macaque"],
  ["Primates", "Human,Chimpanzee,Gorilla,Sumatran orangutan,Rhesus macaque,Marmoset"],
  ["Whales and dolphins", "Blue whale,Bottlenose dolphin"],
  ["Whales and hippos", "Hippopotamus,Blue whale,Bottlenose dolphin"],
  ["Cow and sheep", "Cow,Sheep"],
  ["Ruminants, hippos and whales", "Cow,Sheep,Hippopotamus,Blue whale,Bottlenose dolphin"],
  ["Even-toed hoofed mammals and whales", "Pig,Cow,Sheep,Hippopotamus,Blue whale,Bottlenose dolphin"],
  ["Carnivores", "Dog,Cat,Brown bear,Harbor seal"],
  ["Dog-like carnivores", "Dog,Brown bear,Harbor seal"],
  ["Bear and seal", "Brown bear,Harbor seal"],
  ["Horse and rhino", "Horse,White rhinoceros"],
  ["Bats", "Ryukyu flying fox,Greater mouse-eared bat"],
  ["Mouse and rat", "House mouse,Brown rat"],
  ["Rodents and rabbits", "House mouse,Brown rat,Rabbit"],
  ["Elephant and armadillo", "African elephant,Nine-banded armadillo"],
].map(([name, list]) => [list.split(",").map(idx).sort((a, b) => a - b).join(","), name]);
const GROUP_NAMES = new Map(GROUPS);
GROUP_NAMES.set(species.map((_, i) => i).filter(i => i !== OUTGROUP).join(","), "Live-bearing mammals");
GROUP_NAMES.set(species.map((_, i) => i).filter(i => i !== OUTGROUP && i !== idx("Gray short-tailed opossum")).join(","), "Placental mammals");

const PERIODS = [
  { name: "Jurassic", from: 201.4, to: 145, color: "#34B2C9" },
  { name: "Cretaceous", from: 145, to: 66, color: "#7FC64E" },
  { name: "Paleogene", from: 66, to: 23.03, color: "#FD9A52" },
  { name: "Neogene", from: 23.03, to: 2.58, color: "#FFE619" },
  { name: "", from: 2.58, to: 0, color: "#F9F97F" },
];
const COLORS = { ok: "#2d7d46", young: "#c8412b", old: "#6b4bb8" };
const VERDICT_TEXT = { ok: "within 25 percent", young: "too young", old: "too old" };

const hash = new URLSearchParams(location.hash.slice(1));
const state = {
  measure: hash.get("m") === "protein" ? "protein" : "dna",
  corrected: hash.get("c") !== "0",
  anchors: (hash.get("pin") || "wh").split("+").map(id => PRESETS.find(p => p.id === id)).filter(Boolean).map(p => p.pair.map(idx)),
};
if (!state.anchors.length) state.anchors = [PRESETS[2].pair.map(idx)];

const keyOf = members => [...members].sort((a, b) => a - b).join(",");
const fmt = x => (x >= 10 ? x.toFixed(0) : x.toFixed(1));
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const DUR = reduced ? 0 : 750;

const describe = members => {
  const name = GROUP_NAMES.get(keyOf(members));
  if (name) return name;
  if (members.length === 1) return species[members[0]].common;
  if (members.length === 2) return members.map(i => species[i].common).join(" and ");
  return `${members.length} species with the ${species[members[0]].common.toLowerCase()}`;
};

let model;

function compute() {
  const cacheKey = `${state.measure}${state.corrected}`;
  compute.cache ??= new Map();
  if (!compute.cache.has(cacheKey)) {
    const D = distances(species, state.measure, state.corrected);
    compute.cache.set(cacheKey, { D, nodes: buildTree(D, OUTGROUP) });
  }
  const { D, nodes } = compute.cache.get(cacheKey);
  const rate = date(nodes, T, state.anchors);
  const score = grade(nodes);
  const clades = cladeCheck(nodes, T);
  const whale = closestRelative(nodes, idx("Blue whale"), [idx("Bottlenose dolphin")]);
  model = { D, nodes, rate, score, clades, whale, root: nodes[nodes.length - 1] };
}

const svg = d3.select("#tree");
const gBands = svg.append("g");
const gAxis = svg.append("g").attr("class", "axis");
const gLinks = svg.append("g").attr("fill", "none").attr("stroke", "#1e1b17").attr("stroke-width", 1.6);
const gErr = svg.append("g");
const gNodes = svg.append("g");
const gLeaves = svg.append("g");
const tip = document.getElementById("tip");

function showTip(html, event) {
  tip.innerHTML = html;
  tip.hidden = false;
  tip.style.left = `${event.clientX + 14}px`;
  tip.style.top = `${event.clientY + 14}px`;
}
const hideTip = () => { tip.hidden = true; };

function drawTree() {
  const { clientWidth: width, clientHeight: height } = svg.node();
  const m = { top: 52, right: 330, bottom: 34, left: 12 };
  const { nodes, root } = model;
  const internal = nodes.filter(nd => !nd.leaf);
  const maxAge = Math.max(205, ...internal.map(nd => Math.max(nd.age, nd.trueAge))) * 1.03;
  const x = d3.scaleLinear().domain([maxAge, 0]).range([m.left, width - m.right]);

  const order = [];
  const walk = nd => (nd.leaf ? order.push(nd.id) : (walk(nodes[nd.left]), walk(nodes[nd.right])));
  walk(root);
  const step = (height - m.top - m.bottom) / (order.length - 1);
  const y = new Map(order.map((id, k) => [id, m.top + k * step]));
  const yOf = nd => (nd.leaf ? y.get(nd.id) : (yOf(nodes[nd.left]) + yOf(nodes[nd.right])) / 2);
  const ys = new Map(nodes.map(nd => [nd.id, yOf(nd)]));
  const t = svg.transition().duration(DUR).ease(d3.easeCubicInOut);

  const bands = gBands.selectAll("g.band").data(PERIODS, p => p.name);
  const be = bands.enter().append("g").attr("class", "band");
  be.append("rect").attr("fill", p => p.color).attr("opacity", 0.2);
  be.append("text").attr("class", "period-label").attr("text-anchor", "middle");
  bands.merge(be).select("rect").transition(t)
    .attr("x", p => x(Math.min(p.from, maxAge))).attr("width", p => Math.max(0, x(p.to) - x(Math.min(p.from, maxAge))))
    .attr("y", m.top - 22).attr("height", height - m.top - m.bottom + 34);
  bands.merge(be).select("text").transition(t)
    .attr("x", p => (x(Math.min(p.from, maxAge)) + x(p.to)) / 2).attr("y", m.top - 8).text(p => p.name);

  const kpg = gBands.selectAll("g.kpg").data([66]);
  const ke = kpg.enter().append("g").attr("class", "kpg-g");
  ke.append("line").attr("stroke", "#1e1b17").attr("stroke-dasharray", "4 4").attr("opacity", 0.6);
  ke.append("text").attr("class", "kpg").attr("text-anchor", "start").text("Asteroid impact, 66 million years ago");
  const kk = gBands.selectAll("g.kpg-g");
  kk.select("line").transition(t).attr("x1", x(66)).attr("x2", x(66)).attr("y1", m.top - 26).attr("y2", height - m.bottom + 12);
  kk.select("text").transition(t).attr("x", x(66)).attr("y", m.top - 30).attr("text-anchor", "middle");

  gAxis.attr("transform", `translate(0,${height - m.bottom + 12})`).transition(t)
    .call(d3.axisBottom(x).ticks(10).tickFormat(v => (v === 0 ? "today" : `${v}`)).tickSizeOuter(0));
  gAxis.selectAll(".axis-title").data([0]).join("text").attr("class", "axis-title")
    .attr("x", width - m.right + 40).attr("y", 17).attr("text-anchor", "start").text("million years ago");

  const links = nodes.filter(nd => nd !== root).map(child => {
    const parent = nodes.find(p => !p.leaf && (p.left === child.id || p.right === child.id));
    return { key: keyOf(child.members), d: `M${x(parent.age)},${ys.get(parent.id)}V${ys.get(child.id)}H${x(child.age)}` };
  });
  gLinks.selectAll("path").data(links, l => l.key).join(
    enter => enter.append("path").attr("d", l => l.d).attr("opacity", 0).call(e => e.transition(t).attr("opacity", 1)),
    update => update.call(u => u.transition(t).attr("d", l => l.d)),
    exit => exit.transition(t).attr("opacity", 0).remove(),
  );

  gErr.selectAll("line").data(internal.filter(nd => !nd.anchor), nd => keyOf(nd.members)).join(
    enter => enter.append("line").attr("stroke-width", 5).attr("stroke-linecap", "round").attr("opacity", 0)
      .attr("x1", nd => x(nd.age)).attr("x2", nd => x(nd.age)).attr("y1", nd => ys.get(nd.id)).attr("y2", nd => ys.get(nd.id)),
    update => update,
    exit => exit.transition(t).attr("opacity", 0).remove(),
  ).transition(t).attr("opacity", 0.75).attr("stroke", nd => COLORS[nd.verdict])
    .attr("x1", nd => x(nd.age)).attr("x2", nd => x(nd.trueAge)).attr("y1", nd => ys.get(nd.id)).attr("y2", nd => ys.get(nd.id));

  const node = gNodes.selectAll("g.node").data(internal, nd => keyOf(nd.members)).join(
    enter => {
      const g = enter.append("g").attr("class", "node").attr("tabindex", 0)
        .attr("transform", nd => `translate(${x(nd.age)},${ys.get(nd.id)})`).attr("opacity", 0);
      g.append("circle").attr("class", "truth").attr("r", 5.5).attr("fill", "#f3ecdf").attr("stroke", "#1e1b17").attr("stroke-width", 2);
      g.append("path").attr("class", "cross").attr("d", "M-5,-5L5,5M5,-5L-5,5").attr("stroke", "#c8412b").attr("stroke-width", 2.4).attr("transform", "translate(0,-13)");
      g.append("rect").attr("class", "pin").attr("x", -7).attr("y", -7).attr("width", 14).attr("height", 14).attr("transform", "rotate(45)").attr("fill", "#a8741f").attr("stroke", "#1e1b17");
      g.append("circle").attr("class", "dot").attr("r", 5.5).attr("fill", "#1e1b17");
      g.append("circle").attr("class", "hit").attr("r", 14).attr("fill", "transparent");
      g.on("mouseenter focus", (_, nd) => showDetail(nd))
        .on("click", (event, nd) => pinNode(nd, event.shiftKey))
        .on("keydown", (event, nd) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); pinNode(nd, event.shiftKey); } });
      return g;
    },
    update => update,
    exit => exit.transition(t).attr("opacity", 0).remove(),
  );
  node.transition(t).attr("opacity", 1).attr("transform", nd => `translate(${x(nd.age)},${ys.get(nd.id)})`);
  node.select(".truth").transition(t).attr("cx", nd => (nd.anchor ? 0 : x(nd.trueAge) - x(nd.age))).attr("opacity", nd => (nd.anchor ? 0 : 1));
  node.select(".pin").attr("display", nd => (nd.anchor ? null : "none"));
  node.select(".dot").attr("display", nd => (nd.anchor ? "none" : null));
  node.select(".cross").attr("display", nd => (nd.real === false ? null : "none"));

  const leaves = gLeaves.selectAll("g.leaf").data(nodes.filter(nd => nd.leaf), nd => nd.id).join(enter => {
    const g = enter.append("g").attr("class", "leaf");
    g.append("circle").attr("r", 3).attr("fill", "#1e1b17");
    const label = g.append("text").attr("class", "leaf-label").attr("x", 10).attr("dy", "0.35em");
    label.append("tspan").text(nd => species[nd.id].common);
    label.append("tspan").attr("class", "leaf-sci").attr("dx", 8).text(nd => species[nd.id].scientific);
    g.on("mousemove", (event, nd) => showTip(`<b>${species[nd.id].common}</b><br><i>${species[nd.id].scientific}</i><br>NCBI ${species[nd.id].accession}`, event))
      .on("mouseleave", hideTip);
    g.attr("transform", nd => `translate(${x(0)},${ys.get(nd.id)})`);
    return g;
  });
  leaves.transition(t).attr("transform", nd => `translate(${x(0)},${ys.get(nd.id)})`);
}

function showDetail(nd) {
  const el = document.getElementById("detail");
  const left = describe(model.nodes[nd.left].members);
  const right = describe(model.nodes[nd.right].members);
  const ratio = nd.age / nd.trueAge;
  const v = verdict(ratio);
  const group = describe(nd.members);
  const named = GROUP_NAMES.has(keyOf(nd.members));
  el.innerHTML = `
    <h2>3. Look at one split</h2>
    <p class="name">${named ? group + ": " : ""}${left} split from ${right}</p>
    <div class="vs">
      <div><small>Date from DNA</small><strong>${fmt(nd.age)}</strong> <small>million years ago</small></div>
      <div><small>TimeTree age</small><strong>${fmt(nd.trueAge)}</strong> <small>million years ago</small></div>
    </div>
    ${nd.anchor
      ? `<p>This is a pinned split. Its age sets the clock rate, so it is not graded.</p>`
      : `<p>The DNA date is ${ratio.toFixed(2)} times the TimeTree age: <span class="verdict ${v}">${VERDICT_TEXT[v]}</span>.</p>`}
    ${nd.real === false ? `<p><b>Not a real group.</b> TimeTree says some of these species are closer to a species outside this branch.</p>` : ""}
    <p class="hint">Click to pin this split instead. Shift-click to pin it as well.</p>`;
}

function pinNode(nd, add) {
  const pair = [model.nodes[nd.left].members[0], model.nodes[nd.right].members[0]];
  state.anchors = add ? [...state.anchors, pair] : [pair];
  update();
  showDetail(model.nodes.find(n => keyOf(n.members) === keyOf(nd.members)) ?? nd);
}

const anchorBox = document.getElementById("anchors");
for (const p of PRESETS) {
  const [a, b] = p.pair.map(idx);
  const btn = document.createElement("button");
  btn.dataset.id = p.id;
  btn.innerHTML = `<span>${p.label}</span><b>${fmt(T[a][b])} My</b>`;
  btn.addEventListener("click", event => {
    state.anchors = event.shiftKey ? [...state.anchors, [a, b]] : [[a, b]];
    update();
  });
  anchorBox.append(btn);
}

document.querySelectorAll("#measure button").forEach(btn => btn.addEventListener("click", () => {
  state.measure = btn.dataset.v;
  update();
}));
document.getElementById("corrected").addEventListener("change", e => {
  state.corrected = e.target.checked;
  update();
});

function drawPanel() {
  const { score, clades, whale } = model;
  d3.select("#within").transition().duration(DUR).tween("text", function () {
    const i = d3.interpolateRound(+this.textContent || 0, score.within);
    return tt => { this.textContent = i(tt); };
  });
  document.getElementById("total").textContent = score.total;
  document.getElementById("ratio").textContent = `${score.medianRatio.toFixed(2)} x real age`;
  document.getElementById("clades").textContent = `${clades.correct} of ${clades.total}`;
  document.getElementById("whale").textContent = species[whale].common;
  document.querySelectorAll("#measure button").forEach(b => b.setAttribute("aria-pressed", b.dataset.v === state.measure));
  document.getElementById("corrected").checked = state.corrected;
  const pinned = new Set(state.anchors.map(keyOf));
  anchorBox.querySelectorAll("button").forEach(b => {
    const p = PRESETS.find(q => q.id === b.dataset.id);
    b.setAttribute("aria-pressed", pinned.has(keyOf(p.pair.map(idx))));
  });
}

const sc = d3.select("#scatter");
const scG = sc.append("g");
const scAxisX = sc.append("g").attr("class", "axis");
const scAxisY = sc.append("g").attr("class", "axis");
const scLine = sc.append("line").attr("stroke", "#a8741f").attr("stroke-width", 2.5);
const scDots = sc.append("g");
const pairs = data.timetree.map(p => ({ i: species.findIndex(s => s.accession === p.a), j: species.findIndex(s => s.accession === p.b), age: p.age, studies: p.studies }));

function drawScatter() {
  const { clientWidth: width, clientHeight: height } = sc.node();
  const m = { top: 14, right: 20, bottom: 44, left: 64 };
  const { D, rate } = model;
  const pts = pairs.map(p => ({ ...p, d: D[p.i][p.j], key: `${p.i}-${p.j}` }));
  pts.forEach(p => { p.v = verdict(p.d / (2 * rate) / p.age); });
  const x = d3.scaleLinear().domain([0, 190]).range([m.left, width - m.right]);
  const y = d3.scaleLinear().domain([0, d3.max(pts, p => p.d) * 1.08]).range([height - m.bottom, m.top]);
  const t = sc.transition().duration(DUR).ease(d3.easeCubicInOut);
  scAxisX.attr("transform", `translate(0,${height - m.bottom})`).call(d3.axisBottom(x).ticks(8));
  scAxisY.attr("transform", `translate(${m.left},0)`).transition(t).call(d3.axisLeft(y).ticks(6));
  scG.selectAll("text").data([0]).join("text").attr("class", "leaf-sci").attr("x", width - m.right).attr("y", height - 6).attr("text-anchor", "end").text("TimeTree age of the split, million years ago");
  scG.selectAll("text.yl").data([0]).join("text").attr("class", "leaf-sci yl").attr("transform", `translate(14,${m.top}) rotate(90)`).text(MEASURES[state.measure].unit + (state.corrected ? ", corrected" : ""));
  const lineEnd = Math.min(190, y.domain()[1] / (2 * rate));
  scLine.transition(t).attr("x1", x(0)).attr("y1", y(0)).attr("x2", x(lineEnd)).attr("y2", y(2 * rate * lineEnd));
  scDots.selectAll("circle").data(pts, p => p.key).join(enter => enter.append("circle").attr("r", 4.2).attr("cx", p => x(p.age)).attr("cy", p => y(p.d))
    .on("mousemove", (event, p) => showTip(`<b>${species[p.i].common} and ${species[p.j].common}</b><br>TimeTree ${fmt(p.age)} My, ${p.studies} studies<br>DNA date ${fmt(p.d / (2 * model.rate))} My`, event))
    .on("mouseleave", hideTip))
    .transition(t).attr("cx", p => x(p.age)).attr("cy", p => y(p.d)).attr("fill", p => COLORS[p.v]).attr("opacity", 0.7);
  const ok = pts.filter(p => p.v === "ok").length;
  document.getElementById("sat-note").textContent = `With this pin, ${ok} of ${pts.length} species pairs sit within 25 percent of the line.`;
}

function update() {
  compute();
  drawTree();
  drawPanel();
  drawScatter();
  const ids = state.anchors.map(a => PRESETS.find(p => keyOf(p.pair.map(idx)) === keyOf(a))?.id).filter(Boolean);
  history.replaceState(null, "", `#m=${state.measure}&c=${state.corrected ? 1 : 0}${ids.length === state.anchors.length ? `&pin=${ids.join("+")}` : ""}`);
}

update();
const whaleNode = model.nodes.find(nd => GROUP_NAMES.get(keyOf(nd.members)) === "Whales and hippos");
if (whaleNode) showDetail(whaleNode);
let resizeTimer;
addEventListener("resize", () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(() => { drawTree(); drawScatter(); }, 150); });
