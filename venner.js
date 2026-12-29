"use strict";
// =====================================================================
//  👥 Vänner (startsidan → Vänner och liga)
// =====================================================================
// Servern (friendModes i worker.js) bestämmer vad en vän får se: namnet, bläckfiskens prylar, Premium eller Admin,
// och bara det man själv har valt att visa – dagens plugg-tid och enskilda kortlekar. Allt är dolt från början.
// Kortlekar som visas ligger på servern som en kopia utan framsteg. Ändrar man leken skickas den om (vnPush).
// Sparat på enheten: sync.vn = { stats, asks, decks: [id], h: { id: kontrollsumma } }. Försvinner när man loggar ut.
// =====================================================================
const VN_BADGE = { premium: "Premium", admin: "Admin" };
async function vnApi(act, more = {}) {
  try { return await ktApi({ mode: "friends", act, ...more }); }
  catch (e) { throw e.status === 400 && e.code !== "van" ? new Error("Servern är inte uppdaterad för vänner än. Försök igen senare.") : e; }
}
function vnMem() { const m = load("sync.vn", null); return m && typeof m === "object" ? { stats: false, asks: 0, decks: [], h: {}, ...m } : { stats: false, asks: 0, decks: [], h: {} }; }
function vnKeep(more) { if (ktMe()) ktPut("sync.vn", { ...vnMem(), ...more }); }
function vnTime(sec) { const m = Math.floor((sec || 0) / 60), h = Math.floor(m / 60); return h ? `${h} h${m % 60 ? ` ${m % 60} min` : ""}` : `${m} min`; }
function vnToday() { if (typeof studyFlush === "function") studyFlush(); return Math.round(getDays()[todayKey()]?.t || 0); }
const vnLook = () => Object.fromEntries(Object.entries(typeof getWardrobe === "function" ? getWardrobe().equip : {}).filter(([, id]) => id));

// ---------- Tyst i bakgrunden: dagens tid, förfrågningar och ändrade kortlekar ----------
let vnTickAt = 0, vnSent = -1, vnBusy = false, vnTm = 0;
async function vnTick(force = false) {
  if (!ktMe() || !navigator.onLine || vnBusy) return;
  const m = vnMem(), sec = vnToday();
  if (!force && (Date.now() - vnTickAt < 60000 || !m.stats || Math.abs(sec - vnSent) < 30)) return;
  vnBusy = true; vnTickAt = Date.now();
  try {
    const r = await vnApi("tick", { day: todayKey(), sec, look: vnLook() }); vnSent = sec;
    if (r.asks !== m.asks || r.stats !== m.stats || r.decks.join() !== m.decks.join()) { vnKeep({ asks: r.asks, stats: r.stats, decks: r.decks }); vnDot(); }
  } catch { /* nästa gång */ } finally { vnBusy = false; }
}
function vnHash(s) { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36) + s.length.toString(36); }
// Alla kortlekar på översta nivån, i alla ämnen
function vnMyDecks() {
  return configs.filter(c => c.type !== "math").flatMap(c => {
    const all = load(keyFor(c.id, "kldecks"), []) || [], cs = load(keyFor(c.id, "klcards"), []) || [];
    return all.filter(d => !d.parent).map(d => { const ids = new Set([d.id, ...all.filter(x => x.parent === d.id).map(x => x.id)]); return { d, c, n: cs.filter(k => ids.has(k.deck) && (k.sv || k.es)).length }; });
  });
}
// Har en lek som visas ändrats skickas den nya versionen. Bara när allt är synkat, annars kan en gammal enhet skicka något gammalt.
async function vnPush() {
  if (!ktMe() || !navigator.onLine || syncStatus !== "ok") return;
  const m = vnMem(); if (!m.decks.length) return;
  for (const { d, c, n } of vnMyDecks()) {
    if (!m.decks.includes(d.id) || !n) continue;
    const pack = dlPack(d.id, c), h = vnHash(JSON.stringify(pack));
    if (vnMem().h[d.id] === h) continue;
    try { const r = await vnApi("show", { deckId: d.id, deck: pack, only: true }); vnKeep(r.gone ? { decks: vnMem().decks.filter(x => x !== d.id) } : { h: { ...vnMem().h, [d.id]: h } }); } catch { return; }
  }
}
function vnTouch() { if (!ktMe() || !vnMem().decks.length) return; clearTimeout(vnTm); vnTm = setTimeout(vnPush, 25000); }
// Kortleken togs bort: då ska vännerna inte heller se den
function vnGone(ids) {
  const m = vnMem(), hit = ids.filter(id => m.decks.includes(id)); if (!hit.length) return;
  vnApi("hide", { decks: hit }).then(() => vnKeep({ decks: vnMem().decks.filter(x => !hit.includes(x)) })).catch(() => 0);
}

// ---------- Knappen på startsidan ----------
// Namnet och raden under på ligaknappen. Resten (XP och dagar kvar) står i ligan. Utan eget konto finns bara ligan, precis som förut.
function vnHomeText(league, rest) { return ktMe() ? { b: "Vänner och liga", s: `${league} · ${rest.split(" · ")[0]}` } : { b: league, s: rest }; }
function vnHomeDot() { const n = ktMe() ? vnMem().asks : 0; return n ? `<span class="vn-dot" role="img" aria-label="${n === 1 ? "1 ny vänförfrågan" : n + " nya vänförfrågningar"}">${n > 9 ? "9+" : n}</span>` : ""; }
function vnDot() { if (currentView === "home" && typeof lgHome === "function") { try { lgHome(); } catch { /* startsidan ritas om sen */ } } }

// ---------- Flikarna överst: Vänner och Liga ----------
let vnTab = null;
function vnTabs(on, back) {
  const t = ktSeg([["van", "Vänner"], ["liga", "Liga"]], on, id => { vnTab = id; if (id === "van") showFriends(back); else showLeague(back, "liga"); });
  t.classList.add("vn-tabs"); return t;
}
(function vnLeagueHook() {
  const real = showLeague;
  showLeague = function (back, tab) {
    if (!ktMe()) return real(back);
    if (!tab && (vnTab || "van") === "van") return showFriends(back);
    vnTab = "liga"; real(back);
    titleEl.textContent = "Vänner och liga"; reopen = () => showLeague(back, "liga");
    const root = view.querySelector(".lg-view"); if (root) root.before(vnTabs("liga", back));
  };
})();

// ---------- Sidan ----------
const vnBadgeEl = b => (VN_BADGE[b] ? el("span", "vn-badge " + b, VN_BADGE[b]) : null);
function vnAvatar(look, me = false) {
  const equip = Object.fromEntries(Object.entries(look || {}).filter(([, id]) => typeof ITEM_BY_ID !== "undefined" && ITEM_BY_ID[id]));
  return typeof lgAvatar === "function" ? lgAvatar(me ? { me: true } : { look: { equip, feather: 0 } }) : el("span", "lg-av");
}
function vnName(name, badge, small = "") { const t = el("span", "vn-nm"), b = el("b"); b.append(el("span", "", name)); const bd = vnBadgeEl(badge); if (bd) b.append(bd); t.append(b); if (small) t.append(el("small", "muted", small)); return t; }
function vnSwitch(title, small, on, fn) {
  const row = el("label", "vn-sw"), tx = el("span", "vn-nm"), w = el("span", "switch"), i = el("input"); i.type = "checkbox"; i.setAttribute("role", "switch"); i.checked = on; i.setAttribute("aria-label", title);
  tx.append(el("b", "", title), el("small", "muted", small)); w.append(i, el("span", "slider")); row.append(tx, w);
  i.onchange = async () => { const to = i.checked; i.disabled = true; try { await fn(to); } catch (e) { i.checked = !to; toast("⚠ " + e.message); } i.disabled = false; };
  return row;
}
const vnDecksText = n => (n ? `Visar ${n === 1 ? "1 kortlek" : n + " kortlekar"}` : "Visar inga kortlekar");
async function showFriends(back, keepY = 0) {
  if (!ktMe()) return showLeague(back);
  vnTab = "van"; titleEl.textContent = "Vänner och liga";
  render("tpl-konto", "friends");
  goBack = back || showHome; reopen = () => showFriends(back);
  const v = view.querySelector(".kt"), wait = ktBox("", el("p", "muted", "Hämtar …")); v.classList.add("vn"); v.append(vnTabs("van", back), wait);
  await vnTick(true);
  let r; try { r = await vnApi("list"); } catch (e) { if (wait.isConnected) wait.replaceChildren(el("p", "muted", "⚠ " + e.message), ktBtn("Försök igen", "", () => showFriends(back))); return; }
  if (!wait.isConnected) return;
  vnKeep({ stats: r.me.stats, asks: r.asks.length, decks: r.me.decks.map(d => d.deck) });
  const again = () => showFriends(back, view.scrollTop), act = (fn, msg) => async e => { const b = e?.currentTarget; if (b) b.disabled = true; try { await fn(); if (msg) toast(msg); again(); } catch (x) { toast("⚠ " + x.message); if (b) b.disabled = false; } };
  const out = [];
  // Förfrågningar
  if (r.asks.length) {
    const box = ktBox(r.asks.length === 1 ? "Vill bli din vän" : `${r.asks.length} vill bli dina vänner`);
    for (const a of r.asks) {
      const row = el("div", "vn-row"); row.append(vnAvatar(a.look), vnName(a.name, null));
      box.append(row, ktRowOf(ktBtn("Godkänn", "go", act(() => vnApi("yes", { id: a.id }), `Du och ${a.name} är vänner nu`)), ktBtn("Neka", "", act(() => vnApi("drop", { id: a.id }))))); }
    out.push(box);
  }
  // Topplistan
  const top = ktBox("Pluggat i dag"), on = r.friends.filter(f => f.sec !== null).map(f => ({ ...f })), off = r.friends.filter(f => f.sec === null);
  if (r.me.stats) on.push({ me: true, name: "Du", badge: r.me.badge, sec: Math.max(r.me.sec, vnToday()), decks: r.me.decks.length });
  on.sort((a, b) => b.sec - a.sec || (a.me ? -1 : b.me ? 1 : a.name.localeCompare(b.name, "sv")));
  const list = el("div", "vn-list"), rowOf = (f, rank) => {
    const row = el(f.me ? "div" : "button", "vn-row" + (f.me ? " me" : "")); if (!f.me) { row.type = "button"; row.onclick = () => showFriend(f, back); }
    if (rank) row.append(el("span", "lg-rk" + (rank <= 3 ? " m" + rank : ""), String(rank)));
    row.append(vnAvatar(f.look, f.me), vnName(f.name, f.badge, vnDecksText(f.decks))); if (f.sec !== null) row.append(el("strong", "", vnTime(f.sec))); if (!f.me) row.append(el("span", "vn-go", "›"));
    return row;
  };
  on.forEach((f, i) => { const same = on.findIndex(x => vnTime(x.sec) === vnTime(f.sec)); list.append(rowOf(f, same + 1)); });
  if (on.length) top.append(list);
  if (r.friends.length) {
    if (!on.length) top.append(el("p", "muted", "Ingen visar sin tid än."));
    if (off.length) { const l2 = el("div", "vn-list"); off.forEach(f => l2.append(rowOf(f, 0))); top.append(el("p", "vn-sub", "Visar inte sin tid"), l2); }
  } else {
    const e = el("div", "vn-empty"); if (typeof mascotEl === "function") e.append(mascotEl("wave", "vn-owl"));
    e.append(el("p", "", "Lägg till en vän, så ser ni vem som har pluggat mest i dag och kan ta kortlekar av varandra.")); top.append(e);
  }
  out.push(top);
  // Lägg till
  const add = ktBox("Lägg till en vän", ktRowOf(ktBtn("Skriv användarnamn", "go", () => vnAdd(again)), ktBtn("Kopiera min länk", "", vnCopy)));
  if (r.sent.length) add.append(el("p", "vn-sub", "Väntar på svar"));
  for (const s of r.sent) { const row = el("div", "vn-row"); row.append(vnName(s.name, null), ktBtn("Ångra", "", act(() => vnApi("drop", { id: s.id })))); add.append(row); }
  out.push(add);
  // Vad vännerna ser
  const see = ktBox("Det här ser dina vänner", el("p", "muted small", "Ditt namn och din bläckfisk syns alltid. Allt annat är dolt tills du slår på det."));
  see.append(vnSwitch("Min plugg-tid i dag", "Då är du med i topplistan", r.me.stats, async to => { await vnApi("stats", { on: to }); vnKeep({ stats: to }); vnSent = -1; if (to) await vnTick(true); again(); }));
  const mine = vnMyDecks(), shown = new Set(r.me.decks.map(d => d.deck)), lost = r.me.decks.filter(d => !mine.some(x => x.d.id === d.deck));
  const dt = el("details", "kt-info vn-decks"), sum = el("summary"), draw = () => { sum.textContent = `Välj själv (${shown.size ? shown.size + " syns" : "ingen syns"})`; }; dt.append(sum); draw();
  const flip = async (id, to, pack) => { if (to) { await vnApi("show", { deckId: id, deck: pack }); shown.add(id); } else { await vnApi("hide", { decks: [id] }); shown.delete(id); } vnKeep({ decks: [...shown], h: { ...vnMem().h, [id]: pack ? vnHash(JSON.stringify(pack)) : "" } }); draw(); };
  // Ett tryck: visa eller dölj alla. En lek man gör efteråt är dold tills man visar den.
  const can = mine.filter(x => x.n), left = can.filter(x => !shown.has(x.d.id)), bar = el("div", "vn-all"), info = vnName("Kortlekar", null, !can.length ? "Du har inga kortlekar med kort än" : !shown.size ? "Ingen syns" : !left.length ? "Alla syns" : `${shown.size} av ${can.length + lost.length} syns`), sm = info.querySelector("small");
  const lock = on => { for (const x of see.querySelectorAll(".vn-all button, .vn-decks input")) x.disabled = on; };
  const showAll = async () => {
    lock(true); let k = 0, err = "";
    for (const { d, c } of left) { sm.textContent = `Visar ${k + 1} av ${left.length} …`; try { await flip(d.id, true, dlPack(d.id, c)); k++; } catch (e) { err = `”${d.name}”: ${e.message}`; if (e.status !== 413) break; } }
    toast(err ? `⚠ ${k} av ${left.length} visas. ${err}` : "Dina vänner ser alla dina kortlekar nu"); if (see.isConnected) again();
  };
  const hideAll = async () => {
    lock(true); const ids = [...shown];
    try { await vnApi("hide", { decks: ids }); vnKeep({ decks: [], h: {} }); toast("Dina vänner ser inga kortlekar nu"); if (see.isConnected) again(); } catch (e) { toast("⚠ " + e.message); lock(false); }
  };
  bar.append(info); if (left.length) bar.append(ktBtn("Visa alla", "go", showAll)); if (shown.size) bar.append(ktBtn("Dölj alla", "", hideAll)); see.append(bar);
  if (!mine.length && !lost.length) dt.append(el("p", "", "Du har inga kortlekar än. Du gör dem under Alla mina kort."));
  for (const c of configs) {
    const ds = mine.filter(x => x.c.id === c.id); if (!ds.length) continue;
    dt.append(el("p", "vn-sub", c.name));
    for (const { d, n } of ds) dt.append(vnSwitch(d.name, n ? (n === 1 ? "1 kort" : n + " kort") : "Inga kort än", shown.has(d.id), to => flip(d.id, to, to ? dlPack(d.id, c) : null)));
  }
  if (lost.length) { dt.append(el("p", "vn-sub", "Finns inte på den här enheten")); for (const d of lost) dt.append(vnSwitch(d.name, `${d.n} kort · ${d.cfg}`, true, async to => { if (to) throw new Error("Leken finns inte här, så den går inte att visa."); await flip(d.deck, false); })); }
  dt.append(el("p", "vn-tip", "Vänner kan ta en kopia. Dina framsteg följer aldrig med. Ändrar du leken får de som hämtar den efteråt den nya versionen.")); see.append(dt); out.push(see);
  if (r.blocked.length) {
    const bl = el("details", "kt-info"); bl.append(el("summary", "", `Blockerade (${r.blocked.length})`));
    for (const b of r.blocked) { const row = el("div", "vn-row"); row.append(vnName(b.name, null), ktBtn("Ta bort blockeringen", "", act(() => vnApi("unblock", { id: b.id }), `${b.name} är inte blockerad längre`))); bl.append(row); }
    out.push(ktBox("", bl));
  }
  wait.replaceWith(...out); if (keepY) view.scrollTop = keepY;
}
const vnSaid = r => (r.state === "vän" ? `Du och ${r.name} är vänner nu` : r.state === "redan" ? `Du och ${r.name} är redan vänner` : `Förfrågan är skickad till ${r.name}`);
async function vnAdd(again) {
  const r = await ktAsk({ title: "Lägg till en vän", icon: "👋", text: "Skriv namnet din vän loggar in med. Din vän måste godkänna dig.", ok: "Skicka", fields: [ktInput("Användarnamn", { name: "name", max: 40 })], run: v => vnApi("add", { name: v.name }) });
  if (r?.name) { toast(vnSaid(r)); again(); }
}
async function vnCopy(e) {
  const b = e.currentTarget; b.disabled = true;
  try { const { inv } = await vnApi("link"), url = location.origin + location.pathname.replace(/index\.html$/, "") + "#van=" + inv; await ktCopy(`Bli min vän i Studiverse, ${ktMe().name} här: ${url}`); toast("Länken är kopierad. Skicka den till en vän som redan har ett konto."); }
  catch (x) { toast("⚠ " + x.message); }
  b.disabled = false;
}

// ---------- En vän ----------
async function showFriend(f, back) {
  titleEl.textContent = f.name;
  render("tpl-konto", "friend");
  goBack = () => showFriends(back); reopen = () => showFriend(f, back);
  const v = view.querySelector(".kt"), head = el("div", "kt-box vn-head"), box = ktBox("Kortlekar", el("p", "muted", "Hämtar …")); v.classList.add("vn");
  head.append(vnAvatar(f.look), vnName(f.name, f.badge, f.sec === null ? "Visar inte sin tid" : `${vnTime(f.sec)} i dag`));
  const gone = async (act, title, text, ok) => { if (!await confirmDialog({ title, text, icon: "👋", danger: true, ok })) return; try { await vnApi(act, { id: f.id }); showFriends(back); } catch (e) { toast("⚠ " + e.message); } };
  v.append(head, box, ktRowOf(ktBtn("Ta bort vän", "", () => gone("drop", `Ta bort ${f.name}?`, "Ni slutar se varandra i listan. Kortlekar ni redan har hämtat finns kvar.", "Ta bort")),
    ktBtn("Blockera", "bad", () => gone("block", `Blockera ${f.name}?`, "Ni är inte vänner längre, och personen kan inte skicka någon ny förfrågan. Personen får inte veta det.", "Blockera"))));
  let r; try { r = await vnApi("view", { id: f.id }); } catch (e) { if (box.isConnected) box.replaceChildren(el("h3", "", "Kortlekar"), el("p", "muted", "⚠ " + e.message)); return; }
  if (!box.isConnected) return;
  box.replaceChildren(el("h3", "", "Kortlekar"));
  if (!r.decks.length) { box.append(el("p", "muted", `${f.name} visar inga kortlekar just nu.`)); return; }
  for (const cfgName of [...new Set(r.decks.map(d => d.cfg))]) {
    box.append(el("p", "vn-sub", cfgName));
    for (const d of r.decks.filter(x => x.cfg === cfgName)) {
      box.append(vnDeckRow(d.look, d.name, `${vnCards(d.n)}${d.look.subs ? ` · ${vnSubs(d.look.subs)}` : ""}`, () => showFriendDeck(f, d, back)));
    }
  }
}
const vnCards = n => (n === 1 ? "1 kort" : n + " kort"), vnSubs = n => (n === 1 ? "1 underkortlek" : n + " underkortlekar");
function vnDeckIcon(look) {
  const ic = klPaint(el("span", "vn-ic"), /^#[0-9a-f]{6}$/i.test(look.color) ? look.color : KL_COLORS[0]);
  ic.append(klIconEl(KL_SVG[look.icon] || KL_EMOJI[look.icon] ? look.icon : "book")); return ic;
}
function vnDeckRow(look, name, small, fn) { const row = el("button", "vn-row"); row.type = "button"; row.onclick = fn; row.append(vnDeckIcon(look), vnName(name, null, small), el("span", "vn-go", "›")); return row; }
// Orden i en lek, 100 i taget
function vnWords(title, cards) {
  const box = ktBox(title), ul = el("ul", "vn-words"); let at = 0; box.append(ul);
  const more = ktBtn("Visa fler", "", () => add()), add = () => {
    for (const c of cards.slice(at, at + 100)) { const li = el("li"); li.append(el("b", "", c.sv || "—"), el("span", "", c.es || "—")); ul.append(li); }
    at += 100; if (at < cards.length) { more.textContent = `Visa fler (${cards.length - at} kvar)`; if (!more.isConnected) box.append(more); } else more.remove();
  };
  if (cards.length) add(); else box.append(el("p", "muted", "Här finns inga kort.")); return box;
}
// ---------- En väns kortlek: underkortlekar först, annars orden direkt. Inget hamnar hos en själv förrän man hämtar en kopia. ----------
async function showFriendDeck(f, d, back, pack = null, sub = 0) {   // sub = 0: hela leken, 1 och uppåt: en underkortlek
  const top = () => showFriendDeck(f, d, back, pack), s = pack && sub ? pack.subs[sub - 1] : null;
  titleEl.textContent = s ? s.name : d.name;
  render("tpl-konto", "frienddeck");
  goBack = sub ? top : () => showFriend(f, back); reopen = () => showFriendDeck(f, d, back, pack, sub);
  const v = view.querySelector(".kt"); v.classList.add("vn");
  if (!pack) {
    const wait = ktBox("", el("p", "muted", "Hämtar …")); v.append(wait);
    try { pack = (await vnApi("deck", { id: f.id, deckId: d.deck })).deck; } catch (e) { if (wait.isConnected) wait.replaceChildren(el("p", "muted", "⚠ " + e.message)); return; }
    if (!wait.isConnected) return; wait.remove();
  }
  const part = i => pack.cards.filter(c => (c.k || 0) === i), head = el("div", "kt-box vn-head"), take = s ? { ...pack, ...s, subs: [], cards: part(sub).map(({ sv, es }) => ({ sv, es })) } : pack;
  head.append(vnDeckIcon(s || pack), vnName(take.name, null, s ? `${vnCards(take.cards.length)} · i ${pack.name}` : `${vnCards(take.cards.length)}${pack.subs.length ? ` · ${vnSubs(pack.subs.length)}` : ""} · från ${f.name}`));
  v.append(head);
  if (take.cards.length) v.append(ktBtn(s ? "Hämta bara den här underkortleken" : pack.subs.length ? "Hämta kopia av hela kortleken" : "Hämta kopia", "go wide", () => dlPreview(take)));
  if (s || !pack.subs.length) { v.append(vnWords("Orden", take.cards)); return; }
  const box = ktBox("Underkortlekar"), own = part(0); pack.subs.forEach((x, i) => box.append(vnDeckRow(x, x.name, vnCards(part(i + 1).length), () => showFriendDeck(f, d, back, pack, i + 1)))); v.append(box);
  if (own.length) v.append(vnWords("Ord utan underkortlek", own));
}

// ---------- Start ----------
(function vnStart() {
  for (const n of ["friends", "friend", "frienddeck"]) { KIND_KEEP_VIEWS.add(n); if (typeof MASCOT_CALM !== "undefined") MASCOT_CALM.add(n); if (typeof LG_CALM !== "undefined") LG_CALM.add(n); }
  const d0 = saveKlDecks, c0 = saveKlCards; saveKlDecks = function (d) { d0(d); vnTouch(); }; saveKlCards = function (c) { c0(c); vnTouch(); };
  // En vänlänk: koden sparas tills man är inloggad
  const m = /[#&]van=([A-Za-z0-9-]{6,20})/.exec(location.hash);
  if (m) { try { sessionStorage.setItem("vn.inv", m[1]); } catch { /* spelar ingen roll */ } history.replaceState(null, "", location.pathname + location.search); }
  let tries = 0;
  const open = setInterval(async () => {
    let inv = ""; try { inv = sessionStorage.getItem("vn.inv") || ""; } catch { /* spelar ingen roll */ }
    if (!inv || ++tries > 600) return clearInterval(open);
    if (!ktMe() || document.body.classList.contains("login-mode") || currentView !== "home" || document.querySelector(".mpop-bg, .cdlg-bg, .ob-bg, .chest-bg")) return;
    clearInterval(open); sessionStorage.removeItem("vn.inv");
    try { toast(vnSaid(await vnApi("add", { inv }))); showFriends(showHome); } catch (e) { toast("⚠ " + e.message); }
  }, 1000);
  // Startsidan ritades innan den här filen fanns: rita om knappen, så att den heter "Vänner och liga" direkt
  if (currentView === "home" && typeof lgHome === "function") try { lgHome(); } catch (e) { console.warn(e); }
  setTimeout(async () => { await vnTick(true); vnPush(); }, 7000);
  setInterval(() => { if (!document.hidden) vnTick(); }, 120000);
  document.addEventListener("visibilitychange", () => { if (document.hidden) vnTick(); });
})();
