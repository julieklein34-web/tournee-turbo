// Relief de l'île, réseau routier et carte d'ombre du soleil (tout est calculé, aucun fichier externe)
import * as THREE from 'three';

import { rng, noise3, fbm, clamp, lerp, ss } from './noise.js';
import { MAP, CFG } from './maps.js';
import { network } from './roads.js';

export { rng, noise3, fbm, clamp, lerp, ss, MAP, CFG };
export const ISLE = MAP === 'ile', REG = MAP === 'region', N = CFG.N, CELL = CFG.CELL, HALF = N * CELL / 2;
export const SUN = new THREE.Vector3(...CFG.sun).normalize();

// --- régions : le relief et la végétation en découlent ---
export const LAKE = ISLE ? [-300, 95, .9, 78] : [-560, 120, .8, 74], VILLAGE = [0, 228];
export const biome = (x, z) => { if (CFG.gen) return CFG.biome(x, z); if (ISLE) return { canyon: .85, alp: 0, forest: 0, field: .1 }; const w = (fbm(x * .006 + 3, z * .006, 3) - .5) * 260, canyon = ss(330, 470, x + w * .5) * ss(420, 300, z + w * .3) * ss(-420, -300, z), alp = ss(-230, -420, z + w * .6), forest = Math.max(ss(-250, -400, x + w) * ss(430, 330, z), alp * .75) * (1 - canyon); return { canyon, alp, forest, field: (1 - canyon) * (1 - forest) * (1 - alp) }; };
const MESAS = [[450, -62, 38, 34], [602, -122, 46, 42], [628, 16, 44, 38], [448, 112, 38, 30], [590, 142, 30, 32], [796, -66, 48, 52], [420, 190, 24, 22], [820, 120, 46, 44], [690, 60, 26, 30], [560, -290, 34, 30]];
const MESAS_I = [[-20, -60, 140, 34], [-24, -66, 86, 24], [192, -112, 52, 40], [-168, 66, 40, 30], [196, 112, 34, 26], [-20, -235, 42, 26]];
function isleHeight(x, z) {
  const r = Math.hypot(x, z * 1.08), d = 398 + (fbm(x * .008 + 9, z * .008 + 3, 3) - .5) * 90 - r, inland = ss(35, 170, d);
  let h = d < 0 ? Math.max(d * .11, -13) : 3.2 * ss(0, 60, d) + d * .008; h += inland * ((fbm(x * .011, z * .011, 4) - .3) * 34 + fbm(x * .05 + 4, z * .05, 3) * 3);
  const wob = (fbm(x * .02 + 50, z * .02, 4) - .5) * 60 + (noise3(x * .13, 2, z * .13) - .5) * 9;
  for (const [mx, mz, mr, mh] of MESAS_I) { const q = Math.hypot(x - mx, z - mz) + wob * Math.min(1, mr / 80); h += mh * (.62 * ss(mr, mr - 11, q) + .38 * ss(mr - 17, mr - 25, q)); }
  h = lerp(h, 5 + (fbm(x * .02, z * .02, 2) - .5) * 1.6, 1 - ss(105, 165, Math.hypot(x, (z - 228) * 1.05)));
  return lerp(h, -.34 + (fbm(x * .05, z * .05, 3) - .5) * 1.1, 1 - ss(48, 105, Math.hypot((x + 300) * .9, z - 95)));
}
const HW = CFG.gen ? CFG.hway : [];
function corridor(h, x, z) { // vallée douce autour de l'autoroute, pour éviter les rampes impossibles
  const ax = Math.abs(x); if (ax > 1345) return h; let d = 1e9; for (let i = 1; i < HW.length; i++) { const [px, pz] = HW[i - 1], [qx, qz] = HW[i], dx = qx - px, dz = qz - pz, t = clamp(((x - px) * dx + (z - pz) * dz) / (dx * dx + dz * dz), 0, 1); d = Math.min(d, Math.hypot(x - px - dx * t, z - pz - dz * t)); }
  if (d > 250) return h; const g = 11 + (fbm(x * .0021 + 31, z * .0021, 2) - .5) * 26 + (fbm(x * .013, z * .013, 3) - .5) * 5; return h > g ? lerp(h, Math.max(g, 3), (1 - ss(45, 250, d)) * (1 - ss(1290, 1345, ax))) : h;
}
function baseHeight(x, z) {
  if (CFG.gen) return corridor(CFG.height(x, z, HALF), x, z); if (ISLE) return isleHeight(x, z);
  const n = fbm(x * .0042 + 9, z * .0042 + 3, 3), m = fbm(x * .012, z * .012, 4), rough = fbm(x * .045 + 4, z * .045, 3);
  let h = 15 + (n - .5) * 58 + (m - .5) * 22 + (rough - .5) * 4;
  const mt = ss(-225, -650, z + (n - .5) * 80), ridge = 1 - Math.abs(fbm(x * .009 + 20, z * .009 + 8, 4) * 2 - 1);
  h += mt * 98 * (1 - .35 * ss(420, 760, Math.abs(x))) + mt * (ridge - .6) * 60 + ss(-700, -860, z) * (70 + ridge * 90);
  h += 34 * ss(150, 20, Math.hypot(x + 20, z + 62)) + ss(800, 935, Math.abs(x)) * (45 + m * 70) * ss(860, 700, z);
  const wob = (fbm(x * .02 + 50, z * .02, 4) - .5) * 50 + (noise3(x * .13, 2, z * .13) - .5) * 8;
  for (const [mx, mz, mr, mh] of MESAS) { const q0 = Math.hypot(x - mx, z - mz); if (q0 > mr + 40) continue; const q = q0 + wob * .5; h += mh * (.62 * ss(mr, mr - 10, q) + .38 * ss(mr - 15, mr - 23, q)); }
  h = Math.max(h, 2.5 + rough * 1.5);
  h = lerp(h, 9 + (m - .5) * 1.6, 1 - ss(100, 170, Math.hypot(x, (z - 228) * 1.05)));
  const sea = z + (n - .5) * 120 - 790; h = lerp(h, 3 + m * 3, ss(-120, -20, sea)); if (sea > -20) h = lerp(h, -Math.min((sea + 20) * .13, 13) + 2.5, ss(-20, 20, sea));
  const lag = 1 - ss(78, 175, Math.hypot((x - LAKE[0]) * .8, z - LAKE[1]) + wob * .6); return lerp(h, -.42 + (m - .5) * 1.5, lag);
}

// --- réseau : H autoroute, M route, S petite route, P chemin de terre, V rue pavée ---
export const CLS = { H: { hw: 9, pave: 1, cost: .95 }, M: { hw: 4.2, pave: 1, cost: 1.05 }, S: { hw: 2.9, pave: 1, cost: .82 }, P: { hw: 2.1, pave: 0, cost: .74 }, V: { hw: 4, pave: 1, cost: 1 } };
const rp = (cx, cz, k) => [Math.round(cx + 17 * Math.cos(k * Math.PI / 4)), Math.round(cz + 17 * Math.sin(k * Math.PI / 4))];
export const ROUNDS = [[-400, 400], [400, 400]], [A, B] = ROUNDS.map(c => k => rp(c[0], c[1], k));
const LOOP = [[0, 318], [110, 312], [215, 262], [300, 170], [330, 50], [300, -80], [215, -175], [90, -215], [-40, -205], [-160, -190], [-250, -110], [-300, 10], [-285, 130], [-225, 240], [-115, 305]];
const HWAY = [[-950, 465], [-700, 500], [-450, 545], [-200, 520], [0, 500], [220, 515], [450, 560], [700, 520], [950, 465]];
const ROADS = [
  ['V', [-70, 240], [0, 240], [70, 240]], ['V', [-70, 180], [0, 180], [70, 180]], ['V', [-70, 240], [-70, 180]], ['V', [0, 318], [0, 240], [0, 180]], ['V', [70, 240], [70, 180]], ['V', [-115, 305], [-70, 240]], ['V', [110, 312], [70, 240]],
  // autour du village et colline centrale
  ['P', [-70, 180], [-160, 165], [-235, 150], [-285, 130]], ['S', [70, 180], [170, 178], [300, 170]], ['S', [0, 180], [12, 125], [66, 64], [72, -10], [30, -62], [-22, -72]], ['P', [66, 64], [150, 46], [235, 60], [330, 50]],
  ['P', [-22, -72], [-92, -92], [-150, -150], [-160, -190]], ['P', [-92, -92], [-165, -40], [-240, -8], [-300, 10]], ['S', [30, -62], [62, -130], [90, -215]],
  // échangeurs et ronds-points
  ['M', A(2), [-405, 470], [-450, 545]], ['M', A(0), [-320, 380], [-260, 310], [-225, 240]], ['S', A(4), [-500, 380], [-620, 300]], ['P', A(6), [-420, 310], [-380, 220], [-285, 130]],
  ['M', B(2), [430, 480], [450, 560]], ['M', B(4), [310, 360], [260, 310], [215, 262]], ['S', B(0), [500, 380], [600, 310]], ['P', B(6), [410, 300], [370, 220], [300, 170]],
  // champs, ponts sur l'autoroute, côte
  ['P', [110, 312], [130, 400], [200, 440], [310, 360]], ['P', [-115, 305], [-130, 400], [-220, 440], [-320, 380]], ['P', [10, 400], [70, 385], [130, 400]], ['P', [10, 400], [-60, 415], [-130, 400]],
  ['S*', [0, 318], [10, 400], [2, 500], [-10, 600], [0, 700]], ['S*', [-560, 690], [-660, 610], [-705, 500], [-690, 380], [-620, 300]], ['S*', [600, 660], [690, 600], [704, 520], [690, 400], [600, 310]],
  ['S', [-560, 690], [-400, 720], [-250, 700], [-120, 735], [0, 700], [140, 725], [300, 695], [450, 720], [600, 660]], ['P', [-10, 600], [-120, 630], [-250, 700]], ['P', [-10, 600], [120, 640], [300, 695]],
  // forêt et lac
  ['S', [-620, 300], [-730, 210], [-770, 70], [-720, -70], [-600, -160], [-470, -190], [-350, -150], [-250, -110]], ['P', [-620, 300], [-560, 250], [-480, 230], [-430, 150], [-380, 80], [-300, 10]], ['P', [-770, 70], [-660, 100], [-560, 120], [-470, 100], [-430, 150]], ['P', [-600, -160], [-560, -60], [-500, 10], [-430, 20], [-380, 80]],
  // col en lacets
  ['S', [-40, -205], [-60, -290], [30, -330], [110, -350], [90, -395], [0, -400], [-70, -430], [-60, -475], [40, -480], [120, -510], [100, -560], [20, -590], [-10, -640]],
  ['S', [-10, -640], [-120, -660], [-230, -620], [-330, -650], [-430, -580], [-480, -470], [-440, -380], [-500, -290], [-470, -190]], ['P', [-10, -640], [100, -690], [230, -660], [330, -580], [430, -600], [520, -520], [500, -420], [560, -330], [620, -240]],
  ['P', [-440, -380], [-330, -350], [-230, -300], [-160, -190]], ['P', [110, -350], [210, -330], [280, -260], [215, -175]],
  // canyon
  ['M', [300, -80], [400, -110], [500, -180], [620, -240]], ['S', [620, -240], [720, -160], [690, -60], [760, 30], [720, 140], [650, 210], [600, 310]], ['P', [500, -180], [540, -80], [480, 0], [550, 70], [520, 160], [600, 220], [650, 210]], ['P', [330, 50], [410, 60], [480, 0]]];

const LOOP_I = [[0, 318], [110, 312], [215, 262], [290, 170], [318, 50], [300, -80], [240, -200], [130, -290], [0, -318], [-130, -296], [-240, -215], [-305, -100], [-312, 20], [-300, 130], [-225, 240], [-115, 305]];
const ROADS_I = [...ROADS.slice(0, 7),
  ['P', [-70, 180], [-160, 165], [-235, 150], [-300, 130]], ['S', [70, 180], [170, 178], [290, 170]], ['S', [0, 180], [12, 125], [66, 64], [72, -10], [30, -62], [-22, -72]], ['P', [66, 64], [150, 46], [235, 60], [318, 50]],
  ['S', [-22, -72], [-92, -92], [-150, -160], [-240, -215]], ['P', [-92, -92], [-165, -40], [-240, -8], [-312, 20]], ['P', [30, -62], [62, -130], [70, -215], [130, -290]]];

export function buildTerrain() {
  const W = N + 1, K = N / 2 + 1, Hc = new Float32Array(K * K); for (let j = 0; j < K; j++) for (let i = 0; i < K; i++) Hc[j * K + i] = baseHeight(i * CELL * 2 - HALF, j * CELL * 2 - HALF);
  const rough = (x, z) => { const u = clamp((x + HALF) / CELL / 2, 0, K - 1.001), v = clamp((z + HALF) / CELL / 2, 0, K - 1.001), i = u | 0, j = v | 0, f = u - i, g = v - j, k = j * K + i; return lerp(lerp(Hc[k], Hc[k + 1], f), lerp(Hc[k + K], Hc[k + K + 1], f), g); };
  const net = CFG.gen ? network(CFG, rough, HALF) : null;
  const nodes = [], key = new Map(), segs = [], cr = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  const add = (x, z, c) => { nodes.push({ i: nodes.length, x, z, h: 0, e: [], c }); return nodes.length - 1; };
  const at = (p, c) => { const k = p.join(); if (!key.has(k)) key.set(k, add(p[0], p[1], c)); return key.get(k); };
  const link = (a, b, c, one, br) => { const L = Math.hypot(nodes[a].x - nodes[b].x, nodes[a].z - nodes[b].z); nodes[a].e.push([b, L, 1, !one, CLS[c].cost * L]); nodes[b].e.push([a, L, !one, 1, CLS[c].cost * L]); segs.push([a, b, c, br]); };
  function poly(pts, c, closed, one, br) {
    const m = pts.length, out = [], g = i => closed ? pts[(i + m) % m] : i < 0 ? pts[0].map((v, k) => 2 * v - pts[1][k]) : i >= m ? pts[m - 1].map((v, k) => 2 * v - pts[m - 2][k]) : pts[i];
    for (let i = 0; i < (closed ? m : m - 1); i++) {
      const [a, b, d, e] = [g(i - 1), g(i), g(i + 1), g(i + 2)], n = Math.ceil(Math.hypot(b[0] - d[0], b[1] - d[1]) / 4); let prev = at(b, c); out.push(prev);
      for (let k = 1; k <= n; k++) { const t = k / n, id = k === n ? at(d, c) : add(cr(a[0], b[0], d[0], e[0], t), cr(a[1], b[1], d[1], e[1], t), c); link(prev, id, c, one, br); if (k < n || (!closed && i === m - 2)) out.push(id); prev = id; }
    } return out;
  }
  const hway = ISLE ? [] : poly(CFG.hway || HWAY, 'H'), paths = []; let loop = net ? null : poly(ISLE ? LOOP_I : LOOP, 'M', true); if (REG) for (const c of ROUNDS) poly([0, 7, 6, 5, 4, 3, 2, 1].map(k => rp(c[0], c[1], k)), 'M', true, true);
  for (const [c, ...p] of net ? net.roads : ISLE ? ROADS_I : ROADS) paths.push({ c: c[0], n: poly(p, c[0], false, false, c[1]) });
  // adoucir les virages : rayon minimal par route, un quart des petits chemins restent sinueux ; la route la plus droite traverse les carrefours sans coude
  { const Rv = rng((CFG.seed || 5) + 77), ends = new Map(), fixe = i => nodes[i].c === 'H' || Math.abs(nodes[i].x) < 125 && nodes[i].z > 160 && nodes[i].z < 325, pts = paths.filter(p => p.c !== 'V' && p.n.length > 6), dir = (n, e) => { const a = nodes[n[e ? n.length - 1 : 0]], b = nodes[n[e ? n.length - 5 : 4]], L = Math.hypot(b.x - a.x, b.z - a.z) || 1; return [(b.x - a.x) / L, (b.z - a.z) / L]; };
    pts.forEach(p => [0, 1].forEach(e => { const k = p.n[e ? p.n.length - 1 : 0]; if (!ends.has(k)) ends.set(k, []); ends.get(k).push([p, e]); }));
    const J = []; for (const [k, L] of ends) { if (L.length < 2 || fixe(k)) continue; let best = -.2, pr; for (let a = 0; a < L.length; a++) for (let b = a + 1; b < L.length; b++) { const u = dir(L[a][0].n, L[a][1]), v = dir(L[b][0].n, L[b][1]), d = -(u[0] * v[0] + u[1] * v[1]); if (d > best) { best = d; pr = [L[a], L[b]]; } } if (pr) { const [A, B] = pr.map(([p, e]) => (e ? p.n.slice(-12) : p.n.slice(0, 12).reverse())); J.push({ n: [...A, ...B.reverse().slice(1)], r: 24 }); } }
    const L = [...pts.map(p => ({ n: p.n, r: p.c === 'P' ? (Rv() < .25 ? 17 : 34) : p.c === 'S' ? (Rv() < .2 ? 22 : 42) : 50 })), ...J];
    for (let t = 0; t < 260; t++) for (const { n, r } of L) for (const w of t % 3 ? [2, 4] : [1, 6]) for (let k = w; k < n.length - w; k++) { if (fixe(n[k])) continue; const A = nodes[n[k - w]], N = nodes[n[k]], C = nodes[n[k + w]], mx = (A.x + C.x) / 2 - N.x, mz = (A.z + C.z) / 2 - N.z, o = Math.hypot(mx, mz), h = Math.hypot(C.x - A.x, C.z - A.z) / 2, m = Math.max(h, w * 1.5) ** 2 / (2 * r); if (o > m) { const f = .35 * (1 - m / o); N.x += mx * f; N.z += mz * f; } }
    for (const n of nodes) for (const e of n.e) { const D = Math.max(.3, Math.hypot(nodes[e[0]].x - n.x, nodes[e[0]].z - n.z)); e[4] = e[1] > 1e-3 ? Math.max(.1, e[4] * D / e[1]) : D; e[1] = D; } }
  // style de bord de chaque chemin, d'après le paysage traversé
  const sect = []; { const Rb = rng(CFG.seed || 5); for (const p of paths) { let i = 0, prev, ps; const n = p.n.length; while (i < n - 1) { let e = p.c === 'V' ? n - 1 : Math.min(n - 1, i + 46 + (Rb() * 30 | 0)); if (n - 1 - e < 26) e = n - 1; const ids = p.n.slice(i, e + 1), m = nodes[ids[ids.length >> 1]], b = biome(m.x, m.z), k = CFG.snowy ? 'neige' : b.forest > .5 ? 'bois' : b.canyon > .5 ? 'sec' : 'champs', L = CFG.bords[k][p.c] || (p.c === 'M' ? ['net', 'net', 'muret'] : null);
    let bord = p.c === 'V' ? 'bordure' : L ? L[Rb() * L.length | 0] : 'net', surf = p.c === 'V' ? 0 : [0, 0, 1, 2, 3][Rb() * 5 | 0]; if (bord === prev && L) bord = L[Rb() * L.length | 0]; if (surf === ps) surf = (surf + 2) % 4; if (surf === 1 && p.c === 'M') surf = 2; prev = bord; ps = surf; if (surf === 1 && bord === 'flou') bord = 'net';
    sect.push({ c: p.c, n: ids, bord, surf }); for (const q of ids) { nodes[q].bord ||= bord === 'cloture' || bord === 'muret' || bord === 'pierres'; nodes[q].flou ??= bord === 'flou' ? 1 : 0; nodes[q].surf ??= surf; } i = e; } } }
  const lakeD = (x, z) => Math.hypot((x - LAKE[0]) * LAKE[2], z - LAKE[1]);
  for (const n of nodes) { n.lag = !net && lakeD(n.x, n.z) < LAKE[3]; n.h = rough(n.x, n.z); n.wet = net && n.c !== 'H' && n.h < .9; n.h = n.lag ? clamp(n.h, -.42, -.14) : Math.max(n.h, 1.8); }
  const relax = (it, fixed) => { while (it--) { const nh = nodes.map(n => { let s = 0; for (const [j] of n.e) s += nodes[j].h; return lerp(n.h, s / n.e.length, .5); }); nodes.forEach((n, i) => { if (!n.lag && !fixed(n)) n.h = nh[i]; }); } };
  const PMAX = { H: .07, M: .12, V: .1, S: .17, P: .22 }, lim = (it, fixed) => { const L = segs.map(([a, b, c]) => [nodes[a], nodes[b], PMAX[c] * (net ? 1 : 1.5) * Math.hypot(nodes[a].x - nodes[b].x, nodes[a].z - nodes[b].z), c]).filter(q => !(fixed(q[0]) && fixed(q[1]))); for (let t = 0; t < it; t++) for (let k = 0; k < L.length; k++) { const [a, b, m] = L[t & 1 ? L.length - 1 - k : k], d = b.h - a.h, x = Math.abs(d) - m; if (x <= 0) continue; const fa = fixed(a) ? 0 : 1, fb = fixed(b) ? 0 : 1, q = Math.sign(d) * x / (fa + fb || 1); a.h += q * fa; b.h -= q * fb; } for (const n of nodes) if (!n.lag && !fixed(n)) n.h = Math.max(n.h, n.wet ? 5.4 : net ? 1.8 : .2); };
  relax(60, () => false); lim(500, n => n.lag);
  for (const s of segs) if (s[3]) for (const i of [s[0], s[1]]) { const n = nodes[i]; let d = 1e9, b; for (const k of hway) { const q = Math.hypot(nodes[k].x - n.x, nodes[k].z - n.z); if (q < d) { d = q; b = nodes[k]; } } if (d < 20) { n.deck = 1; n.h = b.h + 7.2; } }
  for (const n of nodes) if (n.wet) { n.deck = 1; n.h = CFG.lave ? 4.2 : 5.4; }
  relax(70, n => n.deck || n.c === 'H'); { const fx = n => n.lag || n.deck && !n.wet || n.c === 'H'; lim(900, fx); relax(6, fx); lim(200, fx); relax(18, fx); }
  const isDeck = s => nodes[s[0]].deck && nodes[s[1]].deck, decks = segs.filter(isDeck);

  // --- carte des hauteurs : relief à 5 m, interpolé, puis routes ---
  const H = new Float32Array(W * W), RD = new Float32Array(W * W).fill(60), SW = new Float32Array(W * W), RH = new Float32Array(W * W), PV = new Float32Array(W * W), NT = new Uint8Array(W * W * 4), mid = (a, b, c, d) => (9 * (b + c) - a - d) / 16;
  for (let j = 0; j < K; j++) for (let i = 0; i < W; i++) { const u = i >> 1, r = j * K; H[j * 2 * W + i] = i & 1 ? mid(Hc[r + Math.max(u - 1, 0)], Hc[r + u], Hc[r + u + 1], Hc[r + Math.min(u + 2, K - 1)]) : Hc[r + u]; }
  for (let j = 1; j < W; j += 2) for (let i = 0; i < W; i++) H[j * W + i] = mid(H[Math.max(j - 3, 0) * W + i], H[(j - 1) * W + i], H[(j + 1) * W + i], H[Math.min(j + 3, N) * W + i]);
  for (const s of segs) {
    if (isDeck(s)) continue; const A = nodes[s[0]], B = nodes[s[1]], { hw, pave } = CLS[s[2]], dx = B.x - A.x, dz = B.z - A.z, l2 = dx * dx + dz * dz || 1, R = hw + 34, ix = v => clamp(Math.round((v + HALF) / CELL), 0, N);
    for (let j = ix(Math.min(A.z, B.z) - R); j <= ix(Math.max(A.z, B.z) + R); j++) for (let i = ix(Math.min(A.x, B.x) - R); i <= ix(Math.max(A.x, B.x) + R); i++) {
      const x = i * CELL - HALF, z = j * CELL - HALF, t = clamp(((x - A.x) * dx + (z - A.z) * dz) / l2, 0, 1), e = Math.hypot(x - A.x - dx * t, z - A.z - dz * t) - hw, k = j * W + i, q = Math.max(e, 0) + .3, w = 1 / (q * q * q); if (e > 34) continue;
      SW[k] += w; RH[k] += w * lerp(A.h, B.h, t); if (e < RD[k]) { RD[k] = e; PV[k] = pave; NT[k * 4] = A.flou && B.flou ? 0 : 255; const su = s[2] === 'H' ? 0 : t < .5 ? A.surf : B.surf; for (let q = 1; q < 4; q++) NT[k * 4 + q] = su === q ? 255 : 0; }
    }
  }
  for (let k = 0; k < H.length; k++) if (RD[k] < 33) H[k] = lerp(RH[k] / SW[k], H[k], ss(1.6, 32, RD[k]));

  // profil en long adouci : plus de facettes sous les roues
  { const at = [], pont = new Uint8Array(W * W), rp = Math.ceil(11 / CELL); for (const n of nodes) if (n.deck) { const ci = Math.round((n.x + HALF) / CELL), cj = Math.round((n.z + HALF) / CELL); for (let j = Math.max(cj - rp, 0); j <= Math.min(cj + rp, N); j++) for (let i = Math.max(ci - rp, 0); i <= Math.min(ci + rp, N); i++) pont[j * W + i] = 1; }
    for (let k = 0; k < H.length; k++) if (RD[k] < 2.6 && !pont[k]) { const i = k % W, j = k / W | 0; if (i && j && i < N && j < N) at.push(k); } const nh = new Float32Array(at.length); for (let t = 0; t < 4; t++) { at.forEach((k, q) => { nh[q] = H[k] * .25 + (H[k - 1] + H[k + 1] + H[k - W] + H[k + W]) * .125 + (H[k - W - 1] + H[k - W + 1] + H[k + W - 1] + H[k + W + 1]) * .0625; }); at.forEach((k, q) => H[k] = nh[q]); } }

  // --- ombre portée du relief : altitude au-dessus de laquelle le soleil est visible ---
  const SH = Float32Array.from(H), tan = SUN.y / Math.hypot(SUN.x, SUN.z), sx = SUN.x / Math.max(Math.abs(SUN.x), Math.abs(SUN.z)), sz = SUN.z / Math.max(Math.abs(SUN.x), Math.abs(SUN.z)), drop = Math.hypot(sx, sz) * CELL * tan;
  // le soleil est vers z négatif : on balaie donc les lignes en s'éloignant de lui
  for (let j = 1; j < W; j++) for (let i = 0; i < W; i++) { const u = clamp(i + sx, 0, N - .001), u0 = Math.floor(u), f = u - u0, r = (j - 1) * W; SH[j * W + i] = Math.max(H[j * W + i], lerp(SH[r + u0], SH[r + u0 + 1], f) - drop); }
  // occlusion à grande échelle : comparer chaque point à la moyenne de son voisinage
  const blur = (src, r) => { const t = new Float32Array(src.length), o = new Float32Array(src.length); for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { let s = 0; for (let k = -r; k <= r; k++) s += src[j * W + clamp(i + k, 0, N)]; t[j * W + i] = s / (2 * r + 1); } for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { let s = 0; for (let k = -r; k <= r; k++) s += t[clamp(j + k, 0, N) * W + i]; o[j * W + i] = s / (2 * r + 1); } return o; };
  const B1 = blur(H, 5), data = new Uint16Array(W * W * 4), hf = THREE.DataUtils.toHalfFloat;
  for (let k = 0; k < H.length; k++) { data[k * 4] = hf(H[k]); data[k * 4 + 1] = hf(SH[k]); data[k * 4 + 2] = hf(RD[k]); data[k * 4 + 3] = hf(clamp(1 - Math.max(0, B1[k] - H[k]) * .09, .35, 1)); }
  const map = new THREE.DataTexture(data, W, W, THREE.RGBAFormat, THREE.HalfFloatType); map.magFilter = map.minFilter = THREE.LinearFilter; map.needsUpdate = true;
  const bd = new Uint8Array(W * W * 4); for (let j = 0; j < W; j += 2) for (let i = 0; i < W; i += 2) { const b = biome(i * CELL - HALF, j * CELL - HALF); for (const [p, q] of [[0, 0], [1, 0], [0, 1], [1, 1]]) if (i + p < W && j + q < W) { const k = ((j + q) * W + i + p) * 4; bd[k + 1] = b.canyon * 255; bd[k + 2] = b.forest * 255; bd[k + 3] = b.field * 255; } } for (let k = 0; k < PV.length; k++) bd[k * 4] = PV[k] * 255;
  const map2 = new THREE.DataTexture(bd, W, W); map2.magFilter = map2.minFilter = THREE.LinearFilter; map2.needsUpdate = true;
  const map3 = new THREE.DataTexture(NT, W, W); map3.magFilter = map3.minFilter = THREE.LinearFilter; map3.needsUpdate = true;

  const sample = A => (x, z) => { const u = clamp((x + HALF) / CELL, 0, N - .001), v = clamp((z + HALF) / CELL, 0, N - .001), i = u | 0, j = v | 0, f = u - i, g = v - j, k = j * W + i; return lerp(lerp(A[k], A[k + 1], f), lerp(A[k + W], A[k + W + 1], f), g); };
  const height = sample(H), roadDist = sample(RD);
  const normal = (x, z, o = new THREE.Vector3(), e = 1.2) => o.set(height(x - e, z) - height(x + e, z), 2 * e, height(x, z - e) - height(x, z + e)).normalize();

  // ponts : hauteur du tablier, seulement si l'on est dessus
  const DG = new Map(), dk = (i, j) => i * 8192 + j; for (const s of decks) { const A = nodes[s[0]], B = nodes[s[1]], m = CLS[s[2]].hw + 1; for (let i = Math.floor((Math.min(A.x, B.x) - m) / 12); i <= (Math.max(A.x, B.x) + m) / 12; i++) for (let j = Math.floor((Math.min(A.z, B.z) - m) / 12); j <= (Math.max(A.z, B.z) + m) / 12; j++) { const k = dk(i, j); DG.has(k) ? DG.get(k).push(s) : DG.set(k, [s]); } }
  const deckAt = (x, z) => { const L = DG.get(dk(Math.floor(x / 12), Math.floor(z / 12))); let bd = 1e9, bh = -1e9; if (L) for (const [a, b, c] of L) { const A = nodes[a], B = nodes[b], dx = B.x - A.x, dz = B.z - A.z, l2 = dx * dx + dz * dz, u = ((x - A.x) * dx + (z - A.z) * dz) / l2, t = clamp(u, 0, 1), d = Math.hypot(x - A.x - dx * t, z - A.z - dz * t); if (Math.abs(u - t) * Math.sqrt(l2) < 1 && d < CLS[c].hw + .8 && d < bd) { bd = d; bh = lerp(A.h, B.h, t); } } return bh; };
  const ground = (x, z, y) => { const h = height(x, z), d = deckAt(x, z); return d > h && y > d - 2.4 ? d : h; };
  const groundNormal = (x, z, y, o, e = 1.6) => deckAt(x, z) > -1e8 ? o.set(ground(x - e, z, y) - ground(x + e, z, y), 2 * e, ground(x, z - e, y) - ground(x, z + e, y)).normalize() : normal(x, z, o, e);

  // --- maillage par blocs, deux niveaux de détail, jupes contre les fissures ---
  const group = new THREE.Group(), C = 32;
  const INDEX = {};
  function grid(ci, cj, st, span = 1) {
    const n = C * span / st, w = n + 3, pos = new Float32Array(w * w * 3), nor = new Float32Array(w * w * 3), nv = new THREE.Vector3(); let o = 0, lo = 1e9, hi = -1e9;
    for (let j = -1; j <= n + 1; j++) for (let i = -1; i <= n + 1; i++, o += 3) {
      const gi = ci * C + clamp(i, 0, n) * st, gj = cj * C + clamp(j, 0, n) * st, x = gi * CELL - HALF, z = gj * CELL - HALF, skirt = i < 0 || j < 0 || i > n || j > n, y = H[gj * W + gi] - (skirt ? 2.5 * st : 0);
      pos[o] = x; pos[o + 1] = y; pos[o + 2] = z; if (y < lo) lo = y; if (y > hi) hi = y; normal(x, z, nv, CELL); nor[o] = nv.x; nor[o + 1] = nv.y; nor[o + 2] = nv.z;
    }
    if (!INDEX[n]) { const idx = []; for (let j = 0; j < n + 2; j++) for (let i = 0; i < n + 2; i++) { const a = j * w + i; idx.push(a, a + w, a + 1, a + 1, a + w, a + w + 1); } INDEX[n] = new THREE.BufferAttribute(new Uint16Array(idx), 1); }
    const g = new THREE.BufferGeometry(), r = n * st * CELL / 2; g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setIndex(INDEX[n]);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(ci * C * CELL - HALF + r, (lo + hi) / 2, cj * C * CELL - HALF + r), Math.hypot(r, r, (hi - lo) / 2)); return g;
  }
  const T = { nodes, loop, hway, paths, sect, pen: new Float32Array(nodes.length), segs, decks, map, map2, map3, ground, groundNormal, deckAt, height, normal, roadDist, group };
  T.half = HALF; T.zoneAt = (i, j) => { const k = (j * W + i) * 4; return [bd[k + 1] / 255, bd[k + 2] / 255, bd[k + 3] / 255]; };
  const SP = 4, tiles = [], HB = SP * C * CELL / 2;
  T.mesh = mat => { T.mat = mat; for (let j = 0; j < N / C / SP; j++) for (let i = 0; i < N / C / SP; i++) { const m = new THREE.Mesh(grid(i * SP, j * SP, 4, SP), mat); m.receiveShadow = true; group.add(m); const t = { m, x: (i + .5) * 2 * HB - HALF, z: (j + .5) * 2 * HB - HALF, c: [] }; for (let q = 0; q < SP; q++) for (let p = 0; p < SP; p++) t.c.push({ a: null, b: null, i: i * SP + p, j: j * SP + q, x: (i * SP + p + .5) * C * CELL - HALF, z: (j * SP + q + .5) * C * CELL - HALF }); tiles.push(t); } };
  T.lod = (p, d, tout) => { let made = 0; for (const t of tiles) { const near = Math.hypot(Math.max(Math.abs(p.x - t.x) - HB, 0), Math.max(Math.abs(p.z - t.z) - HB, 0)) < d; t.m.visible = !near; if (near) t.on = 1; else if (!t.on) continue; else t.on = 0; for (const c of t.c) { const q = Math.hypot(c.x - p.x, c.z - p.z), fin = near && q < d; if (fin && !c.a && (tout || !made)) { made++; c.a = new THREE.Mesh(grid(c.i, c.j, 1), T.mat); c.a.receiveShadow = true; group.add(c.a); } if (near && !(fin && c.a) && !c.b) { c.b = new THREE.Mesh(grid(c.i, c.j, 4), T.mat); c.b.receiveShadow = true; group.add(c.b); } if (c.a) c.a.visible = fin; if (c.b) c.b.visible = near && !(fin && c.a); } } };
  T.nearest = (x, z) => { let b = 0, bd = 1e9; for (const n of nodes) { const d = (n.x - x) ** 2 + (n.z - z) ** 2; if (d < bd) { bd = d; b = n.i; } } return b; };
  T.field = target => { // coût jusqu'à la cible (Dijkstra) : les petites routes sont favorisées
    const D = new Float64Array(nodes.length).fill(1e9), heap = [[0, target]]; D[target] = 0;
    while (heap.length) { const [d, i] = heap.shift(); if (d > D[i]) continue; for (const [j, , , back, cost] of nodes[i].e) { if (!back) continue; const nd = d + cost * (1 + T.pen[i]); if (nd < D[j]) { D[j] = nd; let lo = 0, hi = heap.length; while (lo < hi) { const m = lo + hi >> 1; heap[m][0] < nd ? lo = m + 1 : hi = m; } heap.splice(lo, 0, [nd, j]); } } }
    return D;
  };
  T.path = (F, i) => { const p = [i]; let len = 0; for (let k = 0; k < 2500 && F[i] > 0; k++) { let n = -1, best = 1e9, L = 0; for (const [j, l, out, , cost] of nodes[i].e) if (out && F[j] + cost * (1 + T.pen[j]) < best) { best = F[j] + cost * (1 + T.pen[j]); n = j; L = l; } if (n < 0) break; len += L; i = n; p.push(i); } return { p, len }; };
  T.hubs = net?.hubs || []; T.marks = [...(loop ? [loop] : []), ...paths.filter(p => p.c === 'M').map(p => p.n)];
  if (net) { const stops = [T.nearest(0, 318), ...net.ring.map(k => T.nearest(k.x, k.z))]; loop = []; stops.forEach((a, i) => { const { p } = T.path(T.field(stops[(i + 1) % stops.length]), a); loop.push(...p.slice(0, -1)); }); T.loop = loop; }
  return T;
}
