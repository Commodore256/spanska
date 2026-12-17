"use strict";
// =====================================================================
//  🧮 Matteverktyg: kalkylator och koordinatsystem
// =====================================================================
// När du lägger in (eller ändrar) ett kapitel kan du slå på verktygen kapitlet behöver:
//  • Kalkylator – en lite mer avancerad räknare: potenser, rötter, sin/cos/tan (grader eller radianer),
//    log, ln, fakultet, procent, ANS, historik och svaret som bråk. "Till svaret" skriver in resultatet.
//  • Koordinatsystem – sätt ut punkter, dra linjer och sträckor mellan dem (ekvationen och längden visas)
//    och skriv in funktioner (y = 2x + 1, x², sin x …). Zooma och dra runt, eller öppna det i helskärm.
// Verktygen ligger bredvid varje uppgift i kapitlet: till höger på en stor skärm, och bakom knappar
// uppe i hörnet på mobilen (de öppnas som en ruta ovanför knappsatsen). I Steg för steg finns båda alltid.
// Sparas på kapitlet: ch.tools = { calc, graph, solve }. Koordinatsystemet och räknarens historik sparas bara på enheten.

if (typeof SYNC_DEVICE_SUFFIX !== "undefined") SYNC_DEVICE_SUFFIX.push(".mathGraph", ".mathToolsDraft");
if (typeof SYNC_DEVICE_ONLY !== "undefined") { SYNC_DEVICE_ONLY.add("app.calcHist"); SYNC_DEVICE_ONLY.add("app.calcDeg"); }

function mtlOf(ch) { const t = ch?.tools || {}; return { calc: !!t.calc, graph: !!t.graph, solve: !!t.solve }; }
const MTL_IC = {
  calc: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4.5" y="2.5" width="15" height="19" rx="3" fill="currentColor"/><rect x="7" y="5" width="10" height="4" rx="1" fill="#fff" opacity=".9"/><g fill="#fff"><circle cx="8.6" cy="12.6" r="1.2"/><circle cx="12" cy="12.6" r="1.2"/><circle cx="15.4" cy="12.6" r="1.2"/><circle cx="8.6" cy="16.4" r="1.2"/><circle cx="12" cy="16.4" r="1.2"/></g><rect x="14.2" y="15.2" width="2.4" height="4" rx="1" fill="#fff"/></svg>`,
  graph: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 2.5v19M2.5 20h19" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M5 17.5C9 17 10 6 14 6s5 6 6.5 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><circle cx="14" cy="6" r="1.9" fill="currentColor"/></svg>`,
  solve: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="3.5" width="19" height="17" rx="4" fill="currentColor"/><path d="M6.5 10h4.5M6.5 14h4.5M13.5 9.5l4 4.5M17.5 9.5l-4 4.5" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>`,
  full: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>`,
  x: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>`
};

// =====================================================================
//  Räkna (mattemotorn i mathcore.js läser uttrycket)
// =====================================================================
function mtlNum(v) {
  // Ett tal som text som mattemotorn läser utan problem (ingen e-notation)
  if (!isFinite(v)) return "0";
  const a = Math.abs(v);
  if (a !== 0 && (a >= 1e15 || a < 1e-6)) { const e = Math.floor(Math.log10(a)); return `(${(v / 10 ** e).toPrecision(15)}*10^(${e}))`; }
  return `(${Number(v.toPrecision(15))})`;
}
// Texten som mattemotorn ska läsa: abs(…) blir |…|, log blir lg, och ×, ÷, − blir vanliga tecken
function mtlPre(src) {
  let s = String(src || "").replace(/−/g, "-").replace(/×/g, "*").replace(/÷/g, "/").replace(/\blog\(/g, "lg(");
  for (let guard = 0; guard < 20; guard++) {
    const i = s.search(/\babs\(/);
    if (i < 0) break;
    let d = 0, j = i + 3;
    for (; j < s.length; j++) { if (s[j] === "(") d++; else if (s[j] === ")") { d--; if (!d) break; } }
    if (j >= s.length) break;
    s = s.slice(0, i) + "|" + s.slice(i + 4, j) + "|" + s.slice(j + 1);
  }
  return s;
}
function mtlEval(expr, { deg = true, ans = 0, x = null } = {}) {
  let s = mtlPre(String(expr || "").replace(/ANS/g, mtlNum(ans)));
  if (!s.trim()) throw new Error("tomt");
  const v = mEval(mAst(s), x == null ? {} : { x }, { rad: !deg });
  if (typeof v !== "number") throw new Error("Det går inte att räkna ut");
  return v;
}
function mtlFmt(v) {
  if (isNaN(v)) return "Fel";
  if (!isFinite(v)) return v > 0 ? "∞" : "−∞";
  if (v === 0) return "0";
  const a = Math.abs(v), neg = v < 0 ? "−" : "";
  if (a >= 1e12 || a < 1e-6) {
    const e = Math.floor(Math.log10(a)), m = Number((a / 10 ** e).toPrecision(8));
    return `${neg}${String(m).replace(".", ",")}·10^${e}`;
  }
  let t = String(Number(a.toPrecision(10)));
  let [i, d] = t.split(".");
  if (i.length > 4) i = i.replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return neg + i + (d ? "," + d : "");
}
// Som bråk (om talet är ett "snällt" bråk)
function mtlFrac(v) {
  if (!isFinite(v) || Math.abs(v - Math.round(v)) < 1e-12) return null;
  let h1 = 1, h0 = 0, k1 = 0, k0 = 1, b = Math.abs(v);
  for (let i = 0; i < 24; i++) {
    const a = Math.floor(b);
    [h1, h0] = [a * h1 + h0, h1];
    [k1, k0] = [a * k1 + k0, k1];
    if (Math.abs(Math.abs(v) - h1 / k1) < 1e-10 || k1 > 10000) break;
    b = 1 / (b - a);
    if (!isFinite(b)) break;
  }
  if (k1 > 10000 || Math.abs(Math.abs(v) - h1 / k1) > 1e-9) return null;
  return { n: v < 0 ? -h1 : h1, d: k1 };
}

// =====================================================================
//  Kalkylatorn
// =====================================================================
// [visas, skrivs in, klass, tips]
const MTL_KEYS = [
  [["DEG", "deg", "fn", "Grader/radianer"], ["(", "(", "fn"], [")", ")", "fn"], ["%", "%", "fn", "Procent"], ["⌫", "back", "del", "Sudda"], ["AC", "ac", "del", "Rensa"]],
  [["sin", "sin(", "fn"], ["cos", "cos(", "fn"], ["tan", "tan(", "fn"], ["ln", "ln(", "fn", "Naturliga logaritmen"], ["log", "log(", "fn", "Tiologaritmen (lg)"], ["n!", "!", "fn", "Fakultet"]],
  [["sin⁻¹", "arcsin(", "fn"], ["cos⁻¹", "arccos(", "fn"], ["tan⁻¹", "arctan(", "fn"], ["eˣ", "e^(", "fn"], ["10ˣ", "10^(", "fn"], ["|x|", "abs", "fn", "Absolutbelopp"]],
  [["x²", "^2", "fn"], ["xʸ", "^", "fn", "Upphöjt till"], ["√", "√(", "fn", "Kvadratrot"], ["∛", "∛(", "fn", "Tredjeroten"], ["π", "π", "fn"], ["e", "e", "fn"]],
  [["7", "7"], ["8", "8"], ["9", "9"], ["÷", "÷", "op"], ["ANS", "ANS", "fn", "Förra svaret"], ["a/b", "frac", "fn", "Visa svaret som bråk/decimaltal"]],
  [["4", "4"], ["5", "5"], ["6", "6"], ["×", "×", "op"], ["(−)", "−", "fn", "Negativt tal"], ["EXP", "·10^(", "fn", "Gånger tio upphöjt till"]],
  [["1", "1"], ["2", "2"], ["3", "3"], ["−", "−", "op"], ["svar", "use", "use", "Skriv in svaret i uppgiften"], ["=", "eq", "eq"]],
  [["0", "0", "wide"], [",", ",", ""], ["+", "+", "op"]]
];
function mtlCalc(host, opts = {}) {
  const box = el("div", "mc");
  const hist = el("div", "mc-hist");
  const disp = el("div", "mc-disp");
  const inp = el("input", "mc-in"); inp.type = "text";
  for (const [k, v] of [["autocomplete", "off"], ["autocapitalize", "off"], ["spellcheck", "false"], ["aria-label", "Uttryck att räkna ut"]]) inp.setAttribute(k, v);
  if (matchMedia("(pointer: coarse)").matches) inp.inputMode = "none";
  const out = el("div", "mc-out");
  disp.append(inp, out);
  const keys = el("div", "mc-keys");
  box.append(hist, disp, keys);
  host.append(box);
  let deg = load("app.calcDeg", true) !== false, ans = 0, fracOn = false, justEq = false, last = null;
  const H = () => { const h = load("app.calcHist", []); return Array.isArray(h) ? h : []; };
  function drawHist() {
    hist.innerHTML = "";
    H().slice(-4).forEach(h => {
      const r = el("button", "mc-hrow"); r.type = "button";
      r.append(el("span", "", h.e), el("b", "", "= " + mtlFmt(h.v)));
      r.title = "Tryck för att använda svaret";
      r.onclick = () => { insert(mtlFmt(h.v).replace(/\s/g, "").replace(/·10\^(-?\d+)/, "·10^($1)")); };
      hist.append(r);
    });
    hist.classList.toggle("empty", !hist.childElementCount);
  }
  function show(v, final) {
    out.className = "mc-out" + (final ? " final" : "");
    if (v == null) { out.textContent = ""; return; }
    const f = fracOn ? mtlFrac(v) : null;
    if (f) {
      const whole = Math.trunc(f.n / f.d), rest = Math.abs(f.n % f.d);
      out.innerHTML = "= " + mlTextHtml(Math.abs(whole) >= 1 ? `$${f.n < 0 ? "-" : ""}${Math.abs(whole)}\\frac{${rest}}{${f.d}}$` : `$${f.n < 0 ? "-" : ""}\\frac{${Math.abs(f.n)}}{${f.d}}$`);
    } else out.textContent = "= " + mtlFmt(v);
  }
  function preview() {
    const t = inp.value.trim();
    if (!t) { show(null); last = null; return; }
    try { const v = mtlEval(t, { deg, ans }); last = v; show(v, false); out.classList.toggle("bad", !isFinite(v)); }
    catch { last = null; out.textContent = ""; }
  }
  function insert(s) {
    if (justEq) {
      // Efter =: ett räknesätt fortsätter med svaret, annars börjar ett nytt uttryck
      if (/^[+−×÷^!%]|^\^2|^·10/.test(s)) inp.value = "ANS"; else inp.value = "";
      justEq = false;
    }
    const a = inp.selectionStart ?? inp.value.length, b = inp.selectionEnd ?? a;
    inp.setRangeText(s, a, b, "end");
    preview();
    if (!matchMedia("(pointer: coarse)").matches) inp.focus();
  }
  function equals() {
    const t = inp.value.trim();
    if (!t) return;
    let v;
    try { v = mtlEval(t, { deg, ans }); }
    catch (e) { out.className = "mc-out bad final"; out.textContent = /Okänd bokstav/.test(e.message) ? "Okänt tecken i uttrycket" : "Kan inte räkna ut det"; playClass(disp, "shake"); return; }
    ans = v; justEq = true;
    const h = H(); h.push({ e: t.replace(/ANS/g, "ANS"), v }); save("app.calcHist", h.slice(-20));
    drawHist();
    show(v, true);
    playClass(out, "pop");
  }
  const degBtn = { el: null };
  MTL_KEYS.forEach(row => row.forEach(([lab, val, cls = "", tip]) => {
    const b = el("button", "mc-k" + (cls ? " " + cls : ""), lab); b.type = "button";
    if (tip) b.title = tip;
    if (val === "eq" || val === "use") b.classList.add("tall");
    if (val === "deg") { degBtn.el = b; b.textContent = deg ? "DEG" : "RAD"; b.title = deg ? "Grader (tryck för radianer)" : "Radianer (tryck för grader)"; }
    if (val === "use") { b.innerHTML = `<small>till</small>svaret`; if (!opts.getField) b.disabled = true; }
    b.onpointerdown = e => e.preventDefault();
    b.onclick = () => {
      if (val === "deg") { deg = !deg; save("app.calcDeg", deg); b.textContent = deg ? "DEG" : "RAD"; b.title = deg ? "Grader (tryck för radianer)" : "Radianer (tryck för grader)"; preview(); toast(deg ? "Vinklar i grader" : "Vinklar i radianer"); return; }
      if (val === "ac") { inp.value = ""; justEq = false; show(null); return; }
      if (val === "back") { if (justEq) { justEq = false; } const a = inp.selectionStart ?? inp.value.length, z = inp.selectionEnd ?? a; if (a !== z) inp.setRangeText("", a, z, "end"); else if (a > 0) { const cut = /(arcsin\(|arccos\(|arctan\(|sin\(|cos\(|tan\(|log\(|ln\(|ANS|·10\^\()$/.exec(inp.value.slice(0, a)); const n = cut ? cut[0].length : 1; inp.setRangeText("", a - n, a, "end"); } preview(); return; }
      if (val === "eq") { equals(); return; }
      if (val === "frac") { fracOn = !fracOn; b.classList.toggle("on", fracOn); const v = justEq ? ans : last; if (v != null) show(v, justEq); return; }
      if (val === "use") {
        const f = opts.getField?.();
        const v = justEq ? ans : last;
        if (!f || v == null || !isFinite(v)) { toast("Räkna ut något först"); return; }
        const fr = fracOn ? mtlFrac(v) : null;
        const txt = fr ? `${fr.n}/${fr.d}` : mtlFmt(v).replace(/\s/g, "").replace("−", "-").replace(/·10\^(-?\d+)/, "·10^$1");
        f.set ? f.set(txt) : null;
        opts.onUse?.(txt);
        toast("✓ Svaret är inskrivet – kolla och tryck KONTROLLERA");
        return;
      }
      if (val === "abs") { insert("||"); inp.setSelectionRange(inp.selectionStart - 1, inp.selectionStart - 1); return; }
      insert(val);
    };
    keys.append(b);
  }));
  inp.addEventListener("input", () => { justEq = false; preview(); });
  inp.addEventListener("keydown", e => {
    e.stopPropagation();
    if (e.key === "Enter" || e.key === "=") { e.preventDefault(); equals(); }
    else if (e.key === "Escape") { inp.value = ""; show(null); }
    else if (justEq && /^[+\-*/^]$/.test(e.key)) { e.preventDefault(); inp.value = "ANS"; justEq = false; insert({ "-": "−", "*": "×", "/": "÷" }[e.key] || e.key); }
    else if (justEq && e.key.length === 1) { inp.value = ""; justEq = false; }
  });
  drawHist();
  return { el: box, focus: () => inp.focus() };
}

// =====================================================================
//  Koordinatsystemet
// =====================================================================
const MTL_COLORS = ["#1c7ed6", "#e8590c", "#2f9e44", "#ae3ec9", "#f08c00", "#0c8599"];
const MTL_MODES = [
  { id: "move", name: "Flytta", tip: "Dra för att flytta runt – dra i en punkt för att flytta den. Nyp eller scrolla för att zooma.",
    ic: `<path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>` },
  { id: "point", name: "Punkt", tip: "Tryck i rutnätet för att sätta ut en punkt. Nära en graf hamnar punkten på grafen.",
    ic: `<circle cx="12" cy="12" r="5" fill="currentColor"/>` },
  { id: "line", name: "Linje", tip: "Tryck på två punkter (eller två ställen) – då dras en linje genom dem och ekvationen visas.",
    ic: `<path d="M3 20L21 4" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><circle cx="8" cy="15.5" r="2.6" fill="currentColor"/><circle cx="16" cy="8.5" r="2.6" fill="currentColor"/>` },
  { id: "seg", name: "Sträcka", tip: "Tryck på två punkter (eller två ställen) – då ritas en sträcka och längden visas.",
    ic: `<path d="M6 17.5L18 6.5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><circle cx="6" cy="17.5" r="2.6" fill="currentColor"/><circle cx="18" cy="6.5" r="2.6" fill="currentColor"/>` },
  { id: "erase", name: "Sudda", tip: "Tryck på en punkt eller linje för att ta bort den.",
    ic: `<path d="M4.5 15.5l9-9 6 6-6.5 6.5H8z" fill="currentColor"/><path d="M4 20h16" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>` }
];
function mtlNice(v) { const p = 10 ** Math.floor(Math.log10(v)), f = v / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p; }
function mtlRound(v, s) { return Math.round(v / s) * s; }
function mtlFmtC(v) { return Math.abs(v) < 1e-12 ? "0" : mtlFmt(Number(v.toPrecision(7))); }
// Siffrorna på axlarna: lika många decimaler som rutorna behöver
function mtlFmtAx(v, step) {
  const d = Math.max(0, -Math.floor(Math.log10(step) + 1e-9));
  if (d > 7 || Math.abs(v) >= 1e9) return mtlFmt(Number(v.toPrecision(8)));
  let [i, f] = Math.abs(v).toFixed(d).split(".");
  if (i.length > 4) i = i.replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return (v < 0 ? "−" : "") + i + (f ? "," + f : "");
}
function mtlGraphState(key) {
  const all = load(lsKey("mathGraph"), {}) || {};
  const s = all[key];
  return s && typeof s === "object" ? { cx: 0, cy: 0, sc: 40, rad: true, pts: [], lines: [], fns: [], ...s } : { cx: 0, cy: 0, sc: 40, rad: true, pts: [], lines: [], fns: [] };
}
function mtlGraphSave(key, st) {
  const all = load(lsKey("mathGraph"), {}) || {};
  all[key] = { cx: st.cx, cy: st.cy, sc: st.sc, rad: st.rad, pts: st.pts, lines: st.lines, fns: st.fns };
  const keys = Object.keys(all);
  if (keys.length > 30) delete all[keys[0]];
  save(lsKey("mathGraph"), all);
}
// "y = 2x + 1", "f(x) = 2x + 1" → "2x + 1"
function mtlStripFn(src) { return String(src || "").trim().replace(/^\s*(y|[fgh]\s*\(\s*x\s*\))\s*=\s*/i, ""); }
// En funktion som text → något som går att räkna ut för varje x (eller en lodrät linje x = a)
function mtlParseFn(src) {
  let s = mtlStripFn(src);
  if (!s) throw new Error("Skriv en funktion, t.ex. 2x + 1");
  const vert = /^\s*x\s*=\s*(.+)$/i.exec(String(src));
  if (vert) { const a = mtlEval(vert[1]); if (!isFinite(a)) throw new Error("Kunde inte läsa x-värdet"); return { vert: a }; }
  s = mtlPre(s);
  const ast = mAst(s);
  let ok = 0;
  for (const x of [-2.3, -1, 0.5, 1.7, 3.1]) { try { const v = mEval(ast, { x }, { rad: true }); if (isFinite(v)) ok++; } catch (e) { if (/Okänd bokstav/.test(e.message)) throw new Error("Använd bara x som variabel, t.ex. 2x + 1"); } }
  if (!ok) throw new Error("Kunde inte rita den – skriv t.ex. 2x + 1 eller x^2 - 3");
  return { ast };
}
function mtlGraph(host, opts = {}) {
  const key = opts.key || "free";
  const st = opts.state || mtlGraphState(key);
  const root = el("div", "mg" + (opts.big ? " big" : ""));
  const bar = el("div", "mg-bar");
  const wrap = el("div", "mg-wrap");
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("class", "mg-svg");
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", "Koordinatsystem");
  const read = el("div", "mg-read");
  const zoom = el("div", "mg-zoom");
  wrap.append(svg, read, zoom);
  const tip = el("p", "mg-tip");
  const fnBox = el("div", "mg-fns");
  const info = el("div", "mg-info");
  root.append(bar, wrap, tip, fnBox, info);
  host.append(root);
  let mode = "point", W = 300, Hh = 300, pending = null, hover = null, drag = null;
  const undo = [];
  const snap = () => undo.push(JSON.stringify({ pts: st.pts, lines: st.lines, fns: st.fns }));
  const persist = () => { clearTimeout(st._t); st._t = setTimeout(() => mtlGraphSave(key, st), 300); opts.onChange?.(); };
  const toPx = (x, y) => [W / 2 + (x - st.cx) * st.sc, Hh / 2 - (y - st.cy) * st.sc];
  const toXY = (px, py) => [st.cx + (px - W / 2) / st.sc, st.cy - (py - Hh / 2) / st.sc];
  const snapStep = () => mtlNice(14 / st.sc);
  const nextName = () => { const used = new Set(st.pts.map(p => p.n)); for (let i = 0; i < 52; i++) { const n = String.fromCharCode(65 + (i % 26)) + (i >= 26 ? "₁" : ""); if (!used.has(n)) return n; } return "P"; };
  const fnCache = new Map();
  function fnOf(f) {
    if (!fnCache.has(f.s)) { try { fnCache.set(f.s, mtlParseFn(f.s)); } catch { fnCache.set(f.s, null); } }
    return fnCache.get(f.s);
  }
  const fval = (p, x) => { try { return mEval(p.ast, { x }, { rad: st.rad }); } catch { return NaN; } };
  // Verktygen
  MTL_MODES.forEach(m => {
    const b = el("button", "mg-mode" + (m.id === mode ? " on" : "")); b.type = "button";
    b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${m.ic}</svg><span>${m.name}</span>`;
    b.title = m.tip; b.dataset.m = m.id;
    b.onclick = () => { mode = m.id; pending = null; bar.querySelectorAll(".mg-mode").forEach(x => x.classList.toggle("on", x === b)); tip.textContent = m.tip; draw(); };
    bar.append(b);
  });
  const sep = el("span", "mg-sep"); bar.append(sep);
  const ub = el("button", "mg-act"); ub.type = "button"; ub.title = "Ångra"; ub.setAttribute("aria-label", "Ångra");
  ub.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5L3.5 9.5 8 14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M4 9.5h10a5.5 5.5 0 0 1 0 11h-3" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>`;
  ub.onclick = () => { const u = undo.pop(); if (!u) return; Object.assign(st, JSON.parse(u)); pending = null; drawFns(); draw(); persist(); };
  const cb = el("button", "mg-act"); cb.type = "button"; cb.title = "Rensa allt"; cb.setAttribute("aria-label", "Rensa allt");
  cb.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  cb.onclick = () => { if (!st.pts.length && !st.lines.length && !st.fns.length) return; snap(); st.pts = []; st.lines = []; st.fns = []; pending = null; drawFns(); draw(); persist(); toast("Rensat – ångra med pilen"); };
  bar.append(ub, cb);
  if (opts.onFull) {
    const fb = el("button", "mg-act"); fb.type = "button"; fb.title = "Helskärm"; fb.setAttribute("aria-label", "Öppna i helskärm");
    fb.innerHTML = MTL_IC.full; fb.onclick = () => opts.onFull(st);
    bar.append(fb);
  }
  tip.textContent = MTL_MODES.find(m => m.id === mode).tip;
  // Zoom
  const zb = (lab, f, t) => { const b = el("button", "mg-zb", lab); b.type = "button"; b.title = t; b.onclick = f; zoom.append(b); };
  zb("+", () => zoomAt(W / 2, Hh / 2, 1.5), "Zooma in");
  zb("−", () => zoomAt(W / 2, Hh / 2, 1 / 1.5), "Zooma ut");
  zb("⌂", () => { st.cx = 0; st.cy = 0; st.sc = 40; draw(); persist(); toast("Normal zoom"); }, "Normal zoom (och origo i mitten)");
  const rb = el("button", "mg-zb rad"); rb.type = "button";
  const drawRad = () => { rb.textContent = st.rad ? "rad" : "°"; rb.title = st.rad ? "sin/cos/tan i radianer (tryck för grader)" : "sin/cos/tan i grader (tryck för radianer)"; };
  rb.onclick = () => { st.rad = !st.rad; drawRad(); draw(); persist(); };
  drawRad(); zoom.append(rb);
  function zoomAt(px, py, k) {
    const [x, y] = toXY(px, py);
    st.sc = Math.max(1e-9, Math.min(1e12, st.sc * k));
    st.cx = x - (px - W / 2) / st.sc; st.cy = y + (py - Hh / 2) / st.sc;
    draw(); persist();
  }
  // Funktionerna: skriv in nya, ändra de gamla (texten står kvar precis som du skrev den) och exempelgrafer
  const fnForm = el("form", "mg-fnform"); fnForm.autocomplete = "off";
  const fnIn = el("input", "mg-fnin"); fnIn.type = "text"; fnIn.placeholder = "y = 2x + 1   (eller x^2 − 3, sin(x) …)";
  fnIn.setAttribute("aria-label", "Skriv en funktion");
  fnIn.spellcheck = false;
  const fnAdd = el("button", "mg-fnadd", "Rita"); fnAdd.type = "submit";
  fnForm.append(fnIn, fnAdd);
  fnIn.addEventListener("keydown", e => e.stopPropagation());
  const fnKeys = mtlSymKeys(() => lastIn && lastIn.isConnected ? lastIn : fnIn);
  let lastIn = fnIn;
  fnIn.addEventListener("focus", () => { lastIn = fnIn; });
  fnForm.onsubmit = e => {
    e.preventDefault();
    const s = fnIn.value.trim();
    if (!s) return;
    try { mtlParseFn(s); }
    catch (err) { toast(err.message); playClass(fnIn, "shake"); return; }
    if (st.fns.length >= 8) { toast("Högst 8 funktioner – ta bort någon först"); return; }
    snap();
    const used = new Set(st.fns.map(f => f.c));
    st.fns.push({ id: "f" + Date.now().toString(36), s, c: MTL_COLORS.find(c => !used.has(c)) || MTL_COLORS[st.fns.length % 6], on: true });
    fnIn.value = "";
    drawFns(); draw(); persist();
  };
  // Exempelgrafer
  const demo = el("select", "mg-demo");
  demo.setAttribute("aria-label", "Exempelgrafer");
  demo.append(new Option("Exempelgrafer …", ""));
  MTL_DEMOS.forEach((d, i) => demo.append(new Option(d.name, String(i))));
  demo.onchange = () => {
    const d = MTL_DEMOS[Number(demo.value)];
    demo.value = "";
    if (!d) return;
    snap();
    st.fns = d.fns.map((f, i) => ({ id: "f" + Date.now().toString(36) + i, s: f, c: MTL_COLORS[i % MTL_COLORS.length], on: true }));
    st.pts = (d.pts || []).map((p, i) => ({ id: "p" + Date.now().toString(36) + i, x: p[0], y: p[1], n: p[2] || String.fromCharCode(65 + i) }));
    st.lines = [];
    st.cx = d.cx || 0; st.cy = d.cy || 0; st.sc = d.sc || 40; st.rad = d.rad !== false;
    drawRad(); drawFns(); draw(); persist();
    toast(d.name + (d.tip ? " – " + d.tip : ""));
  };
  function drawFns() {
    fnBox.innerHTML = "";
    const top = el("div", "mg-fntop"); top.append(el("span", "mg-fnlab", "Funktioner"), demo);
    fnBox.append(top, fnForm, fnKeys);
    st.fns.forEach(f => {
      const r = el("div", "mg-fn" + (f.on ? "" : " off"));
      const dot = el("button", "mg-fdot"); dot.type = "button"; dot.style.background = f.c; dot.title = f.on ? "Dölj" : "Visa";
      dot.onclick = () => { f.on = !f.on; drawFns(); draw(); persist(); };
      // Texten går att ändra direkt – Enter (eller klicka utanför) ritar om
      const inp = el("input", "mg-fedit"); inp.type = "text"; inp.spellcheck = false;
      const vert = /^\s*x\s*=/.test(f.s), shown = vert || /^\s*(y|[fgh]\s*\(\s*x\s*\))\s*=/i.test(f.s) ? f.s : "y = " + f.s;
      inp.value = shown;
      inp.setAttribute("aria-label", "Ändra funktionen");
      inp.title = "Ändra och tryck Enter för att rita igen";
      if (!fnOf(f)) inp.classList.add("bad");
      const apply = () => {
        const v = inp.value.trim();
        if (!v || v === shown) { inp.value = shown; return; }
        try { mtlParseFn(v); }
        catch (err) { toast(err.message); playClass(inp, "shake"); inp.classList.add("bad"); return; }
        snap(); f.s = v; f.on = true;
        drawFns(); draw(); persist();
      };
      inp.addEventListener("keydown", e => { e.stopPropagation(); if (e.key === "Enter") { e.preventDefault(); apply(); } if (e.key === "Escape") { inp.value = shown; inp.blur(); } });
      inp.addEventListener("focus", () => { lastIn = inp; });
      inp.addEventListener("change", apply);
      const del = el("button", "mg-fdel"); del.type = "button"; del.innerHTML = MTL_IC.x; del.title = "Ta bort"; del.setAttribute("aria-label", "Ta bort funktionen");
      del.onclick = () => { snap(); st.fns = st.fns.filter(x => x !== f); drawFns(); draw(); persist(); };
      r.append(dot, inp, del);
      fnBox.append(r);
    });
  }
  // Ritar allt
  const NS = "http://www.w3.org/2000/svg";
  const mk = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); parent.append(e); return e; };
  function lineEnds(a, b) {
    // Linjen genom a och b, utdragen till kanten av rutan
    const [ax, ay] = toPx(a.x, a.y), [bx, by] = toPx(b.x, b.y), dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1, k = (W + Hh) * 2 / L;
    return [ax - dx * k, ay - dy * k, ax + dx * k, ay + dy * k];
  }
  function draw() {
    svg.setAttribute("viewBox", `0 0 ${W} ${Hh}`);
    svg.innerHTML = "";
    const step = mtlNice(48 / st.sc), minor = step / 5;
    const g = mk("g", { class: "mg-grid" }, svg);
    const [x0, y1] = toXY(0, 0), [x1, y0] = toXY(W, Hh);
    if (minor * st.sc >= 7) {
      for (let k = Math.ceil(x0 / minor); k * minor <= x1; k++) { const [px] = toPx(k * minor, 0); mk("line", { x1: px, y1: 0, x2: px, y2: Hh, class: "mn" }, g); }
      for (let k = Math.ceil(y0 / minor); k * minor <= y1; k++) { const [, py] = toPx(0, k * minor); mk("line", { x1: 0, y1: py, x2: W, y2: py, class: "mn" }, g); }
    }
    for (let k = Math.ceil(x0 / step); k * step <= x1; k++) { const [px] = toPx(k * step, 0); mk("line", { x1: px, y1: 0, x2: px, y2: Hh, class: "mj" }, g); }
    for (let k = Math.ceil(y0 / step); k * step <= y1; k++) { const [, py] = toPx(0, k * step); mk("line", { x1: 0, y1: py, x2: W, y2: py, class: "mj" }, g); }
    // Axlarna (vid kanten om origo inte syns)
    const [ox, oy] = toPx(0, 0), ax = Math.max(0, Math.min(W, ox)), ay = Math.max(0, Math.min(Hh, oy));
    const axes = mk("g", { class: "mg-axes" }, svg);
    mk("line", { x1: 0, y1: ay, x2: W, y2: ay }, axes);
    mk("line", { x1: ax, y1: 0, x2: ax, y2: Hh }, axes);
    mk("path", { d: `M${W - 9} ${ay - 5}L${W - 1} ${ay}L${W - 9} ${ay + 5}`, class: "arr" }, axes);
    mk("path", { d: `M${ax - 5} 9L${ax} 1L${ax + 5} 9`, class: "arr" }, axes);
    mk("text", { x: W - 10, y: ay - 8, class: "mg-ax" }, axes).textContent = "x";
    mk("text", { x: ax + 9, y: 13, class: "mg-ax" }, axes).textContent = "y";
    const lab = mk("g", { class: "mg-lab" }, svg);
    const ly = Math.max(14, Math.min(Hh - 5, ay + 15)), lx = ax - 5 < 22 ? ax + 5 : ax - 5;
    for (let k = Math.ceil(x0 / step); k * step <= x1; k++) {
      const x = k * step;
      if (!k) continue;
      const [px] = toPx(x, 0); if (px < 10 || px > W - 14) continue;
      mk("text", { x: px, y: ly, "text-anchor": "middle" }, lab).textContent = mtlFmtAx(x, step);
      mk("line", { x1: px, y1: ay - 3, x2: px, y2: ay + 3, class: "tk" }, lab);
    }
    for (let k = Math.ceil(y0 / step); k * step <= y1; k++) {
      const y = k * step;
      if (!k) continue;
      const [, py] = toPx(0, y); if (py < 14 || py > Hh - 8) continue;
      mk("text", { x: lx, y: py + 4, "text-anchor": ax - 5 < 22 ? "start" : "end" }, lab).textContent = mtlFmtAx(y, step);
      mk("line", { x1: ax - 3, y1: py, x2: ax + 3, y2: py, class: "tk" }, lab);
    }
    if (ox > 8 && ox < W - 8 && oy > 8 && oy < Hh - 8) mk("text", { x: ox - 5, y: oy + 15, "text-anchor": "end" }, lab).textContent = "0";
    // Funktionerna
    const fg = mk("g", { class: "mg-fg" }, svg);
    for (const f of st.fns) {
      if (!f.on) continue;
      const p = fnOf(f);
      if (!p) continue;
      if (p.vert != null) { const [px] = toPx(p.vert, 0); mk("line", { x1: px, y1: 0, x2: px, y2: Hh, stroke: f.c, class: "fn" }, fg); continue; }
      let d = "", prev = null;
      for (let px = -1; px <= W + 1; px += 1.5) {
        const [x] = toXY(px, 0), y = fval(p, x);
        if (!isFinite(y)) { prev = null; continue; }
        const [, py] = toPx(x, y);
        const cpy = Math.max(-Hh * 2, Math.min(Hh * 3, py));
        if (prev != null && Math.abs(cpy - prev) > Hh * 1.2) { prev = null; }
        d += (prev == null ? "M" : "L") + px.toFixed(1) + " " + cpy.toFixed(1);
        prev = cpy;
      }
      if (d) mk("path", { d, stroke: f.c, class: "fn" }, fg);
    }
    // Linjer och sträckor
    const lg = mk("g", { class: "mg-lines" }, svg);
    const P = id => st.pts.find(p => p.id === id);
    for (const l of st.lines) {
      const a = P(l.a), b = P(l.b);
      if (!a || !b) continue;
      if (l.seg) { const [ax2, ay2] = toPx(a.x, a.y), [bx2, by2] = toPx(b.x, b.y); mk("line", { x1: ax2, y1: ay2, x2: bx2, y2: by2, class: "seg" }, lg); }
      else { const [x1_, y1_, x2_, y2_] = lineEnds(a, b); mk("line", { x1: x1_, y1: y1_, x2: x2_, y2: y2_, class: "ln" }, lg); }
    }
    // Punkterna
    const pg = mk("g", { class: "mg-pts" }, svg);
    for (const p of st.pts) {
      const [px, py] = toPx(p.x, p.y);
      if (px < -20 || px > W + 20 || py < -20 || py > Hh + 20) continue;
      mk("circle", { cx: px, cy: py, r: 5.5, class: "pt" + (pending === p.id ? " sel" : "") }, pg);
      const t = mk("text", { x: px + 8, y: py - 8, class: "ptl" }, pg);
      t.textContent = `${p.n}(${mtlFmtC(p.x)}${Number.isInteger(Math.round(p.x * 1000) / 1000) && Number.isInteger(Math.round(p.y * 1000) / 1000) ? ", " : "; "}${mtlFmtC(p.y)})`;
    }
    if (hover && (mode === "point" || mode === "line" || mode === "seg")) {
      const [px, py] = toPx(hover.x, hover.y);
      mk("circle", { cx: px, cy: py, r: 5, class: "hov" }, pg);
    }
    drawInfo();
  }
  function drawInfo() {
    info.innerHTML = "";
    const P = id => st.pts.find(p => p.id === id);
    for (const l of st.lines) {
      const a = P(l.a), b = P(l.b);
      if (!a || !b) continue;
      const r = el("div", "mg-irow"), tx = el("span", "mg-itx");
      let src;
      if (l.seg) {
        const L = Math.hypot(b.x - a.x, b.y - a.y);
        src = `Sträckan ${a.n}${b.n}: längd $= ${mtlFmtC(L).replace(",", "{,}")}$ l.e.`;
      } else if (Math.abs(b.x - a.x) < 1e-12) src = `Linjen genom ${a.n} och ${b.n}: $x = ${mtlFmtC(a.x).replace(",", "{,}")}$ (lodrät)`;
      else {
        const k = (b.y - a.y) / (b.x - a.x), m = a.y - k * a.x;
        const fr = v => { const f = mtlFrac(v); return f && f.d <= 12 ? (f.n < 0 ? "-" : "") + `\\frac{${Math.abs(f.n)}}{${f.d}}` : mtlFmtC(v).replace("−", "-").replace(",", "{,}"); };
        const kk = Math.abs(k - 1) < 1e-9 ? "" : Math.abs(k + 1) < 1e-9 ? "-" : fr(k), mm = Math.abs(m) < 1e-9 ? "" : (m > 0 ? " + " : " - ") + fr(Math.abs(m));
        const eq = Math.abs(k) < 1e-9 ? `y = ${fr(m)}` : `y = ${kk}x${mm}`;
        src = `Linjen genom ${a.n} och ${b.n}: $${eq}$  ·  $k = ${fr(k)}$, $m = ${fr(m)}$`;
      }
      tx.innerHTML = mlTextHtml(src);
      tx.dataset.plain = mlPlainText(src);
      r.append(tx);
      const d = el("button", "mg-fdel"); d.type = "button"; d.innerHTML = MTL_IC.x; d.title = "Ta bort"; d.setAttribute("aria-label", "Ta bort");
      d.onclick = () => { snap(); st.lines = st.lines.filter(x => x !== l); draw(); persist(); };
      r.append(d);
      info.append(r);
    }
  }
  // Var är man? (fäster mot rutnätet, mot en graf eller en punkt)
  function locate(px, py) {
    let [x, y] = toXY(px, py);
    for (const p of st.pts) { const [qx, qy] = toPx(p.x, p.y); if (Math.hypot(qx - px, qy - py) < 14) return { x: p.x, y: p.y, pt: p }; }
    const s = snapStep();
    // Nära en graf: punkten hamnar på grafen
    for (const f of st.fns) {
      if (!f.on) continue;
      const p = fnOf(f);
      if (!p || p.vert != null) continue;
      const xs = mtlRound(x, s / 2), fy = fval(p, xs);
      if (isFinite(fy) && Math.abs(toPx(xs, fy)[1] - py) < 12) return { x: xs, y: Math.round(fy * 1000) / 1000, fn: f };
    }
    return { x: mtlRound(x, s), y: mtlRound(y, s) };
  }
  function hitLine(px, py) {
    const P = id => st.pts.find(p => p.id === id);
    for (const l of st.lines) {
      const a = P(l.a), b = P(l.b); if (!a || !b) continue;
      const [ax2, ay2] = toPx(a.x, a.y), [bx2, by2] = toPx(b.x, b.y), dx = bx2 - ax2, dy = by2 - ay2, L2 = dx * dx + dy * dy || 1;
      let t = ((px - ax2) * dx + (py - ay2) * dy) / L2;
      if (l.seg) t = Math.max(0, Math.min(1, t));
      if (Math.hypot(ax2 + t * dx - px, ay2 + t * dy - py) < 10) return l;
    }
    return null;
  }
  function addPoint(loc) {
    if (loc.pt) return loc.pt;
    const p = { id: "p" + Date.now().toString(36) + Math.random().toString(36).slice(2, 4), x: loc.x, y: loc.y, n: nextName() };
    st.pts.push(p);
    return p;
  }
  function tapAt(px, py) {
    const loc = locate(px, py);
    if (mode === "point") { if (loc.pt) return; snap(); addPoint(loc); sfx("tap"); }
    else if (mode === "line" || mode === "seg") {
      snap();
      const p = addPoint(loc);
      if (!pending) { pending = p.id; }
      else if (pending !== p.id) { st.lines.push({ id: "l" + Date.now().toString(36), a: pending, b: p.id, seg: mode === "seg" }); pending = null; sfx("select"); }
    } else if (mode === "erase") {
      if (loc.pt) { snap(); st.pts = st.pts.filter(p => p !== loc.pt); st.lines = st.lines.filter(l => l.a !== loc.pt.id && l.b !== loc.pt.id); }
      else { const l = hitLine(px, py); if (l) { snap(); st.lines = st.lines.filter(x => x !== l); } }
    }
    draw(); persist();
  }
  // Pekaren: tryck, dra, nyp
  const ptrs = new Map();
  let pinch = null, moved = false, downAt = null;
  const rel = e => { const r = svg.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * Hh / r.height]; };
  svg.addEventListener("pointerdown", e => {
    svg.setPointerCapture?.(e.pointerId);
    ptrs.set(e.pointerId, rel(e));
    moved = false;
    if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), sc: st.sc, mid: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; drag = null; return; }
    const [px, py] = rel(e);
    downAt = [px, py];
    const loc = locate(px, py);
    if (mode === "move" && loc.pt) { snap(); drag = { pt: loc.pt }; }
    else drag = { pan: true, x: px, y: py, cx: st.cx, cy: st.cy };
  });
  svg.addEventListener("pointermove", e => {
    const [px, py] = rel(e);
    if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, [px, py]);
    if (pinch && ptrs.size === 2) {
      const [a, b] = [...ptrs.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      const [x, y] = toXY(pinch.mid[0], pinch.mid[1]);
      st.sc = Math.max(1e-9, Math.min(1e12, pinch.sc * d / (pinch.d || 1)));
      st.cx = x - (pinch.mid[0] - W / 2) / st.sc; st.cy = y + (pinch.mid[1] - Hh / 2) / st.sc;
      moved = true; draw(); return;
    }
    const [x, y] = toXY(px, py);
    read.textContent = `x = ${mtlFmtC(x)}   y = ${mtlFmtC(y)}`;
    if (drag?.pt) { const l = locate(px, py); if (!l.pt || l.pt === drag.pt) { drag.pt.x = l.x; drag.pt.y = l.y; } moved = true; draw(); return; }
    if (drag?.pan && ptrs.size === 1) {
      if (Math.hypot(px - drag.x, py - drag.y) > 6 || moved) {
        moved = true;
        st.cx = drag.cx - (px - drag.x) / st.sc; st.cy = drag.cy + (py - drag.y) / st.sc;
        draw();
      }
      return;
    }
    if (e.pointerType === "mouse") { hover = locate(px, py); draw(); }
  });
  const up = e => {
    const was = ptrs.has(e.pointerId);
    ptrs.delete(e.pointerId);
    if (pinch) { if (ptrs.size < 2) { pinch = null; persist(); } return; }
    if (!was) return;
    const d = drag; drag = null;
    if (d?.pt) { if (moved) { persist(); draw(); } else undo.pop(); return; }
    if (moved) { persist(); return; }
    if (e.type === "pointerup" && downAt && mode !== "move") tapAt(downAt[0], downAt[1]);
  };
  svg.addEventListener("pointerup", up);
  svg.addEventListener("pointercancel", up);
  svg.addEventListener("pointerleave", () => { if (hover) { hover = null; draw(); } read.textContent = ""; });
  svg.addEventListener("wheel", e => { e.preventDefault(); const [px, py] = rel(e); zoomAt(px, py, e.deltaY < 0 ? 1.15 : 1 / 1.15); }, { passive: false });
  // Storleken följer rutan
  const ro = new ResizeObserver(() => {
    const r = wrap.getBoundingClientRect();
    if (r.width < 20) return;
    W = Math.round(r.width); Hh = Math.round(r.height);
    draw();
  });
  ro.observe(wrap);
  drawFns(); draw();
  return { el: root, st, redraw: () => { fnCache.clear(); drawFns(); draw(); },
    add(fns, pts = [], rad = st.rad) {
      snap();
      for (const s of fns) {
        if (st.fns.some(f => f.s.replace(/\s+/g, "") === s.replace(/\s+/g, ""))) continue;
        if (st.fns.length >= 8) st.fns.shift();
        const used = new Set(st.fns.map(f => f.c));
        st.fns.push({ id: "f" + Date.now().toString(36) + Math.random().toString(36).slice(2, 4), s, c: MTL_COLORS.find(c => !used.has(c)) || MTL_COLORS[0], on: true });
      }
      for (const [x, y, n] of pts) if (isFinite(x) && isFinite(y)) st.pts.push({ id: "p" + Date.now().toString(36) + Math.random().toString(36).slice(2, 4), x, y, n: n || nextName() });
      st.rad = rad; drawRad();
      // Visa lösningarna
      const xs = pts.map(p => p[0]).filter(isFinite), ys = pts.map(p => p[1]).filter(isFinite);
      const fit = () => { if (!xs.length) return;
        const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
        st.cx = (x0 + x1) / 2; st.cy = (y0 + y1) / 2;
        const span = Math.max(x1 - x0, y1 - y0, 8);
        st.sc = Math.max(1e-9, Math.min(1e12, Math.min(W, Hh) / (span * 2.2)));
        draw();
      };
      fit(); setTimeout(fit, 80);
      drawFns(); draw(); persist();
    } };
}


// =====================================================================
//  Tangenter med mattetecken (sin, √, π …) – skriver i den ruta du senast var i
// =====================================================================
const MTL_SYM = [["x", "x"], ["y", "y"], ["^", "^"], ["x²", "^2"], ["√", "√("], ["π", "π"], ["e", "e"], ["sin", "sin("], ["cos", "cos("], ["tan", "tan("],
  ["ln", "ln("], ["log", "log("], ["|x|", "||"], ["(", "("], [")", ")"], ["·", "·"], ["/", "/"], ["=", " = "], ["°", "°"], ["⌫", "back"]];
function mtlSymKeys(getInput, list = MTL_SYM) {
  const bar = el("div", "mg-sym");
  bar.setAttribute("aria-label", "Mattetecken");
  for (const [lab, ins] of list) {
    const b = el("button", "mg-symk" + (ins === "back" ? " del" : ""), lab); b.type = "button";
    b.onpointerdown = e => e.preventDefault();
    b.onclick = () => {
      const inp = getInput();
      if (!inp) return;
      const a = inp.selectionStart ?? inp.value.length, z = inp.selectionEnd ?? a;
      if (ins === "back") { if (a !== z) inp.setRangeText("", a, z, "end"); else if (a > 0) inp.setRangeText("", a - 1, a, "end"); }
      else {
        inp.setRangeText(ins, a, z, "end");
        if (ins === "||") inp.setSelectionRange(a + 1, a + 1);
      }
      inp.focus();
      inp.dispatchEvent(new Event("input", { bubbles: true }));
    };
    bar.append(b);
  }
  return bar;
}

// Exempelgrafer i koordinatsystemet
const MTL_DEMOS = [
  { name: "Räta linjer", fns: ["y = 2x + 1", "y = -0.5x + 3"], tip: "två linjer som skär varandra", sc: 40 },
  { name: "Parablerna", fns: ["y = x^2 - 4", "y = -(x - 2)^2 + 3"], sc: 35 },
  { name: "Sinus och cosinus", fns: ["y = sin(x)", "y = cos(x)", "y = 2sin(x)"], sc: 30 },
  { name: "Hjärta", fns: ["y = √(1 - (|x| - 1)^2)", "y = arccos(1 - |x|) - π"], sc: 70, cy: -0.9, tip: "två funktioner blir ett hjärta" },
  { name: "Smiley", fns: ["y = √(16 - x^2)", "y = -√(16 - x^2)", "y = -√(4 - x^2) - 0.3"], pts: [[-1.5, 1.6, "Ö1"], [1.5, 1.6, "Ö2"]], sc: 32, tip: "en cirkel, en mun och två ögon" },
  { name: "Exponentiell tillväxt", fns: ["y = 2^x", "y = 0.5^x", "y = e^x"], sc: 40, cy: 2 },
  { name: "Absolutbelopp (V-form)", fns: ["y = |x|", "y = |x - 2| - 1"], sc: 40 },
  { name: "Hyperbel", fns: ["y = 1/x", "y = 4/x"], sc: 35 },
  { name: "Vågen som växer", fns: ["y = x·sin(x)", "y = x", "y = -x"], sc: 18 },
  { name: "Tredjegradare", fns: ["y = x^3 - 3x"], sc: 45 },
  { name: "Klockkurvan", fns: ["y = e^(-x^2)", "y = 2e^(-x^2/4)"], sc: 70, cy: 0.8 }
];

// Kopiera matte som vanlig text (annars blir det mellanslag mellan varje tecken)
function mtlPlainOf(node) {
  if (node.nodeType === 3) return node.nodeValue;
  if (node.nodeType !== 1 && node.nodeType !== 11) return "";
  const kids = () => [...node.childNodes].map(mtlPlainOf).join("");
  const c = node.classList;
  if (!c) return kids();
  if (c.contains("msup")) { const t = kids(); return "^" + (t.length > 1 ? "(" + t + ")" : t); }
  if (c.contains("msub")) return "_" + kids();
  if (c.contains("mfrac")) { const n = node.querySelector(".mnum"), d = node.querySelector(".mden"); const w = t => /^[\w.,]+$/.test(t) ? t : "(" + t + ")"; return "(" + w(n ? mtlPlainOf(n) : "") + "/" + w(d ? mtlPlainOf(d) : "") + ")"; }
  if (c.contains("msqrt")) { const r = node.querySelector(".mrb"); return "√(" + (r ? mtlPlainOf(r) : "") + ")"; }
  if (c.contains("mrs") || node.tagName === "svg") return "";
  return kids();
}
document.addEventListener("copy", e => {
  const sel = getSelection();
  if (!sel || sel.isCollapsed || !sel.rangeCount) return;
  const frag = sel.getRangeAt(0).cloneContents();
  if (!frag.querySelector?.(".ml")) {
    const n = sel.anchorNode?.parentElement?.closest?.(".ml");
    if (!n) return;
  }
  const own = sel.anchorNode?.parentElement?.closest?.("[data-plain]");
  const text = own && own.contains(sel.focusNode) && sel.toString().length >= own.textContent.length - 2 ? own.dataset.plain : mtlPlainOf(frag).replace(/[ \t]+/g, " ").trim();
  if (!text) return;
  e.clipboardData?.setData("text/plain", text);
  e.preventDefault();
});

// =====================================================================
//  Ekvationslösaren (som Lös i GeoGebra)
// =====================================================================
// En ekvation med x (t.ex. 3x − 7 = 2x + 5, x² − 5x + 6 = 0, 2^x = 32, sin x = 0,5) löses genom att leta efter
// nollställen till VL − HL (teckenbyten + dubbelrötter, förfinade), och två linjära ekvationer med x och y
// (x + y = 5, x − y = 1) löses som ett ekvationssystem. Svaren visas exakt när det går (bråk, √) och kan ritas.
function mtlSplitEq(src) {
  const parts = String(src).split("=");
  if (parts.length > 2) throw new Error("Bara ett likhetstecken per ekvation");
  const L = parts[0].trim(), R = (parts[1] ?? "0").trim();
  if (!L || !R) throw new Error("Det saknas något på ena sidan om =");
  return [L, R];
}
function mtlExact(v) {
  if (Math.abs(v) < 1e-10) return "0";
  if (Math.abs(v - Math.round(v)) < 1e-9) return mtlFmt(Math.round(v));
  const f = mtlFrac(v);
  if (f && f.d <= 1000 && Math.abs(v - f.n / f.d) < 1e-10) return `${f.n < 0 ? "−" : ""}${Math.abs(f.n)}/${f.d}`;
  const q = v * v, r = Math.round(q);
  if (r <= 10000 && Math.abs(q - r) < 1e-8 && Math.abs(Math.sqrt(r) - Math.round(Math.sqrt(r))) > 1e-9) return `${v < 0 ? "−" : ""}√${r}`;
  return null;
}
function mtlRoots(f, lo, hi, n) {
  const out = [], h = (hi - lo) / n;
  const bis = (a, b, fa) => { for (let k = 0; k < 90; k++) { const m = (a + b) / 2, fm = f(m); if (!isFinite(fm)) return null; if (fa * fm <= 0) b = m; else { a = m; fa = fm; } } return (a + b) / 2; };
  let x0 = lo, v0 = f(x0), x1 = lo + h, v1 = f(x1);
  for (let i = 2; i <= n + 1; i++) {
    const x2 = lo + i * h, v2 = f(x2);
    if (isFinite(v0) && isFinite(v1)) {
      if (v0 === 0) out.push(x0);
      else if (v0 * v1 < 0) { const r = bis(x0, x1, v0); if (r != null && Math.abs(f(r)) < 1e-6) out.push(r); }
      else if (isFinite(v2) && Math.abs(v1) < Math.abs(v0) && Math.abs(v1) <= Math.abs(v2) && v1 * v2 > 0) {
        // Ett minimum av |f| som nästan nuddar noll: en dubbelrot (t.ex. (x − 2)² = 0)
        let a = x0, b = x2;
        for (let k = 0; k < 120; k++) { const m1 = a + (b - a) / 3, m2 = b - (b - a) / 3; if (Math.abs(f(m1)) < Math.abs(f(m2))) b = m2; else a = m1; }
        const r = (a + b) / 2;
        if (Math.abs(f(r)) < 1e-9) out.push(r);
      }
    }
    x0 = x1; v0 = v1; x1 = x2; v1 = v2;
  }
  return out;
}
function mtlSolveEq(src, deg) {
  const eqs = String(src).split(/[;\n]|,(?=\s*[^\d\s])/).map(t => t.trim()).filter(Boolean);
  const pre = t => mtlPre(t.replace(/,(\d)/g, ".$1").replace(/°/g, ""));
  const vars = new Set();
  for (const e of eqs) for (const ch of e.replace(/sin|cos|tan|ln|log|lg|sqrt|abs|arcsin|arccos|arctan|π|pi|e\^/g, " ").match(/[a-zåäö]/gi) || []) vars.add(ch.toLowerCase());
  vars.delete("e");
  if (eqs.length === 2 || vars.has("y")) {
    if (eqs.length !== 2) throw new Error("Med både x och y behövs två ekvationer – skriv dem med kommatecken emellan");
    const g = eqs.map(e => { const [L, R] = mtlSplitEq(e); const a = mAst(pre(L)), b = mAst(pre(R)); return (x, y) => mEval(a, { x, y }, { rad: !deg }) - mEval(b, { x, y }, { rad: !deg }); });
    const co = g.map(fn => { const c = fn(0, 0), a = fn(1, 0) - c, b = fn(0, 1) - c; return { a, b, c, lin: Math.abs(fn(2.7, -1.3) - (a * 2.7 + b * -1.3 + c)) < 1e-7 }; });
    if (!co.every(k => k.lin)) throw new Error("Systemet är inte linjärt – rita kurvorna i koordinatsystemet och se var de skär varandra");
    const [p, q] = co, det = p.a * q.b - p.b * q.a;
    if (Math.abs(det) < 1e-12) {
      const same = Math.abs(p.a * q.c - q.a * p.c) < 1e-9 && Math.abs(p.b * q.c - q.b * p.c) < 1e-9;
      return { kind: "sys", none: !same, many: same, eqs, co };
    }
    const x = (-p.c * q.b + q.c * p.b) / det, y = (-p.a * q.c + q.a * p.c) / det;
    return { kind: "sys", x, y, eqs, co };
  }
  if (eqs.length !== 1) throw new Error("Skriv en ekvation i taget (eller två med x och y)");
  const [L, R] = mtlSplitEq(eqs[0]);
  const a = mAst(pre(L)), b = mAst(pre(R));
  const f = x => { try { return mEval(a, { x }, { rad: !deg }) - mEval(b, { x }, { rad: !deg }); } catch (e) { if (/Okänd bokstav/.test(e.message)) throw e; return NaN; } };
  f(1.234);
  const all = [...mtlRoots(f, -10, 10, 20000), ...mtlRoots(f, -1000, 1000, 20000), ...mtlRoots(f, -1e5, 1e5, 20000)];
  const roots = [];
  for (const r0 of all.sort((u, v) => u - v)) {
    const r = Math.abs(r0 - Math.round(r0)) < 1e-9 ? Math.round(r0) : r0;
    if (!roots.some(q => Math.abs(q - r) < 1e-7 * Math.max(1, Math.abs(r)))) roots.push(r);
  }
  // Alltid sant? (t.ex. 2(x + 1) = 2x + 2)
  const always = [-3.7, -1, 0.4, 2.2, 9.1].every(x => Math.abs(f(x)) < 1e-9);
  let periodic = false, shown = roots;
  if (roots.length > 10) { periodic = true; const P = deg ? 360 : 2 * Math.PI; shown = roots.filter(r => r >= -1e-9 && r < P - 1e-9); }
  return { kind: "one", roots: shown, always, periodic, period: deg ? 360 : 2 * Math.PI, L, R };
}
function mtlSolve(host, opts = {}) {
  const box = el("div", "mq-solve");
  const form = el("form", "mq-form"); form.autocomplete = "off";
  const inp = el("input", "mq-in"); inp.type = "text"; inp.spellcheck = false;
  inp.placeholder = "3x − 7 = 2x + 5";
  inp.setAttribute("aria-label", "Skriv en ekvation");
  const go = el("button", "mg-fnadd", "Lös"); go.type = "submit";
  form.append(inp, go);
  inp.addEventListener("keydown", e => e.stopPropagation());
  const keys = mtlSymKeys(() => inp);
  const degRow = el("div", "mq-deg");
  const degB = el("button", "mg-zb rad"); degB.type = "button";
  const drawDeg = () => { const d = load("app.calcDeg", true) !== false; degB.textContent = d ? "DEG" : "RAD"; degB.title = d ? "sin/cos/tan i grader (tryck för radianer)" : "sin/cos/tan i radianer (tryck för grader)"; };
  degB.onclick = () => { save("app.calcDeg", !(load("app.calcDeg", true) !== false)); drawDeg(); if (inp.value.trim()) run(); };
  drawDeg();
  const ex = el("div", "mq-ex");
  ex.append(el("small", "", "Prova:"));
  for (const t of ["3x − 7 = 2x + 5", "x^2 − 5x + 6 = 0", "2^x = 32", "x/4 + 2 = 5", "sin(x) = 0,5", "x + y = 5, x − y = 1"]) {
    const b = el("button", "mq-chip", t); b.type = "button";
    b.onclick = () => { inp.value = t; run(); };
    ex.append(b);
  }
  degRow.append(ex, degB);
  const out = el("div", "mq-out");
  const hist = el("div", "mq-hist");
  box.append(form, keys, degRow, out, hist);
  host.append(box);
  const H = () => { const h = load("app.solveHist", []); return Array.isArray(h) ? h : []; };
  function drawHist() {
    hist.innerHTML = "";
    const h = H();
    if (!h.length) return;
    hist.append(el("small", "mq-hh", "Tidigare – tryck för att ändra och lösa igen"));
    h.slice().reverse().slice(0, 6).forEach(t => {
      const b = el("button", "mq-hrow", t); b.type = "button";
      b.onclick = () => { inp.value = t; inp.focus(); inp.setSelectionRange(t.length, t.length); };
      hist.append(b);
    });
  }
  const fmtX = (v, deg) => { const e = mtlExact(v); const d = mtlFmt(Number(v.toPrecision(10))) + (deg ? "" : ""); return e && e !== d ? `${e} ≈ ${d}` : d; };
  function run() {
    const t = inp.value.trim();
    if (!t) return;
    const deg = load("app.calcDeg", true) !== false;
    out.innerHTML = "";
    let r;
    try { r = mtlSolveEq(t, deg); }
    catch (e) {
      out.append(el("p", "mq-err", /Okänd bokstav/.test(e.message) ? "Använd x som obekant (och y om du har två ekvationer)." : e.message));
      playClass(inp, "shake");
      return;
    }
    const h = H().filter(x => x !== t); h.push(t); save("app.solveHist", h.slice(-12)); drawHist();
    const res = el("div", "mq-res");
    const add = (txt, cls = "") => { const d = el("div", "mq-line " + cls); d.innerHTML = mlTextHtml(txt); d.dataset.plain = mlPlainText(txt); res.append(d); };
    let pts = [], fns = [];
    if (r.kind === "sys") {
      if (r.none) add("Ekvationssystemet saknar lösning – linjerna är parallella.", "no");
      else if (r.many) add("Oändligt många lösningar – det är samma linje.", "no");
      else {
        add(`$x = ${(mtlExact(r.x) || mtlFmtC(r.x)).replace(",", "{,}").replace("−", "-")}$`, "ok");
        add(`$y = ${(mtlExact(r.y) || mtlFmtC(r.y)).replace(",", "{,}").replace("−", "-")}$`, "ok");
        pts = [[r.x, r.y, "S"]];
      }
      for (const k of r.co) fns.push(Math.abs(k.b) < 1e-12 ? `x = ${Number((-k.c / k.a).toPrecision(8))}` : `y = ${Number((-k.a / k.b).toPrecision(8))}x + ${Number((-k.c / k.b).toPrecision(8))}`.replace("+ -", "- "));
    } else {
      if (r.always) add("Ekvationen gäller för alla $x$ (båda leden är lika).", "ok");
      else if (!r.roots.length) add("Ingen (reell) lösning hittades.", "no");
      else {
        r.roots.forEach((v, i) => add(`$x${r.roots.length > 1 ? "_" + (i + 1) : ""} = ${fmtX(v, deg).replace(/,/g, "{,}").replace(/−/g, "-")}${r.periodic && deg ? "°" : ""}$`, "ok"));
        if (r.periodic) res.append(el("small", "mq-note", `Ekvationen har oändligt många lösningar – här är de mellan 0 och ${deg ? "360°" : "2π"}. Lägg till hela varv (${deg ? "n · 360°" : "n · 2π"}) för fler.`));
        pts = r.roots.slice(0, 12).map((v, i) => [v, null, r.roots.length > 1 ? "x" + (i + 1) : "x"]);
      }
      fns = [`y = ${r.L}`, `y = ${r.R}`];
      if (pts.length) pts = pts.map(([x, , n]) => { let y = 0; try { y = mEval(mAst(mtlPre(r.L.replace(/,(\d)/g, ".$1"))), { x }, { rad: !deg }); } catch { /* inget */ } return [x, y, n]; });
    }
    out.append(res);
    if (opts.onDraw && fns.length) {
      const b = el("button", "btn mq-draw"); b.type = "button";
      b.innerHTML = MTL_IC.graph + "<span>Rita i koordinatsystemet</span>";
      b.onclick = () => opts.onDraw(fns, pts, !deg);
      out.append(b);
    }
    playClass(res, "pop-in");
  }
  form.onsubmit = e => { e.preventDefault(); run(); };
  drawHist();
  return { el: box };
}
// =====================================================================
//  Verktygslådan: flikar (Kalkylator / Koordinatsystem / Ekvationer) i en panel
// =====================================================================
function mtlPanel(kinds, opts = {}) {
  const dock = el("div", "mtl-dock");
  dock.setAttribute("role", "dialog");
  dock.setAttribute("aria-label", "Matteverktyg");
  const head = el("div", "mtl-head");
  const tabs = el("div", "mtl-tabs");
  const x = el("button", "mtl-x"); x.type = "button"; x.innerHTML = MTL_IC.x; x.setAttribute("aria-label", "Stäng verktygen"); x.title = "Stäng";
  head.append(tabs, x);
  const body = el("div", "mtl-body");
  dock.append(head, body);
  const made = {};
  let cur = null;
  const NAMES = { calc: "Kalkylator", graph: "Koordinatsystem", solve: "Ekvationer" };
  function show(k) {
    cur = k;
    tabs.querySelectorAll("button").forEach(b => b.classList.toggle("on", b.dataset.k === k));
    for (const [kk, v] of Object.entries(made)) v.wrap.classList.toggle("hidden", kk !== k);
    if (!made[k]) {
      const wrap = el("div", "mtl-pane");
      body.append(wrap);
      const gk = opts.graphKey || "free";
      made[k] = { wrap, api: k === "calc" ? mtlCalc(wrap, { getField: opts.getField })
        : k === "solve" ? mtlSolve(wrap, { onDraw: kinds.includes("graph") ? (fns, pts, rad) => { show("graph"); made.graph.api.add(fns, pts, rad); } : null })
        : mtlGraph(wrap, { key: gk, onFull: st => mtlFull(st, gk, () => made.graph?.api.redraw()) }) };
    }
    opts.onShow?.(k);
  }
  kinds.forEach(k => {
    const b = el("button", "mtl-tab"); b.type = "button"; b.dataset.k = k;
    b.innerHTML = MTL_IC[k] + `<span>${NAMES[k]}</span>`;
    b.onclick = () => { show(k); sfx("tap"); };
    tabs.append(b);
  });
  if (kinds.length < 2) tabs.classList.add("one");
  if (kinds.length > 2) tabs.classList.add("three");
  x.onclick = () => opts.onClose?.();
  return { el: dock, show, get cur() { return cur; } };
}
// Koordinatsystemet i helskärm (samma punkter och funktioner)
function mtlFull(st, key, onClose) {
  const bg = el("div", "mtl-full");
  const box = el("div", "mtl-fbox");
  const head = el("div", "mtl-head");
  const t = el("b", "mtl-ftitle"); t.innerHTML = MTL_IC.graph + "<span>Koordinatsystem</span>";
  const x = el("button", "mtl-x"); x.type = "button"; x.innerHTML = MTL_IC.x; x.setAttribute("aria-label", "Stäng helskärm");
  head.append(t, x);
  box.append(head);
  bg.append(box);
  document.body.append(bg);
  mtlGraph(box, { key, state: st, big: true });
  requestAnimationFrame(() => bg.classList.add("show"));
  const close = () => { mtlGraphSave(key, st); bg.classList.remove("show"); setTimeout(() => bg.remove(), 200); onClose?.(); document.removeEventListener("keydown", esc, true); };
  const esc = e => { if (e.key === "Escape") { e.stopPropagation(); close(); } };
  document.addEventListener("keydown", esc, true);
  x.onclick = close;
}
// Verktygen som en ruta (Steg för steg och mobilen)
function mtlSheet(kind, opts = {}) {
  document.querySelector(".mtl-sheetbg")?.remove();
  const bg = el("div", "mtl-sheetbg");
  const p = mtlPanel(opts.kinds || ["calc", "graph", "solve"], { ...opts, onClose: () => close() });
  p.el.classList.add("sheet");
  bg.append(p.el);
  document.body.append(bg);
  p.show(kind);
  requestAnimationFrame(() => bg.classList.add("show"));
  const close = () => { bg.classList.remove("show"); setTimeout(() => bg.remove(), 200); };
  bg.onclick = e => { if (e.target === bg) close(); };
  return { close };
}

// =====================================================================
//  I uppgifterna: verktygen bredvid varje uppgift (om de är påslagna för kapitlet)
// =====================================================================
const mtlWide = () => matchMedia("(min-width: 1080px)").matches;
{
  const prevPlay = mathPlay;
  mathPlay = function (run) {
    const r = prevPlay(run);
    try { mtlMount(run); } catch (e) { console.warn("Matteverktyg:", e); }
    return r;
  };
}
function mtlMount(run) {
  const ch = mathChapter(run.chId), t = mtlOf(ch);
  const kinds = ["calc", "graph", "solve"].filter(k => t[k]);
  const root = view.querySelector("section.mp");
  document.body.classList.remove("mtl-sheet-open");
  if (!kinds.length || !root) { document.body.classList.remove("mtl-on", "mtl-closed"); return; }
  const top = root.querySelector(".adv-top");
  const panel = mtlPanel(kinds, {
    getField: () => (typeof mathLive !== "undefined" && mathLive?.field) || null,
    graphKey: "ch:" + run.chId,
    onClose: () => { panel.el.classList.remove("open"); document.body.classList.add("mtl-closed"); document.body.classList.remove("mtl-sheet-open"); btns.forEach(b => b.classList.remove("on")); },
    onShow: k => btns.forEach(b => b.classList.toggle("on", b.dataset.k === k && (panel.el.classList.contains("open") || mtlWide())))
  });
  root.append(panel.el);
  document.body.classList.add("mtl-on");
  const was = load("app.mtlClosed", false);
  if (was) document.body.classList.add("mtl-closed"); else document.body.classList.remove("mtl-closed");
  // Knapparna uppe: öppnar verktyget (på mobilen som en ruta ovanför knappsatsen)
  const NAMES = { calc: "Kalkylator", graph: "Koordinatsystem", solve: "Ekvationer" };
  const btns = kinds.map(k => {
    const b = el("button", "adv-toggle mtl-topb"); b.type = "button"; b.dataset.k = k;
    b.innerHTML = MTL_IC[k]; b.title = NAMES[k]; b.setAttribute("aria-label", NAMES[k]);
    b.onclick = () => {
      const open = panel.el.classList.contains("open") || (mtlWide() && !document.body.classList.contains("mtl-closed"));
      if (open && panel.cur === k) { panel.el.classList.remove("open"); document.body.classList.add("mtl-closed"); document.body.classList.remove("mtl-sheet-open"); save("app.mtlClosed", true); btns.forEach(x => x.classList.remove("on")); return; }
      document.body.classList.remove("mtl-closed"); save("app.mtlClosed", false);
      panel.el.classList.add("open");
      // På mobilen göms knappsatsen medan verktyget är öppet (då får det plats)
      document.body.classList.toggle("mtl-sheet-open", !mtlWide());
      panel.show(k);
      btns.forEach(x => x.classList.toggle("on", x === b));
    };
    return b;
  });
  top.append(...btns);
  // Stor skärm: kalkylatorn syns direkt (om du inte har stängt panelen)
  panel.show(kinds[0]);
  if (mtlWide() && !was) btns[0].classList.add("on");
  panel.el.querySelector(".mtl-x").addEventListener("click", () => save("app.mtlClosed", true));
}
(function mtlHooks() {
  const prev = typeof klViewChange === "function" ? klViewChange : null;
  window.klViewChange = function (name) {
    if (prev) prev(name);
    if (name !== "math-play") document.body.classList.remove("mtl-on", "mtl-closed", "mtl-sheet-open");
    if (name !== "math-steps") document.querySelector(".mtl-sheetbg")?.remove();
  };
})();

// =====================================================================
//  När du lägger in eller ändrar ett kapitel: slå på verktygen
// =====================================================================
const MTL_SUGGEST = {
  solve: /ekvation|olikhet|nollställe|lös ut/i,
  graph: /funktion|graf|koordinat|linjär|räta linjen|k-värde|lutning|andragrad|parabel|exponentialfunktion|y\s*=|f\s*\(\s*x\s*\)/i,
  calc: /procent|ränta|förändringsfaktor|potens|logaritm|\blg\b|trigonometri|\bsin\b|\bcos\b|\btan\b|statistik|medelvärde|standardavvikelse|exponentiell|grundpotensform|avrundning|area|volym|pythagoras|omkrets|cirkel|moms|valuta|index/i
};
{
  const prevCh = showMathChapter;
  showMathChapter = function (chId = null) {
    const r = prevCh(chId);
    try { mtlChapterTools(chId); } catch (e) { console.warn("Matteverktyg:", e); }
    return r;
  };
  const prevAn = mathAnalyze;
  mathAnalyze = async function (src, existing) {
    const keep = existing ? mtlOf(existing) : mtlOf({ tools: load(lsKey("mathToolsDraft"), null) });
    const before = new Set(mathChapters().map(c => c.id));
    const r = await prevAn(src, existing);
    const ch = existing ? mathChapter(existing.id) : mathChapters().find(c => !before.has(c.id));
    if (ch && (keep.calc || keep.graph || keep.solve)) {
      mathUpdateChapter(ch.id, c => { c.tools = keep; });
      const res = view.querySelector("#mchResult");
      if (res && !res.classList.contains("hidden") && !res.querySelector(".mtl-res")) {
        const n = el("div", "mtl-res");
        n.innerHTML = (keep.calc ? MTL_IC.calc + "<span>Kalkylator</span>" : "") + (keep.graph ? MTL_IC.graph + "<span>Koordinatsystem</span>" : "") + (keep.solve ? MTL_IC.solve + "<span>Ekvationer</span>" : "");
        n.prepend(el("small", "", "Bredvid uppgifterna:"));
        res.querySelector(".mch-res-head")?.after(n);
      }
    }
    if (!existing && ch) save(lsKey("mathToolsDraft"), null);
    return r;
  };
}
function mtlChapterTools(chId) {
  const form = view.querySelector(".mch-form");
  if (!form || form.querySelector(".mtl-set")) return;
  const existing = chId ? mathChapter(chId) : null;
  let t = existing ? mtlOf(existing) : mtlOf({ tools: load(lsKey("mathToolsDraft"), null) });
  const box = el("div", "mtl-set");
  box.append(el("b", "mtl-set-h", "Verktyg i uppgifterna"), el("small", "muted", "Slå på det som kapitlet behöver – det ligger sedan bredvid varje uppgift."));
  const ITEMS = [
    { k: "calc", t: "Kalkylator", d: "Avancerad: potenser, rötter, sin/cos/tan, log, bråk och procent" },
    { k: "graph", t: "Koordinatsystem", d: "Sätt ut punkter, dra linjer och skriv in funktioner, t.ex. y = 2x + 1" },
    { k: "solve", t: "Ekvationslösare", d: "Löser ekvationer som i GeoGebra, t.ex. 3x − 7 = 2x + 5 eller x² = 9" }
  ];
  const togs = ITEMS.map(it => {
    const b = el("button", "mtl-tog"); b.type = "button"; b.dataset.k = it.k;
    b.setAttribute("role", "switch");
    b.innerHTML = `<span class="mtl-tog-ic">${MTL_IC[it.k]}</span><span class="mtl-tog-tx"><b></b><small></small><em class="mtl-sug hidden">Föreslås för kapitlet</em></span><span class="mtl-sw" aria-hidden="true"><i></i></span>`;
    b.querySelector("b").textContent = it.t; b.querySelector("small").textContent = it.d;
    b.onclick = () => {
      t = { ...t, [it.k]: !t[it.k] };
      draw();
      sfx("select");
      if (existing) { mathUpdateChapter(existing.id, c => { c.tools = t; }); toast(t[it.k] ? `${it.t} finns nu bredvid uppgifterna` : `${it.t} är avstängd`); }
      else save(lsKey("mathToolsDraft"), t);
    };
    box.append(b);
    return b;
  });
  const draw = () => togs.forEach(b => { const on = !!t[b.dataset.k]; b.classList.toggle("on", on); b.setAttribute("aria-checked", String(on)); });
  draw();
  // Förslag efter vad kapitlet handlar om
  const sug = () => {
    const text = [...form.querySelectorAll("input, textarea")].map(i => i.value).join(" ");
    togs.forEach(b => b.querySelector(".mtl-sug").classList.toggle("hidden", !!t[b.dataset.k] || !MTL_SUGGEST[b.dataset.k].test(text)));
  };
  form.addEventListener("input", () => { clearTimeout(box._t); box._t = setTimeout(sug, 400); });
  sug();
  const foot = form.querySelector(".mch-foot");
  foot.before(box);
}
