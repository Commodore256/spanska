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
// Hämtade dagar: { "ÅÅÅÅ-MM-DD": dag i streaken } (de senaste ~400)
function drHistory() {
  const st = drState(), h = st.h && typeof st.h === "object" ? { ...st.h } : {};
  if (st.d && h[st.d] == null) h[st.d] = st.n || 0;
  return h;
}
// Datumet för dag n i streaken, räknat från dagens dag t
function drDateOf(n, t) { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + (n - t)); return d; }
const DR_MON = ["jan", "feb", "mar", "apr", "maj", "jun", "jul", "aug", "sep", "okt", "nov", "dec"];
function drDateText(d) { return `${d.getDate()} ${DR_MON[d.getMonth()]}`; }
function drPracticedToday() { return todayCount() > 0; }
// Vilken dag i streaken idag är (räknas även om du inte har övat än – då är det dagen du kan låsa upp)
function drDayToday() { return drPracticedToday() ? currentStreak() : currentStreak() + 1; }
function drClaimedToday() { return drState().d === todayKey(); }
// Dagar i streaken (före idag) vars belöning inte har hämtats – de kan alltid hämtas i efterhand
function drMissed() {
  const today = drDayToday(), h = drHistory(), out = [];
  for (let n = 1; n < today; n++) if (h[todayKey(drDateOf(n, today))] == null) out.push(n);
  return out;
}
function drTodayReady() { return drPracticedToday() && !drClaimedToday(); }
function drCanClaim() { return drTodayReady() || drMissed().length > 0; }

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

  // Kalendern: en sida per omgång om 10 dagar (dag 5 är lite bättre, dag 10 är megakistan).
  // Svep (eller ‹ ›) för att se tidigare och kommande dagar.
  const start = Math.floor((today - 1) / 10) * 10 + 1, cur = (start - 1) / 10;
  const first = Math.max(0, cur - 30), last = cur + 5;
  const hist = drHistory();
  const nav = el("div", "dr-nav");
  const prevB = el("button", "dr-navb", "‹"), nextB = el("button", "dr-navb", "›"), lab = el("button", "dr-navl");
  prevB.type = nextB.type = lab.type = "button";
  prevB.setAttribute("aria-label", "Tidigare dagar"); nextB.setAttribute("aria-label", "Kommande dagar");
  nav.append(prevB, lab, nextB);
  const pager = el("div", "dr-pager");
  for (let pg = first; pg <= last; pg++) {
    const page = el("div", "dr-grid dr-page" + (pg === cur ? " cur" : ""));
    page.dataset.pg = pg;
    for (let n = pg * 10 + 1; n <= pg * 10 + 10; n++) {
      const r = drReward(n), date = drDateOf(n, today), key = todayKey(date);
      const isToday = n === today, past = n < today;
      const got = (isToday && claimed) || (past && hist[key] != null);
      const t = el("div", "dr-tile" + (r.big === 2 ? " mega" : r.big === 1 ? " five" : "") + (got ? " done" : "") + (past && !got ? " ready back" : "")
        + (isToday && !claimed ? (practiced ? " ready" : " locked") : "") + (n > today ? " future" : ""));
      t.style.setProperty("--i", pg === cur ? n - pg * 10 - 1 : 0);
      t.dataset.n = n;
      if (pg !== cur) t.classList.add("noanim");
      t.append(el("small", "dr-day", isToday ? "IDAG" : `Dag ${n}`), drIcon(r), el("b", "dr-amt" + (r.kind === "chest" ? " chest" : ""), drLabel(r)));
      if (r.kind === "chest") t.append(el("span", "dr-plus", `+${r.coins}`));
      t.append(el("small", "dr-date", drDateText(date)));
      if (got) { const c = el("span", "dr-check"); c.innerHTML = `<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7"/></svg>`; t.append(c); }
      if (past && !got) {
        t.title = "Du glömde hämta den här – tryck för att hämta den nu";
        t.append(el("span", "dr-ribbon", "HÄMTA")); t.setAttribute("role", "button"); t.tabIndex = 0;
        t.onclick = () => drClaim(box, close, t, n);
      }
      if (isToday && !claimed && !practiced) { const l = el("span", "dr-lock"); l.innerHTML = `<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>`; t.append(l); }
      if (isToday && !claimed && practiced) { t.append(el("span", "dr-ribbon", "ÖPPNA")); t.setAttribute("role", "button"); t.tabIndex = 0; t.onclick = () => drClaim(box, close, t, n); }
      if (justClaimed === n) t.classList.add("just");
      page.append(t);
    }
    pager.append(page);
  }
  box.append(nav, pager);
  // Vilken sida syns? Uppdatera rubriken och pilarna
  const pageNow = () => first + Math.round(pager.scrollLeft / Math.max(1, pager.clientWidth));
  const setLabel = () => {
    const pg = pageNow(), a = pg * 10 + 1, b = a + 9;
    lab.innerHTML = "";
    lab.append(el("b", "", `Dag ${a}–${b}`), el("small", "", pg === cur ? "Den här omgången" : `${drDateText(drDateOf(a, today))} – ${drDateText(drDateOf(b, today))}` + (pg !== cur ? " · tryck för idag" : "")));
    lab.classList.toggle("away", pg !== cur);
    prevB.disabled = pg <= first; nextB.disabled = pg >= last;
  };
  const goPage = (pg, smooth = true) => pager.scrollTo({ left: (pg - first) * pager.clientWidth, behavior: smooth && animOn() ? "smooth" : "auto" });
  prevB.onclick = () => goPage(pageNow() - 1);
  nextB.onclick = () => goPage(pageNow() + 1);
  lab.onclick = () => goPage(cur);
  let st = 0;
  pager.addEventListener("scroll", () => { clearTimeout(st); st = setTimeout(setLabel, 60); }, { passive: true });
  // Med musen: dra i sidled (på mobilen sköter fingret svepningen)
  let drag = null;
  pager.addEventListener("pointerdown", e => {
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    drag = { x: e.clientX, left: pager.scrollLeft, moved: false, id: e.pointerId };
  });
  pager.addEventListener("pointermove", e => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    if (!drag.moved && Math.abs(dx) < 6) return;
    if (!drag.moved) { drag.moved = true; pager.classList.add("dragging"); try { pager.setPointerCapture(drag.id); } catch { /* går inte alltid */ } }
    pager.scrollLeft = drag.left - dx;
  });
  pager.addEventListener("pointercancel", () => { drag = null; pager.classList.remove("dragging"); });
  pager.addEventListener("pointerup", e => {
    if (!drag) return;
    const d = drag; drag = null;
    if (!d.moved) return;
    pager.classList.remove("dragging");
    const dx = e.clientX - d.x, w = pager.clientWidth;
    const base = first + Math.round(d.left / w);
    goPage(Math.abs(dx) > w * 0.18 ? base + (dx < 0 ? 1 : -1) : base);
    // Ett drag ska inte räknas som ett tryck på en ruta
    pager.addEventListener("click", ev => { ev.stopPropagation(); ev.preventDefault(); }, { capture: true, once: true });
  });
  pager.addEventListener("keydown", e => {
    if (e.key === "ArrowLeft") { e.preventDefault(); goPage(pageNow() - 1); }
    if (e.key === "ArrowRight") { e.preventDefault(); goPage(pageNow() + 1); }
  });
  pager.tabIndex = 0;
  requestAnimationFrame(() => { goPage(cur, false); setLabel(); });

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
  const missed = drMissed();
  if (missed.length && !(practiced && !claimed)) {
    // Glömda belöningar: hämta den äldsta först
    const m = missed[0];
    btn.textContent = missed.length === 1 ? `Hämta glömd belöning (dag ${m})` : `Hämta glömda belöningar (${missed.length} st)`;
    btn.classList.add("go");
    btn.onclick = () => drClaim(box, close, box.querySelector(`.dr-tile[data-n="${m}"]`), m);
  }
  else if (claimed) { btn.disabled = true; btn.textContent = `Nästa belöning om ${drUntilMidnight()}`; }
  else if (!practiced) {
    btn.textContent = "Öva för att låsa upp";
    btn.onclick = () => { close(); if (typeof showPracticeMenu === "function" && typeof myCardsDeck === "function") { try { showPracticeMenu({ ...myCardsDeck(cards), back: showHome }); } catch { /* startsidan får duga */ } } };
  } else { btn.textContent = "Öppna dagens belöning"; btn.classList.add("go"); btn.onclick = () => drClaim(box, close, box.querySelector(`.dr-tile[data-n="${today}"]`), today); }
  box.append(btn);
  box.append(el("p", "dr-foot", "Belöningen blir lite bättre för varje dag i rad. Var 5:e dag: en kista. Var 10:e dag: en megakista. Glömmer du att hämta en dag kan du hämta den i efterhand. Missar du att öva en dag börjar streaken om från dag 1."));
}
function drUntilMidnight() {
  const now = new Date(), m = new Date(now); m.setHours(24, 0, 0, 0);
  const min = Math.max(1, Math.round((m - now) / 60000)), h = Math.floor(min / 60);
  return h ? `${h} h ${min % 60} min` : `${min} min`;
}

// ---------- Hämta dagens belöning ----------
let drBusy = false;
async function drClaim(box, close, tile, n) {
  if (drBusy) return;
  const today = drDayToday();
  n = n || today;
  const isToday = n === today;
  // Idag: bara om du har övat. Tidigare dagar i streaken: bara om de inte redan är hämtade.
  if (isToday ? !drTodayReady() : !drMissed().includes(n)) return;
  drBusy = true;
  const r = drReward(n), key = todayKey(drDateOf(n, today)), st = drState();
  // Sparas direkt – stänger du appen mitt i animationen har du ändå fått allt
  const h = drHistory(); h[key] = n;
  const keep = Object.keys(h).sort().slice(-400);
  save("app.daily", { d: isToday ? todayKey() : (st.d || ""), n: isToday ? n : (st.n || 0), h: Object.fromEntries(keep.map(k => [k, h[k]])) });
  earnCoins(r.coins);
  if (r.kind === "coins" && r.xp && typeof chAdd === "function") chAdd(r.xp);
  try {
    if (tile) { tile.classList.add("opening"); await drSleep(520); }
    if (r.kind === "chest") {
      await drChestGift(CHEST_TYPES[r.chest], isToday ? `Dag ${n} · dagens belöning` : `Dag ${n} · glömd belöning`);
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
    sub.textContent = `${subText} · ${loot.length} ${loot.length === 1 ? "sak" : "saker"} inuti`;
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
  chip.title = can ? (drTodayReady() ? "Dagens belöning väntar – tryck för att öppna!" : "Du har glömda belöningar att hämta – tryck för att öppna!") : drClaimedToday() ? "Dagens belöning är hämtad – tryck för att se kommande belöningar" : "Öva idag för att låsa upp dagens belöning – tryck för att se belöningarna";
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

// =====================================================================
//  ⚡ Dagens utmaning – efter dagens första avklarade övning
// =====================================================================
// När du har klarat en övning (showDone) och sedan kommer tillbaka till startsidan väntar appen 1 s
// och frågar om du vill köra en snabb genomgång av dina 5 svåraste ord (övade men inte inlärda).
// "Nej" går att trycka på först efter 1 s. Frågan kommer högst en gång per dag och konfig.
function dcHardest(n = 5) {
  const score = c => c.box * 2 - 3 * (c.wrong || 0) / Math.max(1, c.seen || 0) - (c.wrong || 0) * 0.05;
  return cards.filter(c => c.sv && c.es && isHardWord(c)).sort((a, b) => score(a) - score(b)).slice(0, n);
}
// Anropas när en övning är klar
function dcMarkDone() { if (load(lsKey("dcAsked"), "") !== todayKey()) save(lsKey("dcPend"), todayKey()); }
// Anropas när startsidan ritas
function dcMaybeOffer() {
  if (load("app.obLater", 0) === 1) return;   // de sista frågorna i välkomstguiden kommer först
  const t = todayKey();
  if (load(lsKey("dcPend"), "") !== t || load(lsKey("dcAsked"), "") === t) return;
  setTimeout(() => {
    if (currentView !== "home" || document.querySelector(".cdlg-bg") || load(lsKey("dcAsked"), "") === t) return;
    const hard = dcHardest();
    if (hard.length < 2) return;   // för få övade ord än – fråga en annan dag
    save(lsKey("dcAsked"), t); save(lsKey("dcPend"), "");
    dcDialog(hard);
  }, 1000);
}
function dcDialog(hard) {
  const bg = el("div", "cdlg-bg dc-bg"), box = el("div", "cdlg dc-box");
  box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true");
  const n = hard.length;
  if (typeof obSay === "function") box.append(obSay(`Bra jobbat idag! Vill du ta en snabb utmaning med dina ${n} svåraste ord?`, "happy"));
  box.append(el("h2", "ib-q-h dc-h", "⚡ Dagens utmaning"));
  const chips = el("div", "dc-words");
  hard.forEach((c, i) => { const s = el("span", "dc-word", c.es || c.sv); s.style.setProperty("--i", i); chips.append(s); });
  box.append(chips);
  const opts = el("div", "ib-q-opts");
  const mk = (ic, label, sub, i) => {
    const b = el("button", "ob-opt ib-q-opt"); b.type = "button"; b.style.setProperty("--i", i);
    b.append(el("span", "ob-opt-ic", ic));
    const tx = el("span", "ob-opt-tx"); tx.append(document.createTextNode(label), el("small", "ib-q-sub", sub)); b.append(tx);
    opts.append(b); return b;
  };
  const yes = mk("⚡", "Ja, kör!", `${n} ord · tar ungefär en minut`, 0);
  const no = mk("🌙", "Nej, inte nu", "Du får frågan igen i morgon", 1);
  no.disabled = true; no.classList.add("dc-wait");
  box.append(opts); bg.append(box); document.body.append(bg);
  requestAnimationFrame(() => bg.classList.add("show"));
  setTimeout(() => { no.disabled = false; no.classList.remove("dc-wait"); }, 1000);
  const close = () => { bg.classList.remove("show"); setTimeout(() => bg.remove(), 220); };
  no.onclick = () => { if (typeof sfx === "function") sfx("select"); close(); };
  yes.onclick = () => {
    if (typeof sfx === "function") sfx("select");
    yes.classList.add("on"); close();
    const ids = new Set(hard.map(c => c.id));
    const mk = () => ({ ...myCardsDeck(cards.filter(c => ids.has(c.id))), name: "⚡ Dagens utmaning", back: showHome, all: true, refresh: mk });
    setTimeout(() => runCards(mk()), animOn() ? 250 : 0);
  };
}
