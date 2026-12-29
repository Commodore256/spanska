"use strict";
// =====================================================================
//  🏆 Veckoligan: tävla mot 15 påhittade bläckfiskar om veckans XP
// =====================================================================
// Varje vecka (måndag–söndag) är du i en grupp med 15 bläckfiskar i din division. Bläckfiskarna samlar XP i olika takt
// under veckan: en del jämnt, en del i början, en del spurtar i slutet och en del pluggar bara på helgen.
// Topp 3 går upp en division och de 3 sista åker ner (inte i Brons).
// Divisionerna: Brons → Silver → Guld → Smaragd → Safir → Rubin → Ametist → Diamant → Kosmisk.
// Bläckfiskarnas XP räknas fram ur ett frö (samma på alla enheter) och skalas efter hur mycket du brukar plugga,
// så det är lätt i början och svårare ju högre upp du kommer. Bläckfiskarna har prylar från garderoben på sig
// (finare prylar högre upp – i Kosmiska ligan har en del kosmiska prylar) och olika färger.
// Belöningar när veckan är slut: mynt för topp 10, en kista när du flyttas upp och en kosmisk pryl till
// den som vinner Kosmiska ligan.
// Ibland kommer en liten skylt: "Pelle gick precis om dig!" eller "Du gick om Doris!" (bara när du inte är mitt i en övning).
// Sparas i app.league (synkas): { week, div, base, seed, seen, best, hist, pend, last }

const LG_KEY = "app.league", LG_N = 15, LG_UP = 3, LG_DOWN = 3;
const LG_DIVS = [
  { id: "brons", name: "Brons", league: "Bronsligan", c1: "#e8a970", c2: "#8a4b1c", gem: "#ffd8b0" },
  { id: "silver", name: "Silver", league: "Silverligan", c1: "#eef2f6", c2: "#748190", gem: "#ffffff" },
  { id: "guld", name: "Guld", league: "Guldligan", c1: "#ffe066", c2: "#c47f00", gem: "#fff4c2" },
  { id: "smaragd", name: "Smaragd", league: "Smaragdligan", c1: "#69e8a8", c2: "#0b7a43", gem: "#d3f9d8" },
  { id: "safir", name: "Safir", league: "Safirligan", c1: "#7cc4ff", c2: "#1c4fb8", gem: "#d0ebff" },
  { id: "rubin", name: "Rubin", league: "Rubinligan", c1: "#ff8fa3", c2: "#b3122e", gem: "#ffe3e3" },
  { id: "ametist", name: "Ametist", league: "Ametistligan", c1: "#d6a8ff", c2: "#6a1fb0", gem: "#f3d9fa" },
  { id: "diamant", name: "Diamant", league: "Diamantligan", c1: "#d4fbff", c2: "#2b8aa8", gem: "#ffffff" },
  { id: "kosmisk", name: "Kosmisk", league: "Kosmiska ligan", c1: "#b197fc", c2: "#1b0a3d", gem: "#e5dbff" }
];
const LG_LAST = LG_DIVS.length - 1;
// Hur hårt bläckfiskarna kör i varje division (gånger din vanliga vecka)
const LG_MUL = [.55, .65, .75, .85, .95, 1.05, 1.15, 1.27, 1.42];
const LG_NAMES = ["Pelle", "Doris", "Hugo", "Stella", "Berit", "Nisse", "Majken", "Tova", "Ruben", "Elsa", "Kalle", "Greta", "Pablo", "Lucía",
  "Carmen", "Diego", "Mateo", "Inés", "Agda", "Bosse", "Lola", "Paco", "Rufus", "Mimi", "Olle", "Saga", "Iris", "Juno", "Kiki", "Gösta",
  "Hedda", "Vilgot", "Sixten", "Dolores", "Ramón", "Pilar", "Blubba", "Bläckis", "Nattis", "Svante", "Märta", "Alma", "Leo", "Nova"];
const LG_STYLES = {
  steady: { name: "Jämn", about: "pluggar lite varje dag", w: [1, 1, 1, 1, 1, .8, .7] },
  early: { name: "Snabbstartare", about: "kör hårt i början av veckan", w: [2.4, 1.9, 1.3, .9, .6, .4, .3] },
  sprint: { name: "Spurtare", about: "sparar det mesta till slutet av veckan", w: [.3, .4, .6, .8, 1.2, 1.9, 2.6] },
  weekend: { name: "Helgpluggare", about: "pluggar nästan bara på helgen", w: [.2, .2, .3, .3, .5, 2.6, 2.4] },
  wild: { name: "Oförutsägbar", about: "ibland jättemycket, ibland inget alls", w: null },
  lazy: { name: "Sjusovare", about: "är knappt med den här veckan", w: [.3, .1, .2, .1, .1, .1, .1] }
};
const LG_FEATHERS = [
  { name: "lila", f: "" }, { name: "korall", f: "hue-rotate(112deg) saturate(1.15)" }, { name: "snövit", f: "saturate(.12) brightness(1.3)" },
  { name: "mörkgrå", f: "saturate(.2) brightness(.72)" }, { name: "blå", f: "hue-rotate(-45deg) saturate(1.1)" }, { name: "grön", f: "hue-rotate(-128deg) saturate(.8)" },
  { name: "turkos", f: "hue-rotate(-84deg)" }, { name: "gyllene", f: "hue-rotate(140deg) saturate(1.3) brightness(1.15)" }
];
const LG_CALM = new Set(["home", "practice", "adv", "adv-done", "done", "swipe-done", "ach", "mascot", "mycards", "deck", "list", "cats", "league"]);

// ---------- Slump med frö (samma bläckfiskar på alla enheter) ----------
function lgSeedOf(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = h << 13 | h >>> 19; }
  h = Math.imul(h ^ h >>> 16, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909);
  return (h ^= h >>> 16) >>> 0;
}
function lgRng(str) {
  let a = lgSeedOf(str);
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

// ---------- Veckan ----------
function lgWeekStart(d = new Date()) { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - (x.getDay() + 6) % 7); return x; }
function lgWeekKey(d = new Date()) { return todayKey(lgWeekStart(d)); }
function lgStartOf(key) { const [y, m, d] = String(key).split("-").map(Number); return new Date(y, m - 1, d); }
function lgEndOf(key) { const s = lgStartOf(key); return new Date(s.getFullYear(), s.getMonth(), s.getDate() + 7); }
function lgLeftText(key) {
  const ms = Math.max(0, lgEndOf(key) - Date.now()), h = Math.floor(ms / 36e5), d = Math.floor(h / 24);
  return d >= 1 ? `${d} d ${h % 24} h` : h >= 1 ? `${h} h ${Math.floor(ms % 36e5 / 6e4)} min` : `${Math.max(1, Math.ceil(ms / 6e4))} min`;
}
// Din XP en vecka (alla ämnen räknas)
function lgLeftShort(key) {
  const ms = Math.max(0, lgEndOf(key) - Date.now()), h = Math.floor(ms / 36e5), d = Math.floor(h / 24);
  return d >= 1 ? `${d} d` : h >= 1 ? `${h} h` : `${Math.max(1, Math.ceil(ms / 6e4))} min`;
}
function lgMyXP(key, until = Date.now()) {
  const days = getDays(), s = lgStartOf(key);
  let sum = 0;
  for (let i = 0; i < 7; i++) {
    const d = new Date(s.getFullYear(), s.getMonth(), s.getDate() + i);
    if (d.getTime() > until) break;
    sum += Number(days[todayKey(d)]?.xp) || 0;
  }
  return Math.round(sum);
}
// Hur mycket du brukar plugga: snittet av de senaste fyra veckorna du var med (minst 150 XP)
function lgBase(key) {
  const days = getDays(), s = lgStartOf(key), sums = [];
  for (let w = 1; w <= 4; w++) {
    let t = 0;
    for (let i = 0; i < 7; i++) t += Number(days[todayKey(new Date(s.getFullYear(), s.getMonth(), s.getDate() - 7 * w + i))]?.xp) || 0;
    if (t > 0) sums.push(t);
  }
  const avg = sums.length ? sums.reduce((a, b) => a + b, 0) / sums.length : 0;
  return Math.max(150, Math.round(avg));
}

// ---------- Bläckfiskarna ----------
let lgCache = null;
function lgOwls(st) {
  const key = [st.week, st.div, st.seed, st.base].join("|");
  if (lgCache?.key === key) return lgCache.owls;
  const rnd = lgRng(key);
  const mine = (typeof mName === "function" ? mName() : "").toLowerCase();
  const names = LG_NAMES.filter(n => n.toLowerCase() !== mine);
  for (let i = names.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [names[i], names[j]] = [names[j], names[i]]; }
  const styles = ["steady", "steady", "early", "sprint", "weekend", "wild"], owls = [];
  for (let i = 0; i < LG_N; i++) {
    const r = lgRng(key + "|o" + i);
    let s = .1 + 1.65 * Math.pow(i / (LG_N - 1), 1.2) * (.82 + .36 * r());
    let style = styles[Math.floor(r() * styles.length)];
    if (i === 0 && r() < .6) { s = .01 + r() * .04; style = "lazy"; }   // någon som knappt är med
    owls.push({ id: "o" + i, name: names[i % names.length], total: Math.max(0, Math.round(st.base * LG_MUL[st.div] * s)), style,
      plan: lgPlan(lgRng(key + "|p" + i), style), look: lgLook(lgRng(key + "|l" + i), st.div) });
  }
  lgCache = { key, owls };
  return owls;
}
// När under veckan bläckfisken pluggar: 1–3 pass om dagen, mer de dagar spelstilen säger
function lgPlan(r, style) {
  const base = LG_STYLES[style].w;
  const w = base ? base.map(x => x * (.6 + .8 * r())) : Array.from({ length: 7 }, () => r() < .45 ? 0 : .3 + 2 * r());
  if (style !== "wild" && style !== "lazy") for (let d = 0; d < 7; d++) if (r() < .12) w[d] = 0;   // en ledig dag ibland
  if (!w.some(Boolean)) w[6] = 1;
  const sum = w.reduce((a, b) => a + b, 0), plan = [];
  for (let d = 0; d < 7; d++) {
    if (!w[d]) continue;
    const n = 1 + Math.floor(r() * 3);
    for (let k = 0; k < n; k++) {
      const hour = style === "early" ? 6.5 + r() * 12 : 8 + r() * 14;
      plan.push({ at: d * 24 + hour, dur: .25 + r() * .9, w: w[d] / sum / n });
    }
  }
  return plan;
}
// Utseende: prylar ur garderoben (finare högre upp) och en färg
function lgLook(r, div) {
  const maxLv = [1, 2, 3, 4, 4, 5, 5, 5, 5][div], equip = {};
  for (const slot of ["head", "face", "body", "hand"]) {
    if (r() > .22 + div * .08) continue;
    const cosmic = div === LG_LAST && r() < .3;
    const pool = (typeof ITEMS !== "undefined" ? ITEMS : []).filter(it => it.slot === slot && (cosmic ? it.cosmic : !it.cosmic && (typeof itemRarity !== "function" || itemRarity(it).lvl <= maxLv)));
    if (pool.length) equip[slot] = pool[Math.floor(r() * pool.length)].id;
  }
  return { equip, feather: Math.floor(r() * LG_FEATHERS.length) };
}
// Bläckfiskens XP vid en viss tid
function lgOwlXP(o, key, t = Date.now()) {
  const h = (t - lgStartOf(key).getTime()) / 36e5;
  if (h >= 168) return o.total;
  let f = 0;
  for (const s of o.plan) {
    if (h >= s.at + s.dur) f += s.w;
    else if (h > s.at) f += s.w * (h - s.at) / s.dur;
  }
  return Math.round(o.total * Math.min(1, f));
}
// Tabellen: alla 16, bäst först (lika XP: du före bläckfisken)
function lgTable(st, t = Date.now(), myXp = null) {
  const me = { id: "me", me: true, name: "Du", xp: myXp ?? lgMyXP(st.week, t) };
  const all = [...lgOwls(st).map(o => ({ ...o, xp: lgOwlXP(o, st.week, t) })), me]
    .sort((a, b) => b.xp - a.xp || (a.me ? -1 : b.me ? 1 : a.total - b.total));
  all.forEach((r, i) => { r.rank = i + 1; });
  return { all, me, rank: me.rank };
}
function lgZone(rank, div) {
  if (rank <= LG_UP && div < LG_LAST) return "up";
  if (rank <= LG_UP) return "top";
  if (rank > LG_N + 1 - LG_DOWN && div > 0) return "down";
  return "";
}

// ---------- Sparat läge och veckobytet ----------
function lgLoad() { const s = load(LG_KEY, null); return s && typeof s === "object" && s.week ? s : null; }
function lgSave(s) { save(LG_KEY, s); }
function lgNew(prev, key, div) {
  return { week: key, div, base: lgBase(key), seed: prev?.seed || Math.random().toString(36).slice(2, 10), seen: !!prev?.seen,
    best: Math.max(prev?.best || 0, div), hist: (prev?.hist || []).slice(-11), pend: prev?.pend || null, last: null };
}
function lgState() {
  const key = lgWeekKey();
  let st = lgLoad();
  if (!st) { st = lgNew(null, key, 0); lgSave(st); return st; }
  st.div = Math.max(0, Math.min(LG_LAST, Number(st.div) || 0));
  if (st.week !== key && st.week < key) {
    const res = lgFinish(st);
    st = lgNew(st, key, res ? res.to : st.div);
    if (res) { st.hist.push({ week: res.week, div: res.from, rank: res.rank, xp: res.xp, to: res.to }); st.pend = res; st.best = Math.max(st.best, res.to); }
    lgSave(st);
  }
  return st;
}
// Veckan är slut: placering, upp/ner och belöningar (ges direkt – rutan visar dem sedan)
function lgFinish(st) {
  const tb = lgTable(st, lgEndOf(st.week).getTime() - 1);
  if (!(tb.me.xp > 0)) return null;     // du var inte med den veckan – du stannar där du är
  let to = st.div;
  if (tb.rank <= LG_UP && st.div < LG_LAST) to++;
  else if (tb.rank > LG_N + 1 - LG_DOWN && st.div > 0) to--;
  const rewards = lgRewards(tb.rank, st.div);
  lgGive(rewards);
  return { week: st.week, from: st.div, to, rank: tb.rank, xp: tb.me.xp, rewards,
    top: tb.all.slice(0, 3).map(r => ({ name: r.me ? "Du" : r.name, xp: r.xp, me: !!r.me, look: r.look || null })) };
}
// Mynten växer exponentiellt med divisionen (×1,45 per steg): 1:a i Brons 50, i Kosmisk ca 980
function lgCoins(rank, div) {
  const top = 50 * Math.pow(1.45, div), f = rank === 1 ? 1 : rank === 2 ? .65 : rank === 3 ? .45 : rank <= 10 ? .12 : 0;
  return f ? Math.max(5, Math.round(top * f / 5) * 5) : 0;
}
// Kistor: bara 1:an – i Diamant också 2:an och i Kosmisk topp 3. 1:an får alltid mer än 2:an, 2:an mer än 3:an.
const LG_CHESTS = [
  [{ normal: 3 }], [{ normal: 4 }], [{ normal: 3, big: 1 }], [{ normal: 2, big: 2 }], [{ big: 4 }], [{ big: 3, mega: 1 }], [{ big: 2, mega: 2 }],
  [{ big: 1, mega: 3 }, { big: 2, mega: 1 }],
  [{ mega: 5 }, { mega: 3 }, { big: 2, mega: 1 }]
];
function lgChestsFor(rank, div) { return LG_CHESTS[div]?.[rank - 1] || null; }
function lgChestList(c) { return ["mega", "big", "normal"].flatMap(t => Array(c?.[t] || 0).fill(t)); }
function lgChestText(c) {
  const n = { normal: ["kista", "kistor"], big: ["stor kista", "stora kistor"], mega: ["megakista", "megakistor"] };
  return ["mega", "big", "normal"].filter(t => c?.[t]).map(t => `${c[t]} ${n[t][c[t] === 1 ? 0 : 1]}`).join(" + ");
}
function lgRewards(rank, div) {
  const out = [], coins = lgCoins(rank, div), ch = lgChestsFor(rank, div);
  if (coins) out.push({ kind: "coins", n: coins });
  if (ch) out.push({ kind: "chests", c: ch });
  if (div === LG_LAST && rank === 1) {
    const pool = typeof cosmicPool === "function" ? cosmicPool() : [];
    out.push(pool.length ? { kind: "cosmic", id: pool[Math.floor(Math.random() * pool.length)].id } : { kind: "coins", n: 400, all: true });
  }
  return out;
}
function lgGive(list) {
  for (const r of list) {
    if (r.kind === "coins" && typeof earnCoins === "function") earnCoins(r.n);
    else if (r.kind === "chests" && typeof chAddBonus === "function") chAddBonus(lgChestList(r.c));
    else if (r.kind === "chest" && typeof chAddBonus === "function") chAddBonus(["normal"]);
    else if (r.kind === "cosmic" && typeof getWardrobe === "function") {
      const w = getWardrobe();
      if (!w.owned[r.id]) { w.owned[r.id] = { ts: Date.now(), paid: 0, src: "league" }; saveWardrobe(w); }
    }
  }
}

// ---------- Bilder: divisionens sköld och bläckfiskarna ----------
let lgUid = 0;
function lgEmblem(div, cls = "") {
  const d = LG_DIVS[div], u = "lgE" + (++lgUid), metal = div <= 2, cosmic = div === LG_LAST;
  const wings = div >= 5 ? `<g class="lg-wings" fill="${d.c1}" stroke="${d.c2}" stroke-width="2" stroke-linejoin="round">
    <path d="M14 30 Q-2 30 2 48 Q8 44 12 46 Q4 56 12 66 Q15 58 18 58 Z"/><path d="M86 30 Q102 30 98 48 Q92 44 88 46 Q96 56 88 66 Q85 58 82 58 Z"/></g>` : "";
  const center = metal
    ? `<g transform="translate(50 54)"><circle r="21" fill="${d.c2}" opacity=".35"/><path d="M0 -20 C-11 -20 -17 -13 -17 -4 C-17 1 -15 5 -11 8 C-12 13 -15 16 -19 16 C-17 21 -10 21 -7 16 C-7 20 -8 22 -10 23 C-6 25 -2 22 -2 17 L2 17 C2 22 6 25 10 23 C8 22 7 20 7 16 C10 21 17 21 19 16 C15 16 12 13 11 8 C15 5 17 1 17 -4 C17 -13 11 -20 0 -20 Z" fill="${d.gem}"/>
        <circle cx="-6.5" cy="-4" r="5" fill="${d.c2}"/><circle cx="6.5" cy="-4" r="5" fill="${d.c2}"/><circle cx="-5.5" cy="-5" r="1.7" fill="#fff"/><circle cx="7.5" cy="-5" r="1.7" fill="#fff"/>
        <path d="M-3 4 Q0 7 3 4" stroke="${d.c2}" stroke-width="1.8" fill="none" stroke-linecap="round"/></g>`
    : cosmic
      ? `<g transform="translate(50 54)"><circle r="23" fill="#0b0420"/><ellipse class="lg-orbit" rx="27" ry="8" fill="none" stroke="#e5dbff" stroke-width="1.6" stroke-dasharray="3 4" transform="rotate(-20)"/>
        <path d="${typeof cosStar === "function" ? cosStar(0, 0, 17, .28, 4) : "M0 -17 L4 -4 L17 0 L4 4 L0 17 L-4 4 L-17 0 L-4 -4 Z"}" fill="#fff"/><circle r="5" fill="#b197fc"/>
        <circle class="lg-tw" cx="-14" cy="-14" r="1.8" fill="#a5d8ff"/><circle class="lg-tw t2" cx="15" cy="12" r="1.5" fill="#f3d9fa"/><circle class="lg-tw t3" cx="13" cy="-16" r="1.3" fill="#fff"/></g>`
      : `<g transform="translate(50 54)"><path d="M0 -24 L20 -9 L13 19 L-13 19 L-20 -9 Z" fill="${d.gem}"/><path d="M-20 -9 L20 -9 L0 19 Z" fill="${d.c1}" opacity=".85"/>
        <path d="M0 -24 L8 -9 L0 19 L-8 -9 Z" fill="#fff" opacity=".55"/><path d="M-20 -9 L0 -24 L20 -9 M-13 19 L-8 -9 M13 19 L8 -9" stroke="${d.c2}" stroke-width="1.3" fill="none" opacity=".55"/></g>`;
  return `<svg class="lg-emb ${cls}" viewBox="-4 0 108 110" aria-hidden="true"><defs>
    <linearGradient id="${u}a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${d.c1}"/><stop offset="1" stop-color="${cosmic ? "#3b1a7a" : d.c2}"/></linearGradient>
    <linearGradient id="${u}b" x1="0" y1="0" x2=".7" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".7"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>
    ${wings}
    <path d="M50 3 L91 18 L87 60 Q83 89 50 106 Q17 89 13 60 L9 18 Z" fill="${cosmic ? "#1b0a3d" : d.c2}"/>
    <path d="M50 10 L84 23 L80 59 Q77 82 50 97 Q23 82 20 59 L16 23 Z" fill="url(#${u}a)"/>
    ${cosmic ? `<g opacity=".8"><circle cx="30" cy="34" r="1.3" fill="#fff"/><circle cx="72" cy="30" r="1.1" fill="#fff"/><circle cx="66" cy="80" r="1.2" fill="#e5dbff"/><circle cx="33" cy="76" r="1" fill="#a5d8ff"/></g>` : ""}
    ${center}
    <path d="M50 10 L84 23 L82 42 Q50 30 18 42 L16 23 Z" fill="url(#${u}b)"/>
  </svg>`;
}
// En bläckfisk som liten bild (huvudet syns), med prylar och färg
function lgAvatar(r, mood = "idle") {
  const box = el("span", "lg-av");
  if (typeof mascotEl !== "function") return box;
  const m = r.me ? mascotEl(mood, "lg-owl") : mascotEl(mood, "lg-owl", r.look?.equip || {});
  const f = !r.me && LG_FEATHERS[r.look?.feather || 0]?.f;
  if (f) m.style.filter = f;
  box.append(m);
  return box;
}
function lgOrd(n) { return n + (n === 1 || n === 2 ? ":a" : ":e"); }

// ---------- Ligasidan ----------
let lgLive = 0, lgTip = null;
function showLeague(back) {
  const st = lgState();
  if (!st.seen) { st.seen = true; lgSave(st); }
  titleEl.textContent = "Veckoligan";
  goBack = back || showHome; reopen = () => showLeague(back);
  render("tpl-league", "league");
  const root = view.querySelector(".lg-view"), d = LG_DIVS[st.div];
  root.style.setProperty("--c1", d.c1); root.style.setProperty("--c2", d.c2);
  root.classList.toggle("cosmic", st.div === LG_LAST);
  const next = LG_DIVS[st.div + 1], prev = LG_DIVS[st.div - 1];
  root.innerHTML = `
    <div class="lg-hero"><i class="lg-rays"></i>
      <div class="lg-embwrap">${lgEmblem(st.div, "big")}</div>
      <h2>${d.league}</h2>
      <div class="lg-left"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="13" r="8" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M12 13V9M9 2h6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg><span>Slutar om <b class="lg-lefttx">${lgLeftText(st.week)}</b></span></div>
      <p class="lg-rule">${next ? `Topp ${LG_UP} går upp till ${next.league}` : `Topp ${LG_UP} får en kista – och vinnaren en kosmisk pryl`}${prev ? ` · de ${LG_DOWN} sista åker ner till ${prev.league}` : ""}</p>
    </div>
    <div class="lg-ladder"></div>
    <div class="lg-list"></div>
    <div class="lg-rw"></div>
    <p class="lg-hist"></p>`;
  root.querySelector(".lg-list").before(el("p", "lg-fake", "De andra är påhittade medspelare. Dina riktiga vänner finns under Vänner."));
  // Trappan med alla divisioner
  const lad = root.querySelector(".lg-ladder");
  LG_DIVS.forEach((x, i) => {
    const s = el("span", "lg-step" + (i === st.div ? " on" : i > st.best ? " locked" : ""));
    s.innerHTML = lgEmblem(i) + `<small>${x.name}</small>`;
    s.title = x.league + (i > st.best ? " (inte upplåst än)" : "");
    lad.append(s);
  });
  setTimeout(() => lad.querySelector(".on")?.scrollIntoView({ inline: "center", block: "nearest" }), 30);
  // Belöningarna
  const rw = root.querySelector(".lg-rw");
  const rwRow = (rank, cls, label) => {
    const ch = lgChestsFor(rank, st.div);
    return `<span class="lg-rwrow"><i class="${cls}">${label}</i><span>${lgCoins(rank, st.div)} mynt${ch ? ` + ${lgChestText(ch)}` : ""}${rank === 1 && st.div === LG_LAST ? " + en kosmisk pryl" : ""}</span></span>`;
  };
  rw.innerHTML = `<b>Belöningar när veckan är slut</b>${rwRow(1, "m1", "1")}${rwRow(2, "m2", "2")}${rwRow(3, "m3", "3")}${rwRow(4, "", "4–10")}`;
  const h = st.hist?.[st.hist.length - 1];
  root.querySelector(".lg-hist").textContent = h ? `Förra veckan: ${lgOrd(h.rank)} plats i ${LG_DIVS[h.div].league} med ${h.xp} XP${h.to > h.div ? " – uppflyttad!" : h.to < h.div ? " – nedflyttad" : ""}` : "Den här veckan är din första i ligan. Lycka till!";
  // Sedan du var här senast: listan börjar som den såg ut då, sedan kommer din nya XP och du går om de du har passerat
  const now = lgTable(st), snap = st.view && st.view.week === st.week ? st.view : null;
  let old = null;
  if (snap) {
    const o = lgTable(st, snap.t, Math.min(snap.xp, now.me.xp));
    if (now.me.xp > o.me.xp || o.all.map(r => r.id).join() !== now.all.map(r => r.id).join()) old = o;
  }
  lgDrawList(root, st, true, old || now);
  lgSnap(st, now);
  if (old) setTimeout(() => lgReplay(root, st, old, now), animOn() ? 1050 : 0);
  clearInterval(lgLive);
  lgLive = setInterval(() => {
    if (currentView !== "league" || !root.isConnected) { clearInterval(lgLive); return; }
    if (document.hidden) return;
    const s2 = lgState();
    if (s2.week !== st.week) { showLeague(back); return; }
    root.querySelector(".lg-lefttx").textContent = lgLeftText(s2.week);
    const tb2 = lgTable(s2);
    lgDrawList(root, s2, false, tb2);
    lgSnap(s2, tb2);
    lgTick();
  }, 8000);
}
const LG_ROW = 60, LG_GAP = 34;
// Sparar hur listan såg ut när du tittade (för animationen nästa gång)
function lgSnap(st, tb) {
  const s = lgLoad();
  if (!s || s.week !== st.week) return;
  s.view = { week: st.week, t: Date.now(), xp: tb.me.xp };
  lgSave(s);
}
// Animationen: grön +XP på din rad, XP:n räknas upp och raderna byter plats när du går om någon
function lgReplay(root, st, old, now) {
  const list = root.querySelector(".lg-list");
  if (!list?.isConnected || currentView !== "league") return;
  const gained = now.me.xp - old.me.xp, rankOf = id => now.all.find(x => x.id === id)?.rank || 99;
  const passed = old.all.filter(r => !r.me && r.rank < old.rank && rankOf(r.id) > now.rank);
  const by = old.all.filter(r => !r.me && r.rank > old.rank && rankOf(r.id) < now.rank);
  const meRow = () => list.querySelector(".lg-row.me");
  meRow()?.scrollIntoView({ block: "center", behavior: animOn() ? "smooth" : "auto" });
  // Raden högst upp: vad som hänt sedan sist
  const since = el("p", "lg-since");
  const names = a => a.length <= 2 ? a.map(r => r.name).join(" och ") : `${a[0].name}, ${a[1].name} och ${a.length - 2} till`;
  since.textContent = [gained > 0 ? `+${gained} XP sedan sist` : "", passed.length ? `du gick om ${names(passed)}` : "", by.length ? `${names(by)} gick om dig` : ""].filter(Boolean).join(" · ").replace(/^./, c => c.toUpperCase());
  if (since.textContent) root.querySelector(".lg-left")?.after(since);
  setTimeout(() => {
    if (!list.isConnected) return;
    const me = meRow();
    if (gained > 0 && me) {
      const b = el("span", "lg-gain", `+${gained} XP`);
      me.append(b);
      playClass(me, "lg-glow");
      sfx("xp");
      setTimeout(() => b.remove(), 2400);
    }
    setTimeout(() => {
      if (!list.isConnected) return;
      list.classList.add("replay");
      lgDrawList(root, st, false, now);
      setTimeout(() => {
        passed.forEach(r => playClass(list.querySelector(`.lg-row[data-id="${r.id}"]`), "lg-passed"));
        by.forEach(r => playClass(list.querySelector(`.lg-row[data-id="${r.id}"]`), "lg-passedme"));
        if (passed.length) { sfx("star"); if (typeof chParticles === "function" && meRow()) chParticles(document.body, meRow().querySelector(".lg-rk"), { n: 14, colors: ["#8ce99a", "#ffd43b", "#fff"] }); }
        else if (by.length) sfx("popup");
      }, 900);
      setTimeout(() => { list.classList.remove("replay"); meRow()?.scrollIntoView({ block: "center", behavior: animOn() ? "smooth" : "auto" }); }, 1500);
    }, gained > 0 ? 650 : 100);
  }, 500);
}
function lgDrawList(root, st, first, tb = lgTable(st)) {
  const list = root.querySelector(".lg-list");
  const ys = [];
  let y = 0;
  tb.all.forEach((r, i) => {
    if (i === LG_UP && st.div < LG_LAST) y += LG_GAP;                  // uppflyttningszonen slutar här
    if (i === LG_N + 1 - LG_DOWN && st.div > 0) y += LG_GAP;           // nedflyttningszonen börjar här
    ys.push(y); y += LG_ROW;
  });
  list.style.height = y + "px";
  // Skiljelinjerna
  if (first) {
    if (st.div < LG_LAST) list.append(Object.assign(el("div", "lg-sep up"), { innerHTML: `<span>Uppflyttningszon</span>` }));
    if (st.div > 0) list.append(Object.assign(el("div", "lg-sep down"), { innerHTML: `<span>Nedflyttningszon</span>` }));
  }
  const sepUp = list.querySelector(".lg-sep.up"), sepDn = list.querySelector(".lg-sep.down");
  if (sepUp) sepUp.style.transform = `translateY(${ys[LG_UP] - LG_GAP}px)`;
  if (sepDn) sepDn.style.transform = `translateY(${ys[LG_N + 1 - LG_DOWN] - LG_GAP}px)`;
  tb.all.forEach((r, i) => {
    let row = list.querySelector(`.lg-row[data-id="${r.id}"]`);
    if (!row) {
      row = el("button", "lg-row" + (r.me ? " me" : ""));
      row.type = "button";
      row.dataset.id = r.id;
      const nm = el("span", "lg-nm");
      nm.append(el("b", "", r.me ? "Du" : r.name), el("small", "", r.me ? `och ${typeof mName === "function" ? mName() : "bläckfisken"}` : LG_STYLES[r.style]?.name || ""));
      row.append(el("span", "lg-rk"), lgAvatar(r), nm, el("b", "lg-xp"));
      row.style.setProperty("--i", i);
      row.onclick = () => lgOwlInfo(row, r, st);
      list.append(row);
      if (first && animOn()) row.classList.add("enter");
    }
    const z = lgZone(r.rank, st.div);
    const keep = [first ? "enter" : "", "lg-glow", "lg-passed", "lg-passedme", "lg-bump"].filter(c => c && row.classList.contains(c));
    row.className = ["lg-row", r.me ? "me" : "", z ? "z-" + z : "", ...keep].filter(Boolean).join(" ");
    const rk = row.querySelector(".lg-rk");
    rk.textContent = r.rank;
    rk.className = "lg-rk" + (r.rank <= 3 ? " m" + r.rank : "");
    const xpEl = row.querySelector(".lg-xp"), old = Number(xpEl.dataset.v);
    xpEl.dataset.v = r.xp;
    if (!first && old !== r.xp && animOn()) { lgCount(xpEl, old || 0, r.xp); playClass(row, "lg-bump"); }
    else xpEl.textContent = `${r.xp} XP`;
    row.style.transform = `translateY(${ys[i]}px)`;
  });
  if (first && !list.dataset.noscroll) setTimeout(() => { const me = list.querySelector(".lg-row.me"); if (me && me.getBoundingClientRect().top > innerHeight - 120) me.scrollIntoView({ block: "center", behavior: "smooth" }); }, 400);
}
function lgCount(elem, from, to) {
  const t0 = performance.now(), dur = 900;
  const step = now => {
    const t = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - t, 3);
    elem.textContent = `${Math.round(from + (to - from) * e)} XP`;
    if (t < 1 && elem.isConnected) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
// Tryck på en bläckfisk: vem är det?
function lgOwlInfo(row, r, st) {
  lgTip?.remove();
  if (lgTip?.dataset.id === r.id) { lgTip = null; return; }
  const tip = el("div", "lg-tip");
  tip.dataset.id = r.id;
  if (r.me) {
    const left = LG_UP - r.rank;
    tip.append(el("b", "", `Du är ${lgOrd(r.rank)} med ${r.xp} XP`),
      el("span", "", r.rank <= LG_UP ? (st.div < LG_LAST ? "Du är i uppflyttningszonen – håll platsen till söndag kväll!" : "Du är i topp 3 i Kosmiska ligan!") : `Plugga så går du om fler – topp ${LG_UP} går upp.`));
  } else {
    const s = LG_STYLES[r.style] || LG_STYLES.steady, items = Object.values(r.look?.equip || {}).map(id => ITEM_BY_ID?.[id]?.name).filter(Boolean);
    tip.append(el("b", "", `${r.name} · ${r.xp} XP`), el("span", "", `Spelstil: ${s.name} – ${s.about}.`),
      el("span", "", `${LG_FEATHERS[r.look?.feather || 0].name[0].toUpperCase() + LG_FEATHERS[r.look?.feather || 0].name.slice(1)} bläckfisk` + (items.length ? ` med ${items.join(", ").toLowerCase()}` : "")));
  }
  row.parentElement.append(tip);
  const y = parseFloat(row.style.transform.match(/-?[\d.]+/)?.[0] || 0);
  tip.style.top = (y + LG_ROW + 2) + "px";
  lgTip = tip;
  sfx("tap");
  setTimeout(() => document.addEventListener("click", function off(e) { if (!tip.contains(e.target)) { tip.remove(); if (lgTip === tip) lgTip = null; document.removeEventListener("click", off); } }), 0);
}

// ---------- Startsidan: en rad som visar var du ligger ----------
function lgHome() {
  const home = view.querySelector("section.home");
  if (!home) return;
  home.querySelector(".lg-home")?.remove();
  if (typeof homeTpl === "function" && homeTpl() === "widgets" && typeof wgPrefs === "function" && !wgPrefs().hidden.includes("league")) return;
  const st = lgState(), tb = lgTable(st), d = LG_DIVS[st.div], z = lgZone(tb.rank, st.div);
  const b = el("button", "lg-home" + (z ? " z-" + z : "") + (st.div === LG_LAST ? " cosmic" : ""));
  b.type = "button";
  b.style.setProperty("--c1", d.c1); b.style.setProperty("--c2", d.c2);
  const ht = typeof vnHomeText === "function" ? vnHomeText(d.league, `${lgOrd(tb.rank)} plats · ${tb.me.xp} XP · ${lgLeftShort(st.week)} kvar`) : { b: d.league, s: `${lgOrd(tb.rank)} plats · ${tb.me.xp} XP · ${lgLeftShort(st.week)} kvar` }, dot = typeof vnHomeDot === "function" ? vnHomeDot() : "";
  b.innerHTML = `<span class="lg-home-emb">${lgEmblem(st.div)}</span>
    <span class="lg-home-tx"><b>${ht.b}</b><small>${ht.s}</small></span>${dot}
    ${dot ? "" : z === "up" ? `<span class="lg-chip up">Upp!</span>` : z === "down" ? `<span class="lg-chip down">Farozon</span>` : ""}
    ${st.seen || dot ? "" : `<span class="lg-chip new">NY</span>`}<span class="lg-home-go" aria-hidden="true">›</span>`;
  b.onclick = () => { sfx("tap"); showLeague(showHome); };
  const after = home.querySelector(".stats-panel");
  if (after) after.after(b); else home.prepend(b);
}

// ---------- Små skyltar: någon gick om dig / du gick om någon ----------
let lgQueue = [], lgDownT = 0, lgPopT = 0;
function lgTick(show = true) {
  let st, tb;
  try { st = lgState(); tb = lgTable(st); } catch (e) { console.warn("Ligan:", e); return; }
  const above = tb.all.filter(r => r.rank < tb.rank).map(r => r.id).sort();
  const prev = st.last;
  if (!prev || prev.rank !== tb.rank || (prev.above || []).join() !== above.join()) { st.last = { rank: tb.rank, above }; lgSave(st); }
  if (prev && Array.isArray(prev.above) && st.seen) {
    const by = above.filter(id => !prev.above.includes(id)), passed = prev.above.filter(id => !above.includes(id));
    const owl = id => tb.all.find(r => r.id === id);
    if (passed.length) {
      const o = passed.map(owl).filter(Boolean).sort((a, b) => a.rank - b.rank)[0];
      lgQueue = lgQueue.filter(e => e.type !== "up");
      if (o) lgQueue.push({ type: "up", owl: o, rank: tb.rank, n: passed.length, div: st.div, zone: lgZone(tb.rank, st.div), was: lgZone(prev.rank, st.div) });
    }
    if (by.length) {
      const o = by.map(owl).filter(Boolean).sort((a, b) => b.rank - a.rank)[0];
      lgQueue = lgQueue.filter(e => e.type !== "down");
      if (o) lgQueue.push({ type: "down", owl: o, rank: tb.rank, n: by.length, div: st.div, zone: lgZone(tb.rank, st.div), was: lgZone(prev.rank, st.div) });
    }
  }
  if (show) lgFlush();
}
function lgCalm() {
  return LG_CALM.has(currentView) && !document.body.classList.contains("tch-lesson") && !document.body.classList.contains("kg-on")
    && !document.querySelector(".lg-res-bg, .cos-bg, .chest-bg, .mpop-bg, .cdlg-bg, .srs-bg, .exw-bg");
}
function lgFlush() {
  if (!lgQueue.length || document.querySelector(".lg-pop") || !lgCalm()) return;
  const now = Date.now();
  if (now - lgPopT < 2500) { setTimeout(lgFlush, 2600 - (now - lgPopT)); return; }
  const ev = lgQueue.shift();
  if (ev.type === "down") {
    if (now - lgDownT < 8 * 60e3) return lgFlush();     // inte för ofta
    lgDownT = now;
  }
  lgPopT = now;
  lgPop(ev);
}
function lgPop(ev) {
  const d = LG_DIVS[ev.div], up = ev.type === "up";
  const b = el("button", "lg-pop " + ev.type);
  b.type = "button";
  b.style.setProperty("--c1", d.c1); b.style.setProperty("--c2", d.c2);
  const tx = el("span", "lg-pop-tx");
  const more = ev.n > 1 ? ` och ${ev.n - 1} till` : "";
  tx.append(el("b", "", up ? `Du gick om ${ev.owl.name}${more}!` : `${ev.owl.name}${more} gick precis om dig!`),
    el("small", "", up
      ? (ev.zone === "up" && ev.was !== "up" ? `Du är i uppflyttningszonen – ${lgOrd(ev.rank)} i ${d.league}!` : ev.zone === "top" && ev.was !== "top" ? `Topp 3 i ${d.league}!` : `Nu är du ${lgOrd(ev.rank)} i ${d.league}`)
      : (ev.zone === "down" && ev.was !== "down" ? `Akta dig – du är i nedflyttningszonen (${lgOrd(ev.rank)})` : ev.was === "up" && ev.zone !== "up" ? `Du åkte ur uppflyttningszonen – ta tillbaka platsen!` : `Du är ${lgOrd(ev.rank)} nu – plugga lite så tar du tillbaka platsen`)));
  const rk = el("span", "lg-pop-rk", "#" + ev.rank);
  b.append(lgAvatar(ev.owl, up ? "shock" : "happy"), tx, rk);
  b.onclick = () => { b.remove(); showLeague(); };
  document.body.append(b);
  sfx(up ? "xp" : "popup");
  if (up && typeof chParticles === "function") setTimeout(() => b.isConnected && chParticles(document.body, rk, { n: 12, colors: [d.c1, "#fff", "#ffd43b"] }), 260);
  setTimeout(() => { b.classList.add("out"); setTimeout(() => { b.remove(); lgFlush(); }, 420); }, 3600);
}

// ---------- Veckans resultat ----------
function lgShowResult() {
  const st = lgLoad();
  if (!st?.pend || document.querySelector(".lg-res-bg") || !lgCalm()) return;
  const res = st.pend, from = LG_DIVS[res.from], to = LG_DIVS[res.to];
  const move = res.to > res.from ? "up" : res.to < res.from ? "down" : "stay";
  const bg = el("div", "lg-res-bg " + move);
  bg.setAttribute("role", "dialog"); bg.setAttribute("aria-label", "Veckans resultat i ligan");
  bg.style.setProperty("--c1", to.c1); bg.style.setProperty("--c2", to.c2);
  const box = el("div", "lg-res" + (res.to === LG_LAST ? " cosmic" : ""));
  const emb = el("div", "lg-res-emb");
  emb.innerHTML = `<i class="lg-res-rays"></i><span class="lg-res-old">${lgEmblem(res.from, "big")}</span><span class="lg-res-new">${lgEmblem(res.to, "big")}</span>`;
  const title = move === "up" ? `Uppflyttad till ${to.league}!` : move === "down" ? `Nedflyttad till ${to.league}` : `Du stannar i ${to.league}`;
  const sub = `Du kom ${lgOrd(res.rank)} av ${LG_N + 1} med ${res.xp} XP` + (move === "down" ? ". Nästa vecka tar du dig upp igen!" : move === "stay" && res.rank <= LG_UP ? ". Snyggt!" : "");
  const pod = el("div", "lg-pod");
  [1, 0, 2].forEach(i => {
    const r = res.top[i];
    if (!r) return;
    const c = el("span", "lg-pod-c p" + (i + 1) + (r.me ? " me" : ""));
    c.append(lgAvatar({ ...r, id: r.me ? "me" : "x" }, i === 0 ? "celebrate" : "happy"), el("b", "", r.name), el("small", "", r.xp + " XP"), el("i", "lg-pod-b", String(i + 1)));
    pod.append(c);
  });
  const rw = el("div", "lg-res-rw");
  for (const r of res.rewards || []) {
    const c = el("span", "lg-rwc " + r.kind);
    if (r.kind === "coins") c.innerHTML = `<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="17" r="13" fill="#c77700"/><circle cx="16" cy="15.5" r="13" fill="#f59f00"/><circle cx="16" cy="15.5" r="10" fill="#ffd43b"/><path d="${typeof cosStar === "function" ? cosStar(16, 15.5, 6.5, .45, 5) : ""}" fill="#e8a200"/><path d="M9 11a9 9 0 0 1 6-4.5" stroke="#fff6cc" stroke-width="2" fill="none" stroke-linecap="round"/></svg><b>+${r.n}</b><small>mynt</small>`;
    else if (r.kind === "chest") c.innerHTML = (typeof chestSVG === "function" ? chestSVG(CHEST_TYPES.normal) : "") + `<b>+1</b><small>kista</small>`;
    else if (r.kind === "chests") {
      ["mega", "big", "normal"].filter(t => r.c[t]).forEach((t, k) => {
        const cc = el("span", "lg-rwc chest t-" + t);
        cc.innerHTML = (typeof chestSVG === "function" ? chestSVG(CHEST_TYPES[t]) : "") + `<b>+${r.c[t]}</b><small>${lgChestText({ [t]: r.c[t] }).replace(/^\d+ /, "")}</small>`;
        cc.style.animationDelay = (1.75 + k * .12) + "s";
        rw.append(cc);
      });
      continue;
    }
    else if (r.kind === "cosmic") { const it = ITEM_BY_ID[r.id]; if (it) c.append(itemIcon(it)); c.append(el("b", "", it?.name || "Kosmisk pryl"), el("small", "", "kosmisk pryl")); }
    rw.append(c);
  }
  const go = el("button", "lg-res-go", res.rewards?.some(r => r.kind === "cosmic") ? "SE PRYLEN" : "FORTSÄTT");
  go.type = "button";
  box.append(el("small", "lg-res-k", "VECKAN ÄR SLUT"), emb, el("h2", "", title), el("p", "", sub), pod);
  if (rw.children.length) box.append(el("small", "lg-res-k2", "DU FICK"), rw);
  box.append(go);
  bg.append(box);
  document.body.append(bg);
  sfx(move === "up" ? "levelup" : move === "down" ? "nope" : "complete");
  if (move === "up" && typeof chParticles === "function") setTimeout(() => bg.isConnected && chParticles(bg, emb, { n: 28, colors: [to.c1, to.gem, "#fff", "#ffd43b"], confetti: true, lines: 10 }), 1250);
  if (rw.children.length) setTimeout(() => bg.isConnected && sfx("coin"), 1700);
  go.onclick = () => {
    const s = lgLoad();
    if (s) { s.pend = null; lgSave(s); }
    bg.classList.add("out");
    setTimeout(() => bg.remove(), 350);
    const cos = (res.rewards || []).find(r => r.kind === "cosmic");
    if (cos && typeof cosmicReveal === "function" && ITEM_BY_ID[cos.id]) setTimeout(() => cosmicReveal(ITEM_BY_ID[cos.id]), 380);
    if (typeof chRefreshHome === "function") chRefreshHome();
    if (currentView === "home") lgHome(); else if (currentView === "league") showLeague();
  };
}

// ---------- Widget på widget-startsidan ----------
if (typeof WG_ALL !== "undefined" && typeof WG_BUILD !== "undefined") {
  WG_ALL.push({ id: "league", name: "Veckoliga", size: "m" });
  WG_BUILD.league = w => {
    const st = lgState(), tb = lgTable(st), d = LG_DIVS[st.div], z = lgZone(tb.rank, st.div);
    w.style.setProperty("--c1", d.c1); w.style.setProperty("--c2", d.c2);
    w.classList.toggle("cosmic", st.div === LG_LAST);
    const dots = tb.all.map(r => `<i class="${r.me ? "me" : ""} ${lgZone(r.rank, st.div)}"></i>`).join("");
    w.innerHTML = `<small class="wg-lab">VECKOLIGA</small><span class="wg-lg">${lgEmblem(st.div)}<span class="wg-lgtx"><b>${d.league}</b><span class="wg-lgr"><b>${lgOrd(tb.rank)}</b> plats</span>
      <span class="wg-sub">${tb.me.xp} XP · ${lgLeftShort(st.week)} kvar${z === "up" ? " · uppflyttning!" : z === "down" ? " · farozon!" : ""}</span></span></span><span class="wg-lgtrack" aria-hidden="true">${dots}</span>`;
    return () => showLeague(showHome, "liga");
  };
}

// ---------- Krokar ----------
(function lgHooks() {
  const prev = typeof klViewChange === "function" ? klViewChange : null;
  window.klViewChange = function (name) {
    if (prev) prev(name);
    if (name !== "league") { clearInterval(lgLive); lgTip = null; }
    setTimeout(() => {
      try {
        if (name === "home" && currentView === "home") { lgHome(); lgShowResult(); }
        if (name === "league") { lgShowResult(); lgTick(false); lgQueue = []; }   // sidan visar själv vem du gått om
        else lgTick();
      } catch (e) { console.warn("Ligan:", e); }
    }, 80);
  };
  // Varje gång du får XP: kolla om du gick om någon (skylten visas när du är klar med övningen)
  if (typeof addXP === "function") {
    const real = addXP;
    addXP = function (amount) { const r = real(amount); setTimeout(() => lgTick(false), 40); return r; };
  }
  // Startsidan ritas innan den här filen har laddats – rita ligaraden (och widgeten) direkt i stället för vid nästa sidbyte
  try {
    if (currentView === "home" && view.querySelector("section.home")) {
      if (typeof homeTpl === "function" && homeTpl() === "widgets" && typeof wgRender === "function") wgRender();
      lgHome();
      setTimeout(() => { try { lgShowResult(); lgTick(); } catch (e) { console.warn("Ligan:", e); } }, 600);
    }
  } catch (e) { console.warn("Ligan:", e); }
  // Bläckfiskarna pluggar också medan appen är öppen
  setInterval(() => { if (!document.hidden) lgTick(); }, 60e3);
})();
