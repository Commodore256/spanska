"use strict";
// =====================================================================
//  👤 Konton: logga in, skapa konto, kontosidan och adminsidan
// =====================================================================
// Servern (worker.js) avgör allt som spelar roll: vem du är, vilken nivå du har och hur mycket AI som finns kvar.
// Appen visar bara det servern svarar. Tre lägen:
//   1. Servern har inga konton (ingen databas kopplad): den gamla delade inloggningen, precis som förut.
//   2. Databasen finns men ingen ägare: den som är inloggad på det delade kontot kan göra om det till sitt eget.
//   3. Ägaren finns: alla loggar in med eget användarnamn. Nya konton kräver en inbjudningskod.
// Lösenordet lämnar aldrig enheten. Det räknas om till en nyckel (PBKDF2, 600 000 varv) som servern i sin tur saltar.
// Sparat på enheten: sync.token, sync.me (namn, nivå), sync.owner (vems data som ligger här), sync.base (senast synkat).
// =====================================================================
const KT_ITER = 600000;
const ktPut = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* fullt */ } };
// Inloggningen måste få plats. Är lagringen full får kopian av det senast synkade ge vika (den hämtas igen).
const ktMust = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { localStorage.removeItem("sync.ver"); localStorage.removeItem("sync.base"); ktPut(k, v); } };
function ktMe() { return syncOn() && syncToken() ? load("sync.me", null) : null; }
function ktAdmin() { return ktMe()?.role === "admin"; }
function ktPlain() { const me = ktMe(); return !!me && me.role !== "admin"; }   // vanligt konto: ser inte ägarens AI-inställningar
const KT_TIER = { free: "Gratis", basic: "Basic", premium: "Premium" };
// Gratis: ingen AI alls (gratis.js). Ägaren kan prova hur det ser ut under Inställningar → AI-modeller.
function ktFree() { return typeof aiTier === "function" && aiTier() === "free"; }
function ktTrial(me = ktMe()) { return me && me.tier === "basic" && Number(me.trial) > Date.now() ? Number(me.trial) : 0; }   // provdagar: när de tar slut
function ktNowFree() { const me = ktMe(); if (me && me.role !== "admin" && me.tier !== "free") ktPut("sync.me", { ...me, tier: "free" }); }   // servern säger att AI:n är av

// Ett id per foto, import och prov, så att servern vet vilka AI-anrop som hör ihop
const KT_JOBS = {};
function aiJob(area, start = false) {
  const j = KT_JOBS[area], now = Date.now();
  if (start) KT_USE = null;
  if (start || !j || now - j.at > 40 * 60000) KT_JOBS[area] = { id: now.toString(36) + "-" + Math.random().toString(36).slice(2, 10).padEnd(6, "0"), at: now };
  return KT_JOBS[area].id;
}

// Hur många foton, importer eller prov som är kvar den här veckan. null = inget tak, eller okänt.
let KT_USE = null;
const KT_WORD = { foto: ["foto", "foton"], import: ["import med AI", "importer med AI"], prov: ["prov", "prov"] };
async function ktUsage() {
  if (!ktMe() || !navigator.onLine) return null;
  try { if (!KT_USE || Date.now() - KT_USE.at > 60000) KT_USE = { at: Date.now(), ...(await ktApi({ mode: "me" }, 6000)) }; } catch { return null; }
  return KT_USE;
}
// "i morgon", "på fredag" eller "om en vecka" för ett datum (YYYY-MM-DD)
function ktWhen(date) {
  const now = new Date(), n = Math.round((new Date(date + "T12:00:00") - new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12)) / 864e5);
  return n <= 1 ? "i morgon" : n >= 7 ? "om en vecka" : "på " + new Date(date + "T12:00:00").toLocaleDateString("sv-SE", { weekday: "long" });
}
const KT_ROLL = "Du har en hel vecka AI att använda när du vill. Varje natt kommer en sjundedel tillbaka, men du kan aldrig ha mer än en hel vecka.";
// Mätaren för veckans AI: ett batteri med sju rutor som visar vad som är kvar. En ruta är en sjundedel av taket, inte en viss veckodag.
// Vanliga konton ser procent av sitt tak, ägaren ser hela appens kostnad i dollar. brief: bara en kort rad under (Inställningar).
function ktMeter(ai, more = null, brief = false) {
  const own = ai.pct === undefined, pct = own ? (ai.cap ? Math.min(100, 100 * ai.total / ai.cap) : 100) : ai.pct, left = 100 - pct;
  const r = el("div", "kt-use" + (pct >= 100 ? " full" : pct >= 80 ? " near" : "")), t = el("div"), bat = el("div", "kt-bat"), box = el("div");
  for (let i = 0; i < 7; i++) { const c = el("i"), f = el("u"); f.style.width = Math.max(0, Math.min(100, left * 7 - i * 100)) + "%"; c.append(f); box.append(c); }
  bat.append(box); bat.setAttribute("role", "img"); bat.setAttribute("aria-label", `${Math.ceil(left)} procent kvar`);
  t.append(el("b", "", own ? "Hela appens AI" : "Veckans AI"), el("span", "", own ? `${acMoney(Math.max(0, ai.cap - ai.total))} av ${acMoney(ai.cap)} kvar` : `${left} % kvar`));
  r.append(t, bat, el("small", "muted", own ? `Ditt eget konto: ${acMoney(ai.usd)}. Fylls på igen på måndag.`
    : pct >= 100 ? `Slut just nu.${more?.ai ? ` Mer kommer ${ktWhen(more.ai)}.` : ""} Gratis-AI:n svarar ändå på ord och chatt.${brief ? "" : " " + KT_ROLL}`
    : "Rutorna töms när du använder AI:n." + (brief ? "" : " " + KT_ROLL)));
  return r;
}
async function ktLeft(area) {
  if (!ktPlain()) return null;
  const all = await ktUsage(), u = all?.use?.[area];
  return u && u[1] !== null ? { left: Math.max(0, u[1] - u[0]), max: u[1], more: all.more?.[area] || null } : null;
}
// Raden "3 av 20 foton kvar · en till på fredag". Fylls i när servern har svarat och syns bara för konton med tak.
function ktLeftNote(area) {
  const p = el("p", "kt-left hidden");
  ktLeft(area).then(r => {
    if (!r) return;
    const [one, many] = KT_WORD[area];
    p.textContent = r.left ? `${r.left} av ${r.max} ${r.max === 1 ? one : many} kvar${r.more ? ` · ${area === "import" ? "en" : "ett"} till ${ktWhen(r.more)}` : ""}` : r.max ? `Du har inga ${many} kvar just nu.${r.more ? ` Nästa får du ${ktWhen(r.more)}.` : ""}` : `${many[0].toUpperCase() + many.slice(1)} ingår inte i ditt konto.`;
    p.classList.toggle("out", !r.left); p.classList.remove("hidden");
  });
  return p;
}

async function ktKey(name, password) {
  const enc = new TextEncoder(), salt = "spanska.konto.v1|" + name.normalize("NFC").trim().toLowerCase();
  const k = await crypto.subtle.importKey("raw", enc.encode(password.normalize("NFKC")), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: enc.encode(salt), iterations: KT_ITER }, k, 256);
  return [...new Uint8Array(bits)].map(b => b.toString(16).padStart(2, "0")).join("");
}
async function ktApi(body, ms = 25000) {
  if (!navigator.onLine) throw new Error("Du behöver vara ansluten till internet.");
  let r;
  try { r = await syncApi(body, ms); } catch { throw new Error("Kunde inte nå servern. Kontrollera internet och försök igen."); }
  if (!r.ok) { const e = new Error(r.data?.error || "Något gick fel. Försök igen om en stund."); e.status = r.status; e.code = r.data?.code; throw e; }
  return r.data;
}
function ktBadName(v) { return /^[\p{L}\p{N}][\p{L}\p{N}._-]{1,18}[\p{L}\p{N}]$/u.test(v.normalize("NFC").trim()) ? "" : "Användarnamnet ska ha 3–20 tecken: bokstäver, siffror, punkt, bindestreck eller understreck. Inga mellanslag."; }
const KT_WEAK = /^(?:12345678\d*|(.)\1+|password\d*|l[oö]senord\d*|qwerty\w*|abc12345?\d*|spanska\d*|donnergymnasiet\d*|iloveyou\d*|hejhejhej\w*)$/i;
function ktBadPass(p, name = "") {
  if (p.length < 8) return "Lösenordet ska ha minst 8 tecken.";
  if (KT_WEAK.test(p) || (name && p.toLowerCase().includes(name.trim().toLowerCase()) && p.length < name.trim().length + 6)) return "Det lösenordet är för lätt att gissa. Prova en kort mening.";
  return "";
}

// ---------- Vems data ligger på enheten? ----------
function ktHasData() {
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if ((k === "spanska.cards" || /^cfg\..+\.cards$/.test(k)) && (load(k, []) || []).length) return true;
  }
  return Number(load("app.xp", 0)) > 0;
}
// Tömmer enheten på kontots data. Utseende och ljud är enhetens egna och får vara kvar.
const KT_KEEP = new Set(["app.theme", "app.anim", "app.sfxVol", "app.sfxTap", "app.chestSound", "aicost.dev", "sync.srv"]);
async function ktWipe() {
  const mine = [...SYNC_PREFIXES, "sync.", "backup."];
  ktOwnerHere = null;
  localStorage.removeItem("sync.owner");   // först, så att andra flikar slutar spara
  for (const k of Object.keys(localStorage)) if (mine.some(p => k.startsWith(p)) && !KT_KEEP.has(k)) localStorage.removeItem(k);
  themeCookie(currentTheme());   // utan tid: då gäller nästa persons eget val, om det finns ett
  // Korgen i Smart import: töm minnet också, annars sparas den tillbaka när sidan laddas om
  try { if (typeof ibDbReq === "function") { clearTimeout(IB_DB.tm); IB_DB.tm = 0; IB.cfgId = null; IB.items.length = 0; await IB_DB.chain.catch(() => 0); await ibDbReq("readwrite", st => st.clear()); } } catch { /* korgen fanns inte */ }
}
// Efter en tömning får inget som ligger kvar i minnet sparas tillbaka. Sidan laddas om direkt efteråt.
let ktFrozen = false;
function ktFreeze() {
  if (ktFrozen) return;
  ktFrozen = true;
  save = () => { /* väntar på omladdning */ };
}
// Appen kan vara öppen i två flikar. Byter den ena konto har den andra kvar den förra personens kort i minnet.
// Då får den inte spara något, utan laddas om direkt.
let ktOwnerHere = localStorage.getItem("sync.owner");
function ktOtherOwner() {
  if (ktFrozen) return true;
  const now = localStorage.getItem("sync.owner");
  if (now === ktOwnerHere) return false;
  ktFreeze(); location.reload(); return true;
}
window.addEventListener("storage", e => {   // något ändrades i en annan flik
  if (!syncOn() || (e.key !== null && e.key !== "sync.owner" && e.key !== "sync.token") || ktOtherOwner()) return;
  if (!!syncToken() === document.body.classList.contains("login-mode")) { ktFreeze(); location.reload(); }   // in- eller utloggad där
});
// Vad ska hända med det som redan finns på enheten när någon loggar in?
//   "base" = samma konto (eller ägarens flytt): vanlig synk   "none" = byt ut   "add" = lägg till   "ask" = fråga
function ktKeepFor(me) {
  const owner = load("sync.owner", null);
  if (owner) return owner === me.id ? "base" : "none";
  if (me.role === "admin" && load("sync.base", null)) return "base";
  return ktHasData() ? "ask" : "none";
}
// Finns det kort, anteckningar eller XP här som inte har nått den förra personens konto?
function ktUnsaved() {
  if (!load("sync.owner", null)) return false;
  const base = load("sync.base", null) || {}, now = localSyncState(), mine = k => /^(spanska|cfg)\./.test(k) || k === "app.xp" || k === "app.exams";
  return [...new Set([...Object.keys(base), ...Object.keys(now)])].some(k => mine(k) && k in now && !same(base[k], now[k]) && !(base[k] === undefined && (!now[k] || !Object.keys(Object(now[k])).length)));
}
async function ktAdopt(r, keep) {
  if (keep === "none") { ktFreeze(); await ktWipe(); }
  if (keep === "add") { localStorage.removeItem("sync.base"); localStorage.removeItem("sync.ver"); }
  ktMust("sync.token", r.token); ktMust("sync.me", r.me); ktMust("sync.who", r.me.name); ktMust("sync.owner", r.me.id); ktOwnerHere = localStorage.getItem("sync.owner"); ktPut("sync.srv", "konton");
  if (keep !== "none") { await ktSyncDone(); return; }
  ktPut("sync.fresh", 1);   // om hämtningen avbryts: kontots data ska vinna över appens startvärden vid nästa synk
  try {
    const p = await syncApi({ mode: "pull" }, 40000);
    if (!p.ok || typeof p.data.raw !== "string") return;
    const st = JSON.parse(p.data.raw);
    if (p.data.version > 0) {
      const { failed } = applySyncState(Object.fromEntries(Object.entries(st).filter(([k]) => isSyncedKey(k))), {});
      syncKeep(failed.length ? syncWithout(st, {}, failed) : st, failed.length ? 0 : p.data.version);
      if (failed.length) return;   // fick inte plats: hämtas igen när appen har startat om
    }
    ktPut("sync.last", Date.now()); localStorage.removeItem("sync.fresh");
  } catch { /* hämtas när appen har startat om */ }
}
// Synkar klart nu. Sant om allt kom fram.
async function ktSyncDone() {
  for (let i = 0; i < 40 && syncing; i++) await new Promise(ok => setTimeout(ok, 250));
  await syncNow({ force: true });
  return syncStatus === "ok";
}
function ktReload(hello = "") { try { if (hello) sessionStorage.setItem("kt.hello", hello); } catch { /* spelar ingen roll */ } location.reload(); }

// =====================================================================
//  Inloggningen
// =====================================================================
let ktInvite = "";   // koden ur en inbjudningslänk (#kod=ABCD-2345)
function ktInput(label, o = {}) {
  const l = el("label", "kt-f"), i = el("input");
  i.type = o.type || "text"; i.name = o.name || ""; i.id = o.id || "";
  i.autocomplete = o.auto || "off"; i.spellcheck = false; i.setAttribute("autocapitalize", o.caps || "none"); i.setAttribute("autocorrect", "off");
  if (o.max) i.maxLength = o.max;
  if (o.value) i.value = o.value;
  l.append(el("span", "kt-l", label));
  if (o.type === "password") {
    const row = el("span", "pw-row"), eye = el("button", "btn-small", "👁"); eye.type = "button"; eye.title = "Visa eller dölj lösenordet"; eye.setAttribute("aria-label", eye.title);
    eye.onclick = e => { e.preventDefault(); i.type = i.type === "password" ? "text" : "password"; i.focus(); };
    row.append(i, eye); l.append(row);
  } else { const row = el("span", "pw-row"); row.append(i); l.append(row); }
  if (o.hint) l.append(el("small", "kt-h", o.hint));
  l._in = i;
  return l;
}
function ktCard() { return document.getElementById("loginCard"); }
// Bygger om inloggningskortet. fields: rader från ktInput. go(values) körs när man skickar.
// Appens ikon överst på inloggningen
function ktLogo() { const d = el("div", "login-logo okto"), i = el("img"); i.src = "icons/icon-192.png"; i.alt = ""; d.append(i); return d; }
function ktForm({ title, text, logo = true, tabs, before, fields = [], after, ok, busy = "Vänta …", links = [], msg = "", go }) {
  const card = ktCard(); if (!card) return null;
  card.replaceChildren();
  const m = el("p", "login-msg", msg), btn = el("button", "adv-btn big", ok || "Fortsätt"), form = el("form");
  m.setAttribute("role", "alert");
  if (logo) card.append(logo === true ? ktLogo() : el("div", "login-logo", logo));
  card.append(el("h1", "", title));
  if (text) card.append(el("p", "muted", text));
  if (tabs) {
    const t = el("div", "kt-tabs"); t.setAttribute("role", "tablist");
    for (const [name, on, fn] of tabs) { const b = el("button", "kt-tab" + (on ? " on" : ""), name); b.type = "button"; b.setAttribute("role", "tab"); b.setAttribute("aria-selected", on); b.onclick = fn; t.append(b); }
    card.append(t);
  }
  if (before) card.append(before);
  form.autocomplete = "on"; form.noValidate = true; form.append(...fields);
  if (after) form.append(after);
  btn.type = "submit"; form.append(btn); card.append(form, m);
  for (const [name, fn] of links) { const b = el("button", "kt-link", name); b.type = "button"; b.onclick = fn; card.append(b); }
  const fail = t => { m.textContent = t; playClass(card, "shake"); };
  let running = false;
  form.onsubmit = async e => {
    e.preventDefault();
    if (running) return;
    m.textContent = ""; running = true; btn.disabled = true; btn.textContent = busy;
    await new Promise(k => setTimeout(k, 30));   // låt knappen ändras innan lösenordet räknas om
    try { await go(Object.fromEntries(fields.map(f => [f._in.name, f._in.value])), btn, fail); }
    catch (err) { if (document.contains(m)) fail(String(err?.message || err)); else toast("⚠ " + (err?.message || err)); }
    finally { running = false; if (document.contains(btn)) { btn.disabled = false; btn.textContent = ok || "Fortsätt"; } }
  };
  const first = fields.find(f => !f._in.value);
  if (first && !matchMedia("(pointer: coarse)").matches) setTimeout(() => first._in.focus(), 60);
  return { card, form, btn, fail };
}
function showLogin(message = "") {
  document.querySelectorAll("body > .cdlg-bg").forEach(x => x.remove());
  render("tpl-login", "login");
  document.body.classList.add("login-mode");
  goBack = null; reopen = null;
  const srv = load("sync.srv", null), my = ktCard();
  if (srv === "konton") ktLogin(message); else if (srv === "delat") ktOldLogin(message);
  else { my.replaceChildren(ktLogo(), el("h1", "", "Studiverse"), el("p", "muted", "Ansluter …")); }
  // Fråga servern vilken inloggning som gäller
  ktApi({ mode: "hello" }, 8000).then(h => {
    const now = h.claimed ? "konton" : "delat"; ktPut("sync.srv", now);
    if (ktCard() !== my || (srv === now && !ktInvite)) return;
    if (now === "konton") ktInvite ? ktSignup(message) : ktLogin(message); else ktOldLogin(message);
  }).catch(e => {
    if (ktCard() !== my) return;
    // En äldre server känner inte till frågan och svarar "Inte inloggad": då gäller den gamla inloggningen
    if (e.status === 401) { ktPut("sync.srv", "delat"); if (srv !== "delat") ktOldLogin(message); return; }
    if (!srv) ktOldLogin(message || e.message);
  });
}
const KT_TABS = now => [["Logga in", now === "in", () => ktLogin()], ["Skapa konto", now === "new", () => ktSignup()]];
function ktLogin(message = "", name = "") {
  ktForm({ title: "Studiverse", text: "Logga in för att öva.", tabs: KT_TABS("in"), msg: message, ok: "Logga in", busy: "Loggar in …",
    fields: [ktInput("Användarnamn", { name: "name", id: "ktName", auto: "username", max: 40, value: name }), ktInput("Lösenord", { type: "password", name: "pw", id: "ktPw", auto: "current-password" })],
    links: [["Glömt lösenordet?", () => ktForgot(document.getElementById("ktName")?.value || "")]],
    go: async (v, btn) => {
      if (!v.name.trim() || !v.pw) throw new Error("Skriv användarnamn och lösenord.");
      await ktEnter(await ktApi({ mode: "signin", name: v.name, pk: await ktKey(v.name, v.pw) }), btn);
    } });
}
// Efter att servern har släppt in någon: ta hand om det som finns på enheten och starta appen
async function ktEnter(r, btn) {
  let keep = ktKeepFor(r.me);
  if (keep === "none" && ktUnsaved()) {
    const who = load("sync.who", "") || "Den som var inloggad förut";
    if (!await confirmDialog({ title: "Allt är inte sparat", icon: "⚠️", danger: true, ok: "Fortsätt ändå", cancel: "Avbryt",
      text: `${who} har ändringar på den här enheten som inte har hunnit sparas på kontot. Fortsätter du försvinner de.` })) {
      syncApi({ mode: "logout" }, 6000, r.token).catch(() => 0);
      return ktLogin(`Logga in som ${load("sync.who", "") || "den som var inloggad förut"} först, så sparas ändringarna.`, load("sync.who", ""));
    }
  }
  if (keep === "ask") keep = await ktAskKeep();
  if (btn && document.contains(btn)) btn.textContent = "Hämtar dina kort …";
  await ktAdopt(r, keep);
  if (r.rec) { await ktShowRec(r.rec, r.me.name); }
  ktReload(r.me.name);
}
function ktAskKeep() {
  return new Promise(done => {
    const card = ktCard(); card.replaceChildren();
    card.append(ktLogo(), el("h1", "", "Det finns kort här"), el("p", "muted", "Den här enheten har kort och framsteg som inte hör till ditt konto. Vad vill du göra med dem?"));
    const a = el("button", "adv-btn big", "Lägg till dem i mitt konto"), b = el("button", "kt-alt", "Börja utan dem"); a.type = b.type = "button";
    a.onclick = () => { a.disabled = b.disabled = true; a.textContent = "Lägger till …"; done("add"); };
    b.onclick = async () => {
      if (!await confirmDialog({ title: "Börja utan korten?", icon: "🗑️", danger: true, ok: "Ja, börja utan dem", cancel: "Tillbaka", text: "Korten och framstegen som ligger på den här enheten tas bort härifrån. Finns de inte på något annat ställe går de inte att få tillbaka." })) return;
      a.disabled = b.disabled = true; b.textContent = "Ett ögonblick …"; done("none");
    };
    card.append(a, b);
  });
}
function ktSignup(message = "") {
  const info = el("details", "kt-info");
  info.append(el("summary", "", "Vad sparas om mig?"),
    el("p", "", "Ditt användarnamn, dina kort och framsteg, dina anteckningar och hur mycket AI du använder. Den som sköter appen ser ditt namn och din AI-användning, och kan komma åt det som är sparat i databasen. Lösenordet kan ingen läsa."),
    el("p", "", "Det du skickar till AI:n, som texter och foton, behandlas av Anthropic, Cloudflare och Groq för att du ska få svar. Lägg inte in känsliga saker om dig själv eller andra."),
    el("p", "", "På din kontosida kan du när som helst ladda ner allt eller ta bort kontot. Databasens egna säkerhetskopior försvinner efter ungefär en vecka."));
  ktForm({ title: "Skapa konto", text: "Du behöver en inbjudningskod.", tabs: KT_TABS("new"), msg: message, ok: "Skapa konto", busy: "Skapar kontot …", after: info,
    fields: [ktInput("Inbjudningskod", { name: "code", id: "ktCode", max: 14, caps: "characters", value: ktInvite, hint: "Ser ut så här: ABCD-2345" }),
      ktInput("Användarnamn", { name: "name", id: "ktName", auto: "username", max: 20, hint: "3–20 tecken. Ett smeknamn räcker bra." }),
      ktInput("Lösenord", { type: "password", name: "pw", id: "ktPw", auto: "new-password", hint: "Minst 8 tecken. En kort mening är lätt att minnas." }),
      ktInput("Lösenordet igen", { type: "password", name: "pw2", id: "ktPw2", auto: "new-password" })],
    go: async (v, btn) => {
      if (!v.code.trim()) throw new Error("Skriv inbjudningskoden.");
      ktCheckNew(v);
      const r = await ktApi({ mode: "signup", code: v.code, name: v.name, pk: await ktKey(v.name, v.pw) });
      ktInvite = "";
      await ktEnter(r, btn);
    } });
}
function ktCheckNew(v) {
  const e = ktBadName(v.name) || ktBadPass(v.pw, v.name) || (v.pw !== v.pw2 ? "Lösenorden är inte likadana." : "");
  if (e) throw new Error(e);
}
function ktForgot(name = "") {
  ktForm({ title: "Nytt lösenord", text: "Skriv återställningskoden som du fick när kontot skapades. Har du tappat den kan den som bjöd in dig ge dig en ny.", ok: "Byt lösenord", busy: "Byter …",
    fields: [ktInput("Användarnamn", { name: "name", id: "ktName", auto: "username", max: 40, value: name }), ktInput("Återställningskod", { name: "rec", id: "ktRec", max: 80, caps: "characters", hint: "16 tecken: ABCD-2345-EFGH-6789" }),
      ktInput("Nytt lösenord", { type: "password", name: "pw", id: "ktPw", auto: "new-password", hint: "Minst 8 tecken" }), ktInput("Lösenordet igen", { type: "password", name: "pw2", id: "ktPw2", auto: "new-password" })],
    links: [["Tillbaka", () => ktLogin("", document.getElementById("ktName")?.value || "")]],
    go: async (v, btn) => {
      if (!v.rec.trim()) throw new Error("Skriv återställningskoden.");
      ktCheckNew(v);
      await ktEnter(await ktApi({ mode: "recover", name: v.name, rec: v.rec, pk: await ktKey(v.name, v.pw) }), btn);
    } });
}
const KT_KEY_SVG = '<svg viewBox="0 0 48 48" width="50" height="50" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><circle cx="16" cy="32" r="9"/><path d="M23 25 41 7M33 15l6 6"/></g></svg>';
// Återställningskoden visas en gång. Den som läser måste bekräfta att den är sparad.
function ktRecBox(code, name) {
  const box = el("div", "kt-rec"), row = el("div", "kt-row"), cp = el("button", "btn-small good", "Kopiera"), dl = el("button", "btn-small", "Ladda ner");
  cp.type = dl.type = "button";
  cp.onclick = async () => { await ktCopy(code); cp.textContent = "✓ Kopierad"; };
  dl.onclick = () => ktFile(`studiverse-aterstallningskod-${name}.txt`, `Återställningskod till Studiverse\r\n\r\nAnvändarnamn: ${name}\r\nKod: ${code}\r\n\r\nMed koden kan du välja ett nytt lösenord om du glömmer ditt.\r\nSpara den så att bara du kommer åt den.\r\n`, "text/plain");
  row.append(cp, dl); box.append(el("code", "", code), row);
  return box;
}
function ktShowRec(code, name) {
  return new Promise(done => {
    const card = ktCard(); if (!card) return done();
    const logo = el("div", "login-logo"); logo.innerHTML = KT_KEY_SVG;
    card.replaceChildren(logo, el("h1", "", "Spara koden"), el("p", "muted", "Glömmer du lösenordet är koden enda sättet att själv komma in igen. Den visas bara nu."), ktRecBox(code, name));
    const l = el("label", "kt-chk"), c = el("input"), go = el("button", "adv-btn big", "Fortsätt"); c.type = "checkbox"; go.type = "button"; go.disabled = true;
    c.onchange = () => { go.disabled = !c.checked; }; go.onclick = () => done();
    l.append(c, el("span", "", "Jag har sparat koden")); card.append(l, go);
  });
}
async function ktCopy(text) {
  try { await navigator.clipboard.writeText(text); }
  catch { const t = el("textarea"); t.value = text; document.body.append(t); t.select(); try { document.execCommand("copy"); } catch { /* går inte här */ } t.remove(); }
}
function ktFile(name, text, type = "application/json") {
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name;
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

// ---------- Den gamla delade inloggningen (tills ägaren har skapat sitt konto) ----------
function ktOldLogin(message = "") {
  ktForm({ title: "Studiverse", text: "Logga in för att öva.", msg: message, ok: "Logga in", busy: "Loggar in …",
    fields: [ktInput("Lösenord", { type: "password", name: "pw", id: "loginPw", auto: "current-password" })],
    go: async (v, btn) => {
      if (!v.pw) throw new Error("Skriv lösenordet.");
      const r = await ktApi({ mode: "login", password: v.pw });
      if (!r.token) throw new Error("Något gick fel. Försök igen.");
      // Har enheten haft ett eget konto (servern är tillbaka på en äldre version) är det gamla kontots data äldre: lägg ihop, ta inte bort
      if (load("sync.owner", null)) for (const k of ["sync.base", "sync.ver", "sync.owner"]) { localStorage.removeItem(k); ktOwnerHere = null; }
      save("sync.token", r.token);
      document.body.classList.remove("login-mode");
      burst(btn, ["✨", "🎉", "⭐"], 14);
      await syncNow({ force: true });   // hämta kontots kort och lägg till det som redan fanns här
      showHome();
      toast("✅ Inloggad – allt synkas med kontot");
      if (typeof mascotGreet === "function") mascotGreet(true);
      setTimeout(ktOffer, 2500);
    } });
}
// Databasen är kopplad men ingen har gjort ett eget konto än: erbjud den som är inloggad att göra det
async function ktOwnerless() {
  if (!syncOn() || !syncToken() || ktMe()) return false;
  try { const h = await ktApi({ mode: "hello" }, 8000); return !!h.accounts && !h.claimed; } catch { return false; }
}
async function ktOffer() {
  if (load("sync.later", "") === todayKey() || !await ktOwnerless()) return;
  for (let i = 0; i < 90; i++) {   // vänta tills startsidan är fri
    if (currentView === "home" && !document.querySelector(".mpop-bg, .cdlg-bg, .chest-bg, .lg-res-bg, .cos-bg, .srs-bg, .mwait-bg, .cs-sheet-bg, .ob-bg, .chat-panel.open, .notes-panel.open")) break;
    await new Promise(ok => setTimeout(ok, 1000));
  }
  if (currentView !== "home" || ktMe()) return;
  const yes = await confirmDialog({ title: "Dags för ett eget konto", icon: "👤", ok: "Skapa mitt konto", cancel: "Senare",
    text: "Appen har fått egna konton. Är det du som sköter appen? Då blir du ägare, och allt du har följer med: kort, XP, anteckningar och inställningar. En kopia sparas först." });
  if (yes) showClaim(); else ktPut("sync.later", todayKey());
}
function showClaim() {
  render("tpl-login", "login");
  document.body.classList.add("login-mode");
  goBack = null; reopen = null;
  const list = el("ul", "kt-list");
  for (const t of ["Allt du har flyttas till ditt konto, och en kopia sparas först.", "Du blir ägare och kan bjuda in andra. Gör det här bara om det är du som sköter appen.", "Dina andra enheter loggas ut. Logga in på dem med det nya kontot, så följer allt med dit också."]) list.append(el("li", "", t));
  ktForm({ title: "Skapa ditt konto", before: list, ok: "Skapa mitt konto", busy: "Skapar kontot …",
    fields: [ktInput("Användarnamn", { name: "name", id: "ktName", auto: "username", max: 20, hint: "3–20 tecken, utan mellanslag" }), ktInput("Lösenord", { type: "password", name: "pw", id: "ktPw", auto: "new-password", hint: "Minst 8 tecken. Ta inte det gamla delade lösenordet." }),
      ktInput("Lösenordet igen", { type: "password", name: "pw2", id: "ktPw2", auto: "new-password" })],
    links: [["Inte nu", () => { document.body.classList.remove("login-mode"); showHome(); }]],
    go: async (v, btn) => {
      ktCheckNew(v);
      btn.textContent = "Sparar det senaste …";
      if (!await ktSyncDone()) throw new Error("Det senaste kunde inte sparas på det gamla kontot. Kontrollera internet och försök igen.");
      btn.textContent = "Flyttar dina kort …";
      const pk = await ktKey(v.name, v.pw), ask = () => ktApi({ mode: "claim", name: v.name, pk, have: syncVersion }, 60000);
      let r = null;
      for (let i = 0; !r; i++) {
        try { r = await ask(); }
        catch (e) {   // Cloudflare visar en gammal version en liten stund: vänta in den nya
          if (e.code !== "stale" || i >= 9) throw e;
          btn.textContent = "Väntar på det senaste …"; await new Promise(ok => setTimeout(ok, 8000));
        }
      }
      await ktAdopt(r, "base");
      await ktShowRec(r.rec, r.me.name);
      ktReload(r.me.name);
    } });
}

// Sådant som är för stort för att synkas och därför bara finns på enheten
async function ktOnlyHere() {
  const out = [], n = v => (Array.isArray(v) ? v.length : v && typeof v === "object" ? Object.keys(v).length : 0);
  if (n(load("app.examFull", null))) out.push("rättade prov med alla frågor och svar (resultaten finns kvar)");
  if (load("app.examCur", null)) out.push("provet du håller på med");
  if (Object.keys(localStorage).some(k => k.startsWith("app.bgimg."))) out.push("egna bakgrundsbilder");
  try { await ibKorgLoad(); } catch { /* ingen korg */ }
  if (typeof IB !== "undefined" && IB.items.length) out.push("det som ligger i korgen i Smart import (kommer inte med i säkerhetskopian)");
  return out;
}

// ---------- Logga ut ----------
async function logout() {
  if (!ktMe()) {   // gamla delade kontot
    if (!confirm("Logga ut från kontot på den här enheten?")) return;
    localStorage.removeItem("sync.token"); localStorage.removeItem("sync.base");
    setSyncStatus("idle"); showLogin("Du är utloggad.");
    return;
  }
  const only = await ktOnlyHere(), extra = el("div", "kt-only");
  if (only.length) {
    const ul = el("ul", "kt-list"); only.forEach(t => ul.append(el("li", "", t)));
    extra.append(el("p", "", "Det här finns bara på den här enheten och tas bort:"), ul, ktBtn("Ladda ner en säkerhetskopia först", "", e => backupNow(e.currentTarget)));
  }
  if (!await ktAsk({ title: "Logga ut?", icon: "👋", ok: "Logga ut", extra, text: "Kort, framsteg och anteckningar är sparade på ditt konto. De tas bort från den här enheten och kommer tillbaka när du loggar in igen.", run: async () => true })) return;
  toast("Sparar det senaste …");
  if (!await ktSyncDone()) {
    const last = load("sync.last", 0);
    if (!await confirmDialog({ title: "Allt är inte sparat", icon: "⚠️", danger: true, ok: "Logga ut ändå", cancel: "Vänta", text: `Kontot gick inte att nå. Det du har gjort ${last ? "sedan " + ktAgo(last) : "här"} försvinner om du loggar ut nu.` })) return;
  }
  try { await syncApi({ mode: "logout" }, 6000); } catch { /* enheten loggas ut ändå */ }
  ktFreeze(); await ktWipe(); ktReload();
}

// =====================================================================
//  Inställningar → Konto
// =====================================================================
function setupAccountSettings() {
  const box = $("#acctBox"); if (!box) return;
  const on = syncOn() && syncToken(), me = ktMe();
  $("#acctStatus").textContent = accountText();
  $("#acctName").textContent = me ? "👤 " + me.name : "👥 Delat konto";
  $("#btnSyncNow").classList.toggle("hidden", !on);
  $("#btnLogout").classList.toggle("hidden", !on);
  $("#btnAcct").classList.toggle("hidden", !me);
  $("#adminRow").classList.toggle("hidden", !ktAdmin());
  $("#btnSyncNow").onclick = () => syncNow({ force: true });
  $("#btnLogout").onclick = logout;
  $("#btnAcct").onclick = showKonto;
  $("#btnAdmin").onclick = showAdmin;
  $("#betaRow").classList.toggle("hidden", !ktAdmin());
  $("#btnBeta").onclick = showBeta;
  $("#fbRow").classList.toggle("hidden", !me);
  $("#btnFeedback").onclick = showFeedback;
  const meter = $("#aiMeter");
  if (me && !(me.role !== "admin" && me.tier === "free")) { KT_USE = null; ktUsage().then(u => { if (u?.ai && document.contains(meter)) { meter.replaceChildren(ktMeter(u.ai, u.more, true)); meter.classList.remove("hidden"); meter.setAttribute("role", "button"); meter.setAttribute("aria-label", "Visa din AI-användning"); meter.tabIndex = 0; meter.onclick = showKonto; meter.onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); showKonto(); } }; } }); }
  if (ktAdmin()) $("#fbInfo").textContent = "Läs det andra har skrivit, svara och bocka av";
  fbBadge();
  // Ägarens AI-inställningar visas inte för vanliga konton, och den gamla AI-kopplingen bara utan konto
  view.querySelectorAll(".own-only").forEach(x => x.classList.toggle("hidden", ktPlain()));
  view.querySelectorAll(".no-acct").forEach(x => x.classList.toggle("hidden", !!me));
  const own = $("#btnAcctOwn"); own.onclick = showClaim;
  if (on && !me) ktOwnerless().then(y => { if (document.contains(own)) own.classList.toggle("hidden", !y); });
}

function ktAgo(ts) {
  if (!ts) return "aldrig";
  const d = new Date(ts), today = new Date(); today.setHours(0, 0, 0, 0);
  const days = Math.floor((today - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 86400000 + 0.5), t = d.toLocaleTimeString("sv-SE", { hour: "2-digit", minute: "2-digit" });
  return days <= 0 ? "i dag " + t : days === 1 ? "i går " + t : days < 7 ? days + " dagar sedan" : ktDate(ts);
}
function ktDate(ts) { return new Date(ts).toLocaleDateString("sv-SE", { day: "numeric", month: "long", year: "numeric" }); }
// En ruta som frågar efter något och gör klart jobbet innan den stängs. run(values) får kasta fel, som visas i rutan.
function ktAsk({ title, text, icon = "🔒", fields = [], extra = null, ok = "Spara", danger = false, run }) {
  return new Promise(resolve => {
    const bg = el("div", "cdlg-bg"), box = el("form", "cdlg kt-dlg" + (danger ? " danger" : "")), m = el("p", "login-msg");
    box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.noValidate = true; m.setAttribute("role", "alert");
    box.append(el("div", "cdlg-icon", icon), el("h3", "", title)); if (text) box.append(el("p", "", text));
    box.append(...fields, ...(extra ? [extra] : []), m);
    const row = el("div", "cdlg-row"), no = el("button", "btn secondary", "Avbryt"), yes = el("button", "btn " + (danger ? "bad" : "good"), ok);
    no.type = "button"; yes.type = "submit"; row.append(no, yes); box.append(row); bg.append(box); document.body.append(bg);
    requestAnimationFrame(() => bg.classList.add("show"));
    let busy = false;
    const done = v => { bg.classList.remove("show"); document.removeEventListener("keydown", key); setTimeout(() => bg.remove(), 200); resolve(v); };
    const key = e => { if (e.key === "Escape" && !busy) done(null); };
    document.addEventListener("keydown", key); no.onclick = () => { if (!busy) done(null); };
    box.onsubmit = async e => {
      e.preventDefault(); if (busy) return;
      busy = true; yes.disabled = no.disabled = true; yes.textContent = "Vänta …"; m.textContent = "";
      await new Promise(k => setTimeout(k, 30));
      try { const v = await run(Object.fromEntries(fields.map(f => [f._in.name, f._in.value]))); busy = false; done(v ?? true); }
      catch (err) { busy = false; m.textContent = String(err?.message || err); yes.disabled = no.disabled = false; yes.textContent = ok; }
    };
    setTimeout(() => (fields[0]?._in || yes).focus(), 80);
  });
}
function ktRecDialog(title, code, name, text) {
  return new Promise(done => {
    const bg = el("div", "cdlg-bg"), box = el("div", "cdlg kt-dlg"), row = el("div", "cdlg-row"), ok = el("button", "btn good", "Klart"); ok.type = "button";
    box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true");
    const ic = el("div", "cdlg-icon kt-key"); ic.innerHTML = KT_KEY_SVG;
    box.append(ic, el("h3", "", title), el("p", "", text), ktRecBox(code, name)); row.append(ok); box.append(row); bg.append(box); document.body.append(bg);
    requestAnimationFrame(() => bg.classList.add("show"));
    ok.onclick = () => { bg.classList.remove("show"); setTimeout(() => bg.remove(), 200); done(); };
  });
}

// =====================================================================
//  Kontosidan
// =====================================================================
const KT_AREAS = [["foto", "Foton", "Fota och översätt"], ["import", "Importer", "Smart import och bilder i chatten"], ["prov", "Prov", "Provläget och generalrepetitionen"]];
function ktBtn(text, cls, fn) { const b = el("button", "kt-b " + cls, text); b.type = "button"; b.onclick = fn; return b; }
function ktBox(title, ...kids) { const s = el("section", "kt-box"); if (title) s.append(el("h3", "", title)); s.append(...kids); return s; }
async function showKonto() {
  const me = ktMe(); if (!me) return showSettings();
  titleEl.textContent = "Mitt konto";
  render("tpl-konto", "konto");
  goBack = showSettings; reopen = showKonto;
  const v = view.querySelector(".kt"), head = el("div", "kt-head " + (me.role === "admin" ? "admin" : me.tier)), tx = el("div");
  tx.append(el("h2", "", me.name), el("span", "kt-badge", me.role === "admin" ? "Ägare" : (ktTrial(me) ? "Testar " : "") + KT_TIER[me.tier]), el("small", "", "Hämtar …"));
  head.append(el("span", "kt-av", [...me.name][0].toUpperCase()), tx);
  const week = ktBox("AI den här veckan", el("p", "muted", "Hämtar …"));
  const pass = ktBox("Lösenord", el("p", "muted small", "Byter du lösenord loggas dina andra enheter ut, och du får en ny återställningskod."), ktRowOf(ktBtn("Byt lösenord", "go", ktChangePass), ktBtn("Ny återställningskod", "", ktNewRec)));
  const dev = ktBox("Enheter", el("p", "muted small", "Hämtar …"));
  const data = ktBox("Min data", el("p", "muted small", "Ladda ner allt som en fil. Du kan lägga tillbaka den under Inställningar → Konto och data."), ktRowOf(ktBtn("Ladda ner allt", "go", e => backupNow(e.currentTarget))));
  v.append(head, week, pass, dev, data);
  if (me.role !== "admin") data.append(ktBtn("Ta bort kontot", "bad", ktDelete));
  let r;
  try { r = await ktApi({ mode: "me" }); } catch (e) { if (document.contains(week)) week.replaceChildren(el("h3", "", "AI den här veckan"), el("p", "muted", "⚠ " + e.message)); return; }
  if (!document.contains(week)) return;
  ktPut("sync.me", { id: r.me.id, name: r.me.name, tier: r.me.tier, role: r.me.role, ...(r.me.trial ? { trial: r.me.trial } : {}) });
  if (r.me.tier !== me.tier && me.role !== "admin") return showKonto();   // nivån har ändrats
  tx.querySelector("small").textContent = r.me.created ? "Konto sedan " + ktDate(r.me.created) : "";
  const free = me.role !== "admin" && r.me.tier === "free", trial = ktTrial(r.me);
  if (free) week.replaceChildren(el("h3", "", "Din plan"), el("p", "", "Du har Gratis. Öva så mycket du vill, skriv egna kort och hämta kortlekar av dina vänner."), el("p", "muted", "AI:n och importen ingår i Basic och Premium."), ktBtn("Se planerna", "go", () => showPlans()));
  else {
  week.replaceChildren(el("h3", "", me.role === "admin" ? "AI den här veckan" : "Din AI"), ...(trial ? [el("p", "gr-trial", `Basic gratis till och med ${grDate(trial)}`)] : []), ...(r.ai ? [ktMeter(r.ai, r.more)] : []));
  for (const [id, name, info] of KT_AREAS) {
    const [n, max] = r.use[id] || [0, 0], row = el("div", "kt-use"), bar = el("div", "kt-bar"), fill = el("i");
    fill.style.width = (max ? Math.min(100, 100 * n / max) : 0) + "%"; bar.append(fill); if (max !== null && n >= max) row.classList.add("full");
    const t = el("div"); t.append(el("b", "", name), el("span", "", max === null ? `${n} st` : `${n} av ${max}`));
    row.append(t); if (max !== null) row.append(bar); row.append(el("small", "muted", info + (r.more?.[id] ? ` · ${id === "import" ? "en" : "ett"} till ${ktWhen(r.more[id])}` : ""))); week.append(row);
  }
  week.append(el("p", "muted small", me.role === "admin" ? "Du är ägare och har inget eget tak. Taket för hela appen gäller även dig." : `Antalen fylls också på lite varje natt. Ord, chatt och rättningar räknas bara i Veckans AI.`), ktBtn("Se planerna", "", () => showPlans()));
  }
  dev.replaceChildren(el("h3", "", "Enheter"), el("p", "", r.devices === 1 ? "Du är bara inloggad här." : `Du är inloggad på ${r.devices} enheter.`));
  if (r.devices > 1) dev.append(ktRowOf(ktBtn("Logga ut de andra", "", async e => {
    const b = e.currentTarget; b.disabled = true;
    try { await ktApi({ mode: "logoutOthers" }); toast("De andra enheterna är utloggade"); showKonto(); } catch (x) { toast("⚠ " + x.message); b.disabled = false; }
  })));
  if (r.copy) data.querySelector(".kt-row").append(ktBtn("Ladda ner kopian från " + new Date(r.copy).toLocaleDateString("sv-SE", { day: "numeric", month: "short" }).replace(".", ""), "", ktOldCopy));
}

// ---------- Planerna: Basic och Premium bredvid varandra ----------
// Antalen och priset kommer från servern (ägarsidan → Tak och pris per vecka), så att de alltid stämmer.
const PL_ICON = {
  free: '<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="12" y="20" width="30" height="36" rx="6"/><path d="M22 20v-3a6 6 0 0 1 6-6h18a6 6 0 0 1 6 6v25a6 6 0 0 1-6 6h-4"/><path d="m20 39 5 5 9-10"/></svg>',
  basic: '<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="15" y="12" width="34" height="42" rx="7"/><path d="M24 25h16M24 34h16M24 43h9"/></svg>',
  premium: '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M20 17.5 27 11h22a7 7 0 0 1 7 7v26a7 7 0 0 1-6 6.9"/><rect x="9" y="17" width="34" height="38" rx="7"/><path class="f" d="m26 25 3.3 6.9 7.5 1-5.5 5.2 1.4 7.5L26 42l-6.7 3.6 1.4-7.5-5.5-5.2 7.5-1Z"/></svg>'
};
const PL_CHECK = '<svg class="pl-ok" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11"/><path d="m7.2 12.4 3.2 3.2 6.4-6.8"/></svg>';
function plRow(num, text, info) {
  const li = el("li"), t = el("span"); li.innerHTML = PL_CHECK;
  if (num) t.append(el("b", "", num), " "); t.append(text); if (info) t.append(el("small", "", info));
  li.append(t); return li;
}
function plCard(id, P, mine) {
  const p = P[id] || {}, card = el("section", "pl-card " + id + (mine === id ? " mine" : "")), ic = el("span", "pl-ic"), price = el("div", "pl-price"), ul = el("ul"), st = (n, a, b) => n === 1 ? a : b;
  ic.innerHTML = PL_ICON[id];
  card.append(ic, el("h2", "", KT_TIER[id]), el("p", "pl-sub", id === "free" ? "Plugga utan AI" : id === "basic" ? "För vardagens plugg" : "För dig som använder AI mycket"));
  if (id === "free") {
    card.append(price); price.append(el("b", "", "0 kr"), el("small", "", "Så länge du vill"));
    card.append(el("span", "pl-mine" + (mine === "free" ? "" : " off"), mine === "free" ? "Din plan" : "Ingår i alla planer"));
    ul.append(plRow("", "Alla övningar, spel och Äventyr"), plRow("", "Skriv in hur många kort du vill"), plRow("", "Smart pluggande"), plRow("", "Vänner och liga", "Du kan hämta dina vänners kortlekar"), plRow("", "Samma kort på mobil och dator"));
    card.append(ul, el("p", "pl-no", "Ingen AI och ingen import")); return card;
  }
  // Har man Premium visas inget pris på Premium
  if (id === "premium" && mine === "premium") price.append(el("b", "", "Du har Premium"), el("small", "", "Allt här nedanför ingår"));
  else if (p.price) price.append(el("b", "", "$" + (p.price % 1 ? p.price.toFixed(2).replace(".", ",") : p.price)), el("small", "", `per vecka, ungefär ${Math.round(p.price * P.kr)} kr`));
  else price.append(el("b", "", "Pris kommer"), el("small", "", "Det är inte bestämt än"));
  card.append(price);
  if (mine === id) card.append(el("span", "pl-mine", id === "basic" && ktTrial() ? `Din plan till ${grWhen(ktTrial())}` : "Din plan"));
  else if (id === "premium" || mine === "free") {
    const b = el("button", "pl-go", `Jag vill ha ${KT_TIER[id]}`); b.type = "button"; card.append(b);
    b.onclick = () => { if (!FB_DRAFT.text.trim()) { FB_DRAFT.kind = "ide"; FB_DRAFT.text = `Jag vill byta till ${KT_TIER[id]}.`; } showFeedback(); };
  }
  else card.append(el("span", "pl-mine off", "Ingår i Premium"));
  card.append(el("h3", "", id === "premium" ? "Allt i Basic, men med:" : P.free ? "Allt i Gratis, och dessutom:" : "Det här ingår:"));
  ul.append(plRow(p.foto, st(p.foto, "foto", "foton") + " i veckan", "Fota en text och få den översatt"), plRow(p.import, st(p.import, "import", "importer") + " i veckan", "Gör kort av böcker, bilder och filer"), plRow(p.prov, "prov i veckan", "AI gör provet och rättar det"));
  if (id === "premium") {
    if (P.times > 1) ul.append(plRow(String(P.times).replace(".", ","), "gånger högre AI-gräns", "För chatt, rättningar, matte och allt annat med AI"));
    ul.append(plRow("", "En starkare AI på nästan allt", "I Basic tar den bara det svåra"));
  } else ul.append(plRow("", "Chatt, ord och rättningar med AI"), ...(P.free ? [plRow("", "Samtal, skrivuppgifter och nya texter med AI")] : [plRow("", "Alla övningar, spel och Äventyr"), plRow("", "Samma kort på mobil och dator")]));
  card.append(ul); return card;
}
async function showPlans(as = null) {
  const me = ktMe(); if (!me) return showSettings();
  titleEl.textContent = "Planer";
  render("tpl-konto", "planer");
  goBack = showKonto; reopen = showPlans;
  const v = view.querySelector(".kt"), own = me.role === "admin", wait = el("p", "muted", "Hämtar …"); v.classList.add("pl"); v.append(wait);
  let P;
  try { P = (await ktApi({ mode: "me" })).plans; } catch (e) { wait.textContent = "⚠ " + e.message; return; }
  if (!document.contains(wait)) return;
  if (!P) { wait.textContent = own ? "Servern är inte uppdaterad än. Klistra in nya worker.js i Cloudflare och tryck Deploy." : "Planerna går inte att visa just nu. Försök igen senare."; return; }
  // Alla planer står alltid på rad. På en bred skärm är det hela kort. På mobilen är det tre små kort, och det man trycker på visas i sin helhet under.
  const draw = mine => {
    const g = el("div", "pl-grid"), tabs = el("div", "pl-tabs"), ids = P.free ? ["free", "basic", "premium"] : ["basic", "premium"], cards = ids.map(id => plCard(id, P, mine));
    const pick = n => { cards.forEach((c, i) => c.classList.toggle("sel", i === n)); [...tabs.children].forEach((b, i) => { b.classList.toggle("on", i === n); b.setAttribute("aria-pressed", i === n); }); };
    ids.forEach((id, i) => {
      const b = el("button", "pl-tab " + id), ic = el("span", "pl-ic"), p = P[id]?.price; b.type = "button"; ic.innerHTML = PL_ICON[id];
      b.append(ic, el("b", "", KT_TIER[id]), el("small", "", id === mine ? "Din plan" : id === "free" ? "0 kr" : p ? `${Math.round(p * P.kr)} kr/vecka` : "Pris kommer")); b.onclick = () => pick(i); tabs.append(b);
    });
    g.append(tabs, ...cards); pick(Math.min(ids.length - 1, ids.indexOf(mine) + 1));   // planen efter den man har
    return g;
  };
  let grid = draw(own ? "basic" : me.tier); wait.remove();
  if (own) v.append(el("p", "muted small", "Du är ägare. Välj vems sida du vill se."), ktSeg([...(P.free ? [["free", "Har Gratis"]] : []), ["basic", "Har Basic"], ["premium", "Har Premium"]], "basic", id => { const g = draw(id); grid.replaceWith(g); grid = g; }));
  v.append(grid, el("p", "muted small pl-note", "Antalen är det mesta du kan göra på en vecka. All AI delar också på en gemensam gräns, så använder du mycket av en sak kan det bli mindre av en annan. Varje natt får du tillbaka en sjundedel."));
}
function ktRowOf(...b) { const r = el("div", "kt-row"); r.append(...b); return r; }
async function ktChangePass() {
  const me = ktMe();
  const r = await ktAsk({ title: "Byt lösenord", ok: "Byt", fields: [ktInput("Nuvarande lösenord", { type: "password", name: "old", auto: "current-password" }), ktInput("Nytt lösenord", { type: "password", name: "pw", auto: "new-password", hint: "Minst 8 tecken" }), ktInput("Lösenordet igen", { type: "password", name: "pw2", auto: "new-password" })],
    run: async v => {
      const bad = ktBadPass(v.pw, me.name) || (v.pw !== v.pw2 ? "Lösenorden är inte likadana." : ""); if (bad) throw new Error(bad);
      return ktApi({ mode: "password", old: await ktKey(me.name, v.old), pk: await ktKey(me.name, v.pw) });
    } });
  if (!r) return;
  await ktRecDialog("Lösenordet är bytt", r.rec, me.name, "Här är din nya återställningskod. Den gamla gäller inte längre, och den här visas bara nu.");
  if (currentView === "konto") showKonto();
}
async function ktNewRec() {
  const me = ktMe();
  const r = await ktAsk({ title: "Ny återställningskod", text: "Den gamla koden slutar gälla.", ok: "Ge mig en ny", fields: [ktInput("Ditt lösenord", { type: "password", name: "old", auto: "current-password" })], run: async v => ktApi({ mode: "newrec", old: await ktKey(me.name, v.old) }) });
  if (r) ktRecDialog("Din nya kod", r.rec, me.name, "Spara den på ett säkert ställe. Den visas bara nu.");
}
// Kontot har en kopia från dygnet innan. Den laddas ner i samma format som en vanlig säkerhetskopia.
async function ktOldCopy(e) {
  const b = e.currentTarget; b.disabled = true;
  try {
    const r = await ktApi({ mode: "copy" }, 40000), data = JSON.parse(r.raw), when = new Date(r.at);
    ktFile(`spanska-kopia-${todayKey(when)}.json`, JSON.stringify({ app: "Spanska", kind: "backup", format: 1, created: when.toISOString(), appVersion: null, configs: (data["app.configs"] || []).map(c => c.name), data, images: {} }));
    toast("💾 Kopian är nedladdad");
  } catch (x) { toast("⚠ " + x.message); } finally { b.disabled = false; }
}
async function ktDelete() {
  const me = ktMe();
  const r = await ktAsk({ title: "Ta bort kontot?", icon: "🗑️", danger: true, ok: "Ta bort allt", text: "Kort, framsteg, anteckningar och statistik tas bort från kontot och den här enheten direkt. Det går inte att ångra. Dina andra enheter loggas ut. Ladda gärna ner allt först.",
    fields: [ktInput("Ditt lösenord", { type: "password", name: "old", auto: "current-password" })], run: async v => ktApi({ mode: "deleteMe", old: await ktKey(me.name, v.old) }) });
  if (!r) return;
  ktFreeze(); await ktWipe(); ktReload();
}

// =====================================================================
//  🛠️ Adminsidan (bara ägaren – servern kontrollerar)
// =====================================================================
// Vad en vanlig AI-fråga kostar i snitt på en nivå (allt utom foton, importer och prov, som har egna tak).
// Summan av kostnaderna delat med antalet frågor: det man gör ofta väger alltså tyngst, och en dyr funktion som sällan används knappt alls.
// Kontona de senaste fyra veckorna räknas. Finns det för få frågor där tas ägarens egna med (samma siffror som under Kostnad).
const KT_MIX_USERS = 50, KT_MIX_MIN = 20;
function ktMix(d, t) {
  const sum = {}, add = o => { for (const [a, [n, usd]] of Object.entries(o || {})) if (!["foto", "import", "prov", "test"].includes(a) && n > 0) { const r = sum[a] ||= [0, 0]; r[0] += n; r[1] += usd; } };
  const all = () => Object.values(sum).reduce((s, r) => [s[0] + r[0], s[1] + r[1]], [0, 0]);
  add(d.mix?.[t]); const users = all()[0]; let own = false;
  if (users < KT_MIX_USERS) { add(acSum()[t]); own = all()[0] > users; }
  const [n, usd] = all();
  return { n, users, own, avg: n >= KT_MIX_MIN ? usd / n / 1e6 : null, rows: Object.entries(sum).map(([a, [k, u]]) => ({ a, k, share: k / n, each: u / k })).sort((x, y) => y.k - x.k) };
}
const ktAdm = (act, more = {}) => ktApi({ mode: "adm", act, ...more });
function ktSeg(opts, val, fn) {
  const s = el("div", "kt-seg"); s.setAttribute("role", "group");
  for (const [id, name] of opts) { const b = el("button", "kt-s " + id + (id === val ? " on" : ""), name); b.type = "button"; b.setAttribute("aria-pressed", id === val);
    b.onclick = () => { if (b.classList.contains("on")) return; [...s.children].forEach(x => { x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", x === b); }); s._val = id; fn?.(id, s); }; s.append(b); }
  s._val = val; return s;
}
const ktInviteUrl = code => location.origin + location.pathname + "#kod=" + code;
const ktInviteText = code => `Du är inbjuden till Studiverse!\n1. Öppna ${ktInviteUrl(code)}\n2. Välj användarnamn och lösenord.\n3. Spara återställningskoden du får.\nInbjudningskoden är ${code}`;
// ---------- 🧪 Beta: funktioner som bara ägaren ser (⚙ → Beta). Lägg till en rad här för varje ny beta ----------
const BETAS = [
  { id: "klassrum", icon: "🎓", name: "Klassrummet", d: "Bläckfisken är lärare vid tavlan: lektioner, läxor, generalrepetition och samtal", ok: () => cfg().type !== "math", no: "Finns för språk och skolämnen, inte för matte. Byt ämne i ☰.", go: () => showClassroom() }
];
function showBeta() {
  if (!ktAdmin()) return showSettings();
  titleEl.textContent = "Beta";
  render("tpl-admin", "beta");
  goBack = showSettings; reopen = showBeta;
  const list = BETAS.map(x => {
    const ok = x.ok(), b = el("button", "beta-row"); b.type = "button"; b.disabled = !ok;
    const tx = el("span", "beta-tx"); tx.append(el("b", "", x.name), el("small", "muted", ok ? x.d : x.no));
    b.append(el("span", "beta-ic", x.icon), tx, el("span", "beta-go", ok ? "›" : ""));
    b.onclick = x.go;
    return b;
  });
  view.querySelector(".kt").append(el("p", "muted", "Funktioner som inte är klara än. Bara du ser dem, inga andra konton."), ...list);
}
async function showAdmin() {
  if (!ktAdmin()) return showSettings();
  titleEl.textContent = "Konton";
  render("tpl-admin", "admin");
  goBack = showSettings; reopen = showAdmin;
  const v = view.querySelector(".kt"); v.append(el("p", "muted", "Hämtar …"));
  await ktAdminDraw(v);
}
async function ktAdminDraw(v, note = null) {
  let d;
  try { d = await ktAdm("list"); } catch (e) { if (document.contains(v)) v.replaceChildren(el("p", "sn-note", "⚠ " + e.message), ktRowOf(ktBtn("Försök igen", "go", showAdmin))); return; }
  if (!document.contains(v)) return;
  const again = n => ktAdminDraw(v, n), act = (fn, msg) => async e => {
    const b = e?.currentTarget; if (b) b.disabled = true;
    try { const r = await fn(); if (msg) toast(msg); await again(); return r; } catch (x) { toast("⚠ " + x.message); if (b) b.disabled = false; }
  };
  if (d.limits.weekUsd === undefined || !d.unit) { v.replaceChildren(el("p", "sn-note", "Servern är inte uppdaterad än. Klistra in nya worker.js i Cloudflare och tryck Deploy.")); return; }
  // Kostnad
  const cost = ktBox("Kostnad"), use = ktMeter({ usd: d.users.find(u => u.role === "admin")?.week || 0, total: d.week, cap: d.limits.weekUsd * 1e6 });
  const sum = el("div", "kt-sum"); for (const [a, b] of [["I dag", acMoney(d.today)], ["Totalt", acMoney(d.users.reduce((s, u) => s + u.usd, 0))], ["Konton", String(d.users.length)]]) { const x = el("div"); x.append(el("small", "", a), el("b", "", b)); sum.append(x); }
  cost.append(use, sum);
  // Bjud in
  const inv = ktBox("Bjud in"), tier = ktSeg([...(d.free ? [["free", `Testa ${d.free} dagar`]] : []), ["basic", "Basic"], ["premium", "Premium"]], d.free ? "free" : "basic"), num = ktInput("Hur många ska använda koden?", { type: "number", name: "n", value: "1" }), who = ktInput("Anteckning till dig själv", { name: "note", max: 60, hint: "Till exempel: Klassen, eller ett namn" });
  num._in.min = 1; num._in.max = 50; num._in.inputMode = "numeric";
  inv.append(tier, ...(d.free ? [el("p", "muted small", `Testa ger Basic i ${d.free} dagar. Sedan blir kontot Gratis av sig självt, utan AI. Basic och Premium gäller tills du ändrar.`)] : []), num, who, ktBtn("Skapa inbjudan", "go wide", async e => {
    const b = e.currentTarget; b.disabled = true;
    try { const r = await ktAdm("code", { tier: tier._val, uses: num._in.value, note: who._in.value }); await again(r.code); } catch (x) { toast("⚠ " + x.message); b.disabled = false; }
  }));
  if (note) { const n = el("div", "kt-new"), c = ktBtn("Kopiera inbjudan", "go", async () => { await ktCopy(ktInviteText(note)); c.textContent = "✓ Kopierad"; }); n.append(el("small", "", "Ny kod"), el("code", "", note), c); inv.append(n); }
  const live = d.codes.filter(c => c.used < c.uses);
  for (const c of live) {
    const row = el("div", "kt-code"), tx = el("div"); tx.append(el("code", "", c.code), el("small", "muted", [c.tier === "free" ? `Testa ${d.free} dagar` : KT_TIER[c.tier], c.uses > 1 ? `${c.used} av ${c.uses} använda` : "inte använd", c.note].filter(Boolean).join(" · ")));
    row.append(tx, ktRowOf(ktBtn("Kopiera", "", async e => { const b = e.currentTarget; await ktCopy(ktInviteText(c.code)); b.textContent = "✓"; }), ktBtn("Ta bort", "bad", act(() => ktAdm("uncode", { code: c.code }), "Koden är borttagen")))); inv.append(row);
  }
  // Konton
  const list = ktBox(`Konton (${d.users.length})`);
  for (const u of d.users) {
    const c = el("article", "kt-user" + (u.off ? " off" : "")), h = el("div", "kt-uh"), tx = el("div"), L = d.limits[u.tier], trial = ktTrial(u);
    tx.append(el("b", "", u.name), el("small", "muted", `${u.off ? "Avstängt · " : ""}Aktiv ${ktAgo(u.seen)}${u.note ? " · " + u.note : ""}`));
    h.append(el("span", "kt-av small " + (u.role === "admin" ? "admin" : u.tier), [...u.name][0].toUpperCase()), tx, el("strong", "", acMoney(u.week))); c.append(h);
    if (trial) c.append(el("p", "gr-trial", `Testar Basic till och med ${grDate(trial)}`));
    c.append(el("p", "kt-nums", !L ? `Ingen AI på Gratis · Totalt ${acMoney(u.usd)}` : (u.role === "admin" ? KT_AREAS.map(([a, n]) => `${n} ${u.use[a] || 0}`) : KT_AREAS.map(([a, n]) => `${n} ${u.q?.[a] ?? (u.use[a] || 0)}/${L[a]}`)).join(" · ") + (u.role === "admin" ? "" : ` · Saldo använt ${acMoney(u.q?.usd ?? u.week)} av ${acMoney(L.usd * 1e6)}`) + ` · Totalt ${acMoney(u.usd)}`));
    if (u.areas.length) {
      const dt = el("details", "kt-info"), ul = el("ul", "kt-areas"); dt.append(el("summary", "", "Veckan per funktion"));
      for (const [a, n, usd] of u.areas.slice().sort((x, y) => y[2] - x[2])) { const li = el("li"); li.append(el("span", "", AC_AREAS[a] || a), el("small", "muted", n + " svar"), el("b", "", acMoney(usd))); ul.append(li); }
      dt.append(ul); c.append(dt);
    }
    if (u.role !== "admin") {
      const seg = ktSeg([...(d.free ? [["free", "Gratis"]] : []), ["basic", "Basic"], ["premium", "Premium"]], u.tier, (id, s) => act(() => ktAdm("set", { id: u.id, tier: id }), `${u.name} har nu ${KT_TIER[id]}`)({ currentTarget: s }));
      if (trial) c.append(ktBtn("Låt kontot behålla Basic", "", act(() => ktAdm("set", { id: u.id, tier: "basic" }), `${u.name} har Basic tills du ändrar`)));
      c.append(seg, ktRowOf(ktBtn("Ny återställningskod", "", async () => {
        if (!await confirmDialog({ title: `Ny kod till ${u.name}?`, icon: "🔑", ok: "Skapa kod", text: "Använd det här om personen har glömt både lösenordet och koden. Den gamla koden slutar gälla. Ge koden bara till personen själv." })) return;
        try { const r = await ktAdm("rec", { id: u.id }); ktRecDialog("Kod till " + u.name, r.rec, u.name, "Personen väljer Glömt lösenordet på inloggningen och skriver koden där. Den visas bara nu."); } catch (x) { toast("⚠ " + x.message); }
      }), u.off ? ktBtn("Öppna kontot", "go", act(() => ktAdm("set", { id: u.id, off: false }), `${u.name} kan logga in igen`)) : ktBtn("Stäng av", "bad", async e => {
        const b = e.currentTarget;
        if (await confirmDialog({ title: `Stänga av ${u.name}?`, icon: "⛔", danger: true, ok: "Stäng av", text: "Personen loggas ut och kan inte använda appen. All data finns kvar och du kan öppna kontot igen." })) act(() => ktAdm("set", { id: u.id, off: true }), `${u.name} är avstängd`)({ currentTarget: b });
      })));
    }
    list.append(c);
  }
  // Tak, priser och vad det blir om någon använder allt
  const lim = ktBox("Tak och pris per vecka"), g = el("div", "kt-lim"), ins = {}, out = el("div", "kt-calc"), T = [["basic", "Basic"], ["premium", "Premium"]];
  g.append(el("span"), el("b", "", "Basic"), el("b", "", "Premium"));
  const cell = (id, val, label) => { const i = el("input"); i.type = "text"; i.inputMode = "decimal"; i.autocomplete = "off"; i.value = val; i.setAttribute("aria-label", label); i.oninput = () => calc(); ins[id] = i; return i; };
  const val = id => { const n = Number(ins[id].value.trim().replace(",", ".")); return ins[id].value.trim() === "" || !Number.isFinite(n) || n < 0 ? NaN : n; };
  for (const [a, n] of KT_AREAS) g.append(el("span", "", n), ...T.map(([t, N]) => cell(t + "." + a, d.limits[t][a], `${n} per vecka i ${N}`)));
  g.append(el("span", "", "Högsta AI-kostnad ($)"), ...T.map(([t, N]) => cell(t + ".usd", d.limits[t].usd, `Högsta AI-kostnad i dollar per vecka i ${N}`)));
  g.append(el("span", "", "Pris för användaren ($)"), ...T.map(([t, N]) => cell(t + ".price", d.limits[t].price, `Pris i dollar per vecka för ${N}`)));
  const all = el("label", "kt-day"); all.append(el("span", "", "Högsta AI-kostnad för hela appen ($)"), cell("weekUsd", d.limits.weekUsd, "Högsta AI-kostnad i dollar per vecka för hela appen"));
  const $$ = usd => acMoney(usd * 1e6), row = (a, b, cls = "") => { const r = el("div", "kt-cr " + cls); r.append(el("span", "", a), el("b", "", b)); return r; };
  const mix = { basic: ktMix(d, "basic"), premium: ktMix(d, "premium") }, mixOpen = {};
  function calc() {
    out.replaceChildren();
    const worst = {};
    for (const [t, N] of T) {
      const box = el("section", "kt-cb " + t); box.append(el("h4", "", N));
      const parts = KT_AREAS.map(([a, n]) => [a, n, val(t + "." + a), d.unit[t][a], d.real[t][a]]), cap = val(t + ".usd"), price = val(t + ".price");
      if (parts.some(p => Number.isNaN(p[2])) || Number.isNaN(cap) || Number.isNaN(price)) { box.append(el("p", "muted small", "Fyll i ett tal i alla rutor.")); out.append(box); worst[t] = NaN; continue; }
      for (const [, n, k, u, real] of parts) box.append(row(`${n}: ${k} × ${$$(u)}${real ? "" : " *"}`, $$(k * u)));
      const total = parts.reduce((s, p) => s + p[2] * p[3], 0), left = price - cap; worst[t] = cap;
      box.append(row("Om alla antal används", $$(total), "sum"), row("Mest AI:n kan kosta (taket)", $$(cap)), row("Pris", price ? `${$$(price)} (ungefär ${(price * d.krPerUsd).toFixed(price * d.krPerUsd < 10 ? 1 : 0).replace(".", ",")} kr)` : "Inte satt"));
      if (price) box.append(row(left >= 0 ? "Kvar till dig om taket nås" : "Förlust om taket nås", $$(Math.abs(left)), left >= 0 ? "win" : "loss"));
      const rest = Math.max(0, cap - total), m = mix[t], ask = usd => { const k = Math.floor(usd / m.avg + 1e-9), w = k >= 1000 ? Math.floor(k / 100) * 100 : k >= 100 ? Math.floor(k / 10) * 10 : k; return [w, w === 1 ? "fråga" : "frågor", w >= 14 ? `${Math.floor(w / 7).toLocaleString("sv-SE")} om dagen` : ""]; },
        askRow = (label, usd, cls) => { const [k, word, per] = ask(usd), r = row(label, `${k.toLocaleString("sv-SE")} ${word}`, "ask " + cls); if (per) r.lastChild.append(el("small", "", per)); return r; };
      if (total > cap) box.append(el("p", "small kt-warn", "Kostnadstaket nås innan alla antal är slut. Höj taket eller sänk antalen om alla ska gå att använda."));
      box.append(row("Blir över till chatt, ord och annat", $$(rest), "sum"));
      if (m.avg) {
        box.append(row("En AI-fråga kostar i snitt", $$(m.avg)), askRow("Det räcker till ungefär", rest, "big"), askRow("Utan foton, importer och prov", cap, ""));
        const dt = el("details", "kt-info"), ul = el("ul", "kt-areas"); dt.open = !!mixOpen[t]; dt.ontoggle = () => { mixOpen[t] = dt.open; };
        dt.append(el("summary", "", "Så är snittet räknat"), el("p", "", `Räknat på ${m.n.toLocaleString("sv-SE")} frågor ${!m.own ? "från dina konton de senaste fyra veckorna" : m.users ? `(${m.users} från dina konton, resten är dina egna)` : "som du själv har ställt, för kontona har inte använt AI:n på den här nivån än"}. Det som används oftast väger tyngst.`));
        for (const r of m.rows) { const li = el("li"); li.append(el("span", "", AC_AREAS[r.a] || r.a), el("small", "muted", r.share < 0.01 ? "under 1 %" : Math.round(100 * r.share) + " %"), el("b", "", $$(r.each / 1e6))); ul.append(li); }
        dt.append(ul); box.append(dt);
      } else box.append(el("p", "muted small", d.mix ? `Antalet frågor visas när minst ${KT_MIX_MIN} har ställts i ${N}. Hittills: ${m.n}.` : "Klistra in nya worker.js i Cloudflare så visas hur många frågor det räcker till."));
      out.append(box);
    }
    const n = t => d.users.filter(u => u.role !== "admin" && !u.off && u.tier === t).length, app = val("weekUsd"), sumAll = n("basic") * worst.basic + n("premium") * worst.premium, pay = n("basic") * val("basic.price") + n("premium") * val("premium.price");
    if (![app, sumAll, pay].some(Number.isNaN)) {
      const box = el("section", "kt-cb"); box.append(el("h4", "", "Dina konton nu"), row(d.free ? "Gratis, Basic och Premium" : "Basic och Premium", `${d.free ? n("free") + ", " : ""}${n("basic")} och ${n("premium")} st`), row("Mest de kan kosta tillsammans", $$(sumAll)));
      if (pay) box.append(row("Alla betalar tillsammans", $$(pay)));
      if (sumAll > app) box.append(el("p", "small kt-warn", "Taket för hela appen är lägre än så. AI:n kan alltså ta slut för alla innan var och en har använt sin del."));
      out.append(box);
    }
  }
  const guess = T.some(([t]) => KT_AREAS.some(([a]) => !d.real[t][a]));
  lim.append(el("p", "muted small", "Taken är för en hel vecka och löpande: varje natt får varje konto tillbaka en sjundedel, men aldrig mer än en hel vecka. Priset påverkas inte, man betalar samma pris varje vecka. Taket för hela appen är vanliga veckor och börjar om på måndag. Kontotaken gäller inte dig."), g, all, out,
    el("p", "muted small", (guess ? "* Uppskattat pris. Byts mot det riktiga när minst fem har gjorts på den nivån de senaste fyra veckorna. " : "") + "Räknat utan moms och betalavgifter. Ett nytt konto börjar med en full vecka, så de första sju dagarna kan det använda upp till nästan två tak. Sedan blir det högst ett tak per vecka i snitt. Taket stoppar efter att det är nått, så det sista svaret kan gå lite över."),
    ktBtn("Spara", "go wide", act(() => {
      const L = { basic: {}, premium: {} };
      for (const k of Object.keys(ins)) { const n = val(k); if (Number.isNaN(n)) throw new Error("Fyll i ett tal i alla rutor."); const [x, y] = k.split("."); if (y) L[x][y] = n; else L[x] = n; }
      return ktAdm("limits", { limits: L });
    }, "Sparat")));
  calc();
  const y = view.scrollTop;
  v.replaceChildren(cost, inv, list, lim);
  view.scrollTop = y;
  if (note) v.querySelector(".kt-new")?.scrollIntoView({ block: "center" });
}

// =====================================================================
//  Start (sync.js har laddats, resten av appen laddas efter den här filen)
// =====================================================================
(function ktStart() {
  const m = /[#&]kod=([A-Za-z0-9-]{4,20})/.exec(location.hash);
  if (m) { ktInvite = m[1].toUpperCase(); history.replaceState(null, "", location.pathname + location.search); }
  syncStart();
  if (syncOn() && syncToken() && !ktMe()) setTimeout(ktOffer, 4000);
  let hello = ""; try { hello = sessionStorage.getItem("kt.hello") || ""; sessionStorage.removeItem("kt.hello"); } catch { /* spelar ingen roll */ }
  if (hello && syncToken()) setTimeout(() => { if (!document.querySelector(".mpop-bg, .cdlg-bg, .ob-bg")) toast(`✅ Inloggad som ${hello}`); }, 900);
  else if (m && syncToken()) setTimeout(() => toast("Du är redan inloggad. Logga ut först om du vill skapa ett nytt konto."), 1200);
})();
