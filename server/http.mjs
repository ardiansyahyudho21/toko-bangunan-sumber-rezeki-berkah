import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {handleApi} from './api.mjs';
import {authenticated,handleAuth,authJson} from './auth.mjs';
const root=path.resolve(import.meta.dirname,'..');
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.webmanifest':'application/manifest+json','.json':'application/json'};
const publicPages=new Set(['/login.html','/aktivasi.html']);
export function createAppServer(env){
  const origin=new URL(env.APP_ORIGIN);
  if(origin.pathname!=='/'||origin.search||origin.hash||origin.username||origin.password)throw Error('APP_ORIGIN harus berisi protokol dan nama domain saja.');
  if(origin.protocol!=='https:'&&!(env.DEV_HTTP==='1'&&['127.0.0.1','localhost'].includes(origin.hostname)))throw Error('HTTPS wajib digunakan pada hosting.');
  if(env.DEV_HTTP==='1'&&(origin.protocol!=='http:'||!['127.0.0.1','localhost'].includes(origin.hostname)))throw Error('Mode HTTP lokal hanya dapat dipakai pada localhost.');
  env.APP_ORIGIN=origin.origin;
  const common={'X-Content-Type-Options':'nosniff','Referrer-Policy':'same-origin','X-Frame-Options':'DENY','Cache-Control':'no-store','Content-Security-Policy':"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"};
  if(origin.protocol==='https:')common['Strict-Transport-Security']='max-age=31536000';
  return http.createServer({maxHeaderSize:16384,requestTimeout:30000,headersTimeout:15000},async(req,res)=>{
    const send=async result=>{res.writeHead(result.status,{...common,...Object.fromEntries(result.headers)});res.end(req.method==='HEAD'?undefined:Buffer.from(await result.arrayBuffer()));};
    try{
      if(req.headers.host!==origin.host)return await send(authJson({error:'Nama domain tidak sesuai.'},400));
      const url=new URL(req.url,origin);
      if(url.origin!==origin.origin)return await send(authJson({error:'Alamat tidak valid.'},400));
      if(!['GET','HEAD','POST'].includes(req.method))return await send(authJson({error:'Metode tidak didukung.'},405));
      const headers=new Headers();for(const [key,value] of Object.entries(req.headers)){
        if(!key.startsWith('oai-')&&!key.startsWith('x-forwarded-')&&key!=='cf-connecting-ip'&&value!==undefined)headers.set(key,Array.isArray(value)?value.join(','):value);
      }
      let size=0;const chunks=[];for await(const chunk of req){size+=chunk.length;if(size>8_000_000)return await send(authJson({error:'Berkas terlalu besar (maksimal 8 MB).'},413));chunks.push(chunk);}
      const request=new Request(url,{method:req.method,headers,...(req.method==='POST'?{body:Buffer.concat(chunks)}:{})});
      const requestEnv={...env,CLIENT_IP:req.socket.remoteAddress||'unknown'};
      if(url.pathname.startsWith('/api/auth/'))return await send(await handleAuth(request,requestEnv,async id=>{
        const result=await handleApi(new Request(origin.origin+'/api/bootstrap'),env,id);
        if(!result.ok)throw Error('Aktivasi database gagal.');
      }));
      if(url.pathname.startsWith('/api/'))return await send(await handleApi(request,env,await authenticated(request,env)));
      if(req.method==='POST')return await send(authJson({error:'Tidak ditemukan.'},404));
      const name=url.pathname==='/'?'/index.html':url.pathname;
      const file=path.resolve(root,'public','.'+decodeURIComponent(name));
      if(!file.startsWith(path.join(root,'public')+path.sep)||name.includes('/tests/')||path.basename(file)==='package.json'||!types[path.extname(file)]||!fs.existsSync(file)||!fs.statSync(file).isFile())return await send(new Response('Tidak ditemukan',{status:404}));
      if(path.extname(file)==='.html'&&!publicPages.has(name)&&!await authenticated(request,env))return await send(new Response(null,{status:302,headers:{Location:'/login.html'}}));
      return await send(new Response(fs.readFileSync(file),{headers:{'Content-Type':types[path.extname(file)]}}));
    }catch{return await send(authJson({error:'Server belum dapat memproses permintaan.'},500));}
  });
}
