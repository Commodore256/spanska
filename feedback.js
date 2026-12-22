"use strict";
// =====================================================================
//  💬 Feedback: alla kan skriva ett problem eller en idé, ägaren läser, svarar och bockar av
// =====================================================================
// Servern (feedbackModes i worker.js) avgör vem som ser vad: ägaren allt, alla andra bara sina egna.
// =====================================================================
const FB_KIND = { problem: "Problem", ide: "Idé" };
const FB_DRAFT = { kind: "problem", text: "" };   // det man har skrivit finns kvar om man går till en annan sida
let fbUnread = 0, fbLast = "", fbErr = "", fbDone = false;
function fbView(name) { if (!["settings", "konto", "admin", "feedback", "login"].includes(name)) fbLast = name; }
window.addEventListener("error", e => { if (e.message) fbErr = String(e.message).slice(0, 140); });
window.addEventListener("unhandledrejection", e => { fbErr = String(e.reason?.message || e.reason || "").slice(0, 140); });

// Siffran på ⚙ och på raden i Inställningar
function fbBadge(n = fbUnread) {
  fbUnread = ktMe() ? n : 0;
  const gear = document.getElementById("btnSettings"), row = document.getElementById("fbCount"), t = fbUnread > 9 ? "9+" : String(fbUnread);
  if (gear) { if (fbUnread) gear.dataset.n = t; else delete gear.dataset.n; gear.setAttribute("aria-label", fbUnread ? `Inställningar, ${fbUnread} nya meddelanden` : "Inställningar"); }
  if (row) { row.textContent = t; row.classList.toggle("hidden", !fbUnread); }
}
// Sådant som gör det lättare att hitta felet. Visas alltid för den som skriver.
function fbInfo() {
  const ua = navigator.userAgent, os = /Android/.test(ua) ? "Android" : /CrOS/.test(ua) ? "Chromebook" : /iPhone|iPad/.test(ua) ? "iPhone/iPad" : /Windows/.test(ua) ? "Windows" : /Mac/.test(ua) ? "Mac" : "Annan enhet";
  const web = /Edg\//.test(ua) ? "Edge" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "";
  return [`version ${typeof APP_VERSION !== "undefined" ? APP_VERSION : "?"}`, [os, web].filter(Boolean).join(" "), `${innerWidth}×${innerHeight}`, fbLast && "senaste sida: " + fbLast, fbErr && "senaste fel: " + fbErr].filter(Boolean).join(" · ");
}
async function fbApi(act, more = {}) {
  try { return await ktApi({ mode: "feedback", act, ...more }); }
  catch (e) { throw e.status === 400 && e.code !== "fb" ? new Error("Servern är inte uppdaterad för feedback än. Försök igen senare.") : e; }
}

function showFeedback() {
  if (!ktMe()) return showSettings();
  titleEl.textContent = "Feedback";
  render("tpl-feedback", "feedback");
  goBack = showSettings; reopen = showFeedback;
  const v = view.querySelector(".kt"), list = el("section", "kt-box"), form = fbForm(() => fbDraw(list));
  list.append(el("p", "muted", "Hämtar …"));
  if (ktAdmin()) v.append(list, form); else v.append(form, list);
  fbDraw(list);
}
function fbForm(sent) {
  const box = ktBox(ktAdmin() ? "Skriv en egen anteckning" : "Skriv till den som sköter appen");
  const l = el("label", "fb-l"), ta = el("textarea", "fb-ta"), n = el("small", "muted"), info = el("p", "muted small"), go = ktBtn("Skicka", "go wide", async () => {
    if (ta.value.trim().length < 3) { toast("Skriv vad som hände först"); ta.focus(); return; }
    go.disabled = true; go.textContent = "Skickar …";
    try {
      await fbApi("send", { kind: FB_DRAFT.kind, text: ta.value, info: fbInfo() });
      FB_DRAFT.text = ta.value = ""; count(); toast("✅ Tack! Meddelandet är skickat"); sent();
    } catch (e) { toast("⚠ " + e.message); }
    go.disabled = false; go.textContent = "Skicka";
  });
  const hint = () => { ta.placeholder = FB_DRAFT.kind === "ide" ? "Vad skulle göra appen bättre?" : "Vad gjorde du, vad hände, och vad borde ha hänt?"; };
  const count = () => { FB_DRAFT.text = ta.value; n.textContent = ta.value.length > 1500 ? `${ta.value.length} av 2000 tecken` : ""; };
  ta.maxLength = 2000; ta.rows = 5; ta.value = FB_DRAFT.text; ta.oninput = count; hint(); count();
  l.append(el("span", "kt-l", "Meddelande"), ta, n);
  info.textContent = "Skickas med: " + fbInfo();
  box.append(ktSeg([["problem", "Problem"], ["ide", "Idé"]], FB_DRAFT.kind, id => { FB_DRAFT.kind = id; hint(); }), l, info, go);
  return box;
}
function fbText(m) { return `[${FB_KIND[m.kind]}] ${m.name || "Borttaget konto"}, ${ktAgo(m.at)}\n${m.text}${m.info ? "\n(" + m.info + ")" : ""}`; }
async function fbDraw(box) {
  let d;
  try { d = await fbApi("list"); if (!Array.isArray(d.items)) throw new Error("Servern är inte uppdaterad för feedback än. Försök igen senare."); }
  catch (e) { if (document.contains(box)) box.replaceChildren(el("h3", "", "Meddelanden"), el("p", "muted", "⚠ " + e.message), ktRowOf(ktBtn("Försök igen", "go", () => fbDraw(box)))); return; }
  if (!document.contains(box)) return;
  const boss = d.all, open = d.items.filter(m => !m.done), done = d.items.filter(m => m.done), items = boss ? (fbDone ? done : open) : d.items;
  fbBadge(0);
  box.replaceChildren(el("h3", "", boss ? "Allas meddelanden" : "Dina meddelanden"));
  if (boss) {
    box.append(ktSeg([["open", `Öppna (${open.length})`], ["fixed", `Fixade (${done.length})`]], fbDone ? "fixed" : "open", id => { fbDone = id === "fixed"; fbDraw(box); }));
    if (!fbDone && open.length) box.append(ktBtn("Kopiera alla öppna till Claude", "wide", async e => { const b = e.currentTarget; await ktCopy("Feedback från användare i appen:\n\n" + open.map(fbText).join("\n\n")); b.textContent = "✓ Kopierat"; }));
  }
  if (!items.length) { box.append(el("p", "muted", !boss ? "Du har inte skrivit något än." : fbDone ? "Inget är markerat som fixat än." : "Inga öppna meddelanden just nu.")); return; }
  const act = (fn, msg) => async () => { try { await fn(); if (msg) toast(msg); fbDraw(box); } catch (e) { toast("⚠ " + e.message); } };
  for (const m of items) {
    const c = el("article", "fb-m"), h = el("div", "fb-h"), row = ktRowOf();
    h.append(el("span", "fb-k " + m.kind, FB_KIND[m.kind]), ...(boss ? [el("b", "", m.name || "Borttaget konto")] : []), el("small", "muted", ktAgo(m.at)));
    if (boss ? !m.seen : !m.rseen) h.append(el("span", "fb-new", "Nytt"));
    if (!boss) h.append(el("span", "fb-s" + (m.done ? " ok" : ""), m.done ? "✓ Fixat" : m.seen ? "Läst" : "Skickat"));
    c.append(h, el("p", "fb-t", m.text));
    if (boss && m.info) c.append(el("small", "muted fb-i", m.info));
    if (m.reply) { const r = el("div", "fb-r"); r.append(el("b", "", boss ? "Ditt svar" : "Svar"), el("p", "fb-t", m.reply)); c.append(r); }
    if (boss) {
      if (!m.mine) row.append(ktBtn(m.reply ? "Ändra svar" : "Svara", "go", () => fbReply(m, box)));
      row.append(ktBtn(m.done ? "Öppna igen" : "Markera som fixat", "", act(() => fbApi("done", { id: m.id, done: !m.done }), m.done ? "Öppet igen" : "✓ Markerat som fixat")),
        ktBtn("Kopiera", "", async e => { const b = e.currentTarget; await ktCopy(fbText(m)); b.textContent = "✓ Kopierat"; }));
    }
    row.append(ktBtn("Ta bort", "bad", async () => {
      if (await confirmDialog({ title: "Ta bort meddelandet?", icon: "🗑️", danger: true, ok: "Ta bort", text: boss && !m.mine ? "Det försvinner även för den som skrev det." : "Det försvinner även för den som sköter appen." })) act(() => fbApi("del", { id: m.id }), "Borttaget")();
    }));
    c.append(row); box.append(c);
  }
}
async function fbReply(m, box) {
  const l = el("label", "fb-l"), ta = el("textarea", "fb-ta"); ta.rows = 4; ta.maxLength = 2000; ta.value = m.reply || "";
  l.append(el("span", "kt-l", "Ditt svar"), ta); setTimeout(() => ta.focus(), 120);
  if (await ktAsk({ title: "Svara " + (m.name || ""), icon: "💬", ok: "Skicka", extra: l, run: async () => { if (!ta.value.trim() && !m.reply) throw new Error("Skriv ett svar först."); return fbApi("reply", { id: m.id, text: ta.value }); } })) { toast("Svaret är skickat"); fbDraw(box); }
}
