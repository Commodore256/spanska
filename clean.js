"use strict";
// =====================================================================
//  🧹 Städa korten med AI – billigt
//  • Appen letar själv upp kort som behöver städas (gratis):
//      – förklaringen innehåller sitt eget ord (ämnen), t.ex. "Kommanditdelägare är …"
//      – kortet är misstänkt likt ett annat kort (kan betyda samma sak)
//  • Bara de korten skickas till AI:n, 40 per anrop, med den billigaste modellen (workerläget cleanCards).
//  • AI:n skriver om förklaringarna utan ordet och grupperar kort som betyder samma sak.
//    Grupperna (lsKey "mcGroups") gör att de aldrig blir svarsalternativ till varandra.
//  • Ett kort som är kollat får en markering (c.cl = hash av kortet) och skickas inte igen
//    förrän det ändras. Ändringarna går att ångra.
// =====================================================================
const CL_BATCH = 40;
function clHash(c) {
  const s = (c.sv || "") + "|" + (c.es || "");
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}
// Korten som städas: Mina kort eller en kortlek (med underlekar)
function clScope(scope) {
  if (scope && scope.kl) {
    const list = klCards(), ids = new Set(klIds(scope.kl));
    return { list: list.filter(c => ids.has(c.deck) && c.sv && c.es), all: list, save: () => saveKlCards(list), back: () => showKortlek(scope.kl) };
  }
  return { list: cards.filter(c => c.sv && c.es), all: cards, save: saveCards, back: showMyCards };
}
// Vad är begreppet och vad är texten? Ämnen: sv = begrepp, es = förklaring. Språk: es = ordet, sv = översättningen.
function clTerm(c) { return isLanguage() ? c.es : c.sv; }
function clText(c) { return isLanguage() ? c.sv : c.es; }
function clNeedsFix(c) { return !isLanguage() && mcLong(c.es) && mcHasTerm(c.es, c.sv); }
// Misstänkt lika: delar viktiga ord, liknande stavning – eller redan lika enligt flervalsregeln
function clLoose(a, b) {
  const g = mcGroupOf(a.es);
  if (g && g === mcGroupOf(b.es)) return false;   // redan grupperade av AI:n
  for (const side of ["sv", "es"]) {
    const x = a[side] || "", y = b[side] || "";
    if (!x || !y) continue;
    if (mcSame(x, y)) return true;
    const X = stripAccents(mcNorm(x)), Y = stripAccents(mcNorm(y));
    if (!mcLong(x) && !mcLong(y)) {
      if (X.length >= 4 && Y.length >= 4 && similarity(X, Y) >= 0.6) return true;
      const wx = X.split(" ").filter(w => w.length >= 4), wy = new Set(Y.split(" ").filter(w => w.length >= 4));
      if (wx.some(w => wy.has(w))) return true;
    } else if (mcLong(x) && mcLong(y)) {
      const sx = mcStems(x), sy = mcStems(y), small = Math.min(sx.size, sy.size);
      if (small >= 2) { let n = 0; for (const s of sx) if (sy.has(s)) n++; if (n >= 2 && n / small >= 0.5) return true; }
    }
  }
  return false;
}
// Vilka kort ska skickas? Bara de som inte är kollade (eller har ändrats) och som har ett problem.
function clPlan(scope) {
  const S = clScope(scope), list = S.list;
  const fix = new Set(), similar = new Map();   // id → id:n på kort det liknar
  const fresh = list.filter(c => c.cl !== clHash(c));
  for (const c of fresh) {
    if (clNeedsFix(c)) fix.add(c.id);
    for (const d of list) {
      if (d === c || !clLoose(c, d)) continue;
      if (!similar.has(c.id)) similar.set(c.id, new Set());
      similar.get(c.id).add(d.id);
    }
  }
  const send = list.filter(c => fix.has(c.id) || similar.has(c.id));
  return { S, send, fix, similar, fresh };
}
async function clCall(batch, ref) {
  const ai = aiConfig();
  return fetchJson(ai.url.replace(/\/+$/, ""), {
    method: "POST", headers: aiHeaders(ai),
    body: JSON.stringify({ mode: "cleanCards", cfg: aiCfgPayload(), cards: batch, ref })
  }, 90000);
}
function clShort(c) { return (clTerm(c) + " = " + clText(c)).slice(0, 50); }

async function cleanCards(scope, btn) {
  if (!aiEnabled()) { aiStop("Koppla in AI:n i Inställningar först", "Städa kort"); return; }
  if (!navigator.onLine) { toast("Du är offline – AI:n behöver internet"); return; }
  const P = clPlan(scope);
  const nFix = P.send.filter(c => P.fix.has(c.id)).length, nSim = P.send.filter(c => P.similar.has(c.id)).length;
  if (!P.send.length) {
    // Inget att skicka – allt som är nytt är redan bra. Markera de nya korten som kollade.
    for (const c of P.fresh) c.cl = clHash(c);
    if (P.fresh.length) P.S.save();
    await confirmDialog({ title: "Korten är redan städade ✨", icon: "🧹", ok: "Bra!", cancel: "Stäng",
      text: `Inga av dina ${P.S.list.length} kort har en förklaring med sitt eget ord eller liknar ett annat kort. Inget behöver skickas till AI:n.` });
    return;
  }
  const calls = Math.ceil(P.send.length / CL_BATCH);
  const parts = [];
  if (nFix) parts.push(`${nFix} kort har en förklaring som innehåller sitt eget ord – AI:n skriver om dem`);
  if (nSim) parts.push(`${nSim} kort liknar andra kort – AI:n kollar om de betyder samma sak, så att de aldrig blir svarsalternativ till varandra`);
  const yes = await confirmDialog({ title: `Städa ${P.send.length} kort?`, icon: "🧹", ok: "Städa", cancel: "Avbryt",
    text: parts.join(". ") + `. Bara de här korten skickas i sin helhet (resten bara i kort form för jämförelse, ${calls} ${calls === 1 ? "anrop" : "anrop"} till den billigaste modellen). Du kan ångra ändringarna efteråt.` });
  if (!yes) return;
  const label = btn ? btn.querySelector("b") || btn : null, old = label ? label.textContent : "";
  if (btn) { btn.disabled = true; btn.classList.add("busy"); }
  const byId = new Map(P.S.list.map(c => [c.id, c]));
  const changed = [], groups = [];
  let failed = 0;
  try {
    for (let i = 0; i < P.send.length; i += CL_BATCH) {
      if (label) label.textContent = `Städar… ${Math.min(i + CL_BATCH, P.send.length)}/${P.send.length}`;
      const batch = P.send.slice(i, i + CL_BATCH);
      // Övriga kort följer med i kort form (bara för jämförelse), så att AI:n hittar synonymer bland alla kort.
      // Misstänkt lika kort först.
      const inBatch = new Set(batch.map(c => c.id)), refIds = new Set();
      for (const c of batch) for (const id of P.similar.get(c.id) || []) if (!inBatch.has(id)) refIds.add(id);
      for (const c of P.S.list) if (!inBatch.has(c.id)) refIds.add(c.id);
      const ref = [...refIds].slice(0, 300).map(id => ({ id, t: clShort(byId.get(id)) }));
      try {
        const r = await clCall(batch.map(c => ({ id: c.id, term: clTerm(c), text: clText(c), fix: P.fix.has(c.id) })), ref);
        if (r.error) throw new Error(r.error);
        for (const f of r.fixed || []) {
          const c = byId.get(f.id);
          if (!c || !P.fix.has(c.id) || isLanguage()) continue;
          const text = String(f.text || "").trim();
          if (!text || sameText(text, c.es)) continue;
          changed.push({ id: c.id, sv: c.sv, before: c.es, after: text });
          c.es = text;
        }
        for (const g of r.groups || []) groups.push(g.filter(id => byId.has(id)));
        for (const c of batch) c.cl = clHash(c);
      } catch (e) { failed += batch.length; console.warn("Städa korten:", e); }
    }
  } finally {
    if (btn) { btn.disabled = false; btn.classList.remove("busy"); if (label) label.textContent = old; }
  }
  // Grupperna: alla texter i en grupp får samma grupp-id (både fråga och svar)
  let nGroups = 0;
  if (groups.length) {
    const G = { ...mcGroups() };
    for (const g of groups) {
      const items = g.map(id => byId.get(id)).filter(Boolean);
      if (items.length < 2) continue;
      const keys = items.flatMap(c => [mcGKey(c.sv), mcGKey(c.es)]).filter(Boolean);
      const gid = keys.map(k => G[k]).find(Boolean) || "g" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      for (const k of keys) G[k] = gid;
      nGroups++;
    }
    mcGroupsSave(G);
  }
  // Alla nya kort har varit med (de flaggade i sin helhet, resten för jämförelse) – de är kollade nu
  if (!failed) for (const c of P.fresh) if (byId.get(c.id) === c) c.cl = clHash(c);
  P.S.save();
  clResult(scope, changed, nGroups, failed, P.S);
}

// Resultatet: vad som ändrades, med Ångra
function clResult(scope, changed, nGroups, failed, S) {
  const bg = el("div", "cdlg-bg"), box = el("div", "cdlg cl-res");
  box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true");
  box.append(el("div", "cdlg-icon", "🧹"), el("h3", "", changed.length || nGroups ? "Korten är städade!" : "Klart"));
  sfx(changed.length || nGroups ? "mastered" : "popup");
  const lines = [];
  lines.push(changed.length ? `${changed.length} ${changed.length === 1 ? "förklaring skrevs om" : "förklaringar skrevs om"} så att ordet inte syns.` : "Inga förklaringar behövde skrivas om.");
  lines.push(nGroups ? `${nGroups} ${nGroups === 1 ? "grupp" : "grupper"} med kort som betyder samma sak – de blir aldrig svarsalternativ till varandra.` : "Inga kort betydde samma sak.");
  if (failed) lines.push(`⚠ ${failed} kort kunde inte städas just nu – försök igen senare.`);
  box.append(el("p", "", lines.join(" ")));
  if (changed.length) {
    const ul = el("ul", "cl-list");
    for (const ch of changed) {
      const li = el("li");
      li.append(el("b", "", ch.sv), el("s", "", ch.before), el("span", "", ch.after));
      ul.append(li);
    }
    box.append(ul);
  }
  const row = el("div", "cdlg-row");
  const done = el("button", "btn good", "Klart");
  if (changed.length) {
    const undo = el("button", "btn secondary", "↩ Ångra ändringarna");
    undo.onclick = () => {
      const list = S.all, byId = new Map(list.map(c => [c.id, c]));
      for (const ch of changed) { const c = byId.get(ch.id); if (c && c.es === ch.after) { c.es = ch.before; c.cl = clHash(c); } }
      S.save();
      toast("↩ Förklaringarna är som förut");
      close();
    };
    row.append(undo);
  }
  row.append(done);
  box.append(row); bg.append(box); document.body.append(bg);
  requestAnimationFrame(() => bg.classList.add("show"));
  function close() { bg.classList.remove("show"); setTimeout(() => bg.remove(), 200); S.back(); }
  done.onclick = close;
  bg.onclick = e => { if (e.target === bg) close(); };
  done.focus();
}

// Knapparna: i Mina kort (bredvid Hitta dubletter) och i varje kortlek
(function cleanHook() {
  const prev = typeof klViewChange === "function" ? klViewChange : null;
  window.klViewChange = function (name) {
    if (prev) prev(name);
    if (name === "mycards") setTimeout(() => {
      const d = document.getElementById("btnDupes");
      if (!d || document.getElementById("btnClean")) return;
      const b = el("button", "btn-small clean-btn", "🧹 Städa korten");
      b.type = "button"; b.id = "btnClean";
      b.title = "AI:n skriver om förklaringar som innehåller sitt eget ord och hittar kort som betyder samma sak";
      b.onclick = () => cleanCards(null, b);
      d.after(b);
    }, 0);
  };
})();
function cleanKlButton(id) {
  const edit = document.getElementById("kdEdit");
  if (!edit || document.getElementById("kdClean")) return;
  const b = el("button", "kd-btn clean");
  b.id = "kdClean";
  const ic = el("span", "kd-btn-icon"); ic.dataset.ic = "broom";
  const tx = el("span");
  tx.append(el("b", "", "Städa korten med AI"), el("small", "", "Inga förklaringar med sitt eget ord – och inga svarsalternativ som betyder samma sak"));
  b.append(ic, tx);
  b.onclick = () => cleanCards({ kl: id }, b);
  edit.before(b);
  if (typeof klFillIcons === "function") klFillIcons();
}
