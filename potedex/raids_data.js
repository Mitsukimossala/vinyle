// PoteDex Raids: giant raid bosses. Same shape as SPECIES entries in data.js.
// Merged into SPECIES by raids.js so img(), statsOf(), mult() keep working.
const M = (n, t, p, fx) => ({ n, t, p, fx });
export const RAID_BOSSES = {
  monolithe:  { name: 'Monolithe',  type: 'Métal',    raid: true, base: { pv: 110, atk: 92, def: 110, vit: 40 }, moves: [M('Poing de béton', 'Métal', 60, 'hit'), M('Pavés volants', 'Normal', 55, 'hit'), M('Réverbère brisé', 'Électrik', 70, 'bolt'), M('Effondrement', 'Métal', 100, 'hit')] },
  orageon:    { name: 'Orageon',    type: 'Électrik', raid: true, base: { pv: 95,  atk: 105, def: 80, vit: 95 }, moves: [M('Foudre noire', 'Électrik', 70, 'bolt'), M('Rafale d\'orage', 'Air', 60, 'wind'), M('Pylône hurlant', 'Électrik', 90, 'bolt'), M('Tempête titan', 'Électrik', 110, 'bolt')] },
  seinoir:    { name: 'Seinoir',    type: 'Eau',      raid: true, base: { pv: 105, atk: 95, def: 90, vit: 70 }, moves: [M('Crue', 'Eau', 65, 'water'), M('Morsure abyssale', 'Normal', 60, 'hit'), M('Arche liquide', 'Eau', 85, 'water'), M('Raz-de-Seine', 'Eau', 110, 'water')] },
  fournarque: { name: 'Fournarque', type: 'Feu',      raid: true, base: { pv: 100, atk: 108, def: 85, vit: 65 }, moves: [M('Crinière ardente', 'Feu', 65, 'fire'), M('Griffe de fonte', 'Métal', 60, 'hit'), M('Cheminée volcan', 'Feu', 90, 'fire'), M('Fournaise royale', 'Feu', 110, 'fire')] },
};
export const RAID = {
  MIN_PLAYERS: 3,      // fight starts once 3 trainers are in
  MAX_PLAYERS: 8,
  LOBBY_MIN: 20,       // a raid stays open 20 min after it appears
  FIGHT_SEC: 300,      // then 5 min to beat it
  POLL_MS: 1500,
};
export const STARS = n => '★'.repeat(n) + '☆'.repeat(5 - n);
