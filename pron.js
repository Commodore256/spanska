"use strict";
// =====================================================================
//  🎤 Uttalsträning (Öva → Uttalsträning, bara språk)
// =====================================================================
// Säg ord eller meningar – appen lyssnar, ger poäng 0–100 och visar vilka ord och bokstäver som blev fel,
// med tips om ljuden för just det språket (rr och j på spanska, ü och ch på tyska, th på engelska …).
// Lyssna först: 🔊 med en riktig röst från servern om den finns (annars enhetens), 🐢 långsamt.
// 🦉 Varför? frågar AI:n vad som troligen blev fel. Tre lägen: ord ur kortleken (räknas som svar på korten),
// meningar (samma som i Äventyret – hämtas av AI:n om de saknas) och svåra ljud (färdiga övningar per språk).

if (typeof STUDY_VIEWS !== "undefined") STUDY_VIEWS.add("pron");
if (typeof KIND_KEEP_VIEWS !== "undefined") KIND_KEEP_VIEWS.add("pron");
const PR_PREF = "app.pronKind";   // senast valda läget (ord, meningar eller ljud)

// Uttalsträningen ersätter den gamla Uttal-övningen i Öva-menyn (samma id, så att dagens utmaningar och märken räknas)
if (typeof MODES !== "undefined") {
  const m = { id: "speak", icon: "🎤", name: "Uttalsträning", desc: "Säg ord och meningar – få poäng och se vilka ljud som blev fel", run: d => showPron(d), lang: true, mic: true, noDeck: true };
  const i = MODES.findIndex(x => x.id === "speak");
  if (i >= 0) MODES.splice(i, 1, m); else MODES.push(m);
}

// ---------- Ljuden: [mönster, namn, tips] per språk ----------
const PR_SOUNDS = {
  es: [
    [/rr|^r/g, "rr", "Rullat r: låt tungspetsen vibrera mot gommen bakom framtänderna – som när man härmar en motor. Gäller rr och r i början av ett ord."],
    [/(?<=[aeiouáéíóú])r(?=[aeiouáéíóú])/g, "r", "Enkelt r mellan vokaler: ett enda snabbt slag med tungspetsen – nästan som ett d."],
    [/j|g(?=[eiéí])/g, "j", "j (och g före e och i) låter som ett kraftigt h längst bak i halsen – som ch i tyska ”Bach”."],
    [/ll|y(?=[aeiouáéíóú])/g, "ll", "ll och y före en vokal låter som ett svenskt j: llamo ≈ ”jamo”."],
    [/ñ/g, "ñ", "ñ låter som nj i ”Sonja”: año ≈ ”anjo”."],
    [/z|c(?=[eiéí])/g, "z", "z och c före e och i uttalas i Spanien som engelskt th i ”think” – tungan mellan tänderna."],
    [/v/g, "v", "v uttalas som b – läpparna nuddar varandra."],
    [/h/g, "h", "h är stumt – det hörs inte alls: hola ≈ ”ola”."],
    [/qu/g, "qu", "qu = k (u:et hörs inte): queso ≈ ”keso”."],
    [/[áéíóú]/g, "´", "Accenten visar var betoningen ligger – säg den stavelsen starkare."],
    [/[eo](?=\b)/g, "vokal", "Vokalerna är korta och rena – säg slutvokalen tydligt och dra inte ut den."]
  ],
  de: [
    [/(?<=[aou]|au)ch/g, "ach", "ch efter a, o och u: ett raspigt ljud långt bak i halsen (ach, Buch)."],
    [/(?<![aous])ch/g, "ich", "ch efter e, i, ä, ö och ü: som ett mjukt tj-ljud i ”tjugo” (ich, nicht)."],
    [/ü/g, "ü", "ü låter som svenskt y."],
    [/ö/g, "ö", "ö låter som svenskt ö."],
    [/ä/g, "ä", "ä låter som svenskt ä."],
    [/tz|z/g, "z", "z = ts, som i ”katts”: Zeit ≈ ”tsajt”."],
    [/w/g, "w", "w uttalas som svenskt v."],
    [/v/g, "v", "v uttalas oftast som f: Vater ≈ ”fater”."],
    [/^s[tp]/g, "st/sp", "st och sp i början av ett ord uttalas scht och schp: Straße, spielen."],
    [/sch/g, "sch", "sch = ett sj-ljud, som engelska sh."],
    [/ei/g, "ei", "ei = aj: Eis ≈ ”ajs”."],
    [/ie/g, "ie", "ie = ett långt i: Liebe ≈ ”liibe”."],
    [/eu|äu/g, "eu", "eu och äu = oj: heute ≈ ”hojte”."],
    [/ß/g, "ß", "ß = ett vanligt s."],
    [/er$/g, "-er", "-er i slutet låter nästan som ett kort a: Vater ≈ ”fata”."],
    [/r/g, "r", "Tyskt r är skorrande, längst bak i halsen."]
  ],
  fr: [
    [/ou/g, "ou", "ou = svenskt o, som i ”bo”: roue ≈ ”ro”."],
    [/(?<!o)u(?![nm])/g, "u", "u = svenskt y, med rundade läppar: rue ≈ ”ry”."],
    [/[ae]n|[ae]m(?=[bp])|on|om(?=[bp])|ain|ein|in|im(?=[bp])|un/g, "nasal", "Nasalt ljud: luften går ut genom näsan och n:et sägs inte: bon, vin, un."],
    [/r/g, "r", "Franskt r är skorrande, längst bak i halsen."],
    [/oi/g, "oi", "oi = oa: moi ≈ ”moa”."],
    [/eau|au/g, "eau", "eau och au = ett slutet å."],
    [/gn/g, "gn", "gn = nj: montagne ≈ ”mongtanj”."],
    [/ch/g, "ch", "ch = ett sj-ljud, som engelska sh."],
    [/j|g(?=[eiy])/g, "j", "j och g före e och i = ett tonande sj-ljud, som i ”garage”."],
    [/[tsdxpz]$/g, "stum", "Slutkonsonanten (t, s, d, x, p, z) hörs oftast inte: petit ≈ ”pti”."],
    [/h/g, "h", "h är stumt på franska."]
  ],
  it: [
    [/([bcdfglmnprstvz])\1/g, "dubbel", "Dubbelkonsonant: håll kvar ljudet lite längre – pala och palla är olika ord."],
    [/gli/g, "gli", "gli = lj, som i ”familj”: figlio ≈ ”filjo”."],
    [/gn/g, "gn", "gn = nj: gnocchi ≈ ”njåcki”."],
    [/sc(?=[ei])/g, "sci", "sc före e och i = ett sj-ljud: pesce."],
    [/c(?=[ei])/g, "ci", "c före e och i = tj, som i ”tjej”: ciao."],
    [/ch/g, "ch", "ch = k: chiesa ≈ ”kiesa”."],
    [/g(?=[ei])/g, "gi", "g före e och i = dj: gelato ≈ ”djelato”."],
    [/z/g, "z", "z = ts eller ds: pizza ≈ ”pittsa”."],
    [/r/g, "r", "Rullat r: tungspetsen vibrerar mot gommen."],
    [/h/g, "h", "h är stumt på italienska."]
  ],
  pt: [
    [/ão|ões|ãe|õe/g, "ão", "Nasalt ljud: luften går ut genom näsan – ão ≈ ”aong”."],
    [/lh/g, "lh", "lh = lj: filho ≈ ”filjo”."],
    [/nh/g, "nh", "nh = nj: vinho ≈ ”vinjo”."],
    [/rr|^r/g, "rr", "rr och r i början: ett strävt ljud bak i halsen."],
    [/s$|s(?=[ptkcfm])/g, "s", "s i slutet och före en konsonant = ett sj-ljud (som man säger i Portugal)."],
    [/e$/g, "-e", "e i slutet är nästan stumt i Portugal."],
    [/ç/g, "ç", "ç = s."],
    [/h/g, "h", "h är stumt på portugisiska."]
  ],
  en: [
    [/th/g, "th", "th: lägg tungan mellan tänderna och blås (think) – eller samma sak med ton (this)."],
    [/wh|w/g, "w", "w: runda läpparna som till ett u – det är inte ett svenskt v."],
    [/v/g, "v", "v: de övre tänderna mot underläppen, med ton."],
    [/r(?![aeiouy])/g, "r", "Brittiskt r hörs inte före en konsonant eller i slutet av ett ord: water ≈ ”wåtå”."],
    [/j|g(?=[eiy])/g, "j", "j (och ofta g före e och i) = dj: job ≈ ”djåbb”."],
    [/z/g, "z", "z är ett tonande s – som ett surrande bi."],
    [/ed$/g, "-ed", "-ed uttalas t, d eller id beroende på ljudet före: walked, played, wanted."],
    [/sh|ch/g, "sh", "sh = sj-ljud, ch = tj-ljud."]
  ]
};
// Färdiga övningar med svåra ljud (ord och korta meningar)
const PR_DRILLS = {
  es: [["perro", "hund"], ["pero", "men"], ["carro", "kärra"], ["caro", "dyr"], ["jamón", "skinka"], ["gente", "folk"], ["llamar", "ringa"], ["año", "år"],
    ["zapato", "sko"], ["cerveza", "öl"], ["vaca", "ko"], ["hola", "hej"], ["queso", "ost"], ["guitarra", "gitarr"],
    ["El perro de Rosa corre rápido.", "Rosas hund springer snabbt."], ["Juan juega en el jardín.", "Juan leker i trädgården."],
    ["Mañana llueve en la montaña.", "Imorgon regnar det i bergen."], ["Quiero un zumo de naranja.", "Jag vill ha en apelsinjuice."]],
  de: [["Bücher", "böcker"], ["schön", "vacker"], ["Mädchen", "flicka"], ["ich", "jag"], ["Buch", "bok"], ["Zeit", "tid"], ["Wasser", "vatten"],
    ["Vater", "pappa"], ["Straße", "gata"], ["spielen", "spela"], ["Eis", "glass"], ["Liebe", "kärlek"], ["heute", "idag"], ["Brötchen", "frukostbröd"],
    ["Ich möchte zwei Brötchen, bitte.", "Jag skulle vilja ha två frukostbröd, tack."], ["Die Kirche ist sehr schön.", "Kyrkan är väldigt vacker."],
    ["Wir spielen heute Fußball.", "Vi spelar fotboll idag."], ["Zwölf Zwerge zählen Zucker.", "Tolv dvärgar räknar socker."]],
  fr: [["rue", "gata"], ["roue", "hjul"], ["bonjour", "god dag"], ["pain", "bröd"], ["vin", "vin"], ["un", "en"], ["beaucoup", "mycket"],
    ["oiseau", "fågel"], ["montagne", "berg"], ["chocolat", "choklad"], ["jardin", "trädgård"], ["petit", "liten"], ["heureux", "lycklig"], ["grenouille", "groda"],
    ["Je voudrais un croissant, s'il vous plaît.", "Jag skulle vilja ha en croissant, tack."], ["Il fait très beau aujourd'hui.", "Det är väldigt fint väder idag."],
    ["Une rue tranquille en ville.", "En lugn gata i stan."], ["Mon oncle a un grand jardin.", "Min farbror har en stor trädgård."]],
  it: [["pala", "spade"], ["palla", "boll"], ["fatto", "gjort"], ["figlio", "son"], ["gnocchi", "gnocchi"], ["ciao", "hej"], ["chiesa", "kyrka"],
    ["gelato", "glass"], ["pizza", "pizza"], ["pesce", "fisk"], ["raro", "sällsynt"], ["famiglia", "familj"], ["bagno", "badrum"], ["cena", "middag"],
    ["Vorrei una pizza, per favore.", "Jag skulle vilja ha en pizza, tack."], ["Il figlio della signora è gentile.", "Damens son är snäll."],
    ["Mangiamo gli gnocchi stasera.", "Vi äter gnocchi ikväll."], ["La chiesa è vicino alla piazza.", "Kyrkan ligger nära torget."]],
  pt: [["pão", "bröd"], ["coração", "hjärta"], ["filho", "son"], ["vinho", "vin"], ["rato", "råtta"], ["carro", "bil"], ["mesas", "bord"],
    ["leite", "mjölk"], ["obrigado", "tack"], ["cidade", "stad"], ["mãe", "mamma"], ["praça", "torg"], ["trabalho", "arbete"], ["amanhã", "imorgon"],
    ["Bom dia, como estás?", "God morgon, hur mår du?"], ["Obrigado pelo pão.", "Tack för brödet."],
    ["O meu filho bebe leite.", "Min son dricker mjölk."], ["Amanhã vou à praça.", "Imorgon går jag till torget."]],
  en: [["think", "tänka"], ["this", "detta"], ["three", "tre"], ["very", "mycket"], ["water", "vatten"], ["world", "värld"], ["weather", "väder"],
    ["thought", "tanke"], ["vegetable", "grönsak"], ["comfortable", "bekväm"], ["Wednesday", "onsdag"], ["squirrel", "ekorre"], ["jewellery", "smycken"], ["queue", "kö"],
    ["Thank you very much.", "Tack så mycket."], ["The weather is lovely today.", "Vädret är härligt idag."],
    ["Three thin thieves thought a thousand thoughts.", "Tre smala tjuvar tänkte tusen tankar."], ["We went to the theatre on Wednesday.", "Vi gick på teater i onsdags."]]
};
// Siffror som taligenkänningen kan skriva i stället för ord
const PR_NUM = {
  es: ["cero", "uno", "dos", "tres", "cuatro", "cinco", "seis", "siete", "ocho", "nueve", "diez", "once", "doce"],
  de: ["null", "eins", "zwei", "drei", "vier", "fünf", "sechs", "sieben", "acht", "neun", "zehn", "elf", "zwölf"],
  fr: ["zéro", "un", "deux", "trois", "quatre", "cinq", "six", "sept", "huit", "neuf", "dix", "onze", "douze"],
  it: ["zero", "uno", "due", "tre", "quattro", "cinque", "sei", "sette", "otto", "nove", "dieci", "undici", "dodici"],
  pt: ["zero", "um", "dois", "três", "quatro", "cinco", "seis", "sete", "oito", "nove", "dez", "onze", "doze"],
  en: ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"]
};

// ---------- Jämföra det du sa med det du skulle säga ----------
function prNorm(s) { return stripAccents(String(s || "").toLowerCase()).replace(/[¿¡?!.,;:…"“”„«»()\[\]–—]/g, " ").replace(/[’']/g, "'").replace(/\s+/g, " ").trim(); }
const prIsWord = w => /[\p{L}\p{N}]/u.test(w);
function prWords(s) { return prNorm(s).split(" ").filter(prIsWord); }
// Texten som ord att visa: { t: som det står, n: jämförs, w: är ett ord (inte bara skiljetecken) }
function prToks(text) {
  return String(text || "").split(/\s+/).filter(Boolean).map(t => { const n = prNorm(t).replace(/\s+/g, ""); return { t, n, w: prIsWord(n) }; });
}
function prWordSim(a, b) {
  if (a === b) return 1;
  const nums = (PR_NUM[cfg().lang] || []).map(x => stripAccents(x));
  if (/^\d+$/.test(b) && nums[Number(b)] === a) return 1;
  if (/^\d+$/.test(a) && nums[Number(a)] === b) return 1;
  return similarity(a, b);
}
// Parar ihop orden du skulle säga med orden som hördes (i ordning). Ger likheten 0–1 för varje ord.
function prAlign(T, H) {
  const n = T.length, m = H.length;
  const dp = Array.from({ length: n + 1 }, () => new Float64Array(m + 1));
  const bt = Array.from({ length: n + 1 }, () => new Int8Array(m + 1));
  for (let i = 1; i <= n; i++) for (let j = 0; j <= m; j++) {
    let best = dp[i - 1][j], b = 1;
    if (j > 0 && dp[i][j - 1] > best) { best = dp[i][j - 1]; b = 2; }
    if (j > 0) { const s = prWordSim(T[i - 1], H[j - 1]); if (s >= .34) { const v = dp[i - 1][j - 1] + s; if (v > best) { best = v; b = 3; } } }
    dp[i][j] = best; bt[i][j] = b;
  }
  const out = T.map(() => ({ sim: 0, heard: "" }));
  let i = n, j = m, used = 0;
  while (i > 0) {
    const b = bt[i][j];
    if (b === 3) { out[i - 1] = { sim: prWordSim(T[i - 1], H[j - 1]), heard: H[j - 1] }; used++; i--; j--; }
    else if (b === 2) j--;
    else i--;
  }
  return { words: out, extra: Math.max(0, m - used) };
}
function prScore(target, heard) {
  const T = prToks(target).filter(x => x.w).map(x => x.n), H = prWords(heard);
  if (!T.length) return { score: 0, words: [] };
  const al = prAlign(T, H);
  const tot = T.reduce((s, w) => s + w.length, 0);
  // Ett ljud fel i ett kort ord är mycket (perro → pero), så nästan rätt ger färre poäng än rätt
  let sc = al.words.reduce((s, x, k) => s + (x.sim >= .999 ? 1 : x.sim * x.sim) * T[k].length, 0) / tot;
  if (al.extra) sc *= Math.max(.85, 1 - .05 * al.extra);
  return { score: Math.round(100 * sc), words: al.words, T, heard };
}
// Vilka bokstäver i ordet saknades eller blev fel (längsta gemensamma följd)
function prBadLetters(word, heard) {
  const a = [...word].map(ch => stripAccents(ch.toLowerCase())), b = [...stripAccents(String(heard || "").toLowerCase())];
  const n = a.length, m = b.length;
  const L = Array.from({ length: n + 1 }, () => new Int16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const ok = new Set();
  let i = 0, j = 0;
  while (i < n && j < m) { if (a[i] === b[j]) { ok.add(i); i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) i++; else j++; }
  return a.map((ch, k) => /[a-z0-9ßæœ]/.test(ch) && !ok.has(k));
}
// Ljuden (tipsen) som finns i ett ord – och, om bad är givet, bara de som rör bokstäverna som blev fel
function prSoundsIn(word, bad = null) {
  const rules = PR_SOUNDS[cfg().lang] || [], w = String(word || "").toLowerCase(), out = [];
  for (const [re, key, tip] of rules) {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(w))) {
      const s = m.index, e = s + Math.max(1, m[0].length);
      if (!bad || bad.slice(s, e).some(Boolean)) { out.push({ key, tip }); break; }
      if (!m[0].length) re.lastIndex++;
    }
  }
  return out;
}

// ---------- Rösten att härma ----------
const prAudio = new Map();   // text → ljudet (så att det spelas direkt nästa gång)
async function prPlay(text, slow, btn) {
  const lang = cfg().lang, off = typeof phVoiceOff !== "undefined" ? phVoiceOff : {};
  if (!off[lang] && aiEnabled() && navigator.onLine) {
    try {
      let url = prAudio.get(text);
      if (!url) {
        if (btn) btn.classList.add("busy");
        const ai = aiConfig();
        const r = await fetchJson(ai.url.replace(/\/+$/, ""), { method: "POST", headers: aiHeaders(ai), body: JSON.stringify({ mode: "tts", cfg: aiCfgPayload(), text, voice: "f1" }) }, 15000);
        if (!r.audio) throw new Error("ingen röst");
        url = `data:${r.mime || "audio/mpeg"};base64,${r.audio}`;
        prAudio.set(text, url);
        if (prAudio.size > 60) prAudio.delete(prAudio.keys().next().value);
      }
      const a = new Audio(url);
      a.preservesPitch = true;
      a.playbackRate = slow ? .7 : 1;
      await a.play();
      return;
    } catch (e) { if (e.status === 501) off[lang] = true; }
    finally { if (btn) btn.classList.remove("busy"); }
  }
  speak(text, slow ? .55 : .85);
}

// ---------- Startsidan: vad vill du öva? ----------
function showPron(deck, kind = null) {
  titleEl.textContent = "Uttalsträning";
  render("tpl-pron", "pron");
  goBack = deck.back; reopen = () => showPron(deck);
  const root = view.querySelector(".pr-view");
  const lang = cfg().lang, name = (langInfo().name || "språket").toLowerCase();
  const items = (deck.items || []).filter(it => it.es && it.sv);
  const KINDS = [
    { id: "words", ic: "words", t: "Ord ur kortleken", d: items.length ? `${Math.min(SESSION_SIZE, items.length)} ord ur ${deck.name || "kortleken"} – räknas som svar på korten` : "Det finns inga kort här", off: !items.length },
    { id: "sent", ic: "sent", t: "Meningar", d: "Korta meningar med dina ord – som i Äventyret", off: !items.length },
    { id: "sounds", ic: "sounds", t: "Svåra ljud", d: `Ord och meningar med de knepigaste ljuden på ${name}`, off: !PR_DRILLS[lang] }
  ];
  const last = load(PR_PREF, "words");
  let pick = kind || (KINDS.find(k => k.id === last && !k.off) || KINDS.find(k => !k.off) || KINDS[2]).id;
  const ICON = {
    words: `<svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="13" height="15" rx="2.5" fill="currentColor" opacity=".35"/><rect x="7.5" y="3" width="13" height="15" rx="2.5" fill="currentColor"/></svg>`,
    sent: `<svg viewBox="0 0 24 24"><path d="M4 5h16a1.5 1.5 0 0 1 1.5 1.5v8A1.5 1.5 0 0 1 20 16h-9l-5 4v-4H4a1.5 1.5 0 0 1-1.5-1.5v-8A1.5 1.5 0 0 1 4 5z" fill="currentColor"/><path d="M6.5 9h11M6.5 12h7" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/></svg>`,
    sounds: `<svg viewBox="0 0 24 24"><path d="M3 12h2M7 8v8M11 4v16M15 7v10M19 10v4M21 12h0" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>`
  };
  root.innerHTML = `<div class="pr-start">
      <div class="pr-hero"><span class="pr-hero-ic">${PR_MIC}</span><span><b>Uttalsträning</b><small>Lyssna, säg det själv och se vilka ljud som blev rätt och fel. Uttal som i ${(typeof PH_LANDS !== "undefined" && PH_LANDS[lang]?.land) || "landet"}.</small></span></div>
      <div class="pr-kinds" role="radiogroup" aria-label="Vad vill du öva på?"></div>
      <button type="button" class="adv-btn big pr-go">BÖRJA</button>
    </div>`;
  const box = root.querySelector(".pr-kinds");
  KINDS.forEach((k, i) => {
    const b = el("button", "pr-kind" + (k.id === pick ? " on" : "")); b.type = "button";
    b.setAttribute("role", "radio"); b.setAttribute("aria-checked", String(k.id === pick));
    b.style.setProperty("--i", i);
    b.disabled = !!k.off;
    b.innerHTML = `<span class="pr-kind-ic">${ICON[k.ic]}</span><span class="pr-kind-tx"><b></b><small></small></span>`;
    b.querySelector("b").textContent = k.t; b.querySelector("small").textContent = k.d;
    b.onclick = () => { pick = k.id; box.querySelectorAll(".pr-kind").forEach(x => { const on = x === b; x.classList.toggle("on", on); x.setAttribute("aria-checked", String(on)); }); sfx("select"); };
    box.append(b);
  });
  root.querySelector(".pr-go").onclick = () => { save(PR_PREF, pick); prStart(deck, pick); };
}
const PR_MIC = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 14a3 3 0 0 0 3-3V5a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-3.08A7 7 0 0 0 19 11z" fill="currentColor"/></svg>`;

// Bygger omgången: { text, sv, item (kort, räknas som svar) }
async function prStart(deck, kind) {
  const items = (deck.items || []).filter(it => it.es && it.sv);
  const clean = t => withoutParens(String(t || "").split("/")[0]).trim();
  let queue = [];
  if (kind === "words") {
    queue = buildSession(deck).map(q => ({ text: clean(q.item.es), sv: clean(q.item.sv), item: q.item, retry: q.retry }));
  } else if (kind === "sent") {
    const words = shuffle(items.slice()).slice(0, 24);
    const have = () => words.flatMap(w => (typeof advSentFor === "function" ? advSentFor(w) : []).map(s => ({ text: s.es, sv: s.sv })));
    let list = have();
    if (list.length < 6 && typeof advSentFetch === "function") {
      const w = prWait("Hämtar meningar med dina ord …");
      try { await advSentFetch(words.slice(0, 12)); } finally { w.remove(); }
      if (currentView !== "pron") return;
      list = have();
    }
    // Korten som redan är meningar räknas också
    items.filter(it => wordCount(it.es) >= 3).forEach(it => list.push({ text: clean(it.es), sv: clean(it.sv) }));
    const seen = new Set();
    queue = shuffle(list).filter(x => { const k = prNorm(x.text); if (!k || seen.has(k)) return false; seen.add(k); return true; }).slice(0, 8);
    if (!queue.length) { toast(aiEnabled() ? "Kunde inte hämta några meningar just nu – prova ord eller svåra ljud" : ktFree() ? "Nya meningar ingår i Basic – prova ord eller svåra ljud" : "Meningarna skrivs av AI:n – logga in, eller prova ord eller svåra ljud"); return showPron(deck, "words"); }
  } else {
    const d = PR_DRILLS[cfg().lang] || [];
    const words = shuffle(d.filter(x => wordCount(x[0]) < 3)).slice(0, 6), sents = shuffle(d.filter(x => wordCount(x[0]) >= 3)).slice(0, 3);
    queue = [...words, ...sents].map(([text, sv]) => ({ text, sv }));
  }
  if (!queue.length) { toast("Inget att öva på här"); return; }
  prRun(deck, kind, queue);
}
function prWait(text) {
  const w = el("div", "pr-wait");
  if (typeof mascotEl === "function") w.append(mascotEl("think", "pr-wait-owl"));
  w.append(el("b", "", text), el("span", "pr-dots", ""));
  view.querySelector(".pr-view")?.append(w);
  return w;
}

// ---------- Övningen ----------
function prRun(deck, kind, queue) {
  render("tpl-pron", "pron");
  titleEl.textContent = "Uttalsträning";
  goBack = () => showPron(deck, kind); reopen = goBack;
  const root = view.querySelector(".pr-view");
  const SR = speechRecognitionClass();
  const total = queue.length, sess = practiceSession();
  let cur = null, done = 0, right = 0, tries = 0, best = null, rec = null, listening = false, scores = [];
  root.innerHTML = `<div class="practice-head"><p class="muted pr-prog"></p><span id="combo" class="combo hidden"></span></div>
    <div class="pbar"><i id="pbarFill"></i></div>
    <div class="card static pr-card">
      <small class="lang-tag pr-kicker">Säg det här</small>
      <div class="pr-target" lang="${langInfo().tts}"></div>
      <div class="pr-sv muted"></div>
      <div class="pr-ears">
        <button type="button" class="pr-ear pr-play"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.5l4.5 4V5.5l-4.5 4H4z" fill="currentColor"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg><span>Lyssna</span></button>
        <button type="button" class="pr-ear pr-slow"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 16.5c0-4.5 3.3-8 7.5-8 3.6 0 6.5 2.6 6.5 6v2H5z" fill="currentColor"/><circle cx="20" cy="11" r="2" fill="currentColor"/><path d="M6 19.5h3M15 19.5h3" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg><span>Långsamt</span></button>
      </div>
      <div class="pr-chips"></div>
      <p class="pr-chiptip hidden"></p>
    </div>
    <div class="pr-mic-wrap">
      <button type="button" class="pr-mic">${PR_MIC}<span>Tryck och säg det</span></button>
      <p class="pr-live muted" aria-live="polite"></p>
    </div>
    <div class="pr-result hidden" aria-live="polite"></div>
    <div class="row pr-row"><button type="button" class="btn ghost pr-skip">Hoppa över</button><button type="button" class="btn secondary pr-next hidden">Nästa →</button></div>`;
  const $r = s => root.querySelector(s);
  const card = $r(".pr-card"), mic = $r(".pr-mic"), live = $r(".pr-live"), result = $r(".pr-result"), btnNext = $r(".pr-next"), btnSkip = $r(".pr-skip");
  $r(".pr-play").onclick = e => prPlay(cur.text, false, e.currentTarget);
  $r(".pr-slow").onclick = e => prPlay(cur.text, true, e.currentTarget);
  if (!SR) { mic.disabled = true; live.textContent = "Taligenkänning stöds inte i den här webbläsaren – prova Chrome eller Edge."; }

  function drawTarget(res = null) {
    const t = $r(".pr-target");
    t.innerHTML = "";
    const toks = prToks(cur.text);
    let wi = 0;
    toks.forEach(({ t: tok, w: isWord }, ti) => {
      const w = el("span", "pr-w");
      if (res && isWord) {
        const x = res.words[wi] || { sim: 0, heard: "" };
        w.classList.add(x.sim >= .85 ? "ok" : x.sim >= .5 ? "close" : "miss");
        if (x.sim < 1) {
          const bad = prBadLetters(tok, x.heard);
          [...tok].forEach((ch, k) => { const s = el("span", bad[k] ? "bad" : "", ch); w.append(s); });
        } else w.textContent = tok;
        if (x.heard && x.sim < .85) w.title = `Jag hörde ”${x.heard}”`;
        wi++;
      } else w.textContent = tok;
      if (res) w.style.setProperty("--i", ti);
      t.append(w);
      if (ti < toks.length - 1) t.append(document.createTextNode(" "));
    });
  }
  function drawChips() {
    const box = $r(".pr-chips"), tip = $r(".pr-chiptip");
    box.innerHTML = ""; tip.classList.add("hidden");
    const seen = new Set(), list = [];
    for (const { t: tok } of prToks(cur.text)) for (const s of prSoundsIn(tok)) if (!seen.has(s.key)) { seen.add(s.key); list.push(s); }
    list.slice(0, 4).forEach(s => {
      const b = el("button", "pr-chip", s.key); b.type = "button";
      b.title = "Hur låter det?";
      b.onclick = () => {
        const on = !b.classList.contains("on");
        box.querySelectorAll(".pr-chip").forEach(x => x.classList.remove("on"));
        b.classList.toggle("on", on);
        tip.textContent = s.tip; tip.classList.toggle("hidden", !on);
        if (on) playClass(tip, "pop-in");
      };
      box.append(b);
    });
  }
  function next() {
    stop(true);
    if (!queue.length) {
      const avg = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0;
      return showDone({ ...deck, back: () => showPron(deck, kind) }, `Du fick ${avg} poäng i snitt – ${right} av ${total} var rätt uttalade.`, () => prStart(deck, kind), right, total);
    }
    cur = queue.shift(); tries = 0; best = null;
    $r(".pr-prog").textContent = `${total - queue.length} / ${total}`;
    setPbar(done, total);
    drawTarget(); drawChips();
    $r(".pr-sv").textContent = cur.sv || "";
    result.classList.add("hidden"); result.innerHTML = "";
    btnNext.classList.add("hidden"); btnSkip.classList.remove("hidden");
    live.textContent = SR ? "Lyssna gärna först – tryck sedan på mikrofonen." : live.textContent;
    mic.disabled = !SR; mic.classList.remove("on");
    mic.querySelector("span").textContent = "Tryck och säg det";
    playClass(card, "deal-in");
  }
  function stop(abort) {
    if (!rec) return;
    const r = rec; rec = null; listening = false;
    try { if (abort) { r.onend = null; r.abort(); } else r.stop(); } catch { /* redan stoppad */ }
    mic.classList.remove("on");
  }
  mic.onclick = () => {
    if (!SR || !cur) return;
    if (listening) { stop(false); return; }
    speechSynthesis?.cancel?.();
    rec = new SR();
    rec.lang = langInfo().tts;
    rec.interimResults = true;
    rec.continuous = false;
    rec.maxAlternatives = 5;
    listening = true;
    mic.classList.add("on");
    mic.querySelector("span").textContent = "Lyssnar … tryck när du är klar";
    live.textContent = "Säg det nu …";
    let alts = null, interim = "";
    rec.onresult = e => {
      const r = e.results[e.results.length - 1];
      if (r.isFinal) alts = [...r].map(a => a.transcript);
      else { interim = [...e.results].map(x => x[0]?.transcript || "").join(" "); live.textContent = "Jag hör: " + interim; }
    };
    rec.onerror = e => {
      live.textContent = e.error === "not-allowed" || e.error === "service-not-allowed" ? "Mikrofonen är blockerad – tillåt mikrofonen för sidan i webbläsaren."
        : e.error === "no-speech" ? "Jag hörde inget – tryck och försök igen."
        : e.error === "network" ? "Taligenkänningen behöver internet." : "Något gick fel med mikrofonen (" + e.error + ").";
    };
    rec.onend = () => {
      rec = null; listening = false;
      mic.classList.remove("on");
      mic.querySelector("span").textContent = "Tryck och säg det igen";
      const list = alts || (interim ? [interim] : []);
      if (list.length) grade(list);
    };
    try { rec.start(); sfx("tap"); } catch { listening = false; mic.classList.remove("on"); }
  };
  function grade(list) {
    tries++;
    const res = list.map(h => prScore(cur.text, h)).sort((a, b) => b.score - a.score)[0];
    if (!best || res.score > best.score) best = res;
    drawTarget(res);
    live.textContent = "";
    const sc = res.score, okNow = sc >= 80 && res.words.every(x => x.sim >= .5);
    const word = sc >= 95 ? "Perfekt!" : okNow ? "Bra uttalat!" : sc >= 60 ? "Nästan!" : "Inte riktigt än";
    result.innerHTML = "";
    result.className = "pr-result " + (okNow ? "good" : sc >= 60 ? "mid" : "low");
    const ring = el("div", "pr-ring");
    ring.innerHTML = `<svg viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="18" class="bg"/><circle cx="22" cy="22" r="18" class="fg" pathLength="100" stroke-dasharray="0 100"/></svg><b>0</b>`;
    ring.setAttribute("aria-label", sc + " poäng av 100");
    const head = el("div", "pr-rhead");
    const ht = el("div", "pr-rtx");
    ht.append(el("b", "", word), el("small", "", `Jag hörde: ”${res.heard || "…"}”`));
    head.append(ring, ht);
    result.append(head);
    // Tips om ljuden i orden som blev fel
    if (sc < 95) {
      const tips = [], seen = new Set();
      res.T.forEach((w, k) => {
        const x = res.words[k];
        if (x.sim >= .85) return;
        const tok = prToks(cur.text).filter(x => x.w)[k]?.t || w;
        for (const s of prSoundsIn(tok, prBadLetters(tok, x.heard))) if (!seen.has(s.key)) { seen.add(s.key); tips.push(s); }
      });
      if (tips.length) {
        const ul = el("ul", "pr-tips");
        tips.slice(0, 2).forEach(s => { const li = el("li"); li.append(el("b", "", s.key), el("span", "", s.tip)); ul.append(li); });
        result.append(ul);
      } else if (!okNow) result.append(el("p", "pr-hint", "Lyssna igen och härma rytmen – säg varje ord tydligt."));
    }
    const btns = el("div", "pr-rbtns");
    if (!okNow && tries < 3) {
      const again = el("button", "btn pr-again", "🎤 Försök igen"); again.type = "button";
      again.onclick = () => mic.click();
      btns.append(again);
    }
    if (!okNow && aiEnabled()) {
      const why = el("button", "btn ghost pr-why", `🦉 Varför?`); why.type = "button";
      why.onclick = async () => {
        why.disabled = true; why.textContent = "🦉 Tänker …";
        try {
          const ai = aiConfig();
          const r = await fetchJson(ai.url.replace(/\/+$/, ""), { method: "POST", headers: aiHeaders(ai), body: JSON.stringify({ mode: "pronTip", cfg: aiCfgPayload(), target: cur.text, heard: res.heard }) }, 25000);
          const box = el("div", "pr-ai");
          box.append(el("b", "", `${mName()} tipsar` + (r.focus ? ` · ${r.focus}` : "")));
          const ul = el("ul"); (r.tips || []).forEach(t => ul.append(el("li", "", t))); box.append(ul);
          why.replaceWith(box); playClass(box, "pop-in");
        } catch (e) { toast("⚠ " + e.message); why.disabled = false; why.textContent = "🦉 Varför?"; }
      };
      btns.append(why);
    }
    result.append(btns);
    result.classList.remove("hidden");
    playClass(result, "pop-in");
    requestAnimationFrame(() => requestAnimationFrame(() => {
      ring.querySelector(".fg")?.setAttribute("stroke-dasharray", `${sc} 100`);
      const b = ring.querySelector("b"), t0 = performance.now();
      const step = now => { const k = Math.min(1, (now - t0) / 650); b.textContent = Math.round(sc * (1 - Math.pow(1 - k, 3))); if (k < 1 && b.isConnected) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    }));
    if (okNow || tries >= 3) finish(okNow);
    else { sfx("wrong"); playClass(card, "shake"); }
  }
  function finish(ok) {
    const sc = best ? best.score : 0;
    scores.push(sc);
    done++;
    if (ok) { right++; playClass(card, "pop"); burst(mic); }
    else { sfx("wrong"); prPlay(cur.text, true); }
    if (cur.item) sess.answer(cur.item, ok, mic, "speak", !!cur.retry);
    else {
      if (ok && typeof addBonusXP === "function") { addBonusXP(sc >= 95 ? 4 : 3); if (typeof showXP === "function") showXP({ gained: sc >= 95 ? 4 : 3 }, mic); }
      if (ok) sfx("correct", Math.min(5, right));
    }
    setPbar(done, total);
    mic.disabled = true;
    btnSkip.classList.add("hidden");
    btnNext.classList.remove("hidden");
    if (typeof revealNext === "function") revealNext(btnNext, ok, result);
  }
  btnSkip.onclick = () => { stop(true); scores.push(0); done++; if (cur.item) sess.answer(cur.item, false, mic, "speak", !!cur.retry); next(); };
  btnNext.onclick = next;
  next();
}
