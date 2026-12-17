"use strict";
// =====================================================================
//  📍 Smarta platser för AI-chatten och anteckningarna (Inställningar → Utseende)
//  Av (standard): bubblorna ligger där de alltid har legat (eller där du har dragit dem).
//  På: på varje skärm – mobil som dator – letar appen upp en plats längs kanterna där bubblorna
//  inte ligger över knappar, svarsrutor eller text. Platsen räknas om när sidan byts, när
//  innehållet ändras (t.ex. nästa fråga i en övning), när du skrollar och när fönstret ändrar storlek.
//  Sparas bara på den här enheten ("app.fabSmart").
// =====================================================================
if (typeof SYNC_DEVICE_ONLY !== "undefined") SYNC_DEVICE_ONLY.add("app.fabSmart");
const FS_SEL = [".notes-fab", ".chat-fab"];   // uppifrån och ner när de ligger ihop
const FS_GAP = 12;
function fsOn() { return load("app.fabSmart", false) === true; }
function fsFabs() {
  return FS_SEL.map(s => document.querySelector(s))
    .filter(e => e && e.getClientRects().length && getComputedStyle(e).display !== "none" && getComputedStyle(e).visibility !== "hidden");
}
const FS_HIT = "button, a[href], input, textarea, select, [role=button], [contenteditable=true], label, summary";
// Hur illa är det att lägga bubblorna över den här punkten? 3 = en knapp/ruta, 1,5 = text, 0 = tomt
function fsWeightAt(x, y) {
  let list;
  try { list = document.elementsFromPoint(x, y); } catch { return 0; }
  const e = list.find(n => !n.closest(".chat-fab, .notes-fab, .toast, #toast"));
  if (!e || e === document.documentElement || e === document.body) return 0;
  if (e.closest(FS_HIT)) return 3;
  if (e.closest("p, h1, h2, h3, h4, li, small, b, strong, em, .ml, svg, img, canvas, video")) return 1.5;
  for (const n of e.childNodes) if (n.nodeType === 3 && n.nodeValue.trim()) return 1.5;
  return 0;
}
function fsScore(x, y, w, h) {
  let s = 0;
  const cols = 4, rows = Math.max(3, Math.round(h / 16));
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++)
    s += fsWeightAt(x + (i + .5) * w / cols, y + (j + .5) * h / rows);
  return s;
}
let fsCur = null;   // { x, y } där gruppen ligger nu
function fsPlace(force = false) {
  if (!fsOn() || typeof fdBounds !== "function") return;
  if (document.body.classList.contains("chat-open") || document.body.classList.contains("notes-open") || document.body.classList.contains("fd-dragging")) return;
  const fabs = fsFabs();
  if (!fabs.length) return;
  const sizes = fabs.map(e => fdSize(e));
  const w = Math.max(...sizes.map(s => s.w)), h = sizes.reduce((n, s) => n + s.h, 0) + FS_GAP * (fabs.length - 1);
  const B = fdBounds();
  const spanY = Math.max(0, B.b - B.t - h);
  // Gruppen tillfälligt ur vägen så att mätningen ser det som ligger under
  fabs.forEach(e => e.style.setProperty("visibility", "hidden"));
  const spots = [];
  for (const [edge, f] of [["r", 1], ["r", .72], ["l", 1], ["r", .45], ["l", .72], ["r", .2], ["l", .45], ["r", 0], ["l", .2], ["l", 0]])
    spots.push({ x: edge === "r" ? B.r - w : B.l, y: B.t + f * spanY });
  let best = null;
  spots.forEach((p, i) => { const s = fsScore(p.x, p.y, w, h) + i * .05; if (!best || s < best.s) best = { ...p, s }; });
  let cur = null;
  if (fsCur && !force) {
    const x = Math.max(B.l, Math.min(B.r - w, fsCur.x)), y = Math.max(B.t, Math.min(B.b - h, fsCur.y));
    cur = { x, y, s: fsScore(x, y, w, h) };
  }
  fabs.forEach(e => e.style.removeProperty("visibility"));
  // Ligger de redan bra? Då får de vara kvar (annars hoppar de runt i onödan)
  const target = cur && (cur.s <= .5 || cur.s <= best.s + 1) ? cur : best;
  const moved = !fsCur || Math.abs(target.x - fsCur.x) > 2 || Math.abs(target.y - fsCur.y) > 2;
  fsCur = { x: target.x, y: target.y };
  let y = target.y;
  fabs.forEach((e, i) => {
    const s = sizes[i];
    fdSet(e, target.x + (w - s.w) / 2, y, moved && typeof animOn === "function" && animOn());
    y += s.h + FS_GAP;
  });
}
function fsClear() {
  fsCur = null;
  FS_SEL.forEach(s => { const e = document.querySelector(s); if (e && typeof fdClear === "function") fdClear(e); });
  if (typeof fdApplyAll === "function") fdApplyAll();
}
let fsT = 0;
function fsSoon(ms = 220, force = false) { if (!fsOn()) return; clearTimeout(fsT); fsT = setTimeout(() => fsPlace(force), ms); }

// Med smarta platser på bestämmer den här filen över chatten och anteckningarna (inte kistan)
if (typeof fdApplyAll === "function") {
  const realApply = fdApplyAll;
  fdApplyAll = function () {
    if (!fsOn()) return realApply();
    const all = fdLoad();
    const chest = document.querySelector(".ch-fab");
    if (chest) { if (all.chest) fdPlace(chest, all.chest); else if (chest.classList.contains("fd-moved")) fdClear(chest); }
    fsSoon(30);
  };
}
// Dra-och-släpp är av för de två bubblorna när de flyttar sig själva (ett tryck öppnar dem som vanligt)
window.addEventListener("pointerdown", e => { if (fsOn() && e.target.closest?.(".chat-fab, .notes-fab")) e.stopPropagation(); }, true);

// Inställningen
function fsSettings() {
  const t = document.querySelector("#fabSmartToggle");
  if (!t || t._fs) return;
  t._fs = true;
  t.checked = fsOn();
  t.onchange = () => {
    save("app.fabSmart", t.checked);
    if (t.checked) { fsCur = null; fsPlace(true); toast("📍 AI-chatten och anteckningarna flyttar sig nu dit de inte är i vägen"); }
    else { fsClear(); toast("📍 AI-chatten och anteckningarna ligger på sina vanliga platser igen"); }
  };
}
(function fsHooks() {
  const prev = typeof klViewChange === "function" ? klViewChange : null;
  window.klViewChange = function (name) {
    if (prev) prev(name);
    if (name === "settings") setTimeout(fsSettings, 0);
    if (fsOn()) { fsCur = null; fsSoon(80, true); setTimeout(() => fsPlace(), 500); }
  };
  const v = document.getElementById("view");
  if (v) new MutationObserver(() => fsSoon(260)).observe(v, { childList: true, subtree: true });
  document.addEventListener("scroll", () => fsSoon(200), { capture: true, passive: true });
  addEventListener("resize", () => fsSoon(160, true));
  window.visualViewport?.addEventListener("resize", () => fsSoon(160, true));
  // När chatten eller anteckningarna stängs kan bubblorna behöva en ny plats
  new MutationObserver(() => fsSoon(300)).observe(document.body, { attributes: true, attributeFilter: ["class"] });
  setTimeout(() => { if (typeof currentView !== "undefined" && currentView === "settings") fsSettings(); fsSoon(100, true); }, 0);
  setTimeout(() => fsSoon(0, true), 1600);
})();
