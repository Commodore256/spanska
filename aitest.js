// =====================================================================
//  🧪 Testa AI-modellerna (Inställningar → AI-modeller)
//  Skickar samma fråga till Gemma, Qwen, GPT-OSS och Claude Haiku och visar svaren bredvid varandra.
//  Överst visas svaret appen skulle använda, och om en domare fick avgöra (nya ord och rättningar).
//  Vilka modeller som finns och nycklarna ligger i workern (worker.js, läget "aiTest") – aldrig i appen.
// =====================================================================
const AT_KEY = "app.aiFirst";   // "free" (standard) eller "claude" – skickas med i aiCfgPayload()
function aiFirst() { return load(AT_KEY, "free") === "claude" ? "claude" : "free"; }

const AT_TASKS = {
  language: [["word", "Ord", "Skriv ett svenskt ord", ["att längta", "rättvisa", "envis"]],
    ["fix", "Rättning", "", ["Yo gusta los perros mucho", "Ayer yo voy al cine con mi amigos", "La casa es muy bonito"]],
    ["chat", "Chatt", "Ställ en fråga", ["Vad är skillnaden mellan ser och estar?", "När använder man preteritum?"]]],
  subject: [["word", "Begrepp", "Skriv ett begrepp", ["Likviditet", "Marknadsekonomi", "Budget"]],
    ["chat", "Chatt", "Ställ en fråga", ["Förklara skillnaden mellan soliditet och likviditet", "Vad är ett aktiebolag?"]]]
};
const AT_COL = { gemma: "#2f7de1", qwen: "#8a4fd6", oss: "#1d8a5b", haiku: "#c96a3a" };

function atAsk(body, ms = 45000) {
  const ai = aiConfig();
  return fetchJson(ai.url.replace(/\/+$/, ""), { method: "POST", headers: aiHeaders(ai), body: JSON.stringify({ mode: "aiTest", cfg: aiCfgPayload(), ...body }) }, ms);
}

function showAiTest() {
  titleEl.textContent = "Testa AI";
  render("tpl-aitest", "aitest");
  goBack = showSettings; reopen = showAiTest;
  const c = cfg(), lang = isLanguage(c), L = lang ? langInfo(c).name.toLowerCase() : "";
  // Exemplen på rättning är på spanska; andra språk får skriva egna
  const tasks = (lang ? AT_TASKS.language : AT_TASKS.subject).map(t => t.slice());
  if (lang) { tasks[1][2] = `Skriv en mening på ${L}, gärna med fel`; if (c.lang !== "es") { tasks[1][3] = []; tasks[2][3] = [`Hur fungerar ordföljden på ${L}?`]; } }
  const tabs = $("#atTabs"), inp = $("#atText"), ex = $("#atEx"), out = $("#atOut"), go = $("#atGo"), note = $("#atNote");
  let task = tasks[0], models = null, judge = false, run = 0;
  const alive = () => document.contains(out);

  const pick = t => {
    task = t;
    [...tabs.children].forEach((b, i) => { const on = tasks[i] === t; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
    inp.placeholder = t[2]; ex.innerHTML = "";
    for (const x of t[3]) { const b = el("button", "at-ex", x); b.type = "button"; b.onclick = () => { inp.value = x; ask(); }; ex.append(b); }
  };
  for (const t of tasks) { const b = el("button", "at-tab", t[1]); b.type = "button"; b.onclick = () => pick(t); tabs.append(b); }

  const card = m => {
    const d = el("article", "at-card"); d.style.setProperty("--at", AT_COL[m.id] || "#666");
    const h = el("div", "at-h"), tm = el("span", "at-ms");
    const nm = el("div", "at-nm"); nm.append(el("b", "", m.name), el("small", "", m.host + (m.id === "haiku" ? " – kostar lite" : " – gratis")));
    h.append(nm, tm);
    const bd = el("div", "at-bd"); d.append(h, bd);
    return { d, tm, bd };
  };
  const setup = m => m.id === "gemma" ? "Inte påslagen än. Lägg till kopplingen AI (Workers AI) i Cloudflare."
    : m.id === "haiku" ? "Claude-nyckeln saknas i Cloudflare." : "Inte påslagen än. Lägg in GROQ_API_KEY som Secret i Cloudflare.";
  const show = (box, r, text) => {
    box.innerHTML = "";
    if (r.error) { box.append(el("p", "at-err", r.error)); return; }
    if (r.text) { const p = el("div", "at-md"); p.innerHTML = chatMarkdown(r.text); box.append(p); return; }
    const d = r.data || {}, val = v => { const t = v == null ? "" : String(v).trim(); return /^(null|none|undefined)$/i.test(t) ? "" : t; };
    const line = (k, v, cls) => { if (!v) return; const p = el("p", "at-line" + (cls ? " " + cls : "")); p.append(el("small", "", k), el("span", "", v)); box.append(p); };
    if (task[0] === "fix") {
      const fx = val(d.esFix);
      line("Rättat", fx && fx !== text ? fx : "Inga fel hittade", "big");
      line("Svenska", val(d.sv));
    } else {
      line(lang ? langInfo(c).name : "Förklaring", val(d.esFix) || val(d.es), "big");
      const sf = val(d.svFix); if (sf && sf !== text) line("Stavning", sf);
    }
    line("Tips", val(d.note));
  };

  const load1 = async () => {
    out.innerHTML = ""; note.textContent = "Kollar vilka modeller som är påslagna …"; go.disabled = true;
    if (!aiEnabled()) { note.textContent = "Logga in eller koppla AI:n i Inställningar först."; return; }
    try {
      const r = await atAsk({}, 15000);
      if (!alive()) return;
      models = r.models || []; judge = !!r.judge;
      const n = models.filter(m => m.on && m.id !== "haiku").length;
      note.textContent = n ? `${n} av 3 gratismodeller är påslagna.` : "Ingen gratismodell är påslagen än. Appen använder Claude som förut.";
      for (const m of models) { const k = card(m); k.bd.append(el("p", "at-wait", m.on ? "Redo" : setup(m))); k.d.classList.toggle("off", !m.on); out.append(k.d); }
      go.disabled = !models.some(m => m.on);
    } catch (e) {
      if (!alive()) return;
      note.textContent = /inget ord/i.test(e.message) ? "AI-servern är av en äldre version. Klistra in nya worker.js i Cloudflare först." : "⚠ " + e.message;
    }
  };
  const ask = async () => {
    const text = inp.value.trim();
    if (!text) { inp.focus(); playClass(inp, "shake"); return; }
    if (!models || go.disabled) return;
    const me = ++run; go.disabled = true; go.textContent = "Frågar …"; out.innerHTML = "";
    const wantHaiku = $("#atHaiku").checked, got = {};
    // ⚖️ Domaren: som i appen – är Gemma och Qwen överens används svaret, annars avgör en domare
    const on = id => models.some(m => m.id === id && m.on);
    const dom = judge && lang && task[0] !== "chat" && on("gemma") && on("qwen") ? el("article", "at-card at-dom") : null, tk = task[0];
    if (dom) {
      const h = el("div", "at-h"), nm = el("div", "at-nm"), bd = el("div", "at-bd");
      nm.append(el("b", "", "Svaret i appen"), el("small", "", "Gemma och Qwen dubbelkollar varandra")); h.append(nm);
      bd.append(el("p", "at-wait on", "Väntar på båda")); dom.append(h, bd); out.append(dom);
    }
    const decide = async () => {
      if (!dom) return;
      const bd = dom.querySelector(".at-bd"), sub = dom.querySelector("small"), A = got.gemma, B = got.qwen;
      const state = (t, cls) => { sub.textContent = t; dom.classList.add(cls); };
      if (!A?.data || !B?.data) {
        const r = B?.data ? B : A?.data ? A : null;
        state(r ? `Bara ${r === B ? "Qwen" : "Gemma"} svarade, så dess svar används` : "Ingen av dem svarade. Appen frågar nästa modell", "one");
        if (r) show(bd, r, text); else bd.remove();
        return;
      }
      bd.innerHTML = ""; bd.append(el("p", "at-wait on", "Jämför svaren"));
      let r;
      try { r = await atAsk({ who: "judge", task: tk, text, a: A.data, b: B.data }); } catch (e) { r = { error: e.message }; }
      if (!alive() || me !== run) return;
      show(bd, r, text);
      if (r.error) return;
      if (r.agree) state("Överens – Gemma och Qwen svarade lika", "yes");
      else state(r.by ? `Oense – ${r.by === "haiku" ? "Claude Haiku" : "GPT-OSS"} avgjorde` : "Oense, men domaren var upptagen – Qwens svar används", "no");
    };
    await Promise.all(models.filter(m => m.id !== "haiku" || wantHaiku).map(async m => {
      const k = card(m); out.append(k.d);
      if (!m.on) { k.d.classList.add("off"); k.bd.append(el("p", "at-wait", setup(m))); return; }
      k.bd.append(el("p", "at-wait on", "Skriver"));
      let r;
      try { r = await atAsk({ who: m.id, task: task[0], text }); } catch (e) { r = { error: e.message }; }
      if (!alive() || me !== run) return;
      k.tm.textContent = r.ms && !r.error ? (r.ms / 1000).toFixed(1).replace(".", ",") + " s" : "";
      got[m.id] = r;
      show(k.bd, r, text);
    }));
    if (alive() && me === run) await decide();
    if (alive() && me === run) { go.disabled = false; go.textContent = "Fråga alla"; }
  };
  $("#atForm").onsubmit = e => { e.preventDefault(); ask(); };
  pick(task); load1();
}

// Raderna i Inställningar
showSettings = (orig => function () {
  const r = orig.apply(this, arguments);
  const t = $("#aiFreeToggle"), b = $("#btnAiTest");
  if (t) { t.checked = aiFirst() === "free"; t.onchange = () => { save(AT_KEY, t.checked ? "free" : "claude"); toast(t.checked ? "Gratis-AI svarar först" : "Claude svarar först"); }; }
  if (b) b.onclick = showAiTest;
  return r;
})(showSettings);
