"use strict";
// =====================================================================
//  ✍️ Skrivuppgift (Öva → Skrivuppgift; språk och ämnen, inte matte)
// =====================================================================
// Skriv en egen text – AI:n bedömer den som läraren gör på ett prov: betyg F–A, poäng per del
// (språk: innehåll, ordförråd, grammatik, struktur · ämnen: innehåll, begrepp, resonemang, struktur),
// vad som var bra, vad som kan bli bättre, rättelser, din text rättad (språk) och en förbättrad version
// som visar nästa betygsnivå. Uppgifter: AI:n föreslår fyra (efter nivån och dina kort) eller så skriver du en egen.
// Utkastet sparas medan du skriver (bara på enheten). Bedömda texter sparas i lsKey("essays") (synkas).

if (typeof STUDY_VIEWS !== "undefined") STUDY_VIEWS.add("essay");
if (typeof SYNC_DEVICE_SUFFIX !== "undefined") SYNC_DEVICE_SUFFIX.push(".essayDraft");
const ES_LEVELS = [
  { id: "easy", name: "Lätt", lang: "A1–A2", subj: "E" },
  { id: "mid", name: "Mellan", lang: "A2–B1", subj: "C" },
  { id: "hard", name: "Svår", lang: "B1–B2", subj: "A" }
];
const ES_GRADE_XP = { F: 2, E: 6, D: 8, C: 10, B: 12, A: 14 };
const ES_TYPE_IC = {
  mejl: `<path d="M3.5 6.5h17v11h-17z" fill="currentColor"/><path d="M3.8 7l8.2 6 8.2-6" fill="none" stroke="#1c7ed6" stroke-width="1.8" stroke-linejoin="round"/>`,
  berättelse: `<path d="M5 4h10l4 4v12H5z" fill="currentColor"/><path d="M8 11h8M8 14h8M8 17h5" stroke="#1c7ed6" stroke-width="1.7" stroke-linecap="round"/>`,
  åsikt: `<path d="M4 5h16v10H10l-5 4v-4H4z" fill="currentColor"/><path d="M9 9.5h.01M12 9.5h.01M15 9.5h.01" stroke="#1c7ed6" stroke-width="2.6" stroke-linecap="round"/>`,
  beskrivning: `<circle cx="12" cy="12" r="8" fill="currentColor"/><path d="M8.5 13.5l2-2 2 2 3-3.5" fill="none" stroke="#1c7ed6" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`,
  förklara: `<path d="M9 21h6M10 18h4M12 3a6 6 0 0 0-3.6 10.8c.6.5 1 1.2 1 2V16h5.2v-.2c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z" fill="currentColor"/>`,
  jämför: `<path d="M12 3v18M5 7h14M5 7l-2.5 6h5zM19 7l-2.5 6h5z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/>`,
  resonera: `<path d="M3 6h11v7H7l-4 3zM10 15h7l4 3v-9h-4" fill="currentColor"/>`,
  case: `<rect x="3.5" y="7.5" width="17" height="12" rx="2" fill="currentColor"/><path d="M9 7.5V6a1.2 1.2 0 0 1 1.2-1.2h3.6A1.2 1.2 0 0 1 15 6v1.5" fill="none" stroke="currentColor" stroke-width="1.8"/>`,
  egen: `<path d="M4 20l1-4.5L15.5 5a2.1 2.1 0 0 1 3 3L8 18.5z" fill="currentColor"/>`
};
function esIcon(type) { return `<svg viewBox="0 0 24 24" aria-hidden="true">${ES_TYPE_IC[type] || ES_TYPE_IC.egen}</svg>`; }
function esLevel() { const v = load("app.essayLevel", "mid"); return ES_LEVELS.some(l => l.id === v) ? v : "mid"; }
function esHist() { const h = load(lsKey("essays"), []); return Array.isArray(h) ? h : []; }
// Utkasten: ett per uppgift, det senaste först. De äldre ligger i "more", så att gamla sparade utkast fungerar som förut.
const ES_DRAFTS = 10;
function esDrafts() { const d = load(lsKey("essayDraft"), null); return d ? [d, ...(Array.isArray(d.more) ? d.more : [])].filter(x => x && x.task && x.cfg === activeId) : []; }
const esSame = (a, b) => a.title === b.title && (a.prompt || "") === (b.prompt || "");
function esDraftOf(task) { return esDrafts().find(d => esSame(d.task, task)) || null; }
// text = null tar bort utkastet
function esDraftSave(task, text) {
  const list = esDrafts().filter(d => !esSame(d.task, task)).map(({ more, ...d }) => d);
  if (text && text.trim()) list.unshift({ cfg: activeId, task, text, at: Date.now() });
  save(lsKey("essayDraft"), list.length ? { ...list[0], more: list.slice(1, ES_DRAFTS) } : null);
}
function esAi(body, timeout) {
  const ai = aiConfig();
  return fetchJson(ai.url.replace(/\/+$/, ""), { method: "POST", headers: aiHeaders(ai), body: JSON.stringify({ cfg: aiCfgPayload(), ...body }) }, timeout);
}
function esWords(t) { return String(t || "").trim().split(/\s+/).filter(w => /[\p{L}\p{N}]/u.test(w)).length; }
function esLangName() { return (langInfo().name || "språket").toLowerCase(); }

if (typeof MODES !== "undefined") MODES.push({
  id: "essay", icon: "📝", name: "Skrivuppgift", ai: true, noDeck: true, noMath: true,
  desc: "Skriv en egen text – få betyg, rättelser och en bättre version",
  run: sub => showEssay(sub)
});

// ---------- Start: välj uppgift ----------
function showEssay(deck) {
  titleEl.textContent = "Skrivuppgift";
  render("tpl-essay", "essay");
  goBack = deck?.back || showHome; reopen = () => showEssay(deck);
  const root = view.querySelector(".es-view"), lang = isLanguage();
  const lv = esLevel();
  root.innerHTML = `<div class="es-start">
      <div class="es-hero"><span class="es-hero-ic">${esIcon("berättelse")}</span><span><b>Skrivuppgift</b><small></small></span></div>
      <div class="es-lv"><span>Nivå</span><div class="ph-seg" role="radiogroup" aria-label="Nivå">${ES_LEVELS.map(l => `<button type="button" data-l="${l.id}" class="${l.id === lv ? "on" : ""}">${l.name} <small>${lang ? l.lang : "mot " + l.subj}</small></button>`).join("")}</div></div>
      <div class="es-draft"></div>
      <div class="es-sec"><div class="es-sec-h"><b>Förslag på uppgifter</b><button type="button" class="es-new">↻ Nya förslag</button></div><div class="es-tasks"></div></div>
      <div class="es-sec es-own"><b>Egen uppgift</b><div class="es-own-row"><input type="text" class="es-own-in" maxlength="200" autocomplete="off"><button type="button" class="btn good es-own-go">Skriv</button></div></div>
      <div class="es-sec es-hist hidden"><b>Mina texter</b><div class="es-hlist"></div></div>
    </div>`;
  root.querySelector(".es-hero small").textContent = lang
    ? `Skriv en text på ${esLangName()} – få betyg, rättelser och en version som visar nästa nivå.`
    : `Skriv en text i ${cfg().name} – få betyg, tips och ett exempel på nästa nivå.`;
  root.querySelector(".es-own-in").placeholder = lang ? "T.ex. ett mejl till en kompis om sommarlovet" : "T.ex. förklara vad en budget är och varför företag gör budgetar";
  root.querySelectorAll(".es-lv button").forEach(b => b.onclick = () => {
    save("app.essayLevel", b.dataset.l); sfx("select");
    root.querySelectorAll(".es-lv button").forEach(x => x.classList.toggle("on", x === b));
    drawTasks(false);
  });
  // Fortsätt skriva
  for (const dr of esDrafts()) {
    const b = el("button", "es-cont"); b.type = "button";
    b.innerHTML = `<span class="es-cont-ic">${esIcon(dr.task.type)}</span><span class="es-cont-tx"><small>FORTSÄTT SKRIVA</small><b></b><span></span></span><span class="es-cont-go">▶</span>`;
    b.querySelector("b").textContent = dr.task.title;
    b.querySelector(".es-cont-tx > span").textContent = `${esWords(dr.text)} ord · ${dayLabel(todayKey(new Date(dr.at || Date.now())))}`;
    b.onclick = () => esWrite(deck, dr.task, dr.text);
    root.querySelector(".es-draft").append(b);
  }
  // Egen uppgift
  const own = root.querySelector(".es-own-in");
  const goOwn = () => {
    const t = own.value.trim();
    if (!t) { own.focus(); playClass(own, "shake"); return; }
    const L = ES_LEVELS.find(l => l.id === esLevel());
    const w = lang ? { easy: [40, 80], mid: [80, 150], hard: [150, 250] }[L.id] : { easy: [60, 120], mid: [120, 220], hard: [200, 350] }[L.id];
    esWrite(deck, { title: t.length > 48 ? t.slice(0, 46) + "…" : t, type: "egen", prompt: t, words: w, tips: [], phrases: [], own: true });
  };
  root.querySelector(".es-own-go").onclick = goOwn;
  own.onkeydown = e => { e.stopPropagation(); if (e.key === "Enter") { e.preventDefault(); goOwn(); } };
  root.querySelector(".es-new").onclick = () => drawTasks(true);
  // Förslagen (sparas, så att AI:n inte behöver frågas varje gång)
  async function drawTasks(fresh) {
    const box = root.querySelector(".es-tasks"), lvNow = esLevel();
    const cache = load(lsKey("essayTasks"), null);
    if (!fresh && cache && cache.level === lvNow && Array.isArray(cache.tasks) && cache.tasks.length) return showTasks(cache.tasks);
    box.innerHTML = "";
    if (!aiEnabled()) { box.append(el("p", "muted es-empty", ktFree() ? "Förslagen ingår i Basic." : "Förslagen skrivs av AI:n – logga in, eller skriv en egen uppgift nedan.")); return; }
    const wait = el("div", "es-wait");
    wait.append(el("span", "pr-dots", ""), el("span", "", `${mName()} hittar på uppgifter …`));
    box.append(wait);
    const btn = root.querySelector(".es-new"); btn.disabled = true;
    try {
      const words = shuffle((deck?.items || []).filter(it => it.es && it.sv)).slice(0, 30).map(it => lang ? `${it.es} (${it.sv})` : it.sv);
      const r = await esAi({ mode: "essayTasks", level: lvNow, words }, 60000);
      if (currentView !== "essay" || !box.isConnected) return;
      save(lsKey("essayTasks"), { level: lvNow, tasks: r.tasks || [], at: Date.now() });
      showTasks(r.tasks || []);
    } catch (e) {
      if (!box.isConnected) return;
      box.innerHTML = "";
      box.append(el("p", "muted es-empty", `Kunde inte hämta förslag just nu (${e.message}). Skriv en egen uppgift nedan, eller försök igen.`));
    } finally { btn.disabled = false; }
  }
  function showTasks(tasks) {
    const box = root.querySelector(".es-tasks");
    box.innerHTML = "";
    tasks.forEach((t, i) => {
      const b = el("button", "es-task"); b.type = "button";
      b.style.setProperty("--i", i);
      b.innerHTML = `<span class="es-task-ic">${esIcon(t.type)}</span><span class="es-task-tx"><small></small><b></b><span></span></span>`;
      b.querySelector("small").textContent = (t.type || "uppgift").toUpperCase() + (t.words ? ` · ${t.words[0]}–${t.words[1]} ord` : "");
      b.querySelector("b").textContent = t.title;
      b.querySelector(".es-task-tx > span").textContent = t.prompt;
      b.onclick = () => esWrite(deck, t);
      box.append(b);
    });
  }
  drawTasks(false);
  // Mina texter
  const hist = esHist().filter(h => h && h.res);
  if (hist.length) {
    const sec = root.querySelector(".es-hist"), list = sec.querySelector(".es-hlist");
    sec.classList.remove("hidden");
    hist.slice(0, 8).forEach(h => {
      const r = el("button", "es-hrow"); r.type = "button";
      r.innerHTML = `<span class="es-grade g-${h.res.grade}">${h.res.grade}</span><span class="es-hrow-tx"><b></b><small></small></span>`;
      r.querySelector("b").textContent = h.task.title;
      r.querySelector("small").textContent = `${dayLabel(todayKey(new Date(h.at)))} · ${esWords(h.text)} ord · ${h.res.score} poäng`;
      r.onclick = () => esResult(deck, h, true);
      list.append(r);
    });
  }
}

// ---------- Skriva ----------
function esWrite(deck, task, text = "") {
  titleEl.textContent = "Skrivuppgift";
  render("tpl-essay", "essay");
  const kept = esDraftOf(task); if (kept) text = kept.text;   // fortsätt på det du redan har skrivit
  const flush = () => { if (saveT) { clearTimeout(saveT); saveT = 0; esDraftSave(task, ta.value); } };
  goBack = () => { flush(); showEssay(deck); }; reopen = () => esWrite(deck, task, text);
  const root = view.querySelector(".es-view"), lang = isLanguage();
  root.innerHTML = `<div class="es-write">
      <div class="es-taskcard"><div class="es-tc-head"><span class="es-task-ic">${esIcon(task.type)}</span><span><small></small><b></b></span></div>
        <p class="es-prompt"></p></div>
      <div class="es-editor">
        <textarea id="esText" class="es-text" spellcheck="false" autocapitalize="sentences"></textarea>
        <div class="es-acc"></div>
        <div class="es-foot"><span class="es-count"><b>0</b> ord</span><button type="button" class="adv-btn es-send" disabled>LÄMNA IN</button></div>
      </div>
    </div>`;
  const $r = s => root.querySelector(s);
  $r(".es-tc-head small").textContent = (task.own ? "EGEN UPPGIFT" : (task.type || "uppgift").toUpperCase()) + (task.words ? ` · ${task.words[0]}–${task.words[1]} ord` : "");
  $r(".es-tc-head b").textContent = task.title;
  $r(".es-prompt").textContent = task.prompt;
  const card = $r(".es-taskcard");
  if (task.case) card.append(el("div", "es-case", task.case));
  if (task.tips?.length) {
    const d = el("details", "es-tips"); d.append(el("summary", "", "Tips för högre betyg"));
    const ul = el("ul"); task.tips.forEach(t => ul.append(el("li", "", t))); d.append(ul); card.append(d);
  }
  const ta = $r(".es-text");
  ta.lang = lang ? langInfo().tts : "sv-SE";
  ta.placeholder = lang ? `Skriv på ${esLangName()} här …` : "Skriv din text här …";
  ta.value = text;
  // Fraser att trycka in i texten
  if (task.phrases?.length) {
    const ph = el("div", "es-phr");
    ph.append(el("small", "", lang ? "Användbara fraser – tryck för att lägga in:" : "Begrepp att använda:"));
    task.phrases.forEach(p => {
      const b = el("button", "es-chip"); b.type = "button";
      b.append(el("b", "", p.t)); if (p.sv) b.append(el("span", "", p.sv));
      b.onmousedown = e => e.preventDefault();
      b.onclick = () => insert(p.t + (lang ? " " : ""));
      ph.append(b);
    });
    card.append(ph);
  }
  // Accenter
  const acc = $r(".es-acc");
  (lang ? langInfo().accents || "" : "").split(" ").filter(Boolean).forEach(ch => {
    const b = el("button", "es-key", ch); b.type = "button";
    b.onmousedown = e => e.preventDefault();
    b.onclick = () => insert(ch);
    acc.append(b);
  });
  if (!acc.childElementCount) acc.remove();
  function insert(s) {
    const a = ta.selectionStart ?? ta.value.length, b = ta.selectionEnd ?? a;
    ta.setRangeText(s, a, b, "end"); ta.focus(); ta.dispatchEvent(new Event("input"));
  }
  const send = $r(".es-send"), count = $r(".es-count");
  const minW = task.words ? Math.max(15, Math.round(task.words[0] * .3)) : 15;
  const forCfg = activeId; let saveT = 0;
  const upd = () => {
    const n = esWords(ta.value);
    count.querySelector("b").textContent = n;
    count.className = "es-count" + (task.words ? (n >= task.words[0] && n <= task.words[1] * 1.15 ? " in" : n > task.words[1] * 1.15 ? " over" : "") : "");
    count.title = task.words ? `Målet är ${task.words[0]}–${task.words[1]} ord` : "";
    send.disabled = n < minW;
    send.title = n < minW ? `Skriv minst ${minW} ord först` : "Lämna in för bedömning";
    const need = count.querySelector(".es-need");
    if (need) need.textContent = n < minW ? `Minst ${minW} ord för att lämna in` : "";
    ta.style.height = "auto"; ta.style.height = Math.max(220, Math.min(900, ta.scrollHeight + 4)) + "px";
  };
  if (task.words) count.append(el("small", "", ` / mål ${task.words[0]}–${task.words[1]}`));
  count.append(el("small", "es-need", ""));
  ta.oninput = () => {
    upd();
    clearTimeout(saveT);
    saveT = setTimeout(() => { saveT = 0; if (activeId === forCfg) esDraftSave(task, ta.value); }, 500);
  };
  ta.onkeydown = e => e.stopPropagation();
  upd();
  setTimeout(() => { if (ta.isConnected) { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); } }, 80);
  send.onclick = () => { clearTimeout(saveT); saveT = 0; esDraftSave(task, ta.value); esGrade(deck, task, ta.value); };
}

// ---------- Bedömningen ----------
async function esGrade(deck, task, text) {
  const root = view.querySelector(".es-view");
  const wait = el("div", "es-grading");
  if (typeof mascotEl === "function") wait.append(mascotEl("think", "es-grading-owl"));
  wait.append(el("b", "", `${mName()} läser din text …`), el("small", "muted", "Bedömningen tar en halv minut ungefär."), el("span", "pr-dots", ""));
  root.append(wait);
  root.querySelector(".es-send").disabled = true;
  try {
    const res = await esAi({ mode: "essayGrade", level: esLevel(), task: { title: task.title, prompt: task.prompt, case: task.case || null, words: task.words || null }, text }, 90000);
    if (!res || !res.grade) throw new Error("Ingen bedömning");
    const h = { id: "es" + Date.now().toString(36), at: Date.now(), level: esLevel(), task: { title: task.title, type: task.type, prompt: task.prompt, case: task.case || null, words: task.words || null, own: !!task.own }, text, res };
    save(lsKey("essays"), [h, ...esHist()].slice(0, 12));
    esDraftSave(task, null);
    const xp = ES_GRADE_XP[res.grade] ?? 6;
    if (typeof addBonusXP === "function") addBonusXP(xp);
    h.xp = xp;
    if (currentView === "essay") esResult(deck, h, false);
    else toast(`📝 Din text är bedömd: ${res.grade}`);
  } catch (e) {
    if (!wait.isConnected) return;
    wait.remove();
    root.querySelector(".es-send").disabled = false;
    toast("⚠ Kunde inte bedöma texten just nu: " + e.message);
  }
}
const ES_GRADE_WORD = { A: "Lysande!", B: "Riktigt bra!", C: "Bra jobbat!", D: "Godkänt och lite till!", E: "Godkänt!", F: "Inte godkänt än" };
function esResult(deck, h, review) {
  titleEl.textContent = "Bedömning";
  render("tpl-essay", "essay");
  goBack = () => showEssay(deck); reopen = () => esResult(deck, h, true);
  const root = view.querySelector(".es-view"), r = h.res, lang = isLanguage();
  const box = el("div", "es-res");
  // Betyget
  const top = el("div", "es-rtop g-" + r.grade);
  const badge = el("div", "es-badge"); badge.append(el("b", "", r.grade), el("small", "", "betyg"));
  const tt = el("div", "es-rtx");
  tt.append(el("b", "", ES_GRADE_WORD[r.grade] || "Bedömt"), el("small", "", `${r.score} av 100 poäng` + (!review && h.xp ? ` · +${h.xp} XP` : "")), el("span", "", h.task.title));
  top.append(badge, tt);
  box.append(top);
  if (r.summary) box.append(el("p", "es-sum", r.summary));
  // Delarna (1–5)
  if (r.criteria?.length) {
    const cats = el("div", "ph-cats es-cats");
    r.criteria.forEach((c, i) => {
      const row = el("div", "ph-cat"); row.style.setProperty("--i", i);
      row.append(el("span", "", c.name));
      const dots = el("span", "ph-dots");
      for (let d = 1; d <= 5; d++) { const dot = el("i", d <= c.score ? "on" : ""); dot.style.setProperty("--d", d); dots.append(dot); }
      row.append(dots, el("b", "", `${c.score}/5`));
      if (c.comment) row.append(el("small", "es-ccom", c.comment));
      cats.append(row);
    });
    box.append(cats);
  }
  const list = (cls, title, items, icon) => {
    if (!items?.length) return;
    const sec = el("div", "ph-gsec " + cls); sec.append(el("h4", "", title));
    const ul = el("ul", "ph-glist");
    items.forEach(t => { const li = el("li", icon); li.innerHTML = phIcon(icon); li.append(el("span", "", t)); ul.append(li); });
    sec.append(ul); box.append(sec);
  };
  list("good", "Det här var bra", r.good, "ok");
  list("bad", "Det här kan bli bättre", r.improve, "no");
  // Rättelserna
  if (r.corrections?.length) {
    const sec = el("div", "ph-gsec"); sec.append(el("h4", "", lang ? "Rättelser" : "Att rätta till"));
    r.corrections.forEach(c => {
      const d = el("div", "ph-fixc");
      if (c.wrong) d.append(el("s", "", c.wrong));
      d.append(el("b", "", c.right));
      if (c.why) d.append(el("small", "", c.why));
      sec.append(d);
    });
    box.append(sec);
  }
  // Din text rättad (ändringarna markerade)
  if (lang && r.corrected) {
    const sec = el("div", "ph-gsec es-diff"); sec.append(el("h4", "", "Din text rättad"));
    const pa = String(h.text).split(/\n+/).filter(s => s.trim()), pb = String(r.corrected).split(/\n+/).filter(s => s.trim());
    const pairs = pa.length === pb.length ? pa.map((p, i) => [p, pb[i]]) : [[pa.join(" "), pb.join(" ")]];
    pairs.forEach(([a, b]) => { const d = sbDiff(a, b); d.fixed.classList.add("es-fixed"); sec.append(d.fixed); });
    sec.append(el("small", "muted es-legend", "Grönt = rättat eller tillagt. Det som togs bort syns inte."));
    box.append(sec);
  }
  if (r.better) {
    const sec = el("div", "ph-gsec es-better"); sec.append(el("h4", "", "Så kan det låta på nästa nivå"));
    const p = el("p", "", r.better);
    if (lang) {
      const say = el("button", "ph-phbtn"); say.type = "button"; say.innerHTML = phIcon("again"); say.setAttribute("aria-label", "Lyssna");
      say.onclick = () => (typeof prPlay === "function" ? prPlay(r.better, false, say) : speak(r.better));
      p.prepend(say);
    }
    sec.append(p);
    box.append(sec);
  }
  if (r.next) box.append(el("p", "es-next", r.next));
  // Din text
  const det = el("details", "es-mine"); det.append(el("summary", "", `Din text (${esWords(h.text)} ord)`), el("div", "es-mine-tx", h.text));
  box.append(det);
  const btns = el("div", "ph-gbtns");
  const again = el("button", "ph-gb", "Skriv om texten"); again.type = "button";
  again.onclick = () => esWrite(deck, h.task, h.text);
  const next = el("button", "ph-gb go", "Ny uppgift"); next.type = "button";
  next.onclick = () => showEssay(deck);
  btns.append(again, next);
  box.append(btns);
  root.append(box);
  if (!review) {
    sfx(["A", "B", "C"].includes(r.grade) ? "complete" : "xp");
    playClass(badge, "pop");
  }
}
