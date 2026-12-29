"use strict";
// =====================================================================
//  🎓 Läraren – bläckfisken undervisar i ett klassrum. BETA: öppnas från ⚙ → Beta, bara på ägarens konto (konto.js)
// =====================================================================
// • Går igenom kalendern: proven i den här konfigen och betyget du siktar på (sparas på provet: ex.grade),
//   och gör en lektionsplan som börjar från grunden och bygger uppåt (AI-läget "teachPlan").
// • Lektionerna hålls i klassrummet: läraren skriver på tavlan med krita, pratar i en pratbubbla och du svarar
//   i ditt block. Fel svar: först en ledtråd, sedan förklaring – och frågan kommer tillbaka i slutet.
//   Flera fel i rad: läraren förklarar på ett annat sätt ("teachMore"). Räck upp handen: fråga vad du vill ("teachAsk").
// • Tar initiativ: en pratbubbla med bläckfisken dyker ibland upp på startsidan – oftare när provet närmar sig,
//   när du ligger efter eller när något är svårt. Går en lektion dåligt läggs en repetition in direkt efter.
// • I kalendern: tryck på ett prov för att se betyget du siktar på, lektionerna och det som är svårast.
// Sparas per konfig i lsKey("teach") (synkas): { ctx: { "ex:<prov-id>" | "free": { plan, hist, areas, wish, grade } } }
//   plan = { at, grade, summary, focus: [], lessons: [{ id, title, goal, topics, level, extra, keys, done, score }] }
// Bara på enheten: "app.tchCur" (pågående lektion), "app.tchNudge" (när pratbubblan visades), "app.tchSel" (valt prov).
// Gäller inte Matte (än).
// =====================================================================

const TCH_IW = 1280, TCH_IH = 720;                          // klassrumsbilden (larare/klassrum.jpg)
const TCH_BOARD = { x1: 357, y1: 117, x2: 1125, y2: 436 };  // den gröna tavlan i bilden
const TCH_FRAME = { x1: 341, y1: 104, x2: 1141, y2: 452 };  // tavlan med ram och kritlist
const TCH_GRADES = ["E", "D", "C", "B", "A"];
const TCH_PRAISE = ["Rätt!", "Snyggt!", "Precis!", "Helt rätt!", "Bra jobbat!", "Ja, så är det!", "Perfekt!", "Där satt den!", "Klockrent!"];
const TCH_COMFORT = ["Ingen fara – nu vet du.", "Bra försök! Så här är det:", "Det här är lätt att missa.", "Inget konstigt – så här hänger det ihop:"];
if (typeof SYNC_DEVICE_ONLY !== "undefined") ["app.tchCur", "app.tchNudge", "app.tchSel"].forEach(k => SYNC_DEVICE_ONLY.add(k));
if (typeof STUDY_VIEWS !== "undefined") STUDY_VIEWS.add("teach");

const tchPick = a => a[Math.floor(Math.random() * a.length)];
const tchCut = (s, n) => { s = String(s ?? "").replace(/\s+/g, " ").trim(); return s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s; };
const tchEsc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const tchCap = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
function tchOn(c = cfg()) { return !!c && typeof ktAdmin === "function" && ktAdmin() && !(typeof isMath === "function" && isMath(c)); }
// Så länge klassrummet är en beta finns det bara under ⚙ → Beta. false = länkarna från startsidan, kalendern, provplaneraren,
// Provläget och widgets kommer tillbaka, och klassrummet blir en egen sida bredvid startsidan igen (då ska ktAdmin() bort här ovanför).
const TCH_BETA = true;
function tchOut(c = cfg()) { return !TCH_BETA && tchOn(c); }

// ---------- Sparat ----------
function tchData(cfgId = activeId) {
  const d = load(keyFor(cfgId, "teach"), null);
  return d && typeof d === "object" && !Array.isArray(d) ? { ...d, ctx: d.ctx && typeof d.ctx === "object" ? d.ctx : {} } : { ctx: {} };
}
function tchCtxIn(d, id) {
  const c = d.ctx[id] && typeof d.ctx[id] === "object" ? d.ctx[id] : (d.ctx[id] = {});
  if (!Array.isArray(c.hist)) c.hist = [];
  if (!c.areas || typeof c.areas !== "object") c.areas = {};
  if (c.plan && !Array.isArray(c.plan.lessons)) c.plan = null;
  return c;
}
function tchGet(id, cfgId = activeId) { return tchCtxIn(tchData(cfgId), id); }
function tchMutate(id, fn, cfgId = activeId) {
  const d = tchData(cfgId), c = tchCtxIn(d, id);
  const r = fn(c);
  save(keyFor(cfgId, "teach"), d);
  return r === undefined ? c : r;
}
function tchCurLoad() { const c = load("app.tchCur", null); return c && c.v === 1 && Array.isArray(c.queue) ? c : null; }
// (frågornas rutor på pappret – pq och ta – är delar av sidan och sparas inte)
function tchCurSave(c) { if (c && !c.homework) { c.at = Date.now(); save("app.tchCur", JSON.parse(JSON.stringify(c, (k, v) => k === "pq" || k === "ta" ? undefined : v))); } }

// ---------- Prov och betyg ----------
function tchExamsHere() { return typeof upcomingExams === "function" ? upcomingExams().filter(e => e.cfg === activeId) : []; }
function tchSelExam() {
  const list = tchExamsHere();
  if (!list.length) return null;
  const sel = load("app.tchSel", "");
  return list.find(e => e.id === sel) || list[0];
}
function tchCtxId(ex) { return ex ? "ex:" + ex.id : "free"; }
function tchGrade(ex, ctx) { const g = ex ? ex.grade : ctx?.grade; return TCH_GRADES.includes(g) ? g : ""; }
function tchSetGrade(ex, g) {
  if (!TCH_GRADES.includes(g)) return;
  if (ex) { const list = examsLoad(), e = list.find(x => x.id === ex.id); if (e) { e.grade = g; examsSave(list); } ex.grade = g; }
  else tchMutate("free", c => { c.grade = g; });
}

// ---------- Materialet: korten i provet (eller hela konfigen) och dina anteckningar ----------
function tchItems(ex) {
  const ids = ex ? examDeckIds(ex) : new Set(klDecks().map(d => d.id));
  const items = klPracticeDeckIds(ids, {}).items;
  if (!ex || ex.all) items.push(...myCardsDeck(cards.filter(c => c.sv && c.es)).items);
  const seen = new Set();
  return items.filter(it => { const k = (String(it.sv) + "|" + String(it.es)).toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; });
}
function tchWeakScore(it, hard) { return (hard[hardKeyOf(it)]?.w || 0) * 3 + Math.max(0, KNOWN_BOX - Math.min(KNOWN_BOX, Number(it.box?.()) || 0)); }
// Får inte allt plats tas de svagaste korten med (men i kortlekarnas ordning – den är ofta pedagogisk)
function tchPickMaterial(items, max = 220) {
  if (items.length <= max) return items.slice();
  const hard = hardAll();
  return items.map((it, i) => ({ it, i, s: tchWeakScore(it, hard) })).sort((a, b) => b.s - a.s).slice(0, max).sort((a, b) => a.i - b.i).map(x => x.it);
}
function tchCardsPayload(list) { return list.map((it, i) => ({ i, sv: tchCut(it.sv, 150), es: tchCut(it.es, 230) })); }
function tchWeakList(items, n = 14) {
  const hard = hardAll();
  return items.map(it => ({ it, w: hard[hardKeyOf(it)]?.w || 0 })).filter(x => x.w >= 2).sort((a, b) => b.w - a.w).slice(0, n)
    .map(x => tchCut(x.it.sv, 60) + " = " + tchCut(x.it.es, 90));
}
function tchHtmlText(html) {
  const s = String(html || "").replace(/<(br|\/p|\/div|\/li|\/h[1-6]|\/blockquote)\b[^>]*>/gi, "\n").replace(/<li\b[^>]*>/gi, "• ");
  const doc = new DOMParser().parseFromString(s, "text/html");
  return (doc.body.textContent || "").replace(/ /g, " ").replace(/[ \t]+/g, " ").replace(/\n\s*\n\s*\n+/g, "\n\n").trim();
}
// Dina anteckningar (för konfigen och provets kortlekar) – t.ex. grammatiska lathundar
function tchNotes(ex, max = 7000) {
  if (typeof notesDoc !== "function") return "";
  const all = notesAll(), scopes = ["cfg", ...(ex ? examDeckIds(ex) : klDecks().map(d => d.id))];
  let out = "";
  for (const sc of scopes) {
    if (!all[sc]) continue;
    for (const t of notesDoc(sc, all).tabs) {
      const tx = tchHtmlText(t.html);
      if (!tx) continue;
      out += `\n## ${t.name}\n${tx}\n`;
      if (out.length >= max) return out.slice(0, max);
    }
  }
  return out.trim();
}
function tchExamInfo(ex) { return ex ? { title: ex.title || "Prov", daysLeft: Math.max(0, daysUntil(ex.date)), grade: tchGrade(ex) || "C" } : null; }
function tchHistPayload(ctx, n) { return ctx.hist.slice(-n).map(h => ({ title: h.title, score: h.score, hard: h.hard || [] })); }

async function tchApi(mode, payload, timeout = 90000) {
  const ai = aiConfig();
  return fetchJson(ai.url.replace(/\/+$/, ""), {
    method: "POST", headers: aiHeaders(ai),
    body: JSON.stringify({ mode, cfg: aiCfgPayload(), name: mName(), ...payload })
  }, timeout);
}

// ---------- Planen ----------
async function tchMakePlan(ex) {
  const id = tchCtxId(ex), ctx = tchGet(id), items = tchItems(ex);
  if (!items.length) throw new Error(ex ? "Provet har inga kort än – lägg till kortlekar till provet i kalendern." : "Det finns inga kort att plugga på än – lägg till kort eller kortlekar först.");
  const mat = tchPickMaterial(items);
  const known = items.filter(it => knowsBox(it.box?.())).length;
  const r = await tchApi("teachPlan", {
    exam: tchExamInfo(ex), cards: tchCardsPayload(mat), notes: tchNotes(ex, 7000), known: { known, total: items.length },
    weak: tchWeakList(items), done: tchHistPayload(ctx, 10), wish: ctx.wish || ""
  }, 100000);
  const stamp = Date.now().toString(36);
  const lessons = (Array.isArray(r.lessons) ? r.lessons : []).map((l, n) => ({
    id: "L" + stamp + n, title: tchCut(l.title, 50), goal: tchCut(l.goal, 200),
    topics: (Array.isArray(l.topics) ? l.topics : []).map(t => tchCut(t, 40)).filter(Boolean).slice(0, 4),
    level: Math.max(1, Math.min(5, Math.round(Number(l.level) || 1))), extra: !!l.extra,
    keys: (Array.isArray(l.cards) ? l.cards : []).map(i => mat[i]?.key).filter(Boolean).slice(0, 30)
  })).filter(l => l.title);
  if (!lessons.length) throw new Error("Läraren kunde inte göra en plan just nu.");
  return tchMutate(id, c => {
    // Gjorda lektioner finns kvar överst – den nya planen gäller det som är kvar
    const kept = c.plan ? c.plan.lessons.filter(l => l.done) : [];
    c.plan = { at: Date.now(), grade: tchGrade(ex, c), summary: tchCut(r.summary, 320),
      focus: (Array.isArray(r.focus) ? r.focus : []).map(f => tchCut(f, 40)).filter(Boolean).slice(0, 5), lessons: [...kept, ...lessons] };
    return c.plan;
  });
}
function tchNextLesson(ctx) { return ctx.plan?.lessons.find(l => !l.done) || null; }
function tchLessonById(ctx, lid) { return ctx.plan?.lessons.find(l => l.id === lid) || null; }
function tchLessonsLeft(ctx) { return ctx.plan ? ctx.plan.lessons.filter(l => !l.done && !l.extra).length : 0; }
function tchDoneToday(ctx) { const k = todayKey(); return ctx.hist.filter(h => todayKey(new Date(h.at)) === k).length; }
function tchLastScore(ctx) { return ctx.hist.length ? ctx.hist[ctx.hist.length - 1].score : null; }
// Hur många lektioner om dagen som behövs för att hinna klart dagen före provet
function tchPerDay(ctx, ex) {
  const left = tchLessonsLeft(ctx);
  if (!left) return 0;
  return ex ? Math.max(1, Math.ceil(left / Math.max(1, daysUntil(ex.date)))) : 1;
}
// Det som har varit svårast (minst 2 fel och minst 30 % fel)
function tchHardAreas(ctx, n = 4) {
  return Object.entries(ctx.areas).map(([t, a]) => ({ t, w: a.w || 0, r: a.r || 0 }))
    .filter(a => a.w >= 2 && a.w / (a.w + a.r) >= .3)
    .sort((a, b) => b.w / (b.w + b.r) - a.w / (a.w + a.r) || b.w - a.w).slice(0, n).map(a => a.t);
}
function tchPace(ctx) {
  const s = tchLastScore(ctx);
  return s === null ? "slow" : s < 60 ? "slow" : s >= 85 ? "fast" : "normal";
}
// En egen lektion: något du har bett om, en slutrepetition eller en utmaning
function tchAddLesson(ex, kind, text = "") {
  const id = tchCtxId(ex), ctx = tchGet(id), stamp = Date.now().toString(36);
  const allKeys = [...new Set((ctx.plan?.lessons || []).flatMap(l => l.keys || []))].slice(0, 40);
  const hard = tchHardAreas(ctx, 4), focus = (ctx.plan?.focus || []).slice(0, 4);
  const l = kind === "wish" ? { id: "W" + stamp, title: tchCut(text, 44), goal: tchCut(text, 200), topics: [tchCut(text, 40)], level: 2, keys: [], wish: true }
    : kind === "review" ? { id: "X" + stamp, title: "Slutrepetition", goal: "Det viktigaste inför provet – och det som har varit svårast.", topics: hard.length ? hard : focus, level: 3, keys: allKeys }
    : { id: "U" + stamp, title: "Utmaning: över ditt mål", goal: "Svårare uppgifter som går längre än provet kräver.", topics: focus, level: 5, extra: true, keys: allKeys };
  tchMutate(id, c => {
    if (kind === "wish") c.wish = tchCut(text, 300);
    if (!c.plan) c.plan = { at: Date.now(), grade: tchGrade(ex, c), summary: "", focus: [], lessons: [] };
    const i = c.plan.lessons.findIndex(x => !x.done);
    c.plan.lessons.splice(i < 0 ? c.plan.lessons.length : i, 0, l);
  });
  return l;
}

// ---------- En lektion ----------
function tchLines(b) { return (Array.isArray(b) ? b : typeof b === "string" ? b.split("\n") : []).map(x => tchCut(x, 130)).filter(Boolean).slice(0, 10); }
function tchNormStep(s, mat) {
  if (!s || typeof s !== "object") return null;
  const type = ["teach", "mc", "write"].includes(s.type) ? s.type : Array.isArray(s.options) ? "mc" : s.q ? "write" : "teach";
  const st = { type, say: tchCut(s.say, 260), board: tchLines(s.board) };
  if (type === "teach") return st.board.length || st.say ? st : null;
  st.q = tchCut(s.q, 260);
  if (!st.q) return null;
  st.hint = tchCut(s.hint, 220); st.explain = tchCut(s.explain, 320); st.topic = tchCut(s.topic, 40);
  st.key = Number.isInteger(s.card) && mat[s.card] ? mat[s.card].key : null;
  // Mer hjälp (när man har svarat fel) och kortet till glosboken
  const h = s.help && typeof s.help === "object" ? { say: tchCut(s.help.say, 220), board: tchLines(s.help.board).slice(0, 5) } : null;
  st.help = h && (h.say || h.board.length) ? h : null;
  st.note = s.note && typeof s.note === "object" && s.note.sv && s.note.es ? { sv: tchCut(s.note.sv, 150), es: tchCut(s.note.es, 230) } : null;
  if (type === "mc") {
    const why0 = Array.isArray(s.why) ? s.why : [];
    const raw = (Array.isArray(s.options) ? s.options : []).map((o, i) => [tchCut(o, 110), tchCut(why0[i], 200)]).filter(x => x[0]).slice(0, 5);
    const opts = raw.map(x => x[0]), why = raw.map(x => x[1]);
    const a = Math.round(Number(s.answer));
    if (opts.length < 2 || !(a >= 0 && a < opts.length)) return null;
    // AI:n lägger ofta det rätta svaret först – blanda
    const order = shuffle(opts.map((_, i) => i));
    st.options = order.map(i => opts[i]); st.answer = order.indexOf(a);
    st.why = order.map(i => why[i] || "");
  } else {
    st.answer = tchCut(s.answer, 260);
    if (!st.answer) return null;
    st.accept = (Array.isArray(s.accept) ? s.accept : []).map(x => tchCut(x, 140)).filter(Boolean).slice(0, 6);
    st.long = !!s.long || wordCount(st.answer) > 6;
  }
  return st;
}
async function tchMakeLesson(ex, lesson) {
  const id = tchCtxId(ex), ctx = tchGet(id), items = tchItems(ex), hard = hardAll();
  const byKey = new Map(items.map(it => [it.key, it]));
  let mat = (lesson.keys || []).map(k => byKey.get(k)).filter(Boolean);
  if (lesson.wish) {
    const words = String(lesson.goal || lesson.title).toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(w => w.length >= 4);
    mat.push(...items.filter(it => words.some(w => (it.sv + " " + it.es).toLowerCase().includes(w))).slice(0, 30));
  }
  const inMat = new Set(mat.map(it => it.key));
  mat.push(...items.filter(it => !inMat.has(it.key) && (hard[hardKeyOf(it)]?.w || 0) >= 2).sort((a, b) => (hard[hardKeyOf(b)]?.w || 0) - (hard[hardKeyOf(a)]?.w || 0)).slice(0, 8));
  if (mat.length < 14) mat.push(...items.filter(it => !mat.includes(it)).sort((a, b) => tchWeakScore(b, hard) - tchWeakScore(a, hard)).slice(0, 30 - mat.length));
  mat = [...new Set(mat)].slice(0, 50);
  const r = await tchApi("teachLesson", {
    lesson: { title: lesson.title, goal: lesson.goal, topics: lesson.topics, level: lesson.level, extra: !!lesson.extra, repeat: !!lesson.repeat, wish: !!lesson.wish },
    exam: tchExamInfo(ex), pace: tchPace(ctx), cards: tchCardsPayload(mat), notes: tchNotes(ex, 4500),
    weak: tchWeakList(items, 10), earlier: tchHistPayload(ctx, 5), wish: ctx.wish || ""
  }, 150000);
  const steps = (Array.isArray(r.steps) ? r.steps : []).map(s => tchNormStep(s, mat)).filter(Boolean);
  if (!steps.some(s => s.type !== "teach")) throw new Error("Läraren kunde inte göra lektionen just nu.");
  const part = p => ({ say: tchCut(p?.say, 300), board: tchLines(p?.board) });
  return { title: tchCut(r.title || lesson.title, 60), intro: part(r.intro), steps, outro: part(r.outro), keys: mat.map(it => it.key) };
}

// =====================================================================
//  Klassrummet: bilden, tavlan, bläckfisken, pratbubblan och ditt block
// =====================================================================
const TCH_STICK = `<svg viewBox="0 0 130 14" aria-hidden="true"><rect x="2" y="4" width="118" height="6" rx="3" fill="#8a5a2b"/><rect x="2" y="4" width="118" height="2" rx="1" fill="#b07a42"/><rect x="112" y="3" width="16" height="8" rx="4" fill="#f3ead6"/></svg>`;
function tchScene({ hud = false, lobby = false, owlLeft = false } = {}) {
  const sc = el("div", "tch-scene" + (lobby ? " lobby" : ""));
  const img = el("div", "tch-img");
  img.append(el("div", "tch-img-sharp"), el("div", "tch-img-blur"));
  const board = el("div", "tch-board"), chalk = el("div", "tch-chalk");
  board.append(chalk);
  const owlWrap = el("div", "tch-owl");
  const stick = el("span", "tch-stick"); stick.innerHTML = TCH_STICK;
  const owl = typeof mascotEl === "function" ? mascotEl("idle", "tch-owl-fig") : el("div", "tch-owl-fig");
  owlWrap.append(stick, owl);
  const bubble = el("div", "tch-bubble hidden"), bin = el("div", "tch-bubble-in");
  const ghost = el("span", "tch-bub-ghost"), typed = el("span", "tch-bub-typed");
  bin.append(ghost, typed); bubble.append(bin);
  const desk = el("div", "tch-desk"), floor = el("i", "tch-floor");
  const parts = [img, el("div", "tch-vignette"), board, owlWrap, bubble, desk, floor];
  let hudEl = null, P = {};
  if (hud) {
    // Lektionen: tavlan (överblicken) och bänken med ditt papper. Man tittar ner på pappret och upp på tavlan.
    const rig = el("div", "tch-rig"), bf = el("div", "tch-face tch-bface"), df = el("div", "tch-face tch-dface");
    bf.append(...parts);
    const ds = el("div", "tch-dscroll"), stack = el("div", "tch-stack");
    ds.append(stack);
    const tray = el("div", "tch-dtray"), dbub = el("div", "tch-dbub hidden"), dbtns = el("div", "tch-dbtns");
    const dowl = typeof mascotEl === "function" ? mascotEl("idle", "tch-dowl") : el("div", "tch-dowl");
    const dtxt = el("div", "tch-dtxt"), dghost = el("span", "tch-bub-ghost"), dtyped = el("span", "tch-bub-typed");
    dtxt.append(dghost, dtyped); dbub.append(dowl, dtxt);
    tray.append(dbub, dbtns);
    df.append(el("div", "tch-wood"), ds, tray);
    rig.append(bf, df);
    sc.append(rig);
    hudEl = el("div", "tch-hud"); sc.append(hudEl);
    P = { rig, df, ds, stack, tray, dbub, dbtns, dowl, dghost, dtyped, down: false };
    // Tryck utanför pappret: titta upp på tavlan igen
    df.addEventListener("click", ev => { if (!ev.target.closest(".tch-sheet, .tch-dtray, .tch-case, .tch-casev, .tch-gbook, .tch-bookv, button, textarea, input, a")) tchLook(S, false); });
    // Pennfodralet på bänken
    const kase = el("div", "tch-case");
    kase.setAttribute("role", "button"); kase.tabIndex = 0;
    kase.setAttribute("aria-label", "Pennfodral – byt penna"); kase.title = "Pennfodral – byt penna";
    kase.innerHTML = tchCaseSvg();
    kase.onclick = () => tchCaseOpen(S);
    kase.onkeydown = ev => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); tchCaseOpen(S); } };
    // Glosboken ligger under pennfodralet: hovra → fodralet rullar av, tryck → boken öppnas
    const book = el("div", "tch-gbook");
    book.setAttribute("role", "button"); book.tabIndex = 0;
    book.setAttribute("aria-label", "Glosbok – det du har sparat"); book.title = "Glosboken";
    book.innerHTML = `<i class="gb-pages"></i><i class="gb-spine"></i><span class="gb-label">Glosbok</span><i class="gb-band"></i><b class="gb-n"></b>`;
    book.onmouseenter = () => { if (!S.bookV) df.classList.add("bookhov"); };
    book.onmouseleave = () => { if (!S.bookV) df.classList.remove("bookhov"); };
    book.onclick = () => tchBookOpen(S);
    book.onkeydown = ev => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); tchBookOpen(S); } };
    df.append(book, kase);
    // Tryck längst ner i klassrummet (mot bänken) när en fråga väntar: titta ner på pappret
    bf.addEventListener("click", ev => {
      if (ev.target.closest("button, a, input, textarea, .tch-board")) return;
      const r = bf.getBoundingClientRect();
      if (ev.clientY < r.top + r.height * .55) return;
      if (tchL?.S === S && tchL.q && !tchL.q.e.done) { ev.tchHandled = true; tchToPaper(tchL.q.e); }
      else if (tchL?.S === S && tchL.gr?.paper) { ev.tchHandled = true; grPaper(); }
    });
    // Tryck var som helst i klassrummet (inte på något som redan gör något) → läraren skriver klart, annars vidare
    sc.addEventListener("click", ev => {
      const L = tchL;
      if (ev.tchHandled || !L || L.S !== S || L.busy || L.finished || S.down || S.caseV) return;
      if (ev.target.closest("button, a, input, textarea, select, label, [contenteditable], .tch-nav, .tch-hud, .tch-dface, .tch-form, .tch-paper form")) return;
      if (S.nav?.classList.contains("open")) return;
      if (S.writeDone) { tchSkipWrite(S); return; }
      if (S.navNext) tchNavGo(S, "next");
    });
    // Pennan: följer musen över pappret (dator)
    stack.addEventListener("pointermove", ev => { if (ev.pointerType === "mouse") tchPenMouse(S, ev); });
    stack.addEventListener("pointerleave", ev => { if (ev.pointerType === "mouse") { S.penMouse = null; tchPenIdle(S); } });
  } else sc.append(...parts);
  const S = { sc, img, board, chalk, owlWrap, owl, bubble, ghost, typed, desk, floor, hud: hudEl, lines: [], owlLeft, ...P };
  // Bläckfisken till vänster (på startsidan ligger bubblorna för chatten, dokumentet och kistan till höger)
  if (owlLeft) { owlWrap.classList.add("left"); bubble.classList.add("left"); board.classList.add("owl-left"); }
  if ("ResizeObserver" in window) {
    S.ro = new ResizeObserver(() => tchLayout(S));
    S.ro.observe(sc); S.ro.observe(desk); if (hudEl) S.ro.observe(hudEl); if (S.tray) S.ro.observe(S.tray);
  }
  // Tryck på tavlan: skriv klart direkt – eller, när en fråga väntar, titta ner på pappret
  board.addEventListener("click", e => {
    if (e.target.closest("button")) return;
    if (S.writeDone) { e.tchHandled = true; tchSkipWrite(S); return; }
    if (S.rig && tchL?.S === S && tchL.q && !tchL.q.e.done) { e.tchHandled = true; tchToPaper(tchL.q.e); }
    else if (S.rig && tchL?.S === S && tchL.gr?.paper) { e.tchHandled = true; grPaper(); }
  });
  document.fonts?.load?.('24px "Patrick Hand"').then(() => tchFit(S), () => {});
  if (S.rig) document.fonts?.load?.('24px "Caveat"').then(() => { S.pw = 0; tchPaperLayout(S); }, () => {});
  return S;
}
// Placerar bilden (som "cover", med tavlan i mitten), tavlan, bläckfisken och pratbubblan
function tchLayout(S) {
  const sc = S.sc;
  if (!sc.isConnected) { S.ro?.disconnect(); return; }
  const W = sc.clientWidth, H = sc.clientHeight;
  if (W < 60 || H < 60) return;
  if (S.rig) tchPaperLayout(S);
  // Låg och bred skärm (mobilen på tvären): ditt block och pratbubblan i en spalt till vänster, tavlan till höger
  const wide = W >= 600 && H < 480 && W > H * 1.3;
  if (sc.classList.contains("tch-wide") !== wide) sc.classList.toggle("tch-wide", wide);
  // Startsidan: prickarna för sidbyte flyttas till mitten under tavlan så att spalten får plats ända ner
  if (sc.classList.contains("lobby")) document.body.classList.toggle("tch-dots-side", wide);
  const L = wide || S.owlLeft;
  S.owlWrap.classList.toggle("left", L);
  S.bubble.classList.toggle("left", L && !wide);
  S.board.classList.toggle("owl-left", L);
  const hudB = S.hud ? S.hud.offsetTop + S.hud.offsetHeight + 6 : 8;
  const deskTop = S.desk.offsetTop, topLim = S.hud ? hudB : 8;
  const bubIn = S.bubble.firstElementChild;
  if (wide) { tchLayoutWide(S, W, H, hudB, deskTop, topLim, bubIn); tchFit(S); return; }
  const s = Math.max(W / TCH_IW, H / TCH_IH), iw = TCH_IW * s, ih = TCH_IH * s;
  const ox = Math.min(0, Math.max(W - iw, W / 2 - (TCH_FRAME.x1 + TCH_FRAME.x2) / 2 * s));
  const oy = Math.min(0, Math.max(H - ih, (H - ih) * 0.3));
  Object.assign(S.img.style, { width: iw + "px", height: ih + "px", left: ox + "px", top: oy + "px" });
  const X = x => x * s + ox, Y = y => y * s + oy;
  const bx1 = Math.max(X(TCH_BOARD.x1), 6), bx2 = Math.min(X(TCH_BOARD.x2), W - 6);
  const by1 = Math.max(Y(TCH_BOARD.y1), hudB);
  // Lämna plats för en pratbubbla på två rader ovanför bänken
  let by2 = Math.min(Y(TCH_BOARD.y2), deskTop - 70);
  if (by2 - by1 < 110) by2 = Math.min(deskTop - 4, by1 + 110);
  // Bläckfisken: bredvid tavlan om det finns plats (dator), annars framför tavlans nedre hörn (mobil).
  // Fötterna står bakom bänken (ditt block). owlLeft = till vänster om tavlan i stället för till höger.
  const frameEdge = L ? X(TCH_FRAME.x1) : X(TCH_FRAME.x2), room = L ? frameEdge : W - frameEdge, side = room >= 96;
  const oh = side ? Math.max(120, Math.min(270, (by2 - by1) * 0.66, room * 2.1)) : Math.max(84, Math.min(165, deskTop - by2 + 52));
  const ow = oh * 0.794;
  const owlX = L ? (side ? Math.max(4, frameEdge - ow * 0.7) : 4) : (side ? Math.min(W - ow - 4, frameEdge - ow * 0.3) : W - ow - 4);
  const owlTop = deskTop + oh * 0.1 - oh;
  Object.assign(S.owlWrap.style, { width: ow + "px", height: oh + "px", left: owlX + "px", top: owlTop + "px" });
  S.owlWrap.dataset.side = side ? "side" : "front";
  // Pratbubblan börjar/slutar vid bläckfisken, ovanför bänken
  if (L) {
    const bl = owlX + ow * 0.84, bw = Math.max(150, Math.min(540, W - bl - 8));
    Object.assign(S.bubble.style, { left: Math.min(bl, W - bw - 6) + "px", width: bw + "px", bottom: (H - deskTop + 8) + "px" });
  } else {
    const minL = S.nav ? 80 : 6;   // menyn längst ner till vänster
    const br = owlX + ow * 0.16, bw = Math.max(150, Math.min(540, br - minL - 2));
    Object.assign(S.bubble.style, { left: Math.max(6, br - bw) + "px", width: bw + "px", bottom: (H - deskTop + 8) + "px" });
  }
  bubIn.style.maxHeight = Math.max(40, Math.min(H * 0.46, deskTop - 8 - topLim) - 26) + "px";
  // Kritan slutar ovanför pratbubblan, så att ingen text hamnar bakom den
  const bubTop = S.bubble.classList.contains("hidden") ? deskTop : deskTop - 8 - S.bubble.offsetHeight;
  const cy2 = Math.max(Math.min(by2, by1 + 110), Math.min(by2, bubTop - 6));
  Object.assign(S.board.style, { left: bx1 + "px", top: by1 + "px", width: (bx2 - bx1) + "px", height: Math.max(60, cy2 - by1) + "px" });
  // Tavlans text går runt bläckfisken
  const ovX = Math.max(0, L ? (owlX + ow * 0.86) - bx1 : bx2 - (owlX + ow * 0.14)), ovY = Math.max(0, cy2 - (owlTop + oh * 0.12));
  S.chalk.style.setProperty("--owl-w", (ovY > 6 ? ovX : 0) + "px");
  S.chalk.style.setProperty("--owl-h", (ovX > 0 ? ovY : 0) + "px");
  tchFit(S);
}
// Spalten till vänster (pratbubblan ovanför ditt block), tavlan till höger och bläckfisken mellan dem.
// Bilden förstoras så att tavlan fyller ytan till höger om spalten (resten av tavlan ligger bakom spalten).
function tchLayoutWide(S, W, H, hudB, deskTop, topLim, bubIn) {
  const colR = S.desk.offsetLeft + S.desk.offsetWidth;
  const floor = S.floor.offsetTop;                                  // startsidan: ovanför prickarna för sidbyte
  const xR = W - (S.sc.classList.contains("lobby") ? 84 : 10);       // startsidan: knapparna (chatt, dokument, kista) till höger
  const s = Math.max(W / TCH_IW, H / TCH_IH, (xR + 6) / TCH_BOARD.x2, (xR - colR) / (TCH_BOARD.x2 - TCH_BOARD.x1));
  const iw = TCH_IW * s, ih = TCH_IH * s;
  const ox = Math.min(0, Math.max(W - iw, xR + 6 - TCH_BOARD.x2 * s));
  const oy = Math.min(0, Math.max(H - ih, (hudB + floor) / 2 - (TCH_BOARD.y1 + TCH_BOARD.y2) / 2 * s));
  Object.assign(S.img.style, { width: iw + "px", height: ih + "px", left: ox + "px", top: oy + "px" });
  const X = x => x * s + ox, Y = y => y * s + oy;
  const bx1 = Math.max(X(TCH_BOARD.x1), colR + 10), bx2 = Math.min(X(TCH_BOARD.x2), xR);
  const by1 = Math.max(Y(TCH_BOARD.y1), hudB), by2 = Math.max(by1 + 80, Math.min(Y(TCH_BOARD.y2), floor - 6));
  if (S.sc.classList.contains("lobby")) document.body.style.setProperty("--tch-dots-x", Math.round((bx1 + bx2) / 2) + "px");
  Object.assign(S.board.style, { left: bx1 + "px", top: by1 + "px", width: Math.max(80, bx2 - bx1) + "px", height: (by2 - by1) + "px" });
  // Bläckfisken står längst ner vid spaltens kant och pekar mot tavlan
  const oh = Math.max(84, Math.min(150, (H - hudB) * 0.42)), ow = oh * 0.794;
  const owlX = colR - ow * 0.22, owlTop = H - oh * 0.95;
  Object.assign(S.owlWrap.style, { width: ow + "px", height: oh + "px", left: owlX + "px", top: owlTop + "px" });
  S.owlWrap.dataset.side = "side";
  const ovX = Math.max(0, owlX + ow * 0.86 - bx1), ovY = Math.max(0, by2 - (owlTop + oh * 0.12));
  S.chalk.style.setProperty("--owl-w", (ovY > 6 ? ovX : 0) + "px");
  S.chalk.style.setProperty("--owl-h", (ovX > 0 ? ovY : 0) + "px");
  // Pratbubblan i spalten, ovanför ditt block (pilen pekar mot bläckfisken till höger)
  Object.assign(S.bubble.style, { left: "8px", width: Math.max(150, colR - 14) + "px", bottom: (H - deskTop + 8) + "px" });
  bubIn.style.maxHeight = Math.max(40, deskTop - 8 - topLim - 26) + "px";
}
// Kritan blir så stor som möjligt utan att texten tar slut på tavlan
function tchFit(S) {
  const c = S.chalk;
  if (!c.isConnected) return;
  const h = c.clientHeight, w = c.clientWidth;
  if (h < 30 || w < 60) return;
  let fs = Math.round(Math.max(14, Math.min(36, h / 6.4, w / 15)));
  c.style.fontSize = fs + "px";
  for (let i = 0; i < 40 && fs > 11 && (c.scrollHeight > h + 2 || c.scrollWidth > w + 2); i++) { fs -= 1; c.style.fontSize = fs + "px"; }
}
// En rad på tavlan: "# rubrik", "- punkt", **gul krita**, __understruket__
function tchFmt(text) {
  let t = String(text ?? ""), cls = "";
  if (/^#\s+/.test(t)) { cls = "h"; t = t.replace(/^#\s+/, ""); }
  else if (/^[-•*]\s+/.test(t)) { cls = "li"; t = t.replace(/^[-•*]\s+/, ""); }
  return { cls, html: tchEsc(t).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/__(.+?)__/g, "<u>$1</u>") };
}
// Skriver rader på tavlan (som med krita, en rad i taget). items: text eller { text, cls, prefix, button, data, row }
function tchBoard(S, items, opt = {}) {
  S.chalk.innerHTML = '<i class="tch-sp1"></i><i class="tch-sp2"></i>';
  S.lines = [];
  return tchAdd(S, items, opt);
}
// Syns klassrummet just nu? (startsidans klassrum ritas i förväg i bakgrunden – då ska kritan inte låta)
function tchVisible(S) {
  if (document.hidden || !S.sc.isConnected) return false;
  if (S.sc.closest(".tch-view")) return !S.down;
  return tchPageActive();
}
function tchAdd(S, items, { instant = false } = {}) {
  if (S.writeDone) S.writeDone();
  const c = S.chalk, els = [];
  for (const it of items) {
    if (it == null || it === "") continue;
    const o = typeof it === "string" ? { text: it } : it;
    let e;
    if (o.row) {
      e = el("div", "tch-l row " + (o.cls || ""));
      for (const b of o.row) { const x = el("button", "tch-chip " + (b.cls || ""), b.label); x.type = "button"; x.onclick = b.onclick; if (b.title) x.title = b.title; e.append(x); }
    } else {
      const f = tchFmt(o.text);
      e = el(o.button ? "button" : "div", ["tch-l", f.cls, o.cls].filter(Boolean).join(" "));
      if (o.button) { e.type = "button"; e.onclick = o.button; }
      if (o.prefix) e.append(el("span", "tch-pre", o.prefix));
      const t = el("span", "tch-tx"); t.innerHTML = f.html; e.append(t);
      S.lines.push(o.text);
    }
    if (o.data) Object.assign(e.dataset, o.data);
    c.append(e); els.push(e);
  }
  tchFit(S);
  return new Promise(resolve => {
    if (instant || !animOn() || !els.length) { resolve(); return; }
    const total = els.reduce((n, e) => n + e.textContent.length, 0);
    const k = Math.min(1, 3.4 / Math.max(.5, total * 0.024));
    const br = S.board.getBoundingClientRect();
    let t = 0;
    for (const e of els) {
      const d = Math.max(.16, Math.min(1.1, (.16 + e.textContent.length * .024) * k));
      // Kritan sveper bara över texten (inte hela raden): från textens vänsterkant till högerkant
      const er = e.getBoundingClientRect(), kids = [...e.children].filter(x => x.getClientRects().length);
      let x0 = er.left, x1 = er.right, yb = er.bottom;
      if (kids.length) {
        const rr = kids.flatMap(x => [...x.getClientRects()]);
        x0 = Math.min(...rr.map(q => q.left)); x1 = Math.max(...rr.map(q => q.right)); yb = Math.max(...rr.map(q => q.bottom));
      }
      e.style.setProperty("--r0", Math.max(0, er.right - x0).toFixed(1) + "px");
      e.style.setProperty("--d", d.toFixed(2) + "s"); e.style.setProperty("--dl", t.toFixed(2) + "s");
      e.classList.add("w");
      const at = t, row = { x0: x0 - br.left, x1: x1 - br.left, y: yb - br.top - (er.height > 0 ? Math.min(er.height, yb - er.top) * .2 : 0) };
      setTimeout(() => {
        if (!e.isConnected || !e.classList.contains("w") || !tchVisible(S)) return;
        sfx("chalk", d);
        tchChalkMove(S, row, d);
      }, at * 1000);
      t += d * .92;
    }
    const done = () => { clearTimeout(S.writeT); S.writeDone = null; tchChalkRest(S); resolve(); };
    S.writeDone = done;
    S.writeT = setTimeout(done, t * 1000 + 150);
  });
}
// Tryck på tavlan: allt som skrivs just nu syns direkt
// Kritbiten (eller pennan) i lärarens hand: spetsen följer texten när den skrivs på tavlan
function tchChalkEl(S) {
  if (S.chalkPc?.isConnected) return S.chalkPc;
  S.chalkPc = el("i", "tch-chalkpc");
  S.board.append(S.chalkPc);
  return S.chalkPc;
}
function tchChalkMove(S, row, d) {
  if (!animOn()) return;
  const pc = tchChalkEl(S);
  pc.style.fontSize = S.chalk.style.fontSize || "24px";
  pc.style.transition = "none";
  pc.style.setProperty("--x", row.x0.toFixed(1) + "px"); pc.style.setProperty("--y", row.y.toFixed(1) + "px");
  pc.classList.add("on");
  void pc.offsetWidth;
  pc.style.transition = `transform ${d.toFixed(2)}s linear, opacity .2s`;
  pc.style.setProperty("--x", row.x1.toFixed(1) + "px");
}
function tchChalkRest(S) {
  const pc = S.chalkPc;
  if (!pc?.isConnected) return;
  pc.style.transition = "transform .45s ease-in, opacity .45s";
  pc.style.setProperty("--y", (parseFloat(pc.style.getPropertyValue("--y")) + 26) + "px");
  pc.classList.remove("on");
}
function tchSkipWrite(S) {
  if (!S.writeDone) return;
  S.chalk.querySelectorAll(".tch-l.w").forEach(e => e.classList.remove("w"));
  S.writeDone();
}
// Bläckfisken säger något (pratbubblan skrivs fram)
function tchSay(S, text, mood) {
  if (mood && S.owl?.dataset && typeof setMood === "function" && S.owl.dataset.mood !== mood) setMood(S.owl, mood);
  if (mood && S.dowl?.dataset && typeof setMood === "function" && S.dowl.dataset.mood !== mood) setMood(S.dowl, mood);
  clearInterval(S.typeT);
  const full = String(text || "").trim();
  S.bubble.classList.toggle("hidden", !full);
  S.ghost.textContent = full;
  S.typed.textContent = animOn() ? "" : full;
  if (S.dbub) {
    S.dbub.classList.toggle("hidden", !full);
    S.dghost.textContent = full;
    S.dtyped.textContent = animOn() ? "" : full;
    if (full && S.down) playClass(S.dbub, "tch-pop");
  }
  tchLayout(S);   // tavlans text ska sluta ovanför bubblan
  if (!full) return;
  playClass(S.bubble, "tch-pop");
  S.owlWrap.classList.add("talk");
  clearTimeout(S.talkT);
  S.talkT = setTimeout(() => S.owlWrap.classList.remove("talk"), Math.min(4200, 500 + full.length * 24));
  if (!animOn()) return;
  let i = 0;
  S.typeT = setInterval(() => {
    i = Math.min(full.length, i + 2);
    const t = full.slice(0, i);
    S.typed.textContent = t;
    if (S.dtyped) S.dtyped.textContent = t;
    if (i >= full.length) clearInterval(S.typeT);
  }, 22);
}
// Ditt block längst ner (knappar, svarsrutan)
function tchDesk(S, parts) {
  S.desk.replaceChildren();
  const list = (parts || []).filter(Boolean);
  if (!list.length) return;
  const paper = el("div", "tch-paper");
  paper.append(...list);
  S.desk.append(paper);
}
// Knapparna nere på bänken (när man tittar på pappret)
function tchTray(S, parts) {
  if (!S.dbtns) return;
  S.dbtns.replaceChildren(...(parts || []).filter(Boolean));
}
function tchBtn(label, onclick, cls = "") { const b = el("button", "tch-btn " + cls, label); b.type = "button"; b.onclick = onclick; return b; }
function tchRow(...kids) { const r = el("div", "tch-row"); r.append(...kids.filter(Boolean)); return r; }

// =====================================================================
//  Bänken: man tittar ner på sitt papper. Frågorna skrivs där med blyerts,
//  flerval kryssas i och svaren skrivs på raderna. Tavlan är överblicken.
// =====================================================================
const TCH_PAPER_RATIO = 782 / 573;          // pappret i fotot (bredd → höjd)
const TCH_ROWS = 17;                        // rader på ett papper
const TCH_PTOP = 0.036, TCH_PSP = 0.0542;   // första radens överkant och radavståndet (andel av papprets höjd)
// Rutan att kryssa i (lite ojämn, som ritad för hand) och lärarens röda bock/kryss
const TCH_BOX = `<svg class="tch-box" viewBox="0 0 24 24" aria-hidden="true"><path class="bx" d="M3.6 4.3 L20.2 3.7 L20.7 20.3 L3.9 20.8 Z"/><path class="x1" d="M6.5 7 L18 18.2"/><path class="x2" d="M17.6 6.6 L6.8 18.4"/><ellipse class="rc" cx="12" cy="12.2" rx="13.5" ry="11"/></svg>`;
const TCH_MARK = {
  ok: `<svg viewBox="0 0 40 32" aria-hidden="true"><path d="M4 17 L14 27 L36 4"/></svg>`,
  bad: `<svg viewBox="0 0 40 32" aria-hidden="true"><path d="M8 5 L32 28"/><path d="M32 5 L8 28"/></svg>`
};
// Pappret får plats på skärmen (dator) eller fyller bredden (mobil – då kan man skrolla)
function tchPaperLayout(S) {
  const W = S.sc.clientWidth, H = S.sc.clientHeight;
  if (W < 60 || H < 60) return;
  const hudB = S.hud ? S.hud.offsetTop + S.hud.offsetHeight + 6 : 8;
  const size = availH => {
    const availW = W - 24, fitH = availH / TCH_PAPER_RATIO, minW = Math.min(availW, 420), maxW = Math.min(availW, 640);
    return Math.round(W < 700 ? Math.min(availW, 560) : Math.max(minW, Math.min(maxW, fitH)));
  };
  // Bred skärm (dator, mobilen på tvären): pratbubblan och knapparna bredvid pappret, så att pappret blir större.
  // Räcker inte platsen på båda sidor ligger pappret till vänster och knapparna till höger.
  const pwSide = size(H - hudB - 22), side = W >= 700 && W - pwSide - 48 >= 220, center = side && (W - pwSide) / 2 >= 270;
  if (S.df.classList.contains("side") !== side) S.df.classList.toggle("side", side);
  S.df.classList.toggle("pleft", side && !center);
  if (side) S.df.style.setProperty("--trayw", Math.round(center ? Math.min(400, (W - pwSide) / 2 - 28) : Math.min(420, W - pwSide - 40)) + "px");
  const trayH = side ? 0 : S.tray.offsetHeight;
  S.ds.style.top = hudB + "px"; S.ds.style.bottom = trayH + "px";
  const pw = side ? pwSide : size(H - hudB - trayH - 22);
  tchCasePlace(S, W, H, hudB, side, center, side ? pwSide : pw, trayH);
  if (S.pw === pw) return;
  S.pw = pw;
  const ph = pw * TCH_PAPER_RATIO, sp = ph * TCH_PSP;
  S.sp = sp;
  S.df.style.setProperty("--pw", pw + "px");
  S.df.style.setProperty("--sp", sp.toFixed(2) + "px");
  S.df.style.setProperty("--ptop", (ph * TCH_PTOP).toFixed(2) + "px");
  S.stack.querySelectorAll("textarea.tch-pin").forEach(tchGrow);
  S.stack.querySelectorAll(".tch-sheet").forEach(tchRows);
  S.df.style.setProperty("--penh", Math.round(Math.max(110, Math.min(200, sp * 5.2))) + "px");
  S.df.style.setProperty("--ink", tchPenCur().ink);
  if (S.pen?.isConnected) { if (tchPenQ(S)) tchPenIdle(S); else tchPenRest(S, true); }
}
// Titta ner på pappret (true) eller upp på tavlan (false)
function tchLook(S, down, { instant = false } = {}) {
  if (!S?.rig) return Promise.resolve();
  if (S.down === down) return Promise.resolve();
  S.down = down;
  const anim = animOn() && !instant;
  S.rig.classList.toggle("instant", !anim);
  S.rig.classList.toggle("down", down);
  if (anim) {
    S.rig.classList.remove("moving"); void S.rig.offsetWidth; S.rig.classList.add("moving");
    clearTimeout(S.moveT); S.moveT = setTimeout(() => S.rig.classList.remove("moving"), 1150);
  }
  if (!down && S.df.contains(document.activeElement)) document.activeElement.blur();
  if (!down && S.stack) { S.penMouse = null; S.stack.classList.remove("penmode"); }
  if (!down && S.caseV) tchCaseClose(S);
  if (!down && S.bookV && !S.bookV.classList.contains("writing")) tchBookClose(S);
  // Klar fråga + upp till tavlan → läraren börjar skriva 1,5 s efter att blicken är uppe (ingen "Fortsätt" behövs)
  clearTimeout(S.contT);
  const ce = S.contFor;
  if (!down && ce && tchL?.S === S && tchL.cur?.queue[tchL.cur.pos] === ce)
    S.contT = setTimeout(() => { if (!S.down && S.contFor === ce && tchL?.S === S && tchL.cur?.queue[tchL.cur.pos] === ce) tchNext(); }, (anim ? 1100 : 0) + 1500);
  if (down) { tchSkipWrite(S); if (!S.stack.querySelector(".tch-sheet:not(.away)")) tchNewSheet(S); }
  return new Promise(r => setTimeout(r, anim ? 1100 : 0));
}
// Ner till pappret med frågan (skrivs dit om den inte redan står där)
function tchToPaper(e) {
  const L = tchL;
  if (!L || L.q?.e !== e) return;
  tchLook(L.S, true).then(() => { if (tchL === L && L.q?.e === e) tchPaperAsk(e); });
}
function tchRows(sheet) {
  const S = tchL?.S, sp = S?.sp || 30, inner = sheet.querySelector(".tch-sin");
  const used = inner ? Math.ceil((inner.scrollHeight - (parseFloat(getComputedStyle(inner).paddingTop) || 0) - sp * .5) / sp) : 0;
  sheet.style.setProperty("--rows", Math.max(TCH_ROWS, used));
}
function tchNewSheet(S) {
  const old = S.stack.querySelector(".tch-sheet:not(.away)");
  const sh = el("div", "tch-sheet"), sin = el("div", "tch-sin");
  sh.append(el("i", "tch-rules"), sin);
  if (old) {
    // Det fyllda pappret läggs undan åt sidan
    old.style.top = old.offsetTop + "px";
    old.classList.add("away");
    setTimeout(() => old.remove(), 700);
    sfx("paper");
  }
  S.stack.append(sh);
  if (S.pen?.isConnected) S.stack.append(S.pen);   // pennan ovanpå det nya pappret
  if (old && animOn()) playClass(sh, "tch-sheet-in");
  S.ds.scrollTop = 0;
  return sh;
}
// Texten som skrivs med blyerts: ett ord i taget
function tchWords(box, text) {
  const words = String(text ?? "").split(/(\s+)/);
  for (const w of words) {
    if (!w) continue;
    if (/^\s+$/.test(w)) { box.append(document.createTextNode(" ")); continue; }
    box.append(el("span", "pw", w));
  }
  return box;
}
// Texten skrivs fram som för hand: från vänster till höger på en rad, sedan nästa rad (snabbt)
function tchPencil(block) {
  const ws = [...block.querySelectorAll(".pw:not(.on), .tch-box:not(.on)")];
  if (!animOn() || !ws.length) { ws.forEach(w => w.classList.add("on")); return 0; }
  const rs = ws.map(w => w.getBoundingClientRect());
  const lines = [];
  rs.forEach((r, i) => {
    let ln = lines.find(l => Math.abs(l.top - r.top) < Math.max(4, r.height * .5));
    if (!ln) lines.push(ln = { top: r.top, items: [] });
    ln.items.push(i);
  });
  lines.sort((a, b) => a.top - b.top);
  const span = lines.reduce((n, l) => n + Math.max(...l.items.map(i => rs[i].right)) - Math.min(...l.items.map(i => rs[i].left)), 0);
  const speed = Math.max(650, span / 2.2);   // px per sekund (högst ~2,2 s för ett helt block)
  let t = 0;
  for (const l of lines) {
    const x0 = Math.min(...l.items.map(i => rs[i].left)), x1 = Math.max(...l.items.map(i => rs[i].right));
    for (const i of l.items) {
      ws[i].style.animationDelay = (t + (rs[i].left - x0) / speed).toFixed(3) + "s";
      ws[i].style.animationDuration = Math.max(.03, rs[i].width / speed).toFixed(3) + "s";
      ws[i].classList.add("on");
    }
    t += (x1 - x0) / speed + .07;
  }
  if (tchVisible(tchL?.S || {}) || tchL?.S?.down) sfx("pencil", Math.min(.9, t));
  return t;
}
// Lägg ett frågeblock på pappret (får det inte plats: ett nytt papper)
function tchPaperPlace(S, block) {
  let sheet = S.stack.querySelector(".tch-sheet:not(.away)") || tchNewSheet(S);
  let inner = sheet.querySelector(".tch-sin");
  const hadAny = inner.children.length > 0;
  const gap = hadAny ? el("div", "tch-pgap") : null;
  if (gap) inner.append(gap);
  inner.append(block);
  const sp = S.sp || 30, padTop = parseFloat(getComputedStyle(inner).paddingTop) || 0;
  const bottomRow = (block.offsetTop + block.offsetHeight - padTop) / sp;
  if (hadAny && bottomRow > TCH_ROWS + .3) {
    gap.remove(); block.remove();
    sheet = tchNewSheet(S); inner = sheet.querySelector(".tch-sin");
    inner.append(block);
  }
  tchRows(sheet);
  requestAnimationFrame(() => tchPaperShow(S, block));
}
// Skrolla så att blocket syns (mobil, eller när tangentbordet är uppe)
function tchPaperShow(S, node) {
  if (!node?.isConnected || !S.ds) return;
  const r = node.getBoundingClientRect(), d = S.ds.getBoundingClientRect();
  if (r.top < d.top + 6 || r.bottom > d.bottom - 6) S.ds.scrollBy({ top: (r.top - d.top) - Math.max(8, (d.height - r.height) / 3), behavior: animOn() ? "smooth" : "auto" });
}
function tchGrow(ta) {
  const sp = tchL?.S?.sp || parseFloat(getComputedStyle(ta).lineHeight) || 30;
  ta.style.height = "0px";
  const n = Math.max(1, Math.round((ta.scrollHeight + 2) / sp - .15));
  ta.style.height = (n * sp) + "px";
  const sh = ta.closest(".tch-sheet");
  if (sh) tchRows(sh);
}
// Frågan på pappret: numret, frågan och sedan rutorna att kryssa i eller raderna att skriva på
function tchPaperAsk(e) {
  const L = tchL, S = L.S, s = e.s;
  if (e.pq?.isConnected) { tchPaperFocus(e); return; }
  const n = L.qn = (L.qn || 0) + 1;
  const pq = el("div", "tch-pq" + (e.review ? " review" : ""));
  const q = el("div", "tch-pq-q");
  q.append(el("span", "pw tch-pnum", n + "."), document.createTextNode(" "));
  tchWords(q, s.q);
  pq.append(q);
  if (s.type === "mc") {
    const list = el("div", "tch-po-list");
    s.options.forEach((o, i) => {
      const b = el("button", "tch-po");
      b.type = "button"; b.dataset.i = String(i);
      b.setAttribute("aria-label", `${"ABCDE"[i]}: ${o}`);
      b.innerHTML = TCH_BOX;
      const t = el("span", "tch-po-t"); tchWords(t, o);
      b.append(t);
      b.onclick = () => tchTick(e, i, b);
      list.append(b);
    });
    pq.append(list);
  } else pq.append(tchPaperInput(e));
  e.pq = pq;
  tchPaperPlace(S, pq);
  tchPenRest(S);
  const dur = tchPencil(pq);
  setTimeout(() => { if (tchL === L && !e.done) { L.sess.mark(); tchPenLift(e); } }, dur * 1000);   // tiden för Snabbt svar
  setTimeout(() => { if (tchL === L && L.q?.e === e && S.down) tchPaperFocus(e); }, Math.min(1600, dur * 1000));
}
function tchPaperFocus(e) {
  const S = tchL?.S;
  if (!S?.down || e.done) return;
  if (e.penLive) setTimeout(() => tchPenIdle(S), 380);
  if (e.ta?.isConnected && !e.ta.readOnly) {
    const ta = e.ta;
    ta.focus({ preventScroll: true });
    setTimeout(() => { if (ta.isConnected) tchPaperShow(S, ta.closest(".tch-pa") || ta); }, 350);
  } else tchPaperShow(S, e.pq);
}
function tchPaperInput(e) {
  const s = e.s, wrap = el("div", "tch-pa");
  const ta = el("textarea", "tch-pin");
  ta.rows = 1;
  ta.placeholder = s.long ? "Skriv ditt svar här …" : "Skriv svaret här …";
  ta.spellcheck = false; ta.setAttribute("autocapitalize", "off"); ta.setAttribute("autocomplete", "off");
  ta.setAttribute("enterkeyhint", "done"); ta.setAttribute("aria-label", "Ditt svar");
  ta.lang = isLanguage() ? cfg().lang : "sv";
  ta.oninput = () => { tchGrow(ta); tchPenType(tchL?.S, ta); };
  ta.onclick = ta.onkeyup = ev => { if (ev.type === "click" || /^Arrow|Home|End/.test(ev.key)) tchPenType(tchL?.S, ta); };
  ta.onfocus = () => setTimeout(() => tchPenType(tchL?.S, ta), 60);
  ta.onkeydown = ev => {
    ev.stopPropagation();
    if (ev.key === "Enter" && !ev.shiftKey) { ev.preventDefault(); tchSubmitWrite(e); }
    if (ev.key === "Escape") { ev.preventDefault(); tchLook(tchL.S, false); }
  };
  wrap.append(ta);
  e.ta = ta;
  requestAnimationFrame(() => tchGrow(ta));
  return wrap;
}
async function tchSubmitWrite(e) {
  const L = tchL, ta = e.ta;
  if (!L || !ta || e.done || L.busy || ta.readOnly) return;
  const v = ta.value.trim();
  if (!v) { playClass(ta.closest(".tch-pa") || ta, "shake"); ta.focus(); return; }
  ta.readOnly = true;
  ta.blur();
  await tchCheckWrite(e, v, ta.closest(".tch-pa") || ta);
}
// Kryssa i en ruta (flerval)
function tchTick(e, i, b) {
  const L = tchL;
  if (!L || e.done || L.busy || b.classList.contains("ticked") || b.classList.contains("crossed")) return;
  tchPenTick(L.S, b.querySelector(".tch-box") || b);
  b.style.setProperty("--tick", tchPenCur().ink);
  b.classList.add("ticked");
  sfx("pencil", .22);
  // Tavlan (överblicken) visar samma sak
  const bl = L.S.chalk.querySelector(`.tch-l.opt[data-i="${i}"]`);
  tchResult(e, i === e.s.answer, e.s.options[i], b);
  if (bl) bl.classList.add(i === e.s.answer ? "right" : "wrong");
  if (e.done) L.S.chalk.querySelector(`.tch-l.opt[data-i="${e.s.answer}"]`)?.classList.add("right");
}
// Skrivsvaret blir blyertstext (som det skrevs)
function tchFreeze(e, crossed = false) {
  const ta = e.ta;
  if (!ta?.isConnected) return null;
  const t = el("div", "tch-pans" + (crossed ? " crossed" : ""));
  t.style.color = tchPenCur().ink;   // skrivet med den penna man hade
  tchWords(t, ta.value.trim());
  t.querySelectorAll(".pw").forEach(w => w.classList.add("on", "now"));
  ta.replaceWith(t);
  e.ta = null;
  return t;
}
// Läraren rättar med rödpenna (och grönt för det som var bra)
function tchMark(e, kind) {
  if (!e.pq) return;
  e.pq.querySelector(".tch-pmark")?.remove();
  const m = el("i", "tch-pmark " + kind);
  m.innerHTML = TCH_MARK[kind];
  e.pq.append(m);
  if (animOn()) setTimeout(() => sfx("pencil", .18), 120);
}
function tchPen(e, lines) {
  if (!e.pq || !lines?.length) return;
  for (const [text, cls] of lines) {
    if (!text) continue;
    const d = el("div", "tch-pn " + (cls || "red"));
    tchWords(d, text);
    e.pq.append(d);
  }
  tchPencil(e.pq);
  const sh = e.pq.closest(".tch-sheet"); if (sh) tchRows(sh);
  setTimeout(() => tchPaperShow(tchL?.S, e.pq.lastElementChild), 80);
}
function tchScoreMark(e, score) {
  if (!e.pq || typeof score !== "number") return;
  const m = el("i", "tch-pscore" + (score >= 50 ? " good" : ""), Math.round(score) + "%");
  e.pq.append(m);
}
// Tangenter i lektionen: ↓ till pappret, ↑ till tavlan, 1–4 (eller A–D) kryssar i ett svar
function tchKey(ev) {
  const L = tchL;
  if (!L || ev.ctrlKey || ev.metaKey || ev.altKey || !L.S.sc.isConnected) return;
  const t = ev.target;
  if (t && (t.tagName === "TEXTAREA" || t.tagName === "INPUT" || t.isContentEditable)) return;
  if (document.querySelector(".cdlg-bg, .notes-panel.open")) return;
  const S = L.S, e = L.q?.e;
  if (ev.key === "Escape" && S.nav?.classList.contains("open")) { ev.preventDefault(); tchNavToggle(S, false); return; }
  if ((ev.key === "ArrowRight" || (ev.key === "Enter" && t?.tagName !== "BUTTON")) && S.navNext && !L.busy && !L.finished) { ev.preventDefault(); tchNavGo(S, "next"); return; }
  if (ev.key === "ArrowLeft" && !L.busy && !L.finished && tchBackTarget() >= 0) { ev.preventDefault(); tchNavGo(S, "back"); return; }
  if (ev.key === "ArrowDown" && e && !e.done) { ev.preventDefault(); tchToPaper(e); return; }
  if (ev.key === "ArrowUp" && S.down) { ev.preventDefault(); tchLook(S, false); return; }
  if (S.down && e && !e.done && e.s.type === "mc" && e.pq) {
    const k = ev.key.toLowerCase();
    let i = "1234".indexOf(k); if (i < 0) i = "abcd".indexOf(k);
    if (i >= 0 && i < e.s.options.length) { ev.preventDefault(); e.pq.querySelector(`.tch-po[data-i="${i}"]`)?.click(); }
  }
}
// =====================================================================
//  Blyertspennan: ligger bredvid pappret. När frågan står klar lyfts den: på datorn är den muspekaren
//  över pappret, och när man skriver eller kryssar glider spetsen dit och skriver. Spetsen sitter där nästa
//  bokstav kommer och pennan pekar snett ner åt höger, så den täcker inte det som redan står.
// =====================================================================
// Pennorna i pennfodralet. Den man har valt ligger på bänken (och skriver i sin färg); dess plats i fodralet är tom.
const TCH_PENS = [
  { id: "hb", name: "Blyertspenna", body: "#f2b91c", lead: "#3a3a40", ink: "#45454b", hb: true },
  { id: "yellow", name: "Gul", body: "#f5c518", lead: "#f2c200", ink: "#b08400" },
  { id: "orange", name: "Orange", body: "#f76707", lead: "#f76707", ink: "#d9480f" },
  { id: "red", name: "Röd", body: "#e03131", lead: "#e03131", ink: "#c92a2a" },
  { id: "pink", name: "Rosa", body: "#e64980", lead: "#e64980", ink: "#c2255c" },
  { id: "purple", name: "Lila", body: "#7048e8", lead: "#7048e8", ink: "#5f3dc4" },
  { id: "brown", name: "Brun", body: "#8b5a2b", lead: "#7a4a1e", ink: "#6f4518" },
  { id: "blue", name: "Blå", body: "#1c7ed6", lead: "#1c7ed6", ink: "#1864ab" },
  { id: "navy", name: "Mörkblå", body: "#2f3b8f", lead: "#2f3b8f", ink: "#283593" },
  { id: "green", name: "Grön", body: "#2f9e44", lead: "#2f9e44", ink: "#2b8a3e" },
  { id: "black", name: "Svart", body: "#2b2c31", lead: "#1a1b1e", ink: "#1f2023" }
];
function tchPenCur() { const id = load("app.tchPen", "hb"); return TCH_PENS.find(p => p.id === id) || TCH_PENS[0]; }
function tchMix(hex, k) {   // k < 0: mörkare, k > 0: ljusare
  const n = parseInt(hex.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255].map(v => Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k));
  return "#" + c.map(v => v.toString(16).padStart(2, "0")).join("");
}
let tchPU = 0;
// En penna (spetsen uppåt i 0,0 → 24×170). Blyertspennan har metallhylsa och suddgummi, färgpennorna en målad ände.
function tchPencilSvg(p) {
  const u = "tp" + (++tchPU), d = tchMix(p.body, -.28), l = tchMix(p.body, .3);
  const tail = p.hb
    ? `<rect x="4.6" y="139" width="14.8" height="13" rx="1.5" fill="url(#f${u})"/><path d="M4.6 143 H19.4 M4.6 147 H19.4" stroke="#6c7278" stroke-width=".8"/><rect x="5" y="151.5" width="14" height="17" rx="4" fill="#f08a9a"/><rect x="5" y="151.5" width="4" height="17" rx="2" fill="#fbb3be" opacity=".7"/>`
    : `<rect x="5" y="160" width="14" height="9" rx="1.5" fill="${d}"/><rect x="5" y="160" width="14" height="2.4" fill="#f1f3f5" opacity=".75"/>`;
  return `<svg viewBox="0 0 24 170" aria-hidden="true"><defs><linearGradient id="b${u}" x1="0" x2="1"><stop offset="0" stop-color="${d}"/><stop offset=".35" stop-color="${l}"/><stop offset=".7" stop-color="${p.body}"/><stop offset="1" stop-color="${d}"/></linearGradient><linearGradient id="w${u}" x1="0" x2="1"><stop offset="0" stop-color="#c9935a"/><stop offset=".5" stop-color="#efc893"/><stop offset="1" stop-color="#c08a52"/></linearGradient><linearGradient id="f${u}" x1="0" x2="1"><stop offset="0" stop-color="#8d939a"/><stop offset=".45" stop-color="#e3e6ea"/><stop offset="1" stop-color="#7d838a"/></linearGradient></defs><path d="M12 0 L9.2 8 L14.8 8 Z" fill="${p.lead}"/><path d="M9.2 8 L14.8 8 L19 30 L5 30 Z" fill="url(#w${u})"/><path d="M5 30 C7 27 9 31 12 28 C15 31 17 27 19 30 Z" fill="${p.body}"/><rect x="5" y="29" width="14" height="${p.hb ? 111 : 132}" fill="url(#b${u})"/><path d="M9.7 31 V${p.hb ? 140 : 160} M14.3 31 V${p.hb ? 140 : 160}" stroke="${d}" stroke-width=".7" opacity=".6"/>${tail}</svg>`;
}
function tchPenEl(S) {
  if (S.pen?.isConnected) return S.pen;
  S.pen = el("div", "tch-pen rest");
  S.pen.innerHTML = `<div class="tch-pen-in">${tchPencilSvg(tchPenCur())}</div>`;
  S.stack.append(S.pen);
  tchPenRest(S, true);
  return S.pen;
}
// Var på pappret (i .tch-stack-koordinater)
function tchPenPos(S, node, fx = 0, fy = 1) {
  const a = node.getBoundingClientRect(), b = S.stack.getBoundingClientRect();
  return { x: a.left - b.left + a.width * fx, y: a.top - b.top + a.height * fy };
}
function tchPenMove(S, x, y, mode = "fly") {
  const p = tchPenEl(S);
  p.classList.remove("rest");
  p.dataset.mode = mode;
  p.style.setProperty("--x", Math.round(x) + "px");
  p.style.setProperty("--y", Math.round(y) + "px");
}
// Pennan läggs ner bredvid pappret (eller nere i hörnet om det inte finns plats bredvid)
function tchPenRest(S, instant = false) {
  if (!S.stack) return;
  const p = S.pen?.isConnected ? S.pen : tchPenEl(S);
  const sheet = S.stack.querySelector(".tch-sheet:not(.away)");
  const pw = S.pw || 400, ph = sheet ? sheet.offsetHeight : pw * TCH_PAPER_RATIO;
  const room = (S.sc.clientWidth - pw) / 2;
  const besides = room >= 70 && !S.df.classList.contains("pleft");
  p.classList.toggle("instant", instant);
  p.classList.add("rest");
  p.classList.toggle("side", besides);
  p.dataset.mode = "rest";
  p.style.setProperty("--x", Math.round(besides ? pw + Math.min(54, room * .55) : pw - 26) + "px");
  p.style.setProperty("--y", Math.round(besides ? ph * .34 : ph * .62) + "px");
  if (instant) requestAnimationFrame(() => p.classList.remove("instant"));
}
// Den öppna frågan som pennan hör till (bara när man tittar ner)
function tchPenQ(S) {
  const L = tchL, e = L?.S === S && L.q?.e;
  return e && !e.done && e.pq?.isConnected && S.down && e.penLive ? e : null;
}
function tchPenMouse(S, ev) {
  if (!tchPenQ(S)) return;
  const b = S.stack.getBoundingClientRect();
  S.penMouse = { x: ev.clientX - b.left, y: ev.clientY - b.top };
  S.stack.classList.add("penmode");
  tchPenMove(S, S.penMouse.x, S.penMouse.y, "mouse");
}
// Där man ska skriva eller kryssa (när musen inte är över pappret)
function tchPenIdle(S) {
  const e = tchPenQ(S);
  if (!e) return;
  if (S.penMouse) return tchPenMove(S, S.penMouse.x, S.penMouse.y, "mouse");
  if (e.ta?.isConnected) return tchPenCaret(S, e.ta);
  const first = e.pq.querySelector(".tch-po:not(.crossed):not(.ticked) .tch-box");
  if (first) { const q = tchPenPos(S, first, .5, .5); tchPenMove(S, q.x, q.y, "hover"); }
}
// Spetsen till markören i textrutan (en osynlig kopia av texten mäter var den står)
function tchPenCaret(S, ta) {
  if (!ta?.isConnected) return;
  const wrap = ta.parentElement;
  let m = wrap.querySelector(".tch-mirror");
  if (!m) { m = el("div", "tch-mirror"); wrap.append(m); }
  m.style.left = ta.offsetLeft + "px"; m.style.top = ta.offsetTop + "px"; m.style.width = ta.clientWidth + "px";
  m.textContent = ta.value.slice(0, ta.selectionEnd ?? ta.value.length);
  const mk = el("span", "", "​"); m.append(mk);
  const sp = S.sp || 30;
  const a = mk.getBoundingClientRect(), b = S.stack.getBoundingClientRect();
  tchPenMove(S, a.left - b.left + 1, a.top - b.top + sp * .78, "write");
}
function tchPenType(S, ta) {
  if (!tchPenQ(S)) return;
  S.penMouse = null;
  S.stack.classList.remove("penmode");
  tchPenCaret(S, ta);
  const inn = S.pen?.firstElementChild;
  if (inn && animOn()) { inn.classList.remove("scribble"); void inn.offsetWidth; inn.classList.add("scribble"); }
}
// Kryss: spetsen ritar först ena strecket och sedan det andra (i takt med krysset)
function tchPenTick(S, box) {
  if (!S.pen || !animOn()) return;
  const r = box.getBoundingClientRect(), b = S.stack.getBoundingClientRect();
  const x0 = r.left - b.left, y0 = r.top - b.top, w = r.width, h = r.height;
  const go = (fx, fy, mode, t) => setTimeout(() => tchPenMove(S, x0 + w * fx, y0 + h * fy, mode), t);
  go(.27, .29, "fly", 0); go(.75, .76, "draw", 120); go(.73, .28, "fly", 290); go(.28, .77, "draw", 400);
}
// När frågan står klar på pappret lyfts pennan
function tchPenLift(e) {
  const S = tchL?.S;
  if (!S || e.done) return;
  e.penLive = true;
  tchPenIdle(S);
}

// Hur länge man stannar vid pappret efter ett rätt svar innan blicken går upp till tavlan (null = tills man tittar upp själv):
// flerval 1,5 s, skrivsvar på ett ord 2 s, längre skrivsvar 4 s – men i ämnen (inte språk) stannar man kvar när svaret är mer än en mening
function tchUpDelay(s) {
  if (s.type === "mc") return 1500;
  const a = String(s.answer || "").trim();
  if (wordCount(a) <= 1) return 2000;
  const sentences = a.split(/[.!?]+/).filter(x => x.trim().length > 1).length;
  if (!isLanguage() && sentences > 1) return null;
  return 4000;
}
// =====================================================================
//  Pennfodralet: ligger på bänken. Hovra → dragkedjan dras upp en bit och pennorna kikar fram.
//  Klicka → kameran zoomar in på fodralet (resten blir suddigt), det öppnas och vecklas ut.
//  Hovra på en penna → den lyfts mot kameran med vit kant. Klicka → den väljs, allt går baklänges
//  och pennan på bänken byts ut (den gamla läggs tillbaka i sin plats i fodralet).
// =====================================================================
function tchCaseSvg() {
  const u = "cs" + (++tchPU);
  const tips = ["#e03131", "#f5c518", "#1c7ed6", "#2f9e44", "#e64980", "#f76707", "#7048e8"]
    .map((c, i) => `<g transform="translate(${130 + (i % 2) * 6} ${44 + i * 20}) rotate(-28)"><rect x="-2.6" y="0" width="5.2" height="18" fill="${c}"/><path d="M-2.6 0 L0 -6 L2.6 0 Z" fill="#efc893"/><path d="M-1 -3.6 L0 -6 L1 -3.6 Z" fill="${c}"/></g>`).join("");
  const lens = "M140 24 C154 80 154 160 140 214 C126 160 126 80 140 24 Z";
  return `<svg viewBox="0 0 150 300" aria-hidden="true"><defs><linearGradient id="f${u}" x1="0" x2="1"><stop offset="0" stop-color="#121a30"/><stop offset=".45" stop-color="#27345e"/><stop offset="1" stop-color="#0f1526"/></linearGradient><pattern id="p${u}" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><path d="M0 2.5 H5" stroke="rgba(255,255,255,.05)" stroke-width="1.3"/></pattern><clipPath id="c${u}"><path d="${lens}"/></clipPath><linearGradient id="g${u}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="rgba(255,255,255,.12)"/><stop offset=".5" stop-color="rgba(255,255,255,0)"/><stop offset="1" stop-color="rgba(0,0,0,.18)"/></linearGradient></defs>
<rect x="3" y="3" width="144" height="294" rx="28" fill="url(#f${u})"/><rect x="3" y="3" width="144" height="294" rx="28" fill="url(#p${u})"/><rect x="3" y="3" width="144" height="294" rx="28" fill="url(#g${u})"/>
<g class="cs-gap"><path d="${lens}" fill="#0a0c13"/><g clip-path="url(#c${u})">${tips}</g><path d="M140 24 C154 80 154 160 140 214 M140 24 C126 80 126 160 140 214" fill="none" stroke="#b8925a" stroke-width="2.6" stroke-dasharray="1.3 1.5"/></g>
<rect x="9" y="9" width="132" height="282" rx="22" fill="none" stroke="#0b1020" stroke-width="5"/><rect class="cs-teeth" x="9" y="9" width="132" height="282" rx="22" fill="none" stroke="#b8925a" stroke-width="3" stroke-dasharray="1.3 1.6"/>
<g class="cs-slider"><rect x="134" y="20" width="12" height="14" rx="3" fill="#cfa86e" stroke="#7d5f32" stroke-width="1"/><rect x="136.5" y="32" width="7" height="20" rx="3.5" fill="#b8925a" stroke="#7d5f32" stroke-width="1"/><circle cx="140" cy="46" r="1.6" fill="#7d5f32"/></g>
<rect x="3" y="3" width="144" height="294" rx="28" fill="none" stroke="rgba(0,0,0,.45)" stroke-width="2"/></svg>`;
}
// Var fodralet ligger: till vänster om pappret (dator), till höger ovanför knapparna (mobilen på tvären)
// eller snett nere till vänster över pappret (mobil på höjden)
function tchCasePlace(S, W, H, hudB, side, center, pw, trayH) {
  const k = S.df.querySelector(".tch-case");
  if (!k) return;
  let h, x, y, rot, bk;   // bk: glosboken (förskjutning i bredder/höjder) och åt vilket håll fodralet rullar av
  if (side && center) {
    const room = (W - pw) / 2;
    h = Math.min(330, (H - hudB) * .58, room * 1.25); x = room * .42; y = hudB + (H - hudB) * .44; rot = -7;
    bk = { dx: .36, dy: .1, rx: -1.25, ry: .12, spin: -24 };
  } else if (side) {
    const left = 4 + pw + 12, room = W - left - 12, bottom = H - (S.tray.offsetHeight + 24);
    h = Math.min(room * .7, 230); x = left + room / 2; y = hudB + Math.max(h * .2, (bottom - hudB) * .26); rot = -83;
    bk = { dx: -.22, dy: .3, rx: .45, ry: -1.35, spin: 16 };
  } else {
    h = Math.min(190, W * .44); x = h * .36; y = H - trayH - h * .22 - 26; rot = -78;
    bk = { dx: .42, dy: -.1, rx: -1.55, ry: .12, spin: -22 };
  }
  const w = h * .5;
  const sw = Math.abs(Math.cos(rot * Math.PI / 180)) * w + Math.abs(Math.sin(rot * Math.PI / 180)) * h;   // bredd på skärmen
  const shh = Math.abs(Math.sin(rot * Math.PI / 180)) * w + Math.abs(Math.cos(rot * Math.PI / 180)) * h;  // höjd på skärmen
  const gb = S.df.querySelector(".tch-gbook");
  if (gb) {
    const bw = w * 1.36, bh = h * .9;
    Object.assign(gb.style, { width: bw + "px", height: bh + "px", left: (x + bk.dx * sw - bw / 2) + "px", top: (y + bk.dy * shh - bh / 2) + "px" });
    gb.style.setProperty("--rot", (rot + 5) + "deg");
    S.bookRot = rot + 5;
    k.style.setProperty("--rx", Math.round(bk.rx * sw) + "px");
    k.style.setProperty("--ry", Math.round(bk.ry * shh) + "px");
    k.style.setProperty("--spin", bk.spin + "deg");
    tchBookBadge(S);
  }
  Object.assign(k.style, { width: w + "px", height: h + "px", left: (x - w / 2) + "px", top: (y - h / 2) + "px" });
  k.style.setProperty("--rot", rot + "deg");
  S.caseRot = rot;
}
// Öppna fodralet
function tchCaseOpen(S) {
  if (S.caseV || !S.down) return;
  const kase = S.df.querySelector(".tch-case"), cur = tchPenCur();
  const W = S.df.clientWidth, H = S.df.clientHeight;
  const bh = Math.round(Math.min(H * .7, 440, (W - 24) / 1.5)), bw = Math.round(bh * .5);
  const v = el("div", "tch-casev");
  const c = el("div", "cv-case");
  c.style.setProperty("--bw", bw + "px"); c.style.setProperty("--bh", bh + "px");
  const panel = (cls, ids) => {
    const p = el("div", "cv-panel " + cls);
    ids.forEach((id, i) => {
      const pen = TCH_PENS.find(x => x.id === id);
      const slot = el("i", "cv-slot"); slot.style.setProperty("--i", i); slot.style.setProperty("--n", ids.length);
      const b = el("button", "cv-pen" + (id === cur.id ? " out" : ""));
      b.type = "button"; b.dataset.id = id; b.title = pen.name; b.setAttribute("aria-label", "Välj " + pen.name.toLowerCase());
      b.style.setProperty("--i", i); b.style.setProperty("--n", ids.length);
      b.innerHTML = tchPencilSvg(pen);
      b.onclick = ev => { ev.stopPropagation(); tchCasePick(S, id); };
      p.append(slot, b);
    });
    p.append(el("i", "cv-strap"));
    return p;
  };
  const base = panel("cv-base", ["yellow", "orange", "red", "pink", "purple"]);
  const mk = (side, inner) => {
    const f = el("div", "cv-flap " + side), out = el("div", "cv-out");
    out.innerHTML = `<i class="cv-zipline"></i>${side === "r" ? '<i class="cv-pull"></i>' : ""}`;
    f.append(inner, out);
    return f;
  };
  const rIn = panel("cv-in", ["brown", "blue", "navy", "green", "black"]);
  // Vänster flik: blyertspennans plats och pynt som man inte kan ta (vässare, suddgummi, linjal, kulspetspenna, nätficka)
  const lIn = panel("cv-in cv-deco", ["hb"]);
  lIn.querySelectorAll(".cv-pen, .cv-slot").forEach(x => { x.style.setProperty("--i", "2.15"); x.style.setProperty("--n", "3"); });
  lIn.insertAdjacentHTML("afterbegin", `<i class="cv-sharp"><b></b></i><i class="cv-eraser"></i><i class="cv-ruler"></i><i class="cv-ball"></i><i class="cv-pocket"></i>`);
  c.append(base, mk("l", lIn), mk("r", rIn));
  v.append(c);
  v.onclick = ev => { if (!ev.target.closest(".cv-pen")) tchCaseClose(S); };
  S.df.append(v);
  S.caseV = v; S.caseC = c;
  // Startläge: där fodralet ligger på bänken (samma storlek och vinkel)
  const kr = kase.getBoundingClientRect(), dr = S.df.getBoundingClientRect();
  const kw = kase.offsetWidth, kh = kase.offsetHeight;
  const from = `translate(${(kr.left + kr.width / 2) - (dr.left + W / 2)}px, ${(kr.top + kr.height / 2) - (dr.top + H / 2)}px) rotate(${S.caseRot || 0}deg) scale(${kw / bw}, ${kh / bh})`;
  S.caseFrom = from;
  c.style.transform = from;
  kase.classList.add("away");
  S.df.style.setProperty("--fx", (kr.left - dr.left + kr.width / 2) + "px");
  S.df.style.setProperty("--fy", (kr.top - dr.top + kr.height / 2) + "px");
  S.df.classList.add("casefocus");
  sfx("tap");
  const anim = animOn();
  requestAnimationFrame(() => requestAnimationFrame(() => {
    v.classList.add("show");
    c.style.transform = "none";
    setTimeout(() => { c.classList.add("unzip"); }, anim ? 520 : 0);
    setTimeout(() => { c.classList.add("open-r"); sfx("paper"); }, anim ? 820 : 0);
    setTimeout(() => { c.classList.add("open-l"); }, anim ? 1050 : 0);
  }));
  S.caseKey = ev => { if (ev.key === "Escape") { ev.preventDefault(); ev.stopPropagation(); tchCaseClose(S); } };
  document.addEventListener("keydown", S.caseKey, true);
}
// Välj en penna: den tas ur fodralet, den gamla läggs tillbaka, sedan stängs allt baklänges
function tchCasePick(S, id) {
  const c = S.caseC;
  if (!c || S.caseBusy) return;
  const old = tchPenCur();
  if (id === old.id) return tchCaseClose(S);
  const b = c.querySelector(`.cv-pen[data-id="${id}"]`), back = c.querySelector(`.cv-pen[data-id="${old.id}"]`);
  b?.classList.add("taken");
  back?.classList.remove("out");
  back?.classList.add("back");
  save("app.tchPen", id);
  sfx("select");
  setTimeout(() => tchCaseClose(S, true), animOn() ? 380 : 0);
}
function tchCaseClose(S, picked = false) {
  const c = S.caseC, v = S.caseV;
  if (!c || S.caseBusy) return;
  S.caseBusy = true;
  document.removeEventListener("keydown", S.caseKey, true);
  const anim = animOn();
  c.classList.remove("open-l");
  setTimeout(() => c.classList.remove("open-r"), anim ? 230 : 0);
  setTimeout(() => c.classList.remove("unzip"), anim ? 620 : 0);
  setTimeout(() => {
    c.style.transform = S.caseFrom;
    v.classList.remove("show");
    S.df.classList.remove("casefocus");
  }, anim ? 820 : 0);
  setTimeout(() => {
    v.remove();
    S.df.querySelector(".tch-case")?.classList.remove("away");
    S.caseV = S.caseC = null; S.caseBusy = false;
    if (picked) {
      // Den nya pennan ligger på bänken och skriver i sin färg
      S.df.style.setProperty("--ink", tchPenCur().ink);
      const inn = S.pen?.querySelector(".tch-pen-in");
      if (inn) { inn.innerHTML = tchPencilSvg(tchPenCur()); playClass(S.pen, "tch-pen-new"); }
    }
    const e = tchL?.q?.e;
    if (e && !e.done) tchPaperFocus(e);
  }, anim ? 1400 : 0);
}

// =====================================================================
//  Menyn längst ner till vänster: en rund knapp som "morphar" upp till en meny i samma hörn
//  med Fortsätt, Tillbaka och Räck upp handen.
// =====================================================================
const TCH_NAV_ICONS = {
  next: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h13 M13 6l6 6-6 6"/></svg>`,
  back: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H6 M11 6l-6 6 6 6"/></svg>`,
  hand: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V11 M11 11V4a1.5 1.5 0 0 1 3 0v7 M14 11V5.5a1.5 1.5 0 0 1 3 0V13 M17 13v-2a1.5 1.5 0 0 1 3 0v4.5c0 4-2.7 6.5-6.5 6.5h-1c-2.3 0-3.6-.8-5-2.4L4.3 15.2a1.6 1.6 0 0 1 2.4-2.1L8 14.5"/></svg>`
};
function tchNavBuild(S) {
  if (S.nav?.isConnected) return tchNavSync(S);
  const nav = el("div", "tch-nav");
  S.sc.classList.add("has-nav");
  const box = el("div", "tch-nav-box");
  const list = el("div", "tch-nav-list");
  const mk = (key, cls) => {
    const b = el("button", "tch-nav-it " + cls);
    b.type = "button"; b.dataset.k = key;
    b.innerHTML = `<span class="ic">${TCH_NAV_ICONS[key]}</span><span class="lb"></span>`;
    b.onclick = ev => { ev.stopPropagation(); tchNavGo(S, key); };
    return b;
  };
  list.append(mk("hand", "hand"), mk("back", "back"), mk("next", "next"));
  const tog = el("button", "tch-nav-tog");
  tog.type = "button"; tog.setAttribute("aria-label", "Meny: fortsätt, tillbaka, räck upp handen"); tog.setAttribute("aria-expanded", "false");
  tog.innerHTML = `<span class="bars"><i></i><i></i><i></i></span><span class="nx">${TCH_NAV_ICONS.next}</span>`;
  tog.onclick = ev => { ev.stopPropagation(); tchNavToggle(S); };
  box.append(list, tog);
  nav.append(box);
  nav.addEventListener("click", ev => ev.stopPropagation());
  S.sc.append(nav);
  S.nav = nav;
  // Tryck någon annanstans → menyn stängs
  S.navOut = ev => { if (S.nav?.classList.contains("open") && !S.nav.contains(ev.target)) tchNavToggle(S, false); };
  document.addEventListener("pointerdown", S.navOut, true);
  tchNavSync(S);
}
// Vad "Fortsätt" gör just nu (null = inget att fortsätta till, t.ex. när en fråga väntar på svar)
function tchNav(S, fn, label = "Fortsätt", hint = false) {
  if (!S) return;
  S.navNext = fn || null; S.navLabel = label; S.navHint = !!(fn && hint);
  tchNavSync(S);
}
function tchNavSync(S) {
  const nav = S?.nav, L = tchL;
  if (!nav) return;
  const busy = !L || L.busy || L.finished;
  const set = (k, ok, label) => {
    const b = nav.querySelector(`.tch-nav-it[data-k="${k}"]`);
    b.disabled = !ok; b.querySelector(".lb").textContent = label;
  };
  set("next", !busy && !!S.navNext, S.navNext ? S.navLabel : "Fortsätt");
  set("back", !busy && tchBackTarget() >= 0, "Tillbaka");
  set("hand", !busy && !!L?.cur, "Räck upp handen");
  nav.classList.toggle("can-next", !busy && !!S.navNext);
  nav.classList.toggle("hint", !busy && !!S.navHint);
}
function tchNavToggle(S, open) {
  const nav = S?.nav;
  if (!nav) return;
  open = open ?? !nav.classList.contains("open");
  if (open) tchNavSync(S);
  nav.classList.toggle("open", open);
  nav.querySelector(".tch-nav-tog")?.setAttribute("aria-expanded", String(open));
  sfx("tap");
}
function tchNavGo(S, key) {
  const L = tchL;
  if (!L || L.busy || L.finished) return;
  tchNavToggle(S, false);
  if (key === "next") { const f = S.navNext; if (f) { S.navNext = null; tchNavSync(S); f(); } }
  else if (key === "back") tchBack();
  else if (key === "hand") tchHand();
}

// =====================================================================
//  📒 Glosboken: ligger under pennfodralet på bänken. ☆ vid en klar fråga → boken öppnas, pennan skriver in
//  begreppet och boken stängs igen. Allt i glosboken läggs också i Mina kort; stryker man något i boken
//  (öppna den själv) tas det bort ur Mina kort igen. Sparas per konfig i lsKey("tchBook").
// =====================================================================
function tchBookLoad() { const b = load(lsKey("tchBook"), []); return Array.isArray(b) ? b.filter(x => x && x.sv && x.es) : []; }
function tchBookSave(b) { save(lsKey("tchBook"), b.slice(-500)); }
// Kortet en fråga blir: kortet i materialet, AI:ns förslag eller frågan och svaret
function tchNoteFor(s) {
  if (s.note?.sv && s.note?.es) return { sv: s.note.sv, es: s.note.es };
  if (s.key) { const it = tchItem(s.key); if (it?.sv && it?.es) return { sv: tchCut(String(it.sv), 150), es: tchCut(String(it.es), 230) }; }
  const ans = s.type === "mc" ? s.options[s.answer] : s.answer;
  const q = String(s.q || "").replace(/\s*[=:]\s*\?\s*$/, "").replace(/\s*\(\s*\?\s*\)\s*$/, "").trim();
  return { sv: tchCut(q, 150), es: tchCut(ans, 230) };
}
function tchBookHas(note) { return tchBookLoad().some(x => sameText(x.sv, note.sv) && sameText(x.es, note.es)); }
function tchBookAdd(note) {
  const b = tchBookLoad();
  if (b.some(x => sameText(x.sv, note.sv) && sameText(x.es, note.es))) return null;
  const en = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), sv: note.sv, es: note.es, at: Date.now(), cardId: null };
  if (typeof addToMyCards === "function" && addToMyCards(note.sv, note.es)) en.cardId = cards[0]?.id || null;
  b.push(en); tchBookSave(b);
  return en;
}
function tchBookRemove(id) {
  const b = tchBookLoad(), en = b.find(x => x.id === id);
  if (!en) return;
  tchBookSave(b.filter(x => x.id !== id));
  // Det som glosboken lade i Mina kort tas bort igen (hamnar i papperskorgen)
  const c = en.cardId && typeof cardById === "function" ? cardById(en.cardId) : null;
  if (c && typeof trashCards === "function") trashCards([c]);
}
function tchBookBadge(S) {
  const n = tchBookLoad().length, b = S?.df?.querySelector(".tch-gbook .gb-n");
  if (b) { b.textContent = n ? String(n) : ""; b.hidden = !n; }
}
// Stjärnan i marginalen vid en klar fråga
function tchStar(e) {
  if (!e?.pq || e.pq.querySelector(".tch-star")) return;
  const note = tchNoteFor(e.s);
  const b = el("button", "tch-star");
  b.type = "button";
  const draw = () => {
    const has = tchBookHas(note);
    b.classList.toggle("on", has);
    b.innerHTML = `<svg viewBox="0 0 24 24"><path d="M12 2.8l2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.2l-5.6 3 1.1-6.3L2.9 9.5l6.3-.9z"/></svg>`;
    b.title = has ? "Finns i glosboken" : "Skriv in i glosboken";
    b.setAttribute("aria-label", b.title);
  };
  draw();
  b.addEventListener("tchsync", draw);
  b.onclick = ev => {
    ev.stopPropagation();
    const S = tchL?.S;
    if (!S) return;
    if (tchBookHas(note)) { tchBookOpen(S); return; }
    playClass(b, "pop");
    b.classList.add("on");
    tchBookOpen(S, note).then(draw);
  };
  e.pq.append(b);
}
// Öppna glosboken (med note: skriv in den och stäng sedan av sig själv)
function tchBookOpen(S, note = null) {
  if (S.bookV || S.caseV || !S.df || !S.down) return Promise.resolve();
  const gb = S.df.querySelector(".tch-gbook");
  if (!gb) return Promise.resolve();
  const W = S.df.clientWidth, H = S.df.clientHeight;
  const ph = Math.round(Math.min(H * .74, 520, (W - 24) / 2 / .74)), pw = Math.round(ph * .74);
  const v = el("div", "tch-bookv" + (note ? " writing" : ""));
  const bk = el("div", "bv-book");
  bk.style.setProperty("--pw", pw + "px"); bk.style.setProperty("--ph", ph + "px");
  const page = el("div", "bv-page bv-right"), list = el("div", "bv-list");
  page.append(list);
  const cover = el("div", "bv-cover"), front = el("div", "bv-front"), back = el("div", "bv-back bv-page");
  front.innerHTML = `<i class="gb-spine"></i><span class="gb-label">Glosbok</span><i class="gb-band"></i>`;
  const n = el("p", "bv-n");
  back.append(el("h3", "", "📒 Glosbok"), n, el("p", "bv-tip", "☆ vid en fråga skriver in den här. Allt i glosboken finns också i Mina kort."), el("p", "bv-tip", "✕ suddar bort ett begrepp – då tas det bort ur Mina kort igen."));
  cover.append(front, back);
  bk.append(page, cover);
  v.append(bk);
  const drawN = () => { const c = tchBookLoad().length; n.textContent = c ? `${c} ${c === 1 ? "begrepp" : "begrepp"}` : "Tom än så länge"; };
  const row = en => {
    const r = el("div", "bv-row"), t = el("span", "bv-t");
    tchWords(t, `${en.sv} = ${en.es}`);
    t.querySelectorAll(".pw").forEach(w => w.classList.add("on", "now"));
    const x = el("button", "bv-x");
    x.type = "button"; x.title = "Sudda bort"; x.setAttribute("aria-label", `Sudda bort ${en.sv}`);
    x.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M6 6l12 12 M18 6L6 18"/></svg>`;
    x.onclick = ev => {
      ev.stopPropagation();
      if (r.classList.contains("struck")) return;
      r.classList.add("struck");
      tchBookRemove(en.id);
      tchBookBadge(S); drawN();
      document.querySelectorAll(".tch-star").forEach(st => st.dispatchEvent(new Event("tchsync")));
      // Ett suddgummi gnuggar bort raden från vänster till höger
      const dur = animOn() ? Math.max(700, Math.min(1600, t.offsetWidth * 4)) : 0;
      if (dur) {
        const er = el("i", "bv-eraser");
        er.style.setProperty("--w", t.offsetWidth + "px");
        er.style.setProperty("--d", dur + "ms");
        r.style.setProperty("--d", dur + "ms");
        r.append(er);
        sfx("pencil", Math.min(.9, dur / 1000));
        // smulor efter suddgummit
        for (let i = 0; i < 7; i++) setTimeout(() => {
          if (!r.isConnected) return;
          const c = el("i", "bv-crumb");
          c.style.left = (t.offsetLeft + t.offsetWidth * (i + .5) / 7) + "px";
          c.style.setProperty("--dx", (Math.random() * 16 - 8).toFixed(1) + "px");
          r.append(c);
          setTimeout(() => c.remove(), 700);
        }, dur * (i + .5) / 7);
      }
      setTimeout(() => { r.classList.add("gone"); setTimeout(() => { r.remove(); if (!list.querySelector(".bv-row")) list.append(el("p", "bv-empty", "Tomt än så länge.")); }, 260); }, dur + 250);
    };
    r.append(t, x);
    return r;
  };
  const all = tchBookLoad();
  if (all.length || note) all.forEach(en => list.append(row(en)));
  else list.append(el("p", "bv-empty", "Tomt än så länge. Tryck på ☆ vid en fråga på pappret så skriver du in den här."));
  drawN();
  v.onclick = ev => { if (!S.bookBusy && !v.classList.contains("writing") && !ev.target.closest(".bv-x")) tchBookClose(S); };
  S.df.append(v);
  S.bookV = v; S.bookB = bk;
  // Från bänken till mitten (samma storlek och vinkel som boken på bänken)
  const r0 = gb.getBoundingClientRect(), dr = S.df.getBoundingClientRect();
  S.bookFrom = `translate(${(r0.left + r0.width / 2) - (dr.left + W / 2)}px, ${(r0.top + r0.height / 2) - (dr.top + H / 2)}px) rotate(${S.bookRot || 0}deg) scale(${gb.offsetWidth / pw}, ${gb.offsetHeight / ph})`;
  bk.style.transform = S.bookFrom;
  S.df.classList.add("bookhov");
  gb.classList.add("away");
  S.df.classList.add("bookfocus");
  sfx("tap");
  const anim = animOn(), d = ms => anim ? ms : 0;
  return new Promise(res => {
    S.bookDone = res;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      v.classList.add("show");
      bk.style.transform = "";
      setTimeout(() => { bk.classList.add("open"); sfx("paper"); }, d(520));
      if (note) setTimeout(() => {
        if (!S.bookV) return;
        const en = tchBookAdd(note);
        list.querySelector(".bv-empty")?.remove();
        tchBookBadge(S); drawN();
        if (!en) return setTimeout(() => tchBookClose(S), d(700));
        const r = row(en);
        r.querySelectorAll(".pw").forEach(w => w.classList.remove("on", "now"));
        r.classList.add("new");
        list.append(r);
        list.scrollTop = list.scrollHeight;
        const t = tchPencil(r);
        toast(`📒 "${tchCut(en.es, 40)}" skrevs in i glosboken`);
        setTimeout(() => { v.classList.remove("writing"); tchBookClose(S); }, d(Math.round(t * 1000) + 1100));
      }, d(1250));
    }));
  }).finally(() => {});
}
function tchBookClose(S) {
  const v = S.bookV, bk = S.bookB;
  if (!v || S.bookBusy) return;
  S.bookBusy = true;
  const anim = animOn(), d = ms => anim ? ms : 0;
  bk.classList.remove("open");
  setTimeout(() => { bk.style.transform = S.bookFrom; v.classList.remove("show"); S.df.classList.remove("bookfocus"); }, d(560));
  setTimeout(() => {
    v.remove();
    S.df.querySelector(".tch-gbook")?.classList.remove("away");
    S.df.classList.remove("bookhov");
    S.bookV = S.bookB = null; S.bookBusy = false;
    const done = S.bookDone; S.bookDone = null; done?.();
    const e = tchL?.q?.e;
    if (e && !e.done) tchPaperFocus(e);
  }, d(1150));
}

// =====================================================================
//  🆘 Mer hjälp: efter ett fel kan man be om mer hjälp. Läraren går till tavlan och visar ett mönster,
//  en minnesregel eller första steget (AI:ns "help", annars något appen kan räkna fram själv).
//  På flerval stryker läraren också ett av de felaktiga alternativen.
// =====================================================================
function tchLocalHelp(s) {
  if (s.type === "mc") {
    const lines = [];
    if (s.hint) lines.push("Ledtråd: " + s.hint);
    lines.push({ text: "Ett av alternativen har jag strukit åt dig.", cls: "yel" });
    return lines;
  }
  const ans = String(s.answer || "").trim(), words = ans.split(/\s+/).filter(Boolean);
  if (s.long || words.length > 5) return [`Börja så här: "${words.slice(0, Math.min(4, Math.ceil(words.length / 3))).join(" ")} …"`, s.hint ? "Ledtråd: " + s.hint : "Skriv med egna ord – det viktiga är innehållet."];
  const pat = words.map(w => [...w].map((ch, i) => i === 0 || /[^\p{L}\p{N}]/u.test(ch) ? ch : "_").join(" ")).join("   ");
  return [`Svaret har ${words.length} ${words.length === 1 ? "ord" : "ord"} och börjar med "${ans[0]}":`, { text: pat, cls: "yel" }, ...(s.hint ? ["Ledtråd: " + s.hint] : [])];
}
async function tchMoreHelp(e) {
  const L = tchL, S = L?.S, s = e.s;
  if (!L || L.busy || e.done || e.helped) return;
  e.helped = true;
  tchTray(S, []);
  sfx("tap");
  if (S.down) await tchLook(S, false);
  if (tchL !== L || e.done) return;
  const lines = [{ text: "Mer hjälp", cls: "tag" }, { text: s.q, cls: "q" }, ...(s.help?.board?.length ? s.help.board : tchLocalHelp(s))];
  tchSay(S, s.help?.say || "Okej, vi tar det steg för steg – titta här.", "think");
  const p = tchBoard(S, lines);
  // Flerval: läraren stryker ett av de felaktiga alternativen (med rödpenna)
  if (s.type === "mc" && e.pq) {
    const left = [...e.pq.querySelectorAll(".tch-po:not(.crossed)")].filter(b => Number(b.dataset.i) !== s.answer);
    const b = left[Math.floor(Math.random() * left.length)];
    if (b && left.length > 1) { b.classList.add("crossed", "tstruck"); b.disabled = true; }
  }
  tchQCtl(e);
  // Tillbaka ner till pappret när läraren har skrivit klart (och man hunnit läsa)
  Promise.race([p, new Promise(r => setTimeout(r, 2600))]).then(() => setTimeout(() => {
    if (tchL === L && L.q?.e === e && !e.done && !S.down) tchToPaper(e);
  }, 2600));
}
// Skrivfråga nästan rätt: det som stämmer stryks under med grönt, det som är fel med rött
function tchDiff(given, ans) {
  const a = String(given || "").trim(), b = String(ans || "").trim();
  if (!a || !b || a.length > 80 || b.length > 80) return null;
  const na = stripAccents(a.toLowerCase()), nb = stripAccents(b.toLowerCase());
  let p = 0; while (p < na.length && p < nb.length && na[p] === nb[p]) p++;
  let q = 0; while (q < na.length - p && q < nb.length - p && na[na.length - 1 - q] === nb[nb.length - 1 - q]) q++;
  if ((p + q) / Math.max(nb.length, 1) < .5) return null;
  return { pre: a.slice(0, p), mid: a.slice(p, a.length - q), post: a.slice(a.length - q) };
}
function tchDiffShow(t, d) {
  if (!t || !d) return;
  t.replaceChildren();
  const seg = (txt, cls) => { if (!txt) return; const sp = el("span", "tch-dseg " + cls); tchWords(sp, txt); sp.querySelectorAll(".pw").forEach(w => w.classList.add("on", "now")); t.append(sp); };
  seg(d.pre, "ok"); seg(d.mid || "‸", "bad"); seg(d.post, "ok");
}

// =====================================================================
//  📌 Läxan: det man svarade fel på i en lektion. Läraren ger en läxlapp i slutet – tar man läxan hamnar
//  begreppen i glosboken (och Mina kort) och läraren påminner om ett läxförhör, i klassrummet och på startsidan.
//  Sparas i "app.tchHw": [{ id, cfg, title, items: [{sv, es}], at, due, done }]
// =====================================================================
function tchHwAll() { const h = load("app.tchHw", []); return Array.isArray(h) ? h.filter(x => x && Array.isArray(x.items)) : []; }
function tchHwSave(list) { save("app.tchHw", list.slice(-20)); }
function tchHwPending(cfgId = activeId) { return tchHwAll().filter(h => !h.done && h.cfg === cfgId && h.items.length); }
function tchHwDue(h) { return Date.now() >= (h.due || 0); }
function tchHwSlip(S, cur) {
  // Det man svarade fel på första gången (en gång per begrepp)
  const seen = new Set(), items = [];
  for (const q of cur.queue) {
    if (q.k !== "step" || !q.missed || !q.s || q.s.type === "teach") continue;
    const n = tchNoteFor(q.s), k = (n.sv + "|" + n.es).toLowerCase();
    if (seen.has(k)) continue;
    seen.add(k); items.push(n);
  }
  if (!items.length) return;
  const slip = el("div", "tch-hwslip");
  slip.setAttribute("role", "dialog"); slip.setAttribute("aria-label", "Läxlapp");
  slip.append(el("i", "hw-pin"), el("h3", "", "📌 Läxa till nästa gång"), el("p", "hw-sub", "Det här var knepigt idag. Ta läxan så skriver jag in det i din glosbok och förhör dig sen."));
  const ul = el("div", "hw-list");
  const checks = items.slice(0, 8).map(n => {
    const lab = el("label", "hw-it"), cb = el("input"); cb.type = "checkbox"; cb.checked = true;
    lab.append(cb, el("i", "hw-box"), el("span", "", `${tchCut(n.sv, 60)} = ${tchCut(n.es, 70)}`));
    ul.append(lab);
    return [cb, n];
  });
  const take = tchBtn("📌 Ta läxan", () => {
    const pick = checks.filter(([cb]) => cb.checked).map(([, n]) => n);
    if (!pick.length) { close(); return; }
    pick.forEach(n => tchBookAdd(n));
    tchBookBadge(S);
    const now = Date.now(), t = new Date(); t.setHours(t.getHours() + 3);
    tchHwSave([...tchHwAll().filter(h => !(h.cfg === activeId && !h.done && h.title === cur.title)),
      { id: now.toString(36), cfg: activeId, title: cur.title, items: pick, at: now, due: t.getTime(), done: false }]);
    sfx("select");
    toast(`📌 Läxan är sparad – ${pick.length} begrepp i glosboken. Jag påminner dig!`);
    slip.classList.add("taken");
    setTimeout(() => slip.remove(), 900);
  }, "go");
  const no = tchBtn("Inte nu", () => close(), "small");
  const close = () => { slip.classList.add("out"); setTimeout(() => slip.remove(), 400); };
  slip.append(ul, tchRow(no, take));
  slip.addEventListener("click", ev => ev.stopPropagation());
  S.sc.append(slip);
  requestAnimationFrame(() => slip.classList.add("show"));
  sfx("paper");
}
// Läxförhöret: en kort lektion som appen gör själv av läxans begrepp
function tchHwSteps(h) {
  const pool = [...h.items, ...cards.filter(c => c.sv && c.es).slice(0, 60)];
  return shuffle(h.items.slice()).map(n => {
    const long = wordCount(n.es) > 4;
    if (long) {
      const others = shuffle(pool.filter(x => !sameText(x.es, n.es)).map(x => x.es)).slice(0, 3);
      if (others.length >= 2) {
        const opts = shuffle([n.es, ...others]);
        return { type: "mc", say: "Vilket stämmer?", q: tchCut(n.sv, 200), options: opts.map(o => tchCut(o, 110)), answer: opts.indexOf(n.es), why: opts.map(() => ""), hint: "", explain: `${n.sv} = ${n.es}`, topic: "Läxa", note: n };
      }
    }
    const lang = isLanguage();
    return { type: "write", say: "Skriv svaret på pappret.", q: lang ? `${n.sv} = ?` : tchCut(n.sv, 200), answer: n.es, accept: [], long, hint: `Börjar med "${String(n.es).trim().slice(0, 2)}…"`, explain: `${n.sv} = ${n.es}`, topic: "Läxa", note: n };
  });
}
function tchStartHw(hwId) {
  const h = tchHwAll().find(x => x.id === hwId);
  if (!h) return;
  tchStartLesson(tchSelExam(), null, { hw: h });
}
function tchHwFinish(L, cur, S) {
  const n = cur.asked, score = n ? Math.round(100 * cur.right / n) : 100, pass = score >= 80;
  if (pass) tchHwSave(tchHwAll().map(h => h.id === cur.homework ? { ...h, done: Date.now() } : h));
  else tchHwSave(tchHwAll().map(h => h.id === cur.homework ? { ...h, due: Date.now() + 3 * 3600000 } : h));
  const bonus = pass ? 15 : 5, lvl = addXP(bonus);
  showXP({ gained: bonus, levelUp: lvl }, S.board);
  tchBoard(S, ["# Läxförhöret", { text: `${cur.right} av ${n} rätt direkt (${score} %)`, cls: pass ? "ok" : "yel" }, pass ? "Läxan är klar – snyggt jobbat!" : "Nästan! Läxan ligger kvar – vi tar den igen lite senare."]);
  tchSay(S, pass ? "Läxan är avklarad! Du har verkligen övat – det märks." : "Bra kämpat! Öva lite till i glosboken så tar vi förhöret igen.", pass ? "celebrate" : "happy");
  sfx(pass ? "complete" : "goal");
  if (pass && animOn() && typeof chParticles === "function") setTimeout(() => { if (S.sc.isConnected) chParticles(S.sc, S.board, { n: 30, colors: ["#ffe066", "#8ce99a", "#a5d8ff", "#ffa8c5", "#fff"], speed: 1, confetti: true }); }, 400);
  tchHudUpdate();
  tchDesk(S, [tchRow(tchBtn("Till klassrummet", tchLeave, "go"))]);
}

// Knapparna medan en fråga är öppen (på tavlan och nere på bänken)
function tchQCtl(e) {
  const L = tchL, S = L.S, s = e.s;
  tchNav(S, null);
  tchDesk(S, [tchRow(el("span", "tch-note tch-downhint", "▼ Tryck här nere för att titta på pappret"), tchHintBtn(e))]);
  const parts = [];
  if (s.type === "write") {
    const chars = isLanguage() ? (langInfo().accents || "").split(" ").filter(Boolean) : [];
    if (chars.length) {
      const acc = el("div", "tch-acc");
      for (const ch of chars) {
        const b = el("button", "", ch); b.type = "button";
        b.onmousedown = ev => ev.preventDefault();
        b.onclick = () => {
          const inp = e.ta; if (!inp) return;
          const a = inp.selectionStart ?? inp.value.length, z = inp.selectionEnd ?? a;
          inp.value = inp.value.slice(0, a) + ch + inp.value.slice(z);
          inp.focus(); inp.setSelectionRange(a + 1, a + 1); tchGrow(inp);
        };
        acc.append(b);
      }
      parts.push(acc);
    }
    parts.push(tchRow(tchHintBtn(e), tchHelpBtn(e), tchBtn("Lämna in ✓", () => tchSubmitWrite(e), "go")));
  } else parts.push(tchRow(el("span", "tch-note", "Kryssa i rätt svar på pappret"), tchHintBtn(e), tchHelpBtn(e)));
  tchTray(S, parts);
}
function tchDoneCtl() {
  const S = tchL.S, e = tchL.cur?.queue[tchL.cur.pos];
  if (e?.pq) { e.pq.classList.add("tch-qdone"); if (e.s && e.s.type !== "teach") tchStar(e); }
  if (e) e.penLive = false;
  S.contFor = e;   // frågan är klar: tittar man upp på tavlan går lektionen vidare av sig själv
  if (S.stack) { S.stack.classList.remove("penmode"); setTimeout(() => { if (!tchPenQ(S)) tchPenRest(S); }, 650); }
  tchDesk(S, []);
  tchTray(S, []);
  tchNav(S, tchNext);
}

// =====================================================================
//  Sidan bredvid startsidan: klassrummet med planen
// =====================================================================
let tchLob = null;   // { S, slide, busy, sig }
function tchPageActive() { return currentView === "klassrum" || (currentView === "home" && document.body.dataset.pgPage === "teach"); }
// Klassrummet som en egen sida (från ⚙ → Beta)
function showClassroom() {
  if (!TCH_BETA) { pgStart = "teach"; showHome(); return; }
  if (!ktAdmin()) { showHome(); return; }
  if (!tchOn()) { toast("Klassrummet finns för språk och skolämnen, inte för matte"); showBeta(); return; }
  titleEl.textContent = "Klassrummet";
  goBack = showBeta; reopen = showClassroom;
  render("tpl-teach", "klassrum");
  tchLobbyBuild(view.querySelector(".tch-view"));
}
function tchLobbyBuild(slide) {
  slide.dataset.filled = "1";
  slide.replaceChildren();
  const S = tchScene({ lobby: true, owlLeft: true });
  slide.append(S.sc);
  tchLob = { S, slide, busy: false, sig: "" };
  tchLobbyDraw();
}
function tchOnShow() {
  if (!tchLob || !tchLob.S.sc.isConnected) return;
  tchLobbyDraw(true);
}
// Vad läraren säger när du kommer in (tar initiativ utifrån hur det går)
function tchInitiative(ex, ctx, next, resumable) {
  if (resumable) return { text: `Vi var mitt i "${resumable.title}". Ska vi fortsätta där vi slutade?`, mood: "wave" };
  const n = ex ? daysUntil(ex.date) : null, last = tchLastScore(ctx), hard = tchHardAreas(ctx, 2);
  if (!next) return { text: ex ? "Alla lektioner är klara – snyggt! Vill du köra en slutrepetition eller en utmaning över ditt mål?" : "Alla lektioner är klara! Vill du ha en utmaning, eller ska jag göra en ny plan?", mood: "celebrate" };
  if (n === 0) return { text: `Provet är idag! Vi kör "${next.title}" – snabbt och fokuserat. Du fixar det!`, mood: "proud" };
  if (last !== null && last < 60) return { text: `Förra lektionen var tuff (${last} %). Nu tar vi "${next.title}" i lugn takt – det kommer att sitta.`, mood: "idle" };
  const per = tchPerDay(ctx, ex), today = tchDoneToday(ctx);
  if (ex && today >= per) return { text: `Bra jobbat idag – du ligger i fas! Vill du köra en lektion till? Nästa: "${next.title}".`, mood: "happy" };
  if (ex && per > 1) return { text: `${tchCap(untilText(n))} är provet och vi har ${tchLessonsLeft(ctx)} lektioner kvar – ${per} om dagen behövs. Nästa: "${next.title}".`, mood: "proud" };
  if (hard.length) return { text: `Idag tar vi "${next.title}". Jag blandar in ${hard.join(" och ")} också – det har varit svårt.`, mood: "idle" };
  return { text: ctx.hist.length ? `Välkommen tillbaka! Idag tar vi "${next.title}". Redo?` : `Hej! Vi börjar från grunden: "${next.title}". Redo?`, mood: "wave" };
}
function tchLobbyDraw(active = tchPageActive(), force = false) {
  const L = tchLob;
  if (!L || !L.S.sc.isConnected || L.busy) return;
  const S = L.S, ai = aiEnabled();
  const exams = tchExamsHere(), ex = tchSelExam(), id = tchCtxId(ex), ctx = tchGet(id), grade = tchGrade(ex, ctx);
  const cur = tchCurLoad();
  const resumable = cur && cur.cfg === activeId && cur.ctx === id && cur.pos > 0 && Date.now() - cur.at < 5 * 86400000 ? cur : null;
  const next = tchNextLesson(ctx);
  const needPlan = !!(ex && grade && (!ctx.plan || (ctx.plan.grade && ctx.plan.grade !== grade)));
  const hwP = tchHwPending();
  const sig = JSON.stringify([ai, activeId, ex?.id, ex?.date, grade, ctx.plan?.at, ctx.plan?.lessons.map(l => l.id + (l.done ? 1 : 0)), ctx.hist.length, !!resumable, exams.length, todayKey(), hwP.map(h => h.id + ":" + (tchHwDue(h) ? 1 : 0)), typeof grCur === "function" ? !!grCur() : 0]);
  if (needPlan && active && ai) { L.sig = ""; tchLobbyPlan(ex, ctx.plan ? `Du siktar nu på ${grade} – jag gör om planen så att den passar.` : ""); return; }
  if (sig === L.sig && !force) return;
  L.sig = sig;
  const parts = [];
  // Flera prov: välj vilket
  if (exams.length > 1) {
    const chips = el("div", "tch-exams");
    for (const e of exams) {
      const b = el("button", "tch-exam" + (e.id === ex?.id ? " on" : ""), `${tchCut(e.title || "Prov", 22)} · ${daysUntil(e.date) === 0 ? "idag" : daysUntil(e.date) + " d"}`);
      b.type = "button";
      b.onclick = () => { save("app.tchSel", e.id); L.sig = ""; tchLobbyDraw(true); };
      chips.append(b);
    }
    parts.push(chips);
  }
  if (!ai) {
    tchBoard(S, ["# Klassrummet", "Läraren behöver AI:n för att undervisa.", "Koppla AI:n under ⚙ Inställningar."]);
    tchSay(S, "Hej! Koppla AI:n så kan jag börja undervisa dig.", "think");
    tchDesk(S, [tchRow(tchBtn("⚙ Inställningar", () => showSettings(), "go"))]);
    return;
  }
  // Inget prov och ingen plan
  if (!ex && !ctx.plan) {
    tchBoard(S, ["# Klassrummet", `Inga prov i ${cfg().name} i kalendern.`, "Lägg in ett prov – då gör jag en plan", "som ser till att du klarar det.", { text: "Eller så pluggar vi ändå!", cls: "yel" }]);
    tchSay(S, "Hej! Inget prov i sikte – men vi kan alltid lära oss något. Vill du att jag gör en plan för det du har i dina kortlekar?", "wave");
    parts.push(tchHwPin(), typeof grLobbyRow === "function" ? grLobbyRow() : null, typeof tkLobbyRow === "function" ? tkLobbyRow() : null, tchRow(tchBtn("▶ Gör en plan", () => tchLobbyPlan(null), "go"), tchBtn("📅 Lägg in ett prov", () => showCalendar())), tchWishForm(ex));
    tchDesk(S, parts);
    return;
  }
  // Vilket betyg siktar du på?
  if (ex && !grade) {
    tchBoard(S, [`# ${ex.title || "Prov"}`, `${tchCap(dayLabel(ex.date))} · ${untilText(daysUntil(ex.date))}`, { text: "Vilket betyg siktar du på?", cls: "q" },
      { row: TCH_GRADES.map(g => ({ label: g, cls: "grade", onclick: () => { tchSetGrade(ex, g); sfx("select"); L.sig = ""; tchLobbyPlan(ex, `${g} – bra mål! Ge mig en stund så gör jag en plan som tar dig dit.`); } })) }]);
    tchSay(S, `${ex.title || "Provet"} är ${untilText(daysUntil(ex.date))}. Vilket betyg siktar du på? Då vet jag hur djupt vi ska gå.`, "think");
    parts.push(el("span", "tch-note", "Tryck på ett betyg på tavlan"));
    tchDesk(S, parts);
    return;
  }
  // Planen behövs men sidan syns inte än: gör den när du sveper hit
  if (needPlan || !ctx.plan) {
    tchBoard(S, [`# ${ex ? ex.title || "Prov" : "Klassrummet"}`, "Jag gör en plan när du kommer in."]);
    tchSay(S, "Kom in så gör jag en plan åt dig!", "wave");
    parts.push(tchRow(tchBtn("▶ Gör en plan", () => tchLobbyPlan(ex), "go")));
    tchDesk(S, parts);
    return;
  }
  // Planen
  const ls = ctx.plan.lessons, ni = ls.findIndex(l => !l.done), doneN = ls.filter(l => l.done).length;
  const lines = [`# ${ex ? ex.title || "Prov" : "Din plan"}${grade ? " · mål " + grade : ""}`,
    { text: (ex ? `${tchCap(untilText(daysUntil(ex.date)))} · ` : "") + `${doneN} av ${ls.length} lektioner klara`, cls: "sub" }];
  const at = ni < 0 ? ls.length : ni;
  let from = Math.max(0, at - 1), to = Math.min(ls.length, from + 5);
  from = Math.max(0, to - 5);
  if (from > 0) lines.push({ text: `… ${from} ${from === 1 ? "lektion" : "lektioner"} till`, cls: "dim tsm" });
  for (let i = from; i < to; i++) {
    const l = ls[i];
    lines.push({ text: `${i + 1}. ${l.title}` + (l.done ? ` – ${l.score} %` : ""), prefix: l.done ? "✓" : i === ni ? "▶" : l.extra ? "★" : "○",
      cls: "lesson " + (l.done ? "done" : i === ni ? "next" : "todo"), button: () => tchStartLesson(ex, l.id), data: { id: l.id } });
  }
  if (to < ls.length) lines.push({ text: `… och ${ls.length - to} till`, cls: "dim tsm" });
  const hard = ctx.hist.length >= 2 ? tchHardAreas(ctx, 3) : [];
  if (hard.length) lines.push({ text: "Svårast: " + hard.join(", "), cls: "pink tsm" });
  else if (ctx.plan.focus?.length) lines.push({ text: "Fokus: " + ctx.plan.focus.slice(0, 3).join(", "), cls: "blue tsm" });
  tchBoard(S, lines);
  const say = tchInitiative(ex, ctx, next, resumable);
  const hw = hwP.find(tchHwDue);
  if (hw && !resumable) tchSay(S, `Innan vi kör vidare – har du övat på läxan? ${hw.items.length} begrepp från "${tchCut(hw.title, 30)}". Ett snabbt läxförhör tar bara ett par minuter!`, "wave");
  else tchSay(S, say.text, say.mood);
  parts.push(tchHwPin());
  const main = [];
  if (resumable) main.push(tchBtn("▶ Fortsätt lektionen", () => tchStartLesson(ex, resumable.lessonId, { resume: true }), "go"), tchBtn("Börja om", () => { save("app.tchCur", null); tchStartLesson(ex, resumable.lessonId); }));
  else if (next) main.push(tchBtn(`▶ ${tchCut(next.title, 34)}`, () => tchStartLesson(ex, next.id), "go"));
  else main.push(tchBtn("🔁 Slutrepetition", () => tchStartLesson(ex, tchAddLesson(ex, "review").id), "go"), tchBtn("🚀 Utmaning", () => tchStartLesson(ex, tchAddLesson(ex, "challenge").id)));
  parts.push(tchRow(...main));
  if (typeof grLobbyRow === "function") parts.push(grLobbyRow());
  if (typeof tkLobbyRow === "function") parts.push(tkLobbyRow());   // 🗣️ Prata med läraren (beta, talk.js)
  parts.push(tchWishForm(ex));
  const small = tchRow(tchBtn("↻ Gör om planen", () => tchLobbyPlan(ex, "Okej! Jag gör en ny plan utifrån hur det har gått hittills."), "small"),
    tchBtn("📅 Kalendern", () => showCalendar(ex?.date), "small"));
  small.classList.add("small");
  parts.push(small);
  tchDesk(S, parts);
}
// Läxlappen som sitter uppnålad i klassrummet (en knapp till läxförhöret)
function tchHwPin() {
  const h = tchHwPending()[0];
  if (!h) return null;
  const b = el("button", "tch-hwpin" + (tchHwDue(h) ? " due" : ""));
  b.type = "button";
  b.innerHTML = `<i class="hw-pin"></i><b>📌 Läxa</b><span>${h.items.length} begrepp · ${tchCut(h.title, 30)}</span><em>Gör läxförhöret →</em>`;
  b.onclick = () => tchStartHw(h.id);
  return b;
}
// "Säg till läraren vad du behöver lära dig" → en lektion om det direkt
function tchWishForm(ex) {
  const f = el("form", "tch-wish");
  f.autocomplete = "off";
  const inp = el("input", "tch-in");
  inp.type = "text"; inp.maxLength = 200; inp.placeholder = "Säg vad du behöver lära dig…";
  inp.setAttribute("aria-label", "Säg till läraren vad du behöver lära dig");
  inp.setAttribute("enterkeyhint", "send");
  const b = el("button", "tch-send"); b.type = "submit"; b.title = "Skicka till läraren";
  b.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h15 M13 6l6 6-6 6"/></svg>`;
  f.append(inp, b);
  f.onsubmit = e => {
    e.preventDefault();
    const t = inp.value.trim();
    if (t.length < 3) { playClass(inp, "shake"); inp.focus(); return; }
    if (!aiEnabled()) { toast("Koppla AI:n först"); return; }
    const l = tchAddLesson(ex, "wish", t);
    if (tchLob) tchSay(tchLob.S, "Bra att du säger till! Då kör vi en lektion om det direkt.", "happy");
    setTimeout(() => tchStartLesson(ex, l.id), 700);
  };
  inp.onkeydown = e => e.stopPropagation();
  return f;
}
async function tchLobbyPlan(ex, why = "") {
  const L = tchLob;
  if (!L || L.busy) return;
  if (!aiEnabled()) { toast("Koppla AI:n först"); return; }
  L.busy = true;
  const S = L.S;
  tchDesk(S, []);
  tchSay(S, why || "Ge mig en liten stund – jag går igenom dina kort och anteckningar och gör en plan.", "think");
  tchBoard(S, ["# Jag gör en plan …", "Jag läser dina kort och anteckningar", { text: "· · ·", cls: "dots" }]);
  try {
    await tchMakePlan(ex);
    L.busy = false; L.sig = "";
    if (!S.sc.isConnected) return;
    sfx("powerup");
    tchLobbyDraw(false, true);
    const ctx = tchGet(tchCtxId(ex));
    if (ctx.plan?.summary) setTimeout(() => { if (S.sc.isConnected && !L.busy) tchSay(S, ctx.plan.summary + " Ska vi börja?", "happy"); }, 300);
  } catch (e) {
    L.busy = false; L.sig = "";
    if (!S.sc.isConnected) return;
    tchSay(S, "Oj, det gick inte att göra planen just nu.", "sad");
    tchBoard(S, ["# Hoppsan!", tchCut(e?.message || e, 110)]);
    tchDesk(S, [tchRow(tchBtn("Försök igen", () => tchLobbyPlan(ex), "go"))]);
  }
}

// =====================================================================
//  Lektionen (en egen vy i helskärm)
// =====================================================================
let tchL = null;   // { S, ex, id, cur, sess, busy, finished }
function tchStartLesson(ex, lessonId, { resume = false, hw = null } = {}) {
  if (!aiEnabled()) { toast("Koppla AI:n först"); return; }
  if (ex && ex.cfg !== activeId) switchConfig(ex.cfg);
  titleEl.textContent = "Klassrummet";
  goBack = tchLeave; reopen = null;
  render("tpl-teach", "teach");
  document.body.classList.add("tch-lesson");
  const S = tchScene({ hud: true });
  view.querySelector(".tch-view").append(S.sc);
  tchL = { S, ex, id: tchCtxId(ex), cur: null, sess: practiceSession(), busy: false, finished: false };
  tchL.keyH = tchKey;
  document.addEventListener("keydown", tchL.keyH);
  tchHud();
  sfx("bell");
  // Läxförhör: appen gör frågorna själv av läxans begrepp
  if (hw) {
    const steps = tchHwSteps(hw);
    tchL.cur = {
      v: 1, cfg: activeId, ctx: tchL.id, lessonId: null, homework: hw.id, title: "Läxförhör", keys: [],
      queue: [{ k: "intro", say: "Dags för läxförhör! Visa vad du har övat på.", board: ["# Läxförhör", `${hw.items.length} begrepp från "${tchCut(hw.title, 40)}"`, "Minst 80 % rätt direkt → läxan är klar!"] },
        ...steps.map((s, i) => ({ k: "step", s, uid: "h" + i })), { k: "outro" }],
      pos: 0, right: 0, asked: 0, mistakes: [], wrongRun: 0, remed: 2, areas: {}
    };
    tchHud();
    tchStep();
    return;
  }
  const saved = resume ? tchCurLoad() : null;
  if (saved && saved.ctx === tchL.id && saved.cfg === activeId && saved.lessonId === lessonId) {
    for (const q of saved.queue) { delete q.pq; delete q.ta; }
    tchL.cur = saved;
    tchHud();
    tchSay(S, "Välkommen tillbaka! Vi fortsätter där vi var.", "wave");
    setTimeout(() => { if (tchL?.cur === saved) tchStep(); }, 900);
    return;
  }
  tchPrepare(lessonId);
}
function tchHud() {
  const L = tchL, h = L?.S.hud;
  if (!h) return;
  h.replaceChildren();
  const x = el("button", "tch-hud-btn");
  x.type = "button"; x.title = "Lämna lektionen"; x.setAttribute("aria-label", "Lämna lektionen");
  x.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"><path d="M6 6l12 12 M18 6L6 18"/></svg>`;
  x.onclick = tchLeave;
  const mid = el("div", "tch-hud-mid"), bar = el("div", "tch-hud-bar"), row = el("div", "tch-hud-row");
  bar.append(el("i"));
  row.append(el("b", "tch-hud-title", L.cur?.title || "Lektion"));
  // XP-räknaren för lektionen (fx.js) sitter här i stället för över ✋-knappen
  if (typeof FX_ICON !== "undefined") {
    const xp = el("span", "fx-hud");
    xp.innerHTML = `<span class="fx-hud-ic">${FX_ICON.bolt}</span><b class="fx-hud-n">${typeof fxRound !== "undefined" ? fxRound.xp : 0}</b><small>XP</small>`;
    xp.title = "XP du har fått den här lektionen";
    row.append(xp);
  }
  mid.append(row, bar);
  // Anteckningarna (i stället för den runda knappen, som annars hamnar över tavlan)
  const nb = el("button", "tch-hud-btn tch-notes");
  nb.type = "button"; nb.title = "Anteckningar"; nb.setAttribute("aria-label", "Öppna anteckningar");
  nb.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h9l4 4v14H6z M15 3v4h4 M9 11h7 M9 14.5h7 M9 18h4"/></svg>`;
  nb.onclick = () => document.querySelector(".notes-fab")?.click();
  nb.hidden = !document.querySelector(".notes-fab");
  h.append(x, mid, nb);
  tchNavBuild(L.S);
  tchHudUpdate();
}
function tchHudUpdate() {
  const L = tchL;
  if (!L?.S.hud) return;
  const q = L.cur?.queue || [];
  const p = q.length ? Math.round(100 * Math.min(1, (L.cur.pos) / Math.max(1, q.length - 1))) : 0;
  L.S.hud.querySelector(".tch-hud-bar i")?.style.setProperty("width", p + "%");
  const t = L.S.hud.querySelector(".tch-hud-title");
  if (t && L.cur) t.textContent = L.cur.title;
}
async function tchPrepare(lessonId) {
  const L = tchL, S = L.S, ctx = tchGet(L.id), lesson = tchLessonById(ctx, lessonId);
  if (!lesson) { toast("Lektionen finns inte längre"); return tchLeave(); }
  L.cur = null; L.finished = false; L.q = null; L.qn = 0;
  if (S.down) tchLook(S, false);
  S.stack?.replaceChildren(); tchTray(S, []);
  tchDesk(S, []);
  tchSay(S, tchPick(["Sätt dig, så skriver jag upp dagens lektion på tavlan!", "Välkommen! Ge mig en sekund så förbereder jag lektionen.", "Hej! Jag gör i ordning lektionen – snart kör vi."]), "wave");
  tchBoard(S, [`# ${lesson.title}`, lesson.goal || "", { text: "Förbereder lektionen · · ·", cls: "dots" }]);
  L.busy = true;
  try {
    const script = await tchMakeLesson(L.ex, lesson);
    if (tchL !== L) return;
    L.cur = {
      v: 1, cfg: activeId, ctx: L.id, lessonId, title: script.title || lesson.title, keys: script.keys,
      queue: [{ k: "intro", ...script.intro }, ...script.steps.map((s, i) => ({ k: "step", s, uid: "s" + i })), { k: "outro", ...script.outro }],
      pos: 0, right: 0, asked: 0, mistakes: [], wrongRun: 0, remed: 0, areas: {}
    };
    L.busy = false;
    tchCurSave(L.cur);
    tchHud();
    tchStep();
  } catch (e) {
    if (tchL !== L) return;
    L.busy = false;
    tchSay(S, "Oj, något gick fel när jag skulle förbereda lektionen.", "sad");
    tchBoard(S, ["# Hoppsan!", tchCut(e?.message || e, 110), "Försök igen om en stund."]);
    tchDesk(S, [tchRow(tchBtn("Försök igen", () => tchPrepare(lessonId), "go"), tchBtn("Tillbaka", tchLeave))]);
  }
}
function tchStep() {
  const L = tchL;
  if (!L?.cur) return;
  const cur = L.cur, S = L.S;
  // Klara frågor hoppas över (man kan ha gått tillbaka till en genomgång)
  while (cur.pos < cur.queue.length && tchIsQ(cur.queue[cur.pos]) && cur.queue[cur.pos].done) cur.pos++;
  if (cur.pos >= cur.queue.length) return tchFinish();
  const e = cur.queue[cur.pos];
  tchHudUpdate();
  tchCurSave(cur);
  L.q = null;
  S.nav?.classList.remove("gone");
  tchNav(S, null);
  // Genomgångar står på tavlan: titta upp först (frågor skrivs på pappret, där man redan tittar)
  const isQ = e.k === "step" && e.s.type !== "teach";
  if (!isQ && S.down) {
    tchTray(S, []);
    tchLook(S, false).then(() => { if (tchL === L && L.cur === cur && cur.queue[cur.pos] === e) tchStepShow(e); });
    return;
  }
  tchStepShow(e);
}
function tchStepShow(e) {
  const L = tchL, cur = L.cur, S = L.S;
  if (e.k === "intro") {
    tchBoard(S, e.board?.length ? e.board : [`# ${cur.title}`]);
    tchSay(S, e.say || "Nu kör vi!", "happy");
    tchDesk(S, []);
    tchNav(S, tchNext, "Nu kör vi!", true);
    return;
  }
  if (e.k === "outro") return tchFinish();
  if (e.s.type === "teach") {
    tchBoard(S, e.s.board.length ? e.s.board : [`# ${cur.title}`]);
    tchSay(S, e.s.say, "idle");
    tchDesk(S, []);
    tchNav(S, tchNext, "Fortsätt", true);
    return;
  }
  tchAsk(e);
}
function tchIsQ(e) { return e?.k === "step" && e.s?.type !== "teach"; }
// Gå tillbaka: till förra genomgången på tavlan (frågor man redan har svarat på hoppas över, även på vägen fram igen)
function tchBackTarget() {
  const cur = tchL?.cur;
  if (!cur) return -1;
  for (let j = Math.min(cur.pos, cur.queue.length) - 1; j >= 0; j--) {
    const x = cur.queue[j];
    if (x.k === "intro" || (x.k === "step" && x.s?.type === "teach")) return j;
  }
  return -1;
}
function tchBack() {
  const L = tchL;
  if (!L?.cur || L.busy) return;
  const j = tchBackTarget();
  if (j < 0) return;
  const S = L.S;
  if (S) { S.contFor = null; clearTimeout(S.contT); if (S.pen) { S.penMouse = null; tchPenRest(S); } }
  sfx("tap");
  L.cur.pos = j;
  tchStep();
}
function tchNext() {
  const L = tchL;
  if (!L?.cur || L.busy) return;
  if (L.pendingRemed) { L.pendingRemed = false; tchRemediate(); return; }
  if (L.S) { L.S.contFor = null; clearTimeout(L.S.contT); }
  L.cur.pos++;
  tchStep();
}
// En fråga på tavlan
// En fråga: läraren skriver den på tavlan (överblicken), sedan tittar man ner och den står på pappret
function tchAsk(e) {
  const L = tchL, S = L.S, s = e.s;
  e.tries = e.tries || 0;
  const lines = [];
  if (e.review) lines.push({ text: "Repetition", cls: "tag" });
  else if (e.extra) lines.push({ text: "Extra övning", cls: "tag" });
  if (s.board?.length) lines.push(...s.board);
  lines.push({ text: s.q, cls: "q" });
  if (s.type === "mc") s.options.forEach((o, i) => lines.push({ text: o, prefix: "ABCDE"[i] + ")", cls: "opt", data: { i: String(i) } }));
  const boardP = tchBoard(S, lines);
  tchSay(S, e.review ? "Den här tar vi en gång till – nu ska den sitta!" : s.say || (s.type === "mc" ? "Vilket svar stämmer? Kryssa i på pappret." : "Skriv svaret på ditt papper."), "idle");
  const q = L.q = { e };
  tchQCtl(e);
  if (S.down) { tchPaperAsk(e); return; }
  // Titta ner när läraren har skrivit frågan på tavlan
  Promise.race([boardP, new Promise(r => setTimeout(r, 1700))]).then(() => setTimeout(() => {
    if (tchL === L && L.q === q && !e.done && !S.down) tchToPaper(e);
  }, 450));
}
function tchHelpBtn(e) {
  if (!(e.tries >= 1) || e.helped || e.done) return null;
  const b = tchBtn("🆘 Mer hjälp", () => tchMoreHelp(e), "small tch-helpb");
  b.onmousedown = ev => ev.preventDefault();
  return b;
}
function tchHintBtn(e) {
  if (!e.s.hint) return null;
  const b = tchBtn("💡 Ledtråd", () => { tchSay(tchL.S, "Ledtråd: " + e.s.hint, "think"); b.disabled = true; e.hinted = true; }, "small");
  if (e.hinted) b.disabled = true;
  return b;
}
// Rätta ett skrivet svar: först själv (stavfel och accenter är okej), annars får AI:n bedöma längre svar
function tchLocalCheck(s, given) {
  const alts = [s.answer, ...(s.accept || [])];
  const langs = isLanguage() ? [cfg().lang || "es", "sv"] : ["sv"];
  let almost = false;
  for (const a of alts) for (const lg of langs) {
    const r = check(given, a, lg);
    if (r === "ok") return { ok: true };
    if (r === "almost") almost = true;
  }
  return almost ? { ok: true, almost: true } : { ok: false };
}
async function tchCheckWrite(e, given, fromEl) {
  const L = tchL, s = e.s;
  let res = tchLocalCheck(s, given);
  if (!res.ok && navigator.onLine && (s.long || wordCount(given) >= 2 || !isLanguage())) {
    L.busy = true;
    tchSay(L.S, "Låt mig läsa ditt svar …", "think");
    try { const g = await aiGrade(s.q, s.answer, given); res = { ok: aiOk(g), ai: g }; } catch { /* rättas mot facit */ }
    L.busy = false;
    if (tchL !== L) return;
  }
  tchResult(e, res.ok, given, fromEl, res);
}
function tchArea(cur, topic, ok) { const a = cur.areas[topic] || (cur.areas[topic] = { w: 0, r: 0 }); if (ok) a.r++; else a.w++; }
function tchItem(key) {
  if (key) { const it = (tchL._items ||= tchItems(tchL.ex)).find(x => x.key === key); if (it) return it; }
  // Frågor som inte gäller ett visst kort: bara XP (inga svåra ord)
  return { touch: (ok, opt = {}) => awardPractice("t:teach", ok, 0, { ...opt, isCard: false, noBox: true }), record: (ok, opt = {}) => awardPractice("t:teach", ok, 0, { ...opt, isCard: false, noBox: true }) };
}
// Resultatet av ett svar: rätt → beröm. Fel första gången → ledtråd och ett nytt försök.
// Fel igen → rätt svar och förklaring på tavlan, och frågan kommer tillbaka i slutet av lektionen.
function tchResult(e, ok, given, fromEl, extra = {}) {
  const L = tchL, cur = L.cur, S = L.S, s = e.s;
  e.tries = (e.tries || 0) + 1;
  const first = e.tries === 1, counts = !e.review && !e.extra;
  const item = tchItem(s.key), topic = s.topic || cur.title;
  const g = extra.ai;
  const xq = s.type === "mc" ? { kind: "mc", q: s.q, opts: s.options } : { kind: "write", q: s.q, a: s.answer, pct: typeof g?.score === "number" ? g.score / 100 : null };
  if (ok) {
    e.done = true;
    if (first && counts) { cur.right++; cur.asked++; tchArea(cur, topic, true); }
    L.sess.answer(item, true, fromEl, "teach", !first || !counts, true, xq);
    cur.wrongRun = 0;
    const add = [];
    if (s.type === "write") add.push({ text: "✓ " + (extra.almost ? s.answer : tchCut(given, 120)), cls: "ok" });
    if (g?.good?.length) add.push({ text: "✓ " + g.good[0], cls: "ok tsm" });
    if (g?.missing?.length) g.missing.slice(0, 2).forEach(m => add.push({ text: "+ " + m, cls: "pink tsm" }));
    if (add.length) tchAdd(S, add);
    let say = tchPick(TCH_PRAISE);
    if (extra.almost) say += ` Men kolla stavningen: ${s.answer}.`;
    else if (!first) say += " Nu satt den!";
    else if (g?.missing?.length) say += " Tänk på det röda till nästa gång.";
    tchSay(S, say, first ? "happy" : "proud");
    // Pappret: lärarens röda bock, rättad stavning, och det som var bra (grönt) eller saknades (rött)
    if (s.type === "write") tchFreeze(e);
    tchMark(e, "ok");
    const pen = [];
    if (extra.almost) pen.push(["→ " + s.answer, "red"]);
    if (g?.good?.length) g.good.slice(0, 2).forEach(x => pen.push(["✓ " + tchCut(x, 140), "green"]));
    if (g?.missing?.length) g.missing.slice(0, 2).forEach(x => pen.push(["+ " + tchCut(x, 140), "red"]));
    tchPen(e, pen);
    if (g) tchScoreMark(e, g.score);
    tchDoneCtl();
    // Rätt svar: titta upp på tavlan efter en stund (längre tid när det finns mer att läsa på pappret)
    const wait = tchUpDelay(s);
    // (inte medan glosboken eller pennfodralet är öppet – då väntar läraren)
    const up = () => { if (tchL === L && L.cur === cur && cur.queue[cur.pos] === e && S.down) { if (S.bookV || S.caseV) setTimeout(up, 900); else tchLook(S, false); } };
    if (wait != null) setTimeout(up, wait);
  } else if (first) {
    e.missed = true;
    if (counts) { cur.asked++; tchArea(cur, topic, false); }
    L.sess.answer(item, false, fromEl, "teach", !counts, true);
    if (s.type === "write") tchAdd(S, [{ text: "✗ " + tchCut(given, 120), cls: "bad" }]);
    // Läraren säger vad som var fel (inte bara att det var fel): varför alternativet är fel, eller vilken del av svaret
    const pi = fromEl?.dataset?.i != null ? Number(fromEl.dataset.i) : -1;
    const why = s.type === "mc" && pi >= 0 ? s.why?.[pi] : "";
    const dif = s.type === "write" && !g ? tchDiff(given, s.answer) : null;
    let say = why ? `Inte riktigt – ${why.replace(/[.!?]?\s*$/, ".")}` : dif ? "Nästan! Det gröna stämmer – titta på det röda." : "Inte riktigt.";
    if (s.hint && !e.hinted) say += " Ledtråd: " + s.hint;
    else if (!why && !dif) say += " Försök en gång till!";
    tchSay(S, say + (e.helped ? "" : " (Fastnar du? Tryck på 🆘 Mer hjälp.)"), "think");
    e.hinted = true;
    const help = [];
    if (why) help.push(["✗ " + tchCut(why, 140), "red"]);
    if (g?.good?.length) help.push(["✓ " + tchCut(g.good[0], 140), "green"]);
    if (g?.missing?.length) help.push(["Tänk på: " + tchCut(g.missing[0], 140), "red"]);
    // Pappret: det felaktiga stryks över, och man försöker igen (en ny rad att skriva på, eller en annan ruta)
    if (s.type === "write") {
      if (dif) tchDiffShow(tchFreeze(e, false), dif); else tchFreeze(e, true);
      if (help.length) tchPen(e, help);
      e.pq?.append(tchPaperInput(e));
      const sh = e.pq?.closest(".tch-sheet"); if (sh) tchRows(sh);
      setTimeout(() => tchPaperFocus(e), 200);
    } else {
      if (fromEl?.classList?.contains("tch-po")) fromEl.classList.add("crossed");
      if (help.length) tchPen(e, help);
    }
    tchQCtl(e);
    setTimeout(() => tchPenIdle(S), 700);
  } else {
    e.done = true;
    L.sess.answer(item, false, fromEl, "teach", true, true);
    cur.mistakes.push({ q: s.q, answer: s.type === "mc" ? s.options[s.answer] : s.answer, given: tchCut(given, 160), topic: s.topic || "" });
    if (cur.mistakes.length > 20) cur.mistakes = cur.mistakes.slice(-20);
    cur.wrongRun++;
    const add = [];
    if (s.type === "write") add.push({ text: "✗ " + tchCut(given, 120), cls: "bad" }, { text: "Rätt: " + s.answer, cls: "ok" });
    if (s.explain) add.push({ text: s.explain, cls: "expl" });
    else if (g?.missing?.length) g.missing.slice(0, 2).forEach(m => add.push({ text: "+ " + m, cls: "pink tsm" }));
    tchAdd(S, add);
    tchSay(S, tchPick(TCH_COMFORT) + (e.review ? " Vi övar mer på det här nästa gång." : " Den tar vi igen i slutet."), "idle");
    // Pappret: rött kryss, rätt svar med rödpenna (och en kort förklaring)
    const pen = [];
    if (s.type === "write") { tchFreeze(e, true); pen.push(["Rätt: " + tchCut(s.answer, 160), "red"]); }
    else {
      if (fromEl?.classList?.contains("tch-po")) fromEl.classList.add("crossed");
      e.pq?.querySelector(`.tch-po[data-i="${s.answer}"]`)?.classList.add("circled");
    }
    if (s.explain) pen.push([tchCut(s.explain, 150), "red"]);
    else if (g?.missing?.length) g.missing.slice(0, 2).forEach(x => pen.push(["+ " + tchCut(x, 140), "red"]));
    tchMark(e, "bad");
    tchPen(e, pen);
    if (g) tchScoreMark(e, g.score);
    // Frågan kommer tillbaka innan lektionen slutar (en gång)
    if (!e.review) {
      const o = cur.queue.findIndex(q => q.k === "outro");
      cur.queue.splice(o < 0 ? cur.queue.length : o, 0, { k: "step", s, uid: (e.uid || "x") + "r", review: true });
    }
    // Flera fel i rad: läraren förklarar på ett annat sätt (högst två gånger per lektion)
    if (cur.wrongRun >= 2 && cur.remed < 2 && navigator.onLine) L.pendingRemed = true;
    tchDoneCtl();
  }
  tchCurSave(cur);
  tchHudUpdate();
}
async function tchRemediate() {
  const L = tchL, cur = L.cur, S = L.S;
  cur.remed++; cur.wrongRun = 0;
  L.busy = true; L.q = null;
  tchTray(S, []);
  if (S.down) await tchLook(S, false);
  if (tchL !== L) return;
  tchSay(S, "Vänta lite – jag förklarar det på ett annat sätt.", "think");
  tchBoard(S, ["# Vi tar det en gång till", { text: "· · ·", cls: "dots" }]);
  tchDesk(S, []);
  try {
    const items = (L._items ||= tchItems(L.ex)), byKey = new Map(items.map(it => [it.key, it]));
    const mat = (cur.keys || []).map(k => byKey.get(k)).filter(Boolean).slice(0, 40);
    const r = await tchApi("teachMore", { title: cur.title, mistakes: cur.mistakes.slice(-4), cards: tchCardsPayload(mat) }, 70000);
    if (tchL !== L) return;
    const steps = (Array.isArray(r.steps) ? r.steps : []).map(s => tchNormStep(s, mat)).filter(Boolean);
    if (steps.length && r.say) steps[0] = { ...steps[0], say: tchCut(r.say + (steps[0].say ? " " + steps[0].say : ""), 300) };
    cur.queue.splice(cur.pos + 1, 0, ...steps.map((s, i) => ({ k: "step", s, uid: "m" + cur.remed + "_" + i, extra: true })));
  } catch { /* fortsätt som vanligt */ }
  if (tchL !== L) return;
  L.busy = false;
  cur.pos++;
  tchStep();
}
// ✋ Räck upp handen: fråga läraren vad som helst
function tchHand() {
  const L = tchL;
  if (!L || L.busy || !L.cur || L.finished) return;
  if (L.S.down) { tchTray(L.S, []); tchLook(L.S, false).then(() => { if (tchL === L) tchHand(); }); return; }
  const S = L.S, keep = S.lines.slice(), e = L.cur.queue[L.cur.pos];
  const back = () => {
    if (e?.k === "step" && e.s.type !== "teach" && !e.done) { tchStep(); return; }
    tchBoard(S, keep, { instant: true });
    tchSay(S, "Då fortsätter vi!", "happy");
    tchDoneCtl();
  };
  const ask = () => {
    const f = el("form", "tch-form");
    const inp = el("textarea", "tch-in"); inp.rows = 2; inp.maxLength = 500;
    inp.placeholder = "Vad undrar du? T.ex. Varför har hablé accent?";
    inp.setAttribute("aria-label", "Din fråga till läraren");
    const sub = el("button", "tch-btn go", "Fråga"); sub.type = "submit";
    f.append(inp, sub);
    inp.onkeydown = ev => { ev.stopPropagation(); if (ev.key === "Enter" && !ev.shiftKey) { ev.preventDefault(); f.requestSubmit(); } };
    f.onsubmit = async ev => {
      ev.preventDefault();
      const q = inp.value.trim();
      if (q.length < 3) { playClass(inp, "shake"); inp.focus(); return; }
      L.busy = true;
      tchDesk(S, []);
      tchSay(S, "Bra fråga! Jag skriver på tavlan …", "think");
      tchBoard(S, [{ text: q, cls: "q" }, { text: "· · ·", cls: "dots" }]);
      try {
        const items = (L._items ||= tchItems(L.ex)), byKey = new Map(items.map(it => [it.key, it]));
        const mat = (L.cur.keys || []).map(k => byKey.get(k)).filter(Boolean).slice(0, 40);
        const r = await tchApi("teachAsk", { title: L.cur.title, question: q, board: keep, cards: tchCardsPayload(mat) }, 60000);
        if (tchL !== L) return;
        L.busy = false;
        tchBoard(S, [{ text: tchCut(q, 90), cls: "tag" }, ...tchLines(r.board)]);
        tchSay(S, r.say || "Hoppas det blev tydligare!", "happy");
      } catch {
        if (tchL !== L) return;
        L.busy = false;
        tchSay(S, "Oj, jag kunde inte svara just nu. Fråga gärna igen om en stund.", "sad");
      }
      tchDesk(S, [tchRow(tchBtn("Fråga något mer", ask), tchBtn("Tillbaka till lektionen", back, "go"))]);
    };
    tchDesk(S, [f, tchRow(tchBtn("Tillbaka", back, "small"))]);
    setTimeout(() => inp.focus({ preventScroll: true }), 200);
  };
  tchSay(S, "Ja? Vad undrar du?", "happy");
  tchNav(S, back, "Tillbaka till lektionen");
  ask();
}
function tchFinish() {
  const L = tchL, cur = L.cur, S = L.S;
  if (L.finished) return;
  L.q = null;
  if (S.down) { tchTray(S, []); tchLook(S, false).then(() => { if (tchL === L) tchFinish(); }); return; }
  L.finished = true;
  tchNav(S, null); S.nav?.classList.add("gone");
  if (cur.homework) return tchHwFinish(L, cur, S);
  // Läxlappen: det man svarade fel på
  setTimeout(() => { if (tchL === L && L.finished && S.sc.isConnected) tchHwSlip(S, cur); }, animOn() ? 2600 : 300);
  const n = cur.asked, score = n ? Math.round(100 * cur.right / n) : 100;
  const hard = Object.entries(cur.areas).filter(([, a]) => a.w > 0).sort((a, b) => b[1].w - a[1].w).slice(0, 3).map(([t]) => t);
  let nextL = null;
  tchMutate(cur.ctx, c => {
    c.hist.push({ id: cur.lessonId, title: cur.title, at: Date.now(), score, n, right: cur.right, hard });
    if (c.hist.length > 60) c.hist = c.hist.slice(-60);
    for (const [t, a] of Object.entries(cur.areas)) { const x = c.areas[t] || { w: 0, r: 0 }; x.w += a.w; x.r += a.r; c.areas[t] = x; }
    const ls = c.plan?.lessons || [], i = ls.findIndex(l => l.id === cur.lessonId);
    if (i >= 0) {
      const l = ls[i];
      l.done = Date.now(); l.score = score;
      // Gick det dåligt: en repetition direkt efter (högst två per lektion)
      const base = l.base || l.id;
      if (score < 60 && ls.filter(x => x.base === base).length < 2) {
        ls.splice(i + 1, 0, { id: "R" + Date.now().toString(36), base, repeat: true, title: tchCut("Repetition: " + l.title.replace(/^Repetition: /, ""), 50),
          goal: "Vi tar det som var svårt en gång till – i lugnare takt.", topics: hard.length ? hard : l.topics || [], level: Math.max(1, (l.level || 1) - 1), keys: l.keys || [] });
      }
    }
    nextL = ls.find(l => !l.done) || null;
  });
  save("app.tchCur", null);
  // Bonus för en hel lektion
  const bonus = 10 + Math.round(score / 10) * 2, lvl = addXP(bonus);
  showXP({ gained: bonus, levelUp: lvl }, S.board);
  const o = cur.queue.find(q => q.k === "outro") || {};
  const lines = [...(o.board?.length ? o.board : ["# Bra jobbat!"])];
  lines.push({ text: `Resultat: ${cur.right} av ${n} rätt direkt (${score} %)`, cls: score >= 85 ? "ok" : score >= 60 ? "yel" : "pink" });
  if (hard.length) lines.push({ text: "Öva mer på: " + hard.join(", "), cls: "pink tsm" });
  tchBoard(S, lines);
  tchSay(S, (o.say || "Bra jobbat idag!") + (score < 60 ? " Nästa gång tar vi en repetition, så sitter det." : score >= 85 ? " Du var grym idag!" : ""), score >= 85 ? "celebrate" : score >= 60 ? "happy" : "idle");
  sfx(score >= 60 ? "complete" : "goal");
  if (score >= 85 && animOn() && typeof chParticles === "function") setTimeout(() => { if (S.sc.isConnected) chParticles(S.sc, S.board, { n: 30, colors: ["#ffe066", "#8ce99a", "#a5d8ff", "#ffa8c5", "#fff"], speed: 1, confetti: true }); }, 500);
  tchHudUpdate();
  const btns = [];
  if (nextL) btns.push(tchBtn(`Nästa: ${tchCut(nextL.title, 28)} →`, () => tchPrepare(nextL.id), "go"));
  btns.push(tchBtn("Till klassrummet", tchLeave, nextL ? "" : "go"));
  tchDesk(S, [tchRow(...btns)]);
}
function tchLeave() {
  const L = tchL;
  if (L?.keyH) document.removeEventListener("keydown", L.keyH);
  if (L?.S?.navOut) document.removeEventListener("pointerdown", L.S.navOut, true);
  if (L?.cur && !L.finished && L.cur.pos > 0) toast("Lektionen är sparad – du kan fortsätta senare");
  tchL = null;
  showClassroom();
}

// =====================================================================
//  Kalendern: läraren under varje prov (betyg, lektioner och det som är svårast)
// =====================================================================
function tchExamPanel(ex, onChange = () => {}) {
  const c = configs.find(x => x.id === ex.cfg);
  if (!c || !tchOut(c)) return null;
  const ctx = tchGet(tchCtxId(ex), ex.cfg), grade = tchGrade(ex);
  const p = el("div", "tch-panel");
  const head = el("div", "tch-p-head");
  if (typeof mascotEl === "function") head.append(mascotEl("idle", "tch-p-owl"));
  const ht = el("div", "");
  ht.append(el("b", "", `${mName()} · läraren`), el("small", "", ctx.plan ? `Plan inför provet · ${ctx.plan.lessons.filter(l => l.done).length} av ${ctx.plan.lessons.length} lektioner klara` : "Gör en plan som ser till att du klarar provet"));
  head.append(ht);
  p.append(head);
  const gr = el("div", "tch-p-grade");
  gr.append(el("span", "", "🎯 Betyget du siktar på"));
  const chips = el("div", "tch-p-chips");
  for (const g of TCH_GRADES) {
    const b = el("button", "tch-p-chip" + (g === grade ? " on" : ""), g); b.type = "button";
    b.title = `Sikta på ${g}`;
    b.onclick = e => { e.stopPropagation(); tchSetGrade(ex, g); sfx("select"); onChange(); };
    chips.append(b);
  }
  gr.append(chips);
  p.append(gr);
  if (ctx.plan) {
    if (ctx.plan.summary) p.append(el("p", "tch-p-sum", ctx.plan.summary));
    const ol = el("ol", "tch-p-list"), ni = ctx.plan.lessons.findIndex(l => !l.done);
    ctx.plan.lessons.forEach((l, i) => {
      const li = el("li", l.done ? "done" : i === ni ? "next" : "");
      li.append(el("span", "tch-p-ic", l.done ? "✓" : i === ni ? "▶" : l.extra ? "★" : "○"), el("span", "tch-p-t", l.title), el("small", "", l.done ? `${l.score} %` : l.repeat ? "repetition" : l.extra ? "extra" : ""));
      ol.append(li);
    });
    p.append(ol);
  } else p.append(el("p", "tch-p-sum muted", grade ? "Läraren gör en plan när du öppnar klassrummet – utifrån kortlekarna, dina anteckningar och betyget du siktar på." : "Välj betyget du siktar på – sedan gör läraren en plan med lektioner fram till provet."));
  const hard = ctx.hist.length >= 2 ? tchHardAreas(ctx, 4) : [];
  if (hard.length) {
    const h = el("div", "tch-p-hard");
    h.append(el("span", "", "Svårast hittills:"), ...hard.map(t => el("span", "tch-p-tag", t)));
    p.append(h);
  }
  const go = el("button", "kd-btn play tch-p-go");
  go.type = "button";
  go.innerHTML = `<span class="kd-btn-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3 5h18v11H3z M8 21l4-5 4 5"/></svg></span><span class="kd-btn-text"><b>Till klassrummet</b><small></small></span>`;
  go.querySelector("small").textContent = ctx.plan ? (tchNextLesson(ctx) ? `Nästa: ${tchNextLesson(ctx).title}` : "Alla lektioner är klara") : "Läraren gör en plan åt dig";
  go.onclick = e => { e.stopPropagation(); tchGoClass(ex); };
  p.append(go);
  return p;
}
function tchGoClass(ex) {
  if (ex) save("app.tchSel", ex.id);
  if (ex && ex.cfg !== activeId) switchConfig(ex.cfg);
  showClassroom();
}

// =====================================================================
//  Läraren tar initiativ: en pratbubbla med bläckfisken på startsidan ibland
// =====================================================================
function tchNudgeMsg() {
  if (!tchOut()) return null;
  const hw = tchHwPending().find(tchHwDue);
  if (hw) return { u: 3, hw: hw.id, text: `Glöm inte läxan! ${hw.items.length} begrepp från "${tchCut(hw.title, 34)}". Ett snabbt läxförhör tar bara ett par minuter – och ger bonus-XP.` };
  if (!aiEnabled()) return null;
  const ex = tchSelExam(), ctx = tchGet(tchCtxId(ex)), next = tchNextLesson(ctx);
  const cur = tchCurLoad(), resum = cur && cur.cfg === activeId && cur.ctx === tchCtxId(ex) && cur.pos > 0;
  if (!ex) {
    if (!cards.length && !klCards().length) return null;
    return { u: -1, text: ctx.plan && next ? `Ska vi köra en lektion? Nästa på tur: "${next.title}".` : `Hej! Vill du ha en lektion? Jag kan lära dig det du har i ${cfg().name} från grunden.` };
  }
  const n = daysUntil(ex.date), last = tchLastScore(ctx), per = tchPerDay(ctx, ex), today = tchDoneToday(ctx);
  let u = 0;
  if (n <= 3) u += 2; else if (n <= 7) u += 1;
  if (ctx.plan && today < per) u += 1;
  if (last !== null && last < 60) u += 1;
  if (tchHardAreas(ctx).length >= 2) u += 1;
  if (ctx.plan && today >= Math.max(1, per) && u < 3) return null;   // klart för idag
  const title = ex.title || "provet";
  let text;
  if (resum) text = `Vi var mitt i "${cur.title}". Ska vi köra klart den?`;
  else if (!tchGrade(ex)) text = `Jag såg att du har ${title} ${untilText(n)}. Vilket betyg siktar du på? Kom in så gör vi en plan!`;
  else if (!ctx.plan) text = `${tchCap(title)} är ${untilText(n)}. Ska jag göra en plan så att du klarar det?`;
  else if (!next) text = n <= 2 ? `${tchCap(untilText(n))} är provet! Ska vi köra en slutrepetition?` : "Alla lektioner är klara – vill du ha en utmaning över ditt mål?";
  else if (n === 0) text = `Provet är idag! En snabb lektion innan? "${next.title}".`;
  else if (last !== null && last < 60) text = `Förra lektionen var tuff. Jag har en repetition redo – ska vi ta den nu?`;
  else if (n <= 3) text = `Bara ${n === 1 ? "en dag" : n + " dagar"} kvar till ${title}! ${tchLessonsLeft(ctx)} lektioner kvar – ska vi köra en nu?`;
  else text = `Dags för dagens lektion? Idag: "${next.title}".`;
  return { u, text };
}
function tchNudgeCheck() {
  if (currentView !== "home" || !document.body.classList.contains("pager-on") || document.body.dataset.pgPage === "teach") return;
  if (document.querySelector(".tch-nudge, .cdlg-bg, .mpop-bg, .chest-bg, .chat-panel.open, .notes-panel.open, .dr-bg, .drawer-bg.open")) return;
  const st = load("app.tchNudge", null) || {}, now = Date.now(), today = todayKey();
  if (now < (st.snooze || 0)) return;
  const m = tchNudgeMsg();
  if (!m) return;
  const shown = st.day === today ? st.n || 0 : 0;
  const gapH = m.u < 0 ? 46 : m.u >= 3 ? 1.5 : m.u === 2 ? 3 : m.u === 1 ? 5 : 12;
  const maxDay = m.u < 0 ? 1 : 1 + Math.min(3, m.u);
  if (shown >= maxDay || now - (st.at || 0) < gapH * 3600000) return;
  save("app.tchNudge", { at: now, day: today, n: shown + 1, snooze: 0 });
  tchNudgeShow(m.text, m.hw);
}
function tchNudgeShow(text, hwId = null) {
  document.querySelector(".tch-nudge")?.remove();
  const box = el("div", "tch-nudge");
  box.setAttribute("role", "dialog"); box.setAttribute("aria-label", "Meddelande från läraren");
  const owl = typeof mascotEl === "function" ? mascotEl("wave", "tch-nudge-owl") : el("div");
  const bub = el("div", "tch-nudge-bub");
  const x = el("button", "tch-nudge-x"); x.type = "button"; x.setAttribute("aria-label", "Stäng");
  x.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M6 6l12 12 M18 6L6 18"/></svg>`;
  const go = el("button", "tch-btn go", hwId ? "📌 Gör läxan" : "Till klassrummet"); go.type = "button";
  const no = el("button", "tch-btn small", "Inte nu"); no.type = "button";
  const row = el("div", "tch-row");
  row.append(go, no);
  bub.append(x, el("b", "", `${mName()} · läraren`), el("p", "", text), row);
  box.append(owl, bub);
  document.body.append(box);
  requestAnimationFrame(() => box.classList.add("show"));
  try { sfx("popup"); } catch { /* inget ljud */ }
  let t = 0;
  const hide = snoozeH => {
    clearTimeout(t);
    if (snoozeH) { const st = load("app.tchNudge", null) || {}; save("app.tchNudge", { ...st, snooze: Date.now() + snoozeH * 3600000 }); }
    box.classList.remove("show"); box.classList.add("out");
    setTimeout(() => box.remove(), 350);
  };
  go.onclick = () => {
    hide(0);
    if (hwId) { tchStartHw(hwId); return; }
    const i = typeof pgIdx === "function" ? pgIdx("teach") : -1;
    if (currentView === "home" && view.querySelector(".pager") && i >= 0) pgGo(i); else tchGoClass(tchSelExam());
  };
  no.onclick = () => hide(3);
  x.onclick = () => hide(3);
  t = setTimeout(() => hide(0), 30000);
}

// ---------- Kopplingar ----------
(function tchHooks() {
  const prev = typeof klViewChange === "function" ? klViewChange : null;
  window.klViewChange = function (name) {
    if (prev) prev(name);
    document.body.classList.toggle("tch-room", name === "klassrum");
    if (name !== "teach") { document.body.classList.remove("tch-lesson"); if (tchL && !view.querySelector(".tch-view")) tchL = null; }
    if (name !== "home") document.querySelector(".tch-nudge")?.remove();
    if (name === "home") setTimeout(() => { if (currentView === "home") tchNudgeCheck(); }, 4500);
  };
  // Ändras ett prov (betyg, kortlekar) syns det i klassrummet nästa gång
  const es = examsSave;
  examsSave = function (list) { const r = es(list); if (tchLob) tchLob.sig = ""; return r; };
})();
