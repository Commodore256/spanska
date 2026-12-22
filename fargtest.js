"use strict";
// =====================================================================
//  🧪 Färgglad Test – en kopia av Färgglad där vi provar sammanslagningar
//  (Inställningar → Tema → Startsida → Färgglad 🧪 Test, sparas som "app.homeTpl" = "fargtest")
//  Allt i den här filen gäller BARA i testet (tstOn()). Vanliga Färgglad, Klassisk och Widgets är som förut,
//  så det går att byta fram och tillbaka och jämföra. Favoriterna ("app.favs") delas med vanliga Färgglad.
//   1 + 7  Alla sätt att importera → Smart import ("Lägg in material"), även Fota och översätt
//   2      Kategorier → kortlekar: ett tryck gör om dem (säkerhetskopia först, går att ångra)
//   3 + 4  Öva-menyn i fyra grupper. Svårt läge blir ett val i Flashcards och Lyssna ett val i Skrivförhör.
//          Uttal finns bara som Uttalsträning (märket säger det också)
//   6      🔴 Svåra ord: allt om dina svåraste ord på ett ställe
//   8      Mina kort: verktygen ligger under ⋯
//   9      📈 Framsteg: nivå, dagsmål, streak, plugg-tid, märken och ligan i ett kort
//   11     Inställningarna för en övning sitter på övningen (⚙ i Öva-menyn) i stället för i Inställningar
//  Laddas sist. Bygger på fargglad.js, inbox.js, snap.js, decks.js och voice.js (allt skyddat med typeof).
//  När testet är klart: flytta in det som var bra i vanliga Färgglad och ta bort den här filen.
// =====================================================================
const TST_ID = "fargtest";
homeTpl = function () { const v = load("app.homeTpl", "classic"); return v === "widgets" || v === "farg" || v === TST_ID ? v : "classic"; };
fgOn = function () { const t = homeTpl(); return t === "farg" || t === TST_ID; };
function tstOn() { return homeTpl() === TST_ID; }
// Matte-konfigar har en egen startsida och egna övningar – där ändras ingenting
function tstLive() { return tstOn() && !(typeof isMath === "function" && isMath()); }
fgApplyRoot = function () {
  const t = homeTpl(), r = document.documentElement;
  r.dataset.home = t === TST_ID ? "farg" : t;   // samma utseende som Färgglad (lila topprad osv.)
  if (t === TST_ID) r.dataset.homeTest = "1"; else delete r.dataset.homeTest;
};
fgApplyRoot();

const TST_SPARK = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l2.2 6.8L21 11l-6.8 2.2L12 20l-2.2-6.8L3 11l6.8-2.2z" fill="currentColor"/></svg>`;
const TST_GEAR_SVG = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>`;
// Svåra ord: ett kort med en röd prick som pulserar
const TST_HARD_SVG = `<svg class="tsh-svg" viewBox="0 0 64 64" aria-hidden="true"><rect x="10" y="12" width="36" height="44" rx="7" fill="#ffe3e3" stroke="#a51d1d" stroke-width="3" transform="rotate(-8 28 34)"/><rect x="18" y="8" width="36" height="44" rx="7" fill="#fff" stroke="#a51d1d" stroke-width="3"/><path d="M25 22h18 M25 30h18 M25 38h11" stroke="#ffa8a8" stroke-width="3.4" stroke-linecap="round"/><circle class="tsh-pulse" cx="50" cy="12" r="9" fill="#fa5252" opacity=".35"/><circle cx="50" cy="12" r="7" fill="#e03131" stroke="#fff" stroke-width="2.4"/></svg>`;
const tstSfx = n => { if (typeof sfx === "function") sfx(n); };

// =====================================================================
//  Startsidan
// =====================================================================
// Nya funktioner i Färgglads listor (bara i testet)
Object.assign(FG_FN, {
  tsmart: { tst: true, name: "Smart import", icon: "✨", c: "#7048e8",
    d: () => isLanguage() ? "Foto, PDF, text, länk, boken eller Topp 1000 – Smart import gör kort av allt" : "Foto, PDF, text, länk eller presentation – Smart import gör kort av allt",
    show: () => tstOn() && typeof showInbox === "function", run: () => showInbox(true) },
  thard: { tst: true, name: "Svåra ord", icon: "🔴", c: "#e03131", d: () => tstHardText(), show: () => tstOn(), run: () => showTstHard(showHome) },
  tprogress: { tst: true, name: "Framsteg", icon: "📈", c: "#0ca678", d: () => "Nivå, dagsmål, streak, plugg-tid, märken och ligan", show: () => tstOn(), run: () => fgOpen("tprogress") }
});
// Vad som flyttas mellan Färgglads fyra val i testet
// Inga genvägar till sådant som redan har en egen meny: Provläge, Svåra ord, Äventyr, Memory och Kasinot finns i Öva,
// Provplaneringen i Kalendern, Provkoll i Mina kort (⋯) och Provläget, märken/plugg-tid/ligan i Framsteg, boken i Smart import.
// "Plugga till prov" blir bara Kalender och "Spela och tävla" försvinner (allt i den fanns redan på andra ställen).
const TST_FN_ADD = { words: ["tsmart"] };
const TST_FN_DROP = { words: ["book", "decks"], other: ["ach", "time"] };
const TST_GROUP_D = { words: "Smart import, Mina kort och kortlekar", other: "Prylar, ämne, tema och inställningar" };
const TST_GROUP_HIDE = ["exam", "play", "other"];   // "Andra funktioner": prylar, byt ämne, tema, inställningar och uppdatera har egna vägar (☰, ⚙, garderoben)
function tstFns(id, fns) {
  const add = TST_FN_ADD[id] || [], drop = TST_FN_DROP[id] || [];
  return [...add, ...fns.filter(f => !drop.includes(f) && !add.includes(f))];
}
// Favoriter som bara finns i testet syns inte i vanliga Färgglad (de sparas ändå)
let tstFavHide = false;
const tstRealFavs = fgFavs;
fgFavs = function () {
  const f = tstRealFavs();
  return tstFavHide ? f.filter(x => !(String(x.id).startsWith("fn:") && FG_FN[String(x.id).slice(3)]?.tst)) : f;
};

const tstRealMain = fgDrawMain;
fgDrawMain = function (wrap) {
  tstLigaFavFix();
  tstFavHide = !tstOn();
  try { tstRealMain(wrap); } finally { tstFavHide = false; }
  const home = view.querySelector("section.home");
  home?.classList.toggle("tst-on", tstOn());
  if (!tstOn()) return;
  // 9: ett Framsteg-kort i stället för etiketterna Nivå, Dagsmål och Dagar i rad
  const chips = wrap.querySelector(".fg-chips"), card = tstProgressCard();
  if (chips) chips.replaceWith(card); else wrap.prepend(card);
  // Veckoligan: en egen knapp under Öva (tills vi vet var den ska vara)
  const liga = tstLigaBtn();
  if (liga) wrap.querySelector(".fg-ova")?.after(liga);
  // Valen: Lägga till ord, Kalender och Andra funktioner (inga dubbletter)
  let words = null;
  wrap.querySelectorAll(".fg-choice").forEach(b => {
    const g = FG_GROUPS.find(x => x.name === b.querySelector("b")?.textContent);
    if (!g) return;
    if (TST_GROUP_HIDE.includes(g.id)) { b.closest(".fg-choice-w")?.remove(); return; }
    if (TST_GROUP_D[g.id]) b.querySelector("small").textContent = TST_GROUP_D[g.id];
    if (g.id === "words") words = b.closest(".fg-choice-w");
  });
  // Lägga till ord och Kalender: två höga rutor bredvid varandra (prototyp B, med rivkalendern från D)
  if (words) words.replaceWith(tstTiles());
  // Inga stjärnor/favoriter i testet (favoriterna sparas ändå och syns i vanliga Färgglad)
  wrap.querySelectorAll(".fg-favs, .fg-tip").forEach(x => x.remove());
  wrap.prepend(tstBanner());
};
const tstRealPanel = fgDrawPanel;
fgDrawPanel = function (wrap, home) {
  if (!tstOn()) return tstRealPanel(wrap, home);
  if (fgPanel === "tprogress") return tstProgressPanel(wrap, home);
  const g = FG_GROUPS.find(x => x.id === fgPanel);
  if (!g) return tstRealPanel(wrap, home);
  const keep = g.fns;
  g.fns = tstFns(g.id, keep);
  try { tstRealPanel(wrap, home); } finally { g.fns = keep; }
};
// Plugg-tiden öppnas från Framsteg – tillbaka dit
const tstRealClose = fgClose;
fgClose = function () {
  if (tstOn() && fgPanel === "time") { fgPanel = "tprogress"; fgRender(); return; }
  return tstRealClose();
};

// ---------- Testraden överst ----------
function tstBanner() {
  const b = el("div", "tst-banner");
  const ic = el("span", "tst-banner-ic", "🧪");
  const tx = el("span", "tst-banner-tx");
  tx.append(el("b", "", "Testversion"), el("small", "", "Här provar vi att slå ihop saker"));
  const what = el("button", "tst-banner-btn", "Vad är nytt?"); what.type = "button";
  what.onclick = () => { tstSfx("tap"); tstWhatsNew(); };
  b.append(ic, tx, what);
  return b;
}
function tstOpenPractice() {
  if (currentView !== "home") showHome();
  view.querySelector("#btnHomePractice")?.click();
}
const TST_NEWS = [
  ["🆕", "🗂️", "Alla mina kort och Smart import", "”Lägga till ord” har blivit två knappar. Alla mina kort har Mina ord överst och kortlekarna under – korten blandas aldrig, och sökrutan letar i allt.", () => showKortlekar(showHome)],
  ["1", "📥", "Alla importer → Smart import", "Mina ord och kortlekarna har en knapp: Smart import. Foto, PDF, text, boken och Topp 1000 finns där.", () => showMyCards()],
  ["2", "🗂️", "Kategorier → kortlekar", "Kategorierna blir kortlekar med ett tryck under Alla mina kort – med säkerhetskopia först, och det går att ångra.", () => showKortlekar(showHome)],
  ["3", "🧩", "Öva i fyra grupper", "Kort, Skriva, Prata och lyssna, Läsa. Svårt läge är ett val i Flashcards och Lyssna ett val i Skrivförhör.", tstOpenPractice],
  ["4", "🎤", "Ett Uttal", "Bara Uttalsträning finns kvar – den gamla Uttal-övningen var redan ersatt, nu säger märket det också.", tstOpenPractice],
  ["6", "🔴", "Svåra ord", "Överst i Öva: snabbrunda, öva alla, gör en kortlek eller se listan – allt om dina svåraste ord på ett ställe.", tstOpenPractice],
  ["7", "📷", "Fota och översätt i Smart import", "Knappen på startsidan är borta – den finns som en ruta i Smart import.", () => { if (typeof showInbox === "function") showInbox(true); }],
  ["8", "⋯", "Verktygen i Mina ord", "Markera, dubletter, städa, provkoll och papperskorgen ligger under ⋯ bredvid sökrutan.", () => showMyCards()],
  ["9", "📈", "Framsteg", "Nivå, dagsmål, streak, plugg-tid och märken i ett kort överst. Veckoligan har en egen knapp under Öva.", () => fgOpen("tprogress")],
  ["✂️", "🧭", "Inga dubbla genvägar", "Startsidan har bara Framsteg, Öva, Alla mina kort, Smart import och Kalender (med provplaneringen). Provläge, Svåra ord och spelen finns i Öva; inställningar, tema och byt ämne nås från ⚙ och ☰.", () => showHome()],
  ["⭐", "🚫", "Inga stjärnor", "Stjärnmarkeringarna och Dina favoriter är borta i testet. Dina favoriter finns kvar i vanliga Färgglad.", () => showHome()],
  ["11", "⚙️", "Inställningar på övningen", "Tryck ⚙ på Flashcards, Flerval, Skrivförhör eller Memory i Öva. De är borta från Inställningar.", tstOpenPractice]
];
function tstWhatsNew() {
  tstSheet({ icon: "🧪", title: "Vad är nytt i testet?", cls: "tst-news", done: null, build: (body, close) => {
    body.append(el("p", "tst-sh-lead", "Det här är en kopia av Färgglad. Allt nedanför gäller bara här – vanliga Färgglad är som förut."));
    const ul = el("ul", "tst-news-list");
    TST_NEWS.forEach(([no, ic, title, sub, go], i) => {
      const li = el("li", "tst-news-row"); li.style.setProperty("--i", i);
      const n = el("span", "tst-news-no", no);
      const tx = el("span", "tst-news-tx"); tx.append(el("b", "", `${ic} ${title}`), el("small", "", sub));
      const b = el("button", "tst-news-go", "Visa ›"); b.type = "button";
      b.onclick = () => { close(); tstSfx("tap"); setTimeout(go, 160); };
      li.append(n, tx, b); ul.append(li);
    });
    body.append(ul);
    const foot = el("div", "tst-news-foot");
    const back = el("button", "btn secondary", "🌈 Byt till vanliga Färgglad"); back.type = "button";
    back.onclick = () => { close(); tstLeave(); };
    const ok = el("button", "btn good", "Testa vidare"); ok.type = "button"; ok.onclick = close;
    foot.append(back, ok);
    body.append(foot);
  } });
}
function tstLeave() {
  save("app.homeTpl", "farg");
  fgPanel = null;
  fgApplyRoot();
  if (typeof fgChestHome === "function") fgChestHome();
  toast("🌈 Vanliga Färgglad – testet finns kvar under ⚙ Tema → Startsida");
  showHome();
}

// =====================================================================
//  9: 📈 Framsteg
// =====================================================================
function tstNums() {
  const xp = getXP(), lvl = levelFromXP(xp), lo = xpForLevel(lvl), hi = xpForLevel(lvl + 1);
  return {
    xp, lvl, left: hi - xp, pct: Math.max(0, Math.min(100, Math.round(100 * (xp - lo) / Math.max(1, hi - lo)))),
    G: goalInfo(), n: todayCount(), streak: currentStreak(),
    sec: typeof studySecToday === "function" ? studySecToday() : (getDays()[todayKey()]?.t || 0),
    claim: typeof drCanClaim === "function" && drCanClaim()
  };
}
const tstDur = s => typeof fmtDur === "function" ? fmtDur(s) : `${Math.round(s / 60)} min`;
const TST_FLAME = `<svg class="fg-flame" viewBox="0 0 24 30" aria-hidden="true"><path d="M12 29C5.6 29 2 24.6 2 19.4c0-5.3 3.6-8.1 5.4-12.2.4 2.6 1.6 4.3 3.1 5.2C10.6 7.3 13 3.3 16.6 1c-.6 4.3.9 6.8 2.8 9.4C21 12.6 22 15.3 22 19c0 5.8-4 10-10 10z" fill="#fd7e14"/><path d="M12 28c-3.3 0-5.6-2.3-5.6-5.4 0-3 2.1-4.6 3.3-7 .3 1.6 1 2.6 2 3.1.2-2.4 1.4-4.4 3.2-5.6-.3 2.4.5 3.8 1.6 5.3.9 1.3 1.4 2.6 1.4 4.3 0 3.2-2.4 5.3-5.9 5.3z" fill="#fff3bf"/></svg>`;
function tstRing(cls, pct) {
  const s = el("span", cls);
  s.innerHTML = `<svg viewBox="0 0 44 44" aria-hidden="true"><circle class="tst-ring-bg" cx="22" cy="22" r="18"/><circle class="tst-ring" cx="22" cy="22" r="18" pathLength="100" stroke-dasharray="0 100"/></svg><b></b>`;
  // Ringen fylls när kortet har ritats
  requestAnimationFrame(() => requestAnimationFrame(() => s.querySelector(".tst-ring")?.setAttribute("stroke-dasharray", `${pct} 100`)));
  return s;
}
function tstProgressCard() {
  const N = tstNums();
  const b = el("button", "tst-prog"); b.type = "button";
  b.setAttribute("aria-label", `Framsteg: nivå ${N.lvl}, dagsmål ${N.G.text}, ${N.streak} dagar i rad`);
  const stats = el("span", "tst-prog-stats");
  // Tre små rutor: ikon till vänster, siffran och en rad text under
  const pill = (cls, icon, val, label) => {
    const s = el("span", "tst-ps " + cls);
    const ic = el("i", "tst-ps-ic"); ic.innerHTML = icon;
    const v = el("span", "tst-ps-v"); v.append(el("b", "", val), el("small", "", label));
    s.append(ic, v);
    return s;
  };
  stats.append(
    pill("tps-goal" + (N.G.done ? " done" : ""), N.G.done ? "✅" : "🎯", N.G.text.replace(" min", ""), `${N.G.word} idag`),
    pill("tps-fire" + (N.n ? "" : " cold"), TST_FLAME, String(N.streak), N.streak === 1 ? "dag i rad" : "dagar i rad"),
    pill("tps-time", "⏱️", tstDur(N.sec), "idag"));
  b.append(tstLevelPath(N, true), stats);
  if (N.claim) { b.append(el("span", "fg-dot tst-prog-dot")); b.title = "Det finns en daglig belöning att hämta"; }
  b.onclick = () => { tstSfx("tap"); fgOpen("tprogress"); };
  return b;
}
// ---------- Lägga till ord och Kalender som två rutor ----------
const TST_MON = ["JAN", "FEB", "MAR", "APR", "MAJ", "JUN", "JUL", "AUG", "SEP", "OKT", "NOV", "DEC"];
const TST_DAY = ["SÖNDAG", "MÅNDAG", "TISDAG", "ONSDAG", "TORSDAG", "FREDAG", "LÖRDAG"];
function tstTiles() {
  const grid = el("div", "tst-tiles");
  // Kortleken: det senaste ordet du lade in står på det översta kortet
  const w = el("button", "tst-tile tst-words"); w.type = "button";
  const byNew = [...cards].filter(c => c.sv && c.es).sort((a, b) => (b.created || 0) - (a.created || 0));
  const last = byNew.find(c => c.es.length <= 11 && c.sv.length <= 14) || byNew[0];   // ett kort ord får plats på kortet
  const nDecks = typeof klDecks === "function" ? klDecks().filter(d => !d.parent).length : 0;
  const fan = el("span", "tst-fan"); fan.setAttribute("aria-hidden", "true");
  fan.append(el("i", "c1"), el("i", "c2"));
  const top = el("i", "c3");
  top.append(el("b", "", last ? last.es : (isLanguage() ? "hola" : "Begrepp")), el("span", "tst-fan-line"), el("small", "", last ? last.sv : (isLanguage() ? "hej" : "förklaring")));
  fan.append(top);
  const plus = el("span", "tst-plus", "+"); plus.setAttribute("aria-hidden", "true");
  w.append(fan, plus, el("b", "tst-tile-n", tstLive() ? "Alla mina kort" : "Lägga till ord"),
    el("small", "tst-tile-s", `${cards.length} kort` + (nDecks ? ` · ${nDecks} ${nDecks === 1 ? "kortlek" : "kortlekar"}` : "")));
  w.onclick = () => { tstSfx("tap"); if (tstLive()) showKortlekar(showHome); else fgOpen("words"); };
  // Kalendern: en rivkalender med dagens datum och nästa prov
  const k = el("button", "tst-tile tst-cal"); k.type = "button";
  const now = new Date();
  const pad = el("span", "tst-riv"); pad.setAttribute("aria-hidden", "true");
  pad.append(el("i", "r1"), el("i", "r2"), el("span", "tst-riv-m", TST_MON[now.getMonth()]), el("b", "tst-riv-d", String(now.getDate())), el("small", "tst-riv-w", TST_DAY[now.getDay()]));
  const ex = typeof fgNextExam === "function" ? fgNextExam() : null;
  const dd = ex && typeof daysUntil === "function" ? daysUntil(ex.date) : null;
  const chip = el("span", "tst-cal-chip" + (ex ? "" : " none"),
    ex ? (dd <= 0 ? "Prov idag!" : dd === 1 ? "Prov i morgon" : `Prov om ${dd} dagar`) : "Inga prov inlagda");
  if (ex) k.title = ex.title || "Prov";
  k.append(pad, chip, el("b", "tst-tile-n", "Kalender"));
  k.setAttribute("aria-label", `Kalender – ${chip.textContent}`);
  k.onclick = () => { tstSfx("tap"); if (typeof showCalendar === "function") showCalendar(); };
  if (!tstLive() || typeof showInbox !== "function") { grid.append(w, k); return grid; }
  // Alla mina kort + Smart import, och kalendern som en bred rad under
  plus.remove();
  // R11: strålar bakom ett kort i mitten, och antalet kort och kortlekar i två rosagrå brickor
  w.classList.add("rays"); fan.replaceChildren(top);
  const pills = el("span", "tst-pills"), num = n => n.toLocaleString("sv-SE");
  pills.append(el("span", "", `${num(cards.length)} kort`));
  const pd = nDecks ? el("span", "", `${num(nDecks)} ${nDecks === 1 ? "kortlek" : "kortlekar"}`) : null; if (pd) pills.append(pd);
  w.querySelector(".tst-tile-s").replaceWith(pills);
  // Får de inte plats bredvid varandra kortas "kortlekar" till "lekar"
  if (pd) requestAnimationFrame(() => { if (pills.scrollWidth > pills.clientWidth + 1) pd.textContent = `${num(nDecks)} ${nDecks === 1 ? "lek" : "lekar"}`; });
  const s = el("button", "tst-tile tst-smart"); s.type = "button";
  const orb = el("span", "tst-orb"); orb.setAttribute("aria-hidden", "true");
  orb.append(ibPortalEl("ib-portal sm"), ...["📷", "📄", "🔗", "✍️"].map((x, i) => el("i", "o" + (i + 1), x)));
  const wait = el("small", "tst-tile-s", "Foto, PDF, text, länk eller skriv själv");
  s.append(orb, el("b", "tst-tile-n", "Smart import"), wait);
  s.onclick = () => { tstSfx("tap"); tstOpenInbox(showHome); };
  if (typeof ibKorgLoad === "function") ibKorgLoad().then(() => { const n = IB.items.length; if (n && wait.isConnected) wait.textContent = `🧺 ${n} ${n === 1 ? "sak" : "saker"} väntar i korgen`; }).catch(() => {});
  k.classList.add("wide");
  const kt = el("span", "tst-cal-tx"); kt.append(k.querySelector(".tst-tile-n"), chip); k.append(kt, el("span", "tst-cal-go", "›"));
  grid.append(w, s, k);
  return grid;
}
// Veckoligan som en knapp på startsidan (samma utseende som på klassiska startsidan)
function tstLigaBtn() {
  if (typeof lgState !== "function" || typeof showLeague !== "function") return null;
  try {
    const st = lgState(), tb = lgTable(st), d = LG_DIVS[st.div], z = lgZone(tb.rank, st.div);
    const b = el("button", "lg-home tst-liga" + (z ? " z-" + z : "") + (st.div === LG_LAST ? " cosmic" : ""));
    b.type = "button";
    b.style.setProperty("--c1", d.c1); b.style.setProperty("--c2", d.c2);
    b.innerHTML = `<span class="lg-home-emb">${lgEmblem(st.div)}</span>
      <span class="lg-home-tx"><b>${d.league}</b><small>${lgOrd(tb.rank)} plats · ${tb.me.xp} XP · ${lgLeftShort(st.week)} kvar</small></span>
      ${z === "up" ? `<span class="lg-chip up">Upp!</span>` : z === "down" ? `<span class="lg-chip down">Farozon</span>` : ""}
      ${st.seen ? "" : `<span class="lg-chip new">NY</span>`}<span class="lg-home-go" aria-hidden="true">›</span>`;
    b.onclick = () => { tstSfx("tap"); showLeague(showHome); };
    return b;
  } catch (e) { console.warn("Veckoligan:", e); return null; }
}
// Ligans egen lgHome() tar bort första .lg-home på startsidan – låt den vara i fred och rita om vår knapp
if (typeof lgHome === "function") {
  const tstRealLgHome = lgHome;
  lgHome = function () {
    const mine = view.querySelector(".fg-wrap .tst-liga");
    if (mine) mine.classList.remove("lg-home");
    try { return tstRealLgHome.apply(this, arguments); }
    finally { if (mine) { mine.classList.add("lg-home"); const fresh = tstOn() ? tstLigaBtn() : null; if (fresh && mine.isConnected) { fresh.style.animation = "none"; mine.replaceWith(fresh); } } }
  };
}
// Veckoligan tas bort ur favoriterna en gång (den har en egen knapp i testet)
function tstLigaFavFix() {
  if (!tstOn() || load("app.tstLigaFav", 0)) return;
  save("app.tstLigaFav", 1);
  const f = tstRealFavs();
  if (f.some(x => x.id === "fn:liga")) save("app.favs", f.filter(x => x.id !== "fn:liga"));
}
// Nivåstigen (prototyp F): fyra nivåer på en slinga, din lyser och den gula linjen visar hur långt du har kommit
const TST_PATH = ["M18 70 C70 70 70 22 122 22", "M122 22 C174 22 174 70 226 70", "M226 70 C278 70 278 22 336 22"];
const TST_PATH_XY = [[18, 70], [122, 22], [226, 70], [336, 22]];
function tstLevelPath(N, small) {
  const from = Math.max(1, N.lvl - 2), at = N.lvl - from;   // nivå 1 och 2 ligger först, sedan är du alltid på tredje pricken
  const box = el("div", "tst-stig");
  // Lilla stigen (kortet på startsidan) är plattare
  const Y = y => small ? (y > 40 ? 48 : 18) : y;
  const PATH = TST_PATH.map(d => d.replace(/(\d+) (\d+)/g, (_, x, y) => `${x} ${Y(+y)}`)), XY = TST_PATH_XY.map(([x, y]) => [x, Y(y)]);
  const head = el("div", "tst-stig-h");
  head.append(el("b", "", `Nivå ${N.lvl}`), el("small", "", `${N.left} XP till nivå ${N.lvl + 1}`));
  const seg = PATH.map((d, i) => {
    const pct = i < at ? 100 : i === at ? N.pct : 0;
    return pct ? `<path class="tst-stig-on" d="${d}" pathLength="100" stroke-dasharray="${pct} 200"/>` : "";
  }).join("");
  const dots = XY.map(([x, y], i) => {
    const n = from + i, cls = i < at ? "done" : i === at ? "now" : "next", r = i === at ? 20 : 14;
    return `<g class="tst-stig-n ${cls}">${i === at ? `<circle class="tst-stig-glow" cx="${x}" cy="${y}" r="26"/>` : ""}<circle cx="${x}" cy="${y}" r="${r}"/><text x="${x}" y="${y}" dy=".36em" text-anchor="middle">${n}</text></g>`;
  }).join("");
  const map = el("div", "tst-stig-map");
  map.innerHTML = `<svg viewBox="${small ? "-10 -9 374 84" : "-10 -6 374 108"}" role="img" aria-label="Du är på nivå ${N.lvl} och har kommit ${N.pct} procent på väg mot nivå ${N.lvl + 1}">${PATH.map(d => `<path class="tst-stig-bg" d="${d}"/>`).join("")}${seg}${dots}</svg>`;
  if (small) { box.append(head, map); return box; }
  const foot = el("div", "tst-stig-f"); foot.append(el("span", "", "Rätt svar ger XP"), el("span", "tst-stig-go", "XP-graf ›"));
  box.append(head, map, foot);
  return box;
}
// Dagsmålet: kort ELLER minuter, med ett reglage. Returnerar false i de andra startsidorna när målet är kort (då används den gamla frågan).
function goalDialog(force) {
  if (!force && !tstOn() && goalUnit() !== "min") return false;
  const before = goalLabel();
  const U = { kort: { key: "app.goal", get: getGoal, max: 100, big: "kort", per: "kort om dagen" }, min: { key: "app.goalMin", get: getGoalMin, max: 120, big: "min", per: "minuter om dagen" } };
  tstSheet({ icon: "🎯", title: "Dagsmål", cls: "tst-goal", onClose: () => tstGoalClosed(before), build: body => {
    const seg = el("div", "tst-g-seg"); seg.setAttribute("role", "radiogroup"); seg.setAttribute("aria-label", "Vad målet räknas i");
    const val = el("div", "tst-g-val"), num = el("b"), per = el("small"); val.append(num, per);
    const rng = el("input", "tst-g-rng"); rng.type = "range"; rng.min = 5; rng.step = 5;
    const scale = el("div", "tst-g-scale"), hi = el("span"); scale.append(el("span", "", "5"), hi);
    const now = el("p", "tst-g-now");
    const paint = v => {
      num.textContent = v;
      rng.style.setProperty("--p", Math.max(0, Math.min(100, 100 * (v - 5) / (rng.max - 5))) + "%");
      const G = goalInfo();
      now.textContent = G.done ? "✅ Du har redan nått det idag" : `Idag: ${G.n} av ${G.goal} ${G.word}`;
    };
    const draw = () => {
      const id = goalUnit(), u = U[id], v = u.get();
      seg.querySelectorAll("button").forEach(b => { const on = b.dataset.u === id; b.classList.toggle("on", on); b.setAttribute("aria-checked", String(on)); });
      rng.max = Math.max(u.max, Math.ceil(v / 5) * 5); rng.value = v; rng.setAttribute("aria-label", `Mål: ${u.per}`);
      hi.textContent = rng.max; per.textContent = u.per;
      paint(v);
    };
    [["kort", "🃏", "Kort"], ["min", "⏱️", "Tid"]].forEach(([id, ic, name]) => {
      const b = el("button", "", `${ic} ${name}`); b.type = "button"; b.dataset.u = id; b.setAttribute("role", "radio");
      b.onclick = () => { if (goalUnit() === id) return; save("app.goalUnit", id); tstSfx("tap"); draw(); playClass(num, "pop"); };
      seg.append(b);
    });
    rng.oninput = () => { const v = Number(rng.value); save(U[goalUnit()].key, v); rng.setAttribute("aria-valuetext", `${v} ${U[goalUnit()].per}`); paint(v); };
    body.append(seg, val, rng, scale, now);
    draw();
  } });
  return true;
}
// XP-grafen (låg förut bland märkena) öppnas från nivårutan
function tstXpDialog() {
  tstSheet({ icon: "📈", title: "Din XP", cls: "tst-xp", done: null, build: body => {
    const card = document.getElementById("tpl-ach").content.querySelector(".ticker").cloneNode(true);
    card.querySelectorAll("[id]").forEach(x => x.removeAttribute("id"));
    body.append(card);
    let range = load("app.chartRange", "30");
    const chips = card.querySelectorAll(".tk-ranges .chip");
    const draw = () => { chips.forEach(c => c.classList.toggle("active", c.dataset.range === String(range))); drawDayChart(card, range, TK_XP); };
    chips.forEach(c => { c.onclick = () => { range = c.dataset.range; save("app.chartRange", range); draw(); }; });
    requestAnimationFrame(draw);   // diagrammet behöver veta hur brett det är
  } });
}
// Märken: bara siffrorna och märkena (graferna öppnas från nivårutan och plugg-tiden i Framsteg)
if (typeof showAch === "function") {
  const tstRealAch = showAch;
  showAch = function () {
    tstRealAch.apply(this, arguments);
    if (!tstLive() || currentView !== "ach") return;
    view.querySelectorAll('.ticker[data-chart="xp"], #achTime').forEach(x => x.remove());
    // Tydlig husknapp överst (följer med när man skrollar)
    const sec = view.querySelector("section.ach"), h2 = sec?.querySelector("h2");
    if (!h2) return;
    const head = el("div", "fg-phead tst-achhead"), b = el("button", "fg-back", "🏠 Tillbaka"); b.type = "button";
    b.onclick = () => { tstSfx("tap"); (goBack || showHome)(); };
    head.append(b, h2); sec.prepend(head);
  };
}
// Dagsmåls-rutans innehåll (ritas om för sig när målet ändras, så att resten av sidan står still)
function tstGoalFill(b) {
  const G = goalInfo();
  b.classList.toggle("is-full", G.done);
  b.setAttribute("aria-label", `Dagsmål: ${G.text} idag. Tryck för att ändra målet`);
  const row = el("span", "tst-b-row"); row.append(el("b", "", "Dagsmål"), el("b", "", G.text));
  const bar = el("span", "tst-b-bar"), fill = el("i"); fill.style.width = Math.round(100 * G.frac) + "%"; bar.append(fill);
  b.replaceChildren(row, bar, el("small", "", G.done ? "Klart för idag!" : "tryck för att ändra"));
}
function tstGoalClosed(before) {
  if (currentView !== "home" || goalLabel() === before) return;   // inget ändrat – rör inget
  const tile = view.querySelector(".tst-b.b-goal"), bubble = view.querySelector("#homeMascot .hm-bubble");
  if (!tile) { showHome(); return; }   // de andra startsidorna
  tstGoalFill(tile);
  if (bubble) bubble.textContent = homeMood()[1];
}
// Framsteg-sidan (prototyp H): rutor i olika storlekar. Rutor med kant nertill går att trycka på, platta rutor visar bara siffror.
function tstProgressPanel(wrap, home) {
  goBack = fgClose;
  const head = el("div", "fg-phead");
  const back = el("button", "fg-back", "‹ Tillbaka"); back.type = "button"; back.onclick = fgClose;
  head.append(back, el("h2", "", "📈 Framsteg"));
  const N = tstNums(), t = typeof getTotals === "function" ? getTotals() : {};
  const grid = el("div", "tst-bento");
  let k = 0;
  const tile = (cls, run, label) => {
    const b = el(run ? "button" : "div", "tst-b " + cls); b.style.setProperty("--i", k++);
    if (run) { b.type = "button"; b.setAttribute("aria-label", label); b.onclick = () => { tstSfx("tap"); run(); }; }
    grid.append(b);
    return b;
  };
  const pair = (big, small) => { const s = el("span", "tst-b-tx"); s.append(el("b", "", big), el("small", "", small)); return s; };
  // Nivån
  tile("b-lvl", () => tstXpDialog(), `Nivå ${N.lvl}, ${N.left} XP till nivå ${N.lvl + 1}. Tryck för XP-grafen`).append(tstLevelPath(N));
  // Streaken
  const best = Math.max(t.bestStreak || 0, N.streak);
  const fire = tile("b-fire" + (N.n ? "" : " cold"));
  fire.innerHTML = TST_FLAME;
  const num = el("b", "", "0");
  fire.append(num, el("span", "", N.streak === 1 ? "dag i rad" : "dagar i rad"), el("small", "", N.n || !N.streak ? `bästa: ${best}` : "Öva idag för att behålla den"));
  if (typeof countUp === "function") countUp(num, N.streak); else num.textContent = N.streak;
  // Dagsmålet
  const goal = tile("b-goal", () => goalDialog(true), "Dagsmål");
  tstGoalFill(goal);
  // Belöningen
  if (typeof dailyOpen === "function") {
    const g = tile("b-gift" + (N.claim ? " ready" : ""), () => dailyOpen(), N.claim ? "Belöning: öppna" : "Dagliga belöningar");
    g.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="9" width="18" height="12" rx="2" class="gf"/><path d="M3 13h18M12 9v12"/><path d="M12 9c-2-4-6-4-6-1.5S10 9 12 9zm0 0c2-4 6-4 6-1.5S14 9 12 9z"/></svg>`;
    g.append(pair("Belöning", N.claim ? "Öppna!" : N.n ? "Hämtad idag" : "Öva för att få den"));
    if (N.claim) g.append(el("span", "fg-dot"));
  }
  // Plugg-tiden med de senaste sju dagarna
  const days = getDays(), week = [];
  for (let i = 6; i >= 0; i--) { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - i); week.push({ l: ["S", "M", "Ti", "O", "To", "F", "L"][d.getDay()], s: i ? (days[todayKey(d)]?.t || 0) : N.sec }); }
  const max = Math.max(60, ...week.map(x => x.s));
  const time = tile("b-time", () => (typeof studyTimeDialog === "function" ? studyTimeDialog() : fgOpen("time")), `Plugg-tid: ${tstDur(N.sec)} idag. Tryck för diagrammet`);
  const bars = el("span", "tst-b-week"); bars.setAttribute("aria-hidden", "true");
  week.forEach((x, i) => { const c = el("span", i === 6 ? "now" : ""), f = el("i"); f.style.height = (x.s ? Math.max(10, Math.round(100 * x.s / max)) : 0) + "%"; const h = el("span", "tst-b-col"); h.append(f); c.append(h, el("small", "", x.l)); bars.append(c); });
  time.append(pair(tstDur(N.sec), "pluggat idag"), bars);
  // Märkena
  if (fgFnOk("ach")) {
    const got = typeof unlockedAch === "function" ? Object.keys(unlockedAch()).length : 0, all = typeof ACHIEVEMENTS !== "undefined" ? ACHIEVEMENTS.length : 0;
    const a = tile("b-ach", () => FG_FN.ach.run(), `Märken: ${got} av ${all}`);
    a.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="9" r="6"/><path d="M8.5 14L7 22l5-3 5 3-1.5-8"/></svg>`;
    a.append(pair(`${got} / ${all}`, "märken"));
  }
  // Korten
  const c = tile("b-cards");
  c.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>`;
  c.append(pair(`${typeof studiedCount === "function" ? studiedCount() : 0} kort`, `övade · ${typeof masteredCount === "function" ? masteredCount() : 0} inlärda`));
  wrap.append(head, grid);
}

// =====================================================================
//  6: 🔴 Svåra ord – ett ställe för allt
// =====================================================================
// Samma regel överallt i testet: ord du har övat men inte kan än, svårast först
function tstHardCards() {
  if (typeof klHardList !== "function") return [];
  const byId = new Map(cards.map(c => [c.id, c]));
  return klHardList(klHardFromCards()).map(x => byId.get(x.src)).filter(Boolean);
}
function tstHardText(n = tstHardCards().length) {
  return n ? `${n} ${n === 1 ? "ord" : "ord"} du har övat men inte kan än` : "Inga svåra ord just nu";
}
function tstHardDeck(list, name, back, extra = {}) {
  const ids = new Set(list.map(c => c.id));
  const mk = () => ({ ...myCardsDeck(cards.filter(c => ids.has(c.id) && c.sv && c.es)), name, back, refresh: mk, all: true, ...extra });
  return mk();
}
function showTstHard(back) {
  back = back || showHome;
  const me = () => showTstHard(back);
  titleEl.textContent = "Svåra ord";
  goBack = back; reopen = me;
  render("tpl-tst", "tst-hard");
  const sec = view.querySelector(".tst-view");
  if (!sec) return;
  sec.classList.add("tsh");
  const hard = tstHardCards(), n = hard.length;
  // Toppen
  const hero = el("div", "tsh-hero");
  const ic = el("span", "tsh-hero-ic"); ic.innerHTML = TST_HARD_SVG;
  const ht = el("div", "tsh-hero-tx");
  ht.append(el("h2", "", "Svåra ord"), el("p", "", n ? `${n} ${n === 1 ? "ord" : "ord"} som du har övat men inte kan än – de svåraste först. Allt om dem finns här.` : "Inga svåra ord just nu! Ord hamnar här när du har övat på dem men inte kan dem än."));
  hero.append(ic, ht);
  sec.append(hero);
  if (n) {
    // Knapparna
    const acts = el("div", "tsh-acts");
    const act = (cls, icon, title, sub, fn, i) => {
      const b = el("button", "tsh-act " + cls); b.type = "button"; b.style.setProperty("--i", i);
      b.append(el("span", "tsh-act-ic", icon));
      const t = el("span", "tsh-act-tx"); t.append(el("b", "", title), el("small", "", sub));
      b.append(t);
      b.onclick = () => { tstSfx("select"); playClass(b, "pop"); fn(); };
      acts.append(b);
      return b;
    };
    const five = hard.slice(0, 5);
    act("quick", "⚡", "Snabbrunda", `De ${five.length} svåraste · ungefär en minut`, () => runCards(tstHardDeck(five, "⚡ Snabbrunda – svåra ord", me)), 0);
    act("all", "▶", "Öva alla", `${n} ord – välj hur du vill öva`, () => showPracticeMenu(tstHardDeck(hard, "🔴 Svåra ord", me, { tstHard: true })), 1);
    if (typeof klMakeHardDeck === "function") act("deck", "🗂️", "Gör en kortlek", "Spara dem som en egen kortlek", () => klMakeHardDeck("Mina kort", klHardList(klHardFromCards())), 2);
    act("list", "📝", "Visa i Mina kort", "Med filtret 🔴 Svåra", () => { listFilter = "hard"; listSearch = ""; showMyCards(); }, 3);
    sec.append(acts);
    // Orden
    sec.append(el("h3", "tsh-h", "Dina svåraste ord"));
    const ul = el("ul", "tsh-list");
    const lang = isLanguage();
    hard.slice(0, 40).forEach((c, i) => {
      const li = el("li", "tsh-w"); li.style.setProperty("--i", Math.min(i, 16));
      const t = el("div", "tsh-w-tx");
      t.append(el("b", "", c.es || "—"), el("small", "", c.sv || "—"));
      const lv = el("span", "tsh-lv"); lv.title = `Nivå ${c.box || 0} av ${MAX_BOX}`;
      for (let k = 0; k < MAX_BOX; k++) lv.append(el("i", k < (c.box || 0) ? "on" : ""));
      const err = el("small", "tsh-err", `✗ ${c.wrong || 0} av ${c.seen || 0}`);
      const side = el("div", "tsh-w-side"); side.append(lv, err);
      li.append(t, side);
      if (lang && typeof speak === "function") {
        const s = el("button", "tsh-say", "🔊"); s.type = "button"; s.setAttribute("aria-label", `Lyssna på ${c.es}`);
        s.onclick = () => { speak(c.es); playClass(s, "pop"); };
        li.append(s);
      }
      ul.append(li);
    });
    if (n > 40) ul.append(el("li", "tsh-more muted small", `… och ${n - 40} till. Alla finns i Mina kort under 🔴 Svåra.`));
    sec.append(ul);
  } else {
    const e = el("div", "tsh-empty");
    if (typeof mascotEl === "function") e.append(mascotEl("happy", "tsh-empty-fig"));
    const go = el("button", "btn good", "▶ Öva"); go.type = "button"; go.onclick = tstOpenPractice;
    e.append(el("p", "", "Bra jobbat! Öva lite så ser du här vilka ord som är svårast."), go);
    sec.append(e);
  }
  // Svåra ord i kortlekarna
  if (typeof klDecks === "function") {
    const rows = [];
    for (const d of klDecks().filter(x => !x.parent && !String(x.name).endsWith(typeof KL_HARD_SUFFIX !== "undefined" ? KL_HARD_SUFFIX : " – svåraste orden"))) {
      const ids = new Set(klDeckCards(d.id).filter(c => c.sv && c.es && (c.seen || 0) > 0 && (c.box || 0) < KNOWN_BOX).map(c => c.id));
      if (ids.size) rows.push({ d, ids });
    }
    if (rows.length) {
      sec.append(el("h3", "tsh-h", "I dina kortlekar"));
      const box = el("div", "tsh-decks");
      rows.forEach(({ d, ids }, i) => {
        const b = klPaint(el("button", "tsh-deck"), d.color); b.type = "button"; b.style.setProperty("--i", i);
        b.append(klIconEl(d.icon, "tsh-deck-ic"));
        const t = el("span", "tsh-deck-tx"); t.append(el("b", "", d.name), el("small", "", `${ids.size} svåra ord – tryck för att öva dem`));
        b.append(t, el("span", "tsh-deck-go", "▶"));
        b.onclick = () => {
          const full = klPracticeDeck(d.id);
          showPracticeMenu({ ...full, name: `${d.name} – svåra ord`, items: full.items.filter(it => ids.has(it.id)), back: me, refresh: null, tstHard: true });
        };
        box.append(b);
      });
      sec.append(box);
    }
  }
}
// Mina kort: filtret 🔴 Svåra använder samma regel som Svåra ord
const tstRealFiltered = filteredCards;
filteredCards = function () {
  if (!tstLive() || listFilter !== "hard") return tstRealFiltered();
  const ids = new Set(tstHardCards().map(c => c.id)), keep = listFilter;
  listFilter = "all";
  try { return tstRealFiltered().filter(c => ids.has(c.id)); } finally { listFilter = keep; }
};

// =====================================================================
//  3 + 4 + 11: Öva-menyn i grupper, val i övningarna och ⚙ på övningen
// =====================================================================
const TST_PM_GROUPS = [
  { id: "kort", icon: "🃏", name: "Kort", d: "Vänd, välj och para ihop", c: "#f76707", s: "#b9470a", modes: ["srs", "cards", "mc", "memory", "cardgame"] },
  { id: "skriva", icon: "✍️", name: "Skriva", d: "Ord, meningar och egna texter", c: "#7048e8", s: "#4c2fb0", modes: ["write", "sentence", "verbs", "essay"] },
  { id: "prata", icon: "🗣️", name: "Prata och lyssna", d: "Uttal och samtal", c: "#2f9e44", s: "#1b6e30", modes: ["speak", "phone"] },
  { id: "lasa", icon: "📖", name: "Läsa", d: "Texter på din nivå", c: "#1c7ed6", s: "#1864ab", modes: ["read"] }
];
// Svårt läge och Lyssna och skriv blir val inne i Flashcards och Skrivförhör (knapparna finns kvar, dolda – favoriter fungerar)
const TST_VARIANTS = {
  cards: { alt: "hard", opts: [["normal", "🃏", "Vanligt"], ["hard", "💪", "Svårt"]] },
  write: { alt: "listen", opts: [["write", "✍️", "Läs"], ["listen", "🎧", "Lyssna"]] }
};
const TST_GEAR = { cards: "Flashcards", mc: "Flerval", write: "Skrivförhör", memory: "Memory" };
function tstVar(id) { const v = load("app.tstVar", {}) || {}; return v[id] || TST_VARIANTS[id].opts[0][0]; }
function tstVarSave(id, val) { const v = load("app.tstVar", {}) || {}; v[id] = val; save("app.tstVar", v); }

if (typeof showPracticeMenu === "function") {
  const tstRealPM = showPracticeMenu;
  showPracticeMenu = function (deck) {
    const out = tstRealPM.apply(this, arguments);
    if (tstLive() && currentView === "practice") { try { tstGroupMenu(deck); } catch (e) { console.warn("Testets Öva-meny:", e); } }
    return out;
  };
}
function tstGroupMenu(deck) {
  const grid = view.querySelector("#pmGrid");
  if (!grid || grid.classList.contains("tst-grouped")) return;
  const btns = [...grid.querySelectorAll(":scope > .pm-mode")];
  if (!btns.length) return;
  grid.classList.add("tst-grouped");
  const hold = el("div", "tst-hold"); hold.setAttribute("aria-hidden", "true");
  const by = id => btns.find(b => b.dataset.mode === id);
  // Dolda lägen (valen inne i Flashcards och Skrivförhör). Utan huvudknappen (t.ex. Skrivförhör i ett ämne) visas de som vanligt.
  const hideIds = Object.entries(TST_VARIANTS).filter(([main]) => by(main)).map(([, v]) => v.alt);
  const used = new Set([...TST_PM_GROUPS.flatMap(g => g.modes), ...hideIds]);
  const groups = TST_PM_GROUPS.map(g => ({ ...g, modes: [...g.modes] }));
  const rest = btns.filter(b => !used.has(b.dataset.mode)).map(b => b.dataset.mode);
  if (rest.length) groups.push({ id: "mer", icon: "🎲", name: "Mer", d: "Fler sätt att öva", c: "#495057", s: "#343a40", modes: rest });
  grid.replaceChildren();
  let k = 0;
  groups.forEach(g => {
    const list = g.modes.map(by).filter(Boolean);
    if (!list.length) return;
    const sec = el("section", "tst-pmg"); sec.style.setProperty("--gc", g.c); sec.style.setProperty("--gs", g.s); sec.style.setProperty("--k", k++);
    const h = el("div", "tst-pmg-h");
    h.append(el("span", "tst-pmg-ic", g.icon));
    const t = el("span", "tst-pmg-tx"); t.append(el("b", "", g.name), el("small", "", g.d));
    h.append(t, el("span", "tst-pmg-n", `${list.length} ${list.length === 1 ? "övning" : "övningar"}`));
    const sub = el("div", "pm-grid tst-pmg-grid");
    list.forEach(b => sub.append(b));
    sec.append(h, sub);
    grid.append(sec);
  });
  hideIds.forEach(id => { const b = by(id); if (b) hold.append(b); });
  grid.append(hold);
  // Val och kugghjul
  for (const id of Object.keys(TST_VARIANTS)) { const b = by(id); if (b) tstVariantCard(b, hold, deck); }
  for (const id of Object.keys(TST_GEAR)) { const b = by(id); if (b) tstGear(b, deck); }
  // 6: Svåra ord överst (för alla dina kort – inte i en kortlek eller i själva Svåra ord)
  if (deck && deck.id === "mina" && !deck.tstHard) {
    const n = tstHardCards().length;
    if (n) {
      const b = el("button", "pv-home tst-pmhard"); b.type = "button";
      const ic = el("span", "pv-home-ic"); ic.innerHTML = TST_HARD_SVG;
      const tx = el("span", "pm-adv-text"); tx.append(el("b", "", "Svåra ord"), el("small", "", `${tstHardText(n)} – snabbrunda, öva alla eller gör en kortlek`));
      b.append(ic, tx, el("span", "pm-adv-go", "▶"));
      b.onclick = () => { tstSfx("tap"); showTstHard(() => showPracticeMenu(deck)); };
      (view.querySelector("#pmExam") || view.querySelector("#pmAdventure") || grid).after(b);
    }
  }
}
// Ett val med två lägen inne i kortet (Vanligt/Svårt, Läs/Lyssna). Kortet byter färg, ikon och text.
function tstVariantCard(b, hold, deck) {
  const v = TST_VARIANTS[b.dataset.mode];
  const alt = hold.querySelector(`.pm-mode[data-mode="${v.alt}"]`);
  if (!alt || b.disabled || b.classList.contains("vo-mode")) return;
  const icon = b.querySelector(".pm-icon"), small = b.querySelector("small");
  const base = { icon: icon?.textContent || "", small: small?.textContent || "" };
  const other = { icon: alt.querySelector(".pm-icon")?.textContent || "", small: alt.querySelector("small")?.textContent || "", off: alt.disabled };
  const altVal = v.opts[1][0];
  const seg = el("span", "tst-seg");
  seg.setAttribute("role", "radiogroup"); seg.setAttribute("aria-label", "Läge");
  const set = (val, user) => {
    const isAlt = val === altVal && !other.off;
    b.classList.toggle("tst-alt", isAlt);
    if (icon) icon.textContent = isAlt ? other.icon : base.icon;
    if (small) small.textContent = isAlt ? other.small : base.small;
    seg.querySelectorAll(".tst-seg-o").forEach(o => { const on = o.dataset.v === (isAlt ? altVal : v.opts[0][0]); o.classList.toggle("on", on); o.setAttribute("aria-checked", String(on)); });
    if (user) { tstVarSave(b.dataset.mode, val); if (icon) playClass(icon, "pop"); tstSfx("tap"); }
  };
  v.opts.forEach(([val, ic, label]) => {
    const o = el("span", "tst-seg-o"); o.dataset.v = val;
    o.setAttribute("role", "radio"); o.tabIndex = 0;
    o.append(el("i", "", ic), el("span", "", label));
    if (val === altVal && other.off) { o.classList.add("off"); o.title = other.small; }
    const act = e => { e.preventDefault(); e.stopPropagation(); if (o.classList.contains("off")) { toast(other.small); return; } set(val, true); };
    o.addEventListener("click", act);
    o.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") act(e); });
    o.addEventListener("pointerdown", e => e.stopPropagation());
    seg.append(o);
  });
  b.append(seg);
  b._tstSet = set;
  set(tstVar(b.dataset.mode), false);
  const realRun = b.onclick;
  b.onclick = e => (b.classList.contains("tst-alt") ? alt.onclick?.(e) : realRun?.call(b, e));
}
function tstGear(b, deck) {
  if (b.disabled || b.classList.contains("vo-locked")) return;
  const name = TST_GEAR[b.dataset.mode];
  const g = el("span", "tst-gear"); g.innerHTML = TST_GEAR_SVG;
  g.setAttribute("role", "button"); g.tabIndex = 0; g.title = "Inställningar";
  g.setAttribute("aria-label", `Inställningar för ${name}`);
  const act = e => { e.preventDefault(); e.stopPropagation(); tstSfx("tap"); playClass(g, "pop"); tstModeSettings(b, deck); };
  g.addEventListener("click", act);
  g.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") act(e); });
  g.addEventListener("pointerdown", e => e.stopPropagation());
  b.classList.add("tst-has-gear");
  b.append(g);
}
// Riktningen i Svårt läge, Flerval och Skrivförhör (samma inställning som "Övningsriktning" förut)
function tstDirSwitch() {
  const DIRS = [["sv2es", "Standard"], ["mix", "Slump"], ["es2sv", "Tvärtom"]];
  const L = sideLabels(), hint = { sv2es: `${L.sv} → ${L.es}`, mix: "Båda hållen", es2sv: `${L.es} → ${L.sv}` };
  const wrap = el("div", "dir3 tst-dir3");
  wrap.setAttribute("role", "radiogroup"); wrap.setAttribute("aria-label", "Vilket håll frågorna ställs");
  const thumb = el("span", "dir3-thumb"); wrap.append(thumb);
  const cur = () => { const v = load(lsKey("dir"), "mix"); return DIRS.some(d => d[0] === v) ? v : "mix"; };
  const btns = DIRS.map(([id, name]) => {
    const b = el("button", "dir3-opt"); b.type = "button"; b.setAttribute("role", "radio");
    b.append(el("b", "", name), el("small", "", hint[id]));
    b.onclick = () => { save(lsKey("dir"), id); draw(); playClass(thumb, "pop"); };
    wrap.append(b); return b;
  });
  function draw() {
    const i = DIRS.findIndex(d => d[0] === cur());
    wrap.style.setProperty("--pos", i);
    btns.forEach((b, j) => { b.classList.toggle("on", j === i); b.setAttribute("aria-checked", String(j === i)); });
  }
  draw();
  return wrap;
}
function tstModeSettings(card, deck) {
  const id = card.dataset.mode, name = TST_GEAR[id];
  const icon = card.querySelector(".pm-icon")?.textContent || "⚙️";
  let voiceChanged = false;
  tstSheet({ icon, title: `${name} – inställningar`, cls: "tst-mset", onClose: () => { if (voiceChanged && currentView === "practice") showPracticeMenu(deck); }, build: body => {
    const part = (title, sub, node) => {
      const p = el("div", "tst-ms-part");
      p.append(el("b", "tst-ms-h", title));
      if (sub) p.append(el("small", "tst-ms-sub", sub));
      if (node) p.append(node);
      body.append(p);
      return p;
    };
    // Läget (samma val som i kortet)
    const v = TST_VARIANTS[id];
    if (v && card._tstSet) {
      const seg = el("div", "tst-ms-seg");
      const draw = () => seg.querySelectorAll("button").forEach(x => x.classList.toggle("on", x.dataset.v === (card.classList.contains("tst-alt") ? v.opts[1][0] : v.opts[0][0])));
      v.opts.forEach(([val, ic, label]) => {
        const x = el("button", "", `${ic} ${id === "cards" ? (val === "hard" ? "Svårt läge" : "Vanligt läge") : (val === "listen" ? "Lyssna och skriv" : "Läs och skriv")}`); x.type = "button"; x.dataset.v = val;
        x.onclick = () => { card._tstSet(val, true); draw(); };
        seg.append(x);
      });
      draw();
      part("Läge", id === "cards" ? "Svårt läge: bara flashcards och skrivfrågor – ingen uteslutningsmetod" : "Lyssna: du hör ordet och skriver det du hör", seg);
    }
    if (id === "cards" && typeof cardDirSwitch === "function") part("Vilket håll korten visas", "I vanliga flashcards. Går också att ändra mitt i övningen.", cardDirSwitch(() => tstSfx("tap")));
    if (["cards", "mc", "write"].includes(id)) part(id === "cards" ? "Vilket håll i Svårt läge" : "Vilket håll frågorna ställs", "Samma inställning i Flerval, Skrivförhör och Svårt läge", tstDirSwitch());
    if (id === "memory" && typeof memDelaySlider === "function") part("Hur länge korten är uppvända", "Längre tid hinner du läsa långa förklaringar", memDelaySlider());
    if (id === "write" && typeof voiceSupported === "function" && voiceSupported()) {
      const row = el("label", "tst-ms-switch");
      const tx = el("span", "", "Appen läser upp frågan och lyssnar på ditt svar");
      const sw = el("span", "switch"), inp = el("input"); inp.type = "checkbox"; inp.setAttribute("role", "switch"); inp.setAttribute("aria-label", "Röstläge");
      inp.checked = typeof voiceWanted === "function" && voiceWanted();
      sw.append(inp, el("span", "slider")); row.append(tx, sw);
      const note = el("small", "tst-ms-sub");
      inp.onchange = async () => {
        if (!inp.checked) { save("app.voice", "off"); voiceChanged = true; if (typeof voiceCtl !== "undefined") voiceCtl?.destroy?.(); toast("🎙️ Röstläget är av"); return; }
        inp.disabled = true; note.textContent = "Väntar på tillstånd att använda mikrofonen…";
        const ok = typeof voAskMic === "function" ? await voAskMic() : true;
        inp.disabled = false;
        if (ok === true) { save("app.voice", "on"); voiceChanged = true; note.textContent = ""; toast("🎙️ Röstläget är på"); }
        else { inp.checked = false; save("app.voice", "off"); note.textContent = ok === "none" ? "Hittar ingen mikrofon. Koppla in eller slå på den och försök igen." : "Röstläget behöver mikrofonen – tillåt den vid adressfältet och försök igen."; }
      };
      const p = part("🎙️ Röstläge", null, row); p.append(note);
    }
  } });
}

// =====================================================================
//  11: Inställningar – det som nu sitter på övningarna
// =====================================================================
function tstSettings() {
  if (!tstLive()) return;
  const sec = view.querySelector("section.settings");
  if (!sec || sec.classList.contains("tst-on")) return;
  sec.classList.add("tst-on");
  const hs = [...sec.querySelectorAll(":scope > h2")];
  const gone = x => x.classList.add("tst-gone");
  const hideSection = h => { gone(h); for (let x = h.nextElementSibling; x && x.tagName !== "H2"; x = x.nextElementSibling) gone(x); };
  hs.filter(h => /^(Flashcards|Memory|Övningsriktning)/.test(h.textContent.trim())).forEach(hideSection);
  const voice = sec.querySelector("#voiceToggle")?.closest(".setting-row");
  if (voice) gone(voice);
  // Smart import går inte att stänga av i testet (alla importer går dit)
  const ib = sec.querySelector("#ibToggle")?.closest(".setting-row");
  if (ib) gone(ib);
  for (const h of hs) {   // en rubrik utan något kvar under sig döljs också
    if (h.classList.contains("tst-gone")) continue;
    let any = false;
    for (let x = h.nextElementSibling; x && x.tagName !== "H2"; x = x.nextElementSibling) if (!x.classList.contains("tst-gone")) { any = true; break; }
    if (!any) gone(h);
  }
  const ov = hs.find(h => h.textContent.trim() === "Övning");
  if (ov && !sec.querySelector(".tst-setnote")) {
    const n = el("div", "tst-setnote");
    n.append(el("span", "tst-setnote-ic", "⚙️"));
    const t = el("span", "");
    t.append(el("b", "", "🧪 Övningarnas egna inställningar"), el("small", "", "Riktningen, Memorys visningstid och röstläget ställer du nu in med ⚙ på Flashcards, Flerval, Skrivförhör och Memory i Öva-menyn."));
    n.append(t);
    ov.after(n);
  }
}

// =====================================================================
//  1 + 7: Smart import för allt
// =====================================================================
let tstIbDeck = null;   // kortleken som Smart import öppnades från (namnet föreslås på slutet)
let tstIbBack = null;   // vart ⌂ leder från Smart import (Mina kort eller kortleken du kom från)
function tstOpenInbox(back, deckId = null) {
  tstIbBack = back || null; tstIbDeck = deckId;
  showInbox(true);
}
let tstKlId = null;     // kortleken vars import-sida visas
if (typeof ibOn === "function") {
  const tstRealIbOn = ibOn;
  ibOn = function () { return tstLive() || tstRealIbOn(); };
}
if (typeof ibGuessName === "function") {
  const tstRealGuess = ibGuessName;
  ibGuessName = function (items, reads) {
    const d = tstOn() && tstIbDeck && typeof klDeck === "function" ? klDeck(tstIbDeck) : null;
    return d ? d.name : tstRealGuess(items, reads);
  };
}
// 7: Fota och översätt som en ruta i Smart import (i stället för en egen knapp på startsidan)
if (typeof IB_SRC !== "undefined" && typeof IB_SHEET !== "undefined" && typeof showSnap === "function") {
  const at = IB_SRC.findIndex(s => s.id === "foto");
  IB_SRC.splice(at + 1, 0, { id: "snap", icon: "🔎", name: "Fota och översätt", desc: "Tryck på ett ord i bilden och se vad det betyder", ai: true, beta: true,
    a: "#ffc078", b: "#fd7e14", sh: "#c2570c", show: () => isLanguage() });   // i alla teman
  IB_SHEET.snap = () => { showSnap(); goBack = () => showInbox(true); };
}
if (typeof showKlImport === "function") {
  const tstRealKlImport = showKlImport;
  showKlImport = function (id) { tstKlId = id; return tstRealKlImport.apply(this, arguments); };
}
function tstImportButton(sub, onclick) {
  const b = el("button", "kd-btn tst-imp"); b.type = "button";
  b.innerHTML = `<span class="tst-imp-tx"><b>Smart import</b><small></small></span><span class="kd-btn-go">›</span>`;
  b.prepend(ibPortalEl("ib-portal xs tst-imp-orb"));
  b.querySelector("small").textContent = sub;
  b.onclick = () => { playClass(b, "pop"); tstSfx("tap"); onclick(); };
  return b;
}
function tstKlImport() {
  if (!tstLive() || typeof showInbox !== "function") return;
  const sec = view.querySelector("section.kli"), id = tstKlId;
  if (!sec || !id || sec.classList.contains("tst-on")) return;
  sec.classList.add("tst-on");
  const b = tstImportButton("Foto, PDF, text eller länk – välj den här kortleken på slutet", () => tstOpenInbox(() => showKlImport(id), id));
  sec.querySelector(".kli-actions")?.prepend(b);
}
function tstInbox() {
  if (!tstOn()) return;
  if (tstIbBack && currentView === "inbox") goBack = tstIbBack;
  if (!tstIbDeck || typeof klDeck !== "function") return;
  const d = klDeck(tstIbDeck), hero = view.querySelector(".ib-hero");
  if (!d || !hero || view.querySelector(".tst-ibdeck")) return;
  const p = klPaint(el("div", "tst-ibdeck"), d.color);
  const t = el("span", "tst-ibdeck-tx");
  t.append(el("b", "", `Till kortleken ”${d.name}”`), el("small", "", "Välj ”🗂️ I kortleken” på slutet så hamnar korten där"));
  p.append(klIconEl(d.icon, "tst-ibdeck-ic"), t);
  hero.after(p);
}

// =====================================================================
//  2: Kategorier → kortlekar
// =====================================================================
function tstConv() { return load(lsKey("tstCatConv"), null); }
// Vad som skulle bli kortlekar: varje huvudkategori med kort (och underkategorier med kort)
function tstCatPlan() {
  if (typeof mainCats !== "function" || typeof klDecks !== "function") return { list: [], total: 0, todo: 0 };
  const decks = klDecks(), kl = klCards(), ready = c => c.sv && c.es;
  const deckFor = catId => decks.find(d => d.fromCat === catId);
  const missing = (catId, list) => { const d = deckFor(catId); return d ? list.filter(c => !kl.some(k => k.deck === d.id && k.src === c.id)).length : list.length; };
  const list = [];
  let total = 0, todo = 0;
  for (const m of mainCats()) {
    const direct = cards.filter(c => c.cat === m.id && ready(c));
    const subs = subCats(m.id).map(sc => ({ cat: sc, cards: cards.filter(c => c.cat === sc.id && ready(c)) })).filter(s => s.cards.length);
    const n = direct.length + subs.reduce((s, x) => s + x.cards.length, 0);
    if (!n) continue;
    const miss = missing(m.id, direct) + subs.reduce((s, x) => s + missing(x.cat.id, x.cards), 0);
    list.push({ cat: m, cards: direct, subs, n, miss });
    total += n; todo += miss;
  }
  return { list, total, todo };
}
function tstConvert(plan) {
  const decks = klDecks(), kl = klCards(), now = Date.now();
  const rec = tstConv() || { at: 0, decks: [], cards: [] };
  let added = 0;
  const ensure = (cat, parentId, color, icon) => {
    let d = decks.find(x => x.fromCat === cat.id);
    if (d) return d;
    let name = cat.name;
    if (decks.some(x => (x.parent || null) === (parentId || null) && sameText(x.name, name))) name += " (kategori)";
    d = { id: klNewId(), name, kind: isLanguage() ? "mixed" : "terms", color, icon, parent: parentId || null, created: now, fromCat: cat.id };
    decks.push(d); rec.decks.push(d.id);
    return d;
  };
  // Korten kopieras med sin nivå och statistik – det du redan kan ska inte börja om från noll
  const copy = (c, deckId) => {
    if (kl.some(k => k.deck === deckId && k.src === c.id)) return;
    const id = klNewId();
    kl.push({ id, src: c.id, deck: deckId, sv: c.sv, es: c.es, added: now, box: c.box || 0, seen: c.seen || 0, right: c.right || 0, wrong: c.wrong || 0, lastSeen: c.lastSeen || 0 });
    rec.cards.push(id); added++;
  };
  const used = new Set(decks.map(d => d.color));
  plan.list.forEach((p, i) => {
    const color = KL_COLORS.find(c => !used.has(c)) || KL_COLORS[i % KL_COLORS.length];
    used.add(color);
    const md = ensure(p.cat, null, color, "book");
    p.cards.forEach(c => copy(c, md.id));
    p.subs.forEach(s => { const sd = ensure(s.cat, md.id, md.color, "bookopen"); s.cards.forEach(c => copy(c, sd.id)); });
  });
  saveKlDecks(decks); saveKlCards(kl);
  rec.at = now;
  save(lsKey("tstCatConv"), rec);
  return added;
}
function tstUndoConvert() {
  const rec = tstConv();
  if (!rec) return { removed: 0, kept: 0 };
  const ids = new Set(rec.cards || []), made = new Set(rec.decks || []);
  const kl = klCards().filter(k => !ids.has(k.id));
  saveKlCards(kl);
  const has = id => kl.some(k => k.deck === id);
  let decks = klDecks();
  // Lekar som du har lagt in egna kort i får vara kvar
  decks = decks.filter(d => !(made.has(d.id) && d.parent && !has(d.id)));
  decks = decks.filter(d => !(made.has(d.id) && !d.parent && !has(d.id) && !decks.some(x => x.parent === d.id)));
  const kept = decks.filter(d => made.has(d.id)).length;
  saveKlDecks(decks);
  save(lsKey("tstCatConv"), null);
  return { removed: ids.size, kept };
}
function tstConvertAsk(plan) {
  tstSheet({ icon: "🗂️", title: "Gör om kategorierna till kortlekar?", cls: "tst-convsheet", done: null, build: (body, close) => {
    body.append(el("p", "tst-sh-lead", "Så här blir det:"));
    const ul = el("ul", "tst-conv-list");
    plan.list.forEach(p => {
      const li = el("li", "");
      li.append(el("b", "", `📁 ${p.cat.name}`), el("span", "", ` → kortlek (${p.cards.length} kort)`));
      ul.append(li);
      p.subs.forEach(s => { const sl = el("li", "sub"); sl.append(el("b", "", `› ${s.cat.name}`), el("span", "", ` → underlek (${s.cards.length} kort)`)); ul.append(sl); });
    });
    body.append(ul);
    body.append(el("p", "tst-sh-note", "Korten kopieras med sin nivå, så det du redan kan börjar inte om. Kategorierna och Mina kort ändras inte – i vanliga Färgglad ser allt ut som förut. Du kan ångra."));
    const bk = el("label", "tst-ms-switch tst-bk");
    const inp = el("input"); inp.type = "checkbox"; inp.checked = typeof backupDownload === "function"; inp.disabled = typeof backupDownload !== "function";
    const sw = el("span", "switch"); sw.append(inp, el("span", "slider"));
    bk.append(el("span", "", "💾 Ladda ner en säkerhetskopia först"), sw);
    body.append(bk);
    const row = el("div", "cdlg-row");
    const no = el("button", "btn secondary", "Inte nu"); no.type = "button"; no.onclick = close;
    const yes = el("button", "btn good", "Gör om"); yes.type = "button";
    yes.onclick = () => {
      // Säkerhetskopian laddas ner direkt i trycket (annars stoppar vissa webbläsare den)
      if (inp.checked) { try { backupDownload("-fore-kortlekar"); } catch (e) { console.warn("Säkerhetskopia:", e); } }
      const n = tstConvert(plan);
      close();
      tstSfx("complete");
      toast(n ? `🗂️ ${n} kort finns nu i kortlekar` : "Korten fanns redan i kortlekarna");
      if (currentView === "kl") showKortlekar(); else showKortlekar(showHome);
      setTimeout(() => { const g = view.querySelector("#klGrid"); if (g && typeof burst === "function") burst(g, ["✨", "🗂️", "⭐"], 12); }, 350);
    };
    row.append(no, yes);
    body.append(row);
  } });
}
// =====================================================================
//  Alla mina kort: Mina ord överst (allt du lagt in), kortlekarna under. Korten blandas aldrig:
//  kort som bara finns i en lek syns inte i Mina ord, och ord som också ligger i en lek får lekens färg.
// =====================================================================
const tstReady = c => c.sv && c.es, tstKey = c => `${c.sv}|${c.es}`.toLowerCase().replace(/\s+/g, " ").trim();
// Kort som bara finns i en kortlek (inte i Mina ord)
function tstOnlyInDecks() {
  const ids = new Set(cards.map(c => c.id)), texts = new Set(cards.map(tstKey));
  return klCards().filter(k => !(k.src && ids.has(k.src)) && !texts.has(tstKey(k)));
}
function tstGoAll() { showKortlekar(showHome); }
function tstAllPage() {
  const sec = view.querySelector("section.kl"), hero = view.querySelector("#klHero"), grid = view.querySelector("#klGrid");
  if (!sec || !hero || sec.classList.contains("tst-all")) return;
  sec.classList.add("tst-all");
  titleEl.textContent = "Alla mina kort"; goBack = showHome;
  // Sökning i allt
  const box = el("label", "search-box tst-allsearch"); box.append(el("span", "", "🔍"));
  const inp = el("input"); inp.type = "search"; inp.placeholder = "Sök i Mina ord och alla kortlekar…"; inp.autocomplete = "off"; inp.spellcheck = false; inp.setAttribute("aria-label", "Sök i alla kort");
  box.append(inp);
  const hits = el("div", "tst-hits"), body = el("div", "tst-allbody");
  // Mina ord: den stora leken överst
  const usable = cards.filter(tstReady), done = usable.filter(c => (c.box || 0) >= MAX_BOX).length, known = usable.filter(c => (c.box || 0) >= KNOWN_BOX).length;
  const mine = klPaint(el("div", "tst-mine"), cfgColor(cfg()));
  const open = el("button", "tst-mine-open"); open.type = "button";
  const tx = el("span", "tst-mine-tx");
  tx.append(el("small", "tst-mine-lab", "ALLT DU LAGT IN"), el("b", "", "Mina ord"), el("small", "", cards.length ? `${cards.length} kort · ${known} kan du` : "Inga kort än – tryck för att skriva in det första"));
  open.append(el("span", "tst-mine-stack"), tx, klRing(usable.length ? Math.round(100 * done / usable.length) : 0, "big"));
  open.setAttribute("aria-label", `Öppna Mina ord, ${cards.length} kort`);
  open.onclick = () => { tstSfx("tap"); showMyCards(); };
  const acts = el("div", "tst-mine-acts");
  const act = (ic, txt, fn) => { const b = el("button", ""); b.type = "button"; b.append(klIconEl(ic), el("span", "", txt)); b.onclick = () => { tstSfx("tap"); fn(); }; acts.append(b); return b; };
  act("play", "Öva", () => { if (!usable.length) { toast("Lägg till kort först"); showMyCards(); return; } showPracticeMenu({ ...myCardsDeck(usable), back: tstGoAll }); });
  act("plus", "Nytt kort", () => { showMyCards(); setTimeout(() => view.querySelector("#inSv")?.focus(), 60); });
  mine.append(open, acts);
  const head = el("div", "tst-allhead"), nD = klDecks().filter(d => !d.parent).length;
  head.append(el("h3", "", "🗂️ Kortlekar"), el("small", "", nD ? `${nD} ${nD === 1 ? "lek" : "lekar"} · egna kort, skilda från Mina ord` : "Samla kort till ett kapitel eller ett prov"));
  hero.replaceWith(box); box.after(hits, mine, head);
  // Sökträffarna delas upp efter var kortet ligger
  const others = () => [...sec.children].filter(x => x !== box && x !== hits);
  const draw = () => {
    const q = searchNorm(inp.value); others().forEach(x => x.classList.toggle("tst-off", !!q)); hits.replaceChildren();
    if (!q) return;
    const hit = c => searchNorm(`${c.sv || ""} ${c.es || ""}`).includes(q);
    const group = (name, color, list, go) => {
      if (!list.length) return 0;
      const g = klPaint(el("section", "tst-hitg"), color), h = el("button", "tst-hitg-h"); h.type = "button";
      h.append(el("i"), el("b", "", name), el("small", "", `${list.length} ${list.length === 1 ? "träff" : "träffar"}`), el("span", "", "Öppna ›")); h.onclick = () => go(null); g.append(h);
      list.slice(0, 8).forEach(c => { const b = el("button", "tst-hit"); b.type = "button"; const s1 = el("span", "sv", c.sv || "—"), s2 = el("span", "es", c.es || "—"); b.append(s1, s2); try { markMatches(s1, q); markMatches(s2, q); } catch { /* bara utseende */ } b.onclick = () => go(c); g.append(b); });
      if (list.length > 8) g.append(el("small", "tst-hit-more", `+ ${list.length - 8} till`));
      hits.append(g); return list.length;
    };
    const word = inp.value.trim();
    let n = group("I Mina ord", cfgColor(cfg()), cards.filter(hit), () => { listSearch = word; listFilter = "all"; showMyCards(); });
    const kl = klCards();
    for (const d of klDecks()) n += group(`I ${d.name}`, d.color, kl.filter(k => k.deck === d.id && hit(k)), c => { showKortlek(d.id); if (c) setTimeout(() => { const li = view.querySelector(`.kd-card[data-kid="${c.id}"]`); if (li) { li.scrollIntoView({ block: "center" }); playClass(li, "tst-found"); } }, 80); });
    if (!n) hits.append(el("p", "tst-nohit", `Inga kort innehåller ”${word}” – varken i Mina ord eller i en kortlek.`));
  };
  inp.oninput = draw;
}
// Mina ord: tillbaka till Alla mina kort, prickar i lekarnas färger och en rad om korten som bara finns i lekar
function tstMineView() {
  if (klPick) return;
  if (titleEl.textContent !== "Mina ord") titleEl.textContent = "Mina ord";
  goBack = tstGoAll;
  const sec = view.querySelector("section.mycards");
  if (!sec || sec.querySelector(".tst-crumb")) return;
  const b = el("button", "tst-crumb", "‹ Alla mina kort"); b.type = "button"; b.onclick = () => { tstSfx("tap"); tstGoAll(); };
  sec.prepend(b); tstMineMarks();
}
function tstMineMarks() {
  const ul = view.querySelector("section.mycards #cardList");
  if (!ul || !tstLive()) return;
  const by = new Map(), decks = new Map(klDecks().map(d => [d.id, d]));
  for (const k of klCards()) { const d = decks.get(k.deck); if (!k.src || !d) continue; if (!by.has(k.src)) by.set(k.src, new Map()); by.get(k.src).set(d.id, d); }
  const list = filteredCards();
  [...ul.children].forEach((li, i) => {
    const c = list[i], ds = c && by.get(c.id); if (!ds || li.querySelector(".tst-dots")) return;
    const s = el("span", "tst-dots"), names = [...ds.values()].map(d => d.name).join(", "); s.title = "Finns också i " + names; s.setAttribute("aria-label", s.title);
    [...ds.values()].slice(0, 4).forEach(d => { const q = el("i"); q.style.background = d.color; s.append(q); });
    (li.querySelector(".cols") || li).append(s);
  });
  ul.parentElement.querySelector(".tst-onlydecks")?.remove();
  const n = tstOnlyInDecks().length;
  if (n && !klPick) { const b = el("button", "tst-onlydecks", `+ ${n} ${n === 1 ? "kort finns" : "kort finns"} bara i dina kortlekar ›`); b.type = "button"; b.onclick = tstGoAll; ul.after(b); }
}
{
  const real = renderCardList;
  renderCardList = function () { const x = real.apply(this, arguments); if (tstLive()) tstMineMarks(); return x; };
  // Ta bort ur en lek: bara därifrån eller överallt?
  const realList = drawKlCardList;
  drawKlCardList = function (id) {
    const x = realList.apply(this, arguments); if (!tstLive()) return x;
    const own = klDeckCards(id, false).sort((a, b) => (b.added || 0) - (a.added || 0));
    view.querySelectorAll("#kdCards .kd-card").forEach((li, i) => {
      const c = own[i]; if (!c) return; li.dataset.kid = c.id;
      const mine = c.src && cards.find(q => q.id === c.src), del = li.querySelector(".kd-del"); if (!mine || !del) return;
      const only = del.onclick; del.title = "Ta bort kortet";
      del.onclick = () => tstSheet({ icon: "🗑", title: `Ta bort ”${c.sv || c.es}”?`, cls: "tst-delsheet", done: null, build: (body, close) => {
        const others = klCards().filter(k => k.src === c.src).length - 1;
        const opt = (cls, name, sub, fn) => { const b = el("button", "tst-delopt " + cls); b.type = "button"; b.append(el("b", "", name), el("small", "", sub)); b.onclick = () => { close(); fn(); }; body.append(b); };
        opt("", "Bara ur den här leken", "Kortet finns kvar i Mina ord", () => only());
        opt("all", "Överallt", `Tas bort ur Mina ord${others > 0 ? ` och ${others + 1} kortlekar` : " och leken"}. Hamnar i papperskorgen.`, () => {
          const kl = klCards(), gone = kl.filter(k => k.src === c.src), redraw = () => { if (currentView === "kl-deck") { drawKlCardList(id); refreshKlHero(id); } };
          saveKlCards(kl.filter(k => k.src !== c.src)); trashCards([mine]); redraw();
          undoSnack(`🗑 ”${c.sv || c.es}” är borttaget överallt`, () => { restoreFromTrash([mine.id]); const now = klCards(), have = new Set(now.map(k => k.id)); saveKlCards([...now, ...gone.filter(k => !have.has(k.id))]); redraw(); });
        });
      } });
    });
    return x;
  };
}
// I testet heter samlingen Mina ord (sidan heter Alla mina kort) – byt namnet även i övriga texter
{
  const fix = s => (typeof s === "string" && s.includes("Mina kort") && tstLive() ? s.replaceAll("Mina kort", "Mina ord") : s);
  const realEl = el, realToast = toast;
  el = function (tag, cls, text) { return text === undefined ? realEl(tag, cls) : realEl(tag, cls, fix(text)); };
  toast = function (text, ...a) { return realToast(fix(text), ...a); };
}
function tstNames() {
  if (!tstLive()) return;
  if (titleEl.textContent.includes("Mina kort")) titleEl.textContent = titleEl.textContent.replaceAll("Mina kort", "Mina ord");
  const w = document.createTreeWalker(view, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) if (n.data.includes("Mina kort")) n.data = n.data.replaceAll("Mina kort", "Mina ord");
}
function tstKlDeckView() { view.querySelectorAll("#kdCrumbs button:first-child span:last-child").forEach(s => { if (s.textContent === "Kortlekar") s.textContent = "Alla mina kort"; }); }

function tstKortlekar() {
  if (!tstLive()) return;
  tstAllPage();
  const sec = view.querySelector("section.kl"), hero = view.querySelector(".tst-allhead");
  if (!sec || !hero || sec.querySelector(".tst-conv")) return;
  const plan = tstCatPlan(), rec = tstConv();
  if (!plan.list.length && !rec) return;
  const box = el("div", "tst-conv" + (plan.todo ? "" : " is-done"));
  const ic = el("span", "tst-conv-ic", plan.todo ? "📁" : "✅");
  const tx = el("div", "tst-conv-tx");
  const acts = el("div", "tst-conv-acts");
  if (plan.todo && !rec) {
    tx.append(el("b", "", "Dina kategorier kan bli kortlekar"), el("small", "", `${plan.list.map(p => p.cat.name).join(", ")} – ${plan.total} kort. Då finns allt på ett ställe.`));
    const go = el("button", "tst-conv-go", "Gör om till kortlekar"); go.type = "button"; go.onclick = () => tstConvertAsk(plan);
    acts.append(go);
  } else if (plan.todo) {
    tx.append(el("b", "", `${plan.todo} ${plan.todo === 1 ? "nytt kort" : "nya kort"} i dina kategorier`), el("small", "", plan.todo === 1 ? "Det har lagts till sedan du gjorde om kategorierna." : "De har lagts till sedan du gjorde om kategorierna."));
    const go = el("button", "tst-conv-go", "Lägg in dem"); go.type = "button";
    go.onclick = () => { const n = tstConvert(plan); toast(`🗂️ ${n} kort tillagda`); tstSfx("complete"); showKortlekar(); };
    acts.append(go);
  } else {
    tx.append(el("b", "", "Dina kategorier är kortlekar nu"), el("small", "", "Kortlekarna med 📁 kommer från kategorierna."));
  }
  if (rec) {
    const undo = el("button", "tst-conv-undo", "↩️ Ångra"); undo.type = "button";
    undo.onclick = async () => {
      const ok = await confirmDialog({ icon: "↩️", title: "Ångra kortlekarna från kategorierna?", text: "Korten som kopierades tas bort ur kortlekarna. Kategorierna och Mina ord är kvar som förut.", ok: "Ångra", cancel: "Behåll" });
      if (!ok) return;
      const r = tstUndoConvert();
      toast(r.kept ? `↩️ Ångrat – ${r.kept} ${r.kept === 1 ? "kortlek finns" : "kortlekar finns"} kvar eftersom du har lagt in egna kort` : "↩️ Ångrat – kortlekarna från kategorierna är borttagna");
      showKortlekar();
    };
    acts.append(undo);
  }
  box.append(ic, tx, acts);
  hero.after(box);
  // Lekar som kommer från en kategori får en liten mapp
  const from = new Set(klDecks().filter(d => d.fromCat).map(d => d.name));
  view.querySelectorAll("#klGrid .kl-tile .kl-tile-name").forEach(n => { if (from.has(n.textContent)) n.closest(".kl-tile")?.classList.add("tst-fromcat"); });
}

// =====================================================================
//  1 + 2 + 6 + 8: Mina kort
// =====================================================================
function tstMyCards() {
  if (!tstLive()) return;
  const sec = view.querySelector("section.mycards");
  if (!sec || sec.classList.contains("tst-on")) return;
  sec.classList.add("tst-on");
  tstMineView();
  // 2: inga kategorier här – alla kort visas, och nya kort hamnar utan kategori
  if (listCat !== "all") { listCat = "all"; renderCardList(); }
  const plan = tstCatPlan();
  if (plan.todo && !klPick) {
    const h = el("button", "tst-cathint"); h.type = "button";
    const t = el("span", "tst-cathint-tx");
    t.append(el("b", "", "📁 Kategorierna blir kortlekar"), el("small", "", `${plan.todo} kort i ${plan.list.length} ${plan.list.length === 1 ? "kategori" : "kategorier"} – tryck för att göra om dem`));
    h.append(t, el("span", "tst-cathint-go", "›"));
    h.onclick = tstGoAll;
    (sec.querySelector(".cat-bar") || sec.firstChild)?.before(h);
  }
  // 1: en knapp för allt material (Foto, Läroboken och Importera text göms)
  const form = sec.querySelector("#addForm");
  if (form && typeof showInbox === "function") {
    form.after(tstImportButton("Foto, PDF, text, länk eller skriv själv", () => tstOpenInbox(showMyCards)));
  }
  // 8: verktygen under ⋯
  tstMore(sec);
}
function tstMore(sec) {
  const row = sec.querySelector(".search-row");
  if (!row || row.querySelector(".tst-more")) return;
  const b = el("button", "tst-more"); b.type = "button";
  b.setAttribute("aria-label", "Fler verktyg"); b.setAttribute("aria-haspopup", "menu"); b.setAttribute("aria-expanded", "false"); b.title = "Fler verktyg";
  b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="2.3"/><circle cx="12" cy="12" r="2.3"/><circle cx="19" cy="12" r="2.3"/></svg>`;
  const nT = typeof trashLoad === "function" ? trashLoad().length : 0;
  if (nT) b.append(el("span", "tst-more-n", String(nT)));
  b.onclick = e => { e.stopPropagation(); tstMoreOpen(b, sec); };
  row.append(b);
}
function tstMoreClose() {
  const m = document.querySelector(".tst-menu");
  if (!m) return;
  m._btn?.setAttribute("aria-expanded", "false");
  m.classList.add("out");
  setTimeout(() => m.remove(), 140);
  document.removeEventListener("pointerdown", m._out, true);
  document.removeEventListener("keydown", m._key);
}
function tstMoreOpen(btn, sec) {
  if (document.querySelector(".tst-menu")) { tstMoreClose(); return; }
  const nT = typeof trashLoad === "function" ? trashLoad().length : 0;
  const items = [
    ["☑️", selIds ? "Avsluta markering" : "Markera kort", "Ta bort, öva på eller lägg flera i en kortlek", () => sec.querySelector("#btnSelAll")?.click()],
    ["🤖", "Hitta dubletter", "AI:n letar efter kort som betyder samma sak", () => sec.querySelector("#btnDupes")?.click()],
    sec.querySelector("#btnClean") && ["🧹", "Städa korten", "AI:n skriver om förklaringar som innehåller sitt eget ord", () => sec.querySelector("#btnClean")?.click()],
    sec.querySelector(".pk-mini") && ["🎯", "Provkoll", "Se vad du kan – och öva på resten", () => sec.querySelector(".pk-mini")?.click()],
    ["🗑", "Papperskorg" + (nT ? ` (${nT})` : ""), nT ? "Kort du har tagit bort – ta tillbaka dem" : "Tom", () => sec.querySelector("#btnTrash")?.click()]
  ].filter(Boolean);
  const m = el("div", "tst-menu"); m.setAttribute("role", "menu");
  items.forEach(([ic, name, sub, fn], i) => {
    const it = el("button", "tst-menu-it"); it.type = "button"; it.setAttribute("role", "menuitem"); it.style.setProperty("--i", i);
    it.append(el("span", "tst-menu-ic", ic));
    const t = el("span", "tst-menu-tx"); t.append(el("b", "", name), el("small", "", sub));
    it.append(t);
    it.onclick = () => { tstMoreClose(); tstSfx("tap"); setTimeout(fn, 0); };
    m.append(it);
  });
  document.body.append(m);
  const r = btn.getBoundingClientRect(), w = Math.min(300, window.innerWidth - 16);
  m.style.width = w + "px";
  m.style.left = Math.max(8, Math.min(window.innerWidth - w - 8, r.right - w)) + "px";
  const below = r.bottom + 8, h = m.offsetHeight;
  m.style.top = (below + h > window.innerHeight - 8 && r.top - h - 8 > 8 ? r.top - h - 8 : below) + "px";
  m._btn = btn; btn.setAttribute("aria-expanded", "true");
  m._out = e => { if (!m.contains(e.target) && e.target !== btn && !btn.contains(e.target)) tstMoreClose(); };
  m._key = e => { if (e.key === "Escape") { tstMoreClose(); btn.focus(); } };
  document.addEventListener("pointerdown", m._out, true);
  document.addEventListener("keydown", m._key);
  m.querySelector("button")?.focus({ preventScroll: true });
}
// Markeringsläget: utan kortlekar finns knappen "Ny kortlek" (kategori-valet är borta)
if (typeof drawSelBar === "function") {
  const tstRealSel = drawSelBar;
  drawSelBar = function (list) {
    tstRealSel(list);
    if (!tstLive() || !selIds || typeof klDecks !== "function" || klDecks().length) return;
    const acts = view.querySelector("#selBar .sel-acts");
    if (!acts || acts.querySelector(".tst-newdeck")) return;
    const b = el("button", "sel-act tst-newdeck"); b.type = "button";
    b.innerHTML = "🗂️<span>Ny kortlek</span>"; b.title = "Gör en kortlek av de markerade korten"; b.disabled = !selIds.size;
    b.onclick = () => {
      const list2 = cards.filter(c => selIds.has(c.id) && c.sv && c.es);
      if (!list2.length) { toast("Inga av de markerade korten går att lägga i en kortlek än"); return; }
      const name = askName("Vad ska kortleken heta?", "Min kortlek");
      if (!name) return;
      const d = { id: klNewId(), name, kind: isLanguage() ? "mixed" : "terms", color: KL_COLORS[klDecks().length % KL_COLORS.length], icon: "book", parent: null, created: Date.now() };
      saveKlDecks([...klDecks(), d]);
      const kl = klCards();
      list2.forEach(c => kl.push({ id: klNewId(), src: c.id, deck: d.id, sv: c.sv, es: c.es, added: Date.now(), box: 0, seen: 0, right: 0, wrong: 0, lastSeen: 0 }));
      saveKlCards(kl);
      selIds = null;
      toast(`🗂️ ”${name}” – ${list2.length} kort`);
      showKortlek(d.id);
    };
    acts.append(b);
  };
}

// =====================================================================
//  4: Märket säger Uttalsträning (den gamla Uttal-övningen finns inte längre)
// =====================================================================
if (typeof ACHIEVEMENTS !== "undefined") {
  const a = ACHIEVEMENTS.find(x => x.id === "speak");
  if (a) { const old = a.desc; Object.defineProperty(a, "desc", { configurable: true, get: () => (tstOn() ? "20 rätt i Uttalsträning" : old) }); }
}

// =====================================================================
//  Välja startsida under Tema (en fjärde: testet)
// =====================================================================
wgTplPicker = function () {
  const box = el("div", "tpl-box");
  box.append(el("h2", "", "Startsida"));
  const list = el("div", "tpl-list");
  const TPLS = [
    ["classic", "Klassisk", "Panelen med nivå, XP, räknare och dagsmål"],
    ["widgets", "Widgets", "Som hemskärmen på en mobil: aktivitetsringar, streak, nedräkning till provet, läxan och dagens ord. Dra för att flytta."],
    ["farg", "Färgglad", "Enkel att hitta i: en stor Öva-knapp, dina stjärnmärkta favoriter och fyra tydliga val. Lila topprad."],
    [TST_ID, "Färgglad 🧪 Test", "En kopia av Färgglad där vi provar att slå ihop saker: Smart import, Öva i grupper, Svåra ord, Framsteg och ⚙ på övningarna. Byt tillbaka när du vill."]
  ];
  const TOAST = { classic: "🏠 Startsidan är klassisk igen", widgets: "📱 Startsidan visar nu widgets", farg: "🌈 Startsidan är nu färgglad", [TST_ID]: "🧪 Färgglad Test är på – tryck ”Vad är nytt?” på startsidan" };
  const draw = () => {
    list.replaceChildren();
    for (const [id, name, desc] of TPLS) {
      const on = homeTpl() === id;
      const b = el("button", "tpl-card skin-card skin-view" + (on ? " on" : "")); b.type = "button";
      const prev = el("span", "tpl-prev " + (id === TST_ID ? "farg fargtest" : id));
      if (id === "classic") prev.innerHTML = `<i class="c-panel"></i><i class="c-row"></i><i class="c-row"></i><i class="c-row short"></i>`;
      else if (id === "widgets") prev.innerHTML = `<i class="w-ring"></i><i class="w-s fire"></i><i class="w-s exam"></i><i class="w-m go"></i><i class="w-m word"></i>`;
      else prev.innerHTML = `<i class="f-top"></i><i class="f-ova"></i><i class="f-a"></i><i class="f-b"></i><i class="f-c"></i><i class="f-d"></i>` + (id === TST_ID ? `<i class="f-test">TEST</i>` : "");
      const tx = el("span", "skin-tx"); tx.append(el("b", "", name), el("small", "", desc));
      b.append(prev, tx, el("span", "skin-check", on ? "✓" : ""));
      b.onclick = () => {
        save("app.homeTpl", id);
        fgPanel = null;
        fgApplyRoot();
        if (typeof fgChestHome === "function") fgChestHome();
        playClass(b, "pop");
        toast(TOAST[id] || TOAST.classic);
        draw();
      };
      list.append(b);
    }
  };
  draw();
  box.append(list);
  return box;
};

// =====================================================================
//  Ett eget blad (samma ruta som "Är du säker?"-frågorna)
// =====================================================================
function tstSheet({ icon, title, cls = "", build, done = "Klar", onClose }) {
  document.querySelector(".tst-sbg")?.remove();
  const bg = el("div", "cdlg-bg tst-sbg"), box = el("div", "cdlg tst-sheet " + cls);
  box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-label", title);
  const head = el("div", "tst-sh-head");
  const x = el("button", "tst-sh-x", "✕"); x.type = "button"; x.setAttribute("aria-label", "Stäng");
  head.append(el("span", "tst-sh-ic", icon), el("h3", "", title), x);
  const body = el("div", "tst-sh-body");
  box.append(head, body);
  let closed = false;
  const close = () => {
    if (closed) return; closed = true;
    bg.classList.remove("show");
    document.removeEventListener("keydown", key);
    setTimeout(() => bg.remove(), 200);
    onClose?.();
  };
  const key = e => { if (e.key === "Escape") close(); };
  build(body, close);
  if (done) { const row = el("div", "cdlg-row"); const ok = el("button", "btn good", done); ok.type = "button"; ok.onclick = close; row.append(ok); box.append(row); }
  x.onclick = close;
  bg.onclick = e => { if (e.target === bg) close(); };
  document.addEventListener("keydown", key);
  bg.append(box); document.body.append(bg);
  requestAnimationFrame(() => bg.classList.add("show"));
  setTimeout(() => (box.querySelector(".tst-sh-body button, .cdlg-row .btn") || x).focus({ preventScroll: true }), 60);
  return { close, box };
}

// =====================================================================
//  Kopplingar
// =====================================================================
(function tstHooks() {
  const prev = typeof klViewChange === "function" ? klViewChange : null;
  window.klViewChange = function (name) {
    if (prev) prev(name);
    if (name !== "inbox" && name !== "snap") { tstIbDeck = null; tstIbBack = null; }
    if (name !== "kl-import") tstKlId = null;
    tstMoreClose();
    titleEl.classList.toggle("tst-longt", name === "kl" && tstLive());
    if (!tstOn()) return;
    if (name === "mycards") setTimeout(tstMyCards, 0);
    if (name === "kl") setTimeout(tstKortlekar, 0);
    if (name === "kl-deck") setTimeout(tstKlDeckView, 0);
    setTimeout(tstNames, 0);
    if (name === "kl-import") setTimeout(tstKlImport, 0);
    if (name === "settings") setTimeout(tstSettings, 0);
    if (name === "inbox") setTimeout(tstInbox, 0);
  };
  window.addEventListener("storage", e => { if (e.key && e.key.endsWith("app.homeTpl")) fgApplyRoot(); });
  setTimeout(() => { fgApplyRoot(); if (currentView === "home" && typeof fgRender === "function") fgRender(); }, 0);
})();
