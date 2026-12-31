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
  let total = 0;
  for (const weight of weights) total += weight;
  for (let k = 0; k <= n; k++) weights[k] /= total;
  return weights;
}

function typicalSet(n, p, eps) {
  const fixed = p === 0 || p === 1;
  const entropy = fixed ? 0 : -p * Math.log2(p) - (1 - p) * Math.log2(1 - p);
  const slope = fixed ? 0 : Math.log2((1 - p) / p);
  // Under uniform counting, the share with k heads is Binomial(n, 1/2).
  const counts = state?.n === n ? state.counts : distribution(n, 0.5);
  const chances = p === 0.5 ? counts :
    state?.n === n && state.p === p ? state.chances : distribution(n, p);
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
const formatCount = new Intl.NumberFormat("en-US").format;
function scientific(base, exponent) {
  const power = Array.from(String(exponent), c => c === "-" ? "⁻" : "⁰¹²³⁴⁵⁶⁷⁸⁹"[Number(c)]).join("");
  return Number(base) + " × 10" + power + "%";
}

// At large N a nonempty typical set can occupy much less than 10^-308
// of all sequences. Sum relative to the largest term in that tail.
const logFactorial = [0];
function sequenceShare(value, n, low, high) {
  if (low > high || value >= 1e-300) return percent(value, low === 0 && high === n);
  for (let i = logFactorial.length; i <= n; i++) {
    logFactorial.push(logFactorial[i - 1] + Math.log10(i));
  }
  // Reflect the upper tail to the lower one by symmetry.
  const k = Math.min(high, n - low);
  let sum = 1, term = 1;
  for (let i = k; i > k - (high - low); i--) {
    term *= i / (n - i + 1);
    sum += term;
    if (term < Number.EPSILON) break;
  }
  const log = logFactorial[n] - logFactorial[k] - logFactorial[n - k]
    - n * Math.log10(2) + Math.log10(sum) + 2;
  const exponent = Math.floor(log);
  const base = Number((10 ** (log - exponent)).toPrecision(3));
  return base === 10 ? scientific(1, exponent + 1) : scientific(base, exponent);
}
const percent = (value, complete = false) => {
  if (complete) return "100%";
  if (value === 0) return "0%";
  if (value >= 0.99995) return ">99.99%";
  if (value < 0.0001) {
    const [base, exponent] = (value * 100).toExponential(2).split("e");
    return scientific(base, exponent);
  }
  return Number((100 * value).toFixed(2)) + "%";
};
let state, pinned = false;

function paint(canvas, values, p, color, pale, k) {
  const {n, low, high} = state;
  const width = canvas.clientWidth, height = canvas.clientHeight;
  if (!width) return;
  const dpi = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * dpi);
  canvas.height = Math.round(height * dpi);
  const ctx = canvas.getContext("2d");
  ctx.scale(dpi, dpi);
  const base = height - 24;
  const margin = n >= 10000 ? 28 : 20;
  const pixels = width - 2 * margin;
  const step = pixels / (n + 1);
  const x = i => margin + i * step;
  const mode = Math.min(n, Math.floor((n + 1) * p));
  const peak = values[mode];
  const barHeight = i => (base - 12) * values[i] / peak;
  const gap = step > 3 ? Math.min(3, step / 5) : 0;
  if (low <= high) {
    ctx.fillStyle = "#f9ebce";
    ctx.fillRect(x(low), 6, step * (high - low + 1), base - 6);
    ctx.fillStyle = "#ba792c";
    for (const i of [low, high + 1]) ctx.fillRect(x(i) - 0.5, 6, 1, base - 6);
  }
  // When bars are narrower than a pixel, draw the tallest bar in each
  // column. A binomial distribution peaks at the count nearest its mode.
  const columns = Math.min(n + 1, pixels);
  for (let j = 0; j < columns; j++) {
    const first = Math.floor(j * (n + 1) / columns);
    const last = Math.floor((j + 1) * (n + 1) / columns) - 1;
    const i = Math.max(first, Math.min(mode, last));
    ctx.fillStyle = i >= low && i <= high ? color : pale;
    const h = barHeight(i);
    ctx.fillRect(margin + j * pixels / columns + gap/2, base - h, pixels / columns - gap, h);
  }
  ctx.fillStyle = "#9eaaa4";
  ctx.fillRect(x(0), base, step * (n + 1), 1);
  ctx.textAlign = "center";
  ctx.font = "12px Menlo, monospace";
  ctx.fillStyle = "#586662";
  const ticks = Math.min(n, width < 280 && n >= 10000 ? 2 : width < 370 ? 4 : 5);
  for (let i = 0; i <= ticks; i++) {
    const tick = Math.round(i * n / ticks);
    ctx.fillText(formatCount(tick), x(tick + 0.5), base + 17);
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
  el("headCount").textContent = formatCount(k);
  const selected = k >= low && k <= high;
  const share = sequenceShare(counts[k], n, k, k);
  const impossible = (p === 0 && k !== 0) || (p === 1 && k !== n);
  const chance = !impossible && chances[k] < 1e-300 ? "<10⁻²⁹⁸%" : percent(chances[k], !impossible && (p === 0 || p === 1));
  el("detail").textContent = formatCount(k) + (k === 1 ? " head" : " heads") +
    (selected ? " · Typical" : " · Atypical") + " · " + share + " of all sequences · " + chance + " probability";
  el("counts").setAttribute("aria-label", "Share of all sequences with "+k+" heads, "+share);
  el("chances").setAttribute("aria-label", "Probability of "+k+" heads, "+chance);
  paint(el("counts"), counts, 0.5, "#285f82", "#7199b3", k);
  paint(el("chances"), chances, p, "#176555", "#74a39a", k);
}

function update() {
  const n = Math.round(10 ** el("n").valueAsNumber);
  const p = Number(el("bias").value) / 100;
  const eps = Number(el("eps").value) / 100;
  state = typicalSet(n, p, eps);
  const {low, high, entropy, fraction, mass} = state;
  el("prob").textContent = el("bias").value + "%";
  el("length").textContent = formatCount(n);
  el("n").setAttribute("aria-valuetext", formatCount(n) + (n === 1 ? " toss" : " tosses"));
  el("tolerance").textContent = eps.toFixed(2) + " bits";
  el("eps").setAttribute("aria-valuetext", eps.toFixed(2) + " bits per toss");
  el("bias").setAttribute("aria-valuetext", el("prob").textContent);
  document.querySelectorAll("[data-n]").forEach(button => {
    button.setAttribute("aria-pressed", Number(button.dataset.n) === n);
  });
  const empty = low > high, all = low === 0 && high === n;
  const range = low === high ? formatCount(low) : formatCount(low) + "–" + formatCount(high);
  el("band").textContent = empty ? "No sequence meets this tolerance" :
    "Typical set · " + range + (high === 1 && low === 1 ? " head" : " heads") + " in " + formatCount(n) + (n === 1 ? " toss" : " tosses");
  el("fraction").textContent = sequenceShare(fraction, n, low, high);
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
    const margin = state.n >= 10000 ? 28 : 20;
    const position = (event.clientX - bounds.left - margin) / (bounds.width - 2 * margin);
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
function setTosses(n) {
  el("n").value = Math.log10(Math.max(1, n));
  update();
}
el("n").addEventListener("keydown", event => {
  const delta = {ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1}[event.key];
  if (!delta) return;
  event.preventDefault();
  setTosses(state.n + delta);
});
for (const button of document.querySelectorAll("[data-n]")) {
  button.onclick = () => setTosses(Number(button.dataset.n));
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
