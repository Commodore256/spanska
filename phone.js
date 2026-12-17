"use strict";
// =====================================================================
//  📞 Telefonsamtal (Öva → Telefonsamtal, bara språk)
// =====================================================================
// Du ringer upp någon (ett kafé, ett hotell, en kompis …) och pratar med AI:n som spelar personen.
// Du pratar i mikrofonen (eller skriver), personen svarar med röst. Uppdraget och delmålen syns under samtalet
// och bockas av när du klarar dem. Lägg på med den röda knappen – sedan bedöms samtalet:
// flyt, ordförråd, grammatik och uppdrag, rättelser och fraser att lära sig (som kan läggas i Mina kort).
// Varje språk har sin egen "dialekt": personen bor i ett land (Spanien, Tyskland, Frankrike, Italien, Portugal, England),
// pratar som man gör där och har en röst därifrån. Rösten: en riktig mänsklig röst från servern (Deepgram Aura) om den
// finns för språket – annars enhetens röst på rätt språk och land (finns ingen sådan säger appen till).
// Mikrofonen väntar en stund efter att du slutat prata innan det skickas (Kort/Mellan/Lång paus).
// Servern: phoneTurn (personens replik + röst), phoneGrade (bedömningen), tts (bara rösten).

const PH_PREFS = "app.phonePrefs";   // { level, auto, pause } – nivå, om mikrofonen startar själv och pausen innan det skickas
const PH_SVG = {
  call: '<path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25c1.1.37 2.3.57 3.6.57a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z" fill="currentColor"/>',
  mic: '<path d="M12 14a3 3 0 0 0 3-3V5a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-3.08A7 7 0 0 0 19 11z" fill="currentColor"/>',
  kb: '<rect x="2.5" y="6" width="19" height="12" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M6 9.5h1M9.5 9.5h1M13 9.5h1M16.5 9.5h1M6 12.5h1M9.5 12.5h1M13 12.5h1M16.5 12.5h1M8 15.2h8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  tip: '<path d="M9 21h6M10 18h4M12 3a6 6 0 0 0-3.6 10.8c.6.5 1 1.2 1 2V16h5.2v-.2c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
  again: '<path d="M4 9.5v5h3.5l4.5 4V5.5l-4.5 4H4z" fill="currentColor"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  send: '<path d="M3.5 20.5l17-8.5-17-8.5 2.5 8.5-2.5 8.5zM6 12h8" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/>',
  ok: '<path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
  no: '<path d="M7 7l10 10M17 7L7 17" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>',
  plus: '<path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>',
  cafe: '<path d="M4.5 9h11v4.5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5V9z" fill="currentColor"/><path d="M15.5 10.5h1.8a2.2 2.2 0 0 1 0 4.4h-2.2M7.5 3.5c-.8 1 .8 1.8 0 3M10.5 3.5c-.8 1 .8 1.8 0 3M13.5 3.5c-.8 1 .8 1.8 0 3" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><path d="M4 20.5h13" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  hotel: '<path d="M3 19V6.5M3 15h18v4M21 15v-2.5a3 3 0 0 0-3-3h-7.5V15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/><circle cx="6.8" cy="12" r="1.9" fill="currentColor"/>',
  friend: '<circle cx="12" cy="8" r="4" fill="currentColor"/><path d="M4.5 20.5a7.5 7.5 0 0 1 15 0z" fill="currentColor"/>',
  family: '<path d="M3.5 11.5L12 4.5l8.5 7V20h-17z" fill="currentColor"/><path d="M10 20v-5h4v5" fill="#0003"/>',
  shop: '<path d="M8.5 4L3.5 7l2 4.2 2.6-1V20h7.8V10.2l2.6 1L20.5 7l-5-3a3.5 3.5 0 0 1-7 0z" fill="currentColor"/>',
  taxi: '<path d="M4.5 17v-4.5L6.8 7h10.4l2.3 5.5V17z" fill="currentColor"/><rect x="9" y="3.6" width="6" height="2.6" rx=".8" fill="currentColor"/><circle cx="8" cy="17.5" r="2" fill="#0004"/><circle cx="16" cy="17.5" r="2" fill="#0004"/><path d="M7.6 11.5h8.8" stroke="#0003" stroke-width="1.6"/>',
  job: '<rect x="3.5" y="8" width="17" height="11.5" rx="2" fill="currentColor"/><path d="M9 8V6.2A1.2 1.2 0 0 1 10.2 5h3.6A1.2 1.2 0 0 1 15 6.2V8M3.5 12.5h17" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M3.5 12.5h17" stroke="#0003" stroke-width="1.6"/>',
  doctor: '<path d="M10 4h4v6h6v4h-6v6h-4v-6H4v-4h6z" fill="currentColor"/>',
  custom: '<path d="M4 20l1-4.5L15.5 5a2.1 2.1 0 0 1 3 3L8 18.5zM14 6.5l3 3" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/>'
};
function phIcon(name, cls = "") { return `<svg class="ph-ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${PH_SVG[name] || ""}</svg>`; }

// Kontakterna: vem du ringer, uppdraget och delmålen. Namnet byts efter språket (rösten: f1/f2 = kvinna, m1/m2 = man).
const PH_CONTACTS = [
  { id: "cafe", who: "Marta", names: { de: "Anna", fr: "Camille", it: "Giulia", pt: "Inês", en: "Emma" }, sv: "Barista på ett kafé", role: "barista på ett mysigt kafé i centrum", icon: "cafe", c1: "#f59f00", c2: "#c2410c", voice: "f1",
    mission: "Beställ något att dricka och något att äta, och fråga vad det kostar.", goals: ["Beställ en dryck", "Beställ något att äta", "Fråga vad det kostar"] },
  { id: "friend", who: "Diego", names: { de: "Lukas", fr: "Hugo", it: "Marco", pt: "Tiago", en: "Jack" }, sv: "Din kompis", role: "elevens kompis som eleven lärde känna på en språkresa", icon: "friend", c1: "#40c057", c2: "#0b7a43", voice: "m1",
    mission: "Bestäm vad ni ska göra på lördag: föreslå en aktivitet, en tid och var ni ska ses.", goals: ["Föreslå en aktivitet", "Bestäm en tid", "Bestäm var ni ses"] },
  { id: "hotel", who: "Jorge", names: { de: "Herr Becker", fr: "Monsieur Martin", it: "Signor Rossi", pt: "Senhor Costa", en: "Mr Taylor" }, sv: "Receptionist på ett hotell", role: "receptionist på ett hotell i centrum", icon: "hotel", c1: "#4dabf7", c2: "#1c4fb8", voice: "m2",
    mission: "Boka ett dubbelrum för två nätter i helgen och fråga om frukosten ingår.", goals: ["Säg när och hur många nätter", "Säg vilket slags rum", "Fråga om frukosten"] },
  { id: "family", who: "Señora García", names: { de: "Frau Müller", fr: "Madame Dubois", it: "Signora Bianchi", pt: "Senhora Silva", en: "Mrs Wilson" }, sv: "Din värdfamilj", role: "mamman i elevens värdfamilj – ni har inte träffats än, eleven ska bo hos er på en språkresa", icon: "family", c1: "#f783ac", c2: "#c2255c", voice: "f2",
    mission: "Presentera dig: säg vad du heter, hur gammal du är, vad du gillar och när du landar.", goals: ["Säg namn och ålder", "Berätta vad du gillar", "Säg när du kommer"] },
  { id: "shop", who: "Lucía", names: { de: "Lena", fr: "Chloé", it: "Chiara", pt: "Beatriz", en: "Sophie" }, sv: "Butiksbiträde i en klädbutik", role: "butiksbiträde i en klädbutik", icon: "shop", c1: "#b197fc", c2: "#6741d9", voice: "f1",
    mission: "Fråga om de har en tröja i din storlek och färg, och om du får byta den om den inte passar.", goals: ["Säg vad du letar efter", "Säg storlek och färg", "Fråga om du får byta"] },
  { id: "taxi", who: "Paco", names: { de: "Jürgen", fr: "Didier", it: "Beppe", pt: "Senhor Zé", en: "Dave" }, sv: "Taxichaufför", role: "taxichaufför som tar emot beställningar i telefon", icon: "taxi", c1: "#ffd43b", c2: "#e67700", voice: "m2",
    mission: "Beställ en taxi till flygplatsen: säg var du är, när du ska åka och fråga ungefär vad det kostar.", goals: ["Säg var du ska hämtas", "Säg när du ska åka", "Fråga om priset"] },
  { id: "job", who: "Señora Ruiz", names: { de: "Frau Schneider", fr: "Madame Laurent", it: "Signora Romano", pt: "Senhora Santos", en: "Mrs Clarke" }, sv: "Chef på ett glasscafé", role: "chef på ett glasscafé som söker sommarpersonal – det här är en jobbintervju", icon: "job", c1: "#38d9a9", c2: "#087f5b", voice: "f2",
    mission: "Sommarjobbsintervju: berätta om dig själv, varför du vill jobba där och när du kan börja.", goals: ["Berätta om dig själv", "Säg varför du vill jobba där", "Säg när du kan börja"] },
  { id: "doctor", who: "Doctor Vidal", names: { de: "Doktor Weber", fr: "Docteur Moreau", it: "Dottor Ferrari", pt: "Doutor Ferreira", en: "Dr Patel" }, sv: "Läkare på en vårdcentral", role: "läkare på en vårdcentral som tar emot tidsbokningar i telefon", icon: "doctor", c1: "#ff8787", c2: "#c92a2a", voice: "m1",
    mission: "Boka en tid: säg vad du har för besvär, hur länge du har haft dem och när du kan komma.", goals: ["Beskriv besväret", "Säg hur länge du haft det", "Boka en tid"] }
];
// Landet för varje språk: dialekten (texten i appen), tonen när det ringer och vilka röster servern har
// ring: [frekvens Hz, ton s, tyst s] – England har en dubbelsignal
const PH_LANDS = {
  es: { land: "Spanien", how: "spanska från Spanien", ring: [425, 1.5, 3] },
  en: { land: "England", how: "brittisk engelska", ring: "uk" },
  de: { land: "Tyskland", how: "tyska från Tyskland", ring: [425, 1, 4] },
  fr: { land: "Frankrike", how: "franska från Frankrike", ring: [440, 1.5, 3.5] },
  it: { land: "Italien", how: "italienska från Italien", ring: [425, 1, 4] },
  pt: { land: "Portugal", how: "portugisiska från Portugal", ring: [425, 1, 5] }
};
function phLang() { return PH_LANDS[cfg().lang] ? cfg().lang : "es"; }
function phLand(l = phLang()) { return PH_LANDS[l] || PH_LANDS.es; }
// Kontakterna med namn som passar språket
function phContacts() { const l = phLang(); return PH_CONTACTS.map(c => ({ ...c, who: (c.names && c.names[l]) || c.who })); }
// Pausen efter att du slutat prata innan det du sa skickas
const PH_PAUSES = [{ id: "short", name: "Kort", ms: 1200 }, { id: "mid", name: "Mellan", ms: 2200 }, { id: "long", name: "Lång", ms: 3600 }];
function phPauseMs() { return (PH_PAUSES.find(x => x.id === phPrefs().pause) || PH_PAUSES[1]).ms; }
// Nivån: hur personen pratar (servern), hur fort rösten går och hur mycket hjälp man får
const PH_LEVELS = [
  { id: "easy", name: "Lätt", rate: .8, play: .9, about: "Korta, enkla meningar och långsam röst. Svenskan visas direkt." },
  { id: "mid", name: "Mellan", rate: .9, play: 1, about: "Vardagsspråk i lugnt tempo. Tryck för svenska." },
  { id: "hard", name: "Svår", rate: 1, play: 1, about: "Som på riktigt: naturligt tempo, uttryck och överraskningar. Ingen översättning." }
];
let PH = null;
const phVoiceOff = {};   // språk där servern inte har någon röst (då används enhetens röst)

if (typeof MODES !== "undefined") MODES.push({
  id: "phone", icon: "📞", name: "Telefonsamtal", lang: true, ai: true, noDeck: true,
  desc: "Ring upp någon och prata – lägg på när du är klar och få betyg",
  run: sub => showPhone(sub)
});

function phPrefs() {
  const p = load(PH_PREFS, null) || {};
  return { level: PH_LEVELS.some(l => l.id === p.level) ? p.level : "easy", auto: p.auto !== false, pause: PH_PAUSES.some(x => x.id === p.pause) ? p.pause : "mid" };
}
function phSavePrefs(p) { save(PH_PREFS, p); }
function phLog() { const l = load(lsKey("phoneLog"), []); return Array.isArray(l) ? l : []; }
function phAi(body, timeout = 30000) {
  const ai = aiConfig();
  return fetchJson(ai.url.replace(/\/+$/, ""), { method: "POST", headers: aiHeaders(ai), body: JSON.stringify(body) }, timeout);
}
function phAvatar(c, cls = "") {
  const a = el("span", "ph-av " + cls);
  a.style.setProperty("--c1", c.c1); a.style.setProperty("--c2", c.c2);
  a.innerHTML = phIcon(c.icon);
  return a;
}
// Enhetens röst för samtalet: exakt rätt land (t.ex. de-DE) går före samma språk från ett annat land,
// och naturliga röster går före robotiga. Kvinna/man efter kontakten om det syns på namnet.
const PH_FEMALE = /\b(female|woman|frau|femme|donna|mulher|katja|hedda|amala|vicki|anna|petra|marlene|elvira|laura|lucia|helena|sabina|paulina|monica|denise|julie|hortense|elsa|isabella|cosima|alice|carla|federica|raquel|fernanda|ines|joana|libby|sonia|hazel|susan|kate|serena|zira|aria|jenny|amelie|vivienne|seraphina|ximena|irene|maisie|sonia|ada)\b/i;
const PH_MALE = /\b(male|man|mann|homme|uomo|homem|conrad|stefan|killian|florian|markus|alvaro|pablo|jorge|dario|henri|paul|claude|remy|diego|cosimo|giuseppe|benigno|duarte|ryan|george|thomas|daniel|oliver|guy|david|mark|james|christopher|eric|brian|alfie|elliot|noah)\b/i;
function phBrowserVoice(slot = "f1") {
  if (!("speechSynthesis" in window)) return null;
  const tts = langInfo().tts.toLowerCase(), two = tts.slice(0, 2);
  const want = String(slot || "f")[0] === "m" ? "m" : "f";
  const ranked = speechSynthesis.getVoices().map(v => {
    const lang = String(v.lang || "").replace("_", "-").toLowerCase(), n = String(v.name || "").toLowerCase();
    if (!lang.startsWith(two)) return null;
    let sc = lang === tts ? 20 : 0;
    if (/natural|neural|wavenet|online/.test(n)) sc += 12;
    if (/premium|enhanced|förbättrad|siri/.test(n)) sc += 10;
    if (/google/.test(n)) sc += 8;
    if (/espeak|compact|robot|novelty/.test(n)) sc -= 10;
    const g = PH_MALE.test(n) ? "m" : PH_FEMALE.test(n) ? "f" : "";
    if (g === want) sc += 3;
    return [v, sc];
  }).filter(Boolean).sort((a, b) => b[1] - a[1]);
  return ranked.length ? ranked[0][0] : null;
}
// Läser upp med enhetens röst – alltid på samtalets språk
function phSpeakBrowser(text, rate, slot, onend) {
  if (!("speechSynthesis" in window) || !text) return null;
  try { speechSynthesis.cancel(); } catch { /* inget */ }
  const u = new SpeechSynthesisUtterance(String(text).replace(/…/g, ""));
  u.lang = langInfo().tts;
  const v = phBrowserVoice(slot);
  if (v) try { u.voice = v; } catch { /* rösten går inte att välja – språket räcker */ }
  u.rate = rate;
  if (onend) { let done = false; u.onend = u.onerror = () => { if (!done) { done = true; onend(); } }; }
  speechSynthesis.speak(u);
  return u;
}
// Texten om rösten under kontaktlistan
function phVoiceNote() {
  const l = phLang(), L = phLand(l), name = (langInfo().name || "språket").toLowerCase();
  if (!phVoiceOff[l] && ["es", "en"].includes(l)) return `Personerna bor i ${L.land} och pratar ${L.how}. Rösterna är riktiga röster därifrån.`;
  const v = phBrowserVoice();
  if (!v && "speechSynthesis" in window && speechSynthesis.getVoices().length) return `Personerna bor i ${L.land} och pratar ${L.how}. ⚠ Din enhet har ingen röst på ${name} – installera ${name} under enhetens inställningar för talsyntes (text till tal), annars kan uttalet bli fel.`;
  const exact = v && String(v.lang || "").replace("_", "-").toLowerCase() === langInfo().tts.toLowerCase();
  return `Personerna bor i ${L.land} och pratar ${L.how}.` + (phVoiceOff[l] || !["es", "en"].includes(l)
    ? (v ? ` Rösten är enhetens röst: ${v.name}${exact ? "" : " (från ett annat land – uttalet kan skilja lite)"}.` : " Rösten är enhetens röst.") : "");
}
// Två bitar av det du sa → en text. Mobilen kan skicka hela texten igen (då ersätts den i stället för att dubbleras).
function phJoin(a, b) {
  a = String(a || "").trim(); b = String(b || "").trim();
  if (!a) return b;
  if (!b) return a;
  const la = a.toLowerCase(), lb = b.toLowerCase();
  if (lb.startsWith(la)) return b;
  if (la.endsWith(lb)) return a;
  return a + " " + b;
}
function phTime(sec) { sec = Math.max(0, Math.round(sec)); return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`; }

// ---------- Kontaktlistan ----------
function showPhone(deck, tab = "contacts") {
  phEnd(true);
  titleEl.textContent = "Telefon";
  goBack = deck?.back || showHome; reopen = () => showPhone(deck);
  render("tpl-phone", "phone");
  const root = view.querySelector(".ph-view"), p = phPrefs();
  root.innerHTML = `<div class="ph-phone">
      <div class="ph-head"><span class="ph-headic">${phIcon("call")}</span><span><b>Telefonsamtal</b><small>Ring någon och prata ${(langInfo().name || "spanska").toLowerCase()}. Lägg på när du är klar – sedan får du betyg.</small></span></div>
      <div class="ph-opts">
        <div class="ph-seg" role="radiogroup" aria-label="Nivå">${PH_LEVELS.map(l => `<button type="button" data-l="${l.id}" class="${l.id === p.level ? "on" : ""}">${l.name}</button>`).join("")}</div>
        <label class="ph-auto"><input type="checkbox" ${p.auto ? "checked" : ""}><span>Mikrofonen startar själv</span></label>
      </div>
      <div class="ph-pause"><span>Paus innan det du säger skickas</span><div class="ph-seg sm" role="radiogroup" aria-label="Paus innan det skickas">${PH_PAUSES.map(x => `<button type="button" data-p="${x.id}" class="${x.id === p.pause ? "on" : ""}" title="${String(x.ms / 1000).replace(".", ",")} sekunder">${x.name}</button>`).join("")}</div></div>
      <p class="ph-lvlabout"></p>
      <div class="ph-tabs"><button type="button" data-t="contacts">Kontakter</button><button type="button" data-t="recent">Senaste</button></div>
      <div class="ph-list"></div>
      <p class="ph-note"></p>
    </div>`;
  const about = () => { root.querySelector(".ph-lvlabout").textContent = PH_LEVELS.find(l => l.id === phPrefs().level).about; };
  about();
  root.querySelectorAll(".ph-seg button").forEach(b => b.onclick = () => {
    const q = phPrefs(); q.level = b.dataset.l; phSavePrefs(q); sfx("select");
    root.querySelectorAll(".ph-seg button").forEach(x => x.classList.toggle("on", x === b));
    about();
  });
  root.querySelector(".ph-auto input").onchange = e => { const q = phPrefs(); q.auto = e.target.checked; phSavePrefs(q); };
  root.querySelectorAll(".ph-pause button").forEach(b => b.onclick = () => {
    const q = phPrefs(); q.pause = b.dataset.p; phSavePrefs(q); sfx("select");
    root.querySelectorAll(".ph-pause button").forEach(x => x.classList.toggle("on", x === b));
    toast(`Det du säger skickas ${String(phPauseMs() / 1000).replace(".", ",")} sekunder efter att du har slutat prata`);
  });
  const list = root.querySelector(".ph-list");
  const drawTab = t => {
    root.querySelectorAll(".ph-tabs button").forEach(b => b.classList.toggle("on", b.dataset.t === t));
    list.replaceChildren();
    if (t === "recent") {
      const log = phLog().slice().reverse();
      if (!log.length) { list.append(el("p", "ph-empty", "Inga samtal än. Ring någon under Kontakter!")); return; }
      log.slice(0, 20).forEach((r, i) => {
        const c = phContacts().find(x => x.id === r.id) || { ...PH_CONTACTS[0], icon: "custom", c1: "#adb5bd", c2: "#495057", who: r.who, sv: r.sv || "Eget samtal" };
        const row = el("div", "ph-row");
        row.style.setProperty("--i", i);
        const d = new Date(r.at);
        const when = todayKey(d) === todayKey() ? `idag ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}` : `${d.getDate()}/${d.getMonth() + 1}`;
        const tx = el("span", "ph-rtx"); tx.append(el("b", "", r.who), el("small", "", `${when} · ${phTime(r.sec)}${r.total != null ? ` · ${r.total}/100` : ""}`));
        const call = el("button", "ph-callbtn"); call.type = "button"; call.innerHTML = phIcon("call"); call.setAttribute("aria-label", `Ring ${r.who} igen`);
        call.onclick = () => phCall(r.custom ? { ...c, ...r.custom, custom: true } : c, deck);
        row.append(phAvatar(c), tx);
        if (r.total != null) { const s = el("span", "ph-score " + (r.total >= 70 ? "hi" : r.total >= 45 ? "mid" : "lo"), String(r.total)); row.append(s); }
        row.append(call);
        list.append(row);
      });
      return;
    }
    phContacts().forEach((c, i) => {
      const row = el("div", "ph-row");
      row.style.setProperty("--i", i);
      const tx = el("span", "ph-rtx"); tx.append(el("b", "", c.who), el("small", "", c.sv), el("span", "ph-miss", c.mission));
      const call = el("button", "ph-callbtn"); call.type = "button"; call.innerHTML = phIcon("call"); call.setAttribute("aria-label", `Ring ${c.who}`);
      call.onclick = () => phCall(c, deck);
      row.onclick = e => { if (!e.target.closest(".ph-callbtn")) phCall(c, deck); };
      row.append(phAvatar(c), tx, call);
      list.append(row);
    });
    // Eget samtal: du bestämmer vem och vad
    const own = el("div", "ph-row own");
    own.style.setProperty("--i", PH_CONTACTS.length);
    const otx = el("span", "ph-rtx"); otx.append(el("b", "", "Eget samtal"), el("small", "", "Du bestämmer vem du ringer och vad du ska göra"));
    const ob = el("button", "ph-callbtn alt"); ob.type = "button"; ob.innerHTML = phIcon("plus"); ob.setAttribute("aria-label", "Skapa ett eget samtal");
    own.onclick = () => phCustom(deck);
    own.append(phAvatar({ icon: "custom", c1: "#adb5bd", c2: "#495057" }), otx, ob);
    list.append(own);
  };
  root.querySelectorAll(".ph-tabs button").forEach(b => b.onclick = () => { sfx("tap"); drawTab(b.dataset.t); });
  drawTab(tab);
  const note = () => { const n = root.querySelector(".ph-note"); if (n) n.textContent = phVoiceNote(); };
  note();
  // Enhetens röster laddas ibland in en stund efter att sidan öppnats
  if ("speechSynthesis" in window && !speechSynthesis.getVoices().length) speechSynthesis.addEventListener("voiceschanged", note, { once: true });
}
// Eget samtal: vem du ringer och vad du ska göra
function phCustom(deck) {
  const bg = el("div", "cdlg-bg ph-cbg"), box = el("div", "cdlg ph-cbox");
  const last = load(lsKey("phoneCustom"), null) || {};
  box.innerHTML = `<h3>Eget samtal</h3>
    <label>Vem ringer du?<input class="ph-cwho" maxlength="60" placeholder="T.ex. en restaurang i Madrid"></label>
    <label>Vad ska du göra?<textarea class="ph-cmis" maxlength="300" rows="3" placeholder="T.ex. boka bord för fyra på fredag kväll och fråga om de har vegetariskt"></textarea></label>
    <div class="ph-crow"><button type="button" class="ph-cno">Avbryt</button><button type="button" class="ph-cgo">${phIcon("call")} Ring</button></div>`;
  bg.append(box);
  document.body.append(bg);
  requestAnimationFrame(() => bg.classList.add("show"));
  const who = box.querySelector(".ph-cwho"), mis = box.querySelector(".ph-cmis");
  who.value = last.who || ""; mis.value = last.mission || "";
  setTimeout(() => who.focus(), 50);
  const close = () => { bg.classList.remove("show"); setTimeout(() => bg.remove(), 200); };
  bg.onclick = e => { if (e.target === bg) close(); };
  box.querySelector(".ph-cno").onclick = close;
  box.querySelector(".ph-cgo").onclick = () => {
    const w = who.value.trim(), m = mis.value.trim();
    if (!w || !m) { toast("Skriv vem du ringer och vad du ska göra"); (w ? mis : who).focus(); return; }
    save(lsKey("phoneCustom"), { who: w, mission: m });
    close();
    phCall({ id: "custom", custom: true, who: w.charAt(0).toUpperCase() + w.slice(1), sv: "Eget samtal", role: w, icon: "custom", c1: "#748ffc", c2: "#364fc7",
      voice: Math.random() < .5 ? "f1" : "m1", mission: m, goals: [] }, deck);
  };
}

// ---------- Samtalet ----------
function phCall(c, deck) {
  if (!aiEnabled()) { toast("Telefonsamtal behöver AI-kopplingen (logga in eller ⚙ Inställningar)"); return; }
  phEnd(true);
  const p = phPrefs(), SR = speechRecognitionClass();
  // Ljudet låses upp medan du trycker (annars får mobilen inte spela upp rösten sen)
  let ac = null;
  try { const AC = window.AudioContext || window.webkitAudioContext; if (AC) { ac = new AC(); ac.resume?.(); } } catch { ac = null; }
  PH = { c, deck, level: p.level, auto: p.auto && !!SR, sr: SR, ac, hist: [], goals: c.goals.map(() => false), hint: null, t0: 0, timer: 0,
    state: "ring", rec: null, src: null, utter: false, lastAudio: null, lastText: "", ended: false, gen: 0, ring: null, typing: !SR, lang: phLang(), utt: null, draft: null };
  document.body.classList.add("ph-calling");
  const call = el("div", "ph-call");
  call.style.setProperty("--c1", c.c1); call.style.setProperty("--c2", c.c2);
  call.innerHTML = `<i class="ph-glow"></i>
    <div class="ph-top">
      <span class="ph-status">Ringer …</span>
      <div class="ph-avwrap"><i class="ph-ring r1"></i><i class="ph-ring r2"></i><i class="ph-ring r3"></i></div>
      <b class="ph-name"></b><small class="ph-role"></small><span class="ph-lvl"></span>
    </div>
    <div class="ph-mission"><button type="button" class="ph-mhead"><span>Uppdrag</span><small class="ph-mcount"></small></button><p class="ph-mtext"></p><ul class="ph-goals"></ul></div>
    <div class="ph-talk" aria-live="polite"></div>
    <div class="ph-type${PH.typing ? "" : " hidden"}"><div class="ph-acc"></div><div class="ph-trow"><input class="ph-in" autocomplete="off" placeholder="Skriv vad du säger …"><button type="button" class="ph-send" aria-label="Skicka">${phIcon("send")}</button></div></div>
    <div class="ph-ctrls">
      <div class="ph-small">
        <button type="button" class="ph-c ph-tip" disabled>${phIcon("tip")}<span>Tips</span></button>
        <button type="button" class="ph-c ph-again" disabled>${phIcon("again")}<span>Igen</span></button>
        <button type="button" class="ph-c ph-kb${PH.typing ? " on" : ""}"${SR ? "" : " disabled"}>${phIcon("kb")}<span>Skriv</span></button>
      </div>
      <div class="ph-big">
        <button type="button" class="ph-mic" disabled${SR ? "" : " hidden"}>${phIcon("mic")}<span>Tryck och prata</span></button>
        <button type="button" class="ph-hang" aria-label="Lägg på">${phIcon("call")}</button>
      </div>
    </div>`;
  call.querySelector(".ph-avwrap").append(phAvatar(c, "big"));
  call.querySelector(".ph-name").textContent = c.who;
  call.querySelector(".ph-role").textContent = c.sv;
  const lv = PH_LEVELS.find(l => l.id === PH.level) || PH_LEVELS[0];
  call.querySelector(".ph-lvl").textContent = lv.name;
  call.querySelector(".ph-lvl").classList.add("l-" + lv.id);
  call.classList.add("lv-" + lv.id);
  call.querySelector(".ph-mtext").textContent = c.mission;
  const ul = call.querySelector(".ph-goals");
  c.goals.forEach(g => { const li = el("li"); li.innerHTML = `<span class="ph-chk">${phIcon("ok")}</span>`; li.append(el("span", "", g)); ul.append(li); });
  phGoalsDraw(call);
  call.querySelector(".ph-mhead").onclick = () => call.querySelector(".ph-mission").classList.toggle("min");
  // Accenter att trycka på
  const acc = call.querySelector(".ph-acc");
  (langInfo().accents || "").split(" ").filter(Boolean).forEach(ch => {
    const b = el("button", "ph-key", ch); b.type = "button";
    b.onmousedown = e => e.preventDefault();
    b.onclick = () => { const i = call.querySelector(".ph-in"), s = i.selectionStart ?? i.value.length; i.setRangeText(ch, s, i.selectionEnd ?? s, "end"); i.focus(); };
    acc.append(b);
  });
  view.append(call);
  PH.el = call;
  const $c = s => call.querySelector(s);
  $c(".ph-hang").onclick = () => phHangUp("me");
  $c(".ph-mic").onclick = () => { if (PH?.state === "listen" || PH?.utt) phStopListen(true); else phListen(true); };
  $c(".ph-kb").onclick = () => { PH.typing = !PH.typing; $c(".ph-type").classList.toggle("hidden", !PH.typing); $c(".ph-kb").classList.toggle("on", PH.typing); if (PH.typing) { phStopListen(false); $c(".ph-in").focus(); } };
  $c(".ph-tip").onclick = () => phShowHint();
  $c(".ph-again").onclick = () => { if (PH?.lastText) phSay(PH.lastText, PH.lastAudio, false); };
  const sendTyped = () => { const i = $c(".ph-in"), t = i.value.trim(); if (!t || PH.state === "wait" || PH.state === "ring") return; i.value = ""; phUser(t); };
  $c(".ph-send").onclick = sendTyped;
  $c(".ph-in").onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); sendTyped(); } };
  // Det ringer – samtidigt hämtas personens hälsning
  sfx("tap");
  const greet = phTurn();
  phRingback();
  const minRing = new Promise(r => setTimeout(r, animOn() ? 2700 : 300));
  Promise.all([greet, minRing]).then(([r]) => {
    if (!PH || PH.el !== call || PH.ended) return;
    if (!r) { phNoAnswer(); return; }
    phRingStop();
    phConnected();
    phReply(r);
  });
}
function phGoalsDraw(call = PH?.el) {
  if (!call || !PH) return;
  call.querySelectorAll(".ph-goals li").forEach((li, i) => li.classList.toggle("done", !!PH.goals[i]));
  const n = PH.goals.filter(Boolean).length;
  call.querySelector(".ph-mcount").textContent = PH.goals.length ? `${n}/${PH.goals.length}` : "";
  call.querySelector(".ph-mission").classList.toggle("all", PH.goals.length > 0 && n === PH.goals.length);
}
function phStatus(t) { const s = PH?.el?.querySelector(".ph-status"); if (s) s.textContent = t; }
function phConnected() {
  PH.state = "talk";
  PH.t0 = Date.now();
  PH.el.classList.add("live");
  phClick();
  const tick = () => { if (!PH || PH.ended) return; phStatus(phTime((Date.now() - PH.t0) / 1000)); };
  tick();
  PH.timer = setInterval(tick, 1000);
  PH.el.querySelector(".ph-mic").disabled = false;
}
function phNoAnswer() {
  phRingStop();
  PH.state = "fail";
  phStatus("Ingen svarar");
  const talk = PH.el.querySelector(".ph-talk");
  const p = el("div", "ph-sys");
  p.append(el("span", "", PH.err ? `Samtalet gick inte fram (${PH.err}).` : "Samtalet gick inte fram."));
  const again = el("button", "ph-retry", "Ring igen"); again.type = "button";
  again.onclick = () => phCall(PH.c, PH.deck);
  p.append(again);
  talk.append(p);
}
// Personens nästa replik (och rösten)
async function phTurn() {
  const gen = PH.gen, c = PH.c;
  try {
    const r = await phAi({ mode: "phoneTurn", cfg: aiCfgPayload(), name: typeof mName === "function" ? mName() : "",
      scenario: { who: c.who, role: c.role, mission: c.mission, goals: c.goals, level: PH.level },
      history: PH.hist.slice(-24), tts: !phVoiceOff[PH.lang], voice: c.voice }, 30000);
    if (!PH || PH.gen !== gen) return null;
    if (r.voice === false && !phVoiceOff[PH.lang]) { phVoiceOff[PH.lang] = true; phNoVoiceNote(); }
    if (r.ttsErr) console.warn("Rösten:", r.ttsErr);
    return r;
  } catch (e) {
    if (PH && PH.gen === gen) PH.err = e.message;
    return null;
  }
}
// Ett svar från personen: texten, rösten, delmålen och tipset
function phReply(r) {
  if (!PH || PH.ended) return;
  PH.hint = r.hint ? { es: r.hint, sv: r.hintSv || "" } : null;
  PH.el.querySelector(".ph-tip").disabled = !PH.hint;
  // Rättelse till det du nyss sa
  if (r.fix) {
    const mine = [...PH.el.querySelectorAll(".ph-line.me")].pop();
    if (mine && !mine.querySelector(".ph-fix")) { const f = el("span", "ph-fix"); f.innerHTML = phIcon("tip"); f.append(el("span", "", r.fix)); mine.append(f); }
  }
  // Delmål som blev klara
  (r.goals || []).forEach((g, i) => {
    if (g && !PH.goals[i]) {
      PH.goals[i] = true;
      const li = PH.el.querySelectorAll(".ph-goals li")[i];
      if (li) { playClass(li, "pop"); setTimeout(() => sfx("star"), 150); }
    }
  });
  phGoalsDraw();
  PH.hist.push({ who: "ai", text: r.reply });
  phLine("ai", r.reply, r.sv);
  PH.done = !!r.done;
  phSay(r.reply, r.audio ? { b64: r.audio, mime: r.mime || "audio/mpeg" } : null, true);
}
function phLine(who, text, sv) {
  const talk = PH.el.querySelector(".ph-talk");
  talk.querySelector(".ph-line.draft")?.remove();
  const line = el("div", "ph-line " + who);
  line.append(el("span", "ph-tx", text));
  if (who === "ai" && sv && PH.level === "easy") line.append(el("span", "ph-sv", sv));      // Lätt: svenskan direkt
  else if (who === "ai" && sv && PH.level !== "hard") {                                       // Svår: ingen översättning
    const b = el("button", "ph-svbtn", "Visa på svenska"); b.type = "button";
    b.onclick = () => { b.replaceWith(el("span", "ph-sv", sv)); sfx("flip"); talk.scrollTop = talk.scrollHeight; };
    line.append(b);
  }
  talk.append(line);
  // När samtalet är igång blir bilden mindre, så att det får plats mer av samtalet
  if (talk.querySelectorAll(".ph-line").length >= 2) PH.el.classList.add("compact");
  talk.scrollTop = talk.scrollHeight;
  return line;
}
// Personen pratar: den mänskliga rösten om den finns, annars webbläsarens
async function phSay(text, audio, then) {
  if (!PH || PH.ended) return;
  phStopListen(false);
  phStopVoice();
  PH.lastText = text; if (audio) PH.lastAudio = audio;
  PH.el.querySelector(".ph-again").disabled = false;
  PH.state = "talk";
  PH.el.classList.add("talking");
  const gen = ++PH.gen;
  const done = () => {
    if (!PH || PH.gen !== gen) return;
    PH.el.classList.remove("talking");
    PH.state = "idle";
    if (!then) return;
    if (PH.done) { setTimeout(() => PH && PH.gen === gen && phHangUp("them"), 700); return; }
    if (PH.auto && !PH.typing) phListen(false);
  };
  const rate = (PH_LEVELS.find(l => l.id === PH.level) || PH_LEVELS[1]).rate;
  if (audio && PH.ac) {
    try {
      const bin = atob(audio.b64), bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      if (PH.ac.state !== "running") await PH.ac.resume().catch(() => {});
      const buf = await PH.ac.decodeAudioData(bytes.buffer.slice(0));
      if (!PH || PH.gen !== gen) return;
      const src = PH.ac.createBufferSource();
      src.buffer = buf;
      // Lite långsammare på Lätt (rösten blir lite mörkare, men tydligare)
      const lvp = (PH_LEVELS.find(l => l.id === PH.level) || PH_LEVELS[1]).play;
      if (lvp < 1) src.playbackRate.value = lvp;
      src.connect(PH.ac.destination);
      src.onended = () => { if (PH?.src === src) PH.src = null; done(); };
      PH.src = src;
      src.start();
      return;
    } catch (e) { console.warn("Rösten kunde inte spelas:", e); }
  }
  if ("speechSynthesis" in window) {
    PH.utter = true;
    const u = phSpeakBrowser(text, rate, PH.c.voice, () => { if (PH) PH.utter = false; done(); });
    if (!u) done();
    else setTimeout(() => { if (PH && PH.gen === gen && PH.utter && !speechSynthesis.speaking) { PH.utter = false; done(); } }, 1500 + text.length * 120);
  } else done();
}
function phStopVoice() {
  if (!PH) return;
  if (PH.src) { try { PH.src.onended = null; PH.src.stop(); } catch { /* redan slut */ } PH.src = null; }
  if (PH.utter) { try { speechSynthesis.cancel(); } catch { /* inget */ } PH.utter = false; }
  PH.el?.classList.remove("talking");
}
// Du pratar: taligenkänning (det du säger syns medan du pratar). När du har slutat prata väntar appen
// pausen (Kort/Mellan/Lång) innan det skickas – säger du något mer under tiden fortsätter den lyssna.
// Slutar igenkänningen av sig själv (t.ex. på mobilen) startas den om tills pausen är slut.
function phListen(byTap) {
  if (!PH || PH.ended || !PH.sr || PH.state === "wait" || PH.state === "ring" || PH.state === "fail") return;
  if (PH.state === "talk") { PH.gen++; phStopVoice(); }      // du kan avbryta personen
  if (PH.rec) return;
  const rec = new PH.sr();
  rec.lang = langInfo().tts;
  rec.interimResults = true;
  rec.continuous = true;
  rec.maxAlternatives = 1;
  const fresh = !PH.utt;
  if (fresh) PH.utt = { acc: "", tries: 0, byTap: !!byTap, last: 0 };
  const utt = PH.utt, pauseMs = phPauseMs();
  PH.rec = rec; PH.heard = utt.acc; PH.state = "listen"; PH.sendNow = false;
  const mic = PH.el.querySelector(".ph-mic");
  mic.classList.add("on");
  mic.style.setProperty("--pause", pauseMs + "ms");
  const label = t => { const sp = mic.querySelector("span"); if (sp) sp.textContent = t; };
  if (fresh) label("Lyssnar … tryck när du är klar");
  let seg = "";
  rec.onresult = e => {
    let fin = "", inter = "";
    for (let i = 0; i < e.results.length; i++) {
      const r = e.results[i], t = r[0]?.transcript || "";
      if (r.isFinal) fin = phJoin(fin, t); else inter += t;
    }
    seg = phJoin(fin, inter);
    PH.heard = phJoin(utt.acc, seg);
    if (!PH.heard) return;
    utt.last = Date.now();
    if (!PH.draft || !PH.draft.isConnected) { PH.draft = phLine("me", ""); PH.draft.classList.add("draft"); }
    PH.draft.querySelector(".ph-tx").textContent = PH.heard;
    const talk = PH.el.querySelector(".ph-talk"); talk.scrollTop = talk.scrollHeight;
    phArmPause(pauseMs);
    label("Lyssnar … tryck när du är klar");
    clearTimeout(PH.labT);
    PH.labT = setTimeout(() => { if (PH?.state === "listen") label("Skickar snart – prata vidare eller tryck"); }, Math.min(700, pauseMs / 2));
  };
  rec.onerror = e => {
    if (e.error === "not-allowed" || e.error === "service-not-allowed") {
      toast("Mikrofonen är blockerad – skriv i stället");
      PH.auto = false; PH.typing = true;
      PH.el.querySelector(".ph-type").classList.remove("hidden");
      PH.el.querySelector(".ph-kb").classList.add("on");
      utt.tries = 99;
    }
  };
  rec.onend = () => {
    if (!PH || PH.rec !== rec) return;
    PH.rec = null;
    utt.acc = phJoin(utt.acc, seg);
    const wait = pauseMs - (Date.now() - utt.last);
    // Igenkänningen slutade innan pausen var slut: lyssna vidare
    if (!PH.ended && utt.acc && !PH.sendNow && wait > 150 && utt.tries < 8) {
      utt.tries++;
      PH.state = "idle";
      phListen(false);
      return;
    }
    phFinishUtt();
  };
  try { rec.start(); if (fresh) sfx("tap"); }
  catch { PH.rec = null; PH.state = "idle"; mic.classList.remove("on"); if (!utt.acc) PH.utt = null; }
}
// Pausen efter det senaste du sa: när den är slut skickas det
function phArmPause(ms) {
  if (!PH) return;
  clearTimeout(PH.pauseT);
  const mic = PH.el.querySelector(".ph-mic");
  mic.classList.remove("pausing"); void mic.offsetWidth; mic.classList.add("pausing");
  PH.pauseT = setTimeout(() => {
    if (!PH || PH.ended) return;
    PH.sendNow = true;
    if (PH.rec) { try { PH.rec.stop(); } catch { phFinishUtt(); } }
    else if (PH.utt) phFinishUtt();
  }, ms);
}
// Det du sa är klart: skicka det (eller säg till att inget hördes)
function phFinishUtt() {
  if (!PH) return;
  const utt = PH.utt;
  clearTimeout(PH.pauseT); clearTimeout(PH.labT);
  PH.utt = null; PH.sendNow = false;
  if (PH.rec) { const r = PH.rec; PH.rec = null; try { r.onend = null; r.abort(); } catch { /* redan stoppad */ } }
  const mic = PH.el?.querySelector(".ph-mic");
  if (mic) { mic.classList.remove("on", "pausing"); const sp = mic.querySelector("span"); if (sp) sp.textContent = "Tryck och prata"; }
  if (PH.state === "listen") PH.state = "idle";
  const t = (utt?.acc || "").trim();
  if (t && !PH.ended) phUser(t);
  else { PH.draft?.remove(); PH.draft = null; if (utt?.byTap) toast("Jag hörde inget – tryck och prata igen"); }
}
function phStopListen(send) {
  if (!PH) return;
  if (send) {
    // Tryck på mikrofonen medan du pratar = skicka direkt
    if (!PH.rec && !PH.utt) return;
    PH.sendNow = true;
    clearTimeout(PH.pauseT);
    if (PH.rec) { try { PH.rec.stop(); } catch { phFinishUtt(); } } else phFinishUtt();
    return;
  }
  clearTimeout(PH.pauseT); clearTimeout(PH.labT);
  const rec = PH.rec;
  PH.rec = null; PH.utt = null; PH.sendNow = false;
  if (rec) { try { rec.onend = null; rec.abort(); } catch { /* redan stoppad */ } }
  PH.el?.querySelector(".ph-line.draft")?.remove();
  PH.draft = null;
  const mic = PH.el?.querySelector(".ph-mic");
  if (mic) { mic.classList.remove("on", "pausing"); mic.querySelector("span").textContent = "Tryck och prata"; }
  if (PH.state === "listen") PH.state = "idle";
}
// Du sa något → personen svarar
async function phUser(text) {
  if (!PH || PH.ended) return;
  PH.draft = null;
  phStopListen(false);
  PH.hist.push({ who: "me", text });
  phLine("me", text);
  PH.state = "wait";
  PH.el.classList.add("thinking");
  PH.el.querySelector(".ph-mic").disabled = true;
  PH.el.querySelector(".ph-tip").disabled = true;
  const r = await phTurn();
  if (!PH || PH.ended) return;
  PH.el.classList.remove("thinking");
  PH.el.querySelector(".ph-mic").disabled = false;
  if (!r) {
    PH.state = "idle";
    const talk = PH.el.querySelector(".ph-talk"), p = el("div", "ph-sys");
    p.append(el("span", "", "Det brusar på linjen – personen hörde inte."));
    const b = el("button", "ph-retry", "Försök igen"); b.type = "button";
    b.onclick = async () => {
      p.remove(); PH.state = "wait"; PH.el.classList.add("thinking");
      const r2 = await phTurn();
      if (!PH || PH.ended) return;
      PH.el.classList.remove("thinking");
      if (r2) phReply(r2); else { PH.state = "idle"; talk.append(p); }
    };
    p.append(b); talk.append(p); talk.scrollTop = talk.scrollHeight;
    return;
  }
  phReply(r);
}
function phShowHint() {
  if (!PH?.hint) return;
  PH.el.querySelector(".ph-hint")?.remove();
  const h = el("button", "ph-hint"); h.type = "button";
  h.innerHTML = phIcon("tip");
  const tx = el("span"); tx.append(el("small", "", "Du kan säga"), el("b", "", PH.hint.es), el("small", "ph-hsv", PH.hint.sv));
  h.append(tx);
  h.onclick = () => {
    if (PH.typing) { const i = PH.el.querySelector(".ph-in"); i.value = PH.hint.es; i.focus(); }
    else phSayPhrase(PH.hint.es, PH.c.voice, h);
    setTimeout(() => h.remove(), 50);
  };
  const talk = PH.el.querySelector(".ph-talk");
  talk.append(h); talk.scrollTop = talk.scrollHeight;
  sfx("popup");
}
// Lägg på (du) eller personen lägger på (när samtalet är slut)
function phHangUp(by) {
  if (!PH || PH.ended) return;
  const said = PH.hist.some(t => t.who === "me");
  const sec = PH.t0 ? (Date.now() - PH.t0) / 1000 : 0;
  PH.ended = true; PH.gen++;
  phStopListen(false); phStopVoice(); phRingStop();
  clearInterval(PH.timer);
  phBusy();
  PH.el.classList.remove("live", "talking", "thinking");
  PH.el.classList.add("ended");
  phStatus(by === "them" ? `${PH.c.who} lade på · ${phTime(sec)}` : `Samtalet avslutat · ${phTime(sec)}`);
  const c = PH.c, deck = PH.deck, hist = PH.hist.slice(), goals = PH.goals.slice(), level = PH.level;
  setTimeout(() => {
    if (!PH || PH.c !== c) return;
    if (!said) { phEnd(true); showPhone(deck); return; }
    phGrade({ c, deck, hist, goals, level, sec });
  }, 1100);
}

// ---------- Bedömningen ----------
async function phGrade(g) {
  const call = PH?.el;
  if (!call) return;
  call.classList.add("grading");
  const box = el("div", "ph-grade");
  box.innerHTML = `<div class="ph-ghead"></div><div class="ph-wait"><i></i><i></i><i></i><span>Läraren lyssnar på samtalet …</span></div>`;
  box.querySelector(".ph-ghead").append(phAvatar(g.c), Object.assign(el("span", "ph-gtx"), { innerHTML: `<b></b><small>Samtalet tog ${phTime(g.sec)} · ${(PH_LEVELS.find(l => l.id === g.level) || {}).name || ""}</small>` }));
  box.querySelector(".ph-gtx b").textContent = `Samtal med ${g.c.who}`;
  call.append(box);
  let r = null, err = "";
  try {
    r = await phAi({ mode: "phoneGrade", cfg: aiCfgPayload(), scenario: { who: g.c.who, role: g.c.role, mission: g.c.mission, goals: g.c.goals, level: g.level },
      history: g.hist.slice(-24), seconds: g.sec }, 60000);
  } catch (e) { err = e.message; }
  if (!PH || PH.el !== call) return;
  box.querySelector(".ph-wait").remove();
  const turns = g.hist.filter(t => t.who === "me").length;
  const xp = Math.min(60, 5 + turns * 3 + (r ? Math.round(r.total / 10) : 0));
  if (typeof addBonusXP === "function") addBonusXP(xp);
  const log = phLog();
  log.push({ id: g.c.id, who: g.c.who, at: Date.now(), sec: Math.round(g.sec), total: r ? r.total : null, ...(g.c.custom ? { custom: { who: g.c.who, role: g.c.role, mission: g.c.mission, voice: g.c.voice }, sv: "Eget samtal" } : {}) });
  save(lsKey("phoneLog"), log.slice(-30));
  const body = el("div", "ph-gbody");
  if (!r) {
    body.append(el("p", "ph-gerr", `Bedömningen gick inte att hämta just nu${err ? ` (${err})` : ""}. Bra jobbat med samtalet ändå – du fick ${xp} XP!`));
  } else {
    const total = r.total, word = total >= 85 ? "Grymt!" : total >= 70 ? "Bra jobbat!" : total >= 50 ? "Godkänt!" : "Fortsätt öva!";
    const ring = el("div", "ph-total");
    ring.innerHTML = `<svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="50" class="bg"/><circle cx="60" cy="60" r="50" class="fg" style="--p:${total}"/></svg><b class="ph-tn">0</b><small>av 100</small>`;
    const head = el("div", "ph-gtop");
    head.append(ring, Object.assign(el("div", "ph-gword"), { innerHTML: `<b>${word}</b><span>+${xp} XP</span>` }));
    body.append(head);
    if (r.summary) body.append(el("p", "ph-sum", r.summary));
    const cats = el("div", "ph-cats");
    [["flyt", "Flyt"], ["ordforrad", "Ordförråd"], ["grammatik", "Grammatik"], ["uppdrag", "Uppdrag"]].forEach(([k, name], i) => {
      const v = r.scores?.[k] || 1, row = el("div", "ph-cat");
      row.style.setProperty("--i", i);
      row.append(el("span", "", name));
      const dots = el("span", "ph-dots");
      for (let d = 1; d <= 5; d++) { const dot = el("i", d <= v ? "on" : ""); dot.style.setProperty("--d", d); dots.append(dot); }
      row.append(dots, el("b", "", `${v}/5`));
      cats.append(row);
    });
    body.append(cats);
    if (g.c.goals.length) {
      const sec = el("div", "ph-gsec"); sec.append(el("h4", "", "Uppdraget"));
      const ul = el("ul", "ph-glist");
      g.c.goals.forEach((t, i) => { const ok = r.goals?.[i] ?? g.goals[i]; const li = el("li", ok ? "ok" : "no"); li.innerHTML = phIcon(ok ? "ok" : "no"); li.append(el("span", "", t)); ul.append(li); });
      sec.append(ul); body.append(sec);
    }
    if (r.good?.length) {
      const sec = el("div", "ph-gsec good"); sec.append(el("h4", "", "Det här var bra"));
      const ul = el("ul", "ph-glist");
      r.good.forEach(t => { const li = el("li", "ok"); li.innerHTML = phIcon("ok"); li.append(el("span", "", t)); ul.append(li); });
      sec.append(ul); body.append(sec);
    }
    if (r.fixes?.length) {
      const sec = el("div", "ph-gsec"); sec.append(el("h4", "", "Rättelser"));
      r.fixes.forEach(f => {
        const d = el("div", "ph-fixc");
        if (f.said) d.append(el("s", "", f.said));
        d.append(el("b", "", f.better));
        if (f.why) d.append(el("small", "", f.why));
        sec.append(d);
      });
      body.append(sec);
    }
    if (r.phrases?.length) {
      const sec = el("div", "ph-gsec"); sec.append(el("h4", "", "Fraser till nästa gång"));
      r.phrases.forEach(p => {
        const row = el("div", "ph-phr");
        const tx = el("span", "ph-phtx"); tx.append(el("b", "", p.es), el("small", "", p.sv));
        const say = el("button", "ph-phbtn"); say.type = "button"; say.innerHTML = phIcon("again"); say.setAttribute("aria-label", "Lyssna");
        say.onclick = () => phSayPhrase(p.es, g.c.voice, say);
        const add = el("button", "ph-phbtn add"); add.type = "button"; add.setAttribute("aria-label", "Lägg till i Mina kort");
        const has = typeof inMyCards === "function" && inMyCards(p.es);
        add.innerHTML = phIcon(has ? "ok" : "plus"); add.disabled = has;
        add.onclick = () => {
          if (typeof addToMyCards === "function" && addToMyCards(p.sv, p.es)) { toast(`"${p.es}" finns nu i Mina kort`); sfx("add"); playClass(add, "pop"); }
          add.innerHTML = phIcon("ok"); add.disabled = true;
        };
        row.append(tx, say, add);
        sec.append(row);
      });
      body.append(sec);
    }
    setTimeout(() => {
      const tn = body.querySelector(".ph-tn");
      if (!tn) return;
      if (!animOn()) { tn.textContent = total; return; }
      const t0 = performance.now();
      const step = now => { const t = Math.min(1, (now - t0) / 1100); tn.textContent = Math.round(total * (1 - Math.pow(1 - t, 3))); if (t < 1 && tn.isConnected) requestAnimationFrame(step); };
      requestAnimationFrame(step);
      body.querySelector(".ph-total").classList.add("go");
      sfx(total >= 70 ? "complete" : "xp");
    }, 250);
  }
  const btns = el("div", "ph-gbtns");
  const again = el("button", "ph-gb", "Ring igen"); again.type = "button";
  again.onclick = () => phCall(g.c, g.deck);
  const done = el("button", "ph-gb go", "Klar"); done.type = "button";
  done.onclick = () => { phEnd(true); showPhone(g.deck, "recent"); };
  btns.append(again, done);
  body.append(btns);
  box.append(body);
}
// Lyssna på en fras (samma röst om den finns)
async function phSayPhrase(text, voice, btn) {
  const l = phLang();
  if (!phVoiceOff[l] && aiEnabled()) {
    btn.disabled = true;
    try {
      const r = await phAi({ mode: "tts", cfg: aiCfgPayload(), text, voice }, 15000);
      const audio = new Audio(`data:${r.mime || "audio/mpeg"};base64,${r.audio}`);
      await audio.play();
      btn.disabled = false;
      return;
    } catch (e) { if (e.status === 501) phVoiceOff[l] = true; }
    btn.disabled = false;
  }
  phSpeakBrowser(text, .85, voice);
}
// Servern har ingen röst för språket: säg till en gång om enheten inte heller har någon
function phNoVoiceNote() {
  if (!PH?.el || PH.noVoiceNoted) return;
  PH.noVoiceNoted = true;
  if (!("speechSynthesis" in window) || phBrowserVoice()) return;
  const name = (langInfo().name || "språket").toLowerCase();
  const p = el("div", "ph-sys warn");
  p.append(el("span", "", `Din enhet har ingen röst på ${name}, så uttalet kan bli fel. Installera ${name} under enhetens inställningar för text till tal – eller läs vad personen säger.`));
  const talk = PH.el.querySelector(".ph-talk"); talk.append(p); talk.scrollTop = talk.scrollHeight;
}

// ---------- Ljud: signalen, klicket när någon svarar och tonen när samtalet är slut ----------
function phTone(freq, start, dur, vol = .12) {
  const ac = PH?.ac;
  if (!ac || !sfxOn()) return null;
  const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + start;
  o.type = "sine"; o.frequency.value = freq;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .02);
  g.gain.setValueAtTime(vol, t + dur - .03); g.gain.linearRampToValueAtTime(0, t + dur);
  o.connect(g); g.connect(ac.destination);
  o.start(t); o.stop(t + dur + .02);
  return o;
}
// Signalen när det ringer, som i landet (Spanien: 425 Hz 1,5 s, Tyskland 1 s … England: dubbelsignal)
function phRingback() {
  if (!PH) return;
  const tones = [], R = phLand(PH.lang).ring;
  const ring = k => {
    if (!PH || PH.state !== "ring") return;
    if (R === "uk") {
      for (const f of [400, 450]) { tones.push(phTone(f, 0, .4, .07)); tones.push(phTone(f, .6, .4, .07)); }
      PH.ring = setTimeout(() => ring(k + 1), 3000);
    } else {
      tones.push(phTone(R[0], 0, R[1]));
      PH.ring = setTimeout(() => ring(k + 1), (R[1] + R[2]) * 1000);
    }
  };
  PH.ringTones = tones;
  ring(0);
}
function phRingStop() {
  if (!PH) return;
  clearTimeout(PH.ring);
  (PH.ringTones || []).forEach(o => { try { o?.stop(); } catch { /* slut */ } });
  PH.ringTones = [];
  PH.el?.classList.add("answered");
}
function phClick() {
  const ac = PH?.ac;
  if (!ac || !sfxOn()) return;
  const len = Math.floor(ac.sampleRate * .03), buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3) * .5;
  const s = ac.createBufferSource(); s.buffer = buf; s.connect(ac.destination); s.start();
}
function phBusy() { for (let i = 0; i < 3; i++) phTone(425, i * .4, .2, .1); }
// Städa: stäng mikrofon, röst, signal och ljudet
function phEnd(close) {
  if (!PH) return;
  const p = PH;
  p.ended = true; p.gen++;
  clearInterval(p.timer); clearTimeout(p.ring); clearTimeout(p.pauseT); clearTimeout(p.labT);
  try { p.rec?.abort(); } catch { /* inget */ }
  try { p.src?.stop(); } catch { /* inget */ }
  if (p.utter) try { speechSynthesis.cancel(); } catch { /* inget */ }
  (p.ringTones || []).forEach(o => { try { o?.stop(); } catch { /* slut */ } });
  if (close) {
    const ac = p.ac;
    setTimeout(() => { try { ac?.close(); } catch { /* inget */ } }, 1500);
    p.el?.remove();
    document.body.classList.remove("ph-calling");
    PH = null;
  }
}
(function phHooks() {
  const prev = typeof klViewChange === "function" ? klViewChange : null;
  window.klViewChange = function (name) {
    if (prev) prev(name);
    if (name !== "phone" && PH) phEnd(true);
    if (name !== "phone") document.body.classList.remove("ph-calling");
  };
})();
