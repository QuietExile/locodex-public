const CACHE='locodex-public-alpha-400b12-guide2';
// Keep the existing public-edition cache prefix and registration scope to update the installed Alpha.
const ASSETS=['./index.html','./manifest.json','./icon.svg','./icon-192.png','./icon-512.png','./guide.html','./config.js?v=400b12','./drive.js?v=400b12','./beta.js?v=400b12'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('locodex-public-alpha-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin||!e.request.url.startsWith(self.registration.scope))return;
  if(e.request.mode==='navigate'){
    const target=new URL(e.request.url);
    const guide=new URL('guide.html',self.registration.scope);
    e.respondWith(fetch(e.request).catch(()=>caches.match(target.pathname===guide.pathname?'./guide.html':'./index.html')));
  }else e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request)));
});
