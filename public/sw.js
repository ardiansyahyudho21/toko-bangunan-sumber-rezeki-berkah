// application records remain on the server; no offline checkout or cached API.
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('tbsrb-')).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  if(e.request.mode==='navigate')e.respondWith(fetch(e.request).catch(()=>new Response('<!doctype html><html lang="id"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Koneksi terputus · TB SRB</title><body style="font-family:system-ui;padding:40px;max-width:520px;margin:auto"><h1>Koneksi terputus</h1><p>Transaksi TB SRB disimpan di server. Hubungkan kembali ke internet sebelum melanjutkan.</p><button onclick="location.reload()">Coba lagi</button></body></html>',{headers:{'Content-Type':'text/html; charset=utf-8'}})));
});
/* Notifikasi diketuk: buka aplikasinya di halaman yang dimaksud. Tanpa alamat, cukup tampilkan (keranjang kasir tidak hilang). */
self.addEventListener('notificationclick',e=>{
  e.notification.close();
  const ke=(e.notification.data||{}).url,alamat=new URL(ke||'./',self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(async daftar=>{
    const c=daftar.find(x=>x.url===alamat)||daftar[0];
    if(!c)return self.clients.openWindow(alamat);
    await c.focus();if(ke&&c.url!==alamat)return c.navigate(alamat);
  }));
});
