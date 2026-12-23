"use strict";
// =====================================================================
//  🎨 Tema för alla knappar och menyer
//  Varje färgglad knapp mäts när den dyker upp: vilken färg den har från början
//  (röd, orange, gul, grön, turkos, blå, lila, rosa). Ett tema byter sedan varje
//  färgfamilj mot sin egen färg – så knapparna blir inte alla likadana.
//  Dessutom: kantlinje av/på, tjocklek och färg (som "block outline" i Minecraft).
// =====================================================================
// Färgfamiljerna i ordning: röd, orange, gul, grön, turkos, blå, lila, rosa. Varje: [ljus, mörk, skugga]
const SKINS = [
  { id: "original", name: "Original", desc: "Färgglada knappar, som från början", mode: "orig" },
  { id: "outline", name: "Original outline", desc: "Mörkgrå knappar med färgad kant", mode: "line", surf: "#2b2825", text: "#f3eee7", line: "orig" },
  { id: "midnatt", name: "Midnatt", desc: "Mörkt, stilrent och lugnt", mode: "fill", text: "#ece7e1", pal: [
    ["#3b2c31", "#2a2024", "#130e10"], ["#3c3129", "#2a221c", "#130f0c"], ["#3b3628", "#29261c", "#13110c"], ["#28362e", "#1d2721", "#0d120f"],
    ["#263538", "#1b2628", "#0c1213"], ["#283141", "#1c2330", "#0c1017"], ["#312b42", "#231e31", "#100d17"], ["#3a2a38", "#291d28", "#130d12"]] },
  { id: "pastell", name: "Pastell", desc: "Mjuka, dova färger", mode: "fill", text: "#ffffff", pal: [
    ["#e6899a", "#cf6f82", "#a65467"], ["#eda476", "#d88a5b", "#ad6b42"], ["#dcb75e", "#c49f45", "#977a30"], ["#7fbf95", "#64a67b", "#4b815e"],
    ["#6fbcbd", "#55a2a3", "#3f7e7f"], ["#7fa6dc", "#638bc6", "#4a6c9d"], ["#a48fdb", "#8a74c6", "#6a579e"], ["#dc8fc0", "#c574a7", "#9b5884"]] },
  { id: "hav", name: "Havet", desc: "Blått, turkost och sand", mode: "fill", text: "#ffffff", pal: [
    ["#ff8a80", "#e5645a", "#b4463e"], ["#e9b872", "#d29b4d", "#a47634"], ["#e6c97a", "#cdae58", "#9f863c"], ["#2bb39a", "#1d917c", "#136b5b"],
    ["#22b8cf", "#1594a8", "#0d6e7e"], ["#3a86d8", "#2766b3", "#1a4a86"], ["#4f6bd8", "#3a52b5", "#283b86"], ["#5aa9c9", "#3f89a8", "#2b647c"]] },
  { id: "solnedgang", name: "Solnedgång", desc: "Korall, orange, rosa och lila", mode: "fill", text: "#ffffff", pal: [
    ["#ff6b6b", "#e8485a", "#b32e40"], ["#ff922b", "#f76707", "#c04f05"], ["#fcc419", "#f59f00", "#c27c00"], ["#f783ac", "#e64980", "#b02d60"],
    ["#f06595", "#d6336c", "#a51d4f"], ["#cc5de8", "#ae3ec9", "#8329a0"], ["#9775fa", "#7048e8", "#5130b8"], ["#ff8787", "#fa5252", "#c13434"]] },
  { id: "skog", name: "Skogen", desc: "Mossa, gran, bark och sjö", mode: "fill", text: "#ffffff", pal: [
    ["#b5654f", "#96503d", "#6e3a2c"], ["#c08a4b", "#a26f35", "#795126"], ["#b9a64f", "#9c8b3a", "#74672a"], ["#5c9a55", "#467d40", "#325b2e"],
    ["#4f8f7c", "#3b7363", "#2a5448"], ["#56809c", "#40677f", "#2e4b5d"], ["#7a6f9c", "#615880", "#47405d"], ["#9c6b7f", "#805566", "#5e3e4b"]] },
  { id: "neon", name: "Neon", desc: "Svarta knappar med lysande kanter", mode: "line", surf: "#121217", text: "#f4f4f8", glow: true, pal: [
    ["#ff3b6b", "#ff3b6b"], ["#ff8a00", "#ff8a00"], ["#ffe600", "#ffe600"], ["#39ff88", "#39ff88"],
    ["#00f0ff", "#00f0ff"], ["#2f8cff", "#2f8cff"], ["#b14bff", "#b14bff"], ["#ff4bd8", "#ff4bd8"]] },
  { id: "kosmos", name: "Kosmos", desc: "Nebulosor, stjärnor och glöd – varje färg blir sin egen galax", mode: "fill", cosmic: true, text: "#ffffff", pal: [
    ["#ff4d6d", "#4a0b26", "#14030b"], ["#ff8c42", "#4d2209", "#170a02"], ["#ffd166", "#45370a", "#141003"], ["#3ef0a0", "#0a3a30", "#03110d"],
    ["#2ee6ff", "#0a3049", "#030e17"], ["#6f95ff", "#121f5c", "#05091d"], ["#b46bff", "#2a1060", "#0b041d"], ["#ff5fd2", "#460d47", "#150416"]] },
  { id: "guld", name: "Svart & guld", desc: "Diskret och lyxigt", mode: "line", surf: "#1c1a18", text: "#f1e6cf", pal: Array.from({ length: 8 }, (_, i) =>
    i % 2 ? ["#c8a24a", "#8a6a24"] : ["#e6c46a", "#a67f2e"]) }
];
const SKIN_OL_COLORS = [["auto", "Auto"], ["#ffffff", "Vit"], ["#111111", "Svart"], ["#f5c542", "Guld"]];
function skinPrefs() {
  const p = load("app.skin", null) || {};
  return { theme: SKINS.some(s => s.id === p.theme) ? p.theme : "original", ol: !!p.ol, olw: Math.min(8, Math.max(1, Number(p.olw) || 3)), olc: p.olc || "auto" };
}
function skinSave(p) { save("app.skin", p); skinApply(); }
function skinTheme() { return SKINS.find(s => s.id === skinPrefs().theme) || SKINS[0]; }

// ---------- Mäta knapparna ----------
const SK_SEL = "button, [role=button], .sp-level, .sp-tile, .mch-hero, .mch-res-head, .kl-hero, .ex-card, .cal-head, .cat-label";
const SK_SKIP = ".wg-wrap, .srs-fab, .srs-sheet, .mk, .mtb, .adv-node, .pg-dots, .chip, .m-stage, .inv-grid, .shop-pic, .ml, .cdlg, .app-note, .mink, .mp-tool, .mm-chip, .topbar, .drawer-head, .mwait, .skin-view, .chat-panel, .notes-panel, .mpop, .chest-bg, .shop-grid, .card-list .actions";   // de små knapparna på varje kort är aldrig färgade, och de är många
function skHue(css) {
  const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(css);
  if (!m) return null;
  const [r, g, b] = [m[1], m[2], m[3]].map(x => Number(x) / 255);
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (!d) return { h: 0, s: 0, l, rgb: [r, g, b] };
  const s = d / (1 - Math.abs(2 * l - 1));
  let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = (h * 60 + 360) % 360;
  return { h, s, l, rgb: [r, g, b] };
}
function skBucket(h) { return h < 15 || h >= 345 ? 0 : h < 40 ? 1 : h < 65 ? 2 : h < 160 ? 3 : h < 195 ? 4 : h < 250 ? 5 : h < 300 ? 6 : 7; }
// Mätningen (läsa) och märkningen (skriva) görs i två omgångar: att växla mellan dem för varje knapp
// tvingade webbläsaren att räkna om hela sidans layout en gång per knapp (startsidan hackade på mobilen)
function skMeasure(e) {
  if (e.dataset.sk || e.closest(SK_SKIP)) return null;
  const cs = getComputedStyle(e), r = e.getBoundingClientRect();
  // Färgglad-temats rader har en enfärgad bakgrund i stället för en gradient
  let bg = cs.backgroundImage;
  if ((!bg || bg === "none") && e.matches(".fg-row, .fg-choice")) bg = cs.backgroundColor;
  return { e, bg, w: r.width, h: r.height };
}
function skMark({ e, bg, w, h }) {
  if (!(bg.includes("gradient") || /^rgb/.test(bg)) || w < 44 || h < 34) { if (w) e.dataset.sk = "0"; return; }
  const c = skHue(bg);
  if (!c || c.s < 0.28 || c.l < 0.15 || c.l > 0.9) { e.dataset.sk = "0"; return; }
  e.dataset.sk = "1";
  e.dataset.skb = skBucket(c.h);
  e.style.setProperty("--sk-orig", bg);
  const dk = c.rgb.map(x => Math.round(x * 255 * 0.62));
  e.style.setProperty("--sk-dk", `rgb(${dk.join(",")})`);
  skPaint(e);
}
function skPaint(e) {
  const t = skinTheme();
  if (!t.pal) { e.style.removeProperty("--sk1"); e.style.removeProperty("--sk2"); e.style.removeProperty("--skd"); return; }
  const [a, b, d] = t.pal[Number(e.dataset.skb) || 0];
  e.style.setProperty("--sk1", a); e.style.setProperty("--sk2", b); e.style.setProperty("--skd", d || b);
}
function skScan(root = document.body) { skScanAll([root]); }
function skScanAll(roots) {
  const els = new Set();
  for (const root of roots) {
    if (root.nodeType !== 1 || !root.isConnected) continue;
    if (root.matches?.(SK_SEL)) els.add(root);
    root.querySelectorAll?.(SK_SEL).forEach(x => els.add(x));
  }
  const found = [];
  for (const e of els) { const m = skMeasure(e); if (m) found.push(m); }   // först alla mätningar …
  found.forEach(skMark);                                                    // … sedan alla ändringar
}
// Nya knappar mäts när de har ritats (en gång per bildruta). Med Original-temat utan kantlinje behövs
// ingen mätning alls – då mäts knapparna först när du byter tema (skinApply)
let skQueue = new Set(), skRaf = 0, skOn = true;
new MutationObserver(list => {
  if (!skOn) return;
  for (const m of list) for (const n of m.addedNodes) if (n.nodeType === 1) skQueue.add(n);
  if (!skRaf && skQueue.size) skRaf = requestAnimationFrame(() => { skRaf = 0; const q = [...skQueue]; skQueue = new Set(); skScanAll(q); });
}).observe(document.body, { childList: true, subtree: true });

// ---------- Använda temat ----------
function skinApply() {
  const p = skinPrefs(), t = skinTheme(), root = document.documentElement;
  root.dataset.skin = t.id;
  root.dataset.skinMode = t.mode;
  root.dataset.ol = p.ol ? "on" : "off";
  root.style.setProperty("--olw", p.olw + "px");
  // (Variabler som pekar på knappens egna färger måste lösas i CSS-reglerna, inte här)
  if (p.olc === "auto") root.style.removeProperty("--olc"); else root.style.setProperty("--olc", p.olc);
  root.style.setProperty("--sk-surf", t.surf || "#2b2825");
  root.style.setProperty("--sk-text", t.text || "#fff");
  root.dataset.skinLine = t.line === "orig" ? "orig" : "pal";
  root.dataset.skinGlow = t.glow ? "on" : "off";
  root.dataset.skinCosmic = t.cosmic ? "on" : "off";
  document.querySelectorAll('[data-sk="1"]').forEach(skPaint);
  const was = skOn;
  skOn = !!p.ol || t.mode !== "orig";
  if (skOn && !was) requestAnimationFrame(() => skScan());
}
skinApply();
requestAnimationFrame(() => { if (skOn) skScan(); });

// ---------- Tema-sidan (Inställningar → Tema) ----------
function showSkin() {
  titleEl.textContent = "Tema";
  const settingsBack = goBack && goBack !== showSkin ? goBack : showHome;
  goBack = () => { reopen = settingsBack; showSettings(); };
  reopen = showSkin;
  render("tpl-skin", "skin");
  const list = $("#skinList");
  const draw = () => {
    const p = skinPrefs();
    list.innerHTML = "";
    SKINS.forEach((t, i) => {
      const b = el("button", "skin-card skin-view" + (t.id === p.theme ? " on" : "")); b.type = "button";
      b.style.setProperty("--i", i);
      const prev = el("span", "skin-prev");
      // Fyra små knappar i temats färger (röd, gul, grön, blå)
      for (const k of [0, 2, 3, 5]) {
        const s = el("i");
        const orig = [["#ff6b6b", "#e03131", "#a51d1d"], ["#ffd43b", "#f59f00", "#c27c00"], ["#51cf66", "#2f9e44", "#237a33"], ["#4dabf7", "#1c7ed6", "#1864ab"]][[0, 2, 3, 5].indexOf(k)];
        if (t.mode === "orig") { s.style.background = `linear-gradient(135deg, ${orig[0]}, ${orig[1]})`; s.style.boxShadow = `0 3px 0 ${orig[2]}`; }
        else if (t.cosmic) { const [a, c, d] = t.pal[k]; s.className = "skin-cos"; s.style.setProperty("--sk1", a); s.style.setProperty("--sk2", c); s.style.boxShadow = `0 3px 0 ${d}, 0 0 10px ${a}66`; }
        else if (t.mode === "fill") { const [a, c, d] = t.pal[k]; s.style.background = `linear-gradient(135deg, ${a}, ${c})`; s.style.boxShadow = `0 3px 0 ${d}`; }
        else { const line = t.line === "orig" ? `linear-gradient(135deg, ${orig[0]}, ${orig[1]})` : `linear-gradient(135deg, ${t.pal[k][0]}, ${t.pal[k][1]})`;
          s.style.background = `linear-gradient(${t.surf}, ${t.surf}) padding-box, ${line} border-box`; s.style.border = "3px solid transparent";
          s.style.boxShadow = t.glow ? `0 0 10px ${t.pal[k][0]}88` : "0 3px 0 #000"; }
        prev.append(s);
      }
      const tx = el("span", "skin-tx"); tx.append(el("b", "", t.name), el("small", "", t.desc));
      b.append(prev, tx, el("span", "skin-check", t.id === p.theme ? "✓" : ""));
      b.onclick = () => {
        skinSave({ ...skinPrefs(), theme: t.id }); draw(); playClass(b, "pop");
        if (t.cosmic && typeof bgSettings === "function" && !(bgSettings().type === "preset" && bgSettings().preset === "space")) toast("✨ Tips: bakgrunden Rymden under Bakgrund passar till Kosmos");
      };
      list.append(b);
    });
    // Kantlinjen
    $("#skinOl").checked = p.ol;
    $("#skinOlBox").classList.toggle("dim", !p.ol && skinTheme().mode !== "line");
    $("#skinOlw").value = p.olw; $("#skinOlwV").textContent = p.olw + " px";
    const cc = $("#skinOlc"); cc.innerHTML = "";
    for (const [v, lab] of SKIN_OL_COLORS) {
      const c = el("button", "chip skin-olc" + (p.olc === v ? " active" : ""), lab); c.type = "button";
      if (v !== "auto") c.style.setProperty("--dot", v);
      c.onclick = () => { skinSave({ ...skinPrefs(), olc: v, ol: true }); draw(); };
      cc.append(c);
    }
  };
  $("#skinOl").onchange = e => { skinSave({ ...skinPrefs(), ol: e.target.checked }); draw(); };
  $("#skinOlw").oninput = e => { skinSave({ ...skinPrefs(), olw: Number(e.target.value), ol: skinTheme().mode === "line" ? skinPrefs().ol : true }); $("#skinOlwV").textContent = e.target.value + " px"; $("#skinOl").checked = skinPrefs().ol; $("#skinOlBox").classList.remove("dim"); };
  draw();
}
(function skinHooks() {
  const prev = typeof klViewChange === "function" ? klViewChange : null;
  window.klViewChange = function (name) {
    if (prev) prev(name);
    if (name === "settings") setTimeout(() => { const b = document.getElementById("btnSkin"); if (b) b.onclick = showSkin; }, 0);
    setTimeout(() => skScan(), 80);   // knappar som blev synliga utan att läggas till på nytt
  };
})();
