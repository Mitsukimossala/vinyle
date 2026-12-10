// PoteDex · tes lieux habituels, appris sur le téléphone uniquement (grille ~150 m, jamais envoyée au serveur).
const LS = 'pd.habits', OFF = 'pd.habits.off', G = 0.0014; // ~150 m
const cellOf = p => `${Math.round(p.lat / G)}:${Math.round(p.lng / G)}`;
const center = c => { const [i, j] = c.split(':').map(Number); return { lat: i * G, lng: j * G } };
const load = () => { try { return JSON.parse(localStorage.getItem(LS)) || { c: {}, last: null } } catch { return { c: {}, last: null } } };
let H = load(), lastSave = 0;
export const enabled = () => localStorage.getItem(OFF) !== '1';
export function setEnabled(on) { if (on) localStorage.removeItem(OFF); else { localStorage.setItem(OFF, '1'); clear() } }
export function clear() { H = { c: {}, last: null }; localStorage.removeItem(LS) }
// called with each GPS fix (max once / minute counted)
export function record(p) {
  if (!enabled() || !p || (p.acc && p.acc > 120)) return;
  const now = Date.now(); if (now - lastSave < 60000) return; lastSave = now;
  const c = cellOf(p), e = H.c[c] ||= { n: 0, d: 0, day: '' };
  const today = new Date().toLocaleDateString('fr-CA'); e.n++; if (e.day !== today) { e.d++; e.day = today }
  if (H.last && H.last !== c) { const k = H.last + '>' + c; (H.r ||= {})[k] = ((H.r || {})[k] || 0) + 1 } H.last = c;
  // keep it small
  const ks = Object.keys(H.c); if (ks.length > 400) ks.sort((a, b) => H.c[a].d - H.c[b].d).slice(0, 100).forEach(k => delete H.c[k]);
  if (H.r && Object.keys(H.r).length > 600) H.r = Object.fromEntries(Object.entries(H.r).sort((a, b) => b[1] - a[1]).slice(0, 300));
  localStorage.setItem(LS, JSON.stringify(H));
}
// usual places: cells seen on 2+ different days (home, school, work…), best first
export function places(max = 8) {
  return Object.entries(H.c).filter(([, e]) => e.d >= 2).sort((a, b) => b[1].d * 3 + b[1].n / 10 - (a[1].d * 3 + a[1].n / 10)).slice(0, max).map(([c, e]) => ({ cell: c, ...center(c), days: e.d }));
}
// cells on your usual routes (transitions seen 2+ times)
export function routeCells() { const s = new Set(); for (const [k, n] of Object.entries(H.r || {})) if (n >= 2) k.split('>').forEach(c => s.add(c)); return [...s].map(c => ({ cell: c, ...center(c) })) }
// score a spot: higher if near your usual places / routes
export function habitScore(p) {
  let best = 0; const d = (a, b) => Math.hypot(a.lat - b.lat, (a.lng - b.lng) * .66) * 111000;
  for (const q of places(12)) { const x = d(p, q); if (x < 300) best = Math.max(best, 3 - x / 150) }
  for (const q of routeCells()) { const x = d(p, q); if (x < 150) best = Math.max(best, 2 - x / 150) }
  return best;
}
export const learned = () => places().length > 0;
export const summary = () => ({ places: places().length, routes: routeCells().length });
