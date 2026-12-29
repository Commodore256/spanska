"use strict";
// =====================================================================
//  Synk mellan enheter (inloggningen och kontosidorna ligger i konto.js).
//  All data som sparas i appen synkas via Cloudflare-workern. När två enheter
//  har ändrat samtidigt slås ändringarna ihop (kort för kort, högsta XP osv.).
// =====================================================================

const SYNC_PREFIXES = ["spanska.", "cfg.", "app."];
// Inställningar som hör till den här enheten och inte ska delas
const SYNC_DEVICE_ONLY = new Set(["spanska.ai", "app.notesBig", "app.notesSize", "spanska.mywords", "app.theme", "app.anim", "app.chartRange", "app.timeRange",
  "app.active", "app.advAudio", "app.advMic", "app.mGreet", "app.chatSize", "app.examCur", "app.examFull", "app.combo",
  "app.chestSound", "app.sfxVol", "app.sfxTap"]);
const SYNC_DEVICE_SUFFIX = [".filter", ".sort", ".listCat", ".importDraft", ".chatCur", ".advRun", ".smartRun"];
// Vyer där det är säkert att ladda in ändringar från andra enheter (inte mitt i en övning)
const SYNC_SAFE_VIEWS = new Set(["home", "mycards", "adv", "ach", "settings", "deck", "list", "practice", "cats", "config-edit", "import"]);

function syncOn() { return typeof WORKER_URL === "string" && !!WORKER_URL.trim(); }
function syncToken() { return load("sync.token", null); }
function isSyncedKey(k) {
  return !!k && SYNC_PREFIXES.some(p => k.startsWith(p)) && !SYNC_DEVICE_ONLY.has(k) && !SYNC_DEVICE_SUFFIX.some(s => k.endsWith(s))
    && !k.startsWith("app.bgimg.");   // bakgrundsbilder är för stora för att synkas
}
function localSyncState() {
  const st = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (isSyncedKey(k)) { try { st[k] = JSON.parse(localStorage.getItem(k)); } catch { /* hoppa över */ } }
  }
  return st;
}

// ---------- Sammanslagning ----------
function stable(v) {
  if (Array.isArray(v)) return "[" + v.map(stable).join(",") + "]";
  if (v && typeof v === "object") return "{" + Object.keys(v).sort().map(k => JSON.stringify(k) + ":" + stable(v[k])).join(",") + "}";
  return JSON.stringify(v);
}
function same(a, b) { return stable(a) === stable(b); }
const isObj = v => v && typeof v === "object" && !Array.isArray(v);
const hasIds = v => Array.isArray(v) && v.length > 0 && v.every(x => isObj(x) && x.id !== undefined);

// Trevägs-sammanslagning: base = senast synkade, local = den här enheten, remote = servern
// remoteFirst: ny enhet som inte har hämtat något än. Där är det appens startvärden som skiljer, och då vinner servern.
function merge3(base, local, remote, remoteFirst = false) {
  if (same(local, remote)) return local;
  if (same(local, base)) return remote;      // bara servern har ändrats
  if (same(remote, base)) return local;      // bara den här enheten har ändrats
  // Båda har ändrats:
  if (local === undefined) return remote;
  if (remote === undefined) return local;
  if (typeof local === "number" && typeof remote === "number") return Math.max(local, remote);   // XP, räknare
  if ((hasIds(local) || hasIds(remote)) && Array.isArray(local) && Array.isArray(remote)) {
    // Listor med id (kort, kategorier, konfigar): slå ihop post för post
    const map = a => new Map((a || []).filter(isObj).map(x => [x.id, x]));
    const B = map(base), Lm = map(local), R = map(remote), out = [];
    const ids = [...new Set([...Lm.keys(), ...R.keys()])];
    for (const id of ids) {
      const m = merge3(B.get(id), Lm.get(id), R.get(id), remoteFirst);
      if (m !== undefined) out.push(m);
    }
    return out;
  }
  if (Array.isArray(local) && Array.isArray(remote)) {
    const seen = new Set(), out = [];
    for (const x of [...local, ...remote]) { const k = stable(x); if (!seen.has(k)) { seen.add(k); out.push(x); } }
    return out;
  }
  if (isObj(local) && isObj(remote)) {
    const b = isObj(base) ? base : {}, out = {};
    for (const k of new Set([...Object.keys(local), ...Object.keys(remote)])) {
      const m = merge3(b[k], local[k], remote[k], remoteFirst);
      if (m !== undefined) out[k] = m;
    }
    return out;
  }
  return remoteFirst ? remote : local;
}
function mergeStates(base, local, remote, remoteFirst = false) {
  const out = {};
  for (const k of new Set([...Object.keys(local), ...Object.keys(remote)])) {
    const m = merge3(base[k], local[k], remote[k], remoteFirst);
    if (m !== undefined) out[k] = m;
  }
  return out;
}

// ---------- Server ----------
async function syncApi(body, timeoutMs = 20000, token = syncToken()) {
  const ctrl = new AbortController(), t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const headers = { "Content-Type": "application/json" };
    if (token) headers.Authorization = "Bearer " + token;
    const resp = await fetch(WORKER_URL.replace(/\/+$/, ""), { method: "POST", headers, body: JSON.stringify(body), signal: ctrl.signal });
    let data = {};
    try { data = await resp.json(); } catch { /* tomt svar */ }
    return { status: resp.status, ok: resp.ok, data };
  } finally { clearTimeout(t); }
}

// ---------- Synk ----------
let syncVersion = 0;   // versionen på servern efter den senaste lyckade synken
let syncTimer = null, syncing = false, syncPending = false, syncStatus = "idle";
function setSyncStatus(s) {
  syncStatus = s;
  const el2 = document.getElementById("syncState");
  if (el2) {
    el2.textContent = { ok: "☁️", busy: "🔄", offline: "📴", error: "⚠️", idle: "" }[s] || "";
    el2.title = { ok: "Synkat med kontot", busy: "Synkar…", offline: "Offline – synkar när du är online igen", error: "Kunde inte synka", idle: "" }[s] || "";
    el2.classList.toggle("spin", s === "busy");
  }
  const info = document.getElementById("acctStatus");
  if (info) info.textContent = accountText();
}
function accountText() {
  if (!syncOn()) return "Inget konto – data sparas bara på den här enheten.";
  if (!syncToken()) return "Inte inloggad.";
  const last = load("sync.last", 0);
  const when = last ? new Date(last).toLocaleString("sv-SE", { dateStyle: "short", timeStyle: "short" }) : "aldrig";
  const me = load("sync.me", null);
  return { busy: "Synkar…", offline: "Offline – synkar när du är online igen.", error: "Kunde inte synka senast. Försöker igen." }[syncStatus]
    || `${me ? (me.role === "admin" ? "Ägare" : (ktTrial(me) ? "Testar " : "") + (KT_TIER[me.tier] || "Basic")) : "Inloggad på det delade kontot"} · senast synkat ${when}`;
}
function scheduleSync(delay = 2500) {
  if (!syncOn() || !syncToken()) return;
  clearTimeout(syncTimer);
  syncTimer = setTimeout(syncNow, delay);
}
// Anropas av save() i app.js
function onLocalSave(key) { if (isSyncedKey(key)) scheduleSync(); }
// Anropas av render() i app.js
function onViewChange(name) {
  if (syncPending && SYNC_SAFE_VIEWS.has(name)) { syncPending = false; scheduleSync(400); }
  fbView(name);
  if (tabStale && SYNC_SAFE_VIEWS.has(name)) { clearTimeout(tabTimer); tabTimer = setTimeout(tabRefresh, 50); }
  setSyncStatus(syncStatus);
}

async function syncNow({ force = false } = {}) {
  if (!syncOn() || !syncToken() || syncing || ktOtherOwner()) return;
  syncFreshBase();
  if (!navigator.onLine) { setSyncStatus("offline"); return; }
  if (!force && !SYNC_SAFE_VIEWS.has(currentView)) { syncPending = true; return; }
  // Börjar en övning medan vi väntar på servern hämtas det nya först när den är klar. Annars byts korten ut mitt i och svaren tappas.
  const started = () => { if (force || SYNC_SAFE_VIEWS.has(currentView)) return false; syncPending = true; setSyncStatus("ok"); return true; };
  syncing = true; setSyncStatus("busy");
  const token = syncToken(), same2 = () => syncToken() === token && !ktOtherOwner();   // byts kontot mitt i ska inget skrivas på fel ställe
  try {
    for (let attempt = 0; attempt < 4; attempt++) {
      const known = load("sync.base", null), have = known && attempt === 0 ? load("sync.ver", 0) : 0;
      const pull = await syncApi({ mode: "pull", ...(have ? { have } : {}) });
      if (!same2()) return;
      if (pull.status === 401 || (pull.status === 403 && pull.data.code === "off")) { syncLoggedOut(pull.data); return; }
      if (!pull.ok) throw new Error("pull " + pull.status);
      // Egna konton skickar datan som text (raw), det gamla delade kontot som objekt (state)
      // same: servern har samma version som den här enheten senast synkade, alltså sync.base
      const again = pull.data.same === true && !!have, own = again || typeof pull.data.raw === "string";
      // Det som hör till enheten (tema, ljud …) tas aldrig emot, även om det ligger kvar i gammal data på kontot
      const got = again ? known : own ? JSON.parse(pull.data.raw) : pull.data.state || {}, remote = Object.fromEntries(Object.entries(got).filter(([k]) => isSyncedKey(k)));
      let version = pull.data.version || 0;
      if (own && pull.data.me) { ktMust("sync.me", pull.data.me); ktMust("sync.owner", pull.data.me.id); ktOwnerHere = localStorage.getItem("sync.owner"); }
      if (own) fbBadge(pull.data.fb || 0);
      if (started()) return;
      const local = localSyncState(), fresh = own && version > 0 && !!load("sync.fresh", 0);
      // Jämförelsepunkten lästes innan vi frågade servern (known). Ett annat fönster kan ha hunnit synka emellan, och då är den nya för ny.
      // Tomt på servern (version 0) betyder aldrig att allt ska bort härifrån.
      const base = version > 0 ? known || {} : {};
      const merged = mergeStates(base, local, remote, fresh);
      if (!same(merged, remote)) {
        const push = await syncApi({ mode: "push", baseVersion: version, ...(own ? { raw: JSON.stringify(merged) } : { state: merged }) }, 40000);
        if (!same2()) return;
        if (push.status === 409) continue;                 // någon annan hann före – försök igen
        if (push.status === 401 || (push.status === 403 && push.data.code === "off")) { syncLoggedOut(push.data); return; }
        if (!push.ok) throw new Error("push " + push.status);
        version = push.data.version || 0;
      }
      if (started()) return;
      // Hann något ändras här medan vi väntade på servern? Då slås det ihop också, och skickas i nästa omgång.
      const cur = localSyncState(), late = !same(cur, local);
      const { changed, failed } = applySyncState(late ? mergeStates(local, cur, merged) : merged, cur);
      syncKeep(failed.length ? syncWithout(merged, base, failed) : merged, own && !failed.length ? version : 0);
      if (late) scheduleSync(1500);
      syncVersion = version;
      save("sync.last", Date.now());
      if (!failed.length) localStorage.removeItem("sync.fresh");
      setSyncStatus("ok");
      if (changed && fresh) { location.reload(); return; }   // allt i minnet är appens startvärden: börja om med kontots data
      if (changed) refreshAfterSync();
      return;
    }
    throw new Error("för många krockar");
  } catch (e) {
    console.warn("Synk misslyckades:", e);
    setSyncStatus(navigator.onLine ? "error" : "offline");
    scheduleSync(30000);
  } finally { syncing = false; }
}
// Minns vad som finns på servern och vilken version det är. Får det inte plats hämtas allt nästa gång i stället.
function syncKeep(state, version) {
  localStorage.removeItem("sync.ver");
  try { localStorage.setItem("sync.base", JSON.stringify(state)); if (version) localStorage.setItem("sync.ver", JSON.stringify(version)); } catch { syncFull(); }
}
let syncFullTold = false;
function syncFull() {
  if (syncFullTold) return;
  syncFullTold = true; toast("⚠ Enheten har slut på plats, så allt kunde inte hämtas. Ta bort egna bakgrundsbilder eller gamla chattar.");
}
// Det som inte fick plats på enheten räknas som inte hämtat (där gäller den förra synken fortfarande). Annars ser det ut
// som att enheten har ändrat tillbaka det, och då skulle det gamla skrivas över det nya på kontot.
function syncWithout(state, before, failed) {
  const out = { ...state };
  for (const k of failed) { if (k in before) out[k] = before[k]; else delete out[k]; }
  syncFull();
  return out;
}
// Skriv in det sammanslagna i den här enhetens lagring. changed = något ändrades, failed = nycklar som inte fick plats
function applySyncState(merged, local) {
  let changed = false;
  const failed = [];
  for (const k of Object.keys(local)) if (!(k in merged)) { localStorage.removeItem(k); changed = true; }
  for (const [k, v] of Object.entries(merged)) {
    if (!same(v, local[k])) { try { localStorage.setItem(k, JSON.stringify(v)); changed = true; } catch { failed.push(k); } }
  }
  return { changed, failed };
}
// Ladda om allt i minnet efter att ändringar kommit från en annan enhet
function refreshAfterSync() {
  themeSynced();
  configs = load("app.configs", null);
  if (!Array.isArray(configs) || !configs.length) { configs = [DEFAULT_CONFIG]; save("app.configs", configs); }
  if (!configs.some(c => c.id === activeId)) { activeId = configs[0].id; save("app.active", activeId); }
  loadConfigData();
  loadStats();
  applyConfigUI();
  const typing = document.activeElement && document.activeElement.matches("input, textarea");
  if (currentView === "mycards") { if (!editingId) renderCardList(); }
  else if (!typing && SYNC_SAFE_VIEWS.has(currentView) && typeof reopen === "function") reopen();
}

// En ny enhet där den första hämtningen inte gick: appens startvärden blir jämförelsepunkten. Det som görs efter det är personens eget.
function syncFreshBase() {
  if (load("sync.fresh", 0) !== 1) return;
  syncKeep(localSyncState(), 0); localStorage.setItem("sync.fresh", "2");
}

// ---------- Samma konto i två fönster (den installerade appen och en flik) ----------
// Det andra fönstret har kort och framsteg i minnet. Utan det här skrev det över det som gjordes i det första.
const TAB_KEYS = /^app\.configs$|\.(cards|progress|hidden|cats|stats)$/;
let tabStale = false, tabTimer = null;
function tabRefresh() {
  if (!tabStale || ktFrozen || !SYNC_SAFE_VIEWS.has(currentView)) return;   // mitt i en övning: tas när den är klar (onViewChange)
  if (document.visibilityState === "visible") { tabStale = false; refreshAfterSync(); }
  else { loadConfigData(); loadStats(); }   // syns inte: rätta minnet nu och rita om när fönstret visas
}
window.addEventListener("storage", e => {
  if (!e.key || !TAB_KEYS.test(e.key) || ktFrozen) return;
  tabStale = true;
  if (e.key === lsKey("cards") && !SYNC_SAFE_VIEWS.has(currentView)) {   // övar: ta med de nya korten, så att nästa sparning inte tar bort dem
    try {
      const had = new Set((JSON.parse(e.oldValue) || []).map(c => c.id)), mine = new Set(cards.map(c => c.id));
      for (const c of JSON.parse(e.newValue) || []) if (!had.has(c.id) && !mine.has(c.id)) cards.push(c);
    } catch { /* tas vid nästa omladdning */ }
  }
  clearTimeout(tabTimer); tabTimer = setTimeout(tabRefresh, 400);
});
document.addEventListener("visibilitychange", tabRefresh);

// ---------- Utloggad av servern ----------
// Det som ligger på enheten rörs inte: loggar samma person in igen fortsätter synken där den var (sync.owner, sync.base).
function syncLoggedOut(d = {}) {
  localStorage.removeItem("sync.token"); localStorage.removeItem("sync.me");
  setSyncStatus("idle");
  try { sessionStorage.setItem("kt.msg", d.code === "off" ? d.error : d.code === "moved" ? "Appen har fått egna konton. Logga in med ditt nya konto, eller skapa ett med en inbjudningskod." : "Du har blivit utloggad. Logga in igen."); } catch { /* utan förklaring */ }
  location.reload();   // stänger allt som var öppet, så att inloggningen inte hamnar bakom en ruta
}

// ---------- Start (körs av konto.js) ----------
function syncStart() {
  if (!syncOn()) return;
  if (!syncToken()) {
    let m = ""; try { m = sessionStorage.getItem("kt.msg") || ""; sessionStorage.removeItem("kt.msg"); } catch { /* spelar ingen roll */ }
    showLogin(m);
  }
  else { setTimeout(syncFreshBase, 250); setTimeout(() => syncNow(), 300); }
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") scheduleSync(300); });
  window.addEventListener("online", () => scheduleSync(300));
  window.addEventListener("offline", () => setSyncStatus("offline"));
  setInterval(() => { if (document.visibilityState === "visible") scheduleSync(0); }, 60000);
}


// =====================================================================
//  Säkerhetskopia: ladda ner all data som en fil, och återställ från en fil
// =====================================================================
// Med: allt som synkas och den här enhetens egna inställningar (tema, mörkt läge …).
// Egna bakgrundsbilder ("app.bgimg.*") följer med i en egen del, "images" (de synkas inte – för stora).
// Inte med: AI-inställningen och inloggningen.
function backupKeyOk(k) {
  return !!k && SYNC_PREFIXES.some(p => k.startsWith(p)) && k !== "spanska.ai" && !k.startsWith("app.bgimg.");
}
function backupData() {
  const data = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (backupKeyOk(k)) { try { data[k] = JSON.parse(localStorage.getItem(k)); } catch { /* hoppa över */ } }
  }
  return data;
}
function backupImages() {
  const imgs = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.startsWith("app.bgimg.")) { try { imgs[k] = JSON.parse(localStorage.getItem(k)); } catch { /* hoppa över */ } }
  }
  return imgs;
}
function backupDownload(suffix = "") {
  const now = new Date(), day = todayKey(now), data = backupData(), images = backupImages();
  const file = { app: "Spanska", kind: "backup", format: 1, created: now.toISOString(), appVersion: typeof APP_VERSION !== "undefined" ? APP_VERSION : null,
    configs: (load("app.configs", []) || []).map(c => c.name), data, images };
  const blob = new Blob([JSON.stringify(file)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `spanska-sakerhetskopia-${day}${suffix}.json`;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  try { localStorage.setItem("backup.last", String(Date.now())); } catch { /* full */ }
  return Object.keys(data).length + Object.keys(images).length;
}
function backupInfoText() {
  const last = Number(localStorage.getItem("backup.last")) || 0;
  return last ? `Senaste säkerhetskopian på den här enheten: ${new Date(last).toLocaleString("sv-SE", { dateStyle: "medium", timeStyle: "short" })}. Spara filen någon annanstans också, t.ex. i molnet.`
    : "Spara all din data som en fil – kort, kortlekar, XP, anteckningar, kalender, garderob, inställningar och dina bakgrundsbilder. Spara filen någon säker plats, t.ex. i molnet.";
}
function backupNow(btn) {
  // Laddas ner direkt i klicket (vissa webbläsare stoppar nedladdningar som startar efter en väntan).
  // Datan på enheten är redan synkad med kontot.
  try {
    const n = backupDownload();
    toast(`💾 Säkerhetskopian är nedladdad (${n} delar)`);
    const info = document.getElementById("backupInfo"); if (info) info.textContent = backupInfoText();
    if (btn) playClass(btn, "pop");
  } catch (e) {
    console.warn("Säkerhetskopia misslyckades:", e);
    toast("Det gick inte att ladda ner säkerhetskopian: " + (e.message || e));
  }
}
async function backupRestore(fileObj) {
  let file;
  try { file = JSON.parse(await fileObj.text()); } catch { toast("Filen gick inte att läsa – välj en säkerhetskopia (.json)"); return; }
  if (!file || file.kind !== "backup" || !file.data || typeof file.data !== "object" || Array.isArray(file.data)) { toast("Det här är ingen säkerhetskopia från appen"); return; }
  const keys = Object.keys(file.data).filter(backupKeyOk);
  if (!keys.length) { toast("Säkerhetskopian är tom"); return; }
  const loggedIn = syncOn() && syncToken();
  if (loggedIn && !navigator.onLine) { toast("Du behöver vara online för att återställa – kontot ska också få säkerhetskopian"); return; }
  const when = file.created ? new Date(file.created).toLocaleString("sv-SE", { dateStyle: "medium", timeStyle: "short" }) : "okänt datum";
  const yes = await confirmDialog({
    title: "Återställa säkerhetskopian?", icon: "💾", danger: true, ok: "Återställ", cancel: "Avbryt",
    text: `Kopian är från ${when}${file.configs?.length ? ` (${file.configs.join(", ")})` : ""}. Allt du har nu ersätts med kopian${loggedIn ? " – även på kontot och dina andra enheter" : ""}. Innan dess laddas en kopia av det du har nu ner, så att du kan ångra.`
  });
  if (!yes) return;
  // Först en kopia av det som finns nu
  backupDownload("-fore-aterstallning");
  try {
    // Kontot: utgå från det som finns på servern nu, så att kopian vinner helt vid nästa synk
    let base = null;
    if (loggedIn) {
      const pull = await syncApi({ mode: "pull" });
      if (!pull.ok) throw new Error("Kunde inte nå kontot (" + pull.status + ")");
      base = typeof pull.data.raw === "string" ? JSON.parse(pull.data.raw) : pull.data.state || {};
    }
    // Får kopian inte plats läggs allt gammalt tillbaka. Annars skulle nästa synk tro att det som saknas är borttaget, och ta bort det på kontot.
    const old = new Map(Object.keys(backupData()).map(k => [k, localStorage.getItem(k)]));
    try {
      for (const k of old.keys()) localStorage.removeItem(k);
      for (const k of keys) localStorage.setItem(k, JSON.stringify(file.data[k]));
    } catch {
      for (const k of keys) localStorage.removeItem(k);
      for (const [k, v] of old) localStorage.setItem(k, v);
      throw new Error("kopian får inte plats på den här enheten. Inget har ändrats.");
    }
    // Bakgrundsbilderna (bara på den här enheten). Får inte alla plats hoppas de som inte ryms över.
    const imgs = file.images && typeof file.images === "object" && !Array.isArray(file.images) ? file.images : {};
    let imgFail = 0;
    for (const [k, v] of Object.entries(imgs)) {
      if (!k.startsWith("app.bgimg.") || typeof v !== "string") continue;
      try { localStorage.setItem(k, JSON.stringify(v)); } catch { imgFail++; }
    }
    if (imgFail) toast(`⚠ ${imgFail} bakgrundsbild${imgFail === 1 ? "" : "er"} fick inte plats på enheten`);
    if (base) { syncKeep(base, 0); await ktSyncDone(); }
    toast("✓ Säkerhetskopian är återställd – appen startar om");
    setTimeout(() => location.reload(), 900);
  } catch (e) {
    toast("Det gick inte att återställa: " + (e.message || e));
  }
}
// Knapparna kopplas via document, så att det fungerar oavsett i vilken ordning appens filer laddas
document.addEventListener("click", e => {
  const b = e.target.closest?.("#btnBackup, #btnRestore");
  if (!b) return;
  if (b.id === "btnBackup") backupNow(b);
  else { const f = document.getElementById("restoreFile"); if (f) { f.value = ""; f.click(); } }
});
document.addEventListener("change", e => {
  if (e.target?.id === "restoreFile" && e.target.files && e.target.files[0]) backupRestore(e.target.files[0]);
});
// Texten om senaste säkerhetskopian (när Inställningar öppnas)
new MutationObserver(() => {
  const info = document.getElementById("backupInfo");
  if (info && !info.dataset.set) { info.dataset.set = "1"; info.textContent = backupInfoText(); }
}).observe(document.documentElement, { childList: true, subtree: true });
