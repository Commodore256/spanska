// =====================================================================
//  💎 Nivå (Basic/Premium) och 💰 kostnadsräknaren (Inställningar → AI-modeller)
//  Nivån skickas med i aiCfgPayload(), och workern väljer modeller efter den.
//  Workern räknar vad varje svar kostade och skickar det i svarshuvudet X-AI-Use. fetchJson() lämnar det till acNote().
//  Räknaren sparas per enhet och vecka ("app.aiCost.<enhet>") och synkas, så att alla enheter kan läggas ihop utan krockar.
// =====================================================================
const AC_TIERS = [["free", "Gratis", "Ingen AI. Så ser appen ut utan plan"], ["basic", "Basic", "Gratis-AI och Haiku. Sonnet tar det svåra"], ["premium", "Premium", "Sonnet på nästan allt, som det var förut"],
  // 🧪 TILLFÄLLIGT: testnivå som bara ägaren ser. Servern släpper inte igenom den för andra konton.
  ["premiumny", "Premium ny (test)", "Haiku börjar på foton, importer och korta rättningar. Resten som Premium"]];
const AC_COUNT = ["basic", "premium", "premiumny"];   // nivåerna som kostnaden räknas för
const AC_AREAS = { ord: "Ord och begrepp", chatt: "Chatten", rattning: "Rättningar", foto: "Fota och översätt", import: "Smart import", prov: "Prov",
  uppsats: "Uppsatser", matte: "Matte", prata: "Prata och uttal", larare: "Läraren", lasning: "Läsförståelse", aventyr: "Äventyr",
  anteckning: "Anteckningar", hjarna: "Hjärnan", ovrigt: "Övrigt", test: "Testsidan" };
const AC_KR = 10.5;          // kronor per dollar (december 2026), bara för "ungefär … kr"
const AC_PRE = "app.aiCost.", AC_WEEKS = 26;

function aiTier() {
  const me = typeof ktMe === "function" ? ktMe() : null;
  if (me && me.role !== "admin") return me.tier;   // vanliga konton: servern bestämmer, det här är bara till för visningen
  const t = load("app.aiTier", null);
  if (t === "basic" || t === "premium" || t === "premiumny" || t === "free") return t;
  return load("app.aiFirst", "free") === "claude" ? "premium" : "basic";   // det gamla valet "Gratis-AI först" = av
}

// ---------- Räknaren ----------
function acDevice() {
  let id = load("aicost.dev", null);   // utan synkat prefix: varje enhet har sitt eget
  if (!id) { id = Math.random().toString(36).slice(2, 8); save("aicost.dev", id); }
  return id;
}
function acWeek(d = new Date()) {      // måndagens datum
  const m = new Date(d.getFullYear(), d.getMonth(), d.getDate() - (d.getDay() + 6) % 7);
  return `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, "0")}-${String(m.getDate()).padStart(2, "0")}`;
}
// { "2026-12-21": { basic: { prov: [antal, miljondels dollar] }, premium: { … } } }
function acNote(head) {
  if (!head) return null;
  let u; try { u = JSON.parse(head); } catch { return null; }
  if (!u || !AC_AREAS[u.f] || !AC_COUNT.includes(u.t)) return null;
  const key = AC_PRE + acDevice(), all = load(key, {}) || {}, w = acWeek();
  const row = ((all[w] ||= {})[u.t] ||= {})[u.f] ||= [0, 0];
  row[0]++; row[1] += Math.max(0, Number(u.c) || 0);
  for (const k of Object.keys(all).sort().slice(0, -AC_WEEKS)) delete all[k];
  // Direkt i lagringen: räknaren följer med nästa synk i stället för att starta en egen för varje svar
  try { localStorage.setItem(key, JSON.stringify(all)); } catch { /* fullt */ }
  return u;
}
// Alla enheter ihop. week: null = allt
function acSum(week = null) {
  const out = Object.fromEntries(AC_COUNT.map(t => [t, {}]));
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (!k.startsWith(AC_PRE)) continue;
    for (const [w, tiers] of Object.entries(load(k, {}) || {})) {
      if (week && w !== week) continue;
      for (const t of AC_COUNT) for (const [f, r] of Object.entries(tiers?.[t] || {})) {
        if (!AC_AREAS[f] || !Array.isArray(r)) continue;
        const o = out[t][f] ||= [0, 0];
        o[0] += Number(r[0]) || 0; o[1] += Number(r[1]) || 0;
      }
    }
  }
  return out;
}
// Miljondels dollar → "$1.25", "$0.125", "$0.0125": två till fyra decimaler, fler ju mindre summan är
function acMoney(micro) {
  const d = (Number(micro) || 0) / 1e6;
  if (!d) return "$0.00";
  const a = Math.abs(d), sign = d < 0 ? "−" : "";
  return a < 0.00005 ? "under $0.0001" : sign + "$" + a.toFixed(a >= 0.9995 ? 2 : a >= 0.09995 ? 3 : 4);
}

function showAiCost() {
  titleEl.textContent = "Kostnad";
  render("tpl-aicost", "aicost");
  goBack = showSettings; reopen = showAiCost;
  const now = new Date(), last = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 7);
  const spans = [["Den här veckan", acWeek(now)], ["Förra veckan", acWeek(last)], ["Allt", null]];
  const tabs = $("#acTabs"), sum = $("#acSum"), list = $("#acList");
  const total = o => Object.entries(o).reduce((s, [, r]) => [s[0] + r[0], s[1] + r[1]], [0, 0]);
  const draw = i => {
    [...tabs.children].forEach((b, j) => { b.classList.toggle("on", i === j); b.setAttribute("aria-pressed", i === j); });
    const d = acSum(spans[i][1]);
    sum.innerHTML = ""; list.innerHTML = "";
    const shown = AC_TIERS.filter(([id]) => id === "basic" || id === "premium" || id === "premiumny" && (aiTier() === id || Object.keys(d[id]).length));
    sum.classList.toggle("three", shown.length > 2);
    for (const [id, name] of shown) {
      const [n, c] = total(d[id]), box = el("div", "ac-sum " + id);
      box.append(el("b", "", name), el("strong", "", acMoney(c)), el("small", "", n === 1 ? "1 AI-svar" : `${n} AI-svar`));
      sum.append(box);
    }
    const areas = Object.keys(AC_AREAS).filter(f => shown.some(([t]) => d[t][f]))
      .sort((a, b) => shown.reduce((s, [t]) => s + (d[t][b]?.[1] || 0) - (d[t][a]?.[1] || 0), 0));
    if (!areas.length) { list.append(el("p", "muted ac-empty", "Inget räknat här än. Använd appen som vanligt, så fylls det på.")); return; }
    const tb = el("table", "ac-tab"), hr = el("tr");
    hr.append(el("th", "", "Funktion"), ...shown.map(([, name]) => el("th", "", name.replace(" (test)", ""))));
    const th = el("thead"), bd = el("tbody"); th.append(hr); tb.append(th, bd);
    for (const f of areas) {
      const tr = el("tr"); tr.append(el("th", "", AC_AREAS[f]));
      for (const [t] of shown) {
        const r = d[t][f], td = el("td");
        if (r) td.append(el("b", "", acMoney(r[1])), el("small", "", `${r[0]} st · ${acMoney(r[1] / r[0])} per svar`)); else td.append(el("span", "muted", "–"));
        tr.append(td);
      }
      bd.append(tr);
    }
    list.append(tb);
  };
  spans.forEach(([t], i) => { const b = el("button", "at-tab", t); b.type = "button"; b.onclick = () => draw(i); tabs.append(b); });
  draw(0);
}

// ---------- Inställningar ----------
showSettings = (orig => function () {
  const r = orig.apply(this, arguments);
  const box = $("#tierBox"), go = $("#btnAiCost");
  if (box) for (const [id, name, info] of AC_TIERS) {
    const b = el("button", "tier-b " + id); b.type = "button";
    b.append(el("b", "", name), el("small", "", info));
    const paint = () => [...box.children].forEach(x => { const on = x.classList.contains(aiTier()); x.classList.toggle("on", on); x.setAttribute("aria-pressed", on); });
    b.onclick = () => { save("app.aiTier", id); paint(); toast(name + " är valt"); };
    box.append(b); paint();
  }
  if (go) go.onclick = showAiCost;
  return r;
})(showSettings);
