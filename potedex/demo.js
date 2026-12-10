// Mode démo : tout débloqué, rien n'est envoyé au serveur (comptes et classements réels intacts).
import { SPECIES, EVO, rollStats } from './data.js';
import { BADGES } from './story_data.js';

export const DEMO = /(^|[?&#])demo\b/.test(location.search + location.hash);
const uid = () => 'demo-' + Math.random().toString(36).slice(2, 10);
let me = null, story = null;
const W = { coins: 9999, super_orbs: 20, hyper_orbs: 20, revives: 5, lures: 5, lure_until: null, free_heal_at: null, centers: {} };
const wal = () => ({ ...W, orbs: me.orbs, potions: me.potions });
function build() {
  const catches = Object.keys(SPECIES).map((sp, i) => ({ id: uid(), xp: 0, level: 50, stats: rollStats(), rarity: ['aurifex', 'obsidra'].includes(sp) ? 5 : 1 + (i % 4), source: 'demo', created: new Date().toISOString(), species: sp, starter: i === 0, nickname: SPECIES[sp].name, spawn_id: null }));
  me = { id: 'demo', xp: 250000, card: {}, code: 'DEMO00', name: 'Démo', orbs: 999, wins: 99, adult: true, ghost: false, minor: false, public: false, source: 'demo', status: 'active', catches, potions: 99, is_admin: false, loc_share: false };
}
const pals = [{ id: 'demo-p1', name: 'Pote Démo', xp: 40000, team: [{ id: 'dp1', species: 'brazaroi', level: 30, xp: 0, rarity: 3, stats: rollStats() }] }, { id: 'demo-p2', name: 'Rival Démo', xp: 9000, team: [{ id: 'dp2', species: 'mareon', level: 20, xp: 0, rarity: 2, stats: rollStats() }] }];

export async function demoRpc(fn, a = {}) {
  (window.__rc ||= {})[fn] = (window.__rc[fn] || 0) + 1;
  if (!me) build();
  switch (fn) {
    case 'pd_me': return me;
    case 'pd_catch': { const c = { id: uid(), xp: 0, level: 50, stats: a.p_stats || rollStats(), rarity: a.p_rarity || 2, source: a.p_source || 'demo', created: new Date().toISOString(), species: a.p_species, starter: false, nickname: a.p_nick, spawn_id: null }; me.catches.push(c); me.xp += 50 * c.rarity; return c }
    case 'pd_evolve': { const c = me.catches.find(x => x.id === a.p_id); if (c && EVO[c.species]) { c.species = EVO[c.species].to; c.nickname = SPECIES[c.species].name } return c }
    case 'pd_battle': if (a.p_won) { me.wins++; me.xp += 120 } return { ok: true };
    case 'pd_opponents': return pals;
    case 'pd_friends': return { incoming: [], outgoing: [] };
    case 'pd_trainer_card': { const p = pals.find(x => x.id === a.p_id); return p ? { id: p.id, name: p.name, xp: p.xp, wins: 10, catches: p.team, badges: [], raids: 0, since: new Date().toISOString() } : { id: 'demo', me: true, name: me.name, xp: me.xp, wins: me.wins, catches: me.catches, badges: Object.keys(BADGES), raids: 12, since: new Date().toISOString(), species: me.catches[0].species, starter: me.catches[0].species } }
    case 'pd_story_get': return story;
    case 'pd_story_start': story = { chapter: 0, seed: 7, badges: Object.keys(BADGES), map: {}, pois: a.p_pois || [], step_started: new Date().toISOString(), aurifex: null }; return story;
    case 'pd_story_relocate': if (story) story.pois = a.p_pois || story.pois; return story;
    case 'pd_story_step': if (story) story.chapter++; return story;
    case 'pd_story_reset': story = null; return null;
    case 'pd_faces': case 'pd_avatars': case 'pd_spots': case 'pd_raids_near': case 'pd_heat_near': case 'pd_map_friends': case 'pd_pvp_inbox': case 'pd_admin_list': return [];
    case 'pd_has_face': return false;
    case 'pd_wallet': case 'pd_daily_claim': return wal();
    case 'pd_stop_spin': { me.orbs += 2; W.coins += 15; return { gain: { orbs: 2, potions: 0, coins: 15 }, wallet: wal() } }
    case 'pd_shop_buy': { const P = { orb: 20, potion: 30, super_orb: 60, hyper_orb: 120, revive: 80, lure: 100 }[a.p_item]; if (W.coins < P) throw new Error('Pas assez de PoteCoins'); W.coins -= P; if (a.p_item === 'orb') me.orbs++; else if (a.p_item === 'potion') me.potions++; else W[a.p_item === 'revive' ? 'revives' : a.p_item === 'lure' ? 'lures' : a.p_item + 's']++; return wal() }
    case 'pd_item_use': { const k = a.p_item === 'revive' ? 'revives' : a.p_item === 'lure' ? 'lures' : a.p_item + 's'; if (!(W[k] > 0)) throw new Error('Plus d\'objets'); W[k]--; if (a.p_item === 'lure') W.lure_until = new Date(Date.now() + 18e5).toISOString(); return wal() }
    case 'pd_center_heal': if (a.p_center) { me.potions = Math.max(me.potions, 5); W.revives = Math.max(W.revives, 1) } else me.potions++; return wal();
    default: return {};
  }
}
export function demoBadge() {
  const b = document.createElement('div'); b.id = 'demotag'; b.textContent = 'MODE DÉMO · rien n\'est sauvegardé';
  b.style.cssText = 'position:fixed;left:50%;bottom:calc(4px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:40;font:800 10px Manrope,system-ui;letter-spacing:1.5px;color:#111;background:#f6e27a;padding:3px 10px;border-radius:999px;pointer-events:none';
  document.body.append(b);
  // show any error on screen so a stuck tap can be reported
  const show = m => { const t = document.getElementById('toast'); if (t) { t.textContent = '⚠️ ' + String(m).slice(0, 120); t.style.display = 'block'; setTimeout(() => t.style.display = 'none', 4000) } };
  addEventListener('error', e => show(e.message)); addEventListener('unhandledrejection', e => show(e.reason?.message || e.reason));
}
