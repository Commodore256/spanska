"use strict";
// =====================================================================
//  ⏲ Timer (rund knapp på startsidan) och dagens XP-boost
//  Timern: dra runt ratten för att ställa in minuter, tryck i mitten för att starta/pausa.
//  När tiden är ute kommer en notis inne i appen (och ett pling om ljudet är på).
//  XP-boost: pluggar du länge en dag får du mer XP resten av dagen (1 h → 1,5×, 2 h → 2×, 4 h → 4×).
// =====================================================================
if (typeof SYNC_DEVICE_ONLY !== "undefined") { SYNC_DEVICE_ONLY.add("app.timer"); SYNC_DEVICE_ONLY.add("app.timerSound"); }

// ---------- XP-boost ----------
const XP_BOOSTS = [[4 * 3600, 4], [2 * 3600, 2], [3600, 1.5]];
function xpBoost() {
  const sec = typeof studySecToday === "function" ? studySecToday() : 0;
  for (const [s, m] of XP_BOOSTS) if (sec >= s) return m;
  return 1;
}
function fmtBoost(m) { return String(m).replace(".", ",") + "×"; }
// Nästa nivå: { at: sekunder, m: multiplikator } eller null
function xpBoostNext() {
  const sec = typeof studySecToday === "function" ? studySecToday() : 0;
  const next = [...XP_BOOSTS].reverse().find(([s]) => sec < s);
  return next ? { at: next[0], m: next[1], left: next[0] - sec } : null;
}
// Säg till när du når en ny nivå (en gång per nivå och dag)
let boostSeen = null;
function boostCheck() {
  const m = xpBoost(), key = "app.boostSeen", saved = load(key, {}) || {};
  if (boostSeen === null) boostSeen = saved.day === todayKey() ? saved.m : 1;
  if (m > boostSeen) {
    boostSeen = m; save(key, { day: todayKey(), m });
    appNotify({ icon: "🚀", title: `${fmtBoost(m)} XP resten av dagen!`, text: `Du har pluggat över ${m === 1.5 ? "en timme" : m === 2 ? "två timmar" : "fyra timmar"} idag. All XP du får idag blir ${fmtBoost(m)} så mycket.` });
    if (currentView === "home") boostChip();
  }
}
setInterval(boostCheck, 15000);
// Liten skylt i nivårutan på startsidan
function boostChip() {
  const wrap = view.querySelector(".sp3 .xp-wrap");
  if (!wrap) return;
  wrap.querySelector(".boost-chip")?.remove();
  const m = xpBoost(), nx = xpBoostNext();
  const c = el("div", "boost-chip" + (m > 1 ? " on" : ""));
  if (m > 1) c.textContent = `🚀 ${fmtBoost(m)} XP idag` + (nx ? ` · ${fmtDur(nx.left)} kvar till ${fmtBoost(nx.m)}` : "");
  else c.textContent = `🚀 ${fmtDur(nx.left)} plugg till → ${fmtBoost(nx.m)} XP idag`;
  c.title = "Plugga länge idag: 1 h → 1,5× XP, 2 h → 2× XP, 4 h → 4× XP resten av dagen";
  wrap.append(c);
}

// ---------- Notiser inne i appen ----------
function appNotify({ icon = "🔔", title, text = "", btn = "OK", onClose = null }) {
  document.querySelector(".app-note")?.remove();
  const n = el("div", "app-note");
  n.setAttribute("role", "alert");
  const ic = el("span", "app-note-ic", icon);
  const tx = el("div", "app-note-tx"); tx.append(el("b", "", title)); if (text) tx.append(el("span", "", text));
  const ok = el("button", "app-note-ok", btn); ok.type = "button";
  const close = () => { n.classList.add("out"); setTimeout(() => n.remove(), 260); onClose?.(); };
  ok.onclick = close;
  n.append(ic, tx, ok);
  document.body.append(n);
  requestAnimationFrame(() => n.classList.add("show"));
  return { close };
}

// ---------- Timern ----------
// app.timer = { dur: ms, end: tidpunkt när den går (eller null), left: ms kvar när den är pausad }
const TIMER_MAX = 180;   // minuter
function tmState() { return load("app.timer", null) || { dur: 25 * 60000, end: null, left: null }; }
function tmSave(s) { save("app.timer", s); }
function tmLeft(s = tmState()) { return s.end ? Math.max(0, s.end - Date.now()) : s.left !== null && s.left !== undefined ? s.left : s.dur; }
function tmRunning(s = tmState()) { return !!s.end; }
function tmSoundOn() { return load("app.timerSound", "on") !== "off"; }
function tmFmt(ms) { const t = Math.ceil(ms / 1000), m = Math.floor(t / 60), s = t % 60; return `${m}:${String(s).padStart(2, "0")}`; }
function tmBeep() {
  if (!tmSoundOn()) return;
  // En mjuk klocka via ljudmotorn (sfx.js) – timerns ljud har en egen inställning, så den ringer även om ljudeffekterna är av
  if (typeof sfx === "function" && sfx("alarm", null, { force: true })) return;
  try {
    const ac = new (window.AudioContext || window.webkitAudioContext)();
    [0, 0.35, 0.7, 1.4, 1.75, 2.1].forEach(t => {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = "sine"; o.frequency.value = t < 1 ? 880 : 1046;
      g.gain.setValueAtTime(0.0001, ac.currentTime + t); g.gain.exponentialRampToValueAtTime(0.3, ac.currentTime + t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + t + 0.28);
      o.connect(g).connect(ac.destination); o.start(ac.currentTime + t); o.stop(ac.currentTime + t + 0.3);
    });
    setTimeout(() => ac.close(), 3000);
  } catch { /* inget ljud */ }
}
function tmDone() {
  const s = tmState(), mins = Math.round(s.dur / 60000);
  tmSave({ dur: s.dur, end: null, left: null });
  tmBeep();
  try { navigator.vibrate?.([200, 100, 200, 100, 400]); } catch { /* inget */ }
  appNotify({ icon: "⏰", title: "Tiden är ute!", text: `Din timer på ${mins} min är klar. ${mPickSafe(["Bra jobbat – ta en kort paus 🧃", "Dags för en paus! Sträck på dig 🙆", "Snyggt kämpat! 🦉"])}`, btn: "OK" });
  tmPaint();
}
function mPickSafe(a) { return a[Math.floor(Math.random() * a.length)]; }
// Varje sekund: rita om och kolla om tiden är ute
setInterval(() => {
  const s = tmState();
  if (s.end && Date.now() >= s.end) tmDone();
  else if (s.end) tmPaint();
}, 1000);

// Den runda knappen på startsidan med en mätare runt
function tmHomeButton() {
  const row = view.querySelector(".sp3 .sp-row");
  if (!row || row.querySelector(".tm-home")) return;
  const b = el("button", "tm-home"); b.type = "button";
  b.setAttribute("aria-label", "Timer");
  b.innerHTML = `<svg class="tm-ring" viewBox="0 0 64 64" aria-hidden="true"><circle class="tm-ring-bg" cx="32" cy="32" r="28"/><circle class="tm-ring-fg" cx="32" cy="32" r="28" pathLength="100"/></svg>
    <span class="tm-home-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4l2.6 1.6 M9.5 2.5h5 M12 2.5v3.5 M18.7 6.3l1.4-1.4"/></svg></span>
    <span class="tm-home-t"></span>`;
  b.onclick = showTimer;
  row.insertBefore(b, row.lastElementChild);
  row.classList.add("has-timer");
  tmPaint();
}
function tmPaint() {
  const s = tmState(), left = tmLeft(s), run = tmRunning(s);
  const frac = s.dur ? left / s.dur : 0;
  for (const b of document.querySelectorAll(".tm-home")) {
    b.classList.toggle("run", run);
    b.classList.toggle("paused", !run && s.left !== null && s.left !== undefined);
    b.querySelector(".tm-ring-fg").style.strokeDasharray = `${(run || b.classList.contains("paused") ? frac : 0) * 100} 100`;
    b.querySelector(".tm-home-t").textContent = run || b.classList.contains("paused") ? tmFmt(left) : "";
    b.title = run ? `Timer: ${tmFmt(left)} kvar` : "Timer";
  }
  const dlg = document.querySelector(".tm-dlg");
  if (dlg) dlg.tmDraw?.();
}

// Timer-rutan: dra runt ratten, tryck i mitten
function showTimer() {
  document.querySelector(".tm-bg")?.remove();
  const bg = el("div", "cdlg-bg tm-bg");
  const d = el("div", "cdlg tm-dlg");
  d.innerHTML = `<div class="tm-head"><b>⏲ Timer</b><button class="tm-x" type="button" aria-label="Stäng">✕</button></div>
    <div class="tm-dial">
      <svg viewBox="0 0 240 240" class="tm-svg">
        <circle class="tm-track" cx="120" cy="120" r="100"/>
        <g class="tm-ticks"></g>
        <circle class="tm-arc" cx="120" cy="120" r="100" pathLength="100"/>
        <circle class="tm-knob" r="13" cx="120" cy="20"/>
      </svg>
      <button class="tm-center" type="button"><b class="tm-time">25:00</b><small class="tm-hint">Tryck för att starta</small></button>
    </div>
    <p class="muted small tm-help">Dra runt ratten för att ställa in tiden (ett varv = 60 min)</p>
    <div class="tm-btns"><button class="tm-b tm-sound" type="button"></button><button class="tm-b tm-reset" type="button">↺ Nollställ</button></div>`;
  bg.append(d); document.body.append(bg);
  requestAnimationFrame(() => bg.classList.add("show"));
  const svg = d.querySelector(".tm-svg"), arc = d.querySelector(".tm-arc"), knob = d.querySelector(".tm-knob");
  const ticks = d.querySelector(".tm-ticks");
  for (let i = 0; i < 60; i++) {
    const a = i / 60 * 2 * Math.PI, r1 = i % 5 ? 88 : 83, r2 = 92;
    const l = document.createElementNS("http://www.w3.org/2000/svg", "line");
    l.setAttribute("x1", 120 + r1 * Math.sin(a)); l.setAttribute("y1", 120 - r1 * Math.cos(a));
    l.setAttribute("x2", 120 + r2 * Math.sin(a)); l.setAttribute("y2", 120 - r2 * Math.cos(a));
    if (!(i % 5)) l.classList.add("big");
    ticks.append(l);
  }
  const close = () => { bg.classList.remove("show"); setTimeout(() => bg.remove(), 200); };
  d.querySelector(".tm-x").onclick = close;
  bg.onclick = e => { if (e.target === bg) close(); };
  // Ritar ratten: hur mycket som är kvar (eller inställt)
  d.tmDraw = () => {
    const s = tmState(), run = tmRunning(s), left = tmLeft(s), paused = !run && s.left !== null && s.left !== undefined;
    const mins = left / 60000;
    const turn = (mins % 60) / 60 + (mins >= 60 && mins % 60 === 0 ? 1 : 0);
    const frac = Math.min(1, mins >= 60 ? (mins % 60 === 0 ? 1 : turn) : mins / 60);
    arc.style.strokeDasharray = `${frac * 100} 100`;
    const a = frac * 2 * Math.PI;
    knob.setAttribute("cx", 120 + 100 * Math.sin(a)); knob.setAttribute("cy", 120 - 100 * Math.cos(a));
    d.classList.toggle("over", mins > 60);
    d.querySelector(".tm-time").textContent = tmFmt(left);
    d.querySelector(".tm-hint").textContent = run ? "Tryck för att pausa" : paused ? "Pausad – tryck för att fortsätta" : left ? "Tryck för att starta" : "Dra för att ställa in tiden";
    d.classList.toggle("run", run);
    d.querySelector(".tm-sound").textContent = tmSoundOn() ? "🔔 Ljud på" : "🔕 Ljud av";
    d.querySelector(".tm-sound").classList.toggle("off", !tmSoundOn());
  };
  // Dra: vinkeln ger minuter, och vi räknar varv så att det går att ställa in mer än 60 min
  let drag = false, lastA = 0, total = 0;
  const angleAt = e => { const r = svg.getBoundingClientRect(); const x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2; let a = Math.atan2(x, -y); if (a < 0) a += 2 * Math.PI; return a; };
  svg.addEventListener("pointerdown", e => {
    if (tmRunning()) { toast("Pausa timern för att ändra tiden"); return; }
    drag = true; svg.setPointerCapture(e.pointerId);
    const s = tmState(); total = tmLeft(s) / 60000 / 60 * 2 * Math.PI;
    lastA = angleAt(e);
    // Ett tryck direkt på ratten ställer tiden där (inom samma varv)
    const base = Math.floor(total / (2 * Math.PI)) * 2 * Math.PI;
    total = base + lastA;
    apply();
  });
  svg.addEventListener("pointermove", e => {
    if (!drag) return;
    const a = angleAt(e); let da = a - lastA;
    if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI;
    total = Math.max(0, Math.min(TIMER_MAX / 60 * 2 * Math.PI, total + da)); lastA = a;
    apply();
  });
  const up = () => { drag = false; };
  svg.addEventListener("pointerup", up); svg.addEventListener("pointercancel", up);
  function apply() {
    const mins = Math.max(0, Math.round(total / (2 * Math.PI) * 60));
    const prev = tmState();
    if (mins * 60000 !== prev.dur || prev.left !== null) {
      tmSave({ dur: mins * 60000, end: null, left: null });
      if (navigator.vibrate && mins % 5 === 0) try { navigator.vibrate(4); } catch { /* inget */ }
    }
    tmPaint();
  }
  d.querySelector(".tm-center").onclick = () => {
    const s = tmState();
    if (s.end) { tmSave({ dur: s.dur, end: null, left: Math.max(0, s.end - Date.now()) }); }
    else {
      const left = tmLeft(s);
      if (!left) { toast("Dra runt ratten för att ställa in tiden"); return; }
      tmSave({ dur: s.left ? s.dur : left, end: Date.now() + left, left: null });
      // Ljudet kan bara spelas efter ett tryck – "väck" ljudet nu så att plinget fungerar sen
      if (tmSoundOn()) try { const ac = new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); setTimeout(() => ac.close(), 200); } catch { /* inget */ }
    }
    tmPaint(); playClass(d.querySelector(".tm-center"), "pop");
  };
  d.querySelector(".tm-sound").onclick = () => { save("app.timerSound", tmSoundOn() ? "off" : "on"); d.tmDraw(); };
  d.querySelector(".tm-reset").onclick = () => { const s = tmState(); tmSave({ dur: s.dur, end: null, left: null }); tmPaint(); };
  d.tmDraw();
}

// ---------- Kopplingar ----------
(function timerHooks() {
  const prev = typeof klViewChange === "function" ? klViewChange : null;
  window.klViewChange = function (name) {
    if (prev) prev(name);
    if (name === "home") setTimeout(() => { if (currentView === "home") { tmHomeButton(); boostChip(); } }, 0);
  };
  // Har tiden gått ut medan appen var stängd?
  setTimeout(() => {
    const s = tmState();
    if (s.end && Date.now() >= s.end) tmDone();
    if (currentView === "home") { tmHomeButton(); boostChip(); }
    boostCheck();
  }, 600);
})();
