"use strict";
// =====================================================================
//  🔥 Dagliga belöningar – tryck på streaken (🔥 dagar i rad) på startsidan
// =====================================================================
// Varje dag du övar (streaken är uppnådd för dagen) får du öppna dagens belöning – en gång per dag.
// Dag N i streaken bestämmer belöningen. Den blir långsamt bättre ju längre streaken är:
//  • vanlig dag: mynt + kist-XP (fyller kistmätaren)
//  • var 5:e dag: en kista (från dag 30: en stor kista) + mer mynt
//  • var 10:e dag: en megakista (den största) + dubbla mynt
// Bryts streaken börjar det om från dag 1. Hämtad dag sparas i "app.daily" (synkas, så man inte kan hämta två gånger).

function drState() { const v = load("app.daily", null); return v && typeof v === "object" ? v : { d: "", n: 0 }; }
function drPracticedToday() { return todayCount() > 0; }
// Vilken dag i streaken idag är (räknas även om du inte har övat än – då är det dagen du kan låsa upp)
function drDayToday() { return drPracticedToday() ? currentStreak() : currentStreak() + 1; }
function drClaimedToday() { return drState().d === todayKey(); }
function drCanClaim() { return drPracticedToday() && !drClaimedToday(); }

// Belöningen för dag n i streaken
function drReward(n) {
  n = Math.max(1, Math.floor(n));
  const coins = Math.min(80, 10 + Math.floor(n * 0.8));           // 10 → 18 (dag 10) → 34 (dag 30) → max 80
  const xp = Math.min(50, 10 + Math.floor(n / 2));                  // kist-XP: 10 → max 50
  if (n % 10 === 0) return { n, kind: "chest", chest: "mega", coins: coins * 2, big: 2 };
  if (n % 5 === 0) return { n, kind: "chest", chest: n >= 30 ? "big" : "normal", coins: Math.round(coins * 1.5), big: 1 };
  return { n, kind: "coins", coins, xp, big: 0 };
}

// ---------- Bilder (SVG, inga emojis) ----------
const DR_FLAME = `<svg viewBox="0 0 64 80" class="dr-flame-svg" aria-hidden="true">
  <defs><linearGradient id="drF1" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#e8590c"/><stop offset=".55" stop-color="#ff922b"/><stop offset="1" stop-color="#ffd43b"/></linearGradient>
  <linearGradient id="drF2" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ffd43b"/><stop offset="1" stop-color="#fff3bf"/></linearGradient></defs>
  <path class="dr-fl-out" d="M32 4C36 18 52 26 52 48a20 20 0 0 1-40 0c0-10 5-16 9-21 1 7 4 11 8 12-3-12 0-24 3-35z" fill="url(#drF1)"/>
  <path class="dr-fl-in" d="M32 36c3 7 10 11 10 20a10 10 0 0 1-20 0c0-6 3-9 6-12 0 4 2 6 4 6-1-5-1-10 0-14z" fill="url(#drF2)"/></svg>`;
function drCoinSVG(cls = "") {
  return `<svg viewBox="0 0 48 48" class="dr-coin ${cls}" aria-hidden="true">
    <circle cx="24" cy="26" r="19" fill="#c87f0a"/><circle cx="24" cy="23" r="19" fill="#fcc419" stroke="#e67700" stroke-width="2"/>
    <ellipse cx="18" cy="15" rx="8" ry="5" fill="#fff3bf" opacity=".7"/>
    <circle cx="24" cy="23" r="13" fill="none" stroke="#f59f00" stroke-width="2.5" opacity=".8"/>
    <path d="M24 15l2.4 5 5.4.6-4 3.7 1.1 5.4L24 27l-4.9 2.7 1.1-5.4-4-3.7 5.4-.6z" fill="#fff8db" opacity=".95"/></svg>`;
}
function drXpSVG() {
  return `<svg viewBox="0 0 48 48" class="dr-xp" aria-hidden="true"><path d="M24 3l18 10v22L24 45 6 35V13z" fill="#4dabf7" stroke="#1864ab" stroke-width="3" stroke-linejoin="round"/>
    <text x="24" y="30" text-anchor="middle" font-size="14" font-weight="900" fill="#fff" font-family="system-ui,sans-serif">XP</text></svg>`;
}
function drIcon(r, size = "") {
  const w = el("span", "dr-ic " + size);
  if (r.kind === "chest" && typeof chestSVG === "function") w.innerHTML = chestSVG(CHEST_TYPES[r.chest]);
  else w.innerHTML = drCoinSVG() + (r.coins >= 20 ? drCoinSVG("dr-coin2") : "") + (r.coins >= 40 ? drCoinSVG("dr-coin3") : "");
  return w;
}
function drLabel(r) {
  if (r.kind === "chest") return { normal: "Kista", big: "Stor kista", mega: "Megakista" }[r.chest] || CHEST_TYPES[r.chest].name;
  return `+${r.coins}`;
}

// ---------- Menyn ----------
let drOpenEl = null;
function dailyOpen() {
  if (drOpenEl) return;
  const bg = el("div", "cdlg-bg dr-bg"), box = el("div", "dr");
  box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-label", "Dagliga belöningar");
  bg.append(box); document.body.append(bg); drOpenEl = bg;
  requestAnimationFrame(() => bg.classList.add("show"));
  const close = () => {
    if (!drOpenEl) return;
    drOpenEl = null; bg.classList.remove("show"); document.removeEventListener("keydown", key);
    setTimeout(() => bg.remove(), 220);
    if (typeof currentView !== "undefined" && currentView === "home") drDecorate();
  };
  const key = e => { if (e.key === "Escape" && !document.querySelector(".chest-bg")) close(); };
  document.addEventListener("keydown", key);
  bg.addEventListener("click", e => { if (e.target === bg) close(); });
  drDraw(box, close);
}
function drDraw(box, close, justClaimed = 0) {
  box.innerHTML = "";
  const practiced = drPracticedToday(), claimed = drClaimedToday(), streak = currentStreak();
  const today = drDayToday();
  // Huvud: flamman och streaken
  const head = el("div", "dr-head");
  head.append(el("span", "dr-rays"));
  const fl = el("div", "dr-flame" + (practiced ? "" : " cold")); fl.innerHTML = DR_FLAME;
  const num = el("b", "dr-streak", String(streak));
  fl.append(num);
  const ht = el("div", "dr-htext");
  ht.append(el("small", "", "DAGLIGA BELÖNINGAR"), el("b", "", streak === 1 ? "1 dag i rad" : `${streak} dagar i rad`),
    el("span", "", practiced ? (claimed ? "Dagens belöning är hämtad – snyggt!" : "Streaken är klar för idag – öppna din belöning!") : "Öva idag för att låsa upp dagens belöning"));
  const x = el("button", "dr-x", "✕"); x.type = "button"; x.setAttribute("aria-label", "Stäng"); x.onclick = close;
  head.append(fl, ht, x);
  box.append(head);

  // Rutnätet: den här omgången om 10 dagar (dag 5 är lite bättre, dag 10 är megakistan)
  const start = Math.floor((today - 1) / 10) * 10 + 1;
  const grid = el("div", "dr-grid");
  for (let n = start; n < start + 10; n++) {
    const r = drReward(n);
    const done = n < today || (n === today && claimed);
    const isToday = n === today && !claimed;
    const t = el("div", "dr-tile" + (r.big === 2 ? " mega" : r.big === 1 ? " five" : "") + (done ? " done" : "") + (isToday ? (practiced ? " ready" : " locked") : "") + (n > today ? " future" : ""));
    t.style.setProperty("--i", n - start);
    t.append(el("small", "dr-day", n === today ? "IDAG" : `Dag ${n}`), drIcon(r), el("b", "dr-amt" + (r.kind === "chest" ? " chest" : ""), drLabel(r)));
    if (r.kind === "chest") t.append(el("span", "dr-plus", `+${r.coins}`));
    if (done) { const c = el("span", "dr-check"); c.innerHTML = `<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7"/></svg>`; t.append(c); }
    if (isToday && !practiced) { const l = el("span", "dr-lock"); l.innerHTML = `<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>`; t.append(l); }
    if (isToday && practiced) { t.append(el("span", "dr-ribbon", "ÖPPNA")); t.setAttribute("role", "button"); t.tabIndex = 0; t.onclick = () => drClaim(box, close, t); }
    if (n === today && justClaimed) t.classList.add("just");
    grid.append(t);
  }
  box.append(grid);

  // Nästa stora belöning
  const next = el("div", "dr-next");
  const doneInCycle = Math.max(0, (claimed ? today : today - 1) - start + 1);
  const bar = el("div", "dr-bar"), fill = el("i"); bar.append(fill);
  requestAnimationFrame(() => requestAnimationFrame(() => { fill.style.width = (doneInCycle * 10) + "%"; }));
  const daysLeft = start + 9 - (claimed ? today : today - 1);
  next.append(el("span", "", daysLeft <= 0 ? "Megakistan är hämtad – en ny omgång börjar i morgon!" : `${daysLeft} ${daysLeft === 1 ? "dag" : "dagar"} kvar till megakistan`), bar);
  box.append(next);

  // Knappen
  const btn = el("button", "btn dr-claim");
  btn.type = "button";
  if (claimed) { btn.disabled = true; btn.textContent = `Nästa belöning om ${drUntilMidnight()}`; }
  else if (!practiced) {
    btn.textContent = "Öva för att låsa upp";
    btn.onclick = () => { close(); if (typeof showPracticeMenu === "function" && typeof myCardsDeck === "function") { try { showPracticeMenu({ ...myCardsDeck(cards), back: showHome }); } catch { /* startsidan får duga */ } } };
  } else { btn.textContent = "Öppna dagens belöning"; btn.classList.add("go"); btn.onclick = () => drClaim(box, close, grid.querySelector(".dr-tile.ready")); }
  box.append(btn);
  box.append(el("p", "dr-foot", "Belöningen blir lite bättre för varje dag i rad. Var 5:e dag: en kista. Var 10:e dag: en megakista. Missar du en dag börjar streaken om från dag 1."));
}
function drUntilMidnight() {
  const now = new Date(), m = new Date(now); m.setHours(24, 0, 0, 0);
  const min = Math.max(1, Math.round((m - now) / 60000)), h = Math.floor(min / 60);
  return h ? `${h} h ${min % 60} min` : `${min} min`;
}

// ---------- Hämta dagens belöning ----------
let drBusy = false;
async function drClaim(box, close, tile) {
  if (drBusy || !drCanClaim()) return;
  drBusy = true;
  const n = currentStreak(), r = drReward(n);
  // Sparas direkt – stänger du appen mitt i animationen har du ändå fått allt
  save("app.daily", { d: todayKey(), n });
  earnCoins(r.coins);
  if (r.kind === "coins" && r.xp && typeof chAdd === "function") chAdd(r.xp);
  try {
    if (tile) { tile.classList.add("opening"); await drSleep(520); }
    if (r.kind === "chest") {
      await drChestGift(CHEST_TYPES[r.chest], `Dag ${n} · dagens belöning`);
      if (r.coins) toast(`🪙 +${r.coins} mynt från dag ${n}`);
    } else await drReveal(box, r);
  } finally {
    drBusy = false;
    if (drOpenEl && box.isConnected) drDraw(box, close, n);
    if (typeof refreshMascotBits === "function") refreshMascotBits();
  }
}
const drSleep = ms => new Promise(res => setTimeout(res, typeof animOn === "function" && !animOn() ? Math.min(ms, 60) : ms));
// Mynt-dagar: en ruta med strålar, myntet studsar in och siffrorna räknas upp
function drReveal(box, r) {
  return new Promise(resolve => {
    const ov = el("div", "dr-reveal");
    ov.append(el("span", "dr-rays dr-rays-big"));
    const c = el("div", "dr-rv-coin"); c.innerHTML = drCoinSVG("dr-cbig"); ov.append(c);
    for (let i = 0; i < 8; i++) { const s = el("i", "dr-spark"); s.style.setProperty("--a", (i * 45) + "deg"); ov.append(s); }
    const rows = el("div", "dr-rv-rows");
    const coinRow = el("div", "dr-rv-row"); coinRow.innerHTML = drCoinSVG("dr-csm"); const cv = el("b", "", "+0"); coinRow.append(cv, el("span", "", "mynt"));
    rows.append(coinRow);
    let xv = null;
    if (r.xp) { const xr = el("div", "dr-rv-row"); xr.innerHTML = drXpSVG(); xv = el("b", "", "+0"); xr.append(xv, el("span", "", "kist-XP")); rows.append(xr); }
    ov.append(el("small", "dr-rv-day", `Dag ${r.n}`), rows, el("span", "dr-rv-tap", "Tryck för att fortsätta"));
    box.append(ov);
    requestAnimationFrame(() => ov.classList.add("show"));
    try { if (typeof sfx === "function") sfx("coin"); } catch { /* inget ljud */ }
    const t0 = performance.now();
    const step = now => {
      const k = Math.min(1, (now - t0) / 900), e = 1 - Math.pow(1 - k, 3);
      cv.textContent = "+" + Math.round(r.coins * e);
      if (xv) xv.textContent = "+" + Math.round(r.xp * e);
      if (k < 1 && ov.isConnected) requestAnimationFrame(step);
    };
    setTimeout(() => requestAnimationFrame(step), 300);
    let ready = false;
    setTimeout(() => { ready = true; ov.classList.add("ready"); }, 700);
    ov.addEventListener("click", e => { e.stopPropagation(); if (!ready) return; ov.classList.remove("show"); setTimeout(() => { ov.remove(); resolve(); }, 220); });
  });
}
// Kist-dagar: samma kistöppning som vanligt (tryck dig igenom), men med en bestämd kista
async function drChestGift(type, subText) {
  const bg = el("div", "chest-bg");
  bg.append(el("div", "ch-rays-bg"));
  const top = el("div", "ch-top"), title = el("b", "ch-title"), sub = el("span", "ch-sub");
  top.append(title, sub);
  const stage = el("div", "ch-stage"), hint = el("div", "ch-hint");
  bg.append(top, stage, hint);
  document.body.append(bg);
  requestAnimationFrame(() => bg.classList.add("show"));
  let tapRes = null, skip = false;
  const tap = () => new Promise(r => { tapRes = r; });
  const go = () => { const f = tapRes; tapRes = null; f?.(); };
  bg.addEventListener("click", go);
  const key = e => {
    if (e.key === "Escape") { e.preventDefault(); skip = true; go(); }
    else if (e.key === " " || e.key === "Enter") { e.preventDefault(); go(); }
  };
  document.addEventListener("keydown", key);
  try {
    const loot = chRoll(type);
    chApply(loot);
    title.textContent = type.name;
    sub.textContent = `${subText} · ${loot.length} saker inuti`;
    await chOne(bg, stage, hint, type, loot, tap, () => skip);
    hint.textContent = "";
    chSummary(bg, loot, "Tryck för att stänga");
    await chSleep(450);
    await tap();
  } finally {
    document.removeEventListener("keydown", key);
    chClose(bg);
  }
}

// ---------- Startsidan: streaken blir en knapp med en röd prick när belöningen väntar ----------
function drDecorate() {
  const chip = typeof view !== "undefined" && view.querySelector(".streak-chip");
  if (!chip) return;
  chip.setAttribute("role", "button"); chip.tabIndex = 0;
  chip.classList.add("dr-chip");
  chip.setAttribute("aria-label", "Dagliga belöningar");
  chip.onclick = dailyOpen;
  chip.onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); dailyOpen(); } };
  let dot = chip.querySelector(".dr-dot");
  if (!dot) { dot = el("span", "dr-dot"); dot.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="10" width="16" height="10" rx="2"/><path d="M3 7h18v3H3z M12 7v13 M12 7c-2-4-7-4-6-1 1 2 6 1 6 1z M12 7c2-4 7-4 6-1-1 2-6 1-6 1z"/></svg>`; chip.append(dot); }
  const can = drCanClaim();
  dot.classList.toggle("on", can);
  chip.classList.toggle("dr-ready", can);
  chip.title = can ? "Dagens belöning väntar – tryck för att öppna!" : drClaimedToday() ? "Dagens belöning är hämtad – tryck för att se kommande belöningar" : "Öva idag för att låsa upp dagens belöning – tryck för att se belöningarna";
}
(function drHooks() {
  const prev = typeof klViewChange === "function" ? klViewChange : null;
  window.klViewChange = function (name) {
    if (prev) prev(name);
    if (name === "home") setTimeout(drDecorate, 0);
  };
  // Första övningen för dagen låser upp belöningen – säg till en gång
  if (typeof awardPractice === "function") {
    const real = awardPractice;
    awardPractice = function (...a) {
      const before = drPracticedToday();
      const r = real.apply(this, a);
      if (!before && drPracticedToday() && !drClaimedToday()) setTimeout(() => toast("🔥 Streaken är klar för idag – dagens belöning väntar på startsidan!"), 900);
      return r;
    };
  }
  setTimeout(() => { if (typeof currentView !== "undefined" && currentView === "home") drDecorate(); }, 0);
})();
