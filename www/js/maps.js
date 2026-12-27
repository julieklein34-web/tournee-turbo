// Les mondes : relief, climat, lumière, couleurs, villages. Un objet par monde.
import { noise3, fbm, clamp, lerp, ss, rng } from './noise.js';

const ridge = (x, z, f, o = 4, s = 0) => 1 - Math.abs(fbm(x * f + s, z * f + s * .7, o) * 2 - 1);
const PLAINE = 9, village = (h, x, z) => lerp(h, PLAINE + (fbm(x * .012, z * .012, 3) - .5) * 1.6, 1 - ss(118, 200, Math.hypot(x, (z - 232) * 1.02)));
const bord = (x, z, H) => ss(H - 230, H - 40, Math.max(Math.abs(x), Math.abs(z)));
const mesas = (seed, n, H, clear) => { const R = rng(seed), o = []; while (o.length < n) { const x = (R() - .5) * 2 * (H - 150), z = (R() - .5) * 2 * (H - 150), r = 26 + R() * 46; if (Math.hypot(x, z - 230) < 330 || o.some(m => Math.hypot(m[0] - x, m[1] - z) < m[2] + r + clear)) continue; o.push([x, z, r, 24 + R() * 38]); } return o; };
const table = (h, x, z, M) => { let w; for (const [mx, mz, mr, mh] of M) { const q0 = Math.hypot(x - mx, z - mz); if (q0 > mr + 42) continue; w ??= (fbm(x * .02 + 50, z * .02, 4) - .5) * 42 + (noise3(x * .11, 2, z * .11) - .5) * 9; const q = q0 + w * .6; h += mh * (.62 * ss(mr, mr - 12, q) + .38 * ss(mr - 16, mr - 25, q)); } return h; };

// Bords de route selon le paysage : du sentier fondu dans l'herbe au muret de pierre
const BORDS = {
  sec: { S: ['pierres', 'net', 'muret', 'net'], P: ['pierres', 'flou', 'pierres', 'net', 'flou'] },
  bois: { S: ['rondins', 'net', 'cloture'], P: ['flou', 'rondins', 'net', 'flou'] },
  champs: { S: ['muret', 'cloture', 'net'], P: ['cloture', 'flou', 'muret', 'net'] },
  neige: { S: ['congere', 'congere', 'rondins'], P: ['congere', 'cloture', 'flou'] }
};

// Couleurs par défaut : la lumière dorée d'origine
export const BASE = {
  N: 768, CELL: 2.5, sun: [-.56, .45, -.76], snowy: 0,
  light: { col: '#ffbe7a', int: 5.4, env: .95, exp: 1.18, tint: [1.05, 1, .92] },
  sky: { h: [1.02, .66, .36], m: [.34, .43, .50], t: [.13, .23, .38], g: [1.25, .66, .24], c: [.62, .50, .46], cl: [2.1, 1.30, .72], sol: [.36, .22, .12], n: .5 },
  fog: { a: [.60, .40, .27], b: [.98, .60, .32], g: [1.5, .82, .32], k: 1 },
  eau: { a: [.05, .20, .19], b: [.012, .065, .085] },
  pal: { sand: [[.56, .31, .16], [.78, .50, .29]], sable: [.86, .70, .49], herbe: [[.13, .185, .035], [.33, .34, .085]], sec: [.44, .35, .15], sous: [[.095, .075, .035], [.17, .165, .05]], alp: [[.25, .25, .10], [.40, .35, .20]], rr: [[.30, .115, .055], [.62, .30, .15]], rg: [[.20, .175, .15], [.47, .42, .36]], neige: [116, 134], terre: [[.33, .205, .12], [.60, .42, .27]], terre2: [[.52, .27, .14], [.72, .42, .24]], asph: [[.150, .135, .125], [.255, .230, .205]] },
  veg: { pine: 0, tree: 0, palm: 0, cactus: 0, tuft: 15000, hue: [66, 30], sat: 34, tint: [.12, .16], tuftHue: [.17, .08, .5, .66] },
  carte: { a: [206, 120, 78], b: [58, 84, 50], c: [142, 146, 74], d: [120, 120, 120], eau: [36, 92, 104] }, dust: [.78, .50, .30], style: 'sud', bords: BORDS, pierre: '#c9b697', balise: 0
};

const fjordZ = x => -330 + 230 * Math.sin(x * .0023 + .4) + 70 * Math.sin(x * .0071), fjordX = z => 640 + 150 * Math.sin(z * .0031 + 1) + 40 * Math.sin(z * .009);
const M_DES = mesas(12, 34, 1536, 70), OASIS = [[-430, -260, 74], [820, 380, 88], [-900, 760, 66], [380, -1020, 70]];
const laveZ = x => 640 + 170 * Math.sin(x * .0026 + 2) + 40 * Math.sin(x * .01), laveX = z => -330 + 150 * Math.sin(z * .0034) + 45 * Math.sin(z * .011 + 1);
const riv = x => -140 + 250 * Math.sin(x * .0021 + 1.1) + 60 * Math.sin(x * .0083);
const canal = (h, d, w, bank, fond) => lerp(h, fond, 1 - ss(w, w + bank, d));

// un sol plat et sec autour de chaque village, pour les mondes d'eau
const poser = (h, x, z, hubs, y = 6) => { for (const [a, b] of hubs) { const q = Math.hypot(x - a, z - b); if (q < 150) h = Math.max(h, lerp(h, y, 1 - ss(55, 150, q))); } return h; };
const JOUR = { sky: { h: [.66, .76, .86], m: [.27, .47, .76], t: [.07, .20, .50], g: [.55, .48, .36], c: [.80, .84, .90], cl: [1.7, 1.65, 1.55], sol: [.26, .30, .20], n: .52 }, fog: { a: [.44, .54, .66], b: [.74, .74, .74], g: [.6, .52, .4], k: .7 } };
const M_CAN = mesas(84, 44, 1536, 46).map(([a, b, r, h]) => [a, b, r * 1.12, h * 1.75]), H_ARC = [[430, 120, 'Port-Corail'], [980, 260, 'Les Pilotis'], [1120, -420, 'Le Phare'], [600, -940, 'Anse Noire'], [-80, -880, 'Baie des Voiles'], [-700, -1000, 'La Passe'], [-1100, -500, 'Les Filaos'], [-1000, 120, 'Le Lagon'], [-500, 60, 'Cocoteraie'], [-820, 980, 'Pointe Sud'], [160, 1080, 'L’Atoll'], [980, 1060, 'La Vigie']];

export const MAPS = {
  region: { name: 'La Région', km: '2 km', txt: 'Champs, forêt, col en lacets, canyon et autoroute' },
  ile: { name: 'L’Île', km: '1 km', txt: 'Village, lagon et falaises rouges', N: 512, CELL: 2 },
  fjords: {
    name: 'Les Fjords', km: '3 km', txt: 'Routes enneigées, ponts sur l’eau et chalets rouges', N: 1024, CELL: 3, sun: [-.50, .50, -.71], snowy: 1, seed: 21, style: 'nord', pierre: '#8b8d94', balise: 1, meteo: 'neige', dust: [.80, .80, .86],
    light: { col: '#ffd2ae', int: 4.9, env: 1.65, exp: 1.34, tint: [.98, 1, 1.05] },
    sky: { h: [.98, .72, .60], m: [.40, .52, .68], t: [.13, .24, .44], g: [1.15, .62, .34], c: [.52, .54, .64], cl: [1.7, 1.15, .95], sol: [.40, .42, .50], n: .46 },
    fog: { a: [.46, .50, .60], b: [.92, .68, .55], g: [1.2, .70, .42], k: 1.1 }, eau: { a: [.035, .13, .17], b: [.008, .04, .065] },
    pal: { sand: [[.30, .27, .25], [.50, .47, .45]], sable: [.45, .43, .42], herbe: [[.17, .155, .075], [.34, .29, .15]], sec: [.42, .36, .22], sous: [[.12, .10, .07], [.24, .21, .14]], alp: [[.30, .29, .24], [.45, .42, .36]], rg: [[.15, .155, .17], [.42, .43, .46]], neige: [-3, 11], terre: [[.27, .23, .21], [.50, .46, .45]], asph: [[.085, .09, .10], [.19, .20, .225]] },
    veg: { pine: 7600, tree: 260, tuft: 5000, hue: [30, 14], sat: 26, tint: [.07, .05], tuftHue: [.11, .03, .35, .72] }, carte: { a: [200, 200, 210], b: [120, 140, 142], c: [214, 220, 230], d: [226, 230, 240], eau: [34, 74, 104] },
    height(x, z, H) {
      const n = fbm(x * .0032 + 5, z * .0032 + 9, 3), m = fbm(x * .011, z * .011, 4), r = ridge(x, z, .0036, 5, 30), d1 = Math.abs(z - fjordZ(x)) * .86, d2 = z > fjordZ(fjordX(z)) ? Math.abs(x - fjordX(z)) * .9 : 1e3, d = Math.min(d1, d2);
      let h = 14 + (n - .4) * 52 + (m - .5) * 15 + Math.pow(Math.max(0, r - .42) / .58, 1.7) * 135 * ss(90, 560, d) + bord(x, z, H) * (60 + r * 90);
      h = Math.max(h, 3); h = canal(h, d + (m - .5) * 50, 62, 120, -11); return village(h, x, z);
    },
    biome(x, z) { const w = fbm(x * .006 + 3, z * .006, 3); return { canyon: 0, alp: 0, forest: ss(.36, .52, w), field: 0 }; },
    hway: [[-1345, 640], [-1050, 700], [-600, 620], [-150, 660], [260, 600], [520, 640], [900, 720], [1345, 660]], ix: [2, 6], br: [3, 1],
    hubs: [[470, 90, 'Port-Glace'], [1020, 260, 'Lysvik'], [1120, -420, 'Haut-Fjord'], [620, -960, 'Le Glacier'], [-60, -900, 'Refuge Blanc'], [-640, -1040, 'Pic du Nord'], [-1100, -560, 'Les Rennes'], [-1040, 60, 'Grand-Lac'], [-470, 240, 'La Scierie'], [-880, 1080, 'Sapinière'], [120, 1060, 'Valneige'], [1000, 1120, 'Phare Gris']], ring: 9
  },
  desert: {
    name: 'Le Grand Désert', km: '3 km', txt: 'Dunes, pistes, oasis et longues lignes droites', N: 1024, CELL: 3, sun: [-.42, .78, -.62], seed: 44, style: 'desert', pierre: '#e6cfa6', meteo: 'sable', dust: [.88, .66, .42],
    light: { col: '#ffe9c8', int: 4.9, env: .95, exp: .98, tint: [1.03, 1, .95] },
    sky: { h: [.92, .78, .60], m: [.36, .55, .78], t: [.10, .26, .56], g: [.75, .55, .32], c: [.80, .78, .76], cl: [1.5, 1.4, 1.3], sol: [.62, .44, .27], n: .74 },
    fog: { a: [.80, .64, .47], b: [.96, .76, .53], g: [.7, .5, .28], k: .62 }, eau: { a: [.04, .27, .25], b: [.012, .10, .12] },
    pal: { sand: [[.70, .43, .22], [.90, .64, .37]], sable: [.88, .72, .48], herbe: [[.20, .235, .06], [.36, .36, .12]], rr: [[.42, .18, .085], [.76, .43, .23]], terre: [[.52, .33, .19], [.78, .56, .35]], terre2: [[.55, .33, .18], [.80, .55, .33]], asph: [[.185, .165, .15], [.31, .275, .24]] },
    veg: { palm: 620, cactus: 900, tuft: 5200, tuftHue: [.11, .03, .4, .7] }, carte: { a: [226, 176, 108], b: [120, 140, 70], c: [120, 146, 74], d: [214, 160, 100], eau: [40, 130, 128] },
    height(x, z, H) {
      const n = fbm(x * .0026 + 9, z * .0026 + 3, 3), m = fbm(x * .012, z * .012, 4), dz = ss(.44, .60, fbm(x * .0022 + 40, z * .0022 + 11, 3)), u = x * .0135 + z * .0055 + (n - .5) * 9, f = u - Math.floor(u), dune = f < .7 ? ss(0, .7, f) : 1 - ss(.7, 1, f);
      let h = 13 + (n - .5) * 60 + (m - .5) * 9 + dz * dune * 15 * (.5 + m) + bord(x, z, H) * (50 + m * 80); h = table(Math.max(h, 4), x, z, M_DES);
      for (const [ox, oz, r] of OASIS) h = canal(h, Math.hypot(x - ox, z - oz) + (m - .5) * 60, r * .6, 110, -2.6); return village(h, x, z);
    },
    biome(x, z) { let o = 0; for (const [ox, oz, r] of OASIS) o = Math.max(o, 1 - ss(r, r + 85, Math.hypot(x - ox, z - oz))); return { canyon: 1 - o * .9, alp: 0, forest: 0, field: 0 }; },
    hway: [[-1345, -520], [-1000, -470], [-500, -560], [0, -500], [520, -440], [1000, -520], [1345, -450]], ix: [2, 4], br: [3, 5],
    hubs: [[330, 160, 'Puits-Salé'], [860, 250, 'Oasis Verte'], [1130, -170, 'Mine d’Or'], [620, -830, 'Les Arches'], [250, -1140, 'Oasis Nord'], [-520, -1060, 'Fort Sable'], [-1100, -900, 'Le Belvédère'], [-1120, -80, 'Station 66'], [-560, -120, 'Palmeraie'], [-920, 620, 'Oasis Bleue'], [-300, 1080, 'Les Dunes'], [640, 1050, 'Observatoire']], ring: 9
  },
  volcans: {
    name: 'Les Volcans', km: '3 km', txt: 'Rivières de lave, cendres noires et phares allumés', N: 1024, CELL: 3, sun: [-.60, .27, -.75], seed: 7, style: 'pierre', pierre: '#6a5f5e', meteo: 'braise', lave: 1, phares: 1, dust: [.30, .25, .25],
    light: { col: '#ff9a74', int: 3.9, env: 2.1, exp: 1.42, tint: [1.0, 1.0, 1.0] },
    sky: { h: [1.0, .44, .26], m: [.33, .25, .36], t: [.09, .10, .22], g: [1.3, .42, .20], c: [.26, .17, .22], cl: [1.5, .55, .38], sol: [.10, .07, .08], n: .42 },
    fog: { a: [.27, .19, .22], b: [.80, .36, .22], g: [1.2, .45, .2], k: .8 },
    pal: { sand: [[.085, .07, .07], [.19, .155, .15]], sable: [.10, .075, .07], herbe: [[.10, .125, .035], [.22, .25, .07]], sec: [.20, .16, .11], sous: [[.06, .05, .045], [.13, .115, .08]], alp: [[.11, .09, .09], [.21, .17, .165]], rr: [[.07, .052, .05], [.21, .155, .145]], rg: [[.07, .06, .06], [.20, .165, .16]], neige: [900, 901], terre: [[.17, .12, .105], [.36, .265, .225]], terre2: [[.16, .11, .10], [.33, .235, .20]], asph: [[.10, .095, .105], [.21, .195, .205]] },
    veg: { pine: 1500, tree: 420, tuft: 7000, hue: [54, 34], sat: 24, tint: [.10, .14], tuftHue: [.16, .06, .4, .5] }, carte: { a: [70, 56, 58], b: [78, 86, 60], c: [92, 104, 62], d: [80, 66, 68], eau: [255, 104, 30] },
    height(x, z, H) {
      const n = fbm(x * .003 + 2, z * .003 + 6, 3), m = fbm(x * .012, z * .012, 4), r = ridge(x, z, .006, 4, 12); let h = 15 + (n - .45) * 62 + (m - .5) * 18 + bord(x, z, H) * (50 + r * 90);
      for (const [vx, vz, R, A] of [[-620, -640, 430, 215], [820, -420, 260, 120], [760, 980, 230, 95]]) { const q = Math.hypot(x - vx, z - vz) + (m - .5) * 46; if (q < R) { const t = 1 - q / R; h += A * Math.pow(t, 1.45) + r * 16 * t; h = lerp(h, A * .72, 1 - ss(R * .05, R * .15, q)); } }
      h = Math.max(h, 3.4); const d = Math.min(Math.abs(z - laveZ(x)) * .88, z > -140 ? Math.abs(x - laveX(z)) * .88 : 1e3) + (m - .5) * 26; return village(canal(h, d, 13, 48, -2.4), x, z);
    },
    biome(x, z) { const w = fbm(x * .005 + 8, z * .005, 3); return { canyon: ss(.62, .42, w), alp: 0, forest: ss(.55, .68, w), field: 0 }; },
    hway: [[-1345, 300], [-1050, 260], [-650, 340], [0, 480], [420, 440], [900, 340], [1345, 380]], ix: [1, 4], br: [3, 5],
    hubs: [[360, 60, 'Basalte'], [1060, 40, 'Fumerolles'], [1100, -820, 'Le Cratère'], [460, -1000, 'Soufrière'], [-180, -1080, 'Pierre-Ponce'], [-1080, -1060, 'L’Obsidienne'], [-1130, -260, 'Cendreville'], [-620, 60, 'La Coulée'], [-960, 920, 'Geysers'], [-260, 1120, 'Port-Braise'], [560, 760, 'Les Forges']], ring: 8
  },
  automne: {
    name: 'La Vallée d’Automne', km: '3 km', txt: 'Forêts rousses, rivière, vignes et chemins creux', N: 1024, CELL: 3, sun: [-.52, .40, -.76], seed: 90, style: 'automne', pierre: '#a89d8c', meteo: 'feuilles', dust: [.62, .46, .30],
    light: { col: '#ffcb92', int: 5.0, env: 1.0, exp: 1.12, tint: [1.04, 1, .93] },
    sky: { h: [.98, .74, .50], m: [.42, .52, .60], t: [.15, .27, .45], g: [1.1, .65, .28], c: [.66, .60, .58], cl: [1.9, 1.35, .9], sol: [.32, .24, .15], n: .5 },
    fog: { a: [.56, .48, .40], b: [.96, .70, .44], g: [1.3, .8, .38], k: 1.45 }, eau: { a: [.05, .14, .12], b: [.015, .055, .06] },
    pal: { herbe: [[.17, .175, .04], [.38, .32, .085]], sec: [.48, .33, .12], sous: [[.21, .09, .03], [.46, .21, .055]], neige: [900, 901], terre: [[.27, .17, .10], [.50, .34, .21]] },
    veg: { pine: 900, tree: 8200, tuft: 13000, hue: [10, 38], sat: 62, tint: [.03, .11], tuftHue: [.12, .06, .5, .66] }, carte: { a: [190, 130, 80], b: [186, 92, 38], c: [178, 158, 76], d: [168, 128, 66], eau: [42, 92, 104] },
    height(x, z, H) {
      const n = fbm(x * .0031 + 14, z * .0031 + 2, 3), m = fbm(x * .0105, z * .0105, 4), r = ridge(x, z, .0044, 4, 60), d = Math.abs(z - riv(x)) * .84;
      let h = 20 + (n - .45) * 90 + (m - .5) * 30 + Math.max(0, r - .55) * 130 + bord(x, z, H) * (45 + r * 70); h = lerp(5 + m * 5, h, ss(20, 300, d)); h = Math.max(h, 2.6); h = canal(h, d + (m - .5) * 24, 15, 34, -2.6);
      for (const [lx, lz, lr] of [[640, 620, 120], [-820, 560, 90]]) h = canal(h, Math.hypot(x - lx, z - lz) + (m - .5) * 70, lr * .6, 90, -5); return village(h, x, z);
    },
    biome(x, z) { const f = ss(.44, .55, fbm(x * .0058 + 3, z * .0058, 3)); return { canyon: 0, alp: 0, forest: f, field: 1 - f }; },
    hway: [[-1345, -760], [-1050, -800], [-560, -700], [-80, -760], [420, -700], [900, -780], [1345, -720]], ix: [2, 5], br: [3, 1],
    hubs: [[400, 200, 'Les Érables'], [980, 330, 'Vieux-Moulin'], [1130, -340, 'Haute-Vigne'], [620, -1080, 'Le Prieuré'], [-120, -1120, 'Champignac'], [-880, -1120, 'Bois-Roux'], [-1140, -300, 'La Châtaigne'], [-560, -160, 'Pont-Vieux'], [-1040, 780, 'L’Étang'], [-360, 780, 'Clairière'], [300, 1100, 'Trois-Chemins'], [1040, 1040, 'La Lisière']], ring: 8
  },
  alpages: {
    name: 'Les Hauts Cols', km: '3 km', txt: 'Cols de montagne, lacs d’altitude et alpages en plein jour', N: 1024, CELL: 3, sun: [-.46, .66, .60], seed: 33, style: 'nord', pierre: '#a9a8a2', dust: [.66, .60, .50],
    light: { col: '#fff0da', int: 4.7, env: 1.15, exp: 1.0, tint: [1, 1, 1] }, ...JOUR, eau: { a: [.03, .20, .24], b: [.01, .075, .11] },
    pal: { herbe: [[.10, .19, .035], [.25, .34, .075]], sec: [.32, .33, .12], alp: [[.17, .235, .06], [.30, .345, .12]], rg: [[.21, .21, .21], [.50, .49, .47]], neige: [118, 150], terre: [[.32, .25, .18], [.56, .47, .36]] },
    veg: { pine: 5200, tree: 700, tuft: 14000, hue: [82, 26], sat: 36, tint: [.20, .08], tuftHue: [.22, .06, .42, .62] }, carte: { a: [150, 146, 130], b: [66, 104, 62], c: [128, 158, 80], d: [160, 160, 150], eau: [48, 116, 140] },
    height(x, z, H) {
      const n = fbm(x * .0024 + 21, z * .0024 + 4, 3), m = fbm(x * .010, z * .010, 4), r = ridge(x, z, .0030, 5, 77); let h = 26 + (n - .42) * 58 + (m - .5) * 9 + Math.pow(Math.max(0, r - .56) / .44, 1.5) * 105 + bord(x, z, H) * (70 + r * 110); h = Math.max(h, 4);
      for (const [lx, lz, lr] of [[-560, 420, 130], [720, -560, 110], [560, 760, 100], [-840, -760, 95]]) h = canal(h, Math.hypot(x - lx, z - lz) + (m - .5) * 80, lr * .6, 130, -7); return village(h, x, z);
    },
    biome(x, z) { const w = fbm(x * .0055 + 13, z * .0055 + 2, 3), f = ss(.47, .58, w); return { canyon: 0, alp: ss(.44, .34, w), forest: f, field: (1 - f) * .8 }; },
    hway: [[-1345, 780], [-1000, 840], [-540, 760], [-80, 800], [380, 860], [900, 760], [1345, 820]], ix: [2, 4], br: [3, 1],
    hubs: [[420, 130, 'Les Clarines'], [1040, 220, 'Col du Loup'], [1120, -260, 'Pierre-Blanche'], [560, -1040, 'Le Refuge'], [-80, -980, 'Haute-Combe'], [-560, -1060, 'La Bergerie'], [-1120, -420, 'Lac Bleu'], [-980, 140, 'Les Mélèzes'], [-380, -240, 'Val-Dessous'], [-980, 1120, 'La Fruitière'], [120, 1120, 'Le Tunnel'], [1040, 1100, 'Aiguille-Verte']], ring: 8
  },
  savane: {
    name: 'La Savane', km: '3 km', txt: 'Herbes dorées, pistes rouges et longues courbes rapides', N: 1024, CELL: 3, sun: [-.58, .36, -.73], seed: 52, style: 'sud', pierre: '#c08a5c', dust: [.80, .46, .26],
    light: { col: '#ffc98c', int: 5.2, env: 1, exp: 1.08, tint: [1.05, 1, .92] }, sky: { h: [1.0, .70, .42], m: [.46, .54, .60], t: [.14, .28, .48], g: [1.2, .68, .28], c: [.72, .62, .54], cl: [1.9, 1.3, .85], sol: [.42, .28, .12], n: .62 }, fog: { a: [.66, .48, .32], b: [.98, .68, .40], g: [1.2, .7, .3], k: .8 },
    pal: { herbe: [[.34, .25, .07], [.58, .44, .15]], sec: [.58, .42, .17], sous: [[.24, .16, .06], [.40, .28, .10]], terre: [[.42, .18, .09], [.66, .33, .18]], terre2: [[.44, .19, .09], [.68, .34, .18]], sand: [[.46, .24, .11], [.68, .42, .22]], neige: [900, 901] },
    veg: { tree: 1500, tuft: 17000, hue: [58, 26], sat: 34, tint: [.12, .08], tuftHue: [.10, .04, .5, .62], cactus: 0 }, carte: { a: [200, 140, 80], b: [150, 132, 66], c: [206, 170, 92], d: [190, 150, 90], eau: [54, 112, 112] },
    height(x, z, H) {
      const n = fbm(x * .0022 + 7, z * .0022 + 31, 3), m = fbm(x * .010, z * .010, 4), r = ridge(x, z, .0042, 4, 18); let h = 15 + (n - .45) * 52 + (m - .5) * 9 + Math.max(0, r - .72) * 190 + bord(x, z, H) * (36 + r * 60); h = Math.max(h, 3.4);
      for (const [lx, lz, lr] of [[-420, -420, 80], [760, 520, 90], [-900, 700, 70], [420, -900, 74]]) h = canal(h, Math.hypot(x - lx, z - lz) + (m - .5) * 50, lr * .6, 110, -2.4); return village(h, x, z);
    },
    biome(x, z) { const w = fbm(x * .005 + 23, z * .005, 3), c = ss(.40, .30, w), f = ss(.60, .70, w); return { canyon: c * .8, alp: 0, forest: f, field: (1 - f) * (1 - c * .8) }; },
    hway: [[-1345, 160], [-1040, 100], [-620, 190], [-300, 560], [240, 640], [820, 760], [1345, 700]], ix: [2, 5], br: [4, 1],
    hubs: [[380, 200, 'Les Acacias'], [1060, 120, 'La Lisière Rouge'], [1120, -520, 'Point d’Eau'], [560, -1120, 'Le Grand Rocher'], [-60, -760, 'Termitières'], [-640, -1080, 'La Réserve'], [-1140, -680, 'Camp Nord'], [-520, -120, 'Le Baobab'], [-1080, 460, 'La Piste'], [-440, 1080, 'Hautes-Herbes'], [340, 1060, 'La Gare'], [1100, 1120, 'Camp Sud']], ring: 8
  },
  archipel: {
    name: 'L’Archipel', km: '3 km', txt: 'Lagon turquoise, longs ponts et palmiers', N: 1024, CELL: 3, sun: [-.50, .62, -.60], seed: 61, style: 'sud', pierre: '#e9dcc0', dust: [.90, .80, .62],
    light: { col: '#fff0d2', int: 4.9, env: 1.1, exp: 1.0, tint: [1.02, 1, .97] }, ...JOUR, eau: { a: [.03, .42, .42], b: [.008, .16, .23] },
    pal: { herbe: [[.11, .21, .04], [.28, .37, .085]], sable: [.92, .82, .62], sous: [[.10, .13, .035], [.20, .24, .07]], neige: [900, 901], terre: [[.52, .42, .29], [.80, .69, .51]] },
    veg: { palm: 2600, tree: 1500, tuft: 11000, hue: [82, 30], sat: 42, tint: [.22, .08], tuftHue: [.22, .06, .45, .6] }, carte: { a: [220, 196, 146], b: [70, 122, 70], c: [122, 164, 84], d: [150, 150, 140], eau: [60, 178, 180] },
    height(x, z, H) {
      const n = fbm(x * .0040 + 11, z * .0040 + 19, 4), m = fbm(x * .012, z * .012, 4), p = Math.max(0, fbm(x * .0052 + 60, z * .0052, 3) - .55); let h = (n - .43) * 120 + (m - .5) * 10; h = h < 0 ? Math.max(h * .5, -9) : 2 + h * .75 + p * 170 * ss(0, 20, h); h = lerp(h, -10, bord(x, z, H)); return village(poser(h, x, z, H_ARC), x, z);
    },
    biome(x, z) { const w = fbm(x * .006 + 5, z * .006, 3), f = ss(.48, .58, w); return { canyon: 0, alp: 0, forest: f, field: (1 - f) }; },
    hway: [[-1345, 560], [-1000, 520], [-500, 600], [0, 700], [520, 640], [960, 700], [1345, 640]], ix: [2, 5], br: [4, 1], hubs: H_ARC, ring: 9
  },
  nuit: {
    name: 'La Nuit Bleue', km: '3 km', txt: 'Pleine lune, phares allumés et fenêtres éclairées', N: 1024, CELL: 3, sun: [-.52, .52, -.68], seed: 73, style: 'automne', pierre: '#7d828c', phares: 1, nuit: 1, dust: [.22, .23, .28],
    light: { col: '#a9c0ff', int: 2.3, env: 1.5, exp: 1.75, tint: [.93, .98, 1.08] }, sky: { h: [.085, .125, .23], m: [.030, .050, .115], t: [.008, .015, .045], g: [.20, .26, .42], c: [.05, .065, .11], cl: [.26, .32, .48], sol: [.03, .04, .06], n: .46 }, fog: { a: [.045, .065, .12], b: [.12, .165, .28], g: [.16, .21, .34], k: .9 }, eau: { a: [.015, .05, .09], b: [.004, .015, .035] },
    veg: { pine: 2600, tree: 3200, tuft: 11000, hue: [78, 34], sat: 28, tint: [.16, .12] }, pal: { neige: [900, 901] }, carte: { a: [70, 74, 90], b: [36, 52, 62], c: [58, 72, 84], d: [80, 84, 96], eau: [24, 52, 88] },
    height(x, z, H) {
      const n = fbm(x * .0030 + 44, z * .0030 + 8, 3), m = fbm(x * .011, z * .011, 4), r = ridge(x, z, .0038, 4, 90), d = Math.abs(z + 60 + 210 * Math.sin(x * .0024) + 50 * Math.sin(x * .008)) * .86; let h = 18 + (n - .44) * 82 + (m - .5) * 20 + Math.max(0, r - .6) * 150 + bord(x, z, H) * (45 + r * 70); h = Math.max(h, 3); return village(canal(h, d + (m - .5) * 30, 24, 60, -4), x, z);
    },
    biome(x, z) { const f = ss(.46, .57, fbm(x * .0056 + 31, z * .0056, 3)); return { canyon: 0, alp: 0, forest: f, field: 1 - f }; },
    hway: [[-1345, 520], [-1000, 600], [-560, 520], [-60, 620], [440, 560], [900, 640], [1345, 560]], ix: [2, 4], br: [3, 5],
    hubs: [[400, 140, 'Les Lampions'], [1060, 180, 'Veilleur'], [1100, -460, 'L’Observatoire'], [540, -1020, 'Grande-Ourse'], [-120, -1080, 'Minuit'], [-760, -1040, 'La Chouette'], [-1130, -420, 'Lune-Basse'], [-880, 160, 'Les Brumes'], [-420, 200, 'Relais 24'], [-980, 1060, 'Belle-Étoile'], [80, 1060, 'La Verrière'], [980, 1080, 'Dernier-Train']], ring: 8
  },
  canyon: {
    name: 'Le Canyon Rouge', km: '3 km', txt: 'Mesas géantes, routes au pied des falaises et ciel de cuivre', N: 1024, CELL: 3, sun: [-.60, .33, -.73], seed: 84, style: 'sud', pierre: '#b8683e', dust: [.82, .44, .24],
    light: { col: '#ffb273', int: 5.6, env: 1, exp: 1.08, tint: [1.06, 1, .90] }, sky: { h: [1.05, .62, .36], m: [.42, .46, .56], t: [.12, .22, .42], g: [1.3, .64, .24], c: [.70, .50, .42], cl: [2.1, 1.2, .7], sol: [.42, .19, .09], n: .6 }, fog: { a: [.62, .36, .24], b: [1.0, .58, .32], g: [1.4, .7, .28], k: .75 },
    pal: { sand: [[.52, .21, .09], [.76, .40, .21]], herbe: [[.24, .22, .07], [.42, .36, .13]], rr: [[.34, .10, .045], [.70, .30, .14]], terre: [[.46, .20, .10], [.70, .37, .21]], terre2: [[.48, .21, .10], [.72, .38, .21]] },
    veg: { pine: 420, cactus: 700, tuft: 6500, tuftHue: [.12, .05, .36, .62], hue: [70, 20] }, carte: { a: [204, 104, 60], b: [112, 110, 62], c: [170, 120, 70], d: [180, 96, 60], eau: [40, 104, 110] },
    height(x, z, H) { const n = fbm(x * .0025 + 17, z * .0025 + 27, 3), m = fbm(x * .012, z * .012, 4), d = Math.abs(z - 40 + 260 * Math.sin(x * .0020 + 2.2) + 50 * Math.sin(x * .009)) * .86; let h = 17 + (n - .45) * 58 + (m - .5) * 12 + bord(x, z, H) * (80 + m * 90); h = table(Math.max(h, 4), x, z, M_CAN); return village(canal(h, d + (m - .5) * 26, 13, 40, -2.6), x, z); },
    biome(x, z) { const d = Math.abs(z - 40 + 260 * Math.sin(x * .0020 + 2.2) + 50 * Math.sin(x * .009)), g = 1 - ss(60, 130, d); return { canyon: 1 - g * .85, alp: 0, forest: g * .3, field: 0 }; },
    hway: [[-1345, -640], [-1000, -700], [-540, -620], [-40, -680], [480, -620], [920, -700], [1345, -640]], ix: [2, 4], br: [3, 5],
    hubs: [[360, 210, 'Fer-à-Cheval'], [1040, 300, 'Mesa Verde'], [1140, -260, 'Le Mirador'], [660, -1080, 'Vieille-Mine'], [-160, -1120, 'Les Aiguilles'], [-860, -1100, 'Roche-Percée'], [-1140, -180, 'Le Ranch'], [-560, 60, 'Gué-Rouge'], [-1000, 820, 'Les Orgues'], [-300, 900, 'Coyote'], [420, 1080, 'Station-Sud'], [1080, 1000, 'La Corniche']], ring: 8
  },
  collines: {
    name: 'Les Collines', km: '3 km', txt: 'Vignes, cyprès et routes blanches dans la lumière du matin', N: 1024, CELL: 3, sun: [-.62, .42, -.66], seed: 95, style: 'sud', pierre: '#d8c7a2', dust: [.86, .74, .56],
    light: { col: '#ffdcae', int: 5.0, env: 1.05, exp: 1.06, tint: [1.03, 1, .95] }, sky: { h: [.96, .80, .66], m: [.44, .58, .72], t: [.13, .28, .50], g: [1.0, .68, .38], c: [.82, .76, .74], cl: [1.9, 1.55, 1.25], sol: [.34, .32, .16], n: .56 }, fog: { a: [.62, .58, .54], b: [.98, .80, .60], g: [1.1, .8, .45], k: 1.05 }, eau: { a: [.05, .22, .20], b: [.014, .075, .09] },
    pal: { herbe: [[.17, .22, .045], [.42, .40, .115]], sec: [.52, .44, .19], terre: [[.52, .42, .29], [.80, .69, .52]], neige: [900, 901] }, veg: { pine: 0, tree: 2300, tuft: 15000, hue: [70, 24], sat: 32, tint: [.15, .10], tuftHue: [.16, .06, .5, .62] }, carte: { a: [214, 180, 130], b: [104, 126, 70], c: [172, 172, 94], d: [160, 150, 110], eau: [60, 126, 130] },
    height(x, z, H) { const n = fbm(x * .0036 + 3, z * .0036 + 51, 3), m = fbm(x * .009, z * .009, 3), d = Math.abs(x + 60 + 280 * Math.sin(z * .0022 + .6)) * .86; let h = 24 + (n - .45) * 125 + (m - .5) * 22 + bord(x, z, H) * (40 + n * 60); h = Math.max(h, 3.4); if (z < 40) h = canal(h, d + (m - .5) * 20, 9, 40, -2.4); return village(h, x, z); },
    biome(x, z) { const f = ss(.60, .70, fbm(x * .0056 + 41, z * .0056, 3)); return { canyon: 0, alp: 0, forest: f, field: 1 - f }; },
    hway: [[-1345, -900], [-1000, -860], [-520, -940], [0, -860], [500, -920], [940, -860], [1345, -900]], ix: [1, 5], br: [3, 2],
    hubs: [[420, 180, 'Poggio'], [1060, 160, 'San Marzio'], [1120, -440, 'Les Oliviers'], [480, -460, 'Le Pressoir'], [-460, -380, 'Belvédère'], [-1100, -420, 'Castelvieux'], [-1040, 220, 'La Chapelle'], [-460, 160, 'Cantina'], [-940, 940, 'Monte-Alto'], [-200, 1080, 'Tuileries'], [440, 980, 'Les Cyprès'], [1080, 980, 'Pieve']], ring: 8
  }
};

// Monde demandé : par l'adresse (#fjords), sinon le dernier joué
let id; try { id = location.hash.slice(1); if (!MAPS[id]) id = /^monde:(\w+)/.exec(window.name)?.[1]; if (!MAPS[id]) id = (window.NATIVE ? window.NATIVE.save : JSON.parse(localStorage.getItem('tournee-turbo')))?.map; } catch { }
export const MAP = MAPS[id] ? id : 'region';
const m = MAPS[MAP], mix = k => ({ ...BASE[k], ...m[k] });
export const CFG = { ...BASE, ...m, light: mix('light'), sky: mix('sky'), fog: mix('fog'), eau: mix('eau'), pal: mix('pal'), veg: mix('veg'), carte: mix('carte'), gen: !!m.hubs };
export const v3 = a => `vec3(${a.map(v => v.toFixed(4)).join()})`;
