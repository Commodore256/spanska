"use strict";
// =====================================================================
//  🗣️ Prata med läraren (beta) – i klassrummet, bara språk
// =====================================================================
// Ugglan (läraren) pratar med dig på språket om vardagliga saker. Du svarar med mikrofonen eller skriver.
// • Läraren anpassar sig efter nivån (Lätt/Mellan/Svår) och använder mest ord du redan har i dina kort,
//   med högst ett nytt ord per replik (det står på tavlan – tryck för att lägga till det som kort).
// • Säger du något fel rättar läraren försiktigt: det rätta står i rosa på tavlan och förklaringen på svenska.
// • 💡 Tips = ett förslag på vad du kan svara. 🔊 = hör repliken igen. 🏁 Avsluta = sammanfattning och XP.
// • Worker-läget "tutorTurn". Har workern inte det läget än (svarar "Inget ord") används telefonsamtalets
//   läge "phoneTurn" med läraren som "person" – då blir det ett samtal utan nya ord och beröm.
// Nivån och ämnet du valde senast sparas i "app.talkPrefs".
// =====================================================================
const TK_LEVELS = [
  { id: "easy", name: "Lätt", rate: .8, about: "Korta, enkla meningar. Svenskan står på tavlan." },
  { id: "mid", name: "Mellan", rate: .9, about: "Vardagsspråk i lugnt tempo." },
  { id: "hard", name: "Svår", rate: 1, about: "Naturligt tempo. Svenskan bara om du trycker." }
];
const TK_TOPICS = ["Fritt", "Fritid och intressen", "Skolan", "Mat", "Resor", "Familj och vänner", "Helgen", "Framtiden"];
let TK = null;

function tkPrefs() { const p = load("app.talkPrefs", null) || {}; return { level: TK_LEVELS.some(l => l.id === p.level) ? p.level : "easy", topic: TK_TOPICS.includes(p.topic) ? p.topic : "Fritt" }; }
function tkName() { return typeof mName === "function" ? mName() : "Elliot"; }
function tkLang() { return langInfo().name.toLowerCase(); }
// Knappen i klassrummet
function tkLobbyRow() {
  if (!isLanguage() || !aiEnabled()) return null;
  const b = el("button", "tch-btn tk-lobby"); b.type = "button";
  b.innerHTML = `🗣️ Prata med ${tchEsc(tkName())} <small>Beta · ett samtal på ${tchEsc(tkLang())}</small>`;
  b.onclick = () => tkOpen();
  return tchRow(b);
}

// ---------- Klassrummet för samtalet ----------
function tkOpen() {
  if (!aiEnabled()) { toast("Samtalet behöver AI:n"); return; }
  if (!isLanguage()) { toast("Samtalet finns för språk"); return; }
  titleEl.textContent = "Klassrummet";
  goBack = tkQuit; reopen = null;
  render("tpl-teach", "teach");
  document.body.classList.add("tch-lesson", "tk-talk");
  const S = tchScene({});
  S.sc.classList.add("tk-scene");
  view.querySelector(".tch-view").append(S.sc);
  // Överst: ✕ och rubriken
  const hud = el("div", "tch-hud tk-hud");
  const x = el("button", "tch-hud-btn"); x.type = "button"; x.title = "Lämna samtalet"; x.setAttribute("aria-label", "Lämna samtalet");
  x.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"><path d="M6 6l12 12 M18 6L6 18"/></svg>`;
  x.onclick = tkQuit;
  const mid = el("div", "tch-hud-mid tk-hud-mid");
  mid.append(el("b", "tch-hud-title", `🗣️ Prata med ${tkName()}`), el("span", "tk-beta", "Beta"));
  hud.append(x, mid);
  S.sc.append(hud);
  const p = tkPrefs();
  TK = { S, level: p.level, topic: p.topic, hist: [], fixes: [], words: [], gen: 0, busy: false, ended: false, last: null, audio: null, rec: null, praise: 0 };
  sfx("bell");
  tkSetup();
}
function tkQuit() {
  tkStopVoice(); tkStopListen();
  if (TK && !TK.ended && TK.hist.some(t => t.who === "me")) tkReward(true);
  TK = null;
  document.body.classList.remove("tk-talk");
  if (typeof pgStart !== "undefined") pgStart = "teach";
  showHome();
}
// Startskärmen: nivå och ämne
function tkSetup() {
  const S = TK.S, name = tkName();
  tchBoard(S, [`# Prata med ${name}`, { text: `Vi pratar ${tkLang()} om vardagliga saker.`, cls: "sub" },
    "Du svarar med 🎤 eller skriver.", "Jag rättar dig om något blir fel,", "och nya ord hamnar här på tavlan.", { text: "Välj nivå och ämne nere på bänken.", cls: "yel" }]);
  tchSay(S, `Hej! Ska vi prata lite ${tkLang()}? Välj nivå och vad vi ska prata om – sedan börjar jag.`, "wave");
  const lv = el("div", "tk-chips");
  const lvAbout = el("small", "tk-about", "");
  const drawLv = () => {
    lv.replaceChildren(...TK_LEVELS.map(l => {
      const b = el("button", "tch-btn small tk-chip" + (l.id === TK.level ? " on" : ""), l.name); b.type = "button";
      b.onclick = () => { TK.level = l.id; sfx("select"); drawLv(); };
      return b;
    }));
    lvAbout.textContent = TK_LEVELS.find(l => l.id === TK.level).about;
  };
  const tp = el("div", "tk-chips topics");
  const drawTp = () => {
    tp.replaceChildren(...TK_TOPICS.map(t => {
      const b = el("button", "tch-btn small tk-chip" + (t === TK.topic ? " on" : ""), t); b.type = "button";
      b.onclick = () => { TK.topic = t; sfx("select"); drawTp(); };
      return b;
    }));
  };
  drawLv(); drawTp();
  const go = tchBtn("▶ Börja prata", () => {
    save("app.talkPrefs", { level: TK.level, topic: TK.topic });
    tkStart();
  }, "go");
  tchDesk(S, [el("b", "tk-lbl", "Nivå"), lv, lvAbout, el("b", "tk-lbl", "Vad ska vi prata om?"), tp, tchRow(go)]);
}
function tkStart() {
  const S = TK.S;
  TK.hist = []; TK.fixes = []; TK.words = []; TK.ended = false; TK.praise = 0;
  tchBoard(S, [`# Prata med ${tkName()}`, { text: TK.topic === "Fritt" ? "Vi pratar om vad som helst" : "Ämne: " + TK.topic, cls: "sub" }]);
  tkDesk();
  tkTurn();
}
// Bänken: skriv eller prata, och knapparna
function tkDesk() {
  const S = TK.S, sr = speechRecognitionClass();
  const status = el("small", "tk-status", "");
  const inp = el("textarea", "tk-in"); inp.rows = 1; inp.placeholder = sr ? `Prata med 🎤 eller skriv på ${tkLang()} …` : `Skriv på ${tkLang()} …`;
  inp.setAttribute("lang", cfg().lang); inp.spellcheck = false; inp.autocapitalize = "off";
  inp.oninput = () => { inp.style.height = "auto"; inp.style.height = Math.min(110, inp.scrollHeight) + "px"; };
  inp.onkeydown = e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); tkSend(); } };
  const mic = el("button", "tk-mic"); mic.type = "button"; mic.title = "Prata"; mic.setAttribute("aria-label", "Prata in ditt svar");
  mic.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>`;
  mic.hidden = !sr;
  mic.onclick = () => TK?.rec ? tkStopListen(true) : tkListen();
  const send = el("button", "tk-send"); send.type = "button"; send.title = "Skicka"; send.setAttribute("aria-label", "Skicka");
  send.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12l16-8-6 16-3-7z"/></svg>`;
  send.onclick = () => tkSend();
  const row = el("div", "tk-row"); row.append(mic, inp, send);
  const tip = tchBtn("💡 Tips", () => tkHint(), "small");
  const again = tchBtn("🔊 Igen", () => TK?.last && tkSay(TK.last.reply, TK.last.audio), "small");
  const end = tchBtn("🏁 Avsluta", () => tkEnd(), "small");
  const small = tchRow(tip, again, end); small.classList.add("small");
  tchDesk(S, [status, row, small]);
  Object.assign(TK, { inp, mic, send, status, tipBtn: tip, againBtn: again });
  tkBusy(TK.busy);
}
function tkBusy(on, text = "") {
  if (!TK) return;
  TK.busy = on;
  if (TK.status) TK.status.textContent = text || (on ? `${tkName()} tänker …` : "");
  [TK.send, TK.mic, TK.tipBtn].forEach(b => { if (b) b.disabled = on; });
  if (TK.inp) TK.inp.disabled = on;
  TK.S?.sc.classList.toggle("tk-wait", on);
}

// ---------- En replik från läraren ----------
function tkKnown() { return cards.filter(c => c.es && c.sv).sort((a, b) => (b.box || 0) - (a.box || 0)).slice(0, 150).map(c => c.es); }
async function tkAsk() {
  const ai = aiConfig(), url = ai.url.replace(/\/+$/, ""), name = tkName();
  const body = { mode: "tutorTurn", cfg: aiCfgPayload(), name, level: TK.level, topic: TK.topic === "Fritt" ? "" : TK.topic,
    known: tkKnown(), history: TK.hist.slice(-24), tts: !TK.noServerVoice, voice: "f1" };
  try {
    return await fetchJson(url, { method: "POST", headers: aiHeaders(ai), body: JSON.stringify(body) }, 30000);
  } catch (e) {
    if (!/Inget ord/i.test(e.message || "")) throw e;
    // Gammal worker: telefonsamtalets läge, med läraren som personen i luren
    const known = tkKnown().slice(0, 40).join(", ");
    const r = await fetchJson(url, { method: "POST", headers: aiHeaders(ai), body: JSON.stringify({
      mode: "phoneTurn", cfg: aiCfgPayload(), name, level: TK.level, history: TK.hist.slice(-24), tts: !TK.noServerVoice, voice: "f1",
      scenario: { who: `${name}, elevens lärare (en vänlig uggla)`, role: "en snäll lärare som pratar vardagligt med eleven i klassrummet och ställer frågor",
        mission: (TK.topic === "Fritt" ? "Prata om vardagliga saker." : `Prata om: ${TK.topic}.`) + (known ? ` Använd gärna ord eleven kan: ${known}` : ""), goals: [] } }) }, 30000);
    return { ...r, newWords: [], praise: null, better: null };
  }
}
async function tkTurn() {
  if (!TK || TK.ended) return;
  const gen = ++TK.gen;
  tkBusy(true);
  tchSay(TK.S, "…", "think");
  let r = null, err = null;
  try { r = await tkAsk(); } catch (e) { err = e; }
  if (!TK || TK.gen !== gen || TK.ended) return;
  tkBusy(false);
  if (!r || !r.reply) {
    tchSay(TK.S, "Oj, jag hörde inte riktigt. Försök igen!", "think");
    if (TK.status) TK.status.textContent = "⚠ " + (err?.message || "Läraren svarade inte");
    const retry = tchBtn("↻ Försök igen", () => { retry.remove(); tkTurn(); }, "small");
    TK.status?.after(retry);
    return;
  }
  if (r.voice === false) TK.noServerVoice = true;
  TK.hist.push({ who: "ai", text: r.reply });
  TK.last = { ...r, audio: r.audio ? { b64: r.audio, mime: r.mime || "audio/mpeg" } : null };
  if (r.fix) TK.fixes.push({ said: TK.hist.filter(t => t.who === "me").pop()?.text || "", better: r.better || "", why: r.fix });
  if (r.praise) TK.praise++;
  (r.newWords || []).forEach(w => { if (!TK.words.some(x => sameText(x.es, w.es))) TK.words.push(w); });
  tkBoard(r);
  tchSay(TK.S, r.reply, r.fix ? "idle" : r.praise ? "happy" : "wave");
  tkSay(r.reply, TK.last.audio);
  if (TK.inp && matchMedia("(pointer:fine)").matches) TK.inp.focus();
}
// Tavlan: det du sa (med rättelsen), lärarens replik på svenska och nya ord
function tkBoard(r) {
  const S = TK.S, mine = TK.hist.filter(t => t.who === "me").pop();
  const lines = [];
  if (mine) {
    lines.push({ text: "Du: " + tchCut(mine.text, 90), cls: "dim tsm" });
    if (r.fix) {
      if (r.better) lines.push({ text: "✏️ " + tchCut(r.better, 90), cls: "pink" });
      lines.push({ text: tchCut(r.fix, 120), cls: "pink tsm" });
    } else if (r.praise) lines.push({ text: "✓ " + r.praise, cls: "tsm tk-ok" });
  }
  lines.push({ text: tchCut(r.reply, 160), cls: "tk-say" });
  if (r.sv) {
    if (TK.level === "hard") lines.push({ row: [{ label: "Visa på svenska", cls: "tk-svbtn", onclick: ev => { ev.target.closest(".tch-l").replaceWith(Object.assign(el("div", "tch-l dim tsm"), { textContent: r.sv })); sfx("flip"); } }] });
    else lines.push({ text: r.sv, cls: "dim tsm" });
  }
  const nw = (r.newWords || []).slice(0, 2);
  if (nw.length) lines.push({ row: nw.map(w => ({ label: (inMyCards(w.es) ? "✓ " : "☆ ") + `${w.es} = ${w.sv}`, cls: "tk-word", title: "Lägg till som kort",
    onclick: ev => { if (addToMyCards(w.sv, w.es)) { toast(`📒 "${w.es}" finns nu i Mina kort`); sfx("select"); } ev.target.textContent = `✓ ${w.es} = ${w.sv}`; } })) });
  tchBoard(S, lines);
}
function tkHint() {
  if (!TK?.last?.hint) { toast("Inget tips just nu"); return; }
  tchSay(TK.S, `Du kan säga: "${TK.last.hint}"` + (TK.last.hintSv ? ` (${TK.last.hintSv})` : ""), "think");
  if (TK.inp && !TK.inp.value.trim()) { TK.inp.value = TK.last.hint; TK.inp.dispatchEvent(new Event("input")); }
  speak(TK.last.hint, .85);
}

// ---------- Du säger något ----------
function tkSend() {
  if (!TK || TK.busy || TK.ended) return;
  tkStopListen(false);
  const t = (TK.inp?.value || "").trim();
  if (!t) { toast(speechRecognitionClass() ? "Tryck på 🎤 och prata, eller skriv ditt svar" : "Skriv ditt svar först"); return; }
  TK.inp.value = ""; TK.inp.dispatchEvent(new Event("input"));
  tkStopVoice();
  TK.hist.push({ who: "me", text: t });
  sfx("tap");
  tkTurn();
}
// Mikrofonen: det du säger skrivs i rutan medan du pratar. När du är tyst en stund skickas det.
function tkListen() {
  const SR = speechRecognitionClass();
  if (!TK || !SR || TK.busy || TK.ended) return;
  tkStopVoice();
  const rec = new SR();
  rec.lang = langInfo().tts; rec.interimResults = true; rec.continuous = true; rec.maxAlternatives = 1;
  const before = (TK.inp.value || "").trim();
  let heard = "", last = Date.now();
  TK.rec = rec;
  TK.mic.classList.add("on");
  if (TK.status) TK.status.textContent = "🎤 Lyssnar … tryck igen när du är klar";
  rec.onresult = e => {
    let fin = "", inter = "";
    for (let i = 0; i < e.results.length; i++) { const r = e.results[i], t = r[0]?.transcript || ""; if (r.isFinal) fin += t; else inter += t; }
    heard = (fin + " " + inter).replace(/\s+/g, " ").trim();
    TK.inp.value = [before, heard].filter(Boolean).join(" ");
    TK.inp.dispatchEvent(new Event("input"));
    last = Date.now();
    clearTimeout(TK.pauseT);
    TK.pauseT = setTimeout(() => { if (TK?.rec === rec && Date.now() - last >= 1700) tkStopListen(true); }, 1800);
  };
  rec.onerror = e => {
    if (e.error === "not-allowed" || e.error === "service-not-allowed") { toast("Mikrofonen är blockerad – skriv i stället"); if (TK?.mic) TK.mic.hidden = true; }
  };
  rec.onend = () => { if (TK?.rec === rec) tkStopListen(!!heard); };
  try { rec.start(); sfx("tap"); } catch { tkStopListen(false); }
}
function tkStopListen(send) {
  if (!TK) return;
  clearTimeout(TK.pauseT);
  const rec = TK.rec;
  TK.rec = null;
  if (rec) { try { rec.onend = null; rec.abort(); } catch { /* redan stoppad */ } }
  TK.mic?.classList.remove("on");
  if (TK.status && !TK.busy) TK.status.textContent = "";
  if (send && TK.inp?.value.trim()) tkSend();
}

// ---------- Rösten ----------
function tkStopVoice() {
  if (TK?.audio) { try { TK.audio.pause(); } catch { /* inget */ } TK.audio = null; }
  try { speechSynthesis.cancel(); } catch { /* inget */ }
  TK?.S?.owlWrap?.classList.remove("talk");
}
function tkSay(text, audio) {
  if (!TK || !text) return;
  tkStopVoice();
  const rate = (TK_LEVELS.find(l => l.id === TK.level) || TK_LEVELS[0]).rate;
  TK.S.owlWrap.classList.add("talk");
  const done = () => TK?.S?.owlWrap?.classList.remove("talk");
  if (audio?.b64) {
    try {
      const a = new Audio(`data:${audio.mime || "audio/mpeg"};base64,${audio.b64}`);
      if (TK.level === "easy") a.playbackRate = .9;
      a.onended = done;
      TK.audio = a;
      a.play().catch(() => { TK.audio = null; if (!speak(text, rate, { onend: done })) done(); });
      return;
    } catch { /* spela med enhetens röst i stället */ }
  }
  if (!speak(text, rate, { onend: done })) done();
}

// ---------- Avsluta: sammanfattning ----------
function tkReward(silent = false) {
  const n = TK.hist.filter(t => t.who === "me").length;
  const xp = Math.min(30, n * 3 + TK.praise);
  if (xp && typeof addBonusXP === "function") addBonusXP(xp);
  if (n && typeof dcMarkDone === "function") dcMarkDone();
  if (silent && xp) toast(`🗣️ Bra pratat! +${xp} XP`);
  return { n, xp };
}
function tkEnd() {
  if (!TK || TK.ended) return;
  tkStopListen(false); tkStopVoice();
  TK.gen++; TK.ended = true;
  const S = TK.S, { n, xp } = tkReward();
  const lines = [`# Bra pratat!`, { text: `${n} ${n === 1 ? "replik" : "repliker"} på ${tkLang()}` + (xp ? ` · +${xp} XP` : ""), cls: "sub" }];
  if (TK.fixes.length) {
    lines.push({ text: "Att komma ihåg:", cls: "yel tsm" });
    TK.fixes.slice(-3).forEach(f => lines.push({ text: (f.better ? f.better + " – " : "") + tchCut(f.why, 70), cls: "pink tsm" }));
  } else if (n) lines.push({ text: "Inga fel att rätta – snyggt!", cls: "tsm tk-ok" });
  if (TK.words.length) {
    lines.push({ text: "Nya ord (tryck för att spara):", cls: "blue tsm" });
    lines.push({ row: TK.words.slice(0, 4).map(w => ({ label: (inMyCards(w.es) ? "✓ " : "☆ ") + `${w.es} = ${w.sv}`, cls: "tk-word",
      onclick: ev => { if (addToMyCards(w.sv, w.es)) { toast(`📒 "${w.es}" finns nu i Mina kort`); sfx("select"); } ev.target.textContent = `✓ ${w.es} = ${w.sv}`; } })) });
  }
  tchBoard(S, lines);
  tchSay(S, n ? `Bra jobbat! Du sa ${n} ${n === 1 ? "sak" : "saker"} på ${tkLang()}. Vi pratar snart igen!` : "Vi tar det en annan gång!", n ? "celebrate" : "idle");
  sfx(n ? "complete" : "select");
  tchDesk(S, [tchRow(tchBtn("↺ Prata igen", () => tkSetup(), "go"), tchBtn("Till klassrummet", () => { TK && (TK.ended = true); tkQuit(); }))]);
}
// Lämnar man klassrummet på annat sätt (t.ex. hemknappen) stängs mikrofonen och rösten
(function tkHooks() {
  const prev = typeof klViewChange === "function" ? klViewChange : null;
  window.klViewChange = function (name) {
    if (prev) prev(name);
    if (TK && (name !== "teach" || !view.querySelector(".tk-scene"))) { tkStopListen(false); tkStopVoice(); TK = null; }
    if (name !== "teach" || !view.querySelector(".tk-scene")) document.body.classList.remove("tk-talk");
  };
})();
