// =====================================================================
//  Kalender och "Plugga inför": lägg in prov och vilka kortlekar du ska kunna
// =====================================================================
// Proven sparas i "app.exams" (synkas med kontot):
//   { id, date: "YYYY-MM-DD", title, cfg, decks: [kortleks-id], all: bool, created }
// Uppgifter (utan kortlekar, t.ex. "lämna in uppsatsen") i "app.tasks": [{ id, date, title, done, created, doneAt }]
// Anteckningar på dagar i "app.calNotes": { "YYYY-MM-DD": "text" }

const MONTHS_FULL = ["januari", "februari", "mars", "april", "maj", "juni", "juli", "augusti", "september", "oktober", "november", "december"];
const DAYS_FULL = ["söndag", "måndag", "tisdag", "onsdag", "torsdag", "fredag", "lördag"];

function examsLoad() { return load("app.exams", []) || []; }
function examsSave(list) { save("app.exams", list); }

// ---------- Uppgifter och anteckningar i kalendern ----------
function tasksLoad() { const a = load("app.tasks", []); return Array.isArray(a) ? a.filter(t => t && t.id && t.date) : []; }
function tasksSave(list) { save("app.tasks", list); }
function tasksOn(k) { return tasksLoad().filter(t => t.date === k).sort((a, b) => (!!a.done - !!b.done) || (a.created || 0) - (b.created || 0)); }
function tasksOpen() { return tasksLoad().filter(t => !t.done).sort((a, b) => a.date.localeCompare(b.date) || (a.created || 0) - (b.created || 0)); }
function taskAdd(date, title) {
  const t = { id: "tk" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), date, title: String(title).trim().slice(0, 120), done: false, created: Date.now() };
  if (!t.title) return null;
  tasksSave([...tasksLoad(), t]);
  return t;
}
function taskUpdate(id, fn) { const list = tasksLoad(), t = list.find(x => x.id === id); if (!t) return null; fn(t); tasksSave(list); return t; }
function calNotes() { const n = load("app.calNotes", {}); return n && typeof n === "object" && !Array.isArray(n) ? n : {}; }
function calNoteGet(k) { return String(calNotes()[k] || ""); }
function calNoteSet(k, text) {
  const all = calNotes(), t = String(text || "").slice(0, 4000);
  if (t.trim()) all[k] = t; else delete all[k];
  save("app.calNotes", all);
}
// När en uppgift ska vara klar, i ord: "idag", "imorgon", "fredag 5 december", "2 dagar sen"
function taskWhen(t) {
  const n = daysUntil(t.date);
  if (n === 0) return "idag";
  if (n === 1) return "imorgon";
  if (n < 0) return t.done ? dayLabel(t.date) : `försenad ${-n} ${-n === 1 ? "dag" : "dagar"}`;
  return n < 7 ? DAYS_FULL[keyToDate(t.date).getDay()] : dayLabel(t.date);
}
// En uppgift som en rad med en bock. Tryck på texten för att ändra den.
function taskRow(t, { showDate = false, onChange = () => {} } = {}) {
  const late = !t.done && daysUntil(t.date) < 0;
  const row = el("div", "tk-row" + (t.done ? " done" : "") + (late ? " late" : ""));
  const cb = el("button", "tk-check"); cb.type = "button";
  cb.setAttribute("role", "checkbox"); cb.setAttribute("aria-checked", String(!!t.done));
  cb.title = t.done ? "Markera som inte klar" : "Markera som klar";
  cb.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7"/></svg>`;
  cb.onclick = e => {
    e.stopPropagation();
    const nt = taskUpdate(t.id, x => { x.done = !x.done; x.doneAt = x.done ? Date.now() : 0; });
    if (nt?.done) { playClass(cb, "pop"); burst(cb, ["✅", "✨", "⭐"], 8); sfx("correct", 3); }
    onChange();
  };
  const body = el("div", "tk-body");
  const tx = el("span", "tk-text", t.title);
  tx.title = "Tryck för att ändra";
  body.append(tx);
  if (showDate) body.append(el("small", "tk-date", (late ? "⚠️ " : "📅 ") + taskWhen(t)));
  tx.onclick = e => {
    e.stopPropagation();
    const inp = el("input", "tk-edit"); inp.type = "text"; inp.maxLength = 120; inp.value = t.title;
    inp.setAttribute("aria-label", "Ändra uppgiften");
    tx.replaceWith(inp); inp.focus(); inp.select();
    let done = false;
    const finish = ok => {
      if (done) return; done = true;
      const v = inp.value.trim();
      if (ok && v && v !== t.title) taskUpdate(t.id, x => { x.title = v.slice(0, 120); });
      onChange();
    };
    inp.onkeydown = ev => { ev.stopPropagation(); if (ev.key === "Enter") { ev.preventDefault(); finish(true); } if (ev.key === "Escape") finish(false); };
    inp.onblur = () => finish(true);
    inp.onclick = ev => ev.stopPropagation();
  };
  const del = el("button", "tk-del", "🗑"); del.type = "button"; del.title = "Ta bort uppgiften";
  del.onclick = e => {
    e.stopPropagation();
    const before = tasksLoad();
    tasksSave(before.filter(x => x.id !== t.id));
    onChange();
    undoSnack("Uppgiften är borttagen", () => { const now = tasksLoad(); if (!now.some(x => x.id === t.id)) { tasksSave([...now, t]); onChange(); } });
  };
  row.append(cb, body, del);
  return row;
}
function dayKey(d) { return todayKey(d); }
function keyToDate(k) { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d, 12); }
function daysUntil(k) { const t = new Date(); t.setHours(12, 0, 0, 0); return Math.round((keyToDate(k) - t) / 86400000); }
function dayLabel(k, withYear = false) {
  const d = keyToDate(k);
  return `${DAYS_FULL[d.getDay()]} ${d.getDate()} ${MONTHS_FULL[d.getMonth()]}` + (withYear ? " " + d.getFullYear() : "");
}
function untilText(n) { return n === 0 ? "idag!" : n === 1 ? "imorgon" : n < 0 ? `för ${-n} ${-n === 1 ? "dag" : "dagar"} sedan` : `om ${n} dagar`; }

// Kortlekar i en viss konfig (även om du inte är i den just nu)
function decksOf(cfgId) { return load(keyFor(cfgId, "kldecks"), []) || []; }
function examDeckIds(ex) {
  const all = decksOf(ex.cfg), ids = new Set();
  for (const id of ex.decks || []) { ids.add(id); all.filter(d => d.parent === id).forEach(d => ids.add(d.id)); }
  return ids;
}
// Alla kort provet gäller
function examCards(ex) {
  const ids = examDeckIds(ex);
  const list = (load(keyFor(ex.cfg, "klcards"), []) || []).filter(c => ids.has(c.deck) && c.sv && c.es);
  if (ex.all) list.push(...(load(keyFor(ex.cfg, "cards"), []) || []).filter(c => c.sv && c.es));
  return list;
}
// Hur långt du har kommit, och hur mycket du behöver öva per dag för att hinna
function examProgress(ex) {
  const list = examCards(ex), n = list.length;
  const known = list.filter(isKnown).length;
  const steps = list.reduce((t, c) => t + Math.max(0, KNOWN_BOX - (c.box || 0)), 0);
  const left = Math.max(1, daysUntil(ex.date));
  const perDay = steps ? Math.max(5, Math.ceil(steps / left)) : 0;
  return { n, known, pct: n ? Math.round(100 * known / n) : 0, perDay, done: n > 0 && !steps };
}
function upcomingExams() { return examsLoad().filter(e => daysUntil(e.date) >= 0).sort((a, b) => a.date.localeCompare(b.date)); }
function examCfg(ex) { return configs.find(c => c.id === ex.cfg) || cfg(); }
function examDeckNames(ex) {
  const all = decksOf(ex.cfg);
  const names = (ex.decks || []).map(id => all.find(d => d.id === id)?.name).filter(Boolean);
  if (ex.all) names.push("Alla kort i Mina kort");
  return names;
}

// Öva inför ett prov: korten i lekarna (och ev. Mina kort), svagaste först
function practiceExam(ex) {
  if (ex.cfg !== activeId && configs.some(c => c.id === ex.cfg)) switchConfig(ex.cfg);
  const kinds = new Set((ex.decks || []).map(id => klDeck(id)?.kind || "mixed"));
  const make = () => {
    const deck = klPracticeDeckIds(examDeckIds(ex), {
      id: "exam:" + ex.id, name: ex.title || "Prov", kind: kinds.size === 1 ? [...kinds][0] : "mixed",
      back: () => showHome(), refresh: make
    });
    if (ex.all) deck.items.push(...myCardsDeck(cards.filter(c => c.sv && c.es)).items);
    return deck;
  };
  const deck = make();
  if (!deck.items.length) { toast("Inga kort att öva – lägg in kortlekar till provet"); return showCalendar(ex.date); }
  showPracticeMenu(deck);
}

// Vad som gäller idag. Siffran kommer från provplaneraren, så att den är likadan överallt.
function examToday(ex, p) {
  if (typeof prpBuild !== "function") return `Idag: öva ca ${p.perDay} kort`;
  const d = prpBuild(ex).days[0], t = d.tasks.find(x => x.kind === "practice" && x.target);
  return t ? `Idag: öva ${t.target} kort` : d.kind === "rest" ? "Idag: vilodag" : "Idag: värm upp med de svåraste korten";
}
// ---------- Ett prov som ett kort ----------
function examCard(ex, big = false) {
  const c = examCfg(ex), p = examProgress(ex), n = daysUntil(ex.date);
  const past = n < 0;
  const card = el("div", "ex-card" + (big ? " big" : "") + (n >= 0 && n <= 2 ? " soon" : "") + (past ? " past" : ""));
  if (typeof klPaint === "function") klPaint(card, cfgColor(c));
  const count = el("div", "ex-count");
  if (past) count.append(el("b", "", String(-n)), el("small", "", -n === 1 ? "dag sedan" : "dagar sedan"));
  else count.append(el("b", "", n === 0 ? "🍀" : String(n)), el("small", "", n === 0 ? "idag" : n === 1 ? "dag kvar" : "dagar kvar"));
  const info = el("div", "ex-info");
  info.append(el("small", "ex-kicker", past ? "TIDIGARE PROV" : "PROV"), el("b", "ex-title", ex.title || "Prov"),
    el("span", "ex-when", `${c.icon || ""} ${c.name} · ${past ? "var" : "till"} ${dayLabel(ex.date)} (${untilText(n)})` + (ex.grade ? ` · 🎯 mål ${ex.grade}` : "")));
  const decks = examDeckNames(ex);
  if (decks.length) info.append(el("small", "ex-decks", "🗂️ " + decks.join(", ")));
  const bar = el("div", "ex-bar"), fill = el("i"); fill.style.width = p.pct + "%"; bar.append(fill);
  info.append(bar, el("small", "ex-goal", !p.n ? (past ? "Inga kort i provet" : "Inga kort i provet än – lägg till kortlekar")
    : past ? `${p.pct} % av korten kunde du – repetera gärna` : p.done ? `✓ Du kan alla ${p.n} kort – repetera gärna ändå!` : `Du kan ${p.pct} % · ${examToday(ex, p)}`));
  const go = el("button", "ex-go"); go.type = "button";
  go.innerHTML = `<svg viewBox="0 0 24 24"><path d="M7 4.5v15l12-7.5z" fill="currentColor"/></svg>`;
  go.title = "Plugga nu"; go.onclick = e => { e.stopPropagation(); practiceExam(ex); };
  card.append(count, info, go);
  card.onclick = () => showCalendar(ex.date);
  return card;
}

// ---------- Vy: Plugga inför ----------
function showPlan() {
  titleEl.textContent = "Plugga inför";
  goBack = showHome; reopen = showPlan;
  render("tpl-plan", "plan");
  if (typeof klFillIcons === "function") klFillIcons();
  $("#plCal").onclick = () => showCalendar();
  const sub = $("#plCal .kd-btn-text small"); if (sub) sub.textContent = "Tryck på en dag för prov, uppgifter och anteckningar";
  const up = upcomingExams(), list = $("#plList");
  $("#plHeroSub").textContent = up.length
    ? `${up.length} ${up.length === 1 ? "prov" : "prov"} framför dig. Närmast: ${up[0].title || "prov"} ${untilText(daysUntil(up[0].date))}.`
    : "Inga prov inlagda. Öppna kalendern och tryck på en dag för att lägga in ett prov, en uppgift eller en anteckning.";
  up.forEach((ex, i) => { const cd = examCard(ex, true); cd.style.setProperty("--i", i); list.append(cd); });
  if (!up.length) {
    const e = el("div", "kl-empty");
    if (typeof mascotEl === "function") e.append(mascotEl("think", "kl-empty-fig"));
    e.append(el("p", "", "När du lägger in ett prov räknar jag ut hur många kort du behöver öva varje dag för att hinna!"));
    list.append(e);
  }
  // Uppgifter som inte är klara (försenade först)
  const tks = tasksOpen();
  if (tks.length) {
    const sec = el("div", "cal-sec tk-sec pl-tasks");
    sec.append(el("b", "cal-sec-h", `✅ Uppgifter (${tks.length})`));
    const tl = el("div", "tk-list");
    const drawT = () => {
      tl.innerHTML = "";
      const open = tasksOpen();
      sec.querySelector(".cal-sec-h").textContent = `✅ Uppgifter (${open.length})`;
      open.slice(0, 30).forEach(t => {
        const r = taskRow(t, { showDate: true, onChange: drawT });
        r.classList.add("clickable"); r.title = "Öppna dagen i kalendern";
        r.onclick = () => showCalendar(t.date);
        tl.append(r);
      });
      if (!open.length) tl.append(el("small", "muted tk-empty", "Alla uppgifter är klara! 🎉"));
    };
    drawT();
    sec.append(tl);
    list.append(sec);
  }
  const past = examsLoad().filter(e => daysUntil(e.date) < 0).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 10);
  if (past.length) {
    const det = el("details", "pl-past"), sum = el("summary", "", `Tidigare prov (${past.length})`);
    det.append(sum);
    past.forEach(ex => det.append(examCard(ex)));
    list.append(det);
  }
}

// ---------- Vy: Kalender ----------
let calMonth = null;   // första dagen i månaden som visas
function showCalendar(selectKey) {
  titleEl.textContent = "Kalender";
  goBack = showHome; reopen = () => showCalendar(selected);
  render("tpl-cal", "cal");
  let selected = selectKey || todayKey();
  if (selectKey || !calMonth) { const d = keyToDate(selected); calMonth = new Date(d.getFullYear(), d.getMonth(), 1, 12); }
  if (typeof klPaint === "function") klPaint($("#calHero"), cfgColor(cfg()));

  // Alla kommande prov, närmast först (ett prov försvinner dagen efter provdagen)
  function drawExams() {
    const box = $("#calExams"), up = upcomingExams();
    box.innerHTML = "";
    if (!up.length) return;
    box.append(el("b", "cal-exams-h", `📝 Kommande prov (${up.length})`));
    up.forEach((ex, i) => {
      const cd = examCard(ex); cd.style.setProperty("--i", i);
      cd.onclick = () => { selected = ex.date; const d = keyToDate(ex.date); calMonth = new Date(d.getFullYear(), d.getMonth(), 1, 12); drawMonth(); drawDay(true); };
      box.append(cd);
    });
  }
  function drawMonth(dir = 0) {
    drawExams();
    $("#calMonth").textContent = `${MONTHS_FULL[calMonth.getMonth()]} ${calMonth.getFullYear()}`;
    const grid = $("#calGrid");
    grid.innerHTML = "";
    grid.style.setProperty("--cal-cfg", cfgColor(cfg()));   // ämnets färg bakom dagarna som har varit
    ["Mån", "Tis", "Ons", "Tor", "Fre", "Lör", "Sön"].forEach(d => grid.append(el("span", "cal-wd", d)));
    const first = new Date(calMonth), start = (first.getDay() + 6) % 7;   // måndag först
    const day = new Date(first); day.setDate(1 - start);
    const exams = examsLoad(), today = todayKey(), tasks = tasksLoad(), notes = calNotes();
    for (let i = 0; i < 42; i++) {
      const k = dayKey(day), inMonth = day.getMonth() === calMonth.getMonth();
      const b = el("button", "cal-day" + (inMonth ? "" : " out") + (k === today ? " today" : "") + (k === selected ? " sel" : "") + (k < today ? " past" : ""));
      b.type = "button";
      b.append(el("span", "cal-num", String(day.getDate())));
      const dots = el("span", "cal-dots");
      const dayEx = exams.filter(e => e.date === k);
      for (const ex of dayEx.slice(0, 3)) { const dt = el("i"); dt.style.background = cfgColor(examCfg(ex)); dots.append(dt); }
      if (dayEx.length) b.classList.add("has-exam");
      const dayTasks = tasks.filter(t => t.date === k);
      if (dayTasks.length && dots.childElementCount < 4) {
        const open = dayTasks.filter(t => !t.done).length;
        dots.append(el("i", "tk-dot" + (open ? "" : " all-done")));
        b.title = `${dayTasks.length} ${dayTasks.length === 1 ? "uppgift" : "uppgifter"}` + (open ? ` (${open} kvar)` : " – alla klara");
      }
      if (String(notes[k] || "").trim()) b.classList.add("has-note");
      b.append(dots);
      b.onclick = () => { if (selected !== k) examOpen = false; selected = k; if (!inMonth) calMonth = new Date(day.getFullYear(), day.getMonth(), 1, 12); drawMonth(); drawDay(true); };
      grid.append(b);
      day.setDate(day.getDate() + 1);
      if (i >= 34 && day.getMonth() !== calMonth.getMonth() && day.getDay() === 1) break;
    }
    if (dir) playClass(grid, dir < 0 ? "rv-from-left" : "rv-from-right");
  }
  $("#calPrev").onclick = () => { calMonth.setMonth(calMonth.getMonth() - 1); drawMonth(-1); };
  $("#calNext").onclick = () => { calMonth.setMonth(calMonth.getMonth() + 1); drawMonth(1); };
  $("#calToday").onclick = () => { selected = todayKey(); calMonth = new Date(); calMonth.setDate(1); drawMonth(); drawDay(true); };

  // Dagen du tryckt på: anteckningen (direkt under månaden), proven och uppgifterna den dagen
  let examOpen = false;
  function drawDay(scroll = false, editId = null) {
    const box = $("#calDay");
    box.innerHTML = "";
    const n = daysUntil(selected);
    box.append(el("h3", "cal-day-h", `${dayLabel(selected, true)}`), el("small", "muted", untilText(n)));
    const exams = examsLoad().filter(e => e.date === selected);
    exams.forEach(ex => {
      if (ex.id === editId) return;
      const row = examCard(ex);
      const tools = el("div", "ex-tools");
      const ed = el("button", "btn-small", "✏️ Ändra"); ed.onclick = e => { e.stopPropagation(); drawDay(false, ex.id); };
      const del = el("button", "btn-small bad", "🗑"); del.title = "Ta bort provet";
      del.onclick = async e => {
        e.stopPropagation();
        if (!await confirmDialog({ title: `Ta bort ${ex.title || "provet"}?`, icon: "🗑️", danger: true, ok: "Ta bort", cancel: "Behåll", text: "Bara provet i kalendern tas bort – kortlekarna finns kvar." })) return;
        examsSave(examsLoad().filter(x => x.id !== ex.id)); drawMonth(); drawDay();
      };
      tools.append(ed, del);
      row.onclick = null;
      row.append(tools);
      box.append(row);
      // Provplaneraren: vad du ska göra varje dag fram till provet (planner.js)
      if (typeof prpPanel === "function" && daysUntil(ex.date) >= 0) { const pp = prpPanel(ex, () => drawDay()); if (pp) box.append(pp); }
      // Läraren: betyget du siktar på, lektionerna och det som är svårast (teacher.js)
      if (typeof tchExamPanel === "function" && daysUntil(ex.date) >= 0) { const tp = tchExamPanel(ex, () => drawDay()); if (tp) box.append(tp); }
    });
    if (editId) box.append(examForm(examsLoad().find(e => e.id === editId)));

    // Uppgifter – saker att göra som inte är plugg (lämna in, ta med, boka …)
    const tsec = el("div", "cal-sec tk-sec");
    tsec.append(el("b", "cal-sec-h", "✅ Uppgifter"));
    const tlist = el("div", "tk-list");
    const redraw = () => { drawTasks(); drawMonth(); };
    const drawTasks = () => {
      tlist.innerHTML = "";
      const list = tasksOn(selected);
      list.forEach(t => tlist.append(taskRow(t, { onChange: redraw })));
      if (!list.length) tlist.append(el("small", "muted tk-empty", "Inga uppgifter den här dagen."));
    };
    drawTasks();
    const add = el("form", "tk-add"); add.autocomplete = "off";
    const inp = el("input", "tk-add-in"); inp.type = "text"; inp.maxLength = 120;
    inp.placeholder = "Lägg till en uppgift… t.ex. Lämna in uppsatsen";
    inp.setAttribute("aria-label", "Ny uppgift");
    const addBtn = el("button", "tk-add-btn", "＋"); addBtn.type = "submit"; addBtn.title = "Lägg till uppgiften";
    add.append(inp, addBtn);
    add.onsubmit = e => {
      e.preventDefault();
      const t = taskAdd(selected, inp.value);
      if (!t) { inp.focus(); playClass(inp, "shake"); return; }
      inp.value = ""; drawTasks(); drawMonth();
      playClass(tlist.lastElementChild, "pop-in");
      inp.focus();
    };
    tsec.append(tlist, add);
    box.append(tsec);

    // Anteckning för dagen – sparas medan du skriver
    const nsec = el("div", "cal-sec nt-day");
    const nhead = el("div", "cal-sec-head");
    const nstat = el("small", "cal-note-stat", "");
    const nd = keyToDate(selected), nh = el("b", "cal-sec-h", "📝 Anteckning");
    nh.append(el("small", "cal-note-day", n === 0 ? "idag" : `${nd.getDate()} ${MONTHS_FULL[nd.getMonth()].toLowerCase()}`));
    nhead.append(nh, nstat);
    const ta = el("textarea", "cal-note"); ta.maxLength = 4000; ta.rows = 3;
    ta.placeholder = "Skriv något om dagen… t.ex. vad läraren sa, vad du ska ta med eller hur det gick.";
    ta.value = calNoteGet(selected);
    const grow = () => { ta.style.height = "auto"; ta.style.height = Math.min(360, ta.scrollHeight + 2) + "px"; };
    let nt = null; const key = selected;
    const saveNote = () => { clearTimeout(nt); nt = null; calNoteSet(key, ta.value); nstat.textContent = ta.value.trim() ? "✓ Sparat" : ""; drawMonth(); };
    ta.oninput = () => { grow(); nstat.textContent = "Sparar…"; clearTimeout(nt); nt = setTimeout(saveNote, 600); };
    ta.onblur = () => { if (nt) saveNote(); };
    ta.onkeydown = e => e.stopPropagation();
    nsec.append(nhead, ta);
    $("#calNote").replaceChildren(nsec);   // direkt under månaden
    setTimeout(grow, 0);

    // Lägg in ett prov (fälls ut när du trycker)
    if (!editId && n >= 0) {
      const openBtn = el("button", "cal-add-exam" + (examOpen ? " hidden" : ""));
      openBtn.type = "button";
      openBtn.innerHTML = `<span class="cal-add-ic">📚</span><span><b>＋ Lägg in ett prov</b><small>Välj kortlekarna du ska kunna – appen räknar ut hur mycket du ska plugga varje dag</small></span>`;
      const form = examForm(null);
      form.classList.toggle("hidden", !examOpen);
      openBtn.onclick = () => { examOpen = true; openBtn.classList.add("hidden"); form.classList.remove("hidden"); playClass(form, "pop-in"); form.querySelector("input")?.focus(); };
      box.append(openBtn, form);
    }
    if (scroll) setTimeout(() => $("#calNote")?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
  }

  function examForm(ex) {
    const f = el("div", "ex-form");
    const draft = ex ? { ...ex, decks: [...(ex.decks || [])] } : { title: "", cfg: activeId, decks: [], all: false };
    f.append(el("b", "ex-form-h", ex ? "✏️ Ändra provet" : "＋ Lägg in ett prov den här dagen"));
    const title = el("input"); title.type = "text"; title.maxLength = 60; title.value = draft.title;
    title.placeholder = "Vad har du för prov? T.ex. Spanska prov kapitel 3";
    title.oninput = () => { draft.title = title.value; };
    const tl = el("label", "field"); tl.append(el("span", "", "Prov"), title); f.append(tl);
    // Konfig
    f.append(el("span", "ex-lbl", "Ämne"));
    const cfgRow = el("div", "ex-cfgs");
    const drawCfgs = () => {
      cfgRow.innerHTML = "";
      for (const c of configs) {
        const b = el("button", "ex-cfg" + (draft.cfg === c.id ? " on" : ""), `${c.icon || ""} ${c.name}`); b.type = "button";
        b.style.setProperty("--cc", cfgColor(c));
        b.onclick = () => { if (draft.cfg !== c.id) { draft.cfg = c.id; draft.decks = []; draft.all = false; } drawCfgs(); drawDecks(); };
        cfgRow.append(b);
      }
    };
    f.append(cfgRow);
    // Kortlekar och underkortlekar
    f.append(el("span", "ex-lbl", "Vad ska du kunna till provet?"));
    const deckBox = el("div", "ex-decks-pick");
    const drawDecks = () => {
      deckBox.innerHTML = "";
      const all = decksOf(draft.cfg), tops = all.filter(d => !d.parent);
      const chip = (label, on, color, onclick, sub = false) => {
        const b = el("button", "ex-deck" + (on ? " on" : "") + (sub ? " sub" : ""), label); b.type = "button";
        if (color) b.style.setProperty("--cc", color);
        b.onclick = onclick; return b;
      };
      for (const t of tops) {
        const group = el("div", "ex-deck-group");
        const toggle = id => { const i = draft.decks.indexOf(id); if (i >= 0) draft.decks.splice(i, 1); else draft.decks.push(id); drawDecks(); };
        group.append(chip(`🗂️ ${t.name}`, draft.decks.includes(t.id), t.color, () => toggle(t.id)));
        for (const s of all.filter(d => d.parent === t.id)) {
          const inherited = draft.decks.includes(t.id);
          const b = chip(`↳ ${s.name}`, inherited || draft.decks.includes(s.id), s.color || t.color, () => { if (!inherited) toggle(s.id); }, true);
          if (inherited) { b.disabled = true; b.title = "Ingår redan eftersom hela kortleken är vald"; }
          group.append(b);
        }
        deckBox.append(group);
      }
      deckBox.append(chip("📒 Alla kort i Mina kort", draft.all, null, () => { draft.all = !draft.all; drawDecks(); }));
      if (!tops.length) deckBox.append(el("small", "muted ex-hint", "Det här ämnet har inga kortlekar än – välj Mina kort, eller skapa kortlekar under Kortlekar."));
    };
    drawCfgs(); drawDecks();
    f.append(deckBox);
    // Betyget du siktar på (läraren planerar efter det)
    f.append(el("span", "ex-lbl", "🎯 Vilket betyg siktar du på?"));
    const gradeRow = el("div", "ex-grades");
    const drawGrades = () => {
      gradeRow.innerHTML = "";
      for (const g of ["E", "D", "C", "B", "A"]) {
        const b = el("button", "ex-grade" + (draft.grade === g ? " on" : ""), g); b.type = "button";
        b.onclick = () => { draft.grade = draft.grade === g ? "" : g; drawGrades(); };
        gradeRow.append(b);
      }
    };
    drawGrades();
    f.append(gradeRow);
    const row = el("div", "ex-form-row");
    const saveBtn = el("button", "kd-btn play ex-save");
    saveBtn.innerHTML = `<span class="kd-btn-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7"/></svg></span><span class="kd-btn-text"><b>${ex ? "Spara" : "Lägg in provet"}</b><small>${dayLabel(selected)}</small></span>`;
    saveBtn.onclick = () => {
      const t = draft.title.trim();
      if (!t) { title.focus(); playClass(title, "shake"); toast("Skriv vad det är för prov"); return; }
      if (!draft.decks.length && !draft.all) { playClass(deckBox, "shake"); toast("Välj minst en kortlek (eller Mina kort)"); return; }
      const list = examsLoad();
      if (ex) Object.assign(list.find(x => x.id === ex.id) || {}, { title: t, cfg: draft.cfg, decks: draft.decks, all: draft.all, grade: draft.grade || "" });
      else list.push({ id: "ex" + Date.now().toString(36), date: selected, title: t, cfg: draft.cfg, decks: draft.decks, all: draft.all, grade: draft.grade || "", created: Date.now() });
      examsSave(list);
      toast(ex ? "Sparat" : `📅 ${t} – ${dayLabel(selected)}`);
      burst(saveBtn, ["📅", "✨", "📚"], 10);
      examOpen = false;
      drawMonth(); drawDay();
    };
    row.append(saveBtn);
    const cancel = el("button", "btn secondary", "Avbryt"); cancel.type = "button";
    cancel.onclick = () => { examOpen = false; drawDay(); };
    row.append(cancel);
    f.append(row);
    return f;
  }
  drawMonth(); drawDay();
}

// ---------- Startsidan: knappen till kalendern (+ uppgifter för idag) ----------
// Proven visas inne i kalendern, under själva kalendern.
function renderHomePlan() {
  const slot = view.querySelector("#homePlanSlot");
  if (!slot || slot.querySelector(".home-plan")) return;
  const box = el("div", "home-plan");
  const up = upcomingExams();
  const btn = el("button", "kd-btn plan-btn"); btn.type = "button"; btn.id = "btnHomeCal";
  const next = up[0];
  btn.innerHTML = `<span class="kd-btn-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3 5h18v16H3z M3 10h18 M8 3v4 M16 3v4"/></svg></span><span class="kd-btn-text"><b>Kalender</b><small></small></span><span class="kd-btn-go kl-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14 M13 5l7 7-7 7"/></svg></span>`;
  btn.querySelector("small").textContent = up.length
    ? `${up.length} ${up.length === 1 ? "prov" : "prov"} framför dig · närmast ${untilText(daysUntil(next.date))}`
    : "Tryck på en dag för prov, uppgifter och anteckningar";
  btn.onclick = () => showCalendar();
  box.append(btn);
  // Uppgifter som ska göras idag eller är försenade
  const due = tasksOpen().filter(t => daysUntil(t.date) <= 0);
  if (due.length) {
    const late = due.filter(t => daysUntil(t.date) < 0).length, today = due.length - late;
    const tb = el("button", "home-tasks" + (late ? " late" : "")); tb.type = "button";
    tb.append(el("span", "home-tasks-ic", "✅"), el("span", "home-tasks-tx",
      [today ? `${today} ${today === 1 ? "uppgift" : "uppgifter"} idag` : "", late ? `${late} försenad${late === 1 ? "" : "e"}` : ""].filter(Boolean).join(" · ")),
      el("small", "", due.slice(0, 2).map(t => t.title).join(", ") + (due.length > 2 ? " …" : "")));
    tb.onclick = () => showCalendar(todayKey());
    box.append(tb);
  }
  // Alla kommande prov, närmast först
  slot.append(box);
}
(function planInit() {
  const prev = typeof klViewChange === "function" ? klViewChange : null;
  window.klViewChange = function (name) {
    if (prev) prev(name);
    if (name === "home") setTimeout(() => currentView === "home" && renderHomePlan(), 0);
    if (name === "mycards") setTimeout(() => { const b = document.getElementById("btnPhoto"); if (b) b.onclick = showPhoto; }, 0);
  };
  if (currentView === "home") renderHomePlan();
})();
