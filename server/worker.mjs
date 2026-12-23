import {handleApi} from './api.mjs';
import {authenticated,handleAuth,authJson} from './auth.mjs';
/* Alamat ber-?v= hanya boleh disimpan lama bila isinya memang versi itu. Sesaat setelah versi baru ditayangkan,
   sebagian server masih mengirim isi lama; isi seperti itu tidak boleh tersimpan di browser. */
const COCOK = new Map();
async function isiCocok(url, result) {
  const v = url.searchParams.get('v') || '', kunci = url.pathname + v + (result.headers.get('ETag') || '');
  if (!/^[0-9a-f]{10}$/.test(v) || result.status !== 200) return { cocok: false, isi: result.body };
  if (result.headers.get('ETag') && COCOK.has(kunci)) return { cocok: true, isi: result.body };
  const isi = await result.arrayBuffer(), awal = new TextEncoder().encode('srb2:'), data = new Uint8Array(awal.length + isi.byteLength);
  data.set(awal); data.set(new Uint8Array(isi), awal.length);
  const sidik = [...new Uint8Array(await crypto.subtle.digest('SHA-256', data))].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 10);
  if (sidik === v) COCOK.set(kunci, 1);
  return { cocok: sidik === v, isi };
}
export default {async fetch(request,bindings){
  const url=new URL(request.url);
  const allowed=[bindings.APP_ORIGIN,bindings.STAGING_ORIGIN].filter(Boolean);
  if(!allowed.includes(url.origin))return authJson({error:'Alamat server tidak sesuai konfigurasi.'},400);
  const env={...bindings,APP_ORIGIN:url.origin,CLIENT_IP:request.headers.get('CF-Connecting-IP')||'unknown',DB:bindings.DB.withSession?bindings.DB.withSession('first-primary'):bindings.DB};
  const response=async()=>{
    if(url.pathname.startsWith('/api/auth/'))return handleAuth(request,env,async id=>{
      const r=await handleApi(new Request(env.APP_ORIGIN+'/api/bootstrap'),env,id);if(!r.ok)throw Error('Aktivasi database gagal.');
    });
    if(url.pathname.startsWith('/api/'))return handleApi(request,env,await authenticated(request,env));
    if(!['GET','HEAD'].includes(request.method))return new Response('Metode tidak didukung',{status:405});
    const name=url.pathname==='/'?'/index.html':url.pathname;
    if(name.endsWith('.html')&&!['/login.html','/aktivasi.html'].includes(name)&&!await authenticated(request,env))return new Response(null,{status:302,headers:{Location:'/login.html'}});
    const minta=new Headers(request.headers);if(url.searchParams.has('v'))for(const h of ['If-None-Match','If-Modified-Since','Range'])minta.delete(h);
    return env.ASSETS.fetch(new Request(new URL(name,url.origin),{method:request.method,headers:minta}));
  };
  try{
    const result=await response(),headers=new Headers(result.headers);let isi=result.body;
    headers.set('X-Content-Type-Options','nosniff');headers.set('Referrer-Policy','same-origin');headers.set('X-Frame-Options','DENY');
    headers.set('Content-Security-Policy',"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
    if(url.protocol==='https:')headers.set('Strict-Transport-Security','max-age=31536000');
    const halaman=url.pathname.endsWith('.html')||url.pathname==='/',utuh=result.status===200||result.status===304;
    if(url.pathname.startsWith('/api/')||(halaman&&!utuh))headers.set('Cache-Control','no-store');
    else if(halaman)headers.set('Cache-Control','private, no-cache');
    else if(utuh&&/\.(css|js)$/.test(url.pathname)&&url.searchParams.has('v')){const c=await isiCocok(url,result);isi=c.isi;headers.set('Cache-Control',c.cocok?'public, max-age=31536000, immutable':'no-store');}
    else if(utuh&&url.pathname.startsWith('/assets/'))headers.set('Cache-Control','public, max-age=604800');
    else if(utuh&&url.pathname.startsWith('/foto-produk/'))headers.set('Cache-Control','public, max-age=86400');
    return new Response(isi,{status:result.status,statusText:result.statusText,headers});
  }catch{return authJson({error:'Server belum dapat memproses permintaan.'},500);}
}};
