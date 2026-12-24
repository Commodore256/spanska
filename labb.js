"use strict";
// =====================================================================
//  Minimalist – originaltemat (hette Labb förut). ⚙ → Tema → Startsida. "app.homeTpl" = "labb", eller inget valt.
//  Allt i appen får samma lugna stil som startsidan i Färgglad: enfärgade ytor, och färgen bara i ikoner och rubriker.
//  · Räknas som Färgglad i resten av koden (homeTpl() svarar "farg"), så alla funktioner fungerar likadant.
//  · Utseendet ligger i labb.css och gäller bara när <html> har data-labb. De andra temana ändras inte.
//  · Emojis i menyer och på knappar visas som ritade ikoner (labb-ikoner.js). Texten ligger kvar, dold.
// =====================================================================
function lbOn() { return !["farg", "classic", "widgets"].includes(load("app.homeTpl", null)); }   // även för alla som inte har valt något
let lbWas = false;

// ---------- På och av ----------
const lbRealRoot = fgApplyRoot;
fgApplyRoot = function () {
  lbRealRoot();
  const on = lbOn(), r = document.documentElement;
  lbLesson();
  if (on === lbWas) return;
  lbWas = on;
  if (typeof applyBg === "function") applyBg();   // toppraden kan vara genomskinlig i de andra temana, men aldrig här
  lbSkinNote(); requestAnimationFrame(lbFit);
  if (typeof skinApply === "function") skinApply();   // knapparna mäts (färgen blir ikonens och rubrikens färg)
  if (on) { lbWalk(document.body); lbPage(currentView); } else lbUnwrap();
};
// Övningarna i Äventyret ser ut som i de andra temana. Bara ikonerna uppe till höger (blixt, hoppa, ljud, mikrofon, XP) är Labbs.
const LB_LES = ".adv-toggle, .fx-hud";
const lbInLesson = () => document.body.classList.contains("adv-lesson");
function lbLesson() {
  const r = document.documentElement, on = lbOn(), les = on && lbInLesson(), had = r.hasAttribute("data-lbles");
  if (on && !les) r.dataset.labb = "1"; else delete r.dataset.labb;
  if (les) r.dataset.lbles = "1"; else delete r.dataset.lbles;
  return had && on && !les;
}
new MutationObserver(() => { if (lbLesson()) lbWalk(document.body); }).observe(document.body, { attributes: true, attributeFilter: ["class"] });
// Knapptemana (Midnatt, Pastell …) gäller inte i Labb. Mätningen av knapparnas färg måste däremot vara på.
const lbRealSkin = skinTheme, lbRealApply = skinApply;
skinTheme = function () { return lbOn() ? SKINS[0] : lbRealSkin(); };
skinApply = function () {
  lbRealApply();
  if (!lbOn()) return;
  document.documentElement.dataset.ol = "off";
  if (!skOn) { skOn = true; requestAnimationFrame(() => skScan()); }
};

// ---------- Emojis → ritade ikoner ----------
const LB_RX = new RegExp("(?:" + Object.keys(LB_EMO).sort((a, b) => b.length - a.length).join("|") + ")[\\uFE0F\\u{1F3FB}-\\u{1F3FF}]*", "gu");
const LB_EMOT = new RegExp("[" + Object.keys(LB_EMO).join("") + "⌨]", "u"), LB_TEST = new RegExp("[" + Object.keys(LB_EMO).join("") + "⌨" + Object.keys(LB_GLY).join("") + "]", "u");
// Ett ensamt tecken (✕ ‹ › ✓ …): bara när det är det enda i sin ruta. Matten och rättningen har tecken som är text.
const LB_GONE = new RegExp("^\\s*[" + Object.keys(LB_GLY).join("") + "]\\s*$", "u"), LB_GSKIP = ".mk, .mch-sym-b, .mp-tool, .ml, .kg, .cs-card, kbd, .box, .math, .mview, .mm-stars, svg";
const lbLone = n => LB_GONE.test(n.nodeValue) && n.parentElement.childNodes.length === 1 && !n.parentElement.closest(LB_GSKIP);
// Text som användaren eller AI:n har skrivit lämnas i fred
const LB_SKIP = ".adv-path-col, .adv-stats, .adv-banner, .adv-label, .adv-pop, .mk, script, style, textarea, input, select, title, svg, [contenteditable], .chat-bubble, .rd-text, .kt-rec, .ib-log-pre, .lb-i, .flag-ic, .fx-layer, .word-text, .card-text, .crd-t";
// Övningarna i Öva har egna ikoner (samma emoji används till flera av dem)
const LB_MODE = { srs: "repeat:teal", cards: "cards", hard: "weight", mc: "choice", memory: "tiles", cardgame: "hand:red", write: "keys", sentence: "pen", verbs: "letters", essay: "note", listen: "phones", speak: "mic", phone: "phone", read: "book" };
const LB_ALT = { "💪": "weight", "🎧": "phones" };
function lbName(emo, host) {
  const k = emo.replace(/[\uFE0F\u{1F3FB}-\u{1F3FF}]/gu, "");
  if (host.classList.contains("pm-icon")) { const m = host.closest("[data-mode]")?.dataset.mode; if (LB_ALT[k]) return LB_ALT[k]; if (LB_MODE[m]) return LB_MODE[m]; }
  return LB_EMO[k];
}
// Långa listor (Mina ord): raderna får sina ikoner först när de är på väg att synas. Annars blir hundratals kort sega.
const LB_ROW = ".card-list > li", LB_WAIT = "lb-wait";
const lbSeen = new IntersectionObserver(list => {
  for (const e of list) if (e.isIntersecting) { lbSeen.unobserve(e.target); e.target.classList.remove(LB_WAIT); if (lbWas) lbWalk(e.target, true); }
}, { rootMargin: "500px 0px" });
function lbWalk(root, now = false) {
  if (root.nodeType !== 1 || !LB_TEST.test(root.textContent) || root.closest(LB_SKIP)) return;
  if (!now) {
    if (root.closest("." + LB_WAIT)) return;
    const rows = root.matches(LB_ROW) ? [root] : root.querySelectorAll(LB_ROW);
    for (const r of rows) if (!r.querySelector(".lb-i")) { r.classList.add(LB_WAIT); lbSeen.observe(r); }
    if (root.matches("." + LB_WAIT)) return;
  }
  const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: n => (LB_EMOT.test(n.nodeValue) || lbLone(n)) && !n.parentElement?.closest(LB_SKIP) && (now || !n.parentElement?.closest("." + LB_WAIT)) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT
  });
  const nodes = [], les = lbInLesson();
  while (tw.nextNode()) if (!les || tw.currentNode.parentElement.closest(LB_LES)) nodes.push(tw.currentNode);
  for (const n of nodes) {
    const txt = n.nodeValue, frag = document.createDocumentFragment(), host = n.parentElement;
    if (lbLone(n)) {
      const s = document.createElement("span"), t = document.createElement("span");
      s.className = "lb-i lb-g"; s.innerHTML = lbGly(txt.trim()); t.className = "lb-t"; t.textContent = txt; s.append(t);
      n.replaceWith(s); host.classList.add("lb-gh"); continue;
    }
    let last = 0;
    for (const m of txt.matchAll(LB_RX)) {
      const name = lbName(m[0], host); if (!name) continue;
      const s = document.createElement("span"), t = document.createElement("span");
      s.className = "lb-i"; s.innerHTML = lbSvg(name); t.className = "lb-t"; t.textContent = m[0]; s.append(t);
      if (m.index > last) frag.append(txt.slice(last, m.index));
      frag.append(s); last = m.index + m[0].length;
    }
    if (!last) continue;
    if (last < txt.length) frag.append(txt.slice(last));
    n.replaceWith(frag);
  }
}
function lbUnwrap() {
  lbSeen.disconnect(); document.querySelectorAll("." + LB_WAIT).forEach(r => r.classList.remove(LB_WAIT));
  document.querySelectorAll(".lb-i").forEach(s => s.replaceWith(s.textContent)); document.querySelectorAll(".lb-gh").forEach(x => x.classList.remove("lb-gh"));
  view.querySelectorAll(".lb-s").forEach(s => s.remove());
}
(function lbWatch() {
  let todo = new Set(), queued = 0;
  const run = () => { queued = 0; const a = [...todo]; todo = new Set(); if (lbOn()) for (const r of a) if (r.isConnected) lbWalk(r); };
  new MutationObserver(list => {
    if (!lbWas) return;
    for (const m of list) {
      if (m.type === "characterData") { const p = m.target.parentElement; if (p && LB_TEST.test(m.target.nodeValue)) todo.add(p); continue; }
      if (m.target.classList?.contains("lb-gh") && !m.target.querySelector(":scope > .lb-g")) m.target.classList.remove("lb-gh");
      for (const n of m.addedNodes) {
        if (n.nodeType === 3) { if (LB_TEST.test(n.nodeValue) && n.parentElement) todo.add(n.parentElement); }
        else if (n.nodeType === 1 && !n.classList.contains("lb-i") && LB_TEST.test(n.textContent)) todo.add(n);
      }
    }
    if (todo.size && !queued) queued = requestAnimationFrame(run);
  }).observe(document.body, { childList: true, subtree: true, characterData: true });
})();

// ---------- Titeln i toppraden: mindre text om den inte får plats, i stället för "Fota och öv…" ----------
function lbFit() {
  const t = titleEl; t.style.removeProperty("font-size");
  if (!lbOn() || !t.clientWidth || t.scrollWidth <= t.clientWidth + 1) return;
  const px = parseFloat(getComputedStyle(t).fontSize);
  t.style.fontSize = Math.max(12, Math.floor(px * t.clientWidth / t.scrollWidth * 10) / 10 - 0.2) + "px";
}
new MutationObserver(lbFit).observe(titleEl, { childList: true, characterData: true, subtree: true });
addEventListener("resize", lbFit);

// ---------- Sidorna ----------
// Smart pluggande: regnbågsringen från Smart import med orden som sitter ihop i mitten
const LB_SMART = `<span class="lb-ring" aria-hidden="true"><i></i><svg viewBox="0 0 64 64"><g transform="translate(32 33.5) scale(.7) translate(-32 -32)"><path d="M13 49L22 31L32 51L43 29L52 47M22 31L32 13L43 29"/><circle cx="13" cy="49" r="5.6"/><circle cx="22" cy="31" r="6.2"/><circle cx="32" cy="51" r="5.6"/><circle cx="43" cy="29" r="6.2"/><circle cx="52" cy="47" r="5.6"/><circle cx="32" cy="13" r="7.6"/></g></svg></span>`;
function lbSmart(x) { if (x && lbOn() && !x.querySelector(".lb-ring")) x.insertAdjacentHTML("beforeend", LB_SMART); }
function lbPage(name) {
  if (!lbOn()) return;
  document.body.dataset.lbv = name || ""; lbFit();
  if (name === "settings") lbGroups(view.querySelector("section.settings"));
  if (name === "skin") lbSkinNote();
  if (name === "practice") {
    view.querySelectorAll(".sm-ic-wrap").forEach(lbSmart);
    lbBig([[".pm-exam .pv-home-ic", "exam"], [".tst-pmhard .pv-home-ic", "redcard"], [".pm-forhor .pv-home-ic", "quiz"]]);
  }
}
// Temasidan: knapptemana (Midnatt, Pastell …) syns inte i Labb. Det står där, så att man inte undrar varför inget händer.
function lbSkinNote() {
  const page = view.querySelector(".skin-page"); if (!page) return;
  page.querySelector(".lb-note")?.remove();
  page.classList.toggle("lb-nosk", lbOn());
  if (lbOn()) page.querySelector(".tpl-box")?.after(el("p", "lb-note", "Minimalist har sina egna knappar. Knapptemana här under märks först när du väljer ett annat tema på startsidan."));
}
// Stora ikoner som var egna bilder i en vit ruta: vår ikon läggs bredvid och den gamla göms (labb.css)
function lbBig(list, root = view) {
  for (const [sel, name] of list) root.querySelectorAll(sel).forEach(x => { if (!x.querySelector(":scope > .lb-s")) x.insertAdjacentHTML("beforeend", lbSvg(name)); });
}
// Inställningarna: varje rubrik blir ett eget block med rundade hörn. Raderna flyttas inte, de får bara veta om de ligger först eller sist.
// En del rader dyker upp först när kontot har svarat (AI-taket, Hantera konton, Beta …). Då räknas blocken om.
function lbGroups(sec) {
  if (!sec) return;
  const set = (x, c, on) => { if (x.classList.contains(c) !== on) x.classList.toggle(c, on); };
  let run = [];
  const all = new Set();
  const end = () => { run.forEach((x, i) => { all.add(x); set(x, "lb-row", true); set(x, "lb-first", i === 0); set(x, "lb-last", i === run.length - 1); }); run = []; };
  const walk = box => {
    for (const x of box.children) {
      if (getComputedStyle(x).display === "none" || !x.getClientRects().length) continue;
      if (x.matches(".own-only, .no-acct")) { const own = !!x.querySelector(":scope > h2"); if (own) end(); walk(x); if (own) end(); continue; }
      if (x.matches(".setting-row, .kd-btn, .sfx-test-row")) run.push(x); else end();
    }
  };
  walk(sec); end();
  sec.querySelectorAll(".lb-row").forEach(x => { if (!all.has(x)) ["lb-row", "lb-first", "lb-last"].forEach(c => set(x, c, false)); });
  if (sec._lb) return;
  let t = 0;
  sec._lb = new MutationObserver(() => { clearTimeout(t); t = setTimeout(() => { if (lbOn() && sec.isConnected) lbGroups(sec); }, 30); });
  sec._lb.observe(sec, { attributes: true, attributeFilter: ["class", "hidden", "style"], childList: true, subtree: true });
}
(function lbHooks() {
  const prev = typeof klViewChange === "function" ? klViewChange : null;
  window.klViewChange = function (name) {
    if (prev) prev(name);
    if (lbOn()) { setTimeout(() => { if (currentView === name) lbPage(name); }, 0); setTimeout(() => { if (currentView === name) lbPage(name); }, 250); }
  };
  window.addEventListener("storage", e => { if (e.key && e.key.endsWith("app.homeTpl")) fgApplyRoot(); });
  setTimeout(fgApplyRoot, 0);
})();
fgApplyRoot();
