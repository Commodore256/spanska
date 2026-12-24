"use strict";
// =====================================================================
//  🎯 Provkoll: "Du kan 32 av 40 – öva på de 8 du inte kan"
//  För en kortlek eller Mina kort. Visar en ring med hur stor del du kan,
//  orden som är kvar och två knappar: öva bara på dem, eller gör en egen
//  kortlek av dem (så kan du plugga på just det du inte kan före provet).
//  Ett ord räknas som "kan" när du svarade rätt på det senast (isKnown, samma som i resten av appen).
// =====================================================================
function pkData(scope) {
  if (scope.kind === "deck") {
    const d = klDeck(scope.id);
    const list = klDeckCards(scope.id, true).filter(c => c.sv && c.es);
    return { name: d?.name || "Kortleken", list, color: d?.color, kind: d?.kind || "mixed",
      known: isKnown, deck: d };
  }
  const list = cards.filter(c => c.sv && c.es);
  return { name: "Mina kort", list, known: c => isKnown(c), kind: isLanguage() ? "terms" : "terms" };
}
function pkOpen(scope) {
  const D = pkData(scope);
  const total = D.list.length, knownN = D.list.filter(D.known).length;
  const todo = D.list.filter(c => !D.known(c)).sort((a, b) => (b.wrong || 0) - (a.wrong || 0) || (a.box || 0) - (b.box || 0));
  const never = todo.filter(c => !(c.seen || 0)).length;
  const pct = total ? Math.round(100 * knownN / total) : 0;
  document.querySelectorAll(".ib-sheet-bg.pk").forEach(x => x.remove());
  const bg = el("div", "ib-sheet-bg pk"), sh = el("div", "ib-sheet pk-sheet");
  sh.style.setProperty("--a", "#ff922b"); sh.style.setProperty("--b", "#e8590c");
  sh.setAttribute("role", "dialog"); sh.setAttribute("aria-label", "Provkoll");
  const head = el("div", "ib-sheet-h"), back = el("button", "ib-sheet-back", "‹ Tillbaka"); back.type = "button";
  const ttl = el("div", "ib-sheet-t"); ttl.append(el("span", "ib-sheet-ic", "🎯"), el("b", "", `Provkoll · ${D.name}`));
  head.append(back, ttl);
  const body = el("div", "ib-sheet-b pk-body");
  // Ringen som fylls till hur stor del du kan
  const top = el("div", "pk-top");
  const ring = el("div", "ib-pring pk-ring");
  ring.innerHTML = `<svg viewBox="0 0 120 120"><defs><linearGradient id="pkG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffd43b"/><stop offset=".5" stop-color="#ff922b"/><stop offset="1" stop-color="#20c997"/></linearGradient></defs><circle class="bg" cx="60" cy="60" r="50"/><circle class="fg" cx="60" cy="60" r="50" style="stroke:url(#pkG)"/></svg>`;
  const rv = el("div", "ib-pring-v"), rn = el("b", "", "0"); rv.append(rn, el("small", "", `av ${total}`));
  ring.append(rv);
  const tx = el("div", "pk-tx");
  const msg = !total ? "Det finns inga kort här än." : !todo.length ? "Du kan allt! Du är redo för provet 🎉"
    : pct >= 80 ? `Nästan där – ${todo.length} kvar.` : pct >= 50 ? `Halvvägs – ${todo.length} ord kvar att lära dig.` : `${todo.length} ord kvar – börja med dem du har fel på oftast.`;
  tx.append(el("h2", "", `Du kan ${knownN} av ${total}`), el("p", "", msg));
  const chips = el("div", "pk-chips");
  chips.append(el("span", "ok", `✅ ${knownN} kan du`), el("span", "no", `🎯 ${todo.length - never} övade men inte klara`));
  if (never) chips.append(el("span", "nv", `⚪ ${never} aldrig övade`));
  tx.append(chips);
  top.append(ring, tx);
  body.append(top);
  if (todo.length) {
    // Uppskattad tid: ungefär en minut per tre ord
    body.append(el("p", "pk-time", `⏱ Ungefär ${Math.max(2, Math.round(todo.length / 3))} minuter att öva igenom ${todo.length === 1 ? "ordet" : `de ${todo.length} orden`}.`));
    const ul = el("div", "pk-list");
    const lang = isLanguage();
    todo.slice(0, 40).forEach((c, i) => {
      const r = el("div", "pk-row"); r.style.setProperty("--i", Math.min(i, 14));
      const lv = el("span", "pk-lv");
      for (let k = 0; k < KNOWN_BOX; k++) lv.append(el("i", k < (c.box || 0) ? "on" : ""));
      r.append(el("b", "", lang ? c.es : c.sv), el("span", "pk-sv", lang ? c.sv : c.es), lv);
      if (c.wrong) r.append(el("small", "pk-wrong", `✗ ${c.wrong}`));
      ul.append(r);
    });
    if (todo.length > 40) ul.append(el("p", "muted small", `+ ${todo.length - 40} till`));
    body.append(ul);
  }
  const foot = el("div", "ib-sheet-f pk-foot");
  if (todo.length) {
    const prac = el("button", "ib-sheet-ok ready pk-prac", `▶ Öva på de ${todo.length} du inte kan`); prac.type = "button";
    const mk = el("button", "ib-btn pk-mk", `🗂️ Gör en kortlek av dem`); mk.type = "button";
    prac.onclick = () => { close(); pkPractice(scope, D, todo); };
    mk.onclick = () => { const d = pkMakeDeck(scope, D, todo); if (d) { close(); toast(`🗂️ Kortleken ”${d.name}” är skapad med ${todo.length} kort`); showKortlek(d.id); } };
    foot.append(prac, mk);
  } else if (total) {
    const prac = el("button", "ib-sheet-ok ready", "▶ Öva ändå"); prac.type = "button";
    prac.onclick = () => { close(); showPracticeMenu(scope.kind === "deck" ? klPracticeDeck(scope.id) : myCardsDeck(cards)); };
    foot.append(prac);
  }
  sh.append(head, body, foot);
  bg.append(sh);
  document.body.append(bg);
  document.body.classList.add("ib-sheet-open");
  requestAnimationFrame(() => bg.classList.add("show"));
  if (!todo.length && total && typeof obConfetti === "function") body.prepend(obConfetti());
  const close = () => { bg.classList.remove("show"); bg.classList.add("hide"); document.body.classList.remove("ib-sheet-open"); document.removeEventListener("keydown", key); setTimeout(() => bg.remove(), animOn() ? 320 : 0); };
  const key = e => { if (e.key === "Escape") close(); };
  document.addEventListener("keydown", key);
  back.onclick = close;
  bg.onclick = e => { if (e.target === bg) close(); };
  // Fyll ringen
  const fg = ring.querySelector(".fg"), C = 2 * Math.PI * 50;
  fg.style.strokeDasharray = C; fg.style.strokeDashoffset = C;
  const t0 = performance.now(), Dur = animOn() ? 1100 : 0;
  const step = now => {
    const k = Dur ? Math.min(1, (now - t0) / Dur) : 1, e = 1 - Math.pow(1 - k, 3);
    rn.textContent = Math.round(knownN * e);
    fg.style.strokeDashoffset = C * (1 - (total ? knownN / total : 0) * e);
    if (k < 1) requestAnimationFrame(step); else ring.classList.add("full");
  };
  requestAnimationFrame(step);
}
// Öva bara på orden du inte kan
function pkPractice(scope, D, todo) {
  const ids = new Set(todo.map(c => c.id));
  if (scope.kind === "deck") {
    const deck = klPracticeDeck(scope.id);
    deck.items = deck.items.filter(it => ids.has(it.id));
    deck.name = `${D.name} – det du inte kan`;
    deck.refresh = () => { const d2 = klPracticeDeck(scope.id); d2.items = d2.items.filter(it => ids.has(it.id)); d2.name = deck.name; return d2; };
    showPracticeMenu(deck);
  } else {
    const deck = myCardsDeck(cards.filter(c => ids.has(c.id)));
    deck.name = "Mina kort – det du inte kan";
    showPracticeMenu(deck);
  }
}
// En egen kortlek med orden du inte kan (kopplade till originalen när det går)
function pkMakeDeck(scope, D, todo) {
  if (typeof klDecks !== "function") return null;
  let name = `Kan inte än – ${D.name}`;
  if (klDecks().some(d => sameText(d.name, name))) name += ` (${new Date().toLocaleDateString("sv-SE", { day: "numeric", month: "short" })})`;
  const deck = { id: klNewId(), name, kind: D.kind || "mixed", color: "#e8590c", icon: "target", parent: null };
  saveKlDecks([...klDecks(), deck]);
  const kl = klCards();
  for (const c of todo) {
    const src = scope.kind === "deck" ? (c.src || null) : c.id;
    kl.push({ id: klNewId(), src, deck: deck.id, sv: c.sv, es: c.es, added: Date.now(), box: 0, seen: 0, right: 0, wrong: 0, lastSeen: 0 });
  }
  saveKlCards(kl);
  sfx("add");
  return deck;
}

(function pkHooks() {
  // Kortleken: en Provkoll-knapp bland knapparna
  if (typeof showKortlek === "function") {
    const prevK = showKortlek;
    showKortlek = function (id) {
      const out = prevK.apply(this, arguments);
      const acts = view.querySelector(".kd-actions");
      if (acts && !acts.querySelector(".pk-btn") && klDeck(id)) {
        const b = el("button", "kd-btn pk-btn"); b.type = "button";
        b.innerHTML = `<span class="kd-btn-icon">🎯</span>`;
        const st = klStats(id);
        const t = el("span"); t.append(el("b", "", "Provkoll"), el("small", "", st.n ? `Du kan ${st.known} av ${st.n} – öva på resten` : "Se hur mycket du kan"));
        b.append(t);
        b.onclick = () => pkOpen({ kind: "deck", id });
        (acts.querySelector("#kdExam") || acts.firstChild).after(b);
      }
      return out;
    };
  }
  const prev = typeof klViewChange === "function" ? klViewChange : null;
  window.klViewChange = function (name) {
    if (prev) prev(name);
    // Mina kort: en liten knapp bredvid sorteringen
    if (name === "mycards") setTimeout(() => {
      const tools = view.querySelector(".list-tools");
      if (!tools || tools.querySelector(".pk-mini")) return;
      const b = el("button", "btn-small pk-mini", "🎯 Provkoll"); b.type = "button";
      b.onclick = () => pkOpen({ kind: "mine" });
      tools.append(b);
    }, 0);
    // Provläget: kolla först vad du kan
    if (name === "exam-setup") setTimeout(() => {
      const hero = view.querySelector("#exHero");
      if (!hero || view.querySelector(".pk-exam")) return;
      const b = el("button", "pk-exam"); b.type = "button";
      b.append(el("span", "", "🎯"), el("b", "", "Provkoll först"), el("small", "", "Se vad du kan – och öva på resten"));
      b.onclick = () => { const s = typeof examLastScope !== "undefined" && examLastScope ? examLastScope : { kind: "cfg" }; pkOpen(s.kind === "deck" ? { kind: "deck", id: s.id } : { kind: "mine" }); };
      hero.after(b);
    }, 0);
  };
  // Färgglad-temat: under "Plugga till prov"
  if (typeof FG_FN !== "undefined" && typeof FG_GROUPS !== "undefined") {
    FG_FN.provkoll = { name: "Provkoll", icon: "🎯", c: "#e8590c", sh: "#a13f08", d: () => "Vad kan du – och vad är kvar?", run: () => pkOpen({ kind: "mine" }) };
    const g = FG_GROUPS.find(x => x.id === "exam");
    if (g && !g.fns.includes("provkoll")) g.fns.push("provkoll");
  }
  // Provläget kommer ihåg vilken kortlek det gällde (så att Provkoll visar rätt lek)
  if (typeof showExamSetup === "function") {
    const prevE = showExamSetup;
    showExamSetup = function (scope = { kind: "cfg" }) { window.examLastScope = scope; return prevE.apply(this, arguments); };
  }
})();
