"use strict";

// =====================================================================
//  Grundläggande lagring
// =====================================================================
const MAX_BOX = 5;       // 0 = nytt/svårt … 5 = sitter riktigt bra
const KNOWN_BOX = 3;     // från den här nivån sitter ordet så bra att planen inte behöver mer av det
const KNOW_BOX = 1;      // "kan" = du svarade rätt senast (ett fel svar sätter nivån till 0). Samma siffra överallt i appen: knowsBox()
const SESSION_SIZE = 10;
const LS_AI = "spanska.ai";   // AI-inställningarna gäller alla konfigar

function load(key, fallback) {
  try { const v = localStorage.getItem(key); return v === null ? fallback : JSON.parse(v); }
  catch { return fallback; }
}
function save(key, value) {
  if (typeof ktOtherOwner === "function" && ktOtherOwner()) return;   // en annan flik har bytt konto: spara inget här (konto.js)
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* full eller blockerad */ }
  if (typeof onLocalSave === "function") onLocalSave(key);   // synk med kontot (sync.js)
}

// =====================================================================
//  Konfigar (språk och ämnen)
// =====================================================================
// En konfig: { id, name, icon, type: "language" | "subject" | "math", lang?, front?, back?, course? }
// Fälten i korten heter sv (svenska sidan / begreppet) och es (målspråket / förklaringen).
const LANGS = {
  es: { name: "Spanska", native: "Español", tts: "es-ES", accents: "á é í ó ú ñ ü ¿ ¡",
        article: /^(el|la|los|las|un|una|unos|unas)\s+/i, verb: /(ar|er|ir)(se)?$/ },
  en: { name: "Engelska", native: "English", tts: "en-GB", accents: "",
        article: /^(the|a|an)\s+/i, verb: null },
  de: { name: "Tyska", native: "Deutsch", tts: "de-DE", accents: "ä ö ü ß",
        article: /^(der|die|das|den|dem|ein|eine|einen)\s+/i, verb: /(en|ern|eln)$/ },
  fr: { name: "Franska", native: "Français", tts: "fr-FR", accents: "é è ê à â ç ô û ù ë ï œ",
        article: /^(le|la|les|l'|un|une|des)\s*/i, verb: /(er|ir|re)$/ },
  it: { name: "Italienska", native: "Italiano", tts: "it-IT", accents: "à è é ì ò ù",
        article: /^(il|lo|la|i|gli|le|l'|un|uno|una)\s*/i, verb: /(are|ere|ire)$/ },
  pt: { name: "Portugisiska", native: "Português", tts: "pt-PT", accents: "á â ã à é ê í ó ô õ ú ç",
        article: /^(o|a|os|as|um|uma)\s+/i, verb: /(ar|er|ir)$/ }
};
const DEFAULT_CONFIG = { id: "spanska", name: "Spanska", icon: "🇪🇸", type: "language", lang: "es" };

let configs = load("app.configs", null);
if (!Array.isArray(configs) || !configs.length) { configs = [DEFAULT_CONFIG]; save("app.configs", configs); }
let activeId = load("app.active", configs[0].id);
if (!configs.some(c => c.id === activeId)) activeId = configs[0].id;

function cfg() { return configs.find(c => c.id === activeId) || configs[0]; }
function isLanguage(c = cfg()) { return c.type !== "subject"; }

// ---------- Kommentarer på rätt språk ----------
// Språk-konfiger får kommentarer på sitt eget språk (blandat med svenska). Ämnen får bara svenska.
const PHRASES = {
  sv: { praise: ["Snyggt!", "Utmärkt!", "Perfekt!", "Grymt!", "Helt rätt!", "Bra jobbat!"], cheer: ["Kör hårt!", "Du klarar det!", "Heja!", "Nu kör vi!"],
        hi: "Hej!", morning: "God morgon!", night: "God kväll!", wow: "Otroligt!", good: "Bra jobbat!", keep: "Fortsätt så!", nice: "Vad bra!", go: "Nu kör vi!" },
  es: { praise: ["¡Muy bien!", "¡Excelente!", "¡Genial!", "¡Perfecto!"], cheer: ["¡Vamos!", "¡Ánimo!", "¡Olé!"],
        hi: "¡Hola!", morning: "¡Buenos días!", night: "¡Buenas noches!", wow: "¡Increíble!", good: "¡Bien hecho!", keep: "¡Sigue así!", nice: "¡Qué bien!", go: "¡Vamos!" },
  en: { praise: ["Well done!", "Excellent!", "Great!", "Perfect!"], cheer: ["Let's go!", "Keep it up!", "You got this!"],
        hi: "Hello!", morning: "Good morning!", night: "Good evening!", wow: "Amazing!", good: "Well done!", keep: "Keep going!", nice: "Nice!", go: "Let's go!" },
  de: { praise: ["Sehr gut!", "Ausgezeichnet!", "Super!", "Perfekt!"], cheer: ["Los geht's!", "Weiter so!", "Du schaffst das!"],
        hi: "Hallo!", morning: "Guten Morgen!", night: "Guten Abend!", wow: "Unglaublich!", good: "Gut gemacht!", keep: "Weiter so!", nice: "Toll!", go: "Los geht's!" },
  fr: { praise: ["Très bien !", "Excellent !", "Génial !", "Parfait !"], cheer: ["Allez !", "Courage !", "Tu peux le faire !"],
        hi: "Salut !", morning: "Bonjour !", night: "Bonsoir !", wow: "Incroyable !", good: "Bien joué !", keep: "Continue comme ça !", nice: "Super !", go: "Allez !" },
  it: { praise: ["Molto bene!", "Eccellente!", "Fantastico!", "Perfetto!"], cheer: ["Andiamo!", "Forza!", "Coraggio!"],
        hi: "Ciao!", morning: "Buongiorno!", night: "Buonasera!", wow: "Incredibile!", good: "Ben fatto!", keep: "Continua così!", nice: "Che bello!", go: "Andiamo!" },
  pt: { praise: ["Muito bem!", "Excelente!", "Ótimo!", "Perfeito!"], cheer: ["Vamos!", "Força!", "Você consegue!"],
        hi: "Olá!", morning: "Bom dia!", night: "Boa noite!", wow: "Incrível!", good: "Bem feito!", keep: "Continue assim!", nice: "Que bom!", go: "Vamos!" }
};
function phraseLang(c = cfg()) { return isLanguage(c) && PHRASES[c.lang] ? c.lang : "sv"; }
// En lista (praise, cheer) eller en fras (hi, good …) för den aktiva konfigen
function phr(key) {
  const p = PHRASES[phraseLang()], sv = PHRASES.sv;
  return Array.isArray(p[key]) ? (p === sv ? sv[key] : [...p[key], ...sv[key]]) : (p[key] || sv[key]);
}
function phrPick(key) { const a = phr(key); return Array.isArray(a) ? a[Math.floor(Math.random() * a.length)] : a; }
function langInfo(c = cfg()) { return LANGS[c.lang] || LANGS.es; }
function sideLabels(c = cfg()) {
  return isLanguage(c) ? { sv: "Svenska", es: langInfo(c).native } : { sv: c.front || "Begrepp", es: c.back || "Förklaring" };
}
function hasBuiltinDecks() { return activeId === "spanska" && typeof BUILTIN_DECKS !== "undefined"; }
// Spanska-konfigen behåller sina gamla nycklar så att ingen data försvinner
function keyFor(id, base) { return id === "spanska" ? "spanska." + base : "cfg." + id + "." + base; }
function lsKey(base) { return keyFor(activeId, base); }
function saveConfigs() { save("app.configs", configs); }

// =====================================================================
//  Data för aktiv konfig
// =====================================================================
// Vilken sorts material du övar på just nu (sätts av kortlekar): "mixed", "grammar", "terms" eller "questions"
let practiceKind = "mixed";
const KIND_KEEP_VIEWS = new Set(["practice", "cards", "mc", "write", "sentence", "listen", "speak", "memory", "hard", "done", "settings"]);
let progress = {}, hidden = {}, cards = [], listFilter = "all", listSort = "new", listSearch = "";
let cats = [], listCat = "all";   // kategorier i Mina kort och vald kategori ("all", "none" eller id)

function getBox(deckId, es) { return (progress[deckId] && progress[deckId][es]) || 0; }
function setBox(deckId, es, box) {
  progress[deckId] = progress[deckId] || {};
  progress[deckId][es] = clampBox(box);
  save(lsKey("progress"), progress);
}
function clampBox(b) { return Math.max(0, Math.min(MAX_BOX, b)); }

// Ord du tagit bort ur de färdiga lekarna (döljs, kan visas igen)
function isHidden(deckId, es) { return (hidden[deckId] || []).includes(es); }
function hideWord(deckId, es) { hidden[deckId] = [...new Set([...(hidden[deckId] || []), es])]; save(lsKey("hidden"), hidden); }
function visibleWords(deck) { return deck.words.filter(([es]) => !isHidden(deck.id, es)); }

// =====================================================================
//  Mina kort
// =====================================================================
// Ett kort: { id, sv, es, created, box, seen, right, wrong, lastSeen,
//             filled: "sv"|"es"|null  (vilken sida som fylldes i automatiskt),
//             check: { status, svFix, esFix, note } }
// status: "pending" (väntar på kontroll), "ok", "warn" (gul – något att rätta),
//         "unchecked" (ingen AI tillgänglig)
function newCard(sv, es) {
  return {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
    sv: sv || "", es: es || "", created: Date.now(),
    box: 0, seen: 0, right: 0, wrong: 0, lastSeen: 0, filled: null,
    check: { status: "pending" }
  };
}
function loadCards() {
  let list = load(lsKey("cards"), null);
  if (Array.isArray(list)) return list;
  list = [];
  // Första gången i Spanska: flytta över "Mina glosor" från den allra första versionen
  const old = activeId === "spanska" ? load("spanska.mywords", "") : "";
  if (typeof old === "string") {
    for (const line of old.split(/\r?\n/)) {
      const i = line.indexOf("=");
      if (i < 1) continue;
      const es = line.slice(0, i).trim(), sv = line.slice(i + 1).trim();
      if (!es || !sv) continue;
      const c = newCard(sv, es);
      c.box = getBox("mina", es);
      list.push(c);
    }
  }
  save(lsKey("cards"), list);
  return list;
}
function loadConfigData() {
  progress = load(lsKey("progress"), {});
  hidden = load(lsKey("hidden"), {});
  cards = loadCards();
  listFilter = load(lsKey("filter"), "all");
  listSort = load(lsKey("sort"), "new");
  cats = load(lsKey("cats"), null);
  if (!Array.isArray(cats)) { cats = []; save(lsKey("cats"), cats); }
  // Den förifyllda läroboks-kategorin som äldre versioner skapade tas bort – men bara om inga kort ligger i den
  if (activeId === "spanska" && !load("app.noBookCat", 0)) {
    const old = new Set(["caminando3", "caminando3-k1"]);
    if (cats.some(c => old.has(c.id)) && !cards.some(c => old.has(c.cat))) { cats = cats.filter(c => !old.has(c.id)); save(lsKey("cats"), cats); }
    save("app.noBookCat", 1);
  }
  listCat = load(lsKey("listCat"), "all");
  if (listCat !== "all" && listCat !== "none" && !cats.some(c => c.id === listCat)) listCat = "all";
}

// ---------- Kategorier ----------
function saveCats() { save(lsKey("cats"), cats); }
function catById(id) { return cats.find(c => c.id === id); }
function catLabel(id) {
  const c = catById(id); if (!c) return "";
  const p = c.parent ? catById(c.parent) : null;
  return p ? `${p.name} › ${c.name}` : c.name;
}
function mainCats() { return cats.filter(c => !c.parent); }
function subCats(id) { return cats.filter(c => c.parent === id); }
// Kategorin som nya kort hamnar i (den som är vald i Mina kort)
function catForNew() { return catById(listCat) ? listCat : null; }
function inCat(card, id) {
  if (id === "all") return true;
  if (id === "none") return !card.cat || !catById(card.cat);
  return card.cat === id || catById(card.cat)?.parent === id;
}
function newCatId(name) {
  return name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "").slice(0, 20) + "-" + Math.random().toString(36).slice(2, 6);
}
function fillCatSelect(sel, { withAll = false, value = null } = {}) {
  sel.innerHTML = "";
  const add = (v, text) => { const o = el("option", "", text); o.value = v; sel.append(o); };
  if (withAll) add("all", "Alla kort");
  add("none", withAll ? "Utan kategori" : "— Ingen kategori —");
  for (const m of mainCats()) {
    add(m.id, m.name);
    for (const sc of subCats(m.id)) add(sc.id, "   › " + sc.name);
  }
  sel.value = value ?? (withAll ? "all" : "none");
}
loadConfigData();

// =====================================================================
//  XP, nivåer och räknare
// =====================================================================
// XP är gemensamt för alla konfigar. Räknarna (övade / fullt inlärda) gäller aktiv konfig.
const XP_RIGHT = 3;     // rätt svar
const XP_WRONG = 1;     // du övade, även om det blev fel
const XP_MASTER = 50;   // första gången ett kort blir fullt inlärt (högsta nivån)
let stats = { studied: {}, mastered: {} };

function getXP() { return Number(load("app.xp", 0)) || 0; }
// Total XP som behövs för att nå en nivå: 2 → 100, 3 → 300, 4 → 600, 5 → 1000 …
function xpForLevel(n) { return 50 * (n - 1) * n; }
function levelFromXP(xp) { let n = 1; while (xp >= xpForLevel(n + 1)) n++; return n; }
function addXP(amount) {
  const before = getXP(), after = before + amount;
  save("app.xp", after);
  return levelFromXP(after) > levelFromXP(before) ? levelFromXP(after) : 0;   // ny nivå, eller 0
}

// Första gången i en konfig: räkna fram räknare och XP från det du redan har övat
function backfillStats() {
  const st = { studied: {}, mastered: {} };
  let xp = 0;
  for (const c of cards) {
    const k = "c:" + c.id;
    if (c.seen > 0) st.studied[k] = 1;
    if (c.box >= MAX_BOX) st.mastered[k] = 1;
    xp += (c.right || 0) * XP_RIGHT + (c.wrong || 0) * XP_WRONG;
  }
  for (const [deckId, words] of Object.entries(progress)) {
    if (deckId === "mina") continue;
    for (const [es, box] of Object.entries(words || {})) {
      const k = `d:${deckId}:${es}`;
      if (box > 0) { st.studied[k] = 1; xp += box * XP_RIGHT; }
      if (box >= MAX_BOX) st.mastered[k] = 1;
    }
  }
  xp += Object.keys(st.mastered).length * XP_MASTER;
  if (xp) addXP(xp);
  // Märkenas totaler får också det du redan gjort
  const t = getTotals();
  t.answers += cards.reduce((n, c) => n + (c.seen || 0), 0);
  t.correct += cards.reduce((n, c) => n + (c.right || 0), 0);
  t.mastered += Object.keys(st.mastered).length;
  if (t.answers) t.configs = { ...t.configs, [activeId]: 1 };
  saveTotals(t);
  return st;
}
function loadStats() {
  stats = load(lsKey("stats"), null);
  if (!stats || typeof stats !== "object") { stats = backfillStats(); save(lsKey("stats"), stats); }
  stats.studied = stats.studied || {}; stats.mastered = stats.mastered || {};
}
function studiedCount() { return Object.keys(stats.studied).length; }
function masteredCount() { return Object.keys(stats.mastered).length; }

// Anropas varje gång ett kort besvaras i en övning. Returnerar vad som hände.
// ---------- Dagar, streak, dagsmål och totaler (gäller alla konfigar) ----------
function todayKey(d = new Date()) {
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}
function getDays() { return load("app.days", {}) || {}; }
// Dagens siffror per konfig (för XP-diagrammet): d.c = { <konfig-id>: { xp, n, ms } }
function addDayCfg(d, { xp = 0, n = 0, ms = 0 }) {
  d.c = d.c || {};
  const c = d.c[activeId] = d.c[activeId] || { xp: 0, n: 0, ms: 0 };
  c.xp += xp; c.n += n; c.ms += ms;
}
// Färgen för en konfig i diagrammet
const CFG_COLORS = ["#e03131", "#1c7ed6", "#2f9e44", "#f08c00", "#9c36b5", "#0c8599", "#e64980", "#5c940d"];
function cfgColor(c) {
  if (c?.color) return c.color;
  const i = Math.max(0, configs.findIndex(x => x.id === c?.id));
  return CFG_COLORS[i % CFG_COLORS.length];
}
// Egen fråga-ruta (i stället för webbläsarens confirm). Returnerar ett Promise<boolean>.
function confirmDialog({ title, text, ok = "Ja", cancel = "Avbryt", danger = false, icon = "⚠️", extra = null }) {
  return new Promise(resolve => {
    const bg = el("div", "cdlg-bg"), box = el("div", "cdlg" + (danger ? " danger" : ""));
    box.setAttribute("role", "alertdialog"); box.setAttribute("aria-modal", "true");
    box.append(el("div", "cdlg-icon", icon), el("h3", "", title));
    if (text) box.append(el("p", "", text));
    if (extra) box.append(extra);
    const row = el("div", "cdlg-row");
    const no = el("button", "btn secondary", cancel), yes = el("button", "btn " + (danger ? "bad" : "good"), ok);
    row.append(no, yes); box.append(row); bg.append(box); document.body.append(bg);
    requestAnimationFrame(() => bg.classList.add("show"));
    const done = v => { bg.classList.remove("show"); document.removeEventListener("keydown", key); setTimeout(() => bg.remove(), 200); resolve(v); };
    const key = e => { if (e.key === "Escape") done(false); };
    document.addEventListener("keydown", key);
    no.onclick = () => done(false); yes.onclick = () => done(true);
    bg.onclick = e => { if (e.target === bg) done(false); };
    no.focus();
  });
}
function getGoal() { return Math.max(1, Math.min(500, Number(load("app.goal", 20)) || 20)); }
// Dagsmålet är antingen kort ELLER minuter ("app.goalUnit"), aldrig båda
function goalUnit() { return load("app.goalUnit", "kort") === "min" ? "min" : "kort"; }
function getGoalMin() { return Math.max(1, Math.min(600, Number(load("app.goalMin", 15)) || 15)); }
function goalInfo() {
  if (goalUnit() !== "min") { const goal = getGoal(), n = todayCount(); return { unit: "kort", word: "kort", goal, n, done: n >= goal, left: Math.max(0, goal - n), frac: Math.min(1, n / goal), text: `${Math.min(n, goal)}/${goal}` }; }
  const goal = getGoalMin(), sec = typeof studySecToday === "function" ? studySecToday() : (getDays()[todayKey()]?.t || 0), done = sec >= goal * 60;
  const n = done ? Math.max(goal, Math.round(sec / 60)) : Math.min(goal - 1, Math.round(sec / 60));
  return { unit: "min", word: "min", goal, n, done, left: Math.max(0, goal - n), frac: Math.min(1, sec / (goal * 60)), text: `${Math.min(n, goal)}/${goal} min` };
}
function goalLabel() { return goalUnit() === "min" ? `${getGoalMin()} min plugg` : `${getGoal()} kort`; }
function todayCount() { return getDays()[todayKey()]?.n || 0; }
function currentStreak() {
  const days = getDays(), d = new Date();
  if (!days[todayKey(d)]?.n) d.setDate(d.getDate() - 1);     // idag räknas när du har övat
  let n = 0;
  while (days[todayKey(d)]?.n) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
const TOTALS_DEFAULT = { answers: 0, correct: 0, mastered: 0, perfect: 0, maxCombo: 0, bestStreak: 0, goalDays: 0,
  night: 0, early: 0, memoryWins: 0, listen: 0, speak: 0, verbs: 0, mc: 0, configs: {} };
function getTotals() { return { ...TOTALS_DEFAULT, ...(load("app.totals", {}) || {}) }; }
function saveTotals(t) { save("app.totals", t); }

// Smart repetition: hur länge ett kort vilar innan det ska repeteras, per nivå (box)
const SR_DAYS = [0, 1, 3, 7, 14, 30];
function srOn() { return load("app.sr", "on") !== "off"; }

// Anropas varje gång ett kort besvaras i en övning. Returnerar vad som hände.
// opt: { mult (combo-multiplikator), mode (övningssätt), combo, isCard (räknas som kort), noBox (bara XP) }
// XP för ett rätt svar efter hur mycket jobb frågan är (xq = { kind: "mc"|"write", q, a, opts, pct, ms }).
//  Flerval: 3 XP, 4 om frågan/alternativen är längre, 5 om de är mycket långa.
//  Skriv: max = 4 + 1 per ~5 ord i facit (högst 15). AI-rättat: du får så stor del av max som du hade rätt (60 % → 60 %).
//  Över 85 % rätt och svar inom 1,5 s per ord i facit: +2 XP (snabbt svar). Fel ger alltid 1 XP.
function xpRightFor(xq) {
  if (!xq) return { base: XP_RIGHT, bonus: 0 };
  if (xq.kind === "mc") {
    const qw = wordCount(String(xq.q || "")), os = (xq.opts || []).map(o => wordCount(String(o || "")));
    const ow = os.length ? os.reduce((a, b) => a + b, 0) / os.length : 1;
    return { base: qw > 20 || ow > 8 ? 5 : qw > 8 || ow > 3 ? 4 : 3, bonus: 0 };
  }
  const aw = Math.max(1, wordCount(String(xq.a || ""))), max = Math.min(15, 4 + Math.round(aw / 5));
  const pct = xq.pct == null || isNaN(xq.pct) ? 1 : Math.max(0, Math.min(1, xq.pct));
  const fast = pct > .85 && xq.ms > 0 && xq.ms <= 1500 * aw ? 2 : 0;
  return { base: Math.max(1, Math.round(max * pct)), bonus: fast, max };
}
// AI:ns rättning: 50 % eller mer räknas som rätt
function aiOk(g) { return typeof g?.score === "number" && !isNaN(g.score) ? g.score >= 50 : !!g?.ok; }
function awardPractice(key, ok, box, opt = {}) {
  const { mult = 1, mode = "cards", combo = 0, isCard = true, noBox = false, xq = null } = opt;
  const xr = ok ? xpRightFor(xq) : null;
  let gained = ok ? xr.base * mult + xr.bonus : XP_WRONG, mastered = false;
  if (xr?.bonus && typeof perkPop === "function") setTimeout(() => perkPop(`SNABBT SVAR! +${xr.bonus} XP`, "xp2"), 350);
  if (isCard) {
    stats.studied[key] = 1;
    if (!noBox && ok && box >= MAX_BOX && !stats.mastered[key]) {
      stats.mastered[key] = 1; gained += XP_MASTER; mastered = true;
    }
  }
  // XP-boost för dagen (mycket plugg idag ger mer XP, se timer.js)
  if (typeof xpBoost === "function") gained = Math.round(gained * xpBoost());
  if (!noBox) {
    stats.due = stats.due || {};
    stats.due[key] = Date.now() + (ok ? SR_DAYS[Math.min(box, MAX_BOX)] : 0) * 86400000;
    // Orden i de färdiga lekarna har inga egna räknare – hur ofta de blir fel sparas här
    if (key.startsWith("d:")) {
      stats.tally = stats.tally || {};
      const t = stats.tally[key] || { n: 0, w: 0 };
      t.n++; if (!ok) t.w++;
      stats.tally[key] = t;
    }
  }
  save(lsKey("stats"), stats);

  // Dagens siffror (för streak, dagsmål och XP-kursen)
  const days = getDays(), k = todayKey(), d = days[k] || { n: 0, xp: 0 };
  const firstToday = !d.n;
  d.n = (d.n || 0) + 1; d.xp = (d.xp || 0) + gained;   // plugg-tiden kan ha skapat dagen utan n och xp
  // Mer detaljer för dagens utmaningar (mascot.js)
  if (ok) d.ok = (d.ok || 0) + 1;
  d.cb = Math.max(d.cb || 0, combo);
  if (mastered) d.ms = (d.ms || 0) + 1;
  if (ok && ["write", "mc", "listen", "speak", "verbs", "adv"].includes(mode)) d["m_" + mode] = (d["m_" + mode] || 0) + 1;
  addDayCfg(d, { xp: gained, n: 1, ms: mastered ? 1 : 0 });
  let goalReached = false;
  if (!d.goalHit && goalUnit() === "kort" && d.n >= getGoal()) { d.goalHit = true; goalReached = true; }
  days[k] = d; save("app.days", days);

  // Totaler för märkena
  const t = getTotals(), h = new Date().getHours();
  t.answers++; if (ok) t.correct++;
  if (mastered) t.mastered++;
  if (goalReached) t.goalDays++;
  if (h >= 22) t.night++;
  if (h < 7) t.early++;
  if (ok && ["listen", "speak", "verbs", "mc"].includes(mode)) t[mode]++;
  t.maxCombo = Math.max(t.maxCombo, combo);
  t.bestStreak = Math.max(t.bestStreak, currentStreak());
  t.configs = { ...t.configs, [activeId]: 1 };
  saveTotals(t);

  const levelUp = addXP(gained);
  const newAch = checkAchievements();
  // Mynt och maskotens reaktioner (mascot.js)
  const extra = typeof mascotAward === "function" ? mascotAward({ ok, mult, mastered, goalReached, firstToday }) : {};
  return { gained, mastered, levelUp, goalReached, newAch, coins: extra.coins || 0 };
}

// ---------- Märken ----------
const ACHIEVEMENTS = [
  { id: "ans10", icon: "🌱", name: "Första stegen", desc: "Svara på 10 kort", goal: 10, val: t => t.answers },
  { id: "ans100", icon: "📚", name: "Flitig", desc: "Svara på 100 kort", goal: 100, val: t => t.answers },
  { id: "ans1000", icon: "🏃", name: "Maratonplugg", desc: "Svara på 1 000 kort", goal: 1000, val: t => t.answers },
  { id: "m1", icon: "🥉", name: "Första guldet", desc: "Lär dig ett kort fullt ut", goal: 1, val: t => t.mastered },
  { id: "m25", icon: "🥈", name: "Ordförrådet växer", desc: "25 fullt inlärda kort", goal: 25, val: t => t.mastered },
  { id: "m100", icon: "🥇", name: "Levande ordbok", desc: "100 fullt inlärda kort", goal: 100, val: t => t.mastered },
  { id: "s3", icon: "🔥", name: "Tre i rad", desc: "Öva 3 dagar i rad", goal: 3, val: t => t.bestStreak },
  { id: "s7", icon: "📅", name: "En hel vecka", desc: "Öva 7 dagar i rad", goal: 7, val: t => t.bestStreak },
  { id: "s30", icon: "👑", name: "Månadsmästare", desc: "Öva 30 dagar i rad", goal: 30, val: t => t.bestStreak },
  { id: "g1", icon: "🎯", name: "Målet nått", desc: "Nå ditt dagsmål", goal: 1, val: t => t.goalDays },
  { id: "g10", icon: "🏹", name: "Målmedveten", desc: "Nå dagsmålet 10 gånger", goal: 10, val: t => t.goalDays },
  { id: "perfect", icon: "💯", name: "Felfri runda", desc: "Alla rätt på första försöket (minst 5 kort)", goal: 1, val: t => t.perfect },
  { id: "c10", icon: "⚡", name: "Combo ×10", desc: "10 rätt i rad", goal: 10, val: t => t.maxCombo },
  { id: "c25", icon: "🚀", name: "Ostoppbar", desc: "25 rätt i rad", goal: 25, val: t => t.maxCombo },
  { id: "night", icon: "🦉", name: "Nattuggla", desc: "Öva efter kl. 22", goal: 1, val: t => t.night },
  { id: "early", icon: "🐓", name: "Morgonpigg", desc: "Öva före kl. 7", goal: 1, val: t => t.early },
  { id: "mc", icon: "🔘", name: "Flervalsfantast", desc: "50 rätt i Flerval", goal: 50, val: t => t.mc },
  { id: "memory", icon: "🧠", name: "Minnesmästare", desc: "Klara 5 omgångar Memory", goal: 5, val: t => t.memoryWins },
  { id: "listen", icon: "🎧", name: "Bra öron", desc: "20 rätt i Lyssna och skriv", goal: 20, val: t => t.listen },
  { id: "speak", icon: "🎤", name: "Uttalsproffs", desc: "20 rätt i Uttal", goal: 20, val: t => t.speak },
  { id: "verbs", icon: "🔤", name: "Böjningskung", desc: "50 rätt i Verbtränaren", goal: 50, val: t => t.verbs },
  { id: "lvl5", icon: "⭐", name: "Nivå 5", desc: "Nå nivå 5", goal: 5, val: () => levelFromXP(getXP()) },
  { id: "lvl10", icon: "🌟", name: "Nivå 10", desc: "Nå nivå 10", goal: 10, val: () => levelFromXP(getXP()) },
  { id: "poly", icon: "🌍", name: "Flerspråkig", desc: "Öva i två olika ämnen", goal: 2, val: t => Object.keys(t.configs || {}).length }
];
function unlockedAch() { return load("app.ach", {}) || {}; }
// Låser upp märken som har nåtts. Returnerar de nya.
function checkAchievements() {
  const t = getTotals(), un = unlockedAch(), fresh = [];
  for (const a of ACHIEVEMENTS) {
    if (!un[a.id] && a.val(t) >= a.goal) { un[a.id] = Date.now(); fresh.push(a); }
  }
  if (fresh.length) save("app.ach", un);
  return fresh;
}
function addTotal(name, n = 1) { const t = getTotals(); t[name] = (t[name] || 0) + n; saveTotals(t); return checkAchievements(); }
loadStats();   // körs här, när allt som behövs ovan är definierat
function saveCards() { save(lsKey("cards"), cards); }
function cardById(id) { return cards.find(c => c.id === id); }

function isWarn(c) { return c.check?.status === "warn" || !c.sv || !c.es; }
function knowsBox(b) { return (Number(b) || 0) >= KNOW_BOX; }
function isKnown(c) { return knowsBox(c?.box); }
// Svårt = du svarade fel senast, eller har haft fel förut och det sitter inte riktigt än
function isHardWord(c) { const b = Number(c?.box) || 0; return (c?.seen || 0) > 0 && (b < KNOW_BOX || ((c.wrong || 0) > 0 && b < KNOWN_BOX)); }
function isUnchecked(c) { return ["pending", "unchecked"].includes(c.check?.status); }

// =====================================================================
//  AI: översättning och stavningskontroll
// =====================================================================
// AI: egen adress och appnyckel under ⚙, annars kontots inloggning (sync.js)
function aiConfig() {
  // Inloggad: alltid kontot, så att servern vet vem som frågar. Annars den egna kopplingen under ⚙.
  if (typeof syncOn === "function" && syncOn() && syncToken()) return { url: WORKER_URL, key: "", token: syncToken() };
  return load(LS_AI, { url: "", key: "" }) || {};
}
function aiEnabled() { if (typeof ktFree === "function" && ktFree()) return false; const c = aiConfig(); return !!(c.url && (c.key || c.token)); }
function aiHeaders(c) {
  return c.key ? { "Content-Type": "application/json", "X-App-Key": c.key }
               : { "Content-Type": "application/json", "Authorization": "Bearer " + c.token };
}

async function fetchJson(url, options = {}, timeoutMs = 20000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const resp = await fetch(url, { ...options, signal: ctrl.signal });
    const use = typeof acNote === "function" ? acNote(resp.headers.get("X-AI-Use")) : null;   // vad AI-svaret kostade (aicost.js)
    if (!resp.ok) {
      // Ta med serverns felmeddelande, så att det går att se vad som gick fel
      let msg = "HTTP " + resp.status, code = null;
      try { const d = await resp.json(); if (d && d.error) { msg = d.error + (d.detail ? " – " + String(d.detail).slice(0, 160) : ""); code = d.code || null; } } catch { /* inget JSON */ }
      if (code === "limit" && typeof lmHit === "function") lmHit(msg);   // popupen (aigrans.js)
      if (code === "free") { ktNowFree(); code = "limit"; }   // kontot har ingen AI längre (konto.js)
      const err = new Error(msg); err.status = resp.status; err.code = code; throw err;   // code "limit" = veckans eller dagens tak är nått
    }
    const data = await resp.json();
    if (use && data && typeof data === "object") Object.defineProperty(data, "_use", { value: use });   // syns inte när svaret sparas
    return data;
  } catch (e) {
    if (e.name === "AbortError") throw new Error("Servern svarade inte i tid");
    throw e;
  } finally { clearTimeout(t); }
}

// Vad AI:n behöver veta om konfigen
function aiCfgPayload(c = cfg()) {
  const ai = { tier: typeof aiTier === "function" ? aiTier() : "basic" };   // Basic eller Premium (aicost.js)
  return isLanguage(c)
    ? { type: "language", lang: c.lang, langName: langInfo(c).name, ...ai }
    : { type: "subject", subject: c.name, front: sideLabels(c).sv, back: sideLabels(c).es, ...ai };
}

// Frågar Claude via din Cloudflare Worker. Svar: { sv, es, svFix, esFix, note }
async function aiCheck(sv, es, c = cfg(), fresh = false) {   // fresh = hoppa över svarsbanken och fråga AI:n på nytt
  // Finns ordet och översättningen i de 1000 vanligaste eller i ordbanken är det redan kontrollerat
  if (!fresh && sv && es && isLanguage(c) && await kwKnown(es, sv, c.lang)) return { sv, es, svFix: null, esFix: null, note: null, known: true };
  // 📗 Ordbanken vet den andra sidan av de flesta vanliga ord
  if (!fresh && !(sv && es) && isLanguage(c)) { const o = await ordbFill(sv, es, c.lang); if (o) return { sv: o.sv, es: o.es, svFix: null, esFix: null, note: null, known: true }; }
  const ai = aiConfig(), url = ai.url;
  return fetchJson(url.replace(/\/+$/, ""), {
    method: "POST",
    headers: aiHeaders(ai),
    body: JSON.stringify({ sv, es, ...(fresh ? { fresh: true } : {}), cfg: aiCfgPayload(c) })
  });
}

// ---------- Reserv utan AI (bara för språk-konfigar) ----------
// Korta begrepp (1–3 ord) slås upp i ett lexikon (svenska Wiktionary).
// Längre meningar och ord som inte finns i lexikonet går till MyMemory (bra på meningar).
const SHORT_MAX_WORDS = 3;
function wordCount(t) { return (t || "").trim().split(/\s+/).filter(Boolean).length; }

const SV_PREFIX = /^(att|en|ett)\s+/i;

async function wiktionaryText(page) {
  const url = "https://sv.wiktionary.org/w/api.php?action=parse&format=json&origin=*&redirects=1&prop=wikitext&page="
    + encodeURIComponent(page);
  const data = await fetchJson(url, {}, 8000);
  return data?.parse?.wikitext?.["*"] || "";
}
function cleanWiki(t) {
  return t
    .replace(/\{\{[^{}]*\}\}/g, "")                 // mallar
    .replace(/\[\[([^\]|]*\|)?([^\]]*)\]\]/g, "$2") // [[länk|text]] → text
    .replace(/'{2,}/g, "")
    .replace(/\([^)]*\)/g, "")
    .split(/[;:]/)[0]
    .replace(/\s+/g, " ").trim();
}
function escapeRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }
// svenska → målspråket: svenska Wiktionary har översättningstabeller med {{ö|es|ord}}
async function lexiconFromSv(sv, lang) {
  const base = sv.trim().toLowerCase().replace(SV_PREFIX, "");
  if (wordCount(base) > 2) return null;
  const wiki = await wiktionaryText(base);
  const re = new RegExp("\\{\\{ö\\+?\\|" + escapeRe(lang) + "\\|([^}|]+)", "g");
  const words = [...new Set([...wiki.matchAll(re)].map(m => m[1].trim()))].filter(Boolean);
  if (!words.length) return null;
  return words.slice(0, 2).join(" / ");          // högst två förslag, t.ex. "ayudar / asistir"
}
// målspråket → svenska: svenska Wiktionary har uppslagsord på andra språk med svenska definitioner
async function lexiconToSv(word, lang) {
  const info = LANGS[lang] || LANGS.es;
  const base = word.trim().toLowerCase().replace(/^[¿¡]|[?!]$/g, "").replace(info.article, "");
  if (wordCount(base) > 2) return null;
  const wiki = await wiktionaryText(base);
  const start = wiki.search(new RegExp("^==\\s*" + info.name + "\\s*==\\s*$", "m"));
  if (start < 0) return null;
  const rest = wiki.slice(start + 5);
  const end = rest.search(/^==[^=]/m);
  const section = end < 0 ? rest : rest.slice(0, end);
  const line = section.split("\n").find(l => /^#[^:*#]/.test(l));
  if (!line) return null;
  let sv = cleanWiki(line.replace(/^#\s*/, ""));
  if (!sv) return null;
  if (info.verb && info.verb.test(base) && /===\s*Verb\s*===/.test(section) &&
      !/^att /.test(sv) && wordCount(sv) <= 2) sv = "att " + sv;  // verb får "att"
  return sv;
}
async function myMemory(text, from, to) {
  const url = "https://api.mymemory.translated.net/get?q=" + encodeURIComponent(text) + "&langpair=" + from + "|" + to;
  const data = await fetchJson(url, {}, 10000);
  const bad = t => !t || /MYMEMORY WARNING|INVALID|QUERY LENGTH/i.test(t);
  // För korta ord: välj den bästa träffen som gäller exakt samma ord
  if (wordCount(text) <= SHORT_MAX_WORDS && Array.isArray(data?.matches)) {
    const q = text.trim().toLowerCase();
    const best = data.matches
      .filter(m => (m.segment || "").trim().toLowerCase() === q && !bad(m.translation))
      .sort((a, b) => (Number(b.quality) || 0) - (Number(a.quality) || 0) || (b.match || 0) - (a.match || 0))[0];
    if (best && looksLikeGloss(text, best.translation)) return best.translation.trim();
  }
  const out = data?.responseData?.translatedText;
  if (bad(out)) return null;
  // Skräpskydd för korta ord: MyMemory returnerar ibland en bit av en helt annan mening
  if (wordCount(text) <= SHORT_MAX_WORDS && !looksLikeGloss(text, out)) return null;
  return out.trim();
}
function looksLikeGloss(src, out) {
  const t = out.trim();
  return wordCount(t) <= wordCount(src) + 2 && !/[-–,;:]$/.test(t) && !/[,;]/.test(t);
}
// toTarget = true: svenska → målspråket, annars målspråket → svenska.
// Returnerar { text, by: "list" | "lex" | "mt" } eller null
async function freeTranslate(text, toTarget, c = cfg()) {
  if (!isLanguage(c)) return null;
  const lang = c.lang;
  const o = await ordbFill(toTarget ? text : "", toTarget ? "" : text, lang);
  if (o) return { text: toTarget ? o.es : o.sv, by: "list" };
  if (wordCount(text) <= SHORT_MAX_WORDS) {
    try {
      const t = toTarget ? await lexiconFromSv(text, lang) : await lexiconToSv(text, lang);
      if (t) return { text: t, by: "lex" };
    } catch { /* inte i lexikonet – prova MyMemory */ }
  }
  const t = toTarget ? await myMemory(text, "sv", lang) : await myMemory(text, lang, "sv");
  return t ? { text: t, by: "mt" } : null;
}

function sameText(a, b) { return (a || "").trim().toLowerCase() === (b || "").trim().toLowerCase(); }

async function processCard(card, c = cfg()) {
  if (aiEnabled()) {
    const r = await aiCheck(card.sv, card.es, c, !!card.check?.fresh);       // kastar fel vid nätverksproblem → försök igen senare
    if (!card.sv && r.sv) { card.sv = r.sv.trim(); card.filled = "sv"; card.filledBy = r.known ? "list" : "ai"; }
    if (!card.es && r.es) { card.es = r.es.trim(); card.filled = "es"; card.filledBy = r.known ? "list" : "ai"; }
    const svFix = r.svFix && !sameText(r.svFix, card.sv) ? r.svFix.trim() : null;
    const esFix = r.esFix && !sameText(r.esFix, card.es) ? r.esFix.trim() : null;
    const missing = !card.sv || !card.es;
    card.check = {
      status: svFix || esFix || missing ? "warn" : "ok",
      byAi: !r.known, svFix, esFix,
      note: missing ? "Kunde inte fylla i den andra sidan – skriv in den själv." : (r.note || null)
    };
  } else {
    try {
      if (!card.es && card.sv) {
        const t = await freeTranslate(card.sv, true, c);
        if (t) { card.es = t.text; card.filled = "es"; card.filledBy = t.by; }
      } else if (!card.sv && card.es) {
        const t = await freeTranslate(card.es, false, c);
        if (t) { card.sv = t.text; card.filled = "sv"; card.filledBy = t.by; }
      }
    } catch { /* offline eller tjänsten svarar inte */ }
    const missing = !card.sv || !card.es;
    const what = isLanguage(c) ? "Översättning saknas" : `${sideLabels(c).es} saknas`;
    card.check = missing
      ? { status: "warn", note: `${what} – skriv in den själv${ktFree() ? "" : " (eller koppla AI under ⚙)"}.` }
      : { status: "unchecked" };
  }
}

let queueRunning = false, queueAgain = false, queueRetry = null;
// Skickar kort som väntar till AI:n, ett i taget. Läggs fler kort till under tiden körs kön igen.
async function processQueue() {
  if (!navigator.onLine) return;
  if (queueRunning) { queueAgain = true; return; }
  queueRunning = true; queueAgain = false;
  const id = activeId, c = cfg(), key = lsKey("cards");
  let failed = false;
  // Med AI kontrolleras även kort som tidigare inte kunde kontrolleras
  // (men aldrig samma kort två gånger med AI, och aldrig kort du själv godkänt eller gulmarkerat)
  const isTodo = x => x.check?.status === "pending" ||
    (aiEnabled() && !x.check?.byAi && !x.check?.manual && ["unchecked", "warn"].includes(x.check?.status));
  try {
    let card;
    // Läs alltid den aktuella listan – synken kan ha läst in korten på nytt under tiden
    while (activeId === id && (card = cards.find(isTodo))) {
      const before = { sv: card.sv, es: card.es };
      const work = { ...card, check: { ...card.check, status: "pending" } };
      try { await processCard(work, c); }
      catch (e) {
        console.warn("AI-kontroll misslyckades:", e);
        failed = true;
        // Visa felet på kortet i stället för att snurra för evigt, och lägg tillbaka en borttagen översättning
        const list = activeId === id ? cards : (load(key, []) || []);
        const target = list.find(x => x.id === work.id);
        if (target && target.check?.status === "pending") {
          const r = target.check.restore;
          if (r && !target[r.side]) { target[r.side] = r.value; target.filled = r.side; target.filledBy = r.by; }
          target.check = { status: "error", error: navigator.onLine ? String(e.message || e) : "Ingen internetanslutning" };
          if (activeId === id) saveCards(); else save(key, list);
        }
        break;
      }
      const result = { sv: work.sv, es: work.es, filled: work.filled, filledBy: work.filledBy, check: work.check };
      // Lägg in svaret på kortet som visas nu (om du inte hann ändra det under tiden)
      const list = activeId === id ? cards : (load(key, []) || []);
      const target = list.find(x => x.id === work.id);
      if (target && target.sv === before.sv && target.es === before.es) {
        Object.assign(target, result);
        if (activeId === id) saveCards(); else save(key, list);
      }
      if (activeId === id) refreshCardViews();
    }
  } finally {
    queueRunning = false;
    if (activeId === id) refreshCardViews();
    if (queueAgain || activeId !== id) setTimeout(processQueue, 0);
    else if (failed) { clearTimeout(queueRetry); queueRetry = setTimeout(processQueue, 20000); }   // försök igen om en stund
  }
}
window.addEventListener("online", processQueue);

// =====================================================================
//  Uttal
// =====================================================================
let voice = null;
// Den mest naturliga rösten som finns på enheten: "Natural"/"Neural"/"Online" (t.ex. Edge), Google-röster
// (Chrome/Android) och "Förbättrad"/"Premium" (iPhone/Mac) går före de robotiga standardrösterna.
function voiceScore(v, tts) {
  const lang = String(v.lang || "").replace("_", "-").toLowerCase(), want = tts.toLowerCase(), n = String(v.name || "").toLowerCase();
  let s;
  // Rätt land går först (dialekten: es-ES, en-GB, pt-PT …), sedan de mest naturliga rösterna
  if (lang === want) s = 20; else if (lang.startsWith(want.slice(0, 2))) s = 2; else return -99;
  if (/natural|neural|wavenet|online/.test(n)) s += 12;
  if (/premium|enhanced|förbättrad|mejorada|siri/.test(n)) s += 10;
  if (/google/.test(n)) s += 8;
  if (/espeak|compact|robot|novelty/.test(n)) s -= 10;
  return s;
}
function pickVoice() {
  if (!("speechSynthesis" in window)) return;
  const tts = langInfo().tts;
  const ranked = speechSynthesis.getVoices().map(v => [v, voiceScore(v, tts)]).filter(([, sc]) => sc > -50).sort((a, b) => b[1] - a[1]);
  voice = ranked.length ? ranked[0][0] : null;
}
if ("speechSynthesis" in window) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
// onend: anropas när uppläsningen är klar (eller avbröts). Ger uppläsningen tillbaka, eller null om inget läses upp.
function speak(text, rate = 0.85, { onend = null } = {}) {
  if (!("speechSynthesis" in window) || !text || !isLanguage()) return null;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text.replace(/…/g, ""));
  u.lang = langInfo().tts;
  // Rösten måste prata konfigens språk (annars t.ex. tyska med spansk röst)
  if (!voice || !String(voice.lang || "").replace("_", "-").toLowerCase().startsWith(u.lang.slice(0, 2).toLowerCase())) pickVoice();
  if (voice) u.voice = voice;
  u.rate = rate;
  if (onend) { let done = false; u.onend = u.onerror = () => { if (!done) { done = true; onend(); } }; }
  speechSynthesis.speak(u);
  return u;
}

// =====================================================================
//  Rättning av skrivsvar
// =====================================================================
function normalize(s, lang) {
  let t = s.toLowerCase().replace(/[¿¡?!.,;:…"'()]/g, "").replace(/\s+/g, " ").trim();
  if (lang === "sv") t = t.replace(/^att /, "");
  return t;
}
function stripAccents(s) { return s.normalize("NFD").replace(/[̀-ͯ]/g, ""); }
// Text inom parentes i svaret är en extra upplysning – den behöver man inte skriva.
// "(inte med i materialet) ett AB är aktiebolag" → "ett AB är aktiebolag" räknas också som rätt.
function withoutParens(s) { return String(s || "").replace(/\([^()]*\)|\[[^\[\]]*\]/g, " ").replace(/\s+/g, " ").trim(); }
function answerAlts(correct, sep) {
  const srcs = [...new Set([String(correct || ""), withoutParens(correct)])].filter(Boolean);
  return [...new Set(srcs.flatMap(c => c.split(sep).concat(c)).flatMap(a => [a, withoutParens(a)]))];
}
// "ok", "almost" (bara accent fel) eller "no"
function check(input, correct, lang) {
  // Grammatik rättas exakt. Ämnen (begrepp, frågor, blandat) tål små stavfel.
  if (!isLanguage() && practiceKind !== "grammar") return checkLenient(input, correct);
  const alts = answerAlts(correct, lang === "sv" ? /[\/,]/ : /\//).map(a => normalize(a, lang)).filter(Boolean);
  const given = normalize(input, lang);
  if (!given) return "no";
  if (alts.includes(given)) return "ok";
  if (alts.map(stripAccents).includes(stripAccents(given))) return "almost";
  return "no";
}

// Ämnen (inte språk): små stavfel är okej, men årtal måste vara exakt rätt.
// "ok" = exakt, "almost" = rätt med små stavfel, "no" = fel
function checkLenient(input, correct) {
  const norm = s => stripAccents(String(s || "").toLowerCase()).replace(/[¿¡?!.,;:…"'()«»\-–—]/g, " ").replace(/\s+/g, " ").trim();
  const given = norm(input);
  if (!given) return "no";
  const YEAR = /\b\d{3,4}\b/g;
  const years = s => (s.match(YEAR) || []).sort().join(",");
  const alts = [...new Set(answerAlts(correct, /\s*[\/;]\s*/).map(norm).filter(Boolean))];
  for (const a of alts) {
    if (a === given) return "ok";
    if (years(a) !== years(given)) continue;            // fel eller saknat årtal = fel
    const A = a.replace(YEAR, "#"), G = given.replace(YEAR, "#");
    const allowed = A.length <= 4 ? 0 : A.length <= 8 ? 1 : A.length <= 14 ? 2 : Math.min(8, Math.round(A.length * 0.18));
    if (lev(A, G) <= allowed) return "almost";
  }
  return "no";
}
// Texten när svaret räknas som rätt men inte var exakt
function almostText(correct) {
  return isLanguage() ? `Nästan! Tänk på accenterna: ${correct}` : `Rätt! Små stavfel räknas inte – rätt stavning: ${correct}`;
}
// Stor "Jag vet inte"-knapp under förloppsmätaren (långt från skrivfältet, så att man inte råkar trycka på den)
function addDontKnow(onClick) {
  const b = el("button", "btn dontknow", "🤷 Jag vet inte");
  b.type = "button";
  b.title = "Visa svaret – kortet räknas inte som klart";
  b.onclick = () => { if (!b.classList.contains("hidden")) onClick(); };
  const after = view.querySelector(".pbar");
  if (after) after.after(b); else view.querySelector("section")?.prepend(b);
  return { show: () => b.classList.remove("hidden"), hide: () => b.classList.add("hidden"), el: b };
}

// =====================================================================
//  Hjälpfunktioner för vyer
// =====================================================================
const view = document.getElementById("view");
const titleEl = document.getElementById("title");
let goBack = null;          // vad ←-knappen gör (⌂ går alltid till startsidan)
let reopen = null;          // hur man kommer tillbaka hit från Inställningar
let currentView = "home";

function render(tplId, name) {
  // En ny version väntar (se "PWA och uppdateringar"): starta den nu när du går till startsidan
  if (name === "home" && typeof window.swUpdatePending === "function") window.swUpdatePending();
  if (name === "home" && typeof dcMaybeOffer === "function") dcMaybeOffer();
  window.speechSynthesis?.cancel();
  if (typeof autoNextStop === "function") autoNextStop();
  document.onkeydown = null;
  view.onclick = null;
  document.body.classList.remove("adv-lesson", "adv-bg");   // lektionsläget döljer toppraden
  // Skrolla upp innan innehållet byts (då är sidan redan uträknad) och glid in utan att tvinga fram en
  // ny uträkning av layouten – båda gjorde sidbytena (t.ex. till startsidan) tröga på mobilen
  if (view.scrollTop) view.scrollTop = 0;
  view.innerHTML = "";
  view.appendChild(document.getElementById(tplId).content.cloneNode(true));
  view.classList.remove("view-enter");
  if (animOn()) view.animate([{ opacity: 0, transform: "translateY(12px)" }, { opacity: 1, transform: "none" }], { duration: 280, easing: "ease-out" });
  document.body.classList.remove("login-mode");
  if (typeof onViewChange === "function") onViewChange(name);
  currentView = name;
  if (!KIND_KEEP_VIEWS.has(name)) practiceKind = "mixed";
  document.getElementById("cfgBadge")?.classList.toggle("hidden", name === "home");
  if (typeof klViewChange === "function") klViewChange(name);
  if (typeof mascotViewChange === "function") mascotViewChange(name);
}
function $(sel) { return view.querySelector(sel); }
function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}
// =====================================================================
//  Animationer
// =====================================================================
function animOn() { return document.documentElement.dataset.anim !== "off"; }
function wait(ms) { return new Promise(r => setTimeout(r, animOn() ? ms : 0)); }
// Spelar en CSS-animation (klass) en gång, även om den redan spelats
const ONE_SHOT = ["pop", "pop-in", "shake", "deal-in", "lift", "bounce-in", "row-new", "view-enter"];
function playClass(elem, cls) {
  if (!elem || !animOn()) return;
  // Bara en engångsanimation åt gången på samma element. Att starta om samma animation kräver att
  // webbläsaren räknar ut layouten emellan – det görs bara då (förut varje gång, vilket gjorde sidbytena tröga)
  const restart = elem.classList.contains(cls);
  elem.classList.remove(...ONE_SHOT.filter(c => c !== "lift" || cls === "lift"));
  if (restart) void elem.offsetWidth;
  elem.classList.add(cls);
  const done = ev => {
    if (ev.target !== elem || !ev.animationName) return;
    elem.classList.remove(cls);
    elem.removeEventListener("animationend", done);
  };
  elem.addEventListener("animationend", done);
}
// Liten konfetti-explosion från en punkt eller ett element
function burst(from, emojis = ["✨", "⭐", "🎉", "💫"], count = 12) {
  if (!animOn() || !from) return;
  let x, y;
  if (from instanceof Element) { const r = from.getBoundingClientRect(); x = r.left + r.width / 2; y = r.top + r.height / 2; }
  else ({ x, y } = from);
  for (let i = 0; i < count; i++) {
    const p = el("span", "particle", emojis[i % emojis.length]);
    p.style.left = x + "px"; p.style.top = y + "px";
    document.body.append(p);
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.5;
    const dist = 60 + Math.random() * 70;
    p.animate([
      { transform: "translate(-50%, -50%) scale(.4) rotate(0deg)", opacity: 1 },
      { transform: `translate(calc(-50% + ${Math.cos(angle) * dist}px), calc(-50% + ${Math.sin(angle) * dist - 30}px)) scale(1.1) rotate(${Math.random() * 360 - 180}deg)`, opacity: 1, offset: 0.7 },
      { transform: `translate(calc(-50% + ${Math.cos(angle) * dist * 1.15}px), calc(-50% + ${Math.sin(angle) * dist + 10}px)) scale(.8)`, opacity: 0 }
    ], { duration: 750 + Math.random() * 250, easing: "cubic-bezier(.2,.7,.3,1)" }).onfinish = () => p.remove();
  }
}
// Ripple-effekt när man trycker på knappar
const RIPPLE_SEL = ".btn, .chip, .mode, .deck-btn, .round, .tool, .btn-small, .config-pick, .import-btn";
document.addEventListener("pointerdown", e => {
  if (!animOn()) return;
  const b = e.target.closest(RIPPLE_SEL);
  if (!b || b.disabled) return;
  const r = b.getBoundingClientRect(), size = Math.max(r.width, r.height) * 2;
  const rip = el("span", "ripple");
  rip.style.width = rip.style.height = size + "px";
  rip.style.left = (e.clientX - r.left - size / 2) + "px";
  rip.style.top = (e.clientY - r.top - size / 2) + "px";
  b.append(rip);
  rip.addEventListener("animationend", () => rip.remove());
});
// Är vyn fortfarande kvar? (om man lämnat övningen under en animation)
function alive(elem) { return !!elem && document.body.contains(elem); }
function setPbar(done, total) {
  const f = view.querySelector("#pbarFill");
  if (f) f.style.width = (total ? Math.round(100 * done / total) : 0) + "%";
}

// Flytande text, t.ex. "+3 XP", som stiger uppåt från ett element
function floatText(text, from, cls = "") {
  if (!from) return;
  const r = from.getBoundingClientRect();
  const f = el("span", "float-xp " + cls, text);
  f.style.left = (r.left + r.width / 2) + "px"; f.style.top = (r.top) + "px";
  document.body.append(f);
  if (!animOn()) { setTimeout(() => f.remove(), 900); return; }
  f.animate([
    { transform: "translate(-50%, 0) scale(.7)", opacity: 0 },
    { transform: "translate(-50%, -22px) scale(1.1)", opacity: 1, offset: 0.25 },
    { transform: "translate(-50%, -70px) scale(1)", opacity: 0 }
  ], { duration: 1100, easing: "ease-out" }).onfinish = () => f.remove();
}
// Visar XP-belöningen efter ett svar: +XP, firande vid fullt inlärt kort och ny nivå
function showXP(res, from) {
  if (!res) return;
  floatText(`+${res.gained} XP` + (res.coins ? `  +${res.coins} 🪙` : ""), from, res.mastered ? "big" : "");
  if (res.mastered) {
    toast(`🏆 Fullt inlärt! +${XP_MASTER} XP`);
    burst(from, ["🏆", "⭐", "✨", "💎", "🎉"], 16);
  }
  if (res.levelUp) {
    toast(`⭐ Ny nivå: ${res.levelUp}!`);
    setTimeout(() => burst({ x: innerWidth / 2, y: innerHeight / 3 }, ["⭐", "🌟", "✨", "🎊", "🎉"], 22), 300);
  }
  if (res.goalReached) {
    toast(`🎯 Dagsmålet nått! ${goalLabel()} idag`);
    setTimeout(() => burst({ x: innerWidth / 2, y: innerHeight / 3 }, ["🎯", "🔥", "✨", "🎉"], 18), 300);
  }
  announceAch(res.newAch);
}
function announceAch(list) {
  for (const a of list || []) toast(`🏅 Nytt märke: ${a.icon} ${a.name}`);
  if (list?.length && typeof mReconcile === "function") mReconcile();   // mynt och prylar för märket
}

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
function setupAccents(root) {
  root.querySelectorAll(".accents").forEach(group => {
    // Knapparna byggs efter konfigens språk (inga för engelska och ämnen)
    const chars = isLanguage() ? langInfo().accents.split(" ").filter(Boolean) : [];
    group.innerHTML = "";
    group.classList.toggle("hidden", !chars.length);
    for (const ch of chars) { const b = el("button", "", ch); b.type = "button"; b.dataset.ch = ch; group.append(b); }
    group.querySelectorAll("button").forEach(b => {
      b.onmousedown = e => e.preventDefault();   // behåll fokus i textrutan
      b.onclick = () => {
        const input = document.getElementById(group.dataset.lastTarget || group.dataset.target);
        if (!input) return;
        const s = input.selectionStart ?? input.value.length, e = input.selectionEnd ?? s;
        input.value = input.value.slice(0, s) + b.dataset.ch + input.value.slice(e);
        input.focus();
        input.setSelectionRange(s + 1, s + 1);
      };
    });
  });
}

// =====================================================================
//  Startsida
// =====================================================================
function showHome() {
  titleEl.textContent = homeTitle();
  goBack = null; reopen = showHome; listSearch = "";   // sökningen i Mina kort gäller bara medan man är där
  render("tpl-home", "home");
  const total = cards.length, known = cards.filter(isKnown).length, warn = cards.filter(isWarn).length;
  const dueN = srOn() ? dueItems(myCardsDeck(cards.filter(c => c.sv && c.es)).items).length : 0;
  $("#myCardsInfo").textContent = total
    ? `${total} kort · ${known} kan du` + (warn ? ` · ${warn} att rätta 🟡` : "") + (dueN ? ` · 📅 ${dueN} att repetera` : "")
    : (isLanguage() ? "Inga kort än – tryck här och lägg till dina egna ord" : "Inga kort än – tryck här och lägg till begrepp");
  $("#myCardsBar").dataset.w = total ? `${Math.round(100 * cards.reduce((s, c) => s + c.box, 0) / (total * MAX_BOX))}%` : "0%";
  $("#btnMyCards").onclick = showMyCards;
  $("#btnAdventure").onclick = () => showAdventure({ back: showHome });
  // Öva direkt från startsidan, med alla kort i konfigen
  const usableAll = cards.filter(c => c.sv && c.es);
  $("#homePracticeSub").textContent = usableAll.length ? `${usableAll.length} kort` + (dueN ? ` · 📅 ${dueN} att repetera idag` : "") : "Lägg till kort i Mina kort först";
  $("#btnHomePractice").onclick = () => {
    if (!usableAll.length) { toast("Lägg till kort först"); showMyCards(); return; }
    const homeDeck = () => ({ ...myCardsDeck(cards.filter(c => c.sv && c.es)), back: showHome, refresh: homeDeck });
    showPracticeMenu(homeDeck());
  };
  renderStatsPanel();

  const list = $("#deckList");
  if (!hasBuiltinDecks()) { $(".lead").classList.add("hidden"); list.classList.add("hidden"); }
  let lastGroup = null;
  for (const deck of hasBuiltinDecks() ? BUILTIN_DECKS : []) {
    const group = deck.group || "Grundord";
    if (group !== lastGroup) {
      const h = el("h3", "deck-group", group);
      if (group === "Spanska steg 3") h.append(el("small", "muted", " – egna ord på steg 3-teman"));
      list.appendChild(h);
      lastGroup = group;
    }
    const words = visibleWords(deck);
    const boxes = words.map(([es]) => getBox(deck.id, es));
    const known = boxes.filter(knowsBox).length;
    const pct = words.length ? Math.round(100 * known / words.length) : 0;
    const btn = el("button", "deck-btn");
    btn.append(el("b", "", deck.name), el("span", "muted", `${words.length} glosor · ${known} kan du`));
    const bar = el("div", "bar"), fill = el("i"); fill.style.width = pct + "%"; bar.append(fill); btn.append(bar);
    btn.onclick = () => showDeck(deck.id);
    btn.style.setProperty("--i", list.children.length);
    list.appendChild(btn);
  }
  // Staplarna fylls upp med en liten animation
  view.querySelectorAll(".bar > i").forEach(i => { if (!i.dataset.w) { i.dataset.w = i.style.width || "0%"; } i.style.width = "0%"; });
  requestAnimationFrame(() => requestAnimationFrame(() => view.querySelectorAll(".bar > i").forEach(i => { i.style.width = i.dataset.w; })));
  $("#btnUpdate").onclick = forceUpdate;

}

// Panelen överst på startsidan: nivå, XP och räknare
function countUp(elem, to) {
  if (!animOn() || to === 0) { elem.textContent = to; return; }
  const start = performance.now(), dur = Math.min(1200, 400 + to * 15);
  const step = now => {
    const t = Math.min(1, (now - start) / dur), eased = 1 - Math.pow(1 - t, 3);
    elem.textContent = Math.round(to * eased);
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
function renderStatsPanel() {
  const xp = getXP(), lvl = levelFromXP(xp);
  const lo = xpForLevel(lvl), hi = xpForLevel(lvl + 1);
  $("#lvlBadge").textContent = lvl;
  $("#lvlName").textContent = `Nivå ${lvl}`;
  $("#xpText").textContent = `${xp} XP`;
  $("#xpNext").textContent = `${hi - xp} XP kvar till nivå ${lvl + 1}`;
  const bar = $("#xpBar");
  bar.dataset.w = Math.round(100 * (xp - lo) / (hi - lo)) + "%";
  bar.style.width = "0%";
  requestAnimationFrame(() => requestAnimationFrame(() => { bar.style.width = bar.dataset.w; }));
  countUp($("#cntStudied"), studiedCount());
  countUp($("#cntMastered"), masteredCount());
  $("#statsScope").textContent = `Räknarna gäller ${cfg().icon || ""} ${cfg().name}. XP, streak och dagsmål gäller alla ämnen.`;
  // Streak
  const st = currentStreak(), practicedToday = todayCount() > 0;
  $("#streakNum").textContent = st;
  $("#streakTxt").textContent = st === 1 ? "dag i rad" : "dagar i rad";
  view.querySelector(".streak-chip").classList.toggle("cold", !practicedToday);
  view.querySelector(".streak-chip").title = practicedToday
    ? "Du har övat idag – bra jobbat!" : (st ? "Öva idag för att hålla din streak vid liv!" : "Öva idag för att starta en streak!");
  // Dagsmål
  const goal = getGoal(), G = goalInfo(), arc = $("#goalArc"), C = 2 * Math.PI * 18;
  $("#goalNum").textContent = G.text.replace(" min", "");
  if (G.unit === "min") view.querySelector(".sp-goal-tx small").textContent = "minuter idag – tryck för att ändra";
  arc.style.strokeDasharray = C;
  arc.style.strokeDashoffset = C;
  view.querySelector(".goal").classList.toggle("done", G.done);
  requestAnimationFrame(() => requestAnimationFrame(() => { arc.style.strokeDashoffset = C * (1 - G.frac); }));
  $("#btnGoal").onclick = () => {
    if (typeof goalDialog === "function" && goalDialog()) return;   // rutan med kort/minuter (fargtest.js)
    const v = prompt("Hur många kort vill du öva per dag?", String(goal));
    if (v === null) return;
    const num = Math.round(Number(v));
    if (!num || num < 1 || num > 500) { toast("Skriv ett tal mellan 1 och 500"); return; }
    save("app.goal", num);
    toast(`🎯 Nytt dagsmål: ${num} kort`);
    renderStatsPanel();
  };
  $("#btnAch").onclick = showAch;
  playClass($("#lvlBadge"), "pop");
}

// =====================================================================
//  Mina kort
// =====================================================================
let editingId = null;
let justAdded = null;   // id på kortet som nyss lades till (glider in)
let selIds = null;      // markeringsläget: id på markerade kort (null = inte i markeringsläget)

// ---------- Papperskorgen: borttagna kort hamnar här tills du tömmer den ----------
// Sparas per konfig i lsKey("trash") = [{ ...kortet, trashedAt }] och synkas med kontot.
function trashLoad() { const t = load(lsKey("trash"), []); return Array.isArray(t) ? t.filter(x => x && x.id) : []; }
function trashSave(t) { save(lsKey("trash"), t); }
function trashCards(list) {
  list = list.filter(Boolean);
  if (!list.length) return 0;
  const ids = new Set(list.map(c => c.id)), now = Date.now();
  cards = cards.filter(x => !ids.has(x.id)); saveCards();
  const tr = trashLoad().filter(x => !ids.has(x.id));
  trashSave([...list.map(c => ({ ...c, trashedAt: now })), ...tr].slice(0, 3000));
  return list.length;
}
function restoreFromTrash(ids) {
  const set = new Set(ids), tr = trashLoad(), back = tr.filter(x => set.has(x.id));
  if (!back.length) return 0;
  trashSave(tr.filter(x => !set.has(x.id)));
  const have = new Set(cards.map(c => c.id));
  for (const x of back) { const { trashedAt, ...c } = x; if (!have.has(c.id)) cards.push(c); }
  cards.sort((a, b) => (b.created || 0) - (a.created || 0));
  saveCards();
  return back.length;
}
// Ta bort kort (de hamnar i papperskorgen) och visa en Ångra-knapp
function trashWithUndo(list, after = () => {}) {
  const n = trashCards(list);
  if (!n) return;
  after();
  updateTrashButton();
  undoSnack(n === 1 ? "🗑 Kortet ligger i papperskorgen" : `🗑 ${n} kort ligger i papperskorgen`, () => {
    restoreFromTrash(list.map(c => c.id));
    after(); updateTrashButton();
    toast(n === 1 ? "↩ Kortet är tillbaka" : `↩ ${n} kort är tillbaka`);
  });
}
function updateTrashButton() {
  const b = view.querySelector("#btnTrash");
  if (!b) return;
  const n = trashLoad().length;
  b.querySelector("b").textContent = n ? String(n) : "";
  b.classList.toggle("has", n > 0);
}

// Be AI:n översätta/kontrollera kort på nytt. En sida som fyllts i av lexikon eller
// maskinöversättning (📖/🌐) töms först, så att AI:n översätter den själv.
function askAi(list) {
  if (!aiEnabled()) { aiStop("AI:n är inte kopplad – logga in eller fyll i AI-koppling under ⚙", "AI som översätter och kollar kort"); return; }
  let n = 0;
  for (const c of list) {
    if (!c.sv && !c.es) continue;
    let restore = null;
    if (c.filled && c.filledBy !== "ai" && c[c.filled === "sv" ? "es" : "sv"]) {
      restore = { side: c.filled, value: c[c.filled], by: c.filledBy };
      c[c.filled] = ""; c.filled = null; c.filledBy = null;
    }
    c.check = { status: "pending", restore, ...(c.check?.byAi || c.filledBy === "list" || restore?.by === "list" || (list.length === 1 && c.check?.status === "ok") ? { fresh: true } : {}) };   // redan kollat en gång: fråga AI:n på nytt
    n++;
  }
  if (!n) return;
  saveCards();
  renderCardList();
  toast(n === 1 ? "🤖 Skickat till AI:n" : `🤖 ${n} kort skickade till AI:n`);
  processQueue();
}
// Lägg till ett ord i Mina kort (från Äventyr). Returnerar false om det redan finns.
function addToMyCards(sv, es, cat = null) {
  if (!sv || !es) return false;
  if (cards.some(c => sameText(c.es, es) || (sameText(c.sv, sv) && sameText(c.es, es)))) return false;
  const c = newCard(sv, es);
  c.check = { status: "ok" };
  c.cat = cat;
  cards.unshift(c);
  saveCards();
  return true;
}
function inMyCards(es) { return cards.some(c => sameText(c.es, es)); }

function filteredCards() {
  const f = {
    all: () => true,
    warn: isWarn,
    known: isKnown,
    never: c => c.seen === 0,
    hard: c => c.wrong > c.right,
    unchecked: isUnchecked,
    noai: c => !c.check?.byAi,
    top: c => !!c.top
  }[listFilter] || (() => true);
  const coll = (a, b, k, loc) => (a[k] || "").localeCompare(b[k] || "", loc);
  const s = {
    new: (a, b) => b.created - a.created,
    never: (a, b) => a.seen - b.seen || b.created - a.created,
    practiced: (a, b) => b.seen - a.seen,
    wrong: (a, b) => b.wrong - a.wrong || a.right - b.right,
    sv: (a, b) => coll(a, b, "sv", "sv"),
    es: (a, b) => coll(a, b, "es", "es"),
    top: (a, b) => (a.top || 1e9) - (b.top || 1e9) || b.created - a.created
  }[listFilter === "top" && listSort === "new" ? "top" : listSort] || (() => 0);
  const q = searchNorm(listSearch);
  const rank = /^(?:#|topp\s*)(\d{1,4})$/.exec(q);
  const hit = c => !q || (rank ? c.top === Number(rank[1]) : searchNorm(c.sv).includes(q) || searchNorm(c.es).includes(q));
  return cards.filter(c => inCat(c, listCat) && f(c) && hit(c)).sort(s);
}
// Sökningen bryr sig inte om stora/små bokstäver eller accenter
function searchNorm(s) { return stripAccents(String(s || "").toLowerCase()).replace(/\s+/g, " ").trim(); }

function showMyCards() {
  titleEl.textContent = "Mina kort";
  goBack = showHome; reopen = showMyCards;
  editingId = null;
  render("tpl-mycards", "mycards");
  if (typeof klHardButton === "function") { const hb = klHardButton("Mina kort", klHardFromCards); if (hb) $("#practiceInfo").after(hb); }
  selIds = null;
  $("#btnSelAll").onclick = () => {   // börjar tomt – "Markera alla" finns i raden som kommer upp
    if (!selIds && !filteredCards().length) { toast("Inga kort att markera"); return; }
    selIds = selIds ? null : new Set();
    renderCardList();
  };
  $("#btnTrash").onclick = showTrash;
  updateTrashButton();

  const inSv = $("#inSv"), inEs = $("#inEs"), accents = $("#addForm .accents");
  const L = sideLabels();
  $("#lblSv").textContent = L.sv; $("#lblEs").textContent = L.es;
  if (isLanguage()) {
    const ex = { es: ["att hjälpa", "ayudar"], en: ["att hjälpa", "to help"], de: ["att hjälpa", "helfen"],
                 fr: ["att hjälpa", "aider"], it: ["att hjälpa", "aiutare"], pt: ["att hjälpa", "ajudar"] }[cfg().lang] || ["", ""];
    inSv.placeholder = "t.ex. " + ex[0]; inEs.placeholder = "t.ex. " + ex[1];
    inEs.lang = cfg().lang;
  } else {
    inSv.placeholder = "t.ex. inflation"; inEs.placeholder = "lämna tom så skriver AI:n";
    inEs.lang = "sv";
    $("#addHelp").textContent = "Skriv begreppet, och förklaringen om du vill. Lämnar du förklaringen tom skriver AI:n en (kräver AI under ⚙).";
  }
  [inSv, inEs].forEach(inp => inp.addEventListener("focus", () => { accents.dataset.lastTarget = inp.id; }));
  // Stora rutor som växer med texten. Enter lägger till kortet, Shift+Enter ger en ny rad.
  const grow = t => { t.style.height = "auto"; t.style.height = Math.min(320, t.scrollHeight + 2) + "px"; };
  [inSv, inEs].forEach(t => {
    t.addEventListener("input", () => grow(t));
    t.addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); $("#addForm").requestSubmit(); } });
  });
  $("#addForm").addEventListener("submit", () => setTimeout(() => [inSv, inEs].forEach(grow), 0));
  setupAccents(view);

  $("#btnImport").onclick = showImport;

  // Kategori: vilka kort som visas, och var nya kort hamnar
  const catSel = $("#catSel");
  fillCatSelect(catSel, { withAll: true, value: listCat });
  const updateCatHint = () => {
    $("#catHint").textContent = catForNew()
      ? `Nya och importerade kort hamnar i ${catLabel(catForNew())}.`
      : (listCat === "none" ? "Visar kort utan kategori." : "Visar alla kort. Välj en kategori för att lägga kort i den.");
  };
  updateCatHint();
  catSel.onchange = () => { listCat = catSel.value; save(lsKey("listCat"), listCat); updateCatHint(); renderCardList(); };
  $("#btnCats").onclick = showCats;

  $("#addForm").onsubmit = e => {
    e.preventDefault();
    const sv = inSv.value.trim(), es = inEs.value.trim();
    if (!sv && !es) { inSv.focus(); return; }
    const nc = newCard(sv, es); nc.cat = catForNew();
    cards.unshift(nc);
    saveCards();
    inSv.value = ""; inEs.value = "";
    (sv ? inSv : inEs).focus();
    justAdded = nc.id;
    renderCardList();
    justAdded = null;
    playClass(e.submitter || view.querySelector("#addForm .btn.good"), "pop");
    sfx("add");
    processQueue();
  };

  // Topp 1000-knappen syns bara när konfigen har sådana ord
  const topChip = view.querySelector('#filters [data-filter="top"]');
  if (topChip) {
    const nTop = cards.filter(c => c.top).length;
    topChip.classList.toggle("hidden", !nTop);
    topChip.querySelector("b").textContent = nTop;
    if (!nTop && listFilter === "top") listFilter = "all";
  }
  view.querySelectorAll("#filters .chip").forEach(chip => {
    chip.classList.toggle("active", chip.dataset.filter === listFilter);
    chip.onclick = () => {
      listFilter = chip.dataset.filter; save(lsKey("filter"), listFilter);
      view.querySelectorAll("#filters .chip").forEach(c => c.classList.toggle("active", c === chip));
      playClass(chip, "pop");
      renderCardList();
    };
  });
  // Sök
  const search = $("#cardSearch");
  search.value = listSearch;
  let searchT = null;
  search.oninput = () => { clearTimeout(searchT); searchT = setTimeout(() => { if (!search.isConnected) return; listSearch = search.value; renderCardList(); }, 120); };
  search.onkeydown = e => { if (e.key === "Escape") { search.value = ""; listSearch = ""; renderCardList(); } };
  $("#btnDupes").onclick = () => showDupes(true);

  const sortSel = $("#sortSel");
  sortSel.value = listSort;
  sortSel.onchange = () => { listSort = sortSel.value; save(lsKey("sort"), listSort); renderCardList(); };

  $("#btnPractice").onclick = () => {
    const usable = filteredCards().filter(c => c.sv && c.es);
    showPracticeMenu(myCardsDeck(usable));
  };

  renderCardList();
  processQueue();
}

function updateAiStatus() {
  const s = view.querySelector("#aiStatus");
  if (!s) return;
  const pending = cards.filter(c => c.check?.status === "pending").length;
  if (!aiEnabled()) s.textContent = ktFree() ? "🔒 AI ingår i Basic" : "🤖 AI ej kopplad (⚙)";
  else if (!navigator.onLine) s.textContent = pending ? `📴 Offline – ${pending} väntar` : "📴 Offline";
  else s.textContent = pending ? `🤖 Kontrollerar ${pending}…` : "🤖 AI kopplad";
}

function refreshCardViews() {
  if (currentView === "mycards" && !editingId) renderCardList();
  else updateAiStatus();
}

function renderCardList() {
  const ul = $("#cardList");
  if (!ul) return;
  updateAiStatus();
  const list = filteredCards();
  $("#listCount").textContent = `${list.length} av ${cards.length} kort` + (listSearch.trim() ? ` · sökning ”${listSearch.trim()}”` : "");
  const bulk = view.querySelector("#btnAiAll");
  if (bulk) {
    bulk.classList.toggle("hidden", listFilter !== "noai" || !list.length);
    bulk.textContent = `🤖 Låt AI:n ta alla ${list.length}`;
    bulk.onclick = () => askAi(list);
  }
  const info = view.querySelector("#practiceInfo");
  const sub = view.querySelector("#practiceSub");
  if (sub) { const n = list.filter(c => c.sv && c.es).length; sub.textContent = n ? `${n} kort${listSearch.trim() || listFilter !== "all" || listCat !== "all" ? " – det du filtrerat fram" : ""}` : "Inga kort att öva än"; }
  if (info) {
    const usable = list.filter(c => c.sv && c.es);
    const due = srOn() ? dueItems(myCardsDeck(usable).items).length : 0;
    info.textContent = srOn() && due
      ? `📅 ${due} kort att repetera idag bland korten som visas i listan.`
      : (srOn() && usable.length ? "📅 Inga kort att repetera idag – du kan öva i förväg." : "Övningen använder korten som visas i listan just nu.");
  }
  ul.innerHTML = "";
  if (selIds) { const vis = new Set(list.map(c => c.id)); for (const id of [...selIds]) if (!vis.has(id)) selIds.delete(id); }
  ul.classList.toggle("selecting", !!selIds);
  drawSelBar(list);
  if (!list.length) {
    ul.append(el("li", "empty muted", !cards.length ? "Inga kort än. Skriv ett ord ovanför!"
      : listSearch.trim() ? `Inga kort innehåller ”${listSearch.trim()}”.` : "Inga kort matchar filtret."));
    return;
  }
  const q = searchNorm(listSearch);
  for (const c of list) {
    const row = c.id === editingId ? cardEditRow(c) : cardRow(c);
    if (c.id === justAdded) playClass(row, "row-new");
    // Markera sökordet i korten, som Ctrl+F (bara visuellt – sparas inte)
    if (q && c.id !== editingId) row.querySelectorAll(".cols .sv, .cols .es").forEach(x => markMatches(x, q));
    ul.append(row);
  }
}
// Listen längst ner i markeringsläget: hur många som är markerade och vad du kan göra med dem
function drawSelBar(list) {
  const sec = view.querySelector(".mycards");
  let bar = view.querySelector("#selBar");
  if (!selIds) { bar?.remove(); view.querySelector("#btnSelAll")?.classList.remove("on"); return; }
  view.querySelector("#btnSelAll")?.classList.add("on");
  if (!bar && sec) {
    bar = el("div", "sel-bar"); bar.id = "selBar";
    bar.setAttribute("role", "toolbar"); bar.setAttribute("aria-label", "Markerade kort");
    sec.append(bar);
    playClass(bar, "pop-in");
  }
  if (!bar) return;
  const chosen = () => cards.filter(c => selIds.has(c.id));
  const n = selIds.size, all = list.length > 0 && n === list.length;
  bar.innerHTML = "";
  const top = el("div", "sel-top");
  const cnt = el("b", "sel-count", `${n} av ${list.length} markerade`);
  const tg = el("button", "sel-link", all ? "Avmarkera alla" : "Markera alla"); tg.type = "button";
  tg.onclick = () => { selIds = all ? new Set() : new Set(list.map(c => c.id)); renderCardList(); };
  const done = el("button", "sel-done", "✕ Klar"); done.type = "button"; done.title = "Lämna markeringsläget";
  done.onclick = () => { selIds = null; renderCardList(); };
  top.append(cnt, tg, done);
  const acts = el("div", "sel-acts");
  const btn = (cls, html, title, fn) => { const b = el("button", "sel-act " + cls); b.type = "button"; b.innerHTML = html; b.title = title; b.disabled = !n; b.onclick = fn; acts.append(b); return b; };
  btn("del", "🗑<span>Ta bort</span>", "Lägg de markerade korten i papperskorgen", () => {
    const list2 = chosen();
    selIds = new Set();
    trashWithUndo(list2, renderCardList);
  });
  btn("prac", "▶<span>Öva</span>", "Öva bara de markerade korten", () => {
    const usable = chosen().filter(c => c.sv && c.es);
    if (!usable.length) { toast("Inga av de markerade korten går att öva än"); return; }
    selIds = null;
    showPracticeMenu(myCardsDeck(usable));
  });
  // Flytta till en kategori
  const catSel = el("select", "sel-pick"); catSel.disabled = !n;
  catSel.setAttribute("aria-label", "Flytta de markerade till en kategori");
  fillCatSelect(catSel, {});
  catSel.insertBefore(new Option("📁 Kategori…", ""), catSel.firstChild); catSel.value = "";
  catSel.onchange = () => {
    if (!catSel.value) return;
    const to = catSel.value === "none" ? null : catSel.value, list2 = chosen();
    list2.forEach(c => { c.cat = to; });
    saveCards();
    toast(`📁 ${list2.length} kort flyttade till ${to ? catLabel(to) : "Utan kategori"}`);
    renderCardList();
  };
  acts.append(catSel);
  // Lägg kopior i en kortlek
  if (typeof klDecks === "function" && klDecks().length) {
    const dSel = el("select", "sel-pick"); dSel.disabled = !n;
    dSel.setAttribute("aria-label", "Lägg de markerade i en kortlek");
    dSel.append(new Option("🗂️ Till kortlek…", ""));
    const decks = klDecks();
    for (const d of decks.filter(x => !x.parent)) {
      dSel.append(new Option(d.name, d.id));
      for (const sd of decks.filter(x => x.parent === d.id)) dSel.append(new Option("   › " + sd.name, sd.id));
    }
    dSel.onchange = () => {
      const id = dSel.value; if (!id) return;
      const list2 = chosen().filter(c => c.sv && c.es), kl = klCards();
      let added = 0;
      for (const c of list2) {
        if (kl.some(k => k.deck === id && k.src === c.id)) continue;
        kl.push({ id: klNewId(), src: c.id, deck: id, sv: c.sv, es: c.es, added: Date.now(), box: 0, seen: 0, right: 0, wrong: 0, lastSeen: 0 });
        added++;
      }
      saveKlCards(kl);
      const d = klDeck(id);
      toast(added ? `🗂️ ${added} kort tillagda i ${d?.name || "kortleken"}` + (added < list2.length ? ` (${list2.length - added} fanns redan)` : "") : `Korten finns redan i ${d?.name || "kortleken"}`);
      dSel.value = "";
    };
    acts.append(dSel);
  }
  bar.append(top, acts);
}

// ---------- Vy: papperskorgen ----------
function showTrash() {
  titleEl.textContent = "Papperskorg";
  goBack = showMyCards; reopen = showTrash;
  render("tpl-trash", "trash");
  const draw = () => {
    const tr = trashLoad().sort((a, b) => (b.trashedAt || 0) - (a.trashedAt || 0)), ul = $("#trList");
    $("#trInfo").textContent = tr.length
      ? `${tr.length} borttagna kort i ${cfg().name}. De ligger kvar här tills du tömmer papperskorgen – tryck ↩ för att få tillbaka ett kort.`
      : `Papperskorgen är tom. Kort du tar bort i ${cfg().name} hamnar här, så att du kan ångra dig.`;
    $("#trRestoreAll").disabled = $("#trEmpty").disabled = !tr.length;
    ul.innerHTML = "";
    tr.forEach((c, i) => {
      const li = el("li", "crd tr-row");
      li.style.setProperty("--i", Math.min(i, 20));
      const cols = el("div", "cols");
      cols.append(el("span", "sv", c.sv || "—"), el("span", "es", c.es || "—"));
      const acts = el("div", "tr-acts");
      const back = el("button", "btn-small good", "↩ Återställ"); back.type = "button";
      back.onclick = () => { restoreFromTrash([c.id]); li.classList.add("gone"); toast("↩ Kortet är tillbaka i Mina kort"); setTimeout(draw, 200); };
      const kill = el("button", "btn-small tr-kill", "✕"); kill.type = "button"; kill.title = "Radera för alltid";
      kill.onclick = () => {
        trashSave(trashLoad().filter(x => x.id !== c.id)); draw();
        undoSnack("Kortet är raderat för alltid", () => { trashSave([c, ...trashLoad().filter(x => x.id !== c.id)]); draw(); });
      };
      acts.append(back, kill);
      const when = el("small", "tr-when", "Borttaget " + (typeof dateLabel === "function" ? dateLabel(new Date(c.trashedAt || Date.now())) : new Date(c.trashedAt || Date.now()).toLocaleDateString("sv-SE")));
      li.append(cols, acts, when);
      ul.append(li);
    });
    if (!tr.length) { const e = el("li", "kl-empty tr-empty"); if (typeof mascotEl === "function") e.append(mascotEl("happy", "kl-empty-fig")); e.append(el("p", "", "Här är det tomt och fint! 🧹")); ul.append(e); }
  };
  $("#trRestoreAll").onclick = () => {
    const n = restoreFromTrash(trashLoad().map(c => c.id));
    toast(`↩ ${n} kort är tillbaka i Mina kort`); draw();
  };
  $("#trEmpty").onclick = async () => {
    const n = trashLoad().length;
    if (!n) return;
    const yes = await confirmDialog({ title: "Töm papperskorgen?", icon: "🗑️", danger: true, ok: `Radera ${n} kort`, cancel: "Avbryt",
      text: `${n} kort raderas för alltid. Det går inte att ångra.` });
    if (!yes) return;
    trashSave([]);
    toast("🧹 Papperskorgen är tömd");
    draw();
  };
  draw();
}

// Lägger <mark> runt varje träff i texten. Bryr sig inte om stora/små bokstäver eller accenter.
function markMatches(elem, q) {
  const tn = [...elem.childNodes].find(n => n.nodeType === 3 && n.nodeValue.trim());
  if (!tn || !q) return;
  const text = tn.nodeValue;
  let norm = "";
  const map = [];   // map[i] = position i originaltexten för tecken i i den normaliserade texten
  for (let i = 0; i < text.length; i++) {
    const n = stripAccents(text[i].toLowerCase());
    for (let k = 0; k < n.length; k++) { norm += n[k]; map.push(i); }
  }
  const parts = [];
  let from = 0, pos = norm.indexOf(q);
  if (pos < 0) return;
  while (pos >= 0) {
    const start = map[pos], end = map[pos + q.length - 1] + 1;
    if (start >= from) { parts.push(text.slice(from, start)); const m = document.createElement("mark"); m.className = "hl"; m.textContent = text.slice(start, end); parts.push(m); from = end; }
    pos = norm.indexOf(q, pos + q.length);
  }
  parts.push(text.slice(from));
  tn.replaceWith(...parts);
}

function cardRow(c) {
  const li = el("li", "crd");
  if (selIds) {
    // Markeringsläget: tryck på kortet för att markera/avmarkera det
    li.classList.add("sel-mode");
    const on = selIds.has(c.id);
    li.classList.toggle("sel-on", on);
    const box = el("span", "crd-sel"); box.setAttribute("aria-hidden", "true");
    box.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7"/></svg>`;
    li.append(box);
    li.setAttribute("role", "checkbox"); li.setAttribute("aria-checked", String(on)); li.tabIndex = 0;
    const toggle = () => {
      if (selIds.has(c.id)) selIds.delete(c.id); else selIds.add(c.id);
      const now = selIds.has(c.id);
      li.classList.toggle("sel-on", now); li.setAttribute("aria-checked", String(now));
      drawSelBar(filteredCards());
    };
    li.onclick = e => { if (!e.target.closest("a")) toggle(); };
    li.onkeydown = e => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); toggle(); } };
  }
  // Importläge från en kortlek: ＋ för att kopiera kortet dit
  if (typeof klPickButton === "function") { const pb = klPickButton(c); if (pb) { li.classList.add("pickable"); li.append(pb); } }
  if (isWarn(c)) li.classList.add("warn");
  else if (isKnown(c)) li.classList.add("known");

  const cols = el("div", "cols");
  const sv = el("span", "sv", c.sv || "—"), es = el("span", "es", c.es || "—");
  const tag = { ai: " 🤖", list: " 📗", lex: " 📖", mt: " 🌐" }[c.filledBy || "ai"];
  const tagTitle = { ai: "Översatt av AI", list: "Från appens ordbank", lex: "Från lexikon (Wiktionary)", mt: "Maskinöversatt (MyMemory)" }[c.filledBy || "ai"];
  const mk = () => { const t = el("small", "ai-tag", tag); t.title = tagTitle; return t; };
  if (c.filled === "sv") sv.append(mk());
  if (c.filled === "es") es.append(mk());
  cols.append(sv, es);

  const actions = el("div", "actions");
  const bSpeak = el("button", "", "🔊"); bSpeak.title = "Lyssna"; bSpeak.onclick = () => speak(c.es);
  const bEdit = el("button", "", "✏️"); bEdit.title = "Ändra"; bEdit.onclick = () => { editingId = c.id; renderCardList(); };
  const bMark = el("button", isWarn(c) ? "active" : "", "🟡");
  bMark.title = isWarn(c) ? "Ta bort gulmarkering" : "Gulmarkera";
  bMark.onclick = () => {
    const r = bMark.getBoundingClientRect();
    const on = toggleYellow(c); renderCardList();
    if (on) burst({ x: r.left + r.width / 2, y: r.top + r.height / 2 }, ["🟡", "✨"], 6);
  };
  const bTrash = el("button", "", "🗑"); bTrash.title = "Ta bort";
  bTrash.title = "Ta bort (hamnar i papperskorgen)";
  bTrash.onclick = () => trashWithUndo([c], renderCardList);
  const bAi = el("button", c.check?.status === "pending" ? "ai-busy" : "", "🤖");
  bAi.title = "Låt AI:n översätta och kontrollera kortet";
  bAi.onclick = () => askAi([c]);
  actions.append(bSpeak, bEdit, bAi, bMark, bTrash);

  // Hur långt kortet har kommit (en prick per nivå)
  li.style.setProperty("--lv", Math.min(MAX_BOX, c.box || 0) / MAX_BOX);
  const lv = el("span", "crd-lv");
  lv.title = `Nivå ${c.box || 0} av ${MAX_BOX}`;
  for (let k = 0; k < MAX_BOX; k++) lv.append(el("i", k < (c.box || 0) ? "on" : ""));
  const stats = el("div", "stats");
  stats.title = "Övad · kunde · kunde inte";
  stats.innerHTML = `<span>Övad <b>${c.seen}</b></span><span class="ok">✓ <b>${c.right}</b></span><span class="no">✗ <b>${c.wrong}</b></span>`;
  stats.prepend(lv);
  if (c.cat && catById(c.cat) && listCat === "all") stats.append(el("span", "cat-tag", "📁 " + catLabel(c.cat)));
  if (c.check?.status === "pending") stats.append(el("span", "pend", "⏳"));
  if (c.check?.status === "error") {
    const er = el("span", "ai-err", "⚠ AI-fel: " + (c.check.error || "okänt fel") + " – tryck 🤖 för att försöka igen");
    stats.append(er);
  }
  else if (c.check?.status === "ok") stats.append(el("span", "chk", "✔︎ kontrollerad"));

  li.append(cols, actions, stats);

  // Gul ruta med förslag
  if (isWarn(c)) {
    const box = el("div", "fix");
    const addFix = (side, value) => {
      const row = el("div", "fix-row");
      row.append(document.createTextNode("Menar du "), el("b", "", value), document.createTextNode("? "));
      const use = el("button", "btn-small good", "Använd");
      use.onclick = () => applyFix(c, side);
      row.append(use);
      box.append(row);
    };
    if (c.check?.svFix) addFix("sv", c.check.svFix);
    if (c.check?.esFix) addFix("es", c.check.esFix);
    if (c.check?.note) box.append(el("div", "note", c.check.note));
    const btns = el("div", "fix-row");
    if (c.sv && c.es) {
      const ok = el("button", "btn-small", "Det är rätt"); ok.onclick = () => markOk(c);
      btns.append(ok);
    }
    const ed = el("button", "btn-small", "Ändra själv"); ed.onclick = () => { editingId = c.id; renderCardList(); };
    btns.append(ed);
    box.append(btns);
    li.append(box);
  }
  return li;
}

function cardEditRow(c) {
  const li = el("li", "crd editing");
  const cols = el("div", "cols");
  const L = sideLabels();
  const sv = el("input"); sv.value = c.sv; sv.placeholder = L.sv; sv.lang = "sv";
  const es = el("input"); es.value = c.es; es.placeholder = L.es; es.lang = isLanguage() ? cfg().lang : "sv"; es.id = "editEs";
  cols.append(sv, es);
  const btns = el("div", "fix-row");
  const bSave = el("button", "btn-small good", "Spara");
  const bCancel = el("button", "btn-small", "Avbryt");
  const bDel = el("button", "btn-small bad", "🗑 Ta bort");
  bSave.onclick = () => {
    const newCat = catSel.value === "none" ? null : catSel.value;
    if ((c.cat || null) !== newCat) { c.cat = newCat; saveCards(); }
    const nsv = sv.value.trim(), nes = es.value.trim();
    if (nsv !== c.sv || nes !== c.es) {
      if (nsv !== c.sv && c.filled === "sv") c.filled = null;
      if (nes !== c.es && c.filled === "es") c.filled = null;
      c.sv = nsv; c.es = nes;
      c.check = { status: "pending" };
      saveCards();
    }
    editingId = null; renderCardList(); processQueue();
  };
  bCancel.onclick = () => { editingId = null; renderCardList(); };
  bDel.onclick = () => { editingId = null; trashWithUndo([c], renderCardList); };
  [sv, es].forEach(inp => inp.onkeydown = e => {
    if (e.key === "Enter") bSave.onclick();
    if (e.key === "Escape") bCancel.onclick();
  });
  btns.append(bSave, bCancel, bDel);
  const catRow = el("label", "fix-row edit-cat", "📁 ");
  const catSel = el("select");
  fillCatSelect(catSel, { value: c.cat && catById(c.cat) ? c.cat : "none" });
  catRow.append(catSel);
  li.append(cols, catRow, btns);
  setTimeout(() => sv.focus(), 0);
  return li;
}

function applyFix(c, side) {
  const fix = side === "sv" ? c.check.svFix : c.check.esFix;
  if (!fix) return;
  c[side] = fix;
  if (side === "sv") c.check.svFix = null; else c.check.esFix = null;
  if (!c.check.svFix && !c.check.esFix && c.sv && c.es) c.check = { status: "ok" };
  saveCards(); renderCardList();
}
function markOk(c) { c.check = { status: "ok" }; saveCards(); renderCardList(); }

// Gulmarkera för hand / ta bort gulmarkeringen. Returnerar true om kortet nu är gult.
function toggleYellow(c) {
  if (isWarn(c) && c.sv && c.es) {
    c.check = c.check?.manual ? (c.check.prev || { status: "ok" }) : { status: "ok" };
  } else if (!isWarn(c)) {
    c.check = { status: "warn", manual: true, note: "Gulmarkerad av dig.", prev: c.check };
  }
  saveCards();
  return isWarn(c);
}
function deleteCard(c) { trashCards([c]); }

// =====================================================================
//  Dubletter: AI:n föreslår par, du tar själv bort det du vill
// =====================================================================
async function aiFindDupes(list, c = cfg()) {
  const ai = aiConfig();
  return fetchJson(ai.url.replace(/\/+$/, ""), {
    method: "POST", headers: aiHeaders(ai),
    body: JSON.stringify({ mode: "dupes", cards: list, cfg: aiCfgPayload(c) })
  }, 90000);
}
const DUPE_BATCH = 400;
function pairKey(a, b) { return [a, b].sort().join("|"); }
function showDupes(doScan = false) {
  titleEl.textContent = "Dubletter";
  goBack = showMyCards; reopen = () => showDupes(false);
  render("tpl-dupes", "dupes");
  const info = $("#dupInfo"), listEl = $("#dupList"), btnScan = $("#btnDupScan");
  const stored = () => load(lsKey("dupes"), null) || { pairs: [], dismissed: {} };

  function draw() {
    const d = stored(), byId = new Map(cards.map(c => [c.id, c]));
    const pairs = (d.pairs || []).filter(p => byId.has(p.a) && byId.has(p.b) && !d.dismissed?.[pairKey(p.a, p.b)]);
    listEl.innerHTML = "";
    view.querySelector(".dup-head").classList.toggle("hidden", !pairs.length);
    if (!d.at) { info.textContent = "AI:n har inte letat efter dubletter än."; return; }
    info.textContent = pairs.length
      ? `AI:n tror att de här ${pairs.length === 1 ? "två korten är dubletter" : pairs.length + " paren är dubletter"}. Ta bort det kort du inte vill ha – eller tryck ”Inte dubletter”. Skannat ${dateLabel(new Date(d.at))} ${new Date(d.at).toTimeString().slice(0, 5)} (${d.count} kort).`
      : `🎉 Inga dubletter kvar bland dina ${cards.length} kort. Skannat ${dateLabel(new Date(d.at))} ${new Date(d.at).toTimeString().slice(0, 5)}.`;
    pairs.forEach((p, i) => {
      const row = el("div", "dup-row");
      row.style.setProperty("--i", i);
      const pair = el("div", "dup-pair");
      for (const id of [p.a, p.b]) {
        const c = byId.get(id), box = el("div", "dup-card");
        box.append(el("b", "", c.sv || "—"), el("span", "", c.es || "—"));
        const meta = el("small", "muted", `Övad ${c.seen || 0} · ✓ ${c.right || 0} · ✗ ${c.wrong || 0}` + (c.created ? ` · ${dateLabel(new Date(c.created))}` : ""));
        const del = el("button", "btn-small bad dup-del", "🗑 Ta bort");
        del.onclick = async () => {
          const yes = await confirmDialog({ title: "Ta bort kortet?", icon: "🗑️", danger: true, ok: "Ta bort", cancel: "Behåll",
            text: `”${c.sv} – ${c.es}” tas bort. Det andra kortet finns kvar.` });
          if (!yes) return;
          deleteCard(c);
          toast("🗑 Kortet är borttaget");
          draw();
        };
        box.append(meta, del);
        pair.append(box);
      }
      row.append(pair);
      const foot = el("div", "dup-foot");
      foot.append(el("small", "dup-reason", "🤖 " + (p.reason || "Liknar varandra")));
      const keep = el("button", "btn-small", "Inte dubletter");
      keep.title = "Behåll båda – visa inte paret igen";
      keep.onclick = () => { const d2 = stored(); d2.dismissed = d2.dismissed || {}; d2.dismissed[pairKey(p.a, p.b)] = 1; save(lsKey("dupes"), d2); draw(); };
      foot.append(keep);
      row.append(foot);
      listEl.append(row);
    });
  }

  async function scan() {
    if (!aiEnabled()) { info.textContent = ktFree() ? "🔒 Det här ingår i Basic." : "AI:n är inte kopplad – logga in eller fyll i AI-koppling under ⚙."; return; }
    if (!navigator.onLine) { info.textContent = "Du är offline – AI:n kan inte skanna just nu."; return; }
    const usable = cards.filter(c => c.sv || c.es);
    if (usable.length < 2) { info.textContent = "Du behöver minst två kort."; return; }
    btnScan.disabled = true; listEl.innerHTML = "";
    view.querySelector(".dup-head").classList.add("hidden");
    // Sorterat i bokstavsordning så att liknande kort hamnar i samma omgång
    const sorted = [...usable].sort((a, b) => searchNorm(a.sv || a.es).localeCompare(searchNorm(b.sv || b.es), "sv"));
    const idx = sorted.map(c => c.id);
    const found = new Map();
    // Exakt samma text (utan accenter, artiklar och skiljetecken) hittas direkt, utan AI
    const plain = s => searchNorm(s).replace(/^(att|en|ett|el|la|los|las|un|una|the|a|an|to|der|die|das|le|les|il)\s+/, "").replace(/[^\p{L}\p{N} ]/gu, "").trim();
    for (const side of ["sv", "es"]) {
      const seen = new Map();
      for (const c of sorted) {
        const k = plain(c[side]);
        if (!k) continue;
        if (seen.has(k)) found.set(pairKey(seen.get(k), c.id), { a: seen.get(k), b: c.id, reason: `Samma ${side === "sv" ? sideLabels().sv.toLowerCase() : sideLabels().es.toLowerCase()}` });
        else seen.set(k, c.id);
      }
    }
    try {
      for (let start = 0; start < sorted.length; start += DUPE_BATCH) {
        const part = sorted.slice(start, start + DUPE_BATCH);
        info.textContent = `🤖 AI:n letar efter dubletter bland ${usable.length} kort` + (sorted.length > DUPE_BATCH ? ` (del ${start / DUPE_BATCH + 1} av ${Math.ceil(sorted.length / DUPE_BATCH)})` : "") + "… det kan ta en halv minut.";
        const r = await aiFindDupes(part.map((c, i) => ({ i: start + i, f: c.sv || "", b: c.es || "" })));
        if (!alive(info)) return;
        for (const p of r.pairs || []) {
          const a = idx[p.a], b = idx[p.b];
          if (a && b && a !== b) found.set(pairKey(a, b), { a, b, reason: p.reason || "" });
        }
      }
      const d = stored();
      save(lsKey("dupes"), { at: Date.now(), count: usable.length, pairs: [...found.values()], dismissed: d.dismissed || {} });
    } catch (err) {
      if (!alive(info)) return;
      info.textContent = "⚠ AI:n kunde inte skanna: " + (err.message || err) + (found.size ? " – visar bara exakta dubletter." : "");
      if (found.size) save(lsKey("dupes"), { ...stored(), at: Date.now(), count: usable.length, pairs: [...found.values()] });
      btnScan.disabled = false;
      if (found.size) { const msg = info.textContent; draw(); info.textContent = msg; }
      return;
    }
    btnScan.disabled = false;
    draw();
    const n = view.querySelectorAll(".dup-row").length;
    toast(n ? `🤖 Hittade ${n} möjliga dubletter` : "🎉 Inga dubletter hittades");
  }
  btnScan.onclick = scan;
  draw();
  if (doScan === true || !stored().at) scan();
}

// Meddelanden visas ett i taget, i tur och ordning
const toastQueue = [];
let toastBusy = false;
function toast(text) {
  toastQueue.push(text);
  if (!toastBusy) nextToast();
}
// En ruta längst ner med en Ångra-knapp (t.ex. när ett kort hamnar i papperskorgen)
let undoEl = null, undoT = null;
function undoSnack(text, onUndo, ms = 6000) {
  undoEl?.remove(); clearTimeout(undoT);
  const s = el("div", "undo-snack"); s.setAttribute("role", "status");
  const b = el("button", "undo-btn", "↶ Ångra"); b.type = "button";
  s.append(el("span", "undo-tx", text), b);
  document.body.append(s); undoEl = s;
  sfx("delete");
  requestAnimationFrame(() => s.classList.add("show"));
  const hide = () => { s.classList.remove("show"); setTimeout(() => s.remove(), 250); if (undoEl === s) undoEl = null; };
  b.onclick = () => { clearTimeout(undoT); hide(); onUndo(); };
  undoT = setTimeout(hide, ms);
}
function nextToast() {
  const t = document.getElementById("toast");
  const text = toastQueue.shift();
  if (text === undefined) { toastBusy = false; return; }
  toastBusy = true;
  t.textContent = text;
  t.classList.add("show");
  setTimeout(() => { t.classList.remove("show"); setTimeout(nextToast, 250); }, 2000);
}

// Gör om Mina kort till en "lek" för övningarna
function myCardsDeck(list) {
  return {
    id: "mina", name: "Mina kort", back: showMyCards,
    refresh: () => myCardsDeck(list.filter(c => cards.includes(c))),
    items: list.map(c => ({
      id: c.id, sv: c.sv, es: c.es,
      isYellow: () => isWarn(c),
      toggleYellow: () => toggleYellow(c),
      yellowText: on => on ? "🟡 Gulmarkerad – finns under 🟡 Att rätta" : "Gulmarkeringen borttagen",
      remove: () => deleteCard(c),
      box: () => c.box,
      stat: () => ({ n: c.seen || 0, w: c.wrong || 0 }),
      last: () => c.lastSeen || 0,
      key: "c:" + c.id,
      due: () => stats.due?.["c:" + c.id] || 0,
      record: (ok, opt = {}) => {
        c.seen++; c.lastSeen = Date.now();
        if (ok) { c.right++; c.box = clampBox(c.box + 1); } else { c.wrong++; c.box = 0; }
        saveCards();
        return awardPractice("c:" + c.id, ok, c.box, opt);
      },
      touch: (ok, opt = {}) => awardPractice("c:" + c.id, ok, c.box, { ...opt, noBox: true }),
      lift: fixed => { if (fixed && c.wrong > 0) { c.wrong--; c.right++; } c.box = Math.max(c.box || 0, KNOW_BOX); saveCards(); }
    }))
  };
}
function builtinDeck(deck) {
  return {
    id: deck.id, name: deck.name, back: () => showDeck(deck.id),
    refresh: () => builtinDeck(deck),
    items: visibleWords(deck).map(([es, sv]) => ({
      id: deck.id + ":" + es, sv, es,
      // Gulmarkering av ett ord i en färdig lek: ordet kopieras till Mina kort som gult kort
      isYellow: () => cards.some(c => sameText(c.es, es) && isWarn(c)),
      toggleYellow: () => {
        let c = cards.find(x => sameText(x.es, es));
        if (!c) { c = newCard(sv, es); c.check = { status: "ok" }; cards.unshift(c); }
        return toggleYellow(c);
      },
      yellowText: on => on ? "🟡 Kopierad till Mina kort som gult kort" : "Gulmarkeringen borttagen i Mina kort",
      remove: () => hideWord(deck.id, es),
      box: () => getBox(deck.id, es),
      key: `d:${deck.id}:${es}`,
      due: () => stats.due?.[`d:${deck.id}:${es}`] || 0,
      record: (ok, opt = {}) => {
        setBox(deck.id, es, ok ? getBox(deck.id, es) + 1 : 0);
        return awardPractice(`d:${deck.id}:${es}`, ok, getBox(deck.id, es), opt);
      },
      touch: (ok, opt = {}) => awardPractice(`d:${deck.id}:${es}`, ok, getBox(deck.id, es), { ...opt, noBox: true }),
      lift: () => setBox(deck.id, es, Math.max(getBox(deck.id, es), KNOW_BOX))
    }))
  };
}

// =====================================================================
//  Hantera kategorier
// =====================================================================
function askName(question, current = "") {
  const n = prompt(question, current);
  return n && n.trim() ? n.trim().slice(0, 40) : null;
}
function cardsInCat(id) { return cards.filter(c => inCat(c, id)).length; }

function showCats() {
  titleEl.textContent = "Kategorier";
  goBack = showMyCards; reopen = showCats;
  render("tpl-cats", "cats");
  const ul = $("#catList");
  const row = (c, isSub) => {
    const li = el("li", isSub ? "cat-item sub" : "cat-item");
    li.append(el("span", "cat-name", (isSub ? "› " : "📁 ") + c.name), el("small", "muted", `${cardsInCat(c.id)} kort`));
    const btns = el("span", "cat-btns");
    if (!isSub) {
      const add = el("button", "btn-small", "＋ Underkategori");
      add.onclick = () => {
        const n = askName(`Namn på underkategorin i ${c.name}:`, `Kapitel ${subCats(c.id).length + 1}`);
        if (!n) return;
        cats.push({ id: newCatId(n), name: n, parent: c.id }); saveCats(); showCats();
      };
      btns.append(add);
    }
    const ren = el("button", "btn-small", "✏️"); ren.title = "Byt namn";
    ren.onclick = () => { const n = askName("Nytt namn:", c.name); if (n) { c.name = n; saveCats(); showCats(); } };
    const del = el("button", "btn-small", "🗑"); del.title = "Ta bort kategorin";
    del.onclick = () => {
      const n = cardsInCat(c.id);
      const what = isSub ? "" : " och dess underkategorier";
      if (!confirm(`Ta bort kategorin "${c.name}"${what}? Korten (${n} st) finns kvar, men utan kategori.`)) return;
      const ids = new Set([c.id, ...subCats(c.id).map(x => x.id)]);
      cards.forEach(card => { if (ids.has(card.cat)) card.cat = null; });
      cats = cats.filter(x => !ids.has(x.id));
      if (ids.has(listCat)) { listCat = "all"; save(lsKey("listCat"), listCat); }
      saveCats(); saveCards(); showCats();
    };
    btns.append(ren, del);
    li.append(btns);
    return li;
  };
  if (!mainCats().length) ul.append(el("li", "muted empty", "Inga kategorier än."));
  for (const m of mainCats()) {
    ul.append(row(m, false));
    for (const sc of subCats(m.id)) ul.append(row(sc, true));
  }
  $("#btnNewMainCat").onclick = () => {
    const n = askName("Namn på huvudkategorin (t.ex. en lärobok):");
    if (!n) return;
    cats.push({ id: newCatId(n), name: n, parent: null }); saveCats(); showCats();
  };
}

// =====================================================================
//  Importera flashcards från text
// =====================================================================
const MAX_IMPORT_CHARS = 60000;

// Enkla, vanliga ord som inte blir kort när AI:n inte är kopplad
const ES_STOP = new Set(("el la lo los las un una unos unas y e o u ni pero sino que de del a al en con por para sin " +
  "sobre entre hasta desde hacia según durante contra ante tras es son era eran fue fueron ser soy eres somos sido " +
  "estar está están estoy estás estamos estaba tener tiene tengo tienes tienen tenía ir va voy vas van iba hacer hace " +
  "hago hacen hizo hay haber ha he has han había poder puede puedo pueden podía querer quiere quiero decir dice dijo " +
  "muy más menos mucho mucha muchos muchas poco poca pocos pocas también tampoco ya no sí se me te le nos os les " +
  "su sus mi mis tu tus nuestro nuestra este esta estos estas ese esa esos esas eso esto aquel aquella aquí allí ahí " +
  "cuando como donde porque pues si yo tú él ella ellos ellas usted ustedes nosotros vosotros todo toda todos todas " +
  "otro otra otros otras cada mismo misma qué cómo cuál cuáles quién dónde cuándo cuánto bien mal bueno buena día " +
  "días casa año años vez veces hoy ayer mañana ahora siempre nunca entonces luego después antes algo nada alguien " +
  "nadie algún alguna ningún ninguna tan tanto cosa cosas gran grande grandes").split(" "));
const EN_STOP = new Set(("the and that this with from have has had was were are been being will would could should " +
  "they them their there then than what when where which while about into over under after before very also just " +
  "some more most much many such only other your yours ours mine these those here because").split(" "));
const SV_STOP = new Set(("och att det som en ett är var jag du han hon vi ni de den dem dig mig sig sin sitt sina " +
  "på i av för med till om har hade inte men så kan kunde ska skulle vill ville från eller när där här man hans " +
  "hennes deras vår vårt våra min mitt mina din ditt dina mycket också bara nu då efter under över vid än hur vad " +
  "vem vilken vilket vilka alla allt några någon något detta denna dessa blir blev vara varit finns fick får göra " +
  "gör gjorde kommer kom sedan redan även mer mest många lite dag dagar år").split(" "));

function localExtract(text) {
  // Ämnen och svenska texter: plocka svenska ord. Annars ord på målspråket.
  const isSv = !isLanguage() || (/[åäö]/i.test(text) && !/[ñ¿¡áéíóúßçèêàœ]/i.test(text));
  const stop = isSv ? SV_STOP : (cfg().lang === "es" ? ES_STOP : (cfg().lang === "en" ? EN_STOP : new Set()));
  const counts = new Map();
  for (const m of text.matchAll(/\p{L}+/gu)) {
    const w = m[0], lw = w.toLowerCase();
    if (lw.length < 4 || stop.has(lw)) continue;
    // Hoppa över troliga namn: stor bokstav mitt i en mening
    const pre = text.slice(0, m.index).replace(/[ \t]+$/, "");
    const sentenceStart = !pre.trim() || /[.!?¿¡:"«\n]$/.test(pre);
    if (/^\p{Lu}/u.test(w) && !sentenceStart) continue;
    counts.set(lw, (counts.get(lw) || 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)
    .slice(0, 30)
    .map(([w]) => isSv ? { sv: w, es: "", note: null } : { es: w, sv: "", note: null });
}

// Långa texter delas i bitar (AI:n ger högst 40 ord per anrop) – då kan en text ge hur många ord som helst
function splitForExtract(text, size = 2500) {
  const parts = [], paras = String(text).split(/\n\s*\n|\n/);
  let cur = "";
  const push = () => { if (cur.trim()) parts.push(cur.trim()); cur = ""; };
  for (let p of paras) {
    while (p.length > size) {           // ett jättelångt stycke delas vid meningsslut
      const cut = Math.max(p.lastIndexOf(". ", size), p.lastIndexOf("! ", size), p.lastIndexOf("? ", size), size / 2);
      if (cur) push();
      parts.push(p.slice(0, cut + 1).trim()); p = p.slice(cut + 1);
    }
    if (cur.length + p.length + 1 > size) push();
    cur += (cur ? "\n" : "") + p;
  }
  push();
  return parts;
}
async function aiExtractAll(text, onProgress) {
  const parts = splitForExtract(text);
  if (parts.length <= 1) return aiExtract(text);
  const out = new Array(parts.length);
  let next = 0, done = 0;
  await Promise.all(Array.from({ length: Math.min(3, parts.length) }, async () => {
    while (next < parts.length) { const k = next++; try { out[k] = await aiExtract(parts[k]); } catch (e) { console.warn("Del " + (k + 1), e); out[k] = []; } onProgress?.(++done, parts.length); }
  }));
  if (out.every(x => !x.length)) throw new Error("AI:n svarade inte");
  return out.flat();
}
async function aiExtract(text) {
  const ai = aiConfig(), url = ai.url;
  const known = cards.map(c => isLanguage() ? c.es : c.sv).filter(Boolean).slice(0, 400);
  const r = await fetchJson(url.replace(/\/+$/, ""), {
    method: "POST",
    headers: aiHeaders(ai),
    body: JSON.stringify({ mode: "extract", text, known, job: aiJob("import"), cfg: aiCfgPayload() })
  }, 90000);
  return Array.isArray(r.terms) ? r.terms : [];
}

// Översätter alla begrepp som saknar en sida (används utan AI), fyra åt gången
async function translateTerms(terms, onProgress) {
  const todo = terms.filter(t => !t.sv || !t.es);
  let done = 0, next = 0;
  async function worker() {
    while (next < todo.length) {
      const t = todo[next++];
      try {
        const r = t.es ? await freeTranslate(t.es, false) : await freeTranslate(t.sv, true);
        if (r) {
          if (t.es) { t.sv = r.text; t.filled = "sv"; } else { t.es = r.text; t.filled = "es"; }
          t.by = r.by;
        } else t.failed = true;
      } catch { t.failed = true; }
      onProgress?.(++done, todo.length);
    }
  }
  await Promise.all([worker(), worker(), worker(), worker()]);
}

function showImport() {
  // Import direkt till en kortlek (decks.js): korten hamnar bara i leken, inte i Mina kort
  const kd = typeof klDirectDeck === "function" ? klDirectDeck() : null;
  titleEl.textContent = kd ? "Importera till kortleken" : "Importera";
  goBack = kd ? () => showKlImport(kd.id) : showMyCards; reopen = showImport;
  render("tpl-import", "import");
  const ta = $("#importText"), count = $("#importCount"), status = $("#importStatus"), submit = $("#btnSubmitText");
  $("#importCat").textContent = kd ? `🗂️ Korten hamnar bara i kortleken ${kd.name} – inte i Mina kort.`
    : catForNew() ? `📁 Korten hamnar i: ${catLabel(catForNew())}` : "📁 Korten hamnar utan kategori (välj kategori i Mina kort).";
  ta.value = load(lsKey("importDraft"), "");
  const updateCount = () => {
    const n = ta.value.length;
    const list = n ? parseCardList(ta.value) : null;
    count.textContent = list ? `📋 Färdig kortlista: ${list.length} kort` + (list.rest?.length ? ` (${list.rest.length} rader går inte att dela upp)` : "") : n ? `${n} tecken` + (n > MAX_IMPORT_CHARS ? ` – bara de första ${MAX_IMPORT_CHARS} analyseras` : "") : "";
    // Ordlista som inte gick att dela upp: föreslå "ta med allt" i stället för AI:ns urval
    const box = $("#importAllRow");
    if (box) {
      const show = !list && n > 0 && aiEnabled();
      box.classList.toggle("hidden", !show);
      if (show && !box.dataset.touched) $("#importAll").checked = looksLikeWordList(ta.value);
    }
  };
  updateCount();
  ta.oninput = () => { save(lsKey("importDraft"), ta.value); save(lsKey("photoCheck"), null); updateCount(); };
  if ($("#importAll")) $("#importAll").onchange = () => { $("#importAllRow").dataset.touched = "1"; };
  $("#btnClearText").onclick = () => { ta.value = ""; save(lsKey("importDraft"), ""); updateCount(); status.textContent = ""; ta.focus(); };
  submit.onclick = async () => {
    const full = ta.value.trim();
    // En färdig kortlista ("spanska = svenska" per rad): lägg in den direkt, eller svep igenom den
    const list = parseCardList(full);
    if (list) {
      const seen = new Set(), have = kd ? klDeckCards(kd.id, false) : cards;
      const fresh = list.filter(t => {
        const k = (t.es + "|" + t.sv).toLowerCase();
        if (seen.has(k)) return false;
        seen.add(k);
        return !have.some(c => sameText(c.es, t.es) && sameText(c.sv, t.sv));
      });
      if (!fresh.length) { status.textContent = "Alla kort i listan finns redan."; return; }
      const rest = list.rest || [], restTx = rest.length ? ` ${rest.length} ${rest.length === 1 ? "rad" : "rader"} gick inte att dela upp – de ligger kvar i textrutan så att du kan rätta dem.` : "";
      const all = await confirmDialog({ title: `En färdig kortlista med ${fresh.length} kort`, icon: "📋",
        text: (list.length > fresh.length ? `${list.length - fresh.length} fanns redan och hoppas över. ` : "") + "Vill du lägga till alla direkt, eller svepa igenom dem och välja själv?" + restTx,
        ok: "Lägg till alla", cancel: "Välj själv" });
      save(lsKey("importDraft"), rest.join("\n"));
      if (!all) return runSwipe(fresh, false, "");
      const n = addCardList(fresh, kd);
      // Från foto: kontrollera att alla begrepp som AI:n räknade i bilden nu finns bland korten
      const pc = load(lsKey("photoCheck"), null);
      if (pc && pc.total) {
        save(lsKey("photoCheck"), null);
        const pool = kd ? klDeckCards(kd.id, false) : cards;
        const there = list.filter(t => pool.some(c => sameText(c.es, t.es) || sameText(c.sv, t.sv))).length;
        const all = Math.min(there, pc.total) >= pc.total;
        setTimeout(() => toast(all ? `✅ Alla ${pc.total} begrepp från bilden finns nu ${kd ? "i " + kd.name : "i Mina kort"}` : `⚠ ${Math.min(there, pc.total)} av ${pc.total} begrepp från bilden finns bland korten – jämför med bilden`), 1400);
      }
      toast(`📋 ${n} kort lades till` + (kd ? ` i ${kd.name}` : ""));
      sfx("add");
      if (rest.length && alive(ta)) { ta.value = rest.join("\n"); updateCount(); status.textContent = `✅ ${n} kort lades till. Raderna här under gick inte att dela upp – skriv dem som "ord = översättning" och tryck igen.`; return; }
      return kd ? showKlImport(kd.id) : showMyCards();
    }
    const text = full.slice(0, MAX_IMPORT_CHARS);
    if (!text) { status.textContent = "Klistra in en text först."; ta.focus(); return; }
    submit.disabled = true;
    // En ny import, om inte texten just lästes av från en bild (då hör de ihop)
    if (!KT_JOBS.import?.scan) aiJob("import", true); else KT_JOBS.import.scan = false;
    let terms = [], usedAi = false, notice = "";
    try {
      const listAll = !!$("#importAll")?.checked;
      if (aiEnabled() && navigator.onLine && listAll) {
        status.textContent = "📋 AI:n gör kort av varje rad i listan…";
        try { terms = await aiListAll(text, (d, n) => { if (n > 1) status.textContent = `📋 AI:n gör kort av varje rad i listan… ${d} / ${n}`; }); usedAi = true; }
        catch (e) { console.warn("Ordlistan misslyckades:", e); notice = e.code === "limit" ? e.message + " " : "AI:n svarade inte, så ett enklare urval användes. "; terms = localExtract(text); }
      } else if (aiEnabled() && navigator.onLine) {
        status.textContent = "🤖 AI:n analyserar texten… det kan ta en halv minut.";
        try { terms = await aiExtractAll(text, (d, n) => { status.textContent = `🤖 AI:n analyserar texten… del ${d} av ${n} klar`; }); usedAi = true; }
        catch (e) {
          console.warn("Textanalys misslyckades:", e);
          notice = e.code === "limit" ? e.message + " " : "AI:n svarade inte, så ett enklare urval användes. ";
          terms = localExtract(text);
        }
      } else {
        notice = "Utan AI blir urvalet enklare. ";
        terms = localExtract(text);
      }
    } finally { submit.disabled = false; }

    if (terms.heads?.length) notice += `Rubriker som inte blev kort: ${terms.heads.slice(0, 6).join(", ")}${terms.heads.length > 6 ? " …" : ""}. `;
    // Ta bort dubbletter och ord som redan finns i Mina kort (eller i kortleken man importerar till)
    const seen = new Set(), have = kd ? klDeckCards(kd.id, false) : cards;
    let had = 0;
    terms = terms.filter(t => {
      const k = [t.es, t.sv].map(x => (x || "").trim().toLowerCase()).join("|");   // samma ord med annan betydelse är ett eget kort
      if (k === "|" || seen.has(k)) return false;
      seen.add(k);
      const dup = have.some(c => (t.es && sameText(c.es, t.es)) || (t.sv && sameText(c.sv, t.sv)));
      if (dup) had++;
      return !dup;
    });
    if (had) notice += `${had} ${had === 1 ? "ord" : "ord"} fanns redan och visas inte. `;
    if (!terms.length) { status.textContent = notice + "Hittade inga nya begrepp i texten."; return; }
    if (!usedAi && isLanguage() && terms.some(t => !t.sv || !t.es)) {
      submit.disabled = true;
      status.textContent = `Översätter ${terms.length} ord…`;
      await translateTerms(terms, (d, n) => { status.textContent = `Översätter orden… ${d} / ${n}`; });
      submit.disabled = false;
      notice = "Utan AI blir urvalet enklare. ";
    }
    runSwipe(terms, usedAi, notice);
  };
}

// Färdiga kortlistor läses in direkt – utan AI och utan gräns. Avgränsare: " = ", tabb, " – ", " - ", " → ", ": ".
// Punkt- och nummerlistor, rubriker ("Kapitel 4", "Glosor:") och rader som fortsätter en lång förklaring hanteras.
// Vilken sida som är vilken avgörs för hela listan: för språk där svenskan står, för ämnen är begreppet den kortare sidan.
// Ger en lista (med .rest = rader som inte gick att dela upp) eller null om texten inte ser ut som en lista.
// Är raden bara en rubrik? "Tema 3" är det, men "tema - ämne" är ett ord med översättning.
const LIST_COLS = /^(ord|orden|glos(a|or)|begrepp|spanska|engelska|tyska|franska|italienska|portugisiska)\s*[-–—=]\s*(svenska|betydelse|översättning|förklaring|definition)$/i;
function listIsHead(l) { return LIST_CHAP.test(l) || LIST_COLS.test(l) || (LIST_HEAD.test(l) && !/\S(\s+-{1,2}>?\s+|\t+|\s*[→⇒]\s*)\S/.test(l)); }
const LIST_SEPS = [/^(.+?)\s+=\s+(.+)$/, /^([^\t]+)\t+(.+)$/, /^(.+?)\s+[–—]\s+(.+)$/, /^(.+?)\s+-{1,2}>?\s+(.+)$/, /^(.+?)\s*[→⇒]\s*(.+)$/, /^([^:]{1,60}?):\s+(.+)$/];
const LIST_HEAD = /^(kapitel|kap\.?|avsnitt|lektion|glosor|glosa|ordlista|ord|begrepp|vocabulario|vocabulary|vokabeln|vocabulaire|unidad|cap[ií]tulo|unit|chapter|lecci[oó]n|tema|sida|s\.)\b[^:–—=]{0,30}:?$/i;
const LIST_CHAP = /^(kapitel|kap\.?|avsnitt|lektion|unidad|cap[ií]tulo|unit|chapter|lecci[oó]n|kapitel|lektion|einheit|unit[àa]|unidade|chapitre|le[cç]on)\s*\d+[a-z]?\b/i;
// Vanliga underrubriker i glosor ("Verb", "Substantiv", "Fraser" …) – med eller utan kolon
const LIST_SUBHEAD = /^(verb|verben|substantiv|adjektiv|adverb|pronomen|prepositioner|konjunktioner|räkneord|fraser|uttryck|meningar|övrigt|övriga ord|extra|extraord|nyckelord|begrepp|glosor|ord|ordlista|vocabulario|verbos|sustantivos|adjetivos|expresiones|frases|presens|preteritum|imperfekt|perfekt|futurum|imperativ|grammatik|tema|repetition|läxa|läxglosor|veckans ord|veckans glosor)\s*:?$/i;
function listSwedishScore(t) {
  t = " " + t.toLowerCase() + " ";
  return (t.match(/[åäö]/g) || []).length * 2 + (t.match(/ (att|en|ett|och|är|det|som|för|på|med|av|till|inte|jag|du|vi|de|min|din|man|om) /g) || []).length;
}
function listTargetScore(t, lang) {
  t = " " + t.toLowerCase() + " ";
  const R = {
    es: [/[ñáéíóú¿¡]/g, / (el|la|los|las|un|una|unos|unas|de|del|que|y|es|por|para|con) /g],
    de: [/[ßü]/g, / (der|die|das|ein|eine|und|ist|nicht|zu|mit|sich) /g],
    fr: [/[éèêàçùœ]/g, / (le|la|les|un|une|des|et|est|du|pour|avec|ne|pas) /g],
    it: [/[àèìòù]/g, / (il|lo|la|gli|le|un|una|e|di|che|per|con|non) /g],
    pt: [/[ãõçâêô]/g, / (o|os|as|um|uma|de|do|da|e|que|com|não|para) /g],
    en: [/(?!)/g, / (the|a|an|to|is|and|of|with|not|it) /g]
  }[lang] || [/(?!)/g, /(?!)/g];
  return (t.match(R[0]) || []).length * 2 + (t.match(R[1]) || []).length;
}
// Frågeformat från glosövningar (t.ex. Glosor.eu): "Vad heter enligt på spanska? según".
// "på svenska" betyder att frågan är på målspråket och svaret på svenska. Svar som fortsätter
// på nästa rad slås ihop; rubriker, instruktioner och sidfötter hoppas över.
const QUIZ_RE = /^(?:\d+[.)]\s*)?(?:vad|hur)\s+(?:heter|säger man|betyder|blir|översätts)\s+(.+?)\s+(?:på|till)\s+([a-zåäöé]+)\s*\?\s*(?:\(\s*\d+\s*ord\s*\))?\s*(.*)$/i;
function parseQuizList(text, c = cfg()) {
  const lines = String(text || "").split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const hits = lines.filter(l => QUIZ_RE.test(l)).length;
  if (hits < 3 || hits < lines.length * .4) return null;
  const seen = new Map(); lines.forEach(l => seen.set(l, (seen.get(l) || 0) + 1));
  const items = []; let cur = null;
  for (const l of lines) {
    const m = l.match(QUIZ_RE);
    if (m) { cur = { q: m[1].trim(), toSv: /^svenska$/i.test(m[2]), a: m[3].replace(/^\t+/, "").trim(), extra: [] }; items.push(cur); continue; }
    // Svaret fortsätter på nästa rad: kort, börjar med liten bokstav, inte en sidfot eller rubrik som upprepas
    if (cur && l.length <= 50 && !/\t/.test(l) && seen.get(l) < 2 && /^[\p{Ll}¿¡(]/u.test(l) && !/^https?:|\d+\/\d+$/.test(l)) cur.extra.push(l);
  }
  const lang = isLanguage(c);
  const terms = items.map(it => {
    let a = it.a;
    if (it.extra.length) {
      const e = it.extra.join(" ");
      // Den del som slutar med komma eller ett litet ord ("muchas veces, a") kommer först
      a = !a ? e : (/[,]$|\s(a|de|del|por|lo|la|el|en|y|o|que|con|sin|al)$/i.test(e) ? e + " " + a : a + " " + e);
    }
    a = a.replace(/\s+/g, " ").trim();
    let es = it.toSv ? it.q : a, sv = it.toSv ? a : it.q;
    // Ibland är frågan felvänd i källan ("Vad heter antes på spanska? förr") – vänd tillbaka
    const strip = x => x.replace(/[()]/g, " ");
    if (lang && es && sv && ((listSwedishScore(strip(es)) > listTargetScore(strip(es), c.lang) && listTargetScore(strip(sv), c.lang) > listSwedishScore(strip(sv)))
      || (/[åäö]/i.test(es) && !/[åäö]/i.test(sv) && c.lang !== "de"))) [es, sv] = [sv, es];
    return { es, sv, note: null };
  }).filter(t => t.es || t.sv);
  terms.rest = [];
  terms.quiz = true;
  return terms.length >= 3 ? terms : null;
}
function parseCardList(text, c = cfg()) {
  const quiz = parseQuizList(text, c);
  if (quiz) return quiz;
  const lines = String(text || "").split(/\r?\n/).map(l => l.trim()).filter(l => l && !/^(#|\/\/)/.test(l));
  if (lines.length < 3) return null;
  const pairs = [], rest = [], heads = [];
  for (let l of lines) {
    l = l.replace(/^(?:[-•*·▪◦]\s+|\(?\d{1,3}[.)]\s+)/, "").trim();
    if (!l || /^\[.*\]$/.test(l)) continue;
    if (listIsHead(l)) { heads.push(l); continue; }
    let m = null;
    for (const re of LIST_SEPS) { m = l.match(re); if (m) break; }
    if (m && m[1].trim() && m[2].trim()) { pairs.push([m[1].trim(), m[2].trim()]); continue; }
    // En lång förklaring som fortsätter på nästa rad (börjar med liten bokstav)
    const last = pairs[pairs.length - 1];
    if (last && /^[\p{Ll}(,]/u.test(l) && !rest.length && last[1].length > 25) { last[1] += " " + l; continue; }
    // En ensam rubrik mitt i listan ("Verb", "Adjektiv:") – inte ett ord som saknar översättning
    if (LIST_SUBHEAD.test(l) || (/^[\p{Lu}][\p{L}&/ -]{0,24}:$/u.test(l) && l.split(/\s+/).length <= 3)) { heads.push(l); continue; }
    rest.push(l);
  }
  if (pairs.length < 3 || pairs.length < (pairs.length + rest.length) * 0.6) return null;
  let swap = false;
  if (isLanguage(c)) {
    // Varje rad har en röst, så att en enda rad med många accenter inte vänder hela listan
    let vote = 0, sum = 0;
    for (const [x, y] of pairs) { const d = listSwedishScore(x) - listTargetScore(x, c.lang) - listSwedishScore(y) + listTargetScore(y, c.lang); vote += Math.sign(d); sum += d; }
    swap = vote ? vote > 0 : sum > 0;                       // vänster sida ser mer svensk ut → svenska står först
  } else {
    const avg = i => pairs.reduce((n, p) => n + p[i].length, 0) / pairs.length;
    swap = avg(0) <= avg(1);            // ämne: begreppet (sv) är oftast den kortare sidan
  }
  const terms = pairs.map(([x, y]) => swap ? { es: y, sv: x, note: null } : { es: x, sv: y, note: null });
  terms.rest = rest; terms.heads = heads;   // heads = rubriker, visas efter importen
  return terms;
}
// Ser texten ut som en ordlista (många korta rader), fast den inte gick att dela upp?
function looksLikeWordList(text) {
  const lines = String(text || "").split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  if (lines.length < 8) return false;
  const short = lines.filter(l => l.length <= 70).length;
  return short >= lines.length * 0.75;
}
// AI:n gör kort av VARJE rad i en ordlista (inget urval). Texten delas i bitar så att svaren får plats.
// Är två rader/ord i praktiken samma text? Används för att se vilken rad ett kort hör till.
const listBare = s => String(s || "").toLowerCase().normalize("NFC").replace(/[^\p{L}\d]+/gu, " ").trim();
function listNear(t, line) {
  const L = listBare(line), ws = L.split(" ").filter(w => w.length > 2);
  return [t.es, t.sv].some(x => {
    const b = listBare(x); if (!b) return false;
    if ((" " + L + " ").includes(" " + b + " ") || (b.length > 3 && (" " + b + " ").includes(" " + L + " "))) return true;
    return b.split(" ").some(w => w.length > 3 && ws.some(v => v.length > 3 && v.slice(0, 4) === w.slice(0, 4)));   // hablaba → hablar
  });
}
// En rad som AI:n inte klarade blir ett kort som den står. Den andra sidan fylls i av kontrollen, eller av eleven.
// D = språklistorna (ibLangDicts), så att ett ensamt ord utan å, ä eller ö ("hund") hamnar på rätt sida.
function listRowCard(line, c = cfg(), D = null) {
  const l = line.replace(/^(?:[-•*·▪◦]\s+|\(?\d{1,3}[.)]\s+)/, "").trim();
  let m = null; for (const re of LIST_SEPS) { m = l.match(re); if (m) break; }
  const swe = x => {
    const a = listSwedishScore(x) - listTargetScore(x, c.lang); if (a || !D?.sv || !D[c.lang]) return a > 0;
    const w = x.toLowerCase().match(/\p{L}+/gu) || [], n = S => w.filter(t => S.has(t)).length; return n(D.sv) > n(D[c.lang]);
  };
  if (!isLanguage(c)) return m ? { sv: m[1].trim(), es: m[2].trim(), note: null } : { sv: l, es: "", note: null };
  if (m) return swe(m[1]) && !swe(m[2]) ? { sv: m[1].trim(), es: m[2].trim(), note: null } : { es: m[1].trim(), sv: m[2].trim(), note: null };
  return swe(l) ? { sv: l, es: "", note: null } : { es: l, sv: "", note: null };
}
const listDicts = async () => typeof ibLangDicts === "function" && isLanguage() ? ibLangDicts() : null;
// Gör kort av varje rad. Raderna är numrerade, så appen vet precis vilka som blev kort. De som saknas frågas en gång till
// (i Premium svarar Sonnet då), och det som ändå saknas blir kort som det står. Inget försvinner utan att det syns.
// page: hela sidan, så att AI:n ser vad som är rubriker. Svaret har heads = raderna som var rubriker och inte blev kort.
async function aiListAll(text, onProgress, page = "") {
  const c = cfg(), lang = isLanguage(c), ai = aiConfig();
  const lines = String(text).split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const per = lang ? 30 : 14, L = lang ? langInfo(c).name : "";
  const fmt = lang
    ? `{"terms":[{"n":1,"es":"ordet på ${L.toLowerCase()} i ordboksform","sv":"svensk översättning"}],"skip":[]}`
    : `{"terms":[{"n":1,"sv":"begreppet","es":"kort förklaring på svenska, max 25 ord, utan begreppet självt"}],"skip":[]}`;
  const ask = (ids, all) => `Det här är en avskriven ordlista${lang ? ` (${L} och svenska)` : ` i ämnet ${c.name}`}. Varje rad har ett nummer. Gör ett kort av VARJE rad – hoppa inte över någon, även om ordet är lätt eller vanligt, och hitta inte på nya. "n" är radens nummer. Har en rad flera olika ord: ett kort per ord, med samma n. Behåll ordningen. ${lang ? "Saknas översättningen, skriv den." : "Står förklaringen i listan, använd den (förkorta om den är lång). Saknas den, skriv en."} ${all ? 'Alla raderna är ord som ska bli kort. Låt "skip" vara tom.' : `Enda undantaget: rader som bara är sidans eller en grupps rubrik, kapitel, vecka, sidnummer, datum eller namnet på ett språk eller ämne. Skriv deras nummer i "skip". Ett vanligt ord som bara saknar ${lang ? "översättning" : "förklaring"} är ingen rubrik. Står raden med liten bokstav eller artikel precis som orden runt omkring är den ett ord. Är du osäker, gör ett kort.`} Svara BARA med JSON, ingen annan text:\n${fmt}\n\nListan:\n${ids.map(i => `${i + 1}. ${lines[i]}`).join("\n")}${page ? `\n\nSå här ser hela sidan ut (bara för att du ska se vad som är rubriker, gör inga kort av den):\n${page}` : ""}`;
  const got = lines.map(() => []), heads = new Set();
  let done = 0, total = 0;
  const run = async (idx, all) => {
    const parts = []; for (let i = 0; i < idx.length; i += per) parts.push(idx.slice(i, i + per));
    total += parts.length; let next = 0, err = null, fine = 0;
    await Promise.all(Array.from({ length: Math.min(3, parts.length) }, async () => {
      while (next < parts.length) {
        const ids = parts[next++], own = new Set(ids);
        try {
          const r = await fetchJson(ai.url.replace(/\/+$/, ""), { method: "POST", headers: aiHeaders(ai),
            body: JSON.stringify({ mode: "chat", messages: [{ role: "user", content: ask(ids, all) }], cfg: aiCfgPayload(), name: mascotName(), web: false, sort: true, ...(all ? { check: true } : {}), job: aiJob("import") }) }, 90000);
          const m = String(r?.text || "").match(/\{[\s\S]*\}/), d = m ? JSON.parse(m[0]) : {};
          for (const t of Array.isArray(d.terms) ? d.terms : []) {
            if (!t || !(t.es || t.sv)) continue;
            const card = { es: String(t.es || "").trim(), sv: String(t.sv || "").trim(), note: null }, n = Number(t.n) - 1;
            // Rätt rad är den som liknar kortet. Numret gäller bara om texten inte hör till en annan rad.
            const at = own.has(n) && listNear(card, lines[n]) ? n : ids.find(i => listNear(card, lines[i])) ?? (own.has(n) && !(page && listNear(card, page)) ? n : -1);
            if (at >= 0 && !got[at].some(x => sameText(x.es, card.es) && sameText(x.sv, card.sv))) got[at].push(card);
          }
          // Rubriker: aldrig en rad med liten bokstav, den är ett ord
          if (!all) for (const x of Array.isArray(d.skip) ? d.skip : []) { const n = Number(x) - 1; if (own.has(n) && !got[n].length && !/^\p{Ll}/u.test(lines[n])) heads.add(n); }
          fine++;
        } catch (e) { console.warn("Ordlistan", e); err = err || e; }
        onProgress?.(++done, total);
      }
    }));
    if (!fine && err) throw err;
  };
  const left = () => lines.map((_, i) => i).filter(i => !got[i].length && !heads.has(i));
  if (lines.length) await run(lines.map((_, i) => i), false);
  const again = left().length;
  if (again) try { await run(left(), true); } catch (e) { console.warn("Raderna som saknades", e); }
  const raw = left(), D = raw.length ? await listDicts() : null; raw.forEach(i => got[i].push(listRowCard(lines[i], c, D)));
  return Object.assign(got.flat(), { heads: [...heads].sort((x, y) => x - y).map(i => lines[i]), again, raw: raw.length });
}
function addCardList(terms, kd) {
  let n = 0;
  for (const t of terms) {
    if (kd) { klAddDirect(kd.id, t.sv, t.es); n++; continue; }
    const c = newCard(t.sv, t.es); c.cat = catForNew();
    c.check = { status: "ok", byAi: false }; c.filledBy = "list";
    cards.push(c); n++;
    if (typeof klAddFromImport === "function") klAddFromImport(c);
  }
  if (!kd) saveCards();
  return n;
}

function runSwipe(terms, usedAi, notice) {
  const kd = typeof klDirectDeck === "function" ? klDirectDeck() : null;   // import direkt till en kortlek
  titleEl.textContent = kd ? `Välj kort till ${kd.name}` : "Välj kort";
  goBack = showImport; reopen = showImport;
  render("tpl-swipe", "swipe");
  const stack = $("#swipeStack"), info = $("#swipeInfo");
  const history = [];        // för ångra: { cardId } eller { cardId: null }
  let index = 0, added = 0, busy = false;

  function makeCard(t) {
    const L = sideLabels(), lang = isLanguage();
    // Språk: målspråket stort överst. Ämnen: begreppet stort, förklaringen under.
    const top = lang ? "es" : "sv", bottom = lang ? "sv" : "es";
    const missing = lang ? "ingen översättning hittades" : "ingen förklaring än – AI:n kan skriva en";
    const c = el("div", "swipe-card");
    c.append(el("div", "stamp yes", "LÄGG TILL"), el("div", "stamp no", "HOPPA ÖVER"));
    const topEl = el("div", "sc-es", t[top] || missing), botEl = el("div", "sc-sv", t[bottom] || missing);
    c.append(el("small", "lang-tag", L[top]), topEl, el("small", "lang-tag2", L[bottom]), botEl);
    if (!t[top]) topEl.classList.add("muted");
    if (!t[bottom]) botEl.classList.add("muted");
    if ((t[bottom] || "").length > 40) botEl.classList.add("long");
    const tag = { lex: " 📖", mt: " 🌐" }[t.by] || "";
    if (tag && t.filled) (t.filled === top ? topEl : botEl).append(el("small", "ai-tag", tag));
    if (t.note) c.append(el("div", "sc-note", t.note));
    if (t.es && lang) {
      const b = el("button", "sc-speak", "🔊");
      b.onpointerdown = e => e.stopPropagation();
      b.onclick = e => { e.stopPropagation(); speak(t.es); };
      c.append(b);
    }
    return c;
  }

  function show() {
    stack.innerHTML = "";
    if (index >= terms.length) return finish();
    if (terms[index + 1]) stack.append(Object.assign(makeCard(terms[index + 1]), { className: "swipe-card behind" }));
    const top = makeCard(terms[index]);
    stack.append(top);
    attachDrag(top);
    info.textContent = (index === 0 && notice ? notice : "") + `${index + 1} / ${terms.length} · ${added} tillagda`;
    $("#btnSwipeUndo").disabled = history.length === 0;
  }

  function decide(add) {
    if (busy || index >= terms.length) return;
    busy = true;
    const top = stack.querySelector(".swipe-card:not(.behind)");
    sfx(add ? "add" : "flip");
    if (top) {
      top.style.transition = "transform .25s ease-out, opacity .25s";
      top.style.transform = `translateX(${add ? 140 : -140}%) rotate(${add ? 25 : -25}deg)`;
      top.style.opacity = "0";
    }
    setTimeout(() => {
      const t = terms[index];
      if (add && kd) {
        // Bara i kortleken – fattas en sida fylls den i efteråt
        const klId = klAddDirect(kd.id, t.sv, t.es);
        if (!t.sv || !t.es) klFillLater(klId);
        history.push({ cardId: null, klId }); added++;
        burst(stack, ["💚", "✨", "⭐", "💛"], 10);
      } else if (add) {
        const c = newCard(t.sv, t.es); c.cat = catForNew();
        if (usedAi && t.sv && t.es) { c.check = { status: "ok", byAi: true }; c.filledBy = "ai"; }
        else if (t.sv && t.es) { c.check = { status: "unchecked" }; c.filled = t.filled || null; c.filledBy = t.by || null; }
        cards.unshift(c); saveCards();
        // Kom importen från en kortleks anteckningar? Då hamnar en kopia i kortleken också
        const klId = typeof klAddFromImport === "function" ? klAddFromImport(c) : null;
        history.push({ cardId: c.id, klId }); added++;
        burst(stack, ["💚", "✨", "⭐", "💛"], 10);
      } else history.push({ cardId: null });
      index++; busy = false;
      show();
      if (add) processQueue();
    }, top ? 250 : 0);
  }

  function undo() {
    if (busy || !history.length) return;
    const h = history.pop();
    if (h.cardId) { cards = cards.filter(c => c.id !== h.cardId); saveCards(); added--; }
    else if (h.klId && kd) added--;
    if (h.klId && typeof klCards === "function") saveKlCards(klCards().filter(c => c.id !== h.klId));
    index--;
    show();
  }

  function attachDrag(card) {
    let startX = 0, startY = 0, dx = 0, dy = 0, dragging = false;
    const yes = card.querySelector(".stamp.yes"), no = card.querySelector(".stamp.no");
    card.onpointerdown = e => {
      dragging = true; startX = e.clientX; startY = e.clientY; dx = dy = 0;
      card.setPointerCapture(e.pointerId);
      card.style.transition = "none";
    };
    card.onpointermove = e => {
      if (!dragging) return;
      dx = e.clientX - startX; dy = e.clientY - startY;
      card.style.transform = `translate(${dx}px, ${dy * 0.3}px) rotate(${dx / 15}deg)`;
      yes.style.opacity = Math.max(0, Math.min(1, dx / 100));
      no.style.opacity = Math.max(0, Math.min(1, -dx / 100));
    };
    const end = () => {
      if (!dragging) return;
      dragging = false;
      if (dx > 100) decide(true);
      else if (dx < -100) decide(false);
      else {
        card.style.transition = "transform .2s";
        card.style.transform = "";
        yes.style.opacity = 0; no.style.opacity = 0;
      }
    };
    card.onpointerup = end;
    card.onpointercancel = end;
  }

  function finish() {
    render("tpl-swipe-done", "swipe-done");
    goBack = kd ? () => showKortlek(kd.id) : showMyCards;
    $("#swipeDoneTitle").textContent = added ? `${added} nya kort!` : "Inga kort tillagda";
    $("#swipeDoneText").textContent = added
      ? `Du valde ${added} av ${terms.length} begrepp. De finns nu ${kd ? `i kortleken ${kd.name}` : "i Mina kort"}.`
      : "Du hoppade över alla begrepp.";
    if (kd) $("#btnToMyCards").textContent = "Till kortleken";
    $("#btnToMyCards").onclick = kd ? () => showKortlek(kd.id) : showMyCards;
    $("#btnImportMore").onclick = () => { save(lsKey("importDraft"), ""); showImport(); };
    processQueue();
  }

  $("#btnSwipeYes").onclick = () => decide(true);
  $("#btnSwipeNo").onclick = () => decide(false);
  $("#btnSwipeUndo").onclick = undo;
  document.onkeydown = e => {
    if (e.key === "ArrowRight") decide(true);
    else if (e.key === "ArrowLeft") decide(false);
    else if (e.key === "Backspace" || (e.key === "z" && (e.ctrlKey || e.metaKey))) { e.preventDefault(); undo(); }
  };
  show();
}

// =====================================================================
//  Färdiga lekar
// =====================================================================
function showDeck(deckId) {
  const deck = BUILTIN_DECKS.find(d => d.id === deckId);
  if (!deck) return showHome();
  titleEl.textContent = deck.name;
  goBack = showHome; reopen = () => showDeck(deckId);
  render("tpl-deck", "deck");
  $("#deckName").textContent = deck.name;
  const words = visibleWords(deck);
  const known = words.filter(([es]) => knowsBox(getBox(deck.id, es))).length;
  $("#deckStats").textContent = `${words.length} glosor · ${known} kan du`;
  const nHidden = deck.words.length - words.length;
  if (nHidden) {
    const bu = $("#btnUnhide");
    bu.textContent = `Visa ${nHidden} borttagna ord igen`;
    bu.classList.remove("hidden");
    bu.onclick = () => { delete hidden[deck.id]; save(lsKey("hidden"), hidden); showDeck(deck.id); };
  }
  const d = builtinDeck(deck);
  view.querySelectorAll(".mode").forEach(b => {
    b.onclick = () => { if (b.dataset.mode === "practice") showPracticeMenu(d); else showList(deck); };
  });
  $("#btnCopyDeck").onclick = () => {
    let added = 0;
    for (const [es, sv] of deck.words) {
      if (cards.some(c => sameText(c.es, es))) continue;
      const c = newCard(sv, es); c.check = { status: "ok" }; c.created = Date.now() + added;
      cards.unshift(c); added++;
    }
    saveCards();
    alert(added ? `${added} ord kopierades till Mina kort.` : "Alla ord finns redan i Mina kort.");
  };
}

function showList(deck) {
  render("tpl-list", "list");
  goBack = () => showDeck(deck.id); reopen = () => showList(deck);
  const ul = $("#wordList");
  for (const [es, sv] of visibleWords(deck)) {
    const li = el("li");
    const b = el("button", "", "🔊"); b.title = "Lyssna"; b.onclick = () => speak(es);
    li.append(b, el("span", "sv", sv), el("span", "es", es), el("span", "box", "★".repeat(getBox(deck.id, es))));
    ul.appendChild(li);
  }
}

// =====================================================================
//  Övningar (gemensamma för färdiga lekar och Mina kort)
// =====================================================================
// Väljer de ord som behöver övas mest och slumpar riktning per kort
function dueItems(items) { const now = Date.now(); return items.filter(i => (i.due ? i.due() : 0) <= now); }

// ---------- Öva mer på det du ofta får fel (⚙ Inställningar) ----------
// Gäller alla övningar utom Äventyret (som har egna regler och sin egen repetition)
function focusOn() { return load("app.focusWrong", "off") === "on"; }
function focusDeck(deck) { return focusOn() && !deck?.all && !deck?.noRetry && !String(deck?.id || "").startsWith("adv"); }
// Hur ofta du svarat fel på kortet: { n: antal svar, w: antal fel }
function errStat(item) {
  const s = item.stat ? item.stat() : stats.tally?.[item.key];
  return { n: s?.n || 0, w: s?.w || 0 };
}
// Utjämnad felfrekvens (ett nytt kort räknas som 33 %), så att ett enda fel inte väger för tungt
function errRate(item) { const { n, w } = errStat(item); return (w + 1) / (n + 3); }
function isOftenWrong(item) { const { n, w } = errStat(item); return n >= 2 && w / n >= 0.4; }

// Väljer de ord som behöver övas mest och slumpar riktning per kort
function buildSession(deck, size = SESSION_SIZE, { repeats = true } = {}) {
  const dir = deck.dir || load(lsKey("dir"), "mix");
  const focus = focusDeck(deck);
  let pool = deck.items;
  if (deck.all) size = pool.length;   // repetition: alla kort, utan smart repetition
  // Smart repetition: kort som ska repeteras idag först. Finns inga övar du i förväg.
  // Med "öva mer på det du ofta får fel" kommer de svåra korten med även när de inte ska repeteras än.
  // Är de färre än en omgång fylls den på med de kort du kan sämst.
  let extra = [];
  if (!deck.all && srOn()) {
    const due = dueItems(pool);
    if (due.length) {
      pool = focus ? [...new Set([...due, ...pool.filter(isOftenWrong)])] : due;
      const has = new Set(pool);
      extra = shuffle(deck.items.filter(i => !has.has(i))).sort((a, b) => a.box() - b.box() || errRate(b) - errRate(a)).slice(0, Math.max(0, size - pool.length));
    }
  }
  const mk = item => ({ item, showSv: practiceKind === "questions" ? true : dir === "sv2es" ? true : dir === "es2sv" ? false : Math.random() < 0.5 });
  if (!focus) return [...shuffle(pool).sort((a, b) => a.box() - b.box()).slice(0, size), ...extra].map(mk);
  // Korten du ofta får fel på kommer alltid med först. Sedan de du kan sämst, och bland dem väger
  // felfrekvensen in: ju oftare fel, desto större chans att komma med (viktad lottning, Efraimidis–Spirakis)
  const weight = it => 1 + 6 * errRate(it);
  const queue = pool.map(it => ({ it, hard: isOftenWrong(it) ? 1 : 0, box: it.box(), k: Math.pow(Math.random(), 1 / weight(it)) }))
    .sort((a, b) => b.hard - a.hard || a.box - b.box || b.k - a.k).slice(0, size).map(x => mk(x.it)).concat(extra.map(mk));
  // Blanda ordningen, så att de svåra korten inte alltid kommer i början
  for (let i = queue.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [queue[i], queue[j]] = [queue[j], queue[i]]; }
  // Kort du ofta får fel på kommer en extra gång lite senare i samma omgång
  const hard = repeats ? queue.filter(q => isOftenWrong(q.item)) : [];
  for (const q of hard) {
    const at = Math.min(queue.length, queue.indexOf(q) + 4 + Math.floor(Math.random() * 4));
    queue.splice(at, 0, { ...mk(q.item), retry: true, bonus: true });
  }
  if (hard.length) setTimeout(() => toast(`🎯 ${hard.length} ${hard.length === 1 ? "kort" : "kort"} du ofta får fel på kommer en extra gång`), 400);
  return queue;
}
// Fel svar: kortet kommer tillbaka snart – och en gång till lite senare om du valt att öva mer på det du får fel
function requeueWrong(queue, cur, deck) {
  queue.splice(Math.min(3, queue.length), 0, { ...cur, retry: true });
  if (focusDeck(deck)) queue.splice(Math.min(9, queue.length), 0, { ...cur, retry: true });
}


// En övningsomgång: håller koll på combo (rätt i rad) och delar ut XP
// En post i historiken: frågan, vad du svarade och vad som var rätt
function histEntry(c, given, ok, how = null) {
  return { q: c.showSv ? c.item.sv : c.item.es, correct: c.showSv ? c.item.es : c.item.sv, label: promptLabel(c.showSv), given, ok, how };
}
// Historik i en övning: svep åt höger (eller tryck ‹) för att se tidigare frågor, svep åt vänster (›) för att gå tillbaka
// Svep: lyssnar en gång på hela sidan och skickar vidare till övningen som visas just nu
let histSwipe = null;
(function setupHistSwipe() {
  let sx = null, sy = 0;
  document.addEventListener("touchstart", e => {
    if (!histSwipe || !alive(histSwipe.section) || e.touches.length !== 1 ||
        e.target.closest("input, textarea, select, .mem-slider, .dir3, .drawer, .mpop-bg, .cdlg-bg, .chest-bg, .chat-panel, .chat-fab")) { sx = null; return; }
    sx = e.touches[0].clientX; sy = e.touches[0].clientY;
  }, { passive: true });
  document.addEventListener("touchend", e => {
    if (sx == null || !histSwipe || !alive(histSwipe.section)) return;
    const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy; sx = null;
    if (Math.abs(dx) < 70 || Math.abs(dy) > 60 || Math.abs(dy) > Math.abs(dx) * 0.6) return;
    if (dx > 0) histSwipe.prev(); else histSwipe.next();
  }, { passive: true });
  document.addEventListener("touchcancel", () => { sx = null; }, { passive: true });
})();
function practiceHistory() {
  const hist = [];
  let idx = -1;   // -1 = du är på den aktuella frågan
  const section = view.querySelector("section");
  if (!section) return { log() {} };
  const nav = el("div", "hist-nav hidden");
  const prev = el("button", "hist-btn prev"), next = el("button", "hist-btn next"), mid = el("span", "hist-mid");
  prev.type = next.type = "button";
  prev.innerHTML = `<span class="hist-arrow">‹</span><span>Förra</span>`;
  next.innerHTML = `<span>Nästa</span><span class="hist-arrow">›</span>`;
  nav.append(prev, mid, next);
  const panel = el("div", "rv-panel hidden");
  const anchor = section.querySelector(".pbar") || section.querySelector(".adv-top") || section.querySelector(".practice-head");
  if (anchor) anchor.after(nav, panel); else section.prepend(nav, panel);

  function draw(dir = 0) {
    nav.classList.toggle("hidden", !hist.length);
    const reviewing = idx >= 0;
    section.classList.toggle("reviewing", reviewing);
    panel.classList.toggle("hidden", !reviewing);
    prev.disabled = !hist.length || idx === 0;
    next.disabled = !reviewing;
    next.querySelector("span").textContent = reviewing && idx === hist.length - 1 ? "Till frågan" : "Nästa";
    mid.textContent = reviewing ? `Fråga ${idx + 1} av ${hist.length}` : "Svep åt höger för förra frågan";
    if (!reviewing) return;
    const h = hist[idx];
    panel.innerHTML = "";
    const card = el("div", "rv-card " + (h.ok ? "ok" : "bad"));
    const top = el("div", "rv-top");
    top.append(el("span", "rv-badge", h.ok ? "✓ Rätt" : "✗ Fel"), el("small", "rv-label", h.label || ""));
    card.append(top, el("div", "rv-q", h.q));
    const yours = el("div", "rv-row yours");
    yours.append(el("small", "", h.how === "self" ? "Du sa" : "Ditt svar"),
      el("span", "", h.given == null || h.given === "" ? "🤷 Jag vet inte" : h.given));
    const right = el("div", "rv-row right");
    right.append(el("small", "", "Rätt svar"), el("span", "", h.correct));
    if (h.ai) {
      // AI-rättat svar: samma ruta som när det rättades (grönt = det du kunde, rött = det som saknades) och facit under
      const fb = el("div", "feedback rv-aifb " + (h.ai.ok ? "ok" : "no"));
      fb.append(el("b", "", h.ai.ok ? "✓ Godkänt" : "✗ Inte riktigt"), aiFbBox(h.ai, { review: true }));
      const f = el("div", "hard-facit"); f.append(el("small", "", "Rätt svar:"), el("span", "", h.correct));
      fb.append(f);
      card.append(yours, fb);
    } else {
      card.append(yours, right);
      if (h.note) card.append(el("div", "rv-note", "🤖 " + h.note));
    }
    const back = el("button", "rv-return", "Tillbaka till frågan ›");
    back.onclick = () => { idx = -1; draw(1); };
    panel.append(card, back);
    if (dir) playClass(card, dir < 0 ? "rv-from-left" : "rv-from-right");
  }
  const goPrev = () => { if (!hist.length) return; const was = idx; idx = idx < 0 ? hist.length - 1 : Math.max(0, idx - 1); if (idx !== was) draw(-1); };
  const goNext = () => { if (idx < 0) return; idx = idx + 1 >= hist.length ? -1 : idx + 1; draw(1); };
  prev.onclick = goPrev; next.onclick = goNext;
  // Svep med fingret var som helst på skärmen (se histSwipe nedan)
  histSwipe = { section, prev: goPrev, next: goNext };
  return {
    log(entry) { hist.push(entry); if (idx < 0) draw(); },
    reviewing: () => idx >= 0
  };
}

// Kombon (rätt i rad) sparas och fortsätter i nästa övning – tills du svarar fel
function comboLoad() { const n = Math.floor(Number(load("app.combo", 0))); return n > 0 ? n : 0; }
function comboSave(n) { save("app.combo", n); }
// Visar kombon som följde med från förra övningen (fx.js ritar flamman)
function comboCarry(combo) {
  if (combo < 2) return;
  setTimeout(() => {
    if (typeof fxDrawCombo === "function") { fxDrawCombo(combo); if (typeof fxPrevCombo !== "undefined") fxPrevCombo = combo; }
    else { const b = view.querySelector("#combo"); if (b) { b.classList.remove("hidden"); b.textContent = `🔥 ${combo} i rad`; } }
  }, 0);
}
function practiceSession() {
  let combo = comboLoad();
  comboCarry(combo);
  const history = practiceHistory();
  const mult = () => { const [t5, t10] = typeof cosComboT === "function" ? cosComboT() : [5, 10]; return combo >= t10 ? 3 : combo >= t5 ? 2 : 1; };
  let qT0 = 0;   // när frågan visades (mark()), för bonusen Snabbt svar
  function show() {
    const b = view.querySelector("#combo");
    if (!b) return;
    if (combo >= 2) {
      b.classList.remove("hidden");
      b.textContent = `🔥 ${combo} i rad` + (mult() > 1 ? ` · ×${mult()} XP` : "");
      playClass(b, "pop");
    } else b.classList.add("hidden");
  }
  return {
    // Svar på ett kort. retry = kortet kom tillbaka efter fel (ger ingen XP)
    answer(item, ok, fromEl, mode, retry = false, xpOnly = false, xq = null) {
      if (xq && xq.ms == null && qT0) xq = { ...xq, ms: Date.now() - qT0 };
      qT0 = 0;
      combo = ok ? combo + 1 : (typeof perkShield === "function" && perkShield(combo) ? combo : 0);   // uppgraderingen Kombo-sköld kan rädda kombon
      comboSave(combo);
      // Svåra ord (många fel) övas mer i Äventyret och Smart pluggande. Para ihop i Äventyret (xpOnly) räknas inte.
      if (!(mode === "adv" && xpOnly)) hardNote(item, ok, mode);
      let res = null;
      if (!retry) {
        const opt = { mult: ok ? mult() : 1, mode, combo, xq };
        res = xpOnly && item.touch ? item.touch(ok, opt) : item.record(ok, opt);
        // Smart pluggande får veta vad du kan från de andra övningarna också
        if (!xpOnly && mode !== "smart" && typeof smNoteOther === "function") smNoteOther(item, ok, mode);
        showXP(res, fromEl);
      } else if (typeof fxOnAnswer === "function") fxOnAnswer(ok, combo, fromEl);   // ingen XP – men ljud, effekt och kombo ändå
      show();
      return res;
    },
    breakCombo() { combo = 0; comboSave(0); show(); },
    mark() { qT0 = Date.now(); },
    log(entry) { history.log(entry); }
  };
}

// =====================================================================
//  Svåra ord: ord och begrepp du har svarat fel på många gånger (i alla övningar)
//  Svårt = minst HARD_WRONGS fel och ännu inte HARD_CLEAR rätt i rad. De övas mer:
//  Äventyret blandar in dem på andra plattformar (och man kan göra en egen plattform av dem),
//  Smart pluggande kräver fler rätt innan de räknas som inlärda och repeterar dem senast efter ett dygn.
//  Sparas per konfig i lsKey("hard"): { nyckel: { w: fel totalt, a: fel i Äventyret, s: rätt i rad, p: senast övat (minuter) } }
// =====================================================================
const HARD_WRONGS = 3, HARD_CLEAR = 4, HARD_MAX = 900;
// Samma nyckel som Smart pluggande använder: en kopia i en kortlek räknas som originalet i Mina kort
function hardKeyOf(item) {
  if (!item) return "";
  let k = item.key || (item.sv && item.es ? "t:" + item.sv + "|" + item.es : "");
  if (k.startsWith("k:") && typeof klCards === "function") {
    const c = klCards().find(x => "k:" + x.id === k);
    if (c?.src && cards.some(x => x.id === c.src)) k = "c:" + c.src;
  }
  return k;
}
function hardAll() { const h = load(lsKey("hard"), {}); return h && typeof h === "object" && !Array.isArray(h) ? h : {}; }
function hardGet(key) { return key ? hardAll()[key] || null : null; }
// Tar en nyckel eller en post
function hardIs(k) { const e = typeof k === "string" ? hardGet(k) : k; return !!(e && e.w >= HARD_WRONGS && (e.s || 0) < HARD_CLEAR); }
function hardNote(item, ok, mode) {
  const key = hardKeyOf(item);
  if (!key) return;
  const all = hardAll();
  let e = all[key];
  if (!e && ok) return;                 // bara ord du har svarat fel på någon gång sparas
  e = e || { w: 0, s: 0 };
  if (ok) e.s = (e.s || 0) + 1;
  else { e.w = (e.w || 0) + 1; e.s = 0; if (mode === "adv") e.a = (e.a || 0) + 1; }
  e.p = Math.round(Date.now() / 60000);
  all[key] = e;
  const keys = Object.keys(all);
  if (keys.length > HARD_MAX) {          // rensa bland de lättaste och äldsta
    keys.sort((a, b) => (all[a].w - all[b].w) || ((all[a].p || 0) - (all[b].p || 0))).slice(0, keys.length - HARD_MAX).forEach(x => { if (x !== key) delete all[x]; });
  }
  save(lsKey("hard"), all);
}
// Orden du har haft svårast för, svåraste först: flest fel i Äventyret, sen flest fel totalt
function hardRank(items) {
  const all = hardAll(), seen = new Set();
  return items.map(w => ({ w, k: hardKeyOf(w) })).filter(x => x.k && !seen.has(x.k) && seen.add(x.k) && all[x.k]?.w > 0)
    .sort((a, b) => (all[b.k].a || 0) - (all[a.k].a || 0) || all[b.k].w - all[a.k].w || (all[b.k].p || 0) - (all[a.k].p || 0))
    .map(x => x.w);
}

// =====================================================================
//  Rätta direkt och Gå vidare automatiskt (Inställningar → Övning)
// =====================================================================
// Rätta direkt: ett tryck på ett svarsalternativ rättas på en gång (Äventyr och Matte – Flerval och Smart gör alltid så)
function autoCheckOn() { return load("app.autoCheck", "off") === "on"; }
// Gå vidare automatiskt: nästa fråga kommer efter några sekunder, som i röstläget. Vid fel visas svaret lite längre.
const AUTO_NEXT_SECS = [1, 1.5, 2, 3, 5];
function autoNextOn() { return load("app.autoNext", "off") === "on"; }
function autoNextSec() { const v = Number(load("app.autoNextSec", 2)); return AUTO_NEXT_SECS.includes(v) ? v : 2; }
function autoNextMs(wrong = false) { return Math.round(autoNextSec() * 1000 * (wrong ? 1.6 : 1)); }
let autoNextT = null;
function autoNextStop() { autoNextT?.stop(); autoNextT = null; }
// Fyller knappen som en nedräkning och trycker på den när tiden är ute. Ett tryck i "hold" (rutan med svaret)
// stoppar nedräkningen, så att man kan läsa i lugn och ro. Väntar medan chatten, en meny eller en ruta är öppen.
function autoNext(btn, { wrong = false, hold = null, extra = 0 } = {}) {
  autoNextStop();
  if (!btn || !autoNextOn()) return null;
  const ms = autoNextMs(wrong) + Math.max(0, Math.round(extra || 0));
  let timer = 0, poll = 0, stopped = false;
  const blocked = () => document.hidden || document.body.classList.contains("chat-open") || document.body.classList.contains("notes-open")
    || !!document.querySelector(".mpop-bg, .cdlg-bg, .chest-bg, .fx-lvl, .exw-bg, .mwait-bg, .drawer-bg.open");
  const usable = () => btn.isConnected && !btn.disabled && !btn.classList.contains("hidden") && btn.getClientRects().length > 0;
  const start = () => {
    btn.classList.remove("cd-run"); void btn.offsetWidth;
    btn.style.setProperty("--cd", ms + "ms"); btn.classList.add("cd-run");
    timer = setTimeout(fire, ms);
  };
  function fire() {
    if (stopped) return;
    if (!usable()) return stop();
    if (blocked()) {
      btn.classList.remove("cd-run");
      poll = setInterval(() => { if (stopped || !btn.isConnected) return stop(); if (!blocked()) { clearInterval(poll); poll = 0; start(); } }, 400);
      return;
    }
    stop(); btn.click();
  }
  const onHold = e => { if (!btn.contains(e.target)) { stop(); playClass(btn, "pop"); } };
  function stop() {
    if (stopped) return;
    stopped = true; clearTimeout(timer); clearInterval(poll);
    btn.classList.remove("cd-run");
    hold?.removeEventListener("pointerdown", onHold, true);
    btn.removeEventListener("click", stop, true);
    if (autoNextT === api) autoNextT = null;
  }
  hold?.addEventListener("pointerdown", onHold, true);
  btn.addEventListener("click", stop, true);    // trycker man själv går man vidare direkt
  const api = { stop };
  autoNextT = api;
  start();
  return api;
}
// Visar Nästa-knappen efter ett svar (och räknar ner om Gå vidare automatiskt är på)
function revealNext(btn, ok, hold = null, extra = 0) {
  btn.classList.remove("hidden"); btn.focus();
  autoNext(btn, { wrong: !ok, hold, extra });
}

function showDone(deck, text, again, right = 0, total = 0, { countPerfect = true } = {}) {
  if (countPerfect && total >= 5 && right === total) announceAch(addTotal("perfect"));
  render("tpl-done", "done");
  if (total > 0 && typeof dcMarkDone === "function") dcMarkDone();
  $("#doneText").textContent = text;
  const big = view.querySelector(".big");
  const share = total ? right / total : 0;
  big.textContent = share >= 0.8 ? "🎉" : share >= 0.5 ? "💪" : "🌱";
  view.querySelector("h2").textContent = share >= 0.8 ? PHRASES[phraseLang()].praise[0] : share >= 0.5 ? phr("good") : phr("keep");
  playClass(big, "bounce-in");
  if (share >= 0.5) setTimeout(() => burst(big, ["🎉", "⭐", "✨", "🎊", "💫"], 18), 250);
  $("#btnAgain").onclick = again;
  $("#btnBack").onclick = deck.back;
}

// 🟡- och 🗑-knapparna i övningarna
function practiceTools(getCur, onRemoved) {
  const bMark = $("#btnMark"), bTrash = $("#btnTrash");
  const refresh = () => { const cur = getCur(); bMark.classList.toggle("active", !!cur && cur.item.isYellow()); };
  bMark.onclick = () => {
    const cur = getCur(); if (!cur) return;
    const on = cur.item.toggleYellow();
    playClass(bMark, "pop");
    if (on) burst(bMark, ["🟡", "✨"], 6);
    toast(cur.item.yellowText(on));
    refresh();
  };
  bTrash.onclick = () => {
    const cur = getCur(); if (!cur) return;
    if (!confirm(`Ta bort kortet "${cur.item.sv} – ${cur.item.es}"?`)) return;
    cur.item.remove();
    toast(cur.item.key?.startsWith("c:") ? "🗑 Kortet ligger i papperskorgen" : "🗑 Kortet borttaget");
    onRemoved(cur.item.id);
  };
  return refresh;
}
function dropFromQueue(queue, id) {
  for (let i = queue.length - 1; i >= 0; i--) if (queue[i].item.id === id) queue.splice(i, 1);
}

// ---------- Flashcards: vilket håll korten visas ----------
// std = som korten är inskrivna (vänster sida först), mix = slumpat, rev = tvärtom
const CARD_DIRS = [["std", "Standard", "Som i Mina kort"], ["mix", "Slump", "Blandat håll"], ["rev", "Tvärtom", "Andra hållet"]];
function cardDir() { const v = load(lsKey("cardDir"), "mix"); return CARD_DIRS.some(d => d[0] === v) ? v : "mix"; }
function cardDirShowSv(d = cardDir()) { return d === "std" ? true : d === "rev" ? false : practiceKind === "questions" ? true : Math.random() < 0.5; }
// Tre-lägesknapp: vänster standard, mitten slump, höger tvärtom
function cardDirSwitch(onChange) {
  const wrap = el("div", "dir3");
  wrap.setAttribute("role", "radiogroup"); wrap.setAttribute("aria-label", "Vilket håll flashcards visas");
  const thumb = el("span", "dir3-thumb"); wrap.append(thumb);
  const L = sideLabels();
  const hint = { std: `${L.sv} → ${L.es}`, mix: "Blandat håll", rev: `${L.es} → ${L.sv}` };
  const btns = CARD_DIRS.map(([id, name], i) => {
    const b = el("button", "dir3-opt"); b.type = "button";
    b.setAttribute("role", "radio"); b.dataset.i = i;
    b.append(el("b", "", name), el("small", "", hint[id]));
    b.onclick = () => { save(lsKey("cardDir"), id); draw(); playClass(thumb, "pop"); onChange?.(id); };
    wrap.append(b); return b;
  });
  function draw() {
    const cur = cardDir(), i = CARD_DIRS.findIndex(d => d[0] === cur);
    wrap.style.setProperty("--pos", i);
    btns.forEach((b, j) => { b.classList.toggle("on", j === i); b.setAttribute("aria-checked", j === i); });
  }
  draw();
  return wrap;
}

function runCards(deck) {
  titleEl.textContent = "Flashcards";
  render("tpl-cards", "cards");
  goBack = deck.back; reopen = deck.back;
  const queue = buildSession(deck), total = queue.length;
  queue.forEach(q => { q.showSv = cardDirShowSv(); });
  let right = 0, cur = null, flipped = false, revealed = false, busy = false, done = 0;
  const sess = practiceSession();
  const card = $("#card"), front = $("#cardFront"), back = $("#cardBack");
  const answerRow = $("#answerRow");
  const refreshTools = practiceTools(() => cur, id => { dropFromQueue(queue, id); next(); });
  // Byt håll mitt i övningen: gäller resten av korten, och det här om det inte är vänt än
  view.querySelector(".pbar").after(cardDirSwitch(() => {
    queue.forEach(q => { q.showSv = cardDirShowSv(); });
    if (cur && !revealed) { cur.showSv = cardDirShowSv(); fill(); playClass(card, "deal-in"); }
  }));

  function fill() {
    const { item, showSv } = cur;
    const L = sideLabels();
    const q = showSv ? item.sv : item.es, a = showSv ? item.es : item.sv;
    $("#cardLang").textContent = showSv ? L.sv : L.es;
    $("#cardLangBack").textContent = showSv ? L.es : L.sv;
    front.textContent = q; back.textContent = a; $("#cardQ").textContent = q;
    front.classList.toggle("long", q.length > 40);
    back.classList.toggle("long", a.length > 40);
    $("#progress").textContent = `${total - queue.length} / ${total}`;
    setPbar(done, total);
  }
  function setFace(toBack) {
    flipped = toBack;
    card.classList.toggle("flipped", toBack);
    playClass(card, "lift");
    sfx("flip");                       // kortet lyfts lite medan det vänds
  }
  function next() {
    if (!queue.length) return showDone(deck, `Du kunde ${right} av ${total} på första försöket.` + (deck.doneNote ? " " + deck.doneNote() : ""), () => runCards(deck.restart ? deck.restart() : deck), right, total);
    cur = queue.shift(); revealed = false;
    refreshTools();
    // Lägg det nya kortet med framsidan upp utan vändanimation
    card.classList.add("no-trans"); card.classList.remove("flipped"); flipped = false;
    fill();
    void card.offsetWidth; card.classList.remove("no-trans");
    answerRow.classList.add("hidden");
    playClass(card, "deal-in");
    if (!cur.showSv) speak(cur.item.es);
  }
  function flip() {
    if (busy) return;
    setFace(!flipped);
    if (!revealed) {
      revealed = true;
      answerRow.classList.remove("hidden");
      playClass(answerRow, "pop-in");
      if (cur.showSv) speak(cur.item.es);
    }
  }
  async function answer(ok, btn) {
    if (busy || !revealed) return;
    busy = true;
    sess.log(histEntry(cur, ok ? "Jag kunde" : "Jag kunde inte", ok, "self"));
    if (ok && !cur.retry) right++;
    sess.answer(cur.item, ok, btn, "cards", cur.retry);
    if (ok) { done++; burst(btn); }
    else if (!deck.noRetry) requeueWrong(queue, cur, deck);   // kommer tillbaka snart
    setPbar(done, total);
    if (!ok) { playClass(card, "shake"); await wait(260); if (!alive(card)) return; }
    card.classList.add(ok ? "out-right" : "out-left");
    await wait(330);
    if (!alive(card)) return;
    card.classList.remove("out-right", "out-left");
    busy = false;
    next();
  }
  card.onclick = flip;
  card.onkeydown = e => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); flip(); } };
  document.onkeydown = e => {
    if (e.target.closest("input, textarea, select")) return;
    if (e.key === "ArrowRight") answer(true, $("#btnRight"));
    else if (e.key === "ArrowLeft") answer(false, $("#btnWrong"));
    else if (e.key === " " && e.target === document.body) { e.preventDefault(); flip(); }
  };
  $("#btnSpeak").onclick = e => { e.stopPropagation(); speak(cur.item.es); };
  $("#btnRight").onclick = e => answer(true, e.currentTarget);
  $("#btnWrong").onclick = e => answer(false, e.currentTarget);
  next();
}

function runWrite(deck) {
  titleEl.textContent = "Skrivförhör";
  render("tpl-write", "write");
  goBack = deck.back; reopen = deck.back;
  setupAccents(view);
  const queue = buildSession(deck), total = queue.length;
  let right = 0, cur = null, answered = false, done = 0;
  const sess = practiceSession();
  const input = $("#answer"), feedback = $("#feedback"), btnNext = $("#btnNext");
  const promptCard = view.querySelector(".card.static");
  const refreshTools = practiceTools(() => cur, id => { dropFromQueue(queue, id); next(); });
  const dk = addDontKnow(() => { if (answered) return; input.value = ""; $("#writeForm").requestSubmit(); });
  // 🎙️ Röstläget (voice.js): läser upp frågan, lyssnar på svaret och rättar i procent
  const vo = typeof voiceOn === "function" && voiceOn() ? voiceWrite({
    input, card: promptCard,
    submit: () => $("#writeForm").requestSubmit(),
    goNext: () => { if (alive(btnNext) && !btnNext.classList.contains("hidden")) btnNext.click(); }
  }) : null;
  let grading = false;

  function next() {
    if (!queue.length) return showDone(deck, `Du hade ${right} av ${total} rätt på första försöket.`, () => runWrite(deck), right, total);
    cur = queue.shift(); answered = false; dk.show();
    refreshTools();
    const { item, showSv } = cur;
    const L = sideLabels();
    $("#promptLang").textContent = promptLabel(showSv);
    $("#prompt").textContent = mcPrompt(showSv ? item.sv : item.es, showSv ? item.es : item.sv);
    input.placeholder = isLanguage()
      ? (showSv ? `Skriv på ${langInfo().name.toLowerCase()}…` : "Skriv på svenska…")
      : `Skriv ${(showSv ? L.es : L.sv).toLowerCase()}…`;
    input.lang = showSv && isLanguage() ? cfg().lang : "sv";
    $("#progress").textContent = `${total - queue.length} / ${total}`;
    setPbar(done, total);
    playClass(promptCard, "deal-in");
    input.value = ""; input.disabled = false;
    feedback.className = "feedback hidden";
    btnNext.classList.add("hidden");
    if (vo) {
      const prompt = showSv ? item.sv : item.es, answer = showSv ? item.es : item.sv;
      vo.ask({ prompt, answer, ...voLangs(prompt, answer, showSv) });
      return;
    }
    input.focus();
    sess.mark();
    if (!showSv) speak(item.es);
  }

  $("#writeForm").onsubmit = async e => {
    e.preventDefault();
    if (answered) return next();
    if (grading) return;
    const { item, showSv } = cur;
    const correct = showSv ? item.es : item.sv;
    // Röstläget rättar i procent (från 70 % räknas det som rätt) och tål att taligenkänningen hör fel
    let vres = null;
    if (vo) {
      const asked = cur;
      grading = true; input.disabled = true; dk.hide();
      try { vres = await vo.grade(input.value, correct, { question: showSv ? item.sv : item.es, explain: showSv }); }
      finally { grading = false; }
      if (cur !== asked || !alive(feedback)) return;
    }
    let result = vres ? vres.result : check(input.value, correct, showSv ? "es" : "sv"), g = null;
    if (!vres && result === "no" && aiShort(correct, input.value, showSv)) {
      const asked = cur;
      grading = true; input.disabled = true; dk.hide();
      feedback.className = "feedback pending"; feedback.textContent = "🤖 AI:n rättar ditt svar…";
      try { g = await aiShortGrade(item.sv, correct, input.value.trim()); } finally { grading = false; }
      if (cur !== asked || !alive(feedback)) return;
      if (g && aiOk(g)) result = "ok";
    }
    answered = true; dk.hide();
    sess.log({ ...histEntry(cur, vres ? vres.said : input.value.trim(), result !== "no"), ...(g ? { note: aiNoteText(g), ai: { ok: aiOk(g), score: g.score, good: g.good, missing: g.missing, feedback: g.feedback } } : {}) });
    input.disabled = true;
    if (result !== "no") {
      if (!cur.retry) right++;
      sess.answer(item, true, promptCard, "write", cur.retry, false, { kind: "write", q: showSv ? item.sv : item.es, a: correct, pct: typeof g?.score === "number" ? g.score / 100 : null });
      feedback.className = "feedback " + (result === "ok" ? "ok" : "almost");
      if (vres) vo.showResult(feedback, vres);
      else feedback.textContent = result === "ok" ? `✓ Rätt! ${correct}` : almostText(correct);
      done++;
      playClass(promptCard, "pop");
      burst(promptCard, result === "ok" ? ["✨", "⭐", "🎉", "💫"] : ["⭐", "✨"], result === "ok" ? 12 : 6);
    } else {
      sess.answer(item, false, promptCard, "write", cur.retry);
      requeueWrong(queue, cur, deck);
      feedback.className = "feedback no";
      if (vres) vo.showResult(feedback, vres);
      else feedback.textContent = `Rätt svar: ${correct}`;
      playClass(promptCard, "shake");
    }
    if (g) feedback.append(aiFbBox({ ...g, ok: aiOk(g) }));
    setPbar(done, total);
    playClass(feedback, "pop-in");
    if (vres) vo.after(vres, { retry: !!cur.retry });
    else speak(item.es);
    if (vres) { btnNext.classList.remove("hidden"); btnNext.focus(); }   // röstläget går vidare själv
    else revealNext(btnNext, result !== "no", feedback, g ? aiReadMs(item.sv, g, correct) : 0);
  };
  btnNext.onclick = next;
  next();
}

// =====================================================================
//  ✍️ Meningsbyggaren: skriv en egen mening med ordet – AI:n rättar grammatiken och förklarar felen
//  (workerläget "sentence"). Ger XP som de andra övningarna och räknas för svåra ord.
// =====================================================================
const SB_CHALLENGES = ["Skriv en fråga", "Berätta något om dig själv", "Skriv i dåtid", "Använd ordet \"porque\"", "Skriv en mening med minst 6 ord",
  "Använd ett adjektiv", "Skriv något om skolan", "Skriv något om helgen", "Använd \"no\" (en nekande mening)", "Skriv om något du vill göra"];
function sbToks(s) { return String(s || "").split(/\s+/).filter(Boolean); }
function sbNorm(t) { return stripAccents(t.toLowerCase()).replace(/[¿¡?!.,;:…"«»()]/g, ""); }
// Visar ändringarna ord för ord: borttaget (rött, överstruket) och tillagt/rättat (grönt)
function sbDiff(from, to) {
  const a = sbToks(from), b = sbToks(to), A = a.map(t => t.toLowerCase()), B = b.map(t => t.toLowerCase());
  const n = a.length, m = b.length, L = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = A[i] === B[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const mine = el("div", "sb-line"), fixed = el("div", "sb-line");
  let i = 0, j = 0;
  const put = (box, t, cls) => { if (box.childNodes.length) box.append(" "); box.append(cls ? el("span", cls, t) : document.createTextNode(t)); };
  while (i < n || j < m) {
    if (i < n && j < m && A[i] === B[j]) { put(mine, a[i]); put(fixed, b[j]); i++; j++; }
    else if (j < m && (i >= n || L[i][j + 1] >= L[i + 1][j])) { put(fixed, b[j], "sb-ins"); j++; }
    else { put(mine, a[i], "sb-del"); i++; }
  }
  return { mine, fixed };
}
async function sbGrade(item, sentence, challenge) {
  const ai = aiConfig();
  return fetchJson(ai.url.replace(/\/+$/, ""), {
    method: "POST", headers: aiHeaders(ai),
    body: JSON.stringify({ mode: "sentence", word: item.es, meaning: item.sv, sentence, challenge, cfg: aiCfgPayload() })
  }, 40000);
}
function runSentence(deck) {
  titleEl.textContent = "Meningsbyggare";
  render("tpl-sentence", "sentence");
  goBack = deck.back; reopen = deck.back;
  setupAccents(view);
  // Ord och korta fraser (hela meningar som kort passar inte – då finns det inget att bygga med)
  let base = buildSession(deck);
  const short = base.filter(q => wordCount(q.item.es) <= 4);
  if (short.length >= Math.min(3, base.length)) base = short;
  const queue = base.map(q => ({ ...q, showSv: false })), total = queue.length;
  let right = 0, cur = null, answered = false, done = 0, busy = false;
  const sess = practiceSession();
  const input = $("#sbInput"), result = $("#sbResult"), btnNext = $("#btnNext"), form = $("#sbForm"), card = view.querySelector(".sb-card");
  const langName = langInfo().name.toLowerCase();
  input.lang = cfg().lang;
  view.querySelector(".sb-kicker").textContent = `✍️ Skriv en egen mening på ${langName} med`;
  const refreshTools = practiceTools(() => cur, id => { dropFromQueue(queue, id); next(); });
  $("#sbSpeak").onclick = () => { if (cur) { speak(cur.item.es); playClass($("#sbSpeak"), "pop"); } };
  $("#sbSkip").onclick = () => { if (!answered && !busy) next(); };
  function next() {
    autoNextStop();
    if (!queue.length) return showDone(deck, `Du skrev ${right} av ${total} meningar rätt på första försöket.`, () => runSentence(deck), right, total);
    cur = queue.shift(); answered = false; busy = false;
    refreshTools();
    cur.challenge = cur.challenge ?? (Math.random() < .5 ? mPick(SB_CHALLENGES) : "");
    $("#sbWord").textContent = cur.item.es;
    $("#sbMeaning").textContent = `= ${cur.item.sv}`;
    const ch = $("#sbChallenge");
    ch.textContent = cur.challenge ? `🎯 Utmaning (om du vill): ${cur.challenge}` : "";
    ch.classList.toggle("hidden", !cur.challenge);
    $("#progress").textContent = `${total - queue.length} / ${total}`;
    setPbar(done, total);
    playClass(card, "deal-in");
    input.value = ""; input.disabled = false;
    form.classList.remove("answered");
    form.querySelector("button[type=submit]").disabled = false;
    $("#sbSkip").classList.remove("hidden");
    result.className = "sb-result hidden"; result.innerHTML = "";
    btnNext.classList.add("hidden");
    input.placeholder = `T.ex. en mening där "${cur.item.es}" finns med…`;
    if (!matchMedia("(pointer: coarse)").matches) input.focus();
  }
  input.onkeydown = e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); form.requestSubmit(); } };
  form.onsubmit = async e => {
    e.preventDefault();
    if (answered) return next();
    if (busy) return;
    const sentence = input.value.trim();
    if (!sentence) { toast("Skriv en mening först"); input.focus(); return; }
    if (!aiEnabled() || !navigator.onLine) { aiStop(navigator.onLine ? "Meningsbyggaren behöver AI-kopplingen" : "Ingen internetanslutning – AI:n behövs för att rätta", "Meningsbyggaren"); return; }
    busy = true; input.disabled = true;
    const sub = form.querySelector("button[type=submit]"); sub.disabled = true;
    result.className = "sb-result pending"; result.textContent = "🤖 AI:n läser din mening…";
    const asked = cur;
    let r;
    try { r = await sbGrade(cur.item, sentence, cur.challenge); }
    catch (err) {
      if (cur !== asked || !alive(result)) return;
      busy = false; input.disabled = false; sub.disabled = false;
      const old = /Inget ord/.test(err.message);   // workern är inte uppdaterad med Meningsbyggaren
      result.className = "sb-result error";
      result.textContent = old ? "AI-workern behöver uppdateras för Meningsbyggaren (klistra in nya worker.js i Cloudflare)." : `AI:n kunde inte rätta just nu: ${err.message}. Försök igen.`;
      return;
    }
    if (cur !== asked || !alive(result)) return;
    busy = false; answered = true;
    form.classList.add("answered"); $("#sbSkip").classList.add("hidden");
    const ok = !!r.ok && r.usesWord !== false;
    sess.log({ q: `✍️ ${cur.item.es}`, label: "Meningsbyggare", given: sentence, correct: r.corrected || sentence, ok, note: r.errors?.map(x => x.why).filter(Boolean).join(" ") || null });
    sess.answer(cur.item, ok, card, "sentence", !!cur.retry);
    if (ok) { if (!cur.retry) right++; done++; playClass(card, "pop"); burst(card, ["✨", "⭐", "💫", "🎉"], 12); }
    else { if (!cur.retry && queue.length) queue.splice(Math.min(3, queue.length), 0, { ...cur, retry: true, challenge: "" }); else done++; playClass(card, "shake"); }
    setPbar(done, total);
    drawResult(r, sentence, ok);
    speak(r.corrected || sentence);
    revealNext(btnNext, ok, result);
  };
  function drawResult(r, sentence, ok) {
    result.className = "sb-result " + (ok ? "ok" : "no");
    result.innerHTML = "";
    const head = el("div", "sb-head");
    head.append(el("b", "", ok ? `✓ ${r.praise || phrPick("praise")}` : r.usesWord === false ? "✗ Ordet saknas" : "✗ Nästan – kolla rättelsen"));
    const bar = el("span", "sb-score"); const fill = el("i"); fill.style.width = (r.score || 0) + "%"; bar.append(fill, el("small", "", `${r.score || 0} %`));
    head.append(bar);
    result.append(head);
    if (r.usesWord === false) result.append(el("p", "sb-miss", `Du använde inte "${cur.item.es}" i meningen.`));
    const changed = sbNorm(r.corrected || "") !== sbNorm(sentence) || (r.corrected || "") !== sentence;
    if (changed && r.corrected) {
      const d = sbDiff(sentence, r.corrected);
      const a = el("div", "sb-row"); a.append(el("small", "", "Din mening"), d.mine);
      const c = el("div", "sb-row fixed"); c.append(el("small", "", "Rättad"), d.fixed);
      const say = el("button", "tool sb-say", "🔊"); say.type = "button"; say.title = "Lyssna"; say.onclick = () => speak(r.corrected);
      c.append(say);
      result.append(a, c);
    } else {
      const c = el("div", "sb-row fixed"); c.append(el("small", "", "Din mening"), el("div", "sb-line", sentence));
      const say = el("button", "tool sb-say", "🔊"); say.type = "button"; say.onclick = () => speak(sentence);
      c.append(say); result.append(c);
    }
    if (r.translation) result.append(el("p", "sb-tr", `Betyder: ${r.translation}`));
    if (r.errors?.length) {
      const ul = el("ul", "sb-errors");
      for (const x of r.errors) {
        const li = el("li");
        if (x.wrong || x.right) { const w = el("span", "sb-fix"); w.append(el("s", "", x.wrong || "–"), document.createTextNode(" → "), el("b", "", x.right || "–")); li.append(w); }
        if (x.why) li.append(el("span", "sb-why", x.why));
        ul.append(li);
      }
      result.append(ul);
    }
    if (r.tip) result.append(el("p", "sb-tip", `💡 ${r.tip}`));
    playClass(result, "pop-in");
  }
  btnNext.onclick = next;
  next();
}

// =====================================================================
//  Öva-menyn
// =====================================================================
const MODES = [
  { id: "cards", icon: "🃏", name: "Flashcards", desc: "Vänd korten och säg om du kunde", run: d => runCards(d) },
  { id: "hard", icon: "💪", name: "Svårt läge", desc: "Bara flashcards och skrivfrågor – ingen uteslutningsmetod. AI:n rättar långa svar", run: d => runHard(d) },
  { id: "mc", icon: "🔘", name: "Flerval", desc: "Välj rätt bland fyra – felsvaren är luriga", run: d => runMC(d), min: 2 },
  { id: "write", icon: "⌨️", name: "Skrivförhör", desc: "Skriv översättningen", run: d => runWrite(d), lang: true, voice: true },
  { id: "sentence", icon: "✍️", name: "Meningsbyggare", desc: "Skriv en egen mening med ordet – AI:n rättar och förklarar", run: d => runSentence(d), lang: true, ai: true },
  { id: "memory", icon: "🧠", name: "Memory", desc: "Vänd två kort i taget och hitta paren", run: d => runMemory(d), min: 3 },
  { id: "listen", icon: "🎧", name: "Lyssna och skriv", desc: "Hör ordet och skriv det du hör", run: d => runListen(d), lang: true, tts: true },
  { id: "speak", icon: "🎤", name: "Uttal", desc: "Säg ordet – appen lyssnar och rättar", run: d => runSpeak(d), lang: true, mic: true },
  { id: "verbs", icon: "🔤", name: "Verbtränare", desc: "Böj verb i alla tider – med regler och tabeller", run: d => showVerbs(d), show: c => typeof vtHas === "function" && vtHas(c), noDeck: true }
];
function speechRecognitionClass() { return window.SpeechRecognition || window.webkitSpeechRecognition || null; }

function showPracticeMenu(deck) {
  if (deck.refresh) { const back = deck.back; deck = deck.refresh(); if (back) deck.back = back; }   // refresh glömmer annars vart ← ska leda
  titleEl.textContent = "Öva";
  goBack = deck.back; reopen = () => showPracticeMenu(deck);
  render("tpl-practice", "practice");
  const n = deck.items.length;
  $("#pmInfo").textContent = n
    ? `${deck.name} · ${n} kort` + (srOn() ? ` · 📅 ${dueItems(deck.items).length} att repetera idag` : "")
      + (focusDeck(deck) ? ((n => n ? ` · 🎯 ${n} ofta fel övas mer` : " · 🎯 svåra kort övas mer")(deck.items.filter(isOftenWrong).length)) : "")
    : `${deck.name} · inga färdiga kort i listan just nu`;
  const grid = $("#pmGrid");
  practiceKind = deck.kind || "mixed";
  if (typeof klPracticeBanner === "function") klPracticeBanner(deck);
  const RECOMMENDED = { grammar: ["write", "hard"], terms: ["mc", "cards"], questions: ["hard", "cards"] }[practiceKind] || [];
  // När en övning är klar kommer du tillbaka hit
  const sub = { ...deck, back: () => showPracticeMenu(deck) };
  MODES.forEach((m, i) => {
    // Skrivförhör finns för ämnen bara med röstläget på (då rättas svaren i procent)
    if (m.lang && !isLanguage() && !(m.voice && typeof voiceOn === "function" && voiceOn())) return;
    if (m.show && !m.show(cfg())) return;
    if (m.noMath && typeof isMath === "function" && isMath()) return;
    let why = "";
    if (!m.noDeck && n < (m.min || 1)) why = n ? `Behöver minst ${m.min} kort` : "Lägg till kort först";
    if (m.mic && !speechRecognitionClass()) why = "Stöds inte i den här webbläsaren – prova Chrome";
    if (m.tts && !("speechSynthesis" in window)) why = "Uppläsning stöds inte här";
    const locked = m.ai && ktFree();   // Gratis: går att trycka på, men visar planerna
    if (m.ai && !aiEnabled()) why = locked ? "🔒 Ingår i Basic" : "Behöver AI-kopplingen (logga in eller ⚙ Inställningar)";
    const b = el("button", "pm-mode");
    b.style.setProperty("--i", i);
    b.dataset.mode = m.id;
    b.append(el("span", "pm-icon", m.icon), el("b", "", m.name), el("small", "", why || (ktFree() ? m.desc.replace(". AI:n rättar långa svar", "") : m.desc)));
    if (!why && RECOMMENDED.includes(m.id)) { b.classList.add("recommended"); b.append(el("span", "pm-rec", "★ Passar kortleken")); }
    if (why) { b.disabled = !locked; b.classList.add("off"); if (locked) b.classList.add("gr-lock"); }
    b.onclick = () => locked ? grUpsell(m.name) : m.run(sub);
    grid.append(b);
  });
}

// =====================================================================
//  Svårt läge: flashcards och skrivfrågor blandat. Långa svar rättas av AI:n.
// =====================================================================
// Ett långt svar (förklaring, mening) går inte att rätta bokstav för bokstav
// Rubriken ovanför frågan, anpassad efter typen av kortlek
const KIND_TAG = { grammar: "🔤 Grammatik", terms: "📖 Begrepp", questions: "❓ Fråga" };
function promptLabel(showSv) {
  const L = sideLabels(), base = (showSv ? L.sv : L.es) + " → " + (showSv ? L.es : L.sv);
  if (practiceKind === "questions") return showSv ? "❓ Fråga → svar" : "💬 Svar → vilken fråga?";
  return KIND_TAG[practiceKind] ? `${KIND_TAG[practiceKind]} · ${base}` : base;
}
function isLongAnswer(text) { return wordCount(text) > (isLanguage() ? 4 : 3) || String(text).length > 40; }
// Skrev du exakt som facit behövs ingen AI
const FACIT_OK = () => ({ ok: true, score: 100, good: ["Precis som facit"], missing: [], feedback: "", local: true });
async function aiGrade(question, correct, answer, c = cfg()) {
  if (sameAsFacit(answer, correct)) return FACIT_OK();
  const ai = aiConfig();
  return fetchJson(ai.url.replace(/\/+$/, ""), {
    method: "POST", headers: aiHeaders(ai),
    body: JSON.stringify({ mode: "grade", question, correct, answer, kind: practiceKind, cfg: aiCfgPayload(c) })
  }, 30000);
}
// Kort förklaring i ett skolämne som inte liknar facit: eleven kan ha rätt med egna ord, så AI:n får avgöra.
// Bara när det är förklaringen man skriver (inte begreppet), och inte grammatik eller rena siffror.
function aiShort(correct, given, explain) {
  return !!explain && !isLanguage() && practiceKind !== "grammar" && /\p{L}/u.test(correct) && /\p{L}/u.test(given) && aiEnabled() && navigator.onLine;
}
// null = AI:n hann inte eller kunde inte svara. Då gäller appens egen rättning.
async function aiShortGrade(question, correct, given) {
  try {
    const g = await Promise.race([aiGrade(question, correct, given), new Promise((_, no) => setTimeout(() => no(new Error("tid")), 12000))]);
    return g && (typeof g.ok === "boolean" || typeof g.score === "number") ? g : null;
  } catch (e) { console.warn("Korta svaret rättas i appen:", e); return null; }
}
// ---------- AI:ns rättning: en egen ruta där allt AI:n säger är grönt (det du kunde) eller rött (det som saknades) ----------
function aiFbLists(g) {
  const clean = a => (Array.isArray(a) ? a : []).map(x => String(x || "").trim()).filter(Boolean);
  let good = clean(g?.good), missing = clean(g?.missing);
  // Äldre AI-server (bara en mening): hela meningen får färgen efter om svaret var godkänt
  if (!good.length && !missing.length && g?.feedback) (g.ok ? good : missing).push(String(g.feedback).trim());
  return { good, missing };
}
function aiNoteText(g) {
  const { good, missing } = aiFbLists(g);
  const t = [...good.map(x => "✓ " + x), ...missing.map(x => "✗ " + x)].join(" ");
  return t ? `${t} (${g.score} %)` : null;
}
// Extra tid innan "Gå vidare automatiskt" byter fråga: längre fråga och mer som saknades = mer att läsa
function aiReadMs(question, g, facitText = "") {
  const { missing } = aiFbLists(g);
  if (g?.ok && !missing.length) return 0;
  const ms = 1200 + 220 * wordCount(question) + 380 * wordCount(missing.join(" ")) + (g?.ok ? 0 : 150 * wordCount(facitText));
  return Math.min(30000, ms);
}
function aiFbBox(g, { review = false } = {}) {
  const { good, missing } = aiFbLists(g);
  const score = Math.max(0, Math.min(100, Math.round(Number(g?.score) || 0)));
  const ok = !!g?.ok;
  const box = el("div", "aifb " + (ok ? "is-ok" : "is-no"));
  // Huvud: bläckfisken, vem som rättat och poängen i en ring som fylls
  const head = el("div", "aifb-head");
  const owl = typeof mascotEl === "function" ? mascotEl(ok ? "happy" : "sad", "aifb-owl") : el("div", "aifb-owl");
  const who = el("div", "aifb-who");
  who.append(el("b", "", (typeof mName === "function" ? mName() : "AI:n") + " har rättat"),
    el("small", "", ok ? (missing.length ? "Godkänt – men det finns mer att lägga till" : "Godkänt – snyggt!") : "Inte godkänt än – titta på det röda"));
  const ring = el("div", "aifb-ring");
  ring.innerHTML = `<svg viewBox="0 0 40 40" aria-hidden="true"><circle class="aifb-ring-bg" cx="20" cy="20" r="16"/><circle class="aifb-ring-fg" cx="20" cy="20" r="16" pathLength="100" stroke-dasharray="0 100"/></svg>`;
  const num = el("span", "aifb-num", "0");
  ring.append(num);
  ring.setAttribute("aria-label", score + " procent");
  head.append(owl, who, ring);
  box.append(head);
  let i = 0;
  const sec = (cls, icon, title, items) => {
    if (!items.length) return;
    const d = el("div", "aifb-sec " + cls);
    d.append(el("div", "aifb-h", title));
    const ul = el("ul", "aifb-list");
    for (const t of items) {
      const li = el("li", "");
      li.style.setProperty("--i", i++);
      li.append(el("span", "aifb-ic", icon), el("span", "aifb-tx", t));
      ul.append(li);
    }
    d.append(ul);
    box.append(d);
  };
  sec("good", "✓", "Det här kunde du", good);
  sec("bad", "+", ok ? "Lägg till nästa gång" : "Det här saknades eller blev fel", missing);
  if (!review && autoNextOn() && (missing.length || !ok)) box.append(el("small", "aifb-hold", "Tryck i rutan om du vill stanna kvar och läsa"));
  // Ringen fylls och siffran räknas upp
  requestAnimationFrame(() => requestAnimationFrame(() => {
    ring.querySelector(".aifb-ring-fg")?.setAttribute("stroke-dasharray", `${score} 100`);
    const t0 = performance.now(), dur = 700;
    const step = now => {
      const k = Math.min(1, (now - t0) / dur);
      num.textContent = Math.round(score * (1 - Math.pow(1 - k, 3)));
      if (k < 1 && num.isConnected) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }));
  return box;
}

function runHard(deck) {
  titleEl.textContent = "Svårt läge";
  render("tpl-hard", "hard");
  goBack = deck.back; reopen = deck.back;
  setupAccents(view);
  // Grammatik och frågor får fler skrivfrågor
  const writeShare = { grammar: 0.75, questions: 0.65 }[practiceKind] ?? 0.5;
  const queue = buildSession(deck).map(q => ({ ...q, kind: Math.random() < writeShare ? "write" : "flash" })), total = queue.length;
  let right = 0, cur = null, answered = false, done = 0;
  const sess = practiceSession(), L = sideLabels();
  const promptCard = view.querySelector(".hard-card"), input = $("#hardInput"), form = $("#hardForm");
  const feedback = $("#feedback"), btnNext = $("#btnNext"), flash = $("#hardFlash");
  const refreshTools = practiceTools(() => cur, id => { dropFromQueue(queue, id); next(); });
  const dk = addDontKnow(() => giveUp());
  $("#btnSpeakQ").onclick = () => speak(cur.item.es);

  const q = () => cur.showSv ? cur.item.sv : cur.item.es;          // det du ser
  const facit = () => cur.showSv ? cur.item.es : cur.item.sv;      // det du ska kunna
  const answerLabel = () => cur.showSv ? L.es : L.sv;

  function next() {
    if (!queue.length) return showDone(deck, `Svårt läge: ${right} av ${total} rätt på första försöket.`, () => runHard(deck), right, total);
    cur = queue.shift(); answered = false;
    refreshTools(); dk.show();
    $("#progress").textContent = `${total - queue.length} / ${total}`;
    setPbar(done, total);
    $("#promptLang").textContent = promptLabel(cur.showSv);
    $("#hardKind").textContent = cur.kind === "flash" ? "🃏 Flashcard" : isLongAnswer(facit()) ? aiEnabled() ? "✍️ Skriv – AI:n rättar" : "✍️ Skriv" : "⌨️ Skriv";
    $("#prompt").textContent = q();
    $("#prompt").classList.toggle("long", q().length > 60);
    $("#btnSpeakQ").classList.toggle("hidden", !isLanguage() || cur.showSv);
    feedback.className = "feedback hidden"; feedback.innerHTML = "";
    btnNext.classList.add("hidden"); $("#judgeRow").classList.add("hidden");
    playClass(promptCard, "deal-in");
    const isFlash = cur.kind === "flash";
    flash.classList.toggle("hidden", !isFlash); form.classList.toggle("hidden", isFlash);
    if (isFlash) {
      $("#btnReveal").classList.remove("hidden");
      $("#hardAnswer").classList.add("hidden"); $("#selfRow").classList.add("hidden");
      $("#btnReveal").focus();
    } else {
      const long = isLongAnswer(facit());
      input.value = ""; input.disabled = false; $("#btnGrade").disabled = false;
      input.rows = long ? 4 : 1;
      input.classList.toggle("long", long);
      input.lang = cur.showSv && isLanguage() ? cfg().lang : "sv";
      input.placeholder = long ? `Skriv ${answerLabel().toLowerCase()} med egna ord…` : `Skriv ${isLanguage() ? "på " + answerLabel().toLowerCase() : answerLabel().toLowerCase()}…`;
      input.focus();
      sess.mark();
    }
    if (!cur.showSv && isLanguage()) speak(cur.item.es);
  }

  // Resultat av ett kort (gemensamt för alla vägar)
  let lastGiven = null, lastNote = null, lastHow = null, lastRead = 0, lastAi = null, lastScore = null;
  function finish(ok, mode, fromEl) {
    answered = true; dk.hide();
    sess.log({ ...histEntry(cur, lastGiven, ok, lastHow), note: lastNote, ai: lastAi });
    const read = lastRead;
    lastGiven = lastNote = lastHow = lastAi = null; lastRead = 0;
    if (ok) { if (!cur.retry) right++; done++; playClass(promptCard, "pop"); burst(promptCard, ["✨", "⭐", "💪", "💫"], 10); }
    else { requeueWrong(queue, cur, deck); playClass(promptCard, "shake"); }
    const xq = mode === "write" ? { kind: "write", q: q(), a: facit(), pct: typeof lastScore === "number" ? lastScore / 100 : null } : null;
    lastScore = null;
    sess.answer(cur.item, ok, fromEl || promptCard, mode, cur.retry, false, xq);
    setPbar(done, total);
    if (isLanguage()) speak(cur.item.es);
    revealNext(btnNext, ok, feedback, read);
  }
  function showFacit(cls, title, extra) {
    feedback.className = "feedback " + cls; feedback.innerHTML = "";
    feedback.append(el("b", "", title));
    if (extra instanceof Node) feedback.append(extra);
    else if (extra) feedback.append(el("div", "hard-ai", extra));
    const f = el("div", "hard-facit"); f.append(el("small", "", answerLabel() + ":"), el("span", "", facit()));
    feedback.append(f);
    playClass(feedback, "pop-in");
  }

  // Flashcard
  $("#btnReveal").onclick = () => {
    $("#btnReveal").classList.add("hidden");
    $("#answerLang").textContent = answerLabel();
    $("#answerText").textContent = facit();
    $("#hardAnswer").classList.remove("hidden"); $("#selfRow").classList.remove("hidden");
    playClass($("#hardAnswer"), "pop-in");
    dk.hide();
    if (cur.showSv && isLanguage()) speak(cur.item.es);
    $("#btnSelfYes").focus();
  };
  const self = ok => { if (answered) return; $("#selfRow").classList.add("hidden"); lastGiven = ok ? "Jag kunde" : "Jag kunde inte"; lastHow = "self"; finish(ok, "cards", ok ? $("#btnSelfYes") : null); };
  $("#btnSelfYes").onclick = () => self(true);
  $("#btnSelfNo").onclick = () => self(false);

  // Jag vet inte
  function giveUp() {
    if (answered) return;
    input.disabled = true;
    if (cur.kind === "flash") { $("#btnReveal").classList.add("hidden"); $("#selfRow").classList.add("hidden"); }
    showFacit("no", "Inga problem – här är svaret. Kortet kommer tillbaka snart.");
    finish(false, cur.kind === "flash" ? "cards" : "write");
  }

  // Skrivfråga
  input.onkeydown = e => {
    if (e.key === "Enter" && !e.shiftKey && (!input.classList.contains("long") || e.ctrlKey || e.metaKey)) { e.preventDefault(); form.requestSubmit(); }
  };
  form.onsubmit = async e => {
    e.preventDefault();
    if (answered) return next();
    const given = input.value.trim(), correct = facit();
    if (!given) { toast("Skriv ett svar – eller tryck på ”Jag vet inte”"); input.focus(); return; }
    lastGiven = given;
    input.disabled = true; $("#btnGrade").disabled = true; dk.hide();
    if (!isLongAnswer(correct)) {
      const r = check(given, correct, cur.showSv ? "es" : "sv");
      if (r === "ok") showFacit("ok", "✓ " + phrPick("praise"));
      else if (r === "almost") showFacit("almost", "✓ " + almostText(correct).split(":")[0]);
      else {
        let g = null;
        if (aiShort(correct, given, cur.showSv)) {
          const was = cur;
          feedback.className = "feedback pending"; feedback.textContent = "🤖 AI:n rättar ditt svar…";
          g = await aiShortGrade(q(), correct, given);
          if (cur !== was || !alive(feedback)) return;
        }
        if (g) {
          const gok = aiOk(g);
          showFacit(gok ? "ok" : "no", gok ? `✓ ${phrPick("praise")}` : "✗ Inte riktigt", aiFbBox({ ...g, ok: gok }));
          lastNote = aiNoteText(g); lastAi = { ok: gok, score: g.score, good: g.good, missing: g.missing, feedback: g.feedback };
          lastRead = aiReadMs(q(), g, correct); lastScore = typeof g.score === "number" ? g.score : null;
          return finish(gok, "write");
        }
        showFacit("no", "✗ Inte riktigt");
      }
      if (r !== "ok") lastRead = Math.min(8000, 200 * wordCount(correct));
      return finish(r !== "no", "write");
    }
    // Långt svar: exakt som facit rättas direkt, annars rättar AI:n (eller du själv)
    if (sameAsFacit(given, correct) || (aiEnabled() && navigator.onLine)) {
      feedback.className = "feedback pending"; feedback.textContent = "🤖 AI:n rättar ditt svar…";
      const id = cur;
      try {
        const g = await aiGrade(q(), correct, given);
        if (cur !== id || !alive(feedback)) return;
        const gok = aiOk(g);
        showFacit(gok ? "ok" : "no", gok ? `✓ ${phrPick("praise")}` : "✗ Inte riktigt", aiFbBox({ ...g, ok: gok }));
        lastNote = aiNoteText(g);
        lastAi = { ok: gok, score: g.score, good: g.good, missing: g.missing, feedback: g.feedback };
        lastRead = aiReadMs(q(), g, correct);
        lastScore = typeof g.score === "number" ? g.score : null;
        return finish(gok, "write");
      } catch (err) {
        if (cur !== id || !alive(feedback)) return;
        showFacit("almost", "AI:n kunde inte rätta just nu – jämför själv med facit:", String(err.message || err));
      }
    } else {
      showFacit("almost", "Jämför ditt svar med facit:", ktFree() ? "Var det rätt med andra ord? Tryck på Jag hade rätt." : aiEnabled() ? "Du är offline, så AI:n kan inte rätta." : "Koppla AI:n för att få långa svar rättade automatiskt.");
    }
    $("#judgeRow").classList.remove("hidden");
    $("#btnJudgeYes").focus();
  };
  const judge = ok => { if (answered) return; $("#judgeRow").classList.add("hidden"); lastNote = "Du bedömde själv mot facit."; finish(ok, "write"); };
  $("#btnJudgeYes").onclick = () => judge(true);
  $("#btnJudgeNo").onclick = () => judge(false);
  btnNext.onclick = next;
  next();
}

// =====================================================================
//  Hjälp för jämförelser
// =====================================================================
function lev(a, b) {
  const m = a.length, n = b.length;
  if (!m) return n; if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n];
}
function similarity(a, b) { const L = Math.max(a.length, b.length); return L ? 1 - lev(a, b) / L : 1; }

// =====================================================================
//  Flerval – med felsvar som liknar det rätta
// =====================================================================
const LEAD_WORDS = ["el", "la", "los", "las", "un", "una", "att", "en", "ett", "the", "a", "to", "der", "die", "das", "le", "les", "il"];
function distractorScore(c, a) {
  let s = 0;
  const ca = stripAccents(c), aa = stripAccents(a);
  if (wordCount(c) === wordCount(a)) s += 3;
  const fc = c.split(" ")[0], fa = a.split(" ")[0];
  if (LEAD_WORDS.includes(fa) && fa === fc) s += 4;           // samma artikel / "att"
  if (aa.slice(-2) === ca.slice(-2)) s += 3;                  // samma ändelse (-ar, -en …)
  if (aa.slice(-3) === ca.slice(-3)) s += 1;
  if (aa[0] === ca[0]) s += 1.5;                              // samma första bokstav
  s += Math.max(0, 3 - Math.abs(a.length - c.length) / 2);    // ungefär lika långt
  const d = lev(aa, ca);
  if (d <= 3) s += 5 - d;                                     // nästan samma stavning
  return s + Math.random() * 2;                               // lite slump så det varierar
}
// Påhittade felstavningar om det finns för få riktiga ord att välja bland
function nearMisses(word) {
  const out = new Set(), w = word.trim();
  const swaps = [["a", "o"], ["o", "a"], ["e", "a"], ["i", "e"], ["ar", "er"], ["er", "ir"], ["ir", "ar"], ["en", "et"], ["et", "en"]];
  for (const [x, y] of swaps) if (w.endsWith(x)) out.add(w.slice(0, -x.length) + y);
  const acc = { a: "á", e: "é", i: "í", o: "ó", u: "ú" };
  const plain = stripAccents(w);
  if (plain !== w) out.add(plain);
  else { const m = w.match(/[aeiou](?=[^aeiou]*[aeiou][^aeiou]*$)/); if (m) out.add(w.slice(0, m.index) + acc[m[0]] + w.slice(m.index + 1)); }
  out.delete(w);
  return [...out];
}
function mcPool(deck) {
  const pairs = deck.items.map(i => ({ sv: i.sv, es: i.es }));
  for (const c of cards) if (c.sv && c.es) pairs.push({ sv: c.sv, es: c.es });
  if (hasBuiltinDecks()) for (const d of BUILTIN_DECKS) for (const [es, sv] of d.words) pairs.push({ sv, es });
  return pairs;
}
// =====================================================================
//  Felsvar som är rättvisa (används av Flerval, Smart pluggande och Äventyr)
//  • Inga två alternativ som betyder samma sak: samma ord med/utan artikel, böjning
//    eller annan ordning, förklaringar som delar de flesta viktiga orden, och kort som
//    AI:n har grupperat som "betyder samma sak" (🧹 Städa korten med AI).
//  • Inget alternativ innehåller frågan: ordet som frågas om (och tydliga delar av det)
//    döljs i förklaringar – i felsvaren döljs deras egna ord, så att inget sticker ut.
//  • Felsvar av ungefär samma längd som det rätta svaret väljs först.
//  Bara det som visas ändras – korten är som de är och rättningen är densamma.
// =====================================================================
const MC_STOP = new Set(["eller", "till", "från", "inte", "efter", "under", "över", "andra", "annan", "annat", "vilket", "vilken", "vilka",
  "också", "mellan", "sina", "sitt", "dess", "deras", "detta", "denna", "dessa", "olika", "genom", "utan", "både", "samt", "hela",
  "mycket", "även", "något", "några", "någon", "eftersom", "medan", "finns", "fanns", "varit", "blir", "blev", "hade", "vara",
  "para", "como", "pero", "este", "esta", "esto", "unos", "unas", "sobre", "entre", "desde", "hasta", "with", "that", "from", "this"]);
const MC_NEG = /(^|\s)(inte|ej|icke|aldrig|utan|no|nunca|sin|not)(\s|$)/i;
function mcNorm(s) {
  let t = String(s || "").toLowerCase().replace(/[¿¡?!.,;:…"'()\[\]«»]/g, " ").replace(/\s+/g, " ").trim();
  for (let i = 0; i < 2; i++) { const w = t.split(" "); if (w.length > 1 && LEAD_WORDS.includes(w[0])) t = w.slice(1).join(" "); }
  return t;
}
function mcStems(s) {
  return new Set(stripAccents(mcNorm(s)).split(" ").filter(w => w.length >= 4 && !MC_STOP.has(w)).map(w => w.slice(0, 5)));
}
// Grupper med kort som betyder samma sak (AI:n sätter dem). Nyckel: normaliserad text → grupp-id.
let mcGroupCache = null, mcGroupKey = "";
function mcGroups() {
  const k = lsKey("mcGroups");
  if (mcGroupCache && mcGroupKey === k) return mcGroupCache;
  mcGroupKey = k; mcGroupCache = load(k, {}) || {};
  return mcGroupCache;
}
function mcGroupsSave(g) { save(lsKey("mcGroups"), g); mcGroupCache = g; mcGroupKey = lsKey("mcGroups"); }
function mcGKey(text) { return stripAccents(mcNorm(text)).slice(0, 120); }
function mcGroupOf(text) { return mcGroups()[mcGKey(text)] || null; }
// Betyder a och b (nästan) samma sak?
function mcSame(a, b) {
  const altsA = String(a || "").split("/").map(x => x.trim()).filter(Boolean), altsB = String(b || "").split("/").map(x => x.trim()).filter(Boolean);
  if (altsA.length > 1 || altsB.length > 1) { for (const x of altsA) for (const y of altsB) if (mcSame(x, y)) return true; return false; }
  const ga = mcGroupOf(a); if (ga && ga === mcGroupOf(b)) return true;
  const A = mcNorm(a), B = mcNorm(b);
  if (!A || !B) return false;
  if (A === B) return true;
  const wa = A.split(" "), wb = B.split(" ");
  if (wa.length <= 3 && wb.length <= 3) {
    if (wa.length === wb.length && [...wa].sort().join(" ") === [...wb].sort().join(" ")) return true;   // annan ordning
    // Böjning: samma stam (hund – hunden – hundar, rojo – roja)
    const sa = stripAccents(A), sb = stripAccents(B);
    if (sa.length >= 4 && sb.length >= 4) {
      const [lo, hi] = sa.length <= sb.length ? [sa, sb] : [sb, sa];
      if (hi.length - lo.length <= 3 && hi.startsWith(lo.length > 5 ? lo.slice(0, -1) : lo)) return true;
      if (lo.length >= 4 && hi.length === lo.length && lo.slice(0, -1) === hi.slice(0, -1) && /[aoe]$/.test(lo) && /[aoe]$/.test(hi)) return true;
    }
    return false;
  }
  // Förklaringar: de flesta viktiga orden är desamma (men inte om bara den ena säger "inte")
  if (MC_NEG.test(A) !== MC_NEG.test(B)) return false;
  const ca = mcStems(A), cb = mcStems(B);
  const small = Math.min(ca.size, cb.size);
  if (small < 2) return false;
  let both = 0; for (const x of ca) if (cb.has(x)) both++;
  return both / small >= 0.7;
}
// Döljer begreppet i en förklaring. Korta svar (enstaka ord) lämnas orörda.
// Bara ord som är SAMMA som begreppet döljs (också böjt: aktiebolag – aktiebolaget – aktiebolagen).
// Delar av sammansatta ord och ord som bara liknar begreppet lämnas kvar, så att texten går att förstå.
const MC_SUFFIX = /^(?:e|a|n|r|s|t|en|et|na|ar|er|or|ns|rna|ens|ets|ars|ers|ors|arna|erna|orna|arnas|ernas|ornas|ande|ende)$/;
function mcTermWords(term) {
  const w = stripAccents(String(withoutParens(term) || "").toLowerCase()).split(/[^\p{L}\p{N}\-]+/u).filter(Boolean);
  while (w.length > 1 && ["en", "ett", "a", "an", "the", "att", "to"].includes(w[0])) w.shift();
  return w.length && w.length <= 5 ? w : null;
}
function mcSameWord(W, t) {
  if (W === t) return true;
  if (t.length >= 4 && W.length > t.length && W.startsWith(t) && MC_SUFFIX.test(W.slice(t.length))) return true;   // kostnad → kostnaden
  if (W.length >= 4 && t.length > W.length && t.startsWith(W) && MC_SUFFIX.test(t.slice(W.length))) return true;   // kostnader → kostnad
  return false;
}
function mcMask(text, term) {
  const s = String(text || "");
  // Bara ämnen: i språk står fråga och svar på olika språk (namn och lånord ska inte döljas i en mening)
  if (!term || wordCount(s) < 4 || isLanguage()) return s;
  const words = mcTermWords(term);
  if (!words) return s;
  const toks = [...s.matchAll(/[\p{L}\p{N}][\p{L}\p{N}\-]*/gu)].map(m => ({ a: m.index, b: m.index + m[0].length, w: stripAccents(m[0].toLowerCase()) }));
  const spans = [];
  for (let i = 0; i + words.length <= toks.length; i++) {
    let all = true;
    for (let k = 0; k < words.length && all; k++) {
      // Inne i ett flerordsbegrepp ska orden stå i rad (bara mellanslag/bindestreck emellan)
      if (k && !/^[\s\-–]*$/.test(s.slice(toks[i + k - 1].b, toks[i + k].a))) all = false;
      else if (!mcSameWord(toks[i + k].w, words[k])) all = false;
    }
    if (all) { spans.push([toks[i].a, toks[i + words.length - 1].b]); i += words.length - 1; }
  }
  if (!spans.length) return s;
  let out = "", at = 0;
  for (const [a, b] of spans) { out += s.slice(at, a) + "–"; at = b; }
  out += s.slice(at);
  out = out.replace(/–(\s*[-–]?\s*–)+/g, "–");
  // "Kommanditdelägare är en delägare som …" → "En delägare som …"
  const m = out.match(/^\s*–\s*(?:är|betyder|kallas|innebär|=|:|-)\s+(.+)$/i);
  if (m && m[1].length > 8) out = m[1].charAt(0).toUpperCase() + m[1].slice(1);
  return out.trim();
}
function mcHasTerm(text, term) { return mcMask(text, term) !== String(text || ""); }
function mcLong(t) { return wordCount(t) >= 4 || String(t || "").length > 30; }
// ---------- Samma form som facit ----------
// Alla alternativ ska kunna passa in: är facit en fråga (?/¿) är alla alternativ frågor, är det en mening är alla meningar,
// har det en artikel (el/la, en/ett) eller "att" har alla det.
function mcShape(t) {
  const s = String(t || "").trim(), w = wordCount(s), low = s.toLowerCase();
  const first = low.split(/\s+/)[0] || "";
  return {
    q: /\?\s*["»”)]?\s*$/.test(s) || /^\s*¿/.test(s),
    ex: /!\s*["»”)]?\s*$/.test(s) || /^\s*¡/.test(s),
    dot: /\.\s*$/.test(s) && !/\.\.\.$|…$/.test(s),
    // En hel mening (slutar med . ? ! eller börjar med stor bokstav) – inte en fras som "hacer la maleta"
    sent: w > 1 && (/[.?!]\s*["»”)]?\s*$/.test(s) && !/(\.\.\.|…)\s*$/.test(s) || /^[¿¡"«]?\p{Lu}/u.test(s)),
    size: w <= 1 ? 1 : w <= 3 ? 2 : 3,
    lead: ["el", "la", "los", "las", "un", "una", "en", "ett", "att", "the", "a", "an", "to"].includes(first) ? first.replace(/^(la|las|una)$/, m => ({ la: "el", las: "los", una: "un" })[m]).replace(/^ett$/, "en").replace(/^an$/, "a") : ""
  };
}
// Hur bra passar formen? Fel frågetecken/utropstecken = passar inte alls (strikt), resten ger avdrag
function mcShapeFits(c, A) { return c.q === A.q && c.ex === A.ex && c.sent === A.sent && (c.size === A.size || (A.size > 1 && c.size > 1)); }
function mcShapeScore(c, A) {
  let s = 0;
  if (c.size === A.size) s += 3;
  if (c.dot === A.dot) s += 2;
  if (c.lead === A.lead) s += 3; else if (!!c.lead !== !!A.lead) s -= 4;
  return s;
}
// Ord att byta mellan när appen gör egna felsvar av facit (utan AI)
const MC_QW = {
  es: ["qué", "quién", "quiénes", "dónde", "adónde", "cuándo", "cómo", "cuánto", "cuánta", "cuántos", "cuántas", "cuál", "cuáles", "por qué"],
  sv: ["vad", "vem", "vilka", "var", "vart", "när", "hur", "varför", "vilken", "vilket"]
};
const MC_ART = { es: { el: "la", la: "el", los: "las", las: "los", un: "una", una: "un", mi: "mis", mis: "mi", tu: "tus", tus: "tu" }, sv: { en: "ett", ett: "en", min: "mitt", mitt: "min", din: "ditt", ditt: "din" } };
// Spanska verbändelser (presens och preteritum): vives → vive/vivo, hablé → habló
const MC_VERB_END = [["amos", ["o", "as", "an"]], ["emos", ["o", "es", "en"]], ["imos", ["o", "es", "en"]], ["aste", ["é", "ó", "aron"]], ["iste", ["í", "ió", "ieron"]],
  ["aron", ["ó", "é", "aste"]], ["ieron", ["ió", "í", "iste"]], ["as", ["a", "o", "an"]], ["es", ["e", "o", "en"]], ["an", ["a", "as", "amos"]], ["en", ["e", "es", "o"]],
  ["ió", ["í", "ieron", "iste"]], ["ó", ["é", "aron", "aste"]], ["é", ["ó", "aste", "amos"]], ["o", ["as", "a", "amos"]]];
function mcCase(src, word) { return /^[A-ZÁÉÍÓÚÑÅÄÖ¿¡]/.test(src) ? word.charAt(0).toUpperCase() + word.slice(1) : word; }
// Gör felsvar av facit genom att byta ett ord: frågeord, artikel, verbform eller ett ord ur dina egna kort
// Artikel → genus (för att byta substantiv mot ett med samma genus)
const MC_GENDER = { el: "m", un: "m", los: "mp", unos: "mp", la: "f", una: "f", las: "fp", unas: "fp", en: "n1", ett: "n2" };
function mcVariants(A, lang, words, nouns = []) {
  const out = [], seen = new Set([stripAccents(A.toLowerCase())]);
  const add = t => { const k = stripAccents(t.toLowerCase()); if (!seen.has(k)) { seen.add(k); out.push(t); } };
  const toks = [...A.matchAll(/[\p{L}]+/gu)].map(m => ({ a: m.index, b: m.index + m[0].length, w: m[0], l: m[0].toLowerCase() }));
  const put = (t, rep) => A.slice(0, t.a) + mcCase(t.w, rep) + A.slice(t.b);
  // 1) Frågeord
  const qw = MC_QW[lang] || [];
  for (const t of toks) {
    if (!qw.includes(t.l)) continue;
    for (const r of shuffle(qw.filter(x => x !== t.l && !x.includes(" "))).slice(0, 2)) add(put(t, r));
    break;
  }
  // 2) Artiklar och possessiva ord
  const art = MC_ART[lang] || {};
  for (const t of toks) if (art[t.l]) { add(put(t, art[t.l])); break; }
  // 3) Spanska verbformer
  if (lang === "es") {
    for (const t of toks) {
      if (t.l.length < 4 || qw.includes(t.l) || art[t.l]) continue;
      const hit = MC_VERB_END.find(([e]) => t.l.endsWith(e) && t.l.length - e.length >= 2);
      if (!hit) continue;
      const stem = t.w.slice(0, t.w.length - hit[0].length);
      let ends = hit[1];
      // "vivo": finns "vivir"/"comer" i korten är det ett -ir/-er-verb (vives, vive, vivimos)
      if (hit[0] === "o") {
        const st = stem.toLowerCase();
        if (words.includes(st + "ir")) ends = ["es", "e", "imos"];
        else if (words.includes(st + "er")) ends = ["es", "e", "emos"];
      }
      for (const e of ends) add(put(t, stem + e));
      break;   // bara verbet (första ordet som ser ut som ett verb)
    }
  }
  // 4) Ett ord ur dina kort: efter en artikel ett annat substantiv med samma genus ("un abrazo" → "un perro"),
  //    annars ett ord med samma ändelse (comes → bebes), så att det fortfarande ser ut som rätt sorts ord
  const content = toks.filter(t => t.l.length >= 3 && !qw.includes(t.l) && !art[t.l]);
  const near = (w, t) => w !== t.l && Math.abs(w.length - t.l.length) <= 4;
  for (const t of shuffle(content).slice(0, 2)) {
    const i = toks.indexOf(t), prev = i > 0 ? toks[i - 1].l : "";
    const g = MC_GENDER[prev];
    let alt;
    if (g) alt = nouns.filter(x => x.g === g && near(x.w, t)).map(x => x.w);
    else {
      const end = stripAccents(t.l).slice(-2);
      alt = words.filter(w => near(w, t) && stripAccents(w).slice(-2) === end);
    }
    for (const r of shuffle([...new Set(alt)]).slice(0, 2)) add(put(t, r));
  }
  return out;
}

// Väljer felsvar. pool: [{sv, es, key?}], side: sidan som svaren står på, prompt: det som frågas.
// Ger [{text, label, ok}] i blandad ordning – text = kortets text, label = det som visas.
// Ordning: 1) kort med samma form (fråga/mening/ord, artikel) ur kortleken och resten av konfigen,
// 2) felsvar som appen gör av facit genom att byta ett ord, 3) närmaste kort oavsett form, 4) felstavningar.
function mcChoices(correct, side, pool, o = {}) {
  const n = o.n || 3, other = side === "sv" ? "es" : "sv", prompt = o.prompt || "";
  const A = String(correct || "").trim(), Al = A.toLowerCase(), long = mcLong(A);
  const shapeA = mcShape(A);
  const seen = new Set([Al]), cands = [], alsoRight = new Set();
  for (const p of pool) {
    const c = (p[side] || "").trim(), C = c.toLowerCase();
    if (!c || seen.has(C)) continue;
    seen.add(C);
    if (prompt && sameText(p[other], prompt)) { alsoRight.add(stripAccents(C)); continue; }   // ett annat kort med samma fråga – det svaret är också rätt
    const sh = mcShape(c);
    let score = distractorScore(C, Al) + mcShapeScore(sh, shapeA) + (o.bonus ? o.bonus(p) : 0);
    if (long) {
      const r = Math.abs(c.length - A.length) / Math.max(A.length, 1);
      score += 6 * (1 - Math.min(1, r));                              // ungefär lika långt
      if (mcHasTerm(c, p[other]) === mcHasTerm(A, prompt)) score += 2;  // döljs något i alla – inget sticker ut
    }
    cands.push({ text: c, own: p[other] || "", score, fits: mcShapeFits(sh, shapeA) });
  }
  cands.sort((x, y) => y.score - x.score);
  const picked = [];
  const ok = t => !mcSame(t, A) && !picked.some(p => mcSame(p.text, t) || sameText(p.text, t)) && !alsoRight.has(stripAccents(t.toLowerCase()));
  const take = list => {
    for (const c of list) {
      if (picked.length >= n) break;
      if (!ok(c.text)) continue;
      if (long && c.own && mcSame(mcMask(c.text, c.own), mcMask(A, prompt))) continue;
      picked.push(c);
    }
  };
  // 1) Samma form
  take(cands.filter(c => c.fits));
  // 2) Felsvar gjorda av facit (bara korta meningar/fraser – långa förklaringar blir konstiga)
  if (picked.length < n && shapeA.size > 1 && wordCount(A) <= 12) {
    const lang = isLanguage() && side === "es" ? (cfg().lang || "es") : "sv";
    const texts = [...new Set(pool.map(p => String(p[side] || "").trim().toLowerCase()).filter(Boolean))];
    const words = texts.filter(w => /^\p{L}+$/u.test(w));
    // Substantiv med artikel ur korten ("el perro", "la casa", "en katt") → ord + genus
    const nouns = texts.map(t => t.match(/^(el|la|los|las|un|una|unos|unas|en|ett)\s+(\p{L}+)$/u)).filter(Boolean).map(m => ({ w: m[2], g: MC_GENDER[m[1]] }));
    take(mcVariants(A, lang, words, nouns).map(t => ({ text: t, own: "" })));
  }
  // 3) Närmaste kort oavsett form
  if (picked.length < n) take(cands);
  // 4) Felstavningar
  if (picked.length < n && !long) take(nearMisses(A).map(f => ({ text: f, own: "" })));
  // Begreppet som frågas om döljs i alla alternativ – och varje felsvars eget begrepp i det felsvaret
  const label = (t, own) => (long ? mcMask(own ? mcMask(t, own) : t, prompt) : t);
  return shuffle([{ text: A, label: label(A, ""), ok: true }, ...picked.map(c => ({ text: c.text, label: label(c.text, c.own), ok: false }))]);
}
// Frågan visar en förklaring och svaret är begreppet: dölj begreppet i frågan
function mcPrompt(promptText, answer) { return mcLong(promptText) ? mcMask(promptText, answer) : promptText; }

function runMC(deck) {
  titleEl.textContent = "Flerval";
  render("tpl-mc", "mc");
  goBack = deck.back; reopen = deck.back;
  const queue = buildSession(deck), total = queue.length, pool = mcPool(deck);
  let right = 0, cur = null, answered = false, done = 0;
  const sess = practiceSession();
  const promptCard = view.querySelector(".card.static"), opts = $("#options"), btnNext = $("#btnNext");
  const refreshTools = practiceTools(() => cur, id => { dropFromQueue(queue, id); next(); });
  const spk = $("#btnSpeakQ"), spkShow = on => spk.classList.toggle("hidden", !isLanguage() || !on);
  spk.onclick = () => speak(cur.item.es);

  const dkM = addDontKnow(() => {
    if (answered) return;
    answered = true; dkM.hide(); spkShow(true);
    opts.querySelectorAll(".mc-opt").forEach(b => { b.disabled = true; if (b.dataset.correct) b.classList.add("right"); });
    sess.log(histEntry(cur, null, false));
    sess.answer(cur.item, false, promptCard, "mc", cur.retry);
    requeueWrong(queue, cur, deck);
    speak(cur.item.es);
    revealNext(btnNext, false, promptCard);
  });
  function next() {
    if (!queue.length) return showDone(deck, `Du hade ${right} av ${total} rätt på första försöket.`, () => runMC(deck), right, total);
    cur = queue.shift(); answered = false; dkM.show();
    refreshTools();
    const { item, showSv } = cur, L = sideLabels();
    const answerSide = showSv ? "es" : "sv", correct = item[answerSide];
    spkShow(!showSv);   // frågan på svenska: högtalaren skulle säga svaret
    $("#promptLang").textContent = promptLabel(showSv);
    $("#prompt").textContent = mcPrompt(showSv ? item.sv : item.es, showSv ? item.es : item.sv);
    $("#prompt").classList.toggle("long", (showSv ? item.sv : item.es).length > 40);
    $("#progress").textContent = `${total - queue.length} / ${total}`;
    setPbar(done, total);
    playClass(promptCard, "deal-in");
    btnNext.classList.add("hidden");
    const choices = mcChoices(correct, answerSide, pool, { prompt: showSv ? item.sv : item.es });
    cur.xq = { kind: "mc", q: showSv ? item.sv : item.es, opts: choices.map(c => c.text) };
    sess.mark();
    opts.innerHTML = "";
    choices.forEach((c, i) => {
      const b = el("button", "mc-opt");
      b.append(el("span", "mc-key", String(i + 1)), el("span", "mc-text", c.label));
      if (c.label.length > 40) b.classList.add("long");
      b.style.setProperty("--i", i);
      b.onclick = () => choose(b, c.ok);
      b.dataset.correct = c.ok ? "1" : "";
      opts.append(b);
    });
    if (!showSv) speak(item.es);
  }
  async function choose(btn, ok) {
    if (answered) return;
    answered = true; dkM.hide(); spkShow(true);
    sess.log(histEntry(cur, btn.querySelector(".mc-text")?.textContent ?? btn.textContent, ok));
    opts.querySelectorAll(".mc-opt").forEach(b => { b.disabled = true; if (b.dataset.correct) b.classList.add("right"); });
    if (ok) {
      if (!cur.retry) right++;
      done++;
      playClass(btn, "pop"); burst(btn);
      sess.answer(cur.item, true, btn, "mc", cur.retry, false, cur.xq);
      speak(cur.item.es);
      setPbar(done, total);
      if (autoNextOn()) return revealNext(btnNext, true, promptCard);   // med nedräkning (Inställningar)
      await wait(900);
      if (alive(opts)) next();
    } else {
      btn.classList.add("wrong"); playClass(btn, "shake");
      sess.answer(cur.item, false, btn, "mc", cur.retry);
      requeueWrong(queue, cur, deck);
      speak(cur.item.es);
      revealNext(btnNext, false, promptCard);
    }
  }
  btnNext.onclick = next;
  document.onkeydown = e => {
    if (e.target.closest("input, textarea, select")) return;
    const n = Number(e.key);
    if (n >= 1 && n <= 4 && !answered) opts.querySelectorAll(".mc-opt")[n - 1]?.click();
  };
  next();
}

// =====================================================================
//  Memory
// =====================================================================
// ---------- Memory: hur länge korten ligger uppvända, och text som krymper tills den får plats ----------
function memDelay() { const v = Math.round(Number(load("app.memDelay", 3))); return Math.min(15, Math.max(1, v || 3)); }
function memDelaySlider() {
  const wrap = el("div", "mem-slider");
  const top = el("div", "mem-slider-top");
  const val = el("b", "mem-slider-val");
  top.append(el("span", "", "Visningstid"), val);
  const input = el("input"); input.type = "range"; input.min = 1; input.max = 15; input.step = 1; input.value = memDelay();
  input.setAttribute("aria-label", "Sekunder korten är uppvända");
  const scale = el("div", "mem-slider-scale"); scale.append(el("span", "", "1 s"), el("span", "", "8 s"), el("span", "", "15 s"));
  const draw = () => { val.textContent = `${input.value} s`; input.style.setProperty("--p", ((input.value - 1) / 14 * 100) + "%"); };
  input.oninput = () => { save("app.memDelay", Number(input.value)); draw(); };
  input.onchange = () => playClass(val, "pop");
  draw();
  wrap.append(top, input, scale);
  return wrap;
}
// Minskar textstorleken tills texten (och varje enskilt ord) får plats i rutan
function fitText(textEl, box, max = 17, min = 9) {
  textEl.style.overflowWrap = "normal";
  let size = max;
  textEl.style.fontSize = size + "px";
  // Inget ord får sticka ut åt sidan, och hela texten ska rymmas på höjden
  const fits = () => textEl.scrollWidth <= textEl.clientWidth + 1 && textEl.scrollHeight <= box.clientHeight + 1;
  while (size > min && !fits()) { size -= 0.5; textEl.style.fontSize = size + "px"; }
  if (!fits()) textEl.style.overflowWrap = "anywhere";   // sista utvägen: bryt mitt i ord
}

function klFillIconsSafe() { if (typeof klFillIcons === "function") klFillIcons(); }
function runMemory(deck) {
  titleEl.textContent = "Memory";
  render("tpl-memory", "memory");
  goBack = deck.back; reopen = deck.back;
  // Kort som ska repeteras först, sen fylls det på så att det blir 6 par
  const pairs = buildSession(deck, 6, { repeats: false }).map(x => x.item);
  for (const it of shuffle(deck.items)) { if (pairs.length >= 6) break; if (!pairs.includes(it)) pairs.push(it); }
  const sess = practiceSession(), L = sideLabels();
  const tiles = shuffle(pairs.flatMap((it, i) => [{ i, side: "sv", text: it.sv }, { i, side: "es", text: it.es }]));
  const grid = $("#memGrid");
  let open = [], matched = 0, moves = 0, lock = false, skipWait = null;
  // Inställning för visningstid direkt i memory
  klFillIconsSafe();
  $("#btnMemSettings").onclick = () => {
    const box = $("#memSettings");
    if (!box.childElementCount) box.append(memDelaySlider());
    box.classList.toggle("hidden");
    if (!box.classList.contains("hidden")) playClass(box, "pop-in");
  };
  const color = deck.color || cfgColor(cfg());
  const backIcon = deck.klId && typeof klDeck === "function" ? klDeck(deck.klId)?.icon : "layers";
  const status = () => { $("#progress").textContent = `Par: ${matched} / ${pairs.length} · Drag: ${moves}`; };
  status();
  tiles.forEach((t, idx) => {
    const b = el("button", "mtile");
    b.style.setProperty("--i", idx);
    const inner = el("span", "mtile-inner");
    const back = el("span", "mt-face mt-back");
    if (typeof klPaint === "function") klPaint(back, color);
    back.append(el("span", "mt-blob"), typeof klIconEl === "function" ? klIconEl(backIcon || "layers", "mt-back-ic") : el("span", "mt-back-ic", "Ñ"));
    const front = el("span", "mt-face mt-front");
    const textBox = el("span", "mt-textbox"), text = el("span", "mt-text", t.text);
    textBox.append(text);
    front.append(el("small", "", t.side === "sv" ? L.sv : L.es), textBox, el("i", "mt-timer"));
    inner.append(back, front); b.append(inner);
    b._fit = () => fitText(text, textBox);
    b.onclick = () => flipTile(b, t);
    grid.append(b);
  });
  // Anpassa textstorleken när korten finns på sidan (och om fönstret ändrar storlek)
  // Långa förklaringar: färre och större kort, så att texten inte blir pytteliten
  const longest = Math.max(...tiles.map(t => t.text.length));
  grid.classList.toggle("roomy", longest > 40);
  grid.classList.toggle("xroomy", longest > 90);
  const fitAll = () => grid.querySelectorAll(".mtile").forEach(b => b._fit?.());
  requestAnimationFrame(() => requestAnimationFrame(fitAll));
  document.fonts?.ready?.then(() => alive(grid) && fitAll());
  let fitT = null;
  const onResize = () => { if (!alive(grid)) return window.removeEventListener("resize", onResize); clearTimeout(fitT); fitT = setTimeout(fitAll, 150); };
  window.addEventListener("resize", onResize);

  async function flipTile(b, t) {
    // Två uppvända kort som inte var ett par: tryck på något av dem för att vända tillbaka direkt
    if (skipWait && b.classList.contains("open")) { skipWait(); return; }
    if (lock || b.classList.contains("open") || b.classList.contains("matched")) return;
    b.classList.add("open");
    sfx("flip");
    open.push({ b, t });
    if (t.side === "es") speak(t.text);
    if (open.length < 2) return;
    moves++; lock = true;
    const [x, y] = open; open = [];
    // Samma ord kan finnas på två kort (el banco = banken och bänken): då är båda paren rätt
    const [sv, es] = x.t.side === "sv" ? [x.t, y.t] : [y.t, x.t], same = (i, side, t) => tiles.some(q => q.i === i && q.side === side && q.text === t.text);
    if (x.t.side !== y.t.side && (x.t.i === y.t.i || same(sv.i, "es", es) || same(es.i, "sv", sv))) {
      await wait(350);
      if (!alive(grid)) return;
      x.b.classList.add("matched"); y.b.classList.add("matched");
      playClass(x.b, "pop"); playClass(y.b, "pop");
      burst(y.b, ["✨", "⭐", "💫"], 8);
      sess.answer(pairs[x.t.i], true, y.b, "memory", false, true);   // XP, men kortets nivå ändras inte
      matched++;
      lock = false; status();
      if (matched === pairs.length) {
        announceAch(addTotal("memoryWins"));
        await wait(700);
        if (!alive(grid)) return;
        showDone(deck, `Du hittade alla ${pairs.length} par på ${moves} drag!`, () => runMemory(deck), pairs.length, moves, { countPerfect: false });
      }
    } else {
      sess.breakCombo();
      sfx("nope");
      const ms = memDelay() * 1000;
      [x.b, y.b].forEach(tb => { tb.classList.add("waiting"); tb.style.setProperty("--wait", ms + "ms"); });
      await new Promise(res => { const tm = setTimeout(res, ms); skipWait = () => { clearTimeout(tm); res(); }; });
      skipWait = null;
      [x.b, y.b].forEach(tb => tb.classList.remove("waiting"));
      if (!alive(grid)) return;
      playClass(x.b, "shake"); playClass(y.b, "shake");
      x.b.classList.remove("open"); y.b.classList.remove("open");
      lock = false; status();
    }
  }
}

// =====================================================================
//  Lyssna och skriv
// =====================================================================
function runListen(deck) {
  titleEl.textContent = "Lyssna och skriv";
  render("tpl-listen", "listen");
  goBack = deck.back; reopen = deck.back;
  setupAccents(view);
  const queue = buildSession(deck), total = queue.length, sess = practiceSession();
  let right = 0, cur = null, answered = false, done = 0;
  const input = $("#answer"), feedback = $("#feedback"), btnNext = $("#btnNext"), card = view.querySelector(".listen-card");
  input.lang = cfg().lang;
  const refreshTools = practiceTools(() => cur, id => { dropFromQueue(queue, id); next(); });
  const play = (rate = 0.85) => { speak(cur.item.es, rate); playClass($("#btnPlay"), "pop"); };
  $("#btnPlay").onclick = () => play();
  $("#btnSlow").onclick = () => play(0.5);
  $("#btnHint").onclick = () => { $("#hint").textContent = `Betyder: ${cur.item.sv}`; $("#hint").classList.remove("hidden"); };

  const dkL = addDontKnow(() => { if (answered) return; input.value = ""; $("#writeForm").requestSubmit(); });
  function next() {
    if (!queue.length) return showDone(deck, `Du hade ${right} av ${total} rätt på första försöket.`, () => runListen(deck), right, total);
    cur = queue.shift(); answered = false; dkL.show();
    refreshTools();
    $("#progress").textContent = `${total - queue.length} / ${total}`;
    setPbar(done, total);
    $("#hint").classList.add("hidden");
    input.value = ""; input.disabled = false;
    feedback.className = "feedback hidden";
    btnNext.classList.add("hidden");
    playClass(card, "deal-in");
    input.focus();
    setTimeout(() => play(), 250);
  }
  $("#writeForm").onsubmit = e => {
    e.preventDefault();
    if (answered) return next();
    answered = true; dkL.hide();
    const result = check(input.value, cur.item.es, "es");
    sess.log({ q: "🎧 Du hörde ett ord", label: "Lyssna och skriv", given: input.value.trim(), correct: `${cur.item.es} (${cur.item.sv})`, ok: result !== "no" });
    input.disabled = true;
    if (result !== "no") {
      if (!cur.retry) right++;
      done++;
      feedback.className = "feedback " + (result === "ok" ? "ok" : "almost");
      feedback.textContent = result === "ok" ? `✓ Rätt! ${cur.item.es} = ${cur.item.sv}` : `Nästan! Tänk på accenterna: ${cur.item.es}`;
      playClass(card, "pop"); burst(card);
      sess.answer(cur.item, true, card, "listen", cur.retry);
    } else {
      feedback.className = "feedback no";
      feedback.textContent = `Det var: ${cur.item.es} (${cur.item.sv})`;
      playClass(card, "shake");
      sess.answer(cur.item, false, card, "listen", cur.retry);
      requeueWrong(queue, cur, deck);
    }
    setPbar(done, total);
    playClass(feedback, "pop-in");
    revealNext(btnNext, result !== "no", feedback);
  };
  btnNext.onclick = next;
  next();
}

// =====================================================================
//  Uttal (taligenkänning)
// =====================================================================
function speechMatches(heardList, target) {
  const art = langInfo().article;
  const norm = t => stripAccents(normalize(t, "es")).replace(art, "").trim();
  const targets = target.split("/").map(norm).filter(Boolean);
  return heardList.some(h => {
    const H = norm(h);
    return targets.some(tg => tg === H || (` ${H} `).includes(` ${tg} `) || similarity(tg, H) >= 0.75);
  });
}
function runSpeak(deck) {
  titleEl.textContent = "Uttal";
  render("tpl-speak", "speak");
  goBack = deck.back; reopen = deck.back;
  const SR = speechRecognitionClass();
  const queue = buildSession(deck), total = queue.length, sess = practiceSession();
  let right = 0, cur = null, tries = 0, done = 0, rec = null, finished = false;
  const card = view.querySelector(".card.static"), mic = $("#btnMic"), status = $("#micStatus"), btnNext = $("#btnNext");
  const refreshTools = practiceTools(() => cur, id => { dropFromQueue(queue, id); next(); });
  $("#btnSpeakQ").onclick = () => speak(cur.item.es);

  function next() {
    rec?.abort?.();
    if (!queue.length) return showDone(deck, `Du sa ${right} av ${total} rätt.`, () => runSpeak(deck), right, total);
    cur = queue.shift(); tries = 0; finished = false;
    refreshTools();
    $("#prompt").textContent = cur.item.es;
    $("#promptSv").textContent = cur.item.sv;
    $("#progress").textContent = `${total - queue.length} / ${total}`;
    setPbar(done, total);
    status.textContent = "Tryck på mikrofonen och säg ordet.";
    status.className = "muted center";
    mic.disabled = false; mic.classList.remove("listening");
    btnNext.classList.add("hidden"); $("#btnSkip").classList.remove("hidden");
    playClass(card, "deal-in");
  }
  function finish(ok, heard) {
    finished = true;
    mic.disabled = true;
    if (ok) {
      if (!cur.retry) right++;
      done++;
      status.textContent = `✓ Perfekt! Jag hörde "${heard}"`;
      status.className = "center feedback ok";
      playClass(card, "pop"); burst(mic);
    } else {
      status.textContent = `Inte riktigt – lyssna på hur det låter och försök nästa gång.`;
      status.className = "center feedback no";
      speak(cur.item.es);
    }
    sess.answer(cur.item, ok, mic, "speak", cur.retry);
    if (!ok && focusDeck(deck)) requeueWrong(queue, cur, deck);   // öva mer på det du får fel
    setPbar(done, total);
    $("#btnSkip").classList.add("hidden");
    revealNext(btnNext, ok, status);
  }
  mic.onclick = () => {
    if (finished || !SR) return;
    if (rec) { rec.abort(); rec = null; }
    rec = new SR();
    rec.lang = langInfo().tts;
    rec.interimResults = false;
    rec.maxAlternatives = 5;
    mic.classList.add("listening");
    status.textContent = "🎙 Lyssnar… säg ordet nu";
    status.className = "center";
    rec.onresult = e => {
      const heard = [...e.results[0]].map(a => a.transcript);
      mic.classList.remove("listening");
      if (speechMatches(heard, cur.item.es)) finish(true, heard[0]);
      else {
        tries++;
        if (tries >= 3) finish(false, heard[0]);
        else {
          status.textContent = `Jag hörde "${heard[0]}". Försök igen (${3 - tries} försök kvar).`;
          status.className = "center feedback almost";
          playClass(card, "shake");
        }
      }
    };
    rec.onerror = e => {
      mic.classList.remove("listening");
      status.className = "center feedback no";
      status.textContent = e.error === "not-allowed" || e.error === "service-not-allowed"
        ? "Mikrofonen är blockerad. Tillåt mikrofonen för sidan i webbläsaren och försök igen."
        : e.error === "no-speech" ? "Jag hörde inget – tryck och försök igen."
        : e.error === "network" ? "Taligenkänningen behöver internet. Försök igen när du är online."
        : "Något gick fel med mikrofonen (" + e.error + "). Försök igen.";
    };
    rec.onend = () => mic.classList.remove("listening");
    try { rec.start(); } catch { /* redan igång */ }
  };
  $("#btnSkip").onclick = () => { if (!finished) finish(false, ""); };
  btnNext.onclick = next;
  next();
}

// =====================================================================
//  Märken & statistik, med XP-kursen
// =====================================================================
const SV_MONTHS = ["jan", "feb", "mar", "apr", "maj", "jun", "jul", "aug", "sep", "okt", "nov", "dec"];
const SV_DAYS = ["sön", "mån", "tis", "ons", "tors", "fre", "lör"];
function dateLabel(d, withDay = false) { return (withDay ? SV_DAYS[d.getDay()] + " " : "") + d.getDate() + " " + SV_MONTHS[d.getMonth()]; }

// Siffror per dag, både totalt och per konfig.
// Dagar från innan konfig-uppdelningen fanns räknas till Spanska (eller den första konfigen).
function xpSeries(range) {
  const days = getDays(), keys = Object.keys(days).sort();
  let n = range === "all" ? 7 : Number(range);
  if (range === "all" && keys.length) {
    const first = new Date(keys[0] + "T12:00:00");
    n = Math.max(7, Math.round((Date.now() - first) / 86400000) + 1);
  }
  const legacy = (configs.find(c => c.id === "spanska") || configs[0]).id;
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - i);
    const v = days[todayKey(d)] || {}, per = {};
    for (const [id, c] of Object.entries(v.c || {})) per[id] = { xp: c.xp || 0, n: c.n || 0, ms: c.ms || 0, t: c.t || 0 };
    const sum = k => Object.values(per).reduce((t, c) => t + c[k], 0);
    const rest = { xp: Math.max(0, (v.xp || 0) - sum("xp")), n: Math.max(0, (v.n || 0) - sum("n")), ms: Math.max(0, (v.ms || 0) - sum("ms")) };
    if (rest.xp || rest.n || rest.ms) {
      const t = per[legacy] = per[legacy] || { xp: 0, n: 0, ms: 0, t: 0 };
      t.xp += rest.xp; t.n += rest.n; t.ms += rest.ms;
    }
    out.push({ date: d, xp: v.xp || 0, n: v.n || 0, ms: v.ms || 0, t: v.t || 0, per });
  }
  return out;
}

function showAch() {
  titleEl.textContent = "Märken";
  goBack = showHome; reopen = showAch;
  render("tpl-ach", "ach");
  let range = load("app.chartRange", "30");
  const chips = view.querySelectorAll(".tk-ranges .chip");
  chips.forEach(c => {
    c.classList.toggle("active", c.dataset.range === String(range));
    c.onclick = () => {
      range = c.dataset.range; save("app.chartRange", range);
      chips.forEach(x => x.classList.toggle("active", x === c));
      drawTicker(range);
    };
  });
  drawTicker(range);

  // Siffror
  const t = getTotals(), st = $("#achStats");
  const tiles = [
    ["🔥", currentStreak(), "dagar i rad nu"], ["🏆", Math.max(t.bestStreak, currentStreak()), "bästa streak"],
    ["📚", t.answers, "svar totalt"], ["✅", t.answers ? Math.round(100 * t.correct / t.answers) + " %" : "–", "rätt"],
    ["⚡", t.maxCombo, "bästa combo"], ["💯", t.perfect, "felfria rundor"]
  ];
  for (const [icon, val, label] of tiles) {
    const d = el("div", "ach-stat");
    d.append(el("span", "", icon), el("b", "", String(val)), el("small", "", label));
    st.append(d);
  }

  // Märken: upplåsta först
  const un = unlockedAch(), grid = $("#achGrid");
  $("#achCount").textContent = `${Object.keys(un).length} / ${ACHIEVEMENTS.length}`;
  const sorted = [...ACHIEVEMENTS].sort((a, b) => (un[b.id] ? 1 : 0) - (un[a.id] ? 1 : 0));
  sorted.forEach((a, i) => {
    const got = !!un[a.id];
    const d = el("div", "badge" + (got ? " got" : ""));
    d.style.setProperty("--i", i);
    d.append(el("span", "badge-icon", a.icon), el("b", "", a.name), el("small", "", a.desc));
    if (got) d.append(el("small", "badge-date", "✓ " + dateLabel(new Date(un[a.id]))));
    else {
      const v = Math.min(a.val(t), a.goal);
      const bar = el("div", "bar"), fill = el("i"); fill.style.width = Math.round(100 * v / a.goal) + "%"; bar.append(fill);
      d.append(bar, el("small", "badge-prog", `${v} / ${a.goal}`));
    }
    grid.append(d);
  });
}

// Aktie-liknande diagram per dag – en färgad linje per konfig. Samma diagram visar XP och plugg-tid.
// M = vad som visas: val(konfigens siffror) → tal, total(dag) → tal, fmt(tal) → text, osv.
const TK_XP = {
  id: "xp", hidden: new Set(), label: "XP per dag och ämne",
  val: v => v?.xp || 0, total: p => p.xp, fmt: v => `${v} XP`, head: v => [String(v), "XP idag"], axis: v => String(Math.round(v)),
  diff: d => `${d >= 0 ? (d > 0 ? "+" : "") : ""}${d} XP`, minTop: 10,
  table: ["Dag", "XP", "Kort övade", "Inlärda"], row: p => [p.xp, p.n, p.ms],
  sub: p => `${p.n} kort övade · ${p.ms} inlärda`, rowSub: v => `${v.n} kort${v.ms ? ` · ${v.ms} inlärda` : ""}`, has: v => v && (v.xp || v.n)
};
function drawTicker(range, root = view) { drawDayChart(root.querySelector('[data-chart="xp"]') || root, range, TK_XP); }

function drawDayChart(root, range, M) {
  if (!root) return;
  const q = sel => root.querySelector(sel);
  const data = xpSeries(range), box = q(".tk-chart");
  if (!box) return;
  const today = M.total(data[data.length - 1]), yest = data.length > 1 ? M.total(data[data.length - 2]) : 0;
  const [headVal, headUnit] = M.head(today);
  q(".tk-val").textContent = headVal;
  if (q(".tk-unit")) q(".tk-unit").textContent = headUnit;
  const diff = today - yest, ch = q(".tk-change");
  ch.className = "tk-change " + (diff > 0 ? "up" : diff < 0 ? "down" : "flat");
  ch.textContent = (diff > 0 ? "▲ " : diff < 0 ? "▼ " : "■ ") + M.diff(diff) +
    (yest ? ` (${diff >= 0 ? "+" : ""}${Math.round(100 * diff / yest)} %)` : "") + " mot igår";

  // Vilka konfiger som syns: de som finns, plus de som har något i perioden
  const series = configs.map(c => ({ c, color: cfgColor(c), total: data.reduce((t, p) => t + M.val(p.per[c.id]), 0) }));
  const shown = series.filter(s => !M.hidden.has(s.c.id));

  // Tabell (samma siffror utan diagram)
  const table = q(".tk-table table");
  table.innerHTML = "<thead><tr>" + M.table.map(t => `<th>${t}</th>`).join("") + "</tr></thead>";
  const tb = el("tbody");
  for (const p of [...data].reverse()) {
    const tr = el("tr");
    tr.append(el("td", "", dateLabel(p.date, true)), ...M.row(p).map(v => el("td", "", String(v))));
    tb.append(tr);
  }
  table.append(tb);

  // Förklaring: tryck för att visa/dölja en konfig
  const leg = q(".tk-legend");
  leg.innerHTML = "";
  if (series.length > 1) {
    for (const s of series) {
      const b = el("button", "tk-leg" + (M.hidden.has(s.c.id) ? " off" : ""));
      b.title = M.hidden.has(s.c.id) ? "Visa i diagrammet" : "Dölj i diagrammet";
      const dot = el("i"); dot.style.background = s.color;
      b.append(dot, el("span", "", `${s.c.icon || ""} ${s.c.name}`), el("small", "", M.fmt(s.total)));
      b.onclick = () => { M.hidden.has(s.c.id) ? M.hidden.delete(s.c.id) : M.hidden.add(s.c.id); drawDayChart(root, range, M); };
      leg.append(b);
    }
  }

  // SVG
  const W = Math.max(300, box.clientWidth || 340), H = M.height || 250, pl = M.padLeft || 36, pr = 12, pt = 16, pb = 26;
  const max = Math.max(M.minTop, ...data.flatMap(p => shown.map(s => M.val(p.per[s.c.id]))));
  const top = M.top ? M.top(max) : (() => { const step = Math.pow(10, Math.floor(Math.log10(max))); return Math.ceil(max / step) * step; })();
  const x = i => pl + (data.length === 1 ? (W - pl - pr) / 2 : i * (W - pl - pr) / (data.length - 1));
  const y = v => pt + (H - pt - pb) * (1 - v / top);
  const ns = "http://www.w3.org/2000/svg";
  const mk = (tag, attrs) => { const e = document.createElementNS(ns, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };
  const svg = mk("svg", { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: "img",
    "aria-label": `${M.label}, senaste ${data.length} dagarna. Idag ${M.fmt(today)} totalt.` });
  // rutnät och y-etiketter
  for (const v of [0, top / 4, top / 2, top * 3 / 4, top]) {
    svg.append(mk("line", { x1: pl, x2: W - pr, y1: y(v), y2: y(v), class: "tk-grid" + (v ? "" : " base") }));
    if (v === 0 || v === top / 2 || v === top) {
      const lab = mk("text", { x: pl - 6, y: y(v) + 4, class: "tk-axis", "text-anchor": "end" }); lab.textContent = M.axis(v); svg.append(lab);
    }
  }
  // x-etiketter: första, mitten, sista
  const idxs = [...new Set([0, Math.floor((data.length - 1) / 2), data.length - 1])];
  for (const i of idxs) {
    const lab = mk("text", { x: x(i), y: H - 7, class: "tk-axis", "text-anchor": i === 0 ? "start" : i === data.length - 1 ? "end" : "middle" });
    lab.textContent = i === data.length - 1 ? "idag" : dateLabel(data[i].date); svg.append(lab);
  }
  const cross = mk("line", { y1: pt, y2: H - pb, class: "tk-cross", visibility: "hidden" });
  svg.append(cross);
  // En linje och en punkt per dag för varje konfig
  const r = data.length <= 31 ? 4 : data.length <= 92 ? 2.6 : 0;
  const lines = [];
  for (const s of shown) {
    const pts = data.map((p, i) => `${x(i).toFixed(1)},${y(M.val(p.per[s.c.id])).toFixed(1)}`);
    if (shown.length === 1) {
      const gid = "tkGrad" + M.id + s.c.id.replace(/[^a-z0-9]/gi, "");
      const grad = mk("linearGradient", { id: gid, x1: 0, y1: 0, x2: 0, y2: 1 });
      grad.append(mk("stop", { offset: "0%", "stop-color": s.color, "stop-opacity": 0.25 }), mk("stop", { offset: "100%", "stop-color": s.color, "stop-opacity": 0 }));
      const defs = mk("defs", {}); defs.append(grad); svg.append(defs);
      svg.append(mk("path", { d: `M${x(0)},${y(0)} L${pts.join(" L")} L${x(data.length - 1)},${y(0)} Z`, fill: `url(#${gid})` }));
    }
    const line = mk("polyline", { points: pts.join(" "), fill: "none", stroke: s.color, "stroke-width": 2.2, "stroke-linejoin": "round", "stroke-linecap": "round", class: "tk-line" });
    svg.append(line); lines.push(line);
    const g = mk("g", {});
    if (r) data.forEach((p, i) => g.append(mk("circle", { cx: x(i), cy: y(M.val(p.per[s.c.id])), r, fill: s.color, stroke: "var(--card)", "stroke-width": 1.5, class: "tk-pt" })));
    svg.append(g);
  }
  // Markerade punkter för vald dag
  const marks = shown.map(s => { const m = mk("circle", { r: 6.5, fill: s.color, stroke: "var(--card)", "stroke-width": 2.5, visibility: "hidden" }); svg.append(m); return m; });
  box.innerHTML = ""; box.append(svg);
  const tip = el("div", "tk-tip hidden"); box.append(tip);
  if (!shown.length) { const e = el("p", "muted center tk-empty", "Alla ämnen är dolda – tryck på en i listan under."); box.append(e); }

  let cur = data.length - 1;
  const showAt = i => {
    cur = Math.max(0, Math.min(data.length - 1, i));
    const p = data[cur];
    cross.setAttribute("x1", x(cur)); cross.setAttribute("x2", x(cur)); cross.setAttribute("visibility", "visible");
    shown.forEach((s, j) => { marks[j].setAttribute("cx", x(cur)); marks[j].setAttribute("cy", y(M.val(p.per[s.c.id]))); marks[j].setAttribute("visibility", "visible"); });
    tip.textContent = "";
    tip.append(el("small", "tk-tip-day", dateLabel(p.date, true) + (cur === data.length - 1 ? " (idag)" : "")),
      el("b", "", M.fmt(M.total(p))), el("small", "", M.sub(p)));
    const rows = series.filter(s => M.has(p.per[s.c.id]));
    if (rows.length && series.length > 1) {
      const list = el("div", "tk-tip-rows");
      for (const s of rows) {
        const v = p.per[s.c.id], row = el("div", "tk-tip-row"), dot = el("i"); dot.style.background = s.color;
        row.append(dot, el("span", "", `${s.c.icon || ""} ${s.c.name}`), el("b", "", M.fmt(M.val(v))), el("small", "", M.rowSub(v)));
        list.append(row);
      }
      tip.append(list);
    }
    if (!M.total(p)) tip.append(el("small", "", M.empty || "Ingen övning den dagen"));
    tip.classList.remove("hidden");
    const rect = svg.getBoundingClientRect(), sx = rect.width / W, tw = tip.offsetWidth || 160;
    const px = x(cur) * sx;
    // Rutan hamnar bredvid punkten, så att fingret inte täcker den
    tip.style.left = Math.min(Math.max(px + (px > rect.width / 2 ? -tw / 2 - 18 : tw / 2 + 18), tw / 2), rect.width - tw / 2) + "px";
    tip.style.top = "4px";
  };
  const hide = () => { cross.setAttribute("visibility", "hidden"); marks.forEach(m => m.setAttribute("visibility", "hidden")); tip.classList.add("hidden"); };
  const idxAt = e => {
    const rect = svg.getBoundingClientRect(), px = (e.clientX - rect.left) * (W / rect.width);
    return Math.round((px - pl) / ((W - pl - pr) / Math.max(1, data.length - 1)));
  };
  // Mus: visa när du håller över. Finger/penna: håll in, dra för att byta dag.
  let holding = false, hideT = null;
  svg.addEventListener("pointerdown", e => {
    holding = true; clearTimeout(hideT);
    try { svg.setPointerCapture(e.pointerId); } catch { /* ignorera */ }
    showAt(idxAt(e));
    if (navigator.vibrate && e.pointerType === "touch") navigator.vibrate(8);
  });
  svg.addEventListener("pointermove", e => {
    if (holding || e.pointerType === "mouse") { clearTimeout(hideT); showAt(idxAt(e)); }
  });
  const release = e => {
    holding = false;
    clearTimeout(hideT);
    hideT = setTimeout(hide, e.pointerType === "mouse" ? 1500 : 3500);
  };
  svg.addEventListener("pointerup", release);
  svg.addEventListener("pointercancel", release);
  svg.addEventListener("pointerleave", e => { if (e.pointerType === "mouse" && !holding) hide(); });
  svg.addEventListener("contextmenu", e => e.preventDefault());
  svg.setAttribute("tabindex", 0);
  svg.addEventListener("focus", () => showAt(cur));
  svg.addEventListener("blur", hide);
  svg.addEventListener("keydown", e => {
    if (e.key === "ArrowLeft") { e.preventDefault(); showAt(cur - 1); }
    if (e.key === "ArrowRight") { e.preventDefault(); showAt(cur + 1); }
  });
  // linjerna ritas fram
  if (animOn()) lines.forEach(line => {
    if (!line.getTotalLength || !line.isConnected) return;
    let L; try { L = line.getTotalLength(); } catch { return; }   // diagrammet hann bytas ut
    line.style.strokeDasharray = L; line.style.strokeDashoffset = L;
    line.getBoundingClientRect();
    line.style.transition = "stroke-dashoffset 1s ease-out"; line.style.strokeDashoffset = 0;
  });
}

// =====================================================================
//  Inställningar
// =====================================================================
// ---------- Ljust / mörkt läge ----------
// Eget namn (data-tema): Chrome-tillägg skriver över det vanliga data-theme på alla sidor, och då blev appen ljus vid varje omladdning
function currentTheme() { return document.documentElement.dataset.tema === "dark" ? "dark" : "light"; }
function themeCookie(v) { try { document.cookie = `spanska_theme=${v}; path=${location.pathname.replace(/[^/]*$/, "")}; max-age=31536000; samesite=lax`; } catch { /* kakor är avstängda */ } }
// Valet i kakan som app.look-tal (0 = ingen kaka, eller en utan tid)
function themeCookieLook() {
  let look = 0;
  try { for (const m of document.cookie.matchAll(/(?:^|; )spanska_theme=(light|dark)\.(\d+)/g)) look = Math.max(look, Number(m[2]) * 2 + (m[1] === "dark" ? 1 : 0)); } catch { /* kakor är avstängda */ }
  return look;
}
// Valet sparas med en tid, så att det senaste alltid gäller (läses i index.html innan sidan ritas).
// app.look följer med kontot: tiden * 2, plus 1 för mörkt. Då vinner det nyaste valet av sig självt när två enheter slås ihop (merge3 tar det högsta talet).
function setTheme(theme) {
  document.documentElement.dataset.tema = theme;
  const at = Math.max(Date.now(), Math.floor(Math.max(Number(load("app.look", 0)) || 0, themeCookieLook()) / 2) + 1);
  save("app.theme", theme);
  save("app.look", at * 2 + (theme === "dark" ? 1 : 0));
  themeCookie(theme + "." + at);   // även i en kaka, om lagringen är full
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "dark" ? "#8e2a20" : "#c0392b");
}

// Dit huset går från Inställningar: sidan man var på innan. Kommer man tillbaka från en undermeny (Mitt konto, Feedback …)
// gäller den sidan fortfarande, annars hamnar man i undermenyn igen.
// Synken har hämtat ett nyare val från en annan enhet
let themeSeen = Number(load("app.look", 0)) || 0;
function themeSynced() {
  // Fick det senaste valet bara plats i kakan (lagringen full) är det som synken hämtade äldre. Då gäller kakan, och den skickas till kontot.
  const got = Number(load("app.look", 0)) || 0, v = Math.max(got, themeCookieLook()), t = v % 2 ? "dark" : "light";
  if (v > got) save("app.look", v);
  if (v === themeSeen) return;
  themeSeen = v;
  if (!v || t === currentTheme()) return;
  document.documentElement.dataset.tema = t;
  save("app.theme", t); themeCookie(t + "." + Math.floor(v / 2));
  paintTopbar();
}
let settingsBack = null;
function showSettings() {
  // Från kontosidorna behålls det gamla målet, annars leder pilen runt mellan dem och Inställningar
  if (goBack !== showSettings && !["settings", "konto", "planer", "admin"].includes(currentView)) settingsBack = reopen;
  const back = settingsBack || showHome;
  titleEl.textContent = "Inställningar";
  render("tpl-settings", "settings");
  goBack = back;
  if (typeof setupAccountSettings === "function") setupAccountSettings();
  $("#updInfo").textContent = `Hämta den senaste versionen – du har v${APP_VERSION}`;
  $("#btnSetUpdate").onclick = forceUpdate;
  const dark = $("#darkToggle");
  dark.checked = currentTheme() === "dark";
  dark.onchange = () => setTheme(dark.checked ? "dark" : "light");
  const goalIn = $("#goalInput");
  const goalMinOn = goalUnit() === "min", goalNow = () => goalMinOn ? getGoalMin() : getGoal();
  if (goalMinOn) goalIn.closest(".setting-row").querySelector("small").textContent = "Hur många minuter du vill plugga per dag";
  goalIn.value = goalNow();
  goalIn.onchange = () => {
    const num = Math.round(Number(goalIn.value));
    if (!num || num < 1 || num > 500) { goalIn.value = goalNow(); toast("Skriv ett tal mellan 1 och 500"); return; }
    save(goalMinOn ? "app.goalMin" : "app.goal", num); toast(`🎯 Nytt dagsmål: ${goalLabel()}`);
  };
  const sr = $("#srToggle");
  sr.checked = srOn();
  sr.onchange = () => { save("app.sr", sr.checked ? "on" : "off"); toast(sr.checked ? "📅 Smart repetition på" : "Smart repetition av"); };
  const fw = $("#focusToggle");
  fw.checked = focusOn();
  fw.onchange = () => {
    save("app.focusWrong", fw.checked ? "on" : "off");
    toast(fw.checked ? "🎯 Kort du ofta får fel på övas mer" : "Alla kort övas lika mycket igen");
    if (fw.checked) burst(fw.closest(".setting-row"), ["🎯", "💪", "✨"], 10);
  };
  // ⚡ Rätta direkt och ⏩ Gå vidare automatiskt (med hur snabbt)
  const ac = $("#autoCheckToggle");
  ac.checked = autoCheckOn();
  ac.onchange = () => { save("app.autoCheck", ac.checked ? "on" : "off"); toast(ac.checked ? "⚡ Flerval rättas direkt när du trycker på ett svar" : "Välj ett svar och tryck på Kontrollera"); };
  const an = $("#autoNextToggle"), speedRow = $("#autoNextSpeed"), secs = $("#autoNextSecs");
  an.checked = autoNextOn();
  const drawSpeed = () => {
    speedRow.classList.toggle("hidden", !an.checked);
    secs.querySelectorAll("button").forEach(b => { const on = Number(b.dataset.s) === autoNextSec(); b.classList.toggle("active", on); b.setAttribute("aria-checked", String(on)); });
  };
  for (const v of AUTO_NEXT_SECS) {
    const b = el("button", "chip", String(v).replace(".", ",") + " s");
    b.type = "button"; b.dataset.s = v; b.setAttribute("role", "radio");
    b.onclick = () => { save("app.autoNextSec", v); drawSpeed(); playClass(b, "pop"); };
    secs.append(b);
  }
  an.onchange = () => {
    save("app.autoNext", an.checked ? "on" : "off"); drawSpeed();
    toast(an.checked ? `⏩ Nästa fråga kommer efter ${String(autoNextSec()).replace(".", ",")} s` : "Du går vidare själv med Nästa/Fortsätt");
  };
  drawSpeed();
  const anim = $("#animToggle");
  anim.checked = animOn();
  anim.onchange = () => {
    document.documentElement.dataset.anim = anim.checked ? "on" : "off";
    save("app.anim", anim.checked ? "on" : "off");
    if (anim.checked) burst(anim.closest(".setting-row"), ["✨", "⭐", "🎉"], 10);
  };

  const c0 = cfg();
  $("#resetWhat").textContent = `Nollställer nivåerna och räknarna för ${c0.icon || ""} ${c0.name}.`;
  $("#btnReset").onclick = async () => {
    const yes = await confirmDialog({
      title: `Nollställa progress för ${c0.name}?`, icon: "🗑️", danger: true, ok: "Ja, nollställ", cancel: "Nej, behåll",
      text: "Alla kortens nivåer och räknarna (övade / fullt inlärda) börjar om från noll. Dina kort, din XP, din nivå, dina mynt och märken finns kvar. Det går inte att ångra."
    });
    if (!yes) return;
    progress = {}; save(lsKey("progress"), progress);
    stats = { studied: {}, mastered: {} }; save(lsKey("stats"), stats);
    cards.forEach(c => { c.box = 0; c.seen = 0; c.right = 0; c.wrong = 0; c.lastSeen = 0; });
    saveCards();
    toast("🗑️ Progressen är nollställd");
  };

  const ai = load(LS_AI, { url: "", key: "" }) || {};
  $("#aiUrl").value = ai.url || "";
  $("#aiKey").value = ai.key || "";
  const L = sideLabels();
  $("#optSv2Es").textContent = `${L.sv} → ${L.es.toLowerCase()}`;
  $("#optEs2Sv").textContent = `${L.es} → ${L.sv.toLowerCase()}`;
  const saveCfg = () => save(LS_AI, { url: $("#aiUrl").value.trim(), key: $("#aiKey").value.trim() });
  $("#btnSaveAi").onclick = () => { saveCfg(); $("#aiTestResult").textContent = "Sparat."; processQueue(); };
  $("#btnTestAi").onclick = async () => {
    saveCfg();
    const out = $("#aiTestResult");
    if (!aiEnabled()) { out.textContent = "Fyll i både adress och nyckel."; return; }
    out.textContent = "Testar…";
    try {
      const r = await aiCheck("att hjälpa", "ayuder", cfg(), true);
      out.textContent = r.esFix ? `✓ Fungerar! AI:n rättade "ayuder" till "${r.esFix}".` : "✓ Fungerar!";
      processQueue();
    } catch (e) { out.textContent = "✗ Fungerade inte: " + e.message; }
  };
  $("#cardDirBox").append(cardDirSwitch(id => toast(`🃏 Flashcards: ${CARD_DIRS.find(d => d[0] === id)[1]}`)));
  $("#memDelayBox").append(memDelaySlider());
  const dirSel = $("#dirSel");
  dirSel.value = load(lsKey("dir"), "mix");
  dirSel.onchange = () => save(lsKey("dir"), dirSel.value);
}

// =====================================================================
//  ☰ Konfig-menyn
// =====================================================================
const drawer = document.getElementById("drawer"), drawerBg = document.getElementById("drawerBg");
function openDrawer() {
  renderConfigList();
  drawer.classList.add("open"); drawerBg.classList.add("open");
}
function closeDrawer() { drawer.classList.remove("open"); drawerBg.classList.remove("open"); }

function configSummary(c) {
  const n = (load(keyFor(c.id, "cards"), []) || []).length;
  const kind = isLanguage(c) ? `Svenska ↔ ${langInfo(c).name.toLowerCase()}` : `Ämne: ${sideLabels(c).sv} ↔ ${sideLabels(c).es.toLowerCase()}`;
  return `${kind} · ${n} kort`;
}
function renderConfigList() {
  const ul = document.getElementById("configList");
  ul.innerHTML = "";
  for (const c of configs) {
    const li = el("li", "config-item" + (c.id === activeId ? " active" : ""));
    const pick = el("button", "config-pick");
    pick.append(el("span", "config-icon", c.icon || "📘"));
    const txt = el("span", "config-text");
    txt.append(el("b", "", c.name), el("small", "", configSummary(c)));
    pick.append(txt);
    if (c.id === activeId) pick.append(el("span", "config-check", "✓"));
    pick.onclick = () => switchConfig(c.id);
    const edit = el("button", "config-edit-btn", "✏️"); edit.title = "Ändra ämne";
    edit.onclick = () => { closeDrawer(); showConfigEdit(c.id); };
    const decks = el("button", "config-edit-btn config-decks-btn", "🗂️"); decks.title = "Kortlekar i " + c.name;
    decks.onclick = () => { switchConfig(c.id); if (typeof showKortlekar === "function") showKortlekar(); };
    li.append(pick, decks, edit);
    ul.append(li);
  }
}
function switchConfig(id) {
  closeDrawer();
  if (id === activeId) { showHome(); return; }
  activeId = id; save("app.active", id);
  loadConfigData();
  loadStats();
  applyConfigUI();
  showHome();
  processQueue();
}

function showConfigEdit(id) {
  const existing = configs.find(c => c.id === id);
  titleEl.textContent = existing ? "Ändra ämne" : "Nytt ämne";
  goBack = reopen || showHome;
  render("tpl-config-edit", "config-edit");
  const name = $("#cfgName"), icon = $("#cfgIcon"), lang = $("#cfgLang"), front = $("#cfgFront"), back = $("#cfgBack");
  for (const [code, info] of Object.entries(LANGS)) {
    const o = el("option", "", `${info.name} (${info.native})`); o.value = code; lang.append(o);
  }
  const setType = type => {
    view.querySelectorAll('input[name="cfgType"]').forEach(r => { r.checked = r.value === type; });
    $("#cfgLangBox").classList.toggle("hidden", type !== "language");
    $("#cfgSubjectBox").classList.toggle("hidden", type !== "subject");
    $("#cfgMathBox")?.classList.toggle("hidden", type !== "math");
    if (type === "math") {
      if (!icon.value.trim() || FLAG_TEST.test(icon.value) || (!existing && icon.value === "📚")) { icon.value = "🧮"; view.querySelectorAll(".cfg-icon-opt").forEach(b => b.classList.toggle("on", b.dataset.emoji === "🧮")); }
      if (!name.value.trim() || Object.values(LANGS).some(l => l.name === name.value)) name.value = "Matte";
    } else if (type === "subject" && !existing) {   // nytt skolämne: inte språkets namn och flagga
      if (!icon.value.trim() || FLAG_TEST.test(icon.value) || icon.value === "🧮") { icon.value = "📚"; view.querySelectorAll(".cfg-icon-opt").forEach(b => b.classList.toggle("on", b.dataset.emoji === "📚")); }
      if (name.value === "Matte" || Object.values(LANGS).some(l => l.name === name.value)) name.value = "";
    } else if (type === "language" && !existing && lang.onchange) {
      if (name.value === "Matte") name.value = "";
      if (icon.value === "🧮" || icon.value === "📚") icon.value = "";
      lang.onchange();
    }
  };
  view.querySelectorAll('input[name="cfgType"]').forEach(r => r.onchange = () => setType(r.value));

  if (existing) {
    $("#cfgTitle").textContent = `Ändra ${existing.name}`;
    name.value = existing.name; icon.value = existing.icon || "";
    lang.value = existing.lang || "es";
    front.value = existing.front || ""; back.value = existing.back || "";
    if ($("#cfgCourse")) $("#cfgCourse").value = existing.course || "";
    $("#cfgColor").value = cfgColor(existing);
    setType(existing.type || "language");
    // Typen och språket kan inte ändras när det redan finns kort (de skulle bli fel)
    if ((load(keyFor(existing.id, "cards"), []) || []).length) {
      view.querySelectorAll('input[name="cfgType"]').forEach(r => r.disabled = true);
      lang.disabled = true;
      $("#cfgLocked").classList.remove("hidden");
    }
    if (configs.length > 1) $("#btnDeleteCfg").classList.remove("hidden");
  } else {
    setType("language");
    $("#cfgColor").value = CFG_COLORS.find(col => !configs.some(c => cfgColor(c) === col)) || CFG_COLORS[configs.length % CFG_COLORS.length];
  }
  // Färgrutor att välja bland
  const sw = $("#cfgSwatches"), colorIn = $("#cfgColor");
  const markSw = () => sw.querySelectorAll("button").forEach(b => b.classList.toggle("on", b.dataset.c.toLowerCase() === colorIn.value.toLowerCase()));
  for (const col of CFG_COLORS) {
    const b = el("button", "swatch"); b.type = "button"; b.dataset.c = col; b.style.background = col; b.title = col;
    b.onclick = () => { colorIn.value = col; markSw(); };
    sw.append(b);
  }
  // Ikoner att välja bland
  // Flaggor (ritas som bilder, se FLAG_SVG) och ämnesikoner
  const CFG_ICONS = ["🇸🇪", "🇪🇸", "🇬🇧", "🇫🇷", "🇩🇪", "🇮🇹",
    "⚖️", "💼", "📊", "💰", "🏛️", "🌍", "🧪", "🔬", "🧮", "📐", "💻", "🧠", "🩺", "🎨", "🎵", "⚽", "📚", "📘", "📝", "🗣️", "🎓", "🌱", "⭐", "🚀"];
  const iconBox = $("#cfgIcons");
  const markIcon = () => iconBox.querySelectorAll(".cfg-icon-opt").forEach(b => b.classList.toggle("on", b.dataset.emoji === icon.value.trim()));
  for (const ic of CFG_ICONS) {
    const b = el("button", "cfg-icon-opt", ic); b.type = "button"; b.dataset.emoji = ic;
    b.onclick = () => { icon.value = ic; markIcon(); playClass(b, "pop"); };
    iconBox.append(b);
  }
  icon.addEventListener("input", markIcon);
  // Konfigens färg används som ring när du håller över ett val
  const section = view.querySelector(".config-edit");
  const paintRing = () => section.style.setProperty("--cfgc", colorIn.value);
  colorIn.oninput = () => { markSw(); paintRing(); };
  sw.addEventListener("click", paintRing);
  markSw(); paintRing();
  setTimeout(markIcon, 0);

  // Föreslå namn och ikon när man väljer språk
  const FLAGS = { es: "🇪🇸", en: "🇬🇧", de: "🇩🇪", fr: "🇫🇷", it: "🇮🇹", pt: "🇵🇹" };
  lang.onchange = () => {
    if (!name.value || Object.values(LANGS).some(l => l.name === name.value)) name.value = LANGS[lang.value].name;
    if (!icon.value || Object.values(FLAGS).includes(icon.value)) icon.value = FLAGS[lang.value];
    view.querySelectorAll(".cfg-icon-opt").forEach(b => b.classList.toggle("on", b.dataset.emoji === icon.value.trim()));
  };
  if (!existing) lang.onchange();

  $("#btnSaveCfg").onclick = () => {
    const type = view.querySelector('input[name="cfgType"]:checked').value;
    const n = name.value.trim();
    if (!n) { name.focus(); toast("Ge ämnet ett namn"); return; }
    const data = {
      name: n, icon: icon.value.trim() || (type === "language" ? FLAGS[lang.value] : type === "math" ? "🧮" : "📚"), type,
      course: type === "math" ? ($("#cfgCourse")?.value.trim() || undefined) : undefined,
      lang: type === "language" ? lang.value : undefined,
      front: type === "subject" ? (front.value.trim() || "Begrepp") : undefined,
      back: type === "subject" ? (back.value.trim() || "Förklaring") : undefined,
      color: $("#cfgColor").value
    };
    if (existing) {
      Object.assign(existing, data);
      saveConfigs(); applyConfigUI();
      toast("Sparat");
      showHome();
    } else {
      const slug = n.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 20) || "konfig";
      const c = { id: slug + "-" + Math.random().toString(36).slice(2, 6), ...data };
      configs.push(c); saveConfigs();
      toast(`${c.icon} ${c.name} skapad`);
      switchConfig(c.id);
    }
  };
  $("#btnDeleteCfg").onclick = () => {
    if (!existing || configs.length < 2) return;
    const n = (load(keyFor(existing.id, "cards"), []) || []).length;
    if (!confirm(`Ta bort ämnet "${existing.name}" och alla dess ${n} kort? Det går inte att ångra.`)) return;
    for (const base of ["cards", "progress", "hidden", "filter", "sort", "dir", "importDraft", "cats", "listCat", "stats"]) {
      try { localStorage.removeItem(keyFor(existing.id, base)); } catch { /* ignorera */ }
    }
    configs = configs.filter(c => c.id !== existing.id); saveConfigs();
    toast(`${existing.name} borttagen`);
    if (activeId === existing.id) switchConfig(configs[0].id); else showHome();
  };
}

document.getElementById("btnMenu").onclick = openDrawer;
document.getElementById("btnCloseDrawer").onclick = closeDrawer;
drawerBg.onclick = closeDrawer;
document.getElementById("btnNewConfig").onclick = () => { closeDrawer(); showConfigEdit(null); };

// =====================================================================
//  Topplisten
// =====================================================================
document.getElementById("btnNavBack").onclick = () => (goBack || showHome)();
// ⌂ går alltid hem. Spel och omgångar lämnas först på sitt vanliga sätt, så att de hinner spara eller fråga.
const NAV_LEAVE = new Set(["casino", "casino-game", "cardgame", "smart-play", "math-play", "exam-gen"]);
async function navHome() {
  for (let i = 0; i < 3 && goBack && NAV_LEAVE.has(currentView); i++) { const v = currentView, at = view.firstElementChild; await goBack(); if (currentView === v && view.firstElementChild === at) return; }   // man valde att stanna
  if (typeof klPick !== "undefined") klPick = null;
  if (typeof fgPanel !== "undefined") fgPanel = null;
  showHome();
}
document.getElementById("btnHome").onclick = navHome;
// Pilen syns när det finns något att gå tillbaka till
function navBack() { document.getElementById("btnNavBack").classList.toggle("hidden", !goBack); }
new MutationObserver(() => requestAnimationFrame(navBack)).observe(document.getElementById("title"), { childList: true, characterData: true, subtree: true });
new MutationObserver(() => requestAnimationFrame(navBack)).observe(view, { childList: true });
document.getElementById("btnSettings").onclick = () => { if (currentView !== "settings") showSettings(); };
document.getElementById("btnFull").onclick = () => {
  if (document.fullscreenElement) document.exitFullscreen();
  else document.documentElement.requestFullscreen?.().catch(() => {});
};

// =====================================================================
//  PWA och uppdateringar
// =====================================================================
if ("serviceWorker" in navigator && location.protocol !== "file:") {
  // Ladda om automatiskt när en ny version har tagit över (inte vid allra första installationen).
  // Appen startar från cachen, så den nya versionen kan bli klar medan du övar: då väntar omladdningen
  // tills du är på startsidan eller lägger appen åt sidan – du blir aldrig avbruten mitt i något.
  const hadController = !!navigator.serviceWorker.controller;
  let reloading = false;
  const reloadNow = () => { if (!reloading) { reloading = true; location.reload(); } };
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!hadController || reloading) return;
    if (performance.now() < 12000 || currentView === "home") { reloadNow(); return; }
    window.swUpdatePending = reloadNow;
    toast("✨ En ny version av appen är klar – den startar när du går till startsidan");
  });
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden" && window.swUpdatePending) window.swUpdatePending(); });
  navigator.serviceWorker.register("sw.js", { updateViaCache: "none" })
    .then(reg => {
      reg.update();
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") reg.update();
      });
    })
    .catch(err => console.warn("Service worker:", err));
}

// Svaga datorer (html.lite, se index.html): står du still på startsidan en stund pausas animationerna
// där – de höll annars processorn igång hela tiden (ungefär en femtedel). Rör du något startar de direkt igen.
(function calmHome() {
  const root = document.documentElement;
  if (!root.classList.contains("lite")) return;
  let t = 0;
  const wake = () => {
    root.classList.remove("calm");
    clearTimeout(t);
    t = setTimeout(() => { if (currentView === "home" && !document.hidden) root.classList.add("calm"); }, 15000);
  };
  for (const ev of ["pointerdown", "keydown", "wheel", "touchstart", "scroll"]) addEventListener(ev, wake, { passive: true, capture: true });
  wake();
})();

// Tvinga fram en uppdatering: töm cachen, avregistrera service workern och ladda om
async function forceUpdate() {
  try {
    if ("caches" in window) for (const key of await caches.keys()) await caches.delete(key);
    if ("serviceWorker" in navigator) for (const reg of await navigator.serviceWorker.getRegistrations()) await reg.unregister();
  } finally { location.reload(); }
}

document.getElementById("version").textContent = "v" + APP_VERSION;
function homeTitle() { const c = cfg(); return `${c.icon || "📘"} ${c.name}`; }
// Topplisten får konfigens färg, och visar vilken konfig du är i
function hexShade(hex, amt) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || ""); if (!m) return hex;
  const n = parseInt(m[1], 16), f = v => Math.max(0, Math.min(255, Math.round(v + (amt < 0 ? v * amt : (255 - v) * amt))));
  return "#" + [n >> 16, (n >> 8) & 255, n & 255].map(v => f(v).toString(16).padStart(2, "0")).join("");
}
function paintTopbar() {
  const c = cfg(), col = cfgColor(c), bar = document.querySelector(".topbar");
  bar.style.setProperty("--tb1", col);
  bar.style.setProperty("--tb2", hexShade(col, -0.28));
  bar.style.setProperty("--tb3", hexShade(col, 0.45));
  // Textfärg i konfigens färg som alltid syns mot vitt: gör färgen mörkare tills kontrasten räcker
  const lum = hex => { const n = parseInt(hex.slice(1), 16), f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
    return 0.2126 * f(n >> 16) + 0.7152 * f((n >> 8) & 255) + 0.0722 * f(n & 255); };
  let txt = /^#[0-9a-f]{6}$/i.test(col) ? col : "#c0392b", step = 0;
  while ((1.05) / (lum(txt) + 0.05) < 5 && step++ < 12) txt = hexShade(txt, -0.12);
  bar.style.setProperty("--tbText", txt);
  document.documentElement.style.setProperty("--cfg-c1", col);
  document.documentElement.style.setProperty("--cfg-c2", hexShade(col, -0.28));
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", hexShade(col, -0.1));
  const badge = document.getElementById("cfgBadge");
  badge.textContent = `${c.icon || "📘"} ${c.name}`;
  badge.classList.toggle("hidden", currentView === "home");
}
document.getElementById("cfgBadge").onclick = () => openDrawer();
function applyConfigUI() {
  paintTopbar();
  document.title = `${cfg().name} – Studiverse`;
  document.body.classList.toggle("no-tts", !isLanguage());
  pickVoice();
}
applyConfigUI();

showHome();
processQueue();


// =====================================================================
//  Flaggor som bilder
// =====================================================================
// Windows kan inte visa flagg-emojis (där blir de bokstäver som "ES"). Därför byts de sex
// flaggorna appen använder ut mot små ritade flaggor, var de än står på sidan.
const FLAG_SVG = {
  SE: ["Sverige", '<svg viewBox="0 0 16 10"><rect width="16" height="10" fill="#006aa7"/><rect x="5" width="2" height="10" fill="#fecc02"/><rect y="4" width="16" height="2" fill="#fecc02"/></svg>'],
  ES: ["Spanien", '<svg viewBox="0 0 3 2"><rect width="3" height="2" fill="#c60b1e"/><rect y=".5" width="3" height="1" fill="#ffc400"/></svg>'],
  GB: ["Storbritannien", '<svg viewBox="0 0 60 30"><clipPath id="ukc"><path d="M30 15h30v15zv15H0zH0V0zV0h30z"/></clipPath><rect width="60" height="30" fill="#012169"/><path d="M0 0l60 30M60 0L0 30" stroke="#fff" stroke-width="6"/><path d="M0 0l60 30M60 0L0 30" clip-path="url(#ukc)" stroke="#c8102e" stroke-width="4"/><path d="M30 0v30M0 15h60" stroke="#fff" stroke-width="10"/><path d="M30 0v30M0 15h60" stroke="#c8102e" stroke-width="6"/></svg>'],
  FR: ["Frankrike", '<svg viewBox="0 0 3 2"><rect width="1" height="2" fill="#002395"/><rect x="1" width="1" height="2" fill="#fff"/><rect x="2" width="1" height="2" fill="#ed2939"/></svg>'],
  DE: ["Tyskland", '<svg viewBox="0 0 5 3"><rect width="5" height="1" fill="#000"/><rect y="1" width="5" height="1" fill="#dd0000"/><rect y="2" width="5" height="1" fill="#ffce00"/></svg>'],
  IT: ["Italien", '<svg viewBox="0 0 3 2"><rect width="1" height="2" fill="#009246"/><rect x="1" width="1" height="2" fill="#fff"/><rect x="2" width="1" height="2" fill="#ce2b37"/></svg>']
};
const FLAG_RE = /\uD83C[\uDDE6-\uDDFF]\uD83C[\uDDE6-\uDDFF]/g, FLAG_TEST = /\uD83C[\uDDE6-\uDDFF]\uD83C[\uDDE6-\uDDFF]/;
function flagCode(emoji) { return [...emoji].map(ch => String.fromCharCode(ch.codePointAt(0) - 0x1F1E6 + 65)).join(""); }
function flagSpan(code) {
  const f = FLAG_SVG[code], s = document.createElement("span");
  s.className = "flag-ic"; s.setAttribute("role", "img"); s.setAttribute("aria-label", f[0]); s.title = f[0];
  s.innerHTML = f[1];
  return s;
}
function replaceFlags(root) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: n => FLAG_TEST.test(n.nodeValue) && !n.parentElement?.closest("script, style, textarea, title")
      ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT
  });
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  for (const n of nodes) {
    const txt = n.nodeValue, frag = document.createDocumentFragment();
    let last = 0;
    for (const m of txt.matchAll(FLAG_RE)) {
      const code = flagCode(m[0]);
      if (!FLAG_SVG[code]) continue;
      frag.append(txt.slice(last, m.index), flagSpan(code));
      last = m.index + m[0].length;
    }
    if (!last) continue;
    frag.append(txt.slice(last));
    n.replaceWith(frag);
  }
}
(function watchFlags() {
  // Bara det som har ändrats letas igenom (förut hela sidan efter varje ändring – även när siffror räknade upp)
  let queued = false, todo = new Set();
  const run = () => { queued = false; const roots = [...todo]; todo = new Set(); for (const r of roots) if (r.isConnected) replaceFlags(r); };
  new MutationObserver(list => {
    for (const m of list) {
      if (m.type === "characterData") { if (FLAG_TEST.test(m.target.nodeValue) && m.target.parentElement) todo.add(m.target.parentElement); continue; }
      for (const n of m.addedNodes) {
        if (n.nodeType === 3) { if (FLAG_TEST.test(n.nodeValue) && n.parentElement) todo.add(n.parentElement); }
        else if (n.nodeType === 1 && FLAG_TEST.test(n.textContent)) todo.add(n);
      }
    }
    if (todo.size && !queued) { queued = true; requestAnimationFrame(run); }
  }).observe(document.body, { childList: true, subtree: true, characterData: true });
  replaceFlags(document.body);
})();
// Medan du skrollar pausas animationerna (mjukare på mobilen)
(function scrollCalm() {
  let t = null;
  addEventListener("scroll", () => {
    if (!t) document.body.classList.add("is-scrolling");
    clearTimeout(t); t = setTimeout(() => { t = null; document.body.classList.remove("is-scrolling"); }, 180);
  }, { capture: true, passive: true });
})();
// Tangentbordet på mobilen: knappen Kontrollera/Rätta ska synas ovanför det, så att man slipper fälla ner tangentbordet först.
// Android/Chrome: viewport-taggen har interactive-widget=resizes-content – sidan blir kortare när tangentbordet är uppe, och
// knappar som sitter fast längst ner hamnar ovanför det. Där sidan inte blir kortare (iPhone) räknas --kb ut med visualViewport
// och lyfter foten. Dessutom skrollas fältet och formulärets knapp fram om de hamnar bakom tangentbordet eller foten.
(function kbWatch() {
  const vv = window.visualViewport;
  if (!vv) return;
  const root = document.documentElement;
  let maxH = innerHeight, lastW = innerWidth, raf = 0, wasOpen = false, lastFocus = null, kbNow = 0;
  const typing = () => {
    const a = document.activeElement;
    if (!a || a.disabled || a.readOnly) return false;
    if (a.tagName === "TEXTAREA" || a.isContentEditable) return true;
    return a.tagName === "INPUT" && !/^(checkbox|radio|range|button|submit|reset|file|color|image|hidden)$/i.test(a.type);
  };
  const scrollerOf = e => {
    for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) {
      const oy = getComputedStyle(p).overflowY;
      if ((oy === "auto" || oy === "scroll") && p.scrollHeight > p.clientHeight + 1) return p;
    }
    return document.scrollingElement || root;
  };
  function reveal() {
    if (!typing()) return;
    const a = document.activeElement;
    if (a.closest(".chat-panel, .notes-panel, .mpop-bg, .cdlg-bg")) return;
    const visTop = vv.offsetTop, visBot = vv.offsetTop + vv.height;
    let limit = visBot;
    // Fast fot med Kontrollera (Äventyr och Matte): fältet ska ligga ovanför den
    const foot = [...document.querySelectorAll(".adv-footer")].find(f => f.getClientRects().length && getComputedStyle(f).position === "fixed");
    if (foot) limit = Math.min(limit, foot.getBoundingClientRect().top);
    const r = a.getBoundingClientRect();
    let want = r.bottom + 12;
    // Formulärets knapp (t.ex. Rätta) ska också synas, om den inte redan sitter i den fasta foten
    const form = a.form || a.closest("form");
    const btn = form && [...form.querySelectorAll("button[type=submit], button:not([type])")].find(b => b.getClientRects().length && !b.closest(".accents"));
    if (btn && !btn.closest(".adv-footer")) want = Math.max(want, btn.getBoundingClientRect().bottom + 12);
    const acc = form?.querySelector(".accents");   // accentknapparna under fältet
    if (acc && acc.getClientRects().length) want = Math.max(want, acc.getBoundingClientRect().bottom + 8);
    let delta = Math.min(want - limit, r.top - visTop - 12);   // men fältet får inte försvinna upptill
    if (delta > 2) scrollerOf(a).scrollBy(0, Math.round(delta));
  }
  function update() {
    raf = 0;
    if (Math.abs(innerWidth - lastW) > 40) { lastW = innerWidth; maxH = innerHeight; }   // skärmen vreds
    if (!typing()) maxH = Math.max(maxH, innerHeight);
    const zoomed = Math.abs((vv.scale || 1) - 1) > 0.05;
    const covered = zoomed ? 0 : Math.max(0, Math.round(innerHeight - vv.height - vv.offsetTop));   // sidan blev inte kortare (iPhone)
    const shrunk = maxH - innerHeight;                                                                 // sidan blev kortare (Android)
    const open = typing() && (covered > 90 || shrunk > 90);
    const kb = open && covered > 90 ? covered : 0;
    if (kb !== kbNow) { kbNow = kb; root.style.setProperty("--kb", kb + "px"); }
    document.body.classList.toggle("kb-open", open);
    const a = document.activeElement;
    if (open && (!wasOpen || a !== lastFocus)) { setTimeout(reveal, 80); setTimeout(reveal, 380); }   // efter att tangentbordet har glidit upp
    wasOpen = open; lastFocus = open ? a : null;
  }
  const soon = () => { if (!raf) raf = requestAnimationFrame(update); };
  vv.addEventListener("resize", soon);
  vv.addEventListener("scroll", soon);
  addEventListener("resize", soon);
  addEventListener("focusin", soon);
  addEventListener("focusout", () => setTimeout(soon, 50));
})();
