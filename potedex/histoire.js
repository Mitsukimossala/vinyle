/* PoteDex · Mode Histoire (module autonome)
   initStory(ctx) une fois après boot ; STORY.onMain() à la fin de screenMain().
   ctx = { rpc, key:()=>KEY, me:()=>ME, refresh, SPECIES, TYPES, EVO, img, rollStats,
           anchor, unanchor, clearWorld, burst, flash, banner, setUI, sheet, toast, esc, sleep,
           startCam, askMotion, screenMain:()=>screenMain(), W, H }
   Besoins côté game.js : window.startBattle (déjà global) et window.encounter = encounter (1 ligne).
   Carte : window.PD_MAP?.setMarkers('histoire', markers) si le module carte est là,
           + événement window 'pd:story-markers' + window.PD_STORY.markers(). */
import { champImg, CAST, CHAPTERS, LAST, BADGES, KINDS, rng, champName } from './story_data.js';

let autoN = -1, C, S = null, pos = null, geoId = null, heading = null, chipT = null, beacon = null, busy = false;
const $ = s => document.querySelector(s);
const LS = /(^|[?&#])demo\b/.test(location.search + location.hash) ? 'pd.story.demo' : 'pd.story.p';
const ARRIVE = 70;                        // mètres
const TEST = location.search.includes('test');
const prog = () => { try { return JSON.parse(localStorage.getItem(LS)) || {} } catch { return {} } };
const setProg = p => localStorage.setItem(LS, JSON.stringify(p));

export function initStory(ctx) {
  C = ctx;
  window.openStory = openStory; window.storyGo = storyGo; window.storyTestArrive = () => { window.__storyArrived = true; openStory() };
  window.storyReset = storyReset; window.storyFight = startFight; window.storyCatch = startCatch; window.storyStart = startAdventure;
  window.storyRelocate = relocate; window.storyPick = id => { C._pick = id; openFightPicker(C._fightK) };
  window.PD_STORY = { markers, state: () => S, open: openStory };
  addEventListener('deviceorientation', e => { if (e.webkitCompassHeading != null) heading = e.webkitCompassHeading; else if (e.alpha != null && e.absolute) heading = 360 - e.alpha });
  load();
  return { onMain, open: openStory };
}

async function load() {
  try { S = await C.rpc('pd_story_get', { p_key: C.key() }) } catch { S = null }
  if (S) geo(); publish(); chip();
}

/* ============ Position (reste sur le tel) ============ */
function geo() {
  if (geoId !== null || !navigator.geolocation) return;
  if (TEST && window.__pos) { pos = window.__pos; return }
  geoId = navigator.geolocation.watchPosition(p => { pos = { lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy }; chip() }, () => {}, { enableHighAccuracy: true, maximumAge: 5000 });
}
const getPos = () => new Promise((res, rej) => {
  if (TEST && window.__pos) return res(window.__pos);
  if (!navigator.geolocation) return rej(new Error('pas de GPS'));
  navigator.geolocation.getCurrentPosition(p => res({ lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy }), e => rej(new Error(e.code === 1 ? 'Autorise ta position pour l\'aventure' : 'Position introuvable')), { enableHighAccuracy: true, timeout: 15000 });
});
const R = 6371000, rad = d => d * Math.PI / 180;
function dist(a, b) { const dLa = rad(b.lat - a.lat), dLn = rad(b.lng - a.lng); const h = Math.sin(dLa / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLn / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)) }
function bearing(a, b) { const y = Math.sin(rad(b.lng - a.lng)) * Math.cos(rad(b.lat)), x = Math.cos(rad(a.lat)) * Math.sin(rad(b.lat)) - Math.sin(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(rad(b.lng - a.lng)); return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360 }
const fmtD = m => m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1).replace('.', ',')} km`;

/* ============ Lieux réels (OpenStreetMap via Overpass) ============ */
const KINDQ = [
  ['park', 'nwr["leisure"~"^(park|garden)$"]["name"]'],
  ['station', 'nwr["railway"~"^(station|halt)$"]["name"]'], ['station', 'nwr["public_transport"="station"]["name"]'],
  ['square', 'nwr["place"="square"]["name"]'], ['landmark', 'nwr["amenity"="townhall"]["name"]'],
  ['landmark', 'nwr["historic"~"^(monument|memorial|castle|manor)$"]["name"]'], ['landmark', 'nwr["tourism"~"^(attraction|artwork|viewpoint)$"]["name"]'],
  ['water', 'nwr["amenity"="fountain"]'], ['water', 'nwr["natural"="water"]["name"]'],
  ['sport', 'nwr["leisure"~"^(stadium|sports_centre)$"]["name"]'], ['market', 'nwr["amenity"="marketplace"]["name"]'],
  ['culture', 'nwr["amenity"~"^(library|theatre|cinema|arts_centre)$"]["name"]'], ['culture', 'nwr["tourism"="museum"]["name"]'],
];
async function fetchPlaces(c) {
  const r = 1600, q = `[out:json][timeout:25];(${KINDQ.map(([, s]) => `${s}(around:${r},${c.lat},${c.lng});`).join('')});out center tags 300;`;
  const urls = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
  for (const u of urls) {
    try {
      const res = await fetch(u, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
      if (!res.ok) continue; const j = await res.json();
      return j.elements.map(e => {
        const t = e.tags || {}; if (t.access === 'private' || t.access === 'no') return null;
        const la = e.lat ?? e.center?.lat, ln = e.lon ?? e.center?.lon; if (la == null) return null;
        const kind = KINDQ.find(([, s]) => matches(s, t))?.[0]; if (!kind) return null;
        const name = t.name || (t.amenity === 'fountain' ? 'la fontaine' : null); if (!name) return null;
        return { kind, name: name.slice(0, 60), lat: la, lng: ln };
      }).filter(Boolean);
    } catch {}
  }
  return [];
}
function matches(sel, t) { // tiny matcher for the selectors above
  for (const m of sel.matchAll(/\["([^"]+)"(?:(=|~)"([^"]+)")?\]/g)) {
    const [, k, op, v] = m; if (!(k in t)) return false;
    if (op === '=' && t[k] !== v) return false; if (op === '~' && !new RegExp(v).test(t[k])) return false;
  }
  return true;
}
// 6 lieux pour les chapitres 1..6 : de plus en plus loin, dans l'ordre des types préférés, jamais deux fois le même.
function pickPlaces(all, start, seed) {
  const R = rng(seed), used = [], out = [], targets = [350, 550, 750, 900, 1100, 1300];
  const slots = CHAPTERS.map((c, i) => ({ c, i })).filter(x => x.c.slot != null);
  for (const { c } of slots) {
    const free = all.filter(p => !used.some(u => dist(u, p) < 150) && dist(start, p) > 120);
    let best = null, bs = 1e9;
    c.prefer.forEach((k, pi) => free.filter(p => p.kind === k).forEach(p => { const s = Math.abs(dist(start, p) - targets[c.slot]) + pi * 250 + R() * 120; if (s < bs) { bs = s; best = p } }));
    if (!best) free.forEach(p => { const s = Math.abs(dist(start, p) - targets[c.slot]) + 400 + R() * 120; if (s < bs) { bs = s; best = p } });
    if (best) { used.push(best); out.push({ slot: c.slot, ...best }) }
  }
  return out;
}

/* ============ État du chapitre ============ */
function placeOf(n) {
  const c = CHAPTERS[n]; if (!c || !S) return null;
  if (c.paris) return { ...c.paris, kind: 'landmark' };
  if (c.slot != null) { const q = S.pois.find(p => p.slot === c.slot); if (q) return q }
  if (c.paris) return null;
  return window.SHOP?.storyStop?.() || null;   // pas de lieu fixe : le PoteStop le plus proche de tes coins habituels
  return null;
}
const fill = (t, n) => String(t).replaceAll('{me}', C.me()?.name || 'toi').replaceAll('{mal}', starterName()).replaceAll('{place}', placeOf(n)?.name || 'ton quartier');
function starterName() { const me = C.me(), s = me?.catches?.find(c => c.starter); return s ? (s.nickname || C.SPECIES[s.species]?.name) : 'ton Mal' }
function chTitle(n) { return fill(CHAPTERS[n].title, n) }
function arrived(n) {
  const p = placeOf(n); if (!p) return true;
  if (window.__storyArrived) return true;
  if (window.PD_ANY?.()) return true;
  return pos ? dist(pos, p) <= Math.max(ARRIVE, Math.min(150, (pos.acc || 0) + 30)) : false;
}
function champLabel(c, n) { return c.champ || `${champName(S.seed, n)}, Champion de ${placeOf(n)?.name || 'ton quartier'}` }
function arenaType(n) { const T = ['Feu', 'Eau', 'Électrik', 'Plante', 'Métal', 'Air', 'Psy']; return T[(S.seed + n * 3) % T.length] }

/* ============ Chip sur l'écran AR principal + balise lumineuse ============ */
export function onMain() { chip(); resume() }
function chip() {
  clearTimeout(chipT); chipT = setTimeout(chip, 2000);
  const main = !!$('#spotbar'); let el = $('#stchip');
  if (!main) { el?.remove(); dropBeacon(); return }
  if (!el) { el = document.createElement('button'); el.id = 'stchip'; el.onclick = e => { if (e.target.closest?.('.stj')) return openStory(); play() }; document.body.append(el) }
  if (!S) { el.className = 'stchip'; el.innerHTML = `<span class="ic">📖</span><span><b>Mode Histoire</b><small>Commence ton aventure</small></span>`; dropBeacon(); return }
  if (S.chapter >= LAST) { el.className = 'stchip'; el.innerHTML = `<span class="ic">👑</span><span><b>Champion·ne</b><small>Aventure terminée</small></span>`; dropBeacon(); return }
  const n = S.chapter, p = placeOf(n), pr = prog();
  let sub = p ? (pos ? fmtD(dist(pos, p)) + ' · ' + p.name : p.name) : 'Ouvre la Carte : va au PoteStop 🔷 le plus proche';
  if (pr.n === n && pr.phase === 'scan') sub = 'Scanne un objet et attrape un Mal';
  const here = arrived(n), rot = p && pos ? bearing(pos, p) - (heading ?? 0) : null;
  el.className = 'stchip' + (here && p ? ' here' : '');
  if (here && p && !busy && !$('#stdlg') && !$('#sheet')?.innerHTML && !window.__encOn && autoN !== n && !(pr.n === n && pr.phase && pr.phase !== 'scan')) { autoN = n; setTimeout(() => { if ($('#spotbar') && !$('#stdlg')) play() }, 400) }
  el.innerHTML = `<span class="ic">${CHAPTERS[n].arena || CHAPTERS[n].league ? '🏟️' : '📖'}</span><span><b>Ch. ${n + 1} · ${C.esc(chTitle(n))}</b><small>${here && p ? 'Tu y es ! Touche pour commencer' : C.esc(sub)}</small></span>${rot != null && !here ? `<svg class="arr" viewBox="0 0 24 24" style="transform:rotate(${rot}deg)"><path d="M12 2l7 18-7-4-7 4z"/></svg>` : ''}`;
  if (!el.querySelector('.stj')) el.insertAdjacentHTML('beforeend', '<span class="stj" style="margin-left:6px;padding:4px 7px;border-radius:9px;background:#0006;font-size:15px">📜</span>');
  // balise : un pilier de lumière dans la vraie direction du lieu (si < 600 m)
  if (p && pos && C.anchorAbs && dist(pos, p) < 600 && !here) {
    const b = bearing(pos, p);
    if (!beacon) { const d = document.createElement('div'); d.className = 'cr stbeacon'; d.innerHTML = `<div class="pil"></div><div class="tag">✦ ${C.esc(p.name)}</div>`; beacon = C.anchor(d, { d: 9, h: 6 }) }
    beacon.yaw0 = b; beacon.el.querySelector('.tag').textContent = `✦ ${p.name} · ${fmtD(dist(pos, p))}`;
  } else dropBeacon();
}
function dropBeacon() { if (beacon) { C.unanchor(beacon); beacon = null } }

/* ============ Carte ============ */
function markers() {
  if (!S) return [];
  return CHAPTERS.map((c, n) => { const p = placeOf(n); if (!p) return null;
    return { id: 'story-' + n, lat: p.lat, lng: p.lng, title: `Ch. ${n + 1} · ${chTitle(n)}`, sub: p.name, icon: c.league ? '👑' : c.arena ? '🏟️' : '📖',
      kind: c.league ? 'league' : c.arena ? 'arena' : 'story', state: n < S.chapter ? 'done' : n === S.chapter ? 'current' : 'locked', onTap: () => openStory() } }).filter(m => m && m.state !== 'locked');
}
function publish() { const m = markers(); try { window.PD_MAP?.setMarkers?.('histoire', m) } catch {} dispatchEvent(new CustomEvent('pd:story-markers', { detail: m })) }

/* ============ Journal ============ */
async function play() {
  if (!S) return openIntro();
  if (busy || S.chapter >= LAST) return openStory();
  const n = S.chapter, c = CHAPTERS[n], p = placeOf(n), pr = prog(), d = p && pos ? dist(pos, p) : null;
  if (c.league && S.badges.length < 6) return say([['lumo', `La Ligue, c'est pour plus tard : il te faut les 6 badges. Tu en as ${S.badges.length}.`]]);
  if (pr.n === n && pr.phase === 'scan') return say([['lumo', 'Va au PoteStop 🔷 que je t\'indique, scanne un objet là-bas et attrape le Mal qui s\'y cache.']]);
  if (pr.n === n && pr.phase === 'fight') return startFight(pr.k || 0);
  if (pr.n === n && pr.phase === 'catch') return startCatch();
  if (pr.n === n && pr.phase === 'ready') return storyGo();
  if (arrived(n)) return storyGo();
  return say([['lumo', `${fill(c.goal, n)}${p ? ` Direction ${p.name}${d != null ? `, à ${fmtD(d)}` : ''} : suis le pilier doré.` : ''}`]]);
}
async function openStory() {
  if (!S) return openIntro();
  const me = C.me(), n = S.chapter;
  if (n >= LAST) return C.sheet(journal() + `<div class="pn st-end"><h3>👑 Champion·ne de la Ligue</h3><p>Tu as fini l'aventure. Le mode post-ligue arrive bientôt.</p></div>${adminTools()}`);
  const c = CHAPTERS[n], p = placeOf(n), here = arrived(n), pr = prog();
  const d = p && pos ? dist(pos, p) : null;
  let act = '';
  if (pr.n === n && pr.phase === 'scan') act = `<button class="btn" onclick="closeSheet()">Scanner un objet</button>`;
  else if (pr.n === n && pr.phase === 'fight') act = `<button class="btn" onclick="storyFight(${pr.k || 0})">⚔️ ${(c.fight.length > 1) ? `Combat ${(pr.k || 0) + 1}/${c.fight.length}` : 'Combattre'}</button>`;
  else if (pr.n === n && pr.phase === 'catch') act = `<button class="btn" onclick="storyCatch()">Attraper le Mal</button>`;
  else if (pr.n === n && pr.phase === 'ready') act = `<button class="btn" onclick="storyGo()">Valider le chapitre</button>`;
  else if (here) act = `<button class="btn" onclick="storyGo()">${c.arena || c.league ? 'Entrer dans l\'Arène' : 'Commencer le chapitre'}</button>`;
  else act = `<button class="btn ghost" onclick="closeSheet()">Y aller · ${d != null ? fmtD(d) : 'active ta position'}</button>`;
  const lockLeague = c.league && S.badges.length < 6;
  C.sheet(`<div class="sh-h"><div><div class="k">Mode Histoire · Acte ${c.act === 1 ? 'I · Ton quartier' : 'II · Paris'}</div><h2>Ch. ${n + 1} · ${C.esc(chTitle(n))}</h2></div><button class="x" onclick="closeSheet()">✕</button></div>
  <div class="pn st-cur"><img class="st-face" src="${c.arena || c.league ? champImg(S.seed, n, c) : CAST[c.intro?.[0]?.[0] || 'nera'].img}">
    <div><div class="lb">Objectif</div><b>${C.esc(fill(c.goal, n))}</b>
    <div class="st-pl">${p ? `📍 ${C.esc(p.name)}${d != null ? ` · ${fmtD(d)}` : ''}` : '📍 Le PoteStop 🔷 le plus proche (Carte)'}</div>
    ${c.fight ? `<div class="st-pl">⚔️ ${c.fight.length} combat${c.fight.length > 1 ? 's' : ''} · Niv. ${c.fight[0].lvl}${c.fight.length > 1 ? '–' + c.fight[c.fight.length - 1].lvl : ''}</div>` : ''}
    ${c.badge ? `<div class="st-pl">${BADGES[c.badge].icon} ${BADGES[c.badge].name}</div>` : ''}</div></div>
  <div style="padding:0 16px">${lockLeague ? `<button class="btn ghost" disabled>Il te faut les 6 badges (${S.badges.length}/6)</button>` : act}
  ${p && !here ? `<p class="st-hint">Suis la flèche dorée en haut de l'écran. La carte montre aussi le lieu.</p>` : ''}</div>
  ${journal()}${adminTools()}`);
}
function journal() {
  const done = n => n < S.chapter;
  const row = n => { const c = CHAPTERS[n], st = done(n) ? 'done' : n === S.chapter ? 'cur' : 'lock';
    return `<div class="st-row ${st}"><span class="st-n">${st === 'done' ? '✓' : n + 1}</span><span style="flex:1"><b>${st === 'lock' ? '???' : C.esc(chTitle(n))}</b><small>${st === 'lock' ? (c.act === 2 ? 'Paris' : 'Ton quartier') : C.esc(placeOf(n)?.name || 'PoteStop le plus proche')}</small></span>${c.badge ? `<span class="st-bdg ${S.badges.includes(c.badge) ? 'on' : ''}">${BADGES[c.badge].icon}</span>` : ''}</div>` };
  return `<div class="pn"><div class="lb">Badges · ${S.badges.length}/7</div><div class="st-badges">${Object.entries(BADGES).map(([k, b]) => `<span class="st-badge ${S.badges.includes(k) ? 'on' : ''}" title="${b.name}">${b.icon}</span>`).join('')}</div></div>
  <div class="pn"><div class="lb">Acte I · Ton quartier</div>${CHAPTERS.map((c, n) => c.act === 1 ? row(n) : '').join('')}</div>
  <div class="pn"><div class="lb">Acte II · Paris</div>${CHAPTERS.map((c, n) => c.act === 2 ? row(n) : '').join('')}</div>`;
}
function adminTools() {
  const me = C.me(); if (!me?.is_admin && !TEST) return '';
  return `<div class="pn"><div class="lb">🧪 Outils de test (admin)</div><div class="row" style="gap:8px"><button class="btn ghost" style="padding:10px;font-size:12px" onclick="storyTestArrive()">Je suis arrivé</button><button class="btn ghost" style="padding:10px;font-size:12px" onclick="storyRelocate()">Lieux d'ici</button><button class="btn red" style="padding:10px;font-size:12px" onclick="storyReset()">Recommencer</button></div></div>`;
}
function openIntro() {
  C.sheet(`<div class="sh-h"><div><div class="k">Mode Histoire</div><h2>L'Ordre d'Or</h2></div><button class="x" onclick="closeSheet()">✕</button></div>
  <div style="text-align:center"><img src="${CAST.nera.img}" class="st-holo-img bob" style="height:260px"></div>
  <div class="pn"><p style="font-size:14px;line-height:1.5">Ton aventure commence <b>là où tu es</b>. Le jeu lit les vrais lieux autour de toi (parcs, gares, places, monuments) et en fait tes premiers chapitres et tes Arènes.<br><br>Ensuite, l'histoire continue dans <b>Paris</b>, sur de vrais monuments, jusqu'à la <b>Ligue</b>.</p>
  <p class="st-hint">Ta position reste sur ton tel. Le jeu ne garde que ta zone de départ arrondie (environ 1 km) et les lieux publics choisis.</p></div>
  <div style="padding:0 16px"><button class="btn" id="stgo" onclick="storyStart()">Commencer l'aventure ici</button></div>`);
}
async function startAdventure() {
  const b = $('#stgo'); if (b) { b.disabled = true; b.textContent = 'Je lis les lieux autour de toi…' }
  try {
    const p = await getPos(); pos = p; geo();
    const cell = `${Math.round(p.lat * 100)}:${Math.round(p.lng * 100)}`;
    const center = { lat: Math.round(p.lat * 200) / 200, lng: Math.round(p.lng * 200) / 200 };   // ~500 m : la requête Overpass ne reçoit pas ta position exacte
    const all = await fetchPlaces(center);
    const seed = [...C.me().id].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7);
    const pois = pickPlaces(all, p, seed);
    S = await C.rpc('pd_story_start', { p_key: C.key(), p_cell: cell, p_pois: pois });
    setProg({}); publish();
    C.sheet(null); await scene(0, 'intro'); setProg({ n: 0, phase: 'scan' }); chip();
    C.banner('CHAPITRE 1 · LE RÉVEIL', 'Scanne un objet et attrape un Mal'); setTimeout(() => C.banner(null), 2600);
  } catch (e) { C.toast(C.esc(e.message)); if (b) { b.disabled = false; b.textContent = 'Réessayer' } }
}
async function relocate() {
  try { const p = await getPos(); pos = p; const cell = `${Math.round(p.lat * 100)}:${Math.round(p.lng * 100)}`;
    const all = await fetchPlaces({ lat: Math.round(p.lat * 200) / 200, lng: Math.round(p.lng * 200) / 200 });
    S = await C.rpc('pd_story_relocate', { p_key: C.key(), p_cell: cell, p_pois: pickPlaces(all, p, S.seed) }); publish(); C.toast('Lieux mis à jour ✓'); openStory() } catch (e) { C.toast(C.esc(e.message)) }
}
async function storyReset() { if (!confirm('Recommencer l\'histoire depuis le début ?')) return; try { await C.rpc('pd_story_reset', { p_key: C.key() }); S = null; setProg({}); publish(); C.sheet(null); chip(); C.toast('Histoire remise à zéro') } catch (e) { C.toast(C.esc(e.message)) } }

/* ============ Déroulé d'un chapitre ============ */
async function storyGo() {
  if (busy) return; const n = S.chapter, c = CHAPTERS[n], pr = prog();
  if (pr.n === n && pr.phase === 'ready') return complete();
  if (!arrived(n)) return C.toast('Rapproche-toi du lieu');
  C.sheet(null); await scene(n, 'intro');
  if (c.fight) { setProg({ n, phase: 'fight', k: 0 }); return startFight(0) }
  if (c.catch) { setProg({ n, phase: 'catch' }); return startCatch() }
  setProg({ n, phase: 'scan' }); C.screenMain();
}
function oppFor(n, k) {
  const c = CHAPTERS[n], f = c.fight[k], R = rng(S.seed + n * 101 + k * 13);
  let type = f.type === 'arena1' ? arenaType(n) : f.type === 'arena2' ? arenaType(n + 1) : f.type;
  const sp = speciesFor(type, f.lvl, R);
  const who = f.who === 'champ' ? champLabel(c, n) : CAST[f.who].name;
  const g = () => 6 + Math.floor(R() * 10);
  return { id: null, name: who, story: true, team: [{ id: null, species: sp, level: f.lvl, rarity: c.league || f.who === 'baron' ? 4 : c.arena ? 3 : 2, stats: { pv: g(), atk: g(), def: g(), vit: g() }, nickname: null }] };
}
const BANNED = ['aurifex', 'obsidra', 'horodor', 'monolithe', 'orageon', 'seinoir', 'fournarque', 'lunaris'];
function speciesFor(type, lvl, R) {
  if (type === 'Or') return C.SPECIES.aurifex ? 'aurifex' : 'mistigri';
  const EVO = C.EVO || {}, targets = new Set(Object.values(EVO).map(e => e.to));
  const stage = k => { let s = 1, cur = k; for (let i = 0; i < 3; i++) { const from = Object.keys(EVO).find(x => EVO[x].to === cur); if (!from) break; s++; cur = from } return s };
  const want = lvl >= 34 ? 3 : lvl >= 16 ? 2 : 1;
  let pool = Object.keys(C.SPECIES).filter(k => C.SPECIES[k].type === type && !BANNED.includes(k) && !C.SPECIES[k].raid);
  const best = pool.filter(k => stage(k) === want); if (best.length) pool = best; else if (want > 1) { const st2 = pool.filter(k => targets.has(k)); if (st2.length) pool = st2 }
  if (!pool.length) pool = Object.keys(C.SPECIES).filter(k => !BANNED.includes(k) && !C.SPECIES[k].raid);
  return pool[Math.floor(R() * pool.length)];
}
function openFightPicker(k) {
  const me = C.me(), n = S.chapter, opp = oppFor(n, k), oc = opp.team[0], pick = C._pick || (me.catches.slice().sort((a, b) => b.level - a.level)[0])?.id;
  C._fightK = k;
  C.sheet(`<div class="sh-h"><div><div class="k">${C.esc(chTitle(n))} · Combat ${k + 1}/${CHAPTERS[n].fight.length}</div><h2>${C.esc(opp.name)}</h2></div><button class="x" onclick="closeSheet()">✕</button></div>
  <div class="pn" style="display:flex;gap:12px;align-items:center"><img src="${C.img(oc.species)}" style="width:90px;height:90px;object-fit:contain"><div><b style="font-size:18px">${C.esc(C.SPECIES[oc.species].name)}</b><div class="st-pl">${C.TYPES[C.SPECIES[oc.species].type]?.i || ''} ${C.SPECIES[oc.species].type} · Niv. ${oc.level}</div></div></div>
  <div class="pn"><div class="lb">Ton Mal</div><div style="display:flex;gap:8px;overflow-x:auto">${me.catches.map(c => `<button class="cc ${c.id === pick ? 'r5b' : ''}" style="flex:none;width:96px;color:var(--fg)" onclick="storyPick('${c.id}')"><img src="${C.img(c.species)}" style="height:60px"><div style="font-size:11px;font-weight:800">${C.esc(c.nickname || C.SPECIES[c.species]?.name)}<br>Niv. ${c.level}</div></button>`).join('')}</div></div>
  <div style="padding:0 16px"><button class="btn" id="stfgo">⚔️ Combattre en AR</button></div>`);
  $('#stfgo').onclick = async () => { const p = prog(); setProg({ ...p, n, phase: 'fight', k, wins0: C.me().wins, live: true }); C.sheet(null); window._oppList = [opp]; window.startBattle(pick, 0, 0) };
}
async function startFight(k) {
  await C.refresh(); const n = S.chapter, opp = oppFor(n, k), f = CHAPTERS[n].fight[k];
  const pick = C._pick || (C.me().catches.slice().sort((a, b) => b.level - a.level)[0])?.id; if (!pick) return C.toast('Il te faut un Mal !');
  const w = f.who === 'champ' ? 'champ' : f.who;
  await say([[w, `${C.SPECIES[opp.team[0].species].name}, niveau ${f.lvl}. ${k ? 'On remet ça !' : 'Prêt ? En garde !'}`]]);
  const p = prog(); setProg({ ...p, n, phase: 'fight', k, wins0: C.me().wins, live: true }); window._oppList = [opp]; window.startBattle(pick, 0, 0);
}
async function startCatch() {
  const n = S.chapter, c = CHAPTERS[n], R = rng(S.seed + n * 7);
  const sp = speciesFor(c.catch.type, c.catch.lvl, R);
  if (!window.encounter) return C.toast('Capture indisponible (mise à jour du jeu requise)');
  setProg({ n, phase: 'catch', live: true }); C.sheet(null);
  await C.startCam(); C.banner('UN MAL SE CACHAIT ICI !', `${C.SPECIES[sp].name} · lance ta PoteOrb`);
  window.encounter(sp, 2, 'story', `story:${n}`);
}
// Appelé au retour sur l'écran principal (après un combat, une capture, un scan…)
async function resume() {
  if (!S || busy || S.chapter >= LAST) return; const pr = prog(), n = S.chapter, c = CHAPTERS[n];
  if (pr.n !== n) return;
  if (pr.phase === 'fight' && pr.live) {
    busy = true; await C.refresh(); busy = false;
    const won = C.me().wins > (pr.wins0 ?? 1e9);
    if (!won) { setProg({ ...pr, live: false }); return revanche(pr.k) }
    const k = (pr.k || 0) + 1;
    if (k < c.fight.length) { setProg({ n, phase: 'fight', k }); await say([['lumo', k === c.fight.length - 1 ? 'Dernier round ! Respire. Enfin, fais respirer ton Mal.' : 'Un de moins ! On enchaîne ?']]); return startFight(k) }
    if (c.catch) { setProg({ n, phase: 'catch' }); await say([['lumo', 'Regarde ! Un Mal libéré. Attrape-le avant qu\'il file !']]); return startCatch() }
    setProg({ n, phase: 'ready' }); return complete();
  }
  if (pr.phase === 'catch' && pr.live) {
    busy = true; await C.refresh(); busy = false;
    if (C.me().catches.some(x => x.spawn_id === `story:${n}`)) { setProg({ n, phase: 'ready' }); return complete() }
    setProg({ n, phase: 'catch' }); C.toast('Le Mal t\'attend encore. Ouvre l\'histoire pour réessayer.');
  }
  if (pr.phase === 'scan') {
    const t0 = new Date(S.step_started).getTime();
    if (C.me().catches.some(x => !x.starter && new Date(x.created).getTime() >= t0 - 2000)) { setProg({ n, phase: 'ready' }); return complete() }
  }
}
async function revanche(k) {
  C.banner('PERDU… POUR CETTE FOIS', 'Soigne ton Mal ou change d\'équipe, puis revanche.'); setTimeout(() => C.banner(null), 2600);
}
async function complete() {
  if (busy) return; busy = true; const n = S.chapter, c = CHAPTERS[n];
  try {
    const r = await C.rpc('pd_story_step', { p_key: C.key(), p_chapter: n });
    S = r.story; setProg({}); publish(); await C.refresh();
    if (c.done) await say(c.done, n);
    if (c.badge) await badgeReveal(c.badge);
    C.flash('#f6e27a'); C.burst(C.W() / 2, C.H() * .45, 'gold', 90);
    C.banner('CHAPITRE TERMINÉ !', `+${r.reward.xp} XP · +${r.reward.orbs} PoteOrbs${r.reward.potions ? ` · +${r.reward.potions} potion${r.reward.potions > 1 ? 's' : ''}` : ''}`);
    await C.sleep(2400); C.banner(null);
    if (S.chapter < LAST && CHAPTERS[S.chapter].travel) await say(CHAPTERS[S.chapter].travel, S.chapter);
    if (n === 6) { C.banner('ACTE II · PARIS', 'Les grandes Arènes t\'attendent'); await C.sleep(2600); C.banner(null) }
    chip(); C.screenMain();
  } catch (e) { C.toast(e.message === 'pas encore' ? 'Pas encore : termine l\'objectif du chapitre.' : C.esc(e.message)) }
  finally { busy = false }
}

/* ============ Scènes (dialogue en AR) ============ */
async function scene(n, part) { const lines = CHAPTERS[n][part]; if (lines) await say(lines, n) }
async function say(lines, n = S?.chapter ?? 0) {
  await C.startCam(); C.clearWorld?.(); document.body.classList.add('st-talk');
  let holo = null, who = null;
  for (const [w, txt] of lines) {
    if (w !== who) {
      if (holo) { holo.el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 250, fill: 'forwards' }); await C.sleep(250); C.unanchor(holo) }
      const el = document.createElement('div'); el.className = 'cr st-char ' + (w === 'nera' || w === 'lumo' ? 'st-holo' : w === 'baron' || w === 'sbire' ? 'st-grey' : 'st-champ');
      el.innerHTML = `<img class="bob" src="${w === 'champ' ? champImg(S.seed, n, CHAPTERS[n]) : CAST[w].img}"><div class="sh"></div>${w === 'nera' ? '<div class="st-scan"></div>' : ''}`;
      holo = C.anchor(el, w === 'lumo' ? { d: 2.2, h: .7 } : { d: 3.4, h: 1.75 }); who = w;
      el.animate([{ opacity: 0, filter: 'brightness(3)' }, { opacity: 1, filter: 'brightness(1)' }], { duration: 500 });
    }
    const name = w === 'champ' ? champLabel(CHAPTERS[n], n).split(',')[0] : CAST[w].name;
    await dialog(name, CAST[w].role, fill(txt, n), w);
  }
  if (holo) { holo.el.animate([{ opacity: 1 }, { opacity: 0, filter: 'brightness(3)' }], { duration: 400, fill: 'forwards' }); await C.sleep(400); C.unanchor(holo) }
  $('#stdlg')?.remove(); document.body.classList.remove('st-talk');
}
function dialog(name, role, text, w) {
  return new Promise(res => {
    let d = $('#stdlg'); if (!d) { d = document.createElement('div'); d.id = 'stdlg'; document.body.append(d) }
    d.className = 'stdlg ' + w;
    const face = w === 'champ' ? champImg(S.seed, S.chapter, CHAPTERS[S.chapter]) : CAST[w]?.img;
    d.innerHTML = `${face ? `<img class="pt" src="${face}">` : ''}<div class="nm"><b>${C.esc(name)}</b><small>${C.esc(role)}</small></div><p></p><span class="nx">▼</span>`;
    const p = d.querySelector('p'); let i = 0, full = false;
    const tick = () => { if (full) return; i += 2; p.textContent = text.slice(0, i); if (i < text.length) setTimeout(tick, 18); else full = true };
    tick();
    d.onclick = () => { if (!full) { full = true; p.textContent = text; return } d.onclick = null; res() };
  });
}
async function say1(w, t) { return say([[w, t]]) }
async function badgeReveal(k) {
  const b = BADGES[k], d = document.createElement('div'); d.className = 'st-badgefx';
  d.innerHTML = `<div class="med"><svg viewBox="0 0 200 200"><defs><linearGradient id="bg1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff3b0"/><stop offset=".45" stop-color="#d4af37"/><stop offset="1" stop-color="#7a5a10"/></linearGradient></defs>
    <polygon points="100,6 181,53 181,147 100,194 19,147 19,53" fill="url(#bg1)" stroke="#fff6" stroke-width="3"/><polygon points="100,26 164,63 164,137 100,174 36,137 36,63" fill="#111" stroke="#f6e27a" stroke-width="2"/></svg><span>${b.icon}</span></div>
    <b>${C.esc(b.name.toUpperCase())}</b><small>Badge obtenu</small>`;
  document.body.append(d); C.flash('#fff8d0'); C.burst(C.W() / 2, C.H() * .42, 'gold', 120); navigator.vibrate?.([60, 40, 160]);
  await new Promise(r => { d.onclick = r; setTimeout(r, 3800) }); d.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: 'forwards' }); await C.sleep(300); d.remove();
}
