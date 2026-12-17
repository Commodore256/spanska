"use strict";
// =====================================================================
//  📚 De 1000 vanligaste orden (Konfig → Ändra konfig, för språk)
//  Ett reglage väljer hur många (10–1000). Ord 1 till N läggs i Mina kort i den konfigen, i ordning –
//  de vanligaste och mest användbara för en nybörjare först. Ord som redan finns hoppas över, så väljer
//  man först 350 och sedan 500 läggs bara 351–500 till. Korten får c.top = ordets nummer och märks
//  "Topp 1000 · #N" i Mina kort. Listorna ligger i top1000/<språk>.txt (ord, tab, svenska).
// =====================================================================
const TOP_LANGS = ["es", "en", "de", "fr", "it", "pt"];
const topCache = new Map();
async function topLoad(lang) {
  if (topCache.has(lang)) return topCache.get(lang);
  const r = await fetch(`top1000/${lang}.txt`);
  if (!r.ok) throw new Error("Kunde inte hämta ordlistan");
  const list = (await r.text()).split("\n").map(l => l.split("\t")).filter(p => p.length === 2 && p[0].trim()).map(([w, sv], i) => ({ n: i + 1, w: w.trim(), sv: sv.trim() }));
  topCache.set(lang, list);
  return list;
}
// Korten i en konfig (den aktiva ligger i minnet)
function topCardsOf(id) { return id === activeId ? cards : (load(keyFor(id, "cards"), []) || []); }
function topSaveCards(id, list) { if (id === activeId) saveCards(); else save(keyFor(id, "cards"), list); }
function topAdd(id, words) {
  const list = topCardsOf(id);
  const have = new Set(list.map(c => (c.es || "").trim()));
  const t0 = Date.now();
  let n = 0;
  for (const w of words) {
    if (have.has(w.w)) continue;
    const c = newCard(w.sv, w.w);
    c.check = { status: "ok", byAi: false }; c.filledBy = "list";
    c.top = w.n; c.created = t0 - w.n;   // ord 1 hamnar överst i Mina kort (nyast först)
    list.push(c); have.add(w.w); n++;
  }
  topSaveCards(id, list);
  return n;
}

let topEditId = null;
if (typeof showConfigEdit === "function") {
  const real = showConfigEdit;
  showConfigEdit = function (id) { topEditId = id || null; const r = real(id); topPanel(); return r; };
}
function topPanel() {
  const conf = configs.find(c => c.id === topEditId);
  const box = view.querySelector("#cfgLangBox");
  if (!conf || !box || view.querySelector(".top-box")) return;
  const lang = conf.lang || "es";
  if ((conf.type || "language") !== "language" || !TOP_LANGS.includes(lang)) return;
  const wrap = el("div", "top-box");
  const open = el("button", "btn top-open"); open.type = "button";
  open.innerHTML = `<span class="top-ic" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v16H5.5A1.5 1.5 0 0 1 4 18.5zM20 5.5A1.5 1.5 0 0 0 18.5 4H13v16h5.5a1.5 1.5 0 0 0 1.5-1.5z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M6.5 8h2.5M6.5 11h2.5M15 8h2.5M15 11h2.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></span><span><b>Lägg till de vanligaste orden</b><small>Upp till 1000 ${LANGS[lang]?.name.toLowerCase() || ""} ord i ordning – de mest användbara först</small></span>`;
  const panel = el("div", "top-panel hidden");
  wrap.append(open, panel);
  box.after(wrap);
  let words = null;
  open.onclick = async () => {
    if (!panel.classList.contains("hidden")) { panel.classList.add("hidden"); return; }
    panel.classList.remove("hidden");
    panel.replaceChildren(el("p", "muted", "Hämtar ordlistan …"));
    try { words = await topLoad(lang); } catch (e) { panel.replaceChildren(el("p", "bad-text", "Kunde inte hämta ordlistan. Är du ansluten till internet?")); return; }
    draw();
  };
  function draw() {
    const have = new Set(topCardsOf(conf.id).map(c => (c.es || "").trim()));
    const doneUpTo = (() => { let k = 0; while (k < words.length && have.has(words[k].w)) k++; return k; })();
    let n = Math.min(words.length, Math.max(10, Math.ceil((doneUpTo + 100) / 10) * 10));
    panel.replaceChildren();
    const head = el("div", "top-head");
    const big = el("b", "top-n");
    head.append(el("span", "", "Hur många av de vanligaste orden?"), big);
    const range = el("input", "top-range"); range.type = "range"; range.min = 10; range.max = words.length; range.step = 10; range.value = n;
    range.setAttribute("aria-label", "Antal ord");
    const ticks = el("div", "top-ticks");
    for (const t of [10, 250, 500, 750, 1000]) { const b = el("button", "chip top-tick", String(t)); b.type = "button"; b.onclick = () => { range.value = t; upd(); }; ticks.append(b); }
    const prev = el("div", "top-prev");
    const go = el("button", "btn good top-go"); go.type = "button";
    panel.append(head, range, ticks, prev, go);
    if (doneUpTo) panel.append(el("small", "muted top-done", `Du har redan ord 1–${doneUpTo}.`));
    function upd() {
      n = Number(range.value);
      big.textContent = `1–${n}`;
      range.style.setProperty("--p", ((n - 10) / (words.length - 10) * 100).toFixed(1) + "%");
      const pick = words.slice(0, n), fresh = pick.filter(w => !have.has(w.w));
      prev.replaceChildren();
      const ex = (a, cls) => { const s = el("div", "top-ex " + cls); for (const w of a) { const r = el("span", "top-w"); r.append(el("i", "", "#" + w.n), el("b", "", w.w), el("small", "", w.sv)); s.append(r); } return s; };
      prev.append(el("small", "muted", "Börjar med"), ex(pick.slice(0, 3), "first"));
      if (n > 6) prev.append(el("small", "muted", "… och slutar med"), ex(pick.slice(-3), "last"));
      go.disabled = !fresh.length;
      go.textContent = fresh.length ? `Lägg till ${fresh.length} ord i Mina kort` + (fresh.length < n ? ` (${n - fresh.length} finns redan)` : "") : "Alla de här orden finns redan";
    }
    range.oninput = upd;
    go.onclick = () => {
      const added = topAdd(conf.id, words.slice(0, Number(range.value)));
      toast(`📚 ${added} ord lades till i Mina kort${conf.id === activeId ? "" : ` i ${conf.name}`}`);
      if (typeof sfx === "function") sfx("coin", 3);
      if (typeof burst === "function") burst(go, "green", 14);
      draw();
    };
    upd();
  }
}

// Mina kort: märkning på orden från listan
if (typeof cardRow === "function") {
  const realRow = cardRow;
  cardRow = function (c) {
    const li = realRow(c);
    if (c && c.top && li && !li.querySelector(".top-tag")) {
      const t = el("small", "top-tag", `Topp 1000 · #${c.top}`);
      t.title = `Ord nummer ${c.top} av de 1000 vanligaste`;
      (li.querySelector(".cols .es") || li.querySelector(".cols") || li).append(t);
    }
    return li;
  };
}
