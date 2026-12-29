"use strict";
// =====================================================================
//  🐙 Visar Okto i 3D: levande figur (garderoben och startsidan) och stillbilder (resten av appen)
// =====================================================================
// En enda osynlig WebGL-yta ritar allt. Levande figurer kopieras därifrån till sin egen canvas, stillbilder sparas som
// PNG per humör + kläder och läggs i <image data-o3> i mascotSVG. Utan WebGL används den tecknade Okto (okto.js).
const OV_UNIT = 38, OV_CY = .6, OV_RY = -.12;   // bildpunkter per längdenhet i en ruta på 200 × 252, höjden mitt i rutan, vridningen från början
const OV = { gl: undefined, base: null, sets: new Map(), urls: new Map(), queue: [], live: new Set(), raf: 0 };

function ovOn() {
  if (OV.gl === undefined) {
    try {
      const cv = document.createElement("canvas"); cv.width = 400; cv.height = 504;
      OV.gl = O3.GL(cv); OV.cv = cv;
      cv.addEventListener("webglcontextlost", e => { e.preventDefault(); if (OV.cv === cv) { OV.gl = undefined; OV.base = null; OV.sets.clear(); } });   // görs om nästa gång
    } catch (e) { console.warn("3D fungerar inte här:", e); OV.gl = null; }
  }
  return !!OV.gl;
}
const ovIds = equip => ["head", "face", "body", "hand"].map(s => (equip?.[s] && O3_ITEMS[equip[s]] ? equip[s] : ""));
const ovKey = (mood, ids) => mood + "|" + ids.join("|");
// Trianglarna för ett humör och en uppsättning kläder (de senaste ligger kvar på grafikkortet)
function ovSet(mood, ids) {
  const key = ovKey(mood, ids), had = OV.sets.get(key);
  if (had) { OV.sets.delete(key); OV.sets.set(key, had); return had; }
  OV.base ||= OV.gl.up(O3.body());
  const B = O3.Build();
  O3.face(B, mood, !!ITEM_BY_ID[ids[1]]?.covers);
  for (const id of ids) if (id) O3_ITEMS[id](B);
  if (!ids[3]) O3.hold(B);
  const own = OV.gl.up(B.parts), set = { own, all: [...OV.base, ...own] };
  OV.sets.set(key, set);
  if (OV.sets.size > 8) { const [k, old] = OV.sets.entries().next().value; OV.gl.free(old.own); OV.sets.delete(k); }
  return set;
}

// ---------- Stillbilder ----------
// Ger <image> till mascotSVG. Finns bilden inte än ritas den strax och läggs in när den är klar.
function ovImage(mood, equip) {
  const ids = ovIds(equip), key = ovKey(mood, ids), url = OV.urls.get(key);
  if (url === undefined) { OV.urls.set(key, ""); if (OV.queue.push([key, mood, ids]) === 1) setTimeout(ovWork, 0); }
  return `<image class="o3-img" data-o3="${key}" x="0" y="-34" width="200" height="252"${url ? ` href="${url}"` : ""}/>`;
}
function ovWork() {
  const t0 = performance.now();
  while (OV.queue.length && performance.now() - t0 < 20) {
    const [key, mood, ids] = OV.queue.shift();
    if (!ovOn()) { OV.urls.delete(key); continue; }
    OV.gl.draw(ovSet(mood, ids).all, O3.pose(.16, OV_RY, mood, true), .16, 400, 504, OV_UNIT * 2, OV_CY);
    // toDataURL och inte toBlob: toBlob väntar på att webbläsaren är ledig och kan ta en sekund per bild
    const raw = atob(OV.cv.toDataURL("image/png").split(",")[1]), b = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) b[i] = raw.charCodeAt(i);
    const url = URL.createObjectURL(new Blob([b], { type: "image/png" })); OV.urls.set(key, url);
    for (const im of document.querySelectorAll("image[data-o3]")) if (im.dataset.o3 === key) im.setAttribute("href", url);
  }
  if (OV.queue.length) setTimeout(ovWork, 0);
}

// ---------- Levande figur ----------
// fig = elementet med klassen mascot. stage = rutan man kan dra i för att snurra (valfri).
function ovLive(fig, { stage = null } = {}) {
  if (!fig || fig._o3 || !ovOn()) return;
  const L = fig._o3 = { fig, stage, cv: document.createElement("canvas"), ry: OV_RY, drag: false, key: "", last: 0 };
  L.cv.className = "o3-cv"; fig.classList.add("o3-live");
  OV.live.add(L); ovMood(fig, fig.dataset.mood || "idle", null);
  if (stage) ovSpin(L);
}
// Anropas av setMood när minen eller kläderna byts
function ovMood(fig, mood, equip) {
  const L = fig?._o3; if (!L) return;
  L.mood = mood; L.ids = ovIds(equip || getWardrobe().equip);
  if (L.cv.parentNode !== fig) fig.append(L.cv);
  L.dirty = true; ovDraw(L, performance.now()); ovStart();
}
function ovDraw(L, now) {
  const w = L.fig.clientWidth, h = L.fig.clientHeight; if (!w || !h || !ovOn()) return false;
  const dpr = Math.min(2, devicePixelRatio || 1), W = Math.round(w * 1.4 * dpr), H = Math.round(h * dpr), unit = Math.min(w / 200, h / 252) * OV_UNIT * dpr, s = animOn() ? now / 1000 : .16;
  if (L.cv.width !== W || L.cv.height !== H) { L.cv.width = W; L.cv.height = H; }
  OV.gl.draw(ovSet(L.mood, L.ids).all, O3.pose(s, L.ry + (L.drag || !animOn() ? 0 : Math.sin(s * .7) * .07), L.mood, !animOn()), s, W, H, unit, OV_CY);
  const c = L.cv.getContext("2d"); c.clearRect(0, 0, W, H); c.drawImage(OV.cv, 0, 0);
  L.dirty = false; L.last = now; return true;
}
function ovStart() { if (!OV.raf) OV.raf = requestAnimationFrame(ovLoop); }
function ovLoop(now) {
  OV.raf = 0;
  const lite = document.documentElement.classList.contains("lite");
  for (const L of OV.live) {
    if (!alive(L.fig)) { OV.live.delete(L); continue; }
    if (L.drag || L.dirty) { ovDraw(L, now); continue; }
    if (!animOn() || now - L.last < (lite ? 32 : 15)) continue;
    // Vilar när den inte syns, medan man sveper mellan sidorna, och (startsidan på mobilen) mellan de korta omgångarna
    if (typeof pgDrag !== "undefined" && pgDrag || L.fig.closest(".pg-far, .pager.moving") || lite && !L.stage && !L.fig.classList.contains("m-burst")) continue;
    const r = L.fig.getBoundingClientRect(); if (!r.width || r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) continue;
    ovDraw(L, now);
  }
  if (OV.live.size && animOn()) ovStart();
}
// Dra i sidled i rutan = snurra (ett varv på ungefär 630 bildpunkter). Knapparna i rutan fungerar som vanligt.
function ovSpin(L) {
  const st = L.stage; let id = null, x0 = 0, x = 0, moved = false;
  st.classList.add("o3-spin");
  const hint = el("span", "o3-hint", "Dra för att snurra"); st.append(hint);
  st.addEventListener("pointerdown", e => {
    const b = e.target.closest("button"); if (e.button !== 0 || id !== null || b && b !== L.fig) return;
    id = e.pointerId; x0 = x = e.clientX; moved = false;
  });
  st.addEventListener("pointermove", e => {
    if (e.pointerId !== id) return;
    if (!moved) { if (Math.abs(e.clientX - x0) < 5) return; moved = true; L.ry += Math.sin(performance.now() / 1000 * .7) * (animOn() ? .07 : 0); L.drag = true; st.classList.add("turning"); hint.remove(); try { st.setPointerCapture(id); } catch { /* inget */ } }
    L.ry += (e.clientX - x) * .01; x = e.clientX; L.dirty = true; ovStart();
  });
  const end = e => { if (e.pointerId !== id) return; id = null; if (L.drag) { L.drag = false; L.ry -= Math.sin(performance.now() / 1000 * .7) * (animOn() ? .07 : 0); st.classList.remove("turning"); L.dirty = true; ovStart(); } };
  st.addEventListener("pointerup", end); st.addEventListener("pointercancel", end);
  st.addEventListener("click", e => { if (moved) { moved = false; e.stopPropagation(); e.preventDefault(); } }, true);   // en snurr är inte ett klick
}
document.addEventListener("visibilitychange", () => { if (!document.hidden && OV.live.size) ovStart(); });
addEventListener("resize", () => { for (const L of OV.live) L.dirty = true; if (OV.live.size) ovStart(); });
