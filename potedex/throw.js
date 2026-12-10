// PoteOrb throw, Pokémon GO style: swipe up, arc + curve, shrinking target ring, wobbles.
let ac = null;
const audio = () => { try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume() } catch { } return ac };
export function beep(freqs, dur = .09, type = 'triangle', vol = .22) {
  const a = audio(); if (!a) return; let t = a.currentTime;
  for (const f of freqs) { const o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .015); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + .02); t += dur * .9 }
}
export const SFX = {
  whoosh: () => beep([520, 380, 260], .06, 'sine', .12),
  hit: () => beep([880, 1320], .07, 'square', .12),
  wobble: () => beep([220], .08, 'triangle', .25),
  click: () => beep([1200, 1800], .05, 'square', .15),
  catch: () => beep([523, 659, 784, 1047], .12, 'triangle', .22),
  escape: () => beep([600, 300, 150], .1, 'sawtooth', .14),
  miss: () => beep([300, 200], .08, 'sine', .14),
};
const vib = p => { try { navigator.vibrate?.(p) } catch { } };

let st = null;
const css = `
#tgt{position:fixed;z-index:7;pointer-events:none;transform:translate(-50%,-50%)}
#tgt .o{position:absolute;inset:0;border:3px solid #fffd;border-radius:50%;box-shadow:0 0 10px #0008}
#tgt .i{position:absolute;inset:0;border:4px solid var(--rc,#6fcf50);border-radius:50%;animation:tgtShrink 1.5s linear infinite;box-shadow:0 0 14px var(--rc,#6fcf50)}
@keyframes tgtShrink{0%{transform:scale(1)}100%{transform:scale(.22)}}
#orbhand{position:fixed;left:50%;bottom:calc(120px + env(safe-area-inset-bottom));width:84px;height:84px;margin-left:-42px;z-index:8;touch-action:none;filter:drop-shadow(0 8px 14px #000a)}
#orbhand.idle{animation:orbIdle 1.6s ease-in-out infinite}
@keyframes orbIdle{50%{transform:translateY(-6px)}}
#swipehint{position:fixed;left:0;right:0;bottom:calc(214px + env(safe-area-inset-bottom));text-align:center;z-index:8;font:800 12px Manrope,system-ui;letter-spacing:2px;color:#fffc;text-shadow:0 2px 6px #000;pointer-events:none;animation:orbIdle 1.6s ease-in-out infinite}
.tpop{position:fixed;z-index:9;transform:translate(-50%,-50%);font:900 30px Cinzel,serif;letter-spacing:2px;pointer-events:none;text-shadow:0 0 14px currentColor,0 3px 0 #000}
`;
function ensureCss() { if (document.getElementById('throwcss')) return; const s = document.createElement('style'); s.id = 'throwcss'; s.textContent = css; document.head.append(s) }
export function popText(x, y, t, c) { const d = document.createElement('div'); d.className = 'tpop'; d.textContent = t; d.style.color = c; d.style.left = x + 'px'; d.style.top = y + 'px'; document.body.append(d); d.animate([{ transform: 'translate(-50%,-50%) scale(.4)', opacity: 0 }, { transform: 'translate(-50%,-80%) scale(1.15)', opacity: 1, offset: .25 }, { transform: 'translate(-50%,-140%) scale(1)', opacity: 0 }], { duration: 1300, easing: 'ease-out' }).onfinish = () => d.remove() }

// ctx: { target: () => imgEl, rarity, onThrow(result) }  result: { hit, bonus, label, x, y, orb }
export function armThrow(ctx) {
  ensureCss(); disarm();
  const rc = ['#6fcf50', '#6fcf50', '#f6e27a', '#ff9f43', '#ff4757', '#b06cff'][ctx.rarity] || '#6fcf50';
  const tg = document.createElement('div'); tg.id = 'tgt'; tg.style.setProperty('--rc', rc); tg.innerHTML = '<div class="o"></div><div class="i"></div>'; document.body.append(tg);
  const orb = document.createElement('img'); orb.id = 'orbhand'; orb.src = 'img/poteorb.webp'; orb.className = 'idle'; orb.draggable = false; document.body.append(orb);
  const hint = document.createElement('div'); hint.id = 'swipehint'; hint.textContent = '↑ GLISSE VERS LE HAUT POUR LANCER'; document.body.append(hint);
  st = { tg, orb, hint, ctx, raf: 0, flying: false, pts: [] };
  const track = () => {
    const im = ctx.target(); if (im && st) { const r = im.getBoundingClientRect(), d = Math.max(60, Math.min(r.width, r.height) * .8); tg.style.left = r.left + r.width / 2 + 'px'; tg.style.top = r.top + r.height * .5 + 'px'; tg.style.width = tg.style.height = d + 'px'; st.R = d / 2 }
    if (st) st.raf = requestAnimationFrame(track);
  };
  track();
  const pos = e => [e.clientX, e.clientY, performance.now()];
  orb.addEventListener('pointerdown', e => { if (st.flying) return; audio(); orb.setPointerCapture(e.pointerId); orb.classList.remove('idle'); st.pts = [pos(e)]; st.r0 = orb.getBoundingClientRect() });
  orb.addEventListener('pointermove', e => { if (!st.pts.length || st.flying) return; const p = pos(e); st.pts.push(p); const [x0, y0] = st.pts[0]; orb.style.transform = `translate(${p[0] - x0}px,${p[1] - y0}px)` });
  const up = e => {
    if (!st.pts.length || st.flying) return; st.pts.push(pos(e)); const pts = st.pts; st.pts = [];
    const now = pts[pts.length - 1][2], rec = pts.filter(p => now - p[2] < 110), a = rec[0], b = pts[pts.length - 1];
    const dt = Math.max(16, b[2] - a[2]), vx = (b[0] - a[0]) / dt, vy = (b[1] - a[1]) / dt;
    if (vy > -.35 || pts[0][1] - b[1] < 40) { orb.animate([{ transform: orb.style.transform }, { transform: 'translate(0,0)' }], { duration: 250, easing: 'cubic-bezier(.3,1.6,.5,1)' }); orb.style.transform = ''; orb.classList.add('idle'); return }
    // curve = signed lateral bulge of the path vs the straight line start→end
    const [sx, sy] = pts[0]; let bulge = 0; const L = Math.hypot(b[0] - sx, b[1] - sy) || 1;
    for (const p of pts) { const c = ((b[0] - sx) * (sy - p[1]) - (b[1] - sy) * (sx - p[0])) / L; if (Math.abs(c) > Math.abs(bulge)) bulge = c }
    fly(vx, vy, bulge, b[0], b[1]);
  };
  orb.addEventListener('pointerup', up); orb.addEventListener('pointercancel', up);
}

export function autoThrow() { if (!st || st.flying) return; const im = st.ctx.target(); if (!im) return; const r = im.getBoundingClientRect(), o = st.orb.getBoundingClientRect(); fly(0, -1.6, 0, o.left + o.width / 2, o.top + o.height / 2, [r.left + r.width / 2, r.top + r.height / 2]) }

function fly(vx, vy, bulge, x0, y0, forced) {
  const { orb, tg, hint, ctx } = st; st.flying = true; hint.remove();
  const inner = tg.querySelector('.i'), sc = new DOMMatrix(getComputedStyle(inner).transform).a || 1;
  const curve = Math.abs(bulge) > 22 ? Math.sign(bulge) : 0;
  const speed = Math.min(4, -vy), T = 760;
  const tr0 = tg.getBoundingClientRect(), cy0 = tr0.top + tr0.height / 2, need = Math.max(120, y0 - cy0);
  const f = Math.max(.6, Math.min(1.5, 1 + (speed - 1.7) * .25));
  const lx = forced ? forced[0] : x0 + (vx / Math.max(.3, -vy)) * need * f;
  const ly = forced ? forced[1] : y0 - need * f;
  const peak = Math.min(y0, ly) - 70;
  const drift = curve * 90; // curve ball bends out then back in
  const r = orb.getBoundingClientRect(); orb.style.transform = ''; Object.assign(orb.style, { left: 0, top: 0, bottom: 'auto', marginLeft: 0 });
  SFX.whoosh(); vib(15);
  const t0 = performance.now(), spin = curve ? 1440 * curve : 720;
  return new Promise(done => {
    const step = now => {
      const t = Math.min(1, (now - t0) / T), e = t;
      const x = x0 + (lx - x0) * e + drift * Math.sin(Math.PI * e) * (1 - e * .6);
      const y = (1 - e) * (1 - e) * y0 + 2 * (1 - e) * e * peak + e * e * ly;
      const s = 1 - .58 * e;
      orb.style.transform = `translate(${x - 42}px,${y - 42}px) scale(${s}) rotate(${spin * e}deg)`;
      if (t < 1) return requestAnimationFrame(step);
      // land
      const tr = tg.getBoundingClientRect(), cx = tr.left + tr.width / 2, cy = tr.top + tr.height / 2, d = Math.hypot(x - cx, y - cy), R = tr.width / 2;
      const hit = !!forced || d <= R * 1.15;
      let bonus = 0, label = '', color = '#fff';
      if (hit && !forced && d <= R * sc + 18) { if (sc < .45) { bonus = .25; label = 'Excellent !'; color = '#b06cff' } else if (sc < .75) { bonus = .15; label = 'Super !'; color = '#33d1ff' } else { bonus = .07; label = 'Bien !'; color = '#6fcf50' } }
      if (hit && curve) { bonus += .07; label = (label ? label + ' ' : '') + '+ Courbe'; }
      done(); finish({ hit, bonus, label, color, x, y, orb });
    };
    requestAnimationFrame(step);
  });
}

function finish(res) {
  const { ctx, orb } = st;
  if (res.label) { popText(res.x, res.y - 70, res.label, res.color); }
  if (!res.hit) {
    SFX.miss(); vib(40);
    orb.animate([{ transform: orb.style.transform, opacity: 1 }, { transform: orb.style.transform + ' translateY(260px)', opacity: 0 }], { duration: 600, easing: 'ease-in' }).onfinish = () => { if (!st) return; rearm(); };
    popText(res.x, res.y - 40, 'RATÉ', '#ff4757');
    ctx.onMiss?.();
    return;
  }
  SFX.hit(); vib([20, 30, 20]);
  ctx.onHit(res);
}

function rearm() { if (!st) return; const ctx = st.ctx; armThrow(ctx) }
export function rearmThrow() { rearm() }
export function hideTarget() { if (st) { st.tg.style.display = 'none' } }
export function takeOrb() { if (!st) return null; const o = st.orb; st.orb = null; return o }
export function disarm() { if (!st) return; cancelAnimationFrame(st.raf); st.tg?.remove(); st.orb?.remove(); st.hint?.remove(); st = null }
