"use strict";
// =====================================================================
//  🎙️ Röstläge (⚙ Inställningar → Övning). Gäller bara den här enheten.
//  I Skrivförhör läser appen upp frågan, lyssnar på svaret och rättar i procent:
//   - mikrofonen är av medan appen pratar och slås på direkt efteråt
//   - kodord: "klar"/"listo" rättar svaret, "börja om"/"otra vez" tömmer det
//   - rättningen tål att taligenkänningen hör fel (ord som låter likadant,
//     böjningsformer, siffror som ord, accenter). Långa svar rättas av AI:n.
//   - 2 sekunder efter att resultatet har lästs upp kommer nästa fråga
//  Appen sparar och skickar inget ljud – bara texten.
// =====================================================================
if (typeof SYNC_DEVICE_ONLY !== "undefined") SYNC_DEVICE_ONLY.add("app.voice");

const VO_PASS = 70;                 // från så här många procent räknas svaret som rätt
const VO_NEXT_MS = 2000;            // paus efter uppläsningen innan nästa fråga
const VO_SILENCE_MS = 180000;       // har inget hörts på så här länge pausas röstläget
const VO_LOCKED = "Stäng av röstläget för att använda";
// Menyer och rutor som pausar röstläget medan de är öppna
const VO_BLOCKERS = "#drawer.open, .chat-panel.open, .notes-panel.open, .cdlg-bg, .chest-bg, .mpop-bg, .exw-bg, .mwait-bg";

const VO_ICON = {
  mic: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8.6" y="2.5" width="6.8" height="12" rx="3.4" fill="currentColor"/><path d="M5.5 11.2a6.5 6.5 0 0 0 13 0M12 17.7v3.3M8.6 21h6.8" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>`,
  speaker: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 9.2h3.8L12.5 5v14l-5.2-4.2H3.5z" fill="currentColor" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/><path class="vo-wave w1" d="M15.6 9.3a3.8 3.8 0 0 1 0 5.4" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path class="vo-wave w2" d="M18.3 6.6a7.6 7.6 0 0 1 0 10.8" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>`,
  pause: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6.2" y="5" width="4.2" height="14" rx="1.6" fill="currentColor"/><rect x="13.6" y="5" width="4.2" height="14" rx="1.6" fill="currentColor"/></svg>`,
  dots: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle class="vo-dot d1" cx="6" cy="12" r="2.4" fill="currentColor"/><circle class="vo-dot d2" cx="12" cy="12" r="2.4" fill="currentColor"/><circle class="vo-dot d3" cx="18" cy="12" r="2.4" fill="currentColor"/></svg>`,
  micOff: `<svg viewBox="0 0 24 24" aria-hidden="true"><g opacity=".55"><rect x="8.6" y="2.5" width="6.8" height="12" rx="3.4" fill="currentColor"/><path d="M5.5 11.2a6.5 6.5 0 0 0 13 0M12 17.7v3.3M8.6 21h6.8" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></g><path d="M4 4l16 16" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>`
};

// ---------- Av/på och stöd ----------
function voiceSupported() { return !!(speechRecognitionClass() && "speechSynthesis" in window && window.SpeechSynthesisUtterance); }
function voiceWanted() { return load("app.voice", "off") === "on"; }
function voiceOn() { return voiceWanted() && voiceSupported(); }
function voIsIOS() { return /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1); }
let voiceCtl = null;    // röstläget i Skrivförhöret som visas just nu

// Talet räknas som aktivitet för plugg-tiden (annars pausas den efter en minut utan tryck)
function voActive() { try { if (typeof stAct !== "undefined") stAct = Date.now(); } catch { /* ingen plugg-tid */ } }

// ---------- Språk ----------
function voLangTag(code) { return code === "sv" ? "sv-SE" : (LANGS[code]?.tts || "es-ES"); }
function voLangName(code) { return code === "sv" ? "svenska" : (LANGS[code]?.name || "spanska").toLowerCase(); }
const VO_HINT = {
  sv: "och att det är som en ett på för med av inte jag du han hon vi de den har till om man kan ska så vad var när hur eller från vid över under efter mycket".split(" "),
  es: "el la los las un una unos unas de del que y en es por con para no se lo como más pero su sus le ya o este sí porque esta cuando muy sin sobre también me hay donde yo tú él ella son está estoy tengo".split(" "),
  en: "the a an of and to in is it you that he she was for on are with as i his they be at one have this from or had by".split(" "),
  de: "der die das und ist nicht ich du er sie es wir ein eine zu mit von den dem auf für".split(" "),
  fr: "le la les un une des et est de du en que qui ne pas je tu il elle nous vous avec pour sur".split(" "),
  it: "il lo la i gli le un una e è di del che non per con sono io tu lui lei noi".split(" "),
  pt: "o a os as um uma e é de do da que não para com por eu você ele ela nós".split(" ")
};
const VO_CHARS = { sv: /[åäö]/i, es: /[ñ¿¡áéíóú]/i, de: /[äöüß]/i, fr: /[éèêàâçôûùëïœ]/i, it: /[àèéìòù]/i, pt: /[ãõâêôçáéíóú]/i };
// Vilket av två språk en text troligen är på (def om det inte går att säga)
function voGuessLang(text, def, other) {
  if (!other || other === def) return def;
  const t = String(text || "").toLowerCase();
  const words = t.replace(/[^\p{L}\s]/gu, " ").split(/\s+/).filter(Boolean);
  const score = code => {
    let s = 0;
    for (const w of words) if (VO_HINT[code]?.includes(w)) s++;
    if (VO_CHARS[code]?.test(t)) s += 1.5;
    return s;
  };
  return score(other) >= score(def) + 1.5 ? other : def;
}
// Vilket språk frågan läses upp på och vilket språk appen lyssnar på
function voLangs(prompt, answer, showSv, c = cfg()) {
  if (!isLanguage(c)) return { promptLang: "sv", answerLang: "sv" };
  const target = LANGS[c.lang] ? c.lang : "es";
  const pDef = showSv ? "sv" : target, aDef = showSv ? target : "sv";
  return { promptLang: voGuessLang(prompt, pDef, pDef === "sv" ? target : "sv"), answerLang: voGuessLang(answer, aDef, aDef === "sv" ? target : "sv") };
}

// ---------- Uppläsning ----------
let voSayTok = 0;
function voVoice(tag) {
  const vs = speechSynthesis.getVoices?.() || [];
  const L = tag.toLowerCase(), short = L.slice(0, 2), lang = v => String(v.lang || "").toLowerCase().replace("_", "-");
  return vs.find(v => lang(v) === L) || vs.find(v => lang(v).startsWith(short)) || null;
}
// Text som går bra att läsa upp: inga emojis, "/" blir en paus
function voSpeakable(t) {
  return String(t || "").replace(/[\p{Extended_Pictographic}\u{FE0F}]/gu, " ").replace(/\s*\/\s*/g, ", ")
    .replace(/[_*#<>|~^=]/g, " ").replace(/\s+/g, " ").trim();
}
// Långa texter i bitar (Chrome tystnar annars mitt i långa uppläsningar)
function voChunks(text) {
  const t = String(text || "").replace(/\s+/g, " ").trim();
  if (t.length <= 180) return t ? [t] : [];
  const out = [];
  let cur = "";
  for (const s of t.replace(/([.!?;:,])\s+/g, "$1\n").split("\n")) {
    if (cur && (cur + " " + s).length > 180) { out.push(cur); cur = s; } else cur = cur ? cur + " " + s : s;
  }
  if (cur) out.push(cur);
  return out.flatMap(c => c.length > 220 ? (c.match(/.{1,200}(?:\s|$)/g) || [c]).map(x => x.trim()).filter(Boolean) : [c]);
}
function voSilence() { voSayTok++; try { speechSynthesis.cancel(); } catch { /* inget att tysta */ } }
// Läser upp delar ([{ text, lang, rate }]) i tur och ordning, sedan done()
function voSay(parts, done) {
  const t = ++voSayTok;
  const list = [];
  for (const p of parts) for (const text of voChunks(p.text)) list.push({ ...p, text });
  let i = 0, wd = null;
  const step = () => {
    if (t !== voSayTok) return;
    if (i >= list.length) { clearTimeout(wd); done?.(); return; }
    const p = list[i++];
    const u = new SpeechSynthesisUtterance(p.text);
    u.lang = voLangTag(p.lang);
    const v = voVoice(u.lang);
    if (v) u.voice = v;
    u.rate = p.rate || 1;
    let over = false;
    const end = () => { if (over) return; over = true; clearTimeout(wd); step(); };
    u.onend = end; u.onerror = end;
    // Om webbläsaren aldrig säger att den är klar: gå vidare ändå (tysta först så att mikrofonen inte hör den)
    clearTimeout(wd);
    wd = setTimeout(() => { if (over) return; try { speechSynthesis.cancel(); } catch { /* */ } end(); }, 2500 + p.text.length * 95 / u.rate);
    try { speechSynthesis.resume(); } catch { /* */ }
    speechSynthesis.speak(u);
  };
  if (speechSynthesis.speaking || speechSynthesis.pending) { try { speechSynthesis.cancel(); } catch { /* */ } setTimeout(step, 80); }
  else step();
}

// =====================================================================
//  Rättning av talade svar
// =====================================================================
const VO_FILLER = new Set(["eh", "ehm", "oh", "ah", "aa", "aah", "mm", "mmm", "hm", "hmm", "um", "uh", "em", "eeh", "oj"]);
const VO_STOP = {
  sv: new Set("en ett den det de att och i pa av for till som ar om med".split(" ")),
  es: new Set("el la los las un una unos unas de del al a y o que en lo se".split(" ")),
  en: new Set("the a an to of and or in".split(" ")),
  de: new Set("der die das den dem des ein eine einen einem und zu".split(" ")),
  fr: new Set("le la les l un une des de du et a".split(" ")),
  it: new Set("il lo la i gli le l un uno una e di a".split(" ")),
  pt: new Set("o a os as um uma de do da e".split(" "))
};
const VO_ARTICLES = new Set("el la los las un una unos unas the a an der die das den dem des ein eine einen einem le les l une des il lo i gli uno o os as um uma en ett".split(" "));
const VO_NUM = {
  sv: { noll: 0, ett: 1, en: 1, tva: 2, tre: 3, fyra: 4, fem: 5, sex: 6, sju: 7, atta: 8, nio: 9, tio: 10, elva: 11, tolv: 12, tretton: 13, fjorton: 14,
        femton: 15, sexton: 16, sjutton: 17, arton: 18, aderton: 18, nitton: 19, tjugo: 20, trettio: 30, fyrtio: 40, femtio: 50, sextio: 60, sjuttio: 70, attio: 80, nittio: 90 },
  es: { cero: 0, uno: 1, un: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, trece: 13,
        catorce: 14, quince: 15, dieciseis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19, veinte: 20, veintiuno: 21, veintiun: 21, veintiuna: 21,
        veintidos: 22, veintitres: 23, veinticuatro: 24, veinticinco: 25, veintiseis: 26, veintisiete: 27, veintiocho: 28, veintinueve: 29,
        treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90, cien: 100, ciento: 100,
        doscientos: 200, doscientas: 200, trescientos: 300, trescientas: 300, cuatrocientos: 400, cuatrocientas: 400, quinientos: 500, quinientas: 500,
        seiscientos: 600, seiscientas: 600, setecientos: 700, setecientas: 700, ochocientos: 800, ochocientas: 800, novecientos: 900, novecientas: 900, mil: 1000 },
  en: { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14,
        fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70,
        eighty: 80, ninety: 90, hundred: 100, thousand: 1000 }
};
const VO_NUM_ART = new Set(["en", "ett", "un", "una"]);       // artiklar som också är talet 1
const VO_NUM_AND = { es: "y", en: "and", sv: "och" };
// Svenska tal skrivs ihop: "tjugotre", "tvåhundrafemtio", "tretusen"
function voSvNum(w) {
  const T = VO_NUM.sv;
  const small = x => {
    if (!x) return 0;
    if (Object.prototype.hasOwnProperty.call(T, x)) return T[x];
    for (const t of ["tjugo", "trettio", "fyrtio", "femtio", "sextio", "sjuttio", "attio", "nittio"])
      if (x.startsWith(t)) { const u = T[x.slice(t.length)]; if (u >= 1 && u <= 9) return T[t] + u; }
    return null;
  };
  let m = /^(.*?)tusen(.*)$/.exec(w);
  if (m) { const a = m[1] ? voSvNum(m[1]) : 1, b = m[2] ? voSvNum(m[2]) : 0; return a != null && b != null && a < 1000 && b < 1000 ? a * 1000 + b : null; }
  m = /^(.*?)hundra(.*)$/.exec(w);
  if (m) { const a = m[1] ? small(m[1]) : 1, b = small(m[2]); return a != null && b != null && a >= 1 && a < 10 && b < 100 ? a * 100 + b : null; }
  return small(w);
}
function voNumWord(b, lang) {
  if (/^\d+$/.test(b)) return Number(b);
  const T = VO_NUM[lang];
  if (!T) return null;
  if (Object.prototype.hasOwnProperty.call(T, b)) return T[b];
  return lang === "sv" ? voSvNum(b) : null;
}
// "treinta y cinco" → 35, "två hundra" → 200, "tjugo tre" → 23
function voJoinNumbers(toks, lang) {
  const out = [];
  for (let i = 0; i < toks.length;) {
    const v = voNumWord(toks[i].base, lang), nv = toks[i + 1] ? voNumWord(toks[i + 1].base, lang) : null;
    if (v == null || (VO_NUM_ART.has(toks[i].base) && !(nv != null && nv >= 100))) { out.push(toks[i]); i++; continue; }
    let total = 0, cur = 0, j = i;
    while (j < toks.length) {
      const b = toks[j].base;
      if (j > i && VO_NUM_AND[lang] === b) {
        const n2 = toks[j + 1] ? voNumWord(toks[j + 1].base, lang) : null;
        if (n2 != null && n2 >= 1 && n2 < 10 && cur >= 20 && cur % 10 === 0) { j++; continue; }
        break;
      }
      const val = voNumWord(b, lang);
      if (val == null || (j > i && VO_NUM_ART.has(b))) break;
      if (val === 1000) { total += (cur || 1) * 1000; cur = 0; }
      else if (val === 100 && lang !== "es") cur = (cur || 1) * 100;
      else if (j > i && cur > 0 && (val >= cur || (val < 10 && cur % 10 !== 0))) break;    // "dos tres" = två tal
      else cur += val;
      j++;
    }
    const n = total + cur;
    out.push({ word: String(n), base: String(n), num: n });
    i = Math.max(j, i + 1);
  }
  return out;
}
// Hur ett ord låter (ungefär): ord som låter likadant får samma nyckel
function voPhon(w, lang) {
  let s = w;
  if (lang === "sv") {
    s = s.replace(/sch|skj|stj|sj/g, "X").replace(/sk(?=[eiyäö])/g, "X").replace(/tj|kj/g, "Q").replace(/k(?=[eiyäö])/g, "Q")
      .replace(/dj|gj|hj|lj/g, "j").replace(/g(?=[eiyäö])/g, "j").replace(/ck/g, "k").replace(/ph/g, "f").replace(/w/g, "v")
      .replace(/z/g, "s").replace(/c(?=[eiy])/g, "s").replace(/c/g, "k").replace(/q/g, "k").replace(/x/g, "ks").replace(/e/g, "ä");
    return s.replace(/(.)\1+/g, "$1");
  }
  if (lang === "es") {
    s = stripAccents(s).replace(/rr/g, "R").replace(/ch/g, "C").replace(/gu(?=[ei])/g, "G").replace(/g(?=[ei])/g, "j").replace(/G/g, "g")
      .replace(/qu(?=[ei])/g, "k").replace(/c(?=[ei])/g, "s").replace(/z/g, "s").replace(/c/g, "k").replace(/h/g, "")
      .replace(/v/g, "b").replace(/ll/g, "y").replace(/x/g, "ks").replace(/w/g, "u").replace(/y$/, "i");
  } else s = s.replace(/ph/g, "f").replace(/ck/g, "k");
  return stripAccents(s).replace(/(.)\1+/g, "$1");
}
function voWords(text) {
  return String(text || "").toLowerCase()
    .replace(/[\p{Extended_Pictographic}\u{FE0F}]/gu, " ")
    .replace(/[¿¡?!.,;:…"'’`´“”„«»()\[\]{}–—\-\/\\*+=<>|~^_#%&@$€§]/g, " ")
    .split(/\s+/).filter(Boolean);
}
function voToks(text, lang, said = false) {
  let words = voWords(text);
  if (lang === "sv" && words[0] === "att" && words.length > 1) words = words.slice(1);   // "att springa" = "springa"
  let toks = words.map(w => ({ word: w, base: stripAccents(w) })).filter(t => t.base && !(said && VO_FILLER.has(t.base)));
  toks = voJoinNumbers(toks, lang);
  const stop = VO_STOP[lang] || VO_STOP.sv;
  return toks.map(t => {
    const num = t.num ?? voNumWord(t.base, lang);
    const isNum = /^\d+$/.test(t.base);
    return { ...t, num, phon: isNum ? t.base : voPhon(t.word, lang), w: !isNum && stop.has(t.base) ? 0.35 : 1 };
  });
}
function voCredit(s) { return s >= 0.999 ? 1 : Math.max(0, Math.min(1, (s - 0.55) / 0.4)); }
// Samma ordstam med annan kort ändelse: "hablar"/"hablamos", "hund"/"hunden"
function voSameStem(a, b) {
  if (a.length < 4 || b.length < 4) return false;
  let p = 0;
  while (p < a.length && p < b.length && a[p] === b[p]) p++;
  return p >= 4 && p >= 0.6 * Math.min(a.length, b.length) && Math.max(a.length, b.length) - p <= 3;
}
// Hur mycket ett sagt ord är värt mot ett facit-ord (0–1)
function voTokSim(a, b, strict) {
  if (a.base === b.base) return 1;
  const da = /^\d+$/.test(a.base), db = /^\d+$/.test(b.base);
  if (da || db) return a.num != null && a.num === b.num ? 1 : 0;
  if (a.phon && a.phon === b.phon) return 1;
  let c = voCredit(Math.max(similarity(a.base, b.base), similarity(a.phon, b.phon)));
  if (!strict && c < 0.9 && voSameStem(a.base, b.base)) c = 0.9;
  return c;
}
// Ett talat svar mot ett facit: { score 0–1, missing, kind }
function voScore(said, correct, lang, strict) {
  const E = voToks(correct, lang), S = voToks(said, lang, true);
  if (!E.length) return { score: S.length ? 0 : 1, missing: [], kind: "answer" };
  if (!S.length) return { score: 0, missing: E.filter(t => t.w === 1).map(t => t.word), kind: "answer" };
  const pairs = [];
  E.forEach((e, i) => S.forEach((s, j) => { const c = voTokSim(e, s, strict); if (c > 0) pairs.push([c, i, j]); }));
  pairs.sort((a, b) => b[0] - a[0] || Math.abs(a[1] - a[2]) - Math.abs(b[1] - b[2]));
  const credit = E.map(() => 0), usedE = E.map(() => false), usedS = S.map(() => false);
  for (const [c, i, j] of pairs) if (!usedE[i] && !usedS[j]) { usedE[i] = usedS[j] = true; credit[i] = c; }
  const W = E.reduce((s, t) => s + t.w, 0);
  let score = E.reduce((s, t, i) => s + t.w * credit[i], 0) / W;
  // Extra ord i ett kort svar ("perro gato" när det bara var "perro") drar ner
  const content = E.filter(t => t.w === 1).length || E.length;
  const extra = S.filter((t, j) => !usedS[j] && t.w === 1).length;
  if (content <= 3 && extra) score *= Math.pow(0.75, Math.min(3, extra));
  // Ord som har delats upp eller slagits ihop ("el perro"/"elperro", "fotboll"/"fot boll")
  if (E.length !== S.length && E.length <= 4) {
    const j = Math.max(similarity(E.map(t => t.base).join(""), S.map(t => t.base).join("")),
                       similarity(E.map(t => t.phon).join(""), S.map(t => t.phon).join("")));
    const c = voCredit(j);
    if (c > score) { score = c; credit.fill(c); }
  }
  score = Math.max(0, Math.min(1, score));
  const missing = E.filter((t, i) => t.w === 1 && credit[i] < 0.5).map(t => t.word);
  let kind = "answer";
  if (score < 0.995) {
    const contentOk = E.every((t, i) => t.w < 1 || credit[i] >= 0.9);
    if (contentOk && E.some((t, i) => t.w < 1 && credit[i] < 0.5 && VO_ARTICLES.has(t.base))) kind = "article";
    else if (contentOk && E.some((t, i) => t.w === 1 && credit[i] < 0.999)) kind = "form";
  }
  return { score, missing, kind };
}
// Alla sätt att läsa det som sades: taligenkänningen ger flera tolkningar av varje bit
function voCandidates(segs) {
  segs = (segs || []).filter(a => a && a.length && a[0]);
  if (!segs.length) return [""];
  const top = segs.map(a => a[0]);
  const out = new Set([top.join(" ")]);
  segs.forEach((alts, i) => alts.slice(1, 5).forEach(a => { const c = top.slice(); c[i] = a; out.add(c.join(" ")); }));
  return [...out].slice(0, 30);
}
function voList(words, lang) { return words.length < 2 ? words.join("") : lang === "sv" ? words.slice(0, -1).join(", ") + " och " + words[words.length - 1] : words.join(", "); }
async function voAiGrade(question, correct, answer) {
  if (sameAsFacit(answer, correct)) return FACIT_OK();
  const ai = aiConfig();
  return fetchJson(ai.url.replace(/\/+$/, ""), {
    method: "POST", headers: aiHeaders(ai),
    body: JSON.stringify({ mode: "grade", question, correct, answer, kind: practiceKind, cfg: aiCfgPayload(), spoken: true })
  }, 12000);
}
// Rättar det som sades. Korta svar rättas direkt i appen, långa av AI:n (om den finns).
async function voGrade(segs, correct, { lang = "sv", question = "", explain = false } = {}) {
  const strict = practiceKind === "grammar";
  const sep = isLanguage() ? (lang === "sv" ? /[\/,;]/ : /[\/;]/) : /\s*[\/;]\s*/;
  const alts = [...new Set(answerAlts(correct, sep).map(s => s.trim()).filter(Boolean))];
  if (!alts.length) alts.push(String(correct || ""));
  let best = null;
  for (const said of voCandidates(segs)) for (const alt of alts) {
    const r = voScore(said, alt, lang, strict);
    if (!best || r.score > best.score + 1e-9) best = { ...r, said, alt };
  }
  let pct = Math.round(best.score * 100), ai = null;
  const long = isLongAnswer(correct);
  // Korta förklaringar i skolämnen går till AI:n bara när appen annars säger fel
  if (best.said && aiEnabled() && navigator.onLine && (long || (pct < VO_PASS && aiShort(correct, best.said, explain)))) {
    try { ai = await voAiGrade(question, correct, best.said); }
    catch (e) { console.warn("Röstläget: AI:n kunde inte rätta – rättar i appen i stället", e); }
    if (ai && Number.isFinite(Number(ai.score))) pct = Math.max(0, Math.min(100, Math.round(Number(ai.score))));
    else ai = null;
  }
  const result = pct >= 100 ? "ok" : pct >= VO_PASS ? "almost" : "no";
  const answer = (withoutParens(best.alt) || best.alt || String(correct)).trim();
  let tip = "", sayTip = [];
  if (pct < 100) {
    if (ai?.feedback) { tip = String(ai.feedback); sayTip = [{ text: voSpeakable(tip), lang: "sv" }]; }
    else if (long) {
      const miss = best.missing.slice(0, 4);
      if (miss.length) { tip = "Du missade: " + miss.join(", "); sayTip = [{ text: "Du missade:", lang: "sv" }, { text: voList(miss, lang) + ".", lang }]; }
      else { tip = "Nästan allt var med – jämför med facit."; sayTip = [{ text: "Nästan allt var med.", lang: "sv" }]; }
    } else {
      const lead = best.kind === "article" ? "Glöm inte artikeln:" : best.kind === "form" ? "Rätt ord, men en annan form:" : "Rätt svar:";
      tip = `${lead} ${answer}`;
      sayTip = [{ text: lead, lang: "sv" }, { text: voSpeakable(answer), lang, rate: lang === "sv" ? 1 : 0.9 }];
    }
  }
  const sayParts = [{ text: `${pct} procent.` + (pct >= 100 ? " Rätt!" : ""), lang: "sv", rate: 1.05 }, ...sayTip];
  return { pct, result, said: best.said, tip, sayParts, facit: String(correct), long, byAi: !!ai };
}
// Resultatet i feedback-rutan under svaret
function voShowResult(box, r) {
  box.innerHTML = "";
  const top = el("div", "vo-res");
  top.append(el("span", "vo-pct", `${r.pct} %`), el("b", "vo-verdict", r.pct >= 100 ? "✓ Rätt!" : r.pct >= VO_PASS ? "✓ Nästan – räknas som rätt" : "✗ Inte riktigt"));
  box.append(top);
  if (r.tip) box.append(el("div", "vo-tip", (r.byAi ? "🤖 " : "") + r.tip));
  if (r.long && r.pct < 100) { const f = el("div", "vo-facit"); f.append(el("small", "", "Facit"), el("span", "", r.facit)); box.append(f); }
  box.append(el("div", "vo-heard", r.said ? `Jag hörde: ”${r.said}”` : "Jag hörde inget svar"));
  // På en liten skärm hamnar resultatet längre ner – visa det
  requestAnimationFrame(() => { if (alive(box)) box.scrollIntoView({ block: "nearest", behavior: animOn() ? "smooth" : "auto" }); });
}

// =====================================================================
//  Kodord
// =====================================================================
const VO_DONE = new Set(["klar", "klart", "klara", "klaar", "klarr", "clar", "clara", "claro", "clear", "glar", "listo", "lista", "listos", "listas", "listor"]);
const VO_RESTART = [[new Set(["borja", "borjar", "borjan", "porja"]), new Set(["om", "on", "um", "hom", "o"])],
                    [new Set(["otra", "otro", "ota"]), new Set(["vez", "ves", "bez", "bes", "vas", "vess"])]];
const VO_RESTART_ONE = new Set(["otravez", "borjaom"]);
function voNormWords(text) { return voWords(text).map(stripAccents).filter(Boolean); }
function voRestartCount(w) {
  let n = 0;
  for (let i = 0; i < w.length; i++) {
    if (VO_RESTART_ONE.has(w[i])) n++;
    else if (i + 1 < w.length && VO_RESTART.some(([a, b]) => a.has(w[i]) && b.has(w[i + 1]))) { n++; i++; }
  }
  return n;
}
// Slutar texten med ett kodord? → { cmd: "done" | "restart", len } (antal ord kodordet består av)
function voFindCmd(text, expected) {
  const w = voNormWords(text);
  while (w.length && VO_FILLER.has(w[w.length - 1])) w.pop();
  if (!w.length) return null;
  const n = w.length, last = w[n - 1], prev = w[n - 2];
  let hit = null;
  if (prev && VO_RESTART.some(([a, b]) => a.has(prev) && b.has(last))) hit = { cmd: "restart", len: 2 };
  else if (VO_RESTART_ONE.has(last)) hit = { cmd: "restart", len: 1 };
  else if (VO_DONE.has(last)) hit = { cmd: "done", len: 1 };
  if (!hit) return null;
  // Kodordet kan vara en del av själva svaret ("listo", "otra vez") – då måste det sägas en gång till
  const ew = voNormWords(expected);
  if (hit.cmd === "done") { const e = ew.filter(x => VO_DONE.has(x)).length; if (e && w.filter(x => VO_DONE.has(x)).length <= e) return null; }
  else { const e = voRestartCount(ew); if (e && voRestartCount(w) <= e) return null; }
  return hit;
}
// Tar bort de sista orden (kodordet) ur texten
function voStripCmd(text, len) {
  const parts = String(text || "").trim().split(/\s+/).filter(Boolean);
  let removed = 0;
  while (parts.length && removed < len) {
    const p = voNormWords(parts.pop()).join(" ");
    if (p && !VO_FILLER.has(p)) removed++;
  }
  return parts.join(" ").replace(/[\s,;:–—-]+$/, "").trim();
}
// Lägger till en färdig bit. Android skickar ibland samma text igen (eller hela texten hittills) – slå ihop dem.
function voAddFinal(list, alts) {
  const last = list[list.length - 1];
  if (last) {
    const a = voNormWords(alts[0]).join(" "), b = voNormWords(last[0]).join(" ");
    if (b && a.startsWith(b)) { list[list.length - 1] = alts; return; }
    if (a && b.startsWith(a)) return;
  }
  list.push(alts);
}

// =====================================================================
//  Lokal taligenkänning (på enheten) om webbläsaren har språket nedladdat
// =====================================================================
const voLocal = {};
function voPrefetchLocal(tags) {
  const SR = speechRecognitionClass();
  if (!SR || typeof SR.available !== "function") return;
  for (const tag of tags) {
    if (tag in voLocal) continue;
    voLocal[tag] = false;
    try { Promise.resolve(SR.available({ langs: [tag], processLocally: true })).then(r => { voLocal[tag] = r === "available"; }, () => { /* molnet */ }); }
    catch { /* molnet */ }
  }
}

// =====================================================================
//  Röstläget i Skrivförhör
//  runWrite (app.js) anropar: ask() för varje fråga, grade() när svaret rättas
//  och after() när resultatet visas.
// =====================================================================
function voiceWrite({ input, card, submit, goNext }) {
  voiceCtl?.destroy();
  const SR = speechRecognitionClass();
  const section = card.closest("section");
  section?.classList.add("vo-on");
  input.placeholder = "Säg svaret – det du säger skrivs här";
  input.setAttribute("autocomplete", "off");

  // ----- Rutan med mikrofonen och knapparna -----
  const bar = el("div", "vo-bar");
  bar.setAttribute("role", "status"); bar.setAttribute("aria-live", "polite");
  const top = el("div", "vo-top");
  const mic = el("button", "vo-mic"); mic.type = "button"; mic.title = "Pausa / fortsätt"; mic.setAttribute("aria-label", "Pausa eller fortsätt röstläget");
  const txt = el("div", "vo-txt"), st = el("b", "vo-state"), hint = el("small", "vo-hint");
  txt.append(st, hint); top.append(mic, txt);
  const cd = el("div", "vo-cd hidden"); cd.append(el("i"));
  const btns = el("div", "vo-btns");
  const mk = (cls, label, title) => { const b = el("button", "vo-b " + cls, label); b.type = "button"; b.title = title; return b; };
  const bDone = mk("good", "✓ Klar", "Rätta svaret (samma som att säga ”klar”)");
  const bRe = mk("", "↺ Börja om", "Töm svaret och säg det igen (samma som ”börja om”)");
  const bPause = mk("", "⏸ Pausa", "Pausa röstläget");
  const bRead = mk("", "🔊 Läs igen", "Läs upp frågan igen");
  btns.append(bDone, bRe, bPause, bRead);
  bar.append(top, cd, btns);
  card.after(bar);

  // ----- Tillstånd -----
  let q = null;                // { prompt, answer, promptLang, answerLang, read }
  let state = "idle";          // speaking | listening | grading | feedback | countdown | idle
  let paused = false, blocked = false, dead = false, failed = false, resumeTo = null, tok = 0;
  let rec = null, recWanted = false, recStartedAt = 0, restartT = null, restartDelay = 300, sessHeard = false, netErr = false, netMsg = false;
  let committed = [], sess = [], sessUsed = 0, interim = "", written = "", answerSegs = null;
  let lastHeard = Date.now(), cmdT = null, cdT = null, flashT = null, fbParts = null, lastPct = 0;

  function show(mode, title, sub = "") {
    bar.dataset.mode = mode;
    mic.innerHTML = VO_ICON[{ speaking: "speaker", feedback: "speaker", listening: "mic", grading: "dots", paused: "pause", error: "micOff" }[mode] || "mic"];
    st.textContent = title; hint.textContent = sub;
    const answering = !failed && q && (mode === "listening" || mode === "paused") && state !== "feedback" && state !== "countdown" && state !== "grading";
    bDone.disabled = !answering; bRe.disabled = !answering;
    bPause.disabled = failed; bRead.disabled = failed || mode === "grading" || !q;
    bPause.textContent = paused ? "▶ Fortsätt" : "⏸ Pausa";
    bRead.textContent = state === "feedback" || state === "countdown" ? "🔊 Läs resultatet" : "🔊 Läs igen";
  }
  function listenHint() {
    const es = q?.answerLang === "es";
    return `Säg ${es ? "”listo” eller ”klar”" : "”klar”"} när du är färdig · ${es ? "”otra vez”" : "”börja om”"} tömmer svaret`;
  }
  function showListening() { show("listening", `Lyssnar på ${voLangName(q.answerLang)}…`, listenHint()); }

  // ----- Det man har sagt -----
  const segsNow = () => committed.concat(sess.slice(sessUsed));
  const segsText = segs => segs.map(a => a[0]).join(" ").replace(/\s+/g, " ").trim();
  function writeText() {
    const t = [segsText(segsNow()), interim].filter(Boolean).join(" ");
    input.value = t; written = t;
    input.classList.toggle("vo-live", !!interim);
  }
  function clearAnswer() {
    committed = []; sess = []; sessUsed = 0; interim = ""; answerSegs = null;
    input.value = ""; written = ""; input.classList.remove("vo-live");
  }
  // Skriver du själv i rutan gäller det du skrev – det du säger efter det läggs till
  const onEdit = e => {
    if (!e.isTrusted || dead) return;
    const v = input.value.trim();
    committed = v ? [[v]] : []; sessUsed = sess.length; interim = ""; answerSegs = null; written = input.value;
  };
  input.addEventListener("input", onEdit);

  // ----- Taligenkänning -----
  function startRec() {
    if (dead || failed || !recWanted || rec || state !== "listening" || paused || blocked) return;
    clearTimeout(restartT);
    const r = new SR();
    rec = r;
    r.lang = voLangTag(q.answerLang);
    r.continuous = true;
    r.interimResults = true;
    r.maxAlternatives = 5;
    if (voLocal[r.lang] === true) { try { r.processLocally = true; } catch { /* stöds inte */ } }
    r.onstart = () => {
      if (r !== rec) return;
      bar.classList.add("hot");
      if (netMsg && state === "listening" && !paused) { netMsg = false; restartDelay = 300; showListening(); }   // internet igen
    };
    r.onresult = e => { if (r === rec && state === "listening") onResult(e); };
    r.onerror = e => { if (r === rec) onRecError(e.error, r); };
    r.onend = () => {
      if (r !== rec) return;
      rec = null; bar.classList.remove("hot");
      keepSession();
      if (recWanted && state === "listening" && !paused && !blocked && !dead && !failed) {
        // Webbläsaren stängde lyssnandet – starta igen direkt. Stängs det gång på gång utan att något hörs
        // (eller utan internet) väntar appen lite längre mellan försöken.
        const quick = Date.now() - recStartedAt < 2000 && !sessHeard;
        restartDelay = netErr ? Math.min(Math.max(restartDelay * 2, 2000), 8000) : quick ? Math.min(restartDelay * 2, 2000) : 300;
        netErr = false;
        restartT = setTimeout(startRec, restartDelay);
      }
    };
    recStartedAt = Date.now(); sessHeard = false;
    try { r.start(); }
    catch { rec = null; restartT = setTimeout(startRec, 600); }
  }
  // Det som hördes i en avslutad lyssning ligger kvar
  function keepSession() {
    committed = committed.concat(sess.slice(sessUsed));
    if (interim.trim()) committed.push([interim.trim()]);
    sess = []; sessUsed = 0; interim = "";
    input.classList.remove("vo-live");
  }
  function stopRec() {
    recWanted = false; clearTimeout(restartT); clearTimeout(cmdT);
    const r = rec;
    rec = null; bar.classList.remove("hot");
    if (r) { try { r.abort(); } catch { /* redan stoppad */ } }
    keepSession();
  }
  function onResult(e) {
    const finals = [], parts = [];
    for (let i = 0; i < e.results.length; i++) {
      const res = e.results[i], alts = [];
      for (let j = 0; j < res.length; j++) { const t = String(res[j]?.transcript || "").trim(); if (t && !alts.includes(t)) alts.push(t); }
      if (!alts.length) continue;
      if (res.isFinal) voAddFinal(finals, alts); else parts.push(alts[0]);
    }
    const lastBefore = sess[sess.length - 1]?.[0], lastNow = finals[finals.length - 1]?.[0];
    const grew = finals.length > sessUsed && (finals.length !== sess.length || lastBefore !== lastNow);
    sess = finals; interim = parts.join(" ").replace(/\s+/g, " ").trim();
    // Android: den preliminära texten kan börja med det som redan är färdigt
    if (lastNow && interim.toLowerCase().startsWith(lastNow.toLowerCase())) interim = interim.slice(lastNow.length).trim();
    lastHeard = Date.now(); sessHeard = true; restartDelay = 300; voActive();
    bar.classList.add("talk"); clearTimeout(flashT); flashT = setTimeout(() => bar.classList.remove("talk"), 350);
    writeText();
    clearTimeout(cmdT);
    const segs = segsNow(), last = segs[segs.length - 1];
    if (grew && last) {
      const hit = segCmd(last);
      if (hit) return runCmd(hit, segs);
    }
    // Kodord i texten som inte är färdigtolkad än: vänta tills den har stått still en stund
    if (interim) {
      const hit = segCmd([interim]);
      if (hit) cmdT = setTimeout(() => { if (!dead && state === "listening" && interim) runCmd(hit, [...segsNow(), [interim]]); }, 1100);
    }
  }
  // Kodord i en bit (någon av de två troligaste tolkningarna)
  function segCmd(alts) {
    for (const a of alts.slice(0, 2)) { const hit = voFindCmd(a, q?.answer || ""); if (hit) return hit; }
    return null;
  }
  function runCmd(hit, segs) {
    clearTimeout(cmdT);
    if (hit.cmd === "restart") return restartAnswer(true);
    // "klar": ta bort kodordet ur sista biten och rätta
    const last = segs[segs.length - 1];
    const cleaned = last.map(a => voFindCmd(a, q?.answer || "") ? voStripCmd(a, hit.len) : a);
    answerSegs = segs.slice(0, -1).concat(cleaned[0] ? [cleaned.filter(Boolean)] : []);
    finishAnswer();
  }
  // Rätta det som har sagts (kodordet "klar" eller knappen ✓ Klar)
  function finishAnswer() {
    if (!answerSegs) answerSegs = segsNow().concat(interim ? [[interim]] : []);
    const segs = answerSegs;
    recWanted = false; clearTimeout(restartT); clearTimeout(cmdT);
    const r = rec; rec = null; bar.classList.remove("hot");
    if (r) { try { r.abort(); } catch { /* */ } }
    sess = []; sessUsed = 0; interim = ""; committed = segs.slice();
    answerSegs = segs;
    const text = segsText(segs);
    input.value = text; written = text; input.classList.remove("vo-live");
    paused = false;
    submit();
  }
  function restartAnswer(spoken) {
    clearTimeout(cmdT);
    const wasListening = state === "listening" && !paused && !blocked;
    stopRec();
    clearAnswer();
    if (typeof fxTone === "function") { fxTone(660, 0, .07, "sine", .06); fxTone(495, .07, .09, "sine", .05); }
    st.textContent = spoken ? "↺ Okej – svaret är tömt. Säg det igen" : "↺ Svaret är tömt – säg det igen";
    if (wasListening) {
      recWanted = true;
      restartT = setTimeout(startRec, 250);
      clearTimeout(flashT); flashT = setTimeout(() => { if (!dead && state === "listening" && !paused) showListening(); }, 1600);
    }
  }
  function onRecError(err, r) {
    if (err === "no-speech" || err === "aborted") return;           // onend startar om
    if ((err === "language-not-supported" || err === "service-not-allowed") && r.processLocally) { voLocal[r.lang] = false; return; }
    if (err === "not-allowed" || err === "service-not-allowed") {
      save("app.voice", "off");
      return fail("Mikrofonen är blockerad, så röstläget stängdes av. Tillåt mikrofonen för sidan (ikonen vid adressfältet) och slå på röstläget igen under ⚙ Inställningar.");
    }
    if (err === "language-not-supported") return fail(`Taligenkänningen kan inte ${voLangName(q.answerLang)} i den här webbläsaren. Skriv svaret i stället.`);
    if (err === "audio-capture") {
      paused = true; suspend();
      return show("error", "Hittar ingen mikrofon", "Koppla in eller slå på mikrofonen och tryck ▶ Fortsätt");
    }
    if (err === "network") { netErr = netMsg = true; st.textContent = "Taligenkänningen behöver internet – försöker igen…"; }
  }
  // Röstläget går inte att använda: Skrivförhöret fortsätter som vanligt
  function fail(msg) {
    failed = true; tok++;
    stopRec(); voSilence();
    clearTimeout(cdT); cd.classList.add("hidden");
    show("error", "Röstläget är avstängt", msg);
    toast("🎙️ " + msg.split(".")[0]);
    input.focus();
  }

  // ----- Frågan -----
  function ask(nq) {
    if (dead) return;
    tok++;
    clearTimeout(cdT); clearTimeout(cmdT); cd.classList.add("hidden");
    stopRec(); voSilence();
    q = { ...nq, read: false };
    clearAnswer();
    fbParts = null;
    if (failed) { input.focus(); return; }
    input.placeholder = "Säg svaret – det du säger skrivs här";
    requestAnimationFrame(() => { if (!dead && alive(card)) card.scrollIntoView({ block: "nearest", behavior: animOn() ? "smooth" : "auto" }); });
    voPrefetchLocal([voLangTag(q.answerLang)]);
    if (paused || blocked) { resumeTo = "ask"; return show("paused", paused ? "Pausat" : "Pausat medan menyn är öppen", paused ? "Tryck ▶ Fortsätt när du vill köra" : ""); }
    readQuestion();
  }
  function readQuestion() {
    stopRec();
    state = "speaking"; const t = ++tok;
    show("speaking", "Läser upp frågan…", "Mikrofonen är av medan jag pratar – tryck på mikrofonen för att svara direkt");
    voActive();
    voSay([{ text: voSpeakable(q.prompt), lang: q.promptLang, rate: q.promptLang === "sv" ? 1 : 0.9 }], () => {
      if (t !== tok || dead) return;
      q.read = true;
      setTimeout(() => { if (t === tok && !dead) listen(); }, 300);   // vänta tills ljudet har tystnat helt
    });
  }
  function listen() {
    if (dead || failed || !q) return;
    if (paused || blocked) { resumeTo = "listen"; return; }
    state = "listening"; tok++;
    lastHeard = Date.now();
    showListening();
    recWanted = true;
    startRec();
  }

  // ----- Rättning och resultat -----
  async function grade(text, correct, { question = "" } = {}) {
    tok++;
    clearTimeout(cdT); clearTimeout(cmdT);
    const typed = String(text || "").trim();
    let segs;
    if (answerSegs && typed === segsText(answerSegs)) segs = answerSegs;
    else if (typed && typed === written.trim()) segs = segsNow().concat(interim ? [[interim]] : []);
    else segs = typed ? [[typed]] : [];
    stopRec(); voSilence();
    state = "grading";
    if (!failed) show("grading", isLongAnswer(correct) && aiEnabled() && navigator.onLine && typed ? "Rättar… (AI:n läser ditt svar)" : "Rättar…", "");
    const r = await voGrade(segs, correct, { lang: q?.answerLang || "sv", question, explain });
    lastPct = r.pct;
    return r;
  }
  function after(r, { retry = false } = {}) {
    if (dead) return;
    tok++;
    // (Kort som kommer tillbaka efter fel ger inget XP – ljudet spelas ändå av övningen, se practiceSession)
    if (failed) return;
    fbParts = r.sayParts;
    state = "feedback";
    if (paused || blocked) { resumeTo = "next"; return show("paused", paused ? "Pausat" : "Pausat medan menyn är öppen", "Resultatet visas nedanför"); }
    readFeedback(380);
  }
  function readFeedback(delay = 0) {
    state = "feedback"; const t = ++tok;
    clearTimeout(cdT); cd.classList.add("hidden");
    show("feedback", `${lastPct} % – läser upp resultatet`, "");
    setTimeout(() => {
      if (t !== tok || dead) return;
      voSay(fbParts || [], () => { if (t === tok && !dead) countdown(); });
    }, delay);
  }
  function countdown() {
    if (dead || failed) return;
    if (paused || blocked) { resumeTo = "next"; return; }
    state = "countdown"; const t = ++tok;
    // Med Gå vidare automatiskt (Inställningar) gäller den tiden här också
    const ms = typeof autoNextOn === "function" && autoNextOn() ? autoNextSec() * 1000 : VO_NEXT_MS;
    show("feedback", `Nästa fråga om ${String(ms / 1000).replace(".", ",")} ${ms === 1000 ? "sekund" : "sekunder"}…`, "Tryck ⏸ Pausa för att stanna kvar");
    cd.style.setProperty("--cd", ms + "ms");
    cd.classList.remove("hidden", "run"); void cd.offsetWidth; cd.classList.add("run");
    clearTimeout(cdT);
    cdT = setTimeout(() => { if (t === tok && !dead) { cd.classList.add("hidden"); goNext(); } }, ms);
  }

  // ----- Paus (knappen, menyer som öppnas, appen i bakgrunden) -----
  function suspend() {
    if (state === "speaking") resumeTo = q?.read ? "listen" : "ask";
    else if (state === "listening") resumeTo = "listen";
    else if (state === "feedback" || state === "countdown") resumeTo = "next";
    tok++;
    clearTimeout(cdT); clearTimeout(cmdT); cd.classList.add("hidden");
    stopRec(); voSilence();
    if (state === "countdown") state = "feedback";
    if (failed) return;
    show("paused", paused ? "Pausat" : "Pausat medan menyn är öppen", paused ? "Tryck ▶ Fortsätt eller på mikrofonen" : "Fortsätter när du stänger den");
  }
  function resume() {
    if (dead || failed || paused || blocked) return;
    if (state === "grading") return show("grading", "Rättar…", "");    // resultatet kommer strax
    const to = resumeTo; resumeTo = null;
    if (!q) return;
    if (to === "ask") readQuestion();
    else if (to === "next") countdown();
    else listen();
  }
  function togglePause() {
    if (failed) return;
    if (paused) {
      paused = false;
      if (!resumeTo && state !== "grading") resumeTo = state === "feedback" || state === "countdown" ? "next" : q?.read ? "listen" : "ask";
      if (blocked) show("paused", "Pausat medan menyn är öppen", "Fortsätter när du stänger den");
      else resume();
    } else { paused = true; suspend(); }
  }

  // ----- Knappar -----
  bDone.onclick = () => { if (!bDone.disabled) { answerSegs = null; finishAnswer(); } };
  bRe.onclick = () => { if (!bRe.disabled) restartAnswer(false); };
  bPause.onclick = togglePause;
  bRead.onclick = () => {
    if (failed || !q || blocked) return;
    paused = false; resumeTo = null;
    if (state === "feedback" || state === "countdown") return readFeedback();
    if (state === "grading") return;
    readQuestion();
  };
  mic.onclick = () => {
    if (failed) return;
    // Under uppläsningen av frågan: hoppa över den och lyssna direkt
    if (state === "speaking" && !paused && !blocked) { voSilence(); q.read = true; return listen(); }
    togglePause();
  };

  // ----- Vakt: menyer, appen i bakgrunden, långa tystnader -----
  const loop = setInterval(() => {
    if (dead) return;
    if (!alive(input)) return destroy();
    const b = document.hidden || !!document.querySelector(VO_BLOCKERS);
    if (b !== blocked) { blocked = b; if (b) suspend(); else if (!paused) resume(); }
    if (state === "listening" && !paused && !blocked && !failed && Date.now() - lastHeard > VO_SILENCE_MS) {
      paused = true; suspend();
      show("paused", "Pausat – jag har inte hört något på ett tag", "Tryck ▶ Fortsätt när du vill köra igen");
    }
  }, 300);
  const onHide = () => destroy();
  addEventListener("pagehide", onHide);

  function destroy() {
    if (dead) return;
    dead = true; tok++;
    clearInterval(loop); clearTimeout(cdT); clearTimeout(cmdT); clearTimeout(restartT); clearTimeout(flashT);
    recWanted = false;
    const r = rec; rec = null;
    if (r) { try { r.abort(); } catch { /* */ } }
    voSilence();
    input.removeEventListener("input", onEdit);
    removeEventListener("pagehide", onHide);
    if (voiceCtl === ctl) voiceCtl = null;
  }

  show("idle", "Röstläget är på", "");
  const ctl = { ask, grade, after, destroy, showResult: voShowResult, get failed() { return failed; } };
  voiceCtl = ctl;
  return ctl;
}

// =====================================================================
//  ⚙ Inställningar: av/på-knappen
// =====================================================================
async function voAskMic() {
  const md = navigator.mediaDevices;
  if (!md?.getUserMedia) return true;          // går inte att fråga i förväg – taligenkänningen frågar själv
  try {
    const s = await md.getUserMedia({ audio: true });
    s.getTracks().forEach(t => t.stop());
    return true;
  } catch (e) {
    return e?.name === "NotFoundError" || e?.name === "OverconstrainedError" ? "none" : false;
  }
}
function voSettings(from) {
  const inp = view.querySelector("#voiceToggle"), info = view.querySelector("#voiceInfo");
  const row = inp?.closest(".setting-row");
  if (!inp || !info || !row) return;
  const base = "Appen läser upp frågan och lyssnar på ditt svar – i Skrivförhör under Öva" + (voIsIOS() ? ". Fungerar bara delvis på iPhone och iPad." : "");
  const lock = text => { inp.checked = false; inp.disabled = true; row.classList.add("vo-off"); info.textContent = text; };
  if (!voiceSupported()) return lock("Fungerar inte i den här webbläsaren. Använd Chrome eller Edge på dator, Android eller Chromebook.");
  // Inne i ett annat övningsläge när röstläget slås på
  const otherMode = typeof STUDY_VIEWS !== "undefined" && STUDY_VIEWS.has(from) && from !== "write";
  if (!voiceWanted() && otherMode) return lock("Fungerar bara i Skriv-läget");
  inp.checked = voiceWanted();
  info.textContent = base;
  inp.onchange = async () => {
    info.classList.remove("vo-warn");
    if (!inp.checked) { save("app.voice", "off"); voiceCtl?.destroy(); info.textContent = base; toast("🎙️ Röstläget är av"); return; }
    inp.disabled = true;
    info.textContent = "Väntar på tillstånd att använda mikrofonen…";
    const ok = await voAskMic();
    if (!alive(inp)) { if (ok === true) save("app.voice", "on"); return; }
    inp.disabled = false;
    if (ok === true) {
      save("app.voice", "on");
      info.textContent = base;
      toast("🎙️ Röstläget är på – välj Skrivförhör under Öva");
      burst(row, ["✨", "⭐", "🎉"], 10);
    } else {
      inp.checked = false; save("app.voice", "off");
      info.classList.add("vo-warn");
      info.textContent = ok === "none"
        ? "Hittar ingen mikrofon. Koppla in eller slå på mikrofonen och försök igen."
        : "Röstläget behöver mikrofonen. Tillåt mikrofonen för sidan (ikonen vid adressfältet) och slå på röstläget igen.";
      toast(ok === "none" ? "🎙️ Hittar ingen mikrofon" : "🎙️ Röstläget behöver mikrofonen – det stängdes av");
    }
  };
}

// =====================================================================
//  Öva-menyn: med röstläget på går bara Skrivförhör att välja
// =====================================================================
function voMenu(deck) {
  if (currentView !== "practice" || !voiceOn()) return;
  const grid = view.querySelector("#pmGrid");
  if (!grid || view.querySelector(".vo-banner")) return;
  grid.querySelectorAll(".pm-mode").forEach(b => {
    const small = b.querySelector("small");
    if (b.dataset.mode === "write") {
      if (b.disabled) return;
      b.classList.add("vo-mode");
      if (small) small.textContent = "🎙️ Röstläge: appen läser upp frågan och lyssnar på ditt svar";
      return;
    }
    b.disabled = true; b.classList.add("off", "vo-locked"); b.classList.remove("recommended");
    b.querySelector(".pm-rec")?.remove();
    if (small) small.textContent = VO_LOCKED;
  });
  view.querySelectorAll(".pm-smart").forEach(b => {
    b.disabled = true; b.classList.add("off", "vo-locked");
    const s = b.querySelector(".pm-adv-text small");
    if (s) s.textContent = VO_LOCKED;
    b.querySelectorAll(".pm-smart-pills, .pm-new").forEach(x => x.remove());
  });
  const ban = el("div", "vo-banner");
  const ic = el("span", "vo-banner-ic"); ic.innerHTML = VO_ICON.mic;
  const tx = el("span", "vo-banner-tx");
  tx.append(el("b", "", "Röstläget är på"), el("small", "", "Bara Skrivförhör går att välja just nu"));
  const off = el("button", "vo-banner-off", "Stäng av"); off.type = "button";
  off.onclick = () => { save("app.voice", "off"); toast("🎙️ Röstläget är av"); showPracticeMenu(deck); };
  ban.append(ic, tx, off);
  (view.querySelector("#pmInfo") || grid).after(ban);
}

// ---------- Kopplingar till resten av appen ----------
(function voHooks() {
  const realMenu = showPracticeMenu;
  showPracticeMenu = function (deck) {
    realMenu(deck);
    try { voMenu(deck); } catch (e) { console.warn("Röstläget:", e); }
  };
  // Måste ligga i en fil som laddas efter decks.js (där klViewChange deklareras)
  let last = typeof currentView === "string" ? currentView : "home";
  const prevKl = typeof klViewChange === "function" ? klViewChange : null;
  window.klViewChange = function (name) {
    if (prevKl) prevKl(name);
    const from = last; last = name;
    if (name !== "write" && voiceCtl) voiceCtl.destroy();     // röst och mikrofon av direkt när man lämnar Skrivförhöret
    if (name === "settings") setTimeout(() => { if (currentView === "settings") voSettings(from); }, 0);
  };
})();
