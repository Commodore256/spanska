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
      <button class="chat-hbtn pf-full" type="button" title="Helskärm" aria-label="Visa i helskärm">
        <svg viewBox="0 0 24 24"><path d="M4 9V4h5 M20 9V4h-5 M4 15v5h5 M20 15v5h-5"/></svg></button>
      <button class="chat-hbtn pf-home" type="button" title="Hem" aria-label="Gå till startsidan">
        <svg viewBox="0 0 24 24"><path d="M3 11.5 12 4l9 7.5 M5.5 9.5V20h5v-6h3v6h5V9.5"/></svg></button>
      <button class="chat-hbtn pf-min" type="button" title="Minimera" aria-label="Lämna helskärm">
        <svg viewBox="0 0 24 24"><path d="M9 4v5H4 M15 4v5h5 M9 20v-5H4 M15 20v-5h5"/></svg></button>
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
    <div class="nt-ai hidden" aria-label="Fråga AI:n om dokumentet">
      <div class="nt-ai-head">
        <span class="nt-ai-ic">🤖</span>
        <div class="nt-ai-ht"><b>Fråga AI:n</b><small>Ändringar blir förslag – du godkänner med ✓ eller avvisar med ✗</small></div>
        <button class="nt-ai-x" type="button" title="Stäng AI-rutan" aria-label="Stäng AI-rutan">✕</button>
      </div>
      <div class="nt-ai-log" aria-live="polite"></div>
      <div class="nt-ai-sug hidden">
        <span class="nt-ai-sugn"></span>
        <button class="nt-ai-yes" type="button">✓ Godkänn alla</button>
        <button class="nt-ai-no" type="button">✗ Avvisa alla</button>
      </div>
      <div class="nt-ai-chips"></div>
      <div class="nt-ai-sel hidden"><span>📌</span><span class="nt-ai-seltx"></span><button type="button" title="Släpp markeringen" aria-label="Släpp markeringen">✕</button></div>
      <form class="nt-ai-form" autocomplete="off">
        <textarea class="nt-ai-in" rows="1" maxlength="2000" placeholder="Fråga eller be AI:n ändra något…"></textarea>
        <button class="nt-ai-send" type="submit" title="Skicka" aria-label="Skicka">➤</button>
      </form>
    </div>
    <div class="nt-foot">
      <button class="nt-ai-btn" type="button" title="Fråga AI:n om det du skriver – den kan svara och föreslå ändringar">🤖 Fråga AI</button>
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
    const html = notesClean(edHtml()), id = tabId;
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
  // Dokumentet utan AI:ns förslag som inte är godkända (de sparas aldrig)
  function edClone() {
    const c = ed.cloneNode(true);
    c.querySelectorAll(".nt-sug-ins, .nt-sug-add, .nt-sug-ctl").forEach(n => n.remove());
    return c;
  }
  function edHtml() { return ed.querySelector(".nt-sug") ? edClone().innerHTML : ed.innerHTML; }
  function updateCount() {
    const text = ed.querySelector(".nt-sug") ? edClone().textContent : ed.innerText;
    const words = (text.trim().match(/\S+/g) || []).length;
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
    if (typeof aiReset === "function") aiReset();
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
    // Samma dokument med AI-förslag som väntar: ladda inte om (då skulle förslagen försvinna)
    if (key === storeKey && ed.querySelector(".nt-sug")) { drawTabs(); return; }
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

  // =====================================================================
  //  AI i dokumentet: svarar på frågor och föreslår ändringar som du godkänner (✓) eller avvisar (✗)
  // =====================================================================
  const ai = panel.querySelector(".nt-ai"), aiLog = ai.querySelector(".nt-ai-log"), aiIn = ai.querySelector(".nt-ai-in");
  const aiSugBar = ai.querySelector(".nt-ai-sug"), aiSelBox = ai.querySelector(".nt-ai-sel");
  let aiHist = [], aiBusy = false, aiSel = null, sugN = 0, aiOwner = null;
  const AI_CHIPS = [
    ["Svara på begreppen", "Svara på begreppen och frågorna jag har skrivit – lägg till en kort förklaring efter varje."],
    ["Förklara det markerade", "Förklara det jag har markerat, kort och enkelt."],
    ["Rätta stavfel", "Rätta stavfel och felaktiga fakta i dokumentet."],
    ["Sammanfatta", "Sammanfatta det viktigaste i dokumentet i en kort punktlista sist i dokumentet."],
    ["Gör frågor att plugga på", "Skriv 5 frågor med svar som jag kan plugga på, sist i dokumentet."]
  ];
  for (const [label, text] of AI_CHIPS) {
    const c = el("button", "nt-ai-chip", label); c.type = "button";
    c.onclick = () => aiAsk(text);
    ai.querySelector(".nt-ai-chips").append(c);
  }
  function aiOpen(focus = true) {
    if (!aiEnabled()) { toast("AI:n är inte kopplad – logga in eller fyll i AI-koppling under ⚙"); return; }
    ai.classList.remove("hidden"); panel.classList.add("ai-on");
    panel.querySelector(".nt-ai-btn").classList.add("on");
    if (!aiLog.childElementCount) aiMsg("ai", `Fråga mig om det du skriver! Allt jag ändrar blir **förslag** – du godkänner med ✓ eller avvisar med ✗. Markera text först om det gäller en viss del.`);
    drawSel();
    if (focus && !matchMedia("(pointer: coarse)").matches) setTimeout(() => aiIn.focus(), 60);
  }
  function aiClose() {
    ai.classList.add("hidden"); panel.classList.remove("ai-on");
    panel.querySelector(".nt-ai-btn").classList.remove("on");
  }
  panel.querySelector(".nt-ai-btn").onclick = () => ai.classList.contains("hidden") ? aiOpen() : aiClose();
  ai.querySelector(".nt-ai-x").onclick = aiClose;
  // Ny flik eller nytt dokument: förslagen och samtalet gäller inte längre
  function aiReset() {
    const owner = (scope?.id || "") + "|" + tabId;
    if (owner === aiOwner) { drawSugBar(); return; }
    aiOwner = owner; aiHist = []; aiSel = null; aiLog.innerHTML = "";
    drawSugBar(); drawSel();
    if (!ai.classList.contains("hidden")) aiOpen(false);
  }
  function aiMsg(who, text, extra) {
    const m = el("div", "nt-ai-msg " + who);
    if (who === "ai" && typeof chatMarkdown === "function") m.innerHTML = notesClean(chatMarkdown(text));
    else m.textContent = text;
    if (extra) m.append(extra);
    aiLog.append(m);
    aiLog.scrollTop = aiLog.scrollHeight;
    return m;
  }
  // Det du har markerat i dokumentet följer med till AI:n (även när du klickar i AI-rutan)
  document.addEventListener("selectionchange", () => {
    if (!open) return;
    const sl = getSelection();
    if (!sl.rangeCount || !ed.contains(sl.anchorNode)) return;
    if (sl.isCollapsed) { if (aiSel) { aiSel = null; drawSel(); } return; }
    const text = sl.toString().trim();
    if (text.length < 2) return;
    aiSel = { range: sl.getRangeAt(0).cloneRange(), text };
    drawSel();
  });
  function drawSel() {
    aiSelBox.classList.toggle("hidden", !aiSel);
    if (aiSel) aiSelBox.querySelector(".nt-ai-seltx").textContent = `Markerat: ”${aiSel.text.length > 60 ? aiSel.text.slice(0, 60) + "…" : aiSel.text}”`;
  }
  aiSelBox.querySelector("button").onclick = () => { aiSel = null; drawSel(); };

  // Dokumentet som en lista av block (rubriker, stycken och listpunkter) – så att AI:n kan peka på var ändringen ska vara
  const INLINE_TAGS = /^(B|I|U|MARK|SPAN|STRONG|EM|FONT|A|SUB|SUP|CODE|S)$/;
  function normalizeTop() {
    let run = [];
    const flush = () => {
      if (run.length && !run.every(n => n.nodeType === 3 && !n.nodeValue.trim())) {
        const d = document.createElement("div"); ed.insertBefore(d, run[0]); run.forEach(n => d.append(n));
      }
      run = [];
    };
    for (const n of [...ed.childNodes]) {
      if (n.nodeType === 3 || (n.nodeType === 1 && INLINE_TAGS.test(n.tagName))) run.push(n);
      else if (n.nodeType === 1 && n.tagName === "BR" && run.length) { flush(); n.remove(); }
      else flush();
    }
    flush();
  }
  function aiBlockEls() {
    normalizeTop();
    const out = [];
    const walk = parent => {
      for (const n of parent.children) {
        if (n.classList.contains("nt-sug-ins") || n.classList.contains("nt-sug-ctl")) continue;
        if (n.tagName === "UL" || n.tagName === "OL") { for (const li of n.children) if (li.tagName === "LI" && !li.classList.contains("nt-sug-ins")) out.push(li); }
        else if (n.tagName === "DIV" && n.querySelector(":scope > div, :scope > ul, :scope > ol, :scope > p, :scope > h2, :scope > h3, :scope > blockquote")) walk(n);
        else if (n.tagName !== "BR") out.push(n);
      }
    };
    walk(ed);
    return out;
  }
  function blockText(n) {
    const c = n.cloneNode(true);
    c.querySelectorAll("ul, ol, .nt-sug-add, .nt-sug-ctl").forEach(x => x.remove());
    c.querySelectorAll("br").forEach(b => b.replaceWith("\n"));
    return c.textContent.replace(/[ \t\u00a0]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
  }
  const blockType = n => /^H[23]$/.test(n.tagName) ? "h" : n.tagName === "LI" ? "li" : "p";

  async function aiAsk(text) {
    text = String(text || "").trim();
    if (!text || aiBusy) return;
    if (ai.classList.contains("hidden")) aiOpen(false);
    if (!aiEnabled()) return;
    aiBusy = true; ai.classList.add("busy");
    aiIn.value = ""; aiIn.style.height = "";
    aiMsg("me", text);
    const wait = aiMsg("ai wait", "");
    wait.innerHTML = `<span class="nt-ai-dots"><i></i><i></i><i></i></span>`;
    // Dokumentet just nu (utan förslag som väntar på svar)
    const els = aiBlockEls(), blocks = [];
    let budget = 16000, cut = false;
    els.forEach((n, i) => {
      const x = blockText(n);
      if (!x) return;
      if (budget - x.length < 0) { cut = true; return; }
      budget -= x.length;
      blocks.push({ id: "b" + i, t: blockType(n), x: x.slice(0, 1500) });
    });
    let sel = null;
    if (aiSel && ed.contains(aiSel.range.commonAncestorContainer)) {
      const ids = els.map((n, i) => aiSel.range.intersectsNode(n) ? "b" + i : null).filter(Boolean);
      sel = { text: aiSel.text.slice(0, 3000), ids };
    }
    const hist = aiHist.slice(-8);
    aiHist.push({ role: "user", text });
    const owner = aiOwner;
    try {
      const c = aiConfig();
      const r = await fetchJson(c.url.replace(/\/+$/, ""), {
        method: "POST", headers: aiHeaders(c),
        body: JSON.stringify({ mode: "noteAI", cfg: aiCfgPayload(), title: `${scope.name} – ${tabName(tabId) || "Anteckningar"}`, msg: text, hist, sel, blocks, cut })
      }, 120000);
      if (owner !== aiOwner) return;   // du bytte flik medan AI:n tänkte
      wait.remove();
      const n = aiShowEdits(Array.isArray(r.edits) ? r.edits : [], els);
      const reply = String(r.reply || "").trim() || (n ? "Här är mina förslag." : "Jag hittade inget att ändra.");
      aiHist.push({ role: "assistant", text: reply + (n ? ` [${n} förslag i dokumentet]` : "") });
      let extra = null;
      if (n) {
        extra = el("button", "nt-ai-goto", `👀 ${n} ${n === 1 ? "förslag" : "förslag"} i dokumentet – visa`); extra.type = "button";
        extra.onclick = () => ed.querySelector(".nt-sug")?.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      aiMsg("ai", reply, extra);
      if (n) setTimeout(() => ed.querySelector(".nt-sug")?.scrollIntoView({ behavior: "smooth", block: "center" }), 120);
    } catch (e) {
      if (owner !== aiOwner) return;
      wait.remove();
      aiHist.pop();
      aiMsg("ai err", "😕 Det gick inte att fråga AI:n: " + (e.message || "okänt fel") + ". Försök igen.");
    } finally {
      aiBusy = false; ai.classList.remove("busy");
    }
  }
  ai.querySelector(".nt-ai-form").onsubmit = e => { e.preventDefault(); aiAsk(aiIn.value); };
  aiIn.addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); aiAsk(aiIn.value); } });
  aiIn.addEventListener("input", () => { aiIn.style.height = "auto"; aiIn.style.height = Math.min(120, aiIn.scrollHeight) + "px"; });

  // ---------- Förslagen i dokumentet ----------
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const inlineMd = t => esc(t).replace(/\*\*([^*\n]+)\*\*/g, "<b>$1</b>").replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<i>$2</i>").replace(/\n/g, "<br>");
  // Flera rader → block: "- " blir punkter, "1. " numrerade punkter, annars ett stycke per rad
  function mdBlocks(text) {
    const lines = String(text).replace(/\r/g, "").split("\n");
    let html = "", list = null;
    const close = () => { if (list) { html += `</${list}>`; list = null; } };
    for (const raw of lines) {
      const ln = raw.trimEnd();
      let m;
      if ((m = ln.match(/^\s*[-*•]\s+(.*)$/))) { if (list !== "ul") { close(); html += "<ul>"; list = "ul"; } html += `<li>${inlineMd(m[1])}</li>`; }
      else if ((m = ln.match(/^\s*\d+[.)]\s+(.*)$/))) { if (list !== "ol") { close(); html += "<ol>"; list = "ol"; } html += `<li>${inlineMd(m[1])}</li>`; }
      else if (!ln.trim()) { close(); }
      else { close(); const h = ln.match(/^#{1,3}\s+(.*)$/); html += h ? `<h3>${inlineMd(h[1])}</h3>` : `<div>${inlineMd(ln)}</div>`; }
    }
    close();
    return notesClean(html);
  }
  function sugCtl(sid) {
    const c = document.createElement("span");
    c.className = "nt-sug-ctl"; c.contentEditable = "false";
    const ok = document.createElement("button"), no = document.createElement("button");
    ok.type = no.type = "button";
    ok.className = "nt-sug-ok"; ok.textContent = "✓"; ok.title = "Godkänn förslaget";
    no.className = "nt-sug-no"; no.textContent = "✗"; no.title = "Avvisa förslaget";
    for (const b of [ok, no]) b.onmousedown = e => e.preventDefault();
    ok.onclick = e => { e.preventDefault(); e.stopPropagation(); sugDecide(sid, true); };
    no.onclick = e => { e.preventDefault(); e.stopPropagation(); sugDecide(sid, false); };
    c.append(ok, no);
    return c;
  }
  function aiShowEdits(edits, els) {
    let n = 0;
    const byId = id => /^b\d+$/.test(id) ? els[Number(id.slice(1))] : null;
    for (const e of edits.slice(0, 60)) {
      const op = e && e.op, block = byId(String(e.id || ""));
      const text = String(e.text || "").trim();
      if (!["add", "insert", "replace", "delete"].includes(op)) continue;
      if (op !== "insert" && (!block || !ed.contains(block) || block.classList.contains("nt-sug-old"))) continue;
      if (op !== "delete" && !text) continue;
      const sid = "s" + (++sugN);
      if (op === "add") {
        const sp = document.createElement("span");
        sp.className = "nt-sug nt-sug-add"; sp.dataset.sug = sid; sp.contentEditable = "false";
        sp.innerHTML = inlineMd((/^[,.;:!?)]/.test(text) ? "" : " ") + text);
        sp.append(sugCtl(sid));
        const nested = [...block.children].find(x => x.tagName === "UL" || x.tagName === "OL");
        block.insertBefore(sp, nested || null);
      } else if (op === "insert" || op === "replace") {
        let node;
        const li = block && block.tagName === "LI";
        if (li) {
          // I en lista: nya punkter i samma lista
          node = document.createElement("li");
          node.innerHTML = inlineMd(text.replace(/^\s*[-*•]\s+/, "").replace(/\n\s*[-*•]\s+/g, "\n"));
        } else if (op === "replace" && block && /^H[23]$/.test(block.tagName)) {
          node = document.createElement(block.tagName); node.innerHTML = inlineMd(text);
        } else {
          node = document.createElement("div"); node.innerHTML = mdBlocks(text);
        }
        node.classList.add("nt-sug", "nt-sug-ins"); node.dataset.sug = sid; node.contentEditable = "false";
        node.append(sugCtl(sid));
        if (op === "replace") { block.classList.add("nt-sug-old"); block.dataset.sug = sid; }
        if (block) block.after(node);
        else if (e.id === "start") ed.prepend(node);
        else ed.append(node);
      } else if (op === "delete") {
        block.classList.add("nt-sug-old", "nt-sug-del"); block.dataset.sug = sid;
        block.append(sugCtl(sid));
      }
      n++;
    }
    drawSugBar();
    updateCount();
    return n;
  }
  // Godkänn eller avvisa ett förslag
  function sugDecide(sid, yes) {
    const parts = [...ed.querySelectorAll(`[data-sug="${sid}"]`)];
    if (!parts.length) return;
    for (const p of parts) {
      const isNew = p.classList.contains("nt-sug-ins") || p.classList.contains("nt-sug-add"), isOld = p.classList.contains("nt-sug-old");
      p.querySelectorAll(":scope > .nt-sug-ctl").forEach(c => c.remove());
      if (isNew) {
        if (!yes) { p.remove(); continue; }
        p.classList.remove("nt-sug", "nt-sug-ins", "nt-sug-add");
        p.removeAttribute("contenteditable"); delete p.dataset.sug;
        if (!p.className) p.removeAttribute("class");
        // Ett block med flera stycken/listor packas upp, så att det blir vanlig text i dokumentet
        if (p.tagName === "SPAN" || (p.tagName === "DIV" && p.querySelector(":scope > div, :scope > ul, :scope > ol, :scope > h3"))) p.replaceWith(...p.childNodes);
      } else if (isOld) {
        if (yes) { const list = p.parentElement; p.remove(); if (list && /^(UL|OL)$/.test(list.tagName) && !list.children.length) list.remove(); continue; }
        p.classList.remove("nt-sug-old", "nt-sug-del"); delete p.dataset.sug;
        if (!p.className) p.removeAttribute("class");
      }
    }
    ed.normalize();
    drawSugBar();
    ed.dispatchEvent(new Event("input", { bubbles: true }));   // sparas
  }
  function drawSugBar() {
    const ids = new Set([...ed.querySelectorAll("[data-sug]")].map(n => n.dataset.sug));
    aiSugBar.classList.toggle("hidden", !ids.size);
    aiSugBar.querySelector(".nt-ai-sugn").textContent = `${ids.size} ${ids.size === 1 ? "förslag väntar" : "förslag väntar"}`;
    panel.classList.toggle("has-sug", ids.size > 0);
  }
  aiSugBar.querySelector(".nt-ai-yes").onclick = () => {
    const ids = [...new Set([...ed.querySelectorAll("[data-sug]")].map(n => n.dataset.sug))];
    ids.forEach(id => sugDecide(id, true));
    if (ids.length) toast(`✓ ${ids.length} förslag godkända`);
  };
  aiSugBar.querySelector(".nt-ai-no").onclick = () => {
    const ids = [...new Set([...ed.querySelectorAll("[data-sug]")].map(n => n.dataset.sug))];
    ids.forEach(id => sugDecide(id, false));
    if (ids.length) toast(`✗ ${ids.length} förslag avvisade`);
  };

  function show() {
    open = true; bind(true);
    panel.classList.add("open"); fab.classList.add("active");
    document.body.classList.add("notes-open");
    if (!matchMedia("(pointer: coarse)").matches) setTimeout(() => { ed.focus(); const r = document.createRange(); r.selectNodeContents(ed); r.collapse(false); getSelection().removeAllRanges(); getSelection().addRange(r); }, 250);
  }
  function close() {
    saveNow(); open = false; closeMenu();
    panel.classList.remove("open"); fab.classList.remove("active");
    document.body.classList.remove("notes-open", "notes-full");
    panel.classList.remove("fullscreen");
    pop.classList.add("hidden");
  }
  fab.onclick = () => open ? close() : show();
  panel.querySelector(".notes-close").onclick = close;
  // Bred panel: flikarna som en lista till vänster, som i Google Docs (på breda skärmar)
  const wide = () => innerWidth >= 900 && (panel.classList.contains("fullscreen") || (panel.style.width ? parseFloat(panel.style.width) >= 640 : panel.classList.contains("big")));
  const drawSide = () => panel.classList.toggle("side", wide());
  panel.querySelector(".notes-big").onclick = () => {
    // Stor/liten tar bort storleken du har dragit fram
    panel.style.width = panel.style.height = ""; save("app.notesSize", null);
    panel.classList.toggle("big");
    drawSide(); closeMenu();
    try { localStorage.setItem("app.notesBig", panel.classList.contains("big") ? "1" : ""); } catch {}
  };
  try { if (localStorage.getItem("app.notesBig")) panel.classList.add("big"); } catch {}
  // Helskärm: dokumentet över hela skärmen, med bara Hem och Minimera
  function setFull(on) {
    panel.classList.toggle("fullscreen", on);
    document.body.classList.toggle("notes-full", on);
    drawSide(); closeMenu?.();
  }
  panel.querySelector(".pf-full").onclick = () => setFull(true);
  panel.querySelector(".pf-min").onclick = () => setFull(false);
  panel.querySelector(".pf-home").onclick = () => { setFull(false); close(); if (typeof showHome === "function") showHome(); };
  document.addEventListener("keydown", e => { if (e.key === "Escape" && panel.classList.contains("fullscreen")) { e.preventDefault(); e.stopPropagation(); setFull(false); } }, true);
  addEventListener("resize", () => { if (panel.classList.contains("fullscreen")) drawSide(); });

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
  // Bara när chatten öppnas eller stängs (body byter klass ofta – att räkna om varje gång fick startsidan att hacka)
  let chatWas = null;
  new MutationObserver(() => { const c = document.body.classList.contains("chat-open"); if (c !== chatWas) { chatWas = c; place(); } })
    .observe(document.body, { attributes: true, attributeFilter: ["class"] });
  addEventListener("resize", place);
  if (chatPanel) new ResizeObserver(place).observe(chatPanel);

  return {
    show, close, aiAsk, aiOpen,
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
