self.addEventListener('install',()=>self.skipWaiting())
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()))
self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url)
 if(url.origin!==location.origin||!url.pathname.startsWith('/gestion/')||event.request.mode!=='navigate')return
 event.respondWith(fetch(event.request,{cache:'no-store'}).catch(()=>new Response('<html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>PalaCelus</title><h1>Sin conexión</h1><p>Reconectate para consultar el taller.</p><a href="/gestion/">Volver a intentar</a></html>',{headers:{'Content-Type':'text/html;charset=utf-8'}})))
})