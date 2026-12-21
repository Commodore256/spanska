"use strict";
// =====================================================================
//  📷 Fota och översätt (beta) – en knapp längst ner på startsidan, under Smart import (bara språk)
// =====================================================================
// Ta ett foto av en skylt, en meny eller en boksida (eller välj en bild). AI:n läser av texten
// (worker-läget "ocr"), och varje ord går att trycka på: översättningen visas och "＋ Lägg till kort"
// lägger ordet i Mina kort. "🌐 Översätt allt" översätter hela texten. Orduppslagen är samma som i
// Läsförståelse (reading.js: rdWords/rdTap/rdLookup). Inget sparas – bara korten du lägger till.
// =====================================================================
let SN = null;   // { img, text, busy }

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
  ht.append(h, el("p", "", `Fota en skylt, en meny eller en sida på ${langInfo().name.toLowerCase()}. Tryck sedan på ett ord så ser du vad det betyder – och kan spara det som kort.`));
  hero.append(ic, ht);
  v.append(hero);
  if (!aiEnabled()) {
    v.append(el("p", "sn-note", "🔒 Den här delen behöver AI:n för att läsa av bilden. Koppla AI:n under ⚙ Inställningar."));
    return;
  }
  const pick = (capture) => {
    const f = el("input"); f.type = "file"; f.accept = "image/*";
    if (capture) f.setAttribute("capture", "environment");
    f.onchange = () => { const file = f.files?.[0]; if (file) snapRead(file); };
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
async function snapRead(file) {
  const out = view.querySelector(".sn-out");
  if (!out) return;
  if (!navigator.onLine) { toast("📶 Du är offline – försök igen när du har nät"); return; }
  let data;
  try { data = await photoShrink(file, 1600); } catch (e) { toast("⚠ " + (e.message || e)); return; }
  out.replaceChildren();
  const shot = el("div", "sn-shot");
  const img = el("img"); img.src = data; img.alt = "Ditt foto";
  const scan = el("i", "sn-scan");
  shot.append(img, scan);
  const status = el("p", "sn-status", "Läser av texten …");
  out.append(shot, status);
  shot.classList.add("busy");
  sfx("tap");
  try {
    const ai = aiConfig();
    const r = await fetchJson(ai.url.replace(/\/+$/, ""), { method: "POST", headers: aiHeaders(ai),
      body: JSON.stringify({ mode: "ocr", images: [data], pdfs: [], cfg: aiCfgPayload() }) }, 120000);
    const text = String(r.text || "").replace(/\[oläsligt\]/gi, "…").trim();
    shot.classList.remove("busy");
    if (!text) { status.textContent = "Jag hittade ingen text i bilden. Prova att fota närmare och rakt framifrån."; return; }
    SN = { text };
    status.remove();
    snapShow(out, text);
    sfx("popup");
  } catch (e) {
    shot.classList.remove("busy");
    status.textContent = "⚠ Bilden gick inte att läsa: " + (e.message || e);
  }
}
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
  save.onclick = () => {
    const fresh = [...RD.tapped.values()].filter(w => !inMyCards(w.es));
    if (!fresh.length) { toast(RD.tapped.size ? "Orden finns redan i Mina kort" : "Tryck på några ord först"); return; }
    const k = fresh.filter(w => addToMyCards(w.sv, w.es)).length;
    toast(`📒 ${k} ${k === 1 ? "ord" : "ord"} finns nu i Mina kort`); sfx("select");
  };
  const again = el("button", "rd-btn", "📷 Nytt foto"); again.type = "button";
  again.onclick = () => showSnap();
  row.append(all, save, again);
  out.append(box, trans, row);
}
