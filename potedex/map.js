// PoteDex · Carte (full-screen map + AR minimap). Self-contained ES module.
// import { initMap } from './map.js'; const MAP = initMap({ rpc, key:()=>KEY, me:()=>ME, toast, esc, encounter, SPECIES, TYPES, RARITY, img, EVO });
// Call MAP.onMain() at the end of screenMain(). Story hook: MAP.addLayer(id, items) / MAP.clearLayer(id).
// Privacy: never shows "énergie du lieu" spots. Friends only (pd_map_friends: mutual friends, opt-in, ~200 m, 1 h).

import { HABITATS, SP_HAB, FLYERS, LEGENDS, TILE as HT, overpassQuery, parseOverpass, buildIndex, makeRoute, routeLen, along, cellKey, rnd, hash, dist } from './habitat.js';
const LEAF = 'lib/leaflet/';
const TILE = 'https://services.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}';
const TOPT = { maxNativeZoom: 16, maxZoom: 19 };
const ATTR = 'Fond © Esri · © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
const OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
const WIN = 15 * 60 * 1000;           // wild spawns rotate every 15 min
const CATCH_M = 40, SHOW_M = 600;
const CLAT = 0.00135, CLNG = 0.002;    // heat cells ~150 m (must match heat.sql + habitat.js)

const bearing = (a, b, c, d) => { const r = Math.PI / 180, y = Math.sin((d - b) * r) * Math.cos(c * r), x = Math.cos(a * r) * Math.sin(c * r) - Math.sin(a * r) * Math.cos(c * r) * Math.cos((d - b) * r); return (Math.atan2(y, x) / r + 360) % 360 };
const fmtD = m => m < 1000 ? `${Math.round(m / 5) * 5} m` : `${(m / 1000).toFixed(1).replace('.', ',')} km`;
const cellOf = (la, ln) => `${Math.round(la * 4000)}:${Math.round(ln * 2600)}`;
const cellLL = c => { const [a, b] = c.split(':').map(Number); return [a / 4000, b / 2600] };
const around = c => { const [a, b] = c.split(':').map(Number); const o = []; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) o.push(`${a + i}:${b + j}`); return o };

export function initMap(ctx) {
  const { rpc, key, me, toast, esc, SPECIES, TYPES, RARITY, img } = ctx;
  const $ = s => document.querySelector(s);
  let pos = null, geoW = null, map = null, mini = null, layers = {}, pois = [], friends = [], raids = [], share = { map_share: false, ghost: false };
  let heat = [], skew = 0, heatAt = null, heatT = null, raf = null, lastCard = '';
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
    loadHeat();
    draw();
  }

  // ---------- habitats: real OSM geometry, fixed tiles, cached 7 days ----------
  let feats = [], hIdx = new Map(), tiles = new Map(), tileBusy = new Set();
  const needTiles = () => { const s = new Set(); for (const [a, b] of [[0, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]]) s.add(`${Math.floor((pos.lat + a * .007) / HT)}:${Math.floor((pos.lng + b * .01) / HT)}`); return [...s] };
  function rebuild() {
    feats = [...tiles.values()].flat(); hIdx = buildIndex(feats); routes.clear(); wildCache.k = '';
    pois = feats.filter(f => f.g === 'p' && !['tree', 'shop'].includes(f.k) || f.n && f.g === 'a' && ['park', 'square', 'water'].includes(f.k))
      .map(f => { let la = 0, ln = 0; for (const c of f.c) { la += c[0]; ln += c[1] } return { id: f.id, lat: la / f.c.length, lng: ln / f.c.length, name: f.n, kind: f.k } });
    draw();
  }
  async function loadPois() {
    for (const tk of needTiles()) {
      if (tiles.has(tk) || tileBusy.has(tk)) continue;
      const k = 'pd.hab.' + tk;
      try { const c = JSON.parse(localStorage.getItem(k) || 'null'); if (c && Date.now() - c.at < 7 * 864e5) { tiles.set(tk, c.f); rebuild(); continue } } catch {}
      tileBusy.add(tk); const [ti, tj] = tk.split(':').map(Number), q = overpassQuery(ti, tj); let ok = false;
      for (const u of OVERPASS) {
        try {
          const ac = new AbortController(), tm = setTimeout(() => ac.abort(), 30000);
          const r = await fetch(u, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, signal: ac.signal }); clearTimeout(tm);
          const j = await r.json(); if (!j.elements) continue;
          const f = parseOverpass(j); tiles.set(tk, f); ok = true;
          try { localStorage.setItem(k, JSON.stringify({ at: Date.now(), f })) } catch { for (const x of Object.keys(localStorage)) if (x.startsWith('pd.hab.') && x !== k) localStorage.removeItem(x) }
          break;
        } catch {}
      }
      tileBusy.delete(tk);
      if (!ok && !tiles.has(tk)) { // offline: a few seeded small squares so the map is never dead (only square Mals there)
        const R = rnd(tk), [ti2, tj2] = [ti * HT, tj * HT]; tiles.set(tk, Array.from({ length: 10 }, (_, i) => ({ id: 'f' + tk + i, k: 'square', g: 'p', c: [[ti2 + R() * HT, tj2 + R() * HT]], n: '' })));
        setTimeout(() => { tiles.delete(tk) }, 5 * 60000); // retry later
      }
      rebuild();
    }
  }

  // ---------- wild Mals ----------
  // WHERE: on the ~150 m cell grid. Each cell offers the habitats really mapped in it (river, park, square,
  // trees, residential street, station, industrial, bakery/resto, shops, culture, monument).
  // Hot cells (where players really walk with the app, anonymous server counts) get many more slots.
  // WHAT: strict species -> habitat rules (habitat.js SP_HAB): Eau only at water, Plante only in green,
  // Feu near food, Électrik/Métal at stations/industrial, pets in parks/squares/residential, flyers in trees.
  // HOW THEY MOVE: 24/7 along a route inside their habitat (water Mals follow the water line), on server-synced
  // time, seeded by spawn id -> every phone sees the same Mal at the same spot.
  const now = () => Date.now() + skew;
  const SLOTS = 4;                    // staggered lifetimes: not everything changes at once
  const routes = new Map();
  function path(s, t) {
    let r = routes.get(s.id); if (!r) { const rt = makeRoute(s.f, s.anchor, rnd(s.id + ':route'), FLYERS.has(s.sp)); r = { rt, L: routeLen(rt) }; routes.set(s.id, r) }
    return along(r.rt, r.L, (t / 1000) * s.v + s.o * r.L);
  }
  const here = s => { const [lat, lng] = path(s, now()); s.lat = lat; s.lng = lng; return s };
  let wildCache = { k: '', list: [] };
  function spawns() {
    if (!pos) return [];
    const t = now(), key0 = `${Math.floor(t / (WIN / SLOTS))}:${heat.length}:${feats.length}:${Math.round(pos.lat * 300)}:${Math.round(pos.lng * 300)}`;
    if (wildCache.k === key0) return wildCache.list;
    const hot = new Map(heat.map(c => [c.c, c.lvl || 1])), anyHot = hot.size > 0, out = [];
    const i0 = Math.floor(pos.lat / CLAT), j0 = Math.floor(pos.lng / CLNG);
    for (let i = i0 - 6; i <= i0 + 6; i++) for (let j = j0 - 5; j <= j0 + 5; j++) {
      const c = `${i}:${j}`, cLat = (i + .5) * CLAT, cLng = (j + .5) * CLNG;
      if (dist(pos.lat, pos.lng, cLat, cLng) > SHOW_M + 120) continue;
      const here0 = hIdx.get(c) || [], lvl = hot.get(c) || 0;
      const kinds = [...new Set(here0.map(e => e.f.k))];
      const hb = window.HABITS?.habitScore?.({ lat: cLat, lng: cLng }) || 0;
      if (!kinds.length && !lvl && hb < 1) continue;
      const opts = kinds.map(k => [k, k === 'tree' || k === 'shop' ? .6 : 1]);
      if (lvl) opts.push(['street', kinds.length ? .35 : 1]); else if (hb >= 1 && !kinds.length) opts.push(['street', 1]);            // hot but unmapped: street dwellers only
      const tot = opts.reduce((a, o) => a + o[1], 0);
      const nSlots = (lvl ? 2 + 2 * Math.min(4, lvl) : 1 + (kinds.length > 1) + (kinds.length > 3)) + (hb >= 1 ? 1 : 0);
      for (let k = 0; k < nSlots; k++) {
        const slot = (k + i + j) % SLOTS, w = Math.floor((t + slot * WIN / SLOTS) / WIN), id = `wild:${c}.${k}:${w}`, R = rnd(id);
        let x = R() * tot, kind = opts[0][0]; for (const o of opts) { if ((x -= o[1]) <= 0) { kind = o[0]; break } }
        if (R() > (lvl ? .8 : HABITATS[kind].p * (anyHot ? 1 : 1.4))) continue;
        let f, anchor;
        if (kind === 'street') { anchor = [cLat + (R() - .5) * CLAT * .8, cLng + (R() - .5) * CLNG * .8]; f = { id: 'st' + c, k: 'street', g: 'p', c: [anchor], n: '' } }
        else { const L2 = here0.filter(e => e.f.k === kind), e = L2[Math.floor(R() * L2.length)]; f = e.f; anchor = e.pts[Math.floor(R() * e.pts.length)] }
        let sp, rarity;
        if (kind === 'monument' && R() < .004) { sp = LEGENDS[Math.floor(R() * LEGENDS.length)]; rarity = 5 }
        else { const L3 = SP_HAB[kind].filter(x => SPECIES[x]); sp = L3[Math.floor(R() * L3.length)]; const r = R(); rarity = r < .02 ? 4 : r < .10 ? 3 : r < .35 ? 2 : 1 }
        if (!SPECIES[sp]) continue;
        const end = (w + 1) * WIN - slot * WIN / SLOTS;
        const s = { id, sp, rarity, f, anchor, v: FLYERS.has(sp) ? .7 + R() * .5 : kind === 'water' ? .25 + R() * .3 : .3 + R() * .35, o: R(), end,
          place: { kind, name: f.n || '' } };
        out.push(s);
      }
    }
    wildCache = { k: key0, list: out }; return out;
  }
  function wild() {
    if (!pos) return [];
    const caught = new Set((me()?.catches || []).map(c => c.spawn_id).filter(Boolean)), t = now();
    return spawns().filter(s => !caught.has(s.id) && s.end > t).map(s => { here(s); s.d = dist(pos.lat, pos.lng, s.lat, s.lng); s.left = Math.max(1, Math.ceil((s.end - t) / 60000)); return s })
      .filter(s => s.d <= SHOW_M).sort((a, b) => a.d - b.d).slice(0, 30);
  }

  // ---------- heat (anonymous "where people play") ----------
  async function heatPing() {
    clearTimeout(heatT); heatT = setTimeout(heatPing, 60000);
    if (!pos || document.hidden || share.ghost) return;
    try { await rpc('pd_heat_ping', { p_key: key(), p_lat: pos.lat, p_lng: pos.lng }) } catch {}
  }
  async function loadHeat(force) {
    if (!pos || (!force && heatAt && dist(pos.lat, pos.lng, heatAt.lat, heatAt.lng) < 300 && Date.now() - heatAt.t < 120000)) return;
    heatAt = { lat: pos.lat, lng: pos.lng, t: Date.now() };
    try { const r = await rpc('pd_heat_near', { p_key: key(), p_lat: pos.lat, p_lng: pos.lng }); if (r?.now) skew = r.now - Date.now(); heat = r?.cells || []; wildCache.k = ''; draw() } catch {}
  }

  // ---------- server data: raids + friends ----------
  async function pollServer() {
    clearTimeout(friendsT); friendsT = setTimeout(pollServer, 30000);
    if (!pos || document.hidden) return;
    try { friends = await rpc('pd_map_friends', { p_key: key() }) || [] } catch { friends = [] }
    loadHeat();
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
  const poiIcon = p => I(`<div class="pdm-poi">${(HABITATS[p.kind] || HABITATS.street).i || '✦'}</div>`, 22);
  const malIcon = (s, small) => small ? I(`<div class="pdm-dot r${s.rarity}"></div>`, 12) : I(`<div class="pdm-mal r${s.rarity}"><img src="${img(s.sp)}"></div>`, 44);
  const raidIcon = r => I(`<div class="pdm-raid"><b>⚔</b><small>RAID</small></div>`, 58);
  const friendIcon = f => I(`<div class="pdm-fr"><b>${esc((f.name || '?').slice(0, 1).toUpperCase())}</b><small>${esc(f.name)} · ${f.min < 1 ? 'à l\'instant' : 'il y a ' + f.min + ' min'}</small></div>`, 40);

  // ---------- drawing ----------
  function draw() {
    if (map) drawOn(map, false);
    if (mini) drawOn(mini, true);
  }
  function drawOn(m, small) {
    if (!pos || !window.L) return;
    const g = m._pd ||= { all: L.layerGroup().addTo(m), mals: new Map(), meM: null, acc: null, line: null };
    g.all.clearLayers();
    if (!small) pois.filter(p => dist(pos.lat, pos.lng, p.lat, p.lng) < 900).forEach(p => L.marker([p.lat, p.lng], { icon: poiIcon(p), interactive: false, keyboard: false }).addTo(g.all));
    for (const f of friends) {
      L.circle([f.lat, f.lng], { radius: 110, color: '#d4af37', weight: 1, opacity: .5, fillColor: '#d4af37', fillOpacity: .08, interactive: false }).addTo(g.all);
      if (!small) L.marker([f.lat, f.lng], { icon: friendIcon(f) }).on('click', () => pick({ k: 'friend', f })).addTo(g.all);
    }
    for (const r of raids) { const [la, ln] = cellLL(r.cell); L.marker([la, ln], { icon: raidIcon(r), zIndexOffset: 500 }).on('click', () => pick({ k: 'raid', r, lat: la, lng: ln })).addTo(g.all) }
    const ws = wild(), ids = new Set(ws.map(s => s.id));
    for (const [id, mk] of g.mals) if (!ids.has(id)) { mk.remove(); g.mals.delete(id) }
    for (const s of ws) if (!g.mals.has(s.id)) g.mals.set(s.id, L.marker([s.lat, s.lng], { icon: malIcon(s, small), zIndexOffset: 400, interactive: !small }).on('click', () => pick({ k: 'mal', s })).addTo(m));
    for (const [, items] of story) for (const it of items) L.marker([it.lat, it.lng], { icon: I(`<div class="pdm-story">${it.icon || '📜'}</div>`, 44), zIndexOffset: 600 }).on('click', () => pick({ k: 'story', it })).addTo(g.all);
    if (!g.meM) { g.meM = L.marker([pos.lat, pos.lng], { icon: meIcon(), zIndexOffset: 1000, interactive: false }).addTo(m) } else g.meM.setLatLng([pos.lat, pos.lng]);
    if (target && !small) {
      const t = tgtLL(); if (t) { if (g.line) g.line.setLatLngs([[pos.lat, pos.lng], t]); else g.line = L.polyline([[pos.lat, pos.lng], t], { color: '#f6e27a', weight: 3, dashArray: '6 8', opacity: .9 }).addTo(m) }
    } else if (g.line) { g.line.remove(); g.line = null }
    if (small) m.setView([pos.lat, pos.lng], m.getZoom(), { animate: false });
    if (!small) updCard();
    startTick();
  }
  const tgtLL = () => target?.k === 'mal' ? path(target.s, now()) : target?.k === 'raid' ? [target.lat, target.lng] : target?.k === 'friend' ? [target.f.lat, target.f.lng] : target?.k === 'story' ? [target.it.lat, target.it.lng] : null;

  // ---------- glide loop: Mals move live, distance + catch range follow ----------
  let lastTick = 0, lastCardT = 0;
  function tick(ts) {
    raf = (map || mini) ? requestAnimationFrame(tick) : null;
    if (!raf || ts - lastTick < 100 || document.hidden || !pos) return; lastTick = ts;
    const t = now();
    for (const m of [map, mini]) { if (!m?._pd) continue;
      for (const s of spawns()) { const mk = m._pd.mals.get(s.id); if (mk) mk.setLatLng(path(s, t)) }
      if (m === mini) spreadMini(m);
      if (m === map && m._pd.line) { const tt = tgtLL(); if (tt) m._pd.line.setLatLngs([[pos.lat, pos.lng], tt]) } }
    if (map && ts - lastCardT > 700) { lastCardT = ts; updCard() }
  }
  // keep minimap dots apart and inside the ring
  function spreadMini(m) {
    const sz = m.getSize(), c = { x: sz.x / 2, y: sz.y / 2 }, R = Math.min(sz.x, sz.y) / 2 - 9;
    const mks = [...m._pd.mals.values()], pts = mks.map(mk => m.latLngToContainerPoint(mk.getLatLng()));
    for (let it = 0; it < 4; it++) for (let i = 0; i < pts.length; i++) {
      for (let j = i + 1; j < pts.length; j++) { const dx = pts[j].x - pts[i].x, dy = pts[j].y - pts[i].y, d = Math.hypot(dx, dy) || .01; if (d < 13) { const k = (13 - d) / 2, ux = dx / d, uy = dy / d; pts[i].x -= ux * k; pts[i].y -= uy * k; pts[j].x += ux * k; pts[j].y += uy * k } }
      const dx = pts[i].x - c.x, dy = pts[i].y - c.y, d = Math.hypot(dx, dy); if (d > R) { pts[i].x = c.x + dx / d * R; pts[i].y = c.y + dy / d * R }
      if (d < 16) { const a = d ? Math.atan2(dy, dx) : i; pts[i].x = c.x + Math.cos(a) * 16; pts[i].y = c.y + Math.sin(a) * 16 }
    }
    mks.forEach((mk, i) => mk.setLatLng(m.containerPointToLatLng(pts[i])));
  }
  const startTick = () => { if (!raf) raf = requestAnimationFrame(tick) };

  // ---------- bottom card ----------
  function pick(t) { target = t; draw(); }
  function updCard() {
    const box = $('#pdm-card'); if (!box) return;
    if (!target) { const h = defaultCard(); if (h !== lastCard || box.classList.contains('on')) { lastCard = h; box.innerHTML = h } box.className = 'pdm-card'; return }
    const t = tgtLL(), d = pos && t ? dist(pos.lat, pos.lng, t[0], t[1]) : null, arrow = pos && t ? bearing(pos.lat, pos.lng, t[0], t[1]) : 0;
    let h = '';
    if (target.k === 'mal') {
      const s = target.s, S = SPECIES[s.sp];
      if (!wild().some(x => x.id === s.id)) { target = null; return updCard() }
      h = `<div class="pdm-row"><img class="pdm-big" src="${img(s.sp)}"><div><div class="pdm-k">${TYPES[S.type]?.i || ''} ${esc(S.type)} · ${RARITY[s.rarity]}</div><h3>${esc(S.name)} sauvage</h3>
        <p>${esc(s.place.name || (HABITATS[s.place.kind] || HABITATS.street).fr)} · se balade · part dans ${s.left} min</p></div></div>
        ${d <= CATCH_M || window.PD_ANY?.() ? `<button class="btn pdm-go" id="pdm-catch">📷 Attraper en AR</button>` : `<div class="pdm-dist"><i style="transform:rotate(${arrow}deg)">➤</i><b>${fmtD(d)}</b><span>Approche-toi à ${CATCH_M} m pour l'attraper</span></div>`}`;
    } else if (target.k === 'raid') {
      const r = target.r;
      h = `<div class="pdm-row"><div class="pdm-raidbig">⚔</div><div><div class="pdm-k">RAID · ${'★'.repeat(r.stars || 1)}</div><h3>${esc((r.boss || 'Boss').replace(/^./, c => c.toUpperCase()))}</h3><p>Il faut être 3 dresseurs sur place.</p></div></div>
        ${d <= 60 || window.PD_ANY?.() ? `<button class="btn pdm-go" id="pdm-raid">⚔️ Rejoindre le raid</button>` : `<div class="pdm-dist"><i style="transform:rotate(${arrow}deg)">➤</i><b>${fmtD(d)}</b><span>Rapproche-toi pour rejoindre</span></div>`}`;
    } else if (target.k === 'friend') {
      const f = target.f;
      h = `<div class="pdm-row"><div class="pdm-frbig">${esc(f.name.slice(0, 1).toUpperCase())}</div><div><div class="pdm-k">Ta bande · position à ~200 m près</div><h3>${esc(f.name)}</h3><p>Vu ${f.min < 1 ? 'à l\'instant' : 'il y a ' + f.min + ' min'} · environ ${fmtD(d)}</p></div></div>`;
    } else if (target.k === 'story') {
      const it = target.it;
      h = `<div class="pdm-row"><div class="pdm-frbig">${it.icon || '📜'}</div><div><div class="pdm-k">${esc(it.sub || 'Aventure')}</div><h3>${esc(it.title || '')}</h3><p>${fmtD(d)}</p></div></div>${it.cta && (d <= (it.radius || 60) || window.PD_ANY?.()) ? `<button class="btn pdm-go" id="pdm-story">${esc(it.cta)}</button>` : `<div class="pdm-dist"><i style="transform:rotate(${arrow}deg)">➤</i><b>${fmtD(d)}</b><span>Va sur place</span></div>`}`;
    }
    box.className = 'pdm-card on';
    if (h === lastCard) return; lastCard = h;
    box.innerHTML = `<button class="pdm-x" id="pdm-unpick">✕</button>${h}`;
    $('#pdm-unpick').onclick = () => { target = null; draw() };
    const c = $('#pdm-catch'); if (c) c.onclick = () => { const s = target.s, [la, ln] = path(s, now()); if (!window.PD_ANY?.() && (!pos || dist(pos.lat, pos.lng, la, ln) > CATCH_M + 5)) { toast(`${esc(SPECIES[s.sp].name)} s'est éloigné, suis-le !`); lastCard = ''; return updCard() } closeMap(); ctx.encounter(s.sp, s.rarity, 'wild', s.id) };
    const r = $('#pdm-raid'); if (r) r.onclick = () => { const id = target.r.id; closeMap(); window.openRaids?.(id) };
    const st = $('#pdm-story'); if (st) st.onclick = () => { const it = target.it; closeMap(); it.onClick?.(it) };
  }
  function defaultCard() {
    const w = wild(), near = w[0];
    return `<div class="pdm-sum"><div><b>${w.length}</b><span>Mals autour</span></div><div><b>${raids.length}</b><span>Raids</span></div><div><b>${friends.length}</b><span>Potes visibles</span></div></div>
      ${near ? `<button class="btn ghost pdm-near" id="pdm-near">Le plus proche : ${esc(SPECIES[near.sp].name)} · ${fmtD(near.d)}</button>` : `<p class="pdm-hint">Les Mals vivent là où les dresseurs jouent : les Eau au bord de l'eau, les Plante dans les parcs, les animaux dans les squares et les rues, les volants dans les arbres. Ils bougent tout le temps.</p>`}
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
  async function openMap() { setTimeout(() => dispatchEvent(new Event('pd:map-open')), 300);
    startGeo();
    const root = document.createElement('div'); root.id = 'pdmap';
    root.innerHTML = `<div id="pdm-m"></div><div class="pdm-top"><div><div class="pdm-k">PoteDex</div><h2>Carte</h2></div><button class="x" id="pdm-close">✕</button></div>
      <button class="pdm-loc" id="pdm-loc">◎</button><div id="pdm-card" class="pdm-card"></div><div class="pdm-wait" id="pdm-wait">Je cherche ta position…</div>`;
    document.body.append(root); $('#pdm-close').onclick = closeMap;
    try { await loadLeaflet() } catch { $('#pdm-wait').textContent = 'Carte indisponible, vérifie ta connexion.'; return }
    map = L.map('pdm-m', { zoomControl: false, attributionControl: true, zoomSnap: 1, fadeAnimation: false }).setView(pos ? [pos.lat, pos.lng] : [48.8566, 2.3522], pos ? 16 : 12);
    L.tileLayer(TILE, { ...TOPT, attribution: ATTR, className: 'pdm-tiles' }).addTo(map);
    $('#pdm-loc').onclick = () => pos && map.flyTo([pos.lat, pos.lng], 17);
    await readShare(); pollServer(); heatPing(); loadHeat(true);
    const wait = () => { if (!pos) return setTimeout(wait, 400); $('#pdm-wait')?.remove(); map.setView([pos.lat, pos.lng], 16); draw() }; wait();
    clearInterval(openMap.t); openMap.t = setInterval(() => map && draw(), 5000);
  }
  function closeMap() { clearInterval(openMap.t); target = null; lastCard = ''; map?.remove(); map = null; $('#pdmap')?.remove() }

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
  function unmountMini() { if (mini?._pd) mini._pd.mals.clear(); mini?.remove(); mini = null; $('#pdm-mini')?.remove() }
  function watchMain() {
    clearTimeout(miniT); miniT = setTimeout(watchMain, 1500);
    const onMain = !!document.querySelector('#ui .dock .dk.big[onclick="scan()"]') && !$('#pdmap') && document.querySelector('#sheet')?.classList.contains('hide') !== false;
    if (onMain && pos) mountMini(); else if (!onMain) unmountMini();
  }

  function onMain() { startGeo(); readShare().then(() => { ping(); heatPing() }); pollServer(); watchMain() }

  window.openMap = openMap;
  return {
    onMain, openMap, closeMap,
    addLayer(id, items) { story.set(id, items || []); draw() },
    clearLayer(id) { story.delete(id); draw() },
    position: () => pos,
    wild,
    _setPos(p) { pos = p; onPos() }, // tests only
    _dbg: () => ({ spawns, path, now }),
  };
}
