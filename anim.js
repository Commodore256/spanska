"use strict";
// =====================================================================
//  ✨ Fler animationer (snabba – inget ska sinka övningarna). Allt ritas med SVG/CSS, inga emojis.
//  Stängs av med ✨ Animationer i inställningarna och med "minska rörelse" på enheten.
//   1 Rätt svar: en ring sprids från knappen och en bock studsar fram
//   2 Fel svar: knappen skakar och det rätta svaret pulsar grönt
//   3 Flashcards: kortet landar med en studs och flyger iväg snett när du svarar
//   4 Kombo-flamman pumpar för varje rätt och slocknar med en rökpuff
//   6 Mynt flyger i en båge upp till en myntbricka uppe till höger som hoppar
//   7 Nivå upp: siffran rullar fram som på en spelautomat
//   8 Kistan skakar mer och mer, och ljusstrålar strömmar ut när locket flyger av
//   9 Nytt märke: medaljen faller ner, studsar och får ett glansljus
//  10 Streaken: siffran vänds som en flygplatstavla och lågan hoppar
//  15 Knapparna på startsidan och i Öva glider in en efter en
//  18 Glansljus sveper över Öva-knappen
//  20 Plugg-tid: linjen ritas från vänster och punkterna poppar fram en i taget
//  21 Veckoligan: "▲ N platser" när du klättrar
// =====================================================================
function anOn() { return typeof animOn === "function" && animOn() && !matchMedia("(prefers-reduced-motion: reduce)").matches; }
function anFixed(cls, rect, w, h) {
  const s = el("span", cls);
  Object.assign(s.style, { left: (rect.left + rect.width / 2 - w / 2) + "px", top: (rect.top + rect.height / 2 - h / 2) + "px", width: w + "px", height: h + "px" });
  document.body.append(s);
  return s;
}
const AN_CHECK = `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#2f9e44"/><path d="M6.5 12.5l3.6 3.6L17.5 8.6" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

// ---------- 1 + 2: rätt och fel svar ----------
function anRipple(t) {
  const r = t.getBoundingClientRect();
  if (!r.width) return;
  const d = Math.max(r.width, r.height) * 1.15;
  const ring = anFixed("an-ripple", r, d, d);
  ring.animate([{ transform: "scale(.2)", opacity: .7 }, { transform: "scale(1.25)", opacity: 0 }], { duration: 420, easing: "cubic-bezier(.2,.7,.3,1)" }).onfinish = () => ring.remove();
  const ck = el("span", "an-check"); ck.innerHTML = AN_CHECK;
  Object.assign(ck.style, { left: (r.right - 16) + "px", top: (r.top - 12) + "px" });
  document.body.append(ck);
  ck.animate([{ transform: "scale(0) rotate(-30deg)" }, { transform: "scale(1.25) rotate(8deg)", offset: .55 }, { transform: "scale(1) rotate(0)", offset: .8 }, { transform: "scale(1)", opacity: 0 }],
    { duration: 650, easing: "ease-out" }).onfinish = () => ck.remove();
}
function anWrong(t) {
  playClass(t, "an-shake");
  // Det rätta svaret pulsar grönt (när det syns, t.ex. i Flerval)
  setTimeout(() => {
    const right = view.querySelector(".mc-opt.right, .opt.right, .adv-opt.right, .exr-opt.right, [data-correct='1'].right");
    if (right && right !== t) playClass(right, "an-pulse");
  }, 120);
}
if (typeof fxOnAnswer === "function") {
  const realAnswer = fxOnAnswer;
  fxOnAnswer = function (ok, combo, from) {
    const t = typeof fxAnswerEl === "function" ? fxAnswerEl(from) : null;
    const r = realAnswer(ok, combo, from);
    if (anOn() && t) { if (ok) anRipple(t); else anWrong(t); }
    return r;
  };
}

// ---------- 4: kombon slocknar med en rökpuff ----------
if (typeof fxShatter === "function") {
  const realShatter = fxShatter;
  fxShatter = function (rect, tier) {
    realShatter(rect, tier);
    if (!anOn() || !rect || !rect.width) return;
    for (let i = 0; i < 6; i++) {
      const p = el("span", "an-smoke");
      const sz = 14 + Math.random() * 16;
      Object.assign(p.style, { left: (rect.left + 14 + Math.random() * 22) + "px", top: (rect.top + rect.height / 2) + "px", width: sz + "px", height: sz + "px" });
      document.body.append(p);
      p.animate([{ transform: "translate(-50%,-50%) scale(.4)", opacity: .55 }, { transform: `translate(calc(-50% + ${Math.round((Math.random() - .5) * 30)}px), calc(-50% - ${40 + Math.round(Math.random() * 30)}px)) scale(1.4)`, opacity: 0 }],
        { duration: 600 + Math.random() * 250, easing: "ease-out", delay: i * 30, fill: "backwards" }).onfinish = () => p.remove();
    }
  };
}

// ---------- 6: mynt flyger till en myntbricka ----------
let anPill = null, anPillN = 0, anPillT = 0;
function anCoinPill(add) {
  if (!anPill || !anPill.isConnected) {
    anPill = el("div", "an-coinpill");
    anPill.innerHTML = `<span class="an-cp-ic">${typeof FX_SHAPES !== "undefined" ? FX_SHAPES.coin : ""}</span><b>+0</b>`;
    document.body.append(anPill);
    anPillN = 0;
    requestAnimationFrame(() => anPill.classList.add("show"));
  }
  clearTimeout(anPillT);
  anPillT = setTimeout(() => { const p = anPill; if (!p) return; p.classList.remove("show"); setTimeout(() => p.remove(), 250); anPill = null; }, 1500);
  if (add) { anPillN += add; anPill.querySelector("b").textContent = `+${anPillN}`; playClass(anPill, "an-hop"); }
  return anPill;
}
function anCoins(n, from) {
  const src = from instanceof Element && from.isConnected ? from.getBoundingClientRect() : { left: innerWidth / 2 - 20, top: innerHeight / 2, width: 40, height: 40 };
  const pill = anCoinPill(0), dst = pill.getBoundingClientRect();
  const k = Math.min(8, Math.max(2, n));
  let landed = 0;
  for (let i = 0; i < k; i++) {
    const c = el("span", "an-coin"); c.innerHTML = FX_SHAPES.coin;
    const x0 = src.left + src.width / 2, y0 = src.top + src.height / 2;
    Object.assign(c.style, { left: x0 + "px", top: y0 + "px" });
    document.body.append(c);
    const dx = dst.left + 16 - x0, dy = dst.top + dst.height / 2 - y0, bend = (Math.random() - .5) * 120;
    c.animate([
      { transform: "translate(-50%,-50%) scale(.4) rotateY(0)", opacity: 0 },
      { transform: `translate(calc(-50% + ${Math.round(dx * .35 + bend)}px), calc(-50% + ${Math.round(dy * .2 - 70)}px)) scale(1.1) rotateY(180deg)`, opacity: 1, offset: .4 },
      { transform: `translate(calc(-50% + ${Math.round(dx)}px), calc(-50% + ${Math.round(dy)}px)) scale(.6) rotateY(360deg)`, opacity: .9 }
    ], { duration: 560 + i * 40, delay: i * 55, easing: "cubic-bezier(.45,0,.55,1)", fill: "backwards" }).onfinish = () => {
      c.remove();
      landed++;
      anCoinPill(landed === k ? n - Math.floor(n / k) * (k - 1) : Math.floor(n / k));
    };
  }
}
if (typeof showXP === "function") {
  const realShowXP = showXP;
  showXP = function (res, from) {
    const r = realShowXP(res, from);
    if (res && res.coins && anOn()) anCoins(res.coins, from instanceof Element ? from : (typeof fxLastTap !== "undefined" ? fxLastTap : null));
    return r;
  };
}

// ---------- 7: nivåsiffran rullar fram ----------
if (typeof fxLevelUp === "function") {
  const realLevel = fxLevelUp;
  fxLevelUp = function (level) {
    const before = document.querySelector(".fx-lvl");
    const r = realLevel(level);
    const bg = document.querySelector(".fx-lvl");
    if (!anOn() || !bg || bg === before) return r;
    const t = bg.querySelector(".fx-lvl-badge text");
    if (!t) return r;
    const fin = String(level), len = fin.length;
    let n = 0;
    const iv = setInterval(() => {
      n++;
      if (n >= 12 || !t.isConnected) { clearInterval(iv); t.textContent = fin; playClass(bg.querySelector(".fx-lvl-badge"), "an-slam"); return; }
      t.textContent = n > 8 ? fin.slice(0, len - 1) + Math.floor(Math.random() * 10) : String(Math.floor(Math.random() * Math.pow(10, len))).padStart(len, "0");
    }, 55);
    return r;
  };
}

// ---------- 8: kistan skakar mer och mer och lyser ----------
if (typeof chSnd === "function") {
  const realSnd = chSnd;
  chSnd = function (kind, lvl = 0) {
    realSnd(kind, lvl);
    if (!anOn()) return;
    const chest = document.querySelector(".chest-bg .ch-chest");
    if (!chest) return;
    if (kind === "thud") chest.style.setProperty("--an-shk", (1 + lvl * .55).toFixed(2));
    if (kind === "open" && !chest.querySelector(".an-beams")) {
      const b = el("span", "an-beams");
      chest.prepend(b);
      setTimeout(() => b.remove(), 1600);
    }
  };
}

// ---------- 9: nytt märke ----------
const AN_MEDAL = `<svg viewBox="0 0 64 80" aria-hidden="true"><path d="M20 2h10l6 22H26zM44 2H34l-6 22h10z" fill="#e03131"/><path d="M20 2h6l6 22h-6zM38 2h6l-6 22h-6z" fill="#fa5252"/>
<circle cx="32" cy="50" r="24" fill="#f59f00"/><circle cx="32" cy="50" r="19" fill="#ffd43b" stroke="#e67700" stroke-width="2.5"/>
<path d="M32 37l4 8.2 9 1.2-6.6 6.2 1.7 8.9L32 57.2l-8.1 4.3 1.7-8.9-6.6-6.2 9-1.2z" fill="#fff3bf" stroke="#e67700" stroke-width="2" stroke-linejoin="round"/></svg>`;
if (typeof showMascotPop === "function") {
  const realPop = showMascotPop;
  showMascotPop = function (ev) {
    const r = realPop(ev);
    if (ev && /Nytt märke/.test(ev.title || "")) {
      const card = [...document.querySelectorAll(".mpop")].pop();
      if (card && !card.querySelector(".an-medal")) {
        const m = el("span", "an-medal"); m.innerHTML = AN_MEDAL + `<i class="an-medal-shine"></i>`;
        card.prepend(m);
        card.classList.add("has-medal");
      }
    }
    return r;
  };
}

// ---------- 10: streaken vänds som en flygplatstavla ----------
function anStreak() {
  if (currentView !== "home") return;
  const st = currentStreak(), seen = Number(load("app.anStreakSeen", 0)) || 0;
  if (st === seen) return;
  save("app.anStreakSeen", st);
  if (st < seen || !anOn()) return;
  const num = view.querySelector("#streakNum") || view.querySelector(".fgc-fire span:not(.fg-dot)");
  const flame = view.querySelector(".streak-chip .sp-ic.flame") || view.querySelector(".fgc-fire .fg-flame");
  if (num && num.offsetParent) {
    const fin = num.textContent, old = fin.replace(/\d+/, String(seen));
    num.textContent = old;
    num.classList.add("an-flip");
    setTimeout(() => { num.textContent = fin; }, 260);
    setTimeout(() => num.classList.remove("an-flip"), 560);
  }
  if (flame) setTimeout(() => playClass(flame, "an-flamejump"), 200);
}

// ---------- 15: knapparna glider in en efter en ----------
function anDomino(name) {
  if (!anOn()) return;
  let items = [];
  if (name === "home") {
    const home = view.querySelector("section.home");
    if (!home) return;
    items = home.classList.contains("fg-on")
      ? [...home.querySelectorAll(".fg-chips, .fg-ova, .fg-favs, .fg-tip")]
      : [...home.children].filter(e => e.offsetHeight && !e.classList.contains("fg-chest"));
  } else if (name === "practice") items = [...view.querySelectorAll(".pm-smart, #pmAdventure, #pmExam, .pm-grid > .pm-mode")];
  items.slice(0, 14).forEach((e, i) => {
    e.animate([{ transform: "translateX(-26px) rotate(-1.2deg)", opacity: 0 }, { transform: "none", opacity: 1 }],
      { duration: 260, delay: i * 32, easing: "cubic-bezier(.2,.9,.3,1.15)", fill: "backwards" });
  });
}

// ---------- 20: plugg-tidens diagram ritas från vänster ----------
if (typeof drawDayChart === "function") {
  const realChart = drawDayChart;
  drawDayChart = function (root, range, M) {
    const r = realChart(root, range, M);
    if (!anOn()) return r;
    const box = root?.querySelector?.(".tk-chart");
    if (!box) return r;
    box.querySelectorAll(".tk-line").forEach(l => {
      l.setAttribute("pathLength", "1");
      l.style.strokeDasharray = "1"; l.style.strokeDashoffset = "1";
      l.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 650, easing: "ease-out", fill: "forwards" }).onfinish = () => { l.style.strokeDasharray = ""; l.style.strokeDashoffset = ""; };
    });
    const pts = [...box.querySelectorAll(".tk-pt")], n = Math.max(1, pts.length);
    pts.forEach((p, i) => {
      p.style.transformBox = "fill-box"; p.style.transformOrigin = "center";
      p.animate([{ transform: "scale(0)" }, { transform: "scale(1.5)", offset: .6 }, { transform: "scale(1)" }], { duration: 260, delay: Math.round(600 * i / n), easing: "ease-out", fill: "backwards" });
    });
    return r;
  };
}

// ---------- 21: Veckoligan – "▲ N platser" när du klättrar ----------
if (typeof lgReplay === "function") {
  const realReplay = lgReplay;
  lgReplay = function (root, st, old, now) {
    const r = realReplay(root, st, old, now);
    const up = (old?.rank || 0) - (now?.rank || 0);
    if (up > 0) setTimeout(() => {
      const me = root?.querySelector?.(".lg-row.me");
      if (!me || !me.isConnected || me.querySelector(".an-lgup")) return;
      const chip = el("span", "an-lgup");
      chip.innerHTML = `<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M6 1.5l4.5 6h-3V11h-3V7.5h-3z" fill="currentColor"/></svg>${up} ${up === 1 ? "plats" : "platser"}`;
      me.append(chip);
      setTimeout(() => chip.remove(), 3200);
    }, 1450);
    return r;
  };
}

(function anHooks() {
  const prev = typeof klViewChange === "function" ? klViewChange : null;
  window.klViewChange = function (name) {
    if (prev) prev(name);
    if (name === "home") setTimeout(() => { anDomino("home"); anStreak(); }, 30);
    if (name === "practice") setTimeout(() => anDomino("practice"), 10);
  };
})();
