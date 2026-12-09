// PoteDex · RAIDS (self-contained module)
// A giant Mal appears at a confirmed real spot. 3+ trainers nearby join, fight it together in AR
// (shared HP, damage computed on the server), then everyone who hit it gets rewards and Orbes de raid.
import { SPECIES, TYPES, img, statsOf } from './data.js';
import { RAID_BOSSES, RAID, STARS } from './raids_data.js';
Object.assign(SPECIES, RAID_BOSSES);            // bosses become normal species (collection, img(), statsOf…)

let C = null;                                   // context from game.js
let near = [], pollT = null, cur = null, poll2 = null, lastEv = 0, bossA = null, markerA = null;

export function initRaids(ctx) {
  C = ctx;
  window.openRaids = openRaids;
  window.raidJoin = join;
  window.raidHit = hit;
  window.raidPotion = potion;
  window.raidLeave = leave;
  window.raidThrow = throwOrb;
  window.raidSpawnHere = spawnHere;
  window.raidPick = id => { C._pick = id; openLobby(C._lobby) };
  return { onMain, onCell, stop };
}

const esc = s => C.esc(s);
const bossName = b => SPECIES[b]?.name || b;
const mmss = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/* ---------- discovery: raids near me ---------- */
async function pollNear() {
  clearTimeout(pollT); pollT = setTimeout(pollNear, 20000);
  const cell = C.cell(); if (!cell || cur) return;
  try { near = await C.rpc('pd_raids_near', { p_key: C.key(), p_cells: C.around(cell) }) } catch { return }
  renderNear();
}
function renderNear() {
  let bar = document.getElementById('raidbar');
  const ui = document.getElementById('ui');
  if (!document.getElementById('spotbar') && !document.querySelector('.dock')) return;
  if (!bar) { bar = document.createElement('div'); bar.id = 'raidbar'; ui?.prepend(bar) }
  const live = near.filter(r => r.state === 'open' || r.state === 'fight' || (r.mine && !r.mine.claimed) || (r.mine && r.mine.tries > 0 && !r.mine.caught));
  bar.innerHTML = live.slice(0, 2).map(r => `<button class="raidchip" onclick="openRaids('${r.id}')">
    <img src="${img(r.boss)}"><span><b>RAID ${STARS(r.stars)}</b><small>${esc(bossName(r.boss))} · ${r.players.length}/${RAID.MIN_PLAYERS} · ${r.state === 'fight' ? 'combat en cours' : r.state === 'open' ? mmss(r.secs_open) : 'récompenses'}</small></span></button>`).join('');
  // AR: the giant far away, with a light pillar, so you can turn towards it
  const r = live.find(x => x.state === 'open' || x.state === 'fight');
  if (r && !markerA) {
    const el = document.createElement('div'); el.className = 'cr raidfar';
    el.innerHTML = `<div class="pillar"></div><div class="bob"><img src="${img(r.boss)}"></div><div class="tag">⚔️ RAID · ${esc(bossName(r.boss))}</div>`;
    el.onclick = () => openRaids(r.id);
    markerA = C.anchor(el, { d: 12, h: 2.6, dyaw: 25 });
  } else if (!r && markerA) { C.unanchor(markerA); markerA = null }
}
function onMain() { cur = null; markerA = null; pollNear() }
function onCell() { if (!cur) pollNear() }
function stop() { clearTimeout(pollT); clearTimeout(poll2); cur = null }

/* ---------- lobby ---------- */
async function openRaids(id) {
  const cell = C.cell();
  if (!id) {
    if (cell) try { near = await C.rpc('pd_raids_near', { p_key: C.key(), p_cells: C.around(cell) }) } catch {}
    const me = C.me();
    C.sheet(`<div class="sh-h"><div><div class="k">Raids</div><h2>Boss géants</h2></div><button class="x" onclick="closeSheet()">✕</button></div>
      ${near.length ? `<div class="pn list">${near.map(r => `<div class="it" onclick="openRaids('${r.id}')"><img src="${img(r.boss)}"><div style="flex:1"><b>${esc(bossName(r.boss))}</b> <span class="stars">${STARS(r.stars)}</span><div style="font-size:12px;color:var(--mut)">Niv. ${r.level} · ${r.players.length} dresseur${r.players.length > 1 ? 's' : ''} · ${r.state === 'fight' ? 'combat en cours' : r.state === 'open' ? 'encore ' + mmss(r.secs_open) : 'fini'}</div></div><span class="tp r5">⚔️</span></div>`).join('')}</div>`
        : `<div class="pn"><p style="margin:0;font-size:14px">Aucun raid autour de toi.</p><p style="margin:6px 0 0;font-size:12.5px;color:var(--mut)">Les boss géants apparaissent sur les lieux éveillés (bancs, fontaines, plantes…), pendant 20 min. Il faut être au moins 3 dresseurs sur place.</p></div>`}
      ${!cell ? `<p style="font-size:12px;color:var(--mut);padding:0 20px">Active ta position pour voir les raids proches.</p>` : ''}
      ${me?.is_admin && cell ? `<div style="padding:0 16px"><button class="btn ghost" onclick="raidSpawnHere()">👑 Admin : faire apparaître un raid ici</button></div>` : ''}`);
    return;
  }
  let r = near.find(x => x.id === id);
  try { r = await C.rpc('pd_raid_state', { p_key: C.key(), p_raid: id }) } catch (e) { return C.toast(esc(e.message)) }
  C._lobby = r;
  if (r.mine && (r.state === 'fight')) return enterFight(r);
  if (r.mine && (r.state === 'won' || r.state === 'lost')) return endScreen(r);
  openLobby(r);
}
function openLobby(r) {
  const me = C.me(), b = SPECIES[r.boss], pick = C._pick || r.mine?.catch || (me.catches.find(c => c.starter) || me.catches[0])?.id;
  C.sheet(`<div class="sh-h"><div><div class="k">Raid ${STARS(r.stars)}</div><h2>${esc(b.name)}</h2></div><button class="x" onclick="closeSheet()">✕</button></div>
    <div class="raidhero"><div class="raidring"></div><img src="${img(r.boss)}"><span class="tp" style="background:${TYPES[b.type].c}">${TYPES[b.type].i} ${b.type}</span><span class="lvl">Niv. ${r.level}</span></div>${window.arLink ? `<div style="text-align:center;margin:8px 0">${window.arLink(r.boss)}</div>` : ''}
    <div class="pn"><div class="lb">Dresseurs · ${r.players.length}/${RAID.MIN_PLAYERS} minimum</div>
      <div class="squad">${r.players.map(p => `<div class="sq"><img src="${img(p.species)}"><b>${esc(p.name)}</b><small>Niv. ${p.level}</small></div>`).join('')}${Array.from({ length: Math.max(0, RAID.MIN_PLAYERS - r.players.length) }, () => `<div class="sq empty"><i>?</i><b>En attente</b></div>`).join('')}</div>
      <p style="font-size:12.5px;color:var(--mut);margin:10px 0 0">${r.state === 'fight' ? 'Le combat a commencé : rejoins vite !' : `Le combat se lance dès que ${RAID.MIN_PLAYERS} dresseurs ont rejoint. Le raid disparaît dans ${mmss(r.secs_open)}.`}</p></div>
    ${r.state === 'open' || r.state === 'fight' ? `<div class="pn"><div class="lb">Ton Mal</div><div style="display:flex;gap:8px;overflow-x:auto">${me.catches.map(c => `<button class="cc ${c.id === pick ? 'r5b' : ''}" style="flex:none;width:96px;color:var(--fg)" onclick="raidPick('${c.id}')"><img src="${img(c.species)}" style="height:60px"><div style="font-size:11px;font-weight:800">${esc(c.nickname || SPECIES[c.species]?.name)}<br>Niv. ${c.level}</div></button>`).join('')}</div></div>
    <div style="padding:0 16px 10px"><button class="btn" onclick="raidJoin('${r.id}','${pick}')">${r.mine ? '✓ Prêt · changer de Mal' : '⚔️ Rejoindre le raid'}</button>
    ${r.mine && r.state === 'open' ? `<button class="btn ghost" style="margin-top:8px" onclick="raidLeave('${r.id}')">Quitter</button>` : ''}</div>` : ''}`);
  clearTimeout(poll2);
  if (r.mine && r.state === 'open') poll2 = setTimeout(async () => { if (!document.querySelector('.raidhero')) return; try { const s = await C.rpc('pd_raid_state', { p_key: C.key(), p_raid: r.id }); C._lobby = s; s.state === 'fight' ? enterFight(s) : openLobby(s) } catch {} }, 2500);
}
async function join(id, catchId) {
  try {
    const r = await C.rpc('pd_raid_join', { p_key: C.key(), p_raid: id, p_catch: catchId, p_cell: C.cell() });
    C._lobby = r; navigator.vibrate?.(30);
    r.state === 'fight' ? enterFight(r) : openLobby(r);
  } catch (e) { C.toast(esc(e.message)) }
}
async function leave(id) { try { await C.rpc('pd_raid_leave', { p_key: C.key(), p_raid: id }) } catch {} C.sheet(null); C.screenMain() }
async function spawnHere() {
  try { const r = await C.rpc('pd_raid_spawn', { p_key: C.key(), p_cell: C.cell(), p_stars: 3 }); near = [r]; openRaids(r.id) } catch (e) { C.toast(esc(e.message)) }
}

/* ---------- the fight (AR) ---------- */
let busy = false, cd = 0;
async function enterFight(r) {
  clearTimeout(poll2); C.sheet(null); await C.askMotion(); await C.startCam(); C.clearWorld(); C.banner(null);
  cur = r; lastEv = 0; busy = false; markerA = null;
  const el = document.createElement('div'); el.className = 'cr raidboss';
  el.innerHTML = `<div class="raidring"></div><div class="bob"><img src="${img(r.boss)}"></div><div class="sh"></div>`;
  bossA = C.anchor(el, { d: 5.5, h: 2.3 });
  const top = document.createElement('div'); top.id = 'raidtop'; document.body.append(top);
  renderFight(r, true);
  C.banner(`RAID · ${esc(bossName(r.boss).toUpperCase())} !`, 'Tapez tous ensemble : ses PV sont partagés');
  setTimeout(() => C.banner(null), 2200);
  loop();
}
function renderFight(r, first) {
  const top = document.getElementById('raidtop'); if (!top) return;
  const pct = r.hp_max ? r.hp / r.hp_max * 100 : 100;
  top.innerHTML = `<div class="bx raidhp"><div class="row" style="justify-content:space-between;font-size:13px;font-weight:900"><span>${esc(bossName(r.boss).toUpperCase())} <span class="stars">${STARS(r.stars)}</span></span><span>⏱ ${mmss(r.secs_fight ?? 0)}</span></div>
    <div class="hp big"><i style="width:${pct}%" class="${pct < 30 ? 'lo' : ''}"></i></div><div class="row" style="justify-content:space-between;font-size:11.5px;color:var(--mut);margin-top:4px"><span>${r.hp} / ${r.hp_max} PV partagés</span><span>${r.players.length} dresseurs</span></div></div>
    <div class="squadbar">${r.players.map(p => `<span class="${p.me ? 'me' : ''} ${p.ko ? 'ko' : ''}"><img src="${img(p.species)}">${esc(p.name.split(' ')[0])}<b>${p.dmg}</b></span>`).join('')}</div>`;
  const m = r.mine, me = C.me(), mc = me.catches.find(c => c.id === m?.catch), s = mc ? SPECIES[mc.species] : null;
  if (!m || !s) return;
  if (first || !document.querySelector('.raidmoves') || document.querySelector('.raidmoves').dataset.ko !== String(m.ko)) {
    C.setUI(`<div class="bx" style="margin-bottom:10px"><div class="row" style="justify-content:space-between;font-size:13px;font-weight:800"><span>${esc((mc.nickname || s.name).toUpperCase())} <span style="color:var(--mut);font-weight:600">${TYPES[s.type].i} Niv. ${mc.level}</span></span><span class="v" id="rmyv">${m.hp}/${m.hp_max}</span></div><div class="hp" style="margin-top:6px"><i id="rmyhp" style="width:${m.hp / m.hp_max * 100}%"></i></div></div>
      <div class="moves raidmoves" data-ko="${m.ko}">${m.ko ? `<div class="bx" style="grid-column:1/-1;text-align:center;font-weight:800">K.O. ! Ton Mal se relève dans quelques secondes…</div>` : s.moves.map((mv, k) => `<button class="mv" onclick="raidHit(${k})">${mv.n}<span style="color:${TYPES[mv.t].c}">${TYPES[mv.t].i}${mv.p}</span></button>`).join('')}</div>
      <div class="row" style="margin-top:8px"><button class="btn ghost" style="padding:10px;font-size:13px" onclick="raidPotion()">🧪 Potion (${me.potions})</button><button class="btn ghost" style="padding:10px;font-size:13px" onclick="raidQuit()">Sortir</button></div>`);
  } else {
    const v = document.getElementById('rmyv'), b = document.getElementById('rmyhp');
    if (v) v.textContent = `${m.hp}/${m.hp_max}`; if (b) { b.style.width = m.hp / m.hp_max * 100 + '%'; b.classList.toggle('lo', m.hp / m.hp_max < .3) }
  }
}
window.raidQuit = () => { cleanup(); C.screenMain() };
function cleanup() { clearTimeout(poll2); document.getElementById('raidtop')?.remove(); if (bossA) C.unanchor(bossA); bossA = null; cur = null; C.clearWorld(); C.banner(null) }
function bossXY() { const i = bossA?.el.querySelector('img'); return i ? C.center(i) : [C.W() / 2, C.H() * .35] }
// other trainers' hits arrive through the event feed
function playEvents(r) {
  const ev = (r.events || []).slice().reverse(); const n = r.events?.length || 0;
  const total = (r.players || []).reduce((a, p) => a + p.dmg, 0);
  if (cur && cur._tot != null && total > cur._tot) {
    const theirs = ev.filter(e => e.kind === 'hit' && !(r.players.find(p => p.me)?.name === e.who)).slice(-3);
    theirs.forEach((e, i) => setTimeout(() => { const [x, y] = bossXY(); C.burst(x + (Math.random() - .5) * 90, y + (Math.random() - .5) * 60, 'gold', 14); C.floatText(x + (Math.random() - .5) * 120, y - 20, `<small style="font-size:13px">${esc(e.who)}</small> -${e.dmg}`, 'dmg other') }, i * 260));
  }
  if (cur) cur._tot = total;
}
async function loop() {
  clearTimeout(poll2); if (!cur) return;
  try {
    const r = await C.rpc('pd_raid_state', { p_key: C.key(), p_raid: cur.id });
    playEvents(r); cur = Object.assign(cur, r);
    if (r.state !== 'fight') return finish(r);
    renderFight(r);
  } catch {}
  poll2 = setTimeout(loop, RAID.POLL_MS);
}
async function hit(k) {
  if (busy || !cur) return; const now = Date.now(); if (now < cd) return;
  busy = true; cd = now + 1150;
  document.querySelectorAll('.raidmoves .mv').forEach(b => { b.disabled = true; setTimeout(() => b.disabled = false, 1150) });
  const me = C.me(), mc = me.catches.find(c => c.id === cur.mine?.catch), mv = SPECIES[mc.species].moves[k];
  C.moveName(mv.n);
  try {
    const r = await C.rpc('pd_raid_hit', { p_key: C.key(), p_raid: cur.id, p_move: k });
    if (r.hit) {
      const [x, y] = bossXY(); C.burst(x, y, mv.fx, 40); C.screenShake();
      const t = bossA?.el.querySelector('.bob'); if (t) { t.classList.remove('hit'); void t.offsetWidth; t.classList.add('hit') }
      C.floatText(x, y - 40, '-' + r.hit);
      if (r.counter) setTimeout(() => { C.flash('#ff4d4d55'); C.floatText(C.W() * .25, C.H() - 300, '-' + r.counter, 'dmg hurt'); navigator.vibrate?.([30, 40, 30]) }, 450);
    }
    cur._tot = (r.players || []).reduce((a, p) => a + p.dmg, 0); cur = Object.assign(cur, r);
    if (r.state !== 'fight') { busy = false; return finish(r) }
    renderFight(r);
  } catch (e) { C.toast(esc(e.message)) }
  busy = false;
}
async function potion() {
  try { const r = await C.rpc('pd_raid_potion', { p_key: C.key(), p_raid: cur.id }); await C.refresh(); cur = Object.assign(cur, r); C.burst(80, C.H() - 260, 'leaf', 30); renderFight(r, true) } catch (e) { C.toast(esc(e.message)) }
}

/* ---------- end, rewards, catch ---------- */
async function finish(r) {
  clearTimeout(poll2);
  const won = r.state === 'won';
  if (won && bossA) { const [x, y] = bossXY(); C.burst(x, y, 'gold', 90); C.flash('#f6e27a88'); bossA.el.animate([{ opacity: 1, transform: 'scale(1)' }, { opacity: .15, transform: 'scale(.55) translateY(60px)' }], { duration: 900, fill: 'forwards' }) }
  C.banner(won ? 'BOSS VAINCU !' : 'LE BOSS S\'EST ENFUI…', won ? 'Bravo l\'équipe' : 'Le temps est écoulé');
  await C.sleep(1600); if (bossA) { C.unanchor(bossA); bossA = null } endScreen(r);
}
async function endScreen(r) {
  document.getElementById('raidtop')?.remove();
  if (r.mine && !r.mine.claimed) { try { r = await C.rpc('pd_raid_claim', { p_key: C.key(), p_raid: r.id }); await C.refresh() } catch (e) { C.toast(esc(e.message)) } }
  cur = r; const rw = r.reward, won = r.state === 'won';
  const rank = r.players.map(p => `<div class="it"><img src="${img(p.species)}"><div style="flex:1"><b>${esc(p.name)}</b>${p.me ? ' <span class="tp r5">toi</span>' : ''}</div><b style="color:var(--g2)">${p.dmg} dégâts</b></div>`).join('');
  C.banner(null);
  C.setUI(`<div class="pn" style="margin:0 0 10px">
      <div class="lb">${won ? 'Récompenses du raid' : 'Raid perdu'}</div>
      ${rw ? `<div class="rewards"><span>+${rw.xp} XP</span>${rw.orbs ? `<span><img src="img/poteorb.webp">+${rw.orbs}</span>` : ''}${rw.potions ? `<span>🧪 +${rw.potions}</span>` : ''}${rw.top ? '<span>👑 Top dégâts</span>' : ''}</div>` : ''}
      <div class="list" style="max-height:28vh;overflow:auto">${rank}</div></div>
    ${won && r.mine && !r.mine.caught && r.mine.tries > 0 ? `<button class="btn" onclick="raidThrow()">✦ Lancer une Orbe de raid (${r.mine.tries})</button>` : ''}
    ${won && r.mine?.caught ? `<div class="bx" style="text-align:center;font-weight:900;color:var(--g2)">${esc(bossName(r.boss))} a rejoint ta collection !</div>` : ''}
    ${won && r.mine && !r.mine.caught && r.mine.tries === 0 ? `<div class="bx" style="text-align:center">${esc(bossName(r.boss))} s'est échappé… Prochaine fois !</div>` : ''}
    <div class="row" style="margin-top:8px"><button class="btn ghost" onclick="raidQuit();openCollection()">Collection</button><button class="btn ghost" onclick="raidQuit()">Continuer</button></div>`);
  if (won && !bossA) {             // re-show the (weakened) boss so the catch happens in AR
    const el = document.createElement('div'); el.className = 'cr raidboss tired';
    el.innerHTML = `<div class="raidring"></div><div class="bob"><img src="${img(r.boss)}"></div><div class="sh"></div>`;
    bossA = C.anchor(el, { d: 5.5, h: 1.9 });
  }
}
async function throwOrb() {
  if (busy || !cur) return; busy = true;
  const o = document.createElement('img'); o.src = 'img/poteorb.webp'; o.className = 'raidorb'; document.body.append(o);
  const [x, y] = bossXY();
  await o.animate([{ left: C.W() / 2 - 40 + 'px', top: C.H() - 140 + 'px', transform: 'scale(1) rotate(0)' }, { left: x - 30 + 'px', top: y - 130 + 'px', transform: 'scale(.7) rotate(400deg)', offset: .6 }, { left: x - 25 + 'px', top: y - 20 + 'px', transform: 'scale(.5) rotate(720deg)' }], { duration: 900, easing: 'cubic-bezier(.3,.6,.4,1)', fill: 'forwards' }).finished;
  C.flash('#f6e27a66'); C.burst(x, y, 'gold', 50); bossA?.el.animate([{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(.2)' }], { duration: 400, fill: 'forwards' });
  let r; try { r = await C.rpc('pd_raid_throw', { p_key: C.key(), p_raid: cur.id }) } catch (e) { o.remove(); busy = false; return C.toast(esc(e.message)) }
  for (let i = 0; i < 3; i++) { await o.animate([{ transform: 'scale(.5) rotate(-18deg)' }, { transform: 'scale(.5) rotate(18deg)' }, { transform: 'scale(.5) rotate(0)' }], { duration: 420 }).finished; await C.sleep(220); if (!r.caught && i === 1 && Math.random() < .5) break }
  if (r.caught) { C.burst(x, y, 'gold', 90); C.banner('CAPTURÉ !', `${esc(bossName(cur.boss))} rejoint ta collection`); navigator.vibrate?.([40, 60, 120]); bossA && C.unanchor(bossA); bossA = null; await C.refresh() }
  else { C.burst(x, y, 'hit', 30); C.banner('IL S\'ÉCHAPPE !', r.mine.tries ? `Encore ${r.mine.tries} Orbe${r.mine.tries > 1 ? 's' : ''} de raid` : 'Plus d\'Orbes de raid'); bossA?.el.animate([{ opacity: 0, transform: 'scale(.2)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 500, fill: 'forwards' }) }
  o.remove(); await C.sleep(1400); C.banner(null); busy = false; endScreen(r);
}
