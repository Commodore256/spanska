"use strict";
// =====================================================================
//  🧮 Steg för steg (matte): fota eller skriv ett tal – lös det själv med en ledtråd i taget
// =====================================================================
// AI:n (worker-läget mathSteps) läser uppgiften och delar lösningen i steg. Varje steg har en rubrik,
// en ledtråd (💡) och själva uträkningen (Visa steget). Skriv ditt svar när du vill – appen kollar det.
// Kör du fast: "Visa hela lösningen". Sedan: kontroll, vanligt misstag, en liknande uppgift att öva på
// och en ruta för att fråga om lösningen. Kalkylatorn och koordinatsystemet finns alltid uppe till höger.
// De senaste uppgifterna sparas (lsKey("mathSteps"), synkas – bara texten, inte bilderna).

if (typeof STUDY_VIEWS !== "undefined") STUDY_VIEWS.add("math-steps");
const MS_HIST = 15;
function msHist() { const h = load(lsKey("mathSteps"), []); return Array.isArray(h) ? h : []; }
function msSaveHist(item) { save(lsKey("mathSteps"), [item, ...msHist().filter(x => x.id !== item.id)].slice(0, MS_HIST)); }
const MS_IC = {
  cam: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7.5h3l1.6-2.5h6.8L17 7.5h3a1.5 1.5 0 0 1 1.5 1.5v9.5A1.5 1.5 0 0 1 20 20H4a1.5 1.5 0 0 1-1.5-1.5V9A1.5 1.5 0 0 1 4 7.5z" fill="currentColor"/><circle cx="12" cy="13.5" r="3.8" fill="#fff"/><circle cx="12" cy="13.5" r="2.2" fill="currentColor"/></svg>`,
  steps: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 19h5v-4.5h4.5V10H17V5.5h4" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="20.5" cy="5.5" r="2" fill="currentColor"/></svg>`,
  bulb: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 21h6M10 18h4M12 3a6 6 0 0 0-3.6 10.8c.6.5 1 1.2 1 2V16h5.2v-.2c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z" fill="currentColor"/></svg>`
};

// ---------- Startsidan för matte: knappen ----------
{
  const prevFill = mathHomeFill;
  mathHomeFill = function (box) {
    const r = prevFill(box);
    try {
      const b = el("button", "mh-btn steps"); b.type = "button";
      b.innerHTML = `<span class="mh-btn-ic">${MS_IC.cam}</span><span><b>Steg för steg</b><small>Fota eller skriv ett tal – få en ledtråd i taget</small></span>`;
      b.onclick = () => showMathSteps();
      const row = box.querySelector(".mh-row");
      if (row) row.after(b);
      else { const w = box.querySelector(".mh-empty"); (w || box).append(b); }
    } catch (e) { console.warn("Steg för steg:", e); }
    return r;
  };
  if (typeof isMath === "function" && isMath() && currentView === "home") { const mh = view.querySelector(".mh"); if (mh) mathHomeFill(mh); }
}

// ---------- Skriv eller fota uppgiften ----------
function showMathSteps(prefill = "", images = []) {
  titleEl.textContent = "Steg för steg";
  render("tpl-msteps", "math-steps");
  goBack = showHome; reopen = () => showMathSteps();
  const root = view.querySelector(".ms-view");
  const imgs = (images || []).slice(0, 3);
  root.innerHTML = `<div class="ms-in">
      <div class="ms-hero"><span class="ms-hero-fig"></span><span><b>Steg för steg</b><small>Fota eller skriv en uppgift. Du får en ledtråd i taget och löser den själv – och hela lösningen om du kör fast.</small></span></div>
      <div class="ms-tools"></div>
      <button type="button" class="ms-cam">${MS_IC.cam}<span><b>Fota uppgiften</b><small>Eller välj en bild</small></span></button>
      <div class="ms-thumbs"></div>
      <label class="field ms-tl">Eller skriv uppgiften<textarea class="ms-text" rows="3" placeholder="T.ex. Lös ekvationen 3(x − 2) = 2x + 5&#10;Har du fotat flera uppgifter: skriv vilken, t.ex. ”uppgift 2104 b”"></textarea></label>
      <button type="button" class="adv-btn big ms-go">HJÄLP MIG</button>
      <p class="muted small ms-noai hidden">Steg för steg använder AI:n – logga in eller koppla AI under ⚙ först.</p>
      <div class="ms-hist"></div>
    </div>`;
  const $r = s => root.querySelector(s);
  if (typeof mascotEl === "function") $r(".ms-hero-fig").append(mascotEl("happy", "ms-owl"));
  msToolBtns($r(".ms-tools"));
  const ta = $r(".ms-text");
  ta.value = prefill;
  ta.after(mathSymBar(ta));
  ta.onkeydown = e => e.stopPropagation();
  const thumbs = $r(".ms-thumbs");
  function drawThumbs() {
    thumbs.innerHTML = "";
    imgs.forEach((d, i) => {
      const t = el("div", "ms-thumb");
      const im = el("img"); im.src = d; im.alt = "Bild på uppgiften";
      const x = el("button", "ms-thumb-x"); x.type = "button"; x.innerHTML = MTL_IC.x; x.setAttribute("aria-label", "Ta bort bilden");
      x.onclick = () => { imgs.splice(i, 1); drawThumbs(); };
      t.append(im, x); thumbs.append(t);
    });
  }
  drawThumbs();
  $r(".ms-cam").onclick = () => {
    const inp = document.createElement("input");
    inp.type = "file"; inp.accept = "image/*"; inp.multiple = true;
    inp.setAttribute("capture", "environment");
    inp.onchange = async () => {
      for (const f of [...inp.files].slice(0, 3 - imgs.length)) {
        try { imgs.push(await photoShrink(f, 1600)); } catch (e) { toast("⚠ " + e.message); }
      }
      drawThumbs();
      if (imgs.length) playClass(thumbs, "pop-in");
    };
    inp.click();
  };
  const go = $r(".ms-go");
  if (!aiEnabled()) { go.disabled = true; $r(".ms-noai").classList.remove("hidden"); }
  go.onclick = async () => {
    const text = ta.value.trim();
    if (!text && !imgs.length) { toast("Fota uppgiften eller skriv den först"); playClass(ta, "shake"); return; }
    await msSolve({ text, images: imgs.slice() }, () => showMathSteps(text, imgs));
  };
  // De senaste uppgifterna
  const hist = msHist();
  if (hist.length) {
    const h = $r(".ms-hist");
    h.append(el("b", "ms-hist-h", "Senaste uppgifterna"));
    hist.slice(0, 8).forEach(item => {
      const b = el("button", "ms-hrow" + (item.solved ? " ok" : "")); b.type = "button";
      const tx = el("span", "ms-hrow-tx");
      const p = el("span", "ms-hrow-q"); p.innerHTML = mlTextHtml(String(item.problem).split("\n")[0].slice(0, 160));
      tx.append(p, el("small", "", `${item.topic || "Matte"} · ${dayLabel(todayKey(new Date(item.at)))}` + (item.solved ? " · ✓ löst" : "")));
      b.append(tx);
      b.onclick = () => msShow(item);
      h.append(b);
    });
  }
}
// Kalkylatorn, koordinatsystemet och ekvationslösaren (alltid i Steg för steg)
function msToolBtns(host) {
  if (typeof mtlSheet !== "function") return;
  for (const [k, name] of [["calc", "Kalkylator"], ["graph", "Koordinatsystem"], ["solve", "Ekvationer"]]) {
    const b = el("button", "ms-tool"); b.type = "button";
    b.innerHTML = MTL_IC[k] + `<span>${name}</span>`;
    b.onclick = () => mtlSheet(k, { graphKey: "steps" });
    host.append(b);
  }
}
async function msSolve(req, back) {
  const root = view.querySelector(".ms-view");
  const wait = el("div", "ms-wait");
  if (typeof mascotEl === "function") wait.append(mascotEl("think", "ms-wait-owl"));
  const tips = [`${mName()} läser uppgiften …`, "Delar upp lösningen i steg …", "Skriver ledtrådar …", "Dubbelkollar räkningarna …"];
  const t = el("b", "", tips[0]);
  wait.append(t, el("span", "pr-dots", ""));
  root.append(wait);
  let ti = 0;
  const timer = setInterval(() => { ti = Math.min(tips.length - 1, ti + 1); if (t.isConnected) t.textContent = tips[ti]; }, 3500);
  root.querySelectorAll("button").forEach(b => { if (!b.closest(".ms-wait")) b.disabled = true; });
  try {
    const ai = aiConfig();
    const r = await fetchJson(ai.url.replace(/\/+$/, ""), {
      method: "POST", headers: aiHeaders(ai),
      body: JSON.stringify({ mode: "mathSteps", cfg: aiCfgPayload(), text: req.text || "", images: req.images || [], similar: req.similar || "" })
    }, 120000);
    if (!r.steps?.length) {
      toast(r.problem ? "🤔 " + r.problem : "Kunde inte läsa uppgiften – skriv den i stället");
      back?.();
      return;
    }
    const item = { id: "ms" + Date.now().toString(36), at: Date.now(), problem: r.problem, topic: r.topic || "", steps: r.steps, answer: r.answer, answerPlain: r.answerPlain, check: r.check, mistake: r.mistake, open: 0, hints: [], solved: false, full: false, similar: !!req.similar };
    msSaveHist(item);
    if (currentView === "math-steps") msShow(item, true);
  } catch (e) {
    toast("⚠ " + e.message);
    back?.();
  } finally { clearInterval(timer); wait.remove(); }
}

// ---------- Lösningen, ett steg i taget ----------
function msShow(item, fresh = false) {
  titleEl.textContent = "Steg för steg";
  render("tpl-msteps", "math-steps");
  goBack = () => showMathSteps(); reopen = () => msShow(item);
  const root = view.querySelector(".ms-view");
  const box = el("div", "ms-sol");
  const tools = el("div", "ms-tools"); msToolBtns(tools);
  box.append(tools);
  // Uppgiften
  const q = el("div", "ms-q");
  const qh = el("div", "ms-qh");
  qh.append(el("small", "", item.similar ? "LIKNANDE UPPGIFT" : "UPPGIFTEN"));
  if (item.topic) qh.append(el("span", "ms-topic", item.topic));
  const qt = el("div", "ms-qt"); qt.innerHTML = mlTextHtml(item.problem);
  const edit = el("button", "ms-edit", "✏️ Fel uppgift? Ändra"); edit.type = "button";
  edit.onclick = () => showMathSteps(mlPlainText(item.problem));
  q.append(qh, qt, edit);
  box.append(q);
  // Stegen
  const list = el("div", "ms-steps");
  box.append(list);
  const save_ = () => msSaveHist(item);
  function draw() {
    list.innerHTML = "";
    item.steps.forEach((s, i) => {
      const shown = i < item.open, cur = i === item.open && !item.full, hint = item.hints.includes(i);
      const c = el("div", "ms-step" + (shown || item.full ? " shown" : cur ? " cur" : " locked"));
      c.style.setProperty("--i", i);
      const h = el("div", "ms-sh");
      h.append(el("span", "ms-no", String(i + 1)));
      const ht = el("span", "ms-st"); ht.innerHTML = mlTextHtml(s.title || `Steg ${i + 1}`);
      h.append(ht);
      c.append(h);
      if (!(shown || item.full || cur)) { c.append(el("small", "ms-lock", `Visas när du är klar med steg ${i}`)); list.append(c); return; }
      if (s.hint && (hint || shown || item.full)) { const hd = el("div", "ms-hint"); hd.innerHTML = MS_IC.bulb + `<span>${mlTextHtml(s.hint)}</span>`; c.append(hd); }
      if (shown || item.full) {
        const w = el("div", "ms-work");
        String(s.work || "").split(/\n|\\n/).filter(l => l.trim()).forEach(l => { const d = el("div", "ms-wl"); d.innerHTML = mlTextHtml(/\$/.test(l) ? l : `$${l}$`); w.append(d); });
        c.append(w);
      } else {
        const row = el("div", "ms-sbtns");
        if (s.hint && !hint) {
          const hb = el("button", "btn ghost ms-hintbtn"); hb.type = "button"; hb.innerHTML = MS_IC.bulb + "<span>Ledtråd</span>";
          hb.onclick = () => { item.hints.push(i); save_(); draw(); sfx("flip"); };
          row.append(hb);
        }
        const sb = el("button", "btn ms-showbtn", i === item.steps.length - 1 ? "Visa sista steget" : "Visa steget"); sb.type = "button";
        sb.onclick = () => { item.open = i + 1; save_(); draw(); sfx("tap"); setTimeout(() => list.children[i]?.scrollIntoView({ block: "nearest", behavior: animOn() ? "smooth" : "auto" }), 30); };
        row.append(sb);
        c.append(row);
      }
      list.append(c);
    });
    drawEnd();
  }
  // Svaret: skriv själv – eller se hela lösningen
  const ans = el("div", "ms-ans");
  box.append(ans);
  function drawEnd() {
    ans.innerHTML = "";
    const all = item.full || item.open >= item.steps.length;
    if (!item.solved) {
      const f = el("form", "ms-try"); f.autocomplete = "off";
      f.append(el("b", "", "Ditt svar"));
      const row = el("div", "ms-try-row");
      const inp = el("input", "ms-try-in"); inp.type = "text"; inp.placeholder = "T.ex. x = 4";
      inp.onkeydown = e => e.stopPropagation();
      const ok = el("button", "btn good", "Kolla"); ok.type = "submit";
      row.append(inp, ok);
      f.append(row);
      f.onsubmit = e => {
        e.preventDefault();
        const v = inp.value.trim();
        if (!v) { inp.focus(); return; }
        if (msSame(v, item.answerPlain || mlPlainText(item.answer))) {
          item.solved = true;
          const xp = item.full || item.open >= item.steps.length ? 2 : 6;
          if (typeof addBonusXP === "function") addBonusXP(xp);
          if (typeof showXP === "function") showXP({ gained: xp }, ok);
          sfx("complete"); burst(ok);
          save_(); drawEnd();
        } else {
          sfx("wrong"); playClass(inp, "shake");
          toast(item.open < item.steps.length && !item.full ? "Inte riktigt – ta en ledtråd eller visa nästa steg" : "Inte riktigt – jämför med lösningen ovan");
        }
      };
      ans.append(f);
    } else {
      const okb = el("div", "ms-solved");
      okb.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#2f9e44"/><path d="M7 12.5l3.2 3.2L17 9" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg><span>Rätt svar – snyggt löst!</span>`;
      ans.append(okb);
    }
    if (all || item.solved) {
      const fin = el("div", "ms-final");
      const a = el("div", "ms-answer"); a.innerHTML = "<small>SVAR</small>" + mlTextHtml(item.answer || item.answerPlain || "");
      fin.append(a);
      if (item.check) { const c = el("p", "ms-check"); c.innerHTML = "<b>Kontroll:</b> " + mlTextHtml(item.check); fin.append(c); }
      if (item.mistake) { const m = el("p", "ms-mistake"); m.innerHTML = "<b>Se upp:</b> " + mlTextHtml(item.mistake); fin.append(m); }
      ans.append(fin);
    } else {
      const full = el("button", "btn ghost ms-full", "Visa hela lösningen"); full.type = "button";
      full.onclick = () => { item.full = true; save_(); draw(); };
      ans.append(full);
    }
    // Liknande uppgift och fråga om lösningen
    const more = el("div", "ms-more");
    const sim = el("button", "btn ms-sim", "🎲 Ge mig en liknande uppgift"); sim.type = "button";
    sim.onclick = () => msSolve({ similar: mlPlainText(item.problem) }, () => msShow(item));
    more.append(sim);
    ans.append(more);
    ans.append(msAsk(item));
  }
  draw();
  root.append(box);
  if (fresh) playClass(box, "pop-in");
}
// Fråga om lösningen (svaret visas under)
function msAsk(item) {
  const box = el("div", "ms-ask");
  const f = el("form", "ms-askf"); f.autocomplete = "off";
  const inp = el("input", "ms-askin"); inp.type = "text"; inp.placeholder = `Fråga ${mName()} om lösningen, t.ex. ”varför delar man med 3?”`;
  inp.onkeydown = e => e.stopPropagation();
  const b = el("button", "btn", "Fråga"); b.type = "submit";
  f.append(inp, b);
  const out = el("div", "ms-askout");
  box.append(f, out);
  f.onsubmit = async e => {
    e.preventDefault();
    const qtext = inp.value.trim();
    if (!qtext) return;
    b.disabled = true;
    const a = el("div", "ms-qa"); a.append(el("b", "", qtext));
    const r = el("div", "ms-qa-r chat-md"); r.textContent = "…";
    a.append(r); out.append(a);
    inp.value = "";
    try {
      const steps = item.steps.map((s, i) => `Steg ${i + 1}: ${s.title}\n${s.work}`).join("\n");
      const ctx = `Jag löser en matteuppgift steg för steg.\nUppgiften: ${item.problem}\nLösningen:\n${steps}\nSvar: ${item.answer}\n\nMin fråga: ${qtext}\nSvara kort och pedagogiskt, på svenska.`;
      const res = await aiChat([{ role: "user", content: ctx }]);
      r.innerHTML = chatMarkdown(res.text || "");
    } catch (err) { r.textContent = "Kunde inte svara just nu (" + err.message + ")"; }
    finally { b.disabled = false; }
  };
  return box;
}
// Är elevens svar samma som facit? (samma tal i valfri ordning; avrundat räcker om du skriver decimaler)
function msSame(given, answer) {
  const norm = t => String(t || "").toLowerCase().replace(/\$/g, "").replace(/\\frac\{([^}]*)\}\{([^}]*)\}/g, "($1)/($2)")
    .replace(/[−–]/g, "-").replace(/(\d),(\d)/g, "$1.$2").replace(/,/g, " ; ").replace(/\s+/g, "");
  const a = norm(given), b = norm(answer);
  if (a && a === b) return true;
  // Talen i texten: { v: värdet, d: antal decimaler (Infinity = exakt bråk) }
  const nums = t => {
    const out = [];
    t.replace(/-?\(\d+(?:\.\d+)?\)\/\(\d+(?:\.\d+)?\)|-?\d+(?:\.\d+)?(?:\/\d+(?:\.\d+)?)?/g, m => {
      const f = m.replace(/[()]/g, "").split("/");
      const v = f.length === 2 ? Number(f[0]) / Number(f[1]) : Number(f[0]);
      const d = f.length === 2 ? Infinity : (f[0].split(".")[1] || "").length;
      if (isFinite(v)) out.push({ v, d });
      return m;
    });
    return out.sort((x, y) => x.v - y.v);
  };
  const A = nums(a), B = nums(b);
  if (!A.length || A.length !== B.length) return false;
  return A.every((x, i) => {
    const y = B[i], diff = Math.abs(x.v - y.v);
    if (diff <= 1e-9 * Math.max(1, Math.abs(y.v))) return true;
    const d = Math.min(x.d, y.d);
    if (!isFinite(d) || d === 0) return false;     // ett heltal räcker inte när svaret har decimaler (och tvärtom)
    return diff <= 0.5 * 10 ** -d + 1e-12;
  });
}
