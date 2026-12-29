"use strict";
// =====================================================================
//  📥 Smart import – körningen: läsa allt, sortera, kontrollera tyst,
//  fråga det som behövs (en fråga i taget) och lägga till korten.
//  Allt visas i ett frostat lager med en portal som "sväljer" materialet.
// =====================================================================
const IB_ART_EX = { es: ["el/la", "”libro – bok” → ”el libro – boken”"], de: ["der/die/das", "”Buch – bok” → ”das Buch – boken”"],
  fr: ["le/la/l'", "”livre – bok” → ”le livre – boken”"], it: ["il/la/lo/l'", "”libro – bok” → ”il libro – boken”"], pt: ["o/a", "”livro – bok” → ”o livro – boken”"] };
// Artiklar per språk – svenskan har bara sina egna (annars blir "i morgon" samma som "morgonen")
const IB_ARTS = {
  sv: /^(att|en|ett)\s+/i,
  es: /^(el|la|los|las|lo|un|una|unos|unas)\s+/i,
  de: /^(der|die|das|den|dem|des|ein|eine|einen|einem|einer)\s+/i,
  fr: /^(le|la|les|un|une|des|du)\s+/i,
  it: /^(il|lo|la|i|gli|le|un|uno|una)\s+/i,
  pt: /^(o|a|os|as|um|uma|uns|umas)\s+/i,
  en: /^(the|a|an|to)\s+/i
};
// Jämförelse utan stora bokstäver, accenter, skiljetecken och artiklar. side "sv" = den svenska sidan
function ibNorm(s, side) {
  const c = cfg(), lang = side === "sv" || !isLanguage(c) ? "sv" : c.lang;
  let t = String(s || "").toLowerCase().normalize("NFC");
  // Å, ä och ö är egna bokstäver på svenska (banken ≠ bänken) – andra accenter räknas inte
  t = lang === "sv" ? stripAccents(t.replace(/[åäö]/g, m => ({ å: "\u0001", ä: "\u0002", ö: "\u0003" })[m])).replace(/[\u0001-\u0003]/g, m => "åäö"[m.charCodeAt(0) - 1]) : stripAccents(t);
  t = t.replace(/[¿?¡!.,;:"«»()\[\]…]/g, " ").replace(/\s+/g, " ").trim();
  if (lang === "fr" || lang === "it") t = t.replace(/^l'\s*/, "");
  const re = IB_ARTS[lang] || IB_ARTS.sv;
  for (let k = 0; k < 2; k++) t = t.replace(re, "");
  return t;
}
function ibLev(a, b) {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > 3) return 9;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}
// Två översättningar som i praktiken är samma (bok/boken, stavfel)
function ibSame(a, b) {
  a = ibNorm(a, "sv"); b = ibNorm(b, "sv");
  if (!a || !b || a === b) return true;
  if (stripAccents(a) === stripAccents(b)) return false;   // bara å/ä/ö skiljer: olika ord (banken ≠ bänken)
  const [s, l] = a.length <= b.length ? [a, b] : [b, a];
  if (l.startsWith(s) && l.length - s.length <= 4) return true;
  return ibLev(a, b) <= (s.length > 6 ? 2 : 1);
}
const ibWait = ms => new Promise(r => setTimeout(r, animOn() ? ms : 0));
async function ibPool(tasks, n = 3) {
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, tasks.length) }, async () => { while (i < tasks.length) { const k = i++; await tasks[k](); } }));
}
// ---------- Loggen "Visa vad som hände" ----------
// Under varje import skrivs en kort dagbok: vad som lästes, hur lång tid det tog, vad AI:n svarade och
// vad som gick fel. Den syns bara om du trycker på 🔍 på slutskärmen – och kan kopieras och skickas.
const IB_LOG = { t0: 0, lines: [] };
function ibLogStart(items) {
  IB_LOG.t0 = performance.now(); IB_LOG.lines = [];
  const c = cfg();
  ibLog(`Smart import · v${typeof APP_VERSION !== "undefined" ? APP_VERSION : "?"} · ${new Date().toLocaleString("sv-SE")}`);
  ibLog(`Ämne: ${c.name} (${c.type || "language"}${c.lang ? ", " + c.lang : ""}) · ${cards.length} kort · AI ${aiEnabled() ? "kopplad" : "inte kopplad"} · ${navigator.onLine ? "online" : "OFFLINE"}`);
  ibLog(`Enhet: ${innerWidth}×${innerHeight}, ${navigator.hardwareConcurrency || "?"} kärnor${document.documentElement.classList.contains("lite") ? ", lätt läge" : ""}`);
  items.forEach((it, i) => ibLog(`Del ${i + 1}: ${it.icon || ""} ${it.label} – ${it.kind}${it.sub ? " (" + String(it.sub).slice(0, 60) + ")" : ""}${it.data?.it?.size ? `, ${Math.round(it.data.it.size / 1024)} kB` : ""}${it.data?.text ? `, ${it.data.text.length} tecken` : ""}`));
}
function ibLog(msg) {
  const t = IB_LOG.t0 ? ((performance.now() - IB_LOG.t0) / 1000).toFixed(1) : "0.0";
  IB_LOG.lines.push(`[${t.padStart(5)} s] ${msg}`);
  if (IB_LOG.lines.length > 400) IB_LOG.lines.splice(3, 1);
}
function ibLogText() { return IB_LOG.lines.join("\n") || "Ingen import har körts än."; }
// Knappen 🔍 och rutan med loggen
function ibLogBtn() {
  const b = el("button", "ib-logbtn", "🔍 Visa vad som hände"); b.type = "button";
  b.onclick = () => {
    const bg = el("div", "ib-log-bg"), box = el("div", "ib-log");
    box.setAttribute("role", "dialog"); box.setAttribute("aria-label", "Vad som hände");
    const pre = el("pre", "ib-log-pre", ibLogText());
    const row = el("div", "ib-log-row");
    const cp = el("button", "ib-btn primary", "📋 Kopiera"); cp.type = "button";
    cp.onclick = async () => {
      try { await navigator.clipboard.writeText(ibLogText()); cp.textContent = "✓ Kopierad"; }
      catch { const r = document.createRange(); r.selectNodeContents(pre); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); cp.textContent = "Markerad – kopiera med Ctrl+C"; }
    };
    const x = el("button", "ib-btn", "Stäng"); x.type = "button";
    x.onclick = () => bg.remove();
    bg.onclick = e => { if (e.target === bg) bg.remove(); };
    row.append(cp, x);
    box.append(el("h3", "", "🔍 Vad som hände"), el("p", "muted", "Klistra in det här i chatten med Claude om något blev konstigt."), pre, row);
    bg.append(box); document.body.append(bg);
  };
  return b;
}
// check: kontrollen av språkglosor. I Premium gör Sonnet den, resten av importen gör Haiku.
async function ibChatJson(prompt, timeout = 90000, check = false) {
  const ai = aiConfig(), t0 = performance.now();
  try {
    const r = await fetchJson(ai.url.replace(/\/+$/, ""), { method: "POST", headers: aiHeaders(ai),
      body: JSON.stringify({ mode: "chat", messages: [{ role: "user", content: prompt }], cfg: aiCfgPayload(), name: mascotName(), web: false, sort: true, ...(check ? { check: true } : {}), job: aiJob("import") }) }, timeout);
    const m = String(r?.text || "").match(/\{[\s\S]*\}/);
    if (!m) { ibLog(`AI (chat): svar utan JSON efter ${((performance.now() - t0) / 1000).toFixed(1)} s: ”${String(r?.text || "").slice(0, 120)}”`); throw new Error("AI:n svarade inte med JSON"); }
    const out = JSON.parse(m[0]);
    ibLog(`AI (chat): svar på ${((performance.now() - t0) / 1000).toFixed(1)} s, ${m[0].length} tecken`);
    return out;
  } catch (e) {
    if (!/utan JSON/.test(String(e?.message))) ibLog(`AI (chat): FEL efter ${((performance.now() - t0) / 1000).toFixed(1)} s – ${e?.status ? "HTTP " + e.status + " " : ""}${String(e?.message || e).slice(0, 160)}`);
    throw e;
  }
}

// =====================================================================
//  Lagret som visas medan det arbetar
// =====================================================================
function ibStage(items) {
  const bg = el("div", "ib-run"), blobs = el("div", "ob-blobs"); blobs.innerHTML = "<i></i><i></i><i></i><i></i>";
  const card = el("div", "ib-run-card");
  card.setAttribute("role", "dialog"); card.setAttribute("aria-modal", "true"); card.setAttribute("aria-label", "Smart import");
  const top = el("div", "ib-run-top"), ttl = el("b", "", "Smart import"), x = el("button", "ib-run-x", "Avbryt"); x.type = "button";
  top.append(ttl, x);
  const stage = el("div", "ib-stage"), portal = ibPortalEl("ib-portal lg"), orbit = el("div", "ib-orbit"), burst = el("div", "ib-burst");
  // Materialet cirklar runt portalen och sugs in när det är läst
  const icons = items.slice(0, 10).map((it, i, arr) => {
    const o = el("span", "ib-orb");
    o.style.setProperty("--a", (360 / arr.length * i) + "deg");
    o.append(el("i", "", it.icon));
    orbit.append(o);
    return o;
  });
  stage.append(orbit, portal, burst);
  const count = el("div", "ib-count"), num = el("b", "", "0"); count.append(num, el("span", "", " kort hittills"));
  const status = el("div", "ib-status"), barW = el("div", "ib-bar"), barI = el("i"); barW.append(barI);
  const phases = el("div", "ib-phases");
  const PH = ["Läser", "Sorterar", "Kollar", "Klart"];
  PH.forEach(p => phases.append(el("span", "", p)));
  const det = el("ul", "ib-det");
  const rows = items.map(it => { const li = el("li"); li.append(el("span", "ib-det-ic", it.icon), el("span", "ib-det-l", it.label), el("span", "ib-det-s", "väntar")); det.append(li); return li; });
  const body = el("div", "ib-run-body");
  body.append(stage, count, status, barW, phases, det);
  const steps = typeof ibStepsEl === "function" ? ibStepsEl(0) : null;
  if (steps) { steps.classList.add("in-run"); ibStepsSet(steps, 0, { subs: [`${items.length} ${items.length === 1 ? "sak" : "saker"}`, "", ""] }); }
  card.append(top, ...(steps ? [steps] : []), body);
  bg.append(blobs, card);
  if (steps) setTimeout(() => ibStepsSet(steps, 1, { subs: [null, "Läser…"] }), animOn() ? 450 : 0);
  document.body.append(bg);
  document.body.classList.add("ib-running");
  requestAnimationFrame(() => bg.classList.add("show"));

  let shown = 0, target = 0, raf = 0, lastSpawn = 0, spawned = 0, pct = 0;
  const tick = () => {
    shown += (target - shown) * .15;
    if (Math.abs(target - shown) < .5) shown = target;
    num.textContent = Math.round(shown);
    if (shown !== target) raf = requestAnimationFrame(tick); else raf = 0;
  };
  const S = {
    bg, card, body, x, cancelled: false,
    text(t) {
      if (status.dataset.t === t) return;
      status.dataset.t = t;
      const old = status.querySelector("span:not(.out)");
      if (old) { old.classList.add("out"); setTimeout(() => old.remove(), 350); }
      const s = el("span", "", t); status.append(s);
    },
    pct(p) { pct = Math.max(pct, Math.min(100, p)); barI.style.width = pct + "%"; },
    phase(k) { [...phases.children].forEach((c, j) => { c.classList.toggle("on", j < k); c.classList.toggle("cur", j === k); }); if (steps && k < 3) ibStepsSet(steps, 1, { subs: [null, ["Läser…", "Sorterar…", "Kollar…"][k]] }); },
    // Nya kort: räknaren tickar och små kort flyger ut ur portalen
    found(n) {
      target += n;
      if (!raf) raf = requestAnimationFrame(tick);
      const now = performance.now();
      if (!animOn() || spawned > 60) return;
      for (let k = 0; k < Math.min(n, 4); k++) {
        if (now - lastSpawn < 90 && k) break;
        lastSpawn = now; spawned++;
        const c = el("i", "ib-pcard");
        const ang = (Math.random() * 140 + 20) * Math.PI / 180;
        c.style.setProperty("--x", Math.round(Math.cos(ang) * (110 + Math.random() * 40)) + "px");
        c.style.setProperty("--y", Math.round(Math.sin(ang) * 70 + 60) + "px");
        c.style.setProperty("--r", Math.round(Math.random() * 60 - 30) + "deg");
        c.style.animationDelay = (k * 70) + "ms";
        burst.append(c);
        setTimeout(() => c.remove(), 1300 + k * 70);
      }
    },
    item(i, state, msg) {
      const r = rows[i]; if (!r) return;
      r.className = state; r.querySelector(".ib-det-s").textContent = msg || "";
      const o = icons[i];
      if (o && (state === "done" || state === "warn")) { o.classList.add("in"); o.classList.toggle("warn", state === "warn"); playClass(portal, "ib-flash"); }
      if (o && state === "busy") o.classList.add("busy");
    },
    setCount(n) { target = n; if (!raf) raf = requestAnimationFrame(tick); },
    // Stegraden: 2 = klart, fail = det gick inte
    steps(k, fail = false, sub) { if (steps) ibStepsSet(steps, k, { fail, subs: sub != null ? [null, k === 1 ? sub : "Klart", k === 2 ? sub : null] : [] }); },
    // Frågeläge och slutläge: portalen krymper och flyttar upp
    mode(m) { card.classList.toggle("q", m === "q"); card.classList.toggle("done", m === "done"); },
    clear() { body.replaceChildren(); },
    // Tillbaka till arbetsvyn (portalen, räknaren och listan) efter en fråga mitt i
    restore() { card.classList.remove("q", "done"); body.replaceChildren(stage, count, status, barW, phases, det); },
    close() {
      bg.classList.remove("show"); bg.classList.add("hide");
      document.body.classList.remove("ib-running");
      setTimeout(() => bg.remove(), animOn() ? 420 : 0);
    }
  };
  x.onclick = async () => {
    if (S.finished) return S.close();
    const ok = await confirmDialog({ title: "Avbryta importen?", text: "Inget läggs till. Det du har i korgen finns kvar.", ok: "Avbryt importen", cancel: "Fortsätt", icon: "📥" });
    if (ok) { S.cancelled = true; S.close(); }
  };
  return S;
}

// =====================================================================
//  Läsa varje del. Ger { terms, expected, found, miss, guess }
// =====================================================================
function ibListLines(text) {
  return String(text).split(/\r?\n/).map(l => l.trim()).filter(l => l && !listIsHead(l));
}
// En text: appen väljer själv hur den ska läsas (1)
// Ett begripligt felmeddelande av ett tekniskt fel
function ibErrText(e) {
  const m = String(e?.message || e || "").trim();
  if (e?.code === "limit") return m;
  if (e?.status === 401 || /inte inloggad|fel lösenord/i.test(m)) return "du är utloggad från AI:n – logga in igen under ⚙";
  if (e?.status === 429 || /för många/i.test(m)) return "för många försök – vänta en stund";
  if (/failed to fetch|networkerror|load failed/i.test(m)) return "ingen kontakt med AI:n – kolla internet";
  if (/svarade inte i tid|timeout/i.test(m)) return "AI:n tog för lång tid på sig";
  if (/529|overloaded|överbelast/i.test(m)) return "AI:n är överbelastad just nu – försök igen om en stund";
  if (/tomt svar/i.test(m)) return "AI:n gav ett tomt svar";
  if (/not valid json|unexpected token|json/i.test(m)) return "AI:n gav ett konstigt svar";
  if (/^HTTP 5\d\d/.test(m)) return "AI:n har tekniska problem just nu";
  return m.slice(0, 80);
}
async function ibFromText(text, onFound, opts = {}) {
  try { return await ibFromTextAi(text, onFound, opts); }
  catch (e) {
    // AI:n svarade inte – läs texten utan AI i stället för att ge upp
    console.warn("AI-läsningen misslyckades, läser utan AI", e);
    const why = ibErrText(e);
    const lines = ibListLines(text).filter(l => l.length < 60);
    const t = !opts.prose && looksLikeWordList(text) && lines.length ? lines.map(l => isLanguage() ? { es: l, sv: "" } : { sv: l, es: "" }) : localExtract(text);
    if (!t.length) throw e;
    onFound(t.length);
    return { terms: t, expected: t.length, found: t.length, how: "local", aiFailed: true, miss: `kunde inte använda AI:n (${why}) – lästes utan AI` };
  }
}
// En eller två rader med avgränsare ("el burro – åsnan") är också en ordlista – inte löptext för AI:n
function ibSmallList(text) {
  const lines = String(text || "").split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  if (!lines.length || lines.length > 2 || lines.some(l => l.length > 120)) return null;
  const t = parseCardList(lines.concat(lines, lines).join("\n"));
  if (!t || t.length !== lines.length * 3 || t.rest?.length) return null;
  const out = t.slice(0, lines.length); out.rest = [];
  return out;
}
// Några få korta rader utan översättning ("hund", "katt") är också en ordlista, inte en löptext
function ibShortRows(text) {
  const l = ibListLines(text);
  return l.length >= 2 && l.every(x => x.length <= 45 && x.split(/\s+/).length <= 5 && !/[.!?]$/.test(x));
}
// Ordpar i en blandad text: båda sidorna korta
function ibPairRows(text) {
  const rows = ibListLines(text).filter(l => { const m = l.match(/^(.+?)(?:\s+[–—=-]\s+|\t+)(.+)$/); return m && [m[1], m[2]].every(x => x.trim() && x.length <= 40 && x.trim().split(/\s+/).length <= 5 && !/[.!?]$/.test(x.trim())); });
  const t = rows.length >= 3 ? parseCardList(rows.join("\n")) : rows.length ? ibSmallList(rows.join("\n")) : null;
  return t && t.length ? t.map(x => ({ es: x.es, sv: x.sv, note: null })) : null;
}
async function ibFromTextAi(text, onFound, opts = {}) {
  const list = opts.prose ? null : (parseCardList(text) || ibSmallList(text));
  if (list) {
    const terms = list.map(t => ({ es: t.es, sv: t.sv }));
    onFound(terms.length);
    const rest = (list.rest || []).filter(l => l.length > 1);
    let heads = [...(list.heads || [])];
    if (rest.length) {
      let t;
      try { if (!ibAiOk()) throw new Error("ingen AI"); t = await aiListAll(rest.join("\n"), null, text); }
      catch (e) { console.warn(e); const D = await listDicts(); t = rest.map(l => listRowCard(l, cfg(), D)); }   // utan AI blir raderna kort som de står
      terms.push(...t); heads.push(...(t.heads || [])); onFound(t.length);
      if (t.again) ibLog(`${t.again} rader saknades i AI:ns svar och frågades igen${t.raw ? `, ${t.raw} blev kort som de står` : ""}`);
    }
    return { terms, expected: terms.length, found: terms.length, miss: null, heads, how: "list" };
  }
  const rowList = !opts.prose && (looksLikeWordList(text) || ibShortRows(text));
  if (!ibAiOk()) {
    const D = rowList ? await listDicts() : null, t = rowList ? ibListLines(text).map(l => listRowCard(l, cfg(), D)) : localExtract(text);   // en ordlista: alla rader blir kort även utan AI
    onFound(t.length);
    return { terms: t, expected: t.length, found: t.length, how: "local" };
  }
  if (rowList) {
    const rows = ibListLines(text), t = await aiListAll(rows.join("\n"));
    onFound(t.length);
    if (t.again) ibLog(`${t.again} rader saknades i AI:ns svar och frågades igen${t.raw ? `, ${t.raw} blev kort som de står` : ""}`);
    return { terms: t, expected: t.length, found: t.length, miss: null, heads: [...String(text).split(/\r?\n/).map(l => l.trim()).filter(l => l && listIsHead(l)), ...t.heads], how: "lines" };
  }
  // Löptext: delas i bitar, AI:n plockar ut orden i varje bit
  const parts = splitForExtract(text), out = new Array(parts.length);
  let failed = 0, why = "";
  await ibPool(parts.map((p, k) => async () => {
    try {
      out[k] = await aiExtract(p);
      if (!out[k].length && p.split(/\s+/).length >= 15) throw new Error("tomt svar");
    }
    catch (e) { console.warn(e); why = why || ibErrText(e); out[k] = localExtract(p); failed++; }   // AI:n svarade inte: plocka orden utan AI
    onFound(out[k].length);
  }), 3);
  // Glosor mitt i en text ("el puente – bron") tas alltid med, även om AI:n inte valde dem
  const pairs = opts.prose ? null : ibPairRows(text), terms = out.flat();
  if (pairs) { const add = pairs.filter(p => !terms.some(t => ibNorm(t.es) === ibNorm(p.es) && ibNorm(t.sv, "sv") === ibNorm(p.sv, "sv"))); terms.unshift(...add); onFound(add.length); }
  return { terms, expected: terms.length, found: terms.length, aiFailed: failed > 0, miss: failed ? `kunde inte använda AI:n${why ? ` (${why})` : ""} – ${failed === parts.length ? "texten" : `${failed} av ${parts.length} delar`} lästes utan AI` : null, how: "prose" };
}
// Foto eller PDF: läs av, räkna, leta upp det som saknas – och läs sedan texten
async function ibFromScan(it, onFound, onStep) {
  const ai = aiConfig(), x = it.data.it;
  // PDF med riktig text: läs den direkt i appen (exakt, snabbt, ingen AI behövs)
  if (x.kind === "pdf") {
    onStep?.("Läser texten i PDF:en…");
    const t = await photoLocalPdf(x);
    if (t) {
      // En presentation som PDF: punktlistor läses som text (inte en rad = ett kort), om det inte är en ordlista
      let prose = false;
      if (it.src === "pres") { const l = parseCardList(t), n = ibListLines(t).length; prose = !(l && l.length >= n * .6); }
      const res = await ibFromText(t, onFound, { prose }); res.text = t; return res;
    }
    if (!ibAiOk()) throw new Error("PDF:en är inskannad – att läsa den behöver AI:n");
  }
  const r = await fetchJson(ai.url.replace(/\/+$/, ""), { method: "POST", headers: aiHeaders(ai),
    body: JSON.stringify({ mode: "ocr", images: x.kind === "img" ? [x.data] : [], pdfs: x.kind === "pdf" ? [x.data] : [], job: aiJob("import"), cfg: aiCfgPayload() }) }, x.kind === "pdf" ? 420000 : 150000);
  let text = String(r.text || "").trim();
  const count = Number.isFinite(r.count) && r.count > 0 ? r.count : null;
  if (!text) return { terms: [], expected: count || 10, found: 0, miss: "ingen text hittades" };
  // Finns det en ordlista jämför AI:n alltid bilden med det som lästes av, även om antalet verkar stämma
  const short = phPairs(text) < (count || 0); let checked = false;
  if (count || phPairs(text) || looksLikeWordList(text)) {
    onStep?.("Letar efter ord som saknas…");
    try {
      const add = await phMissing({ it: x, text, count: count || 0 }, !short); checked = true;
      if (add.length) text += "\n" + add.join("\n");
      ibLog(`Kontroll mot bilden: ${add.length ? `${add.length} ord saknades och lades till` : "inget saknades"}`);
    } catch (e) { console.warn(e); ibLog("Kontroll mot bilden: gick inte att göra"); }
  }
  const res = await ibFromText(text, onFound);
  res.text = text;
  if (count && !checked) {   // utan kontrollen: jämför med hur många AI:n räknade till
    res.expected = count;
    res.found = Math.min(res.terms.length, count);
    const lost = count - res.found;
    res.miss = lost > 0 ? `${lost} av ${count} ${lost === 1 ? "begrepp" : "begrepp"} hittades inte` : null;
  }
  if (r.cut) res.miss = (res.miss ? res.miss + ", " : "") + "klipptes av på slutet (för lång)";
  return res;
}
async function ibFromBook(d, onFound) {
  const lang = isLanguage(), batch = lang ? 40 : 20, words = [];
  let known = null, theme = "";
  for (let round = 0; round < Math.ceil(d.n / batch) && words.length < d.n; round++) {
    const got = await bkAsk({ ...d, n: Math.min(batch, d.n - words.length), exclude: [...words.map(w => lang ? w.es : w.sv), ...cards.slice(0, 60).map(c => lang ? c.es : c.sv)].filter(Boolean) });
    if (known === null) { known = got.known; theme = got.theme; }
    const add = got.words.filter(w => !words.some(x => sameText(x.es, w.es) || sameText(x.sv, w.sv)));
    words.push(...add); onFound(add.length);
    if (!add.length) break;
  }
  if (d.book) bkRemember(d.book);
  return { terms: words, expected: d.n, found: Math.min(words.length, d.n), miss: words.length < d.n ? `AI:n hittade ${words.length} av ${d.n}` : null, known, theme, guess: true };
}
async function ibReadItem(it, onFound, onStep) {
  switch (it.kind) {
    case "img": case "pdf": return ibFromScan(it, onFound, onStep);
    case "text": { const r = await ibFromText(it.data.text, onFound, { prose: !!it.data.prose }); r.text = it.data.text; return r; }
    case "book": return ibFromBook(it.data, onFound);
    case "top": {
      const l = await topLoad(cfg().lang), pick = ibTopPick(l, it.data.n);
      onFound(pick.length);
      return { terms: pick.map(w => ({ es: w.w, sv: w.sv, top: w.n, noArt: true })), expected: pick.length, found: pick.length };
    }
    case "deck": onFound(it.data.words.length); return { terms: it.data.words.map(([es, sv]) => ({ es, sv })), expected: it.data.words.length, found: it.data.words.length };
    case "pairs": onFound(it.data.pairs.length); return { terms: it.data.pairs.map(p => ({ ...p })), expected: it.data.pairs.length, found: it.data.pairs.length };
    case "link": {
      // Workern hämtar länken: text läses som inklistrad text, en fil (PDF, PowerPoint …) som om du valt den själv
      onStep?.("Hämtar länken…");
      const r = await ibFetchLink(it.data.url);
      if (r?.kind === "text") {
        const res = await ibFromText(String(r.text || ""), onFound);
        res.text = r.text; res.title = r.title;
        return res;
      }
      if (r?.kind === "file" && r.b64) {
        const bin = atob(r.b64), bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        const sub = await ibReadFile(new File([bytes], r.name || "fil", { type: r.mime || "" }));
        onStep?.(`Läser ${sub.label}…`);
        return ibReadItem(sub, onFound, onStep);
      }
      throw new Error("Hittade inget att läsa på länken");
    }
  }
  return { terms: [], expected: 0, found: 0 };
}

// =====================================================================
//  Tyst kontroll (2) + artiklar och verbtips (5) – flera kort per anrop
// =====================================================================
async function ibQualityBatch(rows, c) {
  const lang = isLanguage(c), L = lang ? langInfo(c).name.toLowerCase() : "";
  const art = lang && IB_ART_EX[c.lang];
  if (lang) {
    const input = rows.map((t, i) => ({ i, es: t.es || "", sv: t.sv || "", ...(t.noArt ? { art: false } : {}) }));
    const prompt = `Du kontrollerar nya glosor (${L} ↔ svenska) åt en svensk gymnasieelev. Varje rad har "i", "es" (${L}) och "sv" (svenska). Ett fält kan vara tomt.
Gör så här, noggrant:
1. Fyll i ett tomt fält med den vanligaste betydelsen.
2. Rätta tydliga stavfel och saknade accenter eller specialtecken i båda fälten.
${art ? `3. Substantiv på ${L} utan artikel: lägg till bestämd artikel (${art[0]}) och skriv svenskan i bestämd form så att paret motsvarar varandra, t.ex. ${art[1]}. Hoppa över rader med "art": false, ord som redan har artikel, verb, adjektiv och fraser.` : "3. (Inga artiklar behövs.)"}
4. Ändra INTE betydelsen. Verkar en översättning fel eller missvisande: ge förslag i "esFix" eller "svFix" och förklara kort i "note" (max 12 ord) – ändra den inte själv i "set".
5. Oregelbundna verb: skriv ett kort tips i "tip" (max 8 ord, t.ex. "oregelbundet: tengo, tienes").
Svara BARA med JSON, ingen annan text. Ta bara med rader som ska ändras eller behöver något:
{"set":[{"i":0,"es":"...","sv":"..."}],"warn":[{"i":0,"esFix":null,"svFix":null,"note":"..."}],"tip":[{"i":0,"tip":"..."}]}
Raderna:
${JSON.stringify(input)}`;
    return ibChatJson(prompt, 90000, true);
  }
  const input = rows.map((t, i) => ({ i, begrepp: t.sv || "", forklaring: t.es || "" }));
  const prompt = `Du kontrollerar nya begreppskort i ämnet ${c.name} åt en svensk gymnasieelev. Varje rad har "i", "begrepp" och "forklaring". Ett fält kan vara tomt.
1. Saknas förklaring: skriv en kort, korrekt förklaring på svenska (max 25 ord) som inte innehåller begreppet självt.
2. Saknas begrepp: skriv begreppet som förklaringen beskriver.
3. Rätta tydliga stavfel i begreppet.
4. Är en förklaring fel eller missvisande: ge en bättre i "forklaringFix" och säg kort vad som var fel i "note" (max 12 ord) – ändra den inte själv.
Svara BARA med JSON, ingen annan text. Ta bara med rader som ska ändras eller behöver något:
{"set":[{"i":0,"begrepp":"...","forklaring":"..."}],"warn":[{"i":0,"forklaringFix":"...","note":"..."}]}
Raderna:
${JSON.stringify(input)}`;
  const r = await ibChatJson(prompt);
  return {
    set: (Array.isArray(r?.set) ? r.set : []).filter(x => x && typeof x === "object").map(x => ({ i: x.i, sv: x.begrepp, es: x.forklaring })),
    warn: (Array.isArray(r?.warn) ? r.warn : []).filter(x => x && typeof x === "object").map(x => ({ i: x.i, esFix: x.forklaringFix || null, svFix: null, note: x.note })),
    tip: []
  };
}
// Är new ett annat ord än old (inte bara en rättad stavning, en artikel eller en annan form)?
function ibOther(old, now, side = "es") {
  const a = ibNorm(old, side), b = ibNorm(now, side);
  if (!a || !b || a.includes(b) || b.includes(a) || a.slice(0, 4) === b.slice(0, 4)) return false;
  return ibLev(a, b) > Math.max(2, Math.floor(Math.max(a.length, b.length) * .4));
}
async function ibQuality(terms, S, stats, from, span) {
  const c = cfg(), lang = isLanguage(c);
  if (!ibAiOk()) {
    // Utan AI: fyll bara i sidor som saknas (gratisöversättning för språk)
    if (lang && terms.some(t => !t.sv || !t.es)) { S.text("Översätter ord som saknar översättning…"); await translateTerms(terms); }
    terms.forEach(t => { t.check = (!t.sv || !t.es) ? { status: "warn", note: "Översättning saknas – skriv in den själv." } : { status: "unchecked" }; });
    return;
  }
  // Ord ur de 1000 vanligaste och ordbanken är redan rätta: de behöver ingen AI
  if (lang) {
    await Promise.all([kwLoad(c.lang), ordbLoad(c.lang)]);
    for (const t of terms) {
      if (!t.sv !== !t.es) {   // en sida saknas. Substantiv får AI:n fylla i, för de ska ha artikel
        const o = await ordbFill(t.sv, t.es, c.lang);
        if (o && o.w.c && (t.noArt || kwNoArt(o.w))) { t.sv = o.sv; t.es = o.es; stats.filled++; }
      }
      const w = t.top ? { w: t.es, sv: t.sv } : kwMatch(t.es, t.sv, c.lang) || ordbMatch(t.es, t.sv, c.lang);
      if (!w || !(t.top || t.noArt || !IB_ART_EX[c.lang] || kwNoArt(w) || (c.lang === "es" && /^(el|la|los|las)\s/i.test(t.es)))) continue;
      t.check = { status: "ok", byAi: false };
      const tip = !t.top && kwTip(w, c.lang); if (tip) { t.tip = tip; stats.tips++; }
    }
  }
  const need = terms.filter(t => !t.check);
  if (!need.length) { S.pct(from + span); return; }
  const todo = need.slice(0, IB_MAX.quality), size = lang ? 25 : 12, batches = [];
  for (let i = 0; i < todo.length; i += size) batches.push(todo.slice(i, i + size));
  let done = 0;
  const clip = v => typeof v === "string" ? v.trim().slice(0, 300) : "";   // bara text – aldrig null eller siffror från ett konstigt svar
  await ibPool(batches.map(rows => async () => {
    if (S.cancelled) return;
    let r = null;
    try { r = await ibQualityBatch(rows, c); } catch (e) { console.warn("Kontrollen", e); }
    // AI:ns svar kan vara konstigt: ta bara rader som ser rätt ut
    const ok = v => Array.isArray(v) ? v.filter(x => x && typeof x === "object" && Number.isInteger(x.i) && x.i >= 0 && x.i < rows.length) : [];
    if (r && typeof r === "object") {
      for (const s of ok(r.set)) {
        const t = rows[s.i]; if (!t) continue;
        let es = clip(s.es), sv = clip(s.sv);
        const oldEs = t.es, oldSv = t.sv;
        // Ett helt annat ord är ingen rättning (AI:n tog fel rad). Då behålls det som stod.
        if (ibOther(oldEs, es) && (lang || oldSv) || ibOther(oldSv, sv, "sv")) { ibLog(`Rättningen "${oldEs || oldSv}" → "${es || sv}" stoppades`); continue; }
        if (es) t.es = es; if (sv) t.sv = sv;
        if (es && oldEs && es !== oldEs) { if (ibNorm(es) === ibNorm(oldEs) && es.length > oldEs.length) stats.articles++; else stats.fixed++; }
        else if (sv && oldSv && sv !== oldSv && !(es && es !== oldEs)) stats.fixed++;
        if ((!oldEs && es) || (!oldSv && sv)) stats.filled++;
      }
      for (const w of ok(r.warn)) {
        const t = rows[w.i]; if (!t) continue;
        const esFix = w.esFix && !sameText(w.esFix, t.es) ? clip(w.esFix) : null, svFix = w.svFix && !sameText(w.svFix, t.sv) ? clip(w.svFix) : null;
        if (esFix || svFix || w.note) { t.check = { status: "warn", byAi: true, esFix, svFix, note: w.note ? clip(w.note).slice(0, 140) : null }; stats.warn++; }
      }
      for (const p of ok(r.tip)) { const t = rows[p.i]; if (t && p.tip) { t.tip = clip(p.tip).slice(0, 60); stats.tips++; } }
      rows.forEach(t => { if (!t.check) t.check = (t.sv && t.es) ? { status: "ok", byAi: true } : { status: "warn", byAi: true, note: "Kunde inte fylla i den andra sidan – skriv in den själv." }; });
    } else rows.forEach(t => { if (!t.check) t.check = { status: "unchecked" }; });
    done++;
    S.pct(from + span * done / batches.length);
    S.text(`Kollar korten… ${Math.min(todo.length, done * size)} av ${todo.length}`);
  }), 3);
  need.slice(IB_MAX.quality).forEach(t => { if (!t.check) t.check = { status: "unchecked" }; });
}

// =====================================================================
//  Frågorna – en i taget
// =====================================================================
function ibAsk(S, { say, title, sub, options, extra, pre, mood = "think", same }) {
  return new Promise(resolve => {
    S.clear(); S.mode("q");
    const q = el("div", "ib-q");
    if (typeof obSay === "function") q.append(obSay(say, mood));
    q.append(el("h2", "ib-q-h", title));
    if (sub) q.append(sub);
    if (pre) q.append(pre);
    const opts = el("div", "ib-q-opts");
    let sameCb = null;
    options.forEach((o, i) => {
      const b = el("button", "ob-opt ib-q-opt"); b.type = "button"; b.style.setProperty("--i", i);
      const m = String(o.label).match(/^(\S+)\s(.*)$/);
      b.append(el("span", "ob-opt-ic", m ? m[1] : "•"));
      const tx = el("span", "ob-opt-tx"); tx.append(document.createTextNode(m ? m[2] : o.label));
      if (o.sub) tx.append(el("small", "ib-q-sub", o.sub));
      b.append(tx);
      b.onclick = () => {
        b.classList.add("on"); sfx("select");
        opts.querySelectorAll("button").forEach(x => x.disabled = true);
        setTimeout(() => resolve({ value: o.value, same: !!sameCb?.checked }), animOn() ? 380 : 0);
      };
      opts.append(b);
    });
    q.append(opts);
    if (extra) q.append(extra);
    if (same) {
      const lab = el("label", "ib-same"); sameCb = el("input"); sameCb.type = "checkbox";
      lab.append(sameCb, el("span", "", same));
      q.append(lab);
    }
    S.body.append(q);
  });
}

// Vilken kortlek? Skapa en ny (namnet är ifyllt) eller tryck på en du har. Svarar med namnet, eller null = tillbaka.
function ibAskDeck(S, decks, guess) {
  return new Promise(resolve => {
    S.clear(); S.mode("q");
    const q = el("div", "ib-q ib-dk"), done = v => { sfx("select"); resolve(v); };
    q.append(el("h2", "ib-q-h", "Vilken kortlek?"));
    const f = el("form", "ib-dk-new"), id = "ibDkName", lab = el("label", "ib-dk-h", "Skapa en ny"), row = el("div", "ib-dk-row"), inp = el("input", "ib-in"), go = el("button", "ib-btn primary", "Skapa"), note = el("small", "ib-dk-note");
    lab.htmlFor = id; inp.id = id; inp.value = guess; inp.maxLength = 60; inp.autocomplete = "off"; go.type = "submit"; note.setAttribute("aria-live", "polite");
    const same = () => decks.find(d => sameText(d.name, inp.value.trim()));
    inp.oninput = () => { const ex = same(); go.textContent = ex ? "Lägg till" : "Skapa"; note.textContent = ex ? "Du har redan en med det namnet. Korten läggs till där." : ""; };
    f.onsubmit = e => { e.preventDefault(); const v = inp.value.trim(); if (!v) { inp.focus(); playClass(inp, "shake"); return; } done(same()?.name || v); };
    row.append(inp, go); f.append(lab, row, note); q.append(f); inp.oninput();
    if (decks.length) {
      const all = decks.slice().reverse(), list = el("div", "ib-dk-list"), item = d => { const b = el("button", "ib-dk-item", d.name); b.type = "button"; b.onclick = () => done(d.name); return b; };
      list.append(...all.slice(0, 5).map(item));
      if (all.length > 5) { const more = el("button", "ib-dk-more", `Visa ${all.length - 5} till`); more.type = "button"; more.onclick = () => { const rest = all.slice(5).map(item); more.replaceWith(...rest); rest[0].focus(); }; list.append(more); }
      q.append(el("p", "ib-dk-h", "Eller lägg till i en du har"), list);
    }
    const back = el("button", "ib-dk-back", "Tillbaka"); back.type = "button"; back.onclick = () => done(null);
    q.append(back);
    S.body.append(q);
  });
}

// Kort som liknar något du redan har: EN fråga med tre val – valet gäller alla
async function ibAskNear(S, near, lang) {
  const n = near.length;
  const sub = el("div", "ib-near-ex");
  const pair = (a, b) => { const p = el("span", "ib-pair"); p.append(el("b", "", a || "–"), el("span", "", " – " + (b || "–"))); return p; };
  near.slice(0, 3).forEach((x, i) => {
    const r = el("div", "ib-near-mini"); r.style.setProperty("--i", i);
    const o = el("span", "old"); o.append(pair(lang ? x.ex.es : x.ex.sv, lang ? x.ex.sv : x.ex.es));
    const w = el("span", "new"); w.append(pair(lang ? x.t.es : x.t.sv, lang ? x.t.sv : x.t.es));
    r.append(o, el("i", "", "→"), w);
    sub.append(r);
  });
  if (n > 3) sub.append(el("small", "ib-near-more", `+ ${n - 3} till`));
  const ans = await ibAsk(S, { say: n === 1 ? "Ett ord liknar ett kort du redan har." : `${n} ord liknar kort du redan har.`,
    title: n === 1 ? "Vad vill du göra med det?" : "Vad vill du göra med dem?", sub,
    options: [
      { label: "✨ Behåll båda", value: "both", sub: n === 1 ? "Det gamla kortet och det nya" : "Både dina gamla kort och de nya" },
      { label: "🔄 Byt till de nya", value: "replace", sub: "Dina gamla kort uppdateras" },
      { label: "↩️ Behåll mina gamla", value: "skip", sub: "De nya hoppas över" }
    ] });
  near.forEach(x => { x.choice = ans.value; });
}

// =====================================================================
//  Fel språk? (6) – en engelsk ordlista i Spanska-konfigen, eller spanska glosor i ett ämne.
//  Orden jämförs med topp 1000-listorna (och vanliga småord) för varje språk. En rad räknas
//  bara om den har ord som finns i ett annat språk men INTE i konfigens språk – då blir det
//  sällan fel (spanska och portugisiska delar många ord, och då frågar appen hellre inte alls).
// =====================================================================
const IB_LANG_FN = {
  es: "el la los las lo un una unos unas de del al y o que en por para con sin es son está están muy más pero como su sus mi mis tu tus se le les me te nos yo él ella",
  en: "the an to and or of in on at for with is are was were be it this that these those my your his her our their not do does did have has you he she we they",
  de: "der die das den dem des ein eine einen einem einer und oder ist sind war nicht zu mit von für auf im in sich ich du er sie wir ihr es",
  fr: "le la les un une des du de et ou est sont pas ne avec pour dans sur au aux je tu il elle nous vous ils elles ce cette",
  it: "il lo la gli le un uno una di del della dei delle che non per con in su mi ti si ci sono io lui lei noi voi loro",
  pt: "os as um uma uns umas de do da dos das ou é são não para com em no na nos nas que eu você ele ela nós",
  sv: "och att det som en ett är på för med av till den har de inte om var jag du han hon vi ni man kan ska så men eller när från ut upp sig sin sitt sina vara ha bli blir blev får ger tar går kommer gör finns mycket många alla andra också bara efter under över mellan hos utan vid mot här där nu då sedan redan alltid aldrig kanske eftersom därför vilket vilka vad hur varför vem när detta dessa sådan själv både varje något några ingen inget inga hela sätt del tid år dag företag pengar"
};
const IB_LANG_DICT = { p: null };
function ibTok(s) { return String(s || "").toLowerCase().normalize("NFC").split(/[^\p{L}]+/u).filter(t => t.length >= 2); }
// Ordlistorna per språk (laddas en gång, ligger i appens cache – fungerar offline)
function ibLangDicts() {
  if (IB_LANG_DICT.p) return IB_LANG_DICT.p;
  IB_LANG_DICT.p = (async () => {
    if (typeof topLoad !== "function" || typeof TOP_LANGS === "undefined") return null;
    const out = {}, sv = new Set(ibTok(IB_LANG_FN.sv));
    await Promise.all(TOP_LANGS.map(async l => {
      try {
        const list = await topLoad(l), set = new Set();
        const add = w => ibTok(w).forEach(t => { set.add(t); set.add(stripAccents(t)); });
        list.forEach(w => { add(w.w); ibTok(w.sv).forEach(t => sv.add(t)); });
        add(IB_LANG_FN[l] || "");
        out[l] = set;
      } catch (e) { console.warn("Språklistan", l, e); }
    }));
    if (Object.keys(out).length < 2) return null;
    // Större svensk lista: vanliga ord + ord från gymnasieämnena (ekonomi, juridik, samhälle, historia, NO, matte …)
    try {
      const r = await fetch("top1000/sv-extra.txt");
      if (r.ok) (await r.text()).split("\n").forEach(l => { if (!l.startsWith("#")) ibTok(l).forEach(t => sv.add(t)); });
    } catch (e) { console.warn("Svenska ordlistan", e); }
    // Böjningar (kostnad → kostnaden, kostnader, kostnaderna …). Bara ord på minst 4 bokstäver,
    // så att korta ord inte råkar bli lika med ord på andra språk.
    const SV_END = ["en", "et", "er", "ar", "or", "na", "erna", "arna", "orna", "n", "t", "s", "a", "ade", "de", "ens", "ets", "ns", "ts", "ers", "ars"];
    const other = Object.values(out);
    for (const w of [...sv]) if (w.length >= 4) for (const e of SV_END) { const f = w + e; if (!other.some(set => set.has(f))) sv.add(f); }
    out.sv = sv;
    return out;
  })().catch(() => null);
  return IB_LANG_DICT.p;
}
// Vilket språk är texterna på, om det inte är base? Ger { lang, n, of } eller null (= ser ut att stämma / vet inte)
function ibLangGuess(texts, dicts, base) {
  if (!dicts || !dicts[base]) return null;
  const langs = Object.keys(dicts).filter(l => l !== base), excl = {};
  langs.forEach(l => { excl[l] = 0; });
  let n = 0, baseOnly = 0;
  for (const s of texts) {
    const T = ibTok(s);
    if (!T.length) continue;
    const hb = T.some(t => dicts[base].has(t));
    const hits = langs.filter(l => T.some(t => dicts[l].has(t)));
    if (!hb && !hits.length) continue;   // inga kända ord alls – säger inget
    n++;
    if (hb && !hits.length) baseOnly++;
    if (!hb) hits.forEach(l => excl[l]++);
  }
  if (n < 5) return null;
  const best = langs.slice().sort((a, b) => excl[b] - excl[a])[0];
  if (excl[best] >= Math.max(4, n * .5) && baseOnly <= n * .15) return { lang: best, n: excl[best], of: n };
  return null;
}
// Ett språk för en läst del: målspråkssidan för språk, båda sidor för ämnen
function ibItemLang(terms, c, dicts) {
  if (!dicts || terms.length < 5) return null;
  if (isLanguage(c)) return ibLangGuess(terms.map(t => t.es), dicts, c.lang);
  return ibLangGuess(terms.map(t => t.sv), dicts, "sv") || ibLangGuess(terms.map(t => t.es), dicts, "sv");
}
const ibLangName = l => l === "sv" ? "svenska" : (LANGS[l]?.name || l).toLowerCase();
// Byt konfig mitt i importen – Smart import öppnas i den nya konfigen bakom importfönstret
function ibSwitchTo(id) {
  activeId = id; save("app.active", id);
  loadConfigData(); loadStats(); applyConfigUI();
  try { showInbox(true); } catch (e) { console.warn(e); }
  setTimeout(() => { try { processQueue(); } catch { /* ok */ } }, 1500);
}
// Flytta delar till en annan konfigs korg (de väntar där tills du byter konfig)
async function ibKorgMove(cid, moved) {
  const rec = (await ibDbReq("readonly", st => st.get("korg|" + cid))) || { items: [], write: [], n: 0, uid: 0 };
  let uid = Math.max(Number(rec.uid) || 0, ...(rec.items || []).map(x => Number(x.id) || 0));
  const add = moved.map(it => { const x = { ...it, id: ++uid }; delete x.fail; return x; });
  await ibDbReq("readwrite", st => {
    add.forEach(it => { if (ibHasBlob(it)) st.put(it.data.it.data, ibBlobKey(cid, it.id)); });
    const light = add.map(it => ibHasBlob(it) ? { ...it, blob: true, data: { ...it.data, it: { ...it.data.it, data: null } } } : it);
    st.put({ ...rec, items: [...(rec.items || []), ...light], uid, at: Date.now() }, "korg|" + cid);
  });
}
// Frågan när materialet verkar vara på fel språk. Ger { switched, drop: [index], cancel }
async function ibLangCheck(S, items, reads, dictP) {
  const c = cfg(), dicts = await dictP;
  if (!dicts) return null;
  const guesses = items.map((it, i) => ibItemLang(reads[i]?.terms || [], c, dicts));
  const flagged = guesses.map((g, i) => g ? i : -1).filter(i => i >= 0);
  if (!flagged.length) return null;
  // Samma språk på alla som flaggades (annars frågar vi inte – det blir för krångligt)
  const L = guesses[flagged[0]].lang;
  if (flagged.some(i => guesses[i].lang !== L)) return null;
  const readable = items.map((it, i) => (reads[i]?.terms || []).length ? i : -1).filter(i => i >= 0);
  const all = readable.every(i => flagged.includes(i));
  const here = isLanguage(c) ? ibLangName(c.lang) : c.name;
  const what = all ? (items.length === 1 ? "Det här" : "Allt du lagt in") : flagged.length === 1 ? `”${items[flagged[0]].label}”` : `${flagged.length} av delarna`;
  const target = L === "sv" ? null : configs.find(x => isLanguage(x) && x.lang === L);
  const subjects = L === "sv" ? configs.filter(x => !isLanguage(x) && x.id !== c.id).slice(0, 3) : [];
  const flag = L !== "sv" ? ({ es: "🇪🇸", en: "🇬🇧", de: "🇩🇪", fr: "🇫🇷", it: "🇮🇹", pt: "🇵🇹" }[L] || "🌍") : "📚";
  const say = L === "sv" ? `${what} ser ut som svenska begrepp – inte ${here}.` : `${what} ser ut att vara på ${ibLangName(L)} – inte ${here}.`;
  const options = [];
  if (all) {
    if (target) options.push({ label: `${flag} Byt till ${target.name}`, value: "switch:" + target.id, sub: `Korten hamnar i ${target.name}` });
    else if (L !== "sv") options.push({ label: `➕ Skapa ${LANGS[L].name} i appen`, value: "create", sub: `Korten hamnar där i stället` });
    subjects.forEach(x => options.push({ label: `📚 Byt till ${x.name}`, value: "switch:" + x.id, sub: "Korten hamnar i det ämnet" }));
    options.push({ label: `↪️ Fortsätt i ${c.name} ändå`, value: "keep", sub: "Det blir kort här som vanligt" });
    options.push({ label: "✋ Avbryt", value: "cancel", sub: "Inget läggs till – korgen finns kvar" });
  } else {
    if (target) options.push({ label: `${flag} Lägg ${flagged.length === 1 ? "den" : "dem"} i ${target.name}-korgen`, value: "move:" + target.id, sub: `Resten blir kort här. ${flagged.length === 1 ? "Den väntar" : "De väntar"} i korgen när du byter till ${target.name}` });
    else if (L !== "sv") options.push({ label: `➕ Skapa ${LANGS[L].name} i appen`, value: "createmove", sub: `${flagged.length === 1 ? "Den läggs" : "De läggs"} i korgen där – resten blir kort här` });
    subjects.forEach(x => options.push({ label: `📚 Lägg ${flagged.length === 1 ? "den" : "dem"} i ${x.name}-korgen`, value: "move:" + x.id, sub: "Resten blir kort här" }));
    options.push({ label: "⏭️ Hoppa över " + (flagged.length === 1 ? "den" : "dem"), value: "drop", sub: `${flagged.length === 1 ? "Den blir" : "De blir"} inga kort – resten blir kort som vanligt` });
    options.push({ label: "↪️ Ta med allt ändå", value: "keep", sub: `Allt blir kort i ${c.name}` });
  }
  const sub = el("div", "ib-lang-ex");
  const ex = flagged.flatMap(i => (reads[i]?.terms || []).slice(0, 4)).slice(0, 4);
  ex.forEach((t, k) => { const r = el("span", "ib-lang-w"); r.style.setProperty("--i", k); r.append(el("b", "", (isLanguage(c) ? t.es : t.sv) || "–"), document.createTextNode(" – " + ((isLanguage(c) ? t.sv : t.es) || "–"))); sub.append(r); });
  const ans = await ibAsk(S, { say, title: all ? "Vill du byta språk eller ämne?" : `Vad vill du göra med ${flagged.length === 1 ? "den" : "dem"}?`, sub, options });
  const v = String(ans.value);
  if (v === "keep") return { asked: true };
  if (v === "cancel") return { cancel: true };
  const runIds = new Set(items.map(it => it.id));
  // Ny konfig för språket (som om du skapat den i ☰-menyn)
  const createCfg = () => {
    const n = LANGS[L].name, slug = n.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 20);
    const nc = { id: slug + "-" + Math.random().toString(36).slice(2, 6), name: n, icon: flag, type: "language", lang: L };
    configs.push(nc); saveConfigs();
    toast(`${nc.icon} ${nc.name} skapad`);
    return nc;
  };
  if (v === "drop") return { asked: true, drop: flagged };
  if (v.startsWith("move:") || v === "createmove") {
    const dest = v === "createmove" ? createCfg() : configs.find(x => x.id === v.slice(5));
    if (!dest) return { asked: true };
    const moved = flagged.map(i => items[i]);
    try { await ibKorgMove(dest.id, moved); } catch (e) { console.warn(e); toast("⚠ Det gick inte att flytta – de blir kort här i stället"); return { asked: true }; }
    return { asked: true, drop: flagged, moved: dest, n: moved.length };
  }
  // Byt konfig och fortsätt importen där
  const dest = v === "create" ? createCfg() : configs.find(x => x.id === v.slice(7));
  if (!dest) return { asked: true };
  // Delarna lämnar den här korgen (Skriv själv: markeras som gjorda)
  IB_WRITE.log.forEach(e => { if (e.status === "sent" && runIds.has(e.itemId)) e.status = "done"; });
  IB.items = IB.items.filter(it => !runIds.has(it.id));
  ibKorgSave(true);
  ibSwitchTo(dest.id);
  await ibKorgLoad();
  // Sidorna lästes för den förra konfigen – vänd paren om det behövs
  const terms = reads.flatMap(r => r?.terms || []);
  if (isLanguage(dest) && dicts[dest.lang]) {
    const inL = T => T.some(x => dicts[dest.lang].has(x)), inSv = T => T.some(x => dicts.sv.has(x));
    terms.forEach(t => { const a = ibTok(t.sv), b = ibTok(t.es); if (inL(a) && !inSv(a) && inSv(b) && !inL(b)) [t.sv, t.es] = [t.es, t.sv]; });
  } else if (!isLanguage(dest)) {
    // Ämne: begreppet är oftast den kortare sidan
    const avg = k => terms.reduce((n, t) => n + String(t[k] || "").length, 0) / Math.max(1, terms.length);
    if (avg("sv") > avg("es")) terms.forEach(t => { [t.sv, t.es] = [t.es, t.sv]; });
  }
  return { asked: true, switched: dest };
}

// =====================================================================
//  Huvudflödet
// =====================================================================
// Om något oväntat går fel visas felet – i stället för att allt bara stängs
let ibBusy = false;   // en import i taget (t.ex. vid dubbelklick på Skicka)
// only: gör bara kort av de här (offline: det som går utan nät) – resten ligger kvar i korgen
async function ibRun(only) {
  if (ibBusy || document.querySelector(".ib-run:not(.hide)")) return;
  ibBusy = true;
  let S = null;
  try { await ibKorgLoad(); } catch { /* korgen i minnet räcker */ }
  // Låset släpps när fönstret finns – sedan är det fönstret som stoppar en andra import
  try { await ibRunInner(st => { S = st; ibBusy = false; }, only); }
  catch (e) {
    console.error("Smart import", e);
    ibLog(`KRASCH: ${String(e?.stack || e?.message || e).slice(0, 400)}`);
    if (S && !S.cancelled) {
      S.clear(); S.mode("done"); S.finished = true; S.steps(1, true, "Gick inte");
      const d = el("div", "ib-done");
      d.append(el("div", "ib-fail-ic", "🤔"), el("h2", "", "Något gick fel"), el("p", "muted", "Inget lades till. Det du lagt i korgen finns kvar, så du kan försöka igen."), el("p", "ib-err-msg", ibErrText(e) || "Okänt fel"));
      const row = el("div", "ib-dbtns");
      const again = el("button", "ib-btn primary", "🔁 Försök igen"); again.type = "button";
      again.onclick = () => { S.close(); setTimeout(() => ibRun(), animOn() ? 450 : 0); };
      const back = el("button", "ib-btn", "Tillbaka till korgen"); back.type = "button";
      back.onclick = () => S.close();
      row.append(again, back); d.append(row, ibLogBtn()); S.body.append(d);
    } else toast("⚠ Smart import: " + (ibErrText(e) || "okänt fel"));
  } finally { ibBusy = false; }
}
// Ett fel som kan gå bättre nästa gång (nätet, AI:n var upptagen …) – inte ett fel i själva materialet
function ibRetryable(e) {
  if (e?.code === "limit") return true;   // veckans eller dagens tak: det ligger kvar i korgen till dess
  if (!navigator.onLine) return true;
  const m = String(e?.message || e || "");
  if (/quizlet|404|finns inte|hittade ingen text|ser inte ut som en länk|bara länkar/i.test(m)) return false;
  return [401, 408, 429, 500, 502, 503, 504, 529].includes(e?.status) || /failed to fetch|networkerror|load failed|network|svarade inte i tid|kunde inte nå|timeout|529|overloaded|överbelast|tomt svar|json|unexpected token|^HTTP 5\d\d|svarade med fel 5|inloggad|lösenord|för många|behöver AI|AI:n är inte kopplad|inskannad|uppdateras|inte delat|inte delad/i.test(m);
}
// =====================================================================
//  Stora importer: fråga först och visa hur mycket av veckans AI som går åt
// =====================================================================
// Ungefärliga priser i miljondels dollar (lite i överkant). [Basic, Premium]
const IB_COST = { page: [3000, 13000], check: [300, 6000], card: [25, 380], text: [260, 5000], book: [5000, 5000], word: [170, 170], sort: [700, 10000], math: [60000, 60000] };
const IB_BIG = { share: 5, micro: 50000, scans: 8 };   // fråga från 5 % av veckan (ägaren: $0.05) eller 8 inskannade sidor och foton
async function ibCost(items) {
  // Premium: Haiku läser av och sorterar. Sonnet kontrollerar glosorna och att inget ord i bilden saknas (check).
  const p = aiTier() === "premium" ? 1 : 0, math = typeof isMath === "function" && isMath(),
    C = k => k === "page" && !math ? IB_COST.page[0] + IB_COST.check[p] : IB_COST[k][p && !math && (k === "sort" || (k === "card" && !isLanguage())) ? 0 : p];
  let micro = 0, scans = 0, cardsN = 0;
  const text = t => { micro += t.length / 1000 * C("text"); };
  for (const it of items) {
    if (it.kind === "img") { micro += C("page"); scans++; cardsN += 30; }
    else if (it.kind === "pdf") {
      const x = it.data.it, t = await photoLocalPdf(x), n = pdfPages(x.data) || Math.max(1, Math.round((x.size || 3e5) / 3e5));
      if (!t) { micro += n * C("page"); scans += n; cardsN += Math.min(300, n * 20); }
      else { cardsN += Math.min(300, ibTextKind(t).n); if (ibTextKind(t).kind === "prose") text(t); }
    }
    else if (it.kind === "text") { cardsN += ibEst(it); if (it.data.prose || ibTextKind(it.data.text).kind === "prose") text(it.data.text); }
    else if (it.kind === "book") { micro += Math.ceil(it.data.n / 40) * C("book") + it.data.n * C("word"); cardsN += it.data.n; }
    else if (it.kind === "link") { micro += 5 * C("text"); cardsN += 40; }
    else if (it.kind !== "top") cardsN += ibEst(it);      // de 1000 vanligaste orden kostar inget
  }
  if (math) return { micro: micro + C("math"), scans };
  return { micro: micro + cardsN * C("card") + (cardsN ? C("sort") : 0), scans };
}
// Stapeln: helt grönt = använt nu, randigt grönt = det importen tar
function ibCostBar(used, add, label) {
  const box = el("div", "ib-cost"), bar = el("div", "ib-cost-bar"), a = el("i", "now"), b = el("i", "next");
  const u = Math.max(0, Math.min(100, used)), n = Math.max(0, Math.min(100 - u, add));
  a.style.width = u + "%"; b.style.width = Math.max(n, n > 0 ? 1.5 : 0) + "%";
  bar.append(a, b); bar.setAttribute("role", "img"); bar.setAttribute("aria-label", label);
  return box.append(bar), box;
}
async function ibAskCost(items) {
  if (!ibAiOk() || !navigator.onLine || typeof ktMe !== "function" || !ktMe()) return true;
  const { micro, scans } = await ibCost(items);
  if (typeof KT_USE !== "undefined") KT_USE = null;       // siffrorna ska vara färska
  const u = await ktUsage(), ai = u?.ai; if (!ai || !ai.cap) return true;
  const own = ai.pct === undefined, used = own ? Math.min(100, 100 * ai.total / ai.cap) : ai.pct, add = 100 * micro / ai.cap, left = Math.max(0, 100 - used);
  if (!(add >= IB_BIG.share || (own && micro >= IB_BIG.micro) || scans >= IB_BIG.scans || add > left)) return true;
  const pc = v => v > 0 && v < 1 ? "mindre än 1 %" : `${Math.round(v)} %`, over = add > left;
  const box = ibCostBar(used, add, `${pc(used)} använt, importen tar ungefär ${pc(add)}`), rows = el("div", "ib-cost-rows");
  const row = (cls, name, v) => { const r = el("div"); r.append(el("i", cls), el("span", "", name), el("b", "", v)); rows.append(r); };
  row("now", "Använt nu", own ? `${pc(used)} · ${acMoney(ai.total)}` : pc(used));
  row("next", "Den här importen", (add >= 1 ? "ungefär " : "") + pc(add) + (own ? ` · ${acMoney(micro)}` : ""));
  row("free", "Kvar efteråt", over ? "0 %" : pc(left - add));
  box.append(rows);
  const imp = u.use?.import, notes = [];
  if (scans > 1) notes.push(`${scans} inskannade sidor eller foton ska läsas. Sådana tar mest.`);
  if (imp && imp[1] !== null) notes.push(`Du har ${Math.max(0, imp[1] - imp[0])} av ${imp[1]} importer kvar.`);
  if (over) {
    const d = new Date(); d.setDate(d.getDate() + Math.max(1, Math.ceil((add - left) / (100 / 7) - 1e-6)));
    const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    notes.push(own ? "Den kanske inte får plats. Taket för hela appen börjar om på måndag." : add > 100 ? "Den tar mer än en hel vecka. Dela upp den i flera." : `Den får inte plats nu, men ${ktWhen(date)} gör den det.`, "Det som inte hinner läsas ligger kvar i korgen.");
  }
  if (notes.length) box.append(el("p", "ib-cost-note" + (over ? " over" : ""), notes.join(" ")));
  return confirmDialog({ title: "Det här är en stor import", icon: "📥", ok: over ? "Prova ändå" : "Ja, importera", cancel: "Vänta",
    text: own ? `Du har ${pc(left)} kvar av hela appens AI för veckan.` : `Du har ${pc(left)} kvar av veckans AI.`, extra: box });
}
async function ibRunInner(onStage, only) {
  const items = (only || IB.items).slice();
  let c = cfg(), lang = isLanguage(c);
  if (!items.length) return;
  // Är veckans importer slut? Säg det innan, inte efteråt
  const kvar = items.some(ibNeedsNet) ? await ktLeft("import") : null;
  if (kvar?.left === 0 && !await confirmDialog({
    title: "Dina importer är slut just nu", icon: "📥", ok: "Gör kort utan AI", cancel: "Vänta",
    text: `${kvar?.more ? `Nästa får du ${ktWhen(kvar.more)}. ` : ""}Jag kan göra kort nu utan AI, men då blir urvalet och översättningarna sämre. Väntar du ligger allt kvar i korgen.` })) return;
  if (!await ibAskCost(items)) return;
  aiJob("import", true);
  ibLogStart(items);
  // Matte: materialet blir ett kapitel med uppgifter, inte glosor
  if (typeof isMath === "function" && isMath(c)) { const S = ibStage(items); onStage(S); return ibRunMath(S, items); }
  const dictP = ibLangDicts();   // språklistorna laddas medan materialet läses
  const S = ibStage(items); onStage(S);
  const stats = { fixed: 0, articles: 0, tips: 0, warn: 0, filled: 0, dupe: 0, merged: 0, had: 0 };
  const reads = new Array(items.length);
  let foundTotal = 0;
  S.phase(0); S.pct(2);
  S.text(items.length === 1 ? `Läser ${items[0].label.toLowerCase()}…` : `Läser ${items.length} delar…`);

  // ---------- 1. Läsa allt (tre åt gången) ----------
  let done = 0;
  await ibPool(items.map((it, i) => async () => {
    if (S.cancelled) return;
    S.item(i, "busy", "läser…");
    const onFound = n => { foundTotal += n; S.found(n); };
    const onStep = t => { S.text(`${it.label}: ${t.toLowerCase()}`); S.item(i, "busy", t.toLowerCase()); };
    if (it.kind === "img" || it.kind === "pdf") S.text(`Läser av ${it.kind === "pdf" ? "PDF:en" : it.label.toLowerCase()} och räknar begreppen…`);
    else if (it.kind === "book") S.text(`Bläddrar i ${it.label}…`);
    const t0 = performance.now();
    ibLog(`Del ${i + 1}: börjar läsa`);
    try {
      reads[i] = await ibReadItem(it, onFound, onStep);
      if (it.data?.lost) reads[i].miss = (reads[i].miss ? reads[i].miss + ", " : "") + "för lång, slutet kom inte med";
      const r = reads[i];
      ibLog(`Del ${i + 1}: klar på ${((performance.now() - t0) / 1000).toFixed(1)} s – ${r.terms.length} kort (räknade ${r.expected ?? "?"})${r.how ? ", sätt: " + r.how : ""}${r.miss ? " · " + r.miss : ""}`);
      S.item(i, r.miss ? "warn" : "done", `${r.terms.length} ${r.terms.length === 1 ? "kort" : "kort"}${r.miss ? " · " + r.miss : ""}`);
    } catch (e) {
      console.warn("Läsningen", it, e);
      const why = ibErrText(e);
      ibLog(`Del ${i + 1}: FEL efter ${((performance.now() - t0) / 1000).toFixed(1)} s – ${e?.status ? "HTTP " + e.status + " " : ""}${String(e?.message || e).slice(0, 200)}${ibRetryable(e) ? " (kan försökas igen)" : ""}`);
      reads[i] = { terms: [], expected: ibEst(it), found: 0, miss: "kunde inte läsas" + (why ? ` – ${why}` : ""), failed: true, why: why || "kunde inte läsas", retry: ibRetryable(e) };
      S.item(i, "warn", "kunde inte läsas" + (why ? ` – ${why}` : ""));
    }
    done++;
    S.pct(5 + 50 * done / items.length);
    if (done < items.length) S.text(`Läst ${done} av ${items.length} delar…`);
  }), 3);
  if (S.cancelled) return;

  // ---------- Fel språk? (6): fråga innan något kontrolleras ----------
  let langMove = null;
  try {
    const lc = await ibLangCheck(S, items, reads, dictP);
    if (S.cancelled) return;
    if (lc?.cancel) { S.cancelled = true; S.close(); return; }
    if (lc?.asked) S.restore();
    if (lc) ibLog(`Fel språk? ${lc.switched ? "bytte till " + lc.switched.name : lc.moved ? "flyttade " + lc.n + " delar till " + lc.moved.name : lc.drop ? "hoppade över " + lc.drop.length + " delar" : lc.cancel ? "avbröt" : "fortsatte ändå"}`);
    if (lc?.switched) { c = cfg(); lang = isLanguage(c); toast(`${c.icon || ""} Nu i ${c.name}`); }
    if (lc?.drop) lc.drop.forEach(i => { reads[i] = { ...reads[i], terms: [], expected: 0, found: 0, miss: null, langMoved: lc.moved || "skip" }; });
    if (lc?.moved) langMove = lc;
  } catch (e) { console.warn("Språkkollen", e); }
  if (S.cancelled) return;

  // ---------- 2. Sortera: rensa, ta bort dubbletter (3) ----------
  S.phase(1); S.text("Sorterar och letar dubbletter…"); S.pct(57);
  await ibWait(400);
  let terms = [];
  reads.forEach((r, i) => (r?.terms || []).forEach(t => {
    const es = String(t.es || "").trim().slice(0, 300), sv = String(t.sv || "").trim().slice(0, 300);
    if (es || sv) terms.push({ es, sv, top: t.top || null, noArt: !!t.noArt, from: i });
  }));
  if (!terms.length) return ibFail(S, reads, items);
  // Språk jämförs på ordet (och betydelsen), ämnen på begreppet
  const key = lang ? "es" : "sv";
  const dedupe = (list, countAs) => {
    const out = [];
    for (const t of list) {
      const kf = ibNorm(t[key]) || ibNorm(lang ? t.sv : t.es, "sv");
      const hit = out.find(o => (ibNorm(o[key]) || ibNorm(lang ? o.sv : o.es, "sv")) === kf && (!lang || ibSame(o.sv, t.sv)));
      if (hit) {
        stats[countAs]++;
        if (!hit.top && t.top) hit.top = t.top;
        if (!hit.es && t.es) hit.es = t.es; if (!hit.sv && t.sv) hit.sv = t.sv;
        continue;
      }
      out.push(t);
    }
    return out;
  };
  terms = dedupe(terms, "dupe");
  // Kort som redan finns (samma ord och samma betydelse) hoppas över tyst
  const existing = t => {
    const kf = ibNorm(t[key]);
    if (kf) return cards.find(cd => ibNorm(cd[key]) === kf && (!lang || ibSame(cd.sv, t.sv)));
    const other = ibNorm(lang ? t.sv : t.es, "sv");
    return other ? cards.find(cd => ibNorm(lang ? cd.sv : cd.es, "sv") === other) : null;
  };
  const preHad = [];
  terms = terms.filter(t => { const ex = existing(t); if (ex) { preHad.push({ t, ex }); return false; } return true; });
  S.pct(62);

  // ---------- 3. Kontrollera tyst (2) och fyll i artiklar/tips (5) ----------
  S.phase(2);
  if (terms.length) {
    S.text(ibAiOk() ? `Kollar ${terms.length} kort…` : "Gör i ordning korten…");
    await ibQuality(terms, S, stats, 62, 28);
    if (S.cancelled) return;
  }
  // Efter rättningen kan fler bli lika – kör dubblettkollen igen
  terms = dedupe(terms, "merged");
  const had = [...preHad];
  terms = terms.filter(t => { const ex = existing(t); if (ex) { had.push({ t, ex }); return false; } return true; });
  stats.had = had.length; stats.hadList = had;
  // Nästan samma som ett kort du har: samma ord men annan betydelse, eller ett stavfel
  const near = [];
  for (const t of lang ? terms : []) {
    const ne = ibNorm(t.es), ns = ibNorm(t.sv, "sv");
    let ex = null, kind = null;
    if (ne && (ex = cards.find(cd => ibNorm(cd.es) === ne))) kind = "meaning";
    else if (lang && ns && ne.length > 3 && (ex = cards.find(cd => ibNorm(cd.sv, "sv") === ns && ibLev(ibNorm(cd.es), ne) <= 2))) kind = "spelling";
    if (ex && kind) near.push({ t, ex, kind });
  }
  S.pct(92);

  // ---------- 4. Liknande kort: alla på en skärm, förvalda som "Behåll båda" ----------
  if (near.length && !S.cancelled) await ibAskNear(S, near, lang);
  // Var korten ska ligga (4): frågas alltid sist
  const nearSkip = new Set(near.filter(n => n.choice === "skip").map(n => n.t));
  const nearRepl = near.filter(n => n.choice === "replace");
  let fresh = terms.filter(t => !nearSkip.has(t) && !nearRepl.some(n => n.t === t));
  // Vill du rätta korten innan de sparas? (en fråga – säger du nej går allt som vanligt)
  if (fresh.length && !S.cancelled) {
    const warn = fresh.filter(t => t.check?.status === "warn").length;
    const ans = await ibAsk(S, { mood: "happy", say: `Jag har gjort ${fresh.length} nya kort${warn ? ` – ${warn} kan behöva kollas` : ""}.`,
      title: "Vill du rätta korten?",
      options: [{ label: "✏️ Ja, visa korten", value: "edit", sub: warn ? `Ändra, byt plats eller ta bort – de ${warn} att kolla visas först` : "Ändra, byt plats eller ta bort innan de sparas" },
                { label: "👍 Jag behöver inte kolla igenom", value: "skip", sub: "Du kan alltid ändra dem i Mina kort sen" }] });
    if (ans.value === "edit" && !S.cancelled) fresh = await ibReview(S, fresh, lang);
    if (S.cancelled) return;
  }
  const guessName = ibGuessName(items, reads);
  const hasDecks = typeof klDecks === "function";
  const decks = hasDecks ? klDecks() : [];
  let deckName = guessName;
  let dest = "mine";
  const total = fresh.length + nearRepl.length + had.length + near.filter(n => n.choice === "skip").length;
  if (hasDecks) {
    // Samma som förra gången? Då räcker ett tryck
    const last = load(lsKey("ibLast"), null);
    const lastOk = last && ["mine", "deck", "both"].includes(last.dest) && (last.dest === "mine" || last.deck);
    const lastTxt = lastOk ? (last.dest === "mine" ? "Mina kort" : last.dest === "deck" ? `kortleken ”${last.deck}”` : `Mina kort och ”${last.deck}”`) : "";
    const options = [{ label: "📝 I Mina kort", value: "mine", sub: "Där du övar på allt" }, { label: "🗂️ I en kortlek", value: "deck", sub: "Du väljer vilken i nästa steg" }, { label: "✨ På båda ställena", value: "both", sub: "I Mina kort och i en kortlek" }];
    if (lastOk) options.unshift({ label: "↩️ Samma som förra gången", value: "last", sub: `I ${lastTxt}` });
    // Först var, sedan vilken kortlek (bara om det behövs). "Tillbaka" går till första frågan igen.
    for (;;) {
      const ans = await ibAsk(S, { mood: "happy", say: `Allt klart! ${fresh.length} nya kort${had.length ? ` (och ${had.length} som du redan hade)` : ""}.`,
        title: "Var vill du ha korten?", options });
      dest = ans.value;
      if (dest === "last") { dest = last.dest; if (last.deck) deckName = last.deck; break; }
      if (dest === "mine") break;
      const name = await ibAskDeck(S, decks, guessName);
      if (name) { deckName = name; break; }
    }
    save(lsKey("ibLast"), { dest, deck: dest === "mine" ? (lastOk ? last.deck || null : null) : deckName });
  }
  if (S.cancelled) return;

  // ---------- 5. Lägg till ----------
  S.clear(); S.mode("");
  const apply = el("div", "ib-apply"); apply.append(ibPortalEl("ib-portal lg"), el("p", "ib-status-s", "Lägger till korten…"));
  S.body.append(apply);
  S.phase(3);
  await ibWait(450);
  ibLog(`Sortering: ${fresh.length} nya, ${had.length} fanns redan, ${near.length} liknande, kontroll: ${JSON.stringify({ rättade: stats.fixed, artiklar: stats.articles, ifyllda: stats.filled, kolla: stats.warn })}`);
  ibLog(`Mål: ${dest === "mine" ? "Mina kort" : dest === "deck" ? "kortleken" : "Mina kort + kortleken"}${dest !== "mine" ? " ”" + deckName + "”" : ""}`);
  const res = ibApply({ fresh, nearRepl, near, had, dest, deckName, c, items });
  res.where = { dest, deckName, c };
  ibLog(`Klart: ${res.added ?? fresh.length} kort lades till`);
  res.histId = ibHistAdd(res, items, fresh, { dest, deckName });
  ibHistRefresh();
  sfx("complete");
  const left = ibLeftovers(items, reads);
  ibDone(S, { res, reads, items, stats, total, left });
}
// Efter en import: det som inte gick att läsa ligger kvar i korgen (med orsaken), resten tas bort.
// Det som inte var med (offline: det som behöver nätet) ligger också kvar.
function ibLeftovers(items, reads) {
  const runIds = new Set(items.map(it => it.id));
  // Bara det som kan gå bättre nästa gång ligger kvar (inte t.ex. en Quizlet-länk som alltid stoppas)
  const failed = items.filter((it, i) => reads[i]?.failed && reads[i]?.retry);
  failed.forEach(it => { const r = reads[items.indexOf(it)]; it.fail = { why: r.why || "kunde inte läsas", at: Date.now() }; });
  const failedIds = new Set(failed.map(it => it.id));
  // Bytte du konfig mitt i (fel språk) ligger det som missades kvar i den nya konfigens korg
  const away = failed.filter(it => !IB.items.includes(it));
  away.forEach(it => { it.id = ++ibUid; failedIds.add(it.id); });
  IB.items = [...IB.items.filter(it => !runIds.has(it.id) || failedIds.has(it.id)), ...away];
  const waiting = IB.items.filter(it => !runIds.has(it.id));
  IB.queued = IB.items.length > 0 && (!navigator.onLine || waiting.length > 0);
  // Skriv själv: det som nu blev kort visas som "kort gjorda" i Skrivet nu
  if (typeof IB_WRITE !== "undefined") IB_WRITE.log.forEach(e => { if (e.status === "sent" && runIds.has(e.itemId)) e.status = "done"; });
  ibKorgSave();
  if (currentView === "inbox") { ibDrawTray(); ibDrawGrid(); }
  // Lästes utan AI (AI:n svarade inte) – kan läsas om med AI:n
  const partial = items.filter((it, i) => reads[i]?.aiFailed && !reads[i]?.failed);
  return { failed, waiting, partial };
}
// Rutan "Försök igen" på slutskärmen och när inget hittades
function ibRetryBox(S, left) {
  const { failed = [], waiting = [], partial = [] } = left || {};
  if (!failed.length && !waiting.length && !partial.length) return null;
  const box = el("div", "ib-retry"), on = navigator.onLine;
  const lines = [];
  if (failed.length) lines.push(`🧺 ${failed.length} ${failed.length === 1 ? "sak som inte gick att läsa ligger" : "saker som inte gick att läsa ligger"} kvar i korgen.`);
  if (waiting.length) lines.push(`⏳ ${waiting.length} ${waiting.length === 1 ? "sak väntar" : "saker väntar"} på nätet${on ? "" : waiting.length === 1 ? " – den körs av sig själv när du är online igen" : " – de körs av sig själva när du är online igen"}.`);
  if (partial.length) lines.push(`✨ ${partial.length} ${partial.length === 1 ? "sak lästes" : "saker lästes"} utan AI:n, eftersom den inte svarade.`);
  lines.forEach(t => box.append(el("p", "", t)));
  const row = el("div", "ib-retry-row");
  if ((failed.length || waiting.length) && on) {
    const n = IB.items.length;
    const b = el("button", "ib-btn primary", `🔁 Försök igen (${n} ${n === 1 ? "sak" : "saker"})`); b.type = "button";
    b.onclick = () => { S.close(); IB.queued = false; setTimeout(() => ibRun(), animOn() ? 450 : 0); };
    row.append(b);
  } else if ((failed.length || waiting.length) && !on && !IB.queued) {
    const b = el("button", "ib-btn", "⏳ Kör när jag är online"); b.type = "button";
    b.onclick = () => { IB.queued = true; ibKorgSave(); b.disabled = true; b.textContent = "✓ Körs när du är online"; };
    row.append(b);
  }
  if (partial.length && on && aiEnabled()) {
    const b = el("button", "ib-btn", `✨ Läs om med AI:n (${partial.length})`); b.type = "button";
    b.onclick = () => {
      // Läs om samma material – det du redan fått hoppas över ("fanns redan"), nya ord läggs till
      const again = partial.map(it => { const x = { ...it, id: ++ibUid }; delete x.fail; return x; });
      IB.items.push(...again); IB.queued = false; ibKorgSave();
      S.close(); setTimeout(() => ibRun(again), animOn() ? 450 : 0);
    };
    row.append(b);
  }
  if (row.childNodes.length) box.append(row);
  return box;
}

// =====================================================================
//  Rätta korten innan de sparas: ändra i rutorna, byt plats eller ta bort
// =====================================================================
function ibReview(S, fresh, lang) {
  return new Promise(resolve => {
    S.clear(); S.mode("q");
    const L = sideLabels();
    const k1 = lang ? "es" : "sv", k2 = lang ? "sv" : "es";
    // De som AI:n tyckte behöver kollas först, annars samma ordning som i materialet
    const list = fresh.slice().sort((a, b) => (b.check?.status === "warn") - (a.check?.status === "warn"));
    const box = el("div", "ib-rev");
    box.append(el("h2", "ib-q-h", "Rätta korten"), el("p", "ib-rev-lead", "Ändra direkt i rutorna. ⇄ byter plats på sidorna och ✕ tar bort kortet."));
    const head = el("div", "ib-rev-head"); head.append(el("small", "", lang ? L.es : L.sv), el("small", "", lang ? L.sv : L.es));
    const rows = el("div", "ib-rev-rows");
    box.append(head, rows);
    const count = () => list.filter(t => !t.removed).length;
    const done = el("button", "ib-btn primary ib-rev-done"); done.type = "button";
    const updDone = () => { done.textContent = `✓ Klart – fortsätt (${count()} kort)`; };
    let shown = 0;
    const more = el("button", "ib-btn ib-rev-more"); more.type = "button";
    const row = (t, i) => {
      const r = el("div", "ib-rev-row" + (t.check?.status === "warn" ? " warn" : ""));
      r.style.setProperty("--i", Math.min(i, 12));
      const a = el("input", "ib-in"), b = el("input", "ib-in");
      a.value = t[k1] || ""; b.value = t[k2] || "";
      a.setAttribute("aria-label", lang ? L.es : L.sv); b.setAttribute("aria-label", lang ? L.sv : L.es);
      const edited = () => { t[k1] = a.value.trim(); t[k2] = b.value.trim(); t.edited = true; if (t.check?.status === "warn") t.check = { status: "ok", byUser: true }; r.classList.remove("warn"); };
      a.oninput = b.oninput = edited;
      const sw = el("button", "ib-rev-ic", "⇄"); sw.type = "button"; sw.title = "Byt plats"; sw.setAttribute("aria-label", "Byt plats på sidorna");
      sw.onclick = () => { [a.value, b.value] = [b.value, a.value]; edited(); playClass(r, "pop"); };
      const del = el("button", "ib-rev-ic del", "✕"); del.type = "button"; del.setAttribute("aria-label", "Ta bort kortet");
      del.onclick = () => {
        t.removed = !t.removed;
        r.classList.toggle("gone", t.removed);
        del.textContent = t.removed ? "↩" : "✕"; del.setAttribute("aria-label", t.removed ? "Ångra borttagningen" : "Ta bort kortet");
        a.disabled = b.disabled = sw.disabled = t.removed;
        updDone();
      };
      r.append(a, b, sw, del);
      if (t.check?.status === "warn" && (t.check.note || t.check.esFix || t.check.svFix)) {
        const fix = t.check[lang ? "esFix" : "svFix"] || t.check[lang ? "svFix" : "esFix"];
        r.append(el("small", "ib-rev-note", `🟡 ${t.check.note || "Kolla det här kortet"}${fix ? ` – förslag: ${fix}` : ""}`));
      }
      return r;
    };
    const showMore = () => {
      const next = list.slice(shown, shown + 150);
      next.forEach((t, j) => rows.append(row(t, shown + j)));
      shown += next.length;
      more.hidden = shown >= list.length;
      more.textContent = `Visa ${Math.min(150, list.length - shown)} till (${list.length - shown} kvar)`;
    };
    more.onclick = showMore;
    showMore();
    const foot = el("div", "ib-rev-foot");
    foot.append(done);
    box.append(more, foot);
    updDone();
    done.onclick = () => {
      sfx("select");
      resolve(fresh.filter(t => !t.removed && (t.sv || t.es)));
    };
    S.body.append(box);
  });
}

// Namnförslag till kortleken: läroboken, en rubrik i materialet eller dagens datum
function ibGuessName(items, reads) {
  const book = items.find(it => it.kind === "book");
  if (book) return book.label;
  // En presentation: kortleken heter som presentationen
  const pres = items.filter(it => it.src === "pres");
  if (pres.length === 1 && pres.length === items.length) {
    const t = (pres[0].data?.title || pres[0].label.replace(/\.(pptx|odp|pdf)$/i, "")).trim();
    if (t) return t.slice(0, 50);
  }
  for (const r of reads) {
    const m = String(r?.text || "").match(/(kapitel|kap\.?|lektion|unidad|cap[ií]tulo|chapter|unit|lecci[oó]n)\s*\d+[a-z]?[^\n]{0,30}/i);
    if (m) return m[0].trim().replace(/[:–-]\s*$/, "").replace(/^./, x => x.toUpperCase());
  }
  const deck = items.find(it => it.kind === "deck");
  if (deck && items.length === 1) return deck.label;
  const d = new Date();
  return `Import ${d.getDate()} ${["jan", "feb", "mar", "apr", "maj", "jun", "jul", "aug", "sep", "okt", "nov", "dec"][d.getMonth()]}`;
}

function ibApply({ fresh, nearRepl, near, had, dest, deckName, c, items }) {
  const toMine = dest !== "deck", toDeck = dest !== "mine";
  const undo = { newIds: [], repl: [], deckId: null, klIds: [] };
  const t0 = Date.now(), made = [];
  const mkCard = (t, k) => {
    const cd = newCard(t.sv, t.es);
    cd.created = t0 - k;   // samma ordning som i materialet
    cd.cat = typeof catForNew === "function" ? catForNew() : null;
    cd.check = t.check || { status: "unchecked" };
    cd.filledBy = "inbox";
    if (t.top) cd.top = t.top;
    if (t.tip) cd.tip = t.tip;
    return cd;
  };
  // Mina kort
  const linked = [];   // [kort i Mina kort] för kortleken
  if (toMine) {
    fresh.forEach((t, k) => { const cd = mkCard(t, k); cards.push(cd); undo.newIds.push(cd.id); made.push(cd); linked.push(cd); });
    for (const n of nearRepl) {
      undo.repl.push({ id: n.ex.id, sv: n.ex.sv, es: n.ex.es, check: n.ex.check });
      n.ex.sv = n.t.sv || n.ex.sv; n.ex.es = n.t.es || n.ex.es; n.ex.check = n.t.check || n.ex.check;
      linked.push(n.ex);
    }
    near.filter(n => n.choice === "skip").forEach(n => linked.push(n.ex));
    had.forEach(h => linked.push(h.ex));
    saveCards();
  }
  // Kortleken
  let deck = null, deckNew = false, deckCount = 0;
  if (toDeck && typeof klDecks === "function") {
    deck = klDecks().find(d => sameText(d.name, deckName)) || null;
    if (!deck) {
      deck = { id: klNewId(), name: deckName, kind: "terms", color: (typeof BK_COLORS !== "undefined" ? BK_COLORS : ["#7048e8"])[klDecks().length % 7] || "#7048e8", icon: "book", parent: null };
      saveKlDecks([...klDecks(), deck]); deckNew = true; undo.deckId = deck.id;
    }
    const kl = klCards();
    const push = (src, sv, es) => {
      if (kl.some(x => x.deck === deck.id && ((src && x.src === src) || (sameText(x.es, es) && sameText(x.sv, sv))))) return;
      const id = klNewId(); undo.klIds.push(id); deckCount++;
      kl.push({ id, src, deck: deck.id, sv, es, added: Date.now(), box: 0, seen: 0, right: 0, wrong: 0, lastSeen: 0 });
    };
    if (toMine) linked.forEach(cd => push(cd.id, cd.sv, cd.es));
    else {
      // Bara i kortleken: nya kort bara där, och kort du redan har kopplas till kortleken
      fresh.forEach(t => push(null, t.sv, t.es));
      nearRepl.forEach(n => push(null, n.t.sv, n.t.es));
      near.filter(n => n.choice === "skip").forEach(n => push(n.ex.id, n.ex.sv, n.ex.es));
      had.forEach(h => push(h.ex.id, h.ex.sv, h.ex.es));
    }
    saveKlCards(kl);
  }
  if (typeof refreshCardViews === "function") try { refreshCardViews(); } catch { /* vyn finns inte */ }
  return { made, deck, deckNew, deckCount, toMine, toDeck, undo, added: toMine ? made.length : fresh.length + nearRepl.length, repl: toMine ? nearRepl.length : 0 };
}
function ibUndo(u) {
  const ids = new Set(u.newIds);
  for (let i = cards.length - 1; i >= 0; i--) if (ids.has(cards[i].id)) cards.splice(i, 1);
  for (const r of u.repl) { const cd = cards.find(x => x.id === r.id); if (cd) { cd.sv = r.sv; cd.es = r.es; cd.check = r.check; } }
  saveCards();
  if (typeof klCards === "function") {
    const kids = new Set(u.klIds);
    saveKlCards(klCards().filter(x => !kids.has(x.id)));
    // Kortleken tas bara bort om den är tom nu (du kan ha lagt till egna kort i den efteråt)
    if (u.deckId && !klCards().some(x => x.deck === u.deckId)) saveKlDecks(klDecks().filter(d => d.id !== u.deckId));
  }
}

// =====================================================================
//  Senaste importer: en lista som går att ångra i efterhand
// =====================================================================
const IB_HIST_MAX = 15;
function ibHist() { const h = load(lsKey("ibHistory"), []); return Array.isArray(h) ? h : []; }
function ibHistAdd(res, items, fresh = [], how = {}) {
  if (!res || (!res.added && !res.repl && !res.deckCount)) return null;
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  const where = [res.toMine ? "Mina kort" : "", res.toDeck && res.deck ? `”${res.deck.name}”` : ""].filter(Boolean).join(" + ");
  const src = items.slice(0, 3).map(it => `${it.icon} ${it.label}`).join(", ") + (items.length > 3 ? ` +${items.length - 3}` : "");
  // Ordlistan sparas, så att du kan se den, ta tillbaka importen eller lägga till enstaka ord senare
  const words = fresh.slice(0, 1000).map(t => ({ sv: t.sv || "", es: t.es || "", ...(t.tip ? { tip: t.tip } : {}), ...(t.top ? { top: t.top } : {}) }));
  const h = [{ id, at: Date.now(), n: res.added, repl: res.repl || 0, where, src, undo: res.undo, undone: false, words, dest: how.dest || "mine", deckName: res.deck?.name || how.deckName || "", added: {} }, ...ibHist()].slice(0, IB_HIST_MAX);
  save(lsKey("ibHistory"), h);
  return id;
}
function ibHistMark(id) {
  if (!id) return;
  save(lsKey("ibHistory"), ibHist().map(e => e.id === id ? { ...e, undone: true, undoneAt: Date.now() } : e));
}
function ibHistWhen(t) {
  const d = new Date(t), now = new Date(), hm = d.toLocaleTimeString("sv-SE", { hour: "2-digit", minute: "2-digit" });
  if (d.toDateString() === now.toDateString()) return `Idag ${hm}`;
  if (d.toDateString() === new Date(now - 864e5).toDateString()) return `Igår ${hm}`;
  return `${d.getDate()} ${["jan", "feb", "mar", "apr", "maj", "jun", "jul", "aug", "sep", "okt", "nov", "dec"][d.getMonth()]} ${hm}`;
}
// "Är du säker?" – med det som faktiskt händer: hur många kort, om du har övat på dem och vad som händer med kortleken
async function ibHistUndo(e) {
  const ids = new Set(e.undo?.newIds || []), still = cards.filter(cd => ids.has(cd.id));
  const practiced = still.filter(cd => (cd.box || 0) > 0 || (cd.seen || 0) > 0 || (typeof smMemAll === "function" && smMemAll()["c:" + cd.id]?.n)).length;
  const klIds = new Set(e.undo?.klIds || []);
  const deck = e.undo?.deckId && typeof klDecks === "function" ? klDecks().find(d => d.id === e.undo.deckId) : null;
  const extra = deck ? klCards().filter(x => x.deck === deck.id && !klIds.has(x.id)).length : 0;
  const lines = [];
  if (still.length) lines.push(`${still.length} ${still.length === 1 ? "kort" : "kort"} tas bort ur Mina kort.`);
  else if (e.n) lines.push("Korten finns inte kvar i Mina kort (du har redan tagit bort dem).");
  if (e.undo?.repl?.length) lines.push(`${e.undo.repl.length} kort som importen ändrade får tillbaka sin gamla text.`);
  if (klIds.size) lines.push(deck && !extra ? `Kortleken ”${deck.name}” tas bort.` : `Korten tas bort ur kortleken${deck ? ` ”${deck.name}”` : ""}${extra ? ` (${extra} kort som du lagt till själv finns kvar)` : ""}.`);
  if (practiced) lines.push(`⚠ Du har övat på ${practiced} av dem – det du övat på försvinner också.`);
  lines.push("Det här går inte att ångra.");
  const ok = await confirmDialog({ title: `Är du säker?`, text: `Ångra importen från ${ibHistWhen(e.at).toLowerCase()}.\n\n${lines.join("\n")}`, ok: "Ja, ångra importen", cancel: "Nej, behåll", icon: "↶", danger: true });
  if (!ok) return false;
  ibUndo(e.undo);
  ibHistMark(e.id);
  sfx("delete");
  toast("↶ Importen är ångrad");
  return true;
}
// Rita om rullgardinen (efter en import eller ett ångra) – öppen förblir öppen
function ibHistRefresh(open) {
  const old = typeof view !== "undefined" && view.querySelector(".ib-hist");
  if (!old) return;
  const n = ibHistEl(); n.open = open || old.open; old.replaceWith(n);
}
function ibHistSave(e) { save(lsKey("ibHistory"), ibHist().map(x => x.id === e.id ? e : x)); }
// Finns ordet redan i Mina kort eller i en kortlek?
function ibWordHave(w) {
  const same = x => sameText(x.es, w.es) && sameText(x.sv, w.sv);
  return cards.some(same) || (typeof klCards === "function" && klCards().some(same));
}
// Ta tillbaka en ångrad import: orden som saknas läggs in igen, dit de låg förut
function ibHistRedo(id) {
  const e = ibHist().find(x => x.id === id);
  if (!e || !e.undone || !Array.isArray(e.words)) return false;
  const miss = e.words.filter(w => !ibWordHave(w));
  if (!miss.length) { e.undone = false; ibHistSave(e); toast("Alla ord från importen finns redan i dina kort"); return true; }
  const dest = e.dest || (/”/.test(e.where || "") ? (/Mina kort/.test(e.where) ? "both" : "deck") : "mine");
  const deckName = e.deckName || ((e.where || "").match(/”(.+)”/) || [])[1] || "Import";
  const res = ibApply({ fresh: miss.map(w => ({ ...w, check: { status: "ok" } })), nearRepl: [], near: [], had: [], dest, deckName, c: cfg(), items: [] });
  e.undo = res.undo; e.undone = false; e.n = res.added; e.redoneAt = Date.now();
  ibHistSave(e);
  sfx("complete");
  toast(`↷ Importen är tillbaka – ${miss.length} ${miss.length === 1 ? "kort" : "kort"}`);
  return true;
}
// Popupen för en import: ordlistan med orden som inte finns i dina kort – plus lägger till, kryss ångrar
function ibHistSheet(id) {
  document.querySelectorAll(".ib-sheet-bg").forEach(x => x.remove());
  const lang = isLanguage();
  const bg = el("div", "ib-sheet-bg"), sh = el("div", "ib-sheet ib-hsheet");
  sh.style.setProperty("--a", "#868e96"); sh.style.setProperty("--b", "#495057");
  sh.setAttribute("role", "dialog");
  const head = el("div", "ib-sheet-h"), back = el("button", "ib-sheet-back", "‹ Tillbaka"); back.type = "button";
  const ttl = el("div", "ib-sheet-t");
  head.append(back, ttl);
  const body = el("div", "ib-sheet-b"), foot = el("div", "ib-sheet-f");
  sh.append(head, body, foot);
  bg.append(sh); document.body.append(bg);
  document.body.classList.add("ib-sheet-open");
  requestAnimationFrame(() => bg.classList.add("show"));
  const close = () => {
    bg.classList.remove("show"); bg.classList.add("hide"); document.body.classList.remove("ib-sheet-open");
    document.removeEventListener("keydown", key);
    setTimeout(() => bg.remove(), animOn() ? 320 : 0);
    ibHistRefresh(true);
  };
  const key = ev => { if (ev.key === "Escape") close(); };
  document.addEventListener("keydown", key);
  back.onclick = close; bg.onclick = ev => { if (ev.target === bg) close(); };
  // Vilka ord som visas räknas ut när popupen öppnas: de som saknas, plus de du lagt till härifrån
  let e = ibHist().find(x => x.id === id);
  if (!e) return close();
  e.added = e.added && typeof e.added === "object" ? e.added : {};
  const show = Array.isArray(e.words) ? e.words.map((w, i) => ({ w, i })).filter(({ w, i }) => (e.added[i] && cards.some(c => c.id === e.added[i])) || !ibWordHave(w)) : null;
  function draw() {
    e = ibHist().find(x => x.id === id) || e;
    e.added = e.added && typeof e.added === "object" ? e.added : {};
    ttl.replaceChildren(el("span", "ib-sheet-ic", "🕘"), el("b", "", `Import ${ibHistWhen(e.at).toLowerCase()}`));
    body.replaceChildren();
    const meta = el("div", "ib-hs-meta");
    meta.append(el("b", "", `${e.words?.length ?? e.n} ${lang ? "ord" : "begrepp"} · ${e.where || "Mina kort"}`), el("small", "", e.src || ""));
    const st = el("span", "ib-hs-st " + (e.undone ? "undone" : "ok"), e.undone ? "Ångrad" : "I dina kort");
    meta.append(st);
    body.append(meta);
    // Ångra eller ta tillbaka hela importen
    const act = el("div", "ib-hs-act");
    if (e.undone) {
      if (show) { const b = el("button", "ib-btn primary", "↷ Ta tillbaka importen"); b.type = "button"; b.onclick = () => { if (ibHistRedo(e.id)) { close(); } }; act.append(b); }
    } else {
      const b = el("button", "ib-btn ib-hs-undo", "↶ Ångra importen"); b.type = "button";
      b.onclick = async () => { if (await ibHistUndo(e)) close(); };
      act.append(b);
    }
    body.append(act);
    if (!show) { body.append(el("p", "ib-hs-empty", "Ordlistan sparades inte för den här importen – den gjordes före uppdateringen.")); return; }
    const have = e.words.length - show.length;
    const nOut = show.filter(({ i }) => !(e.added[i] && cards.some(c => c.id === e.added[i]))).length;
    body.append(el("p", "ib-hs-lead", show.length
      ? `${nOut} ord finns inte i dina kort${have ? ` (${have} finns redan och visas inte)` : ""}. Tryck på + för att lägga till ett ord i Mina kort – ✕ ångrar.`
      : `Alla ${e.words.length} ord från importen finns i dina kort ✓`));
    const list = el("div", "ib-hs-list");
    show.forEach(({ w, i }, k) => {
      const r = el("div", "ib-hs-row"); r.style.setProperty("--i", Math.min(k, 14));
      const tx = el("div", "ib-hs-tx");
      tx.append(el("b", "", (lang ? w.es : w.sv) || "–"), el("small", "", (lang ? w.sv : w.es) || ""));
      const on = !!(e.added[i] && cards.some(c => c.id === e.added[i]));
      const b = el("button", "ib-hs-pm " + (on ? "x" : "plus"), on ? "✕" : "+"); b.type = "button";
      b.setAttribute("aria-label", on ? `Ta bort ${w.es || w.sv} ur Mina kort igen` : `Lägg till ${w.es || w.sv} i Mina kort`);
      b.onclick = () => {
        const cur = ibHist().find(x => x.id === id) || e;
        cur.added = cur.added && typeof cur.added === "object" ? cur.added : {};
        if (cur.added[i] && cards.some(c => c.id === cur.added[i])) {
          const cid = cur.added[i], at = cards.findIndex(c => c.id === cid);
          if (at >= 0) cards.splice(at, 1);
          delete cur.added[i]; saveCards(); toast(`”${w.es || w.sv}” är borttaget igen`);
        } else {
          const cd = newCard(w.sv, w.es);
          cd.cat = typeof catForNew === "function" ? catForNew() : null;
          cd.check = { status: "ok" }; cd.filledBy = "inbox";
          if (w.tip) cd.tip = w.tip; if (w.top) cd.top = w.top;
          cards.push(cd); saveCards();
          cur.added[i] = cd.id; sfx("add");
        }
        ibHistSave(cur);
        if (typeof refreshCardViews === "function") try { refreshCardViews(); } catch { /* ok */ }
        draw();
        const nb = body.querySelectorAll(".ib-hs-pm")[k]; if (nb) playClass(nb, "pop");
      };
      r.append(tx, b);
      list.append(r);
    });
    body.append(list);
    const n = Object.values(e.added).filter(cid => cards.some(c => c.id === cid)).length;
    foot.replaceChildren();
    const done = el("button", "ib-sheet-ok", n ? `Klar – ${n} ${n === 1 ? "ord" : "ord"} tillagda` : "Stäng"); done.type = "button";
    done.onclick = close;
    foot.append(done);
  }
  draw();
}
// Rullgardinen i Smart import
function ibHistEl() {
  const h = ibHist();
  const det = el("details", "ib-hist");
  if (!h.length) det.hidden = true;
  const sum = el("summary", "ib-hist-s");
  sum.append(el("span", "ib-hist-ic", "🕘"), el("b", "", "Senaste importer"), el("small", "", `${h.filter(e => !e.undone).length} att ångra`), el("span", "ib-hist-ar", "▾"));
  const list = el("div", "ib-hist-list");
  h.forEach((e, i) => {
    const r = el("div", "ib-hist-row" + (e.undone ? " undone" : ""));
    r.style.setProperty("--i", Math.min(i, 10));
    const tx = el("div", "ib-hist-tx");
    tx.append(el("b", "", `${ibHistWhen(e.at)} · ${e.n} ${e.n === 1 ? "kort" : "kort"}${e.repl ? ` · ${e.repl} uppdaterade` : ""}`), el("small", "", `${e.where || "Mina kort"} · ${e.src || ""}`));
    const open = el("button", "ib-hist-open"); open.type = "button"; open.setAttribute("aria-label", "Visa orden i importen");
    open.append(tx, el("span", "ib-hist-more", "›"));
    open.onclick = () => ibHistSheet(e.id);
    r.append(open);
    if (e.undone) {
      if (Array.isArray(e.words) && e.words.length) {
        const b = el("button", "ib-hist-redo", "↷ Ta tillbaka"); b.type = "button";
        b.onclick = () => { if (ibHistRedo(e.id)) ibHistRefresh(true); };
        r.append(b);
      } else r.append(el("span", "ib-hist-st", "ångrad"));
    } else {
      const b = el("button", "ib-hist-undo", "↶ Ångra"); b.type = "button";
      b.onclick = async () => { if (await ibHistUndo(e)) ibHistRefresh(true); };
      r.append(b);
    }
    list.append(r);
  });
  det.append(sum, list);
  return det;
}

// Ingenting gick att läsa
function ibFail(S, reads, items) {
  S.clear(); S.mode("done"); S.finished = true; S.steps(1, true, "Gick inte");
  // Allt ligger kvar i korgen – det som inte gick att läsa får orsaken
  items.forEach((it, i) => { if (reads[i]?.failed) it.fail = { why: reads[i].why || "kunde inte läsas", at: Date.now() }; });
  if (!navigator.onLine) IB.queued = true;
  ibKorgSave();
  const d = el("div", "ib-done");
  const net = reads.some(r => r?.failed && r.retry);
  d.append(el("div", "ib-fail-ic", "🤔"), el("h2", "", net ? "Det gick inte att läsa just nu" : "Hittade inga ord"));
  const ul = el("ul", "ib-miss");
  reads.forEach((r, i) => ul.append(el("li", "", `${items[i].icon} ${items[i].label}: ${r?.miss || "inga ord hittades"}`)));
  d.append(ul, el("p", "muted", net ? (navigator.onLine ? "Allt ligger kvar i korgen. Försök igen om en stund." : "Allt ligger kvar i korgen och körs av sig självt när du är online igen.")
    : "Kolla att bilden är skarp, att texten innehåller ord – eller prova ett annat sätt."));
  const row = el("div", "ib-dbtns");
  if (net && navigator.onLine) {
    const again = el("button", "ib-btn primary", "🔁 Försök igen"); again.type = "button";
    again.onclick = () => { S.close(); setTimeout(() => ibRun(), animOn() ? 450 : 0); };
    row.append(again);
  }
  const back = el("button", "ib-btn" + (net && navigator.onLine ? "" : " primary"), "Tillbaka till korgen"); back.type = "button";
  back.onclick = () => { S.close(); if (currentView === "inbox") { ibDrawTray(); ibDrawGrid(); } };
  row.append(back);
  d.append(row, ibLogBtn());
  S.body.append(d);
}

// =====================================================================
//  Klart: hur stor del kom med, vad missades, och vad gjorde appen själv
// =====================================================================
// "Rubriker som inte blev kort" på slutskärmen
function ibHeadsBox(heads, res) {
  const box = el("div", "ib-heads"), b = el("button", "ib-heads-b"), list = el("div", "ib-heads-l"); b.type = "button"; list.hidden = true;
  const name = () => { b.textContent = `📑 ${heads.length} ${heads.length === 1 ? "rubrik" : "rubriker"} blev inte kort ${list.hidden ? "▾" : "▴"}`; b.setAttribute("aria-expanded", !list.hidden); };
  b.onclick = () => { list.hidden = !list.hidden; name(); }; name();
  list.append(el("p", "muted small", "Var det ett ord ändå? Tryck på + så blir det ett kort."));
  for (const h of heads) {
    const r = el("div", "ib-heads-r"), add = el("button", "ib-btn", "+"); add.type = "button"; add.setAttribute("aria-label", `Gör kort av ${h}`);
    add.onclick = async () => {
      add.disabled = true; add.textContent = "…";
      const { dest, deckName, c } = res.where;
      if (activeId !== c.id) { add.textContent = "–"; toast(`Byt till ${c.name} först`); return; }
      const t = listRowCard(h, c, await listDicts());
      try { const q = await aiCheck(t.sv, t.es, c); if (!t.sv) t.sv = String(q?.sv || "").trim(); if (!t.es) t.es = String(q?.es || "").trim(); } catch (e) { console.warn(e); }
      t.check = t.sv && t.es ? { status: "ok" } : { status: "warn", note: "Fyll i den andra sidan själv." };
      const more = ibApply({ fresh: [t], nearRepl: [], near: [], had: [], dest, deckName, c, items: [] });
      res.undo?.newIds?.push(...more.undo.newIds); res.undo?.klIds?.push(...more.undo.klIds); res.made?.push(...more.made);
      add.textContent = "✓"; sfx("select");
    };
    r.append(el("span", "", h), add); list.append(r);
  }
  box.append(b, list); return box;
}
function ibDone(S, { res, reads, items, stats, total, left }) {
  S.clear(); S.mode("done"); S.finished = true;
  S.x.textContent = "Stäng"; S.steps(2, false, "Korten är sparade");
  // Delar som inte gick att läsa alls ligger kvar i korgen – de räknas inte in i procenten (de visas för sig)
  const ok = reads.filter(r => !r?.failed);
  const exp = ok.reduce((n, r) => n + (r?.expected || 0), 0), got = ok.reduce((n, r) => n + Math.min(r?.found || 0, r?.expected || 0), 0);
  // Gick något inte att läsa, eller kapades texten, får det aldrig stå 100 %
  const bad = reads.length - ok.length, badExp = reads.reduce((n, r) => n + (r?.failed ? r.expected || 1 : 0), 0), cut = items.some(it => it.data?.lost);
  const pct = Math.max(0, Math.min(bad || cut ? 99 : 100, exp + badExp ? Math.round(100 * got / (exp + badExp)) : 100));
  const d = el("div", "ib-done");
  if (typeof obConfetti === "function" && pct >= 80) d.append(obConfetti());
  // Ringen fylls till procenten, kort flyger ner i en hög
  const ring = el("div", "ib-pring");
  ring.innerHTML = `<svg viewBox="0 0 120 120"><defs><linearGradient id="ibG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#20c997"/><stop offset=".55" stop-color="#4dabf7"/><stop offset="1" stop-color="#9775fa"/></linearGradient></defs><circle class="bg" cx="60" cy="60" r="50"/><circle class="fg" cx="60" cy="60" r="50"/></svg>`;
  const pv = el("div", "ib-pring-v"), pn = el("b", "", "0"); pv.append(pn, el("span", "", "%"), el("small", "", "fick du med"));
  ring.append(pv);
  const stack = el("div", "ib-dstack");
  for (let i = 0; i < 5; i++) { const c = el("i"); c.style.setProperty("--i", i); stack.append(c); }
  d.append(ring, stack);
  const what = res.toMine && res.toDeck ? `i Mina kort och i ”${res.deck.name}”` : res.toDeck ? `i kortleken ”${res.deck.name}”` : "i Mina kort";
  d.append(el("h2", "", res.added ? `${res.added} ${res.added === 1 ? "nytt kort" : "nya kort"} ${what}` : `Inga nya kort – du hade redan allt`));
  d.append(el("p", "ib-pct-tx", bad ? `${ok.length} av ${reads.length} saker gick att läsa.` : cut ? "Texten var för lång, så slutet kom inte med." : pct >= 99 ? "Allt kom med – inget ord missades." : `Ungefär ${pct} % av orden kom med.`));
  // Missat – väldigt sammanfattat
  const miss = reads.map((r, i) => r?.miss ? `${items[i].icon} ${items[i].label}: ${r.miss}` : null).filter(Boolean);
  if (miss.length) {
    const box = el("div", "ib-missbox"); box.append(el("b", "", "Det här missades"));
    const ul = el("ul", "ib-miss"); miss.slice(0, 5).forEach(m => ul.append(el("li", "", m)));
    if (miss.length > 5) ul.append(el("li", "", `+ ${miss.length - 5} till`));
    box.append(ul);
    d.append(box);
  }
  // Rader som såg ut som rubriker: visas alltid, och kan bli kort med ett tryck
  const heads = [...new Set(reads.flatMap(r => r?.heads || []))];
  if (heads.length) d.append(ibHeadsBox(heads, res));
  const retry = ibRetryBox(S, left);
  if (retry) d.append(retry);
  setTimeout(() => { if (d.isConnected) d.append(ibLogBtn()); }, 0);
  // Fel språk: delar som flyttades till en annan konfigs korg
  const mv = reads.find(r => r?.langMoved && typeof r.langMoved === "object")?.langMoved;
  if (mv) {
    const n = reads.filter(r => r?.langMoved === mv).length;
    const box = el("div", "ib-retry");
    box.append(el("p", "", `${mv.icon || "🧺"} ${n} ${n === 1 ? "sak ligger" : "saker ligger"} nu i korgen i ${mv.name}. Byt till ${mv.name} i ☰-menyn för att göra kort av ${n === 1 ? "den" : "dem"}.`));
    d.append(box);
  }
  // Det appen gjorde själv
  const chips = el("div", "ib-did");
  const add = (n, t) => { if (n) chips.append(el("span", "", t.replace("#", n))); };
  // "Fanns redan" går att klicka på: visar vilket kort du redan hade för varje ord
  if (stats.had && stats.hadList?.length) {
    const b = el("button", "ib-had-btn", `♻️ ${stats.had} hade du redan ▾`); b.type = "button";
    const lang = isLanguage();
    const box = el("div", "ib-had-list"); box.hidden = true;
    stats.hadList.forEach(({ t, ex }, i) => {
      const r = el("div", "ib-had-row"); r.style.setProperty("--i", Math.min(i, 15));
      r.append(el("span", "", lang ? `${t.es} – ${t.sv}` : `${t.sv} – ${t.es}`), el("i", "", "="), el("b", "", lang ? `${ex.es} – ${ex.sv || "(tom)"}` : `${ex.sv} – ${ex.es || "(tom)"}`));
      box.append(r);
    });
    b.onclick = () => { box.hidden = !box.hidden; b.textContent = `♻️ ${stats.had} hade du redan ${box.hidden ? "▾" : "▴"}`; };
    chips.append(b);
    setTimeout(() => chips.after(box), 0);
  }
  add(stats.dupe + stats.merged, "🔗 # dubbletter slogs ihop");
  add(stats.fixed, "✏️ # stavfel rättade");
  add(stats.articles, "🏷️ # fick artikel");
  add(stats.filled, "🧩 # fick svaret ifyllt");
  add(stats.tips, "💡 # tips om verb");
  add(stats.warn, "🟡 # att kolla");
  add(res.repl, "🔄 # uppdaterade");
  if (chips.childNodes.length) d.append(chips);
  const btns = el("div", "ib-dbtns");
  const prac = el("button", "ib-btn primary", "▶ Öva nu"); prac.type = "button";
  const show = el("button", "ib-btn", res.toDeck ? "🗂️ Visa kortleken" : "📝 Visa korten"); show.type = "button";
  const undo = el("button", "ib-btn ghost", "↶ Ångra"); undo.type = "button";
  prac.onclick = () => {
    S.close();
    if (res.deck && typeof klPracticeDeck === "function") showPracticeMenu(klPracticeDeck(res.deck.id));
    else showPracticeMenu(myCardsDeck(res.made.length ? res.made.filter(cd => cards.includes(cd)) : cards));
  };
  show.onclick = () => { S.close(); if (res.toDeck && res.deck && typeof showKortlek === "function") showKortlek(res.deck.id); else showMyCards(); };
  undo.onclick = async () => {
    const ok = await confirmDialog({ title: "Ångra importen?", text: "Korten som lades till tas bort igen.", ok: "Ångra", cancel: "Behåll", icon: "↶" });
    if (!ok) return;
    ibUndo(res.undo); ibHistMark(res.histId); ibHistRefresh(); toast("↶ Importen är ångrad"); S.close(); showInbox();
  };
  if (!res.added && !res.repl) prac.classList.add("hidden");
  btns.append(prac, show, undo);
  d.append(btns);
  S.body.append(d);
  // Fyll ringen och räkna upp
  const fg = ring.querySelector(".fg"), C = 2 * Math.PI * 50;
  fg.style.strokeDasharray = C; fg.style.strokeDashoffset = C;
  const t0 = performance.now(), D = animOn() ? 1400 : 0;
  const step = now => {
    const k = D ? Math.min(1, (now - t0) / D) : 1, e = 1 - Math.pow(1 - k, 3);
    pn.textContent = Math.round(pct * e);
    fg.style.strokeDashoffset = C * (1 - pct / 100 * e);
    if (k < 1) requestAnimationFrame(step); else ring.classList.add("full");
  };
  requestAnimationFrame(step);
}

// =====================================================================
//  Matte: Smart import gör ett kapitel med uppgifter (samma som "Nytt kapitel" i matten)
//  Allt i korgen läses som text (foton och PDF:er läses av), varje del blir ett delkapitel med
//  exempeluppgifter, och AI:n gör kartan med färdigheter och E-, C- och A-uppgifter.
// =====================================================================
async function ibMathText(it, onStep) {
  switch (it.kind) {
    case "text": return String(it.data.text || "");
    case "pairs": return it.data.pairs.map(p => [p.sv, p.es].filter(Boolean).join(" = ")).join("\n");
    case "book": return [it.data.book && `Bok: ${it.data.book}`, it.data.chapter && `Kapitel: ${it.data.chapter}`, it.data.about && `Handlar om: ${it.data.about}`].filter(Boolean).join("\n");
    case "img": case "pdf": {
      const local = typeof photoLocalPdf === "function" ? await photoLocalPdf(it.data.it) : null;
      if (local) return local;
      if (!ibAiOk()) throw new Error(it.kind === "pdf" ? "PDF:en är inskannad – att läsa den behöver AI:n" : "Att läsa av en bild behöver AI:n");
      onStep?.("Läser av…");
      const ai = aiConfig();
      const r = await fetchJson(ai.url.replace(/\/+$/, ""), { method: "POST", headers: aiHeaders(ai),
        body: JSON.stringify({ mode: "ocr", images: it.kind === "img" ? [it.data.it.data] : [], pdfs: it.kind === "pdf" ? [it.data.it.data] : [], job: aiJob("import"), cfg: aiCfgPayload() }) }, it.kind === "pdf" ? 420000 : 150000);
      const t = String(r?.text || "").trim();
      if (!t) throw new Error("tomt svar – hittade ingen text");
      return t;
    }
    case "link": {
      onStep?.("Hämtar länken…");
      const r = await ibFetchLink(it.data.url);
      if (r?.kind === "text") return String(r.text || "");
      if (r?.kind === "file" && r.b64) {
        const bin = atob(r.b64), bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        return ibMathText(await ibReadFile(new File([bytes], r.name || "fil", { type: r.mime || "" })), onStep);
      }
      throw new Error("Hittade inget att läsa på länken");
    }
  }
  return "";
}
async function ibRunMath(S, items) {
  const reads = new Array(items.length), texts = new Array(items.length).fill("");
  S.phase(0); S.pct(3);
  S.text(items.length === 1 ? `Läser ${items[0].label.toLowerCase()}…` : `Läser ${items.length} delar…`);
  let done = 0;
  await ibPool(items.map((it, i) => async () => {
    if (S.cancelled) return;
    S.item(i, "busy", "läser…");
    const t0 = performance.now();
    try {
      const t = (await ibMathText(it, st => S.item(i, "busy", st.toLowerCase()))).trim();
      texts[i] = t.slice(0, 8000);
      reads[i] = { terms: [], expected: 0, found: 0, miss: t ? null : "ingen text" };
      ibLog(`Del ${i + 1}: ${t.length} tecken text på ${((performance.now() - t0) / 1000).toFixed(1)} s`);
      S.item(i, t ? "done" : "warn", t ? `${t.length > 999 ? Math.round(t.length / 100) / 10 + " k" : t.length} tecken` : "ingen text");
    } catch (e) {
      const why = ibErrText(e);
      ibLog(`Del ${i + 1}: FEL – ${String(e?.message || e).slice(0, 200)}`);
      reads[i] = { terms: [], expected: 0, found: 0, miss: "kunde inte läsas" + (why ? ` – ${why}` : ""), failed: true, why: why || "kunde inte läsas", retry: ibRetryable(e) };
      S.item(i, "warn", "kunde inte läsas" + (why ? ` – ${why}` : ""));
    }
    done++; S.pct(5 + 45 * done / items.length);
  }), 3);
  if (S.cancelled) return;
  const parts = items.map((it, i) => ({ it, text: texts[i] })).filter(p => p.text);
  if (!parts.length) return ibFail(S, reads, items);
  // Nytt kapitel eller lägg till i ett du har?
  const chs = typeof mathChapters === "function" ? mathChapters() : [];
  const guess = ibGuessName(items, reads) || "Nytt kapitel";
  const nameIn = el("input", "ib-in ib-deckname"); nameIn.value = guess; nameIn.maxLength = 60;
  const nameF = el("label", "ib-deckname-f"); nameF.append(el("span", "", "🗺️ Kapitlets namn – nytt eller ett du har"), nameIn);
  const st = el("small", "ib-deckstate"), chips = el("div", "ib-deckchips");
  const match = () => chs.find(ch => sameText(ch.title, nameIn.value.trim()));
  const upd = () => {
    const ex = match();
    st.textContent = ex ? `✓ Finns redan – uppgifterna läggs till i ”${ex.title}”` : nameIn.value.trim() ? "✨ Ett nytt kapitel skapas" : "";
    st.classList.toggle("old", !!ex);
    chips.querySelectorAll(".ib-deckchip").forEach(b => b.classList.toggle("on", !!ex && b.dataset.id === ex.id));
  };
  chs.slice(-8).reverse().forEach((ch, i) => {
    const b = el("button", "ib-deckchip", ch.title); b.type = "button"; b.dataset.id = ch.id; b.style.setProperty("--i", i);
    b.onclick = e => { e.preventDefault(); nameIn.value = ch.title; upd(); };
    chips.append(b);
  });
  nameIn.oninput = upd;
  const box = el("div", "ib-deckbox"); box.append(nameF);
  if (chs.length) box.append(el("small", "ib-deckchips-h", "Dina kapitel:"), chips);
  box.append(st); upd();
  const ans = await ibAsk(S, { mood: "happy", say: `Jag har läst ${parts.length} ${parts.length === 1 ? "sak" : "saker"}. Nu gör jag uppgifter av det!`,
    title: "Vilket kapitel?", pre: box,
    options: [{ label: "🧠 Gör kapitlet", value: "go", sub: "AI:n delar in det i färdigheter med E-, C- och A-uppgifter" }, { label: "✋ Avbryt", value: "cancel", sub: "Inget görs – korgen finns kvar" }] });
  if (S.cancelled) return;
  if (ans.value === "cancel") { S.cancelled = true; S.close(); return; }
  const existing = match() || null;
  const title = nameIn.value.trim() || guess;
  const newSubs = parts.map(p => ({ title: String(p.it.label || "").slice(0, 60), examples: p.text }));
  const src = existing
    ? { ...(existing.src || { title: existing.title, overview: "", subs: existing.sections.map(s => ({ title: s.title, examples: s.examples || "" })) }), title: existing.title }
    : { title, overview: "", subs: [] };
  src.subs = [...(src.subs || []).filter(s => s.title || s.examples), ...newSubs];
  ibLog(`Matte: ${existing ? "lägger till i ”" + existing.title + "”" : "nytt kapitel ”" + title + "”"}, ${src.subs.length} delkapitel`);
  // AI:n gör kartan
  S.restore(); S.phase(2); S.pct(60);
  S.text(`${mName()} delar in kapitlet i färdigheter…`);
  const tips = ["Hittar färdigheterna…", "Sätter E-, C- och A-nivåer…", "Gör uppgifter…", "Nästan klart…"];
  let ti = 0; const timer = setInterval(() => { if (!S.cancelled) { S.text(tips[ti = Math.min(tips.length - 1, ti + 1)]); S.pct(Math.min(95, 60 + ti * 9)); } }, 7000);
  let ch;
  const t0 = performance.now();
  try {
    const r = await mathAi("mathMap", { title: src.title, overview: src.overview || "", subs: src.subs }, 180000);
    if (S.cancelled) return;
    ch = mathSaveAnalyzed(src, existing, r);
    ibLog(`Matte: kartan klar på ${((performance.now() - t0) / 1000).toFixed(1)} s – ${ch.sections.length} delkapitel, ${ch.sections.reduce((n, s) => n + s.skills.length, 0)} färdigheter`);
  } finally { clearInterval(timer); }
  sfx("complete");
  ibLeftovers(items, reads);
  // Klart
  S.clear(); S.mode("done"); S.finished = true; S.x.textContent = "Stäng"; S.steps(2, false, "Uppgifterna är klara");
  const d = el("div", "ib-done");
  if (typeof obConfetti === "function") d.append(obConfetti());
  const nK = ch.sections.reduce((n, s) => n + s.skills.length, 0);
  d.append(el("div", "ib-fail-ic", "🗺️"), el("h2", "", existing ? `${ch.title} är uppdaterat` : `${ch.title} är klart`),
    el("p", "muted", `${ch.sections.length} ${ch.sections.length === 1 ? "delkapitel" : "delkapitel"} · ${nK} ${nK === 1 ? "färdighet" : "färdigheter"} med E-, C- och A-uppgifter`));
  const list = el("div", "ib-math-secs");
  ch.sections.slice(0, 6).forEach((sec, i) => { const r = el("div", "ib-math-sec"); r.style.setProperty("--i", i); r.append(el("b", "", sec.title), el("small", "", `${sec.skills.length} ${sec.skills.length === 1 ? "färdighet" : "färdigheter"}`)); list.append(r); });
  d.append(list);
  const miss = reads.map((r, i) => r?.failed ? `${items[i].icon} ${items[i].label}: ${r.miss}` : null).filter(Boolean);
  if (miss.length) { const ul = el("ul", "ib-miss"); miss.forEach(m => ul.append(el("li", "", m))); d.append(el("p", "muted", "Det här gick inte att läsa (det ligger kvar i korgen):"), ul); }
  const btns = el("div", "ib-dbtns");
  const go = el("button", "ib-btn primary", "▶ Börja öva"); go.type = "button";
  go.onclick = () => { S.close(); const n = mathNextNode(mathChapter(ch.id)); if (n) mathStartNode(ch.id, n.id); else mathGoMap(); };
  const map = el("button", "ib-btn", "🗺️ Visa kartan"); map.type = "button";
  map.onclick = () => { S.close(); mathSetCur(ch.id); mathGoMap(); };
  btns.append(go, map);
  d.append(btns, ibLogBtn());
  S.body.append(d);
}
