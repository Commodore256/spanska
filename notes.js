// =====================================================================
//  Notes: en bubbla ovanför AI-bubblan med ett eget dokument för varje
//  konfig, kortlek och underkortlek. Följer med där du är i appen.
//  Varje dokument har flikar (som i Google Docs) som går att döpa om.
// =====================================================================
// Sparas i lsKey("notes") = { cfg: Dok, <kortleks-id>: Dok } och synkas med kontot.
// Dok = { tabs: [{ id, name, emoji, html, at, o }], active, at }. o = ordningen (så att den synkas rätt).
// Äldre dokument ({ html }) blir automatiskt en flik.

function notesAll() { const a = load(lsKey("notes"), {}); return a && typeof a === "object" && !Array.isArray(a) ? a : {}; }
function notesNewId() { return "t" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
function notesDoc(scope, all = notesAll()) {
  const raw = all[scope];
  if (raw && Array.isArray(raw.tabs)) {
    const tabs = raw.tabs.filter(t => t && t.id).map((t, i) => ({ id: t.id, name: t.name || "Flik", emoji: t.emoji || "", html: t.html || "", at: t.at || 0, o: typeof t.o === "number" ? t.o : i }));
    if (tabs.length) {
      tabs.sort((a, b) => a.o - b.o);
      return { tabs, active: tabs.some(t => t.id === raw.active) ? raw.active : tabs[0].id, stored: true };
    }
  }
  return { tabs: [{ id: "t1", name: "Anteckningar", emoji: "", html: raw?.html || "", at: raw?.at || 0, o: 0 }], active: "t1", stored: !!raw };
}
// Ändrar dokumentet utifrån det som är sparat just nu (så att ändringar från andra enheter inte skrivs över)
function notesMutate(scope, fn) {
  const all = notesAll(), doc = notesDoc(scope, all);
  if (fn(doc) === false) return doc;
  doc.tabs.forEach((t, i) => { t.o = i; });
  all[scope] = { tabs: doc.tabs.map(({ id, name, emoji, html, at, o }) => ({ id, name, emoji, html, at, o })), active: doc.active, at: Date.now() };
  save(lsKey("notes"), all);
  return doc;
}
const notesIsEmpty = html => !String(html || "").replace(/<[^>]*>|&nbsp;|\s/g, "");
function notesHasText(scope) { return notesDoc(scope).tabs.some(t => !notesIsEmpty(t.html)); }

// Bara enkel formatering får finnas kvar (även när man klistrar in från en webbsida eller Word)
const NOTES_TAGS = new Set(["B", "STRONG", "I", "EM", "U", "P", "DIV", "BR", "UL", "OL", "LI", "H2", "H3", "MARK", "BLOCKQUOTE"]);
function notesClean(html) {
  const tpl = document.createElement("template");
  tpl.innerHTML = html || "";
  const walk = node => {
    for (const ch of [...node.childNodes]) {
      if (ch.nodeType === 3) continue;
      if (ch.nodeType !== 1 || /^(SCRIPT|STYLE|TITLE|META|LINK|IFRAME|OBJECT|SVG|IMG|VIDEO|AUDIO|TEMPLATE|NOSCRIPT)$/i.test(ch.tagName)) { ch.remove(); continue; }
      walk(ch);
      let tag = ch.tagName;
      // Färgmarkering från webbläsaren (span med bakgrundsfärg) blir <mark>
      if ((tag === "SPAN" || tag === "FONT") && /background/i.test(ch.getAttribute("style") || "")) {
        const m = document.createElement("mark"); m.append(...ch.childNodes); ch.replaceWith(m); continue;
      }
      if (tag === "H1") tag = "H2";
      if (/^H[4-6]$/.test(tag)) tag = "H3";
      if (!NOTES_TAGS.has(tag)) { ch.replaceWith(...ch.childNodes); continue; }
      if (tag !== ch.tagName) { const n = document.createElement(tag); n.append(...ch.childNodes); ch.replaceWith(n); continue; }
      for (const a of [...ch.attributes]) ch.removeAttribute(a.name);
    }
  };
  walk(tpl.content);
  return tpl.innerHTML;
}

// Vilken kortlek är du i just nu? Sätts när du öppnar en kortlek och följer med när du övar på den.
let notesDeck = null;
const NOTES_DECK_VIEWS = new Set(["kl-deck", "kl-edit", "deck", "practice", "cards", "mc", "write", "listen", "speak", "memory", "hard", "done",
  "import", "swipe", "swipe-done", "settings", "smart", "smart-play", "smart-done"]);
(function trackDeck() {
  const sk = showKortlek, se = showKlEdit;
  showKortlek = function (id, ...rest) { notesDeck = id; return sk(id, ...rest); };
  showKlEdit = function (id, parentId, ...rest) { notesDeck = id || parentId || null; return se(id, parentId, ...rest); };
})();
function notesScope() {
  const d = notesDeck && typeof klDeck === "function" ? klDeck(notesDeck) : null;
  return d ? { id: d.id, deck: d, name: d.name, color: d.color, what: d.parent ? "Underkortlek" : "Kortlek" }
           : { id: "cfg", deck: null, name: cfg().name, color: cfgColor(cfg()), what: "Konfig" };
}

const NOTES_EMOJI = ["📝", "📚", "💡", "⭐", "🎯", "📌", "✏️", "🧠", "📅", "🔖", "❓", "✅", "🌍", "💰", "📈", "🏛️", "🔬", "🗣️", "🎨", "🎵", "⚽", "🔥", "💬", "📖"];

const notesUI = (function () {
  const ICON = `<svg viewBox="0 0 24 24"><path d="M6 3h9l4 4v14H6z M15 3v4h4 M9 11h7 M9 14.5h7 M9 18h4"/></svg>`;
  const fab = el("button", "notes-fab");
  fab.type = "button";
  fab.title = "Notes – anteckningar för där du är just nu";
  fab.setAttribute("aria-label", "Öppna anteckningar");
  fab.innerHTML = `<span class="notes-fab-bubble">${ICON}</span><span class="notes-fab-dot"></span>`;

  const panel = el("div", "notes-panel");
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-label", "Anteckningar");
  panel.innerHTML = `
    <div class="notes-head">
      <span class="chat-head-blob b1"></span><span class="chat-head-blob b2"></span>
      <span class="notes-avatar">${ICON}</span>
      <div class="chat-head-text"><b class="notes-name"></b><small class="chat-sub notes-sub"></small></div>
      <button class="chat-hbtn notes-big" type="button" title="Större / mindre" aria-label="Ändra storlek">
        <svg viewBox="0 0 24 24"><path d="M14 4h6v6 M20 4l-7 7 M10 20H4v-6 M4 20l7-7"/></svg></button>
      <button class="chat-hbtn chat-close notes-close" type="button" title="Stäng" aria-label="Stäng anteckningarna">
        <svg viewBox="0 0 24 24"><path d="M6 6l12 12 M18 6L6 18"/></svg></button>
    </div>
    <div class="nt-tabs">
      <small class="nt-tabs-h">FLIKAR</small>
      <div class="nt-tablist" role="tablist" aria-label="Flikar i dokumentet"></div>
      <button class="nt-tab-add" type="button" title="Lägg till en flik" aria-label="Lägg till en flik"><span>＋</span><span class="nt-add-tx">Ny flik</span></button>
    </div>
    <div class="nt-tools" role="toolbar" aria-label="Formatering"></div>
    <div class="nt-wrap">
      <div class="nt-editor" contenteditable="true" spellcheck="true" role="textbox" aria-multiline="true"
        data-placeholder="Skriv dina anteckningar här… Markera text så kan AI:n föreslå kort."></div>
      <button class="nt-pop hidden" type="button">✨ Föreslå kort av markeringen</button>
    </div>
    <div class="nt-foot">
      <button class="nt-suggest" type="button">✨ Föreslå kort</button>
      <span class="nt-count"></span><span class="nt-status ok">✓ Sparat</span>
    </div>`;
  document.body.append(panel, fab);

  let ed = panel.querySelector(".nt-editor");
  const wrap = panel.querySelector(".nt-wrap"), stat = panel.querySelector(".nt-status"), count = panel.querySelector(".nt-count");
  const bar = panel.querySelector(".nt-tools"), pop = panel.querySelector(".nt-pop"), tablist = panel.querySelector(".nt-tablist");
  let open = false, scope = null, storeKey = null, saveT = null, tabId = null, menu = null;
  panel.addEventListener("keydown", e => e.stopPropagation());

  // ---------- Spara ----------
  function saveNow() {
    clearTimeout(saveT);
    if (!scope || !tabId || storeKey !== lsKey("notes") + "|" + scope.id) return;
    const html = notesClean(ed.innerHTML), id = tabId;
    notesMutate(scope.id, doc => {
      let t = doc.tabs.find(x => x.id === id);
      if (!t) { if (notesIsEmpty(html)) return false; t = { id, name: tabName(id) || "Flik", emoji: "", html: "", at: 0 }; doc.tabs.push(t); }
      if (t.html === html) return false;
      if (!doc.stored && doc.tabs.length === 1 && notesIsEmpty(html)) return false;   // spara inte tomma dokument
      t.html = html; t.at = Date.now();
    });
    stat.textContent = "✓ Sparat"; stat.classList.add("ok");
    drawDot();
  }
  const tabName = id => notesDoc(scope.id).tabs.find(t => t.id === id)?.name;
  function updateCount() {
    const words = (ed.innerText.trim().match(/\S+/g) || []).length;
    count.textContent = words ? `${words} ord` : "";
    ed.classList.toggle("empty", !ed.innerText.trim());
  }

  // ---------- Editorn (byts ut när du byter flik, så att Ångra inte hoppar mellan flikarna) ----------
  function loadEditor(html) {
    const fresh = ed.cloneNode(false);
    fresh.innerHTML = notesClean(html);
    ed.replaceWith(fresh);
    ed = fresh;
    wrap.scrollTop = 0;
    pop.classList.add("hidden");
    updateCount();
  }
  wrap.addEventListener("input", e => {
    if (e.target !== ed) return;
    stat.textContent = "Sparar…"; stat.classList.remove("ok");
    clearTimeout(saveT); saveT = setTimeout(saveNow, 600);
    updateCount();
  });
  wrap.addEventListener("focusout", e => { if (e.target === ed) saveNow(); });
  addEventListener("pagehide", saveNow);
  wrap.addEventListener("paste", e => {
    if (e.target !== ed && !ed.contains(e.target)) return;
    const html = e.clipboardData?.getData("text/html"), text = e.clipboardData?.getData("text/plain");
    if (!html && !text) return;
    e.preventDefault();
    if (html) document.execCommand("insertHTML", false, notesClean(html));
    // Text från AI:n med **fetstil** blir riktig fetstil (inga stjärnor)
    else if (/\*\*[^*]+\*\*|^\s*[-*•]\s/m.test(text) && typeof chatMarkdown === "function") document.execCommand("insertHTML", false, notesClean(chatMarkdown(text)));
    else document.execCommand("insertText", false, text);
  });

  // ---------- Flikarna ----------
  function drawTabs(animateId) {
    const doc = notesDoc(scope.id);
    if (!doc.tabs.some(t => t.id === tabId)) tabId = doc.active;
    tablist.innerHTML = "";
    doc.tabs.forEach((t, i) => {
      const tab = el("div", "nt-tab" + (t.id === tabId ? " on" : "") + (t.id === animateId ? " new" : ""));
      tab.setAttribute("role", "tab"); tab.setAttribute("aria-selected", t.id === tabId); tab.tabIndex = 0;
      tab.dataset.id = t.id; tab.draggable = true; tab.title = t.name + (notesIsEmpty(t.html) ? " (tom)" : "") + " – dubbelklicka för att byta namn";
      tab.style.setProperty("--i", i);
      if (t.emoji) tab.append(el("span", "nt-tab-emoji", t.emoji));
      tab.append(el("span", "nt-tab-name", t.name));
      const more = el("button", "nt-tab-more", "⋮"); more.type = "button"; more.title = "Byt namn, ikon, flytta eller ta bort";
      more.setAttribute("aria-label", `Alternativ för ${t.name}`);
      more.onclick = e => { e.stopPropagation(); openMenu(t.id, more); };
      tab.append(more);
      tab.onclick = () => switchTab(t.id);
      tab.ondblclick = e => { e.preventDefault(); rename(t.id); };
      tab.onkeydown = e => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); switchTab(t.id); }
        if (e.key === "F2") { e.preventDefault(); rename(t.id); }
        if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); tab.nextElementSibling?.focus(); }
        if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); tab.previousElementSibling?.focus(); }
      };
      // Håll inne fingret för att få menyn (mobil)
      let lp = null, sx = 0, sy = 0;
      tab.addEventListener("pointerdown", e => {
        if (e.pointerType === "mouse") return;
        sx = e.clientX; sy = e.clientY;
        lp = setTimeout(() => { lp = null; openMenu(t.id, tab); navigator.vibrate?.(15); }, 550);
      });
      ["pointerup", "pointercancel", "pointerleave", "pointermove"].forEach(ev => tab.addEventListener(ev, e => {
        if (!lp) return;
        if (ev === "pointermove" && Math.hypot(e.clientX - sx, e.clientY - sy) < 8) return;
        clearTimeout(lp); lp = null;
      }));
      tab.addEventListener("contextmenu", e => { e.preventDefault(); openMenu(t.id, tab); });
      // Dra och släpp för att ändra ordning (dator)
      tab.addEventListener("dragstart", e => { e.dataTransfer.setData("text/nt-tab", t.id); e.dataTransfer.effectAllowed = "move"; tab.classList.add("drag"); });
      tab.addEventListener("dragend", () => { tab.classList.remove("drag"); tablist.querySelectorAll(".drop-before, .drop-after").forEach(x => x.classList.remove("drop-before", "drop-after")); });
      tab.addEventListener("dragover", e => {
        if (!e.dataTransfer.types.includes("text/nt-tab")) return;
        e.preventDefault();
        const r = tab.getBoundingClientRect(), vertical = panel.classList.contains("side");
        const after = vertical ? e.clientY > r.top + r.height / 2 : e.clientX > r.left + r.width / 2;
        tablist.querySelectorAll(".drop-before, .drop-after").forEach(x => x.classList.remove("drop-before", "drop-after"));
        tab.classList.add(after ? "drop-after" : "drop-before");
      });
      tab.addEventListener("drop", e => {
        const from = e.dataTransfer.getData("text/nt-tab");
        if (!from || from === t.id) return;
        e.preventDefault();
        const after = tab.classList.contains("drop-after");
        moveTab(from, t.id, after);
      });
      tablist.append(tab);
    });
    tablist.querySelector(".nt-tab.on")?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }
  function switchTab(id, focus = true) {
    if (id === tabId) return;
    saveNow();
    tabId = id;
    const doc = notesMutate(scope.id, d => { if (!d.stored && d.tabs.length === 1) return false; d.active = id; });
    loadEditor(doc.tabs.find(t => t.id === id)?.html || "");
    drawTabs();
    if (focus && !matchMedia("(pointer: coarse)").matches) ed.focus();
  }
  function addTab() {
    saveNow();
    const doc = notesDoc(scope.id), names = new Set(doc.tabs.map(t => t.name));
    let n = doc.tabs.length + 1;
    while (names.has("Flik " + n)) n++;
    const id = notesNewId();
    notesMutate(scope.id, d => {
      // Första gången: spara även den första fliken, så att den inte försvinner
      d.tabs.push({ id, name: "Flik " + n, emoji: "", html: "", at: Date.now() });
      d.active = id;
    });
    tabId = id;
    loadEditor("");
    drawTabs(id);
    rename(id, true);
  }
  // Byt namn direkt i fliken
  function rename(id, isNew = false) {
    closeMenu();
    const tab = tablist.querySelector(`.nt-tab[data-id="${CSS.escape(id)}"]`);
    if (!tab) return;
    const nameEl = tab.querySelector(".nt-tab-name"), old = nameEl.textContent;
    const inp = el("input", "nt-tab-input");
    inp.value = old; inp.maxLength = 40; inp.setAttribute("aria-label", "Flikens namn");
    inp.style.width = Math.max(70, Math.min(170, old.length * 9 + 24)) + "px";
    nameEl.replaceWith(inp);
    tab.draggable = false;
    inp.focus(); inp.select();
    let done = false;
    const finish = ok => {
      if (done) return; done = true;
      const v = inp.value.trim().slice(0, 40);
      if (ok && v && v !== old) notesMutate(scope.id, d => { const t = d.tabs.find(x => x.id === id); if (!t) return false; t.name = v; });
      drawTabs();
      if (isNew && !matchMedia("(pointer: coarse)").matches) ed.focus();
    };
    inp.onkeydown = e => {
      e.stopPropagation();
      if (e.key === "Enter") { e.preventDefault(); finish(true); }
      if (e.key === "Escape") { e.preventDefault(); finish(false); }
    };
    inp.onclick = e => e.stopPropagation();
    inp.ondblclick = e => e.stopPropagation();
    inp.onblur = () => finish(true);
    inp.oninput = () => { inp.style.width = Math.max(70, Math.min(170, inp.value.length * 9 + 24)) + "px"; };
  }
  function moveTab(from, to, after) {
    saveNow();
    notesMutate(scope.id, d => {
      const i = d.tabs.findIndex(t => t.id === from);
      if (i < 0) return false;
      const [t] = d.tabs.splice(i, 1);
      let j = d.tabs.findIndex(x => x.id === to);
      if (j < 0) j = d.tabs.length; else if (after) j++;
      d.tabs.splice(j, 0, t);
    });
    drawTabs();
  }
  function moveBy(id, delta) {
    const tabs = notesDoc(scope.id).tabs, i = tabs.findIndex(t => t.id === id), j = i + delta;
    if (i < 0 || j < 0 || j >= tabs.length) return;
    moveTab(id, tabs[j].id, delta > 0);
  }
  function duplicate(id) {
    saveNow();
    const nid = notesNewId();
    notesMutate(scope.id, d => {
      const i = d.tabs.findIndex(t => t.id === id);
      if (i < 0) return false;
      const t = d.tabs[i];
      d.tabs.splice(i + 1, 0, { id: nid, name: (t.name + " (kopia)").slice(0, 40), emoji: t.emoji, html: t.html, at: Date.now() });
      d.active = nid;
    });
    tabId = nid;
    loadEditor(notesDoc(scope.id).tabs.find(t => t.id === nid)?.html || "");
    drawTabs(nid);
    toast("⧉ Fliken är kopierad");
  }
  async function removeTab(id) {
    closeMenu();
    saveNow();
    const doc = notesDoc(scope.id), t = doc.tabs.find(x => x.id === id);
    if (!t || doc.tabs.length < 2) return;
    if (!notesIsEmpty(t.html)) {
      const yes = await confirmDialog({ title: `Ta bort fliken ”${t.name}”?`, icon: "🗑️", danger: true, ok: "Ta bort", cancel: "Behåll",
        text: "Texten i fliken försvinner. De andra flikarna påverkas inte. Det går inte att ångra." });
      if (!yes) return;
    }
    const i = doc.tabs.findIndex(x => x.id === id);
    const nextId = (doc.tabs[i + 1] || doc.tabs[i - 1]).id;
    notesMutate(scope.id, d => { d.tabs = d.tabs.filter(x => x.id !== id); if (d.active === id) d.active = nextId; });
    if (tabId === id) { tabId = nextId; loadEditor(notesDoc(scope.id).tabs.find(x => x.id === nextId)?.html || ""); }
    drawTabs();
    drawDot();
  }
  function setEmoji(id, emoji) {
    notesMutate(scope.id, d => { const t = d.tabs.find(x => x.id === id); if (!t) return false; t.emoji = emoji; });
    closeMenu(); drawTabs();
  }

  // ---------- Menyn för en flik ----------
  function closeMenu() { if (menu) { menu.remove(); menu = null; } }
  function openMenu(id, anchor) {
    closeMenu();
    const doc = notesDoc(scope.id), i = doc.tabs.findIndex(t => t.id === id), side = panel.classList.contains("side");
    menu = el("div", "nt-menu");
    menu.setAttribute("role", "menu");
    const item = (icon, text, fn, opt = {}) => {
      const b = el("button", opt.cls || ""); b.type = "button"; b.setAttribute("role", "menuitem");
      b.append(el("span", "nt-mi-ic", icon), el("span", "", text));
      b.disabled = !!opt.disabled;
      b.onclick = e => { e.stopPropagation(); fn(); };
      menu.append(b);
      return b;
    };
    item("✏️", "Byt namn", () => rename(id));
    const emo = item("😀", "Välj ikon", () => {
      if (menu.querySelector(".nt-emojis")) return;
      const grid = el("div", "nt-emojis");
      const none = el("button", "nt-emo-none", "Ingen"); none.type = "button"; none.onclick = e => { e.stopPropagation(); setEmoji(id, ""); };
      grid.append(none);
      for (const em of NOTES_EMOJI) { const b = el("button", "", em); b.type = "button"; b.onclick = e => { e.stopPropagation(); setEmoji(id, em); }; grid.append(b); }
      emo.after(grid);
      placeMenu(anchor);
    });
    item("⧉", "Duplicera", () => { closeMenu(); duplicate(id); });
    item(side ? "⬆" : "⬅", side ? "Flytta upp" : "Flytta åt vänster", () => { closeMenu(); moveBy(id, -1); }, { disabled: i <= 0 });
    item(side ? "⬇" : "➡", side ? "Flytta ner" : "Flytta åt höger", () => { closeMenu(); moveBy(id, 1); }, { disabled: i >= doc.tabs.length - 1 });
    item("🗑", doc.tabs.length < 2 ? "Ta bort (minst en flik)" : "Ta bort", () => removeTab(id), { cls: "danger", disabled: doc.tabs.length < 2 });
    panel.append(menu);
    placeMenu(anchor);
    menu.querySelector("button")?.focus();
    menu.onkeydown = e => { if (e.key === "Escape") { e.preventDefault(); closeMenu(); } };
  }
  function placeMenu(anchor) {
    if (!menu) return;
    const pr = panel.getBoundingClientRect(), ar = anchor.getBoundingClientRect();
    const w = menu.offsetWidth, h = menu.offsetHeight;
    let x = ar.left - pr.left, y = ar.bottom - pr.top + 6;
    if (panel.classList.contains("side")) { x = ar.right - pr.left - 30; y = ar.top - pr.top; }
    menu.style.left = Math.max(8, Math.min(pr.width - w - 8, x)) + "px";
    menu.style.top = Math.max(8, Math.min(pr.height - h - 8, y)) + "px";
  }
  document.addEventListener("pointerdown", e => { if (menu && !menu.contains(e.target)) closeMenu(); }, true);
  panel.querySelector(".nt-tab-add").onclick = addTab;

  // ---------- Byt dokument när du byter konfig/kortlek – det du skrev sparas först där det hör hemma ----------
  function bind(force) {
    const s = notesScope(), key = lsKey("notes") + "|" + s.id;
    if (!force && key === storeKey) return;
    if (storeKey) saveNow();
    closeMenu();
    scope = s; storeKey = key;
    const doc = notesDoc(s.id);
    tabId = doc.active;
    loadEditor(doc.tabs.find(t => t.id === tabId)?.html || "");
    drawTabs();
    panel.querySelector(".notes-name").textContent = s.name;
    panel.querySelector(".notes-sub").textContent = s.deck ? `${s.what} · bara här` : `Hela ${s.name} · varje kortlek har egna`;
    panel.querySelector(".nt-suggest").title = s.deck ? `Korten hamnar i Mina kort och i ${s.name}` : "Korten hamnar i Mina kort";
    if (typeof klPaint === "function") klPaint(panel, s.color);
  }
  function drawDot() {
    const s = notesScope();
    fab.classList.toggle("has", notesHasText(s.id));
    if (typeof klPaint === "function") klPaint(fab, s.color);
  }

  // ---------- Verktygsfältet ----------
  const cmd = (c, v = null) => { ed.focus(); document.execCommand(c, false, v); ed.dispatchEvent(new Event("input", { bubbles: true })); drawState(); };
  const tools = [
    ["bold", "B", "Fetstil (Ctrl+B)", () => cmd("bold")],
    ["italic", "I", "Kursiv (Ctrl+I)", () => cmd("italic")],
    ["underline", "U", "Understruken (Ctrl+U)", () => cmd("underline")],
    ["h", "Rubrik", "Rubrik", () => { const inH = document.queryCommandValue("formatBlock").toLowerCase() === "h3"; cmd("formatBlock", inH ? "div" : "h3"); }],
    ["mark", "Markera", "Överstrykningspenna – tryck igen på markerad text för att ta bort", () => toggleMark()],
    ["ul", "• Lista", "Punktlista", () => cmd("insertUnorderedList")],
    ["ol", "1. Lista", "Numrerad lista", () => cmd("insertOrderedList")],
    ["clear", "Rensa stil", "Ta bort formatering", () => { cmd("removeFormat"); cmd("formatBlock", "div"); }],
    ["undo", "↶", "Ångra", () => cmd("undo")],
    ["redo", "↷", "Gör om", () => cmd("redo")]
  ];
  // Överstrykning som av/på: markerad text får gul bakgrund – är den redan gul tas den bort. Textfärgen ändras aldrig.
  function toggleMark() {
    ed.focus();
    const sel = getSelection();
    if (!sel.rangeCount || sel.isCollapsed || !ed.contains(sel.anchorNode)) { toast("Markera texten först"); return; }
    const r = sel.getRangeAt(0);
    const markOf = n => (n.nodeType === 3 ? n.parentElement : n)?.closest?.("mark");
    const hits = [...ed.querySelectorAll("mark")].filter(m => r.intersectsNode(m));
    const unwrap = m => { const p = m.parentNode; while (m.firstChild) p.insertBefore(m.firstChild, m); p.removeChild(m); p.normalize(); };
    // Är all markerad text redan överstruken? Då tas överstrykningen bort.
    let allMarked = true;
    const tw = document.createTreeWalker(r.commonAncestorContainer.nodeType === 3 ? r.commonAncestorContainer.parentNode : r.commonAncestorContainer, NodeFilter.SHOW_TEXT);
    for (let n = tw.currentNode; n; n = tw.nextNode()) {
      if (n.nodeType !== 3 || !r.intersectsNode(n) || !n.nodeValue.trim()) continue;
      if (!markOf(n)) { allMarked = false; break; }
    }
    if (allMarked || markOf(r.startContainer)) {
      hits.forEach(unwrap);
    } else {
      // Varje textbit för sig – då behålls listor, stycken och rubriker även när markeringen går över flera punkter
      const root = r.commonAncestorContainer.nodeType === 3 ? r.commonAncestorContainer.parentNode : r.commonAncestorContainer;
      const tw2 = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      const parts = [];
      for (let n = tw2.currentNode.nodeType === 3 ? tw2.currentNode : tw2.nextNode(); n; n = tw2.nextNode()) if (r.intersectsNode(n) && !markOf(n)) parts.push(n);
      const sc = r.startContainer, so = r.startOffset, ec = r.endContainer, eo = r.endOffset;
      const made = [];
      for (let n of parts) {
        let a0 = n === sc ? so : 0, a1 = n === ec ? eo : n.nodeValue.length;
        if (a1 <= a0) continue;
        if (a1 < n.nodeValue.length) n.splitText(a1);
        if (a0 > 0) n = n.splitText(a0);
        if (!n.nodeValue.trim()) continue;
        const m = document.createElement("mark");
        n.parentNode.insertBefore(m, n); m.append(n); made.push(m);
      }
      if (made.length) { sel.removeAllRanges(); const nr = document.createRange(); nr.setStartBefore(made[0]); nr.setEndAfter(made[made.length - 1]); sel.addRange(nr); }
    }
    ed.dispatchEvent(new Event("input", { bubbles: true }));
  }
  for (const [id, label, title, fn] of tools) {
    const b = el("button", "nt-tool t-" + id, label); b.type = "button"; b.title = title;
    b.onmousedown = e => e.preventDefault();   // behåll markeringen i texten
    b.onclick = fn;
    bar.append(b);
  }
  function drawState() {
    for (const [id, q] of [["bold", "bold"], ["italic", "italic"], ["underline", "underline"], ["ul", "insertUnorderedList"], ["ol", "insertOrderedList"]])
      bar.querySelector(".t-" + id)?.classList.toggle("on", document.queryCommandState(q));
  }

  // ---------- Markerad text → en liten knapp som föreslår kort ----------
  const selText = () => { const s = getSelection(); return s && !s.isCollapsed && ed.contains(s.anchorNode) ? s.toString().trim() : ""; };
  document.addEventListener("selectionchange", () => {
    if (!open) return;
    drawState();
    const t = selText();
    if (t.length < 3) { pop.classList.add("hidden"); return; }
    const r = getSelection().getRangeAt(0).getBoundingClientRect(), box = pop.parentElement.getBoundingClientRect();
    pop.style.left = Math.max(8, Math.min(box.width - 198, r.left - box.left + r.width / 2 - 95)) + "px";
    pop.style.top = Math.min(box.height - 44, Math.max(4, r.bottom - box.top + 8)) + "px";
    pop.classList.remove("hidden");
  });

  // AI: föreslå kort av markeringen, eller av hela fliken
  function suggest() {
    const t = selText() || ed.innerText.trim();
    if (t.length < 10) { toast("Skriv eller markera lite mer text först"); return; }
    saveNow();
    const deck = scope.deck, target = deck ? deck.id : null;
    save(lsKey("importDraft"), t.slice(0, MAX_IMPORT_CHARS));
    close();
    showImport();
    klImportTarget = target;   // showImport byter vy – behåll målet
    titleEl.textContent = deck ? `Kort till ${deck.name}` : "Kort från Notes";
    setTimeout(() => $("#btnSubmitText")?.click(), 150);
  }
  pop.onmousedown = e => e.preventDefault();
  pop.onclick = suggest;
  panel.querySelector(".nt-suggest").onclick = suggest;

  function show() {
    open = true; bind(true);
    panel.classList.add("open"); fab.classList.add("active");
    document.body.classList.add("notes-open");
    if (!matchMedia("(pointer: coarse)").matches) setTimeout(() => { ed.focus(); const r = document.createRange(); r.selectNodeContents(ed); r.collapse(false); getSelection().removeAllRanges(); getSelection().addRange(r); }, 250);
  }
  function close() {
    saveNow(); open = false; closeMenu();
    panel.classList.remove("open"); fab.classList.remove("active");
    document.body.classList.remove("notes-open");
    pop.classList.add("hidden");
  }
  fab.onclick = () => open ? close() : show();
  panel.querySelector(".notes-close").onclick = close;
  // Bred panel: flikarna som en lista till vänster, som i Google Docs (på breda skärmar)
  const wide = () => innerWidth >= 900 && (panel.style.width ? parseFloat(panel.style.width) >= 640 : panel.classList.contains("big"));
  const drawSide = () => panel.classList.toggle("side", wide());
  panel.querySelector(".notes-big").onclick = () => {
    // Stor/liten tar bort storleken du har dragit fram
    panel.style.width = panel.style.height = ""; save("app.notesSize", null);
    panel.classList.toggle("big");
    drawSide(); closeMenu();
    try { localStorage.setItem("app.notesBig", panel.classList.contains("big") ? "1" : ""); } catch {}
  };
  try { if (localStorage.getItem("app.notesBig")) panel.classList.add("big"); } catch {}

  // Dra i kanterna för att ändra storlek – precis som AI-rutan. Rutan sitter fast nere till höger,
  // så den växer åt vänster och uppåt. Dubbelklicka på en kant för att återställa. Sparas på enheten.
  const maxW = () => Math.max(300, (parseFloat(panel.style.maxWidth) || innerWidth - 24));
  for (const dir of ["n", "w", "nw"]) {
    const h = el("span", "chat-resize notes-resize r-" + dir);
    h.title = "Dra för att ändra storlek (dubbelklicka för att återställa)";
    panel.append(h);
    h.addEventListener("pointerdown", e => {
      e.preventDefault();
      h.setPointerCapture(e.pointerId);
      const r = panel.getBoundingClientRect(), sx = e.clientX, sy = e.clientY;
      panel.classList.add("resizing");
      const move = ev => {
        const mw = Math.min(innerWidth - 24, maxW()), mh = innerHeight - 110;
        if (dir.includes("w")) panel.style.width = Math.round(Math.min(mw, Math.max(300, r.width + sx - ev.clientX))) + "px";
        if (dir.includes("n")) panel.style.height = Math.round(Math.min(mh, Math.max(300, r.height + sy - ev.clientY))) + "px";
        drawSide();
      };
      const up = () => {
        panel.classList.remove("resizing");
        h.removeEventListener("pointermove", move); h.removeEventListener("pointerup", up); h.removeEventListener("pointercancel", up);
        save("app.notesSize", { w: panel.style.width, h: panel.style.height });
      };
      h.addEventListener("pointermove", move); h.addEventListener("pointerup", up); h.addEventListener("pointercancel", up);
    });
    h.addEventListener("dblclick", () => { panel.style.width = panel.style.height = ""; save("app.notesSize", null); drawSide(); });
  }
  // Storleken gäller på dator/Chromebook. På mobilen fyller rutan skärmen som vanligt.
  const applySize = () => {
    const sz = innerWidth >= 900 ? load("app.notesSize", null) : null;
    panel.style.width = sz?.w || ""; panel.style.height = sz?.h || "";
    const r = panel.getBoundingClientRect();
    if (panel.style.width && r.width > innerWidth - 24) panel.style.width = (innerWidth - 24) + "px";
    if (panel.style.height && r.height > innerHeight - 110) panel.style.height = Math.max(300, innerHeight - 110) + "px";
  };
  applySize();
  addEventListener("resize", () => { applySize(); drawSide(); });
  drawSide();

  // Var panelen hamnar: bredvid chatten på stor skärm, ovanför den på mobilen
  const chatPanel = document.querySelector(".chat-panel");
  function place() {
    const both = document.body.classList.contains("chat-open") && chatPanel;
    panel.style.right = ""; panel.style.maxWidth = "";
    if (both && innerWidth >= 900) {
      const left = chatPanel.offsetLeft;
      panel.style.right = (innerWidth - left + 14) + "px";
      panel.style.maxWidth = Math.max(280, left - 26) + "px";
    }
    drawSide();
  }
  new MutationObserver(place).observe(document.body, { attributes: true, attributeFilter: ["class"] });
  addEventListener("resize", place);
  if (chatPanel) new ResizeObserver(place).observe(chatPanel);

  return {
    show, close,
    onView(name) {
      if (!NOTES_DECK_VIEWS.has(name)) notesDeck = null;
      if (open) bind(); else { scope = null; storeKey = null; }
      drawDot();
    }
  };
})();

// Gammal ingång (t.ex. från andra vyer): öppna bubblan
function showNotes() { notesUI.show(); }

(function hookNotesView() {
  const prev = typeof klViewChange === "function" ? klViewChange : null;
  window.klViewChange = function (name) { if (prev) prev(name); notesUI.onView(name); };
  notesUI.onView(currentView);
})();
