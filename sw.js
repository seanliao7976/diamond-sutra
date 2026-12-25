// 由 tools/build_app.py 產生。離線優先：第一次開啟後不需網路。
const V='jingang-b38be0dc9b',F=["./", "index.html", "style.css", "app.js", "layout.js", "sound.js", "data.js", "manifest.webmanifest", "fonts/sutra.woff2", "icons/stone.png", "icons/icon-180.png", "icons/icon-192.png"];
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(F.map(u=>new Request(u,{cache:'reload'}))))));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('jingang-')&&x!==V).map(x=>caches.delete(x))))));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
  e.respondWith(caches.open(V).then(async c=>await c.match(e.request,{ignoreSearch:true})||(e.request.mode==='navigate'&&await c.match('./'))||fetch(e.request)))});
