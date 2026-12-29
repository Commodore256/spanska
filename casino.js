"use strict";
// =====================================================================
//  🎰 Kasinot (Öva → Kortspel): en meny med frostat glas, neon och ett grönt filtbord.
//  Spelen: Blackjack, Texas Hold'em, Högre eller lägre och Kortspel mot bläckfisken (cardgame.js).
//  Glosorna är inbyggda: i Blackjack måste du svara rätt för att få dra ett bra kort, i Hold'em ger
//  ett rätt svar varje runda din vinstchans och låter dig höja, och i Högre eller lägre dubblar
//  ett rätt svar poängen. Alla svar räknas som vanlig övning (XP, kombo, smart repetition).
//  Marker: egna, bara här ("app.chips", 100 från början). Slut på marker? Fyll på 100 gratis.
// =====================================================================
const CS_START = 100;
function csChips() { const v = Number(load("app.chips", CS_START)); return Number.isFinite(v) ? Math.max(0, Math.round(v)) : CS_START; }
function csSetChips(n) { save("app.chips", Math.max(0, Math.round(n))); }
const CS_SUITS = ["♠", "♥", "♦", "♣"];
const CS_RANKS = { 11: "J", 12: "Q", 13: "K", 14: "A" };
const csRankTxt = r => CS_RANKS[r] || String(r);
const csRed = c => c.s === 1 || c.s === 2;
function csShoe(decks = 1) {
  const out = [];
  for (let d = 0; d < decks; d++) for (let s = 0; s < 4; s++) for (let r = 2; r <= 14; r++) out.push({ r, s });
  return shuffle(out);
}
let CS = null;
// Tempot i spelen: allt väntar lite längre så att man hinner se vad som händer
const CS_PACE = 1.8;
const csMs = ms => (typeof animOn === "function" && !animOn() ? Math.min(ms, 250) : ms);
const csWait = ms => new Promise(r => setTimeout(r, csMs(ms * CS_PACE)));   // { deck (övningsleken), src (vald kortlek), sess, right, asked, xp }

// ---------- Bilder ----------
function csChipStackSvg(n) {
  const k = Math.max(1, Math.min(14, Math.ceil(Math.log2(n + 1) * 1.6)));
  const cols = [["#e03131", "#ff8787"], ["#1c7ed6", "#74c0fc"], ["#2f9e44", "#8ce99a"], ["#212529", "#868e96"], ["#f59f00", "#ffe066"]];
  let g = "";
  for (let i = 0; i < k; i++) {
    const [a, b] = cols[i % cols.length], y = 70 - i * 5;
    g += `<ellipse cx="30" cy="${y + 2}" rx="24" ry="8" fill="${a}" filter="brightness(.7)"/><ellipse cx="30" cy="${y}" rx="24" ry="8" fill="${a}"/><ellipse cx="30" cy="${y}" rx="24" ry="8" fill="none" stroke="${b}" stroke-width="3" stroke-dasharray="5 6"/><ellipse cx="30" cy="${y}" rx="13" ry="4.2" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="1.2"/>`;
  }
  return `<svg viewBox="0 0 60 82" aria-hidden="true">${g}</svg>`;
}
const CS_ART = {
  bj: `<svg viewBox="0 0 120 90" aria-hidden="true"><g transform="rotate(-12 45 50)"><rect x="22" y="14" width="44" height="62" rx="6" fill="#fff" stroke="#adb5bd"/><text x="30" y="32" font-size="15" font-weight="900" fill="#212529" font-family="Georgia,serif">A</text><text x="44" y="56" font-size="24" fill="#212529">♠</text></g><g transform="rotate(10 75 50)"><rect x="56" y="12" width="44" height="62" rx="6" fill="#fff" stroke="#adb5bd"/><text x="62" y="30" font-size="15" font-weight="900" fill="#e03131" font-family="Georgia,serif">K</text><text x="74" y="54" font-size="24" fill="#e03131">♥</text></g><text x="60" y="88" text-anchor="middle" font-size="13" font-weight="900" fill="#ffd43b" font-family="system-ui">21</text></svg>`,
  holdem: `<svg viewBox="0 0 120 90" aria-hidden="true">${[0, 1, 2, 3, 4].map(i => `<rect x="${8 + i * 22}" y="24" width="20" height="30" rx="3" fill="#fff" stroke="#adb5bd"/><text x="${18 + i * 22}" y="44" text-anchor="middle" font-size="13" fill="${i % 2 ? "#e03131" : "#212529"}">${["♠", "♥", "♣", "♦", "♠"][i]}</text>`).join("")}<ellipse cx="60" cy="72" rx="16" ry="5" fill="#1c7ed6"/><ellipse cx="60" cy="69" rx="16" ry="5" fill="#e03131"/><ellipse cx="60" cy="66" rx="16" ry="5" fill="#f59f00"/></svg>`,
  hilo: `<svg viewBox="0 0 120 90" aria-hidden="true"><rect x="38" y="14" width="44" height="62" rx="6" fill="#fff" stroke="#adb5bd"/><text x="60" y="54" text-anchor="middle" font-size="26" font-weight="900" fill="#212529" font-family="Georgia,serif">7</text><path d="M96 30l10 12h-6v12h-8V42h-6z" fill="#40c057"/><path d="M24 60l-10-12h6V36h8v12h6z" fill="#fa5252"/></svg>`,
  owl: `<svg viewBox="0 0 120 90" aria-hidden="true"><g transform="rotate(-8 40 46)"><rect x="18" y="16" width="40" height="58" rx="6" fill="#4a7fe0"/><text x="38" y="52" text-anchor="middle" font-size="22" font-weight="900" fill="#fff">5</text></g><g transform="rotate(8 80 46)"><rect x="62" y="16" width="40" height="58" rx="6" fill="#e8554e"/><text x="82" y="52" text-anchor="middle" font-size="22" font-weight="900" fill="#fff">★</text></g></svg>`
};
const CS_GAMES = [
  { id: "bj", name: "Blackjack", d: "Kom så nära 21 du kan. Svara rätt på en glosa för att få dra ett kort", chips: true },
  { id: "holdem", name: "Texas Hold'em", d: "Poker mot bläckfiskar. Rätt svar visar din vinstchans och låter dig höja", chips: true },
  { id: "hilo", name: "Högre eller lägre", d: "Gissa nästa kort – rätt glosa dubblar poängen", chips: false },
  { id: "owl", name: "Kortspel mot bläckfisken", d: "Samma färg eller siffra – svara rätt för att lägga kortet", chips: false }
];

// ---------- Lobbyn ----------
function showCasino(deck) {
  if (deck) CS = { deck, src: null, sess: practiceSession(), right: 0, asked: 0, xp: 0 };
  if (!CS) return showHome();
  titleEl.textContent = "Kasinot";
  goBack = () => csLeave(); reopen = () => showCasino();
  render("tpl-casino", "casino");
  document.body.classList.add("casino-on");
  const root = view.querySelector(".cs-view");
  root.innerHTML = `<div class="cs-bg"><i class="cs-glow g1"></i><i class="cs-glow g2"></i></div>
    <div class="cs-top"><button class="cs-x" type="button" aria-label="Lämna kasinot">✕</button>
      <div class="cs-sign"><b>KASINOT</b><small>spela med glosor</small></div>
      <div class="cs-bank"><span class="cs-stack"></span><span class="cs-bank-tx"><b></b><small>marker</small></span></div></div>
    <div class="cs-refill hidden"></div>
    <div class="cs-games"></div>
    <p class="cs-foot"></p>`;
  root.querySelector(".cs-x").onclick = csLeave;
  csDrawBank(root);
  const games = root.querySelector(".cs-games");
  CS_GAMES.forEach((g, i) => {
    const b = el("button", "cs-game cs-g-" + g.id); b.type = "button";
    b.style.setProperty("--i", i);
    b.innerHTML = `<span class="cs-art">${CS_ART[g.id]}</span><span class="cs-gtx"><b></b><small></small></span>${g.chips ? `<span class="cs-gtag">MARKER</span>` : ""}`;
    b.querySelector("b").textContent = g.name; b.querySelector("small").textContent = g.d;
    b.onclick = () => { sfx("select"); csSetup(g); };
    games.append(b);
  });
  root.querySelector(".cs-foot").textContent = `Övar på: ${csSrcName()} · ${CS.right} av ${CS.asked} rätt · +${CS.xp} XP`;
}
function csDrawBank(root) {
  const n = csChips();
  root.querySelector(".cs-stack").innerHTML = csChipStackSvg(n);
  root.querySelector(".cs-bank-tx b").textContent = n;
  const rf = root.querySelector(".cs-refill");
  rf.classList.toggle("hidden", n > 0);
  if (n <= 0) {
    rf.innerHTML = "";
    rf.append(el("span", "", "Slut på marker!"));
    const b = el("button", "cs-btn gold", `Fyll på ${CS_START} marker gratis`); b.type = "button";
    b.onclick = () => { csSetChips(CS_START); sfx("coin", 6); csDrawBank(root); playClass(root.querySelector(".cs-bank"), "pop"); };
    rf.append(b);
  }
}
function csLeave() {
  document.body.classList.remove("casino-on");
  const back = CS?.deck?.back;
  CS = null;
  (back || showHome)();
}
// ---------- Vilka kort och vilka motståndare ----------
function csSources() {
  const out = [];
  const d = CS.deck;
  if (d && d.id !== "mina") out.push({ id: "deck", name: d.name || "Den här leken", get: () => d });
  out.push({ id: "all", name: "Alla mina kort", get: () => ({ ...myCardsDeck(cards.filter(c => c.sv && c.es)), back: d?.back }) });
  if (typeof klDecks === "function") for (const k of klDecks().filter(x => !x.parent)) {
    const pd = klPracticeDeck(k.id);
    if (pd.items.length >= 4 && !(d && d.klId === k.id)) out.push({ id: "kl:" + k.id, name: k.name, get: () => klPracticeDeck(k.id) });
  }
  return out;
}
function csSrcName() { return CS.src?.name || CS.deck?.name || "Mina kort"; }
function csSetup(g) {
  if (g.id === "owl") {
    const src = CS.src ? CS.src.get() : CS.deck;
    if (typeof showCardGame !== "function") return;
    return showCardGame({ ...src, back: () => showCasino() });
  }
  const root = view.querySelector(".cs-view");
  root.querySelector(".cs-sheet-bg")?.remove();
  const bg = el("div", "cs-sheet-bg"), sh = el("div", "cs-sheet");
  sh.append(el("h2", "", g.name));
  const srcs = csSources();
  let pick = CS.src?.id || srcs[0].id;
  sh.append(el("h3", "", "Vilka kort?"));
  const sr = el("div", "cs-chips");
  const drawSrc = () => sr.querySelectorAll(".cs-chip").forEach(c => c.classList.toggle("on", c.dataset.id === pick));
  for (const s of srcs) {
    const c = el("button", "cs-chip", s.name); c.type = "button"; c.dataset.id = s.id;
    c.onclick = () => { pick = s.id; drawSrc(); };
    sr.append(c);
  }
  drawSrc();
  sh.append(sr);
  let opp = g.id === "bj" ? 0 : 2;
  if (g.id === "bj" || g.id === "holdem") {
    sh.append(el("h3", "", g.id === "bj" ? "Vilka spelar vid bordet?" : "Hur många bläckfiskar spelar du mot?"));
    const orow = el("div", "cs-chips");
    const opts = g.id === "bj" ? [[0, "Bara du mot dealern"], [1, "+1 bläckfisk"], [2, "+2 bläckfiskar"], [3, "+3 bläckfiskar"]] : [[1, "1 bläckfisk"], [2, "2 bläckfiskar"], [3, "3 bläckfiskar"]];
    const drawOpp = () => orow.querySelectorAll(".cs-chip").forEach(c => c.classList.toggle("on", Number(c.dataset.n) === opp));
    for (const [n, t] of opts) { const c = el("button", "cs-chip", t); c.type = "button"; c.dataset.n = n; c.onclick = () => { opp = n; drawOpp(); }; orow.append(c); }
    drawOpp();
    sh.append(orow);
    if (g.id === "bj") sh.append(el("small", "cs-note", "Bläckfisken är dealer. De andra bläckfiskarna spelar sina egna händer bredvid dig."));
  }
  const row = el("div", "cs-row");
  const cancel = el("button", "cs-btn", "Avbryt"); cancel.type = "button"; cancel.onclick = () => bg.remove();
  const go = el("button", "cs-btn go", "Spela"); go.type = "button";
  go.onclick = () => {
    const s = srcs.find(x => x.id === pick) || srcs[0];
    const d = s.get();
    if ((d.items || []).filter(i => i.sv && i.es).length < 4) { toast("Det behövs minst 4 kort med båda sidorna ifyllda"); return; }
    if (g.chips && csChips() <= 0) { toast("Du har inga marker – fyll på först"); bg.remove(); return; }
    CS.src = s;
    bg.remove();
    if (g.id === "bj") csBlackjack(d, opp); else if (g.id === "holdem") csHoldem(d, opp); else csHilo(d);
  };
  row.append(cancel, go);
  sh.append(row);
  bg.append(sh);
  bg.onclick = e => { if (e.target === bg) bg.remove(); };
  root.append(bg);
  requestAnimationFrame(() => bg.classList.add("show"));
}

// ---------- Bordet (gemensamt för spelen) ----------
function csTable(name, d) {
  titleEl.textContent = name;
  goBack = () => showCasino(); reopen = null;
  render("tpl-casino", "casino-game");
  document.body.classList.add("casino-on");
  const root = view.querySelector(".cs-view");
  root.classList.add("cs-play");
  root.innerHTML = `<div class="cs-bg"><i class="cs-glow g1"></i><i class="cs-glow g2"></i></div>
    <div class="cs-top"><button class="cs-x" type="button" aria-label="Tillbaka till kasinot">‹</button>
      <div class="cs-sign small"><b></b></div>
      <div class="cs-bank"><span class="cs-stack"></span><span class="cs-bank-tx"><b></b><small>marker</small></span></div></div>
    <div class="cs-scene"><div class="cs-felt"></div><i class="cs-rail"></i></div>
    <div class="cs-msg"></div>
    <div class="cs-actions"></div>
    <div class="cs-hand hidden"><button class="cs-look" type="button"></button><div class="cs-hcards"></div><span class="cs-htip"></span></div>
    <div class="cs-quiz hidden"></div>`;
  root.querySelector(".cs-sign b").textContent = name;
  root.querySelector(".cs-x").onclick = () => showCasino();
  const pool = typeof mcPool === "function" ? mcPool(d) : d.items;
  const items = shuffle(d.items.filter(i => i.sv && i.es));
  let k = 0;
  const T = { root, felt: root.querySelector(".cs-felt"), msg: root.querySelector(".cs-msg"), act: root.querySelector(".cs-actions"), pool, next: () => items[k++ % items.length] };
  // Titta upp på bordet eller ner på korten i handen (som tavlan och pappret vid skolbänken)
  const look = root.querySelector(".cs-look");
  T.lookDown = down => {
    root.classList.toggle("look-down", down);
    look.textContent = down ? "▲ Titta upp på bordet" : "▼ Titta ner på dina kort";
    look.setAttribute("aria-label", look.textContent);
  };
  T.lookDown(false);
  look.onclick = () => { T.lookDown(!root.classList.contains("look-down")); sfx("tap"); };
  let sy = null;
  root.addEventListener("pointerdown", e => { if (!e.target.closest("button, .cs-quiz")) sy = e.clientY; });
  root.addEventListener("pointerup", e => {
    if (sy == null) return;
    const dy = e.clientY - sy; sy = null;
    if (Math.abs(dy) > 60 && !root.querySelector(".cs-hand").classList.contains("hidden")) T.lookDown(dy < 0);
  });
  const key = e => {
    if (!root.isConnected) return document.removeEventListener("keydown", key);
    if (root.querySelector(".cs-quiz:not(.hidden)") || root.querySelector(".cs-hand").classList.contains("hidden")) return;
    if (e.key === "ArrowDown") { e.preventDefault(); T.lookDown(true); }
    if (e.key === "ArrowUp") { e.preventDefault(); T.lookDown(false); }
  };
  document.addEventListener("keydown", key);
  return T;
}
// Korten i handen: ligger med baksidan upp tills du vänder dem (tryck när du tittar ner)
function csHand(T, cards, flipped, onFlip, tip) {
  const hand = T.root.querySelector(".cs-hand"), box = hand.querySelector(".cs-hcards");
  hand.classList.remove("hidden");
  box.replaceChildren(...cards.map((c, i) => {
    const w = el("button", "cs-hc" + (flipped[i] ? " up" : "")); w.type = "button";
    const k = i - (cards.length - 1) / 2;
    w.style.setProperty("--k", k); w.style.setProperty("--ka", Math.abs(k));
    w.setAttribute("aria-label", flipped[i] ? `${csRankTxt(c.r)} ${CS_SUITS[c.s]}` : "Vänd kortet");
    const inner = el("span", "cs-hc-in");
    const front = csCardEl(c); front.classList.add("still", "cs-hc-f");
    const back = csCardEl(null, true); back.classList.add("still", "cs-hc-b");
    inner.append(back, front); w.append(inner);
    w.onclick = () => {
      if (!T.root.classList.contains("look-down")) return T.lookDown(true);
      if (flipped[i]) return;
      flipped[i] = true; w.classList.add("up"); sfx("flip");
      w.setAttribute("aria-label", `${csRankTxt(c.r)} ${CS_SUITS[c.s]}`);
      onFlip?.();
    };
    return w;
  }));
  hand.querySelector(".cs-htip").textContent = tip || (flipped.every(Boolean) ? "" : "Tryck på korten för att vända upp dem");
}
function csBank(T, n = csChips()) {
  const b = T.root.querySelector(".cs-bank");
  if (!b) return;
  b.querySelector(".cs-stack").innerHTML = csChipStackSvg(n);
  b.querySelector("b").textContent = n;
}
function csCardEl(c, hidden = false, delay = 0) {
  const e = el("span", "cs-card" + (hidden ? " back" : "") + (!hidden && csRed(c) ? " red" : ""));
  if (!hidden) e.innerHTML = `<span class="cs-ci"><b>${csRankTxt(c.r)}</b><i>${CS_SUITS[c.s]}</i></span><span class="cs-cm">${CS_SUITS[c.s]}</span>`;
  e.style.animationDelay = delay + "ms";
  return e;
}
function csSay(T, txt, cls = "") { T.msg.className = "cs-msg " + cls; T.msg.textContent = txt; playClass(T.msg, "pop"); }
function csButtons(T, list) {
  T.act.replaceChildren();
  for (const [label, cls, fn, sub] of list) {
    const b = el("button", "cs-btn " + cls); b.type = "button";
    b.append(el("b", "", label));
    if (sub) b.append(el("small", "", sub));
    b.onclick = () => { if (T.act.dataset.busy) return; fn(b); };
    T.act.append(b);
  }
}
// En glosa på frostat glas. → Promise<boolean>
function csQuiz(T, item, title) {
  return new Promise(resolve => {
    const box = T.root.querySelector(".cs-quiz");
    box.replaceChildren();
    const L = sideLabels(), qSide = isLanguage() ? (Math.random() < .5 ? "es" : "sv") : "sv", aSide = qSide === "es" ? "sv" : "es";
    const q = qSide === "es" ? item.es : item.sv, a = qSide === "es" ? item.sv : item.es;
    const head = el("div", "cs-q");
    head.append(el("small", "cs-qt", title), el("small", "", isLanguage() ? `Vad är det på ${(aSide === "es" ? L.es : L.sv).toLowerCase()}?` : `Välj rätt ${(aSide === "es" ? L.es : L.sv).toLowerCase()}`),
      el("b", "cs-qw" + (q.length > 38 ? " long" : ""), q));
    const choices = mcChoices(a, aSide, T.pool, { prompt: q });
    const opts = el("div", "cs-opts" + (choices.some(o => String(o.label || o.text).length > 26) ? " one" : ""));
    CS.sess.mark();
    const key = e => { const n = Number(e.key); if (n >= 1 && n <= choices.length) opts.children[n - 1]?.click(); };
    choices.forEach((o, i) => {
      const b = el("button", "cs-opt"); b.type = "button";
      b.style.setProperty("--i", i);
      b.append(el("span", "cs-num", String(i + 1)), el("span", "", o.label || o.text));
      b.onclick = () => {
        if (box.dataset.done) return;
        box.dataset.done = "1";
        document.removeEventListener("keydown", key);
        const ok = !!o.ok;
        opts.querySelectorAll(".cs-opt").forEach((x, j) => { x.disabled = true; if (choices[j].ok) x.classList.add("right"); });
        if (!ok) b.classList.add("wrong");
        CS.asked++; if (ok) CS.right++;
        const res = CS.sess.answer(item, ok, b, "mc", false, false, { kind: "mc", q, opts: choices.map(x => x.text) });
        if (res) CS.xp += res.gained || 0;
        setTimeout(() => { box.classList.add("hidden"); delete box.dataset.done; resolve(ok); }, ok ? 700 : 1500);
      };
      opts.append(b);
    });
    document.addEventListener("keydown", key);
    box.append(head, opts);
    box.classList.remove("hidden");
  });
}
const CS_OWLS = ["Olle", "Bläckis", "Squiddy", "Blubb", "Pip"];

// =====================================================================
//  ♠ Blackjack
// =====================================================================
function bjVal(cs) {
  let t = 0, aces = 0;
  for (const c of cs) { if (c.r === 14) { aces++; t += 11; } else t += Math.min(10, c.r); }
  while (t > 21 && aces) { t -= 10; aces--; }
  return { t, soft: aces > 0 };
}
function csBlackjack(d, opp) {
  const T = csTable("Blackjack", d);
  csBank(T);
  const G = { T, shoe: csShoe(4), bet: Math.min(csChips(), 10), you: [], dealer: [], npcs: Array.from({ length: opp }, (_, i) => ({ name: CS_OWLS[i], cards: [] })), done: false, doubled: false };
  T.felt.innerHTML = `<div class="bj-dealer"><span class="bj-owl"></span><div class="bj-hand d"></div><span class="bj-val d"></span></div>
    <div class="bj-npcs"></div>
    <div class="bj-pot"><span class="cs-stack"></span><b></b></div>
    <div class="bj-me"><div class="bj-hand y"></div><span class="bj-val y"></span></div>`;
  if (typeof mascotEl === "function") T.felt.querySelector(".bj-owl").append(mascotEl("idle", "bj-owlfig"));
  const draw = () => { if (G.shoe.length < 15) G.shoe = csShoe(4); return G.shoe.pop(); };
  // Fel svar: ett tufft kort (ett tiokort) ur leken
  const tough = () => { const i = G.shoe.findIndex(c => c.r >= 10 && c.r <= 13); return i >= 0 ? G.shoe.splice(i, 1)[0] : draw(); };
  function paint(revealDealer = false) {
    const dh = T.felt.querySelector(".bj-hand.d"), yh = T.felt.querySelector(".bj-hand.y");
    dh.replaceChildren(...G.dealer.map((c, i) => csCardEl(c, i === 1 && !revealDealer)));
    yh.replaceChildren(...G.you.map(c => csCardEl(c)));
    const dv = revealDealer ? bjVal(G.dealer).t : (G.dealer[0] ? bjVal([G.dealer[0]]).t : 0);
    T.felt.querySelector(".bj-val.d").textContent = G.dealer.length ? (revealDealer ? dv : dv + " + ?") : "";
    const yv = bjVal(G.you);
    T.felt.querySelector(".bj-val.y").textContent = G.you.length ? (yv.soft && yv.t <= 21 ? `${yv.t} (mjuk)` : String(yv.t)) : "";
    const nb = T.felt.querySelector(".bj-npcs");
    nb.replaceChildren(...G.npcs.map(n => {
      const s = el("div", "bj-npc" + (n.res ? " r-" + n.res : ""));
      const h = el("div", "bj-hand small"); h.append(...n.cards.map(c => csCardEl(c)));
      s.append(el("small", "", n.name), h, el("b", "", n.cards.length ? String(bjVal(n.cards).t) : ""));
      return s;
    }));
    const pot = T.felt.querySelector(".bj-pot");
    pot.querySelector(".cs-stack").innerHTML = G.bet ? csChipStackSvg(G.bet) : "";
    pot.querySelector("b").textContent = G.bet ? `Insats ${G.bet}` : "";
    // Bara de nyaste korten flyger in
    T.felt.querySelectorAll(".cs-card").forEach(e => e.classList.add("still"));
  }
  function betting() {
    G.you = []; G.dealer = []; G.npcs.forEach(n => { n.cards = []; n.res = null; }); G.done = false; G.doubled = false;
    const have = csChips();
    if (have <= 0) { csSay(T, "Slut på marker! Gå tillbaka till kasinot och fyll på gratis.", "bad"); csButtons(T, [["Till kasinot", "gold", () => showCasino()]]); paint(); return; }
    G.bet = Math.min(Math.max(G.bet, 5), have);
    paint();
    csSay(T, "Välj din insats och dela ut");
    const bets = [5, 10, 25, 50, 100].filter(v => v <= have);
    csButtons(T, [
      ...bets.map(v => [String(v), "chip" + (v === G.bet ? " on" : ""), () => { G.bet = v; betting(); }]),
      ["Dela ut", "go", deal]
    ]);
  }
  async function deal() {
    csSetChips(csChips() - G.bet); csBank(T);
    T.act.dataset.busy = "1"; T.act.replaceChildren();
    sfx("flip");
    for (let r = 0; r < 2; r++) {
      for (const n of G.npcs) { n.cards.push(draw()); paint(); await csWait(130); }
      G.you.push(draw()); paint(); sfx("flip"); await csWait(150);
      G.dealer.push(draw()); paint(); await csWait(150);
    }
    delete T.act.dataset.busy;
    if (bjVal(G.you).t === 21) return finish(true);
    yourTurn();
  }
  function yourTurn() {
    const v = bjVal(G.you).t;
    if (v > 21) return finish();
    csSay(T, v === 21 ? "21! Stanna?" : `Du har ${v}. Dra kort eller stanna?`);
    const list = [["Dra kort", "go", hit, "svara på en glosa"], ["Stanna", "", () => finish()]];
    if (G.you.length === 2 && csChips() >= G.bet) list.push(["Dubbla", "gold", double, "glosa + ett kort"]);
    csButtons(T, list);
  }
  async function askAndDraw(title) {
    T.act.dataset.busy = "1";
    const ok = await csQuiz(T, T.next(), title);
    if (!view.contains(T.root)) return null;
    const c = ok ? draw() : tough();
    G.you.push(c); paint(); sfx("flip");
    csSay(T, ok ? "Rätt! Du drog ett kort." : "Fel svar – du fick ett tufft kort.", ok ? "good" : "bad");
    await csWait(600);
    delete T.act.dataset.busy;
    return ok;
  }
  async function hit() { if (await askAndDraw("Rätt svar = ett vanligt kort. Fel = ett tiokort") === null) return; yourTurn(); }
  async function double() {
    csSetChips(csChips() - G.bet); G.bet *= 2; G.doubled = true; csBank(T); paint();
    if (await askAndDraw("Dubbla: rätt svar = ett vanligt kort") === null) return;
    finish();
  }
  async function finish(natural = false) {
    T.act.dataset.busy = "1"; T.act.replaceChildren();
    // Bläckfiskarna spelar sina händer, sedan dealern
    for (const n of G.npcs) { while (bjVal(n.cards).t < 16 || (bjVal(n.cards).t === 16 && Math.random() < .5)) { n.cards.push(draw()); paint(); await csWait(220); } }
    paint(true); await csWait(350);
    const you = bjVal(G.you).t;
    if (you <= 21 || G.npcs.some(n => bjVal(n.cards).t <= 21)) {
      while (bjVal(G.dealer).t < 17) { G.dealer.push(draw()); paint(true); sfx("flip"); await csWait(320); }
    }
    const dv = bjVal(G.dealer).t, dBJ = dv === 21 && G.dealer.length === 2;
    for (const n of G.npcs) { const v = bjVal(n.cards).t; n.res = v > 21 ? "lose" : dv > 21 || v > dv ? "win" : v === dv ? "push" : "lose"; }
    let win = 0, txt, cls;
    if (you > 21) { txt = `Över 21 – du förlorade ${G.bet}.`; cls = "bad"; }
    else if (natural && !dBJ) { win = Math.round(G.bet * 2.5); txt = `BLACKJACK! Du vann ${win - G.bet}.`; cls = "good big"; }
    else if (dv > 21 || you > dv) { win = G.bet * 2; txt = `Du vann ${G.bet}!` + (dv > 21 ? " Dealern blev tjock." : ""); cls = "good"; }
    else if (you === dv) { win = G.bet; txt = "Lika – du får tillbaka insatsen."; cls = ""; }
    else { txt = `Dealern vann med ${dv}. Du förlorade ${G.bet}.`; cls = "bad"; }
    csSetChips(csChips() + win); csBank(T);
    paint(true);
    csSay(T, txt, cls);
    if (win > G.bet) { sfx("coin", 5); if (typeof burst === "function") burst(T.felt.querySelector(".bj-pot"), "gold", 18); }
    else if (!win) sfx("wrong");
    if (G.doubled) G.bet = Math.round(G.bet / 2);
    delete T.act.dataset.busy;
    csButtons(T, [["Ny hand", "go", betting], ["Till kasinot", "", () => showCasino()]]);
  }
  betting();
}

// =====================================================================
//  ♣ Texas Hold'em (fast höjning, max 3 höjningar per runda)
// =====================================================================
// Bästa handen av 5–7 kort → ett tal (högre = bättre)
function pkEval(cs) {
  const byR = new Map(), byS = [[], [], [], []];
  for (const c of cs) { byR.set(c.r, (byR.get(c.r) || 0) + 1); byS[c.s].push(c.r); }
  const straight = rs => { const u = [...new Set(rs)].sort((a, b) => b - a); if (u.includes(14)) u.push(1); let run = 1; for (let i = 1; i < u.length; i++) { run = u[i] === u[i - 1] - 1 ? run + 1 : 1; if (run >= 5) return u[i] + 4; } return 0; };
  const sc = (cat, ...k) => k.slice(0, 5).reduce((s, v, i) => s + v * Math.pow(15, 4 - i), cat * Math.pow(15, 5));
  const fl = byS.find(x => x.length >= 5);
  if (fl) { const sf = straight(fl); if (sf) return sc(8, sf); }
  const groups = [...byR.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0]);
  const ranks = [...byR.keys()].sort((a, b) => b - a);
  if (groups[0][1] === 4) return sc(7, groups[0][0], ranks.find(r => r !== groups[0][0]));
  if (groups[0][1] === 3 && groups[1] && groups[1][1] >= 2) return sc(6, groups[0][0], groups[1][0]);
  if (fl) return sc(5, ...fl.sort((a, b) => b - a));
  const st = straight(ranks); if (st) return sc(4, st);
  if (groups[0][1] === 3) return sc(3, groups[0][0], ...ranks.filter(r => r !== groups[0][0]));
  if (groups[0][1] === 2 && groups[1] && groups[1][1] === 2) { const a = groups[0][0], b = groups[1][0]; return sc(2, a, b, ranks.find(r => r !== a && r !== b)); }
  if (groups[0][1] === 2) return sc(1, groups[0][0], ...ranks.filter(r => r !== groups[0][0]));
  return sc(0, ...ranks);
}
const PK_NAMES = ["Högt kort", "Par", "Två par", "Triss", "Stege", "Färg", "Kåk", "Fyrtal", "Färgstege"];
const pkName = v => { const cat = Math.floor(v / Math.pow(15, 5)); return cat === 8 && v % Math.pow(15, 5) >= 14 * Math.pow(15, 4) ? "Royal straight flush" : PK_NAMES[cat]; };
// Vinstchans: spela ut resten slumpmässigt några hundra gånger
function pkEquity(hole, board, nOpp, sims = 260) {
  const used = new Set([...hole, ...board].map(c => c.r * 4 + c.s));
  const rest = []; for (let s = 0; s < 4; s++) for (let r = 2; r <= 14; r++) if (!used.has(r * 4 + s)) rest.push({ r, s });
  let won = 0;
  for (let k = 0; k < sims; k++) {
    for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
    let p = 0;
    const b = board.concat(rest.slice(p, p += 5 - board.length));
    const me = pkEval(hole.concat(b));
    let best = 0, ties = 0;
    for (let o = 0; o < nOpp; o++) { const v = pkEval([rest[p++], rest[p++]].concat(b)); if (v > best) { best = v; ties = 0; } if (v === me) ties++; }
    if (me > best) won++; else if (me === best) won += 1 / (ties + 1);
  }
  return won / sims;
}
function csHoldem(d, nOwls) {
  const T = csTable("Texas Hold'em", d);
  csBank(T);
  const SB = 5, BB = 10;
  const P = [{ me: true, name: "Du", chips: csChips() }, ...Array.from({ length: nOwls }, (_, i) => ({ name: CS_OWLS[i], chips: 300 }))];
  const G = { T, P, btn: Math.floor(Math.random() * P.length), board: [], pot: 0, street: 0, cur: 0, quizOk: false, hand: 0 };
  T.felt.innerHTML = `<div class="pk-seats"></div><div class="pk-board"></div><div class="pk-pot"><span class="cs-stack"></span><b></b></div><div class="pk-me"><span class="pk-eq hidden"></span></div>`;
  const me = P[0];
  const syncMe = () => { csSetChips(me.chips); csBank(T, me.chips); };
  function paint(show = false) {
    const seats = T.felt.querySelector(".pk-seats");
    seats.replaceChildren(...P.slice(1).map((p, i) => {
      const s = el("div", "pk-seat" + (p.folded ? " folded" : "") + (G.cur === i + 1 && !G.over ? " turn" : "") + (p.win ? " win" : ""));
      const av = el("span", "pk-av"); if (typeof mascotEl === "function") av.append(mascotEl(p.win ? "celebrate" : p.folded ? "sad" : "idle", "pk-owlfig"));
      const h = el("div", "pk-hand"); h.append(...(p.cards || []).map(c => csCardEl(c, !(show && !p.folded))));
      s.append(av, el("b", "", p.name), el("small", "", `${p.chips} marker`), h, el("span", "pk-bet", p.bet ? `${p.bet}` : ""), el("span", "pk-act", p.act || ""));
      if (G.btn === i + 1) s.append(el("span", "pk-dealer", "D"));
      return s;
    }));
    T.felt.querySelector(".pk-board").replaceChildren(...[0, 1, 2, 3, 4].map(i => G.board[i] ? csCardEl(G.board[i]) : el("span", "cs-card slot")));
    const pot = T.felt.querySelector(".pk-pot");
    const total = G.pot + P.reduce((s, p) => s + (p.bet || 0), 0);
    pot.querySelector(".cs-stack").innerHTML = total ? csChipStackSvg(total) : "";
    pot.querySelector("b").textContent = total ? `Pott ${total}` : "";
    if (me.cards && (G.handDrawn !== G.hand || show)) {
      G.handDrawn = G.hand;
      csHand(T, me.cards, G.flip, () => { if (G.flip.every(Boolean)) { T.root.querySelector(".cs-htip").textContent = ""; T.msg.textContent = T.msg.textContent.replace(" – titta ner och vänd upp dina kort", ""); } });
    }
    T.root.querySelector(".cs-hand").classList.toggle("folded", !!me.folded);
    T.felt.querySelector(".pk-me").dataset.bet = me.bet ? `Din insats ${me.bet}` : "";
    T.felt.querySelectorAll(".cs-card").forEach(e => e.classList.add("still"));
  }
  const live = () => P.filter(p => !p.folded && !p.out);
  function newHand() {
    G.hand++;
    P.forEach(p => { if (!p.me && p.chips < BB) p.chips = 300; });   // en bläckfisk utan marker köper in sig igen
    if (me.chips <= 0) { csSay(T, "Slut på marker! Gå tillbaka till kasinot och fyll på gratis.", "bad"); csButtons(T, [["Till kasinot", "gold", () => showCasino()]]); return; }
    const shoe = csShoe(1);
    G.shoe = shoe; G.board = []; G.pot = 0; G.street = 0; G.over = false; G.quizOk = false; G.askedStreet = false; G.flip = [false, false];
    P.forEach(p => { p.cards = [shoe.pop(), shoe.pop()]; p.folded = false; p.bet = 0; p.act = ""; p.win = false; p.acted = false; p.allin = false; });
    G.btn = (G.btn + 1) % P.length;
    const sb = P.length === 2 ? G.btn : (G.btn + 1) % P.length, bb = (sb + 1) % P.length;
    blind(P[sb], SB); blind(P[bb], BB);
    G.toCall = BB; G.raises = 0;
    G.cur = (bb + 1) % P.length;
    T.felt.querySelector(".pk-eq").classList.add("hidden");
    syncMe(); paint(); sfx("flip");
    csSay(T, `Hand ${G.hand} · mörkar ${SB}/${BB}`);
    setTimeout(loop, csMs(800));
  }
  function blind(p, n) { const a = Math.min(n, p.chips); p.chips -= a; p.bet = a; if (!p.chips) p.allin = true; }
  const raiseSize = () => G.street >= 2 ? BB * 2 : BB;
  function put(p, n) { const a = Math.min(n, p.chips); p.chips -= a; p.bet += a; if (!p.chips) p.allin = true; return a; }
  function roundDone() {
    const lv = live().filter(p => !p.allin);
    if (live().length <= 1) return true;
    return lv.every(p => p.acted && p.bet === G.toCall) || (lv.length === 0) || (lv.length === 1 && lv[0].bet >= G.toCall && lv[0].acted);
  }
  async function loop() {
    if (!view.contains(T.root)) return;
    if (live().length <= 1) return showdown();
    if (roundDone()) return nextStreet();
    const p = P[G.cur];
    if (p.folded || p.allin) { G.cur = (G.cur + 1) % P.length; return loop(); }
    paint();
    if (p.me) return myTurn();
    T.act.replaceChildren();
    csSay(T, `${p.name} tänker …`);
    await csWait(520);
    if (!view.contains(T.root)) return;
    owlAct(p);
    G.cur = (G.cur + 1) % P.length;
    paint();
    loop();
  }
  function owlAct(p) {
    const call = G.toCall - p.bet, pot = G.pot + P.reduce((s, x) => s + x.bet, 0);
    const eq = pkEquity(p.cards, G.board, Math.max(1, live().length - 1), 160) + (Math.random() - .5) * .12;
    const odds = call / Math.max(1, pot + call);
    p.acted = true;
    if (G.raises < 3 && p.chips > call && (eq > .62 || (eq > .45 && Math.random() < .25) || Math.random() < .05)) {
      put(p, call + raiseSize()); G.toCall = p.bet; G.raises++; p.act = "Höjer"; P.forEach(x => { if (x !== p) x.acted = false; }); sfx("coin", 2);
    } else if (call <= 0) p.act = "Checkar";
    else if (eq >= odds - .04 || Math.random() < .08) { put(p, call); p.act = p.allin ? "All in" : "Synar"; sfx("coin", 1); }
    else { p.folded = true; p.act = "Lägger sig"; }
  }
  async function myTurn() {
    // En glosa per runda: rätt = din vinstchans syns och du får höja
    if (!G.askedStreet) {
      G.askedStreet = true;
      T.act.replaceChildren();
      const ok = await csQuiz(T, T.next(), ["Före floppen", "Floppen", "Turn", "River"][G.street] + ": rätt svar visar din vinstchans och låter dig höja");
      if (!view.contains(T.root)) return;
      G.quizOk = ok;
      const eqEl = T.felt.querySelector(".pk-eq");
      if (ok) {
        const eq = pkEquity(me.cards, G.board, Math.max(1, live().length - 1));
        eqEl.textContent = `Vinstchans ${Math.round(eq * 100)} %`;
        eqEl.className = "pk-eq " + (eq > .55 ? "hi" : eq > .3 ? "mid" : "lo");
      } else { eqEl.textContent = "Fel svar – ingen ledtråd och ingen höjning den här rundan"; eqEl.className = "pk-eq lo"; }
    }
    const call = Math.min(G.toCall - me.bet, me.chips);
    csSay(T, (call > 0 ? `${call} att syna` : "Din tur") + (G.flip.every(Boolean) ? "" : " – titta ner och vänd upp dina kort"));
    const list = [["Lägg dig", "bad", () => act("fold")], [call > 0 ? `Syna ${call}` : "Checka", "go", () => act("call")]];
    if (G.raises < 3 && me.chips > call) list.push([`Höj ${raiseSize()}`, "gold" + (G.quizOk ? "" : " locked"), () => G.quizOk ? act("raise") : toast("Höja kräver rätt svar på rundans glosa"), G.quizOk ? "" : "kräver rätt glosa"]);
    csButtons(T, list);
  }
  function act(kind) {
    const call = G.toCall - me.bet;
    me.acted = true;
    if (kind === "fold") { me.folded = true; me.act = "Lägger sig"; }
    else if (kind === "call") { if (call > 0) { put(me, call); sfx("coin", 1); me.act = me.allin ? "All in" : "Synar"; } else me.act = "Checkar"; }
    else { put(me, call + raiseSize()); G.toCall = me.bet; G.raises++; me.act = "Höjer"; P.forEach(x => { if (x !== me) x.acted = false; }); sfx("coin", 2); }
    syncMe();
    T.act.replaceChildren();
    G.cur = (G.cur + 1) % P.length;
    loop();
  }
  function nextStreet() {
    P.forEach(p => { G.pot += p.bet; p.bet = 0; p.acted = false; if (!p.folded) p.act = ""; });
    G.toCall = 0; G.raises = 0; G.askedStreet = false;
    if (G.street === 3) return showdown();
    G.street++;
    const n = G.street === 1 ? 3 : 1;
    G.shoe.pop();   // bränn ett kort
    for (let i = 0; i < n; i++) G.board.push(G.shoe.pop());
    sfx("flip");
    T.felt.querySelector(".pk-eq").classList.add("hidden");
    G.cur = (G.btn + 1) % P.length;
    paint();
    setTimeout(loop, csMs(800));
  }
  async function showdown() {
    G.over = true;
    P.forEach(p => { G.pot += p.bet; p.bet = 0; });
    while (G.board.length < 5 && live().length > 1) { G.board.push(G.shoe.pop()); paint(); await csWait(250); }
    const lv = live();
    let winners, txt;
    if (lv.length === 1) { winners = lv; txt = lv[0].me ? `Alla la sig – du vann potten på ${G.pot}!` : `${lv[0].name} vann potten på ${G.pot}.`; }
    else {
      const vals = lv.map(p => ({ p, v: pkEval(p.cards.concat(G.board)) }));
      const best = Math.max(...vals.map(x => x.v));
      winners = vals.filter(x => x.v === best).map(x => x.p);
      const hn = pkName(best);
      txt = winners.length > 1 ? `Delad pott (${hn}).` : winners[0].me ? `Du vann ${G.pot} med ${hn.toLowerCase()}!` : `${winners[0].name} vann ${G.pot} med ${hn.toLowerCase()}.`;
    }
    const share = Math.floor(G.pot / winners.length);
    winners.forEach(p => { p.chips += share; p.win = true; });
    syncMe();
    paint(true);
    if (!me.folded && !G.flip.every(Boolean)) { G.flip = [true, true]; G.handDrawn = -1; paint(true); }
    const meWon = winners.includes(me);
    csSay(T, txt, meWon ? "good" + (winners.length === 1 ? " big" : "") : "bad");
    if (meWon) { sfx("coin", 6); if (typeof burst === "function") burst(T.felt.querySelector(".pk-pot"), "gold", 22); }
    csButtons(T, [["Nästa hand", "go", newHand], ["Till kasinot", "", () => showCasino()]]);
  }
  newHand();
}

// =====================================================================
//  ▲▼ Högre eller lägre (poäng, inga marker)
// =====================================================================
function csHilo(d) {
  const T = csTable("Högre eller lägre", d);
  T.root.querySelector(".cs-bank").classList.add("hidden");
  const best0 = Number(load("app.hiloBest", 0)) || 0;
  const G = { shoe: csShoe(1), cur: null, score: 0, streak: 0 };
  T.felt.innerHTML = `<div class="hl-score"><b>0</b><small>poäng</small><span class="hl-best"></span></div><div class="hl-cards"><div class="hl-slot cur"></div><div class="hl-slot nxt"></div></div>`;
  const best = () => Math.max(best0, Number(load("app.hiloBest", 0)) || 0);
  const drawScore = () => { T.felt.querySelector(".hl-score b").textContent = G.score; T.felt.querySelector(".hl-best").textContent = `Rekord ${best()}`; };
  function start() {
    G.shoe = csShoe(1); G.cur = G.shoe.pop(); G.score = 0;
    T.felt.querySelector(".hl-slot.cur").replaceChildren(csCardEl(G.cur));
    T.felt.querySelector(".hl-slot.nxt").replaceChildren(csCardEl(null, true));
    drawScore(); ask();
  }
  function ask() {
    csSay(T, `Är nästa kort högre eller lägre än ${csRankTxt(G.cur.r)}?`);
    csButtons(T, [["Högre", "go up", () => guess(1)], ["Lägre", "bad down", () => guess(-1)]]);
  }
  async function guess(dir) {
    T.act.dataset.busy = "1"; T.act.replaceChildren();
    if (G.shoe.length < 2) G.shoe = csShoe(1);
    const nx = G.shoe.pop();
    const slot = T.felt.querySelector(".hl-slot.nxt");
    slot.replaceChildren(csCardEl(nx)); sfx("flip");
    await csWait(450);
    const diff = Math.sign(nx.r - G.cur.r);
    if (diff === 0) { csSay(T, "Lika! Det räknas inte – fortsätt."); }
    else if (diff === dir) {
      csSay(T, "Rätt gissat! Svara rätt på glosan för dubbla poäng.", "good");
      await csWait(500);
      const ok = await csQuiz(T, T.next(), "Rätt svar = 2 poäng i stället för 1");
      if (!view.contains(T.root)) return;
      G.score += ok ? 2 : 1;
      if (G.score > best()) save("app.hiloBest", G.score);
      drawScore(); playClass(T.felt.querySelector(".hl-score"), "pop");
    } else {
      delete T.act.dataset.busy;
      csSay(T, `Fel – det blev ${csRankTxt(nx.r)}. Du fick ${G.score} poäng.` + (G.score >= best() && G.score > 0 ? " Nytt rekord!" : ""), "bad");
      if (G.score >= best() && G.score > 0 && typeof burst === "function") burst(T.felt.querySelector(".hl-score"), "gold", 20);
      csButtons(T, [["Spela igen", "go", start], ["Till kasinot", "", () => showCasino()]]);
      return;
    }
    G.cur = nx;
    T.felt.querySelector(".hl-slot.cur").replaceChildren(csCardEl(G.cur));
    slot.replaceChildren(csCardEl(null, true));
    delete T.act.dataset.busy;
    ask();
  }
  start();
}

// ---------- Kopplingar ----------
// Kortspel i Öva öppnar kasinot (Kortspel mot bläckfisken finns kvar där inne)
(function csHook() {
  const m = typeof MODES !== "undefined" ? MODES.find(x => x.id === "cardgame") : null;
  if (m) {
    m.name = "Kortspel"; m.desc = "Kasinot: Blackjack, Texas Hold'em, Högre eller lägre och kortspelet mot bläckfisken";
    m.run = d => showCasino(d);
  }
  if (typeof STUDY_VIEWS !== "undefined") STUDY_VIEWS.add("casino-game");
  const prev = typeof klViewChange === "function" ? klViewChange : null;
  window.klViewChange = function (name) {
    if (prev) prev(name);
    if (name !== "casino" && name !== "casino-game") document.body.classList.remove("casino-on");
  };
})();
