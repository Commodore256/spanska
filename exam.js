"use strict";
// =====================================================================
//  📝 Provläge – ett digitalt prov som AI:n skriver utifrån korten och rättar
// =====================================================================
// Som på ett riktigt gymnasieprov: delar (faktafrågor, resonemang, case, läsförståelse, skriva),
// poäng per nivå (E/C/A, t.ex. (1/2/1)) och betygsgränser. Under provet är appen låst (som Exam.net
// och Safe Exam Browser) tills provet är inlämnat – även om appen laddas om.
// Lagring: "app.examCur" = provet som pågår (bara den här enheten), "app.examFull" = de senaste rättade
// proven med alla svar (bara den här enheten), lsKey("examHist") = resultatlistan (synkas).

const EXAM_LENS = [
  { id: "short", icon: "⚡", name: "Kort", time: 15, desc: "6–8 frågor" },
  { id: "medium", icon: "📄", name: "Mellan", time: 30, desc: "12–14 frågor" },
  { id: "long", icon: "📚", name: "Långt", time: 55, desc: "18–22 frågor" }
];
function examFocusList() {
  return isLanguage()
    ? [{ id: "mixed", icon: "🔀", name: "Blandat", desc: "Ordförråd, grammatik, läsa och skriva" },
       { id: "grammar", icon: "🔤", name: "Grammatik", desc: "Böjningar, lucktexter och meningar" },
       { id: "vocab", icon: "📖", name: "Ordförråd", desc: "Glosor, fraser och översättning" }]
    : [{ id: "mixed", icon: "🔀", name: "Blandat", desc: "Begrepp, resonemang och case" },
       { id: "concepts", icon: "📖", name: "Begrepp", desc: "Känna igen och förklara begreppen" },
       { id: "applied", icon: "🧩", name: "Resonemang & case", desc: "Tillämpa kunskapen på fall" }];
}
const EXAM_TYPE = { mc: "Flerval", multi: "Flera rätt", tf: "Sant eller falskt", match: "Para ihop", cloze: "Lucktext",
  short: "Kortsvar", translate: "Översättning", calc: "Beräkning", long: "Längre svar" };
const EXAM_CUR = "app.examCur", EXAM_FULL = "app.examFull";
const EXAM_TEXT_TYPES = new Set(["cloze", "short", "translate", "calc", "long"]);   // frågor där du skriver (accentknappar)
const EXAM_ICON = `<svg class="pv-ic" viewBox="0 0 64 64" aria-hidden="true">
  <rect x="11" y="6" width="35" height="47" rx="6" fill="#fff" stroke="#495057" stroke-width="3"/>
  <path d="M18 17h21 M18 25h21 M18 33h13" stroke="#adb5bd" stroke-width="3" stroke-linecap="round"/>
  <path class="pv-ic-check" d="M18 42l5 5 9-10" stroke="#2f9e44" stroke-width="4.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
  <g class="pv-ic-pen"><path d="M44 51l10-26 6.2 2.4-10 26-6.2 2z" fill="#f59f00" stroke="#495057" stroke-width="2.4" stroke-linejoin="round"/>
  <path d="M44 51l-1 6.4 5.2-4.1z" fill="#495057"/><path d="M53.2 27.3l6.2 2.4" stroke="#e03131" stroke-width="3.4"/></g></svg>`;

// ---------- Lagring ----------
function examCur() { const e = load(EXAM_CUR, null); return e && e.qs ? e : null; }
function examSaveCur(ex) { save(EXAM_CUR, ex); }
function examClearCur() { try { localStorage.removeItem(EXAM_CUR); } catch { /* inget */ } }
function examHist() { const h = load(lsKey("examHist"), []); return Array.isArray(h) ? h : []; }
function examFullAll() { const f = load(EXAM_FULL, {}); return f && typeof f === "object" ? f : {}; }
function examPrefs() { return { len: "medium", timed: true, deckOnly: false, focusBy: {}, ...(load(lsKey("examPrefs"), {}) || {}) }; }
const examScopeKey = scope => scope.kind === "deck" ? "d:" + scope.id : "cfg";
// Förvalt innehåll: en grammatiklek får ett grammatikprov, en begreppslek ett begreppsprov
function examDefaultFocus(kind) {
  if (isLanguage()) return kind === "grammar" ? "grammar" : kind === "terms" ? "vocab" : "mixed";
  return kind === "terms" ? "concepts" : "mixed";
}
function examFullscreen(on) {
  try {
    const p = on ? document.documentElement.requestFullscreen?.() : document.exitFullscreen?.();
    p?.catch?.(() => {});
  } catch { /* stöds inte */ }
}
const examNorm = s => stripAccents(String(s || "").toLowerCase()).replace(/[^a-z0-9]+/g, " ").trim();
const examStr = (v, max = 4000) => typeof v === "string" ? v.trim().slice(0, max) : typeof v === "number" ? String(v) : "";
const examPtsSum = p => (p?.e || 0) + (p?.c || 0) + (p?.a || 0);
const examHalf = x => Math.round(x * 2) / 2;
function examFmt(x) { return String(examHalf(x)).replace(".", ","); }
function examPtsTxt(p) { return `(${examFmt(p.e || 0)}/${examFmt(p.c || 0)}/${examFmt(p.a || 0)})`; }

// ---------- Underlaget: vilka kort provet bygger på ----------
// Konfig: alla kort i Mina kort, och om du vill även kort som bara finns i kortlekarna. Kortlek: lekens kort med underlekar.
function examScopeInfo(scope) {
  // Samma kort två gånger (t.ex. "Hund" och "hund") räknas en gång
  const pick = (list, src) => {
    const seen = new Set();
    return list.filter(c => c.sv && c.es).filter(c => { const k = examNorm(c.sv) + "|" + examNorm(c.es); if (seen.has(k)) return false; seen.add(k); return true; })
      .map(c => ({ sv: c.sv, es: c.es, ref: c.id, src }));
  };
  if (scope.kind === "deck" && typeof klDeck === "function" && klDeck(scope.id)) {
    const d = klDeck(scope.id), ids = new Set(klIds(scope.id));
    return { name: d.name, what: d.parent ? "Underkortlek" : "Kortlek", color: d.color, kind: d.kind || "mixed",
      cards: pick(klCards().filter(c => ids.has(c.deck)), "k"), deckOnly: [] };
  }
  const mine = pick(cards, "c");
  const ids = new Set(cards.map(c => c.id)), seen = new Set(mine.map(c => examNorm(c.sv) + "|" + examNorm(c.es)));
  const deckOnly = [], kl = typeof klCards === "function" ? klCards() : [], byId = new Map(kl.map(x => [x.id, x]));
  for (const c of pick(kl, "k")) {
    const raw = byId.get(c.ref), k = examNorm(c.sv) + "|" + examNorm(c.es);
    if ((raw?.src && ids.has(raw.src)) || seen.has(k)) continue;
    seen.add(k); deckOnly.push(c);
  }
  return { name: cfg().name, what: "Hela ämnet", color: cfgColor(cfg()), kind: "mixed", cards: mine, deckOnly };
}

// ---------- AI ----------
async function examAi(body, timeout) {
  const ai = aiConfig();
  return fetchJson(ai.url.replace(/\/+$/, ""), { method: "POST", headers: aiHeaders(ai), body: JSON.stringify(body) }, timeout);
}

// ---------- Provet från AI:n → ett prov appen kan visa ----------
function examPts(raw, def) {
  const n = v => Math.max(0, Math.min(10, examHalf(Number(v) || 0)));
  const p = raw && typeof raw === "object" ? { e: n(raw.e), c: n(raw.c), a: n(raw.a) } : null;
  return p && examPtsSum(p) > 0 ? p : def;
}
function examShuffleOpts(options) {
  const idx = shuffle(options.map((_, i) => i));
  return { options: idx.map(i => options[i]), map: i => idx.indexOf(i) };
}
function examNormQ(q) {
  if (!q || typeof q !== "object") return null;
  const type = String(q.type || "").toLowerCase(), out = { type, q: examStr(q.q, 1500), src: (Array.isArray(q.src) ? q.src : []).map(Number).filter(Number.isInteger).slice(0, 8) };
  const strs = (a, max = 300) => (Array.isArray(a) ? a : []).map(x => examStr(x, max)).filter(Boolean);
  switch (type) {
    case "mc": {
      // Rätt svar hålls fast vid sin text (inte sin plats), så att dubbletter och tomma alternativ inte flyttar det
      const raw = (Array.isArray(q.options) ? q.options : []).map(x => examStr(x, 300));
      const right = typeof q.answer === "string" && !/^\d+$/.test(q.answer.trim()) ? examStr(q.answer, 300) : raw[Number(q.answer)];
      const opts = [...new Set(raw.filter(Boolean))].slice(0, 6), ans = opts.indexOf(right);
      if (opts.length < 2 || ans < 0 || !out.q) return null;
      const s = examShuffleOpts(opts); out.options = s.options; out.answer = s.map(ans);
      out.pts = examPts(q.pts, { e: 1, c: 0, a: 0 }); break;
    }
    case "multi": {
      const raw = (Array.isArray(q.options) ? q.options : []).map(x => examStr(x, 300));
      const right = new Set((Array.isArray(q.answers) ? q.answers : []).map(x => typeof x === "string" && !/^\d+$/.test(x.trim()) ? examStr(x, 300) : raw[Number(x)]).filter(Boolean));
      const opts = [...new Set(raw.filter(Boolean))].slice(0, 7), ans = opts.map((o, i) => right.has(o) ? i : -1).filter(i => i >= 0);
      if (opts.length < 3 || !ans.length || !out.q) return null;
      const s = examShuffleOpts(opts); out.options = s.options; out.answers = ans.map(s.map).sort((x, y) => x - y);
      out.pts = examPts(q.pts, { e: 2, c: 0, a: 0 }); break;
    }
    case "tf": {
      const a = q.answer === true || /^(true|sant|ja)$/i.test(String(q.answer));
      if (!out.q) return null;
      out.answer = a; out.pts = examPts(q.pts, { e: 1, c: 0, a: 0 }); break;
    }
    case "match": {
      const pairs = (Array.isArray(q.pairs) ? q.pairs : []).map(p => Array.isArray(p) ? [examStr(p[0], 200), examStr(p[1], 300)] : null).filter(p => p && p[0] && p[1]).slice(0, 8);
      if (pairs.length < 2) return null;
      out.q = out.q || "Para ihop."; out.pairs = pairs; out.order = shuffle(pairs.map((_, i) => i));
      out.pts = examPts(q.pts, { e: pairs.length, c: 0, a: 0 }); break;
    }
    case "cloze": {
      const text = examStr(q.text, 2500), n = (text.match(/_{3,}/g) || []).length;
      const blanks = (Array.isArray(q.blanks) ? q.blanks : []).map(b => strs(Array.isArray(b) ? b : [b], 120));
      if (!n || blanks.length < n || blanks.slice(0, n).some(b => !b.length)) return null;
      out.q = out.q || "Fyll i luckorna."; out.text = text; out.blanks = blanks.slice(0, n);
      out.bank = Array.isArray(q.bank) && q.bank.length ? shuffle(strs(q.bank, 80)).slice(0, 16) : null;
      out.pts = examPts(q.pts, { e: n, c: 0, a: 0 }); break;
    }
    case "short": {
      const acc = strs(Array.isArray(q.accept) ? q.accept : [q.accept ?? q.answer], 200);
      if (!out.q || !acc.length) return null;
      out.accept = acc; out.pts = examPts(q.pts, { e: 1, c: 0, a: 0 }); break;
    }
    case "translate": {
      out.source = examStr(q.source, 600); out.answer = examStr(q.answer, 800);
      if (!out.source || !out.answer) return null;
      out.q = out.q || "Översätt."; out.pts = examPts(q.pts, wordCount(out.source) > 8 ? { e: 1, c: 2, a: 0 } : { e: 1, c: 1, a: 0 }); break;
    }
    case "calc": {
      const ans = Number(String(q.answer ?? "").replace(/\s/g, "").replace(",", "."));
      if (!out.q || !Number.isFinite(ans)) return null;
      out.answer = ans; out.unit = examStr(q.unit, 20); out.model = examStr(q.model, 1500);
      out.pts = examPts(q.pts, { e: 1, c: 1, a: 0 }); break;
    }
    case "long": {
      if (!out.q) return null;
      const w = Array.isArray(q.words) ? q.words.map(Number).filter(x => x > 0).slice(0, 2) : [];
      out.model = examStr(q.model, 2000); out.words = w.length === 2 ? w : null;
      const big = (w[1] || 0) > 120 ? { e: 2, c: 2, a: 2 } : (w[1] || 0) > 60 ? { e: 1, c: 2, a: 1 } : { e: 1, c: 1, a: 0 };
      out.pts = examPts(q.pts, big); break;
    }
    default: return null;
  }
  return out;
}
function examNormalize(raw, o) {
  const parts = [], qs = [];
  let n = 0;
  for (const p of Array.isArray(raw?.parts) ? raw.parts : []) {
    const part = { title: examStr(p?.title, 120) || `Del ${"ABCDEFG"[parts.length]}`, intro: examStr(p?.intro, 600), text: examStr(p?.text, 3000) || null, qs: [] };
    for (const q of Array.isArray(p?.questions) ? p.questions : []) {
      const nq = examNormQ(q);
      if (!nq) continue;
      nq.id = "q" + (++n); nq.part = parts.length;
      part.qs.push(nq.id); qs.push(nq);
    }
    if (part.qs.length) parts.push(part);
  }
  const max = { e: 0, c: 0, a: 0 };
  for (const q of qs) for (const k of ["e", "c", "a"]) max[k] += q.pts[k] || 0;
  const len = EXAM_LENS.find(l => l.id === o.len) || EXAM_LENS[1];
  return {
    id: "ex" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), v: 1, cfg: activeId, cfgName: cfg().name, lang: isLanguage(),
    scope: o.scope, scopeName: o.info.name, scopeWhat: o.info.what, color: o.info.color, len: len.id, focus: o.focus, timed: o.timed,
    minutes: len.time, title: examStr(raw?.title, 120) || `Prov – ${o.info.name}`, intro: examStr(raw?.intro, 600),
    parts, qs, max,
    // Bara korten som frågorna bygger på (för "Öva på det du missade")
    material: Object.fromEntries([...new Set(qs.flatMap(q => q.src))].filter(i => o.material[i]).map(i => [i, { sv: o.material[i].sv, es: o.material[i].es, ref: o.material[i].ref, src: o.material[i].src }])),
    answers: {}, flags: {}, status: "cover", createdAt: Date.now(), startedAt: null, endsAt: null, left: 0, cur: 0
  };
}

// ---------- Rättning ----------
function examAnswered(q, a) {
  if (a == null) return false;
  if (q.type === "multi") return Array.isArray(a) && a.length > 0;
  if (q.type === "match") return Array.isArray(a) && a.some(x => x != null);
  if (q.type === "cloze") return Array.isArray(a) && a.some(x => String(x || "").trim());
  if (q.type === "mc" || q.type === "tf") return true;
  return !!String(a).trim();
}
function examComplete(q, a) {
  if (q.type === "match") return Array.isArray(a) && q.pairs.every((_, i) => a[i] != null);
  if (q.type === "cloze") return Array.isArray(a) && q.blanks.every((_, i) => String(a[i] || "").trim());
  return examAnswered(q, a);
}
const examScale = (p, f) => ({ e: examHalf((p.e || 0) * f), c: examHalf((p.c || 0) * f), a: examHalf((p.a || 0) * f) });
// Rättar det som går att rätta direkt. { pts, auto } – auto = false betyder att AI:n ska bedöma svaret.
function examAutoGrade(q, a, lang) {
  const zero = { e: 0, c: 0, a: 0 }, full = q.pts;
  if (!examAnswered(q, a)) return { pts: zero, auto: true };
  switch (q.type) {
    case "mc": case "tf": return { pts: a === q.answer ? full : zero, auto: true };
    case "multi": {
      const sel = new Set(a), right = new Set(q.answers);
      const hit = [...sel].filter(i => right.has(i)).length, miss = [...sel].filter(i => !right.has(i)).length;
      return { pts: examScale(full, Math.max(0, (hit - miss) / right.size)), auto: true };
    }
    case "match": return { pts: examScale(full, q.pairs.filter((_, i) => a[i] === i).length / q.pairs.length), auto: true };
    case "cloze": {
      let ok = 0;
      q.blanks.forEach((acc, i) => {
        const g = String(a[i] || "").trim();
        if (!g) return;
        const r = acc.map(x => lang ? check(g, x, "es") : checkLenient(g, x));
        ok += r.includes("ok") ? 1 : r.includes("almost") ? 0.5 : 0;
      });
      return { pts: examScale(full, ok / q.blanks.length), auto: true };
    }
    case "short": {
      // Exakt rätt = full poäng direkt. Annars bedömer AI:n (synonymer, egna ord, accentfel i språk)
      const g = String(a).trim(), r = q.accept.flatMap(x => lang ? [check(g, x, "es"), check(g, x, "sv")] : [checkLenient(g, x)]);
      return r.includes("ok") || (!lang && r.includes("almost")) ? { pts: full, auto: true } : { pts: zero, auto: false };
    }
    case "calc": {
      // Slutsvaret (sista talet) rätt = full poäng direkt. Annars bedömer AI:n uträkningen (delpoäng för rätt metod)
      const m = String(a).replace(/(\d)\s(?=\d{3}\b)/g, "$1").match(/-?\d+(?:[.,]\d+)?/g);
      const last = m ? Number(m[m.length - 1].replace(",", ".")) : NaN;
      return Math.abs(last - q.answer) <= Math.max(0.5, Math.abs(q.answer) * 0.01) ? { pts: full, auto: true } : { pts: zero, auto: false };
    }
    default: return sameAsFacit(a, examCorrectText(q)) ? { pts: full, auto: true } : { pts: zero, auto: false };
  }
}
// Svar och facit som text (till AI:n och till genomgången)
function examAnswerText(q, a) {
  if (!examAnswered(q, a)) return "";
  switch (q.type) {
    case "mc": return q.options[a] ?? "";
    case "multi": return a.map(i => q.options[i]).join("; ");
    case "tf": return a ? "Sant" : "Falskt";
    case "match": return q.pairs.map((p, i) => `${p[0]} → ${a[i] != null ? q.pairs[a[i]][1] : "(inget)"}`).join("\n");
    case "cloze": return q.blanks.map((_, i) => `${i + 1}: ${String(a[i] || "").trim() || "(tom)"}`).join("; ");
    default: return String(a);
  }
}
function examCorrectText(q) {
  switch (q.type) {
    case "mc": return q.options[q.answer];
    case "multi": return q.answers.map(i => q.options[i]).join("; ");
    case "tf": return q.answer ? "Sant" : "Falskt";
    case "match": return q.pairs.map(p => `${p[0]} → ${p[1]}`).join("\n");
    case "cloze": return q.blanks.map((b, i) => `${i + 1}: ${b.join(" / ")}`).join("; ");
    case "short": return q.accept.join(" / ");
    case "translate": return q.answer;
    case "calc": return `${String(q.answer).replace(".", ",")}${q.unit ? " " + q.unit : ""}${q.model ? "\n" + q.model : ""}`;
    case "long": return q.model || "";
    default: return "";
  }
}
// Betyg utifrån poängen och nivåerna, som på riktiga prov (t.ex. C kräver en viss andel C- och A-poäng)
function examLimits(max) {
  const T = examPtsSum(max), CA = (max.c || 0) + (max.a || 0), A = max.a || 0, up = x => Math.ceil(x * 2) / 2;
  return [
    { g: "E", t: up(0.38 * T) },
    { g: "D", t: up(0.52 * T), ca: up(0.25 * CA) },
    { g: "C", t: up(0.62 * T), ca: up(0.45 * CA) },
    { g: "B", t: up(0.74 * T), ca: up(0.5 * CA), a: up(0.25 * A) },
    { g: "A", t: up(0.85 * T), ca: up(0.6 * CA), a: up(0.5 * A) }
  ];
}
function examGradeOf(got, max) {
  const t = examPtsSum(got), ca = (got.c || 0) + (got.a || 0), a = got.a || 0;
  let grade = "F";
  for (const L of examLimits(max)) {
    if (t >= L.t && (L.ca == null || ca >= L.ca) && (L.a == null || a >= L.a)) grade = L.g; else break;
  }
  return grade;
}
// En ruta per betyg: poängen som krävs, rad för rad
function examLimitEl(L, on) {
  const c = el("div", "exc-lim g-" + L.g + (on ? " on" : ""));
  c.append(el("b", "", L.g), el("small", "", `${examFmt(L.t)} p`));
  if (L.ca) c.append(el("small", "", `${examFmt(L.ca)} C/A`));
  if (L.a) c.append(el("small", "", `${examFmt(L.a)} A`));
  c.title = `${L.g}: minst ${examFmt(L.t)} poäng` + (L.ca ? `, varav ${examFmt(L.ca)} på C- eller A-nivå` : "") + (L.a ? ` och ${examFmt(L.a)} på A-nivå` : "");
  return c;
}
const EXAM_GRADE_COLOR = { A: ["#f59f00", "#2f9e44"], B: ["#2f9e44", "#20c997"], C: ["#0ca678", "#1c7ed6"], D: ["#1c7ed6", "#7048e8"], E: ["#f76707", "#f59f00"], F: ["#e03131", "#c2255c"] };

// =====================================================================
//  Låst läge: under provet går det inte att lämna provet (som Exam.net / Safe Exam Browser)
// =====================================================================
let examLocked = false, examWasFull = false, examTick = null, examLive = null;   // examLive = provet som visas just nu
function examLock(on) {
  examLocked = on;
  document.body.classList.toggle("exam-mode", on);
  if (on) {
    try { chatUI.close(); } catch { /* finns inte */ }
    try { notesUI.close(); } catch { /* finns inte */ }
    try { closeDrawer(); } catch { /* finns inte */ }
    if (!history.state || !history.state.exam) history.pushState({ exam: 1 }, "");
  } else {
    clearInterval(examTick); examTick = null; examLive = null;
    if (document.fullscreenElement && !examWasFull) examFullscreen(false);
  }
}
addEventListener("popstate", () => {
  if (!examLocked) return;
  history.pushState({ exam: 1 }, "");
  toast("📝 Provet pågår – lämna in det först");
});
// Stängs eller laddas appen om medan AI:n rättar fortsätter rättningen nästa gång (i stället för att räknas som misslyckad)
let examUnloading = false, examUnloadT = null;
function examLeaving() { examUnloading = true; clearTimeout(examUnloadT); examUnloadT = setTimeout(() => { examUnloading = false; }, 4000); }
addEventListener("beforeunload", e => {
  if (examLocked) { e.preventDefault(); e.returnValue = ""; return; }
  examLeaving();
});
addEventListener("pagehide", examLeaving);
addEventListener("pageshow", () => { examUnloading = false; });
// Lämnar du provfönstret (byter app eller flik) syns det i resultatet – som på riktiga digitala prov
document.addEventListener("visibilitychange", () => {
  if (!examLocked || !document.hidden) return;
  const ex = examLive || examCur();
  if (!ex || ex.status !== "running") return;
  ex.left = (ex.left || 0) + 1; examSaveCur(ex);
  setTimeout(() => examLeftBanner(ex.left), 300);
});
function examLeftBanner(n) {
  const w = document.getElementById("exrWarn");
  if (!w) return;
  w.classList.remove("hidden");
  w.textContent = `⚠ Du har lämnat provfönstret ${n} ${n === 1 ? "gång" : "gånger"}. Det syns i resultatet – på ett riktigt prov ser läraren det.`;
  playClass(w, "shake");
}
(function guardRender() {
  const orig = render;
  render = function (tpl, name) {
    if (examLocked && !/^(exam|login)/.test(String(name))) {
      toast("📝 Provet pågår – lämna in det först");
      // Tillbaka till provet (t.ex. efter en inloggning mitt i provet)
      setTimeout(() => { if (examLocked && !/^exam/.test(currentView)) showExamRun(); }, 0);
      throw new Error("Provet pågår – appen är låst tills provet är inlämnat");
    }
    return orig(tpl, name);
  };
  // Startsidan under provet = provet
  const home = showHome;
  showHome = function (...a) { if (examLocked) return showExamRun(); return home(...a); };
})();

// =====================================================================
//  1. Inställningar före provet
// =====================================================================
function showExamSetup(scope = { kind: "cfg" }, back = null) {
  const info = examScopeInfo(scope), prefs = examPrefs();
  titleEl.textContent = "Provläge";
  goBack = back || (scope.kind === "deck" ? () => showKortlek(scope.id) : showHome);
  reopen = () => showExamSetup(scope, back);
  render("tpl-exam-setup", "exam-setup");
  if (typeof klPaint === "function") klPaint($("#exHero"), info.color);
  $("#exIcon").innerHTML = EXAM_ICON;
  $("#exTitle").textContent = info.name;
  $("#exKicker").textContent = "PROVLÄGE · " + info.what.toUpperCase();
  // Underlaget
  const deckOnlyRow = $("#exDeckOnlyRow"), deckOnly = $("#exDeckOnly");
  deckOnlyRow.classList.toggle("hidden", !info.deckOnly.length);
  deckOnly.checked = !!prefs.deckOnly;
  $("#exDeckOnlyN").textContent = `(${info.deckOnly.length} kort)`;
  const count = () => info.cards.length + (deckOnly.checked && info.deckOnly.length ? info.deckOnly.length : 0);
  const drawCount = () => {
    const n = count();
    $("#exScope").textContent = scope.kind === "deck"
      ? `${n} kort i ${info.name}${klChildren(scope.id).length ? " med underkortlekar" : ""}`
      : `${n} kort i ${info.name}`;
    $("#exStartSub").textContent = n < 3 ? "Lägg till minst 3 kort först" : !aiEnabled() ? ktFree() ? "🔒 Ingår i Basic" : "Provläget behöver AI:n" : `${EXAM_LENS.find(l => l.id === prefs.len).time} min · ${n} kort som underlag`;
    $("#exStart").disabled = n < 3 || !aiEnabled();
  };
  $("#exStart").after(ktLeftNote("prov"));
  const savePrefs = () => { const { focus, ...keep } = prefs; save(lsKey("examPrefs"), keep); };
  deckOnly.onchange = () => { prefs.deckOnly = deckOnly.checked; savePrefs(); drawCount(); };
  // Längd och innehåll
  const opts = (box, list, key) => {
    box.innerHTML = "";
    list.forEach((o, i) => {
      const b = el("button", "pv-opt" + (prefs[key] === o.id ? " on" : "")); b.type = "button";
      b.style.setProperty("--i", i);
      b.append(el("span", "pv-opt-ic", o.icon), el("b", "", o.name), el("small", "", key === "len" ? `≈ ${o.time} min · ${o.desc}` : o.desc));
      b.onclick = () => {
        prefs[key] = o.id;
        if (key === "focus") prefs.focusBy = { ...(prefs.focusBy || {}), [examScopeKey(scope)]: o.id };
        const { focus, ...keep } = prefs; save(lsKey("examPrefs"), keep);
        opts(box, list, key); drawCount(); playClass(box.querySelector(".on"), "pop");
      };
      box.append(b);
    });
  };
  const focusList = examFocusList(), sk = examScopeKey(scope);
  prefs.focus = prefs.focusBy?.[sk] || examDefaultFocus(info.kind);
  if (!focusList.some(f => f.id === prefs.focus)) prefs.focus = "mixed";
  opts($("#exLens"), EXAM_LENS, "len");
  opts($("#exFocus"), focusList, "focus");
  // Egna önskemål om provet (sparas per kortlek/konfig)
  const wish = $("#exWish");
  wish.value = prefs.wishBy?.[sk] || "";
  wish.oninput = () => { prefs.wishBy = { ...(prefs.wishBy || {}), [sk]: wish.value.slice(0, 600) }; savePrefs(); };
  const ideas = isLanguage()
    ? ["Ett samtal jag ska skriva svar i", "Mest lucktexter", "En läsförståelse med frågor", "Bara översättningar"]
    : ["Ett case som jag kan lösa", "Bara räkneuppgifter", "Mest långa resonemangsfrågor", "Som ett nationellt prov"];
  for (const t of ideas) {
    const c = el("button", "chip pv-wish-chip", "＋ " + t); c.type = "button";
    c.onclick = () => { wish.value = wish.value.trim() ? wish.value.trim() + ". " + t : t; wish.oninput(); wish.focus(); };
    $("#exWishChips").append(c);
  }
  // Bedömningskriterier (sparas per kortlek/konfig) – klistra in, från fil eller fota
  const crit = $("#exCrit"), critN = $("#exCritN");
  crit.value = prefs.critBy?.[sk] || "";
  const critUpd = () => {
    const n = crit.value.trim().length;
    critN.textContent = n ? `✓ ${n.toLocaleString("sv-SE")} tecken – används när provet skrivs och rättas` : "";
    critN.classList.toggle("on", !!n);
    $("#exCritClear").classList.toggle("hidden", !n);
  };
  crit.oninput = () => { prefs.critBy = { ...(prefs.critBy || {}), [sk]: crit.value.slice(0, 8000) }; savePrefs(); critUpd(); };
  const critSet = t => { crit.value = (crit.value.trim() ? crit.value.trim() + "\n\n" : "") + String(t || "").trim(); crit.oninput(); playClass(crit, "pop"); };
  $("#exCritPaste").onclick = async () => { try { const t = await navigator.clipboard.readText(); if (t) critSet(t); else toast("Urklippet är tomt"); } catch { crit.focus(); toast("Tryck och håll i rutan och välj Klistra in"); } };
  const critRead = async f => {
    if (!f) return;
    critN.textContent = "Läser " + (f.name || "bilden") + "…";
    try {
      let t = "";
      const ext = (f.name || "").toLowerCase().split(".").pop();
      if (/^image\//.test(f.type) || f.type === "application/pdf" || ext === "pdf") {
        if (!aiEnabled()) throw new Error("Att läsa bilder och PDF:er behöver AI:n");
        t = await photoOcr([f]);
      } else if (ext === "docx" && typeof ibDocx === "function") t = await ibDocx(await f.arrayBuffer());
      else t = await f.text();
      if (!t.trim()) throw new Error("Hittade ingen text");
      critSet(t.slice(0, 8000));
    } catch (e) { toast("⚠ " + (e.message || e)); critUpd(); }
  };
  $("#exCritFile").onclick = () => $("#exCritIn").click();
  $("#exCritPhoto").onclick = () => $("#exCritCam").click();
  $("#exCritIn").onchange = e => { critRead(e.target.files[0]); e.target.value = ""; };
  $("#exCritCam").onchange = e => { critRead(e.target.files[0]); e.target.value = ""; };
  $("#exCritClear").onclick = () => { crit.value = ""; crit.oninput(); };
  critUpd();
  const timed = $("#exTimed");
  timed.checked = prefs.timed !== false;
  timed.onchange = () => { prefs.timed = timed.checked; savePrefs(); };
  drawCount();
  if (!aiEnabled()) $("#exNoAi").classList.remove("hidden");
  $("#exStart").onclick = () => {
    const material = [...info.cards, ...(deckOnly.checked ? info.deckOnly : [])];
    if (material.length < 3) { toast("Lägg till minst 3 kort först"); return; }
    if (!aiEnabled()) { aiStop("Provläget behöver AI:n – logga in eller fyll i AI-koppling under ⚙", "Provläget"); return; }
    examGenerate({ scope, info, material, len: prefs.len, focus: prefs.focus, timed: timed.checked, back, wish: wish.value.trim().slice(0, 600), criteria: crit.value.trim().slice(0, 8000) });
  };
  // Tidigare prov
  const hist = examHist().filter(h => scope.kind === "deck" ? h.scope?.kind === "deck" && h.scope.id === scope.id : true).slice(0, 12);
  const hb = $("#exHist");
  $("#exHistHead").classList.toggle("hidden", !hist.length);
  for (const h of hist) {
    const row = el("button", "pv-hrow"); row.type = "button";
    const g = el("span", "pv-grade-chip g-" + h.grade, h.grade);
    const tx = el("span", "pv-hrow-tx");
    tx.append(el("b", "", h.title), el("small", "", `${new Date(h.at).toLocaleDateString("sv-SE", { day: "numeric", month: "short" })} · ${examFmt(h.points)}/${examFmt(h.max)} p · ${(EXAM_LENS.find(l => l.id === h.len) || {}).name || ""}${h.graded === false ? " · ej färdigrättat" : ""}`));
    row.append(g, tx, el("span", "pv-hrow-go", "›"));
    row.onclick = () => { const full = examFullAll()[h.id]; if (full) showExamResult(full); else toast("Hela provet finns bara på enheten där du skrev det"); };
    hb.append(row);
  }
  // Pågår ett prov redan (t.ex. ej startat)? Fortsätt det
  const cur = examCur();
  if (cur && cur.status === "cover") {
    const r = el("button", "pv-resume"); r.type = "button";
    r.append(el("b", "", "📝 Du har ett prov som väntar"), el("small", "", cur.title + " – tryck för att se det"));
    r.onclick = () => showExamCover(cur);
    $("#exStart").before(r);
  }
}

// =====================================================================
//  2. AI:n skriver provet
// =====================================================================
async function examGenerate(o) {
  titleEl.textContent = "Provläge";
  goBack = () => showExamSetup(o.scope, o.back);
  reopen = goBack;
  render("tpl-exam-gen", "exam-gen");
  if (typeof klPaint === "function") klPaint($("#exgBox"), o.info.color);
  $("#exgIcon").innerHTML = EXAM_ICON;
  $("#exgHead").textContent = `${mName()} skriver ditt prov…`;
  const sample = shuffle(o.material).slice(0, 150);
  // Ungefär hur lång tid AI:n behöver (längre prov = mer text att skriva)
  const T = { short: 40000, medium: 70000, long: 110000 }[o.len] || 70000;
  $("#exgWait").textContent = { short: "Det brukar ta under en minut.", medium: "Det brukar ta ungefär en minut.", long: "Ett långt prov tar ett par minuter att skriva." }[o.len] || "";
  const steps = [
    [0, `Läser igenom ${sample.length} kort`], [0.06, "Väljer ut det viktigaste"], [0.15, "Skriver frågor och svarsalternativ"],
    [0.38, o.wish ? "Anpassar provet efter din önskan" : isLanguage() ? "Skriver texter och lucktexter" : "Hittar på case och resonemangsfrågor"], [0.62, o.criteria ? "Sätter poäng efter dina bedömningskriterier" : "Sätter poäng (E/C/A) och betygsgränser"], [0.85, "Läser igenom provet en gång till"]
  ].map(([f, t]) => [Math.round(f * T), t]);
  const list = $("#exgSteps");
  const rows = steps.map(([, t]) => { const r = el("li", "", t); list.append(r); return r; });
  const timers = steps.map(([ms], i) => setTimeout(() => {
    if (!alive(list)) return;
    rows.forEach((r, j) => { r.classList.toggle("done", j < i); r.classList.toggle("now", j === i); });
  }, ms));
  let cancelled = false;
  $("#exgCancel").onclick = () => { cancelled = true; timers.forEach(clearTimeout); showExamSetup(o.scope, o.back); };
  const t0 = Date.now(), clock = setInterval(() => { if (!alive(list)) return clearInterval(clock); $("#exgTime").textContent = `${Math.round((Date.now() - t0) / 1000)} s`; }, 1000);
  try {
    const r = await examAi({
      mode: "examGen", job: aiJob("prov", true), cfg: aiCfgPayload(), length: o.len, focus: o.focus, kind: o.info.kind, title: o.info.name, wish: o.wish || "", criteria: o.criteria || "",
      cards: sample.map((c, i) => ({ i, f: c.sv, b: c.es }))
    }, 240000);
    clearInterval(clock); timers.forEach(clearTimeout);
    if (cancelled) return;
    const ex = examNormalize(r.exam, { ...o, material: sample });
    if (o.criteria) ex.criteria = o.criteria;
    if (ex.qs.length < 2) throw new Error("AI:n skrev ett prov som inte gick att läsa – försök igen");
    // Ett prov som redan pågår skrivs aldrig över
    if (examCur()?.status === "running") return;
    examSaveCur(ex);
    if (currentView !== "exam-gen") { toast("📝 Ditt prov är klart – du hittar det under Provläge"); return; }
    rows.forEach(r2 => { r2.classList.add("done"); r2.classList.remove("now"); });
    setTimeout(() => { if (currentView === "exam-gen") showExamCover(ex); }, 500);
  } catch (e) {
    clearInterval(clock); timers.forEach(clearTimeout);
    if (cancelled || currentView !== "exam-gen") return;
    $("#exgErr").classList.remove("hidden");
    $("#exgHead").textContent = "Hoppsan – det blev inget prov";
    $("#exgErrText").textContent = String(e.message || e);
    $("#exgBusy").classList.add("hidden");
    $("#exgRetry").classList.toggle("hidden", e.code === "limit");   // veckans prov är slut: att försöka igen hjälper inte
    $("#exgRetry").onclick = () => examGenerate(o);
  }
}

// =====================================================================
//  3. Provets framsida
// =====================================================================
function showExamCover(ex) {
  titleEl.textContent = "Provläge";
  goBack = () => showExamSetup(ex.scope);
  reopen = () => showExamCover(examCur() || ex);
  render("tpl-exam-cover", "exam-cover");
  if (typeof klPaint === "function") klPaint($("#excPaper"), ex.color);
  $("#excIcon").innerHTML = EXAM_ICON;
  $("#excTitle").textContent = ex.title;
  $("#excMeta").textContent = `${ex.cfgName} · ${(ex.scopeWhat === "Hela ämnet" || ex.scopeWhat === "Hela konfigen") ? "alla kort" : ex.scopeName} · ${new Date(ex.createdAt).toLocaleDateString("sv-SE", { day: "numeric", month: "long", year: "numeric" })}`;
  const total = examPtsSum(ex.max);
  const facts = $("#excFacts");
  for (const [v, l] of [[ex.qs.length, "frågor"], [examFmt(total), "poäng"], [ex.timed ? ex.minutes + " min" : "Fri tid", "skrivtid"]]) {
    const f = el("div", "exc-fact"); f.append(el("b", "", String(v)), el("small", "", l)); facts.append(f);
  }
  $("#excLevels").textContent = `E-, C- och A-poäng: ${examPtsTxt(ex.max)}`;
  if (ex.intro) $("#excIntro").textContent = ex.intro; else $("#excIntro").remove();
  const parts = $("#excParts");
  ex.parts.forEach((p, i) => {
    const pts = { e: 0, c: 0, a: 0 };
    for (const id of p.qs) { const q = ex.qs.find(x => x.id === id); for (const k of ["e", "c", "a"]) pts[k] += q.pts[k] || 0; }
    const row = el("li", ""); row.style.setProperty("--i", i);
    row.append(el("b", "", p.title), el("small", "", `${p.qs.length} ${p.qs.length === 1 ? "fråga" : "frågor"} · ${examFmt(examPtsSum(pts))} p`));
    parts.append(row);
  });
  // Betygsgränser
  const lim = $("#excLimits");
  for (const L of examLimits(ex.max)) lim.append(examLimitEl(L, false));
  $("#excStartSub").textContent = ex.timed ? `Tiden startar när du trycker – ${ex.minutes} minuter` : "Ingen tidsgräns – ta den tid du behöver";
  $("#excStart").onclick = () => {
    const cur = examCur() || ex;
    cur.status = "running"; cur.startedAt = Date.now(); cur.endsAt = cur.timed ? Date.now() + cur.minutes * 60000 : null; cur.cur = 0;
    examSaveCur(cur);
    // Helskärm, som på ett riktigt digitalt prov (går det inte gör det inget)
    examWasFull = !!document.fullscreenElement;
    if (!examWasFull) examFullscreen(true);
    examLock(true);
    showExamRun();
  };
  $("#excCancel").onclick = async () => {
    const yes = await confirmDialog({ title: "Slänga provet?", icon: "🗑️", ok: "Ja, släng", cancel: "Nej", danger: true,
      text: "Provet har inte börjat än. Du kan alltid skriva ett nytt." });
    if (!yes) return;
    examClearCur(); showExamSetup(ex.scope);
  };
}

// =====================================================================
//  4. Provet (låst)
// =====================================================================
function showExamRun() {
  const ex = examCur();
  if (!ex || ex.status !== "running") { examLock(false); return showHome(); }
  if (!examLocked) examLock(true);
  titleEl.textContent = ex.title;
  goBack = null; reopen = showExamRun;
  render("tpl-exam-run", "exam-run");
  examLive = ex;
  const nav = $("#exrNav"), page = $("#exrQ");
  if (typeof klPaint === "function") klPaint($(".exr"), ex.color);
  $("#exrTitle").textContent = ex.title;
  $("#exrMeta").textContent = `${ex.qs.length} frågor · ${examFmt(examPtsSum(ex.max))} p`;
  if (ex.left) examLeftBanner(ex.left);
  let saveT = null, lastInput = null;
  const saveSoon = () => { clearTimeout(saveT); saveT = setTimeout(() => { if (ex.status !== "running") return; examSaveCur(ex); flash("✓ Sparat"); }, 250); };
  const flash = t => { const s = $("#exrSaved"); if (!s) return; s.textContent = t; playClass(s, "pop-in"); };

  // ---------- Frågelistan ----------
  function drawNav() {
    nav.innerHTML = "";
    ex.parts.forEach((p, pi) => {
      const grp = el("div", "exr-ngrp");
      grp.append(el("small", "", "ABCDEFG"[pi] || String(pi + 1)));
      for (const id of p.qs) {
        const i = ex.qs.findIndex(q => q.id === id), q = ex.qs[i], a = ex.answers[id];
        const b = el("button", "exr-nq" + (examComplete(q, a) ? " done" : examAnswered(q, a) ? " half" : "") + (ex.flags[id] ? " flag" : "") + (ex.cur === i ? " on" : ""));
        b.type = "button"; b.textContent = String(i + 1);
        b.title = `Fråga ${i + 1}: ${EXAM_TYPE[q.type]} · ${examFmt(examPtsSum(q.pts))} p` + (ex.flags[id] ? " · markerad" : "");
        b.onclick = () => go(i);
        grp.append(b);
      }
      nav.append(grp);
    });
    const ov = el("button", "exr-nq ov" + (ex.cur === -1 ? " on" : ""), "✓"); ov.type = "button"; ov.title = "Översikt och lämna in";
    ov.onclick = () => go(-1);
    nav.append(ov);
    const answered = ex.qs.filter(q => examComplete(q, ex.answers[q.id])).length;
    $("#exrProg").style.width = Math.round(100 * answered / ex.qs.length) + "%";
    $("#exrCount").textContent = `${answered}/${ex.qs.length} besvarade`;
    // Håll den aktuella frågan synlig i listan (bara listan scrollar, inte sidan)
    const on = nav.querySelector(".on");
    if (on && nav.scrollWidth > nav.clientWidth + 4) nav.scrollLeft = on.offsetLeft - (nav.clientWidth - on.offsetWidth) / 2;
  }
  function go(i) { ex.cur = i; saveSoon(); draw(); }
  function draw() {
    drawNav();
    page.innerHTML = "";
    if (ex.cur === -1) return drawOverview();
    const q = ex.qs[ex.cur];
    if (!q) { ex.cur = 0; return draw(); }
    const part = ex.parts[q.part];
    const head = el("div", "exr-part");
    head.append(el("b", "", part.title));
    if (part.intro) head.append(el("small", "", part.intro));
    page.append(head);
    if (part.text) {
      const t = el("details", "exr-text"); t.open = true;
      t.append(el("summary", "", isLanguage() && !/fall|case/i.test(part.title) ? "📄 Text" : "📄 Fallbeskrivning"));
      const body = el("div", "exr-text-body"); body.textContent = part.text; t.append(body);
      page.append(t);
    }
    const card = el("div", "exr-card");
    const top = el("div", "exr-qtop");
    top.append(el("b", "exr-qn", `Fråga ${ex.cur + 1}`), el("span", "exr-type", EXAM_TYPE[q.type]),
      el("span", "exr-pts", `${examFmt(examPtsSum(q.pts))} p`), el("span", "exr-lvl", examPtsTxt(q.pts)));
    top.querySelector(".exr-lvl").title = "E-, C- och A-poäng";
    card.append(top, el("div", "exr-qtext", q.q));
    card.append(examInput(q, ex.answers[q.id], v => { ex.answers[q.id] = v; saveSoon(); drawNav(); }, el2 => { lastInput = el2; }));
    page.append(card);
    playClass(card, "pop-in");
    // Föregående / markera / nästa
    $("#exrPrev").disabled = ex.cur <= 0;
    $("#exrNext").textContent = ex.cur >= ex.qs.length - 1 ? "Översikt →" : "Nästa →";
    $("#exrFlag").classList.toggle("on", !!ex.flags[q.id]);
    $("#exrFlag").textContent = ex.flags[q.id] ? "🚩 Markerad" : "🚩 Markera";
    $(".exr-foot").classList.remove("hidden");
    acc.classList.toggle("hidden", !chars.length || !EXAM_TEXT_TYPES.has(q.type));
    view.scrollTop = 0; page.scrollTop = 0;
  }
  function drawOverview() {
    $(".exr-foot").classList.add("hidden");
    acc.classList.add("hidden");
    const box = el("div", "exr-over");
    const missing = ex.qs.filter(q => !examComplete(q, ex.answers[q.id])), flagged = ex.qs.filter(q => ex.flags[q.id]);
    box.append(el("h2", "", "Översikt"), el("p", "muted", missing.length ? `${missing.length} ${missing.length === 1 ? "fråga är" : "frågor är"} inte helt besvarade.` : "Alla frågor är besvarade. Bra jobbat!"));
    ex.parts.forEach(p => {
      box.append(el("h3", "", p.title));
      const g = el("div", "exr-ogrid");
      for (const id of p.qs) {
        const i = ex.qs.findIndex(q => q.id === id), q = ex.qs[i], a = ex.answers[id];
        const b = el("button", "exr-orow" + (examComplete(q, a) ? " done" : examAnswered(q, a) ? " half" : ""));
        b.type = "button";
        b.append(el("b", "", String(i + 1)), el("span", "", q.q.length > 70 ? q.q.slice(0, 68) + "…" : q.q),
          el("small", "", (ex.flags[id] ? "🚩 " : "") + (examComplete(q, a) ? "Besvarad" : examAnswered(q, a) ? "Påbörjad" : "Obesvarad")));
        b.onclick = () => go(i);
        g.append(b);
      }
      box.append(g);
    });
    if (flagged.length) box.append(el("p", "exr-flagnote", `🚩 Du har markerat ${flagged.length} ${flagged.length === 1 ? "fråga" : "frågor"} att titta på igen.`));
    const sub = el("button", "exr-bigsubmit", "📤 Lämna in provet"); sub.type = "button";
    sub.onclick = () => examSubmit(false);
    box.append(sub);
    page.append(box);
    view.scrollTop = 0;
  }
  $("#exrPrev").onclick = () => { if (ex.cur > 0) go(ex.cur - 1); };
  $("#exrNext").onclick = () => go(ex.cur >= ex.qs.length - 1 ? -1 : ex.cur + 1);
  $("#exrFlag").onclick = () => { const q = ex.qs[ex.cur]; if (!q) return; ex.flags[q.id] = !ex.flags[q.id]; saveSoon(); draw(); };
  $("#exrSubmit").onclick = () => go(-1);
  // Accenter för språkprov: knapparna skriver i den ruta du senast var i
  const acc = $("#exrAccents"), chars = isLanguage() ? langInfo().accents.split(" ").filter(Boolean) : [];
  acc.classList.toggle("hidden", !chars.length);
  for (const ch of chars) {
    const b = el("button", "", ch); b.type = "button";
    b.onmousedown = e => e.preventDefault();
    b.onclick = () => {
      const inp = lastInput && alive(lastInput) ? lastInput : null;
      if (!inp) { toast("Klicka i en svarsruta först"); return; }
      const s = inp.selectionStart ?? inp.value.length, e2 = inp.selectionEnd ?? s;
      inp.value = inp.value.slice(0, s) + ch + inp.value.slice(e2);
      inp.focus(); inp.setSelectionRange(s + 1, s + 1);
      inp.dispatchEvent(new Event("input", { bubbles: true }));
    };
    acc.append(b);
  }
  // Tiden
  const timer = $("#exrTimer");
  clearInterval(examTick);
  const tick = () => {
    if (!alive(timer)) { clearInterval(examTick); return; }
    if (!ex.endsAt) { timer.textContent = `⏱ ${Math.floor((Date.now() - ex.startedAt) / 60000)} min`; return; }
    const left = Math.max(0, ex.endsAt - Date.now()), m = Math.floor(left / 60000), s = Math.floor(left / 1000) % 60;
    timer.textContent = `⏱ ${m}:${String(s).padStart(2, "0")}`;
    timer.classList.toggle("warn", left < 5 * 60000);
    timer.classList.toggle("alarm", left < 60000);
    if (left < 5 * 60000 && !ex.warned5) { ex.warned5 = true; toast("⏱ 5 minuter kvar!"); }
    if (left <= 0) { clearInterval(examTick); toast("⏱ Tiden är slut – provet lämnas in"); examSubmit(true); }
  };
  tick();
  examTick = setInterval(tick, 1000);
  document.onkeydown = e => {
    if (e.target.closest("input, textarea, select")) return;
    if (e.key === "ArrowRight") $("#exrNext").click();
    if (e.key === "ArrowLeft") $("#exrPrev").click();
  };
  draw();
}

// Ordbanken i en lucktext: dra ett ord till en lucka, eller tryck på ordet så hamnar det i den lucka som är vald
// (den blå) – sen hoppar markeringen till nästa tomma lucka. Det går fortfarande att skriva själv.
function examWordBank(words, blanks) {
  const bk = el("div", "exr-bank");
  bk.append(el("small", "", "Ordbank – dra ett ord till en lucka, eller tryck på det:"));
  let target = blanks.find(b => !b.value.trim()) || blanks[0] || null, chosen = false;   // chosen = du har själv tryckt på luckan
  const mark = () => {
    blanks.forEach(b => b.classList.toggle("target", b === target));
    const used = blanks.map(b => b.value.trim().toLowerCase()).filter(Boolean);
    chips.forEach(c => c.classList.toggle("used", used.includes(c.dataset.w.toLowerCase())));
  };
  const nextEmpty = from => {
    const i = Math.max(0, blanks.indexOf(from));
    return [...blanks.slice(i + 1), ...blanks.slice(0, i + 1)].find(b => !b.value.trim()) || null;
  };
  const fill = (inp, w) => {
    inp.value = w;
    inp.dispatchEvent(new Event("input", { bubbles: true }));
    playClass(inp, "pop");
    target = blanks.find(b => !b.value.trim()) || inp; chosen = false;   // nästa: första tomma luckan
    mark();
  };
  const pick = () => chosen ? target : target && !target.value.trim() ? target : nextEmpty(target) || target;
  blanks.forEach(b => {
    b.addEventListener("focus", () => { target = b; chosen = true; mark(); });
    b.addEventListener("input", mark);
  });
  const chips = words.map(w => {
    const c = el("button", "exr-chip", w); c.type = "button"; c.dataset.w = w;
    c.title = "Dra till en lucka eller tryck för att fylla i";
    let drag = null, sx = 0, sy = 0, over = null;
    const blankAt = (x, y) => document.elementFromPoint(x, y)?.closest?.(".exr-blank");
    c.addEventListener("pointerdown", e => {
      if (e.button > 0) return;
      sx = e.clientX; sy = e.clientY; drag = null;
      c.setPointerCapture(e.pointerId);
    });
    c.addEventListener("pointermove", e => {
      if (!c.hasPointerCapture(e.pointerId)) return;
      if (!drag && Math.hypot(e.clientX - sx, e.clientY - sy) < 6) return;
      if (!drag) {
        drag = el("span", "exr-ghost", w);
        document.body.append(drag);
        c.classList.add("dragging");
      }
      drag.style.left = e.clientX + "px"; drag.style.top = e.clientY + "px";
      drag.style.visibility = "hidden";
      const b = blankAt(e.clientX, e.clientY);
      drag.style.visibility = "";
      if (b !== over) { over?.classList.remove("drop-over"); over = b; over?.classList.add("drop-over"); }
    });
    const end = e => {
      if (!c.hasPointerCapture(e.pointerId)) return;
      c.releasePointerCapture(e.pointerId);
      over?.classList.remove("drop-over");
      if (drag) {
        drag.remove(); drag = null; c.classList.remove("dragging");
        if (e.type === "pointerup" && over) fill(over, w);
      } else if (e.type === "pointerup") {
        // Tryck: fyll i den valda luckan (eller nästa tomma)
        const inp = pick();
        if (inp) fill(inp, w);
      }
      over = null;
    };
    c.addEventListener("pointerup", end);
    c.addEventListener("pointercancel", end);
    c.onclick = e => e.preventDefault();
    c.onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); const inp = pick(); if (inp) fill(inp, w); } };
    return c;
  });
  bk.append(...chips);
  mark();
  return bk;
}

// Svarsfältet för en fråga
function examInput(q, val, set, onFocus) {
  const box = el("div", "exr-ans t-" + q.type);
  const track = inp => { inp.addEventListener("focus", () => onFocus(inp)); return inp; };
  if (q.type === "mc" || q.type === "multi") {
    const multi = q.type === "multi", sel = new Set(multi ? (Array.isArray(val) ? val : []) : val == null ? [] : [val]);
    if (multi && !/alla som|markera alla|flera rätt/i.test(q.q)) box.append(el("small", "exr-hint", "Markera alla som stämmer."));
    q.options.forEach((o, i) => {
      const b = el("button", "exr-opt" + (sel.has(i) ? " on" : "")); b.type = "button";
      b.setAttribute("role", multi ? "checkbox" : "radio"); b.setAttribute("aria-checked", sel.has(i));
      b.append(el("span", "exr-key" + (multi ? " sq" : ""), multi ? (sel.has(i) ? "✓" : "") : "ABCDEFG"[i]), el("span", "", o));
      b.onclick = () => {
        if (multi) { sel.has(i) ? sel.delete(i) : sel.add(i); set([...sel].sort()); }
        else { sel.clear(); sel.add(i); set(i); }
        box.querySelectorAll(".exr-opt").forEach((x, j) => {
          x.classList.toggle("on", sel.has(j)); x.setAttribute("aria-checked", sel.has(j));
          if (multi) x.querySelector(".exr-key").textContent = sel.has(j) ? "✓" : "";
        });
        playClass(b, "pop");
      };
      box.append(b);
    });
  } else if (q.type === "tf") {
    const row = el("div", "exr-tf");
    for (const [v, t] of [[true, "✓ Sant"], [false, "✗ Falskt"]]) {
      const b = el("button", "exr-tfb " + (v ? "yes" : "no") + (val === v ? " on" : ""), t); b.type = "button";
      b.onclick = () => { set(v); row.querySelectorAll(".exr-tfb").forEach(x => x.classList.toggle("on", x === b)); playClass(b, "pop"); };
      row.append(b);
    }
    box.append(row);
  } else if (q.type === "match") {
    const cur = Array.isArray(val) ? [...val] : q.pairs.map(() => null);
    q.pairs.forEach((p, i) => {
      const row = el("label", "exr-mrow");
      const s = el("select", "");
      s.append(new Option("Välj…", ""));
      for (const j of q.order) s.append(new Option(q.pairs[j][1], String(j)));
      s.value = cur[i] == null ? "" : String(cur[i]);
      s.onchange = () => { cur[i] = s.value === "" ? null : Number(s.value); row.classList.toggle("set", s.value !== ""); set([...cur]); };
      row.classList.toggle("set", cur[i] != null);
      row.append(el("b", "", p[0]), el("span", "exr-arrow", "→"), s);
      box.append(row);
    });
  } else if (q.type === "cloze") {
    const cur = Array.isArray(val) ? [...val] : q.blanks.map(() => "");
    const p = el("div", "exr-cloze");
    String(q.text).split(/_{3,}/).forEach((chunk, i, arr) => {
      p.append(document.createTextNode(chunk));
      if (i < arr.length - 1) {
        const inp = track(el("input", "exr-blank"));
        inp.type = "text"; inp.value = cur[i] || ""; inp.setAttribute("autocapitalize", "off"); inp.spellcheck = false;
        inp.setAttribute("aria-label", `Lucka ${i + 1}`); inp.placeholder = String(i + 1);
        inp.style.width = Math.max(5, (inp.value.length || 6) + 2) + "ch";
        inp.oninput = () => { cur[i] = inp.value; inp.style.width = Math.max(5, inp.value.length + 2) + "ch"; set([...cur]); };
        p.append(inp);
      }
    });
    box.append(p);
    if (q.bank) box.append(examWordBank(q.bank, [...p.querySelectorAll(".exr-blank")]));
  } else {
    // Text: kortsvar, översättning, beräkning, längre svar
    if (q.type === "translate") box.append(el("div", "exr-source", q.source));
    const long = q.type === "long" || q.type === "translate" || q.type === "calc";
    const inp = track(el(long ? "textarea" : "input", "exr-text-in"));
    if (!long) inp.type = "text";
    inp.value = val || ""; inp.spellcheck = q.type === "long" && !isLanguage();
    inp.setAttribute("autocapitalize", "off");
    if (long) inp.rows = q.type === "long" ? (q.words && q.words[1] > 120 ? 10 : 6) : 3;
    inp.placeholder = q.type === "calc" ? "Skriv svaret och visa hur du räknade…" : q.type === "translate" ? "Skriv din översättning…" : q.type === "long" ? "Skriv ditt svar…" : "Ditt svar";
    const wc = el("small", "exr-wc");
    const count = () => {
      if (q.type !== "long") return;
      const n = (inp.value.trim().match(/\S+/g) || []).length;
      wc.textContent = q.words ? `${n} ord (ca ${q.words[0]}–${q.words[1]})` : `${n} ord`;
      wc.classList.toggle("ok", !q.words || n >= q.words[0]);
    };
    inp.oninput = () => { set(inp.value); count(); };
    box.append(inp);
    if (q.type === "long") { box.append(wc); count(); }
    if (q.type === "calc" && q.unit) box.append(el("small", "exr-hint", `Svara i ${q.unit}.`));
  }
  return box;
}

// =====================================================================
//  5. Lämna in och rätta
// =====================================================================
async function examSubmit(auto) {
  // Det som visas just nu är det senaste (sparas med en kort fördröjning medan du skriver)
  const live = () => (examLive && examLive.status === "running" ? examLive : examCur());
  const ex = live();
  if (!ex || ex.status !== "running") return;
  examSaveCur(ex);
  if (!auto) {
    const missing = ex.qs.filter(q => !examComplete(q, ex.answers[q.id])).length;
    const yes = await confirmDialog({
      title: "Lämna in provet?", icon: "📤", ok: "Lämna in", cancel: "Fortsätt skriva",
      text: missing ? `${missing} ${missing === 1 ? "fråga är" : "frågor är"} inte helt besvarade. När provet är inlämnat går det inte att ändra svaren.`
        : "Alla frågor är besvarade. När provet är inlämnat går det inte att ändra svaren."
    });
    if (!yes) return;
  }
  const cur = live();
  if (!cur || cur.status !== "running") return;
  // Tiden tog slut medan "Lämna in?"-rutan var öppen: stäng den
  if (auto) document.querySelectorAll(".cdlg-bg .btn.secondary").forEach(b => b.click());
  cur.status = "grading"; cur.submittedAt = Date.now(); cur.auto = !!auto;
  examSaveCur(cur);
  examLock(false);
  showExamGrading(cur);
}
async function showExamGrading(ex) {
  titleEl.textContent = "Provläge";
  goBack = showHome; reopen = () => showExamGrading(ex);
  render("tpl-exam-grading", "exam-grading");
  if (typeof klPaint === "function") klPaint($("#exgrBox"), ex.color);
  const fig = $("#exgrFig");
  if (typeof mascotEl === "function") fig.append(mascotEl("think", "exgr-owl"));
  // Det som går att rätta direkt
  const auto = {};
  let autoPts = 0, autoMax = 0;
  for (const q of ex.qs) {
    const r = examAutoGrade(q, ex.answers[q.id], ex.lang);
    auto[q.id] = r;
    if (r.auto) { autoPts += examPtsSum(r.pts); autoMax += examPtsSum(q.pts); }
  }
  $("#exgrAuto").textContent = autoMax ? `Frågorna som rättas direkt är klara: ${examFmt(autoPts)} av ${examFmt(autoMax)} p. Nu läser ${mName()} dina skrivsvar och analyserar provet…` : `${mName()} läser dina svar och analyserar provet…`;
  if (ex.criteria) $("#exgrAuto").textContent += " Rättar mot dina bedömningskriterier.";
  let ai = null, err = null;
  try {
    ai = await examAi({
      mode: "examGrade", job: aiJob("provratt", true), cfg: aiCfgPayload(configs.find(c => c.id === ex.cfg) || cfg()), title: ex.title, criteria: ex.criteria || "",
      parts: ex.parts.map(p => ({ title: p.title, text: p.text || null })),
      questions: ex.qs.map(q => ({
        id: q.id, part: q.part, type: q.type, q: q.q + (q.type === "translate" ? `\n${q.source}` : "") + (q.type === "cloze" ? `\n${q.text}` : "") + (q.type === "match" ? "\n" + q.pairs.map(p => p[0]).join(", ") : ""),
        max: q.pts, answer: examAnswerText(q, ex.answers[q.id]) || "(inget svar)",
        correct: examCorrectText(q), auto: auto[q.id].auto ? auto[q.id].pts : null
      }))
    }, 180000);
  } catch (e) { err = e; }
  if (examUnloading) return;
  const done = examFinish(ex, auto, ai);
  if (err) toast("⚠ AI:n kunde inte rätta provet: " + (err.message || err));
  if (currentView === "exam-grading") showExamResult(done);
  else toast(`📝 Provet är rättat – betyg ${done.result.grade} (${examFmt(done.result.points)}/${examFmt(done.result.max)} p). Du hittar det under Provläge.`);
}
function examFinish(ex, auto, ai) {
  const got = { e: 0, c: 0, a: 0 }, perQ = {};
  const aiRes = new Map((Array.isArray(ai?.results) ? ai.results : []).map(r => [String(r.id), r]));
  for (const q of ex.qs) {
    const a = auto[q.id], r = aiRes.get(q.id);
    let pts, pending = false;
    if (a.auto) pts = a.pts;
    else if (r && r.pts) pts = { e: Math.min(q.pts.e || 0, examHalf(Number(r.pts.e) || 0)), c: Math.min(q.pts.c || 0, examHalf(Number(r.pts.c) || 0)), a: Math.min(q.pts.a || 0, examHalf(Number(r.pts.a) || 0)) };
    else if (r && r.points != null) pts = examScale(q.pts, Math.max(0, Math.min(1, Number(r.points) / examPtsSum(q.pts))));
    else { pts = { e: 0, c: 0, a: 0 }; pending = true; }   // AI:n har inte rättat den här frågan
    for (const k of ["e", "c", "a"]) { pts[k] = Math.max(0, pts[k] || 0); got[k] += pts[k]; }
    const sum = examPtsSum(pts), max = examPtsSum(q.pts);
    const verdict = pending ? "pending" : sum >= max ? "right" : sum > 0 ? "partial" : "wrong";
    perQ[q.id] = { pts, verdict, comment: r ? examStr(r.comment, 800) : "" };
  }
  const points = examPtsSum(got), max = examPtsSum(ex.max);
  ex.result = {
    got, points, max, pct: max ? points / max : 0, grade: examGradeOf(got, ex.max), perQ,
    graded: !Object.values(perQ).some(r => r.verdict === "pending"), analyzed: !!ai,
    summary: examStr(ai?.summary, 1500), strengths: (Array.isArray(ai?.strengths) ? ai.strengths : []).map(s => examStr(s, 200)).filter(Boolean).slice(0, 5),
    weak: (Array.isArray(ai?.weak) ? ai.weak : []).map(w => ({ area: examStr(w?.area ?? w, 120), advice: examStr(w?.advice, 400) })).filter(w => w.area).slice(0, 6)
  };
  ex.status = "done"; ex.doneAt = Date.now();
  // Spara: resultatlistan (synkas) och hela provet (på den här enheten)
  const hist = examHist().filter(h => h.id !== ex.id);
  hist.unshift({ id: ex.id, at: ex.submittedAt || Date.now(), title: ex.title, scope: ex.scope, len: ex.len, focus: ex.focus,
    points, max, grade: ex.result.grade, pct: Math.round(100 * ex.result.pct), graded: ex.result.graded });
  save(keyFor(ex.cfg, "examHist"), hist.slice(0, 40));
  const full = examFullAll();
  full[ex.id] = ex;
  const keys = Object.keys(full).sort((a, b) => (full[b].doneAt || 0) - (full[a].doneAt || 0));
  for (const k of keys.slice(8)) delete full[k];
  save(EXAM_FULL, full);
  if (examCur()?.id === ex.id) examClearCur();
  return ex;
}

// =====================================================================
//  6. Resultatet
// =====================================================================
function showExamResult(ex) {
  const R = ex.result;
  titleEl.textContent = "Provresultat";
  goBack = () => showExamSetup(ex.scope); reopen = () => showExamResult(examFullAll()[ex.id] || ex);
  render("tpl-exam-result", "exam-result");
  if (typeof klPaint === "function") klPaint($("#exsHero"), ex.color);
  const [g1, g2] = EXAM_GRADE_COLOR[R.grade] || EXAM_GRADE_COLOR.F;
  const badge = $("#exsGrade");
  badge.textContent = R.grade; badge.style.setProperty("--g1", g1); badge.style.setProperty("--g2", g2);
  playClass(badge, "bounce-in");
  sfx(R.grade === "F" ? "fail" : "complete", "AB".includes(R.grade) ? 1 : "CD".includes(R.grade) ? .75 : .55);
  $("#exsTitle").textContent = ex.title;
  $("#exsMeta").textContent = `${ex.cfgName} · ${new Date(ex.submittedAt || ex.doneAt).toLocaleString("sv-SE", { dateStyle: "medium", timeStyle: "short" })}` +
    (ex.startedAt && ex.submittedAt ? ` · ${Math.max(1, Math.round((ex.submittedAt - ex.startedAt) / 60000))} min` : "");
  $("#exsScore").textContent = `${examFmt(R.points)} av ${examFmt(R.max)} poäng`;
  $("#exsPct").textContent = `${Math.round(100 * R.pct)} %` + ` · ${examPtsTxt(R.got)} av ${examPtsTxt(ex.max)}`;
  setTimeout(() => { const f = $("#exsBar"); if (f) f.style.width = Math.round(100 * R.pct) + "%"; }, 120);
  const fig = $("#exsFig");
  if (typeof mascotEl === "function") fig.append(mascotEl("ABC".includes(R.grade) ? "celebrate" : R.grade === "F" ? "sad" : "happy", "exs-owl"));
  if ("ABC".includes(R.grade)) setTimeout(() => burst(badge, ["🎉", "⭐", "✨", "📝", "🏆"], 20), 400);
  const notes = [];
  if (!R.graded) notes.push("⚠ AI:n har inte rättat skrivsvaren än – betyget är preliminärt.");
  else if (R.analyzed === false) notes.push("⚠ AI:n kunde inte analysera provet – poängen och betyget är klara, men kommentarerna saknas.");
  if (ex.left) notes.push(`👀 Du lämnade provfönstret ${ex.left} ${ex.left === 1 ? "gång" : "gånger"}.`);
  if (ex.auto) notes.push("⏱ Tiden tog slut och provet lämnades in automatiskt.");
  if (notes.length) { const n = $("#exsNotes"); n.classList.remove("hidden"); notes.forEach(t => n.append(el("div", "", t))); }
  if (!R.graded || R.analyzed === false) {
    const b = el("button", "btn good", R.graded ? "🤖 Analysera provet igen" : "🤖 Rätta skrivsvaren igen"); b.type = "button";
    b.onclick = () => { ex.status = "grading"; showExamGrading(ex); };
    $("#exsNotes").append(b);
  }
  // AI:ns analys
  const an = $("#exsAnalysis");
  if (R.summary || R.strengths.length || R.weak.length) {
    const head = el("div", "exs-an-head");
    if (typeof owlHead === "function") head.append(owlHead("happy", "exs-an-owl"));
    head.append(el("b", "", `${mName()}s analys`));
    an.append(head);
    if (R.summary) an.append(el("p", "", R.summary));
    if (R.strengths.length) {
      const s = el("div", "exs-chips good"); s.append(el("small", "", "💪 Det här kan du"), ...R.strengths.map(t => el("span", "", t))); an.append(s);
    }
    if (R.weak.length) {
      const w = el("div", "exs-weak"); w.append(el("small", "", "🎯 Öva mer på"));
      for (const x of R.weak) { const r = el("div", "exs-wrow"); r.append(el("b", "", x.area)); if (x.advice) r.append(el("span", "", x.advice)); w.append(r); }
      an.append(w);
    }
  } else an.classList.add("hidden");
  // Öva på det du hade fel
  const wrongCards = examWrongCards(ex);
  const pr = $("#exsPractice");
  if (wrongCards.items.length) {
    pr.querySelector("small").textContent = `${wrongCards.items.length} kort som frågorna du missade bygger på`;
    pr.onclick = () => showPracticeMenu(wrongCards);
  } else pr.classList.add("hidden");
  // Poäng per del
  const parts = $("#exsParts");
  ex.parts.forEach((p, i) => {
    let g = 0, m = 0;
    for (const id of p.qs) { g += examPtsSum(R.perQ[id]?.pts); m += examPtsSum(ex.qs.find(q => q.id === id).pts); }
    const row = el("div", "exs-prow"); row.style.setProperty("--i", i);
    const bar = el("div", "exs-pbar"), fill = el("i"); bar.append(fill);
    row.append(el("b", "", p.title), el("span", "", `${examFmt(g)}/${examFmt(m)} p`), bar);
    parts.append(row);
    setTimeout(() => { fill.style.width = (m ? Math.round(100 * g / m) : 0) + "%"; }, 200 + i * 120);
  });
  // Betygsgränser
  const lim = $("#exsLimits");
  for (const L of examLimits(ex.max)) lim.append(examLimitEl(L, L.g === R.grade));
  // Genomgång fråga för fråga
  const list = $("#exsList");
  const filter = $("#exsFilter");
  const drawList = mode => {
    list.innerHTML = "";
    ex.qs.forEach((q, i) => {
      const r = R.perQ[q.id] || { pts: { e: 0, c: 0, a: 0 }, verdict: "wrong" };
      if (mode === "wrong" && r.verdict === "right") return;
      list.append(examReviewEl(ex, q, i, r));
    });
    if (!list.children.length) list.append(el("p", "muted", "Inga fel – allt var rätt! 🎉"));
  };
  filter.querySelectorAll("button").forEach(b => b.onclick = () => {
    filter.querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b));
    drawList(b.dataset.mode);
  });
  drawList("all");
  $("#exsNew").onclick = () => showExamSetup(ex.scope);
  $("#exsBack").onclick = () => ex.scope?.kind === "deck" && typeof klDeck === "function" && klDeck(ex.scope.id) ? showKortlek(ex.scope.id) : showHome();
}
// En fråga i genomgången: rätt/fel, ditt svar, facit och AI:ns kommentar (tryck för att fråga varför)
function examReviewEl(ex, q, i, r) {
  const a = ex.answers[q.id], v = r.verdict;
  const box = el("div", "exs-q v-" + v);
  box.style.setProperty("--i", Math.min(i, 12));
  const top = el("div", "exs-qtop");
  const mark = { right: "✓", partial: "◐", wrong: "✗", pending: "…" }[v];
  top.append(el("span", "exs-mark", mark), el("b", "", `Fråga ${i + 1}`), el("span", "exr-type", EXAM_TYPE[q.type]),
    el("span", "exs-qpts", `${examFmt(examPtsSum(r.pts))}/${examFmt(examPtsSum(q.pts))} p`));
  box.append(top, el("div", "exs-qtext", q.q));
  if (q.type === "translate") box.append(el("div", "exr-source small", q.source));
  if (q.type === "cloze") box.append(el("div", "exs-cloze", q.text.replace(/_{3,}/g, (_, k) => "___")));
  const yours = el("div", "exs-row yours"), yt = examAnswerText(q, a);
  yours.append(el("small", "", "Ditt svar"), el("span", "", yt || "(inget svar)"));
  box.append(yours);
  if (v !== "right") {
    const right = el("div", "exs-row right");
    right.append(el("small", "", q.type === "long" ? "Det här skulle svaret innehålla" : "Rätt svar"), el("span", "", examCorrectText(q)));
    box.append(right);
  }
  if (r.comment || v === "wrong" || v === "partial") {
    const c = el("button", "exs-comment"); c.type = "button";
    if (typeof owlHead === "function") c.append(owlHead(v === "right" ? "happy" : "think", "exs-c-owl"));
    const t = el("span", "exs-c-text");
    t.append(document.createTextNode(r.comment || (v === "pending" ? "Inte rättad än." : "Tryck här så förklarar AI:n vad som blev fel.")));
    if (v !== "right") t.append(el("small", "exs-c-more", "💬 Tryck för att fråga varför"));
    c.append(t);
    c.onclick = () => examWhyChat(ex, q, i, r);
    box.append(c);
  }
  return box;
}
// Korten som frågorna du missade bygger på – för att öva på dem direkt
function examWrongCards(ex) {
  const refs = new Map();
  for (const q of ex.qs) {
    const r = ex.result.perQ[q.id];
    if (!r || r.verdict === "right") continue;
    for (const s of q.src || []) { const m = ex.material[s]; if (m) refs.set(m.src + ":" + m.ref, m); }
  }
  const cIds = new Set([...refs.values()].filter(m => m.src === "c").map(m => m.ref)), kIds = new Set([...refs.values()].filter(m => m.src === "k").map(m => m.ref));
  // Byggs om varje gång (t.ex. om du tar bort ett kort under övningen)
  const make = () => {
    const items = [];
    if (ex.cfg === activeId) {
      if (cIds.size && typeof myCardsDeck === "function") items.push(...myCardsDeck(cards.filter(c => cIds.has(c.id) && c.sv && c.es)).items);
      if (kIds.size && typeof klPracticeDeckIds === "function") items.push(...klPracticeDeckIds(new Set(klDecks().map(d => d.id)), {}).items.filter(it => kIds.has(it.id)));
    }
    return { id: "exam-wrong:" + ex.id, name: "Det du missade på provet", kind: "mixed", items, back: () => showExamResult(examFullAll()[ex.id] || ex), refresh: make };
  };
  return make();
}

// =====================================================================
//  Tillfällig chatt: varför blev det fel på just den här frågan?
// =====================================================================
function examWhyChat(ex, q, i, r) {
  document.querySelector(".exw-bg")?.remove();
  const bg = el("div", "exw-bg"), box = el("div", "exw");
  box.setAttribute("role", "dialog"); box.setAttribute("aria-label", `Fråga ${i + 1} – varför?`);
  if (typeof klPaint === "function") klPaint(box, ex.color || cfgColor(cfg()));
  const head = el("div", "exw-head");
  if (typeof owlHead === "function") head.append(owlHead("think", "exw-owl"));
  const ht = el("div", "exw-ht"); ht.append(el("b", "", `Fråga ${i + 1} – varför?`), el("small", "", "Tillfällig chatt – försvinner när du stänger"));
  const save = el("button", "chat-hbtn exw-save"); save.type = "button"; save.title = "Spara som en vanlig chatt"; save.innerHTML = `<svg viewBox="0 0 24 24"><path d="M5 3h11l3 3v15H5z M8 3v6h8V3 M8 21v-7h8v7"/></svg>`;
  const x = el("button", "chat-hbtn chat-close exw-x"); x.type = "button"; x.setAttribute("aria-label", "Stäng"); x.innerHTML = `<svg viewBox="0 0 24 24"><path d="M6 6l12 12 M18 6L6 18"/></svg>`;
  head.append(ht, save, x);
  const msgs = el("div", "exw-msgs"), form = el("form", "chat-form exw-form");
  const input = el("textarea", "chat-input"); input.rows = 1; input.placeholder = "Fråga vidare…";
  const send = el("button", "chat-send"); send.type = "submit"; send.innerHTML = `<svg viewBox="0 0 24 24"><path d="M4 12l16-8-6 16-2.5-6.5z M11.5 13.5L20 4"/></svg>`;
  form.append(input, send);
  box.append(head, msgs, form);
  bg.append(box);
  document.body.append(bg);
  requestAnimationFrame(() => bg.classList.add("open"));
  const close = () => { bg.classList.remove("open"); setTimeout(() => bg.remove(), 250); };
  x.onclick = close;
  bg.onclick = e => { if (e.target === bg) close(); };
  box.addEventListener("keydown", e => { e.stopPropagation(); if (e.key === "Escape") close(); });
  // Frågan som ett litet kort överst
  const qc = el("div", "exw-q");
  qc.append(el("small", "", `${EXAM_TYPE[q.type]} · ${examFmt(examPtsSum(r.pts))}/${examFmt(examPtsSum(q.pts))} p`), el("b", "", q.q));
  const yt = examAnswerText(q, ex.answers[q.id]);
  qc.append(el("span", "", "Ditt svar: " + (yt || "(inget svar)")));
  if (r.verdict !== "right") qc.append(el("span", "ok", (q.type === "long" ? "Bedömningsstöd: " : "Rätt svar: ") + examCorrectText(q)));
  msgs.append(qc);
  const ctx = `Jag har gjort ett prov i ${ex.cfgName} (${ex.title}).\nFråga ${i + 1} (${EXAM_TYPE[q.type]}, ${examPtsSum(q.pts)} p): ${q.q}` +
    (q.type === "translate" ? `\nMening: ${q.source}` : "") + (q.type === "cloze" ? `\nText: ${q.text}` : "") +
    (ex.parts[q.part]?.text ? `\nText/fall: ${ex.parts[q.part].text.slice(0, 1200)}` : "") +
    `\nMitt svar: ${yt || "(inget svar)"}\n${q.type === "long" ? "Bedömningsstöd" : "Rätt svar"}: ${examCorrectText(q)}\nPoäng: ${examFmt(examPtsSum(r.pts))} av ${examFmt(examPtsSum(q.pts))}` +
    (r.comment ? `\nLärarens kommentar: ${r.comment}` : "") +
    `\n\nFörklara pedagogiskt och kort varför mitt svar blev fel (eller inte fick full poäng), vad som är rätt och hur jag ska tänka nästa gång. Ge gärna ett exempel.`;
  const convo = [{ role: "user", content: ctx }];
  let busy = false;
  const bubble = (role, text, err) => {
    const row = el("div", "chat-row " + (role === "user" ? "me" : "ai") + (err ? " err" : ""));
    if (role !== "user" && typeof owlHead === "function") row.append(owlHead(err ? "sad" : "happy", "msg-owl"));
    const b = el("div", "chat-bubble");
    if (role === "user") b.textContent = text; else b.innerHTML = chatMarkdown(text);
    row.append(b); msgs.append(row);
    playClass(row, "chat-pop");
    msgs.scrollTop = msgs.scrollHeight;
    return row;
  };
  async function ask() {
    if (busy) return;
    busy = true; send.disabled = true;
    const typing = el("div", "chat-row ai typing");
    if (typeof owlHead === "function") typing.append(owlHead("think", "msg-owl"));
    const tb = el("div", "chat-bubble"); tb.append(el("i"), el("i"), el("i")); typing.append(tb);
    msgs.append(typing); msgs.scrollTop = msgs.scrollHeight;
    try {
      // Frågan och svaren (första meddelandet) följer alltid med, plus de senaste meddelandena
      const res = await aiChat(convo.length <= 15 ? convo : [convo[0], ...convo.slice(-14)], configs.find(c => c.id === ex.cfg) || cfg());
      typing.remove();
      const text = res.text + (res.cut ? "\n\n*(Svaret blev långt och klipptes av – skriv “fortsätt” så skriver jag mer.)*" : "");
      convo.push({ role: "assistant", content: text });
      if (alive(msgs)) bubble("assistant", text);
    } catch (e) {
      typing.remove();
      // Frågan ligger kvar – du kan försöka igen eller skriva vidare
      if (alive(msgs)) {
        const row = bubble("assistant", "Hoppsan, jag kunde inte svara just nu: " + (e.message || e), true);
        const again = el("button", "btn-small exw-retry", "↻ Försök igen"); again.type = "button";
        again.onclick = () => { row.remove(); ask(); };
        row.querySelector(".chat-bubble").append(again);
      }
    }
    busy = false; send.disabled = false;
    if (alive(input) && !matchMedia("(pointer: coarse)").matches) input.focus();
  }
  form.onsubmit = e => {
    e.preventDefault();
    const t = input.value.trim();
    if (!t || busy) return;
    msgs.querySelectorAll(".exw-retry").forEach(b => b.closest(".chat-row")?.remove());
    convo.push({ role: "user", content: t });
    bubble("user", t);
    input.value = "";
    ask();
  };
  input.addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); form.requestSubmit(); } });
  save.onclick = () => {
    if (typeof chatUI === "undefined" || !chatUI.importChat) return;
    // Första meddelandet blir läsbart i chatten men har kvar allt AI:n behöver för att du ska kunna fråga vidare
    const first = `📝 ${ex.title} – fråga ${i + 1} (${examFmt(examPtsSum(r.pts))}/${examFmt(examPtsSum(q.pts))} p)\n${q.q}` +
      (q.type === "translate" ? `\n${q.source}` : "") + (q.type === "cloze" ? `\n${q.text}` : "") +
      (ex.parts[q.part]?.text ? `\n\n${ex.parts[q.part].text.slice(0, 1200)}` : "") +
      `\n\nMitt svar: ${yt || "(inget svar)"}\n${q.type === "long" ? "Bedömningsstöd" : "Rätt svar"}: ${examCorrectText(q)}` +
      (r.comment ? `\nKommentar: ${r.comment}` : "") + "\n\nVarför blev det fel?";
    const list = convo.map((m, k) => ({ id: chatId(), role: m.role, text: k === 0 ? first : m.content, at: Date.now() }));
    chatUI.importChat({ title: `📝 Fråga ${i + 1}: ${q.q.slice(0, 30)}`, msgs: list });
    close();
  };
  if (!aiEnabled()) bubble("assistant", ktFree() ? "Att fråga om provet ingår i Basic." : "AI:n är inte kopplad – logga in eller fyll i AI-koppling under ⚙.", true);
  else ask();
}

// =====================================================================
//  Knappar: startsidan och kortlekarna
// =====================================================================
(function examHooks() {
  if (typeof SYNC_DEVICE_ONLY !== "undefined") { SYNC_DEVICE_ONLY.add(EXAM_CUR); SYNC_DEVICE_ONLY.add(EXAM_FULL); }
  // Kortleken: provet bygger på lekens kort (med underlekar)
  const sk = showKortlek;
  showKortlek = function (id, ...rest) {
    const r = sk(id, ...rest);
    const b = view.querySelector("#kdExam");
    if (b) {
      const n = examScopeInfo({ kind: "deck", id }).cards.length;
      b.querySelector("small").textContent = n >= 3 ? `Ett prov på lekens ${n} kort – med betyg` : "Lägg in minst 3 kort i leken först";
      b.onclick = () => showExamSetup({ kind: "deck", id });
    }
    return r;
  };
  const prev = typeof klViewChange === "function" ? klViewChange : null;
  window.klViewChange = function (name) {
    if (prev) prev(name);
    if (name === "home") setTimeout(examOnHome, 0);
  };
})();
// Startsidan: provknappen (med senaste betyget) – och ett prov som pågår fortsätter
function examOnHome() {
  if (currentView !== "home") return;
  examResume();
}
// Öva-menyn: Provläget (för en kortlek blir provet på den leken, annars på hela ämnet/språket)
function examOnPractice(deck) {
  const b = view.querySelector("#pmExam");
  if (!b) return;
  const scope = deck && deck.klId && typeof klDeck === "function" && klDeck(deck.klId) ? { kind: "deck", id: deck.klId } : { kind: "cfg" };
  const h = examHist().find(x => scope.kind === "deck" ? x.scope?.kind === "deck" && x.scope.id === scope.id : true);
  if (h) b.querySelector("small").textContent = `Senast: betyg ${h.grade} (${examFmt(h.points)}/${examFmt(h.max)} p) – testa dig igen`;
  if (ktFree()) b.querySelector("small").textContent = "🔒 Ingår i Basic";
  b.onclick = () => showExamSetup(scope, () => showPracticeMenu(deck));
}
(function examPracticeHook() {
  const orig = showPracticeMenu;
  showPracticeMenu = function (deck) {
    orig(deck);
    try { examOnPractice(deck.refresh ? deck.refresh() : deck); } catch (e) { console.warn("Provläge:", e); }
  };
})();
// Ett prov som pågår fortsätter direkt – även om appen har laddats om
function examResume() {
  const ex = examCur();
  if (!ex || examLocked || currentView === "login" || document.body.classList.contains("login-mode")) return;
  if (ex.status !== "running" && ex.status !== "grading") return;
  if (ex.cfg !== activeId) {
    if (!configs.some(c => c.id === ex.cfg)) { examClearCur(); return; }
    activeId = ex.cfg; save("app.active", ex.cfg); loadConfigData(); loadStats(); applyConfigUI();
  }
  if (ex.status === "running") {
    if (ex.endsAt && Date.now() > ex.endsAt) { examSubmit(true); return; }
    examLock(true); showExamRun();
    toast("📝 Ditt prov pågår – lämna in det för att komma vidare");
  } else showExamGrading(ex);
}
// Appen visar startsidan innan den här filen har laddats
setTimeout(() => { if (currentView === "home") examOnHome(); else examResume(); }, 0);
