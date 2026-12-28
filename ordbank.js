"use strict";
// =====================================================================
//  📗 Ordbanken – ungefär 4 800 ord utöver de 1000 vanligaste (just nu spanska)
//  Appen slår i den själv, innan den frågar AI:n: när ett kort ska översättas eller kontrolleras,
//  när man trycker på ett ord i en text och i Smart import. Orden går inte att lägga till i Mina kort
//  därifrån – det gör man bara med de 1000 vanligaste (top1000.js).
//  ordbank/<språk>.txt: ordet, tab, ordklass, tab, svenska. ";" skiljer betydelser, "," skiljer ord med samma betydelse.
//  Ordklass: m/f = substantiv (el/la), e = feminint med "el" (el agua), x = både el och la, v = verb, a = adjektiv, o = annat
//  Är något oklart (flera möjliga ord, böjningar, artiklar) svarar banken inte alls. Då frågas AI:n som förut.
// =====================================================================
const ORDB_LANGS = ["es"], ORDB = {}, ORDB_LOAD = {};
const ordbFirst = sv => sv.split(";").map(s => kwAlts(s)[0]).filter(Boolean);   // huvudordet i varje betydelse
function ordbLoad(lang) {
  if (!ORDB_LANGS.includes(lang)) return Promise.resolve(null);
  return ORDB_LOAD[lang] ||= (async () => {
    const [top, r] = await Promise.all([topLoad(lang), fetch(`ordbank/${lang}.txt`)]);
    if (!r.ok) throw new Error("HTTP " + r.status);
    const bank = (await r.text()).split("\n").map(l => l.split("\t")).filter(p => p.length === 3).map(([w, c, sv]) => ({ w, c, sv: sv.trim() }));
    const by = new Map(), sv = new Map();   // by: spanska → ord, sv: svenska → ord (bara bankens egna i "bank")
    const put = (m, k, e) => { if (!m.has(k)) m.set(k, []); if (!m.get(k).includes(e)) m.get(k).push(e); };
    for (const e of [...top, ...bank]) {
      put(by, kwNorm(e.w.replace(/\(.*?\)/g, "")), e);
      for (const a of kwAlts(e.sv)) put(sv, a, e);
    }
    return ORDB[lang] = { by, sv };
  })().catch(e => { delete ORDB_LOAD[lang]; console.warn("Ordbanken:", e); return null; });
}
// Stämmer kortet med ordbanken? Ger ordet eller null. Kräver att ordbLoad är klar.
function ordbMatch(es, sv, lang) {
  const B = ORDB[lang]; if (!B || !es || !sv) return null;
  let w = kwNorm(es.replace(/\(.*?\)/g, "")), art = "";
  let list = B.by.get(w);
  if (!list) {
    const m = w.match(/^(el|la) (.+)$/); if (!m) return null;
    art = m[1]; list = (B.by.get(m[2]) || []).filter(e => e.c && (art === "el" ? "mex" : "fx").includes(e.c));
  }
  const mine = kwAlts(sv); if (!mine.length) return null;
  return list.find(e => { const alts = kwAlts(e.sv); return e.c && mine.every(a => alts.some(b => art ? a !== b && kwDef(a, b) : a === b)); }) || null;
}
// Den andra sidan av ett ord: { sv, es, w } eller null
async function ordbFill(sv, es, lang) {
  sv = String(sv || "").trim(); es = String(es || "").trim();
  if (!!sv === !!es) return null;
  const B = await ordbLoad(lang); if (!B) return null;
  if (es) {
    const list = B.by.get(kwNorm(es)); if (!list) return null;
    return { es, sv: [...new Set(list.map(e => e.sv))].join("; "), w: list[0] };
  }
  const verb = /^att\s/i.test(sv), key = kwNorm(sv.replace(/^att\s+/i, ""));
  const list = (B.sv.get(key) || []).filter(e => !verb || /r(se)?$/.test(e.w));
  // Bara när det finns ett enda möjligt ord och det svenska ordet är huvudbetydelsen. Annars vet AI:n bättre vilket som passar.
  if (list.length !== 1 || !ordbFirst(list[0].sv).includes(key)) return null;
  return { sv, es: list[0].w.replace(/\s*\(.*?\)/g, ""), w: list[0] };
}
const ordbNoun = w => !!w.c && "mfex".includes(w.c);
