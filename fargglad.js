"use strict";
// =====================================================================
//  🌈 Färgglad startsida (Inställningar → Tema → Startsida → Färgglad)
//  Bläckfisken frågar "Vad vill du göra idag?": en stor Öva-knapp, dina favoriter och fyra val
//  (Lägga till ord, Plugga till prov, Spela och tävla, Andra funktioner) som öppnar korta listor.
//  Allt kan stjärnmarkeras – även övningarna i Öva-menyn – och hamnar då under "Dina favoriter".
//  Lila topprad och ljuslila bakgrund i hela appen. Sparas i "app.homeTpl" = "farg" och "app.favs".
//  Övningarna inne i Öva ser ut som vanligt (bara stjärnorna är nya). Ämnen med matte behåller sin startsida.
// =====================================================================
homeTpl = function () { const v = load("app.homeTpl", "classic"); return v === "widgets" || v === "farg" ? v : "classic"; };
function fgOn() { return homeTpl() === "farg"; }
function fgApplyRoot() { document.documentElement.dataset.home = homeTpl(); }
fgApplyRoot();

// ---------- Favoriter ----------
function fgFavs() { const f = load("app.favs", null); return Array.isArray(f) ? f.filter(x => x && x.id) : []; }
function fgIsFav(id) { return fgFavs().some(f => f.id === id); }
function fgToggleFav(item) {
  let f = fgFavs();
  const had = f.some(x => x.id === item.id);
  f = had ? f.filter(x => x.id !== item.id) : [...f, { id: item.id, name: item.name, icon: item.icon || "⭐" }];
  save("app.favs", f.slice(-24));
  toast(had ? `☆ ${item.name} är inte längre favorit` : `⭐ ${item.name} ligger nu under Dina favoriter`);
  if (typeof sfx === "function") sfx("tap");
  return !had;
}
const FG_STAR = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l2.8 5.8 6.2.9-4.5 4.4 1 6.3L12 17.5 6.5 20.4l1-6.3L3 9.7l6.2-.9z"/></svg>`;
// En stjärnknapp. onDone körs efter bytet (t.ex. för att rita om)
function fgStar(item, onDone, tag = "button") {
  const s = el(tag, "fg-star" + (fgIsFav(item.id) ? " on" : ""));
  s.innerHTML = FG_STAR;
  if (tag === "button") s.type = "button";
  else { s.setAttribute("role", "button"); s.tabIndex = 0; }
  const label = () => s.setAttribute("aria-label", fgIsFav(item.id) ? `Ta bort ${item.name} från favoriter` : `Stjärnmarkera ${item.name}`);
  label();
  const act = e => { e.preventDefault(); e.stopPropagation(); const on = fgToggleFav(item); s.classList.toggle("on", on); playClass(s, "pop"); label(); onDone?.(); };
  s.addEventListener("click", act);
  s.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") act(e); });
  s.addEventListener("pointerdown", e => e.stopPropagation());
  return s;
}

// ---------- Funktionerna ----------
const FG_TXT = sel => (view.querySelector(sel)?.textContent || "").trim();
const FG_FN = {
  mycards: { name: "Mina kort", icon: "📝", c: "#e64980", d: () => FG_TXT("#myCardsInfo") || "Lägg till och redigera dina ord", run: () => showMyCards() },
  decks: { name: "Färdiga övningslekar", icon: "📚", c: "#15aabf", d: () => "Grundord, Spanska steg 3 …", show: () => typeof hasBuiltinDecks === "function" && hasBuiltinDecks(), run: () => fgOpen("decks") },
  kortlekar: { name: "Kortlekar", icon: "🗂️", c: "#fa5252", d: () => FG_TXT("#klHomeInfo") || "Dela upp korten i lekar", run: () => showKortlekar(showHome) },
  kalender: { name: "Kalender", icon: "📅", c: "#fd7e14", d: () => "Prov, uppgifter och provplanerare", run: () => showCalendar() },
  plan: { name: "Provplanering", icon: "🗓️", c: "#e8590c", d: () => { const ex = fgNextExam(); return ex ? `${ex.title || "Provet"} · ${untilText(daysUntil(ex.date))} – vad du ska göra varje dag` : "Lägg in ett prov i kalendern så gör appen en plan"; },
    show: () => typeof prpPanel === "function" && typeof upcomingExams === "function", run: () => fgOpenPlan() },
  exam: { name: "Provläge", icon: "📋", c: "#364fc7", d: () => "Testa dig som på ett riktigt prov", run: () => fgPractice("pm:exam") },
  adv: { name: "Äventyr", icon: "🗺️", c: "#7950f2", d: () => "Fortsätt där du var", run: () => showAdventure({ back: showHome }) },
  liga: { name: "Veckoligan", icon: "🏆", c: "#1e2a4a", d: () => FG_TXT(".lg-home small") || "Tävla varje vecka", show: () => typeof showLeague === "function", run: () => showLeague(showHome, "liga") },
  memory: { name: "Memory", icon: "🧠", c: "#d6336c", d: () => "Vänd två kort och hitta paren", run: () => fgPractice("pm:memory") },
  cardgame: { name: "Kasinot", icon: "🃏", c: "#1c7ed6", d: () => "Blackjack, Texas Hold'em, Högre eller lägre och kortspelet", show: () => typeof MODES !== "undefined" && MODES.some(m => m.id === "cardgame"), run: () => fgPractice("pm:cardgame") },
  ach: { name: "Märken och statistik", icon: "🏅", c: "#1c7ed6", d: () => "Nivå, XP, kort övade och dagar i rad", run: () => showAch() },
  time: { name: "Plugg-tid", icon: "⏱", c: "#0ca678", d: () => "Hur länge du har pluggat", run: () => fgOpen("time") },
  chest: { name: "Kistor", icon: "🎁", c: "#e8a400", d: () => { const n = typeof chPending === "function" ? chPending() : 0; return n ? `${n} ${n === 1 ? "kista" : "kistor"} att öppna` : "Samla XP för nästa kista"; },
    show: () => typeof chestInfo === "function", run: () => (typeof chPending === "function" && chPending() ? chestOpen() : chestInfo()) },
  mascot: { name: `${typeof mascotName === "function" ? mascotName() : "Bläckfiskens"}s prylar`, icon: "🐙", c: "#be4bdb", d: () => "Klä bläckfisken med det du har vunnit", show: () => typeof showMascot === "function", run: () => showMascot("inv") },
  cfg: { name: "Byt ämne eller språk", icon: "🔀", c: "#c0392b", d: () => `${cfg().name} · ${cards.length} kort`, run: () => openDrawer() },
  skin: { name: "Tema", icon: "🎨", c: "#ae3ec9", d: () => "Färger, knappar och startsida", show: () => typeof showSkin === "function", run: () => { reopen = showHome; showSkin(); } },
  settings: { name: "Inställningar", icon: "⚙️", c: "#495057", d: () => "Dagsmål, röst, mörkt läge …", run: () => showSettings() },
  update: { name: "Uppdatera appen", icon: "🔄", c: "#12b886", d: () => "Hämta senaste versionen", run: () => forceUpdate() }
};
const FG_GROUPS = [
  { id: "words", name: "Lägga till ord", d: "Egna ord eller färdiga lekar", icon: "📝", c: "#e64980", sh: "#a61e4d", fns: ["mycards", "decks", "kortlekar"] },
  { id: "exam", name: "Plugga till prov", d: "Kalender, provplan och provläge", icon: "📅", c: "#f76707", sh: "#b9470a", fns: ["plan", "kalender", "exam"] },
  { id: "play", name: "Spela och tävla", d: "Äventyr, Veckoligan och spel", icon: "🏆", c: "#7950f2", sh: "#5235ab", fns: ["adv", "liga", "memory", "cardgame", "chest"] },
  { id: "other", name: "Andra funktioner", d: "Statistik, prylar, inställningar …", icon: "⚙️", c: "#1c7ed6", sh: "#1864ab", fns: ["ach", "time", "mascot", "cfg", "skin", "settings", "update"] }
];
// Närmaste provet (helst i ämnet du är i) och dess dag i kalendern, där provplaneraren ligger
function fgNextExam() {
  if (typeof upcomingExams !== "function") return null;
  const all = upcomingExams();
  return all.find(e => !e.cfg || e.cfg === activeId) || all[0] || null;
}
function fgOpenPlan() {
  const ex = fgNextExam();
  if (!ex) { toast("📅 Inget prov inlagt – tryck på provdagen i kalendern och lägg in det"); showCalendar(); return; }
  showCalendar(ex.date);
  setTimeout(() => {
    const p = view.querySelector(".prp");
    if (p) { p.scrollIntoView({ block: "start", behavior: typeof animOn === "function" && animOn() ? "smooth" : "auto" }); playClass(p, "pop"); }
  }, 120);
}
function fgFnOk(id) { const f = FG_FN[id]; return !!f && (!f.show || f.show()); }

// ---------- Knapparnas egna färger ----------
// Samma färg som knappen har på sin vanliga plats (Öva-menyn, klassiska startsidan). Mäts med osynliga kopior.
const FG_PROBE = {
  "pm:smart": `<button class="pm-smart"></button>`, "pm:adv": `<button class="pm-adventure"></button>`, "pm:exam": `<button class="pv-home pm-exam"></button>`,
  "fn:mycards": `<button class="mc3"></button>`, "fn:kortlekar": `<button class="kl-quick home-kl"></button>`, "fn:kalender": `<div class="home-plan"><button class="kd-btn plan-btn"></button></div>`,
  "fn:plan": `<div class="home-plan"><button class="kd-btn plan-btn"></button></div>`,
  "fn:adv": `<button class="pm-adventure home"></button>`, "fn:liga": `<button class="lg-home"></button>`, "fn:exam": `<button class="pv-home pm-exam"></button>`,
  "fn:memory": `<div class="pm-grid"><button class="pm-mode" data-mode="memory"></button></div>`,
  "fn:cardgame": `<div class="pm-grid"><button class="pm-mode" data-mode="cardgame"></button></div>`,
  "fn:ach": `<button class="sp-ach"></button>`
};
const fgColCache = new Map();
function fgRgbs(css) { return [...String(css).matchAll(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/g)].filter(m => m[4] === undefined || Number(m[4]) > .5).map(m => [+m[1], +m[2], +m[3]]); }
// → { bg, c, sh }: bakgrunden (ofta en gradient), en färg för kanter och skuggan under knappen
function fgOrigColor(id) {
  if (fgColCache.has(id)) return fgColCache.get(id);
  let html = FG_PROBE[id];
  if (!html && id.startsWith("pm:")) html = `<div class="pm-grid"><button class="pm-mode" data-mode="${id.slice(3).replace(/[^\w-]/g, "")}"></button></div>`;
  if (!html) return null;
  const box = el("section", "home fg-probe");
  box.setAttribute("aria-hidden", "true");
  box.innerHTML = html;
  document.body.append(box);
  const b = box.querySelector("button"), cs = getComputedStyle(b);
  const bg = cs.backgroundImage && cs.backgroundImage !== "none" ? cs.backgroundImage : cs.backgroundColor;
  const cols = fgRgbs(bg), shc = fgRgbs(cs.boxShadow);
  box.remove();
  let out = null;
  if (cols.length && (cols[0][0] + cols[0][1] + cols[0][2] < 700)) {   // vit/genomskinlig knapp → behåll temats färg
    const mid = cols[Math.floor(cols.length / 2)];
    const dark = shc.length ? shc[0] : mid.map(v => Math.round(v * .62));
    out = { bg, c: `rgb(${mid.join(",")})`, sh: `rgb(${dark.join(",")})` };
  }
  fgColCache.set(id, out);
  return out;
}
function fgPaint(b, id, fallback) {
  const o = fgOrigColor(id);
  b.style.setProperty("--fbg", o ? o.bg : fallback);
  b.style.setProperty("--fc", o ? o.c : fallback);
  b.style.setProperty("--fsh", o ? o.sh : `color-mix(in srgb, ${fallback} 62%, #000)`);
}

// Öppna en övning i Öva-menyn (för favoriter): via startsidans Öva-knapp, sedan rätt kort i menyn
const FG_PM_SEL = { "pm:smart": ".pm-smart", "pm:exam": "#pmExam" };
function fgPractice(id) {
  if (currentView !== "home") showHome();
  const go = view.querySelector("#btnHomePractice");
  if (!go) return;
  go.click();
  if (currentView !== "practice") return;   // t.ex. inga kort än
  const pick = () => {
    const b = view.querySelector(FG_PM_SEL[id] || `.pm-mode[data-mode="${id.slice(3)}"]`);
    if (!b) { toast("Den övningen finns inte för det här ämnet"); return; }
    if (b.disabled) { toast(b.querySelector("small")?.textContent || "Den övningen går inte just nu"); return; }
    b.click();
  };
  // Smart pluggande läggs in i menyn strax efter att den ritats
  if (view.querySelector(FG_PM_SEL[id] || `.pm-mode[data-mode="${id.slice(3)}"]`)) pick(); else setTimeout(pick, 60);
}
function fgRunFav(f) {
  if (f.id === "pm:adv") return FG_FN.adv.run();   // låg förut i Öva, finns nu bara på sin egen sida
  if (f.id.startsWith("pm:")) return fgPractice(f.id);
  if (f.id.startsWith("fn:")) { const k = f.id.slice(3); if (fgFnOk(k)) return FG_FN[k].run(); }
  if (f.id.startsWith("gr:")) return fgOpen(f.id.slice(3));
  toast("Den finns inte här just nu");
}

// ---------- Startsidan ----------
let fgPanel = null;   // öppen lista: null | "words" | "exam" | "play" | "other" | "decks" | "time"
function fgOpen(id) { fgPanel = id; if (currentView !== "home") showHome(); else fgRender(); view.scrollTop = 0; document.querySelector("main")?.scrollTo?.(0, 0); }
function fgClose() { fgPanel = ["decks", "time"].includes(fgPanel) ? (fgPanel === "decks" ? "words" : "other") : null; fgRender(); }
function fgRender() {
  const home = view.querySelector("section.home");
  if (!home) return;
  // Lånade delar (övningslekarna, plugg-tiden) tillbaka till startsidan innan den ritas om
  const old = home.querySelector(".fg-wrap");
  if (old) { old.querySelectorAll(".fg-borrow").forEach(x => { x.classList.remove("fg-borrow"); home.append(x); }); old.remove(); }
  const on = fgOn() && !(typeof isMath === "function" && isMath());
  home.classList.toggle("fg-on", on);
  if (!on) { home.querySelector(".fg-chest")?.remove(); fgChestHome(); return; }
  const wrap = el("div", "fg-wrap");
  if (fgPanel) fgDrawPanel(wrap, home); else { goBack = null; fgDrawMain(wrap); }
  const mascot = home.querySelector("#homeMascot");
  if (mascot) mascot.after(wrap); else home.prepend(wrap);
  fgChestSlot(home);
}
// ---------- Kistan: ligger fast uppe till höger på startsidan i stället för att sväva ----------
function fgChestSlot(home) {
  if (typeof chFabBuild !== "function") return;
  const fab = chFabBuild();
  let slot = home.querySelector(".fg-chest");
  if (!slot) { slot = el("div", "fg-chest"); home.prepend(slot); }
  if (fab.parentElement !== slot) {
    if (typeof fdClear === "function") fdClear(fab);
    slot.append(fab);
  }
  if (typeof chFabSync === "function") chFabSync();
}
function fgChestHome() {
  // Utanför startsidan (eller med ett annat tema) bor kistan i body som vanligt
  if (typeof chFab !== "undefined" && chFab && !chFab.isConnected) document.body.append(chFab);
  if (typeof chFab !== "undefined" && chFab && chFab.closest(".fg-chest") && !fgOn()) { document.body.append(chFab); if (typeof fdApplyAll === "function") fdApplyAll(); }
}
if (typeof fdSet === "function") {
  const realSet = fdSet;
  fdSet = function (elem, ...a) { if (elem?.closest?.(".fg-chest")) return; return realSet.call(this, elem, ...a); };
}
// Kistan på startsidan går inte att dra (ett tryck öppnar den som vanligt)
window.addEventListener("pointerdown", e => { if (e.target.closest?.(".fg-chest")) e.stopPropagation(); }, true);
function fgDrawMain(wrap) {
  // Små etiketter: nivå, dagsmål och dagar i rad
  const chips = el("div", "fg-chips");
  const lvl = levelFromXP(getXP()), G = goalInfo(), n = todayCount(), st = currentStreak();
  const chip = (cls, txt, fn, label) => { const b = el("button", "fg-chip " + cls, txt); b.type = "button"; b.title = label; b.onclick = fn; return b; };
  // Streaken: en låga, och tryck öppnar dagliga belöningar (samma meny som streak-rutan på klassiska startsidan)
  const fire = chip("fgc-fire" + (n ? "" : " cold"), "", () => (typeof dailyOpen === "function" ? dailyOpen() : showAch()), "Dagar i rad – tryck för dagliga belöningar");
  fire.innerHTML = `<svg class="fg-flame" viewBox="0 0 24 30" aria-hidden="true"><defs><linearGradient id="fgFl" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#e8590c"/><stop offset=".55" stop-color="#fd7e14"/><stop offset="1" stop-color="#ffd43b"/></linearGradient></defs>`
    + `<path class="fg-fl-out" d="M12 29C5.6 29 2 24.6 2 19.4c0-5.3 3.6-8.1 5.4-12.2.4 2.6 1.6 4.3 3.1 5.2C10.6 7.3 13 3.3 16.6 1c-.6 4.3.9 6.8 2.8 9.4C21 12.6 22 15.3 22 19c0 5.8-4 10-10 10z" fill="url(#fgFl)"/>`
    + `<path class="fg-fl-in" d="M12 28c-3.3 0-5.6-2.3-5.6-5.4 0-3 2.1-4.6 3.3-7 .3 1.6 1 2.6 2 3.1.2-2.4 1.4-4.4 3.2-5.6-.3 2.4.5 3.8 1.6 5.3.9 1.3 1.4 2.6 1.4 4.3 0 3.2-2.4 5.3-5.9 5.3z" fill="#fff3bf"/></svg>`;
  fire.append(el("span", "", `${st} ${st === 1 ? "dag" : "dagar"} i rad`));
  if (typeof drCanClaim === "function" && drCanClaim()) { fire.classList.add("ready"); fire.append(el("span", "fg-dot")); }
  chips.append(
    chip("fgc-lvl", `Nivå ${lvl}`, () => showAch(), "Nivå och märken"),
    chip("fgc-goal" + (G.done ? " done" : ""), `${G.text} idag`, () => view.querySelector("#btnGoal")?.click(), "Dagsmål – tryck för att ändra"),
    fire);
  wrap.append(chips);
  // Den stora Öva-knappen
  const ova = el("button", "fg-ova"); ova.type = "button";
  ova.innerHTML = `<span class="fg-ova-ic" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5l11 7-11 7z" fill="currentColor"/></svg></span><span class="fg-ova-tx"><b>Öva</b><small></small></span>`;
  ova.querySelector("small").textContent = FG_TXT("#homePracticeSub") || "Alla dina kort";
  ova.onclick = () => view.querySelector("#btnHomePractice")?.click();
  wrap.append(ova);
  // Dina favoriter
  const favs = fgFavs();
  if (favs.length) {
    const box = el("div", "fg-favs");
    const h = el("div", "fg-h"); h.innerHTML = FG_STAR; h.append(" Dina favoriter");
    const row = el("div", "fg-favrow");
    favs.forEach((f, i) => {
      const color = f.id.startsWith("fn:") ? FG_FN[f.id.slice(3)]?.c : f.id.startsWith("gr:") ? FG_GROUPS.find(g => g.id === f.id.slice(3))?.c : null;
      const b = el("button", "fg-fav"); b.type = "button";
      fgPaint(b, f.id, color || "#4c3fd1"); b.style.setProperty("--i", i);
      b.append(el("span", "fg-fav-ic", f.icon || "⭐"), el("span", "fg-fav-n", f.name));
      b.onclick = () => fgRunFav(f);
      row.append(b);
    });
    box.append(h, row);
    wrap.append(box);
  } else {
    const tip = el("p", "fg-tip"); tip.innerHTML = `Tryck på stjärnan ${FG_STAR} på det du använder mest – då hamnar det här, direkt under Öva.`;
    wrap.append(tip);
  }
  // De fyra valen
  FG_GROUPS.forEach((g, i) => {
    const item = { id: "gr:" + g.id, name: g.name, icon: g.icon };
    const card = el("div", "fg-choice-w");
    const b = el("button", "fg-choice"); b.type = "button";
    b.style.setProperty("--fc", g.c); b.style.setProperty("--fs", g.sh); b.style.setProperty("--i", i);
    b.innerHTML = `<span class="fg-ic" aria-hidden="true"></span><span class="fg-tx"><b></b><small></small></span>`;
    b.querySelector(".fg-ic").textContent = g.icon;
    b.querySelector("b").textContent = g.name;
    b.querySelector("small").textContent = g.d;
    b.onclick = () => fgOpen(g.id);
    card.append(b, fgStar(item, () => fgRender()));
    wrap.append(card);
  });
}
function fgDrawPanel(wrap, home) {
  const g = FG_GROUPS.find(x => x.id === fgPanel);
  const title = g ? g.name : FG_FN[fgPanel]?.name || "";
  goBack = fgClose;
  const head = el("div", "fg-phead");
  const back = el("button", "fg-back", "‹ Tillbaka"); back.type = "button"; back.onclick = fgClose;
  head.append(back, el("h2", "", title));
  wrap.append(head);
  if (g) {
    const list = el("div", "fg-list");
    g.fns.filter(fgFnOk).forEach((id, i) => {
      const f = FG_FN[id];
      const item = { id: "fn:" + id, name: f.name, icon: f.icon };
      const w = el("div", "fg-row-w");
      const b = el("button", "fg-row"); b.type = "button";
      fgPaint(b, "fn:" + id, f.c); b.style.setProperty("--i", i);
      b.innerHTML = `<span class="fg-ic" aria-hidden="true"></span><span class="fg-tx"><b></b><small></small></span>`;
      b.querySelector(".fg-ic").textContent = f.icon;
      b.querySelector("b").textContent = f.name;
      b.querySelector("small").textContent = f.d();
      b.onclick = () => f.run();
      w.append(b, fgStar(item));
      list.append(w);
    });
    wrap.append(list);
  } else if (fgPanel === "decks") {
    // Startsidans egna lista med övningslekar lånas hit
    for (const sel of ["#deckList"]) { const x = home.querySelector(sel); if (x) { x.classList.add("fg-borrow"); wrap.append(x); } }
  } else if (fgPanel === "time") {
    const x = home.querySelector("#homeTime"); if (x) { x.classList.add("fg-borrow"); wrap.append(x); }
  }
}

// ---------- Öva-menyn: stjärnor på varje övning ----------
function fgPmStars() {
  if (!fgOn() || currentView !== "practice") return;
  const add = (b, id, name, icon) => {
    if (!b || b.querySelector(":scope > .fg-star")) return;
    b.classList.add("fg-has-star");
    b.append(fgStar({ id, name, icon }, null, "span"));
  };
  add(view.querySelector(".pm-smart"), "pm:smart", "Smart pluggande", "🧠");
  add(view.querySelector("#pmExam"), "pm:exam", "Provläge", "📋");
  view.querySelectorAll(".pm-mode[data-mode]").forEach(b => {
    const id = "pm:" + b.dataset.mode, name = b.querySelector("b")?.textContent || b.dataset.mode;
    add(b, id, name, (b.querySelector(".pm-icon")?.textContent || "⭐").trim());
  });
}

// ---------- Välja startsida under Tema ----------
wgTplPicker = function () {
  const box = el("div", "tpl-box");
  box.append(el("h2", "", "Startsida"));
  const list = el("div", "tpl-list");
  const TPLS = [
    ["classic", "Klassisk", "Panelen med nivå, XP, räknare och dagsmål"],
    ["widgets", "Widgets", "Som hemskärmen på en mobil: aktivitetsringar, streak, nedräkning till provet, läxan och dagens ord. Dra för att flytta."],
    ["farg", "Färgglad", "Enkel att hitta i: en stor Öva-knapp, dina stjärnmärkta favoriter och fyra tydliga val. Lila topprad."]
  ];
  const draw = () => {
    list.replaceChildren();
    for (const [id, name, desc] of TPLS) {
      const b = el("button", "tpl-card skin-card skin-view" + (homeTpl() === id ? " on" : "")); b.type = "button";
      const prev = el("span", "tpl-prev " + id);
      if (id === "classic") prev.innerHTML = `<i class="c-panel"></i><i class="c-row"></i><i class="c-row"></i><i class="c-row short"></i>`;
      else if (id === "widgets") prev.innerHTML = `<i class="w-ring"></i><i class="w-s fire"></i><i class="w-s exam"></i><i class="w-m go"></i><i class="w-m word"></i>`;
      else prev.innerHTML = `<i class="f-top"></i><i class="f-ova"></i><i class="f-a"></i><i class="f-b"></i><i class="f-c"></i><i class="f-d"></i>`;
      const tx = el("span", "skin-tx"); tx.append(el("b", "", name), el("small", "", desc));
      b.append(prev, tx, el("span", "skin-check", homeTpl() === id ? "✓" : ""));
      b.onclick = () => {
        save("app.homeTpl", id);
        fgApplyRoot();
        fgChestHome();
        playClass(b, "pop");
        toast(id === "widgets" ? "📱 Startsidan visar nu widgets" : id === "farg" ? "🌈 Startsidan är nu färgglad" : "🏠 Startsidan är klassisk igen");
        draw();
      };
      list.append(b);
    }
  };
  draw();
  box.append(list);
  return box;
};

(function fgHooks() {
  const prev = typeof klViewChange === "function" ? klViewChange : null;
  window.klViewChange = function (name) {
    if (prev) prev(name);
    fgChestHome();
    if (name === "home") setTimeout(fgRender, 0);
    if (name === "practice") { setTimeout(fgPmStars, 0); setTimeout(fgPmStars, 150); }
  };
  // Inställningen kan ha kommit från ett annat konto/en annan enhet (synk)
  window.addEventListener("storage", e => { if (e.key && e.key.endsWith("app.homeTpl")) fgApplyRoot(); });
  setTimeout(() => { fgApplyRoot(); if (currentView === "home") fgRender(); }, 0);
})();
