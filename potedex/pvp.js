/* PoteDex · Duel en direct (PvP tour par tour, serveur arbitre) */
export function initPvp(C) {
  const { rpc, key, me, esc, img, SPECIES, TYPES, sheet, toast, setUI, banner, sleep, burst, flash, floatText, screenShake, moveName, center, creatureEl, anchor, clearWorld, startCam, askMotion, refresh, screenMain, W, H } = C;
  let cur = null, poll = null, inboxT = null, seenInv = new Set();
  const best = () => { const cs = me().catches; return [...cs].sort((a, b) => b.level - a.level)[0] };
  window.pvpInvite = async (to, name) => {
    try {
      const m = best(); const p = await rpc('pd_pvp_invite', { p_key: key(), p_to: to, p_mal: m.id });
      sheet(`<div class="sh-h"><div><div class="k">Duel en direct</div><h2>Défi envoyé</h2></div><button class="x" onclick="pvpQuit()">✕</button></div>
      <div class="pn" style="text-align:center"><img src="${img(m.species)}" style="height:110px" class="bob"><p style="margin-top:8px">Tu envoies <b>${esc(SPECIES[m.species].name)}</b> (Niv. ${m.level}).</p><p style="font-size:13px;color:var(--mut);margin-top:6px">On attend que <b>${esc(name)}</b> accepte… <span id="pvw">60</span> s</p></div>`);
      cur = p.id; watch();
    } catch (e) { toast(esc(e.message)) }
  };
  window.pvpQuit = async () => { if (cur) try { await rpc('pd_pvp_quit', { p_key: key(), p_id: cur }) } catch { } stop(); sheet(null) };
  function stop() { clearInterval(poll); poll = null; cur = null }
  function watch() {
    clearInterval(poll); let t0 = Date.now();
    poll = setInterval(async () => {
      if (!cur) return stop();
      let s; try { s = await rpc('pd_pvp_state', { p_key: key(), p_id: cur, p_move: null }) } catch { return }
      const w = document.getElementById('pvw'); if (w) w.textContent = Math.max(0, 60 - Math.round((Date.now() - t0) / 1000));
      if (s.state === 'cancel') { stop(); sheet(null); toast('Défi refusé ou expiré'); }
      else if (s.state === 'live' || s.state === 'done') { clearInterval(poll); fight(s) }
    }, 1000);
  }
  async function inbox() {
    if (!key() || cur || document.hidden || !document.querySelector('.dock')) return;
    try {
      const l = await rpc('pd_pvp_inbox', { p_key: key() }); const i = l.find(x => !seenInv.has(x.id)); if (!i) return; seenInv.add(i.id);
      const m = best(); navigator.vibrate?.([80, 40, 80]);
      sheet(`<div class="sh-h"><div><div class="k">Duel en direct</div><h2>${esc(i.from)} te défie !</h2></div><button class="x" onclick="pvpAns('${i.id}',false)">✕</button></div>
      <div class="pn" style="text-align:center"><img src="${img(i.species)}" style="height:100px" class="bob"><p>${esc(SPECIES[i.species]?.name || i.species)} · Niv. ${i.lvl}</p><p style="font-size:13px;color:var(--mut);margin-top:6px">Tu joues <b>${esc(SPECIES[m.species].name)}</b> (Niv. ${m.level}). Chacun joue son tour en direct.</p></div>
      <div style="padding:0 16px;display:grid;grid-template-columns:1fr 1fr;gap:10px"><button class="btn" onclick="pvpAns('${i.id}',true)">Accepter</button><button class="btn ghost" onclick="pvpAns('${i.id}',false)">Refuser</button></div>`);
    } catch { }
  }
  window.pvpAns = async (id, ok) => {
    try { const s = await rpc('pd_pvp_accept', { p_key: key(), p_id: id, p_mal: ok ? best().id : null }); if (!ok || !s) return sheet(null); cur = id; fight(s) } catch (e) { sheet(null); toast(esc(e.message)) }
  };
  async function fight(s0) {
    sheet(null); await askMotion(); await startCam(); clearWorld(); banner(null);
    const meS = s0.me, opS = meS === 'a' ? 'b' : 'a';
    const MY = s0[meS], OP = s0[opS], myName = s0[meS + '_name'], opName = s0[opS + '_name'];
    const elB = creatureEl(OP.species, null); anchor(elB, { d: 3.2, h: 1 });
    const elA = document.createElement('div'); elA.className = 'cr'; elA.innerHTML = `<img src="${img(MY.species)}" style="transform:scaleX(-1)"><div class="sh"></div>`;
    Object.assign(elA.style, { position: 'fixed', left: '-30px', bottom: 'calc(170px + env(safe-area-inset-bottom))', width: '44vw', maxWidth: '200px', zIndex: 3, pointerEvents: 'none' }); document.getElementById('world').append(elA);
    const box = (X, n, id) => `<div class="bx" id="${id}"><div class="row" style="justify-content:space-between;font-size:13px;font-weight:800"><span>${esc((X.nick || SPECIES[X.species].name).toUpperCase())} <span style="color:var(--mut);font-weight:600">${TYPES[X.type].i} Niv. ${X.lvl} · ${esc(n)}</span></span><span class="v">${X.hp}/${X.max}</span></div><div class="hp"><i style="width:${X.hp / X.max * 100}%"></i></div></div>`;
    const top = document.createElement('div'); top.id = 'btop'; Object.assign(top.style, { position: 'fixed', left: '14px', right: '14px', top: 'calc(54px + env(safe-area-inset-top))', zIndex: 6 }); top.innerHTML = box(OP, opName, 'hpB'); document.body.append(top);
    const upd = (X, id) => { const e = document.getElementById(id); if (!e) return; e.querySelector('.v').textContent = `${Math.max(0, X.hp)}/${X.max}`; const i = e.querySelector('.hp i'); i.style.width = Math.max(0, X.hp / X.max * 100) + '%'; i.classList.toggle('lo', X.hp / X.max < .3) };
    let shown = s0.n, busy = false, last = s0, done = false;
    const ui = s => setUI(`<div style="margin-bottom:8px">${box(s[meS], myName, 'hpA')}</div>
      <div class="bx" style="text-align:center;font-weight:800;margin-bottom:8px" id="pvt">${s.state === 'done' ? '' : s.turn === meS ? `À toi ! <span style="color:var(--mut)">${s.left} s</span>` : `Tour de ${esc(opName)}… <span style="color:var(--mut)">${s.left} s</span>`}</div>
      <div class="moves">${MY.moves.map((m, k) => `<button class="mv" ${s.turn !== meS || busy ? 'disabled' : ''} onclick="pvpMove(${k})">${esc(SPECIES[MY.species].moves?.[k]?.n || 'Attaque')}<span style="color:${TYPES[m.t].c}">${TYPES[m.t].i}${m.p}</span></button>`).join('')}</div>
      <div class="row" style="margin-top:8px"><button class="btn ghost" style="padding:10px;font-size:13px" onclick="pvpGive()">Abandonner</button></div>`);
    const play = async e => {
      const mine = e.by === meS, X = mine ? MY : OP, m = X.moves[e.k], tgt = mine ? elB : elA;
      moveName(SPECIES[X.species].moves?.[e.k]?.n || 'Attaque'); await sleep(400);
      const [x, y] = mine ? center(elB) : center(elA.querySelector('img'));
      burst(x, y, SPECIES[X.species].moves?.[e.k]?.fx || 'gold', 46); if (e.mu > 1) flash('#f6e27a55'); screenShake();
      floatText(x, y - 40, '-' + e.d); if (e.mu > 1) floatText(x, y + 30, 'SUPER EFFICACE !', 'eff'); else if (e.mu < 1) floatText(x, y + 30, 'Pas très efficace…', 'eff'); if (e.crit) floatText(x, y - 90, 'COUP CRITIQUE', 'eff'); if (e.ai) floatText(x, y + 60, 'Temps écoulé : attaque auto', 'eff');
      await sleep(700);
    };
    const step = async s => {
      for (const e of s.log.filter(e => e.n > shown)) { await play(e); shown = e.n }
      MY.hp = s[meS].hp; OP.hp = s[opS].hp; upd(OP, 'hpB'); last = s;
      if (s.state === 'done' && !done) {
        done = true; clearInterval(poll); poll = null; const won = s.winner === 'me';
        (won ? elB : elA).animate([{ opacity: 1 }, { opacity: 0, transform: 'scale(.4) translateY(80px)' }], { duration: 700, fill: 'forwards' }); if (won) burst(W() / 2, H() * .4, 'gold', 80);
        const ff = s.log.some(e => e.forfeit); banner(won ? 'VICTOIRE EN DUEL !' : 'K.O.…', (ff && won ? `${esc(opName)} est parti. ` : '') + (won ? '+150 XP pour ton Mal · +3 PoteOrbs' : '+50 XP · +1 PoteOrb. Revanche ?'));
        await refresh().catch(() => { }); cur = null;
        setUI(`<div class="row"><button class="btn" onclick="pvpEnd()">Continuer</button></div>`); return;
      }
      ui(s); upd(MY, 'hpA');
    };
    window.pvpEnd = () => { top.remove(); elA.remove(); clearWorld(); banner(null); screenMain() };
    window.pvpMove = async k => { if (busy || last.turn !== meS) return; busy = true; ui(last); try { const s = await rpc('pd_pvp_state', { p_key: key(), p_id: cur, p_move: k }); await step(s) } catch (e) { toast(esc(e.message)) } busy = false; if (!done) ui(last) };
    window.pvpGive = async () => { if (!confirm('Abandonner le duel ?')) return; try { await step(await rpc('pd_pvp_quit', { p_key: key(), p_id: cur })) } catch { } };
    banner(`DUEL EN DIRECT : ${esc(myName.toUpperCase())} VS ${esc(opName.toUpperCase())}`, 'Chacun joue son tour'); setTimeout(() => banner(null), 2200);
    ui(s0); await step(s0);
    clearInterval(poll);
    poll = setInterval(async () => { if (busy || done || !cur) return; try { const s = await rpc('pd_pvp_state', { p_key: key(), p_id: cur, p_move: null }); busy = true; await step(s); busy = false } catch { busy = false } }, 1000);
  }
  clearInterval(inboxT); inboxT = setInterval(inbox, 4000);
  return { invite: window.pvpInvite };
}
