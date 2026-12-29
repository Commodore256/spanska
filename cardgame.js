"use strict";
// =====================================================================
//  🃏 Kortspel (Öva → Kortspel): ett kortspel mot bläckfisken vid ett spelbord i ett mörkt rum.
//  Varje spelkort är ett av dina kort (ett ord eller begrepp) med en färg och en siffra, som Uno:
//  man lägger ett kort med samma färg eller siffra – men först måste man svara rätt på kortets fråga.
//  Fel svar: kortet går tillbaka och man drar ett nytt. Den som först blir av med alla kort vinner.
//  Specialkort: ⇄ Byt språk (frågorna vänds åt andra hållet), ⦸ Hoppa över, ×2 Dubbel fråga
//  (motståndaren måste klara två frågor, annars drar den två kort) och ★ Joker (välj färg).
//  Svaren räknas som vanlig övning (XP och smart repetition).
// =====================================================================
const KG_SUITS = [
  { id: "r", name: "röd", sym: "♥", c1: "#e8554e", c2: "#9e2a22" },
  { id: "b", name: "blå", sym: "♠", c1: "#4a7fe0", c2: "#1f3f8a" },
  { id: "g", name: "grön", sym: "♣", c1: "#36b56c", c2: "#156b3a" },
  { id: "y", name: "guld", sym: "♦", c1: "#f0c24b", c2: "#a87b12" }
];
const KG_SP = {
  swap: { icon: "⇄", name: "Byt språk" },
  skip: { icon: "⦸", name: "Hoppa över" },
  dbl: { icon: "×2", name: "Dubbel fråga" },
  wild: { icon: "★", name: "Joker" }
};
const KG_START = 6, KG_OWL_OK = .78;
let KG = null;   // spelet som pågår

if (typeof MODES !== "undefined") MODES.push({
  id: "cardgame", icon: "🃏", name: "Kortspel", min: 4,
  desc: "Spela kort mot bläckfisken vid ett spelbord – svara rätt för att få lägga kortet",
  run: d => showCardGame(d)
});

const KG_TROPHY = `<svg viewBox="0 0 80 80" aria-hidden="true"><defs><linearGradient id="kgTr" x1="0" x2="1"><stop offset="0" stop-color="#b8860b"/><stop offset=".45" stop-color="#ffe08a"/><stop offset="1" stop-color="#c9971c"/></linearGradient></defs>
  <path d="M22 12h36v14c0 13-8 22-18 22s-18-9-18-22z" fill="url(#kgTr)"/><path d="M22 17H12c0 10 5 16 12 17M58 17h10c0 10-5 16-12 17" fill="none" stroke="#e0b23a" stroke-width="4" stroke-linecap="round"/>
  <path d="M35 47h10v10H35z" fill="#c9971c"/><rect x="25" y="57" width="30" height="8" rx="2" fill="url(#kgTr)"/><rect x="21" y="65" width="38" height="7" rx="2" fill="#6b4a12"/>
  <path d="M40 19l3 6 6.5 1-4.7 4.6 1.1 6.4-5.9-3.1-5.9 3.1 1.1-6.4-4.7-4.6 6.5-1z" fill="#fff6d0"/><path d="M28 15c0 9 2 16 6 21" stroke="#fff6d0" stroke-width="2.5" fill="none" stroke-linecap="round" opacity=".7"/></svg>`;
function kgSuit(id) { return KG_SUITS.find(s => s.id === id) || null; }
function kgBuildDeck(items) {
  const cards = [], its = shuffle(items.slice());
  let k = 0, id = 0;
  const it = () => its[k++ % its.length];
  for (const s of KG_SUITS) {
    for (let v = 1; v <= 7; v++) cards.push({ id: ++id, suit: s.id, val: v, sp: null, item: it() });
    for (const sp of ["swap", "skip", "dbl"]) cards.push({ id: ++id, suit: s.id, val: null, sp, item: it() });
  }
  cards.push({ id: ++id, suit: null, val: null, sp: "wild", item: it() }, { id: ++id, suit: null, val: null, sp: "wild", item: it() });
  return shuffle(cards);
}
function kgTop() { return KG.disc[KG.disc.length - 1]; }
function kgPlayable(c) {
  const t = kgTop();
  if (!t) return true;
  if (c.sp === "wild") return true;
  if (c.suit && c.suit === KG.color) return true;
  if (c.val != null && c.val === t.val) return true;
  if (c.sp && c.sp === t.sp) return true;
  return false;
}
// Vilken sida av kortet som syns (frågan) – Byt språk vänder på det
function kgFace(item) { return KG.side === "es" ? item.es : item.sv; }
function kgAns(item) { return KG.side === "es" ? item.sv : item.es; }

// ---------- Bordet ----------
const KG_OWL_BACK = `<svg viewBox="0 0 60 60" aria-hidden="true"><circle cx="30" cy="30" r="26" fill="none" stroke="#e9c46a" stroke-width="2" opacity=".75"/><path d="M30 12c-8 0-13 5.5-13 12.500 0 4 1.500 7 4 9-1 4-3.500 7-7 7.500 1 2.500 6 2.500 8.500-1 .3 3-1 5.500-3 7 2.500 1.800 6.500-.5 7.200-5h6.600c.7 4.500 4.700 6.800 7.200 5-2-1.500-3.300-4-3-7 2.500 3.500 7.500 3.500 8.500 1-3.500-.5-6-3.500-7-7.500 2.500-2 4-5 4-9C43 17.500 38 12 30 12z" fill="#e9c46a" opacity=".9"/><circle cx="25" cy="26" r="3.6" fill="#3a1520"/><circle cx="35" cy="26" r="3.6" fill="#3a1520"/><path d="M27.500 31.500q2.500 2 5 0" stroke="#3a1520" stroke-width="1.6" fill="none" stroke-linecap="round"/></svg>`;
const KG_CANDLE = `<svg class="kg-candle-svg" viewBox="0 0 40 110" aria-hidden="true"><defs><linearGradient id="kgWax" x1="0" x2="1"><stop offset="0" stop-color="#d8c9a6"/><stop offset=".45" stop-color="#fff6df"/><stop offset="1" stop-color="#cbb98f"/></linearGradient></defs>
  <ellipse cx="20" cy="104" rx="17" ry="5" fill="#5a4630"/><rect x="5" y="96" width="30" height="8" rx="3" fill="#8a6a3f"/><rect x="10" y="40" width="20" height="58" rx="3" fill="url(#kgWax)"/>
  <path d="M10 46c3 2 3 9 0 13M30 44c-3 3-2 7 0 10M18 41c0 4 3 4 3 8" stroke="#f3e7c8" stroke-width="2.2" fill="none" stroke-linecap="round"/><path d="M20 40v-6" stroke="#2b2118" stroke-width="1.6"/>
  <g class="kg-flame"><path d="M20 4c5 8 8 13 8 19a8 8 0 0 1-16 0c0-6 3-11 8-19z" fill="#ffb347"/><path d="M20 13c3 5 4 8 4 11a4 4 0 0 1-8 0c0-3 1-6 4-11z" fill="#fff3c4"/></g></svg>`;
const KG_GLASS = `<svg viewBox="0 0 60 90" aria-hidden="true"><path d="M14 6h32c0 18-5 32-16 34-11-2-16-16-16-34z" fill="rgba(255,255,255,.08)" stroke="rgba(255,255,255,.35)" stroke-width="1.5"/><path d="M16 22c4 6 24 6 28 0-1 9-6 16-14 17-8-1-13-8-14-17z" fill="#7a1f2b" opacity=".85"/><path d="M30 40v34" stroke="rgba(255,255,255,.35)" stroke-width="2"/><ellipse cx="30" cy="78" rx="13" ry="3.5" fill="none" stroke="rgba(255,255,255,.35)" stroke-width="1.5"/><path d="M19 10c0 10 2 18 5 22" stroke="rgba(255,255,255,.5)" stroke-width="2" fill="none" stroke-linecap="round"/></svg>`;
const KG_DICE = `<svg viewBox="0 0 80 50" aria-hidden="true"><g transform="rotate(-12 22 25)"><rect x="6" y="9" width="32" height="32" rx="6" fill="#f4eee3" stroke="#bfb3a0"/><circle cx="15" cy="18" r="3" fill="#2b2118"/><circle cx="22" cy="25" r="3" fill="#2b2118"/><circle cx="29" cy="32" r="3" fill="#2b2118"/></g><g transform="rotate(16 58 26)"><rect x="42" y="11" width="30" height="30" rx="6" fill="#f4eee3" stroke="#bfb3a0"/><circle cx="50" cy="19" r="2.8" fill="#9e2a22"/><circle cx="64" cy="19" r="2.8" fill="#9e2a22"/><circle cx="50" cy="33" r="2.8" fill="#9e2a22"/><circle cx="64" cy="33" r="2.8" fill="#9e2a22"/></g></svg>`;
const KG_CHIPS = `<svg viewBox="0 0 70 60" aria-hidden="true">${[0, 1, 2, 3, 4].map(i => `<g transform="translate(0 ${-i * 5})"><ellipse cx="22" cy="50" rx="18" ry="7" fill="${i % 2 ? "#9e2a22" : "#1f3f8a"}"/><ellipse cx="22" cy="48" rx="18" ry="7" fill="${i % 2 ? "#e8554e" : "#4a7fe0"}" stroke="#fff" stroke-width="1.2" stroke-dasharray="4 4"/></g>`).join("")}${[0, 1, 2].map(i => `<g transform="translate(0 ${-i * 5})"><ellipse cx="50" cy="54" rx="16" ry="6" fill="#a87b12"/><ellipse cx="50" cy="52" rx="16" ry="6" fill="#f0c24b" stroke="#fff6d0" stroke-width="1" stroke-dasharray="3 3"/></g>`).join("")}</svg>`;
const KG_WATCH = `<svg viewBox="0 0 70 70" aria-hidden="true"><path d="M35 6c-6 0-9 4-9 4" stroke="#c9a227" stroke-width="2" fill="none"/><circle cx="35" cy="38" r="22" fill="#d9b44a" stroke="#8a6a1c" stroke-width="2"/><circle cx="35" cy="38" r="17" fill="#fbf4e2"/><path d="M35 38V27M35 38l7 4" stroke="#2b2118" stroke-width="2" stroke-linecap="round"/><circle cx="35" cy="14" r="3.5" fill="none" stroke="#c9a227" stroke-width="2"/></svg>`;

function showCardGame(deck) {
  const items = (deck.items || []).filter(i => i.sv && i.es);
  if (items.length < 4) { toast("Kortspelet behöver minst 4 kort"); return; }
  titleEl.textContent = "Kortspel";
  goBack = () => kgLeave(deck.back); reopen = null;
  render("tpl-cardgame", "cardgame");
  document.body.classList.add("kg-on");
  const root = view.querySelector(".kg-view");
  root.innerHTML = `
    <div class="kg-room"><i class="kg-lampcone"></i><span class="kg-lamp"><i></i></span></div>
    <div class="kg-top">
      <button class="kg-x" type="button" aria-label="Avsluta">✕</button>
      <button class="kg-dir" type="button" title="Frågornas håll"></button>
    </div>
    <div class="kg-table"><i class="kg-felt"></i><i class="kg-light"></i></div>
    <div class="kg-decos">
      <span class="kg-deco kg-candle c1">${KG_CANDLE}<i class="kg-glow"></i></span>
      <span class="kg-deco kg-candle c2">${KG_CANDLE}<i class="kg-glow"></i></span>
      <span class="kg-deco kg-glass">${KG_GLASS}</span>
      <span class="kg-deco kg-dice">${KG_DICE}</span>
      <span class="kg-deco kg-chips">${KG_CHIPS}</span>
      <span class="kg-deco kg-watch">${KG_WATCH}</span>
    </div>
    <div class="kg-owlseat"><span class="kg-owl"></span></div>
    <div class="kg-area kg-init"><span class="kg-owln"></span></div>
    <span class="kg-turn"></span>
    <span class="kg-say hidden"></span>
    <div class="kg-ask hidden"></div>
    <div class="kg-banner hidden"></div>`;
  const owl = root.querySelector(".kg-owl");
  if (typeof mascotEl === "function") owl.append(mascotEl("idle", "kg-owlfig"));
  KG = {
    deck, items, pool: typeof mcPool === "function" ? mcPool(deck) : items, root, area: root.querySelector(".kg-area"),
    draw: kgBuildDeck(items), disc: [], me: [], owl: [], els: new Map(), turn: "me", color: null,
    side: isLanguage() ? "es" : "sv", busy: true, over: false, sess: practiceSession(), right: 0, asked: 0, xp: 0, pending: null
  };
  root.querySelector(".kg-x").onclick = () => kgLeave(deck.back);
  root.querySelector(".kg-dir").onclick = () => toast(`Frågorna: du ser ${KG.side === "es" ? sideLabels().es : sideLabels().sv} och svarar på ${KG.side === "es" ? sideLabels().sv : sideLabels().es}. ⇄-korten vänder på det.`);
  kgDrawDir();
  addEventListener("resize", kgLayout);
  // Första kortet på högen: ett vanligt sifferkort
  const first = KG.draw.findIndex(c => c.val != null);
  KG.disc.push(KG.draw.splice(first, 1)[0]);
  KG.color = kgTop().suit;
  for (const c of [...KG.draw, ...KG.disc]) kgCardEl(c);
  kgLayout();
  void KG.area.offsetWidth;            // korten ska inte flyga in från hörnet första gången
  KG.area.classList.remove("kg-init");
  // Dela ut: ett kort i taget, varannan gång
  const dealOne = (who, i) => setTimeout(() => {
    if (KG?.root !== root) return;
    KG[who].push(KG.draw.pop());
    kgLayout(); sfx("flip");
  }, 250 + i * 130);
  for (let i = 0; i < KG_START * 2; i++) dealOne(i % 2 ? "owl" : "me", i);
  setTimeout(() => {
    if (KG?.root !== root) return;
    KG.busy = false; kgTurnShow();
    kgSay(`Lycka till! Samma färg eller siffra – men du måste kunna ${isLanguage() ? "ordet" : "begreppet"} på kortet.`, 3800);
  }, 400 + KG_START * 2 * 130);
}
function kgLeave(back) {
  removeEventListener("resize", kgLayout);
  document.body.classList.remove("kg-on");
  KG = null;
  (back || showHome)();
}
function kgDrawDir() {
  const b = KG.root.querySelector(".kg-dir"), L = sideLabels();
  b.innerHTML = `<b>${KG.side === "es" ? L.es : L.sv}</b><span>→</span><b>${KG.side === "es" ? L.sv : L.es}</b>`;
}
// Ett spelkort: framsida (färg, siffra/symbol och ordet) och baksida (bläckfisken)
function kgCardEl(c) {
  if (KG.els.has(c.id)) return KG.els.get(c.id);
  const s = kgSuit(c.suit), e = el("div", "kg-card" + (c.sp ? " sp-" + c.sp : "") + (s ? " s-" + s.id : " s-wild"));
  if (s) { e.style.setProperty("--c1", s.c1); e.style.setProperty("--c2", s.c2); }
  const mark = c.sp ? KG_SP[c.sp].icon : String(c.val);
  e.innerHTML = `<div class="kg-in"><div class="kg-front"><span class="kg-cn tl">${mark}<i>${s ? s.sym : "★"}</i></span><span class="kg-word"></span>${c.sp ? `<span class="kg-spname">${KG_SP[c.sp].name}</span>` : ""}<span class="kg-cn br">${mark}<i>${s ? s.sym : "★"}</i></span></div><div class="kg-back">${KG_OWL_BACK}</div></div>`;
  e.querySelector(".kg-word").textContent = kgFace(c.item);
  e.dataset.id = c.id;
  e.onclick = () => kgClick(c);
  KG.area.append(e);
  KG.els.set(c.id, e);
  return e;
}
function kgWords() {
  for (const c of [...KG.me, ...KG.disc, ...KG.owl, ...KG.draw]) {
    const e = KG.els.get(c.id);
    if (e) e.querySelector(".kg-word").textContent = kgFace(c.item);
  }
}
// Var korten ligger: din hand i en solfjäder längst ner, bläckfiskens överst, högarna i mitten
function kgLayout() {
  if (!KG) return;
  const W = KG.area.clientWidth, H = KG.area.clientHeight;
  const cw = Math.max(58, Math.min(100, W * .18, H * .12)), ch = cw * 1.45;
  KG.area.style.setProperty("--cw", cw + "px");
  const place = (c, x, y, rot = 0, face = true, z = 1, sc = 1) => {
    const e = KG.els.get(c.id);
    if (!e) return;
    e.style.transform = `translate(${(x - cw / 2).toFixed(1)}px, ${(y - ch / 2).toFixed(1)}px) rotate(${rot.toFixed(1)}deg) scale(${sc})`;
    e.style.zIndex = z;
    e.classList.toggle("down", !face);
  };
  // Draghögen och slänghögen
  KG.draw.forEach((c, i) => place(c, W / 2 - cw * .75, H * .47 - Math.min(i, 8) * .9, -3, false, 2 + i));
  KG.disc.forEach((c, i) => {
    const r = ((c.id * 37) % 15) - 7;
    place(c, W / 2 + cw * .75 + ((c.id * 13) % 7) - 3, H * .47 + ((c.id * 7) % 5) - 2, r, true, 40 + i);
  });
  // Bläckfiskens hand (baksidor): bläckfisken håller korten framför sig, ansiktet syns ovanför
  const ob = KG.root.querySelector(".kg-owl")?.getBoundingClientRect();
  const oy = ob?.height ? ob.top + ob.height * .62 + ch * .82 / 2 : H * .18;
  const on = KG.owl.length, ospan = Math.min(W * .5, Math.max(0, on - 1) * cw * .42);
  KG.owl.forEach((c, i) => {
    const t = on > 1 ? i / (on - 1) - .5 : 0;
    place(c, W / 2 + t * ospan, oy + Math.abs(t) * 10, 180 - t * 18, false, 80 + i, .82);
  });
  KG.area.querySelectorAll(".kg-card.ok, .kg-card.pick").forEach(e => e.classList.remove("ok", "pick"));
  // Din hand
  const n = KG.me.length, span = Math.min(W - cw * 1.1, Math.max(0, n - 1) * cw * .86), myTurn = KG.turn === "me" && !KG.busy && !KG.over;
  KG.me.forEach((c, i) => {
    const t = n > 1 ? i / (n - 1) - .5 : 0;
    const e = KG.els.get(c.id);
    if (e) e.classList.toggle("ok", myTurn && kgPlayable(c));
    if (c === KG.focus) return;
    place(c, W / 2 + t * span, H - ch * .62 + t * t * 34, t * 22, true, 120 + i);
  });
  if (myTurn && !KG.me.some(kgPlayable) && KG.draw.length) KG.els.get(KG.draw[KG.draw.length - 1].id)?.classList.add("pick");
  const cnt = KG.area.querySelector(".kg-owln");
  cnt.textContent = `${on} kort`;
  cnt.style.transform = `translate(${(W / 2 + ospan / 2 + cw * .55).toFixed(1)}px, ${(oy - 12).toFixed(1)}px)`;
  KG.root.querySelector(".kg-turn").style.top = (oy + ch * .82 / 2 + 2).toFixed(1) + "px";
}
// Var kortet du svarar på ligger: mitt emellan bläckfisken och frågerutan längst ner
function kgLiftScale(H, cw) { return Math.max(1.15, Math.min(1.65, (H * .3) / (cw * 1.45))); }
function kgLiftY(H, cw) {
  const box = KG.root.querySelector(".kg-ask"), top = KG.root.querySelector(".kg-turn")?.getBoundingClientRect().bottom || H * .25;
  const ch = cw * 1.45, bottom = H - (box && !box.classList.contains("hidden") ? box.offsetHeight + 24 : 230);
  const mid = Math.max(top + ch * kgLiftScale(H, cw) / 2 + 6, (top + bottom) / 2);
  return mid - ch / 2;
}
function kgTurnShow() {
  const t = KG.root.querySelector(".kg-turn");
  t.textContent = KG.over ? "" : KG.turn === "me" ? "Din tur" : `${typeof mName === "function" ? mName() : "Bläckfisken"}s tur`;
  t.classList.toggle("mine", KG.turn === "me");
  t.style.setProperty("--tc", (kgSuit(KG.color) || KG_SUITS[3]).c1);
  kgLayout();
}
function kgSay(text, ms = 2600) {
  const b = KG?.root.querySelector(".kg-say");
  if (!b) return;
  b.textContent = text;
  b.classList.remove("hidden");
  playClass(b, "kg-sayin");
  clearTimeout(KG.sayT);
  KG.sayT = setTimeout(() => b.classList.add("hidden"), ms);
}
function kgBanner(text, ms = 1400) {
  const b = KG?.root.querySelector(".kg-banner");
  if (!b) return;
  b.textContent = text;
  b.classList.remove("hidden");
  playClass(b, "kg-bn");
  clearTimeout(KG.bnT);
  KG.bnT = setTimeout(() => b.classList.add("hidden"), ms);
}
function kgDraw(who, n = 1) {
  for (let i = 0; i < n; i++) {
    if (!KG.draw.length) {
      // Slänghögen blandas och blir en ny draghög (det översta kortet ligger kvar)
      const top = KG.disc.pop();
      KG.draw = shuffle(KG.disc); KG.disc = [top];
      if (!KG.draw.length) break;
    }
    KG[who].push(KG.draw.pop());
  }
  sfx("flip");
  kgLayout();
}

// ---------- Din tur ----------
function kgClick(c) {
  if (!KG || KG.busy || KG.over) return;
  if (KG.draw.includes(c)) { if (KG.turn === "me") kgDrawTurn(); return; }
  if (!KG.me.includes(c) || KG.turn !== "me") return;
  if (!kgPlayable(c)) {
    const e = KG.els.get(c.id); playClass(e, "shake"); sfx("nope");
    toast(`Passar inte – lägg ${kgSuit(KG.color)?.name || ""} färg, samma ${kgTop().val != null ? "siffra" : "symbol"} eller en joker`);
    return;
  }
  kgAsk(c);
}
function kgDrawTurn() {
  KG.busy = true;
  kgDraw("me", 1);
  kgSay("Du drog ett kort.", 1600);
  setTimeout(() => kgNext("owl"), 700);
}
// Frågan: kortet kommer fram i mitten och fyra svar visas
function kgQuiz(item, { cardEl = null, title = "" } = {}) {
  return new Promise(resolve => {
    const box = KG.root.querySelector(".kg-ask");
    box.replaceChildren();
    const L = sideLabels(), qSide = KG.side, aSide = qSide === "es" ? "sv" : "es";
    const q = kgFace(item), a = kgAns(item);
    const head = el("div", "kg-q");
    if (title) head.append(el("small", "kg-qt", title));
    head.append(el("small", "", isLanguage() ? `Vad är det på ${(aSide === "es" ? L.es : L.sv).toLowerCase()}?` : `Välj rätt ${(aSide === "es" ? L.es : L.sv).toLowerCase()}`));
    if (!cardEl || q.length > 38) head.append(el("b", "kg-qw" + (q.length > 38 ? " long" : ""), q));
    const choices = typeof mcChoices === "function" ? mcChoices(a, aSide, KG.pool, { prompt: q }) : shuffle([{ text: a, label: a, ok: true }]);
    const opts = el("div", "kg-opts" + (choices.some(o => String(o.label || o.text).length > 28) ? " one" : ""));
    KG.sess.mark();
    choices.forEach((o, i) => {
      const b = el("button", "kg-opt"); b.type = "button";
      b.style.setProperty("--i", i);
      if (o.ok) b.dataset.ok = "1";
      b.append(el("span", "kg-optn", String(i + 1)), el("span", "", o.label || o.text));
      b.onclick = () => {
        if (box.dataset.done) return;
        box.dataset.done = "1";
        opts.querySelectorAll(".kg-opt").forEach(x => { x.disabled = true; });
        const ok = !!o.ok;
        opts.querySelectorAll(".kg-opt").forEach((x, j) => { if (choices[j].ok) x.classList.add("right"); });
        if (!ok) b.classList.add("wrong");
        KG.asked++; if (ok) KG.right++;
        const res = KG.sess.answer(item, ok, b, "mc", false, false, { kind: "mc", q, opts: choices.map(x => x.text) });
        if (res) KG.xp += res.gained || 0;
        sfx(ok ? "correct" : "wrong");
        document.removeEventListener("keydown", key);
        setTimeout(() => { box.classList.add("hidden"); delete box.dataset.done; resolve(ok); }, ok ? 650 : 1500);
      };
      opts.append(b);
    });
    const key = e => { if (!KG || !box.isConnected) return document.removeEventListener("keydown", key); const n = Number(e.key); if (n >= 1 && n <= choices.length) opts.children[n - 1]?.click(); };
    document.addEventListener("keydown", key);
    box.append(head, opts);
    box.classList.remove("hidden");
    box.classList.toggle("withcard", !!cardEl);
  });
}
async function kgAsk(c) {
  KG.busy = true;
  KG.focus = c;
  const e = KG.els.get(c.id), W = KG.area.clientWidth, H = KG.area.clientHeight;
  const cw = parseFloat(KG.area.style.getPropertyValue("--cw")) || 80;
  e.style.zIndex = 300;
  e.classList.add("lifted");
  kgLayout();
  sfx("select");
  const quiz = kgQuiz(c.item, { cardEl: e });
  e.style.transform = `translate(${W / 2 - cw / 2}px, ${kgLiftY(H, cw)}px) rotate(0deg) scale(${kgLiftScale(H, cw)})`;
  const ok = await quiz;
  if (!KG) return;
  e.classList.remove("lifted");
  KG.focus = null;
  if (!ok) {
    kgSay(`Rätt svar: ${kgAns(c.item)}. Du får dra ett kort.`, 2600);
    playClass(e, "shake");
    kgLayout();
    setTimeout(() => { if (!KG) return; kgDraw("me", 1); setTimeout(() => kgNext("owl"), 700); }, 500);
    return;
  }
  await kgPlay("me", c);
}
// Ett kort läggs på högen (och specialkortet gör sitt)
async function kgPlay(who, c) {
  KG[who].splice(KG[who].indexOf(c), 1);
  KG.disc.push(c);
  KG.color = c.suit || KG.color;
  sfx("flip");
  kgLayout();
  if (KG[who].length === 1) kgBanner(who === "me" ? "Sista kortet!" : `${typeof mName === "function" ? mName() : "Bläckfisken"} har ett kort kvar!`);
  if (!KG[who].length) return kgEnd(who);
  const other = who === "me" ? "owl" : "me";
  if (c.sp === "wild") {
    KG.color = who === "me" ? await kgPickColor() : kgOwlColor();
    if (!KG) return;
    kgBanner(`Färg: ${kgSuit(KG.color).name} ${kgSuit(KG.color).sym}`);
  }
  if (c.sp === "swap") {
    KG.side = KG.side === "es" ? "sv" : "es";
    kgDrawDir(); kgWords();
    KG.area.classList.remove("kg-swapfx"); void KG.area.offsetWidth; KG.area.classList.add("kg-swapfx");
    kgBanner("⇄ Byt språk!");
  }
  if (c.sp === "skip") { kgBanner(`⦸ ${other === "me" ? "Du" : typeof mName === "function" ? mName() : "Bläckfisken"} hoppar över!`); return setTimeout(() => kgNext(who), 1100); }
  if (c.sp === "dbl") { KG.pending = other; kgBanner("×2 Dubbel fråga!"); }
  setTimeout(() => kgNext(other), c.sp ? 1100 : 500);
}
function kgPickColor() {
  return new Promise(resolve => {
    const box = KG.root.querySelector(".kg-ask");
    box.replaceChildren();
    const h = el("div", "kg-q"); h.append(el("small", "", "Joker!"), el("b", "kg-qw", "Välj färg"));
    const row = el("div", "kg-colors");
    for (const s of KG_SUITS) {
      const b = el("button", "kg-color"); b.type = "button";
      b.style.setProperty("--c1", s.c1); b.style.setProperty("--c2", s.c2);
      b.append(el("span", "", s.sym), el("small", "", s.name));
      b.onclick = () => { box.classList.add("hidden"); sfx("select"); resolve(s.id); };
      row.append(b);
    }
    box.append(h, row);
    box.classList.remove("hidden", "withcard");
  });
}
function kgOwlColor() {
  const n = {};
  for (const c of KG.owl) if (c.suit) n[c.suit] = (n[c.suit] || 0) + 1;
  return Object.keys(n).sort((a, b) => n[b] - n[a])[0] || KG_SUITS[Math.floor(Math.random() * 4)].id;
}
// Nästa spelare (först en dubbel fråga om ett ×2-kort lades)
async function kgNext(who) {
  if (!KG || KG.over) return;
  KG.turn = who;
  KG.busy = true;
  kgTurnShow();
  if (KG.pending === who) {
    KG.pending = null;
    let ok = true;
    if (who === "me") {
      for (let i = 0; i < 2 && ok; i++) {
        const it = KG.items[Math.floor(Math.random() * KG.items.length)];
        ok = await kgQuiz(it, { title: `×2 Dubbel fråga · ${i + 1} av 2` });
        if (!KG) return;
      }
    } else {
      kgSay("Två frågor till mig? Okej …", 1600);
      await new Promise(r => setTimeout(r, 1500));
      ok = Math.random() < KG_OWL_OK * KG_OWL_OK + .1;
    }
    if (!KG) return;
    if (!ok) {
      kgDraw(who, 2);
      kgSay(who === "me" ? "Inte båda rätt – du drar två kort." : "Aj då, fel! Jag drar två kort.", 2200);
      return setTimeout(() => kgNext(who === "me" ? "owl" : "me"), 1300);
    }
    kgSay(who === "me" ? "Båda rätt – snyggt! Din tur." : "Båda rätt, he he.", 1800);
  }
  if (who === "me") {
    KG.busy = false; kgLayout();
    if (!KG.me.some(kgPlayable)) kgSay("Inget av dina kort passar – dra ett från högen.", 3000);
    return;
  }
  setTimeout(kgOwlTurn, 900 + Math.random() * 700);
}
// Bläckfiskens tur: lägger ett kort som passar (och svarar på frågan – ibland fel)
async function kgOwlTurn() {
  if (!KG || KG.over) return;
  const can = KG.owl.filter(kgPlayable);
  if (!can.length) {
    kgDraw("owl", 1);
    kgSay("Inget som passar … jag drar ett.", 1700);
    return setTimeout(() => kgNext("me"), 900);
  }
  const mine = KG.me.length;
  const pick = (mine <= 2 && can.find(c => c.sp && c.sp !== "wild")) || can.filter(c => !c.sp)[Math.floor(Math.random() * can.filter(c => !c.sp).length)] || can[0];
  const e = KG.els.get(pick.id);
  e.classList.remove("down");
  e.style.zIndex = 300;
  const W = KG.area.clientWidth, H = KG.area.clientHeight, cw = parseFloat(KG.area.style.getPropertyValue("--cw")) || 80;
  e.style.transform = `translate(${W / 2 - cw / 2}px, ${H * .3 - cw * .725}px) rotate(0deg) scale(1.25)`;
  sfx("flip");
  const q = kgFace(pick.item), a = kgAns(pick.item), ok = Math.random() < KG_OWL_OK;
  kgSay(`”${tchCutKg(q, 40)}” … ${ok ? a : "öh … " + kgWrongGuess(pick.item)}!`, 2200);
  await new Promise(r => setTimeout(r, 1700));
  if (!KG) return;
  if (!ok) {
    kgSay(`Nej, fel! Det heter ${a}. Jag drar ett kort.`, 2400);
    e.classList.add("down");
    kgLayout();
    setTimeout(() => { if (!KG) return; kgDraw("owl", 1); setTimeout(() => kgNext("me"), 800); }, 600);
    return;
  }
  kgPlay("owl", pick);
}
function tchCutKg(t, n) { t = String(t || ""); return t.length > n ? t.slice(0, n - 1) + "…" : t; }
function kgWrongGuess(item) {
  const side = KG.side === "es" ? "sv" : "es", others = KG.items.filter(x => x !== item && x[side]);
  return tchCutKg(others[Math.floor(Math.random() * others.length)]?.[side] || "…", 30);
}
// Slut: vinst eller förlust
function kgEnd(who) {
  KG.over = true; KG.busy = true;
  kgTurnShow();
  const win = who === "me", bonus = win ? 15 : 5;
  if (typeof addBonusXP === "function") addBonusXP(bonus);
  if (win && typeof earnCoins === "function") earnCoins(8);
  KG.xp += bonus;
  sfx(win ? "complete" : "fail");
  setMoodSafe(win ? "sad" : "celebrate");
  const box = KG.root.querySelector(".kg-ask");
  box.replaceChildren();
  const res = el("div", "kg-end" + (win ? " win" : ""));
  const ic = el("div", "kg-end-ic");
  if (win) ic.innerHTML = KG_TROPHY;
  else if (typeof mascotEl === "function") ic.append(mascotEl("celebrate", "kg-endowl"));
  res.append(ic, el("b", "", win ? "Du vann!" : `${typeof mName === "function" ? mName() : "Bläckfisken"} vann!`),
    el("span", "", `${KG.right} av ${KG.asked} rätt · +${KG.xp} XP`));
  const row = el("div", "kg-endrow");
  const again = el("button", "kg-btn go", "Spela igen"); again.type = "button";
  again.onclick = () => { const d = KG.deck; KG = null; showCardGame(d); };
  const back = el("button", "kg-btn", "Tillbaka"); back.type = "button";
  back.onclick = () => kgLeave(KG.deck.back);
  row.append(again, back);
  res.append(row);
  box.append(res);
  box.classList.remove("hidden", "withcard");
  if (win && typeof chParticles === "function") setTimeout(() => { if (KG?.root.isConnected) chParticles(KG.root, ic, { n: 26, colors: ["#ffd76a", "#e8554e", "#4a7fe0", "#36b56c", "#fff"], confetti: true }); }, 250);
  kgSay(win ? "Bra spelat! Revansch?" : "He he, den här gången vann jag!", 4000);
}
function setMoodSafe(mood) {
  const f = KG?.root.querySelector(".kg-owlfig");
  if (f && typeof setMood === "function") setMood(f, mood);
}

(function kgHooks() {
  const prev = typeof klViewChange === "function" ? klViewChange : null;
  window.klViewChange = function (name) {
    if (prev) prev(name);
    if (name !== "cardgame") { document.body.classList.remove("kg-on"); if (KG && !view.querySelector(".kg-view")) { removeEventListener("resize", kgLayout); KG = null; } }
  };
})();
