// PoteDex · Fiche dresseur + photo de profil
// initCards({ rpc, key, me, esc, img, SPECIES, TYPES, RARITY, sheet, toast, refresh, closeSheet })
// window.openCard(id?)  window.avatarPick()  window.avatarDel()
// CARDS.compact(card|faceEntry, photo) -> html for the AR overlay ; CARDS.photos() -> {id: dataUrl}

const lvlOf = xp => Math.floor(Math.sqrt((xp || 0) / 100)) + 1;
const RANKS = [[16, 'Légende'], [12, 'Maître'], [8, 'Expert'], [5, 'Dresseur confirmé'], [3, 'Apprenti'], [1, 'Novice']];
const rankOf = L => RANKS.find(r => L >= r[0])[1];
export const BADGES = [
  ['local1', 'Quartier', '🏅'], ['local2', 'Ville', '🎖️'], ['arc', 'Arc', '🏛️'], ['eiffel', 'Fer', '🗼'],
  ['seine', 'Seine', '🌊'], ['butte', 'Butte', '🎨'], ['ligue', 'Ligue', '👑']];
const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const since = d => { const x = new Date(d); return isNaN(x) ? '?' : `${MOIS[x.getMonth()]} ${x.getFullYear()}` };

export function initCards(ctx) {
  const { rpc, esc, img, SPECIES, TYPES, RARITY, sheet, toast } = ctx;
  const KEY = () => (typeof ctx.key === 'function' ? ctx.key() : ctx.key);
  let PH = {}, phAt = 0;

  async function photos(force) {
    if (force || Date.now() - phAt > 60000) { try { PH = await rpc('pd_avatars', { p_key: KEY() }) || {}; phAt = Date.now() } catch { } }
    return PH;
  }
  const initial = n => esc(String(n || '?').trim().charAt(0).toUpperCase());
  const avatar = (id, name, size = 56, photo) => {
    const p = photo ?? PH[id];
    return p ? `<span class="pc-av" style="width:${size}px;height:${size}px"><img src="${p}" alt=""></span>`
      : `<span class="pc-av pc-ini" style="width:${size}px;height:${size}px;font-size:${Math.round(size * .42)}px">${initial(name)}</span>`;
  };
  const mal = (c, s = 56) => c ? `<div class="pc-mal"><img src="${img(c.species)}" style="width:${s}px;height:${s}px"><span>${esc(c.nickname || SPECIES[c.species]?.name || c.species)}</span><i>Niv. ${c.level}</i></div>` : '';

  // compact card: works with a full card (pd_trainer_card) or a face/opponent entry {id,name,xp,mals,wins,team}
  // hologram scan panel (AR overlay entry point; same signature as before)
  function favOf(t) {
    if (t.fav) return t.fav;
    const n = {}; for (const c of t.team || []) { const ty = SPECIES[c.species]?.type; if (ty) n[ty] = (n[ty] || 0) + 1 }
    return Object.entries(n).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
  }
  function compact(t, photo) {
    const L = lvlOf(t.xp), team = (t.team || []).slice(0, 3), fav = favOf(t), ti = fav && TYPES[fav] ? TYPES[fav].i : '✦';
    const line = `Dresseur niveau ${L}.${fav ? ` Aime les Mals de type ${fav}.` : ''}`;
    return `<div class="hx" onclick="event.stopPropagation();openCard('${t.id}')">
      <div class="hx-glass"><i class="hx-scan"></i>
        <div class="hx-top"><span class="hx-id">ID · ${esc(String(t.id).slice(0, 4).toUpperCase())}</span><span class="hx-live">● ANALYSE</span></div>
        <div class="hx-main">${avatar(t.id, t.name, 54, photo)}
          <div class="hx-who"><b>${esc(t.name)}</b><span>${rankOf(L)}</span></div>
          <div class="hx-lvl"><em>NIV</em><b>${L}</b></div></div>
        <div class="hx-row"><span>${ti} ${esc(fav || 'Type ?')}</span><span>${t.mals ?? t.catches ?? 0} Mals</span><span>${t.wins ?? 0} V</span></div>
        <div class="hx-team">${team.map((c, i) => `<img src="${img(c.species)}" style="animation-delay:${.55 + i * .12}s">`).join('')}<em>FICHE ›</em></div>
        <div class="hx-type"><span style="--n:${line.length}">${esc(line)}</span></div>
      </div><i class="hx-link"></i></div>`;
  }


  async function openCard(id) {
    let c;
    try { [c] = await Promise.all([rpc('pd_trainer_card', { p_key: KEY(), p_id: id || null }), photos()]) }
    catch (e) { return toast(esc(e.message || 'Fiche indisponible')) }
    const L = lvlOf(c.xp), lo = 100 * (L - 1) ** 2, hi = 100 * L ** 2, pct = Math.max(3, Math.min(100, (c.xp - lo) / (hi - lo) * 100));
    const fav = c.fav && TYPES[c.fav] ? `${TYPES[c.fav].i} ${esc(c.fav)}` : '—';
    const got = new Set(c.badges || []);
    sheet(`<div class="sh-h"><div><div class="k">Fiche dresseur</div><h2>${c.me ? 'Ta fiche' : esc(c.name)}</h2></div><button class="x" onclick="${c.me ? 'openMe()' : 'closeSheet()'}">${c.me ? '‹' : '✕'}</button></div>
    <div class="pc-full pc-holo">
      <div class="pc-hero">
        <div class="pc-ring">${avatar(c.id, c.name, 112, c.photo)}</div>
        <div class="pc-name">${esc(c.name)}</div>
        <div class="pc-rank">${rankOf(L)} · Niveau ${L}</div>
        <div class="pc-xp"><i style="width:${pct}%"></i></div><div class="pc-xpt">${c.xp} XP · encore ${hi - c.xp} pour le niv. ${L + 1}</div>
        ${c.face ? '<div class="pc-tag">👁 Reconnaissable par la bande</div>' : ''}
      </div>
      <div class="pc-stats">
        <div><b>${c.catches}</b><span>Mals</span></div><div><b>${c.species}</b><span>Espèces</span></div><div><b>${c.wins}</b><span>Victoires</span></div>
        <div><b>${c.raids}</b><span>Raids</span></div><div><b>${since(c.since)}</b><span>Membre depuis</span></div><div><b style="font-size:15px">${fav}</b><span>Type préféré</span></div>
      </div>
      ${c.starter ? `<div class="pc-sec"><div class="pc-lb">Starter</div><div class="pc-starter"><img src="${img(c.starter.species)}"><div><b>${esc(c.starter.nickname || SPECIES[c.starter.species]?.name || c.starter.species)}</b><span>${TYPES[SPECIES[c.starter.species]?.type]?.i || ''} ${esc(SPECIES[c.starter.species]?.type || '')} · Niv. ${c.starter.level}</span></div></div></div>` : ''}
      <div class="pc-sec"><div class="pc-lb">Équipe</div><div class="pc-team">${(c.team || []).map(t => mal(t, 72)).join('') || '<span class="pc-mut">Pas encore de Mals</span>'}</div></div>
      <div class="pc-sec"><div class="pc-lb">Badges · ${got.size}/7</div><div class="pc-badges">${BADGES.map(([k, n, i]) => `<div class="${got.has(k) ? 'on' : ''}"><span>${got.has(k) ? i : '🔒'}</span><em>${n}</em></div>`).join('')}</div></div>
      ${c.me ? photoControls(c.photo) : `<p class="pc-mut" style="text-align:center;margin:14px 0 4px">Fiche visible uniquement par sa bande</p>`}
    </div>`);
  }

  function photoControls(photo) {
    return `<div class="pc-sec"><div class="pc-lb">Photo de profil</div>
      <p class="pc-mut" style="margin-bottom:10px">Optionnel. Visible seulement par toi et ta bande. Rien à voir avec le scan visage.</p>
      <div class="pc-row"><button class="btn" onclick="avatarPick()">${photo ? '📷 Changer' : '📷 Ajouter une photo'}</button>${photo ? '<button class="btn red" style="width:auto;padding:12px 18px;letter-spacing:0" onclick="avatarDel()" aria-label="Supprimer la photo">🗑</button>' : ''}</div>
      <input type="file" id="pc-file" accept="image/*" style="display:none"></div>`;
  }

  // centre square crop, 256 px, webp if the browser can encode it, else jpeg; <= ~80 KB
  async function toAvatar(file) {
    let src;
    try { src = await createImageBitmap(file, { imageOrientation: 'from-image' }) }
    catch { src = await new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ko(new Error('Image illisible')); i.src = URL.createObjectURL(file) }) }
    const w = src.width, h = src.height, s = Math.min(w, h), c = document.createElement('canvas'); c.width = c.height = 256;
    c.getContext('2d').drawImage(src, (w - s) / 2, (h - s) / 2, s, s, 0, 0, 256, 256);
    let out = '';
    for (const q of [.82, .7, .58, .45]) {
      out = c.toDataURL('image/webp', q); if (!out.startsWith('data:image/webp')) out = c.toDataURL('image/jpeg', q);
      if (out.length < 100000) return out;
    }
    throw new Error('Photo trop lourde');
  }

  window.openCard = openCard;
  window.avatarPick = () => {
    const f = document.getElementById('pc-file'); if (!f) return;
    f.onchange = async () => {
      const file = f.files?.[0]; if (!file) return;
      try { toast('Photo en cours…'); const d = await toAvatar(file); await rpc('pd_avatar_set', { p_key: KEY(), p_data: d }); await photos(true); toast('Photo enregistrée ✓'); openCard() }
      catch (e) { toast(esc(e.message || 'Échec de la photo')) }
    };
    f.click();
  };
  window.avatarDel = async () => {
    if (!confirm('Supprimer ta photo de profil ?')) return;
    try { await rpc('pd_avatar_delete', { p_key: KEY() }); await photos(true); toast('Photo supprimée'); openCard() } catch (e) { toast(esc(e.message)) }
  };

  return { openCard, compact, avatar, photos, rankOf, lvlOf };
}
