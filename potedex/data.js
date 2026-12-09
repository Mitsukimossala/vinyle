// Species, types, moves, object → creature mapping. Keep data separate so a story mode can reuse it later.
export const TYPES = {
  Électrik: { c: '#33d1ff', i: '⚡' }, Feu: { c: '#ff6b35', i: '🔥' }, Plante: { c: '#6fcf50', i: '🌿' }, Eau: { c: '#4aa8ff', i: '💧' },
  Métal: { c: '#b8c2cc', i: '⚙️' }, Normal: { c: '#d9cbb0', i: '◆' }, Psy: { c: '#b06cff', i: '🔮' }, Air: { c: '#a8e0ff', i: '🌪️' }, Or: { c: '#f6e27a', i: '👑' },
};
// attacker type -> types it is strong against
export const STRONG = {
  Électrik: ['Eau', 'Air'], Feu: ['Plante', 'Métal'], Plante: ['Eau', 'Normal'], Eau: ['Feu', 'Métal'],
  Métal: ['Air', 'Psy'], Normal: [], Psy: ['Normal', 'Électrik'], Air: ['Plante', 'Psy'], Or: ['Psy', 'Métal', 'Feu'],
};
export function mult(atk, def) { return STRONG[atk]?.includes(def) ? 1.6 : STRONG[def]?.includes(atk) ? 0.65 : 1 }

const M = (n, t, p, fx) => ({ n, t, p, fx });
export const SPECIES = {
  voltik:   { name: 'Voltik', type: 'Électrik', base: { pv: 44, atk: 56, def: 40, vit: 62 }, moves: [M('Décharge turbo', 'Électrik', 40, 'bolt'), M('Court-circuit', 'Électrik', 60, 'bolt'), M('Coup de câble', 'Normal', 30, 'hit'), M('Surtension', 'Électrik', 85, 'bolt')], evo: { lvl: 16, to: null } },
  braziou:  { name: 'Braziou', type: 'Feu', base: { pv: 46, atk: 60, def: 38, vit: 54 }, moves: [M('Fondue brûlante', 'Feu', 40, 'fire'), M('Flambée', 'Feu', 60, 'fire'), M('Coup de toque', 'Normal', 30, 'hit'), M('Four infernal', 'Feu', 85, 'fire')] },
  feuillon: { name: 'Feuillon', type: 'Plante', base: { pv: 52, atk: 48, def: 54, vit: 42 }, moves: [M('Fouet de lianes', 'Plante', 40, 'leaf'), M('Pousse éclair', 'Plante', 60, 'leaf'), M('Roulade mousse', 'Normal', 30, 'hit'), M('Forêt sauvage', 'Plante', 85, 'leaf')] },
  goutto:   { name: 'Goutto', type: 'Eau', base: { pv: 50, atk: 48, def: 48, vit: 50 }, moves: [M('Jet de bulles', 'Eau', 40, 'water'), M('Vague', 'Eau', 60, 'water'), M('Coup de bouchon', 'Normal', 30, 'hit'), M('Raz-de-marée', 'Eau', 85, 'water')] },
  ferrox:   { name: 'Ferrox', type: 'Métal', base: { pv: 56, atk: 54, def: 66, vit: 30 }, moves: [M('Coup de jante', 'Métal', 40, 'hit'), M('Phares aveuglants', 'Électrik', 45, 'bolt'), M('Carambolage', 'Métal', 70, 'hit'), M('Turbo chrome', 'Métal', 85, 'hit')] },
  sacado:   { name: 'Sacado', type: 'Normal', base: { pv: 60, atk: 50, def: 50, vit: 44 }, moves: [M('Coup de sangle', 'Normal', 40, 'hit'), M('Fermeture éclair', 'Électrik', 40, 'bolt'), M('Rangement express', 'Normal', 60, 'hit'), M('Sac à dos lourd', 'Normal', 80, 'hit')] },
  mistigri: { name: 'Mistigri', type: 'Psy', base: { pv: 46, atk: 58, def: 42, vit: 64 }, moves: [M('Regard troublant', 'Psy', 40, 'psy'), M('Anneaux dorés', 'Psy', 60, 'psy'), M('Griffure', 'Normal', 30, 'hit'), M('Troisième œil', 'Psy', 85, 'psy')] },
  plumea:   { name: 'Plumea', type: 'Air', base: { pv: 42, atk: 52, def: 38, vit: 70 }, moves: [M('Pli tranchant', 'Air', 40, 'wind'), M('Rafale', 'Air', 60, 'wind'), M('Coup de bec', 'Normal', 30, 'hit'), M('Tornade origami', 'Air', 85, 'wind')] },
  lampyre:  { name: 'Lampyre', type: 'Feu', base: { pv: 50, atk: 62, def: 44, vit: 52 }, moves: [M('Lueur', 'Feu', 40, 'fire'), M('Réverbère', 'Feu', 65, 'fire'), M('Bras de fer', 'Métal', 45, 'hit'), M('Nuit blanche', 'Psy', 80, 'psy')] },
  ronceau:  { name: 'Ronceau', type: 'Plante', base: { pv: 54, atk: 58, def: 58, vit: 40 }, moves: [M('Épines', 'Plante', 40, 'leaf'), M('Baies explosives', 'Plante', 65, 'leaf'), M('Boule piquante', 'Normal', 45, 'hit'), M('Roncier', 'Plante', 85, 'leaf')] },
  pavor:    { name: 'Pavor', type: 'Métal', base: { pv: 66, atk: 60, def: 72, vit: 24 }, moves: [M('Pavé lancé', 'Métal', 45, 'hit'), M('Mousse des rues', 'Plante', 40, 'leaf'), M('Barricade', 'Métal', 65, 'hit'), M('Séisme urbain', 'Métal', 90, 'hit')] },
  nuagelle: { name: 'Nuagelle', type: 'Air', base: { pv: 52, atk: 50, def: 46, vit: 60 }, moves: [M('Bruine', 'Eau', 40, 'water'), M('Brise', 'Air', 50, 'wind'), M('Arc-en-ciel', 'Psy', 65, 'psy'), M('Orage', 'Électrik', 85, 'bolt')] },
  aurifex:  { name: 'Aurifex', type: 'Or', base: { pv: 80, atk: 82, def: 70, vit: 78 }, moves: [M('Griffe d\'or', 'Or', 50, 'gold'), M('Souffle obsidienne', 'Psy', 70, 'psy'), M('Runes royales', 'Or', 90, 'gold'), M('Ruée dorée', 'Or', 110, 'gold')] },
};
export const STARTERS = ['voltik', 'braziou', 'feuillon'];

// COCO-SSD class -> [species, weight]...
const OBJ = {
  Électrik: ['cell phone', 'laptop', 'tv', 'remote', 'keyboard', 'mouse', 'hair drier'],
  Feu: ['pizza', 'hot dog', 'donut', 'cake', 'sandwich', 'oven', 'microwave', 'toaster'],
  Plante: ['potted plant', 'broccoli', 'apple', 'orange', 'banana', 'carrot'],
  Eau: ['bottle', 'cup', 'wine glass', 'sink', 'toilet', 'bowl', 'refrigerator'],
  Métal: ['car', 'bus', 'truck', 'motorcycle', 'bicycle', 'scissors', 'knife', 'fork', 'spoon', 'train'],
  Normal: ['backpack', 'handbag', 'suitcase', 'tie', 'chair', 'couch', 'bed', 'dining table', 'person'],
  Psy: ['cat', 'dog', 'teddy bear', 'clock', 'book', 'vase'],
  Air: ['bird', 'kite', 'frisbee', 'sports ball', 'skateboard', 'airplane', 'umbrella', 'surfboard'],
  Rue: ['traffic light', 'fire hydrant', 'stop sign', 'parking meter', 'bench'],
};
const POOL = { Électrik: ['voltik'], Feu: ['braziou', 'braziou', 'lampyre'], Plante: ['feuillon', 'feuillon', 'ronceau'], Eau: ['goutto', 'goutto', 'nuagelle'], Métal: ['ferrox', 'ferrox', 'pavor'], Normal: ['sacado'], Psy: ['mistigri'], Air: ['plumea', 'plumea', 'nuagelle'], Rue: ['lampyre', 'pavor'] };
export const FR = { 'cell phone': 'téléphone', laptop: 'ordi portable', tv: 'télé', remote: 'télécommande', keyboard: 'clavier', mouse: 'souris', 'hair drier': 'sèche-cheveux', pizza: 'pizza', 'hot dog': 'hot-dog', donut: 'donut', cake: 'gâteau', sandwich: 'sandwich', oven: 'four', microwave: 'micro-ondes', toaster: 'grille-pain', 'potted plant': 'plante', broccoli: 'brocoli', apple: 'pomme', orange: 'orange', banana: 'banane', carrot: 'carotte', bottle: 'bouteille', cup: 'tasse / canette', 'wine glass': 'verre', sink: 'évier', toilet: 'toilettes', bowl: 'bol', refrigerator: 'frigo', car: 'voiture', bus: 'bus', truck: 'camion', motorcycle: 'moto', bicycle: 'vélo', scissors: 'ciseaux', knife: 'couteau', fork: 'fourchette', spoon: 'cuillère', train: 'train', backpack: 'sac à dos', handbag: 'sac', suitcase: 'valise', tie: 'cravate', chair: 'chaise', couch: 'canapé', bed: 'lit', 'dining table': 'table', person: 'humain', cat: 'chat', dog: 'chien', 'teddy bear': 'peluche', clock: 'horloge', book: 'livre', vase: 'vase', bird: 'oiseau', kite: 'cerf-volant', frisbee: 'frisbee', 'sports ball': 'ballon', skateboard: 'skate', airplane: 'avion', umbrella: 'parapluie', surfboard: 'planche', 'traffic light': 'feu rouge', 'fire hydrant': 'borne incendie', 'stop sign': 'panneau stop', 'parking meter': 'horodateur', bench: 'banc' };
export function fromObject(cls) {
  const fam = Object.keys(OBJ).find(k => OBJ[k].includes(cls)); if (!fam) return null;
  if (Math.random() < 0.005) return 'aurifex';
  const p = POOL[fam]; return p[Math.floor(Math.random() * p.length)];
}
export function rollRarity(sp) {
  if (sp === 'aurifex') return 5;
  const r = Math.random(); return r < .02 ? 4 : r < .10 ? 3 : r < .35 ? 2 : 1;
}
export const RARITY = ['', 'Commun', 'Peu commun', 'Rare', 'Épique', 'Légendaire'];
export function rollStats() { const g = () => Math.floor(Math.random() * 16); return { pv: g(), atk: g(), def: g(), vit: g() } }
export function statsOf(c) {
  const s = SPECIES[c.species], L = c.level, b = s.base, iv = c.stats || {}, rb = 1 + (c.rarity - 1) * .06;
  const f = k => Math.round(((b[k] * 2 + (iv[k] || 0)) * L / 100 + 5) * rb);
  return { pv: Math.round(((b.pv * 2 + (iv.pv || 0)) * L / 100 + L + 10) * rb), atk: f('atk'), def: f('def'), vit: f('vit') };
}
export const img = sp => `img/${sp}.webp`;
// Permanent-object spots: deterministic Mal per (cell,label)
export const PERMA = ['bench','potted plant','fire hydrant','stop sign','parking meter','traffic light','bicycle','chair','clock','dining table','couch','bed','refrigerator','tv','oven','sink','toilet','vase','bird','cat','dog'];
export function spotSpecies(cell, label) {
  let h = 2166136261; for (const ch of cell + '|' + label) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0 }
  if (h % 200 === 0) return 'aurifex';
  const fam = Object.keys(OBJ).find(k => OBJ[k].includes(label)); const p = POOL[fam]; return p[h % p.length];
}
