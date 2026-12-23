"use strict";
// =====================================================================
//  📝 Generalrepetition: samma prov som Provläget (exam.js) – fast i klassrummet.
//  AI:n skriver provet (examGen), det delas ut på pappret på bänken (en sida per del), klockan går
//  uppe i hörnet och det finns inget facit förrän provet är inlämnat. Sedan rättar läraren med
//  rödpenna sida för sida (examGrade), sätter betyg E–A och säger vad som krävs för nästa betyg.
//  Resultatet sparas som ett vanligt prov (examFinish → syns under Provläge).
//  Ett pågående prov sparas på den här enheten i "app.grCur" och går att fortsätta från klassrummet.
// =====================================================================
const GR_CUR = "app.grCur";
if (typeof SYNC_DEVICE_ONLY !== "undefined") SYNC_DEVICE_ONLY.add(GR_CUR);
function grCur() { const e = load(GR_CUR, null); return e && Array.isArray(e.qs) && e.status === "running" && e.cfg === activeId ? e : null; }
function grSave(ex) { save(GR_CUR, ex); }
function grClear() { try { localStorage.removeItem(GR_CUR); } catch { /* inget */ } }
// Finns klassrummet och provläget här (inte i Matte)?
function grOk() { return typeof examNormalize === "function" && cfg().type !== "math" && (typeof tchOn !== "function" || tchOn()); }
function grMaterial() {
  const info = examScopeInfo({ kind: "cfg" }), prefs = examPrefs();
  return { info, material: [...info.cards, ...(prefs.deckOnly ? info.deckOnly : [])] };
}
// Knappen i klassrummet
function grLobbyRow() {
  if (!grOk()) return null;
  const cur = grCur();
  const b = el("button", "tch-btn gr-lobby" + (cur ? " go" : ""));
  b.type = "button";
  b.innerHTML = cur ? `📝 Fortsätt provet <small>${tchCut(cur.title, 28)}</small>` : `📝 Generalrepetition <small>ett riktigt prov, med klocka och betyg</small>`;
  b.onclick = () => cur ? grResume() : grSetup();
  return tchRow(b);
}

// ---------- Klassrummet för provet ----------
function grOpen() {
  if (!aiEnabled()) { aiStop("Generalrepetitionen behöver AI:n", "Generalrepetitionen"); return null; }
  titleEl.textContent = "Klassrummet";
  goBack = grQuit; reopen = null;
  render("tpl-teach", "teach");
  document.body.classList.add("tch-lesson");
  const S = tchScene({ hud: true });
  view.querySelector(".tch-view").append(S.sc);
  S.df?.classList.add("gr-on");   // på provet ligger bara pennan framme
  tchL = { S, ex: null, id: null, cur: null, sess: practiceSession(), busy: false, finished: false, gr: { phase: "setup", sheets: [], page: 0 } };
  tchL.keyH = grKey;
  document.addEventListener("keydown", tchL.keyH);
  grHud();
  return S;
}
function grHud() {
  const L = tchL, h = L?.S.hud;
  if (!h) return;
  h.replaceChildren();
  const x = el("button", "tch-hud-btn");
  x.type = "button"; x.title = "Lämna"; x.setAttribute("aria-label", "Lämna provet");
  x.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"><path d="M6 6l12 12 M18 6L6 18"/></svg>`;
  x.onclick = grQuit;
  const mid = el("div", "tch-hud-mid"), bar = el("div", "tch-hud-bar"), row = el("div", "tch-hud-row");
  bar.append(el("i"));
  const clk = el("span", "gr-hclock hidden");
  clk.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="13" r="8"/><path d="M12 13V9 M10 2.5h4"/></svg><b></b>`;
  row.append(el("b", "tch-hud-title", "📝 Generalrepetition"), clk);
  mid.append(row, bar);
  h.append(x, mid);
}
function grHudUpdate() {
  const L = tchL, st = L?.gr, ex = st?.ex;
  if (!L?.S.hud || !ex) return;
  const done = ex.qs.filter(q => examComplete(q, ex.answers[q.id])).length;
  L.S.hud.querySelector(".tch-hud-bar i")?.style.setProperty("width", Math.round(100 * done / Math.max(1, ex.qs.length)) + "%");
  const t = L.S.hud.querySelector(".tch-hud-title");
  if (t) t.textContent = "📝 " + ex.title;
}
function grKey(ev) {
  const L = tchL, st = L?.gr;
  if (!st) return;
  const t = ev.target;
  if (t?.closest?.("input, textarea, select, [contenteditable]")) return;
  if (ev.key === "ArrowDown" && st.paper && !L.S.down) { ev.preventDefault(); grPaper(); }
  else if (ev.key === "ArrowUp" && L.S.down) { ev.preventDefault(); tchLook(L.S, false); }
  else if ((ev.key === "ArrowRight" || ev.key === "ArrowLeft") && L.S.down && st.phase === "run") { ev.preventDefault(); grGoPage(st.page + (ev.key === "ArrowRight" ? 1 : -1)); }
}
async function grQuit() {
  const L = tchL, st = L?.gr;
  if (st?.phase === "run") {
    const yes = await confirmDialog({ title: "Lämna provet?", icon: "📝", ok: "Lämna", cancel: "Skriv vidare",
      text: st.ex.timed ? "Provet sparas och du kan fortsätta från klassrummet – men klockan går vidare medan du är borta." : "Provet sparas och du kan fortsätta från klassrummet." });
    if (!yes || tchL !== L) return;
    grSave(st.ex);
  }
  if (st) { st.cancelled = true; clearInterval(st.clockT); clearInterval(st.waitT); }
  tchLeave();
}

// ---------- 1. Välj prov ----------
function grSetup(pre = null) {
  if (!grOk()) { toast("Generalrepetitionen finns inte i det här ämnet"); return; }
  const S = grOpen();
  if (!S) return;
  const L = tchL, st = L.gr, prefs = examPrefs(), { material } = grMaterial();
  const focusList = examFocusList();
  st.o = {
    len: pre?.len || prefs.len || "medium",
    timed: pre?.timed ?? prefs.timed !== false,
    focus: pre?.focus || prefs.focusBy?.cfg || "mixed",
    wish: pre?.wish ?? (prefs.wishBy?.cfg || "")
  };
  if (!focusList.some(f => f.id === st.o.focus)) st.o.focus = "mixed";
  if (material.length < 3) {
    tchBoard(S, ["# Generalrepetition", "Jag behöver minst 3 kort", "att skriva ett prov om."]);
    tchSay(S, "Lägg till några kort i Mina kort först, så skriver jag ett prov åt dig.", "think");
    tchDesk(S, [tchRow(tchBtn("📒 Mina kort", () => showMyCards(), "go"), tchBtn("Tillbaka", tchLeave))]);
    return;
  }
  if (pre?.go) return grGenerate();
  tchBoard(S, ["# Generalrepetition", "Ett riktigt prov – som i skolan:", "⏱ klocka, inget facit under provet,", "och sen rättar jag med rödpenna.", { text: "Hur långt prov vill du skriva?", cls: "q" }]);
  tchSay(S, `Dags för generalrepetition! Jag skriver ett prov på dina ${material.length} kort – du väljer hur långt det ska vara.`, "proud");
  const draw = () => {
    const lens = tchRow(...EXAM_LENS.map(l => {
      const b = tchBtn(`${l.icon} ${l.name} · ${l.time} min`, () => { st.o.len = l.id; grPrefs(); draw(); }, "small gr-opt" + (st.o.len === l.id ? " on" : ""));
      b.title = l.desc; return b;
    }));
    const foc = tchRow(...focusList.map(f => {
      const b = tchBtn(`${f.icon} ${f.name}`, () => { st.o.focus = f.id; grPrefs(); draw(); }, "small gr-opt" + (st.o.focus === f.id ? " on" : ""));
      b.title = f.desc; return b;
    }));
    const tm = tchBtn(st.o.timed ? "⏱ Med klocka" : "⏱ Fri tid", () => { st.o.timed = !st.o.timed; grPrefs(); draw(); }, "small gr-opt" + (st.o.timed ? " on" : ""));
    const go = tchBtn("📝 Skriv provet", () => grGenerate(), "go");
    tchDesk(S, [lens, foc, tchRow(tm, go)]);
  };
  draw();
}
// Valen sparas som Provlägets inställningar (samma prov, samma val)
function grPrefs() {
  const st = tchL?.gr;
  if (!st?.o) return;
  const p = examPrefs();
  const { focus, ...keep } = { ...p, len: st.o.len, timed: st.o.timed, focusBy: { ...(p.focusBy || {}), cfg: st.o.focus } };
  save(lsKey("examPrefs"), keep);
}

// ---------- 2. Läraren skriver provet ----------
async function grGenerate() {
  const L = tchL, S = L.S, st = L.gr, o = st.o, { info, material } = grMaterial();
  st.phase = "gen"; st.cancelled = false; L.busy = true;
  const len = EXAM_LENS.find(l => l.id === o.len) || EXAM_LENS[1];
  const sample = shuffle(material).slice(0, 150);
  tchBoard(S, ["# Generalrepetition", { text: `${len.icon} ${len.name} prov · ${o.timed ? len.time + " minuter" : "fri tid"}`, cls: "sub" }, `Jag läser igenom ${sample.length} kort`, "och skriver frågorna …"]);
  tchSay(S, `Jag skriver ihop provet – ${len.id === "long" ? "ett långt prov tar ett par minuter" : "det tar ungefär en minut"}. Under tiden kan du ta fram pennan!`, "think");
  const t0 = Date.now(), wait = el("span", "tch-note gr-wait", "⏳ 0 s");
  tchDesk(S, [tchRow(wait, tchBtn("Avbryt", () => { st.cancelled = true; clearInterval(st.waitT); L.busy = false; grSetup(o); }, "small"))]);
  clearInterval(st.waitT);
  st.waitT = setInterval(() => { if (!wait.isConnected) return clearInterval(st.waitT); wait.textContent = `⏳ ${Math.round((Date.now() - t0) / 1000)} s`; }, 1000);
  try {
    const r = await examAi({
      mode: "examGen", job: aiJob("prov", true), cfg: aiCfgPayload(), length: o.len, focus: o.focus, kind: info.kind, title: info.name, wish: o.wish || "",
      cards: sample.map((c, i) => ({ i, f: c.sv, b: c.es }))
    }, 240000);
    clearInterval(st.waitT);
    if (tchL !== L || st.cancelled) return;
    const ex = examNormalize(r.exam, { scope: { kind: "cfg" }, info, material: sample, len: o.len, focus: o.focus, timed: o.timed });
    if (ex.qs.length < 2) throw new Error("AI:n skrev ett prov som inte gick att läsa – försök igen");
    ex.classroom = true;
    L.busy = false;
    grBegin(ex);
  } catch (e) {
    clearInterval(st.waitT);
    L.busy = false;
    if (tchL !== L || st.cancelled) return;
    tchBoard(S, ["# Hoppsan!", "Det blev inget prov den här gången.", { text: tchCut(String(e.message || e), 90), cls: "dim tsm" }]);
    tchSay(S, "Något gick snett när jag skrev provet. Ska vi försöka igen?", "sad");
    tchDesk(S, [tchRow(tchBtn("↻ Försök igen", () => grGenerate(), "go"), tchBtn("Tillbaka", () => grSetup(o)))]);
  }
}

// ---------- 3. Provet ----------
function grResume() {
  const ex = grCur();
  if (!ex) return;
  const S = grOpen();
  if (!S) return;
  tchL.gr.o = { len: ex.len, timed: ex.timed, focus: ex.focus };
  grBegin(ex, true);
}
function grBegin(ex, resumed = false) {
  const L = tchL, S = L.S, st = L.gr;
  ex.status = "running";
  ex.startedAt = ex.startedAt || Date.now();
  ex.endsAt = ex.timed ? (ex.endsAt || Date.now() + ex.minutes * 60000) : null;
  st.ex = ex; st.phase = "run"; st.page = Math.min(ex.cur || 0, ex.parts.length - 1); st.paper = true;
  grSave(ex);
  grHudUpdate();
  const total = examPtsSum(ex.max);
  tchBoard(S, [`# ${ex.title}`, { text: `${ex.qs.length} frågor · ${examFmt(total)} poäng · ${ex.parts.length} ${ex.parts.length === 1 ? "del" : "delar"}`, cls: "sub" },
    ...ex.parts.map(p => ({ text: p.title, cls: "tsm", prefix: "▸" })),
    { text: "Inget facit förrän provet är inlämnat.", cls: "yel" }]);
  if (resumed && ex.timed && Date.now() >= ex.endsAt) {
    tchSay(S, "Tiden tog slut medan du var borta – jag samlar in provet nu.", "think");
    st.sheets = ex.parts.map((p, i) => grSheet(ex, p, i));
    setTimeout(() => grSubmit(true), 1200);
    return;
  }
  const mins = ex.timed ? Math.max(1, Math.round((ex.endsAt - Date.now()) / 60000)) : 0;
  tchSay(S, resumed ? `Välkommen tillbaka! Provet fortsätter${ex.timed ? ` – ${mins} minuter kvar` : ""}.` : ex.timed ? `Provet börjar nu – du har ${ex.minutes} minuter. Lycka till!` : "Provet börjar nu – ta den tid du behöver. Lycka till!", "proud");
  sfx("bell");
  // Klockan: uppe i hörnet och stort på tavlan
  const big = el("div", "gr-bclock");
  S.board.append(big);
  st.bigClock = big;
  S.hud.querySelector(".gr-hclock")?.classList.remove("hidden");
  grClock();
  clearInterval(st.clockT);
  st.clockT = setInterval(grClock, 1000);
  st.sheets = ex.parts.map((p, i) => grSheet(ex, p, i));
  tchDesk(S, [tchRow(el("span", "tch-note tch-downhint", "▼ Tryck här nere för att titta på provet"))]);
  setTimeout(() => { if (tchL === L && st.phase === "run" && !S.down) grPaper(); }, resumed ? 1500 : 3200);
}
function grClock() {
  const L = tchL, st = L?.gr, ex = st?.ex;
  if (!ex || st.phase !== "run") return;
  const now = Date.now(), left = ex.timed ? Math.max(0, ex.endsAt - now) : now - ex.startedAt;
  const s = Math.floor(left / 1000), txt = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  const hc = L.S.hud.querySelector(".gr-hclock");
  if (hc) {
    hc.querySelector("b").textContent = txt;
    hc.classList.toggle("low", ex.timed && left < 5 * 60000);
    hc.classList.toggle("crit", ex.timed && left < 60000);
    hc.title = ex.timed ? "Tid kvar" : "Tid hittills";
  }
  if (st.bigClock) { st.bigClock.textContent = txt; st.bigClock.classList.toggle("low", ex.timed && left < 5 * 60000); }
  if (!ex.timed) return;
  // Läraren säger till när det börjar bli ont om tid
  const warn = left <= 60000 ? 1 : left <= 5 * 60000 ? 5 : 0;
  if (warn && st.warned !== warn && ex.minutes > warn) {
    st.warned = warn;
    tchSay(L.S, warn === 5 ? "Fem minuter kvar! Läs igenom dina svar." : "En minut kvar – avsluta det du skriver.", "think");
    sfx("tap");
  }
  if (left <= 0) grSubmit(true);
}
// Titta ner på provet (den sida man var på)
function grPaper() {
  const L = tchL, S = L?.S, st = L?.gr;
  if (!st?.paper || !S) return;
  grGoPage(st.page, true);
  tchLook(S, true);
}
// En sida per del: rubrik, text att läsa och frågorna med svarsrutor
function grSheet(ex, part, pi) {
  const sh = el("div", "tch-sheet gr-sheet"), sin = el("div", "tch-sin gr-sin");
  sh.append(el("i", "tch-rules"), sin);
  sh.dataset.page = pi;
  const head = el("div", "gr-phead");
  head.append(el("b", "", part.title), el("span", "gr-pno", `${pi + 1}/${ex.parts.length}`));
  sin.append(head);
  if (part.intro) sin.append(el("div", "gr-pintro", part.intro));
  if (part.text) sin.append(el("div", "gr-ptext", part.text));
  for (const id of part.qs) {
    const q = ex.qs.find(x => x.id === id), n = ex.qs.indexOf(q) + 1;
    const box = el("div", "gr-q");
    box.dataset.id = q.id;
    const qh = el("div", "gr-qh");
    qh.append(el("span", "tch-pnum", `${n}.`), document.createTextNode(" " + q.q + (q.type === "multi" ? " (flera rätt)" : "")), el("span", "gr-qpts", examPtsTxt(q.pts)));
    box.append(qh, grInput(ex, q));
    sin.append(box);
  }
  return sh;
}
// Svarsrutorna för varje frågetyp (svaren sparas som i Provläget, så att rättningen är densamma)
function grInput(ex, q) {
  const set = v => { ex.answers[q.id] = v; grDirty(); };
  const a = ex.answers[q.id];
  const tick = () => { if (tchL?.S?.down) sfx("pencil", .22); };
  if (q.type === "mc" || q.type === "tf") {
    const opts = q.type === "tf" ? ["Sant", "Falskt"] : q.options, list = el("div", "tch-po-list gr-opts");
    opts.forEach((t, i) => {
      const val = q.type === "tf" ? i === 0 : i;
      const b = el("button", "tch-po" + (a === val ? " ticked" : "")); b.type = "button";
      b.innerHTML = TCH_BOX; b.querySelector(".tch-box")?.classList.add("on"); b.append(el("span", "tch-po-t", t));
      b.dataset.i = i;
      b.onclick = () => { if (b.disabled) return; list.querySelectorAll(".tch-po").forEach(x => x.classList.toggle("ticked", x === b)); set(val); tick(); };
      list.append(b);
    });
    return list;
  }
  if (q.type === "multi") {
    const sel = new Set(Array.isArray(a) ? a : []), list = el("div", "tch-po-list gr-opts");
    q.options.forEach((t, i) => {
      const b = el("button", "tch-po" + (sel.has(i) ? " ticked" : "")); b.type = "button";
      b.innerHTML = TCH_BOX; b.querySelector(".tch-box")?.classList.add("on"); b.append(el("span", "tch-po-t", t));
      b.dataset.i = i;
      b.onclick = () => { if (b.disabled) return; if (sel.has(i)) sel.delete(i); else sel.add(i); b.classList.toggle("ticked", sel.has(i)); set([...sel].sort((x, y) => x - y)); tick(); };
      list.append(b);
    });
    return list;
  }
  if (q.type === "match") {
    const A = Array.isArray(a) ? [...a] : q.pairs.map(() => null), box = el("div", "gr-match");
    q.pairs.forEach((p, i) => {
      const row = el("label", "gr-mrow");
      const sel = el("select", "gr-sel");
      sel.append(new Option("välj …", ""));
      for (const j of q.order) sel.append(new Option(q.pairs[j][1], String(j)));
      sel.value = A[i] != null ? String(A[i]) : "";
      sel.onchange = () => { A[i] = sel.value === "" ? null : Number(sel.value); set([...A]); tick(); };
      row.append(el("span", "gr-ml", p[0]), el("span", "gr-arrow", "→"), sel);
      box.append(row);
    });
    return box;
  }
  if (q.type === "cloze") {
    const vals = Array.isArray(a) ? [...a] : q.blanks.map(() => ""), box = el("div", "gr-cloze"), txt = el("div", "gr-ctext");
    const inputs = [];
    q.text.split(/_{3,}/).forEach((t, i) => {
      txt.append(document.createTextNode(t));
      if (i >= q.blanks.length) return;
      const inp = el("input", "gr-blank");
      inp.type = "text"; inp.autocomplete = "off"; inp.spellcheck = false; inp.setAttribute("autocapitalize", "off");
      inp.value = vals[i] || "";
      inp.style.setProperty("--ch", Math.max(5, ...q.blanks[i].map(x => x.length)) + 2);
      inp.setAttribute("aria-label", `Lucka ${i + 1}`);
      inp.oninput = () => { vals[i] = inp.value; set([...vals]); };
      inp.onfocus = () => { if (tchL?.gr) tchL.gr.lastInput = inp; };
      inputs.push(inp);
      txt.append(inp);
    });
    if (q.bank?.length) {
      const bank = el("div", "gr-bank");
      for (const w of q.bank) {
        const c = el("button", "gr-chip", w); c.type = "button";
        c.onmousedown = e => e.preventDefault();
        c.onclick = () => {
          const t = inputs.find(x => x === tchL?.gr?.lastInput && !x.value.trim()) || inputs.find(x => !x.value.trim()) || tchL?.gr?.lastInput;
          if (!t || t.disabled) return;
          t.value = w; t.dispatchEvent(new Event("input")); t.focus(); tick();
        };
        bank.append(c);
      }
      box.append(bank);
    }
    box.append(txt);
    return box;
  }
  // Skriva: kortsvar, översättning, beräkning och längre svar – direkt på raderna
  const box = el("div", "tch-pa gr-pa");
  if (q.type === "translate") box.append(el("div", "gr-src", `”${q.source}”`));
  const ta = el("textarea", "tch-pin gr-pin");
  ta.rows = q.type === "long" ? 4 : q.type === "short" ? 1 : 2;
  ta.placeholder = q.type === "calc" ? "Visa hur du räknar …" : q.type === "long" ? "Skriv ditt svar här …" : "Skriv här …";
  ta.value = typeof a === "string" ? a : "";
  ta.spellcheck = false; ta.setAttribute("autocapitalize", "off");
  const wc = q.type === "long" ? el("small", "gr-wc") : null;
  const drawWc = () => { if (wc) { const n = wordCount(ta.value); wc.textContent = `${n} ord` + (q.words ? ` (${q.words[0]}–${q.words[1]})` : ""); wc.classList.toggle("ok", !!q.words && n >= q.words[0]); } };
  ta.oninput = () => { set(ta.value); grGrowTa(ta); drawWc(); };
  ta.onfocus = () => { if (tchL?.gr) tchL.gr.lastInput = ta; };
  box.append(ta);
  if (q.type === "calc" && q.unit) box.append(el("span", "gr-unit", `Svar i ${q.unit}`));
  if (wc) { drawWc(); box.append(wc); }
  requestAnimationFrame(() => grGrowTa(ta));
  return box;
}
// Skrivrutan växer rad för rad (och linjerna på pappret följer med)
function grGrowTa(ta) {
  const sp = tchL?.S?.sp || 30;
  ta.style.height = "auto";
  ta.style.height = Math.max(sp * (Number(ta.rows) || 1), Math.ceil((ta.scrollHeight - 2) / sp) * sp) + "px";
  const sh = ta.closest(".tch-sheet");
  if (sh) tchRows(sh);
}
function grDirty() {
  const st = tchL?.gr;
  if (!st?.ex) return;
  grHudUpdate();
  grTray();
  clearTimeout(st.saveT);
  st.saveT = setTimeout(() => { if (st.phase === "run") grSave(st.ex); }, 500);
}
// Bläddra mellan sidorna (delarna)
function grGoPage(i, quiet = false) {
  const L = tchL, S = L?.S, st = L?.gr;
  if (!st?.sheets?.length) return;
  i = Math.max(0, Math.min(st.sheets.length - 1, i));
  const sh = st.sheets[i], old = S.stack.querySelector(".tch-sheet:not(.away)");
  const dir = i >= st.page ? 1 : -1;
  st.page = i;
  if (st.ex) { st.ex.cur = i; if (st.phase === "run") grSave(st.ex); }
  if (old !== sh) {
    if (old) {
      if (animOn() && !quiet) {
        old.style.position = "absolute"; old.style.left = "0"; old.style.top = old.offsetTop + "px";
        old.animate([{ transform: "none", opacity: 1 }, { transform: `translate(${-dir * 110}%, 30px) rotate(${-dir * 7}deg)`, opacity: 0 }], { duration: 420, easing: "ease-in" })
          .onfinish = () => { old.remove(); old.style.position = old.style.left = old.style.top = ""; };
      } else old.remove();
      sfx("paper");
    }
    S.stack.append(sh);
    if (S.pen?.isConnected) S.stack.append(S.pen);
    if (old && animOn() && !quiet) sh.animate([{ transform: `translate(${dir * 30}px, 26px) rotate(${dir * 1.6}deg)`, opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 500, easing: "cubic-bezier(.2, .9, .3, 1)" });
    S.ds.scrollTop = 0;
    requestAnimationFrame(() => { sh.querySelectorAll(".gr-pin").forEach(grGrowTa); tchRows(sh); });
  }
  grTray();
}
// Knapparna nere vid pappret: bläddra, hur många som är besvarade och lämna in
function grTray() {
  const L = tchL, S = L?.S, st = L?.gr, ex = st?.ex;
  if (!S || !ex) return;
  if (st.phase === "review") return;
  if (st.phase !== "run") { tchTray(S, []); return; }
  const n = ex.parts.length, i = st.page, done = ex.qs.filter(q => examComplete(q, ex.answers[q.id])).length;
  const parts = [];
  const chars = isLanguage() ? (langInfo().accents || "").split(" ").filter(Boolean) : [];
  if (chars.length && ex.parts[i].qs.some(id => EXAM_TEXT_TYPES.has(ex.qs.find(q => q.id === id)?.type))) {
    const acc = el("div", "tch-acc");
    for (const ch of chars) {
      const b = el("button", "", ch); b.type = "button";
      b.onmousedown = ev => ev.preventDefault();
      b.onclick = () => {
        const inp = st.lastInput;
        if (!inp || !inp.isConnected || inp.disabled || inp.readOnly) return;
        const p0 = inp.selectionStart ?? inp.value.length, p1 = inp.selectionEnd ?? p0;
        inp.value = inp.value.slice(0, p0) + ch + inp.value.slice(p1);
        inp.focus(); inp.setSelectionRange(p0 + 1, p0 + 1);
        inp.dispatchEvent(new Event("input"));
      };
      acc.append(b);
    }
    parts.push(acc);
  }
  const prev = i > 0 ? tchBtn("← Förra", () => grGoPage(i - 1), "small") : null;
  const next = i < n - 1 ? tchBtn("Nästa sida →", () => grGoPage(i + 1), "go") : tchBtn("📤 Lämna in", () => grSubmit(false), "go");
  parts.push(tchRow(prev, el("span", "tch-note gr-count", `Sida ${i + 1} av ${n} · ${done}/${ex.qs.length} besvarade`), next));
  if (i < n - 1) { const s2 = tchRow(tchBtn("📤 Lämna in", () => grSubmit(false), "small")); s2.classList.add("small"); parts.push(s2); }
  tchTray(S, parts);
}

// ---------- 4. Lämna in och rättning ----------
async function grSubmit(auto) {
  const L = tchL, st = L?.gr, ex = st?.ex;
  if (!ex || st.phase !== "run" || (st.submitting && !auto)) return;
  if (!auto) {
    const missing = ex.qs.filter(q => !examComplete(q, ex.answers[q.id])).length;
    st.submitting = true;
    const yes = await confirmDialog({ title: "Lämna in provet?", icon: "📤", ok: "Lämna in", cancel: "Fortsätt skriva",
      text: missing ? `${missing} ${missing === 1 ? "fråga är" : "frågor är"} inte helt besvarade. När provet är inlämnat går det inte att ändra svaren.`
        : "Alla frågor är besvarade. När provet är inlämnat går det inte att ändra svaren." });
    st.submitting = false;
    if (!yes || tchL !== L || st.phase !== "run") return;
  } else document.querySelectorAll(".cdlg-bg .btn.secondary").forEach(b => b.click());
  const S = L.S;
  st.phase = "grading"; st.paper = false;
  clearInterval(st.clockT); clearTimeout(st.saveT);
  ex.status = "grading"; ex.submittedAt = Date.now(); ex.auto = !!auto;
  grClear();
  if (document.activeElement && S.df.contains(document.activeElement)) document.activeElement.blur();
  for (const sh of st.sheets) sh.classList.add("locked");
  tchTray(S, []);
  st.bigClock?.remove();
  S.hud.querySelector(".gr-hclock")?.classList.add("hidden");
  L.busy = true;
  await tchLook(S, false);
  if (tchL !== L) return;
  tchBoard(S, ["# Rättning", auto ? "Tiden är ute – pennorna ner!" : "Provet är inlämnat.", "Jag läser dina svar …"]);
  tchSay(S, auto ? "Tiden är ute! Nu rättar jag – det tar en liten stund." : "Tack! Nu rättar jag ditt prov – det tar en liten stund.", "think");
  const t0 = Date.now(), wait = el("span", "tch-note gr-wait", "📝 Läraren rättar …");
  tchDesk(S, [tchRow(wait)]);
  clearInterval(st.waitT);
  st.waitT = setInterval(() => { if (!wait.isConnected) return clearInterval(st.waitT); wait.textContent = `📝 Läraren rättar … ${Math.round((Date.now() - t0) / 1000)} s`; }, 1000);
  // Det som går att rätta direkt, sedan AI:n (samma rättning som i Provläget)
  const auto2 = {};
  for (const q of ex.qs) auto2[q.id] = examAutoGrade(q, ex.answers[q.id], ex.lang);
  let ai = null, err = null;
  try {
    ai = await examAi({
      mode: "examGrade", job: aiJob("provratt", true), cfg: aiCfgPayload(), title: ex.title,
      parts: ex.parts.map(p => ({ title: p.title, text: p.text || null })),
      questions: ex.qs.map(q => ({
        id: q.id, part: q.part, type: q.type, q: q.q + (q.type === "translate" ? `\n${q.source}` : "") + (q.type === "cloze" ? `\n${q.text}` : "") + (q.type === "match" ? "\n" + q.pairs.map(p => p[0]).join(", ") : ""),
        max: q.pts, answer: examAnswerText(q, ex.answers[q.id]) || "(inget svar)",
        correct: examCorrectText(q), auto: auto2[q.id].auto ? auto2[q.id].pts : null
      }))
    }, 180000);
  } catch (e) { err = e; }
  clearInterval(st.waitT);
  const done = examFinish(ex, auto2, ai);
  // Belöning: mer XP för högre betyg
  const bonus = { F: 5, E: 10, D: 15, C: 20, B: 25, A: 30 }[done.result.grade] || 5;
  if (typeof addBonusXP === "function") addBonusXP(bonus);
  if (typeof earnCoins === "function") earnCoins(Math.ceil(bonus / 2));
  L.busy = false;
  if (tchL !== L) { toast(`📝 Provet är rättat – betyg ${done.result.grade}. Du hittar det under Provläge.`); return; }
  if (err) toast("⚠ AI:n kunde inte rätta allt: " + (err.message || err));
  st.ex = done; st.phase = "review"; st.bonus = bonus;
  grReview();
}

// ---------- 5. Läraren rättar med rödpenna, sida för sida ----------
async function grReview() {
  const L = tchL, S = L.S, st = L.gr, ex = st.ex, R = ex.result;
  tchBoard(S, ["# Rättat!", { text: `${examFmt(R.points)} av ${examFmt(R.max)} poäng`, cls: "sub" }, "Titta på pappret – jag har", "rättat med rödpenna.", { text: "Betyget får du på slutet …", cls: "yel" }]);
  tchSay(S, "Klart! Vi går igenom provet sida för sida.", "happy");
  tchDesk(S, []);
  await new Promise(r => setTimeout(r, animOn() ? 1600 : 0));
  if (tchL !== L) return;
  st.rpage = 0;
  grGoPage(0, true);
  await tchLook(S, true);
  grMarkPage(0);
}
const GR_MARK = {
  right: `<svg viewBox="0 0 40 32" aria-hidden="true"><path d="M4 17 L14 27 L36 4"/></svg>`,
  partial: `<svg viewBox="0 0 40 32" aria-hidden="true"><path d="M4 17 L14 27 L36 4"/><path d="M12 6 L28 26"/></svg>`,
  wrong: `<svg viewBox="0 0 40 32" aria-hidden="true"><path d="M8 5 L32 28"/><path d="M32 5 L8 28"/></svg>`,
  pending: `<svg viewBox="0 0 40 32" aria-hidden="true"><path d="M14 9 C14 3, 28 3, 26 11 C25 15, 20 15, 20 20"/><path d="M20 26 L20 27"/></svg>`
};
async function grMarkPage(i) {
  const L = tchL, S = L.S, st = L.gr, ex = st.ex, R = ex.result, part = ex.parts[i], sh = st.sheets[i];
  st.page = i;
  sh.querySelectorAll("input, textarea, select, button").forEach(x => { x.disabled = true; });
  tchTray(S, [tchRow(el("span", "tch-note", "✎ Läraren rättar …"))]);
  const wait = ms => new Promise(r => setTimeout(r, animOn() ? ms : 0));
  let got = 0, max = 0;
  for (const id of part.qs) {
    if (tchL !== L || st.rpage !== i) return;
    const q = ex.qs.find(x => x.id === id), r = R.perQ[q.id] || { pts: { e: 0, c: 0, a: 0 }, verdict: "wrong" };
    const box = sh.querySelector(`.gr-q[data-id="${q.id}"]`);
    if (!box || box.dataset.marked) continue;
    box.dataset.marked = "1";
    const g = examPtsSum(r.pts), m = examPtsSum(q.pts);
    got += g; max += m;
    // Scrolla så att frågan syns medan den rättas
    const top = box.offsetTop - 30;
    if (top < S.ds.scrollTop || top + 120 > S.ds.scrollTop + S.ds.clientHeight) S.ds.scrollTo({ top: Math.max(0, top - 40), behavior: animOn() ? "smooth" : "auto" });
    const mk = el("span", "gr-mark " + r.verdict);
    mk.innerHTML = GR_MARK[r.verdict] || GR_MARK.wrong;
    box.append(mk);
    const pts = el("span", "gr-got " + r.verdict, `${examFmt(g)}/${examFmt(m)} p`);
    box.querySelector(".gr-qh").append(pts);
    sfx(r.verdict === "right" ? "pencil" : "pencil", .35);
    // Flerval: läraren ringar in det rätta alternativet
    if (q.type === "mc" || q.type === "tf") {
      const right = q.type === "tf" ? (q.answer ? 0 : 1) : q.answer;
      box.querySelector(`.tch-po[data-i="${right}"]`)?.classList.add("circled");
    } else if (q.type === "multi") for (const k of q.answers) box.querySelector(`.tch-po[data-i="${k}"]`)?.classList.add("circled");
    // Rätt svar och lärarens kommentar med rödpenna
    const lines = [];
    if (r.verdict !== "right" && !["mc", "tf", "multi"].includes(q.type) && examCorrectText(q))
      lines.push([(q.type === "long" ? "Så bedöms det: " : "Rätt: ") + tchCut(examCorrectText(q).replace(/\n/g, " · "), 260), "fix"]);
    if (r.comment) lines.push([r.comment, "cmt"]);
    if (lines.length) {
      const note = el("div", "gr-note");
      for (const [t, cls] of lines) { const d = el("div", "gr-red " + cls); tchWords(d, t); note.append(d); }
      box.append(note);
      tchRows(sh);
      const t = tchPencil(note);
      await wait(Math.max(450, t * 1000 + 250));
    } else await wait(500);
  }
  // Summan för sidan överst
  const sum = el("span", "gr-psum", `${examFmt(got)}/${examFmt(max)} p`);
  sh.querySelector(".gr-phead")?.append(sum);
  tchRows(sh);
  const last = i >= ex.parts.length - 1;
  const parts = [tchRow(i > 0 ? tchBtn("← Förra", () => grReviewGo(i - 1), "small") : null,
    el("span", "tch-note gr-count", `Sida ${i + 1} av ${ex.parts.length} · ${examFmt(got)}/${examFmt(max)} p`),
    tchBtn(last ? "Se betyget →" : "Nästa sida →", () => last ? grFinal() : grReviewGo(i + 1), "go"))];
  if (!last) { const s2 = tchRow(tchBtn("Hoppa till betyget", () => grFinal(), "small")); s2.classList.add("small"); parts.push(s2); }
  tchTray(S, parts);
}
function grReviewGo(i) {
  const st = tchL?.gr;
  if (!st) return;
  st.rpage = i;
  grGoPage(i);
  const sh = st.sheets[i];
  if (sh && !sh.querySelector(".gr-psum")) grMarkPage(i);
  else {
    const ex = st.ex, part = ex.parts[i];
    let got = 0, max = 0;
    for (const id of part.qs) { got += examPtsSum(ex.result.perQ[id]?.pts); max += examPtsSum(ex.qs.find(q => q.id === id).pts); }
    const last = i >= ex.parts.length - 1;
    tchTray(tchL.S, [tchRow(i > 0 ? tchBtn("← Förra", () => grReviewGo(i - 1), "small") : null,
      el("span", "tch-note gr-count", `Sida ${i + 1} av ${ex.parts.length} · ${examFmt(got)}/${examFmt(max)} p`),
      tchBtn(last ? "Se betyget →" : "Nästa sida →", () => last ? grFinal() : grReviewGo(i + 1), "go"))]);
  }
}
// Vad som krävs för nästa betyg (poäng, och hur många av dem på C/A- och A-nivå)
function grNextText(R, max) {
  const lim = examLimits(max), at = lim.findIndex(x => x.g === R.grade), next = lim[at + 1];
  if (!next) return null;
  const got = R.got, t = examPtsSum(got), ca = (got.c || 0) + (got.a || 0), a = got.a || 0;
  const needT = Math.max(0, next.t - t), needCA = next.ca != null ? Math.max(0, next.ca - ca) : 0, needA = next.a != null ? Math.max(0, next.a - a) : 0;
  const bits = [];
  if (needT) bits.push(`${examFmt(needT)} ${needT === 1 ? "poäng" : "poäng"} till`);
  if (needCA) bits.push(`${examFmt(needCA)} fler på C- eller A-nivå`);
  if (needA) bits.push(`${examFmt(needA)} fler på A-nivå`);
  return { g: next.g, text: bits.length ? bits.join(", ") : "lite säkrare svar på de svårare frågorna" };
}
// ---------- 6. Betyget på tavlan ----------
async function grFinal() {
  const L = tchL, S = L?.S, st = L?.gr, ex = st?.ex, R = ex?.result;
  if (!R || st.phase === "done") return;
  st.phase = "done"; L.finished = true;
  tchTray(S, []);
  await tchLook(S, false);
  if (tchL !== L) return;
  const nx = grNextText(R, ex.max), pct = Math.round(100 * R.pct);
  const lines = ["# Ditt betyg", { text: R.grade, cls: "gr-grade g-" + R.grade }, { text: `${examFmt(R.points)} av ${examFmt(R.max)} poäng · ${pct} %`, cls: "sub" }];
  if (nx) lines.push({ text: `Till ${nx.g}: ${nx.text}`, cls: "yel" });
  else lines.push({ text: "Högsta betyget – starkt jobbat!", cls: "ok" });
  if (R.weak?.length) lines.push({ text: "Öva mer på: " + R.weak.slice(0, 2).map(w => w.area).join(", "), cls: "pink tsm" });
  else if (R.strengths?.length) lines.push({ text: "Det här kan du: " + R.strengths.slice(0, 2).join(", "), cls: "blue tsm" });
  tchBoard(S, lines);
  const good = "ABC".includes(R.grade);
  let say = R.grade === "F" ? "Det blev inte godkänt den här gången – men nu vet vi precis vad vi ska öva på." : good ? `${R.grade}! Riktigt bra jobbat.` : `${R.grade} – godkänt!`;
  if (nx) say += ` För ${nx.g} behöver du ${nx.text}.`;
  if (R.weak?.[0]?.advice) say += ` Tips: ${R.weak[0].advice}`;
  else if (R.summary) say += " " + R.summary;
  tchSay(S, tchCut(say, 420), R.grade === "F" ? "sad" : good ? "celebrate" : "happy");
  sfx(R.grade === "F" ? "fail" : "complete", "AB".includes(R.grade) ? 1 : "CD".includes(R.grade) ? .75 : .55);
  if (good && animOn() && typeof chParticles === "function") setTimeout(() => { if (S.sc.isConnected) chParticles(S.sc, S.board, { n: 34, colors: ["#ffe066", "#8ce99a", "#a5d8ff", "#ffa8c5", "#fff"], speed: 1, confetti: true }); }, 600);
  if (st.bonus && typeof showXP === "function") showXP({ gained: st.bonus }, S.board);
  tchDesk(S, [tchRow(tchBtn("📋 Hela genomgången", () => { document.removeEventListener("keydown", L.keyH); tchL = null; showExamResult(examFullAll()[ex.id] || ex); }, "go"),
    tchBtn("🔁 Nytt prov", () => { document.removeEventListener("keydown", L.keyH); grSetup(); })),
    tchRow(tchBtn("Till klassrummet", tchLeave, "small"))]);
}

// ---------- Provläget: skriv samma prov i klassrummet ----------
(function grHooks() {
  if (typeof showExamSetup !== "function") return;
  const real = showExamSetup;
  showExamSetup = function (scope = { kind: "cfg" }, back = null) {
    const r = real.call(this, scope, back);
    const start = view.querySelector("#exStart");
    if (start && scope.kind === "cfg" && grOk() && tchOut() && !view.querySelector(".pv-classroom")) {
      const b = el("button", "pv-classroom");
      b.type = "button";
      b.innerHTML = `<span class="pv-cl-ic">🎓</span><span class="pv-cl-tx"><b>Skriv provet i klassrummet</b><small>Samma prov – på pappret på bänken, och läraren rättar med rödpenna</small></span><span class="pv-cl-go">›</span>`;
      b.onclick = () => {
        if (!aiEnabled()) { aiStop("Provläget behöver AI:n – logga in eller fyll i AI-koppling under ⚙", "Provläget"); return; }
        const p = examPrefs();
        grSetup({ go: true, len: p.len, timed: p.timed !== false, focus: p.focusBy?.cfg || "mixed", wish: p.wishBy?.cfg || "" });
      };
      start.after(b);
    }
    return r;
  };
})();
