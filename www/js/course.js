// Courses : choix du parcours, adversaires, progression et classement. L'affichage reste dans game.js
import * as THREE from 'three';
import { CLS, ISLE, clamp, lerp } from './terrain.js';
import { canvasTex } from './materials.js';
import { rng } from './noise.js';
import { CARS, makeCar } from './vehicle.js';

export const COURSES = [
  { n: 'Mise en jambes', L: 1000, nb: 3, niv: .90 },
  { n: 'Premier circuit', s: 'Premier rallye', L: 900, tours: 2, nb: 4, niv: .93 },
  { n: 'Petites routes', L: 1700, nb: 4, niv: .95 },
  { n: 'Grand circuit', s: 'Grand rallye', L: 1300, tours: 3, nb: 5, niv: .97 },
  { n: 'La traversée', L: 3000, nb: 5, niv: .99 },
  { n: 'La finale', L: 1700, tours: 3, nb: 5, niv: 1.02 }];
export const NIVEAUX = [{ n: 'Tranquille', v: .84, p: .7 }, { n: 'Normal', v: .94, p: 1 }, { n: 'Expert', v: 1.05, p: 1.5 }];
export const titre = (i, q) => !q.tour && COURSES[i].s || COURSES[i].n;
export const gain = (i, place, niv) => place > 3 ? 0 : Math.round((220 + 170 * i) * [0, 1, .6, .35][place] * NIVEAUX[niv].p / 10) * 10;
export const rang = p => p === 1 ? '1er' : p + 'e';
export const chrono = t => { const m = Math.floor(t / 60), s = (t - m * 60).toFixed(1).replace('.', ','); return m ? m + ' min ' + (s.length < 4 ? '0' : '') + s + ' s' : s + ' s'; };
const PAS = 2, LIGNE = 34; // un point tous les 2 m ; la ligne de départ est à 34 m, la grille derrière
const PILOTES = [['Lucette', 6, '#e9e4d6', '#c4261d'], ['Marius', 5, '#2f8f86', '#efe5cf'], ['Yasmine', 2, '#c9a21a', '#26221f'], ['Anatole', 3, '#6a2f6e', '#e9e2d2'], ['Solène', 7, '#dfe3e8', '#15161a']];

export function makeCourse(scene, T, W, graine) {
  const N = T.nodes, k = ISLE ? .6 : 1, cache = {};
  // --- parcours ---
  const angle = (a, b, c) => { const x = Math.atan2(b[0] - a[0], b[1] - a[1]), y = Math.atan2(c[0] - b[0], c[1] - b[1]), d = y - x; return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))); };
  function points(ids, ferme) { // noeuds -> points réguliers, lissés, sur la voie de droite des autoroutes
    const P = [], n = ids.length, q = i => ids[ferme ? (i + n) % n : clamp(i, 0, n - 1)]; let reste = 0;
    const B = ids.map((id, i) => { const a = N[q(i - 1)], b = N[q(i + 1)], L = Math.hypot(b.x - a.x, b.z - a.z) || 1, u = N[id].c === 'H' ? 5.2 : 0; return [N[id].x - (b.z - a.z) / L * u, N[id].z + (b.x - a.x) / L * u, N[id].h, N[id].c]; });
    for (let i = 0; i < (ferme ? n : n - 1); i++) { const a = B[i], b = B[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]); let t = reste; for (; t < L; t += PAS) { const u = t / L; P.push([lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u), a[3]]); } reste = t - L; }
    const m = P.length, g = i => P[ferme ? (i + m) % m : clamp(i, 0, m - 1)];
    return P.map((p, i) => { let x = 0, z = 0; for (let j = -2; j <= 2; j++) { x += g(i + j)[0]; z += g(i + j)[1]; } return [x / 5, z / 5, p[2], p[3]]; });
  }
  const droit = (P, i, ferme) => { let s = 0; for (let j = 0; j < 34; j += 6) { const a = i + j, m = P.length, g = v => P[ferme ? v % m : Math.min(v, m - 1)]; s += angle(g(a), g(a + 6), g(a + 12)); } return s; };
  function sprint(L, R) {
    const D = W.depots.map(d => d.node); let best, bs = 1e9; for (let e = 0; e < 5; e++) { const a = D[R() * D.length | 0], F = T.field(a), c = D.filter(d => d !== a && F[d] < 1e8).sort((p, q) => Math.abs(F[p] - L) - Math.abs(F[q] - L)).slice(0, 2), b = c[R() * c.length | 0]; const { p, len } = T.path(T.field(b), a), s = Math.abs(len - L) / L; if (p.length > 40 && s < bs) { bs = s; best = p; } if (bs < .15) break; }
    let P = points(best); let i0 = 0, m = 1e9; for (let i = 0; i < Math.min(P.length * .3, 200); i += 3) { const s = droit(P, i) + i * .001; if (s < m) { m = s; i0 = i; } } P = P.slice(i0); const max = Math.round((L * 1.25 + 80) / PAS); return P.length > max ? P.slice(0, max) : P;
  }
  function boucle(L, R) { // aller par une route, retour par une autre ; on garde le tour le plus net
    const D = [...new Set([...W.depots.map(d => d.node), ...W.houses.filter((_, i) => i % 7 === 0).map(h => h.node), ...T.sect.map(s => s.n[s.n.length >> 1])])], pen = T.pen.slice(); let best, bs = 1e9;
    for (let e = 0; e < 26 && bs > .28; e++) {
      T.pen.set(pen); const a = D[R() * D.length | 0], Fa = T.field(a), k = 1 + e / 26, pb = D.filter(d => Fa[d] > L * .3 && Fa[d] < L * .62 * k); if (!pb.length) continue; const b = pb[R() * pb.length | 0], p = T.path(Fa, b).p; for (const i of p) T.pen[i] += 6; const q = T.path(T.field(b), a).p, ids = [...p.slice(0, -1), ...q.slice(0, -1)];
      // les tronçons parcourus dans les deux sens sont coupés
      for (let i = 1; i < ids.length - 1;) { if (ids[i - 1] === ids[i + 1]) { ids.splice(i, 2); i = Math.max(1, i - 1); } else i++; } while (ids.length > 9 && ids[1] === ids.at(-1)) { ids.shift(); ids.pop(); }
      if (ids.length < 36) continue; const P = points(ids, true), l = P.length * PAS, dbl = 1 - new Set(ids).size / ids.length; if (l < L * .45) continue; let dem = 0; for (let i = 0; i < P.length; i++) if (angle(P[i], P[(i + 5) % P.length], P[(i + 10) % P.length]) > 1.9) dem++; const s = dbl * 8 + dem * .4 + Math.abs(l - L) / L * .4; if (s < bs) { bs = s; best = P; }
    }
    T.pen.set(pen); if (!best || bs > 1.5) return null; let i0 = 0, m = 1e9; for (let i = 0; i < best.length; i += 3) { const s = droit(best, i, true); if (s < m) { m = s; i0 = i; } } return [...best.slice(i0), ...best.slice(0, i0)];
  }
  function tracer(i) {
    if (cache[i]) return cache[i]; const C = COURSES[i], R = rng(graine * 131 + i * 977 + 7), pen = T.pen.slice(); T.pen.fill(0); for (const p of T.sect) { const v = R() * .8 - (p.c === 'P' && i === 2 ? .3 : 0); for (const j of p.n) T.pen[j] = Math.max(0, v) + (p.c === 'H' ? .3 : 0); }
    let P, tour = 0, tours = C.tours || 1; const b = C.tours && boucle(C.L * k, R); if (b && i === 5) b.reverse(); if (b) { tour = b.length * PAS; tours = clamp(Math.round(C.L * k * C.tours / tour), 1, 5); if (tours < 2 && tour < 2600 * k) tours = 2; P = []; for (let q = 0; q < tours; q++) P.push(...b); P.push(...b.slice(0, 70)); } else { tours = 1; P = sprint(C.L * k * (C.tours || 1) * (C.tours ? .7 : 1), R); } T.pen.set(pen);
    // vitesse possible en chaque point : virages, puis freinage anticipé
    const n = P.length, V = new Float32Array(n), g = j => P[clamp(j, 0, n - 1)]; for (let j = 0; j < n; j++) { const a = Math.max(angle(g(j - 4), g(j), g(j + 4)) / 8, angle(g(j - 7), g(j), g(j + 7)) / 14, 1e-4); V[j] = Math.min(90, Math.sqrt((P[j][3] === 'P' ? 8.5 : 11.5) / a)); } for (let j = n - 2; j >= 0; j--) V[j] = Math.min(V[j], Math.sqrt(V[j + 1] ** 2 + 2 * 11 * PAS));
    const fin = b ? LIGNE + tour * tours : (n - 1) * PAS - 60; return cache[i] = { P, V, n, tour, tours, fin, long: fin - LIGNE };
  }
  // --- arches de départ et d'arrivée ---
  const arche = texte => { const c = document.createElement('canvas'); c.width = 512; c.height = 64; const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff6e6'; x.fillRect(0, 0, 512, 64); x.fillStyle = '#2a130a'; for (let i = 0; i < 32; i++) for (let j = 0; j < 4; j++) if (i + j & 1 && (i < 6 || i > 25)) x.fillRect(i * 16, j * 16, 16, 16); x.font = '900 46px Figtree,system-ui,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#d8401a'; x.fillText(texte, 256, 34);
    const g = new THREE.Group(), t = canvasTex(c, 4); t.colorSpace = THREE.SRGBColorSpace; const ban = new THREE.Mesh(new THREE.PlaneGeometry(1, 1.3), new THREE.MeshStandardMaterial({ map: t, side: THREE.DoubleSide, roughness: .8, emissive: '#fff', emissiveMap: t, emissiveIntensity: .25 })), pm = new THREE.MeshStandardMaterial({ color: '#d8401a', roughness: .6 }), pg = new THREE.CylinderGeometry(.13, .16, 7, 10), a = new THREE.Mesh(pg, pm), b = new THREE.Mesh(pg, pm); ban.position.y = 6; a.castShadow = b.castShadow = true; g.add(ban, a, b); g.visible = false; scene.add(g);
    g.pose = (p, q, hw) => { const l = hw + 1.3, yaw = Math.atan2(q[0] - p[0], q[1] - p[1]), y = T.ground(p[0], p[1], p[2] + 1); g.position.set(p[0], y, p[1]); g.rotation.y = yaw + Math.PI; ban.scale.x = l * 2; for (const [m, s] of [[a, -1], [b, 1]]) { m.position.x = s * l; const c = Math.cos(g.rotation.y), d = -Math.sin(g.rotation.y); m.position.y = 3 + Math.min(0, T.ground(p[0] + s * l * c, p[1] + s * l * d, p[2] + 1) - y) * .5; } g.visible = true; }; return g; };
  const depart = arche('DÉPART'), arrivee = arche('ARRIVÉE');
  // --- adversaires ---
  const rivaux = PILOTES.map(([nom, md, col, trim]) => { const r = makeCar({ ...CARS[md], col, trim }, true); r.root.visible = false; scene.add(r.root); return { nom, r, col, x: 1e6, z: 1e6, y: -1e3, s: 0, v: 0, off: 0, but: 0, lat: 0, rot: 0 }; });
  const X = { rivaux, actifs: [], C: null, tracer, LIGNE };
  const larg = p => CLS[p[3]].hw - (p[3] === 'H' ? 3.6 : 1.25);
  X.en = s => { const { P, n } = X.C, f = clamp(s / PAS, 0, n - 1.001), i = f | 0, u = f - i, a = P[i], b = P[i + 1], c = P[Math.min(i + 3, n - 1)], d = P[Math.max(0, i - 2)], L = Math.hypot(c[0] - d[0], c[1] - d[1]) || 1; return { x: lerp(a[0], b[0], u), z: lerp(a[1], b[1], u), y: lerp(a[2], b[2], u), dx: (c[0] - d[0]) / L, dz: (c[1] - d[1]) / L, p: a, i }; };
  X.lance = (i, niv, S) => {
    const C = X.C = tracer(i), D = COURSES[i], R = Math.random; X.i = i; X.niv = niv; X.attente = 3.6; X.t = 0; X.k = 2; X.hors = 0; X.sens = 0; X.fin = 0; X.asp = 0; X.arrives = 0;
    const base = lerp(27 + i * 1.6, S.max, .72), acc = lerp(12 + i, S.acc, .7); X.actifs = rivaux.slice(0, D.nb); rivaux.forEach(r => { r.r.root.visible = false; r.x = r.z = 1e6; r.y = -1e3; });
    X.actifs.forEach((r, j) => { const f = D.niv * NIVEAUX[niv].v * (1.015 - j * .022 + (R() - .5) * .02); Object.assign(r, { s: LIGNE - 5 - j * 4.6, v: 0, off: (j % 2 ? 1 : -1) * 1.45, lat: 0, max: base * f, acc: acc * (.92 + .1 * R()) * Math.min(1.05, f + .05), virage: Math.sqrt(f) * lerp(1, S.grip / 6.6, .35), part: .12 + R() * .4, but: (j % 2 ? 1 : -1) * 1.1, fini: 0, erreur: 6 + R() * 14, choc: 0, ph: R() * 6 }); });
    X.s = LIGNE - 5 - D.nb * 4.6; X.off0 = (D.nb % 2 ? 1 : -1) * 1.45; const a = X.en(LIGNE), b = X.en(LIGNE + 4), e = X.en(C.fin), f = X.en(C.fin + 4); depart.pose([a.x, a.z, a.y], [b.x, b.z], CLS[a.p[3]].hw); if (C.tour) arrivee.visible = false; else arrivee.pose([e.x, e.z, e.y], [f.x, f.z], CLS[e.p[3]].hw); return C;
  };
  X.stop = () => { X.C = null; X.actifs = []; depart.visible = arrivee.visible = false; rivaux.forEach(r => { r.r.root.visible = false; r.x = r.z = 1e6; r.y = -1e3; }); };
  // avancée du joueur le long du parcours : on cherche autour de sa dernière position, jamais plus loin que 70 m devant
  X.suivre = (car, dt) => {
    const { P, n } = X.C; let b = X.k, bd = 1e9; for (let i = Math.max(0, X.k - 20); i < Math.min(n, X.k + 36); i++) { const d = (P[i][0] - car.p.x) ** 2 + (P[i][1] - car.p.z) ** 2; if (d < bd) { bd = d; b = i; } } const ok = bd < 26 * 26; if (ok) { X.k = b; X.hors = 0; const e = X.en(b * PAS); X.s = b * PAS + clamp((car.p.x - e.x) * e.dx + (car.p.z - e.z) * e.dz, -PAS, PAS); X.sens = Math.sin(car.yaw) * e.dx + Math.cos(car.yaw) * e.dz < -.4 && car.vf > 3 ? X.sens + dt : 0; } else { X.hors += dt; X.sens = 0; } return ok;
  };
  X.place = () => 1 + X.actifs.filter(r => r.fini || r.s > X.s).length;
  X.tour = () => X.C.tour ? clamp(1 + Math.floor((X.s - LIGNE) / X.C.tour), 1, X.C.tours) : 1;
  const n0 = new THREE.Vector3(), f0 = new THREE.Vector3(), r0 = new THREE.Vector3(), m4 = new THREE.Matrix4(), q0 = new THREE.Quaternion();
  X.bouge = (dt, car, oeil, joue) => {
    if (!X.C) return; const { V, n } = X.C, part = X.attente <= 0; if (joue && !part) X.attente -= dt; if (joue && part) X.t += dt; const jo = X.en(X.s), jOff = (car.p.x - jo.x) * -jo.dz + (car.p.z - jo.z) * jo.dx;
    for (const r of X.actifs) {
      const i = clamp(r.s / PAS | 0, 0, n - 2), p = X.C.P[i], hw = larg(p);
      if (part && X.t > r.part) {
        let vt = Math.min(V[i] * r.virage, V[Math.min(n - 1, i + 3)] * r.virage * 1.06, r.max * (p[3] === 'H' ? 1.15 : p[3] === 'P' ? .92 : 1)); const ec = r.s - X.s; if (!r.fini) vt *= clamp(1 - ec * .0007, .93, X.niv ? 1.06 : 1.02); // l'écart se resserre un peu, sans tricher
        if ((r.erreur -= dt) < 0) { vt *= .8; if (r.erreur < -.8) r.erreur = 9 + Math.random() * 16; } if (r.s > X.C.fin) { if (!r.fini) { r.fini = X.t; X.arrives++; } vt = Math.min(vt, Math.sqrt(Math.max(0, ((n - 4) * PAS - r.s) * 14))); }
        // dépassement : on se décale si quelqu'un gêne devant
        let gene = null; for (const o of [...X.actifs, { s: X.s, off: jOff, v: car.vf || 0 }]) { if (o === r) continue; const d = o.s - r.s; if (d > 0 && d < 7 + r.v * .55 && o.v < r.v + 1.5 && Math.abs(o.off - r.off) < 2.1 && (!gene || d < gene.s - r.s)) gene = o; }
        if (gene) { r.but = gene.off > 0 ? gene.off - 2.5 : gene.off + 2.5; if (Math.abs(r.but) > hw) r.but = clamp(gene.off > 0 ? gene.off + 2.5 : gene.off - 2.5, -hw, hw); if (gene.s - r.s < 5.2 && Math.abs(gene.off - r.off) < 1.7) vt = Math.min(vt, Math.max(2, gene.v)); r.tt = 1.2; } else if ((r.tt = (r.tt || 0) - dt) < 0) r.but = Math.sin(r.s * .012 + r.ph) * hw * .45;
        r.v += clamp(vt - r.v, -15 * dt, r.acc * (1 - Math.min(.94, (r.v / (r.max * 1.2)) ** 3)) * dt); if (r.v < 0) r.v = 0; r.s += r.v * dt; r.lat *= Math.exp(-dt * 3); r.off = clamp(r.off + (clamp((r.but - r.off) * 1.6, -2.8, 2.8) * Math.min(1, r.v / 6) + r.lat) * dt, -hw - .6, hw + .6);
      }
      const e = X.en(r.s), x = e.x - e.dz * r.off, z = e.z + e.dx * r.off, vx = (x - r.x) / dt, vz = (z - r.z) / dt; r.x = x; r.z = z; r.y = T.ground(x, z, e.y + 1.2); if (r.y > e.y + 4) r.y = e.y; r.vx = Math.abs(vx) < 90 ? vx : 0; r.vz = Math.abs(vz) < 90 ? vz : 0; r.dx = e.dx; r.dz = e.dz;
      const vu = Math.hypot(x - oeil.x, z - oeil.z) < 420; r.r.root.visible = vu; if (!vu) continue; const lac = clamp((r.but - r.off) * .06, -.12, .12); T.groundNormal(x, z, r.y + .5, n0, 1.8); f0.set(e.dx - e.dz * lac, 0, e.dz + e.dx * lac); f0.addScaledVector(n0, -f0.dot(n0)).normalize(); r0.crossVectors(n0, f0); m4.makeBasis(r0, n0, f0); q0.setFromRotationMatrix(m4); r.r.root.quaternion.slerp(q0, part ? Math.min(1, dt * 9) : 1); r.vis = r.vis === undefined || Math.abs(r.vis - r.y) > 2 ? r.y : lerp(r.vis, r.y, Math.min(1, dt * 16)); r.r.root.position.set(x, r.vis, z); r.rot += r.v / .43 * dt; r.r.wheels.forEach(w => w.w.rotation.x = r.rot);
    }
    for (const a of X.actifs) for (const b of X.actifs) if (a !== b && a.s >= b.s && a.s - b.s < 4.1 && Math.abs(a.off - b.off) < 1.75) { const s = Math.sign(a.off - b.off) || 1; a.off += s * dt * 1.4; b.off -= s * dt * 1.4; if (Math.abs(a.off - b.off) < 1.2) b.v = Math.min(b.v, a.v * .97); }
    X.asp = 0; if (part) for (const r of X.actifs) { const d = r.s - X.s; if (d > 3 && d < 17 && Math.abs(r.off - jOff) < 1.5 && car.vf > 14) X.asp = 1; }
  };
  // contact entre le joueur et un adversaire : chacun encaisse sa part
  X.contact = car => { let fort = 0; if (!X.C) return 0; for (const r of X.actifs) { if (Math.abs(r.x - car.p.x) + Math.abs(r.z - car.p.z) > 9 || Math.abs(r.y - car.p.y) > 2.5) continue; const s = Math.sin(car.yaw), c = Math.cos(car.yaw); for (const u of [1.05, -1.05]) for (const w of [1.05, -1.05]) { const dx = car.p.x + s * u - r.x - r.dx * w, dz = car.p.z + c * u - r.z - r.dz * w, d = Math.hypot(dx, dz); if (d > 1.85 || d < .01) continue; const nx = dx / d, nz = dz / d, e = 1.85 - d, av = nx * r.dx + nz * r.dz, co = nx * -r.dz + nz * r.dx; car.p.x += nx * e * .6; car.p.z += nz * e * .6; r.off -= co * e * .4; r.s -= av * e * .3; const vn = (car.vx - r.dx * r.v) * nx + (car.vz - r.dz * r.v) * nz; if (vn < 0) { const j = -vn * .62; car.vx += nx * j; car.vz += nz * j; r.v = Math.max(0, r.v - av * j); r.lat -= co * j * .8; fort = Math.max(fort, -vn); } } } return fort; };
  X.classement = () => { const e = X.actifs.map(r => ({ n: r.nom, t: r.fini || X.t + (X.C.fin - r.s) / Math.max(12, r.max * .72), f: r.fini })); return e; };
  return X;
}
