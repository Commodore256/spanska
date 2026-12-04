"use strict";
// =====================================================================
//  Effekter: ritade partiklar (inga emojis), rätt/fel-svar, kombo, XP som flyger,
//  nivå upp, klar-skärmen, kistmätaren, streak-flamman, dagsmålet och popups.
//  Allt stängs av med inställningen "Animationer" (animOn) och ljudet med "Ljudeffekter".
// =====================================================================

// ---------- Former (SVG) ----------
const FX_SHAPES = {
  spark: `<svg viewBox="0 0 24 24"><path d="M12 0 L14.6 9.4 L24 12 L14.6 14.6 L12 24 L9.4 14.6 L0 12 L9.4 9.4Z" fill="currentColor"/></svg>`,
  star: `<svg viewBox="0 0 24 24"><path d="M12 1.5l3.1 6.6 7.2.9-5.3 5 1.4 7.1L12 17.6l-6.4 3.5 1.4-7.1-5.3-5 7.2-.9z" fill="currentColor"/></svg>`,
  dot: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8" fill="currentColor"/></svg>`,
  ring: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="4"/></svg>`,
  confetti: `<svg viewBox="0 0 24 24"><rect x="5" y="2" width="14" height="20" rx="2.5" fill="currentColor"/></svg>`,
  coin: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#f59f00"/><circle cx="12" cy="12" r="7.6" fill="#ffd43b"/><path d="M12 7.5v9 M9.6 9.6h4.8" stroke="#e67700" stroke-width="2.2" stroke-linecap="round"/></svg>`
};
const FX_ICON = {
  bolt: `<svg viewBox="0 0 24 24"><path d="M13.5 2 4.5 13.5h6L9.5 22l9.5-12h-6.2z" fill="currentColor" stroke="rgba(0,0,0,.18)" stroke-width="1" stroke-linejoin="round"/></svg>`,
  check: `<svg viewBox="0 0 24 24"><path d="M4.5 12.5l5 5L19.5 7" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  clock: `<svg viewBox="0 0 24 24"><circle cx="12" cy="13" r="8.5" fill="none" stroke="currentColor" stroke-width="2.6"/><path d="M12 8.5V13l3 2 M9.5 2.5h5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>`,
  flame: `<svg viewBox="0 0 24 32"><path class="fl-out" d="M12 1C13 8 21 11 21 20a9 9 0 0 1-18 0c0-5 3-7 4-11 1.5 2.5 2.5 3.5 3.5 4C10.8 9 11 5 12 1Z"/><path class="fl-in" d="M12 14c.6 3.5 4.6 5 4.6 9a4.6 4.6 0 0 1-9.2 0c0-2.4 1.4-3.5 2-5.4.8 1.2 1.3 1.6 1.8 1.8C11.3 17.6 11.4 16 12 14Z"/></svg>`,
  target: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" stroke-width="2.6"/><circle cx="12" cy="12" r="4.5" fill="currentColor"/></svg>`
};
const FX_PAL = {
  mix: ["#ffd43b", "#ff6b6b", "#4dabf7", "#51cf66", "#cc5de8", "#ff922b"],
  gold: ["#ffd43b", "#fab005", "#fff3bf", "#ffe066", "#ffffff"],
  pink: ["#f783ac", "#ff6b9d", "#ffd6e7", "#ffffff", "#e64980"],
  green: ["#51cf66", "#69db7c", "#b2f2bb", "#ffffff", "#2f9e44"],
  blue: ["#4dabf7", "#74c0fc", "#d0ebff", "#ffffff", "#9775fa"],
  fire: ["#ff922b", "#ff6b6b", "#ffd43b", "#fff3bf", "#f03e3e"],
  purple: ["#cc5de8", "#9775fa", "#e5dbff", "#ffffff", "#f783ac"]
};
// Gamla anrop skickar emojis – de används bara för att välja färger
function fxPalette(hint) {
  if (Array.isArray(hint) && hint.length && hint.every(h => h && h[0] === "#")) return hint;
  if (typeof hint === "string" && FX_PAL[hint]) return FX_PAL[hint];
  const s = Array.isArray(hint) ? hint.join("") : String(hint || "");
  if (/💖|❤|💕|💛|💗/.test(s)) return FX_PAL.pink;
  if (/🟡|🪙|👑|🏆|🌟|💰/.test(s)) return FX_PAL.gold;
  if (/✅|🟢|📚|📅|🎯/.test(s)) return FX_PAL.green;
  if (/🔥/.test(s)) return FX_PAL.fire;
  if (/💎|💫/.test(s)) return FX_PAL.blue;
  return FX_PAL.mix;
}
function fxPoint(from) {
  if (from instanceof Element) { const r = from.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }
  return from && typeof from.x === "number" ? from : { x: innerWidth / 2, y: innerHeight / 3 };
}
function fxPiece(shape, color, size) {
  const p = document.createElement("span");
  p.className = "fxp";
  p.innerHTML = FX_SHAPES[shape] || FX_SHAPES.spark;
  p.style.color = color; p.style.width = p.style.height = size + "px";
  document.body.append(p);
  return p;
}
const fxRand = (a, b) => a + Math.random() * (b - a);
const fxPick = a => a[Math.floor(Math.random() * a.length)];

// Ersätter den gamla emoji-burst: samma anrop, men ritade stjärnor, gnistor och konfetti
burst = function (from, hint, count = 12) {
  if (!animOn() || !from) return;
  const { x, y } = fxPoint(from), pal = fxPalette(hint);
  count = Math.min(40, count);
  for (let i = 0; i < count; i++) {
    const shape = fxPick(["spark", "spark", "star", "dot", "confetti", "ring"]);
    const size = shape === "dot" ? fxRand(6, 10) : shape === "ring" ? fxRand(10, 16) : fxRand(10, 20);
    const p = fxPiece(shape, fxPick(pal), size);
    p.style.left = x + "px"; p.style.top = y + "px";
    const a = (Math.PI * 2 * i) / count + fxRand(-.3, .3), d = fxRand(55, 130), rot = fxRand(-300, 300);
    p.animate([
      { transform: "translate(-50%,-50%) scale(.3) rotate(0deg)", opacity: 1 },
      { transform: `translate(calc(-50% + ${Math.cos(a) * d}px), calc(-50% + ${Math.sin(a) * d - 25}px)) scale(1) rotate(${rot * .7}deg)`, opacity: 1, offset: .62 },
      { transform: `translate(calc(-50% + ${Math.cos(a) * d * 1.12}px), calc(-50% + ${Math.sin(a) * d + 45}px)) scale(.6) rotate(${rot}deg)`, opacity: 0 }
    ], { duration: fxRand(750, 1100), easing: "cubic-bezier(.2,.7,.3,1)" }).onfinish = () => p.remove();
  }
};
// Konfetti som regnar ner över hela skärmen
function fxConfetti(n = 70, pal = FX_PAL.mix) {
  if (!animOn()) return;
  for (let i = 0; i < n; i++) {
    const shape = fxPick(["confetti", "confetti", "confetti", "spark", "dot", "star"]);
    const p = fxPiece(shape, fxPick(pal), fxRand(9, 16));
    const x = fxRand(0, innerWidth), drift = fxRand(-90, 90), rot = fxRand(-720, 720), flip = fxRand(1, 4);
    p.style.left = x + "px"; p.style.top = "-20px";
    p.animate([
      { transform: "translate(-50%,0) rotate(0deg) rotateX(0deg)", opacity: 1 },
      { transform: `translate(calc(-50% + ${drift}px), ${innerHeight + 40}px) rotate(${rot}deg) rotateX(${flip * 360}deg)`, opacity: .9 }
    ], { duration: fxRand(1700, 2900), delay: fxRand(0, 500), easing: "cubic-bezier(.25,.6,.4,1)", fill: "backwards" }).onfinish = () => p.remove();
  }
}

// ---------- Ljud ----------
// Ljuden finns i sfx.js (egna, syntetiserade ljud med prioritet och dämpning). Här bara kopplingarna.
function fxSoundOn() { return sfxOn(); }
function fxTone(f, start, dur, type = "triangle", vol = .12, f2 = 0) { sfx("raw", { f, start, dur, type, vol, f2 }); }
const fxSnd = {
  right(combo) { sfx("correct", combo || 1); },
  wrong() { sfx("wrong"); },
  shatter() { sfx("shatter"); },
  milestone(tier) { sfx("milestone", tier); },
  star(i) { sfx("star", i); },
  fanfare() { sfx("levelup"); },
  land() { sfx("xp"); }
};

// ---------- XP-chippet: dit XP:n flyger ----------
function fxHud() {
  if (!STUDY_VIEWS.has(currentView)) return null;
  let h = view.querySelector(".fx-hud");
  if (h) return h;
  h = el("span", "fx-hud");
  h.innerHTML = `<span class="fx-hud-ic">${FX_ICON.bolt}</span><b class="fx-hud-n">0</b><small>XP</small>`;
  h.title = "XP du har fått den här rundan";
  const head = view.querySelector(".practice-head") || view.querySelector(".adv-top") || view.querySelector(".sp-top, .smart-top");
  if (head) head.append(h); else { h.classList.add("float"); view.querySelector("section")?.prepend(h); }
  return h;
}
let fxRound = { xp: 0, best: 0, right: 0, n: 0, start: Date.now() };
function fxXpFly(n, from, quiet = false) {
  const hud = fxHud();
  const add = () => {
    fxRound.xp += n;
    if (!hud || !alive(hud)) return;
    hud.querySelector(".fx-hud-n").textContent = fxRound.xp;
    playClass(hud, "pop");
  };
  if (!animOn() || !hud || !n) return add();
  const a = fxPoint(from), r = hud.getBoundingClientRect(), b = { x: r.left + 14, y: r.top + r.height / 2 };
  const chip = el("span", "fx-xpfly", `+${n} XP`);
  chip.style.left = a.x + "px"; chip.style.top = a.y + "px";
  document.body.append(chip);
  const dx = b.x - a.x, dy = b.y - a.y;
  chip.animate([
    { transform: "translate(-50%,-50%) scale(.4)", opacity: 0 },
    { transform: "translate(-50%,-110%) scale(1.15)", opacity: 1, offset: .22 },
    { transform: "translate(-50%,-110%) scale(1)", opacity: 1, offset: .4 },
    { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(.45)`, opacity: .9 }
  ], { duration: 900, easing: "cubic-bezier(.5,0,.6,1)" }).onfinish = () => { chip.remove(); add(); if (!quiet) fxSnd.land(); burst(b, FX_PAL.gold, 5); };
}

// ---------- Kombo ----------
const FX_TIERS = [[20, "rainbow"], [10, "purple"], [5, "red"], [2, "orange"]];
const fxTier = c => (FX_TIERS.find(([n]) => c >= n) || [0, ""])[1];
let fxPrevCombo = 0, fxComboRect = null;
function fxDrawCombo(combo) {
  const cb = view.querySelector("#combo");
  if (!cb) return;
  if (combo < 2) { cb.classList.add("hidden"); return; }
  const mult = combo >= 10 ? 3 : combo >= 5 ? 2 : 1;
  cb.classList.remove("hidden");
  cb.className = "combo fx-combo t-" + fxTier(combo);
  cb.innerHTML = `<span class="fx-flame">${FX_ICON.flame}</span><b>×${combo}</b><small>i rad</small>` + (mult > 1 && currentView !== "math-play" ? `<em>${mult}× XP</em>` : "");
  cb.style.setProperty("--fl", Math.min(1.6, 1 + combo / 25).toFixed(2));
  playClass(cb, "pop");
  fxComboRect = cb.getBoundingClientRect();
}
const FX_MILESTONES = { 5: "SNYGGT!", 10: "OSTOPPBAR!", 20: "LEGENDARISK!", 30: "OMÖJLIG!", 50: "GUDOMLIG!" };
function fxBanner(text, tier) {
  fxSnd.milestone(tier);
  if (!animOn()) return;
  const b = el("div", "fx-banner t-" + tier);
  b.append(el("span", "fx-banner-tx", text));
  document.body.append(b);
  const r = b.getBoundingClientRect();
  setTimeout(() => burst({ x: r.left + r.width / 2, y: r.top + r.height / 2 }, tier === "rainbow" ? FX_PAL.mix : tier === "purple" ? FX_PAL.purple : FX_PAL.fire, 18), 260);
  setTimeout(() => b.remove(), 1500);
}
// Kombon går sönder: chippet spricker som glas
function fxShatter(rect, tier) {
  fxSnd.shatter();
  if (!animOn() || !rect || !rect.width) return;
  const col = { rainbow: "#cc5de8", purple: "#9775fa", red: "#ff6b6b", orange: "#ff922b" }[tier] || "#ff922b";
  const crack = el("div", "fx-crack");
  Object.assign(crack.style, { left: rect.left + "px", top: rect.top + "px", width: rect.width + "px", height: rect.height + "px" });
  crack.innerHTML = `<svg viewBox="0 0 100 40" preserveAspectRatio="none"><path d="M50 0 L46 14 L54 20 L44 28 L50 40 M46 14 L30 8 M54 20 L72 14 L84 24 M44 28 L24 34" fill="none" stroke="#fff" stroke-width="2.4" stroke-linejoin="round"/></svg>`;
  document.body.append(crack);
  setTimeout(() => crack.remove(), 420);
  for (let i = 0; i < 9; i++) {
    const s = el("span", "fx-shard");
    s.style.left = (rect.left + fxRand(.1, .9) * rect.width) + "px"; s.style.top = (rect.top + fxRand(.2, .8) * rect.height) + "px";
    s.style.background = col;
    s.style.clipPath = fxPick(["polygon(0 0,100% 20%,40% 100%)", "polygon(20% 0,100% 60%,0 100%)", "polygon(0 30%,100% 0,70% 100%)"]);
    document.body.append(s);
    s.animate([
      { transform: "translate(-50%,-50%) rotate(0)", opacity: 1 },
      { transform: `translate(calc(-50% + ${fxRand(-70, 70)}px), calc(-50% + ${fxRand(30, 110)}px)) rotate(${fxRand(-400, 400)}deg)`, opacity: 0 }
    ], { duration: fxRand(550, 850), delay: 120, easing: "cubic-bezier(.3,.2,.6,1)", fill: "backwards" }).onfinish = () => s.remove();
  }
}
// Rätt eller fel: kortet/knappen studsar och lyser
let fxLastTap = null;
document.addEventListener("pointerdown", e => { fxLastTap = e.target.closest?.("button, .card, .opt, input, textarea, .mem-card, .exr-opt, .adv-opt") || null; }, true);
function fxAnswerEl(from) {
  const cand = from instanceof Element ? from : fxLastTap;
  return cand && alive(cand) && view.contains(cand) ? cand : null;
}
function fxOnAnswer(ok, combo, from) {
  const target = fxAnswerEl(from);
  if (animOn() && target) {
    target.classList.remove("fx-ok", "fx-bad"); void target.offsetWidth;
    target.classList.add(ok ? "fx-ok" : "fx-bad");
    setTimeout(() => target.classList.remove("fx-ok", "fx-bad"), 700);
  }
  if (ok) {
    fxRound.right++;
    fxSnd.right(combo || 1);
    if (target && animOn()) burst(target, FX_PAL.green, 6);
  } else fxSnd.wrong();
  fxRound.n++;
  fxRound.best = Math.max(fxRound.best, combo || 0);
  // Kombon ritas om efter att övningen har uppdaterat sin egen text
  // Kombo-skölden (uppgradering) räddade kombon: ingen spricka
  const kept = !ok && typeof perkShieldHit !== "undefined" && perkShieldHit;
  if (kept) perkShieldHit = false;
  queueMicrotask(() => {
    if (!ok && !kept && fxPrevCombo >= 3) fxShatter(fxComboRect, fxTier(fxPrevCombo));
    fxDrawCombo(ok || kept ? combo : 0);
    if (ok && FX_MILESTONES[combo]) fxBanner(FX_MILESTONES[combo], fxTier(combo));
    fxPrevCombo = ok || kept ? combo : 0;
  });
}

// ---------- Kopplingar till poängen ----------
let fxPending = null;
(function fxHookAward() {
  const real = awardPractice;
  awardPractice = function (key, ok, box, opt = {}) {
    const first = todayCount() === 0;
    const res = real(key, ok, box, opt);
    // Dagens första svar: streaken växer – flamman tar fyr
    if (first && todayCount() > 0 && load("app.fxStreakDay", "") !== todayKey()) {
      save("app.fxStreakDay", todayKey());
      setTimeout(() => sfx("streak"), 700);
    }
    fxPending = { res, ok, combo: opt.combo || 0 };
    // showXP brukar komma direkt efter (med knappen svaret kom från) – annars sköter vi det själva
    queueMicrotask(() => { if (fxPending) { const p = fxPending; fxPending = null; fxAfterAward(p, null); } });
    return res;
  };
})();
function fxAfterAward(p, from) {
  fxOnAnswer(p.ok, p.combo, from);
  if (p.res?.gained) fxXpFly(p.res.gained, fxAnswerEl(from) || from || fxLastTap, !p.ok);   // inget belöningspling efter fel svar
}
showXP = function (res, from) {
  if (!res) return;
  if (fxPending && fxPending.res === res) { const p = fxPending; fxPending = null; fxAfterAward(p, from); }
  else fxXpFly(res.gained, from);
  // Ett par mynt per svar hörs inte (plinget räcker) – större myntregn klingar
  if (res.coins) { floatText(`+${res.coins} mynt`, from, "coin"); if (res.coins >= 3) setTimeout(() => sfx("coin", res.coins), 260); }
  if (res.mastered) { toast(`Fullt inlärt! +${XP_MASTER} XP`); burst(from, FX_PAL.gold, 18); setTimeout(() => sfx("mastered"), 200); }
  if (res.levelUp) fxLevelUp(res.levelUp);
  if (res.goalReached) { toast(`Dagsmålet nått! ${getGoal()} kort idag`); setTimeout(() => { sfx("goal"); burst({ x: innerWidth / 2, y: innerHeight / 3 }, FX_PAL.green, 22); }, 300); }
  announceAch(res.newAch);
};
// Ny nivå oavsett var XP:n kom ifrån (övningar, äventyr, matte, kistor …)
(function fxHookXP() {
  const real = addXP;
  addXP = function (n) { const lv = real(n); if (lv) setTimeout(() => fxLevelUp(lv), 350); return lv; };
})();

// Nya märken: klockspel
(function fxHookAch() {
  const real = announceAch;
  announceAch = function (list) { if (list && list.length) setTimeout(() => sfx("achievement"), 150); return real(list); };
})();

// ---------- Nivå upp: helskärm ----------
let fxLevelShown = 0;
function fxLevelUp(level) {
  if (!level || level <= fxLevelShown) return;
  fxLevelShown = level;
  sessionStorage.setItem("fxLvlGlow", "1");
  fxSnd.fanfare();
  if (!animOn()) { toast(`Ny nivå: ${level}!`); return; }
  document.querySelector(".fx-lvl")?.remove();
  const bg = el("div", "fx-lvl");
  bg.innerHTML = `<div class="fx-lvl-rays"></div>
    <div class="fx-lvl-badge"><svg viewBox="0 0 120 132"><defs><linearGradient id="fxlg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3bf"/><stop offset=".5" stop-color="#fcc419"/><stop offset="1" stop-color="#e67700"/></linearGradient></defs>
      <path d="M60 4 112 32v68L60 128 8 100V32z" fill="url(#fxlg)" stroke="#a35d00" stroke-width="5" stroke-linejoin="round"/>
      <path d="M60 18 99 39v54L60 114 21 93V39z" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="3"/>
      <text x="60" y="84" text-anchor="middle" font-size="${level > 99 ? 38 : 52}" font-weight="900" fill="#7a3d00" font-family="system-ui,sans-serif">${level}</text></svg></div>
    <b class="fx-lvl-tx">NIVÅ ${level}!</b><small class="fx-lvl-sub">Ny nivå – fortsätt så!</small>`;
  document.body.append(bg);
  requestAnimationFrame(() => bg.classList.add("show"));
  setTimeout(() => { fxConfetti(60, FX_PAL.gold); burst(bg.querySelector(".fx-lvl-badge"), FX_PAL.gold, 26); }, 380);
  const close = () => { bg.classList.remove("show"); setTimeout(() => bg.remove(), 300); };
  bg.onclick = close;
  setTimeout(close, 2600);
}

// ---------- Klar-skärmen ----------
function fxFmtTime(ms) { const s = Math.max(1, Math.round(ms / 1000)); return s < 60 ? `${s} s` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; }
function fxStarsSvg(on) {
  return `<svg viewBox="0 0 24 24"><defs><linearGradient id="fxsg${on ? 1 : 0}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${on ? "#fff3bf" : "#dee2e6"}"/><stop offset="1" stop-color="${on ? "#f59f00" : "#adb5bd"}"/></linearGradient></defs><path d="M12 1.8l3 6.5 7.1.9-5.2 4.9 1.3 7L12 17.7l-6.2 3.4 1.3-7L1.9 9.2 9 8.3z" fill="url(#fxsg${on ? 1 : 0})" stroke="${on ? "#c77700" : "#adb5bd"}" stroke-width="1.2" stroke-linejoin="round"/></svg>`;
}
// "Nästan där": det som är nära – kistan, nästa nivå och dagsmålet
function fxNearLines() {
  const out = [];
  if (typeof chProgress === "function" && typeof CHEST_COST !== "undefined") {
    const left = CHEST_COST - chProgress();
    if (chPending() > 0) out.push(["chest", `Du har ${chPending()} ${chPending() === 1 ? "kista" : "kistor"} att öppna!`]);
    else if (left <= 40) out.push(["chest", `${left} XP kvar till nästa kista!`]);
  }
  const xp = getXP(), lv = levelFromXP(xp), toNext = xpForLevel(lv + 1) - xp;
  if (toNext <= 40) out.push(["bolt", `${toNext} XP kvar till nivå ${lv + 1}!`]);
  const goalLeft = getGoal() - todayCount();
  if (goalLeft > 0 && goalLeft <= 10) out.push(["target", `${goalLeft} ${goalLeft === 1 ? "kort" : "kort"} kvar till dagsmålet!`]);
  return out.slice(0, 2);
}
(function fxHookDone() {
  const real = showDone;
  showDone = function (deck, text, again, right = 0, total = 0, opt) {
    const r = real(deck, text, again, right, total, opt);
    const share = total ? right / total : 0, stars = share >= .9 ? 3 : share >= .65 ? 2 : share >= .35 ? 1 : 0;
    sfx("complete", total ? share : 1);
    // Stjärnorna landar en i taget under ugglan (ugglan läser fortfarande stämningen från .big)
    const big = view.querySelector(".big");
    if (big && total) {
      const row = el("div", "fx-stars");
      for (let i = 0; i < 3; i++) { const s = el("span", "fx-star" + (i < stars ? " on" : "")); s.innerHTML = fxStarsSvg(i < stars); s.style.setProperty("--d", (0.25 + i * .32) + "s"); row.append(s); }
      big.after(row);
      [...row.querySelectorAll(".fx-star.on")].forEach((s, i) => setTimeout(() => { if (!alive(s)) return; fxSnd.star(i); if (animOn()) burst(s, FX_PAL.gold, 10); }, 250 + i * 320 + 330));
    }
    // Siffrorna räknas upp
    const st = el("div", "fx-stats");
    const tile = (ic, cls, label) => { const t = el("div", "fx-stat " + cls); t.innerHTML = `<span class="fx-stat-ic">${FX_ICON[ic]}</span>`; const b = el("b", "", "0"); t.append(b, el("small", "", label)); st.append(t); return b; };
    const bx = tile("bolt", "xp", "XP"), br = tile("check", "ok", "rätt"), bt = tile("clock", "time", "tid"), bc = tile("flame", "cmb", "bästa kombo");
    const roundXp = fxRound.xp, best = fxRound.best, time = Date.now() - fxRound.start;
    view.querySelector("#doneText")?.after(st);
    const run = (b, to, fmt = v => v) => {
      if (!animOn()) { b.textContent = fmt(to); return; }
      const t0 = performance.now(), dur = 900;
      const step = now => { const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3); b.textContent = fmt(Math.round(to * e)); if (k < 1 && alive(b)) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    };
    setTimeout(() => { run(bx, roundXp, v => "+" + v); run(br, right, v => `${v}/${total}`); bt.textContent = fxFmtTime(time); run(bc, best); }, 200);
    // Små tick medan XP:n räknas upp (som en räknare)
    if (roundXp > 0 && animOn()) for (let i = 0; i < 10; i++) setTimeout(() => { if (alive(bx)) sfx("tick", i / 9); }, 200 + i * 85);
    const near = fxNearLines();
    if (near.length) {
      const box = el("div", "fx-near");
      for (const [ic, txt] of near) {
        const line = el("div", "fx-near-line");
        const icon = el("span", "fx-near-ic");
        icon.innerHTML = ic === "chest" && typeof chestSVG === "function" ? chestSVG(chTypeOf(chState().opened + 1)) : FX_ICON[ic];
        line.append(icon, el("b", "", txt));
        box.append(line);
      }
      st.after(box);
    }
    view.querySelectorAll(".done .btn.good, #btnAgain").forEach(fxShine);
    view.querySelector(".mascot")?.classList.add("fx-hop");
    if (share >= .5) setTimeout(() => fxConfetti(share >= .9 ? 80 : 45), 200);
    return r;
  };
})();
// Glansrand som sveper över en belöningsknapp
function fxShine(b) {
  if (!b || b.querySelector(":scope > .fx-shine")) return;
  b.classList.add("fx-shine-host");
  b.append(el("span", "fx-shine"));
}

// ---------- Startsidan: streak-flamman, dagsmålet, nivån och kistmätaren ----------
let fxChestShown = null;
function fxHome() {
  // Streak: flamman växer och byter färg (orange → blå → lila → guld)
  const st = currentStreak(), ic = view.querySelector(".streak-chip .sp-ic.flame");
  if (ic) {
    ic.innerHTML = FX_ICON.flame;
    ic.className = "sp-ic flame fx-streak " + (st >= 100 ? "s-gold" : st >= 30 ? "s-purple" : st >= 7 ? "s-blue" : "s-orange");
    ic.style.setProperty("--fs", (1 + Math.min(st, 30) / 45).toFixed(2));
  }
  // Dagsmålet nått: ringen exploderar i gnistor (en gång per dag)
  const ring = view.querySelector(".sp-goal-ring");
  if (ring && todayCount() >= getGoal()) {
    ring.classList.add("fx-goal-done");
    if (load("app.fxGoalDay", "") !== todayKey()) {
      save("app.fxGoalDay", todayKey());
      setTimeout(() => { if (alive(ring)) { burst(ring, FX_PAL.green, 22); playClass(ring, "pop"); } }, 500);
    }
  }
  // Ny nivå sedan sist: nivåmärket glöder en stund
  const lb = view.querySelector("#lvlBadge");
  if (lb && sessionStorage.getItem("fxLvlGlow")) { sessionStorage.removeItem("fxLvlGlow"); lb.classList.add("fx-glow"); setTimeout(() => lb.classList.remove("fx-glow"), 4500); }
  fxChestFill();
}
// Kistmätaren fylls från där den var förra gången, med en glänsande våg och gnistor i kanten
function fxChestFill() {
  const fill = view.querySelector(".ch-home .ch-bar2 i");
  if (!fill || typeof chProgress !== "function") return;
  const now = chProgress(), was = fxChestShown;
  fxChestShown = now;
  fill.parentElement.classList.add("fx-bar");
  if (was == null || was === now || !animOn()) return;
  const to = fill.style.width, from = Math.round(100 * (was > now ? 0 : was) / CHEST_COST) + "%";
  fill.style.transition = "none"; fill.style.width = from;
  requestAnimationFrame(() => requestAnimationFrame(() => {
    fill.style.transition = ""; fill.style.width = to;
    fill.parentElement.classList.add("filling");
    setTimeout(() => { fill.parentElement.classList.remove("filling"); const r = fill.getBoundingClientRect(); burst({ x: r.right, y: r.top + r.height / 2 }, FX_PAL.gold, 8); }, 650);
  }));
}
// chest.js ritar om kistan när XP kommer in – håll koll på vad som visas
(function fxHookChest() {
  if (typeof chRefreshHome !== "function") return;
  const real = chRefreshHome;
  chRefreshHome = function (...a) { const r = real(...a); if (currentView === "home") fxChestFill(); return r; };
})();

// ---------- Popups: glider in med en studs och lyser i rätt färg ----------
(function fxHookPopups() {
  if (typeof showMascotPop !== "function") return;
  const real = showMascotPop;
  showMascotPop = function (ev) {
    const r = real(ev);
    const card = [...document.querySelectorAll(".mpop")].pop();
    if (!card) return r;
    const rare = ev.item && typeof itemRarity === "function" && itemRarity(ev.item).lvl >= 3;
    sfx("popup");
    if (ev.coins) setTimeout(() => sfx("coin", ev.coins), 320);
    card.classList.add(rare ? "glow-purple" : ev.coins || ev.item || ev.mood === "celebrate" ? "glow-gold" : "glow-green");
    const coins = card.querySelector(".mpop-coins");
    if (coins && ev.coins) { coins.innerHTML = `<span class="fx-coin">${FX_SHAPES.coin}</span><b>+${ev.coins}</b>`; }
    card.querySelectorAll(".btn.good").forEach(fxShine);
    return r;
  };
})();

// ---------- Vyer ----------
(function fxHookViews() {
  let prev = "home";
  const prevKl = typeof klViewChange === "function" ? klViewChange : null;
  window.klViewChange = function (name) {
    if (prevKl) prevKl(name);
    // En ny övningsrunda börjar
    if (STUDY_VIEWS.has(name) && !STUDY_VIEWS.has(prev)) { fxRound = { xp: 0, best: 0, right: 0, n: 0, start: Date.now() }; fxPrevCombo = 0; }
    prev = name;
    if (name === "home") setTimeout(() => currentView === "home" && fxHome(), 80);
    if (name === "adv-done") setTimeout(() => {
      if (currentView !== "adv-done") return;
      fxConfetti(50);
      view.querySelectorAll("#advDoneBtn, .adv-footer .adv-btn").forEach(fxShine);
      const near = fxNearLines(), foot = view.querySelector(".adv-footer");
      if (near.length && foot && !view.querySelector(".fx-near")) {
        const box = el("div", "fx-near");
        for (const [ic, txt] of near) { const line = el("div", "fx-near-line"), icon = el("span", "fx-near-ic"); icon.innerHTML = ic === "chest" ? chestSVG(chTypeOf(chState().opened + 1)) : FX_ICON[ic]; line.append(icon, el("b", "", txt)); box.append(line); }
        foot.before(box);
      }
    }, 120);
    if (name === "settings") setTimeout(fxSettingsRow, 0);
  };
  if (currentView === "home") setTimeout(fxHome, 120);
})();
// Inställningar → Utseende: ljudeffekter av/på, volym, klick på knappar och "Testa" (bara på den här enheten)
function fxSettingsRow() {
  const anim = view.querySelector("#animToggle")?.closest(".setting-row");
  if (!anim || view.querySelector("#fxSoundToggle")) return;
  const row = anim.cloneNode(true);
  row.querySelector(".setting-text").innerHTML = `<b>🔊 Ljudeffekter</b><small class="muted">Pling när du svarar rätt (högre för varje rätt i rad), mynt, stjärnor, märken, ny nivå, kistor och fanfar när du är klar</small>`;
  const inp = row.querySelector("input");
  inp.id = "fxSoundToggle"; inp.setAttribute("aria-label", "Ljudeffekter");
  inp.checked = fxSoundOn();
  // Volym: låg / mellan / hög
  const vol = el("div", "setting-row sfx-sub");
  vol.append(Object.assign(el("span", "setting-text"), { innerHTML: `<b>🔉 Volym</b><small class="muted">Hur starka ljudeffekterna är</small>` }));
  const seg = el("div", "sfx-vol"); seg.setAttribute("role", "radiogroup"); seg.setAttribute("aria-label", "Volym");
  const level = () => sfxGet("app.sfxVol", "mid");
  [["low", "Låg"], ["mid", "Mellan"], ["high", "Hög"]].forEach(([k, label]) => {
    const b = el("button", "chip" + (level() === k ? " active" : ""), label);
    b.type = "button"; b.setAttribute("role", "radio"); b.setAttribute("aria-checked", String(level() === k));
    b.onclick = () => {
      sfxSetVolume(k);
      seg.querySelectorAll("button").forEach(x => { const on = x === b; x.classList.toggle("active", on); x.setAttribute("aria-checked", String(on)); });
      sfx("correct", 3);
    };
    seg.append(b);
  });
  vol.append(seg);
  // Klick på knappar
  const tap = anim.cloneNode(true);
  tap.classList.add("sfx-sub");
  tap.querySelector(".setting-text").innerHTML = `<b>👆 Klick på knappar</b><small class="muted">Ett mjukt klick när du trycker på en knapp</small>`;
  const tin = tap.querySelector("input");
  tin.id = "sfxTapToggle"; tin.setAttribute("aria-label", "Klick på knappar");
  tin.checked = sfxTapOn();
  tin.onchange = () => { sfxSet("app.sfxTap", tin.checked ? "on" : "off"); if (tin.checked) sfx("tap"); };
  // Testa: några rätt i rad, mynt och fanfaren
  const test = el("button", "btn-small sfx-test", "▶ Testa ljuden");
  test.type = "button"; test.id = "fxSoundTest";
  test.onclick = () => {
    [[0, "correct", 1], [380, "correct", 2], [760, "correct", 5], [1150, "coin", 1], [1600, "complete", 1]].forEach(([t, n, a]) => setTimeout(() => sfx(n, a), t));
    playClass(test, "pop");
  };
  const testRow = el("div", "sfx-sub sfx-test-row"); testRow.append(test);
  const sync = () => [vol, tap, testRow].forEach(r => r.classList.toggle("hidden", !inp.checked));
  inp.onchange = () => { save("app.chestSound", inp.checked ? "on" : "off"); sync(); if (inp.checked) setTimeout(() => sfx("correct", 5), 30); };
  sync();
  anim.after(row, vol, tap, testRow);
}
