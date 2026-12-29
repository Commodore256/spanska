"use strict";
// =====================================================================
//  🐙 Okto i 3D – formen, ljuset och kameran, och en liten egen WebGL-ritare (inget bibliotek, fungerar offline)
// =====================================================================
// Kläderna i 3D finns i okto3d-prylar.js. okto3d-vy.js visar figuren: levande i garderoben och på startsidan
// (i garderoben kan man dra för att snurra), som stillbild i resten av appen.
// Allt byggs av trianglar i listor: { p: [x,y,z …], n: [normaler, valfritt = mjuk yta] }.
const O3 = (() => {
  // ---------- Vektorer och matriser (kolumnvis, 4x4) ----------
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const mul = (a, b) => { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
  // Flytt, vridning (radianer, ordning x-y-z som i förlagan) och storlek
  function mat(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
    const a = Math.cos(rx), b = Math.sin(rx), c = Math.cos(ry), d = Math.sin(ry), e = Math.cos(rz), f = Math.sin(rz);
    return [c * e * sx, (a * f + b * e * d) * sx, (b * f - a * e * d) * sx, 0, -c * f * sy, (a * e - b * f * d) * sy, (b * e + a * f * d) * sy, 0, d * sz, -b * c * sz, a * c * sz, 0, x, y, z, 1];
  }
  const pt = (m, v) => [m[0] * v[0] + m[4] * v[1] + m[8] * v[2] + m[12], m[1] * v[0] + m[5] * v[1] + m[9] * v[2] + m[13], m[2] * v[0] + m[6] * v[1] + m[10] * v[2] + m[14]];
  // Normaler: bara rätt för jämn storlek, därför delas skalan ut
  function nrm(m, v) {
    const s = [0, 4, 8].map(i => m[i] ** 2 + m[i + 1] ** 2 + m[i + 2] ** 2 || 1);
    return norm([0, 1, 2].map(r => m[r] * v[0] / s[0] + m[4 + r] * v[1] / s[1] + m[8 + r] * v[2] / s[2]));
  }
  // ---------- Färg ----------
  const rgb = h => { if (Array.isArray(h)) return h; h = h.replace("#", ""); if (h.length === 3) h = [...h].map(c => c + c).join(""); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255); };
  function lighten(c, d) {   // ändrar ljusheten (HSL) – ger varje triangel sin egen nyans
    const [r, g, b] = c, M = Math.max(r, g, b), m = Math.min(r, g, b); let h = 0, s = 0, l = (M + m) / 2;
    if (M !== m) { const D = M - m; s = l <= .5 ? D / (M + m) : D / (2 - M - m); h = M === r ? (g - b) / D + (g < b ? 6 : 0) : M === g ? (b - r) / D + 2 : (r - g) / D + 4; h /= 6; }
    l = Math.max(0, Math.min(1, l + d)); if (!s) return [l, l, l];
    const q = l <= .5 ? l * (1 + s) : l + s - l * s, k = 2 * l - q, f = t => { t = (t + 1) % 1; return t < 1 / 6 ? k + (q - k) * 6 * t : t < .5 ? q : t < 2 / 3 ? k + (q - k) * 6 * (2 / 3 - t) : k; };
    return [f(h + 1 / 3), f(h), f(h - 1 / 3)];
  }
  let seed = 7; const rnd = () => { seed = seed * 16807 % 2147483647; return seed / 2147483647; };
  // ---------- Former ----------
  const T5 = (1 + Math.sqrt(5)) / 2;
  const IV = [[-1, T5, 0], [1, T5, 0], [-1, -T5, 0], [1, -T5, 0], [0, -1, T5], [0, 1, T5], [0, -1, -T5], [0, 1, -T5], [T5, 0, -1], [T5, 0, 1], [-T5, 0, -1], [-T5, 0, 1]];
  const IF = [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8, 3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1];
  function poly(V, F, r, d, smooth) {
    const p = [], n = [], cols = d + 1;
    const put = v => { const u = norm(v); p.push(Math.fround(u[0] * r), Math.fround(u[1] * r), Math.fround(u[2] * r)); n.push(...u); };
    for (let f = 0; f < F.length; f += 3) {
      const [a, b, c] = [V[F[f]], V[F[f + 1]], V[F[f + 2]]], v = [];
      for (let i = 0; i <= cols; i++) { const A = mix(a, c, i / cols), B = mix(b, c, i / cols), rows = cols - i; v[i] = []; for (let j = 0; j <= rows; j++) v[i][j] = j === 0 && i === cols ? A : mix(A, B, j / rows); }
      for (let i = 0; i < cols; i++) for (let j = 0; j < 2 * (cols - i) - 1; j++) { const k = Math.floor(j / 2); (j % 2 ? [v[i][k + 1], v[i + 1][k + 1], v[i + 1][k]] : [v[i][k + 1], v[i + 1][k], v[i][k]]).forEach(put); }
    }
    return smooth ? { p, n } : { p };
  }
  const ico = (r, d = 1, smooth = false) => poly(IV, IF, r, d, smooth);
  const octa = r => poly([[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], [0, 2, 4, 0, 4, 3, 0, 3, 5, 0, 5, 2, 1, 2, 5, 1, 5, 3, 1, 3, 4, 1, 4, 2], r, 0);
  // Rutnät av punkter → trianglar. f(i, j) ger punkten.
  function grid(nx, ny, f) {
    const p = [];
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) for (const [a, b] of [[0, 0], [1, 0], [0, 1], [0, 1], [1, 0], [1, 1]]) p.push(...f(i + a, j + b));
    return { p };
  }
  // Svarvad form runt y-axeln: prof = [[radie, y], …] nerifrån och upp. wob(vinkel, i) flyttar y.
  function lathe(prof, seg = 14, a0 = 0, a1 = Math.PI * 2, wob) {
    return grid(seg, prof.length - 1, (i, j) => { const a = a0 + (a1 - a0) * i / seg, [r, y] = prof[j]; return [Math.sin(a) * r, y + (wob ? wob(a, j) : 0), Math.cos(a) * r]; });
  }
  const cyl = (r1, r2, h, seg = 8) => lathe([[0, -h / 2], [r1, -h / 2], [r2, h / 2], [0, h / 2]], seg);
  const torus = (R, r, s1 = 6, s2 = 18, arc = Math.PI * 2) => grid(s2, s1, (i, j) => { const u = i / s2 * arc, v = j / s1 * Math.PI * 2; return [(R + r * Math.cos(v)) * Math.cos(u), (R + r * Math.cos(v)) * Math.sin(u), r * Math.sin(v)]; });
  function box(w, h, d) {
    const p = [], q = (a, b, c, e) => p.push(...a, ...b, ...c, ...a, ...c, ...e), x = w / 2, y = h / 2, z = d / 2;
    q([-x, -y, z], [x, -y, z], [x, y, z], [-x, y, z]); q([x, -y, -z], [-x, -y, -z], [-x, y, -z], [x, y, -z]); q([x, -y, z], [x, -y, -z], [x, y, -z], [x, y, z]);
    q([-x, -y, -z], [-x, -y, z], [-x, y, z], [-x, y, -z]); q([-x, y, z], [x, y, z], [x, y, -z], [-x, y, -z]); q([-x, -y, -z], [x, -y, -z], [x, -y, z], [-x, -y, z]);
    return { p };
  }
  // En platt figur med tjocklek (stjärna, hjärta …). pts moturs runt mitten.
  function slab(pts, d) {
    const p = [], z = d / 2, n = pts.length, c = [pts.reduce((s, q) => s + q[0], 0) / n, pts.reduce((s, q) => s + q[1], 0) / n];
    pts.forEach((a, i) => { const b = pts[(i + 1) % n]; p.push(...c, z, ...a, z, ...b, z, ...c, -z, ...b, -z, ...a, -z, ...a, z, ...a, -z, ...b, z, ...b, z, ...a, -z, ...b, -z); });
    return { p };
  }
  const star = (r, k = .45, n = 5, d = .08) => slab(Array.from({ length: n * 2 }, (_, i) => { const a = Math.PI / 2 + i * Math.PI / n, q = i % 2 ? r * k : r; return [Math.cos(a) * q, Math.sin(a) * q]; }), d);
  const heart = (r, d = .1) => slab(Array.from({ length: 22 }, (_, i) => { const a = i / 22 * Math.PI * 2; return [-r * Math.sin(a) ** 3, r * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16]; }), d);
  const disc = (r, seg = 12) => ({ p: Array.from({ length: seg }, (_, i) => [0, 0, 0, ...[i, i + 1].flatMap(k => [r * Math.cos(k / seg * 2 * Math.PI), r * Math.sin(k / seg * 2 * Math.PI), 0])]).flat() });
  // ---------- Mjuk kurva och rör längs den ----------
  function curve(P) {
    const l = P.length;
    const at = t => {
      const q = (l - 1) * t; let i = Math.floor(q), w = q - i; if (w === 0 && i === l - 1) { i = l - 2; w = 1; }
      const p1 = P[i], p2 = P[i + 1], p0 = i > 0 ? P[i - 1] : add(sub(P[0], P[1]), P[0]), p3 = i + 2 < l ? P[i + 2] : add(sub(P[l - 1], P[l - 2]), P[l - 1]);
      const dd = (a, b) => Math.pow(sub(a, b).reduce((s, v) => s + v * v, 0), .25); let d0 = dd(p0, p1), d1 = dd(p1, p2), d2 = dd(p2, p3);
      if (d1 < 1e-4) d1 = 1; if (d0 < 1e-4) d0 = d1; if (d2 < 1e-4) d2 = d1;
      return [0, 1, 2].map(k => { const a = p0[k], b = p1[k], c = p2[k], d = p3[k]; const m1 = ((b - a) / d0 - (c - a) / (d0 + d1) + (c - b) / d1) * d1, m2 = ((c - b) / d1 - (d - b) / (d1 + d2) + (d - c) / d2) * d1; return b + m1 * w + (-3 * b + 3 * c - 2 * m1 - m2) * w * w + (2 * b - 2 * c + m1 + m2) * w ** 3; });
    };
    const L = [0]; let last = at(0); for (let i = 1; i <= 200; i++) { const c = at(i / 200); L.push(L[i - 1] + Math.hypot(...sub(c, last))); last = c; }
    const u2t = u => { const g = u * L[200]; let i = 0; while (i < 199 && L[i + 1] <= g) i++; return (i + (g - L[i]) / (L[i + 1] - L[i])) / 200; };
    return { at: u => at(u2t(u)), tan: u => { const t = u2t(u), a = Math.max(0, t - 1e-4), b = Math.min(1, t + 1e-4); return norm(sub(at(b), at(a))); } };
  }
  const rotAx = (v, k, a) => { const c = Math.cos(a), s = Math.sin(a), x = cross(k, v), d = dot(k, v) * (1 - c); return [0, 1, 2].map(i => v[i] * c + x[i] * s + k[i] * d); };
  // rad(u) = radien längs röret, from/to = bara en bit av det (ärmar)
  function tube(P, seg, rs, rad, to = seg) {
    const C = curve(P), T = [], N = [], R = [];
    for (let i = 0; i <= seg; i++) T.push(C.tan(i / seg));
    const a = T[0].map(Math.abs); let m = Infinity, n0 = [0, 0, 0];
    [0, 1, 2].forEach(k => { if (a[k] <= m) { m = a[k]; n0 = [0, 0, 0]; n0[k] = 1; } });
    N[0] = cross(T[0], norm(cross(T[0], n0)));
    for (let i = 1; i <= seg; i++) { const v = cross(T[i - 1], T[i]), l = Math.hypot(...v); N[i] = l > 2.2e-16 ? rotAx(N[i - 1], norm(v), Math.acos(Math.max(-1, Math.min(1, dot(T[i - 1], T[i]))))) : N[i - 1]; }
    for (let i = 0; i <= seg; i++) { const c = C.at(i / seg), B = cross(T[i], N[i]), r = rad(i / seg); R.push(Array.from({ length: rs + 1 }, (_, j) => { const v = j / rs * Math.PI * 2, s = Math.sin(v), k = -Math.cos(v); return [0, 1, 2].map(q => c[q] + r * (k * N[i][q] + s * B[q])); })); }
    const p = []; for (let j = 1; j <= to; j++) for (let i = 1; i <= rs; i++) { const A = R[j - 1][i - 1], B = R[j][i - 1], D = R[j][i], E = R[j - 1][i]; p.push(...A, ...B, ...E, ...B, ...D, ...E); }
    return { p };
  }
  // ---------- Bygge: allt samlas i delar { g: grupp, alpha, anim, v: [punkt 3, normal 3, färg 4] } ----------
  // g: 0 = kroppen, 1 = huvudet, 2–7 = armarna som hänger, 8 = höger lyft arm, 9 = vänster, 10 = ögonen (blinkar)
  // o: basic = lyser själv, a = genomskinlighet, jit = nyansskillnad mellan trianglarna, anim = rörelse (animAt)
  const FL = 10;
  function Build() {
    const parts = [];
    return { parts, add(g, geo, m, color, o = {}) {
      const alpha = (o.a ?? 1) < 1, key = alpha + "|" + (o.anim ? JSON.stringify(o.anim) : "");
      let P = parts.find(x => x.g === g && x.key === key); if (!P) { P = { g, key, alpha, anim: o.anim || null, v: [] }; parts.push(P); }
      const p = geo.p, jit = o.jit ?? .035, flip = m && dot(cross(m.slice(0, 3), m.slice(4, 7)), m.slice(8, 11)) < 0, fixed = typeof color === "function" ? null : rgb(color);
      for (let i = 0; i < p.length; i += 9) {
        const ix = flip ? [0, 6, 3] : [0, 3, 6], V = ix.map(k => [p[i + k], p[i + k + 1], p[i + k + 2]]), W = m ? V.map(v => pt(m, v)) : V;
        const n = cross(sub(W[1], W[0]), sub(W[2], W[0])); if (dot(n, n) < 1e-14) continue;
        const F = norm(n); let c = fixed || rgb(color([0, 1, 2].map(k => (V[0][k] + V[1][k] + V[2][k]) / 3), i / 9));
        if (jit && !o.basic) c = lighten(c, (hash(i, P.v.length) - .5) * 2 * jit);
        W.forEach((w, k) => P.v.push(...w, ...(o.basic ? [0, 0, 0] : geo.n ? nrm(m || mat(), geo.n.slice(i + ix[k], i + ix[k] + 3)) : F), ...c, o.a ?? 1));
      }
      return this;
    } };
  }
  const hash = (a, b) => { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s); };
  // ---------- Okto (samma tal som i förlagan) ----------
  const SKIN = ["#b79bff", "#7c4dea"], ARM_Y = -.28, HEAD_Y = .62;
  const LOW = [[0, 0, .35], [0, -.42, .85], [0, -.86, 1.3], [0, -.95, 1.75], [0, -.68, 2.02], [0, -.42, 1.86]], ANG = [.36, -.36, 1.15, -1.15, 2.25, -2.25];
  const ARM_R = [[.6, .05, .45], [1.25, -.3, .75], [1.78, -.05, .85], [1.9, .45, .88], [1.82, .78, .95]], ARM_L = [[-.6, .05, .45], [-1.25, -.3, .75], [-1.78, -.05, .85], [-1.92, .42, .88], [-1.84, .76, .95]];
  function body() {
    const B = Build(); seed = 7; const hi = rgb(SKIN[0]), lo = rgb(SKIN[1]);
    const skin = (g, geo, y0, y1) => {
      const s = []; for (let i = 0; i < geo.p.length; i += 9) s.push((rnd() - .5) * .18);
      B.add(g, geo, null, (c, i) => lighten(mix(lo, hi, Math.max(0, Math.min(1, (c[1] - y0) / (y1 - y0)))), s[i] * .55), { jit: 0 });
    };
    const h = ico(1.32, 3), seen = {};
    for (let i = 0; i < h.p.length; i += 3) {
      const [x, y, z] = h.p.slice(i, i + 3), k = [x, y, z].map(q => q.toFixed(3)).join(), j = seen[k] || (seen[k] = [1 + (rnd() - .5) * .045, 1 + (rnd() - .5) * .045, 1 + (rnd() - .5) * .045]), n = y / 1.32, w = n > 0 ? 1.03 : 1.03 - .2 * n * n;
      h.p[i] = x * w * j[0]; h.p[i + 1] = y * (n > 0 ? 1.13 : .88) * j[1]; h.p[i + 2] = z * w * .97 * j[2];
    }
    skin(1, { p: h.p }, -2.1, 1.4);
    const arm = (g, P, r) => { skin(g, tube(P, 11, 6, u => r * (1 - .8 * Math.pow(u, 1.15))), -1.25, .35); const t = ico(r * .24, 0), e = P[P.length - 1]; t.p = t.p.map((v, i) => v + e[i % 3]); skin(g, t, -1.25, .35); };
    ANG.forEach((a, i) => arm(2 + i, LOW.map(([x, y, z]) => [x + (i % 2 ? 1 : -1) * .12 * z * (i < 2 ? -.4 : .5), y + (i > 3 ? .12 : 0), z * (i < 2 ? .8 : .92)]), .33));
    arm(8, ARM_R, .29); arm(9, ARM_L, .29);
    return B.parts;
  }
  // Ansiktet: ögon och mun efter humör. covers = prylen i ansiktet är ögonen.
  const EYE = s => mat(s * .46, -.12, 1.14, .04, s * .3), FLAT = { basic: true, jit: 0 }, INK = "#1c1033";
  function face(B, mood, covers) {
    for (const s of [-1, 1]) {
      const E = EYE(s), ball = (r, x, y, z, c) => B.add(10, ico(r, 3, true), mul(E, mat(x, y, z, 0, 0, 0, 1, 1.12, r > .3 ? .5 : .45)), c, { jit: 0 }), F = mul(E, mat(0, 0, .2));
      const arc = up => B.add(10, torus(.24, .055, 5, 12, Math.PI), mul(E, mat(0, up ? -.1 : .08, .16, 0, 0, up ? 0 : Math.PI)), INK, FLAT);
      if (covers) { /* prylen ritar ögonen */ }
      else if (mood === "happy" || mood === "wave" || mood === "proud") arc(true);
      else if (mood === "sleepy") arc(false);
      else if (mood === "love") B.add(10, heart(.33), F, "#ff4d6d", { jit: 0 });
      else if (mood === "celebrate") B.add(10, star(.38, .48, 5, .12), F, "#ffd43b", { jit: 0 });
      else {
        const small = mood === "shock", up = mood === "think" ? .09 : 0;
        ball(.35, 0, 0, 0, "#ffffff"); ball(small ? .15 : .235, -s * .04, -.01 + up, small ? .14 : .115, "#241a3d");
        const hl = (r, x, y) => B.add(10, disc(r), mul(E, mat(x - s * .04, y + up, small ? .215 : .235)), "#fff", FLAT);
        hl(small ? .045 : .075, small ? -.05 : -.07, small ? .06 : .1); if (!small) hl(.036, .08, -.09);
      }
      const brow = { sad: [.5, -s * .38], think: [s > 0 ? .62 : .48, s > 0 ? .22 : -.05], proud: [.42, s * .2] }[mood];
      if (brow) B.add(1, box(.4, .075, .07), mat(s * .47, -.12 + brow[0], 1.27 - Math.pow(brow[0], 2) * .3, -.2, s * .35, brow[1]), "#4a2aa0", { jit: 0 });
      // Kinden: en platt oval som ligger mot huvudet
      const at = [s * .8, -.52, 1.01], z = norm(sub([s * 2.5, -1.25, 3.6], at)), x = norm(cross([0, 1, 0], z)), y = cross(z, x);
      B.add(1, disc(.15, 7), mul([...x, 0, ...y, 0, ...z, 0, ...at, 1], mat(0, 0, .01, 0, 0, 0, 1, .62, 1)), "#ff7fa8", { basic: true, a: .62 });
    }
    const drop = (x, y, z, r) => { B.add(1, ico(r, 1), mat(x, y, z), "#74c0fc", { jit: .02 }); B.add(1, lathe([[r * .82, r * .4], [0, r * 2.1]], 7), mat(x, y, z), "#74c0fc", { jit: .02 }); };
    if (mood === "sad") drop(-.62, -.62, 1.16, .1); if (mood === "shock") drop(1.12, .55, .98, .12);
    const M = mat(0, -.38, 1.325, .3);
    if (["happy", "love", "celebrate"].includes(mood)) {
      const half = (r, a) => ({ p: Array.from({ length: 12 }, (_, i) => [0, 0, 0, ...[i, i + 1].flatMap(k => [-r * Math.cos(k / 12 * Math.PI), -r * a * Math.sin(k / 12 * Math.PI), 0])]).flat() });
      B.add(1, half(.25, 1.1), M, INK, FLAT); B.add(1, disc(.1), mul(M, mat(0, -.17, .006, 0, 0, 0, 1.2, .7, 1)), "#ff7fa8", FLAT);
    } else if (mood === "shock" || mood === "sleepy") B.add(1, disc(.1, 14), mul(M, mat(0, -.12, .02, 0, 0, 0, 1, 1.25, 1)), INK, FLAT);
    else if (mood === "think") B.add(1, box(.3, .07, .05), mat(.03, -.52, 1.27, .3, 0, .08), INK, FLAT);
    else if (mood === "sad") B.add(1, torus(.17, .04, 5, 10, Math.PI), mat(0, -.62, 1.22, .3), INK, FLAT);
    else B.add(1, torus(.17, .04, 5, 10, Math.PI), mat(0, -.4, 1.3, .18, 0, Math.PI + (mood === "proud" ? .18 : 0)), INK, FLAT);
  }
  // Det Okto håller i när inget tillbehör är på
  function hold(B) {
    const C = mat(1.86, 1.1, 1.02, -.05, -.2, -.16); B.add(8, box(.86, 1.08, .05), C, "#fff8ea", { jit: 0 }); B.add(8, box(.86, 1.08, .05), mul(C, mat(.09, .05, -.07, 0, 0, -.12)), "#ffc94d", { jit: 0 });
    [[.5, .24, "#4b3a86"], [.36, .06, "#c9bfe4"], [.5, -.1, "#c9bfe4"]].forEach(([w, y, c]) => B.add(8, box(w, .075, .02), mul(C, mat(0, y, .035)), c, { jit: 0 }));
    const P = mat(-1.84, 1.02, 1.02, 0, 0, .3), k = (a, b, h, c, y) => B.add(9, cyl(b, a, h, 6), mul(P, mat(0, y, 0)), c, { jit: 0 });
    k(.095, .095, .95, "#ffc233", 0); k(0, .095, .2, "#f3d3a4", .575); k(0, .036, .076, "#33293f", .638); k(.097, .097, .08, "#c4c9d4", -.5); k(.095, .095, .13, "#ff8fa3", -.6);
  }
  // ---------- Rörelserna: var varje grupp är vid tiden s (sekunder) ----------
  function pose(s, ry, mood, still) {
    const cel = mood === "celebrate", hop = cel ? Math.abs(Math.sin(s * 5)) * .28 : mood === "happy" || mood === "love" ? Math.abs(Math.sin(s * 4.2)) * .13 : 0;
    const root = mat(0, Math.sin(s * 1.5) * .06 + hop, 0, 0, ry), M = [root];
    M[1] = mul(root, mat(0, HEAD_Y, 0, 0, 0, mood === "think" ? .09 : 0, 1, 1 + Math.sin(s * 1.5 + .6) * .012, 1));
    for (let i = 0; i < 8; i++) { const up = i > 5; let rz = Math.sin(s * 1.5 + i * 1.1) * (up ? .035 : .05); if (up && cel) rz = (i === 6 ? 1 : -1) * .1 + Math.sin(s * 12) * .1; if (i === 6 && mood === "wave") rz = Math.sin(s * 10) * .16; M[2 + i] = mul(root, mat(0, ARM_Y, 0, Math.cos(s * 1.3 + i * .9) * (up ? .02 : .04), up ? 0 : ANG[i], rz)); }
    const k = !still && s % 4.2 < .14 && s > 1 ? .12 : 1; M[10] = mul(M[1], mul(mat(0, -.12, 0), mul(mat(0, 0, 0, 0, 0, 0, 1, k, 1), mat(0, .12, 0))));
    return M;
  }
  // ---------- Ljuset ----------
  const LIGHT = { sky: [.74, .74, .74], ground: rgb("#9a8ac0").map(v => v * .74), d1: norm([-3, 5, 6]), c1: rgb("#fff1dd").map(v => v * .62), d2: norm([5, 1, -3]), c2: rgb("#9fb4ff").map(v => v * .35) };
  const CAM = { y: .55, z: 9.6, look: .2 };
  const VIEW = (() => { const z = norm([0, CAM.y - CAM.look, CAM.z]), x = [1, 0, 0], y = cross(z, x), e = [0, CAM.y, CAM.z]; return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]; })();
  // ---------- WebGL ----------
  const VS = `attribute vec3 p,n;attribute vec4 c;uniform mat4 M,V;uniform vec3 S,sky,gnd,d1,c1,d2,c2;varying vec4 vc;varying vec3 L,K;
vec3 li(vec3 N){return mix(gnd,sky,N.y*.5+.5)+c1*max(dot(N,d1),0.)+c2*max(dot(N,d2),0.);}
void main(){vec4 e=V*M*vec4(p,1.);float w=-e.z;gl_Position=vec4(e.x*S.x,e.y*S.y+S.z*w,2.*w-15.,w);
if(dot(n,n)<.01){L=K=vec3(1.);}else{vec3 N=normalize(mat3(M)*n);L=li(N);K=li(-N);}vc=c;}`;
  const FS = `precision mediump float;varying vec4 vc;varying vec3 L,K;void main(){gl_FragColor=vec4(min(vc.rgb*(gl_FrontFacing?L:K),1.)*vc.a,vc.a);}`;
  function GL(cv) {
    const gl = cv.getContext("webgl", { alpha: true, antialias: true, premultipliedAlpha: true }); if (!gl) return null;
    const pr = gl.createProgram();
    for (const [t, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const o = gl.createShader(t); gl.shaderSource(o, src); gl.compileShader(o); gl.attachShader(pr, o); }
    gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
    gl.useProgram(pr);
    const U = n => gl.getUniformLocation(pr, n), A = ["p", "n", "c"].map(n => gl.getAttribLocation(pr, n)), uM = U("M"), uS = U("S"); A.forEach(a => gl.enableVertexAttribArray(a));
    gl.uniformMatrix4fv(U("V"), false, VIEW); for (const [k, v] of [["sky", LIGHT.sky], ["gnd", LIGHT.ground], ["d1", LIGHT.d1], ["c1", LIGHT.c1], ["d2", LIGHT.d2], ["c2", LIGHT.c2]]) gl.uniform3fv(U(k), v);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.clearColor(0, 0, 0, 0);
    return {
      gl,
      up: parts => parts.map(P => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(P.v), gl.STATIC_DRAW); return { g: P.g, alpha: P.alpha, anim: P.anim, b, n: P.v.length / FL }; }),
      free: list => list.forEach(P => gl.deleteBuffer(P.b)),
      // w, h = rutans storlek i bildpunkter, unit = bildpunkter per längdenhet, cy = vilken höjd som ska ligga mitt i rutan
      draw(list, M, s, w, h, unit, cy) {
        if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
        gl.viewport(0, 0, w, h); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        const k = unit * Math.hypot(CAM.y - CAM.look, CAM.z); gl.uniform3f(uS, 2 * k / w, 2 * k / h, -2 * unit * (cy - CAM.look) / h);
        for (const alpha of [false, true]) for (const P of list) {   // det genomskinliga sist
          if (P.alpha !== alpha) continue;
          gl.depthMask(!alpha); gl.bindBuffer(gl.ARRAY_BUFFER, P.b); [3, 3, 4].reduce((o, n, i) => (gl.vertexAttribPointer(A[i], n, gl.FLOAT, false, FL * 4, o * 4), o + n), 0);
          gl.uniformMatrix4fv(uM, false, P.anim ? mul(M[P.g], animAt(P.anim, s)) : M[P.g]); gl.drawArrays(gl.TRIANGLES, 0, P.n);
        }
      }
    };
  }
  // Prylar som rör sig: spin (snurrar runt en punkt), bob (svävar), flick (fladdrar), flap (vingar)
  function animAt(a, s) {
    const c = a.at || [0, 0, 0], tilt = a.tilt ? mat(0, 0, 0, a.tilt[0], 0, a.tilt[1]) : null;
    if (a.k === "spin") { const r = s * (a.v || 2), R = a.ax === "z" ? mat(0, 0, 0, 0, 0, r) : mat(0, 0, 0, 0, r); return mul(mat(...c), mul(tilt ? mul(tilt, R) : R, mat(-c[0], -c[1], -c[2]))); }
    if (a.k === "bob") return mat(0, Math.sin(s * 2.4) * .06, 0);
    if (a.k === "flick") { const q = 1 + Math.sin(s * 11 + c[0]) * .07; return mul(mat(...c), mul(mat(0, 0, 0, 0, 0, Math.sin(s * 7) * .05, 1, q, 1), mat(-c[0], -c[1], -c[2]))); }
    if (a.k === "flap") return mul(mat(...c), mul(mat(0, 0, 0, 0, Math.sin(s * 3.6) * .22 * a.d, 0), mat(-c[0], -c[1], -c[2])));
    return mat();
  }
  return { mat, mul, pt, norm, sub, add, cross, mix, rgb, lighten, ico, octa, grid, lathe, cyl, torus, box, slab, star, heart, disc, tube, curve, Build, body, face, hold, pose, GL, EYE, FLAT, ARM_R, ARM_L };
})();
