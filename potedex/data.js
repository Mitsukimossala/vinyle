import { EXTRA_SPECIES, EXTRA_RARE } from './extra.js';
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
  Eau: ['bottle', 'cup', 'wine glass', 'sink', 'toilet', 'bowl', 'refrigerator', 'boat'],
  Métal: ['car', 'bus', 'truck', 'motorcycle', 'bicycle', 'scissors', 'knife', 'fork', 'spoon', 'train'],
  Normal: ['backpack', 'handbag', 'suitcase', 'tie', 'chair', 'couch', 'bed', 'dining table'],
  Psy: ['cat', 'dog', 'teddy bear', 'clock', 'book', 'vase'],
  Air: ['bird', 'kite', 'frisbee', 'sports ball', 'skateboard', 'airplane', 'umbrella', 'surfboard'],
  Rue: ['traffic light', 'fire hydrant', 'stop sign', 'parking meter', 'bench'],
};
export const POOL = { Électrik: ['voltik'], Feu: ['braziou', 'braziou', 'lampyre'], Plante: ['feuillon', 'feuillon', 'ronceau'], Eau: ['goutto', 'goutto', 'nuagelle'], Métal: ['ferrox', 'ferrox', 'pavor'], Normal: ['sacado'], Psy: ['mistigri'], Air: ['plumea', 'plumea', 'nuagelle'], Rue: ['lampyre', 'pavor'] };
export const FR = { 'cell phone': 'téléphone', laptop: 'ordi portable', tv: 'télé', remote: 'télécommande', keyboard: 'clavier', mouse: 'souris', 'hair drier': 'sèche-cheveux', pizza: 'pizza', 'hot dog': 'hot-dog', donut: 'donut', cake: 'gâteau', sandwich: 'sandwich', oven: 'four', microwave: 'micro-ondes', toaster: 'grille-pain', 'potted plant': 'plante', broccoli: 'brocoli', apple: 'pomme', orange: 'orange', banana: 'banane', carrot: 'carotte', bottle: 'bouteille', cup: 'tasse / canette', 'wine glass': 'verre', sink: 'évier', toilet: 'toilettes', bowl: 'bol', refrigerator: 'frigo', car: 'voiture', bus: 'bus', truck: 'camion', motorcycle: 'moto', bicycle: 'vélo', scissors: 'ciseaux', knife: 'couteau', fork: 'fourchette', spoon: 'cuillère', train: 'train', backpack: 'sac à dos', handbag: 'sac', suitcase: 'valise', tie: 'cravate', chair: 'chaise', couch: 'canapé', bed: 'lit', 'dining table': 'table', person: 'humain', cat: 'chat', dog: 'chien', 'teddy bear': 'peluche', clock: 'horloge', book: 'livre', vase: 'vase', bird: 'oiseau', kite: 'cerf-volant', frisbee: 'frisbee', 'sports ball': 'ballon', skateboard: 'skate', airplane: 'avion', umbrella: 'parapluie', surfboard: 'planche', 'traffic light': 'feu rouge', 'fire hydrant': 'borne incendie', 'stop sign': 'panneau stop', 'parking meter': 'horodateur', bench: 'banc', boat: 'bateau' };
export function fromObject(cls) {
  const fam = Object.keys(OBJ).find(k => OBJ[k].includes(cls)); if (!fam) return null;
  const r = Math.random();
  if (r < 0.002) return 'obsidra';
  if (r < 0.007) return 'aurifex';
  const own = LABELPOOL[cls] || [], rare = ['lunaris', 'horodor'];
  let sp;
  if (own.length && Math.random() < (own.some(x => rare.includes(x)) ? .15 : .55)) sp = own[Math.floor(Math.random() * own.length)];
  else { const p = POOL[fam]; sp = p[Math.floor(Math.random() * p.length)] }
  if (EVO[sp] && Math.random() < .04) sp = EVO[sp].to;   // rarely, an evolved one shows up wild
  return sp;
}
export function rollRarity(sp) {
  if (sp === 'aurifex' || sp === 'obsidra') return 5;
  if (sp === 'horodor' || sp === 'lunaris' || EXTRA_RARE.includes(sp)) return Math.random() < .3 ? 4 : 3;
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
  const own = LABELPOOL[label] || []; if (own.length && (h >>> 8) % 2 === 0) return own[(h >>> 9) % own.length];
  const fam = Object.keys(OBJ).find(k => OBJ[k].includes(label)); const p = POOL[fam]; return p[h % p.length];
}

// ===== Roster v2: 46 new Mals, evolutions, per-object habitats =====
Object.assign(SPECIES, {
  voltark: { name: "Voltark", type: 'Électrik', base: { pv: 64, atk: 60, def: 73, vit: 57 }, moves: [M("Étincelle", "Électrik", 40, "bolt"), M("Arc électrique", "Électrik", 70, "bolt"), M("Coup d'acier", "Métal", 45, "hit"), M("Foudre noire", "Électrik", 90, "bolt")] },
  voltaros: { name: "Voltaros", type: 'Électrik', base: { pv: 83, atk: 77, def: 67, vit: 82 }, moves: [M("Étincelle", "Électrik", 40, "bolt"), M("Arc électrique", "Électrik", 75, "bolt"), M("Coup d'acier", "Métal", 45, "hit"), M("Foudre noire", "Électrik", 95, "bolt")] },
  brazeron: { name: "Brazeron", type: 'Feu', base: { pv: 60, atk: 72, def: 61, vit: 62 }, moves: [M("Braise", "Feu", 40, "fire"), M("Flammèche", "Feu", 70, "fire"), M("Charge", "Normal", 45, "hit"), M("Fournaise", "Feu", 90, "fire")] },
  brazaroi: { name: "Brazaroi", type: 'Feu', base: { pv: 78, atk: 91, def: 69, vit: 72 }, moves: [M("Braise", "Feu", 40, "fire"), M("Flammèche", "Feu", 75, "fire"), M("Charge", "Normal", 45, "hit"), M("Fournaise", "Feu", 95, "fire")] },
  feuillard: { name: "Feuillard", type: 'Plante', base: { pv: 64, atk: 71, def: 62, vit: 58 }, moves: [M("Graines", "Plante", 40, "leaf"), M("Lianes", "Plante", 70, "leaf"), M("Charge", "Normal", 45, "hit"), M("Jungle", "Plante", 90, "leaf")] },
  sylvaron: { name: "Sylvaron", type: 'Plante', base: { pv: 91, atk: 62, def: 87, vit: 70 }, moves: [M("Graines", "Plante", 40, "leaf"), M("Lianes", "Plante", 75, "leaf"), M("Charge", "Normal", 45, "hit"), M("Jungle", "Plante", 95, "leaf")] },
  ondrel: { name: "Ondrel", type: 'Eau', base: { pv: 58, atk: 58, def: 63, vit: 77 }, moves: [M("Éclaboussure", "Eau", 40, "water"), M("Hydrocanon", "Eau", 70, "water"), M("Brise", "Air", 45, "wind"), M("Déluge", "Eau", 90, "water")] },
  mareon: { name: "Maréon", type: 'Eau', base: { pv: 69, atk: 82, def: 84, vit: 75 }, moves: [M("Éclaboussure", "Eau", 40, "water"), M("Hydrocanon", "Eau", 75, "water"), M("Brise", "Air", 45, "wind"), M("Déluge", "Eau", 95, "water")] },
  ferraxe: { name: "Ferraxe", type: 'Métal', base: { pv: 73, atk: 59, def: 59, vit: 63 }, moves: [M("Coup d'acier", "Métal", 40, "hit"), M("Engrenage", "Métal", 70, "hit"), M("Étincelle", "Électrik", 45, "bolt"), M("Forge titane", "Métal", 90, "hit")] },
  sacatrek: { name: "Sacatrek", type: 'Normal', base: { pv: 68, atk: 62, def: 59, vit: 66 }, moves: [M("Charge", "Normal", 40, "hit"), M("Plaquage", "Normal", 70, "hit"), M("Vision", "Psy", 45, "psy"), M("Méga-impact", "Normal", 90, "hit")] },
  mistigrace: { name: "Mistigrâce", type: 'Psy', base: { pv: 61, atk: 57, def: 70, vit: 67 }, moves: [M("Vision", "Psy", 40, "psy"), M("Onde mentale", "Psy", 70, "psy"), M("Brise", "Air", 45, "wind"), M("Éclipse", "Psy", 90, "psy")] },
  plumestra: { name: "Plumestra", type: 'Air', base: { pv: 56, atk: 64, def: 63, vit: 72 }, moves: [M("Brise", "Air", 40, "wind"), M("Lame d'air", "Air", 70, "wind"), M("Éclaboussure", "Eau", 45, "water"), M("Tempête", "Air", 90, "wind")] },
  lampyrion: { name: "Lampyrion", type: 'Feu', base: { pv: 69, atk: 58, def: 75, vit: 53 }, moves: [M("Braise", "Feu", 40, "fire"), M("Flammèche", "Feu", 70, "fire"), M("Charge", "Normal", 45, "hit"), M("Fournaise", "Feu", 90, "fire")] },
  roncegarde: { name: "Roncegarde", type: 'Plante', base: { pv: 63, atk: 72, def: 56, vit: 65 }, moves: [M("Graines", "Plante", 40, "leaf"), M("Lianes", "Plante", 70, "leaf"), M("Charge", "Normal", 45, "hit"), M("Jungle", "Plante", 90, "leaf")] },
  pavorak: { name: "Pavorak", type: 'Métal', base: { pv: 52, atk: 68, def: 70, vit: 65 }, moves: [M("Coup d'acier", "Métal", 40, "hit"), M("Engrenage", "Métal", 70, "hit"), M("Étincelle", "Électrik", 45, "bolt"), M("Forge titane", "Métal", 90, "hit")] },
  nimbelle: { name: "Nimbelle", type: 'Air', base: { pv: 70, atk: 56, def: 66, vit: 63 }, moves: [M("Brise", "Air", 40, "wind"), M("Lame d'air", "Air", 70, "wind"), M("Éclaboussure", "Eau", 45, "water"), M("Tempête", "Air", 90, "wind")] },
  prisette: { name: "Prisette", type: 'Électrik', base: { pv: 48, atk: 45, def: 52, vit: 54 }, moves: [M("Étincelle", "Électrik", 40, "bolt"), M("Arc électrique", "Électrik", 65, "bolt"), M("Coup d'acier", "Métal", 45, "hit"), M("Survolteur", "Électrik", 85, "bolt")] },
  prisator: { name: "Prisator", type: 'Électrik', base: { pv: 64, atk: 69, def: 53, vit: 70 }, moves: [M("Étincelle", "Électrik", 40, "bolt"), M("Arc électrique", "Électrik", 70, "bolt"), M("Coup d'acier", "Métal", 45, "hit"), M("Foudre noire", "Électrik", 90, "bolt")] },
  ampoulin: { name: "Ampoulin", type: 'Électrik', base: { pv: 49, atk: 56, def: 53, vit: 43 }, moves: [M("Étincelle", "Électrik", 40, "bolt"), M("Arc électrique", "Électrik", 65, "bolt"), M("Coup d'acier", "Métal", 45, "hit"), M("Survolteur", "Électrik", 85, "bolt")] },
  croustif: { name: "Croustif", type: 'Feu', base: { pv: 50, atk: 56, def: 42, vit: 52 }, moves: [M("Braise", "Feu", 40, "fire"), M("Flammèche", "Feu", 65, "fire"), M("Charge", "Normal", 45, "hit"), M("Brasier", "Feu", 85, "fire")] },
  croustigre: { name: "Croustigre", type: 'Feu', base: { pv: 61, atk: 59, def: 58, vit: 77 }, moves: [M("Braise", "Feu", 40, "fire"), M("Flammèche", "Feu", 70, "fire"), M("Charge", "Normal", 45, "hit"), M("Fournaise", "Feu", 90, "fire")] },
  fournaille: { name: "Fournaille", type: 'Feu', base: { pv: 44, atk: 47, def: 50, vit: 60 }, moves: [M("Braise", "Feu", 40, "fire"), M("Flammèche", "Feu", 65, "fire"), M("Charge", "Normal", 45, "hit"), M("Brasier", "Feu", 85, "fire")] },
  pommelin: { name: "Pommelin", type: 'Plante', base: { pv: 42, atk: 49, def: 51, vit: 58 }, moves: [M("Graines", "Plante", 40, "leaf"), M("Lianes", "Plante", 65, "leaf"), M("Charge", "Normal", 45, "hit"), M("Floraison", "Plante", 85, "leaf")] },
  vergerox: { name: "Vergerox", type: 'Plante', base: { pv: 69, atk: 70, def: 56, vit: 59 }, moves: [M("Graines", "Plante", 40, "leaf"), M("Lianes", "Plante", 70, "leaf"), M("Charge", "Normal", 45, "hit"), M("Jungle", "Plante", 90, "leaf")] },
  carottin: { name: "Carottin", type: 'Plante', base: { pv: 46, atk: 56, def: 57, vit: 42 }, moves: [M("Graines", "Plante", 40, "leaf"), M("Lianes", "Plante", 65, "leaf"), M("Charge", "Normal", 45, "hit"), M("Floraison", "Plante", 85, "leaf")] },
  canetto: { name: "Canetto", type: 'Eau', base: { pv: 48, atk: 49, def: 49, vit: 54 }, moves: [M("Éclaboussure", "Eau", 40, "water"), M("Hydrocanon", "Eau", 65, "water"), M("Brise", "Air", 45, "wind"), M("Geyser", "Eau", 85, "water")] },
  canettor: { name: "Canettor", type: 'Eau', base: { pv: 71, atk: 62, def: 55, vit: 67 }, moves: [M("Éclaboussure", "Eau", 40, "water"), M("Hydrocanon", "Eau", 70, "water"), M("Brise", "Air", 45, "wind"), M("Déluge", "Eau", 90, "water")] },
  lavabulle: { name: "Lavabulle", type: 'Eau', base: { pv: 45, atk: 49, def: 56, vit: 51 }, moves: [M("Éclaboussure", "Eau", 40, "water"), M("Hydrocanon", "Eau", 65, "water"), M("Brise", "Air", 45, "wind"), M("Geyser", "Eau", 85, "water")] },
  roulix: { name: "Roulix", type: 'Métal', base: { pv: 51, atk: 53, def: 54, vit: 42 }, moves: [M("Coup d'acier", "Métal", 40, "hit"), M("Engrenage", "Métal", 65, "hit"), M("Étincelle", "Électrik", 45, "bolt"), M("Chrome-choc", "Métal", 85, "hit")] },
  roulitor: { name: "Roulitor", type: 'Métal', base: { pv: 65, atk: 62, def: 65, vit: 63 }, moves: [M("Coup d'acier", "Métal", 40, "hit"), M("Engrenage", "Métal", 70, "hit"), M("Étincelle", "Électrik", 45, "bolt"), M("Forge titane", "Métal", 90, "hit")] },
  couvertik: { name: "Couvertik", type: 'Métal', base: { pv: 50, atk: 50, def: 44, vit: 55 }, moves: [M("Coup d'acier", "Métal", 40, "hit"), M("Engrenage", "Métal", 65, "hit"), M("Étincelle", "Électrik", 45, "bolt"), M("Chrome-choc", "Métal", 85, "hit")] },
  chaisou: { name: "Chaisou", type: 'Normal', base: { pv: 49, atk: 49, def: 52, vit: 51 }, moves: [M("Charge", "Normal", 40, "hit"), M("Plaquage", "Normal", 65, "hit"), M("Vision", "Psy", 45, "psy"), M("Coup de boule", "Normal", 85, "hit")] },
  tronard: { name: "Trônard", type: 'Normal', base: { pv: 70, atk: 61, def: 60, vit: 64 }, moves: [M("Charge", "Normal", 40, "hit"), M("Plaquage", "Normal", 70, "hit"), M("Vision", "Psy", 45, "psy"), M("Méga-impact", "Normal", 90, "hit")] },
  valizo: { name: "Valizo", type: 'Normal', base: { pv: 45, atk: 50, def: 43, vit: 61 }, moves: [M("Charge", "Normal", 40, "hit"), M("Plaquage", "Normal", 65, "hit"), M("Vision", "Psy", 45, "psy"), M("Coup de boule", "Normal", 85, "hit")] },
  horlogeon: { name: "Horlogeon", type: 'Psy', base: { pv: 56, atk: 46, def: 48, vit: 50 }, moves: [M("Vision", "Psy", 40, "psy"), M("Onde mentale", "Psy", 65, "psy"), M("Brise", "Air", 45, "wind"), M("Psyko-rune", "Psy", 85, "psy")] },
  chronyx: { name: "Chronyx", type: 'Psy', base: { pv: 58, atk: 52, def: 70, vit: 74 }, moves: [M("Vision", "Psy", 40, "psy"), M("Onde mentale", "Psy", 70, "psy"), M("Brise", "Air", 45, "wind"), M("Éclipse", "Psy", 90, "psy")] },
  livrombre: { name: "Livrombre", type: 'Psy', base: { pv: 54, atk: 54, def: 46, vit: 46 }, moves: [M("Vision", "Psy", 40, "psy"), M("Onde mentale", "Psy", 65, "psy"), M("Brise", "Air", 45, "wind"), M("Psyko-rune", "Psy", 85, "psy")] },
  parapluche: { name: "Parapluche", type: 'Air', base: { pv: 49, atk: 47, def: 59, vit: 45 }, moves: [M("Brise", "Air", 40, "wind"), M("Lame d'air", "Air", 65, "wind"), M("Éclaboussure", "Eau", 45, "water"), M("Cyclone", "Air", 85, "wind")] },
  tempestoile: { name: "Tempestoile", type: 'Air', base: { pv: 53, atk: 78, def: 67, vit: 57 }, moves: [M("Brise", "Air", 40, "wind"), M("Lame d'air", "Air", 70, "wind"), M("Éclaboussure", "Eau", 45, "water"), M("Tempête", "Air", 90, "wind")] },
  skatoon: { name: "Skatoon", type: 'Air', base: { pv: 50, atk: 40, def: 50, vit: 59 }, moves: [M("Brise", "Air", 40, "wind"), M("Lame d'air", "Air", 65, "wind"), M("Éclaboussure", "Eau", 45, "water"), M("Cyclone", "Air", 85, "wind")] },
  feutrix: { name: "Feutrix", type: 'Électrik', base: { pv: 56, atk: 53, def: 44, vit: 46 }, moves: [M("Étincelle", "Électrik", 40, "bolt"), M("Arc électrique", "Électrik", 65, "bolt"), M("Coup d'acier", "Métal", 45, "hit"), M("Survolteur", "Électrik", 85, "bolt")] },
  bornix: { name: "Bornix", type: 'Eau', base: { pv: 42, atk: 54, def: 49, vit: 54 }, moves: [M("Éclaboussure", "Eau", 40, "water"), M("Hydrocanon", "Eau", 65, "water"), M("Brise", "Air", 45, "wind"), M("Geyser", "Eau", 85, "water")] },
  stopik: { name: "Stopik", type: 'Métal', base: { pv: 45, atk: 43, def: 54, vit: 58 }, moves: [M("Coup d'acier", "Métal", 40, "hit"), M("Engrenage", "Métal", 65, "hit"), M("Étincelle", "Électrik", 45, "bolt"), M("Chrome-choc", "Métal", 85, "hit")] },
  horodor: { name: "Horodor", type: 'Or', base: { pv: 66, atk: 65, def: 65, vit: 64 }, moves: [M("Éclat d'or", "Or", 40, "gold"), M("Trésor ardent", "Or", 65, "gold"), M("Vision", "Psy", 45, "psy"), M("Couronne", "Or", 85, "gold")] },
  lunaris: { name: "Lunaris", type: 'Psy', base: { pv: 49, atk: 55, def: 52, vit: 44 }, moves: [M("Vision", "Psy", 40, "psy"), M("Onde mentale", "Psy", 65, "psy"), M("Brise", "Air", 45, "wind"), M("Psyko-rune", "Psy", 85, "psy")] },
  obsidra: { name: "Obsidra", type: 'Or', base: { pv: 57, atk: 64, def: 63, vit: 76 }, moves: [M("Éclat d'or", "Or", 40, "gold"), M("Trésor ardent", "Or", 65, "gold"), M("Vision", "Psy", 45, "psy"), M("Couronne", "Or", 85, "gold")] },
});
export const EVO = {"voltik": {"to": "voltark", "lvl": 16}, "voltark": {"to": "voltaros", "lvl": 34}, "braziou": {"to": "brazeron", "lvl": 16}, "brazeron": {"to": "brazaroi", "lvl": 34}, "feuillon": {"to": "feuillard", "lvl": 16}, "feuillard": {"to": "sylvaron", "lvl": 34}, "goutto": {"to": "ondrel", "lvl": 18}, "ondrel": {"to": "mareon", "lvl": 34}, "ferrox": {"to": "ferraxe", "lvl": 24}, "sacado": {"to": "sacatrek", "lvl": 20}, "mistigri": {"to": "mistigrace", "lvl": 24}, "plumea": {"to": "plumestra", "lvl": 22}, "lampyre": {"to": "lampyrion", "lvl": 26}, "ronceau": {"to": "roncegarde", "lvl": 26}, "pavor": {"to": "pavorak", "lvl": 30}, "nuagelle": {"to": "nimbelle", "lvl": 24}, "prisette": {"to": "prisator", "lvl": 22}, "croustif": {"to": "croustigre", "lvl": 22}, "pommelin": {"to": "vergerox", "lvl": 22}, "canetto": {"to": "canettor", "lvl": 22}, "roulix": {"to": "roulitor", "lvl": 24}, "chaisou": {"to": "tronard", "lvl": 24}, "horlogeon": {"to": "chronyx", "lvl": 26}, "parapluche": {"to": "tempestoile", "lvl": 24}};
export const LABELPOOL = {"cell phone": ["prisette"], "laptop": ["prisette"], "keyboard": ["prisette"], "mouse": ["prisette"], "tv": ["ampoulin"], "remote": ["ampoulin"], "hair drier": ["ampoulin"], "pizza": ["croustif"], "sandwich": ["croustif"], "hot dog": ["croustif"], "donut": ["croustif"], "cake": ["croustif"], "oven": ["fournaille"], "microwave": ["fournaille"], "toaster": ["fournaille"], "apple": ["pommelin"], "orange": ["pommelin"], "banana": ["pommelin"], "carrot": ["carottin"], "broccoli": ["carottin"], "potted plant": ["carottin"], "cup": ["canetto"], "bottle": ["canetto"], "wine glass": ["canetto"], "sink": ["lavabulle"], "bowl": ["lavabulle"], "toilet": ["lavabulle"], "refrigerator": ["lavabulle"], "bicycle": ["roulix"], "motorcycle": ["roulix"], "car": ["roulix"], "fork": ["couvertik"], "knife": ["couvertik"], "spoon": ["couvertik"], "scissors": ["couvertik"], "chair": ["chaisou"], "couch": ["chaisou"], "bench": ["chaisou"], "dining table": ["chaisou"], "bed": ["chaisou"], "suitcase": ["valizo"], "handbag": ["valizo"], "backpack": ["valizo"], "tie": ["valizo"], "clock": ["horlogeon"], "book": ["livrombre"], "vase": ["livrombre"], "teddy bear": ["livrombre"], "umbrella": ["parapluche"], "kite": ["parapluche"], "skateboard": ["skatoon"], "frisbee": ["skatoon"], "sports ball": ["skatoon"], "surfboard": ["skatoon"], "traffic light": ["feutrix"], "fire hydrant": ["bornix"], "stop sign": ["stopik"], "parking meter": ["horodor"], "bird": ["lunaris"], "cat": ["lunaris"], "dog": ["lunaris"]};

Object.assign(SPECIES, EXTRA_SPECIES);
LABELPOOL['cell phone']=['fonix','prisette'];for(const f of ['banana','orange','apple'])LABELPOOL[f]=['pelurin','pommelin'];LABELPOOL['tie']=['cravatix','valizo'];

// ===== Roster v3 =====
Object.assign(SPECIES, {
  grimoral: { name: "Grimoral", type: 'Psy', base: { pv: 65, atk: 76, def: 55, vit: 56 }, moves: [M("Vision", "Psy", 45, "psy"), M("Onde mentale", "Psy", 70, "psy"), M("Brise", "Air", 45, "wind"), M("Éclipse", "Psy", 90, "psy")] },
  selenya: { name: "Sélénya", type: 'Psy', base: { pv: 87, atk: 67, def: 71, vit: 75 }, moves: [M("Vision", "Psy", 45, "psy"), M("Onde mentale", "Psy", 75, "psy"), M("Brise", "Air", 45, "wind"), M("Éclipse", "Psy", 95, "psy")] },
  globetrot: { name: "Globetrot", type: 'Normal', base: { pv: 63, atk: 66, def: 63, vit: 60 }, moves: [M("Charge", "Normal", 45, "hit"), M("Plaquage", "Normal", 70, "hit"), M("Coup d'acier", "Métal", 45, "hit"), M("Méga-impact", "Normal", 90, "hit")] },
  skatron: { name: "Skatron", type: 'Air', base: { pv: 57, atk: 68, def: 59, vit: 68 }, moves: [M("Brise", "Air", 45, "wind"), M("Lame d'air", "Air", 70, "wind"), M("Charge", "Normal", 45, "hit"), M("Tempête", "Air", 90, "wind")] },
  potagor: { name: "Potagor", type: 'Plante', base: { pv: 61, atk: 66, def: 57, vit: 68 }, moves: [M("Graines", "Plante", 45, "leaf"), M("Lianes", "Plante", 70, "leaf"), M("Charge", "Normal", 45, "hit"), M("Jungle", "Plante", 90, "leaf")] },
  hautfourno: { name: "Hautfourno", type: 'Feu', base: { pv: 67, atk: 56, def: 61, vit: 69 }, moves: [M("Braise", "Feu", 45, "fire"), M("Flammèche", "Feu", 70, "fire"), M("Charge", "Normal", 45, "hit"), M("Fournaise", "Feu", 90, "fire")] },
  fontaneau: { name: "Fontaneau", type: 'Eau', base: { pv: 56, atk: 65, def: 66, vit: 65 }, moves: [M("Éclaboussure", "Eau", 45, "water"), M("Hydrocanon", "Eau", 70, "water"), M("Charge", "Normal", 45, "hit"), M("Déluge", "Eau", 90, "water")] },
  lustrion: { name: "Lustrion", type: 'Électrik', base: { pv: 69, atk: 63, def: 61, vit: 59 }, moves: [M("Étincelle", "Électrik", 45, "bolt"), M("Arc électrique", "Électrik", 70, "bolt"), M("Coup d'acier", "Métal", 45, "hit"), M("Foudre noire", "Électrik", 90, "bolt")] },
  pigeonnet: { name: "Pigeonnet", type: 'Air', base: { pv: 56, atk: 47, def: 40, vit: 56 }, moves: [M("Brise", "Air", 40, "wind"), M("Lame d'air", "Air", 65, "wind"), M("Charge", "Normal", 45, "hit"), M("Tempête", "Air", 85, "wind")] },
  zinguard: { name: "Zinguard", type: 'Air', base: { pv: 63, atk: 54, def: 68, vit: 68 }, moves: [M("Brise", "Air", 45, "wind"), M("Lame d'air", "Air", 70, "wind"), M("Charge", "Normal", 45, "hit"), M("Tempête", "Air", 90, "wind")] },
  ticketon: { name: "Ticketon", type: 'Électrik', base: { pv: 50, atk: 47, def: 46, vit: 58 }, moves: [M("Étincelle", "Électrik", 40, "bolt"), M("Arc électrique", "Électrik", 65, "bolt"), M("Coup d'acier", "Métal", 45, "hit"), M("Foudre noire", "Électrik", 85, "bolt")] },
  rameon: { name: "Raméon", type: 'Électrik', base: { pv: 55, atk: 59, def: 68, vit: 69 }, moves: [M("Étincelle", "Électrik", 45, "bolt"), M("Arc électrique", "Électrik", 70, "bolt"), M("Coup d'acier", "Métal", 45, "hit"), M("Foudre noire", "Électrik", 90, "bolt")] },
  mousseline: { name: "Mousseline", type: 'Eau', base: { pv: 50, atk: 44, def: 50, vit: 55 }, moves: [M("Éclaboussure", "Eau", 40, "water"), M("Hydrocanon", "Eau", 65, "water"), M("Charge", "Normal", 45, "hit"), M("Déluge", "Eau", 85, "water")] },
  mousserak: { name: "Mousserak", type: 'Eau', base: { pv: 72, atk: 58, def: 60, vit: 62 }, moves: [M("Éclaboussure", "Eau", 45, "water"), M("Hydrocanon", "Eau", 70, "water"), M("Charge", "Normal", 45, "hit"), M("Déluge", "Eau", 90, "water")] },
  gargouz: { name: "Gargouz", type: 'Métal', base: { pv: 41, atk: 56, def: 56, vit: 47 }, moves: [M("Coup d'acier", "Métal", 40, "hit"), M("Engrenage", "Métal", 65, "hit"), M("Charge", "Normal", 45, "hit"), M("Forge titane", "Métal", 85, "hit")] },
  grafitik: { name: "Grafitik", type: 'Normal', base: { pv: 41, atk: 53, def: 59, vit: 47 }, moves: [M("Charge", "Normal", 40, "hit"), M("Plaquage", "Normal", 65, "hit"), M("Coup d'acier", "Métal", 45, "hit"), M("Méga-impact", "Normal", 85, "hit")] },
  croissou: { name: "Croissou", type: 'Feu', base: { pv: 49, atk: 57, def: 43, vit: 51 }, moves: [M("Braise", "Feu", 40, "fire"), M("Flammèche", "Feu", 65, "fire"), M("Charge", "Normal", 45, "hit"), M("Fournaise", "Feu", 85, "fire")] },
  croissaure: { name: "Croissaure", type: 'Feu', base: { pv: 67, atk: 65, def: 55, vit: 65 }, moves: [M("Braise", "Feu", 45, "fire"), M("Flammèche", "Feu", 70, "fire"), M("Charge", "Normal", 45, "hit"), M("Fournaise", "Feu", 90, "fire")] },
  fourchetor: { name: "Fourchetor", type: 'Métal', base: { pv: 70, atk: 68, def: 62, vit: 52 }, moves: [M("Coup d'acier", "Métal", 45, "hit"), M("Engrenage", "Métal", 70, "hit"), M("Charge", "Normal", 45, "hit"), M("Forge titane", "Métal", 90, "hit")] },
  arretor: { name: "Arrêtor", type: 'Métal', base: { pv: 58, atk: 63, def: 63, vit: 68 }, moves: [M("Coup d'acier", "Métal", 45, "hit"), M("Engrenage", "Métal", 70, "hit"), M("Charge", "Normal", 45, "hit"), M("Forge titane", "Métal", 90, "hit")] },
  signalor: { name: "Signalor", type: 'Électrik', base: { pv: 61, atk: 64, def: 71, vit: 57 }, moves: [M("Étincelle", "Électrik", 45, "bolt"), M("Arc électrique", "Électrik", 70, "bolt"), M("Coup d'acier", "Métal", 45, "hit"), M("Foudre noire", "Électrik", 90, "bolt")] },
  cascabain: { name: "Cascabain", type: 'Eau', base: { pv: 61, atk: 58, def: 69, vit: 64 }, moves: [M("Éclaboussure", "Eau", 45, "water"), M("Hydrocanon", "Eau", 70, "water"), M("Charge", "Normal", 45, "hit"), M("Déluge", "Eau", 90, "water")] },
  joyaurine: { name: "Joyaurine", type: 'Psy', base: { pv: 58, atk: 68, def: 55, vit: 71 }, moves: [M("Vision", "Psy", 45, "psy"), M("Onde mentale", "Psy", 70, "psy"), M("Brise", "Air", 45, "wind"), M("Éclipse", "Psy", 90, "psy")] },
  costardin: { name: "Costardin", type: 'Normal', base: { pv: 60, atk: 75, def: 59, vit: 58 }, moves: [M("Charge", "Normal", 45, "hit"), M("Plaquage", "Normal", 70, "hit"), M("Coup d'acier", "Métal", 45, "hit"), M("Méga-impact", "Normal", 90, "hit")] },
  antennox: { name: "Antennox", type: 'Électrik', base: { pv: 66, atk: 70, def: 61, vit: 56 }, moves: [M("Étincelle", "Électrik", 45, "bolt"), M("Arc électrique", "Électrik", 70, "bolt"), M("Coup d'acier", "Métal", 45, "hit"), M("Foudre noire", "Électrik", 90, "bolt")] },
  casquador: { name: "Casquador", type: 'Métal', base: { pv: 75, atk: 65, def: 55, vit: 57 }, moves: [M("Coup d'acier", "Métal", 45, "hit"), M("Engrenage", "Métal", 70, "hit"), M("Charge", "Normal", 45, "hit"), M("Forge titane", "Métal", 90, "hit")] },
  baffleon: { name: "Baffléon", type: 'Air', base: { pv: 61, atk: 68, def: 60, vit: 63 }, moves: [M("Brise", "Air", 45, "wind"), M("Lame d'air", "Air", 70, "wind"), M("Charge", "Normal", 45, "hit"), M("Tempête", "Air", 90, "wind")] },
  feuillotte: { name: "Feuillotte", type: 'Plante', base: { pv: 40, atk: 54, def: 51, vit: 55 }, moves: [M("Graines", "Plante", 40, "leaf"), M("Lianes", "Plante", 65, "leaf"), M("Charge", "Normal", 45, "hit"), M("Jungle", "Plante", 85, "leaf")] },
  automnal: { name: "Automnal", type: 'Plante', base: { pv: 50, atk: 59, def: 71, vit: 72 }, moves: [M("Graines", "Plante", 45, "leaf"), M("Lianes", "Plante", 70, "leaf"), M("Charge", "Normal", 45, "hit"), M("Jungle", "Plante", 90, "leaf")] },
  peniflot: { name: "Péniflot", type: 'Eau', base: { pv: 56, atk: 45, def: 55, vit: 45 }, moves: [M("Éclaboussure", "Eau", 40, "water"), M("Hydrocanon", "Eau", 65, "water"), M("Charge", "Normal", 45, "hit"), M("Déluge", "Eau", 85, "water")] },
  peniroc: { name: "Péniroc", type: 'Eau', base: { pv: 58, atk: 63, def: 64, vit: 67 }, moves: [M("Éclaboussure", "Eau", 45, "water"), M("Hydrocanon", "Eau", 70, "water"), M("Charge", "Normal", 45, "hit"), M("Déluge", "Eau", 90, "water")] },
  pixelou: { name: "Pixelou", type: 'Électrik', base: { pv: 44, atk: 59, def: 54, vit: 43 }, moves: [M("Étincelle", "Électrik", 40, "bolt"), M("Arc électrique", "Électrik", 65, "bolt"), M("Coup d'acier", "Métal", 45, "hit"), M("Foudre noire", "Électrik", 85, "bolt")] },
  pixelord: { name: "Pixelord", type: 'Électrik', base: { pv: 58, atk: 63, def: 63, vit: 69 }, moves: [M("Étincelle", "Électrik", 45, "bolt"), M("Arc électrique", "Électrik", 70, "bolt"), M("Coup d'acier", "Métal", 45, "hit"), M("Foudre noire", "Électrik", 90, "bolt")] },
  tuilou: { name: "Tuilou", type: 'Métal', base: { pv: 49, atk: 50, def: 57, vit: 45 }, moves: [M("Coup d'acier", "Métal", 40, "hit"), M("Engrenage", "Métal", 65, "hit"), M("Charge", "Normal", 45, "hit"), M("Forge titane", "Métal", 85, "hit")] },
  tuilarmure: { name: "Tuilarmure", type: 'Métal', base: { pv: 54, atk: 60, def: 66, vit: 72 }, moves: [M("Coup d'acier", "Métal", 45, "hit"), M("Engrenage", "Métal", 70, "hit"), M("Charge", "Normal", 45, "hit"), M("Forge titane", "Métal", 90, "hit")] },
  aigrette: { name: "Aigrette", type: 'Air', base: { pv: 52, atk: 45, def: 45, vit: 57 }, moves: [M("Brise", "Air", 40, "wind"), M("Lame d'air", "Air", 65, "wind"), M("Charge", "Normal", 45, "hit"), M("Tempête", "Air", 85, "wind")] },
});
Object.assign(EVO, {"livrombre": {"to": "grimoral", "lvl": 26}, "lunaris": {"to": "selenya", "lvl": 30}, "valizo": {"to": "globetrot", "lvl": 22}, "skatoon": {"to": "skatron", "lvl": 24}, "carottin": {"to": "potagor", "lvl": 22}, "fournaille": {"to": "hautfourno", "lvl": 26}, "bornix": {"to": "fontaneau", "lvl": 24}, "ampoulin": {"to": "lustrion", "lvl": 22}, "pigeonnet": {"to": "zinguard", "lvl": 24}, "ticketon": {"to": "rameon", "lvl": 26}, "mousseline": {"to": "mousserak", "lvl": 22}, "croissou": {"to": "croissaure", "lvl": 24}, "couvertik": {"to": "fourchetor", "lvl": 24}, "stopik": {"to": "arretor", "lvl": 26}, "feutrix": {"to": "signalor", "lvl": 24}, "lavabulle": {"to": "cascabain", "lvl": 24}, "bagouz": {"to": "joyaurine", "lvl": 26}, "cravatix": {"to": "costardin", "lvl": 24}, "fonix": {"to": "antennox", "lvl": 26}, "kaskor": {"to": "casquador", "lvl": 24}, "ecoutix": {"to": "baffleon", "lvl": 26}, "feuillotte": {"to": "automnal", "lvl": 24}, "peniflot": {"to": "peniroc", "lvl": 26}, "pixelou": {"to": "pixelord", "lvl": 24}, "tuilou": {"to": "tuilarmure", "lvl": 26}});
for (const [k, v] of Object.entries({"bird": ["pigeonnet"], "train": ["ticketon"], "bus": ["ticketon"], "toilet": ["mousseline"], "sink": ["mousseline"], "donut": ["croissou"], "cake": ["croissou"], "boat": ["peniflot"], "remote": ["pixelou"], "tv": ["pixelou"], "potted plant": ["aigrette"]})) { const a = (LABELPOOL[k] ||= []); for (const s of v) if (!a.includes(s)) a.push(s) }
// map habitats (append to habitat.js SP_HAB): {"square": ["pigeonnet"], "street": ["pigeonnet", "grafitik"], "monument": ["pigeonnet", "gargouz", "tuilou"], "station": ["ticketon"], "water": ["mousseline", "peniflot"], "culture": ["grafitik"], "food": ["croissou"], "park": ["feuillotte", "aigrette"], "shop": ["pixelou"], "residential": ["tuilou"]}
