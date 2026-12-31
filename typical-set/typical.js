"use strict";

// Generate weights from the mode outwards so distant tails can underflow
// without losing the central terms. The endpoints have only one outcome.
function distribution(n, p) {
  const weights = new Float64Array(n + 1);
  const mode = Math.min(n, Math.floor((n + 1) * p));
  weights[mode] = 1;
  if (p === 0 || p === 1) return weights;
  const odds = p / (1 - p);
  for (let k = mode; k < n; k++) {
    weights[k + 1] = weights[k] * (n - k) / (k + 1) * odds;
  }
  for (let k = mode; k > 0; k--) {
    weights[k - 1] = weights[k] * k / (n - k + 1) / odds;
  }
  const total = weights.reduce((s, v) => s + v, 0);
  return weights.map(v => v / total);
}

function typicalSet(n, p, eps) {
  const fixed = p === 0 || p === 1;
  const entropy = fixed ? 0 : -p * Math.log2(p) - (1 - p) * Math.log2(1 - p);
  const slope = fixed ? 0 : Math.log2((1 - p) / p);
  // Under uniform counting, the share with k heads is Binomial(n, 1/2).
  const counts = distribution(n, 0.5);
  const chances = distribution(n, p);
  let low = n + 1, high = -1, fraction = 0, mass = 0;
  for (let k = 0; k <= n; k++) {
    // Difference between information per toss and entropy. Include equality.
    const matches = fixed ? k === n * p : Math.abs((k/n - p) * slope) <= eps + 1e-12;
    if (!matches) continue;
    low = Math.min(low, k);
    high = k;
    fraction += counts[k];
    mass += chances[k];
  }
  return {n, p, eps, entropy, counts, chances, low, high, fraction, mass};
}

const el = id => document.getElementById(id);
const percent = (value, complete = false) => {
  if (complete) return "100%";
  if (value === 0) return "0%";
  if (value >= 0.99995) return ">99.99%";
  if (value < 0.0001) {
    const [base, exponent] = (value * 100).toExponential(2).split("e");
    const power = Array.from(exponent, c => c === "-" ? "⁻" : "⁰¹²³⁴⁵⁶⁷⁸⁹"[Number(c)]).join("");
    return Number(base) + " × 10" + power + "%";
  }
  return Number((100 * value).toFixed(2)) + "%";
};
let state, pinned = false;

function paint(canvas, values, color, pale, k) {
  const {n, low, high} = state;
  const width = canvas.clientWidth, height = canvas.clientHeight;
  if (!width) return;
  const dpi = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * dpi);
  canvas.height = Math.round(height * dpi);
  const ctx = canvas.getContext("2d");
  ctx.scale(dpi, dpi);
  const base = height - 24;
  const step = (width - 40) / (n + 1);
  const x = i => 20 + i * step;
  const peak = Math.max(...values);
  const barHeight = i => (base - 12) * values[i] / peak;
  const gap = step > 3 ? Math.min(3, step / 5) : 0;
  if (low <= high) {
    ctx.fillStyle = "#f9ebce";
    ctx.fillRect(x(low), 6, step * (high - low + 1), base - 6);
    ctx.fillStyle = "#ba792c";
    for (const i of [low, high + 1]) ctx.fillRect(x(i) - 0.5, 6, 1, base - 6);
  }
  for (let i = 0; i <= n; i++) {
    ctx.fillStyle = i >= low && i <= high ? color : pale;
    const h = barHeight(i);
    ctx.fillRect(x(i) + gap/2, base - h, Math.max(1,step - gap), h);
  }
  ctx.fillStyle = "#9eaaa4";
  ctx.fillRect(x(0), base, step * (n + 1), 1);
  ctx.textAlign = "center";
  ctx.font = "12px Menlo, monospace";
  ctx.fillStyle = "#586662";
  const ticks = Math.min(n, width < 370 ? 4 : 5);
  for (let i = 0; i <= ticks; i++) {
    const tick = Math.round(i * n / ticks);
    ctx.fillText(String(tick), x(tick + 0.5), base + 17);
  }
  ctx.strokeStyle = "#263735";
  ctx.setLineDash([3, 3]);
  ctx.beginPath();
  ctx.moveTo(x(k + 0.5), 5);
  ctx.lineTo(x(k + 0.5), base);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x(k + 0.5), base - barHeight(k), 3.8, 0, 2 * Math.PI);
  ctx.fillStyle = "#263735";
  ctx.fill();
}

function inspect() {
  const {n, p, counts, chances, low, high} = state;
  const k = Number(el("k").value);
  el("headCount").textContent = k;
  const selected = k >= low && k <= high;
  const share = percent(counts[k]);
  const impossible = (p === 0 && k !== 0) || (p === 1 && k !== n);
  const chance = !impossible && chances[k] < 1e-300 ? "<10⁻²⁹⁸%" : percent(chances[k], !impossible && (p === 0 || p === 1));
  el("detail").textContent = k + (k === 1 ? " head" : " heads") +
    (selected ? " · Typical" : " · Atypical") + " · " + share + " of all sequences · " + chance + " probability";
  el("counts").setAttribute("aria-label", "Share of all sequences with "+k+" heads, "+share);
  el("chances").setAttribute("aria-label", "Probability of "+k+" heads, "+chance);
  paint(el("counts"), counts, "#285f82", "#7199b3", k);
  paint(el("chances"), chances, "#176555", "#74a39a", k);
}

function update() {
  const n = Number(el("n").value);
  const p = Number(el("bias").value) / 100;
  const eps = Number(el("eps").value) / 100;
  state = typicalSet(n, p, eps);
  const {low, high, entropy, fraction, mass} = state;
  el("prob").textContent = el("bias").value + "%";
  el("length").textContent = n.toLocaleString("en-US");
  el("tolerance").textContent = eps.toFixed(2) + " bits";
  el("eps").setAttribute("aria-valuetext", eps.toFixed(2) + " bits per toss");
  el("bias").setAttribute("aria-valuetext", el("prob").textContent);
  document.querySelectorAll("[data-n]").forEach(button => {
    button.setAttribute("aria-pressed", Number(button.dataset.n) === n);
  });
  const empty = low > high, all = low === 0 && high === n;
  const range = low === high ? String(low) : low + "–" + high;
  el("band").textContent = empty ? "No sequence meets this tolerance" :
    "Typical set · " + range + (high === 1 && low === 1 ? " head" : " heads") + " in " + n + (n === 1 ? " toss" : " tosses");
  el("fraction").textContent = percent(fraction, all);
  el("mass").textContent = percent(mass, all || p === 0 || p === 1);
  el("criterion").textContent = "Here the entropy is " + entropy.toFixed(3) +
    " bits per toss. " + (empty ? "Try widening the tolerance or increasing the number of tosses." :
    p === 0.5 ? "Every sequence has the same probability, so every sequence is typical." :
    p === 0 || p === 1 ? "Only one sequence can occur. It carries all the probability." :
    "The test accepts sequences between " + Math.max(0, entropy - eps).toFixed(3) + " and " +
      (entropy + eps).toFixed(3) + " bits per toss, inclusive.");
  const newLength = Number(el("k").max) !== n;
  if (newLength) pinned = false;
  el("k").max = n;
  if (newLength || !pinned) el("k").value = Math.round(p * n);
  inspect();
}

for (const id of ["bias","n","eps"]) el(id).addEventListener("input", update);
el("k").addEventListener("input", () => { pinned = true; inspect(); });
for (const canvas of document.querySelectorAll("canvas")) {
  function point(event) {
    const bounds = canvas.getBoundingClientRect();
    const position = (event.clientX - bounds.left - 20) / (bounds.width - 40);
    const k = Math.max(0, Math.min(state.n, Math.floor(position * (state.n + 1))));
    if (k !== Number(el("k").value)) {
      pinned = true;
      el("k").value = k;
      inspect();
    }
  }
  canvas.addEventListener("pointermove", point);
  canvas.addEventListener("pointerdown", point);
}
for (const button of document.querySelectorAll("[data-n]")) {
  button.onclick = () => { el("n").value = button.dataset.n; update(); };
}
el("fair").onclick = () => { el("bias").value = 50; update(); };
el("reset").onclick = () => {
  pinned = false;
  for (const e of document.querySelectorAll("input")) e.value = e.defaultValue;
  update();
};
// Match the notebook's 100-toss example, including when Reset is pressed.
if (document.body.classList.contains("embedded")) el("eps").defaultValue = "1";
update();
new ResizeObserver(inspect).observe(el("counts"));
