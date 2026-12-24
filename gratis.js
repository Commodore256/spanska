"use strict";
// =====================================================================
//  🔒 Gratis: appen utan AI (konto.js: ktFree, worker.js: gate)
// =====================================================================
// Den som inte har någon plan kan öva på allt, skriva egna kort och ha vänner, men ingen AI och ingen import.
// Servern säger nej till all AI på Gratis. Här visas det bara snyggt: aiEnabled() är av och ingångarna har ett lås.
// Nya konton får Basic i sju dagar (me.trial = när dagarna tar slut) och blir sedan Gratis av sig själva.
// =====================================================================
const GR_DAY = 86400000;
const grDate = ms => new Date(ms).toLocaleDateString("sv-SE", { weekday: "long", day: "numeric", month: "long" });
function grWhen(ms) {   // "i dag", "i morgon" eller "onsdag 30 december"
  const a = new Date(), b = new Date(ms), n = Math.round((new Date(b.getFullYear(), b.getMonth(), b.getDate(), 12) - new Date(a.getFullYear(), a.getMonth(), a.getDate(), 12)) / GR_DAY);
  return n <= 0 ? "i dag" : n === 1 ? "i morgon" : grDate(ms);
}
let grOpenNow = false;
async function grUpsell(what = "") {
  if (grOpenNow) return; grOpenNow = true;
  const instead = /import/i.test(what) ? "Du kan fortfarande skriva in egna kort och hämta kortlekar av dina vänner." : "Dina kort, övningarna och spelen fungerar som vanligt.";
  const yes = await confirmDialog({ title: `${what || "AI"} ingår i Basic`, text: instead, icon: "🔒", ok: "Se planerna", cancel: "Inte nu" });
  grOpenNow = false; if (yes) grPlans();
}
// Tillbaka-pilen från planerna går dit man var
function grPlans() { const back = reopen; showPlans(); if (typeof back === "function") goBack = back; }
// Ingen AI: på Gratis visas planerna, annars samma meddelande som förut
function aiStop(msg, what = "") { if (ktFree()) grUpsell(what); else toast(msg); }

// ---------- Ingångarna som bara handlar om AI ----------
(function grLocks() {
  const lock = (real, what) => function (...a) { return ktFree() ? grUpsell(what) : real.apply(this, a); };
  showInbox = lock(showInbox, "Smart import"); tstOpenInbox = lock(tstOpenInbox, "Smart import");
  showImport = lock(showImport, "Import"); showPhoto = lock(showPhoto, "Import"); showBook = lock(showBook, "Import");
  showSnap = lock(showSnap, "Fota och översätt"); showExamSetup = lock(showExamSetup, "Provläget");
  showPhone = lock(showPhone, "Telefonsamtal"); showEssay = lock(showEssay, "Skrivuppgifter"); showMathSteps = lock(showMathSteps, "Steg för steg");
})();

// ---------- Provdagarna: tre korta meddelanden, ett i taget och bara på en fri startsida ----------
const GR_BUSY = ".mpop-bg, .cdlg-bg, .chest-bg, .lg-res-bg, .cos-bg, .srs-bg, .mwait-bg, .cs-sheet-bg, .ob-bg, .chat-panel.open, .notes-panel.open";
function grNews(me = ktMe(), now = Date.now()) {
  const t = me && me.role !== "admin" && Number(me.trial); if (!t) return null;
  if (t <= now) return { id: "over", title: "Dina 7 dagar med Basic är slut", text: "Ditt konto är Gratis nu. Alla dina kort och framsteg finns kvar, och du kan öva precis som vanligt. AI:n och importen kommer tillbaka om du skaffar Basic." };
  if (t - now < 2 * GR_DAY) return { id: "near", title: `Basic tar slut ${grWhen(t)}`, text: "Sedan blir ditt konto Gratis. Du behöver inte göra något, och inget kostar pengar av sig självt. Dina kort och framsteg finns kvar." };
  return { id: "start", title: "Du har Basic gratis i 7 dagar", text: `Prova Smart import, chatten och Provläget till och med ${grDate(t)}. Sedan blir ditt konto Gratis. Då finns dina kort och övningar kvar, men inte AI:n. Inget kostar pengar av sig självt.` };
}
setInterval(async () => {
  if (document.hidden || currentView !== "home" || document.body.classList.contains("login-mode") || !load("app.obDone", null) || (load("app.obLater", 0) === 1 && getXP() > 0) || document.querySelector(GR_BUSY)) return;
  const n = grNews(), me = ktMe(); if (!n) return;
  const key = `${n.id}:${me.trial}`; if (load("app.trialSeen", "") === key) return;
  save("app.trialSeen", key);
  if (await confirmDialog({ title: n.title, text: n.text, icon: n.id === "start" ? "🎁" : n.id === "near" ? "⏳" : "🔒", ok: "Se planerna", cancel: "Okej" })) grPlans();
}, 2500);
