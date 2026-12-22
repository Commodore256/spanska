"use strict";
// =====================================================================
//  📗 Det appen redan kan om de 1000 vanligaste orden – utan AI
//   • kwKnown: är kortet samma som i listan? Då behöver AI:n inte kontrollera det.
//   • kwSentences: färdiga exempelmeningar till Äventyr och Uttalsträning (spanska, top1000/es-meningar.txt).
//     En rad per ord: ordet>meningen med *ordet som övas*>översättningen. Finns stjärnan inte övas hela uttrycket.
// =====================================================================
const KW_SENT = ["es"];                      // språk som har färdiga meningar
const KW = {};                               // språk → { by, sent, all }
const KW_LOAD = {};
const kwNorm = s => String(s || "").normalize("NFC").toLowerCase().replace(/[¿¡?!.…"”«»]/g, " ").replace(/\s+/g, " ").trim();
function kwLoad(lang) {
  if (typeof TOP_LANGS === "undefined" || !TOP_LANGS.includes(lang)) return Promise.resolve(null);
  return KW_LOAD[lang] ||= (async () => {
    const [list, txt] = await Promise.all([topLoad(lang), KW_SENT.includes(lang) ? fetch(`top1000/${lang}-meningar.txt`).then(r => r.ok ? r.text() : "").catch(() => "") : ""]);
    const by = new Map();
    for (const w of list) { const k = kwNorm(w.w.replace(/\(.*?\)/g, "")); if (!by.has(k)) by.set(k, []); by.get(k).push(w); }
    const sent = new Map(), all = [];
    for (const line of txt.split("\n")) {
      const p = line.trim().split(">"); if (p.length !== 3) continue;
      const blank = (p[1].match(/\*([^*]+)\*/) || [])[1] || "", es = p[1].replace(/\*/g, "");
      const s = { key: p[0], es, sv: p[2], blank, i: all.length, te: kwToks(es), ts: kwToks(p[2]) };
      all.push(s); sent.set(p[0], [s]);
    }
    // En mening kan passa fler ord: står ordet precis så i en annan mening får det den också (högst 3 per ord)
    if (all.length) {
      const idx = new Map();
      for (const s of all) for (const t of new Set(s.te)) { if (!idx.has(t)) idx.set(t, []); idx.get(t).push(s); }
      for (const w of list) {
        const own = sent.get(w.w), t = w.w.toLowerCase();
        if (!own || t.length < 4 || /\s/.test(t) || KW_AMB.has(t) || hkCat(hkFind(w.sv)) === "Småord") continue;
        for (const s of idx.get(t) || []) { if (own.length >= 3) break; if (s !== own[0]) own.push({ ...s, key: w.w, blank: advToks(s.es).find(x => x.toLowerCase() === t) || "" }); }
      }
    }
    return KW[lang] = { by, sent, all };
  })().catch(e => { delete KW_LOAD[lang]; console.warn("Kända ord:", e); return null; });
}
const kwToks = s => String(s).replace(/[¿¡?!.,;:…"«»()]/g, " ").toLowerCase().split(/\s+/).filter(Boolean);
// Samma stavning, olika betydelse: de får bara sin egen mening
const KW_AMB = new Set("como vino para cara nada sobre entre este esta solo bajo cuenta mañana tarde segundo derecho derecha salida pasado siento cocina trabajo cuarto medio parte llama camino cambio plata plan toma mismo cita nota clase general real mayor menor final cada claro primo rico café extranjero historia lengua estación banco piso tiempo desarrollo".split(" "));

// ---------- Är kortet redan rätt? ----------
const KW_FEM = new Set("calle clase noche tarde gente leche carne sal mujer madre flor mano foto radio llave vez nieve parte nariz frase luz voz paz sed ley muerte nube pared niñez costumbre razón".split(" "));
const KW_MASC = new Set("día mapa problema idioma sistema clima mediodía agua aula avión fin".split(" "));   // el agua och el aula: feminina ord med "el"
const KW_BOTH = new Set("policía turista estudiante cliente".split(" "));
const kwFem = w => KW_FEM.has(w) || (!KW_MASC.has(w) && /(a|ión|dad|tad|ud)$/.test(w));
const kwAlts = sv => String(sv || "").toLowerCase().replace(/\(.*?\)/g, " ").split(/[;,/]/).map(kwNorm).map(s => s.replace(/^(en|ett|att) (?=\S)/, "").replace(/^i (dag|morgon|går)$/, "i$1")).filter(Boolean);
// "huset" = hus i bestämd form
function kwDef(def, base) {
  if (def === base) return true;
  const stems = [base, base.replace(/e([lrn])$/, "$1")];
  return stems.some(b => def.startsWith(b) && /^(n|en|t|et|na|a|arna|erna|orna)$/.test(def.slice(b.length)));
}
// Ordet i listan om kortet stämmer helt med den, annars null. Kräver att kwLoad är klar.
function kwMatch(es, sv, lang) {
  const K = KW[lang]; if (!K || !es || !sv) return null;
  let w = kwNorm(es.replace(/\(.*?\)/g, "")), art = "";
  let list = K.by.get(w);
  if (!list && lang === "es") {
    const m = w.match(/^(el|la|los|las) (.+)$/); if (!m) return null;
    art = m[1]; w = m[2]; list = K.by.get(w);
    if (!list || /\s/.test(w)) return null;
    const plural = art === "los" || art === "las", base = plural ? w.replace(/(iones)$/, "ión").replace(/s$/, "") : w;
    if (plural !== /s$/.test(w) && w !== "paraguas") return null;
    if (!KW_BOTH.has(w) && (art === "la" || art === "las") !== kwFem(base)) return null;
  }
  if (!list) return null;
  const mine = kwAlts(sv); if (!mine.length) return null;
  return list.find(e => {
    if (kwNorm(e.sv) === kwNorm(sv)) return true;
    const alts = kwAlts(e.sv);
    return mine.every(a => alts.some(b => art ? kwDef(a, b) : a === b));
  }) || null;
}
async function kwKnown(es, sv, lang) { await kwLoad(lang); return kwMatch(es, sv, lang); }
// Ord som inte ska ha artikel (annars får AI:n lägga till den som förut)
const KW_ADJ = new Set(("bueno malo grande pequeño nuevo viejo joven bonito feliz triste cansado rojo azul verde amarillo negro blanco gris marrón rosa caliente fácil difícil rápido lento alto bajo largo corto gordo delgado fuerte débil rico pobre caro barato limpio sucio lleno vacío abierto cerrado importante interesante aburrido divertido simpático antipático inteligente guapo feo mejor peor " +
  "enfermo hambriento sabroso dulce salado picante amargo fresco maduro mayor menor enfadado contento nervioso tranquilo preocupado sorprendido orgulloso seguro peligroso posible imposible necesario normal especial diferente igual parecido propio libre ocupado listo correcto falso verdadero público privado nacional internacional moderno antiguo famoso popular cómodo tradicional principal general real actual próximo pasado").split(" "));
const kwNoArt = w => /\s/.test(w.w) || KW_ADJ.has(w.w) || ["Verb", "Småord", "Fraser", "Siffror"].includes(hkCat(hkFind(w.sv)));
function kwTip(w, lang) {                    // "oregelbundet: tengo, tienes" – samma tips som AI:n brukar ge
  if (lang !== "es" || typeof VERBS === "undefined") return null;
  const v = VERBS.find(x => x[0] === w.w);
  return v && v[2]?.pres ? `oregelbundet: ${conjugate(v[0], "pres", 0)}, ${conjugate(v[0], "pres", 1)}` : null;
}
// Samma text som facit? Stora bokstäver, mellanslag och skiljetecken spelar ingen roll, men accenterna gör det.
function sameAsFacit(given, facit) {
  const n = s => String(s || "").normalize("NFC").toLowerCase().replace(/[’´`]/g, "'").replace(/[–—]/g, "-").replace(/[¿¡?!.,;:…"”“«»()]/g, " ").replace(/\s+/g, " ").trim();
  const a = n(given); return !!a && a === n(facit);
}

// ---------- Exempelmeningarna ----------
const kwForm = b => { const t = b.toLowerCase(); return /mos$/.test(t) ? "mos" : /[aei]r$/.test(t) ? "r" : t.slice(-1); };
const KW_MADE = new Map();
function kwMake(s, K) {
  const id = s.key + "|" + s.i; if (KW_MADE.has(id)) return KW_MADE.get(id);
  const rnd = gxRng(gxHash(id)), mix = a => a.map(x => [rnd(), x]).sort((x, y) => x[0] - y[0]).map(x => x[1]), low = t => t.toLowerCase();
  const catOf = x => x.cat ||= hkCat(hkFind(x.head ||= (K.by.get(kwNorm(x.key.replace(/\(.*?\)/g, "")))?.[0]?.sv || ""))) || "-";
  const cat = catOf(s), svOwn = new Set(kwAlts(s.head)), cap = s.blank && s.blank[0] !== low(s.blank)[0];
  const words = K.all.filter(x => x.blank && !s.te.includes(low(x.blank)) && x.key !== s.key && (catOf(x), !kwAlts(x.head).some(a => svOwn.has(a))));
  const uniq = (a, n) => { const seen = new Set(), out = []; for (const x of a) { const k = low(x); if (!seen.has(k)) { seen.add(k); out.push(x); } if (out.length >= n) break; } return out; };
  const form = s.blank ? kwForm(s.blank) : "", same = mix(words.filter(x => catOf(x) === cat)), near = same.filter(x => kwForm(x.blank) === form);
  const dress = t => cap ? t[0].toUpperCase() + t.slice(1) : low(t);
  const gap = s.blank ? uniq([...near, ...same].map(x => dress(x.blank)), 2) : [];
  const dEs = uniq([...near.slice(2), ...same, ...mix(words).slice(0, 8)].map(x => low(x.blank)), 3);
  const dSv = uniq(mix(K.all).slice(0, 14).flatMap(x => x.ts).filter(t => t.length > 2 && !s.ts.includes(t)), 3);
  // Lika meningar: de som delar flest ord med den här
  const like = (f, txt) => {
    const mine = new Set(s[f]);
    return uniq(K.all.filter(x => x[txt] !== s[txt] && x.sv !== s.sv && Math.abs(x[f].length - s[f].length) <= 2)
      .map(x => [2 * x[f].filter(t => mine.has(t)).length - Math.abs(x[f].length - s[f].length) * .5 + rnd() * .9, x[txt]]).sort((a, b) => b[0] - a[0]).map(x => x[1]), 2);
  };
  const o = { es: s.es, sv: s.sv, blank: s.blank, gap, dEs, dSv, fakeSv: like("ts", "sv"), fakeEs: like("te", "es") };
  KW_MADE.set(id, o); return o;
}
// Meningarna till ett ord. Tomt om språket inte har några, om de inte är laddade än eller om kortet betyder något annat.
function kwSentences(w, lang) {
  const K = KW[lang]; if (!K || !K.all.length || !w) return [];
  const e = kwMatch(w.es, w.sv, lang) || (K.by.get(kwNorm(w.es)) || []).find(x => kwAlts(w.sv).some(a => kwAlts(x.sv).includes(a)));
  return e ? (K.sent.get(e.w) || []).map(s => kwMake(s, K)) : [];
}
