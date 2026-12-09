// PoteDex · Échanges — self-contained module.
// Usage in game.js:
//   import { initTrades } from './echanges.js';
//   initTrades({ rpc, key: () => KEY, me: () => ME, refresh, sheet, toast, esc, img, SPECIES, TYPES, RARITY, flash, burst });
// then call window.openTrade() (e.g. from the Bande sheet or the Mal sheet: openTrade('<catchId>') preselects it).
export function initTrades(d) {
  const { rpc, sheet, toast, esc, img, SPECIES, TYPES, RARITY } = d;
  injectTradeCss();
  const $ = s => document.querySelector(s);
  let T = null, poll = null, pre = null, sig = '';
  const stop = () => { clearInterval(poll); poll = null };
  const nm = c => esc(c.nickname || SPECIES[c.species]?.name || c.species);
  const err = e => toast(esc(String(e.message || e).replace(/^.*?:\s*/, '')));

  const card = (c, label, ok) => c ? `<div class="tr-card ${ok ? 'ok' : ''}"><span class="r r${c.rarity}">${RARITY[c.rarity]}</span>
      <img src="${img(c.species)}"><b>${nm(c)}</b><small><span class="tp" style="background:${TYPES[SPECIES[c.species].type].c}">${TYPES[SPECIES[c.species].type].i} ${SPECIES[c.species].type}</span> · Niv. ${c.level}</small>
      <em>${label}${ok ? ' · ✓ validé' : ''}</em></div>`
    : `<div class="tr-card empty"><i>?</i><em>${label}</em></div>`;

  // entry screen
  window.openTrade = (preId) => {
    stop(); pre = preId || null;
    sheet(`<div class="sh-h"><div><div class="k">PoteDex</div><h2>Échange</h2></div><button class="x" onclick="closeTrade()">✕</button></div>
    <div class="pn"><div class="lb">Face à face</div><p style="font-size:13.5px;color:var(--mut);margin-bottom:12px">Mettez-vous côte à côte. L'un montre son code, l'autre le tape. Chacun choisit un Mal, puis vous validez tous les deux.</p>
      <button class="btn" onclick="tradeOpen()">🔁 Montrer mon code</button></div>
    <div class="pn"><div class="lb">Code de ton pote</div><input type="text" id="trcode" inputmode="numeric" maxlength="4" placeholder="0000" style="text-align:center;font-size:28px;letter-spacing:10px;font-weight:900">
      <button class="btn ghost" style="margin-top:10px" onclick="tradeJoin()">Rejoindre</button></div>`);
  };
  window.closeTrade = async () => { stop(); if (T && T.status === 'open') { try { await rpc('pd_trade_cancel', { p_key: d.key(), p_id: T.id }) } catch { } } T = null; sheet(null) };
  window.tradeOpen = async () => { try { T = await rpc('pd_trade_open', { p_key: d.key() }); room() } catch (e) { err(e) } };
  window.tradeJoin = async () => {
    const c = ($('#trcode')?.value || '').replace(/\D/g, ''); if (c.length !== 4) return toast('Tape les 4 chiffres');
    try { T = await rpc('pd_trade_join', { p_key: d.key(), p_code: c }); room() } catch (e) { err(e) }
  };
  window.tradePick = async id => { try { T = await rpc('pd_trade_pick', { p_key: d.key(), p_id: T.id, p_catch: id }); render(true) } catch (e) { err(e) } };
  window.tradeOk = async () => {
    const b = $('#trok'); if (b) b.disabled = true;
    try { T = await rpc('pd_trade_ok', { p_key: d.key(), p_id: T.id, p_rev: T.rev }); T.status === 'done' ? done() : render(true) } catch (e) { err(e); tick() }
  };

  async function room() {
    await d.refresh(); sig = ''; render(true);
    if (pre && T.them?.name) { const p = pre; pre = null; window.tradePick(p) }
    stop(); poll = setInterval(tick, 1500);
  }
  async function tick() {
    if (!T) return stop();
    try { T = await rpc('pd_trade_state', { p_key: d.key(), p_id: T.id }) } catch { return }
    if (T.status === 'done') return done();
    if (T.status === 'cancelled') { stop(); toast('Échange annulé'); T = null; return window.openTrade() }
    if (pre && T.them?.name) { const p = pre; pre = null; window.tradePick(p) }
    render(false);
  }
  function render(force) {
    const s = JSON.stringify([T.rev, T.me.ok, T.them.ok, T.them.name, T.status]);
    const t = $('#trtime'); if (t) t.textContent = `${Math.floor(T.expires_in / 60)}:${String(T.expires_in % 60).padStart(2, '0')}`;
    if (!force && s === sig) return; sig = s;
    const waiting = !T.them.name;
    const mine = d.me().catches.filter(c => !c.starter);
    const both = T.me.mal && T.them.mal;
    const keep = $('#sheet')?.scrollTop || 0;
    sheet(`<div class="sh-h"><div><div class="k">Échange · expire dans <span id="trtime"></span></div><h2>${waiting ? 'Ton code' : 'Avec ' + esc(T.them.name)}</h2></div><button class="x" onclick="closeTrade()">✕</button></div>
    ${waiting ? `<div class="pn" style="text-align:center"><div class="tr-code">${esc(T.code)}</div><p style="font-size:13px;color:var(--mut);margin-top:8px">Montre ce code à ton pote. Il le tape dans Bande → Échanger.</p><div class="tr-wait"><i></i><i></i><i></i></div></div>`
      : `<div class="tr-duo">${card(T.me.mal, 'Tu donnes', T.me.ok)}<div class="tr-x">⇄</div>${card(T.them.mal, esc(T.them.name) + ' donne', T.them.ok)}</div>
      <div style="padding:0 16px">${both ? `<button class="btn" id="trok" ${T.me.ok ? 'disabled' : ''} onclick="tradeOk()">${T.me.ok ? (T.them.ok ? 'Échange…' : `En attente de ${esc(T.them.name)}…`) : '✓ Valider l\'échange'}</button>` : `<button class="btn ghost" disabled>${T.me.mal ? `${esc(T.them.name)} choisit son Mal…` : 'Choisis le Mal que tu donnes'}</button>`}</div>
      <div class="pn"><div class="lb">Ton Mal à donner</div>${mine.length ? `<div class="tr-pick">${mine.map(c => `<button class="cc ${T.me.mal?.id === c.id ? 'r5b' : ''}" onclick="tradePick('${c.id}')"><img src="${img(c.species)}"><div>${nm(c)}<br><small>Niv. ${c.level}</small></div></button>`).join('')}</div>` : `<p style="font-size:13px;color:var(--mut)">Attrape d'abord un Mal. Ton starter reste avec toi.</p>`}</div>
      <p style="font-size:11.5px;color:var(--mut);padding:0 18px 10px">Si quelqu'un change son Mal, les deux validations repartent à zéro. Ton starter ne peut pas être échangé.</p>`}`);
    $('#sheet').scrollTop = keep;
    const tt = $('#trtime'); if (tt) tt.textContent = `${Math.floor(T.expires_in / 60)}:${String(T.expires_in % 60).padStart(2, '0')}`;
  }

  // noir et or swap animation
  async function done() {
    stop(); const give = T.me.mal, get = T.them.mal, who = T.them.name; T = null; sheet(null);
    const o = document.createElement('div'); o.className = 'tr-anim';
    o.innerHTML = `<div class="tr-ring"></div><img class="tr-a" src="${img(give.species)}"><img class="tr-b" src="${img(get.species)}"><div class="tr-t"><b>ÉCHANGE RÉUSSI !</b><small>${nm(get)} rejoint ta collection · +30 XP</small></div>`;
    document.body.append(o); navigator.vibrate?.([30, 60, 30]);
    const E = { duration: 2600, easing: 'cubic-bezier(.6,0,.3,1)', fill: 'both' };
    o.querySelector('.tr-ring').animate([{ transform: 'scale(.2) rotate(0)', opacity: 0 }, { opacity: 1, offset: .3 }, { transform: 'scale(1) rotate(180deg)', offset: .6 }, { transform: 'scale(1.15) rotate(360deg)', opacity: .6 }], { ...E, duration: 2400 });
    o.querySelector('.tr-a').animate([{ transform: 'translate(-120px,80px) scale(.9)', opacity: 1 }, { transform: 'translate(-90px,0) scale(1)', offset: .35 }, { transform: 'translate(0,-110px) scale(.5)', opacity: 1, offset: .55 }, { transform: 'translate(160px,-40px) scale(.3)', opacity: 0, offset: .75 }, { opacity: 0 }], E);
    o.querySelector('.tr-b').animate([{ transform: 'translate(120px,-80px) scale(.6)', opacity: 0 }, { transform: 'translate(90px,0) scale(.8)', opacity: 1, offset: .35 }, { transform: 'translate(0,110px) scale(.5)', offset: .55 }, { transform: 'translate(0,0) scale(1.25)', offset: .8 }, { transform: 'translate(0,0) scale(1.15)', opacity: 1 }], E);
    o.querySelector('.tr-t').animate([{ opacity: 0, transform: 'translateY(20px)' }, { opacity: 1, transform: 'none' }], { duration: 600, delay: 1600, fill: 'both' });
    setTimeout(() => { d.flash?.('#f6e27a'); d.burst?.(innerWidth / 2, innerHeight * .45, 'gold', 60) }, 1300);
    o.onclick = () => o.remove(); setTimeout(() => o.remove(), 5200);
    await d.refresh(); d.onDone?.(get, who);
  }
}

export const TRADE_CSS = `
.tr-code{font-size:64px;font-weight:900;letter-spacing:14px;background:linear-gradient(90deg,#f6e27a,#d4af37,#fff3c4);-webkit-background-clip:text;background-clip:text;color:transparent;text-shadow:0 0 30px #d4af3733;font-family:inherit}
.tr-wait{display:flex;gap:6px;justify-content:center;margin-top:10px}.tr-wait i{width:7px;height:7px;border-radius:50%;background:var(--gold);animation:trdot 1.2s infinite}.tr-wait i:nth-child(2){animation-delay:.2s}.tr-wait i:nth-child(3){animation-delay:.4s}
@keyframes trdot{0%,100%{opacity:.2;transform:scale(.8)}50%{opacity:1;transform:scale(1.2)}}
.tr-duo{display:grid;grid-template-columns:1fr 26px 1fr;align-items:center;gap:6px;padding:4px 16px 12px}
.tr-x{color:var(--g2);font-size:22px;text-align:center;text-shadow:0 0 10px #d4af3799}
.tr-card{position:relative;border-radius:16px;border:1px solid var(--brd);background:linear-gradient(150deg,#2a2a2e,#0b0b0d 60%,#1c1c20);padding:26px 8px 10px;text-align:center;min-height:190px;display:flex;flex-direction:column;align-items:center;gap:4px;transition:box-shadow .3s,border-color .3s}
.tr-card img{height:88px;max-width:100%;object-fit:contain;filter:drop-shadow(0 6px 10px #000a)}
.tr-card b{font-size:14px}.tr-card small{font-size:11px;color:var(--mut)}.tr-card em{font-style:normal;font-size:10px;letter-spacing:1.2px;text-transform:uppercase;color:var(--mut);font-weight:800;margin-top:auto}
.tr-card .r{position:absolute;right:6px;top:6px;font-size:9.5px;font-weight:900;padding:2px 6px;border-radius:9px}
.tr-card.ok{border-color:var(--gold);box-shadow:0 0 22px #d4af3766}.tr-card.ok em{color:var(--g2)}
.tr-card.empty{justify-content:center;border-style:dashed}.tr-card.empty i{font-style:normal;font-size:40px;color:#d4af3755;font-weight:900}
.tr-pick{display:flex;gap:8px;overflow-x:auto;padding-bottom:4px}.tr-pick .cc{flex:none;width:92px;color:var(--fg);padding:8px;text-align:center;font-size:11px;font-weight:800}.tr-pick img{height:56px;max-width:100%;object-fit:contain}.tr-pick small{color:var(--mut);font-weight:700}
.btn:disabled{opacity:.55}
.tr-anim{position:fixed;inset:0;z-index:20;background:radial-gradient(circle at 50% 45%,#1c160acc,#000e 70%);display:flex;align-items:center;justify-content:center;overflow:hidden}
.tr-ring{position:absolute;left:50%;top:45%;width:240px;height:240px;margin:-120px 0 0 -120px;border-radius:50%;border:2px solid var(--gold);box-shadow:0 0 40px #d4af37aa,inset 0 0 40px #d4af3766;}
@keyframes trring{0%{transform:scale(.2) rotate(0);opacity:0}30%{opacity:1}60%{transform:scale(1) rotate(180deg)}100%{transform:scale(1.15) rotate(360deg);opacity:.6}}
.tr-a,.tr-b{position:absolute;top:45%;width:130px;height:130px;margin-top:-65px;object-fit:contain;filter:drop-shadow(0 0 18px #d4af37aa)}
.tr-a{left:50%;margin-left:-65px}.tr-b{left:50%;margin-left:-65px}
@keyframes tra{0%{transform:translate(-120px,80px) scale(.9)}35%{transform:translate(-90px,0) scale(1)}55%{transform:translate(0,-110px) scale(.5);opacity:1}75%{transform:translate(160px,-40px) scale(.3);opacity:0}100%{opacity:0}}
@keyframes trb{0%{transform:translate(120px,-80px) scale(.6);opacity:0}35%{transform:translate(90px,0) scale(.8);opacity:1}55%{transform:translate(0,110px) scale(.5)}80%{transform:translate(0,0) scale(1.25)}100%{transform:translate(0,0) scale(1.15)}}
.tr-t{position:absolute;left:0;right:0;bottom:16%;text-align:center;opacity:0}
.tr-t b{display:inline-block;font-size:22px;font-weight:900;letter-spacing:2px;padding:10px 18px;border:1px solid var(--gold);border-radius:14px;color:var(--g2);background:#0b0b0de6;transform:skewX(-6deg);text-shadow:0 0 12px #d4af3788}
.tr-t small{display:block;margin-top:10px;color:var(--fg);font-size:14px}
@keyframes trt{from{opacity:0;transform:translateY(20px)}to{opacity:1;transform:none}}
`;
export function injectTradeCss() { if (document.getElementById('trcss')) return; const s = document.createElement('style'); s.id = 'trcss'; s.textContent = TRADE_CSS; document.head.append(s) }
