// Générateur de routes : relie villages et hameaux en cherchant le chemin le moins pentu, d'où virages et lacets
import { noise3, clamp, rng } from './noise.js';

const G = 24, cr = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
export function network(cfg, H, HALF) {
  const M = Math.floor((HALF - 150) / G), W = 2 * M + 1, n = W * W, R = rng(cfg.seed), px = id => (id % W - M) * G, pz = id => ((id / W | 0) - M) * G, h = new Float32Array(n), shut = new Uint8Array(n), near = new Uint8Array(n), E = new Map(), adj = new Map(), forced = new Set(), links = new Map(), out = [];
  for (let i = 0; i < n; i++) h[i] = H(px(i), pz(i));
  const seal = (x, z, r) => { for (let j = Math.max(-M, Math.ceil((z - r) / G)); j <= Math.min(M, (z + r) / G); j++) for (let i = Math.max(-M, Math.ceil((x - r) / G)); i <= Math.min(M, (x + r) / G); i++) if (Math.hypot(i * G - x, j * G - z) < r) shut[(j + M) * W + i + M] = 1; };
  const hw = cfg.hway; for (let k = 0; k < hw.length - 1; k++) { const g = i => hw[clamp(i, 0, hw.length - 1)]; for (let t = 0; t < 1; t += .02) seal(cr(g(k - 1)[0], g(k)[0], g(k + 1)[0], g(k + 2)[0], t), cr(g(k - 1)[1], g(k)[1], g(k + 1)[1], g(k + 2)[1], t), 47); }
  seal(0, 234, 118);
  const snap = (x, z, dry = 1) => { let b = -1, bd = 1e9; for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) { const a = clamp(Math.round(x / G) + i, -M, M), c = clamp(Math.round(z / G) + j, -M, M), id = (c + M) * W + a + M, d = Math.hypot(a * G - x, c * G - z) + (h[id] < 2.5 && dry ? 200 : 0); if (!shut[id] && d < bd) { bd = d; b = id; } } return b; }, P = id => [px(id), pz(id)];
  const connect = (a, b) => { for (const [p, q] of [[a, b], [b, a]]) { if (!adj.has(p)) adj.set(p, []); adj.get(p).push(q); } }, ek = (a, b) => a < b ? a * n + b : b * n + a;
  const link = (a, b, c, ...pts) => { out.push([c, P(a), ...pts, P(b)]); forced.add(a).add(b); for (const [p, q] of [[a, b], [b, a]]) { if (!links.has(p)) links.set(p, []); links.get(p).push(q); } };
  // village de départ et ses sorties
  out.push(['V', [-70, 240], [0, 240], [70, 240]], ['V', [-70, 180], [0, 180], [70, 180]], ['V', [-70, 240], [-70, 180]], ['V', [0, 318], [0, 240], [0, 180]], ['V', [70, 240], [70, 180]], ['V', [-115, 305], [-70, 240]], ['V', [110, 312], [70, 240]], ['M', [-115, 305], [0, 318], [110, 312]]);
  const ports = [[[0, 318], [2, 384], 'S'], [[-115, 305], [-176, 330], 'M'], [[110, 312], [176, 334], 'M'], [[0, 180], [0, 92], 'S'], [[-70, 180], [-150, 166], 'P'], [[70, 180], [150, 168], 'S']].map(([a, b, c]) => { const id = snap(b[0], b[1]); out.push([c, a, P(id)]); forced.add(id); return id; });
  for (const p of ports) for (const q of ports) if (p < q) for (const [a, b] of [[p, q], [q, p]]) { if (!links.has(a)) links.set(a, []); links.get(a).push(b); }
  // échangeurs et ponts de l'autoroute
  const gates = []; for (const [ks, c] of [[cfg.ix, 'M'], [cfg.br, 'S*']]) for (const k of ks) { const [x, z] = hw[k], a = hw[k - 1], b = hw[k + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L, A = snap(x + nx * 84, z + nz * 84), B = snap(x - nx * 84, z - nz * 84); link(A, B, c, c === 'M' ? [x, z] : [x + 1, z]); gates.push([A, c], [B, c]); }

  const D = new Float64Array(n), from = new Int32Array(n), seen = new Uint32Array(n); let run = 0;
  function path(a, b) {
    run++; const heap = [], push = (f, i) => { let k = heap.length; heap.push([f, i]); while (k) { const p = k - 1 >> 1; if (heap[p][0] <= f) break; heap[k] = heap[p]; k = p; } heap[k] = [f, i]; }, pop = () => { const t = heap[0], l = heap.pop(); if (heap.length) { let k = 0; for (;;) { let c = 2 * k + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= l[0]) break; heap[k] = heap[c]; k = c; } heap[k] = l; } return t; };
    const bx = px(b), bz = pz(b), est = i => Math.hypot(px(i) - bx, pz(i) - bz) * .38; D[a] = 0; seen[a] = run; from[a] = -1; push(est(a), a);
    while (heap.length) {
      const [f, i] = pop(); if (i === b) { const o = [b]; let k = b; while ((k = from[k]) >= 0) o.push(k); return o.reverse(); } if (f > D[i] + est(i) + 1e-6) continue; const x = i % W, z = i / W | 0;
      const relax = (j, c) => { const d = D[i] + c; if (seen[j] !== run || d < D[j] - 1e-9) { seen[j] = run; D[j] = d; from[j] = i; push(d + est(j), j); } };
      for (const j of links.get(i) || []) relax(j, Math.hypot(px(i) - px(j), pz(i) - pz(j)) * .5);
      for (let dz = -1; dz < 2; dz++) for (let dx = -1; dx < 2; dx++) {
        if (!dx && !dz || x + dx < 0 || x + dx >= W || z + dz < 0 || z + dz >= W) continue; const j = i + dz * W + dx, L = G * Math.hypot(dx, dz); if (E.has(ek(i, j))) { relax(j, L * .4); continue; }
        if (shut[j] || dx && dz && E.has(ek(i + dx, i + dz * W))) continue; const wi = h[i] < 1.4, wj = h[j] < 1.4; if (wi && adj.has(i) || wj && adj.has(j)) continue; // pas de carrefour sur un pont
        const s = wi || wj ? 0 : Math.abs(h[j] - h[i]) / L; relax(j, L * (.55 + 1.1 * noise3(px(j) * .011 + cfg.seed, 4, pz(j) * .011)) * (1 + (s / .085) ** 2 + (s > .24 ? 14 : 0)) * (wi || wj ? 3.4 : 1) * (near[j] && !adj.has(j) ? 2.4 : 1));
      }
    } return null;
  }
  function build(a, b, c) { if (a < 0 || b < 0 || a === b) return; const p = path(a, b); if (!p) return; const neu = []; for (let k = 1; k < p.length; k++) { const i = p[k - 1], j = p[k]; if (links.get(i)?.includes(j) || E.has(ek(i, j))) continue; E.set(ek(i, j), c); connect(i, j); neu.push(i, j); } for (const i of neu) for (let z = -2; z < 3; z++) for (let x = -2; x < 3; x++) { const j = i + z * W + x; if (j >= 0 && j < n) near[j] = 1; } }

  const hubs = cfg.hubs.map(([x, z, name]) => { const id = snap(x, z); forced.add(id); return { id, x: px(id), z: pz(id), name }; }), ring = hubs.slice(0, cfg.ring), stops = [ports[2], ...ring.map(k => k.id), ports[1]];
  for (let k = 1; k < stops.length; k++) build(stops[k - 1], stops[k], 'M');
  const dist = (a, b) => Math.hypot(px(a) - px(b), pz(a) - pz(b)), pts = [...ports, ...hubs.map(k => k.id)], closest = (a, k, L = pts) => L.filter(b => b !== a).sort((b, c) => dist(a, b) - dist(a, c)).slice(0, k);
  for (const k of hubs.slice(cfg.ring)) for (const b of closest(k.id, 2)) build(k.id, b, 'S'); for (const [g, c] of gates) build(g, closest(g, 1)[0], c[0]);
  build(ports[0], closest(ports[0], 1, hubs.map(k => k.id))[0], 'S'); build(ports[3], closest(ports[3], 1, hubs.map(k => k.id))[0], 'S');
  const way = []; for (let t = 0; t < 4000 && way.length < 46; t++) { const i = R() * n | 0; if (shut[i] || h[i] < 3 || h[i] > 120 || [...pts, ...way].some(b => dist(i, b) < 235)) continue; way.push(i); forced.add(i); }
  way.forEach((i, k) => { const all = [...pts, ...way], c = closest(i, 3, all); build(i, c[0], k % 5 < 3 ? 'P' : 'S'); build(i, c[1], k % 4 < 3 ? 'P' : 'S'); if (k % 3 === 0) build(i, c[2], 'P'); }); for (const p of [ports[4], ports[5]]) build(p, closest(p, 1, way)[0], 'P');

  // ne garder que ce qui est relié au village, puis découper en tronçons lissés
  const ok = new Set(ports), st = [...ports]; while (st.length) { const i = st.pop(); for (const j of [...(adj.get(i) || []), ...(links.get(i) || [])]) if (!ok.has(j)) { ok.add(j); st.push(j); } }
  const stop = i => { const a = adj.get(i); return forced.has(i) || a.length !== 2 || E.get(ek(i, a[0])) !== E.get(ek(i, a[1])); }, done = new Set();
  for (const [i, a] of adj) { if (!ok.has(i) || !stop(i)) continue; for (const j0 of a) { if (done.has(ek(i, j0))) continue; const ids = [i]; let p = i, j = j0; for (;;) { done.add(ek(p, j)); ids.push(j); if (stop(j)) break; const q = adj.get(j), k = q[0] === p ? q[1] : q[0]; p = j; j = k; } let C = ids.map(P); for (let t = 0; t < 2; t++) C = C.map((c, k) => k && k < C.length - 1 ? [0, 1].map(q => c[q] * .5 + (C[k - 1][q] + C[k + 1][q]) * .25) : c); C = C.filter((c, k) => k === 0 || k === C.length - 1 || k % 2 === 0 && k < C.length - 2); { const cl = E.get(ek(i, j0)), am = cl === 'P' ? [0, 5, 9, 12][R() * 4 | 0] : cl === 'S' ? [0, 0, 5, 8][R() * 4 | 0] : 0, sg = R() < .5 ? -1 : 1, C0 = C; if (am) C = C0.map((c, k) => { if (k < 2 || k > C0.length - 3 || H(c[0], c[1]) < 4) return c; const p = C0[k - 1], q = C0[k + 1], L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, o = am * sg * (k % 2 ? 1 : -1) * (.6 + R() * .4); return [c[0] - (q[1] - p[1]) / L * o, c[1] + (q[0] - p[0]) / L * o]; }); } out.push([E.get(ek(i, j0)), ...C.map((c, k) => k && k < C.length - 1 ? c.map(v => Math.round(v * 10) / 10 + .03) : c)]); } }
  return { roads: out, hubs: hubs.filter(k => ok.has(k.id)), ring: ring.filter(k => ok.has(k.id)) };
}
