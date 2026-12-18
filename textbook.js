"use strict";
// =====================================================================
//  📘 Från läroboken: skriv bok och kapitel – AI:n föreslår kapitlets glosor.
//  AI:n kan inte se boken, så den säger om den känner igen den. Annars bygger
//  listan på kapitlets tema och elevens nivå. Du bockar av (och kan rätta) varje
//  ord innan något läggs till – i Mina kort och, om du vill, i en ny kortlek.
//  Använder workerns vanliga chat-läge (ingen ändring i workern).
// =====================================================================
const BK_COLORS = ["#1c7ed6", "#7048e8", "#e8590c", "#0ca678", "#d6336c", "#f59f00", "#1098ad"];
function bkBooks() { return load(lsKey("books"), []) || []; }
function bkRemember(name) {
  name = String(name || "").trim();
  if (!name) return;
  save(lsKey("books"), [name, ...bkBooks().filter(b => b.toLowerCase() !== name.toLowerCase())].slice(0, 8));
}
function bkChapLabel(ch) {
  ch = String(ch || "").trim();
  return /^\d+[a-z]?$/i.test(ch) ? `kapitel ${ch}` : ch;
}
function bkHas(t) { return cards.some(c => (t.es && sameText(c.es, t.es)) || (t.sv && sameText(c.sv, t.sv))); }

async function bkAsk({ book, chap, theme, n, exclude = [] }) {
  const c = cfg(), lang = isLanguage(c), ai = aiConfig();
  const L = lang ? langInfo(c).name : "";
  const fmt = lang
    ? `{"known": true eller false, "theme": "kapitlets tema på svenska, max 6 ord", "note": "kort kommentar till eleven på svenska, max 20 ord", "words": [{"es": "ord på ${L.toLowerCase()} i ordboksform (substantiv med artikel)", "sv": "svensk översättning"}]}`
    : `{"known": true eller false, "theme": "kapitlets tema, max 6 ord", "note": "kort kommentar till eleven, max 20 ord", "words": [{"sv": "begreppet", "es": "kort förklaring på svenska, max 20 ord, utan begreppet självt"}]}`;
  const prompt = `Du hjälper en svensk gymnasieelev som ${lang ? `läser ${L.toLowerCase()}` : `pluggar ${c.name}`} att göra ${lang ? "glosor" : "begreppskort"} till ett kapitel i sin lärobok.
Bok: ${book || "okänd"}
Kapitel: ${chap || "okänt"}${theme ? `\nKapitlet handlar om: ${theme}` : ""}

Föreslå ${n} ${lang ? "glosor" : "begrepp"} som troligen finns i kapitlet, de viktigaste först.
Känner du verkligen till boken och kapitlet: använd kapitlets faktiska tema och ordförråd och sätt "known": true.
Är du osäker: gissa INTE vad som står i boken – gör en lista som passar kapitlets tema${theme ? "" : " (gissa ett vanligt tema för ett sådant kapitel)"} och gymnasienivå, och sätt "known": false.${exclude.length ? `\nTa INTE med dessa (eleven har dem redan): ${exclude.slice(0, 80).join(", ")}` : ""}
Svara BARA med JSON, ingen annan text:
${fmt}`;
  const r = await fetchJson(ai.url.replace(/\/+$/, ""), {
    method: "POST", headers: aiHeaders(ai),
    body: JSON.stringify({ mode: "chat", messages: [{ role: "user", content: prompt }], cfg: aiCfgPayload(), name: mascotName(), web: false })
  }, 90000);
  const m = String(r?.text || "").match(/\{[\s\S]*\}/);
  if (!m) throw new Error("AI:n svarade inte med en lista – försök igen");
  const j = JSON.parse(m[0]);
  const words = (Array.isArray(j.words) ? j.words : []).map(w => ({ es: String(w.es || "").trim(), sv: String(w.sv || "").trim() })).filter(w => w.es && w.sv);
  if (!words.length) throw new Error("AI:n hittade inga ord – skriv vad kapitlet handlar om och försök igen");
  return { known: j.known === true, theme: String(j.theme || "").slice(0, 60), note: String(j.note || "").slice(0, 160), words };
}

function showBook() {
  titleEl.textContent = "Från läroboken";
  goBack = showMyCards; reopen = showBook;
  render("tpl-book", "book");
  const sec = view.querySelector(".bk");
  const c = cfg(), lang = isLanguage(c), L = sideLabels(c);
  const maxN = lang ? 100 : 50, batch = lang ? 40 : 20;   // AI:n svarar med högst en sats i taget
  const st = load(lsKey("bookForm"), null) || {};
  let res = null, list = [];

  // ---------- Bok-animationen ----------
  const hero = el("div", "bk-hero");
  const book = el("div", "bk-book");
  book.innerHTML = `<div class="bk-back"></div>${"<div class=\"bk-page\"></div>".repeat(4)}<div class="bk-cover"><span class="bk-spine"></span><svg viewBox="0 0 40 40"><path d="M20 6l3.6 8.4 9.1.8-6.9 6 2.1 8.9L20 25.4l-7.9 4.7 2.1-8.9-6.9-6 9.1-.8z"/></svg></div>`;
  const glow = el("div", "bk-glow");
  hero.append(glow, book);
  for (let i = 0; i < 6; i++) { const sp = el("i", "bk-spark"); sp.style.setProperty("--i", i); hero.append(sp); }
  const head = el("div", "bk-head");
  head.append(el("h2", "", lang ? "Kapitlets glosor" : "Kapitlets begrepp"),
    el("p", "muted", `Skriv vilken bok och vilket kapitel ni läser, så föreslår ${mascotName()} ${lang ? "glosorna" : "begreppen"}. Du väljer själv vilka som läggs till.`));
  const top = el("div", "bk-top"); top.append(hero, head);

  // ---------- Formuläret ----------
  const form = el("form", "bk-form");
  form.autocomplete = "off";
  const dl = el("datalist"); dl.id = "bkBooks";
  bkBooks().forEach(b => { const o = document.createElement("option"); o.value = b; dl.append(o); });
  const field = (label, inp, hint) => { const f = el("label", "bk-field"); f.append(el("span", "bk-lab", label), inp); if (hint) f.append(el("small", "muted", hint)); return f; };
  const inBook = el("input", "bk-in"); inBook.placeholder = "Bokens namn, som det står på framsidan"; inBook.setAttribute("list", "bkBooks"); inBook.value = st.book || bkBooks()[0] || "";
  const inChap = el("input", "bk-in"); inChap.placeholder = "t.ex. 4  eller  Kapitel 4: En el restaurante"; inChap.value = st.chap || "";
  const inTheme = el("input", "bk-in"); inTheme.placeholder = lang ? "t.ex. mat och restaurang, familj, resor" : "t.ex. marknadsföring, budget, bolagsformer"; inTheme.value = st.theme || "";
  const nWrap = el("div", "bk-n"), nVal = el("b", "bk-nv"), rng = el("input", "bk-rng");
  rng.type = "range"; rng.min = 10; rng.max = maxN; rng.step = 5; rng.value = Math.min(maxN, st.n || (lang ? 30 : 15));
  const updN = () => { nVal.textContent = rng.value; rng.style.setProperty("--p", (100 * (rng.value - 10) / (maxN - 10)) + "%"); };
  rng.oninput = updN; updN();
  nWrap.append(el("span", "bk-lab", lang ? "Antal glosor" : "Antal begrepp"), nVal, rng);
  const deckRow = el("label", "bk-deck"), deckCb = el("input"), deckTx = el("span");
  deckCb.type = "checkbox"; deckCb.checked = st.deck !== false;
  const deckName = () => [inBook.value.trim(), bkChapLabel(inChap.value)].filter(Boolean).join(" – ") || "Kapitel";
  const updDeck = () => { deckTx.innerHTML = ""; deckTx.append(el("b", "", "🗂️ Lägg även i en ny kortlek"), el("small", "", `”${deckName()}” – så kan du öva bara på kapitlet`)); };
  deckRow.append(deckCb, deckTx); updDeck();
  [inBook, inChap].forEach(x => x.addEventListener("input", updDeck));
  const go = el("button", "bk-go"); go.type = "submit";
  go.innerHTML = `<svg viewBox="0 0 24 24"><path d="M12 2l2.2 6.8L21 11l-6.8 2.2L12 20l-2.2-6.8L3 11l6.8-2.2z"/></svg><span>Föreslå ${lang ? "glosor" : "begrepp"}</span>`;
  const err = el("p", "bk-err hidden");
  form.append(dl, field("📘 Bok", inBook), field("🔖 Kapitel", inChap), field("💡 Vad handlar kapitlet om? (valfritt)", inTheme, "Hjälper AI:n mycket om den inte känner till boken"), nWrap, deckRow, go, err);

  const out = el("div", "bk-out");
  sec.append(top, form, out);
  if (!aiEnabled()) { go.disabled = true; err.textContent = "AI:n är inte kopplad – logga in eller fyll i AI-koppling under ⚙"; err.classList.remove("hidden"); }

  // ---------- Laddning ----------
  let tickT = 0;
  const loading = on => {
    sec.classList.toggle("loading", on);
    go.disabled = on;
    clearInterval(tickT);
    if (!on) return;
    out.replaceChildren();
    const ld = el("div", "bk-load"), msg = el("p", "bk-load-msg");
    const msgs = [`Bläddrar till ${bkChapLabel(inChap.value) || "kapitlet"}…`, lang ? "Letar efter glosorna…" : "Letar efter begreppen…", lang ? "Översätter…" : "Skriver förklaringar…", "Sorterar viktigast först…"];
    let k = 0; msg.textContent = msgs[0];
    tickT = setInterval(() => { k = (k + 1) % msgs.length; msg.classList.remove("in"); void msg.offsetWidth; msg.textContent = msgs[k]; msg.classList.add("in"); }, 1800);
    const big = hero.cloneNode(true); big.classList.add("bk-hero-big");
    ld.append(big, msg);
    for (let i = 0; i < 6; i++) { const s = el("div", "bk-skel"); s.style.setProperty("--i", i); s.append(el("i"), el("b"), el("span")); ld.append(s); }
    out.append(ld);
    setTimeout(() => big.scrollIntoView({ behavior: animOn() ? "smooth" : "auto", block: "center" }), 60);
  };

  // ---------- Resultatet ----------
  const drawResult = () => {
    out.replaceChildren();
    const sel = () => list.filter(w => w.on);
    const ban = el("div", "bk-ban " + (res.known ? "ok" : "warn"));
    const banIc = el("span", "bk-ban-ic", res.known ? "📘" : "🧭");
    const banTx = el("div");
    banTx.append(el("b", "", res.known ? `${mascotName()} känner igen boken${res.theme ? ` – ${res.theme}` : ""}` : `Listan bygger på kapitlets tema${res.theme ? `: ${res.theme}` : ""}`),
      el("small", "", (res.note ? res.note + " " : "") + (res.known ? "AI:n kan inte se din bok – jämför med glosorna i boken innan du lägger till." : "AI:n känner inte till exakt den här boken. Vill du ha exakt bokens glosor: fota glossidan.")));
    ban.append(banIc, banTx);
    const ph = el("button", "bk-ban-btn", "📷 Fota glosorna"); ph.type = "button"; ph.onclick = () => showPhoto();
    ban.append(ph);

    const bar = el("div", "bk-bar"), cnt = el("span", "bk-cnt");
    const allB = el("button", "bk-mini", "Alla"), noneB = el("button", "bk-mini", "Inga");
    allB.type = noneB.type = "button";
    bar.append(cnt, allB, noneB);
    const ul = el("div", "bk-list");
    const head2 = el("div", "bk-row bk-rhead"); head2.append(el("span"), el("small", "", lang ? L.es : L.sv), el("small", "", lang ? L.sv : L.es));
    ul.append(head2);
    const add = el("button", "bk-add"); add.type = "button";
    const more = el("button", "bk-more", ""); more.type = "button";
    more.append(el("span", "bk-more-l", "＋ Föreslå fler"), el("span", "bk-more-s", "＋ Fler"));
    const upd = () => {
      const n = sel().length;
      cnt.innerHTML = `<b>${n}</b> av ${list.length} valda`;
      add.textContent = n ? `Lägg till ${n} ${lang ? (n === 1 ? "glosa" : "glosor") : (n === 1 ? "begrepp" : "begrepp")}` : "Välj minst ett ord";
      add.disabled = !n;
    };
    list.forEach((w, i) => {
      const row = el("div", "bk-row" + (w.on ? " on" : "") + (w.dup ? " dup" : ""));
      row.style.setProperty("--i", i);
      const ck = el("button", "bk-ck"); ck.type = "button"; ck.setAttribute("aria-label", "Välj");
      ck.innerHTML = `<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>`;
      const a = el("input", "bk-w a"), b = el("input", "bk-w b");
      const fa = lang ? "es" : "sv", fb = lang ? "sv" : "es";
      a.value = w[fa]; b.value = w[fb];
      a.oninput = () => { w[fa] = a.value.trim(); }; b.oninput = () => { w[fb] = b.value.trim(); };
      const toggle = () => { w.on = !w.on; row.classList.toggle("on", w.on); if (w.on) playClass(row, "bk-pop"); upd(); };
      ck.onclick = toggle;
      row.append(ck, a, b);
      if (w.dup) row.append(el("span", "bk-dup", "Finns redan"));
      if (lang && w.es && typeof speak === "function") { const sp = el("button", "bk-say", "🔊"); sp.type = "button"; sp.onclick = () => speak(w.es); row.append(sp); }
      ul.append(row);
    });
    allB.onclick = () => { list.forEach(w => w.on = true); ul.querySelectorAll(".bk-row:not(.bk-rhead)").forEach(r => r.classList.add("on")); upd(); };
    noneB.onclick = () => { list.forEach(w => w.on = false); ul.querySelectorAll(".bk-row").forEach(r => r.classList.remove("on")); upd(); };
    more.onclick = () => ask(true);
    add.onclick = () => commit(sel());
    const foot = el("div", "bk-foot"); foot.append(more, add);
    out.append(ban, bar, ul, foot);
    upd();
    setTimeout(() => ban.scrollIntoView({ behavior: animOn() ? "smooth" : "auto", block: "start" }), 80);
  };

  const ask = async (moreWords = false) => {
    const q = { book: inBook.value.trim(), chap: inChap.value.trim(), theme: inTheme.value.trim(), n: Number(rng.value), deck: deckCb.checked };
    if (!q.book && !q.chap && !q.theme) { err.textContent = "Skriv åtminstone bokens namn och kapitel (eller vad kapitlet handlar om)."; err.classList.remove("hidden"); playClass(form, "shake"); return; }
    err.classList.add("hidden");
    save(lsKey("bookForm"), q);
    loading(true);
    try {
      const exclude = moreWords ? list.map(w => lang ? w.es : w.sv) : [];
      const have = cards.slice(0, 60).map(c => lang ? c.es : c.sv);
      // Fler än en sats: fråga flera gånger i rad, och be om nya ord varje gång
      let r = null, left = q.n, round = 0;
      const rounds = Math.ceil(q.n / batch);
      while (left > 0 && round < rounds) {
        round++;
        if (rounds > 1) { const m = out.querySelector(".bk-load-msg"); if (m) m.dataset.part = `Del ${round} av ${rounds}`; }
        const got = await bkAsk({ ...q, n: Math.min(batch, left), exclude: [...exclude, ...(r ? r.words.map(w => lang ? w.es : w.sv) : []), ...have].filter(Boolean) });
        if (!alive(out)) return;
        if (!r) r = got;
        else { const add = got.words.filter(w => !r.words.some(x => sameText(x.es, w.es) || sameText(x.sv, w.sv))); r.words.push(...add); if (!add.length) break; }
        left = q.n - r.words.length;
      }
      if (!alive(out)) return;
      const fresh = r.words.map(w => { const d = bkHas(w); return { ...w, dup: d, on: !d }; })
        .filter(w => !list.some(x => sameText(x.es, w.es) || sameText(x.sv, w.sv)));
      list = moreWords ? [...list, ...fresh] : fresh;
      res = moreWords && res ? { ...r, known: res.known, theme: res.theme || r.theme } : r;
      loading(false);
      drawResult();
    } catch (e) {
      if (!alive(out)) return;
      loading(false);
      out.replaceChildren();
      err.textContent = "⚠ " + (e.message || e); err.classList.remove("hidden");
      if (list.length) drawResult();
    }
  };
  form.onsubmit = e => { e.preventDefault(); list = []; res = null; ask(false); };

  // ---------- Lägg till ----------
  const commit = picked => {
    picked = picked.filter(w => w.es && w.sv);
    if (!picked.length) return;
    const name = deckName();
    bkRemember(inBook.value);
    let deck = null;
    if (deckCb.checked && typeof klDecks === "function") {
      deck = { id: klNewId(), name, kind: "terms", color: BK_COLORS[klDecks().length % BK_COLORS.length], icon: "book", parent: null };
      saveKlDecks([...klDecks(), deck]);
    }
    const kl = deck ? klCards() : null;
    let n = 0;
    for (const w of picked) {
      if (bkHas(w)) continue;
      const card = newCard(w.sv, w.es);
      card.cat = typeof catForNew === "function" ? catForNew() : card.cat;
      card.check = { status: "ok", byAi: true }; card.filledBy = "book"; card.book = name;
      cards.push(card); n++;
      if (kl) kl.push({ id: klNewId(), src: card.id, deck: deck.id, sv: card.sv, es: card.es, added: Date.now(), box: 0, seen: 0, right: 0, wrong: 0, lastSeen: 0 });
    }
    // Ord som redan fanns i Mina kort läggs ändå i den nya kortleken
    if (kl) for (const w of picked) {
      const ex = cards.find(c => (sameText(c.es, w.es) || sameText(c.sv, w.sv)) && c.filledBy !== "book");
      if (ex && !kl.some(k => k.deck === deck.id && k.src === ex.id)) kl.push({ id: klNewId(), src: ex.id, deck: deck.id, sv: ex.sv, es: ex.es, added: Date.now(), box: 0, seen: 0, right: 0, wrong: 0, lastSeen: 0 });
    }
    saveCards();
    if (kl) saveKlCards(kl);
    sfx("add");
    drawDone(n, deck, picked);
  };
  const drawDone = (n, deck, picked) => {
    out.replaceChildren();
    form.classList.add("hidden");
    const d = el("div", "bk-done");
    const stack = el("div", "bk-stack");
    picked.slice(0, 7).forEach((w, i) => { const f = el("span", "bk-fly", lang ? w.es : w.sv); f.style.setProperty("--i", i); f.style.setProperty("--r", ((i * 37) % 21 - 10) + "deg"); f.style.setProperty("--x", ((i % 2 ? 1 : -1) * (14 + i * 9)) + "px"); f.style.setProperty("--y", (i * 7) + "px"); stack.append(f); });
    const ok = el("div", "bk-ok"); ok.innerHTML = `<svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="23"/><path d="M15 27l7.5 7.5L38 19"/></svg>`;
    stack.append(ok);
    d.append(stack, el("h2", "", `${n} ${lang ? (n === 1 ? "glosa" : "glosor") : "begrepp"} tillagda!`),
      el("p", "muted", deck ? `I Mina kort och i kortleken ”${deck.name}”.` : "I Mina kort."));
    const btns = el("div", "bk-done-btns");
    const prac = el("button", "bk-go", "▶ Öva på kapitlet"); prac.type = "button";
    prac.onclick = () => {
      if (deck && typeof klPracticeDeck === "function") showPracticeMenu(klPracticeDeck(deck.id));
      else showPracticeMenu(myCardsDeck(cards));
    };
    const again = el("button", "bk-more", "📘 Ett kapitel till"); again.type = "button";
    again.onclick = () => { inChap.value = ""; list = []; res = null; form.classList.remove("hidden"); out.replaceChildren(); updDeck(); inChap.focus(); };
    const mine = el("button", "bk-more", "Till Mina kort"); mine.type = "button"; mine.onclick = showMyCards;
    btns.append(prac, again, mine);
    d.append(btns);
    out.append(d);
    sec.scrollIntoView({ behavior: animOn() ? "smooth" : "auto", block: "start" });
  };
}

(function bkHooks() {
  const prev = typeof klViewChange === "function" ? klViewChange : null;
  window.klViewChange = function (name) {
    if (prev) prev(name);
    if (name === "mycards") setTimeout(() => { const b = document.getElementById("btnBook"); if (b) { b.onclick = showBook; b.classList.toggle("hidden", !aiEnabled()); } }, 0);
  };
  // Färgglad-temat: under "Lägga till ord"
  if (typeof FG_FN !== "undefined" && typeof FG_GROUPS !== "undefined") {
    FG_FN.book = { name: "Från läroboken", icon: "📘", c: "#1971c2", sh: "#11508a", d: () => "Bok och kapitel – AI:n föreslår glosorna", show: () => aiEnabled(), run: () => { reopen = showHome; showBook(); } };
    const g = FG_GROUPS.find(x => x.id === "words");
    if (g && !g.fns.includes("book")) g.fns.push("book");
  }
})();
