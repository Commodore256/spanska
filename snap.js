"use strict";
// =====================================================================
//  📷 Fota och översätt (beta) – en ruta i Smart import (bara språk)
// =====================================================================
// 1. Välj bild → hela bilden visas och de fyra vita kanterna dras in (snapCrop). Bara det innanför skickas till AI:n.
// 2. Appen hittar textraderna själv i bilden (snapLines) och klipper ut dem som numrerade remsor. Workern (läget "snapLines")
//    läser remsorna och översätter dem stycke för stycke. Rader som missas frågas en gång till.
// 3. Raden får sin text exakt där den står. På den svenska kopian målas bokstäverna över och svenskan skrivs dit.
//    Stycken som är osäkra lämnas orörda och visas under bilden i stället.
// Tryck på en bild → helskärm utan beskärning (snapFull). Inget sparas – bara korten du lägger till.
// Har workern inte läget "snapLines" används det gamla ("ocr" + snapShow: texten i en ruta).
// =====================================================================
let SN = null;   // { img (originalbilden), url, crop: {l,t,r,b} i andelar 0–1 }

// cmp === true: jämför Basic och Premium på samma foto (från Testa AI)
function showSnap(cmp) {
  const compare = cmp === true;
  if (!isLanguage()) { toast("Fota och översätt finns för språk"); return; }
  titleEl.textContent = compare ? "Jämför foton" : "Fota och översätt";
  goBack = compare ? showAiTest : showHome; reopen = () => showSnap(compare);
  render("tpl-snap", "snap");
  RD = { lang: cfg().lang, tapped: new Map(), snap: true };
  const v = view.querySelector(".sn-view");
  const hero = el("div", "sn-hero");
  const ic = el("span", "sn-hero-ic");
  ic.innerHTML = `<svg viewBox="0 0 24 24"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.6"/></svg>`;
  const ht = el("div", "sn-hero-tx");
  const h = el("h2", "", compare ? "Jämför Basic och Premium" : "Fota och översätt"); if (!compare) h.append(el("span", "ib-beta", "Beta"));
  ht.append(h, el("p", "", compare ? "Samma foto läses av på båda sätten. Du ser vad det kostade, hur lång tid det tog och vilka rader som lästes olika." : `Fota en skylt, en meny eller en sida på ${langInfo().name.toLowerCase()}. Rama in texten, så får du den på svenska direkt i bilden – och kan trycka på orden och spara dem som kort.`));
  hero.append(ic, ht);
  v.append(hero);
  if (!aiEnabled()) {
    v.append(el("p", "sn-note", "🔒 Den här delen behöver AI:n för att läsa av bilden. Koppla AI:n under ⚙ Inställningar."));
    return;
  }
  const pick = (capture) => {
    const f = el("input"); f.type = "file"; f.accept = "image/*";
    if (capture) f.setAttribute("capture", "environment");
    f.onchange = () => { const file = f.files?.[0]; if (file) snapPick(file, compare); };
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
  v.append(btns); if (!compare) v.append(ktLeftNote("foto")); v.append(out);
  if (!navigator.onLine) out.append(el("p", "sn-note", "📶 Du är offline – bilden läses av när du har nät igen."));
}
// ---------- 1. Bilden och beskärningen ----------
async function snapPick(file, compare = false) {
  if (!/^image\//.test(file.type)) { toast("Det där var ingen bild"); return; }
  const url = URL.createObjectURL(file), img = new Image();
  img.alt = "Ditt foto";
  try { await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = url; }); }
  catch { URL.revokeObjectURL(url); toast("Kunde inte läsa bilden"); return; }
  if (currentView !== "snap") { URL.revokeObjectURL(url); return; }
  if (SN?.url) URL.revokeObjectURL(SN.url);
  SN = { img, url, compare, crop: { l: 0, t: 0, r: 1, b: 1 } };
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
  // Bilden ligger på en egen yta som zoomas in mot det inramade (med lite av det utanför kvar runt om)
  const inn = el("div", "sn-cropin"); inn.append(img, frame); box.append(inn);
  // V = bildens läge och storlek i andelar av fönstret (sx, sy: bredd och höjd)
  const V = { x: 0, y: 0, sx: 1, sy: 1 }, R = img.naturalWidth / img.naturalHeight;
  const A = () => R * box.clientHeight / (box.clientWidth || 1);                 // bredd per höjd, i fönstrets andelar
  const size = sy => { V.sy = sy; V.sx = sy * A(); }, whole = () => Math.min(1, 1 / A());   // hela bilden syns
  const place = () => { inn.style.width = V.sx * 100 + "%"; inn.style.height = V.sy * 100 + "%"; inn.style.left = V.x * 100 + "%"; inn.style.top = V.y * 100 + "%"; };
  const inside = () => { V.x = V.sx <= 1 ? (1 - V.sx) / 2 : Math.min(0, Math.max(1 - V.sx, V.x)); V.y = V.sy <= 1 ? (1 - V.sy) / 2 : Math.min(0, Math.max(1 - V.sy, V.y)); };
  const fit = (soft = true) => {
    const w0 = whole(); size(Math.max(w0, Math.min(w0 * 8, 0.84 / (c.b - c.t), (c.l === 0 && c.r === 1 ? 1 : 0.86) / ((c.r - c.l) * A()))));
    V.x = 0.5 - V.sx * (c.l + c.r) / 2; V.y = 0.5 - V.sy * (c.t + c.b) / 2; inside();
    inn.classList.toggle("soft", soft); place();
  };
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
      inn.classList.remove("soft");
      const r = box.getBoundingClientRect(), px = e2 => (e2.clientX - r.left) / r.width, py = e2 => (e2.clientY - r.top) / r.height;
      const p = { x: px(e), y: py(e) }, X = q => V.x + q * V.sx, Y = q => V.y + q * V.sy;
      const off = { l: p.x - X(c.l), r: p.x - X(c.r), t: p.y - Y(c.t), b: p.y - Y(c.b) };
      frame.classList.add("drag");
      let run = 0;
      const step = () => {
        run = 0;
        // Vid fönstrets kant zoomas bilden ut, så att man kan dra tillbaka kanten hur långt som helst
        const out = k.includes("l") && p.x < 0.05 && V.x < -1e-4 || k.includes("r") && p.x > 0.95 && V.x + V.sx > 1.0001 || k.includes("t") && p.y < 0.05 && V.y < -1e-4 || k.includes("b") && p.y > 0.95 && V.y + V.sy > 1.0001;
        if (out) {
          const o = { ...V }, fx = k.includes("l") ? 1 : k.includes("r") ? 0 : 0.5, fy = k.includes("t") ? 1 : k.includes("b") ? 0 : 0.5;
          size(Math.max(whole(), V.sy * 0.975)); const f = V.sy / o.sy; V.x = fx - (fx - o.x) * f; V.y = fy - (fy - o.y) * f; inside(); place();
        }
        for (const q of k) move(q, q === "l" || q === "r" ? (p.x - off[q] - V.x) / V.sx : (p.y - off[q] - V.y) / V.sy);
        draw();
        if (out) run = requestAnimationFrame(step);
      };
      h.onpointermove = ev => { p.x = px(ev); p.y = py(ev); if (!run) run = requestAnimationFrame(step); };
      h.onpointerup = h.onpointercancel = () => { h.onpointermove = null; if (run) { cancelAnimationFrame(run); step(); cancelAnimationFrame(run); } frame.classList.remove("drag"); fit(); };
    };
    h.onclick = e => e.stopPropagation();
    h.onkeydown = e => {
      const d = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key];
      if (!d || k.length > 1) return;
      e.preventDefault(); move(k, c[k] + d * 0.01); draw(); fit();
    };
    frame.append(h);
  }
  box.onclick = () => { const big = el("img"); big.src = SN.url; big.alt = "Ditt foto"; snapFull(big, SN.img.naturalWidth / SN.img.naturalHeight); };
  const row = el("div", "sn-acts");
  const go = el("button", "rd-btn primary sn-go", SN.compare ? "Läs av med båda" : "✨ Läs av texten"); go.type = "button"; go.onclick = () => snapRead();
  const full = el("button", "rd-btn", "Hela bilden"); full.type = "button"; full.onclick = () => { Object.assign(c, { l: 0, t: 0, r: 1, b: 1 }); draw(); fit(); };
  const other = el("button", "rd-btn", "📷 Ny bild"); other.type = "button"; other.onclick = () => showSnap(SN?.compare);
  row.append(go, full, other);
  out.append(head, box, row);
  draw(); fit(false);
  const ro = new ResizeObserver(() => { if (!box.isConnected) return ro.disconnect(); if (!frame.classList.contains("drag")) fit(false); }); ro.observe(box);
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
// Det inramade ur originalbilden, upprätat
function snapCut(img, c, edge = 2200) {
  const sx = Math.round(c.l * img.naturalWidth), sy = Math.round(c.t * img.naturalHeight);
  const sw = Math.max(20, Math.round((c.r - c.l) * img.naturalWidth)), sh = Math.max(20, Math.round((c.b - c.t) * img.naturalHeight));
  let deg = 0; try { deg = snapSkew(img, sx, sy, sw, sh); } catch { /* ingen upprätning */ }
  const a = deg * Math.PI / 180, cs = Math.abs(Math.cos(a)), sn = Math.abs(Math.sin(a)), bw = sw * cs + sh * sn, bh = sw * sn + sh * cs;
  // Små utsnitt förstoras lite: då blir små bokstäver lättare att läsa och ringa in
  const m = Math.max(bw, bh), k = Math.min(edge / m, Math.max(1, Math.min(2, 1000 / m)));
  const cv = document.createElement("canvas");
  cv.width = Math.max(20, Math.min(edge, Math.round(bw * k))); cv.height = Math.max(20, Math.min(edge, Math.round(bh * k)));
  const g = cv.getContext("2d", { willReadFrequently: true });
  g.imageSmoothingQuality = "high";
  g.fillStyle = "#fff"; g.fillRect(0, 0, cv.width, cv.height);
  if (deg) {   // hörnen som blir tomma när bilden vrids fylls med en mjuk version av bilden, inte vitt
    const s = document.createElement("canvas"); s.width = s.height = 6; const q = s.getContext("2d"); q.imageSmoothingQuality = "high"; q.drawImage(img, sx, sy, sw, sh, 0, 0, 6, 6);
    g.drawImage(s, 0.5, 0.5, 5, 5, 0, 0, cv.width, cv.height);
  }
  g.translate(cv.width / 2, cv.height / 2); g.rotate(a); g.scale(k, k);
  g.drawImage(img, sx, sy, sw, sh, -sw / 2, -sh / 2, sw, sh);
  g.setTransform(1, 0, 0, 1, 0, 0);
  cv._deg = deg;
  return cv;
}

// ---------- 2. Avläsningen ----------
// Felet på vanlig svenska, och om det är värt att försöka igen direkt
function snapErr(e) {
  const m = String(e?.message || e), code = Number((m.match(/(?:svarade|HTTP)\s+(\d{3})/) || [])[1] || e?.status || 0);
  if (e?.code === "limit") return { text: m };   // veckans foton eller dagens tak
  if (/kostnadsgränsen/i.test(m)) return { text: m.replace(/^.*?(?=Claude är pausad)/, "") };
  if (/usage limits?/i.test(m)) { const d = (m.match(/access on (\d{4}-\d{2}-\d{2})/) || [])[1]; return { text: "Månadens kostnadsgräns för AI:n är nådd" + (d ? `. Den öppnas igen ${d}` : "") + " – eller när gränsen höjs i Claude Console." }; }
  if (/credit balance|billing/i.test(m)) return { text: "AI-kontot har slut på krediter. Fyll på hos Anthropic, sedan fungerar det igen." };
  if (code === 529 || /overloaded/i.test(m)) return { again: true, text: "AI:n är överbelastad just nu. Vänta någon minut och försök igen." };
  if (code === 429 || /rate.?limit/i.test(m)) return { again: true, text: "Det blev för många frågor till AI:n på kort tid. Vänta en minut och försök igen." };
  if (code === 401 || code === 403) return { text: "AI-servern nekade åtkomst. Logga in igen under ⚙ Inställningar." };
  if (code === 413 || /too large|exceeds/i.test(m)) return { text: "Bilden blev för stor. Rama in en mindre del och försök igen." };
  if (/inte i tid/i.test(m) || code === 524 || code === 504) return { text: "Det tog för lång tid. Rama in en mindre del av bilden och försök igen." };
  if (/failed to fetch|networkerror|load failed/i.test(m)) return { again: true, text: "Kunde inte nå AI-servern. Kolla nätet och försök igen." };
  if (code >= 500 || /tomt svar/i.test(m)) return { again: true, text: "AI-servern fick ett tillfälligt fel. Försök igen om en stund." };
  return { text: "Bilden gick inte att läsa." };
}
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
  const fail = (msg, full = false) => {
    shot.classList.remove("busy");
    status.textContent = msg;
    const row = el("div", "sn-acts");
    if (full) {   // veckans foton är slut: att försöka igen hjälper inte
      const me = el("button", "rd-btn primary", "Mitt konto"); me.type = "button"; me.onclick = () => showKonto();
      if (ktMe()) { row.append(me); out.append(row); }
      return;
    }
    const re = el("button", "rd-btn primary", "Försök igen"); re.type = "button"; re.onclick = () => snapRead();
    const cr = el("button", "rd-btn", "✂️ Ändra kanterna"); cr.type = "button"; cr.onclick = () => snapCrop();
    row.append(re, cr); out.append(row);
  };
  const post = snapPost(alive2, t => { status.textContent = t; });
  try {
    await new Promise(ok => setTimeout(ok, 30));   // låt bilden synas innan bildanalysen räknar
    const P = snapGray(cv), M = snapMask(P), lines = snapLines(P, M);
    let r = null;
    if (lines.length) {
      if (my.compare) { await snapCompare(out, cv, data, P, M, lines, alive2, status); return; }
      try { r = (await snapReadLines(cv, lines, typeof aiTier === "function" ? aiTier() : "premium", post, alive2, t => { status.textContent = t; })).r; }
      catch (e) { if (!/inget ord/i.test(String(e.message || e))) throw e; }   // en worker utan det nya läget
      if (!alive2()) return;
    } else if (my.compare) { fail("Jag hittade inga textrader i bilden. Prova att fota närmare och rakt framifrån."); return; }
    if (r && Array.isArray(r.blocks) && (r.blocks.length || r.extra?.length)) {
      snapResult(out, cv, data, r, P, M, lines);
    } else {
      const o = await post({ mode: "ocr", snap: true, images: [data], pdfs: [] });
      if (!alive2()) return;
      const text = String(o.text || "").replace(/\[oläsligt\]/gi, "…").trim();
      if (!text) { fail("Jag hittade ingen text i bilden. Prova att fota närmare och rakt framifrån."); return; }
      shot.classList.remove("busy"); status.remove();
      snapStage("done");
      if (!Array.isArray(r?.blocks)) out.append(el("p", "sn-note", lines.length ? "Texten kan inte läggas på bilden än – AI-servern (worker.js) behöver uppdateras i Cloudflare." : "Raderna gick inte att hitta i bilden, så texten visas här i stället."));
      snapShow(out, text);
      const cr = el("button", "rd-btn", "✂️ Ändra kanterna"); cr.type = "button"; cr.onclick = () => snapCrop(); out.append(cr);
    }
    sfx("popup");
  } catch (e) {
    console.error("Fota och översätt:", e);
    if (alive2()) { fail((e?.code === "limit" ? "" : "⚠ ") + snapErr(e).text, e?.code === "limit"); if (e?.code !== "limit") out.append(el("small", "sn-errcode", "Felkod: " + String(e.message || e).replace(/\s+/g, " ").slice(0, 220))); }
  } finally { clearTimeout(slow); }
}

// Skickar en fråga till workern. Tillfälliga fel (överbelastad AI, tappat nät) försöks en gång till innan något fel visas.
function snapPost(alive, say) {
  const job = aiJob("foto", true);   // alla frågor om samma foto räknas som ett
  const send = (body, tier) => {
    const ai = aiConfig(), c = aiCfgPayload();
    return fetchJson(ai.url.replace(/\/+$/, ""), { method: "POST", headers: aiHeaders(ai), body: JSON.stringify({ ...body, job, cfg: tier ? { ...c, tier } : c }) }, 150000);
  };
  return async (body, tier) => {
    try { return await send(body, tier); }
    catch (e) {
      if (!snapErr(e).again || !alive() || body.who === "haiku") throw e;   // krånglar Haiku tar Sonnet över direkt
      say("AI:n svarade inte – försöker igen …");
      await new Promise(ok => setTimeout(ok, 3500));
      if (!alive()) throw e;
      return send(body, tier);
    }
  };
}
// Läser av raderna. Premium: Sonnet läser allt. Basic: Haiku läser allt, och Sonnet läser om raderna som verkar svåra.
// Svar: { r, hard (rader som Sonnet läste om), all (Sonnet fick läsa allt), cost (miljondels dollar, null = okänt) }
async function snapReadLines(cv, lines, tier, post, alive, say) {
  // Hela fotot (litet, för sammanhanget) + remsorna
  const small = edge => {
    const over = document.createElement("canvas"), k = Math.min(1, edge / Math.max(cv.width, cv.height));
    over.width = Math.round(cv.width * k); over.height = Math.round(cv.height * k);
    const og = over.getContext("2d"); og.imageSmoothingQuality = "high"; og.drawImage(cv, 0, 0, over.width, over.height);
    return over.toDataURL("image/jpeg", 0.8);
  };
  const full = small(1100), info = { r: null, hard: 0, all: false, cost: null };
  const rows = n => `${n} ${n === 1 ? "rad" : "rader"}`;
  const ask = async (ls, who, photo = full) => {
    const s = snapSheets(cv, ls);
    const r = await post({ mode: "snapLines", photo, sheets: s.pages.map(c => c.toDataURL("image/jpeg", 0.85)), ids: s.ids, who }, tier);
    if (r?._use) info.cost = (info.cost || 0) + r._use.c;
    r._sent = new Set(s.ids);
    return r;
  };
  // Översätter stycken från den avlästa texten. Sonnet först, Haiku om det inte går.
  const translate = async (blocks, check = false) => {
    if (!blocks.length) return;
    if (blocks.length > 60) { const parts = []; for (let i = 0; i < blocks.length; i += 60) parts.push(translate(blocks.slice(i, i + 60), check)); await Promise.all(parts); return; }
    const texts = blocks.map(b => b.lines.map(q => q.t).join("\n"));
    for (const who of check ? ["sonnet"] : ["sonnet", "haiku"]) {
      try {
        const t = await post({ mode: "snapText", who, texts, ...(check ? { check } : {}) }, tier);
        if (t?._use) info.cost = (info.cost || 0) + t._use.c;
        if (Array.isArray(t?.sv) && t.sv.length === blocks.length) { blocks.forEach((b, i) => { if (String(t.sv[i] || "").trim()) b.sv = String(t.sv[i]).trim(); }); return; }
      } catch (e) { console.warn(`Texten kunde inte översättas (${who}):`, e); if (e.code === "limit") return; }
    }
  };
  if (tier === "basic" || tier === "premiumny") {   // Premium ny (test) läser foton på samma sätt som Basic
    let r = null;
    try {
      r = await ask(lines, "haiku");
      const rest = lines.filter(l => !r._sent.has(l.n));   // mycket text: det som inte fick plats i första frågan
      if (rest.length && Array.isArray(r.blocks) && alive()) r = snapMerge(r, await ask(rest, "haiku"), rest);
    } catch (e) {
      if (e?.code === "limit" || /inget ord|kostnadsgräns|usage limit|credit balance/i.test(String(e.message || e)) || !alive()) throw e;
      console.warn("Haiku kunde inte läsa fotot, Sonnet tar över:", e);
    }
    if (!alive()) return info;
    // En äldre worker svarar alltid med Sonnet
    if (r && Array.isArray(r.blocks) && !/sonnet/.test(String(r.model))) {
      // Stycken som Haiku delat upp fel sätts ihop här. Haiku läser bra men översätter sämre, så Sonnet
      // översätter den avlästa texten (billigt, bilden skickas inte) och läser bara om raderna som verkar svåra.
      r = snapJoin(lines, r);
      const hard = snapHard(lines, r);
      if (hard.length <= lines.length * 0.5) {
        const H = new Set(hard.map(l => l.n)), text = r.blocks.filter(b => !b.lines.some(q => H.has(q.n)) && /\p{L}/u.test(snapSrc(b)));
        say(hard.length ? `Översätter och dubbelkollar ${rows(hard.length)} …` : "Översätter …");
        const [redo] = await Promise.all([
          hard.length ? ask(hard, "sonnet", small(760)).catch(e => { console.warn("Sonnet kunde inte dubbelkolla:", e); return null; }) : null,
          translate(text)
        ]);
        if (!alive()) return info;
        if (redo) { r = snapMerge(r, redo, hard); info.hard = hard.length; }
        // Tal, siffror och namn som inte stämmer med originalet översätts en gång till
        const odd = r.blocks.filter(b => /\p{L}/u.test(snapSrc(b)) && (!String(b.sv || "").trim() || snapLost(snapSrc(b), b.sv, cfg().lang)));
        if (odd.length && odd.length <= 20) { say("Kontrollerar tal och namn …"); await translate(odd, true); }
        return { ...info, r };
      }
      say("Svår bild – läser av den noggrannare …");
    } else if (r) info.r = r;
    info.all = true;
  }
  let r = info.r || await ask(lines, "sonnet");
  if (!alive() || !Array.isArray(r?.blocks)) return { ...info, r };
  // Rader som AI:n hoppade över, eller vars text inte alls passar radens längd, frågas en gång till
  const redo = snapRedo(lines, r);
  if (redo.length) {
    say(`Dubbelkollar ${rows(redo.length)} …`);
    try { r = snapMerge(r, await ask(redo, "sonnet"), redo); } catch { /* svaret vi har duger */ }
  }
  return { ...info, r };
}
// Raderna som Sonnet ska läsa om i bilden: osäkra, oläsliga, dubbla och överhoppade (översättningen kollas för sig)
function snapHard(lines, r) {
  const bad = new Set(r.unsure || []), by = new Map(lines.map(l => [l.n, l])), seen = new Map();
  for (const b of r.blocks) {
    const flat = t => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
    for (const q of b.lines) {
      if (/\ufffd|\[[^\]]*\]|\?{2,}|_{2,}/.test(q.t)) bad.add(q.n);
      const f = flat(q.t); if (f.length < 15) continue;
      // Samma text på två rader intill varandra: en av dem är nog fel. Längre isär kan det vara en upprepning i texten.
      if (seen.has(f) && Math.abs(seen.get(f) - q.n) <= 2) { bad.add(q.n); bad.add(seen.get(f)); }
      seen.set(f, q.n);
    }
  }
  // Långa rader som Haiku kallade "ingen text" (korta är oftast mönster och streck)
  const got = new Set(r.blocks.flatMap(b => b.lines.map(q => q.n)));
  (r.skip || []).map(n => by.get(n)).filter(l => l && !got.has(l.n) && l.x2 - l.x1 > l.h * 8).slice(0, 10).forEach(l => bad.add(l.n));
  // Korta överhoppade rader som står i linje med läst text (ett namn under ett brev) är nog också text
  const read = lines.filter(l => got.has(l.n)), mid = l => (l.b[1] + l.b[3]) / 2;
  (r.skip || []).map(n => by.get(n)).filter(l => l && !got.has(l.n) && l.x2 - l.x1 > l.h * 1.5 && read.some(q => Math.abs(q.x1 - l.x1) < q.h * 1.5 && Math.abs(mid(q) - mid(l)) < q.h * 4 && l.h / q.h > 0.6 && l.h / q.h < 1.6)).slice(0, 6).forEach(l => bad.add(l.n));
  return snapRedo(lines, r, bad);
}
// "(ingår i block 2)" och liknande i stället för en översättning
const SN_REF = /^\W*(?:(?:ingår|fortsätter|fortsättning|hör|se|samma|del|översatt|översätts)\b.{0,30}\b(?:block|rad|remsa|ovan|föregående|stycket)\b.{0,12}|(?:block|rad|remsa)\s*\d+)\W*$/i;
// Sätter ihop stycken som delats mitt i en mening, och rader som bara fått en hänvisning. Ihopsatta stycken får tom översättning.
function snapJoin(lines, r) {
  const at = new Map(lines.map((l, i) => [l.n, i])), pos = b => Math.min(...b.lines.map(q => at.get(q.n) ?? 1e9));
  const bl = r.blocks.map(b => ({ ...b, sv: SN_REF.test(String(b.sv || "").trim()) && !b.lines.some(q => /\bblock/i.test(q.t)) ? null : b.sv })).sort((a, b) => pos(a) - pos(b));
  const up = bl.map((_, i) => i), find = i => { while (up[i] !== i) i = up[i]; return i; }, link = (a, b) => { const x = find(a), y = find(b); if (x !== y) up[Math.max(x, y)] = Math.min(x, y); };
  for (const [a, b] of snapBroken(lines, bl)) link(bl.indexOf(a), bl.indexOf(b));
  bl.forEach((b, i) => {
    if (b.sv !== null || find(i) !== i) return;
    const n = Number((String(r.blocks.find(q => q.lines[0].n === b.lines[0].n)?.sv).match(/\d+/) || [])[0]), to = bl.findIndex((q, k) => k < i && q.lines.some(l => l.n === n));
    if (to >= 0) link(to, i); else if (i) link(i - 1, i);
  });
  const out = new Map();
  bl.forEach((b, i) => { const k = find(i), g = out.get(k); if (g) { g.lines.push(...b.lines); g.sv = ""; } else out.set(k, { ...b, lines: b.lines.slice(), sv: b.sv || "" }); });
  for (const g of out.values()) g.lines.sort((a, b) => (at.get(a.n) ?? 0) - (at.get(b.n) ?? 0));
  return { ...r, blocks: [...out.values()] };
}
// Finns siffror och namn i originalet kvar i översättningen?
function snapLost(src, sv, lang) {
  const plain = t => stripAccents(String(t || "").toLowerCase()), to = plain(sv);
  const num = t => (String(t || "").replace(/(\d)[\s\u00a0\u202f](?=\d{3}(?!\d))/g, "$1").match(/\d+(?:[.,:]\d+)*/g) || []).map(x => x.replace(/[.,:]/g, ""));
  const have = num(sv); if (num(src).some(x => !have.includes(x))) return true;
  if (lang === "es" && snapWordNums(src).some(n => !to.includes(plain(svNumber(n))) && !have.includes(String(n)))) return true;
  // Namn: stor bokstav mitt i en mening. (Engelska och tyska har stor bokstav på annat också.)
  if (!["es", "fr", "it", "pt"].includes(lang)) return false;
  const names = [...src.matchAll(/(?<=[\p{L}\p{N},;]\s)\p{Lu}\p{Ll}{2,}/gu)].map(m => plain(m[0]));
  return names.some(n => !SN_PLACES.test(n) && !to.includes(n.slice(0, Math.max(3, n.length - 2))));
}
// Texten i ett stycke på en rad
function snapSrc(b) { return b.lines.map(q => q.t).join(" "); }
const SV_ONES = ["noll", "ett", "två", "tre", "fyra", "fem", "sex", "sju", "åtta", "nio", "tio", "elva", "tolv", "tretton", "fjorton", "femton", "sexton", "sjutton", "arton", "nitton"];
const SV_TENS = ["", "", "tjugo", "trettio", "fyrtio", "femtio", "sextio", "sjuttio", "åttio", "nittio"];
function svNumber(n) { return n < 20 ? SV_ONES[n] : SV_TENS[Math.floor(n / 10)] + (n % 10 ? SV_ONES[n % 10] : ""); }
// Tal mellan 13 och 99 som är skrivna med ord på spanska ("setenta y ocho" = 78). Klockslag och större tal hoppas över:
// de skrivs ofta på ett annat sätt på svenska (las seis y media = halv sju).
const ES_NUM = (() => {
  const m = { trece: 13, catorce: 14, quince: 15, dieciseis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19, veinte: 20 };
  ["un", "dos", "tres", "cuatro", "cinco", "seis", "siete", "ocho", "nueve"].forEach((w, i) => { m["veinti" + w] = 21 + i; });
  m.veintiuno = m.veintiuna = 21;
  ["treinta", "cuarenta", "cincuenta", "sesenta", "setenta", "ochenta", "noventa"].forEach((w, i) => { m[w] = 30 + i * 10; });
  return m;
})();
const ES_ONE = { un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9 };
const ES_BIG = /^(cien|ciento|mil|millon|millones|\w+cient[oa]s|quinient[oa]s)$/;
function snapWordNums(src) {
  const w = stripAccents(String(src || "").toLowerCase()).match(/[a-zñ]+/g) || [], out = [];
  for (let i = 0; i < w.length; i++) {
    let n = ES_NUM[w[i]]; if (!n) continue;
    const from = i;
    if (n >= 30 && w[i + 1] === "y" && ES_ONE[w[i + 2]]) { n += ES_ONE[w[i + 2]]; i += 2; }
    if (ES_BIG.test(w[from - 1] || "") || ES_BIG.test(w[i + 1] || "")) continue;
    if (w[from - 1] === "las" && /^(a|son|eran|hasta|desde|sobre|de|para|entre|y)$/.test(w[from - 2] || "")) continue;
    if (n === 15 && /^dias?$/.test(w[i + 1] || "")) continue;   // quince días = två veckor
    out.push(n);
  }
  return out;
}
// Namn som heter något annat på svenska
const SN_PLACES = /^(espan|suecia|aleman|allemagne|germania|inglat|anglet|inghil|londr|franc|ital|estad|etats|stati|unid|unis|unit|navid|noel|natale|natal|pascu|semana|santa|dios|dieu|dio|deus|nueva|nouvel|grecia|suiza|suisse|svizz|dinamar|danem|norueg|norve|finland|paises|pays|mar$|mer$|oceano|senor|madame|monsieur|don$|dona$)/;
// Stycken intill varandra där meningen fortsätter: inget skiljetecken på slutet, liten bokstav i nästa. Ord- och matlistor räknas inte.
function snapBroken(lines, blocks) {
  const by = new Map(lines.map(l => [l.n, l])), out = [];
  const ends = blocks.map(b => ({ b, a: by.get(b.lines[0]?.n), z: by.get(b.lines[b.lines.length - 1]?.n) })).filter(q => q.a && q.z);
  // En kort rad med en annan kort rad bredvid sig är en rad i en ordlista eller tabell, inte en bit av en mening
  const all = blocks.flatMap(b => b.lines).map(q => ({ l: by.get(q.n), len: q.t.trim().length })).filter(q => q.l), mid = l => (l.b[1] + l.b[3]) / 2;
  const cell = l => { const me = all.find(q => q.l === l); return !!me && me.len < 36 && all.some(q => q.l !== l && q.len < 36 && Math.abs(mid(q.l) - mid(l)) < l.h * 0.8 && (q.l.x1 > l.x2 || q.l.x2 < l.x1)); };
  for (const p of ends) {
    const t = p.b.lines[p.b.lines.length - 1].t.trim();
    if (cell(p.z)) continue;
    if (wordCount(t) < 4 || /[.!?:;…»"”)]$/.test(t)) continue;
    for (const q of ends) {
      if (q === p || !/^\p{Ll}/u.test(q.b.lines[0].t.trim())) continue;
      const gap = (q.a.b[1] + q.a.b[3]) / 2 - (p.z.b[1] + p.z.b[3]) / 2, h = p.z.h;
      if (gap > h * 0.5 && gap < h * 5 && Math.abs(q.a.x1 - p.z.x1) < h * 2.5 && q.a.h / h > 0.6 && q.a.h / h < 1.6) out.push([p.b, q.b]);
    }
  }
  return out;
}

// Rader att fråga om igen: de som saknas i svaret och de där texten är orimligt kort eller lång. Hela stycket runt en sådan rad följer med.
function snapRedo(lines, r, more = []) {
  const got = new Map(), skip = new Set(r.skip || []), by = new Map(lines.map(l => [l.n, l]));
  r.blocks.forEach((b, i) => b.lines.forEach(q => { if (!got.has(q.n)) got.set(q.n, { t: q.t, i }); }));
  const ratio = new Map(); for (const [n, q] of got) { const l = by.get(n); if (l && q.t.length > 5) ratio.set(n, (l.x2 - l.x1) / (snapMetric(q.t).w * (l.up / snapMetric(q.t).up))); }
  const mid = ratio.size > 3 ? snapMid([...ratio.values()]) : 1, bad = new Set();
  for (const [n, v] of ratio) if (v / mid > 1.7 || v / mid < 0.55) bad.add(n);
  for (const l of lines) if (!got.has(l.n) && !skip.has(l.n)) bad.add(l.n);
  for (const n of more) if (by.has(n)) bad.add(n);
  if (!bad.size) return [];
  const all = new Set(bad);
  r.blocks.forEach(b => {
    const ls = b.lines.map(q => by.get(q.n)).filter(Boolean); if (!ls.length) return;
    const h = snapMid(ls.map(l => l.h)), x1 = Math.min(...ls.map(l => l.x1)), x2 = Math.max(...ls.map(l => l.x2)), y1 = Math.min(...ls.map(l => l.b[1])) - h, y2 = Math.max(...ls.map(l => l.b[3])) + h;
    if (ls.some(l => bad.has(l.n)) || [...bad].some(n => { const l = by.get(n), y = (l.b[1] + l.b[3]) / 2; return y > y1 && y < y2 && Math.min(l.x2, x2) - Math.max(l.x1, x1) > (l.x2 - l.x1) * 0.3; })) ls.forEach(l => all.add(l.n));
  });
  return lines.filter(l => all.has(l.n));
}
function snapMerge(a, b, redo) {
  if (!b || !Array.isArray(b.blocks)) return a;
  const now = new Set(b.blocks.flatMap(q => q.lines.map(l => l.n)));
  // Ett gammalt stycke byts ut bara om det nya svaret har alla dess rader
  const keep = a.blocks.filter(q => !q.lines.every(l => now.has(l.n))), held = new Set(keep.flatMap(q => q.lines.map(l => l.n)));
  const fresh = b.blocks.filter(q => !q.lines.some(l => held.has(l.n)));
  const read = new Set([...keep, ...fresh].flatMap(q => q.lines.map(l => l.n)));
  return { ...a, blocks: [...keep, ...fresh], skip: [...new Set([...(a.skip || []), ...(b.skip || [])])].filter(n => !read.has(n)), extra: a.extra || [],
    unsure: [...(a.unsure || []).filter(n => !now.has(n)), ...(b.unsure || [])], cut: !!(a.cut || b.cut) };
}

// En rad ur fotot, uträtad. Långa rader delas på flera så att bokstäverna går att läsa på mobilen.
function snapStrip(cv, l) {
  const pad = l.h * 0.22, up = l.up + pad, H = l.up + l.dn + pad * 2, x = Math.max(0, l.x1 - pad), w = Math.min(cv.width, l.x2 + pad) - x;
  const n = Math.max(1, Math.ceil(w / H / 13)), part = w / n, k = Math.min(3, Math.max(1, 34 / H), 1400 / part), c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(part * k)); c.height = Math.max(1, Math.round((H * n + (n - 1) * 4) * k));
  const g = c.getContext("2d"), step = Math.max(3, l.h * 0.5); g.imageSmoothingQuality = "high";
  for (let i = 0; i < n; i++) for (let a = 0; a < part; a += step) {
    const sw = Math.min(step, part - a), sx = x + part * i + a;
    g.drawImage(cv, sx, snapY(l.curve, sx + sw / 2) - up, sw, H, a * k, i * (H + 4) * k, sw * k + 0.6, H * k);
  }
  return c;
}

// ---------- ⚖️ Jämför två nivåer på samma foto (Testa AI → Jämför foton) ----------
// Är Premium ny vald jämförs den med Premium, annars jämförs Basic med Premium.
async function snapCompare(out, cv, data, P, M, lines, alive, status) {
  const res = {}, t0 = performance.now(), low = aiTier() === "premiumny" ? "premiumny" : "basic", names = { [low]: low === "basic" ? "Basic" : "Premium ny", premium: "Premium" };
  status.textContent = `${names[low]} och Premium läser av …`;
  await Promise.all([low, "premium"].map(async tier => {
    let q;
    try { q = await snapReadLines(cv, lines, tier, snapPost(alive, () => {}), alive, () => {}); }
    catch (e) { q = { err: /inget ord/i.test(String(e.message)) ? "Klistra in nya worker.js i Cloudflare först." : snapErr(e).text }; }
    res[tier] = { ...q, ms: performance.now() - t0 };
    if (alive()) status.textContent = Object.keys(res).length === 2 ? "Jämför …" : `${names[tier]} är klar, väntar på den andra …`;
  }));
  if (!alive()) return;
  snapStage("done");
  const good = t => Array.isArray(res[t].r?.blocks) && res[t].r.blocks.length > 0;
  const cards = el("div", "ac-sums sn-cmp"), diff = el("section", "sn-diff"), box = el("div", "sn-out sn-cmpout");
  const pick = t => {
    [...cards.children].forEach(b => { const on = b.classList.contains(t); b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
    box.replaceChildren();
    if (good(t)) snapResult(box, cv, data, res[t].r, P, M, lines); else box.append(el("p", "sn-note", res[t].err ? "⚠ " + res[t].err : "Hittade ingen text."));
  };
  for (const t of [low, "premium"]) {
    const q = res[t], b = el("button", "ac-sum " + t); b.type = "button";
    const how = q.err ? "Gick inte att läsa" : t === "premium" ? "Sonnet läste allt" : q.all ? "Svår bild, Sonnet läste allt" : q.hard ? `Sonnet översatte och läste om ${q.hard} av ${lines.length} rader` : "Haiku läste, Sonnet översatte";
    b.append(el("b", "", names[t]), el("strong", "", q.cost == null ? "–" : acMoney(q.cost)), el("small", "", (q.ms / 1000).toFixed(1).replace(".", ",") + " s"), el("small", "", how));
    b.onclick = () => pick(t);
    cards.append(b);
  }
  if (good(low) && good("premium")) {
    const text = r => new Map(r.blocks.flatMap(b => b.lines.map(q => [q.n, q.t]))), a = text(res[low].r), b = text(res.premium.r);
    // Stora bokstäver och skiljetecken räknas inte, men accenter gör det
    const flat = v => String(v || "").normalize("NFC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
    const both = lines.filter(l => a.has(l.n) || b.has(l.n)), odd = both.filter(l => flat(a.get(l.n)) !== flat(b.get(l.n)));
    diff.append(el("h3", "", odd.length ? `${odd.length} av ${both.length} rader lästes olika` : `Alla ${both.length} rader lästes lika`),
      el("p", "muted small", odd.length ? `Titta på raden ur fotot och avgör själv vem som läste rätt. Tryck på ${names[low]} eller Premium för att se översättningen i bilden.` : `Skillnaden är bara priset och hur översättningen är formulerad. Tryck på ${names[low]} eller Premium för att se den i bilden.`));
    for (const l of odd.slice(0, 30)) {
      const d = el("div", "sn-diff-i"), c = snapStrip(cv, l);
      c.setAttribute("role", "img"); c.setAttribute("aria-label", "Raden ur fotot");
      d.append(c);
      const D = sbDiff(a.get(l.n) || "", b.get(l.n) || "");
      for (const [t, v, node] of [[low, a.get(l.n), D.mine], ["premium", b.get(l.n), D.fixed]]) { const p = el("div", "sn-diff-r " + t); p.append(el("small", "", names[t])); if (v) { node.lang = cfg().lang; p.append(node); } else p.append(el("span", "muted", "Läste inte raden")); d.append(p); }
      diff.append(d);
    }
  }
  out.replaceChildren(cards, diff, box);
  pick(good(low) || !good("premium") ? low : "premium");
  sfx("popup");
}

// ---------- Bildanalysen: appen hittar textraderna själv ----------
// AI:n är bra på att läsa men dålig på att säga exakt var texten står. Därför letar appen upp raderna i bilden,
// klipper ut dem som numrerade remsor och låter AI:n läsa och översätta remsorna. Då hamnar texten alltid på rätt rad.
function snapGray(cv) {
  const W = cv.width, H = cv.height, px = cv.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, W, H).data, g = new Uint8Array(W * H);
  for (let i = 0, j = 0; i < g.length; i++, j += 4) g[i] = (px[j] * 77 + px[j + 1] * 150 + px[j + 2] * 29) >> 8;
  return { W, H, px, g };
}
// Bläck: 1 = mörkare än omgivningen, 2 = ljusare. Jämförs med ett fönster runt varje pixel, så att skuggor och färgade rutor går bra.
function snapMask(P) {
  const { W, H, g } = P, R = Math.max(14, Math.round(Math.max(W, H) / 55)), M = new Uint8Array(W * H);
  // Lite utjämning mot brus
  const s = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0, i = y * W; x < W; x++, i++) {
    const l = x ? i - 1 : i, r = x < W - 1 ? i + 1 : i, u = y ? i - W : i, d = y < H - 1 ? i + W : i;
    s[i] = (g[i] * 4 + g[l] + g[r] + g[u] + g[d]) >> 3;
  }
  const c1 = new Float64Array(W), c2 = new Float64Array(W);
  const add = (y, k) => { for (let x = 0, i = y * W; x < W; x++, i++) { const v = s[i]; c1[x] += k * v; c2[x] += k * v * v; } };
  for (let y = 0; y < Math.min(R, H); y++) add(y, 1);
  for (let y = 0; y < H; y++) {
    if (y + R < H) add(y + R, 1);
    if (y - R - 1 >= 0) add(y - R - 1, -1);
    const rows = Math.min(H - 1, y + R) - Math.max(0, y - R) + 1;
    let a = 0, b = 0;
    for (let x = 0; x < Math.min(R, W); x++) { a += c1[x]; b += c2[x]; }
    for (let x = 0, i = y * W; x < W; x++, i++) {
      if (x + R < W) { a += c1[x + R]; b += c2[x + R]; }
      if (x - R - 1 >= 0) { a -= c1[x - R - 1]; b -= c2[x - R - 1]; }
      const n = rows * (Math.min(W - 1, x + R) - Math.max(0, x - R) + 1), m = a / n, sd = Math.sqrt(Math.max(0, b / n - m * m)), t = Math.max(11, sd * 0.95), d = m - s[i];
      if (d > t) M[i] = 1; else if (-d > t) M[i] = 2;
    }
  }
  return M;
}
// Sammanhängande bitar av bläck (oftast en bokstav, i suddiga bilder ett ord)
function snapBits(M, W, H, val) {
  const up = [], box = [];   // box: x1, y1, x2, y2, antal
  const find = i => { while (up[i] !== i) { up[i] = up[up[i]]; i = up[i]; } return i; };
  let prev = [];
  for (let y = 0; y < H; y++) {
    const cur = []; let p = 0;
    for (let x = 0, i = y * W; x < W; x++) {
      if (M[i + x] !== val) continue;
      const a = x; while (x < W && M[i + x] === val) x++;
      const id = up.length; up.push(id); box.push([a, y, x, y + 1, x - a]);
      while (p < prev.length && prev[p][1] < a) p++;
      for (let q = p; q < prev.length && prev[q][0] <= x; q++) { const r = find(prev[q][2]), t = find(id); if (r !== t) up[t] = r; }
      cur.push([a, x, id]);
    }
    prev = cur;
  }
  for (let i = 0; i < up.length; i++) {
    const r = find(i); if (r === i) continue;
    const a = box[r], b = box[i];
    if (b[0] < a[0]) a[0] = b[0]; if (b[1] < a[1]) a[1] = b[1]; if (b[2] > a[2]) a[2] = b[2]; if (b[3] > a[3]) a[3] = b[3]; a[4] += b[4];
  }
  return box.filter((b, i) => up[i] === i && b[4] >= 5);
}
// Två rader som suttit ihop (ett g som rör ett l under): dela där det nästan inte finns något bläck
function snapSplit(M, W, val, b, hm, out) {
  const [x1, y1, x2, y2] = b, h = y2 - y1;
  if (h > hm * 1.9) {
    const rows = []; let sum = 0;
    for (let y = y1; y < y2; y++) { let n = 0; for (let x = x1, i = y * W + x1; x < x2; x++, i++) if (M[i] === val) n++; rows.push(n); sum += n; }
    let at = 0, lo = 1e9; for (let i = Math.round(h * 0.22); i < h * 0.78; i++) if (rows[i] < lo) { lo = rows[i]; at = i; }
    if (lo < sum / h * 0.35 && x2 - x1 > hm) {
      for (const [a, z] of [[y1, y1 + at], [y1 + at, y2]]) {
        let q = [1e9, 1e9, 0, 0, 0];
        for (let y = a; y < z; y++) for (let x = x1, i = y * W + x1; x < x2; x++, i++) if (M[i] === val) { if (x < q[0]) q[0] = x; if (y < q[1]) q[1] = y; if (x >= q[2]) q[2] = x + 1; if (y >= q[3]) q[3] = y + 1; q[4]++; }
        if (q[4] >= 5) snapSplit(M, W, val, q, hm, out);
      }
      return;
    }
  }
  out.push(b);
}
// Grundlinjen som en mjuk kurva (en böjd boksida): y = k0 + k1·u + k2·u², där u går från -1 till 1 längs raden
function snapCurve(M, W, val, bits, h, x1, x2) {
  const pts = [];
  for (const b of bits) {
    const bw = b[2] - b[0], n = Math.max(1, Math.round(bw / (h * 0.7)));
    if (n === 1) { pts.push([(b[0] + b[2]) / 2, b[3]]); continue; }
    for (let k = 0; k < n; k++) {   // ett helt ord: känn längs underkanten
      const a = Math.round(b[0] + bw * k / n), z = Math.round(b[0] + bw * (k + 1) / n); let low = -1;
      for (let y = b[3] - 1; y >= b[1] && low < 0; y--) for (let x = a; x < z; x++) if (M[y * W + x] === val) { low = y + 1; break; }
      if (low > 0) pts.push([(a + z) / 2, low]);
    }
  }
  const mx = (x1 + x2) / 2, r = Math.max(1, (x2 - x1) / 2), long = (x2 - x1) / h, deg = pts.length < 4 || long < 3 ? 0 : pts.length < 9 || long < 10 ? 1 : 2;
  const ys = pts.map(p => p[1]).sort((a, b) => a - b);
  let k = [ys[ys.length >> 1], 0, 0];
  const at = x => { const u = (x - mx) / r; return k[0] + k[1] * u + k[2] * u * u; };
  for (let it = 0; it < 14; it++) {
    const A = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]], s = h * (it < 4 ? 0.35 : it < 8 ? 0.15 : 0.07);
    for (const [x, y] of pts) {
      const u = (x - mx) / r, e = (y - at(x)) / s, w = 1 / (1 + e * e) ** 2, v = [1, u, u * u];
      for (let i = 0; i <= deg; i++) { for (let j = 0; j <= deg; j++) A[i][j] += w * v[i] * v[j]; A[i][3] += w * v[i] * y; }
    }
    for (let i = 0; i <= deg; i++) A[i][i] += 1e-6;
    for (let i = 0; i <= deg; i++) for (let j = 0; j <= deg; j++) if (i !== j) { const f = A[j][i] / A[i][i]; for (let c = 0; c < 4; c++) if (c <= deg || c === 3) A[j][c] -= f * A[i][c]; }
    const nk = [0, 0, 0]; for (let i = 0; i <= deg; i++) nk[i] = A[i][3] / A[i][i];
    if (nk.some(v => !isFinite(v)) || Math.abs(nk[1]) > r * 0.25 || Math.abs(nk[2]) > r * 0.12) break;
    k = nk;
  }
  return { k, mx, r };
}
const snapY = (c, x) => { const u = Math.max(-1.05, Math.min(1.05, (x - c.mx) / c.r)); return c.k[0] + c.k[1] * u + c.k[2] * u * u; };
// Alla textrader: { val, bits, x1, x2, curve, up, dn (höjd över/under grundlinjen), b: rutan }
function snapLines(P, M) {
  const { W, H } = P, res = [];
  for (const val of [1, 2]) {
    let bits = snapBits(M, W, H, val).filter(b => { const w = b[2] - b[0], h = b[3] - b[1]; return h < H * 0.25 && w < W * 0.9 && !(w > h * 14 && b[4] > w * h * 0.5) && !(w > h * 6 && h <= 5) && !(h > w * 12 && h > 60); });
    const hs = bits.filter(b => b[3] - b[1] >= 6 && b[4] >= 14).map(b => b[3] - b[1]).sort((a, b) => a - b);
    if (!hs.length) continue;
    const hm = hs[hs.length >> 1], parts = []; bits.forEach(b => snapSplit(M, W, val, b, hm, parts));
    bits = parts.sort((a, b) => a[0] - b[0]);
    const n = bits.length, up = bits.map((_, i) => i), find = i => { while (up[i] !== i) { up[i] = up[up[i]]; i = up[i]; } return i; };
    const big = bits.map(b => b[3] - b[1] >= 5);
    for (let i = 0; i < n; i++) {
      if (!big[i]) continue;
      const a = bits[i], ha = a[3] - a[1]; let best = -1, bg = 1e9;
      for (let j = i + 1; j < n; j++) {
        const b = bits[j]; if (b[0] - a[2] > ha * 3.6) break;
        if (!big[j]) continue;
        const hb = b[3] - b[1], hi = Math.max(ha, hb), lo = Math.min(ha, hb), gap = b[0] - a[2];
        if (lo < hi * 0.36 || gap > hi * 1.4 || gap < -hi * 0.6) continue;
        const ov = Math.min(a[3], b[3]) - Math.max(a[1], b[1]);
        if (ov < lo * 0.55) continue;
        const cost = Math.max(0, gap) + Math.abs(a[3] - b[3]) * 0.8;
        if (cost < bg) { bg = cost; best = j; }
      }
      if (best >= 0) up[find(i)] = find(best);
    }
    const map = new Map(); bits.forEach((b, i) => { const r = find(i); if (!map.has(r)) map.set(r, []); map.get(r).push(b); });
    let ls = [...map.values()].map(bs => {
      const h0 = bs.map(b => b[3] - b[1]).sort((a, b) => a - b), h = h0[Math.floor(h0.length * 0.6)];
      return { val, bits: bs, h, x1: Math.min(...bs.map(b => b[0])), x2: Math.max(...bs.map(b => b[2])), n: bs.length };
    });
    const fit = l => { l.x1 = Math.min(...l.bits.map(b => b[0])); l.x2 = Math.max(...l.bits.map(b => b[2])); const main = l.bits.filter(b => b[3] - b[1] >= l.h * 0.5); l.curve = snapCurve(M, W, val, main.length ? main : l.bits, l.h, l.x1, l.x2); };
    ls.forEach(fit);
    ls.sort((a, b) => (b.x2 - b.x1) * b.h - (a.x2 - a.x1) * a.h);
    // Prickar, accenter, kommatecken och lösa bokstäver hör till raden de ligger på
    const keep = [];
    for (const l of ls) {
      const cx = (l.x1 + l.x2) / 2, cy = l.bits.reduce((s, b) => s + (b[1] + b[3]) / 2, 0) / l.bits.length, lh = Math.max(...l.bits.map(b => b[3])) - Math.min(...l.bits.map(b => b[1]));
      let host = null, hd = 1e9;
      for (const q of keep) {
        if (lh > q.h * 1.9 || l.x2 - l.x1 > (q.x2 - q.x1) * 1.01) continue;
        const gx = Math.max(q.x1 - l.x2, l.x1 - q.x2, 0), small = lh < q.h * 0.62; if (gx > q.h * (small ? 0.8 : 1.5)) continue;
        const d = cy - (snapY(q.curve, cx) - q.h * 0.5);          // från bokstävernas mitt
        const lim = small ? (d < 0 ? q.h * 1.15 : q.h * 0.95) : q.h * 0.42;
        if (Math.abs(d) > lim) continue;
        const cost = Math.abs(d) + gx; if (cost < hd) { hd = cost; host = q; }
      }
      if (host) { host.bits.push(...l.bits); host.x1 = Math.min(host.x1, l.x1); host.x2 = Math.max(host.x2, l.x2); host.add = true; }
      else keep.push(l);
    }
    keep.forEach(l => { if (l.add) fit(l); });
    // Korta rader är osäkra: låna lutningen av de långa raderna i närheten
    const slope = (c, x) => { const u = Math.max(-1, Math.min(1, (x - c.mx) / c.r)); return (c.k[1] + 2 * c.k[2] * u) / c.r; };
    const longs = keep.filter(l => l.x2 - l.x1 > l.h * 14 && l.bits.length > 6);
    for (const l of keep) {
      if (l.x2 - l.x1 > l.h * 14) continue;
      const mx = l.curve.mx, my = l.curve.k[0], near = longs.map(q => [Math.abs(snapY(q.curve, mx) - my) + Math.max(0, q.x1 - mx, mx - q.x2), slope(q.curve, mx)]).sort((a, b) => a[0] - b[0]).slice(0, 5).map(v => v[1]).sort((a, b) => a - b);
      const s = near.length ? near[near.length >> 1] : 0;
      const off = l.bits.filter(b => b[3] - b[1] >= l.h * 0.5).map(b => b[3] - s * ((b[0] + b[2]) / 2 - mx)).sort((a, b) => a - b);
      if (off.length > 1 || near.length) { const at0 = off.length > 2 ? off.slice().sort((a, b) => off.filter(v => Math.abs(v - b) < l.h * 0.12).length - off.filter(v => Math.abs(v - a) < l.h * 0.12).length)[0] : l.curve.k[0]; l.curve.k = [at0, s * l.curve.r, 0]; }
    }
    for (const l of keep) {
      const w = l.x2 - l.x1;
      let u = 0, d = 0; for (const b of l.bits) { const y = snapY(l.curve, (b[0] + b[2]) / 2); u = Math.max(u, y - b[1]); d = Math.max(d, b[3] - y); }
      l.up = Math.min(u, l.h * 2.4); l.dn = Math.min(d, l.h * 1.1);
      const ink = l.bits.reduce((s, b) => s + b[4], 0), full = ink / (w * (l.up + l.dn) || 1), main = l.bits.filter(b => b[3] - b[1] >= l.h * 0.5).length;
      if (l.h < 6 || full < 0.04 || full > 0.75) continue;
      if (main < 2 && (w < l.h * 0.25 || w > l.h * 1.6 && full > 0.62)) continue;
      // Text står på en linje – mönster i ett foto gör det sällan
      const on = l.bits.filter(b => b[3] - b[1] >= l.h * 0.5), flat = on.filter(b => Math.abs(b[3] - snapY(l.curve, (b[0] + b[2]) / 2)) < l.h * 0.14).length / (on.length || 1);
      if (main >= 4 && flat < 0.42 || main < 2 && l.h < hm * 0.6) continue;
      l.score = ink * (main + 1) * flat;
      const ya = snapY(l.curve, l.x1), yz = snapY(l.curve, l.x2), ym = snapY(l.curve, (l.x1 + l.x2) / 2);
      l.b = [l.x1, Math.max(0, Math.round(Math.min(ya, yz, ym) - l.up)), l.x2, Math.min(H, Math.round(Math.max(ya, yz, ym) + l.dn))];
      res.push(l);
    }
  }
  // Mörkt och ljust kan båda hitta samma ställe (hålen mellan bokstäverna): behåll det tydligaste
  res.sort((a, b) => b.score - a.score);
  const out = [];
  for (const l of res) {
    const hit = out.some(q => { const ox = Math.min(q.x2, l.x2) - Math.max(q.x1, l.x1), oy = Math.min(q.b[3], l.b[3]) - Math.max(q.b[1], l.b[1]); return q.val !== l.val && ox > 0 && oy > 0 && ox * oy > 0.4 * (l.x2 - l.x1) * (l.b[3] - l.b[1]); });
    if (!hit) out.push(l);
  }
  // "1." eller "a)" långt till vänster om sin text hör ihop med raden: då läser AI:n dem tillsammans
  for (const m of out.slice()) {
    if (m.x2 - m.x1 > m.h * 3.2 || m.bits.length > 5) continue;
    const y = m.curve.k[0], q = out.filter(l => l !== m && l.val === m.val && l.x1 > m.x2 && l.x1 - m.x2 < m.h * 2.4 && l.x2 - l.x1 > m.x2 - m.x1 && Math.min(l.h, m.h) > Math.max(l.h, m.h) * 0.55 && Math.abs(snapY(l.curve, l.x1) - y) < m.h * 0.35).sort((a, b) => a.x1 - b.x1)[0];
    if (!q || out.some(l => l !== m && l.x2 <= m.x1 && m.x1 - l.x2 < m.h * 2.4 && Math.abs(snapY(l.curve, l.x2) - y) < m.h * 0.35)) continue;
    q.bits.push(...m.bits); q.x1 = m.x1; const w = q.x2 - q.x1; q.up = Math.max(q.up, m.up); q.dn = Math.max(q.dn, m.dn);
    const ok = [snapY(q.curve, q.x1), snapY(q.curve, (q.x1 + q.x2) / 2), snapY(q.curve, q.x2)];
    q.curve = Math.abs(q.curve.k[2]) < 0.5 ? { k: [ok[1], (ok[2] - ok[1]), 0], mx: (q.x1 + q.x2) / 2, r: w / 2 } : q.curve;
    q.b = [q.x1, Math.min(q.b[1], m.b[1]), q.x2, Math.max(q.b[3], m.b[3])]; out.splice(out.indexOf(m), 1);
  }
  // En rad som delats vid ett tankstreck ("hund – perro") eller ett lite större mellanrum: sätt ihop bitarna
  for (let again = true; again;) {
    again = false;
    for (const a of out) {
      const h = a.h, b = out.filter(l => l !== a && l.val === a.val && l.x1 >= a.x2 - h * 0.3 && l.x1 - a.x2 < h * 4 && Math.min(l.h, h) > Math.max(l.h, h) * 0.6).sort((p, q) => p.x1 - q.x1).find(l => Math.abs(snapY(a.curve, a.x2) - snapY(l.curve, l.x1)) < Math.max(h, l.h) * 0.3);
      if (!b) continue;
      const gap = b.x1 - a.x2, y0 = snapY(a.curve, a.x2), hh = Math.max(h, b.h); let cols = 0;
      for (let x = a.x2 + 1; x < b.x1 - 1; x++) for (let y = Math.max(0, Math.round(y0 - hh * 0.8)); y < y0 - hh * 0.15; y++) if (M[y * W + x] === a.val) { cols++; break; }
      if (!(gap < hh * 1.6 || cols > hh * 0.25 && cols < gap * 0.9)) continue;
      const pts = [a, b].flatMap(l => [0, 0.5, 1].map(u => { const x = l.x1 + (l.x2 - l.x1) * u; return [x, snapY(l.curve, x)]; }));
      const mx = (a.x1 + b.x2) / 2, rr = (b.x2 - a.x1) / 2, ax = pts.reduce((s, q) => s + q[0], 0) / 6, ay = pts.reduce((s, q) => s + q[1], 0) / 6;
      const k = pts.reduce((s, q) => s + (q[0] - ax) * (q[1] - ay), 0) / pts.reduce((s, q) => s + (q[0] - ax) ** 2, 0);
      a.curve = { k: [ay + k * (mx - ax), k * rr, 0], mx, r: rr };
      a.bits.push(...b.bits); a.x2 = b.x2; a.up = Math.max(a.up, b.up); a.dn = Math.max(a.dn, b.dn); a.b = [a.x1, Math.min(a.b[1], b.b[1]), a.x2, Math.max(a.b[3], b.b[3])];
      out.splice(out.indexOf(b), 1); again = true; break;
    }
  }
  // Skräp: är det väldigt många rader behålls de som liknar text mest (AI:n sorterar bort resten)
  return snapOrder(out.slice(0, 200));
}
// Läsordning: rader som hör ihop bildar stycken, spalter tas var för sig
function snapOrder(ls) {
  const up = ls.map((_, i) => i), find = i => { while (up[i] !== i) { up[i] = up[up[i]]; i = up[i]; } return i; };
  for (let i = 0; i < ls.length; i++) for (let j = i + 1; j < ls.length; j++) {
    const a = ls[i], b = ls[j], h = Math.max(a.h, b.h), ox = Math.min(a.x2, b.x2) - Math.max(a.x1, b.x1), gy = Math.max(a.b[1], b.b[1]) - Math.min(a.b[3], b.b[3]);
    if (ox > Math.min(a.x2 - a.x1, b.x2 - b.x1) * 0.5 && gy < h * 1.1 && Math.min(a.h, b.h) > h * 0.6) up[find(i)] = find(j);
  }
  const map = new Map(); ls.forEach((l, i) => { const r = find(i); if (!map.has(r)) map.set(r, []); map.get(r).push(l); });
  let gs = [...map.values()].map(g => ({ g: g.sort((a, b) => Math.abs(a.curve.k[0] - b.curve.k[0]) < Math.min(a.h, b.h) * 0.6 ? a.x1 - b.x1 : a.curve.k[0] - b.curve.k[0]), x1: Math.min(...g.map(l => l.x1)), x2: Math.max(...g.map(l => l.x2)), y1: Math.min(...g.map(l => l.b[1])), y2: Math.max(...g.map(l => l.b[3])) }));
  const out = [];
  while (gs.length) {
    const before = (a, b) => { const ox = Math.min(a.x2, b.x2) - Math.max(a.x1, b.x1) > 0, oy = Math.min(a.y2, b.y2) - Math.max(a.y1, b.y1) > 0; return ox ? a.y1 < b.y1 : oy && a.x1 < b.x1; };
    const free = gs.filter(b => !gs.some(a => a !== b && before(a, b))), pick = (free.length ? free : gs).sort((a, b) => a.y1 - b.y1)[0];
    out.push(...pick.g); gs = gs.filter(x => x !== pick);
  }
  out.forEach((l, i) => l.n = i + 1);
  return out;
}
// Remsorna till AI:n: varje rad uträtad och numrerad i en gul ruta, flera sidor om det är mycket text
function snapSheets(cv, lines) {
  const PW = 1560, PH = 1960, GUT = 96, TH = 50, cut = l => { const pad = Math.max(2, l.h * 0.16); return { up: l.up + pad, h: l.up + l.dn + pad * 2, x: Math.max(0, l.x1 - pad), w: Math.min(cv.width, l.x2 + pad) - Math.max(0, l.x1 - pad) }; };
  const cs = lines.map(cut), ws = cs.map(c => c.w * Math.min(3, TH / c.h)).sort((a, b) => a - b);
  const cols = lines.length > 34 && ws[Math.floor(ws.length * 0.9)] < PW / 2 - GUT - 20 ? 2 : 1, cw = PW / cols, pages = [];
  let g = null, x = 0, y = 0, col = cols;
  const page = () => { const c = document.createElement("canvas"); c.width = PW; c.height = PH; g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, PW, PH); g.imageSmoothingQuality = "high"; pages.push({ c, max: 0 }); }, ids = [];
  lines.forEach((l, i) => {
    const c = cs[i], k = Math.min(3, Math.max(TH, Math.min(90, c.h)) / c.h, (cw - GUT - 20) / c.w), rh = Math.max(34, c.h * k) + 14;
    if (!g || y + rh > PH) { y = 8; if (!g || col >= cols - 1) { page(); col = 0; } else col++; x = col * cw; }
    g.fillStyle = "#ffd43b"; g.fillRect(x + 6, y, GUT - 20, 32); g.fillStyle = "#000"; g.font = "bold 25px Arial"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(String(l.n), x + 6 + (GUT - 20) / 2, y + 17);
    // Böjda rader rätas ut bit för bit
    const bend = Math.abs(l.curve.k[1]) + Math.abs(l.curve.k[2]), n = bend < 1 ? 1 : Math.min(160, Math.ceil(c.w / Math.max(4, l.h * 0.5)));
    for (let s = 0; s < n; s++) {
      const a = c.x + c.w * s / n, w = c.w / n, yy = snapY(l.curve, a + w / 2) - c.up;
      g.drawImage(cv, a, yy, w, c.h, x + GUT + (a - c.x) * k, y, w * k + (s < n - 1 ? 0.6 : 0), c.h * k);
    }
    g.fillStyle = "#ced4da"; g.fillRect(x + 6, y + rh - 8, cw - 16, 1);
    if (pages.length <= 5) ids.push(l.n);   // det som inte får plats frågas i nästa omgång (snapRedo)
    y += rh; pages[pages.length - 1].max = Math.max(pages[pages.length - 1].max, y);
  });
  return { ids, pages: pages.slice(0, 5).map(p => { const c = document.createElement("canvas"); c.width = PW; c.height = Math.min(PH, Math.ceil(p.max) + 4); c.getContext("2d").drawImage(p.c, 0, 0); return c; }) };
}
// Hur högt texten når över och under grundlinjen (i andel av textstorleken) – "6 €" är lägre än "Ägg", men samma storlek
const SN_FONT = "Arial, Helvetica, sans-serif", snapM = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
function snapMetric(txt, weight = 400) {
  snapM.font = `${weight} 100px ${SN_FONT}`;
  const m = snapM.measureText(txt), up = m.actualBoundingBoxAscent / 100, dn = m.actualBoundingBoxDescent / 100;
  return up + dn > 0.2 ? { up, dn, w: m.width / 100 } : { up: 0.73, dn: 0.02, w: m.width / 100 };
}
// Hur tjocka strecken är i andel av textstorleken (yta delat med omkrets): vanlig stil runt 0,1, fet klart mer
function snapStroke(M, W, l) {
  let area = 0, edge = 0;
  for (const b of l.bits) for (let y = b[1]; y < b[3]; y++) for (let x = b[0], i = y * W + x; x < b[2]; x++, i++) if (M[i] === l.val) { area++; if (M[i - 1] !== l.val) edge++; if (M[i + 1] !== l.val) edge++; if (M[i - W] !== l.val) edge++; if (M[i + W] !== l.val) edge++; }
  return edge ? 2 * area / (edge * 0.8) / l.em : 0.1;
}
const snapMid = a => { const s = a.slice().sort((x, y) => x - y); return s[s.length >> 1]; };
// AI:ns svar läggs på raderna som appen hittat. Stycken som inte går att lita på (en oläst rad mitt i, två stycken i varandra)
// märks "unsure": då lämnas originalet orört på den svenska bilden och översättningen visas under.
function snapLayout(lines, blocks, skip, M, W) {
  const by = new Map(lines.map(l => [l.n, l])), used = new Set(), out = [];
  for (const b of blocks) {
    const ls = [];
    for (const q of b.lines) { const l = by.get(q.n); if (!l || used.has(q.n) || !q.t) continue; used.add(q.n); l.t = q.t; ls.push(l); }
    if (ls.length) out.push({ sv: b.sv, lines: ls });
  }
  const all = out.flatMap(b => b.lines);
  for (const l of all) {
    // Utan lösa accenter och skräp ovanför: bara de stora bitarna mot samma text utan accenter
    const m = snapMetric(l.t), plain = snapMetric(l.t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/i/g, "ı").replace(/j/g, "ȷ")), top = Math.max(...l.bits.filter(b => b[3] - b[1] >= l.h * 0.5).map(b => snapY(l.curve, (b[0] + b[2]) / 2) - b[1]), l.h * 0.5);
    l.em = Math.max(6, Math.min(l.up / m.up, top / plain.up * 1.03, (l.up + l.dn) / (m.up + m.dn) * 1.15)); l.base = snapY(l.curve, (l.x1 + l.x2) / 2);
    l.heavy = snapStroke(M, W, l);
  }
  // Två bitar av samma rad som fick samma översättning är ett stycke: skriv svenskan en gång
  const same = s => String(s || "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  for (let i = 0; i < out.length; i++) for (let j = out.length - 1; j >= 0; j--) {
    const a = out[i], b = out[j]; if (a === b || !a) continue;
    const p = same(a.sv), q = same(b.sv); if (!p || !q || !(p === q || q.length > 5 && p.includes(q))) continue;
    if (!b.lines.every(l => a.lines.some(k => Math.abs(k.base - l.base) < Math.max(k.h, l.h) * 0.6 && Math.max(l.x1 - k.x2, k.x1 - l.x2) < k.em * 2.6))) continue;
    for (const l of b.lines) for (const k of a.lines) if (Math.abs(k.base - l.base) < l.h * 0.6) { const [u, v] = k.x1 < l.x1 ? [k, l] : [l, k]; u.ex = v.x1; }   // strecket mellan bitarna målas också över
    a.lines.push(...b.lines); out.splice(j, 1); if (j < i) i--;
  }
  for (let i = 0; i < out.length; i++) { snapRows(out[i]); const parts = snapItems(out[i]); if (parts) { out.splice(i, 1, ...parts); i--; } }
  const heavy = all.length ? snapMid(all.map(l => l.heavy)) : 1, unread = lines.filter(l => !used.has(l.n) && !skip.has(l.n));
  const inside = (l, b, own) => { const ox = Math.min(l.x2, b[2]) - Math.max(l.x1, b[0]), oy = Math.min(l.b[3], b[3]) - Math.max(l.b[1], b[1]); return ox > (l.x2 - l.x1) * 0.4 && oy > (l.b[3] - l.b[1]) * own; };
  for (const bl of out) {
    bl.b = [Math.min(...bl.lines.map(l => l.b[0])), Math.min(...bl.lines.map(l => l.b[1])), Math.max(...bl.lines.map(l => l.b[2])), Math.max(...bl.lines.map(l => l.b[3]))];
    bl.em = snapMid(bl.lines.map(l => l.em));
    const n = bl.rows.length; bl.step = n > 1 ? (bl.rows[n - 1][0].base - bl.rows[0][0].base) / (n - 1) : bl.em * 1.25;
    bl.tilt = snapMid(bl.lines.map(l => Math.atan2(snapY(l.curve, l.x2) - snapY(l.curve, l.x1), l.x2 - l.x1)));
    bl.bold = snapMid(bl.lines.map(l => l.heavy)) > (all.length > 2 ? Math.max(0.115, heavy * 1.2) : 0.14);
    bl.unsure = !bl.sv || unread.some(l => inside(l, bl.b, 0.6)) || out.some(o => o !== bl && o.lines.some(l => inside(l, bl.b, 0.75)) && bl.lines.length > 1);
  }
  // Nästan samma storlek på sidan är samma storlek
  const ems = out.map(b => b.em); out.forEach((b, i) => { b.em = snapMid(ems.filter(v => Math.abs(v / ems[i] - 1) < 0.14)); });
  snapColumns(out, M, W);
  return out;
}
// Två bitar på samma rad (stort mellanrum) räknas som en rad
function snapRows(bl) {
  bl.rows = [];
  for (const l of bl.lines) { const r = bl.rows.find(q => Math.abs(q[0].base - l.base) < l.h * 0.6); if (r) r.push(l); else bl.rows.push([l]); }
  bl.rows.sort((a, b) => a[0].base - b[0].base); bl.rows.forEach(r => r.sort((a, b) => a.x1 - b.x1));
}
// Punktlistor och numrerade listor: "• ", "1. ", "a) " i början av raden
const SN_DOT = /^\s*([•●▪■◦○‣∙·*\-–—])\s+(?=\S)/, SN_MARK = /^\s*([•●▪■◦○‣∙·*\-–—]|\(?\d{1,2}[.):]|\(?[a-zA-Z][.)])\s+(?=\S)/;
const snapRowText = r => r.map(l => l.t).join(" ");
// Flera punkter i samma stycke: dela upp dem, om översättningen går att dela på samma ställen
function snapItems(bl) {
  if (bl.rows.length < 2 || !bl.sv) return null;
  const at = bl.rows.map((r, i) => SN_MARK.test(snapRowText(r)) ? i : -1).filter(i => i >= 0);
  if (at.length < 2 || at[0] !== 0) return null;
  const dot = SN_DOT.test(snapRowText(bl.rows[0]));
  const sv = bl.sv.split(dot ? /(?:^|\s+)(?=[•●▪■◦○‣∙·*\-–—]\s+\S)/ : /(?:^|\s+)(?=\(?(?:\d{1,2}[.):]|[a-zA-Z][.)])\s+\S)/).map(s => s.trim()).filter(Boolean);
  if (sv.length !== at.length) return null;
  return at.map((a, i) => ({ sv: sv[i], lines: bl.rows.slice(a, at[i + 1] ?? bl.rows.length).flat() }));
}
// Var raden delar sig mellan punkten/siffran och texten (x för texten), mätt i bilden
// Finns punkten eller siffran kvar i bilden strax till vänster om raden?
function snapLeft(M, W, l) {
  const y0 = snapY(l.curve, l.x1), a = Math.max(0, Math.round(l.x1 - l.em * 2.4)), z = Math.round(l.x1 - l.em * 0.2); let n = 0;
  for (let y = Math.max(0, Math.round(y0 - l.em * 0.72)); y < y0; y++) for (let x = a; x < z; x++) if (M[y * W + x] === l.val) n++;
  return n > l.em * l.em * 0.02;
}
function snapGap(l) {
  const bs = l.bits.slice().sort((a, b) => a[0] - b[0]); let x = bs[0][2];
  for (const b of bs) { if (b[0] - x > l.h * 0.3) return b[0] - l.x1 < l.em * 3.2 ? { x: b[0], end: x } : null; x = Math.max(x, b[2]); }
  return null;
}
// Vänsterkanterna: det som står under vartannat ska börja exakt under vartannat, precis som i originalet.
// tx = där texten börjar, mx = där punkten eller siffran börjar
function snapColumns(out, M, W) {
  for (const b of out) {
    const l = b.rows[0][0], txt = snapRowText(b.rows[0]), m = txt.match(SN_MARK), own = b.rows[0].length > 1 && SN_MARK.test(l.t + " x");
    b.mark = b.kind = null; b.mx = b.b[0]; b.tx = b.b[0]; b.txt = b.sv;
    if (m || own) {
      let g = own ? { x: b.rows[0][1].x1 } : snapGap(l);
      if (!own && g && Math.abs((g.end - l.x1) / l.em - snapMetric(m[1]).w) > 0.45) g = null;   // mellanrummet var mellan två ord
      b.txt = b.sv.replace(SN_MARK, "");
      const q = m ? m[1] : l.t.trim(); b.kind = /\d/.test(q) ? "n" : /[a-z]/i.test(q) ? "l" : "d";
      if (!own && snapLeft(M, W, l)) continue;   // punkten eller siffran syns redan i bilden
      b.mark = m ? m[1] : l.t.trim(); b.mx = l.x1; b.tx = g ? g.x : l.x1 + snapMetric(b.mark + " n").w * l.em - snapMetric("n").w * l.em;
      b.txt = b.sv.replace(SN_MARK, "");
    } else if (SN_DOT.test(b.sv) || SN_MARK.test(b.sv) && snapLeft(M, W, l)) b.txt = b.sv.replace(SN_MARK, "");   // punkten sitter kvar i bilden
    if (!b.mark) {
      // En punkt som AI:n inte skrev ut men som räknats in i raden: låt den vara kvar i bilden
      const g = snapGap(l), first = g && l.bits.filter(q => q[2] <= g.end);
      if (first?.length === 1) { const q = first[0], w = q[2] - q[0], h = q[3] - q[1], y = snapY(l.curve, q[0]); if (w < l.em * 0.6 && h < l.em * 0.5 && w > h * 0.5 && y - q[3] > l.em * 0.06 && q[4] > w * h * 0.5) { l.bits = l.bits.filter(v => v !== q); l.x1 = g.x; b.b[0] = Math.min(...b.lines.map(v => v.x1)); b.mx = b.tx = b.b[0]; } }
    }
  }
  // "1 Hola", "2 Adiós": siffror utan punkt är en lista om de följer på varandra
  const num = b => !b.mark && b.sv ? Number((snapRowText(b.rows[0]).match(/^(\d{1,2})\s+\p{L}/u) || [])[1] || 0) : 0, ns = out.map(num);
  out.forEach((b, i) => {
    if (!ns[i] || !out.some((o, j) => Math.abs(ns[j] - ns[i]) === 1 && ns[j] && Math.abs(o.b[0] - b.b[0]) < b.em)) return;
    const l = b.rows[0][0], g = snapGap(l); if (!g || Math.abs((g.end - l.x1) / l.em - snapMetric(String(ns[i])).w) > 0.4 || !new RegExp("^" + ns[i] + "\\s").test(b.sv)) return;
    b.mark = String(ns[i]); b.kind = "n"; b.mx = l.x1; b.tx = g.x; b.txt = b.sv.replace(/^\d+\s+/, "");
  });
  const cols = [];
  for (const b of out.filter(q => !q.unsure).sort((p, q) => p.b[1] - q.b[1])) {
    let best = null, bd = 1e9;
    for (const c of cols) { const o = c[c.length - 1], d = Math.abs(o.tx - b.tx), e = Math.max(o.em, b.em); if (d < e * (o.kind === b.kind ? 0.8 : o.kind && b.kind ? 0 : 0.45) && e < Math.min(o.em, b.em) * 1.3 && b.b[1] - o.b[3] < e * 8 && d < bd) { bd = d; best = c; } }
    if (best) best.push(b); else cols.push([b]);
  }
  // Rak lodrät linje – eller lätt lutande om hela sidan lutar på fotot
  const line = (c, key) => {
    const ys = c.map(b => b.b[1]), xs = c.map(b => b[key]), sl = [];
    for (let i = 0; i < c.length; i++) for (let j = i + 1; j < c.length; j++) if (ys[j] - ys[i] > 1) sl.push((xs[j] - xs[i]) / (ys[j] - ys[i]));
    let k = c.length > 3 && sl.length ? snapMid(sl) : 0; if (Math.abs(k * (Math.max(...ys) - Math.min(...ys))) < c[0].em * 0.5 || Math.abs(k) > 0.03) k = 0;
    const m = snapMid(xs.map((x, i) => x - k * ys[i])); c.forEach((b, i) => { b[key] = m + k * ys[i]; });
  };
  for (const c of cols) {
    if (c.length < 2) continue;
    line(c, "tx"); const ms = c.filter(b => b.mark); if (ms.length > 1) line(ms, "mx");
    const tl = snapMid(c.map(b => b.tilt)); c.forEach(b => { b.col = c; b.tilt = tl; });
  }
}
// Målar över bokstäverna (och bara dem) med pappret bakom, så att skuggor, linjer och färgade rutor blir kvar.
function snapErase(cv, P, M, blocks) {
  const { W, H, px } = P, c2 = document.createElement("canvas"); c2.width = W; c2.height = H;
  const g = c2.getContext("2d"); g.drawImage(cv, 0, 0);
  for (const bl of blocks) {
    const sum = [0, 0, 0]; let sn = 0, bgL = 0;
    for (const l of bl.lines) {
      const r = Math.max(3, Math.round(l.h * 0.2)), pad = Math.max(3, Math.round(l.h * 0.18)), X1 = Math.max(0, l.x1 - pad - r), X2 = Math.min(W, Math.max(l.x2, l.ex || 0) + pad + r), Y1 = Math.max(0, l.b[1] - pad - r * 2), Y2 = Math.min(H, l.b[3] + pad + r * 2), w = X2 - X1, h = Y2 - Y1;
      if (w < 2 || h < 2) continue;
      const ink = new Uint8Array(w * h), a = new Uint8Array(w * h), far = new Uint8Array(w * h);
      for (let x = 0; x < w; x++) {
        const y0 = snapY(l.curve, X1 + x), lo = Math.max(0, Math.floor(y0 - l.up - pad - Y1)), hi = Math.min(h, Math.ceil(y0 + l.dn + pad - Y1));
        for (let y = lo; y < hi; y++) if (M[(Y1 + y) * W + X1 + x] === l.val) ink[y * w + x] = 1;
      }
      // Utvidga bläcket åt alla håll: "a" målas alltid över, "far" bara där det syns en suddig skugga av bokstaven
      const grow = (to, r) => {
        const t = new Uint8Array(w * h);
        for (let y = 0; y < h; y++) { let last = -1e9; for (let x = 0; x < w; x++) { if (ink[y * w + x]) last = x; if (x - last <= r) t[y * w + x] = 1; } last = 1e9; for (let x = w - 1; x >= 0; x--) { if (ink[y * w + x]) last = x; if (last - x <= r) t[y * w + x] = 1; } }
        for (let x = 0; x < w; x++) { let last = -1e9; for (let y = 0; y < h; y++) { if (t[y * w + x]) last = y; if (y - last <= r) to[y * w + x] = 1; } last = 1e9; for (let y = h - 1; y >= 0; y--) { if (t[y * w + x]) last = y; if (last - y <= r) to[y * w + x] = 1; } }
      };
      grow(a, r); grow(far, Math.round(r * 2.5));
      // Pappret bakom: medel av det som inte är bläck i små rutor, tomma rutor fylls från grannarna
      const cs = Math.max(6, Math.round(l.h * 0.5)), gw = Math.ceil(w / cs) + 1, gh = Math.ceil(h / cs) + 1, S = new Float64Array(gw * gh * 4);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const o = (Y1 + y) * W + X1 + x; if (a[y * w + x] || M[o]) continue;
        const j = (((y + cs / 2) / cs | 0) * gw + ((x + cs / 2) / cs | 0)) * 4; S[j] += px[o * 4]; S[j + 1] += px[o * 4 + 1]; S[j + 2] += px[o * 4 + 2]; S[j + 3]++;
      }
      // Bara papperssidan av medelvärdet räknas (annars smutsar suddiga kanter ner)
      const S1 = S.slice(), side = l.val === 1 ? 1 : -1; S.fill(0);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const o = (Y1 + y) * W + X1 + x; if (a[y * w + x] || M[o]) continue;
        const j = (((y + cs / 2) / cs | 0) * gw + ((x + cs / 2) / cs | 0)) * 4, n = S1[j + 3], mean = (S1[j] * 77 + S1[j + 1] * 150 + S1[j + 2] * 29) / 256 / n;
        if ((P.g[o] - mean) * side < -7) continue;
        S[j] += px[o * 4]; S[j + 1] += px[o * 4 + 1]; S[j + 2] += px[o * 4 + 2]; S[j + 3]++;
      }
      let full = 0; for (let j = 3; j < S.length; j += 4) if (S[j] >= 3) { S[j - 3] /= S[j]; S[j - 2] /= S[j]; S[j - 1] /= S[j]; S[j] = 1; full++; } else S[j] = 0;
      if (!full) continue;
      for (let it = 0; it < gw + gh && full < gw * gh; it++) {
        const add = [];
        for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
          const j = (y * gw + x) * 4; if (S[j + 3]) continue;
          const s = [0, 0, 0]; let n = 0;
          for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= gw || yy >= gh) continue; const q = (yy * gw + xx) * 4; if (S[q + 3]) { s[0] += S[q]; s[1] += S[q + 1]; s[2] += S[q + 2]; n++; } }
          if (n) add.push([j, s[0] / n, s[1] / n, s[2] / n]);
        }
        for (const [j, r1, g1, b1] of add) { S[j] = r1; S[j + 1] = g1; S[j + 2] = b1; S[j + 3] = 1; full++; }
      }
      const im = g.getImageData(X1, Y1, w, h), d = im.data, L = [], bg = [0, 0, 0]; let bn = 0;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = y * w + x; if (!far[i]) continue;
        const fx = x / cs, fy = y / cs, ix = Math.min(gw - 2, fx | 0), iy = Math.min(gh - 2, fy | 0), u = fx - ix, v = fy - iy, q = (iy * gw + ix) * 4, o = i * 4;
        const mix = c => (S[q + c] * (1 - u) + S[q + 4 + c] * u) * (1 - v) + (S[q + gw * 4 + c] * (1 - u) + S[q + gw * 4 + 4 + c] * u) * v;
        let k = 1;
        if (!a[i]) { const df = ((mix(0) * 77 + mix(1) * 150 + mix(2) * 29) / 256 - P.g[(Y1 + y) * W + X1 + x]) * side; k = Math.max(0, Math.min(1, (df - 3) / 8)); if (!k || M[(Y1 + y) * W + X1 + x]) continue; }
        for (let c = 0; c < 3; c++) {
          const val = mix(c);
          d[o + c] = d[o + c] * (1 - k) + val * k; if (ink[i]) bg[c] += val;
        }
        if (ink[i]) { bn++; L.push(P.g[(Y1 + y) * W + X1 + x]); }
      }
      g.putImageData(im, X1, Y1);
      if (!bn) continue;
      // Textfärgen: den åttondel av bläcket som skiljer sig mest från pappret
      bgL += (bg[0] * 77 + bg[1] * 150 + bg[2] * 29) / 256 / bn / bl.lines.length;
      L.sort((p, q) => p - q); const lim = l.val === 1 ? L[Math.floor(L.length * 0.12)] : L[Math.floor(L.length * 0.88)];
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = (Y1 + y) * W + X1 + x; if (ink[y * w + x] && (l.val === 1 ? P.g[o] <= lim : P.g[o] >= lim)) { sum[0] += px[o * 4]; sum[1] += px[o * 4 + 1]; sum[2] += px[o * 4 + 2]; sn++; } }
    }
    let c = sn ? sum.map(v => v / sn) : null; const lum = c ? (c[0] * 77 + c[1] * 150 + c[2] * 29) / 256 : 0, far = Math.abs(lum - bgL);
    // Blek text i ett suddigt foto görs tydligare
    if (c && far < 110) c = c.map(v => Math.max(0, Math.min(255, v + (lum < bgL ? -1 : 1) * (110 - far))));
    bl.color = c && far > 20 ? `rgb(${c.map(Math.round).join(",")})` : bgL > 128 ? "#111" : "#fff";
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
  pic._layer = layer; snapTouch(pic, layer);
  return pic;
}
function snapResult(out, cv, data, r, P, M, lines) {
  snapStage("done");
  const blocks = snapLayout(lines, r.blocks, new Set(r.skip || []), M, P.W), sure = blocks.filter(b => !b.unsure), W = P.W, H = P.H, t = { glossary: [] };
  RD = { lang: cfg().lang, tapped: new Map(), snap: true };
  const lang = langInfo().name.toLowerCase();
  // Originalet
  const im = el("img"); im.src = data;
  const A = snapPicEl(im, W, H, "Ditt foto"), LA = A._layer;
  LA.classList.add("orig"); LA.lang = cfg().lang;
  // Kopian på svenska
  const B = snapPicEl(snapErase(cv, P, M, sure), W, H, "Ditt foto med texten på svenska"), LB = B._layer;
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
  const again = el("button", "rd-btn", "📷 Nytt foto"); again.type = "button"; again.onclick = () => showSnap(SN?.compare);
  row.append(save, crop, again);
  out.replaceChildren(fig(A, "Originalet", matchMedia("(any-pointer: coarse)").matches ? "Dra med fingret för att markera, tryck på ett ord för att slå upp det. Bläddra med två fingrar." : `Tryck på ett ord på ${lang}, eller markera text direkt i bilden`), fig(B, "På svenska", "Samma bild, översatt. Texten går att markera och kopiera"));
  if (r.cut) out.append(el("p", "sn-note", "Det var så mycket text att den sista delen inte kom med. Rama in en mindre del i taget."));
  // Det som inte går att lägga på bilden säkert visas som text i stället för att hamna ovanpå något annat
  const rest = [...blocks.filter(b => b.unsure).map(b => ({ t: b.lines.map(l => l.t).join(" "), sv: b.sv })), ...(r.extra || [])].filter(q => q.t);
  if (rest.length) {
    const box = el("section", "sn-rest"); box.append(el("h3", "", "Övrig text"), el("small", "", "Det här gick inte att lägga säkert på den svenska bilden"));
    for (const q of rest) { const d = el("div", "sn-rest-i"), o = el("p", "o"); o.lang = cfg().lang; rdWords(o, q.t, t); d.append(o); if (q.sv) d.append(el("p", "s", q.sv)); box.append(d); }
    out.append(box);
  }
  out.append(row);
  // Raderna läggs ut när lagren finns på sidan (då går de att mäta)
  for (const bl of blocks) {
    const g = el("div", "sn-block"); LA.append(g);
    for (const l of bl.lines) {
      const d = el("div", "sn-line");
      rdWords(d, l.t, t); d.append("\n");   // radbrytningen gör att orden inte klistras ihop när man markerar flera rader
      d.style.left = l.x1 + "px"; d.style.top = l.base - l.em * 0.98 + "px"; d.style.fontSize = l.em + "px"; d.style.lineHeight = l.em * 1.26 + "px";
      g.append(d);
      const nw = d.offsetWidth, k = nw ? (l.x2 - l.x1) / nw : 1;
      d.style.transform = `scaleX(${k})`;
      // Böjda och sneda rader: varje ord följer grundlinjen
      if (Math.abs(l.curve.k[1]) + Math.abs(l.curve.k[2]) > l.em * 0.05) {
        const ws = [...d.querySelectorAll(".rd-w")], dy = ws.map(w => snapY(l.curve, l.x1 + (w.offsetLeft + w.offsetWidth / 2) * k) - l.base);
        ws.forEach((w, i) => { w.style.position = "relative"; w.style.top = dy[i].toFixed(1) + "px"; });
      }
    }
  }
  snapSwedish(LB, sure, blocks, W, H);
}
// Svenskan i samma ruta som originalet: samma storlek om den får plats, annars lite mindre
function snapSwedish(layer, sure, blocks, W, H) {
  const m = Math.round(W * 0.012);
  for (const bl of sure) {
    if (!bl.sv) continue;
    const x1 = bl.tx, [, y1, x2, y2] = bl.b, one = bl.rows.length === 1;
    // Ledig plats till höger och nedåt, fram till nästa textblock
    let maxR = W - m, maxB = H - m, minL = m;
    let beside = false;   // något annat på samma rad? Då är texten inte centrerad
    for (const o of blocks) {
      if (o === bl) continue;
      const vy = Math.min(o.b[3], y2) - Math.max(o.b[1], y1) > Math.min(o.b[3] - o.b[1], y2 - y1) * 0.35; if (!vy) continue;
      beside = true;
      if (vy && o.b[0] >= x2 - 2) maxR = Math.min(maxR, o.b[0] - bl.em * 0.5);
      if (vy && o.b[2] <= x1 + 2) minL = Math.max(minL, o.b[2] + bl.em * 0.5);
    }
    for (const o of blocks) {
      if (o === bl) continue;
      const vx = Math.min(o.b[2], one ? Math.max(x2, maxR) : x2) - Math.max(o.b[0], x1) > 0;
      // Nedåt: mät längs grundlinjerna, så att det stämmer även på en böjd sida
      const l0 = bl.rows[0][0], lz = bl.rows[bl.rows.length - 1][0], o0 = o.rows[0][0], xx = Math.max(l0.x1, o0.x1);
      if (vx && o0.base > lz.base && snapY(o0.curve, xx) > snapY(lz.curve, xx) + bl.em * 0.4) maxB = Math.min(maxB, y1 + (snapY(o0.curve, xx) - o0.up) - (snapY(l0.curve, xx) - l0.up) - bl.em * 0.05);
    }
    const ls = bl.rows.map(q => q[0].x1), cs = bl.rows.map(q => (q[0].x1 + q[q.length - 1].x2) / 2), spread = a => Math.max(...a) - Math.min(...a);
    const center = !bl.mark && !bl.col && !(one && beside) && (one ? Math.abs((x1 + x2) / 2 - W / 2) < W * 0.04 && x1 > W * 0.12 : spread(cs) < bl.em * 0.8 && spread(ls) > bl.em * 1.2);
    const d = el("div", "sn-svb" + (center ? " mid" : ""), bl.txt);
    d.style.color = bl.color;
    let left = x1, width = x2 - x1;
    if (one) { if (center) { const half = Math.min(maxR - (x1 + x2) / 2, (x1 + x2) / 2 - minL); left = (x1 + x2) / 2 - half; width = half * 2; } else width = Math.max(width, maxR - x1); }
    else width = Math.max(width, Math.min(maxR - x1, width * 1.06));
    d.style.left = left + "px"; d.style.width = width + "px";
    let mk = null;
    if (bl.mark) { mk = el("div", "sn-svb", bl.mark + " "); mk._mark = true; mk.style.color = bl.color; mk.style.left = bl.mx + "px"; mk.style.whiteSpace = "pre"; mk.style.fontWeight = bl.bold ? 700 : 400; layer.append(mk); }
    layer.append(d);
    d.style.fontWeight = bl.bold ? 700 : 400;
    const ratio = Math.max(1.12, Math.min(1.7, bl.step / bl.em)), room = Math.max(bl.em * 1.15, Math.min(maxB - y1, one ? bl.em * 3 : (y2 - y1) * 1.2));
    let size = bl.em;
    const set = () => { d.style.fontSize = size + "px"; d.style.lineHeight = size * ratio + "px"; };
    const okOne = () => { d.style.whiteSpace = "nowrap"; const ok = d.scrollWidth <= width + 1; d.style.whiteSpace = ""; return ok; };
    const okBox = () => d.scrollHeight - size * (ratio - 1) <= room && d.scrollWidth <= width + 1;
    const low = Math.max(7, bl.em * 0.5);
    set();
    // Först på en rad (om originalet var en rad), annars krymp tills rutan räcker
    if (one) while (size > bl.em * 0.72 && !okOne()) { size *= 0.96; set(); }
    // Ryms inte två rader under varandra stannar texten på en rad, lite mindre – aldrig ovanpå raden under
    if (one && !okOne() && room < bl.em * 2.2) { d.style.whiteSpace = "nowrap"; while (size > low && d.scrollWidth > width + 1) { size *= 0.96; set(); } }
    while (size > low && !okBox()) { size *= 0.96; set(); }
    // Samma grundlinje som originalets första rad (Arial: 0,905 upp och 0,212 ner)
    const y0 = snapY(bl.rows[0][0].curve, bl.rows[0][0].x1);
    bl.put = s => {
      size = s; set();
      for (const q of mk ? [d, mk] : [d]) {
        q.style.fontSize = d.style.fontSize; q.style.lineHeight = d.style.lineHeight;
        if (Math.abs(bl.tilt) > 0.004) { q.style.transformOrigin = "0 0"; q.style.transform = `rotate(${bl.tilt}rad)`; }
        q.style.top = y0 - (bl.em - size) * 0.4 - (size * ratio - size * 1.117) / 2 - size * 0.905 + "px";
      }
    };
    bl.size = size; bl.put(size);
  }
  // Punkterna i en lista får samma storlek
  for (const c of new Set(sure.map(b => b.col).filter(Boolean))) {
    const q = c.filter(b => b.put), s = Math.min(...q.map(b => b.size)); if (q.length > 1 && s > snapMid(q.map(b => b.size)) * 0.8) q.forEach(b => b.put(s));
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
// Med fingret markerar appen själv (mobilens egen markering kräver långtryck och hoppar lätt). Börja dra var som helst i bilden.
let SNM = null;   // { layer, box (de blå fälten), text }
let snapHad = false, snapEnd = 0;
function snapUnmark() { if (!SNM) return; SNM.box.remove(); SNM = null; document.querySelector(".sn-sel")?.remove(); }
function snapTouch(pic, layer) {
  const pts = new Map(); let st = null, chars = null, run = 0, mid = null;
  const scroller = () => {   // det som faktiskt bläddras runt bilden (helskärmen, appens sida eller hela dokumentet)
    const pan = pic.closest(".sn-pan"); if (pan) return pan;
    for (let e = pic.parentElement; e && e !== document.body; e = e.parentElement) if (e.scrollHeight > e.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(e).overflowY)) return e;
    return document.scrollingElement;
  };
  // Alla bokstävers plats, i förhållande till bilden (räknas ut när man börjar dra)
  const measure = () => {
    const p = pic.getBoundingClientRect(), g = document.createRange(); chars = [];
    for (const line of layer.querySelectorAll(".sn-line, .sn-svb")) {
      const w = document.createTreeWalker(line, NodeFilter.SHOW_TEXT);
      for (let n = w.nextNode(); n; n = w.nextNode()) for (let i = 0; i < n.length; i++) {
        if (n.data[i] === "\n") continue;
        g.setStart(n, i); g.setEnd(n, i + 1); const q = g.getBoundingClientRect(); if (!q.width) continue;
        chars.push({ line, ch: n.data[i], x1: (q.left - p.left) / p.width, x2: (q.right - p.left) / p.width, y1: (q.top - p.top) / p.width, y2: (q.bottom - p.top) / p.width });
      }
    }
  };
  // Närmaste bokstav: höjdled väger tyngst, så att man hamnar på raden man pekar på
  const near = (x, y) => {
    const p = pic.getBoundingClientRect(), u = (x - p.left) / p.width, v = (y - p.top) / p.width; let best = 0, bd = 1e9;
    chars.forEach((c, i) => { const dx = Math.max(c.x1 - u, u - c.x2, 0), my = (c.y1 + c.y2) / 2, dy = Math.max(0, Math.abs(v - my) - (c.y2 - c.y1) * 0.3), d = dx + dy * 4; if (d < bd) { bd = d; best = i; } });
    return best;
  };
  const show = () => {
    run = 0; if (!st?.on || !chars.length) return;
    let a = near(st.x0, st.y0), b = near(st.x, st.y); if (a > b) [a, b] = [b, a];
    // Hela ord
    const gap = i => !chars[i] || /\s/.test(chars[i].ch);
    while (a > 0 && !gap(a - 1) && chars[a - 1].line === chars[a].line) a--;
    while (b < chars.length - 1 && !gap(b + 1) && chars[b + 1].line === chars[b].line) b++;
    const p = pic.clientWidth / pic.clientHeight, fields = []; let txt = "", f = null;
    for (let i = a; i <= b; i++) {
      const c = chars[i], prev = i > a ? chars[i - 1] : null;
      if (prev && prev.line !== c.line) txt += prev.line._mark ? "" : "\n";
      txt += c.ch;
      if (f && prev.line === c.line && Math.abs(c.y1 - f.y1) < (c.y2 - c.y1) * 0.12 && c.x1 >= f.x1) { f.x2 = Math.max(f.x2, c.x2); } else fields.push(f = { x1: c.x1, x2: c.x2, y1: c.y1, y2: c.y2 });
    }
    if (!SNM) { SNM = { layer, box: el("div", "sn-marks") }; pic.append(SNM.box); }
    SNM.text = txt;
    SNM.box.replaceChildren(...fields.map(q => { const d = el("i"); d.style.left = q.x1 * 100 + "%"; d.style.width = (q.x2 - q.x1) * 100 + "%"; d.style.top = q.y1 * p * 100 + "%"; d.style.height = (q.y2 - q.y1) * p * 100 + "%"; return d; }));
    // Nära skärmens kant: bläddra vidare medan man markerar
    const s = scroller(), top = s.classList.contains("sn-pan") ? 30 : 96, low = innerHeight - 70, v = st.y < top ? -9 : st.y > low ? 9 : 0;
    if (v) { const o = s.scrollTop; s.scrollTop += v; st.y0 -= s.scrollTop - o; if (s.scrollTop !== o) run = requestAnimationFrame(show); }
  };
  const center = () => { const v = [...pts.values()]; return { x: (v[0].x + v[1].x) / 2, y: (v[0].y + v[1].y) / 2 }; };
  pic.addEventListener("pointerdown", e => {
    pic.classList.toggle("fing", e.pointerType === "touch");
    if (e.pointerType !== "touch") return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 1) st = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, on: false };
    else { if (st?.on) snapUnmark(); st = null; if (pts.size === 2) mid = center(); }
  });
  const move = e => {
    if (!pts.has(e.pointerId)) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 2 && mid) { const c = center(), s = scroller(); s.scrollTop -= c.y - mid.y; s.scrollLeft -= c.x - mid.x; mid = c; return; }
    if (!st || e.pointerId !== st.id) return;
    st.x = e.clientX; st.y = e.clientY;
    if (!st.on) {
      if (Math.hypot(st.x - st.x0, st.y - st.y0) < 9) return;
      st.on = true; snapUnmark(); getSelection().removeAllRanges(); rdClosePop(); measure();
      try { pic.setPointerCapture(e.pointerId); } catch { /* fingret är redan släppt */ }
    }
    if (!run) run = requestAnimationFrame(show);
  };
  const up = e => {
    if (!pts.delete(e.pointerId)) return;
    if (pts.size < 2) mid = null;
    if (!st || e.pointerId !== st.id) return;
    if (st.on) { if (run) { cancelAnimationFrame(run); show(); cancelAnimationFrame(run); run = 0; } snapEnd = Date.now(); if (SNM) { const txt = snapClean(SNM.text); if (txt) snapSelBar(txt, layer.classList.contains("orig")); else snapUnmark(); } }
    st = null;
  };
  pic.addEventListener("pointermove", move); pic.addEventListener("pointerup", up); pic.addEventListener("pointercancel", up);
  pic.addEventListener("contextmenu", e => { if (pic.classList.contains("fing")) e.preventDefault(); });
}
// Är något markerat tar nästa tryck bara bort markeringen – det slår inte upp ett ord och öppnar inte bilden
document.addEventListener("pointerdown", e => { snapHad = !!SNM || !!snapSelText(); }, true);
document.addEventListener("click", e => {
  if (e.target.closest?.(".sn-sel")) return;
  const pic = e.target.closest?.(".sn-pic, .sn-pan"), just = Date.now() - snapEnd < 350;
  if (just && SNM && pic) { e.stopPropagation(); e.preventDefault(); return; }
  if (!snapHad) return;
  snapHad = false;
  if (!SNM && snapSelText()) return;          // musen har precis markerat något nytt
  snapUnmark(); document.querySelector(".sn-sel")?.remove();
  if (pic) { e.stopPropagation(); e.preventDefault(); }
}, true);
const snapClean = s => s.replace(/-\s*\n\s*/g, "").replace(/\s+/g, " ").trim();
function snapSelText() {
  const s = getSelection();
  if (!s || s.isCollapsed || !s.rangeCount) return "";
  const n = s.anchorNode, e = n && (n.nodeType === 1 ? n : n.parentElement);
  return e?.closest?.(".sn-layer") ? snapClean(s.toString()) : "";
}
let snapSelT = 0;
document.addEventListener("selectionchange", () => {
  clearTimeout(snapSelT);
  snapSelT = setTimeout(() => {
    const txt = snapSelText(), old = document.querySelector(".sn-sel");
    if (SNM) { if (!txt) return; snapUnmark(); }
    if (!txt) { if (old && !old.matches(":hover, :focus-within")) old.remove(); return; }
    if (old?._txt === txt) return;
    snapSelBar(txt, !!getSelection().anchorNode.parentElement.closest(".sn-layer.orig"));
  }, 250);
});
// Rutan längst ner med det man kan göra med markeringen
function snapSelBar(txt, orig) {
    document.querySelector(".sn-sel")?.remove();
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
    btn("✕", () => { getSelection().removeAllRanges(); snapUnmark(); bar.remove(); }).setAttribute("aria-label", "Stäng");
    bar.append(info, row); document.body.append(bar);
}
(function snapHooks() {
  const prev = typeof klViewChange === "function" ? klViewChange : null;
  window.klViewChange = function (name) {
    if (prev) prev(name);
    if (name === "snap") return;
    snapFullClose(); snapUnmark(); document.querySelector(".sn-sel")?.remove();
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
  again.onclick = () => showSnap(SN?.compare);
  row.append(all, save, again);
  out.append(box, trans, row);
}
