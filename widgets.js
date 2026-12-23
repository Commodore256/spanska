"use strict";
// =====================================================================
//  📱 Widgets: en färdig mall för startsidan (Inställningar → Tema → Startsida).
//  Startsidan blir rundade widgetkort som hemskärmen på en mobil: aktivitetsringar (som Apple Fitness),
//  streak-lågan, nedräkning till nästa prov, Fortsätt där du var, läxan, dagens ord, nivå och Mina kort.
//  Tryck på ✎ Redigera (eller håll in ett kort) så vickar de – dra för att flytta, − för att gömma, + för att visa igen.
//  Sparas i "app.homeTpl" ("classic" | "widgets") och "app.homeWg" ({ order: [...], hidden: [...] }).
// =====================================================================
const WG_ALL = [
  { id: "rings", name: "Aktivitet", size: "m" },
  { id: "streak", name: "Streak", size: "s" },
  { id: "exam", name: "Nästa prov", size: "s" },
  { id: "cont", name: "Fortsätt", size: "m" },
  { id: "hw", name: "Läxa", size: "m" },
  { id: "word", name: "Dagens ord", size: "m" },
  { id: "level", name: "Nivå", size: "s" },
  { id: "cards", name: "Mina kort", size: "s" }
];
const WG_TIME_GOAL = 20;   // minuter om dagen (den blå ringen)
function homeTpl() { return load("app.homeTpl", "classic") === "widgets" ? "widgets" : "classic"; }
function wgPrefs() {
  const p = load("app.homeWg", null) || {};
  const known = WG_ALL.map(w => w.id);
  const order = (Array.isArray(p.order) ? p.order : []).filter(id => known.includes(id));
  for (const id of known) if (!order.includes(id)) order.push(id);
  return { order, hidden: (Array.isArray(p.hidden) ? p.hidden : []).filter(id => known.includes(id)) };
}
function wgSave(p) { save("app.homeWg", { order: p.order, hidden: p.hidden }); }
let wgEditing = false;
function wgEsc(t) { return String(t ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }

// ---------- Data till korten ----------
function wgToday() { return getDays()[todayKey()] || { n: 0, xp: 0 }; }
function wgNextExam() {
  if (typeof upcomingExams !== "function") return null;
  const all = upcomingExams();
  return all.find(e => !e.cfg || e.cfg === activeId) || all[0] || null;
}
// Vad "Fortsätt" gör: en påbörjad lektion i klassrummet, annars nästa nivå i äventyret
function wgContinue() {
  const cur = typeof tchOut === "function" && tchOut() ? tchCurLoad() : null;
  if (cur && cur.cfg === activeId && cur.pos > 0 && Date.now() - (cur.at || 0) < 5 * 864e5 && !cur.homework)
    return { kind: "teach", title: cur.title || "Lektionen", sub: "Lektion i klassrummet", go: () => wgGoPage("teach") };
  if (typeof advUnits === "function") {
    const units = advUnits(), node = units.length ? advStatus(units) : null;
    if (node) {
      const u = units.find(x => x.nodes.includes(node));
      return { kind: "adv", title: u ? `${u.title}` : "Äventyr", sub: typeof nodeLabel === "function" ? nodeLabel(node) : "Nästa nivå", go: () => { if (typeof pgFromAdv !== "undefined") pgFromAdv = true; runAdvLesson(node, u); } };
    }
  }
  return { kind: "practice", title: "Öva", sub: "Alla dina kort", go: () => view.querySelector("#btnHomePractice")?.click() };
}
function wgGoPage(id) {
  if (typeof pgGo === "function" && typeof pgIdx === "function" && view.querySelector(".pager") && pgIdx(id) >= 0) pgGo(pgIdx(id));
  else if (id === "adv") showAdventure();
}
// Dagens ord: samma ord hela dagen (ett nytt varje dag)
function wgWord() {
  let pool = cards.filter(c => c.sv && c.es).map(c => ({ sv: c.sv, es: c.es }));
  if (pool.length < 5 && typeof hasBuiltinDecks === "function" && hasBuiltinDecks())
    for (const d of BUILTIN_DECKS) for (const [es, sv] of visibleWords(d)) pool.push({ sv, es });
  if (!pool.length) return null;
  let h = 0;
  for (const ch of todayKey() + activeId) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return pool[h % pool.length];
}

// ---------- Korten ----------
function wgRing(r, frac, cls) {
  const C = 2 * Math.PI * r;
  return `<circle class="wg-rbg ${cls}" cx="50" cy="50" r="${r}"/><circle class="wg-rfg ${cls}" cx="50" cy="50" r="${r}" style="--c:${C.toFixed(1)};--o:${(C * (1 - Math.max(0, Math.min(1, frac)))).toFixed(1)}"/>`;
}
const WG_FLAME = `<svg class="wg-flame" viewBox="0 0 40 52" aria-hidden="true"><path class="f1" d="M20 2c3 9 14 14 14 29a14 14 0 0 1-28 0c0-7 3-11 6-15 0 5 2 8 5 9-1-9 1-16 3-23z"/><path class="f2" d="M20 22c2 5 8 8 8 15a8 8 0 0 1-16 0c0-4 2-6 4-8 0 3 1 4 3 5-1-5 0-9 1-12z"/></svg>`;
const WG_BUILD = {
  rings(w) {
    const d = wgToday(), goal = getGoal(), xpGoal = goal * 4, tGoal = goalUnit() === "min" ? getGoalMin() : WG_TIME_GOAL;
    const min = typeof studySecToday === "function" ? Math.floor(studySecToday() / 60) : 0;
    w.classList.add("dark");
    w.innerHTML = `<div class="wg-ringsvg"><svg viewBox="0 0 100 100" aria-hidden="true">${wgRing(42, d.n / goal, "r1")}${wgRing(30.5, d.xp / xpGoal, "r2")}${wgRing(19, min / tGoal, "r3")}</svg></div>
      <div class="wg-rtx"><small class="wg-lab">AKTIVITET IDAG</small>
        <span class="r1"><b>${Math.min(d.n, 999)}/${goal}</b> svar</span>
        <span class="r2"><b>${Math.min(d.xp, 9999)}/${xpGoal}</b> XP</span>
        <span class="r3"><b>${min}/${tGoal}</b> min</span></div>`;
    w.title = "Dagens mål – tryck för att ändra";
    return () => view.querySelector("#btnGoal")?.click();
  },
  streak(w) {
    const st = currentStreak(), today = todayCount() > 0, days = getDays();
    w.classList.toggle("cold", !today);
    const dots = [];
    for (let i = 6; i >= 0; i--) {
      const dt = new Date(); dt.setDate(dt.getDate() - i);
      dots.push(`<i class="${days[todayKey(dt)]?.n ? "on" : ""}${i === 0 ? " today" : ""}" title="${["sön", "mån", "tis", "ons", "tor", "fre", "lör"][dt.getDay()]}">${"SMTOTFL"[dt.getDay()]}</i>`);
    }
    w.innerHTML = `<small class="wg-lab">STREAK</small>${WG_FLAME}<b class="wg-big">${st}</b><span class="wg-sub">${st === 1 ? "dag" : "dagar"} i rad</span><span class="wg-dots">${dots.join("")}</span>`;
    w.style.setProperty("--fs", Math.min(1.35, .85 + st / 40).toFixed(2));
    w.title = today ? "Du har övat idag!" : "Öva idag för att hålla lågan vid liv";
    return () => showAch();
  },
  exam(w) {
    const ex = wgNextExam();
    if (!ex) {
      w.classList.add("none");
      w.innerHTML = `<small class="wg-lab">NÄSTA PROV</small><b class="wg-big">–</b><span class="wg-sub">Inget prov inlagt</span><span class="wg-foot">＋ Lägg till</span>`;
      return () => showCalendar();
    }
    const n = daysUntil(ex.date);
    w.innerHTML = `<small class="wg-lab">NÄSTA PROV</small><b class="wg-big">${n === 0 ? "Idag" : n}</b><span class="wg-sub">${n === 0 ? "lycka till!" : n === 1 ? "dag kvar" : "dagar kvar"}</span><span class="wg-foot">${wgEsc(ex.title || "Prov")}</span>`;
    w.classList.toggle("soon", n <= 3);
    w.title = `${ex.title || "Prov"} – ${typeof dayLabel === "function" ? dayLabel(ex.date) : ex.date}`;
    return () => showCalendar(ex.date);
  },
  cont(w) {
    const c = wgContinue();
    w.dataset.kind = c.kind;
    w.innerHTML = `<span class="wg-play" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z"/></svg></span>
      <span class="wg-ctx"><small class="wg-lab">FORTSÄTT DÄR DU VAR</small><b>${wgEsc(c.title)}</b><span>${wgEsc(c.sub)}</span></span>`;
    return c.go;
  },
  hw(w) {
    const h = typeof tchHwPending === "function" ? tchHwPending()[0] : null;
    if (!h) return null;   // ingen läxa – kortet visas inte
    w.innerHTML = `<i class="wg-pin"></i><small class="wg-lab">📌 LÄXA</small><b>${h.items.length} begrepp</b><span>${wgEsc(h.title)}</span><em>Gör läxförhöret →</em>`;
    w.classList.toggle("due", tchHwDue(h));
    return () => tchStartHw(h.id);
  },
  word(w) {
    const wd = wgWord();
    if (!wd) { w.innerHTML = `<small class="wg-lab">DAGENS ORD</small><b>Inga kort än</b><span class="wg-sub">Lägg till kort i Mina kort</span>`; return () => showMyCards(); }
    const L = sideLabels(), lang = isLanguage();
    w.innerHTML = `<div class="wg-flip"><div class="wg-face front"><small class="wg-lab">DAGENS ORD · ${wgEsc(L.es)}</small><b>${wgEsc(wd.es)}</b><span class="wg-sub">Tryck för att vända</span></div>
      <div class="wg-face back"><small class="wg-lab">${wgEsc(L.sv)}</small><b>${wgEsc(wd.sv)}</b><span class="wg-sub">${wgEsc(wd.es)}</span></div></div>` +
      (lang ? `<button class="wg-say" type="button" aria-label="Lyssna">🔊</button>` : "");
    const say = w.querySelector(".wg-say");
    if (say) say.onclick = e => { e.stopPropagation(); speak(wd.es); };
    return () => { w.classList.toggle("flipped"); sfx("flip"); if (lang && w.classList.contains("flipped")) speak(wd.es); };
  },
  level(w) {
    const xp = getXP(), lvl = levelFromXP(xp), lo = xpForLevel(lvl), hi = xpForLevel(lvl + 1);
    w.innerHTML = `<small class="wg-lab">NIVÅ</small><span class="wg-lvl">${lvl}</span><span class="wg-xpbar"><i style="--w:${Math.round(100 * (xp - lo) / (hi - lo))}%"></i></span><span class="wg-sub">${hi - xp} XP till nivå ${lvl + 1}</span>`;
    return () => showAch();
  },
  cards(w) {
    w.innerHTML = `<small class="wg-lab">MINA KORT</small><span class="wg-two"><span><b>${studiedCount()}</b><small>övade</small></span><span><b>${masteredCount()}</b><small>inlärda</small></span></span><span class="wg-sub">${cards.length} kort totalt</span>`;
    return () => showMyCards();
  }
};

// ---------- Rita startsidan ----------
function wgRender() {
  const home = view.querySelector("section.home");
  if (!home) return;
  home.querySelector(".wg-wrap")?.remove();
  const on = homeTpl() === "widgets";
  home.classList.toggle("wg-on", on);
  if (!on) return;
  const p = wgPrefs(), wrap = el("div", "wg-wrap"), head = el("div", "wg-head"), grid = el("div", "wg-grid" + (wgEditing ? " editing" : ""));
  const d = new Date();
  const ed = el("button", "wg-edit", wgEditing ? "Klar" : "✎ Redigera");
  ed.type = "button";
  ed.onclick = () => { wgEditing = !wgEditing; wgRender(); };
  head.append(el("span", "wg-date", `${["Söndag", "Måndag", "Tisdag", "Onsdag", "Torsdag", "Fredag", "Lördag"][d.getDay()]} ${d.getDate()} ${["januari", "februari", "mars", "april", "maj", "juni", "juli", "augusti", "september", "oktober", "november", "december"][d.getMonth()]}`), ed);
  let i = 0;
  for (const id of p.order) {
    if (p.hidden.includes(id)) continue;
    const def = WG_ALL.find(w => w.id === id);
    const w = el("div", `wg wg-${id} sz-${def.size}`);
    w.dataset.id = id;
    const act = WG_BUILD[id](w);
    if (act === null) continue;   // inget att visa (t.ex. ingen läxa)
    w.setAttribute("role", "button"); w.tabIndex = 0;
    w.setAttribute("aria-label", def.name);
    w.style.setProperty("--i", i++);
    w.onclick = e => { if (wgEditing || w.dataset.dragged) { delete w.dataset.dragged; return; } if (e.target.closest(".wg-say")) return; act?.(); };
    w.onkeydown = e => { if ((e.key === "Enter" || e.key === " ") && !wgEditing) { e.preventDefault(); act?.(); } };
    if (wgEditing) {
      const rm = el("button", "wg-rm", "−"); rm.type = "button"; rm.setAttribute("aria-label", `Göm ${def.name}`);
      rm.onclick = e => { e.stopPropagation(); const q = wgPrefs(); q.hidden.push(id); wgSave(q); wgRender(); };
      w.append(rm);
    }
    wgDrag(w, grid);
    grid.append(w);
  }
  wrap.append(head, grid);
  if (wgEditing) {
    const hid = p.hidden.map(id => WG_ALL.find(w => w.id === id)).filter(Boolean);
    const add = el("div", "wg-add");
    add.append(el("span", "", hid.length ? "Lägg tillbaka:" : "Dra korten för att flytta dem. − gömmer ett kort."));
    for (const h of hid) {
      const b = el("button", "chip wg-addc", "＋ " + h.name); b.type = "button";
      b.onclick = () => { const q = wgPrefs(); q.hidden = q.hidden.filter(x => x !== h.id); wgSave(q); wgRender(); };
      add.append(b);
    }
    const rs = el("button", "chip wg-addc", "↺ Standard"); rs.type = "button";
    rs.onclick = () => { wgSave({ order: WG_ALL.map(w => w.id), hidden: [] }); wgRender(); };
    add.append(rs);
    wrap.append(add);
  }
  const at = home.querySelector(".stats-panel");
  if (at) at.before(wrap); else home.prepend(wrap);
}
// Dra för att flytta (i redigeringsläget). Håll in ett kort en stund för att börja redigera.
function wgDrag(w, grid) {
  let hold = 0, sx = 0, sy = 0, drag = false, pid = null, last = null;
  w.addEventListener("pointerdown", e => {
    if (e.button !== 0 || e.target.closest(".wg-rm, .wg-say")) return;
    sx = e.clientX; sy = e.clientY; pid = e.pointerId; drag = false; last = null;
    if (!wgEditing) { hold = setTimeout(() => { hold = 0; wgEditing = true; sfx("tap"); wgRender(); }, 550); return; }
  });
  w.addEventListener("pointermove", e => {
    if (e.pointerId !== pid) return;
    const dx = e.clientX - sx, dy = e.clientY - sy;
    if (hold && Math.hypot(dx, dy) > 8) { clearTimeout(hold); hold = 0; }
    if (!wgEditing) return;
    if (!drag && Math.hypot(dx, dy) > 6) {
      drag = true; w.classList.add("dragging");
      try { w.setPointerCapture(pid); } catch { /* inget */ }
    }
    if (!drag) return;
    e.preventDefault();
    w.style.transform = `translate(${dx}px, ${dy}px) scale(1.05)`;
    // Vilket kort är under fingret? Byt plats med det (med en mjuk glidning för de andra)
    w.style.pointerEvents = "none";
    const under = document.elementFromPoint(e.clientX, e.clientY)?.closest(".wg");
    w.style.pointerEvents = "";
    // (samma kort igen direkt efter ett byte räknas inte – annars hoppar de fram och tillbaka)
    if (under !== last) last = null;
    if (under && under !== w && under !== last && under.parentElement === grid) {
      last = under;
      const sib = [...grid.children], from = sib.indexOf(w), to = sib.indexOf(under);
      const first = new Map(sib.map(x => [x, x.getBoundingClientRect()]));
      const r0 = w.getBoundingClientRect();
      if (from < to) under.after(w); else under.before(w);
      // FLIP: de andra korten glider till sina nya platser
      for (const x of sib) {
        if (x === w) continue;
        const a = first.get(x), b = x.getBoundingClientRect();
        if (a.left === b.left && a.top === b.top) continue;
        x.animate([{ transform: `translate(${a.left - b.left}px, ${a.top - b.top}px)` }, { transform: "none" }], { duration: 220, easing: "cubic-bezier(.3,1.2,.4,1)" });
      }
      // Det dragna kortet ska ligga kvar under fingret
      const r1 = w.getBoundingClientRect();
      sx += r1.left - r0.left; sy += r1.top - r0.top;
      w.style.transform = `translate(${e.clientX - sx}px, ${e.clientY - sy}px) scale(1.05)`;
    }
  });
  const end = e => {
    if (e.pointerId !== pid) return;
    clearTimeout(hold); hold = 0;
    if (drag) {
      w.dataset.dragged = "1";
      w.classList.remove("dragging"); w.style.transform = "";
      const q = wgPrefs(), vis = [...grid.children].map(x => x.dataset.id);
      // Gömda och tomma kort (t.ex. läxan när det inte finns någon) behåller sina platser
      let k = 0;
      q.order = q.order.map(id => vis.includes(id) ? vis[k++] : id);
      wgSave(q);
      sfx("tap");
    }
    drag = false; pid = null;
  };
  w.addEventListener("pointerup", end);
  w.addEventListener("pointercancel", end);
}

// ---------- Välj mall under Inställningar → Tema ----------
function wgTplPicker() {
  const box = el("div", "tpl-box");
  box.append(el("h2", "", "Startsida"));
  const list = el("div", "tpl-list");
  const draw = () => {
    list.replaceChildren();
    for (const [id, name, desc] of [["classic", "Klassisk", "Panelen med nivå, XP, räknare och dagsmål"], ["widgets", "Widgets", "Som hemskärmen på en mobil: aktivitetsringar, streak, nedräkning till provet, läxan och dagens ord. Dra för att flytta."]]) {
      const b = el("button", "tpl-card skin-card skin-view" + (homeTpl() === id ? " on" : "")); b.type = "button";
      const prev = el("span", "tpl-prev " + id);
      if (id === "classic") prev.innerHTML = `<i class="c-panel"></i><i class="c-row"></i><i class="c-row"></i><i class="c-row short"></i>`;
      else prev.innerHTML = `<i class="w-ring"></i><i class="w-s fire"></i><i class="w-s exam"></i><i class="w-m go"></i><i class="w-m word"></i>`;
      const tx = el("span", "skin-tx"); tx.append(el("b", "", name), el("small", "", desc));
      b.append(prev, tx, el("span", "skin-check", homeTpl() === id ? "✓" : ""));
      b.onclick = () => {
        save("app.homeTpl", id);
        playClass(b, "pop");
        toast(id === "widgets" ? "📱 Startsidan visar nu widgets" : "🏠 Startsidan är klassisk igen");
        draw();
      };
      list.append(b);
    }
  };
  draw();
  box.append(list);
  return box;
}
(function wgHooks() {
  if (typeof showSkin === "function") {
    const real = showSkin;
    showSkin = function (...a) {
      const r = real.apply(this, a);
      const pageEl = view.querySelector(".skin-page");
      if (pageEl && !pageEl.querySelector(".tpl-box")) { const t = wgTplPicker(); pageEl.prepend(t); t.after(el("h2", "", "Knappar och menyer")); }
      return r;
    };
  }
  const prev = typeof klViewChange === "function" ? klViewChange : null;
  window.klViewChange = function (name) {
    if (prev) prev(name);
    if (name === "home") setTimeout(wgRender, 0);
    else wgEditing = false;
  };
  // Appen kan visa startsidan innan den här filen har laddats
  setTimeout(() => { if (currentView === "home") wgRender(); }, 0);
})();
