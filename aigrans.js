"use strict";
// =====================================================================
//  🔋 Popupen när AI-gränsen är nådd: plugga vidare utan AI, vänta eller uppgradera
// =====================================================================
// Alla AI-anrop går genom fetchJson (app.js). Svarar servern med koden "limit" kommer popupen, vilket läge man än är i.
// Har man Premium, eller om det är hela appens tak som är nått, hjälper det inte att uppgradera. Då visas bara när AI:n är tillbaka.
// =====================================================================
const LM_SEEN = {};   // samma popup kommer inte igen i samma läge förrän efter tio minuter
let lmOpen = false;
const LM_TITLE = { ai: "Din AI-gräns är nådd", foto: "Dina foton är slut", import: "Dina importer är slut", prov: "Dina prov är slut", provratt: "Du kan inte rätta fler prov nu", day: "Din AI är slut för i dag", app: "AI:n vilar just nu" };
// Servern säger vad som är slut i klartext (worker.js: gate och LIMIT_MSG)
function lmKind(m) {
  return /veckans kostnadstak|pausad/.test(m) ? "app" : /för i dag/.test(m) ? "day" : /inga foton|^Foton/.test(m) ? "foto" : /inga importer|^Importer/.test(m) ? "import" : /inga prov|^Prov/.test(m) ? "prov" : /rättat så många/.test(m) ? "provratt" : "ai";
}
function lmHit(msg) {
  const kind = lmKind(msg), key = kind + "|" + currentView, now = Date.now();
  if (lmOpen || now - (LM_SEEN[key] || 0) < 600000 || document.body.classList.contains("exam-mode")) return;
  lmOpen = true; LM_SEEN[key] = now;
  lmShow(kind, msg).catch(e => { lmOpen = false; console.warn("Popupen för AI-gränsen:", e); });
}
async function lmShow(kind, msg) {
  const me = ktMe(), basic = !!me && me.role !== "admin" && me.tier === "basic";
  const P = basic && kind !== "app" && kind !== "day" ? (await ktUsage())?.plans : null;
  // Vänta tills en annan ruta eller ett samtal är klart
  for (let i = 0; i < 40 && (document.hidden || document.querySelector(".mpop-bg, .cdlg-bg, .chest-bg, .fx-lvl") || document.body.classList.contains("ph-calling")); i++) await new Promise(r => setTimeout(r, 700));
  const when = (/i morgon|om en vecka|på \p{L}+dag/iu.exec(msg)?.[0] || "").toLowerCase();
  const till = !when ? "" : when === "om en vecka" ? "Vänta en vecka" : "Vänta till " + when.replace(/^på /, "");
  const bg = el("div", "cdlg-bg lm-bg"), box = el("div", "lm"), was = document.activeElement;
  box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-label", LM_TITLE[kind]); box.tabIndex = -1;
  const done = then => { lmOpen = false; bg.classList.remove("show"); document.removeEventListener("keydown", key, true); setTimeout(() => bg.remove(), 200); if (then) then(); else if (was?.isConnected) was.focus?.({ preventScroll: true }); };
  const key = e => {
    if (e.key === "Escape") { e.stopPropagation(); done(); }
    if (e.key !== "Tab") return;
    const f = [...box.querySelectorAll("button")], n = f.indexOf(document.activeElement);
    e.preventDefault(); f[(n + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
  };
  const btn = (cls, text, fn) => { const b = el("button", cls, text); b.type = "button"; b.onclick = fn; return b; };
  const ic = el("div", "lm-bat"); ic.setAttribute("aria-hidden", "true"); ic.innerHTML = "<i></i>".repeat(7);
  box.append(ic, el("h3", "", LM_TITLE[kind]), el("p", "lm-lead", kind === "app" ? "Det gäller alla som använder appen. Du kan fortsätta plugga utan AI så länge." : ["ai", "day"].includes(kind) ? "Du kan fortsätta plugga utan AI. Dina kort, övningar och spel fungerar som vanligt." : "Du kan fortsätta plugga. Dina kort, övningar och spel fungerar som vanligt."));

  const wait = btn("lm-opt", "", () => done());
  wait.append(el("b", "", till || "Vänta tills AI:n är tillbaka"), el("small", "", `Plugga vidare ${["ai", "day", "app"].includes(kind) ? "utan AI " : ""}så länge.${["app", "day"].includes(kind) ? "" : " Du får tillbaka lite varje natt."}`));
  if (P?.premium) {
    const p = P.premium, b = P.basic || {}, card = el("section", "lm-pro"), top = el("div", "lm-top"), mark = el("span", "pl-ic"), tt = el("div"), g = el("div", "lm-g");
    mark.innerHTML = PL_ICON.premium;
    tt.append(el("b", "", "Uppgradera till Premium"), el("small", "", p.price ? `${Math.round(p.price * P.kr)} kr i veckan` : "Mer av allt, varje vecka")); top.append(mark, tt);
    const tile = (id, n, name, now) => { const x = el("div", "lm-t" + (id === kind ? " hot" : "")); x.append(el("strong", "", n), el("span", "", name), el("small", "", now)); return x; };
    if (P.times > 1) g.append(tile("ai", String(P.times).replace(".", ",") + "×", "mer AI", "än i Basic"));
    for (const [id, name] of KT_AREAS) if (p[id] > (b[id] || 0)) g.append(tile(id, String(p[id]), name.toLowerCase(), `per vecka, nu ${b[id] || 0}`));
    const li = el("div", "lm-plus"); li.innerHTML = PL_CHECK; li.append(el("span", "", "En starkare AI på nästan allt"));
    card.append(top, g, li, btn("lm-go", "Se Premium", () => done(grPlans)));
    box.append(card, el("div", "lm-or", "eller"), wait);
  } else box.append(wait);
  bg.append(box); bg.onclick = e => { if (e.target === bg) done(); };
  document.body.append(bg); document.addEventListener("keydown", key, true);
  requestAnimationFrame(() => bg.classList.add("show")); box.focus({ preventScroll: true });
}
