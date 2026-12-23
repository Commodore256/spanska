"use strict";
// =====================================================================
//  🔗 Dela en kortlek med en kod på fem siffror
// =====================================================================
// Leken skickas till servern och ligger där i 1 eller 10 minuter (shareModes i worker.js).
// Mottagaren får en egen kopia: korten följer med, men inte framstegen. Ändringar efteråt delas inte.
// =====================================================================
async function dlApi(act, more = {}) {
  try { return await ktApi({ mode: "share", act, ...more }); }
  catch (e) { throw e.status === 400 && e.code !== "dela" ? new Error("Servern är inte uppdaterad för att dela kortlekar än. Försök igen senare.") : e; }
}
// Knappen på kortlekens sida
function dlButton(id) {
  if (!ktMe()) return;
  const b = el("button", "kd-btn dela"), ic = el("span", "kd-btn-icon kl-ic"), t = el("span");
  ic.innerHTML = klSvg("share"); t.append(el("b", "", "Dela kortleken"), el("small", "", "Med en kod på fem siffror"));
  b.type = "button"; b.append(ic, t); b.onclick = () => dlShare(id); $("#kdEdit").before(b);
}
// Rutan bredvid "Ny kortlek"
function dlTile(grid) {
  if (!ktMe()) return;
  const b = el("button", "kl-tile kl-new"), ic = el("span", "kl-new-plus");
  ic.innerHTML = klSvg("download"); b.type = "button"; b.append(ic, el("b", "", "Hämta med kod"), el("small", "", "Få en kortlek av någon annan"));
  b.onclick = dlFetch; grid.append(b);
}
const dlIsLang = c => c.type !== "subject" && c.type !== "math";
function dlPack(id, c = cfg()) {   // c = ämnet leken ligger i
  const all = load(keyFor(c.id, "kldecks"), []) || [], d = all.find(x => x.id === id), subs = all.filter(x => x.parent === id), look = x => ({ name: x.name, kind: x.kind, color: x.color, icon: x.icon });
  const at = new Map([[id, 0], ...subs.map((s, i) => [s.id, i + 1])]);
  return { ...look(d), type: dlIsLang(c) ? "language" : "subject", lang: dlIsLang(c) ? c.lang || "es" : "", cfg: c.name, subs: subs.map(look),
    cards: (load(keyFor(c.id, "klcards"), []) || []).filter(k => at.has(k.deck) && (k.sv || k.es)).map(k => ({ sv: k.sv, es: k.es, k: at.get(k.deck) || 0 })) };
}

// ---------- Visa koden ----------
function dlShare(id) {
  const pack = dlPack(id);
  if (!pack.cards.length) { toast("Lägg in kort i leken först"); return; }
  const bg = el("div", "cdlg-bg"), box = el("div", "cdlg dl-dlg"), code = el("div", "dl-code"), left = el("p", "dl-left"), bar = el("div", "kt-bar"), fill = el("i"), again = el("button", "btn good", "Ny kod"), close = el("button", "btn secondary", "Stäng"), row = el("div", "cdlg-row");
  box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); left.setAttribute("role", "status"); bar.append(fill); again.type = close.type = "button";
  let min = 1, end = 0, total = 1, tm = 0, open = true;
  const stop = () => { clearInterval(tm); tm = 0; };
  const over = () => { stop(); code.classList.add("out"); fill.style.width = "0%"; left.textContent = "Koden har gått ut"; };
  const tick = () => { const s = Math.ceil((end - Date.now()) / 1000); if (s <= 0) return over(); left.textContent = `Gäller i ${s >= 60 ? Math.floor(s / 60) + " min " : ""}${s % 60 || s < 60 ? (s % 60) + " s" : ""}`.trim(); fill.style.width = 100 * s * 1000 / total + "%"; };
  let run = 0;
  const make = async () => {
    const my = ++run; stop(); again.disabled = true; code.className = "dl-code wait"; code.textContent = "·····"; left.textContent = "Gör en kod …";
    try {
      const r = await dlApi("make", { deck: pack, minutes: min }); if (!open || my !== run) return;
      code.className = "dl-code"; code.replaceChildren(...[...r.code].map(x => el("span", "", x))); code.setAttribute("aria-label", "Koden är " + [...r.code].join(" "));
      total = r.ms; end = Date.now() + r.ms - 1500; tick(); tm = setInterval(tick, 500);
    } catch (e) { if (open && my === run) { code.textContent = "–"; left.textContent = "⚠ " + e.message; } }
    if (my === run) again.disabled = false;
  };
  const done = () => { open = false; stop(); bg.classList.remove("show"); document.removeEventListener("keydown", key); setTimeout(() => bg.remove(), 200); dlApi("stop").catch(() => 0); };
  const key = e => { if (e.key === "Escape") done(); };
  again.onclick = make; close.onclick = done; document.addEventListener("keydown", key);
  row.append(close, again);
  box.append(el("h3", "", `Dela ”${pack.name}”`), el("p", "", `${pack.cards.length} kort. Den andra går till Alla mina kort och trycker på Hämta med kod.`), code, bar, left,
    ktSeg([["one", "1 minut"], ["ten", "10 minuter"]], "one", x => { min = x === "ten" ? 10 : 1; make(); }), el("p", "dl-tip", "Stänger du rutan slutar koden gälla."), row);
  bg.append(box); document.body.append(bg); requestAnimationFrame(() => bg.classList.add("show")); make();
}

// ---------- Hämta med kod ----------
async function dlFetch() {
  const f = ktInput("Koden", { name: "code", id: "dlCode", max: 5 }), i = f._in;
  i.inputMode = "numeric"; i.classList.add("dl-in"); i.placeholder = "12345";
  i.oninput = () => { i.value = i.value.replace(/\D/g, ""); if (i.value.length === 5) i.form?.requestSubmit(); };
  const r = await ktAsk({ title: "Hämta en kortlek", icon: "📥", text: "Skriv koden med fem siffror som du har fått.", ok: "Hämta", fields: [f], run: v => dlApi("get", { code: v.code }) });
  if (r?.deck) dlPreview(r.deck);
}
// Språk: en konfig med samma språk. Ämnen: en ämneskonfig, helst med samma namn. Annars skapas en ny.
function dlTargets(d) {
  const lang = d.type === "language", same = c => (lang ? dlIsLang(c) && (c.lang || "es") === d.lang : c.type === "subject"), nm = s => String(s || "").trim().toLowerCase();
  const list = configs.filter(same), hit = list.find(c => c.id === activeId && (lang || nm(c.name) === nm(d.cfg))) || list.find(c => lang || nm(c.name) === nm(d.cfg));
  return { list, best: hit ? hit.id : "ny" };
}
async function dlPreview(d) {
  const { list, best } = dlTargets(d), x = el("div", "dl-pre"), ul = el("ul"), pick = el("select");
  d.cards.slice(0, 4).forEach(c => { const li = el("li"); li.append(el("b", "", c.sv || "—"), el("span", "", c.es || "—")); ul.append(li); });
  x.append(ul); if (d.cards.length > 4) x.append(el("small", "muted", `och ${d.cards.length - 4} kort till`));
  const opts = [...list.map(c => [c.id, c.name]), ...(best === "ny" || d.type !== "language" ? [["ny", `Ny: ${d.cfg || "Kortlekar"}`]] : [])];
  opts.forEach(([v, n]) => { const o = el("option", "", n); o.value = v; pick.append(o); }); pick.value = best;
  const l = el("label", "fb-l"); l.append(el("span", "kt-l", "Lägg den i"), pick); if (opts.length > 1) x.append(l); else x.append(el("p", "dl-tip", `Hamnar i ${opts[0][1].replace("Ny: ", "")}${best === "ny" ? ", som skapas åt dig" : ""}.`));
  if (await ktAsk({ title: d.name, icon: "🗂️", text: `${d.cards.length} kort från ${d.from}.`, ok: "Lägg till", extra: x, run: async () => true })) dlAdd(d, pick.value);
}
function dlAdd(d, target) {
  if (target === "ny") {
    const lang = d.type === "language" && LANGS[d.lang], name = lang ? LANGS[d.lang].name : d.cfg || "Kortlekar", slug = name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 20) || "amne";
    const nc = { id: slug + "-" + Math.random().toString(36).slice(2, 6), name, icon: lang ? OB_FLAGS[d.lang] || "🌍" : "📘", type: lang ? "language" : "subject", ...(lang ? { lang: d.lang } : {}) };
    configs.push(nc); saveConfigs(); target = nc.id;
  }
  if (target !== activeId) switchConfig(target);
  const decks = klDecks(), names = new Set(decks.map(k => k.name.toLowerCase())), now = Date.now();
  const mk = (s, parent) => ({ id: klNewId(), name: String(s.name), kind: KL_KINDS[s.kind] ? s.kind : "mixed", color: /^#[0-9a-f]{6}$/i.test(s.color) ? s.color : KL_COLORS[decks.length % KL_COLORS.length], icon: KL_SVG[s.icon] || KL_EMOJI[s.icon] ? s.icon : "book", parent, created: now, from: d.from });
  const top = mk(d, null); for (let i = 2; names.has(top.name.toLowerCase()); i++) top.name = `${d.name} (${i})`;
  const all = [top, ...d.subs.map(s => mk(s, top.id))];
  saveKlDecks([...decks, ...all]);
  saveKlCards([...klCards(), ...d.cards.map((c, i) => ({ id: klNewId() + i.toString(36), src: null, deck: (all[c.k || 0] || top).id, sv: c.sv, es: c.es, added: now - i, box: 0, seen: 0, right: 0, wrong: 0, lastSeen: 0 }))]);
  showKortlekar(showHome); showKortlek(top.id); toast(`🗂️ ${d.cards.length} kort från ${d.from} är tillagda`);
}
