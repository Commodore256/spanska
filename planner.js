"use strict";
// =====================================================================
//  🗓 Provplaneraren – bara i kalendern, under provet
// =====================================================================
// En plan dag för dag fram till provet: hur många kort du ska öva (och hur många av dem som är nya),
// när du gör övningsprov, lektioner i klassrummet, vilodagar, dagen före och själva provdagen.
// Planen räknas om varje gång utifrån hur långt du har kommit – missar du en dag fördelas resten
// på dagarna som är kvar. Dagens uppgifter bockas av av sig själva när du har gjort dem (eller för hand).
// Sparas på provet (app.exams, synkas): ex.planner = { wd: [mån … sön], min: minuter per dag, done: { "YYYY-MM-DD": [uppgift] } }

const PRP_WD = ["Mån", "Tis", "Ons", "Tor", "Fre", "Lör", "Sön"];
const PRP_MIN = [10, 15, 20, 30, 45, 60];
const PRP_PER_MIN = 3;                 // ungefär så många kortsvar hinner man per minut
const prpOpen = new Set();             // prov där hela planen är utfälld
const prpEdit = new Set();             // prov där inställningarna är öppna

function prpCfg(ex) {
  const p = ex.planner || {};
  return {
    wd: Array.isArray(p.wd) && p.wd.length === 7 ? p.wd.map(Boolean) : [true, true, true, true, true, true, true],
    min: PRP_MIN.includes(p.min) ? p.min : 20,
    done: p.done && typeof p.done === "object" && !Array.isArray(p.done) ? p.done : {}
  };
}
function prpSave(ex, fn) {
  const list = examsLoad(), e = list.find(x => x.id === ex.id);
  if (!e) return;
  const p = prpCfg(e);
  fn(p);
  // Gamla bockar (före idag) behövs inte
  const today = todayKey();
  for (const k of Object.keys(p.done)) if (k < today || !(p.done[k] || []).length) delete p.done[k];
  e.planner = p;
  examsSave(list);
  ex.planner = p;
}
function prpWd(k) { return (keyToDate(k).getDay() + 6) % 7; }
function prpAddDays(k, n) { const d = keyToDate(k); d.setDate(d.getDate() + n); return dayKey(d); }
function prpShort(k) {
  const d = keyToDate(k);
  return `${PRP_WD[prpWd(k)].toLowerCase()} ${d.getDate()}/${d.getMonth() + 1}`;
}
// Har man gjort något av det här på dagen k? (kort i provets konfig, ett övningsprov, en lektion)
function prpAnswers(ex, k) { const d = getDays()[k]; return d?.c?.[ex.cfg]?.n || 0; }
function prpDidTest(ex, k) {
  const h = load(keyFor(ex.cfg, "examHist"), []);
  return Array.isArray(h) && h.some(x => x && x.at && todayKey(new Date(x.at)) === k);
}
function prpDidLesson(ex, k) {
  if (typeof tchGet !== "function" || typeof tchCtxId !== "function") return false;
  try { return (tchGet(tchCtxId(ex), ex.cfg).hist || []).some(x => x && x.at && todayKey(new Date(x.at)) === k); } catch { return false; }
}
function prpTeacher(ex) {
  const c = configs.find(x => x.id === ex.cfg);
  return !!c && typeof tchOut === "function" && tchOut(c) && aiEnabled();
}

// ---------- Planen ----------
function prpBuild(ex) {
  const P = prpCfg(ex), today = todayKey(), n = Math.max(0, daysUntil(ex.date));
  const list = examCards(ex), prog = examProgress(ex);
  const fresh = list.filter(c => !((c.box || 0) > 0) && !((c.seen || 0) > 0)).length;
  const steps = list.reduce((t, c) => t + Math.max(0, KNOWN_BOX - (c.box || 0)), 0);
  const days = [];
  for (let i = 0; i <= n; i++) {
    const k = prpAddDays(today, i);
    days.push({ k, i, wd: prpWd(k), kind: i === n ? "exam" : P.wd[prpWd(k)] ? "study" : "rest", tasks: [], tip: "" });
  }
  let study = days.filter(d => d.kind === "study");
  let forced = false;
  // Inga plugg-dagar kvar men provet är inte idag: plugga idag ändå
  if (!study.length && n > 0) { days[0].kind = "study"; study = [days[0]]; forced = true; }
  const S = study.length;
  const learnN = S <= 2 ? S : Math.max(1, Math.ceil(S * 0.6));
  const tests = new Set();
  if (S >= 4) { tests.add(study[Math.floor(S * 0.55)].k); tests.add(study[S - 2].k); }
  else if (S >= 2) tests.add(study[S - 2].k);
  else if (S === 1) tests.add(study[0].k);
  // Hur många svar varje plugg-dag (fler när man lär in, färre dagen före)
  const need = list.length ? (prog.done ? 0 : Math.round(steps * 1.3)) : 0;
  const w = d => (d.i === n - 1 ? 0.5 : tests.has(d.k) ? 0.7 : study.indexOf(d) < learnN ? 1.2 : 1);
  const sumW = study.reduce((t, d) => t + w(d), 0) || 1;
  const newPer = learnN && fresh ? Math.ceil(fresh / learnN) : 0;
  const teach = prpTeacher(ex);
  let lessonNo = 0;
  study.forEach((d, si) => {
    if (list.length) {
      const N = Math.max(prog.done ? 10 : 8, Math.ceil(need * w(d) / sumW));
      const nw = si < learnN && newPer ? Math.min(newPer, N) : 0;
      d.tasks.push({ id: "p", kind: "practice", target: N, text: `Öva ${N} kort` + (nw ? ` – varav ca ${nw} nya` : prog.done ? " – repetition" : "") });
    }
    if (teach && si < learnN && si % 2 === 0) { d.tasks.push({ id: "l", kind: "lesson", text: "Lektion i klassrummet", first: lessonNo === 0 }); lessonNo++; }
    if (tests.has(d.k)) d.tasks.push({ id: "t", kind: "test", text: "Gör ett övningsprov i Provläget" });
    if (d.i === n - 1) { d.tasks.push({ id: "r", kind: "review", text: "Lätt repetition av det du har svårast för" }); d.tip = "Sov gott i natt – sömnen sparar det du har lärt dig."; }
    if (!list.length && !d.tasks.length) d.tasks.push({ id: "p", kind: "practice", text: "Plugga på det som kommer på provet" });
    d.phase = tests.has(d.k) ? "test" : d.i === n - 1 ? "final" : si < learnN ? "learn" : "repeat";
  });
  const ex0 = days[days.length - 1];
  ex0.tasks.push({ id: "w", kind: "warm", text: "Värm upp 5–10 minuter med de svåraste korten" });
  ex0.tip = "Ät frukost, ta med penna – och lycka till!";
  ex0.phase = "exam";
  days.filter(d => d.kind === "rest").forEach(d => { d.phase = "rest"; });
  // Bockar: för hand eller av sig själva (bara idag går att räkna ut)
  for (const d of days) for (const t of d.tasks) {
    t.manual = (P.done[d.k] || []).includes(t.id);
    t.auto = false;
    if (d.k === today) {
      if (t.kind === "practice" && t.target) { t.count = prpAnswers(ex, today); t.auto = t.count >= t.target; }
      if (t.kind === "test") t.auto = prpDidTest(ex, today);
      if (t.kind === "lesson") t.auto = prpDidLesson(ex, today);
    }
    t.done = t.manual || t.auto;
  }
  const perStudy = S ? Math.round(need / S) : 0;
  return { days, P, prog, fresh, steps, S, n, forced, perStudy, cap: P.min * PRP_PER_MIN, cards: list.length };
}

// ---------- Panelen under provet ----------
function prpPanel(ex, onChange = () => {}) {
  if (!ex || daysUntil(ex.date) < 0) return null;
  const plan = prpBuild(ex), today = todayKey();
  const box = el("div", "prp");
  if (typeof klPaint === "function") klPaint(box, cfgColor(examCfg(ex)));
  // Huvudet
  const head = el("div", "prp-head");
  const ic = el("span", "prp-ic");
  ic.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4.5" width="18" height="16" rx="3" fill="#fff"/><path d="M3 9.5h18" stroke="currentColor" stroke-width="2"/><path d="M8 3v3.5M16 3v3.5" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/><path d="M8.2 15l2.4 2.4 5-5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const ht = el("div", "prp-ht");
  const doneToday = plan.days[0].tasks.filter(t => t.done).length, allToday = plan.days[0].tasks.length;
  ht.append(el("b", "", "Provplanerare"),
    el("small", "", plan.n === 0 ? "Provet är idag!" : `${plan.n} ${plan.n === 1 ? "dag" : "dagar"} kvar · ${plan.S} plugg-${plan.S === 1 ? "dag" : "dagar"}` + (plan.cards ? ` · du kan ${plan.prog.pct} %` : "")));
  const set = el("button", "prp-set"); set.type = "button";
  set.title = "Anpassa planen"; set.setAttribute("aria-label", "Anpassa planen"); set.setAttribute("aria-expanded", String(prpEdit.has(ex.id)));
  set.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h4M12 17h8" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><circle cx="16" cy="7" r="2.4" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="10" cy="17" r="2.4" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>`;
  set.onclick = e => { e.stopPropagation(); if (prpEdit.has(ex.id)) prpEdit.delete(ex.id); else prpEdit.add(ex.id); sfx("tap"); onChange(); };
  head.append(ic, ht, set);
  box.append(head);

  // Tidslinjen fram till provet: en bit per dag
  const line = el("div", "prp-line");
  line.setAttribute("role", "img");
  line.setAttribute("aria-label", `Tidslinje: ${plan.days.length} dagar fram till provet`);
  plan.days.forEach(d => {
    const seg = el("i", "pz-" + d.phase + (d.k === today ? " now" : "") + (d.tasks.length && d.tasks.every(t => t.done) ? " ok" : ""));
    seg.title = `${prpShort(d.k)}: ${PRP_PHASE[d.phase] || ""}`;
    line.append(seg);
  });
  box.append(line);
  const legend = el("div", "prp-legend");
  for (const ph of ["learn", "repeat", "test", "final", "rest", "exam"]) if (plan.days.some(d => d.phase === ph)) { const s = el("span", "lg-" + ph); s.append(el("i"), document.createTextNode(PRP_PHASE[ph])); legend.append(s); }
  box.append(legend);

  // Inställningar: vilka dagar och hur länge
  if (prpEdit.has(ex.id)) box.append(prpSettings(ex, plan, onChange));

  // Varningar
  if (plan.forced) box.append(el("p", "prp-warn", "Du har inga plugg-dagar kvar före provet – plugga idag ändå."));
  else if (plan.cards && plan.perStudy > plan.cap && plan.n > 0)
    box.append(el("p", "prp-warn", `Det är mycket att hinna: ca ${plan.perStudy} kort per plugg-dag, men på ${plan.P.min} minuter hinner man ungefär ${plan.cap}. Välj fler dagar eller längre stunder under ⚙.`));
  if (!plan.cards) box.append(el("p", "prp-note", "Lägg till kortlekar till provet (✏️ Ändra) så räknar planen ut hur mycket du ska öva varje dag."));

  // Dagarna
  const ul = el("div", "prp-days");
  const open = prpOpen.has(ex.id);
  const shown = open ? plan.days : plan.days.filter((d, i) => i < 4 || d.phase === "exam");
  let prevI = -1;
  shown.forEach(d => {
    if (d.i - prevI > 1) ul.append(el("div", "prp-gap", `… ${d.i - prevI - 1} ${d.i - prevI - 1 === 1 ? "dag" : "dagar"} till`));
    prevI = d.i;
    ul.append(prpDay(ex, d, plan, onChange));
  });
  box.append(ul);
  if (plan.days.length > shown.length || open) {
    const more = el("button", "prp-more", open ? "Visa mindre" : `Visa hela planen (${plan.days.length} dagar)`); more.type = "button";
    more.onclick = e => { e.stopPropagation(); if (open) prpOpen.delete(ex.id); else prpOpen.add(ex.id); onChange(); };
    box.append(more);
  }
  if (allToday && doneToday === allToday && plan.n > 0) {
    const yay = el("p", "prp-yay", "Allt för idag är klart – snyggt!");
    box.append(yay);
  }
  return box;
}
const PRP_PHASE = { learn: "Lära in", repeat: "Repetera", test: "Övningsprov", final: "Dagen före", rest: "Vila", exam: "Provdag" };

function prpDay(ex, d, plan, onChange) {
  const today = todayKey();
  const row = el("div", "prp-day pz-" + d.phase + (d.k === today ? " today" : ""));
  const when = el("div", "prp-when");
  when.append(el("b", "", d.k === today ? "Idag" : d.i === 1 ? "Imorgon" : PRP_WD[d.wd]), el("small", "", d.k === today || d.i === 1 ? prpShort(d.k) : `${keyToDate(d.k).getDate()}/${keyToDate(d.k).getMonth() + 1}`));
  const body = el("div", "prp-body");
  body.append(el("span", "prp-tag", PRP_PHASE[d.phase]));
  if (d.kind === "rest") body.append(el("small", "prp-rest", "Vilodag – ingen plugg (eller lite om du vill)"));
  for (const t of d.tasks) body.append(prpTask(ex, d, t, onChange));
  if (d.tip) body.append(el("small", "prp-tip", d.tip));
  row.append(when, body);
  return row;
}
function prpTask(ex, d, t, onChange) {
  const today = todayKey();
  const r = el("div", "prp-task" + (t.done ? " done" : ""));
  const cb = el("button", "tk-check prp-cb"); cb.type = "button";
  cb.setAttribute("role", "checkbox"); cb.setAttribute("aria-checked", String(!!t.done));
  cb.title = t.auto ? "Klart – du har gjort det idag" : t.done ? "Markera som inte klar" : "Markera som klar";
  cb.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7"/></svg>`;
  cb.onclick = e => {
    e.stopPropagation();
    if (t.auto) { toast("Den här bockades av själv – du har redan gjort det idag"); return; }
    prpSave(ex, p => {
      const a = new Set(p.done[d.k] || []);
      if (a.has(t.id)) a.delete(t.id); else a.add(t.id);
      p.done[d.k] = [...a];
    });
    if (!t.done) { playClass(cb, "pop"); sfx("correct", 3); }
    onChange();
  };
  const tx = el("div", "prp-tx");
  let label = t.text;
  if (t.kind === "lesson" && t.first && typeof tchGet === "function") {
    try { const nx = tchNextLesson(tchGet(tchCtxId(ex), ex.cfg)); if (nx) label += `: ${nx.title}`; } catch { /* ingen plan än */ }
  }
  tx.append(el("span", "", label));
  if (t.kind === "practice" && t.target && d.k === today) {
    const bar = el("span", "prp-bar"), fill = el("i");
    fill.style.width = Math.min(100, Math.round(100 * (t.count || 0) / t.target)) + "%";
    bar.append(fill);
    tx.append(bar, el("small", "", `${Math.min(t.count || 0, t.target)} av ${t.target} idag`));
  }
  r.append(cb, tx);
  // ▶ Gör det nu (bara idag)
  if (d.k === today) {
    const go = el("button", "prp-go"); go.type = "button";
    go.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l12-7.5z" fill="currentColor"/></svg>`;
    go.title = { practice: "Öva nu", review: "Repetera nu", warm: "Värm upp nu", test: "Till Provläget", lesson: "Till klassrummet" }[t.kind] || "Starta";
    go.setAttribute("aria-label", go.title);
    go.onclick = e => { e.stopPropagation(); prpRun(ex, t); };
    r.append(go);
  }
  return r;
}
function prpRun(ex, t) {
  if (t.kind === "lesson") { if (typeof tchGoClass === "function") tchGoClass(ex); return; }
  if (t.kind === "test") {
    if (ex.cfg !== activeId && configs.some(c => c.id === ex.cfg)) switchConfig(ex.cfg);
    const one = (ex.decks || []).length === 1 && !ex.all && typeof klDeck === "function" && klDeck(ex.decks[0]);
    if (typeof showExamSetup === "function") showExamSetup(one ? { kind: "deck", id: ex.decks[0] } : { kind: "cfg" }, () => showCalendar(ex.date));
    return;
  }
  practiceExam(ex);
}
function prpSettings(ex, plan, onChange) {
  const s = el("div", "prp-settings");
  s.onclick = e => e.stopPropagation();
  s.append(el("span", "prp-lbl", "Vilka dagar pluggar du?"));
  const wd = el("div", "prp-chips");
  PRP_WD.forEach((name, i) => {
    const b = el("button", "prp-chip" + (plan.P.wd[i] ? " on" : ""), name); b.type = "button";
    b.setAttribute("aria-pressed", String(plan.P.wd[i]));
    b.onclick = () => {
      prpSave(ex, p => { p.wd[i] = !p.wd[i]; if (!p.wd.some(Boolean)) p.wd[i] = true; });
      sfx("select"); onChange();
    };
    wd.append(b);
  });
  s.append(wd);
  s.append(el("span", "prp-lbl", "Hur länge orkar du plugga per dag?"));
  const mn = el("div", "prp-chips");
  PRP_MIN.forEach(m => {
    const b = el("button", "prp-chip" + (plan.P.min === m ? " on" : ""), `${m} min`); b.type = "button";
    b.onclick = () => { prpSave(ex, p => { p.min = m; }); sfx("select"); onChange(); };
    mn.append(b);
  });
  s.append(mn);
  return s;
}
