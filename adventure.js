"use strict";
// =====================================================================
//  Äventyr – en stig med delar, lektioner, kistor och kontrollpunkter.
//  Man måste klara alla övningar i en lektion (fel kommer tillbaka tills
//  de sitter) innan nästa nivå låses upp.
// =====================================================================

const ADV_LESSON_SIZE = 5;
const ADV_COLORS = [
  { c: "#2fb344", d: "#23862f" }, { c: "#8b5cf6", d: "#6a3fd0" }, { c: "#1c9be6", d: "#1574ad" },
  { c: "#f0883e", d: "#c46420" }, { c: "#e0479e", d: "#b0307a" }, { c: "#14b8a6", d: "#0e8a7c" }
];
const ADV_OFFSETS = [0, 46, 70, 46, 0, -46, -70, -46];
const ADV_MASCOTS = ["🦎", "🐂", "🌵", "🦜", "🐙", "🦊"];
// Beröm och hejarop kommer från phr() i app.js – på konfigens språk, eller svenska för ämnen
const ADV_UNIT_DESC = {
  "Grundord": "Vardagsfraser, mat, pengar och vanliga verb",
  "Spanska steg 3": "Arbete, resor, samhälle, åsikter, preteritum och studier"
};

// Fler märken för äventyret
ACHIEVEMENTS.push(
  { id: "adv1", icon: "🗺️", name: "Äventyrare", desc: "Klara 5 lektioner i Äventyr", goal: 5, val: t => t.advLessons || 0 },
  { id: "adv25", icon: "🧭", name: "Upptäcktsresande", desc: "Klara 25 lektioner i Äventyr", goal: 25, val: t => t.advLessons || 0 },
  { id: "advCheck", icon: "🏰", name: "Kontrollpunkt", desc: "Klara en kontrollpunkt i Äventyr", goal: 1, val: t => t.advChecks || 0 }
);

function advState() { return load(lsKey("adv"), {}) || {}; }
function advSave(st) { save(lsKey("adv"), st); }
function advAudioOn() { return load("app.advAudio", "on") !== "off" && isLanguage() && "speechSynthesis" in window; }
function advMicOn() { return load("app.advMic", "on") !== "off" && isLanguage() && !!speechRecognitionClass(); }

// Bonus-XP (lektion klar, kistor): räknas in i dagens XP men inte som ett svar
function addBonusXP(n) {
  if (typeof xpBoost === "function") n = Math.round(n * xpBoost());
  const days = getDays(), k = todayKey(), d = days[k] || { n: 0, xp: 0 };
  d.xp = (d.xp || 0) + n; addDayCfg(d, { xp: n }); days[k] = d; save("app.days", days);
  const lvl = addXP(n);
  if (lvl) {
    toast(`⭐ Ny nivå: ${lvl}!`);
    setTimeout(() => burst({ x: innerWidth / 2, y: innerHeight / 3 }, ["⭐", "🌟", "✨", "🎊"], 22), 300);
  }
  announceAch(checkAchievements());
}

// ---------- Bygg stigen ----------
function advChunks(items) {
  const out = [];
  for (let i = 0; i < items.length; i += ADV_LESSON_SIZE) out.push(items.slice(i, i + ADV_LESSON_SIZE));
  if (out.length > 1 && out[out.length - 1].length < 3) { const last = out.pop(); out[out.length - 1].push(...last); }
  return out;
}
// Varje nivå är hälften så lång som förut: de gamla lektionerna (5 ord) delas i två halvor.
// Halvorna får a/b i id:t, och en gammal klar lektion räknas som att båda halvorna är klara.
// Kontrollpunkten ligger kvar i slutet av delen – alltså dubbelt så många nivåer bort.
function advLessons(items) {
  const out = [];
  advChunks(items).forEach((words, k) => {
    if (words.length < 4) { out.push({ words, id: `L${k + 1}`, k, last: true }); return; }
    const h = Math.ceil(words.length / 2);
    out.push({ words: words.slice(0, h), id: `L${k + 1}a`, legacy: `L${k + 1}`, k, last: false });
    out.push({ words: words.slice(h), id: `L${k + 1}b`, legacy: `L${k + 1}`, k, last: true });
  });
  return out;
}
function advDone(st, n) { return !!(st[n.id]?.done || (n.legacy && st[n.legacy]?.done)); }

// ---------- Fler plattformar (delar) som AI skapar ----------
function advExtras() { const a = load(lsKey("advExtra"), []); return Array.isArray(a) ? a.filter(p => p && Array.isArray(p.chapters)) : []; }
function advExtrasSave(a) { save(lsKey("advExtra"), a); }
// Svårighetssteg för nästa AI-plattform: ett steg upp för varje plattform som redan finns (jämn kurva)
function advNextStep() { return advExtras().filter(p => p.kind !== "hard" && p.kind !== "grammar").length + (hasBuiltinDecks() ? 3 : 0); }
// 🔤 Grammatik-plattformar: moment man kan välja (per språk). Plattformen tar med de vanligaste oregelbundna.
const ADV_GRAMMAR = {
  es: ["Presens – regelbundna verb", "Presens – oregelbundna verb", "Ser och estar", "Gustar och liknande verb", "Reflexiva verb", "Preteritum", "Imperfekt", "Preteritum eller imperfekt", "Perfekt", "Futurum", "Konditionalis", "Imperativ", "Presens konjunktiv", "Objektspronomen", "Por och para", "Adjektiv – genus och plural", "Jämförelser"],
  en: ["Present simple och continuous", "Past simple – med oregelbundna verb", "Present perfect", "Past perfect", "Will och going to", "If-satser (conditionals)", "Passiv form", "Modala hjälpverb", "Indirekt tal", "Relativa pronomen", "Adjektiv och adverb", "A, an och the", "Prepositioner"],
  de: ["Presens – med starka verb", "Perfekt med haben och sein", "Preteritum (Präteritum)", "Modala hjälpverb", "Ackusativ och dativ", "Prepositioner med ackusativ och dativ", "Adjektivböjning", "Bisatser och ordföljd", "Separabla verb", "Reflexiva verb", "Futurum", "Konjunktiv II", "Passiv"],
  fr: ["Presens – med oregelbundna verb", "Passé composé med avoir och être", "Imperfekt (imparfait)", "Passé composé eller imparfait", "Futur simple", "Futur proche", "Konditionalis", "Subjonctif", "Negation", "Objektspronomen", "Adjektiv – genus och plural", "Reflexiva verb", "Partitiv (du, de la, des)"],
  it: ["Presens – med oregelbundna verb", "Passato prossimo med avere och essere", "Imperfekt (imperfetto)", "Futuro semplice", "Konditionalis", "Imperativ", "Congiuntivo presente", "Objektspronomen", "Bestämd och obestämd artikel", "Prepositioner med artikel", "Reflexiva verb"],
  pt: ["Presens – med oregelbundna verb", "Pretérito perfeito", "Pretérito imperfeito", "Ser och estar", "Futurum", "Konditionalis", "Imperativ", "Presente do conjuntivo", "Pronomen", "Prepositioner med artikel"]
};
function advGrammarList() { return isLanguage() ? (ADV_GRAMMAR[cfg().lang] || ADV_GRAMMAR.es) : []; }
const ADV_STEP_NAMES = ["A1", "A1", "A1+", "A2", "A2", "A2+", "B1", "B1", "B1+", "B2", "B2+", "C1"];
function advStepName(step) {
  return isLanguage() ? "nivå " + ADV_STEP_NAMES[Math.min(step, ADV_STEP_NAMES.length - 1)] : `steg ${step + 1}`;
}
// Nivåer man kan välja själv (språk: A1–C1, ämnen: Grund/E/C/A) och vilket steg i kurvan de motsvarar
function advLevels() {
  return isLanguage() ? [["A1", 1], ["A2", 4], ["B1", 7], ["B2", 9], ["C1", 11]] : [["Grund", 1], ["E", 3], ["C", 5], ["A", 7]];
}
// Förvalet: nivån som motsvarar nästa steg i den jämna kurvan
function advDefaultLevel(step = advNextStep()) {
  if (isLanguage()) return ADV_STEP_NAMES[Math.min(step, ADV_STEP_NAMES.length - 1)].replace("+", "");
  return step <= 1 ? "Grund" : step <= 3 ? "E" : step <= 5 ? "C" : "A";
}
function advLevelLabel(p) {
  if (p.level) return isLanguage() ? p.level : p.level === "Grund" ? "Grundnivå" : p.level + "-nivå";
  return advStepName(p.step || 0);
}
async function advCreatePlatform(theme = "", level = "", grammar = "") {
  const ai = aiConfig();
  if (!aiEnabled()) throw new Error("AI är inte inkopplad");
  const lang = isLanguage(), chosen = advLevels().find(([l]) => l === level);
  // Förvalet följer den jämna kurvan exakt; en annan nivå hoppar till den nivåns steg
  const step = chosen && chosen[0] !== advDefaultLevel() ? chosen[1] : advNextStep();
  const known = [...new Set([...advUnits().flatMap(u => u.words), ...cards].map(w => lang ? w.es : w.sv).filter(Boolean))].slice(-600);
  const titles = advUnits().map(u => u.title);
  const r = await fetchJson(ai.url.replace(/\/+$/, ""), {
    method: "POST", headers: aiHeaders(ai),
    // Grammatik: nya workern gör en grammatikplattform (regel + tabell per kapitel). En äldre worker läser
    // bara "theme", så grammatiken står där också – då blir det en ordplattform om grammatiken.
    body: JSON.stringify({ mode: "advGen", step, level: chosen ? chosen[0] : "", titles, known, cfg: aiCfgPayload(),
      theme: grammar ? `${grammar} (grammatik – med de vanligaste oregelbundna formerna)`.slice(0, 80) : String(theme || "").slice(0, 80),
      ...(grammar ? { grammar: String(grammar).slice(0, 100) } : {}) })
  }, 90000);
  if (r.error) throw new Error(r.error);
  const chapters = (Array.isArray(r.chapters) ? r.chapters : [])
    .map(c => ({ label: String(c.label || "Kapitel").slice(0, 60), words: (c.words || []).filter(w => w && w.sv && w.es).map(w => ({ sv: String(w.sv), es: String(w.es) })),
      ...(c.rule ? { rule: String(c.rule).slice(0, 600) } : {}),
      ...(Array.isArray(c.table) && c.table.length ? { table: c.table.filter(r => Array.isArray(r)).slice(0, 10).map(r => [String(r[0] || "").slice(0, 60), String(r[1] || "").slice(0, 80)]) } : {}) }))
    .filter(c => c.words.length);
  if (!chapters.length) throw new Error("AI:n gav inga ord – försök igen");
  const p = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), title: String(r.title || "Ny plattform").slice(0, 60),
    desc: String(r.desc || "").slice(0, 80), step, level: chosen ? chosen[0] : "", theme: grammar ? "" : String(theme || "").slice(0, 80), chapters, ts: Date.now(),
    ...(grammar ? { kind: "grammar", grammar: String(grammar).slice(0, 100) } : {}) };
  advExtrasSave([...advExtras(), p]);
  return p;
}

function advUnits() {
  const units = [];
  const make = (key, title, desc, groups, extra = null) => {
    const u = { key, idx: units.length, title, desc, color: ADV_COLORS[units.length % ADV_COLORS.length],
      mascot: ADV_MASCOTS[units.length % ADV_MASCOTS.length], nodes: [], extra };
    let lessons = 0;
    for (const g of groups) {
      u.nodes.push({ type: "label", text: g.label, words: g.items, idBase: g.idBase, catId: g.catId || null, rule: g.rule || null, table: g.table || null });
      if (!g.items.length) { u.nodes.push({ type: "empty", id: g.idBase + ":empty", group: g }); continue; }
      const ls = advLessons(g.items);
      ls.forEach((l, j) => {
        u.nodes.push({ type: "lesson", id: `${g.idBase}:${l.id}`, legacy: l.legacy ? `${g.idBase}:${l.legacy}` : null,
          words: l.words, title: g.label, no: j + 1, of: ls.length, rule: g.rule || null, table: g.table || null });
        // Kistorna ligger kvar där de låg förut (efter var tredje gammal lektion)
        if (l.last && ++lessons % 3 === 0) u.nodes.push({ type: "chest", id: `${g.idBase}:C${l.k + 1}` });
      });
    }
    u.words = u.nodes.filter(n => n.type === "lesson").flatMap(n => n.words);
    if (u.nodes.filter(n => n.type === "lesson").length >= 2) {
      u.nodes.push({ type: "check", id: `u:${key}:check`, words: u.words, title: `Kontrollpunkt – ${title}` });
    }
    units.push(u);
  };
  if (hasBuiltinDecks()) {
    const groups = {};
    for (const d of BUILTIN_DECKS) (groups[d.group || "Grundord"] ||= []).push(d);
    for (const [g, decks] of Object.entries(groups)) {
      make("d:" + g, g, ADV_UNIT_DESC[g] || "Färdiga ord",
        decks.map(d => ({ label: d.name, items: builtinDeck(d).items, idBase: "d:" + d.id })));
    }
  }
  const ready = c => c.sv && c.es;
  const sorted = [...cards].sort((a, b) => a.created - b.created);
  for (const m of mainCats()) {
    const subs = subCats(m.id), groups = [];
    const direct = sorted.filter(c => c.cat === m.id && ready(c));
    if (direct.length || !subs.length) groups.push({ label: m.name, items: myCardsDeck(direct).items, idBase: "cat:" + m.id, catId: m.id });
    for (const sc of subs) {
      groups.push({ label: sc.name, items: myCardsDeck(sorted.filter(c => c.cat === sc.id && ready(c))).items, idBase: "cat:" + sc.id, catId: sc.id });
    }
    make("cat:" + m.id, m.name, "Dina egna kort", groups);
  }
  const loose = sorted.filter(c => ready(c) && (!c.cat || !catById(c.cat)));
  if (loose.length) make("mina", "Mina kort", "Kort utan kategori", [{ label: "Mina kort", items: myCardsDeck(loose).items, idBase: "mina" }]);
  // AI-plattformarna sist – de blir svårare och svårare
  const hardPs = [];
  for (const p of advExtras()) {
    if (p.kind === "hard") { hardPs.push(p); continue; }
    make("x:" + p.id, p.title, p.desc || "Skapad av AI", p.chapters.map((c, ci) => {
      const deck = { id: `x:${p.id}:${ci}`, name: c.label, words: c.words.map(w => [w.es, w.sv]) };
      return { label: c.label, items: builtinDeck(deck).items, idBase: deck.id, rule: c.rule || null, table: c.table || null };
    }), p);
  }
  // Plattformar av dina svåraste ord: samma kort som på de andra plattformarna, så att progressen följer med.
  // Finns ett kort inte längre blir det en kopia av ordet.
  if (hardPs.length) {
    const byKey = new Map();
    for (const u of units) for (const w of u.words) if (w.key && !byKey.has(w.key)) byKey.set(w.key, w);
    for (const c of myCardsDeck(cards.filter(x => x.sv && x.es)).items) if (!byKey.has(c.key)) byKey.set(c.key, c);
    for (const p of hardPs) {
      make("x:" + p.id, p.title, p.desc || "Dina svåraste ord", p.chapters.map((c, ci) => {
        const deck = { id: `x:${p.id}:${ci}`, name: c.label, words: c.words.map(w => [w.es, w.sv]) };
        const copies = builtinDeck(deck).items;
        const items = c.words.map(w => byKey.get(w.ref) || copies.find(x => sameText(x.es, w.es))).filter(Boolean);
        return { label: c.label, items, idBase: deck.id };
      }), p);
    }
  }
  // Kortlekarna: en del per lek med underlekarna som kapitel. Sist och på en egen stig, så att inget som redan är öppet låses.
  if (typeof tstLive === "function" && tstLive() && typeof klDecks === "function") {
    const items = advDeckItems();
    for (const d of klDecks().filter(x => !x.parent)) {
      if (d.fromCat && catById(d.fromCat)) continue;   // kategorin är redan en egen del
      const groups = [d, ...klChildren(d.id)].map(x => ({ label: x.name, items: items.get(x.id) || [], idBase: "kl:" + x.id })).filter(g => g.items.length);
      if (!groups.length) continue;
      make("kl:" + d.id, d.name, "Din kortlek", groups);
      units[units.length - 1].deck = d.id;
    }
  }
  return units;
}
// Korten i kortlekarna, per lek. Svaren sparas via den vanliga kortleks-övningen med nyladdade kort varje gång:
// en lektion kan blanda ord från flera lekar, och då får en gammal lista inte skriva över den andra.
function advDeckItems() {
  const all = klDecks(), by = new Map();
  const fresh = (deck, id) => klPracticeDeckIds(new Set([deck]), {}).items.find(x => x.id === id);
  for (const c of [...klCards()].sort((a, b) => (a.added || 0) - (b.added || 0))) {
    if (!c.sv || !c.es || !all.some(d => d.id === c.deck)) continue;
    const key = "k:" + c.id, now = { box: c.box || 0, n: c.seen || 0, w: c.wrong || 0, y: !!c.yellow };
    const via = (fn, ...a) => {
      const f = fresh(c.deck, c.id); if (!f) return undefined;
      const r = f[fn](...a), s = f.stat(); now.box = f.box(); now.n = s.n; now.w = s.w; now.y = f.isYellow(); return r;
    };
    if (!by.has(c.deck)) by.set(c.deck, []);
    by.get(c.deck).push({ id: c.id, sv: c.sv, es: c.es, key, isYellow: () => now.y, toggleYellow: () => via("toggleYellow"),
      yellowText: on => on ? "🟡 Gulmarkerad i kortleken" : "Gulmarkeringen borttagen", remove: () => { fresh(c.deck, c.id)?.remove(); },
      box: () => now.box, stat: () => ({ n: now.n, w: now.w }), due: () => stats.due?.[key] || 0,
      record: (...a) => via("record", ...a), touch: (...a) => via("touch", ...a) });
  }
  return by;
}
// Plattformar av svåra ord har en egen stig: alltid öppen, och de låser inte resten av äventyret
function advOwnPath(u) { return u?.extra?.kind === "hard" || !!u?.deck; }   // kortlekar är också alltid öppna
// Räknar ut vilka noder som är klara, öppna och låsta
function advStatus(units) {
  const st = advState();
  let open = true, current = null;
  for (const u of units) {
    u.locked = false;
    let first = true, ownOpen = true;
    const own = advOwnPath(u);
    for (const n of u.nodes) {
      if (n.type === "label") continue;
      if (n.type === "empty") { n.state = "empty"; continue; }
      const done = advDone(st, n);
      n.ownCur = false;
      if (own) {   // egen stig (svåra ord): första nivån som inte är klar är öppen
        n.state = done ? "done" : ownOpen ? "open" : "locked";
        if (n.type !== "chest" && !done) { n.ownCur = ownOpen; ownOpen = false; }
        continue;
      }
      n.state = done ? "done" : open ? "open" : "locked";
      if (first) { u.locked = n.state === "locked"; first = false; }
      if (n.type !== "chest" && !done) {
        if (open && !current) current = n;
        open = false;
      }
    }
  }
  return current;
}

// ---------- Stigen ----------
let advBack = null;
// Stjärnan och bocken på stigen ritas. Som tecken hamnade de olika högt beroende på enhetens typsnitt.
const ADV_NODE_SVG = {
  "★": `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12.00 2.85L14.44 9.09L21.13 9.48L15.95 13.73L17.64 20.22L12.00 16.60L6.36 20.22L8.05 13.73L2.87 9.48L9.56 9.09z" fill="currentColor" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/></svg>`,
  "✓": `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.400l4.600 4.700L19 6.900" fill="none" stroke="currentColor" stroke-width="3.600" stroke-linecap="round" stroke-linejoin="round"/></svg>`
};
function advNodeIcon(icon) {
  const s = el("span", "adv-node-icon");
  if (ADV_NODE_SVG[icon]) { s.classList.add("drawn"); s.innerHTML = ADV_NODE_SVG[icon]; } else s.textContent = icon;
  return s;
}
function showAdventure(opts = {}) {
  if (opts.back) advBack = opts.back;
  titleEl.textContent = "Äventyr";
  goBack = advBack || showHome; reopen = () => showAdventure();
  render("tpl-adv", "adv");
  document.body.classList.add("adv-bg");
  const units = advUnits(), current = advStatus(units);
  // Språk: hämta exempelmeningar till de närmaste nivåerna i förväg (så att meningsövningarna finns när man börjar)
  if (isLanguage() && current) setTimeout(() => {
    const u = units.find(x => x.nodes.includes(current));
    if (!u || currentView !== "adv") return;
    const ws = u.nodes.slice(u.nodes.indexOf(current)).filter(n => n.type === "lesson" || n.type === "check").slice(0, 3).flatMap(n => n.words || []);
    advSentFetch(ws, advLevelFor(u));
  }, 1500);

  // Statusrad: streak, nivå, XP och dagens mål
  const xp = getXP(), lvl = levelFromXP(xp), lo = xpForLevel(lvl), hi = xpForLevel(lvl + 1);
  $("#advStreak").textContent = currentStreak();
  view.querySelector(".adv-stat.streak").classList.toggle("cold", todayCount() === 0);
  $("#advLevel").textContent = lvl;
  $("#advXP").textContent = xp;
  $("#advXPBar").style.width = Math.round(100 * (xp - lo) / (hi - lo)) + "%";
  $("#advGoal").textContent = goalInfo().text;

  const path = $("#advPath");
  if (!units.length) {
    path.append(el("p", "muted center", "Lägg till kort i Mina kort, så blir det lektioner här."));
    path.append(advAddPlatformCard());
    return;
  }
  let nodeIdx = 0;
  for (const u of units) {
    const sec = el("section", "adv-unit" + (u.locked ? " locked" : ""));
    sec.style.setProperty("--c", u.color.c); sec.style.setProperty("--cd", u.color.d);
    // Banner för delen
    const ban = el("div", "adv-banner");
    const bt = el("div", "adv-banner-text");
    bt.append(el("small", "", `DEL ${u.idx + 1}` + (u.deck ? " · 🗂️ KORTLEK · ALLTID ÖPPEN" : advOwnPath(u) ? " · 🔁 SVÅRA ORD · ALLTID ÖPPEN" : u.extra ? ` · ${u.extra.kind === "grammar" ? "🔤 GRAMMATIK" : "✨ AI"} · ${advLevelLabel(u.extra)}${u.extra.theme ? " · " + u.extra.theme : ""}` : "")), el("b", "", u.title), el("span", "", u.desc));
    ban.append(bt);
    if (u.extra) {
      const del = el("button", "adv-plat-del", "🗑");
      del.type = "button"; del.title = "Ta bort plattformen"; del.setAttribute("aria-label", `Ta bort ${u.title}`);
      del.onclick = async e => {
        e.stopPropagation();
        const ok = await confirmDialog({ title: `Ta bort ${u.title}?`, text: advOwnPath(u) ? "Plattformen försvinner från äventyret. Orden finns kvar på sina vanliga plattformar, och svåra ord kommer fortfarande tillbaka i andra lektioner." : "Plattformen och dess nivåer försvinner från äventyret. Ord du har lagt till i Mina kort finns kvar.", ok: "Ta bort", danger: true, icon: "🗑" });
        if (!ok) return;
        const before = advExtras();
        advExtrasSave(before.filter(p => p.id !== u.extra.id));
        showAdventure();
        if (typeof undoSnack === "function") undoSnack(`${u.title} borttagen`, () => { advExtrasSave(before); showAdventure(); });
        else toast(`🗑 ${u.title} borttagen`);
      };
      ban.append(del);
    }
    if (u.locked) {
      const jump = el("button", "adv-jump", "⏩ Hoppa hit");
      jump.title = "Gör ett test på det du hoppar över";
      jump.onclick = () => runAdvLesson({ type: "jump", id: "jump:" + u.key, unit: u, units }, u);
      ban.append(jump);
    } else ban.append(el("span", "adv-banner-icon", u.mascot));
    sec.append(ban);

    const col = el("div", "adv-path-col");
    let i = 0, mascotPlaced = false;
    for (const n of u.nodes) {
      if (n.type === "label") {
        // Kapitelnamnet är också en knapp för att repetera hela kapitlet
        const st = advState();
        const started = n.words.length && u.nodes.some(x => x.type === "lesson" && x.id.startsWith(n.idBase + ":L") && advDone(st, x));
        const lab = el("button", "adv-label" + (started ? " can-repeat" : ""));
        lab.append(el("span", "", n.text));
        if (started) lab.append(el("span", "adv-label-rep", "🔁 Repetera"));
        if (n.rule) {
          const rb = el("span", "adv-label-rule", "📘 Regeln"); rb.setAttribute("role", "button"); rb.tabIndex = 0; rb.title = "Visa regeln för kapitlet";
          rb.onclick = e => { e.stopPropagation(); advRuleShow(n); };
          rb.onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); advRuleShow(n); } };
          lab.append(rb);
        }
        lab.title = started ? `Repetera alla ${n.words.length} begrepp i ${n.text}` : "Klara minst en lektion i kapitlet för att kunna repetera det";
        lab.onclick = e => {
          e.stopPropagation();
          if (!started) { toast(n.words.length ? "🔒 Klara minst en lektion i kapitlet först" : "Inga kort i kapitlet än"); playClass(lab, "shake"); return; }
          runChapterReview(n, u);
        };
        col.append(lab);
        continue;
      }
      const wrap = el("div", "adv-node-wrap");
      const off = ADV_OFFSETS[i % ADV_OFFSETS.length];
      wrap.style.setProperty("--x", off + "px");
      wrap.style.setProperty("--i", nodeIdx++);
      const btn = el("button", `adv-node ${n.type} ${n.state}`);
      btn.dataset.id = n.id;
      const icon = n.type === "chest" ? (n.state === "done" ? "📭" : "🎁")
        : n.type === "check" ? "🏆" : n.type === "empty" ? "＋"
        : n.state === "done" ? "✓" : n.state === "locked" ? "🔒" : "★";
      btn.append(advNodeIcon(icon));
      btn.setAttribute("aria-label", nodeLabel(n));
      if (n === current || n.ownCur) {
        btn.classList.add("current");
        const bub = el("div", "adv-bubble", advRunGet(n.id) ? "FORTSÄTT" : st0(n) ? "REPETERA" : "BÖRJA");
        wrap.append(bub);
      }
      btn.onclick = e => { e.stopPropagation(); openNodePop(wrap, n, u, units); };
      wrap.append(btn);
      // En figur bredvid stigen, på motsatt sida
      if (!mascotPlaced && i === 2) {
        const m = el("div", "adv-mascot" + (off >= 0 ? " left" : " right"));
        const fig = typeof mascotEl === "function"
          ? mascotEl(["wave", "happy", "love", "proud", "celebrate", "idle"][u.idx % 6], "path-fig")
          : el("span", "adv-mascot-fig", u.mascot);
        const cheers = phr("cheer");
        m.append(el("span", "adv-mascot-say", cheers[(u.idx + 2) % cheers.length]), fig);
        wrap.append(m);
        mascotPlaced = true;
      }
      col.append(wrap);
      i++;
    }
    sec.append(col);
    path.append(sec);
  }
  path.append(advAddPlatformCard(units));
  view.onclick = e => { if (!e.target.closest(".adv-pop")) closeNodePops(); };

  // Scrolla till där du är, och animera det du nyss klarade
  const curBtn = current && view.querySelector(`.adv-node[data-id="${CSS.escape(current.id)}"]`);
  requestAnimationFrame(() => {
    // På startsidan (sidan bredvid hemsidan) skrollas bara den sidan – scrollIntoView flyttade även sidorna runt om
    const slide = curBtn?.closest(".pg-slide");
    if (slide) { const r = curBtn.getBoundingClientRect(), s = slide.getBoundingClientRect(); slide.scrollTop += r.top - s.top - (slide.clientHeight - r.height) / 2; }
    else curBtn?.scrollIntoView({ block: "center", behavior: animOn() && opts.justDone ? "smooth" : "auto" });
    if (opts.justDone) {
      const doneBtn = view.querySelector(`.adv-node[data-id="${CSS.escape(opts.justDone)}"]`);
      setTimeout(() => {
        if (doneBtn) { playClass(doneBtn, "pop"); burst(doneBtn, ["⭐", "✨", "💛"], 10); }
        if (curBtn && curBtn !== doneBtn) {
          setTimeout(() => { playClass(curBtn, "unlock"); burst(curBtn, ["🔓", "✨", "⭐"], 12); sfx("unlock"); toast("🔓 Ny nivå upplåst!"); }, 650);
        }
      }, 350);
    }
  });
}
function st0(n) { return advDone(advState(), n); }

// Sist på stigen: skapa en ny plattform med AI (när dina egna kort inte räcker till fler nivåer),
// eller en plattform av dina svåraste ord (utan AI)
function advAddPlatformCard(units = null) {
  const box = el("section", "adv-addplat");
  const step = advNextStep();
  box.append(el("div", "adv-addplat-icon", "✨"), el("b", "", "Fler plattformar"));
  if (!aiEnabled()) {
    box.append(el("p", "", "Dina egna kort blir plattformar av sig själva (en per kategori). " + (ktFree() ? "Nya plattformar med AI ingår i Basic." : "Koppla in AI i Inställningar, så kan den skapa nya plattformar med nya ord när korten inte räcker.")));
    box.append(advHardSection(units));
    return box;
  }
  const lang = isLanguage();
  const intro = el("p", "", `Dina egna kort blir plattformar av sig själva. När de inte räcker skapar AI en ny plattform med 20 nya ${lang ? "ord" : "begrepp"} – välj nivå och skriv vilket område du vill öva på.`);
  box.append(intro);
  // Språk: ord (som förut) eller 🔤 grammatik – t.ex. preteritum med de vanligaste oregelbundna verben
  let kind = "words", grammar = "";
  const kinds = el("div", "adv-kinds");
  const gramBox = el("div", "adv-gram hidden");
  if (lang) {
    const mk = (id, ic, name, sub) => {
      const b = el("button", "adv-kind" + (id === kind ? " on" : "")); b.type = "button"; b.dataset.k = id;
      b.append(el("span", "adv-kind-ic", ic), el("b", "", name), el("small", "", sub));
      b.onclick = () => {
        kind = id;
        kinds.querySelectorAll(".adv-kind").forEach(x => x.classList.toggle("on", x === b));
        gramBox.classList.toggle("hidden", id !== "grammar");
        inp.placeholder = id === "grammar" ? "…eller skriv ett eget moment, t.ex. por och para" : "Skriv vad du vill, t.ex. verb, oregelbundna verb i dåtid, mat";
        intro.textContent = id === "grammar"
          ? "AI:n gör en plattform om ett grammatikmoment på din nivå: regeln förklarad, de vanligaste oregelbundna formerna och övningar i meningar."
          : `Dina egna kort blir plattformar av sig själva. När de inte räcker skapar AI en ny plattform med 20 nya ord – välj nivå och skriv vilket område du vill öva på.`;
        btn.textContent = id === "grammar" ? "＋ SKAPA GRAMMATIKPLATTFORM" : "＋ SKAPA NY PLATTFORM";
        areaLbl.textContent = id === "grammar" ? "Eget moment (valfritt)" : "Område";
        hint.textContent = id === "grammar" ? "Både grammatiken och nivån räknas in: A1 blir korta former, B1 och uppåt längre meningar." : "Tomt område: AI:n väljer ett nytt område åt dig.";
        playClass(b, "pop"); sfx("select");
      };
      return b;
    };
    kinds.append(mk("words", "📚", "Ord och fraser", "Som förut"), mk("grammar", "🔤", "Grammatik", "Nytt"));
    const gl = el("div", "adv-gram-list");
    advGrammarList().forEach((g, i) => {
      const c = el("button", "adv-gram-chip", g); c.type = "button"; c.style.setProperty("--i", i);
      c.onclick = () => {
        grammar = grammar === g ? "" : g;
        gl.querySelectorAll(".adv-gram-chip").forEach(x => x.classList.toggle("on", x.textContent === grammar));
        if (grammar) inp.value = "";
        playClass(c, "pop");
      };
      gl.append(c);
    });
    gramBox.append(el("small", "adv-addplat-lbl", "Grammatik"), gl);
    box.append(kinds, gramBox);
  }
  // Nivå: förvald till nästa steg i den jämna kurvan
  let level = advDefaultLevel(step);
  const lv = el("div", "adv-addplat-levels");
  lv.setAttribute("role", "radiogroup"); lv.setAttribute("aria-label", "Nivå");
  for (const [l] of advLevels()) {
    const c = el("button", "adv-lv" + (l === level ? " on" : ""), lang || l === "Grund" ? l : l + "-nivå");
    c.type = "button"; c.setAttribute("role", "radio"); c.setAttribute("aria-checked", String(l === level));
    if (l === advDefaultLevel(step)) c.append(el("small", "", "nästa"));
    c.onclick = () => {
      level = l;
      lv.querySelectorAll(".adv-lv").forEach(x => { const on = x === c; x.classList.toggle("on", on); x.setAttribute("aria-checked", String(on)); });
      playClass(c, "pop");
    };
    lv.append(c);
  }
  const areaLbl = el("small", "adv-addplat-lbl", "Område");
  box.append(el("small", "adv-addplat-lbl", "Nivå"), lv, areaLbl);
  const inp = el("input", "adv-addplat-theme");
  inp.type = "text"; inp.maxLength = 80;
  inp.placeholder = lang ? "Skriv vad du vill, t.ex. verb, oregelbundna verb i dåtid, mat" : "Skriv vad du vill, t.ex. bolagsformer, budget, kalkyler";
  inp.setAttribute("aria-label", "Område (valfritt)");
  const btn = el("button", "adv-btn", "＋ SKAPA NY PLATTFORM");
  btn.type = "button";
  inp.oninput = () => { if (kind === "grammar" && inp.value.trim() && grammar) { grammar = ""; gramBox.querySelectorAll(".adv-gram-chip").forEach(x => x.classList.remove("on")); } };
  btn.onclick = async () => {
    const g = kind === "grammar" ? (grammar || inp.value.trim()) : "";
    if (kind === "grammar" && !g) { toast("Välj ett grammatikmoment – eller skriv ett eget"); playClass(gramBox, "shake"); return; }
    btn.disabled = true; inp.disabled = true; btn.textContent = "SKAPAR…"; box.classList.add("busy");
    lv.querySelectorAll("button").forEach(x => { x.disabled = true; });
    try {
      const p = await advCreatePlatform(kind === "grammar" ? "" : inp.value.trim(), level, g);
      toast(`✨ Ny plattform: ${p.title}`);
      sfx("unlock");
      if (!document.body.contains(box)) return;   // har gått vidare under tiden
      advShowNewUnit(p);
    } catch (e) {
      toast("Kunde inte skapa plattformen: " + (e.message || e));
      btn.disabled = false; inp.disabled = false; btn.textContent = kind === "grammar" ? "＋ SKAPA GRAMMATIKPLATTFORM" : "＋ SKAPA NY PLATTFORM"; box.classList.remove("busy");
      lv.querySelectorAll("button").forEach(x => { x.disabled = false; });
    }
  };
  inp.onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); btn.click(); } };
  const hint = el("small", "adv-addplat-hint", "Tomt område: AI:n väljer ett nytt område åt dig.");
  box.append(inp, hint, btn);
  box.append(advHardSection(units));
  return box;
}
// Visa en plattform som just skapades (bara sidan skrollas när äventyret ligger bredvid hemsidan)
function advShowNewUnit(p) {
  showAdventure();
  const ban = [...view.querySelectorAll(".adv-banner b")].find(b => b.textContent === p.title)?.closest(".adv-banner");
  if (ban) requestAnimationFrame(() => requestAnimationFrame(() => {
    const slide = ban.closest(".pg-slide"), sec = ban.closest(".adv-unit");
    if (slide) slide.scrollTop += sec.getBoundingClientRect().top - slide.getBoundingClientRect().top - 60;
    else sec.scrollIntoView({ block: "start" });
    playClass(ban, "pop"); setTimeout(() => burst(ban, ["✨", "⭐", "💫"], 14), 300);
  }));
}

// ---------- Plattform av dina svåraste ord (ingen AI behövs) ----------
const ADV_HARD_N = 15, ADV_HARD_MIN = 4;
// Orden du har svarat fel på flest gånger i äventyret (sen i alla övningar), från alla vanliga plattformar
function advHardestWords(units = null) {
  const list = (units || advUnits()).filter(u => !advOwnPath(u)).flatMap(u => u.words);
  return hardRank(list).slice(0, ADV_HARD_N);
}
function advHardSection(units = null) {
  const lang = isLanguage(), noun = lang ? "ord" : "begrepp";
  const sec = el("div", "adv-hardplat");
  const words = advHardestWords(units);
  const nHard = words.filter(w => hardIs(hardKeyOf(w))).length;
  sec.append(el("b", "adv-hardplat-title", `🔁 Dina svåraste ${noun}`));
  if (words.length < ADV_HARD_MIN) {
    sec.append(el("p", "", `Här kan du göra en plattform av de ${noun} du har haft svårast för, när du har svarat fel på några. ` +
      `${lang ? "Ord" : "Begrepp"} du ofta svarar fel på kommer också tillbaka av sig själva i andra lektioner.`));
    return sec;
  }
  sec.append(el("p", "", `En plattform med de ${words.length} ${noun} du har svarat fel på flest gånger` +
    (nHard ? ` (${nHard} räknas som svåra just nu)` : "") + ". Den är öppen direkt, och det du klarar där räknas på de vanliga plattformarna också."));
  const prev = el("div", "adv-hardplat-words");
  words.slice(0, 10).forEach(w => prev.append(el("span", "", lang ? w.es : w.sv)));
  if (words.length > 10) prev.append(el("span", "more", `+${words.length - 10}`));
  const btn = el("button", "adv-btn hard", `🔁 SKAPA PLATTFORM AV SVÅRA ${noun.toUpperCase()}`);
  btn.type = "button";
  btn.onclick = () => {
    const p = advCreateHardPlatform(words);
    toast(`🔁 Ny plattform: ${p.title}`);
    sfx("unlock");
    advShowNewUnit(p);
  };
  sec.append(prev, btn);
  return sec;
}
function advCreateHardPlatform(words) {
  const lang = isLanguage(), n = advExtras().filter(p => p.kind === "hard").length;
  const p = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), kind: "hard",
    title: n ? `Svåra ord ${n + 1}` : "Svåra ord",
    desc: `${words.length} ${lang ? "ord" : "begrepp"} du har haft svårast för`,
    chapters: [{ label: lang ? "Dina svåraste ord" : "Dina svåraste begrepp", words: words.map(w => ({ sv: w.sv, es: w.es, ref: hardKeyOf(w) })) }],
    ts: Date.now() };
  advExtrasSave([...advExtras(), p]);
  return p;
}
function nodeLabel(n) {
  if (n.type === "chest") return "Skattkista";
  if (n.type === "check") return n.title;
  if (n.type === "empty") return `${n.group.label}: inga kort än`;
  return `${n.title}, lektion ${n.no} av ${n.of}`;
}

function closeNodePops() {
  view.querySelectorAll(".adv-pop").forEach(p => p.remove());
  view.querySelectorAll(".adv-node-wrap.popped").forEach(w => w.classList.remove("popped"));
}
function openNodePop(wrap, n, u, units) {
  closeNodePops();
  wrap.classList.add("popped");   // över noderna nedanför
  const pop = el("div", "adv-pop " + n.state);
  const add = (cls, text) => { const e = el("div", cls, text); pop.append(e); return e; };
  if (n.type === "empty") {
    add("adv-pop-title", n.group.label);
    add("adv-pop-sub", "Inga kort här än. Lägg till ord i den här kategorin så blir det lektioner.");
    const b = el("button", "adv-btn", "LÄGG TILL ORD");
    b.onclick = () => { listCat = n.group.catId || "all"; save(lsKey("listCat"), listCat); showMyCards(); };
    pop.append(b);
  } else if (n.state === "locked") {
    add("adv-pop-title", n.type === "chest" ? "Skattkista" : n.type === "check" ? n.title : `${n.title}`);
    add("adv-pop-sub", n.type === "lesson" ? `Lektion ${n.no} av ${n.of} · Klara nivåerna innan för att låsa upp` : "Klara nivåerna innan för att låsa upp");
    const b = el("button", "adv-btn locked", "🔒 LÅST"); b.disabled = true; pop.append(b);
  } else if (n.type === "chest") {
    add("adv-pop-title", n.state === "done" ? "Kistan är öppnad" : "Skattkista!");
    add("adv-pop-sub", n.state === "done" ? "Du har redan tagit skatten." : "Öppna den för att få bonus-XP.");
    if (n.state !== "done") {
      const b = el("button", "adv-btn", "ÖPPNA");
      b.onclick = e => { e.stopPropagation(); openChest(wrap, n); };
      pop.append(b);
    }
  } else {
    const done = n.state === "done";
    add("adv-pop-title", n.type === "check" ? n.title : n.title);
    add("adv-pop-sub", n.type === "check"
      ? `${Math.min(10, n.words.length)} ord från hela delen · klara alla för att ta dig vidare`
      : `Lektion ${n.no} av ${n.of} · ${n.words.length} ord: ` + n.words.map(w => isLanguage() ? w.es : w.sv).join(", "));
    const run = advRunGet(n.id);
    if (run) {
      add("adv-pop-saved", `💾 Sparad: ${run.completed} av ${run.total} klara`);
      const b = el("button", "adv-btn", "FORTSÄTT DÄR DU VAR");
      b.onclick = e => { e.stopPropagation(); runAdvLesson(n, u); };
      const r = el("button", "adv-pop-restart", "Börja om");
      r.onclick = e => { e.stopPropagation(); runAdvLesson(n, u, { fresh: true }); };
      pop.append(b, r);
    } else {
      const b = el("button", "adv-btn", done ? "REPETERA +XP" : n.type === "check" ? "STARTA TESTET" : "STARTA +10 XP");
      b.onclick = e => { e.stopPropagation(); if (n.rule && n.no === 1 && !done) advRuleShow(n, () => runAdvLesson(n, u)); else runAdvLesson(n, u); };
      pop.append(b);
      if (n.rule) { const rl = el("button", "adv-pop-restart", "📘 Se regeln"); rl.type = "button"; rl.onclick = e => { e.stopPropagation(); advRuleShow(n); }; pop.append(rl); }
    }
  }
  wrap.append(pop);
  playClass(pop, "pop-in");
}

function openChest(wrap, n) {
  const btn = wrap.querySelector(".adv-node");
  const st = advState(); st[n.id] = { done: true, ts: Date.now() }; advSave(st);
  const amount = 10 + Math.floor(Math.random() * 4) * 5;   // 10–25 XP
  closeNodePops();
  playClass(btn, "shake");
  sfx("chest", { kind: "thud", lvl: 1 });
  setTimeout(() => {
    sfx("chest", { kind: "reveal", lvl: 2 });
    btn.querySelector(".adv-node-icon").textContent = "📭";
    btn.classList.remove("open"); btn.classList.add("done");
    playClass(btn, "pop");
    burst(btn, ["💎", "🪙", "✨", "⭐"], 16);
    const coins = typeof earnCoins === "function" ? earnCoins(amount) : 0;
    floatText(`+${amount} XP` + (coins ? `  +${coins} 🪙` : ""), btn, "big");
    addBonusXP(amount);
    toast(`🎁 Skatt! +${amount} XP` + (coins ? ` och ${coins} 🪙` : ""));
    if (typeof refreshMascotBits === "function") refreshMascotBits();
  }, animOn() ? 420 : 0);
}

// =====================================================================
//  Sparad progress inne i en nivå
//  Efter ADV_RUN_MIN besvarade övningar sparas nivån efter varje svar. Går man ut
//  och in igen fortsätter man där man var (eller börjar om). Bara på den här enheten.
// =====================================================================
const ADV_RUN_MIN = 2, ADV_RUN_DAYS = 7, ADV_RUN_MAX = 6;
function advRuns() {
  const r = load(lsKey("advRun"), {}) || {}, now = Date.now();
  for (const k of Object.keys(r)) if (!r[k] || !Array.isArray(r[k].queue) || now - (r[k].ts || 0) > ADV_RUN_DAYS * 864e5) delete r[k];
  return r;
}
function advRunGet(id) { return advRuns()[id] || null; }
function advRunPut(id, run) {
  const r = advRuns();
  if (run) r[id] = run; else if (r[id]) delete r[id]; else return;
  Object.keys(r).sort((a, b) => r[b].ts - r[a].ts).slice(ADV_RUN_MAX).forEach(k => delete r[k]);
  save(lsKey("advRun"), r);
}

// =====================================================================
//  Lektionen
// =====================================================================
function advPool() {
  const pool = [];
  for (const u of advUnits()) for (const w of u.words) pool.push({ sv: w.sv, es: w.es });
  for (const c of cards) if (c.sv && c.es) pool.push({ sv: c.sv, es: c.es });
  return pool;
}
// =====================================================================
//  Meningar (som i Duolingo): exempelmeningar till orden – för ordbrickor, lucka, lyssna och läsa högt.
//  AI:n skriver 2 meningar per ord (workerläget advSent, billigaste modellen) och de sparas (advSent).
//  Kort som redan är meningar (minst 4 ord) används direkt. Finns ingen mening (än) blir det en vanlig ordövning.
// =====================================================================
const ADV_SENT_TYPES = new Set(["sBank", "sListenBank", "sBankSv", "sGap", "sGapType", "sWord", "sMeaning", "sHear", "sListenType", "sSpeak"]);
const ADV_SENT_MAXKEYS = 1500;
function advSentKey(es) { return stripAccents(String(es || "").toLowerCase()).replace(/[¿¡?!.,;:…"'«»()]/g, " ").replace(/\s+/g, " ").trim(); }
function advToks(s) { return String(s || "").replace(/[¿¡?!.,;:…"«»()]/g, " ").split(/\s+/).filter(Boolean); }
// Brickorna glider till sin nya plats i stället för att hoppa dit (FLIP)
function advFlip(els, mutate) {
  if (!animOn() || matchMedia("(prefers-reduced-motion: reduce)").matches) return mutate();
  els.forEach(e => e.classList.add("moved"));   // ingen pop-in igen när brickan flyttas
  const first = els.map(e => [e, e.getBoundingClientRect()]);
  mutate();
  for (const [e, r0] of first) {
    if (!e.isConnected) continue;
    const r1 = e.getBoundingClientRect(), dx = r0.left - r1.left, dy = r0.top - r1.top;
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;
    e.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }], { duration: 240, easing: "cubic-bezier(.25,.9,.35,1)" });
  }
}
function advSentAll() { const a = load(lsKey("advSent"), {}); return a && typeof a === "object" && !Array.isArray(a) ? a : {}; }
function advSentClean(x) {
  if (!x || typeof x.es !== "string" || typeof x.sv !== "string") return null;
  const es = x.es.trim(), sv = x.sv.trim(), te = advToks(es).map(t => t.toLowerCase()), ts = advToks(sv).map(t => t.toLowerCase());
  if (te.length < 2 || ts.length < 2) return null;
  const blank = String(x.blank || "").trim(), bl = blank.toLowerCase().replace(/[¿¡?!.,;:…"«»()]/g, "");
  const okB = !!bl && te.includes(bl);
  const arr = (a, n) => (Array.isArray(a) ? a : []).map(v => String(v || "").trim()).filter(Boolean).slice(0, n);
  return {
    es, sv, blank: okB ? blank.replace(/[¿¡?!.,;:…"«»()]/g, "") : "",
    gap: okB ? arr(x.gap, 2).filter(g => !/\s/.test(g) && g.toLowerCase() !== bl) : [],
    dEs: arr(x.dEs, 3).filter(d => !/\s/.test(d) && !te.includes(d.toLowerCase())),
    dSv: arr(x.dSv, 3).filter(d => !/\s/.test(d) && !ts.includes(d.toLowerCase())),
    fakeSv: arr(x.fakeSv, 2).filter(f => !sameText(f, sv)),
    fakeEs: arr(x.fakeEs, 2).filter(f => !sameText(f, es))
  };
}
// Meningarna till ett ord (kortet självt om det redan är en mening)
function advSentFor(w) {
  if (!w || !w.es || !isLanguage()) return [];
  const own = wordCount(w.es) >= 4 && w.sv
    ? [{ es: w.es.split("/")[0].trim(), sv: w.sv.split("/")[0].trim(), blank: "", gap: [], dEs: [], dSv: [], fakeSv: [], fakeEs: [], own: true }] : [];
  return [...own, ...(advSentAll()[advSentKey(w.es)] || []), ...kwSentences(w, cfg().lang)];   // AI:ns egna, sedan appens färdiga
}
// Vad en övning behöver av meningen
function advSentOk(s, t) {
  if (t === "sGap") return !!s.blank && s.gap.length >= 2;
  if (t === "sGapType" || t === "sWord") return !!s.blank;
  if (t === "sMeaning") return s.fakeSv.length >= 2;
  if (t === "sHear") return s.fakeEs.length >= 2;
  return true;
}
// Samma mening hela tiden för en och samma övning (cur.k)
function advSentPick(w, t, cur) {
  const all = advSentFor(w);
  if (cur && cur.k != null && all[cur.k] && advSentOk(all[cur.k], t)) return all[cur.k];
  const ok = all.map((s, i) => (advSentOk(s, t) ? i : -1)).filter(i => i >= 0);
  if (!ok.length) return null;
  const k = ok[Math.floor(Math.random() * ok.length)];
  if (cur) cur.k = k;
  return all[k];
}
function advLevelFor(u) { return u?.extra ? (u.extra.level || advDefaultLevel(u.extra.step || 0)) : "A1–A2"; }
// Hämtar meningar för ord som saknar dem, i bakgrunden – övningarna använder dem så fort de finns
const advSentBusy = new Set();
let advSentPause = 0;
async function advSentFetch(words, level = "", known = null) {
  if (!isLanguage()) return 0;
  const lang = cfg().lang;
  await kwLoad(lang);                                    // de 1000 vanligaste orden har färdiga meningar (kanda.js), även offline
  if (!aiEnabled() || !navigator.onLine || Date.now() < advSentPause || cfg().lang !== lang) return 0;
  const all = advSentAll(), seen = new Set();
  const need = (words || []).filter(w => {
    if (!w || !w.es || !w.sv || wordCount(w.es) >= 4) return false;
    const k = advSentKey(w.es);
    if (all[k] || advSentBusy.has(k) || seen.has(k) || kwSentences(w, lang).length) return false;
    seen.add(k); return true;
  }).slice(0, 12);
  if (!need.length) return 0;
  const keys = need.map(w => advSentKey(w.es));
  keys.forEach(k => advSentBusy.add(k));
  try {
    const ai = aiConfig();
    const kn = known || [...new Set(advPool().map(p => p.es).filter(Boolean))].slice(0, 300);
    const r = await fetchJson(ai.url.replace(/\/+$/, ""), {
      method: "POST", headers: aiHeaders(ai),
      body: JSON.stringify({ mode: "advSent", cfg: aiCfgPayload(), level, words: need.map(w => ({ es: w.es, sv: w.sv })), known: kn })
    }, 60000);
    if (r.error) throw new Error(r.error);
    const store = advSentAll();
    let n = 0;
    (r.items || []).forEach((it, i) => {
      const ss = (it.sentences || []).map(advSentClean).filter(Boolean).slice(0, 2);
      if (!ss.length) return;
      let k = advSentKey(it.word);
      if (!keys.includes(k)) k = keys[i];            // AI:n skrev ordet lite annorlunda – samma ordning som frågan
      if (!k || (store[k] && store[k].length)) return;
      store[k] = ss; n++;
    });
    for (const k of keys) if (!store[k]) store[k] = [];   // inga meningar till ordet – fråga inte igen
    const all2 = Object.keys(store);
    if (all2.length > ADV_SENT_MAXKEYS) all2.slice(0, all2.length - ADV_SENT_MAXKEYS).forEach(k => delete store[k]);
    save(lsKey("advSent"), store);
    return n;
  } catch (e) {
    advSentPause = Date.now() + 60000;   // försök igen om en minut
    console.warn("Meningar till Äventyr:", e);
    return 0;
  } finally { keys.forEach(k => advSentBusy.delete(k)); }
}
// Rättar en skriven mening: små stavfel räknas som nästan rätt
function advSentCheck(input, target) {
  const n = s => String(s || "").toLowerCase().replace(/[¿¡?!.,;:…"'«»()]/g, " ").replace(/\s+/g, " ").trim();
  const a = n(input), b = n(target);
  if (!a) return "no";
  if (a === b) return "ok";
  if (stripAccents(a) === stripAccents(b)) return "almost";
  if (a.split(" ").length === b.split(" ").length && similarity(stripAccents(a), stripAccents(b)) >= .9) return "almost";
  return "no";
}

// Svåra ord (många fel, se hardIs i app.js) från andra plattformar blandas in i lektioner och kontrollpunkter.
// De som övades längst sedan kommer först, så att de turas om.
function advHardExtras(node, unit, n) {
  if (n <= 0 || advOwnPath(unit) || (node.type !== "lesson" && node.type !== "check")) return [];
  const all = hardAll(), own = new Set((node.words || []).map(hardKeyOf)), seen = new Set(), out = [];
  for (const u of advUnits()) for (const w of u.words) {
    const k = hardKeyOf(w);
    if (!k || own.has(k) || seen.has(k) || !hardIs(all[k])) continue;
    seen.add(k); out.push({ w, p: all[k].p || 0 });
  }
  return out.sort((a, b) => a.p - b.p).slice(0, n).map(x => x.w);
}
// Lägger in svåra ord någonstans i andra halvan av lektionen
function advMixIn(ex, extra) {
  for (const e of extra) {
    const from = Math.ceil(ex.length / 2);
    ex.splice(from + Math.floor(Math.random() * (ex.length - from + 1)), 0, e);
  }
  return ex;
}

// Övningar: först känna igen (flerval/lyssna), sen para ihop, sen själv ta fram ordet (skriv/prata/ordbrickor).
// Språk: blandat med Duolingo-övningar med meningar (s…) – de blir ordövningar om meningen saknas eller ljud/mikrofon är av.
function advPlan(node, unit = null) {
  const lang = isLanguage(), rnd = a => a[Math.floor(Math.random() * a.length)];
  const prod = w => {
    let t = lang ? rnd(["sBank", "sBank", "sListenBank", "sListenBank", "sBankSv", "sGapType", "sListenType", "sSpeak", "pickRev", "type", "listenType", "speak", "bank"])
      : rnd(["pickRev", "type"]);
    if (t === "bank" && wordCount(w.es) < 2) t = "type";
    if (lang && t === "type" && wordCount(w.es) >= 3) t = "bank";
    if (!lang && t === "type" && wordCount(w.sv) > 3) t = "pickRev";
    return t;
  };
  // Känna igen: ett nytt ord visas först som vanligt flerval eller lyssna – ord man har sett förut även i meningar
  const recog = w => !lang ? "pick" : (w.box && w.box() > 0) ? rnd(["pick", "listen", "sMeaning", "sWord", "sGap", "sHear"]) : rnd(["pick", "listen"]);
  if (node.type === "lesson") {
    const words = node.words;
    const ex = shuffle(words).map(w => ({ t: recog(w), w }));
    // Para ihop i varje lektion (svenska till vänster) – fylls på med andra ord ur samma del så att det blir 3–5 par
    const same = (a, b) => sameText(a.es, b.es) || sameText(a.sv, b.sv);
    const pairs = [...words];
    for (const x of shuffle((unit?.words || []).filter(x => x.sv && x.es))) {
      if (pairs.length >= 5) break;
      if (!pairs.some(y => y === x || same(x, y))) pairs.push(x);
    }
    if (pairs.length >= 3) ex.push({ t: "match", words: shuffle(pairs) });
    ex.push(...shuffle(words).map(w => ({ t: prod(w), w })));
    advMixIn(ex, advHardExtras(node, unit, words.length >= 3 ? 2 : 1).map(w => ({ t: prod(w), w, hard: true })));
    // undvik samma ord två gånger i rad
    for (let i = 1; i < ex.length; i++) if (ex[i].w && ex[i].w === ex[i - 1].w && i + 1 < ex.length) [ex[i], ex[i + 1]] = [ex[i + 1], ex[i]];
    return ex;
  }
  // Dagens repetition: en övning per ord. Ord man kan får man ta fram själv, de svaga ibland känna igen först.
  if (node.type === "review") return shuffle(node.words || []).map(w => ({ t: srsLevel(w) >= 2 || Math.random() < .5 ? prod(w) : recog(w), w }));
  // Kontrollpunkt och hoppa-hit-test: 10 ord, ett produktionsprov per ord
  let words = node.words || [];
  if (node.type === "jump") {
    const st = advState();
    words = node.units.slice(0, node.unit.idx).flatMap(u => u.nodes.filter(n => n.type === "lesson" && !advDone(st, n)).flatMap(n => n.words));
    if (!words.length) words = node.units.slice(0, node.unit.idx).flatMap(u => u.words);
  }
  const sample = shuffle(words).slice(0, 10);
  const ex = sample.map(w => ({ t: prod(w), w }));
  if (node.type === "check" && sample.length >= 4) ex.splice(Math.floor(ex.length / 2), 0, { t: "match", words: sample.slice(0, 5) });
  if (node.type === "check") advMixIn(ex, advHardExtras(node, unit, 2).map(w => ({ t: prod(w), w, hard: true })));
  return ex;
}

function runAdvLesson(node, unit, opts = {}) {
  const lang = isLanguage(), L = sideLabels(), langName = lang ? langInfo().name.toLowerCase() : "";
  // Fortsätt en sparad nivå? Orden letas upp igen (de kan ha ändrats sen dess)
  const lookup = node.type === "jump" ? (node.units || []).flatMap(u => u.words) : [...(node.words || []), ...(unit?.words || [])];
  let allWords = null;   // svåra ord från andra plattformar letas upp i hela äventyret
  const findIn = (list, p) => list.find(x => sameText(x.es, p[0]) && sameText(x.sv, p[1])) || list.find(x => sameText(x.es, p[0]));
  const findW = p => p && (findIn(lookup, p) || findIn(allWords ||= advUnits().flatMap(u => u.words), p));
  const enc = e => ({ t: e.t, w: e.w ? [e.w.es, e.w.sv] : null, words: e.words ? e.words.map(x => [x.es, x.sv]) : null, retry: !!e.retry, first: e.first, k: e.k ?? null, h: !!e.hard });
  const dec = e => {
    if (!e || !e.t) return null;
    if (e.t === "match") { const ws = (e.words || []).map(findW).filter(Boolean); return ws.length >= 2 ? { t: "match", words: ws, retry: e.retry, first: e.first } : null; }
    const w = findW(e.w); return w ? { t: e.t, w, retry: e.retry, first: e.first, k: e.k ?? null, hard: !!e.h } : null;
  };
  if (opts.fresh) advRunPut(node.id, null);
  const saved = opts.fresh ? null : advRunGet(node.id);
  let restored = saved ? saved.queue.map(dec).filter(Boolean) : null;
  if (saved && !restored.length && saved.queue.length) restored = null;   // orden finns inte längre
  const plan = restored || advPlan(node, unit);
  if (!plan.length && !restored) { toast("Det finns inga ord att öva på här än"); return; }
  render("tpl-adv-lesson", "adv-lesson");
  document.body.classList.add("adv-lesson", "adv-bg");
  titleEl.textContent = "Äventyr";
  const home = node.back || (() => showAdventure());   // Dagens repetition startas från Öva och går tillbaka dit
  const quit = () => {
    if (answered >= ADV_RUN_MIN) { toast("💾 Sparat – du fortsätter där du var nästa gång"); return home(); }
    if (!answered || confirm(`Vill du avsluta? Nivån sparas först när du har gjort ${ADV_RUN_MIN} övningar.`)) home();
  };
  goBack = quit; reopen = home;
  unit && view.style.setProperty("--c", unit.color.c);
  unit && view.style.setProperty("--cd", unit.color.d);

  const pool = advPool(), sess = practiceSession();
  if (lang) advSentFetch(plan.flatMap(e => e.w ? [e.w] : []), advLevelFor(unit), [...new Set(pool.map(p => p.es))].slice(0, 300));
  const queue = [...plan], isJump = node.type === "jump";
  let total = plan.length, cur = null, checked = false, completed = 0, firstWrong = 0, xpEarned = 0, coinsWon = 0, hearts = 3, answered = 0;
  let t0 = Date.now();
  if (restored) {
    total = Math.max(saved.total || 0, saved.completed + queue.length, 1);
    completed = saved.completed || 0; firstWrong = saved.firstWrong || 0; xpEarned = saved.xpEarned || 0;
    coinsWon = saved.coinsWon || 0; hearts = saved.hearts ?? 3; answered = saved.answered || 0;
    t0 = Date.now() - (saved.elapsed || 0);
    toast(`💾 Du fortsätter där du var – ${completed} av ${total} klara`);
  }
  // Sparar läget efter varje svar (när man har kommit en bit in i nivån)
  const persist = () => {
    if (answered < ADV_RUN_MIN) return;
    if (isJump && hearts <= 0) return advRunPut(node.id, null);
    advRunPut(node.id, { queue: queue.map(enc), total, completed, firstWrong, xpEarned, coinsWon, hearts, answered, elapsed: Date.now() - t0, ts: Date.now() });
  };
  const body = $("#advBody"), checkBtn = $("#advCheck"), sheet = $("#advSheet"), bar = $("#advBar");
  let ex = null;   // aktuell övning: { ready, evaluate(), el }
  // "Jag vet inte": visar svaret och räknas som fel. Ligger uppe under förloppet, långt från skrivfältet.
  const dk = el("button", "btn dontknow adv-dontknow hidden", "🤷 Jag vet inte");
  dk.type = "button"; dk.title = "Visa svaret – räknas inte som rätt";
  dk.show = () => dk.classList.remove("hidden"); dk.hide = () => dk.classList.add("hidden");
  dk.onclick = () => { if (!checked) doCheck(true); };
  $(".adv-top").after(dk);

  $("#advQuit").onclick = quit;
  const hb = $("#advHearts");
  hb.classList.toggle("hidden", !isJump);
  const drawHearts = () => { hb.textContent = "❤️".repeat(hearts) + "🤍".repeat(3 - hearts); };
  drawHearts();

  // Av/på för ljud och mikrofon – samma fråga visas, men utan att höra eller prata.
  // ⚡ Rätta direkt (flerval rättas när man trycker) och ⏩ Gå vidare automatiskt – samma som i Inställningar
  const tAudio = $("#advAudio"), tMic = $("#advMic"), tAuto = $("#advAuto"), tNext = $("#advNext");
  const drawToggles = () => {
    tAuto.classList.toggle("off", !autoCheckOn()); tAuto.title = autoCheckOn() ? "Rätta direkt: på – flerval rättas när du trycker på ett svar" : "Rätta direkt: av – välj ett svar och tryck på KONTROLLERA";
    tNext.classList.toggle("off", !autoNextOn()); tNext.title = autoNextOn() ? `Gå vidare automatiskt: på (${autoNextSec().toString().replace(".", ",")} s)` : "Gå vidare automatiskt: av";
    tAudio.classList.toggle("off", !advAudioOn()); tAudio.title = advAudioOn() ? "Ljud på – tryck för att stänga av" : "Ljud av – tryck för att sätta på";
    tMic.classList.toggle("off", !advMicOn()); tMic.title = advMicOn() ? "Mikrofon på – tryck för att stänga av" : "Mikrofon av – tryck för att sätta på";
    tAudio.classList.toggle("hidden", !lang); tMic.classList.toggle("hidden", !lang);
    tMic.disabled = !speechRecognitionClass();
    if (!speechRecognitionClass()) tMic.title = "Mikrofonen stöds inte i den här webbläsaren";
  };
  const toggle = (key, onNow) => {
    save(key, onNow ? "off" : "on");
    drawToggles();
    toast(key === "app.advAudio" ? (advAudioOn() ? "🔊 Ljud på" : "🔇 Ljud av – inga lyssna-övningar") : (advMicOn() ? "🎤 Mikrofon på" : "Mikrofon av – inga prata-övningar"));
    if (!checked && cur) show();   // samma fråga, men i en form som passar
  };
  tAudio.onclick = () => toggle("app.advAudio", advAudioOn());
  tMic.onclick = () => toggle("app.advMic", advMicOn());
  tAuto.onclick = () => {
    save("app.autoCheck", autoCheckOn() ? "off" : "on"); drawToggles(); playClass(tAuto, "pop");
    toast(autoCheckOn() ? "⚡ Rätta direkt – tryck på ett svar så rättas det på en gång" : "Rätta direkt av – välj ett svar och tryck på KONTROLLERA");
    if (!checked && ex?.mc) checkBtn.classList.toggle("hidden", autoCheckOn());
  };
  tNext.onclick = () => {
    save("app.autoNext", autoNextOn() ? "off" : "on"); drawToggles(); playClass(tNext, "pop");
    toast(autoNextOn() ? `⏩ Går vidare automatiskt efter ${autoNextSec().toString().replace(".", ",")} s – ändra tiden i Inställningar` : "Går inte vidare automatiskt – tryck på FORTSÄTT");
    if (checked && autoNextOn()) autoNext(checkBtn, { wrong: checkBtn.classList.contains("bad"), hold: sheet });
    else if (!autoNextOn()) autoNextStop();
  };
  drawToggles();

  // Vilken form en övning får just nu (beroende på av/på-knapparna)
  const SENT_NOAUDIO = { sListenBank: "sBank", sListenType: "sGapType", sHear: "sMeaning" };
  const SENT_FALLBACK = { sBank: w => (wordCount(w.es) >= 2 ? "bank" : "type"), sListenBank: () => "listenType", sBankSv: () => "pickRev", sGap: () => "pick",
    sGapType: () => "type", sWord: () => "pick", sMeaning: () => "pick", sHear: () => "listen", sListenType: () => "listenType", sSpeak: () => "speak" };
  const effective = c => {
    let t = c.t;
    if (ADV_SENT_TYPES.has(t)) {
      if (!advAudioOn() && SENT_NOAUDIO[t]) t = SENT_NOAUDIO[t];
      if (!advMicOn() && t === "sSpeak") t = "sBank";
      if (!advSentPick(c.w, t, c)) {
        t = SENT_FALLBACK[t](c.w);
        // sListenType utan ljud → sGapType utan mening → type
        if (t === "listenType" && !advAudioOn()) t = "type";
      }
    }
    if (t === "listen" && !advAudioOn()) return "pickRev";
    if (t === "listenType" && !advAudioOn()) return "type";
    if (t === "speak" && !advMicOn()) return "pickRev";
    return t;
  };
  const setReady = r => { checkBtn.disabled = !r; };

  // Uppläsning av frågan: medan den läses upp läses ordbrickor och svar du trycker på inte upp
  // (och avbryter den inte). Annars läses de upp som vanligt.
  let qTok = 0, qBusy = false, qSafe = 0;
  function sayQ(text, rate = 0.85, delay = 0) {
    if (!advAudioOn() || !text) return;
    const my = ++qTok;
    qBusy = true; clearTimeout(qSafe);
    const end = () => { if (my === qTok) { qBusy = false; clearTimeout(qSafe); } };
    const go = () => {
      if (my !== qTok) return;
      if (!speak(text, rate, { onend: end })) return end();
      qSafe = setTimeout(end, 2500 + String(text).length * 110 / rate);   // om webbläsaren aldrig säger att den är klar
    };
    if (delay) setTimeout(go, delay); else go();
  }
  function sayTile(text) { if (!qBusy && advAudioOn()) speak(text); }
  function quietQ() { qTok++; qBusy = false; clearTimeout(qSafe); }

  function title(text) { body.append(el("h2", "adv-q-title", text)); }
  function speakBtn(text, big = false) {
    const b = el("button", big ? "adv-sound big" : "adv-sound", "🔊");
    b.type = "button"; b.title = "Lyssna";
    b.onclick = () => { sayQ(text); playClass(b, "pop"); };
    return b;
  }
  // ⚡ Rätta direkt: ett tryck på ett svarsalternativ rättas på en gång
  const autoPick = () => { if (autoCheckOn() && !checked) doCheck(); };
  function options(answer, side, prompt = "") {
    // Gemensam regel (app.js): inga svar som betyder samma sak, och begreppet döljs i förklaringarna
    const opts = mcChoices(answer, side, pool, { prompt });
    const wrap = el("div", "adv-opts");
    let chosen = null;
    opts.forEach((c, i) => {
      const o = c.text;
      const b = el("button", "adv-opt"); b.type = "button";
      b.append(el("span", "adv-opt-key", String(i + 1)), el("span", "", c.label));
      if (c.label.length > 40) b.classList.add("long");
      if (c.ok) b.dataset.ok = "1";
      b.style.setProperty("--i", i);
      b.onclick = () => {
        if (checked) return;
        wrap.querySelectorAll(".adv-opt").forEach(x => x.classList.remove("sel"));
        b.classList.add("sel"); chosen = o; setReady(true);
        playClass(b, "pop"); sfx("select");
        if (side === "es" && lang) sayTile(o);
        autoPick();
      };
      wrap.append(b);
    });
    body.append(wrap);
    return { wrap, get: () => chosen };
  }
  function typeBox(langCode) {
    const form = el("form", "adv-type"); form.autocomplete = "off";
    const inp = el("input"); inp.type = "text"; inp.id = "advInput"; inp.lang = langCode; inp.enterKeyHint = "done";   // ✓ på tangentbordet = Kontrollera
    inp.autocapitalize = "off"; inp.spellcheck = false; inp.placeholder = "Skriv här…";
    const acc = el("div", "accents"); acc.dataset.target = "advInput";
    form.append(inp, acc);
    form.onsubmit = e => { e.preventDefault(); if (!checked && inp.value.trim()) doCheck(); else if (checked) next(); };
    inp.oninput = () => setReady(!!inp.value.trim());
    body.append(form);
    setupAccents(body);
    if (langCode === "sv") acc.classList.add("hidden");
    setTimeout(() => inp.focus(), 60);
    return inp;
  }

  // ---------- Hjälp för meningsövningarna ----------
  // Vanlig och långsam uppläsning (sköldpaddan), som i Duolingo
  function listenRow(text) {
    const q = el("div", "adv-listen");
    const big = speakBtn(text, true), slow = el("button", "adv-sound slow", "🐢");
    slow.type = "button"; slow.title = "Långsamt"; slow.onclick = () => { sayQ(text, 0.55); playClass(slow, "pop"); };
    q.append(big, slow); body.append(q);
    sayQ(text, 0.85, 250);
  }
  // En mening som fråga (med högtalare om den står på målspråket)
  function sentPrompt(text, { audio = false, sub = "" } = {}) {
    const q = el("div", "adv-prompt adv-sent");
    if (audio && advAudioOn()) q.append(speakBtn(text));
    q.append(el("span", "adv-prompt-text" + (text.length > 40 ? " long" : ""), text));
    body.append(q);
    if (sub) body.append(el("div", "adv-speak-sv muted", sub));
    if (audio) sayQ(text, 0.85, 250);
  }
  // Svarsknappar med färdiga texter
  function choiceList(values, { onPick = null, correct = null } = {}) {
    const wrap = el("div", "adv-opts");
    let chosen = null;
    const long = values.some(v => v.length > 40);   // samma textstorlek på alla – annars sticker ett svar ut
    values.forEach((v, i) => {
      const b = el("button", "adv-opt"); b.type = "button";
      b.append(el("span", "adv-opt-key", String(i + 1)), el("span", "", v));
      if (long) b.classList.add("long");
      if (correct != null && sameText(v, correct)) b.dataset.ok = "1";
      b.style.setProperty("--i", i);
      b.onclick = () => {
        if (checked) return;
        wrap.querySelectorAll(".adv-opt").forEach(x => x.classList.remove("sel"));
        b.classList.add("sel"); chosen = v; setReady(true);
        playClass(b, "pop"); sfx("select");
        if (onPick) onPick(v);
        autoPick();
      };
      wrap.append(b);
    });
    body.append(wrap);
    return { wrap, get: () => chosen };
  }
  // Meningen med en lucka (eller ett markerat ord) där ordet "blank" står
  function gapLine(text, blank, node = null) {
    const line = el("div", "adv-gapline");
    const esc = blank.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const m = text.match(new RegExp(`(^|[^\\p{L}\\p{N}])(${esc})(?=[^\\p{L}\\p{N}]|$)`, "iu"));
    const slot = node || el("span", "adv-gap");
    if (!node) slot.textContent = " ".repeat(Math.max(5, blank.length + 2));
    else if (node.tagName !== "INPUT" && !node.textContent) node.textContent = m ? m[2] : blank;
    if (!m) { line.append(document.createTextNode(text + " "), slot); return { line, slot }; }
    const at = m.index + m[1].length;
    line.append(document.createTextNode(text.slice(0, at)), slot, document.createTextNode(text.slice(at + m[2].length)));
    return { line, slot };
  }
  // Ordbrickor: bygg meningen genom att trycka på orden – rätt ord blandat med några luriga extra
  function wordBank(target, extras, { side = "es", other = "", question = "" } = {}) {
    const toks = advToks(target);
    // Första ordet med liten bokstav (annars avslöjar den vilket ord som kommer först) – utom namn som står likadant i den andra meningen
    if (toks.length && /^\p{Lu}\p{Ll}/u.test(toks[0]) && !advToks(other).includes(toks[0]) && !(side === "es" && kwKeepCase(toks[0], cfg().lang))) toks[0] = toks[0].toLowerCase();
    const lower = toks.map(t => t.toLowerCase());
    const want = toks.length <= 4 ? 4 : 3, extra = [];
    const addX = x => {
      const lx = String(x || "").toLowerCase();
      if (!lx || extra.length >= want || lower.includes(lx) || extra.some(e => e.toLowerCase() === lx)) return;
      extra.push(x);
    };
    (extras || []).forEach(addX);
    if (extra.length < want) shuffle(pool.flatMap(p => advToks(p[side]).filter(t => t.length > 1))).forEach(t => addX(side === "es" && kwKeepCase(t, cfg().lang) ? t : t.toLowerCase()));
    const line = el("div", "adv-bank-line"), bank = el("div", "adv-bank");
    body.append(line, bank);
    // Varje bricka har en egen plats i banken. Tar man den ligger en mörkare plats kvar i samma storlek,
    // så att de andra brickorna inte flyttar sig. Trycker man på den i svaret går den tillbaka till sin plats.
    const want0 = toks.map(t => t.toLowerCase()), tiles = [];
    shuffle([...toks, ...extra]).forEach((wd, i) => {
      const slot = el("span", "adv-slot");
      const ghost = el("span", "adv-ghost", wd); ghost.setAttribute("aria-hidden", "true");   // håller platsens storlek
      const tile = el("button", "adv-tile", wd);
      tile.type = "button"; tile.style.setProperty("--i", i);
      slot.append(ghost, tile);
      tile.onclick = () => {
        if (checked) return;
        const toLine = tile.parentElement === slot;
        advFlip([tile, ...line.querySelectorAll(".adv-tile")], () => { if (toLine) line.append(tile); else slot.append(tile); });
        slot.classList.toggle("empty", toLine);
        sfx("select");
        if (side === "es" && toLine) sayTile(wd);
        setReady(!!line.children.length);
      };
      tiles.push({ tile, inTarget: want0.includes(wd.toLowerCase()) });
      bank.append(slot);
    });
    // Svarsraden får plats med hela svaret från början (annars hoppar banken ner när raden blir två)
    requestAnimationFrame(() => {
      const W = line.clientWidth, t0 = tiles[0]?.tile;
      if (!W || !t0 || !t0.offsetHeight) return;
      const gap = 8, h = t0.offsetHeight;
      let rows = 1, x = 0;
      for (const { tile } of tiles.filter(t => t.inTarget)) {
        const w = tile.offsetWidth;
        if (x && x + gap + w > W) { rows++; x = w; } else x += (x ? gap : 0) + w;
      }
      line.style.minHeight = `${rows * h + (rows - 1) * gap + 24}px`;
    });
    const evaluate = quick => {
      const given = [...line.querySelectorAll(".adv-tile")].map(x => x.textContent), g = given.map(t => t.toLowerCase());
      if (g.join(" ") === lower.join(" ")) return { ok: true };
      // Samma ord i en annan ordning kan också vara rätt ("Idag äter jag" / "Jag äter idag") – då får AI:n avgöra
      const sameWords = g.length === lower.length && [...g].sort().join(" ") === [...lower].sort().join(" ");
      if (sameWords && !quick && aiEnabled() && navigator.onLine) {
        return Promise.race([aiGrade(question || target, target, given.join(" ")), new Promise((_, no) => setTimeout(() => no(new Error("tid")), 7000))])
          .then(gr => ({ ok: !!gr.ok, alt: !!gr.ok }), () => ({ ok: false }));
      }
      return { ok: false };
    };
    return { line, evaluate };
  }
  // Lägger till rätt svar och översättning på resultatet (även när AI:n avgör)
  const withInfo = (r, info) => (r && typeof r.then === "function" ? r.then(x => ({ ...x, ...info })) : { ...r, ...info });
  // Säg en mening i mikrofonen
  function micExercise(text, sub, hint) {
    const mic = el("button", "adv-mic", "🎤"); mic.type = "button";
    const status = el("p", "adv-mic-status muted", hint);
    body.append(mic, status, cantLink("Kan inte prata nu", "app.advMic"));
    let tries = 0, result = null, rec = null;
    mic.onclick = () => {
      if (checked) return;
      const SR = speechRecognitionClass();
      rec?.abort?.();
      rec = new SR(); rec.lang = langInfo().tts; rec.interimResults = false; rec.maxAlternatives = 5;
      mic.classList.add("listening"); status.textContent = "🎙 Lyssnar…";
      rec.onresult = e => {
        const heard = [...e.results[0]].map(a => a.transcript);
        mic.classList.remove("listening");
        if (speechMatches(heard, text)) { result = true; status.textContent = `Jag hörde "${heard[0]}"`; doCheck(); }
        else if (++tries >= 3) { result = false; status.textContent = `Jag hörde "${heard[0]}"`; doCheck(); }
        else { status.textContent = `Jag hörde "${heard[0]}" – försök igen (${3 - tries} kvar)`; playClass(mic, "shake"); }
      };
      rec.onerror = e => {
        mic.classList.remove("listening");
        status.textContent = e.error === "not-allowed" ? "Mikrofonen är blockerad – tillåt den, eller tryck på 🎤 uppe till höger för att stänga av prata-övningar."
          : e.error === "no-speech" ? "Jag hörde inget – försök igen." : "Något gick fel (" + e.error + ").";
      };
      rec.onend = () => mic.classList.remove("listening");
      try { rec.start(); } catch { /* redan igång */ }
    };
    return { mic, get: () => result };
  }

  // ---------- Övningstyperna ----------
  function show() {
    body.innerHTML = "";
    setReady(false);
    const t = effective(cur), w = cur.w;
    quietQ();
    if (cur.retry) body.append(el("div", "adv-retry", "↻ TIDIGARE MISSTAG"));
    else if (w && t !== "match" && (cur.hard || hardIs(hardKeyOf(w)))) body.append(el("div", "adv-hard", cur.hard ? "🔁 SVÅRT ORD – ÖVAS EXTRA" : "🔁 SVÅRT ORD"));
    else if (w && t !== "match" && w.box && w.box() === 0 && node.type === "lesson" && cur.first) body.append(el("div", "adv-new", "✨ NYTT ORD"));

    if (t === "pick") {
      // Vad betyder ordet? (språk: spanska → svenska, ämne: begrepp → förklaring)
      title(lang ? "Vad betyder det här?" : `Vilken ${L.es.toLowerCase()} passar?`);
      const q = el("div", "adv-prompt");
      if (lang && advAudioOn()) q.append(speakBtn(w.es));
      q.append(el("span", "adv-prompt-text", lang ? w.es : w.sv));
      body.append(q);
      const o = options(lang ? w.sv : w.es, lang ? "sv" : "es", lang ? w.es : w.sv);
      if (lang) sayQ(w.es, 0.85, 250);
      ex = { evaluate: () => ({ ok: sameText(o.get(), lang ? w.sv : w.es), correct: lang ? w.sv : w.es }), el: o.wrap, mc: true };
    } else if (t === "pickRev") {
      title(lang ? `Hur säger man det på ${langName}?` : `Vilket ${L.sv.toLowerCase()} passar?`);
      const q = el("div", "adv-prompt");
      q.append(el("span", "adv-prompt-text" + ((lang ? w.sv : w.es).length > 40 ? " long" : ""), mcPrompt(lang ? w.sv : w.es, lang ? w.es : w.sv)));
      body.append(q);
      const o = options(lang ? w.es : w.sv, lang ? "es" : "sv", lang ? w.sv : w.es);
      ex = { evaluate: () => ({ ok: sameText(o.get(), lang ? w.es : w.sv), correct: lang ? w.es : w.sv }), el: o.wrap, mc: true };
    } else if (t === "listen") {
      title("Vad hör du?");
      const q = el("div", "adv-listen");
      const big = speakBtn(w.es, true), slow = el("button", "adv-sound slow", "🐢");
      slow.type = "button"; slow.title = "Långsamt"; slow.onclick = () => { sayQ(w.es, 0.5); playClass(slow, "pop"); };
      q.append(big, slow); body.append(q);
      const o = options(w.es, "es", w.sv);
      body.append(cantLink("Kan inte lyssna nu", "app.advAudio"));
      sayQ(w.es, 0.85, 250);
      ex = { evaluate: () => ({ ok: sameText(o.get(), w.es), correct: w.es }), el: o.wrap, mc: true };
    } else if (t === "type") {
      // Språk: svenska → skriv på målspråket. Ämne: förklaring → skriv begreppet
      title(lang ? `Skriv på ${langName}` : `Vilket ${L.sv.toLowerCase()} förklaras?`);
      const q = el("div", "adv-prompt");
      q.append(el("span", "adv-prompt-text" + ((lang ? w.sv : w.es).length > 40 ? " long" : ""), mcPrompt(lang ? w.sv : w.es, lang ? w.es : w.sv)));
      body.append(q);
      const inp = typeBox(lang ? cfg().lang : "sv");
      ex = {
        evaluate: () => {
          const r = check(inp.value, lang ? w.es : w.sv, lang ? "es" : "sv");
          inp.disabled = true;
          return { ok: r !== "no", almost: r === "almost", correct: lang ? w.es : w.sv };
        }, el: inp
      };
    } else if (t === "listenType") {
      title("Skriv det du hör");
      const q = el("div", "adv-listen");
      const big = speakBtn(w.es, true), slow = el("button", "adv-sound slow", "🐢");
      slow.type = "button"; slow.onclick = () => { sayQ(w.es, 0.5); playClass(slow, "pop"); };
      q.append(big, slow); body.append(q);
      const inp = typeBox(cfg().lang);
      body.append(cantLink("Kan inte lyssna nu", "app.advAudio"));
      sayQ(w.es, 0.85, 250);
      ex = {
        evaluate: () => { const r = check(inp.value, w.es, "es"); inp.disabled = true; return { ok: r !== "no", almost: r === "almost", correct: w.es }; },
        el: inp
      };
    } else if (t === "bank") {
      // Bygg ihop svaret med ordbrickor (samma brickor som i meningsövningarna)
      title(`Översätt till ${langName}`);
      const q = el("div", "adv-prompt"); q.append(el("span", "adv-prompt-text" + (w.sv.length > 40 ? " long" : ""), w.sv)); body.append(q);
      const target = w.es.replace(/[¿¡?!.,]/g, "").split("/")[0].trim();
      const wb = wordBank(target, [], { side: "es", other: w.sv, question: `Översätt till ${langName}: "${w.sv}"` });
      ex = { evaluate: q2 => withInfo(wb.evaluate(q2), { correct: w.es }), el: wb.line };
    } else if (t === "speak") {
      title("Säg det här");
      const q = el("div", "adv-prompt");
      if (advAudioOn()) q.append(speakBtn(w.es));
      q.append(el("span", "adv-prompt-text", w.es));
      body.append(q, el("div", "adv-speak-sv muted", w.sv));
      const m = micExercise(w.es, w.sv, "Tryck på mikrofonen och säg ordet");
      ex = { evaluate: () => ({ ok: !!m.get(), correct: w.es }), el: m.mic, auto: true };
    } else if (t === "sBank" || t === "sListenBank" || t === "sBankSv") {
      // Duolingo: "Översätt" med ordbrickor (åt båda hållen) och "Tryck på det du hör"
      const s = advSentPick(w, t, cur), toSv = t === "sBankSv", listen = t === "sListenBank";
      title(listen ? "Tryck på det du hör" : toSv ? "Översätt till svenska" : `Översätt till ${langName}`);
      if (listen) listenRow(s.es); else sentPrompt(toSv ? s.es : s.sv, { audio: toSv });
      const target = toSv ? s.sv : s.es;
      const wb = wordBank(target, toSv ? s.dSv : s.dEs, { side: toSv ? "sv" : "es", other: toSv ? s.es : s.sv,
        question: listen ? `Skriv det du hör på ${langName}: "${s.es}"` : toSv ? `Översätt till svenska: "${s.es}"` : `Översätt till ${langName}: "${s.sv}"` });
      if (listen) body.append(cantLink("Kan inte lyssna nu", "app.advAudio"));
      ex = { evaluate: q => withInfo(wb.evaluate(q), { correct: target, sub: toSv ? s.es : s.sv, say: s.es, note: listen ? `Betyder: ${s.sv}` : "" }), el: wb.line };
    } else if (t === "sGap") {
      // Duolingo: "Välj ordet som saknas"
      const s = advSentPick(w, t, cur);
      title("Välj ordet som saknas");
      const { line, slot } = gapLine(s.es, s.blank);
      body.append(line, el("div", "adv-speak-sv muted", s.sv));
      const o = choiceList(shuffle([s.blank, ...s.gap.slice(0, 2)]), { correct: s.blank, onPick: v => { slot.textContent = v; slot.classList.add("filled"); playClass(slot, "pop"); } });
      ex = { evaluate: () => ({ ok: sameText(o.get(), s.blank), correct: s.es, sub: s.sv, say: s.es }), el: o.wrap, mc: true };
    } else if (t === "sGapType") {
      // Duolingo: "Fyll i översättningen" – skriv ordet som saknas
      const s = advSentPick(w, t, cur);
      title("Skriv ordet som saknas");
      sentPrompt(s.sv);
      const inp = el("input", "adv-gap-input"); inp.type = "text"; inp.id = "advInput"; inp.lang = cfg().lang; inp.enterKeyHint = "done";
      inp.autocapitalize = "off"; inp.spellcheck = false; inp.style.width = Math.max(4, s.blank.length + 1.5) + "ch";
      inp.setAttribute("aria-label", "Ordet som saknas");
      const form = el("form", "adv-type adv-gapform"); form.autocomplete = "off";
      const acc = el("div", "accents"); acc.dataset.target = "advInput";
      form.append(gapLine(s.es, s.blank, inp).line, acc);
      form.onsubmit = e => { e.preventDefault(); if (!checked && inp.value.trim()) doCheck(); else if (checked) next(); };
      inp.oninput = () => setReady(!!inp.value.trim());
      body.append(form); setupAccents(body);
      setTimeout(() => inp.focus(), 60);
      ex = {
        evaluate: () => { const r = check(inp.value, s.blank, "es"); inp.disabled = true; return { ok: r !== "no", almost: r === "almost", correct: s.es, sub: s.sv, say: s.es }; },
        el: inp
      };
    } else if (t === "sWord") {
      // Duolingo: "Läs och svara" – vad betyder det markerade ordet i meningen?
      const s = advSentPick(w, t, cur);
      title("Vad betyder det markerade ordet?");
      const q = el("div", "adv-prompt adv-sent");
      if (advAudioOn()) q.append(speakBtn(s.es));
      const { line } = gapLine(s.es, s.blank, el("b", "adv-hl"));
      q.append(line); body.append(q);
      sayQ(s.es, 0.85, 250);
      const o = options(w.sv, "sv", w.es);
      ex = { evaluate: () => ({ ok: sameText(o.get(), w.sv), correct: w.sv, sub: `${s.es} = ${s.sv}`, say: s.es }), el: o.wrap, mc: true };
    } else if (t === "sMeaning") {
      // Duolingo: "Välj rätt betydelse"
      const s = advSentPick(w, t, cur);
      title("Vad betyder meningen?");
      sentPrompt(s.es, { audio: true });
      const o = choiceList(shuffle([s.sv, ...s.fakeSv.slice(0, 2)]), { correct: s.sv });
      ex = { evaluate: () => ({ ok: sameText(o.get(), s.sv), correct: s.sv, sub: s.es, say: s.es }), el: o.wrap, mc: true };
    } else if (t === "sHear") {
      // Duolingo: "Vad hör du?" – välj meningen du hör
      const s = advSentPick(w, t, cur);
      title("Vad hör du?");
      listenRow(s.es);
      const o = choiceList(shuffle([s.es, ...s.fakeEs.slice(0, 2)]), { correct: s.es });
      body.append(cantLink("Kan inte lyssna nu", "app.advAudio"));
      ex = { evaluate: () => ({ ok: sameText(o.get(), s.es), correct: s.es, sub: s.sv, say: s.es, note: `Betyder: ${s.sv}` }), el: o.wrap, mc: true };
    } else if (t === "sListenType") {
      // Duolingo: "Skriv det du hör" – hela meningen
      const s = advSentPick(w, t, cur);
      title("Skriv det du hör");
      listenRow(s.es);
      const inp = typeBox(cfg().lang);
      body.append(cantLink("Kan inte lyssna nu", "app.advAudio"));
      ex = {
        evaluate: () => { const r = advSentCheck(inp.value, s.es); inp.disabled = true; return { ok: r !== "no", almost: r === "almost", correct: s.es, sub: s.sv, say: s.es, note: `Betyder: ${s.sv}` }; },
        el: inp
      };
    } else if (t === "sSpeak") {
      // Duolingo: "Läs den här meningen" – säg den i mikrofonen
      const s = advSentPick(w, t, cur);
      title("Läs meningen högt");
      sentPrompt(s.es, { audio: true, sub: s.sv });
      const m = micExercise(s.es, s.sv, "Tryck på mikrofonen och läs meningen");
      ex = { evaluate: () => ({ ok: !!m.get(), correct: s.es, sub: s.sv, say: s.es }), el: m.mic, auto: true };

    } else if (t === "match") {
      title(lang ? "Para ihop orden" : `Para ihop ${L.sv.toLowerCase()} och ${L.es.toLowerCase()}`);
      const grid = el("div", "adv-match");
      const left = el("div", "adv-match-col"), right = el("div", "adv-match-col");
      grid.append(left, right); body.append(grid);
      const ws = cur.words;
      let sel = null, matched = 0;
      const mk = (w2, side, colEl, i) => {
        const b = el("button", "adv-mtile" + ((side === "es" ? w2.es : w2.sv).length > 30 ? " long" : ""), side === "es" ? w2.es : w2.sv);
        b.type = "button"; b.style.setProperty("--i", i);
        b.onclick = async () => {
          if (b.classList.contains("done")) return;
          if (side === "es" && lang) sayTile(w2.es);
          if (!sel || sel.side === side) {
            colEl.querySelectorAll(".adv-mtile").forEach(x => x.classList.remove("sel"));
            b.classList.add("sel"); sel = { b, side, w: w2 }; sfx("select"); return;
          }
          const a = sel; sel = null;
          if (a.w === w2) {
            a.b.classList.remove("sel"); a.b.classList.add("done"); b.classList.add("done");
            playClass(a.b, "pop"); playClass(b, "pop");
            const res = sess.answer(w2, true, b, "adv", false, true);   // XP, men nivån ändras inte
            if (res) xpEarned += res.gained;
            if (++matched === ws.length) { result = true; setTimeout(() => doCheck(), 350); }
          } else {
            a.b.classList.remove("sel");
            a.b.classList.add("bad"); b.classList.add("bad");
            playClass(a.b, "shake"); playClass(b, "shake");
            sess.breakCombo(); sfx("nope");
            setTimeout(() => { a.b.classList.remove("bad"); b.classList.remove("bad"); }, 500);
          }
        };
        colEl.append(b);
      };
      let result = false;
      // Svenska till vänster, målspråket (eller förklaringen) till höger
      shuffle(ws).forEach((w2, i) => mk(w2, "sv", left, i));
      shuffle(ws).forEach((w2, i) => mk(w2, "es", right, i));
      ex = { evaluate: () => ({ ok: result, correct: "" }), el: grid, auto: true, match: true };
    }
    checkBtn.classList.toggle("hidden", !!ex.auto || (!!ex.mc && autoCheckOn()));
    playClass(body, "adv-slide");
  }
  function cantLink(text, key) {
    const b = el("button", "adv-cant", text);
    b.type = "button";
    b.onclick = () => { save(key, "off"); drawToggles(); toast("Avstängt – du kan sätta på det igen uppe till höger"); show(); };
    return b;
  }

  // Vad du svarade, oavsett typ av övning (val, skrivruta, ordbank eller mikrofon)
  function advGiven() {
    const sel = body.querySelector(".adv-opt.sel");
    if (sel) return sel.lastElementChild?.textContent || sel.textContent;
    const inp = body.querySelector("input[type=text], textarea");
    if (inp) return inp.value.trim();
    const line = body.querySelector(".adv-bank-line");
    if (line) return [...line.children].map(x => x.textContent.trim()).filter(Boolean).join(" ");
    const heard = body.querySelector(".adv-speak-status, .adv-mic-status");
    return heard ? heard.textContent.replace(/^Jag hörde\s*/, "").replace(/["”]/g, "") : "";
  }

  // ---------- Rätta ----------
  function doCheck(giveUp = false) {
    if (checked || !ex) return;
    checked = true; dk.hide();
    const given = giveUp ? null : advGiven();
    const r0 = giveUp ? { ...ex.evaluate(true), ok: false, almost: false } : ex.evaluate();
    // Ordbrickor i en annan ordning: AI:n avgör om det också är rätt (då väntar vi en kort stund)
    if (r0 && typeof r0.then === "function") {
      checkBtn.disabled = true; checkBtn.textContent = "KOLLAR…";
      const mine = ex;
      r0.then(r => { if (ex === mine) finishCheck(r, given, giveUp); }, () => { if (ex === mine) finishCheck({ ok: false }, given, giveUp); });
      return;
    }
    finishCheck(r0, given, giveUp);
  }
  function finishCheck(r, given, giveUp) {
    const w = cur.w;
    // Spara frågan i historiken, så att man kan svepa/bläddra tillbaka till den
    if (!ex.match) {
      const qText = body.querySelector(".adv-prompt-text")?.textContent || (w ? (lang ? w.es : w.sv) : "");
      const correct = r.correct || (w ? (lang ? `${w.es} = ${w.sv}` : `${w.sv}: ${w.es}`) : "");
      sess.log({ q: qText, label: body.querySelector(".adv-q-title")?.textContent || "Äventyr", given, correct, ok: r.ok });
    }
    let res = null;
    if (!ex.match) res = sess.answer(w, r.ok, ex.el, "adv", !!cur.retry);
    // Dagens repetition: ett ord man glömde men sen fick rätt på igen kommer tillbaka imorgon (som i Anki)
    if (node.type === "review" && cur.retry && r.ok && w?.key) { stats.due = stats.due || {}; stats.due[w.key] = srsEndOfDay() + 1; save(lsKey("stats"), stats); }
    if (res) { xpEarned += res.gained; coinsWon += res.coins || 0; }
    sheet.className = "adv-sheet show " + (r.ok ? "ok" : "bad");
    sheet.innerHTML = "";
    const head = el("div", "adv-sheet-head");
    head.append(el("span", "adv-sheet-icon", r.ok ? "✓" : "✗"), el("b", "", r.ok ? phrPick("praise") : (giveUp ? "Här är svaret" : "Inte riktigt")));
    if (typeof mascotMini === "function") head.append(mascotMini(r.ok ? (r.almost ? "happy" : mPick(["happy", "love", "celebrate"])) : mPick(["sad", "shock"])));
    sheet.append(head);
    if (r.ok && r.almost) sheet.append(el("div", "adv-sheet-text", almostText(r.correct)));
    if (r.ok && r.alt) sheet.append(el("div", "adv-sheet-text", `Också rätt! Vanligast är: ${r.correct}`));
    if (r.ok && r.note) sheet.append(el("div", "adv-sheet-sub", r.note));
    if (!r.ok && r.correct) {
      sheet.append(el("div", "adv-sheet-label", "Rätt svar:"), el("div", "adv-sheet-text", r.correct));
      if (r.sub) sheet.append(el("div", "adv-sheet-sub", r.sub));
      else if (w) sheet.append(el("div", "adv-sheet-sub", lang ? `${w.es} = ${w.sv}` : `${w.sv}: ${w.es}`));
    }
    if (w && w.sv && w.es) sheet.append(addCardButton(w));
    // Flerval: visa vilket svar som var rätt (och vilket du valde om det var fel)
    body.querySelectorAll(".adv-opt").forEach(b => {
      b.classList.add("done");
      if (b.dataset.ok) b.classList.add("right");
      else if (b.classList.contains("sel")) b.classList.add("wrong");
    });
    checkBtn.classList.remove("hidden");
    checkBtn.disabled = false;
    checkBtn.textContent = "FORTSÄTT";
    checkBtn.classList.toggle("bad", !r.ok);
    quietQ();
    if (r.ok) {
      completed++;
      burst(ex.el, ["✨", "⭐", "💫"], 8);
      if (w && lang && advAudioOn()) speak(r.say || w.es);
    } else {
      // Fel i en meningsövning: hör den rätta meningen
      if (r.say && lang && advAudioOn()) setTimeout(() => speak(r.say), 450);
      if (!cur.retry) firstWrong++;
      playClass(ex.el, "shake");
      // Kommer tillbaka i slutet – ett svårt ord (många fel) redan efter ett par övningar
      if (w && !ex.match && hardIs(hardKeyOf(w)) && queue.length > 2) queue.splice(2, 0, { ...cur, retry: true });
      else queue.push({ ...cur, retry: true });
      if (isJump) { hearts--; drawHearts(); playClass(hb, "shake"); setTimeout(() => sfx("heart"), 380); }
    }
    bar.style.width = Math.round(100 * completed / total) + "%";
    if (r.ok) playClass(bar.parentElement, "pop");
    answered++;
    persist();
    autoNext(checkBtn, { wrong: !r.ok, hold: sheet });   // ⏩ Gå vidare automatiskt
  }
  function next() {
    autoNextStop(); quietQ();
    sheet.className = "adv-sheet";
    checkBtn.textContent = "KONTROLLERA";
    checkBtn.classList.remove("bad");
    checked = false;
    if (isJump && hearts <= 0) return advFail(node);
    if (!queue.length) return advFinish();
    cur = queue.shift();
    if (cur.first === undefined) cur.first = true;
    show();
    // "Jag vet inte" finns inte på para-ihop-övningarna (där kan man inte gissa sig igenom)
    if (ex && !ex.match) dk.show(); else dk.hide();
  }
  checkBtn.onclick = () => { if (checked) next(); else doCheck(); };
  document.onkeydown = e => {
    if (e.target.closest("textarea, select")) return;
    if (e.key === "Enter" && !e.target.closest("input")) { e.preventDefault(); checkBtn.disabled || checkBtn.click(); }
    const n = Number(e.key);
    if (!checked && n >= 1 && n <= 4 && !e.target.closest("input")) body.querySelectorAll(".adv-opt")[n - 1]?.click();
  };
  bar.style.width = Math.round(100 * completed / total) + "%";
  if (isJump) drawHearts();
  next();   // starta första övningen

  function advFinish() {
    advRunPut(node.id, null);
    const secs = Math.round((Date.now() - t0) / 1000);
    const acc = Math.round(100 * (total - Math.min(firstWrong, total)) / total);
    let bonus = 0;
    const st = advState();
    if (node.type === "review") {
      bonus = 8 + (firstWrong === 0 ? 4 : 0);
      srsLogAdd((node.words || []).length);
    } else if (node.type === "jump") {
      // Godkänt test: allt i delarna innan blir klart
      for (const u of node.units.slice(0, node.unit.idx)) for (const n of u.nodes) {
        if (n.type === "lesson" || n.type === "check") st[n.id] = { done: true, ts: Date.now(), jumped: true };
      }
      bonus = 20;
    } else {
      const was = advDone(st, node);
      st[node.id] = { done: true, ts: Date.now(), acc: Math.max(acc, st[node.id]?.acc || 0) };
      bonus = node.type === "check" ? 30 : was ? 5 : 10;
      if (firstWrong === 0) bonus += 5;
      if (!was) announceAch(addTotal(node.type === "check" ? "advChecks" : "advLessons"));
    }
    advSave(st);
    if (node.type !== "jump") {   // räknas för dagens utmaningar
      const days = getDays(), dk = todayKey(); days[dk] = days[dk] || { n: 0, xp: 0 };
      days[dk].adv = (days[dk].adv || 0) + 1; save("app.days", days);
    }
    if (typeof earnCoins === "function") coinsWon += earnCoins(Math.ceil(bonus / 2));
    addBonusXP(bonus);
    if (typeof mReconcile === "function") coinsWon += mReconcile();
    xpEarned += bonus;

    render("tpl-adv-done", "adv-done");
    document.body.classList.add("adv-lesson", "adv-bg");
    goBack = node.back || (() => showAdventure()); reopen = goBack;
    sfx("complete", acc / 100);
    const big = $("#advDoneFig");
    big.textContent = node.type === "check" || node.type === "jump" ? "🏆" : node.type === "review" ? "🧠" : (unit?.mascot || "🦎");
    $("#advDoneTitle").textContent = node.type === "check" ? "Kontrollpunkt klar!" : node.type === "jump" ? "Du hoppade fram!" : node.type === "review" ? (firstWrong === 0 ? "Felfri repetition!" : "Repetition klar!") : firstWrong === 0 ? "Felfri lektion!" : "Lektion klar!";
    $("#advDoneSub").textContent = node.type === "jump" ? "Allt du hoppade över är nu markerat som klart."
      : node.type === "review" ? `${(node.words || []).length} kort repeterade · ${srsNextText()}` + (srsStreak() > 1 ? ` · 🔥 ${srsStreak()} dagar i rad` : "")
      : `${unit ? unit.title + " · " : ""}${node.title || ""}`;
    playClass(big, "bounce-in");
    setTimeout(() => burst(big, ["🎉", "⭐", "✨", "🎊", "💛"], 22), 250);
    const tiles = [["TOTAL XP", xpEarned, "⚡", "xp"], ["TRÄFFSÄKERHET", acc + " %", "🎯", "acc"], ["TID", `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`, "⏱", "time"]];
    if (coinsWon) tiles.push(["MYNT", coinsWon, "🪙", "coins"]);
    const box = $("#advDoneStats");
    tiles.forEach(([lab, val, icon, cls], i) => {
      const d = el("div", "adv-done-tile " + cls);
      d.style.setProperty("--i", i);
      const v = el("b", "", "");
      d.append(el("small", "", lab), el("span", "adv-done-icon", icon), v);
      box.append(d);
      if (typeof val === "number") countUp(v, val); else v.textContent = val;
    });
    if (node.type === "review") srsDoneNav(node.back);
    else advDoneNav(node.type === "jump" ? null : node.id, unit);
  }
}

// Efter en klarad nivå: gå direkt vidare till nästa nivå/plattform – eller tillbaka till stigen
function advNextNode(unit = null) {
  const units = advUnits(), node = advStatus(units);
  // På en plattform av svåra ord (egen stig) fortsätter man på den
  if (advOwnPath(unit)) {
    const u = units.find(x => x.key === unit.key), n = u?.nodes.find(x => x.ownCur);
    if (n) return { node: n, unit: u, units };
  }
  if (!node) return null;
  return { node, unit: units.find(u => u.nodes.includes(node)), units };
}
function advDoneNav(justDone, unit) {
  const btn = $("#advDoneBtn"), foot = btn.parentElement;
  const toPath = () => showAdventure({ justDone });
  const nx = advNextNode(unit);
  btn.textContent = "FORTSÄTT"; btn.onclick = toPath;
  if (nx) {
    const newUnit = !unit || nx.unit.key !== unit.key;
    btn.textContent = nx.node.type === "check" ? "TILL KONTROLLPUNKTEN ▶" : newUnit ? "NÄSTA PLATTFORM ▶" : "NÄSTA NIVÅ ▶";
    btn.title = `${nx.unit.title} · ${nodeLabel(nx.node)}`;
    btn.onclick = () => runAdvLesson(nx.node, nx.unit);
  } else if (aiEnabled()) {
    // Allt är klart: skapa en ny plattform och börja på den direkt
    btn.textContent = "✨ NY PLATTFORM ▶";
    btn.title = `AI skapar en ny plattform på ${advDefaultLevel()}`;
    btn.onclick = async () => {
      btn.disabled = true; btn.textContent = "SKAPAR…";
      try {
        const p = await advCreatePlatform();
        toast(`✨ Ny plattform: ${p.title}`);
        const n2 = advNextNode();
        if (n2) runAdvLesson(n2.node, n2.unit); else toPath();
      } catch (e) {
        toast("Kunde inte skapa plattformen: " + (e.message || e));
        btn.disabled = false; btn.textContent = "✨ NY PLATTFORM ▶";
      }
    };
  } else return;
  const back = el("button", "adv-btn ghost", "TILL STIGEN");
  back.type = "button"; back.onclick = toPath;
  foot.classList.add("two"); foot.append(back);
}

function advFail(node) {
  advRunPut(node.id, null);
  render("tpl-adv-done", "adv-done");
  document.body.classList.add("adv-lesson", "adv-bg");
  goBack = () => showAdventure(); reopen = goBack;
  $("#advDoneFig").textContent = "💔";
  sfx("fail");
  $("#advDoneTitle").textContent = "Slut på hjärtan";
  $("#advDoneSub").textContent = "Testet blev inte godkänt den här gången. Öva på delarna innan, eller försök igen.";
  playClass($("#advDoneFig"), "shake");
  $("#advDoneBtn").onclick = () => showAdventure();
}

// ---------- Spara ett ord från Äventyr som flashcard i Mina kort ----------
function addCardButton(w) {
  const b = el("button", "adv-add");
  b.type = "button";
  const draw = () => {
    const has = inMyCards(w.es);
    b.textContent = has ? "✓ Finns i Mina kort" : "＋ Lägg till i Mina kort";
    b.disabled = has;
  };
  draw();
  b.onclick = e => {
    e.stopPropagation();
    if (addToMyCards(w.sv, w.es)) {
      toast(`📒 "${w.es}" finns nu i Mina kort`);
      burst(b, ["📒", "✨"], 8);
      playClass(b, "pop");
    }
    draw();
  };
  return b;
}

// ---------- Repetera ett kapitel som flashcards ----------
// Alla begrepp i kapitlet, i flashcard-stil. Det du inte kan på första försöket
// läggs automatiskt till i Mina kort.
function runChapterReview(labelNode, unit) {
  const added = [];
  const make = () => ({
    id: "adv-review", name: `Repetera: ${labelNode.text}`, all: true, noRetry: true,   // varje kort visas bara en gång
    back: () => showAdventure(),
    restart: () => { added.length = 0; return make(); },
    doneNote: () => added.length
      ? `${added.length} ${added.length === 1 ? "ord" : "ord"} som du inte kunde lades till i Mina kort: ${added.join(", ")}.`
      : "Du kunde allt – inget behövde läggas till i Mina kort.",
    items: labelNode.words.map(w => ({
      ...w,
      record: (ok, opt) => {
        const res = w.record(ok, opt);
        if (!ok && addToMyCards(w.sv, w.es)) { added.push(w.es); toast(`📒 "${w.es}" lades till i Mina kort`); }
        return res;
      }
    }))
  });
  runCards(make());
  document.body.classList.add("adv-bg");
  titleEl.textContent = `🔁 ${labelNode.text}`;
}

// =====================================================================
//  🧠 Dagens repetition (finns bara i Äventyret): orden du har lärt dig kommer tillbaka precis innan du
//  glömmer dem – som i Anki. Varje kort har en nivå (box 0–5) och ett datum då det ska repeteras igen
//  (stats.due, SR_DAYS i app.js: rätt → 1, 3, 7, 14, 30 dagar; fel → börjar om).
//  Nivåerna som visas: Ny = aldrig övat · Lär mig = box 0–1 · Kan = box 2–4 · Mästrat = box 5.
//  En repetition är högst SRS_MAX kort. Dagar med repetition sparas i lsKey("srsLog") för streaken.
// =====================================================================
const SRS_MAX = 20, SRS_SEC = 12, SRS_LEVELS = ["Ny", "Lär mig", "Kan", "Mästrat"];
function srsEndOfDay(off = 0) { const d = new Date(); d.setHours(23, 59, 59, 999); d.setDate(d.getDate() + off); return d.getTime(); }
// Alla ord i äventyret (samma kort på flera plattformar räknas en gång)
function srsWords(units = advUnits()) {
  const seen = new Set(), out = [];
  for (const u of units) for (const w of u.words) {
    if (!w || !w.sv || !w.es) continue;
    const k = w.key || "w:" + w.es;
    if (seen.has(k)) continue;
    seen.add(k); out.push(w);
  }
  return out;
}
function srsStudied(w) { return !!(stats.studied?.[w.key] || (w.box && w.box() > 0)); }
function srsLevel(w) {
  if (!srsStudied(w)) return 0;
  const b = w.box ? w.box() : 0;
  return b >= MAX_BOX || stats.mastered?.[w.key] ? 3 : b >= 2 ? 2 : 1;
}
function srsDue(w) { return w.due ? w.due() || 0 : 0; }
// Läget just nu: nivåer, vilka som ska repeteras idag och prognosen för veckan
function srsInfo(units) {
  const words = srsWords(units), end = srsEndOfDay();
  const lv = [0, 0, 0, 0], fore = new Array(7).fill(0), due = [], soon = [];
  let later = 0;
  for (const w of words) {
    const l = srsLevel(w); lv[l]++;
    if (!l) continue;
    const d = srsDue(w);
    if (d <= end) { due.push(w); fore[0]++; continue; }
    const day = Math.floor((d - end) / 864e5) + 1;   // 1 = imorgon
    if (day < 7) { fore[day]++; soon.push(w); } else later++;
  }
  // Det som har väntat längst först, och bland dem de svagaste
  const byDue = (a, b) => srsDue(a) - srsDue(b) || (a.box?.() || 0) - (b.box?.() || 0);
  due.sort(byDue); soon.sort(byDue);
  return { words, lv, fore, later, due, soon };
}
function srsLog() { const l = load(lsKey("srsLog"), {}); return l && typeof l === "object" && !Array.isArray(l) ? l : {}; }
function srsLogAdd(n) {
  const l = srsLog(), k = todayKey();
  l[k] = (l[k] || 0) + n;
  const keep = Object.keys(l).sort().slice(-90);
  save(lsKey("srsLog"), Object.fromEntries(keep.map(x => [x, l[x]])));
}
function srsStreak() {
  const l = srsLog(), d = new Date();
  if (!l[todayKey(d)]) d.setDate(d.getDate() - 1);
  let n = 0;
  while (l[todayKey(d)]) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
function srsMins(n) { return Math.max(1, Math.round(n * SRS_SEC / 60)); }
function srsDayName(i) {
  if (i === 0) return "Idag";
  if (i === 1) return "Imorn";
  const d = new Date(); d.setDate(d.getDate() + i);
  return ["Sön", "Mån", "Tis", "Ons", "Tor", "Fre", "Lör"][d.getDay()];
}
// Ikonen: tre kort i en hög med en pil runt (repetition)
const SRS_ICON = `<svg viewBox="0 0 48 48" aria-hidden="true"><g class="srs-ic-cards"><rect class="c3" x="13" y="9" width="22" height="29" rx="4"/><rect class="c2" x="11" y="11" width="22" height="29" rx="4"/><rect class="c1" x="9" y="13" width="22" height="29" rx="4"/><path class="ln" d="M14 22h12M14 27h9M14 32h11"/></g><path class="srs-ic-arrow" d="M35 19a12 12 0 0 1 3 13.5" /><path class="srs-ic-head" d="M40.5 30.2l-2.2 3.4-3.4-2.3"/></svg>`;

// Panelen: hur många kort, nivåerna, veckans prognos och starta
function srsOpen(back = null) {
  document.querySelector(".srs-bg")?.remove();
  const info = srsInfo(), n = info.due.length, learned = info.lv[1] + info.lv[2] + info.lv[3];
  const bg = el("div", "srs-bg"), sh = el("div", "srs-sheet");
  sh.setAttribute("role", "dialog"); sh.setAttribute("aria-modal", "true"); sh.setAttribute("aria-label", "Dagens repetition");
  const x = el("button", "srs-x", "✕"); x.type = "button"; x.setAttribute("aria-label", "Stäng");
  const hero = el("div", "srs-hero"), art = el("div", "srs-art"), ht = el("div", "srs-hero-tx");
  art.innerHTML = SRS_ICON;
  const big = el("b", "srs-big", "0");
  ht.append(el("small", "", "DAGENS REPETITION"), big,
    el("span", "", n ? `kort att repetera · ca ${srsMins(Math.min(n, SRS_MAX))} min${n > SRS_MAX ? ` (${SRS_MAX} åt gången)` : ""}` : learned ? "kort kvar idag – allt är repeterat! 🎉" : "Klara en nivå på stigen först"));
  hero.append(art, ht);
  // Nivåerna som en färgad stapel
  const lvBox = el("div", "srs-levels"), bar = el("div", "srs-lvbar"), leg = el("div", "srs-legend");
  const total = Math.max(1, info.words.length);
  info.lv.forEach((c, i) => {
    const seg = el("i", "l" + i); seg.style.setProperty("--w", (100 * c / total) + "%"); seg.style.setProperty("--i", i);
    bar.append(seg);
    const it = el("span", "l" + i); it.append(el("i", ""), el("b", "", String(c)), document.createTextNode(" " + SRS_LEVELS[i]));
    leg.append(it);
  });
  lvBox.append(el("div", "srs-h", "Dina ord"), bar, leg);
  // Prognos: hur många kort som kommer tillbaka varje dag den här veckan
  const fBox = el("div", "srs-fore"), cols = el("div", "srs-bars");
  const mx = Math.max(1, ...info.fore);
  info.fore.forEach((c, i) => {
    const col = el("div", "srs-col" + (i === 0 ? " today" : "") + (c ? "" : " zero"));
    const bi = el("i", ""); bi.style.setProperty("--h", Math.max(c ? 8 : 3, 100 * c / mx) + "%"); bi.style.setProperty("--i", i);
    col.append(el("b", "", c ? String(c) : "–"), el("span", "srs-colbar", ""), el("small", "", srsDayName(i)));
    col.querySelector(".srs-colbar").append(bi);
    cols.append(col);
  });
  const fh = el("div", "srs-h");
  fh.append(document.createTextNode("Kommande 7 dagar"), el("span", "", info.later ? `+ ${info.later} senare` : ""));
  fBox.append(fh, cols);
  sh.append(el("i", "srs-grab"), x, hero, lvBox, fBox);
  const streak = srsStreak();
  if (streak) sh.append(el("div", "srs-streak", `🔥 ${streak} ${streak === 1 ? "dag" : "dagar"} i rad med repetition`));
  // Starta
  const go = el("button", "adv-btn big srs-go");
  go.type = "button";
  const ahead = !n && info.soon.length;
  const saved = advRunGet(ahead ? "srs:ahead:" + todayKey() : "srs:" + todayKey());
  go.textContent = n ? (saved ? "FORTSÄTT ▶" : "STARTA ▶") : ahead ? `REPETERA I FÖRVÄG (${Math.min(10, info.soon.length)}) ▶` : "STÄNG";
  go.onclick = () => {
    close();
    if (n) srsStart(info.due, false, back);
    else if (ahead) srsStart(info.soon.slice(0, 10), true, back);
  };
  sh.append(go, el("p", "srs-how", "Rätt svar → kortet kommer tillbaka om 1, 3, 7, 14 och sen 30 dagar. Fel → det börjar om och kommer snart igen."));
  bg.append(sh);
  document.body.append(bg);
  const close = () => { bg.classList.remove("show"); document.removeEventListener("keydown", key); setTimeout(() => bg.remove(), 260); };
  const key = e => { if (e.key === "Escape") close(); };
  document.addEventListener("keydown", key);
  x.onclick = close;
  bg.onclick = e => { if (e.target === bg) close(); };
  requestAnimationFrame(() => { bg.classList.add("show"); countUp(big, n); });
  sfx("tap");
  go.focus({ preventScroll: true });
}
function srsStart(list, ahead = false, back = null) {
  const words = list.slice(0, SRS_MAX);
  if (!words.length) { toast("Inget att repetera just nu"); return; }
  runAdvLesson({ type: "review", id: (ahead ? "srs:ahead:" : "srs:") + todayKey(), words, title: ahead ? "Repetition i förväg" : "Dagens repetition", ahead, back }, null);
  if (currentView === "adv-lesson") titleEl.textContent = "🧠 Dagens repetition";
}
// Efter en repetition: fler kort om det finns, annars tillbaka till stigen
function srsDoneNav(backFn = null) {
  const btn = $("#advDoneBtn"), foot = btn.parentElement, info = srsInfo(), home = backFn || (() => showAdventure());
  if (info.due.length) {
    btn.textContent = `FLER KORT (${info.due.length}) ▶`;
    btn.onclick = () => srsStart(info.due, false, backFn);
    const back = el("button", "adv-btn ghost", "KLAR");
    back.type = "button"; back.onclick = home;
    foot.classList.add("two"); foot.append(back);
  } else {
    btn.textContent = "KLAR";
    btn.onclick = home;
  }
}
// Knappen i Öva-menyn (först i listan): hur många kort som ska repeteras idag
if (typeof MODES !== "undefined") MODES.unshift({
  id: "srs", icon: "🧠", name: "Dagens repetition", noDeck: true,
  get desc() {
    try {
      const i = srsInfo(), n = i.due.length;
      return n ? `${n} ${n === 1 ? "kort" : "kort"} att repetera idag · ca ${srsMins(Math.min(n, SRS_MAX))} min` : i.lv[1] + i.lv[2] + i.lv[3] ? "Allt är repeterat idag ✓" : "Orden du lär dig kommer tillbaka precis innan du glömmer dem";
    } catch { return "Orden du lär dig kommer tillbaka precis innan du glömmer dem"; }
  },
  run: sub => srsOpen(sub.back)
});
function srsNextText() {
  const info = srsInfo();
  if (info.due.length) return `${info.due.length} kort kvar idag`;
  const i = info.fore.findIndex((c, j) => j > 0 && c > 0);
  if (i > 0) return `Nästa repetition: ${srsDayName(i).toLowerCase()} (${info.fore[i]} kort)`;
  return info.later ? `Nästa repetition om mer än en vecka` : "Allt är repeterat!";
}

// ---------- 📘 Regeln för ett grammatikkapitel ----------
// Visas före första lektionen i kapitlet (onGo = starta lektionen) och när man trycker på "📘 Regeln".
function advRuleShow(n, onGo = null) {
  document.querySelectorAll(".adv-rule-bg").forEach(x => x.remove());
  const bg = el("div", "cdlg-bg adv-rule-bg"), box = el("div", "cdlg adv-rule");
  box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true");
  box.append(el("div", "adv-rule-ic", "📘"), el("h3", "", n.title || n.text || "Regeln"));
  box.append(el("p", "adv-rule-tx", n.rule));
  if (Array.isArray(n.table) && n.table.length) {
    const t = el("div", "adv-rule-tbl");
    n.table.forEach((r, i) => {
      const row = el("div", "adv-rule-row"); row.style.setProperty("--i", i);
      const a = el("span", "", r[0] || ""), b = el("b", "", r[1] || "");
      b.onclick = () => { if (typeof speak === "function") speak(r[1], .8); };
      row.append(a, b); t.append(row);
    });
    box.append(t);
  }
  const row = el("div", "cdlg-row");
  const close = () => { bg.classList.remove("show"); document.removeEventListener("keydown", key); setTimeout(() => bg.remove(), 200); };
  const key = e => { if (e.key === "Escape") close(); };
  document.addEventListener("keydown", key);
  if (onGo) {
    const later = el("button", "btn secondary", "Inte nu"); later.onclick = close;
    const go = el("button", "btn good", "Jag fattar – kör!"); go.onclick = () => { close(); onGo(); };
    row.append(later, go);
  } else {
    const ok = el("button", "btn good", "Stäng"); ok.onclick = close; row.append(ok);
  }
  box.append(row);
  bg.append(box); document.body.append(bg);
  bg.onclick = e => { if (e.target === bg) close(); };
  requestAnimationFrame(() => bg.classList.add("show"));
  sfx("popup");
}
