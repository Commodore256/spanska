"use strict";
// =====================================================================
//  📄 Läser texten i en PDF direkt i appen – utan AI
//  Fungerar för PDF:er med riktig text (utskrifter från webbsidor, Word,
//  Glosor.eu …). Inskannade PDF:er (bara bilder) ger ingen text – då
//  används AI-avläsningen som förut. Packar upp sidorna med webbläsarens
//  DecompressionStream, översätter tecknen med PDF:ens egna tabeller
//  (ToUnicode) och bygger rader efter var tecknen står. Stort mellanrum på
//  en rad blir en tabb – då hamnar t.ex. fråga och svar i var sin kolumn.
// =====================================================================
function pdfLatin1(u8, a = 0, b = u8.length) {
  let s = "";
  for (let i = a; i < b; i += 32768) s += String.fromCharCode.apply(null, u8.subarray(i, Math.min(b, i + 32768)));
  return s;
}
async function pdfInflate(bytes) {
  if (typeof DecompressionStream === "undefined") throw new Error("ingen DecompressionStream");
  const s = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate"));
  return new Uint8Array(await new Response(s).arrayBuffer());
}
// Plockar ut en hel << … >> efter en nyckel (klarar nästlade ordböcker)
function pdfSub(str, key) {
  const i = str.search(new RegExp("/" + key + "(?![A-Za-z])"));
  if (i < 0) return null;
  let j = i + key.length + 1;
  while (/\s/.test(str[j])) j++;
  if (str[j] !== "<" || str[j + 1] !== "<") return null;
  let depth = 0;
  for (let k = j; k < str.length - 1; k++) {
    if (str[k] === "<" && str[k + 1] === "<") { depth++; k++; }
    else if (str[k] === ">" && str[k + 1] === ">") { depth--; k++; if (!depth) return str.slice(j, k + 1); }
  }
  return null;
}
const pdfRef = (str, key) => { const m = str && str.match(new RegExp("/" + key + "\\s+(\\d+)\\s+\\d+\\s+R")); return m ? Number(m[1]) : null; };
const pdfRefs = (str, key) => {
  if (!str) return [];
  const one = pdfRef(str, key); if (one !== null) return [one];
  const m = str.match(new RegExp("/" + key + "\\s*\\[([^\\]]*)\\]"));
  return m ? [...m[1].matchAll(/(\d+)\s+\d+\s+R/g)].map(x => Number(x[1])) : [];
};

async function pdfParse(buf) {
  const u8 = new Uint8Array(buf), S = pdfLatin1(u8), objs = new Map();
  const re = /(\d+)\s+(\d+)\s+obj\b/g;
  let m;
  const starts = [];
  while ((m = re.exec(S))) starts.push({ num: Number(m[1]), at: m.index + m[0].length });
  for (let k = 0; k < starts.length; k++) {
    const { num, at } = starts[k];
    const end = S.indexOf("endobj", at);
    const lim = end < 0 ? (starts[k + 1]?.at ?? S.length) : end;
    const si = S.indexOf("stream", at);
    let dict = S.slice(at, lim), data = null;
    if (si >= 0 && si < lim) {
      dict = S.slice(at, si);
      let ds = si + 6;
      if (S[ds] === "\r") ds++;
      if (S[ds] === "\n") ds++;
      let len = Number((dict.match(/\/Length\s+(\d+)(?!\s+\d+\s+R)/) || [])[1]);
      let de = len > 0 && ds + len <= S.length ? ds + len : S.indexOf("endstream", ds);
      if (de < 0) de = lim;
      data = u8.subarray(ds, de);
    }
    objs.set(num, { dict, data });
  }
  // Längder som är egna objekt ("/Length 12 0 R")
  for (const o of objs.values()) {
    const lr = o.data && o.dict.match(/\/Length\s+(\d+)\s+\d+\s+R/);
    if (lr) {
      const n = Number((objs.get(Number(lr[1]))?.dict || "").trim());
      if (n > 0) { const off = o.data.byteOffset; o.data = new Uint8Array(u8.buffer, off, Math.min(n, u8.length - off)); }
    }
  }
  const decoded = async o => {
    if (!o || !o.data) return null;
    if (o.dec) return o.dec;
    if (/\/Filter\s*\/FlateDecode|\/Filter\s*\[\s*\/FlateDecode\s*\]/.test(o.dict)) { try { o.dec = await pdfInflate(o.data); } catch { o.dec = new Uint8Array(0); } }
    else if (/\/Filter/.test(o.dict)) o.dec = new Uint8Array(0);   // bilder m.m. – behövs inte
    else o.dec = o.data;
    return o.dec;
  };
  // Objekt som ligger packade i objektströmmar (vanligt i PDF:er från Word)
  for (const o of [...objs.values()]) {
    if (!/\/Type\s*\/ObjStm/.test(o.dict)) continue;
    const d = await decoded(o); if (!d) continue;
    const txt = pdfLatin1(d), first = Number((o.dict.match(/\/First\s+(\d+)/) || [])[1]) || 0, n = Number((o.dict.match(/\/N\s+(\d+)/) || [])[1]) || 0;
    const nums = txt.slice(0, first).trim().split(/\s+/).map(Number);
    for (let k = 0; k < n; k++) {
      const num = nums[2 * k], off = nums[2 * k + 1], next = k + 1 < n ? nums[2 * k + 3] : txt.length - first;
      if (!objs.has(num)) objs.set(num, { dict: txt.slice(first + off, first + next), data: null });
    }
  }
  return { objs, decoded };
}

// ToUnicode-tabell: kod → text
function pdfCmap(txt) {
  const map = new Map();
  let bytes = 0;
  const cs = txt.match(/begincodespacerange\s*<([0-9a-fA-F]+)>/);
  if (cs) bytes = cs[1].length / 2;
  const hex2str = h => { let s = ""; for (let i = 0; i + 3 < h.length + 1; i += 4) s += String.fromCharCode(parseInt(h.slice(i, i + 4), 16)); return s; };
  for (const blk of txt.matchAll(/beginbfchar([\s\S]*?)endbfchar/g))
    for (const p of blk[1].matchAll(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]*)>/g)) { map.set(parseInt(p[1], 16), hex2str(p[2])); bytes = bytes || p[1].length / 2; }
  for (const blk of txt.matchAll(/beginbfrange([\s\S]*?)endbfrange/g)) {
    for (const p of blk[1].matchAll(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>\s*(<[0-9a-fA-F]*>|\[[^\]]*\])/g)) {
      const lo = parseInt(p[1], 16), hi = parseInt(p[2], 16);
      bytes = bytes || p[1].length / 2;
      if (p[3][0] === "[") { const arr = [...p[3].matchAll(/<([0-9a-fA-F]*)>/g)].map(x => hex2str(x[1])); for (let c = lo; c <= hi && c - lo < arr.length; c++) map.set(c, arr[c - lo]); }
      else { const base = p[3].slice(1, -1); const head = hex2str(base.slice(0, -4)), last = parseInt(base.slice(-4), 16); for (let c = lo; c <= hi && c - lo < 65536; c++) map.set(c, head + String.fromCharCode(last + c - lo)); }
    }
  }
  return { map, bytes: bytes || 1 };
}

// Sträng i innehållet → text (med fontens tabell, annars som Latin-1)
function pdfDecodeStr(raw, font) {
  if (!font || !font.cmap) return raw.replace(/[\x00-\x08\x0e-\x1f]/g, "");
  const { map, bytes } = font.cmap;
  let s = "";
  for (let i = 0; i + bytes <= raw.length; i += bytes) {
    let code = 0;
    for (let k = 0; k < bytes; k++) code = code * 256 + raw.charCodeAt(i + k);
    s += map.has(code) ? map.get(code) : (bytes === 1 ? String.fromCharCode(code) : "");
  }
  return s;
}

// Läser ett innehållsflöde: ger textbitar med position
function pdfRunContent(txt, fonts, out, base) {
  let i = 0, font = null, size = 10, tm = [1, 0, 0, 1, 0, 0], lm = [1, 0, 0, 1, 0, 0], lead = 0;
  const st = [];
  const push = s => { if (s) out.push({ s, x: tm[4], y: tm[5], size: Math.abs(size * (tm[3] || 1)) || 10, o: base + out.length }); };
  const n = txt.length;
  while (i < n) {
    const c = txt[i];
    if (c === "%") { while (i < n && txt[i] !== "\n" && txt[i] !== "\r") i++; continue; }
    if (/\s/.test(c)) { i++; continue; }
    if (c === "(") {   // litteral sträng
      let depth = 1, s = ""; i++;
      while (i < n && depth) {
        const ch = txt[i];
        if (ch === "\\") {
          const nx = txt[i + 1];
          const esc = { n: "\n", r: "\r", t: "\t", b: "\b", f: "\f", "(": "(", ")": ")", "\\": "\\" }[nx];
          if (esc !== undefined) { s += esc; i += 2; continue; }
          const oct = txt.slice(i + 1, i + 4).match(/^[0-7]{1,3}/);
          if (oct) { s += String.fromCharCode(parseInt(oct[0], 8)); i += 1 + oct[0].length; continue; }
          i += 2; continue;
        }
        if (ch === "(") depth++; else if (ch === ")") { depth--; if (!depth) { i++; break; } }
        s += ch; i++;
      }
      st.push({ str: s }); continue;
    }
    if (c === "<" && txt[i + 1] !== "<") {   // hex-sträng
      const e = txt.indexOf(">", i); let h = txt.slice(i + 1, e).replace(/\s/g, "");
      if (h.length % 2) h += "0";
      let s = ""; for (let k = 0; k < h.length; k += 2) s += String.fromCharCode(parseInt(h.slice(k, k + 2), 16));
      st.push({ str: s }); i = e + 1; continue;
    }
    if (c === "[") { st.push("["); i++; continue; }
    if (c === "]") { const arr = []; while (st.length && st[st.length - 1] !== "[") arr.unshift(st.pop()); st.pop(); st.push({ arr }); i++; continue; }
    if (c === "<" && txt[i + 1] === "<") { let d = 0; while (i < n) { if (txt[i] === "<" && txt[i + 1] === "<") { d++; i += 2; } else if (txt[i] === ">" && txt[i + 1] === ">") { d--; i += 2; if (!d) break; } else i++; } st.push(null); continue; }
    if (c === "/") { let j = i + 1; while (j < n && !/[\s/\[\]()<>{}%]/.test(txt[j])) j++; st.push({ name: txt.slice(i + 1, j) }); i = j; continue; }
    if (/[-+.\d]/.test(c)) { let j = i + 1; while (j < n && /[\d.]/.test(txt[j])) j++; st.push(Number(txt.slice(i, j))); i = j; continue; }
    let j = i; while (j < n && /[A-Za-z*'"]/.test(txt[j])) j++;
    const op = txt.slice(i, j) || txt[i]; i = j > i ? j : i + 1;
    const num = k => { const v = st[st.length - k]; return typeof v === "number" ? v : 0; };
    switch (op) {
      case "BT": tm = [1, 0, 0, 1, 0, 0]; lm = [1, 0, 0, 1, 0, 0]; break;
      case "Tf": size = num(1) || size; { const nm = st[st.length - 2]?.name; font = nm ? fonts.get(nm) || null : font; } break;
      case "Tm": tm = [num(6), num(5), num(4), num(3), num(2), num(1)]; lm = tm.slice(); break;
      case "Td": case "TD": { const tx = num(2), ty = num(1); if (op === "TD") lead = -ty; lm = [lm[0], lm[1], lm[2], lm[3], lm[4] + tx * lm[0] + ty * lm[2], lm[5] + tx * lm[1] + ty * lm[3]]; tm = lm.slice(); } break;
      case "TL": lead = num(1); break;
      case "T*": lm = [lm[0], lm[1], lm[2], lm[3], lm[4] - lead * lm[2], lm[5] - lead * lm[3]]; tm = lm.slice(); break;
      case "Tj": { const v = st[st.length - 1]; if (v?.str != null) push(pdfDecodeStr(v.str, font)); } break;
      case "'": case '"': { lm = [lm[0], lm[1], lm[2], lm[3], lm[4] - lead * lm[2], lm[5] - lead * lm[3]]; tm = lm.slice(); const v = st[st.length - 1]; if (v?.str != null) push(pdfDecodeStr(v.str, font)); } break;
      case "TJ": {
        const v = st[st.length - 1]; if (!v?.arr) break;
        let s = "";
        for (const p of v.arr) { if (p && p.str != null) s += pdfDecodeStr(p.str, font); else if (typeof p === "number" && p < -250) s += " "; }
        push(s);
      } break;
    }
    if (!/^[-+.\d]/.test(op)) st.length = 0;
  }
}

// Bygger rader: först sammanhängande bitar i den ordning de skrivs (samma höjd, x ökar),
// sedan slås bitar på samma höjd ihop till en rad – men bara om de inte överlappar i sidled
// (t.ex. en sidfot som råkar ligga på samma höjd som en glosa). Stort mellanrum = tabb.
function pdfLines(runs) {
  const est = r => r.x + r.s.length * r.size * .5;
  const segs = [];
  for (const r of runs) {
    const tol = Math.max(.6, r.size * .12);
    const last = segs[segs.length - 1];
    if (last && Math.abs(last.y - r.y) <= tol && r.x >= last.runs[last.runs.length - 1].x - .5) { last.runs.push(r); last.x1 = Math.max(last.x1, est(r)); continue; }
    segs.push({ y: r.y, o: r.o, x0: r.x, x1: est(r), runs: [r], size: r.size });
  }
  const rows = [];
  for (const sg of segs) {
    const tol = Math.max(.6, sg.size * .12);
    const row = rows.find(w => Math.abs(w.y - sg.y) <= tol && w.segs.every(o => sg.x1 <= o.x0 + .5 || sg.x0 >= o.x1 - .5));
    if (row) row.segs.push(sg); else rows.push({ y: sg.y, o: sg.o, segs: [sg] });
  }
  rows.sort((a, b) => a.o - b.o);
  return rows.map(w => {
    const rs = w.segs.sort((a, b) => a.x0 - b.x0).flatMap(sg => sg.runs);
    let line = "", end = -1e9;
    for (const r of rs) {
      const gap = r.x - end;
      if (line && gap > r.size * 2.2) line = line.replace(/\s+$/, "") + "\t";
      else if (line && gap > r.size * .25 && !/\s$/.test(line) && !/^\s/.test(r.s) && r.s.length > 1) line += " ";
      line += r.s;
      end = est(r);
    }
    return line.replace(/[ \u00a0]+/g, " ").replace(/ ?\t ?/g, "\t").trim();
  }).filter(Boolean);
}

// Hela PDF:en → text (sida för sida). Ger "" om den inte har någon text.
const pdfPageCount = new Map();   // PDF:en → antal sidor (fylls i när texten läses)
const pdfPages = src => pdfPageCount.get(src.length + "|" + src.slice(-60)) || 0;
async function pdfLocalText(src) {
  let buf = src;
  if (typeof src === "string") { const b = atob(src.slice(src.indexOf(",") + 1)); const u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); buf = u.buffer; }
  else if (src instanceof Blob) buf = await src.arrayBuffer();
  const { objs, decoded } = await pdfParse(buf);
  // Typsnitt: namn i resurserna → tabell
  const fontCache = new Map();
  const fontObj = async num => {
    if (fontCache.has(num)) return fontCache.get(num);
    const o = objs.get(num); let f = { cmap: null };
    if (o) {
      const tu = pdfRef(o.dict, "ToUnicode");
      if (tu !== null) { const d = await decoded(objs.get(tu)); if (d) f.cmap = pdfCmap(pdfLatin1(d)); }
      if (f.cmap && /\/Subtype\s*\/Type0/.test(o.dict) && f.cmap.bytes === 1) f.cmap.bytes = 2;
    }
    fontCache.set(num, f); return f;
  };
  const dictOf = (str, key) => { const sub = pdfSub(str, key); if (sub) return sub; const r = pdfRef(str, key); return r !== null ? (objs.get(r)?.dict || "") : null; };
  const pageFonts = async pageDict => {
    let d = pageDict, res = null, guard = 0;
    while (d && guard++ < 20) { res = dictOf(d, "Resources"); if (res) break; const p = pdfRef(d, "Parent"); d = p !== null ? objs.get(p)?.dict : null; }
    const fonts = new Map();
    const fd = res ? dictOf(res, "Font") : null;
    if (fd) for (const m of fd.matchAll(/\/([^\s/<>\[\]()]+)\s+(\d+)\s+\d+\s+R/g)) fonts.set(m[1], await fontObj(Number(m[2])));
    return fonts;
  };
  // Sidorna i rätt ordning via sidträdet
  const pages = [];
  const cat = [...objs.values()].find(o => /\/Type\s*\/Catalog/.test(o.dict));
  const walk = (num, depth = 0) => {
    const o = objs.get(num); if (!o || depth > 30) return;
    if (/\/Type\s*\/Pages/.test(o.dict)) pdfRefs(o.dict, "Kids").forEach(k => walk(k, depth + 1));
    else if (/\/Type\s*\/Page\b/.test(o.dict)) pages.push(o);
  };
  if (cat) { const root = pdfRef(cat.dict, "Pages"); if (root !== null) walk(root); }
  if (!pages.length) for (const o of objs.values()) if (/\/Type\s*\/Page\b/.test(o.dict)) pages.push(o);
  if (src && typeof src === "string") pdfPageCount.set(src.length + "|" + src.slice(-60), pages.length);
  const out = [];
  for (const pg of pages) {
    const fonts = await pageFonts(pg.dict);
    const runs = [];
    for (const cnum of pdfRefs(pg.dict, "Contents")) {
      const d = await decoded(objs.get(cnum));
      if (d && d.length) pdfRunContent(pdfLatin1(d), fonts, runs, runs.length);
    }
    out.push(pdfLines(runs).join("\n"));
  }
  return out.join("\n\n").trim();
}
// Har texten riktiga ord (inte skräptecken från en bild-PDF)?
function pdfTextOk(t) {
  const s = String(t || "").replace(/\s/g, "");
  if (s.length < 40) return false;
  const letters = (s.match(/[\p{L}\p{N}]/gu) || []).length;
  return letters / s.length > .6;
}
