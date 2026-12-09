const C='dex-v1';
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>c.addAll(['/dex/','/dex/data/mons.json?v=1','/dex/data/forms.json?v=1','/dex/data/types.json?v=1','/dex/data/groups.json?v=1'])).catch(()=>{}))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!=C&&x.startsWith('dex-')).map(x=>caches.delete(x)))));self.clients.claim()});
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!='GET')return;
 const isPage=u.origin==location.origin&&(u.pathname=='/dex/'||u.pathname=='/dex/index.html');
 const cacheable=(u.origin==location.origin&&u.pathname.startsWith('/dex/'));
 if(!cacheable)return;
 if(isPage){e.respondWith(fetch(e.request).then(r=>{const c=r.clone();caches.open(C).then(x=>x.put(e.request,c));return r}).catch(()=>caches.match(e.request)));return}
 e.respondWith(caches.match(e.request).then(h=>h||fetch(e.request).then(r=>{if(r.ok||r.type=='opaque'){const c=r.clone();caches.open(C).then(x=>x.put(e.request,c))}return r})));});
