"use strict";
// =====================================================================
//  🧮 Matte – lägg in kapitel ur matteboken. AI:n gör en karta med delkapitel
//  och färdigheter, och appen bygger uppgifter av mallar: talen slumpas och
//  facit räknas ut i koden (AI:n är aldrig ensam om facit). Svara med
//  formelskrivaren (knappsats eller tangentbord) eller rita svaret.
//  Själva mattemotorn (läsa, räkna, rätta, mallar) finns i mathcore.js.
// =====================================================================

// ---------- Konfigtypen ----------
function isMath(c = cfg()) { return !!c && c.type === "math"; }
isLanguage = function (c = cfg()) { return c.type !== "subject" && c.type !== "math"; };
{
  const prevPayload = aiCfgPayload;
  aiCfgPayload = function (c = cfg()) { return isMath(c) ? { type: "math", subject: c.name, course: c.course || c.name, tier: typeof aiTier === "function" ? aiTier() : "basic" } : prevPayload(c); };
}
if (typeof STUDY_VIEWS !== "undefined") STUDY_VIEWS.add("math-play");
// Ritläget (skriva svaret för hand) är på tills du stänger av det – sparas per enhet
if (typeof SYNC_DEVICE_ONLY !== "undefined") SYNC_DEVICE_ONLY.add("app.mathInk");
function mathInkOn() { return load("app.mathInk", "off") === "on"; }
if (typeof SYNC_SAFE_VIEWS !== "undefined") SYNC_SAFE_VIEWS.add("math-map");
if (typeof SYNC_DEVICE_SUFFIX !== "undefined") SYNC_DEVICE_SUFFIX.push(".mathDraft", ".mathCh");
if (typeof SYNC_DEVICE_ONLY !== "undefined") SYNC_DEVICE_ONLY.add("app.mathPad");

ACHIEVEMENTS.push(
  { id: "math25", icon: "🧮", name: "Räknare", desc: "Lös 25 matteuppgifter rätt", goal: 25, val: t => t.mathOk || 0 },
  { id: "math200", icon: "📐", name: "Mattegeni", desc: "Lös 200 matteuppgifter rätt", goal: 200, val: t => t.mathOk || 0 },
  { id: "mathSec", icon: "🏆", name: "Avsnitt klart", desc: "Klara ett avsnittstest i matte", goal: 1, val: t => t.mathSec || 0 },
  { id: "mathFinal", icon: "🎓", name: "Provklar", desc: "Klara ett kapiteltest i matte", goal: 1, val: t => t.mathFinal || 0 }
);

// ---------- Lagring ----------
// lsKey("math")     = { chapters: [kapitel] }            (synkas)
// lsKey("mathProg") = { t: {mall}, s: {färdighet}, nodes: {nod}, unl: {delkapitel}, solved }   (synkas)
// lsKey("mathCh")   = valt kapitel (bara den här enheten)
function mathData() { const d = load(lsKey("math"), null) || {}; d.chapters = Array.isArray(d.chapters) ? d.chapters : []; return d; }
function mathSave(d) { save(lsKey("math"), d); }
function mathProg() {
  const p = load(lsKey("mathProg"), null) || {};
  for (const k of ["t", "s", "nodes", "unl"]) if (!p[k] || typeof p[k] !== "object") p[k] = {};
  return p;
}
function mathProgSave(p) { save(lsKey("mathProg"), p); }
function mathChapters() { return mathData().chapters; }
function mathChapter(id) { return mathChapters().find(c => c.id === id) || null; }
function mathCurChapter() {
  const list = mathChapters();
  return list.find(c => c.id === load(lsKey("mathCh"), "")) || list[list.length - 1] || null;
}
function mathSetCur(id) { save(lsKey("mathCh"), id); }
function mathId(prefix) { return prefix + Math.random().toString(36).slice(2, 8); }
// Ändra ett kapitel och spara (läser om först, så att inget annat skrivs över)
function mathUpdateChapter(id, fn) {
  const d = mathData(), ch = d.chapters.find(c => c.id === id);
  if (!ch) return null;
  fn(ch);
  ch.at = Date.now();
  mathSave(d);
  return ch;
}
const MATH_LEVEL = { E: { name: "E-nivå", c: "#2fb344", d: "#23862f" }, C: { name: "C-nivå", c: "#1c9be6", d: "#1574ad" }, A: { name: "A-nivå", c: "#8b5cf6", d: "#6a3fd0" } };
function mathLvl(k) { return MATH_LEVEL[k?.level] ? k.level : "E"; }
// Mallarna som klarat granskningen (mtVerify)
function mathTpls(skill) { return (skill?.templates || []).filter(t => t && !t.bad); }
function mathFindSkill(ch, sid) {
  for (const sec of ch?.sections || []) for (const k of sec.skills || []) if (k.id === sid) return { sec, skill: k };
  return null;
}
function mathFindTpl(ch, tid) {
  for (const sec of ch?.sections || []) for (const k of sec.skills || []) for (const t of k.templates || []) if (t.id === tid) return { sec, skill: k, t };
  return null;
}

// ---------- AI ----------
async function mathAi(mode, payload, timeout = 120000) {
  if (!aiEnabled()) throw new Error(ktFree() ? "Det här ingår i Basic" : "AI:n är inte kopplad – logga in eller fyll i AI-koppling under ⚙");
  const ai = aiConfig();
  return fetchJson(ai.url.replace(/\/+$/, ""), {
    method: "POST", headers: aiHeaders(ai), body: JSON.stringify({ mode, cfg: aiCfgPayload(), ...payload })
  }, timeout);
}
// Granskar mallar från AI:n och ger dem egna id:n. Svar: { ok: [mallar], bad: [orsaker] }
function mathCheckTemplates(list, skills) {
  const ok = [], bad = [];
  const byId = new Map(skills.map(k => [k.id, k]));
  const count = {};
  for (const raw of list || []) {
    const sk = byId.get(String(raw?.skill || "")) || (skills.length === 1 ? skills[0] : null);
    if (!sk) { bad.push("okänd färdighet"); continue; }
    const t = { ...mtNormalize(raw), skill: sk.id };
    count[sk.id] = (count[sk.id] || (sk.templates || []).length) + 1;
    t.id = `${sk.id}-t${count[sk.id]}-${Math.random().toString(36).slice(2, 5)}`;
    const r = mtVerify(t);
    if (r.ok) ok.push(t); else bad.push(`${sk.title}: ${r.why}`);
  }
  return { ok, bad };
}
const mathLoading = new Map();   // delkapitel → Promise (så att samma mallar inte beställs två gånger)
// Ser till att delkapitlets färdigheter har uppgiftsmallar (frågar AI:n om det behövs)
function mathEnsureSection(chId, secId) {
  const ch = mathChapter(chId), sec = ch?.sections.find(s => s.id === secId);
  if (!sec) return Promise.resolve(false);
  const need = sec.skills.filter(k => !mathTpls(k).length);
  if (!need.length) return Promise.resolve(true);
  if (mathLoading.has(secId)) return mathLoading.get(secId);
  const run = (async () => {
    const ask = async (skills, note) => {
      // Högst tre färdigheter per fråga – flera frågor går samtidigt, så det går fortare
      const chunks = [];
      for (let i = 0; i < skills.length; i += 3) chunks.push(skills.slice(i, i + 3));
      const res = await Promise.allSettled(chunks.map(ks => mathAi("mathTemplates", {
        chapter: ch.title, section: { title: sec.title, summary: sec.summary || "" },
        examples: [sec.examples || "", note || ""].filter(Boolean).join("\n\n"),
        skills: ks.map(k => ({ id: k.id, title: k.title, desc: k.desc || "", level: mathLvl(k), example: k.example || null }))
      }, 200000)));
      let err = null;
      res.forEach((r, i) => {
        if (r.status !== "fulfilled") { err = r.reason; return; }
        const { ok, bad } = mathCheckTemplates(r.value.templates, chunks[i]);
        if (bad.length) console.info("Matte: mallar som inte godkändes:", bad);
        mathUpdateChapter(chId, c => {
          const s = c.sections.find(x => x.id === secId);
          for (const t of ok) { const k = s?.skills.find(x => x.id === t.skill); if (k) (k.templates = k.templates || []).push(t); }
          for (const k of chunks[i]) { const k2 = s?.skills.find(x => x.id === k.id); if (k2) k2.tplBad = bad.filter(b => b.startsWith(k.title + ":")).slice(0, 4); }
        });
      });
      return err;
    };
    let err = await ask(need);
    // En gång till för färdigheter som fortfarande saknar uppgifter (med vad som blev fel)
    const again = (mathChapter(chId)?.sections.find(s => s.id === secId)?.skills || []).filter(k => need.some(n => n.id === k.id) && !mathTpls(k).length);
    if (again.length && !err) err = await ask(again, "Förra försöket blev fel: " + again.flatMap(k => k.tplBad || []).join("; ").slice(0, 600) + ". Kontrollera formlerna noga.");
    const left = (mathChapter(chId)?.sections.find(s => s.id === secId)?.skills || []).filter(k => !mathTpls(k).length);
    if (left.length && err) throw err;
    return !left.length;
  })();
  mathLoading.set(secId, run);
  run.finally(() => mathLoading.delete(secId)).catch(() => { /* hanteras av den som väntar */ });
  return run;
}
// Förbereder nästa delkapitel i bakgrunden (så att du slipper vänta). Gick det fel väntar vi en stund innan nästa försök.
const mathPrefetchFail = new Map();
function mathPrefetch(chId, secId) {
  if (!aiEnabled() || Date.now() - (mathPrefetchFail.get(secId) || 0) < 120000) return;
  mathEnsureSection(chId, secId)
    .then(ok => { if (!ok) mathPrefetchFail.set(secId, Date.now()); })
    .catch(e => { mathPrefetchFail.set(secId, Date.now()); console.info("Matte: kunde inte förbereda uppgifter:", e.message); });
}

// ---------- Startsidan ----------
{
  const prevHome = showHome;
  showHome = function (...a) {
    if (typeof PG_ALL !== "undefined") { const adv = PG_ALL.find(p => p.id === "adv"); if (adv) adv.name = isMath() ? "Kartan" : "Äventyr"; }
    const r = prevHome(...a);
    if (currentView === "home" && isMath()) mathHome();
    return r;
  };
  const prevStudied = studiedCount, prevMastered = masteredCount;
  studiedCount = function () { return isMath() ? (mathProg().solved || 0) : prevStudied(); };
  masteredCount = function () { return isMath() ? mathSkillsDone() : prevMastered(); };
}
function mathSkillsDone(ch = null) {
  const p = mathProg();
  const list = ch ? [ch] : mathChapters();
  let n = 0;
  for (const c of list) for (const s of c.sections) for (const k of s.skills) if (p.nodes["k:" + k.id]?.done) n++;
  return n;
}
function mathSkillsTotal(ch) { return ch.sections.reduce((n, s) => n + s.skills.length, 0); }
// Hur långt du kommit i ett kapitel (0–1): färdigheter + avsnittstest + kapiteltest
function mathChapterPct(ch) {
  const p = mathProg();
  let n = 0, done = 0;
  for (const s of ch.sections) {
    for (const k of s.skills) { n++; if (p.nodes["k:" + k.id]?.done) done++; }
    n++; if (p.nodes["t:" + s.id]?.done) done++;
  }
  n++; if (p.nodes["f:" + ch.id]?.done) done++;
  return n ? done / n : 0;
}
function mathHome() {
  const home = view.querySelector("section.home");
  if (!home || home.querySelector(".mh")) return;
  home.classList.add("is-math");
  // Räknarna gäller matte
  const tiles = home.querySelectorAll(".sp-tile small");
  if (tiles[0]) tiles[0].textContent = "uppgifter rätt";
  if (tiles[1]) tiles[1].textContent = "färdigheter klara";
  const tt = home.querySelectorAll(".sp-tile");
  if (tt[0]) tt[0].title = "Matteuppgifter du har löst rätt i det här ämnet";
  if (tt[1]) { tt[1].title = "Färdigheter du har klarat på kartan"; const ic = tt[1].querySelector(".sp-ic"); if (ic) ic.textContent = "🧠"; }
  const ic0 = tt[0]?.querySelector(".sp-ic"); if (ic0) ic0.textContent = "✏️";
  const goalTx = home.querySelector(".sp-goal-tx small"); if (goalTx) goalTx.textContent = "uppgifter idag – tryck för att ändra";
  const box = el("div", "mh");
  home.querySelector(".stats-panel")?.after(box);
  mathHomeFill(box);
}
function mathHomeFill(box) {
  box.innerHTML = "";
  const list = mathChapters();
  if (!list.length) { box.append(mathWelcome()); return; }
  const ch = mathCurChapter(), next = mathNextNode(ch);
  // Fortsätt-kortet
  const go = el("button", "mh-go"); go.type = "button";
  const pct = Math.round(100 * mathChapterPct(ch));
  go.innerHTML = `<span class="mh-go-ic" aria-hidden="true"><svg viewBox="0 0 64 64"><rect x="9" y="6" width="46" height="52" rx="9" fill="#fff" stroke="#3b2a8f" stroke-width="3"/><rect x="16" y="13" width="32" height="11" rx="3" fill="#a5d8ff" stroke="#3b2a8f" stroke-width="2.5"/><g fill="#3b2a8f"><circle cx="21" cy="33" r="3.2"/><circle cx="32" cy="33" r="3.2"/><circle cx="43" cy="33" r="3.2"/><circle cx="21" cy="44" r="3.2"/><circle cx="32" cy="44" r="3.2"/></g><rect x="39" y="40" width="8" height="10" rx="2.5" fill="#ff8787" stroke="#3b2a8f" stroke-width="2"/></svg></span>
    <span class="mh-go-tx"><small></small><b></b><span class="mh-go-sub"></span></span>
    <span class="mh-ring" style="--p:${pct}"><b>${pct}%</b></span>`;
  go.querySelector("small").textContent = next ? "FORTSÄTT" : "KAPITLET ÄR KLART";
  go.querySelector("b").textContent = next ? next.title : ch.title;
  go.querySelector(".mh-go-sub").textContent = next ? `${ch.title} · ${next.sec ? next.sec.title : "Hela kapitlet"}` : "Repetera det svåra eller lägg in nästa kapitel";
  go.onclick = () => { if (next) mathStartNode(ch.id, next.id); else mathGoMap(); };
  box.append(go);
  const row = el("div", "mh-row");
  const map = el("button", "mh-btn map"); map.type = "button";
  map.innerHTML = `<span class="mh-btn-ic">🗺️</span><span><b>Kartan</b><small>Alla delkapitel</small></span>`;
  map.onclick = mathGoMap;
  const weak = mathWeakTpls(ch);
  const wk = el("button", "mh-btn weak"); wk.type = "button";
  wk.innerHTML = `<span class="mh-btn-ic">🎯</span><span><b>Det svåra</b><small></small></span>`;
  wk.querySelector("small").textContent = weak.length ? `${weak.length} ${weak.length === 1 ? "uppgiftstyp" : "uppgiftstyper"} att öva på` : "Inget än – bra jobbat!";
  wk.disabled = !weak.length;
  wk.onclick = () => mathStart({ kind: "weak", chId: ch.id });
  row.append(map, wk);
  box.append(row);
  // Kapitlen
  const head = el("div", "mh-head");
  head.append(el("b", "", "Mina kapitel"));
  const add = el("button", "mh-add", "＋ Nytt kapitel"); add.type = "button";
  add.onclick = () => showMathChapter();
  head.append(add);
  box.append(head);
  const ul = el("div", "mh-list");
  list.slice().reverse().forEach((c, i) => {
    const b = el("button", "mh-ch" + (c.id === ch.id ? " on" : "")); b.type = "button";
    b.style.setProperty("--i", i);
    const p = Math.round(100 * mathChapterPct(c));
    b.innerHTML = `<span class="mh-ch-tx"><b></b><small></small></span><span class="bar mh-ch-bar"><i data-w="${p}%"></i></span>`;
    b.querySelector("b").textContent = (c.demo ? "🧪 " : "") + c.title;
    b.querySelector("small").textContent = `${c.sections.length} delkapitel · ${mathSkillsDone(c)}/${mathSkillsTotal(c)} färdigheter · ${p} %`;
    b.onclick = () => { mathSetCur(c.id); mathGoMap(); };
    ul.append(b);
  });
  box.append(ul);
  requestAnimationFrame(() => requestAnimationFrame(() => box.querySelectorAll(".bar > i").forEach(i => { i.style.width = i.dataset.w; })));
}
function mathWelcome() {
  const w = el("div", "mh-empty");
  const fig = typeof mascotEl === "function" ? mascotEl("wave", "mh-empty-fig") : el("div", "mh-empty-fig", "🦉");
  w.append(fig);
  w.append(el("b", "mh-empty-title", "Plugga matte med dina egna kapitel"));
  const ol = el("ol", "mh-steps");
  for (const [ic, t] of [["📷", "Skriv in eller fota vad kapitlet går igenom och några uppgifter från varje delkapitel"],
    ["🗺️", `${mName()} gör en karta med delkapitel och färdigheter på E-, C- och A-nivå`],
    ["✏️", "Lös uppgifter med nya tal varje gång – det du har svårt med kommer tillbaka"]]) {
    const li = el("li"); li.append(el("span", "mh-step-ic", ic), el("span", "", t)); ol.append(li);
  }
  w.append(ol);
  const b = el("button", "adv-btn big", "＋ LÄGG IN DITT FÖRSTA KAPITEL"); b.type = "button";
  b.onclick = () => showMathChapter();
  const d = el("button", "btn ghost mh-demo", "🧪 Prova med ett exempelkapitel"); d.type = "button";
  d.onclick = mathAddDemo;
  w.append(b, d);
  return w;
}
function mathAddDemo() {
  const d = mathData();
  let ch = d.chapters.find(c => c.demo);
  if (!ch) {
    ch = JSON.parse(JSON.stringify(MATH_DEMO));
    ch.created = ch.at = Date.now();
    d.chapters.push(ch);
    mathSave(d);
  }
  mathSetCur(ch.id);
  toast("🧪 Exempelkapitlet är tillagt");
  mathGoMap();
}
// Till kartan: på startsidan sveper vi dit, annars öppnas den som en egen vy
function mathGoMap() {
  if (currentView === "home" && typeof pgGo === "function" && view.querySelector(".pager")) {
    const slide = view.querySelector(".pg-adv");
    if (slide) pgFill(slide, () => showAdventure({ back: showHome }));
    pgGo(pgIdx("adv"));
    return;
  }
  if (typeof pgGo === "function") { pgStart = "adv"; showHome(); return; }
  showMathMap();
}

// ---------- Kartan (äventyret för matte) ----------
if (typeof pgTitle === "function") {
  const prevTitle = pgTitle;
  pgTitle = function (i) { return isMath() && PG_PAGES[i]?.id === "adv" ? "Kartan" : prevTitle(i); };
}
let mathFromPager = false, mathMapBack = null;
{
  const prevAdv = showAdventure;
  showAdventure = function (opts = {}) { return isMath() ? showMathMap(opts) : prevAdv(opts); };
}
// Noderna i ett kapitel, i ordning. Varje nod: { id, type: skill|chest|test|final, title, sec, skill }
function mathNodes(ch) {
  const out = [];
  if (!ch) return out;
  ch.sections.forEach((sec, si) => {
    const sk = sec.skills.slice().sort((a, b) => "ECA".indexOf(mathLvl(a)) - "ECA".indexOf(mathLvl(b)));
    sk.forEach((k, ki) => {
      out.push({ id: "k:" + k.id, type: "skill", title: k.title, sec, si, skill: k });
      if ((ki + 1) % 3 === 0 && ki < sk.length - 1) out.push({ id: `c:${sec.id}:${ki}`, type: "chest", title: "Skattkista", sec, si });
    });
    out.push({ id: "t:" + sec.id, type: "test", title: "Avsnittstest", sec, si });
  });
  out.push({ id: "f:" + ch.id, type: "final", title: "Kapiteltest", sec: null, si: ch.sections.length });
  return out;
}
// Läge för varje nod: done / open / locked. Ett delkapitel låses upp av testet före (eller "Hoppa hit").
function mathStates(ch) {
  const p = mathProg(), nodes = mathNodes(ch), st = {};
  let secOpen = true, lastSi = -1, open = true, allTests = true;
  for (const n of nodes) {
    if (n.si !== lastSi) {
      if (n.type === "final") secOpen = allTests;
      else if (n.si > 0) secOpen = !!p.nodes["t:" + ch.sections[n.si - 1].id]?.done || !!p.unl[n.sec.id] || !!p.nodes["t:" + n.sec.id]?.done;
      open = secOpen; lastSi = n.si;
    }
    const done = !!p.nodes[n.id]?.done;
    st[n.id] = done ? "done" : open ? "open" : "locked";
    if (!done && n.type !== "chest") open = false;
    if (n.type === "test" && !done) allTests = false;
  }
  return st;
}
function mathNextNode(ch) {
  if (!ch) return null;
  const st = mathStates(ch);
  return mathNodes(ch).find(n => st[n.id] === "open" && n.type !== "chest") || null;
}
function showMathMap(opts = {}) {
  if (opts.back) mathMapBack = opts.back;
  titleEl.textContent = "Kartan";
  goBack = mathMapBack || showHome; reopen = () => showMathMap();
  render("tpl-math-map", "math-map");
  document.body.classList.add("adv-bg");
  const root = $(".mmap") || view;
  // Statusraden (samma som i äventyret)
  const xp = getXP(), lvl = levelFromXP(xp), lo = xpForLevel(lvl), hi = xpForLevel(lvl + 1);
  const q = s => root.querySelector(s);
  q("#advStreak").textContent = currentStreak();
  q(".adv-stat.streak").classList.toggle("cold", todayCount() === 0);
  q("#advLevel").textContent = lvl;
  q("#advXP").textContent = xp;
  q("#advXPBar").style.width = Math.round(100 * (xp - lo) / (hi - lo)) + "%";
  q("#advGoal").textContent = goalInfo().text;
  if (typeof getCoins === "function") q("#advCoins").textContent = getCoins();
  const list = mathChapters(), chips = q("#mmChapters"), head = q("#mmHead"), path = q("#advPath");
  if (!list.length) { chips.classList.add("hidden"); path.append(mathWelcome()); return; }
  const ch = mathCurChapter();
  // Kapitlen som flikar
  for (const c of list) {
    const b = el("button", "mm-chip" + (c.id === ch.id ? " on" : ""), (c.demo ? "🧪 " : "") + c.title); b.type = "button";
    b.onclick = () => { mathSetCur(c.id); mathRedrawMap(); };
    chips.append(b);
  }
  const add = el("button", "mm-chip add", "＋ Nytt kapitel"); add.type = "button";
  add.onclick = () => showMathChapter();
  chips.append(add);
  requestAnimationFrame(() => chips.querySelector(".mm-chip.on")?.scrollIntoView({ inline: "center", block: "nearest" }));
  // Rubriken
  const pct = Math.round(100 * mathChapterPct(ch));
  const ht = el("div", "mm-head-tx");
  ht.append(el("b", "", ch.title), el("small", "", ch.summary || `${ch.sections.length} delkapitel`));
  const prog = el("span", "mh-ring small"); prog.style.setProperty("--p", pct); prog.append(el("b", "", pct + "%"));
  const tools = el("div", "mm-tools");
  const weak = mathWeakTpls(ch);
  const wk = el("button", "mm-tool", "🎯 Det svåra" + (weak.length ? ` (${weak.length})` : "")); wk.type = "button";
  wk.disabled = !weak.length; wk.title = weak.length ? "Öva på uppgiftstyperna du haft svårt med" : "Inget svårt än";
  wk.onclick = e => { e.stopPropagation(); mathFromPager = !!root.closest(".pager"); mathStart({ kind: "weak", chId: ch.id }); };
  const ed = el("button", "mm-tool", "✏️ Ändra"); ed.type = "button";
  ed.onclick = e => { e.stopPropagation(); showMathChapter(ch.id); };
  tools.append(wk, ed);
  head.append(prog, ht, tools);
  // Stigen
  const states = mathStates(ch), nodes = mathNodes(ch);
  const current = nodes.find(n => states[n.id] === "open" && n.type !== "chest");
  let nodeIdx = 0;
  const p = mathProg();
  const units = [...ch.sections.map((sec, si) => ({ sec, si })), { sec: null, si: ch.sections.length }];
  for (const u of units) {
    const un = nodes.filter(n => n.si === u.si);
    const col = ADV_COLORS[u.si % ADV_COLORS.length];
    const locked = un.every(n => states[n.id] === "locked");
    const secEl = el("section", "adv-unit" + (locked ? " locked" : ""));
    secEl.style.setProperty("--c", col.c); secEl.style.setProperty("--cd", col.d);
    const ban = el("div", "adv-banner");
    const bt = el("div", "adv-banner-text");
    if (u.sec) bt.append(el("small", "", `DELKAPITEL ${u.si + 1}`), el("b", "", u.sec.title), el("span", "", u.sec.summary || u.sec.skills.map(k => k.title).join(" · ")));
    else bt.append(el("small", "", "FINAL"), el("b", "", "Kapiteltest"), el("span", "", "Blandade uppgifter från hela kapitlet – med betyg"));
    ban.append(bt);
    if (locked && u.sec) {
      const jump = el("button", "adv-jump", "⏩ Hoppa hit"); jump.type = "button";
      jump.title = "Lås upp delkapitlet direkt (t.ex. om klassen redan är här)";
      jump.onclick = async e => {
        e.stopPropagation();
        const yes = await confirmDialog({ title: `Hoppa till ${u.sec.title}?`, text: "Delkapitlet låses upp direkt. Du kan alltid gå tillbaka till de tidigare delarna.", ok: "Hoppa hit", icon: "⏩" });
        if (!yes) return;
        const pp = mathProg(); pp.unl[u.sec.id] = 1; mathProgSave(pp);
        mathRedrawMap();
        mathPrefetch(ch.id, u.sec.id);
      };
      ban.append(jump);
    } else ban.append(el("span", "adv-banner-icon", u.sec ? ["📘", "📗", "📙", "📕", "📓", "📔"][u.si % 6] : "🎓"));
    secEl.append(ban);
    const colEl = el("div", "adv-path-col");
    let i = 0, mascotPlaced = false;
    for (const n of un) {
      const wrap = el("div", "adv-node-wrap");
      const off = n.type === "final" ? 0 : ADV_OFFSETS[i % ADV_OFFSETS.length];
      wrap.style.setProperty("--x", off + "px");
      wrap.style.setProperty("--i", nodeIdx++);
      const state = states[n.id];
      const type = n.type === "test" || n.type === "final" ? "check" : n.type === "chest" ? "chest" : "lesson";
      const btn = el("button", `adv-node ${type} ${state} mm-node`);
      btn.type = "button";
      btn.dataset.id = n.id;
      let icon;
      if (n.type === "chest") icon = state === "done" ? "📭" : "🎁";
      else if (n.type === "test") icon = state === "done" ? "🏆" : "🏆";
      else if (n.type === "final") icon = "🎓";
      else icon = state === "done" ? "✓" : state === "locked" ? "🔒" : "★";
      btn.append(advNodeIcon(icon));
      if (n.type === "skill") {
        const lv = mathLvl(n.skill);
        btn.style.setProperty("--lc", MATH_LEVEL[lv].c);
        if (state !== "locked") btn.append(el("span", "mm-lv lv-" + lv, lv));
        const stars = p.s[n.skill.id]?.stars || 0;
        if (state === "done") { const s = el("span", "mm-stars"); for (let k = 0; k < 3; k++) s.append(el("i", k < stars ? "on" : "", "★")); btn.append(s); }
      }
      btn.setAttribute("aria-label", `${n.title}${n.sec ? ", " + n.sec.title : ""}`);
      if (n === current) { btn.classList.add("current"); wrap.append(el("div", "adv-bubble", p.nodes[n.id] ? "IGEN" : "BÖRJA")); }
      btn.onclick = e => { e.stopPropagation(); mathNodePop(wrap, ch, n, state, root); };
      wrap.append(btn);
      if (!mascotPlaced && i === 2) {
        const m = el("div", "adv-mascot" + (off >= 0 ? " left" : " right"));
        const fig = typeof mascotEl === "function" ? mascotEl(["wave", "happy", "proud", "love", "celebrate", "idle"][u.si % 6], "path-fig") : el("span", "adv-mascot-fig", "🦉");
        const cheers = phr("cheer");
        m.append(el("span", "adv-mascot-say", Array.isArray(cheers) ? cheers[(u.si + 1) % cheers.length] : cheers), fig);
        wrap.append(m);
        mascotPlaced = true;
      }
      colEl.append(wrap);
      i++;
    }
    secEl.append(colEl);
    path.append(secEl);
  }
  root.onclick = e => { if (!e.target.closest(".adv-pop")) closeNodePops(); };
  if (!pgFilling) view.onclick = root.onclick;
  // Förbered uppgifterna där du är nu
  if (current?.sec) mathPrefetch(ch.id, current.sec.id);
  const justDone = opts.justDone || (pgFilling ? mathJustDone : null);
  if (pgFilling) mathJustDone = null;
  requestAnimationFrame(() => {
    const scroller = root.closest(".pg-slide") || view;
    const curBtn = current && root.querySelector(`.mm-node[data-id="${CSS.escape(current.id)}"]`);
    if (curBtn && (!pgFilling || justDone)) {
      const r = curBtn.getBoundingClientRect(), sr = scroller.getBoundingClientRect();
      scroller.scrollTop += r.top - sr.top - sr.height / 2 + r.height / 2;
    }
    if (justDone) {
      const doneBtn = root.querySelector(`.mm-node[data-id="${CSS.escape(justDone)}"]`);
      setTimeout(() => { if (doneBtn && alive(doneBtn)) { playClass(doneBtn, "pop"); burst(doneBtn, ["⭐", "✨", "💛"], 10); } }, 650);
    }
  });
}
// Ritar om kartan där den är (i sidan på startsidan eller som egen vy)
function mathRedrawMap() {
  const slide = view.querySelector(".pg-adv");
  if (currentView === "home" && slide && typeof pgFill === "function") {
    const y = slide.scrollTop;
    pgFill(slide, () => showAdventure({ back: showHome }));
    slide.scrollTop = y;
    const home = view.querySelector(".mh"); if (home) mathHomeFill(home);
    return;
  }
  if (currentView === "math-map") { const y = view.scrollTop; showMathMap(); view.scrollTop = y; }
}
function mathNodePop(wrap, ch, n, state, root) {
  closeNodePops();
  wrap.classList.add("popped");
  const pop = el("div", "adv-pop " + state);
  const add = (cls, text) => { const e = el("div", cls, text); pop.append(e); return e; };
  const p = mathProg();
  if (state === "locked") {
    add("adv-pop-title", n.type === "skill" ? n.title : n.title);
    add("adv-pop-sub", n.type === "final" ? "Klara alla avsnittstest för att låsa upp kapiteltestet" : "Klara nivåerna innan för att låsa upp");
    const b = el("button", "adv-btn locked", "🔒 LÅST"); b.disabled = true; pop.append(b);
  } else if (n.type === "chest") {
    add("adv-pop-title", state === "done" ? "Kistan är öppnad" : "Skattkista!");
    add("adv-pop-sub", state === "done" ? "Du har redan tagit skatten." : "Öppna den för att få bonus-XP.");
    if (state !== "done") {
      const b = el("button", "adv-btn", "ÖPPNA"); b.type = "button";
      b.onclick = e => { e.stopPropagation(); mathOpenChest(wrap, n); };
      pop.append(b);
    }
  } else if (n.type === "skill") {
    const k = n.skill, s = p.s[k.id];
    add("adv-pop-title", k.title);
    add("adv-pop-sub", `${MATH_LEVEL[mathLvl(k)].name} · ${k.desc || n.sec.title}` + (s?.n ? ` · bäst ${s.best || 0} % rätt` : ""));
    if (k.example?.q) { const ex = add("adv-pop-ex", ""); ex.innerHTML = mlTextHtml("T.ex. " + k.example.q); }
    if (k.insight) add("adv-pop-sub mm-insight", "🦉 " + k.insight);
    const ready = mathTpls(k).length;
    const b = el("button", "adv-btn", state === "done" ? "TRÄNA IGEN +XP" : "STARTA +XP"); b.type = "button";
    if (!ready && !aiEnabled()) { b.disabled = true; b.textContent = ktFree() ? "INGÅR I BASIC" : "AI:N BEHÖVS"; add("adv-pop-sub", ktFree() ? "Nya uppgifter skapas av AI:n. De du redan har kan du öva på." : "Uppgifterna skapas av AI:n. Logga in eller koppla AI under ⚙."); }
    b.onclick = e => { e.stopPropagation(); mathFromPager = !!root.closest(".pager"); mathStartNode(ch.id, n.id); };
    pop.append(b);
  } else {
    const isFinal = n.type === "final";
    add("adv-pop-title", isFinal ? "🎓 Kapiteltest" : `🏆 Avsnittstest – ${n.sec.title}`);
    const best = p.nodes[n.id]?.score;
    add("adv-pop-sub", (isFinal ? "Blandade uppgifter från hela kapitlet, utan ledtrådar. Du får ett uppskattat betyg." : "Blandade uppgifter från delkapitlet, utan ledtrådar. 75 % rätt för att klara det.") + (best !== undefined ? ` Bäst hittills: ${best} %.` : ""));
    const b = el("button", "adv-btn", state === "done" ? "GÖR OM TESTET" : "STARTA TESTET"); b.type = "button";
    b.onclick = e => { e.stopPropagation(); mathFromPager = !!root.closest(".pager"); mathStartNode(ch.id, n.id); };
    pop.append(b);
  }
  wrap.append(pop);
  playClass(pop, "pop-in");
}
function mathOpenChest(wrap, n) {
  const btn = wrap.querySelector(".adv-node");
  const p = mathProg(); p.nodes[n.id] = { done: true, ts: Date.now() }; mathProgSave(p);
  const amount = 10 + Math.floor(Math.random() * 4) * 5;
  closeNodePops();
  playClass(btn, "shake");
  setTimeout(() => {
    btn.querySelector(".adv-node-icon").textContent = "📭";
    btn.classList.remove("open"); btn.classList.add("done");
    playClass(btn, "pop");
    burst(btn, ["💎", "🪙", "✨", "⭐"], 16);
    const coins = typeof earnCoins === "function" ? earnCoins(amount) : 0;
    floatText(`+${amount} XP` + (coins ? `  +${coins} 🪙` : ""), btn, "big");
    addBonusXP(amount);
    toast(`🎁 Skatt! +${amount} XP` + (coins ? ` och ${coins} 🪙` : ""));
    if (typeof refreshMascotBits === "function") refreshMascotBits();
    setTimeout(mathRedrawMap, 900);
  }, animOn() ? 420 : 0);
}

// ---------- Lägg in / ändra ett kapitel ----------
const MATH_FILE_ACCEPT = "image/png,image/jpeg,image/webp,application/pdf,.pdf,.png,.jpg,.jpeg";
function showMathChapter(chId = null) {
  const existing = chId ? mathChapter(chId) : null;
  titleEl.textContent = existing ? "Ändra kapitel" : "Nytt kapitel";
  const back = currentView === "home" ? showHome : (currentView === "math-map" ? showMathMap : showHome);
  goBack = back; reopen = () => showMathChapter(chId);
  render("tpl-math-chapter", "math-chapter");
  for (const n of view.querySelectorAll(".m-name")) n.textContent = mName();
  const fig = $("#mchFig");
  if (fig && typeof mascotEl === "function") fig.replaceChildren(mascotEl("happy", "mch-owl"));
  const title = $("#mchTitle"), over = $("#mchOverview"), subsEl = $("#mchSubs");
  const draftKey = lsKey("mathDraft");
  const src = existing?.src || (chId ? null : load(draftKey, null)) || { title: "", overview: "", subs: [{ title: "", examples: "" }] };
  title.value = existing ? existing.title : (src.title || "");
  over.value = src.overview || "";
  const saveDraft = () => { if (!existing) save(draftKey, collect()); };
  function collect() {
    return { title: title.value.trim(), overview: over.value.trim(),
      subs: [...subsEl.querySelectorAll(".mch-sub")].map(b => ({ title: b.querySelector(".mch-sub-title").value.trim(), examples: b.querySelector(".mch-sub-ex").value.trim() })) };
  }
  function addSub(s = { title: "", examples: "" }, focus = false) {
    const b = el("div", "mch-sub");
    b.style.setProperty("--i", subsEl.children.length);
    const head = el("div", "mch-sub-head");
    const no = el("span", "mch-sub-no", String(subsEl.children.length + 1));
    const t = el("input", "mch-sub-title"); t.type = "text"; t.placeholder = "Delkapitel, t.ex. 2.1 Ekvationer"; t.value = s.title || "";
    const ph = el("button", "mch-sub-photo", "📷"); ph.type = "button"; ph.title = "Fota uppgifterna (bild eller PDF)";
    const del = el("button", "mch-sub-del", "✕"); del.type = "button"; del.title = "Ta bort delkapitlet";
    head.append(no, t, ph, del);
    const ta = el("textarea", "mch-sub-ex"); ta.rows = 4;
    ta.placeholder = "Exempeluppgifter (gärna med svar), t.ex.\na) 3x + 4 = 19   (x = 5)\nb) 2(x − 1) = 8\nc) Förenkla 4a − 2(a + 3)";
    ta.value = s.examples || "";
    b.append(head, ta, mathSymBar(ta));
    del.onclick = () => { b.remove(); renumber(); saveDraft(); };
    ph.onclick = () => mathPickFiles(ta, ph, saveDraft);
    t.oninput = ta.oninput = saveDraft;
    subsEl.append(b);
    if (focus) t.focus();
  }
  function renumber() { subsEl.querySelectorAll(".mch-sub-no").forEach((n, i) => { n.textContent = i + 1; }); }
  if (existing) {
    const subs = existing.src?.subs?.length ? existing.src.subs : existing.sections.map(s => ({ title: s.title, examples: s.examples || "" }));
    subs.forEach(s => addSub(s));
  } else (src.subs?.length ? src.subs : [{ title: "", examples: "" }]).forEach(s => addSub(s));
  $("#mchAddSub").onclick = () => { addSub({}, true); saveDraft(); };
  over.after(mathSymBar(over));
  over.oninput = title.oninput = saveDraft;
  $("#mchPhoto").onclick = () => mathPickFiles(over, $("#mchPhoto"), saveDraft);
  $("#mchDemo").classList.toggle("hidden", !!existing || mathChapters().some(c => c.demo));
  $("#mchDemo").onclick = mathAddDemo;
  const del = $("#mchDelete");
  del.classList.toggle("hidden", !existing);
  del.onclick = async () => {
    const yes = await confirmDialog({ title: `Ta bort ${existing.title}?`, text: "Kapitlet och dina framsteg i det försvinner.", ok: "Ta bort", danger: true, icon: "🗑" });
    if (!yes) return;
    const d = mathData(); d.chapters = d.chapters.filter(c => c.id !== existing.id); mathSave(d);
    toast("🗑 Kapitlet är borttaget");
    showHome();
  };
  $("#mchGo").textContent = existing ? "🧠 ANALYSERA IGEN" : "🧠 ANALYSERA KAPITLET";
  $("#mchGo").onclick = () => mathAnalyze(collect(), existing);
  if (!aiEnabled()) {
    $("#mchGo").disabled = true;
    $("#mchNoAi").classList.remove("hidden");
  }
}
// Knappar som skriver mattetecken i en textruta
function mathSymBar(ta) {
  const bar = el("div", "mch-sym");
  for (const [lab, ins, tip] of [["x²", "²", "Upphöjt till 2"], ["xⁿ", "^", "Upphöjt till"], ["√", "√(", "Kvadratrot"], ["½", "/", "Bråkstreck"], ["·", "·", "Gånger"],
    ["π", "π", "Pi"], ["≤", "≤", "Mindre än eller lika med"], ["≥", "≥", "Större än eller lika med"], ["±", "±", "Plus/minus"], ["°", "°", "Grader"], ["−", "−", "Minus"]]) {
    const b = el("button", "mch-sym-b", lab); b.type = "button"; b.title = tip;
    b.onpointerdown = e => e.preventDefault();
    b.onclick = () => {
      const s = ta.selectionStart ?? ta.value.length, e2 = ta.selectionEnd ?? s;
      ta.setRangeText(ins, s, e2, "end");
      ta.focus();
      ta.dispatchEvent(new Event("input"));
    };
    bar.append(b);
  }
  return bar;
}
// Foto/PDF → text (samma avläsning som "Från bild eller PDF")
function mathPickFiles(ta, btn, after) {
  const inp = document.createElement("input");
  inp.type = "file"; inp.multiple = true; inp.accept = MATH_FILE_ACCEPT;
  inp.onchange = async () => {
    const files = [...inp.files].slice(0, 10);
    if (!files.length) return;
    const old = btn.textContent;
    btn.disabled = true; btn.textContent = "⏳";
    btn.classList.add("busy");
    toast(`📷 ${mName()} läser av ${files.length > 1 ? "filerna" : "filen"} …`);
    try {
      const text = await photoOcr(files);
      ta.value = (ta.value.trim() ? ta.value.trim() + "\n\n" : "") + text;
      ta.dispatchEvent(new Event("input"));
      playClass(ta, "pop");
      toast("✓ Texten är inläst – kolla att den stämmer");
    } catch (e) { toast("⚠ " + e.message); }
    finally { btn.disabled = false; btn.textContent = old; btn.classList.remove("busy"); after?.(); }
  };
  inp.click();
}
// Skickar kapitlet till AI:n och gör en karta av svaret
async function mathAnalyze(src, existing) {
  if (!src.overview && !src.subs.some(s => s.title || s.examples)) { toast("Skriv vad kapitlet går igenom, eller lägg till ett delkapitel med uppgifter"); $("#mchOverview")?.focus(); return; }
  const btn = $("#mchGo"), wait = $("#mchWait");
  btn.disabled = true;
  wait.classList.remove("hidden");
  const tips = [`${mName()} läser kapitlet …`, "Delar in i delkapitel …", "Hittar färdigheterna …", "Sätter E-, C- och A-nivåer …", "Nästan klart …"];
  let ti = 0;
  const tx = $("#mchWaitTx"); tx.textContent = tips[0];
  const timer = setInterval(() => { ti = Math.min(tips.length - 1, ti + 1); if (alive(tx)) tx.textContent = tips[ti]; }, 6000);
  wait.scrollIntoView({ block: "center", behavior: animOn() ? "smooth" : "auto" });
  try {
    const r = await mathAi("mathMap", { title: src.title, overview: src.overview, subs: src.subs }, 180000);
    const ch = mathSaveAnalyzed(src, existing, r);
    if (!existing) save(lsKey("mathDraft"), null);
    if (currentView === "math-chapter") mathShowResult(ch);
    else toast(`🗺️ Kartan för ${ch.title} är klar`);
  } catch (e) {
    toast("⚠ " + e.message);
    btn.disabled = false;
  } finally {
    clearInterval(timer);
    if (alive(wait)) wait.classList.add("hidden");
  }
}
// Gör ett kapitel (en karta) av AI:ns svar och sparar det – används även av Smart import
function mathSaveAnalyzed(src, existing, r) {
    if (!r || !Array.isArray(r.sections) || !r.sections.length) throw new Error("AI:n hittade inga delkapitel");
    const p = mathProg();
    const old = existing ? existing.sections.flatMap(s => s.skills) : [];
    const norm = s => String(s || "").toLowerCase().replace(/[^a-zåäö0-9]+/g, " ").trim();
    const chId = existing?.id || mathId("ch");
    const sections = r.sections.map((sec, si) => {
      // Elevens egna exempeluppgifter hör till delkapitlet med samma nummer/namn (eller samma plats)
      const num = /^\s*(\d+(?:\.\d+)*)/.exec(sec.title)?.[1];
      let mine = src.subs.find(s => num && s.title.trim().startsWith(num)) || src.subs.find(s => s.title && norm(s.title) === norm(sec.title));
      if (!mine && src.subs.length === r.sections.length) mine = src.subs[si];
      // Bara en del med uppgifter (t.ex. från Smart import): den gäller alla delkapitel
      if (!mine && src.subs.filter(s => s.examples).length === 1) mine = src.subs.find(s => s.examples);
      return {
        id: existing?.sections[si]?.id && norm(existing.sections[si].title) === norm(sec.title) ? existing.sections[si].id : mathId("s"),
        title: sec.title, summary: sec.summary || "", examples: mine?.examples || "",
        skills: (sec.skills || []).map(k => {
          // Samma färdighet som förut? Behåll den (och dina framsteg)
          const same = old.find(o => norm(o.title) === norm(k.title));
          return same ? { ...same, desc: k.desc || same.desc, level: k.level || same.level, example: k.example || same.example } : { id: mathId("k"), title: k.title, desc: k.desc || "", level: k.level, example: k.example || null, templates: [] };
        })
      };
    });
    const d = mathData();
    const ch = { id: chId, title: src.title || r.title || "Kapitel", summary: r.summary || "", created: existing?.created || Date.now(), at: Date.now(), src, sections };
    const i = d.chapters.findIndex(c => c.id === chId);
    if (i >= 0) d.chapters[i] = ch; else d.chapters.push(ch);
    mathSave(d);
    mathProgSave(p);
    mathSetCur(chId);
    // Första delkapitlets uppgifter förbereds direkt
    if (sections[0]) mathPrefetch(chId, sections[0].id);
    return ch;
}
// Kartan som AI:n gjorde – innan du börjar
function mathShowResult(ch) {
  const box = $("#mchResult");
  if (!box) return;
  view.querySelector(".mch-form")?.classList.add("hidden");
  box.classList.remove("hidden");
  box.innerHTML = "";
  const head = el("div", "mch-res-head");
  head.append(el("span", "mch-res-ic", "🗺️"));
  const tx = el("div"); tx.append(el("b", "", ch.title), el("small", "", ch.summary || "")); head.append(tx);
  box.append(head);
  ch.sections.forEach((sec, si) => {
    const s = el("div", "mch-res-sec");
    s.style.setProperty("--i", si);
    const col = ADV_COLORS[si % ADV_COLORS.length];
    s.style.setProperty("--c", col.c);
    s.append(el("b", "mch-res-title", sec.title));
    if (sec.summary) s.append(el("small", "muted", sec.summary));
    const ul = el("div", "mch-res-skills");
    for (const k of sec.skills) {
      const r = el("div", "mch-res-skill");
      const lv = mathLvl(k);
      r.append(el("span", "mm-lv lv-" + lv, lv), el("span", "", k.title));
      ul.append(r);
    }
    s.append(ul);
    box.append(s);
  });
  const go = el("button", "adv-btn big", "▶ BÖRJA ÖVA"); go.type = "button";
  go.onclick = () => { const n = mathNextNode(mathChapter(ch.id)); if (n) mathStartNode(ch.id, n.id); else mathGoMap(); };
  const map = el("button", "btn", "🗺️ Visa kartan"); map.type = "button";
  map.onclick = mathGoMap;
  const again = el("button", "btn ghost", "✏️ Ändra och analysera igen"); again.type = "button";
  again.onclick = () => showMathChapter(ch.id);
  const row = el("div", "mch-res-btns"); row.append(map, again);
  box.append(go, row);
  playClass(box, "pop-in");
  burst(head, ["🗺️", "✨", "⭐"], 12);
}

// ---------- Att öva ----------
// Vilka mallar har du svårt med? (fel senast, eller ofta fel)
function mathWeakTpls(ch) {
  if (!ch) return [];
  const p = mathProg(), out = [];
  for (const sec of ch.sections) for (const k of sec.skills) for (const t of mathTpls(k)) {
    const s = p.t[t.id];
    if (!s || !s.n) continue;
    if (s.lw || (s.w || 0) / s.n >= 0.34) out.push(t);
  }
  return out;
}
// Väljer n uppgifter (mall + nya tal). Mallar du haft svårt med (och nya från AI:n) kommer oftare.
function mathPick(tpls, n, avoid = new Map()) {
  const p = mathProg();
  const weight = t => { const s = p.t[t.id]; let w = 1; if (!s || !s.n) w += t.adaptive ? 3 : 1; else w += 3 * ((s.w || 0) / s.n) + (s.lw ? 2 : 0); return w; };
  const out = [];
  let last = null;
  for (let k = 0; k < n && tpls.length; k++) {
    const pool = tpls.length > 1 ? tpls.filter(t => t !== last) : tpls;
    const ws = pool.map(weight), sum = ws.reduce((a, b) => a + b, 0);
    let r = Math.random() * sum, t = pool[0];
    for (let j = 0; j < pool.length; j++) { r -= ws[j]; if (r <= 0) { t = pool[j]; break; } }
    const av = avoid.get(t.id) || new Set(); avoid.set(t.id, av);
    const params = mtDraw(t, Math.random, av);
    if (!params) continue;
    av.add(mtKey(params));
    out.push({ tid: t.id, p: params });
    last = t;
  }
  return out;
}
async function mathStartNode(chId, nodeId) {
  const ch = mathChapter(chId); if (!ch) return;
  const n = mathNodes(ch).find(x => x.id === nodeId); if (!n) return;
  if (n.type === "skill") return mathStart({ kind: "skill", chId, sid: n.skill.id, nodeId });
  if (n.type === "test") return mathStart({ kind: "test", chId, secId: n.sec.id, nodeId });
  if (n.type === "final") return mathStart({ kind: "final", chId, nodeId });
}
// Laddningsrutan medan AI:n skapar uppgifter
function mathWaitOverlay(text) {
  const bg = el("div", "mwait-bg");
  const box = el("div", "mwait");
  box.append(typeof mascotEl === "function" ? mascotEl("think", "mwait-owl") : el("div", "mwait-owl", "🦉"));
  const t = el("b", "", text);
  box.append(t, el("small", "muted", "Första gången tar det en stund – sedan finns uppgifterna sparade och kommer med nya tal varje gång."), el("div", "mwait-bar"));
  const cancel = el("button", "btn ghost", "Avbryt"); cancel.type = "button";
  box.append(cancel);
  bg.append(box);
  document.body.append(bg);
  return { el: bg, cancel, close: () => bg.remove(), set: s => { t.textContent = s; } };
}
let mathOrigin = null;   // var omgången startades: "math-map" (egen vy) eller startsidan
async function mathStart(ctx) {
  let ch = mathChapter(ctx.chId);
  if (!ch) return;
  if (currentView !== "math-play" && currentView !== "math-done") mathOrigin = currentView;
  // Vilka delkapitel behöver uppgifter?
  const secs = ctx.kind === "skill" ? [mathFindSkill(ch, ctx.sid)?.sec] : ctx.kind === "test" ? [ch.sections.find(s => s.id === ctx.secId)] : ctx.kind === "final" ? ch.sections : [];
  const missing = secs.filter(Boolean).filter(s => s.skills.some(k => !mathTpls(k).length));
  if (missing.length && (ctx.kind === "skill" || ctx.kind === "test")) {
    if (!aiEnabled()) { aiStop("Uppgifterna skapas av AI:n – logga in eller koppla AI under ⚙", "Nya uppgifter"); return; }
    const w = mathWaitOverlay(`${mName()} skapar uppgifter till ${missing[0].title} …`);
    let cancelled = false;
    w.cancel.onclick = () => { cancelled = true; w.close(); };
    try { await Promise.all(missing.map(s => mathEnsureSection(ch.id, s.id))); }
    catch (e) { w.close(); if (!cancelled) toast(`⚠ Kunde inte skapa uppgifter just nu (${e.message}) – försök igen om en stund`); return; }
    w.close();
    if (cancelled) return;
    ch = mathChapter(ctx.chId);
  } else if (missing.length) missing.forEach(s => mathPrefetch(ch.id, s.id));
  // Bygg kön
  let queue = [], title = "", tag = "";
  const avoid = new Map();
  if (ctx.kind === "skill" || ctx.kind === "more") {
    const f = mathFindSkill(ch, ctx.sid);
    if (!f) return;
    const tpls = mathTpls(f.skill);
    if (!tpls.length) { toast("Det finns inga uppgifter till den här färdigheten än – försök igen om en stund"); return; }
    queue = mathPick(tpls, ctx.kind === "more" ? 5 : 6, avoid);
    title = f.skill.title; tag = f.sec.title;
    // Nästa delkapitel förbereds i bakgrunden
    const si = ch.sections.indexOf(f.sec);
    if (ch.sections[si + 1]) mathPrefetch(ch.id, ch.sections[si + 1].id);
  } else if (ctx.kind === "test" || ctx.kind === "final") {
    const pool = ctx.kind === "test" ? [ch.sections.find(s => s.id === ctx.secId)] : ch.sections;
    const per = [];
    for (const sec of pool) for (const k of sec.skills) { const tp = mathTpls(k); if (tp.length) per.push({ k, tp }); }
    if (!per.length) { toast("Det finns inga uppgifter här än – öva på delkapitlen först"); return; }
    const want = ctx.kind === "test" ? Math.min(10, Math.max(6, per.length * 2)) : Math.min(12, Math.max(8, per.length));
    // En uppgift från varje färdighet (svåra först i kapiteltestet), sedan fler från de svåraste
    const order = ctx.kind === "final" ? shuffle(per).sort((a, b) => "ECA".indexOf(mathLvl(a.k)) - "ECA".indexOf(mathLvl(b.k))) : per;
    for (let r = 0; queue.length < want && r < 4; r++) {
      for (const x of order) { if (queue.length >= want) break; queue.push(...mathPick(x.tp, 1, avoid)); }
    }
    if (ctx.kind === "test") queue = shuffle(queue);
    title = ctx.kind === "test" ? "Avsnittstest" : "Kapiteltest";
    tag = ctx.kind === "test" ? pool[0].title : ch.title;
  } else if (ctx.kind === "weak") {
    const weak = mathWeakTpls(ch);
    if (!weak.length) { toast("Inget svårt att öva på just nu 🎉"); return; }
    queue = mathPick(weak, Math.min(8, Math.max(4, weak.length * 2)), avoid);
    title = "Det svåra"; tag = ch.title;
  }
  if (!queue.length) { toast("Kunde inte skapa uppgifter – försök igen"); return; }
  mathPlay({ ...ctx, queue, title, tag });
}

// ---------- Formelskrivaren ----------
const mqCoarse = () => matchMedia("(pointer: coarse)").matches;
function mathPadOn() { const v = load("app.mathPad", "auto"); return v === "on" || (v === "auto" && mqCoarse()); }
// host = där skrivrutan ska vara. opts.onEnter = Enter trycktes, opts.onChange
function mathField(host, opts = {}) {
  const st = mqNew();
  const box = el("div", "mq");
  const disp = el("div", "mq-disp");
  const ta = document.createElement("textarea");
  ta.className = "mq-ta";
  for (const [k, v] of [["autocapitalize", "off"], ["autocomplete", "off"], ["autocorrect", "off"], ["spellcheck", "false"], ["aria-label", opts.label || "Ditt svar"], ["rows", "1"]]) ta.setAttribute(k, v);
  const SENT = "​";
  ta.value = SENT;
  box.append(disp, ta);
  host.append(box);
  let ids = new Map(), rows = new Map(), focused = false, disabled = false;
  const undo = [];
  const snap = () => { undo.push(mlTex(st.root)); if (undo.length > 60) undo.shift(); };
  function draw() {
    ids = new Map();
    disp.innerHTML = mlHtml(st.root, { cur: focused && !disabled ? st.cur : null, ids, ph: true });
    rows = new Map([...ids].map(([r, id]) => [String(id), r]));
    disp.setAttribute("aria-label", mqIsEmpty(st) ? "Tomt svar" : mlPlain(st.root));
    box.classList.toggle("empty", mqIsEmpty(st));
    const c = disp.querySelector(".mcur");
    if (c) { const br = box.getBoundingClientRect(), cr = c.getBoundingClientRect(); if (cr.right > br.right - 8) disp.scrollLeft += cr.right - br.right + 24; else if (cr.left < br.left + 8) disp.scrollLeft -= br.left - cr.left + 24; }
    opts.onChange?.();
  }
  function resetTa() { ta.value = SENT; try { ta.setSelectionRange(1, 1); } catch { /* inget */ } }
  function focus() {
    if (disabled) return;
    ta.inputMode = mathPadOn() && !box.classList.contains("abc") ? "none" : "text";
    if (document.activeElement !== ta) ta.focus({ preventScroll: true });
    focused = true; box.classList.add("focus"); draw();
  }
  ta.addEventListener("focus", () => { focused = true; box.classList.add("focus"); resetTa(); draw(); });
  ta.addEventListener("blur", () => { focused = false; box.classList.remove("focus"); box.classList.remove("abc"); draw(); });
  ta.addEventListener("keydown", e => {
    if (disabled) return;
    const k = e.key;
    const act = { ArrowLeft: mqLeft, ArrowRight: mqRight, ArrowUp: mqUp, ArrowDown: mqDown, Home: mqHome, End: mqEnd }[k];
    if (act) { e.preventDefault(); act(st); draw(); return; }
    if (k === "Backspace") { e.preventDefault(); snap(); mqBack(st); draw(); return; }
    if (k === "Delete") { e.preventDefault(); snap(); mqDel(st); draw(); return; }
    if (k === "Enter") { e.preventDefault(); e.stopPropagation(); opts.onEnter?.(); return; }
    if (k === "Tab") { if (mqExit(st)) { e.preventDefault(); draw(); } return; }
    if (k === "Escape") { ta.blur(); return; }
    if ((e.ctrlKey || e.metaKey) && k.toLowerCase() === "z") { e.preventDefault(); api.undo(); return; }
    if ((e.ctrlKey || e.metaKey) && k.toLowerCase() === "a") { e.preventDefault(); return; }
  });
  ta.addEventListener("beforeinput", e => {
    if (disabled) { e.preventDefault(); return; }
    // Mobiltangentbord skickar sudd som "deleteContentBackward" i stället för en tangent
    if (e.inputType === "deleteContentBackward") { e.preventDefault(); snap(); mqBack(st); draw(); resetTa(); }
  });
  const flush = () => {
    const v = ta.value.replace(/​/g, "");
    resetTa();
    if (!v || disabled) return;
    snap();
    for (const ch of v) { if (ch === "\n") { opts.onEnter?.(); continue; } mqType(st, ch); }
    draw();
  };
  ta.addEventListener("input", e => { if (e.isComposing) return; flush(); });
  ta.addEventListener("compositionend", flush);
  ta.addEventListener("paste", e => {
    const t = e.clipboardData?.getData("text");
    if (!t || disabled) return;
    e.preventDefault(); snap(); mqPaste(st, t); draw();
  });
  disp.addEventListener("pointerdown", e => {
    if (disabled) return;
    e.preventDefault();
    const t = e.target.closest("[data-r]");
    if (t && rows.has(t.dataset.r)) {
      const row = rows.get(t.dataset.r);
      let i = Number(t.dataset.i) || 0;
      if (!t.classList.contains("mph")) { const r = t.getBoundingClientRect(); if (e.clientX > r.left + r.width / 2) i++; }
      st.cur = { row, i: Math.min(i, row.n.length) };
    } else if (!t) st.cur = { row: st.root, i: e.clientX < disp.getBoundingClientRect().left + 20 ? 0 : st.root.n.length };
    focus();
  });
  box.addEventListener("pointerdown", e => { if (e.target === box) { e.preventDefault(); focus(); } });
  const api = {
    st, box, ta,
    focus, draw,
    get row() { return st.root; },
    isEmpty: () => mqIsEmpty(st),
    tex: () => mlTex(st.root),
    // Knappsatsen
    key(k) {
      if (disabled) return;
      snap();
      if (k === "left") mqLeft(st); else if (k === "right") mqRight(st); else if (k === "up") mqUp(st); else if (k === "down") mqDown(st);
      else if (k === "back") mqBack(st); else if (k === "frac") mqFrac(st); else if (k === "pow") mqWrap(st, "sup"); else if (k === "sq") { mqInsert(st, [{ t: "sup", a: mRow([{ t: "c", v: "2" }]) }]); }
      else if (k === "sqrt") mqWrap(st, "sqrt"); else if (k === "root") mqWrap(st, "root"); else if (k === "sub") mqWrap(st, "sub");
      else if (k === "abs") { mqInsert(st, [{ t: "c", v: "|" }, { t: "c", v: "|" }]); st.cur.i--; }
      else if (k === "paren") { mqInsert(st, [{ t: "c", v: "(" }, { t: "c", v: ")" }]); st.cur.i--; }
      else if (k === "eller") mqInsert(st, [{ t: "text", v: " eller " }]);
      else if (k === "clear") mqClear(st);
      else if (/^fn:/.test(k)) { mqInsert(st, [...k.slice(3)].map(v => ({ t: "c", v }))); mqInsert(st, [{ t: "c", v: "(" }, { t: "c", v: ")" }]); st.cur.i--; }
      else if (k.startsWith("t:")) mqType(st, k.slice(2));
      focused = true; box.classList.add("focus");
      draw();
    },
    set(text) { snap(); mqClear(st); if (text) mqPaste(st, text); draw(); },
    undo() { if (!undo.length) return; const t = undo.pop(); mqClear(st); if (t) mqPaste(st, t); draw(); },
    disable(on = true) { disabled = on; box.classList.toggle("off", on); if (on) ta.blur(); draw(); },
    abc() { box.classList.add("abc"); ta.inputMode = "text"; ta.blur(); setTimeout(() => ta.focus(), 30); }
  };
  draw();
  return api;
}
// Knappsatsen (mobil) – sidorna "123" och "f(x)"
const MK_MAIN = [
  [["x", "t:x"], ["y", "t:y"], ["(", "t:("], [")", "t:)"], ["◀", "left", "nav"], ["▶", "right", "nav"]],
  [["7", "t:7"], ["8", "t:8"], ["9", "t:9"], ["÷", "t:÷", "op", "Delat med"], ['<span class="mk-frac"><i></i><i></i></span>', "frac", "tool", "Bråk (eller skriv /)"], ["⌫", "back", "del"]],
  [["4", "t:4"], ["5", "t:5"], ["6", "t:6"], ["·", "t:*", "op"], ['x<sup class="mk-sq"></sup>', "pow", "tool", "Exponent (eller skriv ^)"], ["√", "sqrt", "tool", "Kvadratrot"]],
  [["1", "t:1"], ["2", "t:2"], ["3", "t:3"], ["−", "t:-", "op"], ["x²", "sq", "tool", "Upphöjt till 2"], ["π", "t:π", "tool"]],
  [["0", "t:0"], [",", "t:,"], ["=", "t:=", "op"], ["+", "t:+", "op"], ["±", "t:±", "tool"], ["f(x)", "page:fn", "page"]]
];
const MK_FN = [
  [["a", "t:a"], ["b", "t:b"], ["c", "t:c"], ["n", "t:n"], ["◀", "left", "nav"], ["▶", "right", "nav"]],
  [["<", "t:<", "op"], [">", "t:>", "op"], ["≤", "t:≤", "op"], ["≥", "t:≥", "op"], ["≠", "t:≠", "op"], ["⌫", "back", "del"]],
  [['x<sub class="mk-sq"></sub>', "sub", "tool", "Index (eller skriv _)"], ['<sup>n</sup>√', "root", "tool", "n:te roten"], ["|x|", "abs", "tool", "Absolutbelopp"], ["°", "t:°", "tool"], ["%", "t:%", "tool"], ["( )", "paren", "tool"]],
  [["sin", "fn:sin", "fn"], ["cos", "fn:cos", "fn"], ["tan", "fn:tan", "fn"], ["ln", "fn:ln", "fn"], ["lg", "fn:lg", "fn"], ["e", "t:e"]],
  [["123", "page:main", "page"], ["eller", "eller", "tool"], [";", "t:;"], ["k", "t:k"], ["t", "t:t"], ["ABC", "abc", "page", "Skriv med vanliga tangentbordet"]]
];
function mathKeypad(host, field) {
  const pad = el("div", "mk");
  let page = "main";
  function draw() {
    pad.innerHTML = "";
    for (const row of page === "main" ? MK_MAIN : MK_FN) {
      for (const [lab, k, cls, tip] of row) {
        const b = el("button", "mk-k" + (cls ? " " + cls : "")); b.type = "button"; b.tabIndex = -1;
        b.innerHTML = `<span class="mk-l">${lab}</span>`;
        if (tip) b.title = tip;
        b.setAttribute("aria-label", tip || b.textContent);
        let rep = null, repT = null;
        const stop = () => { clearTimeout(repT); clearInterval(rep); };
        b.addEventListener("pointerdown", e => {
          e.preventDefault();
          if (k.startsWith("page:")) { page = k.slice(5); draw(); return; }
          if (k === "abc") { field.abc(); return; }
          field.key(k);
          if (typeof navigator.vibrate === "function" && mqCoarse()) try { navigator.vibrate(6); } catch { /* inget */ }
          if (k === "back" || k === "left" || k === "right") { repT = setTimeout(() => { rep = setInterval(() => field.key(k), 70); }, 420); }
        });
        b.addEventListener("pointerup", stop); b.addEventListener("pointerleave", stop); b.addEventListener("pointercancel", stop);
        // Tangentbord/skärmläsare: Enter på knappen
        b.addEventListener("click", e => { if (e.detail === 0) { if (k.startsWith("page:")) { page = k.slice(5); draw(); } else if (k === "abc") field.abc(); else field.key(k); } });
        pad.append(b);
      }
    }
  }
  draw();
  host.append(pad);
  return pad;
}
// Verktygsraden på datorn (en rad med det vanligaste)
function mathToolbar(host, field, onPad) {
  const bar = el("div", "mtb");
  const items = [['<span class="mk-frac"><i></i><i></i></span>', "frac", "Bråk (/)"], ['x<sup class="mk-sq"></sup>', "pow", "Exponent (^)"], ["x²", "sq", "Upphöjt till 2"], ["√", "sqrt", "Kvadratrot (sqrt)"],
    ['<sup>n</sup>√', "root", "n:te roten"], ["π", "t:π", "Pi (pi)"], ["·", "t:*", "Gånger (*)"], ["±", "t:±", "Plus/minus (+-)"],
    ["≤", "t:≤", "Mindre än eller lika med (<=)"], ["≥", "t:≥", "Större än eller lika med (>=)"], ["|x|", "abs", "Absolutbelopp"], ["°", "t:°", "Grader"]];
  for (const [lab, k, tip] of items) {
    const b = el("button", "mtb-b"); b.type = "button"; b.tabIndex = -1; b.innerHTML = `<span class="mk-l">${lab}</span>`; b.title = tip; b.setAttribute("aria-label", tip);
    b.addEventListener("pointerdown", e => { e.preventDefault(); field.key(k); field.focus(); });
    b.addEventListener("click", e => { if (e.detail === 0) field.key(k); });
    bar.append(b);
  }
  const help = el("button", "mtb-b help", "?"); help.type = "button"; help.title = "Kortkommandon";
  help.onclick = () => mathShortcutHelp();
  const pad = el("button", "mtb-b pad", "⌨︎ Knappsats"); pad.type = "button"; pad.title = "Visa knappsatsen";
  pad.onclick = onPad;
  bar.append(help, pad);
  host.append(bar);
  return bar;
}
function mathShortcutHelp() {
  const bg = el("div", "cdlg-bg");
  const d = el("div", "cdlg mhelp");
  d.innerHTML = `<div class="cdlg-icon">⌨️</div><h3>Skriva matte med tangentbordet</h3>
    <table class="mhelp-t"><tbody>
    <tr><td><kbd>/</kbd></td><td>bråk – det du skrev innan hamnar ovanför strecket</td></tr>
    <tr><td><kbd>^</kbd></td><td>exponent, t.ex. <kbd>x^2</kbd></td></tr>
    <tr><td><kbd>_</kbd></td><td>index, t.ex. <kbd>x_1</kbd></td></tr>
    <tr><td><kbd>sqrt</kbd></td><td>kvadratrot</td></tr>
    <tr><td><kbd>*</kbd></td><td>gånger (·)</td></tr>
    <tr><td><kbd>pi</kbd></td><td>π</td></tr>
    <tr><td><kbd>&lt;=</kbd> <kbd>&gt;=</kbd> <kbd>!=</kbd> <kbd>+-</kbd></td><td>≤ ≥ ≠ ±</td></tr>
    <tr><td><kbd>→</kbd> <kbd>Tab</kbd></td><td>hoppa ut ur bråket/exponenten</td></tr>
    <tr><td><kbd>↑</kbd> <kbd>↓</kbd></td><td>mellan täljare och nämnare</td></tr>
    <tr><td><kbd>Enter</kbd></td><td>kontrollera svaret</td></tr>
    </tbody></table>
    <p class="muted small">Skriver du <kbd>+</kbd> eller <kbd>−</kbd> efter en exponent eller i en nämnare hoppar du ut automatiskt, som när man skriver på en rad: <kbd>x^2+1</kbd>, <kbd>1/2+1/3</kbd>. Parenteser direkt efter <kbd>/</kbd> eller <kbd>^</kbd> försvinner: <kbd>1/(x+1)</kbd>.</p>`;
  const ok = el("button", "adv-btn big", "OK"); ok.type = "button"; ok.onclick = () => bg.remove();
  d.append(ok); bg.append(d); document.body.append(bg);
  requestAnimationFrame(() => bg.classList.add("show"));
  bg.onclick = e => { if (e.target === bg) bg.remove(); };
}

// ---------- Rita svaret ----------
function mathInkPad(host, { onText, onClose, task }) {
  const wrap = el("div", "mink");
  const cv = document.createElement("canvas"); cv.className = "mink-cv";
  cv.setAttribute("aria-label", "Rita ditt svar här");
  const hint = el("div", "mink-hint", "Skriv svaret med fingret eller pennan");
  const tools = el("div", "mink-tools");
  const mk = (t, cls, tip) => { const b = el("button", "mink-b " + cls, t); b.type = "button"; if (tip) b.title = tip; tools.append(b); return b; };
  const bUndo = mk("↶", "undo", "Ångra"), bClear = mk("🗑", "clear", "Sudda allt"), bGo = mk("✨ Tolka", "go", "Låt AI:n läsa det du skrev"), bKb = mk("⌨︎", "kb", "Skriv i stället");
  wrap.append(cv, hint, tools);
  host.append(wrap);
  const strokes = [];
  let cur = null, busy = false;
  const ctx = cv.getContext("2d");
  function size() {
    const r = wrap.getBoundingClientRect(), dpr = Math.min(3, devicePixelRatio || 1);
    const h = parseFloat(wrap.style.getPropertyValue("--mink-h")) || 200;
    cv.width = Math.max(10, Math.round(r.width * dpr)); cv.height = Math.round(h * dpr);
    cv.style.height = h + "px";
    redraw();
  }
  function line(c, pts, w, color) {
    if (!pts.length) return;
    c.strokeStyle = color; c.lineWidth = w; c.lineCap = "round"; c.lineJoin = "round";
    c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
    if (pts.length === 1) c.lineTo(pts[0][0] + 0.1, pts[0][1]);
    for (let i = 1; i < pts.length - 1; i++) { const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2; c.quadraticCurveTo(pts[i][0], pts[i][1], mx, my); }
    if (pts.length > 1) c.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]);
    c.stroke();
  }
  function redraw() {
    const dpr = cv.width / Math.max(1, cv.clientWidth || 1);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const color = getComputedStyle(wrap).getPropertyValue("--ink").trim() || "#222";
    for (const s of strokes) line(ctx, s, 3.2, color);
    wrap.classList.toggle("has-ink", strokes.length > 0);
    bGo.disabled = !strokes.length || busy; bUndo.disabled = !strokes.length || busy; bClear.disabled = !strokes.length || busy;
  }
  const pt = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  cv.addEventListener("pointerdown", e => {
    if (busy) return;
    e.preventDefault();
    try { cv.setPointerCapture(e.pointerId); } catch { /* inget */ }
    cur = [pt(e)]; strokes.push(cur); redraw();
  });
  cv.addEventListener("pointermove", e => {
    if (!cur) return;
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    for (const ev of evs) cur.push(pt(ev));
    redraw();
  });
  const end = () => { cur = null; };
  cv.addEventListener("pointerup", end); cv.addEventListener("pointercancel", end);
  bUndo.onclick = () => { strokes.pop(); redraw(); };
  bClear.onclick = () => { strokes.length = 0; redraw(); };
  bKb.onclick = () => onClose?.();
  // Bilden som skickas: svart på vitt, beskuren runt det du ritat
  function image() {
    const all = strokes.flat();
    let x0 = Math.min(...all.map(p => p[0])), y0 = Math.min(...all.map(p => p[1])), x1 = Math.max(...all.map(p => p[0])), y1 = Math.max(...all.map(p => p[1]));
    const pad = 18; x0 -= pad; y0 -= pad; x1 += pad; y1 += pad;
    const w = x1 - x0, h = y1 - y0, sc = Math.min(2, 900 / w, 400 / h);
    const off = document.createElement("canvas");
    off.width = Math.max(40, Math.round(w * sc)); off.height = Math.max(40, Math.round(h * sc));
    const c = off.getContext("2d");
    c.fillStyle = "#fff"; c.fillRect(0, 0, off.width, off.height);
    c.setTransform(sc, 0, 0, sc, -x0 * sc, -y0 * sc);
    for (const s of strokes) line(c, s, 3.2, "#000");
    return off.toDataURL("image/png");
  }
  bGo.onclick = async () => {
    if (!strokes.length || busy) return;
    if (!aiEnabled()) { aiStop("Handskriften läses av AI:n – logga in eller koppla AI under ⚙", "Handskrift"); return; }
    busy = true; redraw();
    bGo.textContent = "⏳ Läser …"; wrap.classList.add("busy");
    try {
      const r = await mathAi("mathInk", { image: image(), task: task || "" }, 40000);
      if (!r.latex) { toast(`${mName()} kunde inte läsa det – skriv lite större och tydligare`); return; }
      onText?.(r.latex, r.sure);
    } catch (e) { toast("⚠ " + e.message); }
    finally { busy = false; if (alive(bGo)) { bGo.textContent = "✨ Tolka"; wrap.classList.remove("busy"); redraw(); } }
  };
  new ResizeObserver(() => size()).observe(wrap);
  size();
  return { wrap, clear: () => { strokes.length = 0; redraw(); },
    setHeight: h => { if (Math.abs((parseFloat(wrap.style.getPropertyValue("--mink-h")) || 200) - h) > 2) { wrap.style.setProperty("--mink-h", h + "px"); size(); } } };
}

// ---------- Spela: en omgång uppgifter ----------
let mathLive = null;
function mathPlay(run) {
  const ch0 = mathChapter(run.chId);
  if (!ch0) return;
  const isTest = run.kind === "test" || run.kind === "final";
  titleEl.textContent = run.title;
  render("tpl-math-play", "math-play");
  document.body.classList.add("adv-lesson", "adv-bg");
  const root = $(".mp");
  goBack = () => mathQuit(); reopen = null;
  const q = s => root.querySelector(s);
  const bar = q("#mpBar"), body = q("#mpBody"), tagEl = q("#mpTag"), qEl = q("#mpQ"), hintsEl = q("#mpHints"), ans = q("#mpAnswer");
  const sheet = q("#mpSheet"), keys = q("#mpKeys"), checkBtn = q("#mpCheck"), hintBtn = q("#mpHint"), dkBtn = q("#mpDk"), foot = q(".mp-footer");
  const queue = run.queue.map(x => ({ ...x, tries: 0 }));
  const total = queue.length;
  const t0 = Date.now();
  let done = 0, firstWrong = 0, combo = typeof comboLoad === "function" ? comboLoad() : 0, xp = 0, coins = 0, cur = null, inst = null, field = null, checked = false, hintsUsed = 0, mcSel = null, ink = null;
  if (typeof comboCarry === "function") comboCarry(combo);   // kombon från förra övningen fortsätter
  const log = [];          // { tid, sid, q, given, correct, ok, first, hints }
  mathLive = { run, log };
  hintBtn.classList.toggle("hidden", isTest);
  q("#mpQuit").onclick = () => mathQuit();
  // ⚡ Rätta direkt (flerval rättas när man trycker) och ⏩ Gå vidare automatiskt – samma som i Inställningar
  const tAuto = el("button", "adv-toggle mp-top-b", "⚡"), tNext = el("button", "adv-toggle mp-top-b", "⏩");
  tAuto.type = tNext.type = "button";
  tAuto.setAttribute("aria-label", "Rätta direkt av/på"); tNext.setAttribute("aria-label", "Gå vidare automatiskt av/på");
  const drawAuto = () => {
    tAuto.classList.toggle("off", !autoCheckOn()); tAuto.title = autoCheckOn() ? "Rätta direkt: på – flerval rättas när du trycker på ett svar" : "Rätta direkt: av";
    tNext.classList.toggle("off", !autoNextOn()); tNext.title = autoNextOn() ? `Gå vidare automatiskt: på (${String(autoNextSec()).replace(".", ",")} s)` : "Gå vidare automatiskt: av";
  };
  tAuto.onclick = () => {
    save("app.autoCheck", autoCheckOn() ? "off" : "on"); drawAuto(); playClass(tAuto, "pop");
    toast(autoCheckOn() ? "⚡ Rätta direkt – tryck på ett svarsalternativ så rättas det på en gång" : "Rätta direkt av – välj och tryck på KONTROLLERA");
  };
  tNext.onclick = () => {
    save("app.autoNext", autoNextOn() ? "off" : "on"); drawAuto(); playClass(tNext, "pop");
    toast(autoNextOn() ? `⏩ Går vidare automatiskt efter ${String(autoNextSec()).replace(".", ",")} s – ändra tiden i Inställningar` : "Går inte vidare automatiskt – tryck på FORTSÄTT");
    if (checked && autoNextOn()) autoNext(checkBtn, { wrong: checkBtn.classList.contains("bad"), hold: sheet });
    else if (!autoNextOn()) autoNextStop();
  };
  drawAuto();
  q(".adv-top").append(tAuto, tNext);
  // Chatten och anteckningarna som små knappar uppe (knappsatsen tar platsen längst ner)
  for (const [sel, ic, tip] of [[".notes-fab", "📝", "Anteckningar"], [".chat-fab", "🦉", `Fråga ${mName()}`]]) {
    const b = el("button", "adv-toggle mp-top-b", ic); b.type = "button"; b.title = tip; b.setAttribute("aria-label", tip);
    b.onclick = () => document.querySelector(sel)?.click();
    q(".adv-top").append(b);
  }
  // Fotens höjd → utrymme längst ner
  new ResizeObserver(() => { root.style.setProperty("--mp-foot", foot.offsetHeight + "px"); document.body.style.setProperty("--mp-foot", foot.offsetHeight + "px"); }).observe(foot);
  function chNow() { return mathChapter(run.chId) || ch0; }
  // Liggande på mobil: ritytan till höger om frågan och så hög som det finns plats för
  function fitInk() {
    requestAnimationFrame(() => {
      if (!ink || !alive(ink.wrap)) return;
      const land = innerWidth > innerHeight && innerHeight < 560;
      if (!land) return ink.setHeight(innerHeight < 700 ? 190 : 230);
      const cv = ink.wrap.querySelector(".mink-cv"), tools = ink.wrap.querySelector(".mink-tools");
      const free = foot.getBoundingClientRect().top - cv.getBoundingClientRect().top - tools.offsetHeight - 14;
      ink.setHeight(Math.round(Math.max(110, Math.min(420, free))));
    });
  }
  const onResize = () => { if (!alive(root)) return removeEventListener("resize", onResize); fitInk(); };
  addEventListener("resize", onResize);
  function tplOf(tid) { return mathFindTpl(chNow(), tid); }
  function next() {
    autoNextStop();
    sheet.className = "adv-sheet"; sheet.innerHTML = "";
    checked = false; mcSel = null; hintsUsed = 0;
    checkBtn.textContent = "KONTROLLERA"; checkBtn.classList.remove("bad");
    if (!queue.length) return finish();
    cur = queue.shift();
    const f = tplOf(cur.tid);
    try { if (!f) throw new Error("mallen finns inte"); inst = mtInstance(f.t, cur.p); }
    catch (e) {
      // Trasig uppgift: hoppa över den (och räkna inte med den)
      console.warn("Matte: uppgiften kunde inte visas:", e.message);
      if (f) { mathUpdateChapter(run.chId, c => { const x = mathFindTpl(c, cur.tid); if (x) x.t.bad = true; }); }
      done++; return next();
    }
    cur.sec = f.sec; cur.skill = f.skill; cur.t = f.t;
    show();
    if (mathLive) { mathLive.inst = inst; mathLive.field = field; }
  }
  function show() {
    const lv = mathLvl(cur.skill);
    tagEl.innerHTML = "";
    tagEl.append(el("span", "mm-lv lv-" + lv, lv), el("span", "", `${cur.sec.title} · ${cur.skill.title}`));
    if (cur.retry) tagEl.append(el("span", "adv-retry", "NYA TAL – FÖRSÖK IGEN"));
    qEl.innerHTML = mlTextHtml(inst.q);
    hintsEl.innerHTML = "";
    hintBtn.disabled = !inst.hints.length || isTest;
    hintBtn.textContent = inst.hints.length && !isTest ? `💡 Ledtråd (${inst.hints.length})` : "💡 Ledtråd";
    ans.innerHTML = ""; keys.innerHTML = ""; ink = null; field = null;
    root.classList.remove("inking");
    if (inst.kind === "mc") {
      const box = el("div", "mp-mc");
      inst.options.forEach((o, i) => {
        const b = el("button", "adv-opt mp-opt"); b.type = "button";
        b.innerHTML = `<span class="adv-opt-key">${i + 1}</span><span class="mp-opt-tx">${mlTextHtml(o)}</span>`;
        b.style.setProperty("--i", i);
        b.onclick = () => {
          if (checked) return;
          mcSel = i; box.querySelectorAll(".mp-opt").forEach(x => x.classList.toggle("sel", x === b)); checkBtn.disabled = false;
          if (autoCheckOn()) check();   // ⚡ Rätta direkt
        };
        box.append(b);
      });
      ans.append(box);
      checkBtn.disabled = true;
      foot.classList.remove("has-pad");
    } else {
      const head = el("div", "mp-ans-head");
      const lab = el("span", "mp-ans-lab", inst.kind === "eq" ? `Svar (${inst.v} = …)` : inst.kind === "ineq" ? `Svar (t.ex. ${inst.v} > 3)` : inst.kind === "sys" ? "Svar (x = …, y = …)" : inst.kind === "expr" ? "Svar (uttryck)" : "Svar" + (inst.unit ? ` (${inst.unit})` : ""));
      const draw = el("button", "mp-draw", "✍️ Rita"); draw.type = "button"; draw.title = "Rita svaret med fingret eller pennan";
      head.append(lab, draw);
      ans.append(head);
      const fh = el("div", "mp-field");
      ans.append(fh);
      field = mathField(fh, { onEnter: () => checkBtn.click(), onChange: () => { if (!checked) checkBtn.disabled = field ? field.isEmpty() : true; } });
      checkBtn.disabled = true;
      const pad = () => {
        keys.innerHTML = "";
        if (mathPadOn()) { mathKeypad(keys, field); foot.classList.add("has-pad"); }
        else { mathToolbar(keys, field, () => { save("app.mathPad", "on"); pad(); field.focus(); }); foot.classList.remove("has-pad"); }
        if (mathPadOn()) {
          const hide = el("button", "mk-hide", "▾ Dölj knappsatsen"); hide.type = "button";
          hide.onclick = () => { save("app.mathPad", "off"); pad(); };
          keys.prepend(hide);
        }
      };
      pad();
      // Ritläget: en på/av-knapp. Är det på stannar ritytan kvar mellan uppgifterna tills du stänger av det.
      const openInk = () => {
        keys.classList.add("hidden"); draw.textContent = "⌨︎ Skriv"; draw.classList.add("on");
        draw.title = "Stäng av ritläget och skriv med tangenterna";
        root.classList.add("inking");
        ink = mathInkPad(ans, {
          task: mlPlainText(inst.q),
          onText: (tex, sure) => {
            field.set(tex);
            if (!checked) checkBtn.disabled = field.isEmpty();
            ink?.clear();
            toast(sure ? "✓ Kolla att det blev rätt och tryck KONTROLLERA" : `🤔 ${mName()} var lite osäker – kolla svaret`);
            playClass(field.box, "pop");
          },
          onClose: () => setInk(false)
        });
        fitInk();
      };
      const closeInk = () => {
        ink?.wrap.remove(); ink = null;
        keys.classList.remove("hidden"); draw.textContent = "✍️ Rita"; draw.classList.remove("on");
        draw.title = "Rita svaret med fingret eller pennan";
        root.classList.remove("inking");
      };
      const setInk = on => { save("app.mathInk", on ? "on" : "off"); if (on) { if (!ink) openInk(); } else { closeInk(); field.focus(); } };
      draw.onclick = () => setInk(!ink);
      if (mathInkOn()) openInk();
      else if (!mqCoarse()) setTimeout(() => field?.focus(), 60); else field.focus();
    }
    bar.style.width = Math.round(100 * done / total) + "%";
    dkBtn.classList.remove("hidden");
    playClass(body, "adv-slide");
  }
  function given() {
    if (inst.kind === "mc") return mcSel === null ? "" : inst.options[mcSel];
    return field ? "$" + field.tex() + "$" : "";
  }
  function check(giveUp = false) {
    if (checked) return;
    let r;
    if (giveUp) r = { ok: false };
    else if (inst.kind === "mc") { if (mcSel === null) return; r = mCheck(inst, mcSel); }
    else {
      if (!field || field.isEmpty()) { toast("Skriv ett svar först"); field?.focus(); return; }
      r = mCheck(inst, field.row);
      if (r.err) {
        // Gick inte att läsa – det räknas inte som fel
        sheet.className = "adv-sheet show info"; sheet.innerHTML = "";
        sheet.append(el("div", "adv-sheet-head", "🤔 " + r.err));
        playClass(field.box, "shake");
        setTimeout(() => { if (!checked && alive(sheet)) sheet.className = "adv-sheet"; }, 3200);
        field.focus();
        return;
      }
    }
    checked = true;
    const first = !cur.retry && cur.tries === 0;
    cur.tries++;
    field?.disable(true);
    dkBtn.classList.add("hidden");
    // Statistik per mall
    const p = mathProg();
    const ts = p.t[cur.tid] = p.t[cur.tid] || { n: 0, w: 0 };
    ts.n++; if (!r.ok) ts.w = (ts.w || 0) + 1; ts.lw = r.ok ? 0 : 1; ts.at = Date.now();
    if (r.ok) p.solved = (p.solved || 0) + 1;
    mathProgSave(p);
    // XP – mer för matte än för ett kort, mindre med ledtrådar eller om uppgiften kom tillbaka
    combo = r.ok ? combo + 1 : (typeof perkShield === "function" && perkShield(combo) ? combo : 0);
    if (typeof comboSave === "function") comboSave(combo);
    const [t5, t10] = typeof cosComboT === "function" ? cosComboT() : [5, 10];
    const mult = r.ok ? (cur.retry ? 1 : hintsUsed ? 2 : 3) + (combo >= t10 ? 2 : combo >= t5 ? 1 : 0) : 1;
    const res = awardPractice("m:" + cur.tid, r.ok, 0, { mult, mode: "math", isCard: false, noBox: true, combo });
    if (res) { xp += res.gained; coins += res.coins || 0; showXP(res, checkBtn); }
    if (r.ok) announceAch(addTotal("mathOk"));
    const cb = q("#combo");
    if (cb) { if (combo >= 2) { cb.classList.remove("hidden"); cb.textContent = `🔥 ${combo} i rad`; playClass(cb, "pop"); } else cb.classList.add("hidden"); }
    log.push({ tid: cur.tid, sid: cur.skill.id, lv: mathLvl(cur.skill), q: inst.q, given: giveUp ? "" : given(), correct: inst.ansTex ? `$${inst.ansTex}$` : inst.ansText || "", ok: r.ok, first, hints: hintsUsed });
    if (!r.ok && first) firstWrong++;
    // Facit och lösning
    sheet.className = "adv-sheet show " + (r.ok ? "ok" : "bad");
    sheet.innerHTML = "";
    const head = el("div", "adv-sheet-head");
    head.append(el("span", "adv-sheet-icon", r.ok ? "✓" : "✗"), el("b", "", r.ok ? phrPick("praise") : giveUp ? "Här är lösningen" : r.almost ? "Nästan!" : "Inte riktigt"));
    if (typeof mascotMini === "function") head.append(mascotMini(r.ok ? mPick(["happy", "love", "celebrate"]) : r.almost ? "think" : mPick(["sad", "shock"])));
    sheet.append(head);
    if (r.msg) sheet.append(el("div", "adv-sheet-sub mp-msg", r.msg));
    if (!r.ok) {
      sheet.append(el("div", "adv-sheet-label", "Rätt svar:"));
      const c = el("div", "adv-sheet-text mp-correct"); c.innerHTML = inst.ansTex ? mlHtml(mlParse(inst.ansTex)) : mlTextHtml(inst.ansText || ""); sheet.append(c);
    }
    const tools = el("div", "mp-sheet-tools");
    if (inst.steps.length) {
      const sb = el("button", "mp-tool", "📖 Visa lösningen"); sb.type = "button";
      const steps = el("ol", "mp-steps hidden");
      for (const s of inst.steps) { const li = el("li"); li.innerHTML = mlTextHtml(s); steps.append(li); }
      sb.onclick = () => { steps.classList.toggle("hidden"); sb.textContent = steps.classList.contains("hidden") ? "📖 Visa lösningen" : "📖 Dölj lösningen"; };
      tools.append(sb);
      sheet.append(tools, steps);
      if (!r.ok) { steps.classList.remove("hidden"); sb.textContent = "📖 Dölj lösningen"; }
    } else sheet.append(tools);
    const ex = el("button", "mp-tool", `🦉 Fråga ${mName()}`); ex.type = "button";
    ex.onclick = () => mathExplain(inst, cur, giveUp ? "" : given(), r.ok);
    tools.append(ex);
    checkBtn.disabled = false;
    checkBtn.textContent = "FORTSÄTT";
    checkBtn.classList.toggle("bad", !r.ok);
    keys.classList.add("hidden");
    hintBtn.classList.add("hidden");
    if (r.ok) {
      done++;
      burst(qEl, ["✨", "⭐", "💫"], 8);
    } else {
      playClass(ans, "shake");
      // Samma sorts uppgift kommer tillbaka – med nya tal (i övningar, inte i test)
      if (!isTest && cur.tries < 3) {
        const params = mtDraw(cur.t, Math.random, new Set([mtKey(cur.p)]));
        if (params) queue.push({ tid: cur.tid, p: params, retry: true, tries: cur.tries });
        else done++;
      } else done++;
    }
    bar.style.width = Math.round(100 * done / total) + "%";
    if (r.ok) playClass(bar.parentElement, "pop");
    requestAnimationFrame(() => sheet.scrollIntoView?.({ block: "nearest" }));
    autoNext(checkBtn, { wrong: !r.ok, hold: sheet });   // ⏩ Gå vidare automatiskt
  }
  hintBtn.onclick = () => {
    if (checked || !inst || hintsUsed >= inst.hints.length) return;
    const h = el("div", "mp-hint");
    h.innerHTML = `<span class="mp-hint-n">💡 ${hintsUsed + 1}</span> ` + mlTextHtml(inst.hints[hintsUsed]);
    hintsEl.append(h);
    playClass(h, "pop-in");
    hintsUsed++;
    hintBtn.textContent = hintsUsed < inst.hints.length ? `💡 Ledtråd (${inst.hints.length - hintsUsed} kvar)` : "💡 Inga fler ledtrådar";
    hintBtn.disabled = hintsUsed >= inst.hints.length;
  };
  dkBtn.onclick = () => check(true);
  checkBtn.onclick = () => { if (checked) { keys.classList.remove("hidden"); hintBtn.classList.toggle("hidden", isTest); next(); } else check(); };
  document.onkeydown = e => {
    if (e.target.closest?.("textarea:not(.mq-ta), input, select, .chat-panel, .notes-panel")) return;
    if (e.target.classList?.contains("mq-ta")) return;   // formelskrivaren sköter Enter själv
    if (e.key === "Enter") { e.preventDefault(); if (!checkBtn.disabled) checkBtn.click(); }
    const n = Number(e.key);
    if (!checked && inst?.kind === "mc" && n >= 1 && n <= inst.options.length) root.querySelectorAll(".mp-opt")[n - 1]?.click();
  };
  next();

  function finish() {
    mathLive = null;
    const secs = Math.round((Date.now() - t0) / 1000);
    const firsts = log.filter(x => x.first);
    const right = firsts.filter(x => x.ok).length;
    const acc = firsts.length ? Math.round(100 * right / firsts.length) : 100;
    const p = mathProg();
    const nodeId = run.nodeId;
    let bonus = 0, passed = true, grade = null, newSkill = false;
    if (run.kind === "skill" || run.kind === "more") {
      const s = p.s[run.sid] = p.s[run.sid] || { n: 0 };
      s.n++; s.best = Math.max(s.best || 0, acc); s.last = acc; s.at = Date.now();
      s.stars = Math.max(s.stars || 0, acc >= 90 ? 3 : acc >= 70 ? 2 : 1);
      const key = "k:" + run.sid;
      newSkill = !p.nodes[key]?.done;
      p.nodes[key] = { done: true, ts: Date.now(), score: Math.max(acc, p.nodes[key]?.score || 0) };
      bonus = newSkill ? 10 : 5;
      if (acc === 100) bonus += 5;
    } else if (run.kind === "test" || run.kind === "final") {
      if (run.kind === "final") { grade = mathGrade(firsts); passed = grade !== "F"; } else passed = acc >= 75;
      const prev = p.nodes[nodeId];
      p.nodes[nodeId] = { done: !!prev?.done || passed, ts: Date.now(), score: Math.max(acc, prev?.score || 0) };
      if (grade) p.nodes[nodeId].grade = grade;
      bonus = passed ? (run.kind === "final" ? 40 : 25) : 5;
      if (passed && !prev?.done) announceAch(addTotal(run.kind === "final" ? "mathFinal" : "mathSec"));
    } else bonus = 5;
    mathProgSave(p);
    if (typeof earnCoins === "function") coins += earnCoins(Math.ceil(bonus / 2));
    addBonusXP(bonus);
    if (typeof mReconcile === "function") coins += mReconcile();
    xp += bonus;
    if (total >= 5 && firstWrong === 0) announceAch(addTotal("perfect"));
    // Fel → be AI:n om nya uppgifter som tränar just det (i bakgrunden)
    const misses = log.filter(x => x.first && !x.ok);
    let adaptP = null;
    if ((run.kind === "skill" || run.kind === "more") && misses.length >= 2 && aiEnabled()) adaptP = mathAdapt(run.chId, run.sid, misses);
    mathDone({ run, acc, secs, xp, coins, passed, grade, misses, adaptP, newSkill });
  }
}
// Uppskattat betyg i kapiteltestet: E-uppgifterna ger E, C-uppgifterna C och A-uppgifterna A
function mathGrade(firsts) {
  const by = lv => { const x = firsts.filter(y => y.lv === lv); return x.length ? x.filter(y => y.ok).length / x.length : null; };
  const e = by("E"), c = by("C"), a = by("A");
  const all = firsts.length ? firsts.filter(y => y.ok).length / firsts.length : 0;
  if ((e ?? all) < 0.6) return "F";
  if (c === null) return a !== null && a >= 0.5 ? "C" : "E";
  if (c < 0.3) return "E";
  if (c < 0.6) return "D";
  if (a === null || a < 0.25) return "C";
  if (a < 0.5) return "B";
  return "A";
}
// Avsluta mitt i: fråga först om du har svarat på något
async function mathQuit() {
  if (mathLive && mathLive.log.length) {
    const yes = await confirmDialog({ title: "Avsluta omgången?", text: "Det du har svarat räknas, men nivån blir inte klar.", ok: "Avsluta", icon: "✋" });
    if (!yes) return;
  }
  mathLive = null;
  mathBackToMap();
}
function mathBackToMap(justDone = null) {
  document.onkeydown = null;
  mathFromPager = false;
  // Startades omgången från kartan som egen vy: tillbaka dit. Annars: till kartan på startsidan.
  if (mathOrigin === "math-map" || typeof pgGo !== "function") { showMathMap({ justDone }); return; }
  mathJustDone = justDone;
  pgStart = "adv";
  showHome();
}
let mathJustDone = null;
// Fråga ugglan om uppgiften (i chatten)
function mathExplain(inst, cur, given, ok) {
  if (typeof chatUI === "undefined") return;
  const lines = [
    ok ? "Jag fick rätt på den här uppgiften, men vill förstå den bättre. Förklara steg för steg:" : "Jag förstår inte den här uppgiften. Förklara steg för steg hur man löser den:",
    "", inst.q, "",
    given ? `Mitt svar: ${given}` : "Jag visste inte hur jag skulle börja.",
    `Rätt svar: ${inst.ansTex ? `$${inst.ansTex}$` : inst.ansText || ""}`
  ];
  chatUI.newChat({ title: "🧮 " + (cur.skill?.title || "Matte"), text: lines.join("\n") });
}
// Nya mallar som tränar det du gjorde fel på
function mathAdapt(chId, sid, misses) {
  const ch = mathChapter(chId), f = mathFindSkill(ch, sid);
  if (!f) return null;
  const pr = mathAi("mathTemplates", {
    chapter: ch.title, section: { title: f.sec.title, summary: f.sec.summary || "" }, examples: f.sec.examples || "",
    skills: [{ id: f.skill.id, title: f.skill.title, desc: f.skill.desc || "", level: mathLvl(f.skill), example: f.skill.example || null }],
    mistakes: misses.slice(0, 6).map(m => ({ q: m.q, given: m.given || "(inget svar)", correct: m.correct })), count: 3
  }, 150000).then(r => {
    const { ok, bad } = mathCheckTemplates(r.templates, [f.skill]);
    if (bad.length) console.info("Matte: anpassade mallar som inte godkändes:", bad);
    mathUpdateChapter(chId, c => {
      const x = mathFindSkill(c, sid); if (!x) return;
      const tp = x.skill.templates = x.skill.templates || [];
      for (const t of ok) { t.adaptive = Date.now(); tp.push(t); }
      // Högst 6 anpassade mallar per färdighet – de äldsta tas bort
      const ad = tp.filter(t => t.adaptive).sort((a, b) => a.adaptive - b.adaptive);
      while (ad.length > 6) { const old = ad.shift(); tp.splice(tp.indexOf(old), 1); }
      if (r.insight) x.skill.insight = r.insight;
    });
    return { n: ok.length, insight: r.insight || "" };
  });
  pr.catch(e => console.info("Matte: kunde inte anpassa:", e.message));
  return pr;
}
function mlPlainText(s) { return String(s || "").replace(/\$([^$]*)\$/g, (m, x) => mlPlain(mlParse(x))).replace(/\*\*/g, ""); }

// ---------- Klart! ----------
function mathDone(o) {
  const { run } = o;
  render("tpl-adv-done", "math-done");
  document.body.classList.add("adv-lesson", "adv-bg");
  goBack = () => mathBackToMap(); reopen = goBack;
  const fig = $("#advDoneFig");
  const isTest = run.kind === "test" || run.kind === "final";
  if (typeof mascotEl === "function") fig.replaceChildren(mascotEl(o.passed ? (o.acc >= 90 ? "celebrate" : "proud") : "think", "done-owl"));
  else fig.textContent = o.passed ? "🎉" : "💪";
  $("#advDoneTitle").textContent = run.kind === "final" ? (o.passed ? "Kapiteltestet är klart!" : "Bra försök!")
    : run.kind === "test" ? (o.passed ? "Avsnittet är klart! 🏆" : "Inte riktigt än")
    : o.acc === 100 ? "Felfritt!" : run.kind === "weak" ? "Bra kämpat!" : "Färdigheten är klar!";
  $("#advDoneSub").textContent = isTest && !o.passed
    ? (run.kind === "test" ? `Du fick ${o.acc} % rätt – det behövs 75 %. Öva på det svåra och försök igen.` : `Du fick ${o.acc} % rätt. Öva mer på E-uppgifterna och försök igen.`)
    : `${run.tag} · ${run.title}`;
  playClass(fig, "bounce-in");
  if (o.passed) setTimeout(() => burst(fig, ["🎉", "⭐", "✨", "🎊", "💛"], 22), 250);
  if (o.passed) sfx("complete", (o.acc || 0) / 100); else sfx("fail");
  const tiles = [["TOTAL XP", o.xp, "⚡", "xp"], ["RÄTT FÖRSTA GÅNGEN", o.acc + " %", "🎯", "acc"], ["TID", `${Math.floor(o.secs / 60)}:${String(o.secs % 60).padStart(2, "0")}`, "⏱", "time"]];
  if (o.coins) tiles.push(["MYNT", o.coins, "🪙", "coins"]);
  const box = $("#advDoneStats");
  tiles.forEach(([lab, val, icon, cls], i) => {
    const d = el("div", "adv-done-tile " + cls);
    d.style.setProperty("--i", i);
    const v = el("b", "", "");
    d.append(el("small", "", lab), el("span", "adv-done-icon", icon), v);
    box.append(d);
    if (typeof val === "number") countUp(v, val); else v.textContent = val;
  });
  const extra = el("div", "mdone");
  box.after(extra);
  if (o.grade) {
    const g = el("div", "mdone-grade g-" + o.grade);
    g.append(el("small", "", "UPPSKATTAT BETYG"), el("b", "", o.grade), el("span", "muted small", "Bygger på vilka E-, C- och A-uppgifter du klarade. Ett riktigt prov kan se annorlunda ut."));
    extra.append(g);
  }
  // Anpassade uppgifter
  if (o.adaptP) {
    const a = el("div", "mdone-adapt busy");
    a.append(el("span", "mdone-adapt-ic", "🦉"), el("span", "mdone-adapt-tx", `${mName()} gör nya uppgifter som tränar på det du missade …`));
    extra.append(a);
    o.adaptP.then(r => {
      if (!alive(a)) return;
      a.classList.remove("busy");
      a.querySelector(".mdone-adapt-tx").textContent = r.n ? `${r.n} ${r.n === 1 ? "ny uppgift är klar – den kommer" : "nya uppgifter är klara – de kommer"} när du tränar igen.` + (r.insight ? ` ${r.insight}` : "") : "Inga nya uppgifter den här gången – du får fler varianter av samma när du tränar igen.";
      if (r.n) playClass(a, "pop");
    }).catch(() => { if (alive(a)) { a.classList.remove("busy"); a.querySelector(".mdone-adapt-tx").textContent = "Kunde inte göra nya uppgifter just nu – du får nya tal i samma uppgifter i stället."; } });
  }
  // Det du missade
  if (o.misses.length) {
    const m = el("div", "mdone-miss");
    m.append(el("b", "", `Det här blev fel (${o.misses.length})`));
    for (const x of o.misses.slice(0, 6)) {
      const r = el("div", "mdone-row");
      const qx = el("div", "mdone-q"); qx.innerHTML = mlTextHtml(x.q);
      const a = el("div", "mdone-a"); a.innerHTML = `<span class="bad-tx">Ditt svar:</span> ${x.given ? mlTextHtml(x.given) : "–"} · <span class="good-tx">Rätt:</span> ${mlTextHtml(x.correct)}`;
      r.append(qx, a);
      m.append(r);
    }
    extra.append(m);
  }
  const btn = $("#advDoneBtn");
  btn.textContent = "FORTSÄTT";
  btn.onclick = () => mathBackToMap(run.nodeId || null);
  if (run.kind === "skill" || run.kind === "more" || (isTest && !o.passed)) {
    const again = el("button", "btn mdone-again", run.kind === "skill" || run.kind === "more" ? "🔁 Träna mer på det här" : "🔁 Försök igen"); again.type = "button";
    again.onclick = async () => {
      if (o.adaptP) { again.disabled = true; again.textContent = "⏳ Väntar på nya uppgifter …"; try { await o.adaptP; } catch { /* kör ändå */ } }
      mathStart(run.kind === "skill" || run.kind === "more" ? { kind: "more", chId: run.chId, sid: run.sid, nodeId: run.nodeId } : { kind: run.kind, chId: run.chId, secId: run.secId, nodeId: run.nodeId });
    };
    btn.parentElement.prepend(again);
  }
  document.onkeydown = e => { if (e.key === "Enter" && !e.target.closest("textarea, input")) { e.preventDefault(); btn.click(); } };
}

// ---------- Chatten skriver matte ----------
{
  const prevMd = chatMarkdown;
  chatMarkdown = function (text) {
    if (!isMath() || !/\$[^$]+\$/.test(String(text))) return prevMd(text);
    const parts = [];
    const masked = String(text).replace(/\$\$([^$]+)\$\$|\$([^$\n]+)\$/g, (m, a, b) => { parts.push(mlHtml(mlParse(a || b))); return `\u0000${parts.length - 1}\u0000`; });
    return prevMd(masked).replace(/\u0000(\d+)\u0000/g, (m, i) => parts[Number(i)] || "");
  };
}

// ---------- Start ----------
// app.js ritade startsidan innan den här filen laddades – rita om den för matte
if (isMath()) {
  applyConfigUI();
  if (currentView === "home") showHome();
}
