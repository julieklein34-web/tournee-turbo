// Modèles des véhicules et des colis, construits en géométrie pure
import * as THREE from 'three';
import { mergeGeometries } from '../lib/BufferGeometryUtils.js';
import { pbr } from './materials.js';

const X = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
export class Builder { // assemble des primitives colorées, une géométrie par matériau
  constructor() { this.p = {}; }
  add(key, g, col = '#fff', x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) {
    g = g.index ? g.toNonIndexed() : g; for (const k in g.attributes) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    const n = g.attributes.position.count, c = new THREE.Color(col), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    X.compose(new THREE.Vector3(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), new THREE.Vector3(s, s, s)); g.applyMatrix4(X); if (this.base) g.applyMatrix4(this.base); (this.p[key] ||= []).push(g); return g;
  }
  box(key, w, h, d, col, ...r) { return this.add(key, new THREE.BoxGeometry(w, h, d), col, ...r); }
  cyl(key, r, h, col, ...a) { return this.add(key, new THREE.CylinderGeometry(r, r, h, 14), col, ...a); }
  buildCells(mats, size, reg) { // découpe par zones pour n'afficher que ce qui est proche
    const o = new THREE.Group(); for (const k in this.p) { const C = {}; for (const g of this.p[k]) { g.computeBoundingBox(); const b = g.boundingBox, c = Math.floor((b.min.x + b.max.x) / 2 / size) + '_' + Math.floor((b.min.z + b.max.z) / 2 / size); (C[c] ||= []).push(g); } for (const c in C) { const m = new THREE.Mesh(mergeGeometries(C[c]), mats[k]); m.castShadow = k !== 'paint' && k !== 'tar'; m.receiveShadow = true; m.geometry.computeBoundingSphere(); const s = m.geometry.boundingSphere; reg.push({ m, x: s.center.x, z: s.center.z, far: s.radius + (k === 'paint' || k.startsWith('bord') ? 260 : k === 'chrome' || k === 'dark' || k === 'glass' ? 420 : k === 'wood' || k === 'cloth' ? 560 : 1100) }); o.add(m); } } return o;
  }
  build(mats, shadow = true) { const o = new THREE.Group(); for (const k in this.p) { const m = new THREE.Mesh(mergeGeometries(this.p[k]), mats[k]); m.castShadow = shadow; m.receiveShadow = true; m.name = k; o.add(m); } return o; }
}
const side = (pts, w, bevel = .05) => { // profil latéral extrudé sur la largeur
  const s = typeof pts === 'function' ? pts(new THREE.Shape()) : new THREE.Shape(pts.map(p => new THREE.Vector2(...p)));
  const g = new THREE.ExtrudeGeometry(s, { depth: w - 2 * bevel, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 14 }); g.translate(0, 0, -(w - 2 * bevel) / 2); g.rotateY(-Math.PI / 2); return g;
};
const taper = (g, y0, k) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > y0) p.setX(i, p.getX(i) * (1 - (p.getY(i) - y0) * k)); g.computeVertexNormals(); return g; };

export const CARS = [
  { id: 'escargot', name: 'L’Escargot', need: 0, max: 25, acc: 10.5, grip: 5.6, col: '#137a72', trim: '#d9cdb4', rust: 1, wheel: .43, boost: 1, note: 'Lent, rouillé, increvable' },
  { id: 'pelican', name: 'Le Pélican', need: 8000, max: 29, acc: 12.5, grip: 6.2, col: '#d8a012', trim: '#efe5cf', rust: .45, wheel: .45, rack: 1, boost: 1.1, note: 'Porte bien, saute loin' },
  { id: 'crabe', name: 'Le Crabe', need: 30000, max: 32, acc: 15, grip: 5.2, col: '#b3271c', trim: '#26221f', rust: .3, wheel: .52, bar: 1, boost: 1.15, note: 'Gros pneus, dérapages larges' },
  { id: 'mistral', name: 'Le Mistral', need: 80000, max: 37, acc: 18, grip: 7, col: '#23395c', trim: '#e9e2d2', rust: 0, wheel: .46, scoop: 1, boost: 1.3, note: 'Rapide et précis' }];

let base;
const shared = () => base ||= {
  chrome: pbr('chrome', { vertexColors: true, metalness: 1, envMapIntensity: 1.5 }, { obj: 1 }), rubber: pbr('rubber', { vertexColors: true }, { obj: 1 }),
  dark: pbr('rubber', { vertexColors: true }, { obj: 1 }), wood: pbr('wood', { vertexColors: true }, { obj: 1 }),
  glass: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .06, metalness: .9, envMapIntensity: 1.1 }),
  tail: new THREE.MeshStandardMaterial({ color: '#7a0d08', emissive: '#ff1a08', emissiveIntensity: 1.2, roughness: .25 }), head: new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#ffd9a0', emissiveIntensity: 3.5 })
};
let postTex; function postDecal() {
  if (postTex) return postTex; const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#f3e7cd'; g.font = '800 104px Figtree, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('POSTE', 256, 70);
  g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 260; i++) { g.globalAlpha = Math.random(); g.beginPath(); g.arc(Math.random() * 512, Math.random() * 128, Math.random() * 3.6, 0, 7); g.fill(); }
  postTex = new THREE.CanvasTexture(c); postTex.colorSpace = THREE.SRGBColorSpace; return postTex;
}

export function makeCar(c, simple) {
  const B = new Builder(), r = c.wheel, ar = r + .11, zf = 1.36, zr = -1.32, W = 1.72, root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const mats = { ...shared(), paint: pbr('paint', { vertexColors: true, metalness: .25, envMapIntensity: 1.1 }, { obj: 1, rust: c.rust }) };
  B.add('paint', side(s => { s.moveTo(-2.12, .52); s.lineTo(zr - ar, .5); s.absarc(zr, .46, ar, Math.PI, 0, true); s.lineTo(zf - ar, .46); s.absarc(zf, .46, ar, Math.PI, 0, true); s.lineTo(2.08, .52); s.lineTo(2.17, .72); s.quadraticCurveTo(2.17, 1.0, 1.95, 1.05); s.quadraticCurveTo(1.4, 1.17, .92, 1.17); s.lineTo(-.34, 1.17); s.lineTo(-.36, .84); s.lineTo(-2.14, .82); return s; }, W), c.col);
  // cabine
  const cab = [[.95, 1.12], [.42, 1.74], [.2, 1.8], [-.2, 1.8], [-.33, 1.74], [-.36, 1.12]];
  B.add('paint', taper(side([[.42, 1.72], [.2, 1.79], [-.2, 1.79], [-.36, 1.72], [-.38, 1.66], [.47, 1.66]], W - .1), 1.1, .2), c.trim);
  B.add('glass', taper(side([[.9, 1.14], [.45, 1.68], [-.31, 1.68], [-.31, 1.14]], W - .2, .03), 1.1, .2), '#10100e');
  for (const x of [-1, 1]) {
    for (const [a, b] of [[[.93, 1.14], [.45, 1.7]], [[.18, 1.14], [.12, 1.7]], [[-.33, 1.14], [-.33, 1.7]]]) { const dz = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dz, dy); B.box('paint', .07, L, .08, c.col, x * (W / 2 - .115), (a[1] + b[1]) / 2, (a[0] + b[0]) / 2, Math.atan2(dz, dy), 0, x * .19); }
    // ailes, marchepieds, rétroviseurs
    for (const z of [zf, zr]) { const t = new THREE.TorusGeometry(ar + .02, .085, 8, 20, Math.PI); B.add('paint', t, c.trim, x * (W / 2 + .03), .46, z, 0, Math.PI / 2, 0); }
    B.box('dark', .2, .06, 1.3, '#1a1512', x * (W / 2 + .06), .42, .02); B.box('chrome', .05, .13, .2, '#ddd', x * (W / 2 + .13), 1.32, .72);
    // ridelles
    B.box('paint', .07, .34, 1.78, c.col, x * (W / 2 - .04), 1.0, -1.25);
    for (let i = 0; i < 4; i++) B.box('dark', .05, .56, .06, '#2a2019', x * (W / 2 - .04), 1.3, -.46 - i * .54);
    for (const y of [1.29, 1.47]) B.box('wood', .035, .12, 1.74, '#b27a45', x * (W / 2 - .015), y, -1.27);
    B.add('tail', new THREE.CylinderGeometry(.095, .095, .05, 18), '#fff', x * .7, .72, -2.17, Math.PI / 2); B.add('chrome', new THREE.TorusGeometry(.105, .02, 6, 20), '#fff', x * .7, .72, -2.18);
    B.add('head', new THREE.SphereGeometry(.12, 14, 10), '#fff', x * .62, .82, 2.1); B.add('chrome', new THREE.TorusGeometry(.135, .025, 6, 20), '#fff', x * .62, .82, 2.15);
  }
  B.box('wood', W - .16, .04, 1.72, '#7d5432', 0, .845, -1.25); B.box('paint', W - .1, .34, .07, c.col, 0, .99, -2.11); B.box('dark', W - .3, .02, .02, '#120d0a', 0, .84, -2.17);
  B.box('dark', W - .2, .3, .05, '#1a1411', 0, 1.35, -.42); // grille arrière de cabine
  for (let i = 0; i < 5; i++) B.box('chrome', W - .34, .03, .05, '#c9c0b0', 0, 1.25 + i * .09, -.45, .5);
  // pare-chocs tubulaires, calandre, échappements
  const bump = z => { const s = Math.sign(z), q = new THREE.CatmullRomCurve3([[-.98, .55, z - s * .28], [-.86, .55, z], [0, .53, z + s * .05], [.86, .55, z], [.98, .55, z - s * .28]].map(p => new THREE.Vector3(...p))); B.add('chrome', new THREE.TubeGeometry(q, 24, .085, 8), '#e8e0d2'); }; bump(-2.22); bump(2.24);
  for (let i = 0; i < 6; i++) B.box('chrome', .06, .22, .04, '#cfc6b6', -.35 + i * .14, .8, 2.17);
  const pipes = []; for (let i = 0; i < 4; i++) { const x = -.36 + i * .24; B.add('chrome', new THREE.CylinderGeometry(.062, .075, .4, 12, 1, true), '#8d7f70', x, .37, -2.15, Math.PI / 2); B.cyl('dark', .05, .02, '#050403', x, .37, -2.2, Math.PI / 2); pipes.push(x); }
  B.box('dark', 1.3, .2, 3.4, '#14100d', 0, .42, 0);
  if (!simple) {
    B.box('chrome', .42, .1, .02, '#efe8d8', 0, .66, -2.2); B.cyl('dark', .028, 2.0, '#4a3a2c', .8, 1.95, -.62, -.1);
    B.cyl('rubber', .31, .16, '#17130f', -.42, 1.05, -.62, Math.PI / 2 - .2); B.cyl('chrome', .15, .18, '#b9ad9b', -.42, 1.05, -.62, Math.PI / 2 - .2);
  }
  if (c.rack) { for (const x of [-.55, .55]) B.box('dark', .05, .05, .8, '#2a221c', x, 1.88, 0); for (let i = 0; i < 4; i++) B.box('wood', 1.2, .04, .1, '#a87343', 0, 1.92, -.3 + i * .2); }
  if (c.bar) { B.cyl('dark', .04, 1.4, '#17120f', 0, 1.92, .1, 0, 0, Math.PI / 2); for (let i = 0; i < 4; i++) { B.cyl('dark', .12, .1, '#211a15', -.5 + i * .333, 1.98, .15, Math.PI / 2); B.cyl('head', .1, .02, '#fff', -.5 + i * .333, 1.98, .21, Math.PI / 2); } }
  if (c.scoop) { B.box('chrome', .5, .16, .5, '#ccc', 0, 1.2, 1.35); for (const x of [-.13, .13]) for (const z of [1.2, 1.45]) B.cyl('chrome', .09, .2, '#eee', x, 1.34, z); }
  const mesh = B.build(mats); body.add(mesh);
  if (!simple) { const d = new THREE.Mesh(new THREE.PlaneGeometry(1.1, .27), new THREE.MeshStandardMaterial({ map: postDecal(), transparent: true, roughness: .7, polygonOffset: true, polygonOffsetFactor: -2 })); d.position.set(0, 1.0, -2.152); d.rotation.y = Math.PI; body.add(d); }
  // roues
  const wb = new Builder(); wb.add('rubber', new THREE.TorusGeometry(r - .13, .13, 12, 26), '#15110e', 0, 0, 0, 0, Math.PI / 2); wb.cyl('rubber', r - .06, .25, '#15110e', 0, 0, 0, 0, 0, Math.PI / 2);
  for (let i = 0; i < 22; i++) { const a = i / 22 * Math.PI * 2; wb.box('rubber', .29, .05, .055, '#0f0c0a', 0, Math.sin(a) * (r - .005), Math.cos(a) * (r - .005), -a); }
  wb.cyl('chrome', r * .56, .27, '#cfc4b2', 0, 0, 0, 0, 0, Math.PI / 2); wb.cyl('dark', r * .42, .275, '#2a211a', 0, 0, 0, 0, 0, Math.PI / 2); wb.cyl('chrome', r * .17, .3, '#e5dccb', 0, 0, 0, 0, 0, Math.PI / 2);
  for (let i = 0; i < 5; i++) wb.box('chrome', .285, r * .95, .06, '#bdb2a0', 0, 0, 0, i / 5 * Math.PI);
  const w0 = wb.build(shared()), wheels = [[-1, zf], [1, zf], [-1, zr], [1, zr]].map(([x, z]) => { const h = new THREE.Group(), w = w0.clone(); h.position.set(x * (W / 2 + .06), r, z); h.add(w); root.add(h); return { h, w, x: x * (W / 2 + .06), z, r }; });
  return { root, body, wheels, pipes, mats, cfg: c };
}

export function makeFlag(col = '#e02812') {
  const g = new THREE.PlaneGeometry(1.25, .72, 16, 8); g.translate(-.625, 0, 0);
  const c = document.createElement('canvas'); c.width = 256; c.height = 148; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 256, 148);
  x.strokeStyle = 'rgba(70,20,10,.5)'; x.lineWidth = 3; x.strokeRect(6, 6, 244, 136); x.strokeStyle = '#ffe9c4'; x.lineWidth = 9; x.lineJoin = 'round'; x.strokeRect(92, 46, 84, 56); x.beginPath(); x.moveTo(92, 48); x.lineTo(134, 80); x.lineTo(176, 48); x.stroke();
  x.globalCompositeOperation = 'destination-out'; for (const [a, b, r] of [[44, 34, 7], [70, 118, 5], [200, 112, 6]]) { x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); } x.beginPath(); x.moveTo(0, 0); x.lineTo(18, 14); x.lineTo(5, 34); x.lineTo(40, 48); x.lineTo(8, 62); x.lineTo(24, 88); x.lineTo(3, 100); x.lineTo(46, 118); x.lineTo(14, 132); x.lineTo(20, 148); x.lineTo(0, 148); x.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = pbr('cloth', { map: t, color: col, side: THREE.DoubleSide, alphaTest: .5 }, { trans: 1.5, vertex: 'float k=-position.x; transformed.z+=sin(k*5.-uTime*13.)*.12*k+sin(k*9.-uTime*19.+position.y*3.)*.04*k; transformed.y+=sin(k*4.-uTime*9.)*.06*k-k*k*.07;' });
  const f = new THREE.Mesh(g, m); f.castShadow = true; return f;
}
export function parcelKit() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#b98650'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1600; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '80,45,15' : '235,190,130'},.09)`; g.fillRect(Math.random() * 256, Math.random() * 256, 30, 1.5); }
  g.fillStyle = 'rgba(232,205,150,.85)'; g.fillRect(108, 0, 40, 256); g.strokeStyle = 'rgba(60,30,10,.55)'; g.lineWidth = 5; g.strokeRect(0, 0, 256, 256);
  g.fillStyle = '#f4ecdc'; g.fillRect(24, 150, 92, 64); g.fillStyle = '#3a2c22'; for (let i = 0; i < 4; i++) g.fillRect(32, 162 + i * 12, 40 + i * 9, 4); g.fillStyle = '#c22a18'; g.fillRect(168, 24, 58, 58); g.fillStyle = '#f4ecdc'; g.fillRect(178, 38, 38, 26);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = pbr('none', { map: t, roughness: .86 }, {}), geo = new THREE.BoxGeometry(1, 1, 1);
  return s => { const b = new THREE.Mesh(geo, m); b.scale.set(...s); b.castShadow = b.receiveShadow = true; return b; };
}
