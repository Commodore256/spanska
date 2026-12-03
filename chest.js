"use strict";
// =====================================================================
//  Kistor 🎁 – samla XP, fyll mätaren och öppna kistor med prylar (som i Brawl Stars / Clash Royale)
// =====================================================================
// Varje gång du får XP fylls kistmätaren. När den är full väntar en kista på dig (siffran över kistan),
// och mätaren börjar om – så du kan plugga vidare och öppna alla kistor när det passar.
// Var 5:e kista är en Stor kista och var 20:e en Megakista. Alla prylar har en raritet (färg som i Fortnite).
//
// Sparat (synkas med kontot): app.chests = { xp: kist-XP totalt, opened: antal öppnade kistor }
// app.chestSound = "on"/"off"

const CHEST_COST = 100;   // XP per kista

// ---------- Raritet ----------
const RARITIES = [
  { id: "common", name: "Common", c1: "#c3ccd4", c2: "#6c7a86", glow: "#e9eef2", dupe: 10 },
  { id: "rare", name: "Rare", c1: "#8ee25e", c2: "#2b9418", glow: "#b8ff8f", dupe: 20 },
  { id: "super", name: "Super Rare", c1: "#5fd0ff", c2: "#1460d6", glow: "#9fe3ff", dupe: 35 },
  { id: "epic", name: "Epic", c1: "#d991ff", c2: "#7a2bd1", glow: "#e7b8ff", dupe: 60 },
  { id: "mythic", name: "Mythic", c1: "#ff6f8e", c2: "#c4123d", glow: "#ffb1c2", dupe: 100 },
  { id: "legendary", name: "Legendary", c1: "#ffe46b", c2: "#f07800", glow: "#fff3b0", dupe: 180 }
];
const RAR_BY_ID = Object.fromEntries(RARITIES.map((r, i) => [r.id, { ...r, lvl: i }]));

// Raritet för prylarna som redan fanns (butik, märken och utmaningar)
const OLD_RARITY = {
  "hat-cap": "common", "hat-beanie": "rare", "hat-flower": "rare", "hat-party": "rare", "hat-chef": "super", "hat-headphones": "super", "hat-cordobes": "epic",
  "hat-student": "epic", "hat-crown": "mythic", "hat-viking": "epic", "hat-halo": "mythic",
  "face-round": "common", "face-sun": "rare", "face-mustache": "rare", "face-heart": "super", "face-3d": "super",
  "face-monocle": "epic", "face-patch": "epic", "face-star": "epic",
  "body-bowtie": "common", "body-tie": "common", "body-scarf": "rare", "body-stripes": "super", "body-shawl": "epic", "body-spain": "epic",
  "body-cape": "epic", "body-medal": "epic", "body-chain": "mythic",
  "hand-icecream": "common", "hand-balloon": "common", "hand-maracas": "rare", "hand-football": "rare", "hand-fan": "rare", "hand-churro": "super",
  "hand-mic": "super", "hand-guitar": "epic", "hand-book": "epic", "hand-wand": "epic", "hand-flag": "rare", "hand-sweflag": "super"
};

// ---------- Nya prylar som bara finns i kistor ----------
const CHEST_ITEMS = [
  // Rare
  { id: "hat-cowboy", slot: "head", name: "Cowboyhatt", rarity: "rare",
    svg: `<path d="M34 38 Q40 50 100 50 Q160 50 166 38 Q150 44 100 44 Q50 44 34 38 Z" fill="#7a4a1e"/><path d="M70 42 Q66 6 84 4 Q100 12 116 4 Q134 6 130 42 Z" fill="#a0652e" stroke="#6b3f17" stroke-width="2"/><path d="M71 30 Q100 36 129 30 L130 38 Q100 44 70 38 Z" fill="#3b2414"/><circle cx="100" cy="35" r="4" fill="#fcc419"/><path d="M86 10 Q100 16 114 10" stroke="#6b3f17" stroke-width="2" fill="none"/>` },
  { id: "face-ski", slot: "face", name: "Skidglasögon", rarity: "rare",
    svg: `<defs><linearGradient id="ski{U}" x1="0" x2="1"><stop offset="0" stop-color="#ff922b"/><stop offset=".5" stop-color="#f06595"/><stop offset="1" stop-color="#845ef7"/></linearGradient></defs><path d="M42 80 H158" stroke="#212529" stroke-width="7" stroke-linecap="round"/><rect x="56" y="64" width="88" height="34" rx="16" fill="#343a40"/><rect x="61" y="68" width="78" height="26" rx="12" fill="url(#ski{U})"/><path d="M70 74 Q80 70 92 72" stroke="#fff" stroke-width="3" opacity=".6" stroke-linecap="round" fill="none"/><path d="M94 94 Q100 88 106 94" fill="#343a40"/>` },
  { id: "body-hoodie", slot: "body", name: "Hoodie", rarity: "rare",
    svg: `<path d="${SHIRT}" fill="#7950f2"/><path d="M60 134 Q100 116 140 134 Q132 148 100 150 Q68 148 60 134 Z" fill="#5f3dc4"/><path d="M92 146 L90 170 M108 146 L110 170" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/><circle cx="90" cy="171" r="2.6" fill="#fff"/><circle cx="110" cy="171" r="2.6" fill="#fff"/><path d="M78 176 H122 L118 192 H82 Z" fill="#6741d9"/>` },
  { id: "hand-paella", slot: "hand", name: "Paellapanna", rarity: "rare",
    svg: `<path d="M146 190 L136 198" stroke="#212529" stroke-width="5" stroke-linecap="round"/><ellipse cx="164" cy="180" rx="26" ry="12" fill="#212529"/><ellipse cx="164" cy="178" rx="22" ry="9" fill="#f4b400"/><path d="M150 176 l6 2 M168 173 l7 3 M160 182 l5 -2" stroke="#e03131" stroke-width="2.6" stroke-linecap="round"/><path d="M174 180 q4 -6 8 0" stroke="#ff8787" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M154 172 q4 -5 8 0" stroke="#ff8787" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M178 172 l6 -4 l2 6 z" fill="#fff3bf" stroke="#fab005" stroke-width="1.2"/><circle cx="166" cy="184" r="1.6" fill="#2f9e44"/><circle cx="158" cy="179" r="1.6" fill="#2f9e44"/>` },

  // Super rare
  { id: "hat-propeller", slot: "head", name: "Propellerkeps", rarity: "super",
    svg: `<clipPath id="pc{U}"><path d="M60 44 Q60 4 100 4 Q140 4 140 44 Z"/></clipPath><g clip-path="url(#pc{U})"><rect x="56" y="0" width="22" height="48" fill="#e03131"/><rect x="78" y="0" width="22" height="48" fill="#fcc419"/><rect x="100" y="0" width="22" height="48" fill="#1c7ed6"/><rect x="122" y="0" width="22" height="48" fill="#2f9e44"/></g><path d="M58 44 Q100 36 142 44 L142 48 Q100 42 58 48 Z" fill="#495057"/><path d="M100 4 V-10" stroke="#495057" stroke-width="3"/><g class="m-prop"><ellipse cx="86" cy="-12" rx="15" ry="4" fill="#e03131"/><ellipse cx="114" cy="-12" rx="15" ry="4" fill="#1c7ed6"/></g><circle cx="100" cy="-12" r="3.5" fill="#212529"/>` },
  { id: "face-gold", slot: "face", name: "Guldbrillor", rarity: "super",
    svg: `<defs><linearGradient id="gl{U}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5c3a10"/><stop offset="1" stop-color="#b8741a"/></linearGradient></defs><path d="M60 72 Q60 66 70 66 H90 Q97 66 95 76 Q92 96 77 96 Q62 96 60 80 Z" fill="url(#gl{U})" stroke="#f5b700" stroke-width="3.4"/><path d="M140 72 Q140 66 130 66 H110 Q103 66 105 76 Q108 96 123 96 Q138 96 140 80 Z" fill="url(#gl{U})" stroke="#f5b700" stroke-width="3.4"/><path d="M95 70 Q100 66 105 70 M60 72 L42 68 M140 72 L158 68" stroke="#f5b700" stroke-width="3.4" fill="none"/><path d="M67 74 L76 71 M112 74 L121 71" stroke="#fff" stroke-width="3" opacity=".5" stroke-linecap="round"/>` },
  { id: "body-tux", slot: "body", name: "Smoking", rarity: "super",
    svg: `<path d="${SHIRT}" fill="#212529"/><path d="M86 129 L100 190 L114 129 Z" fill="#fff"/><path d="M86 129 L96 160 L80 140 Z M114 129 L104 160 L120 140 Z" fill="#343a40"/><path d="M100 136 L88 130 L88 142 Z M100 136 L112 130 L112 142 Z" fill="#111"/><circle cx="100" cy="136" r="3" fill="#111"/><circle cx="100" cy="155" r="2" fill="#212529"/><circle cx="100" cy="167" r="2" fill="#212529"/><path d="M122 150 h10" stroke="#fff" stroke-width="3"/>` },
  { id: "hand-torch", slot: "hand", name: "Fackla", rarity: "super",
    svg: `<path d="M146 190 L164 148" stroke="#7a4a1e" stroke-width="7" stroke-linecap="round"/><path d="M158 150 L172 146 L170 138 L156 142 Z" fill="#495057"/><g class="m-flame"><path d="M164 141 Q150 128 160 110 Q162 122 168 120 Q166 108 176 100 Q174 116 182 124 Q184 140 164 141 Z" fill="#ff6b00"/><path d="M166 138 Q158 130 164 120 Q166 128 170 127 Q170 118 176 114 Q176 126 179 130 Q178 140 166 138 Z" fill="#ffd43b"/></g>` },

  // Epic
  { id: "hat-wizard", slot: "head", name: "Trollkarlshatt", rarity: "epic",
    svg: `<ellipse cx="100" cy="40" rx="58" ry="9" fill="#5f3dc4"/><path d="M66 40 Q84 12 92 -12 Q98 -30 124 -26 Q108 -18 110 2 Q118 24 134 40 Z" fill="#7048e8" stroke="#5f3dc4" stroke-width="2" stroke-linejoin="round"/><path d="M70 34 Q100 40 130 34 L132 40 Q100 46 68 40 Z" fill="#fcc419"/><path class="m-tw" d="${mStar(90, 16, 6)}" fill="#ffd43b"/><path class="m-tw" d="${mStar(112, 6, 4.5)}" fill="#fff3bf"/><path class="m-tw" d="${mStar(104, 26, 3.5)}" fill="#ffd43b"/><path d="M100 0 a4 4 0 1 0 6 6 a5 5 0 0 1 -6 -6 z" fill="#fff3bf"/>` },
  { id: "face-cyber", slot: "face", name: "Cybervisir", rarity: "epic",
    svg: `<defs><clipPath id="cv{U}"><path d="M56 70 Q100 60 144 70 L140 92 Q100 100 60 92 Z"/></clipPath></defs><path d="M56 70 Q100 60 144 70 L140 92 Q100 100 60 92 Z" fill="#071a2b" stroke="#22d3ee" stroke-width="3"/><g clip-path="url(#cv{U})"><path d="M56 76 H144 M56 82 H144 M56 88 H144" stroke="#22d3ee" stroke-width="1" opacity=".35"/><rect class="m-scan" x="56" y="62" width="14" height="40" fill="#67e8f9" opacity=".55"/></g><path d="M54 74 L40 70 M146 74 L160 70" stroke="#22d3ee" stroke-width="3"/><circle cx="78" cy="81" r="4" fill="#67e8f9"/><circle cx="122" cy="81" r="4" fill="#67e8f9"/>` },
  { id: "body-armor", slot: "body", name: "Riddarrustning", rarity: "epic",
    svg: `<defs><linearGradient id="ar{U}" x1="0" x2="1"><stop offset="0" stop-color="#868e96"/><stop offset=".45" stop-color="#f1f3f5"/><stop offset="1" stop-color="#868e96"/></linearGradient></defs><path d="${SHIRT}" fill="url(#ar{U})" stroke="#495057" stroke-width="2"/><path d="M100 132 V196" stroke="#495057" stroke-width="2"/><path d="M62 150 Q100 162 138 150 M60 170 Q100 182 140 170" stroke="#495057" stroke-width="2" fill="none"/><path d="M86 142 H114 V160 Q114 172 100 178 Q86 172 86 160 Z" fill="#c92a2a" stroke="#fcc419" stroke-width="2.4"/><path d="M100 146 V172 M90 156 H110" stroke="#fcc419" stroke-width="3"/>` },
  { id: "hand-trophy", slot: "hand", name: "Pokal", rarity: "epic",
    svg: `<path d="M144 190 L152 176" stroke="#868e96" stroke-width="5" stroke-linecap="round"/><rect x="146" y="176" width="28" height="7" rx="2" fill="#7a4a1e"/><rect x="154" y="166" width="12" height="11" fill="#f59f00"/><path d="M146 128 H174 Q174 160 160 166 Q146 160 146 128 Z" fill="#fcc419" stroke="#e67700" stroke-width="2.4"/><path d="M146 134 Q134 136 138 148 Q142 154 150 152 M174 134 Q186 136 182 148 Q178 154 170 152" stroke="#e67700" stroke-width="3" fill="none"/><path d="M152 134 Q152 150 158 158" stroke="#fff3bf" stroke-width="3" fill="none" stroke-linecap="round"/><path class="m-tw" d="${mStar(160, 142, 5)}" fill="#fff"/>` },

  // Mythic
  { id: "hat-fire", slot: "head", name: "Eldkrona", rarity: "mythic",
    svg: `<g class="m-flame"><path d="M62 44 Q52 20 66 2 Q68 18 78 22 Q74 0 92 -18 Q90 6 100 12 Q104 -8 120 -16 Q114 6 124 18 Q132 8 136 0 Q150 22 138 44 Z" fill="#ff3d00"/><path d="M70 44 Q64 28 72 16 Q76 28 84 30 Q84 12 96 2 Q96 20 104 24 Q108 10 118 4 Q116 22 124 28 Q130 22 132 16 Q140 30 130 44 Z" fill="#ff9800"/><path d="M80 44 Q78 34 84 28 Q88 36 94 36 Q96 24 104 18 Q104 32 112 34 Q118 30 120 26 Q124 36 120 44 Z" fill="#ffe066"/></g><path d="M62 44 Q100 36 138 44 L138 48 Q100 42 62 48 Z" fill="#c92a2a"/>` },
  { id: "face-laser", slot: "face", name: "Laserögon", rarity: "mythic",
    svg: `<g class="m-flick"><path d="M70 86 L40 116 M130 86 L160 116" stroke="#ff1744" stroke-width="9" opacity=".35" stroke-linecap="round"/><path d="M72 84 L40 116 M128 84 L160 116" stroke="#ff5252" stroke-width="4" stroke-linecap="round"/><path d="M72 84 L40 116 M128 84 L160 116" stroke="#fff" stroke-width="1.5" stroke-linecap="round"/></g><circle cx="78" cy="81" r="13" fill="#ff1744" opacity=".35"/><circle cx="122" cy="81" r="13" fill="#ff1744" opacity=".35"/><circle cx="78" cy="81" r="7" fill="#ff5252"/><circle cx="122" cy="81" r="7" fill="#ff5252"/><circle cx="76" cy="79" r="2.4" fill="#fff"/><circle cx="120" cy="79" r="2.4" fill="#fff"/>` },
  { id: "body-wings", slot: "body", name: "Änglavingar", rarity: "mythic", view: "-8 70 216 150",
    back: `<g class="m-flap-l"><path d="M72 140 Q30 92 2 108 Q8 126 26 130 Q4 136 8 152 Q26 156 38 150 Q18 162 26 176 Q48 176 66 160 Z" fill="#fff" stroke="#a5d8ff" stroke-width="2.4"/><path d="M60 146 Q36 124 16 118 M58 152 Q34 146 18 146 M60 158 Q42 162 30 168" stroke="#d0ebff" stroke-width="2" fill="none"/></g><g class="m-flap-r"><path d="M128 140 Q170 92 198 108 Q192 126 174 130 Q196 136 192 152 Q174 156 162 150 Q182 162 174 176 Q152 176 134 160 Z" fill="#fff" stroke="#a5d8ff" stroke-width="2.4"/><path d="M140 146 Q164 124 184 118 M142 152 Q166 146 182 146 M140 158 Q158 162 170 168" stroke="#d0ebff" stroke-width="2" fill="none"/></g>`,
    svg: `<path d="M70 134 Q100 146 130 134" stroke="#a5d8ff" stroke-width="3" fill="none" stroke-linecap="round" opacity=".8"/>` },
  { id: "hand-saber", slot: "hand", name: "Ljussvärd", rarity: "mythic",
    svg: `<g class="m-flick"><path d="M158 166 L188 104" stroke="#f783ac" stroke-width="13" opacity=".3" stroke-linecap="round"/><path d="M158 166 L188 104" stroke="#f06595" stroke-width="7" stroke-linecap="round"/><path d="M158 166 L188 104" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/></g><path d="M144 192 L158 164" stroke="#495057" stroke-width="8" stroke-linecap="round"/><path d="M146 188 L150 180 M150 182 L154 174" stroke="#adb5bd" stroke-width="2"/><path d="M152 168 L164 172" stroke="#868e96" stroke-width="4" stroke-linecap="round"/>` },

  // Legendary
  { id: "hat-diamond", slot: "head", name: "Diamantkrona", rarity: "legendary",
    svg: `<defs><linearGradient id="dc{U}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3bf"/><stop offset=".5" stop-color="#fcc419"/><stop offset="1" stop-color="#e67700"/></linearGradient></defs><ellipse class="m-glow" cx="100" cy="18" rx="50" ry="30" fill="#fff3bf" opacity=".4"/><path d="M62 44 L58 4 L78 22 L88 -6 L100 14 L112 -6 L122 22 L142 4 L138 44 Z" fill="url(#dc{U})" stroke="#c96a00" stroke-width="2.5" stroke-linejoin="round"/><path d="M100 26 L92 34 L100 42 L108 34 Z" fill="#66d9e8" stroke="#fff" stroke-width="1.5"/><path d="M76 30 L71 35 L76 40 L81 35 Z M124 30 L119 35 L124 40 L129 35 Z" fill="#da77f2" stroke="#fff" stroke-width="1.2"/><circle cx="58" cy="4" r="4.5" fill="#99e9f2"/><circle cx="88" cy="-6" r="4.5" fill="#99e9f2"/><circle cx="112" cy="-6" r="4.5" fill="#99e9f2"/><circle cx="142" cy="4" r="4.5" fill="#99e9f2"/><path class="m-tw" d="${mStar(70, -14, 6)}" fill="#fff"/><path class="m-tw" d="${mStar(134, -18, 5)}" fill="#fff"/>` },
  { id: "body-jetpack", slot: "body", name: "Jetpack", rarity: "legendary",
    back: `<rect x="36" y="126" width="26" height="60" rx="11" fill="#ced4da" stroke="#495057" stroke-width="2.5"/><rect x="138" y="126" width="26" height="60" rx="11" fill="#ced4da" stroke="#495057" stroke-width="2.5"/><rect x="36" y="126" width="26" height="15" rx="7.5" fill="#e03131"/><rect x="138" y="126" width="26" height="15" rx="7.5" fill="#e03131"/><path d="M41 150 V176 M143 150 V176" stroke="#fff" stroke-width="3" opacity=".6" stroke-linecap="round"/><path d="M41 186 L57 186 L53 196 L45 196 Z M143 186 L159 186 L155 196 L147 196 Z" fill="#495057"/><g class="m-jet"><path d="M44 196 Q49 224 49 232 Q53 222 54 196 Z M146 196 Q151 224 151 232 Q155 222 156 196 Z" fill="#ff6b00"/><path d="M46 196 Q49 214 49 220 Q51 212 52 196 Z M148 196 Q151 214 151 220 Q153 212 154 196 Z" fill="#ffe066"/></g>`,
    svg: `<path d="M74 132 Q90 150 92 196 M126 132 Q110 150 108 196" stroke="#343a40" stroke-width="5" fill="none"/><rect x="90" y="150" width="20" height="12" rx="3" fill="#fcc419" stroke="#495057" stroke-width="2"/>` },
  { id: "hand-orb", slot: "hand", name: "Kristallkula", rarity: "legendary",
    svg: `<defs><radialGradient id="ob{U}" cx=".35" cy=".35" r=".8"><stop offset="0" stop-color="#f8f0ff"/><stop offset=".35" stop-color="#b197fc"/><stop offset=".8" stop-color="#5f3dc4"/><stop offset="1" stop-color="#22d3ee"/></radialGradient></defs><path d="M146 192 L156 176" stroke="#7a4a1e" stroke-width="5" stroke-linecap="round"/><path d="M152 178 H180 L176 170 H156 Z" fill="#fcc419" stroke="#e67700" stroke-width="2"/><g class="m-float"><circle class="m-glow" cx="166" cy="148" r="24" fill="#b197fc" opacity=".35"/><circle cx="166" cy="148" r="18" fill="url(#ob{U})" stroke="#e5dbff" stroke-width="1.5"/><path class="m-swirl" d="M156 150 Q160 138 170 142 Q178 146 172 154 Q166 160 160 154" stroke="#fff" stroke-width="2" fill="none" opacity=".75" stroke-linecap="round"/><path class="m-tw" d="${mStar(184, 130, 5)}" fill="#fff"/></g>` }
];
for (const it of CHEST_ITEMS) { it.chest = true; ITEMS.push(it); ITEM_BY_ID[it.id] = it; }
for (const it of ITEMS) if (!it.rarity) it.rarity = OLD_RARITY[it.id] || (it.price >= 180 ? "epic" : it.price >= 120 ? "super" : it.price >= 80 ? "rare" : "common");
function itemRarity(it) { return RAR_BY_ID[it?.rarity] || RAR_BY_ID.common; }
// Prylar som kan komma ur en kista: butiksprylarna och kistprylarna (märkes- och utmaningsprylar låses upp som förut)
function chDroppable() { return ITEMS.filter(it => it.chest || it.price); }

// ---------- Kistornas typer ----------
// w = vikter för Common … Legendary vid varje dragning. min = minst en pryl med den rariteten.
const CHEST_TYPES = {
  normal: { id: "normal", name: "Kista", rolls: 2, coins: [12, 25], w: [46, 28, 15, 7, 3, 1], c1: "#c97a34", c2: "#8a4b17", trim: "#fcc419", ink: "#4a2508" },
  big: { id: "big", name: "Stor kista", rolls: 4, coins: [35, 60], w: [28, 30, 22, 12, 6, 2], min: "super", c1: "#8f63ff", c2: "#5a2fd6", trim: "#ffd43b", ink: "#2b1470" },
  mega: { id: "mega", name: "Megakista", rolls: 6, coins: [90, 140], w: [12, 24, 28, 20, 11, 5], min: "epic", c1: "#ff4d5e", c2: "#b5122b", trim: "#ffd43b", ink: "#5c0614" }
};
function chTypeOf(n) { return n % 20 === 0 ? CHEST_TYPES.mega : n % 5 === 0 ? CHEST_TYPES.big : CHEST_TYPES.normal; }

// ---------- Sparat ----------
function chState() {
  const s = load("app.chests", null);
  if (s && typeof s === "object") return { xp: Number(s.xp) || 0, opened: Number(s.opened) || 0 };
  // Första gången: en välkomstkista direkt
  const st = { xp: CHEST_COST, opened: 0 };
  save("app.chests", st);
  return st;
}
function chSave(s) { save("app.chests", { xp: s.xp, opened: s.opened }); }
function chEarned(s = chState()) { return Math.floor(s.xp / CHEST_COST); }
function chPending(s = chState()) { return Math.max(0, chEarned(s) - s.opened); }
function chProgress(s = chState()) { return s.xp - chEarned(s) * CHEST_COST; }

// All XP du får fyller också kistmätaren (men inte XP som räknas fram när en ny konfig startas)
let chBackfill = false;
(function chHookXP() {
  const realAdd = addXP;
  addXP = function (amount) {
    const r = realAdd(amount);
    if (!chBackfill && amount > 0) chAdd(amount);
    return r;
  };
  const realBackfill = backfillStats;
  backfillStats = function (...a) { chBackfill = true; try { return realBackfill(...a); } finally { chBackfill = false; } };
})();
function chAdd(n) {
  const s = chState(), before = chEarned(s);
  s.xp += Math.round(n * (1 + (typeof perkVal === "function" ? perkVal("chestxp") : 0) / 100));   // uppgraderingen Snabbare kistor
  chSave(s);
  const got = chEarned(s) - before;
  if (got > 0) {
    const p = chPending(s);
    toast(`🎁 Ny ${chTypeOf(before + got).name.toLowerCase()}! Du har ${p} ${p === 1 ? "kista" : "kistor"} att öppna`);
  }
  chRefreshHome();
}

// ---------- Vad som finns i en kista ----------
function chRand(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
function chRollRarity(w) {
  const sum = w.reduce((a, b) => a + b, 0);
  let x = Math.random() * sum;
  for (let i = 0; i < w.length; i++) { x -= w[i]; if (x < 0) return i; }
  return 0;
}
function chRoll(type) {
  const w = getWardrobe(), pool = chDroppable(), taken = new Set();
  let lv = Array.from({ length: type.rolls }, () => chRollRarity(type.w));
  // Uppgraderingar: Extra pryl och Tur i kistor
  const perk = id => typeof perkRoll === "function" && perkRoll(id);
  let extra = false;
  if (perk("extra")) { lv.push(chRollRarity(type.w)); extra = true; }
  const lucky = new Set();
  lv = lv.map((l, i) => { if (l < 5 && perk("luck")) { lucky.add(i); return l + 1; } return l; });
  if (type.min && Math.max(...lv) < RAR_BY_ID[type.min].lvl) lv[lv.length - 1] = RAR_BY_ID[type.min].lvl;
  const luckyLv = lv.filter((l, i) => lucky.has(i));
  lv.sort((a, b) => a - b);   // bästa sist, som i spelen
  const out = [{ kind: "coins", n: chRand(...type.coins) }];
  for (let l of lv) {
    const wasLucky = luckyLv.includes(l) && (luckyLv.splice(luckyLv.indexOf(l), 1), true);
    // Finns det ingen pryl alls med den rariteten, ta närmaste lägre
    let cands = [];
    for (let k = l; k >= 0 && !cands.length; k--) cands = pool.filter(it => itemRarity(it).lvl === k);
    const fresh = cands.filter(it => !w.owned[it.id] && !taken.has(it.id));
    if (fresh.length) {
      const it = mPick(fresh); taken.add(it.id);
      out.push({ kind: "item", it, rar: itemRarity(it), lucky: wasLucky });
    } else if (cands.length) {
      const it = mPick(cands), rar = itemRarity(it);
      out.push({ kind: "item", it, rar, dupe: rar.dupe, lucky: wasLucky });
    }
  }
  if (extra && out.length > 1) out[out.length - 1].extra = true;
  return out;
}
function chApply(loot) {
  const w = getWardrobe();
  let coins = 0;
  for (const d of loot) {
    if (d.kind === "coins") coins += d.n;
    else if (d.dupe) coins += d.dupe;
    else w.owned[d.it.id] = { ts: Date.now(), paid: 0, src: "chest" };
  }
  saveWardrobe(w);
  earnCoins(coins);
}

// ---------- Kistan som bild ----------
let chUid = 0;
function chestSVG(type, cls = "") {
  const u = "ch" + (++chUid), t = type;
  const gem = t.id === "normal" ? "" : `<path d="M60 58 L53 65 L60 74 L67 65 Z" fill="${t.id === "mega" ? "#66d9e8" : "#ff6b9d"}" stroke="#fff" stroke-width="1.6"/>`;
  const spikes = t.id === "mega" ? `<path d="M30 17 L36 4 L42 15 M54 13 L60 0 L66 13 M78 15 L84 4 L90 17" fill="${t.trim}" stroke="${t.ink}" stroke-width="2.4" stroke-linejoin="round"/>` : "";
  return `<svg class="chest-svg ${cls}" viewBox="0 0 120 112" aria-hidden="true">
<defs><linearGradient id="${u}b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${t.c1}"/><stop offset="1" stop-color="${t.c2}"/></linearGradient>
<linearGradient id="${u}t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6c4"/><stop offset=".45" stop-color="${t.trim}"/><stop offset="1" stop-color="#d98a00"/></linearGradient>
<clipPath id="${u}c"><path d="M12 56 V38 Q12 16 60 16 Q108 16 108 38 V56 Z"/></clipPath></defs>
<ellipse class="chs-shadow" cx="60" cy="106" rx="46" ry="5.5" fill="rgba(0,0,0,.28)"/>
<g class="chs-light"><path d="M20 56 L-10 -30 H130 L100 56 Z" fill="url(#${u}t)" opacity=".55"/></g>
<g class="chs-body">
  <path d="M14 54 H106 V96 Q106 103 99 103 H21 Q14 103 14 96 Z" fill="url(#${u}b)" stroke="${t.ink}" stroke-width="3"/>
  <path d="M15 70 H105 M15 86 H105" stroke="${t.ink}" stroke-width="1.6" opacity=".35"/>
  <path d="M15 96 H105" stroke="rgba(0,0,0,.18)" stroke-width="6"/>
  <rect x="24" y="54" width="10" height="49" fill="url(#${u}t)" stroke="${t.ink}" stroke-width="2"/>
  <rect x="86" y="54" width="10" height="49" fill="url(#${u}t)" stroke="${t.ink}" stroke-width="2"/>
  <rect x="49" y="52" width="22" height="26" rx="5" fill="url(#${u}t)" stroke="${t.ink}" stroke-width="2.4"/>
  ${gem || `<circle cx="60" cy="63" r="3.6" fill="${t.ink}"/><path d="M58.4 64 H61.6 L62.6 71 H57.4 Z" fill="${t.ink}"/>`}
</g>
<g class="chs-lid">
  ${spikes}
  <path d="M12 56 V38 Q12 16 60 16 Q108 16 108 38 V56 Z" fill="url(#${u}b)" stroke="${t.ink}" stroke-width="3"/>
  <g clip-path="url(#${u}c)"><rect x="24" y="10" width="10" height="48" fill="url(#${u}t)"/><rect x="86" y="10" width="10" height="48" fill="url(#${u}t)"/></g>
  <path d="M24 16 V56 M34 16 V56 M86 16 V56 M96 16 V56" stroke="${t.ink}" stroke-width="2" opacity=".85"/>
  <path d="M20 37 Q24 24 60 23 Q96 24 100 37" stroke="rgba(255,255,255,.45)" stroke-width="4" fill="none" stroke-linecap="round"/>
  <rect x="9" y="49" width="102" height="9" rx="3.5" fill="url(#${u}t)" stroke="${t.ink}" stroke-width="2.4"/>
</g>
</svg>`;
}

// ---------- Startsidan: kistan med mätaren ----------
function chestHomeEl() {
  const s = chState(), p = chPending(s), prog = chProgress(s);
  const nextType = p ? chTypeOf(s.opened + 1) : chTypeOf(chEarned(s) + 1);
  const b = el("button", "ch-home" + (p ? " ready" : "") + " cht-" + nextType.id);
  b.type = "button";
  b.title = p ? `Öppna ${nextType.name.toLowerCase()} (${p} att öppna)` : `${prog}/${CHEST_COST} XP till nästa ${nextType.name.toLowerCase()}`;
  b.setAttribute("aria-label", b.title);
  const plate = el("span", "ch-plate");
  const ic = el("span", "ch-home-ic");
  ic.innerHTML = chestSVG(nextType);
  const bar = el("span", "ch-bar2");
  const fill = el("i"); fill.style.width = Math.round(100 * prog / CHEST_COST) + "%";
  const hex = el("span", "ch-hex");
  hex.innerHTML = `<svg viewBox="0 0 40 44" aria-hidden="true"><path d="M20 2 L37 11.5 V32.5 L20 42 L3 32.5 V11.5 Z" fill="#fff" stroke="#111" stroke-width="3" stroke-linejoin="round"/><path d="M20 8 L32 14.8 V29.2 L20 36 L8 29.2 V14.8 Z" fill="#3a3a3a"/><text x="20" y="26.5" text-anchor="middle" font-size="12" font-weight="900" fill="#fff" font-family="Arial,sans-serif">XP</text></svg>`;
  bar.append(fill, hex, el("span", "ch-bar-tx", `${prog}/${CHEST_COST}`));
  b.append(plate, ic, bar);
  if (p) b.append(el("span", "ch-badge", p > 9999 ? "9999+" : String(p)));
  b.onclick = () => chPending() ? chestOpen() : chestInfo();
  return b;
}
function chRefreshHome() {
  document.querySelectorAll(".ch-home").forEach(old => { if (alive(old)) old.replaceWith(chestHomeEl()); });
  const p = chPending();
  document.querySelectorAll(".ch-done-btn").forEach(b => {
    if (!p) return b.remove();
    b.querySelector(".ch-badge").textContent = p;
    b.querySelector("b").textContent = p === 1 ? "Öppna din kista!" : `Öppna kistor (${p})`;
  });
}

// ---------- Information om kistorna ----------
function chestInfo() {
  const s = chState(), prog = chProgress(s), n = chEarned(s);
  const bg = el("div", "cdlg-bg chi-bg"), box = el("div", "cdlg chi");
  const head = el("div", "chi-head"); head.innerHTML = chestSVG(chTypeOf(n + 1));
  box.append(head, el("h3", "", "Kistor 🎁"));
  box.append(el("p", "", `Allt du pluggar fyller mätaren. När du har samlat ${CHEST_COST} XP får du en kista – plugga vidare och öppna alla kistor när det passar dig.`));
  const bar = el("div", "ch-bar big"); const fill = el("i"); fill.style.width = Math.round(100 * prog / CHEST_COST) + "%"; bar.append(fill, el("span", "ch-bar-tx", `${prog}/${CHEST_COST} XP`));
  box.append(bar);
  const types = el("div", "chi-types");
  for (const t of Object.values(CHEST_TYPES)) {
    const c = el("div", "chi-type");
    const pic = el("span", "chi-pic"); pic.innerHTML = chestSVG(t);
    c.append(pic, el("b", "", t.name), el("small", "", t.id === "normal" ? `${t.rolls} prylar + mynt` : t.id === "big" ? `Var 5:e · ${t.rolls} prylar, minst en Super Rare` : `Var 20:e · ${t.rolls} prylar, minst en Epic`));
    types.append(c);
  }
  box.append(types, el("p", "muted small", "Raritet – ju sällsyntare, desto coolare:"));
  const rr = el("div", "chi-rar");
  for (const r of RARITIES) { const t = el("span", "rar-tag r-" + r.id, r.name); rr.append(t); }
  box.append(rr, el("p", "muted small", "Får du en pryl du redan har blir den till mynt. Vissa prylar finns bara i kistor."));
  const row = el("div", "cdlg-row"), ok = el("button", "btn good", "Okej!");
  row.append(ok); box.append(row); bg.append(box); document.body.append(bg);
  requestAnimationFrame(() => bg.classList.add("show"));
  const close = () => { bg.classList.remove("show"); setTimeout(() => bg.remove(), 200); };
  ok.onclick = close; bg.onclick = e => { if (e.target === bg) close(); };
}

// ---------- Ljud ----------
let chAC = null;
function chSoundOn() { return load("app.chestSound", "on") !== "off"; }
function chSnd(kind, lvl = 0) {
  if (!chSoundOn()) return;
  try { chAC = chAC || new (window.AudioContext || window.webkitAudioContext)(); if (chAC.state === "suspended") chAC.resume(); } catch { return; }
  const ac = chAC, t0 = ac.currentTime;
  const tone = (f, s, d, type = "sine", v = 0.16, f2 = 0) => {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t0 + s);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + s + d);
    g.gain.setValueAtTime(0.0001, t0 + s); g.gain.exponentialRampToValueAtTime(v, t0 + s + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t0 + s + d);
    o.connect(g).connect(ac.destination); o.start(t0 + s); o.stop(t0 + s + d + 0.05);
  };
  const noise = (s, d, v = 0.2) => {
    const buf = ac.createBuffer(1, Math.floor(ac.sampleRate * d), ac.sampleRate), ch = buf.getChannelData(0);
    for (let i = 0; i < ch.length; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / ch.length);
    const src = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter();
    f.type = "lowpass"; f.frequency.value = 1800; src.buffer = buf; g.gain.value = v;
    src.connect(f).connect(g).connect(ac.destination); src.start(t0 + s);
  };
  if (kind === "drop") { tone(140, 0, 0.25, "triangle", 0.3, 55); noise(0, 0.12, 0.15); }
  if (kind === "thud") { tone(110 + lvl * 20, 0, 0.16, "triangle", 0.26, 60); noise(0, 0.06, 0.1); }
  if (kind === "open") { noise(0, 0.5, 0.25); tone(180, 0, 0.45, "sawtooth", 0.08, 1200); tone(523, 0.28, 0.3, "triangle", 0.14); tone(659, 0.36, 0.3, "triangle", 0.14); tone(784, 0.44, 0.5, "triangle", 0.14); }
  if (kind === "out") tone(420, 0, 0.14, "sine", 0.12, 880);
  if (kind === "coin") { tone(988, 0, 0.08, "square", 0.06); tone(1319, 0.07, 0.3, "square", 0.06); }
  if (kind === "tease") { for (let i = 0; i < 5; i++) tone(200 + i * 60 + lvl * 40, i * 0.11, 0.1, "triangle", 0.12); }
  if (kind === "reveal") {
    const scale = [523, 659, 784, 1047, 1319, 1568, 2093];
    for (let i = 0; i <= lvl + 1; i++) tone(scale[i], i * 0.07, 0.35, "triangle", 0.13);
    if (lvl >= 4) { tone(523, 0.45, 1.1, "sawtooth", 0.05); tone(659, 0.45, 1.1, "sawtooth", 0.05); tone(784, 0.45, 1.1, "sawtooth", 0.05); }
    if (lvl >= 5) { tone(1047, 0.45, 1.3, "triangle", 0.1); noise(0.45, 0.6, 0.08); }
  }
}

// ---------- Kort för en sak ur kistan ----------
function chCard(d) {
  const r = d.kind === "coins" ? null : d.rar;
  const card = el("div", "ch-card" + (r ? " r-" + r.id : " r-coins"));
  const inner = el("div", "ch-card-in");
  const back = el("div", "ch-face ch-back"); back.append(el("span", "ch-q", "?"));
  const front = el("div", "ch-face ch-front");
  front.append(el("span", "ch-rays"));
  if (d.kind === "coins") {
    front.append(el("span", "ch-coin-big", "🪙"), el("b", "ch-name", `+${d.n} mynt`), el("span", "ch-rar", "Mynt"));
  } else {
    const pic = el("span", "ch-pic"); pic.append(itemIcon(d.it));
    front.append(pic, el("b", "ch-name", d.it.name), el("span", "ch-rar", r.name));
    front.append(el("span", "ch-tag" + (d.dupe ? " dupe" : ""), d.dupe ? `Dubblett → +${d.dupe} 🪙` : "NY!"));
    front.append(el("small", "ch-slot", SLOTS.find(s => s.id === d.it.slot)?.name || ""));
    if (d.lucky || d.extra) front.append(el("span", "ch-perk", d.lucky ? "TUR! +1 raritet" : "EXTRA PRYL!"));
  }
  inner.append(back, front);
  card.append(inner);
  return card;
}

// ---------- Öppna! ----------
let chBusy = false;
function chestOpen() {
  if (chBusy || document.querySelector(".chest-bg")) return;
  const s = chState();
  if (chPending(s) <= 0) return chestInfo();
  const type = chTypeOf(s.opened + 1);
  const loot = chRoll(type);
  // Sparas direkt – stänger du appen mitt i animationen har du ändå fått allt
  chApply(loot);
  s.opened++; chSave(s);
  chBusy = true;
  chShow(type, loot).finally(() => { chBusy = false; chRefreshHome(); if (typeof refreshMascotBits === "function") refreshMascotBits(); });
}
const chSleep = ms => new Promise(r => setTimeout(r, animOn() ? ms : Math.min(ms, 60)));

async function chShow(type, loot) {
  const anim = animOn();
  const best = loot.reduce((m, d) => d.kind === "item" ? Math.max(m, d.rar.lvl) : m, 0);
  const bg = el("div", "chest-bg cht-" + type.id);
  bg.style.setProperty("--best", RARITIES[best].c1);
  bg.append(el("div", "ch-rays-bg"));
  const top = el("div", "ch-top");
  top.append(el("b", "ch-title", type.name), el("span", "ch-sub", `${loot.length} saker inuti`));
  const snd = el("button", "ch-snd", chSoundOn() ? "🔊" : "🔇"); snd.type = "button"; snd.title = "Ljud på/av";
  snd.onclick = e => { e.stopPropagation(); save("app.chestSound", chSoundOn() ? "off" : "on"); snd.textContent = chSoundOn() ? "🔊" : "🔇"; };
  const skip = el("button", "ch-skip", "Hoppa över ⏭"); skip.type = "button";
  const stage = el("div", "ch-stage");
  const chest = el("div", "ch-chest"); chest.innerHTML = chestSVG(type);
  const count = el("span", "ch-count", String(loot.length));
  chest.append(count);
  stage.append(chest);
  const hint = el("div", "ch-hint", "Tryck för att öppna!");
  bg.append(top, snd, stage, hint, skip);
  document.body.append(bg);
  requestAnimationFrame(() => bg.classList.add("show"));

  let tapRes = null, skipped = false;
  const tap = () => new Promise(r => { tapRes = r; });
  bg.addEventListener("click", e => {
    if (e.target.closest(".ch-snd, .ch-skip, .ch-sum")) return;
    const f = tapRes; tapRes = null; f?.();
  });
  skip.onclick = e => { e.stopPropagation(); skipped = true; const f = tapRes; tapRes = null; f?.(); };
  const esc = e => { if (e.key === "Escape") skip.click(); else if (e.key === " " || e.key === "Enter") { e.preventDefault(); const f = tapRes; tapRes = null; f?.(); } };
  document.addEventListener("keydown", esc);

  try {
    chSnd("drop");
    await chSleep(450);
    // 1) Tryck – kistan skakar och lyser i färgen på det bästa som finns inuti
    if (!skipped) await tap();
    if (!skipped) {
      hint.textContent = "";
      chest.classList.add("shake");
      for (let i = 0; i < 3; i++) { chSnd("thud", i); await chSleep(230); }
      chest.classList.remove("shake");
      // 2) Locket flyger av
      chest.classList.add("open");
      bg.classList.add("flash");
      chSnd("open");
      if (anim) burst(chest, ["✨", "⭐", "💫"], 14);
      await chSleep(650);
      bg.classList.remove("flash");
    }
    // 3) Sakerna kommer ut en i taget
    let left = loot.length;
    for (const d of loot) {
      if (skipped) break;
      const card = chCard(d);
      stage.append(card);
      left--; count.textContent = String(left); count.classList.toggle("zero", left === 0);
      chSnd("out");
      await chSleep(380);
      if (d.kind === "coins") {
        card.classList.add("flip"); chSnd("coin");
        hint.textContent = "Tryck för nästa";
      } else {
        hint.textContent = "Tryck för att vända";
        if (!skipped) await tap();
        if (skipped) { card.remove(); break; }
        // Spänning: ju bättre, desto längre skakar kortet
        if (d.rar.lvl >= 3) {
          card.classList.add("tease"); chSnd("tease", d.rar.lvl); hint.textContent = "…";
          bg.style.setProperty("--best", d.rar.c1); bg.classList.add("hype");
          await chSleep(450 + (d.rar.lvl - 3) * 280);
          card.classList.remove("tease");
        }
        card.classList.add("flip");
        chSnd("reveal", d.rar.lvl);
        if (d.rar.lvl >= 4) {
          bg.classList.add("flash-r");
          if (anim) burst(card, d.rar.lvl === 5 ? ["⭐", "🌟", "✨", "👑", "💛"] : ["✨", "💖", "⭐", "💫"], 22);
          setTimeout(() => bg.classList.remove("flash-r"), 700);
        } else if (d.rar.lvl >= 2 && anim) burst(card, ["✨", "⭐"], 8);
        hint.textContent = left ? "Tryck för nästa" : "Tryck för att se allt";
      }
      if (!skipped) await tap();
      bg.classList.remove("hype");
      card.classList.add("away");
      setTimeout(() => card.remove(), 400);
    }
    // 4) Sammanfattning
    chest.classList.add("gone");
    hint.textContent = "";
    await chSleep(200);
    chSummary(bg, type, loot);
  } finally {
    document.removeEventListener("keydown", esc);
  }
}

function chSummary(bg, type, loot) {
  bg.querySelector(".ch-skip")?.remove();
  bg.querySelectorAll(".ch-card").forEach(c => c.remove());
  bg.classList.remove("hype");
  const sum = el("div", "ch-sum");
  sum.append(el("h2", "", "Du fick:"));
  const grid = el("div", "ch-sum-grid");
  let coins = 0;
  for (const [i, d] of loot.entries()) {
    const c = el("div", "ch-mini " + (d.kind === "coins" ? "r-coins" : "r-" + d.rar.id));
    c.style.setProperty("--i", i);
    if (d.kind === "coins") { coins += d.n; c.append(el("span", "ch-mini-coin", "🪙"), el("b", "", `+${d.n}`), el("small", "", "Mynt")); }
    else {
      if (d.dupe) coins += d.dupe;
      c.append(itemIcon(d.it), el("b", "", d.it.name), el("small", "", d.dupe ? `+${d.dupe} 🪙` : d.rar.name));
      if (!d.dupe) c.append(el("span", "ch-mini-new", "NY"));
    }
    grid.append(c);
  }
  sum.append(grid, el("p", "ch-sum-coins", `🪙 +${coins} mynt totalt`));
  const row = el("div", "ch-sum-row");
  const newItems = loot.filter(d => d.kind === "item" && !d.dupe).sort((a, b) => b.rar.lvl - a.rar.lvl);
  if (newItems.length) {
    const top = newItems[0].it;
    const wear = el("button", "btn ch-wear", `👕 Ta på ${top.name}`);
    wear.onclick = () => { equipItem(top.id, true); wear.textContent = "✓ På!"; wear.disabled = true; toast(`${mascotName()} har på sig ${top.name} 🦉`); };
    row.append(wear);
  }
  const p = chPending();
  if (p) {
    const next = el("button", "btn good", `🎁 Öppna nästa (${p})`);
    next.onclick = () => { chClose(bg); setTimeout(chestOpen, 260); };
    row.append(next);
  }
  const done = el("button", "btn " + (p ? "secondary" : "good"), "Klar");
  done.onclick = () => chClose(bg);
  row.append(done);
  sum.append(row);
  bg.append(sum);
}
function chClose(bg) {
  bg.classList.remove("show"); bg.classList.add("closing");
  setTimeout(() => bg.remove(), 260);
  chRefreshHome();
  if (typeof refreshMascotBits === "function") refreshMascotBits();
}

// ---------- Kopplingar ----------
// Maskotens popupar väntar tills kistan är stängd
(function chHookMascot() {
  if (typeof pumpMascot !== "function") return;
  const real = pumpMascot;
  pumpMascot = function (...a) {
    if (document.querySelector(".chest-bg")) { setTimeout(() => pumpMascot(), 1200); return; }
    return real(...a);
  };
})();
// "Öppna kista"-knapp på klart-skärmarna efter en övning eller lektion
(function chHookViews() {
  const prev = typeof klViewChange === "function" ? klViewChange : null;
  window.klViewChange = function (name) {
    if (prev) prev(name);
    if (name !== "done" && name !== "adv-done") return;
    setTimeout(() => {
      if (currentView !== name || !chPending() || view.querySelector(".ch-done-btn")) return;
      const p = chPending();
      const b = el("button", "ch-done-btn");
      b.type = "button";
      const ic = el("span", "ch-home-ic"); ic.innerHTML = chestSVG(chTypeOf(chState().opened + 1)); ic.append(el("span", "ch-badge", String(p)));
      b.append(ic, el("b", "", p === 1 ? "Öppna din kista!" : `Öppna kistor (${p})`));
      b.onclick = () => chestOpen();
      const spot = name === "done" ? view.querySelector(".done .row") : view.querySelector(".adv-footer");
      if (spot) spot.before(b);
    }, 60);
  };
})();
// Startsidan ritades innan den här filen laddades – rita om maskotkortet så att kistan kommer med
if (typeof currentView !== "undefined" && currentView === "home" && typeof renderHomeMascot === "function") renderHomeMascot();
