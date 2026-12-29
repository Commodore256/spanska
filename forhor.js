"use strict";
// =====================================================================
//  Förhör mig: varje ord frågas en gång, du skriver svaret själv och får veta "Du kan 14 av 18".
//  Sedan övar du bara på orden du missade. Finns i Öva och i varje kortlek, och är första steget
//  när provet är i morgon (Smart pluggande). Kräver ingen AI. Svaren räknas med samma siffra som i resten av appen (isKnown).
//  · Långa svar (förklaringar): AI:n rättar om den är på, annars jämför du själv med facit.
//  · Har två kort samma fråga (bil = el coche och el carro) duger båda svaren.
// =====================================================================
const FH_SVG = `<svg class="fh-ic" viewBox="0 0 64 64" aria-hidden="true"><path d="M14 9h36a8 8 0 0 1 8 8v20a8 8 0 0 1-8 8H32L19 56c-1.300 1.100-3 .2-3-1.500V45h-2a8 8 0 0 1-8-8V17a8 8 0 0 1 8-8z" fill="#0ca678"/><path d="M25 21.500a7.200 7.200 0 1 1 10.300 6.500c-2.200 1-3.300 2.300-3.300 4.500" fill="none" stroke="#fff" stroke-width="4.600" stroke-linecap="round"/><circle cx="32" cy="39" r="3" fill="#fff"/></svg>`;
const FH_COUNTS = [10, 20];
function fhReady(deck) { return (deck?.items || []).filter(i => i.sv && i.es); }
// Vilket håll? Språk: man skriver på språket. Ämnen: man skriver det kortaste, alltså begreppet om förklaringarna är långa.
function fhDirs(items) {
  const L = sideLabels();
  if (isLanguage()) return [["sv2es", `Skriv på ${langInfo().name.toLowerCase()}`], ["es2sv", "Skriv på svenska"], ["mix", "Blandat"]];
  return [["es2sv", `Skriv ${L.sv.toLowerCase()}`], ["sv2es", `Skriv ${L.es.toLowerCase()}`], ["mix", "Blandat"]];
}
function fhDir(items) {
  const v = load(lsKey("fhDir"), null);
  if (["sv2es", "es2sv", "mix"].includes(v)) return v;
  return isLanguage() || items.filter(i => isLongAnswer(i.es)).length <= items.length / 2 ? "sv2es" : "es2sv";
}
// Orden i förhöret. Får inte alla plats kommer de du inte kan först.
function fhPick(items, n) {
  const l = shuffle(items);
  return n >= l.length ? l : shuffle(l.sort((a, b) => (knowsBox(a.box?.()) ? 1 : 0) - (knowsBox(b.box?.()) ? 1 : 0)).slice(0, n));
}
function fhLast(deck, val) {
  const all = load(lsKey("fhLast"), {}) || {}, id = deck.id || "";
  if (!val) return all[id] || null;
  all[id] = val;
  Object.keys(all).sort((a, b) => all[b].t - all[a].t).slice(30).forEach(k => delete all[k]);
  save(lsKey("fhLast"), all);
}
function fhAgo(t) { const d = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / 864e5); return d <= 0 ? "idag" : d === 1 ? "i går" : `för ${d} dagar sedan`; }

// ---------- Startsidan ----------
function showForhor(deck0) {
  const deck = deck0.refresh ? deck0.refresh() : deck0, items = fhReady(deck);
  titleEl.textContent = "Förhör mig";
  goBack = deck0.back || showHome; reopen = () => showForhor(deck0);
  render("tpl-forhor-start", "forhor-start");
  const root = view.querySelector(".fh-start");
  $("#fhIcon").innerHTML = FH_SVG; if (typeof lbBig === "function" && lbOn()) lbBig([["#fhIcon", "quiz"]]);
  $("#fhTitle").textContent = deck.name || "Mina kort";
  const last = fhLast(deck);
  $("#fhSub").textContent = `${items.length} ord` + (last ? ` · senast ${last.r} av ${last.n}, ${fhAgo(last.t)}` : "");
  if (deck.color && typeof klPaint === "function") klPaint($("#fhHero"), deck.color);
  let n = items.length <= 30 ? items.length : 20;
  const pick = (host, opts, get, set) => {
    host.replaceChildren(...opts.map(([v, name, sub]) => {
      const b = el("button", "sm-len" + (get() === v ? " on" : "")); b.type = "button"; b.setAttribute("aria-pressed", get() === v);
      b.append(el("b", "", name)); if (sub) b.append(el("small", "", sub));
      b.onclick = () => { set(v); draw(); };
      return b;
    }));
  };
  function draw() {
    const counts = [...FH_COUNTS.filter(x => x < items.length).map(x => [x, String(x), "de du inte kan först"]), [items.length, "Alla", `${items.length} ord`]];
    $("#fhCountBox").classList.toggle("hidden", counts.length < 2);
    pick($("#fhCount"), counts, () => n, v => { n = v; });
    pick($("#fhDir"), fhDirs(items), () => fhDir(items), v => save(lsKey("fhDir"), v));
    $("#fhGo").disabled = !items.length;
    $("#fhGoSub").textContent = items.length ? `${n} ${n === 1 ? "ord" : "ord"} · varje ord en gång` : "Lägg till kort först";
  }
  $("#fhGo").onclick = () => runForhor(deck0, { n });
  draw();
  return root;
}

// Tillbaka från förhöret: till startsidan för förhöret, eller till Smart pluggande om man kom därifrån
function fhFrom(deck0) { return deck0.direct ? deck0.back : () => showForhor(deck0); }

// ---------- Förhöret ----------
function runForhor(deck0, { n = Infinity, only = null } = {}) {
  const deck = deck0.refresh ? deck0.refresh() : deck0;
  let items = fhReady(deck);
  if (only) items = items.filter(i => only.has(i.key));
  if (!items.length) { toast("Lägg till kort först"); return; }
  titleEl.textContent = "Förhör mig";
  render("tpl-forhor", "forhor");
  goBack = fhFrom(deck0); reopen = goBack;
  setupAccents(view);
  const dir = fhDir(items), queue = fhPick(items, n), total = queue.length, res = [];
  const sess = practiceSession(), L = sideLabels();
  const card = view.querySelector(".card.static"), input = $("#fhInput"), form = $("#writeForm"), fb = $("#feedback"), btnNext = $("#btnNext"), judge = $("#judgeRow"), mine = $("#fhMine");
  let cur = null, phase = "ask";   // ask → (busy/judge) → done
  const dk = addDontKnow(() => { if (phase === "ask") finish(false, "", { title: "Inga problem – här är svaret" }); });
  $("#btnSpeakQ").onclick = () => speak(cur.item.es);
  const ask = c => c.showSv ? c.item.sv : c.item.es, facit = c => c.showSv ? c.item.es : c.item.sv;

  function next() {
    if (!queue.length) return showForhorDone(deck0, res);
    const item = queue.shift();
    cur = { item, showSv: dir === "mix" ? Math.random() < 0.5 : dir === "sv2es" }; phase = "ask"; dk.show();
    const q = ask(cur), a = facit(cur), long = isLongAnswer(a), side = cur.showSv ? L.es : L.sv;
    $("#progress").textContent = `${res.length + 1} / ${total}`; setPbar(res.length, total);
    $("#promptLang").textContent = promptLabel(cur.showSv);
    $("#prompt").textContent = mcPrompt(q, a); $("#prompt").classList.toggle("long", q.length > 60);
    $("#btnSpeakQ").classList.toggle("hidden", !isLanguage() || cur.showSv);
    input.value = ""; input.disabled = false; input.rows = long ? 4 : 1; input.classList.toggle("long", long);
    input.lang = cur.showSv && isLanguage() ? cfg().lang : "sv";
    input.placeholder = isLanguage() ? (cur.showSv ? `Skriv på ${langInfo().name.toLowerCase()}…` : "Skriv på svenska…") : `Skriv ${side.toLowerCase()}…`;
    form.classList.remove("hidden"); fb.className = "feedback hidden"; fb.replaceChildren();
    [btnNext, judge, mine].forEach(x => x.classList.add("hidden"));
    playClass(card, "deal-in"); input.focus(); sess.mark();
  }
  function facitBox(cls, title, extra) {
    fb.className = "feedback " + cls; fb.replaceChildren(el("b", "", title));
    if (extra) fb.append(extra);
    const f = el("div", "hard-facit"); f.append(el("small", "", "Rätt svar:"), el("span", "", facit(cur))); fb.append(f);
    playClass(fb, "pop-in");
  }
  function finish(ok, given, { title, cls, extra = null, own = false, how = null, read = 0, ai = null } = {}) {
    phase = "done"; dk.hide(); input.disabled = true;
    const c = cur, r = { item: c.item, ok, given, q: ask(c), a: facit(c) };
    res.push(r);
    sess.log({ ...histEntry(c, given, ok, how), ai });
    sess.answer(c.item, ok, card, "write", false, false, ok ? { kind: "write", q: r.q, a: r.a } : null);
    setPbar(res.length, total);
    if (title) facitBox(cls || (ok ? "ok" : "no"), title, extra);
    playClass(card, ok ? "pop" : "shake");
    if (ok) burst(card, ["✨", "⭐", "🎉", "💫"], 10);
    if (isLanguage()) speak(c.item.es);
    // Skrev du ett annat ord som också är rätt? Då ändrar du själv.
    mine.classList.toggle("hidden", !own);
    mine.onclick = () => {
      if (r.ok) return;
      r.ok = true; c.item.lift?.(true); mine.classList.add("hidden");
      if (typeof smNoteOther === "function") smNoteOther(c.item, true, "write");
      facitBox("almost", "✓ Räknas som rätt");
    };
    btnNext.textContent = queue.length ? "Nästa →" : "Se resultatet →";
    revealNext(btnNext, ok, fb, read);
  }
  input.onkeydown = e => { if (e.key === "Enter" && !e.shiftKey && (!input.classList.contains("long") || e.ctrlKey || e.metaKey)) { e.preventDefault(); form.requestSubmit(); } };
  form.onsubmit = async e => {
    e.preventDefault();
    if (phase === "done") return next();
    if (phase !== "ask") return;
    const given = input.value.trim(), a = facit(cur), q = ask(cur);
    if (!given) { toast("Skriv ett svar – eller tryck på ”Jag vet inte”"); input.focus(); return; }
    // Kort med samma fråga: alla deras svar duger
    const alts = [a, ...items.filter(i => i !== cur.item && sameText(ask({ item: i, showSv: cur.showSv }), q)).map(i => facit({ item: i, showSv: cur.showSv }))];
    if (!isLongAnswer(a)) {
      const all = alts.map(x => check(given, x, cur.showSv ? "es" : "sv")), r = all.includes("ok") ? "ok" : all.includes("almost") ? "almost" : "no";
      if (r === "no" && aiShort(a, given, cur.showSv)) {   // kan vara rätt med egna ord
        phase = "busy"; input.disabled = true; dk.hide();
        fb.className = "feedback pending"; fb.textContent = "🤖 AI:n rättar ditt svar…";
        const was = cur, g = await aiShortGrade(q, a, given);
        if (cur !== was || !alive(fb)) return;
        if (g) {
          const gok = aiOk(g);
          return finish(gok, given, { title: gok ? "✓ Rätt!" : "✗ Inte riktigt", extra: aiFbBox({ ...g, ok: gok }), own: !gok, read: aiReadMs(q, g, a), ai: { ok: gok, score: g.score, good: g.good, missing: g.missing, feedback: g.feedback } });
        }
      }
      return finish(r !== "no", given, { title: r === "ok" ? "✓ Rätt!" : r === "almost" ? "✓ " + almostText(a).split(":")[0] : "✗ Fel", cls: r === "almost" ? "almost" : "", own: r === "no", read: r === "no" ? Math.min(6000, 200 * wordCount(a)) : 0 });
    }
    if (alts.some(x => sameAsFacit(given, x))) return finish(true, given, { title: "✓ Rätt!" });
    phase = "busy"; input.disabled = true; dk.hide();
    const was = cur;
    if (aiEnabled() && navigator.onLine) {
      fb.className = "feedback pending"; fb.textContent = "🤖 AI:n rättar ditt svar…";
      try {
        const g = await aiGrade(q, a, given);
        if (cur !== was || !alive(fb)) return;
        const gok = aiOk(g);
        return finish(gok, given, { title: gok ? "✓ Rätt!" : "✗ Inte riktigt", extra: aiFbBox({ ...g, ok: gok }), own: !gok, read: aiReadMs(q, g, a), ai: { ok: gok, score: g.score, good: g.good, missing: g.missing, feedback: g.feedback } });
      } catch (err) { if (cur !== was || !alive(fb)) return; }
    }
    phase = "judge"; facitBox("pending", "Jämför med facit. Hade du rätt?"); judge.classList.remove("hidden");
    const j = ok => { if (phase !== "judge") return; judge.classList.add("hidden"); finish(ok, given, { how: "self" }); };
    $("#btnJudgeYes").onclick = () => j(true); $("#btnJudgeNo").onclick = () => j(false);
  };
  btnNext.onclick = next;
  next();
}

// ---------- Resultatet ----------
function fhMissDeck(deck0, keys, n) {
  const mk = () => {
    const d = deck0.refresh ? deck0.refresh() : deck0;
    return { ...d, id: (d.id || "") + "|missade", name: `${n} ord du missade`, all: true, dir: isLanguage() ? fhDir(d.items) : null, items: d.items.filter(i => keys.has(i.key)), back: fhFrom(deck0), refresh: mk };
  };
  return mk();
}
function showForhorDone(deck0, res) {
  const n = res.length, right = res.filter(r => r.ok).length, miss = res.filter(r => !r.ok), share = n ? right / n : 0;
  titleEl.textContent = "Förhör mig";
  render("tpl-forhor-done", "forhor-done");
  goBack = deck0.back || showHome; reopen = () => showForhor(deck0);
  fhLast(deck0, { r: right, n, t: Date.now() });
  if (typeof dcMarkDone === "function") dcMarkDone();
  if (n >= 5 && right === n) announceAch(addTotal("perfect"));
  sfx("complete", share);
  const fig = $("#fhFig"); if (typeof mascotEl === "function") fig.append(mascotEl(share >= 0.8 ? "celebrate" : share >= 0.5 ? "happy" : "think", "done-fig"));
  $("#fhScore").textContent = `Du kan ${right} av ${n}`;
  $("#fhText").textContent = !miss.length ? "Allt satt! Kör gärna ett förhör till i morgon." : share >= 0.5 ? "Bra! Nu behöver du bara öva på det du missade." : "Nu vet du precis vad du ska öva på.";
  const bar = $("#fhBar"); requestAnimationFrame(() => requestAnimationFrame(() => { bar.style.width = Math.round(100 * share) + "%"; }));
  const go = $("#fhPractice"), again = $("#fhAgain");
  if (miss.length) {
    const keys = new Set(miss.map(r => r.item.key));
    go.textContent = miss.length === 1 ? "Öva på det du missade" : `Öva på de ${miss.length} du missade`;
    go.onclick = () => { const d = fhMissDeck(deck0, keys, miss.length); if (!d.items.length) return showForhor(deck0); (isLanguage() ? runWrite : runHard)(d); };
  } else go.classList.add("hidden");
  again.onclick = () => showForhor(deck0);
  $("#fhBack").onclick = () => (deck0.back || showHome)();
  const ul = $("#fhMiss");
  $("#fhMissHead").classList.toggle("hidden", !miss.length);
  miss.forEach((r, i) => {
    const li = el("li"); li.style.setProperty("--i", Math.min(i, 12));
    li.append(el("span", "fh-q", r.q), el("b", "fh-a", r.a), el("small", "", r.given ? `Du skrev: ${r.given}` : "Du visste inte"));
    ul.append(li);
  });
  if (share >= 0.5) setTimeout(() => burst(fig, ["🎉", "⭐", "✨", "💫"], 16), 250);
}

// ---------- Knapparna i Öva och i kortleken ----------
(function fhHooks() {
  const orig = showPracticeMenu;
  showPracticeMenu = function (deck0) {
    const out = orig.apply(this, arguments);
    try {
      const at = view.querySelector(".pm-smart") || view.querySelector("#pmExam");
      if (at && !(typeof isMath === "function" && isMath(cfg()))) {
        const b = el("button", "pv-home pm-forhor"); b.type = "button"; b.id = "pmForhor";
        const ic = el("span", "pv-home-ic"); ic.innerHTML = FH_SVG;
        const n = fhReady(deck0.refresh ? deck0.refresh() : deck0).length;
        const tx = el("span", "pm-adv-text"); tx.append(el("b", "", "Förhör mig"), el("small", "", n ? "Varje ord en gång. Se direkt hur många du kan och öva på resten" : "Lägg till kort först"));
        b.append(ic, tx, el("span", "pm-adv-go", "▶"));
        b.disabled = !n; b.classList.toggle("off", !n);
        b.onclick = () => showForhor({ ...deck0, back: () => showPracticeMenu(deck0) });
        if (at.classList.contains("pm-smart")) at.after(b); else at.before(b);
      }
    } catch (e) { console.warn("Förhör mig:", e); }
    return out;
  };
  const sk = showKortlek;
  showKortlek = function (id, ...rest) {
    const r = sk(id, ...rest), b = view.querySelector("#kdForhor");
    if (b) {
      const n = fhReady(klPracticeDeck(id)).length, last = fhLast({ id: "kl:" + id });
      b.querySelector("small").textContent = !n ? "Lägg in kort i leken först" : last ? `Senast ${last.r} av ${last.n}, ${fhAgo(last.t)}` : "Varje ord en gång – se hur många du kan";
      b.disabled = !n;
      b.onclick = () => showForhor(klPracticeDeck(id));
    }
    return r;
  };
  ["forhor", "forhor-start", "forhor-done"].forEach(v => { KIND_KEEP_VIEWS.add(v); if (typeof NOTES_DECK_VIEWS !== "undefined") NOTES_DECK_VIEWS.add(v); });
  if (typeof STUDY_VIEWS !== "undefined") STUDY_VIEWS.add("forhor");
  if (typeof SYNC_SAFE_VIEWS !== "undefined") SYNC_SAFE_VIEWS.add("forhor-start");
})();
