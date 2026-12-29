"use strict";
// =====================================================================
//  🧠 Smart pluggande – lär dig korten i den smartaste ordningen
// =====================================================================
// Bygger på inlärningsforskning:
//  • Testa dig själv i stället för att läsa om, och sprid ut repetitionen. Det är de två teknikerna med
//    högst nytta i Dunlosky m.fl. (2013), "Improving students' learning with effective learning techniques".
//  • Minnesmodellen FSRS-5 (samma som Anki använder): varje kort har en stabilitet S (hur många dagar
//    minnet håller) och en svårighet D. Kortet repeteras när chansen att du minns det har sjunkit till 90 %.
//  • Förkunskaper först (mastery learning och kunskapsgrafer som hos Math Academy): kort som andra kort
//    bygger på lärs in före de "stora" korten. Ett rätt svar på ett stort kort räknas som en liten
//    repetition av grunderna (Fractional Implicit Repetition), så du slipper repetera dem i onödan.
//    Svarar du fel på ett stort kort kollas grunderna direkt efteråt.
//  • Svårare och svårare: först känna igen (flerval), sedan skriva eller förklara själv.
//  • Successiv återinlärning (Rawson & Dunlosky): fel kommer tillbaka tills de sitter, och igen en annan dag.
//  • Blandat (interleaving): nya kort, repetitioner och olika övningstyper varvas.
//  • Prov i kalendern: repetitionerna läggs så att allt sitter på provdagen (Cepeda m.fl. 2008).
// Minnet sparas i lsKey("smart") och AI:ns samband i lsKey("smartGraph"). Båda synkas med kontot.

// ---------- Minnesmodellen (FSRS-5 med standardparametrar) ----------
const SM_W = [0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046, 1.54575, 0.1192,
  1.01925, 1.9395, 0.11, 0.29605, 2.2698, 0.2315, 2.9898, 0.51655, 0.6621];
const SM_F = 19 / 81, SM_C = -0.5, SM_DAY = 86400000;
const SM_TARGET = 0.9;           // repetera när chansen att minnas har sjunkit till 90 %
const SM_LONG = 21;              // så många dagars stabilitet = "sitter långsiktigt"
const SM_SOON = 30;              // provet är i morgon: så många ord i förhöret
const SM_MAX_ACTIVE_NEW = 3;     // så många nya kort lär du in samtidigt (arbetsminnet rymmer bara några få)
const SM_LENS = [
  { id: "short", icon: "⚡", name: "Snabbt", steps: 14, newMax: 4 },
  { id: "normal", icon: "🎯", name: "Lagom", steps: 28, newMax: 7 },
  { id: "long", icon: "🔥", name: "Mycket", steps: 55, newMax: 12 }
];

const smClampD = d => Math.min(10, Math.max(1, d));
const smD0 = g => smClampD(SM_W[4] - Math.exp(SM_W[5] * (g - 1)) + 1);
// Chansen (0–1) att du minns kortet just nu
function smRet(m, now = Date.now()) {
  if (!m || !m.n || !m.s) return 0;
  return Math.pow(1 + SM_F * Math.max(0, now - m.t) / SM_DAY / m.s, SM_C);
}
// Hur många dagar det tar innan chansen sjunkit till r
function smIvlDays(s, r = SM_TARGET) { return s / SM_F * (Math.pow(r, 1 / SM_C) - 1); }
function smFinish(m) {
  m.s = Math.round(m.s * 1000) / 1000; m.d = Math.round(m.d * 1000) / 1000;
  m.due = Math.round(m.t + smIvlDays(m.s) * SM_DAY);
  if (m.cap) m.due = Math.min(m.due, m.cap);
  return m;
}
// Svåra ord (många fel, se hardIs i app.js): nästa repetition senast om ett dygn, tills ordet sitter
function smHardCap(m, now = Date.now()) {
  if (!m) return m;
  m.cap = now + SM_DAY;
  m.due = Math.min(m.due, m.cap);
  return m;
}
function smHard(key) { return typeof hardIs === "function" && hardIs(key); }
// Ett svar med betyget g: 1 = fel, 2 = svårt/delvis, 3 = rätt, 4 = lätt
function smReview(m, g, now = Date.now()) {
  if (!m || !m.n) return smFinish({ s: SM_W[g - 1], d: smD0(g), t: now, n: 1, l: g === 1 ? 1 : 0, g });
  const days = Math.max(0, (now - m.t) / SM_DAY), R = smRet(m, now);
  const d = smClampD(SM_W[7] * smD0(4) + (1 - SM_W[7]) * (m.d + -SM_W[6] * (g - 3) * (10 - m.d) / 9));
  let s;
  if (days < 0.5) s = m.s * Math.exp(SM_W[17] * (g - 3 + SM_W[18]));   // samma dag (t.ex. ett nytt försök efter fel)
  else if (g === 1) s = Math.min(m.s, SM_W[11] * Math.pow(m.d, -SM_W[12]) * (Math.pow(m.s + 1, SM_W[13]) - 1) * Math.exp(SM_W[14] * (1 - R)));
  else s = m.s * (1 + Math.exp(SM_W[8]) * (11 - m.d) * Math.pow(m.s, -SM_W[9]) * (Math.exp(SM_W[10] * (1 - R)) - 1)
    * (g === 2 ? SM_W[15] : 1) * (g === 4 ? SM_W[16] : 1));
  return smFinish({ s: Math.min(36500, Math.max(0.05, s)), d, t: now, n: m.n + 1, l: (m.l || 0) + (g === 1 ? 1 : 0), g });
}
function smKnown(m, now = Date.now()) { return !!(m && m.n && smRet(m, now) >= 0.8); }
// Behöver kortet repeteras nu? Med ett prov i kalendern ska allt sitta riktigt bra (95 %) på provdagen.
// Då repeteras kortet i god tid, men inte i onödan: bästa mellanrummet är ungefär 15 % av tiden fram till provet.
function smIsDue(m, now, exam) {
  if (!m || !m.n) return false;
  if (m.cap && now >= m.cap) return true;          // svårt ord: senast efter ett dygn
  if (smRet(m, now) < SM_TARGET) return true;
  if (!exam || now >= exam.time || smRet(m, exam.time) >= 0.95) return false;
  return now - m.t >= Math.max(0.5 * SM_DAY, 0.15 * (exam.time - m.t));
}

function smMemAll() { const m = load(lsKey("smart"), {}); return m && typeof m === "object" && !Array.isArray(m) ? m : {}; }
// Sparar ett kort i taget, så att ändringar från andra enheter inte skrivs över
function smMemSet(key, m) { const all = smMemAll(); all[key] = m; save(lsKey("smart"), all); }

// De andra övningarna (Flerval, Flashcards, Äventyr, Förhör mig …) räknas också: rätt svar stärker minnet, fel svar sänker det.
// Ett nytt ord som blev fel får vara nytt, så att Smart pluggande lär ut det från början.
function smNoteOther(item, ok, mode) {
  try {
    const key = hardKeyOf(item), all = smMemAll(), m = all[key] || null;
    if (!key || (!m && !ok)) return;
    all[key] = smReview(m, !ok ? 1 : ["mc", "memory", "adv"].includes(mode) ? 2 : 3, Date.now());
    save(lsKey("smart"), all);
  } catch (e) { console.warn("Smart pluggande:", e); }
}
// Minnet för korten i kartan. Ord du kan sedan tidigare, men som Smart pluggande inte har sett, får ett minne räknat från nivån.
function smMemFor(list) {
  const mem = smMemAll(), now = Date.now();
  for (const n of list) {
    const b = Number(n.item.box?.()) || 0;
    if (mem[n.key]?.n || b < KNOW_BOX) continue;
    const seen = Number(n.item.last?.()) || now - SM_DAY;
    let m = smReview(null, 3, seen);
    m.s = Math.min(60, m.s * Math.pow(1.9, b - 1)); m = smFinish(m);
    mem[n.key] = m;
  }
  return mem;
}
// Svarade du fel på kortet senast?
function smMissed(item) { return !!item && errStat(item).n > 0 && !knowsBox(item.box?.()); }
// Kan du kortet? Samma regel som i kortleken och Provkollen: rätt svar senast
function smKan(ctx, n, now) { return knowsBox(n.item.box?.()) || (!errStat(n.item).n && ["ok", "long"].includes(smStatus(ctx, n, now))); }

// "imorgon", "om 4 dagar" …
function smWhen(ts, now = Date.now()) {
  const a = new Date(now); a.setHours(0, 0, 0, 0);
  const b = new Date(ts); b.setHours(0, 0, 0, 0);
  const days = Math.round((b - a) / SM_DAY);
  if (days <= 0) return ts - now < 3600000 ? "om en stund" : "senare idag";
  if (days === 1) return "imorgon";
  if (days < 14) return `om ${days} dagar`;
  if (days < 60) return `om ${Math.round(days / 7)} veckor`;
  if (days < 730) return `om ${Math.round(days / 30)} månader`;
  return `om ${Math.round(days / 365)} år`;
}
function smPct(x) { return Math.round(100 * x) + " %"; }

// ---------- Samma kort på flera ställen ----------
// En kopia i en kortlek delar minne med originalet i Mina kort
function smCanonMap() {
  const km = new Map(), ids = new Set(cards.map(c => c.id));
  if (typeof klCards === "function") for (const c of klCards()) if (c.src) km.set("k:" + c.id, c.src);
  return item => { const src = km.get(item.key); return src && ids.has(src) ? "c:" + src : (item.key || "t:" + item.sv + "|" + item.es); };
}

// =====================================================================
//  Kunskapskartan: vilka kort bygger på andra kort?
// =====================================================================
// Kort A är en förkunskap till kort B om A:s ord eller begrepp finns i B (t.ex. "kostnad" i förklaringen av
// "Täckningsbidrag", eller "gato" i meningen "Tengo un gato"). Ändelser räknas inte (kostnad/kostnaderna).
const SM_LEAD = new Set(["el", "la", "los", "las", "lo", "un", "una", "unos", "unas", "att", "en", "ett", "the", "a", "an", "to",
  "der", "die", "das", "den", "dem", "des", "ein", "eine", "einen", "le", "les", "l", "il", "gli", "uno", "i"]);
const SM_SUF = ["arnas", "ernas", "ornas", "heten", "erna", "arna", "orna", "ande", "ende", "ados", "adas", "idos", "idas",
  "ado", "ada", "ido", "ida", "are", "het", "ens", "ets", "ar", "er", "or", "en", "et", "na", "es", "os", "as", "a", "e", "o", "s", "n", "t"];
const SM_SUF_SET = new Set([...SM_SUF, "", "ns", "rna", "ita", "ito", "itas", "itos", "ing", "ingar", "ingen"]);
function smToks(s) { return stripAccents(String(s || "").toLowerCase()).replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter(Boolean); }
function smStem(t) {
  for (const s of SM_SUF) if (t.endsWith(s) && t.length - s.length >= Math.max(3, t.length - 4)) return t.slice(0, -s.length);
  return t;
}
// Ordet/begreppet på ett kort, utan artikel ("el perro" → perro). null om kortet är en hel mening.
function smTermOf(text, maxTok) {
  let t = smToks(text);
  while (t.length > 1 && SM_LEAD.has(t[0])) t = t.slice(1);
  if (!t.length || t.length > maxTok || t.join("").length < 3 || (t.length === 1 && t[0].length < 3)) return null;
  return t.map(tok => ({ tok, st: smStem(tok) }));
}
function smMatchTok(c, t) {
  if (c === t.tok) return true;
  if (c.startsWith(t.tok)) return c.length - t.tok.length <= 5;                    // budget → budgeten
  if (t.st !== t.tok && t.st.length >= 4 && c.startsWith(t.st)) {                  // skulder → skuld
    const rest = c.slice(t.st.length);
    return rest.length <= 5 && (t.st.length >= 5 || SM_SUF_SET.has(rest));
  }
  return false;
}
function smFind(content, term) {
  outer: for (let i = 0; i + term.length <= content.length; i++) {
    for (let j = 0; j < term.length; j++) if (!smMatchTok(content[i + j], term[j])) continue outer;
    return true;
  }
  return false;
}
// Bygger kartan. nodes: [{ key, sv, es }]. extra: samband från AI:n, [[B, A]] = B bygger på A.
function smGraph(nodes, lang, extra = []) {
  const edges = new Map(), keys = new Set(nodes.map(n => n.key));
  const addEdge = (b, a) => { if (a === b || !keys.has(a) || !keys.has(b)) return; if (!edges.has(b)) edges.set(b, new Set()); edges.get(b).add(a); };
  const info = nodes.map(n => {
    const svT = smToks(n.sv), esT = smToks(n.es);
    return { n, svT, esT, termSv: smTermOf(n.sv, lang ? 3 : 4), termEs: lang ? smTermOf(n.es, 3) : null,
      pre: new Set([...svT, ...esT].map(t => t.slice(0, 3))) };
  });
  for (const X of info) {
    const terms = [];
    if (X.termSv) terms.push(["sv", X.termSv]);
    if (X.termEs) terms.push(["es", X.termEs]);
    if (!terms.length) continue;
    for (const Y of info) {
      if (Y === X) continue;
      for (const [side, term] of terms) {
        if (!Y.pre.has(term[0].tok.slice(0, 3))) continue;
        let hit;
        if (lang) { const cont = side === "sv" ? Y.svT : Y.esT; hit = cont.length > term.length && smFind(cont, term); }
        else hit = (Y.svT.length > term.length && smFind(Y.svT, term)) || smFind(Y.esT, term);
        if (hit) { addEdge(Y.n.key, X.n.key); break; }
      }
    }
  }
  for (const [b, a] of extra) addEdge(b, a);
  // Inga cirklar: börja med de största korten, så att det är de små grunderna som får vara kvar som förkunskap
  const state = new Map();
  const visit = k => {
    state.set(k, 1);
    for (const p of [...(edges.get(k) || [])]) {
      const s = state.get(p);
      if (s === 1) edges.get(k).delete(p);
      else if (!s) visit(p);
    }
    state.set(k, 2);
  };
  [...nodes].sort((a, b) => (b.sv.length + b.es.length) - (a.sv.length + a.es.length)).forEach(n => { if (!state.get(n.key)) visit(n.key); });
  // Bara direkta förkunskaper: bygger B på A och C, och C bygger på A, räcker det att B bygger på C
  const anc = new Map();
  const ancestors = k => {
    if (anc.has(k)) return anc.get(k);
    const s = new Set(); anc.set(k, s);
    for (const p of edges.get(k) || []) { s.add(p); for (const a of ancestors(p)) s.add(a); }
    return s;
  };
  for (const ps of edges.values()) for (const p of [...ps]) for (const q of ps) if (q !== p && ancestors(q).has(p)) { ps.delete(p); break; }
  // Ord som finns i nästan alla kort ("hay", "es") säger inget – de tas bort ur kartan
  const outCount = new Map();
  for (const ps of edges.values()) for (const p of ps) outCount.set(p, (outCount.get(p) || 0) + 1);
  const generic = new Set([...outCount].filter(([, c]) => c > Math.max(12, nodes.length * 0.5)).map(([k]) => k));
  if (generic.size) for (const ps of edges.values()) for (const g of generic) ps.delete(g);
  return edges;
}
// Nivåer (0 = grund) och åt andra hållet: vilka kort bygger på det här?
function smLinks(edges, keys) {
  const pre = new Map(), post = new Map(), level = new Map();
  for (const k of keys) { pre.set(k, []); post.set(k, []); }
  for (const [b, ps] of edges) {
    if (!pre.has(b)) continue;
    for (const a of ps) if (pre.has(a)) { pre.get(b).push(a); post.get(a).push(b); }
  }
  const lv = k => {
    if (level.has(k)) return level.get(k);
    level.set(k, 0);
    let m = 0;
    for (const p of pre.get(k) || []) m = Math.max(m, lv(p) + 1);
    level.set(k, m);
    return m;
  };
  keys.forEach(lv);
  let n = 0; for (const v of pre.values()) n += v.length;
  return { pre, post, level, edgeCount: n };
}

// ---------- AI:n hittar samband som inte syns i texten ----------
function smGraphCache() { const c = load(lsKey("smartGraph"), null); return c && Array.isArray(c.links) ? c : null; }
// Korten som AI:n behöver titta på: sambanden mellan de vanligaste orden finns redan (hjarnkarta.js)
function smAiCards(nodes) { return isLanguage() ? nodes.filter(n => !hkFind(n.sv)) : nodes; }
const SM_AI_BATCH = 300, SM_AI_OLD = 400;   // så många kort läses åt gången, och så många gamla namn följer med
let smAiRunning = null;
// Vad ska läsas? Kort som redan är genomletade läses inte igen, bara deras namn skickas med. all = börja om från början.
function smAiJob(list, all = false) {
  const nodes = smAiCards(list), done = new Set(all ? [] : smGraphCache()?.keys || []);
  const fresh = nodes.filter(n => !done.has(n.key));
  // Korta kort först bland de gamla: det är de som brukar vara grunder till andra
  const old = nodes.filter(n => done.has(n.key)).sort((a, b) => a.sv.length + a.es.length - b.sv.length - b.es.length);
  const batches = []; for (let i = 0; i < fresh.length; i += SM_AI_BATCH) batches.push(fresh.slice(i, i + SM_AI_BATCH));
  let micro = 0, before = old.length; const p = aiTier() === "premium";
  for (const b of batches) { micro += 1500 + b.length * (p ? HK_COST.linkSonnet : HK_COST.linkHaiku) + Math.min(SM_AI_OLD, before) * (p ? HK_COST.oldSonnet : HK_COST.oldHaiku); before += b.length; }
  return { nodes, fresh, old, batches, micro, all };
}
// Läser bunt för bunt. Varje bunt sparas direkt, så att inget är förlorat om nätet försvinner mitt i. Svarar med antalet nya samband.
async function smAiGraph(job) {
  const ai = aiConfig(), forCfg = activeId, key = keyFor(forCfg, "smartGraph"), short = n => (isLanguage() ? n.sv + " = " + n.es : n.sv).slice(0, 60);
  let old = job.old.slice(), first = job.all, found = 0;
  const run = async () => {
    for (const list of job.batches) {
      const with0 = old.slice(0, SM_AI_OLD), at = list.length, node = i => i < at ? list[i] : with0[i - at];
      const r = await fetchJson(ai.url.replace(/\/+$/, ""), {
        method: "POST", headers: aiHeaders(ai),
        body: JSON.stringify({ mode: "graph", cfg: aiCfgPayload(), cards: list.map((n, i) => ({ i, f: n.sv.slice(0, 160), b: n.es.slice(0, 220) })), old: with0.map((n, i) => [at + i, short(n)]) })
      }, 120000);
      if (with0.length && r.old === undefined) throw new Error("Servern är inte uppdaterad än");
      const links = (Array.isArray(r.links) ? r.links : []).map(([b, a]) => [node(b)?.key, node(a)?.key]).filter(([b, a]) => a && b && a !== b);
      const c = first ? null : load(key, null), have = Array.isArray(c?.links) ? c.links : [], seen = new Set(have.map(l => l.join("\n")));
      const add = links.filter(l => !seen.has(l.join("\n")) && seen.add(l.join("\n")));
      found += add.length; first = false;
      save(key, { keys: [...new Set([...(c?.keys || []), ...list.map(n => n.key)])], links: [...have, ...add], at: Date.now() });
      old = [...list, ...old].sort((a, b) => a.sv.length + a.es.length - b.sv.length - b.es.length);
    }
    return found;
  };
  smAiRunning = run();
  try { return await smAiRunning; } finally { smAiRunning = null; }
}

// =====================================================================
//  Planen: vad ska övas, och i vilken ordning?
// =====================================================================
// "När är provet?": svaret gäller leken och glöms när dagen har gått (I morgon) eller efter provet (Den här veckan)
const SM_WHEN = [["morgon", "I morgon", "kort och effektivt"], ["vecka", "Den här veckan", "allt ska sitta"], ["nej", "Inget prov", "i lugn takt"]];
function smWhenKey(deck) { return String(deck.id || "mina").split("|")[0]; }
function smWhenSet(deck, v) {
  const all = load(lsKey("smWhen"), {}) || {}, now = Date.now();
  for (const k of Object.keys(all)) if (!all[k] || all[k].till < now) delete all[k];
  const end = d => { const x = new Date(); x.setDate(x.getDate() + d); x.setHours(8, 0, 0, 0); return x.getTime(); };
  all[smWhenKey(deck)] = { v, till: v === "vecka" ? end(5) : end(1) };
  save(lsKey("smWhen"), all);
}
// Det du har svarat, annars det som står i kalendern
function smWhenGet(deck) {
  const s = (load(lsKey("smWhen"), {}) || {})[smWhenKey(deck)], cal = smExamCal(deck);
  if (s && s.till > Date.now()) return { v: s.v, till: s.till, cal, own: true };
  return { v: !cal || cal.days > 7 ? "nej" : cal.days <= 1 ? "morgon" : "vecka", cal, own: false };
}
function smExamFor(deck) {
  const w = smWhenGet(deck);
  if (!w.own) return w.cal;
  if (w.v === "nej") return null;
  if (w.cal && (w.v === "morgon" ? w.cal.days <= 1 : w.cal.days > 1 && w.cal.days <= 7)) return w.cal;
  return { ex: {}, own: true, time: w.till, days: Math.max(0, Math.round((new Date(w.till).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / SM_DAY)) };
}
function smExamCal(deck) {
  if (typeof upcomingExams !== "function") return null;
  const list = upcomingExams().filter(e => e.cfg === activeId);
  let ex = null;
  if (String(deck.id || "").startsWith("exam:")) ex = list.find(e => "exam:" + e.id === deck.id);
  else if (deck.klId) ex = list.find(e => examDeckIds(e).has(deck.klId));
  else ex = list[0];
  if (!ex) return null;
  const d = keyToDate(ex.date); d.setHours(8, 0, 0, 0);
  return { ex, time: d.getTime(), days: daysUntil(ex.date) };
}
// Läser in korten, minnet och kunskapskartan
function smBuild(deck) {
  const lang = isLanguage(), canon = smCanonMap(), nodes = new Map(), all = [];
  const add = (it, inDeck) => {
    if (!it || !it.sv || !it.es) return;
    const key = canon(it);
    if (nodes.has(key)) return;
    const n = { key, item: it, sv: it.sv, es: it.es, inDeck, idx: all.length };
    nodes.set(key, n); all.push(n);
  };
  deck.items.forEach(it => add(it, true));
  // Förkunskaper kan finnas i Mina kort även när du övar en kortlek eller en kategori
  // Samma ord en gång till (en kopia i Mina kort) är ingen förkunskap
  const same = it => (it.sv + "|" + it.es).trim().toLowerCase(), have = new Set(all.map(same));
  if (typeof myCardsDeck === "function") myCardsDeck(cards.filter(c => c.sv && c.es)).items.forEach(it => { if (!have.has(same(it))) add(it, false); });
  const cache = smGraphCache();
  const edges = smGraph(all, lang, (cache?.links || []).filter(([b, a]) => nodes.has(b) && nodes.has(a)));
  // Kort utanför leken är bara med om något kort i leken bygger på dem
  const keep = new Set(all.filter(n => n.inDeck).map(n => n.key));
  for (const [b, ps] of edges) if (keep.has(b) && nodes.get(b).inDeck) for (const a of ps) keep.add(a);
  for (const n of all) if (!keep.has(n.key)) nodes.delete(n.key);
  const list = all.filter(n => nodes.has(n.key));
  const links = smLinks(edges, list.map(n => n.key));
  return { deck, lang, nodes, list, ...links, mem: smMemFor(list), exam: smExamFor(deck), aiLinks: cache?.links?.length || 0, aiDone: !!cache };
}
// Hur många steg blir det ungefär? Ett nytt kort tar minst tre (se, känna igen, skriva själv) och en del kommer tillbaka.
function smEst(plan, len) {
  const base = Math.min(len.steps * 1.3, plan.dueTake * 1.15 + plan.planned.length * 3.4), extra = Math.min(plan.known.length, Math.max(0, len.steps - Math.ceil(base)));
  return { extra, cards: plan.dueTake + plan.planned.length + extra, steps: Math.max(1, Math.round(base + extra)) };
}
// Din egen takt: sekunder per steg i den här konfigen, mätt medan du övar (utan AI). Pauser räknas inte. null = för få svar än.
const SM_PACE_MIN = 20, SM_PACE_KEEP = 80;
function smPaceAll() { const p = load(lsKey("smartPace"), null); return Array.isArray(p) ? p.filter(x => x > 0) : []; }
function smPaceAdd(sec) { if (sec >= 0.7) save(lsKey("smartPace"), [...smPaceAll(), Math.round(Math.min(sec, 180) * 10) / 10].slice(-SM_PACE_KEEP)); }
function smPace() {
  const p = smPaceAll().sort((a, b) => a - b); if (p.length < SM_PACE_MIN) return null;
  const c = Math.floor(p.length / 10), m = p.slice(c, p.length - c);   // de snabbaste och långsammaste räknas inte
  return m.reduce((a, b) => a + b, 0) / m.length;
}
function smTime(steps) { const s = smPace(); return s ? `${Math.max(1, Math.round(steps * s / 60))} min` : ""; }
// Status för ett kort: long (sitter), ok (kan), due (snart glömt), fresh (nytt), locked (grunderna saknas)
function smStatus(ctx, n, now = Date.now()) {
  const m = ctx.mem[n.key];
  if (!m || !m.n) return (ctx.pre.get(n.key) || []).some(p => !smKnown(ctx.mem[p], now)) ? "locked" : "fresh";
  if (smMissed(n.item) || smIsDue(m, now, ctx.exam)) return "due";
  return m.s >= SM_LONG ? "long" : "ok";
}
function smCounts(ctx) {
  const c = { long: 0, ok: 0, due: 0, fresh: 0, locked: 0, kan: 0 }, now = Date.now();
  for (const n of ctx.list) if (n.inDeck) { c[smStatus(ctx, n, now)]++; if (smKan(ctx, n, now)) c.kan++; }
  return c;
}
function smPlan(ctx, len) {
  const { mem, exam } = ctx, now = Date.now();
  const lv = n => ctx.level.get(n.key) || 0, deps = n => (ctx.post.get(n.key) || []).length;
  const due = [], fresh = [], known = [];
  for (const n of ctx.list) {
    const m = mem[n.key];
    if (!m || !m.n) fresh.push(n);
    else if (smMissed(n.item) || smIsDue(m, now, exam)) due.push(n);
    else known.push(n);
  }
  // Repetition: de avancerade korten först – sitter de så räknas grunderna som repeterade på köpet
  due.sort((a, b) => smHard(b.key) - smHard(a.key) || lv(b) - lv(a) || smRet(mem[a.key], now) - smRet(mem[b.key], now));
  // Nya kort: grunderna först (kort som många andra bygger på), sedan i lekens ordning
  fresh.sort((a, b) => lv(a) - lv(b) || deps(b) - deps(a) || a.idx - b.idx);
  // Förstärk: det som sitter sämst
  known.sort((a, b) => smRet(mem[a.key], now) - smRet(mem[b.key], now) || mem[b.key].d - mem[a.key].d);
  // Hur många nya hinns med? Repetitionerna går först, men lite nytt blir det nästan alltid.
  const dueTake = Math.min(due.length, Math.max(0, len.steps - 3));
  let newCap = Math.min(len.newMax, Math.floor((len.steps - dueTake) / 3));
  if (due.length <= len.steps * 2) newCap = Math.max(newCap, Math.min(1, fresh.length));
  const willKnow = new Set(Object.keys(mem).filter(k => smKnown(mem[k], now)));
  const planned = [], locked = [];
  for (const n of fresh) {
    const missing = (ctx.pre.get(n.key) || []).filter(p => !willKnow.has(p));
    if (!missing.length) { if (planned.length < newCap) { planned.push(n); willKnow.add(n.key); } }
    else locked.push(n);
  }
  return {
    due, fresh, known, planned, locked, newCap, dueTake,
    foundations: planned.filter(n => deps(n) > 0),
    big: planned.filter(n => (ctx.pre.get(n.key) || []).length > 0),
    lockedKeys: new Set(locked.map(n => n.key))
  };
}

// =====================================================================
//  Ikoner och små byggstenar
// =====================================================================
const SM_EDGES = ["M13 49 L22 31", "M32 51 L22 31", "M32 51 L43 29", "M52 47 L43 29", "M22 31 L32 13", "M43 29 L32 13"];
function smIcon(cls = "") {
  return `<svg class="sm-ic ${cls}" viewBox="0 0 64 64" aria-hidden="true">
    <g fill="none" stroke="#868e96" stroke-width="3.2" stroke-linecap="round">${SM_EDGES.map(d => `<path d="${d}"/>`).join("")}</g>
    <g class="sm-ic-flow" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="2 26">${SM_EDGES.map(d => `<path d="${d}"/>`).join("")}</g>
    <circle class="sn s1" cx="13" cy="49" r="6.5" fill="#2fb344" stroke="#fff" stroke-width="2.2"/>
    <circle class="sn s2" cx="32" cy="51" r="6.5" fill="#2fb344" stroke="#fff" stroke-width="2.2"/>
    <circle class="sn s3" cx="52" cy="47" r="6.5" fill="#2fb344" stroke="#fff" stroke-width="2.2"/>
    <circle class="sn s4" cx="22" cy="31" r="7" fill="#1c9be6" stroke="#fff" stroke-width="2.2"/>
    <circle class="sn s5" cx="43" cy="29" r="7" fill="#1c9be6" stroke="#fff" stroke-width="2.2"/>
    <circle class="sn s6" cx="32" cy="13" r="8.5" fill="#f59f00" stroke="#fff" stroke-width="2.2"/>
    <path class="sn s6" d="M32 8.6l1.4 2.9 3.1.4-2.3 2.2.6 3.1-2.8-1.5-2.8 1.5.6-3.1-2.3-2.2 3.1-.4z" fill="#fff"/>
  </svg>`;
}
const SM_STATE = {
  long: { name: "Sitter", color: "#2f9e44", desc: "Sitter långsiktigt" },
  ok: { name: "Kan", color: "#1c7ed6", desc: "Kan – repeteras senare" },
  due: { name: "Snart glömt", color: "#f76707", desc: "Dags att repetera" },
  fresh: { name: "Nya", color: "#adb5bd", desc: "Nytt kort" },
  locked: { name: "Låsta", color: "#7950f2", desc: "Låst – grunderna först" }
};
function smShort(text, max = 34) { const t = String(text || "").replace(/\s+/g, " ").trim(); return t.length > max ? t.slice(0, max - 1) + "…" : t; }
// Kortets "namn": begreppet i ämnen, ordet på målspråket i språk
function smName(ctx, n) { return ctx.lang ? n.es : n.sv; }
function smChip(ctx, key, cls = "") {
  const n = ctx.nodes.get(key);
  const c = el("span", "sm-chip " + cls, smShort(n ? smName(ctx, n) : "?", 26));
  if (n) { const st = smStatus(ctx, n); c.style.setProperty("--dot", SM_STATE[st].color); c.title = `${n.sv} – ${n.es}\n${SM_STATE[st].desc}`; }
  return c;
}
// Stapeln som visar hur bra du kan korten
function smMasteryEl(ctx, before = null) {
  const c = smCounts(ctx), n = c.long + c.ok + c.due + c.fresh + c.locked, total = n || 1;
  const wrap = el("div", "sm-mast");
  const pct = Math.round(100 * c.kan / total);
  const head = el("div", "sm-mast-head");
  const big = el("b", "sm-mast-pct", pct + " %");
  head.append(big, el("span", "", `Du kan ${c.kan} av ${n} kort`));
  if (before) {
    const was = Math.round(100 * (before.kan ?? before.long + before.ok) / total);
    if (pct > was) head.append(el("span", "sm-mast-up", `▲ ${pct - was} %`));
  }
  const bar = el("div", "sm-mast-bar");
  for (const k of ["long", "ok", "due", "fresh", "locked"]) {
    if (!c[k]) continue;
    const seg = el("i", "seg-" + k); seg.style.setProperty("--w", (100 * c[k] / total) + "%"); seg.style.background = SM_STATE[k].color;
    seg.title = `${SM_STATE[k].name}: ${c[k]}`;
    bar.append(seg);
  }
  const legend = el("div", "sm-legend");
  for (const k of ["long", "ok", "due", "fresh", "locked"]) {
    if (!c[k]) continue;
    const it = el("span", "sm-leg"); it.style.setProperty("--dot", SM_STATE[k].color);
    it.append(el("b", "", String(c[k])), document.createTextNode(" " + SM_STATE[k].name.toLowerCase()));
    legend.append(it);
  }
  wrap.append(head, bar, legend);
  return wrap;
}

// ---------- Kunskapskartan som bild ----------
function smMapEl(ctx) {
  const box = el("div", "sm-map");
  const linked = ctx.list.filter(n => (ctx.pre.get(n.key) || []).length || (ctx.post.get(n.key) || []).length);
  if (!linked.length) {
    box.classList.add("empty");
    box.append(el("p", "muted", ctx.list.length < 2 ? "Lägg till fler kort så ritar Elliot en karta över hur de hänger ihop."
      : "Elliot hittade inga kort som bygger på varandra – de övas fritt blandat. Har du begrepp som förklaras med andra begrepp hamnar de här."));
    return box;
  }
  // Högst 42 kort i bilden: de som hänger ihop med flest andra
  const deg = n => (ctx.pre.get(n.key) || []).length + (ctx.post.get(n.key) || []).length;
  const shown = new Set(linked.sort((a, b) => deg(b) - deg(a)).slice(0, 42).map(n => n.key));
  const rows = new Map();
  for (const k of shown) { const l = ctx.level.get(k) || 0; if (!rows.has(l)) rows.set(l, []); rows.get(l).push(ctx.nodes.get(k)); }
  const levels = [...rows.keys()].sort((a, b) => a - b);
  // Grunderna längst ner, de stora korten högst upp. Ordningen i varje rad följer förkunskaperna, så att linjerna korsar varandra så lite som möjligt.
  // Bredden anpassas efter den största nivån; får inte alla plats bryts nivån i flera rader nära varandra
  const avail = Math.min(view.clientWidth || 400, 760) - 44;
  const PER = Math.max(3, Math.min(6, Math.floor(avail / 72))), maxRow = Math.max(...levels.map(l => rows.get(l).length));
  const W = Math.max(300, Math.min(PER, maxRow) * 72), pos = new Map(), lines = [];
  for (const l of levels) {
    const list = rows.get(l);
    if (l > 0) {
      const xOf = n => { const xs = (ctx.pre.get(n.key) || []).filter(k => pos.has(k)).map(k => pos.get(k).x); return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : W / 2; };
      list.sort((a, b) => xOf(a) - xOf(b));
    }
    for (let i = 0, j = 0; i < list.length; i += PER, j++) {
      const chunk = list.slice(i, i + PER);
      lines.push({ l, nodes: chunk });
      chunk.forEach((n, k) => pos.set(n.key, { x: (W / (chunk.length + 1)) * (k + 1) + (j % 2 ? 20 : 0), y: 0, alt: k % 2 }));
    }
  }
  const ys = [];
  let acc = 0, prevL = null;
  for (const line of lines) { acc += prevL === null ? 0 : line.l === prevL ? 62 : 96; ys.push(acc); prevL = line.l; }
  const H = acc + 88;
  lines.forEach((line, r) => line.nodes.forEach(n => { pos.get(n.key).y = H - 48 - ys[r]; }));
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`); svg.setAttribute("class", "sm-map-svg");
  svg.style.maxWidth = Math.round(W * 1.3) + "px";
  svg.setAttribute("role", "img"); svg.setAttribute("aria-label", "Kunskapskarta: grunderna längst ner, korten som bygger på dem ovanför");
  const gE = document.createElementNS(NS, "g"), gN = document.createElementNS(NS, "g");
  gE.setAttribute("class", "sm-edges");
  let ei = 0;
  for (const k of shown) for (const p of ctx.pre.get(k) || []) {
    if (!pos.has(p)) continue;
    const a = pos.get(p), b = pos.get(k), path = document.createElementNS(NS, "path");
    const my = (a.y + b.y) / 2;
    path.setAttribute("d", `M${a.x} ${a.y - 15} C${a.x} ${my}, ${b.x} ${my}, ${b.x} ${b.y + 15}`);
    path.style.setProperty("--i", ei++);
    path.dataset.a = p; path.dataset.b = k;
    gE.append(path);
  }
  const info = el("div", "sm-map-info");
  info.append(el("small", "muted", "Tryck på en prick för att se vad kortet bygger på."));
  let ni = 0;
  for (const k of shown) {
    const n = ctx.nodes.get(k), p = pos.get(k), st = smStatus(ctx, n);
    const g = document.createElementNS(NS, "g");
    g.setAttribute("class", "sm-node st-" + st); g.setAttribute("tabindex", "0"); g.setAttribute("role", "button");
    g.style.setProperty("--i", ni++); g.style.setProperty("--c", SM_STATE[st].color);
    g.setAttribute("transform", `translate(${p.x} ${p.y})`);
    const c = document.createElementNS(NS, "circle"); c.setAttribute("r", "14");
    // Varannan etikett lite längre ner, så att grannarnas namn inte krockar
    const t = document.createElementNS(NS, "text"); t.setAttribute("y", p.alt ? "42" : "28"); t.textContent = smShort(smName(ctx, n), 13);
    const tt = document.createElementNS(NS, "title"); tt.textContent = `${n.sv} – ${n.es}`;
    g.append(tt, c, t);
    if (st === "locked") { const lk = document.createElementNS(NS, "text"); lk.setAttribute("class", "sm-lock"); lk.setAttribute("y", "5"); lk.textContent = "🔒"; g.append(lk); }
    else if (st === "long") { const lk = document.createElementNS(NS, "text"); lk.setAttribute("class", "sm-lock"); lk.setAttribute("y", "5"); lk.textContent = "★"; g.append(lk); }
    const pick = () => {
      gN.querySelectorAll(".sm-node.on").forEach(x => x.classList.remove("on"));
      g.classList.add("on");
      gE.querySelectorAll("path").forEach(pth => pth.classList.toggle("hl", pth.dataset.a === k || pth.dataset.b === k));
      info.innerHTML = "";
      const head = el("div", "sm-mi-head");
      head.append(el("b", "", n.sv), el("span", "sm-mi-st", SM_STATE[st].desc));
      head.querySelector(".sm-mi-st").style.setProperty("--dot", SM_STATE[st].color);
      info.append(head, el("p", "", smShort(n.es, 160)));
      const pre = ctx.pre.get(k) || [], post = ctx.post.get(k) || [];
      if (pre.length) { const r = el("div", "sm-mi-row"); r.append(el("small", "", "Bygger på:"), ...pre.map(x => smChip(ctx, x))); info.append(r); }
      if (post.length) { const r = el("div", "sm-mi-row"); r.append(el("small", "", "Behövs för:"), ...post.slice(0, 8).map(x => smChip(ctx, x))); info.append(r); }
      const m = ctx.mem[k];
      if (m && m.n) info.append(el("small", "muted", `Chans att du minns det nu: ${smPct(smRet(m))} · nästa repetition ${smWhen(m.due)}`));
      playClass(info, "pop-in");
    };
    g.addEventListener("click", pick);
    g.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(); } });
    gN.append(g);
  }
  svg.append(gE, gN);
  const legend = el("div", "sm-legend small");
  for (const k of ["long", "ok", "due", "fresh", "locked"]) { const it = el("span", "sm-leg", SM_STATE[k].name); it.style.setProperty("--dot", SM_STATE[k].color); legend.append(it); }
  box.append(svg, legend, info);
  if (linked.length > shown.size) box.append(el("small", "muted sm-map-more", `+ ${linked.length - shown.size} kort till som hänger ihop`));
  return box;
}

// =====================================================================
//  Startsidan för Smart pluggande: planen
// =====================================================================
function lang1() { return isLanguage(); }
// Kunskapskartan kan visas platt (förkunskaperna) eller i 3D som moln, galax eller hjärna
const SM_VIEWS = [
  { id: "karta", icon: "🗺️", name: "Karta", title: "Platt karta: grunderna längst ner" },
  { id: "moln", icon: "☁️", name: "Moln", title: "3D: kategorierna som glödande moln" },
  { id: "galax", icon: "🌌", name: "Galax", title: "3D: kategorierna som spiralarmar runt ett svart hål" },
  { id: "hjarna", icon: "🧠", name: "Hjärna", title: "3D: kategorierna som delar av en hjärna" }
];
function smView() { const v = load("app.smView", "karta"); return SM_VIEWS.some(o => o.id === v) ? v : "karta"; }
function smLen() { return SM_LENS.find(l => l.id === load("app.smartLen", "normal")) || SM_LENS[1]; }
function showSmart(deck) {
  titleEl.textContent = "Smart pluggande";
  goBack = deck.back; reopen = () => showSmart(deck);
  render("tpl-smart", "smart");
  let ctx = smBuild(deck);
  const L = sideLabels();
  $("#smIcon").innerHTML = smIcon(); if (typeof lbSmart === "function") lbSmart($("#smIcon"));
  $("#smTitle").textContent = deck.name || "Mina kort";
  if (deck.color && typeof klPaint === "function") klPaint($("#smHero"), deck.color);

  function draw() {
    const len = smLen(), plan = smPlan(ctx, len), c = smCounts(ctx);
    const deckN = ctx.list.filter(n => n.inDeck).length;
    $("#smSub").textContent = `${deckN} kort` + (ctx.edgeCount ? ` · ${ctx.edgeCount} samband` : "");
    // Prov i kalendern
    const ex = $("#smExam");
    ex.classList.toggle("hidden", !ctx.exam || !!ctx.exam.own);
    if (ctx.exam && !ctx.exam.own) {
      ex.innerHTML = "";
      const d = ctx.exam.days;
      ex.append(el("span", "sm-exam-ic", d === 0 ? "🍀" : "📅"),
        el("span", "", `${ctx.exam.ex.title || "Prov"} ${d === 0 ? "idag" : d === 1 ? "imorgon" : `om ${d} dagar`} – planen ser till att allt sitter på provdagen.`));
    }
    // När är provet? Finns det i kalendern är rätt svar redan valt
    const when = smWhenGet(deck).v, soon = when === "morgon" && deckN >= 2 && typeof runForhor === "function";
    $("#smWhen").replaceChildren(...SM_WHEN.map(([v, name, sub]) => {
      const b = el("button", "sm-len" + (v === when ? " on" : "")); b.type = "button"; b.setAttribute("aria-pressed", v === when);
      b.append(el("b", "", name), el("small", "", sub));
      b.onclick = () => { if (v === smWhenGet(deck).v) return; smWhenSet(deck, v); showSmart(deck); playClass(view.querySelector("#smWhen .on"), "pop"); };
      return b;
    }));
    $("#smLens").classList.toggle("hidden", soon); $("#smLensH").classList.toggle("hidden", soon);
    // Hur mycket? Antalet kort, och tiden när appen vet hur snabb du är här
    const lens = $("#smLens"), kort = n => n === 1 ? "1 kort" : n + " kort";
    lens.innerHTML = "";
    for (const l of SM_LENS) {
      const b = el("button", "sm-len" + (l.id === len.id ? " on" : "")), e = smEst(smPlan(ctx, l), l), t = smTime(e.steps);
      b.type = "button"; b.setAttribute("aria-pressed", l.id === len.id);
      b.append(el("span", "sm-len-ic", l.icon), el("b", "", l.name), el("small", "", kort(e.cards)));
      if (t) b.append(el("small", "sm-len-t", "ca " + t));
      b.onclick = () => { save("app.smartLen", l.id); draw(); playClass(lens.querySelector(".on"), "pop"); };
      lens.append(b);
    }
    // Dagens plan på en rad i knappen
    const nNew = plan.planned.length, est = smEst(plan, len), t = smTime(est.steps);
    $("#smStart").disabled = deckN < 2;
    $("#smStartSub").textContent = deckN < 2 ? "Lägg till minst 2 kort först"
      : [plan.dueTake && `${plan.dueTake} att repetera`, nNew && (nNew === 1 ? "1 nytt kort" : `${nNew} nya kort`), est.extra && `${est.extra} att förstärka`, t && `ca ${t} för dig`].filter(Boolean).join(" · ") || "Inga kort att öva just nu";
    if (soon) {
      const nF = Math.min(deckN, SM_SOON);
      $("#smStart").querySelector("b").textContent = "Starta med ett förhör";
      $("#smStartSub").textContent = deckN > nF ? `${nF} av ${deckN} ord, de du inte kan först` : `${nF} ord · sedan bara de du missar`;
    }
    // Det som är bra att veta om planen, i hela meningar
    const nB = plan.foundations.length, nL = c.locked, info = $("#smPlan"), lines = [];
    if (soon) lines.push(["📝", "Först ett förhör: varje ord en gång"], ["🎯", "Sedan övar du bara på orden du missade"], ["😴", "Sov ordentligt. Då fastnar det du har övat på"]);
    else if (deckN >= 2) {
      if (nB) lines.push(["🧱", nB === nNew ? (nNew === 1 ? "Det nya kortet är en grund som andra kort bygger på" : "Alla de nya är grunder som andra kort bygger på") : `${nB} av de nya är ${nB === 1 ? "en grund" : "grunder"} som andra kort bygger på`]);
      if (nL) lines.push(["🔒", `${kort(nL)} låses upp när grunderna sitter`]);
      if (!plan.dueTake && !nNew && !nL) lines.push(["💪", "Allt är inlärt. Du förstärker korten som sitter sämst"]);
    }
    info.replaceChildren(...lines.map(([ic, tx]) => { const p = el("p"); p.append(el("span", "sm-plan-ic", ic), el("span", "", tx)); return p; }));
    info.classList.toggle("hidden", !lines.length);
    // Hur bra kan du korten?
    const mast = $("#smMastery");
    mast.innerHTML = ""; mast.append(smMasteryEl(ctx));
    if (typeof klHardButton === "function") { const hb = klHardButton(deck.name || "Mina kort", () => klHardFromDeck(deck)); if (hb) mast.append(hb); }
    const mb = $("#smMapSub0"); if (mb) mb.textContent = ctx.edgeCount ? `Se hur korten hänger ihop · ${ctx.edgeCount} samband` : "Se hur korten hänger ihop";
  }
  $("#smMapBtn").onclick = () => showSmartMap(deck);
  const tomorrow = () => smWhenGet(deck).v === "morgon" && typeof runForhor === "function";
  $("#smStart").onclick = () => { if (ctx.list.length < 2) return; if (tomorrow()) runForhor({ ...deck, direct: true, back: () => showSmart(deck) }, { n: SM_SOON }); else smartPlay(deck, smLen(), ctx); };
  draw();
  const run = tomorrow() ? null : smRunGet(deck);
  if (run && ctx.list.length >= 2) {
    $("#smPlan").classList.add("hidden");
    const L0 = SM_LENS.find(l => l.id === run.len), t0 = smTime(Math.max(1, (run.S.total || L0?.steps || 0) - run.S.step));
    $("#smStart").querySelector("b").textContent = "Fortsätt där du var";
    $("#smStartSub").textContent = `Steg ${run.S.step} av ungefär ${Math.max(run.S.step, run.S.total || (L0 ? L0.steps : 0))}` + (t0 ? ` · ca ${t0} kvar` : "");
    const again = el("button", "sm-restart", "Börja om med en ny omgång");
    again.type = "button";
    again.onclick = () => smartPlay(deck, smLen(), ctx, { fresh: true });
    $("#smStart").after(again);
    $("#smLens").classList.add("sm-lens-off");
  }
}

// ---------- Kunskapskartan (egen sida) ----------
function showSmartMap(deck) {
  titleEl.textContent = "Kunskapskarta";
  goBack = () => showSmart(deck); reopen = () => showSmartMap(deck);
  render("tpl-smart-map", "smart-map");
  let ctx = smBuild(deck);
  let gx = null;
  function drawMap() {
    const v = smView(), seg = $("#smViews"), map = $("#smMap");
    if (!map) return;
    if (seg) {
      seg.innerHTML = "";
      for (const o of SM_VIEWS) {
        const b = el("button", "sm-view" + (o.id === v ? " on" : ""));
        b.type = "button"; b.title = o.title;
        b.append(el("span", "sm-view-ic", o.icon), el("span", "sm-view-tx", o.name));
        b.onclick = () => { if (o.id === smView()) return; save("app.smView", o.id); drawMap(); playClass(b, "pop"); };
        seg.append(b);
      }
    }
    const sub = $("#smMapSub");
    if (sub) sub.textContent = v === "karta" ? "grunderna längst ner – det som bygger på dem ovanför" : "varje prick är ett kort – röd kan du inte än, grön sitter";
    const deckN = ctx.list.filter(n => n.inDeck).length;
    if (v === "karta" || typeof gxCreate !== "function" || deckN < 2) {
      if (gx) { gx.destroy(); gx = null; }
      map.innerHTML = "";
      if (v !== "karta" && deckN < 2) { const e = el("div", "sm-map empty"); e.append(el("p", "muted", "Lägg till minst 2 kort så tänds din kunskapsgalax.")); map.append(e); }
      else map.append(smMapEl(ctx));
      return;
    }
    if (gx && gx.alive()) { gx.update(ctx); gx.setMode(v); return; }
    map.innerHTML = "";
    gx = gxCreate(ctx, v, {
      deck,
      onStudyCat: sub => showSmart(sub),
      onMode: m => { save("app.smView", m); const s2 = $("#smViews"); if (s2) s2.querySelectorAll(".sm-view").forEach((b, i) => b.classList.toggle("on", SM_VIEWS[i].id === m)); }
    });
    map.append(gx.el);
  }
  // AI:n letar efter samband som inte syns i texten
  function drawAi() {
    const box = $("#smAi");
    if (!box) return;
    box.innerHTML = "";
    if (!aiEnabled()) { if (!ktFree()) box.append(el("small", "muted", "Koppla AI:n under ⚙ så hittar Elliot också samband som inte står ordagrant i korten.")); return; }
    if (smAiRunning) { box.append(el("span", "sm-ai-spin"), el("small", "", `🤖 ${mName()} läser korten och letar efter dolda samband…`)); return; }
    const own = smAiCards(ctx.list).length;
    if (own < 5) { box.append(el("small", "muted", lang1() && ctx.list.length > own ? "✓ Sambanden mellan de vanligaste orden finns redan i appen" : "Lägg till några kort till, så kan AI:n leta efter samband mellan dem.")); return; }
    const left = smAiJob(ctx.list).fresh.length, had = ctx.aiLinks ? `AI:n har hittat ${ctx.aiLinks} samband` : "AI:n har letat och hittade inga dolda samband";
    box.append(el("small", "", !ctx.aiDone ? "🤖 AI:n har inte letat efter dolda samband än" : `🤖 ${had}${left ? `. ${left === 1 ? "1 kort är nytt" : left + " kort är nya"} sedan dess` : ""}`));
    const b = el("button", "btn-small sm-ai-btn", left === own ? "🔍 Låt AI:n leta" : left ? `🔍 Leta bland ${left === 1 ? "det nya kortet" : `de ${left} nya`}` : "🔄 Leta om i alla kort");
    b.type = "button"; b.onclick = () => runAi(!left); box.append(b);
  }
  async function runAi(all) {
    if (!aiEnabled() || smAiRunning) return;
    if (!navigator.onLine) { toast("Du behöver vara ansluten till internet."); return; }
    const job = smAiJob(ctx.list, all), n = job.fresh.length;
    if (!n) return;
    if (!await hkAsk({ title: "Får AI:n leta samband?", micro: job.micro,
      what: `AI:n läser ${n === 1 ? "1 kort" : n + " kort"} och letar efter kort som bygger på varandra, så att Smart pluggande kan ta grunderna först.${job.old.length ? " Korten den redan har läst behöver den inte läsa igen." : ""} Samband som syns i orden hittar appen själv.` })) return;
    if (currentView !== "smart-map" || !alive($("#smMap")) || smAiRunning) return;
    const here = () => currentView === "smart-map" && alive($("#smMap"));
    const p = smAiGraph(job);
    drawAi();
    try {
      const f = await p;
      if (!here()) return;
      ctx = smBuild(deck); drawMap(); drawAi();
      toast(f ? `🤖 ${mName()} hittade ${f} ${all ? "" : "nya "}samband mellan korten` : `🤖 ${mName()} hittade inga fler samband`);
    } catch (e) {
      if (here()) { ctx = smBuild(deck); drawMap(); drawAi(); toast("⚠ AI:n kunde inte läsa korten: " + (e.message || e)); }
    }
  }
  drawMap(); drawAi();
}   // AI:n letar bara när du trycker på knappen

// =====================================================================
//  Sparad omgång – samma sätt som i Äventyr
//  Efter SM_RUN_MIN svar sparas omgången efter varje steg. Går man ut och in igen
//  fortsätter man där man var (eller börjar om). Bara på den här enheten, i 7 dagar.
// =====================================================================
const SM_RUN_MIN = 2, SM_RUN_DAYS = 7, SM_RUN_MAX = 6;
function smRunId(deck) { return (deck.id || "") + "|" + (deck.name || ""); }
function smRuns() {
  const r = load(lsKey("smartRun"), {}) || {}, now = Date.now();
  for (const k of Object.keys(r)) if (!r[k] || !r[k].S || now - (r[k].ts || 0) > SM_RUN_DAYS * 864e5) delete r[k];
  return r;
}
function smRunGet(deck) { return smRuns()[smRunId(deck)] || null; }
function smRunPut(deck, run) {
  const r = smRuns(), id = smRunId(deck);
  if (run) r[id] = run; else if (r[id]) delete r[id]; else return;
  Object.keys(r).sort((a, b) => r[b].ts - r[a].ts).slice(SM_RUN_MAX).forEach(k => delete r[k]);
  save(lsKey("smartRun"), r);
}

// =====================================================================
//  Övningen
// =====================================================================
const SM_TAGS = {
  intro: ["t-new", "✨ Nytt kort"], unlocked: ["t-unlock", "🔓 Upplåst!"], mc: ["t-learn", "🌱 Lär in"],
  recall: ["t-learn", "🧠 Minns du?"], pretest: ["t-pre", "✋ Testa dig"], review: ["t-rev", "🔁 Repetition"],
  again: ["t-again", "↩ En gång till"], base: ["t-base", "🧱 Grund"], warm: ["t-warm", "🔥 Uppvärmning"], extra: ["t-extra", "💪 Förstärk"],
  hard: ["t-again", "🔁 Svårt ord – en gång till"]
};
function smartPlay(deck, len, ctx0, opts = {}) {
  if (opts.fresh) smRunPut(deck, null);
  const saved = opts.fresh ? null : smRunGet(deck);
  if (saved) len = SM_LENS.find(l => l.id === saved.len) || len;
  titleEl.textContent = "Smart pluggande";
  render("tpl-smart-play", "smart-play");
  const quit = () => {
    if (!S.finished && S.stats.answers >= SM_RUN_MIN) toast("💾 Sparat – du fortsätter där du var nästa gång");
    (deck.back || showHome)();
  };
  goBack = quit; reopen = deck.back;
  const ctx = ctx0 && ctx0.deck === deck ? ctx0 : smBuild(deck);
  ctx.mem = smMemFor(ctx.list);
  const mem = ctx.mem, lang = ctx.lang, L = sideLabels();
  const plan = smPlan(ctx, len);
  const sess = practiceSession();
  const stage = $("#smStage");
  const S = {
    step: 0, pending: [], newQ: plan.fresh.map(n => n.key), dueQ: plan.due.map(n => n.key), extraQ: plan.known.map(n => n.key),
    total: smEst(plan, len).steps, introduced: 0, reviewsDone: 0, newCap: plan.newCap, bonusNew: 0, ns: new Map(), cur: null, finished: false, credited: new Set(),
    stats: { learned: [], reviewed: new Set(), right: 0, answers: 0, implicit: new Set(), unlocked: [], firstOk: 0, firstN: 0, start: Date.now(), before: smCounts(ctx) }
  };
  // Fortsätt en sparad omgång
  if (saved) {
    const o = saved.S;
    Object.assign(S, { step: o.step, total: o.total || len.steps, pending: o.pending || [], newQ: o.newQ || [], dueQ: o.dueQ || [], extraQ: o.extraQ || [],
      introduced: o.introduced || 0, reviewsDone: o.reviewsDone || 0, newCap: o.newCap ?? S.newCap, bonusNew: o.bonusNew || 0,
      ns: new Map(o.ns || []), credited: new Set(o.credited || []) });
    const t = o.stats || {};
    Object.assign(S.stats, { learned: t.learned || [], reviewed: new Set(t.reviewed || []), right: t.right || 0, answers: t.answers || 0,
      implicit: new Set(t.implicit || []), unlocked: t.unlocked || [], firstOk: t.firstOk || 0, firstN: t.firstN || 0,
      start: Date.now() - (t.elapsed || 0), before: t.before || S.stats.before });
    // Steget man var på (om det inte var besvarat) kommer först
    if (o.cur) { S.step = Math.max(0, S.step - 1); S.pending.unshift({ ...o.cur, at: -1 }); }
    S.pending = S.pending.filter(x => x && ctx.nodes.has(x.key));
    toast(`💾 Du fortsätter där du var – steg ${S.step + 1}`);
  }
  // Sparar läget (när man har kommit en bit in i omgången). cur = steget som visas och inte är besvarat än
  // Tiden för varje steg mäts medan man är aktiv (samma klocka som plugg-tiden: den stannar vid pauser)
  let act = 0, tick = Date.now();
  const clock = setInterval(() => {
    const now = Date.now(), d = Math.min(1500, now - tick); tick = now;
    if (!alive(stage)) return clearInterval(clock);
    if (typeof studyActive !== "function" || studyActive(now)) act += d;
  }, 500);
  const lap = () => { if (S.cur) smPaceAdd(act / 1000); act = 0; tick = Date.now(); };
  function persist(cur) {
    if (S.finished || S.stats.answers < SM_RUN_MIN) return;
    const t = S.stats;
    smRunPut(deck, { len: len.id, ts: Date.now(), S: {
      step: S.step, total: S.total, pending: S.pending, newQ: S.newQ, dueQ: S.dueQ, extraQ: S.extraQ, introduced: S.introduced,
      reviewsDone: S.reviewsDone, newCap: S.newCap, bonusNew: S.bonusNew, ns: [...S.ns], credited: [...S.credited], cur: cur || null,
      stats: { learned: t.learned, reviewed: [...t.reviewed], right: t.right, answers: t.answers, implicit: [...t.implicit],
        unlocked: t.unlocked, firstOk: t.firstOk, firstN: t.firstN, elapsed: Date.now() - t.start, before: t.before } } });
  }
  const nsOf = k => { if (!S.ns.has(k)) S.ns.set(k, { phase: null, mcWrong: false, tries: 0, recorded: false, graded: false, lastOk: -99 }); return S.ns.get(k); };
  const push = st => { if (ctx.nodes.has(st.key)) S.pending.push(st); };
  const refreshTools = practiceTools(() => S.cur && ctx.nodes.get(S.cur.key) ? { item: ctx.nodes.get(S.cur.key).item } : null, () => {
    const k = S.cur?.key;
    ctx.nodes.delete(k); S.pending = S.pending.filter(x => x.key !== k);
    S.newQ = S.newQ.filter(x => x !== k); S.dueQ = S.dueQ.filter(x => x !== k); S.extraQ = S.extraQ.filter(x => x !== k);
    next();
  });

  // ---------- Vad kommer härnäst? ----------
  function eligibleNew() {
    const now = Date.now();
    for (let i = 0; i < S.newQ.length; i++) {
      const k = S.newQ[i], m = mem[k];
      if (!ctx.nodes.has(k) || (m && m.n) || nsOf(k).phase) { S.newQ.splice(i--, 1); continue; }
      if ((ctx.pre.get(k) || []).every(p => smKnown(mem[p], now) || !ctx.nodes.has(p))) { S.newQ.splice(i, 1); return k; }
    }
    return null;
  }
  function introStep(k) {
    S.introduced++;
    const unlocked = plan.lockedKeys.has(k);
    if (unlocked) { S.stats.unlocked.push(k); S.bonusNew = Math.min(2, S.bonusNew + 1); }
    // Uppvärmning: plocka fram grunderna i minnet precis innan det nya kortet som bygger på dem
    const warm = (ctx.pre.get(k) || []).filter(p => {
      const m = mem[p], ps = S.ns.get(p);
      return m && m.n && smRet(m) < 0.97 && !(ps && ps.lastOk > S.step - 8) && !S.pending.some(x => x.key === p);
    }).slice(0, 2);
    const intro = { key: k, kind: "intro", tag: unlocked ? "unlocked" : "intro" };
    if (!warm.length) return intro;
    warm.slice(1).forEach((p, i) => push({ key: p, kind: "review", tag: "warm", for: k, at: S.step + i + 1 }));
    push({ ...intro, at: S.step + warm.length });
    return { key: warm[0], kind: "review", tag: "warm", for: k };
  }
  function pickNext() {
    S.pending.sort((a, b) => a.at - b.at);
    if (S.pending.length && S.pending[0].at <= S.step) return S.pending.shift();
    const over = S.step >= len.steps;
    const activeNew = [...S.ns.values()].filter(x => x.phase === "mc" || x.phase === "recall").length;
    const dueLeft = () => {
      while (S.dueQ.length) {
        const k = S.dueQ[0];
        if (!ctx.nodes.has(k) || nsOf(k).graded || !(smMissed(ctx.nodes.get(k).item) || smIsDue(mem[k], Date.now(), ctx.exam))) { S.dueQ.shift(); continue; }   // klar eller repeterad på köpet
        return true;
      }
      return false;
    };
    if (!over) {
      // Upp till två repetitioner per nytt kort, så att det som håller på att glömmas inte får vänta
      const wantReview = dueLeft() && S.reviewsDone < 2 * S.introduced + 2;
      if (!wantReview && activeNew < SM_MAX_ACTIVE_NEW && S.introduced < S.newCap + S.bonusNew) {
        const k = eligibleNew();
        if (k) return introStep(k);
      }
      if (dueLeft()) { S.reviewsDone++; return { key: S.dueQ.shift(), kind: "review", tag: "review" }; }
      if (activeNew < SM_MAX_ACTIVE_NEW && S.introduced < S.newCap + S.bonusNew) { const k = eligibleNew(); if (k) return introStep(k); }
    }
    if (S.pending.length) return S.pending.shift();
    if (!over) {
      while (S.extraQ.length) {
        const k = S.extraQ.shift();
        if (ctx.nodes.has(k) && !nsOf(k).graded && mem[k]?.n) return { key: k, kind: "review", tag: "extra" };
      }
    }
    return null;
  }
  const estTotal = () => Math.max(S.total, S.step + S.pending.length);

  function next() {
    if (!alive(stage)) return;
    document.onkeydown = null; lap();
    if (S.step > len.steps * 2 + 24) return finish();
    const st = pickNext();
    if (!st) return finish();
    const node = ctx.nodes.get(st.key);
    if (!node) return next();
    S.cur = st; S.step++;
    persist(st);
    refreshTools();
    $("#progress").textContent = `Steg ${S.step} av ≈ ${estTotal()}`;
    setPbar(S.step - 1, estTotal());
    if (st.kind === "intro") renderIntro(st, node);
    else renderQuiz(st, node, smFormat(st, node));
  }

  // Raden ovanför kortet: vad det här är och varför det kommer nu
  function tagRow(st, node) {
    const row = el("div", "sm-tagrow");
    const [cls, text] = SM_TAGS[st.tag || st.kind] || SM_TAGS.review;
    row.append(el("span", "sm-tag " + cls, text));
    const m = mem[node.key], pre = ctx.pre.get(node.key) || [], post = ctx.post.get(node.key) || [];
    let why = "";
    if ((st.tag === "base" || st.tag === "warm") && st.for) why = (st.tag === "warm" ? "Snart kommer " : "Grund till ") + smShort(smName(ctx, ctx.nodes.get(st.for) || node), 30);
    else if (st.tag === "review" && m?.n) why = `${smPct(smRet(m))} chans att du minns`;
    else if (st.tag === "extra") why = "Sitter sämst av dina kort";
    else if ((st.kind === "intro" || st.kind === "mc") && post.length) why = `${post.length} kort bygger på det här`;
    else if (st.kind === "intro" && pre.length) why = "Bygger på det du kan";
    if (!node.inDeck) why = (why ? why + " · " : "") + "från Mina kort";
    if (why) row.append(el("span", "sm-why", why));
    const he = typeof hardGet === "function" ? hardGet(node.key) : null;
    if (smHard(node.key) && st.tag !== "hard") row.append(el("span", "sm-tag t-hard", `🔁 Svårt ord · ${he.w} fel`));
    return row;
  }
  function promptCard(text, label, speakText) {
    const card = el("div", "card static sm-card");
    card.append(el("small", "lang-tag", label));
    if (speakText) {
      const sp = el("button", "sc-speak", "🔊"); sp.type = "button"; sp.title = "Lyssna";
      sp.onclick = () => speak(speakText);
      card.append(sp);
    }
    const t = el("div", "card-text", text);
    if (String(text).length > 60) t.classList.add("long");
    card.append(t);
    return card;
  }
  function relRow(node, label, keys) {
    if (!keys.length) return null;
    const r = el("div", "sm-rel");
    r.append(el("small", "", label), ...keys.slice(0, 6).map(k => smChip(ctx, k)));
    return r;
  }
  function askElliot(node) {
    if (typeof chatUI === "undefined") return null;
    const b = el("button", "btn ghost sm-ask", `💡 Fråga ${mName()}`);
    b.type = "button";
    b.onclick = () => {
      const pre = (ctx.pre.get(node.key) || []).map(k => ctx.nodes.get(k)).filter(Boolean);
      const text = `Jag pluggar det här kortet:\n${L.sv}: ${node.sv}\n${L.es}: ${node.es}\n\n` +
        `Förklara det enkelt med ett vardagligt exempel och ge mig ett minnesknep.` +
        (pre.length ? `\nDet bygger på: ${pre.map(p => smName(ctx, p)).join(", ")} – visa hur det hänger ihop.` : "");
      if (chatUI.newChat) chatUI.newChat({ title: "💡 " + smShort(smName(ctx, node), 36), text });
      else chatUI.send(text);
    };
    return b;
  }

  // ---------- Nytt kort ----------
  function renderIntro(st, node) {
    stage.innerHTML = "";
    const ns = nsOf(node.key);
    ns.phase = "intro";
    const front = lang ? node.es : node.sv, back = lang ? node.sv : node.es;
    const card = el("div", "card static sm-card sm-intro");
    card.append(el("small", "lang-tag", (lang ? L.es : L.sv)));
    if (lang) { const sp = el("button", "sc-speak", "🔊"); sp.type = "button"; sp.onclick = () => speak(node.es); card.append(sp); }
    const ft = el("div", "card-text sm-front", front); if (front.length > 60) ft.classList.add("long");
    const bk = el("div", "sm-back hidden");
    bk.append(el("small", "lang-tag", lang ? L.sv : L.es), el("div", "card-text" + (back.length > 60 ? " long" : ""), back));
    card.append(ft, bk);
    stage.append(tagRow(st, node), card);
    if (st.tag === "unlocked") { burst(card, ["🔓", "✨", "⭐"], 10); toast("🔓 Grunderna sitter – nu är det här kortet upplåst!"); }
    const pre = ctx.pre.get(node.key) || [], post = ctx.post.get(node.key) || [];
    const rels = [relRow(node, "🧱 Bygger på:", pre), relRow(node, "⭐ Behövs för:", post)].filter(Boolean);
    rels.forEach(r => r.classList.add("hidden"));
    stage.append(...rels);
    const btns = el("div", "row sm-introbtns");
    const know = el("button", "btn ghost sm-know", "✋ Jag kan den redan"); know.type = "button";
    const show = el("button", "btn good sm-show", lang ? "👀 Visa vad det betyder" : `👀 Visa ${L.es.toLowerCase()}`); show.type = "button";
    btns.append(know, show);
    const after = el("div", "row sm-after hidden");
    const cont = el("button", "btn good sm-cont", "Jag har läst – fortsätt →"); cont.type = "button";
    const ask = askElliot(node);
    if (ask) after.append(ask);
    after.append(cont);
    stage.append(btns, after);
    playClass(card, "deal-in");
    if (lang) speak(node.es);
    const reveal = () => {
      if (!bk.classList.contains("hidden")) return;
      bk.classList.remove("hidden"); playClass(bk, "pop-in");
      rels.forEach(r => { r.classList.remove("hidden"); playClass(r, "pop-in"); });
      btns.classList.add("hidden"); after.classList.remove("hidden");
      cont.focus();
    };
    show.onclick = reveal;
    know.onclick = () => {
      // Testa först – kan du kortet redan behöver du inte lära in det
      ns.phase = "pretest";
      push({ key: node.key, kind: "pretest", tag: "pretest", at: S.step });
      next();
    };
    cont.onclick = () => {
      ns.phase = "mc";
      push({ key: node.key, kind: "mc", at: S.step + 2 });
      next();
    };
    document.onkeydown = e => {
      if (e.target.closest("input, textarea, select, button, .chat-panel, .notes-panel")) return;
      if (e.key === " " || e.key === "Enter") { e.preventDefault(); if (after.classList.contains("hidden")) reveal(); else cont.click(); }
    };
    show.focus();
  }

  // ---------- Vilken sorts övning? ----------
  function smFormat(st, node) {
    const m = mem[node.key], s = m && m.n ? m.s : 0;
    const longSv = isLongAnswer(node.sv), longEs = isLongAnswer(node.es), qs = practiceKind === "questions";
    const mcDir = () => {
      if (qs) return { ask: "sv", ans: "es" };
      if (lang) return st.kind === "mc" ? { ask: "es", ans: "sv" } : (Math.random() < 0.5 ? { ask: "es", ans: "sv" } : { ask: "sv", ans: "es" });
      return longEs && !longSv && Math.random() < 0.35 ? { ask: "es", ans: "sv" } : { ask: "sv", ans: "es" };
    };
    const recall = () => {
      if (lang) {
        if ("speechSynthesis" in window && s >= 5 && !longEs && Math.random() < 0.3) return { type: "listen", ask: "es", ans: "es" };
        const produce = st.kind === "recall" ? !longEs : s >= 4 ? Math.random() < 0.7 : Math.random() < 0.35;
        return produce ? { type: "write", ask: "sv", ans: "es" } : { type: "write", ask: "es", ans: "sv" };
      }
      if (qs || (longSv && longEs)) return { type: "explain", ask: "sv", ans: "es" };
      if (!longEs) return { type: "write", ask: "sv", ans: "es" };
      if (!longSv) return s >= 4 && Math.random() < 0.5 ? { type: "explain", ask: "sv", ans: "es" } : { type: "write", ask: "es", ans: "sv" };
      return { type: "explain", ask: "sv", ans: "es" };
    };
    if (st.kind === "mc") return { type: "mc", ...mcDir() };
    // "Jag kan den redan": fråga efter det som inte syntes på kortet
    if (st.kind === "pretest") return lang ? { type: "write", ask: "es", ans: "sv" } : longEs ? { type: "explain", ask: "sv", ans: "es" } : { type: "write", ask: "sv", ans: "es" };
    if (st.kind === "recall") return recall();
    // Repetition: ju säkrare kortet sitter, desto svårare övning
    if (s < 1.5) return { type: "mc", ...mcDir() };
    if (s < 6 && Math.random() < 0.4) return { type: "mc", ...mcDir() };
    return recall();
  }
  // Fyra svarsalternativ. Kort som hänger ihop i kartan (t.ex. fast och rörlig kostnad) blir extra luriga felsvar.
  function options(node, side) {
    const correct = node[side], A = correct.trim().toLowerCase();
    const rel = new Set([...(ctx.pre.get(node.key) || []), ...(ctx.post.get(node.key) || [])]);
    for (const p of ctx.pre.get(node.key) || []) for (const s of ctx.post.get(p) || []) rel.add(s);
    rel.delete(node.key);
    const pool = [...ctx.nodes.values()].map(n => ({ key: n.key, sv: n.sv, es: n.es }));
    for (const c of cards) if (c.sv && c.es) pool.push({ key: "c:" + c.id, sv: c.sv, es: c.es });
    if (lang && hasBuiltinDecks()) for (const d of BUILTIN_DECKS) for (const [es, sv] of d.words) pool.push({ key: "", sv, es });
    // Gemensam regel (app.js): inga svar som betyder samma sak, och begreppet döljs i förklaringarna
    return mcChoices(correct, side, pool, { prompt: node[side === "sv" ? "es" : "sv"], bonus: p => (rel.has(p.key) ? 6 : 0) });
  }

  // ---------- Övningar ----------
  function renderQuiz(st, node, fmt) {
    stage.innerHTML = "";
    const labelOf = side => side === "sv" ? L.sv : L.es;
    const askText = node[fmt.ask], correct = node[fmt.ans];
    let opts = fmt.type === "mc" ? options(node, fmt.ans) : null;
    if (opts && opts.length < 2) { fmt = { ...fmt, type: isLongAnswer(correct) ? "explain" : "write" }; opts = null; }
    const head = fmt.type === "listen" ? "🎧 Lyssna och skriv det du hör" : `${labelOf(fmt.ask)} → ${labelOf(fmt.ans)}`;
    const card = promptCard(fmt.type === "listen" ? "🔊" : mcPrompt(askText, correct), head, lang && (fmt.ask === "es" || fmt.type === "listen") ? node.es : null);
    if (fmt.type === "listen") { card.querySelector(".card-text").classList.add("sm-listen"); card.querySelector(".card-text").onclick = () => speak(node.es); }
    const dk = el("button", "btn dontknow sm-dk", "🤷 Jag vet inte"); dk.type = "button";
    dk.title = "Visa svaret – kortet kommer tillbaka";
    stage.append(tagRow(st, node), dk, card);
    playClass(card, "deal-in");
    if (lang && (fmt.ask === "es" || fmt.type === "listen")) speak(node.es);
    const t0 = Date.now();
    const fb = el("div", "feedback hidden"), nextRow = el("div", "row sm-nextrow hidden");
    const nextBtn = el("button", "btn secondary sm-next", "Nästa →"); nextBtn.type = "button";
    nextBtn.onclick = () => next();
    nextRow.append(nextBtn);
    let answered = false;
    const done = (G, given, extra = {}) => {
      if (answered) return;
      answered = true;
      dk.classList.add("hidden");
      stage.querySelector(".sm-form")?.classList.add("answered");
      // Underlag för XP:n (app.js xpRightFor): flerval efter längd, skrivsvar efter facit och AI:ns procent
      const xq = fmt.type === "mc" ? { kind: "mc", q: askText, opts: (opts || []).map(o => o?.text ?? o) }
        : fmt.type === "write" || fmt.type === "explain" ? { kind: "write", q: askText, a: correct, pct: typeof extra.aiScore === "number" ? extra.aiScore / 100 : null, ms: Date.now() - t0 } : null;
      grade(st, node, fmt, G, { given, card, fb, nextRow, nextBtn, xq, ...extra });
    };
    dk.onclick = () => done(1, null, { how: "dk" });

    if (fmt.type === "mc") {
      const box = el("div", "mc-options");
      opts.forEach((c, i) => {
        const text = c.text;
        const b = el("button", "mc-opt"); b.type = "button";
        b.append(el("span", "mc-key", String(i + 1)), el("span", "mc-text", c.label));
        if (c.label.length > 40) b.classList.add("long");
        b.style.setProperty("--i", i);
        b.dataset.correct = c.ok ? "1" : "";
        b.onclick = () => {
          if (answered) return;
          box.querySelectorAll(".mc-opt").forEach(x => { x.disabled = true; if (x.dataset.correct) x.classList.add("right"); });
          const ok = c.ok;
          if (!ok) { b.classList.add("wrong"); playClass(b, "shake"); } else { playClass(b, "pop"); burst(b); }
          done(ok ? 3 : 1, text, { fromEl: b, auto: ok });
        };
        box.append(b);
      });
      stage.append(box, fb, nextRow);
      document.onkeydown = e => {
        if (e.target.closest("input, textarea, select, .chat-panel, .notes-panel")) return;
        const n = Number(e.key);
        if (n >= 1 && n <= 4 && !answered) box.querySelectorAll(".mc-opt")[n - 1]?.click();
      };
      return;
    }
    if (fmt.type === "write" || fmt.type === "listen") {
      const form = el("form", "write-form sm-form"); form.autocomplete = "off";
      const inp = el("input"); inp.type = "text"; inp.id = "smInput"; inp.setAttribute("autocapitalize", "off"); inp.spellcheck = false; inp.enterKeyHint = "done";
      inp.lang = fmt.ans === "es" && lang ? cfg().lang : "sv";
      inp.placeholder = fmt.type === "listen" ? `Skriv det du hör på ${langInfo().name.toLowerCase()}…` : lang ? `Skriv på ${fmt.ans === "es" ? langInfo().name.toLowerCase() : "svenska"}…` : `Skriv ${labelOf(fmt.ans).toLowerCase()}…`;
      const acc = el("div", "accents"); acc.dataset.target = "smInput";
      const sub = el("button", "btn good", "Rätta"); sub.type = "submit";
      form.append(inp, acc, sub);
      stage.append(form, fb, nextRow);
      setupAccents(stage);
      form.onsubmit = async e => {
        e.preventDefault();
        if (answered) return next();
        if (inp.disabled) return;   // AI:n rättar
        const given = inp.value.trim();
        if (!given) { toast("Skriv ett svar – eller tryck på ”Jag vet inte”"); inp.focus(); return; }
        inp.disabled = true; sub.disabled = true;
        const r = check(given, correct, fmt.ans === "es" ? (lang ? "es" : "sv") : "sv");
        const fast = Date.now() - t0 < 6000 && correct.length <= 24;
        if (r === "no" && fmt.type === "write" && aiShort(correct, given, fmt.ans === "es")) {   // kan vara rätt med egna ord
          fb.className = "feedback pending"; fb.textContent = "🤖 AI:n rättar ditt svar…";
          const was = S.cur, g = await aiShortGrade(askText, correct, given);
          if (S.cur !== was || !alive(fb) || answered) return;
          if (g) return done(!aiOk(g) ? 1 : g.score >= 85 ? 3 : 2, given, { note: aiNoteText(g), aiScore: g.score, ai: g, read: aiReadMs(askText, g, correct), fromEl: card });
        }
        done(r === "ok" ? (fast && (mem[node.key]?.n || 0) >= 2 && st.kind === "review" ? 4 : 3) : r === "almost" ? 2 : 1, given, { almost: r === "almost", fromEl: card });
      };
      setTimeout(() => inp.focus(), 60);
      return;
    }
    // Förklara med egna ord: AI:n rättar – eller tänk svaret och bedöm själv
    const form = el("form", "write-form hard-form sm-form"); form.autocomplete = "off";
    const ta = el("textarea"); ta.rows = 4; ta.className = "long"; ta.id = "smInput"; ta.spellcheck = false;
    ta.placeholder = `Skriv ${labelOf(fmt.ans).toLowerCase()} med egna ord…`;
    const btnRow = el("div", "row tight sm-exbtns");
    const sub = el("button", "btn good", aiEnabled() ? "🤖 Rätta" : "Visa facit"); sub.type = "submit";
    const think = el("button", "btn ghost", "🧠 Jag tänker svaret – visa facit"); think.type = "button";
    btnRow.append(think, sub);
    form.append(ta, btnRow);
    stage.append(form, fb, nextRow);
    const selfJudge = (given, note) => {
      fb.className = "feedback almost"; fb.innerHTML = "";
      fb.append(el("b", "", note || "Jämför med facit – hur gick det?"));
      const f = el("div", "hard-facit"); f.append(el("small", "", labelOf(fmt.ans) + ":"), el("span", "", correct)); fb.append(f);
      const row = el("div", "row sm-self");
      const mk = (txt, cls, G) => { const b = el("button", "btn " + cls, txt); b.type = "button"; b.onclick = () => { row.remove(); done(G, given, { how: "self", judged: true }); }; return b; };
      row.append(mk("✗ Kunde inte", "bad", 1), mk("〜 Delvis", "secondary", 2), mk("✓ Kunde", "good", 3));
      fb.append(row);
      playClass(fb, "pop-in");
      dk.classList.add("hidden");
      form.classList.add("answered");
      row.querySelector(".good").focus();
    };
    think.onclick = () => { if (answered) return; ta.disabled = true; sub.disabled = think.disabled = true; selfJudge(null, "Tänkte du rätt? Var ärlig – det är så du lär dig snabbast."); };
    ta.onkeydown = e => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); form.requestSubmit(); } };
    form.onsubmit = async e => {
      e.preventDefault();
      if (answered) return next();
      const given = ta.value.trim();
      if (!given) { toast("Skriv ett svar, tryck ”Jag tänker svaret” – eller ”Jag vet inte”"); ta.focus(); return; }
      ta.disabled = true; sub.disabled = think.disabled = true;
      if (sameAsFacit(given, correct) || (aiEnabled() && navigator.onLine)) {
        fb.className = "feedback pending"; fb.textContent = "🤖 AI:n rättar ditt svar…";
        const was = S.cur;
        try {
          const g = await aiGrade(askText, correct, given);
          if (S.cur !== was || !alive(fb)) return;
          return done(!aiOk(g) ? 1 : g.score >= 85 ? 3 : 2, given, { note: aiNoteText(g), aiScore: g.score, ai: g, read: aiReadMs(askText, g, correct), fromEl: card });
        } catch (err) {
          if (S.cur !== was || !alive(fb)) return;
          return selfJudge(given, "AI:n kunde inte rätta just nu – jämför själv med facit:");
        }
      }
      selfJudge(given);
    };
    setTimeout(() => ta.focus(), 60);
  }

  // Först fel, men nu satt det: då räknas ordet som "kan" i hela appen
  const lift = node => { if (!knowsBox(node.item.box?.())) node.item.lift?.(); };
  // ---------- Resultatet av ett svar ----------
  function grade(st, node, fmt, G, x) {
    const k = node.key, ns = nsOf(k), now = Date.now(), ok = G >= 2;
    S.stats.answers++; if (ok) { S.stats.right++; ns.lastOk = S.step; }
    // XP: första svaret på kortet räknas som vanligt, rätta svar senare i omgången ger XP utan att nivån ändras,
    // och nya försök efter ett fel ger ingen XP (som i de andra övningarna)
    const retry = st.tag === "again";
    if (!ns.recorded) {
      ns.recorded = true; S.stats.firstN++; if (ok) S.stats.firstOk++;
      sess.answer(node.item, ok, x.fromEl || x.card, "smart", false, false, x.xq);
    } else sess.answer(node.item, ok, x.fromEl || x.card, "smart", retry || !ok, true, x.xq);
    sess.log({ q: fmt.type === "listen" ? "🎧 " + node.es : node[fmt.ask], correct: node[fmt.ans], label: `${fmt.ask === "sv" ? L.sv : L.es} → ${fmt.ans === "sv" ? L.sv : L.es}`,
      given: x.given, ok, how: x.how === "self" ? "self" : null, note: x.note || null,
      ai: x.ai ? { ok: !!x.ai.ok, score: x.ai.score, good: x.ai.good, missing: x.ai.missing, feedback: x.ai.feedback } : null });

    let msg = "", extraInfo = [], got = [];
    // Svårt ord (många fel i alla övningar): kommer tillbaka tidigare, fler försök, och ska sitta två gånger innan det är inlärt
    const hard = smHard(k), gap = hard ? 2 : 3;
    if (st.kind === "mc" && ns.phase === "mc") {
      // Inlärning steg 1: känna igen
      if (ok) { ns.phase = "recall"; push({ key: k, kind: "recall", at: S.step + 4 }); msg = "Nästa gång skriver du själv"; }
      else { ns.mcWrong = true; push({ key: k, kind: "mc", tag: "again", at: S.step + gap }); msg = "Den kommer tillbaka om en liten stund"; }
    } else if (st.kind === "pretest") {
      if (ok) {
        mem[k] = smReview(null, G >= 3 ? 4 : 3, now); smMemSet(k, mem[k]);
        ns.phase = "done"; ns.graded = true; S.stats.learned.push(k);
        msg = `Du kunde den redan – vi hoppar över inlärningen. Nästa repetition ${smWhen(mem[k].due)}.`;
      } else {
        ns.phase = "mc"; push({ key: k, kind: "mc", at: S.step + 2 });
        msg = "Ingen fara – nu lär vi in den. Läs facit noga!";
      }
    } else if (ns.phase === "recall") {
      // Inlärning steg 2: minnas själv. Här börjar kortets minne.
      if (!ns.graded) { mem[k] = smReview(null, !ok ? 1 : (ns.mcWrong || G === 2) ? 2 : 3, now); ns.graded = true; }
      else mem[k] = smReview(mem[k], G, now);
      if (hard) smHardCap(mem[k], now);
      smMemSet(k, mem[k]);
      if (ok && hard && !ns.hardOk) {
        // Svårt ord: rätt två gånger i rad (med några kort emellan) innan det räknas som inlärt
        ns.hardOk = true;
        push({ key: k, kind: "recall", tag: "hard", at: S.step + 4 });
        msg = "Rätt! Det här är ett svårt ord – du får det en gång till innan det räknas som inlärt";
      } else if (ok) {
        ns.phase = "done"; S.stats.learned.push(k); lift(node);
        got = credit(node, now);
        msg = `Inlärt! Nästa repetition ${smWhen(mem[k].due)}.`;
      } else {
        ns.tries++; ns.hardOk = false;
        if (ns.tries < (hard ? 6 : 4)) { push({ key: k, kind: "recall", tag: "again", at: S.step + gap }); msg = "Den kommer tillbaka tills den sitter"; }
        else { ns.phase = "done"; msg = "Vi tar den igen en annan dag"; }
        extraInfo = remediate(node);
      }
    } else {
      // Repetition (även grunder, uppvärmning och förstärkning)
      mem[k] = smReview(mem[k], G, now);
      if (hard) smHardCap(mem[k], now);
      smMemSet(k, mem[k]);
      ns.graded = true; ns.phase = ns.phase || "review";
      S.stats.reviewed.add(k);
      if (ok) {
        lift(node);
        got = credit(node, now);
        if (hard && !ns.hardExtra) {
          // Svårt ord: en extra repetition senare i omgången
          ns.hardExtra = true;
          push({ key: k, kind: "review", tag: "hard", at: S.step + 5 });
          msg = `Rätt! Svårt ord – du får det en gång till i omgången, och igen ${smWhen(mem[k].due)}`;
        } else msg = `Nästa repetition ${smWhen(mem[k].due)}`;
      } else {
        ns.tries++;
        if (ns.tries < (hard ? 4 : 3)) push({ key: k, kind: "review", tag: "again", at: S.step + gap });
        msg = "Den kommer tillbaka om en stund – och igen imorgon";
        extraInfo = remediate(node);
      }
    }

    // Visa resultatet
    const fb = x.fb, correct = node[fmt.ans];
    fb.className = "feedback " + (ok ? (G === 2 || x.almost ? "almost" : "ok") : "no");
    fb.innerHTML = "";
    if (!x.judged) {
      const title = ok ? (x.almost ? "✓ " + almostText(correct).split(":")[0] : "✓ " + phrPick("praise")) : x.how === "dk" ? "Inga problem – här är svaret" : "✗ Inte riktigt";
      fb.append(el("b", "", title + (x.aiScore != null && !x.ai ? ` (${x.aiScore} %)` : "")));
      if (x.ai) fb.append(aiFbBox(x.ai));
      else if (x.note) fb.append(el("div", "hard-ai", "🤖 " + x.note));
      if (!ok || x.almost || fmt.type === "explain") {
        const f = el("div", "hard-facit"); f.append(el("small", "", (fmt.ans === "sv" ? L.sv : L.es) + ":"), el("span", "", correct)); fb.append(f);
      }
    } else fb.append(el("b", "", ok ? (G === 3 ? "✓ Bra!" : "〜 Delvis – den kommer tillbaka lite tidigare") : "Okej – den kommer tillbaka snart"));
    if (msg) fb.append(el("small", "sm-msg", msg));
    if (got.length) {
      const r = el("div", "sm-rel sm-got");
      r.append(el("small", "", "🧱 Repeterade även på köpet:"), ...got.map(p => smChip(ctx, p)));
      fb.append(r);
    }
    if (extraInfo.length) {
      const r = el("div", "sm-rel");
      r.append(el("small", "", "🧱 Det här bygger på – vi kollar grunderna direkt:"), ...extraInfo.map(p => smChip(ctx, p)));
      fb.append(r);
    }
    if (!ok) { const ask = askElliot(node); if (ask) fb.append(ask); }
    if (!ok) playClass(x.card, "shake"); else if (!x.fromEl || x.fromEl === x.card) { playClass(x.card, "pop"); burst(x.card, ["✨", "⭐", "💫"], 8); }
    playClass(fb, "pop-in");
    if (lang) speak(node.es);
    x.nextRow.classList.remove("hidden");
    setPbar(S.step, estTotal());
    persist(null);
    if (autoNextOn()) { x.nextBtn.focus(); autoNext(x.nextBtn, { wrong: !ok, hold: fb, extra: x.read || 0 }); }   // Inställningar → Gå vidare automatiskt
    else if (x.auto && !got.length) setTimeout(() => { if (S.cur === st && alive(x.nextBtn)) next(); }, 1100);
    else x.nextBtn.focus();
    document.onkeydown = e => {
      if (e.target.closest("input, textarea, select, button, .chat-panel, .notes-panel")) return;
      if (e.key === "Enter") { e.preventDefault(); next(); }
    };
  }
  // Rätt på ett kort = en liten repetition av grunderna det bygger på (Fractional Implicit Repetition)
  function credit(node, now) {
    const got = [];
    for (const p of ctx.pre.get(node.key) || []) {
      const m = mem[p];
      // Bara en gång per dygn och kort, så att flera stora kort inte blåser upp samma grund
      if (!m || !m.n || now - m.t < SM_DAY / 4 || (m.ic && now - m.ic < SM_DAY / 2) || S.credited.has(p)) continue;
      const R = smRet(m, now);
      const inc = Math.exp(SM_W[8]) * (11 - m.d) * Math.pow(m.s, -SM_W[9]) * (Math.exp(SM_W[10] * (1 - R)) - 1);
      const s = Math.min(36500, m.s * (1 + 0.5 * inc));
      if (s <= m.s * 1.01) continue;
      const wasDue = smIsDue(m, now, ctx.exam);
      mem[p] = smFinish({ ...m, s, ic: now });
      smMemSet(p, mem[p]);
      S.credited.add(p);
      if (wasDue && !smIsDue(mem[p], now, ctx.exam)) { got.push(p); S.stats.implicit.add(p); }
    }
    return got;
  }
  // Fel på ett stort kort: kolla grunderna det bygger på direkt efteråt
  function remediate(node) {
    const out = [];
    let off = 1;
    for (const p of (ctx.pre.get(node.key) || []).slice(0, 3)) {
      if (!ctx.nodes.has(p) || S.pending.some(x => x.key === p)) continue;
      const m = mem[p], ps = nsOf(p);
      if (["intro", "mc", "recall", "pretest"].includes(ps.phase)) continue;     // lärs in just nu
      if (!m || !m.n) {
        S.newQ = S.newQ.filter(x => x !== p);
        push({ key: p, kind: "intro", tag: "base", for: node.key, at: S.step + off++ });
        S.introduced++;
      } else if (ps.lastOk < S.step - 6) push({ key: p, kind: "review", tag: "base", for: node.key, at: S.step + off++ });
      else continue;
      out.push(p);
    }
    return out;
  }

  function finish() {
    if (S.finished) return;
    S.finished = true;
    smRunPut(deck, null);
    showSmartDone(deck, len, ctx, S);
  }
  next();
}

// =====================================================================
//  Klart!
// =====================================================================
function showSmartDone(deck, len, ctx, S) {
  titleEl.textContent = "Smart pluggande";
  render("tpl-smart-done", "smart-done");
  goBack = deck.back; reopen = deck.back;
  if (typeof dcMarkDone === "function") dcMarkDone();
  const st = S.stats, share = st.answers ? st.right / st.answers : 0, mins = Math.max(1, Math.round((Date.now() - st.start) / 60000));
  sfx("complete", st.answers ? share : 1);
  if (st.firstN >= 5 && st.firstOk === st.firstN) announceAch(addTotal("perfect"));
  const fig = $("#smDoneFig");
  if (typeof mascotEl === "function") fig.append(mascotEl(share >= 0.8 ? "celebrate" : share >= 0.5 ? "happy" : "think", "done-fig"));
  else fig.textContent = share >= 0.8 ? "🎉" : "💪";
  $("#smDoneTitle").textContent = share >= 0.8 ? phrPick("praise") : share >= 0.5 ? phr("good") : phr("keep");
  $("#smDoneText").textContent = `${S.step} övningar på ${mins} min · ${Math.round(100 * share)} % rätt`;
  const tiles = $("#smDoneStats");
  const tile = (icon, n, label, cls, i) => {
    const t = el("div", "sm-dtile " + cls); t.style.setProperty("--i", i);
    t.append(el("span", "sm-dtile-ic", icon), el("b", "", String(n)), el("small", "", label));
    tiles.append(t);
    if (typeof n === "number" && n) setTimeout(() => { if (alive(t) && typeof countUp === "function") countUp(t.querySelector("b"), n); }, 200 + i * 120);
  };
  tile("✨", st.learned.length, st.learned.length === 1 ? "nytt kort inlärt" : "nya kort inlärda", "new", 0);
  tile("🔁", st.reviewed.size, "repeterade", "rev", 1);
  tile("🧱", st.implicit.size, "repeterade på köpet", "base", 2);
  tile("🎯", Math.round(100 * share) + " %", "rätt", "acc", 3);
  const extra = $("#smDoneExtra");
  if (st.unlocked.length) {
    const r = el("div", "sm-rel sm-unl");
    r.append(el("small", "", "🔓 Upplåsta stora kort:"), ...st.unlocked.map(k => smChip(ctx, k)));
    extra.append(r);
  }
  ctx.mem = smMemFor(ctx.list);
  $("#smDoneMastery").append(smMasteryEl(ctx, st.before));
  // När är det dags igen?
  const now = Date.now(), dues = ctx.list.filter(n => n.inDeck && ctx.mem[n.key]?.n).map(n => ctx.mem[n.key].due).filter(Boolean).sort((a, b) => a - b);
  const nx = $("#smNext");
  if (dues.length) {
    const first = dues[0], sameDay = dues.filter(d => new Date(d).toDateString() === new Date(first).toDateString()).length;
    nx.append(el("span", "sm-next-ic", "📅"), el("span", "", first <= now ? `Några kort är redan redo att repeteras igen – kör en omgång till!`
      : `Nästa repetition: ${smWhen(first)} (${sameDay} kort). Kom tillbaka då – det är så minnet blir långvarigt.`));
  } else nx.classList.add("hidden");
  if (share >= 0.5) setTimeout(() => burst(fig, ["🎉", "⭐", "✨", "🧠", "💫"], 18), 300);
  $("#smAgain").onclick = () => smartPlay(deck, len);
  $("#smBack").onclick = () => (deck.back || showHome)();
  $("#smMap2").onclick = () => showSmart(deck);
}

// =====================================================================
//  Knappen i Öva-menyn
// =====================================================================
function smQuickCounts(deck) {
  const canon = smCanonMap(), mem = smMemAll(), now = Date.now(), exam = smExamFor(deck), seen = new Set();
  let due = 0, fresh = 0, n = 0;
  for (const it of deck.items) {
    if (!it.sv || !it.es) continue;
    const k = canon(it);
    if (seen.has(k)) continue;
    seen.add(k); n++;
    const m = mem[k];
    if (!m || !m.n) { if (!knowsBox(it.box?.())) fresh++; else if (now - (Number(it.last?.()) || 0) > SM_DAY) due++; }
    else if (smMissed(it) || smIsDue(m, now, exam)) due++;
  }
  return { due, fresh, n };
}
function smMenuButton(deck0) {
  const anchor = view.querySelector("#pmExam") || view.querySelector("#pmGrid");
  if (!anchor) return;
  const deck = deck0.refresh ? deck0.refresh() : deck0;
  const sub = { ...deck, back: () => showPracticeMenu(deck0) };
  const q = smQuickCounts(deck);
  const b = el("button", "pm-smart");
  b.type = "button";
  const wrap = el("span", "sm-ic-wrap"); wrap.innerHTML = smIcon();
  const text = el("span", "pm-adv-text");
  const title = el("b", "", "Smart pluggande");
  b.append(el("span", "pm-new", "NYTT"));
  text.append(title, el("small", "", "Grunderna först, repetition precis innan du glömmer och övningar som blir svårare i takt med att du lär dig – byggt på inlärningsforskning"));
  const pills = el("span", "pm-smart-pills");
  if (q.n < 2) pills.append(el("span", "", "Lägg till minst 2 kort"));
  else {
    if (q.due) pills.append(el("span", "p-due", `🔁 ${q.due} att repetera`));
    if (q.fresh) pills.append(el("span", "p-new", `✨ ${q.fresh} nya`));
    if (!q.due && !q.fresh) pills.append(el("span", "p-ok", "✓ Allt sitter – förstärk"));
    if (smRunGet(sub)) pills.prepend(el("span", "p-saved", "💾 Fortsätt där du var"));
  }
  text.append(pills);
  b.append(wrap, text, el("span", "pm-adv-go", "▶"));
  if (q.n < 2) { b.disabled = true; b.classList.add("off"); }
  b.onclick = () => showSmart(sub);
  anchor.before(b);
}
(function smHook() {
  const orig = showPracticeMenu;
  showPracticeMenu = function (deck) {
    orig(deck);
    try { smMenuButton(deck); } catch (e) { console.warn("Smart pluggande:", e); }
  };
  ["smart", "smart-map", "smart-play", "smart-done"].forEach(v => KIND_KEEP_VIEWS.add(v));
  if (typeof SYNC_SAFE_VIEWS !== "undefined") { SYNC_SAFE_VIEWS.add("smart"); SYNC_SAFE_VIEWS.add("smart-map"); }
})();
