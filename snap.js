"use strict";
// =====================================================================
//  📷 Fota och översätt (beta) – en knapp längst ner på startsidan, under Smart import (bara språk)
// =====================================================================
// 1. Välj bild → hela bilden visas och de fyra vita kanterna dras in (snapCrop). Bara det innanför skickas till AI:n.
// 2. Workern (läget "snapText") ger varje textrads läge i bilden och en svensk översättning per block.
//    Lägena är ungefärliga, så de rättas in mot de riktiga bokstäverna i bilden (snapRefine).
// 3. Överst: bilden med osynlig, riktig text ovanpå – den går att markera, och varje ord går att trycka på
//    (reading.js: rdWords/rdTap). Under: en kopia där originaltexten är övermålad och svenskan står som riktig text.
// Tryck på en bild → helskärm utan beskärning (snapFull). Inget sparas – bara korten du lägger till.
// Har workern inte läget "snapText" används det gamla ("ocr" + snapShow: texten i en ruta).
// =====================================================================
let SN = null;   // { img (originalbilden), url, crop: {l,t,r,b} i andelar 0–1 }

// Knappen på startsidan (läggs efter Smart import-knappen, se ibHomeIcon i inbox.js)
function snapHomeBtn(home) {
  home.querySelector("#snapHome")?.remove();
  if (!isLanguage()) return;
  const b = el("button", "ib-home sn-home"); b.id = "snapHome"; b.type = "button";
  const ic = el("span", "sn-home-ic");
  ic.innerHTML = `<svg viewBox="0 0 24 24"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.6"/></svg>`;
  const tx = el("span", "ib-home-tx");
  tx.append(el("b", "", "Fota och översätt"), el("small", "", "Ta ett foto och tryck på orden"));
  b.append(ic, tx, el("span", "ib-beta", "Beta"));
  b.onclick = () => { playClass(b, "pop"); showSnap(); };
  const after = home.querySelector("#ibHome");
  if (after) after.after(b); else home.append(b);
}

function showSnap() {
  if (!isLanguage()) { toast("Fota och översätt finns för språk"); return; }
  titleEl.textContent = "Fota och översätt";
  goBack = showHome; reopen = showSnap;
  render("tpl-snap", "snap");
  RD = { lang: cfg().lang, tapped: new Map(), snap: true };
  const v = view.querySelector(".sn-view");
  const hero = el("div", "sn-hero");
  const ic = el("span", "sn-hero-ic");
  ic.innerHTML = `<svg viewBox="0 0 24 24"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.6"/></svg>`;
  const ht = el("div", "sn-hero-tx");
  const h = el("h2", "", "Fota och översätt"); h.append(el("span", "ib-beta", "Beta"));
  ht.append(h, el("p", "", `Fota en skylt, en meny eller en sida på ${langInfo().name.toLowerCase()}. Rama in texten, så får du den på svenska direkt i bilden – och kan trycka på orden och spara dem som kort.`));
  hero.append(ic, ht);
  v.append(hero);
  if (!aiEnabled()) {
    v.append(el("p", "sn-note", "🔒 Den här delen behöver AI:n för att läsa av bilden. Koppla AI:n under ⚙ Inställningar."));
    return;
  }
  const pick = (capture) => {
    const f = el("input"); f.type = "file"; f.accept = "image/*";
    if (capture) f.setAttribute("capture", "environment");
    f.onchange = () => { const file = f.files?.[0]; if (file) snapPick(file); };
    f.click();
  };
  const btns = el("div", "sn-btns");
  const cam = el("button", "sn-btn cam"); cam.type = "button";
  cam.innerHTML = `<span class="sn-btn-ic">📷</span><b>Ta ett foto</b>`;
  cam.onclick = () => pick(true);
  const gal = el("button", "sn-btn gal"); gal.type = "button";
  gal.innerHTML = `<span class="sn-btn-ic">🖼️</span><b>Välj en bild</b>`;
  gal.onclick = () => pick(false);
  btns.append(cam, gal);
  const out = el("div", "sn-out");
  v.append(btns, out);
  if (!navigator.onLine) out.append(el("p", "sn-note", "📶 Du är offline – bilden läses av när du har nät igen."));
}
// ---------- 1. Bilden och beskärningen ----------
async function snapPick(file) {
  if (!/^image\//.test(file.type)) { toast("Det där var ingen bild"); return; }
  const url = URL.createObjectURL(file), img = new Image();
  img.alt = "Ditt foto";
  try { await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = url; }); }
  catch { URL.revokeObjectURL(url); toast("Kunde inte läsa bilden"); return; }
  if (currentView !== "snap") { URL.revokeObjectURL(url); return; }
  if (SN?.url) URL.revokeObjectURL(SN.url);
  SN = { img, url, crop: { l: 0, t: 0, r: 1, b: 1 } };
  sfx("tap");
  snapCrop();
}
function snapStage(name) { const v = view.querySelector(".sn-view"); if (v) v.dataset.stage = name; return view.querySelector(".sn-out"); }
function snapCrop() {
  const out = snapStage("crop");
  if (!out || !SN) return;
  snapFullClose();
  out.replaceChildren();
  const head = el("div", "sn-step");
  head.append(el("b", "", "Dra de vita kanterna"), el("small", "", "Bara det som är innanför läses av. Tryck på bilden för att se den stor."));
  const box = el("div", "sn-crop"), img = SN.img, c = SN.crop;
  box.style.setProperty("--ratio", img.naturalWidth / img.naturalHeight);
  const frame = el("div", "sn-frame");
  box.append(img, frame);
  const draw = () => {
    frame.style.left = c.l * 100 + "%"; frame.style.top = c.t * 100 + "%";
    frame.style.right = (1 - c.r) * 100 + "%"; frame.style.bottom = (1 - c.b) * 100 + "%";
    full.disabled = c.l === 0 && c.t === 0 && c.r === 1 && c.b === 1;
  };
  const MIN = 0.06;
  const move = (side, v) => {
    if (side === "l") c.l = Math.max(0, Math.min(c.r - MIN, v));
    if (side === "r") c.r = Math.min(1, Math.max(c.l + MIN, v));
    if (side === "t") c.t = Math.max(0, Math.min(c.b - MIN, v));
    if (side === "b") c.b = Math.min(1, Math.max(c.t + MIN, v));
  };
  const NAME = { l: "Vänster kant", r: "Höger kant", t: "Övre kant", b: "Nedre kant" };
  for (const k of ["l", "r", "t", "b", "lt", "rt", "lb", "rb"]) {
    const h = el("button", "sn-h h-" + k); h.type = "button";
    if (k.length === 1) h.setAttribute("aria-label", `${NAME[k]} – dra, eller använd piltangenterna`); else { h.tabIndex = -1; h.setAttribute("aria-hidden", "true"); }
    h.onpointerdown = e => {
      e.preventDefault(); e.stopPropagation();
      h.setPointerCapture(e.pointerId);
      const r = box.getBoundingClientRect(), x0 = e.clientX, y0 = e.clientY, c0 = { ...c };
      frame.classList.add("drag");
      h.onpointermove = ev => {
        for (const s of k) move(s, c0[s] + (s === "l" || s === "r" ? (ev.clientX - x0) / r.width : (ev.clientY - y0) / r.height));
        draw();
      };
      h.onpointerup = h.onpointercancel = () => { h.onpointermove = null; frame.classList.remove("drag"); };
    };
    h.onclick = e => e.stopPropagation();
    h.onkeydown = e => {
      const d = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key];
      if (!d || k.length > 1) return;
      e.preventDefault(); move(k, c[k] + d * 0.01); draw();
    };
    frame.append(h);
  }
  box.onclick = () => { const big = el("img"); big.src = SN.url; big.alt = "Ditt foto"; snapFull(big, SN.img.naturalWidth / SN.img.naturalHeight); };
  const row = el("div", "sn-acts");
  const go = el("button", "rd-btn primary sn-go", "✨ Läs av texten"); go.type = "button"; go.onclick = () => snapRead();
  const full = el("button", "rd-btn", "Hela bilden"); full.type = "button"; full.onclick = () => { Object.assign(c, { l: 0, t: 0, r: 1, b: 1 }); draw(); };
  const other = el("button", "rd-btn", "📷 Ny bild"); other.type = "button"; other.onclick = () => showSnap();
  row.append(go, full, other);
  out.append(head, box, row);
  draw();
}
// Hur snett är textraderna? Provar vinklar och tar den där bläcket samlas tydligast i vågräta rader (0 = rakt eller osäkert)
function snapSkew(img, sx, sy, sw, sh) {
  const k = Math.min(1, 700 / Math.max(sw, sh)), w = Math.max(8, Math.round(sw * k)), h = Math.max(8, Math.round(sh * k));
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
  const d = g.getImageData(0, 0, w, h).data, L = new Float32Array(w * h), I = new Float64Array((w + 1) * (h + 1));
  for (let i = 0; i < L.length; i++) L[i] = d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11;
  for (let y = 0; y < h; y++) for (let x = 0, r = 0; x < w; x++) { r += L[y * w + x]; I[(y + 1) * (w + 1) + x + 1] = I[y * (w + 1) + x + 1] + r; }
  // Bläck = mörkare eller ljusare än omgivningen (tål skuggor)
  const R = 9, pts = [];
  for (let y = R; y < h - R; y++) for (let x = R; x < w - R; x++) {
    const a = (I[(y + R) * (w + 1) + x + R] - I[(y - R) * (w + 1) + x + R] - I[(y + R) * (w + 1) + x - R] + I[(y - R) * (w + 1) + x - R]) / (4 * R * R);
    if (Math.abs(L[y * w + x] - a) > 22) pts.push(x, y);
  }
  if (pts.length < 600) return 0;
  const step = Math.max(2, 2 * Math.ceil(pts.length / 60000));
  const score = deg => {
    const a = Math.tan(deg * Math.PI / 180), H = new Float32Array(h + Math.ceil(w * 0.3) + 4), o = Math.ceil(w * 0.15) + 1;
    for (let i = 0; i < pts.length; i += step) H[Math.max(0, Math.min(H.length - 1, Math.round(pts[i + 1] + (pts[i] - w / 2) * a) + o))]++;
    let s = 0; for (let i = 1; i < H.length; i++) s += (H[i] - H[i - 1]) ** 2;
    return s;
  };
  let best = 0, bs = score(0); const s0 = bs;
  for (let a = -8; a <= 8; a += 0.5) { const s = score(a); if (s > bs) { bs = s; best = a; } }
  for (let a = best - 0.4; a <= best + 0.41; a += 0.1) { const s = score(a); if (s > bs) { bs = s; best = a; } }
  return Math.abs(best) >= 0.3 && bs > s0 * 1.12 ? best : 0;
}
// Det inramade ur originalbilden, upprätat. Storleken håller sig under det AI:n skalar om (längsta sida och antal bildrutor
// om 28 px), så att pixelkoordinaterna den svarar med passar direkt.
function snapCut(img, c, edge = 2000, tiles = 4500) {
  const sx = Math.round(c.l * img.naturalWidth), sy = Math.round(c.t * img.naturalHeight);
  const sw = Math.max(20, Math.round((c.r - c.l) * img.naturalWidth)), sh = Math.max(20, Math.round((c.b - c.t) * img.naturalHeight));
  let deg = 0; try { deg = snapSkew(img, sx, sy, sw, sh); } catch { /* ingen upprätning */ }
  const a = deg * Math.PI / 180, cs = Math.abs(Math.cos(a)), sn = Math.abs(Math.sin(a)), bw = sw * cs + sh * sn, bh = sw * sn + sh * cs;
  // Små utsnitt förstoras lite: då blir små bokstäver lättare att läsa och ringa in
  const m = Math.max(bw, bh); let k = Math.min(edge / m, Math.max(1, Math.min(2, 1000 / m)));
  while (Math.ceil(bw * k / 28) * Math.ceil(bh * k / 28) > tiles) k *= 0.97;
  const cv = document.createElement("canvas");
  cv.width = Math.max(20, Math.min(edge, Math.round(bw * k))); cv.height = Math.max(20, Math.min(edge, Math.round(bh * k)));
  const g = cv.getContext("2d", { willReadFrequently: true });
  g.imageSmoothingQuality = "high";
  g.fillStyle = "#fff"; g.fillRect(0, 0, cv.width, cv.height);
  g.translate(cv.width / 2, cv.height / 2); g.rotate(a); g.scale(k, k);
  g.drawImage(img, sx, sy, sw, sh, -sw / 2, -sh / 2, sw, sh);
  g.setTransform(1, 0, 0, 1, 0, 0);
  cv._deg = deg;
  return cv;
}

// ---------- 2. Avläsningen ----------
async function snapRead() {
  if (!SN) return;
  if (!navigator.onLine) { toast("📶 Du är offline – försök igen när du har nät"); return; }
  const out = snapStage("read"), my = SN;
  if (!out) return;
  const cv = snapCut(SN.img, SN.crop);
  let q = 0.88, data = cv.toDataURL("image/jpeg", q);
  while (data.length > 4_500_000 && q > 0.5) { q -= 0.1; data = cv.toDataURL("image/jpeg", q); }
  const shot = el("div", "sn-pic busy");
  shot.style.setProperty("--ratio", cv.width / cv.height);
  const img = el("img"); img.src = data; img.alt = "Det som läses av";
  shot.append(img, el("i", "sn-scan"));
  const status = el("p", "sn-status", "Läser av och översätter …"); status.setAttribute("role", "status");
  out.replaceChildren(shot, status);
  sfx("tap");
  const slow = setTimeout(() => { status.textContent = "Mycket text tar lite längre tid – snart klart …"; }, 15000);
  const alive2 = () => SN === my && status.isConnected;
  const fail = msg => {
    shot.classList.remove("busy");
    status.textContent = msg;
    const row = el("div", "sn-acts");
    const re = el("button", "rd-btn primary", "Försök igen"); re.type = "button"; re.onclick = () => snapRead();
    const cr = el("button", "rd-btn", "✂️ Ändra kanterna"); cr.type = "button"; cr.onclick = () => snapCrop();
    row.append(re, cr); out.append(row);
  };
  const post = body => { const ai = aiConfig(); return fetchJson(ai.url.replace(/\/+$/, ""), { method: "POST", headers: aiHeaders(ai), body: JSON.stringify({ ...body, cfg: aiCfgPayload() }) }, 150000); };
  try {
    let r = null;
    try { r = await post({ mode: "snapText", image: data, w: cv.width, h: cv.height }); }
    catch (e) { if (!/inget ord/i.test(String(e.message || e))) throw e; }   // en worker utan det nya läget
    if (!alive2()) return;
    if (r && Array.isArray(r.blocks)) {
      if (!r.blocks.length) { fail("Jag hittade ingen text där. Prova att fota närmare och rakt framifrån, eller ändra kanterna."); return; }
      snapResult(out, cv, data, r);
    } else {
      const o = await post({ mode: "ocr", images: [data], pdfs: [] });
      if (!alive2()) return;
      const text = String(o.text || "").replace(/\[oläsligt\]/gi, "…").trim();
      if (!text) { fail("Jag hittade ingen text i bilden. Prova att fota närmare och rakt framifrån."); return; }
      shot.classList.remove("busy"); status.remove();
      snapStage("done");
      out.append(el("p", "sn-note", "Texten kan inte läggas på bilden än – AI-servern (worker.js) behöver uppdateras i Cloudflare."));
      snapShow(out, text);
    }
    sfx("popup");
  } catch (e) {
    if (alive2()) fail("⚠ Bilden gick inte att läsa: " + (e.message || e));
  } finally { clearTimeout(slow); }
}

// ---------- Bildanalysen: rätta in raderna mot bokstäverna och måla över dem ----------
function snapGray(cv) {
  const W = cv.width, H = cv.height, px = cv.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, W, H).data, g = new Uint8Array(W * H);
  for (let i = 0, j = 0; i < g.length; i++, j += 4) g[i] = (px[j] * 77 + px[j + 1] * 150 + px[j + 2] * 29) >> 8;
  return { W, H, px, g };
}
// Bakgrundens ljushet (det vanligaste värdet) och hur stor skillnad som räknas som bläck i en ruta
function snapInk(P, x1, y1, x2, y2) {
  const hist = new Uint32Array(256); let n = 0;
  for (let y = y1; y < y2; y++) for (let x = x1, i = y * P.W + x1; x < x2; x++, i++) { hist[P.g[i]]++; n++; }
  if (!n) return null;
  let c = 0, bg = 0; while (bg < 255 && (c += hist[bg]) < n / 2) bg++;
  let lo = 0, hi = 255; for (c = 0; lo < 255 && (c += hist[lo]) < n * 0.02; lo++); for (c = 0; hi > 0 && (c += hist[hi]) < n * 0.02; hi--);
  const top = Math.max(bg - lo, hi - bg);
  return { bg, dark: bg - lo >= hi - bg, thr: Math.max(22, top * 0.42), top };
}
function snapRefine(P, b) { return snapRefine1(P, b, 0.05) || snapRefine1(P, b, 0) || b; }
function snapRefine1(P, b, fine) {
  const [x1, y1, x2, y2] = b, w = x2 - x1, h = y2 - y1;
  const Y1 = Math.max(0, Math.round(y1 - h * 0.6)), Y2 = Math.min(P.H, Math.round(y2 + h * 0.6));
  const X1 = Math.max(0, Math.round(x1 - h * 1.2)), X2 = Math.min(P.W, Math.round(x2 + h * 1.2));
  const K = snapInk(P, x1, Y1, x2, Y2);
  if (!K || K.top < 26) return null;
  const ink = (x, y) => { const d = K.bg - P.g[y * P.W + x]; return (K.dark ? d : -d) > K.thr; };
  // Raden: band av bläck i höjdled – välj det som ligger närmast AI:ns ruta
  const rows = [];
  for (let y = Y1; y < Y2; y++) { let n = 0; for (let x = x1; x < x2; x++) if (ink(x, y)) n++; rows.push(n); }
  const need = fine ? Math.max(2, h * fine) : Math.max(1, Math.min(w * 0.012, h * 0.35)), gap = Math.max(1, Math.round(h * 0.1)), bands = [];
  rows.forEach((n, i) => { if (n < need) return; const y = Y1 + i, last = bands[bands.length - 1]; if (last && y - last[1] <= gap) last[1] = y + 1; else bands.push([y, y + 1]); });
  const over = q => Math.min(q[1], y2) - Math.max(q[0], y1);
  const best = bands.filter(q => over(q) > 0).sort((p, q) => over(q) - over(p))[0];
  if (!best) return null;
  const bh = best[1] - best[0];
  if (bh > h * 1.7 || bh < h * 0.4) return null;
  // Sidled: från rutans bläck utåt, tills ett tomrum större än ett mellanslag
  const cols = [];
  for (let x = X1; x < X2; x++) { let hit = false; for (let y = best[0]; y < best[1] && !hit; y++) hit = ink(x, y); if (hit) cols.push(x); }
  const inside = cols.filter(x => x >= x1 && x < x2);
  if (!inside.length) return null;
  let a = inside[0], z = inside[inside.length - 1];
  for (let i = cols.indexOf(a) - 1; i >= 0 && a - cols[i] <= bh * 0.45; i--) a = cols[i];
  for (let i = cols.indexOf(z) + 1; i < cols.length && cols[i] - z <= bh * 0.45; i++) z = cols[i];
  return [a, best[0], z + 1, best[1]];
}
// Hur högt texten når över och under grundlinjen (i andel av textstorleken) – "6 €" är lägre än "Ägg", men samma storlek
const SN_FONT = "Arial, Helvetica, sans-serif", snapM = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
function snapMetric(txt, weight = 400) {
  snapM.font = `${weight} 100px ${SN_FONT}`;
  const m = snapM.measureText(txt), up = m.actualBoundingBoxAscent / 100, dn = m.actualBoundingBoxDescent / 100;
  return up + dn > 0.2 ? { up, dn, w: m.width / 100 } : { up: 0.73, dn: 0.02, w: m.width / 100 };
}
// Fet stil? Jämför hur stor del av rutan som är bläck med samma text ritad smal och fet
function snapBold(P, l) {
  const [x1, y1, x2, y2] = l.b, K = snapInk(P, x1, y1, x2, y2);
  if (!K) return false;
  let n = 0; for (let y = y1; y < y2; y++) for (let x = x1; x < x2; x++) { const d = K.bg - P.g[y * P.W + x]; if ((K.dark ? d : -d) > K.top * 0.5) n++; }
  const real = n / ((x2 - x1) * (y2 - y1)), c = snapM.canvas, share = wt => {
    const m = snapMetric(l.t, wt), S = 48, w = Math.min(1500, Math.ceil(m.w * S)), h = Math.ceil((m.up + m.dn) * S) + 2;
    c.width = w; c.height = h; snapM.font = `${wt} ${S}px ${SN_FONT}`; snapM.fillText(l.t, 0, m.up * S + 1);
    const d = snapM.getImageData(0, 0, w, h).data; let k = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 127) k++;
    return k / (w * h);
  };
  return real > (share(400) + share(700)) / 2;
}
function snapLayout(P, blocks) {
  const lines = [];
  const out = blocks.map(bl => ({ sv: bl.sv, lines: bl.lines.map(l => { const o = { t: l.t, raw: l.b, b: snapRefine(P, l.b) }; lines.push(o); return o; }) }));
  // Hamnade två rader på samma bokstäver? Då var rättningen fel – ta AI:ns rutor
  for (const p of lines) for (const q of lines) {
    if (p === q) continue;
    const ox = Math.min(p.b[2], q.b[2]) - Math.max(p.b[0], q.b[0]), oy = Math.min(p.b[3], q.b[3]) - Math.max(p.b[1], q.b[1]);
    if (ox > 4 && oy > 0.5 * Math.min(p.b[3] - p.b[1], q.b[3] - q.b[1])) { p.bad = q.bad = true; }
  }
  lines.forEach(l => { if (l.bad) l.b = l.raw; });
  for (const bl of out) {
    bl.b = [Math.min(...bl.lines.map(l => l.b[0])), Math.min(...bl.lines.map(l => l.b[1])), Math.max(...bl.lines.map(l => l.b[2])), Math.max(...bl.lines.map(l => l.b[3]))];
    for (const l of bl.lines) { const m = snapMetric(l.t); l.em = (l.b[3] - l.b[1]) / (m.up + m.dn); l.base = l.b[1] + m.up * l.em; }
    const ems = bl.lines.map(l => l.em).sort((a, b) => a - b); bl.em = ems[ems.length >> 1];
    const n = bl.lines.length; bl.step = n > 1 ? (bl.lines[n - 1].base - bl.lines[0].base) / (n - 1) : bl.em * 1.25;
    bl.bold = snapBold(P, bl.lines[0]);
  }
  return out;
}
// Målar över originalraderna med bakgrunden runt omkring (mjukt från hörn till hörn) och tar reda på textfärgen
function snapErase(cv, P, blocks) {
  const c2 = document.createElement("canvas"); c2.width = P.W; c2.height = P.H;
  const g = c2.getContext("2d"); g.drawImage(cv, 0, 0);
  const lum = c => (c[0] * 77 + c[1] * 150 + c[2] * 29) / 256;
  for (const bl of blocks) {
    const inkSum = [0, 0, 0]; let inkN = 0, bgL = 0;
    for (const l of bl.lines) {
      const [x1, y1, x2, y2] = l.b, h = y2 - y1, pad = Math.max(3, Math.round(l.em * 0.16)), ring = Math.max(2, Math.round(l.em * 0.14));
      const X1 = Math.max(0, x1 - pad), Y1 = Math.max(0, y1 - pad), X2 = Math.min(P.W, x2 + pad), Y2 = Math.min(P.H, y2 + pad);
      const K = snapInk(P, Math.max(0, X1 - ring), Math.max(0, Y1 - ring), Math.min(P.W, X2 + ring), Math.min(P.H, Y2 + ring));
      if (!K) continue;
      const avg = (a1, b1, a2, b2) => {
        const s = [0, 0, 0]; let n = 0;
        for (let y = Math.max(0, b1); y < Math.min(P.H, b2); y++) for (let x = Math.max(0, a1); x < Math.min(P.W, a2); x++) {
          const i = y * P.W + x; if (Math.abs(P.g[i] - K.bg) > K.thr * 0.7) continue;
          s[0] += P.px[i * 4]; s[1] += P.px[i * 4 + 1]; s[2] += P.px[i * 4 + 2]; n++;
        }
        return n ? s.map(v => v / n) : null;
      };
      const mx = (X1 + X2) >> 1, all = avg(X1 - ring, Y1 - ring, X2 + ring, Y2 + ring) || [K.bg, K.bg, K.bg];
      const c = [avg(X1 - ring, Y1 - ring, mx, Y1 + pad), avg(mx, Y1 - ring, X2 + ring, Y1 + pad), avg(X1 - ring, Y2 - pad, mx, Y2 + ring), avg(mx, Y2 - pad, X2 + ring, Y2 + ring)].map(v => v || all);
      const w = X2 - X1, hh = Y2 - Y1;
      if (w < 1 || hh < 1) continue;
      const im = g.createImageData(w, hh), soft = Math.max(1, pad * 0.7);
      for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) {
        const u = x / w, v = y / hh, j = (y * w + x) * 4;
        // Mjuk kant mot bilden runt omkring, så att lagningen inte syns som en ruta
        const near = Math.min(1, (Math.min(x, y, w - 1 - x, hh - 1 - y) + 1) / soft), o = ((Y1 + y) * P.W + X1 + x) * 4;
        for (let k = 0; k < 3; k++) im.data[j + k] = ((c[0][k] * (1 - u) + c[1][k] * u) * (1 - v) + (c[2][k] * (1 - u) + c[3][k] * u) * v) * near + P.px[o + k] * (1 - near);
        im.data[j + 3] = 255;
      }
      g.putImageData(im, X1, Y1);
      bgL = lum(all);
      for (let y = y1; y < y2; y++) for (let x = x1; x < x2; x++) {
        const i = y * P.W + x, d = K.bg - P.g[i];
        if ((K.dark ? d : -d) > K.top * 0.75) { inkSum[0] += P.px[i * 4]; inkSum[1] += P.px[i * 4 + 1]; inkSum[2] += P.px[i * 4 + 2]; inkN++; }
      }
    }
    const ink = inkN ? inkSum.map(v => Math.round(v / inkN)) : null;
    bl.color = ink && Math.abs(lum(ink) - bgL) > 75 ? `rgb(${ink.join(",")})` : bgL > 128 ? "#111" : "#fff";
  }
  return c2;
}

// ---------- 3. Resultatet: två bilder med riktig text ----------
function snapPicEl(src, W, H, label) {
  const pic = el("div", "sn-pic"); pic.style.setProperty("--ratio", W / H);
  if (src.tagName === "CANVAS") { src.setAttribute("role", "img"); src.setAttribute("aria-label", label); } else src.alt = label;
  const layer = el("div", "sn-layer"); layer.style.width = W + "px"; layer.style.height = H + "px";
  pic.append(src, layer);
  // Textlagret är lika stort som bildens pixlar och skalas till den storlek bilden visas i
  const fit = () => { const w = pic.clientWidth; if (w) layer.style.transform = `scale(${w / W})`; };
  new ResizeObserver(fit).observe(pic); fit();
  pic._layer = layer;
  return pic;
}
function snapResult(out, cv, data, r) {
  snapStage("done");
  const P = snapGray(cv), blocks = snapLayout(P, r.blocks), W = P.W, H = P.H, t = { glossary: [] };
  RD = { lang: cfg().lang, tapped: new Map(), snap: true };
  const lang = langInfo().name.toLowerCase();
  // Originalet
  const im = el("img"); im.src = data;
  const A = snapPicEl(im, W, H, "Ditt foto"), LA = A._layer;
  LA.classList.add("orig"); LA.lang = cfg().lang;
  // Kopian på svenska
  const B = snapPicEl(snapErase(cv, P, blocks), W, H, "Ditt foto med texten på svenska"), LB = B._layer;
  LB.classList.add("sv"); LB.lang = "sv";
  const fig = (pic, title, sub) => {
    const f = el("section", "sn-fig"), h = el("div", "sn-fig-h"), tx = el("div");
    tx.append(el("h3", "", title), el("small", "", sub));
    const big = el("button", "sn-big", "⛶"); big.type = "button"; big.setAttribute("aria-label", `Visa ${title.toLowerCase()} i helskärm`);
    big.onclick = () => snapFull(pic, W / H);
    h.append(tx, big); f.append(h, pic);
    // Ett tryck på bilden (inte på ett ord, inte när text markeras) öppnar den stor
    pic.addEventListener("click", e => { if (snapSelText()) { e.stopPropagation(); return; } if (!e.target.closest(".rd-w") && !document.querySelector(".sn-full") && !document.querySelector(".rd-pop")) snapFull(pic, W / H); }, true);
    return f;
  };
  const row = el("div", "sn-acts");
  const save = el("button", "rd-btn primary", "📒 Spara orden du tryckt på"); save.type = "button"; save.onclick = snapSaveTapped;
  const crop = el("button", "rd-btn", "✂️ Ändra kanterna"); crop.type = "button"; crop.onclick = () => snapCrop();
  const again = el("button", "rd-btn", "📷 Nytt foto"); again.type = "button"; again.onclick = () => showSnap();
  row.append(save, crop, again);
  out.replaceChildren(fig(A, "Originalet", `Tryck på ett ord på ${lang}, eller markera text direkt i bilden`), fig(B, "På svenska", "Samma bild, översatt. Texten går att markera och kopiera"));
  if (r.cut) out.append(el("p", "sn-note", "Det var så mycket text att den sista delen inte kom med. Rama in en mindre del i taget."));
  out.append(row);
  // Raderna läggs ut när lagren finns på sidan (då går de att mäta)
  for (const bl of blocks) {
    const g = el("div", "sn-block");
    for (const l of bl.lines) {
      const [x1, , x2] = l.b, d = el("div", "sn-line");
      rdWords(d, l.t, t); d.append("\n");   // radbrytningen gör att orden inte klistras ihop när man markerar flera rader
      d.style.left = x1 + "px"; d.style.top = l.base - l.em * 0.98 + "px"; d.style.fontSize = l.em + "px"; d.style.lineHeight = l.em * 1.26 + "px";
      g.append(d); LA.append(g);
      const nw = d.offsetWidth;
      if (nw) d.style.transform = `scaleX(${(x2 - x1) / nw})`;
    }
  }
  snapSwedish(LB, blocks, W, H);
}
// Svenskan i samma ruta som originalet: samma storlek om den får plats, annars lite mindre
function snapSwedish(layer, blocks, W, H) {
  const m = Math.round(W * 0.012);
  for (const bl of blocks) {
    if (!bl.sv) continue;
    const [x1, y1, x2, y2] = bl.b, one = bl.lines.length === 1;
    // Ledig plats till höger och nedåt, fram till nästa textblock
    let maxR = W - m, maxB = H - m, minL = m;
    for (const o of blocks) {
      if (o === bl) continue;
      const vy = Math.min(o.b[3], y2) - Math.max(o.b[1], y1) > 0, vx = Math.min(o.b[2], x2) - Math.max(o.b[0], x1) > 0;
      if (vy && o.b[0] >= x2 - 2) maxR = Math.min(maxR, o.b[0] - bl.em * 0.5);
      if (vy && o.b[2] <= x1 + 2) minL = Math.max(minL, o.b[2] + bl.em * 0.5);
      if (vx && o.b[1] >= y2 - 2) maxB = Math.min(maxB, o.b[1] - bl.em * 0.2);
    }
    const ls = bl.lines.map(l => l.b[0]), cs = bl.lines.map(l => (l.b[0] + l.b[2]) / 2), spread = a => Math.max(...a) - Math.min(...a);
    const center = one ? Math.abs((x1 + x2) / 2 - W / 2) < W * 0.04 && x1 > W * 0.12 : spread(cs) < bl.em * 0.8 && spread(ls) > bl.em * 1.2;
    const d = el("div", "sn-svb" + (center ? " mid" : ""), bl.sv);
    d.style.color = bl.color;
    let left = x1, width = x2 - x1;
    if (one) { if (center) { const half = Math.min(maxR - (x1 + x2) / 2, (x1 + x2) / 2 - minL); left = (x1 + x2) / 2 - half; width = half * 2; } else width = Math.max(width, maxR - x1); }
    else width = Math.max(width, Math.min(maxR - x1, width * 1.06));
    d.style.left = left + "px"; d.style.width = width + "px";
    layer.append(d);
    d.style.fontWeight = bl.bold ? 700 : 400;
    const ratio = Math.max(1.12, Math.min(1.7, bl.step / bl.em)), room = Math.max(y2 - y1 + bl.em * 0.3, Math.min(maxB - y1, one ? bl.em * 3 : (y2 - y1) * 1.2));
    let size = bl.em;
    const set = () => { d.style.fontSize = size + "px"; d.style.lineHeight = size * ratio + "px"; };
    const okOne = () => { d.style.whiteSpace = "nowrap"; const ok = d.scrollWidth <= width + 1; d.style.whiteSpace = ""; return ok; };
    const okBox = () => d.scrollHeight - size * (ratio - 1) <= room && d.scrollWidth <= width + 1;
    const low = Math.max(7, bl.em * 0.5);
    set();
    // Först på en rad (om originalet var en rad), annars krymp tills rutan räcker
    if (one) while (size > bl.em * 0.72 && !okOne()) { size *= 0.96; set(); }
    while (size > low && !okBox()) { size *= 0.96; set(); }
    // Samma grundlinje som originalets första rad (Arial: 0,905 upp och 0,212 ner)
    d.style.top = bl.lines[0].base - (bl.em - size) * 0.4 - (size * ratio - size * 1.117) / 2 - size * 0.905 + "px";
  }
}
function snapSaveTapped() {
  const fresh = [...RD.tapped.values()].filter(w => !inMyCards(w.es));
  if (!fresh.length) { toast(RD.tapped.size ? "Orden finns redan i Mina kort" : "Tryck på några ord först"); return; }
  const k = fresh.filter(w => addToMyCards(w.sv, w.es)).length;
  toast(`📒 ${k} ord finns nu i Mina kort`); sfx("select");
}

// ---------- Helskärm: hela bilden utan klippning, med zoom ----------
function snapFull(node, ratio) {
  snapFullClose(); rdClosePop();
  const bg = el("div", "sn-full"); bg.setAttribute("role", "dialog"); bg.setAttribute("aria-modal", "true"); bg.setAttribute("aria-label", "Bilden i helskärm");
  const pan = el("div", "sn-pan"), hold = el("div", "sn-hold"), bar = el("div", "sn-fbar");
  // Bilden lånas från sidan (så att texten går att trycka på även här) och lämnas tillbaka när rutan stängs
  const home = node.isConnected ? document.createComment("sn") : null;
  if (home) node.replaceWith(home);
  hold.append(node); pan.append(hold); bg.append(pan, bar);
  let z = 1;
  const fit = () => { hold.style.width = Math.max(40, Math.min(pan.clientWidth - 16, (pan.clientHeight - 16) * ratio)) * z + "px"; };
  const zoom = (nz) => {
    nz = Math.max(1, Math.min(6, nz)); if (nz === z) return;
    const cx = (pan.scrollLeft + pan.clientWidth / 2) / pan.scrollWidth, cy = (pan.scrollTop + pan.clientHeight / 2) / pan.scrollHeight;
    z = nz; fit(); rdClosePop();
    pan.scrollLeft = cx * pan.scrollWidth - pan.clientWidth / 2; pan.scrollTop = cy * pan.scrollHeight - pan.clientHeight / 2;
    out.disabled = z <= 1; inn.disabled = z >= 6;
  };
  const btn = (txt, label, fn) => { const b = el("button", "", txt); b.type = "button"; b.setAttribute("aria-label", label); b.onclick = fn; bar.append(b); return b; };
  const out = btn("−", "Zooma ut", () => zoom(z / 1.5)), inn = btn("＋", "Zooma in", () => zoom(z * 1.5));
  btn("✕ Stäng", "Stäng", () => snapFullClose()).className = "close";
  out.disabled = true;
  // Nypa med två fingrar
  let pinch = null;
  const dist = e => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
  pan.addEventListener("touchstart", e => { if (e.touches.length === 2) pinch = { d: dist(e), z }; }, { passive: true });
  pan.addEventListener("touchmove", e => { if (pinch && e.touches.length === 2) { e.preventDefault(); zoom(pinch.z * dist(e) / pinch.d); } }, { passive: false });
  pan.addEventListener("touchend", e => { if (e.touches.length < 2) pinch = null; });
  const key = e => { if (e.key === "Escape") { e.stopPropagation(); snapFullClose(); } };
  const ro = new ResizeObserver(fit); ro.observe(pan);
  document.addEventListener("keydown", key, true);
  bg._close = () => {
    document.removeEventListener("keydown", key, true); ro.disconnect();
    if (home?.isConnected) home.replaceWith(node);
    bg.remove(); rdClosePop();
  };
  document.body.append(bg); fit();
  bar.lastChild.focus({ preventScroll: true });
}
function snapFullClose() { document.querySelector(".sn-full")?._close?.(); }

// ---------- Markerad text: översätt, lyssna, kopiera, gör kort ----------
function snapSelText() {
  const s = getSelection();
  if (!s || s.isCollapsed || !s.rangeCount) return "";
  const n = s.anchorNode, e = n && (n.nodeType === 1 ? n : n.parentElement);
  return e?.closest?.(".sn-layer") ? s.toString().replace(/-\s*\n\s*/g, "").replace(/\s+/g, " ").trim() : "";
}
let snapSelT = 0;
document.addEventListener("selectionchange", () => {
  clearTimeout(snapSelT);
  snapSelT = setTimeout(() => {
    const txt = snapSelText(), old = document.querySelector(".sn-sel");
    if (!txt) { if (old && !old.matches(":hover, :focus-within")) old.remove(); return; }
    if (old?._txt === txt) return;
    old?.remove();
    const orig = !!getSelection().anchorNode.parentElement.closest(".sn-layer.orig");
    const bar = el("div", "sn-sel"); bar._txt = txt;
    const info = el("p", "", txt.length > 90 ? txt.slice(0, 88) + "…" : txt), row = el("div", "sn-sel-row");
    bar.onpointerdown = e => { if (e.target.closest("button")) e.preventDefault(); };   // behåll markeringen
    const btn = (label, fn) => { const b = el("button", "", label); b.type = "button"; b.onclick = () => fn(b); row.append(b); return b; };
    if (orig) btn("🌐 Översätt", async b => {
      b.disabled = true; b.textContent = "Översätter …";
      const src = txt.slice(0, 700); let sv = "", es = src;
      try { const r = await aiCheck("", src); sv = r?.sv || ""; if (r?.es && src.split(" ").length <= 3) es = r.es; } catch { /* prova lexikon/MyMemory */ }
      if (!sv) { try { sv = (await freeTranslate(src, false))?.text || ""; } catch { /* gick inte */ } }
      if (!bar.isConnected) return;
      if (!sv) { b.disabled = false; b.textContent = "🌐 Översätt"; toast("Kunde inte översätta just nu"); return; }
      info.replaceChildren(el("b", "", sv)); b.remove();
      if (src.split(" ").length <= 8 && !inMyCards(es)) { const a = btn("＋ Kort", () => { if (addToMyCards(sv, es)) { toast(`📒 "${es}" finns nu i Mina kort`); sfx("select"); a.remove(); } }); a.className = "add"; row.prepend(a); }
    }).className = "add";
    if (orig) btn("🔊", () => speak(txt.slice(0, 300), 0.9)).setAttribute("aria-label", "Lyssna");
    btn("📋 Kopiera", async () => { try { await navigator.clipboard.writeText(txt); toast("📋 Kopierat"); } catch { document.execCommand("copy"); } });
    btn("✕", () => { getSelection().removeAllRanges(); bar.remove(); }).setAttribute("aria-label", "Stäng");
    bar.append(info, row); document.body.append(bar);
  }, 250);
});
(function snapHooks() {
  const prev = typeof klViewChange === "function" ? klViewChange : null;
  window.klViewChange = function (name) {
    if (prev) prev(name);
    if (name === "snap") return;
    snapFullClose(); document.querySelector(".sn-sel")?.remove();
    if (SN?.url) URL.revokeObjectURL(SN.url);
    SN = null;
  };
})();

// ---------- Reserv: texten i en ruta (när workern inte har det nya läget) ----------
function snapShow(out, text) {
  const t = { glossary: [] };
  const box = el("div", "sn-text");
  box.append(el("small", "sn-text-h", "👆 Tryck på ett ord"));
  text.split(/\n{2,}/).forEach(par => {
    const p = el("p", "rd-p");
    par.split(/\n/).forEach((line, i) => { if (i) p.append(el("br")); rdWords(p, line, t); });
    box.append(p);
  });
  const row = el("div", "sn-acts");
  const all = el("button", "rd-btn", "🌐 Översätt allt"); all.type = "button";
  const trans = el("div", "sn-trans hidden");
  all.onclick = async () => {
    all.disabled = true; all.textContent = "Översätter …";
    try {
      const src = text.replace(/\s+/g, " ").slice(0, 700);
      let sv = "";
      try { const r = await aiCheck("", src); sv = r?.sv || ""; } catch { /* prova lexikon/MyMemory */ }
      if (!sv) { const f = await freeTranslate(src, false); sv = f?.text || ""; }
      if (!sv) throw new Error("ingen översättning");
      trans.replaceChildren(el("small", "", "På svenska"), el("p", "", sv));
      trans.classList.remove("hidden");
      all.textContent = "✓ Översatt";
    } catch {
      toast("Kunde inte översätta texten just nu");
      all.disabled = false; all.textContent = "🌐 Översätt allt";
    }
  };
  const save = el("button", "rd-btn primary", "📒 Spara orden du tryckt på"); save.type = "button";
  save.onclick = snapSaveTapped;
  const again = el("button", "rd-btn", "📷 Nytt foto"); again.type = "button";
  again.onclick = () => showSnap();
  row.append(all, save, again);
  out.append(box, trans, row);
}
