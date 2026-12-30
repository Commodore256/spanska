// =====================================================================
//  ⚙ Inställningarna i grupper: en kort startsida och en undersida per grupp
//  Alla rader finns kvar i mallen tpl-settings och kopplas ihop som förut (app.js, konto.js, fx.js, bg.js …).
//  Här läggs de bara i ordning, och det som inte hör till sidan göms (st-off).
//  Gruppen "Bara för admin" läggs bara till för ägaren, och bara där går det att byta plan.
// =====================================================================
const ST_PAGES = { ova: "Övning", look: "Utseende", ljud: "Ljud", konto: "Konto och data", help: "Hjälp", ai: "AI och kostnad" };
const ST_CHILD = new Set(["konto", "planer", "admin", "beta", "feedback", "skin", "bg", "aicost", "aitest", "granser"]);   // tillbaka från dem: samma grupp som man kom ifrån
let stNow = "";

function stMenu(icon, name, info, run, cls = "") {
  const b = el("button", "kd-btn st-menu " + cls); b.type = "button";
  const t = el("span", "kd-btn-text"), go = el("span", "kd-btn-go"); go.dataset.ic = "arrow";
  t.append(el("b", "", name), el("small", "", info));
  b.append(el("span", "kd-btn-icon", icon), t, go);
  b.onclick = () => run();
  return b;
}
function stRow(name, info, ...right) {
  const r = el("div", "setting-row"), t = el("span", "setting-text");
  t.append(el("b", "", name)); if (info) t.append(info instanceof Node ? info : el("small", "muted", info));
  r.append(t, ...right); return r;
}
function stPlan(me) { return me.role === "admin" ? "Ägare" : (ktTrial(me) ? "Testar " : "") + KT_TIER[me.tier]; }

function stDraw(sec) {
  const q = s => sec.querySelector(s), row = s => q(s)?.closest(".setting-row, .kd-btn"), h = t => el("h2", "st-h", t);
  const me = ktMe(), admin = ktAdmin(), out = [], add = (...x) => out.push(...x.filter(Boolean)), go = p => () => stOpen(p);
  const arrow = (name, info, run) => stMenu("🔑", name, info, run);
  // Från rubriken och fram till nästa rubrik
  const block = re => { const a = [...sec.querySelectorAll(":scope > h2")].find(x => re.test(x.textContent.trim())), l = []; for (let x = a; x && (x === a || x.tagName !== "H2"); x = x.nextElementSibling) l.push(x); return l; };

  if (!stNow) {
    const p = stMenu(me ? "👤" : "👥", me ? me.name : "Delat konto", "", me ? showKonto : go("konto"), "st-me");
    const st = q("#acctStatus"); if (st) p.querySelector("small").replaceWith(st);   // synken skriver tiden här
    add(p, q("#aiMeter"));
    const count = q("#fbCount");
    if (admin) {
      const fb = stMenu("💬", "Läs feedback", "Svara och bocka av", showFeedback, "st-ad");
      if (count) fb.querySelector("b").append(" ", count);
      const t = h("Bara för admin"); t.classList.add("st-adh");
      add(t, stMenu("👥", "Hantera konton", "Bjud in, byt plan, stäng av", showAdmin, "st-ad"), fb,
        stMenu("💰", "AI och kostnad", "Gränser, pris, vad den har kostat", go("ai"), "st-ad"),
        stMenu("🧪", "Beta", "Klassrummet och nya funktioner", showBeta, "st-ad"));
    }
    const help = stMenu("❓", "Hjälp", admin || !me ? "Guide, uppdatera" : "Feedback, guide, uppdatera", go("help"));
    if (!admin && count) help.querySelector("b").append(" ", count);
    add(el("div", "st-gap"), stMenu("🎯", "Övning", "Dagsmål, repetition, rättning", go("ova")), stMenu("🎨", "Utseende", "Tema, bakgrund, mörkt läge", go("look")),
      stMenu("🔊", "Ljud", "Effekter, volym, klick", go("ljud")), stMenu("💾", "Konto och data", me ? "Lösenord, kopia, nollställ" : "Konto, kopia, nollställ", go("konto")), help);
  } else if (stNow === "ova") {
    add(h("Mål och repetition"), row("#goalInput"), row("#srToggle"), row("#focusToggle"),
      h("När du svarar"), row("#autoCheckToggle"), row("#autoNextToggle"), q("#autoNextSpeed"), row("#voiceToggle"),
      h("Förslag"), row("#obRedo"), q(".tst-setnote"),
      ...block(/^Flashcards/), ...block(/^Memory/), ...block(/^Övningsriktning/), ...block(/Experimentellt/));
  } else if (stNow === "look") {
    add(h("Färger"), q("#btnSkin"), q("#btnBg"), row("#darkToggle"), row("#animToggle"),
      h("Knapparna för AI och anteckningar"), row("#fabSmartToggle"), row("#btnFabReset"));
  } else if (stNow === "ljud") {
    const a = row("#fxSoundToggle"); add(a);
    for (let x = a?.nextElementSibling; x?.classList.contains("sfx-sub"); x = x.nextElementSibling) add(x);
  } else if (stNow === "konto") {
    if (me) {
      add(stRow("💎 Din plan", null, el("span", "st-val", stPlan(me))), arrow("Lösenord och enheter", "Mitt konto", showKonto),
        stRow("🔄 Synka", q("#acctStatus"), q("#btnSyncNow")), stRow("👤 Logga ut", "Bara på den här enheten", q("#btnLogout")));
    } else add(q("#acctBox"), ...sec.querySelectorAll(":scope > .no-acct"));
    add(el("div", "st-gap"), q("#backupBox"), el("div", "st-gap"), row("#btnReset"));
  } else if (stNow === "help") {
    if (!admin) add(q("#fbRow"));
    add(stRow("💡 Välkomstguiden", "Visa hela guiden igen", q("#obGuide")), row("#btnSetUpdate"));
  } else if (stNow === "ai" && admin) {
    const box = q(".own-only"), cost = q("#btnAiCost"), test = q("#btnAiTest"); box.querySelector("h2").textContent = "Prova appen som";
    for (const b of [cost, test]) b.closest(".setting-row").style.display = "none";   // samma sak finns som menyrader
    add(stMenu("📊", "Gränser och pris", "Vad Basic och Premium får använda och kostar", showLimits, "st-ad"), stMenu("💰", "Kostnad", "Vad AI:n har kostat per funktion", () => cost.click(), "st-ad"),
      stMenu("🧪", "Testa AI-modellerna", "Ställ samma fråga till alla och jämför", () => test.click(), "st-ad"), box);
  }
  const keep = new Set(out);
  for (const x of [...sec.children]) if (!keep.has(x)) x.classList.add("st-off");
  sec.append(...out);
}
// ⚙ uppe till höger leder alltid till startsidan för inställningarna
document.getElementById("btnSettings").onclick = () => { if (currentView !== "settings" || stNow) stOpen(""); };
function stOpen(p) { stNow = p; showSettings(p); }

showSettings = (orig => function (p) {
  if (typeof p !== "string") p = ST_CHILD.has(currentView) || currentView === "settings" ? stNow : "";
  if (p && (!ST_PAGES[p] || (p === "ai" && !ktAdmin()))) p = "";
  stNow = p;
  // Från en undersida eller en sida som hör hit: pilen på startsidan ska fortfarande leda dit man var före inställningarna
  const inside = ST_CHILD.has(currentView) || currentView === "settings", was = settingsBack;
  const r = orig.call(this), sec = view.querySelector("section.settings");
  if (inside) { settingsBack = was; goBack = reopen = was || showHome; }
  if (!sec) return r;
  // Rader som annars läggs till strax efteråt måste finnas innan raderna ordnas (de görs bara en gång)
  for (const f of [fxSettingsRow, tstSettings]) try { f(); } catch (e) { console.warn(e); }
  stDraw(sec);
  sec.dataset.st = p || "home";
  if (typeof klFillIcons === "function") klFillIcons();
  if (p) { titleEl.textContent = ST_PAGES[p]; goBack = () => stOpen(""); }
  return r;
})(showSettings);
