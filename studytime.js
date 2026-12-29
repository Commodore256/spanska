"use strict";
// =====================================================================
//  ⏱ Plugg-tid – hur länge du har övat, per dag och konfig
// =====================================================================
// Tiden räknas i alla övningslägen, när du chattar med AI:n och när du läser eller skriver i
// dokumenten (Notes) – men inte i menyer, listor eller inställningar.
// Rör du varken mus, tangentbord eller skärm på 1 minut slutar klockan gå – t.ex. om du
// glömmer att gå ur en övning. Den startar igen så fort du rör något.
// Sparas i "app.days": dag.t = sekunder totalt, dag.c[konfig].t = sekunder per konfig (synkas).

const STUDY_VIEWS = new Set(["cards", "write", "hard", "mc", "memory", "listen", "speak", "verbs",
  "adv-lesson", "smart-play", "exam-run", "exam-result", "math-play", "sentence"]);
// AI-chatten och dokumenten räknas oavsett vilken vy som ligger bakom
function studyPanelOpen() { return !!document.querySelector(".chat-panel.open, .notes-panel.open"); }
// Är du någonstans där man pluggar? (kistöppningen och inloggningen räknas inte)
function studyPlace() {
  if (document.body.classList.contains("login-mode") || document.querySelector(".chest-bg")) return false;
  return STUDY_VIEWS.has(currentView) || studyPanelOpen();
}
const STUDY_IDLE_MS = 60000;
const STUDY_FLUSH_MS = 30000;

let stAct = Date.now(), stTickAt = Date.now(), stBuf = 0, stBufCfg = null, stBufDay = null, stFlushAt = Date.now(), stOn = false;
for (const ev of ["pointerdown", "pointermove", "keydown", "wheel", "touchstart", "input", "scroll"]) {
  addEventListener(ev, () => { stAct = Date.now(); }, { capture: true, passive: true });
}
function studyActive(now = Date.now()) {
  return studyPlace() && !document.hidden && now - stAct <= STUDY_IDLE_MS;
}
// Sparar det som har räknats sedan sist (hela sekunder; resten följer med till nästa gång)
function studyFlush() {
  const sec = Math.floor(stBuf / 1000);
  stFlushAt = Date.now();
  if (!sec || !stBufDay || !stBufCfg) return;
  stBuf -= sec * 1000;
  const days = getDays(), d = days[stBufDay] = days[stBufDay] || { n: 0, xp: 0 };
  d.t = (d.t || 0) + sec;
  d.c = d.c || {};
  const c = d.c[stBufCfg] = d.c[stBufCfg] || { xp: 0, n: 0, ms: 0 };
  c.t = (c.t || 0) + sec;
  save("app.days", days);
}
// Dagsmål i minuter: firas när tiden är nådd, mitt i övningen (en gång per dag)
let stGoalDay = null;
function studyGoalCheck(day) {
  if (getDays()[day]?.goalHit) { stGoalDay = day; return; }
  if (studySecToday() < getGoalMin() * 60) return;
  stGoalDay = day;
  studyFlush();
  const days = getDays(); days[day] = { ...(days[day] || {}), goalHit: true }; save("app.days", days);
  const fresh = addTotal("goalDays");
  if (typeof earnCoins === "function" && typeof COIN_GOAL !== "undefined") earnCoins(COIN_GOAL);
  if (typeof mascotEvent === "function") mascotEvent({ mood: "celebrate", title: "🎯 Dagsmålet nått!", text: `${goalLabel()} idag. ${phr("nice")}`, coins: COIN_GOAL, big: true });
  toast(`🎯 Dagsmålet nått! ${goalLabel()} idag`);   // syns direkt – bläckfiskens ruta kommer när övningen är klar
  if (typeof sfx === "function") sfx("goal");
  announceAch(fresh);
}
function studyTick() {
  const now = Date.now(), dt = Math.max(0, Math.min(now - stTickAt, 3000));
  stTickAt = now;
  const on = studyActive(now), day = todayKey();
  // Ny dag eller annan konfig: spara det gamla där det hör hemma först
  if (stBuf && (stBufCfg !== activeId || stBufDay !== day)) { studyFlush(); stBuf = 0; }
  if (on) { stBuf += dt; stBufCfg = activeId; stBufDay = day; }
  if (stBuf >= 1000 && (!on || now - stFlushAt > STUDY_FLUSH_MS)) studyFlush();
  if (on && goalUnit() === "min" && stGoalDay !== day) studyGoalCheck(day);
  if (on !== stOn) {
    const idle = studyPlace() && !on && !document.hidden;
    if (stOn && idle) toast("⏸ Plugg-tiden pausas – du har inte rört något på en minut");
    stOn = on; document.body.classList.toggle("study-idle", idle);
  }
}
setInterval(studyTick, 1000);
document.addEventListener("visibilitychange", () => { if (document.hidden) { studyTick(); studyFlush(); } });
addEventListener("pagehide", () => { studyTick(); studyFlush(); });

// Sekunder idag (sparat + det som räknas just nu), totalt eller för en konfig
function studySecToday(cfgId = null) {
  const d = getDays()[todayKey()] || {};
  const saved = cfgId ? (d.c?.[cfgId]?.t || 0) : (d.t || 0);
  const live = stBufDay === todayKey() && (!cfgId || stBufCfg === cfgId) ? Math.floor(stBuf / 1000) : 0;
  return saved + live;
}
// 3720 → "1 h 2 min", 300 → "5 min", 20 → "<1 min"
function fmtDur(sec) {
  sec = Math.max(0, Math.round(sec || 0));
  if (!sec) return "0 min";
  if (sec < 60) return "<1 min";
  const m = Math.round(sec / 60), h = Math.floor(m / 60), r = m % 60;
  return h ? `${h} h${r ? ` ${r} min` : ""}` : `${m} min`;
}

// ---------- Diagrammet (samma som XP-kursen, men med tid) ----------
const TK_TIME = {
  id: "time", hidden: new Set(), label: "Plugg-tid per dag och ämne", padLeft: 46,
  val: v => (v?.t || 0) / 60, total: p => (p.t || 0) / 60,
  fmt: v => fmtDur(v * 60), head: v => [fmtDur(v * 60), "pluggat idag"],
  axis: v => !v ? "0" : v >= 60 ? `${String(+(v / 60).toFixed(v % 60 ? 1 : 0)).replace(".", ",")} h` : `${Math.round(v)} min`,
  diff: d => (d > 0 ? "+" : d < 0 ? "−" : "") + fmtDur(Math.abs(d) * 60),
  minTop: 10, top: max => [10, 15, 20, 30, 45, 60, 90, 120, 180, 240, 300, 360, 480, 600, 720, 900, 1200, 1440].find(t => t >= max) || Math.ceil(max / 60) * 60,
  table: ["Dag", "Plugg-tid", "Kort övade"], row: p => [fmtDur(p.t), p.n],
  sub: p => p.n ? `${p.n} kort övade` : "", rowSub: v => v.n ? `${v.n} kort` : "",
  has: v => v && v.t >= 30, empty: "Inget pluggande den dagen"
};
const TIME_ICON = `<svg viewBox="0 0 48 48" aria-hidden="true" class="tt-ic">
  <circle cx="24" cy="26" r="17" fill="#fff" stroke="currentColor" stroke-width="3.5"/>
  <path d="M20 5h8 M24 5v4 M37 11l3-3" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/>
  <path class="tt-hand" d="M24 26V15" stroke="#e8590c" stroke-width="3.5" stroke-linecap="round"/>
  <path class="tt-hand2" d="M24 26l7 4" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>
  <circle cx="24" cy="26" r="2.6" fill="currentColor"/></svg>`;
function timeChartEl() {
  const box = el("div", "ticker tt-card");
  box.dataset.chart = "time";
  box.innerHTML = `
    <div class="ticker-head">
      <div class="tt-headl"><span class="tt-badge">${TIME_ICON}</span>
        <div><small class="muted">⏱ PLUGG-TID · tid i övningarna per ämne</small>
        <div class="ticker-val"><b class="tk-val">0 min</b> <span class="tk-unit">pluggat idag</span></div></div></div>
      <div class="tk-change"></div>
    </div>
    <div class="tt-sums"></div>
    <div class="tk-ranges" role="group" aria-label="Tidsperiod">
      <button class="chip" data-range="7">7 D</button><button class="chip" data-range="30">30 D</button>
      <button class="chip" data-range="90">90 D</button><button class="chip" data-range="all">Allt</button>
    </div>
    <div class="tk-chart"></div>
    <div class="tk-legend"></div>
    <p class="muted small tk-hint">Räknar bara tiden när du övar. Rör du inget på en minut pausas klockan.</p>
    <details class="tk-table"><summary>Visa som tabell</summary><table></table></details>`;
  return box;
}
// Ritar plugg-tid-kortet i en ruta (startsidan och Märken & statistik)
function drawTimeCard(slot) {
  if (!slot) return;
  slot.innerHTML = "";
  const card = timeChartEl();
  slot.append(card);
  let range = load("app.timeRange", "7");
  const chips = card.querySelectorAll(".tk-ranges .chip");
  const sums = () => {
    const s = card.querySelector(".tt-sums"), data = xpSeries(range === "all" ? "all" : range);
    const tot = data.reduce((t, p) => t + (p.t || 0), 0), daysOn = data.filter(p => (p.t || 0) >= 60).length;
    s.innerHTML = "";
    // Snitt per dag = all tid delat på alla dagar i perioden (även dagar utan plugg)
    const avg = data.length ? tot / data.length : 0;
    for (const [v, l, cls] of [[fmtDur(tot), range === "all" ? "totalt" : `senaste ${data.length} dagarna`],
      [fmtDur(avg), range === "all" ? "snitt per dag" : `snitt per dag (${data.length} d)`, "avg"],
      [fmtDur(daysOn ? tot / daysOn : 0), "per pluggdag"], [String(daysOn), daysOn === 1 ? "dag med plugg" : "dagar med plugg"]]) {
      const t = el("div", "tt-sum" + (cls ? " " + cls : "")); t.append(el("b", "", v), el("small", "", l)); s.append(t);
    }
  };
  const draw = () => { chips.forEach(c => c.classList.toggle("active", c.dataset.range === String(range))); sums(); drawDayChart(card, range, TK_TIME); };
  chips.forEach(c => c.onclick = () => { range = c.dataset.range; save("app.timeRange", range); draw(); });
  // Diagrammet behöver veta hur brett det är: rita när kortet syns
  requestAnimationFrame(draw);
}

// ---------- Kopplingar ----------
function studyOnView(name) {
  if (currentView !== name || (name !== "home" && name !== "ach")) return;
  drawTimeCard(view.querySelector(name === "home" ? "#homeTime" : "#achTime"));
  if (name === "home") { studyCompact(view.querySelector("#homeTime")); studyHomeTile(); }
}
(function studyHooks() {
  const prev = typeof klViewChange === "function" ? klViewChange : null;
  window.klViewChange = function (name) {
    if (prev) prev(name);
    setTimeout(() => studyOnView(name), 0);
  };
})();
// Startsidan visar bara själva diagrammet – tryck för all info (i en ruta)
function studyCompact(slot) {
  const card = slot?.querySelector(".tt-card");
  if (!card) return;
  card.classList.add("tt-compact");
  card.setAttribute("role", "button"); card.tabIndex = 0;
  card.setAttribute("aria-label", "Plugg-tid – tryck för mer information");
  const cap = el("div", "tt-cap");
  cap.innerHTML = `<b>⏱ Plugg-tid</b><span>${fmtDur(studySecToday())} idag · tryck för mer</span>`;
  card.prepend(cap);
  const open = () => studyTimeDialog();
  card.addEventListener("click", open);
  card.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); } });
}
function studyTimeDialog() {
  document.querySelector(".tt-bg")?.remove();
  const bg = el("div", "cdlg-bg tt-bg"), d = el("div", "cdlg tt-dlg"), slot = el("div");
  const x = el("button", "tm-x tt-x", "✕"); x.type = "button"; x.setAttribute("aria-label", "Stäng");
  d.append(x, slot); bg.append(d); document.body.append(bg);
  requestAnimationFrame(() => bg.classList.add("show"));
  const close = () => { bg.classList.remove("show"); setTimeout(() => bg.remove(), 200); };
  x.onclick = close; bg.onclick = e => { if (e.target === bg) close(); };
  drawTimeCard(slot);
}
// Rutan "⏱ idag" i panelen på startsidan
function studyHomeTile() {
  const t = view.querySelector("#cntTime");
  if (!t) return;
  t.textContent = fmtDur(studySecToday());
  const tile = t.closest("button");
  if (tile) tile.onclick = () => {
    studyTimeDialog();
  };
}
// Appen visar startsidan innan den här filen har laddats
setTimeout(() => studyOnView(currentView), 0);
