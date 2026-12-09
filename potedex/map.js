// PoteDex · Carte (full-screen map + AR minimap). Self-contained ES module.
// import { initMap } from './map.js'; const MAP = initMap({ rpc, key:()=>KEY, me:()=>ME, toast, esc, encounter, SPECIES, TYPES, RARITY, img, EVO });
// Call MAP.onMain() at the end of screenMain(). Story hook: MAP.addLayer(id, items) / MAP.clearLayer(id).
// Privacy: never shows "énergie du lieu" spots. Friends only (pd_map_friends: mutual friends, opt-in, ~200 m, 1 h).

const LEAF = 'lib/leaflet/';
const TILE = 'https://services.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}';
const TOPT = { maxNativeZoom: 16, maxZoom: 19 };
const ATTR = 'Fond © Esri · © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
const OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
const WIN = 15 * 60 * 1000;           // wild spawns rotate every 15 min
const CATCH_M = 40, SHOW_M = 600, POI_R = 800;

// habitat: kind -> types that live there, spawn chance (%)
const HAB = {
  park: { t: ['Plante', 'Plante', 'Air', 'Normal'], p: 45, i: '🌳', fr: 'Parc' },
  water: { t: ['Eau', 'Eau', 'Air'], p: 55, i: '⛲', fr: 'Fontaine' },
  station: { t: ['Électrik', 'Électrik', 'Métal'], p: 45, i: '🚉', fr: 'Gare' },
  monument: { t: ['Métal', 'Psy', 'Feu'], p: 40, i: '🏛️', fr: 'Monument' },
  culture: { t: ['Psy', 'Psy', 'Normal'], p: 30, i: '📚', fr: 'Lieu calme' },
  shop: { t: ['Normal', 'Feu', 'Électrik'], p: 18, i: '🛍️', fr: 'Boutique' },
  square: { t: ['Normal', 'Air'], p: 30, i: '✦', fr: 'Place' },
  misc: { t: ['Normal', 'Plante'], p: 25, i: '✦', fr: 'Coin calme' },
};

const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) } return h >>> 0 };
const rnd = seed => { let x = hash(seed) || 1; return () => { x ^= x << 13; x >>>= 0; x ^= x >> 17; x ^= x << 5; x >>>= 0; return x / 4294967296 } };
const dist = (a, b, c, d) => { const R = 6371000, r = Math.PI / 180, x = (d - b) * r * Math.cos((a + c) / 2 * r), y = (c - a) * r; return Math.sqrt(x * x + y * y) * R };
const bearing = (a, b, c, d) => { const r = Math.PI / 180, y = Math.sin((d - b) * r) * Math.cos(c * r), x = Math.cos(a * r) * Math.sin(c * r) - Math.sin(a * r) * Math.cos(c * r) * Math.cos((d - b) * r); return (Math.atan2(y, x) / r + 360) % 360 };
const fmtD = m => m < 1000 ? `${Math.round(m / 5) * 5} m` : `${(m / 1000).toFixed(1).replace('.', ',')} km`;
const cellOf = (la, ln) => `${Math.round(la * 4000)}:${Math.round(ln * 2600)}`;
const cellLL = c => { const [a, b] = c.split(':').map(Number); return [a / 4000, b / 2600] };
const around = c => { const [a, b] = c.split(':').map(Number); const o = []; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) o.push(`${a + i}:${b + j}`); return o };

export function initMap(ctx) {
  const { rpc, key, me, toast, esc, SPECIES, TYPES, RARITY, img } = ctx;
  const $ = s => document.querySelector(s);
  let pos = null, geoW = null, map = null, mini = null, layers = {}, pois = [], friends = [], raids = [], share = { map_share: false, ghost: false };
  let target = null, pingT = null, friendsT = null, miniT = null, poiKey = null, story = new Map();

  // ---------- species pools by type (base forms only, no legendaries / raid bosses) ----------
  const evolved = new Set(Object.values(ctx.EVO || {}).map(e => e.to));
  const byType = {};
  for (const [k, s] of Object.entries(SPECIES)) {
    if (s.raid || evolved.has(k) || ['aurifex', 'obsidra'].includes(k) || s.type === 'Or') continue;
    (byType[s.type] ||= []).push(k);
  }

  // ---------- Leaflet (self-hosted) ----------
  let leafP;
  const loadLeaflet = () => leafP ||= new Promise((ok, ko) => {
    if (window.L) return ok();
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = LEAF + 'leaflet.css'; document.head.append(l);
    const s = document.createElement('script'); s.src = LEAF + 'leaflet.js'; s.onload = ok; s.onerror = () => { leafP = null; ko(new Error('carte indisponible')) }; document.head.append(s);
  });

  // ---------- position ----------
  function startGeo() {
    if (geoW !== null || !navigator.geolocation) return;
    if (window.__mapPos) { pos = window.__mapPos; geoW = 0; onPos(); return }
    geoW = navigator.geolocation.watchPosition(p => { pos = { lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy }; onPos() }, () => {}, { enableHighAccuracy: true, maximumAge: 10000 });
  }
  let lastPoiAt = null;
  function onPos() {
    if (!pos) return;
    if (!lastPoiAt || dist(pos.lat, pos.lng, lastPoiAt.lat, lastPoiAt.lng) > 300) { lastPoiAt = { ...pos }; loadPois() }
    draw();
  }

  // ---------- real places (OSM / Overpass), cached 24 h by ~1 km tile ----------
  const kindOf = t => t.leisure === 'park' || t.leisure === 'garden' ? 'park'
    : t.amenity === 'fountain' || t.natural === 'water' || t.waterway ? 'water'
    : t.railway === 'station' || t.public_transport === 'station' || t.railway === 'tram_stop' ? 'station'
    : t.historic || t.tourism === 'attraction' || t.tourism === 'artwork' ? 'monument'
    : ['library', 'place_of_worship', 'townhall', 'theatre', 'cinema', 'arts_centre'].includes(t.amenity) || t.tourism === 'museum' ? 'culture'
    : t.shop ? 'shop' : t.place === 'square' || t.highway === 'pedestrian' ? 'square' : 'misc';
  async function loadPois() {
    const k = `pd.pois.${(pos.lat).toFixed(2)}:${(pos.lng).toFixed(2)}`; poiKey = k;
    try { const c = JSON.parse(localStorage.getItem(k) || 'null'); if (c && Date.now() - c.at < 864e5) { pois = c.p; draw(); return } } catch {}
    const a = `(around:${POI_R},${pos.lat.toFixed(5)},${pos.lng.toFixed(5)})`;
    const q = `[out:json][timeout:15];(nwr["leisure"~"^(park|garden)$"]${a};nwr["amenity"="fountain"]${a};nwr["railway"~"^(station|tram_stop)$"]${a};nwr["historic"]${a};nwr["tourism"~"^(attraction|artwork|museum)$"]${a};nwr["amenity"~"^(library|place_of_worship|townhall|theatre|cinema|arts_centre)$"]${a};nwr["place"="square"]${a};nwr["shop"]${a.replace(POI_R, 350)};);out center 160;`;
    for (const u of OVERPASS) {
      try {
        const ac = new AbortController(); const tm = setTimeout(() => ac.abort(), 12000);
        const r = await fetch(u, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, signal: ac.signal }); clearTimeout(tm);
        const j = await r.json(); if (!j.elements) continue;
        const seen = new Set();
        pois = j.elements.map(e => ({ id: e.type[0] + e.id, lat: e.lat ?? e.center?.lat, lng: e.lon ?? e.center?.lon, name: e.tags?.name || '', kind: kindOf(e.tags || {}) }))
          .filter(p => p.lat && p.lng).filter(p => { const g = `${p.lat.toFixed(4)}:${p.lng.toFixed(4)}`; if (seen.has(g)) return false; seen.add(g); return true });
        // keep shops sparse: at most 1 in 3
        pois = pois.filter(p => p.kind !== 'shop' || hash(p.id) % 3 === 0);
        localStorage.setItem(k, JSON.stringify({ at: Date.now(), p: pois })); draw(); return;
      } catch {}
    }
    // offline fallback: a few seeded "coins calmes" so the map is never empty
    const R = rnd(k); pois = Array.from({ length: 8 }, (_, i) => ({ id: 'f' + i + k, lat: pos.lat + (R() - .5) * .012, lng: pos.lng + (R() - .5) * .018, name: '', kind: 'misc' })); draw();
  }

  // ---------- wild Mals: only at real places, seeded by place + 15-min window (same for everyone) ----------
  function wild() {
    if (!pos) return [];
    const w = Math.floor(Date.now() / WIN), caught = new Set((me()?.catches || []).map(c => c.spawn_id).filter(Boolean)), out = [];
    for (const p of pois) {
      const d0 = dist(pos.lat, pos.lng, p.lat, p.lng); if (d0 > SHOW_M) continue;
      const h = HAB[p.kind] || HAB.misc, R = rnd(p.id + ':' + w);
      if (R() * 100 >= h.p) continue;
      const id = `wild:${p.id}:${w}`; if (caught.has(id)) continue;
      let sp, rarity; const legend = p.kind === 'monument' && R() < .004;
      if (legend) { sp = R() < .5 ? 'aurifex' : 'obsidra'; rarity = 5 }
      else {
        const type = h.t[Math.floor(R() * h.t.length)], L = byType[type] || byType.Normal || Object.keys(SPECIES);
        sp = L[Math.floor(R() * L.length)]; const r = R(); rarity = r < .02 ? 4 : r < .10 ? 3 : r < .35 ? 2 : 1;
      }
      if (!SPECIES[sp]) continue;
      const lat = p.lat + (R() - .5) * .0004, lng = p.lng + (R() - .5) * .0006;
      out.push({ id, sp, rarity, lat, lng, place: p, d: dist(pos.lat, pos.lng, lat, lng), left: Math.ceil(((w + 1) * WIN - Date.now()) / 60000) });
    }
    return out.sort((a, b) => a.d - b.d).slice(0, 14);
  }

  // ---------- server data: raids + friends ----------
  async function pollServer() {
    clearTimeout(friendsT); friendsT = setTimeout(pollServer, 30000);
    if (!pos || document.hidden) return;
    try { friends = await rpc('pd_map_friends', { p_key: key() }) || [] } catch { friends = [] }
    try {
      const r = await rpc('pd_raids_near', { p_key: key(), p_cells: around(cellOf(pos.lat, pos.lng)) });
      raids = (Array.isArray(r) ? r : r?.raids || []).filter(x => ['open', 'fight'].includes(x.state));
    } catch { raids = [] }
    draw();
  }
  async function ping() {
    clearTimeout(pingT); pingT = setTimeout(ping, 30000);
    if (!pos || !share.map_share || share.ghost || document.hidden) return;
    try { await rpc('pd_map_ping', { p_key: key(), p_lat: pos.lat, p_lng: pos.lng }) } catch {}
  }
  async function readShare() { try { share = await rpc('pd_map_set', { p_key: key(), p_share: null, p_ghost: null }) } catch {} }

  // ---------- icons ----------
  const I = (html, size, cls = '') => L.divIcon({ className: 'pdm-ic ' + cls, html, iconSize: [size, size], iconAnchor: [size / 2, size / 2] });
  const meIcon = () => I(`<div class="pdm-me"><span></span><b>${esc((me()?.name || 'Toi').slice(0, 1).toUpperCase())}</b><small>TOI</small></div>`, 46);
  const poiIcon = p => I(`<div class="pdm-poi">${(HAB[p.kind] || HAB.misc).i}</div>`, 22);
  const malIcon = s => I(`<div class="pdm-mal r${s.rarity}"><img src="${img(s.sp)}"></div>`, 52);
  const raidIcon = r => I(`<div class="pdm-raid"><b>⚔</b><small>RAID</small></div>`, 58);
  const friendIcon = f => I(`<div class="pdm-fr"><b>${esc((f.name || '?').slice(0, 1).toUpperCase())}</b><small>${esc(f.name)} · ${f.min < 1 ? 'à l\'instant' : 'il y a ' + f.min + ' min'}</small></div>`, 40);

  // ---------- drawing ----------
  function draw() {
    if (map) drawOn(map, false);
    if (mini) drawOn(mini, true);
  }
  function drawOn(m, small) {
    if (!pos || !window.L) return;
    const g = m._pd ||= { all: L.layerGroup().addTo(m), meM: null, acc: null, line: null };
    g.all.clearLayers();
    if (!small) pois.filter(p => dist(pos.lat, pos.lng, p.lat, p.lng) < 900).forEach(p => L.marker([p.lat, p.lng], { icon: poiIcon(p), interactive: false, keyboard: false }).addTo(g.all));
    for (const f of friends) {
      L.circle([f.lat, f.lng], { radius: 110, color: '#d4af37', weight: 1, opacity: .5, fillColor: '#d4af37', fillOpacity: .08, interactive: false }).addTo(g.all);
      if (!small) L.marker([f.lat, f.lng], { icon: friendIcon(f) }).on('click', () => pick({ k: 'friend', f })).addTo(g.all);
    }
    for (const r of raids) { const [la, ln] = cellLL(r.cell); L.marker([la, ln], { icon: raidIcon(r), zIndexOffset: 500 }).on('click', () => pick({ k: 'raid', r, lat: la, lng: ln })).addTo(g.all) }
    for (const s of wild()) L.marker([s.lat, s.lng], { icon: malIcon(s), zIndexOffset: 400 }).on('click', () => pick({ k: 'mal', s })).addTo(g.all);
    for (const [, items] of story) for (const it of items) L.marker([it.lat, it.lng], { icon: I(`<div class="pdm-story">${it.icon || '📜'}</div>`, 44), zIndexOffset: 600 }).on('click', () => pick({ k: 'story', it })).addTo(g.all);
    if (!g.meM) { g.meM = L.marker([pos.lat, pos.lng], { icon: meIcon(), zIndexOffset: 1000, interactive: false }).addTo(m) } else g.meM.setLatLng([pos.lat, pos.lng]);
    if (target && !small) {
      const t = tgtLL(); if (t) { if (g.line) g.line.setLatLngs([[pos.lat, pos.lng], t]); else g.line = L.polyline([[pos.lat, pos.lng], t], { color: '#f6e27a', weight: 3, dashArray: '6 8', opacity: .9 }).addTo(m) }
    } else if (g.line) { g.line.remove(); g.line = null }
    if (small) m.setView([pos.lat, pos.lng], m.getZoom(), { animate: false });
    if (!small) updCard();
  }
  const tgtLL = () => target?.k === 'mal' ? [target.s.lat, target.s.lng] : target?.k === 'raid' ? [target.lat, target.lng] : target?.k === 'friend' ? [target.f.lat, target.f.lng] : target?.k === 'story' ? [target.it.lat, target.it.lng] : null;

  // ---------- bottom card ----------
  function pick(t) { target = t; draw(); }
  function updCard() {
    const box = $('#pdm-card'); if (!box) return;
    if (!target) { box.innerHTML = defaultCard(); box.className = 'pdm-card'; return }
    const t = tgtLL(), d = pos && t ? dist(pos.lat, pos.lng, t[0], t[1]) : null, arrow = pos && t ? bearing(pos.lat, pos.lng, t[0], t[1]) : 0;
    let h = '';
    if (target.k === 'mal') {
      const s = target.s, S = SPECIES[s.sp];
      if (!wild().some(x => x.id === s.id)) { target = null; return updCard() }
      h = `<div class="pdm-row"><img class="pdm-big" src="${img(s.sp)}"><div><div class="pdm-k">${TYPES[S.type]?.i || ''} ${esc(S.type)} · ${RARITY[s.rarity]}</div><h3>${esc(S.name)} sauvage</h3>
        <p>${esc(s.place.name || (HAB[s.place.kind] || HAB.misc).fr)} · part dans ${s.left} min</p></div></div>
        ${d <= CATCH_M ? `<button class="btn pdm-go" id="pdm-catch">📷 Attraper en AR</button>` : `<div class="pdm-dist"><i style="transform:rotate(${arrow}deg)">➤</i><b>${fmtD(d)}</b><span>Approche-toi à ${CATCH_M} m pour l'attraper</span></div>`}`;
    } else if (target.k === 'raid') {
      const r = target.r;
      h = `<div class="pdm-row"><div class="pdm-raidbig">⚔</div><div><div class="pdm-k">RAID · ${'★'.repeat(r.stars || 1)}</div><h3>${esc((r.boss || 'Boss').replace(/^./, c => c.toUpperCase()))}</h3><p>Il faut être 3 dresseurs sur place.</p></div></div>
        ${d <= 60 ? `<button class="btn pdm-go" id="pdm-raid">⚔️ Rejoindre le raid</button>` : `<div class="pdm-dist"><i style="transform:rotate(${arrow}deg)">➤</i><b>${fmtD(d)}</b><span>Rapproche-toi pour rejoindre</span></div>`}`;
    } else if (target.k === 'friend') {
      const f = target.f;
      h = `<div class="pdm-row"><div class="pdm-frbig">${esc(f.name.slice(0, 1).toUpperCase())}</div><div><div class="pdm-k">Ta bande · position à ~200 m près</div><h3>${esc(f.name)}</h3><p>Vu ${f.min < 1 ? 'à l\'instant' : 'il y a ' + f.min + ' min'} · environ ${fmtD(d)}</p></div></div>`;
    } else if (target.k === 'story') {
      const it = target.it;
      h = `<div class="pdm-row"><div class="pdm-frbig">${it.icon || '📜'}</div><div><div class="pdm-k">${esc(it.sub || 'Aventure')}</div><h3>${esc(it.title || '')}</h3><p>${fmtD(d)}</p></div></div>${it.cta && d <= (it.radius || 60) ? `<button class="btn pdm-go" id="pdm-story">${esc(it.cta)}</button>` : `<div class="pdm-dist"><i style="transform:rotate(${arrow}deg)">➤</i><b>${fmtD(d)}</b><span>Va sur place</span></div>`}`;
    }
    box.className = 'pdm-card on';
    box.innerHTML = `<button class="pdm-x" id="pdm-unpick">✕</button>${h}`;
    $('#pdm-unpick').onclick = () => { target = null; draw() };
    const c = $('#pdm-catch'); if (c) c.onclick = () => { const s = target.s; closeMap(); ctx.encounter(s.sp, s.rarity, 'wild', s.id) };
    const r = $('#pdm-raid'); if (r) r.onclick = () => { const id = target.r.id; closeMap(); window.openRaids?.(id) };
    const st = $('#pdm-story'); if (st) st.onclick = () => { const it = target.it; closeMap(); it.onClick?.(it) };
  }
  function defaultCard() {
    const w = wild(), near = w[0];
    return `<div class="pdm-sum"><div><b>${w.length}</b><span>Mals autour</span></div><div><b>${raids.length}</b><span>Raids</span></div><div><b>${friends.length}</b><span>Potes visibles</span></div></div>
      ${near ? `<button class="btn ghost pdm-near" id="pdm-near">Le plus proche : ${esc(SPECIES[near.sp].name)} · ${fmtD(near.d)}</button>` : `<p class="pdm-hint">Les Mals sauvages vivent dans les parcs, les gares, les fontaines et les monuments. Ils changent toutes les 15 minutes.</p>`}
      <div class="pdm-tg"><span>Me montrer à ma bande<small>Position à ~200 m près · 1 h max · jamais aux inconnus</small></span><button class="sw ${share.map_share ? 'on' : ''}" id="pdm-share"></button></div>
      <div class="pdm-tg"><span>Mode fantôme 👻<small>Tu disparais de la carte tout de suite</small></span><button class="sw ${share.ghost ? 'on' : ''}" id="pdm-ghost"></button></div>`;
  }
  document.addEventListener('click', async e => {
    if (e.target.id === 'pdm-near') { const n = wild()[0]; if (n) { pick({ k: 'mal', s: n }); map?.flyTo([n.lat, n.lng], 17) } }
    if (e.target.id === 'pdm-share' || e.target.id === 'pdm-ghost') {
      const sh = e.target.id === 'pdm-share' ? !share.map_share : null, gh = e.target.id === 'pdm-ghost' ? !share.ghost : null;
      try { share = await rpc('pd_map_set', { p_key: key(), p_share: sh, p_ghost: gh }); toast(sh === true ? 'Ta bande te voit sur la carte (~200 m, 1 h)' : sh === false ? 'Tu n\'es plus sur la carte' : share.ghost ? '👻 Mode fantôme activé' : 'Mode fantôme désactivé'); ping() } catch (er) { toast(esc(er.message)) }
      updCard();
    }
  });

  // ---------- full-screen map ----------
  async function openMap() {
    startGeo();
    const root = document.createElement('div'); root.id = 'pdmap';
    root.innerHTML = `<div id="pdm-m"></div><div class="pdm-top"><div><div class="pdm-k">PoteDex</div><h2>Carte</h2></div><button class="x" id="pdm-close">✕</button></div>
      <button class="pdm-loc" id="pdm-loc">◎</button><div id="pdm-card" class="pdm-card"></div><div class="pdm-wait" id="pdm-wait">Je cherche ta position…</div>`;
    document.body.append(root); $('#pdm-close').onclick = closeMap;
    try { await loadLeaflet() } catch { $('#pdm-wait').textContent = 'Carte indisponible, vérifie ta connexion.'; return }
    map = L.map('pdm-m', { zoomControl: false, attributionControl: true, zoomSnap: 1, fadeAnimation: false }).setView(pos ? [pos.lat, pos.lng] : [48.8566, 2.3522], pos ? 16 : 12);
    L.tileLayer(TILE, { ...TOPT, attribution: ATTR, className: 'pdm-tiles' }).addTo(map);
    $('#pdm-loc').onclick = () => pos && map.flyTo([pos.lat, pos.lng], 17);
    await readShare(); pollServer();
    const wait = () => { if (!pos) return setTimeout(wait, 400); $('#pdm-wait')?.remove(); map.setView([pos.lat, pos.lng], 16); draw() }; wait();
    clearInterval(openMap.t); openMap.t = setInterval(() => map && draw(), 5000);
  }
  function closeMap() { clearInterval(openMap.t); target = null; map?.remove(); map = null; $('#pdmap')?.remove() }

  // ---------- AR minimap (top-right, main screen only) ----------
  async function mountMini() {
    if ($('#pdm-mini')) return;
    try { await loadLeaflet() } catch { return }
    const d = document.createElement('div'); d.id = 'pdm-mini'; d.innerHTML = '<div id="pdm-mm"></div><i class="pdm-n">N</i>'; document.body.append(d);
    d.onclick = openMap;
    mini = L.map('pdm-mm', { zoomControl: false, attributionControl: false, dragging: false, touchZoom: false, scrollWheelZoom: false, doubleClickZoom: false, boxZoom: false, keyboard: false, tap: false, fadeAnimation: false })
      .setView(pos ? [pos.lat, pos.lng] : [48.8566, 2.3522], 15);
    L.tileLayer(TILE, { ...TOPT, className: 'pdm-tiles' }).addTo(mini);
    draw();
  }
  function unmountMini() { mini?.remove(); mini = null; $('#pdm-mini')?.remove() }
  function watchMain() {
    clearTimeout(miniT); miniT = setTimeout(watchMain, 1500);
    const onMain = !!document.querySelector('#ui .dock .dk.big[onclick="scan()"]') && !$('#pdmap') && document.querySelector('#sheet')?.classList.contains('hide') !== false;
    if (onMain && pos) mountMini(); else if (!onMain) unmountMini();
  }

  function onMain() { startGeo(); readShare().then(ping); pollServer(); watchMain() }

  window.openMap = openMap;
  return {
    onMain, openMap, closeMap,
    addLayer(id, items) { story.set(id, items || []); draw() },
    clearLayer(id) { story.delete(id); draw() },
    position: () => pos,
    wild,
    _setPos(p) { pos = p; onPos() }, // tests only
  };
}
