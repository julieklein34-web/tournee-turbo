// Lettres sans adresse : décrit de vraies maisons à partir de ce qui se voit autour, et suit les histoires
import { HALF, CFG, ISLE } from './terrain.js';
import { HISTOIRES, LETTRES, MERCIS, ENIGMES } from './histoires.js';
export { HISTOIRES };

const D8 = CFG.style === 'desert', REP = { eglise: D8 ? ['la tour au dôme', 'de la tour au dôme'] : ['l’église', 'de l’église'], moulin: ['le moulin', 'du moulin'], phare: ['le phare', 'du phare'], pyramide: ['la pyramide', 'de la pyramide'], ruine: ['le temple en ruine', 'du temple en ruine'] };
export const SIGNES = { puits: 'un puits', barque: 'une barque retournée', ruches: 'des ruches blanches', epouvantail: 'un épouvantail', niche: 'une niche à chien', drapeau: 'un drapeau jaune', bois: 'un gros tas de bois', balancoire: 'une balançoire', roue: 'une roue de charrette', citrouilles: 'des citrouilles' };
const CAP = ['au nord', 'au nord-est', 'à l’est', 'au sud-est', 'au sud', 'au sud-ouest', 'à l’ouest', 'au nord-ouest'], ROUTE = { P: 'au bord d’un chemin de terre', S: 'au bord d’une petite route', M: 'au bord de la grande route', V: 'dans une rue du village' };
export const POINTS = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];
const secteur = (dx, dz) => ((Math.round(Math.atan2(dx, -dz) / (Math.PI / 4)) % 8) + 8) % 8, maj = s => s[0].toUpperCase() + s.slice(1), dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const cap = yaw => secteur(Math.sin(yaw), Math.cos(yaw));
const a_ = n => /^les /i.test(n) ? 'aux ' + n.slice(4) : /^le /i.test(n) ? 'au ' + n.slice(3) : /^relais/i.test(n) ? 'au ' + n : 'à ' + n;
const de_ = n => /^les /i.test(n) ? 'des ' + n.slice(4) : /^le /i.test(n) ? 'du ' + n.slice(3) : /^relais/i.test(n) ? 'du ' + n : /^[aeiouyéèêh]/i.test(n) ? 'd’' + n : 'de ' + n;
const metres = d => d < 95 ? Math.max(20, Math.round(d / 10) * 10) : Math.round(d / 50) * 50;

export function makeMystere(T, W) {
  const N = T.nodes, H = W.houses, pop = [{ n: 'le village de la Poste', x: 0, z: 250 }, ...W.depots.filter(d => d.name !== 'La Poste').map(d => ({ n: d.name, x: d.zone.x, z: d.zone.z }))], reps = [];
  for (const k in REP) for (const [x, z, , ry] of W.life.marks[k] || []) reps.push({ k, x, z, ry });
  // fiche de chaque maison : uniquement des choses vraies et visibles
  const F = H.map((h, i) => {
    const b = pop.slice().sort((p, q) => dist(p, h) - dist(q, h))[0], db = dist(b, h), dedans = db < 170, r = reps.slice().sort((p, q) => dist(p, h) - dist(q, h))[0], dr = r ? dist(r, h) : 1e9; let rep = '';
    if (dr < 130) { const [le, du] = REP[r.k]; if (r.k === 'eglise') { const v = (h.x - r.x) * Math.sin(r.ry) + (h.z - r.z) * Math.cos(r.ry); rep = v < -.45 * dr ? 'derrière ' + le : v > .7 * dr ? 'devant ' + le : 'sur le côté ' + du; } else rep = 'à ' + metres(dr) + ' m ' + du; } else rep = `à ${metres(db)} m du centre, ${CAP[secteur(h.x - b.x, h.z - b.z)].replace('au ', 'côté ').replace('à l’', 'côté ')}`;
    const lieu = dedans ? a_(b.n) : `à ${metres(db)} m ${CAP[secteur(h.x - b.x, h.z - b.z)]} ${de_(b.n)}`; if (!dedans && dr >= 130) rep = 'à l’écart du village';
    return { i, h, x: h.x, z: h.z, node: h.node, coul: h.coul, s: h.signe, signe: h.signe ? SIGNES[h.signe] : '', Signe: h.signe ? maj(SIGNES[h.signe]) : '', enigme: ENIGMES[h.signe], route: ROUTE[N[h.node].c] || ROUTE.S, lieu, Lieu: maj(lieu), deLieu: dedans ? de_(b.n) : 'des environs ' + de_(b.n), deBourg: de_(b.n), rep, Rep: maj(rep), eglise: r?.k === 'eglise' && dr < 130, repere: dr < 130, dedans, b };
  });
  // une description doit désigner une seule maison des environs
  for (const f of F) { const v = F.filter(g => g !== f && dist(g, f) < 280); f.net = !!f.s && !v.some(g => g.s === f.s); const cl = g => ['blanche', 'crème', 'ocre'].includes(g.coul) ? 0 : g.coul; f.netc = !!f.s && !v.some(g => cl(g) === cl(f) && dist(g, f) < 230); f.net2 = f.net && !v.some(g => g.coul === f.coul && dist(g, f) < 90); }
  const M = { F, pop, reps }, vues = [];
  const choix = (veut, x, z, pris, st) => {
    const D = T.field(T.nearest(x, z)), k = ISLE ? .55 : 1; for (const [lo, hi, strict] of [[260, 1100, 2], [180, 1500, 2], [180, 1500, 1], [90, 3000, 0]]) {
      const l = F.filter(f => !pris.includes(f.i) && !vues.includes(f.i) && D[f.node] > lo * k && D[f.node] < hi * k && (strict === 2 ? f.net2 : strict ? f.net : !!f.s) && (veut === 'eglise' ? f.eglise : veut === 'repere' ? f.repere : veut === 'loin' ? !f.dedans : veut === 'final' ? strict < 1 || f.dedans : veut === 'coul' ? strict < 1 || f.netc && f.dedans : true)); if (l.length) return l[Math.random() * l.length | 0];
    } return F.find(f => f.s && !pris.includes(f.i)) || F[0]; };
  const reprise = (e, k, c, v) => e.de === undefined ? k : typeof e.de === 'function' ? e.de(c, v) : e.de; // l'étape dont on reprend la maison
  M.ouvrir = id => { const E = HISTOIRES.find(h => h.id === id), l = [], v = Math.random() * 3 | 0; let x = 0, z = 214; E.etapes.forEach((e, k) => { const f = e.de === undefined ? choix(e.veut, x, z, l) : F[l[reprise(e, k, {}, v)]]; l.push(f.i); x = f.x; z = f.z; }); if (id === 'jour') { vues.push(l[0]); if (vues.length > 6) vues.shift(); } return { id, k: 0, h: l, vus: 1, ko: 0, dits: [], c: {}, v, m: ((l, r) => l[r * l.length | 0])([0, 3, 4, ...(F[l[0]].repere ? [1] : []), ...(F[l[0]].netc ? [2, 5] : [])], Math.random()) }; };
  const lieu = (o, k) => F[o.h[reprise(HISTOIRES.find(h => h.id === o.id).etapes[k], k, o.c || {}, o.v || 0)]];
  M.avant = o => o.k ? lieu(o, o.k - 1) : null;
  // ce qu'il faut pour jouer une étape
  M.etape = o => {
    const E = HISTOIRES.find(h => h.id === o.id), e = E.etapes[o.k], c = o.c ||= {}, v = o.v ||= 0, L = o.h.map(i => F[i]), f = lieu(o, o.k), p = M.avant(o) || { x: 0, z: 214 };
    const texte = e.t ? e.t(f, L, c, v) : LETTRES[o.m](f), aide = e.aide ? [e.aide(f, L, c, v)] : e.secret ? [`Relis bien : ${f.rep}.`] : [[`La maison est ${f.coul}`, f.signe && `dans le jardin il y a ${f.signe}`].filter(Boolean).join(', et ') + `. ${maj(f.rep)}, ${f.route}.`];
    const carnet = E.etapes.slice(0, o.k).map((q, k) => q.retenir?.(lieu(o, k), L, c, v)).filter(Boolean);
    return { o, E, e, f, L, texte, notes: e.notes ? e.notes(f) : [], carnet, aide, fin: e.fin ? e.fin(f, L, c, v) : MERCIS[f.i % MERCIS.length], choix: e.choix, d: Math.max(150, dist(f, p)), dernier: o.k >= E.etapes.length - 1 };
  };
  M.prime = X => Math.round((130 + X.d * .3) * [0, 1, .75, .5][X.o.vus] * Math.max(.6, 1 - X.o.ko * .05) / 10) * 10;
  // la porte la plus proche, si la voiture est arrêtée devant
  M.porte = car => { let b, m = 99; for (const f of F) { const h = f.h, d = Math.hypot(h.x + Math.sin(h.ry) * h.d / 2 - car.p.x, h.z + Math.cos(h.ry) * h.d / 2 - car.p.z); const e = d * (1.2 - .3 * ((h.x - car.p.x) * Math.sin(car.yaw) + (h.z - car.p.z) * Math.cos(car.yaw)) / (Math.hypot(h.x - car.p.x, h.z - car.p.z) || 1)); if (d < 16 && e < m) { m = e; b = f; } } return b; };
  // un voisin renseigne : toujours vrai, un peu plus précis à chaque nouvelle porte
  M.voisin = (X, g) => {
    const f = X.f, d = dist(f, g), ou = CAP[secteur(f.x - g.x, f.z - g.z)]; if (X.o.dits.includes(g.i)) return ['« Encore vous ? Je vous ai tout dit. »', '']; X.o.dits.push(g.i); const n = X.o.ko++, j = X.o.h.indexOf(g.i), q = j >= 0 && j < X.o.k && X.e.faux?.[j]; if (q) return [typeof q === 'function' ? q(X.L, X.o.c, X.o.v) : q, '']; if (X.e.muet) return [['« Je ne me mêle pas de ces affaires-là. Relisez plutôt vos notes. »', '« Ce n’est pas à moi de vous le dire. Vous avez déjà rencontré la bonne personne. »'][g.i % 2], ''];
    const dir = d < 60 ? `C’est tout près d’ici, ${ou}.` : `C’est ${ou} d’ici, à ${metres(d)} m.`, V = ['« Ah non, ce n’est pas ici.', '« Vous faites erreur, mais je vois qui c’est.', '« Une lettre ? Pas pour moi, dommage.', '« Mauvaise porte !'][g.i % 4];
    const det = X.e.secret ? 'Pour le reste, relisez vos notes.' : n % 2 ? `On reconnaît la maison à ce qu’il y a dans le jardin : ${f.signe || 'rien du tout'}.` : `Cherchez une maison ${f.coul}.`; return d > 700 && !n ? [`${V} Il faut aller ${ou}, vers chez les gens ${f.deBourg}. »`, `Un voisin : ${ou}, vers chez les gens ${f.deBourg}.`] : [`${V} ${dir} ${det} »`, `Depuis la maison ${g.coul} ${g.lieu} : ${ou}, ${d < 60 ? 'tout près' : metres(d) + ' m'}. ${det}`]; };
  // la carte du facteur : villages et position, jamais la maison ; la troisième aide entoure le quartier
  M.plan = (cv, base, X, car) => {
    const g = cv.getContext('2d'), w = cv.width, h = cv.height, S = base.width, mx = v => (v / T.half + 1) * S / 2, R = ISLE ? 430 : 900, lim = v => Math.max(-HALF + R * .6, Math.min(HALF - R * .6, v)), cx = lim(car.p.x), cz = lim(car.p.z), z = h / 2 / R * T.half * 2 / S, P = (x, y) => [w / 2 + (mx(x) - mx(cx)) * z, h / 2 + (mx(y) - mx(cz)) * z];
    g.save(); g.fillStyle = '#d9c49a'; g.fillRect(0, 0, w, h); const [ox, oy] = P(-T.half, -T.half); g.drawImage(base, ox, oy, S * z, S * z); g.fillStyle = 'rgba(222,196,146,.42)'; g.fillRect(0, 0, w, h);
    g.lineJoin = 'round'; if (X.o.vus > 2) { const f = X.f, [x, y] = P(f.x + Math.sin(f.i * 2.4) * 60, f.z + Math.cos(f.i * 2.4) * 60); g.lineWidth = 6; g.strokeStyle = '#a81f12'; g.beginPath(); g.ellipse(x, y, h / 2 * 130 / R, h / 2 * 118 / R, .3, 0, 6.6); g.stroke(); }
    g.font = '800 21px Figtree,sans-serif'; g.textAlign = 'center'; for (const b of pop) { const [x, y] = P(b.x, b.z); if (x < -20 || y < 0 || x > w + 20 || y > h + 20) continue; const t = b.n.startsWith('le ') ? 'La Poste' : b.n, l = g.measureText(t).width / 2 + 6, X0 = Math.max(l, Math.min(w - l, x)); g.fillStyle = '#2a130a'; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); g.lineWidth = 5; g.strokeStyle = '#f3e4c2'; g.strokeText(t, X0, y - 13); g.fillText(t, X0, y - 13); }
    const [p, q] = P(car.p.x, car.p.z); g.save(); g.translate(p, q); g.rotate(Math.PI - car.yaw); g.fillStyle = '#fff'; g.strokeStyle = '#2a130a'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, -18); g.lineTo(12, 14); g.lineTo(0, 7); g.lineTo(-12, 14); g.closePath(); g.stroke(); g.fill(); g.restore();
    g.fillStyle = '#2a130a'; g.font = '900 26px Figtree,sans-serif'; g.fillText('N', w - 30, 66); g.beginPath(); g.moveTo(w - 30, 10); g.lineTo(w - 19, 40); g.lineTo(w - 30, 33); g.lineTo(w - 41, 40); g.fill(); g.restore();
  };
  return M;
}
