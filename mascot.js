// =====================================================================
//  Maskoten Okto (en liten bläckfisk), mynt, butik, inventory och utmaningar
// =====================================================================
// Laddas sist. Allt som anropas från app.js/adventure.js/sync.js är skyddat med typeof,
// så appen fungerar även om den här filen inte finns.

const MASCOT_DEFAULT_NAME = "Okto", MASCOT_OLD_NAME = "Lía";   // bläckfisken hette Lía – den som inte valt ett eget namn får Okto
const SLOTS = [
  { id: "head", name: "Huvud", icon: "🎩" },
  { id: "face", name: "Ansikte", icon: "👓" },
  { id: "body", name: "Kropp", icon: "👕" },
  { id: "hand", name: "Tillbehör", icon: "✋" }
];
const COIN_MASTER = 10, COIN_GOAL = 20, COIN_LEVEL = 30, COIN_ACH = 25, COIN_START = 50;

// ---------- Små ritverktyg ----------
function mStar(cx, cy, r, inner = 0.45) {
  let d = "";
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * inner : r;
    d += (i ? "L" : "M") + (cx + Math.cos(a) * rr).toFixed(1) + " " + (cy + Math.sin(a) * rr).toFixed(1) + " ";
  }
  return d + "Z";
}
function mHeart(cx, cy, s) {
  return `M${cx} ${cy + s * 0.9} C${cx - s * 1.5} ${cy - s * 0.1} ${cx - s * 0.9} ${cy - s * 1.2} ${cx} ${cy - s * 0.35} ` +
    `C${cx + s * 0.9} ${cy - s * 1.2} ${cx + s * 1.5} ${cy - s * 0.1} ${cx} ${cy + s * 0.9} Z`;
}
function mFlower(cx, cy, r, color) {
  let s = "";
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3;
    s += `<circle cx="${(cx + Math.cos(a) * r).toFixed(1)}" cy="${(cy + Math.sin(a) * r).toFixed(1)}" r="${r * 0.85}" fill="${color}"/>`;
  }
  return s + `<circle cx="${cx}" cy="${cy}" r="${r * 0.6}" fill="#ffd43b"/>`;
}
// Tröjans form: en kort tröja som ligger över armarnas början. Nederkanten är vågig så att armarna sticker fram.
// Ärmarna på de två lyfta armarna får färgen i "sleeve".
const SHIRT = "M64 128 Q82 118 100 118 Q118 118 136 128 L149 158 Q142 171 126 168 Q113 178 100 172 Q87 178 74 168 Q58 171 51 158 Z";

// ---------- Alla kläder och accessoarer ----------
// price = går att köpa i butiken. ach = låses upp av ett märke. chal = låses upp efter så många utmaningar.
const ITEMS = [
  // Huvud
  { id: "hat-cap", slot: "head", name: "Keps", price: 60,
    svg: `<path d="M60 42 Q60 0 100 0 Q140 0 140 42 Z" fill="#e03131"/><path d="M120 42 Q160 34 178 46 Q160 55 122 49 Z" fill="#c92a2a"/><path d="M58 42 Q100 34 142 42 L142 47 Q100 40 58 47 Z" fill="#a51111"/><circle cx="100" cy="1" r="4" fill="#a51111"/><text x="100" y="33" text-anchor="middle" font-size="20" font-weight="900" fill="#fff" font-family="Arial,sans-serif">Ñ</text>` },
  { id: "hat-beanie", slot: "head", name: "Mössa", price: 80,
    svg: `<path d="M58 46 Q56 -4 100 -4 Q144 -4 142 46 Z" fill="#1c7ed6"/><rect x="54" y="34" width="92" height="15" rx="7" fill="#74c0fc"/><path d="M66 36 V47 M78 36 V47 M90 36 V47 M102 36 V47 M114 36 V47 M126 36 V47 M138 36 V47" stroke="#4dabf7" stroke-width="2"/><circle cx="100" cy="-8" r="11" fill="#fff"/>` },
  { id: "hat-flower", slot: "head", name: "Flamencoblomma", price: 90,
    svg: `<path d="M58 44 Q70 40 78 30" stroke="#2f9e44" stroke-width="5" fill="none" stroke-linecap="round"/><ellipse cx="86" cy="42" rx="9" ry="4" transform="rotate(-25 86 42)" fill="#40c057"/>` + mFlower(68, 30, 9, "#e03131") },
  { id: "hat-party", slot: "head", name: "Partyhatt", price: 100,
    svg: `<path d="M78 40 L100 -26 L122 40 Z" fill="#7950f2"/><path d="M93 -2 H107 M86 18 H114 M82 32 H118" stroke="#ffd43b" stroke-width="5"/><circle cx="100" cy="-27" r="7" fill="#ffd43b"/>` },
  { id: "hat-chef", slot: "head", name: "Kockmössa", price: 120,
    svg: `<circle cx="78" cy="10" r="15" fill="#fff" stroke="#ced4da" stroke-width="2"/><circle cx="122" cy="10" r="15" fill="#fff" stroke="#ced4da" stroke-width="2"/><circle cx="100" cy="1" r="18" fill="#fff" stroke="#ced4da" stroke-width="2"/><rect x="70" y="14" width="60" height="30" rx="4" fill="#fff" stroke="#ced4da" stroke-width="2"/><rect x="72" y="14" width="56" height="6" fill="#fff"/>` },
  { id: "hat-headphones", slot: "head", name: "Hörlurar", price: 150,
    svg: `<path d="M42 84 Q38 8 100 8 Q162 8 158 84" stroke="#343a40" stroke-width="8" fill="none" stroke-linecap="round"/><rect x="28" y="68" width="22" height="36" rx="10" fill="#f03e3e"/><rect x="150" y="68" width="22" height="36" rx="10" fill="#f03e3e"/><rect x="33" y="74" width="6" height="24" rx="3" fill="#ff8787"/>` },
  { id: "hat-cordobes", slot: "head", name: "Cordobés-hatt", price: 200,
    svg: `<ellipse cx="100" cy="40" rx="68" ry="10" fill="#212529"/><path d="M70 40 L72 6 Q100 1 128 6 L130 40 Z" fill="#343a40"/><rect x="71" y="27" width="58" height="8" fill="#c92a2a"/><ellipse cx="100" cy="6" rx="28" ry="4" fill="#212529"/>` },
  { id: "hat-student", slot: "head", name: "Studentmössa", ach: "m25",
    svg: `<path d="M62 40 Q60 4 100 4 Q140 4 138 40 Z" fill="#fff" stroke="#ced4da" stroke-width="2"/><path d="M58 40 Q100 52 142 40 L143 47 Q100 61 57 47 Z" fill="#111"/><circle cx="100" cy="26" r="6.5" fill="#fecc02" stroke="#006aa7" stroke-width="4"/>` },
  { id: "hat-crown", slot: "head", name: "Krona", ach: "lvl10",
    svg: `<path d="M64 42 L62 8 L80 24 L100 2 L120 24 L138 8 L136 42 Z" fill="#fcc419" stroke="#e67700" stroke-width="2.5" stroke-linejoin="round"/><circle cx="62" cy="8" r="4" fill="#fff3bf"/><circle cx="100" cy="2" r="4" fill="#fff3bf"/><circle cx="138" cy="8" r="4" fill="#fff3bf"/><circle cx="100" cy="31" r="5" fill="#e03131"/><circle cx="80" cy="33" r="3.5" fill="#1c7ed6"/><circle cx="120" cy="33" r="3.5" fill="#2f9e44"/>` },
  { id: "hat-viking", slot: "head", name: "Vikingahjälm", chal: 10,
    svg: `<path d="M60 30 Q32 26 28 -8 Q46 14 66 16 Z" fill="#fff9db" stroke="#d8c48a" stroke-width="2"/><path d="M140 30 Q168 26 172 -8 Q154 14 134 16 Z" fill="#fff9db" stroke="#d8c48a" stroke-width="2"/><path d="M60 44 Q58 0 100 0 Q142 0 140 44 Z" fill="#adb5bd" stroke="#868e96" stroke-width="2"/><path d="M100 0 V40" stroke="#868e96" stroke-width="5"/><rect x="56" y="36" width="88" height="10" rx="4" fill="#868e96"/><circle cx="68" cy="41" r="2" fill="#dee2e6"/><circle cx="84" cy="41" r="2" fill="#dee2e6"/><circle cx="116" cy="41" r="2" fill="#dee2e6"/><circle cx="132" cy="41" r="2" fill="#dee2e6"/>` },
  { id: "hat-halo", slot: "head", name: "Gloria", chal: 25,
    svg: `<g class="m-float"><ellipse cx="100" cy="-4" rx="36" ry="9" fill="none" stroke="#fff3bf" stroke-width="10" opacity=".55"/><ellipse cx="100" cy="-4" rx="36" ry="9" fill="none" stroke="#fcc419" stroke-width="5"/></g>` },

  // Ansikte
  { id: "face-round", slot: "face", name: "Runda glasögon", price: 60,
    svg: `<circle cx="78" cy="80" r="16" fill="rgba(200,230,255,.25)" stroke="#8d5524" stroke-width="3.5"/><circle cx="122" cy="80" r="16" fill="rgba(200,230,255,.25)" stroke="#8d5524" stroke-width="3.5"/><path d="M94 78 Q100 72 106 78 M62 76 L49 72 M138 76 L151 72" stroke="#8d5524" stroke-width="3.5" fill="none"/>` },
  { id: "face-sun", slot: "face", name: "Solglasögon", covers: true, price: 80,
    svg: `<rect x="61" y="69" width="35" height="23" rx="9" fill="#111"/><rect x="104" y="69" width="35" height="23" rx="9" fill="#111"/><path d="M96 77 Q100 73 104 77 M62 75 L49 72 M138 75 L151 72" stroke="#111" stroke-width="4" fill="none"/><path d="M68 76 L78 73 M111 76 L121 73" stroke="#fff" stroke-width="3" opacity=".55" stroke-linecap="round"/>` },
  { id: "face-mustache", slot: "face", name: "Mustasch", price: 100,
    svg: `<path transform="translate(0 -7)" d="M100 104 Q90 97 80 103 Q72 109 64 102 Q68 117 84 113 Q94 110 100 107 Q106 110 116 113 Q132 117 136 102 Q128 109 120 103 Q110 97 100 104 Z" fill="#4a3022" stroke="#2a1a10" stroke-width="1.2"/>` },
  { id: "face-heart", slot: "face", name: "Hjärtglasögon", covers: true, price: 120,
    svg: `<path d="${mHeart(78, 82, 15)}" fill="#ff6b9d" opacity=".9" stroke="#c2255c" stroke-width="3"/><path d="${mHeart(122, 82, 15)}" fill="#ff6b9d" opacity=".9" stroke="#c2255c" stroke-width="3"/><path d="M93 77 Q100 72 107 77" stroke="#c2255c" stroke-width="3" fill="none"/>` },
  { id: "face-3d", slot: "face", name: "3D-glasögon", covers: true, price: 150,
    svg: `<rect x="60" y="68" width="80" height="25" rx="4" fill="#f8f9fa" stroke="#dee2e6" stroke-width="2"/><rect x="64" y="72" width="29" height="17" rx="2" fill="#fa5252" opacity=".85"/><rect x="107" y="72" width="29" height="17" rx="2" fill="#22b8cf" opacity=".85"/><path d="M60 74 L49 72 M140 74 L151 72" stroke="#f8f9fa" stroke-width="4"/>` },
  { id: "face-monocle", slot: "face", name: "Monokel", ach: "memory",
    svg: `<circle cx="122" cy="80" r="15" fill="rgba(255,255,255,.2)" stroke="#fab005" stroke-width="4"/><path d="M128 94 Q134 116 146 126" stroke="#fab005" stroke-width="2" stroke-dasharray="3 2" fill="none"/>` },
  { id: "face-patch", slot: "face", name: "Piratlapp", ach: "night",
    svg: `<path d="M49 71 L136 45" stroke="#111" stroke-width="3"/><ellipse cx="78" cy="80" rx="16" ry="15" fill="#111"/>` },
  { id: "face-star", slot: "face", name: "Stjärnglasögon", covers: true, ach: "s7",
    svg: `<path d="${mStar(78, 80, 19)}" fill="#ffd43b" opacity=".9" stroke="#f08c00" stroke-width="2.5" stroke-linejoin="round"/><path d="${mStar(122, 80, 19)}" fill="#ffd43b" opacity=".9" stroke="#f08c00" stroke-width="2.5" stroke-linejoin="round"/><path d="M95 78 Q100 74 105 78" stroke="#f08c00" stroke-width="3" fill="none"/>` },

  // Kropp
  { id: "body-bowtie", slot: "body", name: "Fluga", price: 50,
    svg: `<path d="M100 134 L80 123 L80 146 Z" fill="#e03131"/><path d="M100 134 L120 123 L120 146 Z" fill="#e03131"/><circle cx="100" cy="134" r="5.5" fill="#a51111"/>` },
  { id: "body-tie", slot: "body", name: "Slips", price: 70,
    svg: `<path d="M93 129 H107 L104 138 H96 Z" fill="#273b9b"/><path d="M96 138 H104 L109 172 L100 183 L91 172 Z" fill="#364fc7"/><path d="M95 150 L106 144 M93 162 L107 155 M93 174 L108 166" stroke="#748ffc" stroke-width="2.5"/>` },
  { id: "body-scarf", slot: "body", name: "Halsduk", price: 90,
    svg: `<path d="M62 127 Q100 144 138 127 L140 140 Q100 158 60 140 Z" fill="#1971c2"/><path d="M61 134 Q100 151 139 134" stroke="#fcc419" stroke-width="4" fill="none"/><path d="M116 141 L126 182 L111 184 L105 145 Z" fill="#1971c2"/><path d="M113 170 L125 168" stroke="#fcc419" stroke-width="4"/><path d="M112 184 V190 M116 184 V190 M120 183 V189 M124 182 V188" stroke="#1971c2" stroke-width="2"/>` },
  { id: "body-stripes", slot: "body", name: "Randig tröja", sleeve: "#fff", cuff: "#1c3d7a", price: 120,
    svg: `<clipPath id="mclip{U}"><path d="${SHIRT}"/></clipPath><path d="${SHIRT}" fill="#fff"/><g clip-path="url(#mclip{U})" stroke="#1c3d7a" stroke-width="6"><path d="M40 130 H160 M40 143 H160 M40 156 H160 M40 169 H160"/></g>` },
  { id: "body-shawl", slot: "body", name: "Flamencosjal", price: 180,
    svg: `<path d="M56 129 Q100 139 144 129 L100 186 Z" fill="#e03131"/><circle cx="84" cy="142" r="3" fill="#fff"/><circle cx="100" cy="148" r="3" fill="#fff"/><circle cx="116" cy="142" r="3" fill="#fff"/><circle cx="92" cy="160" r="3" fill="#fff"/><circle cx="108" cy="160" r="3" fill="#fff"/><circle cx="100" cy="174" r="3" fill="#fff"/><path d="M100 188 L98 196 M100 188 L102 196 M78 159 L72 165 M122 159 L128 165" stroke="#e03131" stroke-width="2"/>` },
  { id: "body-spain", slot: "body", name: "Spanientröja", sleeve: "#c92a2a", cuff: "#ffd43b", price: 200,
    svg: `<path d="${SHIRT}" fill="#c92a2a"/><path d="M86 121 L100 137 L114 121" stroke="#ffd43b" stroke-width="4" fill="none" stroke-linejoin="round"/><text x="100" y="165" font-size="25" font-weight="900" text-anchor="middle" fill="#ffd43b" font-family="Arial,sans-serif">10</text>` },
  { id: "body-cape", slot: "body", name: "Superhjältemantel", ach: "lvl5", view: "2 110 196 110",
    back: `<path d="M66 122 Q22 160 8 206 Q34 214 56 207 Q78 216 100 208 Q122 216 144 207 Q166 214 192 206 Q178 160 134 122 Z" fill="#c92a2a"/><path d="M66 122 Q22 160 8 206 Q18 210 30 210 Q38 164 74 126 Z" fill="#a51111"/>`,
    svg: `<path d="M66 130 Q100 141 134 130" stroke="#a51111" stroke-width="5" fill="none" stroke-linecap="round"/><circle cx="100" cy="137" r="5.5" fill="#ffd43b" stroke="#e67700" stroke-width="1.5"/>` },
  { id: "body-medal", slot: "body", name: "Guldmedalj", ach: "perfect",
    svg: `<path d="M86 128 L100 158 L114 128" stroke="#1c7ed6" stroke-width="7" fill="none" stroke-linejoin="round"/><circle cx="100" cy="164" r="12" fill="#fcc419" stroke="#e67700" stroke-width="3"/><text x="100" y="169" font-size="13" font-weight="900" text-anchor="middle" fill="#e67700" font-family="Arial,sans-serif">1</text>` },
  { id: "body-chain", slot: "body", name: "Guldkedja", ach: "c25",
    svg: `<path d="M68 130 Q100 172 132 130" stroke="#fcc419" stroke-width="5" stroke-dasharray="6 3" fill="none"/><circle cx="100" cy="153" r="10" fill="#fcc419" stroke="#e67700" stroke-width="2"/><text x="100" y="158" font-size="12" font-weight="900" text-anchor="middle" fill="#e67700" font-family="Arial,sans-serif">Ñ</text>` },

  // Tillbehör (hålls i högra tassen)
  { id: "hand-icecream", slot: "hand", name: "Glass", price: 60,
    svg: `<path d="M137 170 L159 170 L148 198 Z" fill="#e8a33d"/><path d="M141 176 L154 188 M155 176 L143 188" stroke="#c07a1c" stroke-width="1.5"/><circle cx="142" cy="164" r="9" fill="#ff8fab"/><circle cx="154" cy="164" r="9" fill="#fff3bf"/><circle cx="148" cy="153" r="9" fill="#8c5a3c"/><circle cx="150" cy="144" r="3" fill="#e03131"/>` },
  { id: "hand-balloon", slot: "hand", name: "Ballong", price: 70,
    svg: `<path d="M148 184 Q166 150 178 118" stroke="#868e96" stroke-width="1.6" fill="none"/><g class="m-float"><ellipse cx="182" cy="98" rx="16" ry="20" fill="#f03e3e"/><path d="M178 117 L186 117 L182 122 Z" fill="#c92a2a"/><ellipse cx="176" cy="90" rx="4" ry="7" fill="#fff" opacity=".45"/></g>` },
  { id: "hand-maracas", slot: "hand", name: "Maracas", price: 80,
    svg: `<path d="M146 186 L160 154" stroke="#8d5524" stroke-width="5" stroke-linecap="round"/><ellipse cx="164" cy="144" rx="11" ry="14" transform="rotate(22 164 144)" fill="#f76707"/><path d="M156 140 Q164 133 173 141" stroke="#ffd43b" stroke-width="3" fill="none"/><path d="M157 149 Q164 146 170 152" stroke="#40c057" stroke-width="3" fill="none"/>` },
  { id: "hand-football", slot: "hand", name: "Fotboll", price: 90,
    svg: `<g transform="translate(4 -13)"><circle cx="157" cy="184" r="13" fill="#fff" stroke="#212529" stroke-width="2"/><path d="${mStar(157, 184, 6, 0.8)}" fill="#212529"/><path d="M157 178 L157 171 M151 182 L145 179 M163 182 L169 179 M153 189 L149 195 M161 189 L165 195" stroke="#212529" stroke-width="1.5"/></g>` },
  { id: "hand-fan", slot: "hand", name: "Solfjäder", price: 100,
    svg: `<path d="M148 184 L134 142 A45 45 0 0 1 188 160 Z" fill="#e03131"/><path d="M148 184 L134 142 M148 184 L148 139 M148 184 L162 141 M148 184 L175 147 M148 184 L184 153 M148 184 L188 160" stroke="#a51111" stroke-width="1.5"/><path d="M134 142 A45 45 0 0 1 188 160" stroke="#fff" stroke-width="3" stroke-dasharray="2 4" fill="none"/>` },
  { id: "hand-churro", slot: "hand", name: "Churro", price: 120,
    svg: `<path d="M142 190 L180 140" stroke="#d9822b" stroke-width="9" stroke-linecap="round"/><path d="M142 190 L180 140" stroke="#a85d14" stroke-width="2" stroke-dasharray="3 4"/><circle cx="160" cy="166" r="1.3" fill="#fff"/><circle cx="168" cy="155" r="1.3" fill="#fff"/><circle cx="152" cy="178" r="1.3" fill="#fff"/>` },
  { id: "hand-mic", slot: "hand", name: "Mikrofon", price: 150,
    svg: `<path d="M146 188 L160 162" stroke="#343a40" stroke-width="7" stroke-linecap="round"/><circle cx="164" cy="153" r="11" fill="#adb5bd" stroke="#495057" stroke-width="2"/><path d="M156 150 H172 M157 156 H171 M164 143 V163" stroke="#868e96" stroke-width="1.5"/>` },
  { id: "hand-guitar", slot: "hand", name: "Gitarr", price: 250,
    svg: `<g transform="rotate(-38 158 172)"><rect x="155" y="104" width="7" height="54" fill="#5c3a21"/><rect x="152" y="96" width="13" height="13" rx="3" fill="#3b2414"/><circle cx="158.5" cy="160" r="15" fill="#d9822b"/><circle cx="158.5" cy="182" r="19" fill="#d9822b"/><circle cx="158.5" cy="167" r="5.5" fill="#3b2414"/><rect x="151" y="185" width="15" height="4" fill="#3b2414"/><path d="M157 104 V187 M160 104 V187" stroke="#f1f3f5" stroke-width=".8"/></g>` },
  { id: "hand-book", slot: "hand", name: "Spanskboken", ach: "ans100",
    svg: `<g transform="translate(3 -13)"><g transform="rotate(-12 154 178)"><rect x="138" y="164" width="32" height="26" rx="2" fill="#1971c2"/><rect x="141" y="166" width="3" height="22" fill="#1864ab"/><text x="157" y="182" font-size="11" font-weight="900" text-anchor="middle" fill="#fff" font-family="Arial,sans-serif">ES</text></g></g>` },
  { id: "hand-wand", slot: "hand", name: "Trollstav", ach: "verbs",
    svg: `<path d="M146 188 L170 142" stroke="#212529" stroke-width="5" stroke-linecap="round"/><path d="M146 188 L152 176" stroke="#fff" stroke-width="5" stroke-linecap="round"/><path class="m-twinkle" d="${mStar(172, 136, 11)}" fill="#ffd43b" stroke="#f08c00" stroke-width="1.5" stroke-linejoin="round"/>` },
  { id: "hand-flag", slot: "hand", name: "Spanska flaggan", chal: 1,
    svg: `<path d="M148 192 V108" stroke="#868e96" stroke-width="3.5" stroke-linecap="round"/><g class="m-flag"><rect x="149" y="109" width="40" height="27" fill="#c60b1e"/><rect x="149" y="116" width="40" height="13" fill="#ffc400"/></g>` },
  { id: "hand-sweflag", slot: "hand", name: "Svenska flaggan", chal: 5,
    svg: `<path d="M148 192 V108" stroke="#868e96" stroke-width="3.5" stroke-linecap="round"/><g class="m-flag"><rect x="149" y="109" width="40" height="27" fill="#006aa7"/><rect x="161" y="109" width="6" height="27" fill="#fecc02"/><rect x="149" y="119.5" width="40" height="6" fill="#fecc02"/></g>` }
];
const ITEM_BY_ID = Object.fromEntries(ITEMS.map(i => [i.id, i]));
// Utsnitt för små ikoner av en pryl
const SLOT_VIEW = { head: "24 -32 156 96", face: "36 52 128 70", body: "36 106 128 96", hand: "116 72 92 130" };

// ---------- Utmaningar (tre nya varje dag) ----------
const CHALLENGES = [
  { id: "ans30", g: "ans", icon: "📚", text: "Svara på 30 kort", goal: 30, val: d => d.n || 0, coins: 15 },
  { id: "ans60", g: "ans", icon: "🏃", text: "Svara på 60 kort", goal: 60, val: d => d.n || 0, coins: 30 },
  { id: "ok20", g: "ok", icon: "✅", text: "Svara rätt 20 gånger", goal: 20, val: d => d.ok || 0, coins: 15 },
  { id: "ok50", g: "ok", icon: "💪", text: "Svara rätt 50 gånger", goal: 50, val: d => d.ok || 0, coins: 30 },
  { id: "xp100", g: "xp", icon: "⚡", text: "Samla 100 XP", goal: 100, val: d => d.xp || 0, coins: 20 },
  { id: "cb8", g: "cb", icon: "🔥", text: "Få 8 rätt i rad", goal: 8, val: d => d.cb || 0, coins: 20 },
  { id: "cb15", g: "cb", icon: "🚀", text: "Få 15 rätt i rad", goal: 15, val: d => d.cb || 0, coins: 30 },
  { id: "adv1", g: "adv", icon: "🗺️", text: "Klara en lektion i Äventyr", goal: 1, val: d => d.adv || 0, coins: 15 },
  { id: "adv3", g: "adv", icon: "🧭", text: "Klara 3 lektioner i Äventyr", goal: 3, val: d => d.adv || 0, coins: 30 },
  { id: "goal", g: "goal", icon: "🎯", text: "Nå ditt dagsmål", goal: 1, val: d => d.goalHit ? 1 : 0, coins: 20 },
  { id: "ms1", g: "ms", icon: "🏆", text: "Lär dig ett kort fullt ut", goal: 1, val: d => d.ms || 0, coins: 25 },
  { id: "mc10", g: "mode", icon: "🔘", text: "10 rätt i Flerval", goal: 10, val: d => d.m_mc || 0, coins: 20 },
  { id: "wr10", g: "mode", icon: "✍️", text: "10 rätt i Skriv svaret", goal: 10, val: d => d.m_write || 0, coins: 20 },
  { id: "li5", g: "mode", icon: "🎧", text: "5 rätt i Lyssna och skriv", goal: 5, val: d => d.m_listen || 0, coins: 20 }
];
function todaysChallenges(day = todayKey()) {
  // Samma tre utmaningar på alla enheter samma dag (slumpas med datumet som frö)
  let h = 0;
  for (const ch of day) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const rnd = () => { h = (h * 1103515245 + 12345) >>> 0; return h / 4294967296; };
  const pool = [...CHALLENGES], out = [], groups = new Set();
  while (out.length < 3 && pool.length) {
    const c = pool.splice(Math.floor(rnd() * pool.length), 1)[0];
    if (groups.has(c.g)) continue;
    groups.add(c.g); out.push(c);
  }
  return out;
}

// ---------- Sparat (synkas med kontot via app.*) ----------
function getWardrobe() {
  const w = load("app.wardrobe", null) || {};
  const r = { owned: w.owned || {}, equip: { head: "", face: "", body: "", hand: "", ...(w.equip || {}) }, name: !w.name || w.name === MASCOT_OLD_NAME ? MASCOT_DEFAULT_NAME : w.name, gone: Number(w.gone) || 0 };
  if (w.got && typeof w.got === "object") r.got = w.got;   // belöningar (märken/utmaningar) som redan delats ut
  return r;
}
function saveWardrobe(w) { save("app.wardrobe", w); }
function mascotName() { return getWardrobe().name; }
function getRew() { const r = load("app.mrew", null); return r && typeof r === "object" ? { ach: {}, chal: {}, ...r } : null; }
function saveRew(r) { save("app.mrew", r); }
// Saldo = allt du har tjänat – det du har betalat för dina prylar
function coinsEarned() { return Number(load("app.coins", 0)) || 0; }
function getCoins() {
  const w = getWardrobe();
  // + mynt för köpta prylar som har bytts upp (de ska inte bli mynt igen)
  const spent = Object.values(w.owned).reduce((n, o) => n + (Number(o?.paid) || 0), 0) + (Number(w.gone) || 0);
  return Math.max(0, coinsEarned() - spent);
}
function earnCoins(n) { n = Math.round(n || 0); if (n > 0) save("app.coins", coinsEarned() + n); return n; }
function owns(id) { return !!getWardrobe().owned[id]; }
function challengesDone() { return Object.keys(getRew()?.chal || {}).length; }
function unlockText(it) {
  if (it.chest) return "finns bara i kistor 🎁";
  if (it.ach) { const a = ACHIEVEMENTS.find(x => x.id === it.ach); return a ? `märket ${a.icon} ${a.name} (${a.desc.toLowerCase()})` : "ett märke"; }
  if (it.chal) return `klara ${it.chal} ${it.chal === 1 ? "utmaning" : "utmaningar"}`;
  return `${it.price} 🪙`;
}

// Första gången: startmynt, och märken man redan har ger sina prylar direkt (utan popup-regn)
function mascotFirstRun() {
  if (getRew()) return false;
  const un = unlockedAch(), r = { lvl: levelFromXP(getXP()), ach: {}, chal: {} };
  for (const id of Object.keys(un)) r.ach[id] = 1;
  saveRew(r);
  earnCoins(COIN_START + Math.min(450, Math.floor(getXP() / 25)) + Object.keys(un).length * 10);
  grantUnlocks();
  return true;
}
// Ger prylar som låses upp av märken och utmaningar. Returnerar de nya.
// Varje belöning delas ut EN gång (sparas i w.got) – byter du upp prylen eller blir av med den kommer den inte tillbaka.
function grantUnlocks() {
  const w = getWardrobe(), un = unlockedAch(), nChal = challengesDone(), fresh = [];
  const earned = it => (it.ach && un[it.ach]) || (it.chal && nChal >= it.chal);
  let changed = false;
  if (!w.got) {
    // Första gången med den här koden: har du redan prylar räknas allt som redan är upplåst som utdelat
    // (även det du har bytt bort). En helt ny garderob får sina prylar som vanligt nedan.
    w.got = {};
    if (Object.keys(w.owned).length) for (const it of ITEMS) if (earned(it)) w.got[it.id] = 1;
    changed = true;
  }
  for (const it of ITEMS) {
    if (w.got[it.id] || !earned(it)) continue;
    w.got[it.id] = 1; changed = true;
    if (w.owned[it.id]) continue;
    w.owned[it.id] = { ts: Date.now(), paid: 0 }; fresh.push(it);
  }
  if (changed) saveWardrobe(w);
  return fresh;
}

// Delar ut mynt för nivåer, märken och utmaningar som inte belönats än. Idempotent.
function mReconcile() {
  const r = getRew();
  if (!r) return 0;
  let coins = 0;
  const lvl = levelFromXP(getXP());
  if (typeof r.lvl !== "number") r.lvl = lvl;
  while (r.lvl < lvl) {
    r.lvl++; coins += COIN_LEVEL;
    mascotEvent({ mood: "celebrate", title: `⭐ Nivå ${r.lvl}!`, text: mPick([`Du blir bättre för varje dag! ${phr("wow")}`, "Ny nivå! Jag är så stolt över dig 🥹", `${phrPick("cheer")} Vi klättrar uppåt!`]), coins: COIN_LEVEL, big: true });
  }
  const un = unlockedAch();
  for (const a of ACHIEVEMENTS) {
    if (un[a.id] && !r.ach[a.id]) {
      r.ach[a.id] = 1; coins += COIN_ACH;
      mascotEvent({ mood: "love", title: `${a.icon} Nytt märke: ${a.name}`, text: a.desc, coins: COIN_ACH });
    }
  }
  const day = todayKey(), d = getDays()[day] || {};
  for (const ch of todaysChallenges(day)) {
    const k = day + ":" + ch.id;
    if (!r.chal[k] && ch.val(d) >= ch.goal) {
      r.chal[k] = Date.now(); coins += ch.coins;
      mascotEvent({ mood: "happy", title: "🎯 Utmaning klar!", text: `${ch.icon} ${ch.text}`, coins: ch.coins });
    }
  }
  saveRew(r);
  earnCoins(coins);
  for (const it of grantUnlocks()) mascotEvent({ mood: "love", title: "🎁 Ny pryl upplåst!", text: `${it.name} – för ${unlockText(it)}`, item: it });
  return coins;
}

// Anropas av awardPractice() i app.js för varje svar
function mascotAward({ ok, mult = 1, mastered, goalReached, firstToday }) {
  if (!getRew()) mascotFirstRun();
  let c = ok ? mult : 0;
  if (mastered) c += COIN_MASTER;
  if (firstToday) {
    const s = currentStreak(), b = 5 + Math.min(s, 10);
    c += b;
    mascotEvent(s >= 2
      ? { mood: "proud", title: `🔥 ${s} dagar i rad!`, text: mPick(["Streaken lever! Fortsätt så här!", "Du är ostoppbar! Vi ses imorgon också 🐙", `🔥 Det här är vanan som gör dig grym på ${cfg().name.toLowerCase()}.`]), coins: b, big: true }
      : { mood: "happy", title: "🔥 Dagens första svar!", text: "Streaken är igång. Kom tillbaka imorgon så växer den!", coins: b });
  }
  if (goalReached) {
    c += COIN_GOAL;
    mascotEvent({ mood: "celebrate", title: "🎯 Dagsmålet nått!", text: `${goalLabel()} idag. ${phr("nice")}`, coins: COIN_GOAL, big: true });
  }
  earnCoins(c);
  return { coins: c + mReconcile() };
}
function mPick(a) { return a[Math.floor(Math.random() * a.length)]; }

// ---------- Ritar maskoten ----------
const MOODS = {
  idle: { eyes: "open", mouth: "smile" },
  happy: { eyes: "happy", mouth: "big" },
  celebrate: { eyes: "star", mouth: "big", fx: "sparkle" },
  sad: { eyes: "sad", mouth: "sad", brows: "sad", fx: "tear" },
  wave: { eyes: "happy", mouth: "smile" },
  proud: { eyes: "happy", mouth: "smirk", brows: "proud", fx: "fire" },
  sleepy: { eyes: "closed", mouth: "o", fx: "zzz" },
  love: { eyes: "heart", mouth: "big", fx: "hearts" },
  think: { eyes: "open", mouth: "flat", brows: "think", fx: "think" },
  shock: { eyes: "shock", mouth: "o", fx: "sweat" }
};
// Okto: lågpolygon i lila (huvud och armar finns i okto.js), stora vita ögon med mörka pupiller och en liten mun
const INK = "#1c1033", EYE_X = [75.5, 124.5], EYE_Y = 81, SKIN = "#8f66ee", SKIN2 = "#5a35b8";
// Ett öga: vitt med skugga, mörk pupill och två glansprickar. lid = hur långt ner ögonlocket går (0–1), tilt = lutning
const EYE = (cx, { lid = 0, tilt = 0, dy = 0 } = {}) => {
  const dx = cx < 100 ? 1.6 : -1.6, y = EYE_Y, id = `me${cx < 100 ? "l" : "r"}{U}`;
  return `<ellipse cx="${cx}" cy="${y}" rx="15.4" ry="17" fill="url(#mi{U})"/>` +
    `<g class="m-pupils"><ellipse cx="${cx + dx}" cy="${y + .8 + dy}" rx="10.4" ry="12" fill="#241a3d"/><circle cx="${cx + dx - 3.4}" cy="${y - 4 + dy}" r="3.7" fill="#fff"/><circle cx="${cx + dx + 3.6}" cy="${y + 5 + dy}" r="1.8" fill="#fff"/></g>` +
    (lid ? `<clipPath id="${id}"><ellipse cx="${cx}" cy="${y}" rx="16" ry="17.6"/></clipPath><g clip-path="url(#${id})"><g transform="rotate(${cx < 100 ? tilt : -tilt} ${cx} ${y})"><rect x="${cx - 24}" y="${y - 40}" width="48" height="${(23 + lid * 34).toFixed(1)}" fill="${SKIN}"/><path d="M${cx - 24} ${(y - 17 + lid * 34).toFixed(1)} h48" stroke="${SKIN2}" stroke-width="2.4"/></g></g>` : "");
};
const EYES2 = (o) => EYE(EYE_X[0], o) + EYE(EYE_X[1], o), [EXL, EXR] = EYE_X;
const EYES = {
  open: `<g class="m-blink">${EYES2()}</g>`,
  happy: `<path d="M${EXL - 14} 86 Q${EXL} 66 ${EXL + 14} 86 M${EXR - 14} 86 Q${EXR} 66 ${EXR + 14} 86" stroke="${INK}" stroke-width="5.4" fill="none" stroke-linecap="round"/>`,
  closed: `<path d="M${EXL - 14} 81 Q${EXL} 92 ${EXL + 14} 81 M${EXR - 14} 81 Q${EXR} 92 ${EXR + 14} 81" stroke="${INK}" stroke-width="5" fill="none" stroke-linecap="round"/>`,
  sad: EYES2({ lid: .2, tilt: -14, dy: 2 }),
  star: EYE_X.map(x => `<path d="${mStar(x, 81, 17)}" fill="#ffd43b" stroke="#e8a200" stroke-width="2" stroke-linejoin="round"/>`).join(""),
  heart: EYE_X.map(x => `<path d="${mHeart(x, 83, 13.5)}" fill="#ff4d6d" stroke="#fff" stroke-width="1.6"/>`).join(""),
  shock: EYE_X.map(x => `<ellipse cx="${x}" cy="80" rx="17" ry="19" fill="#fff"/><circle cx="${x}" cy="80" r="5.6" fill="${INK}"/><circle cx="${x - 1.8}" cy="78" r="1.8" fill="#fff"/>`).join("")
};
const BROWS = {
  sad: `<path d="M61 63 L83 55 M139 63 L117 55" stroke="${SKIN2}" stroke-width="5" stroke-linecap="round"/>`,
  proud: `<path d="M60 58 L85 63 M115 63 L140 58" stroke="${SKIN2}" stroke-width="5" stroke-linecap="round"/>`,
  think: `<path d="M61 57 Q75 48 89 56 M112 61 L138 61" stroke="${SKIN2}" stroke-width="5" stroke-linecap="round" fill="none"/>`
};
const CHEEKS = `<ellipse cx="59" cy="101" rx="7.5" ry="4.6" fill="#ff7fa8" opacity=".6"/><ellipse cx="141" cy="101" rx="7.5" ry="4.6" fill="#ff7fa8" opacity=".6"/>`;
const mLine = d => `<path d="${d}" stroke="${INK}" stroke-width="3.6" fill="none" stroke-linecap="round"/>`;
const MOUTHS = {
  smile: mLine("M92 99 Q100 109 108 99"), sad: mLine("M92 107 Q100 98 108 107"), flat: mLine("M94 103 L106 102"), smirk: mLine("M92 101 Q102 109 109 98"),
  big: `<path d="M88 97 Q100 101 112 97 Q111 115 100 115 Q89 115 88 97 Z" fill="${INK}"/><path d="M93 110 Q100 104 107 110 Q104 114.5 100 114.5 Q96 114.5 93 110 Z" fill="#ff7fa8"/>`,
  o: `<ellipse cx="100" cy="105" rx="5" ry="6.4" fill="${INK}"/>`
};
// Utan tillbehör håller Okto en penna och ett pluggkort. Med ett tillbehör på sig håller Okto bara det.
const HOLD_PEN = `<g class="m-pen" transform="translate(-4 -14) rotate(-14 40 138)"><path d="M35.5 122 H44.5 V160 H35.5 Z" fill="#ffc233"/><path d="M41.5 122 H44.5 V160 H41.5 Z" fill="#e09a12"/><path d="M35.5 122 L40 110 L44.5 122 Z" fill="#f3d3a4"/><path d="M38.5 114 L40 110 L41.5 114 Z" fill="#33293f"/><rect x="35.5" y="160" width="9" height="4" fill="#c4c9d4"/><rect x="35.5" y="164" width="9" height="6" rx="2" fill="#ff8fa3"/></g>`;
const HOLD_CARD = `<g transform="translate(3 -14) rotate(9 168 132)"><rect x="155" y="109" width="32" height="42" rx="2.5" transform="rotate(7 171 130)" fill="#ffc94d"/><rect x="152" y="110" width="32" height="42" rx="2.5" fill="#fff8ea"/><path d="M158 120 H178" stroke="#4b3a86" stroke-width="3.4"/><path d="M160 129 H176 M158 137 H178" stroke="#c9bfe4" stroke-width="3"/></g>`;
const FX = {
  tear: `<path class="m-tear" d="M86 92 Q81 101 86 105 Q91 101 86 92 Z" fill="#74c0fc"/>`,
  zzz: `<g class="m-zzz" font-family="Arial,sans-serif" font-weight="900" fill="#74c0fc"><text x="150" y="16" font-size="16">z</text><text x="162" y="2" font-size="20">z</text><text x="176" y="-14" font-size="25">Z</text></g>`,
  sparkle: `<g class="m-sparkle"><path d="${mStar(30, 40, 9, 0.35)}" fill="#ffd43b"/><path d="${mStar(172, 30, 11, 0.35)}" fill="#ffd43b"/><path d="${mStar(178, 120, 7, 0.35)}" fill="#ff6b9d"/><path d="${mStar(22, 130, 7, 0.35)}" fill="#74c0fc"/></g>`,
  hearts: `<g class="m-hearts"><path d="${mHeart(30, 40, 8)}" fill="#ff4d6d"/><path d="${mHeart(172, 26, 10)}" fill="#ff6b9d"/><path d="${mHeart(180, 110, 6)}" fill="#ff4d6d"/></g>`,
  fire: `<text class="m-fire" x="170" y="34" font-size="30" text-anchor="middle">🔥</text>`,
  think: `<g class="m-think" font-family="Arial,sans-serif" font-weight="900"><circle cx="160" cy="34" r="4" fill="#dee2e6"/><circle cx="170" cy="20" r="6" fill="#dee2e6"/><text x="182" y="6" font-size="28" fill="#748ffc" text-anchor="middle">?</text></g>`,
  sweat: `<path class="m-sweat" d="M158 46 Q152 56 158 60 Q164 56 158 46 Z" fill="#74c0fc"/>`
};
// Prylarna i ansiktet ritas för ögon i (78,81)/(122,81) och görs lite större, så att de täcker Oktos ögon.
// Prylarna i handen ritas med greppet i (148,186) och flyttas till armen. "covers" (prylen) = Oktos egna ögon ritas inte.
const FACE_AT = "translate(100 81) scale(1.114) translate(-100 -81)", HAND_AT = "translate(16 -44)";
let mascotUid = 0;
function mascotSVG(mood = "idle", equip = getWardrobe().equip) {
  const m = MOODS[mood] || MOODS.idle, u = ++mascotUid;
  // Samma 3D-figur som i garderoben, som stillbild (okto3d-vy.js). Resten av funktionen är reserven för enheter utan WebGL.
  if (typeof ovOn === "function" && ovOn()) return `<svg viewBox="0 -34 200 252" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
<ellipse class="m-shadow" cx="100" cy="190" rx="54" ry="6" fill="rgba(0,0,0,.16)"/>
${typeof cosmicAura === "function" ? cosmicAura(equip).replaceAll("{U}", u) : ""}
<g class="m-all">${ovImage(MOODS[mood] ? mood : "idle", equip)}</g>
${m.fx && m.fx !== "tear" && m.fx !== "sweat" ? `<g transform="translate(0 14)">${FX[m.fx]}</g>` : ""}
</svg>`;
  const part = slot => ITEM_BY_ID[equip?.[slot]];
  const svg = it => it ? it.svg.replaceAll("{U}", u) : "";
  const body = part("body");
  const O = OKTO_ART, face = part("face"), hand = part("hand");
  // Tröjans ärm på en lyft arm
  const sleeve = d => body?.sleeve ? `<path d="${d}" fill="${body.sleeve}"/>${body.cuff ? `<path d="${d}" fill="none" stroke="${body.cuff}" stroke-width="1.6"/>` : ""}` : "";
  return `<svg viewBox="0 -34 200 252" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
<defs><radialGradient id="mi{U}" cx=".4" cy=".35" r=".75"><stop offset=".55" stop-color="#fff"/><stop offset="1" stop-color="#cfc3ee"/></radialGradient></defs>
<ellipse class="m-shadow" cx="100" cy="211" rx="62" ry="6.5" fill="rgba(0,0,0,.16)"/>
${typeof cosmicAura === "function" ? cosmicAura(equip) : ""}
<g class="m-all">
  ${body?.back || ""}
  <g class="m-legs-l">${O.legL}</g>
  <g class="m-legs-r">${O.legR}</g>
  ${svg(body)}
  <g class="m-arm m-arm-l">${O.armL}${sleeve(O.sleeveL)}${hand ? "" : HOLD_PEN}${O.tipL}</g>
  <g class="m-arm m-arm-r">${O.armR}${sleeve(O.sleeveR)}${hand ? `<g transform="${HAND_AT}">${svg(hand)}</g>` : HOLD_CARD}${O.tipR}</g>
  <g class="m-head">
    ${O.head}${CHEEKS}
    ${face?.covers ? "" : EYES[m.eyes] + (BROWS[m.brows] || "")}
    ${MOUTHS[m.mouth]}
    ${face ? `<g transform="${FACE_AT}">${svg(face)}</g>` : ""}${svg(part("head"))}
    ${m.fx === "tear" || m.fx === "sweat" ? FX[m.fx] : ""}
  </g>
</g>
${m.fx && m.fx !== "tear" && m.fx !== "sweat" ? FX[m.fx] : ""}
</svg>`.replaceAll("{U}", u);
}
// Ett element med maskoten. cls: t.ex. "mini", "big"
function mascotEl(mood = "idle", cls = "", equip) {
  const d = el("div", "mascot " + cls);
  d.dataset.mood = mood;
  d.innerHTML = mascotSVG(mood, equip);
  return d;
}
function setMood(elem, mood, equip) {
  if (!elem) return;
  elem.dataset.mood = mood;
  elem.innerHTML = mascotSVG(mood, equip);
  if (elem._o3) ovMood(elem, mood, equip);
}
function mascotMini(mood) { return mascotEl(mood, "mini"); }
// Raritetens färg som bakgrund (chest.js)
function rarCls(it) { return typeof itemRarity === "function" ? " r-" + itemRarity(it).id : ""; }
function rarTag(it) { return typeof itemRarity === "function" ? el("span", "rar-tag r-" + itemRarity(it).id, itemRarity(it).name) : ""; }
function rarLvl(it) { return typeof itemRarity === "function" ? itemRarity(it).lvl : 0; }
function itemIcon(it) {
  const d = el("span", "item-icon");
  d.innerHTML = `<svg viewBox="${it.view || SLOT_VIEW[it.slot]}" aria-hidden="true">${((it.back || "") + it.svg).replaceAll("{U}", "i" + (++mascotUid))}</svg>`;
  return d;
}

// ---------- Popup-händelser (visas när du inte är mitt i en övning) ----------
const MASCOT_CALM = new Set(["home", "adv", "adv-done", "done", "swipe-done", "ach", "mascot", "mycards", "deck", "list", "settings", "cats"]);
let mQueue = [], mShowing = false;
function mascotEvent(ev) {
  if (mQueue.length >= 6) mQueue.splice(1, 1);   // inget popup-regn
  mQueue.push(ev);
  setTimeout(pumpMascot, 350);
}
function pumpMascot() {
  if (mShowing || !mQueue.length) return;
  if (!MASCOT_CALM.has(currentView) || document.body.classList.contains("login-mode")) return;
  showMascotPop(mQueue.shift());
}
function showMascotPop(ev) {
  mShowing = true;
  const bg = el("div", "mpop-bg"), card = el("div", "mpop" + (ev.big ? " big" : ""));
  const fig = mascotEl(ev.mood || "happy", "pop-fig");
  card.append(fig, el("h3", "", ev.title || ""));
  if (ev.text) card.append(el("p", "", ev.text));
  if (ev.item) {
    const tile = el("div", "mpop-item");
    tile.append(itemIcon(ev.item), el("b", "", ev.item.name));
    card.append(tile);
  }
  if (ev.coins) card.append(el("div", "mpop-coins", `+${ev.coins} 🪙`));
  const row = el("div", "mpop-row");
  if (ev.item && owns(ev.item.id)) {
    const wear = el("button", "btn good", "Ta på");
    wear.onclick = e => { e.stopPropagation(); equipItem(ev.item.id, true); close(); };
    row.append(wear);
  }
  const ok = el("button", "btn" + (ev.item ? " secondary" : " good"), ev.button || "Fortsätt");
  row.append(ok);
  card.append(row);
  bg.append(card);
  document.body.append(bg);
  requestAnimationFrame(() => bg.classList.add("show"));
  if (ev.mood === "celebrate" || ev.mood === "love") setTimeout(() => burst(fig, ev.mood === "love" ? ["💖", "✨", "💛", "⭐"] : ["🎉", "⭐", "✨", "🎊", "🪙"], 20), 250);
  let closed = false;
  const timer = ev.item ? null : setTimeout(close, ev.big ? 6000 : 4200);
  function close() {
    if (closed) return;
    closed = true; clearTimeout(timer);
    bg.classList.remove("show");
    setTimeout(() => { bg.remove(); mShowing = false; refreshMascotBits(); setTimeout(pumpMascot, 200); }, 220);
  }
  ok.onclick = e => { e.stopPropagation(); close(); };
  bg.onclick = e => { if (e.target === bg) close(); };
  ok.focus();
}

// ---------- Utrusta ----------
function equipItem(id, on = true) {
  const it = ITEM_BY_ID[id], w = getWardrobe();
  if (!it || !w.owned[id]) return;
  w.equip[it.slot] = on ? id : (w.equip[it.slot] === id ? "" : w.equip[it.slot]);
  saveWardrobe(w);
  refreshMascotBits();
}
function buyItem(id) {
  const it = ITEM_BY_ID[id];
  if (!it || !it.price || owns(id)) return false;
  if (getCoins() < it.price) return false;
  const w = getWardrobe();
  w.owned[id] = { ts: Date.now(), paid: it.price };
  w.equip[it.slot] = id;
  saveWardrobe(w);
  return true;
}

// ---------- Vad Lía säger på startsidan ----------
function homeMood() {
  const h = new Date().getHours(), today = todayCount(), st = currentStreak(), G = goalInfo();
  const name = mascotName();
  if (h >= 23 || h < 5) return ["sleepy", today ? "Zzz… bra jobbat idag. Dags att sova? 😴" : "Zzz… det är sent. Ett par kort och sen sängen?"];
  if (!today && h >= 17 && st > 0) return ["sad", `Vi har inte övat idag än 🥺 Din streak på ${st} ${st === 1 ? "dag" : "dagar"} vill inte brinna ut!`];
  if (!today) return ["wave", mPick([`${phr("hi")} Jag är ${name}. Ska vi köra en runda?`, `${phr("morning")} Redo för lite ${cfg().name.toLowerCase()}?`, "Hej igen! Dina kort längtar efter dig 📚"])];
  if (G.done) return ["proud", mPick(["Dagsmålet är klart! 🎯 Du är grym.", `${phrPick("praise")} Allt du gör nu är bonus 🐙`])];
  return ["happy", `${G.n}/${G.goal} ${G.word} idag – ${G.left} kvar till dagsmålet!`];
}
// Vad Okto säger när du klappar den – på konfigens språk, svenska för ämnen
function tapLines() {
  const base = ["Pssst… butiken har nya grejer 👀", "Plugga lite till så fylls kistan 🎁", "Åtta armar och ändå bara en penna 🐙", "Blubb blubb! 🐙", "Visste du att bläckfiskar har tre hjärtan? 🐙", phr("hi"), ...phr("cheer")];
  if (phraseLang() === "es") base.push("¡Qué guay!", "¿Qué tal?", "¡Blub! … menar jag, ¡olé!");
  return base;
}

// Kortet överst på startsidan
function renderHomeMascot() {
  const box = view.querySelector("#homeMascot");
  if (!box) return;
  box.innerHTML = "";
  const [mood, text] = homeMood();
  const fig = mascotEl(mood, "home-fig");
  const figBtn = el("button", "hm-fig");
  figBtn.title = `Klappa ${mascotName()}`;
  figBtn.append(fig);
  const side = el("div", "hm-side");
  const bubble = el("div", "hm-bubble", text);
  // Kistan med XP-mätaren är en bubbla ovanför dokumentbubblan (chest.js). Mynt, garderob och utmaningar finns när du sveper åt höger.
  side.append(bubble);
  box.append(figBtn, side);
  figBtn.onclick = () => {
    const m = mPick(["happy", "love", "wave", "celebrate", "shock", "think"]);
    setMood(fig, m);
    bubble.textContent = mPick(tapLines());
    playClass(bubble, "pop");
    if (m === "love") burst(figBtn, ["💖", "✨"], 8);
    clearTimeout(figBtn._t);
    figBtn._t = setTimeout(() => { if (alive(fig)) { const [m0] = homeMood(); setMood(fig, m0); } }, 2600);
  };
  if (typeof ovLive === "function") ovLive(fig);
  playClass(fig, "bounce-in");
}
function refreshMascotBits() {
  if (currentView === "home") { renderHomeMascot(); mvSoft?.(); }   // garderoben är sidan bredvid startsidan
  if (currentView === "mascot" && typeof mvRefresh === "function") mvRefresh();
  const c = view.querySelector("#advCoins");
  if (c) c.textContent = getCoins();
}

// ---------- Vyn: inventory, butik och utmaningar ----------
let mvRefresh = null, mvSoft = null;
function showMascot(tab = "inv") {
  titleEl.textContent = `${mascotName()} 🐙`;
  goBack = showHome; reopen = () => showMascot(tab);
  render("tpl-mascot", "mascot");
  let filter = "all", tryOn = null, shopMode = "items", invMode = "items";      // tryOn = pryl du provar i butiken
  const trade = { picks: [], result: null };                                     // Byt upp: valda prylar och det du fick
  const fig = $("#mvFig"), body = $("#mvBody");
  const stageMood = () => tryOn ? "happy" : "idle";
  function equipWith() { const e = { ...getWardrobe().equip }; if (tryOn) e[tryOn.slot] = tryOn.id; return e; }
  function drawStage() {
    setMood(fig, fig.dataset.mood === "love" ? "love" : stageMood(), equipWith());
    $("#mvCoins").textContent = getCoins();
    $("#mvName").textContent = mascotName() + " ✏️";
    const slots = $("#mvSlots"); slots.innerHTML = "";
    const eq = getWardrobe().equip;
    for (const s of SLOTS) {
      const it = ITEM_BY_ID[eq[s.id]];
      const b = el("button", "inv-slot" + (it ? " filled" + rarCls(it) : ""));
      b.title = it ? `${s.name}: ${it.name} – tryck för att ta av` : `${s.name}: tomt`;
      if (it) b.append(itemIcon(it)); else b.append(el("span", "slot-ghost", s.icon));
      b.append(el("small", "", s.name));
      b.onclick = () => { if (it) { equipItem(it.id, false); playClass(b, "pop"); } else { tab = "inv"; filter = s.id; drawTabs(); } };
      slots.append(b);
    }
  }
  function filterChips() {
    const row = el("div", "chips inv-filter");
    for (const [id, name] of [["all", "Alla"], ...SLOTS.map(s => [s.id, s.icon + " " + s.name])]) {
      const c = el("button", "chip" + (filter === id ? " active" : ""), name);
      c.onclick = () => { filter = id; drawTabs(); };
      row.append(c);
    }
    return row;
  }
  function drawInv() {
    // Mina prylar eller Byt upp (5 → 1)
    if (typeof itemRarity === "function") {
      const seg = el("div", "shop-seg inv-seg");
      for (const [id, label] of [["items", "🎒 Mina prylar"], ["trade", "🔄 Byt upp 5 → 1"]]) {
        const b = el("button", "shop-seg-b" + (invMode === id ? " on" : ""), label); b.type = "button";
        b.onclick = () => { if (invMode === id) return; invMode = id; trade.picks = []; trade.result = null; drawTabs(); };
        seg.append(b);
      }
      body.append(seg);
      if (invMode === "trade") return drawTrade();
    }
    const w = getWardrobe(), mine = ITEMS.filter(it => w.owned[it.id] && (filter === "all" || it.slot === filter)).sort((a, b) => rarLvl(b) - rarLvl(a));
    const total = ITEMS.filter(it => filter === "all" || it.slot === filter).length;
    body.append(filterChips(), el("p", "muted small", `Du har ${mine.length} av ${total} prylar. Tryck för att ta på eller av – en per plats, precis som rustningen i Minecraft.`));
    // Kosmiska krafter som gäller just nu (prylarna bläckfisken har på sig)
    if (typeof cosActive === "function") {
      const act = cosActive(), set = cosSetOn();
      if (act.length) {
        const box = el("div", "cos-powers");
        box.append(el("b", "", "🌌 Kosmiska krafter just nu"));
        for (const it of act) { const r = el("div", "cos-pw"); r.append(itemIcon(it), el("span", "", `${it.name}: ${it.perk}`)); box.append(r); }
        if (set) box.append(el("div", "cos-pw set", "✨ Hela setet: norrsken och dubbel XP på dagens 10 första rätta svar"));
        else if (act.length < 4) box.append(el("small", "", `Ha alla fyra kosmiska på dig för en bonus (${act.length}/4).`));
        body.append(box);
      }
    }
    const grid = el("div", "inv-grid");
    for (const [i, it] of mine.entries()) {
      const on = w.equip[it.slot] === it.id;
      const b = el("button", "inv-cell" + rarCls(it) + (on ? " on" : ""));
      b.dataset.it = it.id;
      b.style.setProperty("--i", Math.min(i, 18));
      b.title = `${it.name} (${SLOTS.find(s => s.id === it.slot).name}, ${typeof itemRarity === "function" ? itemRarity(it).name : ""})` + (on ? " – på" : "");
      b.append(itemIcon(it), el("small", "", it.name));
      b.onclick = () => {
        const on = getWardrobe().equip[it.slot] === it.id;
        equipItem(it.id, !on); setMood(fig, on ? "think" : "happy", equipWith()); playClass(fig, "pop");
        if (it.cosmic) { toast(on ? `${it.name}: kraften är av` : `🌌 ${it.perk}`); drawTabs(); }
      };
      grid.append(b);
    }
    // Tomma rutor så att det ser ut som ett riktigt inventory
    const pad = Math.max(12, Math.ceil((mine.length + 1) / 6) * 6) - mine.length;
    for (let i = 0; i < pad; i++) grid.append(el("div", "inv-cell empty"));
    body.append(grid);
    if (!mine.length) body.append(el("p", "muted", "Tomt än så länge – öppna kistor 🎁, köp något i 🛒 Butiken eller lås upp prylar med märken och utmaningar."));
  }
  // ---------- Byt upp: 5 prylar med samma raritet → 1 slumpad pryl med en raritet högre ----------
  function drawTrade() {
    const w = getWardrobe();
    const picks = trade.picks.filter(id => w.owned[id]);
    trade.picks = picks;
    const rar = picks.length ? itemRarity(ITEM_BY_ID[picks[0]]) : null;
    const nextRar = rar ? RARITIES[rar.lvl + 1] : null;
    const box = el("div", "tu");
    // Fem rutor = en ruta
    const row = el("div", "tu-row");
    for (let i = 0; i < 5; i++) {
      const id = picks[i], it = id && ITEM_BY_ID[id];
      const c = el("button", "tu-slot" + (it ? " filled" + rarCls(it) : ""));
      c.type = "button";
      if (it) { c.append(itemIcon(it)); c.title = `${it.name} – tryck för att ta bort`; c.onclick = () => { trade.picks.splice(i, 1); trade.result = null; drawTabs(); }; }
      else { c.disabled = true; c.append(el("span", "tu-n", String(i + 1))); }
      row.append(c);
    }
    row.append(el("span", "tu-eq", "="));
    const res = el("div", "tu-slot tu-res");
    const shown = trade.result && ITEM_BY_ID[trade.result];
    if (shown) { res.classList.add("filled", ...rarCls(shown).trim().split(" ")); res.append(itemIcon(shown)); res.title = shown.name; }
    else if (nextRar) { res.classList.add("r-" + nextRar.id, "tu-next"); res.append(el("span", "tu-q", "?")); }
    else res.append(el("span", "tu-q", "?"));
    row.append(res);
    box.append(row);
    // Vad som händer
    const can = picks.length === 5 && nextRar && tradePool(nextRar.id).length;
    const info = el("p", "tu-info muted small");
    if (shown && !picks.length) { info.append(el("b", "", `Du fick ${shown.name}!`), document.createTextNode(` (${itemRarity(shown).name}) – den ligger i inventoryt.`)); info.classList.remove("muted"); }
    else if (!rar) info.textContent = "Välj 5 prylar med samma raritet. Du får en slumpad pryl med en raritet högre som du inte har.";
    else if (!nextRar) info.textContent = `${rar.name} är den högsta rariteten – den kan inte bytas upp.`;
    else if (!tradePool(nextRar.id).length) info.textContent = `Du har redan alla ${nextRar.name}-prylar – det finns inget att byta till.`;
    else if (nextRar.id === "cosmic") info.textContent = picks.length < 5 ? `Legendary → 🌌 Kosmisk: välj ${5 - picks.length} till. Kosmiska prylar finns aldrig i kistor – bara här.` : "Tryck på Omvandla så smälter de fem ihop till en kosmisk pryl!";
    else info.textContent = picks.length < 5 ? `${rar.name} → ${nextRar.name}: välj ${5 - picks.length} till.` : `Tryck på Omvandla så blir de fem till en slumpad ${nextRar.name}-pryl.`;
    const go = el("button", "adv-btn tu-go", "OMVANDLA");
    go.type = "button"; go.disabled = !can;
    go.onclick = () => tradeGo(row, res, go);
    box.append(info, go);
    // Dina prylar: alla – eller bara de som har samma raritet när du har valt en
    const left = ITEMS.filter(it => w.owned[it.id] && !picks.includes(it.id) && (!rar || itemRarity(it).id === rar.id)).sort((a, b) => rarLvl(a) - rarLvl(b));
    box.append(el("h3", "shop-h tu-h", rar ? `Dina ${rar.name}-prylar` : "Dina prylar"));
    const grid = el("div", "inv-grid");
    for (const [i, it] of left.entries()) {
      const r = itemRarity(it), top = r.lvl >= RARITIES.length - 1, on = w.equip[it.slot] === it.id;
      const b = el("button", "inv-cell" + rarCls(it) + (top ? " tu-off" : ""));
      b.type = "button"; b.style.setProperty("--i", Math.min(i, 18));
      b.title = top ? `${it.name} – ${r.name} kan inte bytas upp` : `${it.name} (${r.name})` + (on ? " – du har den på dig" : "");
      b.append(itemIcon(it), el("small", "", it.name));
      if (on) b.append(el("span", "tu-on", "PÅ"));
      b.onclick = () => {
        if (top) { toast(`${r.name} kan inte bytas upp`); playClass(b, "shake"); return; }
        if (trade.picks.length >= 5) { playClass(row, "shake"); return; }
        trade.picks.push(it.id); trade.result = null;
        sfx("select");
        drawTabs();
        playClass(view.querySelectorAll(".tu-slot")[trade.picks.length - 1], "pop");
      };
      grid.append(b);
    }
    body.append(box, grid);
    if (!left.length) body.append(el("p", "muted", rar ? `Du har inga fler ${rar.name}-prylar.` : "Du har inga prylar än – öppna kistor 🎁 eller köp något i 🛒 Butiken."));
  }
  // Prylar med rariteten som du inte har och som kan fås i kistor eller köpas
  function tradePool(rid) {
    const w = getWardrobe();
    if (rid === "cosmic") return typeof cosmicPool === "function" ? cosmicPool() : [];
    return chDroppable().filter(it => itemRarity(it).id === rid && !w.owned[it.id]);
  }
  async function tradeGo(row, res, go) {
    const ids = trade.picks.slice(0, 5), first = ITEM_BY_ID[ids[0]];
    if (ids.length < 5 || !first) return;
    const r = itemRarity(first), next = RARITIES[r.lvl + 1];
    if (!next || ids.some(id => itemRarity(ITEM_BY_ID[id]).id !== r.id)) return;
    const pool = tradePool(next.id);
    if (!pool.length) return;
    const cosmic = next.id === "cosmic";
    if (cosmic && !(await confirmDialog({ title: "Byta 5 Legendary?", text: "De fem Legendary-prylarna försvinner (du kan få dem igen i kistor) och blir en kosmisk pryl som du inte har.", ok: "🌌 Byt", cancel: "Avbryt", icon: "🌌" }))) return;
    const got = mPick(pool);
    // Sparas direkt: de fem försvinner (tas av om du har dem på dig) och den nya läggs till
    const w = getWardrobe();
    for (const id of ids) {
      const o = w.owned[id];
      if (!o) return;
      w.gone = (Number(w.gone) || 0) + (Number(o.paid) || 0);   // köpta prylar ger inte tillbaka mynt
      delete w.owned[id];
      const it = ITEM_BY_ID[id];
      if (w.equip[it.slot] === id) w.equip[it.slot] = "";
    }
    w.owned[got.id] = { ts: Date.now(), paid: 0, src: "trade" };
    saveWardrobe(w);
    trade.picks = []; trade.result = got.id;
    go.disabled = true;
    view.querySelectorAll(".inv-cell").forEach(c => { c.disabled = true; });
    // De fem flyger in i rutan till höger, som skakar – och visar den nya prylen
    const slots = [...row.querySelectorAll(".tu-slot.filled:not(.tu-res)")], rr = res.getBoundingClientRect();
    if (animOn()) {
      sfx("chest", { kind: "out" });
      await Promise.all(slots.map((s, i) => {
        const sr = s.getBoundingClientRect();
        return new Promise(ok => {
          s.animate([{ transform: "none", opacity: 1 }, { transform: `translate(${rr.left - sr.left}px, ${rr.top - sr.top}px) scale(.4)`, opacity: 0 }],
            { duration: 420, delay: i * 70, easing: "cubic-bezier(.5,0,.7,.4)", fill: "forwards" }).onfinish = ok;
        });
      }));
      res.classList.add("tu-shake");
      sfx("chest", { kind: "tease", lvl: next.lvl });
      await new Promise(ok => setTimeout(ok, 650));
    }
    if (cosmic && typeof cosmicReveal === "function") { await cosmicReveal(got); drawTabs(); refreshMascotBits(); return; }
    sfx("chest", { kind: "reveal", lvl: next.lvl });
    drawTabs();
    const nr = view.querySelector(".tu-res");
    if (nr) { playClass(nr, "tu-reveal"); if (animOn()) burst(nr, [next.c1, next.c2, "#ffffff", "#ffd43b"], 18); }
    refreshMascotBits();
  }
  function drawShop() {
    const w = getWardrobe();
    // Prylar eller uppgraderingar
    if (typeof perksPanel === "function") {
      const seg = el("div", "shop-seg");
      for (const [id, label] of [["items", "🛍️ Prylar"], ["perks", "⬆ Uppgraderingar"]]) {
        const b = el("button", "shop-seg-b" + (shopMode === id ? " on" : ""), label); b.type = "button";
        b.onclick = () => { if (shopMode === id) return; shopMode = id; tryOn = null; drawTabs(); };
        seg.append(b);
      }
      body.append(seg);
      if (shopMode === "perks") { body.append(perksPanel(() => drawTabs())); return; }
    }
    body.append(filterChips());
    const forSale = ITEMS.filter(it => it.price && !w.owned[it.id] && (filter === "all" || it.slot === filter)).sort((a, b) => a.price - b.price);
    body.append(el("h3", "shop-h", "🛒 Till salu"));
    if (!forSale.length) body.append(el("p", "muted", "Du har köpt allt här! 🎉"));
    const grid = el("div", "shop-grid");
    for (const [i, it] of forSale.entries()) {
      const b = el("button", "shop-cell" + rarCls(it) + (tryOn?.id === it.id ? " trying" : "") + (getCoins() < it.price ? " poor" : ""));
      b.style.setProperty("--i", Math.min(i, 18));
      const pic = el("span", "shop-pic"); pic.append(itemIcon(it));
      if (tryOn?.id === it.id) pic.append(el("span", "shop-try", "Provar"));
      b.append(pic, rarTag(it), el("b", "", it.name), el("span", "price", `🪙 ${it.price}`));
      b.onclick = () => { tryOn = tryOn?.id === it.id ? null : it; drawTabs(); playClass(fig, "pop"); };
      grid.append(b);
    }
    body.append(grid);
    // Prylar som bara finns i kistor
    const inChest = ITEMS.filter(it => it.chest && !w.owned[it.id] && (filter === "all" || it.slot === filter)).sort((a, b) => rarLvl(a) - rarLvl(b));
    if (inChest.length) {
      body.append(el("h3", "shop-h", "🎁 Bara i kistor"), el("p", "muted small", "De här går inte att köpa – de finns bara i kistorna du får när du pluggar. Tryck för att prova."));
      const g3 = el("div", "shop-grid");
      for (const [i, it] of inChest.entries()) {
        const b = el("button", "shop-cell chest-only" + rarCls(it) + (tryOn?.id === it.id ? " trying" : ""));
        b.style.setProperty("--i", Math.min(i, 18));
        const pic = el("span", "shop-pic"); pic.append(itemIcon(it));
        if (tryOn?.id === it.id) pic.append(el("span", "shop-try", "Provar"));
        b.append(pic, rarTag(it), el("b", "", it.name), el("span", "price", "🎁 Kista"));
        b.onclick = () => { tryOn = tryOn?.id === it.id ? null : it; drawTabs(); playClass(fig, "pop"); };
        g3.append(b);
      }
      body.append(g3);
    }
    // Kosmiska: finns inte i kistor – byt 5 Legendary mot 1
    const cos = ITEMS.filter(it => it.cosmic && !w.owned[it.id] && (filter === "all" || it.slot === filter));
    if (cos.length) {
      body.append(el("h3", "shop-h", "🌌 Kosmiska"), el("p", "muted small", "Över Legendary. De finns aldrig i kistor och går inte att köpa – byt 5 Legendary-prylar mot 1 i 🎒 Inventory → 🔄 Byt upp. Tryck för att prova."));
      const g4 = el("div", "shop-grid");
      for (const [i, it] of cos.entries()) {
        const b = el("button", "shop-cell chest-only" + rarCls(it) + (tryOn?.id === it.id ? " trying" : ""));
        b.style.setProperty("--i", Math.min(i, 18));
        const pic = el("span", "shop-pic"); pic.append(itemIcon(it));
        if (tryOn?.id === it.id) pic.append(el("span", "shop-try", "Provar"));
        b.append(pic, rarTag(it), el("b", "", it.name), el("small", "cos-perk-s", "⚡ " + it.perk), el("span", "price", "🔄 5 Legendary"));
        b.onclick = () => { tryOn = tryOn?.id === it.id ? null : it; drawTabs(); playClass(fig, "pop"); };
        g4.append(b);
      }
      body.append(g4);
    }
    const locked = ITEMS.filter(it => !it.price && !it.chest && !it.cosmic && !w.owned[it.id] && (filter === "all" || it.slot === filter));
    if (locked.length) {
      body.append(el("h3", "shop-h", "🔒 Belöningar"), el("p", "muted small", "De här går inte att köpa – de låses upp med märken och utmaningar."));
      const g2 = el("div", "shop-grid");
      for (const [i, it] of locked.entries()) {
        const b = el("button", "shop-cell locked" + rarCls(it) + (tryOn?.id === it.id ? " trying" : ""));
        b.style.setProperty("--i", Math.min(i, 18));
        const pic = el("span", "shop-pic"); pic.append(itemIcon(it), el("span", "shop-lock", "🔒"));
        if (tryOn?.id === it.id) pic.append(el("span", "shop-try", "Provar"));
        b.append(pic, rarTag(it), el("b", "", it.name), el("span", "price", unlockText(it)));
        b.onclick = () => { tryOn = tryOn?.id === it.id ? null : it; drawTabs(); };
        g2.append(b);
      }
      body.append(g2);
    }
  }
  function drawBuyBar() {
    const bar = $("#mvBuy");
    bar.innerHTML = "";
    bar.classList.toggle("hidden", !tryOn);
    if (!tryOn) return;
    const it = tryOn;
    bar.append(itemIcon(it));
    const info = el("div", "buy-info");
    info.append(el("b", "", it.name), el("small", "muted", it.price ? "Du provar den nu" : it.cosmic ? `⚡ ${it.perk} · byt 5 Legendary mot 1 i Inventory → Byt upp` : it.chest ? `${typeof itemRarity === "function" ? itemRarity(it).name + " – " : ""}finns bara i kistor 🎁` : "Lås upp: " + unlockText(it)));
    bar.append(info);
    if (it.price) {
      const lack = it.price - getCoins();
      const buy = el("button", "btn good", lack > 0 ? `${lack} 🪙 till` : `Köp för ${it.price} 🪙`);
      buy.disabled = lack > 0;
      buy.onclick = () => {
        if (!buyItem(it.id)) return;
        tryOn = null;
        burst(buy, ["🪙", "✨", "🎉", "💛"], 16);
        toast(`🛍️ Du köpte ${it.name}!`);
        setMood(fig, "love", equipWith());
        fig.dataset.mood = "love";
        setTimeout(() => { if (alive(fig)) { fig.dataset.mood = "idle"; drawStage(); } }, 2200);
        drawTabs();
      };
      bar.append(buy);
    }
    const x = el("button", "btn-small", "✕");
    x.title = "Sluta prova";
    x.onclick = () => { tryOn = null; drawTabs(); };
    bar.append(x);
  }
  function drawChal() {
    const day = todayKey(), d = getDays()[day] || {}, r = getRew() || { chal: {} };
    body.append(el("h3", "shop-h", "🎯 Dagens utmaningar"), el("p", "muted small", "Tre nya varje dag. Klara dem för mynt – och lås upp specialprylar."));
    const list = el("div", "chal-list");
    for (const [i, ch] of todaysChallenges(day).entries()) {
      const v = Math.min(ch.val(d), ch.goal), done = !!r.chal[day + ":" + ch.id] || v >= ch.goal;
      const row = el("div", "chal-row" + (done ? " done" : ""));
      row.style.setProperty("--i", i);
      const bar = el("div", "chal-bar"); const fill = el("i"); fill.style.width = Math.round(100 * v / ch.goal) + "%"; bar.append(fill);
      const txt = el("div", "chal-txt");
      txt.append(el("b", "", `${ch.icon} ${ch.text}`), bar, el("small", "muted", `${v} / ${ch.goal}`));
      row.append(txt, el("span", "chal-rew", done ? "✓" : `🪙 ${ch.coins}`));
      list.append(row);
    }
    body.append(list);
    const n = challengesDone();
    body.append(el("h3", "shop-h", "🏆 Utmaningsbelöningar"), el("p", "muted small", `Du har klarat ${n} ${n === 1 ? "utmaning" : "utmaningar"} totalt.`));
    const g = el("div", "chal-unlocks");
    for (const [i, it] of ITEMS.filter(x => x.chal).sort((a, b) => a.chal - b.chal).entries()) {
      const got = owns(it.id);
      const row = el("div", "chal-unlock" + (got ? " got" : ""));
      row.style.setProperty("--i", i);
      row.append(itemIcon(it), el("b", "", it.name), el("small", "muted", got ? "✓ Upplåst" : `${Math.min(n, it.chal)} / ${it.chal}`));
      g.append(row);
    }
    body.append(g);
  }
  function drawTabs() {
    view.querySelectorAll("[data-tab]").forEach(b => b.classList.toggle("active", b.dataset.tab === tab));
    if (tab !== "shop") tryOn = null;
    body.innerHTML = "";
    reopen = () => showMascot(tab);
    if (tab === "inv") drawInv(); else if (tab === "shop") drawShop(); else drawChal();
    drawStage(); drawBuyBar();
  }
  view.querySelectorAll("[data-tab]").forEach(b => b.onclick = () => { tab = b.dataset.tab; drawTabs(); });
  $("#mvName").onclick = () => {
    const n = prompt("Vad ska din maskot heta?", mascotName());
    if (n === null) return;
    const w = getWardrobe(); w.name = n.trim().slice(0, 20) || MASCOT_DEFAULT_NAME; saveWardrobe(w);
    titleEl.textContent = `${w.name} 🐙`; drawStage();
  };
  fig.onclick = () => { setMood(fig, mPick(["happy", "love", "wave", "celebrate"]), equipWith()); setTimeout(() => alive(fig) && setMood(fig, stageMood(), equipWith()), 1800); };
  mvRefresh = drawTabs;
  // Kläderna har bytts: uppdatera rutorna och bockarna utan att rita om hela listan
  mvSoft = () => {
    if (!alive(fig)) return;
    const w = getWardrobe(), cells = [...body.querySelectorAll(".inv-cell[data-it]")];
    if (tab !== "inv" || invMode === "trade" || filter === "all" && cells.length !== ITEMS.filter(it => w.owned[it.id]).length) return drawTabs();
    for (const c of cells) c.classList.toggle("on", w.equip[ITEM_BY_ID[c.dataset.it].slot] === c.dataset.it);
    drawStage();
  };
  drawTabs();
  if (typeof ovLive === "function") ovLive(fig, { stage: fig.closest(".m-stage") });   // dra för att snurra
}

// ---------- Kopplingar till resten av appen ----------
// Anropas av render() i app.js varje gång vyn byts
function mascotViewChange(name) {
  setTimeout(() => {
    if (currentView !== name) return;
    if (name === "home") renderHomeMascot();
    if (name === "adv") {
      const c = view.querySelector("#advCoins");
      if (c) c.textContent = getCoins();
    }
    if (name === "done") {
      // Klart-skärmen efter en övning: Lía i stället för en emoji
      const big = view.querySelector(".done .big");
      if (big && !big.querySelector(".mascot")) {
        const e = big.textContent.trim(), mood = e === "🎉" ? "celebrate" : e === "💪" ? "happy" : "think";
        big.textContent = ""; big.classList.add("has-mascot"); big.append(mascotEl(mood, "done-fig"));
      }
    }
    if (name === "adv-done") {
      const fig = view.querySelector("#advDoneFig");
      if (fig && !fig.querySelector(".mascot")) {
        const e = fig.textContent.trim(), mood = e === "💔" ? "sad" : e === "🏆" ? "proud" : "celebrate";
        fig.textContent = ""; fig.classList.add("has-mascot"); fig.append(mascotEl(mood, "done-fig"));
      }
    }
    setTimeout(pumpMascot, 500);
  }, 0);
}
// Hälsning när du loggar in, och första gången du öppnar appen varje dag
let mascotIntroShown = false;
function mascotGreet(afterLogin = false) {
  const today = todayKey();
  if (mascotIntroShown) return;   // presentationen har just visats
  if (!afterLogin && load("app.mGreet", "") === today) return;
  save("app.mGreet", today);
  const name = mascotName(), st = currentStreak();
  const yest = new Date(); yest.setDate(yest.getDate() - 1);
  const days = getDays(), lost = !days[todayKey(yest)]?.n && !days[today]?.n && getTotals().bestStreak >= 2 && Object.keys(days).length > 1;
  if (lost && !afterLogin) {
    mascotEvent({ mood: "sad", title: "Streaken brann ut 😢", text: `Ingen fara – vi startar en ny idag! Svara på ett kort så tänder vi elden igen.` });
    return;
  }
  const h = new Date().getHours(), hi = h < 10 ? phr("morning") : h < 18 ? phr("hi") : phr("night");
  mascotEvent({ mood: "wave", title: `${hi} 👋`, text: afterLogin
    ? `Jag är ${name}, din pluggkompis. Kul att du är här – nu kör vi!`
    : st ? `Du har ${st} ${st === 1 ? "dag" : "dagar"} i rad. Ska vi göra det ${st + 1}? 🔥` : `Jag har saknat dig! Ska vi plugga lite?` });
}

// Start
(function mascotInit() {
  const first = mascotFirstRun();
  if (first) {
    mascotEvent({ mood: "wave", big: true, title: `${phr("hi")} Jag är ${mascotName()} 🐙`,
      text: "En liten bläckfisk som pluggar med dig – med åtta armar att räcka upp! När du övar fylls kistan 🎁 med XP – öppna den för coola prylar till mig! Du tjänar också 🪙 mynt till butiken och låser upp specialprylar med märken och utmaningar.",
      coins: coinsEarned(), button: phr("go") });
    mascotIntroShown = true;
    save("app.mGreet", todayKey());
  } else {
    mReconcile();
    const loggedIn = !(typeof syncOn === "function" && syncOn()) || (typeof syncToken === "function" && syncToken());
    if (loggedIn) mascotGreet(false);
  }
  if (currentView === "home") renderHomeMascot();
  setTimeout(pumpMascot, 900);
})();

// ---------- Bläckfisken på mobilen (och svaga datorer, html.lite): små rörelser i korta omgångar ----------
// På mobilen rör sig hela bläckfisken mjukt hela tiden (räknas av grafikkortet), medan ögon, öron, svans och
// gnistor bara rör sig när Okto har klassen m-burst (style.css). Varje bläckfisk som syns får en sådan
// omgång på 2,4 sekunder med några sekunders mellanrum – annars fick processorn rita om bilden i varje bildruta.
(function mascotBursts() {
  const coarse = matchMedia("(pointer: coarse)"), BURST = 2400;
  setInterval(() => {
    if (!(coarse.matches || document.documentElement.classList.contains("lite")) || !animOn() || document.hidden) return;
    const now = Date.now();
    for (const m of document.querySelectorAll(".mascot")) {
      if (m.classList.contains("m-burst")) continue;
      if (!m._mbNext) { m._mbNext = now + 400 + Math.random() * 1200; continue; }   // en ny bläckfisk rör sig snart
      if (now < m._mbNext) continue;
      m._mbNext = now + BURST + 3500 + Math.random() * 4000;
      if (m.closest(".pg-far, .chat-panel:not(.open), .notes-panel:not(.open)")) continue;
      const r = m.getBoundingClientRect();
      if (!r.width || r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) continue;
      m.classList.add("m-burst");
      setTimeout(() => m.classList.remove("m-burst"), BURST);
    }
  }, 700);
})();
