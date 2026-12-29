// =====================================================================
//  Välkomstguiden och "Rekommenderat för dig"
//  Nya konton får bara tre frågor (språk, mörkt eller ljust, vad vill du göra först) och börjar direkt.
//  Resten kommer när första övningen är klar och kan hoppas över (OB_LATER).
//  Visas en gång per konto (app.obDone synkas). Frågar hur eleven har pluggat,
//  vad målet är, vad som är svårt och hur mycket tid hen har. Valen ger poäng åt
//  övningarna; det eleven skriver med egna ord läses av AI:n (eller av enkla
//  nyckelord om AI:n inte finns). Resultatet sparas i app.obRecs och visas som
//  märken i Öva: Smart pluggande alltid, 2 "Starkt rekommenderat" och 3 "Även".
//  Allt utom knappen man ska trycka på blir frostat (spotlight) i rundturen.
// =====================================================================
const OB_LATER = "app.obLater";   // 1 = de korta frågorna är klara, resten kommer efter första övningen. 2 = visade
const OB_KEY = "app.obDone", OB_RECS = "app.obRecs", OB_ANS = "app.obAnswers";
const OB_SPECIAL = {
  smart: { name: "Smart pluggande", icon: "✨", sel: ".pm-smart", desc: "Appen väljer rätt kort och rätt övning åt dig" },
  adv: { name: "Äventyr", icon: "🗺️", desc: "Ta dig fram nivå för nivå" },
  exam: { name: "Provläge", icon: "📝", sel: "#pmExam", desc: "Testa dig som på ett riktigt prov" }
};
// Varför-text när inget svar pekade ut övningen (fyller upp listan)
const OB_DEFAULT_WHY = {
  srs: "Repetition precis när du håller på att glömma", cards: "Snabbt sätt att nöta in nya ord", mc: "Lätt att komma igång med, även när du är trött",
  adv: "Små lektioner där du låser upp nya delar", memory: "Lugnt och roligt sätt att lära sig ord", write: "Du minns bättre när du skriver själv",
  listen: "Tränar örat och stavningen samtidigt", speak: "Appen lyssnar och rättar ditt uttal", hard: "Ingen gissning – du måste verkligen kunna",
  sentence: "Du använder orden i egna meningar", verbs: "Böjningarna sitter efter några rundor", cardgame: "Blackjack och poker där glosorna är insatsen",
  phone: "Prata med en AI-person som i verkligheten", essay: "AI:n rättar din text och ger tips", exam: "AI:n skriver ett prov och sätter betyg"
};
// Grundordning när poängen är lika
const OB_BASE = { srs: .6, cards: .5, adv: .45, mc: .4, memory: .35, write: .3, listen: .25, cardgame: .2, hard: .15, sentence: .1, speak: .08, phone: .06, verbs: .05, exam: .04, essay: .03 };

// Frågorna. w = poäng per övning, r = förklaringen som visas ("Passar eftersom …"), lang = bara för språk
const OB_QS = [
  { id: "past", title: "Hur har du pluggat innan?", say: "Hur har du brukat plugga? Välj allt som stämmer.", multi: true, text: "Berätta med egna ord, t.ex. ”jag hade glosförhör varje fredag”", opts: [
    { id: "paper", label: "📝 Glosförhör på papper", w: { write: 3, cards: 2, srs: 1 }, r: "du är van vid glosförhör" },
    { id: "flash", label: "🃏 Flashcards eller Quizlet", w: { cards: 3, mc: 2, srs: 2 }, r: "du har pluggat med flashcards förut" },
    { id: "apps", label: "📱 Appar som Duolingo", w: { adv: 3, mc: 2, memory: 1 }, r: "du gillar korta lektioner i appar" },
    { id: "read", label: "📖 Läst och skrivit anteckningar", w: { sentence: 2, essay: 2, hard: 1 }, r: "du lär dig genom att skriva själv" },
    { id: "media", label: "🎬 Serier, musik och poddar", w: { listen: 3, phone: 2 }, r: "du lär dig genom att lyssna", lang: true },
    { id: "talk", label: "🗣️ Pratat med andra", w: { phone: 3, speak: 2 }, r: "du lär dig genom att prata", lang: true },
    { id: "cram", label: "⏰ Kvällen innan provet", w: { srs: 3, exam: 2 }, r: "lite varje dag fastnar bättre än allt kvällen innan" },
    { id: "little", label: "🤷 Inte så mycket alls", w: { adv: 2, memory: 2, cardgame: 1, cards: 1 }, r: "det är ett enkelt sätt att börja" }] },
  { id: "goal", title: "Vad är målet med ditt pluggande?", say: "Vad vill du uppnå? Du kan välja flera.", multi: true, text: "Skriv ditt mål, t.ex. ”jag vill kunna beställa mat i Spanien”", opts: [
    { id: "grade", label: "🏆 Högre betyg på proven", w: { exam: 3, hard: 3, srs: 1 }, r: "du vill få högre betyg" },
    { id: "speak", label: "🗣️ Kunna prata", w: { speak: 3, phone: 3 }, r: "du vill kunna prata", lang: true },
    { id: "understand", label: "👂 Förstå när andra pratar", w: { listen: 3, phone: 2 }, r: "du vill förstå talat språk", lang: true },
    { id: "write", label: "✍️ Skriva bättre", w: { essay: 3, sentence: 3, write: 1, verbs: 1 }, r: "du vill skriva bättre" },
    { id: "words", label: "📚 Kunna fler ord", w: { cards: 2, srs: 2, mc: 2, memory: 1 }, r: "du vill kunna fler ord" },
    { id: "fun", label: "🎉 Lära mig medan jag har kul", w: { cardgame: 3, memory: 3, adv: 2 }, r: "du vill ha kul medan du lär dig" },
    { id: "travel", label: "✈️ Klara mig på resa", w: { phone: 3, listen: 2, speak: 1 }, r: "du vill klara dig på resa", lang: true },
    { id: "grammar", label: "🔤 Förstå grammatiken", w: { verbs: 3, sentence: 2, hard: 1 }, r: "du vill förstå grammatiken" }] },
  { id: "hard", title: "Vad tycker du är svårast?", say: "Vad är det jobbigaste med att plugga?", multi: true, text: "Beskriv det svåraste med egna ord", opts: [
    { id: "remember", label: "🧠 Komma ihåg orden", w: { srs: 3, cards: 2, memory: 2 }, r: "det svåraste är att komma ihåg" },
    { id: "spell", label: "🔡 Stava rätt", w: { write: 3, listen: 2 }, r: "du vill bli säkrare på stavningen" },
    { id: "pron", label: "👄 Uttalet", w: { speak: 3 }, r: "uttalet känns svårt", lang: true },
    { id: "verbs", label: "🔄 Böja verb", w: { verbs: 3, sentence: 1 }, r: "verbböjningar känns svåra", lang: true },
    { id: "listen", label: "🎧 Hänga med när någon pratar", w: { listen: 3, phone: 2 }, r: "det är svårt att hänga med i talat språk", lang: true },
    { id: "focus", label: "😴 Att orka och hålla fokus", w: { cardgame: 3, memory: 2, adv: 2 }, r: "det ska kännas roligt så att du orkar" },
    { id: "nerves", label: "😰 Provnervositet", w: { exam: 3, hard: 2 }, r: "du blir lugnare om du har testat som på riktigt" }] },
  { id: "time", title: "Hur mycket tid har du per dag?", say: "Hur länge orkar du plugga en vanlig dag?", multi: false, opts: [
    { id: "t5", label: "⚡ 5 minuter", w: { srs: 2, mc: 2, memory: 1 }, r: "det går snabbt när du har lite tid" },
    { id: "t15", label: "☕ 10–15 minuter", w: { adv: 2, cards: 1, write: 1, listen: 1 }, r: "det passar ett kort pass" },
    { id: "t30", label: "📚 30 minuter eller mer", w: { essay: 2, exam: 2, phone: 2, hard: 1 }, r: "du har tid för längre övningar" }] }
];
// Nyckelord i det eleven skrev själv (används när AI:n inte svarar)
const OB_KW = [
  [/flash|quizlet|anki|kort(?!\s*stund)/i, { cards: 2, srs: 1 }],
  [/flerval|quiz|kahoot|alternativ/i, { mc: 2 }],
  [/spel|kul|rolig|duolingo|tävl|casino|poker|memory/i, { cardgame: 2, memory: 2, adv: 1 }],
  [/prat|tala|uttal|konvers|muntlig/i, { speak: 2, phone: 2 }],
  [/lyssn|förstå|hör|serie|film|podd|musik/i, { listen: 2, phone: 1 }],
  [/skriv|uppsats|text|stav|mening/i, { sentence: 2, write: 2, essay: 1 }],
  [/grammatik|verb|böj|tempus|konjug/i, { verbs: 2, sentence: 1, hard: 1 }],
  [/prov|betyg|tenta|nationell/i, { exam: 2, hard: 2, srs: 1 }],
  [/glöm|minn|komma ihåg|repet/i, { srs: 2, cards: 1 }],
  [/lite tid|stress|snabb|kort stund|buss/i, { srs: 1, mc: 1, memory: 1 }],
  [/utmaning|svår|tuff/i, { hard: 2 }],
  [/resa|semester|utland|beställ/i, { phone: 2, listen: 1 }],
  [/papper|förhör/i, { write: 2, cards: 1 }]
];
const OB_SUBJ = [
  { name: "Företagsekonomi", icon: "💼", type: "subject" }, { name: "Matematik", icon: "🧮", type: "math", course: "Matematik 1b" },
  { name: "Engelska", icon: "🇬🇧", type: "language", lang: "en" }, { name: "Svenska", icon: "📘", type: "subject" },
  { name: "Samhällskunskap", icon: "🏛️", type: "subject" }, { name: "Historia", icon: "📜", type: "subject" },
  { name: "Naturkunskap", icon: "🌿", type: "subject" }, { name: "Psykologi", icon: "🧠", type: "subject" }
];
const OB_FLAGS = { es: "🇪🇸", en: "🇬🇧", de: "🇩🇪", fr: "🇫🇷", it: "🇮🇹", pt: "🇵🇹" };

// ---------- Hjälpare ----------
function obModeInfo(id) {
  if (OB_SPECIAL[id]) return OB_SPECIAL[id];
  const m = typeof MODES !== "undefined" ? MODES.find(x => x.id === id) : null;
  return m ? { name: m.name, icon: m.icon, desc: m.desc } : null;
}
function obSel(id) { return OB_SPECIAL[id]?.sel || `.pm-mode[data-mode="${id}"]`; }
function obColor(id) {
  const c = typeof fgOrigColor === "function" ? fgOrigColor("pm:" + id) : null;
  return c || { bg: "linear-gradient(135deg,#845ef7,#5c7cfa)", c: "#7048e8", sh: "#4c2fb0" };
}
function obIsLangCfg(c) { return !!c && !!c.lang && c.type !== "subject" && c.type !== "math"; }
function obCardsOf(c) { return c.id === activeId ? cards : (load(keyFor(c.id, "cards"), []) || []); }
// Övningarna som finns för en konfig (samma regler som i Öva-menyn)
function obAvail(c = cfg()) {
  const lang = obIsLangCfg(c), math = typeof isMath === "function" && isMath(c);
  const out = [];   // Äventyr ligger på en egen sida, så det föreslås inte här
  if (aiEnabled()) out.push("exam");
  for (const m of (typeof MODES !== "undefined" ? MODES : [])) {
    if (m.lang && !lang) continue;
    if (m.show && !m.show(c)) continue;
    if (m.noMath && math) continue;
    if (m.mic && !speechRecognitionClass()) continue;
    if (m.tts && !("speechSynthesis" in window)) continue;
    if (m.ai && !aiEnabled()) continue;
    out.push(m.id);
  }
  return out;
}
function obAnimOn() { return typeof animOn === "function" ? animOn() : true; }
const obWait = ms => new Promise(r => setTimeout(r, obAnimOn() ? ms : Math.min(ms, 60)));
function obCap(s) { s = String(s || ""); return s.charAt(0).toUpperCase() + s.slice(1); }

// ---------- Poäng ----------
function obScore(ans, avail, ai) {
  const s = {}, why = {};
  const add = (id, n, reason, prio = 0) => {
    if (!avail.includes(id) || id === "smart") return;
    s[id] = (s[id] || 0) + n;
    const w = n + prio;
    if (reason && (!why[id] || w > why[id].w)) why[id] = { w, t: reason };
  };
  for (const q of OB_QS) {
    const picked = ans[q.id] || [];
    for (const o of q.opts) if (picked.includes(o.id)) for (const [id, n] of Object.entries(o.w)) add(id, n, "Passar eftersom " + o.r);
    const t = String(ans[q.id + "_t"] || "");
    if (t.trim()) for (const [re, w] of OB_KW) {
      const m = t.match(re);
      if (m) for (const [id, n] of Object.entries(w)) add(id, n, `Du skrev om ”${m[0].toLowerCase()}”`);
    }
  }
  if (ai && ai.scores) for (const [id, n] of Object.entries(ai.scores)) add(id, n * 1.5, ai.why?.[id], 10);
  for (const id of avail) if (id !== "smart") s[id] = (s[id] || 0) + (OB_BASE[id] || 0);
  const order = Object.keys(s).sort((a, b) => s[b] - s[a]);
  const strong = order.slice(0, 2), also = order.slice(2, 5);
  const whyOut = { smart: "Blandar övningar och repeterar det du håller på att glömma" };
  for (const id of [...strong, ...also]) whyOut[id] = why[id]?.t || OB_DEFAULT_WHY[id] || "";
  return { strong, also, why: whyOut, ai: !!ai };
}
// AI:n läser det eleven skrev med egna ord
async function obAskAI(ans, avail, c = cfg()) {
  const texts = OB_QS.filter(q => q.text && String(ans[q.id + "_t"] || "").trim()).map(q => `${q.title} ${String(ans[q.id + "_t"]).trim().slice(0, 400)}`);
  if (!texts.length || !aiEnabled()) return null;
  const list = avail.map(id => { const i = obModeInfo(id); return i ? `${id} – ${i.name} – ${i.desc || ""}` : ""; }).filter(Boolean).join("\n");
  const picks = OB_QS.map(q => `${q.title} ${(ans[q.id] || []).map(o => q.opts.find(x => x.id === o)?.label.replace(/^\S+\s/, "")).filter(Boolean).join(", ") || "–"}`).join("\n");
  const prompt = `Du hjälper pluggappen att välja vilka övningslägen den ska rekommendera för en elev. Svara BARA med ett JSON-objekt, ingen annan text.
Format: {"scores":{"<id>":<0-5>},"why":{"<id>":"<motivering på svenska till eleven, du-form, högst 12 ord>"}}
Ge poäng bara till de 3–6 lägen som passar bäst utifrån det eleven har skrivit med egna ord. Använd bara dessa id:
${list}

Elevens val:
${picks}

Eleven skrev med egna ord:
${texts.join("\n")}`;
  const ai = aiConfig();
  const r = await fetchJson(ai.url.replace(/\/+$/, ""), {
    method: "POST", headers: aiHeaders(ai),
    body: JSON.stringify({ mode: "chat", messages: [{ role: "user", content: prompt }], cfg: aiCfgPayload(c), name: typeof mName === "function" ? mName() : "Okto", web: false })
  }, 25000);
  const m = String(r?.text || "").match(/\{[\s\S]*\}/);
  if (!m) return null;
  const j = JSON.parse(m[0]);
  const scores = {}, why = {};
  for (const [id, n] of Object.entries(j.scores || {})) if (avail.includes(id) && Number(n) > 0) scores[id] = Math.min(5, Number(n));
  for (const [id, t] of Object.entries(j.why || {})) if (scores[id] && String(t).trim()) why[id] = obCap(String(t).trim().replace(/\s+/g, " ").slice(0, 90));
  return Object.keys(scores).length ? { scores, why } : null;
}

// =====================================================================
//  Guiden
// =====================================================================
let OB = null;
function obIsFresh() {
  return getXP() === 0 && configs.every(c => !obCardsOf(c).length);
}
function obStart(opts = {}) {
  if (OB) return;
  document.querySelectorAll(".ob-spot-wrap").forEach(x => x.remove());
  const quizOnly = !!opts.quiz, later = !!opts.later, fresh = obIsFresh(), short = fresh && !opts.full && !quizOnly && !later;
  OB = {
    fresh, quizOnly, later, short, i: 0, dir: 1,
    ans: { ...(load(OB_ANS, {}) || {}) },
    steps: short ? ["lang", "look", "first"]
      : later ? ["more", "name", "subj", "past", "goal", "hard", "time", "analyze", "result"]
      : quizOnly ? ["past", "goal", "hard", "time", "analyze", "result"]
      : ["welcome", "look", "name", "lang", "subj", "words", "past", "goal", "hard", "time", "analyze", "result"]
  };
  const bg = el("div", "ob-bg"), blobs = el("div", "ob-blobs");
  blobs.innerHTML = "<i></i><i></i><i></i><i></i>";
  const card = el("div", "ob-card");
  card.setAttribute("role", "dialog"); card.setAttribute("aria-modal", "true"); card.setAttribute("aria-label", "Välkomstguide");
  const top = el("div", "ob-top"), back = el("button", "ob-back", "‹"), prog = el("div", "ob-prog"), skip = el("button", "ob-skip", "Hoppa över");
  back.type = skip.type = "button"; back.setAttribute("aria-label", "Tillbaka");
  prog.innerHTML = "<i></i>";
  top.append(back, prog, skip);
  const stage = el("div", "ob-stage"), foot = el("div", "ob-foot"), next = el("button", "ob-next", "Fortsätt");
  next.type = "button";
  foot.append(next);
  card.append(top, stage, foot);
  bg.append(blobs, card);
  document.body.append(bg);
  document.body.classList.add("ob-open");
  requestAnimationFrame(() => bg.classList.add("show"));
  Object.assign(OB, { bg, card, stage, next, back, skip, prog });
  back.onclick = () => obGo(-1);
  skip.onclick = () => obFinish(false);
  next.onclick = () => obNext();
  OB.key = e => { if (e.key === "Escape") obFinish(false); else if (e.key === "Enter" && !e.target.matches("textarea") && !next.disabled && !next.classList.contains("hidden")) { e.preventDefault(); obNext(); } };
  document.addEventListener("keydown", OB.key);
  obShow();
}
async function obNext() {
  if (!OB || OB.busy) return;
  const s = OB.cur;
  if (s && s.commit) { OB.busy = true; OB.next.classList.add("busy"); try { await s.commit(); } catch (e) { console.warn(e); } if (!OB) return; OB.busy = false; OB.next.classList.remove("busy"); }
  if (OB) obGo(1);
}
function obGo(d) {
  if (!OB) return;
  const i = OB.i + d;
  if (i < 0 || i >= OB.steps.length) return;
  OB.i = i; OB.dir = d;
  obShow();
}
function obShow() {
  const id = OB.steps[OB.i], fn = OB_STEP[id];
  const s = fn();
  OB.cur = s;
  const total = OB.steps.filter(x => x !== "analyze" && x !== "result").length;
  OB.prog.firstChild.style.width = Math.min(100, Math.round(100 * Math.min(OB.short ? OB.i + 1 : OB.i, total) / total)) + "%";
  OB.prog.classList.toggle("done", OB.i >= total);
  OB.back.classList.toggle("hidden", OB.i === 0 || id === "analyze" || id === "result");
  OB.skip.classList.toggle("hidden", id === "analyze" || id === "result");
  OB.card.dataset.step = id;
  OB.card.querySelectorAll(".ob-foot .ob-rbtns").forEach(x => x.remove());
  const old = OB.stage.querySelector(".ob-step:not(.ob-out)");
  s.node.classList.add("ob-step", OB.dir < 0 ? "ob-in-back" : "ob-in");
  if (old) {
    old.classList.add("ob-out", OB.dir < 0 ? "ob-out-back" : "ob-out-fwd");
    setTimeout(() => old.remove(), obAnimOn() ? 420 : 0);
  }
  OB.stage.append(s.node);
  OB.stage.scrollTop = 0;
  obRefresh();
  if (s.enter) s.enter();
}
// Fortsätt-knappen: text och om den går att trycka på
function obRefresh() {
  if (!OB?.cur) return;
  const s = OB.cur, ok = s.ready ? s.ready() : true;
  OB.next.textContent = (s.label && s.label()) || "Fortsätt";
  OB.next.disabled = !ok;
  OB.next.classList.toggle("ready", ok);
  OB.next.classList.toggle("hidden", !!s.noNext);
}
// Bläckfisken med en pratbubbla där texten skrivs fram
function obSay(text, mood = "happy") {
  const w = el("div", "ob-say"), owl = typeof mascotEl === "function" ? mascotEl(mood, "ob-owl") : el("div", "ob-owl");
  const bub = el("div", "ob-bub"), t = el("span", "ob-bub-t");
  bub.append(t);
  w.append(owl, bub);
  if (!obAnimOn()) t.textContent = text;
  else {
    let k = 0;
    const tick = () => { if (!t.isConnected && k > 0) return; k = Math.min(text.length, k + 2); t.textContent = text.slice(0, k); if (k < text.length) setTimeout(tick, 16); else bub.classList.add("done"); };
    setTimeout(tick, 220);
  }
  return w;
}
// Stora knappar som man väljer
function obOpts(list, picked, multi, onChange) {
  const g = el("div", "ob-opts" + (list.length > 4 ? " two" : ""));
  list.forEach((o, i) => {
    const b = el("button", "ob-opt" + (picked.includes(o.id) ? " on" : ""));
    b.type = "button"; b.style.setProperty("--i", i);
    b.setAttribute("aria-pressed", picked.includes(o.id) ? "true" : "false");
    if (o.disabled) { b.disabled = true; b.classList.add("locked"); }
    const m = String(o.label).match(/^(\S+)\s(.*)$/);
    b.append(el("span", "ob-opt-ic", m ? m[1] : ""), el("span", "ob-opt-tx", m ? m[2] : o.label));
    if (o.sub) b.append(el("small", "ob-opt-sub", o.sub));
    const ck = el("span", "ob-ck");
    ck.innerHTML = `<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>`;
    b.append(ck);
    b.addEventListener("animationend", e => { if (e.animationName === "ob-pop-in") b.classList.add("in"); });
    b.onclick = () => {
      if (multi) { const k = picked.indexOf(o.id); if (k >= 0) picked.splice(k, 1); else picked.push(o.id); }
      else { picked.splice(0, picked.length, o.id); }
      g.querySelectorAll(".ob-opt").forEach(x => { const on = picked.includes(list[[...g.children].indexOf(x)].id); x.classList.toggle("on", on); x.setAttribute("aria-pressed", on ? "true" : "false"); });
      if (picked.includes(o.id)) playClass(b, "ob-pop");
      onChange && onChange();
      obRefresh();
    };
    g.append(b);
  });
  return g;
}
function obH(text) { return el("h2", "ob-h", text); }

// Mörkt eller ljust: två små bilder av appen. Bytet syns direkt.
function obLook() {
  const g = el("div", "ob-themes ob-looks");
  [["dark", "Mörkt", "Originalet"], ["light", "Ljust", "Ljus bakgrund"]].forEach(([id, name, d], i) => {
    const b = el("button", "ob-theme" + (currentTheme() === id ? " on" : ""));
    b.type = "button"; b.style.setProperty("--i", i); b.setAttribute("aria-pressed", currentTheme() === id);
    const pv = el("span", "ob-look " + id); pv.innerHTML = "<i class='t'></i><i class='a'></i><i class='b'></i><i class='b'></i><i class='b s'></i>";
    b.append(pv, el("b", "", name), el("small", "", d));
    b.addEventListener("animationend", e => { if (e.animationName === "ob-pop-in") b.classList.add("in"); });
    b.onclick = () => { setTheme(id); g.querySelectorAll(".ob-theme").forEach(x => { x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", x === b); }); playClass(b, "ob-pop"); };
    g.append(b);
  });
  return g;
}
// Har enheten aldrig fått frågan (guiden är redan gjord, men ljust eller mörkt är inte valt) kommer den som en liten ruta
function obLookAsk() {
  if (load("app.theme", null) || document.querySelector(".ob-look-bg")) return;
  const bg = el("div", "cdlg-bg ob-look-bg"), box = el("div", "cdlg");
  box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-label", "Mörkt eller ljust?");
  const ok = el("button", "btn good", "Klar"); ok.type = "button";
  box.append(el("h3", "", "Mörkt eller ljust?"), obLook(), el("p", "", "Du kan byta när som helst under ⚙ Inställningar."), ok);
  bg.append(box); document.body.append(bg); requestAnimationFrame(() => bg.classList.add("show"));
  ok.onclick = () => { setTheme(currentTheme()); bg.classList.remove("show"); setTimeout(() => bg.remove(), 200); };
}

// ---------- Stegen ----------
const OB_STEP = {
  welcome() {
    const n = el("div");
    const hero = el("div", "ob-hero");
    hero.append(typeof mascotEl === "function" ? mascotEl("wave", "ob-owl big") : el("div"));
    const ring = el("div", "ob-hero-ring"); hero.append(ring);
    n.append(hero, obH(OB.fresh ? `Välkommen till Studiverse! Jag är ${mName()}` : "Nytt: din egen pluggplan"),
      el("p", "ob-lead", OB.fresh
        ? "Jag hjälper dig att plugga språk och ämnen. Svara på några snabba frågor så sätter jag ihop övningarna som passar just dig."
        : "Svara på några snabba frågor om hur du pluggar, så markerar jag övningarna som passar dig bäst. Det du redan har ändras inte."));
    const feats = el("div", "ob-feats");
    [["🎯", "Personliga tips"], ["⏱️", "Tar 1 minut"], ...(aiEnabled() ? [["✨", "AI läser dina svar"]] : [])].forEach(([i, t], k) => { const f = el("span", "ob-feat", ""); f.style.setProperty("--i", k); f.append(el("b", "", i), document.createTextNode(t)); feats.append(f); });
    n.append(feats);
    return { node: n, label: () => "Kom igång" };
  },
  // Tredje frågan för nya konton: vad vill du göra först?
  first() {
    const n = el("div"), L = LANGS[cfg().lang]?.name.toLowerCase() || "språket";
    const ok = obIsLangCfg(cfg()) && typeof topLoad === "function" && typeof TOP_LANGS !== "undefined" && TOP_LANGS.includes(cfg().lang);
    const picked = [];
    n.append(obSay("Sista frågan! Vad vill du göra först?", "happy"), obH("Vad vill du göra först?"), obOpts([
      { id: "own", label: "✏️ Skriva in glosor", sub: "Från läxan eller boken" },
      ...(ok ? [{ id: "ready", label: "📚 Prova färdiga ord", sub: `De 20 vanligaste orden på ${L}` }] : [])
    ], picked, false, () => { OB.first = picked[0]; setTimeout(() => { if (OB?.short && OB.steps[OB.i] === "first" && !OB.busy) obNext(); }, obAnimOn() ? 260 : 0); }), el("p", "ob-hint", "Du kan göra båda. Det här är bara var du börjar."));
    return { node: n, noNext: true, commit: async () => {
      const what = picked[0], opt = n.querySelectorAll(".ob-opt"); if (!what) return;
      opt.forEach(b => { b.disabled = true; });
      let list = null;
      if (what === "ready") try { list = await topLoad(cfg().lang); topAdd(activeId, list.slice(0, 20)); } catch (e) { toast("Orden gick inte att hämta just nu. Skriv in ett eget så länge."); }
      save(OB_LATER, 1);
      obFinish(true);
      const words = list ? new Set(list.slice(0, 10).map(w => w.w)) : null;
      setTimeout(() => {
        if (words) runMC({ ...myCardsDeck(cards.filter(c => words.has((c.es || "").trim()))), name: "Dina första ord", all: true, back: showHome });
        else { showMyCards(); setTimeout(() => view.querySelector("#inSv")?.focus(), 80); }
      }, 60);
    } };
  },
  // Efter första övningen: resten av frågorna, om man vill
  more() {
    const n = el("div"), hero = el("div", "ob-hero");
    hero.append(typeof mascotEl === "function" ? mascotEl("celebrate", "ob-owl big") : el("div"), el("div", "ob-hero-ring"));
    n.append(hero, obH("Bra jobbat med första övningen!"), el("p", "ob-lead", "Vill du svara på några frågor om hur du pluggar? Då märker jag ut övningarna som passar dig. Det tar en minut."));
    const no = el("button", "ob-klar", "Nej tack, inte nu"); no.type = "button"; no.onclick = () => obFinish(false);
    n.append(no);
    return { node: n, label: () => "Ja, kör" };
  },
  name() {
    const n = el("div");
    const inp = el("input", "ob-input");
    inp.type = "text"; inp.maxLength = 24; inp.placeholder = "Ditt namn"; inp.autocomplete = "given-name";
    inp.value = OB.ans.name ?? (load("app.userName", "") || "");
    inp.oninput = () => { OB.ans.name = inp.value; obRefresh(); };
    n.append(obSay("Vad heter du? Då vet jag vad jag ska kalla dig.", "happy"), obH("Vad heter du?"), inp, el("p", "ob-hint", "Visas bara för dig, i appen och i namnet på säkerhetskopian."));
    return {
      node: n, enter: () => setTimeout(() => { if (matchMedia("(pointer:fine)").matches) inp.focus(); }, 380),
      label: () => inp.value.trim() ? `Hej ${inp.value.trim()}!` : "Fortsätt utan namn",
      commit: () => { const v = inp.value.trim().slice(0, 24); if (v) save("app.userName", v); }
    };
  },
  lang() {
    const n = el("div");
    const curLang = obIsLangCfg(cfg()) ? cfg().lang : (configs.find(obIsLangCfg)?.lang || "es");
    const picked = [OB.ans.lang || curLang];
    const list = Object.entries(LANGS).map(([k, L]) => ({ id: k, label: `${OB_FLAGS[k] || "🌍"} ${L.name}`, sub: L.native }));
    n.append(obSay(OB.short ? `Hej! Jag är ${mName()} och hjälper dig att plugga. Tre snabba frågor, sedan kör vi.` : "Vilket språk pluggar du? Du kan lägga till fler senare.", OB.short ? "wave" : "think"), obH("Vilket språk läser du?"), obOpts(list, picked, false, () => { OB.ans.lang = picked[0]; }));
    n.lastChild.classList.add("flags");
    return {
      node: n, ready: () => !!picked[0], commit: () => {
        const code = picked[0]; OB.ans.lang = code;
        let c = configs.find(x => obIsLangCfg(x) && x.lang === code);
        if (!c) {
          c = { id: LANGS[code].name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-") + "-" + Math.random().toString(36).slice(2, 6),
            name: LANGS[code].name, icon: OB_FLAGS[code] || "🌍", type: "language", lang: code };
          configs.push(c); saveConfigs();
        }
        if (c.id !== activeId) switchConfig(c.id);
        // En helt ny användare som valde ett annat språk: ta bort den tomma spanska standardkonfigen
        if (OB.fresh && c.id !== DEFAULT_CONFIG.id) {
          const d = configs.find(x => x.id === DEFAULT_CONFIG.id);
          if (d && !obCardsOf(d).length && configs.length > 1) { configs.splice(configs.indexOf(d), 1); saveConfigs(); if (typeof applyConfigUI === "function") applyConfigUI(); }
        }
      }
    };
  },
  subj() {
    const n = el("div");
    const has = s => configs.some(c => c.name.toLowerCase().startsWith(s.name.toLowerCase().slice(0, 6)) || (s.type === "language" && obIsLangCfg(c) && c.lang === s.lang));
    const picked = OB.ans.subj ? [...OB.ans.subj] : [];
    const list = OB_SUBJ.map(s => ({ id: s.name, label: `${s.icon} ${s.name}`, disabled: has(s), sub: has(s) ? "Finns redan" : "" }));
    n.append(obSay("Läser du fler ämnen? Jag gör en egen del för varje, så blandas inget ihop.", "happy"), obH("Vad läser du mer?"),
      obOpts(list, picked, true, () => { OB.ans.subj = [...picked]; }), el("p", "ob-hint", "Valfritt – du kan alltid lägga till fler under ☰ Ämnen."));
    return {
      node: n, label: () => picked.length ? `Lägg till ${picked.length} ${picked.length === 1 ? "ämne" : "ämnen"}` : "Hoppa över",
      commit: () => {
        for (const name of picked) {
          const s = OB_SUBJ.find(x => x.name === name);
          if (!s || has(s)) continue;
          const c = { id: name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").slice(0, 20) + "-" + Math.random().toString(36).slice(2, 6),
            name, icon: s.icon, type: s.type };
          if (s.type === "subject") { c.front = "Begrepp"; c.back = "Förklaring"; }
          if (s.type === "math") c.course = s.course;
          if (s.type === "language") c.lang = s.lang;
          configs.push(c);
        }
        saveConfigs(); if (typeof applyConfigUI === "function") applyConfigUI();
        OB.ans.subj = [];
      }
    };
  },
  words() {
    const n = el("div"), c = cfg();
    const ok = obIsLangCfg(c) && typeof topLoad === "function" && typeof TOP_LANGS !== "undefined" && TOP_LANGS.includes(c.lang);
    if (!ok) { n.append(obSay("Då hoppar vi direkt till frågorna!", "happy")); return { node: n }; }
    const have = Math.max(0, ...cards.filter(x => x.top).map(x => x.top));
    let val = OB.ans.words ?? (have ? Math.min(1000, Math.ceil((have + 50) / 50) * 50) : 100);
    const L = LANGS[c.lang].name.toLowerCase();
    n.append(obSay(have ? `Du har redan de ${have} vanligaste orden. Vill du ha fler?` : `Vill du börja med de vanligaste ${L} orden? De första är de du har mest nytta av.`, "happy"),
      obH("Startord"));
    const big = el("div", "ob-big"), num = el("b", "", ""), unit = el("span", "", "ord");
    big.append(num, unit);
    const rng = el("input", "ob-range");
    rng.type = "range"; rng.min = 0; rng.max = 1000; rng.step = 10; rng.value = val;
    const ticks = el("div", "ob-ticks");
    [0, 100, 250, 500, 1000].forEach(v => { const t = el("button", "ob-tick", String(v)); t.type = "button"; t.onclick = () => { rng.value = v; upd(); playClass(big, "ob-pop"); }; ticks.append(t); });
    const prev = el("div", "ob-wprev");
    n.append(big, rng, ticks, prev);
    let list = null;
    const upd = () => {
      val = Number(rng.value); OB.ans.words = val;
      num.textContent = val;
      rng.style.setProperty("--p", val / 10 + "%");
      if (list) {
        prev.replaceChildren();
        const show = val > have ? list.slice(have, Math.min(val, have + 8)) : [];
        show.forEach((w, i) => { const ch = el("span", "ob-wchip"); ch.style.setProperty("--i", i); ch.append(el("b", "", w.w), document.createTextNode(" " + w.sv)); prev.append(ch); });
        if (val > have + 8) prev.append(el("span", "ob-wchip more", `+ ${val - have - 8} till`));
      }
      obRefresh();
    };
    rng.oninput = upd;
    topLoad(c.lang).then(l => { list = l; upd(); }).catch(() => { prev.textContent = "Ordlistan gick inte att hämta just nu – du kan lägga till den senare under ☰ Ämnen."; });
    upd();
    return {
      node: n, label: () => val > have ? `Lägg till ${val - have} ord` : "Fortsätt utan nya ord",
      commit: async () => {
        if (val <= have) return;
        const l = list || await topLoad(c.lang);
        const added = topAdd(activeId, l.slice(0, val));
        if (added) toast(`📚 ${added} ord tillagda i Mina kort`);
      }
    };
  },
  past() { return obQuestion(OB_QS[0]); },
  goal() { return obQuestion(OB_QS[1]); },
  hard() { return obQuestion(OB_QS[2]); },
  time() { return obQuestion(OB_QS[3]); },
  look() {
    const n = el("div");
    n.append(obSay("Hur vill du att appen ska se ut?", "happy"), obH("Mörkt eller ljust?"), obLook(), el("p", "ob-hint", "Du kan byta när som helst under ⚙ Inställningar → Utseende."));
    return { node: n, commit: () => setTheme(currentTheme()) };   // valet sparas även om man bara går vidare
  },
  analyze() {
    const n = el("div", "ob-an");
    const hasText = OB_QS.some(q => String(OB.ans[q.id + "_t"] || "").trim()) && aiEnabled();
    const ring = el("div", "ob-ring");
    ring.innerHTML = `<svg viewBox="0 0 120 120"><defs><linearGradient id="obG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#20c997"/><stop offset=".5" stop-color="#4dabf7"/><stop offset="1" stop-color="#9775fa"/></linearGradient></defs>
      <circle cx="60" cy="60" r="50" class="bgc"/><circle cx="60" cy="60" r="50" class="fg"/></svg><b>0%</b><i class="orb"></i><i class="orb o2"></i><i class="orb o3"></i>`;
    const items = ["Läser dina svar", `Jämför ${obAvail().length + 1} övningar`, ...(hasText ? ["AI:n tolkar det du skrev"] : []), "Sätter ihop din plan"];
    const ul = el("ul", "ob-check");
    items.forEach(t => { const li = el("li", "", ""); li.innerHTML = `<span class="dot"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span>`; li.append(document.createTextNode(t)); ul.append(li); });
    n.append(ring, obH("Skapar din plan…"), ul);
    const fg = ring.querySelector(".fg"), pct = ring.querySelector("b");
    let p = 0, target = 0, done = false;
    const C = 2 * Math.PI * 50;
    fg.style.strokeDasharray = C; fg.style.strokeDashoffset = C;
    const anim = () => {
      p += (target - p) * .12;
      if (Math.abs(target - p) < .3) p = target;
      fg.style.strokeDashoffset = C * (1 - p / 100);
      pct.textContent = Math.round(p) + "%";
      if (!done || p < 100) requestAnimationFrame(anim);
    };
    return {
      node: n, noNext: true,
      enter: async () => {
        requestAnimationFrame(anim);
        const lis = [...ul.children];
        const tickTo = (k, t) => { lis.forEach((li, j) => { li.classList.toggle("on", j < k); li.classList.toggle("cur", j === k); }); target = t; };
        save(OB_ANS, { ...OB.ans, name: undefined, words: undefined, theme: undefined, lang: undefined, subj: undefined });
        const avail = obAvail();
        tickTo(0, 18); await obWait(650);
        tickTo(1, 42); await obWait(700);
        let ai = null;
        if (hasText) {
          tickTo(2, 58);
          const slow = setInterval(() => { target = Math.min(88, target + 2); }, 500);
          try { ai = await obAskAI(OB.ans, avail); } catch (e) { console.warn("AI-rekommendation", e); }
          clearInterval(slow);
        }
        if (!OB) return;
        tickTo(lis.length - 1, 92); await obWait(600);
        const res = obScore(OB.ans, avail, ai);
        save(OB_RECS, { ...res, cfg: activeId, at: Date.now() });
        tickTo(lis.length, 100); done = true;
        playClass(ring, "ob-pop");
        await obWait(650);
        if (OB) obGo(1);
      }
    };
  },
  result() {
    const n = el("div", "ob-res");
    const r = load(OB_RECS, null) || obScore(OB.ans, obAvail(), null);
    const name = load("app.userName", "");
    n.append(obConfetti(), obH(name ? `Din plan, ${name}!` : "Din personliga plan"),
      el("p", "ob-lead", r.ai ? "Byggd på dina svar och det du skrev med egna ord." : "Byggd på dina svar. Du ser märkena i Öva."));
    const mk = (id, tier, k) => {
      const info = obModeInfo(id); if (!info) return null;
      const col = obColor(id);
      const b = el("div", "ob-rc " + tier);
      b.style.setProperty("--i", k); b.style.setProperty("--mbg", col.bg); b.style.setProperty("--mc", col.c); b.style.setProperty("--msh", col.sh);
      const ic = el("span", "ob-rc-ic", info.icon);
      const tx = el("span", "ob-rc-tx");
      const tag = el("span", "ob-rc-tag", tier === "smart" ? "Alltid rekommenderat" : tier === "strong" ? "Starkt rekommenderat för dig" : "Även rekommenderat för dig");
      tx.append(tag, el("b", "", info.name), el("small", "", r.why?.[id] || OB_DEFAULT_WHY[id] || info.desc || ""));
      b.append(ic, tx);
      if (tier === "smart") { const cr = el("span", "ob-crown"); cr.innerHTML = `<svg viewBox="0 0 40 28"><path d="M3 24 L6 6 L14 15 L20 3 L26 15 L34 6 L37 24 Z" fill="#ffd43b" stroke="#e67700" stroke-width="2.2" stroke-linejoin="round"/><circle cx="20" cy="3" r="2.6" fill="#fff3bf"/></svg>`; b.append(cr); }
      return b;
    };
    const list = el("div", "ob-rlist");
    let k = 0;
    [mk("smart", "smart", k++), ...r.strong.map(id => mk(id, "strong", k++)), ...r.also.map(id => mk(id, "also", k++))].filter(Boolean).forEach(x => list.append(x));
    n.append(list);
    const btns = el("div", "ob-rbtns");
    const tour = el("button", "ob-btn primary", "Visa mig i Öva"), go = el("button", "ob-btn", "Börja med Smart pluggande");
    tour.type = go.type = "button";
    tour.onclick = () => { obFinish(true); setTimeout(obTour, 380); };
    go.onclick = () => { obFinish(true); setTimeout(() => { if (typeof fgPractice === "function") fgPractice("pm:smart"); }, 380); };
    const klar = el("button", "ob-klar", "Klar – stäng");
    klar.type = "button"; klar.onclick = () => obFinish(true);
    btns.append(tour, go, klar);
    return { node: n, noNext: true, enter: () => {
      OB.card.querySelector(".ob-foot").append(btns); if ((OB.fresh || OB.later) && !load("app.obBonus", 0)) { save("app.obBonus", 1); addXP(50); setTimeout(() => toast("🎁 +50 XP i startbonus"), 900); } } };
  }
};
function obQuestion(q) {
  const n = el("div");
  const isLang = obIsLangCfg(cfg());
  const list = q.opts.filter(o => !o.lang || isLang);
  const picked = (OB.ans[q.id] = (OB.ans[q.id] || []).filter(id => list.some(o => o.id === id)));
  n.append(obSay(q.say, q.id === "hard" ? "think" : "happy"), obH(q.title), obOpts(list, picked, q.multi));
  if (q.text) {
    const box = el("div", "ob-own");
    const lab = el("label", "ob-own-l");
    lab.innerHTML = aiEnabled() ? `<svg viewBox="0 0 24 24" class="ob-spark"><path d="M12 2l2.2 6.8L21 11l-6.8 2.2L12 20l-2.2-6.8L3 11l6.8-2.2z"/></svg> Eller skriv med egna ord – AI:n läser det` : "Eller skriv med egna ord";
    const ta = el("textarea", "ob-ta");
    ta.rows = 2; ta.maxLength = 400; ta.placeholder = q.text;
    ta.value = OB.ans[q.id + "_t"] || "";
    ta.oninput = () => { OB.ans[q.id + "_t"] = ta.value; box.classList.toggle("has", !!ta.value.trim()); obRefresh(); };
    box.classList.toggle("has", !!ta.value.trim());
    box.append(lab, ta);
    n.append(box);
  }
  return {
    node: n, ready: () => picked.length > 0 || !!String(OB.ans[q.id + "_t"] || "").trim(),
    label: () => (picked.length || String(OB.ans[q.id + "_t"] || "").trim()) ? "Fortsätt" : (q.multi ? "Välj minst ett" : "Välj ett")
  };
}
function obConfetti() {
  const c = el("div", "ob-confetti");
  if (!obAnimOn()) return c;
  const cols = ["#ff6b6b", "#ffd43b", "#51cf66", "#4dabf7", "#9775fa", "#f783ac", "#ff922b"];
  for (let i = 0; i < 46; i++) {
    const p = el("i");
    p.style.cssText = `--x:${(Math.random() * 2 - 1) * 260}px;--y:${-120 - Math.random() * 220}px;--r:${Math.random() * 720 - 360}deg;--d:${(Math.random() * .25).toFixed(2)}s;background:${cols[i % cols.length]};` +
      (i % 3 === 0 ? "border-radius:50%;width:8px;height:8px;" : "");
    c.append(p);
  }
  return c;
}
function obFinish(done) {
  if (!OB) return;
  save(OB_KEY, Date.now());
  if (OB.later || (OB.short && !done)) save(OB_LATER, 2);
  if (!OB.short && OB.steps[OB.i] !== "result" && OB.steps.includes("past") && OB.i > OB.steps.indexOf("past")) {
    // Hoppade över mitt i frågorna: räkna fram en plan av det som redan är besvarat
    save(OB_ANS, { ...OB.ans }); save(OB_RECS, { ...obScore(OB.ans, obAvail(), null), cfg: activeId, at: Date.now() });
  }
  const bg = OB.bg;
  document.removeEventListener("keydown", OB.key);
  OB = null;
  bg.classList.remove("show"); bg.classList.add("hide");
  document.body.classList.remove("ob-open");
  setTimeout(() => bg.remove(), obAnimOn() ? 420 : 0);
  if (!done) toast("Du hittar frågorna under ⚙ Inställningar → Övning → Rekommenderat för dig");
  if (currentView === "home" && typeof showHome === "function") showHome();
}

// =====================================================================
//  Rundtur i Öva: allt utom knappen blir frostat (spotlight)
// =====================================================================
function obTour() {
  const r = load(OB_RECS, null);
  if (!r) return;
  if (currentView !== "home") showHome();
  const go = view.querySelector("#btnHomePractice");
  if (!go) return;
  go.click();
  if (currentView !== "practice") return;
  setTimeout(() => {
    const ids = ["smart", ...r.strong, ...r.also];
    const steps = ids.map((id, k) => {
      const t = view.querySelector(obSel(id));
      if (!t || t.disabled) return null;
      const info = obModeInfo(id);
      return { t, id, title: k === 0 ? `Börja här: ${info.name}` : `${k <= r.strong.length ? "Starkt rekommenderat" : "Även bra för dig"}: ${info.name}`, text: r.why?.[id] || OB_DEFAULT_WHY[id] || info.desc };
    }).filter(Boolean);
    if (steps.length) obSpotlight(steps, { final: "Tryck på Smart pluggande när du vill börja – märkena finns kvar här i Öva." });
  }, 160);
}
// Spotlight: ett frostat lager över allt med ett hål där knappen är
function obSpotlight(steps, opts = {}) {
  document.querySelectorAll(".ob-spot-wrap").forEach(x => x.remove());
  const wrap = el("div", "ob-spot-wrap"), fog = el("div", "ob-spot"), ring = el("div", "ob-ring2"), tip = el("div", "ob-tip");
  wrap.append(fog, ring, tip);
  document.body.append(wrap);
  requestAnimationFrame(() => wrap.classList.add("show"));
  let i = 0, rect = null, raf = 0;
  const pad = 8;
  const holeOf = t => { const b = t.getBoundingClientRect(); return { x: b.left - pad, y: b.top - pad, w: b.width + pad * 2, h: b.height + pad * 2, r: Math.min(26, parseFloat(getComputedStyle(t).borderRadius) + pad || 22) }; };
  const setMask = h => {
    const W = innerWidth, H = innerHeight, r = Math.max(4, Math.min(h.r, h.w / 2, h.h / 2));
    const p = `M0 0H${W}V${H}H0Z M${h.x + r} ${h.y}H${h.x + h.w - r}A${r} ${r} 0 0 1 ${h.x + h.w} ${h.y + r}V${h.y + h.h - r}A${r} ${r} 0 0 1 ${h.x + h.w - r} ${h.y + h.h}H${h.x + r}A${r} ${r} 0 0 1 ${h.x} ${h.y + h.h - r}V${h.y + r}A${r} ${r} 0 0 1 ${h.x + r} ${h.y}Z`;
    const url = `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${W}' height='${H}'><path fill-rule='evenodd' d='${p}'/></svg>`)}")`;
    fog.style.webkitMaskImage = fog.style.maskImage = url;
    Object.assign(ring.style, { left: h.x + "px", top: h.y + "px", width: h.w + "px", height: h.h + "px", borderRadius: r + "px" });
    rect = h;
  };
  const moveTo = to => {
    cancelAnimationFrame(raf);
    const from = rect || { x: innerWidth / 2 - 10, y: innerHeight / 2 - 10, w: 20, h: 20, r: 10 };
    if (!obAnimOn()) { setMask(to); return; }
    const t0 = performance.now(), D = 520, ease = x => 1 - Math.pow(1 - x, 3);
    const step = now => {
      const k = ease(Math.min(1, (now - t0) / D)), L = (a, b) => a + (b - a) * k;
      setMask({ x: L(from.x, to.x), y: L(from.y, to.y), w: L(from.w, to.w), h: L(from.h, to.h), r: L(from.r, to.r) });
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  };
  const placeTip = h => {
    const below = h.y + h.h + 14, tipH = tip.offsetHeight || 150;
    const top = below + tipH < innerHeight - 10 ? below : Math.max(10, h.y - tipH - 14);
    const w = Math.min(340, innerWidth - 20), left = Math.max(10, Math.min(innerWidth - w - 10, h.x + h.w / 2 - w / 2));
    Object.assign(tip.style, { top: top + "px", left: left + "px", width: w + "px" });
    tip.classList.toggle("above", top < h.y);
  };
  const end = () => {
    cancelAnimationFrame(raf);
    wrap.classList.remove("show");
    removeEventListener("resize", onResize); removeEventListener("scroll", onResize, true); document.removeEventListener("keydown", onKey);
    setTimeout(() => wrap.remove(), obAnimOn() ? 320 : 0);
    if (opts.final) toast(opts.final);
  };
  const show = () => {
    const s = steps[i];
    s.t.scrollIntoView({ block: "center", behavior: obAnimOn() ? "smooth" : "auto" });
    tip.classList.remove("in");
    setTimeout(() => {
      const h = holeOf(s.t);
      moveTo(h);
      tip.innerHTML = "";
      const head = el("div", "ob-tip-h");
      if (typeof mascotEl === "function") head.append(mascotEl(i === 0 ? "wave" : "happy", "ob-tip-owl"));
      head.append(el("b", "", s.title));
      const nav = el("div", "ob-tip-nav"), dots = el("span", "ob-tip-dots");
      steps.forEach((_, k) => dots.append(el("i", k === i ? "on" : "")));
      const skipB = el("button", "ob-tip-skip", "Hoppa över"), nextB = el("button", "ob-tip-next", i < steps.length - 1 ? "Nästa" : "Klar");
      skipB.type = nextB.type = "button";
      skipB.onclick = end;
      nextB.onclick = () => { if (i < steps.length - 1) { i++; show(); } else end(); };
      nav.append(dots, skipB, nextB);
      tip.append(head, el("p", "", s.text), nav);
      placeTip(h);
      requestAnimationFrame(() => tip.classList.add("in"));
      ring.classList.remove("ob-pulse"); void ring.offsetWidth; ring.classList.add("ob-pulse");
    }, obAnimOn() ? 330 : 0);
  };
  // Tryck i hålet = tryck på knappen
  fog.onclick = e => {
    if (rect && e.clientX >= rect.x && e.clientX <= rect.x + rect.w && e.clientY >= rect.y && e.clientY <= rect.y + rect.h) { const t = steps[i].t; end(); t.click(); }
  };
  const onResize = () => { if (!steps[i]) return; const h = holeOf(steps[i].t); setMask(h); placeTip(h); };
  const onKey = e => { if (e.key === "Escape") end(); else if (e.key === "ArrowRight" || e.key === "Enter") { e.preventDefault(); tip.querySelector(".ob-tip-next")?.click(); } };
  addEventListener("resize", onResize); addEventListener("scroll", onResize, true); document.addEventListener("keydown", onKey);
  show();
}

// =====================================================================
//  Märken i Öva
// =====================================================================
function obMark() {
  if (currentView !== "practice") return;
  const r = load(OB_RECS, null);
  if (!r || !Array.isArray(r.strong)) return;
  const put = (id, tier, text) => {
    const b = view.querySelector(obSel(id));
    if (!b || b.disabled || b.querySelector(".ob-rec")) return;
    b.querySelector(".pm-rec")?.remove();
    b.classList.remove("recommended");
    b.classList.add("ob-has", "ob-" + tier);
    const s = el("span", "ob-rec " + tier);
    s.innerHTML = (tier === "also" ? "" : `<svg viewBox="0 0 24 24"><path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6L2.5 9.4l6.6-.8z"/></svg>`);
    s.append(document.createTextNode(text));
    const title = b.querySelector("b");
    if (b.classList.contains("pm-mode") || !title) b.prepend(s); else title.before(s);
  };
  put("smart", "smart", "Rekommenderat för dig");
  r.strong.forEach(id => put(id, "strong", "Starkt rekommenderat för dig"));
  r.also.forEach(id => put(id, "also", "Även rekommenderat för dig"));
}
(function obHooks() {
  if (typeof showPracticeMenu === "function") {
    const prevPM = showPracticeMenu;
    showPracticeMenu = function (deck) { const out = prevPM.apply(this, arguments); obMark(); setTimeout(obMark, 90); setTimeout(obMark, 400); return out; };
  }
  // Namnet i säkerhetskopian
  if (typeof backupDownload === "function") {
    const prevB = backupDownload;
    backupDownload = function (suffix = "") {
      const n = String(load("app.userName", "") || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9]+/g, "").slice(0, 20);
      return prevB.call(this, n && !String(suffix).includes(n) ? `-${n}${suffix}` : suffix);
    };
  }
  const prev = typeof klViewChange === "function" ? klViewChange : null;
  window.klViewChange = function (name) {
    if (prev) prev(name);
    if (name === "settings") setTimeout(obSettings, 0);
    if (name === "home") obMaybeStart();
  };
})();
function obSettings() {
  const t = document.querySelector("#obRedo");
  if (!t || t._ob) return;
  t._ob = true;
  t.onclick = () => obStart({ quiz: true });
  document.querySelector("#obGuide").onclick = () => obStart({ full: true });
}
// Visa guiden en gång: när startsidan syns och inga andra rutor är öppna
let obTimer = 0;
function obMaybeStart() {
  const guide = !load(OB_KEY, 0), later = () => load(OB_LATER, 0) === 1 && getXP() > 0;
  if (obTimer || OB || (!guide && !later() && load("app.theme", null))) return;
  let tries = 0;
  obTimer = setInterval(() => {
    tries++;
    const stop = () => { clearInterval(obTimer); obTimer = 0; };
    const done = load(OB_KEY, 0);   // kan komma med synken
    if (OB || (done && !later() && load("app.theme", null)) || tries > 120) return stop();
    if (tries < 3) return;   // låt synken hinna hämta kontot först
    if (document.body.classList.contains("login-mode") || currentView !== "home") return;
    if (document.querySelector(".mpop-bg, .cdlg-bg, .chest-bg, .lg-res-bg, .cos-bg, .srs-bg, .mwait-bg, .cs-sheet-bg, .chat-panel.open, .notes-panel.open")) return;
    stop();
    if (!done) obStart(); else if (later()) obStart({ later: true }); else obLookAsk();
  }, 700);
}
obMaybeStart();
