"use strict";
// =====================================================================
//  🐙 Oktos kläder i 3D – en funktion per pryl (samma id som i ITEMS i mascot.js, chest.js och cosmic.js)
// =====================================================================
// Bilden i butiken och i rutorna är fortfarande prylens "svg". Saknas en pryl här syns den bara som bild.
// Mått: huvudet har mitten i 0 och radien 1.36 (toppen i y 1.49). Kroppen har mitten i 0, armarna börjar vid y −.28.
const O3_ITEMS = {};
{
  const { mat, mul, norm, sub, add, cross, ico, octa, lathe, cyl, torus, box, slab, star, heart, disc, tube, EYE, FLAT, ARM_R, ARM_L } = O3;
  const PI = Math.PI, HEAD = 1, ARMR = 8, ARML = 9, NJ = { jit: 0 }, X = Math.sin, C = Math.cos;
  // ---------- Hjälp ----------
  const headR = y => { const n = Math.max(-1, Math.min(1, y > 0 ? y / 1.49 : y / 1.16)); return 1.32 * (n > 0 ? 1.03 : 1.03 - .2 * n * n) * Math.sqrt(1 - n * n); };
  const onHead = (a, y, l = 0) => [X(a) * (headR(y) + l), y, C(a) * (headR(y) + l) * .97];   // en punkt på huvudet: a = vinkel från näsan
  const rod = (p, q, r, r2 = r, seg = 6) => { const y = norm(sub(q, p)), x = norm(cross(Math.abs(y[1]) > .9 ? [0, 0, 1] : [0, 1, 0], y)), z = cross(x, y), c = p.map((v, i) => (v + q[i]) / 2); return [cyl(r, r2, Math.hypot(...sub(q, p)), seg), [...x, 0, ...y, 0, ...z, 0, ...c, 1]]; };
  const wire = (P, r, seg = 14, rs = 5) => tube(P, seg, rs, () => r);
  const ring = (R, r, y = 0, s1 = 6, s2 = 24) => [torus(R, r, s1, s2), mat(0, y, 0, PI / 2)];
  // Mössor som följer huvudet: från höjden y0 och uppåt, l = hur långt utanför huvudet
  const dome = (y0, l = .07, seg = 16, n = 5, puff = 1) => { const b0 = Math.asin(y0 / 1.49); return lathe(Array.from({ length: n + 1 }, (_, i) => { const b = b0 + (PI / 2 - b0) * i / n; return [i === n ? 0 : (1.36 + l) * C(b), (1.49 + l) * (X(b) * puff + X(b0) * (1 - puff))]; }), seg); };
  // Bokstäver av små stavar
  const GL = { "Ñ": [[0, 0, 0, .8], [0, .8, .55, 0], [.55, 0, .55, .8], [.08, 1.02, .47, 1.02]], "1": [[.32, 0, .32, 1], [.32, 1, .14, .86]], "0": [[0, 0, 0, 1], [0, 1, .5, 1], [.5, 1, .5, 0], [.5, 0, 0, 0]], E: [[0, 0, 0, 1], [0, 1, .5, 1], [0, .5, .4, .5], [0, 0, .5, 0]], S: [[0, 0, .5, 0], [.5, 0, .5, .5], [.5, .5, 0, .5], [0, .5, 0, 1], [0, 1, .5, 1]] };
  function text(B, g, m, str, h, c) {
    const w = str.length * .8 - .28;
    [...str].forEach((ch, i) => GL[ch].forEach(([a, b, x, y]) => { const L = Math.hypot(x - a, y - b); B.add(g, box(.17 * h, (L + .17) * h, .05), mul(m, mat(((a + x) / 2 + i * .8 - w / 2) * h, ((b + y) / 2 - .5) * h, 0, 0, 0, Math.atan2(y - b, x - a) - PI / 2)), c, NJ); }));
  }
  // Kroppens yta (där tröjan ligger): t = 0 vid halsen, 1 vid fållen
  const BP = [[.72, -.08], [.98, -.38], [1.25, -.66], [1.5, -.94]];
  const bod = t => { const q = Math.min(2.999, t * 3), i = Math.floor(q); return [0, 1].map(k => BP[i][k] + (BP[i + 1][k] - BP[i][k]) * (q - i)); };
  const on = (a, t, l = .06, rz = 0) => { const [r, y] = bod(t), z = norm([X(a) * .72, .69, C(a) * .72]), x = [C(a), 0, -X(a)], u = cross(z, x), p = add([X(a) * r, y, C(a) * r], z, l); return mul([...x, 0, ...u, 0, ...z, 0, ...p, 1], mat(0, 0, 0, 0, 0, rz)); };
  const shirt = (B, color, sleeve, cuff) => {
    const n = 6; B.add(0, lathe(Array.from({ length: n + 1 }, (_, j) => bod(1 - j / n)), 36, 0, PI * 2, (a, j) => j === 0 ? C(a * 9) * .05 : 0), null, color);
    for (const [g, P] of [[ARMR, ARM_R], [ARML, ARM_L]]) {
      const rad = u => .29 * (1 - .8 * Math.pow(u, 1.15)) + .06; B.add(g, tube(P, 14, 8, rad, 8), null, typeof sleeve === "function" ? sleeve : sleeve);
      const c = O3.curve(P), p = c.at(8 / 14), d = c.tan(8 / 14); B.add(g, ...rod(add(p, d, -.05), add(p, d, .06), rad(8 / 14) + .035, rad(8 / 14) + .035, 8), cuff || sleeve);
    }
  };
  const collar = (B, c, r = .06, t = .42) => { const [R, y] = bod(t); B.add(0, ...ring(R + .06, r, y + .04), c); };
  // Det man håller i: greppet i 0, uppåt = y
  const H = (rz = -.16, y = .78) => mat(1.84, y, .98, 0, 0, rz), hand = (B, m) => (geo, x, c, o) => B.add(ARMR, geo, x ? mul(m, x) : m, c, o);
  const E = (s, z = .24, x = 0, y = 0) => mul(EYE(s), mat(x, y, z)), both = f => [-1, 1].forEach(f);
  const temples = (B, c, r = .035, y = -.06) => both(s => B.add(HEAD, wire([onHead(s * .66, y, .22), onHead(s * .95, y + .03, .1), onHead(s * 1.35, y + .06, .05), onHead(s * 1.6, y + .02, .03)], r, 8), null, c, NJ));
  const bridge = (B, c, r = .04, y = -.08) => B.add(HEAD, wire([[-.17, y, 1.42], [0, y + .06, 1.46], [.17, y, 1.42]], r, 6), null, c, NJ);
  const flame = (h, r) => lathe([[0, 0], [r * .8, h * .06], [r, h * .28], [r * .62, h * .6], [0, h]], 7);
  const leaf = (L, w, d = .05) => slab([[0, 0], [w * .7, L * .3], [w, L * .62], [w * .55, L * .9], [0, L], [-w * .55, L * .9], [-w, L * .62], [-w * .7, L * .3]], d);
  const GOLD = "#fcc419", DGOLD = "#e67700";
  const I = O3_ITEMS, lon = c => Math.atan2(c[0], c[2]);

  // ---------- Huvud ----------
  const brim = (c, w = .62, y = .74) => [{ p: O3.grid(12, 3, (i, j) => { const a = (i / 12 - .5) * 2, q = j / 3, r = headR(y) + .04 + w * q * Math.sqrt(1 - a * a * .8); return [X(a) * r, y + .03 - q * .1 - a * a * .03, C(a) * r]; }).p }, null, c];
  I["hat-cap"] = B => {
    B.add(HEAD, dome(.72), null, "#e03131"); B.add(HEAD, ...brim("#c92a2a")); B.add(HEAD, ...ring(headR(.72) + .07, .045, .74), "#a51111"); B.add(HEAD, ico(.09, 0), mat(0, 1.58, 0), "#a51111");
    text(B, HEAD, mat(0, 1.13, 1.03, -.68), "Ñ", .36, "#fff");
  };
  I["hat-beanie"] = B => { B.add(HEAD, dome(.62, .1), null, "#1c7ed6"); B.add(HEAD, lathe([[headR(.56) + .06, .52], [headR(.62) + .2, .58], [headR(.8) + .2, .82], [headR(.84) + .04, .88]], 28), null, (c, i) => (Math.floor(i / 6) % 2 ? "#74c0fc" : "#4dabf7")); B.add(HEAD, ico(.27, 1), mat(0, 1.76, 0), "#fff"); };
  I["hat-flower"] = B => {
    const m = mul(mat(-.86, .86, .78, -.3, -.75, .1), mat(0, 0, .08));
    for (let i = 0; i < 6; i++) B.add(HEAD, ico(.17, 1), mul(m, mat(C(i * PI / 3) * .22, X(i * PI / 3) * .22, 0, 0, 0, 0, 1, 1, .55)), "#e03131");
    B.add(HEAD, ico(.13, 1), mul(m, mat(0, 0, .1)), "#ffd43b"); B.add(HEAD, leaf(.5, .13), mul(m, mat(.12, -.12, -.04, 0, 0, -2)), "#40c057"); B.add(HEAD, leaf(.42, .11), mul(m, mat(-.1, -.15, -.05, 0, 0, 2.5)), "#2f9e44");
  };
  I["hat-party"] = B => { B.add(HEAD, lathe(Array.from({ length: 8 }, (_, i) => [.62 * (1 - i / 7), 1.28 + i * .2]), 14), null, c => Math.floor((c[1] - 1.28) / .2) % 2 ? "#ffd43b" : "#7950f2"); B.add(HEAD, ico(.17, 1), mat(0, 2.68, 0), "#ffd43b"); };
  I["hat-chef"] = B => { B.add(HEAD, cyl(.86, .84, .62, 18), mat(0, 1.32, 0), "#f8f9fa"); B.add(HEAD, ico(.5, 1), mat(0, 1.95, 0, 0, 0, 0, 1.1, .85, 1.1), "#fff"); for (let i = 0; i < 7; i++) { const a = i / 7 * 2 * PI; B.add(HEAD, ico(.38, 1), mat(X(a) * .62, 1.78, C(a) * .62, 0, a), "#fff"); } B.add(HEAD, ...ring(.87, .04, 1.1), "#ced4da"); };
  I["hat-headphones"] = B => {
    B.add(HEAD, torus(1.55, .085, 6, 22, PI), mat(0, .05, 0), "#343a40"); B.add(HEAD, torus(1.46, .06, 6, 14, PI * .5), mat(0, .1, 0, 0, 0, PI / 4), "#868e96");
    both(s => { const m = mat(s * 1.42, -.02, 0, 0, 0, PI / 2); B.add(HEAD, cyl(.4, .4, .2, 14), m, "#212529"); B.add(HEAD, cyl(.4, .4, .16, 14), mul(m, mat(0, -s * .16, 0)), "#f03e3e"); B.add(HEAD, cyl(.2, .2, .05, 10), mul(m, mat(0, -s * .26, 0)), "#ff8787"); });
  };
  const hat = (B, brimR, c1, c2, band, up, prof) => { B.add(HEAD, lathe([[.7, 1.02], [brimR, 1.0], [brimR + .03, 1.05], [.7, 1.1]], 26, 0, PI * 2, (a, j) => (j === 1 || j === 2 ? Math.pow(Math.abs(X(a)), 3) * up : 0)), null, c1); B.add(HEAD, lathe(prof, 18), null, c2); B.add(HEAD, cyl(prof[0][0] + .03, prof[0][0] + .02, .17, 18), mat(0, 1.2, 0), band); };
  I["hat-cordobes"] = B => hat(B, 1.62, "#212529", "#343a40", "#c92a2a", 0, [[.86, 1.04], [.82, 1.8], [.74, 1.86], [0, 1.86]]);
  I["hat-cowboy"] = B => { hat(B, 1.72, "#7a4a1e", "#a0652e", "#3b2414", .42, [[.86, 1.04], [.76, 1.75], [.58, 1.92], [.2, 1.8], [0, 1.76]]); B.add(HEAD, star(.13, .5), mat(0, 1.2, .92), GOLD); };
  I["hat-student"] = B => { B.add(HEAD, lathe([[headR(.72) + .1, .9], [1.36, 1.2], [1.3, 1.42], [.8, 1.62], [0, 1.66]], 20), null, "#fff"); B.add(HEAD, lathe([[headR(.7) + .05, .68], [headR(.72) + .11, .7], [headR(.9) + .12, .96], [headR(.95) + .03, .98]], 24), null, "#1a1a1a"); B.add(HEAD, ...brim("#111", .42, .68)); const m = mat(0, 1.12, 1.33, -.15); B.add(HEAD, cyl(.15, .15, .06, 12), mul(m, mat(0, 0, 0, PI / 2)), "#006aa7"); B.add(HEAD, cyl(.09, .09, .07, 12), mul(m, mat(0, 0, .02, PI / 2)), "#fecc02"); };
  const crown = (B, c, o = {}) => {
    const n = o.n || 6, y0 = .92, r0 = headR(.92) + .08, r1 = r0 + .14, seg = n * 4;
    B.add(HEAD, O3.grid(seg, 1, (i, j) => { const a = i / seg * 2 * PI, k = i % 4, top = y0 + (k === 0 ? (o.h || .85) : k === 2 ? .34 : .58); return j ? [X(a) * r1, top, C(a) * r1 * .97] : [X(a) * r0, y0, C(a) * r0 * .97]; }), null, c);
    B.add(HEAD, ...ring(r0 + .01, .07, y0 + .02, 6, 24), o.band || DGOLD);
    for (let i = 0; i < n; i++) { const a = i / n * 2 * PI; B.add(HEAD, o.tip || ico(.09, 0), mat(X(a) * r1, y0 + (o.h || .85) + .05, C(a) * r1 * .97), o.tipC || "#fff3bf"); const b = a + PI / n; B.add(HEAD, octa(.11), mat(X(b) * (r0 + .07), y0 + .2, C(b) * (r0 + .07) * .97, 0, b, 0, .9, 1.2, .5), o.gem ? o.gem[i % o.gem.length] : ["#e03131", "#1c7ed6", "#2f9e44"][i % 3]); }
  };
  I["hat-crown"] = B => crown(B, GOLD);
  I["hat-diamond"] = B => { crown(B, GOLD, { n: 7, h: 1.05, tip: octa(.15), tipC: "#99e9f2", gem: ["#66d9e8", "#da77f2"] }); B.add(HEAD, octa(.24), mat(0, 1.24, 1.3, -.1, 0, 0, .9, 1.2, .55), "#66d9e8"); for (let i = 0; i < 5; i++) { const a = i * 1.26; B.add(HEAD, star(.1, .25, 4, .03), mat(X(a) * 1.25, 2.3 + (i % 2) * .22, C(a) * 1.1), "#fff", { basic: true, anim: { k: "spin", at: [X(a) * 1.25, 2.3 + (i % 2) * .22, C(a) * 1.1], v: 2.2 } }); } };
  I["hat-viking"] = B => {
    B.add(HEAD, dome(.72, .09), null, "#adb5bd"); B.add(HEAD, ...ring(headR(.72) + .1, .09, .74), "#868e96"); B.add(HEAD, torus(1.5, .06, 5, 16, PI), mat(0, .1, 0, 0, PI / 2), "#868e96"); B.add(HEAD, box(.16, .4, .1), mat(0, .56, 1.38, -.2), "#868e96");
    both(s => { B.add(HEAD, tube([[s * 1.05, .98, 0], [s * 1.5, 1.05, 0], [s * 1.82, 1.4, 0], [s * 1.74, 1.95, 0]], 9, 7, u => .24 * (1 - u * .92)), null, "#fff3cf"); B.add(HEAD, ...rod([s * 1.0, .95, 0], [s * 1.2, 1.0, 0], .29, .27, 9), "#868e96"); });
    for (let i = 0; i < 10; i++) { const p = onHead(i / 10 * 2 * PI + .31, .74, .2); B.add(HEAD, ico(.05, 0), mat(...p), "#dee2e6"); }
  };
  I["hat-halo"] = B => { const o = { anim: { k: "bob" } }; B.add(HEAD, torus(.8, .085, 7, 26), mat(0, 1.95, 0, PI / 2 + .12), "#ffd43b", { basic: true, ...o }); B.add(HEAD, torus(.8, .17, 7, 26), mat(0, 1.95, 0, PI / 2 + .12), "#fff3bf", { basic: true, a: .3, ...o }); };
  I["hat-propeller"] = B => {
    const col = ["#e03131", "#fcc419", "#1c7ed6", "#2f9e44"]; B.add(HEAD, dome(.72), null, c => col[Math.floor((lon(c) + PI) / (PI / 4) + .001) % 4]); B.add(HEAD, ...ring(headR(.72) + .07, .05, .74), "#495057"); B.add(HEAD, ...brim("#495057", .45)); B.add(HEAD, cyl(.04, .04, .34), mat(0, 1.68, 0), "#495057"); B.add(HEAD, ico(.09, 0), mat(0, 1.88, 0), "#212529");
    both(s => B.add(HEAD, leaf(.72, .16, .04), mul(mat(0, 1.86, 0, 0, s > 0 ? 0 : PI), mul(mat(0, 0, 0, 0, 0, -PI / 2), mat(0, 0, 0, 0, 1.1))), s > 0 ? "#e03131" : "#1c7ed6", { anim: { k: "spin", at: [0, 0, 0], v: 9 } }));
  };
  I["hat-wizard"] = B => {
    B.add(HEAD, lathe([[.8, 1.0], [1.62, .98], [1.64, 1.04], [.8, 1.1]], 24, 0, PI * 2, a => X(a * 3) * .05), null, "#5f3dc4");
    const P = [[0, 1.0, 0], [0, 1.6, 0], [.06, 2.1, 0], [.3, 2.5, 0], [.68, 2.62, .05]]; B.add(HEAD, tube(P, 9, 12, u => .92 * (1 - u * .97)), null, "#7048e8"); B.add(HEAD, ...ring(.88, .08, 1.14), GOLD);
    [[0, 1.5, .73, .15], [.45, 1.78, .42, .1], [-.42, 1.72, .46, .11], [.05, 2.05, .47, .09], [-.6, 1.4, -.5, .13], [.4, 1.6, -.58, .13]].forEach(([x, y, z, r]) => B.add(HEAD, star(r, .45, 5, .04), mat(x, y, z * 1.04, z > 0 ? -.35 : .35, z > 0 ? Math.atan2(x, z) * .8 : PI + Math.atan2(-x, -z)), "#ffd43b"));
  };
  I["hat-fire"] = B => {
    B.add(HEAD, ...ring(headR(.95) + .08, .09, .95), "#c92a2a");
    for (let i = 0; i < 14; i++) { const a = i / 14 * 2 * PI, h = i % 2 ? .8 : 1.15, p = onHead(a, .95, 0); B.add(HEAD, flame(h, .3), mat(p[0], .93, p[2], C(a) * .12, 0, -X(a) * .12), i % 2 ? "#ff6b00" : "#ff3d00", { anim: { k: "flick", at: [p[0], .93, p[2]] } }); const q = onHead(a, .95, .14); B.add(HEAD, flame(h * .68, .18), mat(q[0], .95, q[2]), i % 2 ? "#ffd43b" : "#ffa21a", { basic: true, anim: { k: "flick", at: [q[0] + 1, .95, q[2]] } }); }
  };
  I["cos-blackhole"] = B => {
    const y = 2.28, at = [0, y, 0], T = { k: "spin", at, tilt: [.32, -.17] }, col = c => { const a = lon(c); return ["#ff6b00", "#ffa94d", "#ffd43b", "#fff", "#ffd43b", "#f783ac", "#e64980", "#ff922b"][Math.floor((a + PI) / (PI / 4) + .001) % 8]; };
    B.add(HEAD, ico(.4, 3), mat(...at), "#000", { basic: true, anim: { k: "bob" } }); B.add(HEAD, torus(.47, .035, 5, 28), mat(0, y, .02, .1), "#fff4e6", { basic: true, anim: { k: "bob" } });
    B.add(HEAD, lathe([[.62, y - .012], [.86, y - .03], [1.12, y]], 32), null, col, { basic: true, a: .92, anim: { ...T, v: 1.7 } }); B.add(HEAD, lathe([[1.16, y], [1.36, y + .01]], 32), null, col, { basic: true, a: .38, anim: { ...T, v: 1.1 } });
    for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 1.0 + (i % 4) * .13; B.add(HEAD, octa(.05), mat(X(a) * r, y + .05, C(a) * r), i % 2 ? "#fff" : "#d0bfff", { basic: true, anim: { ...T, v: 2.4 } }); }
  };

  // ---------- Ansikte ----------
  const lens = (B, s, geo, c, o, z = .23) => B.add(HEAD, geo, E(s, z), c, { jit: 0, ...o });
  const specs = (B, frame, rim, glass, c, o) => { both(s => { lens(B, s, rim(s), frame); lens(B, s, glass(s), c, o, .22); }); bridge(B, frame); temples(B, frame); };
  I["face-round"] = B => specs(B, "#8d5524", () => torus(.42, .045, 6, 22), () => disc(.41, 20), "#e8f4ff", { basic: true, a: .1 });
  const rr = (w, h, q, n = 4) => Array.from({ length: 4 * (n + 1) }, (_, i) => { const k = Math.floor(i / (n + 1)), a = (k + (i % (n + 1)) / n) * PI / 2; return [([1, -1, -1, 1][k]) * (w / 2 - q) + C(a) * q, ([1, 1, -1, -1][k]) * (h / 2 - q) + X(a) * q]; });
  const glint = (B, s, z, w = .3) => both(k => B.add(HEAD, box(w * (k > 0 ? 1 : .5), .045, .01), mul(E(s, z), mat(-.12 + k * .02, .1 + k * .06, 0, 0, 0, .35)), "#fff", { basic: true, a: .55 }));
  I["face-sun"] = B => { both(s => { lens(B, s, slab(rr(.86, .66, .22), .12), "#141414"); glint(B, s, .3); }); bridge(B, "#111", .05); temples(B, "#111", .045); };
  I["face-gold"] = B => { both(s => { const P = [[.4, .3], [0, .34], [-.4, .3], [-.44, .05], [-.3, -.3], [0, -.42], [.3, -.32], [.44, .05]]; lens(B, s, slab(P.map(p => p.map(v => v * 1.1)), .09), "#f5b700"); lens(B, s, slab(P.map(p => p.map(v => v * .95)), .13), "#8a5615"); glint(B, s, .3); }); bridge(B, "#f5b700", .035, -.02); bridge(B, "#f5b700", .03, .1); temples(B, "#f5b700"); };
  I["face-heart"] = B => { both(s => { lens(B, s, heart(.5, .1), "#c2255c"); lens(B, s, heart(.4, .15), "#ff6b9d"); glint(B, s, .32, .2); }); bridge(B, "#c2255c"); temples(B, "#c2255c"); };
  I["face-star"] = B => { both(s => { lens(B, s, star(.58, .52, 5, .1), "#f08c00"); lens(B, s, star(.46, .52, 5, .15), "#ffd43b"); }); bridge(B, "#f08c00"); temples(B, "#f08c00"); };
  I["face-3d"] = B => { both(s => { lens(B, s, slab(rr(.96, .66, .06), .08), "#f8f9fa"); lens(B, s, slab(rr(.72, .44, .04), .12), s < 0 ? "#fa5252" : "#22b8cf"); }); B.add(HEAD, box(.2, .3, .07), mat(0, -.06, 1.41), "#f8f9fa", NJ); temples(B, "#f8f9fa", .055); };
  I["face-monocle"] = B => { lens(B, 1, torus(.42, .05, 6, 22), "#fab005"); lens(B, 1, disc(.4, 20), "#fff", { basic: true, a: .1 }); B.add(HEAD, wire([[.86, -.3, 1.2], [1.1, -.62, .98], [1.05, -.9, .78], [.95, -1.0, .72]], .025, 12), null, "#fab005", NJ); };
  const strap = (B, c, r, f) => B.add(HEAD, torus(1, r, 5, 30), f, c, NJ);
  I["face-patch"] = B => { lens(B, -1, slab(rr(.8, .8, .34, 5), .1), "#141414"); const P = Array.from({ length: 25 }, (_, i) => { const a = i / 24 * 2 * PI; return onHead(a, .1 + X(a) * .36 * 1 + .06, .025); }); P[24] = P[0]; B.add(HEAD, wire(P, .035, 40, 4), null, "#141414", NJ); };
  I["face-mustache"] = B => both(s => B.add(HEAD, tube([[0, -.36, 1.37], [s * .2, -.33, 1.38], [s * .42, -.42, 1.27], [s * .62, -.32, 1.17]], 9, 6, u => .13 * (1 - Math.pow(u, 2) * .85)), null, "#4a3022"));
  // Visir som följer ansiktet: från vinkeln −a till a, mellan höjderna y0 och y1
  const visor = (a, y0, y1, l, n = 14, m = 3) => O3.grid(n, m, (i, j) => { const u = (i / n * 2 - 1) * a, v = j / m; return onHead(u, y0 + (y1 - y0) * v, l + X(v * PI) * .05); });
  const band = (B, c, y = -.1, h = .16) => B.add(HEAD, O3.grid(24, 1, (i, j) => onHead(.85 + i / 24 * (2 * PI - 1.7), y - h / 2 + j * h, .05)), null, c);
  I["face-ski"] = B => { band(B, "#212529"); B.add(HEAD, visor(.98, -.56, .34, .2), null, "#343a40"); B.add(HEAD, visor(.86, -.47, .25, .25, 18), null, c => { const t = (lon(c) + .86) / 1.72; return O3.rgb(t < .5 ? "#ff922b" : "#f06595").map((v, i) => { const q = O3.rgb(t < .5 ? "#f06595" : "#845ef7")[i], k = t < .5 ? t * 2 : t * 2 - 1; return v + (q - v) * k; }); }, { jit: 0 }); B.add(HEAD, O3.grid(6, 1, (i, j) => onHead(-.62 + i * .07, .08 + j * .07, .32)), null, "#fff", { basic: true, a: .6 }); };
  I["face-cyber"] = B => {
    band(B, "#0b3a4a", -.08, .1); B.add(HEAD, visor(1.0, -.44, .26, .2), null, "#22d3ee", FLAT); B.add(HEAD, visor(.95, -.39, .21, .24), null, "#071a2b"); both(s => B.add(HEAD, disc(.1, 12), mul(EYE(s), mat(0, .02, .37)), "#67e8f9", FLAT));
    for (const y of [-.24, .06]) B.add(HEAD, O3.grid(14, 1, (i, j) => onHead((i / 14 * 2 - 1) * .9, y + j * .02, .3)), null, "#22d3ee", { basic: true, a: .5 });
  };
  I["face-laser"] = B => both(s => { const m = E(s, .12); B.add(HEAD, ico(.33, 2, true), mul(m, mat(0, 0, -.06, 0, 0, 0, 1, 1, .5)), "#ff1744", FLAT); B.add(HEAD, ico(.16, 1), mul(m, mat(0, 0, .1)), "#fff", FLAT); const p = [s * .52, -.14, 1.35], q = [s * 1.25, -.95, 3.1], A = { anim: { k: "flick", at: p } }; B.add(HEAD, ...rod(p, q, .05), "#fff", { basic: true }); B.add(HEAD, ...rod(p, q, .12, .1, 8), "#ff1744", { basic: true, a: .5 }); B.add(HEAD, disc(.46, 18), mul(m, mat(0, 0, .08)), "#ff1744", { basic: true, a: .25 }); });
  I["face-dragon"] = B => both(s => { const m = E(s, 0); B.add(HEAD, ico(.38, 3, true), mul(m, mat(0, 0, 0, 0, 0, 0, 1, 1.05, .52)), "#ff9a1a", NJ); B.add(HEAD, disc(.24, 18), mul(m, mat(0, 0, .205)), "#ffd84d", FLAT); B.add(HEAD, slab([[0, .3], [-.07, 0], [0, -.3], [.07, 0]], .03), mul(m, mat(0, 0, .225)), "#1a0800", FLAT); B.add(HEAD, disc(.05), mul(m, mat(-.12, .14, .245)), "#fff", FLAT); B.add(HEAD, box(.72, .12, .16), mul(m, mat(0, .38, .1, 0, 0, s * .25)), "#c92a2a"); B.add(HEAD, lathe([[.11, 0], [0, .38]], 5), mul(m, mat(s * .34, .46, .04, 0, 0, -s * .7)), "#c92a2a"); });
  I["cos-supernova"] = B => both(s => {
    const m = E(s, .2), at = m.slice(12, 15), t = c => mul(m, c || mat()); B.add(HEAD, disc(.56, 22), t(mat(0, 0, -.04)), "#66d9e8", { basic: true, a: .28 }); B.add(HEAD, disc(.42, 22), t(mat(0, 0, -.02)), "#b197fc", { basic: true, a: .4 });
    B.add(HEAD, star(.5, .32, 8, .05), t(), "#99e9f2", { basic: true, anim: { k: "spin", ax: "z", at, v: 1.1 } }); B.add(HEAD, star(.62, .12, 4, .04), t(mat(0, 0, .04)), "#fff", { basic: true, anim: { k: "spin", ax: "z", at, v: -.7 } }); B.add(HEAD, ico(.17, 2), t(mat(0, 0, .05)), "#fff", FLAT);
  });

  // ---------- Kropp ----------
  I["body-bowtie"] = B => { const m = on(0, .5, .14); both(s => B.add(0, slab(s > 0 ? [[0, 0], [.4, -.26], [.4, .26]] : [[0, 0], [-.4, .26], [-.4, -.26]], .13), m, "#e03131")); B.add(0, ico(.12, 1), mul(m, mat(0, 0, .03)), "#a51111"); collar(B, "#a51111", .035); };
  I["body-tie"] = B => { collar(B, "#273b9b", .05); const m = on(0, .5, .12); B.add(0, slab([[-.13, .1], [-.1, -.1], [.1, -.1], [.13, .1]], .13), m, "#273b9b"); const n = on(0, .82, .14); B.add(0, slab([[.09, .3], [-.09, .3], [-.2, -.42], [0, -.62], [.2, -.42]], .07), n, "#364fc7"); [.1, -.12, -.34].forEach(y => B.add(0, box(.24 - y * .16, .05, .02), mul(n, mat(0, y, .04, 0, 0, .45)), "#748ffc", NJ)); };
  I["body-scarf"] = B => { const [r, y] = bod(.4); B.add(0, ...ring(r + .04, .17, y + .06, 7, 26), "#1971c2"); B.add(0, ...ring(r + .08, .125, y + .13, 5, 26), GOLD); const m = on(.42, .82, .2, -.12); B.add(0, box(.34, .86, .09), m, "#1971c2"); B.add(0, box(.35, .1, .1), mul(m, mat(0, -.24, 0)), GOLD); for (let i = 0; i < 4; i++) B.add(0, box(.05, .15, .05), mul(m, mat(-.13 + i * .087, -.49, 0)), "#1971c2"); };
  const JW = "#1c3d7a"; I["body-stripes"] = B => shirt(B, (c, i) => Math.floor(i / 2) % 2 ? JW : "#fff", "#fff", JW);
  I["body-shawl"] = B => {
    B.add(0, lathe([[1.72, -1.12], [1.45, -.86], [1.12, -.52], [.8, -.16]], 32, 0, PI * 2, (a, j) => (j === 0 ? -.12 * Math.pow(Math.max(0, C(a)), 6) + (C(a * 16) * .05) : 0)), null, "#e03131"); for (let i = 0; i < 22; i++) { const a = i / 22 * 2 * PI, t = i % 2 ? .55 : .92; B.add(0, ico(.05, 0), on(a, t, .14), "#fff", NJ); }
    for (let i = 0; i < 32; i++) { const a = (i + .5) / 32 * 2 * PI, y = -1.12 - .12 * Math.pow(Math.max(0, C(a)), 6); B.add(0, ...rod([X(a) * 1.7, y + .03, C(a) * 1.7], [X(a) * 1.78, y - .2, C(a) * 1.78], .028, .012, 4), "#c92a2a"); } B.add(0, ico(.12, 1), on(0, .42, .16), "#ffd43b");
  };
  I["body-spain"] = B => { shirt(B, "#c92a2a", "#c92a2a", "#ffd43b"); collar(B, "#ffd43b", .07); text(B, 0, on(0, .8, .17), "10", .4, "#ffd43b"); text(B, 0, on(PI, .7, .06), "10", .6, "#ffd43b"); };
  I["body-hoodie"] = B => { shirt(B, "#5b34cf", "#5b34cf", "#3f2399"); const [r, y] = bod(.4); B.add(0, ...ring(r + .02, .15, y + .05, 7, 24), "#4a29b0"); B.add(0, ico(.55, 1), mat(0, -.28, -1.05, .5, 0, 0, 1.4, .7, .75), "#4a29b0"); B.add(0, slab([[.38, -.16], [.26, .16], [-.26, .16], [-.38, -.16]], .1), on(0, .9, .08), "#4a29b0"); both(s => { const p = on(s * .14, .5, .2).slice(12, 15), q = on(s * .13, .76, .15).slice(12, 15); B.add(0, ...rod(p, q, .028), "#fff"); B.add(0, ico(.05, 0), mat(...q), "#fff"); }); };
  I["body-tux"] = B => { shirt(B, "#212529", "#212529", "#f1f3f5"); B.add(0, slab([[.3, .5], [-.3, .5], [-.05, -.42], [.05, -.42]], .05), on(0, .72, .05), "#fff"); both(s => { const P = [[0, .5], [-.17, .42], [-.1, .12], [.03, -.42]].map(([x, y]) => [x * -s, y]); B.add(0, slab(s < 0 ? P.reverse() : P, .06), on(s * .24, .72, .09, s * -.1), "#495057"); }); const m = on(0, .46, .16); both(s => B.add(0, slab(s > 0 ? [[0, 0], [.24, -.15], [.24, .15]] : [[0, 0], [-.24, .15], [-.24, -.15]], .1), m, "#111")); B.add(0, ico(.07, 0), m, "#343a40"); [.68, .84].forEach(t => B.add(0, ico(.04, 0), on(0, t, .1), "#212529")); B.add(0, box(.22, .07, .04), on(.62, .7, .05), "#fff"); };
  I["body-armor"] = B => {
    const st = (c, i) => (i % 72 < 0 ? "#868e96" : lon(c) > -.6 && lon(c) < .1 ? "#f1f3f5" : "#adb5bd"); shirt(B, st, "#ced4da", "#495057"); [.36, .68, 1].forEach(t => { const [r, y] = bod(t); B.add(0, ...ring(r + .02, .04, y, 5, 30), "#6c757d"); });
    B.add(0, slab([[.26, .26], [-.26, .26], [-.26, -.08], [0, -.36], [.26, -.08]], .08), on(0, .74, .1), GOLD); B.add(0, slab([[.21, .21], [-.21, .21], [-.21, -.06], [0, -.28], [.21, -.06]], .12), on(0, .74, .1), "#c92a2a"); B.add(0, box(.05, .4, .13), on(0, .74, .11), GOLD); B.add(0, box(.34, .05, .13), mul(on(0, .74, .11), mat(0, .06, 0)), GOLD);
    for (const [g, s] of [[ARMR, 1], [ARML, -1]]) B.add(g, ico(.36, 1), mat(s * .98, -.02, .62, 0, 0, 0, 1, .8, 1), "#dee2e6");
  };
  // Manteln: hänger över armarna på baksidan
  const CP = [[2.12, -1.42], [1.95, -1.1], [1.7, -.76], [1.38, -.42], [1.0, -.06]];
  const cape = (B, color, o) => B.add(0, lathe(CP, 22, PI * .52, PI * 1.48, (a, j) => (j === 0 ? C(a * 12) * .06 : C(a * 12) * .02 * (4 - j))), null, color, o);
  const clasp = (B, c, r = .07) => { const [R, y] = bod(.42); B.add(0, wire(Array.from({ length: 13 }, (_, i) => { const a = (i / 12 - .5) * PI * 1.06; return [X(a) * (R + .1), y + .08 + (1 - C(a)) * .2, C(a) * (R + .1)]; }), r, 22, 6), null, c); };
  I["body-cape"] = B => { cape(B, "#e03131"); clasp(B, "#a51111"); B.add(0, ico(.14, 1), on(0, .44, .2), "#ffd43b"); };
  I["cos-galaxy"] = B => {
    cape(B, c => { const a = lon(c); return ["#1b0a3d", "#2d0f6b", "#3b1a86", "#5a2a8f", "#27407f", "#160833"][Math.floor(Math.abs(X(a * 5 + c[1] * 6)) * 5.99)]; }, { jit: .05 });
    const cp = (a, t, l) => { const q = Math.min(3.99, t * 4), i = Math.floor(q), r = CP[4 - i][0] + (CP[3 - i][0] - CP[4 - i][0]) * (q - i), y = CP[4 - i][1] + (CP[3 - i][1] - CP[4 - i][1]) * (q - i), z = norm([X(a) * .7, .72, C(a) * .7]), x = [C(a), 0, -X(a)]; return [...x, 0, ...cross(z, x), 0, ...z, 0, ...add([X(a) * r, y, C(a) * r], z, l), 1]; };
    for (let i = 0; i < 34; i++) { const a = PI * (.56 + .88 * ((i * .618) % 1)), t = .15 + .8 * ((i * .37) % 1); B.add(0, star(i % 5 ? .045 : .09, .35, 4, .02), cp(a, t, .05), ["#fff", "#a5d8ff", "#f3d9fa", "#ffe8cc"][i % 4], { basic: true }); }
    [[PI, .55, .42], [PI * .72, .72, .26], [PI * 1.28, .72, .26]].forEach(([a, t, r]) => { const m = cp(a, t, .08); for (let k = 0; k < 4; k++) B.add(0, wire([0, 1, 2, 3, 4].map(i => { const b = k * PI / 2 + i * .55, q = r * (.12 + i * .22); return [C(b) * q, X(b) * q, 0]; }), .022, 10, 4), m, ["#d0bfff", "#a5d8ff", "#f3d9fa", "#c5f6fa"][k], { basic: true }); B.add(0, ico(r * .24, 1), m, "#fff4e6", { basic: true }); });
    B.add(0, wire(Array.from({ length: 23 }, (_, i) => { const a = PI * (.52 + .96 * i / 22); return [X(a) * 2.13, -1.42 + C(a * 12) * .06, C(a) * 2.13]; }), .035, 44, 4), null, c => (c[0] > .7 ? "#f783ac" : c[0] < -.7 ? "#66d9e8" : "#b197fc"), { basic: true });
    clasp(B, "#2d0f6b", .08); const m = on(0, .44, .24); B.add(0, star(.24, .32, 4, .08), m, "#ffd43b", { basic: true }); B.add(0, ico(.08, 1), m, "#fff", { basic: true });
  };
  const pendant = (B, c1, c2, ch, chain) => { chain(); const m = on(0, .86, .16); B.add(0, cyl(.24, .24, .08, 16), mul(m, mat(0, 0, 0, PI / 2)), c2); B.add(0, cyl(.2, .2, .1, 16), mul(m, mat(0, 0, 0, PI / 2)), c1); text(B, 0, mul(m, mat(0, 0, .05)), ch, .22, c2); };
  I["body-medal"] = B => pendant(B, GOLD, DGOLD, "1", () => both(s => B.add(0, tube([on(s * .75, .3, .06), on(s * .4, .5, .14), on(s * .06, .74, .14)].map(m => m.slice(12, 15)), 8, 4, () => .075), null, c => (Math.abs(c[0]) > .32 ? "#1c7ed6" : "#ffd43b"))));
  I["body-chain"] = B => pendant(B, GOLD, DGOLD, "Ñ", () => { for (let i = 0; i < 17; i++) { const u = i / 16 * 2 - 1, m = on(u * 1.25, .42 + (1 - u * u) * .26, .13); B.add(0, torus(.085, .03, 5, 9), mul(m, mat(0, 0, 0, i % 2 ? 0 : 1.3, 0, 0, 1.2, 1, 1)), GOLD); } });
  I["body-wings"] = B => both(s => {
    const at = [s * .75, -.05, -.85], A = { anim: { k: "flap", at, d: s } }, m = mat(...at, 0, -s * .25);
    [[-.55, 1.95, .24], [-.8, 1.95, .24], [-1.05, 1.85, .24], [-1.32, 1.72, .23], [-1.62, 1.5, .22], [-1.95, 1.2, .2]].forEach(([r, L, w], i) => B.add(0, leaf(L, w, .07), mul(m, mat(0, 0, i * -.045, 0, 0, s * r)), i % 2 ? "#e7f5ff" : "#fff", A)); [[-.6, 1.3], [-.95, 1.25], [-1.3, 1.1]].forEach(([r, L], i) => B.add(0, leaf(L, .22, .07), mul(m, mat(0, 0, .08 - i * .02, 0, 0, s * r)), "#d0ebff", A));
  });
  I["body-dragon"] = B => { both(s => {
    const at = [s * .65, -.1, -.85], A = { anim: { k: "flap", at, d: s } }, W = [s * 1.5, 1.35, -1.1], T = [[s * 2.45, 1.95, -1.15], [s * 2.52, 1.1, -1.05], [s * 2.35, .4, -1.0], [s * 1.95, -.2, -.95], [s * 1.3, -.6, -.9]], p = [];
    const tri = (a, b, c) => (s > 0 ? p.push(...a, ...c, ...b) : p.push(...a, ...b, ...c)); for (let i = 0; i < 4; i++) { const q = T[i].map((v, k) => (v + T[i + 1][k]) / 2 * .8 + W[k] * .2); tri(W, T[i], q); tri(W, q, T[i + 1]); } tri(W, T[4], at);
    B.add(0, { p }, null, c => O3.mix(O3.rgb("#5c1a7a"), O3.rgb("#e03131"), Math.max(0, Math.min(1, (c[1] + .4) / 1.7))), A); [[at, W, .1, .07], ...T.map(t => [W, t, .05, .02])].forEach(([a, b, r, q]) => B.add(0, ...rod(a, b, r, q, 6), GOLD, A)); B.add(0, lathe([[.08, 0], [0, .3]], 6), mat(...W, 0, 0, s * .15), "#fff3bf", A);
  }); clasp(B, "#7a1010", .08); B.add(0, octa(.2), mul(on(0, .5, .2), mat(0, 0, 0, 0, 0, 0, .9, 1.2, .5)), "#e03131"); };
  I["body-jetpack"] = B => { both(s => { const x = s * 1.42, z = -.9, t = (g, y, c, o) => B.add(0, g, mat(x, y, z), c, o); t(lathe([[.2, -.62], [.34, -.5], [.34, .35], [.3, .55]], 12), .1, "#ced4da"); t(lathe([[.345, .3], [.3, .58], [.16, .78], [0, .86]], 12), .1, "#e03131"); t(cyl(.3, .18, .2, 10), -.6, "#495057"); t(cyl(.36, .36, .08, 12), 0, "#495057"); for (const [h, r, c] of [[.85, .22, "#ff6b00"], [.5, .13, "#ffe066"]]) B.add(0, flame(h, r), mat(x, -.68, z + (r < .2 ? .12 : 0), PI), c, { basic: true, anim: { k: "flick", at: [x, -.68, z] } }); }); B.add(0, box(2.6, .16, .16), mat(0, .05, -1.2), "#495057"); both(s => B.add(0, tube([on(s * 1.3, .15, .1), on(s * .7, .42, .16), on(s * .12, .72, .12)].map(m => m.slice(12, 15)), 9, 5, () => .06), null, "#343a40")); B.add(0, box(.32, .2, .1), on(0, .74, .14), GOLD); };

  // ---------- Tillbehör ----------
  I["hand-icecream"] = B => { const h = hand(B, H(-.1)); h(cyl(.04, .3, .85, 10), mat(0, .12, 0), "#e8a33d"); h(ico(.26, 1), mat(-.16, .68, .04), "#ff8fab"); h(ico(.26, 1), mat(.18, .68, .02), "#fff3bf"); h(ico(.27, 1), mat(.01, .98, .02), "#8c5a3c"); h(ico(.09, 0), mat(.03, 1.28, .04), "#e03131"); };
  I["hand-balloon"] = B => { const A = { anim: { k: "bob" } }, m = mat(1.84, 2.45, .9); B.add(ARMR, wire([[1.84, .7, .98], [1.9, 1.2, .95], [1.8, 1.6, .92], [1.84, 1.95, .9]], .016, 12, 4), null, "#ced4da", NJ); B.add(ARMR, ico(.45, 2), mul(m, mat(0, 0, 0, 0, 0, 0, 1, 1.18, 1)), "#f03e3e", A); B.add(ARMR, cyl(.1, .02, .12, 6), mul(m, mat(0, -.56, 0)), "#c92a2a", A); B.add(ARMR, ico(.1, 1), mul(m, mat(-.18, .24, .36, 0, 0, 0, .8, 1.4, .4)), "#fff", { basic: true, a: .6, ...A }); };
  I["hand-maracas"] = B => { const h = hand(B, H(-.22)); h(cyl(.06, .06, .8), mat(0, .15, 0), "#8d5524"); h(lathe(Array.from({ length: 9 }, (_, i) => { const b = (i / 8 - .5) * PI; return [Math.max(0, C(b)) * .33, .9 + X(b) * .42]; }), 12), null, c => (c[1] > 1.0 && c[1] < 1.12 ? "#40c057" : c[1] > .78 && c[1] < .92 ? "#ffd43b" : "#f76707")); };
  I["hand-football"] = B => { const c0 = [1.84, 1.18, 1.0], m = mat(...c0, .3, .3); B.add(ARMR, ico(.42, 2), m, "#fff"); const T5 = (1 + Math.sqrt(5)) / 2; for (const v of [[0, 1, T5], [0, -1, T5], [1, T5, 0], [-1, T5, 0], [T5, 0, 1], [-T5, 0, 1], [1, -T5, 0], [-1, -T5, 0], [T5, 0, -1], [-T5, 0, -1], [0, 1, -T5], [0, -1, -T5]]) { const z = norm(v), x = norm(cross(Math.abs(z[1]) > .9 ? [1, 0, 0] : [0, 1, 0], z)); B.add(ARMR, disc(.15, 5), mul(m, [...x, 0, ...cross(z, x), 0, ...z, 0, ...z.map(q => q * .425), 1]), "#212529", NJ); } };
  I["hand-fan"] = B => { const m = mat(1.62, .74, 1.02, 0, 0, .12, .92), n = 9; for (let i = 0; i < n; i++) { const a = (i / (n - 1) - .5) * 1.9, k = mul(m, mat(0, 0, i * .012, 0, 0, -a)); B.add(ARMR, slab([[.02, 0], [.125, .95], [-.125, .95], [-.02, 0]], .02), k, i % 2 ? "#c92a2a" : "#e03131"); B.add(ARMR, slab([[.125, .95], [.13, 1.05], [-.13, 1.05], [-.125, .95]], .025), k, "#fff"); } B.add(ARMR, ico(.07, 0), mul(m, mat(0, .02, .08)), GOLD); };
  I["hand-churro"] = B => { const h = hand(B, H(-.3)); h(lathe(Array.from({ length: 10 }, (_, i) => [i === 0 || i === 9 ? .06 : i % 2 ? .15 : .12, -.35 + i * .18]), 8), null, "#d9822b"); for (let i = 0; i < 16; i++) h(ico(.022, 0), mat(X(i * 2.4) * .15, -.2 + i * .085, C(i * 2.4) * .15), "#fff", NJ); };
  I["hand-mic"] = B => { const h = hand(B, H(-.2)); h(cyl(.08, .14, .95, 10), mat(0, .1, 0), "#343a40"); h(cyl(.17, .17, .1, 12), mat(0, .6, 0), "#868e96"); h(ico(.27, 2), mat(0, .84, 0), "#ced4da", { jit: .1 }); h(...(([g, m]) => [g, m])(ring(.275, .025, .84)), "#868e96"); };
  I["hand-guitar"] = B => { const m = mat(1.78, 1.0, 1.12, 0, -.2, -.3), h = hand(B, m), c = (r, y) => { h(cyl(r, r, .22, 18), mat(0, y, 0, PI / 2), "#d9822b"); h(cyl(r * .93, r * .93, .235, 18), mat(0, y, 0, PI / 2), "#eba04a"); }; c(.42, -.42); c(.32, .06); h(cyl(.12, .12, .25, 14), mat(0, -.1, 0, PI / 2), "#3b2414"); h(box(.13, 1.0, .1), mat(0, .72, .08), "#5c3a21"); h(box(.22, .28, .09), mat(0, 1.32, .08), "#3b2414"); h(box(.3, .06, .06), mat(0, -.56, .14), "#3b2414"); [-.035, 0, .035].forEach(x => h(box(.01, 1.75, .01), mat(x, .3, .15), "#f1f3f5", FLAT)); };
  I["hand-book"] = B => { const h = hand(B, mat(1.84, 1.12, 1.02, -.05, -.25, -.12)); h(box(.88, 1.06, .05), mat(0, 0, .11), "#1971c2"); h(box(.88, 1.06, .05), mat(0, 0, -.11), "#1971c2"); h(box(.07, 1.06, .27), mat(-.43, 0, 0), "#1864ab"); h(box(.8, .98, .18), mat(.01, 0, 0), "#fff8ea"); text(B, ARMR, mul(mat(1.84, 1.12, 1.02, -.05, -.25, -.12), mat(.03, .05, .14)), "ES", .36, "#fff"); };
  I["hand-wand"] = B => { const h = hand(B, H(-.25)); h(cyl(.05, .04, 1.1), mat(0, .25, 0), "#212529"); h(cyl(.055, .055, .2), mat(0, -.25, 0), "#fff"); h(star(.32, .45, 5, .12), mat(0, 1.0, 0), "#ffd43b"); };
  const pole = (B, draw) => { const h = hand(B, mat(1.55, .78, .98)); h(cyl(.035, .035, 2.0), mat(.29, .55, 0), "#adb5bd"); h(ico(.07, 0), mat(.29, 1.57, 0), GOLD); const cols = 12, rows = 8, W = .92, HH = .66; h(O3.grid(cols, rows, (i, j) => [.29 + -.02 + W * i / cols * .62, .85 + HH * j / rows, X(i * .75) * .06 + i / cols * .5]), null, (c, k) => draw(Math.floor(k / 2 / rows) / cols, (Math.floor(k / 2) % rows + .5) / rows), { jit: .015 }); };
  I["hand-flag"] = B => pole(B, (x, y) => (y > .25 && y < .75 ? "#ffc400" : "#c60b1e"));
  I["hand-sweflag"] = B => pole(B, (x, y) => ((x > .24 && x < .42) || (y > .37 && y < .63) ? "#fecc02" : "#006aa7"));
  I["hand-paella"] = B => { const m = mat(1.72, .96, 1.02, .6, 0, -.08, .86), h = hand(B, m); h(lathe([[.4, -.08], [.55, .1], [.58, .1], [.5, .06], [0, .05]], 18), null, "#2b3035"); h(cyl(.5, .5, .04, 16), mat(0, .07, 0), "#f4b400", { jit: .07 }); both(s => h(torus(.12, .035, 5, 9), mat(s * .62, .08, 0, PI / 2), "#495057")); for (let i = 0; i < 12; i++) { const a = i * 2.4, r = .12 + (i % 4) * .1; h(i % 3 ? ico(.045, 0) : torus(.08, .032, 5, 8, PI * 1.3), mat(X(a) * r, .12, C(a) * r, i % 3 ? 0 : 1.2, a), i % 3 ? (i % 2 ? "#2f9e44" : "#e03131") : "#ff8787"); } };
  I["hand-torch"] = B => { const m = H(-.18), h = hand(B, m), A = { basic: true, anim: { k: "flick", at: [2.0, 1.5, .98] } }; h(cyl(.07, .1, 1.0, 8), mat(0, .15, 0), "#7a4a1e"); h(cyl(.14, .24, .24, 9), mat(0, .72, 0), "#495057"); h(flame(.95, .27), mat(0, .78, 0), "#ff6b00", { anim: A.anim }); h(flame(.6, .17), mat(0, .82, .16), "#ffd43b", A); };
  I["hand-trophy"] = B => { const h = hand(B, mat(1.84, .82, 1.0, 0, 0, -.1)); h(box(.46, .14, .4), mat(0, .04, 0), "#7a4a1e"); h(cyl(.16, .07, .24, 10), mat(0, .22, 0), "#f59f00"); h(lathe([[.07, .32], [.26, .46], [.37, .72], [.4, 1.02], [.34, 1.02], [.3, .74], [0, .5]], 16), null, GOLD); both(s => h(torus(.17, .04, 6, 12, PI * 1.1), mat(s * .38, .76, 0, 0, 0, s > 0 ? -PI * .55 : PI * .45), DGOLD)); h(star(.14, .45, 5, .06), mat(0, .8, .37, -.12), "#fff"); };
  I["hand-saber"] = B => { const h = hand(B, H(-.24)); h(cyl(.09, .09, .55, 9), mat(0, 0, 0), "#495057"); [-.15, -.03, .09].forEach(y => h(cyl(.1, .1, .04, 9), mat(0, y, 0), "#adb5bd")); h(cyl(.13, .11, .1, 9), mat(0, .3, 0), "#868e96"); h(cyl(.045, .04, 1.55, 8), mat(0, 1.12, 0), "#fff", FLAT); h(cyl(.09, .08, 1.62, 8), mat(0, 1.14, 0), "#f06595", { basic: true, a: .55 }); h(cyl(.15, .13, 1.68, 8), mat(0, 1.14, 0), "#f783ac", { basic: true, a: .25 }); };
  I["hand-orb"] = B => { const m = mat(1.84, .84, 1.0), h = hand(B, m), A = { anim: { k: "bob" } }; h(cyl(.3, .16, .16, 10), mat(0, 0, 0), GOLD); h(cyl(.12, .3, .14, 10), mat(0, .14, 0), DGOLD); h(ico(.4, 2), mat(0, .66, 0), c => O3.mix(O3.rgb("#5f3dc4"), O3.rgb("#d0bfff"), Math.max(0, Math.min(1, c[1] / .8 + .5))), A); h(ico(.5, 2), mat(0, .66, 0), "#b197fc", { basic: true, a: .2, ...A }); h(star(.14, .3, 4, .03), mat(.05, .68, .44), "#fff", { basic: true, anim: { k: "spin", at: [1.84, 1.5, 1.0], v: 1.4 } }); };
  I["cos-whale"] = B => {
    // Valen simmar i en ring runt Okto
    const y = 1.62, R = 1.92, at = [0, y, 0], A = { anim: { k: "spin", at: [0, 0, 0], v: -.45 } }, a0 = .82, m = mat(X(a0) * R, y, C(a0) * R, 0, a0), h = (g, x, c, o) => B.add(0, g, x ? mul(m, x) : m, c, { ...o, ...A });
    const P = [[-.5, 0, 0], [-.2, .03, 0], [.15, .02, 0], [.42, .06, 0], [.6, .18, 0]], r = u => .27 * Math.pow(Math.sin(Math.min(1, u * .82 + .12) * PI), .75) + .025; h(tube(P, 10, 9, r), null, c => O3.mix(O3.rgb("#4dabf7"), O3.rgb("#b27cf0"), Math.max(0, Math.min(1, c[0] + .5)))); h(ico(.12, 1), mat(-.5, 0, 0), "#4dabf7");
    both(s => { h(slab([[0, 0], [.26, .1], [.3, .26], [.1, .16]], .05), mat(.58, .16, 0, s * 1.2, 0, 0), "#d0a2f7"); h(slab([[0, 0], [.2, -.04], [.26, .06]], .04), mat(-.18, -.1, s * .2, s * 2.0), "#74c0fc"); h(ico(.04, 1), mat(-.4, .05, s * .18), "#fff", FLAT); });
    [[-.42, .2], [-.12, .29], [.16, .26], [.4, .2]].forEach(([x, q], i, L) => { h(octa(.045), mat(x, q, .06), "#fff", FLAT); if (i) h(...rod([L[i - 1][0], L[i - 1][1], .06], [x, q, .06], .012, .012, 4), "#e5dbff", FLAT); }); [[-.3, .46], [-.4, .56], [-.2, .57], [-.3, .66]].forEach(([x, q], i) => h(star(.06, .35, 4, .02), mat(x, q, 0), i % 2 ? "#fff" : "#c5f6fa", FLAT));
  };
}
