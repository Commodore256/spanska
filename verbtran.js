"use strict";
// =====================================================================
//  Verbtränaren – verbböjning i alla sex språken. Ingen AI: alla former ligger i verb/<språk>.json
//  (laddas först när du öppnar den). Hur det går sparas per språk i lsKey("vt") och synkas:
//  { b: { "hablar|pres": "01-3--" }, o: { t: [...], g, m, n } } – en siffra per person: 0 = fel senast … 5 = sitter, - = aldrig övad.
// =====================================================================
const VT_LANGS = ["es", "en", "de", "fr", "it", "pt"];
const VT_LOAD = {};
const VT_COMMON = 40;          // "Vanligaste" = de 40 första i listan
const VT_RE = /\{([^|}]*)\|([^}]*)\}/g;

function vtHas(c = cfg()) { return isLanguage(c) && !(typeof isMath === "function" && isMath(c)) && VT_LANGS.includes(c.lang); }
function vtLoad(lang) {
  return VT_LOAD[lang] ||= fetch(`verb/${lang}.json`).then(r => { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); }).then(vtPrep)
    .catch(e => { VT_LOAD[lang] = null; throw e; });
}
function vtPrep(D) {
  D.T = new Map(D.t.map(t => [t.id, t]));
  D.v.forEach((v, i) => { v.k = i; v.sv = v.s.split("|"); v.F = {}; });
  D.by = new Map(D.v.map(v => [v.i, v]));
  return D;
}

// ---------- Former ----------
function vtForms(v, t) { return v.F[t] ||= v.f[t] ? v.f[t].split(";") : null; }
function vtN(D, T) { return T.per ? T.per.length : D.per.length; }
// {o|a} = olika form för han och hon. Utan kön visas båda: andato/a, allé(e)
function vtShow(form, g = null) {
  return String(form).replace(VT_RE, (m, a, b) => g === "m" ? a : g === "f" ? b : a === "" ? `(${b})` : a === "s" && b === "es" ? "(e)s" : `${a}/${b}`);
}
const vtBare = s => s.replace(VT_RE, "");
function vtMain(form, g = null) { return vtShow(form.split("/")[0], g); }
// Andra former som också är rätt (paie/paye, voy a levantarme …)
function vtOther(form, g = null) {
  const a = form.split("/"), seen = new Set([vtBare(a[0])]), out = [];
  for (const x of a.slice(1)) { const b = vtBare(x); if (!seen.has(b)) { seen.add(b); out.push(vtShow(x, g)); } }
  return out;
}
function vtCell(form) { const m = vtMain(form), o = vtOther(form); return o.length && (m + o[0]).length <= 20 ? [m, ...o].join(" / ") : m; }
function vtAccept(form, g = null) {
  const out = new Set();
  for (const a of form.split("/")) { if (g !== "f") out.add(a.replace(VT_RE, "$1")); if (g !== "m") out.add(a.replace(VT_RE, "$2")); }
  return [...out];
}
const vtNorm = s => String(s || "").toLowerCase().replace(/[’`´ʼ]/g, "'").replace(/[¡!¿?.…]/g, " ").replace(/\s+/g, " ").trim();
const vtSoft = s => stripAccents(vtNorm(s).replace(/ß/g, "ss"));

// ---------- Personer och svenska ----------
function vtSubs(D, T, p) { return T.per ? [[T.per[p][0], T.per[p][1]]] : D.per[p]; }
function vtSubLabel(D, T, p) { return vtSubs(D, T, p).map(x => x[0]).join(" / "); }
// "yo", "que yo", "j'" … det som står framför formen
function vtLead(D, T, sub, form) {
  if (T.per) return sub;
  const first = vtMain(form);
  let s = sub;
  if (D.lang === "fr" && s === "je" && /^[aeiouéèêëàâîïôûœh]/i.test(first)) s = "j'";
  if (!T.lead) return s;
  return D.lang === "fr" && /^[aeiou]/i.test(s) ? "qu'" + s : T.lead + s;
}
function vtSay(D, T, sub, form, g) {
  const f = vtMain(form, g || "m");
  if (T.per) return f;
  const l = vtLead(D, { ...T, lead: "" }, sub, form);
  return l.endsWith("'") ? l + f : `${l} ${f}`;
}
const VT_SIG = ["mig", "dig", "sig", "oss", "er", "sig"], VT_SIGW = { jag: "mig", du: "dig", han: "sig", hon: "sig", det: "sig", vi: "oss", ni: "er", de: "sig" };
function vtSv(D, v, T, p, who) {
  const q = v.q?.[T.id] || (Array.isArray(T.q) ? T.q[p] : T.q), w = String(who || "").split(" ")[0];
  const sig = T.ip ? VT_SIG[T.ip[p]] || "sig" : VT_SIGW[w] || "sig";
  const many = T.ip ? [3, 4].includes(T.ip[p]) : who === "vi" || who === "ni" || who === "de";
  const fix = x => String(x || "").replace(/ (sig|dig)$/, " " + sig).replace(/tvungen$/, many ? "tvungna" : "tvungen");
  const [inf, pres, pret, sup, imp] = v.sv.map(fix);
  return q.replace("{p}", who || "").replace("{inf}", inf).replace("{pres}", pres).replace("{pret}", pret).replace("{sup}", sup)
    .replace("{Imp}", imp ? imp.charAt(0).toUpperCase() + imp.slice(1) : "").trim();
}

// ---------- Regeln bakom formen ----------
function vtStem(D, v) {
  const i = v.i;
  if (D.lang === "en") return i;
  if (D.lang === "de") return i.replace(/^sich /, "").replace(/e?n$/, "");
  if (D.lang === "it") return v.r ? i.slice(0, -4) : i.slice(0, -3);
  if (D.lang === "fr") return i.replace(/^(se |s')/, "").slice(0, -2);
  return i.replace(/-?se$/, "").slice(0, -2);
}
const VT_PPR = { es: { ar: "ado", er: "ido", ir: "ido" }, it: { are: "ato", ere: "uto", ire: "ito", isc: "ito" }, pt: { ar: "ado", er: "ido", ir: "ido" }, fr: { er: "é", ir: "i", re: "u" } };
function vtRegPP(D, v) {
  if (D.lang === "en") return v.i + (/e$/.test(v.i) ? "d" : "ed");
  if (D.lang === "de") return v.r || / /.test(vtForms(v, "pres")[0]) ? null : "ge" + vtStem(D, v) + "t";
  const e = VT_PPR[D.lang]?.[v.g]; return e && !/ôr$|rre$/.test(v.i) ? vtStem(D, v) + e : null;
}
// Så hade formen sett ut om verbet vore regelbundet (ett bra felsvar i Välj rätt)
function vtRegular(D, v, T, p) {
  if (v.r || !T.ends || / /.test(vtMain(vtForms(v, T.id)[p]))) return null;
  const E = Array.isArray(T.ends) ? T.ends : T.ends[v.g === "isc" ? "ire" : v.g]; if (!E) return null;   // capisco ↔ capo
  if (T.base === "inf") { if (D.lang === "it") return null; return (D.lang === "fr" ? v.i.replace(/e$/, "") : v.i.replace("ô", "o")) + E[p]; }
  return vtStem(D, v) + E[p];
}
// Bindestrecket ska inte hamna ensamt på en rad (-amos)
const vtHy = s => String(s).replace(/(^|[\s(/])-(?=\p{L})/gu, "$1-\u2060");
function vtNote(D, code) { const i = code.indexOf(":"), id = i < 0 ? code : code.slice(0, i); return (D.n[id] || "").replace(/\{x\}/g, i < 0 ? "" : code.slice(i + 1)); }
function vtWhy(D, v, T, p, g = null) {
  const n = v.n || {}, codes = [], form = vtMain(vtForms(v, T.id)[p], g || null);
  if (T.per && T.id === "part") codes.push(p === 0 && !T.tema ? n.pp : p === 1 && !T.tema ? n.ger : p === 0 ? (n.past || n.praet) : n.pp, p === 1 && T.tema ? n.aux : null);
  else if (T.comp === "pp") codes.push(n.pp, n.aux);
  else if (T.comp === "ger") codes.push(n.ger);
  else codes.push(n[T.id]);
  const notes = codes.filter(Boolean).map(c => ({ c: c.split(":")[0], t: vtNote(D, c) })).filter(x => x.t);
  let parts = null;
  if (T.ends && !T.per) {
    const E = Array.isArray(T.ends) ? T.ends : T.ends[v.g], e = E?.[p];
    const word = form.split(" ").find(w => e && w.endsWith(e) && w.length > e.length);
    if (e && word && !notes.some(x => ["irr", "be", "bepast"].includes(x.c)) && !(D.lang === "en" && notes.length)) parts = [word.slice(0, -e.length), e];
  } else if (T.comp) {
    const i = T.comp === "inf" ? form.indexOf(" " + (form.split(" ").slice(-1)[0])) : form.lastIndexOf(" ");
    if (i > 0) parts = [form.slice(0, i), form.slice(i + 1), "+"];
  }
  return { parts, notes };
}

// ---------- Sparat läge ----------
const vtKey = () => lsKey("vt");
function vtState() {
  let s = load(vtKey(), null);
  if (!s || typeof s !== "object" || Array.isArray(s)) {
    s = { b: {}, o: null };
    // Det du övat i den gamla Verbböjning (bara spanska) följer med
    if (cfg().lang === "es" && stats.vbox) for (const [k, b] of Object.entries(stats.vbox)) {
      const [, inf, t, p] = k.split(":"), id = { pres: "pres", pret: "indef", imp: "imp", fut: "fut" }[t]; if (!id) continue;
      const a = (s.b[inf + "|" + id] || "------").split(""); a[+p] = String(Math.max(0, Math.min(5, b || 0))); s.b[inf + "|" + id] = a.join("");
    }
  }
  s.b ||= {}; return s;
}
function vtBox(s, v, t, p) { const c = (s.b[v.i + "|" + t] || "")[p]; return c == null || c === "-" ? null : +c; }
function vtMark(v, t, p, n, ok) {
  const s = vtState(), k = v.i + "|" + t, a = (s.b[k] || "").padEnd(n, "-").split("");
  const now = a[p] === "-" ? 0 : +a[p] || 0; a[p] = String(ok ? Math.min(5, now + 1) : 0);
  s.b[k] = a.join(""); save(vtKey(), s);
  return +a[p];
}
function vtOpts(D) {
  const o = vtState().o || {};
  const t = (Array.isArray(o.t) ? o.t : D.def).filter(id => D.T.has(id));
  return { t: t.length ? t : D.def.slice(), g: o.g || "common", m: ["write", "pick", "table", "mix"].includes(o.m) ? o.m : "write", n: [10, 20, 30].includes(o.n) ? o.n : 10 };
}
function vtSaveOpts(o) { const s = vtState(); s.o = o; save(vtKey(), s); }

// Verben i korten: "to speak", "(att) hablar", "levantar(se)" …
function vtMine(D, items) {
  const find = new Map(), put = (k, v) => { if (k && !find.has(k)) find.set(k, v); };
  for (const v of D.v) { put(v.i.toLowerCase(), v); if (v.pre) put(v.pre + v.i, v); if (D.lang === "de") put(v.i.replace(/^sich /, ""), v); }
  const out = new Set();
  for (const it of items || []) {
    const raw = String(it.es || "").toLowerCase().replace(/’/g, "'");
    for (const part of [raw, raw.replace(/\(se\)/, "se"), withoutParens(raw)].flatMap(x => x.split(/[,/;=]| – | - /))) {
      const v = find.get(part.replace(/[()!¡.]/g, "").replace(/\s+/g, " ").trim()); if (v) out.add(v);
    }
  }
  return [...out].sort((a, b) => a.k - b.k);
}
function vtGroups(D, deck) {
  const s = vtState(), mine = vtMine(D, deck?.items), weak = [];
  for (const [k, b] of Object.entries(s.b)) {
    const [inf, t] = k.split("|"), v = D.by.get(inf); if (!v || !v.f[t]) continue;
    [...b].forEach((c, p) => { if (c === "0" || c === "1") weak.push({ v, t, p }); });
  }
  const own = deck && deck.id !== "mina" && deck.name;
  return [
    { id: "common", n: "Vanligaste", d: `De ${VT_COMMON} vanligaste`, v: D.v.slice(0, VT_COMMON) },
    { id: "reg", n: "Regelbundna", d: "Följer reglerna", v: D.v.filter(v => !v.x) },
    { id: "irr", n: "Oregelbundna", d: "De knepiga", v: D.v.filter(v => v.x) },
    { id: "all", n: "Alla", d: `${D.v.length} verb`, v: D.v },
    { id: "mine", n: own ? "Verb i leken" : "Mina verb", d: mine.length ? `${mine.length} ur ${own || "dina kort"}` : "Inga verb i korten än", v: mine, off: !mine.length },
    { id: "weak", n: "Svåra för mig", d: weak.length ? `${weak.length} ${weak.length === 1 ? "form" : "former"} att öva mer` : "Inget här än", weak, off: !weak.length }
  ];
}

// ---------- Ikoner ----------
const VT_IC = {
  hero: `<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="5" y="9" width="25" height="13" rx="6.5" fill="currentColor"/><rect x="18" y="26" width="25" height="13" rx="6.5" fill="currentColor" opacity=".55"/><path d="M35 9.5a9 9 0 0 1 6 8.5M41 18l3.2-3.6M41 18l-4.6-1.7M13 38.500a9 9 0 0 1-6-8.500M7 30l-3.200 3.600M7 30l4.600 1.700" fill="none" stroke="currentColor" stroke-width="2.800" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  write: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.500" y="6" width="19" height="12" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M6 10h.01M9.500 10h.01M13 10h.01M16.500 10h.01M8 14h8" stroke="currentColor" stroke-width="2.200" stroke-linecap="round"/></svg>`,
  pick: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="6" cy="7" r="3" fill="currentColor"/><circle cx="6" cy="17" r="2.500" fill="none" stroke="currentColor" stroke-width="1.800"/><path d="M12 7h9M12 17h9" stroke="currentColor" stroke-width="2.200" stroke-linecap="round"/></svg>`,
  table: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3 9.500h18M3 14.800h18M10 4v16" stroke="currentColor" stroke-width="1.800"/></svg>`,
  mix: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h4c5 0 5 10 10 10h4M3 17h4c1.800 0 3-1.200 4-2.700M13.500 9C14.400 7.800 15.500 7 17 7h4M18.500 4.500 21 7l-2.500 2.500M18.500 14.500 21 17l-2.500 2.500" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  book: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6.500C10 5 7 4.500 3.500 4.800v13C7 17.500 10 18 12 19.500c2-1.500 5-2 8.500-1.700v-13C17 4.500 14 5 12 6.500zM12 6.500v13" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>`,
  find: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.500" cy="10.500" r="6.500" fill="none" stroke="currentColor" stroke-width="2.200"/><path d="m15.500 15.500 5 5" stroke="currentColor" stroke-width="2.400" stroke-linecap="round"/></svg>`,
  say: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z" fill="currentColor"/><path d="M15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`
};

// ---------- Startsidan ----------
const VT_TG = [["nu", "Nu"], ["då", "Dåtid"], ["sen", "Framtid"], ["mer", "Mer"]];
async function showVerbs(deck) {
  titleEl.textContent = "Verbtränare";
  render("tpl-vt", "verbs-start");
  goBack = deck.back; reopen = () => showVerbs(deck);
  const root = view.querySelector(".vt-view"), lang = cfg().lang;
  if (!vtHas()) { root.append(el("p", "muted center", "Verbtränaren finns för språk.")); return; }
  const D = await vtOpen(root, lang, () => showVerbs(deck)); if (!D) return;
  const o = vtOpts(D), st = vtState(), groups = vtGroups(D, deck);
  if (groups.find(g => g.id === o.g)?.off || !groups.some(g => g.id === o.g)) o.g = "common";
  const keep = () => vtSaveOpts(o);

  const hero = el("div", "vt-hero");
  hero.innerHTML = `<span class="vt-hero-ic">${VT_IC.hero}</span><span class="vt-hero-tx"><b>Verbtränare</b><small></small></span>`;
  hero.querySelector("small").textContent = `${D.v.length} verb i ${D.t.length} tider på ${(langInfo().name || "språket").toLowerCase()}. Du ser regeln efter varje svar.`;
  root.append(hero);

  // Tider
  const sec = (title, sub) => { const s = el("section", "vt-sec"), h = el("div", "vt-h"); h.append(el("b", "", title)); if (sub) h.append(el("small", "", sub)); s.append(h); root.append(s); return s; };
  const s1 = sec("Vilka tider?", "Välj en eller flera");
  const known = id => { let n = 0; for (const [k, b] of Object.entries(st.b)) if (k.endsWith("|" + id)) for (const c of b) if (c >= "3" && c <= "5") n++; return n; };
  for (const [g, name] of VT_TG) {
    const list = D.t.filter(t => t.g === g); if (!list.length) continue;
    const row = el("div", "vt-tg"); row.append(el("span", "vt-tg-h", name));
    const box = el("div", "vt-chips");
    for (const t of list) {
      const b = el("button", "vt-chip" + (o.t.includes(t.id) ? " on" : "")); b.type = "button"; b.dataset.t = t.id;
      b.setAttribute("aria-pressed", String(o.t.includes(t.id)));
      b.append(el("b", "", t.n), el("small", "", t.sv));
      const k = known(t.id); if (k) b.append(el("i", "vt-known", `${k} sitter`));
      b.onclick = () => {
        o.t = o.t.includes(t.id) ? o.t.filter(x => x !== t.id) : [...o.t, t.id];
        if (!o.t.length) o.t = [t.id];
        o.t = D.t.map(x => x.id).filter(x => o.t.includes(x));
        root.querySelectorAll(".vt-chip").forEach(x => { const on = o.t.includes(x.dataset.t); x.classList.toggle("on", on); x.setAttribute("aria-pressed", String(on)); });
        if (typeof sfx === "function") sfx("select"); keep();
      };
      box.append(b);
    }
    row.append(box); s1.append(row);
  }

  // Ett val av flera (radioknappar)
  const pick = (host, cls, list, cur, set) => {
    const box = el("div", cls); box.setAttribute("role", "radiogroup");
    for (const x of list) {
      const b = el("button", "vt-opt" + (x.id === cur() ? " on" : "")); b.type = "button"; b.setAttribute("role", "radio"); b.setAttribute("aria-checked", String(x.id === cur())); b.disabled = !!x.off; b.dataset.v = x.id;
      if (x.ic) { const i = el("span", "vt-opt-ic"); i.innerHTML = x.ic; b.append(i); }
      const tx = el("span", "vt-opt-tx"); tx.append(el("b", "", x.n)); if (x.d) tx.append(el("small", "", x.d)); b.append(tx);
      b.onclick = () => { set(x.id); box.querySelectorAll(".vt-opt").forEach(y => { const on = y === b; y.classList.toggle("on", on); y.setAttribute("aria-checked", String(on)); }); if (typeof sfx === "function") sfx("select"); keep(); };
      box.append(b);
    }
    host.append(box);
  };
  pick(sec("Vilka verb?"), "vt-opts", groups, () => o.g, v => { o.g = v; });
  pick(sec("Hur vill du öva?"), "vt-opts ic", [
    { id: "write", ic: VT_IC.write, n: "Skriv formen", d: "Du skriver själv" },
    { id: "pick", ic: VT_IC.pick, n: "Välj rätt", d: "Fyra svar, bara ett rätt" },
    { id: "table", ic: VT_IC.table, n: "Fyll i tabellen", d: "Alla personer på en gång" },
    { id: "mix", ic: VT_IC.mix, n: "Blandat", d: "Skriv och välj om vartannat" }
  ], () => o.m, v => { o.m = v; drawN(); });
  const s4 = sec("Hur många?"), nBox = el("div"); s4.append(nBox);
  const drawN = () => { nBox.innerHTML = ""; const tab = o.m === "table"; pick(nBox, "vt-opts nums", [10, 20, 30].map(n => ({ id: n, n: tab ? String({ 10: 3, 20: 5, 30: 8 }[n]) : String(n), d: tab ? "tabeller" : "frågor" })), () => o.n, v => { o.n = v; }); };
  drawN();

  const go = el("button", "adv-btn big vt-go", "BÖRJA"); go.type = "button";
  go.onclick = () => { keep(); vtStart(deck, D, o); };
  const rules = el("button", "vt-rules-btn"); rules.type = "button";
  rules.innerHTML = `<span class="vt-opt-ic">${VT_IC.book}</span><span class="vt-opt-tx"><b>Regler och tabeller</b><small>Så bildas varje tid, och slå upp alla ${D.v.length} verb</small></span><span class="vt-arrow">›</span>`;
  rules.onclick = () => vtRules(deck, D);
  hero.after(rules);
  root.append(go);
}
async function vtOpen(root, lang, again) {
  const w = el("p", "muted center vt-wait", "Hämtar verben …"); root.append(w);
  try { const D = await vtLoad(lang); if (!w.isConnected) return null; w.remove(); return D; }
  catch {
    if (!w.isConnected) return null;
    w.textContent = "Verben kunde inte hämtas. Kolla internet och försök igen.";
    const b = el("button", "btn", "Försök igen"); b.onclick = again; w.after(b); return null;
  }
}

// ---------- Välj frågor: det du kan sämst först, jämnt fördelat på tiderna ----------
function vtPick(D, o, deck, only = null) {
  const s = vtState(), g = only ? null : vtGroups(D, deck).find(x => x.id === o.g) || {};
  const table = o.m === "table", want = table ? { 10: 3, 20: 5, 30: 8 }[o.n] : o.n, out = [];
  const score = q => { const b = q.p == null ? Math.min(...[...(s.b[q.v.i + "|" + q.t] || "2")].map(c => c === "-" ? 1.5 : +c)) : vtBox(s, q.v, q.t, q.p); return (b == null ? 1.5 : b) + Math.random() * 1.6; };
  let pool = [];
  if (g?.weak && !table) pool = g.weak.map(x => ({ ...x }));
  else {
    const vs = only || (g?.weak ? [...new Set(g.weak.map(x => x.v))] : g.v || []);
    for (const v of vs) for (const t of o.t) { if (!v.f[t]) continue; if (table) pool.push({ v, t, p: null }); else for (let p = 0; p < vtN(D, D.T.get(t)); p++) pool.push({ v, t, p }); }
  }
  pool.forEach(q => { q.s = score(q); }); pool.sort((a, b) => a.s - b.s);
  const ts = shuffle([...new Set(pool.map(q => q.t))]), byT = new Map(ts.map(t => [t, pool.filter(q => q.t === t)])), usedV = new Map();
  for (let i = 0; out.length < want && byT.size && i < 4000; i++) {
    const t = ts[i % ts.length], list = byT.get(t); if (!list) continue;
    if (!list.length) { byT.delete(t); continue; }
    const least = Math.min(...list.map(q => usedV.get(q.v.i) || 0)), at = list.findIndex(q => (usedV.get(q.v.i) || 0) === least), q = list.splice(at, 1)[0];
    usedV.set(q.v.i, (usedV.get(q.v.i) || 0) + 1); out.push(q);
  }
  return shuffle(out);
}
function vtStart(deck, D, o, only = null) {
  const list = vtPick(D, o, deck, only);
  if (!list.length) { toast("Inga frågor med de valen. Prova en annan tid eller fler verb."); return; }
  vtRun(deck, D, o, list, () => vtStart(deck, D, o, only));
}

// Tre felsvar som är lätta att blanda ihop: regelbunden form, fel person, fel tid, fel hjälpverb
function vtWrong(D, v, T, p, g) {
  const form = vtForms(v, T.id)[p], right = new Set(vtAccept(form).map(vtNorm)), shown = vtMain(form, g), seen = new Set([vtNorm(shown)]);
  const ok = x => { if (!x) return false; const k = vtNorm(x); if (right.has(k) || seen.has(k)) return false; seen.add(k); return true; };
  const out = [], add = x => { if (out.length < 3 && ok(x)) out.push(x); };
  const S = v.n || {}, compPP = T.comp === "pp", rp = compPP && S.pp ? vtRegPP(D, v) : null;
  add(vtRegular(D, v, T, p));
  if (rp && !v.a) { const a = form.split("/")[0]; add(vtShow(a.slice(0, a.lastIndexOf(" ") + 1) + rp, g)); }
  if (compPP && T.aux2 && !v.r) { const a = (v.a ? T.aux2 : T.aux)[p], b = (v.a ? T.aux : T.aux2)[p], m = vtMain(form, g); if (m.startsWith(a + " ")) add(b + m.slice(a.length)); }
  const same = shuffle(vtForms(v, T.id).map((f, i) => i === p ? null : vtMain(f, g)).filter(Boolean));
  // Particip och de tre formerna: fel regelbunden form. Imperativ: presensformerna
  if (T.id === "part") { const r = vtRegPP(D, v); if (r && (p === 1) === !!T.tema) add(r); if (T.tema && p === 0) add(D.lang === "en" ? vtRegPP(D, v) : v.r || / /.test(shown) ? null : vtStem(D, v) + "te"); }
  const other = T.id === "impv" ? shuffle(vtForms(v, "pres").slice()).map(f => vtMain(f, g)) : T.per ? [] : shuffle(D.t.filter(t => t.id !== T.id && !t.per && v.f[t.id])).map(t => vtMain(vtForms(v, t.id)[p], g));
  add(same[0]); add(other[0]); add(same[1]); add(other[1]); for (const x of [...same, ...other]) add(x);
  if (out.length < 3) for (const w of shuffle(D.v.slice())) { if (out.length >= 3) break; if (w !== v && w.f[T.id]) add(vtMain(vtForms(w, T.id)[p], g)); }
  return out;
}

// ---------- Övningen ----------
function vtRun(deck, D, o, list, again) {
  render("tpl-vt", "verbs");
  titleEl.textContent = "Verbtränare";
  goBack = () => showVerbs(deck); reopen = goBack;
  const root = view.querySelector(".vt-view"); root.classList.add("vt-run");
  root.innerHTML = `<div class="practice-head"><p id="progress" class="muted"></p><span id="combo" class="combo hidden"></span></div><div class="pbar"><i id="pbarFill"></i></div><div class="vt-stage"></div>`;
  const stage = root.querySelector(".vt-stage"), sess = practiceSession(), n = q => vtN(D, D.T.get(q.t));
  const queue = list.map(q => ({ ...q, retry: false })), total = queue.length, miss = [];
  let done = 0, right = 0, asked = 0, cur = null, answered = false, onNext = null;
  const rec = (q, p) => ({ record: (ok, opt = {}) => { const b = vtMark(q.v, q.t, p, n(q), ok); return awardPractice(`v:${q.v.i}:${q.t}:${p}`, ok, b, { ...opt, isCard: false, noBox: true, mode: "verbs" }); } });

  const next = () => {
    if (!queue.length) return finish();
    cur = queue.shift(); answered = false; document.onkeydown = null;
    root.querySelector("#progress").textContent = `${Math.min(total, done + 1)} / ${total}`;
    setPbar(done, total);
    stage.innerHTML = "";
    const T = D.T.get(cur.t);
    if (cur.p == null) return table(T);
    const sub = cur.sub ||= shuffle(vtSubs(D, T, cur.p).slice())[0];
    question(T, sub, o.m === "pick" || (o.m === "mix" && (cur.kind ||= Math.random() < .5 ? "pick" : "write") === "pick"));
  };
  const head = (T, v, extra) => {
    const c = el("div", "card static vt-card");
    c.append(el("small", "lang-tag", `${T.n} · ${T.sv}`));
    const w = el("div", "vt-inf"); w.append(el("span", "card-text", (v.pre || "") + v.i));
    const say = el("button", "vt-say"); say.type = "button"; say.innerHTML = VT_IC.say; say.setAttribute("aria-label", "Lyssna på verbet"); say.onclick = () => { speak(v.i); playClass(say, "pop"); };
    w.append(say); c.append(w, el("div", "muted vt-mean", v.m));
    if (extra) c.append(extra);
    stage.append(c); playClass(c, "deal-in");
    return c;
  };
  function question(T, sub, choose) {
    const { v, p } = cur, form = vtForms(v, T.id)[p], g = sub[2] || null, lead = vtLead(D, T, sub[0], form);
    const ask = el("div", "vt-ask"), line = el("div", "vt-line");
    line.append(el("b", "vt-sub", lead), el("span", "vt-gap", ""));
    ask.append(line, el("div", "vt-sv", vtSv(D, v, T, p, sub[1])));
    if (T.per && sub[1] && !Array.isArray(T.q)) ask.append(el("small", "muted", sub[1]));
    const card = head(T, v, ask), gap = line.querySelector(".vt-gap");
    const under = el("div", "vt-under");
    const reveal = (ok, given, how) => {
      answered = true; document.onkeydown = null; dk.classList.add("hidden");
      const main = vtMain(form, g), others = vtOther(form, g);
      gap.textContent = main; gap.classList.add(ok ? "ok" : "no");
      sess.log({ q: `${lead} … (${v.i}, ${T.n})`, label: "Verbtränare", given: given || null, correct: main, ok });
      if (ok) { if (!cur.retry) right++; done++; playClass(card, "pop"); burst(card); }
      else { playClass(card, "shake"); if (!cur.retry) miss.push({ ...cur, given: given || "", main, lead }); queue.splice(Math.min(3, queue.length), 0, { ...cur, retry: true }); }
      if (!cur.retry) asked++;
      sess.answer(rec(cur, p), ok, card, "verbs", cur.retry, false, choose ? { kind: "mc", q: v.i, opts: [main] } : { kind: "write", q: v.i, a: main });
      speak(vtSay(D, T, sub[0], form, g));
      setPbar(done, total);
      const fb = el("div", "feedback " + (ok ? "ok" : how === "accent" ? "almost" : "no"));
      const say = l => (l.endsWith("'") ? l + main : `${l} ${main}`), txt = T.per ? main : say(lead);
      fb.textContent = ok ? `✓ Rätt! ${txt}` : how === "accent" ? `Nästan! Accenten gör skillnad: ${txt}` : given ? `Rätt svar: ${txt}` : `Svaret är ${txt}`;
      if (others.length) fb.append(el("small", "vt-also", `Går också: ${others.join(", ")}`));
      const nx = el("button", "btn secondary vt-next", "Nästa →"); nx.type = "button"; nx.id = "btnNext"; nx.onclick = next; onNext = next;
      under.innerHTML = ""; under.append(fb, vtWhyBox(D, v, T, p, g), nx, vtTable(D, v, T, p));
      playClass(fb, "pop-in");
      if (typeof revealNext === "function") revealNext(nx, ok, fb);
    };
    const dk = el("button", "btn dontknow", "🤷 Jag vet inte"); dk.type = "button";
    dk.onclick = () => { if (!answered) { stage.querySelectorAll(".mc-opt").forEach(b => { b.disabled = true; if (b.dataset.correct) b.classList.add("right"); }); const f = stage.querySelector("form"); if (f) f.remove(); reveal(false, ""); } };
    sess.mark();
    if (choose) {
      const main = vtMain(form, g), opts = shuffle([{ t: main, ok: true }, ...vtWrong(D, v, T, p, g).map(t => ({ t, ok: false }))]), box = el("div", "mc-options vt-mc");
      opts.forEach((x, i) => {
        const b = el("button", "mc-opt"); b.type = "button"; b.style.setProperty("--i", i); b.dataset.correct = x.ok ? "1" : "";
        b.append(el("span", "mc-key", String(i + 1)), el("span", "mc-text", x.t));
        b.onclick = () => {
          if (answered) return;
          box.querySelectorAll(".mc-opt").forEach(y => { y.disabled = true; if (y.dataset.correct) y.classList.add("right"); });
          if (!x.ok) b.classList.add("wrong");
          playClass(b, x.ok ? "pop" : "shake"); reveal(x.ok, x.t);
        };
        box.append(b);
      });
      stage.append(box, under, dk);
      document.onkeydown = e => { if (e.target.closest?.("input, textarea, select") || e.ctrlKey || e.metaKey || e.altKey) return; const b = box.children[+e.key - 1]; if (b && !answered) { e.preventDefault(); b.click(); } };
    } else {
      const f = el("form", "write-form vt-form"); f.id = "writeForm"; f.autocomplete = "off";
      f.innerHTML = `<input id="answer" type="text" enterkeyhint="done" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Skriv verbformen…"><div class="accents" data-target="answer"></div><button class="btn good" type="submit">Rätta</button>`;
      const inp = f.querySelector("input"); inp.lang = langInfo().tts;
      f.onsubmit = e => {
        e.preventDefault(); if (answered) return;
        const given = inp.value.trim(); if (!given) { playClass(inp, "shake"); inp.focus(); return; }
        const r = vtCheck(D, T, p, form, given, g);
        f.remove(); reveal(r === "ok", given, r);
      };
      stage.append(f, under, dk); setupAccents(f); inp.focus({ preventScroll: true });
    }
  }
  function table(T) {
    const { v } = cur, forms = vtForms(v, T.id), card = head(T, v, null), f = el("form", "vt-fill"); f.autocomplete = "off";
    const ins = forms.map((form, p) => {
      const row = el("label", "vt-frow"), i = el("input"); i.type = "text"; i.id = "vtIn" + p; i.autocapitalize = "off"; i.spellcheck = false; i.setAttribute("autocorrect", "off"); i.enterKeyHint = p < forms.length - 1 ? "next" : "done"; i.lang = langInfo().tts;
      const lb = el("span", "vt-flab"); lb.append(el("b", "", T.per ? T.per[p][0] : (T.lead || "") + vtSubLabel(D, T, p)), el("small", "", vtSv(D, v, T, p, vtSubs(D, T, p)[0][1]).replace(/ \((en gång|förr, ofta|en plan)\)$/, "")));
      row.append(lb, i, el("span", "vt-fres")); f.append(row);
      i.onfocus = () => { const a = f.querySelector(".accents"); if (a) a.dataset.lastTarget = i.id; };
      i.onkeydown = e => { if (e.key === "Enter" && p < forms.length - 1) { e.preventDefault(); ins[p + 1].focus(); } };
      return i;
    });
    const acc = el("div", "accents"); acc.dataset.target = "vtIn0";
    const b = el("button", "btn good", "Rätta"); b.type = "submit"; f.append(acc, b); stage.append(f); setupAccents(f); ins[0].focus({ preventScroll: true });
    f.onsubmit = e => {
      e.preventDefault(); if (answered) return;
      if (ins.every(i => !i.value.trim())) { playClass(f, "shake"); ins[0].focus(); return; }
      answered = true; let good = 0;
      const oks = ins.map((i, p) => {
        const ok = !!i.value.trim() && vtCheck(D, T, p, forms[p], i.value, null) === "ok", row = i.closest(".vt-frow"); i.disabled = true;
        row.classList.add(ok ? "ok" : "no"); row.querySelector(".vt-fres").textContent = ok ? "✓" : vtMain(forms[p]);
        if (ok) good++; else miss.push({ v, t: cur.t, p, given: i.value.trim(), main: vtMain(forms[p]), lead: T.per ? T.per[p][0] : (T.lead || "") + D.per[p][0][0] });
        return ok;
      });
      // Varje form räknas som ett svar, men XP och mynt visas en gång för hela tabellen
      sess.answer({ record: (all, opt) => {
        let sum = null;
        oks.forEach((k, p) => {
          const r = rec(cur, p).record(k, { ...opt, mult: k ? opt.mult : 1, xq: k ? { kind: "write", q: v.i, a: vtMain(forms[p]) } : null });
          if (!sum) sum = { ...r, newAch: [...(r.newAch || [])] };
          else { sum.gained += r.gained; sum.coins += r.coins || 0; sum.levelUp ||= r.levelUp; sum.goalReached ||= r.goalReached; sum.newAch.push(...(r.newAch || [])); }
        });
        return sum;
      } }, good === forms.length, card, "verbs");
      sess.log({ q: `${v.i} – ${T.n}`, label: "Verbtränare", given: ins.map(i => i.value.trim() || "–").join(", "), correct: forms.map(x => vtMain(x)).join(", "), ok: good === forms.length });
      right += good; asked += forms.length; done++;
      b.remove(); acc.remove();
      if (good === forms.length) { playClass(card, "pop"); burst(card); } else playClass(card, "shake");
      setPbar(done, total);
      const fb = el("div", "feedback " + (good === forms.length ? "ok" : good ? "almost" : "no"), good === forms.length ? "✓ Alla rätt!" : `${good} av ${forms.length} rätt`);
      const nx = el("button", "btn secondary vt-next", "Nästa →"); nx.type = "button"; nx.id = "btnNext"; nx.onclick = next;
      const why = el("div", "vt-why"); const w = vtWhy(D, v, T, 0); why.append(el("b", "vt-why-h", "Regeln"), el("p", "", vtHy(w.notes.length ? w.notes.map(x => x.t).join(" ") : T.how)));
      f.append(fb, why, nx); playClass(fb, "pop-in");
      if (typeof revealNext === "function") revealNext(nx, good === forms.length, fb);
    };
  }
  function finish() {
    const back = { ...deck, back: () => showVerbs(deck) };
    showDone(back, `Du fick ${right} av ${asked} former rätt på första försöket.`, again, right, asked);
    const row = view.querySelector(".done .row"); if (!row) return;
    const ab = view.querySelector("#btnAgain"); if (ab) ab.textContent = "Ny omgång";
    const bb = view.querySelector("#btnBack"); if (bb) bb.textContent = "Ändra val";
    if (!miss.length) return;
    const box = el("div", "vt-miss"); box.append(el("b", "vt-why-h", miss.length === 1 ? "Den här blev fel" : `De här ${miss.length} blev fel`));
    const ul = el("ul");
    for (const m of miss.slice(0, 40)) {
      const li = el("li"), T = D.T.get(m.t), t = el("span", "vt-miss-tx");
      t.append(el("b", "", T.per ? m.main : m.lead.endsWith("'") ? m.lead + m.main : `${m.lead} ${m.main}`), el("small", "", `${m.v.i} · ${T.n}${m.given ? ` · du svarade ”${m.given}”` : ""}`));
      const s = el("button", "vt-say"); s.type = "button"; s.innerHTML = VT_IC.say; s.setAttribute("aria-label", "Lyssna"); s.onclick = () => { speak(m.main); playClass(s, "pop"); };
      li.append(t, s); ul.append(li);
    }
    box.append(ul); row.after(box);
    const re = el("button", "btn good vt-again", "Öva felen igen"); re.type = "button";
    re.onclick = () => {
      const seen = new Set(), l = miss.filter(m => { const k = m.v.i + m.t + m.p; if (seen.has(k)) return false; seen.add(k); return true; }).map(({ v, t, p }) => ({ v, t, p }));
      vtRun(deck, D, { ...o, m: o.m === "table" ? "write" : o.m }, shuffle(l), again);
    };
    row.prepend(re); ab?.classList.replace("good", "secondary");
  }
  next();
}
// "ok", "accent" (bara accenten skiljer) eller "no"
function vtCheck(D, T, p, form, given, g) {
  const right = vtAccept(form, g).map(vtNorm), base = vtNorm(given), tries = new Set([base]);
  const subs = T.per ? [T.per[p][0]] : D.per[p].map(x => x[0]);
  if (D.lang === "en" && base.includes("'")) {
    const ex = base.replace(/'m\b/, " am").replace(/'re\b/, " are").replace(/'ve\b/, " have").replace(/'ll\b/, " will");
    [ex, ex.replace(/'s\b/, " is"), ex.replace(/'s\b/, " has"), ex.replace(/'d\b/, " had"), ex.replace(/'d\b/, " would")].forEach(x => tries.add(x));
  }
  if (D.lang === "en") for (const x of [...tries]) tries.add(x.replace(/^to /, ""));
  for (const x of [...tries]) for (const s of subs) {
    const l = vtNorm(T.lead || ""), k = s.toLowerCase();
    for (const pre of [k + " ", (l ? l + " " : "") + k + " ", "qu'" + k + " ", k === "je" ? "j'" : null, k === "je" ? "que j'" : null].filter(Boolean)) if (x.startsWith(pre)) tries.add(x.slice(pre.length));
  }
  const t = [...tries];
  if (t.some(x => right.includes(x))) return "ok";
  const soft = right.map(vtSoft); return t.some(x => soft.includes(vtSoft(x))) ? "accent" : "no";
}
function vtWhyBox(D, v, T, p, g) {
  const w = vtWhy(D, v, T, p, g), box = el("div", "vt-why"); box.append(el("b", "vt-why-h", "Regeln"));
  if (w.parts) {
    const b = el("div", "vt-build"); b.append(el("span", "vt-st", w.parts[0] + (w.parts[2] ? "" : "-")), el("i", "", "+"), el("span", "vt-end", (w.parts[2] ? "" : "-") + w.parts[1]));
    box.append(b);
  }
  if (w.notes.length) for (const x of w.notes) box.append(el("p", "", vtHy(x.t)));
  else box.append(el("p", "", vtHy(vtRegText(D, v, T, p))));
  return box;
}
// "Regelbundet: ta bort -ar och lägg till -é."
function vtRegText(D, v, T, p) {
  if (!T.ends || T.per) return T.how;
  const e = (Array.isArray(T.ends) ? T.ends : T.ends[v.g] || [])[p];
  if (D.lang === "en") return e ? `Regelbundet: lägg till -${e}.` : "Samma som grundformen.";
  if (!e) return "Ingen ändelse här, bara stammen.";
  const end = D.lang === "de" ? (/en$/.test(v.i) ? "en" : "n") : (D.groups[v.g] || "").replace(/^-|\s.*$/g, "");
  return T.base === "inf" ? `Regelbundet: hela infinitiven + -${e}.` : T.base === "nous" ? `Regelbundet: nous-formen i presens utan -ons, och sedan -${e}.`
    : T.base === "ils" ? `Regelbundet: ils-formen i presens utan -ent, och sedan -${e}.` : `Regelbundet: ta bort -${end} och lägg till -${e}.`;
}
function vtTable(D, v, T, hl = -1) {
  const tb = el("div", "verb-table vt-tab"); tb.append(el("div", "vt-title", `${v.i} – ${T.n}`));
  const s = vtState();
  vtForms(v, T.id).forEach((f, i) => {
    const r = el("div", "vt-row" + (i === hl ? " hl" : "")), b = vtBox(s, v, T.id, i);
    const dot = el("i", "vt-dot" + (b == null ? "" : b >= 3 ? " good" : b >= 1 ? " mid" : " bad")); dot.title = b == null ? "Inte övad än" : b >= 3 ? "Sitter" : b >= 1 ? "På väg" : "Fel senast";
    r.append(dot, el("span", "", T.per ? T.per[i][0] : vtSubLabel(D, T, i)), el("b", "", vtCell(f))); tb.append(r);
  });
  return tb;
}

// ---------- Regler och tabeller ----------
function vtRules(deck, D, open = null) {
  titleEl.textContent = "Verbregler";
  render("tpl-vt", "verbs-rules");
  goBack = () => showVerbs(deck); reopen = () => vtRules(deck, D);
  const root = view.querySelector(".vt-view"); root.classList.add("vt-ref");
  // Slå upp
  const s = el("div", "vt-find"); s.innerHTML = `<span class="vt-find-ic">${VT_IC.find}</span><input type="search" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Slå upp ett verb eller en form" aria-label="Slå upp ett verb eller en form">`;
  const inp = s.querySelector("input"), res = el("div", "vt-res"); root.append(s, res);
  const body = el("div", "vt-refbody"); root.append(body);
  let all = false;
  const draw = () => {
    const q = inp.value.trim(); res.innerHTML = ""; body.classList.toggle("hidden", !!q);
    if (!q) return;
    const hits = vtSearch(D, q);
    if (!hits.length) { res.append(el("p", "muted center", `Hittar inget för ”${q}”. Prova grundformen, en böjd form eller det svenska ordet.`)); return; }
    for (const h of hits) res.append(vtVerbBtn(D, h.v, () => vtVerb(deck, D, h.v), h.note));
  };
  inp.oninput = draw;
  body.append(el("h3", "vt-ref-h", "Tiderna"));
  for (const T of D.t) body.append(vtRuleCard(deck, D, T, open === T.id));
  body.append(el("h3", "vt-ref-h", `Alla ${D.v.length} verb`));
  const list = el("div", "vt-list"); body.append(list);
  const more = el("button", "btn ghost vt-more", "Visa alla"); more.type = "button";
  const drawList = () => { list.innerHTML = ""; const a = all ? [...D.v].sort((x, y) => x.i.replace(/^(sich |se |s')/, "").localeCompare(y.i.replace(/^(sich |se |s')/, ""), D.lang)) : D.v.slice(0, 24); for (const v of a) list.append(vtVerbBtn(D, v, () => vtVerb(deck, D, v))); more.classList.toggle("hidden", all); };
  more.onclick = () => { all = true; drawList(); }; drawList(); body.append(more);
}
function vtVerbBtn(D, v, go, note = "") {
  const b = el("button", "vt-vb"); b.type = "button"; const t = el("span", "vt-opt-tx"); t.append(el("b", "", (v.pre || "") + v.i), el("small", "", note || v.m)); b.append(t);
  if (v.x) b.append(el("span", "vt-tag", "oregelb.")); b.append(el("span", "vt-arrow", "›")); b.onclick = go; return b;
}
function vtRuleCard(deck, D, T, open) {
  const d = el("details", "vt-rule"); d.open = open; const h = el("summary"); const t = el("span", "vt-opt-tx"); t.append(el("b", "", T.n), el("small", "", T.sv)); h.append(t, el("span", "vt-arrow", "›")); d.append(h);
  let built = false;
  const build = () => {
    if (built) return; built = true;
    const b = el("div", "vt-rbody"); const part = (n, x) => { const p = el("div", "vt-rp"); p.append(el("b", "", n), typeof x === "string" ? el("p", "", vtHy(x)) : x); b.append(p); };
    part("Används till", T.use); part("Så bildas den", T.how);
    if (T.ends && !Array.isArray(T.ends) && Object.keys(T.ends).length) {
      const gs = Object.keys(T.ends), tb = el("table", "vt-ends"), tr = el("tr"); tr.append(el("th", "", "")); for (const g of gs) tr.append(el("th", "", D.lang === "en" ? "Ändelse" : D.lang === "de" ? "Ändelse" : D.groups[g])); tb.append(tr);
      D.per.forEach((p, i) => { const r = el("tr"); r.append(el("th", "", p.map(x => x[0]).join(" / "))); for (const g of gs) r.append(el("td", "", T.ends[g][i] ? "-" + T.ends[g][i] : "–")); tb.append(r); });
      const w = el("div", "vt-scroll"); w.append(tb); part("Ändelser", w);
    } else if (Array.isArray(T.ends)) {
      const tb = el("table", "vt-ends"); D.per.forEach((p, i) => { const r = el("tr"); r.append(el("th", "", p.map(x => x[0]).join(" / ")), el("td", "", "-" + T.ends[i])); tb.append(r); }); part("Ändelser", tb);
    } else if (T.aux) {
      const tb = el("table", "vt-ends"); D.per.forEach((p, i) => { const r = el("tr"); r.append(el("th", "", p.map(x => x[0]).join(" / ")), el("td", "", T.aux2 ? `${T.aux[i]} / ${T.aux2[i]}` : T.aux[i])); tb.append(r); }); part("Hjälpverbet", tb);
    }
    const ex = D.v.find(v => !v.x && !v.r && v.f[T.id]); if (ex) { const h2 = el("div"); h2.append(vtTable(D, ex, T)); part("Exempel: " + ex.i, h2); }
    if (T.ex?.length) { const ul = el("ul", "vt-exs"); for (const [a, c] of T.ex) { const li = el("li"); const s = el("button", "vt-say"); s.type = "button"; s.innerHTML = VT_IC.say; s.setAttribute("aria-label", "Lyssna"); s.onclick = () => { speak(a); playClass(s, "pop"); }; const x = el("span", "vt-opt-tx"); x.append(el("b", "", a), el("small", "", c)); li.append(x, s); ul.append(li); } part("I en mening", ul); }
    if (T.sig?.length) { const c = el("div", "vt-sigs"); T.sig.forEach(x => c.append(el("span", "", x))); part("Ord som ofta hör ihop med tiden", c); }
    if (T.irr?.length) { const ul = el("ul", "vt-irr"); T.irr.forEach(x => ul.append(el("li", "", vtHy(x)))); part("Se upp med", ul); }
    const go = el("button", "btn good", `Öva ${T.n}`); go.type = "button"; go.onclick = () => vtStart(deck, D, { ...vtOpts(D), t: [T.id], g: "common" }); b.append(go);
    d.append(b);
  };
  if (open) build(); d.addEventListener("toggle", () => { if (d.open) build(); });
  return d;
}
// Sök på grundform, en böjd form (tuvo → tener) eller det svenska ordet
function vtSearch(D, q) {
  const raw = vtNorm(q).replace(/^(to|att) /, ""), k = vtSoft(raw), out = [], seen = new Set(); if (!k) return out;
  const add = (v, note) => { if (!seen.has(v.i) && out.length < 12) { seen.add(v.i); out.push({ v, note }); } };
  D.v.filter(v => vtSoft(v.i) === k).forEach(v => add(v));
  if (!D.idx) {
    const idx = D.idx = new Map(), put = (w, x) => { const y = vtSoft(w); if (!idx.has(y)) idx.set(y, []); idx.get(y).push(x); };
    for (const v of D.v) {
      const pps = new Set();
      for (const T of D.t) (vtForms(v, T.id) || []).forEach((f, p) => { for (const a of vtAccept(f)) { put(a, [v, T, p]); if (T.comp === "pp") pps.add(a.slice(a.lastIndexOf(" ") + 1)); } });
      const part = D.T.get("part"); for (const w of pps) if (!(idx.get(vtSoft(w)) || []).some(x => x[0] === v)) put(w, [v, part, part?.tema ? 1 : 0]);   // allée, andate
    }
  }
  const bare = k.replace(/^(yo|tu|el|ella|usted|nosotros|vosotros|ellos|ellas|ustedes|i|you|he|she|we|they|ich|du|er|sie|es|wir|ihr|je|il|elle|nous|vous|ils|elles|io|lui|lei|noi|voi|loro|eu|ele|ela|nos|eles|elas|voces?) /, "").replace(/^j'/, "");
  for (const x of new Set([k, bare])) {
    const by = new Map();
    for (const [v, T, p] of D.idx.get(x) || []) { if (!by.has(v)) by.set(v, []); by.get(v).push(`${T.n}, ${T.per ? T.per[p][0] : vtSubLabel(D, T, p)}`); }
    for (const [v, a] of by) add(v, `${v.m} · ${a.slice(0, 2).join(" eller ")}${a.length > 2 ? " m.m." : ""}`);
  }
  const words = v => vtNorm(v.m).split(/[ ,():]+/);
  D.v.filter(v => v.sv.some(s => s === raw) || words(v).includes(raw)).forEach(v => add(v));
  const plain = raw === k;   // har du skrivit å, ä, ö eller en accent ska den stämma
  D.v.filter(v => (plain ? vtSoft(v.i) : vtNorm(v.i)).replace(/^(sich |se |s')/, "").startsWith(plain ? k : raw)).forEach(v => add(v));
  D.v.filter(v => words(v).some(w => (plain ? vtSoft(w) : w).startsWith(plain ? k : raw))).forEach(v => add(v));
  return out;
}
function vtVerb(deck, D, v) {
  titleEl.textContent = v.i;
  render("tpl-vt", "verbs-rules");
  goBack = () => vtRules(deck, D); reopen = () => vtVerb(deck, D, v);
  const root = view.querySelector(".vt-view"); root.classList.add("vt-ref");
  const h = el("div", "vt-vhead"), t = el("div", "vt-vhead-tx"); t.append(el("h2", "", (v.pre || "") + v.i), el("p", "muted", v.m)); const say = el("button", "vt-say big"); say.type = "button"; say.innerHTML = VT_IC.say; say.setAttribute("aria-label", "Lyssna på verbet"); say.onclick = () => { speak(v.i); playClass(say, "pop"); };
  h.append(t, el("span", "vt-tag", v.x ? "oregelbundet" : "regelbundet"), say); root.append(h);
  const go = el("button", "btn good", "Öva det här verbet"); go.type = "button"; go.onclick = () => vtStart(deck, D, { ...vtOpts(D), m: vtOpts(D).m === "table" ? "write" : vtOpts(D).m }, [v]); root.append(go);
  const grid = el("div", "vt-grid");
  for (const T of D.t) { if (!v.f[T.id]) continue; const c = el("div", "vt-vt"); const tb = vtTable(D, v, T); tb.querySelector(".vt-title").textContent = T.n; tb.querySelector(".vt-title").append(el("small", "", T.sv)); c.append(tb); const w = vtWhy(D, v, T, 0); if (w.notes.length) c.append(el("p", "vt-vnote", vtHy(w.notes.map(x => x.t).join(" ")))); grid.append(c); }
  root.append(grid);
}
