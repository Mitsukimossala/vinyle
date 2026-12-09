/* PoteDex · Combat détecté (self-contained module)
   initCombat(ctx) once after boot; call combatTick() is automatic (15 s) while the main AR screen is shown.
   ctx = { rpc, key:()=>KEY, me:()=>ME, toast, esc, img, SPECIES, isMain:()=>!!document.querySelector('#spotbar'),
           launchBattle:(opp)=>{} }   // opp = { id, name, team:[catch rows] }  -> start the existing AR battle */
let C, pos = null, geoId = null, tickT = null, peerT = null, duel = null, ignored = new Map(), lastNear = '', ac = null, compass = null;
const $ = s => document.querySelector(s);
const NEAR_POLL = 15000, PEER_POLL = 4000;

export function initCombat(ctx) {
  C = ctx;
  addEventListener('touchstart', unlockAudio, { once: true, passive: true });
  addEventListener('deviceorientation', e => { if (e.webkitCompassHeading != null) compass = e.webkitCompassHeading; else if (e.alpha != null && e.absolute) compass = 360 - e.alpha });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) tick() });
  tick();
}
function unlockAudio() { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume() } catch {} }
function beep(pattern = [880, 1320]) {
  navigator.vibrate?.([80, 60, 160]);
  if (!ac) return; let t = ac.currentTime;
  for (const f of pattern) { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.25, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + .18); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + .2); t += .16 }
}
function geo() {
  if (geoId !== null || !navigator.geolocation) return;
  geoId = navigator.geolocation.watchPosition(p => { const first = !pos; pos = { lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy }; if (first) tick() }, () => {}, { enableHighAccuracy: true, maximumAge: 5000 });
}
function stopGeo() { if (geoId !== null) navigator.geolocation.clearWatch(geoId); geoId = null; pos = null }

export async function tick() {
  clearTimeout(tickT); tickT = setTimeout(tick, NEAR_POLL);
  const me = C.me(); if (!me || me.status !== 'active' || document.hidden) return;
  if (!me.loc_share || me.ghost) { if (!duel) stopGeo(); return }   // opt-in only
  geo(); if (!pos) return;
  let r; try { r = await C.rpc('pd_presence', { p_key: C.key(), p_lat: pos.lat, p_lng: pos.lng }) } catch { return }
  handleDuel(r.duel);
  if (duel?.status === 'pending') { clearTimeout(tickT); tickT = setTimeout(tick, 4000) }
  if (duel) return;
  const now = Date.now(); for (const [k, v] of ignored) if (v < now) ignored.delete(k);
  const near = r.near.filter(n => !ignored.has(n.id));
  const sig = near.map(n => n.id).sort().join();
  if (near.length && sig !== lastNear && C.isMain()) showDetected(near);
  if (!near.length) $('#cd-alert')?.remove();
  lastNear = sig;
}

/* ---- 1. "Un dresseur est dans le coin" (no position, no distance, no direction) ---- */
function showDetected(near) {
  beep();
  overlay(`<div class="cd-radar"><i></i><i></i><i></i><b>⚔️</b></div>
    <div class="k">Combat détecté</div><h2>UN DRESSEUR EST DANS LE COIN</h2>
    <p class="cd-sub">Sa position reste secrète tant que vous n'avez pas accepté tous les deux.</p>
    <div class="cd-list">${near.map(n => `<div class="cd-it"><b>${C.esc(n.name)}</b><span>Niv. ${n.lvl}</span><button class="btn" onclick="cdChallenge('${n.id}')">DÉFIER</button></div>`).join('')}</div>
    <button class="btn ghost" onclick="cdIgnore()">IGNORER</button>`);
  window.cdIgnore = () => { near.forEach(n => ignored.set(n.id, Date.now() + 10 * 60000)); closeOverlay() };
}
window.cdChallenge = async id => {
  try { const r = await C.rpc('pd_challenge', { p_key: C.key(), p_to: id }); closeOverlay(); handleDuel(r.duel); C.toast('Défi envoyé ⚔️') }
  catch (e) { C.toast(C.esc(e.message)) }
};

/* ---- 2. duel state machine ---- */
function handleDuel(d) {
  const prev = duel; duel = d && ['pending', 'accepted'].includes(d.status) ? d : null;
  if (!duel) { if (prev) endMeet(prev.status === 'accepted' ? 'Partage de position arrêté.' : null); $('#cd-chip')?.remove(); return }
  if (duel.status === 'pending' && !duel.mine) { if (!prev || prev.id !== duel.id) incoming(duel) }
  else if (duel.status === 'pending' && duel.mine) chip(`Défi envoyé à <b>${C.esc(duel.other.name)}</b>…`, 'Annuler')
  else if (duel.status === 'accepted' && !peerT) startMeet();
}
function incoming(d) {
  beep([660, 990, 1320]);
  overlay(`<div class="cd-radar"><i></i><i></i><i></i><b>⚔️</b></div>
    <div class="k">Défi reçu</div><h2>${C.esc(d.other.name.toUpperCase())} TE DÉFIE !</h2>
    <p class="cd-sub">Si tu acceptes, vous verrez la position l'un de l'autre pendant 15 min max, pour vous rejoindre. Personne d'autre ne la voit.</p>
    <div class="row"><button class="btn ghost" onclick="cdAnswer(false)">REFUSER</button><button class="btn" onclick="cdAnswer(true)">ACCEPTER</button></div>
    <button class="cd-link" style="margin-top:12px;background:none;border:0;color:#ff8a8a;font-size:13px;text-decoration:underline" onclick="cdAnswer(false);blockUser('${d.other.id}','${C.esc(d.other.name)}')">Bloquer / signaler ce dresseur</button>`);
}
window.cdAnswer = async ok => {
  const d = duel; closeOverlay(); if (!d) return;
  try { await C.rpc('pd_duel_answer', { p_key: C.key(), p_duel: d.id, p_ok: ok }); if (ok) { duel = { ...d, status: 'accepted' }; startMeet() } else duel = null }
  catch (e) { C.toast(C.esc(e.message)); duel = null }
};
window.cdStop = async () => {
  const d = duel; duel = null; endMeet(d?.status === 'accepted' ? 'Partage de position arrêté.' : 'Défi annulé.'); $('#cd-chip')?.remove();
  if (d) try { await C.rpc('pd_duel_end', { p_key: C.key(), p_duel: d.id, p_done: false }) } catch {}
};

/* ---- 3. meet-up: arrow + distance, 15 min max, then launch the AR battle ---- */
let meetEl = null, peer = null, team = [], other = null, exp = 0;
function startMeet() {
  $('#cd-chip')?.remove(); closeOverlay(); geo();
  if (!meetEl) {
    meetEl = document.createElement('div'); meetEl.id = 'cd-meet';
    meetEl.innerHTML = `<div class="cd-top"><div class="k">Défi accepté</div><b id="cd-who"></b><small>Position partagée entre vous deux · <span id="cd-t">15:00</span></small></div>
      <div class="cd-arrow"><svg viewBox="0 0 100 100"><defs><linearGradient id="cdg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6cf"/><stop offset=".5" stop-color="#f6e27a"/><stop offset="1" stop-color="#8a6415"/></linearGradient></defs><filter id="cdb" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="5"/></filter><path d="M50 6 L84 74 L50 58 L16 74 Z" fill="#d4af37" opacity=".8" filter="url(#cdb)"/><path d="M50 6 L84 74 L50 58 L16 74 Z" fill="url(#cdg)" stroke="#0b0b0d" stroke-width="3"/></svg></div>
      <div class="cd-dist" id="cd-d">…</div>
      <div class="cd-bot"><button class="btn" id="cd-go" disabled>Rapproche-toi pour combattre</button><button class="btn red" onclick="cdStop()">ARRÊTER LE PARTAGE</button></div>`;
    document.body.append(meetEl);
  }
  beep([990, 1320]); peerPoll();
  clearInterval(startMeet.i); startMeet.i = setInterval(() => meetEl ? render() : clearInterval(startMeet.i), 150);
}
async function peerPoll() {
  clearTimeout(peerT); peerT = setTimeout(peerPoll, PEER_POLL);
  if (!duel || !pos) return;
  let r; try { r = await C.rpc('pd_duel_peer', { p_key: C.key(), p_duel: duel.id, p_lat: pos.lat, p_lng: pos.lng }) } catch { return }
  if (r.status !== 'accepted') { duel = null; return endMeet(r.status === 'done' ? null : 'Le défi est terminé.') }
  peer = r.peer; team = r.team; other = r.other; exp = Date.parse(r.expires_at);
  const w = $('#cd-who'); if (w) w.textContent = `Rejoins ${other.name}`;
}
function render() {
  const left = Math.max(0, exp - Date.now()), t = $('#cd-t');
  if (t && exp) t.textContent = `${String(Math.floor(left / 60000)).padStart(2, '0')}:${String(Math.floor(left / 1000) % 60).padStart(2, '0')}`;
  if (exp && left <= 0) { window.cdStop(); return }
  if (!peer || !pos) return;
  const R = 6371000, r = Math.PI / 180, dLat = (peer.lat - pos.lat) * r, dLng = (peer.lng - pos.lng) * r * Math.cos((peer.lat + pos.lat) / 2 * r);
  const dist = Math.round(R * Math.hypot(dLat, dLng)), brg = (Math.atan2(dLng, dLat) / r + 360) % 360;
  const rot = compass == null ? brg : brg - compass;
  const a = meetEl?.querySelector('.cd-arrow'); if (a) { a.style.transform = `rotateX(50deg) rotate(${rot}deg)`; a.style.opacity = dist <= 15 ? 0 : 1 }
  const d = $('#cd-d'); if (d) d.innerHTML = dist <= 15 ? 'VOUS Y ÊTES !' : `${dist} m${peer.age > 30 ? ' <small>(il y a ' + peer.age + ' s)</small>' : ''}`;
  const go = $('#cd-go'); const ok = dist <= 25 && team.length;
  if (go && go.disabled === !!ok) { go.disabled = !ok; go.textContent = ok ? '⚔️ LANCER LE COMBAT' : 'Rapproche-toi pour combattre'; go.onclick = ok ? fight : null; if (ok) beep([1320, 1760]) }
}
async function fight() {
  const d = duel, o = other, tm = team; duel = null; endMeet(null);
  try { await C.rpc('pd_duel_end', { p_key: C.key(), p_duel: d.id, p_done: true }) } catch {}
  C.launchBattle({ id: o.id, name: o.name, team: tm });
}
function endMeet(msg) {
  clearTimeout(peerT); peerT = null; peer = null; exp = 0; meetEl?.remove(); meetEl = null;
  if (!C.me()?.loc_share) stopGeo();
  if (msg) C.toast(msg);
}

/* ---- ui helpers ---- */
function overlay(html) { closeOverlay(); const e = document.createElement('div'); e.id = 'cd-alert'; e.innerHTML = `<div class="cd-card">${html}</div>`; document.body.append(e) }
function closeOverlay() { $('#cd-alert')?.remove() }
function chip(html, btn) { let e = $('#cd-chip'); if (!e) { e = document.createElement('div'); e.id = 'cd-chip'; document.body.append(e) } e.innerHTML = `<span>${html}</span><button onclick="cdStop()">${btn}</button>` }
