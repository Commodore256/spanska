"use strict";
// =====================================================================
//  📥 Smart import (experimentell)
//  Lägg allt material i en korg – foton, PDF:er, text, filer (Word, Excel,
//  CSV, Quizlet, Anki), läroboken, topp 1000, anteckningar, färdiga lekar
//  eller egna ord – och tryck på en knapp. Appen väljer själv hur varje del
//  ska läsas (1), kontrollerar korten tyst (2), slår ihop dubbletter (3),
//  frågar på slutet var korten ska ligga (4) och fyller i artiklar och
//  tips om oregelbundna verb (5). Den frågar bara det den måste, en fråga
//  i taget, och säger till sist ungefär hur stor del av begreppen som kom med.
//  Delen som läser, frågar och lägger till finns i inbox-run.js.
// =====================================================================
// Maxtak: så mycket som går att läsa på ett säkert sätt i en omgång
const IB_MAX = { img: 20, pdf: 5, pdfMB: 18, text: 60000, textTotal: 150000, cards: 1000, book: 5, quality: 800 };
// Korgen sparas i IndexedDB, en per konfig – även bilder och PDF:er (se "Korgen sparas" nedan).
// queued: du var offline och korgen väntar på nätet – den körs av sig själv när du är online igen.
let IB = { items: [], cfgId: null, queued: false };
const IB_WRITE = { log: [], n: 0 };   // Skriv själv: allt du skrivit (även det som skickats till korgen)
let ibUid = 0;

// Matte-konfig: Smart import gör ett kapitel med uppgifter i stället för kort
function ibMath() { return typeof isMath === "function" && isMath(); }
function ibOn() { return load("app.expInbox", true) !== false; }
function ibAiOk() { return aiEnabled() && navigator.onLine; }

// ---------- Korgen sparas (IndexedDB) ----------
// Allt i korgen finns kvar om appen stängs, laddas om eller telefonen låses. Själva bilden eller
// PDF:en sparas för sig ("blob|konfig|id") en gång, så att korgen – som skrivs om vid varje
// ändring – är liten och snabb att spara.
const IB_DB = { p: null, saved: new Set(), tm: 0, chain: Promise.resolve(), warned: false };
function ibDb() {
  if (IB_DB.p) return IB_DB.p;
  IB_DB.p = new Promise((res, rej) => {
    if (typeof indexedDB === "undefined") return rej(new Error("IndexedDB saknas"));
    const r = indexedDB.open("spanska-korg", 1);
    r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains("korg")) r.result.createObjectStore("korg"); };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error || new Error("IndexedDB gick inte att öppna"));
    r.onblocked = () => rej(new Error("IndexedDB är blockerad"));
  }).catch(e => { IB_DB.p = null; throw e; });
  return IB_DB.p;
}
// Kör fn(store) i en transaktion. Ger resultatet av den förfrågan fn returnerar (om någon).
async function ibDbReq(mode, fn) {
  const db = await ibDb();
  return new Promise((res, rej) => {
    const tx = db.transaction("korg", mode), st = tx.objectStore("korg");
    let out;
    const r = fn(st);
    if (r && typeof r === "object" && "onsuccess" in r) r.onsuccess = () => { out = r.result; };
    tx.oncomplete = () => res(out);
    tx.onerror = () => rej(tx.error || new Error("IndexedDB-fel"));
    tx.onabort = () => rej(tx.error || new Error("Sparandet avbröts"));
  });
}
const ibBlobKey = (cid, id) => `blob|${cid}|${id}`;
const ibHasBlob = it => (it.kind === "img" || it.kind === "pdf") && !!it.data?.it?.data;
let ibLoadP = null;
// Läser in korgen för den aktiva konfigen (en gång – sedan finns den i minnet)
function ibKorgLoad() {
  const cid = activeId;
  if (IB.cfgId === cid && ibLoadP) return ibLoadP;
  if (IB.cfgId !== cid) { IB.items = []; IB.queued = false; IB_WRITE.log = []; }
  IB.cfgId = cid;
  ibLoadP = (async () => {
    let rec = null;
    try { rec = await ibDbReq("readonly", st => st.get("korg|" + cid)); } catch (e) { console.warn("Korgen kunde inte läsas in", e); return; }
    if (IB.cfgId !== cid || !rec) return;
    const items = [];
    let lost = 0;
    for (const it of Array.isArray(rec.items) ? rec.items : []) {
      if (!it || !it.kind) continue;
      if (it.blob) {
        let data = null;
        try { data = await ibDbReq("readonly", st => st.get(ibBlobKey(cid, it.id))); } catch { /* finns inte */ }
        if (!data) { lost++; continue; }
        const x = { ...it, data: { ...it.data, it: { ...it.data.it, data } } };
        delete x.blob;
        items.push(x); IB_DB.saved.add(ibBlobKey(cid, it.id));
      } else items.push(it);
    }
    if (IB.cfgId !== cid) return;
    // Det du hann lägga i korgen medan den lästes in hamnar efter det sparade
    IB.items = [...items, ...IB.items.filter(x => !items.some(y => y.id === x.id))];
    IB.queued = !!rec.queued && IB.items.length > 0;
    if (Array.isArray(rec.write)) { IB_WRITE.log = rec.write.filter(e => e && typeof e === "object"); IB_WRITE.n = Math.max(IB_WRITE.n, Number(rec.n) || 0); }
    ibUid = Math.max(ibUid, Number(rec.uid) || 0, ...IB.items.map(x => Number(x.id) || 0));
    if (lost) toast(`🧺 ${lost} ${lost === 1 ? "sak" : "saker"} i korgen gick inte att läsa in igen`);
  })();
  return ibLoadP;
}
// Sparar korgen (lite senare, så att många ändringar i rad blir en skrivning). now = spara direkt.
function ibKorgSave(now) {
  clearTimeout(IB_DB.tm);
  if (!now) { IB_DB.tm = setTimeout(() => ibKorgSave(true), 300); return IB_DB.chain; }
  const cid = IB.cfgId;
  if (!cid) return IB_DB.chain;
  const items = IB.items.slice(), write = IB_WRITE.log.slice(0, 300), queued = IB.queued && items.length > 0, n = IB_WRITE.n, uid = ibUid;
  // En sparning i taget, i ordning
  IB_DB.chain = IB_DB.chain.then(async () => {
    try { await ibLoadP; } catch { /* sparar ändå */ }
    const light = items.map(it => ibHasBlob(it) ? { ...it, blob: true, data: { ...it.data, it: { ...it.data.it, data: null } } } : it);
    const keep = new Set(items.filter(ibHasBlob).map(it => ibBlobKey(cid, it.id)));
    await ibDbReq("readwrite", st => {
      for (const it of items) { const k = ibBlobKey(cid, it.id); if (ibHasBlob(it) && !IB_DB.saved.has(k)) st.put(it.data.it.data, k); }
      if (light.length || write.length) st.put({ items: light, queued, write, n, uid, at: Date.now() }, "korg|" + cid);
      else st.delete("korg|" + cid);
    });
    keep.forEach(k => IB_DB.saved.add(k));
    // Bilder och PDF:er som inte ligger i korgen längre tas bort
    const keys = await ibDbReq("readonly", st => st.getAllKeys(IDBKeyRange.bound(`blob|${cid}|`, `blob|${cid}|\uffff`)));
    const old = (keys || []).filter(k => !keep.has(k));
    if (old.length) { await ibDbReq("readwrite", st => { old.forEach(k => st.delete(k)); }); old.forEach(k => IB_DB.saved.delete(k)); }
  }).catch(e => {
    console.warn("Korgen kunde inte sparas", e);
    if (!IB_DB.warned) { IB_DB.warned = true; toast("⚠ Korgen kunde inte sparas – det du lagt i den finns bara kvar tills appen stängs"); }
  });
  return IB_DB.chain;
}
// Spara direkt när appen göms (telefonen låses, du byter app)
addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden" && IB_DB.tm) ibKorgSave(true); });
addEventListener("pagehide", () => { if (IB_DB.tm) ibKorgSave(true); });

// ---------- Offline: korgen väntar på nätet ----------
// Det här behöver nätet (AI:n) för att bli bra kort. Ordlistor, egna ord, lekar, topp 1000 och
// PDF:er med riktig text går att göra kort av även offline – de kontrolleras av AI:n senare.
function ibNeedsNet(it) {
  if (["img", "link", "book"].includes(it.kind)) return true;
  if (it.kind === "text") return !!it.data.prose || ibTextKind(it.data.text).kind === "prose";
  return false;
}
function ibQueue() {
  IB.queued = true; ibKorgSave(); ibDrawTray(); ibHomeIcon();
  toast("⏳ Du är offline – korgen väntar och startar av sig själv när du är online igen");
}
// Gör kort av allt: offline frågar den först om det som behöver nätet ska vänta
async function ibGo() {
  if (!IB.items.length) return;
  if (navigator.onLine) { IB.queued = false; return ibRun(); }
  const wait = IB.items.filter(ibNeedsNet), now = IB.items.filter(it => !ibNeedsNet(it));
  if (!wait.length) return ibRun();
  if (!now.length) return ibQueue();
  const what = [...new Set(wait.map(it => ({ img: "foton", link: "länkar", book: "läroboken", text: "text som AI:n ska läsa" }[it.kind])))].join(", ");
  const ok = await confirmDialog({ title: "Du är offline", icon: "📶",
    text: `${wait.length} ${wait.length === 1 ? "sak" : "saker"} i korgen behöver nätet (${what}). ${now.length === 1 ? "1 sak kan bli kort direkt – AI:n kollar korten" : `${now.length} saker kan bli kort direkt – AI:n kollar korten`} när du är online igen.`,
    ok: "Gör kort av det som går", cancel: "Vänta på nätet" });
  if (!ok) return ibQueue();
  IB.queued = true; ibKorgSave();
  return ibRun(now);
}
// Online igen: körs av sig själv om du är i Smart import, annars visas en liten ruta
function ibOnlineAgain() {
  if (!ibOn()) return;
  ibKorgLoad().then(() => {
    if (currentView === "inbox") { ibDrawGrid(); ibDrawTray(); }
    if (currentView === "home") ibHomeIcon();
    if (!navigator.onLine || !IB.queued || !IB.items.length || ibBusy || document.querySelector(".ib-run:not(.hide)")) return;
    if (currentView === "inbox") {
      toast("📶 Du är online igen – importen startar");
      setTimeout(() => { if (navigator.onLine && IB.queued && currentView === "inbox" && !document.querySelector(".ib-run:not(.hide)")) ibRun(); }, 1500);
    } else ibNetPill();
  });
}
function ibNetPill() {
  document.querySelector(".ib-netpill")?.remove();
  const p = el("div", "ib-netpill"); p.setAttribute("role", "status");
  const n = IB.items.length;
  const tx = el("span", "ib-netpill-tx");
  tx.append(el("b", "", "📶 Online igen"), el("small", "", `${n} ${n === 1 ? "sak" : "saker"} i Smart import väntar`));
  const go = el("button", "ib-netpill-go", "Fortsätt"); go.type = "button";
  const x = el("button", "ib-netpill-x", "✕"); x.type = "button"; x.setAttribute("aria-label", "Stäng");
  go.onclick = () => { p.remove(); showInbox(true); setTimeout(() => ibRun(), animOn() ? 450 : 0); };
  x.onclick = () => { p.classList.add("out"); setTimeout(() => p.remove(), animOn() ? 250 : 0); };
  p.append(tx, go, x);
  document.body.append(p);
}
addEventListener("online", () => setTimeout(ibOnlineAgain, 800));   // nätet behöver ofta en sekund innan det fungerar
addEventListener("offline", () => { document.querySelector(".ib-netpill")?.remove(); if (currentView === "inbox") { ibDrawGrid(); ibDrawTray(); } });

// ---------- Källorna (ett sätt att importera = en knapp) ----------
const IB_SRC = [
  { id: "foto", icon: "📷", name: "Foto", desc: "Fota boken, glosor eller tavlan", ai: true, a: "#ff8787", b: "#e64980", sh: "#a61e4d" },
  { id: "pdf", icon: "📄", name: "PDF", desc: "Glosblad, arbetsblad, kapitel", a: "#ffa94d", b: "#f76707", sh: "#b9470a" },
  { id: "text", icon: "📋", name: "Klistra in", desc: "Ordlista eller vanlig text", a: "#ffd43b", b: "#f59f00", sh: "#b77700" },
  { id: "fil", icon: "📁", name: "Fil", desc: "Word, Excel, CSV, Quizlet, Anki", a: "#69db7c", b: "#2f9e44", sh: "#237a33" },
  { id: "pres", icon: "🖥️", name: "Presentation", desc: "PowerPoint och Google Presentationer", a: "#da77f2", b: "#ae3ec9", sh: "#862e9c" },
  { id: "lank", icon: "🔗", name: "Länk", desc: "Webbsida eller Google-dokument", ai: true, a: "#a9e34b", b: "#74b816", sh: "#5c940d" },
  { id: "bok", icon: "📘", name: "Läroboken", desc: "Bok och kapitel – AI:n föreslår", ai: true, a: "#4dabf7", b: "#1c7ed6", sh: "#1864ab", show: () => !ibMath() },
  { id: "topp", icon: "📚", name: "Topp 1000", desc: "De vanligaste orden", a: "#9775fa", b: "#7048e8", sh: "#4c2fb0",
    show: () => isLanguage() && typeof TOP_LANGS !== "undefined" && TOP_LANGS.includes(cfg().lang) },
  { id: "notes", icon: "🗒️", name: "Anteckningar", desc: "Det du skrivit i Notes", a: "#3bc9db", b: "#1098ad", sh: "#0b7285",
    show: () => typeof notesAll === "function" && ibNoteTabs().length > 0 },
  { id: "lekar", icon: "🃏", name: "Färdiga lekar", desc: "Appens egna glosor", a: "#f783ac", b: "#d6336c", sh: "#a61e4d",
    show: () => typeof hasBuiltinDecks === "function" && hasBuiltinDecks() && !(typeof tstLive === "function" && tstLive()) },   // inte i originaltemat
  { id: "skriv", icon: "✍️", name: "Skriv själv", desc: "Ett i taget – AI:n fyller i resten", a: "#748ffc", b: "#4c6ef5", sh: "#364fc7", show: () => !ibMath() }
];

// ---------- Uppskattningar och maxtak ----------
function ibTextKind(text) {
  const list = parseCardList(text) || (typeof ibSmallList === "function" ? ibSmallList(text) : null);
  if (list) return { kind: "list", n: list.length + (list.rest?.length || 0), list };
  if (looksLikeWordList(text)) return { kind: "lines", n: String(text).split(/\r?\n/).filter(l => l.trim()).length };
  return { kind: "prose", n: Math.max(5, Math.round(splitForExtract(text).length * 20)) };
}
function ibEst(it) {
  switch (it.kind) {
    case "img": return 30;
    case "pdf": return Math.min(300, Math.round(20 + (it.data.it.size || 1e6) / 1048576 * 40));
    case "text": return it.data.prose ? Math.max(5, Math.round(splitForExtract(it.data.text).length * 20)) : ibTextKind(it.data.text).n;
    case "book": return it.data.n;
    case "top": return it.data.n;
    case "deck": return it.data.words.length;
    case "pairs": return it.data.pairs.length;
    case "link": return 40;
  }
  return 10;
}
function ibTotals(items = IB.items) {
  const t = { img: 0, pdf: 0, text: 0, book: 0, est: 0 };
  for (const it of items) {
    if (it.kind === "img") t.img++;
    if (it.kind === "pdf") t.pdf++;
    if (it.kind === "text") t.text += it.data.text.length;
    if (it.kind === "book") t.book++;
    t.est += ibEst(it);
  }
  return t;
}
// Lägger till det som får plats och säger till om resten
function ibFits(newItems) {
  const ok = [], why = new Set();
  for (const it of newItems) {
    const t = ibTotals([...IB.items, ...ok, it]);
    if (t.img > IB_MAX.img) { why.add(`högst ${IB_MAX.img} bilder`); continue; }
    if (t.pdf > IB_MAX.pdf) { why.add(`högst ${IB_MAX.pdf} PDF:er`); continue; }
    if (t.text > IB_MAX.textTotal) { why.add(`högst ${IB_MAX.textTotal.toLocaleString("sv-SE")} tecken text`); continue; }
    if (t.book > IB_MAX.book) { why.add(`högst ${IB_MAX.book} kapitel från läroboken`); continue; }
    if (t.est > IB_MAX.cards) {
      // En lång text: ta så många rader som får plats i stället för att säga nej till allt
      const room = IB_MAX.cards - ibTotals([...IB.items, ...ok]).est;
      if (it.kind === "text" && room >= 10) {
        const lines = it.data.text.split(/\r?\n/), n = ibEst(it);
        let k = Math.floor(lines.length * room / n);
        while (k > 0 && ibTextKind(lines.slice(0, k).join("\n")).n > room) k = Math.floor(k * .95);
        if (k > 0) {
          const text = lines.slice(0, k).join("\n").trim();
          ok.push({ ...it, sub: ibTextKindLabel(text), data: { ...it.data, text } });
          why.add(`ungefär ${IB_MAX.cards} kort åt gången – de första ${k} raderna kom med, lägg in resten nästa gång`);
          continue;
        }
      }
      why.add(`ungefär ${IB_MAX.cards} kort åt gången`); continue;
    }
    ok.push(it);
  }
  if (why.size) toast(`🧺 Korgen tar ${[...why].join(" och ")}.${[...why].some(w => w.includes("nästa gång")) ? "" : ` ${ok.length ? "Resten fick inte plats" : "Det fick inte plats"} – gör kort av det du har först.`}`);
  return ok;
}
function ibAdd(newItems, fromEl) {
  const ok = ibFits(newItems.map(it => ({ id: ++ibUid, ...it })));
  if (!ok.length) return false;
  IB.items.push(...ok);
  ibKorgSave();
  sfx("add");
  if (fromEl && animOn()) ibFly(fromEl, ok[0].icon, ok.length);
  setTimeout(ibDrawTray, fromEl && animOn() ? 420 : 0);
  ibDrawGrid();
  return true;
}
// Tar bort saker ur korgen (och sparar)
function ibRemove(pred) {
  IB.items = IB.items.filter(it => !pred(it));
  if (!IB.items.length) IB.queued = false;
  ibKorgSave();
}

// ---------- Hjälpare för text ----------
function ibHtmlText(html) {
  const s = String(html || "").replace(/<br\s*\/?>/gi, "\n").replace(/<\/(p|div|li|h\d|blockquote|tr)>/gi, "\n").replace(/<li[^>]*>/gi, "- ").replace(/<[^>]+>/g, "");
  const ta = document.createElement("textarea"); ta.innerHTML = s;
  return ta.value.replace(/\n{3,}/g, "\n\n").trim();
}
function ibNoteTabs() {
  if (typeof notesAll !== "function") return [];
  const all = notesAll(), out = [];
  const deckName = id => (typeof klDeck === "function" && klDeck(id)?.name) || "Kortlek";
  for (const scope of Object.keys(all)) {
    const doc = notesDoc(scope, all);
    for (const t of doc.tabs) {
      const text = ibHtmlText(t.html);
      if (text.length >= 3) out.push({ key: scope + "|" + t.id, name: t.name || "Anteckningar", where: scope === "cfg" ? cfg().name : deckName(scope), text });
    }
  }
  return out;
}
function ibFmtSize(b) { return b >= 1048576 ? (b / 1048576).toFixed(1).replace(".", ",") + " MB" : Math.max(1, Math.round(b / 1024)) + " kB"; }

// ---------- Filer: Word (.docx), Excel (.xlsx), CSV/TSV, Quizlet, Anki, text ----------
// .docx och .xlsx är zip-filer: läs innehållsförteckningen och packa upp med webbläsarens DecompressionStream
async function ibUnzip(buf, want) {
  const dv = new DataView(buf), u8 = new Uint8Array(buf), out = {};
  let eocd = -1;
  for (let i = u8.length - 22; i >= Math.max(0, u8.length - 70000); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error("Filen gick inte att öppna");
  let p = dv.getUint32(eocd + 16, true);
  const n = dv.getUint16(eocd + 10, true), dec = new TextDecoder();
  for (let k = 0; k < n; k++) {
    if (dv.getUint32(p, true) !== 0x02014b50) break;
    const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true);
    const nlen = dv.getUint16(p + 28, true), xlen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
    const name = dec.decode(u8.subarray(p + 46, p + 46 + nlen));
    p += 46 + nlen + xlen + clen;
    if (!want(name)) continue;
    const start = off + 30 + dv.getUint16(off + 26, true) + dv.getUint16(off + 28, true);
    const raw = u8.subarray(start, start + csize);
    if (method === 0) out[name] = dec.decode(raw);
    else if (method === 8) {
      if (typeof DecompressionStream === "undefined") throw new Error("Den här webbläsaren kan inte öppna Word- och Excel-filer");
      const s = new Blob([raw]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
      out[name] = await new Response(s).text();
    }
  }
  return out;
}
function ibXml(s) { return new DOMParser().parseFromString(s, "application/xml"); }

// ---------- Presentationer ----------
// PowerPoint (.pptx) och OpenDocument (.odp – så laddar Google Presentationer också ner).
// Läses direkt i appen: en rad per stycke, tabeller som "kolumn1 <tabb> kolumn2", rubrik och talaranteckningar per bild.
const ibTags = (node, name) => [...node.getElementsByTagName("*")].filter(e => e.localName === name);
const ibAttr = (e, name) => { for (const a of e.attributes || []) if (a.localName === name) return a.value; return null; };
function ibSlideLines(root, para, tbl, row, cell) {
  const lines = [], inTbl = new Set();
  for (const t of ibTags(root, tbl)) {
    ibTags(t, para).forEach(p => inTbl.add(p));
    ibTags(t, row).forEach((r, k) => {
      const cells = ibTags(r, cell).map(c => ibTags(c, para).map(ibParaText).join(" ").trim()).filter(Boolean);
      if (k === 0 && cells.length >= 2 && cells.slice(0, 2).every(x => IB_HEADER.test(x))) return;   // rubrikrad ("Spanska | Svenska")
      if (cells.length) lines.push(cells.slice(0, 2).join("\t"));
    });
  }
  const body = ibTags(root, para).filter(p => !inTbl.has(p)).map(ibParaText).map(x => x.trim()).filter(Boolean);
  return [...body, ...lines];
}
function ibParaText(p) {
  let out = "";
  const walk = n => { for (const c of n.childNodes) {
    if (c.nodeType === 3) { if (c.parentNode.localName === "t" || c.parentNode.localName === "span" || c.parentNode.localName === "p" || c.parentNode.localName === "h") out += c.nodeValue; }
    else if (c.localName === "br" || c.localName === "line-break") out += " ";
    else if (c.localName === "tab") out += "\t";
    else if (c.localName === "s") out += " ";
    else if (c.localName !== "rPr" && c.localName !== "pPr" && c.localName !== "endParaRPr") walk(c);
  } };
  walk(p);
  return out.replace(/[ \u00a0]+/g, " ");
}
async function ibPptx(buf) {
  const f = await ibUnzip(buf, n => /^ppt\/(slides|notesSlides)\/(_rels\/)?\w+?\d+\.xml(\.rels)?$/.test(n) || n === "ppt/presentation.xml" || n === "ppt/_rels/presentation.xml.rels");
  const num = n => +(n.match(/(\d+)\.xml$/) || [0, 0])[1];
  // Bildernas ordning står i presentation.xml (filnamnen kan vara i en annan ordning)
  let order = [];
  try {
    const rels = {};
    for (const r of ibTags(ibXml(f["ppt/_rels/presentation.xml.rels"] || "<x/>"), "Relationship")) rels[r.getAttribute("Id")] = r.getAttribute("Target");
    for (const sid of ibTags(ibXml(f["ppt/presentation.xml"] || "<x/>"), "sldId")) {
      const t = rels[sid.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id") || sid.getAttribute("r:id")];
      if (t) order.push("ppt/" + t.replace(/^\/?ppt\//, ""));
    }
  } catch { order = []; }
  const all = Object.keys(f).filter(n => /^ppt\/slides\/slide\d+\.xml$/.test(n)).sort((a, b) => num(a) - num(b));
  if (!order.length || order.some(o => !f[o])) order = all;
  return order.map(n => {
    const doc = ibXml(f[n]);
    let title = "";
    const shapes = ibTags(doc, "sp");
    const titleSp = shapes.filter(sp => ibTags(sp, "ph").some(ph => /^(title|ctrTitle)$/.test(ph.getAttribute("type") || "")));
    titleSp.forEach(sp => { title = title || ibTags(sp, "p").map(ibParaText).join(" ").trim(); });
    const root = doc.documentElement.cloneNode(true);
    let sub = "";
    ibTags(root, "sp").forEach(sp => {
      const ty = ibTags(sp, "ph").map(ph => ph.getAttribute("type") || "").join(" ");
      if (/\bsubTitle\b/.test(ty)) { sub = ibTags(sp, "p").map(ibParaText).join(" ").trim(); sp.remove(); }
      else if (/\b(title|ctrTitle|sldNum|dt|ftr)\b/.test(ty)) sp.remove();
    });
    const lines = ibSlideLines(root, "p", "tbl", "tr", "tc");
    // Talaranteckningar
    let notes = "";
    const rel = f[n.replace(/slides\/(slide\d+\.xml)$/, "slides/_rels/$1.rels")];
    const nt = rel && ibTags(ibXml(rel), "Relationship").find(r => /notesSlide$/.test(r.getAttribute("Type") || ""));
    if (nt) {
      const nd = f["ppt/notesSlides/" + nt.getAttribute("Target").split("/").pop()];
      if (nd) notes = ibTags(ibXml(nd), "sp").filter(sp => ibTags(sp, "ph").some(ph => ph.getAttribute("type") === "body")).flatMap(sp => ibTags(sp, "p").map(ibParaText)).map(x => x.trim()).filter(Boolean).join(" ");
    }
    return { title, sub, lines, notes };
  });
}
async function ibOdp(buf) {
  const f = await ibUnzip(buf, n => n === "content.xml");
  const doc = ibXml(f["content.xml"] || "<x/>");
  return ibTags(doc, "page").map(pg => {
    const root = pg.cloneNode(true);
    let notes = "";
    ibTags(root, "notes").forEach(nn => { notes += ibTags(nn, "p").map(ibParaText).join(" ") + " "; nn.remove(); });
    let title = "";
    let sub = "";
    ibTags(root, "frame").filter(fr => ibAttr(fr, "class") === "title").forEach(fr => { title = title || ibTags(fr, "p").concat(ibTags(fr, "h")).map(ibParaText).join(" ").trim(); fr.remove(); });
    ibTags(root, "frame").filter(fr => ibAttr(fr, "class") === "subtitle").forEach(fr => { sub = sub || ibTags(fr, "p").map(ibParaText).join(" ").trim(); fr.remove(); });
    const lines = ibSlideLines(root, "p", "table", "table-row", "table-cell").concat(ibTags(root, "h").map(ibParaText).map(x => x.trim()).filter(Boolean));
    return { title, sub, lines, notes: notes.trim() };
  });
}
// Bilderna → en text. En ren ordlista skickas utan rubriker och anteckningar (de stör bara);
// annars får rubriker och anteckningar följa med, så att AI:n vet vad begreppen hör till.
function ibPresText(slides) {
  const lines = slides.flatMap(s => s.lines), body = lines.join("\n").trim();
  const list = body && parseCardList(body);
  if (list && list.length >= lines.length * .6) return { text: body, prose: false };
  const text = slides.map(s => [s.title, s.sub, ...s.lines, s.notes ? `(Anteckningar: ${s.notes})` : ""].filter(Boolean).join("\n")).filter(Boolean).join("\n\n").trim();
  return { text, prose: true };
}
async function ibDocx(buf) {
  const f = await ibUnzip(buf, n => n === "word/document.xml");
  const doc = ibXml(f["word/document.xml"] || "");
  const W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
  const txt = node => [...node.getElementsByTagNameNS(W, "*")].map(e => e.localName === "t" ? e.textContent : e.localName === "tab" ? "\t" : "").join("");
  const lines = [], body = doc.getElementsByTagNameNS(W, "body")[0];
  if (!body) return "";
  for (const el2 of body.children) {
    if (el2.localName === "p") lines.push(txt(el2));
    else if (el2.localName === "tbl") {
      // Tabeller (vanligt för glosor): varje rad blir "kolumn1 <tabb> kolumn2"
      for (const tr of el2.getElementsByTagNameNS(W, "tr")) {
        const cells = [...tr.getElementsByTagNameNS(W, "tc")].map(tc => [...tc.getElementsByTagNameNS(W, "p")].map(txt).join(" ").trim()).filter(Boolean);
        if (cells.length) lines.push(cells.slice(0, 2).join("\t"));
      }
    }
  }
  return lines.join("\n");
}
async function ibXlsx(buf) {
  const f = await ibUnzip(buf, n => n === "xl/sharedStrings.xml" || /^xl\/worksheets\/sheet1\.xml$/.test(n));
  const S = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
  const shared = f["xl/sharedStrings.xml"] ? [...ibXml(f["xl/sharedStrings.xml"]).getElementsByTagNameNS(S, "si")].map(si => [...si.getElementsByTagNameNS(S, "t")].map(t => t.textContent).join("")) : [];
  const sheet = ibXml(f["xl/worksheets/sheet1.xml"] || "<x/>");
  const lines = [];
  for (const row of sheet.getElementsByTagNameNS(S, "row")) {
    const vals = [...row.getElementsByTagNameNS(S, "c")].map(c => {
      const t = c.getAttribute("t"), v = c.getElementsByTagNameNS(S, "v")[0]?.textContent ?? "";
      if (t === "s") return shared[Number(v)] || "";
      if (t === "inlineStr") return [...c.getElementsByTagNameNS(S, "t")].map(x => x.textContent).join("");
      return v;
    }).map(x => String(x).trim()).filter(Boolean);
    if (vals.length >= 2) lines.push(vals[0] + "\t" + vals[1]); else if (vals.length === 1) lines.push(vals[0]);
  }
  return ibDropHeader(lines).join("\n");
}
// CSV: gissa avgränsaren och ta de två första kolumnerna
// Rubrikrad i en tabell ("term; översättning", "Spanska | Svenska") – ska inte bli ett kort
const IB_HEADER = /^(term|terms|ord|ordet|glosa|glosor|word|words|begrepp|svenska|spanska|engelska|tyska|franska|italienska|portugisiska|översättning|translation|definition|förklaring|front|back|fråga|svar|question|answer|español|english|deutsch|français|italiano|português)$/i;
function ibDropHeader(lines) {
  const first = lines[0];
  if (first) { const cells = first.split("\t").map(x => x.trim()); if (cells.length >= 2 && cells.slice(0, 2).every(x => IB_HEADER.test(x))) return lines.slice(1); }
  return lines;
}
function ibCsv(text) {
  const rows = String(text).split(/\r?\n/).filter(l => l.trim());
  const cnt = ch => rows.slice(0, 20).reduce((n, r) => n + (r.split(ch).length - 1), 0);
  const sep = ["\t", ";", ","].sort((a, b) => cnt(b) - cnt(a))[0];
  const cells = r => {
    const out = []; let cur = "", q = false;
    for (let i = 0; i < r.length; i++) {
      const ch = r[i];
      if (ch === '"') { if (q && r[i + 1] === '"') { cur += '"'; i++; } else q = !q; }
      else if (ch === sep && !q) { out.push(cur); cur = ""; }
      else cur += ch;
    }
    out.push(cur);
    return out.map(x => x.trim()).filter(Boolean);
  };
  return ibDropHeader(rows.map(r => { const c = cells(r); return c.length >= 2 ? c[0] + "\t" + c[1] : c[0] || ""; }).filter(Boolean)).join("\n");
}
async function ibReadFile(f) {
  const name = f.name || "Fil", ext = (name.match(/\.([a-z0-9]+)$/i)?.[1] || "").toLowerCase();
  if (/^image\//.test(f.type) || ["png", "jpg", "jpeg", "webp", "gif", "heic"].includes(ext)) {
    const it = await photoItem(f);
    return { kind: "img", src: "foto", icon: "📷", label: name, sub: "Bild", data: { it } };
  }
  if (isPdf(f)) {
    const it = await photoItem(f);
    return { kind: "pdf", src: "pdf", icon: "📄", label: name, sub: ibFmtSize(f.size || 0), data: { it } };
  }
  if (["pptx", "odp"].includes(ext)) {
    if (f.size > 80 * 1048576) throw new Error("Presentationen är för stor (max 80 MB)");
    const slides = ext === "pptx" ? await ibPptx(await f.arrayBuffer()) : await ibOdp(await f.arrayBuffer());
    const pt = ibPresText(slides);
    let text = pt.text.replace(/\u0000/g, "");
    if (!text) throw new Error(slides.length ? "Bilderna har ingen text (bara bilder) – spara som PDF och använd Foto" : "Hittade inga bilder i presentationen");
    const lost = text.length > IB_MAX.text; if (lost) text = ibCut(text, name);
    const title = slides.find(x => x.title)?.title || "";
    const what = pt.prose ? "text – AI:n plockar ut begreppen" : `ordlista, ${ibTextKind(text).n} ord`;
    return { kind: "text", src: "pres", icon: "🖥️", label: name, sub: `Presentation · ${slides.length} ${slides.length === 1 ? "bild" : "bilder"} · ${what}`, data: { text, name, title, prose: pt.prose, lost } };
  }
  if (ext === "ppt") throw new Error("Gamla .ppt-filer går inte att läsa – öppna den och spara som .pptx eller PDF");
  if (ext === "key") throw new Error("Keynote: välj Arkiv → Exportera till → PowerPoint eller PDF");
  if (f.size > 8 * 1048576) throw new Error("Filen är för stor (max 8 MB)");
  let text = "";
  if (ext === "docx") text = await ibDocx(await f.arrayBuffer());
  else if (ext === "xlsx") text = await ibXlsx(await f.arrayBuffer());
  else if (["csv", "tsv"].includes(ext)) text = ibCsv(await f.text());
  else if (["txt", "md", "text", "tab", ""].includes(ext) || /^text\//.test(f.type)) {
    text = await f.text();
    if (/<[a-z][^>]*>/i.test(text)) text = ibHtmlText(text);   // Anki-export kan ha HTML
    // Quizlet: "term<tab>definition" per rad – eller allt på en rad med ; mellan korten
    if (!/\n/.test(text.trim()) && text.includes(";") && text.includes("\t")) text = text.split(";").join("\n");
  } else if (["doc", "xls", "odt", "pages", "numbers"].includes(ext)) {
    throw new Error(`.${ext} går inte att läsa – spara som .docx, .xlsx, .csv eller PDF`);
  } else text = await f.text();
  text = text.replace(/\u0000/g, "").trim();
  if (!text) throw new Error("Hittade ingen text i filen");
  const lost = text.length > IB_MAX.text; if (lost) text = ibCut(text, name);
  return { kind: "text", src: "fil", icon: { docx: "📝", xlsx: "📊", csv: "📊", tsv: "📊" }[ext] || "📁", label: name, sub: ibTextKindLabel(text), data: { text, name, lost } };
}
// För lång text: kapas efter en hel rad och säger till. Slutskärmen visar det också (data.lost).
function ibCut(text, name = "Texten") {
  const at = text.lastIndexOf("\n", IB_MAX.text), t = text.slice(0, at > IB_MAX.text / 2 ? at : IB_MAX.text);
  toast(`${name} är för lång. Bara de första ${Math.round(100 * t.length / text.length)} % kom med, lägg in resten som en egen text.`);
  return t;
}
function ibTextKindLabel(text) {
  const k = ibTextKind(text);
  return k.kind === "list" ? `Ordlista · ${k.n} rader` : k.kind === "lines" ? `Ordlista · ${k.n} rader` : `Text · ${text.length.toLocaleString("sv-SE")} tecken`;
}

// =====================================================================
//  Vyn
// =====================================================================
function showInbox(force) {
  if (!ibOn() && !force) return showHome();
  titleEl.textContent = "Smart import";
  goBack = showHome; reopen = showInbox;
  render("tpl-inbox", "inbox");
  const sec = view.querySelector(".ib");
  // Toppen: en liten portal som snurrar, rubrik och en rad om vad det är
  const hero = el("div", "ib-hero");
  hero.append(ibPortalEl("ib-portal sm"));
  const ht = el("div", "ib-hero-tx");
  const h = el("h2", "", "Smart import");
  h.append(el("span", "ib-beta", "✨ Ny"));
  ht.append(h, el("p", "muted", ibMath() ? "Lägg in kapitlet – foton på uppgifter, PDF:er, länkar eller text. Appen gör övningsuppgifter av allt." : "Lägg in det du vill plugga på – foton, PDF:er, text eller länkar. Appen gör kort av allt och frågar bara när den behöver hjälp."));
  hero.append(ht);
  const grid = el("div", "ib-grid"), tray = el("div", "ib-tray"), bar = el("div", "ib-send");
  sec.append(hero, ibStepsEl(0), el("div", "ib-guide-slot"), el("p", "ib-lead", "Vad vill du lägga in?"), grid, el("p", "ib-lead", "🧺 Din korg"), tray, bar);
  if (typeof ibHistEl === "function") sec.append(ibHistEl());
  // Dra och släpp filer var som helst på sidan
  sec.addEventListener("dragover", e => { e.preventDefault(); sec.classList.add("drop"); });
  sec.addEventListener("dragleave", e => { if (!sec.contains(e.relatedTarget)) sec.classList.remove("drop"); });
  sec.addEventListener("drop", async e => {
    e.preventDefault(); sec.classList.remove("drop");
    const files = [...(e.dataTransfer?.files || [])];
    if (!files.length) return;
    const items = [];
    for (const f of files) { try { items.push(await ibReadFile(f)); } catch (er) { toast(`⚠ ${f.name}: ${er.message || er}`); } }
    if (items.length) ibAdd(items, tray);
  });
  ibDrawGrid(); ibDrawTray();
  // Korgen läses in från IndexedDB (den finns kvar sedan förra gången)
  ibKorgLoad().then(() => { if (currentView === "inbox" && view.contains(sec)) { ibDrawGrid(); ibDrawTray(); } });
}
function ibDrawGrid() {
  const grid = view.querySelector(".ib-grid");
  if (!grid) return;
  grid.replaceChildren();
  IB_SRC.filter(s => !s.show || s.show()).forEach((s, i) => {
    const b = el("button", "ib-src"); b.type = "button"; b.dataset.src = s.id;
    b.style.setProperty("--a", s.a); b.style.setProperty("--b", s.b); b.style.setProperty("--sh", s.sh); b.style.setProperty("--i", i);
    const n = IB.items.filter(it => it.src === s.id).length;
    b.append(el("span", "ib-src-ic", s.icon), el("b", "", s.name), el("small", "", s.desc));
    if (s.beta) b.append(el("span", "ib-src-beta", "BETA"));
    if (n) b.append(el("span", "ib-src-n", String(n)));
    // Utan AI går det inte alls. Offline (med AI) går det bra – det väntar i korgen tills du är online.
    const locked = s.ai && !aiEnabled(), wait = s.ai && !locked && !navigator.onLine;
    if (locked) { b.classList.add("locked"); b.append(el("span", "ib-src-lock", "🔒 Kräver AI")); }
    else if (wait) { b.classList.add("wait"); b.append(el("span", "ib-src-lock wait", "📶 Väntar på nät")); }
    b.onclick = () => { if (locked) { toast("Den här delen behöver AI:n – logga in eller koppla AI under ⚙"); return; } playClass(b, "pop"); IB_SHEET[s.id](s, b); };
    grid.append(b);
  });
}
function ibDrawTray() {
  const tray = view.querySelector(".ib-tray"), bar = view.querySelector(".ib-send");
  if (!tray || !bar) return;
  tray.replaceChildren();
  const t = ibTotals();
  // Stegraden och maskoten
  const n0 = IB.items.length;
  ibStepsSet(view.querySelector(".ib-steps"), n0 ? 1 : 0, { subs: [n0 ? `${n0} ${n0 === 1 ? "sak" : "saker"}` : "Välj nedan", n0 ? "Tryck på knappen" : "", ""] });
  view.querySelector(".ib-grid")?.classList.toggle("ib-hinting", !n0);
  // Tom korg: maskoten står ovanför knapparna och pekar ner på dem
  const slot = view.querySelector(".ib-guide-slot");
  if (slot) { if (!n0 && !slot.firstChild) slot.append(ibGuideEl(true)); else if (n0) slot.replaceChildren(); }
  if (!IB.items.length) {
    const e = el("div", "ib-empty");
    e.append(el("span", "ib-empty-ic", "🧺"), el("b", "", "Korgen är tom"), el("small", "ib-empty-tip", "Det du väljer ovanför hamnar här. Du kan lägga i flera saker – t.ex. tre foton, en PDF och ett kapitel ur boken."));
    tray.append(e);
  } else {
    // Väntar på nätet: en tydlig rad överst
    const offline = !navigator.onLine, needNet = IB.items.filter(ibNeedsNet).length;
    if (IB.queued) {
      const q = el("div", "ib-queue" + (offline ? "" : " on"));
      const qt = el("span", "ib-queue-tx");
      qt.append(el("b", "", offline ? "⏳ Väntar på nät" : "📶 Du är online igen"),
        el("small", "", offline ? "Importen startar av sig själv när du är online igen. Du kan stänga appen – korgen finns kvar." : "Tryck på Gör kort av allt för att fortsätta."));
      const stop = el("button", "ib-queue-x", "Vänta inte"); stop.type = "button";
      stop.onclick = () => { IB.queued = false; ibKorgSave(); ibDrawTray(); ibHomeIcon(); };
      q.append(el("span", "ib-queue-ic"), qt);
      if (offline) q.append(stop);
      tray.append(q);
    } else if (offline && needNet) {
      tray.append(el("p", "ib-offline", `📶 Du är offline – ${needNet} ${needNet === 1 ? "sak behöver" : "saker behöver"} nätet. De kan vänta i korgen tills du är online.`));
    }
    const meter = el("div", "ib-meter" + (ibMath() ? " hidden" : ""));
    const pct = Math.min(100, Math.round(100 * t.est / IB_MAX.cards));
    meter.innerHTML = `<span>≈ <b>${t.est}</b> kort</span><i><em style="width:${pct}%"></em></i><small>max ${IB_MAX.cards}</small>`;
    tray.append(meter);
    const list = el("div", "ib-chips");
    IB.items.forEach((it, i) => {
      const c = el("div", "ib-chip" + (it.fail ? " fail" : "") + (offline && ibNeedsNet(it) ? " net" : ""));
      c.style.setProperty("--i", i);
      if (it.kind === "img") { const th = el("span", "ib-chip-th"); th.style.backgroundImage = `url("${it.data.it.data}")`; c.append(th); }
      else c.append(el("span", "ib-chip-ic", it.icon));
      const tx = el("span", "ib-chip-tx"); tx.append(el("b", "", it.label), el("small", "", it.sub || ""));
      // Det som missades förra gången ligger kvar – med orsaken
      if (it.fail) tx.append(el("small", "ib-chip-fail", `⚠ Missades förra gången: ${it.fail.why || "kunde inte läsas"}`));
      else if (offline && ibNeedsNet(it)) tx.append(el("small", "ib-chip-net", "📶 Väntar på nät"));
      const x = el("button", "ib-chip-x", "✕"); x.type = "button"; x.setAttribute("aria-label", `Ta bort ${it.label}`);
      x.onclick = () => { c.classList.add("out"); setTimeout(() => { ibRemove(y => y.id === it.id); ibDrawTray(); ibDrawGrid(); ibHomeIcon(); }, animOn() ? 220 : 0); };
      c.append(tx, x);
      list.append(c);
    });
    tray.append(list);
    const clear = el("button", "ib-clear", "Töm korgen"); clear.type = "button";
    clear.onclick = () => { ibRemove(() => true); ibDrawTray(); ibDrawGrid(); ibHomeIcon(); };
    tray.append(clear);
    if (IB.items.some(ibNeedsNet)) tray.append(ktLeftNote("import"));
    if (!IB.queued) tray.append(ibGuideEl(false));
  }
  bar.replaceChildren();
  const go = el("button", "ib-go"); go.type = "button";
  go.disabled = !IB.items.length;
  go.innerHTML = `<span class="ib-go-ic"><svg viewBox="0 0 24 24"><path d="M12 2l2.2 6.8L21 11l-6.8 2.2L12 20l-2.2-6.8L3 11l6.8-2.2z"/></svg></span>`;
  const gt = el("span", "ib-go-tx");
  const waiting = IB.queued && !navigator.onLine;
  gt.append(el("b", "", waiting ? "Väntar på nät…" : ibMath() ? "Gör uppgifter av allt" : "Gör kort av allt"),
    el("small", "", IB.items.length ? (waiting ? "Startar av sig själv när du är online" : ibMath() ? `${IB.items.length} ${IB.items.length === 1 ? "sak" : "saker"} → övningsuppgifter` : `${IB.items.length} ${IB.items.length === 1 ? "sak" : "saker"} · blir ungefär ${t.est} kort`) : "Lägg något i korgen först"));
  go.append(gt);
  go.classList.toggle("ready", !!IB.items.length && !waiting);
  go.classList.toggle("waiting", waiting);
  bar.classList.toggle("sticky", !!IB.items.length);
  go.onclick = () => {
    if (!IB.items.length) return;
    if (waiting) { toast("⏳ Korgen väntar på nätet – den startar av sig själv när du är online"); return; }
    ibGo();
  };
  bar.append(go);
}
// Ett material flyger från knappen ner i korgen
function ibFly(fromEl, icon, n = 1) {
  const tray = view.querySelector(".ib-tray");
  if (!tray || !fromEl?.getBoundingClientRect) return;
  const a = fromEl.getBoundingClientRect(), b = tray.getBoundingClientRect();
  const f = el("div", "ib-fly", icon || "✨");
  if (n > 1) f.append(el("small", "", "×" + n));
  document.body.append(f);
  const x0 = a.left + a.width / 2 - 24, y0 = a.top + a.height / 2 - 24, x1 = b.left + b.width / 2 - 24, y1 = Math.min(innerHeight - 60, b.top + 30);
  f.animate([
    { transform: `translate(${x0}px, ${y0}px) scale(.6)`, opacity: 0 },
    { transform: `translate(${(x0 + x1) / 2}px, ${Math.min(y0, y1) - 80}px) scale(1.25) rotate(-12deg)`, opacity: 1, offset: .45 },
    { transform: `translate(${x1}px, ${y1}px) scale(.5) rotate(8deg)`, opacity: .2 }
  ], { duration: 650, easing: "cubic-bezier(.4,.1,.3,1)" }).onfinish = () => { f.remove(); playClass(tray, "ib-gulp"); };
}

// ---------- Panelen för varje sätt (glider upp, frostat bakom) ----------
function ibSheet(s, { body, okLabel, ready, onOk, note }) {
  document.querySelectorAll(".ib-sheet-bg").forEach(x => x.remove());
  const bg = el("div", "ib-sheet-bg"), sh = el("div", "ib-sheet");
  sh.style.setProperty("--a", s.a); sh.style.setProperty("--b", s.b);
  sh.setAttribute("role", "dialog"); sh.setAttribute("aria-label", s.name);
  const head = el("div", "ib-sheet-h"), back = el("button", "ib-sheet-back", "‹ Alla sätt"); back.type = "button";
  const ttl = el("div", "ib-sheet-t"); ttl.append(el("span", "ib-sheet-ic", s.icon), el("b", "", s.name));
  head.append(back, ttl);
  const foot = el("div", "ib-sheet-f"), ok = el("button", "ib-sheet-ok"); ok.type = "button";
  foot.append(ok);
  if (note) foot.prepend(el("small", "ib-sheet-note", note));
  const bodyWrap = el("div", "ib-sheet-b"); bodyWrap.append(body);
  sh.append(head, bodyWrap, foot);
  bg.append(sh);
  document.body.append(bg);
  document.body.classList.add("ib-sheet-open");
  requestAnimationFrame(() => bg.classList.add("show"));
  const close = () => {
    bg.classList.remove("show"); bg.classList.add("hide");
    document.body.classList.remove("ib-sheet-open");
    document.removeEventListener("keydown", key);
    setTimeout(() => bg.remove(), animOn() ? 320 : 0);
  };
  const refresh = () => { const r = ready(); ok.disabled = !r; ok.classList.toggle("ready", !!r); ok.textContent = okLabel(); };
  const key = e => { if (e.key === "Escape") close(); };
  document.addEventListener("keydown", key);
  back.onclick = close;
  bg.onclick = e => { if (e.target === bg) close(); };
  ok.onclick = async () => {
    if (ok.disabled) return;
    ok.disabled = true; ok.classList.add("busy");
    try { const items = await onOk(); if (items && items.length) { close(); setTimeout(() => ibAdd(items, ok.isConnected ? ok : view.querySelector(".ib-tray")), 10); return; } }
    catch (e) { toast("⚠ " + (e.message || e)); }
    ok.classList.remove("busy"); refresh();
  };
  refresh();
  return { refresh, close, sh };
}
function ibField(label, input, hint) {
  const f = el("label", "ib-field");
  f.append(el("span", "ib-lab", label), input);
  if (hint) f.append(el("small", "muted", hint));
  return f;
}
function ibCheckRow(title, sub, on, onChange) {
  const r = el("label", "ib-row" + (on ? " on" : ""));
  const cb = el("input"); cb.type = "checkbox"; cb.checked = on;
  const ck = el("span", "ib-ck"); ck.innerHTML = `<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>`;
  const tx = el("span", "ib-row-tx"); tx.append(el("b", "", title)); if (sub) tx.append(el("small", "", sub));
  cb.onchange = () => { r.classList.toggle("on", cb.checked); if (cb.checked) playClass(r, "ob-pop"); onChange(cb.checked); };
  r.append(cb, ck, tx);
  return r;
}

const IB_SHEET = {
  foto(s, from) {
    const shots = [], body = el("div", "ib-foto");
    const left = () => IB_MAX.img - ibTotals().img - shots.length;
    const btns = el("div", "ib-two");
    const cam = el("button", "ib-big", "📷 Ta en bild"), pick = el("button", "ib-big", "🖼️ Välj bilder");
    cam.type = pick.type = "button";
    const inCam = el("input"); inCam.type = "file"; inCam.accept = "image/*"; inCam.setAttribute("capture", "environment"); inCam.hidden = true;
    const inPick = el("input"); inPick.type = "file"; inPick.accept = "image/*"; inPick.multiple = true; inPick.hidden = true;
    btns.append(cam, pick);
    const thumbs = el("div", "ib-thumbs"), info = el("small", "muted ib-info");
    body.append(btns, inCam, inPick, thumbs, info);
    const draw = () => {
      thumbs.replaceChildren();
      shots.forEach((it, i) => {
        const t = el("div", "ib-thumb"); t.style.backgroundImage = `url("${it.data}")`; t.style.setProperty("--i", i);
        const x = el("button", "ib-thumb-x", "✕"); x.type = "button"; x.onclick = () => { shots.splice(i, 1); draw(); };
        t.append(x, el("span", "", String(i + 1)));
        thumbs.append(t);
      });
      info.textContent = `Du kan lägga till ${Math.max(0, left())} bilder till. Varje bild läses för sig, räknas och kontrolleras.`;
      sheet.refresh();
    };
    const add = async files => {
      for (const f of [...files]) {
        if (left() <= 0) { toast(`Högst ${IB_MAX.img} bilder åt gången`); break; }
        try { shots.push(await photoItem(f)); } catch (e) { toast("⚠ " + e.message); }
      }
      draw();
    };
    cam.onclick = () => inCam.click(); pick.onclick = () => inPick.click();
    inCam.onchange = e => { add(e.target.files); e.target.value = ""; };
    inPick.onchange = e => { add(e.target.files); e.target.value = ""; };
    const sheet = ibSheet(s, { body, ready: () => shots.length > 0, okLabel: () => shots.length ? `Lägg i korgen (${shots.length} ${shots.length === 1 ? "bild" : "bilder"})` : "Välj eller ta en bild",
      onOk: () => shots.map((it, i) => ({ kind: "img", src: "foto", icon: "📷", label: `Bild ${ibTotals().img + i + 1}`, sub: "Foto", data: { it } })) });
    draw();
  },
  pdf(s) {
    const pdfs = [], body = el("div");
    const pick = el("button", "ib-big wide", "📄 Välj PDF:er"); pick.type = "button";
    const inp = el("input"); inp.type = "file"; inp.accept = "application/pdf,.pdf"; inp.multiple = true; inp.hidden = true;
    const list = el("div", "ib-list"), info = el("small", "muted ib-info");
    body.append(pick, inp, list, info);
    const left = () => IB_MAX.pdf - ibTotals().pdf - pdfs.length;
    const draw = () => {
      list.replaceChildren();
      pdfs.forEach((it, i) => {
        const r = el("div", "ib-file"); r.style.setProperty("--i", i);
        r.append(el("span", "ib-file-ic pdf", "PDF"), el("b", "", it.name || "PDF"), el("small", "", ibFmtSize(it.size || 0)));
        const x = el("button", "ib-chip-x", "✕"); x.type = "button"; x.onclick = () => { pdfs.splice(i, 1); draw(); };
        r.append(x); list.append(r);
      });
      info.textContent = `Högst ${IB_MAX.pdfMB} MB per PDF och ${IB_MAX.pdf} PDF:er åt gången (${Math.max(0, left())} kvar). Långa PDF:er tar någon minut.`;
      sheet.refresh();
    };
    pick.onclick = () => inp.click();
    inp.onchange = async e => {
      for (const f of [...e.target.files]) {
        if (left() <= 0) { toast(`Högst ${IB_MAX.pdf} PDF:er åt gången`); break; }
        try { pdfs.push(await photoItem(f)); } catch (er) { toast("⚠ " + er.message); }
      }
      e.target.value = ""; draw();
    };
    const sheet = ibSheet(s, { body, ready: () => pdfs.length > 0, okLabel: () => pdfs.length ? `Lägg i korgen (${pdfs.length} PDF)` : "Välj en PDF",
      onOk: () => pdfs.map(it => ({ kind: "pdf", src: "pdf", icon: "📄", label: it.name || "PDF", sub: ibFmtSize(it.size || 0), data: { it } })) });
    draw();
  },
  text(s) {
    const body = el("div");
    const ta = el("textarea", "ib-ta"); ta.rows = 10; ta.maxLength = IB_MAX.text;
    ta.placeholder = isLanguage() ? "Klistra in en ordlista (t.ex. ”la casa – huset”, en per rad) eller en text – appen ser själv vilket det är." : "Klistra in begrepp med förklaringar, eller en text – appen ser själv vilket det är.";
    const row = el("div", "ib-ta-row"), hint = el("span", "ib-hint"), cnt = el("small", "muted");
    const paste = el("button", "ib-mini", "📋 Klistra in"); paste.type = "button";
    row.append(hint, cnt, paste);
    body.append(ta, row);
    let tm = 0;
    const upd = () => {
      cnt.textContent = `${ta.value.length.toLocaleString("sv-SE")} / ${IB_MAX.text.toLocaleString("sv-SE")}`;
      clearTimeout(tm);
      tm = setTimeout(() => {
        const t = ta.value.trim();
        hint.className = "ib-hint";
        if (!t) { hint.textContent = ""; return; }
        const k = ibTextKind(t);
        // (1) Appen väljer själv hur texten ska läsas – och visar det diskret
        hint.textContent = k.kind === "list" ? `📋 Ordlista – ${k.n} rader läses in rad för rad` : k.kind === "lines" ? `📋 Ordlista utan avgränsare – AI:n tar med varje rad` : `📝 Löptext – AI:n plockar ut orden som är värda att kunna`;
        hint.classList.add("in", k.kind);
        sheet.refresh();
      }, 250);
      sheet.refresh();
    };
    ta.oninput = upd;
    paste.onclick = async () => { try { const t = await navigator.clipboard.readText(); if (t) { ta.value = (ta.value ? ta.value + "\n" : "") + t; upd(); } } catch { toast("Tryck och håll i rutan och välj Klistra in"); } };
    const sheet = ibSheet(s, { body, ready: () => ta.value.trim().length >= 2, okLabel: () => ta.value.trim() ? "Lägg i korgen" : "Klistra in något först",
      onOk: () => { const text = ta.value.trim().slice(0, IB_MAX.text); return [{ kind: "text", src: "text", icon: "📋", label: `Text ${IB.items.filter(x => x.src === "text").length + 1}`, sub: ibTextKindLabel(text), data: { text } }]; } });
    setTimeout(() => { if (matchMedia("(pointer:fine)").matches) ta.focus(); }, 300);
    upd();
  },
  pres(s) { IB_SHEET.fil(s, null, true); },
  fil(s, from, pres) {
    const got = [], body = el("div");
    const drop = el("label", "ib-drop" + (pres ? " pres" : ""));
    const inp = el("input"); inp.type = "file"; inp.multiple = true; inp.hidden = true;
    const PRES = ".pptx,.odp,.ppt,.key,application/vnd.openxmlformats-officedocument.presentationml.presentation,application/vnd.oasis.opendocument.presentation";
    inp.accept = pres ? PRES + ",.pdf,application/pdf" : ".txt,.csv,.tsv,.md,.docx,.xlsx,.pptx,.odp,text/plain,text/csv,application/pdf,.pdf,image/*";
    if (pres) drop.append(inp, el("span", "ib-drop-ic", "🖥️"), el("b", "", "Välj presentationer eller dra hit dem"), el("small", "", "PowerPoint (.pptx) · Google Presentationer · PDF – blanda hur du vill"));
    else drop.append(inp, el("span", "ib-drop-ic", "📁"), el("b", "", "Välj filer eller dra hit dem"), el("small", "", "Word (.docx) · Excel (.xlsx) · PowerPoint (.pptx) · CSV · Quizlet- och Anki-export (.txt) · PDF · bilder"));
    const list = el("div", "ib-list");
    body.append(drop, list);
    if (pres) {
      const tip = el("details", "ib-gtip");
      tip.append(el("summary", "", "Har du en Google-presentation?"), el("p", "", "Öppna den och välj Arkiv → Ladda ned → Microsoft PowerPoint (.pptx) eller PDF. Lägg sedan in filen här."));
      body.append(tip);
    }
    const draw = () => {
      list.replaceChildren();
      got.forEach((g, i) => {
        const r = el("div", "ib-file" + (g.err ? " err" : g.item ? "" : " busy")); r.style.setProperty("--i", i);
        r.append(el("span", "ib-file-ic", g.item?.icon || (g.err ? "⚠" : "⏳")), el("b", "", g.name), el("small", "", g.err ? g.err : g.item ? g.item.sub : "Läser…"));
        const x = el("button", "ib-chip-x", "✕"); x.type = "button"; x.onclick = () => { got.splice(i, 1); draw(); };
        r.append(x); list.append(r);
      });
      sheet.refresh();
    };
    const add = async files => {
      for (const f of [...files]) {
        const g = { name: f.name || "Fil" };
        got.push(g); draw();
        try {
          g.item = await ibReadFile(f);
          if (pres) {
            if (!["text", "pdf"].includes(g.item.kind)) throw new Error("Det här är ingen presentation – använd Foto eller Fil");
            g.item.src = "pres"; g.item.icon = "🖥️";
            if (g.item.kind === "pdf") g.item.sub = `Presentation (PDF) · ${g.item.sub}`;
          }
        } catch (e) { g.item = null; g.err = e.message || String(e); }
        draw();
      }
    };
    inp.onchange = e => { add(e.target.files); e.target.value = ""; };
    drop.addEventListener("dragover", e => { e.preventDefault(); drop.classList.add("over"); });
    drop.addEventListener("dragleave", () => drop.classList.remove("over"));
    drop.addEventListener("drop", e => { e.preventDefault(); e.stopPropagation(); drop.classList.remove("over"); add(e.dataTransfer.files); });
    const ok = () => got.filter(g => g.item);
    const sheet = ibSheet(s, { body, ready: () => ok().length > 0, okLabel: () => ok().length ? `Lägg i korgen (${ok().length} ${ok().length === 1 ? "fil" : "filer"})` : "Välj en fil",
      onOk: () => ok().map(g => g.item) });
    draw();
  },
  bok(s) {
    const lang = isLanguage(), maxN = lang ? 100 : 50, body = el("div", "ib-form");
    const st = load(lsKey("bookForm"), null) || {};
    const dl = el("datalist"); dl.id = "ibBooks";
    (typeof bkBooks === "function" ? bkBooks() : []).forEach(b => { const o = document.createElement("option"); o.value = b; dl.append(o); });
    const inBook = el("input", "ib-in"); inBook.placeholder = "Bokens namn"; inBook.setAttribute("list", "ibBooks"); inBook.value = st.book || "";
    const inChap = el("input", "ib-in"); inChap.placeholder = "t.ex. 4  eller  Kapitel 4: En el restaurante";
    const inTheme = el("input", "ib-in"); inTheme.placeholder = lang ? "t.ex. mat och restaurang (valfritt)" : "t.ex. marknadsföring (valfritt)";
    const rng = el("input", "ib-rng"); rng.type = "range"; rng.min = 10; rng.max = maxN; rng.step = 5; rng.value = lang ? 30 : 15;
    const nv = el("b", "ib-nv");
    const upd = () => { nv.textContent = rng.value; rng.style.setProperty("--p", (100 * (rng.value - 10) / (maxN - 10)) + "%"); sheet.refresh(); };
    const nRow = el("div", "ib-n"); nRow.append(el("span", "ib-lab", lang ? "Antal glosor" : "Antal begrepp"), nv, rng);
    body.append(dl, ibField("📘 Bok", inBook), ibField("🔖 Kapitel", inChap), ibField("💡 Vad handlar kapitlet om?", inTheme, "Hjälper mycket om AI:n inte känner till boken"), nRow);
    [inBook, inChap, inTheme].forEach(x => x.addEventListener("input", () => sheet.refresh()));
    rng.oninput = upd;
    const filled = () => !!(inBook.value.trim() || inChap.value.trim() || inTheme.value.trim());
    const sheet = ibSheet(s, { body, ready: filled, okLabel: () => filled() ? `Lägg i korgen (${rng.value} ${lang ? "glosor" : "begrepp"})` : "Skriv bok och kapitel",
      note: "AI:n kan inte se boken – den säger om den känner igen den, annars bygger listan på kapitlets tema.",
      onOk: () => {
        const d = { book: inBook.value.trim(), chap: inChap.value.trim(), theme: inTheme.value.trim(), n: Number(rng.value) };
        save(lsKey("bookForm"), { ...st, book: d.book, n: d.n });
        const name = [d.book, typeof bkChapLabel === "function" ? bkChapLabel(d.chap) : d.chap].filter(Boolean).join(" – ") || d.theme;
        return [{ kind: "book", src: "bok", icon: "📘", label: name, sub: `≈ ${d.n} ${lang ? "glosor" : "begrepp"}`, data: d }];
      } });
    upd();
  },
  topp(s) {
    const body = el("div", "ib-form");
    const have = cards.filter(c => c.top).length, left = 1000 - have;
    const rng = el("input", "ib-rng"); rng.type = "range"; rng.min = 10; rng.max = Math.max(10, left); rng.step = 10; rng.value = Math.min(100, Math.max(10, left));
    const nv = el("b", "ib-nv"), prev = el("div", "ib-wprev");
    const nRow = el("div", "ib-n"); nRow.append(el("span", "ib-lab", "Antal ord"), nv, rng);
    body.append(el("p", "muted", have ? `Du har redan ${have} av de 1000 vanligaste orden. De som saknas läggs till i ordning – bara ordet, utan artikel.` : "De vanligaste orden först – det du har mest nytta av som ny. Bara ordet, utan artikel."), nRow, prev);
    let list = null;
    const upd = () => {
      nv.textContent = rng.value; rng.style.setProperty("--p", (100 * (rng.value - 10) / Math.max(1, rng.max - 10)) + "%");
      if (list) {
        prev.replaceChildren();
        ibTopPick(list, Number(rng.value)).slice(0, 8).forEach((w, i) => { const c = el("span", "ib-wchip"); c.style.setProperty("--i", i); c.append(el("b", "", w.w), document.createTextNode(" " + w.sv)); prev.append(c); });
      }
      sheet.refresh();
    };
    rng.oninput = upd;
    topLoad(cfg().lang).then(l => { list = l; upd(); }).catch(() => { prev.textContent = "Ordlistan gick inte att hämta just nu."; });
    const sheet = ibSheet(s, { body, ready: () => left > 0, okLabel: () => left > 0 ? `Lägg i korgen (${rng.value} ord)` : "Du har redan alla 1000",
      onOk: () => [{ kind: "top", src: "topp", icon: "📚", label: `Topp 1000`, sub: `${rng.value} ord`, data: { n: Number(rng.value) } }] });
    upd();
  },
  notes(s) {
    const tabs = ibNoteTabs(), picked = new Set(), body = el("div", "ib-list");
    tabs.forEach((t, i) => {
      const r = ibCheckRow(`${t.name} · ${t.where}`, t.text.slice(0, 90).replace(/\s+/g, " ") + (t.text.length > 90 ? "…" : ""), false, on => { if (on) picked.add(t.key); else picked.delete(t.key); sheet.refresh(); });
      r.style.setProperty("--i", i);
      body.append(r);
    });
    const sheet = ibSheet(s, { body, ready: () => picked.size > 0, okLabel: () => picked.size ? `Lägg i korgen (${picked.size} ${picked.size === 1 ? "flik" : "flikar"})` : "Välj anteckningar",
      onOk: () => tabs.filter(t => picked.has(t.key)).map(t => ({ kind: "text", src: "notes", icon: "🗒️", label: t.name, sub: ibTextKindLabel(t.text), data: t.text.length > IB_MAX.text ? { text: ibCut(t.text, t.name), lost: true } : { text: t.text } })) });
  },
  lekar(s) {
    const picked = new Set(), body = el("div", "ib-list");
    BUILTIN_DECKS.forEach((d, i) => {
      const n = visibleWords(d).length;
      const r = ibCheckRow(d.name, `${n} glosor`, false, on => { if (on) picked.add(d.id); else picked.delete(d.id); sheet.refresh(); });
      r.style.setProperty("--i", i); body.append(r);
    });
    const sheet = ibSheet(s, { body, ready: () => picked.size > 0, okLabel: () => picked.size ? `Lägg i korgen (${picked.size} ${picked.size === 1 ? "lek" : "lekar"})` : "Välj lekar",
      onOk: () => BUILTIN_DECKS.filter(d => picked.has(d.id)).map(d => ({ kind: "deck", src: "lekar", icon: "🃏", label: d.name, sub: `${visibleWords(d).length} glosor`, data: { name: d.name, words: visibleWords(d) } })) });
  },
  lank(s) {
    const body = el("div");
    const ta = el("textarea", "ib-ta"); ta.rows = 4; ta.maxLength = 4000;
    ta.placeholder = "Klistra in länkar – en per rad.\nT.ex. ett Google-dokument, en webbsida med glosor eller en PDF på nätet.";
    const row = el("div", "ib-ta-row"), paste = el("button", "ib-mini", "📋 Klistra in"); paste.type = "button";
    row.append(el("span", "ib-hint"), el("small", "muted", "Högst 5 länkar"), paste);
    const list = el("div", "ib-list");
    const tip = el("details", "ib-gtip");
    tip.append(el("summary", "", "Google-dokument och Quizlet"), el("p", "", "Google-dokument, kalkylark och presentationer: välj Dela → Alla som har länken först. Quizlet stoppar tyvärr sådana hämtningar – välj Exportera i Quizlet och använd Klistra in."));
    body.append(ta, row, list, tip);
    const links = () => [...new Set(ta.value.split(/\s+/).map(x => x.trim().replace(/[),.;]+$/, "")).filter(x => /^https?:\/\/[^\s/]+\.[^\s]+/i.test(x)))].slice(0, 5);
    const upd = () => {
      list.replaceChildren();
      links().forEach((u, i) => {
        const k = ibLinkKind(u), r = el("div", "ib-file" + (k.warn ? " warn" : ""));
        r.style.setProperty("--i", i);
        r.append(el("span", "ib-file-ic", k.icon), el("b", "", k.name), el("small", "", k.warn || ibShortUrl(u)));
        list.append(r);
      });
      sheet.refresh();
    };
    ta.oninput = upd;
    paste.onclick = async () => { try { const t = await navigator.clipboard.readText(); if (t) { ta.value = (ta.value ? ta.value + "\n" : "") + t.trim(); upd(); } } catch { toast("Tryck och håll i rutan och välj Klistra in"); } };
    const sheet = ibSheet(s, { body, ready: () => links().length > 0, okLabel: () => links().length ? `Lägg i korgen (${links().length} ${links().length === 1 ? "länk" : "länkar"})` : "Klistra in en länk",
      note: "Länken hämtas när du trycker på Gör kort av allt.",
      onOk: () => links().map(u => { const k = ibLinkKind(u); return { kind: "link", src: "lank", icon: k.icon, label: k.name, sub: ibShortUrl(u), data: { url: u } }; }) });
    setTimeout(() => { if (matchMedia("(pointer:fine)").matches) ta.focus(); }, 300);
  },
  // Skriv själv (variant B): ett kort i taget – AI:n översätter (språk) eller skriver förklaringen (ämne)
  // medan du skriver. "Skrivet nu" visar allt du skrivit, även det som redan ligger i korgen.
  skriv(s) {
    const L = sideLabels(), lang = isLanguage(), canAi = ibAiOk(), online = navigator.onLine, W = IB_WRITE;
    // Skickat men inte i korgen längre (du tog bort det där) → tillbaka som inte skickat
    W.log.forEach(e => { if (e.status === "sent" && !IB.items.some(it => it.id === e.itemId)) { e.status = "pending"; e.itemId = null; } });
    W.log = W.log.filter(e => e.status !== "done" || Date.now() - e.at < 6 * 3600e3).slice(0, 300);
    let flip = false, touched = false, fromList = false, sugFor = "", busy = false, tm = 0, reqN = 0;
    const fk = () => lang ? (flip ? "sv" : "es") : "sv", bk = () => fk() === "sv" ? "es" : "sv";
    const body = el("div", "ib-w1");
    const card = el("div", "ib-w1-card");
    const lab1 = el("span", "ib-w1-lab"), in1 = el("input", "ib-in ib-w1-front");
    in1.maxLength = 200; in1.autocomplete = "off"; in1.spellcheck = false;
    const f1 = el("label", "ib-w1-f"); f1.append(lab1, in1);
    const mid = el("div", "ib-w1-mid"), pill = el("span", "ib-w1-pill");
    mid.append(el("i"), pill, el("i"));
    let flipB = null;
    if (lang) { flipB = el("button", "ib-w1-flip", "⇄"); flipB.type = "button"; flipB.title = "Skriv på svenska i stället"; flipB.setAttribute("aria-label", "Byt vilket språk du skriver på"); mid.append(flipB); }
    const lab2 = el("span", "ib-w1-lab"), in2 = el("textarea", "ib-in ib-w1-back");
    in2.rows = lang ? 1 : 3; in2.maxLength = lang ? 200 : 600;
    const f2 = el("label", "ib-w1-f"); f2.append(lab2, in2);
    const shim = el("span", "ib-w1-shim"); f2.append(shim);
    card.append(f1, mid, f2);
    const add = el("button", "ib-w1-add"); add.type = "button"; add.append(el("span", "ib-w1-plus", "＋"), document.createTextNode(" Lägg till"));
    const tip = el("small", "ib-w1-tip", "Enter lägger till och börjar på nästa direkt");
    const logH = el("div", "ib-w1-logh"), logInfo = el("small");
    logH.append(el("b", "", "Skrivet nu"), logInfo);
    const logEl = el("div", "ib-w1-log");
    body.append(card, add, tip, logH, logEl);
    const unit = n => lang ? "ord" : "begrepp";
    const draw = () => {
      lab1.textContent = fk() === "es" ? L.es : L.sv; lab2.textContent = bk() === "es" ? L.es : L.sv;
      in1.placeholder = lang ? (fk() === "es" ? "Skriv ett ord" : "Skriv på svenska") : "Skriv ett begrepp";
      in2.placeholder = !online ? (lang ? "Fylls i när du är online" : "Skriv förklaringen – eller fyll i den sen") : !canAi && !lang ? "Skriv förklaringen" : lang ? (canAi ? "AI:n översätter…" : "Översätts med ordbok…") : "AI:n skriver en förklaring…";
      const isSug = !touched && !!in2.value.trim() && sugFor === in1.value.trim();
      card.classList.toggle("busy", busy); in2.classList.toggle("sug", isSug);
      pill.textContent = busy ? (lang ? (canAi ? "AI:n översätter…" : "Letar i ordboken…") : "AI:n skriver…")
        : isSug ? (lang ? fromList ? "📗 Från ordbanken – ändra om du vill" : (canAi ? "✨ Översatt av AI:n – ändra om du vill" : "📖 Från ordboken – ändra om du vill") : "✨ Förklaring från AI:n – ändra om du vill")
        : !online ? "📶 Offline – den tomma sidan fylls i när du är online"
        : canAi ? (lang ? "✨ AI:n översätter" : "✨ AI:n förklarar") : lang ? "📖 Ordboken översätter" : "Tom ruta? AI:n fyller i när den är kopplad";
      add.disabled = !in1.value.trim();
    };
    const suggest = async () => {
      const t = in1.value.trim();
      if (!t || touched || !online || (!canAi && !lang)) { busy = false; draw(); return; }
      const my = ++reqN;
      busy = true; draw();
      let out = ""; fromList = false;
      try {
        if (canAi) { const r = await aiCheck(fk() === "sv" ? t : "", fk() === "es" ? t : ""); out = String(r?.[bk()] || "").trim(); fromList = !!r?.known; }
        else { const r = await freeTranslate(t, fk() === "sv"); fromList = r?.by === "list"; out = String(r?.text || "").trim(); }
      } catch (e) { console.warn("Skriv själv: förslaget", e); }
      if (my !== reqN || !in2.isConnected) return;
      busy = false;
      if (!touched && in1.value.trim() === t) { sugFor = t; in2.value = out; }
      draw(); sheet.refresh();
    };
    const reset = () => { in1.value = ""; in2.value = ""; touched = false; sugFor = ""; busy = false; reqN++; clearTimeout(tm); draw(); };
    const addCard = () => {
      const front = in1.value.trim();
      if (!front) { in1.focus(); return false; }
      const back = in2.value.trim();
      W.log.unshift({ id: ++W.n, [fk()]: front, [bk()]: back, status: "pending", at: Date.now() });
      reset(); drawLog(true); sheet.refresh(); sfx("add"); ibKorgSave();
      in1.focus();
      return true;
    };
    const pairOf = e => ({ sv: e.sv || "", es: e.es || "", wid: e.id });
    const dropFromTray = e => {
      const it = IB.items.find(x => x.id === e.itemId);
      if (!it) return;
      it.data.pairs = it.data.pairs.filter(p => p.wid !== e.id);
      it.sub = `${it.data.pairs.length} ${unit(it.data.pairs.length)}`;
      if (!it.data.pairs.length) IB.items = IB.items.filter(x => x !== it);
      ibKorgSave(); ibDrawTray(); ibDrawGrid();
    };
    function drawLog(fresh) {
      logEl.replaceChildren();
      const pend = W.log.filter(e => e.status === "pending").length;
      logInfo.textContent = W.log.length ? `${W.log.length} kort · ${pend} inte skickade` : "";
      if (!W.log.length) { logEl.append(el("p", "ib-w1-empty", "Varje kort du lägger till hamnar här. Råkar du skicka in något kan du ändra eller ta bort det här efteråt.")); return; }
      W.log.slice(0, 60).forEach((e, i) => {
        const r = el("div", "ib-w1-row" + (fresh && i === 0 ? " new" : ""));
        const tx = el("div", "ib-w1-tx");
        const a = lang ? e.es : e.sv, b = lang ? e.sv : e.es;
        tx.append(el("b", "", a || "–"), el("small", b ? "" : "empty", b || "fylls i när korten görs"));
        const st = el("span", "ib-w1-st " + e.status, e.status === "pending" ? "inte skickat" : e.status === "sent" ? "i korgen" : "kort gjorda");
        r.append(tx, st);
        if (e.status !== "done") {
          const ed = el("button", "ib-w1-ic", "✎"); ed.type = "button"; ed.setAttribute("aria-label", `Ändra ${a}`);
          ed.onclick = () => {
            if (e.status === "sent") dropFromTray(e);
            W.log = W.log.filter(x => x !== e);
            flip = lang && !e.es && !!e.sv ? flip : false;
            in1.value = e[fk()] || ""; in2.value = e[bk()] || ""; touched = !!in2.value; sugFor = "";
            draw(); drawLog(); sheet.refresh(); in1.focus(); ibKorgSave();
          };
          const rm = el("button", "ib-w1-ic del", "✕"); rm.type = "button"; rm.setAttribute("aria-label", `Ta bort ${a}`);
          rm.onclick = () => {
            if (e.status === "sent") { dropFromTray(e); toast(`”${a}” är borttaget ur korgen`); }
            W.log = W.log.filter(x => x !== e);
            drawLog(); sheet.refresh(); ibKorgSave();
          };
          r.append(ed, rm);
        }
        logEl.append(r);
      });
    }
    in1.oninput = () => {
      if (!in2.value.trim() || sugFor) { touched = false; if (sugFor !== in1.value.trim()) { in2.value = ""; sugFor = ""; } }
      clearTimeout(tm); reqN++;
      busy = !!in1.value.trim() && !touched && online && (canAi || lang);
      if (busy) tm = setTimeout(suggest, 650);
      draw(); sheet.refresh();
    };
    in2.oninput = () => { touched = !!in2.value.trim(); if (touched) { reqN++; busy = false; } else sugFor = ""; draw(); };
    in1.onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); addCard(); } };
    in2.onkeydown = e => { if (e.key === "Enter" && (lang || !e.shiftKey)) { e.preventDefault(); addCard(); } };
    add.onclick = () => { if (addCard()) playClass(add, "pop"); };
    if (flipB) flipB.onclick = () => {
      flip = !flip;
      const a = in1.value, b = in2.value;
      in1.value = b; in2.value = a; touched = !!in2.value.trim(); sugFor = ""; reqN++; busy = false;
      flipB.title = flip ? "Skriv på spanska i stället" : "Skriv på svenska i stället";
      draw(); playClass(card, "pop"); in1.focus();
    };
    const pending = () => W.log.filter(e => e.status === "pending");
    const toSend = () => pending().length + (in1.value.trim() ? 1 : 0);
    const sheet = ibSheet(s, { body, ready: () => toSend() > 0,
      okLabel: () => toSend() ? `Lägg i korgen (${toSend()} ${unit(toSend())})` : (W.log.length ? "Allt ligger i korgen" : `Skriv minst ett ${lang ? "ord" : "begrepp"}`),
      onOk: () => {
        if (in1.value.trim()) addCard();
        const list = pending();
        if (!list.length) return [];
        const id = ++ibUid;
        list.forEach(e => { e.status = "sent"; e.itemId = id; });
        return [{ id, kind: "pairs", src: "skriv", icon: "✍️", label: lang ? "Egna ord" : "Egna begrepp", sub: `${list.length} ${unit(list.length)}`, data: { pairs: list.slice().reverse().map(pairOf) } }];
      } });
    draw(); drawLog();
    setTimeout(() => in1.focus(), 350);
  }
};
// Topp 1000: de första orden som du inte redan har
function ibTopPick(list, n) {
  return list.filter(w => !cards.some(c => c.top === w.n || sameText(c.es, w.w))).slice(0, n);
}

// ---------- Länkar ----------
function ibLinkKind(u) {
  let h = "", path = "";
  try { const x = new URL(u); h = x.hostname.toLowerCase(); path = x.pathname; } catch { /* trasig länk */ }
  if (h === "docs.google.com" && /^\/document\//.test(path)) return { icon: "📝", name: "Google-dokument" };
  if (h === "docs.google.com" && /^\/spreadsheets\//.test(path)) return { icon: "📊", name: "Google-kalkylark" };
  if (h === "docs.google.com" && /^\/presentation\//.test(path)) return { icon: "🖥️", name: "Google-presentation" };
  if (h === "drive.google.com") return { icon: "📁", name: "Fil i Google Drive" };
  if (/(^|\.)quizlet\.com$/.test(h)) return { icon: "⚠️", name: "Quizlet", warn: "Quizlet brukar stoppa hämtningen – exportera setet och använd Klistra in" };
  if (/\.pdf$/i.test(path)) return { icon: "📄", name: "PDF på nätet" };
  if (/\.(pptx|odp)$/i.test(path)) return { icon: "🖥️", name: "Presentation på nätet" };
  return { icon: "🌐", name: h.replace(/^www\./, "") || "Webbsida" };
}
function ibShortUrl(u) { return String(u).replace(/^https?:\/\/(www\.)?/, "").replace(/[?#].*$/, "").slice(0, 60); }
async function ibFetchLink(url) {
  const ai = aiConfig();
  try {
    return await fetchJson(ai.url.replace(/\/+$/, ""), { method: "POST", headers: aiHeaders(ai), body: JSON.stringify({ mode: "fetchurl", url }) }, 45000);
  } catch (e) {
    // En gammal worker känner inte till läget och svarar "Inget ord"
    if (/^Inget ord/.test(e?.message || "")) throw new Error("AI-workern behöver uppdateras för att hämta länkar – klistra in nya worker.js i Cloudflare");
    throw e;
  }
}

// ---------- Dela till appen (Android och Chromebook) ----------
// Det du delar från en annan app skickas av service workern (sw.js) till cachen "spanska-share",
// och appen öppnas med ?share=1. Då hamnar materialet i Smart import-korgen.
async function ibTakeShare() {
  if (!/[?&]share=1\b/.test(location.search) || typeof caches === "undefined") return;
  try { history.replaceState(null, "", location.pathname); } catch { /* ok */ }
  let meta = null, files = [];
  try {
    const c = await caches.open("spanska-share");
    const m = await c.match("./__share/meta");
    if (m) meta = await m.json();
    for (const f of meta?.files || []) { const r = await c.match(f.key); if (r) files.push(new File([await r.blob()], f.name || "fil", { type: f.type || "" })); }
    for (const k of await c.keys()) await c.delete(k);
  } catch (e) { console.warn("Dela till appen", e); }
  if (!meta) return;
  const items = [];
  for (const f of files) { try { items.push(await ibReadFile(f)); } catch (e) { toast(`⚠ ${f.name}: ${e.message || e}`); } }
  const text = String(meta.text || "").trim(), url = String(meta.url || "").trim();
  const urls = [url, ...(text.match(/https?:\/\/\S+/g) || [])].filter(Boolean);
  const plain = text.replace(/https?:\/\/\S+/g, "").trim();
  if (plain.length >= 2) items.push({ kind: "text", src: "text", icon: "📋", label: meta.title ? String(meta.title).slice(0, 40) : "Delad text", sub: ibTextKindLabel(plain), data: plain.length > IB_MAX.text ? { text: ibCut(plain), lost: true } : { text: plain } });
  else for (const u of [...new Set(urls)].slice(0, 3)) { const k = ibLinkKind(u); items.push({ kind: "link", src: "lank", icon: k.icon, label: k.name, sub: ibShortUrl(u), data: { url: u } }); }
  if (!items.length) { toast("Det du delade gick inte att läsa"); return; }
  showInbox(true);
  const ok = ibAdd(items, null);
  if (ok) toast(`🧺 ${items.length === 1 ? "Det du delade ligger" : `${items.length} saker ligger`} i korgen – tryck på Gör kort av allt`);
}
setTimeout(() => ibTakeShare(), 600);

// ---------- Startsidan: en ikon längst ner (experimentell) ----------
function ibHomeIcon() {
  const home = view.querySelector("section.home");
  if (!home) return;
  home.querySelector("#ibHome")?.remove();
  if (!ibOn()) return;
  const b = el("button", "ib-home"); b.id = "ibHome"; b.type = "button";
  b.append(ibPortalEl("ib-portal xs"));
  const sub = el("small", "", ktFree() ? "🔒 Ingår i Basic" : "Lägg in allt – appen gör resten");
  const tx = el("span", "ib-home-tx"); tx.append(el("b", "", "Smart import"), sub);
  b.append(tx, el("span", "ib-beta", "Beta"));
  b.onclick = () => { playClass(b, "pop"); showInbox(); };
  home.append(b);
  // Har du saker i korgen (sparade sedan förra gången) syns det här
  ibKorgLoad().then(() => {
    if (!b.isConnected) return;
    const n = IB.items.length;
    if (!n) return;
    b.classList.add("has");
    sub.textContent = IB.queued && !navigator.onLine ? `⏳ ${n} ${n === 1 ? "sak väntar" : "saker väntar"} på nät` : `🧺 ${n} ${n === 1 ? "sak" : "saker"} i korgen – tryck för att fortsätta`;
  });
}
// Portalen: en ring som snurrar och en kärna som pulserar (används i toppen, på startsidan och när den laddar)
function ibPortalEl(cls) {
  const p = el("div", cls);
  p.innerHTML = `<i class="ib-ring"></i><i class="ib-ring2"></i><i class="ib-core"><svg viewBox="0 0 24 24"><path d="M12 2l2.2 6.8L21 11l-6.8 2.2L12 20l-2.2-6.8L3 11l6.8-2.2z"/></svg></i>`;
  return p;
}

(function ibHooks() {
  const prev = typeof klViewChange === "function" ? klViewChange : null;
  window.klViewChange = function (name) {
    if (prev) prev(name);
    if (name === "home") setTimeout(ibHomeIcon, 0);
    if (name === "settings") setTimeout(() => {
      const t = document.getElementById("ibToggle");
      if (!t || t._ib) return;
      t._ib = true; t.checked = ibOn();
      t.onchange = () => { save("app.expInbox", t.checked); toast(t.checked ? "🧪 Smart import finns längst ner på startsidan" : "Smart import är avstängd"); };
    }, 0);
  };
  // Appen kan visa startsidan innan den här filen har laddats
  setTimeout(() => { if (currentView === "home") ibHomeIcon(); }, 0);
  // Väntade korgen på nätet när appen stängdes? Då fortsätter den nu (om du är online)
  setTimeout(() => { if (ibOn()) ibOnlineAgain(); }, 2500);
  // Tips (t.ex. oregelbundna verb) syns som en liten rad på kortet i Mina kort
  if (typeof cardRow === "function") {
    const prevRow = cardRow;
    cardRow = function (c) {
      const li = prevRow.apply(this, arguments);
      if (c && c.tip && li?.querySelector) { const st = li.querySelector(".stats"); if (st && !st.querySelector(".ib-tip")) st.append(el("span", "ib-tip", "💡 " + c.tip)); }
      return li;
    };
  }
})();

// =====================================================================
//  Stegraden överst: 1 Lägg i korgen → 2 Gör kort → 3 Klart!
//  Används på Smart import-sidan och i importfönstret (inbox-run.js).
// =====================================================================
const IB_STEP_SVG = {
  korg: `<svg viewBox="0 0 24 24"><path d="M4 10h16l-1.6 8.4a2 2 0 0 1-2 1.6H7.6a2 2 0 0 1-2-1.6z"/><path d="M8 10l3-6M16 10l-3-6M9 14v3M12 14v3M15 14v3"/></svg>`,
  magi: `<svg viewBox="0 0 24 24"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z"/></svg>`,
  klar: `<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>`,
  fel: `<svg viewBox="0 0 24 24"><path d="M7 7l10 10M17 7L7 17"/></svg>`
};
function ibStepsEl(k = 0) {
  const w = el("div", "ib-steps"); w.dataset.k = -1;
  const names = [["korg", "Lägg i korgen"], ["magi", ibMath() ? "Gör uppgifter" : "Gör kort"], ["klar", "Klart!"]];
  names.forEach(([ic, name], j) => {
    if (j) { const ln = el("span", "ib-step-line"); ln.append(el("i")); w.append(ln); }
    const s = el("div", "ib-step"); s.style.setProperty("--j", j);
    const dot = el("span", "ib-step-dot");
    dot.innerHTML = `<span class="ib-step-ring"></span><span class="ib-step-ic">${IB_STEP_SVG[ic]}</span><span class="ib-step-ok">${IB_STEP_SVG.klar}</span><span class="ib-step-spark"></span>`;
    s.append(dot, el("b", "", name), el("small", "ib-step-sub", ""));
    w.append(s);
  });
  ibStepsSet(w, k);
  return w;
}
// k = steget du är på (0, 1, 2). subs = små texter under stegen. fail = steget gick inte
function ibStepsSet(w, k, { subs = [], fail = false } = {}) {
  if (!w) return;
  const prev = Number(w.dataset.k);
  w.dataset.k = k;
  const steps = [...w.querySelectorAll(".ib-step")], lines = [...w.querySelectorAll(".ib-step-line")];
  steps.forEach((s, j) => {
    const done = j < k || (k === 2 && j === 2 && !fail);
    s.classList.toggle("done", done);
    s.classList.toggle("cur", j === k && !done);
    s.classList.toggle("fail", fail && j === k);
    if (fail && j === k) s.querySelector(".ib-step-ok").innerHTML = IB_STEP_SVG.fel;
    const sub = s.querySelector(".ib-step-sub"); if (subs[j] != null) sub.textContent = subs[j];
    // Steget blev klart nyss: bock som poppar + gnistor
    if (done && prev >= 0 && (j >= prev) && animOn()) playClass(s, "ib-step-pop");
  });
  lines.forEach((ln, j) => ln.classList.toggle("on", j < k));
  if (prev >= 0 && k > prev && steps[k] && animOn()) playClass(steps[k], "ib-step-jump");
}
// Maskoten visar vägen: tom korg → peka upp mot knapparna. Något i korgen → peka ner mot Gör kort.
function ibGuideEl(empty) {
  const g = el("div", "ib-guide down" + (empty ? " top" : ""));
  const say = empty
    ? (ibMath() ? "Börja här nere! Fota uppgifterna eller välj en PDF från kapitlet – du kan blanda." : "Börja här nere! Ta ett foto, välj en PDF eller klistra in en lista – du kan blanda hur mycket du vill.")
    : (IB.items.length === 1 ? "Bra! Lägg i mer om du vill – annars trycker du på knappen här nere." : `Bra, ${IB.items.length} saker! Lägg i mer om du vill – annars trycker du på knappen här nere.`);
  const arrow = el("span", "ib-guide-arrow");
  arrow.innerHTML = `<svg viewBox="0 0 24 24"><path d="M6 14l6-6 6 6"/><path d="M6 20l6-6 6 6"/></svg>`;
  if (typeof obSay === "function") g.append(obSay(say, empty ? "think" : "happy"));
  else g.append(el("p", "", say));
  g.append(arrow);
  return g;
}
