import * as HB from './habits.js';
// PoteDex · PoteCoins, Boutique, objets, Centres Pote (serveur : pd_wallet / pd_shop_buy / pd_item_use / pd_daily_claim / pd_center_heal)
const ITEMS = [
  { id: 'orb', n: 'PoteOrbe', i: '<img src="img/poteorb.webp" style="width:30px">', p: 20, d: 'Pour capturer un Mal.' },
  { id: 'super_orb', n: 'Super Orbe', i: '🔵', p: 60, d: '+15 % de chance de capture.' },
  { id: 'hyper_orb', n: 'Hyper Orbe', i: '🟣', p: 120, d: '+30 % de chance de capture.' },
  { id: 'potion', n: 'Potion', i: '🧪', p: 30, d: 'Soigne 50 % en raid.' },
  { id: 'revive', n: 'Rappel', i: '💫', p: 80, d: 'Relève ton Mal K.O. en raid, PV au max.' },
  { id: 'lure', n: 'Leurre', i: '🌸', p: 100, d: '30 min : les Mals trouvés sont plus rares.' },
];
let stops = [], C, W = null, orbType = 'orb', centers = [], centersAt = null;
const $ = s => document.querySelector(s);

export function initShop(ctx) {
  C = ctx; window.SHOP = api; window.openShop = openShop; window.pickOrb = pickOrb;
  load(); setInterval(() => { if (!document.hidden) load() }, 60000);
  window.HABITS = HB; setInterval(() => { const p = window.MAP?.position?.(); if (p) HB.record(p) }, 20000);
  setInterval(loadCenters, 15000); setTimeout(loadCenters, 2500); addEventListener('pd:map-open', loadCenters);
  return api;
}
async function load() { try { W = await C.rpc('pd_wallet', { p_key: C.key() }); pill() } catch { } }
function pill() {
  let e = $('#coinpill'); const hud = $('#hud .row');
  if (!hud) return;
  if (!e || !hud.contains(e)) { e = document.createElement('span'); e.id = 'coinpill'; e.className = 'pill'; e.style.cursor = 'pointer'; e.onclick = openShop; hud.prepend(e) }
  e.textContent = '🪙 ' + (W ? W.coins : '…');
}
const lureOn = () => W?.lure_until && new Date(W.lure_until) > new Date();
const mins = t => Math.max(0, Math.ceil((new Date(t) - Date.now()) / 60000));

const near = (a, b) => { const R = 6371000, r = x => x * Math.PI / 180, dLa = r(b.lat - a.lat), dLn = r(b.lng - a.lng); const h = Math.sin(dLa / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLn / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)) };
const FS = 'pd.freescan', fsList = () => { try { return JSON.parse(localStorage.getItem(FS) || '[]').filter(t => Date.now() - t < 3600e3) } catch { return [] } };
const api = {
  storyStop() { const p = window.MAP?.position?.(); if (!p || !stops.length) return null; const s = stops.slice().sort((a, b) => (near(p, a) - HB.habitScore(a) * 300) - (near(p, b) - HB.habitScore(b) * 300))[0]; return { lat: s.lat, lng: s.lng, name: 'PoteStop ' + s.name } },
  nearStop() { if (window.PD_ANY?.()) return true; const p = window.MAP?.position?.(); return !!p && stops.some(s => near(p, s) <= 45) },
  freeScansLeft: () => 3 - fsList().length,
  useFreeScan() { const l = fsList(); l.push(Date.now()); localStorage.setItem(FS, JSON.stringify(l)) },
  refresh: load, pill,
  lureActive: lureOn,
  // called right before the catch roll: consumes the chosen special orb on the server, returns the bonus
  async orbBonus() {
    if (orbType === 'orb') return 0;
    const t = orbType; orbType = 'orb'; orbChip();
    try { W = await C.rpc('pd_item_use', { p_key: C.key(), p_item: t }); pill(); return t === 'hyper_orb' ? .3 : .15 } catch (e) { C.toast(C.esc(e.message)); return 0 }
  },
  orbChip,
  async claimDaily() { try { W = await C.rpc('pd_daily_claim', { p_key: C.key() }); pill(); C.toast('🪙 +50 PoteCoins pour tes défis du jour !') } catch { } },
};

// ---------- orb picker during an encounter ----------
function orbChip() {
  let e = $('#orbpick');
  if (!document.querySelector('.encounter-on') && !window.__encOn) { e?.remove(); return }
  if (!e) { e = document.createElement('div'); e.id = 'orbpick'; e.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:calc(200px + env(safe-area-inset-bottom));z-index:7;display:flex;gap:6px'; document.body.append(e) }
  const b = (id, label, n) => `<button onclick="pickOrb('${id}')" style="font:700 12px Manrope,system-ui;padding:6px 10px;border-radius:999px;border:1px solid ${orbType === id ? '#f6e27a' : '#d4af3755'};background:${orbType === id ? '#d4af37' : '#0b0b0dcc'};color:${orbType === id ? '#111' : '#f6e27a'}" ${n < 1 && id !== 'orb' ? 'disabled style="opacity:.4"' : ''}>${label} ${id === 'orb' ? '' : n}</button>`;
  e.innerHTML = b('orb', 'Normale', 0) + b('super_orb', '🔵 Super', W?.super_orbs || 0) + b('hyper_orb', '🟣 Hyper', W?.hyper_orbs || 0);
}
function pickOrb(id) { if (id !== 'orb' && !(W?.[id] > 0)) return C.toast('Achète-en à la Boutique 🪙'); orbType = id; orbChip() }

// ---------- boutique ----------
async function openShop() {
  await load();
  const w = W || {}, has = { orb: w.orbs, potion: w.potions, super_orb: w.super_orbs, hyper_orb: w.hyper_orbs, revive: w.revives, lure: w.lures };
  const free = !w.free_heal_at || Date.now() - new Date(w.free_heal_at) > 4 * 3600e3;
  C.sheet(`<div class="sh-h"><div><div class="k">Boutique</div><h2>🪙 ${w.coins ?? '…'} PoteCoins</h2></div><button class="x" onclick="closeSheet()">✕</button></div>
  <div class="pn" style="font-size:12px;color:var(--mut)">Gagne des PoteCoins en capturant, en combattant, en faisant évoluer tes Mals et avec les 3 défis du jour (+50).</div>
  ${lureOn() ? `<div class="pn" style="border-color:#f6e27a">🌸 Leurre actif encore ${mins(new Date(w.lure_until))} min</div>` : ''}
  ${ITEMS.map(it => `<div class="pn"><div class="row" style="gap:10px;align-items:center"><span style="font-size:26px;width:34px;text-align:center">${it.i}</span>
    <span style="flex:1"><b>${it.n}</b> <small style="color:var(--mut)">· tu en as ${has[it.id] ?? 0}</small><br><small style="color:var(--mut)">${it.d}</small></span>
    <button class="btn" style="width:auto;padding:8px 12px" onclick="SHOP.buy('${it.id}')" ${(w.coins ?? 0) < it.p ? 'disabled' : ''}>${it.p} 🪙</button></div>
    ${it.id === 'lure' && w.lures > 0 ? `<button class="btn ghost" style="margin-top:8px" onclick="SHOP.use('lure')">Activer un Leurre (30 min)</button>` : ''}
    ${it.id === 'revive' && w.revives > 0 ? `<small style="color:var(--mut)">S'utilise pendant un raid, depuis ici :</small> <button class="btn ghost" style="margin-top:6px" onclick="SHOP.use('revive')">Utiliser un Rappel</button>` : ''}</div>`).join('')}
  <div class="pn"><div class="lb">🏥 Soins</div><div style="font-size:13px;margin:4px 0 8px">Va dans un <b>Centre Pote</b> (pharmacie, bibliothèque, parc… sur la Carte) pour des soins complets : potions remises à 5, un Rappel, PV de raid au max.</div>
  <button class="btn ghost" onclick="SHOP.heal('')" ${free ? '' : 'disabled'}>${free ? 'Soin gratuit : +1 potion' : `Soin gratuit dans ${mins(new Date(w.free_heal_at).getTime() + 4 * 3600e3)} min`}</button></div>`);
}
api.buy = async id => { try { W = await C.rpc('pd_shop_buy', { p_key: C.key(), p_item: id, p_qty: 1 }); await C.refresh?.(); C.toast('Acheté ✓'); openShop() } catch (e) { C.toast(C.esc(e.message)) } };
api.use = async id => { try { W = await C.rpc('pd_item_use', { p_key: C.key(), p_item: id }); C.toast(id === 'lure' ? '🌸 Leurre activé pour 30 min !' : '💫 Ton Mal est relevé !'); openShop() } catch (e) { C.toast(C.esc(e.message)) } };
api.heal = async center => {
  try { W = await C.rpc('pd_center_heal', { p_key: C.key(), p_center: center }); await C.refresh?.(); pill(); C.toast(center ? '🏥 Tes Mals sont en pleine forme !' : '🧪 +1 potion'); if (!center) openShop() } catch (e) { C.toast(C.esc(e.message)) }
};

// ---------- Centres Pote on the map (OSM: pharmacies, bibliothèques, parcs, mairies) ----------
const KIND = { pharmacy: 'Pharmacie', library: 'Bibliothèque', park: 'Parc', townhall: 'Mairie', community_centre: 'Maison de quartier' };
let loading = false;
const CK = 'pd.osmstops';
function build(els, p) {
  const all = els.map(e => ({ id: e.type[0] + e.id, lat: e.lat ?? e.center?.lat, lng: e.lon ?? e.center?.lon, t: e.tags || {} })).filter(e => e.lat);
  const isC = e => /^(pharmacy|library|townhall|community_centre)$/.test(e.t.amenity || '') || e.t.leisure === 'park';
  stops = []; for (const e of all.filter(e => !isC(e))) if (!stops.some(s => near(s, e) < 60)) stops.push({ id: e.id, lat: e.lat, lng: e.lng, name: e.t.name || SK(e.t) });
  for (const h of [...HB.places(6), ...HB.routeCells()]) if (!stops.some(s => near(s, h) < 120)) stops.push({ id: 'h' + h.cell, lat: h.lat, lng: h.lng, name: 'Ton coin habituel', habit: true });
  // always some stops: a ring of fixed spots on a ~250 m grid around you
  if (stops.length < 6) { const g = .0022; const i0 = Math.round(p.lat / g), j0 = Math.round(p.lng / g); for (let di = -2; di <= 2; di++) for (let dj = -2; dj <= 2; dj++) { const q = { lat: (i0 + di) * g, lng: (j0 + dj) * g }; if (!stops.some(s => near(s, q) < 120)) stops.push({ id: `g${i0 + di}:${j0 + dj}`, ...q, name: 'PoteStop du quartier' }) } }
  stops.forEach(s => s.sc = HB.habitScore(s) * 400 - near(p, s)); stops.sort((a, b) => b.sc - a.sc); stops = stops.slice(0, 80);
  centers = all.filter(isC).map(e => ({ id: e.id, lat: e.lat, lng: e.lng, kind: e.t.amenity || e.t.leisure, name: e.t.name })).slice(0, 40);
  paint();
}
async function loadCenters() {
  const p = window.MAP?.position?.(); if (!p || loading) return;
  if (centersAt && Math.hypot(p.lat - centersAt.lat, (p.lng - centersAt.lng) * .66) < .004 && stops.length) return paint(); // ~400 m
  const key = `${Math.round(p.lat * 250)}:${Math.round(p.lng * 250)}`;
  try { const c = JSON.parse(localStorage.getItem(CK) || 'null'); if (c && c.k === key && Date.now() - c.t < 3 * 864e5) { centersAt = { lat: p.lat, lng: p.lng }; return build(c.e, p) } } catch { }
  if (!stops.length) build([], p); // instant fallback while OSM loads
  loading = true;
  const R = 1000, q = `[out:json][timeout:15];(node(around:${R},${p.lat},${p.lng})[amenity~"^(pharmacy|library|townhall|community_centre|fountain)$"];way(around:${R},${p.lat},${p.lng})[leisure=park][name];node(around:${R},${p.lat},${p.lng})[historic~"^(memorial|monument|statue)$"];node(around:${R},${p.lat},${p.lng})[tourism~"^(artwork|attraction|viewpoint)$"];nwr(around:${R},${p.lat},${p.lng})[amenity=place_of_worship][name];nwr(around:${R},${p.lat},${p.lng})[railway=station][name];node(around:${R},${p.lat},${p.lng})[shop~"^(bakery|books|music|games|comic|toys)$"][name];);out center 200;`;
  try {
    for (const u of ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter']) {
      for (const m of ['POST', 'GET']) {
        try {
          const ac = new AbortController(), tm = setTimeout(() => ac.abort(), 14000);
          const r = m === 'POST' ? await fetch(u, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, signal: ac.signal })
            : await fetch(u + '?data=' + encodeURIComponent(q), { signal: ac.signal });
          clearTimeout(tm); if (!r.ok) continue;
          const j = await r.json(); if (!j.elements) continue;
          const e = j.elements.map(x => ({ type: x.type, id: x.id, lat: x.lat, lon: x.lon, center: x.center, tags: x.tags }));
          try { localStorage.setItem(CK, JSON.stringify({ k: key, t: Date.now(), e })) } catch { }
          centersAt = { lat: p.lat, lng: p.lng }; build(e, p); return;
        } catch { }
      }
    }
  } finally { loading = false }
}
const SK = t => t.historic ? 'Monument' : t.tourism === 'artwork' ? 'Œuvre d\'art' : t.amenity === 'fountain' ? 'Fontaine' : t.amenity === 'place_of_worship' ? 'Lieu de culte' : t.railway ? 'Gare' : t.shop ? 'Boutique' : 'Point d\'intérêt';
function paint() {
  if (!window.MAP?.addLayer) return;
  window.MAP.addLayer('stops', stops.map(s => ({ lat: s.lat, lng: s.lng, icon: '🔷', sub: 'PoteStop · récompenses + scan sans limite', title: s.name, cta: 'Faire tourner', radius: 40, onClick: () => spin(s) })));
  window.MAP.addLayer('centres', centers.map(c => ({ lat: c.lat, lng: c.lng, icon: '🏥', sub: 'Centre Pote · ' + (KIND[c.kind] || 'Lieu'), title: c.name || KIND[c.kind] || 'Centre Pote', cta: 'Soigner mes Mals', radius: 80, onClick: () => api.heal(c.id) })));
}

async function spin(s) {
  try {
    const r = await C.rpc('pd_stop_spin', { p_key: C.key(), p_stop: s.id }); W = r.wallet || W; await C.refresh?.(); pill();
    const g = r.gain || {}; C.toast(`🔷 ${C.esc(s.name)} : +${g.orbs || 0} PoteOrbs${g.potions ? ` · +${g.potions} potion` : ''} · +${g.coins || 0} 🪙`);
  } catch (e) { C.toast(C.esc(e.message)) }
}
