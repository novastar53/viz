"use strict";

const full = 2 ** 32, half = full / 2, quarter = full / 4;
const boundaries = [0, 6, 9, 10];
const utf8 = new TextEncoder();

// A simple adaptive model with a pseudocount of 1/16 per byte.
// Counts depend only on bytes already read, so a decoder can reproduce them.
function adaptiveModel() {
  const counts = new Uint32Array(256).fill(1);
  let total = 256;
  return byte => {
    let start = 0;
    for (let i = 0; i < byte; i++) start += counts[i];
    const range = [start, start + counts[byte], total];
    counts[byte] += 16;
    total += 16;
    return range;
  };
}

function encode(message, simple, finished) {
  const predict = adaptiveModel();
  const steps = [];
  let lo = 0, hi = full, pending = 0, bits = "";
  for (const char of message) {
    const offset = bits.length, parts = [];
    const symbols = simple ? ["est".indexOf(char)] : utf8.encode(char);
    for (const symbol of symbols) {
      const [a,b,total] = simple
        ? [boundaries[symbol], boundaries[symbol+1], 10] : predict(symbol);
      const part = {symbol, lo, hi, a, b, total, operations:[]};
      // With the input length limit, both products stay below 2^53.
      const span = hi - lo;
      hi = lo + Math.floor(span * b / total);
      lo = lo + Math.floor(span * a / total);
      part.left = lo;
      part.right = hi;
      while (true) {
        let shift, added = "";
        if (hi <= half || lo >= half) {
          const upper = lo >= half;
          shift = upper ? half : 0;
          added = (upper ? "1" : "0") + (upper ? "0" : "1").repeat(pending);
          bits += added;
          pending = 0;
        } else if (lo >= quarter && hi <= 3 * quarter) {
          shift = quarter;
          pending++;
        } else break;
        lo = 2 * (lo - shift);
        hi = 2 * (hi - shift);
        part.operations.push({lo,hi,shift,added});
      }
      parts.push(part);
    }
    steps.push({char, parts, lo, hi, pending, offset, added:bits.slice(offset)});
  }
  if (message && finished) {
    const left = lo < quarter;
    const added = (left ? "0" : "1") + (left ? "1" : "0").repeat(pending + 1);
    const start = left ? quarter : half;
    steps.push({finish:true, lo:start, hi:start + quarter, pending:0, offset:bits.length,
                parts:[{lo,hi,left:start,right:start+quarter,operations:[]}], added});
    bits += added;
  }
  return {steps, bits};
}

const el = id => document.getElementById(id);
const input = el("message");
const examples = {three:"sees", any:"banana"};
const saved = {...examples};
const motion = matchMedia("(prefers-reduced-motion: reduce)");
let mode = "three", steps = [], bits = "", cursor = -1, playing = false;
let timer = 0, frame = 0;
const simple = () => mode === "three";
const symbolName = c => c === " " ? "space" : c;
const fmt = n => String(Number((n / full).toFixed(6)));
const interval = (lo, hi) => "[" + fmt(lo) + ", " + fmt(hi) + ")";
const percent = part => Number((100 * (part.b-part.a) / part.total).toPrecision(3)) + "%";
const canvas = document.querySelector("canvas");
const ctx = canvas.getContext("2d");

// Map the selected part of the top bar to the rescaled interval below.
// The top bar stays fixed while the lower bar passes through each rescaling.
function draw(progress = 1) {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w) return;
  const scale = window.devicePixelRatio || 1;
  if (canvas.width !== Math.round(w*scale) || canvas.height !== Math.round(h*scale)) {
    canvas.width = Math.round(w*scale);
    canvas.height = Math.round(h*scale);
  }
  ctx.setTransform(scale,0,0,scale,0,0);
  ctx.clearRect(0,0,w,h);
  const x = v => 15 + (w-30) * v / full;
  const top = 27, bottom = h-57, depth = 32;
  function bar(l,r,y,colour) {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.roundRect(x(l), y, Math.max(2,x(r)-x(l)), depth, 3);
    ctx.fill();
  }
  function caption(text,px,py,colour="#53635c",font="12px Menlo, monospace") {
    ctx.fillStyle = colour;
    ctx.font = font;
    ctx.textAlign = "center";
    ctx.fillText(text,px,py);
  }
  const current = steps[cursor];
  const part = current?.parts.at(-1) || {lo:0,hi:full,left:0,right:full,operations:[]};
  const {lo,hi,left,right,operations} = part;
  let from = {lo,hi}, to = {lo:left,hi:right};
  const fraction = progress * (operations.length + 1);
  if (operations.length && fraction>=1) {
    const i = Math.min(operations.length-1, Math.floor(fraction)-1);
    from = i ? operations[i-1] : to;
    to = operations[i];
  }
  const t = progress === 1 ? 1 : fraction % 1;
  const ease = t*t*(3-2*t);
  const l = from.lo + ease * (to.lo-from.lo);
  const r = from.hi + ease * (to.hi-from.hi);
  const band = current?.pending ? "#b15b2a" : "#176555";
  ctx.beginPath();
  ctx.moveTo(x(left),top+depth);
  ctx.lineTo(x(right),top+depth);
  ctx.lineTo(x(r),bottom);
  ctx.lineTo(x(l),bottom);
  ctx.closePath();
  ctx.fillStyle = current?.pending ? "#f1dcc9" : "#c9e3d8";
  ctx.fill();
  for (let i = 0; i <= 4; i++) {
    const pos = x(i*quarter);
    caption(String(i/4),pos,16);
    if (i < 4) caption(["00","01","10","11"][i],x((i+.5)*quarter),h-6);
    ctx.fillStyle = i===2 ? "#829b8e" : "#c1cec5";
    ctx.fillRect(pos,top+depth,1,bottom-top-depth);
  }
  bar(0,full,top,"#e3e7e2");
  bar(0,full,bottom,"#e3e7e2");
  if (simple() && !current?.finish) {
    const colors = ["#32678c","#ad5628","#34725d"];
    const faded = ["#d3e4ee","#f4dfcc","#cfdfd6"];
    for (let j=0;j<3;j++) {
      const a = lo+(hi-lo)*boundaries[j]/10, b = lo+(hi-lo)*boundaries[j+1]/10;
      const selected = !current || part.symbol===j;
      bar(a,b,top,selected ? colors[j] : faded[j]);
      if (x(b)-x(a)>11) caption("est"[j],(x(a)+x(b))/2,top+22,
        selected ? "white" : "#425251","bold 18px Georgia,serif");
    }
  } else {
    bar(lo,hi,top,"#c6dce7");
    if (current) {
      bar(left,right,top,"#275e83");
      if (x(right)-x(left)<8) {
        ctx.fillStyle="#275e83";
        ctx.fillRect(x(left)-1,top-3,4,depth+6);
      }
    }
  }
  bar(l,r,bottom,band);
  for (let j=1;j<4;j++) {
    ctx.fillStyle="#ffffffa8";
    ctx.fillRect(x(j*quarter),bottom,1,depth);
  }
  if (current && x(r)-x(l)>160 && progress===1) {
    const text = interval(l,r);
    ctx.font = "13px Menlo, monospace";
    if (ctx.measureText(text).width+12<x(r)-x(l)) caption(text,(x(l)+x(r))/2,bottom+21,"white",ctx.font);
  }
}

function describe(s) {
  if (!s) return simple() ? "Choose a letter. The wider its section, the more likely it is." :
    "Type any message. The encoder learns the frequency of each byte as it goes.";
  const p = s.parts.at(-1);
  if (s.finish) {
    const prefix = s.lo === quarter ? "01" : "10";
    return "The interval contains quarter " + prefix + ". " +
      (s.added.length>2 ? "Put the deferred bits back after its first digit. " : "") +
      "Append " + (s.added.length>12 ? s.added.length+" bits" : s.added) + " to finish.";
  }
  if (s.parts.length>1) return "This character uses "+s.parts.length+" UTF-8 bytes. The diagram shows the last byte, which takes "+percent(p)+" of the interval.";
  const first = "We keep "+percent(p)+" of the interval. ";
  if (simple() && s.pending===1 && s.added==="1" && p.operations.length===2)
    return "We write 1 for the upper half. After rescaling, the interval fits in the middle half, so we defer one bit.";
  if (!p.operations.length) return first+"It still crosses 0.5, so we can’t write the next bit yet.";
  if (s.pending && s.added) return first+"We write "+s.added.length+" "+(s.added.length===1?"bit":"bits")+", then defer "+(s.pending===1?"the next bit.":s.pending+" more.");
  if (s.pending) return first+"It fits in the middle half. The next two bits must be 01 or 10.";
  if (steps[cursor-1]?.pending) return first+"The first bit is "+s.added[0]+", so each deferred bit is "+(s.added[0]==="0"?"1":"0")+".";
  if (p.operations.length===1) return first+(s.added==="1" ?
    "It falls in the upper half, so we write 1 and stretch that half." :
    "It falls in the lower half, so we write 0 and stretch that half.");
  return first+"After "+p.operations.length+" rescalings we’ve written "+s.added.length+" new bits.";
}

function details(s) {
  const box = el("numbers");
  box.replaceChildren();
  function line(name,value) {
    const row = document.createElement("div");
    const data = document.createElement("code");
    data.textContent = value;
    row.append(name,data);
    box.append(row);
  }
  if (!s) return line("Start", "[0, 1)");
  for (const p of s.parts) {
    if (!simple() && !s.finish) line("UTF-8 byte "+p.symbol,(p.b-p.a)+" / "+p.total+" = "+percent(p));
    line("Before",interval(p.lo,p.hi));
    line(s.finish?"Final quarter":"Selected",interval(p.left,p.right));
    for (const op of p.operations) {
      line(op.shift===quarter?"Defer":op.shift===0?"Write 0":"Write 1",interval(op.lo,op.hi));
    }
  }
}

// Keep only a small window in the DOM for long pasted messages.
let firstRow = -1, lastRow = -1;
function historyRows() {
  const box = el("history");
  const start = Math.max(0,Math.min(steps.length-100,cursor-50));
  if (firstRow!==start || lastRow!==steps.length) {
    box.replaceChildren();
    firstRow=start;
    lastRow=steps.length;
    const jump = (text,index) => {
      const b=document.createElement("button");
      b.textContent=text;
      b.onclick=()=>seek(index);
      box.append(b);
    };
    if (start) jump("↑ Earlier",start-1);
    steps.slice(start,start+100).forEach((s,j)=>{
      const row = document.createElement("button");
      const i = start+j;
      row.className="item";
      row.dataset.index=i;
      const likelihood = s.finish ? "—" : s.parts.length===1 ? percent(s.parts[0]) : s.parts.length+" bytes";
      const values=[s.finish?"Finish":symbolName(s.char),likelihood,s.added || "—",String(s.pending)];
      for (const value of values) {
        const cell = document.createElement("span");
        cell.textContent=value;
        row.append(cell);
      }
      row.setAttribute("aria-label","Step "+(i+1)+", "+values[0]+", "+likelihood+", written "+(s.added||"none")+", deferred "+s.pending);
      row.onclick=()=>seek(i);
      box.append(row);
    });
    if (start+100<steps.length) jump("↓ Later",start+100);
  }
  for (const row of box.querySelectorAll(".item")) {
    const i=Number(row.dataset.index);
    row.classList.toggle("future",i>cursor);
    if (i===cursor) {
      row.setAttribute("aria-current","step");
      const y=row.getBoundingClientRect().top-box.getBoundingClientRect().top;
      if (y<0) box.scrollTop+=y;
      else if (y+row.offsetHeight>box.clientHeight) box.scrollTop+=y+row.offsetHeight-box.clientHeight;
    } else row.removeAttribute("aria-current");
  }
}

const icons = {Play:"M6 4L16 10L6 16Z",Pause:"M7 4V16M13 4V16",Replay:"M4 8A7 7 0 1 1 5 15M4 3V8H9"};
function render(animate=false) {
  cancelAnimationFrame(frame);
  const s=steps[cursor];
  const last=cursor===steps.length-1;
  const action=playing?"Pause":last?"Replay":"Play";
  el("play").setAttribute("aria-label",action);
  el("action").textContent=action;
  el("icon").setAttribute("d",icons[action]);
  el("play").disabled=!s;
  el("back").disabled=cursor<=0;
  el("next").disabled=last;
  el("reset").hidden=!s;
  el("sample").hidden=input.value===examples[mode];
  el("sample").textContent="Try "+examples[mode];
  el("finish").disabled=!s || !!s.finish;
  el("finish").textContent=s?.finish?"Finished":"Finish";
  el("step").textContent=!s?"Start":s.finish?"Final step":
    "Step "+(cursor+1)+" · "+symbolName(s.char);
  el("description").textContent=describe(s);
  el("label").textContent=s?.finish?"Final code":"Bits written";
  const out=el("bits");
  out.textContent=s?bits.slice(0,s.offset):"";
  if (s?.added) {
    const newBits=document.createElement("mark");
    newBits.textContent=s.added;
    out.append(newBits);
  }
  out.classList.toggle("long",out.textContent.length>14);
  out.scrollTop=out.scrollHeight;
  const count=out.textContent.length;
  el("count").textContent=count+(count===1?" bit":" bits");
  el("deferred").hidden=!s?.pending;
  el("deferred").textContent=(s?.pending||0)+" deferred";
  el("tip").textContent=!s?"Type a message to begin.":
    s.finish?"The highlighted digits close the interval. The decoder also needs the message length.":
    !simple() ? (input.value==="banana" ?
      "Compare the three a’s. The first gets 0.368% of the interval and the last gets 9.82%. A wider interval usually costs fewer bits." :
      "We start each byte at a weight of 1 and add 16 every time it appears. For multi-byte characters, expand the calculations to see each byte.") :
    !last?"The highlighted row shows the current character. Use the arrows to move one step at a time.":
    input.value==="sees"?"Tap the e button. It resolves the deferred bit, so the encoder writes 01. Or choose Finish to end the message here.":
    "A dash means the interval changed without writing a bit. Choose Finish to see the complete code.";
  historyRows();
  details(s);
  const duration = animate && !motion.matches ? (playing?650:240) : 0;
  const start=performance.now();
  function tween(now) {
    const progress=duration?Math.max(0,Math.min(1,(now-start)/duration)):1;
    draw(progress);
    if (progress<1) frame=requestAnimationFrame(tween);
  }
  tween(start);
}
function stop() {
  clearTimeout(timer);
  playing=false;
}
function seek(index) {
  stop();
  cursor=index;
  render();
}
function tick() {
  cursor++;
  playing=cursor<steps.length-1;
  render(true);
  if (playing) timer=setTimeout(tick,1300);
}
function update(finished=false,animate=true) {
  stop();
  saved[mode]=input.value;
  ({steps,bits}=encode(input.value,simple(),finished));
  cursor=steps.length-1;
  firstRow=-1;
  render(animate);
}
function configure(name) {
  mode=name;
  el("three").setAttribute("aria-pressed",simple());
  el("any").setAttribute("aria-pressed",!simple());
  el("keys").hidden=!simple();
  el("adaptive").hidden=simple();
  input.placeholder=simple()?"Type e, s or t":"Type any text";
}
function edit() {
  if (simple() && /[^est]/.test(input.value)) configure("any");
  update();
}
for (const name of ["three","any"]) {
  el(name).onclick=()=>{
    if (name===mode) return;
    configure(name);
    input.value=saved[mode];
    exampleReady=true;
    update(false,false);
  };
}
// Make it easy to type over an example. The letter buttons always append.
let exampleReady=true;
input.addEventListener("focus",()=>{
  if (exampleReady && input.value===examples[mode]) {
    input.select();
    exampleReady=false;
  }
});
input.addEventListener("input",event=>{if (!event.isComposing) edit();});
input.addEventListener("compositionend",edit);
input.addEventListener("keydown",event=>{
  if (event.key==="Enter" && !event.isComposing && !el("finish").disabled) update(true);
});
for (const button of document.querySelectorAll("[data-letter]")) {
  button.onclick=()=>{
    if (input.value.length>=input.maxLength) return;
    input.value+=button.dataset.letter;
    edit();
  };
}
el("reset").onclick=()=>{
  input.value="";
  update(false,false);
  input.focus();
};
el("finish").onclick=()=>update(true);
el("sample").onclick=()=>{
  input.value=examples[mode];
  exampleReady=true;
  update(false,false);
};
el("back").onclick=()=>seek(cursor-1);
el("next").onclick=()=>seek(cursor+1);
el("play").onclick=()=>{
  if (playing) return seek(cursor);
  if (cursor===steps.length-1) cursor=-1;
  tick();
};
configure(mode);
input.value=examples[mode];
update(false,false);
new ResizeObserver(()=>draw()).observe(canvas);
