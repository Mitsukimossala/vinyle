// Zones rares: some Mals only show up at night, in the rain, or near real places.
import { SPECIES, TYPES } from './data.js';

export const ZONES = [
  { id: 'nuit', i: '🌙', name: 'La nuit', how: 'Entre 21 h et 6 h', pool: ['lunaris', 'selenya', 'mistigrace', 'grimoral', 'livrombre', 'chronyx'] },
  { id: 'pluie', i: '🌧️', name: 'Sous la pluie', how: 'Quand il pleut là où tu es', pool: ['parapluche', 'tempestoile', 'nimbelle', 'cascabain', 'mareon', 'fontaneau'] },
  { id: 'defense', i: '🏙️', name: 'La Défense', how: 'Sur le parvis et autour des tours', place: [48.8918, 2.2385, 700], pool: ['horodor', 'pixelord', 'signalor', 'antennox', 'casquador', 'costardin'] },
  { id: 'parc', i: '🌳', name: 'Les grands parcs', how: 'Parc Lagravère, André-Malraux, Chanteraines, Bécon…', places: [[48.9338, 2.2655, 450], [48.8955, 2.2166, 400], [48.9290, 2.2930, 600], [48.9060, 2.2718, 250], [48.8640, 2.2480, 900], [48.8462, 2.2530, 600]], pool: ['sylvaron', 'automnal', 'vergerox', 'potagor', 'roncegarde', 'aigrette'] },
  { id: 'seine', i: '🌊', name: 'Au bord de la Seine', how: 'Sur les quais et les ponts', places: [[48.8990, 2.2470, 350], [48.9160, 2.2570, 350], [48.8800, 2.2560, 350], [48.8580, 2.2950, 400]], pool: ['peniroc', 'canettor', 'mousserak', 'mareon'] },
].map(z => ({ ...z, pool: z.pool.filter(s => SPECIES[s]) }));

let pos = null, rain = false, rainAt = 0, rainPos = null;
const dist = (a, b, c, d) => { const R = 6371e3, r = x => x * Math.PI / 180, x = r(d - b) * Math.cos(r((a + c) / 2)), y = r(c - a); return Math.hypot(x, y) * R };
const near = (p, [la, ln, rad]) => p && dist(p.lat, p.lng, la, ln) <= rad;

export function active() {
  if (/(^|[?&#])demo\b/.test(location.search + location.hash)) return ZONES.slice();
  const h = new Date().getHours(), out = [];
  for (const z of ZONES) {
    if (z.id === 'nuit' ? (h >= 21 || h < 6) : z.id === 'pluie' ? rain : z.place ? near(pos, z.place) : z.places ? z.places.some(p => near(pos, p)) : false) out.push(z);
  }
  return out;
}

async function checkRain() {
  if (!pos || (Date.now() - rainAt < 15 * 60e3 && rainPos && dist(pos.lat, pos.lng, rainPos.lat, rainPos.lng) < 3000)) return;
  rainAt = Date.now(); rainPos = { ...pos };
  try {
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${pos.lat.toFixed(3)}&longitude=${pos.lng.toFixed(3)}&current=precipitation,rain,showers,weather_code`).then(r => r.json());
    const c = r.current || {}; rain = (c.precipitation || 0) > 0 || (c.rain || 0) > 0 || (c.showers || 0) > 0 || [51, 53, 55, 61, 63, 65, 80, 81, 82, 95, 96, 99].includes(c.weather_code);
  } catch { }
  render();
}

// Called right after a Mal is found. May swap it for a zone Mal.
export function maybeRare(sp, rarity) {
  const zs = active().filter(z => z.pool.length);
  if (!zs.length || Math.random() > .35) return { sp, rarity, zone: null };
  const z = zs[Math.floor(Math.random() * zs.length)], s = z.pool[Math.floor(Math.random() * z.pool.length)];
  return { sp: s, rarity: Math.max(3, Math.min(4, rarity + 1)), zone: z };
}

function render() {
  let el = document.getElementById('rarezone');
  if (!el) { el = document.createElement('button'); el.id = 'rarezone'; el.onclick = openSheet; document.body.append(el) }
  const a = active();
  el.className = a.length ? 'on' : '';
  el.innerHTML = a.length ? `${a.map(z => z.i).join('')} Zone rare` : '✦ Zones rares';
}

function openSheet() {
  const a = new Set(active().map(z => z.id));
  const s = document.getElementById('sheet');
  s.innerHTML = `<div class="sh-h"><div class="k">Zones rares</div><button class="x" onclick="document.getElementById('sheet').classList.add('hide')">✕</button></div>
  <div class="pn" style="font-size:13px;color:var(--mut)">Certains Mals ne sortent que dans des conditions précises. Quand une zone est active, scanne des objets : tu as plus de chances de tomber sur eux, et ils sont plus rares.</div>
  ${ZONES.map(z => `<div class="pn rz-z ${a.has(z.id) ? 'on' : ''}"><div class="row" style="justify-content:space-between"><b>${z.i} ${z.name}</b><span class="rz-st">${a.has(z.id) ? 'ACTIVE' : 'inactive'}</span></div>
  <div style="font-size:12px;color:var(--mut);margin:4px 0 8px">${z.how}</div>
  <div class="row" style="gap:6px;flex-wrap:wrap">${z.pool.map(sp => `<img src="img/${sp}.webp" title="${SPECIES[sp].name}" style="width:44px;height:44px;object-fit:contain;${a.has(z.id) ? '' : 'filter:brightness(0) drop-shadow(0 0 4px #d4af3788)'}">`).join('')}</div></div>`).join('')}`;
  s.classList.remove('hide');
}

export function initRares() {
  const st = document.createElement('style');
  st.textContent = `#rarezone{position:fixed;left:12px;top:calc(env(safe-area-inset-top) + 52px);z-index:6;background:rgba(10,10,12,.72);color:#d4af37;border:1px solid #d4af3766;border-radius:999px;padding:6px 11px;font:600 12px Manrope,system-ui;letter-spacing:.5px;backdrop-filter:blur(8px)}
#rarezone.on{color:#111;background:linear-gradient(90deg,#f6e27a,#d4af37);box-shadow:0 0 14px #f6e27a99;animation:rzp 1.6s ease-in-out infinite}
@keyframes rzp{50%{box-shadow:0 0 26px #f6e27a}}
.rz-z.on{border-color:#f6e27a;box-shadow:0 0 12px #f6e27a55}.rz-st{font-size:11px;letter-spacing:1px;color:var(--mut)}.rz-z.on .rz-st{color:#f6e27a;font-weight:700}`;
  document.head.append(st);
  render();
  if (navigator.geolocation) navigator.geolocation.watchPosition(p => { pos = { lat: p.coords.latitude, lng: p.coords.longitude }; render(); checkRain() }, () => {}, { enableHighAccuracy: false, maximumAge: 60000 });
  setInterval(() => { render(); checkRain() }, 60e3);
}
