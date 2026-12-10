import { initCards } from './cards.js';
import { initStory } from './histoire.js';
import { initMap } from './map.js';
import { initCombat } from './combat.js';
import { initPvp } from './pvp.js';
import { initRaids } from './raids.js';
import { initTrades } from './echanges.js';
import { loadMobileNet, classifyExtra, fromExtra, EXTRA_OBJECTS } from './extra.js';
import { POOL } from './data.js';
import { initRares, maybeRare } from './rares.js';
import { DEMO, demoRpc, demoBadge } from './demo.js';
import { initShop } from './boutique.js';
import { initDaily, renderPill as dailyPill } from './daily.js';
import { armThrow, autoThrow, disarm as disarmThrow, takeOrb, hideTarget, SFX, popText } from './throw.js';
import { SPECIES, STARTERS, TYPES, mult, fromObject, rollRarity, rollStats, statsOf, img, RARITY, FR, PERMA, spotSpecies, EVO } from './data.js';

/* ============ API (Supabase RPC, publishable key only) ============ */
const SB = 'https://rbuxtuftbcmesobxdawz.supabase.co', PK = 'sb_publishable_d-A7OMACyAEkLOv_BYaWeA_DdKNUv3K';
async function rpc(fn, args = {}) {
  if (DEMO) return demoRpc(fn, args);
  const r = await fetch(`${SB}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { apikey: PK, 'Content-Type': 'application/json' }, body: JSON.stringify(args) });
  const j = await r.json().catch(() => null);
  if (!r.ok) throw new Error(j?.message || 'Erreur réseau');
  return j;
}
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const toast = (t, ms = 2400) => { const e = $('#toast'); e.innerHTML = t; e.style.display = 'block'; clearTimeout(toast.h); toast.h = setTimeout(() => e.style.display = 'none', ms) };
const W = () => innerWidth, H = () => innerHeight;
const TEST = location.search.includes('test');

const ck = () => (document.cookie.match(/(?:^|; )pdk=([a-f0-9]{20,})/) || [])[1];
let KEY = DEMO ? 'demo' : (localStorage.getItem('pd.key') || ck() || null), ME = null;
function saveKey(k) { if (DEMO) return; try { localStorage.setItem('pd.key', k); const ks = JSON.parse(localStorage.getItem('pd.keys') || '[]'); if (!ks.includes(k)) { ks.push(k); localStorage.setItem('pd.keys', JSON.stringify(ks.slice(-5))) } } catch { } document.cookie = `pdk=${k}; path=/; max-age=31536000; SameSite=Lax; Secure` }
if (KEY && !DEMO) saveKey(KEY);
async function refresh() { ME = await rpc('pd_me', { p_key: KEY }); renderHud(); return ME }
const lvlOf = xp => Math.floor(Math.sqrt(xp / 100)) + 1;

/* ============ Camera + orientation (AR) ============ */
let camOn = false, camP = null, camFacing = localStorage.getItem('pd.facing') || 'environment';
// One camera stream at a time (iOS): concurrent calls share the same in-flight request instead of opening a 2nd stream.
function startCam() {
  const v = $('#cam');
  if (camOn && v.srcObject && v.srcObject.getVideoTracks().some(t => t.readyState === 'live')) return Promise.resolve();
  return camP ||= (async () => {
    try {
      v.srcObject?.getTracks().forEach(t => t.stop());
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: camFacing }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
      v.srcObject = s; await v.play().catch(() => { }); camOn = true;
      s.getVideoTracks()[0]?.addEventListener('ended', () => { camOn = false });
    } catch { toast('Autorise la caméra dans Safari pour jouer en AR') }
    finally { camP = null }
  })();
}
window.flipCam = async () => { camFacing = camFacing === 'user' ? 'environment' : 'user'; localStorage.setItem('pd.facing', camFacing); const v = $('#cam'); v.srcObject?.getTracks().forEach(t => t.stop()); v.srcObject = null; camOn = false; camP = null; await startCam(); toast(camFacing === 'user' ? '🤳 Caméra avant' : '📷 Caméra arrière', 1400) };
// iOS pauses/kills the camera when the app goes to background: restart it on return.
document.addEventListener('visibilitychange', () => { if (!document.hidden && camOn && !window._selfie) { const t = $('#cam').srcObject?.getVideoTracks()[0]; if (!t || t.readyState !== 'live') { camOn = false; startCam() } else $('#cam').play().catch(() => { }) } });
let yaw = 0, pitch = 60, hasOri = false;
function onOri(e) {
  if (e.webkitCompassHeading != null) yaw = e.webkitCompassHeading; else if (e.alpha != null) yaw = 360 - e.alpha;
  if (e.beta != null) pitch = e.beta; hasOri = true;
}
async function askMotion() {
  try { if (typeof DeviceOrientationEvent !== 'undefined' && DeviceOrientationEvent.requestPermission) await DeviceOrientationEvent.requestPermission() } catch {}
  addEventListener('deviceorientation', onOri);
}
// An anchored thing: {el, yaw0, size, y0}. Rendered each frame relative to phone yaw/pitch.
const anchors = new Set();
function anchor(el, opts = {}) { const a = { el, yaw0: yawS + (opts.dyaw || 0), d: opts.d ?? 1.25 / (opts.size ?? .6), h: opts.h ?? .75, flat: !!opts.flat }; anchors.add(a); $('#world').append(el); place(a); return a }
function unanchor(a) { anchors.delete(a); a.el.remove() }
function clearWorld() { disarmThrow(); anchors.forEach(unanchor); document.querySelectorAll('.arbtn').forEach(e => e.remove()) }
// Virtual ground plane: phone ~1.35 m above the floor; things stand at distance d on a world-locked bearing.
const HFOV = 50, VFOV = 64, CAMH = 1.35, D2R = Math.PI / 180;
let yawS = 0, pitchS = 78;
function place(a) {
  const d = ((yawS - a.yaw0 + 540) % 360) - 180;
  const px = W() / 2 - d * (W() / HFOV);
  const look = 90 - (hasOri ? pitchS : 78);               // degrees the camera looks below the horizon
  const g = Math.atan(CAMH / a.d) / D2R;                  // angle of the ground point below horizon
  const py = H() / 2 + (g - look) * (H() / VFOV);         // feet on the floor
  const hp = Math.atan(a.h / a.d) / D2R * (H() / VFOV);   // apparent height in px, shrinks with distance
  const s = Math.max(40, Math.min(W() * 1.1, hp));
  Object.assign(a.el.style, { width: s + 'px', left: px - s / 2 + 'px', top: (a.flat ? py - s / 2 : py - s * .97) + 'px', zIndex: Math.round(100 - a.d * 10), visibility: Math.abs(d) > HFOV ? 'hidden' : 'visible' });
}
(function loop() {
  const dy = ((yaw - yawS + 540) % 360) - 180; yawS = (yawS + dy * .2 + 360) % 360; pitchS += (pitch - pitchS) * .2;  // low-pass: steady, world-locked
  anchors.forEach(place); requestAnimationFrame(loop)
})();

function creatureEl(sp, label) {
  const d = document.createElement('div'); d.className = 'cr'; d.animate([{ transform: 'scale(.3) rotate(-10deg)' }, { transform: 'scale(1)' }], { duration: 650, easing: 'cubic-bezier(.2,1.6,.4,1)' });
  d.innerHTML = `<div class="bob"><img src="${img(sp)}" alt=""></div><div class="sh"></div>${label ? `<div class="tag">${label}</div>` : ''}`;
  return d;
}

/* ============ FX ============ */
const FXC = { bolt: ['#33d1ff', '#fff', '#f6e27a'], fire: ['#ff6b35', '#ffb347', '#fff2a8'], leaf: ['#6fcf50', '#c5ff8a', '#2e7d32'], water: ['#4aa8ff', '#bfe6ff', '#fff'], hit: ['#fff', '#f6e27a', '#d4af37'], psy: ['#b06cff', '#ffb3ff', '#fff'], wind: ['#a8e0ff', '#fff', '#d0f0ff'], gold: ['#f6e27a', '#d4af37', '#fff'] };
function burst(x, y, kind = 'hit', n = 34) {
  const cols = FXC[kind] || FXC.hit;
  for (let i = 0; i < n; i++) {
    const p = document.createElement('div'); p.className = 'part'; const s = 4 + Math.random() * 10, a = Math.random() * 6.28, v = 60 + Math.random() * 160;
    Object.assign(p.style, { width: s + 'px', height: s + 'px', left: x + 'px', top: y + 'px', background: cols[i % cols.length], boxShadow: `0 0 12px ${cols[0]}` });
    $('#fx').append(p);
    p.animate([{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: `translate(${Math.cos(a) * v}px,${Math.sin(a) * v}px) scale(.2)`, opacity: 0 }], { duration: 600 + Math.random() * 500, easing: 'cubic-bezier(.1,.8,.3,1)' }).onfinish = () => p.remove();
  }
  if (kind === 'bolt') for (let i = 0; i < 3; i++) { const l = document.createElement('div'); l.className = 'part'; Object.assign(l.style, { left: x - 3 + 'px', top: y - 220 + 'px', width: '6px', height: '220px', borderRadius: '3px', background: 'linear-gradient(#fff0,#fff,#33d1ff)', boxShadow: '0 0 20px #33d1ff', transform: `rotate(${-30 + i * 30}deg)`, transformOrigin: '50% 100%' }); $('#fx').append(l); l.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400, delay: i * 80 }).onfinish = () => l.remove() }
}
function flash(c = '#fff') { const f = document.createElement('div'); Object.assign(f.style, { position: 'fixed', inset: 0, background: c, zIndex: 9, pointerEvents: 'none' }); document.body.append(f); f.animate([{ opacity: .7 }, { opacity: 0 }], { duration: 350 }).onfinish = () => f.remove() }
function screenShake() { document.body.classList.remove('shake'); void document.body.offsetWidth; document.body.classList.add('shake'); navigator.vibrate?.(40) }
function floatText(x, y, html, cls = 'dmg') { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; Object.assign(d.style, { left: x + 'px', top: y + 'px', transform: 'translateX(-50%)' }); $('#fx').append(d); setTimeout(() => d.remove(), 1500) }
function moveName(t) { const d = document.createElement('div'); d.className = 'movename'; d.innerHTML = `<b>${esc(t).toUpperCase()} !</b>`; document.body.append(d); setTimeout(() => d.remove(), 1150) }
const center = el => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height * .45] };

/* ============ HUD ============ */
function renderHud() {
  if (!ME || ME.status !== 'active') { $('#hud').innerHTML = ''; return }
  const L = lvlOf(ME.xp), pct = (ME.xp - (L - 1) ** 2 * 100) / ((L ** 2 - (L - 1) ** 2) * 100) * 100;
  $('#hud').innerHTML = `<span class="pill">${esc(ME.name)} · Niv. ${L} <span class="xpb"><i style="width:${pct}%"></i></span></span>
  <span class="row" style="gap:6px"><span class="pill"><img src="img/poteorb.webp">${ME.orbs}</span><span class="pill">🧪 ${ME.potions}</span></span>`;
  window.SHOP?.pill();
}
function setUI(html) { $('#ui').innerHTML = html }
function banner(t, sub) { document.querySelectorAll('.banner').forEach(b => b.remove()); if (!t) return; const b = document.createElement('div'); b.className = 'banner'; b.innerHTML = `<b>${t}</b>${sub ? `<small>${sub}</small>` : ''}`; document.body.append(b) }
function sheet(html) { const s = $('#sheet'); if (html == null) { s.classList.add('hide'); s.innerHTML = ''; return } s.innerHTML = html; s.classList.remove('hide'); s.scrollTop = 0 }
window.closeSheet = () => { stopSelfie?.(); sheet(null); if (!camOn && KEY && ME?.status === 'active') startCam() };


/* ============ Apple AR Quick Look: put the Mal on the real floor (ARKit) ============ */
const QL = document.createElement('a').relList?.supports?.('ar');
function arLink(sp, cta) {
  const t = encodeURIComponent(SPECIES[sp].name), sub = encodeURIComponent(`${TYPES[SPECIES[sp].type].i} ${SPECIES[sp].type} · PoteDex`);
  const href = `3d/${sp}.usdz#allowsContentScaling=${SPECIES[sp].raid ? 0 : 1}&checkoutTitle=${t}&checkoutSubtitle=${sub}${cta ? '&callToAction=' + encodeURIComponent(cta) : ''}`;
  return QL ? `<a rel="ar" class="arbtn" id="arq" href="${href}"><img src="${img(sp)}" style="width:1px;height:1px;opacity:0">🧊 Voir en vrai</a>` : '';
}
window.arLink = arLink;
// Quick Look's action button sends us back with this message
function onQL(fn) { setTimeout(() => { const a = $('#arq'); if (a) a.addEventListener('message', e => { if (e.data === '_apple_ar_quicklook_button_tapped') fn() }, false) }, 0) }

/* ============ Screens ============ */
function screenNoKey() {
  setUI(''); $('#hud').innerHTML = '';
  $('#ui').innerHTML = `<div class="center"><img src="img/poteorb.webp" style="width:120px" class="bob"><h1>POTEDEX</h1><p>Attrape des Mals cachés dans les objets autour de toi, et affronte tes potes en AR.</p>
  <div class="pn" style="text-align:left;width:100%;max-width:340px"><div class="lb">Crée ton dresseur</div>
  <input type="text" id="su-n" placeholder="Pseudo (pas ton vrai nom)" maxlength="20" style="margin-bottom:8px">
  <input type="text" id="su-y" pattern="[0-9]*" placeholder="Année de naissance" inputmode="numeric" min="1900" max="2026">
  <label style="display:flex;gap:10px;font-size:12px;line-height:1.4;text-align:left;color:var(--mut);margin-top:10px;align-items:flex-start"><input type="checkbox" id="su-ok" style="width:18px;height:18px;flex:none;margin-top:1px"><span>J'ai 15 ans ou plus et j'accepte les <a href="confidentialite.html" target="_blank" style="color:var(--g2)">règles et la confidentialité</a>.</span></label>
  <button class="btn" style="margin-top:12px" onclick="signup()">Entrer dans le PoteDex</button></div>
  <div class="pn" style="text-align:left;width:100%;max-width:340px"><div class="lb">Déjà dresseur ? Se connecter</div>
  <input type="text" id="li-n" placeholder="Ton pseudo" maxlength="20" style="margin-bottom:8px" autocomplete="username">
  <input type="text" id="li-d" inputmode="numeric" placeholder="JJ/MM/AAAA" maxlength="10" style="margin-bottom:4px"><small style="color:var(--mut);font-size:11px">Ta date de naissance (à activer avant dans ton Profil)</small>
  <button class="btn ghost" style="margin-top:10px" onclick="loginDob()">Se connecter</button></div>
  <p style="font-size:12px;color:var(--mut)">Ou ouvre ton lien perso.</p></div>`;
}
window.openHabits = () => {
  const H = window.HABITS; if (!H) return toast('Pas encore prêt, réessaie');
  const on = H.enabled(), s = H.summary();
  sheet(`<div class="sh-h"><div><div class="k">Profil</div><h2>Mes lieux habituels</h2></div><button class="x" onclick="openMe()">‹</button></div>
  <div class="pn"><p style="font-size:14px;line-height:1.5">Quand l'appli est ouverte, le jeu retient <b>sur ton téléphone seulement</b> les coins où tu passes souvent (carrés de ~150 m, aucun trajet précis, rien n'est envoyé). Il y place des PoteStops, des Mals et des étapes d'histoire sur ton chemin.</p>
  <p style="margin-top:8px;font-weight:800">${on ? `✓ Activé · ${s.places} lieu(x) habituel(s), ${s.routes} coin(s) de trajet` : 'Désactivé'}</p></div>
  <div style="padding:0 16px;display:grid;gap:10px"><button class="btn ${on ? 'ghost' : ''}" onclick="HABITS.setEnabled(${!on});openHabits()">${on ? 'Désactiver' : 'Activer'}</button>${on ? '<button class="btn red" onclick="HABITS.clear();toast(\'Effacé ✓\');openHabits()">Tout effacer</button>' : ''}</div>`);
};
window.PD_ANY = () => localStorage.getItem('pd.anywhere') === '1';
window.anyTag = () => { let t = document.getElementById('anytag'); if (!PD_ANY()) { t?.remove(); return } if (!t) { t = document.createElement('div'); t.id = 'anytag'; t.textContent = '🌍 Partout'; t.style.cssText = 'position:fixed;left:8px;bottom:calc(8px + env(safe-area-inset-bottom));z-index:9999;background:#000a;color:#f6e27a;font:800 11px Manrope,system-ui;padding:5px 9px;border-radius:999px;border:1px solid #f6e27a66'; t.onclick = () => { if (confirm('Désactiver le mode Partout ?')) { localStorage.removeItem('pd.anywhere'); anyTag(); toast('Mode Partout désactivé') } }; document.body.append(t) } };
setTimeout(anyTag, 500);
const secret = v => { if (v.replace(/\D/g, '') !== '0304') return false; const on = !PD_ANY(); if (on) localStorage.setItem('pd.anywhere', '1'); else localStorage.removeItem('pd.anywhere'); anyTag(); toast(on ? '🌍 Mode Partout activé sur ce téléphone' : 'Mode Partout désactivé'); return true };
const parseDob = v => { const m = v.trim().match(/^(\d{1,2})[\/.\- ]?(\d{1,2})[\/.\- ]?(\d{4})$/) || v.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/); if (!m) return null; const [d, mo, y] = m[1].length === 4 ? [m[3], m[2], m[1]] : [m[1], m[2], m[3]]; return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}` };
window.loginDob = async () => {
  if (secret($('#li-d').value)) { $('#li-d').value = ''; return }
  const n = $('#li-n').value.trim(), d = parseDob($('#li-d').value); if (!n || !d) return toast('Pseudo et date de naissance');
  try { const r = await rpc('pd_login', { p_name: n, p_dob: d }); KEY = r.key; saveKey(KEY); toast(`Re-bonjour ${esc(r.name)} !`); boot() } catch (e) { toast(esc(e.message)) }
};
window.openLogin = async () => {
  let has = false; try { has = await rpc('pd_login_has', { p_key: KEY }) } catch { }
  sheet(`<div class="sh-h"><div><div class="k">Compte</div><h2>Connexion sur un autre tel</h2></div><button class="x" onclick="openMe()">‹</button></div>
  <div class="pn"><p style="font-size:14px;line-height:1.5">Active-la pour te reconnecter avec <b>ton pseudo + ta date de naissance</b> si tu changes de téléphone. Ta date est gardée chiffrée, personne ne peut la lire.</p>
  ${has ? '<p style="margin-top:8px;color:var(--g2);font-weight:800">✓ Connexion activée</p>' : ''}
  <input type="text" id="lg-d" inputmode="numeric" placeholder="JJ/MM/AAAA" maxlength="10" style="margin-top:10px"></div>
  <div style="padding:0 16px"><button class="btn" onclick="saveLogin()">${has ? 'Changer la date' : 'Activer'}</button></div>`);
};
window.saveLogin = async () => { if (secret($('#lg-d').value)) { $('#lg-d').value = ''; return } const d = parseDob($('#lg-d').value); if (!d) return toast('Date au format JJ/MM/AAAA'); try { await rpc('pd_login_set', { p_key: KEY, p_dob: d }); toast('Connexion activée ✓'); openLogin() } catch (e) { toast(esc(e.message)) } };
window.signup = async () => {
  const n = $('#su-n').value.trim(), y = +$('#su-y').value;
  if (!$('#su-ok').checked) return toast('Coche la case pour continuer');
  try { const r = await rpc('pd_signup', { p_name: n, p_birth_year: y }); KEY = r.key; saveKey(KEY); boot() } catch (e) { toast(esc(e.message)) }
};
function screenConsent() {
  let loc = false;
  $('#ui').innerHTML = `<div class="center" style="justify-content:flex-start;padding-top:calc(50px + env(safe-area-inset-top));overflow:auto">
  <img src="img/poteorb.webp" style="width:90px" class="bob"><h1>Yo ${esc(ME.name)} !</h1>
  <p>${ME.source === 'public' ? 'Bienvenue dans le PoteDex' : 'Mitsuki t\'a invité dans le PoteDex'} : attrape des Mals dans le vrai monde, et affronte tes potes en AR.</p>
  <div class="pn" style="text-align:left;margin:0;width:100%"><div class="lb">Ce que tu acceptes</div>
  <p style="font-size:13.5px;color:#ccc">• Ta carte de dresseur (nom, niveau, Mals) est visible <b style="color:var(--g2)">seulement par ta bande</b> (les potes que tu acceptes), sauf si tu actives plus tard le profil public (18 ans +).<br>• Aucune photo n'est envoyée : la caméra reste sur ton tel.<br>• Tu peux te retirer quand tu veux, tout est effacé.</p>
  <div class="tgl" style="margin-top:10px"><span>Combat détecté : être repérable par ta bande à ~50 m (position jamais affichée)<br><small style="color:var(--mut)">Désactivé par défaut. Tu peux changer après.</small></span><button class="sw" id="locsw"></button></div></div>
  <button class="btn" id="okb">OK, je suis dans le Dex</button><button class="btn red" id="nob">Non merci, supprimer mon invitation</button></div>`;
  $('#locsw').onclick = e => { loc = !loc; e.target.classList.toggle('on', loc) };
  $('#okb').onclick = async () => { await askMotion(); await rpc('pd_consent', { p_key: KEY, p_ok: true, p_loc: loc }); await refresh(); boot() };
  $('#nob').onclick = async () => { if (!confirm('Supprimer ton invitation ?')) return; await rpc('pd_consent', { p_key: KEY, p_ok: false }); localStorage.removeItem('pd.key'); document.cookie = 'pdk=; path=/; max-age=0'; KEY = null; $('#ui').innerHTML = `<div class="center"><h1>C'est fait</h1><p>Ton invitation est supprimée.</p></div>` };
}

/* ---- Starter ---- */
async function screenStarter() {
  await startCam(); clearWorld();
  banner('CHOISIS TON PARTENAIRE', 'Tourne-toi : 3 Mals t\'attendent. Touche celle que tu veux.');
  const as = STARTERS.map((sp, i) => { const s = SPECIES[sp]; const el = creatureEl(sp, `${TYPES[s.type].i} ${s.name}`); el.style.animationDelay = i * .25 + 's'; const a = anchor(el, { dyaw: (i - 1) * 21, d: 3.6, h: .7 }); el.onclick = () => pickStarter(sp); return a });
  if (!hasOri) as.forEach((a, i) => { a.yaw0 = yawS + (i - 1) * 21 });
  setUI(`<div class="bx" style="text-align:center;font-size:13px">Ton starter sera ton premier partenaire de combat. Choisis bien !</div>`);
}
function pickStarter(sp) {
  const s = SPECIES[sp];
  sheet(`<div class="sh-h"><div><div class="k">Ton starter</div><h2>${s.name}</h2></div><button class="x" onclick="closeSheet()">✕</button></div>
  <div style="text-align:center"><img src="${img(sp)}" style="height:220px" class="bob"></div>
  <div class="pn"><span class="tp" style="background:${TYPES[s.type].c}">${TYPES[s.type].i} ${s.type}</span>
  <div style="margin-top:10px;font-size:13px;color:#ccc">${s.moves.slice(0, 2).map(m => `▸ ${m.n}`).join('<br>')}</div></div>
  <div class="pn"><div class="lb">Donne-lui un surnom</div><input type="text" id="nick" maxlength="16" placeholder="${s.name}"></div>
  <div style="padding:0 16px"><button class="btn" id="go">C'est lui !</button></div>`);
  $('#go').onclick = async () => {
    const nick = $('#nick').value.trim() || s.name;
    try {
      await rpc('pd_catch', { p_key: KEY, p_species: sp, p_nick: nick, p_rarity: 2, p_stats: rollStats(), p_source: 'starter', p_spawn: null, p_starter: true });
      sheet(null); clearWorld(); flash('#f6e27a'); burst(W() / 2, H() / 2, 'gold', 60); await refresh();
      banner(`${esc(nick.toUpperCase())} TE REJOINT !`); await sleep(1600); screenMain();
    } catch (e) { toast(esc(e.message)) }
  };
}

/* ---- Main AR ---- */
function screenMain() {
  window.__encOn = 0; document.getElementById('orbpick')?.remove();
  clearWorld(); banner(null); sheet(null); startCam();
  startGeo(); setTimeout(pollSpots, 300); window.RAIDS?.onMain(); window.MAP?.onMain(); window.STORY?.onMain(); autoFaces(); setTimeout(askFacePublic, 1500);
  setUI(`<div class="spotbar" id="spotbar"></div><div class="bx" style="text-align:center;font-size:12.5px;margin-bottom:14px">Vise un objet (canette, plante, vélo, chat…) et lance un scan pour révéler le Mal caché.</div>
  <div class="row" style="gap:8px;justify-content:center;margin-bottom:10px"><button class="pill" id="dailypill" onclick="openDaily()" style="border:1px solid var(--gold);color:var(--gold)">🎯 Défis</button><button class="pill" onclick="openLeaderboard()" style="border:1px solid var(--gold);color:var(--gold)">🏆 Classement</button></div>
  <div class="dock"><button class="dk" onclick="openCollection()"><i>🃏</i>Collection</button><button class="dk" onclick="openBande()"><i>👥</i>Bande</button>
  <button class="dk big" onclick="scan()"><i><img src="img/poteorb.webp"></i>SCANNER</button>
  <button class="dk" onclick="openBattle()"><i>⚔️</i>Combat</button><button class="dk" onclick="openMap()"><i>🗺️</i>Carte</button><button class="dk" onclick="openMe()"><i>🪪</i>Profil</button></div>`);
  dailyPill();
}


/* ============ Énergie du lieu (permanent objects -> awakening spots) ============ */
// Location stays on the phone: only a rounded ~28 m cell id is ever sent, with object labels (never images).
let CELL = null, geoW = null, spots = [], spotAnchors = new Map(), passiveT = null;
const cellOf = (la, ln) => `${Math.round(la * 4000)}:${Math.round(ln * 2600)}`;
const around = c => { const [a, b] = c.split(':').map(Number); const o = []; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) o.push(`${a + i}:${b + j}`); return o };
function startGeo() {
  if (geoW !== null || !navigator.geolocation) return;
  if (TEST && window.__cell) { CELL = window.__cell; geoW = 0; return }
  geoW = navigator.geolocation.watchPosition(p => { const c = cellOf(p.coords.latitude, p.coords.longitude); if (c !== CELL) { CELL = c; window.RAIDS?.onCell(); pollSpots() } }, () => {}, { enableHighAccuracy: true, maximumAge: 15000 });
}
async function pollSpots() {
  clearTimeout(pollSpots.t); pollSpots.t = setTimeout(pollSpots, 30000);
  if (!CELL || !$('#spotbar')) return;
  try { spots = await rpc('pd_spots', { p_key: KEY, p_cells: around(CELL) }) } catch { return }
  renderSpots();
}
function renderSpots() {
  return; // énergie du lieu: invisible
  const bar = $('#spotbar'); if (!bar) return;
  const vis = spots.filter(s => s.state === 'charging' || (s.state === 'awake' && !s.caught));
  bar.innerHTML = vis.slice(0, 4).map(s => s.state === 'awake'
    ? `<div class="bx" style="border-color:var(--gold);color:var(--g2)" onclick="spotEncounter('${s.cell}','${s.label}')">✦ ${esc(FR[s.label] || s.label)} : lieu éveillé !</div>`
    : `<div class="bx">⚡ Énergie du lieu · ${esc(FR[s.label] || s.label)} ${s.energy}/${s.need}<i style="width:${s.energy / s.need * 100}%"></i></div>`).join('');
  // AR: an energy ring for the strongest charging spot in my cell, or the awakened Mal
  const mine = spots.filter(s => s.cell === CELL);
  const keep = new Set();
  for (const s of mine) {
    const id = s.cell + s.label; if (s.state === 'dormant' || (s.state === 'awake' && s.caught)) continue; keep.add(id);
    let a = spotAnchors.get(id);
    if (!a || a.state !== s.state) {
      if (a) unanchor(a);
      let el;
      if (s.state === 'awake') { el = creatureEl(spotSpecies(s.cell, s.label), `✦ Lieu éveillé · ${esc(FR[s.label] || s.label)}`); el.onclick = () => spotEncounter(s.cell, s.label) }
      else { el = document.createElement('div'); el.className = 'spot'; el.innerHTML = `<div class="ring"></div><div class="lbl"></div>` + Array.from({ length: 6 }, (_, i) => `<span class="mote" style="left:${15 + i * 13}%;top:40%;animation-delay:${i * .5}s"></span>`).join('') }
      a = anchor(el, s.state === 'awake' ? { dyaw: (spotAnchors.size % 3 - 1) * 18, d: 3, h: .9 } : { dyaw: (spotAnchors.size % 3 - 1) * 18, d: 2.6, h: 1.1, flat: true }); a.state = s.state; spotAnchors.set(id, a);
    }
    if (s.state === 'charging') { a.el.style.setProperty('--p', Math.round(s.energy / s.need * 100)); a.el.querySelector('.lbl').textContent = `ÉNERGIE DU LIEU · ${(FR[s.label] || s.label).toUpperCase()} ${s.energy}/${s.need}` }
  }
  for (const [id, a] of spotAnchors) if (!keep.has(id)) { unanchor(a); spotAnchors.delete(id) }
}
window.spotEncounter = (cell, label) => {
  const s = spots.find(x => x.cell === cell && x.label === label); if (!s) return;
  spotAnchors.forEach(unanchor); spotAnchors.clear();
  encounter(spotSpecies(cell, label), s.rarity || 2, 'spot', `spot:${cell}:${label}`);
};
async function logScan(labels) {
  const L = [...new Set(labels.filter(l => PERMA.includes(l)))]; if (!L.length || !CELL) return null;
  try {
    const before = new Map(spots.map(s => [s.cell + s.label, s]));
    const res = await rpc('pd_scan', { p_key: KEY, p_cell: CELL, p_labels: L });
    for (const r of res) { const i = spots.findIndex(s => s.cell === r.cell && s.label === r.label); if (i >= 0) spots[i] = r; else spots.push(r) }
    renderSpots();
    for (const r of res) { const b = before.get(r.cell + r.label); if (b?.state === 'charging' && r.state !== 'charging') return r; if (r.energy > (b?.energy || 0) && r.state === 'charging') toast(`⚡ Énergie du lieu +1 · ${FR[r.label] || r.label} ${r.energy}/${r.need}`) }
  } catch {}
  return null;
}
// While the app is open on the main screen, the camera quietly feeds the spot energy (labels only, every 20 s).
function passive() {
  clearTimeout(passiveT); passiveT = setTimeout(passive, 20000);
  if (!coco || scanning || !CELL || !$('#spotbar') || document.hidden) return;
  coco.detect($('#cam'), 6, .5).then(p => logScan(p.map(x => x.class))).catch(() => {});
}
async function awaken(r) {
  if (r.state === 'awake') {
    flash('#f6e27a'); burst(W() / 2, H() * .6, 'gold', 60); navigator.vibrate?.([60, 40, 120]); await sleep(500);
    window.spotEncounter(r.cell, r.label);
  } else { banner(null) }
}

/* ---- Object scan -> creature ---- */
let coco, cocoP;
const loadCoco = () => cocoP ||= (async () => { if (TEST) await tf.setBackend('cpu'); await tf.ready(); coco = await cocoSsd.load({ base: 'lite_mobilenet_v2', modelUrl: new URL('lib/coco/model.json', location.href).href }); return coco })();

let faceCache = null, faceAt = 0;
window.fdbg = m => { window.__fdbg = m; console.log('FDBG', m); if (TEST) { let d = $('#fdbg'); if (!d) { d = document.createElement('div'); d.id = 'fdbg'; d.style.cssText = 'position:fixed;left:8px;right:8px;top:64px;z-index:99;font:11px monospace;color:#f6e27a;background:#000a;padding:4px 8px;border-radius:6px;pointer-events:none'; document.body.appendChild(d) } d.textContent = '🛠 ' + m; clearTimeout(d.t); d.t = setTimeout(() => d.remove(), 12000) } };
async function getFaces() { if (!faceCache || Date.now() - faceAt > 60000) { faceCache = await rpc('pd_faces', { p_key: KEY }); faceAt = Date.now() } return faceCache }
const faceD = (q, t) => Math.min(dist(q, t.descr), ...(t.descrs || []).map(d => dist(q, d)));
async function scanFaces(getSrc, frames = 1) {
  try {
    if (!(await getFaces()).length) return false;
    await withTimeout(loadFA(), TEST ? 90000 : 8000, 'face load');
    const votes = {}; let last = {}, src;
    for (let f = 0; f < frames; f++) {
      src = getSrc();
      const res = await withTimeout(FA.detectAllFaces(src, FOPT(416)).withFaceLandmarks(true).withFaceDescriptors(), 4000, 'face slow').catch(() => []);
      if (!res.length) fdbg('aucun visage détecté');
      for (const r of res) {
        let best = null, bd = MATCH, near = null, nd = 9, n2 = 9; for (const t of faceCache) { const d = faceD(r.descriptor, t); if (d < nd) { n2 = nd; nd = d; near = t } else if (d < n2) n2 = d; if (d < bd) { bd = d; best = t } } if (best && n2 - nd < .06) best = null;
        fdbg(`visages ${res.length} · plus proche ${near?.name || '-'} d=${nd.toFixed(2)} (seuil ${MATCH})`);
        if (!best) continue; const v = votes[best.id] ||= { n: 0, d: 1, t: best }; v.n++; v.d = Math.min(v.d, bd); last[best.id] = r;
      }
      if (Object.values(votes).some(v => v.n >= 2)) break;
      if (!res.length && f >= 1) break;
      await sleep(80);
    }
    const ok = Object.values(votes); if (!ok.length) return false;
    const vw = src.videoWidth || src.naturalWidth || 1, vh = src.videoHeight || src.naturalHeight || 1, k = Math.max(innerWidth / vw, innerHeight / vh), ox = (innerWidth - vw * k) / 2, oy = (innerHeight - vh * k) / 2;
    await window.CARDS?.photos();
    let html = '';
    for (const v of ok) {
      const best = v.t, b = last[best.id].detection.box, x = ox + (b.x + b.width / 2) * k, y = oy + b.y * k, w = b.width * k;
      html += `<div class="tface ok" style="left:${x - w / 2}px;top:${y}px;width:${w}px;height:${b.height * k}px"></div><div style="position:absolute;left:${Math.min(innerWidth - 260, Math.max(10, x - 125))}px;top:${Math.max(150, Math.min(innerHeight - 330, y + b.height * k + 14))}px">${window.CARDS ? CARDS.compact(best) : ''}</div>`;
    }
    $('#tscan')?.remove(); const layer = document.createElement('div'); layer.id = 'tscan'; layer.innerHTML = html; document.body.appendChild(layer);
    flash('#f6e27a'); navigator.vibrate?.([40, 30, 80]);
    banner(`DRESSEUR REPÉRÉ : ${esc(ok.map(v => v.t.name).join(', ').toUpperCase())}`, ok.every(v => v.t.friend) ? 'Membre de ta bande' : 'Dresseur du Dex');
    setTimeout(() => { layer.remove(); banner(null) }, 7000);
    return true;
  } catch (e) { console.warn('faces', e); return false }
}

function lum(src) { try { const c = document.createElement('canvas'); c.width = c.height = 16; const x = c.getContext('2d'); x.drawImage(src, 0, 0, 16, 16); const d = x.getImageData(0, 0, 16, 16).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += (d[i] + d[i + 1] + d[i + 2]) / 3; return s / 256 } catch { return 128 } }
async function lockBox(bb, name, src) {
  const vw = src.videoWidth || src.naturalWidth || 1, vh = src.videoHeight || src.naturalHeight || 1, k = Math.max(innerWidth / vw, innerHeight / vh), ox = (innerWidth - vw * k) / 2, oy = (innerHeight - vh * k) / 2;
  const d = document.createElement('div'); d.className = 'lockbox'; d.style.cssText = `left:${ox + bb[0] * k}px;top:${oy + bb[1] * k}px;width:${bb[2] * k}px;height:${bb[3] * k}px`; d.innerHTML = `<span>${esc(String(name).toUpperCase())}</span>`;
  document.body.appendChild(d); navigator.vibrate?.(30); await sleep(750); setTimeout(() => d.remove(), 900);
}
// warm-up so the first scan is fast
setTimeout(() => { if (KEY) loadCoco().then(() => loadMobileNet('')).then(() => getFaces()).then(f => { if (f.length) setTimeout(() => loadFA().catch(() => { }), 1500) }).catch(() => { }) }, 2500);

let autoT = null, autoBusy = false, autoCool = 0;
function autoFaces() {
  clearTimeout(autoT); autoT = setTimeout(autoFaces, 1500);
  if (autoBusy || scanning || document.hidden || !FA || !faceCache?.length || Date.now() < autoCool || !$('.dock') || $('#sheet')?.innerHTML || $('#tscan')) return;
  const v = $('#cam'); if (!v || v.readyState < 2) return;
  autoBusy = true;
  scanFaces(() => v).then(hit => { if (hit) autoCool = Date.now() + 12000 }).finally(() => autoBusy = false);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) autoFaces() });
let fpAsked = false;
async function askFacePublic() {
  if (fpAsked || $("#sheet")?.innerHTML) return; fpAsked = true;
  try {
    const s = await rpc('pd_face_public', { p_key: KEY, p_on: null });
    if (!s.adult || s.face_public !== null || localStorage.getItem("pd.fpask") === KEY) return;
    sheet(`<div class="sh-h"><div><div class="k">Scan dresseur</div><h2>Être reconnaissable ?</h2></div></div>
    <div class="pn"><p style="font-size:14px;line-height:1.5">Veux-tu que les autres dresseurs du PoteDex puissent te reconnaître en te scannant ?</p>
    <p style="font-size:12px;color:var(--mut);line-height:1.5;margin-top:8px">• Ils verront ta fiche : ta photo de profil (si tu en mets une), pseudo, niveau, badges, Mals. Jamais ta position.<br>• Pas de photo gardée : juste une empreinte calculée sur ton tel.<br>• Ta bande peut déjà te reconnaître si tu enregistres ton visage.<br>• Tu peux changer d'avis quand tu veux dans Profil.</p></div>
    <div style="padding:0 16px;display:grid;grid-template-columns:1fr 1fr;gap:10px"><button class="btn" onclick="facePub(true)">Oui</button><button class="btn" onclick="facePub(false)">Non</button></div>`);
  } catch (e) { console.warn('fp', e) }
}
window.facePub = async (on, fromProfile) => {
  try {
    const s = await rpc('pd_face_public', { p_key: KEY, p_on: on }); localStorage.setItem('pd.fpask', KEY);
    if (on && !s.has_face) { toast('Enregistre ton visage pour être reconnu'); return enrollFace('user') }
    toast(on ? 'Tu es reconnaissable par les dresseurs ✓' : (fromProfile ? 'Plus reconnaissable par les inconnus ✓' : 'OK, seulement ta bande ✓')); fromProfile ? openMe() : closeSheet();
  } catch (e) { toast(esc(e.message)) }
};
let scanning = false;
window.scan = async () => {
  if (scanning) return;
  if (window.SHOP && !window.SHOP.nearStop() && window.SHOP.freeScansLeft() <= 0) { banner('VA SUR UN POTESTOP', 'Hors des PoteStops : 3 Mals par heure max. Ouvre la Carte 🔷'); setTimeout(() => banner(null), 2800); return }
  scanning = true; window.dailyTrack?.('scan');
  const fr = document.createElement('div'); fr.className = 'scanframe'; fr.innerHTML = '<i></i><i></i><i></i><i></i><div class="ln"></div>'; document.body.append(fr);
  banner('SCAN EN COURS…', 'Garde l\'objet dans le cadre');
  try {
    if (!(TEST && window.__scanImg)) { const v = $('#cam'); if (!camOn || !v.srcObject || v.paused || v.readyState < 2) { try { await startCam(); await waitVideo(v, 5000) } catch (e) { throw new Error('caméra indisponible, ferme et rouvre l\'app') } } }
    try { await withTimeout(loadCoco(), 25000, 'lent') } catch (e) { cocoP = null; throw new Error('le détecteur ne charge pas (réseau ?). Réessaie.') }
    { const s0 = TEST && window.__scanImg ? window.__scanImg : $('#cam'); let people = false;
      try { people = (await coco.detect(s0, 8, .45)).some(p => p.class === 'person') } catch { }
      if (people && faceCache?.length !== 0) {
        banner('RECHERCHE DU DRESSEUR…', 'Garde son visage dans le cadre');
        if (await Promise.race([scanFaces(() => TEST && window.__scanImg ? window.__scanImg : $('#cam')), sleep(TEST ? 120000 : 4000).then(() => false)])) { fr.remove(); return }
        banner('SCAN EN COURS…', 'Pas dans le Dex · je cherche un objet');
      } }

    let found = null, logged = false; startGeo(); passive();
    const SRC = () => TEST && window.__scanImg ? window.__scanImg : $('#cam');
    const votes = {}; let lastAll = [];
    for (let t = 0; t < 6; t++) {   // ~1-2 s, several frames, vote
      const src = SRC();
      if (src.readyState === undefined || src.readyState >= 2) {
        const all = await coco.detect(src, 8, .4); lastAll = all;
        if (all.length && !logged) { logged = true; const aw = await logScan(all.map(p => p.class)); if (aw) { fr.remove(); return awaken(aw) } }
        for (const p of all) if (p.class !== 'person' && fromObject(p.class) !== null) { const v = votes[p.class] ||= { n: 0, s: 0, bbox: p.bbox }; v.n++; v.s += p.score; if (p.score >= v.s / v.n) v.bbox = p.bbox }
        const best = Object.entries(votes).sort((x, y) => y[1].s - x[1].s)[0];
        if (best && best[1].n >= 2 && best[1].s / best[1].n >= .5) { found = { class: best[0], bbox: best[1].bbox, score: best[1].s / best[1].n }; break }
      }
      await sleep(120);
    }
    let xsp = null, xlab = null;
    try {
      await withTimeout(loadMobileNet(''), 12000, 'mn'); const src = SRC();
      let x = await withTimeout(classifyExtra(src), 4000, 'mn');
      // also look closer: crop on the detected box (or the centre) to catch small things (ring, tie, guitar…)
      if (!x || x.score < .65) {
        const vw = src.videoWidth || src.naturalWidth, vh = src.videoHeight || src.naturalHeight, c = document.createElement('canvas'); c.width = c.height = 224;
        const bb = found?.bbox || (() => { const s = Math.min(vw, vh) * .5; return [(vw - s) / 2, (vh - s) / 2, s, s] })();
        const s = Math.max(bb[2], bb[3]) * 1.15, cx = bb[0] + bb[2] / 2, cy = bb[1] + bb[3] / 2;
        c.getContext('2d').drawImage(src, cx - s / 2, cy - s / 2, s, s, 0, 0, 224, 224);
        const x2 = await withTimeout(classifyExtra(c), 4000, 'mn').catch(() => null); if (x2 && (!x || x2.score > x.score)) x = x2;
      }
      if (x && x.score > .6 && (!found || x.score > found.score)) { xsp = fromExtra(x.key, POOL); xlab = x.fr || EXTRA_OBJECTS[x.key]?.fr }
    } catch (e) { console.warn('extra', e) }
    if (found && !xsp) await lockBox(found.bbox, FR[found.class] || found.class, SRC());
    fr.remove();
    if (xsp) { flash('#f6e27a'); burst(W() / 2, H() * .42, 'gold', 40); banner(`OBJET DÉTECTÉ : ${esc(String(xlab).toUpperCase())}`, `Un Mal ${TYPES[SPECIES[xsp].type].i} ${SPECIES[xsp].type} se cachait dedans !`); await sleep(900); { const R = maybeRare(xsp, rollRarity(xsp)); if (R.zone) { window.__rareNext = true; banner(`${R.zone.i} ZONE RARE : ${esc(R.zone.name.toUpperCase())}`, `Un Mal rare a pris sa place : ${SPECIES[R.sp].name} !`); flash('#f6e27a'); await sleep(1200) } return encounter(R.sp, R.rarity, 'scan', null) } }
    if (!found) { const dark = lum(SRC()) < 55; banner('RIEN ICI…', dark ? 'Pas assez de lumière : allume ou rapproche-toi d\'une lampe.' : (lastAll.some(p => p.class === 'person') ? 'Je ne transforme pas les humains 😄 Vise un objet : canette, plante, vélo, chaise…' : 'Rapproche-toi de l\'objet et garde-le bien au centre.')); setTimeout(() => banner(null), 3200); return }
    let sp = fromObject(found.class), rar = rollRarity(sp); const RZ = maybeRare(sp, rar); sp = RZ.sp; rar = RZ.rarity; if (window.SHOP?.lureActive() && rar < 5 && Math.random() < .5) rar++;
    flash('#f6e27a'); burst(W() / 2, H() * .42, 'gold', 40);
    banner(`OBJET DÉTECTÉ : ${esc((FR[found.class] || found.class).toUpperCase())}`, `Un Mal ${TYPES[SPECIES[sp].type].i} ${SPECIES[sp].type} se cachait dedans !`);
    await sleep(900); if (RZ.zone) { window.__rareNext = true; banner(`${RZ.zone.i} ZONE RARE : ${esc(RZ.zone.name.toUpperCase())}`, `Un Mal rare a pris sa place : ${SPECIES[sp].name} !`); flash('#f6e27a'); await sleep(1200) } encounter(sp, rar, 'scan', null);
  } catch (e) { fr.remove(); banner(null); toast('Scan impossible : ' + esc(e.message)) }
  finally { scanning = false }
};

/* ---- Encounter + PoteOrb catch ---- */
let enc = null;
function encounter(sp, rarity, source, spawnId) {
  if (source === 'scan' && window.SHOP && !window.SHOP.nearStop()) { rarity = Math.min(rarity, 2); window.SHOP.useFreeScan() }
  clearWorld(); const s = SPECIES[sp];
  const el = creatureEl(sp, `${TYPES[s.type].i} ${s.name} · ${RARITY[rarity]}`); const a = anchor(el, { d: 3, h: .9 });
  enc = { sp, rarity, source, spawnId, a, tries: 0, rare: !!window.__rareNext }; window.__rareNext = false; window.__encOn = 1; setTimeout(() => window.SHOP?.orbChip(), 600);
  banner(rarity >= 4 ? `✦ ${RARITY[rarity].toUpperCase()} ✦` : 'UN MAL APPARAÎT !', `${s.name} sauvage`);
  setUI(`<div class="dock"><button class="dk" onclick="screenMain()"><i>🏃</i>Fuir</button>
  <span style="width:84px"></span><button class="dk" id="throw" style="position:absolute;right:14px;bottom:calc(220px + env(safe-area-inset-bottom))"><i>🎯</i>Auto</button><button class="dk" onclick="openCollection()"><i>🃏</i>Collection</button></div>`);
  $('#throw').onclick = () => { if (ME.orbs < 1) return toast('Plus de PoteOrbs ! Gagne des combats pour en récupérer.'); autoThrow() };
  armEnc();
  document.querySelectorAll('.arbtn').forEach(e => e.remove()); document.body.insertAdjacentHTML('beforeend', arLink(sp, 'Lancer une PoteOrb'));
  onQL(() => setTimeout(autoThrow, 600));
}
window.screenMain = screenMain;
function armEnc() {
  if (!enc) return; if (ME.orbs < 1) { toast('Plus de PoteOrbs ! Gagne des combats pour en récupérer.'); return }
  armThrow({ rarity: enc.rarity, target: () => enc?.a?.el?.querySelector('img'), onHit: res => throwOrb(res), onMiss: () => banner('RATÉ !', 'Vise le cercle et glisse plus fort') });
}
async function throwOrb(res) {
  if (!enc || enc.busy) return; enc.busy = true; hideTarget();
  const [tx, ty] = center(enc.a.el.querySelector('img'));
  const o = takeOrb(); const rr = o.getBoundingClientRect(); o.id = ''; o.className = 'orb'; o.getAnimations().forEach(x => x.cancel());
  Object.assign(o.style, { transform: '', left: rr.left + rr.width / 2 - 36 + 'px', top: rr.top + rr.height / 2 - 36 + 'px', width: '72px', height: '72px', bottom: 'auto', marginLeft: 0 });
  flash('#fff8d0'); burst(tx, ty, 'gold', 50);
  await enc.a.el.animate([{ transform: 'scale(1)', filter: 'brightness(1)' }, { transform: 'scale(.05) translateY(-200px)', filter: 'brightness(4)', opacity: 0 }], { duration: 450, fill: 'forwards' }).finished;
  const top0 = parseFloat(o.style.top);
  await o.animate([{ top: top0 + 'px' }, { top: top0 + 90 + 'px' }], { duration: 320, easing: 'cubic-bezier(.5,0,.8,1.4)', fill: 'forwards' }).finished;
  o.style.top = top0 + 90 + 'px';
  const ob = await (window.SHOP?.orbBonus?.() || 0);
  const chance = Math.min(.97, [0, .85, .72, .55, .4, .25][enc.rarity] + enc.tries * .08 + (res?.bonus || 0) + (ob || 0));
  const ok = Math.random() < chance, wobbles = ok ? 3 : 1 + Math.floor(Math.random() * 3);
  for (let i = 0; i < wobbles; i++) {
    await sleep(380); SFX.wobble(); navigator.vibrate?.(25);
    await o.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(-24deg)' }, { transform: 'rotate(18deg)' }, { transform: 'rotate(0)' }], { duration: 480, easing: 'ease-in-out' }).finished;
  }
  await sleep(300);
  const [ox, oy] = center(o);
  if (ok) {
    SFX.click(); navigator.vibrate?.([30, 50, 80]);
    o.animate([{ filter: 'brightness(1)' }, { filter: 'brightness(2.5) drop-shadow(0 0 20px #f6e27a)' }, { filter: 'brightness(1)' }], { duration: 500 });
    burst(ox, oy, 'gold', 80); flash('#f6e27a'); setTimeout(SFX.catch, 250); popText(ox, oy - 80, '★ ★ ★', '#f6e27a');
    try {
      const c = await rpc('pd_catch', { p_key: KEY, p_species: enc.sp, p_nick: SPECIES[enc.sp].name, p_rarity: enc.rarity, p_stats: rollStats(), p_source: enc.source, p_spawn: enc.spawnId, p_starter: false });
      window.dailyTrack?.('catch'); if (!enc.tries) window.dailyTrack?.('first'); if (enc.rare) window.dailyTrack?.('rare'); if ((res?.bonus || 0) >= .15) window.dailyTrack?.('great'); if (res?.label?.includes('Courbe')) window.dailyTrack?.('curve');
      await sleep(500); o.remove(); await refresh(); clearWorld();
      banner('CAPTURÉ !', `${SPECIES[c.species].name} niv. ${c.level} rejoint ta collection · +${50 * c.rarity} XP`);
      setUI(`<div class="row"><button class="btn ghost" onclick="openCollection()">Voir la collection</button><button class="btn" onclick="screenMain()">Continuer</button></div>`);
    } catch (e) { o.remove(); toast(esc(e.message)); screenMain() }
  } else {
    SFX.escape(); navigator.vibrate?.([80, 40, 80]);
    await o.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.35)', filter: 'brightness(3)' }, { transform: 'scale(0)', opacity: 0 }], { duration: 350 }).finished;
    o.remove(); burst(ox, oy, 'hit', 40); flash('#fff');
    ME.orbs--; renderHud(); enc.tries++; enc.busy = false; enc.ok = false;
    enc.a.el.animate([{ transform: 'scale(.05)', opacity: 0 }, { transform: 'scale(1.1)', opacity: 1, offset: .7 }, { transform: 'scale(1)', opacity: 1 }], { duration: 450, fill: 'forwards' });
    if (Math.random() < .18 * enc.tries) { banner('IL S\'EST ENFUI…'); await sleep(900); unanchor(enc.a); await sleep(900); return screenMain() }
    banner(wobbles >= 3 ? 'ARGH ! PRESQUE !' : wobbles === 2 ? 'AÏE ! PRESQUE !' : 'OH NON !', 'Il est sorti de la PoteOrb. Relance !');
    setTimeout(refresh, 1500); setTimeout(armEnc, 500);
  }
}

/* ---- Collection ---- */
window.openCollection = async () => {
  await refresh(); const cs = ME.catches.slice().reverse();
  sheet(`<div class="sh-h"><div><div class="k">PoteDex</div><h2>Ma collection · ${new Set(cs.map(c => c.species)).size}/${Object.keys(SPECIES).length}</h2></div><button class="x" onclick="closeSheet()">✕</button></div>
  <div class="grid">${cs.map(c => { const s = SPECIES[c.species]; return `<div class="cc r${c.rarity}b" onclick="openCreature('${c.id}')"><span class="r r${c.rarity}">${RARITY[c.rarity]}</span><div class="im"><img src="${img(c.species)}"></div><div class="n">${esc(c.nickname || s.name)}${c.starter ? ' ⭐' : ''}</div><div class="s"><span class="tp" style="background:${TYPES[s.type].c}">${TYPES[s.type].i} ${s.type}</span> · Niv. ${c.level}</div>${(st => [['PV', 'pv'], ['ATK', 'atk'], ['DEF', 'def'], ['VIT', 'vit']].map(([l, k]) => `<div class="mst"><span>${l}</span><i><b style="width:${Math.min(100, st[k] * 2.2)}%"></b></i></div>`).join(''))(statsOf(c))}</div>` }).join('')}</div>
  ${cs.length ? '' : '<p style="text-align:center;color:var(--mut);padding:30px">Rien pour l\'instant.</p>'}
  <div class="pn"><div class="lb">Mals connus</div><div style="display:flex;flex-wrap:wrap;gap:8px">${Object.keys(SPECIES).map(k => `<img src="${img(k)}" style="width:44px;height:44px;object-fit:contain;${ME.catches.some(c => c.species === k) ? '' : 'filter:brightness(0) opacity(.5)'}">`).join('')}</div></div>`);
};
window.openCreature = id => {
  const c = ME.catches.find(x => x.id === id), s = SPECIES[c.species], st = statsOf(c);
  sheet(`<div class="sh-h"><button class="x" onclick="openCollection()">‹</button><div class="k">${RARITY[c.rarity]}</div><button class="x" onclick="closeSheet()">✕</button></div>
  <div class="pn cc r${c.rarity}b" style="text-align:center"><img src="${img(c.species)}" style="height:200px" class="bob"><h2 style="font-size:26px">${esc(c.nickname || s.name)}</h2>
  <div class="s" style="margin:6px 0"><span class="tp" style="background:${TYPES[s.type].c}">${TYPES[s.type].i} ${s.type}</span> · ${s.name} · Niv. ${c.level}</div>
  <div class="hp" style="margin-top:8px"><i style="width:${Math.min(100, c.xp / (c.level * 40) * 100)}%"></i></div><div class="k" style="margin-top:4px">XP ${c.xp}/${c.level * 40}</div></div>
  <div class="pn"><div class="lb">Stats</div>${[['PV', 'pv'], ['Attaque', 'atk'], ['Défense', 'def'], ['Vitesse', 'vit']].map(([l, k]) => `<div class="row" style="font-size:13px;margin:6px 0"><span style="width:70px;color:var(--mut)">${l}</span><div class="hp" style="flex:1"><i style="width:${Math.min(100, st[k] / 1.2)}%"></i></div><b style="width:30px;text-align:right">${st[k]}</b></div>`).join('')}</div>
  <div class="pn"><div class="lb">Attaques</div>${s.moves.map(m => `<div class="row" style="justify-content:space-between;padding:7px 0;font-size:14px"><b>${m.n}</b><span><span class="tp" style="background:${TYPES[m.t].c}">${TYPES[m.t].i}</span> ${m.p}</span></div>`).join('')}</div>
  ${EVO[c.species] ? `<div class="pn"><div class="lb">Évolution</div><div class="row" style="gap:12px"><img src="${img(EVO[c.species].to)}" style="width:70px;height:70px;object-fit:contain;${c.level >= EVO[c.species].lvl ? '' : 'filter:brightness(0) drop-shadow(0 0 6px #d4af37aa)'}"><div style="flex:1;font-size:13px">${c.level >= EVO[c.species].lvl ? `<b style="color:var(--g2)">${SPECIES[EVO[c.species].to].name}</b> est prêt à apparaître !` : `Évolue au <b style="color:var(--g2)">niveau ${EVO[c.species].lvl}</b>. Gagne des combats pour monter.<div class="hp" style="margin-top:6px"><i style="width:${Math.min(100, c.level / EVO[c.species].lvl * 100)}%"></i></div><div class="k" style="margin-top:3px">Niv. ${c.level} / ${EVO[c.species].lvl} · encore ${EVO[c.species].lvl - c.level} niveau${EVO[c.species].lvl - c.level > 1 ? 'x' : ''}</div>`}</div></div>${c.level >= EVO[c.species].lvl ? `<button class="btn" style="margin-top:10px" onclick="evolve('${c.id}')">✨ Faire évoluer</button>` : ''}</div>` : ''}
  <div style="padding:0 16px"><button class="btn" onclick="openBattle('${c.id}')">⚔️ Combattre avec</button>${c.starter ? '' : `<button class="btn ghost" style="margin-top:10px" onclick="openTrade('${c.id}')">🔁 Échanger ce Mal</button>`}${QL ? arLink(c.species).replace('class="arbtn"', 'class="btn ghost" style="display:block;text-align:center;margin-top:10px;text-decoration:none"') : ''}</div>`);
};


window.evolve = async id => {
  const c = ME.catches.find(x => x.id === id), from = c.species, to = EVO[from].to;
  sheet(null); clearWorld(); banner(null); await startCam();
  const el = creatureEl(from, null); const a = anchor(el, { d: 2.8, h: 1 });
  banner('QUOI ?!', `${esc(c.nickname || SPECIES[from].name)} évolue…`);
  const im = el.querySelector('img');
  for (let i = 0; i < 7; i++) { await sleep(420 - i * 45); im.style.filter = i % 2 ? 'brightness(1)' : 'brightness(0) invert(1) drop-shadow(0 0 30px #f6e27a)'; burst(W() / 2, H() * .55, 'gold', 14) }
  try {
    await rpc('pd_evolve', { p_key: KEY, p_id: id });
    flash('#fff8d0'); burst(W() / 2, H() * .55, 'gold', 120); navigator.vibrate?.([60, 40, 160]);
    im.src = img(to); im.style.filter = ''; a.h = 1.25;
    banner('ÉVOLUTION !', `${esc(c.nickname || SPECIES[from].name)} est devenu ${SPECIES[to].name} !`);
    await refresh();
  } catch (e) { im.style.filter = ''; toast(esc(e.message)) }
  setUI(`<div class="row"><button class="btn ghost" onclick="openCollection()">Collection</button><button class="btn" onclick="screenMain()">Continuer</button></div>`);
};

/* ---- Trainer card ---- */
window.openMe = async () => {
  await refresh(); const L = lvlOf(ME.xp), st = ME.catches.find(c => c.starter);
  sheet(`<div class="sh-h"><div><div class="k">Carte de dresseur</div><h2>${esc(ME.name)}</h2></div><button class="x" onclick="closeSheet()">✕</button></div>
  <div style="margin:0 16px" class="cc r5b" onclick="openCard()"><div class="row" style="justify-content:space-between"><span style="letter-spacing:4px;font-weight:300">POTEDEX</span><span style="width:38px;height:28px;border-radius:6px;background:linear-gradient(135deg,var(--g2),var(--g3))"></span></div>
  <div class="row" style="margin-top:14px;align-items:flex-end">${st ? `<img src="${img(st.species)}" style="width:96px;height:96px;object-fit:contain">` : ''}<div><div class="k">Dresseur</div><div style="font-size:28px;font-weight:800;background:linear-gradient(90deg,var(--g2),var(--gold),#fff3c4);-webkit-background-clip:text;background-clip:text;color:transparent">${esc(ME.name.toUpperCase())}</div><div style="color:var(--gold)">${'★'.repeat(Math.min(5, 1 + Math.floor(ME.wins / 5)))}</div></div></div>
  <div class="row" style="justify-content:space-between;margin-top:12px;font-family:Menlo,monospace;letter-spacing:2px;font-size:12px;opacity:.85"><span>NIV. ${L}</span><span>${ME.catches.length} MALS</span><span>${ME.wins} VICTOIRES</span></div></div>
  <div style="padding:12px 16px 0"><button class="btn" onclick="openCard()">✦ Ma fiche dresseur</button></div>
  <div class="pn"><div class="tgl"><span>Combat détecté : être repérable par la bande à ~50 m (position jamais affichée)</span><button class="sw ${ME.loc_share ? 'on' : ''}" onclick="toggleLoc(this)"></button></div><p style="font-size:12px;color:var(--mut)">Un bip quand un pote est dans le coin. Ta position n'est partagée qu'avec celui dont tu acceptes le défi, 15 min max.</p></div>
  <div class="pn"><div class="tgl"><span>Visible par les autres dresseurs (hors bande)</span>${ME.minor ? '<span style="font-size:12px;color:var(--mut)">18 ans +</span>' : `<button class="sw ${ME.public ? 'on' : ''}" onclick="togglePublic(this)"></button>`}</div><p style="font-size:12px;color:var(--mut)">${ME.minor ? 'Avant 18 ans, seule ta bande peut te voir et te défier.' : 'Désactivé par défaut. Si activé, les dresseurs qui l\'ont aussi activé peuvent te détecter à ~50 m (jamais ta position) et te défier.'}</p></div>
  <div class="pn"><div class="tgl"><span>📍 Mes lieux habituels</span><button class="x" style="width:auto;padding:0 12px;border-radius:12px" onclick="openHabits()">Régler</button></div></div>
  <div class="pn"><div class="tgl"><span>🔑 Connexion pseudo + date</span><button class="x" style="width:auto;padding:0 12px;border-radius:12px" onclick="openLogin()">Régler</button></div></div>
  <div class="pn"><div class="tgl"><span>👁 Scan dresseur : être reconnu par la bande</span><button class="x" style="width:auto;padding:0 12px;border-radius:12px" onclick="openFace()">Régler</button></div></div>
  ${ME.adult ? `<div class="pn"><div class="lb">Reconnaissable par tous les dresseurs</div><p style="font-size:12px;color:var(--mut);margin:4px 0 8px">Si Oui, ta photo et ta fiche sont visibles par tous. Jamais ta position.</p><div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><button class="btn" onclick="facePub(true,1)">Oui</button><button class="btn ghost" onclick="facePub(false,1)">Non</button></div></div>` : ''}
  <div class="pn"><div class="lb">Modifier ma date de naissance</div><p style="font-size:12px;color:var(--mut);margin:4px 0 8px">Possible une seule fois. Ensuite, demande à l'admin.</p><div class="row"><input type="text" id="myby" placeholder="Année (ex. 2008)" inputmode="numeric" maxlength="4"><button class="btn" style="width:auto;padding:12px 16px" onclick="setBirth()">✓</button></div></div>
  <div style="padding:0 16px"><button class="btn red" onclick="leave()">Quitter le PoteDex et tout supprimer</button><p style="text-align:center;margin-top:12px"><a href="confidentialite.html" target="_blank" style="color:var(--mut);font-size:12px">Règles et confidentialité</a></p></div>`);
};
window.toggleLoc = async b => { const on = !b.classList.contains('on'); await rpc('pd_consent', { p_key: KEY, p_ok: true, p_loc: on }); b.classList.toggle('on', on) };
window.setBirth = async () => { const y = +$('#myby').value; if (!(y > 1900)) return toast('Mets une année, ex. 2008'); if (!confirm(`Confirmer ${y} ? Tu ne pourras le faire qu'une fois.`)) return; try { const r = await rpc('pd_set_birth', { p_key: KEY, p_year: y }); await refresh(); toast(r.minor ? 'Date modifiée ✓ (moins de 18 ans : profil public désactivé)' : 'Date modifiée ✓'); openMe() } catch (e) { toast(esc(e.message)) } };
window.fixBirth = async () => { try { const r = await rpc('pd_admin_birth', { p_key: KEY, p_name: $('#abn').value, p_year: +$('#aby').value }); toast(`${esc(r.name)} : né(e) en ${r.birth_year} ✓`) } catch (e) { toast(esc(e.message)) } };
window.leave = async () => { if (ME.is_admin) return toast('Tu es l\'admin : tu ne peux pas te supprimer ici.'); if (!confirm('Supprimer ton compte, tes Mals et ta carte ?')) return; await rpc('pd_consent', { p_key: KEY, p_ok: false }); localStorage.removeItem('pd.key'); localStorage.setItem('pd.keys', JSON.stringify(JSON.parse(localStorage.getItem('pd.keys') || '[]').filter(k => k !== KEY))); document.cookie = 'pdk=; path=/; max-age=0'; location.hash = ''; location.reload() };

/* ---- Bande (admin invites) ---- */
window.openBande = async () => {
  const opp = await rpc('pd_opponents', { p_key: KEY }); await window.CARDS?.photos(); let adm = '';
  if (ME.is_admin) {
    const all = await rpc('pd_admin_list', { p_key: KEY });
    adm = `<div class="pn"><div class="lb">Admin · ajouter un pote</div><div class="row"><input type="text" id="invn" placeholder="Nom de dresseur" maxlength="20"><button class="btn" style="width:auto;padding:12px 16px" onclick="invite()">＋</button></div>
    <p style="font-size:12px;color:var(--mut);margin-top:8px">Il reçoit un lien perso. Tant qu'il n'a pas tapé « OK, je suis dans le Dex », il n'apparaît nulle part.</p></div>
    <div class="pn"><div class="lb">Admin · corriger une année de naissance</div><div class="row"><input type="text" id="abn" placeholder="Pseudo" maxlength="24"><input type="text" id="aby" placeholder="2008" inputmode="numeric" maxlength="4" style="width:80px"><button class="btn" style="width:auto;padding:12px 16px" onclick="fixBirth()">✓</button></div></div>
    <div class="pn list">${all.filter(t => t.key !== KEY).map(t => `<div class="it"><b style="flex:1">${esc(t.name)}</b>${t.status === 'active' ? '<span class="tp r5">Actif</span>' : `<span class="tp" style="background:#ff9f43">En attente</span><button class="x" style="width:auto;padding:0 10px;border-radius:12px;font-size:12px" onclick="shareInv('${t.key}','${esc(t.name)}')">Lien</button>`}<button class="x" onclick="delT('${t.id}')">🗑</button></div>`).join('') || '<p style="color:var(--mut);font-size:13px">Personne encore.</p>'}</div>`;
  }
  const fr = await rpc('pd_friends', { p_key: KEY });
  const frh = `<div class="pn"><div class="lb">Ajouter un pote</div><p style="font-size:13px">Ton code : <b style="font-size:20px;letter-spacing:3px;color:var(--g2)">${ME.code || ''}</b> <button class="x" style="width:auto;padding:0 10px;border-radius:12px;font-size:12px" onclick="navigator.clipboard?.writeText('${ME.code}');toast('Code copié ✓')">Copier</button></p>
  <div class="row" style="margin-top:8px"><input type="text" id="frc" placeholder="Code de ton pote" maxlength="6" style="text-transform:uppercase"><button class="btn" style="width:auto;padding:12px 16px" onclick="addFriend()">＋</button></div>
  ${fr.incoming.map(o => `<div class="it" style="margin-top:8px"><b style="flex:1">${esc(o.name)} veut t'ajouter</b><button class="x" onclick="frAns('${o.id}',true)">✓</button><button class="x" onclick="frAns('${o.id}',false)">✕</button></div>`).join('')}
  ${fr.outgoing.map(o => `<div style="font-size:12px;color:var(--mut);margin-top:6px">En attente : ${esc(o.name)}</div>`).join('')}</div>`;
  sheet(`<div class="sh-h"><div><div class="k">PoteDex</div><h2>La bande</h2></div><button class="x" onclick="closeSheet()">✕</button></div>
  <div style="padding:0 16px 6px"><div class="row"><button class="btn" onclick="scanTrainer()">👁 Scanner</button><button class="btn" onclick="openTrade()">🔁 Échanger</button></div><button class="btn ghost" style="margin-top:10px" onclick="openRaids()">🐉 Raids</button></div>
  <div class="pn list">${opp.map(o => `<div class="it pc-click" onclick="openCard('${o.id}')">${window.CARDS ? CARDS.avatar(o.id, o.name, 44) : ''}<div style="flex:1"><b>${esc(o.name)}</b><div style="font-size:12px;color:var(--mut)">Niv. ${lvlOf(o.xp)} · ${o.team.length} Mal(s)</div></div><button class="x" title="Duel en direct" style="color:var(--gold)" onclick="event.stopPropagation();sheet(null);pvpInvite('${o.id}','${esc(o.name)}')">⚔️</button><button class="x" onclick="event.stopPropagation();blockUser('${o.id}','${esc(o.name)}')">⋯</button></div>`).join('') || '<p style="color:var(--mut);font-size:13px">Pas encore de potes. Échange vos codes !</p>'}</div>${frh}${adm}`);
};
window.addFriend = async () => { try { const r = await rpc('pd_friend_add', { p_key: KEY, p_code: $('#frc').value }); toast(r === 'accepted' ? 'Vous êtes potes ✓' : 'Demande envoyée ✓'); openBande() } catch (e) { toast(esc(e.message)) } };
window.frAns = async (id, ok) => { await rpc('pd_friend_answer', { p_key: KEY, p_id: id, p_ok: ok }); openBande() };
window.blockUser = (id, name) => {
  sheet(`<div class="sh-h"><div><div class="k">Sécurité</div><h2>${esc(name)}</h2></div><button class="x" onclick="closeSheet()">✕</button></div>
  <div class="pn"><p style="font-size:13px">Bloquer : il ne te voit plus, ne peut plus te défier ni t'ajouter, et il est retiré de ta bande.</p>
  <textarea id="rep" placeholder="Signaler (facultatif) : ce qui s'est passé" maxlength="300" style="width:100%;min-height:80px;margin-top:10px;background:#111;color:var(--fg);border:1px solid #333;border-radius:12px;padding:10px"></textarea></div>
  <div style="padding:0 16px"><button class="btn red" onclick="doBlock('${id}')">Bloquer${''} et signaler si rempli</button></div>`);
};
window.doBlock = async id => { const r = $('#rep').value.trim() || null; await rpc('pd_block', { p_key: KEY, p_id: id, p_reason: r }); toast(r ? 'Bloqué et signalé ✓' : 'Bloqué ✓'); closeSheet() };
window.togglePublic = async b => { const on = !b.classList.contains('on'); try { await rpc('pd_set_public', { p_key: KEY, p_on: on }); b.classList.toggle('on', on); ME.public = on } catch (e) { toast(esc(e.message)) } };
window.invite = async () => { const n = $('#invn').value.trim(); if (!n) return; const r = await rpc('pd_invite', { p_key: KEY, p_name: n }); await shareInv(r.key, n); openBande() };
window.shareInv = async (k, n) => {
  const url = `${location.origin}${location.pathname}#k/${k}`, text = `Yo ${n} ! Je t'ai invité dans mon PoteDex 😎 Attrape des Mals dans la vraie vie et affronte la bande en AR. Ouvre ton lien perso (et garde-le pour toi) :`;
  try { if (navigator.share) return await navigator.share({ text, url }) } catch { return }
  await navigator.clipboard?.writeText(`${text} ${url}`); toast('Lien copié ✓');
};
window.delT = async id => { if (!confirm('Supprimer ce dresseur et ses Mals ?')) return; await rpc('pd_admin_delete', { p_key: KEY, p_id: id }); openBande() };


/* ============ Trainer scan (consented members only, on-device matching) ============ */
let FA = null, FAP = null;
const withTimeout = (p, ms, msg) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error(msg)), ms))]);
function loadFA() {
  return FAP ||= (async () => {
    const F = await import('./lib/face/face-api.esm.js');
    let ok = false;
    for (const be of ['webgl', 'cpu']) {
      try { await F.tf.setBackend(be); await F.tf.ready(); ok = true; break } catch (e) { console.warn('face backend', be, e) }
    }
    if (!ok) throw new Error('moteur indisponible');
    await Promise.all([F.nets.tinyFaceDetector.loadFromUri('lib/face'), F.nets.faceLandmark68TinyNet.loadFromUri('lib/face'), F.nets.faceRecognitionNet.loadFromUri('lib/face')]);
    // warm-up on a blank canvas so the first real frame isn't the slow one
    const c = document.createElement('canvas'); c.width = c.height = 160; try { await F.detectSingleFace(c, new F.TinyFaceDetectorOptions({ inputSize: 160 })) } catch { }
    FA = F; return F;
  })().catch(e => { FAP = null; throw e });
}
const FOPT = (s = 320) => new FA.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: .5 });
const dist = (a, b) => { let s = 0; for (let i = 0; i < 128; i++) { const d = a[i] - b[i]; s += d * d } return Math.sqrt(s) };
const MATCH = .5;
function waitVideo(v, ms = 6000) { return withTimeout(new Promise(r => { if (v.readyState >= 2 && v.videoWidth) return r(); v.addEventListener('loadeddata', () => r(), { once: true }) }), ms, 'la caméra ne démarre pas') }
async function stopMainCam() { if (camP) await camP.catch(() => { }); const s = $('#cam').srcObject; s?.getTracks().forEach(t => t.stop()); $('#cam').srcObject = null; camOn = false; await sleep(250) }

window.openFace = async () => {
  const has = await rpc('pd_has_face', { p_key: KEY });
  sheet(`<div class="sh-h"><div><div class="k">Scan dresseur</div><h2>Ton visage</h2></div><button class="x" onclick="openMe()">‹</button></div>
  <div class="pn"><p style="font-size:14px;line-height:1.5">Si tu l'actives, les potes de ta bande pourront te scanner avec leur caméra et voir ta carte de dresseur s'afficher en AR au-dessus de toi.</p>
  <p style="font-size:12px;color:var(--mut);line-height:1.5;margin-top:8px">• Aucune photo gardée : juste une empreinte de 128 nombres calculée sur le tel.<br>• Seuls tes potes (bande) peuvent s'en servir, pour te reconnaître.<br>• Tu peux la supprimer quand tu veux, ici.<br>• Ça se fait sur TON compte : chacun enregistre son propre visage. Un pote peut tenir le tel (caméra arrière) mais c'est toi qui valides.</p></div>
  ${has ? `<div class="pn"><b style="color:var(--g2)">✓ Ton visage est enregistré</b></div>` : ''}
  <div style="padding:0 16px;display:grid;gap:10px"><button class="btn" onclick="enrollFace('user')">${has ? 'Refaire' : 'J\'accepte'} : selfie (caméra avant)</button><button class="btn ghost" onclick="enrollFace('environment')">Un pote me filme (caméra arrière)</button>${has ? '<button class="btn ghost" onclick="enrollFace(\'user\', true)">➕ Ajouter des photos (plus fiable)</button><button class="btn red" onclick="delFace()">Supprimer mon visage</button>' : ''}</div>`);
};
window.delFace = async () => { await rpc('pd_face_delete', { p_key: KEY }); toast('Visage supprimé ✓'); openFace() };
const STEPS = ['Regarde l\'écran', 'Tourne un peu la tête à gauche', 'Tourne un peu à droite', 'Lève un peu le menton', 'Change de lumière ou d\'angle'];
window.enrollFace = async (facing = 'user', add = false) => {
  await stopMainCam();
  sheet(`<div class="sh-h"><div><div class="k">Scan dresseur</div><h2>Enregistrement</h2></div><button class="x" onclick="stopSelfie();openFace()">✕</button></div>
  <div style="position:relative;margin:0 16px;border-radius:20px;overflow:hidden;border:1px solid var(--gold);aspect-ratio:3/4;background:#000"><video id="selfie" autoplay playsinline muted style="width:100%;height:100%;object-fit:cover;${facing === 'user' ? 'transform:scaleX(-1)' : ''}"></video>
  <div id="fov" style="position:absolute;left:18%;right:18%;top:14%;bottom:24%;border:2px dashed #f6e27a88;border-radius:50%"></div>
  <div id="fst" style="position:absolute;left:0;right:0;bottom:12px;text-align:center;font-weight:800;text-shadow:0 1px 6px #000;padding:0 12px">Chargement du scan…</div></div>
  <div style="display:flex;gap:6px;justify-content:center;margin:12px 0" id="fdots">${STEPS.map(() => '<i style="width:12px;height:12px;border-radius:50%;background:#333;display:block"></i>').join('')}</div>
  <div style="padding:0 16px"><button class="btn ghost" onclick="stopSelfie();enrollFace('${facing === 'user' ? 'environment' : 'user'}', ${add})">↺ Changer de caméra</button></div>`);
  const st = m => { const e = $('#fst'); if (e) e.textContent = m };
  const fail = m => { stopSelfie(); sheet(`<div class="sh-h"><div><div class="k">Scan dresseur</div><h2>Oups</h2></div><button class="x" onclick="openFace()">‹</button></div><div class="pn"><p>${esc(m)}</p></div><div style="padding:0 16px;display:grid;gap:10px"><button class="btn" onclick="enrollFace('${facing}')">Réessayer</button><button class="btn ghost" onclick="openFace()">Retour</button></div>`) };
  try {
    const [stream] = await Promise.all([
      withTimeout(navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 640 }, height: { ideal: 480 } }, audio: false }), 10000, 'Caméra refusée ou occupée. Autorise la caméra dans Safari.'),
      withTimeout(loadFA(), TEST ? 120000 : 45000, 'Le scan met trop de temps à charger. Vérifie ta connexion.')]);
    window._selfie = stream; const v = $('#selfie'); if (!v) return stopSelfie();
    v.srcObject = stream; await v.play().catch(() => { }); await waitVideo(v);
    const got = []; let step = 0, tries = 0;
    while (step < STEPS.length) {
      if (!window._selfie) return;
      if (++tries > 90) throw new Error('Je n\'arrive pas à bien voir le visage. Mets-toi face à la lumière, à ~40 cm.');
      st(`${STEPS[step]}…`);
      const r = await withTimeout(FA.detectSingleFace(v, FOPT()).withFaceLandmarks(true).withFaceDescriptor(), 8000, 'Le téléphone rame, réessaie.').catch(e => { if (tries > 3) throw e; return null });
      if (!r) { st(`${STEPS[step]} · cherche un visage…`); await sleep(200); continue }
      const bw = r.detection.box.width / v.videoWidth;
      const dsc = Array.from(r.descriptor);
      if (got.length && Math.min(...got.map(g => dist(g, dsc))) < .06 && tries < 60) { st(`${STEPS[step]} · bouge un peu plus`); await sleep(250); continue }
      got.push(dsc); const d = $('#fdots')?.children[step]; if (d) d.style.background = 'var(--g2)'; navigator.vibrate?.(25);
      step++; st(`✓ Photo ${step}/${STEPS.length}`); await sleep(900);
    }
    stopSelfie(); st('Enregistrement…');
    let all = got;
    if (add) { try { const mine = (await rpc('pd_faces', { p_key: KEY })).find(f => f.me); const old = (mine?.descrs?.length ? mine.descrs : mine?.descr ? [mine.descr] : []).map(d => Array.from(d)); all = old.length ? [old[0], ...[...old.slice(1), ...got].slice(-7)] : got } catch { } }
    const avg = Array.from({ length: 128 }, (_, i) => all.reduce((a, d) => a + d[i], 0) / all.length);
    await withTimeout(rpc('pd_face_enroll2', { p_key: KEY, p_descr: avg, p_descrs: all }), 10000, 'Connexion impossible, réessaie.');
    faceCache = null; toast(add ? `Photos ajoutées ✓ (${all.length} au total)` : 'Visage enregistré ✓ (5 photos)'); openFace();
  } catch (e) { console.warn('enroll', e); fail(e.message || 'Erreur inconnue') }
};
window.stopSelfie = () => { window._selfie?.getTracks().forEach(t => t.stop()); window._selfie = null; const v = $('#selfie'); if (v) v.srcObject = null };

let scanLoop = 0;
window.scanTrainer = async () => {
  sheet(null); clearWorld(); document.body.classList.add('tscan'); await startCam(); banner('SCAN DRESSEUR', 'Vise un pote de la bande');
  const known = await rpc('pd_faces', { p_key: KEY }); await window.CARDS?.photos();
  try { await withTimeout(loadFA(), TEST ? 120000 : 45000, 'Le scan met trop de temps à charger') } catch (e) { banner(null); return toast(esc(e.message)) }
  const v = window.__scanImg || $('#cam'), layer = document.createElement('div'); layer.id = 'tscan'; document.body.appendChild(layer);
  setUI(`<button class="btn ghost" onclick="stopScanTrainer()">Terminer le scan</button>`);
  const id = ++scanLoop;
  while (id === scanLoop) {
    let res = [];
    try { res = await withTimeout(FA.detectAllFaces(v, FOPT(416)).withFaceLandmarks(true).withFaceDescriptors(), 6000, 'slow') } catch { }
    if (id !== scanLoop) break;
    const vw = v.videoWidth || v.naturalWidth || 1, vh = v.videoHeight || v.naturalHeight || 1, k = Math.max(innerWidth / vw, innerHeight / vh), ox = (innerWidth - vw * k) / 2, oy = (innerHeight - vh * k) / 2;
    banner('SCAN DRESSEUR', res.length ? (res.length > 1 ? `${res.length} visages trouvés` : 'Visage trouvé') : 'Cherche un visage…');
    layer.innerHTML = res.map(r => {
      let best = null, bd = MATCH; let nd = 9, n2 = 9, near = null; for (const t of known) { const d = faceD(r.descriptor, t); if (d < nd) { n2 = nd; nd = d; near = t } else if (d < n2) n2 = d; if (d < bd) { bd = d; best = t } } if (best && n2 - nd < .06) best = null; fdbg(`visages ${res.length} · plus proche ${near?.name || "-"} d=${nd.toFixed(2)}`);
      const b = r.detection.box, x = ox + (b.x + b.width / 2) * k, y = oy + b.y * k, w = b.width * k;
      if (!best) return `<div class="tface no" style="left:${x - w / 2}px;top:${y}px;width:${w}px;height:${b.height * k}px"><span>Pas dans le Dex</span></div>`;
      return `<div class="tface ok" style="left:${x - w / 2}px;top:${y}px;width:${w}px;height:${b.height * k}px"></div>
      <div style="position:absolute;left:${Math.min(innerWidth - 260, Math.max(10, x - 125))}px;top:${Math.max(150, Math.min(innerHeight - 330, y + b.height * k + 14))}px">${window.CARDS ? CARDS.compact(best) : ''}</div>`;
    }).join('');
    await sleep(350);
  }
};
window.stopScanTrainer = () => { document.body.classList.remove('tscan'); scanLoop++; $('#tscan')?.remove(); banner(null); screenMain() };

/* ============ AR Battle ============ */
window.openBattle = async (mineId) => {
  await refresh(); if (!ME.catches.length) return toast('Il te faut un Mal !');
  const opp = await rpc('pd_opponents', { p_key: KEY });
  const mine = mineId || (ME.catches.find(c => c.starter) || ME.catches[0]).id;
  const wild = { id: null, name: 'Dresseur fantôme', team: [{ id: null, species: (l => l[Math.floor(Math.random() * l.length)])(Object.keys(SPECIES).filter(k => !['aurifex', 'obsidra', 'horodor'].includes(k) && !Object.values(EVO).some(e => e.to === k))), level: Math.max(3, (ME.catches.find(c => c.id === mine)?.level || 5) - 1 + Math.floor(Math.random() * 3)), rarity: 1, stats: rollStats(), nickname: null }] };
  const list = [...opp.filter(o => o.team.length), wild];
  sheet(`<div class="sh-h"><div><div class="k">Combat AR</div><h2>Choisis ton duel</h2></div><button class="x" onclick="closeSheet()">✕</button></div>
  <div class="pn"><div class="lb">Ton Mal</div><div style="display:flex;gap:8px;overflow-x:auto">${ME.catches.map(c => `<button class="cc ${c.id === mine ? 'r5b' : ''}" style="flex:none;width:96px;color:var(--fg)" onclick="openBattle('${c.id}')"><img src="${img(c.species)}" style="height:60px"><div style="font-size:11px;font-weight:800">${esc(c.nickname || SPECIES[c.species].name)}<br>Niv. ${c.level}</div></button>`).join('')}</div></div>
  <div class="pn list"><div class="lb">Adversaire</div>${list.map((o, i) => o.team.map((c, j) => `<div class="it" onclick="startBattle('${mine}',${i},${j})"><img src="${img(c.species)}"><div style="flex:1"><b>${esc(c.nickname || SPECIES[c.species].name)}</b> <span style="font-size:12px;color:var(--mut)">Niv. ${c.level}</span><div style="font-size:12px;color:var(--mut)">${esc(o.name)}</div></div><span class="tp r5">⚔️</span></div>`).join('')).join('')}</div>
  <p style="font-size:12px;color:var(--mut);padding:0 20px">Le combat se joue en AR. Le Mal adverse est joué par l'IA avec ses vraies stats. Duel en direct avec un pote : bouton ⚔️ dans ta Bande.</p>`);
  window._oppList = list;
};
window.startBattle = async (mineId, i, j) => {
  sheet(null); await askMotion(); await startCam(); clearWorld(); banner(null);
  const o = window._oppList[i], oc = o.team[j], mc = ME.catches.find(c => c.id === mineId);
  const mk = (c, who) => { const st = statsOf(c); return { c, s: SPECIES[c.species], st, hp: st.pv, max: st.pv, who } };
  const A = mk(mc, ME.name), B = mk(oc, o.name);
  const elB = creatureEl(oc.species, null); const aB = anchor(elB, { d: 3.2, h: 1 });
  const elA = document.createElement('div'); elA.className = 'cr'; elA.innerHTML = `<img src="${img(mc.species)}" style="transform:scaleX(-1)"><div class="sh"></div>`;
  Object.assign(elA.style, { position: 'fixed', left: '-30px', bottom: 'calc(170px + env(safe-area-inset-bottom))', width: '44vw', maxWidth: '200px', zIndex: 3, pointerEvents: 'none' }); $('#world').append(elA);
  const hpbox = (X, id) => `<div class="bx" id="${id}"><div class="row" style="justify-content:space-between;font-size:13px;font-weight:800"><span>${esc((X.c.nickname || X.s.name).toUpperCase())} <span style="color:var(--mut);font-weight:600">${TYPES[X.s.type].i} Niv. ${X.c.level}</span></span><span class="v">${X.hp}/${X.max}</span></div><div class="hp" style="margin-top:6px"><i style="width:100%"></i></div></div>`;
  const top = document.createElement('div'); top.id = 'btop'; Object.assign(top.style, { position: 'fixed', left: '14px', right: '14px', top: 'calc(54px + env(safe-area-inset-top))', zIndex: 6 }); top.innerHTML = hpbox(B, 'hpB'); document.body.append(top);
  const upd = (X, id) => { const e = document.getElementById(id); if (!e) return; e.querySelector('.v').textContent = `${Math.max(0, X.hp)}/${X.max}`; const i = e.querySelector('i'); i.style.width = Math.max(0, X.hp / X.max * 100) + '%'; i.classList.toggle('lo', X.hp / X.max < .3) };
  let busy = false, over = false;
  const ui = () => setUI(`<div style="margin-bottom:10px">${hpbox(A, 'hpA')}</div><div class="moves">${A.s.moves.map((m, k) => `<button class="mv" ${busy ? 'disabled' : ''} onclick="bMove(${k})">${m.n}<span style="color:${TYPES[m.t].c}">${TYPES[m.t].i}${m.p}</span></button>`).join('')}</div>
    <div class="row" style="margin-top:8px"><button class="btn ghost" style="padding:10px;font-size:13px" onclick="bPotion()">🧪 Potion (${ME.potions})</button><button class="btn ghost" style="padding:10px;font-size:13px" onclick="bFlee()">Fuir</button></div>`);
  const strike = async (X, Y, m, elY, isPlayer) => {
    moveName(m.n); await sleep(500);
    const crit = Math.random() < .07, mu = mult(m.t, Y.s.type), stab = m.t === X.s.type ? 1.25 : 1;
    const dmg = Math.max(1, Math.round(((2 * X.c.level / 5 + 2) * m.p * X.st.atk / Y.st.def / 50 + 2) * mu * stab * (crit ? 1.5 : 1) * (.85 + Math.random() * .15)));
    Y.hp -= dmg; const [x, y] = isPlayer ? center(elY.querySelector('img')) : center(elY);
    burst(x, y, m.fx, 46); if (m.fx === 'bolt' || mu > 1) flash(FXC[m.fx][0] + '66'); screenShake();
    const tgt = isPlayer ? elY.querySelector('.bob') || elY : elY; tgt.classList.remove('hit'); void tgt.offsetWidth; tgt.classList.add('hit');
    floatText(x, y - 40, '-' + dmg); if (mu > 1) floatText(x, y + 30, 'SUPER EFFICACE !', 'eff'); else if (mu < 1) floatText(x, y + 30, 'Pas très efficace…', 'eff'); if (crit) floatText(x, y - 90, 'COUP CRITIQUE', 'eff');
    upd(Y, Y === A ? 'hpA' : 'hpB'); await sleep(900);
  };
  const enemyTurn = async () => { const ms = B.s.moves; const m = ms[Math.random() < .5 ? Math.floor(Math.random() * 2) : Math.floor(Math.random() * 4)]; await strike(B, A, m, elA, false) };
  const end = async won => {
    over = true; await sleep(300);
    if (won) { elB.animate([{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(.3) translateY(80px)' }], { duration: 700, fill: 'forwards' }); burst(W() / 2, H() * .4, 'gold', 80) }
    else elA.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateY(80px)' }], { duration: 700, fill: 'forwards' });
    banner(won ? 'VICTOIRE !' : 'K.O.…', won ? '+120 XP pour ton Mal · +2 PoteOrbs' : '+40 XP · +1 PoteOrb. Revanche ?');
    try { await rpc('pd_battle', { p_key: KEY, p_mine: A.c.id, p_opp: oc.id, p_won: won }); if (won) window.dailyTrack?.('win'); await refresh() } catch (e) { toast(esc(e.message)) }
    setUI(`<div class="row"><button class="btn ghost" onclick="cleanupBattle();openCollection()">Collection</button><button class="btn" onclick="cleanupBattle();screenMain()">Continuer</button></div>`);
  };
  window.cleanupBattle = () => { top.remove(); elA.remove(); clearWorld(); banner(null) };
  const turn = async k => {
    if (busy || over) return; busy = true; ui();
    const m = A.s.moves[k]; const first = A.st.vit >= B.st.vit;
    if (first) { await strike(A, B, m, elB, true); if (B.hp <= 0) return end(true); await enemyTurn(); if (A.hp <= 0) return end(false) }
    else { await enemyTurn(); if (A.hp <= 0) return end(false); await strike(A, B, m, elB, true); if (B.hp <= 0) return end(true) }
    busy = false; ui();
  };
  window.bMove = turn;
  window.bPotion = async () => { if (busy || over) return; if (ME.potions < 1) return toast('Plus de potions'); ME.potions--; renderHud(); A.hp = Math.min(A.max, A.hp + Math.round(A.max * .5)); upd(A, 'hpA'); burst(80, H() - 260, 'leaf', 30); busy = true; ui(); await sleep(500); await enemyTurn(); if (A.hp <= 0) return end(false); busy = false; ui() };
  window.bFlee = () => { window.cleanupBattle(); screenMain() };
  banner(`${esc(o.name.toUpperCase())} DÉFIE ${esc(ME.name.toUpperCase())} !`, 'Bouge ton tel : le combat est ancré devant toi');
  setTimeout(() => banner(null), 2200); ui();
};

/* ============ Boot ============ */
async function boot() {
  if (DEMO) demoBadge();
  const h = DEMO ? null : location.hash.match(/^#k\/([a-f0-9]{20,})/);
  if (h) { KEY = h[1]; saveKey(KEY); history.replaceState(null, '', location.pathname + location.search) }
  if (!KEY) return screenNoKey();
  try { await refresh() } catch { return toast('Connexion impossible. Réessaie.') }
  if (!ME) { try { await sleep(1500); await refresh() } catch { } }
  if (!ME) { const ks = JSON.parse(localStorage.getItem('pd.keys') || '[]').filter(k => k !== KEY); for (const k of ks) { KEY = k; try { await refresh() } catch { } if (ME) { saveKey(k); break } } }
  if (!ME) { KEY = null; return screenNoKey() }
  if (ME.status !== 'active') return screenConsent();
  if (!ME.catches.some(c => c.starter)) {
    setUI(`<div class="center"><img src="img/poteorb.webp" style="width:130px" class="bob"><h1>POTEDEX</h1><p>Le monde autour de toi est plein de Mals cachés.<br>Commence par choisir ton partenaire.</p><button class="btn" id="st" style="max-width:300px">Activer la caméra et commencer</button><p style="font-size:12px;color:var(--mut)">Caméra et mouvements restent sur ton tel.</p></div>`);
    $('#st').onclick = async () => { await askMotion(); await startCam(); screenStarter() };
    return;
  }
  screenMain();
  if (!window.__flip) { window.__flip = 1; const b = document.createElement('button'); b.id = 'camflip'; b.textContent = '🔄'; b.title = 'Changer de caméra'; b.style.cssText = 'position:fixed;right:44px;top:calc(env(safe-area-inset-top) + 172px);z-index:6;width:40px;height:40px;border-radius:50%;background:rgba(10,10,12,.72);border:1px solid #d4af3766;font-size:18px;backdrop-filter:blur(8px)'; b.onclick = () => window.flipCam(); document.body.append(b) }
  if (!window.__shop) try { window.__shop = 1; initShop({ rpc, key: () => KEY, me: () => ME, esc, sheet, toast, refresh: async () => { await refresh(); renderHud() } }) } catch (e) { console.warn('shop', e) }
  if (!window.__daily) try { window.__daily = 1; initDaily({ rpc, key: () => KEY, me: () => ME, esc, img, sheet, toast }); dailyPill() } catch (e) { console.warn('daily', e) }
  if (!window.__rares) try { window.__rares = 1; initRares() } catch (e) { console.warn('rares', e) }
  if (!window.MAP) try { window.MAP = initMap({ rpc, key: () => KEY, me: () => ME, toast, esc, encounter, SPECIES, TYPES, RARITY, img, EVO }); window.MAP.onMain?.() } catch (e) { console.warn('map', e) }
  if (!window.PVP) window.PVP = initPvp({ rpc, key: () => KEY, me: () => ME, esc, img, SPECIES, TYPES, sheet, toast, setUI, banner, sleep, burst, flash, floatText, screenShake, moveName, center, creatureEl, anchor, clearWorld, startCam, askMotion, refresh, screenMain, W, H });
  if (!window.CARDS) { window.CARDS = initCards({ rpc, key: () => KEY, me: () => ME, esc, img, SPECIES, TYPES, RARITY, sheet, toast, refresh }); window.CARDS.photos() }
  if (!window.__cd) { window.__cd = 1;
    initCombat({ rpc, key: () => KEY, me: () => ME, toast, esc, img, SPECIES, isMain: () => !!document.querySelector('#spotbar'),
      launchBattle: async opp => { await refresh(); const mine = (ME.catches.find(c => c.starter) || ME.catches[0]).id; window._oppList = [opp]; startBattle(mine, 0, 0) } });
    window.RAIDS = initRaids({ rpc, key: () => KEY, me: () => ME, refresh, cell: () => CELL, around, anchor, unanchor, clearWorld, creatureEl, burst, flash, screenShake, floatText, moveName, center, banner, setUI, sheet, toast, esc, sleep, startCam, askMotion, screenMain: () => screenMain(), W, H }); window.RAIDS?.onMain?.();
    window.encounter = encounter;
    window.STORY = initStory({ rpc, key: () => KEY, me: () => ME, refresh, SPECIES, TYPES, EVO, img, esc, anchor, unanchor, clearWorld, burst, flash, banner, setUI, sheet, toast, sleep, startCam, askMotion, screenMain: () => screenMain(), W, H }); window.STORY?.onMain?.();
    if (window.MAP) { window.PD_MAP = { setMarkers: (id, ms) => { MAP.clearLayer(id); MAP.addLayer(id, ms.map(m => ({ ...m, cta: m.kind === 'story' ? 'Voir le chapitre' : 'Entrer', radius: 70, onClick: m.onTap }))) } }; const pm = window.PD_STORY?.markers?.(); if (pm?.length) window.PD_MAP.setMarkers('histoire', pm) }
    initTrades({ rpc, key: () => KEY, me: () => ME, refresh, sheet, toast, esc, img, SPECIES, TYPES, RARITY, flash, burst });
  }
}
addEventListener('hashchange', boot);
boot();
if ('serviceWorker' in navigator && !TEST) navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => r.update()).catch(() => {});
if (TEST) window.__awaken = awaken;
