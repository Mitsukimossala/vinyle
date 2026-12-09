import { SPECIES, STARTERS, TYPES, mult, fromObject, rollRarity, rollStats, statsOf, img, RARITY, FR } from './data.js';

/* ============ API (Supabase RPC, publishable key only) ============ */
const SB = 'https://rbuxtuftbcmesobxdawz.supabase.co', PK = 'sb_publishable_d-A7OMACyAEkLOv_BYaWeA_DdKNUv3K';
async function rpc(fn, args = {}) {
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

let KEY = localStorage.getItem('pd.key'), ME = null;
async function refresh() { ME = await rpc('pd_me', { p_key: KEY }); renderHud(); return ME }
const lvlOf = xp => Math.floor(Math.sqrt(xp / 100)) + 1;

/* ============ Camera + orientation (AR) ============ */
let camOn = false;
async function startCam() {
  if (camOn) return;
  try {
    const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
    $('#cam').srcObject = s; await $('#cam').play(); camOn = true;
  } catch { toast('Autorise la caméra dans Safari pour jouer en AR') }
}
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
function anchor(el, opts = {}) { const a = { el, yaw0: yaw + (opts.dyaw || 0), y: opts.y ?? .52, size: opts.size ?? .6 }; anchors.add(a); $('#world').append(el); place(a); return a }
function unanchor(a) { anchors.delete(a); a.el.remove() }
function clearWorld() { anchors.forEach(unanchor) }
const FOV = 75;
function place(a) {
  let d = ((yaw - a.yaw0 + 540) % 360) - 180;
  const px = W() / 2 - d * (W() / FOV);
  const py = H() * a.y + (hasOri ? (pitch - 80) * (H() / 70) : 0);
  const s = Math.min(W(), 420) * a.size;
  Object.assign(a.el.style, { width: s + 'px', left: px - s / 2 + 'px', top: py - s + 'px' });
}
(function loop() { anchors.forEach(place); requestAnimationFrame(loop) })();

function creatureEl(sp, label) {
  const d = document.createElement('div'); d.className = 'cr pop';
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
}
function setUI(html) { $('#ui').innerHTML = html }
function banner(t, sub) { document.querySelectorAll('.banner').forEach(b => b.remove()); if (!t) return; const b = document.createElement('div'); b.className = 'banner'; b.innerHTML = `<b>${t}</b>${sub ? `<small>${sub}</small>` : ''}`; document.body.append(b) }
function sheet(html) { const s = $('#sheet'); if (html == null) { s.classList.add('hide'); s.innerHTML = ''; return } s.innerHTML = html; s.classList.remove('hide'); s.scrollTop = 0 }
window.closeSheet = () => sheet(null);

/* ============ Screens ============ */
function screenNoKey() {
  setUI(''); $('#hud').innerHTML = '';
  $('#ui').innerHTML = `<div class="center"><img src="img/poteorb.webp" style="width:120px" class="bob"><h1>POTEDEX</h1><p>Jeu privé de la bande.<br>Demande ton lien perso à Mitsuki pour entrer.</p></div>`;
}
function screenConsent() {
  let loc = false;
  $('#ui').innerHTML = `<div class="center" style="justify-content:flex-start;padding-top:calc(50px + env(safe-area-inset-top));overflow:auto">
  <img src="img/poteorb.webp" style="width:90px" class="bob"><h1>Yo ${esc(ME.name)} !</h1>
  <p>Mitsuki t'a invité dans le PoteDex, le jeu privé de la bande : attrape des Mals dans le vrai monde, et affronte tes potes en AR.</p>
  <div class="pn" style="text-align:left;margin:0;width:100%"><div class="lb">Ce que tu acceptes</div>
  <p style="font-size:13.5px;color:#ccc">• Ta carte de dresseur (nom, niveau, Mals) est visible <b style="color:var(--g2)">seulement par la bande</b>.<br>• Aucune photo n'est envoyée : la caméra reste sur ton tel.<br>• Tu peux te retirer quand tu veux, tout est effacé.</p>
  <div class="tgl" style="margin-top:10px"><span>Montrer ma position approximative (≈200 m, 1 h max) à la bande<br><small style="color:var(--mut)">Désactivé par défaut. Tu peux changer après.</small></span><button class="sw" id="locsw"></button></div></div>
  <button class="btn" id="okb">OK, je suis dans le Dex</button><button class="btn red" id="nob">Non merci, supprimer mon invitation</button></div>`;
  $('#locsw').onclick = e => { loc = !loc; e.target.classList.toggle('on', loc) };
  $('#okb').onclick = async () => { await askMotion(); await rpc('pd_consent', { p_key: KEY, p_ok: true, p_loc: loc }); await refresh(); boot() };
  $('#nob').onclick = async () => { if (!confirm('Supprimer ton invitation ?')) return; await rpc('pd_consent', { p_key: KEY, p_ok: false }); localStorage.removeItem('pd.key'); KEY = null; $('#ui').innerHTML = `<div class="center"><h1>C'est fait</h1><p>Ton invitation est supprimée.</p></div>` };
}

/* ---- Starter ---- */
async function screenStarter() {
  await startCam(); clearWorld();
  banner('CHOISIS TON PARTENAIRE', 'Tourne-toi : 3 Mals t\'attendent. Touche celle que tu veux.');
  const as = STARTERS.map((sp, i) => { const s = SPECIES[sp]; const el = creatureEl(sp, `${TYPES[s.type].i} ${s.name}`); el.style.animationDelay = i * .25 + 's'; const a = anchor(el, { dyaw: (i - 1) * 24, size: .3, y: .6 }); el.onclick = () => pickStarter(sp); return a });
  if (!hasOri) as.forEach((a, i) => { a.yaw0 = yaw + (i - 1) * 24 });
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
  clearWorld(); banner(null); sheet(null); startCam();
  setUI(`<div class="bx" style="text-align:center;font-size:12.5px;margin-bottom:14px">Vise un objet (canette, plante, vélo, chat…) et lance un scan pour révéler le Mal caché.</div>
  <div class="dock"><button class="dk" onclick="openCollection()"><i>🃏</i>Collection</button><button class="dk" onclick="openBande()"><i>👥</i>Bande</button>
  <button class="dk big" onclick="scan()"><i><img src="img/poteorb.webp"></i>SCANNER</button>
  <button class="dk" onclick="openBattle()"><i>⚔️</i>Combat</button><button class="dk" onclick="openMe()"><i>🪪</i>Carte</button></div>`);
}

/* ---- Object scan -> creature ---- */
let coco, cocoP;
const loadCoco = () => cocoP ||= (async () => { if (TEST) await tf.setBackend('cpu'); await tf.ready(); coco = await cocoSsd.load({ base: 'lite_mobilenet_v2', modelUrl: new URL('lib/coco/model.json', location.href).href }); return coco })();
let scanning = false;
window.scan = async () => {
  if (scanning) return; scanning = true;
  const fr = document.createElement('div'); fr.className = 'scanframe'; fr.innerHTML = '<i></i><i></i><i></i><i></i><div class="ln"></div>'; document.body.append(fr);
  banner('SCAN EN COURS…', 'Garde l\'objet dans le cadre');
  try {
    await loadCoco();
    let found = null;
    for (let t = 0; t < 12 && !found; t++) {
      const v = $('#cam'); const src = TEST && window.__scanImg ? window.__scanImg : v;
      if (src.readyState === undefined || src.readyState >= 2) {
        const preds = (await coco.detect(src, 6, .45)).filter(p => fromObject(p.class) !== null && p.class !== 'person');
        if (preds.length) found = preds.sort((a, b) => b.score - a.score)[0];
      }
      if (!found) await sleep(400);
    }
    fr.remove();
    if (!found) { banner('RIEN ICI…', 'Aucun objet magique repéré. Essaie une canette, une plante, un vélo…'); setTimeout(() => banner(null), 2600); return }
    const sp = fromObject(found.class), rar = rollRarity(sp);
    flash('#f6e27a'); burst(W() / 2, H() * .42, 'gold', 40);
    banner(`OBJET DÉTECTÉ : ${esc((FR[found.class] || found.class).toUpperCase())}`, `Un Mal ${TYPES[SPECIES[sp].type].i} ${SPECIES[sp].type} se cachait dedans !`);
    await sleep(900); encounter(sp, rar, 'scan', null);
  } catch (e) { fr.remove(); banner(null); toast('Scan impossible : ' + esc(e.message)) }
  finally { scanning = false }
};

/* ---- Encounter + PoteOrb catch ---- */
let enc = null;
function encounter(sp, rarity, source, spawnId) {
  clearWorld(); const s = SPECIES[sp];
  const el = creatureEl(sp, `${TYPES[s.type].i} ${s.name} · ${RARITY[rarity]}`); const a = anchor(el, { size: .5, y: .62 });
  enc = { sp, rarity, source, spawnId, a, tries: 0 };
  banner(rarity >= 4 ? `✦ ${RARITY[rarity].toUpperCase()} ✦` : 'UN MAL APPARAÎT !', `${s.name} sauvage`);
  setUI(`<div class="dock"><button class="dk" onclick="screenMain()"><i>🏃</i>Fuir</button>
  <button class="dk big" id="throw"><i><img src="img/poteorb.webp"></i>LANCER</button><button class="dk" onclick="openCollection()"><i>🃏</i>Collection</button></div>`);
  $('#throw').onclick = throwOrb;
}
window.screenMain = screenMain;
async function throwOrb() {
  if (!enc || enc.busy) return; if (ME.orbs < 1) return toast('Plus de PoteOrbs ! Gagne des combats pour en récupérer.');
  enc.busy = true; const [tx, ty] = center(enc.a.el.querySelector('img'));
  const o = document.createElement('img'); o.src = 'img/poteorb.webp'; o.className = 'orb'; document.body.append(o);
  const sx = W() / 2 - 36, sy = H() - 150;
  await o.animate([{ left: sx + 'px', top: sy + 'px', transform: 'scale(1) rotate(0)' }, { left: (sx + tx - 36) / 2 + 'px', top: Math.min(sy, ty) - 160 + 'px', transform: 'scale(.8) rotate(360deg)', offset: .5 }, { left: tx - 36 + 'px', top: ty - 36 + 'px', transform: 'scale(.6) rotate(720deg)' }], { duration: 750, easing: 'ease-in', fill: 'forwards' }).finished;
  flash('#fff8d0'); burst(tx, ty, 'gold', 50);
  await enc.a.el.animate([{ transform: 'scale(1)', filter: 'brightness(1)' }, { transform: 'scale(.05) translateY(-200px)', filter: 'brightness(4)', opacity: 0 }], { duration: 450, fill: 'forwards' }).finished;
  await o.animate([{ top: ty - 36 + 'px' }, { top: ty + 60 + 'px' }], { duration: 300, easing: 'cubic-bezier(.5,0,.8,1.4)', fill: 'forwards' }).finished;
  const chance = [0, .85, .72, .55, .4, .25][enc.rarity] + enc.tries * .08;
  for (let i = 0; i < 3; i++) { await sleep(350); await o.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(-22deg)' }, { transform: 'rotate(18deg)' }, { transform: 'rotate(0)' }], { duration: 450 }).finished; if (i === 1 && Math.random() > chance) break; if (i === 2) { enc.ok = true } }
  const [ox, oy] = center(o);
  if (enc.ok) {
    burst(ox, oy, 'gold', 70); flash('#f6e27a'); navigator.vibrate?.([30, 50, 80]);
    try {
      const c = await rpc('pd_catch', { p_key: KEY, p_species: enc.sp, p_nick: SPECIES[enc.sp].name, p_rarity: enc.rarity, p_stats: rollStats(), p_source: enc.source, p_spawn: enc.spawnId, p_starter: false });
      o.remove(); await refresh(); clearWorld();
      banner('CAPTURÉ !', `${SPECIES[c.species].name} niv. ${c.level} rejoint ta collection · +${50 * c.rarity} XP`);
      setUI(`<div class="row"><button class="btn ghost" onclick="openCollection()">Voir la collection</button><button class="btn" onclick="screenMain()">Continuer</button></div>`);
    } catch (e) { o.remove(); toast(esc(e.message)); screenMain() }
  } else {
    o.remove(); burst(ox, oy, 'hit', 30);
    ME.orbs--; renderHud(); enc.tries++; enc.busy = false; enc.ok = false;
    enc.a.el.animate([{ transform: 'scale(.05)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { duration: 400, fill: 'forwards' });
    if (Math.random() < .18 * enc.tries) { banner('IL S\'EST ENFUI…'); await sleep(900); unanchor(enc.a); await sleep(900); return screenMain() }
    banner('PRESQUE !', 'Il est sorti de la PoteOrb. Relance !');
    // server only spends orbs on success: sync the visible count
    setTimeout(refresh, 1500);
  }
}

/* ---- Collection ---- */
window.openCollection = async () => {
  await refresh(); const cs = ME.catches.slice().reverse();
  sheet(`<div class="sh-h"><div><div class="k">PoteDex</div><h2>Ma collection · ${new Set(cs.map(c => c.species)).size}/${Object.keys(SPECIES).length}</h2></div><button class="x" onclick="closeSheet()">✕</button></div>
  <div class="grid">${cs.map(c => { const s = SPECIES[c.species]; return `<div class="cc r${c.rarity}b" onclick="openCreature('${c.id}')"><span class="r r${c.rarity}">${RARITY[c.rarity]}</span><div class="im"><img src="${img(c.species)}"></div><div class="n">${esc(c.nickname || s.name)}${c.starter ? ' ⭐' : ''}</div><div class="s"><span class="tp" style="background:${TYPES[s.type].c}">${TYPES[s.type].i} ${s.type}</span> · Niv. ${c.level}</div></div>` }).join('')}</div>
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
  <div style="padding:0 16px"><button class="btn" onclick="openBattle('${c.id}')">⚔️ Combattre avec</button></div>`);
};

/* ---- Trainer card ---- */
window.openMe = async () => {
  await refresh(); const L = lvlOf(ME.xp), st = ME.catches.find(c => c.starter);
  sheet(`<div class="sh-h"><div><div class="k">Carte de dresseur</div><h2>${esc(ME.name)}</h2></div><button class="x" onclick="closeSheet()">✕</button></div>
  <div style="margin:0 16px" class="cc r5b"><div class="row" style="justify-content:space-between"><span style="letter-spacing:4px;font-weight:300">POTEDEX</span><span style="width:38px;height:28px;border-radius:6px;background:linear-gradient(135deg,var(--g2),var(--g3))"></span></div>
  <div class="row" style="margin-top:14px;align-items:flex-end">${st ? `<img src="${img(st.species)}" style="width:96px;height:96px;object-fit:contain">` : ''}<div><div class="k">Dresseur</div><div style="font-size:28px;font-weight:800;background:linear-gradient(90deg,var(--g2),var(--gold),#fff3c4);-webkit-background-clip:text;background-clip:text;color:transparent">${esc(ME.name.toUpperCase())}</div><div style="color:var(--gold)">${'★'.repeat(Math.min(5, 1 + Math.floor(ME.wins / 5)))}</div></div></div>
  <div class="row" style="justify-content:space-between;margin-top:12px;font-family:Menlo,monospace;letter-spacing:2px;font-size:12px;opacity:.85"><span>NIV. ${L}</span><span>${ME.catches.length} MALS</span><span>${ME.wins} VICTOIRES</span></div></div>
  <div class="pn"><div class="tgl"><span>Partager ma position approx. avec la bande</span><button class="sw ${ME.loc_share ? 'on' : ''}" onclick="toggleLoc(this)"></button></div><p style="font-size:12px;color:var(--mut)">Carte des potes : bientôt. Position arrondie ≈200 m, expire au bout d'1 h.</p></div>
  <div style="padding:0 16px"><button class="btn red" onclick="leave()">Quitter le PoteDex et tout supprimer</button></div>`);
};
window.toggleLoc = async b => { const on = !b.classList.contains('on'); await rpc('pd_consent', { p_key: KEY, p_ok: true, p_loc: on }); b.classList.toggle('on', on) };
window.leave = async () => { if (ME.is_admin) return toast('Tu es l\'admin : tu ne peux pas te supprimer ici.'); if (!confirm('Supprimer ton compte, tes Mals et ta carte ?')) return; await rpc('pd_consent', { p_key: KEY, p_ok: false }); localStorage.removeItem('pd.key'); location.hash = ''; location.reload() };

/* ---- Bande (admin invites) ---- */
window.openBande = async () => {
  const opp = await rpc('pd_opponents', { p_key: KEY }); let adm = '';
  if (ME.is_admin) {
    const all = await rpc('pd_admin_list', { p_key: KEY });
    adm = `<div class="pn"><div class="lb">Admin · ajouter un pote</div><div class="row"><input type="text" id="invn" placeholder="Nom de dresseur" maxlength="20"><button class="btn" style="width:auto;padding:12px 16px" onclick="invite()">＋</button></div>
    <p style="font-size:12px;color:var(--mut);margin-top:8px">Il reçoit un lien perso. Tant qu'il n'a pas tapé « OK, je suis dans le Dex », il n'apparaît nulle part.</p></div>
    <div class="pn list">${all.filter(t => t.key !== KEY).map(t => `<div class="it"><b style="flex:1">${esc(t.name)}</b>${t.status === 'active' ? '<span class="tp r5">Actif</span>' : `<span class="tp" style="background:#ff9f43">En attente</span><button class="x" style="width:auto;padding:0 10px;border-radius:12px;font-size:12px" onclick="shareInv('${t.key}','${esc(t.name)}')">Lien</button>`}<button class="x" onclick="delT('${t.id}')">🗑</button></div>`).join('') || '<p style="color:var(--mut);font-size:13px">Personne encore.</p>'}</div>`;
  }
  sheet(`<div class="sh-h"><div><div class="k">PoteDex</div><h2>La bande</h2></div><button class="x" onclick="closeSheet()">✕</button></div>
  <div class="pn list">${opp.map(o => `<div class="it">${o.team[0] ? `<img src="${img(o.team[0].species)}">` : ''}<div style="flex:1"><b>${esc(o.name)}</b><div style="font-size:12px;color:var(--mut)">Niv. ${lvlOf(o.xp)} · ${o.team.length} Mal(s)</div></div></div>`).join('') || '<p style="color:var(--mut);font-size:13px">Aucun pote actif pour l\'instant.</p>'}</div>${adm}`);
};
window.invite = async () => { const n = $('#invn').value.trim(); if (!n) return; const r = await rpc('pd_invite', { p_key: KEY, p_name: n }); await shareInv(r.key, n); openBande() };
window.shareInv = async (k, n) => {
  const url = `${location.origin}${location.pathname}#k/${k}`, text = `Yo ${n} ! Je t'ai invité dans mon PoteDex 😎 Attrape des Mals dans la vraie vie et affronte la bande en AR. Ouvre ton lien perso (et garde-le pour toi) :`;
  try { if (navigator.share) return await navigator.share({ text, url }) } catch { return }
  await navigator.clipboard?.writeText(`${text} ${url}`); toast('Lien copié ✓');
};
window.delT = async id => { if (!confirm('Supprimer ce dresseur et ses Mals ?')) return; await rpc('pd_admin_delete', { p_key: KEY, p_id: id }); openBande() };

/* ============ AR Battle ============ */
window.openBattle = async (mineId) => {
  await refresh(); if (!ME.catches.length) return toast('Il te faut un Mal !');
  const opp = await rpc('pd_opponents', { p_key: KEY });
  const mine = mineId || (ME.catches.find(c => c.starter) || ME.catches[0]).id;
  const wild = { id: null, name: 'Dresseur fantôme', team: [{ id: null, species: Object.keys(SPECIES).filter(k => k !== 'aurifex')[Math.floor(Math.random() * 12)], level: Math.max(3, (ME.catches.find(c => c.id === mine)?.level || 5) - 1 + Math.floor(Math.random() * 3)), rarity: 1, stats: rollStats(), nickname: null }] };
  const list = [...opp.filter(o => o.team.length), wild];
  sheet(`<div class="sh-h"><div><div class="k">Combat AR</div><h2>Choisis ton duel</h2></div><button class="x" onclick="closeSheet()">✕</button></div>
  <div class="pn"><div class="lb">Ton Mal</div><div style="display:flex;gap:8px;overflow-x:auto">${ME.catches.map(c => `<button class="cc ${c.id === mine ? 'r5b' : ''}" style="flex:none;width:96px;color:var(--fg)" onclick="openBattle('${c.id}')"><img src="${img(c.species)}" style="height:60px"><div style="font-size:11px;font-weight:800">${esc(c.nickname || SPECIES[c.species].name)}<br>Niv. ${c.level}</div></button>`).join('')}</div></div>
  <div class="pn list"><div class="lb">Adversaire</div>${list.map((o, i) => o.team.map((c, j) => `<div class="it" onclick="startBattle('${mine}',${i},${j})"><img src="${img(c.species)}"><div style="flex:1"><b>${esc(c.nickname || SPECIES[c.species].name)}</b> <span style="font-size:12px;color:var(--mut)">Niv. ${c.level}</span><div style="font-size:12px;color:var(--mut)">${esc(o.name)}</div></div><span class="tp r5">⚔️</span></div>`).join('')).join('')}</div>
  <p style="font-size:12px;color:var(--mut);padding:0 20px">Le combat se joue en AR. Le Mal adverse est joué par l'IA avec ses vraies stats. Duel en direct avec un pote : bientôt.</p>`);
  window._oppList = list;
};
window.startBattle = async (mineId, i, j) => {
  sheet(null); await askMotion(); await startCam(); clearWorld(); banner(null);
  const o = window._oppList[i], oc = o.team[j], mc = ME.catches.find(c => c.id === mineId);
  const mk = (c, who) => { const st = statsOf(c); return { c, s: SPECIES[c.species], st, hp: st.pv, max: st.pv, who } };
  const A = mk(mc, ME.name), B = mk(oc, o.name);
  const elB = creatureEl(oc.species, null); const aB = anchor(elB, { size: .46, y: .56 });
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
    try { await rpc('pd_battle', { p_key: KEY, p_mine: A.c.id, p_opp: oc.id, p_won: won }); await refresh() } catch (e) { toast(esc(e.message)) }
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
  const h = location.hash.match(/^#k\/([a-f0-9]{20,})/);
  if (h) { KEY = h[1]; localStorage.setItem('pd.key', KEY); history.replaceState(null, '', location.pathname + location.search) }
  if (!KEY) return screenNoKey();
  try { await refresh() } catch { return toast('Connexion impossible. Réessaie.') }
  if (!ME) { localStorage.removeItem('pd.key'); KEY = null; return screenNoKey() }
  if (ME.status !== 'active') return screenConsent();
  if (!ME.catches.some(c => c.starter)) {
    setUI(`<div class="center"><img src="img/poteorb.webp" style="width:130px" class="bob"><h1>POTEDEX</h1><p>Le monde autour de toi est plein de Mals cachés.<br>Commence par choisir ton partenaire.</p><button class="btn" id="st" style="max-width:300px">Activer la caméra et commencer</button><p style="font-size:12px;color:var(--mut)">Caméra et mouvements restent sur ton tel.</p></div>`);
    $('#st').onclick = async () => { await askMotion(); await startCam(); screenStarter() };
    return;
  }
  screenMain();
}
addEventListener('hashchange', boot);
boot();
if ('serviceWorker' in navigator && !TEST) navigator.serviceWorker.register('sw.js').catch(() => {});
