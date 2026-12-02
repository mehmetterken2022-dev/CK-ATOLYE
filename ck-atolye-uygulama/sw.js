/* CK Atölye service worker: uygulama dosyaları önce ağdan, yoksa önbellekten; Supabase istekleri hiç önbelleğe alınmaz. */
const V='ck-atolye-v4';
const SHELL=['./','index.html','app.css','manifest.webmanifest','icons/icon-192.png','icons/apple-touch-icon.png',
 'js/config.js','js/core.js','js/stok.js','js/metal.js','js/cari.js','js/siparis.js','js/urun.js','js/uretim.js','js/satinalma.js','js/sevk.js','js/rapor.js','js/katalog.js','js/belge.js','js/ekler.js'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==V).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET')return;const u=new URL(r.url);
  if(/supabase\.co$/.test(u.hostname))return;
  if(u.origin===location.origin){e.respondWith(fetch(r).then(res=>{if(res.ok){const cp=res.clone();caches.open(V).then(c=>c.put(r,cp))}return res}).catch(()=>caches.match(r,{ignoreSearch:true}).then(m=>m||caches.match('index.html'))));return}
  if(/cdn\.jsdelivr\.net|fonts\.(googleapis|gstatic)\.com/.test(u.hostname)){e.respondWith(caches.match(r).then(m=>m||fetch(r).then(res=>{const cp=res.clone();caches.open(V).then(c=>c.put(r,cp));return res})))}});
