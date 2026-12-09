// PoteDex · Habitats (pure module, no DOM). Used by map.js.
// Real geometry from OpenStreetMap (Overpass), fixed tiles so every phone gets the same data,
// a cell index (~150 m cells, same grid as the server heat), strict species -> habitat rules,
// and wander routes that stay INSIDE the habitat (water Mals follow the river/canal line, park Mals stay in the park…).

export const CLAT = 0.00135, CLNG = 0.002;           // ~150 m cells (same as heat.sql)
export const TILE = 0.02;                              // Overpass tiles (~2.2 × 1.5 km), fixed grid
const M = 111320;
export const dist = (a, b, c, d) => { const r = Math.PI / 180, x = (d - b) * r * Math.cos((a + c) / 2 * r), y = (c - a) * r; return Math.sqrt(x * x + y * y) * 6371000 };
export const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) } return h >>> 0 };
export const rnd = seed => { let x = hash(seed) || 1; return () => { x ^= x << 13; x >>>= 0; x ^= x >> 17; x ^= x << 5; x >>>= 0; return x / 4294967296 } };
export const cellKey = (lat, lng) => `${Math.floor(lat / CLAT)}:${Math.floor(lng / CLNG)}`;

// ---------- habitats ----------
// p = chance per slot in a quiet (not hot) cell; r = wander radius (m) around point features
export const HABITATS = {
  water:       { i: '💧', fr: 'Au bord de l\'eau', p: .6, r: 30 },
  park:        { i: '🌳', fr: 'Parc', p: .6, r: 0 },
  square:      { i: '⛲', fr: 'Square', p: .5, r: 40 },
  tree:        { i: '🌲', fr: 'Dans les arbres', p: .3, r: 60 },
  residential: { i: '🏘️', fr: 'Rue du quartier', p: .3, r: 0 },
  station:     { i: '🚉', fr: 'Gare', p: .55, r: 70 },
  industrial:  { i: '🏭', fr: 'Zone industrielle', p: .4, r: 0 },
  food:        { i: '🥐', fr: 'Boulangerie, resto', p: .4, r: 25 },
  shop:        { i: '🛍️', fr: 'Boutiques', p: .25, r: 20 },
  culture:     { i: '📚', fr: 'Lieu calme', p: .35, r: 40 },
  monument:    { i: '🏛️', fr: 'Monument', p: .45, r: 40 },
  street:      { i: '', fr: 'Dans le quartier', p: 0, r: 60 },
};
// Strict: Eau only at water, Plante only in green, Feu only near food, Électrik/Métal only stations/industrial(/monuments for Métal).
// Pets / land animals: parks, squares, residential streets. Flyers: trees, parks, squares, rooftops of monuments, open sky over streets.
export const SP_HAB = {
  water: ['goutto', 'canetto', 'lavabulle', 'bornix', 'mousseline', 'peniflot'],
  park: ['feuillon', 'pommelin', 'carottin', 'pelurin', 'ronceau', 'mistigri', 'chaisou', 'skatoon', 'plumea', 'nuagelle', 'lunaris', 'feuillotte', 'aigrette'],
  square: ['mistigri', 'chaisou', 'skatoon', 'plumea', 'parapluche', 'sacado', 'ecoutix', 'pigeonnet'],
  tree: ['plumea', 'horlogeon', 'parapluche', 'lunaris', 'nuagelle'],
  residential: ['mistigri', 'chaisou', 'skatoon', 'sacado', 'cravatix', 'parapluche', 'nuagelle', 'tuilou'],
  station: ['voltik', 'prisette', 'fonix', 'riffzor', 'ferrox', 'kaskor', 'feutrix', 'stopik', 'valizo', 'sacado', 'ticketon'],
  industrial: ['ferrox', 'kaskor', 'pavor', 'roulix', 'ampoulin', 'voltik', 'stopik', 'couvertik'],
  food: ['braziou', 'fournaille', 'croustif', 'lampyre', 'croissou'],
  shop: ['sacado', 'cravatix', 'bagouz', 'ecoutix', 'valizo', 'pixelou'],
  culture: ['livrombre', 'horlogeon', 'lunaris', 'mistigri', 'ecoutix', 'grafitik'],
  monument: ['pavor', 'horlogeon', 'ferrox', 'lunaris', 'plumea', 'pigeonnet', 'gargouz', 'tuilou'],
  street: ['sacado', 'cravatix', 'skatoon', 'nuagelle', 'parapluche', 'chaisou', 'mistigri', 'pigeonnet', 'grafitik'],
};
export const FLYERS = new Set(['pigeonnet', 'aigrette', 'zinguard', 'plumea', 'horlogeon', 'parapluche', 'lunaris', 'nuagelle']);
export const LEGENDS = ['aurifex', 'obsidra', 'horodor'];

export function kindOf(t, type) {
  if (t.waterway && /^(river|canal|stream|riverbank)$/.test(t.waterway) || t.natural === 'water' || t.water || t.amenity === 'fountain') return 'water';
  if (t.natural === 'tree' || t.natural === 'tree_row') return 'tree';
  if (t.place === 'square' || t.highway === 'pedestrian' || /^square\b/i.test(t.name || '') || t.leisure === 'playground') return 'square';
  if (/^(park|garden|nature_reserve|common)$/.test(t.leisure || '') || /^(grass|forest|recreation_ground|village_green|meadow|allotments|cemetery)$/.test(t.landuse || '') || /^(wood|scrub|grassland)$/.test(t.natural || '')) return 'park';
  if (/^(station|halt|tram_stop|platform)$/.test(t.railway || '') || t.public_transport === 'station') return 'station';
  if (/^(industrial|railway)$/.test(t.landuse || '') || t.railway === 'rail') return 'industrial';
  if (/^(restaurant|fast_food|cafe)$/.test(t.amenity || '') || /^(bakery|pastry|butcher)$/.test(t.shop || '')) return 'food';
  if (t.historic || /^(attraction|artwork)$/.test(t.tourism || '')) return 'monument';
  if (/^(library|place_of_worship|townhall|theatre|cinema|arts_centre)$/.test(t.amenity || '') || t.tourism === 'museum') return 'culture';
  if (/^(residential|living_street)$/.test(t.highway || '')) return 'residential';
  if (t.shop) return 'shop';
  return null;
}

export function overpassQuery(ti, tj) {
  const s = ti * TILE, w = tj * TILE, n = s + TILE, e = w + TILE;
  return `[out:json][timeout:25][bbox:${s.toFixed(3)},${w.toFixed(3)},${n.toFixed(3)},${e.toFixed(3)}];(` +
    `way[waterway~"^(river|canal|stream|riverbank)$"];way[natural=water];rel[natural=water];node[amenity=fountain];` +
    `way[leisure~"^(park|garden|playground|nature_reserve)$"];rel[leisure=park];way[landuse~"^(grass|forest|recreation_ground|village_green|meadow|cemetery|industrial|railway)$"];way[natural~"^(wood|scrub)$"];` +
    `node[natural=tree];way[natural=tree_row];way[highway~"^(residential|living_street|pedestrian)$"];nwr[place=square];` +
    `node[railway~"^(station|halt|tram_stop)$"];way[railway=platform];way[railway=rail];` +
    `node[amenity~"^(restaurant|fast_food|cafe|library|place_of_worship|townhall|theatre|cinema|arts_centre)$"];node[shop];` +
    `node[historic];node[tourism~"^(attraction|artwork|museum)$"];` +
    `);out geom qt 4000;`;
}

// Overpass JSON -> compact features: {k, g:'p'|'l'|'a', c:[[lat,lng]...], n}
export function parseOverpass(j) {
  const out = [], seenTree = new Set();
  const push = (t, g, c, id) => {
    const k = kindOf(t || {}); if (!k || !c.length) return;
    if (k === 'tree' && g === 'p') { const q = `${Math.round(c[0][0] / .0004)}:${Math.round(c[0][1] / .0006)}`; if (seenTree.has(q)) return; seenTree.add(q) } // thin street trees (~45 m)
    if (k === 'shop' && hash(String(id)) % 2) return; // keep shops sparse
    if (k === 'street') return;
    out.push({ id: String(id), k, g, c: c.map(p => [+p[0].toFixed(5), +p[1].toFixed(5)]), n: t?.name || '' });
  };
  for (const e of j.elements || []) {
    const t = e.tags || {};
    if (e.type === 'node') push(t, 'p', [[e.lat, e.lon]], 'n' + e.id);
    else if (e.type === 'way' && e.geometry) {
      const c = e.geometry.filter(Boolean).map(p => [p.lat, p.lon]);
      const closed = c.length > 3 && c[0][0] === c[c.length - 1][0] && c[0][1] === c[c.length - 1][1];
      const lineish = t.waterway || t.highway || t.natural === 'tree_row' || t.railway === 'rail';
      push(t, closed && !lineish ? 'a' : 'l', c, 'w' + e.id);
    } else if (e.type === 'relation' && e.members) {
      for (const m of e.members) if (m.role === 'outer' && m.geometry) {
        const c = m.geometry.filter(Boolean).map(p => [p.lat, p.lon]);
        const closed = c.length > 3 && c[0][0] === c[c.length - 1][0] && c[0][1] === c[c.length - 1][1];
        push(t, closed ? 'a' : 'l', c, 'r' + e.id + ':' + m.ref);   // open outer pieces (e.g. river banks) act as lines
      }
    }
  }
  return out;
}

// ---------- geometry ----------
export function inPoly(lat, lng, c) {
  let ins = false;
  for (let i = 0, j = c.length - 1; i < c.length; j = i++) {
    const [yi, xi] = c[i], [yj, xj] = c[j];
    if ((yi > lat) !== (yj > lat) && lng < (xj - xi) * (lat - yi) / (yj - yi) + xi) ins = !ins;
  }
  return ins;
}
function densify(c, step = 25) {
  const o = [c[0]];
  for (let i = 1; i < c.length; i++) {
    const [a, b] = c[i - 1], [x, y] = c[i], d = dist(a, b, x, y), n = Math.max(1, Math.ceil(d / step));
    for (let k = 1; k <= n; k++) o.push([a + (x - a) * k / n, b + (y - b) * k / n]);
  }
  return o;
}

// Index: cell -> [{f, pts}] (points of feature f lying in that cell). Built once per tile set.
export function buildIndex(features) {
  const idx = new Map();
  const add = (cell, f, p) => { let l = idx.get(cell); if (!l) idx.set(cell, l = []); let e = l.find(x => x.f === f); if (!e) l.push(e = { f, pts: [] }); if (e.pts.length < 12) e.pts.push(p) };
  for (const f of features) {
    if (f.g === 'p') { add(cellKey(...f.c[0]), f, f.c[0]); continue }
    if (f.g === 'l') { f.d = densify(f.c); for (const p of f.d) add(cellKey(...p), f, p); continue }
    // area: border points + an interior grid (~40 m) so big parks/lakes cover all their cells
    f.d = densify(f.c, 40); for (const p of f.d) add(cellKey(...p), f, p);
    let s = 90, w = 180, n = -90, e = -180; for (const [a, b] of f.c) { s = Math.min(s, a); n = Math.max(n, a); w = Math.min(w, b); e = Math.max(e, b) }
    const dl = 40 / M, dg = 40 / (M * Math.cos(s * Math.PI / 180));
    if ((n - s) / dl * (e - w) / dg > 40000) continue; // huge areas: border points only
    for (let a = s + dl / 2; a < n; a += dl) for (let b = w + dg / 2; b < e; b += dg) if (inPoly(a, b, f.c)) add(cellKey(a, b), f, [a, b]);
  }
  return idx;
}

// ---------- wander routes that stay in the habitat ----------
// Returns a closed list of waypoints; position = walk along it at speed v (m/s).
export function makeRoute(f, anchor, R, flyer) {
  const off = (p, m) => { const a = R() * 6.283, r = Math.sqrt(R()) * m; return [p[0] + Math.cos(a) * r / M, p[1] + Math.sin(a) * r / (M * Math.cos(p[0] * Math.PI / 180))] };
  const loop = pts => pts.length > 1 ? [...pts, pts[0]] : [pts[0], off(pts[0], 8), pts[0]];
  if (flyer || f.g === 'p') {
    const r = Math.max(flyer ? 50 : 10, HABITATS[f.k]?.r || 30);
    return loop([anchor, ...Array.from({ length: 5 }, () => off(anchor, r))]);
  }
  if (f.g === 'l') {
    // follow the line (river, canal, street, tree row): a ~300 m stretch, there and back
    const d = f.d; let ia = 0, bd = 1e9; for (let i = 0; i < d.length; i++) { const x = dist(anchor[0], anchor[1], d[i][0], d[i][1]); if (x < bd) { bd = x; ia = i } }
    const span = 4 + Math.floor(R() * 4), a = Math.max(0, ia - span), b = Math.min(d.length - 1, ia + span);
    const st = d.slice(a, b + 1); return st.length > 1 ? [...st, ...st.slice(0, -1).reverse()] : loop([d[ia]]);
  }
  // area: waypoints inside the polygon, each leg's midpoint inside too
  const pts = [anchor];
  for (let k = 0; k < 40 && pts.length < 6; k++) {
    const q = off(anchor, 110), last = pts[pts.length - 1], mid = [(q[0] + last[0]) / 2, (q[1] + last[1]) / 2];
    if (inPoly(q[0], q[1], f.c) && inPoly(mid[0], mid[1], f.c)) pts.push(q);
  }
  const back = [(pts[0][0] + pts[pts.length - 1][0]) / 2, (pts[0][1] + pts[pts.length - 1][1]) / 2];
  if (pts.length > 2 && !inPoly(back[0], back[1], f.c)) pts.push(...pts.slice(1, -1).reverse()); // retrace instead of cutting across
  return loop(pts);
}
export function routeLen(rt) { let L = 0; for (let i = 1; i < rt.length; i++) L += dist(rt[i - 1][0], rt[i - 1][1], rt[i][0], rt[i][1]); return L }
export function along(rt, L, s) {
  if (L < 1) return rt[0];
  s = ((s % L) + L) % L;
  for (let i = 1; i < rt.length; i++) {
    const d = dist(rt[i - 1][0], rt[i - 1][1], rt[i][0], rt[i][1]);
    if (s <= d) { const k = d ? s / d : 0; return [rt[i - 1][0] + (rt[i][0] - rt[i - 1][0]) * k, rt[i - 1][1] + (rt[i][1] - rt[i - 1][1]) * k] }
    s -= d;
  }
  return rt[rt.length - 1];
}
