const C='potedex-v38';const CORE=['./','index.html','style.css','game.js','data.js','combat.js','combat.css','echanges.js','extra.js','raids.js','raids_data.js','raids.css','rares.js','throw.js','daily.js','demo.js','boutique.js','habits.js','cards.js','cards.css','map.js','map.css','habitat.js','histoire.js','story_data.js','histoire.css','img/st_nera.webp','img/st_lumo.webp','img/st_sbire.webp','img/st_baron.webp','img/st_champion.webp','confidentialite.html','manifest.json','icon.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(CORE)));self.skipWaiting()});
const LIB='potedex-lib-1';
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==C&&k!==LIB).map(k=>caches.delete(k)))).then(()=>clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
 if(u.pathname.includes('/lib/')||u.pathname.includes('/img/')){e.respondWith(caches.open(u.pathname.includes('/lib/')?LIB:C).then(async c=>(await c.match(e.request))||fetch(e.request).then(r=>{if(r.ok)c.put(e.request,r.clone());return r})));return}
 e.respondWith(fetch(e.request).then(r=>{const cl=r.clone();caches.open(C).then(c=>c.put(e.request,cl));return r}).catch(()=>caches.match(e.request)))});
