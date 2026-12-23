/* Tema tampilan: "system" (mengikuti sistem perangkat), "blue" (terang), "black" (gelap). */
(()=>{const key='srb-theme',mq=window.matchMedia?window.matchMedia('(prefers-color-scheme: dark)'):null;
const norm=v=>v==='system'||v==='blue'||v==='black'?v:'system';
const resolve=v=>v==='system'?(mq&&mq.matches?'black':'blue'):v;
function apply(value){value=norm(value);const theme=resolve(value);document.documentElement.dataset.theme=theme;document.documentElement.dataset.themeMode=value;document.querySelectorAll('[data-theme-choice]').forEach(b=>{const active=b.dataset.themeChoice===value;b.setAttribute('aria-pressed',String(active));if(b.classList.contains('btn'))b.classList.toggle('primary',active);});const meta=document.querySelector('meta[name="theme-color"]');if(meta)meta.content=theme==='blue'?'#173b70':'#111112';}
let saved;try{saved=localStorage.getItem(key);if(!localStorage.getItem('srb-theme-v3')){if(!saved)saved='system';localStorage.setItem(key,saved);localStorage.setItem('srb-theme-v3','1')}}catch{saved='system'}
apply(saved);
if(mq){const on=()=>{if(norm(saved)==='system')apply(saved)};mq.addEventListener?mq.addEventListener('change',on):mq.addListener(on)}
document.addEventListener('DOMContentLoaded',()=>apply(saved));
/* delegasi klik: tombol pemilih tema yang dibuat belakangan (saklar halaman masuk) tetap berfungsi */
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-theme-choice]');if(!b)return;saved=b.dataset.themeChoice;apply(saved);try{localStorage.setItem(key,saved)}catch{}});
window.srbApplyTheme=()=>apply(saved);
window.addEventListener('storage',e=>{if(e.key===key){saved=e.newValue;apply(saved)}})})();
/* Pemilih tema ala saklar tiga posisi: Sistem / Terang / Gelap. Dipakai di topbar semua peran (owner, Kepala Toko, kasir) dan di halaman login. */
(()=>{const I={system:'<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',blue:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',black:'<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>'};
const L={system:'Ikuti sistem',blue:'Mode terang',black:'Mode gelap'};
const html=()=>'<div class="theme-switch" role="group" aria-label="Tampilan terang atau gelap">'+['system','blue','black'].map(k=>'<button type="button" data-theme-choice="'+k+'" aria-pressed="false" aria-label="'+L[k]+'" title="'+L[k]+'"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+I[k]+'</svg></button>').join('')+'</div>';
window.srbThemeSwitch=html;
document.addEventListener('DOMContentLoaded',()=>{if(!document.querySelector('.lg')||document.querySelector('.theme-switch'))return;const w=document.createElement('div');w.className='theme-float';w.innerHTML=html();document.body.appendChild(w);let m='system';try{m=localStorage.getItem('srb-theme')||'system'}catch{}w.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.themeChoice===m)));if(window.srbApplyTheme)window.srbApplyTheme()});
})();
/* Garis tepi penanda pilihan hanya tampil saat memakai papan ketik, tidak muncul sendiri setelah layar disentuh. */
(()=>{const h=document.documentElement;addEventListener('keydown',e=>{if(e.key==='Tab'||/^Arrow/.test(e.key))h.classList.add('papan')},true);for(const n of ['pointerdown','touchstart'])addEventListener(n,()=>h.classList.remove('papan'),{capture:true,passive:true})})();
/* HP lama yang belum mengenal overscroll-behavior: geseran melewati batas halaman dihentikan di sini. HP baru memakai aturan di rapi.css. */
if(!(window.CSS&&CSS.supports&&CSS.supports('overscroll-behavior','none'))&&'ontouchstart' in window)(()=>{let x=0,y=0,satu=false;
const bisa=(t,mendatar,d)=>{for(let n=t;n&&n.nodeType===1;n=n.parentElement){const akar=n===document.documentElement,c=getComputedStyle(n);if(!akar&&!/auto|scroll/.test(mendatar?c.overflowX:c.overflowY))continue;const e=akar?document.scrollingElement:n,p=mendatar?e.scrollLeft:e.scrollTop,m=mendatar?e.scrollWidth-e.clientWidth:e.scrollHeight-e.clientHeight;if(d>0?p>0:p<m-1)return true}return false};
document.addEventListener('touchstart',e=>{satu=e.touches.length===1&&!e.target.closest('input[type=range]');x=e.touches[0].clientX;y=e.touches[0].clientY},{passive:true});
document.addEventListener('touchmove',e=>{if(!satu||e.touches.length>1||!e.cancelable||(window.visualViewport&&visualViewport.scale>1.01))return;const dx=e.touches[0].clientX-x,dy=e.touches[0].clientY-y,m=Math.abs(dx)>Math.abs(dy);if(!bisa(e.target,m,m?dx:dy))e.preventDefault()},{passive:false})})();
