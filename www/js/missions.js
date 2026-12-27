// Contrats, médailles, améliorations : les règles de la carrière, sans affichage
export const CONTRATS = [
  { n: 'Prise de service', t: 'Livre 2 colis.', k: 2 },
  { n: 'Trois adresses', t: 'Livre 3 colis dans l’ordre de ton choix.', k: 3 },
  { n: 'Verrerie', t: 'Livre 2 colis en bon état : 75 % minimum chacun.', k: 2, etat: 75 },
  { n: 'Pli urgent', t: 'Un seul client, mais loin.', k: 1, loin: 1 },
  { n: 'Tournée complète', t: 'Livre 3 colis, puis rejoins le bureau de poste suivant.', k: 3, relais: 1 },
  { n: 'Panne de nitro', t: 'Livre 3 colis sans nitro.', k: 3, sansNitro: 1 },
  { n: 'Pleine charge', t: 'Livre 6 colis. Chargée, la voiture accélère et freine moins bien.', k: 6 },
  { n: 'Essai sur route', t: 'Marque 500 points en dérapages et en sauts.', k: 6, figures: 500, par: 80 },
  { n: 'Cristal', t: 'Livre 4 colis presque intacts : 88 % minimum chacun.', k: 4, etat: 88 },
  { n: 'Double tournée', t: 'Deux tournées complètes, de bureau en bureau.', k: 3, relais: 2 }];
export const MEDAILLE = ['', 'Bronze', 'Argent', 'Or'];
export const medaille = (t, par) => t <= par ? 3 : t <= par * 1.28 ? 2 : 1, limite = par => par * 2 + 8;
export const prime = (i, m) => Math.round((90 + 45 * i) * [0, 1, 1.5, 2.2][m] / 10) * 10;
export const GRADES = [[0, 'Stagiaire'], [6, 'Remplaçant'], [18, 'Titulaire'], [40, 'Chef de tournée'], [80, 'Receveur'], [140, 'Inspecteur'], [220, 'Légende des postes']];
export const ATELIER = [
  { id: 'moteur', n: 'Moteur', t: 'Vitesse et reprise' }, { id: 'pneus', n: 'Pneus', t: 'Tenue de route' },
  { id: 'nitro', n: 'Nitro', t: 'Dure plus longtemps' }, { id: 'caisse', n: 'Suspension', t: 'Protège les colis' }];
export const PRIX = [400, 900, 1800, 3500];
export const reglage = (c, up, sim) => { const u = k => up[k] || 0; return { ...c, max: c.max * (1 + .035 * u('moteur')), acc: c.acc * (1 + .07 * u('moteur')), grip: c.grip * (1 + .07 * u('pneus')) * (sim ? .84 : 1), conso: 1 - .13 * u('nitro'), choc: (1 - .16 * u('caisse')) * (c.fragile || 1) * (sim ? 1.5 : 1), piste: c.piste ?? 1 }; };
