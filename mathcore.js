"use strict";
// =====================================================================
//  Mattemotorn – läser, räknar, jämför och visar matte. Ingen DOM här,
//  så den går att testa fristående.
//   mlParse(text)      LaTeX-lite eller miniräknarsyntax → träd (samma träd som formelskrivaren använder)
//   mlHtml(träd)       träd → HTML          mlTex(träd) → LaTeX-lite-text
//   mAst(träd|text)    → uttrycksträd (AST) som går att räkna med
//   mEval / mTex       räkna ut / skriva ut ett uttryck
//   mCheck             jämför elevens svar med facit
//   mt*                uppgiftsmallar: slumpa tal, räkna ut facit i kod och kontrollera mallen
//   mq*                formelskrivarens redigering (markör, bråk, exponent, rot …)
// =====================================================================

// ---------- Trädet ----------
// Rad = { n: [noder] }. Noder: { t:"c", v:"x" } tecken · { t:"frac", a, b } bråk · { t:"sup", a } exponent
// { t:"sub", a } index · { t:"sqrt", a, i? } rot · { t:"text", v, fn? } text/funktionsnamn · { t:"ovl", a } streck över
function mRow(n = []) { return { n }; }
const ML_GREEK = { alpha: "α", beta: "β", gamma: "γ", delta: "δ", epsilon: "ε", varepsilon: "ε", theta: "θ", vartheta: "θ", lambda: "λ", mu: "μ",
  pi: "π", rho: "ρ", sigma: "σ", tau: "τ", phi: "φ", varphi: "φ", omega: "ω", Delta: "Δ", Gamma: "Γ", Theta: "Θ", Lambda: "Λ", Sigma: "Σ",
  Phi: "Φ", Omega: "Ω", Pi: "Π" };
const ML_SYM = { cdot: "·", times: "×", div: "÷", pm: "±", mp: "∓", le: "≤", leq: "≤", leqslant: "≤", ge: "≥", geq: "≥", geqslant: "≥",
  ne: "≠", neq: "≠", approx: "≈", infty: "∞", circ: "°", degree: "°", cdots: "…", ldots: "…", dots: "…", Rightarrow: "⇒", implies: "⇒",
  rightarrow: "→", to: "→", Leftrightarrow: "⇔", iff: "⇔", angle: "∠", triangle: "△", perp: "⊥", parallel: "∥", equiv: "≡", sim: "∼",
  lt: "<", gt: ">", prime: "′", in: "∈", emptyset: "∅", varnothing: "∅", cup: "∪", cap: "∩", mid: "|", vert: "|", lvert: "|", rvert: "|",
  lbrace: "{", rbrace: "}", langle: "⟨", rangle: "⟩", ast: "·", "%": "%", "{": "{", "}": "}", "#": "#", "&": "&", "_": "_", $: "$" };
const ML_SPACE = new Set([",", ";", ":", "!", " ", "quad", "qquad", "enspace", "thinspace", "medspace", "thickspace"]);
const ML_SKIP = new Set(["left", "right", "big", "Big", "bigg", "Bigg", "bigl", "bigr", "Bigl", "Bigr", "biggl", "biggr", "middle",
  "displaystyle", "textstyle", "scriptstyle", "limits", "nolimits"]);
const ML_FLAT = new Set(["mathit", "boldsymbol", "mathbf", "bm", "mathsf", "mathnormal", "underline", "hbox", "mbox"]);
const ML_TEXT = new Set(["text", "mathrm", "textrm", "textbf", "textit", "operatorname", "textnormal"]);
const ML_FNNAMES = new Set(["sin", "cos", "tan", "arcsin", "arccos", "arctan", "ln", "log", "lg", "exp", "lim", "max", "min", "cot"]);
const ML_SUPCHARS = { "²": "2", "³": "3", "¹": "1", "⁰": "0", "⁴": "4", "⁵": "5", "⁶": "6", "⁷": "7", "⁸": "8", "⁹": "9", "⁻": "-" };
const ML_CHARMAP = { "−": "-", "–": "-", "—": "-", "⋅": "·", "∙": "·", "∗": "·", "÷": "÷", "∕": "/", "⁄": "/", "，": ",", "＝": "=", "＋": "+" };

// Läser LaTeX-lite (\frac{a}{b}, x^{2}, \sqrt{x} …) men också miniräknarsyntax (a/b, x^2, x^(n+1), sqrt(x)).
// Kastar aldrig fel – det som inte går att förstå blir vanliga tecken.
function mlParse(src) {
  const s = String(src ?? "");
  let i = 0;
  const ch = (v, extra) => ({ t: "c", v, ...(extra || {}) });
  function name() {
    let j = i;
    if (/[a-zA-Z]/.test(s[j] || "")) { while (/[a-zA-Z]/.test(s[j] || "")) j++; }
    else j++;
    const nm = s.slice(i, j); i = j; return nm;
  }
  function skipSp() { while (i < s.length && /\s/.test(s[i])) i++; }
  function arg() {
    skipSp();
    if (s[i] === "{") { i++; return mRow(row("}")); }
    if (s[i] === "\\") { const r = []; cmd(r); return mRow(r); }
    if (i >= s.length) return mRow([]);
    return mRow([ch(norm(s[i++]))]);
  }
  function rawArg() {
    skipSp();
    if (s[i] !== "{") { const c = s[i] || ""; i++; return c; }
    let d = 0, j = i;
    for (; j < s.length; j++) { if (s[j] === "{") d++; else if (s[j] === "}") { d--; if (!d) break; } }
    const out = s.slice(i + 1, j); i = Math.min(s.length, j + 1); return out.replace(/\\([{}%$&#_ ])/g, "$1");
  }
  // Det som står efter ^ eller _
  function script() {
    skipSp();
    const c = s[i];
    if (c === "{") { i++; return mRow(row("}")); }
    if (c === "(") {   // miniräknarsyntax: x^(n+1)
      let d = 0, j = i;
      for (; j < s.length; j++) { if (s[j] === "(") d++; else if (s[j] === ")") { d--; if (!d) break; } }
      if (j < s.length) { const inner = s.slice(i + 1, j); i = j + 1; return mlParse(inner); }
    }
    if (c === "\\") { const r = []; cmd(r); return mRow(r); }
    let j = i;
    if ((c === "-" || c === "+" || c === "−") && i + 1 < s.length) j++;
    if (/[0-9]/.test(s[j] || "")) { while (/[0-9]/.test(s[j] || "") || ((s[j] === "." || s[j] === ",") && /[0-9]/.test(s[j + 1] || ""))) j++; }
    else if (j < s.length) j++;
    const piece = s.slice(i, j); i = j;
    return mRow([...piece].map(x => ch(norm(x))));
  }
  function cmd(out) {
    i++;   // "\"
    const nm = name();
    if (nm === "frac" || nm === "dfrac" || nm === "tfrac" || nm === "cfrac") { const a = arg(), b = arg(); out.push({ t: "frac", a, b }); return; }
    if (nm === "sqrt") {
      skipSp();
      let idx = null;
      if (s[i] === "[") { let j = s.indexOf("]", i); if (j < 0) j = s.length; idx = mlParse(s.slice(i + 1, j)); i = j + 1; }
      const a = arg(); out.push(idx && idx.n.length ? { t: "sqrt", a, i: idx } : { t: "sqrt", a }); return;
    }
    if (ML_TEXT.has(nm)) { const v = rawArg(); if (v) out.push({ t: "text", v }); return; }
    if (ML_FLAT.has(nm)) { out.push(...arg().n); return; }
    if (nm === "overline" || nm === "bar" || nm === "vec" || nm === "hat" || nm === "widehat") { out.push({ t: "ovl", a: arg(), k: nm === "vec" ? "vec" : "bar" }); return; }
    if (ML_SKIP.has(nm)) { skipSp(); if (s[i] === ".") i++; return; }
    if (ML_FNNAMES.has(nm)) { out.push({ t: "text", v: nm, fn: true }); return; }
    if (ML_GREEK[nm]) { out.push(ch(ML_GREEK[nm])); return; }
    if (ML_SYM[nm]) { out.push(ch(ML_SYM[nm])); return; }
    if (ML_SPACE.has(nm)) { out.push(ch(" ", { hard: nm === "quad" || nm === "qquad" ? 2 : 1 })); return; }
    if (nm === "\\") { out.push(ch(" ", { hard: 2 })); return; }
    if (nm === "begin" || nm === "end") { rawArg(); return; }
    if (nm) out.push({ t: "text", v: nm });
  }
  function row(stop) {
    const r = [];
    while (i < s.length) {
      const c = s[i];
      if (stop && c === stop) { i++; return r; }
      if (c === "{") { i++; r.push(...row("}")); continue; }
      if (c === "}") { i++; continue; }
      if (c === "\\") { cmd(r); continue; }
      if (c === "^" || c === "_") { i++; r.push({ t: c === "^" ? "sup" : "sub", a: script() }); continue; }
      if (c === "*" && s[i + 1] === "*") { i += 2; r.push({ t: "sup", a: script() }); continue; }   // x**2 (Python)
      if (/\s/.test(c)) { while (i < s.length && /\s/.test(s[i])) i++; if (r.length && !(r[r.length - 1].t === "c" && r[r.length - 1].v === " ")) r.push(ch(" ")); continue; }
      if (ML_SUPCHARS[c]) {   // x² skrivet med upphöjda tecken
        let v = ""; while (ML_SUPCHARS[s[i]]) v += ML_SUPCHARS[s[i++]];
        r.push({ t: "sup", a: mRow([...v].map(x => ch(x))) }); continue;
      }
      if (c === "√" || c === "∛") {   // √x, √(x+1)
        i++; skipSp();
        let a;
        if (s[i] === "(") {
          let d = 0, j = i;
          for (; j < s.length; j++) { if (s[j] === "(") d++; else if (s[j] === ")") { d--; if (!d) break; } }
          a = mlParse(s.slice(i + 1, j)); i = Math.min(s.length, j + 1);
        } else if (s[i] === "{") { i++; a = mRow(row("}")); }
        else { let j = i; if (/[0-9]/.test(s[j] || "")) { while (/[0-9.,]/.test(s[j] || "")) j++; } else j++; a = mlParse(s.slice(i, j)); i = j; }
        r.push(c === "∛" ? { t: "sqrt", a, i: mRow([ch("3")]) } : { t: "sqrt", a }); continue;
      }
      r.push(ch(norm(c))); i++;
    }
    return r;
  }
  function norm(c) { return ML_CHARMAP[c] || c; }
  const out = row(null);
  while (out.length && out[out.length - 1].t === "c" && out[out.length - 1].v === " " && !out[out.length - 1].hard) out.pop();
  while (out.length && out[0].t === "c" && out[0].v === " " && !out[0].hard) out.shift();
  return mRow(out);
}

// Trädet → LaTeX-lite-text (för att spara, skicka till AI:n och visa i chatten)
const ML_TEXOUT = { "·": "\\cdot ", "×": "\\times ", "÷": "\\div ", "±": "\\pm ", "∓": "\\mp ", "≤": "\\le ", "≥": "\\ge ", "≠": "\\ne ",
  "≈": "\\approx ", "∞": "\\infty ", "π": "\\pi ", "°": "^{\\circ}", "%": "\\%", "{": "\\{", "}": "\\}", "⇒": "\\Rightarrow ", "→": "\\to ",
  "α": "\\alpha ", "β": "\\beta ", "θ": "\\theta ", "Δ": "\\Delta ", "λ": "\\lambda ", "μ": "\\mu ", "σ": "\\sigma ", "φ": "\\varphi ", "ω": "\\omega " };
function mlTex(r) {
  let out = "";
  for (const nd of r.n) {
    if (nd.t === "c") {
      if (nd.v === " ") out += nd.hard ? (nd.hard > 1 ? "\\quad " : "\\, ") : " ";
      else out += ML_TEXOUT[nd.v] || nd.v;
    }
    else if (nd.t === "frac") out += `\\frac{${mlTex(nd.a)}}{${mlTex(nd.b)}}`;
    else if (nd.t === "sup") out += `^{${mlTex(nd.a)}}`;
    else if (nd.t === "sub") out += `_{${mlTex(nd.a)}}`;
    else if (nd.t === "sqrt") out += nd.i ? `\\sqrt[${mlTex(nd.i)}]{${mlTex(nd.a)}}` : `\\sqrt{${mlTex(nd.a)}}`;
    else if (nd.t === "text") out += nd.fn ? `\\${nd.v} ` : `\\text{${nd.v}}`;
    else if (nd.t === "ovl") out += `\\${nd.k === "vec" ? "vec" : "overline"}{${mlTex(nd.a)}}`;
  }
  return out.replace(/ +/g, " ").replace(/ $/, "");
}
// Trädet → vanlig text (t.ex. "x = 1/2" – för loggar och skärmläsare)
function mlPlain(r) {
  let out = "";
  const grp = x => { const t = mlPlain(x); return /^[\p{L}\p{N},.]+$/u.test(t) ? t : `(${t})`; };
  for (const nd of r.n) {
    if (nd.t === "c") out += nd.v === "-" ? "−" : nd.v;
    else if (nd.t === "frac") out += `${grp(nd.a)}/${grp(nd.b)}`;
    else if (nd.t === "sup") { const t = mlPlain(nd.a); out += t === "°" ? "°" : t === "2" ? "²" : t === "3" ? "³" : "^" + grp(nd.a); }
    else if (nd.t === "sub") out += "_" + grp(nd.a);
    else if (nd.t === "sqrt") out += (nd.i ? `${mlPlain(nd.i)}√` : "√") + grp(nd.a);
    else if (nd.t === "text") out += nd.fn ? nd.v + " " : nd.v;
    else if (nd.t === "ovl") out += mlPlain(nd.a);
  }
  return out;
}

// ---------- HTML ----------
const ML_BIN = new Set(["+", "-", "±", "∓", "=", "<", ">", "≤", "≥", "≠", "≈", "·", "×", "÷", "→", "⇒", "⇔", "∈", "≡", "∼", "∪", "∩"]);
const ML_OPEN = new Set(["(", "[", "{", "⟨"]);
const ML_CLOSE = new Set([")", "]", "}", "⟩"]);
const ML_SHOW = { "-": "−", "*": "·", "'": "′" };
const ML_FNSORTED = [...ML_FNNAMES, "sqrt"].sort((x, y) => y.length - x.length);
function mlEsc(s) { return String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]); }
const ML_RADICAL = '<span class="mrs" aria-hidden="true"><svg viewBox="0 0 10 30" preserveAspectRatio="none"><path d="M.8 18.5 3.4 16.6 6.4 28.6 9.6 .8" fill="none" stroke="currentColor" stroke-width="1.5" vector-effect="non-scaling-stroke" stroke-linejoin="round" stroke-linecap="round"/></svg></span>';
// o.cur = { row, i } (markören), o.ids = Map rad → id (för att kunna klicka på tecken i formelskrivaren), o.ph = visa tomma rutor
function mlHtml(r, o = {}) { return `<span class="ml">${mlRowHtml(r, o, true)}</span>`; }
function mlRowHtml(r, o, top = false) {
  const n = r.n;
  let rid = "";
  if (o.ids) { if (!o.ids.has(r)) o.ids.set(r, o.ids.size + 1); rid = o.ids.get(r); }
  const cur = o.cur && o.cur.row === r ? o.cur.i : -1;
  const C = '<span class="mcur"></span>';
  if (!n.length) {
    if (top) return cur === 0 ? C : (o.ph ? `<span class="mph mph-top"${o.ids ? ` data-r="${rid}" data-i="0"` : ""}></span>` : "");
    return `<span class="mph${cur === 0 ? " has-cur" : ""}"${o.ids ? ` data-r="${rid}" data-i="0"` : ""}>${cur === 0 ? C : ""}</span>`;
  }
  let h = "";
  // Funktionsnamn (sin, cos, ln …) skrivs med raka bokstäver
  const up = new Set();
  for (let k = 0; k < n.length; k++) {
    if (n[k].t !== "c" || !/[a-z]/.test(n[k].v) || (k > 0 && n[k - 1].t === "c" && /[a-zA-Z]/.test(n[k - 1].v))) continue;
    let w = "", j = k; while (j < n.length && n[j].t === "c" && /[a-zA-Z]/.test(n[j].v)) w += n[j++].v;
    for (let p = 0; p < w.length;) {
      const f = ML_FNSORTED.find(fn => w.startsWith(fn, p));
      if (f) { for (let q = 0; q < f.length; q++) up.add(k + p + q); p += f.length; } else p++;
    }
    if (w === "eller" || w === "och") for (let q = 0; q < w.length; q++) up.add(k + q);
  }
  const prevSig = k => { for (let j = k - 1; j >= 0; j--) { if (!(n[j].t === "c" && n[j].v === " ")) return n[j]; } return null; };
  for (let k = 0; k < n.length; k++) {
    if (k === cur) h += C;
    const nd = n[k], at = o.ids ? ` data-r="${rid}" data-i="${k}"` : "";
    if (nd.t === "c") {
      const v = nd.v, show = mlEsc(ML_SHOW[v] || v);
      if (v === " ") { h += nd.hard ? `<span class="msp${nd.hard > 1 ? " q" : ""}"${at}></span>` : (o.ids ? `<span class="msp s"${at}></span>` : ""); continue; }
      if (/[0-9]/.test(v)) { h += `<span class="mn"${at}>${show}</span>`; continue; }
      if (v === "," || v === ".") {
        const dec = k > 0 && n[k - 1].t === "c" && /[0-9]/.test(n[k - 1].v) && n[k + 1]?.t === "c" && /[0-9]/.test(n[k + 1].v);
        h += `<span class="${dec ? "mn" : "mpu"}"${at}>${show}</span>`; continue;
      }
      if (/[\p{L}]/u.test(v) && v !== "π") {
        h += up.has(k) ? `<span class="mfnm"${at}>${show}</span>` : `<i class="mi"${at}>${show}</i>`; continue;
      }
      if (ML_BIN.has(v) || v === "*") {
        const p = prevSig(k);
        const unary = (v === "-" || v === "+" || v === "±" || v === "∓") && (!p || (p.t === "c" && (ML_BIN.has(p.v) || ML_OPEN.has(p.v) || p.v === "," || p.v === ";")));
        h += `<span class="mo${unary ? " u" : ""}"${at}>${show}</span>`; continue;
      }
      if (ML_OPEN.has(v) || ML_CLOSE.has(v) || v === "|") { h += `<span class="mp"${at}>${show}</span>`; continue; }
      if (v === ";") { h += `<span class="mpu"${at}>;</span>`; continue; }
      if (v === "/") { h += `<span class="mo sl"${at}>/</span>`; continue; }
      h += `<span class="mx"${at}>${show}</span>`;
      continue;
    }
    if (nd.t === "frac") h += `<span class="mfrac"${at}><span class="mnum">${mlRowHtml(nd.a, o)}</span><span class="mden">${mlRowHtml(nd.b, o)}</span></span>`;
    else if (nd.t === "sup") h += `<span class="msup"${at}>${mlRowHtml(nd.a, o)}</span>`;
    else if (nd.t === "sub") h += `<span class="msub"${at}>${mlRowHtml(nd.a, o)}</span>`;
    else if (nd.t === "sqrt") h += `<span class="msqrt"${at}>${nd.i ? `<span class="midx">${mlRowHtml(nd.i, o)}</span>` : ""}${ML_RADICAL}<span class="mrb">${mlRowHtml(nd.a, o)}</span></span>`;
    else if (nd.t === "text") h += `<span class="${nd.fn ? "mfnm" : "mtext"}"${at}>${mlEsc(nd.v)}</span>`;
    else if (nd.t === "ovl") h += `<span class="movl${nd.k === "vec" ? " vec" : ""}"${at}>${mlRowHtml(nd.a, o)}</span>`;
  }
  if (cur === n.length) h += C;
  return h;
}
// Text med matte inom $...$ → HTML. Fetstil med **…**, radbrytningar blir <br>.
function mlTextHtml(str) {
  const s = String(str ?? "");
  let out = "", i = 0;
  const text = t => mlEsc(t).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/\n/g, "<br>");
  while (i < s.length) {
    let j = s.indexOf("$", i);
    while (j > 0 && s[j - 1] === "\\") j = s.indexOf("$", j + 1);
    if (j < 0) { out += text(s.slice(i).replace(/\\\$/g, "$")); break; }
    out += text(s.slice(i, j).replace(/\\\$/g, "$"));
    const disp = s[j + 1] === "$";
    const start = j + (disp ? 2 : 1);
    let k = s.indexOf(disp ? "$$" : "$", start);
    while (k > 0 && s[k - 1] === "\\") k = s.indexOf(disp ? "$$" : "$", k + 1);
    if (k < 0) { out += text(s.slice(j)); break; }
    const html = mlHtml(mlParse(s.slice(start, k)));
    out += disp ? `<span class="ml-disp">${html}</span>` : html;
    i = k + (disp ? 2 : 1);
  }
  return out;
}

// =====================================================================
//  Uttryck: träd → tecken (tokens) → AST
// =====================================================================
class MErr extends Error {}
const MATH_FN_STU = ["arcsin", "arccos", "arctan", "sqrt", "sin", "cos", "tan", "ln", "lg", "log"];
const MATH_FN_DSL = ["arcsin", "arccos", "arctan", "asin", "acos", "atan", "sqrt", "cbrt", "root", "round", "floor", "ceil", "isint", "sign",
  "sin", "cos", "tan", "abs", "exp", "gcd", "lcm", "mod", "min", "max", "ln", "lg", "log"];
const MATH_WORDSEP = new Set(["eller", "och", "or", "and"]);
const isDig = c => c >= "0" && c <= "9";
const isLet = c => /^[a-zA-Zα-ωΑ-Ωåäö]$/.test(c) && c !== "π";

// o.dsl = mallarnas formler (komma skiljer, % = modulo, fler funktioner), o.list = komma är alltid en avskiljare
function mToks(r, o = {}) {
  const n = r.n, out = [];
  const cv = j => (n[j] && n[j].t === "c" ? n[j].v : null);
  const fns = o.dsl ? MATH_FN_DSL : MATH_FN_STU;
  for (let i = 0; i < n.length; i++) {
    const nd = n[i];
    if (nd.t === "c") {
      const v = nd.v;
      if (v === " ") continue;
      if (isDig(v) || (v === "." && isDig(cv(i + 1) || ""))) {
        let s = "", j = i;
        for (; j < n.length; j++) {
          const c = cv(j);
          if (c && isDig(c)) s += c;
          else if (c === "." && isDig(cv(j + 1) || "") && !s.includes(".")) s += ".";
          else if (c === "," && !o.dsl && !o.list && isDig(cv(j + 1) || "") && s && isDig(s[s.length - 1]) && !s.includes(".")) s += ".";
          else break;
        }
        // Tusental med mellanslag: 12 500
        while (!s.includes(".") && cv(j) === " " && isDig(cv(j + 1) || "") && isDig(cv(j + 2) || "") && isDig(cv(j + 3) || "") && !isDig(cv(j + 4) || "") && cv(j + 4) !== "," && cv(j + 4) !== "." && s.length <= 3) {
          s += cv(j + 1) + cv(j + 2) + cv(j + 3); j += 4;
        }
        out.push({ k: "num", v: parseFloat(s) });
        i = j - 1; continue;
      }
      if (isLet(v)) {
        let w = "", j = i;
        while (j < n.length && cv(j) && isLet(cv(j))) w += cv(j++);
        if (MATH_WORDSEP.has(w)) { out.push({ k: "sep", v: "or" }); i = j - 1; continue; }
        for (let p = 0; p < w.length;) {
          if (w.startsWith("pi", p) && (o.dsl || p + 2 === w.length)) { out.push({ k: "const", v: "pi" }); p += 2; continue; }
          const f = fns.find(fn => w.startsWith(fn, p));
          if (f) { out.push({ k: "fn", v: f }); p += f.length; continue; }
          let id = w[p];
          // a1, r2 … (namn med siffror) om de finns bland de kända namnen
          if (p === w.length - 1 && o.known) {
            let d = "", q = j; while (isDig(cv(q) || "")) d += cv(q++);
            if (d && o.known.has(id + d)) { id += d; j = q; }
          }
          out.push({ k: "id", v: id }); p++;
        }
        i = j - 1; continue;
      }
      const two = v + (cv(i + 1) || "");
      if (two === "<=" || two === ">=" || two === "!=" || two === "==" || two === "=<" || two === "=>") {
        out.push({ k: "rel", v: { "<=": "≤", "=<": "≤", ">=": "≥", "=>": "≥", "!=": "≠", "==": "=" }[two] }); i++; continue;
      }
      if (v === "+") out.push({ k: "op", v: "+" });
      else if (v === "-") out.push({ k: "op", v: "-" });
      else if (v === "±" || v === "∓") out.push({ k: "op", v });
      else if (v === "·" || v === "*" || v === "×") out.push({ k: "op", v: "*" });
      else if (v === "/" || v === "÷") out.push({ k: "op", v: "/" });
      else if (v === "^") out.push({ k: "op", v: "^" });
      else if (v === "=" || v === "<" || v === ">" || v === "≤" || v === "≥" || v === "≠" || v === "≈") out.push({ k: "rel", v });
      else if (v === "!") out.push({ k: "post", v: "!" });
      else if (v === "%") out.push(o.dsl ? { k: "op", v: "%" } : { k: "post", v: "%" });
      else if (v === "°") out.push({ k: "post", v: "°" });
      else if (v === "(" || v === "[" || v === "{") out.push({ k: "lp" });
      else if (v === ")" || v === "]" || v === "}") out.push({ k: "rp" });
      else if (v === "|") out.push({ k: "bar" });
      else if (v === "," || v === ";") out.push({ k: "sep", v });
      else if (v === "π") out.push({ k: "const", v: "pi" });
      else if (v === "∞") out.push({ k: "num", v: Infinity });
      else if (v === "√") out.push({ k: "fn", v: "sqrt" });
      else if (v === "′" || v === "'" || v === "​") { /* hoppa över */ }
      else if (v === "∅") out.push({ k: "none" });
      else throw new MErr(`Jag förstår inte tecknet ”${v}”`);
      continue;
    }
    if (nd.t === "frac") {
      if (!nd.a.n.length || !nd.b.n.length) throw new MErr("Ett bråk har en tom ruta");
      out.push({ k: "atom", ast: { t: "div", a: mAstRow(nd.a, o), b: mAstRow(nd.b, o) } });
    } else if (nd.t === "sqrt") {
      if (!nd.a.n.length) throw new MErr("Roten är tom");
      const rad = mAstRow(nd.a, o);
      out.push({ k: "atom", ast: nd.i && nd.i.n.length ? { t: "fn", f: "root", a: [mAstRow(nd.i, o), rad] } : { t: "fn", f: "sqrt", a: [rad] } });
    } else if (nd.t === "sup") {
      const p = mlPlain(nd.a).trim();
      if (p === "°") { out.push({ k: "post", v: "°" }); continue; }
      if (p === "′" || p === "'") continue;
      if (!nd.a.n.length) throw new MErr("En exponent är tom");
      out.push({ k: "pow", ast: mAstRow(nd.a, o) });
    } else if (nd.t === "sub") {
      const last = out[out.length - 1];
      if (last && last.k === "id") last.v += "_" + mlPlain(nd.a).replace(/[{}\s]/g, "");
    } else if (nd.t === "text") {
      const w = nd.v.trim();
      if (nd.fn) { const f = w === "log" ? "lg" : w; if (fns.includes(f) || MATH_FN_DSL.includes(f)) { out.push({ k: "fn", v: f }); continue; } throw new MErr(`Funktionen ${w} känner jag inte till`); }
      if (MATH_WORDSEP.has(w)) out.push({ k: "sep", v: "or" });
      // annan text (t.ex. en enhet) hoppas över
    } else throw new MErr("Det här kan jag inte räkna med");
  }
  return out;
}

function mParseToks(toks, o = {}) {
  let p = 0, absDepth = 0;
  const peek = () => toks[p], next = () => toks[p++];
  const isOp = (t, v) => t && t.k === "op" && t.v === v;
  const startsAtom = t => t && (t.k === "num" || t.k === "id" || t.k === "const" || t.k === "fn" || t.k === "lp" || t.k === "atom" || (t.k === "bar" && absDepth === 0));
  function list() {
    const items = [rel()]; let sep = null;
    while (peek() && peek().k === "sep") { const s = next().v; sep = sep || s; if (!peek()) break; items.push(rel()); }
    return items.length > 1 ? { t: "list", items, sep } : items[0];
  }
  function rel() {
    let a = sum();
    while (peek() && peek().k === "rel") { const op = next().v; a = { t: "rel", op, a, b: sum() }; }
    return a;
  }
  function sum() {
    let a = term();
    for (;;) {
      const t = peek();
      if (isOp(t, "+")) { next(); a = { t: "add", a, b: term() }; }
      else if (isOp(t, "-")) { next(); a = { t: "sub", a, b: term() }; }
      else if (isOp(t, "±") || isOp(t, "∓")) { next(); a = { t: "pm", a, b: term(), mp: t.v === "∓" }; }
      else return a;
    }
  }
  function term() {
    let a = unary();
    for (;;) {
      const t = peek();
      if (isOp(t, "*")) { next(); a = { t: "mul", a, b: unary() }; }
      else if (isOp(t, "/")) { next(); a = { t: "div", a, b: unary() }; }
      else if (isOp(t, "%")) { next(); a = { t: "fn", f: "mod", a: [a, unary()] }; }
      else if (startsAtom(t)) a = { t: "mul", a, b: post(), imp: true };
      else return a;
    }
  }
  function unary() {
    const t = peek();
    if (isOp(t, "-")) { next(); return { t: "neg", a: unary() }; }
    if (isOp(t, "+")) { next(); return unary(); }
    if (isOp(t, "±") || isOp(t, "∓")) { next(); return { t: "pm", a: null, b: unary(), mp: t.v === "∓" }; }
    return post();
  }
  function post() {
    let a = prim();
    for (;;) {
      const t = peek();
      if (t && t.k === "pow") { next(); a = { t: "pow", a, b: t.ast }; }
      else if (isOp(t, "^")) { next(); a = { t: "pow", a, b: unary() }; }
      else if (t && t.k === "post") { next(); a = { t: t.v === "%" ? "pct" : t.v === "°" ? "deg" : "fact", a }; }
      else return a;
    }
  }
  function fnArg() {
    let a = post();
    while (startsAtom(peek()) && peek().k !== "fn") a = { t: "mul", a, b: post(), imp: true };
    return a;
  }
  function prim() {
    const t = next();
    if (!t) throw new MErr("Svaret tar slut för tidigt");
    switch (t.k) {
      case "num": return { t: "num", v: t.v };
      case "id": return { t: "var", v: t.v };
      case "const": return { t: "const", v: t.v };
      case "atom": return t.ast;
      case "none": return { t: "none" };
      case "lp": {
        if (peek() && peek().k === "rp") throw new MErr("Tomma parenteser");
        const e = list(), c = next();
        if (!c || c.k !== "rp") throw new MErr("En parentes saknas");
        return e.t === "list" ? { t: "tuple", items: e.items } : e;
      }
      case "bar": {
        absDepth++; const e = sum(); absDepth--;
        const c = next(); if (!c || c.k !== "bar") throw new MErr("Ett |-tecken saknas");
        return { t: "fn", f: "abs", a: [e] };
      }
      case "fn": {
        if (peek() && peek().k === "lp") {
          next(); const args = [];
          if (peek() && peek().k !== "rp") { args.push(rel()); while (peek() && peek().k === "sep" && peek().v === ",") { next(); args.push(rel()); } }
          const c = next(); if (!c || c.k !== "rp") throw new MErr("En parentes saknas");
          if (!args.length) throw new MErr(`${t.v}() saknar ett värde`);
          return { t: "fn", f: t.v === "log" ? "lg" : t.v, a: args };
        }
        return { t: "fn", f: t.v === "log" ? "lg" : t.v, a: [fnArg()] };
      }
      case "pow": throw new MErr("En exponent saknar bas");
      case "rp": throw new MErr("En parentes för mycket");
      case "rel": throw new MErr(`Något saknas före ${t.v}`);
      case "sep": throw new MErr("Något saknas före kommat");
      default: throw new MErr("Något saknas");
    }
  }
  if (!toks.length) throw new MErr("Tomt svar");
  const e = list();
  if (p < toks.length) {
    const t = toks[p];
    throw new MErr(t.k === "rp" ? "En parentes för mycket" : t.k === "op" ? `Något saknas efter ${t.v}` : "Jag kan inte läsa hela svaret");
  }
  return e;
}
function mAstRow(r, o = {}) { return mParseToks(mToks(r, o), o); }
// Text eller träd → AST
function mAst(x, o = {}) { return mAstRow(typeof x === "string" ? mlParse(x) : x, o); }
// Mallarnas formler (komma = avskiljare, kända namn med siffror)
const mAstCache = new Map();
function mAstDsl(s, known) {
  const key = s + "|" + (known ? [...known].sort().join(",") : "");
  let a = mAstCache.get(key);
  if (!a) { a = mAst(String(s), { dsl: true, known }); if (mAstCache.size > 4000) mAstCache.clear(); mAstCache.set(key, a); }
  return a;
}

// =====================================================================
//  Räkna
// =====================================================================
const mIsInt = v => Math.abs(v - Math.round(v)) < 1e-9;
function mGcd(a, b) { a = Math.abs(Math.round(a)); b = Math.abs(Math.round(b)); while (b) [a, b] = [b, a % b]; return a; }
function mSnap(v) { if (!isFinite(v)) return v; const r = Math.round(v * 1e12) / 1e12; return Math.abs(r - v) < 1e-12 ? r : v; }
function mClose(a, b, rel = 1e-9) { if (a === b) return true; if (!isFinite(a) || !isFinite(b)) return false; return Math.abs(a - b) <= rel * Math.max(1, Math.abs(a), Math.abs(b)); }
function mRelOk(op, l, r) {
  const eq = mClose(l, r);
  switch (op) {
    case "=": return eq;
    case "≠": return !eq;
    case "<": return l < r && !eq;
    case ">": return l > r && !eq;
    case "≤": return l < r || eq;
    case "≥": return l > r || eq;
    case "≈": return mClose(l, r, 0.01);
  }
  return false;
}
function mFn(f, x, o) {
  const d = o.rad ? 1 : Math.PI / 180;
  const a = x[0];
  switch (f) {
    case "sqrt": return a < 0 ? NaN : Math.sqrt(a);
    case "cbrt": return Math.cbrt(a);
    case "root": { const n = x[0], v = x[1]; if (v < 0) return mIsInt(n) && Math.round(n) % 2 ? -Math.pow(-v, 1 / n) : NaN; return Math.pow(v, 1 / n); }
    case "abs": return Math.abs(a);
    case "exp": return Math.exp(a);
    case "ln": return a <= 0 ? NaN : Math.log(a);
    case "lg": case "log": return x.length > 1 ? Math.log(x[1]) / Math.log(x[0]) : (a <= 0 ? NaN : Math.log10(a));
    case "sin": return mSnap(Math.sin(a * d));
    case "cos": return mSnap(Math.cos(a * d));
    case "tan": { const c = Math.cos(a * d); return Math.abs(c) < 1e-12 ? NaN : mSnap(Math.tan(a * d)); }
    case "asin": case "arcsin": return Math.asin(a) / d;
    case "acos": case "arccos": return Math.acos(a) / d;
    case "atan": case "arctan": return Math.atan(a) / d;
    case "round": { const k = Math.pow(10, Math.round(x[1] || 0)); return Math.round((a + Math.sign(a) * 1e-12) * k) / k; }
    case "floor": return Math.floor(a + 1e-9);
    case "ceil": return Math.ceil(a - 1e-9);
    case "sign": return Math.sign(a);
    case "isint": return mIsInt(a) ? 1 : 0;
    case "min": return Math.min(...x);
    case "max": return Math.max(...x);
    case "gcd": return x.reduce((p, q) => mGcd(p, q));
    case "lcm": return x.reduce((p, q) => { const g = mGcd(p, q); return g ? Math.abs(Math.round(p) * Math.round(q)) / g : 0; });
    case "mod": { const m = x[1]; return ((a % m) + m) % m; }
  }
  throw new MErr(`Okänd funktion ${f}`);
}
function mEval(a, env = {}, o = {}) {
  const E = x => mEval(x, env, o);
  switch (a.t) {
    case "num": return a.v;
    case "var":
      if (Object.prototype.hasOwnProperty.call(env, a.v)) return env[a.v];
      if (a.v === "e") return Math.E;
      throw new MErr(`Okänd bokstav ${a.v}`);
    case "const": return a.v === "pi" ? Math.PI : Math.E;
    case "add": return E(a.a) + E(a.b);
    case "sub": return E(a.a) - E(a.b);
    case "mul": return E(a.a) * E(a.b);
    case "div": return E(a.a) / E(a.b);
    case "pow": {
      const b = E(a.a), x = E(a.b);
      if (b < 0 && !mIsInt(x)) { const r = 1 / x; if (mIsInt(r) && Math.round(r) % 2) return -Math.pow(-b, x); return NaN; }
      return Math.pow(b, x);
    }
    case "neg": return -E(a.a);
    case "pct": return E(a.a) / 100;
    case "deg": { const v = E(a.a); return o.rad ? v * Math.PI / 180 : v; }
    case "fact": { const v = E(a.a); if (v < 0 || !mIsInt(v) || v > 170) return NaN; let r = 1; for (let k = 2; k <= Math.round(v); k++) r *= k; return r; }
    case "fn": return mFn(a.f, a.a.map(E), o);
    case "rel":
      if (a.a.t === "rel") return E(a.a) && mRelOk(a.op, E(a.a.b), E(a.b)) ? 1 : 0;
      return mRelOk(a.op, E(a.a), E(a.b)) ? 1 : 0;
    case "pm": throw new MErr("±");
  }
  throw new MErr("Det här går inte att räkna ut");
}
function mKids(a) {
  switch (a.t) {
    case "add": case "sub": case "mul": case "div": case "pow": case "rel": return [a.a, a.b];
    case "pm": return a.a ? [a.a, a.b] : [a.b];
    case "neg": case "pct": case "deg": case "fact": return [a.a];
    case "fn": return a.a;
    case "list": case "tuple": return a.items;
  }
  return [];
}
function mMap(a, f) {
  switch (a.t) {
    case "add": case "sub": case "mul": case "div": case "pow": case "rel": return { ...a, a: f(a.a), b: f(a.b) };
    case "pm": return { ...a, a: a.a ? f(a.a) : null, b: f(a.b) };
    case "neg": case "pct": case "deg": case "fact": return { ...a, a: f(a.a) };
    case "fn": return { ...a, a: a.a.map(f) };
    case "list": case "tuple": return { ...a, items: a.items.map(f) };
  }
  return a;
}
function mVars(a, set = new Set()) {
  if (a.t === "var") set.add(a.v);
  for (const k of mKids(a)) mVars(k, set);
  return set;
}
function mSize(a) { return 1 + mKids(a).reduce((s, k) => s + mSize(k), 0); }
// Byter ut parametrarna mot sina tal (strukturen behålls)
function mSubst(a, env) {
  if (a.t === "var" && Object.prototype.hasOwnProperty.call(env, a.v)) return { t: "num", v: env[a.v] };
  return mMap(a, x => mSubst(x, env));
}
// ± ger flera uttryck: a ± b → [a + b, a − b]
function mExpandPm(a) {
  if (a.t === "pm") {
    const L = a.a ? mExpandPm(a.a) : [null], R = mExpandPm(a.b), out = [];
    for (const l of L) for (const r of R) {
      const plus = l ? { t: "add", a: l, b: r } : r, minus = l ? { t: "sub", a: l, b: r } : { t: "neg", a: r };
      out.push(...(a.mp ? [minus, plus] : [plus, minus]));
    }
    return out;
  }
  const kids = mKids(a);
  if (!kids.length || !JSON.stringify(a).includes('"pm"')) return [a];
  if (a.t === "list" || a.t === "tuple") return [a];
  // Expandera barnen ett i taget
  let variants = [a];
  const keys = a.t === "fn" ? null : (a.t === "neg" || a.t === "pct" || a.t === "deg" || a.t === "fact") ? ["a"] : ["a", "b"];
  if (!keys) {
    return mExpandPm(a.a[0]).map(x => ({ ...a, a: [x, ...a.a.slice(1)] }));
  }
  for (const k of keys) {
    const next = [];
    for (const v of variants) for (const x of mExpandPm(v[k])) next.push({ ...v, [k]: x });
    variants = next;
  }
  return variants.slice(0, 8);
}

// =====================================================================
//  Skriva ut: AST → LaTeX-lite (med snygga tecken: 1x → x, + −3 → − 3 …)
// =====================================================================
// Tal → text. o.dec = visa decimaltal i stället för bråk
function mFrac(v, maxQ = 1000) {
  if (!isFinite(v)) return null;
  const s = v < 0 ? -1 : 1; let x = Math.abs(v);
  if (mIsInt(x)) return { p: s * Math.round(x), q: 1 };
  let h1 = 1, h0 = 0, k1 = 0, k0 = 1, b = x;
  for (let it = 0; it < 30; it++) {
    const a = Math.floor(b);
    [h1, h0] = [a * h1 + h0, h1]; [k1, k0] = [a * k1 + k0, k1];
    if (k1 > maxQ) break;
    if (Math.abs(x - h1 / k1) < 1e-9 * Math.max(1, x)) return { p: s * h1, q: k1 };
    const f = b - a; if (f < 1e-12) break; b = 1 / f;
  }
  return null;
}
function mDecStr(v, dec) {
  let s = (dec === undefined ? String(Math.round(v * 1e6) / 1e6) : v.toFixed(dec));
  if (s.includes("e")) s = v.toFixed(6).replace(/0+$/, "").replace(/\.$/, "");
  return s.replace(".", ",");
}
function mGroup(intStr) {   // 12500 → 12\,500 (bara fem siffror eller fler)
  const neg = intStr.startsWith("-"), d = neg ? intStr.slice(1) : intStr;
  if (d.length < 5) return intStr;
  return (neg ? "-" : "") + d.replace(/\B(?=(\d{3})+(?!\d))/g, "\\,");
}
function mFmtNum(v, o = {}) {
  if (v === Infinity) return "\\infty";
  if (v === -Infinity) return "-\\infty";
  if (!isFinite(v)) return "?";
  const f = o.fmt;
  if (typeof f === "number") { const s = mDecStr(v, f); const [ip, dp] = s.split(","); return mGroup(ip) + (dp !== undefined ? "," + dp : ""); }
  if (mIsInt(v)) return mGroup(String(Math.round(v)));
  if (f !== "frac") {
    const short = Math.abs(v * 1e4 - Math.round(v * 1e4)) < 1e-6 * Math.max(1, Math.abs(v * 1e4));
    if (short && (!o.frac || f === "dec")) { const s = mDecStr(Math.round(v * 1e4) / 1e4); const [ip, dp] = s.split(","); return mGroup(ip) + (dp ? "," + dp : ""); }
  }
  const fr = mFrac(v);
  if (fr && fr.q > 1 && f !== "dec") return (fr.p < 0 ? "-" : "") + `\\frac{${Math.abs(fr.p)}}{${fr.q}}`;
  return mDecStr(v, 3).replace(/0+$/, "").replace(/,$/, "");
}
const mIsNum = a => a.t === "num";
const mNegLike = a => (a.t === "num" && a.v < 0) || a.t === "neg" || (a.t === "mul" && mNegLike(mFactors(a)[0])) || (a.t === "div" && mNegLike(a.a));
function mFactors(a) { return a.t === "mul" ? [...mFactors(a.a), ...mFactors(a.b)] : [a]; }
function mAbsNeg(a) {   // −X → X (för "a − X" i stället för "a + −X")
  if (a.t === "num") return { t: "num", v: -a.v };
  if (a.t === "neg") return a.a;
  if (a.t === "div") return { ...a, a: mAbsNeg(a.a) };
  if (a.t === "mul") { const f = mFactors(a); f[0] = mAbsNeg(f[0]); return mMul(f); }
  return a;
}
function mMul(f) { return f.reduce((x, y) => ({ t: "mul", a: x, b: y })); }
const ML_RELTEX = { "=": "=", "<": "<", ">": ">", "≤": "\\le", "≥": "\\ge", "≠": "\\ne", "≈": "\\approx" };
function mVarTex(v) {
  const i = v.indexOf("_");
  const base = { "α": "\\alpha", "β": "\\beta", "θ": "\\theta", "λ": "\\lambda", "Δ": "\\Delta", "φ": "\\varphi", "ω": "\\omega", "μ": "\\mu", "σ": "\\sigma" }[v[0]] || v[0];
  return i < 0 ? base + (v.length > 1 && !/^[α-ω]$/.test(v) ? v.slice(1) : "") : `${base}_{${v.slice(i + 1)}}`;
}
function mTex(a, o = {}) {
  const T = x => mTex(x, o);
  const P = x => `(${T(x)})`;
  switch (a.t) {
    case "num": return mFmtNum(a.v, o);
    case "var": return mVarTex(a.v);
    case "const": return a.v === "pi" ? "\\pi" : "e";
    case "none": return "\\text{saknar lösning}";
    case "add": return mNegLike(a.b) ? `${T(a.a)} - ${mTexIn(mAbsNeg(a.b), 2, o)}` : `${T(a.a)} + ${mTexIn(a.b, 2, o)}`;
    case "sub": return mNegLike(a.b) ? `${T(a.a)} + ${mTexIn(mAbsNeg(a.b), 2, o)}` : `${T(a.a)} - ${mTexIn(a.b, 3, o)}`;
    case "pm": return a.a ? `${T(a.a)} ${a.mp ? "\\mp" : "\\pm"} ${mTexIn(a.b, 3, o)}` : `${a.mp ? "\\mp" : "\\pm"}${mTexIn(a.b, 3, o)}`;
    case "neg": return `-${mTexIn(a.a, 3, o)}`;
    case "mul": return mMulTex(a, o);
    case "div": return `\\frac{${T(a.a)}}{${T(a.b)}}`;
    case "pow": {
      const b = a.a;
      const bt = (b.t === "num" && (b.v < 0 || !mIsInt(b.v))) || ["add", "sub", "mul", "div", "neg", "pow", "pm", "fact", "pct"].includes(b.t) ? P(b) : T(b);
      return `${bt}^{${T(a.b)}}`;
    }
    case "pct": return `${mTexIn(a.a, 4, o)}\\%`;
    case "deg": return `${mTexIn(a.a, 4, o)}^{\\circ}`;
    case "fact": return `${mTexIn(a.a, 5, o)}!`;
    case "fn": {
      if (a.f === "sqrt") return `\\sqrt{${T(a.a[0])}}`;
      if (a.f === "root") return `\\sqrt[${T(a.a[0])}]{${T(a.a[1])}}`;
      if (a.f === "cbrt") return `\\sqrt[3]{${T(a.a[0])}}`;
      if (a.f === "abs") return `|${T(a.a[0])}|`;
      const nm = { asin: "arcsin", acos: "arccos", atan: "arctan" }[a.f] || a.f;
      const known = ["sin", "cos", "tan", "arcsin", "arccos", "arctan", "ln", "lg", "log", "exp", "min", "max"].includes(nm);
      return `${known ? "\\" + nm + " " : `\\text{${nm}}`}(${a.a.map(T).join(", ")})`;
    }
    case "rel": return `${T(a.a)} ${ML_RELTEX[a.op] || a.op} ${T(a.b)}`;
    case "list": return a.items.map(T).join(a.sep === "or" ? "\\text{ eller }" : ",\\ ");
    case "tuple": return `(${a.items.map(T).join(",\\ ")})`;
  }
  return "?";
}
// Skriv ut med parenteser om uttrycket binder svagare än platsen kräver (2 = term, 3 = faktor, 4 = bas)
function mPrec(a) {
  switch (a.t) {
    case "list": case "tuple": return 0;
    case "rel": return 1;
    case "add": case "sub": case "pm": return 2;
    case "neg": return 2.5;
    case "mul": return 3;
    case "div": return 6;
    case "num": return a.v < 0 ? 2.5 : 6;
    case "pow": case "fact": case "pct": case "deg": return 5;
  }
  return 6;
}
function mTexIn(a, need, o) { return mPrec(a) < need ? `(${mTex(a, o)})` : mTex(a, o); }
function mMulTex(a, o) {
  let f = mFactors(a);
  // Talen först: x·3 → 3x
  const nums = f.filter(x => x.t === "num" || (x.t === "div" && mIsNum(x.a) && mIsNum(x.b))), rest = f.filter(x => !nums.includes(x));
  if (rest.length && nums.length && !o.keep) f = [...nums, ...rest];
  let out = "", sign = "";
  if (f.length > 1 && f[0].t === "num" && rest.length && !o.keep) {
    if (f[0].v === 1) f = f.slice(1);
    else if (f[0].v === -1) { sign = "-"; f = f.slice(1); }
  }
  f.forEach((x, k) => {
    const prev = f[k - 1];
    let t = x.t === "num" && x.v < 0 && k > 0 ? `(${mTex(x, o)})` : mTexIn(x, k === 0 ? 2.5 : 3, o);
    if (x.t === "neg") t = `(${mTex(x, o)})`;
    if (k === 0) { out += t; return; }
    const startsNum = /^[0-9]/.test(t) || (x.t === "num") || (x.t === "pow" && x.a.t === "num") || x.t === "div" && (prev.t === "num" || prev.t === "div");
    const explicit = startsNum || (prev.t === "fn" && !["sqrt", "abs", "root", "cbrt"].includes(prev.f)) || prev.t === "fact" || prev.t === "pct";
    out += explicit ? ` \\cdot ${t}` : t;
  });
  return sign + out;
}

// Snyggar till utan att räkna ut något: 1x → x, −1x → −x, 0x → 0, x + 0 → x, x^1 → x
function mTidy(a) {
  const b = mMap(a, mTidy);
  const z = x => x.t === "num" && x.v === 0, one = x => x.t === "num" && x.v === 1;
  switch (b.t) {
    case "mul": {
      if (z(b.a) || z(b.b)) return { t: "num", v: 0 };
      if (one(b.a)) return b.b;
      if (one(b.b)) return b.a;
      if (b.a.t === "num" && b.a.v === -1) return { t: "neg", a: b.b };
      return b;
    }
    case "add": if (z(b.b)) return b.a; if (z(b.a)) return b.b; return b;
    case "sub": if (z(b.b)) return b.a; if (z(b.a)) return mTidy({ t: "neg", a: b.b }); return b;
    case "pow": if (one(b.b)) return b.a; return b;
    case "div": if (one(b.b)) return b.a; if (z(b.a)) return { t: "num", v: 0 }; return b;
    case "neg": if (b.a.t === "num") return { t: "num", v: -b.a.v }; if (b.a.t === "neg") return b.a.a; return b;
  }
  return b;
}
// Räknar ut alla delar som bara består av tal (men behåller t.ex. √2 och π som de är)
function mNiceNode(v, o = {}) {
  if (!isFinite(v)) return null;
  if (mIsInt(v)) return { t: "num", v: Math.round(v) };
  const fr = mFrac(v, 1000), short = Math.abs(v * 1e4 - Math.round(v * 1e4)) < 1e-6;
  if (fr && (o.frac || !short)) { const fn = { t: "div", a: { t: "num", v: Math.abs(fr.p) }, b: { t: "num", v: fr.q } }; return fr.p < 0 ? { t: "neg", a: fn } : fn; }
  if (short) return { t: "num", v: Math.round(v * 1e4) / 1e4 };
  return null;
}
function mFold(a, o = {}) {
  let b = mMap(a, x => mFold(x, o));
  // 2·π·3 → 6π: slå ihop talfaktorerna i en produkt
  if (b.t === "mul") {
    const f = mFactors(b), isN = x => !mVars(x).size && !JSON.stringify(x).includes('"const"') && !JSON.stringify(x).includes('"fn"');
    const nums = f.filter(isN), rest = f.filter(x => !isN(x));
    if (nums.length > 1 && rest.length) {
      let v; try { v = nums.reduce((p, x) => p * mEval(x, {}, o), 1); } catch { v = NaN; }
      const c = mNiceNode(v, o);
      if (c) b = mMul([c, ...rest]);
    }
  }
  if (["num", "var", "rel", "list", "tuple", "pm", "none"].includes(b.t)) return b;
  if (mVars(b).size === 0 && b.t !== "const") {
    let v; try { v = mEval(b, {}, o); } catch { return mTidy(b); }
    const nice = mNiceNode(v, o);
    if (nice) return nice;
  }
  return mTidy(b);
}

// =====================================================================
//  Rätta: jämför elevens svar med facit
// =====================================================================
const M_NONE_RX = /ingen\s*(reell\s*)?l[öo]sning|saknar\s*(reell\s*)?l[öo]sning|l[öo]sning\s*saknas|inga\s*l[öo]sningar|∅|\\emptyset|\\varnothing/i;
function mRandPoint(vars, k) {
  const env = {};
  let s = 0;
  for (const v of vars) { s++; env[v] = -2.7 + ((k * 7 + s * 13) % 17) * 0.41 + 0.137 * s; }
  return env;
}
// Är två uttryck lika för alla värden på variablerna? (prövar med flera slumpade punkter)
function mEquiv(a, b, vars, o = {}) {
  const vs = [...new Set([...vars, ...mVars(a), ...mVars(b)])].filter(v => v !== "e" || vars.includes("e"));
  let n = 0;
  for (let k = 0; k < 14 && n < 6; k++) {
    const env = mRandPoint(vs, k);
    let x, y;
    try { x = mEval(a, env, o); y = mEval(b, env, o); } catch { return false; }
    if (!isFinite(x) || !isFinite(y)) continue;
    if (!mClose(x, y, 1e-7)) return false;
    n++;
  }
  return n >= 3;
}
function mIsSum(a) { return a.t === "add" || a.t === "sub" || a.t === "pm"; }
function mHasProdOfSums(a) {
  if (a.t === "fn") return false;
  if (a.t === "mul" && (mIsSum(a.a) || mIsSum(a.b))) return true;
  if (a.t === "pow" && mIsSum(a.a)) return true;
  if (a.t === "neg" && mIsSum(a.a)) return true;
  if (a.t === "div" && mIsSum(a.a) && a.b.t === "num") return true;
  return mKids(a).some(mHasProdOfSums);
}
function mIsFactored(a) {
  let x = a; if (x.t === "neg") x = x.a;
  if (x.t === "pow") return mIsSum(x.a) || x.a.t === "var";
  if (x.t !== "mul") return false;
  const f = mFactors(x);
  return f.filter(y => mVars(y).size).length >= 1 && f.some(y => mIsSum(y) || (y.t === "pow" && mIsSum(y.a))) && f.length >= 2;
}
function mIsLowestFrac(a) {
  const x = a.t === "neg" ? a.a : a;
  if (x.t === "num") return mIsInt(x.v);
  if (x.t === "div" && x.a.t === "num" && x.b.t === "num" && mIsInt(x.a.v) && mIsInt(x.b.v)) return mGcd(x.a.v, x.b.v) === 1 && Math.abs(x.b.v) !== 1;
  return false;
}
// Alla tal i ett svar ("x = 2 eller x = −3", "x = ±√5", "2, −3") → [tal]
function mValuesOf(ast, v, o) {
  const items = ast.t === "list" ? ast.items : ast.t === "tuple" ? ast.items : [ast];
  const vals = [];
  for (let it of items) {
    if (it.t === "rel") {
      if (it.op !== "=") throw new MErr("Skriv svaret med =");
      const isV = s => s.t === "var" && (s.v === v || s.v.startsWith(v + "_"));
      if (isV(it.a)) it = it.b; else if (isV(it.b)) it = it.a;
      else throw new MErr(`Skriv svaret som ${v} = …`);
    }
    for (const e of mExpandPm(it)) {
      if (mVars(e).size) throw new MErr("Svaret ska vara ett tal");
      vals.push(mEval(e, {}, o));
    }
  }
  return vals;
}
function mUniq(vals, tol = 1e-7) { const out = []; for (const x of vals) if (!out.some(y => mClose(x, y, tol))) out.push(x); return out; }
// Elevens text/träd → AST. Ett försök med decimalkomma och ett där komma skiljer svar åt.
function mStudentAst(input, list = false) {
  const r = typeof input === "string" ? mlParse(input) : input;
  return mAstRow(r, list ? { list: true } : {});
}
function mGivenTex(input) { return typeof input === "string" ? mlTex(mlParse(input)) : mlTex(input); }
function mStripUnit(r, unit) {
  // "5 cm", "12 kr", "30°" → bara talet (för talsvar)
  const n = r.n.slice();
  while (n.length && ((n[n.length - 1].t === "c" && (/[a-zA-Zåäö²³ ]/.test(n[n.length - 1].v) || n[n.length - 1].v === "."))
    || n[n.length - 1].t === "text" && !n[n.length - 1].fn)) n.pop();
  if (n.length && n.length < r.n.length && n.some(x => x.t === "c" && /[0-9]/.test(x.v))) return mRow(n);
  return r;
}
// inst = en uppgift från mtInstance. input = elevens träd eller text.
// Svar: { ok, almost, msg, err } – err = svaret gick inte att läsa (räknas inte som fel)
function mCheck(inst, input) {
  if (inst.kind === "mc") return { ok: Number(input) === inst.correct };
  const row = typeof input === "string" ? mlParse(input) : input;
  const plain = mlPlain(row);
  if (!plain.trim()) return { ok: false, err: "Skriv ett svar först" };
  try {
    switch (inst.kind) {
      case "num": return mCheckNum(inst, row);
      case "expr": return mCheckExpr(inst, row);
      case "eq": return mCheckEq(inst, row, plain);
      case "ineq": return mCheckIneq(inst, row);
      case "sys": return mCheckSys(inst, row);
    }
  } catch (e) {
    if (e instanceof MErr) return { ok: false, err: e.message };
    return { ok: false, err: "Jag kan inte läsa svaret – kolla tecknen" };
  }
  return { ok: false, err: "Okänd uppgiftstyp" };
}
function mCheckNum(inst, row) {
  const o = inst.o || {};
  let ast;
  try { ast = mStudentAst(row); }
  catch (e) { ast = mStudentAst(mStripUnit(row)); }
  if (ast.t === "rel") { if (ast.op === "=" || ast.op === "≈") ast = ast.a.t === "var" ? ast.b : ast.b.t === "var" ? ast.a : ast.b; else throw new MErr("Svaret ska vara ett tal"); }
  if (ast.t === "list" || ast.t === "tuple") throw new MErr("Ge bara ett svar");
  if (mVars(ast).size && !(mVars(ast).size === 1 && mVars(ast).has("e"))) {
    const stripped = mStripUnit(row);
    if (stripped !== row) { ast = mStudentAst(stripped); if (ast.t === "rel") ast = ast.b; }
    if (mVars(ast).size && !(mVars(ast).size === 1 && mVars(ast).has("e"))) throw new MErr("Svaret ska vara ett tal");
  }
  const vals = mExpandPm(ast).map(x => mEval(x, {}, o));
  if (vals.length !== 1) throw new MErr("Ge bara ett svar");
  let s = vals[0];
  const c = inst.val;
  const pct = ast.t === "pct";
  const near = (x, tol) => Math.abs(x - c) <= tol;
  if (inst.round !== undefined && inst.round !== null) {
    const tol = 0.5 * Math.pow(10, -inst.round) * 1.0001 + 1e-12;
    if (near(s, tol) || (pct && near(s * 100, tol))) return { ok: true };
  } else if (mClose(s, c, 1e-6) || (pct && mClose(s * 100, c, 1e-6))) return { ok: true };
  if (Math.abs(s - c) <= 0.015 * Math.max(Math.abs(c), 1e-9) && s !== c) return { ok: false, almost: true, msg: inst.round !== undefined && inst.round !== null ? "Nästan – kolla avrundningen" : "Nästan – räkna exakt och avrunda inte för tidigt" };
  if (mClose(s, -c, 1e-6) && c !== 0) return { ok: false, almost: true, msg: "Nästan – kolla tecknet (+/−)" };
  return { ok: false };
}
function mCheckExpr(inst, row) {
  const o = inst.o || {};
  let ast = mStudentAst(row);
  const target = inst.expr || inst.ans;
  if (ast.t === "rel" && target.t !== "rel") {
    if (ast.op === "=" && ast.a.t === "var" && !mVars(target).has(ast.a.v)) ast = ast.b;
    else throw new MErr("Skriv bara uttrycket, utan =");
  }
  if (ast.t === "list" || ast.t === "tuple") throw new MErr("Ge bara ett svar");
  const vars = [...mVars(target)];
  if (!mEquiv(ast, target, vars, o)) {
    // Samma uttryck med fel tecken framför?
    if (mEquiv({ t: "neg", a: ast }, target, vars, o)) return { ok: false, almost: true, msg: "Nästan – kolla tecknen (+/−)" };
    return { ok: false };
  }
  const f = inst.form;
  if (f === "expanded" && mHasProdOfSums(ast)) return { ok: false, almost: true, msg: "Rätt värde, men multiplicera in i parenteserna (utveckla) helt" };
  if (f === "factored" && !mIsFactored(ast)) return { ok: false, almost: true, msg: "Rätt värde, men svaret ska skrivas i faktorform – som en produkt" };
  if (f === "fraction" && !mIsLowestFrac(ast)) return { ok: false, almost: true, msg: "Rätt värde, men skriv svaret som ett bråk i enklaste form" };
  if (f === "simplified" && inst.ans && !mSimplifiedOk(ast, inst.ans)) return { ok: false, almost: true, msg: "Rätt värde, men det går att förenkla mer" };
  return { ok: true };
}
// Termerna i en summa (tecknen spelar ingen roll här)
function mTerms(a) {
  if (a.t === "add" || a.t === "sub") return [...mTerms(a.a), ...mTerms(a.b)];
  if (a.t === "neg") return mTerms(a.a);
  return [a];
}
// "Signaturen" för en term: variablerna och deras exponenter (koefficienten räknas inte). 3x²y och −x²y har samma.
function mTermSig(term) {
  const f = term.t === "neg" ? mFactors(term.a) : mFactors(term);
  const parts = [];
  let nums = 0;
  for (let x of f) {
    if (x.t === "neg") x = x.a;
    if (x.t === "num" || (x.t === "div" && x.a.t === "num" && x.b.t === "num")) { nums++; continue; }
    if (x.t === "var") parts.push(x.v + "^1");
    else if (x.t === "pow" && x.a.t === "var" && x.b.t === "num") parts.push(x.a.v + "^" + x.b.v);
    else if (x.t === "div" && mVars(x.a).size && x.b.t === "num") { nums++; parts.push(...mTermSig(x.a).sig.split("*").filter(Boolean)); }
    else parts.push(mTex(x));
  }
  // x·x → x^2
  const pow = {};
  for (const pt of parts) { const m = /^(.*)\^(-?[\d.]+)$/.exec(pt); if (m && m[1].length <= 4) pow[m[1]] = (pow[m[1]] || 0) + Number(m[2]); else pow[pt] = (pow[pt] || 0) + 1; }
  const sig = Object.keys(pow).sort().map(k => k + "^" + pow[k]).join("*");
  return { sig, nums, rep: parts.length !== Object.keys(pow).length };
}
function mSimplifiedOk(stu, ans) {
  const ts = mTerms(stu), ta = mTerms(ans);
  const sigs = ts.map(mTermSig);
  if (new Set(sigs.map(x => x.sig)).size < sigs.length) return false;      // lika termer kvar (3x + 2x)
  if (sigs.some(x => x.nums > 1 || x.rep)) return false;                   // 2·3x eller x·x
  if (ts.length > ta.length) return false;
  if (mHasProdOfSums(stu) && !mHasProdOfSums(ans)) return false;
  if (mSize(stu) > mSize(ans) + 4) return false;
  return true;
}
function mCheckEq(inst, row, plain) {
  const o = inst.o || {}, v = inst.v || "x";
  if (M_NONE_RX.test(plain) || M_NONE_RX.test(mlTex(row))) return inst.none ? { ok: true } : { ok: false };
  if (inst.none) return { ok: false };
  let vals, r1;
  try { vals = mValuesOf(mStudentAst(row), v, o); r1 = mEqVerdict(inst, vals, o, v); }
  catch (e) { if (!/\d,\d/.test(plain)) throw e; }
  // "2,5" kan betyda 2,5 eller 2 och 5 – pröva båda
  if ((!r1 || !r1.ok) && /\d,\d/.test(plain)) {
    try { const r2 = mEqVerdict(inst, mValuesOf(mStudentAst(row, true), v, o), o, v); if (r2.ok || !r1) return r2; } catch (e) { if (!r1) throw e; }
  }
  return r1;
}
function mEqVerdict(inst, vals, o, v) {
  const want = mUniq(inst.vals);
  const got = mUniq(vals);
  const tol = inst.round !== undefined && inst.round !== null ? 0.5 * Math.pow(10, -inst.round) * 1.0001 + 1e-12 : null;
  const matchWant = x => want.some(w => tol !== null ? Math.abs(x - w) <= tol : mClose(x, w, 1e-6));
  const satisfies = x => {
    if (!inst.expr || tol !== null) return false;
    try { const env = { [v]: x }; const e = inst.expr; if (e.t !== "rel") return false; return mClose(mEval(e.a, env, o), mEval(e.b, env, o), 1e-6); } catch { return false; }
  };
  const right = got.filter(x => matchWant(x) || satisfies(x));
  if (right.length < got.length) {
    if (got.length === 1 && want.length === 1 && mClose(got[0], -want[0], 1e-6) && want[0] !== 0) return { ok: false, almost: true, msg: "Nästan – kolla tecknet (+/−)" };
    return { ok: false };
  }
  if (right.length < want.length) return { ok: false, almost: true, msg: want.length === 2 ? "Rätt, men det finns en lösning till" : `Rätt, men det finns ${want.length} lösningar` };
  return { ok: true };
}
function mIneqNorm(ast, v) {
  // → { lo, loS, hi, hiS } (gränser, S = strikt)
  const flip = { "<": ">", ">": "<", "≤": "≥", "≥": "≤" };
  const one = (a, op, b) => {
    const isV = s => s.t === "var" && s.v === v;
    if (isV(b)) { [a, b] = [b, a]; op = flip[op]; }
    if (!isV(a)) throw new MErr(`Skriv svaret som en olikhet med ${v}`);
    if (mVars(b).size) throw new MErr("Gränsen ska vara ett tal");
    const x = mEval(b, {});
    if (op === ">" || op === "≥") return { lo: x, loS: op === ">" };
    if (op === "<" || op === "≤") return { hi: x, hiS: op === "<" };
    throw new MErr("Svaret ska vara en olikhet (<, >, ≤ eller ≥)");
  };
  if (ast.t !== "rel") throw new MErr("Svaret ska vara en olikhet (<, >, ≤ eller ≥)");
  if (ast.a.t === "rel") {   // −2 < x ≤ 3
    const inner = ast.a;
    const p = one(inner.a, inner.op, inner.b), q = one(inner.b, ast.op, ast.b);
    return { ...p, ...q };
  }
  return one(ast.a, ast.op, ast.b);
}
function mCheckIneq(inst, row) {
  const v = inst.v || "x";
  const got = mIneqNorm(mStudentAst(row), v), want = mIneqNorm(inst.ans, v);
  const same = (x, y) => (x === undefined && y === undefined) || (x !== undefined && y !== undefined && mClose(x, y, 1e-6));
  if (same(got.lo, want.lo) && same(got.hi, want.hi)) {
    if ((want.lo !== undefined && got.loS !== want.loS) || (want.hi !== undefined && got.hiS !== want.hiS)) return { ok: false, almost: true, msg: "Nästan – kolla om det ska vara < eller ≤" };
    return { ok: true };
  }
  return { ok: false };
}
function mSysValues(ast, vars) {
  const items = ast.t === "list" || ast.t === "tuple" ? ast.items : [ast];
  const out = {};
  if (items.every(x => x.t === "rel")) {
    for (const it of items) {
      if (it.op !== "=") throw new MErr("Skriv svaret med =");
      let name, val;
      if (it.a.t === "var") { name = it.a.v; val = it.b; } else if (it.b.t === "var") { name = it.b.v; val = it.a; } else throw new MErr("Skriv svaret som x = …, y = …");
      if (mVars(val).size) throw new MErr("Svaren ska vara tal");
      out[name] = mEval(val, {});
    }
    return out;
  }
  if (items.length === vars.length && items.every(x => x.t !== "rel" && !mVars(x).size)) {
    vars.forEach((v, k) => { out[v] = mEval(items[k], {}); });
    return out;
  }
  throw new MErr("Skriv svaret som x = …, y = …");
}
function mCheckSys(inst, row) {
  const want = inst.sys, vars = Object.keys(want);
  let got;
  const score = g => vars.filter(v => g && g[v] !== undefined && mClose(g[v], want[v], 1e-6)).length;
  try { got = mSysValues(mStudentAst(row), vars); if (Object.keys(got).length < vars.length) throw new MErr("Ett värde saknas"); }
  catch (e) { got = mSysValues(mStudentAst(row, true), vars); }
  if (score(got) < vars.length) { try { const g2 = mSysValues(mStudentAst(row, true), vars); if (score(g2) > score(got)) got = g2; } catch { /* behåll */ } }
  const missing = vars.filter(v => got[v] === undefined);
  if (missing.length) throw new MErr(`Värdet för ${missing.join(" och ")} saknas`);
  const okN = vars.filter(v => mClose(got[v], want[v], 1e-6)).length;
  if (okN === vars.length) return { ok: true };
  if (okN > 0) return { ok: false, almost: true, msg: "Ett av värdena stämmer – kolla det andra" };
  return { ok: false };
}

// =====================================================================
//  Uppgiftsmallar
// =====================================================================
// En mall (från AI:n eller inbyggd):
// { id, skill, kind: num|expr|eq|ineq|sys|mc, params: {a: "int(2,9)"}, let: {r: "(c-b)/a"}, require: ["isint(r)"],
//   q: "Lös $[[a*x + b = c]]$", expr, answer, var, form, round, unit, options, correct, hints: [], steps: [], example: {params, answer} }
// I texter: [[uttryck]] = uttrycket med talen insatta (snyggt, inte uträknat), [[=uttryck]] = det uträknade värdet ([[=r|2]] två decimaler, [[=r|frac]] bråk)
const MT_KINDS = new Set(["num", "expr", "eq", "ineq", "sys", "mc"]);
const MT_NAME = /^[a-df-wA-Z][0-9]{0,2}$/;
const mtCache = new WeakMap();
function mtSplitArgs(s) {
  const out = []; let d = 0, cur = "";
  for (const c of s) {
    if (c === "(" || c === "[") d++;
    if (c === ")" || c === "]") d--;
    if (c === "," && d === 0) { out.push(cur.trim()); cur = ""; } else cur += c;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}
function mtKnown(t) {
  const set = new Set([...Object.keys(t.params || {}), ...Object.keys(t.let || {})]);
  return set;
}
function mtPrep(t) {
  let c = mtCache.get(t);
  if (c) return c;
  const known = mtKnown(t);
  for (const nm of known) if (!MT_NAME.test(nm)) throw new MErr(`Ogiltigt namn ${nm}`);
  const gens = Object.entries(t.params || {}).map(([name, spec]) => {
    const s = String(spec).trim();
    const m = /^(int|pick|dec|sign|range)\s*\((.*)\)$/i.exec(s);
    if (!m) return { name, kind: "expr", ast: mAstDsl(s, known) };
    const args = mtSplitArgs(m[2]);
    const kind = m[1].toLowerCase();
    const ex = [], vals = [];
    for (const a of args) {
      if (a.startsWith("!")) ex.push(mAstDsl(a.slice(1).replace(/^=/, ""), known));
      else vals.push(mAstDsl(a, known));
    }
    if (kind === "int" || kind === "range") { if (vals.length < 2) throw new MErr(`int() behöver två gränser (${name})`); }
    if (kind === "dec" && vals.length < 2) throw new MErr(`dec() behöver gränser (${name})`);
    if (kind === "pick" && !vals.length) throw new MErr(`pick() är tom (${name})`);
    return { name, kind: kind === "range" ? "int" : kind, vals, ex };
  });
  const lets = Object.entries(t.let || {}).map(([name, e]) => ({ name, ast: mAstDsl(String(e), known) }));
  const reqs = (Array.isArray(t.require) ? t.require : t.require ? [t.require] : []).map(r => String(r))
    .flatMap(r => r.split(/&&|\band\b/)).map(r => r.trim()).filter(Boolean)
    .map(r => r.split(/\|\||\bor\b/).map(x => mAstDsl(x.trim(), known)));
  c = { known, gens, lets, reqs };
  mtCache.set(t, c);
  return c;
}
function mtRand(rnd, lo, hi) { return lo + Math.floor(rnd() * (hi - lo + 1)); }
function mtGen(g, env, rnd) {
  const E = a => mEval(a, env);
  let v;
  if (g.kind === "expr") return E(g.ast);
  if (g.kind === "sign") return rnd() < 0.5 ? -1 : 1;
  if (g.kind === "pick") v = E(g.vals[Math.floor(rnd() * g.vals.length)]);
  else if (g.kind === "int") {
    const lo = Math.ceil(E(g.vals[0]) - 1e-9), hi = Math.floor(E(g.vals[1]) + 1e-9);
    if (hi < lo) throw new MErr("tomt intervall");
    v = mtRand(rnd, lo, hi);
  } else if (g.kind === "dec") {
    const lo = E(g.vals[0]), hi = E(g.vals[1]), st = g.vals[2] ? E(g.vals[2]) : 0.1;
    const steps = Math.floor((hi - lo) / st + 1e-9);
    if (steps < 0 || st <= 0) throw new MErr("tomt intervall");
    const dp = Math.max(0, (String(st).split(".")[1] || "").length, (String(lo).split(".")[1] || "").length);
    v = Number((lo + mtRand(rnd, 0, steps) * st).toFixed(Math.min(dp, 6)));
  }
  for (const e of g.ex) if (mClose(v, E(e))) throw new MErr("utesluten");
  return v;
}
function mtEnv(t, params) {
  const c = mtPrep(t), env = { ...params };
  for (const l of c.lets) {
    const v = mEval(l.ast, env);
    if (!isFinite(v)) throw new MErr(`${l.name} blir inte ett tal`);
    env[l.name] = mSnap(v);
  }
  return env;
}
function mtReqOk(t, env) {
  const c = mtPrep(t);
  return c.reqs.every(any => any.some(a => { try { return !!mEval(a, env); } catch { return false; } }));
}
// Slumpar fram tal som uppfyller villkoren och ger en giltig uppgift (facit kontrolleras). avoid = nycklar som inte ska upprepas.
function mtDraw(t, rnd = Math.random, avoid = null, tries = 300) {
  for (let k = 0; k < 8; k++) {
    const p = mtRawDraw(t, rnd, avoid, Math.ceil(tries / 4));
    if (!p) continue;
    try { mtSelfCheck(t, mtInstance(t, p)); return p; } catch { /* nästa */ }
  }
  return null;
}
function mtRawDraw(t, rnd = Math.random, avoid = null, tries = 300) {
  const c = mtPrep(t);
  let fallback = null;
  for (let k = 0; k < tries; k++) {
    const p = {};
    try {
      for (const g of c.gens) p[g.name] = mtGen(g, p, rnd);
      const env = mtEnv(t, p);
      if (!mtReqOk(t, env)) continue;
      if (avoid && avoid.has(mtKey(p))) { fallback = fallback || p; continue; }
      return p;
    } catch { /* försök igen */ }
  }
  return fallback;
}
function mtKey(p) { return Object.keys(p).sort().map(k => k + "=" + p[k]).join(","); }
function mtPrefFrac(t) { return t.show === "frac" || t.form === "fraction"; }
// Sätter in talen i en text: [[uttryck]] och [[=uttryck|format]]
function mtFill(str, env, o = {}, known) {
  const s = String(str ?? "");
  let out = "", i = 0, inMath = false;
  while (i < s.length) {
    const j = s.indexOf("[[", i);
    const seg = j < 0 ? s.slice(i) : s.slice(i, j);
    for (let q = 0; q < seg.length; q++) if (seg[q] === "$" && seg[q - 1] !== "\\") inMath = !inMath;
    out += seg;
    if (j < 0) break;
    const k = s.indexOf("]]", j + 2);
    if (k < 0) throw new MErr("[[ utan ]]");
    let inner = s.slice(j + 2, k).trim(), tex;
    if (inner.startsWith("=")) {
      let fmt;
      const fm = /\|\s*(\d+|frac|dec)\s*$/.exec(inner);
      if (fm) { fmt = fm[1]; inner = inner.slice(0, fm.index); }
      const a = mSubst(mAstDsl(inner.slice(1), known), env);
      if (mVars(a).size && !(mVars(a).size === 1 && mVars(a).has("e") && !known.has("e"))) {
        tex = mTex(mFold(mTidy(a), o), o);      // med x kvar: räkna ut och förenkla så långt det går
      } else {
        const v = mEval(a, env, o);
        if (!isFinite(v)) throw new MErr(`${inner} blir inte ett tal`);
        tex = mFmtNum(mSnap(v), { frac: o.frac, fmt: fmt && /^\d+$/.test(fmt) ? Number(fmt) : fmt });
      }
    } else {
      tex = mTex(mTidy(mSubst(mAstDsl(inner, known), env)), o);
    }
    out += inMath ? tex : `$${tex}$`;
    i = k + 2;
  }
  return out;
}
function mtHash(p) { let h = 2166136261; for (const ch of mtKey(p)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
function mtSeeded(seed) { let s = seed || 1; return () => { s = Math.imul(s ^ (s >>> 15), 2246822519) ^ Math.imul(s ^ (s >>> 13), 3266489917); s >>>= 0; return (s % 100000) / 100000; }; }
// En färdig uppgift: frågan, ledtrådar, lösning och facit (uträknat här, i koden)
function mtInstance(t, params) {
  const c = mtPrep(t), known = c.known;
  const env = mtEnv(t, params);
  const o = { frac: mtPrefFrac(t), rad: !!t.rad };
  const inst = { tid: t.id, skill: t.skill, kind: t.kind, params, env, o, v: t.var || "x", form: t.form || null,
    round: Number.isInteger(t.round) ? t.round : (t.round !== undefined && t.round !== null && t.round !== "" && isFinite(Number(t.round)) ? Math.round(Number(t.round)) : undefined), unit: t.unit || "" };
  inst.q = mtFill(t.q, env, o, known);
  inst.hints = (Array.isArray(t.hints) ? t.hints : []).slice(0, 4).map(h => mtFill(h, env, o, known));
  inst.steps = (Array.isArray(t.steps) ? t.steps : []).slice(0, 10).map(h => mtFill(h, env, o, known));
  const sub = s => mTidy(mSubst(mAstDsl(String(s), known), env));
  if (t.expr) inst.expr = sub(t.expr);
  const ansStr = String(t.answer ?? "").trim();
  const isNone = /^(none|ingen|saknar|∅)/i.test(ansStr);
  if (t.kind === "mc") {
    const opts = (Array.isArray(t.options) ? t.options : []).slice(0, 6).map(x => String(x));
    if (opts.length < 2) throw new MErr("Flervalet har för få alternativ");
    let correct = Number.isInteger(t.correct) ? t.correct : -1;
    const shown = opts.map(op => {
      // Formel (räknas ut) eller text (med [[ ]])
      if (!/[$\[]/.test(op) && /^[\w\s+\-*/^().,√π]+$/.test(op) && /[0-9a-z]/.test(op)) {
        try { const a = sub(op); if (!mVars(a).size) { const v = mEval(a, {}, o); return { tex: mTex(mFold(a, o), o), v }; } } catch { /* text */ }
      }
      return { text: mtFill(op, env, o, known) };
    });
    if (ansStr) {
      const want = mEval(sub(ansStr), {}, o);
      const hits = shown.map((s, k) => (s.v !== undefined && mClose(s.v, want, 1e-9) ? k : -1)).filter(k => k >= 0);
      if (hits.length !== 1) throw new MErr("Flervalet måste ha exakt ett rätt alternativ");
      correct = hits[0];
    }
    if (correct < 0 || correct >= shown.length) throw new MErr("Flervalet saknar rätt svar");
    const vs = shown.filter(s => s.v !== undefined).map(s => s.v);
    if (mUniq(vs, 1e-9).length !== vs.length) throw new MErr("Två alternativ är lika");
    const texts = shown.map(s => (s.text !== undefined ? s.text : `$${s.tex}$`));
    if (new Set(texts).size !== texts.length) throw new MErr("Två alternativ är lika");
    // Blanda alternativen (samma ordning varje gång för samma tal)
    const rnd = mtSeeded(mtHash(params) + 7), order = texts.map((_, k) => k);
    for (let k = order.length - 1; k > 0; k--) { const j = Math.floor(rnd() * (k + 1)); [order[k], order[j]] = [order[j], order[k]]; }
    inst.options = order.map(k => texts[k]);
    inst.correct = order.indexOf(correct);
    inst.ansTex = null; inst.ansText = texts[correct];
    return inst;
  }
  if (!ansStr) throw new MErr("Facit saknas");
  if (t.kind === "eq" && isNone) { inst.none = true; inst.vals = []; inst.ansTex = "\\text{Ekvationen saknar lösning}"; return inst; }
  const ans = mFold(sub(ansStr), o);
  inst.ans = ans;
  if (t.kind === "num") {
    const a = ans.t === "rel" ? ans.b : ans;
    const raw = sub(ansStr);
    const v = mEval(raw.t === "rel" ? raw.b : raw, {}, o);
    if (!isFinite(v)) throw new MErr("Facit blir inte ett tal");
    inst.val = mSnap(v);
    let tex;
    if (inst.round !== undefined) {
      const r = mFn("round", [v, inst.round], o);
      tex = mClose(r, v, 1e-12) ? mFmtNum(v, o) : "\\approx " + mFmtNum(r, { fmt: inst.round });
    } else {
      tex = mVars(a).size === 0 && (a.t === "num" || a.t === "div" || a.t === "neg") ? mTex(a, o) : (mFrac(v, 1000) ? mFmtNum(v, o) : `${mTex(a, o)} \\approx ${mFmtNum(v, { fmt: 3 })}`);
    }
    inst.ansTex = tex + (inst.unit ? `\\text{ ${inst.unit}}` : "");
    return inst;
  }
  if (t.kind === "expr") { inst.ansTex = mTex(ans, o); return inst; }
  if (t.kind === "eq") {
    inst.vals = mValuesOf(ans, inst.v, o);
    if (!inst.vals.length || inst.vals.some(x => !isFinite(x))) throw new MErr("Lösningarna blir inte tal");
    const items = ans.t === "list" ? ans.items : [ans];
    const uniq = mUniq(inst.vals);
    if (items.length > 1 && items.every(x => x.t === "rel" && x.a.t === "var") && uniq.length === items.length) {
      inst.ansTex = items.map((x, k) => `${mVarTex(inst.v)}_{${k + 1}} = ${mTex(x.b, o)}`).join(",\\ ");
    } else if (items.length > 1 && uniq.length === 1) inst.ansTex = mTex(items[0], o);
    else inst.ansTex = mTex(ans, o);
    if (!/[=]/.test(inst.ansTex)) inst.ansTex = `${mVarTex(inst.v)} = ${inst.ansTex}`;
    return inst;
  }
  if (t.kind === "ineq") { mIneqNorm(ans, inst.v); inst.ansTex = mTex(ans, o); return inst; }
  if (t.kind === "sys") {
    const items = ans.t === "list" || ans.t === "tuple" ? ans.items : [ans];
    inst.sys = {};
    for (const it of items) {
      if (it.t !== "rel" || it.a.t !== "var") throw new MErr("Systemets facit ska skrivas x = …; y = …");
      inst.sys[it.a.v] = mEval(it.b, {}, o);
    }
    if (Object.keys(inst.sys).length < 2) throw new MErr("Systemet behöver minst två värden");
    inst.ansTex = items.map(x => mTex(x, o)).join(",\\ ");
    return inst;
  }
  throw new MErr("Okänd typ");
}
// Kontrollerar en uppgift som just skapats: stämmer facit med uppgiften?
function mtSelfCheck(t, inst) {
  const o = inst.o;
  if (t.kind === "eq" && inst.expr && !inst.none) {
    const e = inst.expr;
    if (e.t !== "rel" || e.op !== "=") throw new MErr("expr ska vara en ekvation med =");
    for (const x of inst.vals) {
      const env = { [inst.v]: x };
      const l = mEval(e.a, env, o), r = mEval(e.b, env, o);
      if (!mClose(l, r, 1e-6)) throw new MErr(`${inst.v} = ${mFmtNum(x)} är ingen lösning till ekvationen`);
    }
  }
  if (t.kind === "expr" && inst.expr) {
    if (!mEquiv(inst.ans, inst.expr, [...mVars(inst.expr)], o)) throw new MErr("Facit är inte lika med uttrycket");
    if (inst.form === "expanded" && mHasProdOfSums(inst.ans)) throw new MErr("Facit är inte utvecklat");
    if (inst.form === "factored" && !mIsFactored(inst.ans)) throw new MErr("Facit är inte i faktorform");
    if (inst.form === "fraction" && !mIsLowestFrac(inst.ans)) throw new MErr("Facit är inte ett förkortat bråk");
  }
  if (t.kind === "sys" && inst.expr) {
    const eqs = inst.expr.t === "list" ? inst.expr.items : [inst.expr];
    for (const e of eqs) {
      if (e.t !== "rel") continue;
      if (!mClose(mEval(e.a, inst.sys, o), mEval(e.b, inst.sys, o), 1e-6)) throw new MErr("Systemets facit stämmer inte");
    }
  }
  if (t.kind === "ineq" && inst.expr && inst.expr.t === "rel") {
    const w = mIneqNorm(inst.ans, inst.v), b = w.lo !== undefined ? w.lo : w.hi, step = (Math.abs(b) + 1) / 7;
    for (let k = -20; k <= 20; k++) {
      const x = b + k * step + 0.0137 * step;
      let a; try { a = mEval(inst.expr, { [inst.v]: x }, o); } catch { continue; }
      const want = (w.lo === undefined || (w.loS ? x > w.lo : x >= w.lo)) && (w.hi === undefined || (w.hiS ? x < w.hi : x <= w.hi)) ? 1 : 0;
      if (a !== want) throw new MErr("Olikhetens facit stämmer inte med olikheten");
    }
  }
  if (t.kind === "num" && !isFinite(inst.val)) throw new MErr("Facit blir inte ett tal");
  if (/NaN|Infinity|undefined/.test(inst.q + inst.hints.join("") + inst.steps.join(""))) throw new MErr("Texten innehåller ogiltiga tal");
}
function mtCoerce(p) { const out = {}; for (const [k, v] of Object.entries(p || {})) { const n = Number(String(v).replace(",", ".")); if (isFinite(n)) out[k] = n; } return out; }
// Snyggar till en mall från AI:n (vanliga varianter av namn och fält)
const MT_KIND_ALIAS = { equation: "eq", ekvation: "eq", solve: "eq", expression: "expr", uttryck: "expr", simplify: "expr", number: "num", numeric: "num", tal: "num",
  inequality: "ineq", olikhet: "ineq", system: "sys", ekvationssystem: "sys", multiple: "mc", choice: "mc", flerval: "mc", multiplechoice: "mc" };
function mtNormalize(raw) {
  const t = { ...raw };
  const k = String(t.kind || "").toLowerCase().replace(/[^a-zåäö]/g, "");
  t.kind = MT_KINDS.has(k) ? k : MT_KIND_ALIAS[k] || t.kind;
  for (const f of ["hints", "steps", "options"]) if (typeof t[f] === "string") t[f] = [t[f]];
  if (t.require && !Array.isArray(t.require)) t.require = [String(t.require)];
  if (t.params && typeof t.params === "object") t.params = Object.fromEntries(Object.entries(t.params).map(([k2, v2]) => [k2, typeof v2 === "number" ? String(v2) : v2]));
  if (t.answer !== undefined && t.answer !== null && typeof t.answer !== "string") t.answer = String(t.answer);
  if (t.expr !== undefined && t.expr !== null && typeof t.expr !== "string") t.expr = String(t.expr);
  if (Array.isArray(t.answer)) t.answer = t.answer.join(" ; ");
  return t;
}
// Granskar en mall innan den används. Svar: { ok, why }
function mtVerify(t, rnd = Math.random) {
  try {
    if (!t || typeof t !== "object") throw new MErr("ingen mall");
    if (!MT_KINDS.has(t.kind)) throw new MErr(`okänd typ ${t.kind}`);
    if (!t.q || typeof t.q !== "string") throw new MErr("frågetext saknas");
    if (t.kind !== "mc" && !t.answer) throw new MErr("facit saknas");
    const c = mtPrep(t);
    const v = t.var || "x";
    if (["expr", "eq", "ineq"].includes(t.kind) && c.known.has(v)) throw new MErr(`${v} används både som variabel och parameter`);
    // Hur ofta blir det fel? Ofta fel = mallen är inte att lita på.
    let bad = 0, tot = 0, firstErr = "";
    for (let k = 0; k < 30; k++) {
      const p = mtRawDraw(t, rnd, null, 100);
      if (!p) continue;
      tot++;
      try { mtSelfCheck(t, mtInstance(t, p)); } catch (e) { bad++; firstErr = firstErr || e.message; }
    }
    if (tot && bad / tot > 0.4) throw new MErr(firstErr || "facit stämmer inte");
    const draws = [], keys = new Set();
    let misses = 0;
    for (let k = 0; k < 40 && draws.length < 24; k++) {
      const p = mtDraw(t, rnd, keys, 200);
      if (!p) { misses++; if (misses > 3) break; continue; }
      const key = mtKey(p);
      if (!keys.has(key)) { keys.add(key); draws.push(p); }
      else if (++misses > 12) break;
    }
    const nParams = Object.keys(t.params || {}).length;
    if (!draws.length) throw new MErr("inga tal uppfyller villkoren");
    if (nParams && draws.length < 2) throw new MErr("för få olika tal uppfyller villkoren");
    const qs = new Set();
    for (const p of draws) {
      const inst = mtInstance(t, p);
      mtSelfCheck(t, inst);
      qs.add(inst.q);
    }
    if (nParams && qs.size < Math.min(3, draws.length)) throw new MErr("för lite variation i frågan");
    // Parametrar som står kvar som bokstäver i frågan (AI:n glömde [[ ]]): "Lös $[[a]]x + b = [[c]]$"
    {
      const inst = mtInstance(t, draws[0]);
      const inBr = [...String(t.q).matchAll(/\[\[([^\]]*)\]\]/g)].map(m => m[1]).join(" ");
      const names = [...c.known].filter(n => n.length === 1 && n !== v && !new RegExp(`(^|[^A-Za-z])${n}(?![A-Za-z])`).test(inBr));
      for (const m of String(inst.q).matchAll(/\$([^$]+)\$/g)) {
        const plain = mlPlain(mlParse(m[1]));
        for (const w of plain.matchAll(/(^|[^\p{L}])(\p{L})(?![\p{L}])/gu)) if (names.includes(w[2])) throw new MErr(`${w[2]} står kvar i frågan – använd [[${w[2]}]]`);
      }
    }
    const ex = t.example;
    if (ex && ex.params && ex.answer !== undefined && ex.answer !== null && String(ex.answer).trim() !== "") {
      const p = mtCoerce(ex.params);
      for (const g of Object.keys(t.params || {})) if (p[g] === undefined) throw new MErr(`exemplet saknar ${g}`);
      const inst = mtInstance(t, p);
      mtSelfCheck(t, inst);
      if (t.kind === "mc") {
        const want = String(ex.answer).trim();
        if (/^\d+$/.test(want) && Number.isInteger(t.correct)) { /* index – ok */ }
      } else {
        const r = mCheck(inst, String(ex.answer));
        if (!r.ok) throw new MErr(`exemplet stämmer inte: ${String(ex.answer).slice(0, 40)} ≠ ${inst.ansTex}`);
      }
    } else if (t.kind === "num" || ((t.kind === "sys" || t.kind === "eq" || t.kind === "expr" || t.kind === "ineq") && !t.expr) || (t.kind === "mc" && !t.answer && nParams)) {
      throw new MErr("exempel med svar saknas");
    }
    return { ok: true, n: draws.length };
  } catch (e) {
    return { ok: false, why: String(e && e.message || e).slice(0, 160) };
  }
}

// =====================================================================
//  Formelskrivaren: redigera trädet (markör, bråk, exponent, rot …)
// =====================================================================
// st = { root: Rad, cur: { row, i } }
function mqNew(text = "") { const root = text ? mlParse(text) : mRow([]); return { root, cur: { row: root, i: root.n.length } }; }
function mqKidsOf(nd) {
  if (nd.t === "frac") return [nd.a, nd.b];
  if (nd.t === "sqrt") return nd.i ? [nd.i, nd.a] : [nd.a];
  if (nd.t === "sup" || nd.t === "sub" || nd.t === "ovl") return [nd.a];
  return [];
}
function mqParent(root, row) {
  // → { node, prow, pi } eller null (row = root)
  const walk = r => {
    for (let k = 0; k < r.n.length; k++) {
      const nd = r.n[k];
      for (const c of mqKidsOf(nd)) {
        if (c === row) return { node: nd, prow: r, pi: k };
        const f = walk(c); if (f) return f;
      }
    }
    return null;
  };
  return row === root ? null : walk(root);
}
const mqIsChar = (nd, re) => nd && nd.t === "c" && re.test(nd.v);
function mqOpenParens(row, upto = row.n.length) {
  let d = 0;
  for (let k = 0; k < upto; k++) { const nd = row.n[k]; if (nd.t !== "c") continue; if (nd.v === "(" || nd.v === "[") d++; else if ((nd.v === ")" || nd.v === "]") && d > 0) d--; }
  return d;
}
function mqLeft(st) {
  const { row, i } = st.cur;
  if (i > 0) {
    const kids = mqKidsOf(row.n[i - 1]);
    if (kids.length) { const r = kids[kids.length - 1]; st.cur = { row: r, i: r.n.length }; } else st.cur = { row, i: i - 1 };
    return true;
  }
  const p = mqParent(st.root, row); if (!p) return false;
  const kids = mqKidsOf(p.node), k = kids.indexOf(row);
  if (p.node.t === "sqrt" && k > 0) { const r = kids[k - 1]; st.cur = { row: r, i: r.n.length }; }
  else st.cur = { row: p.prow, i: p.pi };
  return true;
}
function mqRight(st) {
  const { row, i } = st.cur;
  if (i < row.n.length) {
    const nd = row.n[i], kids = mqKidsOf(nd);
    if (kids.length) { const r = nd.t === "sqrt" ? nd.a : kids[0]; st.cur = { row: r, i: 0 }; } else st.cur = { row, i: i + 1 };
    return true;
  }
  return mqExit(st);
}
// Hoppa ut ur rutan du står i (till höger om bråket/exponenten/roten)
function mqExit(st) {
  const p = mqParent(st.root, st.cur.row); if (!p) return false;
  const kids = mqKidsOf(p.node), k = kids.indexOf(st.cur.row);
  if (p.node.t === "sqrt" && p.node.i && k === 0) { st.cur = { row: p.node.a, i: 0 }; return true; }
  st.cur = { row: p.prow, i: p.pi + 1 };
  return true;
}
function mqUp(st) {
  const { row, i } = st.cur;
  const p = mqParent(st.root, row);
  if (p && p.node.t === "frac" && row === p.node.b) { st.cur = { row: p.node.a, i: Math.min(i, p.node.a.n.length) }; return true; }
  if (p && p.node.t === "sub") { st.cur = { row: p.prow, i: p.pi + 1 }; return true; }
  // Precis efter ett bråk: in i täljaren
  const before = row.n[i - 1];
  if (before && before.t === "frac") { st.cur = { row: before.a, i: before.a.n.length }; return true; }
  if (before && before.t === "sup") { st.cur = { row: before.a, i: before.a.n.length }; return true; }
  return false;
}
function mqDown(st) {
  const { row, i } = st.cur;
  const p = mqParent(st.root, row);
  if (p && p.node.t === "frac" && row === p.node.a) { st.cur = { row: p.node.b, i: Math.min(i, p.node.b.n.length) }; return true; }
  if (p && p.node.t === "sup") { st.cur = { row: p.prow, i: p.pi + 1 }; return true; }
  const before = row.n[i - 1];
  if (before && before.t === "frac") { st.cur = { row: before.b, i: before.b.n.length }; return true; }
  return false;
}
function mqHome(st) { st.cur = { row: st.cur.row, i: 0 }; }
function mqEnd(st) { st.cur = { row: st.cur.row, i: st.cur.row.n.length }; }
function mqInsert(st, nodes) {
  const { row, i } = st.cur;
  row.n.splice(i, 0, ...nodes);
  st.cur = { row, i: i + nodes.length };
}
// Tecken som hör till "talet/termen" före ett bråkstreck
function mqOperand(nd) {
  if (nd.t !== "c") return nd.t !== "text" || nd.fn;
  return /[0-9a-zA-Zα-ωΑ-Ω.,π°%!′åäö]/.test(nd.v);
}
function mqFrac(st) {
  const row = st.cur.row, j = st.cur.i;
  let start = j;
  const prev = row.n[j - 1];
  if (prev && prev.t === "c" && (prev.v === ")" || prev.v === "]")) {
    let d = 0, k = j - 1;
    for (; k >= 0; k--) { const v = row.n[k].t === "c" ? row.n[k].v : null; if (v === ")" || v === "]") d++; else if (v === "(" || v === "[") { d--; if (!d) break; } }
    if (k >= 0) { start = k; while (start > 0 && (mqIsChar(row.n[start - 1], /[a-zA-Z]/) || (row.n[start - 1].t === "text" && row.n[start - 1].fn))) start--; }
  } else {
    while (start > 0 && mqOperand(row.n[start - 1])) start--;
  }
  let num = row.n.splice(start, j - start);
  // (x+1)/ → täljaren blir x+1 utan parenteser
  if (num.length >= 2 && mqIsChar(num[0], /[(]/) && mqIsChar(num[num.length - 1], /[)]/)) {
    const inner = mRow(num.slice(1, -1));
    if (mqOpenParens(inner) === 0 && !inner.n.some((x, k) => mqIsChar(x, /[)]/) && mqOpenParens(mRow(inner.n.slice(0, k))) === 0)) num = inner.n;
  }
  const fr = { t: "frac", a: mRow(num), b: mRow([]) };
  row.n.splice(start, 0, fr);
  st.cur = num.length ? { row: fr.b, i: 0 } : { row: fr.a, i: 0 };
}
function mqWrap(st, t) {   // ^ _ √
  const nd = t === "sqrt" ? { t: "sqrt", a: mRow([]) } : t === "root" ? { t: "sqrt", a: mRow([]), i: mRow([]) } : { t, a: mRow([]) };
  mqInsert(st, [nd]);
  st.cur = { row: t === "root" ? nd.i : nd.a, i: 0 };
  return nd;
}
// Skriv ett tecken. Svarar true om något hände.
function mqType(st, ch) {
  if (ch === "*") ch = "·";
  if (ML_CHARMAP[ch]) ch = ML_CHARMAP[ch];
  if (ch === "/") { mqFrac(st); return true; }
  if (ch === "^") { mqWrap(st, "sup"); return true; }
  if (ch === "_") { mqWrap(st, "sub"); return true; }
  if (ch === "√") { mqWrap(st, "sqrt"); return true; }
  if (ML_SUPCHARS[ch] && ch !== "⁻") { mqInsert(st, [{ t: "sup", a: mRow([{ t: "c", v: ML_SUPCHARS[ch] }]) }]); return true; }
  const row = st.cur.row, p = mqParent(st.root, row);
  // "(" först i en tom ruta: parentesen behövs inte (1/(x+1) → bråk med x+1 under)
  const key = p ? (row === p.node.a ? "a" : row === p.node.b ? "b" : "i") : "";
  const pk = p ? (p.node.pk || "").includes(key) : false;
  if (ch === "(" && p && !row.n.length && !pk && ["frac", "sup", "sub", "sqrt"].includes(p.node.t)) { p.node.pk = (p.node.pk || "") + key; return true; }
  if (ch === ")" && p && st.cur.i === row.n.length && mqOpenParens(row) === 0) {
    if (pk) { mqExit(st); return true; }
    if (p.node.t !== "frac" || key === "b") {
      mqExit(st);
      if (mqOpenParens(st.cur.row, st.cur.i) > 0) mqInsert(st, [{ t: "c", v: ")" }]);
      return true;
    }
  }
  // Hoppa ut ur exponenter och nämnare när du skriver + − = osv. (som när man skriver på en rad: x^2+1, 1/2+1/3)
  if (p && st.cur.i === row.n.length && row.n.length && mqOpenParens(row) === 0 && !pk) {
    const t = p.node.t, inB = t === "frac" && key === "b";
    const allDig = row.n.every(x => mqIsChar(x, /[0-9]/));
    let brk = false;
    if (t === "sup" || t === "sub") brk = "+-±∓=<>≤≥≠≈,;·×÷ ".includes(ch) || (allDig && /[a-zA-Zα-ωπ(√]/.test(ch));
    else if (inB) brk = "+-±∓=<>≤≥≠≈,;·× ".includes(ch);
    if (brk) mqExit(st);
  }
  mqInsert(st, [{ t: "c", v: ch }]);
  mqShortcuts(st);
  return true;
}
function mqShortcuts(st) {
  const row = st.cur.row, i = st.cur.i;
  const txt = k => { let s = ""; for (let q = i - k; q < i; q++) { const nd = row.n[q]; if (!nd || nd.t !== "c") return null; s += nd.v; } return s; };
  const rep = (k, nodes, enter) => {
    row.n.splice(i - k, k, ...nodes); st.cur = { row, i: i - k + nodes.length };
    if (enter) st.cur = { row: enter, i: 0 };
  };
  if (txt(4) === "sqrt") { const nd = { t: "sqrt", a: mRow([]) }; rep(4, [nd], nd.a); return; }
  if (txt(2) === "pi" && !(i > 2 && mqIsChar(row.n[i - 3], /[a-zA-Z]/))) { rep(2, [{ t: "c", v: "π" }]); return; }
  const two = txt(2);
  const MAP = { "<=": "≤", ">=": "≥", "!=": "≠", "+-": "±", "-+": "∓", "->": "→", "=>": "⇒", "~=": "≈" };
  if (two && MAP[two]) rep(2, [{ t: "c", v: MAP[two] }]);
}
function mqUnwrap(st, p) {
  // Tar bort bråket/roten/exponenten men behåller innehållet
  const kids = mqKidsOf(p.node), before = [];
  for (const r of kids) { if (r === st.cur.row) break; before.push(...r.n); }
  const all = kids.flatMap(r => r.n);
  p.prow.n.splice(p.pi, 1, ...all);
  st.cur = { row: p.prow, i: p.pi + before.length };
}
function mqBack(st) {
  const { row, i } = st.cur;
  if (i > 0) {
    const nd = row.n[i - 1], kids = mqKidsOf(nd);
    if (kids.length && kids.some(r => r.n.length)) { const r = kids[kids.length - 1]; st.cur = { row: r, i: r.n.length }; if (!r.n.length && kids.length > 1) { const r0 = kids[0]; st.cur = { row: r0, i: r0.n.length }; } return true; }
    row.n.splice(i - 1, 1); st.cur = { row, i: i - 1 };
    return true;
  }
  const p = mqParent(st.root, row); if (!p) return false;
  const kids = mqKidsOf(p.node);
  if (kids.every(r => !r.n.length)) { p.prow.n.splice(p.pi, 1); st.cur = { row: p.prow, i: p.pi }; return true; }
  mqUnwrap(st, p);
  return true;
}
function mqDel(st) {
  const { row, i } = st.cur;
  if (i < row.n.length) {
    const nd = row.n[i], kids = mqKidsOf(nd);
    if (kids.length && kids.some(r => r.n.length)) { const r = nd.t === "sqrt" ? nd.a : kids[0]; st.cur = { row: r, i: 0 }; return true; }
    row.n.splice(i, 1); return true;
  }
  return false;
}
function mqClear(st) { st.root.n.length = 0; st.cur = { row: st.root, i: 0 }; }
function mqIsEmpty(st) { return !st.root.n.some(x => !(x.t === "c" && x.v === " ")); }
// Klistra in / fyll i text (t.ex. från handskriften)
function mqPaste(st, text) {
  const r = mlParse(text);
  mqInsert(st, r.n);
}

// Node: exportera för tester
if (typeof module !== "undefined") module.exports = { mlParse, mlTex, mlPlain, mlHtml, mlTextHtml, mAst, mAstDsl, mEval, mTex, mTidy, mFold, mSubst, mCheck, mEquiv,
  mtVerify, mtInstance, mtDraw, mtFill, mtKey, mtNormalize, mqNew, mqType, mqBack, mqLeft, mqRight, mqUp, mqDown, mqExit, mqFrac, mqWrap, mqDel, mqPaste, mlRowHtml, mFmtNum, mExpandPm, mVars, MErr };

// =====================================================================
//  Exempelkapitel (fungerar utan AI – bra för att prova och för tester)
// =====================================================================
const MATH_DEMO = {
  id: "demo-algebra", demo: true, title: "Algebra och ekvationer (exempel)",
  summary: "Förenkla uttryck, multiplicera in i parenteser och lös ekvationer och olikheter.",
  sections: [
    { id: "d1", title: "Uttryck och förenkling", summary: "Samla termer, multiplicera in i parenteser och bryt ut faktorer.", skills: [
      { id: "ds1", title: "Samla termer", level: "E", desc: "Lägg ihop x-termer för sig och tal för sig.", templates: [
        { id: "dt1", skill: "ds1", kind: "expr", params: { a: "int(2,9)", b: "int(2,9)", c: "int(1,9)" },
          q: "Förenkla $[[a*x + c + b*x]]$", expr: "a*x + c + b*x", answer: "(a+b)*x + c", form: "simplified",
          hints: ["Samla x-termerna för sig och talen för sig.", "$[[a*x]] + [[b*x]] = [[=a+b]]x$"],
          steps: ["$[[a*x + c + b*x]]$", "$= [[a*x + b*x]] + [[c]]$", "$= [[=a+b]]x + [[c]]$"] },
        { id: "dt2", skill: "ds1", kind: "expr", params: { a: "int(3,9)", b: "int(1,a-1)", c: "int(1,9)", d: "int(1,9)" }, require: ["c != d"],
          q: "Förenkla $[[a*x + c - b*x - d]]$", expr: "a*x + c - b*x - d", answer: "(a-b)*x + (c-d)", form: "simplified",
          hints: ["Ta x-termerna först: $[[a*x - b*x]]$", "Sedan talen: $[[c - d]] = [[=c-d]]$"],
          steps: ["$[[a*x - b*x]] = [[=(a-b)*x]]$", "$[[c - d]] = [[=c-d]]$", "Svar: $[[=(a-b)*x + (c-d)]]$"] },
        { id: "dt3", skill: "ds1", kind: "expr", params: { a: "int(2,7)", b: "int(2,7)", c: "int(1,6)", d: "int(1,6)" }, require: ["b != d"],
          q: "Förenkla $[[a*x + b*y + c*x - d*y]]$", expr: "a*x + b*y + c*x - d*y", answer: "(a+c)*x + (b-d)*y", form: "simplified",
          hints: ["Termer med x för sig och termer med y för sig.", "$[[a*x + c*x]] = [[=a+c]]x$"],
          steps: ["x-termerna: $[[a*x + c*x]] = [[=a+c]]x$", "y-termerna: $[[b*y - d*y]] = [[=(b-d)*y]]$", "Svar: $[[=(a+c)*x + (b-d)*y]]$"] }
      ] },
      { id: "ds2", title: "Multiplicera in i parenteser", level: "E", desc: "Talet framför parentesen multipliceras med varje term i den.", templates: [
        { id: "dt4", skill: "ds2", kind: "expr", params: { a: "int(2,9)", b: "int(-9,9,!0)" },
          q: "Multiplicera in i parentesen: $[[a*(x + b)]]$", expr: "a*(x + b)", answer: "a*x + a*b", form: "expanded",
          hints: ["Multiplicera $[[a]]$ med båda termerna i parentesen.", "$[[a]] \\cdot x = [[a*x]]$ och $[[a]] \\cdot [[b]] = [[=a*b]]$"],
          steps: ["$[[a*(x + b)]] = [[a]] \\cdot x + [[a]] \\cdot [[b]]$", "$= [[=a*x + a*b]]$"] },
        { id: "dt5", skill: "ds2", kind: "expr", params: { a: "int(2,6)", b: "int(1,9)", c: "int(1,9)" }, require: ["a != c"],
          q: "Förenkla $[[a*(x + b) - c*x]]$", expr: "a*(x + b) - c*x", answer: "(a-c)*x + a*b", form: "simplified",
          hints: ["Multiplicera in först: $[[a*(x + b)]] = [[=a*x + a*b]]$", "Samla sedan x-termerna: $[[a*x - c*x]] = [[=(a-c)*x]]$"],
          steps: ["$[[a*(x + b) - c*x]]$", "$= [[a*x]] + [[=a*b]] - [[c*x]]$", "$= [[=(a-c)*x + a*b]]$"] },
        { id: "dt6", skill: "ds2", kind: "expr", params: { b: "int(1,9)", c: "int(1,9)" }, require: ["b != c"],
          q: "Förenkla $[[x*(x + b) - c*x]]$", expr: "x*(x + b) - c*x", answer: "x^2 + (b-c)*x", form: "simplified",
          hints: ["$x \\cdot x = x^2$", "$[[x*(x + b)]] = [[x^2 + b*x]]$"],
          steps: ["$[[x*(x + b) - c*x]]$", "$= [[x^2 + b*x - c*x]]$", "$= [[=x^2 + (b-c)*x]]$"] }
      ] },
      { id: "ds3", title: "Bryta ut gemensam faktor", level: "C", desc: "Skriv uttrycket som en produkt genom att bryta ut det som är gemensamt.", templates: [
        { id: "dt7", skill: "ds3", kind: "expr", params: { k: "pick(2,3,4,5,6)", m: "int(1,9)", n: "int(2,9)" }, require: ["gcd(m,n) == 1"],
          q: "Bryt ut den största gemensamma faktorn: $[[k*m*x + k*n]]$", expr: "k*m*x + k*n", answer: "k*(m*x + n)", form: "factored",
          hints: ["Vilket tal går att dela både $[[=k*m]]$ och $[[=k*n]]$ med?", "Bryt ut $[[k]]$: $[[k*m*x + k*n]] = [[k]](\\ldots)$"],
          steps: ["Största gemensamma faktorn är $[[k]]$.", "$[[k*m*x + k*n]] = [[k*(m*x + n)]]$"] },
        { id: "dt8", skill: "ds3", kind: "expr", params: { a: "int(2,9)", b: "int(1,9)" },
          q: "Faktorisera genom att bryta ut $x$: $[[a*x^2 + b*x]]$", expr: "a*x^2 + b*x", answer: "x*(a*x + b)", form: "factored",
          hints: ["Båda termerna innehåller $x$.", "$[[a*x^2]] = x \\cdot [[a*x]]$"],
          steps: ["$[[a*x^2 + b*x]] = x \\cdot [[a*x]] + x \\cdot [[b]]$", "$= [[x*(a*x + b)]]$"] }
      ] }
    ] },
    { id: "d2", title: "Ekvationer", summary: "Lös ekvationer i ett och flera steg, med parenteser och med x².", skills: [
      { id: "ds4", title: "Ekvationer i ett steg", level: "E", desc: "Gör samma sak på båda sidor om likhetstecknet.", templates: [
        { id: "dt9", skill: "ds4", kind: "eq", params: { a: "int(2,9)", r: "int(-10,10,!0)" }, let: { b: "a*r" },
          q: "Lös ekvationen $[[a*x = b]]$", expr: "a*x = b", answer: "x = r",
          hints: ["Dela båda leden med $[[a]]$."], steps: ["$[[a*x = b]]$", "$x = \\frac{[[b]]}{[[a]]}$", "$x = [[r]]$"] },
        { id: "dt10", skill: "ds4", kind: "eq", params: { b: "int(2,20)", r: "int(-10,15)" }, let: { c: "r + b" },
          q: "Lös ekvationen $[[x + b = c]]$", expr: "x + b = c", answer: "x = c - b",
          hints: ["Subtrahera $[[b]]$ från båda leden."], steps: ["$[[x + b = c]]$", "$x = [[c - b]]$", "$x = [[=c-b]]$"] },
        { id: "dt11", skill: "ds4", kind: "eq", params: { a: "int(2,9)", b: "int(-9,9,!0)" },
          q: "Lös ekvationen $[[x/a = b]]$", expr: "x/a = b", answer: "x = a*b",
          hints: ["Multiplicera båda leden med $[[a]]$."], steps: ["$[[x/a = b]]$", "$x = [[b]] \\cdot [[a]]$", "$x = [[=a*b]]$"] }
      ] },
      { id: "ds5", title: "Ekvationer i flera steg", level: "E", desc: "Flytta över termer och dela med koefficienten.", templates: [
        { id: "dt12", skill: "ds5", kind: "eq", params: { a: "int(2,9)", r: "int(-9,9)", b: "int(-15,15,!0)" }, let: { c: "a*r + b" },
          q: "Lös ekvationen $[[a*x + b = c]]$", expr: "a*x + b = c", answer: "x = r",
          hints: ["Få x-termen ensam först: ta bort $[[b]]$ från vänsterledet.", "$[[a*x]] = [[=c-b]]$ – dela sedan med $[[a]]$."],
          steps: ["$[[a*x + b = c]]$", "$[[a*x]] = [[c - b]] = [[=c-b]]$", "$x = \\frac{[[=c-b]]}{[[a]]} = [[r]]$"] },
        { id: "dt13", skill: "ds5", kind: "eq", params: { a: "int(4,9)", c: "int(1,a-1)", r: "int(-9,9)", b: "int(-9,9,!0)" }, let: { d: "(a-c)*r + b" },
          q: "Lös ekvationen $[[a*x + b = c*x + d]]$", expr: "a*x + b = c*x + d", answer: "x = r",
          hints: ["Samla x-termerna i vänsterledet: subtrahera $[[c*x]]$ från båda leden.", "$[[=(a-c)*x + b]] = [[d]]$"],
          steps: ["$[[a*x + b = c*x + d]]$", "$[[a*x - c*x + b = d]]$", "$[[=(a-c)*x]] = [[d - b]] = [[=d-b]]$", "$x = [[r]]$"] }
      ] },
      { id: "ds6", title: "Ekvationer med parenteser och bråk", level: "C", desc: "Multiplicera in först. Svaret kan bli ett bråk.", templates: [
        { id: "dt14", skill: "ds6", kind: "eq", params: { a: "int(2,6)", b: "int(-6,6,!0)", r: "int(-8,8)" }, let: { c: "a*(r + b)" },
          q: "Lös ekvationen $[[a*(x + b) = c]]$", expr: "a*(x + b) = c", answer: "x = r",
          hints: ["Multiplicera in: $[[a*(x + b)]] = [[=a*x + a*b]]$", "Eller dela båda leden med $[[a]]$ direkt."],
          steps: ["$[[a*(x + b) = c]]$", "$[[x + b]] = [[=c/a]]$", "$x = [[r]]$"] },
        { id: "dt15", skill: "ds6", kind: "eq", params: { a: "int(2,9)", b: "int(1,9)", c: "int(1,20)" }, require: ["isint((c-b)/a) == 0"],
          q: "Lös ekvationen $[[a*x + b = c]]$. Svara exakt.", expr: "a*x + b = c", answer: "x = (c-b)/a",
          hints: ["Subtrahera $[[b]]$: $[[a*x]] = [[=c-b]]$", "Dela med $[[a]]$ – svaret blir ett bråk."],
          steps: ["$[[a*x]] = [[=c-b]]$", "$x = \\frac{[[=c-b]]}{[[a]]}$", "$x = [[=(c-b)/a]]$"] }
      ] },
      { id: "ds7", title: "Andragradsekvationer x² = a", level: "C", desc: "Två lösningar: den positiva och den negativa roten.", templates: [
        { id: "dt16", skill: "ds7", kind: "eq", params: { r: "int(2,12)" }, let: { c: "r^2" },
          q: "Lös ekvationen $[[x^2 = c]]$", expr: "x^2 = c", answer: "x = r ; x = -r",
          hints: ["Vilket tal gånger sig självt blir $[[c]]$?", "Glöm inte den negativa lösningen!"],
          steps: ["$[[x^2 = c]]$", "$x = \\pm\\sqrt{[[c]]}$", "$x_1 = [[r]],\\ x_2 = -[[r]]$"] },
        { id: "dt17", skill: "ds7", kind: "eq", params: { a: "int(2,5)", r: "int(1,6)" }, let: { c: "a*r^2" },
          q: "Lös ekvationen $[[a*x^2 = c]]$", expr: "a*x^2 = c", answer: "x = r ; x = -r",
          hints: ["Dela först båda leden med $[[a]]$.", "$[[x^2 = r^2]]$ – nu ska du dra roten ur."],
          steps: ["$[[a*x^2 = c]]$", "$x^2 = [[=c/a]]$", "$x = \\pm [[r]]$"] }
      ] }
    ] },
    { id: "d3", title: "Problemlösning och olikheter", summary: "Ställ upp ekvationer från text och lös olikheter.", skills: [
      { id: "ds8", title: "Textuppgifter", level: "E", desc: "Översätt texten till en ekvation och lös den.", templates: [
        { id: "dt18", skill: "ds8", kind: "num", params: { s: "pick(35,45,55)", k: "pick(12,14,16,18)", d: "int(3,25)" }, let: { t: "s + k*d" },
          q: "En taxiresa kostar $[[s]]$ kr i startavgift och $[[k]]$ kr per km. Resan kostade $[[t]]$ kr. Hur många km var resan?",
          answer: "d", unit: "km", hints: ["Kalla sträckan för $x$ km: $[[s + k*x = t]]$", "Ta bort startavgiften först: $[[t - s]] = [[=t-s]]$"],
          steps: ["$[[s + k*x = t]]$", "$[[k*x]] = [[=t-s]]$", "$x = [[d]]$ km"], example: { params: { s: 45, k: 14, d: 10 }, answer: "10" } },
        { id: "dt19", skill: "ds8", kind: "num", params: { m: "int(-20,40)" }, let: { s: "3*m + 3" },
          q: "Tre heltal som följer på varandra har summan $[[s]]$. Vilket är det minsta talet?", answer: "m",
          hints: ["Kalla det minsta talet $n$. Då är de andra $n + 1$ och $n + 2$.", "$n + (n + 1) + (n + 2) = [[s]]$, alltså $3n + 3 = [[s]]$"],
          steps: ["$3n + 3 = [[s]]$", "$3n = [[=s-3]]$", "$n = [[m]]$"], example: { params: { m: 5 }, answer: "5" } },
        { id: "dt20", skill: "ds8", kind: "num", params: { b: "int(3,9)", A: "int(20,90)" }, require: ["isint(A/b) == 0"],
          q: "En rektangel har arean $[[A]]\\text{ cm}^2$ och bredden $[[b]]$ cm. Hur lång är den? Svara med en decimal.", answer: "A/b", round: 1, unit: "cm",
          hints: ["Arean = längd · bredd", "Längden $= \\frac{[[A]]}{[[b]]}$"], steps: ["$l \\cdot [[b]] = [[A]]$", "$l = \\frac{[[A]]}{[[b]]} \\approx [[=A/b|1]]$ cm"],
          example: { params: { b: 7, A: 50 }, answer: "7,1" } }
      ] },
      { id: "ds9", title: "Olikheter", level: "C", desc: "Som ekvationer – men vänd tecknet om du delar med ett negativt tal.", templates: [
        { id: "dt21", skill: "ds9", kind: "ineq", params: { a: "int(2,9)", r: "int(-9,9)", b: "int(-9,9,!0)" }, let: { c: "a*r + b" },
          q: "Lös olikheten $[[a*x + b > c]]$", expr: "a*x + b > c", answer: "x > r",
          hints: ["Lös den som en ekvation, men behåll olikhetstecknet."], steps: ["$[[a*x > c - b]]$", "$[[a*x]] > [[=c-b]]$", "$x > [[r]]$"] },
        { id: "dt22", skill: "ds9", kind: "ineq", params: { a: "int(2,6)", r: "int(-6,6)", b: "int(-9,9)" }, let: { c: "b - a*r" },
          q: "Lös olikheten $[[b - a*x < c]]$", expr: "b - a*x < c", answer: "x > r",
          hints: ["Du kommer att dela med ett negativt tal.", "När du delar med $-[[a]]$ vänds tecknet: $<$ blir $>$."],
          steps: ["$[[-a*x < c - b]]$", "$[[-a*x]] < [[=c-b]]$", "$x > [[r]]$ (tecknet vänds)"] }
      ] },
      { id: "ds10", title: "Ekvationssystem", level: "A", desc: "Två ekvationer med två obekanta.", templates: [
        { id: "dt23", skill: "ds10", kind: "sys", params: { p: "int(-6,6)", q: "int(-6,6)", a: "int(1,4)", b: "int(1,4)", c: "int(1,4)", d: "int(-4,-1)" },
          require: ["a*d - b*c != 0"], let: { g: "a*p + b*q", h: "c*p + d*q" },
          q: "Lös ekvationssystemet $\\begin{cases} [[a*x + b*y = g]] \\\\ [[c*x + d*y = h]] \\end{cases}$", expr: "a*x + b*y = g ; c*x + d*y = h", answer: "x = p ; y = q",
          hints: ["Lös ut en variabel ur den ena ekvationen och sätt in i den andra.", "Eller: multiplicera ekvationerna så att $y$ tar ut varandra när du adderar dem."],
          steps: ["Lös systemet med substitution eller addition.", "$x = [[p]]$", "$y = [[q]]$"] }
      ] }
    ] }
  ]
};
if (typeof module !== "undefined") module.exports.MATH_DEMO = MATH_DEMO;
