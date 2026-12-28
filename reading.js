"use strict";
// =====================================================================
//  📖 Läsförståelse (Öva → Läsförståelse, bara språk)
// =====================================================================
// • Färdiga texter i lasning/<språk>.json: 3 per nivå (A1, A2, B1, B2, C1) för varje språk – fungerar
//   utan AI och offline (filen sparas i appens cache första gången den öppnas).
// • "✨ Skriv en ny text": AI:n (worker-läget "readGen") skriver en ny text på vald nivå, med frågor och
//   ordlista. Sparas på enheten och synkas: lsKey("readGen") (högst 40).
// • Tryck på ett ord → översättning (textens ordlista → dina kort → topp 1000 → AI:n / lexikon)
//   och "＋ Lägg till kort". Orden du tryckt på kan läggas till alla på en gång på slutet.
// • Frågorna rättas direkt (flerval och sant/falskt). Resultatet sparas: lsKey("readDone") = { id: { s, n, at } }.
// • Nivån du valde senast: lsKey("readLevel").
// =====================================================================
const RD_LEVELS = ["A1", "A2", "B1", "B2", "C1"];
const RD_LEVEL_INFO = { A1: "Nybörjare", A2: "Grundläggande", B1: "Mellannivå", B2: "Högre mellannivå", C1: "Avancerad" };
const RD_GEN_MAX = 40;
let RD = null;   // { deck, lang, level, data, text, tapped: Map, answered, right }

if (typeof MODES !== "undefined") MODES.push({
  id: "read", icon: "📖", name: "Läsförståelse", lang: true, noDeck: true,
  desc: "Läs en text, tryck på ord du inte kan och svara på frågor",
  run: sub => showReading(sub)
});

const rdData = {};
async function rdLoad(lang) {
  if (rdData[lang]) return rdData[lang];
  const r = await fetch(`lasning/${lang}.json`);
  if (!r.ok) throw new Error("Kunde inte hämta texterna");
  const d = await r.json();
  rdData[lang] = Array.isArray(d.texts) ? d.texts : [];
  return rdData[lang];
}
function rdGenList() { const a = load(lsKey("readGen"), []); return Array.isArray(a) ? a.filter(t => t && t.text && Array.isArray(t.questions)) : []; }
function rdDoneAll() { const d = load(lsKey("readDone"), {}); return d && typeof d === "object" && !Array.isArray(d) ? d : {}; }
function rdLevel() {
  const v = load(lsKey("readLevel"), null);
  if (RD_LEVELS.includes(v)) return v;
  const d = typeof advDefaultLevel === "function" ? String(advDefaultLevel() || "") : "";
  return RD_LEVELS.includes(d) ? d : "A2";
}
// Orden i en text: bokstäver (även accenter), siffror, apostrof och bindestreck inne i ord
const RD_WORD = /[\p{L}\p{M}\p{N}]+(?:['’][\p{L}\p{M}]+)*/gu;
const rdKey = w => String(w || "").toLowerCase().normalize("NFC");

// ---------- Listan ----------
function showReading(deck) {
  if (!isLanguage()) { toast("Läsförståelse finns för språk"); return; }
  RD = { deck, lang: cfg().lang, level: rdLevel() };
  titleEl.textContent = "Läsförståelse";
  goBack = deck?.back || showHome; reopen = () => showReading(deck);
  render("tpl-read", "read");
  const v = view.querySelector(".rd-view");
  const hero = el("div", "rd-hero");
  hero.innerHTML = `<span class="rd-hero-ic"><svg viewBox="0 0 24 24"><path d="M3 5.5C5.5 4 8.5 4 12 6c3.5-2 6.5-2 9-.5V19c-2.5-1.5-5.5-1.5-9 .5-3.5-2-6.5-2-9-.5z"/><path d="M12 6v13.5"/></svg></span>`;
  const ht = el("div", "rd-hero-tx");
  ht.append(el("h2", "", "Läsförståelse"), el("p", "", `Läs en text på ${langInfo().name.toLowerCase()}, tryck på ord du inte kan och svara på frågorna.`));
  hero.append(ht);
  const lv = el("div", "rd-levels"); lv.setAttribute("role", "tablist");
  const list = el("div", "rd-list");
  v.append(hero, lv, list);
  const drawLevels = () => {
    lv.replaceChildren(...RD_LEVELS.map((l, i) => {
      const b = el("button", "rd-lv" + (l === RD.level ? " on" : "")); b.type = "button"; b.setAttribute("role", "tab");
      b.style.setProperty("--i", i);
      b.append(el("b", "", l), el("small", "", RD_LEVEL_INFO[l]));
      b.onclick = () => { if (RD.level === l) return; RD.level = l; save(lsKey("readLevel"), l); sfx("select"); drawLevels(); drawList(); };
      return b;
    }));
  };
  const drawList = async () => {
    list.replaceChildren(el("p", "rd-loading", "Hämtar texterna…"));
    let texts = [];
    try { texts = await rdLoad(RD.lang); } catch (e) { list.replaceChildren(el("p", "rd-loading", "⚠ Texterna gick inte att hämta. Är du offline? Öppna Läsförståelse en gång när du har nät, så finns de sedan även utan nät.")); }
    if (!list.isConnected) return;
    const done = rdDoneAll(), lvl = RD.level;
    const mine = rdGenList().filter(t => t.lang === RD.lang && t.level === lvl).reverse();
    const all = [...texts.filter(t => t.level === lvl), ...mine];
    list.replaceChildren();
    all.forEach((t, i) => {
      const b = el("button", "rd-card"); b.type = "button"; b.style.setProperty("--i", i);
      const d = done[t.id];
      const first = String(t.text).split(/\n/).find(x => x.trim()) || "";
      const tx = el("span", "rd-card-tx");
      tx.append(el("b", "", t.title), el("small", "", first.length > 90 ? first.slice(0, 88).trimEnd() + "…" : first));
      b.append(el("span", "rd-card-ic", t.ai ? "✨" : "📄"), tx);
      if (d) b.append(el("span", "rd-card-done" + (d.s === d.n ? " full" : ""), `✓ ${d.s}/${d.n}`));
      else b.append(el("span", "rd-card-go", "›"));
      b.onclick = () => rdOpen(t);
      list.append(b);
    });
    list.append(rdGenCard(lvl));
  };
  drawLevels(); drawList();
}
// "✨ Skriv en ny text" – AI:n skriver en text på nivån
function rdGenCard(level) {
  const box = el("div", "rd-gen");
  box.append(el("b", "rd-gen-h", `✨ Skriv en ny text på ${level}`));
  if (!aiEnabled()) { box.append(el("p", "", ktFree() ? "🔒 Nya texter skrivna av AI:n ingår i Basic. Texterna i listan är gratis." : "Koppla AI:n under ⚙ Inställningar, så kan den skriva nya texter på din nivå – om vad du vill.")); return box; }
  box.append(el("p", "", "AI:n skriver en ny text med frågor och ordlista. Den använder gärna ord du redan kan."));
  const row = el("div", "rd-gen-row");
  const inp = el("input", "rd-gen-in"); inp.type = "text"; inp.maxLength = 80;
  inp.placeholder = "Ämne (valfritt), t.ex. fotboll, en resa, ekonomi";
  const btn = el("button", "rd-gen-btn", "Skriv texten"); btn.type = "button";
  row.append(inp, btn);
  box.append(row);
  const go = async () => {
    if (!navigator.onLine) { toast("📶 Du är offline – försök igen när du har nät"); return; }
    btn.disabled = inp.disabled = true; btn.textContent = "Skriver…"; box.classList.add("busy");
    try {
      const t = await rdGenerate(level, inp.value.trim());
      toast(`✨ Ny text: ${t.title}`);
      sfx("unlock");
      if (currentView === "read") rdOpen(t);
    } catch (e) {
      toast("Kunde inte skriva texten: " + (e.message || e));
      btn.disabled = inp.disabled = false; btn.textContent = "Skriv texten"; box.classList.remove("busy");
    }
  };
  btn.onclick = go;
  inp.onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); go(); } };
  return box;
}
// Ord du kan (dina kort på konfigens språk), de du kan bäst först
function rdKnown(n = 150) {
  return cards.filter(c => c.es && c.sv).sort((a, b) => (b.box || 0) - (a.box || 0)).slice(0, n).map(c => c.es);
}
async function rdGenerate(level, topic) {
  const ai = aiConfig();
  const titles = [...(rdData[RD?.lang] || []), ...rdGenList()].map(t => t.title).slice(-40);
  const body = { mode: "readGen", cfg: aiCfgPayload(), level, topic, titles, known: rdKnown() };
  let r;
  try {
    r = await fetchJson(ai.url.replace(/\/+$/, ""), { method: "POST", headers: aiHeaders(ai), body: JSON.stringify(body) }, 90000);
  } catch (e) {
    // Gammal worker utan läget "readGen" (svarar "Inget ord"): be den vanliga chatten om samma sak
    if (!/Inget ord/i.test(e.message || "")) throw e;
    r = await rdGenViaChat(level, topic, titles);
  }
  const t = rdClean(r, level, topic);
  if (!t) throw new Error("AI:n gav ingen användbar text – försök igen");
  save(lsKey("readGen"), [...rdGenList(), t].slice(-RD_GEN_MAX));
  return t;
}
async function rdGenViaChat(level, topic, titles) {
  const ai = aiConfig(), lang = langInfo().name.toLowerCase();
  const len = { A1: "60–90", A2: "90–140", B1: "140–200", B2: "200–260", C1: "250–320" }[level] || "100–150";
  const q = `Skriv en läsförståelseuppgift på ${lang} på nivå ${level} (${len} ord)${topic ? ` om "${topic}"` : ""}, för en svensk gymnasieelev. Inte dessa titlar: ${titles.slice(-15).join(", ") || "-"}.
5 frågor på svenska (flerval med 4 alternativ, eller sant/falskt med alternativen ["Sant","Falskt"]), "answer" = index för rätt alternativ, "why" = kort förklaring. Ordlista med 15–25 svåra ord ("w" exakt som i texten, "base" = grundform, "sv" = svenska).
Svara ENDAST med JSON: {"title":"…","text":"…","questions":[{"q":"…","options":["…"],"answer":0,"why":"…"}],"glossary":[{"w":"…","base":"…","sv":"…"}]}`;
  const r = await fetchJson(ai.url.replace(/\/+$/, ""), { method: "POST", headers: aiHeaders(ai),
    body: JSON.stringify({ mode: "chat", cfg: aiCfgPayload(), web: false, name: typeof mName === "function" ? mName() : "", messages: [{ role: "user", content: q }] }) }, 90000);
  const m = String(r.text || "").match(/\{[\s\S]*\}/);
  if (!m) throw new Error("AI:n gav ingen text");
  return JSON.parse(m[0]);
}
function rdClean(r, level, topic) {
  if (!r || typeof r !== "object") return null;
  const s = (v, n) => String(v || "").trim().slice(0, n);
  const text = s(r.text, 4000);
  const questions = (Array.isArray(r.questions) ? r.questions : []).map(q => {
    const options = (Array.isArray(q?.options) ? q.options : []).map(o => s(o, 160)).filter(Boolean).slice(0, 4);
    const answer = Math.floor(Number(q?.answer));
    return { q: s(q?.q, 300), options, answer, why: s(q?.why, 300) };
  }).filter(q => q.q && q.options.length >= 2 && q.answer >= 0 && q.answer < q.options.length).slice(0, 8);
  if (!text || !questions.length) return null;
  const glossary = (Array.isArray(r.glossary) ? r.glossary : []).map(g => ({ w: s(g?.w, 60), base: s(g?.base, 60), sv: s(g?.sv, 100) })).filter(g => g.w && g.sv).slice(0, 40);
  return { id: "ai-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), ai: true, lang: cfg().lang, level, topic,
    title: s(r.title, 80) || "Ny text", text, questions, glossary, at: Date.now() };
}

// ---------- En text ----------
function rdOpen(t) {
  RD = { ...(RD || {}), text: t, tapped: new Map(), answered: 0, right: 0 };
  titleEl.textContent = "Läsförståelse";
  const deck = RD.deck;
  goBack = () => showReading(deck); reopen = () => rdOpen(t);
  render("tpl-read", "read");
  const v = view.querySelector(".rd-view");
  v.classList.add("reading");
  // Rubrik, nivå och uppläsning
  const head = el("div", "rd-head");
  const h = el("h2", "rd-title"); rdWords(h, t.title, t);
  const meta = el("div", "rd-meta");
  meta.append(el("span", "rd-chip", t.level + " · " + (RD_LEVEL_INFO[t.level] || "")));
  if (t.ai) meta.append(el("span", "rd-chip ai", "✨ Skriven av AI:n"));
  const play = el("button", "rd-play"); play.type = "button";
  const setPlay = on => { play.classList.toggle("on", on); play.textContent = on ? "⏹ Stoppa" : "🔊 Läs upp"; };
  setPlay(false);
  play.onclick = () => {
    if (play.classList.contains("on")) { try { speechSynthesis.cancel(); } catch { /* inget */ } setPlay(false); return; }
    if (!speak(t.text.replace(/\n+/g, " "), 0.85, { onend: () => setPlay(false) })) { toast("Uppläsning finns inte i den här webbläsaren"); return; }
    setPlay(true);
  };
  meta.append(play);
  head.append(h, meta);
  const tip = el("p", "rd-tip", "👆 Tryck på ett ord du inte kan – då ser du vad det betyder.");
  // Texten: varje ord går att trycka på
  const body = el("div", "rd-text");
  String(t.text).split(/\n{2,}/).forEach(par => {
    const p = el("p", "rd-p");
    par.split(/\n/).forEach((line, i) => { if (i) p.append(el("br")); rdWords(p, line, t); });
    body.append(p);
  });
  // Frågorna
  const qs = el("div", "rd-qs");
  qs.append(el("h3", "rd-qs-h", "Frågor om texten"));
  t.questions.forEach((q, i) => qs.append(rdQuestion(q, i, t)));
  const res = el("div", "rd-result hidden");
  v.append(head, tip, body, qs, res);
  RD.res = res;
}
// Delar upp en rad i ord (som går att trycka på) och mellanrum/skiljetecken
function rdWords(parent, line, t) {
  let last = 0;
  for (const m of String(line).matchAll(RD_WORD)) {
    if (m.index > last) parent.append(document.createTextNode(line.slice(last, m.index)));
    const w = el("span", "rd-w", m[0]);
    w.onclick = ev => { ev.stopPropagation(); rdTap(w, m[0], t); };
    parent.append(w);
    last = m.index + m[0].length;
  }
  if (last < line.length) parent.append(document.createTextNode(line.slice(last)));
}
// Slå upp ett ord: textens ordlista → dina kort → topp 1000 → AI:n / lexikon
function rdGloss(tok, t) {
  const k = rdKey(tok), parts = k.split(/['’]/);
  const tail = parts.length > 1 ? parts[parts.length - 1] : null;
  return (t.glossary || []).find(g => rdKey(g.w) === k) || (tail && (t.glossary || []).find(g => rdKey(g.w) === tail)) || null;
}
function rdStripArt(s) { return String(s || "").replace(/^(el|la|los|las|un|una|the|a|an|der|die|das|ein|eine|le|la|les|l'|un|une|il|lo|gli|i|o|a|os|as|um|uma)\s+/i, "").replace(/^l['’]/i, ""); }
async function rdLookup(tok, t) {
  const g = rdGloss(tok, t);
  if (g) return { base: g.base || g.w, sv: g.sv, from: "text" };
  const k = rdKey(tok);
  const c = cards.find(x => rdKey(x.es) === k || rdKey(rdStripArt(x.es)) === k);
  if (c) return { base: c.es, sv: c.sv, from: "card" };
  try {
    if (typeof topLoad === "function" && typeof TOP_LANGS !== "undefined" && TOP_LANGS.includes(RD.lang)) {
      const list = await topLoad(RD.lang);
      const w = list.find(x => rdKey(x.w) === k || rdKey(rdStripArt(x.w)) === k);
      if (w) return { base: w.w, sv: w.sv, from: "top" };
    }
  } catch { /* listan finns inte – fortsätt */ }
  const o = await ordbFill("", k, RD.lang);   // 📗 ordbanken
  if (o) return { base: o.w.w, sv: o.sv, from: "list" };
  if (!navigator.onLine) return null;
  try {
    if (aiEnabled()) {
      const r = await aiCheck("", tok);
      if (r && r.sv) return { base: r.es || tok, sv: r.sv, from: "ai" };
    }
    const f = await freeTranslate(tok, false);
    if (f && f.text) return { base: tok, sv: f.text, from: f.by };
  } catch { /* gick inte att översätta */ }
  return null;
}
function rdClosePop() { document.querySelectorAll(".rd-pop").forEach(p => p.remove()); document.querySelectorAll(".rd-w.sel").forEach(w => w.classList.remove("sel")); }
document.addEventListener("click", e => { if (!e.target.closest?.(".rd-pop, .rd-w")) rdClosePop(); });
async function rdTap(w, tok, t) {
  const was = w.classList.contains("sel");
  rdClosePop();
  if (was) return;
  w.classList.add("sel", "seen");
  sfx("tap");
  const pop = el("div", "rd-pop");
  const word = el("b", "rd-pop-w", tok);
  const sv = el("span", "rd-pop-sv", "Översätter…");
  const base = el("small", "rd-pop-base", "");
  const row = el("div", "rd-pop-row");
  const say = el("button", "rd-pop-say", "🔊"); say.type = "button"; say.title = "Lyssna";
  say.onclick = e => { e.stopPropagation(); speak(tok, 0.8); };
  const add = el("button", "rd-pop-add", "＋ Lägg till kort"); add.type = "button"; add.disabled = true;
  row.append(say, add);
  pop.append(word, base, sv, row);
  document.body.append(pop);
  rdPlace(pop, w);
  const r = await rdLookup(tok, t);
  if (!pop.isConnected) return;
  if (!r) { sv.textContent = navigator.onLine ? "Hittade ingen översättning" : "📶 Översätts när du är online"; rdPlace(pop, w); return; }
  sv.textContent = r.sv;
  if (r.base && rdKey(r.base) !== rdKey(tok)) base.textContent = "Grundform: " + r.base;
  const es = r.base || tok;
  RD.tapped.set(rdKey(es), { es, sv: r.sv });
  const drawAdd = () => {
    const has = inMyCards(es);
    add.textContent = has ? "✓ I Mina kort" : "＋ Lägg till kort";
    add.disabled = has;
  };
  drawAdd();
  add.onclick = e => {
    e.stopPropagation();
    if (addToMyCards(r.sv, es)) { toast(`📒 "${es}" finns nu i Mina kort`); playClass(add, "pop"); sfx("select"); }
    drawAdd();
  };
  rdPlace(pop, w);
}
// Bubblan under (eller över) ordet, inom skärmen
function rdPlace(pop, w) {
  const r = w.getBoundingClientRect(), pw = Math.min(280, innerWidth - 16);
  pop.style.width = pw + "px";
  const left = Math.max(8, Math.min(innerWidth - pw - 8, r.left + r.width / 2 - pw / 2));
  pop.style.left = left + "px";
  pop.style.setProperty("--ax", Math.max(14, Math.min(pw - 14, r.left + r.width / 2 - left)) + "px");
  const below = r.bottom + 10 + pop.offsetHeight < innerHeight - 8;
  pop.classList.toggle("up", !below);
  pop.style.top = (below ? r.bottom + 10 : r.top - 10 - pop.offsetHeight) + "px";
}
addEventListener("scroll", () => rdClosePop(), { passive: true, capture: true });

// ---------- Frågorna ----------
function rdQuestion(q, i, t) {
  const box = el("div", "rd-q"); box.style.setProperty("--i", i);
  box.append(el("b", "rd-q-h", `${i + 1}. ${q.q}`));
  const tf = q.options.length === 2 && q.options[0] === "Sant" && q.options[1] === "Falskt";
  // Flervalsalternativen blandas (sant/falskt står kvar i ordning)
  const order = q.options.map((_, k) => k);
  if (!tf) for (let k = order.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [order[k], order[j]] = [order[j], order[k]]; }
  const opts = el("div", "rd-opts" + (tf ? " tf" : ""));
  order.forEach(k => {
    const b = el("button", "rd-opt", q.options[k]); b.type = "button";
    b.onclick = () => {
      if (box.classList.contains("done")) return;
      box.classList.add("done");
      const ok = k === q.answer;
      b.classList.add(ok ? "ok" : "bad");
      if (!ok) opts.querySelectorAll(".rd-opt")[order.indexOf(q.answer)]?.classList.add("ok");
      opts.querySelectorAll(".rd-opt").forEach(x => { x.disabled = true; });
      sfx(ok ? "correct" : "wrong");
      if (ok) playClass(b, "pop");
      const why = el("p", "rd-why " + (ok ? "ok" : "bad"));
      why.append(el("b", "", ok ? "Rätt! " : "Inte riktigt. "), document.createTextNode(q.why || ""));
      box.append(why);
      RD.answered++; if (ok) RD.right++;
      if (RD.answered === t.questions.length) setTimeout(() => rdFinish(t), 450);
    };
    opts.append(b);
  });
  box.append(opts);
  return box;
}
function rdFinish(t) {
  const n = t.questions.length, s = RD.right, res = RD.res;
  if (!res) return;
  const prev = rdDoneAll()[t.id];
  const all = rdDoneAll();
  all[t.id] = { s: Math.max(s, prev?.s || 0), n, at: Date.now() };
  save(lsKey("readDone"), all);
  const xp = s * 2 + (s === n ? 5 : 0);
  if (xp && typeof addBonusXP === "function") addBonusXP(xp);
  if (typeof dcMarkDone === "function") dcMarkDone();
  res.classList.remove("hidden");
  res.replaceChildren();
  const big = el("div", "rd-score", `${s}/${n}`);
  res.append(big, el("h3", "", s === n ? "Alla rätt – snyggt!" : s >= n / 2 ? "Bra jobbat!" : "Läs texten en gång till – du fixar det!"));
  if (xp) res.append(el("p", "rd-xp", `+${xp} XP`));
  // Orden du tryckte på → kort
  const fresh = [...RD.tapped.values()].filter(w => !inMyCards(w.es));
  if (fresh.length) {
    const b = el("button", "rd-btn primary", `📒 Lägg till ${fresh.length} ${fresh.length === 1 ? "ord" : "ord"} du tryckte på`); b.type = "button";
    b.onclick = () => {
      const k = fresh.filter(w => addToMyCards(w.sv, w.es)).length;
      toast(k ? `📒 ${k} ord finns nu i Mina kort` : "Orden fanns redan");
      b.disabled = true; b.textContent = "✓ Tillagda i Mina kort";
    };
    res.append(b);
  }
  const row = el("div", "rd-btns");
  const again = el("button", "rd-btn", "↺ Läs igen"); again.type = "button"; again.onclick = () => rdOpen(t);
  const next = el("button", "rd-btn primary", "Fler texter ›"); next.type = "button"; next.onclick = () => showReading(RD.deck);
  row.append(again, next);
  res.append(row);
  playClass(big, "bounce-in");
  if (s === n && typeof burst === "function") setTimeout(() => burst(big, ["⭐", "✨", "📖", "🎉"], 16), 200);
  sfx(s === n ? "complete" : "select");
  res.scrollIntoView({ behavior: animOn() ? "smooth" : "auto", block: "center" });
}
