"use strict";
// =====================================================================
//  Startsidan som sidor bredvid varandra: 👕 garderob & butik ← 🏠 Hem → 🗺️ Äventyr
// =====================================================================
// Svep åt vänster för äventyret, åt höger för garderoben. Sidorna finns
// redan där bredvid varandra, så de följer fingret när du sveper. Menyn längst ner visar var du är (och går att trycka på).
// Klassrummet (teacher.js) är en beta och ligger under ⚙ → Beta. tchOut() säger om det ska vara en sida här.

const PG_ALL = [
  { id: "mascot", name: "Garderob & butik", icon: "👕" },
  { id: "home", name: "Hem", icon: "🏠" },
  { id: "teach", name: "Klassrummet", icon: "🎓" },
  { id: "adv", name: "Äventyr", icon: "🗺️" }
];
const PG_PAGES = PG_ALL.slice();
// Vilka sidor som finns i den här konfigen (samma objekt, så att namnbyten följer med)
function pgSetPages() {
  const list = PG_ALL.filter(p => p.id !== "teach" || (typeof tchOut === "function" && tchOut()));
  PG_PAGES.length = 0; PG_PAGES.push(...list);
}
function pgIdx(id) { return PG_PAGES.findIndex(p => p.id === id); }
let pgIndex = 1, pgEl = null, pgTrack = null, pgFromAdv = false, pgFilling = false;

// Kör en vy-funktion (t.ex. showAdventure) men lägger innehållet i en sida i stället för att byta vy
function pgFill(slide, fn) {
  const realRender = render, keep = { title: titleEl.textContent, goBack, reopen }, bodyAdv = document.body.classList.contains("adv-bg");
  pgFilling = true;
  slide.dataset.filled = "1";
  render = tplId => { slide.replaceChildren(document.getElementById(tplId).content.cloneNode(true)); };
  try { fn(); } catch (e) { console.warn("Sidan kunde inte ritas:", e); }
  finally {
    render = realRender; pgFilling = false;
    titleEl.textContent = keep.title; goBack = keep.goBack; reopen = keep.reopen;
    document.body.classList.toggle("adv-bg", bodyAdv);
  }
}
function pgTitle(i) {
  if (PG_PAGES[i].id === "adv") return "Äventyr";
  if (PG_PAGES[i].id === "teach") return "🎓 Klassrummet";
  if (PG_PAGES[i].id === "mascot") return `${mascotName()} 🐙`;
  return homeTitle();
}
// Sidorna bredvid ritas när telefonen har tid över (inte samtidigt som startsidan) – eller direkt om du sveper dit
const PG_FILL = {
  adv: s => { pgFill(s, () => showAdventure({ back: showHome })); const coins = s.querySelector("#advCoins"); if (coins) coins.textContent = getCoins(); },
  mascot: s => pgFill(s, () => showMascot("inv")),
  teach: s => { if (typeof tchLobbyBuild === "function") tchLobbyBuild(s); }
};
function pgEnsure(i) {
  const s = pgTrack && alive(pgTrack) ? pgTrack.children[i] : null;
  if (!s || s.dataset.filled || !PG_FILL[s.dataset.page]) return;
  PG_FILL[s.dataset.page](s);
  if (typeof pgSettle === "function" && !pgDrag && !pgEl.classList.contains("moving")) pgSettle(120);   // nyss ritad: får vila när höjden är känd
}
function pgIdle(fn) {
  const run = () => { if (pgTrack && alive(pgTrack) && currentView === "home") fn(); };
  if ("requestIdleCallback" in window) requestIdleCallback(run, { timeout: 1500 }); else setTimeout(run, 400);
}
// Sidorna som inte syns vilar (.pg-far i style.css). Bara den du sveper mot väcks – de andra får vila tills svepet är klart.
const PG_CV = !!window.CSS?.supports?.("content-visibility", "hidden");
let pgDrag = false;
function pgWake(i) {
  const s = pgTrack?.children[i]; if (!s) return;
  for (const c of s.children) if (c.classList.contains("pg-far")) c.classList.remove("pg-far");
}
function pgRest() {
  if (!pgTrack || !alive(pgTrack) || pgDrag || pgEl.classList.contains("moving")) return;
  [...pgTrack.children].forEach((s, j) => { if (PG_CV) for (const c of s.children) { if (j !== pgIndex && !c.classList.contains("pg-far")) pgFinish(c); c.classList.toggle("pg-far", j !== pgIndex); } else s.inert = j !== pgIndex; });
}
// Sakerna som tonar in blir klara innan sidan får vila (annars tonar de in mitt i nästa svep)
function pgFinish(c) {
  for (const a of c.getAnimations?.({ subtree: true }) || []) if (a.effect?.getComputedTiming().endTime !== Infinity) try { a.finish(); } catch { /* inget */ }
}
function pgSettle(ms) {
  clearTimeout(pgSettle.t);
  pgSettle.t = setTimeout(() => { if (pgDrag) return; pgEl?.classList.remove("moving"); pgIdle(pgRest); }, ms);
}
// Går till en sida. instant = utan animation.
function pgGo(i, instant = false) {
  if (!pgTrack || !alive(pgTrack)) return;
  const was = pgIndex;
  pgIndex = Math.max(0, Math.min(PG_PAGES.length - 1, i));
  pgEnsure(pgIndex);
  for (let j = Math.min(was, pgIndex); j <= Math.max(was, pgIndex); j++) pgWake(j);
  pgTrack.style.transition = instant || !animOn() ? "none" : "";
  pgTrack.style.transform = `translateX(${-pgIndex * 100}%)`;
  pgEl.classList.add("moving"); pgSettle(instant ? 30 : 500);
  pgEl.querySelectorAll(".pg-dot").forEach((d, j) => { d.classList.toggle("on", j === pgIndex); d.setAttribute("aria-current", j === pgIndex ? "page" : "false"); });
  // Titeln byts när sidan har glidit klart (texten mäts och får ikoner, och det ska inte ske mitt i svepet)
  const setTitle = () => { const t = pgTitle(pgIndex); if (currentView === "home" && titleEl.textContent !== t) titleEl.textContent = t; };
  clearTimeout(pgGo.tt); if (instant || was === pgIndex || !animOn()) setTitle(); else pgGo.tt = setTimeout(setTitle, 380);
  document.body.classList.toggle("adv-bg", PG_PAGES[pgIndex].id === "adv");
  document.body.dataset.pgPage = PG_PAGES[pgIndex].id;
  if (PG_PAGES[pgIndex].id === "teach" && typeof tchOnShow === "function") tchOnShow();
}

function pgBuild() {
  if (currentView !== "home" || view.querySelector(".pager")) return;
  const home = view.querySelector("section.home");
  if (!home) return;
  pgSetPages();
  pgEl = el("div", "pager");
  pgTrack = el("div", "pg-track");
  const slides = PG_PAGES.map(p => { const s = el("div", "pg-slide pg-" + p.id); s.dataset.page = p.id; s.tabIndex = -1; pgTrack.append(s); return s; });
  const homeAt = pgIdx("home");
  slides[homeAt].append(home);
  const dots = el("nav", "pg-dots");
  dots.setAttribute("aria-label", "Sidor");
  PG_PAGES.forEach((p, j) => {
    const d = el("button", "pg-dot"); d.type = "button";
    d.title = p.name; d.setAttribute("aria-label", p.name);
    d.append(el("span", "pg-dot-ic", p.icon), el("span", "pg-dot-tx", p.name));
    d.onclick = () => { if (j === pgIndex && p.id === "home" && typeof fgPanel !== "undefined" && fgPanel) { fgPanel = null; return showHome(); } pgGo(j); };   // Hem stänger även Framsteg
    dots.append(d);
  });
  pgEl.append(pgTrack, dots);
  view.append(pgEl);
  document.body.classList.add("pager-on");
  pgIndex = homeAt; pgGo(homeAt, true);
  // Klick i äventyret: kom tillbaka hit (till äventyrssidan) efter lektionen
  slides[pgIdx("adv")].addEventListener("click", () => { pgFromAdv = true; }, true);
  pgHomeButtons();
  pgSwipe();
  // pgStart: sidans id ("adv", "teach" …) eller nummer
  if (pgStart !== null) { const s = typeof pgStart === "string" ? pgIdx(pgStart) : pgStart; pgStart = null; if (s >= 0 && s < PG_PAGES.length) pgGo(s, true); }
  // Laddningsskärmen (index.html) göms så fort startsidan är klar och alla filer har laddats. Sidorna bredvid
  // ritas sedan en i taget när telefonen har tid över (de tar bara några hundradelar var) – förr väntade
  // laddningsskärmen på dem, vilket gjorde starten nästan en sekund långsammare på en svag Chromebook.
  const sides = () => pgIdle(() => { pgEnsure(pgIdx("adv")); pgIdle(() => { pgEnsure(pgIdx("mascot")); pgIdle(() => { if (pgIdx("teach") >= 0) pgEnsure(pgIdx("teach")); }); }); });
  if (document.getElementById("splash")) {
    const ready = () => { pgSplashDone(); setTimeout(sides, 450); };
    if (document.readyState === "complete") ready(); else addEventListener("load", ready, { once: true });
  } else sides();
}
function pgSplashDone() { requestAnimationFrame(() => requestAnimationFrame(() => window.splashDone?.())); }
// Startar appen på något annat än startsidan (t.ex. inloggningen): göm laddningsskärmen när sidan har laddat
addEventListener("load", () => setTimeout(() => { if (!document.querySelector(".pager")) window.splashDone?.(); }, 300));
// Knapparna på startsidan sveper till garderoben i stället för att öppna en ny vy
function pgHomeButtons() {
  const open = view.querySelector(".hm-open"), chal = view.querySelector(".hm-chal");
  if (open) open.onclick = () => { pgGo(pgIdx("mascot")); view.querySelector('.pg-mascot [data-tab="inv"]')?.click(); };
  if (chal) chal.onclick = () => { pgGo(pgIdx("mascot")); view.querySelector('.pg-mascot [data-tab="chal"]')?.click(); };
}

// ---------- Svepet ----------
function pgSwipe() {
  const track = pgTrack, box = pgEl;
  let sx = 0, sy = 0, dx = 0, mode = null, id = null, t0 = 0, moved = false;
  const skip = t => t.closest("input, textarea, select, [contenteditable], .tk-chart, .o3-spin, .pg-dots, .mpop-bg, .cdlg-bg");
  box.addEventListener("pointerdown", e => {
    if (e.button !== 0 || skip(e.target)) return;
    sx = e.clientX; sy = e.clientY; dx = 0; mode = null; id = e.pointerId; t0 = performance.now(); moved = false;
  });
  box.addEventListener("pointermove", e => {
    if (e.pointerId !== id) return;
    const mx = e.clientX - sx, my = e.clientY - sy;
    if (!mode) {
      if (Math.abs(mx) < 10 && Math.abs(my) < 10) return;
      mode = Math.abs(mx) > Math.abs(my) * 1.2 ? "x" : "y";
      if (mode === "x") { pgEnsure(pgIndex - 1); pgEnsure(pgIndex + 1); pgDrag = true; try { box.setPointerCapture(id); } catch { /* inget */ } if (e.pointerType === "mouse") getSelection()?.removeAllRanges(); track.style.transition = "none"; box.classList.add("dragging"); }
    }
    if (mode !== "x") return;
    moved = true;
    dx = mx;
    pgWake(pgIndex + (dx < 0 ? 1 : -1));
    // Gummiband i kanterna
    const edge = (pgIndex === 0 && dx > 0) || (pgIndex === PG_PAGES.length - 1 && dx < 0);
    const off = edge ? dx / 3 : dx;
    track.style.transform = `translateX(calc(${-pgIndex * 100}% + ${off}px))`;
  });
  const end = e => {
    if (e.pointerId !== id) return;
    id = null;
    pgDrag = false; box.classList.remove("dragging");
    if (mode !== "x") return;
    const w = box.clientWidth, v = Math.abs(dx) / Math.max(1, performance.now() - t0);
    track.style.transition = "";
    let i = pgIndex;
    if (Math.abs(dx) > w * 0.22 || (v > 0.45 && Math.abs(dx) > 30)) i += dx < 0 ? 1 : -1;
    pgGo(i);
    mode = null;
  };
  box.addEventListener("pointerup", end);
  box.addEventListener("pointercancel", end);
  // Ett svep ska inte räknas som ett klick på en knapp
  box.addEventListener("click", e => { if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; } }, true);
  // Styrplatta: svep i sidled med två fingrar
  let wheelT = 0;
  box.addEventListener("wheel", e => {
    if (Math.abs(e.deltaX) < 30 || Math.abs(e.deltaX) < Math.abs(e.deltaY) * 1.5 || performance.now() - wheelT < 600) return;
    wheelT = performance.now();
    pgGo(pgIndex + (e.deltaX > 0 ? 1 : -1));
  }, { passive: true });
}
// Piltangenterna byter sida på datorn (när du inte skriver något)
document.addEventListener("keydown", e => {
  if (currentView !== "home" || !pgEl || !alive(pgEl) || e.target.closest?.("input, textarea, select, [contenteditable]")) return;
  if (document.querySelector(".chat-panel.open, .notes-panel.open, .cdlg-bg, .mpop-bg, .chest-bg")) return;
  if (e.key === "ArrowLeft") pgGo(pgIndex - 1);
  if (e.key === "ArrowRight") pgGo(pgIndex + 1);
});

// ---------- Kopplingar ----------
let pgStart = null;   // sidan startsidan ska öppnas på (id, t.ex. "adv" efter en lektion i äventyret)
(function pgHooks() {
  const prev = typeof klViewChange === "function" ? klViewChange : null;
  window.klViewChange = function (name) {
    if (prev) prev(name);
    if (pgFilling) return;
    if (name !== "home") {
      document.body.classList.remove("pager-on"); delete document.body.dataset.pgPage;
      if (!["adv-lesson", "adv-done", "adv"].includes(name)) pgFromAdv = false;
    }
    if (name === "home") setTimeout(pgBuild, 0);
  };
  // Startsidans bläckfisk ritas om ibland (mynt, utmaningar) – koppla om knapparna då
  if (typeof renderHomeMascot === "function") {
    const rh = renderHomeMascot;
    renderHomeMascot = function (...a) { const r = rh(...a); if (view.querySelector(".pager")) pgHomeButtons(); return r; };
  }
  // Tillbaka från en lektion som startades här: tillbaka till äventyrssidan på startsidan
  const sa = showAdventure;
  showAdventure = function (opts = {}) {
    if (pgFilling || !pgFromAdv) return sa(opts);
    pgStart = "adv";
    return showHome();
  };
  // Garderoben från andra ställen (t.ex. en popup): visa den på startsidan
  const sm = showMascot;
  showMascot = function (tab = "inv", ...rest) {
    if (pgFilling) return sm(tab, ...rest);
    pgStart = "mascot";
    showHome();
    setTimeout(() => view.querySelector(`.pg-mascot [data-tab="${tab}"]`)?.click(), 0);
  };
})();
setTimeout(() => { if (currentView === "home") pgBuild(); }, 0);
