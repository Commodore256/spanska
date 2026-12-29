"use strict";
// =====================================================================
//  🌌 Kosmiska prylar – raritet över Legendary
// =====================================================================
// Finns aldrig i kistor eller butiken. Man får en genom att byta 5 Legendary mot 1 (Inventory → Byt upp, mascot.js).
// Fyra prylar, en per plats: Svarta hålet (huvud), Supernova-ögonen (ansikte), Galaxmanteln (kropp) och Stjärnvalen (tillbehör).
// Har man alla fyra på sig samtidigt får bläckfisken ett norrsken runt sig (cosmicAura, används i mascotSVG).
// Allt ritas med SVG och animeras med CSS (style.css: "Kosmiska prylar").

// En stjärna med n uddar
function cosStar(cx, cy, r, inner = .4, n = 4, rot = -90) {
  let d = "";
  for (let i = 0; i < n * 2; i++) {
    const a = (rot + i * 180 / n) * Math.PI / 180, rr = i % 2 ? r * inner : r;
    d += (i ? " L" : "M") + (cx + Math.cos(a) * rr).toFixed(1) + " " + (cy + Math.sin(a) * rr).toFixed(1);
  }
  return d + " Z";
}
// Små stjärnor som blinkar i otakt
function cosDots(list, cls = "m-tw") {
  return list.map(([x, y, r, c, dl], i) => `<path class="${cls}" style="animation-delay:${dl ?? (i * .37 % 1.5).toFixed(2)}s" d="${cosStar(x, y, r, .3)}" fill="${c || "#fff"}"/>`).join("");
}

// ---------- Huvud: Svarta hålet ----------
const COS_BLACKHOLE = `<defs>
<radialGradient id="bhh{U}" cx=".5" cy=".5" r=".5"><stop offset=".3" stop-color="#7c3aed" stop-opacity="0"/><stop offset=".55" stop-color="#9775fa" stop-opacity=".6"/><stop offset="1" stop-color="#1b0a3d" stop-opacity="0"/></radialGradient>
<linearGradient id="bhd{U}" x1="0" x2="1"><stop offset="0" stop-color="#ff6b00"/><stop offset=".3" stop-color="#ffd43b"/><stop offset=".5" stop-color="#fff"/><stop offset=".7" stop-color="#ffd43b"/><stop offset="1" stop-color="#e64980"/></linearGradient>
<radialGradient id="bhl{U}" cx=".5" cy=".5" r=".5"><stop offset=".72" stop-color="#ffe8cc" stop-opacity="0"/><stop offset=".82" stop-color="#fff4e6" stop-opacity=".95"/><stop offset="1" stop-color="#ff922b" stop-opacity="0"/></radialGradient>
</defs>
<g class="m-float">
<circle class="m-glow" cx="100" cy="2" r="44" fill="url(#bhh{U})"/>
<g transform="rotate(-10 100 2)">
<path d="M54 2 A46 12 0 0 1 146 2" stroke="url(#bhd{U})" stroke-width="5" fill="none" opacity=".7"/>
<path class="m-disk-b" d="M54 2 A46 12 0 0 1 146 2" stroke="#fff" stroke-width="1.4" fill="none" stroke-dasharray="2 10" opacity=".55"/>
<circle cx="100" cy="2" r="21" fill="url(#bhl{U})"/>
<circle cx="100" cy="2" r="14" fill="#000"/>
<circle class="m-ring" cx="100" cy="2" r="15.5" fill="none" stroke="#fff4e6" stroke-width="1.6" stroke-dasharray="6 3 2 3" opacity=".9"/>
<path d="M54 2 A46 12 0 0 0 146 2" stroke="url(#bhd{U})" stroke-width="6.5" fill="none"/>
<path class="m-disk-f" d="M54 2 A46 12 0 0 0 146 2" stroke="#fff" stroke-width="2.2" fill="none" stroke-dasharray="3 9"/>
<g class="m-fall-set">
<circle class="m-fall" cx="100" cy="2" r="2.4" fill="#fff"/>
<circle class="m-fall f2" cx="100" cy="2" r="2" fill="#ffd43b"/>
<circle class="m-fall f3" cx="100" cy="2" r="2.2" fill="#a5d8ff"/>
<circle class="m-fall f4" cx="100" cy="2" r="1.8" fill="#e599f7"/>
</g>
</g>
${cosDots([[56, -22, 4, "#fff", 0], [146, -26, 3.4, "#d0bfff", .5], [130, 28, 2.6, "#fff", .9], [64, 24, 2.8, "#a5d8ff", 1.2], [100, -30, 2.4, "#fff", .3]])}
</g>`;

// ---------- Ansikte: Supernova-ögonen ----------
function cosNovaEye(cx, cy, k) {
  return `<g class="m-nova-eye">
<circle class="m-glow" style="animation-delay:${k * .5}s" cx="${cx}" cy="${cy}" r="22" fill="url(#snh{U})"/>
<circle class="m-nova" style="animation-delay:${k * 1.3}s" cx="${cx}" cy="${cy}" r="8" fill="none" stroke="#c5f6fa" stroke-width="2.4"/>
<circle class="m-nova" style="animation-delay:${k * 1.3 + 1.5}s" cx="${cx}" cy="${cy}" r="8" fill="none" stroke="#f3d9fa" stroke-width="1.6"/>
<path class="m-spin" d="${cosStar(cx, cy, 18, .2, 8)}" fill="url(#snr{U})"/>
<path class="m-spin-r" d="${cosStar(cx, cy, 25, .07, 4, -45)}" fill="#fff" opacity=".85"/>
<circle class="m-core" cx="${cx}" cy="${cy}" r="7" fill="url(#snc{U})"/>
<circle class="m-orb" style="animation-delay:-${k * 1.1}s" cx="${cx}" cy="${cy}" r="1.8" fill="#fff"/>
</g>`;
}
const COS_SUPERNOVA = `<defs>
<radialGradient id="snh{U}" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#e3fafc" stop-opacity=".95"/><stop offset=".4" stop-color="#66d9e8" stop-opacity=".6"/><stop offset="1" stop-color="#7048e8" stop-opacity="0"/></radialGradient>
<linearGradient id="snr{U}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#99e9f2"/><stop offset=".5" stop-color="#fff"/><stop offset="1" stop-color="#f783ac"/></linearGradient>
<radialGradient id="snc{U}" cx=".45" cy=".45" r=".55"><stop offset="0" stop-color="#fff"/><stop offset=".55" stop-color="#fff"/><stop offset="1" stop-color="#c5f6fa"/></radialGradient>
</defs>
${cosNovaEye(78, 81, 0)}${cosNovaEye(122, 81, 1)}`;

// ---------- Kropp: Galaxmanteln ----------
const COS_CAPE = "M66 130 Q100 122 134 130 Q150 160 174 212 Q152 222 138 210 Q120 224 100 212 Q80 224 62 210 Q48 222 26 212 Q50 160 66 130 Z";
function cosGalaxy(cx, cy, s, cls) {
  const arm = (rot, c) => `<path transform="rotate(${rot} ${cx} ${cy})" d="M${cx} ${cy} q${6 * s} ${-9 * s} ${15 * s} ${-3 * s} q${8 * s} ${6 * s} ${2 * s} ${14 * s} q${-4 * s} ${7 * s} ${-12 * s} ${8 * s}" stroke="${c}" stroke-width="${2.4 * s}" fill="none" stroke-linecap="round" opacity=".8"/>`;
  return `<g class="${cls}">${arm(0, "#d0bfff")}${arm(180, "#a5d8ff")}${arm(90, "#f3d9fa")}${arm(270, "#c5f6fa")}<circle cx="${cx}" cy="${cy}" r="${7 * s}" fill="url(#gcg{U})"/></g>`;
}
const COS_GALAXY_BACK = `<defs>
<clipPath id="gcc{U}"><path d="${COS_CAPE}"/></clipPath>
<linearGradient id="gcb{U}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b0a3d"/><stop offset=".55" stop-color="#2d0f6b"/><stop offset="1" stop-color="#0b0420"/></linearGradient>
<radialGradient id="gcn1{U}"><stop offset="0" stop-color="#f783ac" stop-opacity=".85"/><stop offset="1" stop-color="#f783ac" stop-opacity="0"/></radialGradient>
<radialGradient id="gcn2{U}"><stop offset="0" stop-color="#4dabf7" stop-opacity=".8"/><stop offset="1" stop-color="#4dabf7" stop-opacity="0"/></radialGradient>
<radialGradient id="gcn3{U}"><stop offset="0" stop-color="#63e6be" stop-opacity=".55"/><stop offset="1" stop-color="#63e6be" stop-opacity="0"/></radialGradient>
<radialGradient id="gcg{U}"><stop offset="0" stop-color="#fff"/><stop offset=".35" stop-color="#ffe8cc"/><stop offset="1" stop-color="#b197fc" stop-opacity="0"/></radialGradient>
<linearGradient id="gce{U}" x1="0" x2="1"><stop offset="0" stop-color="#f783ac"/><stop offset=".5" stop-color="#b197fc"/><stop offset="1" stop-color="#66d9e8"/></linearGradient>
</defs>
<g class="m-cape">
<path d="${COS_CAPE}" fill="url(#gcb{U})"/>
<g clip-path="url(#gcc{U})">
<ellipse class="m-neb" cx="44" cy="176" rx="26" ry="34" fill="url(#gcn1{U})"/>
<ellipse class="m-neb n2" cx="158" cy="184" rx="26" ry="32" fill="url(#gcn2{U})"/>
<ellipse class="m-neb n3" cx="100" cy="150" rx="40" ry="22" fill="url(#gcn3{U})"/>
${cosGalaxy(100, 176, 1.5, "m-galaxy")}
${cosGalaxy(44, 192, .8, "m-galaxy g2")}
${cosGalaxy(156, 198, .75, "m-galaxy g3")}
${cosDots([[38, 150, 2.6], [52, 168, 1.8, "#a5d8ff"], [30, 204, 2.2, "#f3d9fa"], [60, 204, 1.6], [150, 152, 2.4, "#d0bfff"], [164, 172, 1.8], [146, 210, 2.2, "#c5f6fa"], [170, 206, 1.6], [80, 140, 1.8], [124, 144, 2], [70, 186, 1.6, "#ffe8cc"], [132, 190, 1.8]])}
<path class="m-shoot" d="M30 148 l16 7" stroke="#fff" stroke-width="2" stroke-linecap="round"/>
<path class="m-shoot s2" d="M138 146 l16 7" stroke="#e3fafc" stroke-width="1.6" stroke-linecap="round"/>
</g>
<path d="${COS_CAPE}" fill="none" stroke="url(#gce{U})" stroke-width="2.4" stroke-linejoin="round"/>
</g>`;
const COS_GALAXY_FRONT = `<path d="M64 134 Q100 152 136 134" stroke="#1b0a3d" stroke-width="8" fill="none" stroke-linecap="round"/>
<path class="m-dash-c" d="M64 134 Q100 152 136 134" stroke="#d0bfff" stroke-width="2.4" fill="none" stroke-dasharray="1 6" stroke-linecap="round"/>
<circle class="m-glow" cx="100" cy="144" r="11" fill="#b197fc" opacity=".5"/>
<path class="m-spin" d="${cosStar(100, 144, 10, .3, 4)}" fill="#ffd43b" stroke="#fff3bf" stroke-width="1"/>
<circle cx="100" cy="144" r="3.4" fill="#fff"/>`;

// ---------- Tillbehör: Stjärnvalen ----------
const COS_WHALE_PTS = [[137, 113], [154, 98], [172, 97], [186, 106], [196, 98], [197, 123], [186, 115], [170, 125], [152, 124]];
const COS_WHALE = `<defs>
<linearGradient id="wh{U}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4dabf7" stop-opacity=".55"/><stop offset=".6" stop-color="#9775fa" stop-opacity=".45"/><stop offset="1" stop-color="#f783ac" stop-opacity=".35"/></linearGradient>
<radialGradient id="whg{U}" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#a5d8ff" stop-opacity=".5"/><stop offset="1" stop-color="#7048e8" stop-opacity="0"/></radialGradient>
</defs>
<g transform="translate(2 16)"><g class="m-swim">
<ellipse class="m-glow" cx="166" cy="111" rx="40" ry="24" fill="url(#whg{U})"/>
<path d="M136 113 Q138 100 154 98 Q172 96 186 106 L196 98 Q201 106 194 111 Q201 116 197 123 L186 115 Q174 126 156 125 Q140 124 136 113 Z" fill="url(#wh{U})"/>
<path d="M160 123 L156 133 L167 124" fill="url(#wh{U})" stroke="#d0bfff" stroke-width="1" stroke-linejoin="round"/>
<path class="m-const" d="M${COS_WHALE_PTS.map(p => p.join(" ")).join(" L")} Z" stroke="#e5dbff" stroke-width="1.2" fill="none" stroke-dasharray="3 2" opacity=".9"/>
<path d="M154 98 L152 124 M172 97 L170 125" stroke="#e5dbff" stroke-width=".8" fill="none" opacity=".45"/>
${COS_WHALE_PTS.map(([x, y], i) => `<circle class="m-node" style="animation-delay:${(i * .23).toFixed(2)}s" cx="${x}" cy="${y}" r="${i % 3 ? 1.8 : 2.4}" fill="#fff"/>`).join("")}
<circle cx="145" cy="108" r="2" fill="#fff"/><circle class="m-glow" cx="145" cy="108" r="4.5" fill="#e3fafc" opacity=".6"/>
<g class="m-spout">${cosDots([[150, 88, 2.4, "#c5f6fa", 0], [144, 83, 2, "#fff", 0], [156, 84, 2, "#e5dbff", 0], [150, 78, 2.6, "#fff", 0]], "m-sp")}</g>
<g class="m-trail">${cosDots([[206, 110, 2.2, "#e5dbff", 0], [212, 104, 1.6, "#fff", .4], [214, 116, 1.4, "#c5f6fa", .8]])}</g>
</g></g>`;

// ---------- Prylarna ----------
const COSMIC_ITEMS = [
  { id: "cos-blackhole", slot: "head", name: "Svarta hålet", rarity: "cosmic", svg: COS_BLACKHOLE,
    about: "En virvel som svävar över huvudet. Stjärnor och ljus sugs in i den.", perk: "Kistor kostar 90 XP i stället för 100" },
  { id: "cos-supernova", slot: "face", name: "Supernova-ögonen", covers: true, rarity: "cosmic", svg: COS_SUPERNOVA,
    about: "Ögonen är två stjärnor som roterar och exploderar i ljusringar.", perk: "2× XP redan vid 4 i rad och 3× vid 8 i rad · 25 % chans att kombon klarar ett fel" },
  { id: "cos-galaxy", slot: "body", name: "Galaxmanteln", rarity: "cosmic", view: "8 114 184 106", back: `<g transform="matrix(1.18 0 0 1.12 -18 -24)">${COS_GALAXY_BACK}</g>`, svg: COS_GALAXY_FRONT,
    about: "En mantel med snurrande galaxer, nebulosor och stjärnfall.", perk: "+25 % mynt från allt · en extra pryl i varje megakista" },
  { id: "cos-whale", slot: "hand", name: "Stjärnvalen", rarity: "cosmic", view: "122 80 104 80", svg: COS_WHALE,
    about: "En val av stjärnbilder som simmar runt bläckfisken och sprutar glitter.", perk: "10 % chans att en pryl i kistan blir en raritet bättre · en gåva varje dag" }
];
for (const it of COSMIC_ITEMS) { it.cosmic = true; ITEMS.push(it); ITEM_BY_ID[it.id] = it; }
function cosmicPool() { const w = getWardrobe(); return COSMIC_ITEMS.filter(it => !w.owned[it.id]); }

// =====================================================================
//  Krafter – gäller när bläckfisken har prylen på sig
// =====================================================================
//  Svarta hålet: kistor kostar 90 XP (chest.js chAdd). Supernova-ögonen: kombon ger 2×/3× XP vid 4/8 i rad
//  (cosComboT, används i app.js, fx.js och math.js) och 25 % stjärnsköld (perks.js perkShield).
//  Galaxmanteln: +25 % mynt (perks.js earnCoins) och en extra pryl i megakistor (chest.js chRoll).
//  Stjärnvalen: 10 % chans till en raritet bättre i kistor (chRoll) och en gåva första gången appen öppnas varje dag.
//  Hela setet: dubbel XP på dagens 10 första rätta svar.
function cosOn(id) { const it = ITEM_BY_ID[id]; return !!it && getWardrobe().equip[it.slot] === id; }
function cosComboT() { return cosOn("cos-supernova") ? [4, 8] : [5, 10]; }
function cosSetOn() { return cosmicSetOn(getWardrobe().equip); }
function cosActive() { const e = getWardrobe().equip; return COSMIC_ITEMS.filter(it => e[it.slot] === it.id); }
// En liten lila skylt (samma stil som uppgraderingarnas)
function cosPop(text) {
  const b = el("div", "perk-pop cos-pop");
  b.style.setProperty("--p1", "#b197fc"); b.style.setProperty("--p2", "#3b1a7a");
  const ic = el("span", "perk-pop-ic"); ic.innerHTML = `<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="13" fill="#1b0a3d" stroke="#e5dbff" stroke-width="1.5"/><path d="${cosStar(16, 16, 10, .3, 4)}" fill="#fff"/><circle cx="23" cy="9" r="1.6" fill="#a5d8ff"/><circle cx="9" cy="23" r="1.3" fill="#f3d9fa"/></svg>`;
  b.append(ic, el("b", "", text));
  document.querySelectorAll(".perk-pop").forEach((o, i) => o.style.setProperty("--off", (i + 1) * 46 + "px"));
  document.body.append(b);
  if (typeof burst === "function") setTimeout(() => burst(b, ["#b197fc", "#e5dbff", "#66d9e8", "#ffffff"], 10), 120);
  sfx("powerup");
  setTimeout(() => b.remove(), 1900);
}
// Hela setet: dubbel XP på dagens 10 första rätta svar
const COS_SET_XP = 10;
(function cosHookXP() {
  const real = awardPractice;
  awardPractice = function (...a) {
    const res = real(...a);
    if (res && res.gained > 0 && cosSetOn()) {
      const today = todayKey(), st = load("app.cosSetXp", null);
      const n = st && st.d === today ? Number(st.n) || 0 : 0;
      if (n < COS_SET_XP) {
        save("app.cosSetXp", { d: today, n: n + 1 });
        const lv = addXP(res.gained);
        res.gained *= 2;
        if (lv && !res.levelUp) res.levelUp = lv;
        cosPop(`KOSMISK XP ×2 (${n + 1}/${COS_SET_XP})`);
      }
    }
    return res;
  };
})();
// Stjärnvalen: en gåva första gången du kommer till startsidan varje dag
function cosWhaleGift() {
  if (!cosOn("cos-whale") || currentView !== "home") return;
  const today = todayKey();
  if (load("app.cosGift", "") === today) return;
  save("app.cosGift", today);
  const coins = 15 + Math.floor(Math.random() * 16);
  earnCoins(coins);
  cosPop(`STJÄRNVALEN GAV DIG ${coins} MYNT!`);
  if (typeof refreshMascotBits === "function") refreshMascotBits();
}
(function cosHooks() {
  const prev = typeof klViewChange === "function" ? klViewChange : null;
  window.klViewChange = function (name) {
    if (prev) prev(name);
    if (name === "home") setTimeout(cosWhaleGift, 1800);
  };
})();

// ---------- Hela setet på sig: norrsken runt bläckfisken ----------
function cosmicSetOn(equip) { return ["head", "face", "body", "hand"].every(s => ITEM_BY_ID[equip?.[s]]?.cosmic); }
function cosmicAura(equip) {
  if (!cosmicSetOn(equip)) return "";
  return `<defs><linearGradient id="au{U}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#63e6be" stop-opacity="0"/><stop offset=".4" stop-color="#63e6be" stop-opacity=".6"/><stop offset=".7" stop-color="#9775fa" stop-opacity=".5"/><stop offset="1" stop-color="#f783ac" stop-opacity="0"/></linearGradient>
<linearGradient id="au2{U}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#74c0fc" stop-opacity="0"/><stop offset=".5" stop-color="#74c0fc" stop-opacity=".5"/><stop offset="1" stop-color="#63e6be" stop-opacity="0"/></linearGradient>
<radialGradient id="aug{U}" cx=".5" cy=".46" r=".5"><stop offset=".55" stop-color="#fff"/><stop offset="1" stop-color="#000"/></radialGradient>
<mask id="aum{U}" maskUnits="userSpaceOnUse" x="-10" y="-40" width="220" height="260"><rect x="-10" y="-40" width="220" height="260" fill="url(#aug{U})"/></mask></defs>
<g class="m-aurora" mask="url(#aum{U})">
<path class="m-au1" d="M-14 70 Q20 22 56 52 T126 38 T214 48 L214 178 Q176 150 134 168 T58 160 T-14 182 Z" fill="url(#au{U})"/>
<path class="m-au2" d="M-14 40 Q30 6 70 30 T150 18 T214 30 L214 120 Q170 96 130 112 T50 104 T-14 128 Z" fill="url(#au2{U})"/>
${cosDots([[18, 20, 3, "#e5dbff", 0], [184, 8, 3.4, "#fff", .6], [10, 150, 2.6, "#c5f6fa", 1.1], [190, 150, 2.8, "#f3d9fa", .3], [36, -18, 2.4, "#fff", .9], [170, -20, 2.4, "#a5d8ff", 1.4]])}
</g>`;
}

// =====================================================================
//  Avslöjandet: när fem Legendary blir en kosmisk pryl
// =====================================================================
// Mörkt som rymden → stjärnorna dras ihop till en punkt → big bang → nebulosan, prylen och skylten KOSMISK!
function cosmicReveal(it) {
  return new Promise(done => {
    const anim = animOn();
    const bg = el("div", "cos-bg");
    bg.setAttribute("role", "dialog"); bg.setAttribute("aria-label", "Du fick en kosmisk pryl");
    const space = el("div", "cos-space"), neb = el("div", "cos-neb"), stars = el("div", "cos-stars");
    const stage = el("div", "cos-stage");
    const card = el("div", "cos-card r-cosmic");
    const pic = el("div", "cos-pic"); pic.append(itemIcon(it));
    card.append(el("i", "cos-rays"), el("i", "cos-ring"), pic);
    const sign = el("div", "cos-sign");
    "KOSMISK!".split("").forEach((ch, i) => { const s = el("span", "", ch); s.style.setProperty("--i", i); sign.append(s); });
    const name = el("div", "cos-name");
    name.append(el("b", "", it.name), el("small", "", (SLOTS.find(s => s.id === it.slot)?.name || "") + " · " + (it.about || "")));
    if (it.perk) name.append(el("span", "cos-perk", "⚡ " + it.perk + " (när bläckfisken har den på sig)"));
    const hint = el("div", "cos-hint", "Tryck för att fortsätta");
    stage.append(sign, card, name, hint);
    bg.append(space, neb, stars, stage);
    document.body.append(bg);
    // Stjärnor över hela skärmen som sedan dras in mot mitten
    const W = innerWidth, H = innerHeight;
    if (anim) {
      for (let i = 0; i < 90; i++) {
        const s = el("i", "cos-st");
        const x = Math.random() * W, y = Math.random() * H;
        s.style.left = x + "px"; s.style.top = y + "px";
        s.style.setProperty("--dx", (W / 2 - x) + "px"); s.style.setProperty("--dy", (H / 2 - y) + "px");
        s.style.setProperty("--s", (.5 + Math.random() * 1.2).toFixed(2));
        s.style.setProperty("--dl", (Math.random() * .5).toFixed(2) + "s");
        stars.append(s);
      }
    }
    let ready = false, closed = false;
    const close = () => {
      if (!ready || closed) return;
      closed = true;
      bg.classList.add("out");
      setTimeout(() => { bg.remove(); done(); }, 450);
    };
    bg.addEventListener("click", close);
    const step = (ms) => new Promise(r => setTimeout(r, anim ? ms : 0));
    (async () => {
      requestAnimationFrame(() => bg.classList.add("show"));
      if (anim) {
        // Tyst en stund … stjärnorna tänds
        await step(500);
        bg.classList.add("twinkle");
        sfx("chest", { kind: "cosmic-charge" });
        await step(700);
        // … och dras ihop till en punkt
        bg.classList.add("pull");
        chVibe([20, 60, 30, 60, 40]);
        await step(1500);
      }
      // Big bang
      bg.classList.add("bang");
      sfx("chest", { kind: "cosmic-boom" });
      chVibe([120, 50, 160, 50, 220]);
      if (anim) {
        bg.classList.remove("quake"); void bg.offsetWidth; bg.classList.add("quake");
        for (let k = 0; k < 4; k++) {
          const w = el("i", "cos-wave");
          w.style.animationDelay = (k * .16) + "s";
          bg.append(w); setTimeout(() => w.remove(), 2000);
        }
        const colors = ["#fff", "#e5dbff", "#b197fc", "#66d9e8", "#f783ac", "#63e6be", "#ffd43b"];
        setTimeout(() => {
          chParticles(bg, card, { n: 70, colors, speed: 1.8, lines: 24 });
          setTimeout(() => chParticles(bg, card, { n: 44, colors, speed: 2.4, confetti: true }), 420);
          setTimeout(() => chParticles(bg, card, { n: 30, colors, speed: 1.2 }), 900);
        }, 60);
      }
      await step(250);
      bg.classList.add("reveal");
      await step(900);
      bg.classList.add("named");
      await step(anim ? 900 : 300);
      ready = true;
      bg.classList.add("ready");
    })();
  });
}
