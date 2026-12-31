/* Koruk Asistan — Çevrimdışı depo
 * 1) Yüklenen belge ve resimler (Supabase deposu) cihazda ayrı bir önbellekte saklanır; internet yokken aynı adresler buradan açılır.
 * 2) Web'de uygulamanın kendi varlıkları (kulüp ve BEP evrakları, kütüphaneler, görseller) boş zamanda önbelleğe alınır. Android paketinde bunlar zaten içeridedir.
 * Kayıtların cihaza inmesi read-optimized-sync.js + core.js'tedir; bu dosya yalnız dosyalarla ilgilenir. */
(function(global){
'use strict';
if(global.KorukDosyalar)return;
const DEPO='koruk-dosyalar-v1',LISTE='./data/cevrimdisi.json',BEKLE=25000;
const KLASOR=/^(dokumanlar|mesajDosyalari|akademikTakvim|duyurular)\/.+/,ADRES=/\/okul_dosyalar\/([^?#"\s]+)/;
const varMi=()=>typeof global.caches!=='undefined';
const anahtar=yol=>new URL(`./__dosya/${yol.split('/').map(encodeURIComponent).join('/')}`,global.location?.href||'https://localhost/').href;
const temiz=yol=>String(yol||'').replace(/^\/+/,'');
/* İmzalı adresten depo yolu; başka adreste ''. */
function adrestenYol(url){const m=ADRES.exec(String(url||''));if(!m)return'';try{return decodeURIComponent(m[1])}catch(_){return m[1]}}
const depo=()=>global.caches.open(DEPO);
async function sakla(yol,blob){if(!varMi()||!yol||!blob)return false;try{await(await depo()).put(anahtar(temiz(yol)),new Response(blob,{headers:{'Content-Type':blob.type||'application/octet-stream'}}));return true}catch(e){console.warn('[Çevrimdışı/sakla]',e?.message||e);return false}}
async function al(yol){if(!varMi()||!yol)return null;try{const r=await(await depo()).match(anahtar(temiz(yol)));return r?await r.blob():null}catch(_){return null}}
async function sil(yol){try{const u=adresler.get(temiz(yol));if(u)URL.revokeObjectURL(u);adresler.delete(temiz(yol));return varMi()&&await(await depo()).delete(anahtar(temiz(yol)))}catch(_){return false}}
const adresler=new Map();
/* Cihazdaki kopyanın adresi (blob:); kopya yoksa ''. */
async function yerelAdres(yol){const y=temiz(yol);if(adresler.has(y))return adresler.get(y);const b=await al(y);if(!b)return'';const u=URL.createObjectURL(b);adresler.set(y,u);return u}

/* Kayıtlarda adı geçen bütün dosyalar: depo yolu alanları ve eski imzalı adresler. */
function yollar(veri){
 const s=new Set(),gez=v=>{
  if(typeof v==='string'){if(v.length<2000){if(KLASOR.test(v)&&!/\s{2}|\n/.test(v))s.add(v);else{const y=adrestenYol(v);if(y&&KLASOR.test(y))s.add(y)}}}
  else if(Array.isArray(v))v.forEach(gez);
  else if(v&&typeof v==='object')for(const k in v)gez(v[k]);
 };
 gez(veri);return[...s];
}
const cihazVerisi=()=>global.AppStore?.state?.data||{};
const ag=global.fetch?.bind(global);
async function indir(yol){
 const url=await(global.firebaseStorageHazirla?.()||global.storage).ref(yol).getDownloadURL({ag:true});
 const r=await ag(url,{cache:'no-store'});if(!r.ok)throw new Error(`Dosya alınamadı (${r.status})`);
 const b=await r.blob();await sakla(yol,b);return b;
}
/* Eksik dosyaları indirir → {toplam, hazir, eksik:[yol]} */
let suren=null;
function dosyalariHazirla(ilerleme){return suren||(suren=(async()=>{
 const l=yollar(cihazVerisi()),eksik=[];let hazir=0;if(!varMi())return{toplam:l.length,hazir:0,eksik:l};
 const c=await depo();
 for(const yol of l){
  try{if(!await c.match(anahtar(yol))){if(!global.navigator.onLine)throw new Error('çevrimdışı');await indir(yol)}hazir++}catch(e){eksik.push(yol)}
  ilerleme?.(hazir,l.length);
 }
 return{toplam:l.length,hazir,eksik};
})().finally(()=>{suren=null}))}
async function dosyaDurumu(){const l=yollar(cihazVerisi());if(!varMi())return{toplam:l.length,hazir:0};const c=await depo();let n=0;for(const y of l)if(await c.match(anahtar(y)))n++;return{toplam:l.length,hazir:n}}

/* Depodaki dosyayı isteyen her fetch: ağ yanıt verirse kopyası tazelenir, vermezse cihazdaki kopya döner. */
if(ag)global.fetch=async function(istek,secenek){
 const url=typeof istek==='string'?istek:istek?.url||String(istek||''),yol=adrestenYol(url),tur=String(secenek?.method||istek?.method||'GET').toUpperCase();
 if(!yol||tur!=='GET')return ag(istek,secenek);
 try{const r=await ag(istek,secenek);if(r.ok&&r.status===200)r.clone().blob().then(b=>sakla(yol,b)).catch(()=>{});if(r.ok)return r;throw new Error(String(r.status))}
 catch(e){const b=await al(yol);if(b)return new Response(b,{status:200,headers:{'Content-Type':b.type||'application/octet-stream'}});throw e}
};
/* İnternet yokken yüklenemeyen depo resmi cihazdaki kopyayla değiştirilir. */
global.document?.addEventListener?.('error',e=>{const g=e.target;if(g?.tagName!=='IMG'||g.dataset.cevrimdisi)return;const yol=adrestenYol(g.src);if(!yol)return;g.dataset.cevrimdisi='1';yerelAdres(yol).then(u=>{if(u&&g.isConnected)g.src=u})},true);

/* ── uygulama varlıkları (yalnız web) ── */
const paketli=()=>!!global.Capacitor?.isNativePlatform?.();
async function kabukDeposu(){const n=(await global.caches.keys()).filter(x=>/^oy-cache-v\d+$/.test(x)).sort((a,b)=>Number(b.slice(10))-Number(a.slice(10)));return n[0]?global.caches.open(n[0]):null}
async function varlikDurumu(){if(paketli())return{toplam:0,hazir:0,paketli:true};if(!varMi())return{toplam:0,hazir:0};try{const l=await(await ag(LISTE)).json();let n=0;for(const y of l)if(await global.caches.match(`./${y}`,{ignoreSearch:true}))n++;return{toplam:l.length,hazir:n}}catch(_){return{toplam:0,hazir:0}}}
async function varliklariHazirla(ilerleme){
 if(paketli()||!varMi()||!global.navigator.onLine)return varlikDurumu();
 const c=await kabukDeposu();if(!c)return varlikDurumu();
 const l=await(await ag(LISTE,{cache:'no-store'})).json();let n=0;
 for(let i=0;i<l.length;i+=6){await Promise.all(l.slice(i,i+6).map(async y=>{try{if(!await global.caches.match(`./${y}`,{ignoreSearch:true}))await c.add(`./${y}`);n++}catch(_){}}));ilerleme?.(n,l.length)}
 return{toplam:l.length,hazir:n};
}
/* Kayıtlar: bu hesabın görebildiği listelerden cihazda kopyası olanlar. */
async function listeDurumu(){
 const u=global.KorukLocalFirst?.uid?.(),l=(global.SyncEngine?.definitions?.()||[]).map(x=>x.type).filter(t=>!t.includes(':')&&global.COL?.[t]&&global.SyncEngine.wanted?.(t)!==false);
 const eksik=[];for(const t of l)if(!u||await global.KorukLocalFirst.cached(u,t,'__yok__')==='__yok__')eksik.push(t);
 return{toplam:l.length,hazir:l.length-eksik.length,eksik};
}
async function hepsiniHazirla(ilerleme){
 ilerleme?.('Kayıtlar indiriliyor…');await global.KorukReadOptimized?.initialRemoteSync?.();
 const d=await dosyalariHazirla((a,b)=>ilerleme?.(`Belgeler ve resimler: ${a}/${b}`)),v=await varliklariHazirla((a,b)=>ilerleme?.(`Uygulama dosyaları: ${a}/${b}`));
 return{liste:await listeDurumu(),dosya:d,varlik:v};
}
let zaman=0;
function arkaplan(){clearTimeout(zaman);zaman=setTimeout(async()=>{
 if(!global.navigator.onLine||global.navigator.connection?.saveData||!global.KorukLocalFirst?.uid?.())return;
 try{await dosyalariHazirla();await varliklariHazirla()}catch(e){console.warn('[Çevrimdışı]',e?.message||e)}
},BEKLE)}
global.addEventListener?.('koruk:app-ready',arkaplan);
global.addEventListener?.('online',arkaplan,{passive:true});
global.KorukDosyalar={DEPO,sakla,al,sil,yerelAdres,adrestenYol,yollar,indir,dosyalariHazirla,dosyaDurumu,varliklariHazirla,varlikDurumu,listeDurumu,hepsiniHazirla};
})(typeof window!=='undefined'?window:globalThis);
