const prefix='little-by-little-shell-', version=prefix+'9'
const shell=['./','./index.html','./app.js','./features.js','./experience.css','./backup.js','./botanical.css','./grain.svg','./manifest.webmanifest','./icon-180.png','./icon-192.png','./icon-512.png']
const paths=shell.map(p=>new URL(p,self.registration.scope).href)
self.addEventListener('install',event=>event.waitUntil(caches.open(version).then(c=>c.addAll(shell.map(p=>new Request(new URL(p+'?v=9',self.registration.scope),{cache:'reload'})))).then(()=>self.skipWaiting())))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const k of await caches.keys())if(k.startsWith(prefix)&&k!==version)await caches.delete(k)
 await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
 const r=event.request
 if(r.method!=='GET'||!paths.includes(r.url.split('?')[0]))return
 event.respondWith((async()=>{
  const c=await caches.open(version)
  return (await c.match(r,{ignoreSearch:true}))||fetch(r)
 })())
})
