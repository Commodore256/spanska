"use strict";
// =====================================================================
//  🌌 Kunskapsgalaxen – Smart pluggandes karta i 3D: moln, galax eller hjärna
// =====================================================================
// Mest för att det ser häftigt ut – och för att ge en överblick. Varje prick är ett kort och färgen visar
// hur bra du kan det (röd = inte än, gul = på väg, grön = sitter). Korten samlas i kategorier
// (djur, siffror, verb … eller delområden i ett ämne) och ord som hör ihop knyts ihop med trådar.
// Är en del av hjärnan röd ser du direkt vilken kategori som behöver plugg.
//
// Ritas med Canvas 2D – ingen 3D-motor behövs: punkterna roteras och projiceras här, glöden är förritade
// bilder (en per färg) och linjerna ritas i färggrupper, så att det går lätt även på en Chromebook.
// Loopen står still när kartan inte syns, och med animationer avstängda ritas den bara när du rör den.
//
// De 1000 vanligaste orden är sorterade i förväg (hjarnkarta.js). För andra kort frågar appen om AI:n får sätta
// kategorierna och trådarna (Haiku), och de sparas i lsKey("galaxy"), som synkas med kontot. Utan AI gissar appen med en liten svensk ordlista
// (djur, mat, färger …), verb, fraser, dina egna kategorier och kortlekar.

const GX_MODES = [
  { id: "moln", icon: "☁️", name: "Moln", unit: ["moln", "moln"] },
  { id: "galax", icon: "🌌", name: "Galax", unit: ["arm", "armar"] },
  { id: "hjarna", icon: "🧠", name: "Hjärna", unit: ["region", "regioner"] }
];
const GX_MAX_CATS = 18, GX_AI_CATS = 14, GX_MAX_NODES = 2500, GX_B = 12;

// ---------- Små hjälpare ----------
function gxHash(s) { let h = 2166136261; s = String(s); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function gxRng(seed) {
  let a = (seed >>> 0) || 1;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function gxGauss(r) { let u = 0; while (!u) u = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r()); }
const gxClamp = (x, a, b) => x < a ? a : x > b ? b : x;
const gxEase = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const gxEaseOut = t => 1 - Math.pow(1 - t, 3);

// ---------- Färgen: röd (kan inte än) → orange → gul → grön (sitter) ----------
const GX_STOPS = [[0, 255, 70, 70], [0.3, 255, 146, 43], [0.55, 255, 214, 61], [0.78, 156, 230, 72], [1, 48, 230, 125]];
function gxRgb(k) {
  k = gxClamp(k, 0, 1);
  for (let i = 1; i < GX_STOPS.length; i++) {
    const b = GX_STOPS[i]; if (k > b[0]) continue;
    const a = GX_STOPS[i - 1], t = (k - a[0]) / (b[0] - a[0] || 1);
    return [0, 1, 2].map(j => Math.round(a[j + 1] + (b[j + 1] - a[j + 1]) * t));
  }
  return GX_STOPS[GX_STOPS.length - 1].slice(1);
}
const gxBucket = k => Math.round(gxClamp(k, 0, 1) * (GX_B - 1));
const gxBucketRgb = b => gxRgb(b / (GX_B - 1));
const gxCss = (k, a = 1) => { const [r, g, b] = gxRgb(k); return `rgba(${r},${g},${b},${a})`; };
const gxPct = k => Math.round(100 * gxClamp(k, 0, 1)) + " %";

// Hur bra kan du kortet? 0 = inte alls, 1 = sitter långsiktigt.
// Smart pluggandes minnesmodell (chans att minnas × hur stabilt minnet är), annars nivån från vanlig övning.
function gxKnow(ctx, n, now) {
  const m = ctx.mem[n.key];
  let k = 0, seen = false;
  if (m && m.n) {
    seen = true;
    const R = smRet(m, now), S = Math.min(1, Math.log1p(m.s) / Math.log1p(SM_LONG));
    k = R * R * (0.35 + 0.65 * S);
  }
  const it = n.item || {};
  const box = typeof it.box === "function" ? (it.box() || 0) : 0;
  const st = typeof it.stat === "function" ? it.stat() : null;
  if (box > 0 || (st && st.n > 0)) seen = true;
  k = Math.max(k, Math.min(1, box / MAX_BOX) * 0.9);
  return { k: gxClamp(k, 0, 1), seen };
}

// =====================================================================
//  Kategorier utan AI: en liten svensk ordlista (svenska sidan finns i alla språk-konfigar)
// =====================================================================
// Ordets stam + svensk ändelse räknas (hunden, katterna). Sammansatta ord räknas efter sista delen
// (kakelugn → ugn, gympaskorna → skor). true = bara exakt ord (siffror är så korta).
const GX_LEX = [
  ["Siffror", "noll två tre fyra fem sex sju åtta nio tio elva tolv tretton fjorton femton sexton sjutton arton nitton tjugo trettio fyrtio femtio sextio sjuttio åttio nittio hundra tusen miljon miljoner miljard första tredje fjärde femte sjätte sjunde åttonde nionde tionde siffra siffror nummer hälften dussin", true],
  ["Färger", "färg röd röda rött blå blåa blått grön gröna grönt gul gula gult svart svarta vit vita vitt grå gråa grått brun bruna brunt rosa lila orange beige turkos guld silver"],
  ["Djur", "hund katt häst ko gris får get höna tupp anka kanin mus råtta fisk fågel orm lejon tiger apa åsna tjur sköldpadda groda björn varg räv val delfin bi fluga spindel myra fjäril uggla elefant krokodil zebra kamel påfågel säl mås fladdermus gräshoppa mygga mask hjort bäver ekorre igelkott pingvin snigel manet bläckfisk haj giraff känguru papegoja insekt djur husdjur kalv lamm älg örn duva kråka svan gås valp kattunge marsvin hamster struts gorilla lejonunge"],
  ["Mat & dryck", "mat bröd ost smör mjölk vatten kaffe te juice saft läsk öl vin kött kyckling ägg ris pasta potatis sallad tomat lök vitlök morot gurka äpple banan apelsin citron päron druva jordgubbe hallon blåbär körsbär ananas melon persika plommon socker salt peppar soppa frukost lunch middag kvällsmat efterrätt glass kaka tårta godis choklad honung yoghurt kanel majs ärta lins svamp champinjon aubergine zucchini broccoli blomkål selleri rädisa pumpa grönsak frukt dryck nota meny restaurang servitör servitris kock smörgås pizza korv skinka fläsk biff sås olja mjöl grädde kiwi mango böna paprika spenat kål hungrig törstig mätt måltid mellanmål bulle"],
  ["Kläder", "ryggsäck tröja byxa byxor jeans kjol klänning skjorta jacka kappa rock mössa halsduk vante vantar handske handskar strumpa strumpor sko skor stövel stövlar kläder kostym slips hatt keps bälte glasögon pyjamas baddräkt t-tröja sandal sandaler underkläder kavaj blus väst gympasko gympaskor"],
  ["Kroppen", "huvud ansikte öga ögon öra öron näsa mun tand tänder hår hals axel arm hand händer finger fingrar mage rygg ben fot fötter tå tår knä hjärta blod hud kropp läkare sjuk frisk ont feber förkylning medicin sjuksköterska tunga läpp läppar nacke bröst lunga lungor hjärna tandläkare hälsa armbåge handled panna kind haka fingret"],
  ["Familj & vänner", "mamma pappa mor far förälder föräldrar bror syster syskon son dotter barn bebis farmor mormor farfar morfar kusin moster faster morbror farbror fru make maka pojkvän flickvän vän vänner kompis familj släkt släkting kvinna pojke flicka tjej kille granne gäst person människa människor svåger svägerska brorson systerdotter brodern"],
  ["Hemmet", "hus lägenhet rum kök sovrum badrum vardagsrum hall dörr fönster tak golv vägg trappa säng bord stol soffa lampa matta gardin garderob skåp hylla spegel kudde filt handduk tvål schampo kam tandborste kylskåp frys ugn mikrovågsugn tvättmaskin diskmaskin dammsugare stekpanna kastrull gaffel sked kniv tallrik glas kopp nyckel trädgård balkong hem möbel möbler paraply kvast hammare skruvmejsel sax glödlampa kakelugn spis toalett dusch badkar fåtölj byrå fönstret"],
  ["Skola & jobb", "skola klass klassrum lärare elev student lektion läxa läxor prov bok böcker penna blyertspenna kulspetspenna sudd suddgummi linjal papper anteckningsbok häfte pärm ordbok miniräknare tavla schema rast universitet arbete jobb kontor chef kollega lön möte företag yrke ämne kurs betyg matematik historia häftapparat pennvässare lim skolbänk rektor uppgift"],
  ["Staden", "stad by gata väg torg park butik affär marknad bank post kyrka museum bibliotek kafé café hotell station flygplats hamn bro bensinstation bageri slakteri frisör frisörsalong stadshus stadion teater bio centrum land huvudstad fabrik polis polisstation brevlåda apotek sjukhus kvarter förort stadsdel museet"],
  ["Natur & väder", "natur skog berg flod älv sjö hav strand öken djungel träd blomma blommor gräs sten sol måne stjärna himmel moln regn snö vind storm åska blixt dimma hagel regnbåge väder kallt varmt kall varm vulkan grotta vattenfall fyr klippa jord luft eld is landskap dal kulle fält äng löv kust öknen himlen vattnet ö"],
  ["Resor & trafik", "bil buss tåg flygplan båt cykel tunnelbana taxi biljett resa semester resväska pass karta turist flyg motorcykel lastbil spårvagn färja hållplats körkort trafik hjul"],
  ["Tid", "klocka dag dagar natt morgon morgonen kväll eftermiddag förmiddag vecka veckor månad månader år timme timmar minut minuter sekund idag igår imorgon nu alltid aldrig ibland ofta tidigt sent måndag tisdag onsdag torsdag fredag lördag söndag januari februari mars april maj juni juli augusti september oktober november december vår sommar höst vinter helg datum kalender tid århundrade snart redan fortfarande ännu innan efteråt förut sedan"],
  ["Pengar", "pengar krona kronor euro pris priser kostnad billig dyr rea kvitto kontant lån skatt inkomst utgift vinst budget faktura kund kassa plånbok mynt sedel"],
  ["Fritid", "sport fotboll tennis musik film dans gitarr piano konsert match lag gym spel dator mobil internet hobby fritid ishockey basket handboll simning låt sång"],
  ["Känslor & egenskaper", "stor liten små ung gammal ny lång kort tjock smal stark svag glad ledsen arg rädd trött nervös lugn stolt kär kärlek ensam lycklig orolig förvånad besviken uttråkad sur snäll elak rolig tråkig vacker ful känsla känslor humör"]
];
const GX_SUF = ["", "en", "et", "n", "t", "na", "ar", "er", "or", "arna", "erna", "orna", "rna", "ns", "s", "ens", "ets", "a", "e", "r"];
let GX_LEXMAP = null;
function gxLexMap() {
  if (GX_LEXMAP) return GX_LEXMAP;
  GX_LEXMAP = new Map();
  for (const [cat, words, exact] of GX_LEX) for (const w of words.split(/\s+/)) if (w && !GX_LEXMAP.has(w)) GX_LEXMAP.set(w, { cat, exact: !!exact });
  return GX_LEXMAP;
}
function gxStemHit(t, allowExactOnly) {
  const map = gxLexMap();
  for (const s of GX_SUF) {
    if (s && (!t.endsWith(s) || t.length === s.length)) continue;
    const st = s ? t.slice(0, -s.length) : t;
    // kammen → kam, nyckeln → nyckel: dubbel konsonant före ändelsen
    for (const cand of s && st.length >= 3 && st[st.length - 1] === st[st.length - 2] ? [st, st.slice(0, -1)] : [st]) {
      const hit = map.get(cand);
      if (hit && (!hit.exact || (!s && allowExactOnly))) return hit.cat;
    }
  }
  return null;
}
function gxLexCat(sv) {
  const toks = String(sv || "").toLowerCase().normalize("NFC").replace(/[^\p{L}\d\s-]/gu, " ").split(/[\s/]+/).filter(Boolean);
  for (let i = toks.length - 1; i >= 0; i--) {
    if (/^\d+$/.test(toks[i])) return "Siffror";
    const c = gxStemHit(toks[i], true); if (c) return c;
  }
  // Sammansatta ord: sista delen avgör (minst 3 bokstäver före och i delen)
  for (let i = toks.length - 1; i >= 0; i--) {
    const t = toks[i];
    for (let p = 3; p <= t.length - 3; p++) { const c = gxStemHit(t.slice(p), false); if (c) return c; }
  }
  return null;
}
function gxIsVerb(x) {
  if (/^att\s+\S/i.test(String(x.sv).trim())) return true;
  const es = String(x.es || "").trim().toLowerCase();
  return cfg().lang === "es" && es.length >= 4 && /^[a-záéíóúñü]+(ar|er|ir|arse|erse|irse)$/.test(es);
}
function gxLocalCtx() {
  const byId = new Map(cards.map(c => [c.id, c])), deckOf = new Map();
  if (typeof klCards === "function" && typeof klDecks === "function") {
    const dn = new Map(klDecks().map(d => [d.id, d.name]));
    for (const k of klCards()) {
      const name = dn.get(k.deck);
      if (!name || /^Import \d/.test(name)) continue;
      if (k.src && !deckOf.has("c:" + k.src)) deckOf.set("c:" + k.src, name);
      deckOf.set("k:" + k.id, name);
    }
  }
  return { byId, deckOf };
}
function gxLocalCat(x, lang, loc) {
  if (lang) {
    const sv = String(x.sv || "").trim().toLowerCase();
    if (/^(en|ett|en ?\/ ?ett|en, ett)$/.test(sv)) return "Siffror";
    if (gxIsVerb(x)) return "Verb";
    const lex = gxLexCat(x.sv); if (lex) return lex;
    if (/[?!¿¡…]/.test(x.es + x.sv) || sv.split(/\s+/).length >= 3) return "Fraser";
  }
  const card = x.key.startsWith("c:") ? loc.byId.get(x.key.slice(2)) : null;
  const uc = card && card.cat && typeof catById === "function" ? catById(card.cat) : null;
  if (uc) return smShort(uc.name, 26);
  const d = loc.deckOf.get(x.key);
  if (d) return smShort(d, 26);
  return "Övrigt";
}

// =====================================================================
//  AI:n sorterar korten i kategorier och knyter ihop ord som hör ihop
// =====================================================================
function gxTextHash(x) { return (gxHash(x.sv + "|" + x.es) % 1679616).toString(36); }
function gxCache() {
  const c = load(lsKey("galaxy"), null);
  return c && typeof c === "object" && c.v === 1 && c.cat && typeof c.cat === "object" && Array.isArray(c.links) ? c : { v: 1, cat: {}, links: [] };
}
function gxCacheSave(c, forCfg) {
  // Städa bort kort som inte finns längre (bara i den aktiva konfigen – där finns korten i minnet)
  if (forCfg === activeId) {
    const ok = new Set(cards.map(x => "c:" + x.id));
    if (typeof klCards === "function") klCards().forEach(x => ok.add("k:" + x.id));
    const live = k => !/^[ck]:/.test(k) || ok.has(k);
    for (const k of Object.keys(c.cat)) if (!live(k)) delete c.cat[k];
    c.links = c.links.filter(([a, b]) => live(a) && live(b)).slice(-6000);
  }
  c.at = Date.now();
  save(keyFor(forCfg, "galaxy"), c);
}
function gxCatName(s) {
  let t = String(s || "").replace(/\s+/g, " ").trim().slice(0, 28);
  if (!t || /^\d+$/.test(t)) return null;
  return t.charAt(0).toUpperCase() + t.slice(1);
}
function gxCacheNames(c) {
  const cnt = new Map();
  for (const v of Object.values(c.cat)) if (Array.isArray(v) && v[0] && !v[2]) cnt.set(v[0], (cnt.get(v[0]) || 0) + 1);
  return [...cnt.keys()].sort((a, b) => cnt.get(b) - cnt.get(a)).slice(0, GX_AI_CATS);
}
// Delarna som redan finns: den färdiga kartans (om du har ord ur den) och AI:ns egna
function gxNames(D) {
  const own = gxCacheNames(gxCache());
  if (!D.nodes.some(x => x.hk)) return own;
  return [...new Set([...hkMap().names, ...own.map(n => HK_SAME[n] || n)])].slice(0, GX_MAX_CATS - 1);
}
async function gxChatJson(prompt) {
  const ai = aiConfig();
  const r = await fetchJson(ai.url.replace(/\/+$/, ""), { method: "POST", headers: aiHeaders(ai),
    body: JSON.stringify({ mode: "chat", messages: [{ role: "user", content: prompt }], cfg: aiCfgPayload(), name: typeof mascotName === "function" ? mascotName() : "Okto", web: false, brain: true }) }, 90000);
  const m = String(r?.text || "").match(/\{[\s\S]*\}/);
  if (!m) throw new Error("tomt svar");
  return JSON.parse(m[0]);
}
function gxPrompt(c, lang, names, rows) {
  const have = names.length ? `Använd i första hand kategorierna som redan finns: ${names.join(", ")}. Skapa en ny bara om ingen av dem passar.` : "";
  if (lang) {
    const L = langInfo(c).name.toLowerCase();
    return `Du sorterar glosor (${L} – svenska) i teman för en 3D-karta över allt eleven kan, där varje tema blir en del av en hjärna eller galax.
1. Ge varje rad EN kategori: ett kort svenskt namn (1–3 ord) med stor bokstav, t.ex. Djur, Mat & dryck, Siffror, Familj & vänner, Kroppen, Kläder, Hemmet, Skola & jobb, Staden, Natur & väder, Tid, Färger, Känslor, Resor & trafik, Verb, Fraser. ${have} Högst ${Math.max(GX_AI_CATS, names.length)} kategorier totalt. Verb som inte tydligt hör till ett tema blir "Verb", hela meningar och uttryck blir "Fraser".
2. Knyt ihop ord som hör nära ihop i betydelse, t.ex. hund–katt, äta–dricka, röd–blå, mamma–pappa. Högst 2 kopplingar per ord och bara tydliga.
Svara BARA med JSON, ingen annan text: {"k":{"Djur":[0,3],"Verb":[1]},"l":[[0,3]]}
Raderna ("i" och ordet):
${JSON.stringify(rows)}`;
  }
  return `Du sorterar begrepp i ämnet ${c.name || "skolämnet"} i delområden för en 3D-karta över allt eleven kan, där varje delområde blir en del av en hjärna eller galax.
1. Ge varje rad EN kategori: ett kort svenskt namn på ett delområde i ämnet (1–3 ord) med stor bokstav. ${have} Högst 12 kategorier totalt.
2. Knyt ihop begrepp som hör nära ihop, t.ex. intäkt–kostnad, tillgång–skuld, utbud–efterfrågan. Högst 2 kopplingar per begrepp och bara tydliga.
Svara BARA med JSON, ingen annan text: {"k":{"Delområde":[0,3]},"l":[[0,3]]}
Raderna ("i", begreppet "w" och början på förklaringen "f"):
${JSON.stringify(rows)}`;
}
const gxAi = { running: null, tried: new Map(), done: 0, total: 0, err: null, cfg: null };
function gxAiWanted(D, force = false) {
  if (typeof aiEnabled !== "function" || !aiEnabled() || !navigator.onLine || gxAi.running) return false;
  if (!D.nodes.some(x => !x.ai)) return false;
  // Hjärnan frågar själv bara när det är många nya kort, och inte igen förrän det har kommit minst 20 till. Annars finns knappen kvar.
  const no = Number(load(lsKey("gxNo"), 0)) || 0;
  return force || (D.pending >= 10 && D.pending >= (no ? no + 20 : 0) && Date.now() - (gxAi.tried.get(activeId) || 0) > 10 * 60000);
}
function gxAsk(n, again) {
  return hkAsk({ title: again ? "Sortera om korten?" : `Får AI:n sortera ${n} kort?`, micro: n * HK_COST.sort,
    what: `AI:n läser ${n === 1 ? "kortet" : `${n} kort`}, lägger ${n === 1 ? "det" : "dem"} i rätt del av hjärnan och drar trådar mellan ord som hör ihop.${isLanguage() ? " De 1000 vanligaste orden är redan sorterade och räknas inte." : ""} Kartan fungerar ändå om du säger nej.` });
}
// Skickar korten i omgångar (samma kategorinamn återanvänds) och sparar efter varje omgång,
// så att kartan ordnar om sig medan AI:n jobbar – och inget går förlorat om något avbryts.
async function gxAiSort(D, onStep) {
  const forCfg = activeId, c = cfg(), lang = isLanguage(c);
  gxAi.tried.set(forCfg, Date.now());
  const todo = D.nodes.filter(x => !x.ai).slice(0, 1500);
  Object.assign(gxAi, { done: 0, total: todo.length, err: null, cfg: forCfg });
  const run = (async () => {
    let i = 0;
    while (i < todo.length) {
      if (activeId !== forCfg) return;
      const names = gxNames(D), rows = [], batch = [];
      let size = 0;
      while (i < todo.length && batch.length < 70) {
        const x = todo[i];
        const row = lang ? { i: batch.length, w: `${smShort(x.es, 40)} – ${smShort(x.sv, 40)}` } : { i: batch.length, w: smShort(x.sv, 50), f: smShort(x.es, 70) };
        const s = JSON.stringify(row).length + 1;
        if (batch.length && size + s > 3400) break;
        rows.push(row); batch.push(x); size += s; i++;
      }
      const r = await gxChatJson(gxPrompt(c, lang, names, rows));
      const k = r && typeof r.k === "object" && !Array.isArray(r.k) ? r.k : null;
      if (!k) throw new Error("konstigt svar");
      const got = new Map();
      for (const [n0, idxs] of Object.entries(k)) {
        const name = gxCatName(n0);
        if (name && Array.isArray(idxs)) for (const j of idxs) if (Number.isInteger(j) && j >= 0 && j < batch.length && !got.has(j)) got.set(j, name);
      }
      const cache = gxCache(), seen = new Set(cache.links.map(([a, b]) => a < b ? a + "|" + b : b + "|" + a));
      // Ord som AI:n hoppade över behåller appens gissning (märkt), så att de inte skickas om och om igen
      batch.forEach((x, j) => { cache.cat[x.key] = got.has(j) ? [got.get(j), gxTextHash(x)] : [x.cat, gxTextHash(x), 1]; });
      for (const pr of Array.isArray(r.l) ? r.l : []) {
        if (!Array.isArray(pr)) continue;
        const [a, b] = pr;
        if (!Number.isInteger(a) || !Number.isInteger(b) || a === b || !batch[a] || !batch[b]) continue;
        const ka = batch[a].key, kb = batch[b].key, id = ka < kb ? ka + "|" + kb : kb + "|" + ka;
        if (!seen.has(id)) { seen.add(id); cache.links.push([ka, kb]); }
      }
      gxCacheSave(cache, forCfg);
      gxAi.done += batch.length;
      try { onStep?.(); } catch (e) { console.warn(e); }
    }
  })();
  gxAi.running = run;
  try { await run; }
  catch (e) { gxAi.err = typeof ibErrText === "function" ? ibErrText(e) : String(e?.message || e); throw e; }
  finally { gxAi.running = null; }
}

// =====================================================================
//  Datan: korten, kategorierna och trådarna
// =====================================================================
function gxData(ctx) {
  const lang = ctx.lang, now = Date.now(), cache = gxCache(), loc = gxLocalCtx();
  const list = ctx.list.filter(n => n.inDeck).slice(0, GX_MAX_NODES);
  const nodes = list.map((n, i) => {
    const kn = gxKnow(ctx, n, now);
    const x = { i, key: n.key, n, name: smName(ctx, n), sv: n.sv, es: n.es, k: kn.k, seen: kn.seen, deg: 0, ci: 0, cat: "", ai: false };
    const c = cache.cat[n.key];
    x.hk = lang ? hkFind(x.sv) : null;       // finns i den färdiga kartan: ingen AI behövs
    if (x.hk) { x.cat = hkCat(x.hk); x.ai = true; }
    else if (Array.isArray(c) && c[1] === gxTextHash(x) && c[0]) { x.cat = c[0]; x.ai = true; }
    else x.cat = gxLocalCat(x, lang, loc);
    return x;
  });
  if (nodes.some(x => x.hk)) for (const x of nodes) if (!x.hk && HK_SAME[x.cat]) x.cat = HK_SAME[x.cat];   // samma namn på samma del
  // Ämnen utan kategorier: kort som bygger på varandra får bilda egna grupper
  if (!lang) {
    const rest = nodes.filter(x => x.cat === "Övrigt");
    if (rest.length > 6) {
      const par = new Map(rest.map(x => [x.key, x.key])), find = k => { while (par.get(k) !== k) { par.set(k, par.get(par.get(k))); k = par.get(k); } return k; };
      for (const x of rest) for (const p of ctx.pre.get(x.key) || []) if (par.has(p)) par.set(find(p), find(x.key));
      const groups = new Map();
      for (const x of rest) { const r = find(x.key); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(x); }
      for (const g of groups.values()) if (g.length >= 3) {
        const deg = x => (ctx.pre.get(x.key) || []).length + (ctx.post.get(x.key) || []).length;
        const top = g.reduce((a, b) => deg(b) > deg(a) ? b : a);
        const name = "Kring " + smShort(top.sv, 18);
        g.forEach(x => { x.cat = name; });
      }
    }
  }
  // För många kategorier: de minsta slås ihop till "Övrigt"
  const count = new Map();
  nodes.forEach(x => count.set(x.cat, (count.get(x.cat) || 0) + 1));
  let names = [...count.keys()].sort((a, b) => count.get(b) - count.get(a) || a.localeCompare(b, "sv"));
  if (names.length > GX_MAX_CATS) {
    const keep = new Set(names.slice(0, GX_MAX_CATS - 1));
    nodes.forEach(x => { if (!keep.has(x.cat)) x.cat = "Övrigt"; });
    count.clear(); nodes.forEach(x => count.set(x.cat, (count.get(x.cat) || 0) + 1));
    names = [...count.keys()].sort((a, b) => count.get(b) - count.get(a) || a.localeCompare(b, "sv"));
  }
  names = [...names.filter(n => n !== "Övrigt"), ...names.filter(n => n === "Övrigt")];
  const cats = names.map((name, ci) => ({ name, ci, idx: [], k: 0, seen: 0 }));
  const cIdx = new Map(cats.map(c => [c.name, c]));
  for (const x of nodes) { const c = cIdx.get(x.cat); x.ci = c.ci; c.idx.push(x.i); c.k += x.k; if (x.seen) c.seen++; }
  for (const c of cats) c.k = c.idx.length ? c.k / c.idx.length : 0;
  // Trådarna: AI:ns samband, förkunskaper från kunskapskartan och – för kort som saknar trådar –
  // några inom samma kategori (ett nytt ord knyts helst till ett ord som redan har många trådar, som i Obsidian)
  const idx = new Map(nodes.map(x => [x.key, x.i])), E = new Set(), edges = [];
  const add = (a, b, kind) => {
    if (a === undefined || b === undefined || a === b) return;
    const id = a < b ? a * 1e5 + b : b * 1e5 + a;
    if (E.has(id)) return;
    E.add(id); edges.push([a, b, kind]); nodes[a].deg++; nodes[b].deg++;
  };
  if (lang) for (const [a, b] of hkLinks(nodes.map(x => x.hk))) add(a, b, 1);
  for (const [ka, kb] of cache.links) add(idx.get(ka), idx.get(kb), 1);
  for (const x of nodes) for (const p of ctx.pre.get(x.key) || []) add(idx.get(p), x.i, 2);
  for (const c of cats) {
    const mem = c.idx.slice().sort((a, b) => gxHash(nodes[a].key) - gxHash(nodes[b].key));
    for (let j = 1; j < mem.length; j++) {
      const x = nodes[mem[j]];
      if (x.deg > 0) continue;
      const rnd = gxRng(gxHash(x.key) ^ 0x9e3779b9);
      const pickOne = () => {
        let tot = 0; for (let q = 0; q < j; q++) tot += nodes[mem[q]].deg + 1;
        let r = rnd() * tot;
        for (let q = 0; q < j; q++) { r -= nodes[mem[q]].deg + 1; if (r <= 0) return mem[q]; }
        return mem[j - 1];
      };
      add(x.i, pickOne(), 0);
      if (rnd() < 0.18 && j > 2) add(x.i, pickOne(), 0);
    }
  }
  let sig = 5381;
  for (const x of nodes) { const s = x.key + "=" + x.cat; for (let q = 0; q < s.length; q++) sig = ((sig << 5) + sig + s.charCodeAt(q)) | 0; }
  sig = ((sig << 5) + sig + edges.length) | 0;
  return { nodes, cats, edges, lang, sig, pending: nodes.filter(x => !x.ai).length, own: nodes.filter(x => !x.hk).length };
}

// =====================================================================
//  Formerna: moln, galax och hjärna
// =====================================================================
// Varje form ger punkternas läge (x, y, z) och "stoft" – tusentals små prickar som bara är dekoration
// men som gör att formen syns (spiralarmarna, hjärnans veck) och färgas efter kategorins färg.
function gxDustBuilder() {
  const g = new Map();
  return {
    add(key, rgb, a, s, x, y, z) { let o = g.get(key); if (!o) g.set(key, o = { rgb, a, s, pts: [] }); o.pts.push(x, y, z); },
    done() {
      let n = 0; for (const o of g.values()) n += o.pts.length;
      const pos = new Float32Array(n), groups = [];
      let off = 0;
      for (const o of g.values()) { pos.set(o.pts, off); groups.push({ rgb: o.rgb, a: o.a, s: o.s, from: off / 3, to: (off + o.pts.length) / 3 }); off += o.pts.length; }
      return { pos, groups };
    }
  };
}
const GX_COOL = "150,175,255", GX_WARM = "255,196,130";
const gxCatRgb = c => gxRgb(c.k).join(",");

function gxLayoutCloud(D) {
  const C = D.cats.length, N = D.nodes.length, pos = new Float32Array(N * 3), dust = gxDustBuilder();
  const R = C <= 1 ? 0 : 0.5 + 0.13 * Math.sqrt(C);
  D.cats.forEach((c, ci) => {
    let cx = 0, cy = 0, cz = 0;
    if (C > 1) { const y = 1 - 2 * (ci + 0.5) / C, r = Math.sqrt(1 - y * y), th = ci * 2.39996; cx = Math.cos(th) * r * R; cy = y * R * 0.62; cz = Math.sin(th) * r * R; }
    const rad = 0.1 + 0.11 * Math.cbrt(c.idx.length / 6);
    for (const i of c.idx) {
      const rnd = gxRng(gxHash(D.nodes[i].key));
      let x, y, z; do { x = rnd() * 2 - 1; y = rnd() * 2 - 1; z = rnd() * 2 - 1; } while (x * x + y * y + z * z > 1);
      const s = rad * (1.05 - 0.32 * D.nodes[i].k);   // det du kan ligger närmare kärnan
      pos[i * 3] = cx + x * s; pos[i * 3 + 1] = cy + y * s; pos[i * 3 + 2] = cz + z * s;
    }
  });
  // Ord som hör ihop (i samma kategori) dras lite närmare varandra
  for (let it = 0; it < 4; it++) for (const [a, b] of D.edges) {
    if (D.nodes[a].ci !== D.nodes[b].ci) continue;
    for (let q = 0; q < 3; q++) { const d = (pos[b * 3 + q] - pos[a * 3 + q]) * 0.07; pos[a * 3 + q] += d; pos[b * 3 + q] -= d; }
  }
  return { pos, dust: dust.done(), cam: { pitch: 0.28, ty: 0.04 } };
}

function gxLayoutGalaxy(D) {
  const C = D.cats.length, N = D.nodes.length, pos = new Float32Array(N * 3), dust = gxDustBuilder();
  const arms = Math.max(2, C), R0 = 0.16, B = 2.2;
  const armOf = (c, j) => C === 1 ? j % 2 : c.ci;
  const spiral = (arm, r) => (2 * Math.PI * arm) / arms + B * Math.log(r / R0);
  D.cats.forEach(c => {
    const mem = c.idx.slice().sort((a, b) => D.nodes[b].k - D.nodes[a].k || gxHash(D.nodes[a].key) - gxHash(D.nodes[b].key));
    mem.forEach((i, j) => {
      const rnd = gxRng(gxHash(D.nodes[i].key) ^ 0x51ed);
      const t = (j + 0.5) / mem.length;   // det du kan ligger närmast kärnan
      const r = Math.max(R0 * 0.9, R0 + 0.95 * Math.pow(t, 0.85) + gxGauss(rnd) * 0.03);
      const th = spiral(armOf(c, j), r) + gxGauss(rnd) * (0.07 + 0.1 * r);
      pos[i * 3] = Math.cos(th) * r; pos[i * 3 + 1] = gxGauss(rnd) * 0.03 * (1.3 - r); pos[i * 3 + 2] = Math.sin(th) * r;
    });
    const rnd = gxRng(500 + c.ci), rgb = gxCatRgb(c), nd = Math.min(260, 90 + c.idx.length * 1.2);
    for (let d = 0; d < nd; d++) {
      const arm = C === 1 ? d % 2 : c.ci, t = rnd();
      const r = R0 * 0.8 + 1.08 * Math.pow(t, 0.8);
      const th = spiral(arm, r) + gxGauss(rnd) * (0.1 + 0.16 * r);
      dust.add("a" + c.ci, rgb, 0.3, 1, Math.cos(th) * r, gxGauss(rnd) * 0.025, Math.sin(th) * r);
    }
  });
  const rnd = gxRng(9);
  for (let d = 0; d < 260; d++) dust.add("bulge", GX_WARM, 0.36, 1, gxGauss(rnd) * 0.11, gxGauss(rnd) * 0.06, gxGauss(rnd) * 0.11);
  for (let d = 0; d < 140; d++) {
    const th = rnd() * Math.PI * 2, r = 0.3 + 1.1 * Math.sqrt(rnd());
    dust.add("halo", GX_COOL, 0.15, 1, Math.cos(th) * r, gxGauss(rnd) * 0.12, Math.sin(th) * r);
  }
  const anchors = D.cats.map(c => { const r = 0.88, th = spiral(C === 1 ? 0 : c.ci, r); return [Math.cos(th) * r * 1.06, 0.06, Math.sin(th) * r * 1.06]; });
  return { pos, dust: dust.done(), core: true, anchors, cam: { pitch: 0.72 } };
}

// Hjärnan: två hjärnhalvor med veck, lillhjärnan och hjärnstammen. Kategorierna blir regioner.
// a = vinkel runt hjärnan (0 = framåt), e = höjd (−π/2 … π/2), side = −1 vänster, 1 höger
function gxBrainPt(a, e, side) {
  const ce = Math.cos(e), dx = ce * Math.sin(a), dy = Math.sin(e), dz = ce * Math.cos(a);
  let x = dx * 0.4, y = dy * 0.43, z = dz * 0.64;
  if (dx * side < 0) x *= 0.3;                                 // platt insida mot den andra halvan
  if (y < -0.1) y = -0.1 + (y + 0.1) * 0.55;                    // plattare undersida
  const front = Math.max(0, z / 0.64);
  x *= 1 - 0.16 * front * front; y -= 0.07 * front * front;     // pannloben smalnar av
  if (z < 0 && y < 0.05) y -= 0.05 * (-z / 0.64);               // nackloben lite lägre
  const fold = 1 + 0.03 * Math.sin(a * 12 + e * 7) * Math.sin(e * 14 - a * 5);
  return [side * 0.15 + x * fold, 0.1 + y * fold, z * fold];
}
function gxLayoutBrain(D) {
  const C = D.cats.length, N = D.nodes.length, pos = new Float32Array(N * 3), dust = gxDustBuilder();
  // Platser på hjärnbarken (utsidan och ovansidan) – lika många som korten
  const rnd = gxRng(4242 + N), spots = [];
  while (spots.length < N) {
    const side = rnd() < 0.5 ? -1 : 1, a = rnd() * Math.PI * 2, e = Math.asin(rnd() * 2 - 1);
    const dx = Math.cos(e) * Math.sin(a);
    if (dx * side < -0.25 || e < -0.75) continue;
    spots.push(gxBrainPt(a, e, side));
  }
  // Regionernas mittpunkter: så långt ifrån varandra som möjligt (först pannloben uppe till vänster)
  const seeds = [];
  if (C > 0 && N > 0) {
    let first = 0, best = -1e9;
    spots.forEach((p, i) => { const s = p[2] + p[1] - p[0] * 0.5; if (s > best) { best = s; first = i; } });
    seeds.push(spots[first]);
    const dmin = spots.map(p => Math.hypot(p[0] - seeds[0][0], p[1] - seeds[0][1], p[2] - seeds[0][2]));
    while (seeds.length < Math.min(C, N)) {
      let far = 0; dmin.forEach((d, i) => { if (d > dmin[far]) far = i; });
      const s = spots[far]; seeds.push(s);
      spots.forEach((p, i) => { dmin[i] = Math.min(dmin[i], Math.hypot(p[0] - s[0], p[1] - s[1], p[2] - s[2])); });
    }
  }
  // Varje kategori får lika många platser som den har kort – närmast sin mittpunkt först
  const cap = D.cats.map(c => c.idx.length), owner = new Int16Array(N).fill(-1), pairs = [];
  for (let i = 0; i < N; i++) for (let c = 0; c < seeds.length; c++) { const s = seeds[c], p = spots[i]; pairs.push([(p[0] - s[0]) ** 2 + (p[1] - s[1]) ** 2 + (p[2] - s[2]) ** 2, i, c]); }
  pairs.sort((a, b) => a[0] - b[0]);
  for (const [, i, c] of pairs) if (owner[i] < 0 && cap[c] > 0) { owner[i] = c; cap[c]--; }
  for (let i = 0; i < N; i++) if (owner[i] < 0) { const c = cap.findIndex(v => v > 0); if (c >= 0) { owner[i] = c; cap[c]--; } }
  const byCat = D.cats.map(() => []);
  for (let i = 0; i < N; i++) if (owner[i] >= 0) byCat[owner[i]].push(spots[i]);
  const cents = [];
  D.cats.forEach((c, ci) => {
    const pts = byCat[ci] || [], m = [0, 0, 0];
    pts.forEach(p => { m[0] += p[0]; m[1] += p[1]; m[2] += p[2]; });
    if (pts.length) { m[0] /= pts.length; m[1] /= pts.length; m[2] /= pts.length; }
    cents.push(m);
    // De kort du kan bäst i mitten av regionen
    pts.sort((p, q) => Math.hypot(p[0] - m[0], p[1] - m[1], p[2] - m[2]) - Math.hypot(q[0] - m[0], q[1] - m[1], q[2] - m[2]));
    const mem = c.idx.slice().sort((a, b) => D.nodes[b].k - D.nodes[a].k);
    mem.forEach((i, j) => { const p = pts[j] || m; pos[i * 3] = p[0]; pos[i * 3 + 1] = p[1]; pos[i * 3 + 2] = p[2]; });
  });
  // Vecken (hjärnbarkens fåror) som slingrande linjer av stoft, färgade efter närmaste region
  const r2 = gxRng(31337), near = p => {
    let b = -1, bd = 1e9;
    cents.forEach((m, c) => { const d = (p[0] - m[0]) ** 2 + (p[1] - m[1]) ** 2 + (p[2] - m[2]) ** 2; if (d < bd) { bd = d; b = c; } });
    return b;
  };
  const rgbs = D.cats.map(gxCatRgb);
  for (const side of [-1, 1]) for (let w = 0; w < 46; w++) {
    let a = r2() * Math.PI * 2, e = Math.asin(r2() * 1.7 - 0.72), h = r2() * Math.PI * 2;
    for (let s = 0; s < 24; s++) {
      h += gxGauss(r2) * 0.45; a += Math.cos(h) * 0.07; e = gxClamp(e + Math.sin(h) * 0.05, -0.95, 1.45);
      const p = gxBrainPt(a, e, side), c = near(p);
      dust.add(c >= 0 ? "r" + c : "n", c >= 0 ? rgbs[c] : GX_COOL, 0.42, 1, p[0], p[1], p[2]);
    }
  }
  // Lillhjärnan (randig) och hjärnstammen
  for (let la = 0; la < 11; la++) {
    const e = -1.25 + la * 0.25;
    for (let s = 0; s < 34; s++) {
      const a = Math.PI * 0.35 + (s / 34) * Math.PI * 1.3;
      dust.add("cb", GX_COOL, 0.34, 1, Math.cos(e) * Math.sin(a) * 0.36, -0.2 + Math.sin(e) * 0.15, -0.42 + Math.cos(e) * Math.cos(a) * 0.2);
    }
  }
  for (let hgt = 0; hgt < 16; hgt++) {
    const t = hgt / 15, rad = 0.08 - 0.025 * t;
    for (let s = 0; s < 12; s++) {
      const a = (s / 12) * Math.PI * 2 + hgt * 0.3;
      dust.add("st", GX_COOL, 0.28, 1, Math.cos(a) * rad, -0.22 - 0.5 * t, -0.2 - 0.08 * t + Math.sin(a) * rad);
    }
  }
  return { pos, dust: dust.done(), cam: { pitch: 0.2, ty: 0.04 } };
}
function gxLayout(D, mode) { return mode === "moln" ? gxLayoutCloud(D) : mode === "galax" ? gxLayoutGalaxy(D) : gxLayoutBrain(D); }

// =====================================================================
//  Själva vyn
// =====================================================================
// opts: { deck, onStudyCat(subDeck) }
// =====================================================================
//  Veckans förändring: hur grön varje region är sparas en gång per dag (per kortlek), så att
//  galaxen kan visa vilka regioner som blivit grönare (eller rödare) den senaste veckan.
// =====================================================================
function gxWeekKey(ctx) { return String(ctx?.deck?.id || "mina"); }
function gxWeekSnap(ctx, D) {
  if (!D || !D.cats.length || typeof todayKey !== "function") return [];
  const key = lsKey("gxWeek"), all = load(key, {}) || {}, id = gxWeekKey(ctx), day = todayKey();
  const list = (Array.isArray(all[id]) ? all[id] : []).filter(e => e && e.d && e.c);
  const cur = {};
  D.cats.forEach(c => { if (c.name !== "Övrigt" && c.idx.length >= 2) cur[c.name] = Math.round(c.k * 1000) / 1000; });
  const last = list[list.length - 1];
  if (last && last.d === day) { if (JSON.stringify(last.c) === JSON.stringify(cur)) return list; last.c = cur; }
  else list.push({ d: day, c: cur });
  while (list.length > 15) list.shift();
  all[id] = list;
  const ids = Object.keys(all);
  const lastDay = k => { const l = all[k]; return (Array.isArray(l) && l.length && l[l.length - 1].d) || ""; };
  if (ids.length > 12) ids.sort((a, b) => lastDay(a).localeCompare(lastDay(b))).slice(0, ids.length - 12).forEach(k => delete all[k]);
  save(key, all);
  return list;
}
// Jämför idag med för ungefär en vecka sedan (eller den äldsta dagen, om appen är nyare än så)
function gxWeekDelta(list) {
  const today = list[list.length - 1];
  if (!today || list.length < 2 || typeof keyToDate !== "function") return null;
  const t0 = keyToDate(today.d).getTime();
  let base = null;
  for (let i = list.length - 2; i >= 0; i--) if ((t0 - keyToDate(list[i].d).getTime()) / 864e5 >= 6) { base = list[i]; break; }
  if (!base) base = list[0];
  const days = Math.round((t0 - keyToDate(base.d).getTime()) / 864e5);
  if (days < 1) return null;
  const ch = new Map();
  for (const n of Object.keys(today.c)) if (n in base.c) ch.set(n, today.c[n] - base.c[n]);
  return { days, ch };
}
const gxDays = d => d >= 6 ? "Senaste veckan" : d === 1 ? "Sedan igår" : `Senaste ${d} dagarna`;

// Gör en kortlek av en region – bara de röda orden eller hela regionen
function gxDeckDialog(cat, nodes, weak, onDone) {
  document.querySelectorAll(".gx-dlg-bg").forEach(x => x.remove());
  const bg = el("div", "cdlg-bg gx-dlg-bg"), box = el("div", "cdlg gx-dlg");
  box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-label", "Gör en kortlek");
  let which = weak.length ? "weak" : "all";
  const name = el("input", "gx-dlg-in"); name.maxLength = 60;
  const defName = () => which === "weak" ? `${cat.name} – att öva` : cat.name;
  name.value = defName();
  const pick = el("div", "gx-dlg-pick");
  const opt = (v, label, n) => {
    const b = el("button", "gx-dlg-opt" + (which === v ? " on" : "")); b.type = "button";
    b.append(el("b", "", label), el("small", "", `${n} ${n === 1 ? "kort" : "kort"}`));
    b.disabled = !n;
    b.onclick = () => {
      const was = defName();
      which = v;
      if (!name.value.trim() || name.value === was) name.value = defName();
      pick.querySelectorAll(".gx-dlg-opt").forEach(x => x.classList.toggle("on", x === b));
      upd();
    };
    return b;
  };
  pick.append(opt("weak", "🔴 Bara de röda", weak.length), opt("all", "🧠 Hela regionen", nodes.length));
  const st = el("small", "gx-dlg-st");
  const row = el("div", "cdlg-row"), no = el("button", "btn secondary", "Avbryt"), yes = el("button", "btn good", "Skapa kortleken");
  row.append(no, yes);
  box.append(el("div", "cdlg-icon", "🗂️"), el("h3", "", `Kortlek av ${cat.name}`), pick, name, st, row);
  bg.append(box); document.body.append(bg);
  requestAnimationFrame(() => bg.classList.add("show"));
  const close = () => { bg.classList.remove("show"); document.removeEventListener("keydown", key); setTimeout(() => bg.remove(), 200); };
  const key = e => { if (e.key === "Escape") close(); };
  document.addEventListener("keydown", key);
  const exists = () => typeof klDecks === "function" && klDecks().find(d => sameText(d.name, name.value.trim()));
  function upd() {
    const ex = exists();
    st.textContent = ex ? `Finns redan – korten läggs till i ”${ex.name}”` : "En ny kortlek skapas i Kortlekar";
    yes.disabled = !name.value.trim() || !(which === "weak" ? weak : nodes).length;
    yes.textContent = ex ? "Lägg till i kortleken" : "Skapa kortleken";
  }
  name.oninput = upd;
  no.onclick = close;
  bg.onclick = e => { if (e.target === bg) close(); };
  yes.onclick = () => {
    if (typeof klDecks !== "function") return;
    const list = which === "weak" ? weak : nodes;
    let deck = exists(), made = false;
    if (!deck) {
      const cols = typeof BK_COLORS !== "undefined" ? BK_COLORS : ["#7048e8"];
      deck = { id: klNewId(), name: name.value.trim(), kind: "terms", color: cols[klDecks().length % cols.length], icon: "book", parent: null };
      saveKlDecks([...klDecks(), deck]); made = true;
    }
    const kl = klCards();
    let n = 0;
    for (const x of list) {
      const it = x.n?.item || {}, src = String(it.key || "").startsWith("c:") ? String(it.key).slice(2) : null;
      if (kl.some(k => k.deck === deck.id && ((src && k.src === src) || (sameText(k.es, x.es) && sameText(k.sv, x.sv))))) continue;
      kl.push({ id: klNewId(), src, deck: deck.id, sv: x.sv, es: x.es, added: Date.now(), box: 0, seen: 0, right: 0, wrong: 0, lastSeen: 0 });
      n++;
    }
    saveKlCards(kl);
    if (typeof sfx === "function") sfx("complete");
    // Klart: visa det och erbjud att öppna kortleken
    box.replaceChildren(el("div", "cdlg-icon", "✅"), el("h3", "", made ? `”${deck.name}” är skapad` : `${n} kort i ”${deck.name}”`),
      el("p", "", made ? `${n} ${n === 1 ? "kort" : "kort"} från ${cat.name}. Kortleken finns under Kortlekar.` : n ? "Korten lades till i kortleken." : "Alla korten fanns redan i kortleken."));
    const r2 = el("div", "cdlg-row"), ok = el("button", "btn secondary", "Stäng"), open = el("button", "btn good", "🗂️ Öppna kortleken");
    ok.onclick = close;
    open.onclick = () => { close(); if (typeof onDone === "function") onDone(deck); };
    r2.append(ok, open); box.append(r2);
    open.focus();
  };
  upd();
  setTimeout(() => { if (matchMedia("(pointer:fine)").matches) name.focus(); }, 200);
}

function gxCreate(ctx0, mode0, opts = {}) {
  let ctx = ctx0, mode = GX_MODES.some(m => m.id === mode0) ? mode0 : "hjarna", dead = false;
  const anim = () => typeof animOn !== "function" || animOn();
  const unit = ctx.lang ? ["ord", "ord"] : ["begrepp", "begrepp"];

  // ---------- DOM ----------
  const root = el("div", "gx"), stage = el("div", "gx-stage");
  const cv = el("canvas", "gx-cv");
  cv.setAttribute("role", "img");
  const hudTL = el("div", "gx-hud gx-tl"), hudTR = el("div", "gx-tr"), hudBL = el("div", "gx-hud gx-bl");
  const aiChip = el("button", "gx-ai hidden"); aiChip.type = "button";
  const modes = el("div", "gx-modes");
  GX_MODES.forEach(m => {
    const b = el("button", "gx-mode", `${m.icon} ${m.name}`); b.type = "button"; b.dataset.m = m.id;
    b.onclick = () => { setMode(m.id); if (typeof opts.onMode === "function") opts.onMode(m.id); };
    modes.append(b);
  });
  const fsBtn = el("button", "gx-btn gx-fsb", "⛶"); fsBtn.type = "button"; fsBtn.title = "Helskärm";
  hudTR.append(modes, fsBtn);
  const bar = el("span", "gx-grad");
  hudBL.append(el("span", "", "kan inte än"), bar, el("span", "", "sitter"));
  // Inzoomad på en region: en knapp tillbaka till hela kartan
  const backBtn = el("button", "gx-back hidden", "← Hela kartan"); backBtn.type = "button";
  backBtn.onclick = e => { e.stopPropagation(); setFocus(-1); };
  stage.append(cv, hudTL, hudTR, hudBL, aiChip, backBtn);
  const catsEl = el("div", "gx-cats"), info = el("div", "gx-info");
  root.append(stage, catsEl, info);

  // ---------- Läget ----------
  let D = null, L = null, cur = new Float32Array(0), from = null, to = null, delays = null, mT0 = 0, mDur = 0;
  let dustNew = null, dustOld = null, dustT0 = 0, centers = [], edgeB = [], spokeB = [], keyPos = new Map();
  const cam = { yaw: 0.55, pitch: 0.25, dist: 3, tx: 0, ty: 0, tz: 0 };
  let drawOrder = null, drawnR = new Float32Array(0);   // ritade radien per punkt (0 = nedtonad/ej ritad), för trycken
  const gxLite = () => document.documentElement.classList.contains("lite") || slow > 10;
  let camFrom = null, camTo = null, camT0 = 0, camDur = 900, yawVel = 0;
  let W = 1, H = 1, dpr = 1, focal = 1, f0 = 1, fitDist = 3, g = null, bg = null, sprites = [], spWhite = null, spWarm = null;
  let proj = new Float32Array(0), sel = -1, focus = -1, selSet = null, labelRects = [];
  let raf = 0, visible = true, lastT = 0, idleT = 0, introT = -1, frames = 0, slow = 0, week = null;
  const pulses = [];
  const font = (getComputedStyle(document.body).fontFamily || "system-ui").replace(/"/g, "'");

  // ---------- Bilderna som ritas många gånger (glöd per färg) ----------
  function mkSprite(rgb, core = true) {
    const s = document.createElement("canvas"); s.width = s.height = 64;
    const x = s.getContext("2d"), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    if (core) gr.addColorStop(0, "rgba(255,255,255,1)"), gr.addColorStop(0.1, `rgba(${rgb},1)`), gr.addColorStop(0.32, `rgba(${rgb},.42)`), gr.addColorStop(1, `rgba(${rgb},0)`);
    else gr.addColorStop(0, `rgba(${rgb},.9)`), gr.addColorStop(0.4, `rgba(${rgb},.35)`), gr.addColorStop(1, `rgba(${rgb},0)`);
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    return s;
  }
  for (let b = 0; b < GX_B; b++) sprites.push(mkSprite(gxBucketRgb(b).join(",")));
  // Skarp prick: färgad, lite ljusare mitt och en tunn mörk kant så att den syns mot glöden
  const dots = [];
  for (let b = 0; b < GX_B; b++) {
    const c = document.createElement("canvas"); c.width = c.height = 32;
    const x = c.getContext("2d"), rgb = gxBucketRgb(b), hi = rgb.map(v => Math.min(255, v + 70));
    const gr = x.createRadialGradient(13, 12, 0, 16, 16, 15);
    gr.addColorStop(0, `rgb(${hi.join(",")})`); gr.addColorStop(0.55, `rgb(${rgb.join(",")})`); gr.addColorStop(1, `rgb(${rgb.map(v => Math.round(v * 0.55)).join(",")})`);
    x.fillStyle = gr; x.beginPath(); x.arc(16, 16, 14.5, 0, Math.PI * 2); x.fill();
    dots.push(c);
  }
  spWhite = mkSprite("235,240,255"); spWarm = mkSprite("255,180,90", false);
  const spNeb = []; for (let b = 0; b < GX_B; b++) spNeb.push(mkSprite(gxBucketRgb(b).join(","), false));

  // ---------- Rymden bakom (ritas en gång per storlek) ----------
  function makeBg() {
    bg = document.createElement("canvas"); bg.width = W; bg.height = H;
    const x = bg.getContext("2d");
    const gr = x.createRadialGradient(W * 0.5, H * 0.42, 0, W * 0.5, H * 0.5, Math.max(W, H) * 0.78);
    gr.addColorStop(0, "#0e1438"); gr.addColorStop(0.5, "#070a1e"); gr.addColorStop(1, "#020309");
    x.fillStyle = gr; x.fillRect(0, 0, W, H);
    const rnd = gxRng(2024);
    for (const [cx, cy, r, c] of [[0.2, 0.25, 0.5, "88,60,200"], [0.82, 0.7, 0.45, "30,110,200"], [0.6, 0.15, 0.3, "200,60,150"]]) {
      const n = x.createRadialGradient(W * cx, H * cy, 0, W * cx, H * cy, Math.max(W, H) * r);
      n.addColorStop(0, `rgba(${c},.12)`); n.addColorStop(1, `rgba(${c},0)`);
      x.fillStyle = n; x.fillRect(0, 0, W, H);
    }
    // Bara svaga, små stjärnor långt bak – så att de aldrig kan tas för ett ord
    for (let i = 0, n = Math.round(W * H / (6000 * dpr * dpr)); i < n; i++) {
      const sx = rnd() * W, sy = rnd() * H, s = (0.4 + rnd() * 0.4) * dpr, a = 0.06 + rnd() * 0.14;
      x.fillStyle = `rgba(200,210,240,${a.toFixed(3)})`;
      x.fillRect(sx, sy, s, s);
    }
  }

  // ---------- Storlek ----------
  // Svag telefon (html.lite): ritar med lägre upplösning från början – det är rastreringen som kostar mest
  let dprCap = document.documentElement.classList.contains("lite") ? 1.25 : 1.75;
  function resize() {
    const r = stage.getBoundingClientRect();
    dpr = Math.min(dprCap, window.devicePixelRatio || 1);
    const w = Math.max(50, Math.round(r.width * dpr)), h = Math.max(50, Math.round(r.height * dpr));
    if (w === W && h === H && bg) return;
    W = w; H = h; cv.width = W; cv.height = H;
    g = cv.getContext("2d");
    focal = Math.min(W, H) * 0.95;
    f0 = focal / Math.max(1, fitDist);
    makeBg(); kick();
  }

  // ---------- Data → lägen ----------
  function recolor() {
    edgeB = Array.from({ length: GX_B }, () => []); spokeB = Array.from({ length: GX_B }, () => []);
    D.edges.forEach((e, ei) => edgeB[gxBucket((D.nodes[e[0]].k + D.nodes[e[1]].k) / 2)].push(ei));
    D.nodes.forEach(x => spokeB[gxBucket(x.k)].push(x.i));
  }
  function computeCenters() {
    centers = D.cats.map(c => {
      const m = [0, 0, 0];
      for (const i of c.idx) { m[0] += L.pos[i * 3]; m[1] += L.pos[i * 3 + 1]; m[2] += L.pos[i * 3 + 2]; }
      const n = c.idx.length || 1; m[0] /= n; m[1] /= n; m[2] /= n;
      const ds = c.idx.map(i => Math.hypot(L.pos[i * 3] - m[0], L.pos[i * 3 + 1] - m[1], L.pos[i * 3 + 2] - m[2])).sort((a, b) => a - b);
      return { x: m[0], y: m[1], z: m[2], r: Math.max(0.08, ds[Math.floor(ds.length * 0.85)] || 0.1) };
    });
    let ext = 0.3;
    for (let i = 0; i < L.pos.length; i += 3) ext = Math.max(ext, Math.hypot(L.pos[i], L.pos[i + 1], L.pos[i + 2]));
    if (mode === "galax") ext = Math.max(ext, 1.1);
    if (mode === "hjarna") ext = Math.max(ext, 0.85);
    fitDist = ext * 1.95 + 0.3;
    f0 = focal / fitDist;
  }
  // kind: "intro" (big bang från mitten), "morph" (punkterna glider till nya lägen) eller "instant"
  function relayout(kind) {
    const prev = keyPos;
    L = gxLayout(D, mode);
    computeCenters();
    const N = D.nodes.length;
    keyPos = new Map(D.nodes.map(x => [x.key, x.i]));
    if (!anim() || kind === "instant") { cur = L.pos.slice(); from = to = null; dustNew = L.dust; dustOld = null; return; }
    from = new Float32Array(N * 3);
    delays = new Float32Array(N);
    if (kind === "intro") {
      const rnd = gxRng(7);
      for (let i = 0; i < N; i++) {
        for (let q = 0; q < 3; q++) from[i * 3 + q] = (rnd() - 0.5) * 0.02;
        delays[i] = Math.min(0.45, Math.hypot(L.pos[i * 3], L.pos[i * 3 + 1], L.pos[i * 3 + 2]) * 0.3) + rnd() * 0.08;
      }
      mDur = 1900; introT = performance.now();
    } else {
      for (const x of D.nodes) {
        const j = prev.get(x.key), c = centers[x.ci];
        if (j !== undefined && j * 3 + 2 < cur.length) for (let q = 0; q < 3; q++) from[x.i * 3 + q] = cur[j * 3 + q];
        else { from[x.i * 3] = c.x; from[x.i * 3 + 1] = c.y; from[x.i * 3 + 2] = c.z; }
        delays[x.i] = (gxHash(x.key) % 1000) / 1000 * 0.25;
      }
      mDur = 1500;
    }
    cur = from.slice(); to = L.pos; mT0 = performance.now();
    dustOld = dustNew; dustNew = L.dust; dustT0 = performance.now();
  }
  function camTarget(extra = {}) {
    const base = focus >= 0 && centers[focus]
      ? { tx: centers[focus].x, ty: centers[focus].y, tz: centers[focus].z, dist: Math.max(fitDist * 0.42, centers[focus].r * 3 + 0.6) }
      : { tx: 0, ty: L?.cam?.ty || 0, tz: 0, dist: fitDist };
    // Inzoomad region: vänd kartan så att regionen ligger framåt, mot dig (kortaste vägen runt)
    if (focus >= 0 && centers[focus]) {
      const c = centers[focus], r = Math.hypot(c.x, c.z);
      if (r > 0.05) { const want = Math.atan2(c.x, -c.z); let d = (want - cam.yaw) % 6.2832; if (d > 3.1416) d -= 6.2832; if (d < -3.1416) d += 6.2832; base.yaw = cam.yaw + d; }
    }
    return { pitch: L?.cam?.pitch ?? cam.pitch, ...base, ...extra };
  }
  function flyTo(t, dur = 1000) {
    if (!anim()) { Object.assign(cam, t); camTo = null; kick(); return; }
    camFrom = { ...cam }; camTo = t; camT0 = performance.now(); camDur = dur; kick();
  }
  function rebuild(kind) {
    const old = D;
    D = gxData(ctx);
    try { week = gxWeekDelta(gxWeekSnap(ctx, D)); } catch (e) { console.warn("Veckans förändring", e); week = null; }
    recolor();
    if (!old || kind === "intro") relayout(kind || "intro");
    else if (old.sig !== D.sig) relayout("morph");
    else { L = L || gxLayout(D, mode); }
    if (sel >= D.nodes.length) sel = -1;
    if (focus >= D.cats.length) focus = -1;
    drawCats(); drawHud(); drawInfo(); drawAi();
    kick();
  }

  // ---------- Ritningen ----------
  function project(x, y, z, out, o) {
    x -= cam.tx; y -= cam.ty; z -= cam.tz;
    const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw), cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
    const x1 = x * cy + z * sy, z1 = -x * sy + z * cy;
    const y2 = y * cp - z1 * sp, z2 = y * sp + z1 * cp;
    const zc = z2 + cam.dist;
    if (zc < 0.08) { out[o + 3] = -1; return; }
    const f = focal / zc;
    out[o] = W / 2 + x1 * f; out[o + 1] = H / 2 - y2 * f; out[o + 2] = f; out[o + 3] = zc;
  }
  const tmp = new Float32Array(4);
  function P(x, y, z) { project(x, y, z, tmp, 0); return tmp[3] > 0 ? { x: tmp[0], y: tmp[1], f: tmp[2], z: tmp[3] } : null; }

  // Formen (hjärnan, galaxens kärna) ritas som ett svagt grått dis – bara orden har färg och är prickar
  // Ordens storlek: tydligt större än allt annat, och större ju fler ord de hänger ihop med
  function gxNodeR(x, f, isSel, t = 0.5) { return (1.9 + 0.6 * Math.sqrt(x.deg)) * dpr * Math.min(3, Math.max(0.7, f)) * (0.45 + 1.15 * t) * (isSel ? 1.8 : 1); }
  // Hur nära en punkt är, 0 = längst bort, 1 = närmast (inom det som syns nu, eller inom den inzoomade regionen)
  let zNear = 0, zFar = 1;
  function gxDepthRange() {
    zNear = Infinity; zFar = -Infinity;
    for (let i = 0; i < D.nodes.length; i++) {
      const z = proj[i * 4 + 3]; if (z <= 0) continue;
      if (focus >= 0 && D.nodes[i].ci !== focus) continue;
      if (z < zNear) zNear = z; if (z > zFar) zFar = z;
    }
    if (!isFinite(zNear) || zFar - zNear < 1e-3) { zNear = 0; zFar = 1e9; }
  }
  function gxNear(z) { return zFar > 1e8 ? 0.5 : gxClamp((zFar - z) / (zFar - zNear), 0, 1); }
  function drawDust(d, alphaMul) {
    if (!d || alphaMul <= 0.01) return;
    const s0 = Math.max(0.7, 0.8 * dpr), step = gxLite() ? 2 : 1;   // svag telefon: halva diset
    for (const gr of d.groups) {
      g.fillStyle = `rgba(${GX_COOL},${(Math.min(gr.a, 0.36) * 0.32 * alphaMul * step).toFixed(3)})`;
      for (let i = gr.from; i < gr.to; i += step) {
        project(d.pos[i * 3], d.pos[i * 3 + 1], d.pos[i * 3 + 2], tmp, 0);
        if (tmp[3] <= 0) continue;
        const s = s0 * Math.min(1.4, Math.max(0.6, tmp[2] / f0));
        g.fillRect(tmp[0] - s / 2, tmp[1] - s / 2, s, s);
      }
    }
  }
  function ring(r, tilt = 0) {
    const pts = [];
    for (let i = 0; i <= 48; i++) { const a = i / 48 * Math.PI * 2; const p = P(Math.cos(a) * r, Math.sin(a) * r * tilt, Math.sin(a) * r); if (p) pts.push(p); }
    return pts;
  }
  function strokePts(pts, near, cz) {
    g.beginPath();
    let on = false;
    for (const p of pts) {
      const ok = near === null || (near ? p.z <= cz : p.z > cz);
      if (!ok) { on = false; continue; }
      if (!on) { g.moveTo(p.x, p.y); on = true; } else g.lineTo(p.x, p.y);
    }
    g.stroke();
  }
  function drawCore(now, near) {
    const c = P(0, 0, 0); if (!c) return;
    const k = c.f / f0;
    if (near === false) {
      const R = 0.5 * c.f;
      g.globalAlpha = 0.7; g.drawImage(spWarm, c.x - R, c.y - R, 2 * R, 2 * R); g.globalAlpha = 1;
      // Jetstrålarna
      for (const s of [1, -1]) {
        const p = P(0, s * 0.95, 0); if (!p) continue;
        const gr = g.createLinearGradient(c.x, c.y, p.x, p.y);
        gr.addColorStop(0, "rgba(200,215,255,.9)"); gr.addColorStop(0.35, "rgba(150,170,255,.35)"); gr.addColorStop(1, "rgba(120,140,255,0)");
        g.strokeStyle = gr;
        g.lineWidth = 7 * dpr * k; g.globalAlpha = 0.25; g.beginPath(); g.moveTo(c.x, c.y); g.lineTo(p.x, p.y); g.stroke();
        g.lineWidth = 1.8 * dpr * k; g.globalAlpha = 1; g.stroke();
      }
    }
    // Ansamlingsskivan (bortre halvan bakom det svarta hålet, närmre halvan framför)
    const spin = now / 1000;
    for (const [r, col, w] of [[0.07, "255,246,220", 1.4], [0.095, "255,200,110", 3], [0.125, "255,140,60", 5.5], [0.16, "255,110,50", 8]]) {
      g.strokeStyle = `rgba(${col},${near ? 0.75 : 0.5})`; g.lineWidth = w * dpr * k;
      strokePts(ring(r), near, c.z);
    }
    if (near === false) {
      g.globalCompositeOperation = "source-over";
      g.fillStyle = "#000"; g.beginPath(); g.arc(c.x, c.y, 0.052 * c.f, 0, Math.PI * 2); g.fill();
      g.globalCompositeOperation = "lighter";
      g.strokeStyle = "rgba(255,236,200,.85)"; g.lineWidth = 1.1 * dpr * k; g.beginPath(); g.arc(c.x, c.y, 0.056 * c.f, 0, Math.PI * 2); g.stroke();
    } else if (anim()) {
      // Heta punkter som snurrar i skivan
      for (let i = 0; i < 5; i++) {
        const a = spin * (1.6 - i * 0.12) + i * 1.3, r = 0.085 + i * 0.012;
        const p = P(Math.cos(a) * r, 0, Math.sin(a) * r);
        if (!p || p.z > c.z + 0.05) continue;
        const s = 5 * dpr * k; g.globalAlpha = 0.8; g.drawImage(spWhite, p.x - s, p.y - s, 2 * s, 2 * s); g.globalAlpha = 1;
      }
    }
  }

  function render(now) {
    if (!g || !D) return;
    const N = D.nodes.length;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = "source-over"; g.globalAlpha = 1;
    g.drawImage(bg, 0, 0);
    if (proj.length !== N * 4) proj = new Float32Array(N * 4);
    for (let i = 0; i < N; i++) project(cur[i * 3], cur[i * 3 + 1], cur[i * 3 + 2], proj, i * 4);
    g.globalCompositeOperation = "lighter";
    // Stoftet (formen)
    const dt = dustOld ? gxClamp((now - dustT0) / 1100, 0, 1) : 1;
    if (dustOld && dt < 1) drawDust(dustOld, 1 - dt);
    else dustOld = null;
    const introA = introT >= 0 ? gxClamp((now - introT - 500) / 1200, 0, 1) : 1;
    drawDust(dustNew, dt * (0.25 + 0.75 * introA));
    // Galaxens kärna (bakre delen)
    if (L.core) drawCore(now, false);
    // Molnens glöd och strålar från mitten
    if (mode === "moln") {
      D.cats.forEach((c, ci) => {
        const ce = centers[ci], p = ce && P(ce.x, ce.y, ce.z); if (!p) return;
        const R = ce.r * 2.1 * p.f;
        g.globalAlpha = (focus >= 0 && focus !== ci ? 0.04 : 0.2) * introA;
        g.drawImage(spNeb[gxBucket(c.k)], p.x - R, p.y - R, 2 * R, 2 * R);
      });
      g.globalAlpha = 1; g.lineWidth = Math.max(0.5, 0.55 * dpr);
      for (let b = 0; b < GX_B; b++) {
        if (!spokeB[b].length) continue;
        g.strokeStyle = `rgba(${gxBucketRgb(b).join(",")},${(0.07 * introA).toFixed(3)})`;
        g.beginPath();
        for (const i of spokeB[b]) {
          const ci = D.nodes[i].ci, ce = centers[ci]; if (!ce || proj[i * 4 + 3] <= 0 || (focus >= 0 && ci !== focus)) continue;
          project(ce.x, ce.y, ce.z, tmp, 0); if (tmp[3] <= 0) continue;
          g.moveTo(tmp[0], tmp[1]); g.lineTo(proj[i * 4], proj[i * 4 + 1]);
        }
        g.stroke();
      }
    }
    // Trådarna
    const hi = sel >= 0 || focus >= 0;
    const inHi = e => sel >= 0 ? (e[0] === sel || e[1] === sel) : (D.nodes[e[0]].ci === focus || D.nodes[e[1]].ci === focus);
    g.lineWidth = Math.max(0.6, 0.75 * dpr);
    for (let b = 0; b < GX_B; b++) {
      if (!edgeB[b].length) continue;
      g.strokeStyle = `rgba(${gxBucketRgb(b).join(",")},${((hi ? 0.035 : mode === "galax" ? 0.14 : 0.2) * introA).toFixed(3)})`;
      g.beginPath();
      for (const ei of edgeB[b]) {
        const e = D.edges[ei], a = e[0] * 4, c = e[1] * 4;
        if (proj[a + 3] <= 0 || proj[c + 3] <= 0) continue;
        g.moveTo(proj[a], proj[a + 1]); g.lineTo(proj[c], proj[c + 1]);
      }
      g.stroke();
    }
    if (hi) {
      g.lineWidth = Math.max(0.9, 1.2 * dpr);
      for (let b = 0; b < GX_B; b++) {
        g.strokeStyle = `rgba(${gxBucketRgb(b).join(",")},.75)`;
        g.beginPath();
        for (const ei of edgeB[b]) {
          const e = D.edges[ei]; if (!inHi(e)) continue;
          const a = e[0] * 4, c = e[1] * 4;
          if (proj[a + 3] <= 0 || proj[c + 3] <= 0) continue;
          g.moveTo(proj[a], proj[a + 1]); g.lineTo(proj[c], proj[c + 1]);
        }
        g.stroke();
      }
    }
    // Punkterna (korten) – ritas bakifrån och framåt och är täta, så att en nära punkt
    // skymmer de som ligger bakom (man ser inte igenom dem). Långt bort = mörkare i stället för genomskinlig.
    const tw = anim() ? now / 1000 : 0;
    if (!drawOrder || drawOrder.length !== N) drawOrder = new Int32Array(N).map((_, i) => i);
    if (drawnR.length !== N) drawnR = new Float32Array(N); else drawnR.fill(0);
    drawOrder.sort((p, q) => proj[q * 4 + 3] - proj[p * 4 + 3]);
    gxDepthRange();
    // Svag telefon (html.lite) eller många ord: glöd bara på de närmaste punkterna – det är glöden som kostar mest
    const lite = gxLite();
    const glowFrom = lite ? (N > 150 ? 0.7 : 0.4) : (N > 500 ? 0.5 : N > 300 ? 0.25 : -1);
    g.globalCompositeOperation = "source-over";
    for (let j = 0; j < N; j++) {
      const i = drawOrder[j], o = i * 4; if (proj[o + 3] <= 0) continue;
      const x = D.nodes[i], f = proj[o + 2] / f0, px = proj[o], py = proj[o + 1];
      const fog = gxClamp(1.35 - (proj[o + 3] - cam.dist) * 0.42, 0.4, 1);
      let dim = 1;
      if (focus >= 0 && x.ci !== focus) dim *= 0.13;
      if (sel >= 0 && i !== sel && !(selSet && selSet.has(i))) dim *= 0.3;
      const near = gxNear(proj[o + 3]), r = gxNodeR(x, f, i === sel, near);
      drawnR[i] = dim < 0.2 ? 0 : r;
      // glöd (svag, blandas inte upp till vitt)
      if (near > glowFrom || i === sel) {
        g.globalAlpha = fog * dim * (tw && !lite ? 0.3 + 0.03 * Math.sin(tw * 2.1 + (i * 2.7) % 6.28) : 0.3);
        g.drawImage(sprites[gxBucket(x.k)], px - r * 3, py - r * 3, r * 6, r * 6);
      }
      if (dim < 1) { // nedtonade (annan region/ej valda): bara en svag prick, skymmer inget
        g.globalAlpha = dim * fog; g.drawImage(dots[gxBucket(x.k)], px - r, py - r, 2 * r, 2 * r); continue;
      }
      // mörk kant som täcker det som ligger bakom
      g.globalAlpha = 0.92; g.fillStyle = "#070a1c";
      g.beginPath(); g.arc(px, py, r + 1.3 * dpr, 0, 6.2832); g.fill();
      g.globalAlpha = 1; g.drawImage(dots[gxBucket(x.k)], px - r, py - r, 2 * r, 2 * r);
      if (fog < 1 && !lite) { g.globalAlpha = (1 - fog) * 0.85; g.beginPath(); g.arc(px, py, r, 0, 6.2832); g.fill(); }
      // Ett ord du inte övat än: en vit ring runt pricken
      if (!x.seen && r > 1.4) { g.globalAlpha = 0.25 + 0.5 * fog; g.strokeStyle = "#fff"; g.lineWidth = Math.max(0.8, 0.9 * dpr); g.beginPath(); g.arc(px, py, r + 1.6 * dpr, 0, 6.2832); g.stroke(); }
    }
    g.globalCompositeOperation = "lighter";
    g.globalAlpha = 1;
    // Signaler som åker längs trådarna
    if (anim() && D.edges.length && introA >= 1) {
      const want = Math.min(lite ? 10 : 28, Math.ceil(D.edges.length / 6));
      while (pulses.length < want) pulses.push({ e: Math.floor(Math.random() * D.edges.length), t: -Math.random() * 1.5, v: 0.5 + Math.random() * 0.6, back: Math.random() < 0.5 });
      for (const p of pulses) {
        p.t += p.v * (now - lastDraw) / 1000;
        if (p.t > 1 || p.e >= D.edges.length) { p.e = Math.floor(Math.random() * D.edges.length); p.t = -Math.random(); p.back = Math.random() < 0.5; }
        if (p.t < 0) continue;
        const e = D.edges[p.e]; if (!e) continue;
        const a = (p.back ? e[1] : e[0]) * 4, c = (p.back ? e[0] : e[1]) * 4;
        if (proj[a + 3] <= 0 || proj[c + 3] <= 0) continue;
        if (focus >= 0 && D.nodes[e[0]].ci !== focus) continue;
        const x = proj[a] + (proj[c] - proj[a]) * p.t, y = proj[a + 1] + (proj[c + 1] - proj[a + 1]) * p.t;
        const s = 1.8 * dpr; g.globalAlpha = Math.sin(p.t * Math.PI) * 0.45;
        g.drawImage(spWhite, x - s, y - s, 2 * s, 2 * s);
      }
      g.globalAlpha = 1;
    }
    // Galaxens kärna (främre delen) och big bang-blixten
    if (L.core) drawCore(now, true);
    if (introT >= 0 && now - introT < 900) {
      const t = (now - introT) / 900, p = P(0, 0, 0);
      if (p) { const R = (0.15 + t * 1.6) * p.f; g.globalAlpha = (1 - t) * 0.9; g.drawImage(spWhite, p.x - R, p.y - R, 2 * R, 2 * R); g.globalAlpha = 1; }
    }
    // Etiketterna
    g.globalCompositeOperation = "source-over";
    drawLabels(introA);
    lastDraw = now;
  }
  let lastDraw = 0;
  // Djup: det som är nära är större och tydligare, det som är långt bort mindre och svagare
  // fNear/fFar: närmaste och längsta avståndet i bilden just nu – så att skillnaden alltid syns
  let fNear = 1, fFar = 1;
  function gxDepth(f) {
    const t = fNear > fFar * 1.02 ? gxClamp((f - fFar) / (fNear - fFar), 0, 1) : 0.5;
    const s = 0.6 + 0.95 * Math.pow(t, 1.2);   // 0,6 (längst bort) – 1,55 (närmast)
    // Det som ligger nästan bakom syns knappt – det närmaste syns tydligt
    return { s, a: t < 0.35 ? 0.04 + t * 0.6 : 0.25 + 0.75 * (t - 0.35) / 0.65 };
  }
  function label(text, x, y, size, color, weight = 700, sub = "", alpha = 1) {
    const ga = g.globalAlpha; g.globalAlpha = ga * alpha;
    g.font = `${weight} ${Math.round(size * dpr)}px ${font}`;
    const ls = "letterSpacing" in g && !gxLite();
    if (ls) g.letterSpacing = `${(0.08 * size * dpr).toFixed(1)}px`;
    const w = g.measureText(text).width, h = size * dpr * (sub ? 2.3 : 1.3);
    const rect = { x: x - w / 2 - 4 * dpr, y: y - h / 2 - 2 * dpr, w: w + 8 * dpr, h: h + 4 * dpr };
    for (const r of labelRects) if (rect.x < r.x + r.w && r.x < rect.x + rect.w && rect.y < r.y + r.h && r.y < rect.y + rect.h) { g.globalAlpha = ga; return null; }
    labelRects.push(rect);
    g.textAlign = "center"; g.textBaseline = "middle";
    const ty = sub ? y - size * dpr * 0.5 : y;
    if (gxLite()) { // billig mörk kontur i stället för suddig skugga
      g.strokeStyle = "rgba(4,6,18,.85)"; g.lineWidth = 3 * dpr; g.lineJoin = "round"; g.strokeText(text, x, ty);
      g.fillStyle = color; g.fillText(text, x, ty);
      if (sub) { g.font = `600 ${Math.round(size * 0.82 * dpr)}px ${font}`; g.strokeText(sub, x, y + size * dpr * 0.75); g.fillStyle = "rgba(225,232,255,.7)"; g.fillText(sub, x, y + size * dpr * 0.75); }
    } else {
      g.shadowColor = "rgba(0,0,0,.9)"; g.shadowBlur = 6 * dpr;
      g.fillStyle = color; g.fillText(text, x, ty);
      if (sub) { g.font = `600 ${Math.round(size * 0.82 * dpr)}px ${font}`; g.fillStyle = "rgba(225,232,255,.7)"; g.fillText(sub, x, y + size * dpr * 0.75); }
      g.shadowBlur = 0;
    }
    if (ls) g.letterSpacing = "0px";
    g.globalAlpha = ga;
    return rect;
  }
  function drawLabels(introA) {
    labelRects = [];
    // Djupet i bilden: från orden (som ligger runt om) – så får rubriker och ord samma skala
    fNear = 0; fFar = Infinity;
    for (let i = 0; i < D.nodes.length; i++) { const f = proj[i * 4 + 2]; if (proj[i * 4 + 3] > 0) { if (f > fNear) fNear = f; if (f < fFar) fFar = f; } }
    if (!isFinite(fFar)) fFar = fNear = 1;
    const order = D.cats.map((c, ci) => ci).sort((a, b) => (a === focus ? -1 : b === focus ? 1 : D.cats[b].idx.length - D.cats[a].idx.length));
    g.globalAlpha = introA;
    // Det markerade kortet först (det får alltid plats)
    if (sel >= 0 && proj[sel * 4 + 3] > 0) {
      const x = D.nodes[sel];
      label(smShort(x.name, 30), proj[sel * 4], proj[sel * 4 + 1] - 16 * dpr, 13, "#fff", 800, smShort(ctx.lang ? x.sv : "", 30));
    }
    // Inzoomat: namnen på de närmaste korten
    if (cam.dist < fitDist * 0.62 || focus >= 0) {
      const near = [];
      for (let i = 0; i < D.nodes.length; i++) if (proj[i * 4 + 3] > 0 && (focus < 0 || D.nodes[i].ci === focus) && i !== sel) near.push(i);
      near.sort((a, b) => proj[a * 4 + 3] - proj[b * 4 + 3]);
      for (const i of near.slice(0, focus >= 0 ? 22 : 16)) {
        const dp = gxDepth(proj[i * 4 + 2]);
        label(smShort(D.nodes[i].name, 18), proj[i * 4], proj[i * 4 + 1] - (7 + 5 * dp.s) * dpr, 10 * dp.s, gxCss(D.nodes[i].k, 0.95), 700, "", dp.a);
      }
    }
    const catRects = [], cl = [];
    for (const ci of order) {
      const c = D.cats[ci], ce = centers[ci]; if (!ce) continue;
      if (focus >= 0 && ci !== focus) continue;
      let lx = ce.x, ly = ce.y, lz = ce.z;
      if (L.anchors && L.anchors[ci] && focus !== ci) [lx, ly, lz] = L.anchors[ci];
      else if (mode === "hjarna") { const l = Math.hypot(lx, ly - 0.1, lz) || 1; lx += lx / l * 0.12; ly += (ly - 0.1) / l * 0.12; lz += lz / l * 0.12; }
      else if (mode === "moln") ly += ce.r * 1.25;
      else ly += 0.08;
      const p = P(lx, ly, lz); if (!p) continue;
      // Djupet = var regionens ord faktiskt ligger (inte var rubriken sitter), så framsidan är nära och baksidan långt bort
      let m = 0, n = 0;
      for (const i of c.idx) if (proj[i * 4 + 3] > 0) { m += proj[i * 4 + 2]; n++; }
      cl.push({ ci, p, d: n ? m / n : p.f });
    }
    // Rubrikernas egen skala: den närmaste och den längsta regionen i bilden just nu
    if (cl.length > 1) { fNear = Math.max(...cl.map(x => x.d)); fFar = Math.min(...cl.map(x => x.d)); }
    // Närmast först (de får plats först och ritas störst), sedan längre bort
    cl.sort((a, b) => (a.ci === focus ? -1 : b.ci === focus ? 1 : b.d - a.d));
    for (const { ci, p, d } of cl) {
      const c = D.cats[ci], dp = ci === focus ? { s: 1.3, a: 1 } : gxDepth(d);
      const r = label(c.name.toUpperCase(), p.x, p.y, 11 * dp.s, gxCss(c.k, 1), 800, dp.s > 0.7 ? `${gxPct(c.k)} · ${c.idx.length}` : "", dp.a);
      if (r) catRects.push({ ...r, ci });
    }
    g.globalAlpha = 1;
    labelHits = catRects;
  }
  let labelHits = [];

  // ---------- Loopen ----------
  function kick() { if (!raf && !dead && visible && !document.hidden) raf = requestAnimationFrame(frame); }
  function frame(ts) {
    raf = 0;
    if (dead) return;
    if (!root.isConnected) { destroy(); return; }
    const now = ts || performance.now(), dt = Math.min(0.05, lastT ? (now - lastT) / 1000 : 0.016);
    lastT = now;
    let busy = false;
    if (to) {
      const N = D.nodes.length, t = (now - mT0) / mDur;
      let done = true;
      for (let i = 0; i < N; i++) {
        const d = delays ? delays[i] : 0, u = gxClamp((t - d) / (1 - Math.min(0.5, d)), 0, 1);
        if (u < 1) done = false;
        const e = introT >= 0 && mDur > 1800 ? gxEaseOut(u) : gxEase(u);
        for (let q = 0; q < 3; q++) cur[i * 3 + q] = from[i * 3 + q] + (to[i * 3 + q] - from[i * 3 + q]) * e;
      }
      if (done) { cur = to.slice(); to = from = null; }
      busy = true;
    }
    if (camTo) {
      const t = gxClamp((now - camT0) / camDur, 0, 1), e = gxEase(t);
      for (const k of Object.keys(camTo)) cam[k] = camFrom[k] + (camTo[k] - camFrom[k]) * e;
      if (t >= 1) camTo = null;
      busy = true;
    }
    if (!dragging && Math.abs(yawVel) > 0.0005) { cam.yaw += yawVel * dt * 60; yawVel *= Math.pow(0.9, dt * 60); busy = true; }
    // Snurrar sakta när du inte rör den – då syns djupet. Stannar direkt när du trycker,
    // och står still när en region eller ett ord är valt (så att det stannar framför dig)
    if (anim() && !dragging && !camTo && focus < 0 && sel < 0 && now - idleT > 1500) {
      const ramp = Math.min(1, (now - idleT - 1500) / 1500);
      cam.yaw += dt * (mode === "hjarna" ? 0.2 : 0.14) * ramp; busy = true;
    }
    if (introT >= 0 && now - introT > 3200) introT = -1;
    const t0 = performance.now();
    render(now);
    // Långsam enhet? Rita med lägre upplösning
    const ms = performance.now() - t0;
    if (++frames > 20) { if (ms > 22) slow++; else slow = Math.max(0, slow - 1); if (slow > 25 && dprCap > 1) { dprCap = Math.max(1, dprCap - 0.35); slow = 0; resize(); } }
    if (busy || anim()) kick();
  }

  // ---------- Röra kartan ----------
  const ptrs = new Map();
  let dragging = false, down = null, pinch = null;
  cv.addEventListener("pointerdown", e => {
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try { cv.setPointerCapture(e.pointerId); } catch { /* ok */ }
    idleT = performance.now(); yawVel = 0; camTo = null;
    if (ptrs.size === 1) { down = { x: e.clientX, y: e.clientY, yaw: cam.yaw, pitch: cam.pitch, t: performance.now(), lx: e.clientX, lt: performance.now() }; dragging = true; }
    else if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, dist: cam.dist }; down = null; }
    kick();
  });
  cv.addEventListener("pointermove", e => {
    if (!ptrs.has(e.pointerId)) return;
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    idleT = performance.now();
    if (pinch && ptrs.size >= 2) {
      const [a, b] = [...ptrs.values()];
      cam.dist = gxClamp(pinch.dist * pinch.d / (Math.hypot(a.x - b.x, a.y - b.y) || 1), 0.5, 9);
    } else if (down) {
      const dx = e.clientX - down.x, dy = e.clientY - down.y;
      if (!down.moved && Math.hypot(dx, dy) > (e.pointerType === "mouse" ? 5 : 11)) { down.moved = true; down.x = e.clientX; down.y = e.clientY; down.lx = e.clientX; }
      if (!down.moved) return;   // ett tryck som darrar lite vrider inte kartan
      const ddx = e.clientX - down.x, ddy = e.clientY - down.y;
      cam.yaw = down.yaw - ddx * 0.0085;   // kartan följer fingret/musen
      if (root.classList.contains("fs") || e.pointerType === "mouse") cam.pitch = gxClamp(down.pitch - ddy * 0.0065, -1.4, 1.4);
      const now = performance.now();
      if (now - down.lt > 0) { yawVel = -(e.clientX - down.lx) * 0.0085 / Math.max(1, (now - down.lt) / 16.7); down.lx = e.clientX; down.lt = now; }
    }
    kick();
  });
  const up = e => {
    const wasTap = down && !down.moved && ptrs.size === 1 && performance.now() - down.t < 500;
    ptrs.delete(e.pointerId);
    if (ptrs.size < 2) pinch = null;
    if (!ptrs.size) { dragging = false; if (wasTap && e.type === "pointerup") tapAt(e, down.x, down.y); else if (down && performance.now() - down.lt > 80) yawVel = 0; down = null; }
    kick();
  };
  cv.addEventListener("pointerup", up);
  cv.addEventListener("pointercancel", up);
  cv.addEventListener("wheel", e => {
    if (!root.classList.contains("fs") && !e.ctrlKey) return;
    e.preventDefault();
    cam.dist = gxClamp(cam.dist * Math.exp(e.deltaY * 0.0012), 0.5, 9); idleT = performance.now(); camTo = null; kick();
  }, { passive: false });
  cv.addEventListener("dblclick", () => { sel = -1; selSet = null; focus = -1; flyTo(camTarget()); drawInfo(); drawCats(); });
  // Vilken punkt trycker man på? 1) den FRÄMSTA punkt som faktiskt ritats under fingret (samma storlek som den syns),
  // 2) annars en rubrik, 3) annars närmaste punkt inom fingerbredd – men inte de på bortre sidan.
  // för testerna: vad som ritats senast
  root.gxDebug = () => ({ proj, drawnR, order: drawOrder, sel, focus, W: cv.width, cssW: cv.getBoundingClientRect().width });
  function tapAt(e, px, py) {
    const r = cv.getBoundingClientRect(), sx = cv.width / Math.max(1, r.width), sy = cv.height / Math.max(1, r.height);
    const x = (px - r.left) * sx, y = (py - r.top) * sy;
    const touch = e.pointerType !== "mouse", css = sx;   // 1 CSS-pixel i canvas-pixlar
    const ok = i => proj[i * 4 + 3] > 0 && drawnR[i] > 0 && !(focus >= 0 && D.nodes[i].ci !== focus);
    let best = -1;
    // först exakt under fingret, sedan med lite marginal (främst först båda gångerna)
    for (const pad of [0, (touch ? 5 : 2) * css]) {
      if (best >= 0 || !drawOrder) break;
      for (let j = drawOrder.length - 1; j >= 0; j--) {
        const i = drawOrder[j]; if (!ok(i)) continue;
        if (Math.hypot(proj[i * 4] - x, proj[i * 4 + 1] - y) <= drawnR[i] + pad) { best = i; break; }
      }
    }
    if (best < 0) for (const h of labelHits) if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) { setFocus(h.ci === focus ? -1 : h.ci); return; }
    if (best < 0) {
      const reach = (touch ? 24 : 12) * css;
      let bd = 1e9;
      for (let i = 0; i < D.nodes.length; i++) {
        if (!ok(i)) continue;
        const nr = gxNear(proj[i * 4 + 3]);
        if (focus < 0 && i !== sel && nr < 0.3) continue;   // bortre sidan: snurra den närmare först
        const d = Math.hypot(proj[i * 4] - x, proj[i * 4 + 1] - y) - drawnR[i];
        const score = d - nr * 6 * css;                     // lika nära fingret → den som ligger närmast dig
        if (d < reach && score < bd) { bd = score; best = i; }
      }
    }
    if (best >= 0) select(best);
    else if (sel >= 0) select(-1);
    else if (focus >= 0) setFocus(-1);
  }
  function select(i) {
    sel = i;
    selSet = null;
    if (i >= 0) { selSet = new Set(); for (const e of D.edges) if (e[0] === i) selSet.add(e[1]); else if (e[1] === i) selSet.add(e[0]); if (typeof sfx === "function") sfx("select"); }
    drawInfo(); kick();
  }
  function setFocus(ci) {
    focus = ci; sel = -1; selSet = null; yawVel = 0;
    idleT = performance.now();
    flyTo(camTarget(), 1300);
    backBtn.classList.toggle("hidden", ci < 0);
    backBtn.textContent = mode === "hjarna" ? "← Hela hjärnan" : mode === "galax" ? "← Hela galaxen" : "← Hela molnet";
    drawCats(); drawInfo();
    if (ci >= 0 && typeof sfx === "function") sfx("select");
  }
  function setFs(on) {
    root.classList.toggle("fs", on);
    document.body.classList.toggle("gx-fs-open", on);
    fsBtn.textContent = on ? "✕" : "⛶"; fsBtn.title = on ? "Stäng helskärm" : "Helskärm";
    if (on) document.addEventListener("keydown", onKey); else document.removeEventListener("keydown", onKey);
    requestAnimationFrame(resize);
  }
  function onKey(e) { if (e.key === "Escape") setFs(false); }
  fsBtn.onclick = () => setFs(!root.classList.contains("fs"));

  // ---------- Texten runt kartan ----------
  function drawHud() {
    const m = GX_MODES.find(x => x.id === mode), C = D.cats.length, N = D.nodes.length;
    hudTL.textContent = `${m.name} · ${C} ${C === 1 ? m.unit[0] : m.unit[1]} · ${N} ${N === 1 ? unit[0] : unit[1]}`;
    modes.querySelectorAll(".gx-mode").forEach(b => b.classList.toggle("on", b.dataset.m === mode));
    cv.setAttribute("aria-label", `Kunskapskarta i 3D (${m.name.toLowerCase()}): ${N} kort i ${C} kategorier. Röd = kan inte än, grön = sitter.`);
  }
  function drawCats() {
    catsEl.innerHTML = "";
    catsEl.append(el("small", "gx-cats-h", ctx.lang ? "Kategorier – svagast först" : "Delområden – svagast först"));
    const list = el("div", "gx-cat-list");
    D.cats.map((c, ci) => ({ c, ci })).sort((a, b) => a.c.k - b.c.k || b.c.idx.length - a.c.idx.length).forEach(({ c, ci }, i) => {
      const b = el("button", "gx-cat" + (ci === focus ? " on" : "")); b.type = "button";
      b.style.setProperty("--c", gxCss(c.k)); b.style.setProperty("--i", Math.min(i, 14));
      b.append(el("i"), el("b", "", c.name), el("span", "", gxPct(c.k)), el("small", "", String(c.idx.length)));
      // Grönare eller rödare sedan förra veckan
      const dk = week?.ch.get(c.name);
      if (dk !== undefined && Math.abs(dk) >= 0.02) b.append(el("em", "gx-cat-d " + (dk > 0 ? "up" : "down"), `${dk > 0 ? "▲" : "▼"}${Math.round(Math.abs(dk) * 100)}`));
      b.title = `${c.name}: ${c.idx.length} kort, du kan ungefär ${gxPct(c.k)}`;
      b.onclick = () => setFocus(ci === focus ? -1 : ci);
      list.append(b);
    });
    catsEl.append(list);
    catsEl.append(weekEl());
    if (typeof aiEnabled === "function" && aiEnabled() && D.nodes.length >= 3 && D.own) {
      const again = el("button", "gx-resort", gxAi.running ? "🤖 AI:n sorterar…" : D.pending ? `🤖 Låt AI:n sortera ${D.pending} kort` : "🔄 Sortera om med AI");
      again.type = "button";
      again.onclick = async () => {
        if (gxAi.running) return;
        if (!D.pending) {
          if (!await gxAsk(D.own, true) || dead) return;
          const c = gxCache();
          const ks = new Set(D.nodes.filter(x => !x.hk).map(x => x.key));
          for (const k of ks) delete c.cat[k];
          c.links = c.links.filter(([a, b]) => !ks.has(a) && !ks.has(b));
          gxCacheSave(c, activeId);
          rebuild();
          runAi(true, true);
          return;
        }
        runAi(true);
      };
      catsEl.append(again);
    }
  }
  // Veckans förändring: vilka regioner har blivit grönare?
  function weekEl() {
    const w = el("div", "gx-week");
    if (!week) {
      w.append(el("small", "gx-week-h", "📈 Veckans förändring"), el("span", "gx-week-none", "Kom tillbaka om några dagar – då ser du här vilka delar som blivit grönare."));
      return w;
    }
    const byName = new Map(D.cats.map((c, ci) => [c.name, ci]));
    const ch = [...week.ch.entries()].filter(([n]) => byName.has(n));
    const up = ch.filter(([, d]) => d >= 0.02).sort((a, b) => b[1] - a[1]).slice(0, 4);
    const down = ch.filter(([, d]) => d <= -0.03).sort((a, b) => a[1] - b[1]).slice(0, 2);
    w.append(el("small", "gx-week-h", "📈 " + gxDays(week.days)));
    if (!up.length && !down.length) { w.append(el("span", "gx-week-none", "Inga stora förändringar än – öva så ser du vilka delar som blir grönare.")); return w; }
    const row = el("div", "gx-week-row");
    for (const [n, d] of [...up, ...down]) {
      const ci = byName.get(n), b = el("button", "gx-week-chip " + (d > 0 ? "up" : "down")); b.type = "button";
      b.append(el("b", "", `${d > 0 ? "▲" : "▼"} ${Math.round(Math.abs(d) * 100)} %`), document.createTextNode(" " + smShort(n, 18)));
      b.title = d > 0 ? `${n} har blivit grönare` : `${n} har börjat glömmas – dags att repetera`;
      b.onclick = () => setFocus(ci);
      row.append(b);
    }
    w.append(row);
    if (up.length) w.append(el("span", "gx-week-none", up.length === 1 ? `${up[0][0]} har blivit grönare – snyggt!` : `${up.length} delar har blivit grönare – snyggt!`));
    return w;
  }
  function chipFor(i) {
    const x = D.nodes[i], b = el("button", "gx-chip", smShort(x.name, 22)); b.type = "button";
    b.style.setProperty("--c", gxCss(x.k));
    b.onclick = () => { if (focus >= 0 && D.nodes[i].ci !== focus) focus = -1; select(i); drawCats(); };
    return b;
  }
  function drawInfo() {
    info.innerHTML = "";
    if (sel >= 0 && D.nodes[sel]) {
      const x = D.nodes[sel], c = D.cats[x.ci];
      const head = el("div", "gx-i-head");
      const dot = el("i", "gx-dot"); dot.style.setProperty("--c", gxCss(x.k));
      head.append(dot, el("b", "", `${x.es} – ${x.sv}`.slice(0, 140)));
      const st = smStatus(ctx, x.n);
      const meta = el("div", "gx-i-meta", `${c.name} · ${x.seen ? `du kan det ungefär ${gxPct(x.k)}` : "inte övat än"} · ${SM_STATE[st].desc}`);
      info.append(head, meta);
      const nb = [...(selSet || [])].slice(0, 8);
      if (nb.length) { const r = el("div", "gx-i-row"); r.append(el("small", "", "Hör ihop med:"), ...nb.map(chipFor)); info.append(r); }
      const reg = el("button", "gx-regbtn", `${mode === "hjarna" ? "🧠 Visa regionen" : "Visa"} ${smShort(c.name, 22)} ›`); reg.type = "button";
      reg.style.setProperty("--c", gxCss(c.k));
      reg.onclick = () => setFocus(x.ci);
      info.append(reg);
      playClass(info, "pop-in");
      return;
    }
    if (focus >= 0 && D.cats[focus]) {
      const c = D.cats[focus];
      const head = el("div", "gx-i-head");
      const dot = el("i", "gx-dot"); dot.style.setProperty("--c", gxCss(c.k));
      head.append(dot, el("b", "", c.name), el("span", "gx-i-pct", gxPct(c.k)));
      const counts = { long: 0, ok: 0, due: 0, fresh: 0, locked: 0 }, now = Date.now();
      c.idx.forEach(i => counts[smStatus(ctx, D.nodes[i].n, now)]++);
      const segs = el("div", "gx-i-bar");
      for (const k of ["long", "ok", "due", "fresh", "locked"]) if (counts[k]) { const s = el("i"); s.style.flex = counts[k]; s.style.background = SM_STATE[k].color; s.title = `${SM_STATE[k].name}: ${counts[k]}`; segs.append(s); }
      const meta = el("div", "gx-i-meta", `${c.idx.length} ${c.idx.length === 1 ? unit[0] : unit[1]} · ${counts.long + counts.ok} kan du · ${counts.due} snart glömda · ${counts.fresh + counts.locked} nya`);
      info.append(head, segs, meta);
      const weak = c.idx.slice().sort((a, b) => D.nodes[a].k - D.nodes[b].k).slice(0, 6);
      if (weak.length) { const r = el("div", "gx-i-row"); r.append(el("small", "", "Svagast:"), ...weak.map(chipFor)); info.append(r); }
      // De röda orden: du kan dem inte än (röd och orange)
      const red = c.idx.filter(i => D.nodes[i].k < 0.45).sort((a, b) => D.nodes[a].k - D.nodes[b].k);
      const acts = el("div", "gx-acts");
      if (typeof opts.onStudyCat === "function" && red.length && red.length < c.idx.length) {
        const r = el("button", "gx-act red", `🔴 Öva de röda (${red.length})`); r.type = "button";
        r.title = `Öva bara de ${red.length} orden i ${c.name} som du inte kan än`;
        r.onclick = () => {
          const deck = ctx.deck || {};
          setFs(false);
          opts.onStudyCat({ ...deck, id: (deck.id || "mina") + "|gx:" + c.name + "|röda", name: `${deck.name || "Mina kort"} · röda i ${c.name}`, refresh: null,
            items: red.map(i => D.nodes[i].n.item).filter(Boolean), back: () => showSmart(deck) });
        };
        acts.append(r);
      }
      if (typeof klDecks === "function" && c.idx.length) {
        const k = el("button", "gx-act", "🗂️ Gör kortlek"); k.type = "button";
        k.title = `Gör en kortlek av ${red.length && red.length < c.idx.length ? "de röda orden eller hela " : ""}${c.name}`;
        k.onclick = () => gxDeckDialog(c, c.idx.map(i => D.nodes[i]), red.map(i => D.nodes[i]), deck => { setFs(false); if (typeof showKortlek === "function") showKortlek(deck.id); });
        acts.append(k);
      }
      if (acts.childNodes.length) info.append(acts);
      if (typeof opts.onStudyCat === "function" && c.idx.length >= 2) {
        const go = el("button", "gx-study", red.length === c.idx.length ? `🧠 Plugga ${smShort(c.name, 22)} smart (allt är rött)` : `🧠 Plugga ${smShort(c.name, 22)} smart`); go.type = "button";
        go.onclick = () => {
          const deck = ctx.deck || {};
          setFs(false);
          opts.onStudyCat({ ...deck, id: (deck.id || "mina") + "|gx:" + c.name, name: `${deck.name || "Mina kort"} · ${c.name}`, refresh: null,
            items: c.idx.map(i => D.nodes[i].n.item).filter(Boolean), back: () => showSmart(deck) });
        };
        info.append(go);
      }
      playClass(info, "pop-in");
      return;
    }
    info.append(el("small", "gx-hint", "Dra för att snurra · nyp eller ⛶ för att zooma · tryck på en prick eller en kategori"));
  }
  let aiPoll = 0;
  function drawAi() {
    aiChip.className = "gx-ai";
    aiChip.onclick = null;
    if (gxAi.running && gxAi.cfg === activeId) {
      aiChip.innerHTML = "";
      aiChip.append(el("span", "gx-spin"), el("span", "", `AI:n sorterar ${Math.min(gxAi.done, gxAi.total)} av ${gxAi.total}`));
      if (!aiPoll) aiPoll = setInterval(() => { if (dead || !root.isConnected) { clearInterval(aiPoll); aiPoll = 0; return; } if (!gxAi.running) { clearInterval(aiPoll); aiPoll = 0; update(); } else drawAi(); }, 1200);
      return;
    }
    if (gxAi.err && gxAi.cfg === activeId && D.pending) {
      aiChip.textContent = `⚠ ${smShort(gxAi.err, 46)} – tryck för att försöka igen`;
      aiChip.classList.add("err");
      aiChip.onclick = () => runAi(true);
      return;
    }
    if (D.pending && D.nodes.length >= 3 && (typeof aiEnabled !== "function" || !aiEnabled())) {
      aiChip.textContent = ktFree() ? "Sorterat utan AI" : "Sorterat utan AI – koppla AI:n för bättre kategorier";
      aiChip.classList.add("quiet");
      return;
    }
    if (D.pending && D.nodes.length >= 3 && navigator.onLine) {
      aiChip.textContent = `🤖 Sortera ${D.pending} kort`;
      aiChip.classList.add("ask");
      aiChip.onclick = () => runAi(true);
      return;
    }
    aiChip.classList.add("hidden");
  }
  let asking = false;
  async function runAi(force, sure = false) {
    if (asking || !gxAiWanted(D, force)) { drawAi(); return; }
    if (!sure) {                               // fråga alltid innan AI:n används
      asking = true; drawAi();
      const n = D.pending, yes = await gxAsk(n, false); asking = false;
      if (yes) save(lsKey("gxNo"), 0); else { save(lsKey("gxNo"), n); return; }
      if (dead || !gxAiWanted(D, true)) return;
    }
    const p = gxAiSort(D, () => { if (!dead) update(); });
    drawAi(); drawCats();
    try { await p; if (!dead) { update(); drawCats(); } }
    catch (e) { console.warn("Galaxen: AI-sorteringen", e); if (!dead) { drawAi(); drawCats(); } }
  }

  // ---------- Utåt ----------
  function update(ctx2) {
    if (dead) return;
    if (ctx2) ctx = ctx2;
    rebuild();
  }
  function setMode(m) {
    if (dead || m === mode || !GX_MODES.some(x => x.id === m)) return;
    mode = m;
    relayout("morph");
    focus = -1; sel = -1; selSet = null;
    flyTo(camTarget(), 1300);
    drawHud(); drawCats(); drawInfo();
  }
  function destroy() {
    if (dead) return;
    dead = true;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    ro?.disconnect(); io?.disconnect(); askIo?.disconnect();
    document.removeEventListener("visibilitychange", onVis);
    document.removeEventListener("keydown", onKey);
    document.body.classList.remove("gx-fs-open");
    if (aiPoll) clearInterval(aiPoll);
  }
  const onVis = () => kick();
  document.addEventListener("visibilitychange", onVis);
  const ro = typeof ResizeObserver === "function" ? new ResizeObserver(() => resize()) : null;
  ro?.observe(stage);
  const io = typeof IntersectionObserver === "function" ? new IntersectionObserver(es => { visible = es.some(e => e.isIntersecting); kick(); }) : null;
  io?.observe(root);

  // Start: läs korten, lägg dem i formen och kör big bang
  rebuild("intro");
  Object.assign(cam, camTarget({ yaw: 0.55 }));
  if (anim()) cam.dist = fitDist * 1.25, flyTo(camTarget(), 2000);
  requestAnimationFrame(() => { resize(); kick(); });
  // Hjärnan frågar om AI:n först när den syns och har byggts upp, inte när du bara ska plugga
  const askIo = typeof IntersectionObserver === "function" ? new IntersectionObserver(es => {
    if (!es.some(e => e.isIntersecting)) return;
    askIo.disconnect();
    setTimeout(() => { if (!dead && root.isConnected) runAi(false); }, anim() ? 1800 : 300);
  }, { threshold: 0.5 }) : null;
  askIo?.observe(stage);
  drawAi();
  return { el: root, setMode, update, destroy, alive: () => !dead && root.isConnected, mode: () => mode };
}
