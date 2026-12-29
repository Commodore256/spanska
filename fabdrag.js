"use strict";
// =====================================================================
//  Flytta bubblorna – håll in bläckfisken (AI-chatten), dokumentet eller kistan och dra dem dit du vill.
//  När du släpper fäster bubblan vid närmaste kant, som apparna på en mobil.
//  Platserna sparas bara på den här enheten ("app.fabPos") eftersom skärmarna är olika stora.
//  Inställningar → Utseende → 📍 Bubblornas platser → Återställ lägger tillbaka dem.
// =====================================================================
if (typeof SYNC_DEVICE_ONLY !== "undefined") SYNC_DEVICE_ONLY.add("app.fabPos");

const FD_FABS = [
  { key: "chat", sel: ".chat-fab" },
  { key: "notes", sel: ".notes-fab" },
  { key: "chest", sel: ".ch-fab" }
];
const FD_HOLD_MS = 380;   // så länge man håller in innan bubblan lossnar
const FD_MARGIN = 10;     // avstånd till kanten

function fdLoad() { const v = load("app.fabPos", {}); return v && typeof v === "object" ? v : {}; }
function fdSave(all) { save("app.fabPos", all); }
// Var får bubblorna ligga? Under topp-raden och ovanför mobilens hem-list
function fdBounds() {
  const vv = window.visualViewport;
  const w = vv ? vv.width : innerWidth, h = vv ? vv.height : innerHeight;
  const bar = document.querySelector(".topbar");
  const top = Math.max(FD_MARGIN, (bar && bar.getClientRects().length ? bar.getBoundingClientRect().bottom : 0) + 8);
  return { l: FD_MARGIN, t: top, r: w - FD_MARGIN, b: h - FD_MARGIN };
}
function fdSize(elem) {
  const r = elem.getBoundingClientRect();
  return { w: r.width || elem.offsetWidth || 66, h: r.height || elem.offsetHeight || 66 };
}
// Sparad plats (kant + hur långt längs kanten, 0–1) → x/y på den här skärmen
function fdPlace(elem, pos, animate = false) {
  const B = fdBounds(), { w, h } = fdSize(elem);
  const spanX = Math.max(0, B.r - B.l - w), spanY = Math.max(0, B.b - B.t - h);
  const f = Math.max(0, Math.min(1, Number(pos.f) || 0));
  let x, y;
  if (pos.e === "l" || pos.e === "r") { x = pos.e === "l" ? B.l : B.r - w; y = B.t + f * spanY; }
  else { y = pos.e === "t" ? B.t : B.b - h; x = B.l + f * spanX; }
  fdSet(elem, x, y, animate);
}
function fdSet(elem, x, y, animate) {
  const s = elem.style;
  s.setProperty("transition", animate ? "left .34s cubic-bezier(.2,1.3,.4,1), top .34s cubic-bezier(.2,1.3,.4,1), transform .2s" : "none", "important");
  s.setProperty("left", Math.round(x) + "px", "important");
  s.setProperty("top", Math.round(y) + "px", "important");
  s.setProperty("right", "auto", "important");
  s.setProperty("bottom", "auto", "important");
  elem.classList.add("fd-moved");
  clearTimeout(elem._fdT);
  elem._fdT = setTimeout(() => s.removeProperty("transition"), animate ? 400 : 30);
}
function fdClear(elem) {
  for (const p of ["left", "top", "right", "bottom", "transition"]) elem.style.removeProperty(p);
  elem.classList.remove("fd-moved");
}
// x/y → närmaste kant + plats längs kanten
function fdSnap(elem, x, y) {
  const B = fdBounds(), { w, h } = fdSize(elem);
  const cx = x + w / 2, cy = y + h / 2;
  const d = { l: cx - B.l, r: B.r - cx, t: cy - B.t, b: B.b - cy };
  // Sidorna är "starkast" (som på en mobil): topp och botten bara när man är riktigt nära dem
  d.t *= 1.6; d.b *= 1.6;
  const e = Object.keys(d).reduce((a, k) => (d[k] < d[a] ? k : a), "l");
  const spanX = Math.max(1, B.r - B.l - w), spanY = Math.max(1, B.b - B.t - h);
  const f = e === "l" || e === "r" ? (y - B.t) / spanY : (x - B.l) / spanX;
  return { e, f: Math.max(0, Math.min(1, f)) };
}
// Krockar den med en annan bubbla? Flytta den längs kanten tills den får plats
function fdAvoid(key, elem, pos) {
  const others = FD_FABS.filter(o => o.key !== key).map(o => document.querySelector(o.sel))
    .filter(o => o && o.getClientRects().length && getComputedStyle(o).visibility !== "hidden" && getComputedStyle(o).display !== "none");
  const B = fdBounds(), { w, h } = fdSize(elem);
  const along = pos.e === "l" || pos.e === "r";
  const span = Math.max(1, along ? B.b - B.t - h : B.r - B.l - w);
  const hits = f => {
    fdPlace(elem, { e: pos.e, f });
    const a = elem.getBoundingClientRect();
    return others.some(o => { const b = o.getBoundingClientRect(); return a.left < b.right - 4 && a.right > b.left + 4 && a.top < b.bottom - 4 && a.bottom > b.top + 4; });
  };
  if (!hits(pos.f)) return pos;
  const step = 12 / span;
  for (let k = 1; k * step <= 1; k++) {
    for (const f of [pos.f - k * step, pos.f + k * step]) if (f >= 0 && f <= 1 && !hits(f)) return { e: pos.e, f };
  }
  return pos;
}
function fdApplyAll() {
  const all = fdLoad();
  for (const { key, sel } of FD_FABS) {
    const elem = document.querySelector(sel);
    if (!elem) continue;
    if (all[key]) fdPlace(elem, all[key]); else if (elem.classList.contains("fd-moved")) fdClear(elem);
  }
}

function fdMakeDraggable({ key, sel }) {
  const elem = document.querySelector(sel);
  if (!elem || elem._fdOn) return;
  elem._fdOn = true;
  let timer = 0, start = null, dragging = false, off = null, pid = null, swallow = false;
  const cancelHold = () => { clearTimeout(timer); timer = 0; };
  elem.addEventListener("pointerdown", e => {
    if (e.button !== 0) return;
    start = { x: e.clientX, y: e.clientY }; pid = e.pointerId;
    cancelHold();
    timer = setTimeout(() => {
      timer = 0;
      const r = elem.getBoundingClientRect();
      off = { x: start.x - r.left, y: start.y - r.top };
      dragging = true;
      try { elem.setPointerCapture(pid); } catch { /* går inte alltid */ }
      fdSet(elem, r.left, r.top, false);
      elem.classList.add("fd-drag");
      document.body.classList.add("fd-dragging");
      if (navigator.vibrate) navigator.vibrate(18);
      if (typeof sfx === "function") { try { sfx("tap"); } catch { /* inget ljud */ } }
    }, FD_HOLD_MS);
  });
  elem.addEventListener("pointermove", e => {
    if (e.pointerId !== pid) return;
    if (!dragging) {
      if (timer && start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) cancelHold();
      return;
    }
    e.preventDefault();
    const B = fdBounds(), { w, h } = fdSize(elem);
    const x = Math.max(B.l - 6, Math.min(B.r - w + 6, e.clientX - off.x));
    const y = Math.max(B.t - 6, Math.min(B.b - h + 6, e.clientY - off.y));
    fdSet(elem, x, y, false);
  });
  const end = e => {
    if (e.pointerId !== pid) return;
    cancelHold();
    if (!dragging) return;
    dragging = false; swallow = true;
    elem.classList.remove("fd-drag");
    document.body.classList.remove("fd-dragging");
    const r = elem.getBoundingClientRect();
    let pos = fdSnap(elem, r.left, r.top);
    fdSet(elem, r.left, r.top, false);
    pos = fdAvoid(key, elem, pos);
    fdSet(elem, r.left, r.top, false);
    requestAnimationFrame(() => fdPlace(elem, pos, true));
    const all = fdLoad(); all[key] = pos; fdSave(all);
    setTimeout(() => { swallow = false; }, 350);
  };
  elem.addEventListener("pointerup", end);
  elem.addEventListener("pointercancel", end);
  // Efter en dragning ska bubblan inte öppnas
  elem.addEventListener("click", e => { if (swallow) { e.preventDefault(); e.stopImmediatePropagation(); swallow = false; } }, true);
  elem.addEventListener("contextmenu", e => { if (timer || dragging) e.preventDefault(); });
  const all = fdLoad();
  if (all[key]) fdPlace(elem, all[key]);
}
function fdInit() { FD_FABS.forEach(fdMakeDraggable); }
function fdReset() {
  save("app.fabPos", {});
  for (const { sel } of FD_FABS) { const elem = document.querySelector(sel); if (elem) fdClear(elem); }
}

// Inställningar: knappen "Återställ"
function fdSettings() {
  const b = document.querySelector("#btnFabReset");
  if (!b) return;
  const upd = () => { b.disabled = !Object.keys(fdLoad()).length; };
  upd();
  b.onclick = () => { fdReset(); upd(); toast("📍 Bubblorna är tillbaka på sina vanliga platser"); };
}
(function fdHooks() {
  const prev = typeof klViewChange === "function" ? klViewChange : null;
  window.klViewChange = function (name) {
    if (prev) prev(name);
    setTimeout(() => { fdInit(); fdApplyAll(); if (name === "settings") fdSettings(); }, 0);
  };
  let rt = 0;
  const onResize = () => { clearTimeout(rt); rt = setTimeout(fdApplyAll, 120); };
  addEventListener("resize", onResize);
  window.visualViewport?.addEventListener("resize", onResize);
  // Kistan byggs lite senare än de andra
  setTimeout(() => { fdInit(); fdApplyAll(); if (typeof currentView !== "undefined" && currentView === "settings") fdSettings(); }, 0);
  setTimeout(() => { fdInit(); fdApplyAll(); }, 1500);
})();
