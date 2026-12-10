// Défis du jour (local, resets each day) + classement de la bande.
const DK = /(^|[?&#])demo\b/.test(location.search + location.hash) ? 'pd.daily.demo' : 'pd.daily';
const POOL = [
  { id: 'catch3', t: 'Capture 3 Mals', ev: 'catch', n: 3 },
  { id: 'catch5', t: 'Capture 5 Mals', ev: 'catch', n: 5 },
  { id: 'scan5', t: 'Scanne 5 objets', ev: 'scan', n: 5 },
  { id: 'win1', t: 'Gagne 1 combat', ev: 'win', n: 1 },
  { id: 'win3', t: 'Gagne 3 combats', ev: 'win', n: 3 },
  { id: 'great', t: 'Fais un lancer Super ou Excellent', ev: 'great', n: 1 },
  { id: 'curve', t: 'Réussis un lancer courbe', ev: 'curve', n: 1 },
  { id: 'rare', t: 'Attrape un Mal en zone rare', ev: 'rare', n: 1 },
  { id: 'first', t: 'Capture un Mal du premier coup', ev: 'first', n: 1 },
];
const today = () => new Date().toLocaleDateString('fr-CA');
const hash = s => { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0 } return h };
function load() {
  const d = today(); let s; try { s = JSON.parse(localStorage.getItem(DK) || 'null') } catch { }
  if (!s || s.day !== d) {
    const h = hash(d), picks = [], pool = POOL.slice();
    let hh = h; while (picks.length < 3 && pool.length) { const c = pool.splice(hh % pool.length, 1)[0]; hh = Math.imul(hh ^ 0x9e37, 16777619) >>> 0; if (!picks.some(id => POOL.find(x => x.id === id).ev === c.ev)) picks.push(c.id) }
    const y = new Date(Date.now() - 864e5).toLocaleDateString('fr-CA'), streak = s && s.day === y && s.done ? s.streak || 0 : 0;
    s = { day: d, ids: picks, p: {}, done: false, streak };
  }
  return s;
}
const save = s => localStorage.setItem(DK, JSON.stringify(s));
let ctx = null;
export function track(ev, n = 1) {
  const s = load(); let changed = false;
  for (const id of s.ids) { const c = POOL.find(x => x.id === id); if (c.ev === ev && (s.p[id] || 0) < c.n) { s.p[id] = Math.min(c.n, (s.p[id] || 0) + n); changed = true; if (s.p[id] >= c.n) ctx?.toast(`🎯 Défi réussi : ${c.t} !`) } }
  if (changed && !s.done && s.ids.every(id => (s.p[id] || 0) >= POOL.find(x => x.id === id).n)) { s.done = true; s.streak = (s.streak || 0) + 1; window.SHOP?.claimDaily(); setTimeout(() => ctx?.toast(`🔥 Les 3 défis du jour sont faits ! Série : ${s.streak} jour${s.streak > 1 ? 's' : ''}`, 3500), 1600) }
  save(s); renderPill();
}
export function progressText() { const s = load(); return `${s.ids.filter(id => (s.p[id] || 0) >= POOL.find(x => x.id === id).n).length}/3` }
export function renderPill() { const e = document.getElementById('dailypill'); if (e) e.textContent = `🎯 Défis ${progressText()}` }
export function openDaily() {
  const s = load();
  const st = window.SHOP?.storyStop?.();
  ctx.sheet(`<div class="sh-h"><div><div class="k">Chaque jour à minuit</div><h2>Défis du jour</h2></div><button class="x" onclick="closeSheet()">✕</button></div>
  ${s.ids.map(id => { const c = POOL.find(x => x.id === id), v = s.p[id] || 0, ok = v >= c.n; return `<div class="pn"><div class="row" style="justify-content:space-between"><b>${ok ? '✅' : '🎯'} ${c.t}</b><span class="k">${v}/${c.n}</span></div><div class="hp" style="margin-top:8px"><i style="width:${v / c.n * 100}%"></i></div></div>` }).join('')}
  <div class="pn">📍 <b>Où les faire :</b> ${st ? ctx.esc(st.name) : 'les PoteStops 🔷 de la Carte'}<br><small style="color:var(--mut)">Hors des PoteStops, 3 Mals par heure max. Les Mals rares sont sur la Carte.</small></div>
  <div class="pn" style="text-align:center"><div class="lb">Série</div><div style="font-size:28px;font-weight:900;color:var(--gold)">🔥 ${s.streak || 0}</div><div style="font-size:12px;color:var(--mut)">jours d'affilée avec les 3 défis faits</div></div>`);
}
export async function openLeaderboard() {
  const { rpc, key, me, esc, img } = ctx; let opp = [];
  try { opp = await rpc('pd_opponents', { p_key: key() }) } catch { }
  const lvl = xp => Math.floor(Math.sqrt((xp || 0) / 100)) + 1, M = me();
  const rows = [{ id: 'me', name: M.name, xp: M.xp, mals: M.catches.length, me: true, sp: (M.catches.find(c => c.starter) || M.catches[0])?.species }, ...opp.map(o => ({ id: o.id, name: o.name, xp: o.xp, mals: o.team?.length || 0, sp: o.team?.[0]?.species }))].sort((a, b) => b.xp - a.xp);
  const medal = i => ['🥇', '🥈', '🥉'][i] || `${i + 1}.`;
  ctx.sheet(`<div class="sh-h"><div><div class="k">Ta bande</div><h2>Classement</h2></div><button class="x" onclick="closeSheet()">✕</button></div>
  <div class="pn list">${rows.map((r, i) => `<div class="it" style="${r.me ? 'border:1px solid var(--gold);border-radius:12px' : ''}"><span style="width:34px;font-size:20px;text-align:center">${medal(i)}</span>${r.sp ? `<img src="${img(r.sp)}" style="width:40px;height:40px;object-fit:contain">` : ''}<div style="flex:1"><b>${esc(r.name)}${r.me ? ' (toi)' : ''}</b><div style="font-size:12px;color:var(--mut)">Niv. ${lvl(r.xp)} · ${r.xp} XP</div></div></div>`).join('')}</div>
  ${opp.length ? '' : '<div class="pn" style="font-size:13px;color:var(--mut)">Ajoute des potes dans ta Bande pour te comparer à eux.</div>'}`);
}
export function initDaily(c) { ctx = c; window.openDaily = openDaily; window.openLeaderboard = openLeaderboard; window.dailyTrack = track }
