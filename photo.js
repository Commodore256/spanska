// =====================================================================
//  Från bild: fota boken eller anteckningarna – Okto läser av texten,
//  och sen gör du kort av den, sammanfattar eller får frågorna besvarade
// =====================================================================

// Gör bilden mindre (max 1800 px) så att den går snabbt att skicka
function photoShrink(file, max = 1800) {
  return new Promise((resolve, reject) => {
    if (!/^image\//.test(file.type)) return reject(new Error("Det där var ingen bild"));
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const cv = document.createElement("canvas");
      cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
      const g = cv.getContext("2d");
      g.fillStyle = "#fff"; g.fillRect(0, 0, cv.width, cv.height);
      g.drawImage(img, 0, 0, cv.width, cv.height);
      URL.revokeObjectURL(url);
      let q = 0.85, data = cv.toDataURL("image/jpeg", q);
      while (data.length > 3_500_000 && q > 0.45) { q -= 0.1; data = cv.toDataURL("image/jpeg", q); }
      resolve(data);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Kunde inte läsa bilden")); };
    img.src = url;
  });
}
// PDF: läses in som den är (AI:n läser både texten och sidorna)
const PDF_MAX_MB = 18;
const isPdf = f => f && (f.type === "application/pdf" || /\.pdf$/i.test(f.name || ""));
function photoReadPdf(file) {
  return new Promise((resolve, reject) => {
    if (file.size > PDF_MAX_MB * 1024 * 1024) return reject(new Error(`PDF:en är för stor (max ${PDF_MAX_MB} MB) – dela upp den eller välj färre sidor`));
    const r = new FileReader();
    r.onload = () => {
      const url = String(r.result).replace(/^data:[^;]*;/, "data:application/pdf;");
      // En riktig PDF har "%PDF" i början av filen
      let head = ""; try { head = atob(url.split(",")[1].slice(0, 1400)); } catch { /* inte base64 */ }
      if (!head.includes("%PDF")) return reject(new Error(`${file.name || "Filen"} är ingen riktig PDF`));
      resolve(url);
    };
    r.onerror = () => reject(new Error("Kunde inte läsa PDF:en"));
    r.readAsDataURL(file);
  });
}
// Bild eller PDF → { kind, data, name }
async function photoItem(f) {
  if (typeof f === "string") return { kind: f.startsWith("data:application/pdf") ? "pdf" : "img", data: f, name: "" };
  if (f && f.kind && f.data) return f;
  if (isPdf(f)) return { kind: "pdf", data: await photoReadPdf(f), name: f.name || "PDF", size: f.size };
  if (!/^image\//.test(f.type)) throw new Error(`${f.name || "Filen"} är varken en bild eller en PDF`);
  return { kind: "img", data: await photoShrink(f), name: f.name || "" };
}
// Skickar bilderna och PDF:erna till AI:n, som vet vilken konfig (ämne/språk) du är i
// PDF:er med riktig text läses direkt i appen (pdftext.js) – snabbt, exakt och utan AI.
// Bara bilder och inskannade PDF:er skickas till AI:n.
async function photoLocalPdf(it) {
  if (it.kind !== "pdf" || typeof pdfLocalText !== "function") return null;
  try { const t = await pdfLocalText(it.data); return pdfTextOk(t) ? t : null; } catch (e) { console.warn("PDF-texten kunde inte läsas lokalt", e); return null; }
}
async function photoOcr(files) {
  aiJob("import", true); KT_JOBS.import.scan = true;   // analysen av texten efteråt hör till samma import
  const items = [];
  for (const f of files) items.push(await photoItem(f));
  const local = await Promise.all(items.map(photoLocalPdf));
  if (local.every(Boolean)) {
    photoOcr.parts = items.map((it, k) => ({ it, text: local[k], count: null, local: true }));
    return local.join("\n\n");
  }
  if (!aiEnabled()) throw new Error(items.some(x => x.kind === "pdf") ? "Den här PDF:en är inskannad (bara bilder) – att läsa den behöver AI:n. Logga in eller fyll i AI-koppling under ⚙" : "AI:n är inte kopplad – logga in eller fyll i AI-koppling under ⚙");
  const ai = aiConfig();
  // En fil per anrop (flera samtidigt) – då får varje fil plats med hela sin text
  const one = it => fetchJson(ai.url.replace(/\/+$/, ""), {
    method: "POST", headers: aiHeaders(ai),
    body: JSON.stringify({ mode: "ocr", images: it.kind === "img" ? [it.data] : [], pdfs: it.kind === "pdf" ? [it.data] : [], job: aiJob("import"), cfg: aiCfgPayload() })
  }, it.kind === "pdf" ? 420000 : 150000);
  const out = new Array(items.length), counts = new Array(items.length).fill(null);
  let next = 0, cut = false;
  await Promise.all(Array.from({ length: Math.min(3, items.length) }, async () => {
    while (next < items.length) {
      const k = next++;
      if (local[k]) { out[k] = local[k]; continue; }
      const r = await one(items[k]);
      out[k] = (r.text || "").trim(); if (r.cut) cut = true;
      if (Number.isFinite(r.count)) counts[k] = r.count;
    }
  }));
  // Varje fil för sig: texten och hur många begrepp AI:n räknade (för kontrollen efteråt)
  photoOcr.parts = items.map((it, k) => ({ it, text: out[k] || "", count: counts[k], local: !!local[k] }));
  const text = out.filter(Boolean).join("\n\n");
  if (!text) throw new Error(items.some(x => x.kind === "pdf") ? "AI:n hittade ingen text i PDF:en" : "AI:n hittade ingen text i bilden");
  if (cut) toast("⚠ En fil var väldigt lång och klipptes av på slutet – dela upp den (t.ex. färre sidor per PDF) om något saknas");
  return text;
}

// ---------- Kontroll: kom alla begrepp med? ----------
// Antal par i en text (en ordlista) – samma tolkning som när korten läggs till
function phPairs(text) { const l = parseCardList(text); return l ? l.length : 0; }
async function phMissing(part, extra = false) {   // extra = kontrollen som görs även när antalet stämmer
  const ai = aiConfig();
  const have = part.text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const r = await fetchJson(ai.url.replace(/\/+$/, ""), {
    method: "POST", headers: aiHeaders(ai),
    body: JSON.stringify({ mode: "missing", image: part.it.data, have, count: part.count, ...(extra ? { extra } : {}), job: aiJob("import"), cfg: aiCfgPayload() })
  }, 150000);
  return (Array.isArray(r.lines) ? r.lines : []).map(String).filter(l => l.trim() && !have.some(h => sameText(h, l) || phSame(h, l)));
}
// Samma ordpar, även om tecknet emellan eller ordningen skiljer
function phSame(a, b) {
  const f = s => String(s).toLowerCase().normalize("NFC").replace(/^\s*(?:[-•*]|\d{1,3}[.)])\s+/, "").split(/\s+[–—=-]+>?\s+|\t+|\s*[→⇒]\s*|:\s+/).map(x => x.replace(/[^\p{L}\d]+/gu, " ").trim()).filter(Boolean).sort().join("|");
  return f(a) === f(b);
}
// Räknar, letar upp det som saknas och lägger till det i texten. Ger { total, found, added, parts }
async function phVerify(parts, onStep) {
  const res = [];
  for (const [k, p] of parts.entries()) {
    if (!p.count) { res.push({ ...p, found: phPairs(p.text), added: [] }); continue; }
    let found = phPairs(p.text), added = [];
    if (found < p.count) {
      onStep?.("check", k);
      try {
        added = await phMissing(p);
        if (added.length) { p.text = p.text.replace(/\s+$/, "") + "\n" + added.join("\n"); found = phPairs(p.text); }
      } catch (e) { console.warn("Kontrollen misslyckades", e); p.checkFailed = true; }
    }
    res.push({ ...p, found, added });
  }
  const withList = res.filter(p => p.count);
  return { parts: res, total: withList.reduce((n, p) => n + p.count, 0), found: withList.reduce((n, p) => n + Math.min(p.found, p.count), 0),
    extra: withList.reduce((n, p) => n + Math.max(0, p.found - p.count), 0), added: res.flatMap(p => p.added), failed: res.some(p => p.checkFailed) };
}
// Rutan som visar resultatet: en räknare som tickar upp och en bock som ritas
function phCheckCard(v) {
  const ok = v.found >= v.total;
  const box = el("div", "ph-check " + (ok ? "ok" : "miss"));
  const ring = el("div", "ph-check-ring");
  ring.innerHTML = `<svg viewBox="0 0 52 52"><circle class="bg" cx="26" cy="26" r="22"/><circle class="fg" cx="26" cy="26" r="22"/>${ok ? '<path d="M16 27l7 7 14-15"/>' : '<path d="M26 15v14M26 36v1"/>'}</svg>`;
  const tx = el("div", "ph-check-tx"), num = el("b", "ph-check-num", "0");
  const big = el("div", "ph-check-big"); big.append(num, document.createTextNode(` av ${v.total}`));
  tx.append(big, el("span", "", ok ? (v.total === 1 ? "begrepp hittat – alla kom med" : "begrepp hittade – alla kom med") : "begrepp hittade"));
  box.append(ring, tx);
  const notes = el("div", "ph-check-notes");
  if (v.added.length) {
    notes.append(el("small", "", `🔎 Kontrollen hittade ${v.added.length} till som först missades:`));
    const chips = el("div", "ph-check-chips");
    v.added.slice(0, 12).forEach((l, i) => { const c = el("span", "ph-check-chip", l); c.style.setProperty("--i", i); chips.append(c); });
    if (v.added.length > 12) chips.append(el("span", "ph-check-chip more", `+ ${v.added.length - 12}`));
    notes.append(chips);
  }
  if (!ok) notes.append(el("small", "warn", v.failed ? "⚠ Kontrollen gick inte att göra just nu – jämför listan med bilden." : `⚠ AI:n räknade ${v.total} men hittar bara ${v.found}. Kanske räknade den fel – jämför med bilden och skriv in det som saknas.`));
  if (v.extra) notes.append(el("small", "", `Listan har ${v.extra} rad${v.extra === 1 ? "" : "er"} mer än AI:n räknade (t.ex. rubriker) – kolla gärna.`));
  if (v.parts.filter(p => p.count).length > 1) {
    const per = el("div", "ph-check-per");
    v.parts.forEach((p, i) => { if (p.count) per.append(el("span", Math.min(p.found, p.count) >= p.count ? "ok" : "miss", `${p.it.kind === "pdf" ? "PDF" : "Bild"} ${i + 1}: ${Math.min(p.found, p.count)}/${p.count}`)); });
    notes.append(per);
  }
  if (notes.childNodes.length) box.append(notes);
  // Räknaren och ringen fylls upp
  const fg = ring.querySelector(".fg"), C = 2 * Math.PI * 22, frac = v.total ? Math.min(1, v.found / v.total) : 1;
  fg.style.strokeDasharray = C; fg.style.strokeDashoffset = C;
  const t0 = performance.now(), D = animOn() ? 1100 : 0;
  const step = now => {
    const k = D ? Math.min(1, (now - t0) / D) : 1, e = 1 - Math.pow(1 - k, 3);
    num.textContent = Math.round(v.found * e);
    fg.style.strokeDashoffset = C * (1 - frac * e);
    if (k < 1) requestAnimationFrame(step); else box.classList.add("done");
  };
  requestAnimationFrame(step);
  return box;
}

function showPhoto() {
  const kd = typeof klDirectDeck === "function" ? klDirectDeck() : null;   // import direkt till en kortlek
  titleEl.textContent = "Från bild eller PDF";
  goBack = kd ? () => showKlImport(kd.id) : showMyCards; reopen = showPhoto;
  render("tpl-photo", "photo");
  for (const n of document.querySelectorAll("#view .m-name")) n.textContent = mascotName();
  const c = cfg();
  if (typeof klPaint === "function") klPaint($("#phHero"), cfgColor(c));
  $("#phHeroSub").textContent = isLanguage()
    ? `${mascotName()} vet att du pluggar ${c.name.toLowerCase()} och läser av ord och accenter därefter.`
    : `${mascotName()} vet att du pluggar ${c.name} och känner igen begreppen i ämnet.`;
  if (typeof klFillIcons === "function") klFillIcons();
  let shots = [];   // { kind: "img"|"pdf", data (dataURL), name }
  const thumbs = $("#phThumbs"), read = $("#phRead"), result = $("#phResult"), ta = $("#phText"), status = $("#phStatus");
  ta.value = load(lsKey("photoDraft"), "");
  result.classList.toggle("hidden", !ta.value);
  ta.oninput = () => save(lsKey("photoDraft"), ta.value);

  function drawThumbs() {
    thumbs.innerHTML = "";
    shots.forEach((d, i) => {
      const t = el("div", "ph-thumb" + (d.kind === "pdf" ? " pdf" : ""));
      if (d.kind === "pdf") {
        t.append(el("span", "ph-pdf-ic", "PDF"), el("small", "ph-pdf-name", d.name || "PDF"));
        if (d.size) t.append(el("small", "ph-pdf-size", (d.size / 1048576).toFixed(1).replace(".", ",") + " MB"));
      } else t.style.backgroundImage = `url("${d.data}")`;
      t.style.setProperty("--i", i);
      const x = el("button", "ph-thumb-x", "✕"); x.type = "button"; x.title = d.kind === "pdf" ? "Ta bort PDF:en" : "Ta bort bilden";
      x.onclick = () => { shots.splice(i, 1); drawThumbs(); };
      t.append(x, el("span", "ph-thumb-no", String(i + 1)));
      thumbs.append(t);
    });
    thumbs.classList.toggle("hidden", !shots.length);
    read.classList.toggle("hidden", !shots.length);
    const np = shots.filter(x => x.kind === "pdf").length, ni = shots.length - np;
    read.querySelector("small").textContent = [np ? `${np} PDF` : "", ni ? `${ni} ${ni === 1 ? "bild" : "bilder"}` : ""].filter(Boolean).join(" + ") + (shots.length > 1 ? " – läses i ordning" : "");
  }
  async function addFiles(files) {
    for (const f of [...files].slice(0, 4 - shots.length)) {
      try { shots.push(await photoItem(f)); } catch (e) { toast("⚠ " + e.message); }
    }
    if (files.length > 4) toast("Max 4 filer åt gången");
    drawThumbs();
  }
  $("#phCamera").onclick = () => $("#phFileCam").click();
  $("#phPick").onclick = () => $("#phFile").click();
  $("#phFileCam").onchange = e => { addFiles(e.target.files); e.target.value = ""; };
  $("#phFile").onchange = e => { addFiles(e.target.files); e.target.value = ""; };
  // Dra och släpp bilder eller PDF:er på sidan (på datorn)
  const sec = view.querySelector(".ph");
  sec.addEventListener("dragover", e => { e.preventDefault(); sec.classList.add("drop"); });
  sec.addEventListener("dragleave", e => { if (!sec.contains(e.relatedTarget)) sec.classList.remove("drop"); });
  sec.addEventListener("drop", e => { e.preventDefault(); sec.classList.remove("drop"); if (e.dataTransfer?.files?.length) addFiles(e.dataTransfer.files); });

  read.onclick = async () => {
    if (!shots.length) return;
    read.disabled = true;
    thumbs.classList.add("scanning");
    status.textContent = "";
    const hasPdf = shots.some(x => x.kind === "pdf");
    status.append(typeof owlHead === "function" ? owlHead("think", "ph-owl") : "", el("span", "", `${mascotName()} läser av texten… ${hasPdf ? "en PDF kan ta någon minut." : "det kan ta en halv minut."}`));
    status.classList.remove("hidden");
    // Stegen visas som en checklista: läser av → räknar → kontrollerar
    const steps = el("ul", "ob-check ph-steps");
    const stepTx = ["Läser av texten", "Räknar begreppen", "Kontrollerar att alla kom med"];
    stepTx.forEach(t => { const li = el("li"); li.innerHTML = `<span class="dot"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span>`; li.append(document.createTextNode(t)); steps.append(li); });
    const setStep = k => [...steps.children].forEach((li, j) => { li.classList.toggle("on", j < k); li.classList.toggle("cur", j === k); });
    status.append(steps); setStep(0);
    view.querySelector(".ph-check")?.remove();
    try {
      let text = await photoOcr(shots);
      if (!alive(ta)) return;
      const parts = photoOcr.parts || [];
      let check = null;
      if (parts.some(p => p.count)) {
        setStep(1); await new Promise(r => setTimeout(r, animOn() ? 450 : 0));
        setStep(2);
        check = await phVerify(parts);
        if (!alive(ta)) return;
        text = check.parts.map(p => p.text).filter(Boolean).join("\n\n");
        save(lsKey("photoCheck"), { total: check.total, found: check.found, at: Date.now() });
      } else save(lsKey("photoCheck"), null);
      setStep(3);
      ta.value = text; save(lsKey("photoDraft"), text);
      if (check) result.before(phCheckCard(check));
      result.classList.remove("hidden");
      playClass(result, "pop-in");
      status.classList.add("hidden");
      setTimeout(() => result.scrollIntoView({ behavior: "smooth", block: "start" }), 100);
    } catch (e) {
      if (!alive(status)) return;
      status.textContent = "⚠ " + (e.message || e);
    } finally {
      if (alive(read)) { read.disabled = false; thumbs.classList.remove("scanning"); }
    }
  };

  const text = () => ta.value.trim();
  const need = () => { if (!text()) { toast("Läs av en bild eller PDF först (eller skriv in text)"); return false; } return true; };
  // Gör kort: samma väg som "Importera från text" – AI:n plockar ut begreppen och du sveper
  $("#phCards").onclick = () => {
    if (!need()) return;
    save(lsKey("importDraft"), text());
    showImport();
    setTimeout(() => $("#btnSubmitText")?.click(), 150);
  };
  // Varje bild blir en egen chatt (ett nytt ämne), som AI:n sedan ger en rubrik
  $("#phSummary").onclick = () => { if (need() && typeof chatUI !== "undefined") chatUI.newChat({ title: "📷 Sammanfattning", autoTitle: true, text: `Sammanfatta den här texten från en bild. Ta med de viktigaste begreppen:\n\n${text()}` }); };
  $("#phAnswer").onclick = () => { if (need() && typeof chatUI !== "undefined") chatUI.newChat({ title: "📷 Svar på frågor", autoTitle: true, text: `Svara på frågorna i den här texten från en bild. Skriv frågan kort och sedan svaret:\n\n${text()}` }); };
  $("#phAsk").onclick = () => { if (need() && typeof chatUI !== "undefined") chatUI.context(text()); };
  $("#phClear").onclick = () => { ta.value = ""; save(lsKey("photoDraft"), ""); save(lsKey("photoCheck"), null); view.querySelector(".ph-check")?.remove(); result.classList.add("hidden"); shots = []; drawThumbs(); };
  drawThumbs();
}
