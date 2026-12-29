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
  { id: "legendary", name: "Legendary", c1: "#ffe46b", c2: "#f07800", glow: "#fff3b0", dupe: 180 },
  // Över Legendary: finns inte i kistor – bara genom att byta 5 Legendary mot 1 (cosmic.js)
  { id: "cosmic", name: "Kosmisk", c1: "#b197fc", c2: "#1b0a3d", glow: "#e5dbff", dupe: 400, noChest: true }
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

// En drakvinge (vänster; den högra speglas). Flaxar runt axeln.
function dragonWing(cls, tr) {
  return `<g class="${cls}"><g ${tr}><path d="M76 138 L42 90 L4 82 Q14 100 2 114 Q20 116 8 134 Q26 134 18 154 Q36 148 38 168 Q54 158 68 158 Z" fill="url(#dw{U})" stroke="#fcc419" stroke-width="2.4" stroke-linejoin="round"/><path d="M76 138 L42 90 L4 82 M42 90 L2 114 M42 90 L8 134 M42 90 L18 154 M50 108 L38 168" stroke="#fcc419" stroke-width="2.2" fill="none" stroke-linecap="round" opacity=".9"/><path d="M42 90 L36 80 L46 86 Z" fill="#fff3bf"/><circle class="m-ember" cx="20" cy="150" r="2.2" fill="#ffa94d"/><circle class="m-ember e2" cx="10" cy="124" r="1.8" fill="#ffd43b"/></g></g>`;
}

// ---------- Nya prylar som bara finns i kistor ----------
const CHEST_ITEMS = [
  // Rare
  { id: "hat-cowboy", slot: "head", name: "Cowboyhatt", rarity: "rare",
    svg: `<path d="M34 38 Q40 50 100 50 Q160 50 166 38 Q150 44 100 44 Q50 44 34 38 Z" fill="#7a4a1e"/><path d="M70 42 Q66 6 84 4 Q100 12 116 4 Q134 6 130 42 Z" fill="#a0652e" stroke="#6b3f17" stroke-width="2"/><path d="M71 30 Q100 36 129 30 L130 38 Q100 44 70 38 Z" fill="#3b2414"/><circle cx="100" cy="35" r="4" fill="#fcc419"/><path d="M86 10 Q100 16 114 10" stroke="#6b3f17" stroke-width="2" fill="none"/>` },
  { id: "face-ski", slot: "face", name: "Skidglasögon", covers: true, rarity: "rare",
    svg: `<defs><linearGradient id="ski{U}" x1="0" x2="1"><stop offset="0" stop-color="#ff922b"/><stop offset=".5" stop-color="#f06595"/><stop offset="1" stop-color="#845ef7"/></linearGradient></defs><path d="M50 80 H150" stroke="#212529" stroke-width="7" stroke-linecap="round"/><rect x="56" y="64" width="88" height="34" rx="16" fill="#343a40"/><rect x="61" y="68" width="78" height="26" rx="12" fill="url(#ski{U})"/><path d="M70 74 Q80 70 92 72" stroke="#fff" stroke-width="3" opacity=".6" stroke-linecap="round" fill="none"/><path d="M94 94 Q100 88 106 94" fill="#343a40"/>` },
  { id: "body-hoodie", slot: "body", name: "Hoodie", sleeve: "#7950f2", cuff: "#5f3dc4", rarity: "rare",
    svg: `<path d="${SHIRT}" fill="#7950f2"/><path d="M60 134 Q100 116 140 134 Q132 148 100 150 Q68 148 60 134 Z" fill="#5f3dc4"/><path d="M92 143 L90 160 M108 143 L110 160" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/><path d="M80 154 H120 L124 166 Q112 172 100 167 Q88 172 76 166 Z" fill="#6741d9"/><path d="M92 143 L90 160 M108 143 L110 160" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/><circle cx="90" cy="161" r="2.6" fill="#fff"/><circle cx="110" cy="161" r="2.6" fill="#fff"/>` },
  { id: "hand-paella", slot: "hand", name: "Paellapanna", rarity: "rare",
    svg: `<g transform="translate(2 -11)"><path d="M146 190 L136 198" stroke="#212529" stroke-width="5" stroke-linecap="round"/><ellipse cx="164" cy="180" rx="26" ry="12" fill="#212529"/><ellipse cx="164" cy="178" rx="22" ry="9" fill="#f4b400"/><path d="M150 176 l6 2 M168 173 l7 3 M160 182 l5 -2" stroke="#e03131" stroke-width="2.6" stroke-linecap="round"/><path d="M174 180 q4 -6 8 0" stroke="#ff8787" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M154 172 q4 -5 8 0" stroke="#ff8787" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M178 172 l6 -4 l2 6 z" fill="#fff3bf" stroke="#fab005" stroke-width="1.2"/><circle cx="166" cy="184" r="1.6" fill="#2f9e44"/><circle cx="158" cy="179" r="1.6" fill="#2f9e44"/></g>` },

  // Super rare
  { id: "hat-propeller", slot: "head", name: "Propellerkeps", rarity: "super",
    svg: `<clipPath id="pc{U}"><path d="M60 44 Q60 4 100 4 Q140 4 140 44 Z"/></clipPath><g clip-path="url(#pc{U})"><rect x="56" y="0" width="22" height="48" fill="#e03131"/><rect x="78" y="0" width="22" height="48" fill="#fcc419"/><rect x="100" y="0" width="22" height="48" fill="#1c7ed6"/><rect x="122" y="0" width="22" height="48" fill="#2f9e44"/></g><path d="M58 44 Q100 36 142 44 L142 48 Q100 42 58 48 Z" fill="#495057"/><path d="M100 4 V-10" stroke="#495057" stroke-width="3"/><g class="m-prop"><ellipse cx="86" cy="-12" rx="15" ry="4" fill="#e03131"/><ellipse cx="114" cy="-12" rx="15" ry="4" fill="#1c7ed6"/></g><circle cx="100" cy="-12" r="3.5" fill="#212529"/>` },
  { id: "face-gold", slot: "face", name: "Guldbrillor", covers: true, rarity: "super",
    svg: `<defs><linearGradient id="gl{U}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5c3a10"/><stop offset="1" stop-color="#b8741a"/></linearGradient></defs><path d="M60 72 Q60 66 70 66 H90 Q97 66 95 76 Q92 96 77 96 Q62 96 60 80 Z" fill="url(#gl{U})" stroke="#f5b700" stroke-width="3.4"/><path d="M140 72 Q140 66 130 66 H110 Q103 66 105 76 Q108 96 123 96 Q138 96 140 80 Z" fill="url(#gl{U})" stroke="#f5b700" stroke-width="3.4"/><path d="M95 70 Q100 66 105 70 M60 72 L49 70 M140 72 L151 70" stroke="#f5b700" stroke-width="3.4" fill="none"/><path d="M67 74 L76 71 M112 74 L121 71" stroke="#fff" stroke-width="3" opacity=".5" stroke-linecap="round"/>` },
  { id: "body-tux", slot: "body", name: "Smoking", sleeve: "#212529", cuff: "#495057", rarity: "super",
    svg: `<path d="${SHIRT}" fill="#212529"/><path d="M84 120 L100 172 L116 120 Z" fill="#fff"/><path d="M83 120 L97 158 L76 140 Z M117 120 L103 158 L124 140 Z" fill="#343a40"/><path d="M100 136 L88 130 L88 142 Z M100 136 L112 130 L112 142 Z" fill="#111"/><circle cx="100" cy="136" r="3" fill="#111"/><circle cx="100" cy="149" r="2" fill="#212529"/><circle cx="100" cy="160" r="2" fill="#212529"/><path d="M122 150 h10" stroke="#fff" stroke-width="3"/>` },
  { id: "hand-torch", slot: "hand", name: "Fackla", rarity: "super",
    svg: `<path d="M146 190 L164 148" stroke="#7a4a1e" stroke-width="7" stroke-linecap="round"/><path d="M158 150 L172 146 L170 138 L156 142 Z" fill="#495057"/><g class="m-flame"><path d="M164 141 Q150 128 160 110 Q162 122 168 120 Q166 108 176 100 Q174 116 182 124 Q184 140 164 141 Z" fill="#ff6b00"/><path d="M166 138 Q158 130 164 120 Q166 128 170 127 Q170 118 176 114 Q176 126 179 130 Q178 140 166 138 Z" fill="#ffd43b"/></g>` },

  // Epic
  { id: "hat-wizard", slot: "head", name: "Trollkarlshatt", rarity: "epic",
    svg: `<ellipse cx="100" cy="40" rx="58" ry="9" fill="#5f3dc4"/><path d="M66 40 Q84 12 92 -12 Q98 -30 124 -26 Q108 -18 110 2 Q118 24 134 40 Z" fill="#7048e8" stroke="#5f3dc4" stroke-width="2" stroke-linejoin="round"/><path d="M70 34 Q100 40 130 34 L132 40 Q100 46 68 40 Z" fill="#fcc419"/><path class="m-tw" d="${mStar(90, 16, 6)}" fill="#ffd43b"/><path class="m-tw" d="${mStar(112, 6, 4.5)}" fill="#fff3bf"/><path class="m-tw" d="${mStar(104, 26, 3.5)}" fill="#ffd43b"/><path d="M100 0 a4 4 0 1 0 6 6 a5 5 0 0 1 -6 -6 z" fill="#fff3bf"/>` },
  { id: "face-cyber", slot: "face", name: "Cybervisir", covers: true, rarity: "epic",
    svg: `<defs><clipPath id="cv{U}"><path d="M56 70 Q100 60 144 70 L140 92 Q100 100 60 92 Z"/></clipPath></defs><path d="M56 70 Q100 60 144 70 L140 92 Q100 100 60 92 Z" fill="#071a2b" stroke="#22d3ee" stroke-width="3"/><g clip-path="url(#cv{U})"><path d="M56 76 H144 M56 82 H144 M56 88 H144" stroke="#22d3ee" stroke-width="1" opacity=".35"/><rect class="m-scan" x="56" y="62" width="14" height="40" fill="#67e8f9" opacity=".55"/></g><path d="M55 74 L49 72 M145 74 L151 72" stroke="#22d3ee" stroke-width="3"/><circle cx="78" cy="81" r="4" fill="#67e8f9"/><circle cx="122" cy="81" r="4" fill="#67e8f9"/>` },
  { id: "body-armor", slot: "body", name: "Riddarrustning", sleeve: "#adb5bd", cuff: "#495057", rarity: "epic",
    svg: `<defs><linearGradient id="ar{U}" x1="0" x2="1"><stop offset="0" stop-color="#868e96"/><stop offset=".45" stop-color="#f1f3f5"/><stop offset="1" stop-color="#868e96"/></linearGradient></defs><path d="${SHIRT}" fill="url(#ar{U})" stroke="#495057" stroke-width="2"/><path d="M100 120 V172" stroke="#495057" stroke-width="2"/><path d="M56 146 Q100 156 144 146 M53 160 Q100 172 147 160" stroke="#495057" stroke-width="2" fill="none"/><path d="M87 132 H113 V148 Q113 160 100 166 Q87 160 87 148 Z" fill="#c92a2a" stroke="#fcc419" stroke-width="2.4"/><path d="M100 136 V160 M91 145 H109" stroke="#fcc419" stroke-width="3"/>` },
  { id: "hand-trophy", slot: "hand", name: "Pokal", rarity: "epic",
    svg: `<path d="M144 190 L152 176" stroke="#868e96" stroke-width="5" stroke-linecap="round"/><rect x="146" y="176" width="28" height="7" rx="2" fill="#7a4a1e"/><rect x="154" y="166" width="12" height="11" fill="#f59f00"/><path d="M146 128 H174 Q174 160 160 166 Q146 160 146 128 Z" fill="#fcc419" stroke="#e67700" stroke-width="2.4"/><path d="M146 134 Q134 136 138 148 Q142 154 150 152 M174 134 Q186 136 182 148 Q178 154 170 152" stroke="#e67700" stroke-width="3" fill="none"/><path d="M152 134 Q152 150 158 158" stroke="#fff3bf" stroke-width="3" fill="none" stroke-linecap="round"/><path class="m-tw" d="${mStar(160, 142, 5)}" fill="#fff"/>` },

  // Mythic
  { id: "hat-fire", slot: "head", name: "Eldkrona", rarity: "mythic",
    svg: `<g class="m-flame"><path d="M62 44 Q52 20 66 2 Q68 18 78 22 Q74 0 92 -18 Q90 6 100 12 Q104 -8 120 -16 Q114 6 124 18 Q132 8 136 0 Q150 22 138 44 Z" fill="#ff3d00"/><path d="M70 44 Q64 28 72 16 Q76 28 84 30 Q84 12 96 2 Q96 20 104 24 Q108 10 118 4 Q116 22 124 28 Q130 22 132 16 Q140 30 130 44 Z" fill="#ff9800"/><path d="M80 44 Q78 34 84 28 Q88 36 94 36 Q96 24 104 18 Q104 32 112 34 Q118 30 120 26 Q124 36 120 44 Z" fill="#ffe066"/></g><path d="M62 44 Q100 36 138 44 L138 48 Q100 42 62 48 Z" fill="#c92a2a"/>` },
  { id: "face-laser", slot: "face", name: "Laserögon", covers: true, rarity: "mythic",
    svg: `<g class="m-flick"><path d="M70 86 L40 116 M130 86 L160 116" stroke="#ff1744" stroke-width="9" opacity=".35" stroke-linecap="round"/><path d="M72 84 L40 116 M128 84 L160 116" stroke="#ff5252" stroke-width="4" stroke-linecap="round"/><path d="M72 84 L40 116 M128 84 L160 116" stroke="#fff" stroke-width="1.5" stroke-linecap="round"/></g><circle cx="78" cy="81" r="13" fill="#ff1744" opacity=".35"/><circle cx="122" cy="81" r="13" fill="#ff1744" opacity=".35"/><circle cx="78" cy="81" r="7" fill="#ff5252"/><circle cx="122" cy="81" r="7" fill="#ff5252"/><circle cx="76" cy="79" r="2.4" fill="#fff"/><circle cx="120" cy="79" r="2.4" fill="#fff"/>` },
  { id: "body-wings", slot: "body", name: "Änglavingar", rarity: "mythic", view: "-8 56 216 120",
    back: `<g transform="translate(0 -26)"><g class="m-flap-l"><path d="M72 140 Q30 92 2 108 Q8 126 26 130 Q4 136 8 152 Q26 156 38 150 Q18 162 26 176 Q48 176 66 160 Z" fill="#fff" stroke="#a5d8ff" stroke-width="2.4"/><path d="M60 146 Q36 124 16 118 M58 152 Q34 146 18 146 M60 158 Q42 162 30 168" stroke="#d0ebff" stroke-width="2" fill="none"/></g><g class="m-flap-r"><path d="M128 140 Q170 92 198 108 Q192 126 174 130 Q196 136 192 152 Q174 156 162 150 Q182 162 174 176 Q152 176 134 160 Z" fill="#fff" stroke="#a5d8ff" stroke-width="2.4"/><path d="M140 146 Q164 124 184 118 M142 152 Q166 146 182 146 M140 158 Q158 162 170 168" stroke="#d0ebff" stroke-width="2" fill="none"/></g></g>`,
    svg: `<path d="M70 134 Q100 146 130 134" stroke="#a5d8ff" stroke-width="3" fill="none" stroke-linecap="round" opacity=".8"/>` },
  { id: "hand-saber", slot: "hand", name: "Ljussvärd", rarity: "mythic",
    svg: `<g class="m-flick"><path d="M158 166 L188 104" stroke="#f783ac" stroke-width="13" opacity=".3" stroke-linecap="round"/><path d="M158 166 L188 104" stroke="#f06595" stroke-width="7" stroke-linecap="round"/><path d="M158 166 L188 104" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/></g><path d="M144 192 L158 164" stroke="#495057" stroke-width="8" stroke-linecap="round"/><path d="M146 188 L150 180 M150 182 L154 174" stroke="#adb5bd" stroke-width="2"/><path d="M152 168 L164 172" stroke="#868e96" stroke-width="4" stroke-linecap="round"/>` },

  // Legendary
  { id: "hat-diamond", slot: "head", name: "Diamantkrona", rarity: "legendary",
    svg: `<defs><linearGradient id="dc{U}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3bf"/><stop offset=".5" stop-color="#fcc419"/><stop offset="1" stop-color="#e67700"/></linearGradient></defs><ellipse class="m-glow" cx="100" cy="18" rx="50" ry="30" fill="#fff3bf" opacity=".4"/><path d="M62 44 L58 4 L78 22 L88 -6 L100 14 L112 -6 L122 22 L142 4 L138 44 Z" fill="url(#dc{U})" stroke="#c96a00" stroke-width="2.5" stroke-linejoin="round"/><path d="M100 26 L92 34 L100 42 L108 34 Z" fill="#66d9e8" stroke="#fff" stroke-width="1.5"/><path d="M76 30 L71 35 L76 40 L81 35 Z M124 30 L119 35 L124 40 L129 35 Z" fill="#da77f2" stroke="#fff" stroke-width="1.2"/><circle cx="58" cy="4" r="4.5" fill="#99e9f2"/><circle cx="88" cy="-6" r="4.5" fill="#99e9f2"/><circle cx="112" cy="-6" r="4.5" fill="#99e9f2"/><circle cx="142" cy="4" r="4.5" fill="#99e9f2"/><path class="m-tw" d="${mStar(70, -14, 6)}" fill="#fff"/><path class="m-tw" d="${mStar(134, -18, 5)}" fill="#fff"/>` },
  { id: "body-jetpack", slot: "body", name: "Jetpack", rarity: "legendary", view: "10 92 180 120",
    back: `<g transform="matrix(1.18 0 0 1 -18 -26)"><rect x="36" y="126" width="26" height="60" rx="11" fill="#ced4da" stroke="#495057" stroke-width="2.5"/><rect x="138" y="126" width="26" height="60" rx="11" fill="#ced4da" stroke="#495057" stroke-width="2.5"/><rect x="36" y="126" width="26" height="15" rx="7.5" fill="#e03131"/><rect x="138" y="126" width="26" height="15" rx="7.5" fill="#e03131"/><path d="M41 150 V176 M143 150 V176" stroke="#fff" stroke-width="3" opacity=".6" stroke-linecap="round"/><path d="M41 186 L57 186 L53 196 L45 196 Z M143 186 L159 186 L155 196 L147 196 Z" fill="#495057"/><g class="m-jet"><path d="M44 196 Q49 224 49 232 Q53 222 54 196 Z M146 196 Q151 224 151 232 Q155 222 156 196 Z" fill="#ff6b00"/><path d="M46 196 Q49 214 49 220 Q51 212 52 196 Z M148 196 Q151 214 151 220 Q153 212 154 196 Z" fill="#ffe066"/></g></g>`,
    svg: `<path d="M70 126 Q84 146 92 156 M130 126 Q116 146 108 156" stroke="#343a40" stroke-width="5" fill="none"/><rect x="90" y="150" width="20" height="12" rx="3" fill="#fcc419" stroke="#495057" stroke-width="2"/>` },
  { id: "face-dragon", slot: "face", name: "Drakögon", covers: true, rarity: "legendary",
    svg: `<defs><radialGradient id="de{U}" cx=".5" cy=".5" r=".55"><stop offset="0" stop-color="#fffbe0"/><stop offset=".4" stop-color="#ffc21a"/><stop offset="1" stop-color="#d9480f"/></radialGradient></defs><circle class="m-glow" cx="78" cy="81" r="19" fill="#ff922b" opacity=".5"/><circle class="m-glow" cx="122" cy="81" r="19" fill="#ff922b" opacity=".5"/><path d="M58 70 Q70 62 92 70 M108 70 Q130 62 142 70" stroke="#7a2a00" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M56 68 L50 60 L62 64 Z M144 68 L150 60 L138 64 Z" fill="#c92a2a"/><circle cx="78" cy="81" r="12" fill="url(#de{U})" stroke="#7a2a00" stroke-width="2.2"/><circle cx="122" cy="81" r="12" fill="url(#de{U})" stroke="#7a2a00" stroke-width="2.2"/><path class="m-slit" d="M78 70 Q82.5 81 78 92 Q73.5 81 78 70 Z" fill="#1a0800"/><path class="m-slit" d="M122 70 Q126.5 81 122 92 Q117.5 81 122 70 Z" fill="#1a0800"/><circle cx="73.5" cy="76.5" r="2.3" fill="#fff"/><circle cx="117.5" cy="76.5" r="2.3" fill="#fff"/><g class="m-smoke"><circle cx="54" cy="70" r="3.5" fill="#ced4da" opacity=".55"/><circle cx="50" cy="62" r="4.5" fill="#ced4da" opacity=".4"/><circle cx="146" cy="70" r="3.5" fill="#ced4da" opacity=".55"/><circle cx="150" cy="62" r="4.5" fill="#ced4da" opacity=".4"/></g>` },
  { id: "body-dragon", slot: "body", name: "Drakvingar", rarity: "legendary", view: "-12 48 224 124",
    back: `<g transform="translate(0 -18)"><defs><linearGradient id="dw{U}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e03131"/><stop offset=".6" stop-color="#862e9c"/><stop offset="1" stop-color="#3b0a45"/></linearGradient></defs>${dragonWing("m-dflap-l", "")}${dragonWing("m-dflap-r", 'transform="matrix(-1 0 0 1 200 0)"')}</g>`,
    svg: `<path d="M68 134 Q100 150 132 134" stroke="#7a1010" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M68 134 Q100 150 132 134" stroke="#fcc419" stroke-width="2" fill="none" stroke-dasharray="4 4" stroke-linecap="round"/><path d="M100 138 L92 146 L100 158 L108 146 Z" fill="#e03131" stroke="#fcc419" stroke-width="2"/><path class="m-tw" d="${mStar(100, 147, 3.5)}" fill="#fff"/>` },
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
  normal: { id: "normal", name: "Kista", rolls: 2, perk: .07, coins: [12, 25], w: [46, 28, 15, 7, 3, 1], c1: "#c97a34", c2: "#8a4b17", trim: "#fcc419", ink: "#4a2508" },
  big: { id: "big", name: "Stor kista", rolls: 4, perk: .2, coins: [35, 60], w: [28, 30, 22, 12, 6, 2], min: "super", c1: "#8f63ff", c2: "#5a2fd6", trim: "#ffd43b", ink: "#2b1470" },
  mega: { id: "mega", name: "Megakista", rolls: 6, perk: .5, coins: [90, 140], w: [12, 24, 28, 20, 11, 5], min: "epic", c1: "#ff4d5e", c2: "#b5122b", trim: "#ffd43b", ink: "#5c0614" }
};
function chTypeOf(n) { return n % 20 === 0 ? CHEST_TYPES.mega : n % 5 === 0 ? CHEST_TYPES.big : CHEST_TYPES.normal; }

// ---------- Sparat ----------
function chState() {
  const s = load("app.chests", null);
  if (s && typeof s === "object") return { xp: Number(s.xp) || 0, frac: Math.min(.999, Math.max(0, Number(s.frac) || 0)), opened: Number(s.opened) || 0, bonus: (Array.isArray(s.bonus) ? s.bonus : []).filter(t => CHEST_TYPES[t]) };
  // Första gången: en välkomstkista direkt
  const st = { xp: CHEST_COST, opened: 0, bonus: [] };
  save("app.chests", st);
  return st;
}
function chSave(s) { save("app.chests", { xp: s.xp, frac: s.frac || 0, opened: s.opened, bonus: s.bonus || [] }); }
// Extra kistor (t.ex. från Veckoligan) öppnas först, med sin egen sort: bonus = ["mega", "big", "normal" …]
function chAddBonus(types) { const s = chState(); s.bonus = [...(s.bonus || []), ...types.filter(t => CHEST_TYPES[t])]; chSave(s); chRefreshHome(); }
function chNextType(s = chState()) { return s.bonus?.length ? CHEST_TYPES[s.bonus[0]] : chTypeOf(s.opened + 1); }
function chEarned(s = chState()) { return Math.floor(s.xp / CHEST_COST); }
function chPending(s = chState()) { return Math.max(0, chEarned(s) - s.opened) + (s.bonus?.length || 0); }
function chProgress(s = chState()) { return s.xp - chEarned(s) * CHEST_COST; }
// Svarta hålet: en kista kostar 90 XP. Mätaren räknas internt i hundradelar av en kista,
// men visas i riktiga XP (t.ex. 45/90) så att man ser att kraften fungerar.
function chBH() { return typeof cosOn === "function" && cosOn("cos-blackhole"); }
function chCost() { return chBH() ? 90 : CHEST_COST; }
function chReal(prog, frac = 0) { return Math.min(chCost() - 1, Math.round((prog + frac) * chCost() / CHEST_COST)); }
function chTxt(prog, frac = 0) { return `${chReal(prog, frac)}/${chCost()}`; }

// Byter man prylar (t.ex. tar på Svarta hålet) ritas kistan och mätaren om
(function chHookWardrobe() {
  if (typeof saveWardrobe !== "function") return;
  const real = saveWardrobe;
  let t = 0;
  saveWardrobe = function (w) { const r = real(w); clearTimeout(t); t = setTimeout(() => { try { chRefreshHome(); } catch { /* inget */ } }, 50); return r; };
})();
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
  // Uppgraderingen Snabbare kistor och Svarta hålet (90 XP per kista). Resten sparas så att även 1 XP i taget räknas.
  const units = n * (1 + (typeof perkVal === "function" ? perkVal("chestxp") : 0) / 100) * (CHEST_COST / chCost()) + (s.frac || 0);
  const whole = Math.floor(units + 1e-9);
  s.xp += whole;
  s.frac = Math.max(0, units - whole);
  chSave(s);
  const got = chEarned(s) - before;
  // Syns kistbubblan räknas siffran upp där (med ljud) – annars, t.ex. i en övning, kommer en liten popup
  if (got > 0 && !(typeof chFabShowable === "function" && chFabShowable() && chFab)) chPopNew(chTypeOf(before + got), got);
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
  if (type.id === "mega" && typeof cosOn === "function" && cosOn("cos-galaxy")) lv.push(chRollRarity(type.w));   // Galaxmanteln
  const lucky = new Set();
  const whale = typeof cosOn === "function" && cosOn("cos-whale");   // Stjärnvalen: 10 % extra chans
  lv = lv.map((l, i) => { if (l < 5 && (perk("luck") || (whale && Math.random() < .1))) { lucky.add(i); return l + 1; } return l; });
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
  // Ibland en gratis uppgradering (valfri uppgradering +1 nivå) – sist, som det bästa
  if (type.perk && typeof perkFreeAdd === "function" && !perkAllMaxed() && Math.random() < type.perk) out.push({ kind: "perk", n: 1, rar: CH_PERK_RAR });
  return out;
}
// Gratis uppgradering ser ut som en egen "raritet" (lila och guld)
const CH_PERK_RAR = { id: "perk", name: "Gratis uppgradering", c1: "#b197fc", c2: "#5f3dc4", glow: "#e5dbff", lvl: 4 };
function chApply(loot) {
  const w = getWardrobe();
  let coins = 0;
  for (const d of loot) {
    if (d.kind === "perk") { perkFreeAdd(d.n); continue; }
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
  const bh = chBH() ? `<g class="chs-bh"><circle cx="60" cy="35" r="15" fill="url(#${u}h)"/>
  <g class="chs-bh-spin"><path d="M60 22 Q73 24 72 36 M72 40 Q68 49 57 48 M50 45 Q45 36 51 27 M64 29 Q67 34 63 38 M56 41 Q52 37 55 32" stroke="#d0bfff" stroke-width="1.9" fill="none" stroke-linecap="round" opacity=".9"/></g>
  <circle cx="60" cy="35" r="5.2" fill="#08000f"/><circle cx="60" cy="35" r="7.4" fill="none" stroke="#9775fa" stroke-width="1.2" opacity=".8"/>
  <circle cx="45" cy="24" r="1.2" fill="#fff"/><circle cx="77" cy="44" r="1" fill="#e5dbff"/><circle cx="74" cy="22" r=".9" fill="#c5f6fa"/></g>` : "";
  return `<svg class="chest-svg ${cls}${bh ? " bh" : ""}" viewBox="0 0 120 112" aria-hidden="true">
<defs><linearGradient id="${u}b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${t.c1}"/><stop offset="1" stop-color="${t.c2}"/></linearGradient>
<linearGradient id="${u}t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6c4"/><stop offset=".45" stop-color="${t.trim}"/><stop offset="1" stop-color="#d98a00"/></linearGradient>
<clipPath id="${u}c"><path d="M12 56 V38 Q12 16 60 16 Q108 16 108 38 V56 Z"/></clipPath>
<radialGradient id="${u}h"><stop offset=".25" stop-color="#000"/><stop offset=".6" stop-color="#3b1a87"/><stop offset=".85" stop-color="#7048e8" stop-opacity=".85"/><stop offset="1" stop-color="#b197fc" stop-opacity="0"/></radialGradient></defs>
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
  ${bh}
</g>
</svg>`;
}

// ---------- Startsidan: kistan med mätaren ----------
function chestHomeEl() {
  const s = chState(), p = chPending(s), prog = chProgress(s);
  const nextType = p ? chNextType(s) : chTypeOf(chEarned(s) + 1);
  const b = el("button", "ch-home" + (p ? " ready" : "") + " cht-" + nextType.id);
  b.type = "button";
  b.title = p ? `Öppna ${nextType.name.toLowerCase()} (${p} att öppna)` : `${chTxt(prog, s.frac)} XP till nästa ${nextType.name.toLowerCase()}`;
  b.setAttribute("aria-label", b.title);
  if (chBH()) b.classList.add("ch-bh");
  const plate = el("span", "ch-plate");
  const ic = el("span", "ch-home-ic");
  ic.innerHTML = chestSVG(nextType);
  const bar = el("span", "ch-bar2");
  const fill = el("i"); fill.style.width = Math.round(100 * prog / CHEST_COST) + "%";
  const hex = el("span", "ch-hex");
  hex.innerHTML = `<svg viewBox="0 0 40 44" aria-hidden="true"><path d="M20 2 L37 11.5 V32.5 L20 42 L3 32.5 V11.5 Z" fill="#fff" stroke="#111" stroke-width="3" stroke-linejoin="round"/><path d="M20 8 L32 14.8 V29.2 L20 36 L8 29.2 V14.8 Z" fill="#3a3a3a"/><text x="20" y="26.5" text-anchor="middle" font-size="12" font-weight="900" fill="#fff" font-family="Arial,sans-serif">XP</text></svg>`;
  bar.append(fill, hex, el("span", "ch-bar-tx", chTxt(prog, s.frac)));
  b.append(plate, ic, bar);
  if (p) b.append(el("span", "ch-badge", p > 9999 ? "9999+" : String(p)));
  b.onclick = () => chPending() ? chestOpen() : chestInfo();
  return b;
}
function chRefreshHome() {
  document.querySelectorAll(".ch-home").forEach(old => { if (alive(old)) old.replaceWith(chestHomeEl()); });
  if (typeof chFabSync === "function") chFabSync();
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
  box.append(el("p", "", `Allt du pluggar fyller mätaren. När du har samlat ${chCost()} XP får du en kista – plugga vidare och öppna alla kistor när det passar dig.`));
  if (chBH()) box.append(el("p", "chi-bh", "Svarta hålet är på: en kista kostar 90 XP i stället för 100."));
  const bar = el("div", "ch-bar big" + (chBH() ? " ch-bh" : "")); const fill = el("i"); fill.style.width = Math.round(100 * prog / CHEST_COST) + "%"; bar.append(fill, el("span", "ch-bar-tx", `${chTxt(prog, s.frac)} XP`));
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
  for (const r of RARITIES) { if (r.noChest) continue; const t = el("span", "rar-tag r-" + r.id, r.name); rr.append(t); }
  box.append(rr, el("p", "muted small", "Får du en pryl du redan har blir den till mynt. Vissa prylar finns bara i kistor. Ibland finns en gratis uppgradering i kistan (oftare i stora kistor och megakistor) – den höjer valfri uppgradering i butiken ett steg. I inventoryt kan du byta 5 prylar med samma raritet mot en med en raritet högre."));
  const cos = el("p", "muted small chi-cos");
  cos.append(el("span", "rar-tag r-cosmic", "Kosmisk"), document.createTextNode(" Över Legendary. Finns aldrig i kistor – byt 5 Legendary mot 1 i 🎒 Inventory → 🔄 Byt upp."));
  box.append(cos);
  const row = el("div", "cdlg-row"), ok = el("button", "btn good", "Okej!");
  row.append(ok); box.append(row); bg.append(box); document.body.append(bg);
  requestAnimationFrame(() => bg.classList.add("show"));
  const close = () => { bg.classList.remove("show"); setTimeout(() => bg.remove(), 200); };
  ok.onclick = close; bg.onclick = e => { if (e.target === bg) close(); };
}

// ---------- Ljud ----------
// Kistans ljud finns i sfx.js (släpps, skakar, öppnas, saker flyger ut, spänning, avslöjande)
function chSnd(kind, lvl = 0) { sfx("chest", { kind, lvl }); }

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
  } else if (d.kind === "perk") {
    const pic = el("span", "ch-pic ch-perk-pic"); pic.innerHTML = PERK_FREE_ICON;
    front.append(pic, el("b", "ch-name", "Gratis uppgradering"), el("span", "ch-rar", "Uppgradering"),
      el("span", "ch-tag", "Valfri +1 nivå"));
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

// ---------- Öppna! Som i Brawl Stars: inga knappar – man trycker sig igenom alla kistor ----------
// Tryck: kistan öppnas → en sak i taget (den vänds av sig själv) → allt man fick → nästa kista direkt.
let chBusy = false;
function chestOpen() {
  if (chBusy || document.querySelector(".chest-bg")) return;
  if (chPending() <= 0) return chestInfo();
  chBusy = true;
  chRun().finally(() => { chBusy = false; chRefreshHome(); if (typeof refreshMascotBits === "function") refreshMascotBits(); });
}
const chSleep = ms => new Promise(r => setTimeout(r, animOn() ? ms : Math.min(ms, 60)));

async function chRun() {
  const bg = el("div", "chest-bg");
  bg.append(el("div", "ch-rays-bg"));
  const top = el("div", "ch-top"), title = el("b", "ch-title"), sub = el("span", "ch-sub");
  top.append(title, sub);
  const stage = el("div", "ch-stage"), hint = el("div", "ch-hint");
  bg.append(top, stage, hint);
  document.body.append(bg);
  requestAnimationFrame(() => bg.classList.add("show"));
  // Ett tryck var som helst går vidare. Tryck mitt i en animation räknas inte, så man hoppar inte över något av misstag.
  let tapRes = null, skip = false, stop = false;
  const tap = () => new Promise(r => { tapRes = r; });
  const go = () => { const f = tapRes; tapRes = null; f?.(); };
  bg.addEventListener("click", go);
  // På datorn: mellanslag/Enter = tryck, Esc = hoppa till det man fick (och stäng därifrån)
  const key = e => {
    if (e.key === "Escape") { e.preventDefault(); if (bg.querySelector(".ch-sum")) stop = true; else skip = true; go(); }
    else if (e.key === " " || e.key === "Enter") { e.preventDefault(); go(); }
  };
  document.addEventListener("keydown", key);
  const total = chPending();
  let k = 0;
  try {
    while (!stop && chPending() > 0) {
      k++; skip = false;
      const s = chState(), type = chNextType(s), loot = chRoll(type);
      // Sparas direkt – stänger du appen mitt i animationen har du ändå fått allt
      chApply(loot);
      const s2 = chState();
      if (s2.bonus.length) s2.bonus.shift(); else s2.opened++;
      chSave(s2);
      chRefreshHome();
      title.textContent = type.name;
      sub.textContent = (total > 1 ? `${Math.min(k, total)} av ${total} · ` : "") + `${loot.length} ${loot.length === 1 ? "sak" : "saker"} inuti`;
      await chOne(bg, stage, hint, type, loot, tap, () => skip);
      const left = chPending();
      hint.textContent = "";
      chSummary(bg, loot, left ? `Tryck för nästa kista (${left} kvar)` : "Tryck för att stänga");
      await chSleep(450);
      await tap();
      bg.querySelector(".ch-sum")?.remove();
      hint.textContent = "";
    }
  } finally {
    document.removeEventListener("keydown", key);
    chClose(bg);
  }
}

// En kista: släpps, tryck → skakar och öppnas, sakerna kommer ut en i taget
async function chOne(bg, stage, hint, type, loot, tap, skipped) {
  const anim = animOn();
  const best = loot.reduce((m, d) => d.kind === "item" ? Math.max(m, d.rar.lvl) : m, 0);
  bg.classList.remove(...Object.keys(CHEST_TYPES).map(t => "cht-" + t), "hype");
  bg.classList.add("cht-" + type.id);
  bg.style.setProperty("--best", RARITIES[best].c1);
  stage.innerHTML = "";
  const chest = el("div", "ch-chest"); chest.innerHTML = chestSVG(type);
  const count = el("span", "ch-count", String(loot.length));
  chest.append(count);
  stage.append(chest);
  hint.textContent = "Tryck för att öppna!";
  chSnd("drop");
  await chSleep(450);
  await tap();
  if (!skipped()) {
    // Kistan skakar och lyser i färgen på det bästa som finns inuti – sen flyger locket av
    hint.textContent = "";
    // Är något Epic eller bättre skakar kistan längre och hårdare, och lyser i den färgen
    bg.classList.add("best-" + best);
    chest.classList.add("shake");
    const thuds = 3 + (best >= 4 ? 1 : 0) + (best >= 5 ? 1 : 0);
    for (let i = 0; i < thuds; i++) { chSnd("thud", i); if (best >= 4) chVibe(25 + i * 10); await chSleep(best >= 5 ? 260 - i * 25 : 230); }
    chest.classList.remove("shake");
    chest.classList.add("open");
    bg.classList.add("flash");
    chSnd("open");
    if (anim) chParticles(bg, chest, { n: 14 + best * 4, colors: ["#fff", "#fff3b0", RARITIES[best].c1], speed: .8 });
    await chSleep(650);
    bg.classList.remove("flash");
  }
  let left = loot.length;
  for (const d of loot) {
    if (skipped()) break;
    const card = chCard(d);
    stage.append(card);
    left--; count.textContent = String(left); count.classList.toggle("zero", left === 0);
    chSnd("out");
    await chSleep(380);
    let fx = null;
    if (d.kind === "coins") { card.classList.add("flip"); chSnd("coin"); }
    else {
      const lvl = d.rar.lvl;
      // Spänning: ju bättre, desto längre och vildare laddar kortet innan det vänds (Epic → Mythic → Legendary)
      if (lvl >= 3 && !skipped()) await chHype(bg, card, d.rar, skipped);
      card.classList.add("flip");
      chSnd("reveal", lvl);
      if (lvl >= 3 && !skipped()) fx = chBoom(bg, stage, card, d.rar);
      else if (lvl >= 1 && anim) chParticles(bg, card, { n: lvl === 2 ? 16 : 8, colors: [d.rar.c1, d.rar.glow, "#fff"], speed: .7 });
    }
    hint.textContent = left ? "Tryck för nästa" : "Tryck för att se allt";
    await chSleep(fx ? fx.hold : 350);   // man hinner se saken innan ett tryck räknas
    await tap();
    bg.classList.remove("hype");
    fx?.end();
    card.classList.add("away");
    setTimeout(() => card.remove(), 400);
  }
  chest.classList.add("gone");
  bg.classList.remove("best-" + best);
  hint.textContent = "";
  await chSleep(200);
}

// =====================================================================
//  Sällsynta saker: överdrivna effekter som i Brawl Stars – ju sällsyntare, desto mäktigare
//  Epic (3): lila laddning, chockvåg, partiklar och en "EPIC!"-skylt
//  Mythic (4): mörkare skärm, röda blixtar runt kortet, två chockvågar, skärmen skakar
//  Legendary (5): tre laddningar som pulserar, guldstrålar, tre chockvågar, konfetti, glittrande guldram
//  Allt ritas med CSS/SVG (inga emojis). Med Animationer av blir det bara blixten och skylten.
// =====================================================================
function chVibe(p) { try { if (navigator.vibrate && animOn()) navigator.vibrate(p); } catch { /* inget */ } }
// Partiklar som sprutar ut från ett element (stjärnor, diamanter, prickar, streck och konfetti)
function chParticles(bg, from, { n = 20, colors = ["#fff"], speed = 1, confetti = false, lines = 0 } = {}) {
  if (!animOn() || !from?.isConnected) return;
  const r = from.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  const base = Math.max(r.width, 120);
  const shapes = confetti ? ["star", "dia", "dot", "conf", "conf"] : ["star", "dia", "dot", "star"];
  for (let i = 0; i < n + lines; i++) {
    const isLine = i >= n;
    const p = el("i", "ch-pt " + (isLine ? "line" : shapes[i % shapes.length]));
    const a = (i / (isLine ? lines : n)) * Math.PI * 2 + Math.random() * .5;
    const dist = (isLine ? 1.1 : .55 + Math.random() * .9) * base * 1.4 * speed;
    p.style.left = cx + "px"; p.style.top = cy + "px";
    p.style.setProperty("--x", Math.cos(a) * dist + "px");
    p.style.setProperty("--y", Math.sin(a) * dist + (confetti ? 60 + Math.random() * 120 : 0) + "px");
    p.style.setProperty("--r", (Math.random() * 720 - 360) + "deg");
    p.style.setProperty("--a", a + "rad");
    p.style.setProperty("--s", (.6 + Math.random() * .9).toFixed(2));
    p.style.setProperty("--c", colors[i % colors.length]);
    p.style.setProperty("--d", (isLine ? .55 : .8 + Math.random() * .7).toFixed(2) + "s");
    p.style.setProperty("--dl", (Math.random() * .12).toFixed(2) + "s");
    bg.append(p);
    setTimeout(() => p.remove(), 1800);
  }
}
// Laddningen innan kortet vänds
async function chHype(bg, card, rar, skipped) {
  const lvl = rar.lvl;
  bg.style.setProperty("--best", rar.c1);
  bg.style.setProperty("--best2", rar.c2);
  bg.classList.add("hype", "dim", "lv-" + lvl);
  card.classList.add("tease", "charge-" + lvl);
  if (lvl >= 4) card.append(chZap(lvl === 5 ? "#ffe46b" : "#ff6f8e"));
  chSnd("charge", lvl);
  // Legendary: tre pulser som blir starkare. Mythic: två. Epic: en.
  const pulses = lvl - 2;
  for (let k = 0; k < pulses && !skipped(); k++) {
    card.classList.remove("pulse"); void card.offsetWidth; card.classList.add("pulse");
    bg.classList.remove("blink"); void bg.offsetWidth; bg.classList.add("blink");
    chSnd("tease", lvl + k);
    chVibe(lvl >= 5 ? [30 + k * 30] : 30);
    if (animOn()) chParticles(bg, card, { n: 6 + k * 4, colors: [rar.glow, rar.c1], speed: .35 + k * .12 });
    await chSleep(lvl >= 5 ? 520 - k * 60 : 480);
  }
  // Utan "settled" skulle kortets ut-animation (ur kistan) börja om när skakningen tas bort
  card.classList.remove("tease", "pulse");
  card.classList.add("settled");
}
// Blixtar runt kortet (Mythic: röda, Legendary: guld)
function chZap(color) {
  const z = el("span", "ch-zap");
  const bolt = (x0, y0, x1, y1) => {
    let d = `M${x0} ${y0}`;
    for (let k = 1; k <= 6; k++) {
      const t = k / 6, x = x0 + (x1 - x0) * t + (Math.random() * 16 - 8), y = y0 + (y1 - y0) * t + (Math.random() * 16 - 8);
      d += ` L${x.toFixed(1)} ${y.toFixed(1)}`;
    }
    return d;
  };
  const paths = [bolt(-10, 10, 30, 60), bolt(110, 5, 70, 55), bolt(-8, 120, 35, 80), bolt(108, 125, 65, 85), bolt(50, -15, 45, 30), bolt(55, 140, 50, 100)];
  z.innerHTML = `<svg viewBox="-20 -20 140 170" preserveAspectRatio="none">${paths.map((d, i) =>
    `<path d="${d}" style="--k:${i}" stroke="${color}" stroke-width="3.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`).join("")}</svg>`;
  return z;
}
// Själva smällen när kortet vänds. Ger { hold: ms innan ett tryck räknas, end(): städar }.
function chBoom(bg, stage, card, rar) {
  const lvl = rar.lvl, anim = animOn(), made = [];
  bg.classList.add("flash-r", "rar-" + lvl);
  setTimeout(() => bg.classList.remove("flash-r"), 800);
  bg.classList.remove("dim");
  chSnd("boom", lvl);
  chVibe(lvl >= 5 ? [80, 40, 120, 40, 160] : lvl >= 4 ? [60, 40, 100] : [60]);
  if (anim) {
    // Skärmen skakar
    bg.classList.remove("quake"); void bg.offsetWidth; bg.classList.add("quake", "quake-" + lvl);
    setTimeout(() => bg.classList.remove("quake", "quake-" + lvl), 900);
    // Chockvågar från kortet
    const r = card.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    for (let k = 0; k < lvl - 2; k++) {
      const w = el("i", "ch-wave");
      w.style.left = cx + "px"; w.style.top = cy + "px"; w.style.animationDelay = (k * .14) + "s";
      bg.append(w); setTimeout(() => w.remove(), 1500);
    }
    const colors = lvl >= 5 ? ["#ffe46b", "#fff3b0", "#f59f00", "#fff", "#ff922b"] : lvl === 4 ? ["#ff6f8e", "#ffb1c2", "#c4123d", "#fff"] : ["#d991ff", "#e7b8ff", "#7a2bd1", "#fff"];
    chParticles(bg, card, { n: [0, 0, 0, 26, 38, 54][lvl], colors, speed: 1 + (lvl - 3) * .25, confetti: lvl >= 5, lines: lvl >= 4 ? 16 : 10 });
    if (lvl >= 5) setTimeout(() => chParticles(bg, card, { n: 30, colors, speed: 1.6, confetti: true }), 380);
  }
  // Skylten: EPIC! / MYTHIC! / LEGENDARY!
  const sign = el("div", "ch-banner r-" + rar.id);
  sign.append(el("b", "", rar.name.toUpperCase() + "!"));
  bg.append(sign); made.push(sign);
  requestAnimationFrame(() => {
    const r = card.getBoundingClientRect();
    sign.style.top = Math.max(70, r.top - 74) + "px";
    sign.classList.add("in");
  });
  // Kortet: glödande ram, och glitter runt Legendary. Blixtarna slocknar efter en stund så att namnet går att läsa.
  card.classList.add("glory-" + lvl);
  setTimeout(() => card.querySelector(".ch-zap")?.classList.add("fade"), 900);
  if (lvl >= 5 && anim) {
    for (let k = 0; k < 12; k++) {
      const t = el("i", "ch-twinkle");
      const a = (k / 12) * Math.PI * 2;
      t.style.setProperty("--tx", (50 + Math.cos(a) * 64) + "%");
      t.style.setProperty("--ty", (50 + Math.sin(a) * 60) + "%");
      t.style.animationDelay = (k * .17) + "s";
      card.append(t); made.push(t);
    }
  }
  return {
    hold: lvl >= 5 ? 1100 : lvl >= 4 ? 850 : 600,
    end() {
      sign.classList.add("out");
      setTimeout(() => made.forEach(m => m.remove()), 300);
      card.querySelector(".ch-zap")?.remove();
      bg.classList.remove("rar-" + lvl, "lv-" + lvl, "dim", "blink");
    }
  };
}

// Allt man fick ur kistan (inga knappar – ett tryck går vidare)
function chSummary(bg, loot, hintText = "") {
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
    else if (d.kind === "perk") { const ic = el("span", "ch-mini-perk"); ic.innerHTML = PERK_FREE_ICON; c.append(ic, el("b", "", "Gratis uppgradering"), el("small", "", "Valfri +1"), el("span", "ch-mini-new", "NY")); }
    else {
      if (d.dupe) coins += d.dupe;
      c.append(itemIcon(d.it), el("b", "", d.it.name), el("small", "", d.dupe ? `+${d.dupe} 🪙` : d.rar.name));
      if (!d.dupe) c.append(el("span", "ch-mini-new", "NY"));
    }
    grid.append(c);
  }
  sum.append(grid, el("p", "ch-sum-coins", `🪙 +${coins} mynt totalt`));
  if (hintText) sum.append(el("div", "ch-hint ch-sum-hint", hintText));
  bg.append(sum);
  return sum;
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
      const ic = el("span", "ch-home-ic"); ic.innerHTML = chestSVG(chNextType()); ic.append(el("span", "ch-badge", String(p)));
      b.append(ic, el("b", "", p === 1 ? "Öppna din kista!" : `Öppna kistor (${p})`));
      b.onclick = () => chestOpen();
      const spot = name === "done" ? view.querySelector(".done .row") : view.querySelector(".adv-footer");
      if (spot) spot.before(b);
    }, 60);
  };
})();
// =====================================================================
//  Kistbubblan ovanför dokumentbubblan (som Brawl Box i Brawl Stars):
//  kistan på en gul skylt, antalet kistor i den röda bollen och XP-mätaren längst ner.
//  Den syns överallt utom i övningarna. När man går ut ur en övning töms XP-chippet
//  och XP:n flyger som kulor till mätaren. Visar bara nya värden när den syns.
// =====================================================================
const CH_HEX = `<svg viewBox="0 0 40 44" aria-hidden="true"><path d="M20 2 L37 11.5 V32.5 L20 42 L3 32.5 V11.5 Z" fill="#fff" stroke="#111" stroke-width="3" stroke-linejoin="round"/><path d="M20 8 L32 14.8 V29.2 L20 36 L8 29.2 V14.8 Z" fill="#3a3a3a"/><text x="20" y="26.5" text-anchor="middle" font-size="12" font-weight="900" fill="#fff" font-family="Arial,sans-serif">XP</text></svg>`;
let chFab = null, chShown = null, chShownProg = null, chFlying = false, chLeave = null;
function chFabBuild() {
  if (chFab) return chFab;
  const b = el("button", "ch-fab fab-hide");
  b.type = "button";
  b.innerHTML = `<span class="ch-plate"></span><span class="ch-fab-ic"></span>` +
    `<span class="ch-bar2"><i></i><span class="ch-hex">${CH_HEX}</span><span class="ch-bar-tx"></span></span><span class="ch-badge hidden"></span>`;
  b.onclick = () => (chPending() ? chestOpen() : chestInfo());
  document.body.append(b);
  chFab = b;
  return b;
}
// Ritar bubblan som om kistmätaren hade x XP (antalet öppnade kistor är det som är sparat)
function chFabDraw(x) {
  const b = chFab;
  if (!b) return 0;
  const s = chState(), earned = Math.floor(x / CHEST_COST), p = Math.max(0, earned - s.opened) + s.bonus.length, prog = x - earned * CHEST_COST;
  const type = p ? chNextType(s) : chTypeOf(earned + 1);
  const ic = b.querySelector(".ch-fab-ic");
  const tk = type.id + (chBH() ? ":bh" : "");
  if (ic.dataset.t !== tk) { ic.dataset.t = tk; ic.innerHTML = chestSVG(type); }
  b.classList.toggle("ch-bh", chBH());
  b.className = b.className.replace(/\bcht-\w+/g, "").trim() + " cht-" + type.id;
  const fill = b.querySelector(".ch-bar2 i");
  if (chShownProg != null && prog < chShownProg) { fill.style.transition = "none"; fill.style.width = "0%"; void fill.offsetWidth; fill.style.transition = ""; }
  chShownProg = prog;
  fill.style.width = Math.round(100 * prog / CHEST_COST) + "%";
  b.querySelector(".ch-bar-tx").textContent = chTxt(prog, x === s.xp ? s.frac : 0);
  const badge = b.querySelector(".ch-badge");
  badge.textContent = p > 9999 ? "9999+" : String(p);
  badge.classList.toggle("hidden", !p);
  b.classList.toggle("ready", p > 0);
  b.title = p ? `Öppna ${type.name.toLowerCase()} (${p} att öppna)` : `${chTxt(prog)} XP till nästa ${type.name.toLowerCase()}`;
  b.setAttribute("aria-label", b.title);
  return p;
}
// Visar x – och firar när mätaren blev full (siffran räknas upp, ljud och gnistor)
function chFabSet(x) {
  const before = chShown == null ? Math.floor(x / CHEST_COST) : Math.floor(chShown / CHEST_COST);
  chShown = x;
  chFabDraw(x);
  if (Math.floor(x / CHEST_COST) > before && chFab) {
    const badge = chFab.querySelector(".ch-badge");
    playClass(badge, "pop"); playClass(chFab.querySelector(".ch-fab-ic"), "ch-jump");
    sfx("chestGet", 0);
    if (animOn()) burst(badge, ["✨", "⭐", "💛"], 10);
  }
}
function chFabShowable() {
  const v = typeof currentView === "undefined" ? "" : currentView, c = document.body.classList;
  if (!v || (typeof STUDY_VIEWS !== "undefined" && STUDY_VIEWS.has(v))) return false;
  return !c.contains("login-mode") && !c.contains("chat-open") && !c.contains("notes-open");
}
// Fyller mätaren från det som visades till det som är sparat (utan kulor)
async function chFabCountTo(to) {
  const from = chShown;
  if (!animOn() || from == null || to <= from) return chFabSet(to);
  chFlying = true;
  try {
    const steps = Math.min(12, Math.max(3, Math.ceil((to - from) / 10)));
    for (let i = 1; i <= steps; i++) { chFabSet(Math.round(from + (to - from) * i / steps)); await new Promise(r => setTimeout(r, 60)); }
  } finally { chFlying = false; }
}
function chFabSync() {
  const b = chFabBuild();
  const vis = chFabShowable();
  b.classList.toggle("fab-hide", !vis);
  if (!vis || chFlying) return;
  const real = chState().xp;
  if (chShown == null || real < chShown) { chShown = real; chShownProg = null; chFabDraw(real); return; }
  if (chLeave) { setTimeout(chFabFly, 380); return; }
  if (real !== chShown) chFabCountTo(real); else chFabDraw(real);
}

// När man går ut ur en övning: XP-chippet ligger kvar där det var och töms medan XP:n flyger till mätaren
async function chFabFly() {
  const cap = chLeave;
  if (!cap || chFlying || !chFab) return;
  chLeave = null;
  chFlying = true;
  const wait = ms => new Promise(r => setTimeout(r, ms));
  let hud = null;
  try {
    // Vänta tills rutor som ny nivå och märken är borta
    for (let i = 0; i < 40 && document.querySelector(".mpop-bg, .fx-lvl, .chest-bg, .cdlg-bg"); i++) await wait(250);
    const target = chState().xp, from = chShown ?? target;
    if (!animOn() || !chFabShowable()) { chFabSet(target); return; }
    hud = el("span", cap.cls + " ch-hudclone");
    hud.innerHTML = cap.html;
    hud.style.left = cap.rect.left + "px"; hud.style.top = Math.max(8, cap.rect.top) + "px";
    hud.style.width = cap.rect.width + "px"; hud.style.height = cap.rect.height + "px";
    document.body.append(hud);
    const num = hud.querySelector(".fx-hud-n");
    const bar = chFab.querySelector(".ch-bar2");
    const n = Math.max(6, Math.min(16, Math.round(cap.xp / 3)));
    await wait(220);
    let arrived = 0;
    await new Promise(done => {
      for (let i = 0; i < n; i++) setTimeout(() => {
        if (!hud.isConnected) return done();
        const r0 = hud.getBoundingClientRect(), r1 = bar.getBoundingClientRect();
        const a = { x: r0.left + Math.min(18, r0.width / 2), y: r0.top + r0.height / 2 };
        const b = { x: r1.left + r1.width * (.35 + Math.random() * .4), y: r1.top + r1.height / 2 };
        if (num) num.textContent = Math.max(0, Math.round(cap.xp * (1 - (i + 1) / n)));
        playClass(hud, "pop");
        const orb = el("span", "ch-orb");
        orb.style.left = a.x + "px"; orb.style.top = a.y + "px";
        document.body.append(orb);
        const dx = b.x - a.x, dy = b.y - a.y, bend = (Math.random() - .5) * 160, lift = -50 - Math.random() * 70;
        orb.animate([
          { transform: "translate(-50%,-50%) scale(.3)", opacity: 0 },
          { transform: `translate(calc(-50% + ${Math.round(dx * .3 + bend)}px), calc(-50% + ${Math.round(dy * .25 + lift)}px)) scale(1.15)`, opacity: 1, offset: .35 },
          { transform: `translate(calc(-50% + ${Math.round(dx)}px), calc(-50% + ${Math.round(dy)}px)) scale(.55)`, opacity: .95 }
        ], { duration: 640 + Math.random() * 180, easing: "cubic-bezier(.45,0,.55,1)" }).onfinish = () => {
          orb.remove();
          arrived++;
          chFabSet(Math.round(from + (target - from) * arrived / n));
          playClass(bar, "ch-bar-hit");
          sfx("xpOrb", arrived / n);
          if (arrived >= n) done();
        };
      }, i * 75);
    });
    if (num) num.textContent = "0";
    await new Promise(r => { hud.animate([{ opacity: 1, transform: "scale(1)" }, { opacity: 0, transform: "scale(.6)" }], { duration: 300, easing: "ease-in" }).onfinish = r; });
  } finally {
    hud?.remove();
    chFlying = false;
    if (chFab && chShown !== chState().xp && chFabShowable()) chFabSet(chState().xp);
  }
}
// Fångar XP-chippet innan övningen byts mot en annan vy (render tömmer sidan)
(function chHookRender() {
  if (typeof render !== "function") return;
  const real = render;
  render = function (tplId, name) {
    let cap = null;
    try {
      if (typeof STUDY_VIEWS !== "undefined" && STUDY_VIEWS.has(currentView) && !STUDY_VIEWS.has(name)) {
        const hud = view.querySelector(".fx-hud"), xp = typeof fxRound !== "undefined" ? fxRound.xp : 0;
        const r = hud?.getBoundingClientRect();
        if (hud && xp > 0 && r && r.width) cap = { rect: { left: r.left, top: r.top, width: r.width, height: r.height }, xp, html: hud.innerHTML, cls: hud.className.replace(/\bpop\b/g, "") };
      }
    } catch { /* bara en animation */ }
    if (cap) chLeave = cap;   // innan vyn byts – bubblan ritas när den nya vyn är klar
    try { return real.apply(this, arguments); }
    catch (e) { if (cap && chLeave === cap) chLeave = null; throw e; }   // t.ex. låst under ett prov
  };
})();

// Ny kista mitt i en övning: en liten popup som är borta inom en sekund (ingen text-toast)
function chPopNew(type, n = 1) {
  sfx("chestGet", 1);
  document.querySelector(".ch-pop")?.remove();
  const pop = el("div", "ch-pop cht-" + type.id);
  const ic = el("span", "ch-pop-ic"); ic.innerHTML = chestSVG(type);
  pop.append(ic, el("b", "", n > 1 ? `${n} nya kistor!` : `Ny ${type.name.toLowerCase()}!`));
  pop.setAttribute("role", "status");
  document.body.append(pop);
  setTimeout(() => pop.remove(), 1000);
}

// Bubblan följer med vyerna, chatten, dokumenten och tangentbordet
(function chFabInit() {
  const prev = typeof klViewChange === "function" ? klViewChange : null;
  window.klViewChange = function (name) {
    if (prev) prev(name);
    chFabSync();
  };
  let was = "";
  new MutationObserver(() => {
    const c = document.body.className;
    if (c === was) return;
    was = c;
    if (chFab) chFab.classList.toggle("fab-hide", !chFabShowable());
    if (chFabShowable() && !chFlying && chShown != null && chShown !== chState().xp) chFabSync();
  }).observe(document.body, { attributes: true, attributeFilter: ["class"] });
  if (typeof currentView !== "undefined" && currentView) chFabSync();
})();

// Startsidan ritades innan den här filen laddades – rita om maskotkortet så att kistan kommer med
if (typeof currentView !== "undefined" && currentView === "home" && typeof renderHomeMascot === "function") renderHomeMascot();
