"use strict";
const el = id => document.getElementById(id);
const input = el("message"), model = el("model"), speed = el("speed");
const full = 2 ** 32, half = full / 2, quarter = full / 4;
const toy = [0, 6, 9, 10];
// NLTK Gutenberg, austen-emma.txt. Add one to each byte count before summing.
const book = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 16834, 16835, 16836, 16837, 16838, 16839, 16840, 16841, 16842, 16843, 16844, 16845, 16846, 16847, 16848, 16849, 16850, 16851, 16852, 16853, 16854, 16855, 164489, 165553, 169741, 169742, 169743, 169744, 169748, 170865, 170973, 171081, 171082, 171083, 183102, 189877, 198760, 198761, 198770, 198775, 198781, 198783, 198785, 198786, 198789, 198791, 198796, 198797, 198972, 201326, 201327, 201328, 201329, 201951, 201952, 202663, 203262, 203910, 204165, 205669, 206212, 206360, 208101, 212118, 212552, 212965, 213101, 215898, 216201, 216508, 216766, 216782, 216999, 217953, 219086, 219128, 219231, 220587, 220620, 221060, 221061, 221064, 221065, 221068, 221069, 221811, 221924, 275594, 286128, 300944, 329273, 413792, 428391, 441917, 482746, 525337, 526026, 530378, 557918, 575828, 622815, 675709, 685994, 686890, 727589, 769145, 827215, 847821, 855467, 870403, 871750, 887018, 887194, 887195, 887196, 887197, 887198, 887199, 887200, 887201, 887202, 887203, 887204, 887205, 887206, 887207, 887208, 887209, 887210, 887211, 887212, 887213, 887214, 887215, 887216, 887217, 887218, 887219, 887220, 887221, 887222, 887223, 887224, 887225, 887226, 887227, 887228, 887229, 887230, 887231, 887232, 887233, 887234, 887235, 887236, 887237, 887238, 887239, 887240, 887241, 887242, 887243, 887244, 887245, 887246, 887247, 887248, 887249, 887250, 887251, 887252, 887253, 887254, 887255, 887256, 887257, 887258, 887259, 887260, 887261, 887262, 887263, 887264, 887265, 887266, 887267, 887268, 887269, 887270, 887271, 887272, 887273, 887274, 887275, 887276, 887277, 887278, 887279, 887280, 887281, 887282, 887283, 887284, 887285, 887286, 887287, 887288, 887289, 887290, 887291, 887292, 887293, 887294, 887295, 887296, 887297, 887298, 887299, 887300, 887301, 887302, 887303, 887304, 887305, 887306, 887307, 887308, 887309, 887310, 887311, 887312, 887313, 887314, 887315, 887316, 887317, 887318, 887319, 887320, 887321, 887322, 887323, 887324, 887325, 887326, 887327];
const utf8 = new TextEncoder();
const simple = () => model.value === "three";

// Each frame records one subdivision, one rescaling or the final choice of quarter.
// Only complete symbols are checkpoints for editing the input.
function initial() {
  return {lo:0, hi:full, pending:0, length:0, added:"", kind:"start", index:0};
}
let trace = [initial()], ends = [0], text = "", stream = "";
function record(kind, lo, hi, pending, added, index, label) {
  stream += added;
  trace.push({kind,lo,hi,pending,added,index,label,length:stream.length});
}
function advance(symbol, table, index, label) {
  let {lo,hi,pending} = trace.at(-1);
  const span = hi - lo, total = table.at(-1);
  // Both tables keep span * count below 2^53, the exact integer limit here.
  hi = lo + Math.floor(span * table[symbol+1] / total);
  lo = lo + Math.floor(span * table[symbol] / total);
  record("select",lo,hi,pending,"",index,label);
  while (true) {
    let offset, kind, added = "";
    if (hi <= half || lo >= half) {
      const upper = lo >= half;
      offset = upper ? half : 0;
      kind = upper ? "upper" : "lower";
      added = (upper ? "1" : "0") + (upper ? "0" : "1").repeat(pending);
      pending = 0;
    } else if (lo >= quarter && hi <= 3*quarter) {
      offset = quarter;
      kind = "middle";
      pending++;
    } else break;
    lo = 2*(lo-offset);
    hi = 2*(hi-offset);
    record(kind,lo,hi,pending,added,index,label);
  }
}
function rebuild(value) {
  let keep = 0;
  while (keep < text.length && keep < value.length && text[keep] === value[keep]) keep++;
  // Re-encode an edited surrogate pair as a whole.
  if (keep && /[\uD800-\uDBFF]/.test(value[keep-1])) keep--;
  ends.length = keep+1;
  trace.length = ends[keep]+1;
  stream = stream.slice(0,trace.at(-1).length);
  const checkpoint = trace.length-1;
  let i = keep;
  for (const char of value.slice(keep)) {
    const bytes = simple() ? ["est".indexOf(char)] : utf8.encode(char);
    const label = char === " " ? "space" : char;
    bytes.forEach((byte,j) => {
      const suffix = bytes.length>1 ? " · byte "+(j+1)+"/"+bytes.length : "";
      advance(byte,simple()?toy:book,trace.at(-1).index+1,label+suffix);
    });
    i += char.length;
    ends[i] = trace.length-1;
  }
  text = value;
  return checkpoint;
}
function terminate() {
  const {lo,pending,index} = trace.at(-1);
  const left = lo < quarter;
  const added = (left ? "0" : "1") + (left ? "1" : "0").repeat(pending+1);
  record("finish",left?quarter:half,left?half:3*quarter,0,added,index,"");
}

// The two bars share a fixed scale. Follow the chosen part of the top bar
// into its new position below, even when several rescalings follow one letter.
const canvas = document.querySelector("canvas"), pen = canvas.getContext("2d");
const inks = ["#32678c","#b36230","#50836b"];
const pale = ["#d9e6ed","#f4e0cf","#d7e7dd"];
const fmt = n => String(Number((n/full).toFixed(8)));
const interval = s => "["+fmt(s.lo)+", "+fmt(s.hi)+")";
let cursor = 0, frameId = 0, progress = 1, running = false, timer = 0;
let liveDelay = 0;
function draw() {
  const w = canvas.clientWidth, h = 146, scale = window.devicePixelRatio || 1;
  if (!w) return;
  if (canvas.width !== Math.round(w*scale) || canvas.height !== Math.round(h*scale)) {
    canvas.width = Math.round(w*scale);
    canvas.height = Math.round(h*scale);
  }
  pen.setTransform(scale,0,0,scale,0,0);
  pen.clearRect(0,0,w,h);
  const to = trace[cursor], from = trace[Math.max(0,cursor-1)];
  const x = n => 7+(w-14)*n/full;
  const a = x(from.lo), b = x(from.hi), c = x(to.lo), d = x(to.hi);
  const select = to.kind==="select" || to.kind==="finish";
  const start = select ? c : a, end = select ? d : b;
  const left = a+(c-a)*progress, right = b+(d-b)*progress;
  function rect(l,r,y,height,colour) {
    pen.fillStyle=colour;
    pen.fillRect(l,y,Math.max(1,r-l),height);
  }
  function caption(label,px,py,colour="#58635f",font="12px Menlo, monospace") {
    pen.fillStyle=colour;
    pen.font=font;
    pen.textAlign="center";
    pen.fillText(label,px,py);
  }
  const paint = to.kind==="middle" ? "#ac562d" : "#176555";
  pen.beginPath();
  pen.moveTo(start,56); pen.lineTo(end,56);
  pen.lineTo(right,95); pen.lineTo(left,95);
  pen.closePath();
  pen.fillStyle = to.kind==="middle" ? "#eddbca" : "#c9e2d9";
  pen.fill();
  rect(x(0),x(full),24,32,"#e4e5de");
  rect(x(0),x(full),95,32,"#e4e5de");
  if ((to.kind==="select" || !cursor) && simple()) {
    for (let j=0;j<3;j++) {
      const l = a+(b-a)*toy[j]/10, r = a+(b-a)*toy[j+1]/10;
      const active = !cursor || to.label==="est"[j];
      rect(l,r,24,32,active ? inks[j] : pale[j]);
      if (r-l>12) caption("est"[j],(l+r)/2,46,active?"white":"#33443e","bold 18px Georgia,serif");
    }
  } else {
    if (["lower","upper","middle"].includes(to.kind)) {
      const off = to.kind==="lower"?0:to.kind==="upper"?half:quarter;
      rect(x(off),x(off+half),24,32,to.kind==="middle"?"#ecd2b8":"#c5ddd4");
    }
    rect(a,b,24,32,select?"#cadbe3":"#32678c");
    if (select) rect(c,d,24,32,paint);
  }
  rect(left,right,95,32,paint);
  for (let j=0;j<=4;j++) {
    const tick=x(j*quarter);
    caption(["0","0.25","0.5","0.75","1"][j],tick,15);
    if (j<4) caption(["00","01","10","11"][j],x((j+.5)*quarter),143);
    if (j>0 && j<4) {
      pen.setLineDash([3,3]);
      pen.strokeStyle=j===2?"#586b65":"#a7b0ac";
      pen.beginPath();pen.moveTo(tick,56);pen.lineTo(tick,95);pen.stroke();
      pen.setLineDash([]);
      rect(tick,tick+1,95,32,"#ffffffa8");
    }
  }
}
function explain(s,prev) {
  const digits = s.added.length>12 ? s.added.length+" bits" : s.added;
  if (!cursor) return simple() ? "Each letter selects its share of the interval. Try <b>s</b> to start in the upper half." :
    "Each byte selects an interval in proportion to its frequency in <b>Emma</b>, with one count added per byte value.";
  if (s.kind==="finish") {
    const q = s.lo===quarter?"01":"10";
    return "Choose quarter <b>"+q+"</b>."+
      (prev.pending ? " Insert "+prev.pending+" deferred "+(prev.pending===1?"bit":"bits")+" after the first digit." : "")+
      " Append <b>"+digits+"</b> to finish.";
  }
  if (s.kind==="select") {
    const next = trace[cursor+1];
    const action = next && next.index===s.index && next.kind!=="finish" ?
      "The interval can now be rescaled." : "No bit can be emitted or deferred yet.";
    const percent = 100*(s.hi-s.lo)/(prev.hi-prev.lo);
    return "Keep <b>"+Number(percent.toPrecision(4))+"%</b> of the interval. "+action;
  }
  if (s.kind==="middle") return "<b>Middle half.</b> Defer one bit. Subtract 0.25 and double both endpoints.";
  const upper = s.kind==="upper";
  if (prev.pending) {
    const bit = upper?"1":"0", other = upper?"0":"1";
    const tail = prev.pending>8 ? prev.pending+" copies of "+other : other.repeat(prev.pending);
    return (upper?"Upper":"Lower")+" half. Emit <b>"+bit+"</b>, then <b>"+tail+"</b> for the deferred "+(prev.pending===1?"bit.":"bits.");
  }
  return (upper?"Upper":"Lower")+" half. <b>Emit "+digits+".</b>"+
    (upper?" Subtract 0.5 and double both endpoints.":" Double both endpoints.");
}
const paths = {Play:"M6 4L16 10L6 16Z",Pause:"M7 4V16M13 4V16",Replay:"M4 8A7 7 0 1 1 5 15M4 3V8H9"};
function controls() {
  const done=cursor===trace.length-1;
  const action=running?"Pause":done&&cursor?"Replay":"Play";
  el("icon").setAttribute("d",paths[action]);
  el("play").setAttribute("aria-label",action);
  el("play").title=action;
  el("play").disabled=!text;
  el("back").disabled=!cursor;
  el("next").disabled=done;
  el("finish").disabled=!text || trace.at(-1).kind==="finish";
  el("finish").textContent=trace[cursor].kind==="finish"?"Finished":"Finish";
}
function render(animate=false) {
  cancelAnimationFrame(frameId);
  const s=trace[cursor], prev=trace[Math.max(0,cursor-1)];
  document.querySelectorAll("[data-rule]").forEach(row => {
    row.classList.toggle("current",row.dataset.rule===s.kind);
  });
  el("step").textContent=!cursor?"Unit interval":s.kind==="finish"?"Final interval":
    (simple()?"Letter ":"Byte ")+s.index+" · "+s.label;
  el("before").textContent=interval(prev);
  el("after").textContent=interval(s);
  el("description").className=s.kind==="middle"?"defer":"";
  el("description").innerHTML=explain(s,prev);
  el("pending").textContent=s.pending;
  el("count").textContent="("+s.length+")";
  el("label").textContent=s.kind==="finish"?"Final code":"Bits emitted";
  const bits=el("bits");
  bits.textContent=stream.slice(0,s.length-s.added.length);
  if (s.added) {
    const recent=document.createElement("mark");
    recent.textContent=s.added;
    bits.append(recent);
  }
  bits.scrollLeft=bits.scrollWidth;
  controls();
  const duration=animate ? Math.min(400,delay()*.58) : 0;
  const start=performance.now();
  function tween() {
    const t=duration?Math.min(1,(performance.now()-start)/duration):1;
    progress=t*t*(3-2*t);
    draw();
    if (t<1) frameId=requestAnimationFrame(tween);
  }
  tween();
}
function delay() {
  if (+speed.value===0) return 0;
  return (liveDelay || (simple()?720:360))/+speed.value;
}
function pause() {
  clearTimeout(timer);
  running=false;
}
function forward() {
  pause();
  if (+speed.value===0) cursor=trace.length-1;
  else if (cursor<trace.length-1) cursor++;
  running=cursor<trace.length-1;
  render(true);
  if (running) timer=setTimeout(forward,delay());
}
function seek(position) {
  pause();
  cursor=position;
  render();
}
function change() {
  if (!manualSpeed) updateMotion();
  if (simple() && /[^est]/.test(input.value)) {
    input.value=text;
    el("description").textContent="This model uses only e, s and t. Choose “Any text” for other characters.";
    return;
  }
  const checkpoint=rebuild(input.value);
  // A live edit supersedes queued animation. Catch up to the edited prefix.
  // For long pastes animate the last character. Replay retains every operation.
  cursor=checkpoint;
  if (trace.length-checkpoint>(simple()?32:12)) {
    let last=input.value.length-1;
    if (ends[last]===undefined) last--;
    cursor=ends[last];
  }
  // In byte mode, keep even a multi-byte keystroke responsive. Replay at full detail.
  liveDelay=simple()?0:Math.min(360,1500/(trace.length-cursor));
  forward();
}
function finish() {
  if (el("finish").disabled) return;
  terminate();
  if (running && trace.length-cursor<=6) controls();
  else if (cursor===trace.length-2) forward();
  else seek(trace.length-1);
}
function reset() {
  input.value="";
  rebuild("");
  seek(0);
}
input.addEventListener("input",event=>{if (!event.isComposing) change();});
input.addEventListener("keydown",event=>{if (event.key==="Enter" && !event.isComposing) finish();});
el("keys").querySelectorAll("button").forEach(button=>button.onclick=()=>{
  if (input.value.length>=input.maxLength) return;
  input.value+=button.dataset.letter;
  change();
  input.focus();
});
el("reset").onclick=()=>{reset();input.focus();};
el("finish").onclick=finish;
el("sample").onclick=()=>{
  reset();
  input.value=simple()?"sees":"Alice";
  change();
};
el("back").onclick=()=>seek(cursor-1);
el("next").onclick=()=>seek(cursor+1);
el("play").onclick=()=>{
  if (running) seek(cursor);
  else {
    liveDelay=0;
    if (cursor===trace.length-1) cursor=0;
    forward();
  }
};
let manualSpeed=false;
speed.onchange=()=>{manualSpeed=true; if (running) forward();};
model.onchange=()=>{
  el("keys").hidden=!simple();
  el("modelHint").hidden=simple();
  el("sample").textContent=simple()?"Try sees":"Try Alice";
  input.placeholder=simple()?"Type e, s or t":"Type any text";
  reset();
  input.focus();
};
const motionPreference = matchMedia("(prefers-reduced-motion: reduce)");
function updateMotion() {
  if (motionPreference.matches) {
    speed.value="0";
    if (running) forward();
  }
}
motionPreference.addEventListener("change",updateMotion);
window.addEventListener("pageshow",updateMotion);
updateMotion();
new ResizeObserver(draw).observe(canvas);
render();
