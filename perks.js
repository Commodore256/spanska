"use strict";
// =====================================================================
//  Uppgraderingar ⬆ – köps för mynt i butiken. Varje uppgradering har nivåer: varje nivå gör den
//  lite starkare och nästa nivå kostar lite mer. Sparas (och synkas) i app.perks = { id: nivå }
//  och app.perkSpent = mynt du har lagt på uppgraderingar.
// =====================================================================
const PERK_ICONS = {
  coins2: `<svg viewBox="0 0 32 32"><ellipse cx="13" cy="20" rx="9" ry="9" fill="#f59f00"/><ellipse cx="13" cy="20" rx="6.6" ry="6.6" fill="#ffd43b"/><ellipse cx="19" cy="12" rx="9" ry="9" fill="#f59f00"/><ellipse cx="19" cy="12" rx="6.6" ry="6.6" fill="#ffe066"/><path d="M19 8v8 M16.6 10h4.8" stroke="#e67700" stroke-width="2" stroke-linecap="round"/></svg>`,
  coinplus: `<svg viewBox="0 0 32 32"><path d="M6 4h6v10a4 4 0 0 0 8 0V4h6v10a10 10 0 0 1-20 0z" fill="#e03131"/><rect x="6" y="4" width="6" height="5" fill="#dee2e6"/><rect x="20" y="4" width="6" height="5" fill="#dee2e6"/><circle cx="16" cy="27" r="3" fill="#ffd43b" stroke="#f08c00" stroke-width="1.5"/><path d="M9 26l-2 2 M23 26l2 2" stroke="#ffd43b" stroke-width="2" stroke-linecap="round"/></svg>`,
  xp2: `<svg viewBox="0 0 32 32"><path d="M12 3 4 17h6l-2 12 9-15h-6z" fill="#ffd43b" stroke="#e67700" stroke-width="1.4" stroke-linejoin="round"/><path d="M22 3 14 17h6l-2 12 9-15h-6z" fill="#ffa94d" stroke="#d9480f" stroke-width="1.4" stroke-linejoin="round"/></svg>`,
  shield: `<svg viewBox="0 0 32 32"><path d="M16 2 28 6v9c0 7.5-5 12.5-12 15C9 27.5 4 22.5 4 15V6z" fill="#4dabf7" stroke="#1864ab" stroke-width="1.6" stroke-linejoin="round"/><path d="M16 8c.6 3.6 5 5 5 9.5a5 5 0 0 1-10 0c0-2.5 1.5-3.6 2.2-5.6.9 1.3 1.4 1.7 2 1.9C15.3 12 15.4 10 16 8Z" fill="#ffd43b"/><path d="M16 14c.3 1.8 2.4 2.6 2.4 4.6a2.4 2.4 0 0 1-4.8 0c0-1.2.7-1.8 1-2.8.5.6.7.8 1 .9-.1-1.2 0-1.9.4-2.7Z" fill="#fff"/></svg>`,
  chestxp: `<svg viewBox="0 0 32 32"><path d="M8 14h20v12a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2z" fill="#c97a34" stroke="#4a2508" stroke-width="1.6"/><path d="M8 14v-3a7 7 0 0 1 7-7h6a7 7 0 0 1 7 7v3z" fill="#e08b42" stroke="#4a2508" stroke-width="1.6"/><rect x="16" y="13" width="4" height="6" rx="1" fill="#fcc419" stroke="#4a2508" stroke-width="1.2"/><path d="M1 12h5 M2 17h4 M1 22h5" stroke="#4dabf7" stroke-width="2.2" stroke-linecap="round"/></svg>`,
  luck: `<svg viewBox="0 0 32 32"><g fill="#40c057" stroke="#2b8a3e" stroke-width="1.2"><circle cx="11" cy="11" r="6"/><circle cx="21" cy="11" r="6"/><circle cx="11" cy="21" r="6"/><circle cx="21" cy="21" r="6"/></g><circle cx="16" cy="16" r="3" fill="#2b8a3e"/><path d="M18 19q4 5 9 7" stroke="#2b8a3e" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M9 8q2-2 4 0" stroke="#b2f2bb" stroke-width="1.6" fill="none" stroke-linecap="round"/></svg>`,
  extra: `<svg viewBox="0 0 32 32"><rect x="4" y="12" width="20" height="16" rx="2" fill="#cc5de8" stroke="#862e9c" stroke-width="1.5"/><rect x="2" y="9" width="24" height="6" rx="1.5" fill="#e599f7" stroke="#862e9c" stroke-width="1.5"/><rect x="12" y="9" width="4" height="19" fill="#ffd43b"/><path d="M14 9c-3-5-8-3-5 0 M14 9c3-5 8-3 5 0" stroke="#ffd43b" stroke-width="2.2" fill="none"/><circle cx="26" cy="7" r="5.5" fill="#40c057" stroke="#fff" stroke-width="1.5"/><path d="M26 4.3v5.4 M23.3 7h5.4" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>`
};
// per = hur många procent en nivå ger, base = första nivåns pris, grow = hur mycket dyrare varje nivå blir
const PERKS = [
  { id: "coins2", name: "Dubbla mynt", per: 1, max: 50, base: 40, grow: 1.16, c: ["#ffe066", "#f59f00"],
    text: v => `${v}% chans att få dubbla mynt varje gång du får mynt` },
  { id: "coinplus", name: "Myntmagnet", per: 2, max: 40, base: 60, grow: 1.17, c: ["#ff8787", "#e03131"],
    text: v => `+${v}% mynt varje gång du får mynt` },
  { id: "xp2", name: "Dubbel XP", per: 1, max: 50, base: 50, grow: 1.17, c: ["#ffd43b", "#fd7e14"],
    text: v => `${v}% chans att få dubbel XP på ett svar` },
  { id: "shield", name: "Kombo-sköld", per: 1, max: 40, base: 60, grow: 1.19, c: ["#74c0fc", "#1c7ed6"],
    text: v => `${v}% chans att behålla kombon när du svarar fel` },
  { id: "chestxp", name: "Snabbare kistor", per: 2, max: 25, base: 45, grow: 1.2, c: ["#e8a462", "#a0522d"],
    text: v => `Kistmätaren fylls ${v}% snabbare` },
  { id: "luck", name: "Tur i kistor", per: 1, max: 30, base: 70, grow: 1.21, c: ["#8ce99a", "#2f9e44"],
    text: v => `${v}% chans att en pryl i kistan blir en raritet bättre` },
  { id: "extra", name: "Extra pryl", per: 2, max: 25, base: 80, grow: 1.22, c: ["#e599f7", "#9c36b5"],
    text: v => `${v}% chans till en extra pryl i varje kista` }
];
const PERK_BY_ID = Object.fromEntries(PERKS.map(p => [p.id, p]));
function perkLevels() { const l = load("app.perks", {}); return l && typeof l === "object" && !Array.isArray(l) ? l : {}; }
function perkLevel(id) { return Math.max(0, Math.min(PERK_BY_ID[id]?.max || 0, Number(perkLevels()[id]) || 0)); }
function perkVal(id) { return perkLevel(id) * (PERK_BY_ID[id]?.per || 0); }      // i procent
function perkRoll(id) { const v = perkVal(id); return v > 0 && Math.random() * 100 < v; }
function perkCost(p, lv = perkLevel(p.id)) { return Math.round(p.base * Math.pow(p.grow, lv) / 5) * 5; }
function perkSpent() { return Math.max(0, Number(load("app.perkSpent", 0)) || 0); }
// Gratis uppgraderingar (från kistor): höjer valfri uppgradering ett steg utan mynt. Sparas i app.perkFree (synkas).
function perkFree() { return Math.max(0, Math.floor(Number(load("app.perkFree", 0)) || 0)); }
function perkFreeAdd(n = 1) { save("app.perkFree", perkFree() + n); }
function perkAllMaxed() { return PERKS.every(p => perkLevel(p.id) >= p.max); }
const PERK_FREE_ICON = `<svg viewBox="0 0 32 32"><path d="M3 9a3 3 0 0 1 3-3h20a3 3 0 0 1 3 3v3a3 3 0 0 0 0 8v3a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3v-3a3 3 0 0 0 0-8z" fill="#9775fa" stroke="#3b1f8a" stroke-width="1.6"/><path d="M21 7v18" stroke="#e5dbff" stroke-width="1.4" stroke-dasharray="2 2"/><path d="M12 22v-8M8.5 17 12 13l3.5 4" stroke="#ffd43b" stroke-width="2.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/><circle cx="25" cy="16" r="1.6" fill="#ffd43b"/></svg>`;

// Mynten du har lagt på uppgraderingar dras av från plånboken
(function perkHookCoins() {
  const realGet = getCoins;
  getCoins = function () { return Math.max(0, realGet() - perkSpent()); };
  // Myntmagnet och Dubbla mynt gäller alla mynt du får
  const realEarn = earnCoins;
  earnCoins = function (n) {
    n = Math.round(n || 0);
    if (n <= 0) return realEarn(n);
    n = Math.round(n * (1 + perkVal("coinplus") / 100 + (typeof cosOn === "function" && cosOn("cos-galaxy") ? .25 : 0)));   // + Galaxmanteln
    if (perkRoll("coins2")) { n *= 2; perkPop("DUBBLA MYNT!", "coins2"); }
    return realEarn(n);
  };
})();
// Dubbel XP på ett svar
(function perkHookXP() {
  const real = awardPractice;
  awardPractice = function (...a) {
    const res = real(...a);
    if (res && res.gained > 0 && perkRoll("xp2")) {
      const lv = addXP(res.gained);
      res.gained *= 2;
      if (lv && !res.levelUp) res.levelUp = lv;
      perkPop("DUBBEL XP!", "xp2");
    }
    return res;
  };
})();
// Kombo-skölden: anropas av övningarna när du svarar fel
let perkShieldHit = false;
function perkShield(combo) {
  if (combo < 2) return false;
  // Supernova-ögonen: 25 % extra chans (utöver uppgraderingen)
  const star = typeof cosOn === "function" && cosOn("cos-supernova") && Math.random() < .25;
  if (!star && !perkRoll("shield")) return false;
  perkShieldHit = true;
  perkPop(star ? "STJÄRNSKÖLD!" : "KOMBO-SKÖLD!", "shield");
  return true;
}

// En liten skylt som poppar upp när en uppgradering slår till
function perkPop(text, id) {
  const p = PERK_BY_ID[id];
  const b = el("div", "perk-pop");
  b.style.setProperty("--p1", p?.c[0] || "#ffd43b"); b.style.setProperty("--p2", p?.c[1] || "#f59f00");
  const ic = el("span", "perk-pop-ic"); ic.innerHTML = PERK_ICONS[id] || "";
  b.append(ic, el("b", "", text));
  document.querySelectorAll(".perk-pop").forEach((o, i) => o.style.setProperty("--off", (i + 1) * 46 + "px"));
  document.body.append(b);
  if (typeof burst === "function") setTimeout(() => burst(b, p ? [p.c[0], p.c[1], "#ffffff"] : "gold", 10), 120);
  sfx("powerup");
  setTimeout(() => b.remove(), 1700);
}

// ---------- Butiken: uppgraderingarna ----------
function perksPanel(onChange) {
  const box = el("div", "perks");
  const lv = perkLevels();
  const total = PERKS.reduce((n, p) => n + perkLevel(p.id), 0), maxAll = PERKS.reduce((n, p) => n + p.max, 0);
  const head = el("div", "perks-head");
  head.append(el("b", "", "⬆ Uppgraderingar"), el("small", "muted", `Gör dig starkare för alltid. Varje nivå ger lite mer – och kostar lite mer. ${total}/${maxAll} nivåer köpta.`));
  box.append(head);
  // Gratis uppgraderingar från kistor: alla priser blir "Gratis" tills de är använda
  const free = perkFree();
  if (free) {
    const fb = el("div", "perk-free");
    const ic = el("span", "perk-free-ic"); ic.innerHTML = PERK_FREE_ICON;
    const tx = el("div", "");
    tx.append(el("b", "", free === 1 ? "Du har en gratis uppgradering!" : `Du har ${free} gratis uppgraderingar!`),
      el("small", "", "Välj vilken uppgradering du vill höja ett steg – den kostar inga mynt."));
    fb.append(ic, tx);
    box.append(fb);
  }
  for (const [i, p] of PERKS.entries()) {
    const cur = perkLevel(p.id), maxed = cur >= p.max, cost = perkCost(p), can = !maxed && (free > 0 || getCoins() >= cost);
    const card = el("div", "perk" + (maxed ? " maxed" : "") + (cur ? " owned" : ""));
    card.style.setProperty("--p1", p.c[0]); card.style.setProperty("--p2", p.c[1]); card.style.setProperty("--i", i);
    const ic = el("span", "perk-ic"); ic.innerHTML = PERK_ICONS[p.id];
    const mid = el("div", "perk-mid");
    const top = el("div", "perk-top");
    top.append(el("b", "perk-name", p.name), el("span", "perk-lv", maxed ? "MAX" : `Nivå ${cur}`));
    const bar = el("span", "perk-bar"); const fill = el("i"); fill.style.width = (100 * cur / p.max) + "%"; bar.append(fill);
    const now = cur ? p.text(cur * p.per) : "Inte köpt än";
    const next = maxed ? "" : `Nästa nivå: ${p.text((cur + 1) * p.per)}`;
    mid.append(top, bar, el("small", "perk-now", now));
    if (next) mid.append(el("small", "perk-next", next));
    const buy = el("button", "perk-buy" + (can ? "" : " poor")); buy.type = "button";
    buy.disabled = maxed;
    if (free && !maxed) buy.classList.add("free");
    buy.innerHTML = maxed ? "✓ MAX" : free ? `<b>Gratis</b><span>${free} gratis perk-${free === 1 ? "uppgradering" : "uppgraderingar"} kvar</span>`
      : `<span>${cur ? "Uppgradera" : "Köp"}</span><b><i class="perk-coin"></i>${cost}</b>`;
    buy.onclick = () => {
      if (perkLevel(p.id) >= p.max) return;
      const useFree = perkFree() > 0, price = perkCost(p);
      if (!useFree && getCoins() < price) { toast(`Du behöver ${price - getCoins()} mynt till`); playClass(buy, "shake"); return; }
      const l2 = perkLevels(); l2[p.id] = perkLevel(p.id) + 1;
      if (useFree) save("app.perkFree", perkFree() - 1);   // gratis: inga mynt dras
      else save("app.perkSpent", perkSpent() + price);
      save("app.perks", l2);
      if (typeof burst === "function") burst(buy, [p.c[0], p.c[1], "#ffffff", "#ffd43b"], 16);
      sfx("buy");
      toast(`⬆ ${p.name} – nivå ${l2[p.id]}!` + (useFree ? " (gratis)" : ""));
      // Rita om utan att sidan hoppar upp till toppen
      let sc = box.parentElement;
      while (sc && sc !== document.body && !(sc.scrollHeight > sc.clientHeight && /auto|scroll/.test(getComputedStyle(sc).overflowY))) sc = sc.parentElement;
      if (!sc || sc === document.body) sc = document.scrollingElement;
      const top = sc.scrollTop;
      onChange();
      sc.scrollTop = top; requestAnimationFrame(() => { sc.scrollTop = top; });
      if (typeof refreshMascotBits === "function") refreshMascotBits();
      const again = document.querySelectorAll(".perk")[i]; if (again) playClass(again, "perk-up");
    };
    card.append(ic, mid, buy);
    box.append(card);
  }
  return box;
}
