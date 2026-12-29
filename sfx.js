"use strict";
// =====================================================================
//  Ljudeffekter – appens egna ljud, byggda i webbläsaren (Web Audio, inga ljudfiler).
//  Tankarna bakom (som i Duolingo m.fl.):
//  • Ett kort, ljust "pling" för VARJE rätt svar – samma ljud hela tiden, så att det blir en
//    belöningssignal man längtar efter. I kombon går tonen uppåt för varje rätt i rad.
//  • Fel svar: ett mjukt "bonk" nedåt – tydligt men aldrig ett elakt surr.
//  • Olika händelser har olika ljud (mynt klingar, stjärnor plingar, fanfar när man är klar,
//    en större fanfar vid ny nivå) – och en stor händelse dämpar de små, så att inget krockar.
//  • Lite slump i tonhöjden så att ljuden inte blir tjatiga.
//  Inställningar (bara på den här enheten): app.chestSound (på/av), app.sfxVol (low/mid/high),
//  app.sfxTap (klick på knappar). Ljudmotorn pausar sig själv när den inte används.
// =====================================================================
const SFX = { ac: null, master: null, verbIn: null, noise: null, active: [], last: {}, idleT: 0 };
const SFX_VOL = { low: .4, mid: .7, high: 1 };
function sfxGet(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } }
function sfxSet(k, v) { if (typeof save === "function") save(k, v); else try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* fullt */ } }
function sfxOn() { return sfxGet("app.chestSound", "on") !== "off"; }
function sfxVolume() { return SFX_VOL[sfxGet("app.sfxVol", "mid")] ?? SFX_VOL.mid; }
function sfxTapOn() { return sfxGet("app.sfxTap", "on") !== "off"; }
function sfxSetVolume(level) {
  if (!SFX_VOL[level]) return;
  sfxSet("app.sfxVol", level);
  if (SFX.master) SFX.master.gain.setTargetAtTime(sfxVolume(), SFX.ac.currentTime, .05);
}

// Toner: MIDI-nummer → Hz, och en pentatonisk C-durskala från C5 (alla toner låter bra ihop)
const sfxHz = m => 440 * Math.pow(2, (m - 69) / 12);
const SFX_PENTA = [0, 2, 4, 7, 9];
const sfxPenta = i => sfxHz(72 + 12 * Math.floor(i / 5) + SFX_PENTA[((i % 5) + 5) % 5]);

// ---------- Ljudkedjan: volym → kompressor (jämn nivå, inget spräckt ljud) + lite efterklang ----------
function sfxImpulse(ac, secs = 1.4, decay = 3.2) {
  const rate = ac.sampleRate, len = Math.floor(rate * secs), buf = ac.createBuffer(2, len, rate), fade = rate * .008;
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay) * (i < fade ? i / fade : 1);
  }
  return buf;
}
function sfxChain(ac, vol) {
  const master = ac.createGain(); master.gain.value = vol;
  const comp = ac.createDynamicsCompressor();
  comp.threshold.value = -12; comp.knee.value = 8; comp.ratio.value = 4; comp.attack.value = .002; comp.release.value = .2;
  master.connect(comp); comp.connect(ac.destination);
  const verbIn = ac.createBiquadFilter(); verbIn.type = "highpass"; verbIn.frequency.value = 350;   // ingen mullrig efterklang
  const verb = ac.createConvolver(); verb.buffer = sfxImpulse(ac);
  verbIn.connect(verb); verb.connect(master);
  const len = Math.floor(ac.sampleRate * 1.5), noise = ac.createBuffer(1, len, ac.sampleRate), d = noise.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  return { master, verbIn, noise };
}
function sfxCtx() {
  if (SFX.ac) return SFX.ac;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  let ac;
  try { ac = new AC({ latencyHint: "interactive" }); } catch { try { ac = new AC(); } catch { return null; } }
  Object.assign(SFX, { ac }, sfxChain(ac, sfxVolume()));
  return ac;
}
// Pausa ljudmotorn när den inte har använts på en stund (sparar batteri)
function sfxIdleLater() {
  clearTimeout(SFX.idleT);
  SFX.idleT = setTimeout(() => {
    const ac = SFX.ac;
    if (ac && ac.state === "running" && !SFX.active.some(a => a.end > ac.currentTime - .1)) ac.suspend().catch(() => {});
  }, 15000);
}

// ---------- Spela ett ljud ----------
// p = prioritet (0 klick … 5 ny nivå). Ett större ljud dämpar mindre som redan låter, och ett litet
// ljud som kommer mitt i ett stort hörs bara svagt – så att två ljud aldrig krockar.
const SFX_DEFS = {};
function sfxDef(name, p, rev, play, gap = 30) { SFX_DEFS[name] = { p, rev, play, gap, gain: 1 }; }
// Nivåerna mellan ljuden (uppmätta med sfxRender), så att små ljud inte försvinner och stora inte tar över
function sfxGain(map) { for (const [n, g] of Object.entries(map)) if (SFX_DEFS[n]) SFX_DEFS[n].gain = g; }
function sfx(name, arg, opt = {}) {
  if (!opt.force && !sfxOn()) return false;
  if (document.hidden) return false;
  const def = SFX_DEFS[name];
  if (!def) return false;
  const now = performance.now();
  if (now - (SFX.last[name] || -1e9) < def.gap) return false;   // samma ljud flera gånger på en gång
  SFX.last[name] = now;
  const ac = sfxCtx();
  if (!ac) return false;
  const go = () => { try { sfxStart(def, arg); } catch (e) { console.warn("Ljud:", e); } };
  if (ac.state === "running") go(); else ac.resume().then(go, () => {});
  return true;
}
function sfxStart(def, arg) {
  const ac = SFX.ac, now = ac.currentTime;
  SFX.active = SFX.active.filter(a => a.end > now);
  const top = SFX.active.reduce((m, a) => Math.max(m, a.p), -1);
  let g = 1;
  if (top > def.p) { if (top - def.p >= 4) return; g = .4; }   // klick och tick hörs inte alls mitt i en ny nivå
  for (const a of SFX.active) if (a.p < def.p) { a.bus.gain.cancelScheduledValues(now); a.bus.gain.setTargetAtTime(a.g * .22, now, .03); }
  g *= def.gain;
  const bus = ac.createGain(); bus.gain.value = g;
  bus.connect(SFX.master);
  if (def.rev) { const s = ac.createGain(); s.gain.value = def.rev; bus.connect(s); s.connect(SFX.verbIn); }
  const x = { ac, t: now + .006, out: bus };
  const dur = def.play(x, arg) || .5;
  SFX.active.push({ p: def.p, end: x.t + dur, bus, g });
  setTimeout(() => { try { bus.disconnect(); } catch { /* redan bortkopplad */ } }, (dur + 2.5) * 1000);
  sfxIdleLater();
}
// Spelar in ett ljud utan högtalare (för test och felsökning): ger en AudioBuffer
async function sfxRender(name, arg, secs = 3) {
  const def = SFX_DEFS[name], OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  if (!def || !OAC) return null;
  const ac = new OAC(2, Math.floor(48000 * secs), 48000), ch = sfxChain(ac, sfxVolume());
  const saved = { ac: SFX.ac, master: SFX.master, verbIn: SFX.verbIn, noise: SFX.noise };
  Object.assign(SFX, { ac, ...ch });
  try {
    const bus = ac.createGain(); bus.gain.value = def.gain; bus.connect(ch.master);
    if (def.rev) { const s = ac.createGain(); s.gain.value = def.rev; bus.connect(s); s.connect(ch.verbIn); }
    def.play({ ac, t: .01, out: bus }, arg);
  } finally { Object.assign(SFX, saved); }
  return ac.startRendering();
}

// ---------- Instrument ----------
function sfxEnv(p, t, atk, peak, dur) {
  p.setValueAtTime(.0001, t);
  p.exponentialRampToValueAtTime(Math.max(peak, .0002), t + atk);
  p.exponentialRampToValueAtTime(.0001, t + Math.max(dur, atk + .01));
}
// En ton. to = glid till frekvens, lp = filter (mjukare ljud)
function sfxOsc(x, type, f, at, dur, vol, { to = 0, atk = .004, lp = 0, q = .7 } = {}) {
  const { ac } = x, t = x.t + at;
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur * .9);
  sfxEnv(g.gain, t, atk, vol, dur);
  let n = o;
  if (lp) { const fl = ac.createBiquadFilter(); fl.type = "lowpass"; fl.frequency.value = lp; fl.Q.value = q; o.connect(fl); n = fl; }
  n.connect(g); g.connect(x.out);
  o.start(t); o.stop(t + dur + .03);
}
// Klocka/glas (FM): en ljus attack som klingar ut till en ren ton
function sfxBell(x, f, at, dur, vol, { ratio = 3.01, index = 1, shine = 0 } = {}) {
  const { ac } = x, t = x.t + at;
  const car = ac.createOscillator(), mod = ac.createOscillator(), mg = ac.createGain(), g = ac.createGain();
  car.frequency.value = f; mod.frequency.value = f * ratio;
  const idx = f * index;
  mg.gain.setValueAtTime(idx, t);
  mg.gain.exponentialRampToValueAtTime(Math.max(.5, idx * .015), t + Math.min(dur * .7, .35));
  mod.connect(mg); mg.connect(car.frequency);
  sfxEnv(g.gain, t, .0025, vol, dur);
  car.connect(g); g.connect(x.out);
  car.start(t); mod.start(t); car.stop(t + dur + .03); mod.stop(t + dur + .03);
  if (shine) sfxOsc(x, "sine", f * 2, at, dur * .55, vol * shine, { atk: .003 });
}
// Marimba: grundton + övertoner som dör fort + ett litet anslag
function sfxMallet(x, f, at, dur, vol) {
  sfxOsc(x, "sine", f, at, dur, vol, { atk: .002 });
  sfxOsc(x, "sine", f * 3.98, at, dur * .22, vol * .32, { atk: .001 });
  sfxOsc(x, "sine", f * 9.2, at, .03, vol * .1, { atk: .001 });
}
// Brus: klick, sus och glitter. to = filtret glider (svisch)
function sfxNoise(x, at, dur, vol, { type = "bandpass", f = 3000, to = 0, q = 1, atk = .003 } = {}) {
  const { ac } = x, t = x.t + at;
  const src = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain();
  src.buffer = SFX.noise; src.loop = true;
  fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
  if (to) fl.frequency.exponentialRampToValueAtTime(to, t + dur);
  sfxEnv(g.gain, t, atk, vol, dur);
  src.connect(fl); fl.connect(g); g.connect(x.out);
  src.start(t, Math.random() * 1.2); src.stop(t + dur + .05);
}
// Dov smäll – ger tyngd åt stora händelser
function sfxThump(x, at, vol, f = 150, to = 45, dur = .28) { sfxOsc(x, "sine", f, at, dur, vol, { to, atk: .002 }); }
// Mjuk ackordmatta
function sfxPad(x, freqs, at, dur, vol, { atk = .06, lp = 2600 } = {}) {
  const { ac } = x, t = x.t + at;
  const fl = ac.createBiquadFilter(), g = ac.createGain();
  fl.type = "lowpass"; fl.frequency.setValueAtTime(lp, t); fl.frequency.exponentialRampToValueAtTime(lp * .35, t + dur);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + atk); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  fl.connect(g); g.connect(x.out);
  for (const f of freqs) for (const c of [-7, 7]) {
    const o = ac.createOscillator(), og = ac.createGain();
    o.type = "triangle"; o.frequency.value = f; o.detune.value = c; og.gain.value = 1 / (freqs.length * 2);
    o.connect(og); og.connect(fl); o.start(t); o.stop(t + dur + .05);
  }
}
// Brassig ackordstöt (sågtand genom ett filter som öppnar sig)
function sfxStab(x, freqs, at, dur, vol) {
  const { ac } = x, t = x.t + at;
  const fl = ac.createBiquadFilter(), g = ac.createGain();
  fl.type = "lowpass"; fl.Q.value = 1.6;
  fl.frequency.setValueAtTime(500, t); fl.frequency.exponentialRampToValueAtTime(3600, t + .06); fl.frequency.exponentialRampToValueAtTime(900, t + dur);
  sfxEnv(g.gain, t, .012, vol, dur);
  fl.connect(g); g.connect(x.out);
  for (const f of freqs) {
    const o = ac.createOscillator(), og = ac.createGain();
    o.type = "sawtooth"; o.frequency.value = f; o.detune.value = (Math.random() - .5) * 12; og.gain.value = 1 / freqs.length;
    o.connect(og); og.connect(fl); o.start(t); o.stop(t + dur + .03);
  }
}
// Glitter: snabba höga pling uppåt
function sfxSparkle(x, at, n, vol, base = 11) {
  for (let i = 0; i < n; i++) sfxBell(x, sfxPenta(base + i), at + i * .045, .28, vol * (1 - i / (n + 3)), { ratio: 4.01, index: .5 });
}
const sfxM = sfxHz;
// ---------- Större instrument (för Mythic och Legendary i kistor) ----------
// Kör "aaah": sågtänder med vibrato genom två formantfilter (vokalen a)
function sfxChoir(x, freqs, at, dur, vol, { atk = .12 } = {}) {
  const { ac } = x, t = x.t + at;
  const g = ac.createGain(); sfxEnv(g.gain, t, atk, vol, dur); g.connect(x.out);
  const f1 = ac.createBiquadFilter(), f2 = ac.createBiquadFilter();
  f1.type = f2.type = "bandpass"; f1.frequency.value = 800; f2.frequency.value = 1150; f1.Q.value = 5; f2.Q.value = 6;
  f1.connect(g); f2.connect(g);
  const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = 5.2; lg.gain.value = 9;
  lfo.connect(lg); lfo.start(t); lfo.stop(t + dur + .05);
  for (const f of freqs) for (const c of [-9, 0, 9]) {
    const o = ac.createOscillator(), og = ac.createGain();
    o.type = "sawtooth"; o.frequency.value = f; o.detune.value = c; lg.connect(o.detune);
    og.gain.value = 1.4 / (freqs.length * 3);
    o.connect(og); og.connect(f1); og.connect(f2); o.start(t); o.stop(t + dur + .05);
  }
}
// Trumpetton: sågtand som glider upp lite i början och ett filter som öppnar sig
function sfxBrass(x, f, at, dur, vol) {
  const { ac } = x, t = x.t + at;
  const g = ac.createGain(), fl = ac.createBiquadFilter();
  fl.type = "lowpass"; fl.Q.value = 2;
  fl.frequency.setValueAtTime(400, t); fl.frequency.exponentialRampToValueAtTime(3200, t + .05); fl.frequency.exponentialRampToValueAtTime(1300, t + dur);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .025);
  g.gain.setValueAtTime(vol, t + dur * .7); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  fl.connect(g); g.connect(x.out);
  for (const c of [-6, 6]) {
    const o = ac.createOscillator(); o.type = "sawtooth";
    o.frequency.setValueAtTime(f * .94, t); o.frequency.exponentialRampToValueAtTime(f, t + .04); o.detune.value = c;
    const og = ac.createGain(); og.gain.value = .5; o.connect(og); og.connect(fl); o.start(t); o.stop(t + dur + .03);
  }
}
// Cymbalkrasch: ljust brus med lång svans + metalliska toner
function sfxCrash(x, at, dur, vol) {
  sfxNoise(x, at, dur, vol, { type: "highpass", f: 6500, atk: .002 });
  sfxNoise(x, at, dur * .6, vol * .7, { type: "bandpass", f: 4200, q: .6, atk: .002 });
  [3150, 4870, 6420].forEach((f, i) => sfxOsc(x, "square", f, at, dur * .35, vol * .05, { atk: .001, lp: 9000 }));
}
// Trumvirvel som blir snabbare (virvelslag av brus)
function sfxRoll(x, at, dur, vol, { from = 9, to = 26 } = {}) {
  let t = 0, k = 0;
  while (t < dur) {
    const rate = from + (to - from) * (t / dur);
    sfxNoise(x, at + t, .06, vol * (.55 + .45 * t / dur) * (k % 2 ? .8 : 1), { f: 1900, q: .8, atk: .001 });
    sfxOsc(x, "triangle", 190, at + t, .04, vol * .3, { to: 150, atk: .001 });
    t += 1 / rate; k++;
  }
}
// Mullrande bas som växer (som en motor som varvar upp)
function sfxRumble(x, at, dur, vol, { f = 42, to = 70 } = {}) {
  const { ac } = x, t = x.t + at;
  const o = ac.createOscillator(), o2 = ac.createOscillator(), fl = ac.createBiquadFilter(), g = ac.createGain();
  o.type = "sawtooth"; o2.type = "sine";
  o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + dur);
  o2.frequency.setValueAtTime(f / 2, t); o2.frequency.exponentialRampToValueAtTime(to / 2, t + dur);
  fl.type = "lowpass"; fl.frequency.setValueAtTime(160, t); fl.frequency.exponentialRampToValueAtTime(520, t + dur); fl.Q.value = 3;
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + dur * .92); g.gain.exponentialRampToValueAtTime(.0001, t + dur + .08);
  o.connect(fl); o2.connect(fl); fl.connect(g); g.connect(x.out);
  o.start(t); o2.start(t); o.stop(t + dur + .1); o2.stop(t + dur + .1);
}

// ---------- Ljuden ----------
// Klick på knappar: kort och mjukt (som en riktig knapp)
// Sex varianter (originalet + 5), en slumpas fram vid varje klick (aldrig samma två gånger i rad)
const SFX_TAPS = [
  x => {   // originalet: ett kort "tick"
    sfxNoise(x, 0, .016, .14, { type: "highpass", f: 2500, atk: .001 });
    sfxOsc(x, "sine", 1500 * (1 + (Math.random() - .5) * .06), 0, .045, .09, { to: 900, atk: .001 });
  },
  x => {   // plopp
    sfxOsc(x, "sine", 620, 0, .05, .1, { to: 1150, atk: .001 });
    sfxNoise(x, 0, .012, .06, { f: 2200, q: 1.5, atk: .001 });
  },
  x => {   // träkloss
    sfxOsc(x, "triangle", 880, 0, .04, .1, { to: 760, atk: .001 });
    sfxOsc(x, "sine", 880 * 2.76, 0, .018, .035, { atk: .001 });
    sfxNoise(x, 0, .02, .08, { f: 1800, q: 2, atk: .001 });
  },
  x => {   // bubbla
    sfxOsc(x, "sine", 420, 0, .055, .1, { to: 1300, atk: .002 });
  },
  x => {   // glas
    sfxBell(x, 2350 * (1 + (Math.random() - .5) * .04), 0, .07, .09, { ratio: 3.5, index: .35 });
    sfxNoise(x, 0, .01, .06, { type: "highpass", f: 5000, atk: .001 });
  },
  x => {   // mjuk knapp
    sfxNoise(x, 0, .014, .12, { type: "highpass", f: 3200, atk: .001 });
    sfxOsc(x, "triangle", 340, 0, .045, .11, { to: 200, atk: .001 });
  }
];
let sfxTapLast = -1;
sfxDef("tap", 0, .04, x => {
  let i = Math.floor(Math.random() * SFX_TAPS.length);
  if (i === sfxTapLast) i = (i + 1 + Math.floor(Math.random() * (SFX_TAPS.length - 1))) % SFX_TAPS.length;
  sfxTapLast = i;
  SFX_TAPS[i](x);
  return .07;
}, 55);
// Välja ett svar eller en ordbricka (innan man rättar): träkloss
sfxDef("select", 0, .08, x => {
  const f = 760 * (1 + (Math.random() - .5) * .08);
  sfxOsc(x, "sine", f, 0, .09, .26, { to: f * .82, atk: .001 });
  sfxOsc(x, "triangle", f * 2.5, 0, .025, .05, { atk: .001 });
  return .1;
}, 45);
// Vända ett kort: luftigt svisch
sfxDef("flip", 0, .1, x => { sfxNoise(x, 0, .16, .22, { f: 900, to: 3600, q: 1.1, atk: .02 }); sfxOsc(x, "sine", 300, 0, .08, .04, { to: 520 }); return .18; }, 70);
// RÄTT: två ljusa toner uppåt (marimba + klocka). Högre för varje rätt i rad, och fylligare vid 5 och 10 i rad.
sfxDef("correct", 2, .28, (x, combo = 1) => {
  const i = Math.min(Math.max((combo | 0) - 1, 0), 7), d = Math.pow(2, ((Math.random() * 2 - 1) * 6) / 1200);
  const a = sfxPenta(i) * d, b = sfxPenta(i + 2) * d, v = 1 + i * .1;   // kombon ska kännas större för varje steg
  sfxNoise(x, 0, .012, .1, { type: "highpass", f: 5000, atk: .001 });
  sfxMallet(x, a, 0, .3, .28 * v); sfxBell(x, a, 0, .38, .09 * v, { index: .8 });
  sfxMallet(x, b, .075, .42, .32 * v); sfxBell(x, b, .075, .7, .15 * v, { index: .9, shine: .3 });
  if (combo >= 5) sfxBell(x, sfxPenta(i + 4) * d, .15, .6, .1, { ratio: 4.01, index: .6 });
  if (combo >= 10) sfxNoise(x, .12, .5, .04, { type: "highpass", f: 7500, atk: .05 });
  return .8;
}, 50);
// FEL: mjukt "bonk" nedåt (en liten ters ner) – tydligt men inte straffande. Tonerna ligger så högt
// att de hörs i en mobilhögtalare; den dova tonen under märks bara i hörlurar.
sfxDef("wrong", 2, .1, x => {
  sfxOsc(x, "triangle", 392, 0, .19, .27, { to: 370, lp: 2400, atk: .006 });
  sfxOsc(x, "triangle", 311, .11, .34, .3, { to: 277, lp: 2000, atk: .006 });
  sfxOsc(x, "sine", 156, .11, .3, .12, { to: 131 });
  return .5;
}, 60);
// Liten miss (fel par i para ihop eller memory)
sfxDef("nope", 1, .06, x => { sfxOsc(x, "triangle", 262, 0, .16, .2, { to: 233, lp: 1200 }); return .2; }, 80);
// Kombon spricker: glas som går sönder
sfxDef("shatter", 1, .22, x => {
  sfxNoise(x, 0, .22, .18, { type: "bandpass", f: 6500, q: .8, atk: .001 });
  for (let k = 0; k < 6; k++) sfxBell(x, 2200 + Math.random() * 2400, .015 + k * .028 + Math.random() * .02, .14 + Math.random() * .1, .045 + Math.random() * .035, { ratio: 5.43, index: 1.2 });
  return .45;
});
// Kombo-milstolpe (5, 10, 20 … i rad): arpeggio uppåt med sus – större för varje nivå
const SFX_TIER = { orange: 0, red: 1, purple: 2, rainbow: 3 };
sfxDef("milestone", 3, .38, (x, tier) => {
  const k = typeof tier === "number" ? tier : (SFX_TIER[tier] ?? 1), base = 2 + k;
  sfxNoise(x, 0, .38, .13, { f: 500, to: 5200, q: .9, atk: .05 });
  if (k >= 1) sfxThump(x, 0, .3, 120, 42, .3);
  for (let n = 0; n < 5; n++) { const f = sfxPenta(base + n), t = .04 + n * .052; sfxMallet(x, f, t, .3, .2 + n * .02); sfxBell(x, f, t, .35, .07, { index: .7 }); }
  const top = .04 + 5 * .052;
  sfxBell(x, sfxPenta(base + 5), top, 1, .2, { index: 1, shine: .3 });
  sfxBell(x, sfxPenta(base + 7), top, 1.1, .11, { ratio: 4.01, index: .6 });
  if (k >= 2) sfxNoise(x, top, 1, .045, { type: "highpass", f: 8000, atk: .08 });
  if (k >= 3) sfxSparkle(x, top + .1, 5, .07, 12);
  return top + 1.1;
});
// XP:n landar i XP-chippet
sfxDef("xp", 1, .2, x => { sfxBell(x, 2093, 0, .18, .08, { ratio: 4.01, index: .5 }); sfxBell(x, 3136, .045, .2, .045, { ratio: 4.01, index: .4 }); return .25; }, 110);
// Mynt (fler mynt = fler klirr)
sfxDef("coin", 1, .18, (x, n = 1) => {
  const times = Math.min(3, Math.max(1, Math.ceil((n | 0) / 10)));
  for (let k = 0; k < times; k++) {
    const t = k * .11;
    sfxOsc(x, "square", 988, t, .07, .065, { lp: 5000, atk: .001 });
    sfxOsc(x, "square", 1319, t + .065, .34, .065, { lp: 5000, atk: .001 });
    sfxBell(x, 2637, t + .065, .3, .035, { ratio: 4.01, index: .4 });
  }
  return .45 + times * .11;
}, 90);
// Stjärnorna på klar-skärmen (den tredje är störst)
sfxDef("star", 3, .4, (x, i = 0) => {
  const f = [sfxM(88), sfxM(91), sfxM(96)][Math.min(2, i | 0)];
  sfxMallet(x, f / 2, 0, .3, .16); sfxBell(x, f, 0, .9, .2, { index: 1.1, shine: .35 });
  sfxNoise(x, .02, .35, .035, { type: "highpass", f: 7000 });
  if (i >= 2) { sfxPad(x, [sfxM(72), sfxM(76), sfxM(79), sfxM(84)], .05, 1.3, .07); sfxThump(x, 0, .22, 110, 45); sfxSparkle(x, .15, 4, .06, 11); }
  return i >= 2 ? 1.4 : .95;
}, 100);
// KLAR: arpeggio + ackord + glitter. share = andel rätt – ett sämre resultat ger en lugnare, uppmuntrande variant.
sfxDef("complete", 3, .42, (x, share = 1) => {
  const good = share >= .5;
  [sfxM(72), sfxM(76), sfxM(79), sfxM(84)].forEach((f, n) => { sfxMallet(x, f, n * .085, .35, good ? .26 : .18); sfxBell(x, f, n * .085, .5, good ? .09 : .05, { index: .8 }); });
  const t2 = 4 * .085;
  if (!good) { sfxPad(x, [sfxM(60), sfxM(64), sfxM(67)], t2, 1.2, .07); sfxBell(x, sfxM(79), t2, .9, .07, { index: .7 }); return t2 + 1.3; }
  sfxThump(x, t2, .24, 120, 45, .3);
  sfxPad(x, [sfxM(60), sfxM(64), sfxM(67), sfxM(72)], t2, 1.6, .09);
  [sfxM(84), sfxM(88), sfxM(91)].forEach(f => sfxBell(x, f, t2, 1.3, .09, { index: .9 }));
  sfxBell(x, sfxM(96), t2 + .14, 1, .07, { ratio: 4.01, index: .6, shine: .3 });
  if (share >= .9) sfxSparkle(x, t2 + .25, 6, .065, 11);
  sfxNoise(x, t2, 1.1, .03, { type: "highpass", f: 8000, atk: .1 });
  return t2 + 1.7;
});
// Inte godkänt (slut på hjärtan, testet gick inte): lugnt och snällt – inte hånfullt
sfxDef("fail", 3, .3, x => {
  [sfxM(67), sfxM(64), sfxM(60)].forEach((f, n) => sfxOsc(x, "triangle", f, n * .2, .45, .2, { lp: 1600, atk: .01 }));
  sfxPad(x, [sfxM(57), sfxM(60), sfxM(64)], .55, 1.1, .06);
  return 1.7;
});
// NY NIVÅ: uppsving, dov smäll, brassiga ackord och klockor
sfxDef("levelup", 5, .45, x => {
  sfxNoise(x, 0, .5, .11, { f: 300, to: 6000, q: .8, atk: .3 });
  sfxOsc(x, "sine", 220, 0, .48, .05, { to: 880, atk: .25 });
  const t = .5;
  sfxThump(x, t, .36, 130, 40, .4);
  sfxStab(x, [sfxM(67), sfxM(71), sfxM(74)], t, .16, .1);
  sfxStab(x, [sfxM(72), sfxM(76), sfxM(79), sfxM(84)], t + .17, 1.4, .11);
  sfxPad(x, [sfxM(60), sfxM(67), sfxM(72)], t + .17, 1.8, .07);
  [sfxM(84), sfxM(88), sfxM(91), sfxM(96)].forEach((f, n) => sfxBell(x, f, t + .17 + n * .07, .9, .12, { index: 1, shine: .25 }));
  sfxSparkle(x, t + .5, 6, .055, 12);
  sfxNoise(x, t + .17, 1.4, .035, { type: "highpass", f: 8000, atk: .15 });
  return t + 2;
});
// Nytt märke: klockspel uppåt
sfxDef("achievement", 4, .45, x => {
  [sfxM(91), sfxM(96), sfxM(100), sfxM(103)].forEach((f, n) => sfxBell(x, f, n * .09, n === 3 ? 1.2 : .6, n === 3 ? .15 : .12, { ratio: 3.5, index: .7, shine: .2 }));
  sfxPad(x, [sfxM(72), sfxM(76), sfxM(79)], .27, 1.2, .05);
  sfxNoise(x, .27, 1, .03, { type: "highpass", f: 8000, atk: .1 });
  return 1.5;
});
// Ett kort är fullt inlärt (guld)
sfxDef("mastered", 3, .4, x => { sfxBell(x, sfxM(88), 0, 1, .15, { shine: .3 }); sfxBell(x, sfxM(95), 0, 1, .09, { ratio: 4.01, index: .6 }); sfxSparkle(x, .12, 5, .065, 12); return 1.1; });
// Dagsmålet nått: "ta-da!"
sfxDef("goal", 4, .4, x => {
  sfxNoise(x, 0, .25, .09, { f: 600, to: 4000, atk: .08 });
  sfxStab(x, [sfxM(67), sfxM(71), sfxM(74), sfxM(79)], .05, .16, .1);
  sfxThump(x, .25, .3);
  sfxStab(x, [sfxM(72), sfxM(76), sfxM(79), sfxM(84)], .25, 1.2, .11);
  [sfxM(84), sfxM(88), sfxM(91)].forEach((f, n) => sfxBell(x, f, .25 + n * .06, .9, .1, { index: .9 }));
  return 1.6;
});
// Streaken växer (dagens första övning): en flamma som tar fyr + ett varmt ackord
sfxDef("streak", 4, .35, x => {
  sfxNoise(x, 0, .6, .19, { type: "lowpass", f: 300, to: 2800, q: .9, atk: .12 });
  for (let k = 0; k < 7; k++) sfxNoise(x, .05 + Math.random() * .45, .02, .08 + Math.random() * .07, { type: "highpass", f: 3000, atk: .001 });
  sfxPad(x, [sfxM(65), sfxM(69), sfxM(72)], .3, 1.2, .08);
  [sfxM(77), sfxM(81), sfxM(84), sfxM(89)].forEach((f, n) => sfxBell(x, f, .3 + n * .08, .7, .11, { index: .9 }));
  return 1.6;
});
// Tappat ett hjärta
sfxDef("heart", 2, .2, x => {
  sfxNoise(x, 0, .05, .18, { type: "highpass", f: 2500, atk: .001 });
  sfxOsc(x, "triangle", 523, 0, .4, .2, { to: 196, lp: 2000 });
  sfxOsc(x, "sine", 392, .05, .45, .09, { to: 147 });
  return .55;
});
// Ny nivå eller plattform upplåst: ett lås som klickar och glitter uppåt
sfxDef("unlock", 3, .35, x => {
  sfxNoise(x, 0, .03, .1, { f: 2200, q: 3, atk: .001 }); sfxNoise(x, .07, .03, .08, { f: 1600, q: 3, atk: .001 });
  [7, 9, 10, 12].forEach((i, n) => sfxBell(x, sfxPenta(i), .12 + n * .06, .5, .11, { index: .8 }));
  sfxNoise(x, .2, .6, .03, { type: "highpass", f: 8000 });
  return .9;
});
// Bläckfisken dyker upp med något: "bloop"
sfxDef("popup", 1, .14, x => { sfxOsc(x, "sine", 420, 0, .13, .15, { to: 880, atk: .004 }); sfxBell(x, 1320, .05, .25, .045, { index: .5 }); return .3; }, 200);
// Köp i butiken: "katsching"
sfxDef("buy", 3, .3, x => {
  sfxNoise(x, 0, .06, .15, { f: 5200, q: 4, atk: .001 });
  sfxOsc(x, "square", 988, 0, .07, .065, { lp: 5000 }); sfxOsc(x, "square", 1319, .065, .3, .065, { lp: 5000 });
  sfxBell(x, sfxM(100), .12, 1, .15, { ratio: 3.5, index: 1.2, shine: .3 }); sfxBell(x, sfxM(105), .12, .8, .07, { ratio: 4.01, index: .6 });
  return 1.2;
});
// En uppgradering slår till (t.ex. kombo-skölden)
sfxDef("powerup", 2, .3, x => { sfxOsc(x, "triangle", 330, 0, .3, .11, { to: 1320, atk: .02 }); [9, 11, 12].forEach((i, n) => sfxBell(x, sfxPenta(i), .2 + n * .05, .5, .09, { index: .8 })); return .8; });
// Kort tillagt: "plopp" + pling
sfxDef("add", 1, .18, x => { sfxOsc(x, "sine", 520, 0, .08, .19, { to: 1040, atk: .003 }); sfxBell(x, sfxM(91), .05, .35, .07, { index: .6 }); return .4; }, 80);
// Borttaget: svisch nedåt
sfxDef("delete", 1, .1, x => { sfxNoise(x, 0, .2, .15, { f: 3200, to: 500, q: 1, atk: .01 }); sfxOsc(x, "sine", 600, 0, .14, .05, { to: 300 }); return .25; }, 120);
// Små tick när siffror räknas upp (k = 0 … 1 → högre ton)
sfxDef("tick", 0, 0, (x, k = 0) => { sfxOsc(x, "sine", 1100 + 1100 * Math.min(1, k), 0, .035, .06, { atk: .001 }); return .05; }, 40);
// Timern är klar: en mjuk klocka som ringer två gånger
sfxDef("alarm", 5, .3, x => { [0, .32, .64, 1.4, 1.72, 2.04].forEach((t, n) => sfxBell(x, n < 3 ? sfxM(81) : sfxM(84), t, .6, .28, { ratio: 3.5, index: 1, shine: .2 })); return 2.7; });
// Kistor: släpps, skakar, öppnas, saker flyger ut, spänning och avslöjande (större för sällsyntare saker)
sfxDef("chest", 3, .3, (x, o = {}) => {
  const lvl = o.lvl | 0;
  switch (o.kind) {
    case "drop": sfxThump(x, 0, .8, 140, 40, .35); sfxNoise(x, 0, .14, .36, { type: "lowpass", f: 900, atk: .001 }); sfxOsc(x, "triangle", 330, 0, .1, .22, { to: 190 }); return .4;
    case "thud":
      sfxThump(x, 0, .58, 110 + lvl * 25, 50, .22); sfxNoise(x, 0, .07, .27, { f: 1300, q: 3, atk: .001 });
      sfxOsc(x, "triangle", 300 + lvl * 40, 0, .08, .16, { to: 200 + lvl * 30 });
      for (let k = 0; k < 3; k++) sfxNoise(x, .03 + k * .03, .012, .045, { type: "highpass", f: 4000, atk: .001 });
      return .3;
    case "open":
      sfxOsc(x, "sawtooth", 130, 0, .38, .05, { to: 240, lp: 1100, q: 6 });
      sfxNoise(x, .25, .5, .14, { f: 600, to: 6000, atk: .05 });
      [sfxM(72), sfxM(76), sfxM(79), sfxM(84)].forEach((f, n) => sfxBell(x, f, .3 + n * .07, .7, .13, { index: .9 }));
      sfxNoise(x, .45, .9, .035, { type: "highpass", f: 8000 });
      return 1.4;
    case "out": sfxOsc(x, "sine", 420, 0, .16, .13, { to: 940 }); sfxNoise(x, 0, .14, .05, { f: 1500, to: 4500 }); return .2;
    case "coin": return SFX_DEFS.coin.play(x, 1);
    case "tease":
      for (let k = 0; k < 6; k++) sfxThump(x, k * (.12 - k * .01), .13 + k * .03, 160 + k * 30 + lvl * 20, 90, .1);
      sfxOsc(x, "triangle", 220 + lvl * 40, 0, .6, .05, { to: 660 + lvl * 80, atk: .2 });
      return .7;
    // Laddning innan något sällsynt vänds: ett svep uppåt. Mythic: + mullrande bas. Legendary: + trumvirvel och ett högt "skrik" som stiger
    case "charge": {
      const dur = .45 + Math.max(0, lvl - 3) * .45;
      sfxOsc(x, "sawtooth", 98, 0, dur, .045, { to: 98 * (2 + Math.max(0, lvl - 3)), lp: 1800, q: 5, atk: dur * .85 });
      sfxNoise(x, 0, dur, .07, { f: 500, to: 5200 + lvl * 400, atk: dur * .9 });
      if (lvl >= 4) sfxRumble(x, 0, dur, lvl >= 5 ? .22 : .15);
      if (lvl >= 5) {
        sfxRoll(x, .05, dur - .05, .09);
        sfxOsc(x, "sawtooth", 392, dur * .25, dur * .78, .03, { to: 1760, lp: 4200, q: 3, atk: dur * .7 });
        sfxOsc(x, "triangle", 784, dur * .3, dur * .72, .035, { to: 2637, atk: dur * .7 });
      }
      return dur + .1;
    }
    // Smällen när kortet vänds: djup boom. Mythic: + krasch och mörk kör. Legendary: explosion, krasch, kör i dur,
    // en segerfanfar och glitter som klingar ut
    case "boom": {
      const k = Math.max(0, lvl - 3);
      sfxThump(x, 0, .9, 120, 32, .55 + k * .2);
      sfxNoise(x, 0, .45 + k * .3, .26, { type: "lowpass", f: 2600, to: 280, atk: .001 });
      if (lvl === 4) {
        sfxCrash(x, .01, 1.6, .09);
        sfxChoir(x, [sfxM(57), sfxM(64), sfxM(69)], .02, 1.5, .12);
        sfxStab(x, [sfxM(57), sfxM(60), sfxM(64), sfxM(69)], .04, 1.1, .08);
        return 1.8;
      }
      if (lvl >= 5) {
        // Explosionen
        sfxThump(x, 0, 1, 70, 24, 1.2);
        sfxNoise(x, 0, 1.4, .3, { type: "lowpass", f: 1400, to: 120, atk: .001 });
        sfxCrash(x, .01, 2.6, .11);
        // Kören "aaah" (C-dur) och ett brassackord
        sfxChoir(x, [sfxM(60), sfxM(64), sfxM(67), sfxM(72)], .05, 2.4, .14, { atk: .18 });
        sfxStab(x, [sfxM(48), sfxM(60), sfxM(64), sfxM(67), sfxM(72)], .05, 1.4, .09);
        // Segerfanfaren: ta-ta-ta-taaa
        const fan = [[67, .42, .13], [72, .56, .13], [76, .70, .13], [79, .84, 1.1]];
        for (const [m, at, d] of fan) { sfxBrass(x, sfxM(m), at, d, .085); sfxBrass(x, sfxM(m - 12), at, d, .05); }
        sfxThump(x, .84, .5, 100, 40, .4);
        sfxCrash(x, .84, 1.8, .06);
        // Glitter och klingande mynt medan kortet syns
        sfxSparkle(x, .3, 12, .08, 14);
        sfxSparkle(x, 1.3, 10, .06, 15);
        sfxSparkle(x, 2.1, 8, .045, 16);
        for (let i = 0; i < 6; i++) sfxBell(x, sfxPenta(16 + (i % 3)), 1.0 + i * .22, .4, .05, { ratio: 4.01, index: .7, shine: .2 });
        return 3.2;
      }
      return 1.2;
    }
    // 🌌 Kosmisk (cosmic.js): stjärnorna dras ihop – djup svällande ton, rymdglitter som stiger och ett mullrande sug
    case "cosmic-charge": {
      const d = 2.2;
      sfxOsc(x, "sine", 38, 0, d, .32, { to: 92, atk: d * .9 });
      sfxOsc(x, "sawtooth", 55, .2, d - .2, .035, { to: 220, lp: 900, q: 8, atk: d * .8 });
      sfxNoise(x, .1, d - .1, .08, { f: 300, to: 7000, q: 2, atk: d * .9 });
      sfxRumble(x, .3, d - .3, .24);
      for (let k = 0; k < 9; k++) sfxBell(x, sfxPenta(8 + k), .2 + k * .2, .5, .03 + k * .004, { ratio: 3.01, index: .6, shine: .3 });
      sfxOsc(x, "triangle", 880, d * .45, d * .55, .03, { to: 3520, atk: d * .5 });
      return d + .05;
    }
    // Big bang: enorm smäll, krasch, en svävande kör (C-dur med 7:a och 9:a), djup drön och klockor som klättrar uppåt
    case "cosmic-boom": {
      sfxThump(x, 0, 1.4, 64, 18, 1.4);
      sfxThump(x, .05, 1, 110, 30, .7);
      sfxNoise(x, 0, 2, .34, { type: "lowpass", f: 3200, to: 90, atk: .001 });
      sfxCrash(x, .02, 3.4, .13);
      sfxRumble(x, 0, 2.6, .3);
      sfxChoir(x, [sfxM(48), sfxM(55), sfxM(64), sfxM(71), sfxM(74)], .15, 3.6, .16, { atk: .5 });
      sfxChoir(x, [sfxM(76), sfxM(79), sfxM(83)], .6, 3, .07, { atk: .8 });
      sfxOsc(x, "sine", 65.4, .1, 3.6, .2, { atk: .3 });
      const up = [60, 64, 67, 71, 74, 76, 79, 83, 86, 88];
      up.forEach((m, i) => sfxBell(x, sfxM(m), .5 + i * .11, 1.2, .07, { index: .9, shine: .3 }));
      sfxSparkle(x, .4, 14, .08, 15);
      sfxSparkle(x, 1.6, 12, .06, 16);
      sfxSparkle(x, 2.8, 10, .045, 17);
      return 4;
    }
    case "reveal": {
      const n = Math.min(7, lvl + 2);
      for (let k = 0; k < n; k++) { const f = sfxPenta(5 + k); sfxMallet(x, f, k * .065, .35, .2); sfxBell(x, f, k * .065, .5, .08, { index: .8 }); }
      const t = n * .065;
      if (lvl >= 2) sfxBell(x, sfxPenta(6 + n), t, 1, .13, { shine: .3 });
      if (lvl >= 3) sfxPad(x, [sfxM(72), sfxM(76), sfxM(79)], t, 1.3, .08);
      if (lvl >= 4) { sfxThump(x, t, .3); sfxStab(x, [sfxM(72), sfxM(76), sfxM(79), sfxM(84)], t, 1.2, .09); }
      if (lvl >= 5) { sfxSparkle(x, t + .15, 7, .07, 12); sfxNoise(x, t, 1.3, .045, { type: "highpass", f: 8000, atk: .1 }); }
      return t + 1.4;
    }
  }
  return .3;
}, 0);
// Ny kista! En trälåda som landar och ett glittrande "ta-da". lvl 1 = popupen i övningen, 0 = siffran på kistbubblan räknas upp
sfxDef("chestGet", 3, .32, (x, lvl = 1) => {
  sfxThump(x, 0, .55, 150, 50, .26); sfxNoise(x, 0, .08, .2, { f: 1200, q: 2, atk: .001 });
  sfxOsc(x, "triangle", 290, 0, .09, .14, { to: 210 });
  const notes = lvl ? [sfxM(79), sfxM(84), sfxM(88), sfxM(91)] : [sfxM(84), sfxM(91)];
  notes.forEach((f, n) => { sfxMallet(x, f, .08 + n * .07, .3, .17); sfxBell(x, f, .08 + n * .07, .55, .08, { index: .8, shine: .2 }); });
  const t = .08 + notes.length * .07;
  if (lvl) { sfxBell(x, sfxM(96), t, .9, .07, { ratio: 4.01, index: .6, shine: .3 }); sfxNoise(x, t, .7, .028, { type: "highpass", f: 8000, atk: .05 }); }
  return t + (lvl ? .9 : .5);
}, 120);
// XP-kulor som landar i kistmätaren: små ljusa plopp, tonen går uppåt (k = 0 … 1)
sfxDef("xpOrb", 0, .12, (x, k = 0) => {
  const f = sfxPenta(9 + Math.round(Math.min(1, k) * 6));
  sfxBell(x, f, 0, .16, .1, { ratio: 4.01, index: .4 }); sfxOsc(x, "sine", f / 2, 0, .06, .06, { atk: .001 });
  return .18;
}, 45);
// Krita på tavlan (läraren skriver): korta, ljusa skrap. d = hur länge (sekunder)
sfxDef("chalk", 0, .05, (x, d = .5) => {
  const dur = Math.max(.12, Math.min(1.2, Number(d) || .5)), n = Math.max(2, Math.round(dur * 11));
  for (let i = 0; i < n; i++) {
    const at = i * dur / n + Math.random() * .02, len = .03 + Math.random() * .05;
    sfxNoise(x, at, len, .022 + Math.random() * .014, { f: 2600 + Math.random() * 2200, q: 1.6, atk: .006 });
  }
  return dur + .05;
}, 60);
// Blyertspenna på papper (klassrummet): kort, mjukt och ljust skrap
sfxDef("pencil", 0, .04, (x, d = .25) => {
  const dur = Math.max(.08, Math.min(.9, Number(d) || .25)), n = Math.max(2, Math.round(dur * 14));
  for (let i = 0; i < n; i++) {
    const at = i * dur / n + Math.random() * .015, len = .02 + Math.random() * .035;
    sfxNoise(x, at, len, .011 + Math.random() * .008, { f: 4200 + Math.random() * 2600, q: 2.2, atk: .004 });
  }
  return dur + .04;
}, 40);
// Ett nytt papper läggs fram: ett mjukt prassel
sfxDef("paper", 0, .06, x => {
  sfxNoise(x, 0, .26, .05, { type: "lowpass", f: 2400, to: 500, atk: .02 });
  for (let i = 0; i < 5; i++) sfxNoise(x, .03 + i * .045 + Math.random() * .02, .025, .025, { f: 3200 + Math.random() * 2000, q: 1.4, atk: .003 });
  return .32;
}, 120);
// Skolklockan när en lektion börjar: en mjuk ding-dong-dong
sfxDef("bell", 2, .35, x => {
  [[79, 0], [76, .42], [72, .84]].forEach(([m, t]) => sfxBell(x, sfxM(m), t, 1.4, .1, { ratio: 2.76, index: .9, shine: .25 }));
  return 2.3;
}, 400);
// Råa toner (för äldre anrop, t.ex. röstlägets "svaret är tömt")
sfxDef("raw", 1, .1, (x, o = {}) => { sfxOsc(x, o.type || "triangle", o.f || 440, o.start || 0, o.dur || .2, o.vol || .1, { to: o.f2 || 0, atk: .01 }); return (o.start || 0) + (o.dur || .2); }, 0);

sfxGain({ star: 1.8, coin: 1.6, popup: 1.5, add: 1.5, delete: 1.5, flip: 1.4, nope: 1.6, heart: 1.6, shatter: 1.3, mastered: 1.3,
  achievement: 1.3, streak: 1.4, powerup: 1.3, tick: 1.5, levelup: 1.3, chestGet: 1.3, xpOrb: 1.7 });

// ---------- Igång ----------
// Mobilen kräver ett tryck innan ljud får spelas: ljudmotorn startas vid första trycket.
// Klick på knappar ger ett mjukt "klick" – utom på svarsknappar, som har egna ljud.
const SFX_TAP = "button, .chip, .btn, [role=button]";
const SFX_TAP_SKIP = ".mc-opt, .adv-opt, .adv-tile, .adv-mtile, .mtile, .exr-opt, .opt, .card, .flipcard, .swipe-card, .sm-self button, #fxSoundTest, .sfx-vol button";
(function sfxInit() {
  const unlock = () => {
    if (!sfxOn()) return;
    const ac = sfxCtx();
    if (ac && ac.state !== "running") ac.resume().catch(() => {});
    sfxIdleLater();
  };
  // iPhone släpper bara fram ljud efter ett "riktigt" tryck (touchend/klick) – lyssna på alla
  for (const ev of ["pointerdown", "pointerup", "touchend", "click"]) document.addEventListener(ev, unlock, { capture: true, passive: true });
  document.addEventListener("keydown", unlock, true);
  document.addEventListener("visibilitychange", () => { if (document.hidden && SFX.ac && SFX.ac.state === "running") SFX.ac.suspend().catch(() => {}); });
  document.addEventListener("click", e => {
    if (!sfxTapOn() || !sfxOn()) return;
    const b = e.target.closest?.(SFX_TAP);
    if (!b || b.disabled || b.closest(SFX_TAP_SKIP)) return;
    sfx("tap");
  }, true);
})();
