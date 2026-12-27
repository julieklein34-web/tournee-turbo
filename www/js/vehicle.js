// Modèles des véhicules et des colis, construits en géométrie pure
import * as THREE from 'three';
import { mergeGeometries } from '../lib/BufferGeometryUtils.js';
import { canvasTex, pbr } from './materials.js';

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
const side = (pts, w, bevel = .05, creux = 0) => { // profil latéral extrudé sur la largeur
  const s = typeof pts === 'function' ? pts(new THREE.Shape()) : new THREE.Shape(pts.map(p => new THREE.Vector2(...p)));
  const g = new THREE.ExtrudeGeometry(s, { depth: w - 2 * bevel, bevelEnabled: bevel > 0, bevelOffset: -creux, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 14 }); g.translate(0, 0, -(w - 2 * bevel) / 2); g.rotateY(-Math.PI / 2); return g;
};
const taper = (g, y0, k) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > y0) p.setX(i, p.getX(i) * (1 - (p.getY(i) - y0) * k)); g.computeVertexNormals(); return g; };

export const CARS = [
  { id: 'escargot', son: 'quatre', name: 'L’Escargot', need: 0, prix: 0, max: 25, acc: 10.5, grip: 5.6, col: '#137a72', trim: '#d9cdb4', rust: 1, wheel: .43, boost: 1, note: 'Lent, rouillé, increvable' },
  { id: 'pelican', son: 'quatre', name: 'Le Pélican', need: 8000, prix: 1200, max: 29, acc: 12.5, grip: 6.2, col: '#d8a012', trim: '#efe5cf', rust: .45, wheel: .45, rack: 1, boost: 1.1, note: 'Porte bien, saute loin' },
  { id: 'crabe', son: 'v8', name: 'Le Crabe', need: 30000, prix: 4000, max: 32, acc: 15, grip: 5.2, col: '#b3271c', trim: '#26221f', rust: .3, wheel: .52, bar: 1, boost: 1.15, note: 'Gros pneus, dérapages larges' },
  { id: 'mistral', son: 'six', name: 'Le Mistral', need: 80000, prix: 11000, max: 37, acc: 18, grip: 7, col: '#23395c', trim: '#e9e2d2', rust: 0, wheel: .46, scoop: 1, boost: 1.3, note: 'Rapide et précis' },
  { id: 'fourgon', son: 'bicylindre', type: 'fourgon', name: 'La Fourgonnette', prix: 600, max: 26, acc: 11, grip: 6.4, fragile: .6, col: '#e2b714', trim: '#f2ead8', rust: .15, wheel: .4, boost: 1, note: 'Ses colis souffrent moins des chocs', cy: 2.07, cz: -.4, mat: [.62, 2.05, -1.7] },
  { id: 'buggy', son: 'plat', type: 'buggy', name: 'Le Scarabée', prix: 2500, max: 31, acc: 16, grip: 5.8, piste: .35, col: '#d9541e', trim: '#efe5cf', rust: .1, wheel: .54, boost: 1.15, note: 'Buggy : à l’aise hors de la route', cy: 1.12, cz: -1.35, mat: [.6, 1.1, -1.95] },
  { id: 'rallye', son: 'turbo', type: 'rallye', name: 'La Spéciale', prix: 7000, max: 35, acc: 18.5, grip: 7.3, piste: .5, col: '#f1efe8', trim: '#c4261d', rust: -1, wheel: .43, boost: 1.2, note: 'Voiture de rallye : précise sur tous les sols', cy: 1.6, cz: -.62, mat: [.6, 1.5, -1.35] },
  { id: 'gt', son: 'v8plat', type: 'gt', name: 'La Comète', prix: 18000, max: 44, acc: 21.5, grip: 8, piste: 1.6, col: '#a80f1c', trim: '#15161a', rust: -1, wheel: .42, boost: 1.3, note: 'GT : redoutable sur le goudron, fragile sur la terre', cy: 1.06, cz: -1.42, mat: [.7, .95, -1.95] },
  { id: 'mono', son: 'v10', type: 'mono', name: 'La Flèche', prix: 32000, max: 52, acc: 27, grip: 9.6, piste: 2.3, fragile: 1.4, col: '#0f3f8c', trim: '#f0b323', rust: -1, wheel: .44, boost: 1.4, note: 'Monoplace de course : à réserver aux pilotes', cy: .98, cz: -1.2, mat: [.42, .8, -1.75] }];

let base;
const shared = () => base ||= {
  chrome: pbr('chrome', { vertexColors: true, metalness: 1, envMapIntensity: 1.5 }, { obj: 1 }), rubber: pbr('rubber', { vertexColors: true }, { obj: 1 }),
  dark: pbr('rubber', { vertexColors: true }, { obj: 1 }), wood: pbr('wood', { vertexColors: true }, { obj: 1 }),
  glass: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .06, metalness: .9, envMapIntensity: 1.1 }),
  tail: new THREE.MeshStandardMaterial({ color: '#7a0d08', emissive: '#ff1a08', emissiveIntensity: 1.2, roughness: .25 }), head: new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#ffd9a0', emissiveIntensity: 3.5 })
};
let postTex; function postDecal() {
  if (postTex) return postTex; const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#f3e7cd'; g.font = '800 104px Figtree, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('POSTE', 256, 70);
  g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 260; i++) { g.globalAlpha = Math.random(); g.beginPath(); g.arc(Math.random() * 512, Math.random() * 128, Math.random() * 3.6, 0, 7); g.fill(); }
  postTex = canvasTex(c, 4); return postTex;
}

const tube = (B, key, P, r, col) => B.add(key, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P.map(p => new THREE.Vector3(...p)), false, 'catmullrom', .05), P.length * 5, r, 7), col);
const CARROSSERIE = {
  // coque avec passages de roue, vue de profil ; top = points de l'avant vers l'arrière
  coque(B, c, W, ar, zf, zr, top, bas = .36) { B.add('paint', side(s => { s.moveTo(-2.1, bas); s.lineTo(zr - ar, bas); s.absarc(zr, .44, ar, Math.PI, 0, true); s.lineTo(zf - ar, bas); s.absarc(zf, .44, ar, Math.PI, 0, true); top.forEach((p, i) => p.length > 2 ? s.quadraticCurveTo(...p) : s.lineTo(...p)); return s; }, W, .06, .055), c.col); },
  roue(B, c, W, ar, z, col, e = .07) { for (const x of [-1, 1]) B.add('paint', new THREE.TorusGeometry(ar + .01, e, 8, 22, Math.PI), col, x * (W / 2 - .01), .44, z, 0, Math.PI / 2, 0); },
  pots(B, L, y, r, pipes) { for (const x of L) { B.add('chrome', new THREE.CylinderGeometry(r, r * 1.15, .3, 14, 1, true), '#b9b4ab', x, y, -2.16, Math.PI / 2); B.cyl('dark', r * .85, .02, '#050403', x, y, -2.2, Math.PI / 2); pipes.push(x); } },
  pilote(B, y, z, col) { B.add('paint', new THREE.SphereGeometry(.17, 18, 14), col, 0, y, z); B.box('glass', .25, .09, .1, '#0b0b0d', 0, y + .01, z + .12); B.box('dark', .42, .4, .24, '#23262c', 0, y - .34, z - .02, -.15); tube(B, 'dark', [[-.12, y - .3, z + .5], [0, y - .22, z + .52], [.12, y - .3, z + .5]], .018, '#111'); },
  fourgon(B, c, W, ar, zf, zr, pipes) {
    this.coque(B, c, W, ar, zf, zr, [[2.02, .42], [2.16, .62], [2.18, .98, 1.98, 1.06], [1.62, 1.16], [1.12, 1.86], [.95, 2.02, .7, 2.03], [-1.9, 2.05], [-2.13, 2.04, -2.13, 1.85], [-2.13, .42]]); for (const z of [zf, zr]) this.roue(B, c, W, ar, z, c.trim);
    B.add('glass', new THREE.PlaneGeometry(W - .3, .82), '#0e1012', 0, 1.53, 1.40, -.62); B.add('glass', side([[1.36, 1.2], [.98, 1.78], [.38, 1.78], [.38, 1.2]], W + .014, 0), '#0e1012'); for (const x of [-1, 1]) {
      for (let i = 0; i < 4; i++) B.box('dark', .015, .03, 1.9, '#3a2d0c', x * (W / 2 + .003), .72 + i * .34 * (i > 1 ? 1.35 : 1), -.85); B.box('dark', .012, 1.3, .02, '#3a2d0c', x * (W / 2 + .003), 1.15, .28); B.box('chrome', .03, .04, .16, '#ddd', x * (W / 2 + .015), 1.05, .5);
      B.add('head', new THREE.SphereGeometry(.14, 16, 12), '#fff', x * .6, .8, 2.06); B.add('chrome', new THREE.TorusGeometry(.15, .025, 6, 22), '#fff', x * .6, .8, 2.11); B.box('tail', .1, .24, .03, '#fff', x * .74, .82, -2.14); B.box('chrome', .06, .18, .12, '#ddd', x * (W / 2 + .13), 1.3, 1.1); }
    for (const [y, z] of [[.5, 2.2], [.5, -2.19]]) { B.box('chrome', W + .06, .13, .1, '#e8e0d2', 0, y, z); } for (let i = 0; i < 5; i++) B.box('chrome', .62, .025, .03, '#ddd', 0, .66 + i * .07, 2.165); B.box('dark', .015, 1.4, .02, '#3a2d0c', 0, 1.25, -2.135);
    for (const x of [-.72, .72]) B.box('chrome', .04, .05, 2.1, '#cfc6b6', x, 2.13, -.62); for (let i = 0; i < 5; i++) B.box('wood', 1.46, .03, .12, '#a87343', 0, 2.1, -1.55 + i * .46); this.pots(B, [-.5], .3, .05, pipes);
  },
  rallye(B, c, W, ar, zf, zr, pipes) {
    this.coque(B, c, W - .08, ar, zf, zr, [[2.08, .34], [2.2, .5], [2.2, .78, 1.98, .84], [1.05, 1.0], [-1.86, 1.04], [-2.12, 1.02, -2.14, .84], [-2.14, .36]], .32); for (const z of [zf, zr]) this.roue(B, c, W, ar, z, c.col, .11);
    B.add('glass', taper(side([[1.05, .98], [.32, 1.45], [-1.42, 1.45], [-1.92, 1.02]], W - .2, .05), 1, .32), '#0d0f12'); B.add('paint', taper(side([[.36, 1.42], [.2, 1.5], [-1.4, 1.5], [-1.52, 1.42]], W - .18, .04), 1, .32), c.trim);
    for (const x of [-1, 1]) { for (const [a, b] of [[[1.02, 1], [.34, 1.46]], [[-.42, 1.02], [-.46, 1.46]], [[-1.86, 1.04], [-1.44, 1.46]]]) { const dz = b[0] - a[0], dy = b[1] - a[1]; B.box('paint', .05, Math.hypot(dz, dy), .09, c.col, x * (W / 2 - .15), (a[1] + b[1]) / 2, (a[0] + b[0]) / 2, Math.atan2(dz, dy), 0, x * .3); }
      B.box('paint', .012, .2, 3.4, c.trim, x * (W / 2 - .035), .72, -.05); B.cyl('paint', .25, .012, '#fbf8f0', x * (W / 2 - .03), .74, -.1, 0, 0, Math.PI / 2); B.box('dark', .014, .26, .06, '#15161a', x * (W / 2 - .02), .74, -.17); B.box('dark', .014, .26, .06, '#15161a', x * (W / 2 - .02), .74, -.03);
      B.box('head', .34, .16, .06, '#fff', x * .62, .7, 2.13, -.2); B.box('tail', .3, .14, .04, '#fff', x * .66, .86, -2.15); B.box('dark', .3, .3, .03, '#b3221a', x * .74, .24, zr - ar - .05); B.box('paint', .16, .12, .2, c.trim, x * (W / 2 + .06), 1.1, .62); }
    for (let i = 0; i < 4; i++) { B.cyl('dark', .135, .12, '#17181c', -.48 + i * .32, .97, 2.0, Math.PI / 2); B.cyl('head', .115, .02, '#fff', -.48 + i * .32, .97, 2.07, Math.PI / 2); }
    B.box('paint', W - .3, .04, .34, c.trim, 0, 1.62, -1.78, .12); for (const x of [-.6, .6]) B.box('dark', .04, .2, .2, '#15161a', x, 1.52, -1.72); B.box('dark', .5, .14, .55, '#15161a', 0, 1.53, -.1, -.1); B.box('dark', W - .3, .16, .08, '#15161a', 0, .5, 2.19); B.box('dark', W - .2, .1, .2, '#15161a', 0, .3, -2.08); this.pots(B, [-.5, -.34], .3, .055, pipes);
    for (const x of [-.55, .55]) B.box('dark', .04, .05, 1.2, '#17181c', x, 1.555, -.75);
  },
  gt(B, c, W, ar, zf, zr, pipes) {
    this.coque(B, c, W, ar, zf, zr, [[2.12, .26], [2.26, .38], [2.2, .6, 1.7, .74], [1.36, .88, .95, .84], [-.6, .84], [-1.3, 1.0, -1.75, .95], [-2.18, .92], [-2.22, .5]], .24);
    B.add('glass', taper(side([[1.02, .8], [.1, 1.17], [-.55, 1.2], [-1.7, .9]], W - .3, .06), .84, .55), '#0a0b0e'); B.add('paint', taper(side([[.12, 1.16], [-.05, 1.215], [-.55, 1.235], [-.85, 1.17]], W - .34, .03), .84, .55), c.col);
    for (const x of [-1, 1]) { B.box('paint', .055, .46, .07, c.col, x * (W / 2 - .28), 1.0, -.5, .2, 0, x * .5); B.box('dark', .05, .26, .5, '#0c0d10', x * (W / 2 - .0), .66, -.62, .25); B.box('head', .36, .05, .1, '#fff', x * .66, .66, 1.95, -.35, -x * .3); B.box('tail', .62, .05, .03, '#fff', x * .52, .8, -2.225); B.box('paint', .2, .08, .13, c.col, x * (W / 2 + .06), .98, .55); B.box('dark', .05, .12, 2.0, c.trim, x * (W / 2 + .01), .24, 0); B.box('dark', .05, .26, .12, c.trim, x * .62, 1.06, -2.02, -.25); B.box('dark', .04, .22, .4, c.trim, x * (W / 2 - .06), 1.24, -2.08); B.box('dark', .52, .13, .08, '#0a0b0d', x * .58, .42, 2.2); }
    B.box('dark', W - .08, .035, .36, c.trim, 0, 1.22, -2.08, .14); B.box('dark', W + .02, .035, .34, c.trim, 0, .22, 2.14); B.box('dark', W - .3, .16, .22, c.trim, 0, .32, -2.14); for (let i = 0; i < 5; i++) B.box('dark', .025, .16, .3, '#050506', -.6 + i * .3, .3, -2.16); for (let i = 0; i < 4; i++) B.box('dark', 1.0, .02, .07, '#0c0d10', 0, .97 + i * .005, -1.25 - i * .13); this.pots(B, [-.32, -.18, .18, .32], .46, .06, pipes);
  },
  mono(B, c, W, ar, zf, zr, pipes) {
    const fus = (P, w, col, k = .25, y0 = .4) => B.add('paint', taper(side(P, w, .06), y0, k), col); fus([[2.3, .3], [2.34, .4], [.95, .62], [.55, .68], [.5, .3]], .4, c.col, .5); fus([[.6, .24], [.6, .68], [.3, .66], [-.45, .66], [-.5, .24]], .74, c.col); fus([[-.35, .3], [-.35, 1.12], [-.6, 1.14], [-1.5, .74], [-2.0, .6], [-2.0, .32]], .5, c.col, .45); B.box('paint', .03, .34, .8, c.trim, 0, 1.0, -1.02, -.35);
    B.add('dark', new THREE.CylinderGeometry(.27, .24, .1, 20), '#08090b', 0, .68, .1); this.pilote(B, .86, .02, c.trim); tube(B, 'dark', [[-.29, .7, -.26], [-.27, .96, .02], [0, 1.0, .42], [.27, .96, .02], [.29, .7, -.26]], .032, '#17191d'); B.box('dark', .035, .32, .06, '#17191d', 0, .84, .46, .35);
    for (const x of [-1, 1]) { fus([[.35, .2], [.38, .5], [.1, .58], [-1.0, .46], [-1.25, .2]], .44, c.col, .1, .4).translate(x * .54, 0, 0); B.box('dark', .3, .22, .03, '#07080a', x * .55, .4, .405); B.box('paint', .02, .1, 1.0, c.trim, x * .775, .4, -.3);
      for (const [z, y] of [[zf, .44], [zr, .46]]) for (const [dz, dy] of [[.26, .06], [-.2, .06], [.2, -.1], [-.2, -.1]]) { const a = new THREE.Vector3(x * .16, y + dy, z + dz), b = new THREE.Vector3(x * .74, y + dy * .6, z), m = a.clone().add(b).multiplyScalar(.5), L = a.distanceTo(b), g = new THREE.CylinderGeometry(.018, .018, L, 6); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize())); B.add('dark', g, '#1b1d21', m.x, m.y, m.z); }
      B.box('paint', .03, .24, .5, c.trim, x * .9, .3, 2.3); B.box('dark', .03, .5, .5, c.col, x * .66, .98, -2.02); B.box('dark', .06, .06, .14, '#111', x * .44, .84, .62); }
    B.box('paint', 1.8, .03, .34, c.trim, 0, .2, 2.32, -.08); B.box('paint', 1.7, .025, .16, c.col, 0, .28, 2.18, -.2); B.box('paint', 1.32, .035, .34, c.trim, 0, 1.18, -2.02, .16); B.box('dark', 1.32, .03, .2, '#17191d', 0, .9, -2.02, .1); B.box('dark', .06, .5, .16, '#17191d', 0, .82, -1.98); B.box('dark', 1.4, .05, 2.6, '#0c0d10', 0, .2, -.3); B.box('tail', .1, .16, .03, '#fff', 0, .52, -2.03); for (const x of [-.24, .24]) B.cyl('head', .03, .02, '#fff', x, .3, 2.36, Math.PI / 2); this.pots(B, [-.12, .12], .58, .055, pipes);
    B.box('dark', .62, .03, .9, '#17191d', 0, .955, -1.2); for (const [x, z] of [[-.28, -.85], [.28, -.85], [-.28, -1.6], [.28, -1.6]]) B.cyl('dark', .02, .5, '#17191d', x, .72, z);
  },
  buggy(B, c, W, ar, zf, zr, pipes) {
    const T = (P, r = .04) => tube(B, 'paint', P, r, c.col); B.box('dark', 1.1, .06, 2.7, '#1c1a18', 0, .46, 0); B.add('paint', taper(side([[2.0, .5], [2.05, .66], [1.2, .94], [.72, .98], [.7, .5]], .92, .06), .5, .3), c.trim); for (const x of [-1, 1]) {
      T([[x * .6, .5, 1.0], [x * .62, .96, .72], [x * .56, 1.68, .02], [x * .56, 1.7, -.62], [x * .58, 1.1, -1.9]]); T([[x * .6, .5, -.72], [x * .56, 1.68, -.6]]); T([[x * .62, .92, .72], [x * .64, .88, -.7], [x * .5, .74, -1.95]]); T([[x * .5, .5, 1.6], [x * .64, .5, .8], [x * .64, .5, -.8], [x * .45, .56, -1.95]], .045); B.box('paint', .03, .3, 1.15, c.trim, x * .64, .7, .02);
      for (const z of [zf, zr]) { T([[x * .3, .55, z], [x * .8, .54, z]], .035); B.add('chrome', new THREE.TorusGeometry(.07, .018, 6, 14), '#ddd', x * .58, .84, z, 0, 0, .3); B.cyl('dark', .035, .5, '#2a2a2c', x * .62, .8, z, 0, 0, x * .35); B.box('paint', .34, .03, .7, c.trim, x * (W / 2 + .06), 1.03, z, z > 0 ? .05 : -.05); }
      B.add('head', new THREE.SphereGeometry(.11, 14, 10), '#fff', x * .42, .92, 1.62); B.add('chrome', new THREE.TorusGeometry(.12, .02, 6, 20), '#fff', x * .42, .92, 1.67); B.cyl('tail', .06, .04, '#fff', x * .5, .82, -2.0, Math.PI / 2); B.cyl('dark', .1, .1, '#161616', x * .24, 1.82, -.02, Math.PI / 2); B.cyl('head', .085, .02, '#fff', x * .24, 1.82, .04, Math.PI / 2); }
    for (const [y, z] of [[1.68, .02], [1.7, -.6], [.96, .72]]) T([[-.56, y, z], [.56, y, z]]); T([[-.56, 1.69, -.6], [.56, 1.69, .02]], .03); this.pilote(B, 1.34, -.28, c.trim); B.box('dark', .5, .8, .12, '#26221f', 0, .92, -.55, -.12);
    B.box('chrome', .62, .34, .5, '#9a958b', 0, .74, -1.62); for (const x of [-.36, .36]) for (let i = 0; i < 4; i++) B.box('chrome', .16, .02, .4, '#c9c4b8', x, .66 + i * .06, -1.62); B.cyl('chrome', .15, .1, '#ddd', 0, .98, -1.55); for (const z of [2.12, -2.12]) T([[-.6, .6, z - Math.sign(z) * .15], [-.4, .56, z], [.4, .56, z], [.6, .6, z - Math.sign(z) * .15]], .045); this.pots(B, [-.2, .2], .5, .05, pipes);
    B.box('wood', 1.0, .035, 1.0, '#a87343', 0, 1.09, -1.36); 
  }
};
export function makeCar(c, simple) {
  const B = new Builder(), r = c.wheel, ar = r + .11, zf = 1.36, zr = -1.32, W = { fourgon: 1.74, buggy: 1.5, rallye: 1.8, gt: 1.9, mono: 1.62 }[c.type] || 1.72, pipes = [], root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const mats = { ...shared(), paint: pbr('paint', { vertexColors: true, metalness: .25, envMapIntensity: 1.1 }, { obj: 1, rust: c.rust }) };
  if (c.type) { CARROSSERIE[c.type](B, c, W, ar, zf, zr, pipes); if (!simple) B.cyl('dark', .02, 1.5, '#2a2a2c', c.mat[0], c.mat[1] + .7, c.mat[2]); }
  else {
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
   for (let i = 0; i < 4; i++) { const x = -.36 + i * .24; B.add('chrome', new THREE.CylinderGeometry(.062, .075, .4, 12, 1, true), '#8d7f70', x, .37, -2.15, Math.PI / 2); B.cyl('dark', .05, .02, '#050403', x, .37, -2.2, Math.PI / 2); pipes.push(x); }
  B.box('dark', 1.3, .2, 3.4, '#14100d', 0, .42, 0);
  if (!simple) {
    B.box('chrome', .42, .1, .02, '#efe8d8', 0, .66, -2.2); B.cyl('dark', .028, 2.0, '#4a3a2c', .8, 1.95, -.62, -.1);
    B.cyl('rubber', .31, .16, '#17130f', -.42, 1.05, -.62, Math.PI / 2 - .2); B.cyl('chrome', .15, .18, '#b9ad9b', -.42, 1.05, -.62, Math.PI / 2 - .2);
  }
  if (c.rack) { for (const x of [-.55, .55]) B.box('dark', .05, .05, .8, '#2a221c', x, 1.88, 0); for (let i = 0; i < 4; i++) B.box('wood', 1.2, .04, .1, '#a87343', 0, 1.92, -.3 + i * .2); }
  if (c.bar) { B.cyl('dark', .04, 1.4, '#17120f', 0, 1.92, .1, 0, 0, Math.PI / 2); for (let i = 0; i < 4; i++) { B.cyl('dark', .12, .1, '#211a15', -.5 + i * .333, 1.98, .15, Math.PI / 2); B.cyl('head', .1, .02, '#fff', -.5 + i * .333, 1.98, .21, Math.PI / 2); } }
  if (c.scoop) { B.box('chrome', .5, .16, .5, '#ccc', 0, 1.2, 1.35); for (const x of [-.13, .13]) for (const z of [1.2, 1.45]) B.cyl('chrome', .09, .2, '#eee', x, 1.34, z); }
  }
  const mesh = B.build(mats); body.add(mesh);
  if (!simple && !['buggy', 'mono'].includes(c.type)) { const d = new THREE.Mesh(new THREE.PlaneGeometry(1.1, .27), new THREE.MeshStandardMaterial({ map: postDecal(), transparent: true, roughness: .7, polygonOffset: true, polygonOffsetFactor: -2 })); d.position.set(0, ...{ fourgon: [1.12, -2.19], rallye: [.8, -2.2], gt: [.7, -2.24] }[c.type] || [1.0, -2.152]); if (c.type) d.scale.setScalar(.8); d.rotation.y = Math.PI; body.add(d); }
  // roues
  const wb = new Builder(), cour = ['rallye', 'gt', 'mono'].includes(c.type), wl = c.type === 'mono' ? 1.45 : cour ? 1.12 : 1; wb.add('rubber', new THREE.TorusGeometry(r - .13, .13, 12, 26), '#15110e', 0, 0, 0, 0, Math.PI / 2); wb.cyl('rubber', r - .06, .25, '#15110e', 0, 0, 0, 0, 0, Math.PI / 2);
  if (!cour) for (let i = 0; i < 22; i++) { const a = i / 22 * Math.PI * 2; wb.box('rubber', .29, .05, .055, '#0f0c0a', 0, Math.sin(a) * (r - .005), Math.cos(a) * (r - .005), -a); }
  wb.cyl('chrome', r * .56, .27, '#cfc4b2', 0, 0, 0, 0, 0, Math.PI / 2); wb.cyl('dark', r * .42, .275, '#2a211a', 0, 0, 0, 0, 0, Math.PI / 2); wb.cyl('chrome', r * .17, .3, '#e5dccb', 0, 0, 0, 0, 0, Math.PI / 2);
  if (cour) wb.cyl('chrome', r * .72, .26, c.type === 'gt' ? '#8f9299' : c.trim, 0, 0, 0, 0, 0, Math.PI / 2); for (let i = 0; i < 5; i++) wb.box('chrome', .285, r * .95, .06, '#bdb2a0', 0, 0, 0, i / 5 * Math.PI);
  const w0 = wb.build(shared()), wheels = [[-1, zf], [1, zf], [-1, zr], [1, zr]].map(([x, z]) => { const h = new THREE.Group(), w = w0.clone(); w.scale.x = wl; h.position.set(x * (W / 2 + .06), r, z); h.add(w); root.add(h); return { h, w, x: x * (W / 2 + .06), z, r }; });
  return { root, body, wheels, pipes, mats, cfg: c, mat: c.mat };
}

export function makeFlag(col = '#e02812') {
  const g = new THREE.PlaneGeometry(1.25, .72, 16, 8); g.translate(-.625, 0, 0);
  const c = document.createElement('canvas'); c.width = 256; c.height = 148; const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.fillRect(0, 0, 256, 148);
  x.strokeStyle = 'rgba(70,20,10,.5)'; x.lineWidth = 3; x.strokeRect(6, 6, 244, 136); x.strokeStyle = '#ffe9c4'; x.lineWidth = 9; x.lineJoin = 'round'; x.strokeRect(92, 46, 84, 56); x.beginPath(); x.moveTo(92, 48); x.lineTo(134, 80); x.lineTo(176, 48); x.stroke();
  x.globalCompositeOperation = 'destination-out'; for (const [a, b, r] of [[44, 34, 7], [70, 118, 5], [200, 112, 6]]) { x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); } x.beginPath(); x.moveTo(0, 0); x.lineTo(18, 14); x.lineTo(5, 34); x.lineTo(40, 48); x.lineTo(8, 62); x.lineTo(24, 88); x.lineTo(3, 100); x.lineTo(46, 118); x.lineTo(14, 132); x.lineTo(20, 148); x.lineTo(0, 148); x.fill();
  const t = canvasTex(c, 4, .5);
  const m = pbr('cloth', { map: t, color: col, side: THREE.DoubleSide, alphaTest: .5 }, { trans: 1.5, vertex: 'float k=-position.x; transformed.z+=sin(k*5.-uTime*13.)*.12*k+sin(k*9.-uTime*19.+position.y*3.)*.04*k; transformed.y+=sin(k*4.-uTime*9.)*.06*k-k*k*.07;' });
  const f = new THREE.Mesh(g, m); f.castShadow = true; return f;
}
export function parcelKit() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#b98650'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1600; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '80,45,15' : '235,190,130'},.09)`; g.fillRect(Math.random() * 256, Math.random() * 256, 30, 1.5); }
  g.fillStyle = 'rgba(232,205,150,.85)'; g.fillRect(108, 0, 40, 256); g.strokeStyle = 'rgba(60,30,10,.55)'; g.lineWidth = 5; g.strokeRect(0, 0, 256, 256);
  g.fillStyle = '#f4ecdc'; g.fillRect(24, 150, 92, 64); g.fillStyle = '#3a2c22'; for (let i = 0; i < 4; i++) g.fillRect(32, 162 + i * 12, 40 + i * 9, 4); g.fillStyle = '#c22a18'; g.fillRect(168, 24, 58, 58); g.fillStyle = '#f4ecdc'; g.fillRect(178, 38, 38, 26);
  const t = canvasTex(c, 4); const m = pbr('none', { map: t, roughness: .86 }, {}), geo = new THREE.BoxGeometry(1, 1, 1);
  return s => { const b = new THREE.Mesh(geo, m); b.scale.set(...s); b.castShadow = b.receiveShadow = true; return b; };
}
