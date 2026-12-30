"use strict";
// =====================================================================
//  📊 Gränser och pris (⚙ → AI och kostnad → Gränser och pris). Bara för ägaren.
//  En plan i taget: pengar, antal per vecka och vad taket räcker till. Inget sparas förrän man trycker på Spara.
//  Taken ligger på servern (worker.js: adm "limits"). Snittet per fråga räknas i konto.js (ktMix).
// =====================================================================
const GR_PLANS = [["basic", "Basic"], ["premium", "Premium"]];
let grPlan = "basic";   // planen man tittade på senast
const grUsd = usd => "$" + (usd >= 0.1 || !usd ? usd.toFixed(2) : String(Number(usd.toFixed(usd >= 0.01 ? 3 : 4))).replace(/^(0\.\d)$/, "$10"));
const grNum = s => { const t = String(s).trim().replace(",", "."), n = Number(t); return t === "" || !Number.isFinite(n) || n < 0 ? NaN : n; };
const grShow = n => String(Math.round(n * 100) / 100).replace(".", ",");
const grStep = (key, n, dir) => key === "foto" ? 5 : key === "import" || key === "prov" ? 1 : (dir > 0 ? n < 1 : n <= 1) ? 0.1 : (dir > 0 ? n < 10 : n <= 10) ? 0.5 : 1;

async function showLimits() {
  if (!ktAdmin()) return showSettings();
  titleEl.textContent = "Gränser och pris";
  render("tpl-admin", "granser");
  goBack = showSettings; reopen = showLimits;
  const v = view.querySelector(".kt"); v.classList.add("gz"); v.append(el("p", "muted", "Hämtar …"));
  let d;
  try { d = await ktAdm("list"); } catch (e) { if (document.contains(v)) v.replaceChildren(el("p", "sn-note", "⚠ " + e.message), ktRowOf(ktBtn("Försök igen", "go", showLimits))); return; }
  if (!document.contains(v)) return;
  if (d.limits.weekUsd === undefined || !d.unit) { v.replaceChildren(el("p", "sn-note", "Servern är inte uppdaterad än. Klistra in nya worker.js i Cloudflare och tryck Deploy.")); return; }
  grDraw(v, d);
}

function grDraw(v, d) {
  const copy = o => JSON.parse(JSON.stringify(o)), S = copy(d.limits), kr = usd => { const k = usd * d.krPerUsd; return `${k.toFixed(k > 0 && k < 10 ? 1 : 0).replace(".", ",")} kr`; };
  let was = copy(d.limits);
  const get = (o, k) => { const [a, b] = k.split("."); return b ? o[a][b] : o[a]; }, set = (k, n) => { const [a, b] = k.split("."); if (b) S[a][b] = n; else S[a] = n; };
  const NAMES = { foto: "Foton", import: "Importer", prov: "Prov", usd: "Högsta AI-kostnad", price: "Pris" }, money = k => /usd$/i.test(k) || k.endsWith("price");
  const label = k => k === "weekUsd" ? "Hela appens tak" : `${KT_TIER[k.split(".")[0]]}: ${NAMES[k.split(".")[1]].toLowerCase().replace("ai", "AI")}`;
  const keys = ["weekUsd", ...GR_PLANS.flatMap(([t]) => ["usd", "price", "foto", "import", "prov"].map(k => t + "." + k))];
  const changed = () => keys.filter(k => get(S, k) !== get(was, k));
  const paints = [];

  // En rad: namn och förklaring till vänster, − talet + till höger
  const field = (key, name, info) => {
    const row = el("div", "gz-row"), tx = el("div", "gz-tx"), sm = el("small", "muted"), st = el("div", "gz-st"), i = el("input"), cash = money(key), kind = key.split(".").pop();
    tx.append(el("b", "", name), sm);
    i.type = "text"; i.inputMode = cash ? "decimal" : "numeric"; i.autocomplete = "off"; i.value = grShow(get(S, key)); i.setAttribute("aria-label", label(key) + (cash ? " i dollar per vecka" : " per vecka"));
    const put = n => { set(key, n); paint(); };
    i.oninput = () => { let n = grNum(i.value); if (!cash && n % 1) n = NaN; put(n); };
    i.onfocus = () => i.select();
    const btn = (t, dir) => { const b = el("button", "gz-b", t); b.type = "button"; b.setAttribute("aria-label", `${dir > 0 ? "Höj" : "Sänk"} ${label(key)}`);
      b.onclick = () => { const n = get(S, key), from = Number.isNaN(n) ? get(was, key) : n, next = Math.max(0, Math.round((from + dir * grStep(kind, from, dir)) * 100) / 100); i.value = grShow(next); put(next); }; return b; };
    const box = el("label", "gz-in" + (cash ? " cash" : "")); if (cash) box.append(el("span", "", "$")); box.append(i);
    st.append(btn("−", -1), box, btn("+", 1)); row.append(tx, st);
    paints.push(() => { const n = get(S, key), bad = Number.isNaN(n); row.classList.toggle("bad", bad); row.classList.toggle("new", !bad && n !== get(was, key)); i.setAttribute("aria-invalid", bad); sm.textContent = bad ? (cash ? "Skriv ett tal, till exempel 0,5" : "Skriv ett heltal") : info(n); });
    return row;
  };
  const line = (a, b, cls = "") => { const r = el("div", "gz-line " + cls); r.append(el("span", "", a), el("b", "", b)); return r; };

  // Hela appen
  const own = d.users.find(u => u.role === "admin")?.week || 0, app = ktBox("Hela appen"), meter = el("div"), all = el("div", "gz-all");
  app.append(meter, field("weekUsd", "Tak för hela appen", n => `${kr(n)} per vecka. När det är nått vilar AI:n för alla till måndag.`), all);
  const live = t => d.users.filter(u => u.role !== "admin" && !u.off && u.tier === t).length;
  paints.push(() => {
    const cap = S.weekUsd; if (Number.isNaN(cap)) return;
    meter.replaceChildren(ktMeter({ usd: own, total: d.week, cap: cap * 1e6 }));
    const worst = GR_PLANS.reduce((s, [t]) => s + live(t) * S[t].usd, 0);
    if (Number.isNaN(worst)) return all.replaceChildren();
    all.replaceChildren(line("Använt i dag", acMoney(d.today)), line(`Dina ${live("basic")} Basic och ${live("premium")} Premium kan kosta högst`, grUsd(worst)));
    if (worst > cap) all.append(el("p", "gz-note", "Det är mer än taket för hela appen. AI:n kan alltså ta slut för alla innan var och en har använt sin del."));
  });

  // Planen
  const plan = el("section", "kt-box gz-plan"), tabs = ktSeg(GR_PLANS, grPlan, id => { grPlan = id; for (const [t, p] of Object.entries(panes)) p.hidden = t !== id; }), panes = {};
  tabs.setAttribute("aria-label", "Plan");
  plan.append(tabs);
  for (const [t, N] of GR_PLANS) {
    const p = el("div", "gz-pane " + t), sum = el("div", "gz-sum"), use = el("div", "gz-use"), P = S[t], unit = a => d.unit[t][a], mix = ktMix(d, t); panes[t] = p; p.hidden = t !== grPlan;
    p.append(sum, el("h4", "", "Pengar per vecka"),
      field(t + ".usd", "Högsta AI-kostnad", n => `${kr(n)}. Sedan är AI:n slut för kontot tills mer fylls på.`),
      field(t + ".price", "Pris för användaren", n => n ? `${kr(n)} per vecka` : "Inte satt"),
      el("h4", "", "Antal per vecka"),
      ...KT_AREAS.map(([a, n]) => field(t + "." + a, n, k => `${grUsd(unit(a))}${d.real[t][a] ? "" : " (uppskattat)"} styck, högst ${grUsd(k * unit(a))}`)),
      el("h4", "", "Så räcker taket"), use);
    const why = el("details", "kt-info"), ul = el("ul", "kt-areas");
    why.append(el("summary", "", "Så är det räknat"), el("p", "", "Gränserna gäller en hel vecka och fylls på med en sjundedel varje natt. Ett nytt konto börjar med en full vecka, så de första sju dagarna kan det använda upp till nästan två tak. Det sista svaret kan gå lite över taket. Moms och betalavgifter är inte med."));
    if (KT_AREAS.some(([a]) => !d.real[t][a])) why.append(el("p", "", "Uppskattade priser byts mot riktiga när minst fem har gjorts på planen de senaste fyra veckorna."));
    if (mix.avg) {
      why.append(el("p", "", `En AI-fråga kostar i snitt ${grUsd(mix.avg)}, räknat på ${mix.n.toLocaleString("sv-SE")} frågor ${!mix.own ? "från dina konton de senaste fyra veckorna" : mix.users ? `(${mix.users} från dina konton, resten är dina egna)` : "som du själv har ställt"}.`));
      for (const r of mix.rows) { const li = el("li"); li.append(el("span", "", AC_AREAS[r.a] || r.a), el("small", "muted", r.share < 0.01 ? "under 1 %" : Math.round(100 * r.share) + " %"), el("b", "", grUsd(r.each / 1e6))); ul.append(li); }
      why.append(ul);
    }
    p.append(why); plan.append(p);
    paints.push(() => {
      if (Object.values(P).some(Number.isNaN)) { sum.replaceChildren(); use.replaceChildren(el("p", "muted small", "Rätta de röda rutorna så räknas det ut.")); return; }
      const tile = (a, b, c, cls = "") => { const x = el("div", cls); x.append(el("small", "", a), el("b", "", b), el("small", "", c)); return x; }, left = P.price - P.usd;
      sum.replaceChildren(tile("Användaren betalar", P.price ? grUsd(P.price) : "–", P.price ? kr(P.price) : "inte satt"), tile("AI:n kostar högst", grUsd(P.usd), kr(P.usd)),
        P.price ? tile(left >= 0 ? "Kvar till dig, minst" : "Förlust som mest", grUsd(Math.abs(left)), kr(Math.abs(left)), left >= 0 ? "win" : "loss") : tile("Kvar till dig", "–", "sätt ett pris först"));
      const parts = KT_AREAS.map(([a, n]) => [a, n, P[a] * unit(a)]), total = parts.reduce((s, x) => s + x[2], 0), rest = Math.max(0, P.usd - total), base = Math.max(P.usd, total) || 1, bar = el("div", "gz-bar"), leg = el("div", "gz-leg");
      for (const [a, n, usd] of [...parts, ["rest", "Chatt, ord och annat", rest]]) { const i = el("i", a); i.style.width = 100 * usd / base + "%"; bar.append(i); const l = el("div"); l.append(el("i", a), el("span", "", n), el("b", "", grUsd(usd))); leg.append(l); }
      bar.setAttribute("aria-hidden", "true"); use.replaceChildren(bar, leg);
      if (total > P.usd + 1e-9) use.append(el("p", "gz-note", `Alla antal tillsammans kostar ${grUsd(total)}, mer än taket. Höj taket eller sänk antalen om alla ska gå att använda.`));
      const ask = usd => { const k = Math.floor(usd / mix.avg + 1e-9); return (k >= 1000 ? Math.floor(k / 100) * 100 : k >= 100 ? Math.floor(k / 10) * 10 : k).toLocaleString("sv-SE"); };
      use.append(mix.avg ? el("p", "gz-ask", `${rest / mix.avg >= 2 ? `Det som blir över räcker till ungefär ${ask(rest)} frågor i veckan. ` : ""}Den som bara ställer frågor får ungefär ${ask(P.usd)}.`)
        : el("p", "muted small", `Hur många frågor det räcker till visas när minst ${KT_MIX_MIN} har ställts i ${N}. Hittills: ${mix.n}.`));
    });
  }

  // Spara: syns bara när något är ändrat
  const bar = el("div", "gz-save"), what = el("div", "gz-what"), undo = ktBtn("Ångra", "", () => { grDraw(v, { ...d, limits: was }); }), ok = ktBtn("Spara", "go", async () => {
    ok.disabled = undo.disabled = true;
    try { const r = await ktAdm("limits", { limits: S }); toast("Sparat"); if (document.contains(v)) grDraw(v, { ...d, limits: r.limits }); } catch (x) { toast("⚠ " + x.message); undo.disabled = false; paint(); }
  });
  bar.append(what, ktRowOf(undo, ok));
  paints.push(() => {
    const c = changed(), bad = c.some(k => Number.isNaN(get(S, k)));
    bar.hidden = !c.length; ok.disabled = bad;
    const f = (k, n) => money(k) ? "$" + grShow(n) : grShow(n);
    what.replaceChildren(el("b", "", bad ? "En ruta är inte rätt ifylld" : c.length === 1 ? "1 ändring" : `${c.length} ändringar`), ...c.filter(k => !Number.isNaN(get(S, k))).map(k => el("small", "", `${label(k)} ${f(k, get(was, k))} → ${f(k, get(S, k))}`)));
  });
  goBack = async () => {
    if (changed().length && !await confirmDialog({ title: "Kasta ändringarna?", icon: "📊", danger: true, ok: "Kasta", text: "Du har ändrat gränserna men inte sparat." })) return;
    showSettings();
  };
  const paint = () => paints.forEach(f => f());
  paint();
  const y = view.scrollTop; v.replaceChildren(plan, app, bar); view.scrollTop = y;
}
