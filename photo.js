// =====================================================================
//  Från bild: fota boken eller anteckningarna – Lía läser av texten,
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
    r.onload = () => resolve(String(r.result).replace(/^data:[^;]*;/, "data:application/pdf;"));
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
async function photoOcr(files) {
  if (!aiEnabled()) throw new Error("AI:n är inte kopplad – logga in eller fyll i AI-koppling under ⚙");
  const items = [];
  for (const f of files) items.push(await photoItem(f));
  const ai = aiConfig();
  // En fil per anrop (flera samtidigt) – då får varje fil plats med hela sin text
  const one = it => fetchJson(ai.url.replace(/\/+$/, ""), {
    method: "POST", headers: aiHeaders(ai),
    body: JSON.stringify({ mode: "ocr", images: it.kind === "img" ? [it.data] : [], pdfs: it.kind === "pdf" ? [it.data] : [], cfg: aiCfgPayload() })
  }, it.kind === "pdf" ? 420000 : 150000);
  const out = new Array(items.length);
  let next = 0, cut = false;
  await Promise.all(Array.from({ length: Math.min(3, items.length) }, async () => {
    while (next < items.length) { const k = next++; const r = await one(items[k]); out[k] = (r.text || "").trim(); if (r.cut) cut = true; }
  }));
  const text = out.filter(Boolean).join("\n\n");
  if (!text) throw new Error(items.some(x => x.kind === "pdf") ? "AI:n hittade ingen text i PDF:en" : "AI:n hittade ingen text i bilden");
  if (cut) toast("⚠ En fil var väldigt lång och klipptes av på slutet – dela upp den (t.ex. färre sidor per PDF) om något saknas");
  return text;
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
    try {
      const text = await photoOcr(shots);
      if (!alive(ta)) return;
      ta.value = text; save(lsKey("photoDraft"), text);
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
  $("#phClear").onclick = () => { ta.value = ""; save(lsKey("photoDraft"), ""); result.classList.add("hidden"); shots = []; drawThumbs(); };
  drawThumbs();
}
