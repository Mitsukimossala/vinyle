// PoteDex extra objects: on-device MobileNet v2 (ImageNet) for things COCO-SSD can't see,
// + 7 original Mals. Never maps people/faces (ImageNet has no "person" class; we only
// whitelist the indices below, everything else is ignored).
// Requires global `tf` (lib/tf.min.js already loaded by the game).

const M = (n, t, p, fx) => ({ n, t, p, fx });

// Same format as SPECIES in data.js
export const EXTRA_SPECIES = {
  bagouz:   { name: 'Bagouz',   type: 'Psy',      base: { pv: 50, atk: 62, def: 48, vit: 66 }, moves: [M('Éclat de gemme', 'Psy', 40, 'psy'), M('Anneau hypnotique', 'Psy', 65, 'psy'), M('Coup de chevalière', 'Métal', 45, 'hit'), M('Joyau interdit', 'Psy', 90, 'psy')] },
  pelurin:  { name: 'Pelurin',  type: 'Plante',   base: { pv: 52, atk: 54, def: 44, vit: 60 }, moves: [M('Glissade de peau', 'Normal', 40, 'hit'), M('Zeste piquant', 'Plante', 60, 'leaf'), M('Jus acide', 'Eau', 45, 'water'), M('Verger furieux', 'Plante', 85, 'leaf')] },
  cravatix: { name: 'Cravatix', type: 'Normal',   base: { pv: 56, atk: 58, def: 54, vit: 52 }, moves: [M('Nœud serré', 'Normal', 40, 'hit'), M('Coup de bouton', 'Métal', 45, 'hit'), M('Regard de boss', 'Psy', 55, 'psy'), M('Costume trois-pièces', 'Normal', 85, 'hit')] },
  fonix:    { name: 'Fonix',    type: 'Électrik', base: { pv: 48, atk: 58, def: 44, vit: 70 }, moves: [M('Notif surprise', 'Électrik', 40, 'bolt'), M('Écran flash', 'Psy', 50, 'psy'), M('Recharge rapide', 'Électrik', 65, 'bolt'), M('5G turbo', 'Électrik', 85, 'bolt')] },
  kaskor:   { name: 'Kaskor',   type: 'Métal',    base: { pv: 62, atk: 60, def: 74, vit: 40 }, moves: [M('Coup de visière', 'Métal', 40, 'hit'), M('Plein gaz', 'Feu', 50, 'fire'), M('Coque blindée', 'Métal', 65, 'hit'), M('Crash test', 'Métal', 90, 'hit')] },
  ecoutix:  { name: 'Écoutix',  type: 'Air',      base: { pv: 50, atk: 56, def: 46, vit: 68 }, moves: [M('Onde sonore', 'Air', 40, 'wind'), M('Basses lourdes', 'Air', 65, 'wind'), M('Playlist hypnose', 'Psy', 55, 'psy'), M('Drop final', 'Air', 90, 'wind')] },
  riffzor:  { name: 'Riffzor',  type: 'Électrik', base: { pv: 58, atk: 74, def: 50, vit: 66 }, moves: [M('Accord électrique', 'Électrik', 45, 'bolt'), M('Solo endiablé', 'Électrik', 70, 'bolt'), M('Coup de médiator', 'Normal', 45, 'hit'), M('Larsen ultime', 'Électrik', 95, 'bolt')] },
};

// Rarity of the species when found from its object (riffzor & bagouz are the rare ones)
export const EXTRA_RARE = ['riffzor', 'bagouz'];

// ImageNet class index (0..999, i.e. AFTER dropping TF-Hub's background logit) -> object key
const IDX = {
  // ring / jewellery: ImageNet has no "ring" class, these are the closest
  679: 'bijou', 488: 'bijou', 464: 'bijou',
  // fruit (peels usually still read as the fruit)
  954: 'fruit', 950: 'fruit', 951: 'fruit', 948: 'fruit', 952: 'fruit', 953: 'fruit', 949: 'fruit', 956: 'fruit', 957: 'fruit',
  // ties
  906: 'cravate', 457: 'cravate', 451: 'cravate',
  // phones
  487: 'telephone', 528: 'telephone', 707: 'telephone', 605: 'telephone',
  // helmets
  518: 'casque', 560: 'casque',
  // audio: ImageNet has no "headphones" class; speaker/mic are the closest
  632: 'audio', 650: 'audio',
  // guitars
  546: 'guitare', 402: 'guitare', 420: 'guitare', 714: 'guitare',
};

// object key -> [species, French label for the "OBJET DÉTECTÉ" banner, family for fallback]
export const EXTRA_OBJECTS = {
  bijou:     { sp: 'bagouz',   fr: 'bijou / bague',  fam: 'Psy' },
  fruit:     { sp: 'pelurin',  fr: 'fruit / épluchure', fam: 'Plante' },
  cravate:   { sp: 'cravatix', fr: 'cravate',        fam: 'Normal' },
  telephone: { sp: 'fonix',    fr: 'téléphone',      fam: 'Électrik' },
  casque:    { sp: 'kaskor',   fr: 'casque',         fam: 'Métal' },
  audio:     { sp: 'ecoutix',  fr: 'enceinte / casque audio', fam: 'Air' },
  guitare:   { sp: 'riffzor',  fr: 'guitare',        fam: 'Électrik' },
};

// Per-object minimum confidence (small/ambiguous objects need more)
const MIN = { bijou: .35, audio: .3, fruit: .12, cravate: .25, telephone: .3, casque: .12, guitare: .25 };

let mn, mnP;
export const loadMobileNet = (base = '') => mnP ||= (async () => {
  await tf.ready();
  mn = await tf.loadGraphModel(new URL(base + 'lib/mobilenet/model.json', location.href).href);
  tf.tidy(() => mn.predict(tf.zeros([1, 224, 224, 3])));   // warm-up
  return mn;
})();

// src: <video>, <img> or <canvas>. Returns { key, sp, fr, score } or null.
// Uses a centre square crop (what the player aims at).
export async function classifyExtra(src) {
  if (!mn) await loadMobileNet();
  const probs = tf.tidy(() => {
    let t = tf.browser.fromPixels(src);
    const [h, w] = t.shape, s = Math.min(h, w);
    t = t.slice([Math.floor((h - s) / 2), Math.floor((w - s) / 2), 0], [s, s, 3]);
    t = tf.image.resizeBilinear(t, [224, 224]).toFloat().div(255).expandDims(0); // TF-Hub v2 expects [0,1]
    let out = mn.predict(t);
    out = out.slice([0, 1], [-1, 1000]);             // drop background logit
    return tf.softmax(out).squeeze();
  });
  const p = await probs.data(); probs.dispose();
  // sum probabilities per object key (e.g. banana + orange both count as "fruit")
  const agg = {};
  for (const i in IDX) agg[IDX[i]] = (agg[IDX[i]] || 0) + p[i];
  let best = null;
  for (const k in agg) if (agg[k] >= MIN[k] && (!best || agg[k] > best.score)) best = { key: k, score: agg[k] };
  return best ? { ...best, ...EXTRA_OBJECTS[best.key] } : null;
}

// Pick the Mal for a detected extra object (same spirit as fromObject in data.js)
export function fromExtra(key, POOL) {
  const o = EXTRA_OBJECTS[key]; if (!o) return null;
  const r = Math.random();
  if (r < 0.002) return 'obsidra';
  if (r < 0.007) return 'aurifex';
  const own = EXTRA_RARE.includes(o.sp) ? .75 : .85;            // rare ones a bit less often
  if (Math.random() < own || !POOL?.[o.fam]) return o.sp;
  const p = POOL[o.fam]; return p[Math.floor(Math.random() * p.length)];
}
