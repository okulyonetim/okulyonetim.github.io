/* Koruk Asistan — Harita sayfası
 * Bütün servislerin güzergâhı açılışta kendiliğinden çizilir; haritaya bir servis seçilerek ya da düzenleme kipinde durak eklenerek dokunulur.
 * Kayıtlı durağı olmayan servislerin yolu "Güzergâh" yazısındaki yer adlarından tahmin edilir (kesikli çizgi); kaydedilene kadar tahminidir.
 * Kaynaklar ücretsiz ve anahtarsızdır: OpenStreetMap, Esri uydu ve kabartma, OpenTopoMap, Nominatim (yer arama), OSRM (yol).
 * Veri: AppStore/DeviceData. Görünüm: css/design-system-base.css (.ka-map-*). */
(function(global){
'use strict';
if(global.HaritaUI)return;
const LEAFLET_JS='https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
const LEAFLET_CSS='https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
const NOMINATIM='https://nominatim.openstreetmap.org/search',OSRM='https://router.project-osrm.org/route/v1/driving/';
const RENK=8,HAFIZA='harita-yollari',HAFIZA_AD='./harita-yollari.json';
let leafletPromise=null;
let kok=null,map=null,katman=null,katmanAd='harita',oturum=0,imza='',aramaSaat=null,aramaNo=0,sonuclar=[];
let cizimler=new Map(),bilgiler=new Map(),secili='',duzen=null,okulKipi=null,okulIsaret=null,konumKatman=null,yerIsaret=null,okulYeri=null;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const rows=t=>{const v=global.AppStore?.data?.(t);return Array.isArray(v)?v:[]};
const ikon=(ad,b=18)=>global.AppNav?.icon?.(ad,b)||'';
const bul=s=>kok?.querySelector(s);
const bildir=m=>global.toast?.(m);
const sayi=v=>Number(v).toLocaleString('tr-TR',{maximumFractionDigits:1});
const fold=v=>String(v||'').toLocaleLowerCase('tr-TR').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ı/g,'i').replace(/[^a-z0-9]+/g,' ').trim();
function serviceName(s){return s?.servisAdi||s?.guzergah||s?.plaka||'Servis'}
const services=()=>rows('servisler').slice().sort((a,b)=>serviceName(a).localeCompare(serviceName(b),'tr',{numeric:true}));
const pasif=s=>String(s?.durum||'Aktif')==='Pasif';
const aktifler=()=>services().filter(s=>!pasif(s));
const servis=id=>services().find(x=>String(x.id)===String(id));
const favorites=()=>global.HaritaService?.gorunurFavoriler?.(rows('haritaFavoriler'))||[];
const ayarlar=()=>rows('okulBilgileri').find(x=>x.id==='ayarlar')||rows('okulBilgileri')[0]||{};
const renkNo=s=>aktifler().findIndex(x=>x.id===s.id)%RENK+1;
const gecerli=p=>p&&p.lat!==''&&p.lng!==''&&p.lat!=null&&p.lng!=null&&Number.isFinite(Number(p.lat))&&Number.isFinite(Number(p.lng))&&(Number(p.lat)||Number(p.lng));
const duraklar=s=>(Array.isArray(s?.guzergahKoordinatlar)?s.guzergahKoordinatlar:[]).filter(gecerli).map((p,i)=>({lat:Number(p.lat),lng:Number(p.lng),ad:String(p.ad||`Durak ${i+1}`),...(i&&Array.isArray(p.yolu)?{yolu:p.yolu.filter(gecerli).map(k=>({lat:Number(k.lat),lng:Number(k.lng)}))}:{})}));
function yazabilir(){const p=global.PermissionService;return !p?.can||(p.can('tools.map','edit')&&p.can('transport.services.edit','edit'))}
/* Sunucu kuralı güzergâhı servis kaydına yazar: harita ile birlikte taşıma düzenleme yetkisi de gerekir. */
function requireEdit(){global.PermissionService?.require?.('tools.map','edit');return true}
function requireRoute(){requireEdit();global.PermissionService?.require?.('transport.services.edit','edit')}
const okulYetki=()=>{const u=global.AppStore?.get?.('session.user')||{};return u.admin===true||!!global.PermissionService?.can?.('okulBilgileri','edit')};
const hata=(e,m)=>bildir(['permission-denied','yetkisiz'].includes(e?.code||e?.message)?'Bu işlem için yetkiniz yok.':m);

/* ── hesaplanan yollar tarayıcının dosya önbelleğinde durur; sayfa her açıldığında aynı yol yeniden sorulmaz (kayıt değil, yeniden üretilebilir) ── */
let hafiza=null,yazSaat=null;
async function bellekAc(){if(hafiza)return;let b={};try{b=await(await(await global.caches.open(HAFIZA)).match(HAFIZA_AD))?.json()||{}}catch(_){}hafiza=hafiza||b}
const oku=k=>hafiza?.[k]?.v;
function yaz(k,v){const b=hafiza||(hafiza={});b[k]={t:Date.now(),v};clearTimeout(yazSaat);yazSaat=setTimeout(async()=>{const l=Object.keys(b);if(l.length>90)l.sort((x,y)=>b[x].t-b[y].t).slice(0,l.length-90).forEach(x=>delete b[x]);try{await(await global.caches.open(HAFIZA)).put(HAFIZA_AD,new Response(JSON.stringify(b),{headers:{'content-type':'application/json'}}))}catch(_){}},800)}
function coz(s){const o=[];let i=0,la=0,ln=0;const al=()=>{let r=0,k=0,b;do{b=s.charCodeAt(i++)-63;r|=(b&31)<<k;k+=5}while(b>=32);return r&1?~(r>>1):r>>1};while(i<s.length){la+=al();ln+=al();o.push([la/1e5,ln/1e5])}return o}
const uzak=(a,b)=>{const r=Math.PI/180,x=(b.lng-a.lng)*r*Math.cos((a.lat+b.lat)*r/2),y=(b.lat-a.lat)*r;return Math.sqrt(x*x+y*y)*6371000};
async function getir(url){const c=new AbortController(),t=setTimeout(()=>c.abort(),15000);try{const r=await fetch(url,{signal:c.signal});if(!r.ok)throw new Error('ağ '+r.status);return await r.json()}finally{clearTimeout(t)}}
/* Karayolu üzerinden yol (OSRM). s: her noktanın en yakın yola uzaklığı (m). Yanıt yoksa null. */
async function karayolu(n){
 const k='y2:'+n.map(p=>`${p.lng.toFixed(5)},${p.lat.toFixed(5)}`).join(';'),v=oku(k),ver=x=>({cizgi:coz(x.c),km:x.m,dk:x.d,s:x.s});if(v)return ver(v);
 try{const d=await getir(`${OSRM}${k.slice(3)}?overview=full&geometries=polyline`),r=d.routes?.[0];if(d.code!=='Ok'||!r)return null;const x={c:r.geometry,m:r.distance/1000,d:r.duration/60,s:(d.waypoints||[]).map(w=>Math.round(w.distance||0))};yaz(k,x);return ver(x)}
 catch(e){console.warn('[Harita/yol]',e?.message||e);return null}
}
const KOPUK=80;
const boy=l=>l.slice(1).reduce((t,p,i)=>t+uzak(l[i],p),0);
/* p noktasının l çizgisine en yakın yeri: {i: parça sırası, m: uzaklık, p: çizgi üstündeki nokta} */
function yakin(p,l){
 const kx=Math.cos(p.lat*Math.PI/180);let en=null;
 for(let i=0;i<l.length-1;i++){const a=l[i],b=l[i+1],bx=(b.lng-a.lng)*kx,by=b.lat-a.lat,px=(p.lng-a.lng)*kx,py=p.lat-a.lat,u=bx*bx+by*by,t=u?Math.max(0,Math.min(1,(px*bx+py*by)/u)):0,q={lat:a.lat+by*t,lng:a.lng+(b.lng-a.lng)*t},m=uzak(p,q);if(!en||m<en.m)en={i,m,p:q}}
 return en
}
/* Elle çizilmiş bütün yollar (bütün servislerden): bir kez çizilen köy yolunu dönüşte ve öbür servislerde de yol sayarız. */
function cizilenler(n,haric){const o=[],ek=d=>{let l=null;d.forEach((p,i)=>{if(i&&p.yolu){if(!l)o.push(l=[d[i-1]]);l.push(...p.yolu,p)}else l=null})};ek(n);services().forEach(s=>{if(s.id!==haric)ek(duraklar(s))});return o}
/* Yolu haritada olmayan p noktasından, çizilmiş yolları izleyerek karayoluna çıkışlar */
async function cikislar(p,yollar){
 const o=[];
 for(const l of yollar){const y=yakin(p,l);if(!y||y.m>120)continue;const s=(await karayolu(l))?.s;if(!s)continue;
  for(let j=y.i;j>=0;j--)if(s[j]<=KOPUK){o.push([p,y.p,...l.slice(j,y.i+1).reverse()]);break}
  for(let j=y.i+1;j<l.length;j++)if(s[j]<=KOPUK){o.push([p,y.p,...l.slice(y.i+1,j+1)]);break}}
 return o
}
/* n: duraklar. Durakta "yolu" dizisi varsa önceki duraktan oraya giden yol elle çizilmiştir; boş dizi düz çizgidir.
 * Elle çizimin başı ve sonu, iki ucu da yol üstündeyse karayoluna bağlanır: yalnız haritada olmayan kısmı çizmek yeter.
 * Yolu bulunamayan yere çizgi uydurulmaz, boş bırakılır (kopuk: o durakların sırası). cizgi: parçalar. Yol servisi yanıt vermezse kuş uçuşu çizilir. */
async function yol(n,haric){
 const o={cizgi:[[]],km:0,dk:0,kopuk:[]};if(n.length<2)return o;
 const kes=()=>{if(o.cizgi[o.cizgi.length-1].length)o.cizgi.push([])};
 const duz=l=>{l.forEach((p,i)=>{o.cizgi[o.cizgi.length-1].push([p.lat,p.lng]);if(i){const km=uzak(l[i-1],p)/1000;o.km+=km;o.dk+=km*2}})};
 const ekle=y=>{o.cizgi[o.cizgi.length-1].push(...y.cizgi);o.km+=y.km;o.dk+=y.dk};
 const kop=i=>{if(!o.kopuk.includes(i))o.kopuk.push(i)};
 const bagla=async(a,b)=>{const y=await karayolu([a,b]);if(y&&Math.max(...y.s)<=50&&y.km*1000<uzak(a,b)*4+300)ekle(y);else duz([a,b])};
 let yollar=null;
 const bacak=async(i)=>{
  const a=n[i-1],b=n[i],y=await karayolu([a,b]);if(!y){o.agYok=true;duz([a,b]);return}
  const ia=y.s[0]<=KOPUK,ib=y.s[1]<=KOPUK;if(ia&&ib){ekle(y);return}
  yollar=yollar||cizilenler(n,haric);let en=null;const dene=(l,k,orta)=>{if(!en||k<en.k)en={k,l,orta}};
  if(!ia&&!ib)for(const l of yollar){const p=yakin(a,l),q=yakin(b,l);if(p&&q&&p.m<=120&&q.m<=120){const ic=p.i<=q.i?l.slice(p.i+1,q.i+1):l.slice(q.i+1,p.i+1).reverse(),t=[a,p.p,...ic,q.p,b];dene([t],boy(t))}}
  const ca=ia?[[a]]:await cikislar(a,yollar),cb=ib?[[b]]:await cikislar(b,yollar);
  for(const x of ca)for(const z of cb){const m=await karayolu([x[x.length-1],z[z.length-1]]);if(m&&Math.max(...m.s)<=KOPUK)dene([x,z.slice().reverse()],boy(x)+boy(z)+m.km*1000,m)}
  if(en){duz(en.l[0]);if(en.orta){ekle(en.orta);duz(en.l[1])}return}
  if(!ia)kop(i-1);if(!ib)kop(i);
  if(!ia&&!ib){o.km+=uzak(a,b)/1000;kes();return}
  o.km+=(y.s[0]*!ia+y.s[1]*!ib)/1000;if(!ia)kes();ekle(y);if(!ib)kes()
 };
 const zincir=async(bas,son)=>{if(bas===son)return;const y=await karayolu(n.slice(bas,son+1));if(!y){o.agYok=true;duz(n.slice(bas,son+1));return}if(Math.max(...y.s)<=KOPUK){ekle(y);return}for(let i=bas+1;i<=son;i++)await bacak(i)};
 let bas=0;
 for(let i=1;i<n.length;i++){const y=n[i].yolu;if(!y)continue;await zincir(bas,i-1);if(y.length){await bagla(n[i-1],y[0]);duz(y);await bagla(y[y.length-1],n[i])}else duz([n[i-1],n[i]]);bas=i}
 await zincir(bas,n.length-1);o.cizgi=o.cizgi.filter(x=>x.length>1);o.dk=Math.round(o.dk);o.duz=!!o.agYok;o.kopuk.sort((x,y)=>x-y);return o
}
let aramaSira=Promise.resolve();
/* Nominatim saniyede en çok bir istek ister. */
function yerSor(q,n=1){const is=aramaSira.then(()=>getir(`${NOMINATIM}?format=json&q=${encodeURIComponent(q)}&countrycodes=tr&limit=${n}&accept-language=tr`));aramaSira=is.catch(()=>{}).then(()=>new Promise(r=>setTimeout(r,1100)));return is}
async function yerBul(ad){
 const a=ayarlar(),il=String(a.il||'').trim(),ilce=/^merkez$/i.test(String(a.ilce||'').trim())?'':String(a.ilce||'').trim();if(!il)return null;
 const k=`k:${fold(ad)}|${fold(ilce)}|${fold(il)}`,v=oku(k);if(v!==undefined)return v;
 let r=null;
 for(const q of [...new Set([[ad,ilce,il].filter(Boolean).join(', '),`${ad}, ${il}`])]){const l=await yerSor(q,3),x=(Array.isArray(l)?l:[]).find(y=>fold(y.display_name).includes(fold(il)));if(x){r={lat:Number(x.lat),lng:Number(x.lon),ad};break}}
 yaz(k,r);return r
}
const yerAdlari=s=>String(s?.guzergah||'').split(/\s*[-–—,;/>→+]\s*/).map(x=>x.trim()).filter(x=>x.length>2);
const okulKisa=()=>String(ayarlar().okulAdi||'').replace(/\s*(ilk|orta|ana|anadolu|imam|fen|lise|yatılı|çok|mesleki|şehit).*$/i,'').trim();
/* Okulun yeri: kayıtlıysa o; değilse güzergâhların birleştiği son durak; o da yoksa okul adındaki yer. */
async function okulBul(){
 const k=ayarlar().konum;if(gecerli(k))return{lat:Number(k.lat),lng:Number(k.lng),kesin:true};
 const son=aktifler().map(s=>duraklar(s)).filter(d=>d.length>1).flatMap(d=>[d[d.length-1],d[0]]);
 for(const p of son){const l=son.filter(x=>uzak(x,p)<400);if(l.length>1)return{lat:p.lat,lng:p.lng}}
 const ad=okulKisa();if(!ad)return null;try{return await yerBul(ad)}catch(_){return null}
}
async function tahmin(s){
 const o=[],okul=okulYeri;
 for(const ad of yerAdlari(s).slice(0,8)){if(okul&&fold(ad)===fold(okulKisa()))continue;const p=await yerBul(ad);if(p&&(!okul||uzak(p,okul)<90000))o.push(p)}
 if(okul&&o.length&&uzak(o[o.length-1],okul)>700)o.push({lat:okul.lat,lng:okul.lng,ad:'Okul'});
 return o
}

/* ── kabuk ── */
const KATMAN=[['harita','Harita'],['uydu','Uydu'],['arazi','Arazi']];
function shell(){return `<section class="ka-map-page" data-map-workspace>
<header class="ka-map-hero"><div class="ka-map-hero__copy"><h2>Harita</h2><p>Servis güzergâhları kendiliğinden çizilir. Bir servisi seçin, durağını ve yolunu görün ya da düzenleyin.</p></div></header>
<div class="ka-map-duzen"><div class="ka-map-canvas-wrap"><div id="toolsLeafletMap" class="ka-map-canvas" aria-label="Servis güzergâhları haritası"><div class="ka-map-loading">Harita hazırlanıyor…</div></div>
<div class="ka-map-ara"><span aria-hidden="true">${ikon('search',18)}</span><input id="mapSearchInput" type="search" placeholder="Köy, mahalle, yer ara" autocomplete="off" aria-label="Yer adı ara"><div id="mapSearchResults" class="ka-map-search-results" hidden></div></div>
<div class="ka-map-katman" role="group" aria-label="Harita görünümü">${KATMAN.map(([k,a])=>`<button type="button" data-map-layer="${k}" aria-pressed="false">${a}</button>`).join('')}</div>
<div class="ka-map-floating-tools"><button type="button" data-map-act="hepsi" aria-label="Bütün güzergâhları göster" title="Bütün güzergâhları göster">${ikon('bus',20)}</button><button type="button" data-map-act="konum" aria-label="Konumumu göster" title="Konumumu göster"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="6.5"/><circle cx="12" cy="12" r="1.8" fill="currentColor"/><path d="M12 2v3.5M12 18.5V22M2 12h3.5M18.5 12H22"/></svg></button></div>
<div class="ka-map-serit" data-map-serit hidden></div></div>
<aside class="ka-card ka-map-panel" data-map-panel></aside></div></section>`}

/* ── Leaflet ── */
function leafletCssReady(){if([...document.styleSheets].some(s=>String(s.href||'').includes('leaflet@1.9.4/dist/leaflet.css')))return Promise.resolve();return new Promise((resolve,reject)=>{const existing=[...document.querySelectorAll('link[rel="stylesheet"]')].find(x=>x.href===LEAFLET_CSS||String(x.href||'').includes('leaflet@1.9.4/dist/leaflet.css'));if(existing){if(existing.sheet)return resolve();existing.addEventListener('load',resolve,{once:true});existing.addEventListener('error',()=>reject(new Error('Harita stili yüklenemedi.')),{once:true});return;}const link=document.createElement('link');link.rel='stylesheet';link.href=LEAFLET_CSS;link.dataset.korukExternal='leaflet';link.onload=resolve;link.onerror=()=>reject(new Error('Harita stili yüklenemedi.'));document.head.appendChild(link);});}
function leafletJsReady(){if(typeof global.L!=='undefined')return Promise.resolve();return new Promise((resolve,reject)=>{const existing=[...document.scripts].find(s=>s.src===LEAFLET_JS||String(s.src||'').includes('leaflet@1.9.4/dist/leaflet.js'));if(existing){existing.addEventListener('load',resolve,{once:true});existing.addEventListener('error',()=>reject(new Error('Harita kütüphanesi yüklenemedi.')),{once:true});return;}const script=document.createElement('script');script.src=LEAFLET_JS;script.async=true;script.dataset.korukExternal='leaflet';script.onload=resolve;script.onerror=()=>reject(new Error('Harita kütüphanesi yüklenemedi.'));document.head.appendChild(script);});}
async function ensureLibs(){if(typeof global.L!=='undefined'){await leafletCssReady();return true}if(!leafletPromise)leafletPromise=Promise.all([leafletCssReady(),leafletJsReady()]).then(()=>true).catch(e=>{leafletPromise=null;throw e});await leafletPromise;if(!global.L)throw new Error('Leaflet yüklenemedi.');return true}
/* CARTO altlıkları artık anahtar istediği için kullanılmaz. */
function katmanlar(ad){
 const osm='© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',esri='https://server.arcgisonline.com/ArcGIS/rest/services/';
 if(ad==='uydu')return[L.tileLayer(esri+'World_Imagery/MapServer/tile/{z}/{y}/{x}',{attribution:'© Esri, Maxar',maxZoom:19,maxNativeZoom:18}),L.tileLayer(esri+'Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}',{maxZoom:19,maxNativeZoom:18,opacity:.75}),L.tileLayer(esri+'Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',{maxZoom:19,maxNativeZoom:18})];
 if(ad==='arazi')return[L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',{attribution:osm+', OpenTopoMap',maxZoom:19,maxNativeZoom:17})];
 return[L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:osm,maxZoom:19}),L.tileLayer(esri+'Elevation/World_Hillshade/MapServer/tile/{z}/{y}/{x}',{attribution:'kabartma © Esri',maxZoom:19,maxNativeZoom:13,opacity:.42,className:'ka-map-kabartma'})]
}
function katmanSec(ad){
 if(!map)return;katmanAd=KATMAN.some(x=>x[0]===ad)?ad:'harita';katman?.remove();katman=L.layerGroup(katmanlar(katmanAd)).addTo(map);
 bul('.ka-map-canvas-wrap')?.setAttribute('data-katman',katmanAd);
 kok?.querySelectorAll('[data-map-layer]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mapLayer===katmanAd)))
}
function initMap(){
 const el=document.getElementById('toolsLeafletMap');if(!el)return;if(map){try{map.remove()}catch(_){}map=null}
 el.innerHTML='';map=L.map(el,{zoomControl:false,zoomSnap:.5}).setView([39,35.2],6);L.control.zoom({position:'bottomright',zoomInTitle:'Yakınlaştır',zoomOutTitle:'Uzaklaştır'}).addTo(map);map.attributionControl.setPrefix('');
 katmanSec(oku('katman')||'harita');
 map.on('click',e=>{if(okulKipi)okulKoy(e.latlng);else if(duzen?.ciz)izEkle(e.latlng);else if(duzen)durakEkle(e.latlng.lat,e.latlng.lng);else if(secili)sec('')});
 requestAnimationFrame(()=>map?.invalidateSize())
}
const isaret=(p,icerik,sinif,secenek={})=>L.marker([p.lat,p.lng],{icon:L.divIcon({className:'ka-map-isaret '+sinif,html:icerik,iconSize:[30,30],iconAnchor:[15,15]}),keyboard:false,...secenek});
const kenar=()=>{const g=global.innerWidth<700;return{paddingTopLeft:[34,g?74:80],paddingBottomRight:[g?62:70,g?58:60],maxZoom:15}};
function sigdir(n){if(!map||!n?.length)return;if(n.length===1)map.setView(n[0],14);else map.fitBounds(L.latLngBounds(n),kenar())}

/* ── güzergâhların çizimi ── */
function sil(id){cizimler.get(id)?.grup.remove();cizimler.delete(id)}
function ciz(s){
 sil(s.id);const b=bilgiler.get(s.id);if(!map||!b?.cizgi?.length||duzen?.id===s.id)return;
 const r='ka-map-r'+renkNo(s),grup=L.layerGroup().addTo(map),kesik=b.tahmin||b.duz?' is-kesik':'';
 const kat=L.polyline(b.cizgi,{className:'ka-map-altcizgi',weight:9,interactive:false}).addTo(grup),hat=L.polyline(b.cizgi,{className:`ka-map-cizgi ${r}${kesik}`,weight:5}).addTo(grup),dokun=L.polyline(b.cizgi,{className:'ka-map-dokun',weight:22,opacity:0}).addTo(grup);
 dokun.bindTooltip(esc(serviceName(s)),{sticky:true,className:'ka-map-ipucu'}).on('click',e=>{if(duzen||okulKipi)return;L.DomEvent.stopPropagation(e);sec(s.id)});
 const bas=isaret(b.noktalar[0],ikon('bus',17),r+' is-bas').addTo(grup);bas.bindTooltip(esc(`${serviceName(s)}: ${b.noktalar[0].ad}`),{direction:'top',offset:[0,-12],className:'ka-map-ipucu'}).on('click',()=>{if(!duzen&&!okulKipi)sec(s.id)});
 const ara=L.layerGroup(b.noktalar.map((p,i)=>i?isaret(p,String(i+1),r+' is-durak').bindTooltip(esc(p.ad),{permanent:b.noktalar.length<9,direction:'top',offset:[0,-12],className:'ka-map-ipucu'}):null).filter(Boolean));
 cizimler.set(s.id,{grup,kat,hat,ara});bas.on('add',()=>bas.getElement()?.setAttribute('aria-label',serviceName(s)))
}
function vurgula(){cizimler.forEach((c,id)=>{const on=secili===id,sol=!!(secili&&!on)||!!duzen;[c.kat,c.hat].forEach(x=>x.getElement()?.classList.toggle('is-soluk',sol));c.hat.setStyle({weight:on?7:5});c.kat.setStyle({weight:on?12:9});if(on){c.kat.bringToFront();c.hat.bringToFront();c.ara.addTo(c.grup)}else c.grup.removeLayer(c.ara)})}
function hepsiniGoster(){const n=[...bilgiler.entries()].filter(([id])=>servis(id)&&!pasif(servis(id))).flatMap(([,b])=>(b.cizgi||[]).flat());if(okulYeri)n.push([okulYeri.lat,okulYeri.lng]);sigdir(n)}
function okulCiz(){okulIsaret?.remove();okulIsaret=null;if(!map||!okulYeri||okulKipi)return;okulIsaret=isaret(okulYeri,ikon('school',18),'is-okul',{zIndexOffset:500}).addTo(map).bindTooltip(esc(okulYeri.kesin?(ayarlar().okulAdi||'Okul'):'Okul (tahminî yer)'),{direction:'top',offset:[0,-14],className:'ka-map-ipucu'})}
const imzaAl=()=>JSON.stringify([services().map(s=>[s.id,serviceName(s),s.guzergah,s.durum,s.guzergahMesafe,s.guzergahKoordinatlar]),ayarlar().konum,ayarlar().il,ayarlar().ilce]);
async function yukle(ilk){
 const no=++oturum,sig=()=>no===oturum&&!!map;imza=imzaAl();
 [...cizimler.keys()].forEach(id=>{if(!servis(id)||pasif(servis(id)))sil(id)});[...bilgiler.keys()].forEach(id=>{if(!servis(id))bilgiler.delete(id)});
 const l=aktifler(),kayitli=l.filter(s=>duraklar(s).length>1),bos=l.filter(s=>duraklar(s).length<2);bos.forEach(s=>{sil(s.id);bilgiler.set(s.id,{bekler:true})});panel();
 for(const s of kayitli){const n=duraklar(s),y=await yol(n,s.id);if(!sig())return;bilgiler.set(s.id,{...y,noktalar:n});ciz(s);panelSatir();}
 if(ilk&&kayitli.length)hepsiniGoster();vurgula();
 okulYeri=await okulBul();if(!sig())return;okulCiz();if(ilk&&!kayitli.length&&okulYeri)map.setView([okulYeri.lat,okulYeri.lng],12);
 let yeni=false;
 for(const s of bos){let b={yok:true};try{const n=await tahmin(s);if(!sig())return;if(n.length>1){b={...await yol(n),noktalar:n,tahmin:true};if(!sig())return;yeni=true}}catch(e){console.warn('[Harita/tahmin]',e?.message||e);b={yok:true,ag:true}}if(!sig())return;bilgiler.set(s.id,b);ciz(s);panelSatir();vurgula()}
 if(ilk&&yeni&&!secili&&!duzen&&!okulKipi)hepsiniGoster();
 panel()
}

/* ── yan bölüm ── */
const ogrenci=id=>rows('veliler').filter(v=>String(v.servisId||'')===String(id)).length;
function ozet(s){const b=bilgiler.get(s.id)||{};if(pasif(s))return'Pasif';if(b.bekler||!Object.keys(b).length)return'Yol aranıyor…';if(b.yok)return b.ag?'Bağlantı kurulamadı':'Güzergâh çizilmemiş';return `${sayi(b.km)} km${b.dk?`, ${b.dk} dk`:''}`}
const rozet=b=>b?.tahmin?'<span class="ka-map-etiket">Tahminî</span>':b?.duz?'<span class="ka-map-etiket">Kuş uçuşu</span>':'';
function satir(s){const n=ogrenci(s.id);return `<button type="button" class="ka-map-route-row${pasif(s)?' is-pasif':` ka-map-r${renkNo(s)}`}" data-map-servis="${esc(s.id)}"><span class="ka-map-route-icon" aria-hidden="true">${ikon('bus',18)}</span><span class="ka-map-row-main"><strong>${esc(serviceName(s))}</strong><small>${esc([s.guzergah&&fold(s.guzergah)!==fold(serviceName(s))?s.guzergah:'',n?`${n} öğrenci`:''].filter(Boolean).join(', ')||s.plaka||'')}</small></span><span class="ka-map-route-son"><b>${esc(ozet(s))}</b>${rozet(bilgiler.get(s.id))}</span></button>`}
function panelSatir(){if(!secili&&!duzen&&!okulKipi)kok?.querySelectorAll('[data-map-servis]').forEach(b=>{const s=servis(b.dataset.mapServis);if(s)b.outerHTML=satir(s)});else if(secili&&!duzen)panel()}
function listeHtml(){
 const l=aktifler(),p=services().filter(pasif),f=favorites(),km=l.reduce((t,s)=>t+(bilgiler.get(s.id)?.km||0),0);
 return `<div class="ka-map-panel__bas"><div><h3>Servis güzergâhları</h3><small>${l.length?`${l.length} servis${km?`, tek yön toplam ${sayi(km)} km`:''}`:'Kayıtlı servis yok'}</small></div><button type="button" class="ka-btn ka-btn--secondary ka-btn--sm" data-map-act="yeni">Mesafe ölç</button></div>
<div class="ka-map-list">${l.concat(p).map(satir).join('')||'<div class="ka-map-empty"><strong>Servis eklenince güzergâhı burada görünür.</strong><small>Servisleri Servis ve Yemek menüsündeki Servisler sayfasından ekleyin.</small></div>'}</div>
<details class="ka-map-favori"${f.length?' open':''}><summary>Kayıtlı yerler <span>${f.length}</span></summary>${f.length?f.map(x=>`<div class="ka-map-favorite-row"><button type="button" class="ka-map-row-main" data-map-fav="${esc(x.id)}"><strong>${esc(x.ad||'Yer')}</strong>${x.aciklama?`<small>${esc(x.aciklama)}</small>`:''}</button>${global.HaritaService?.favoriSilinebilirMi?.(x)?`<button type="button" class="ka-map-mini-action" data-map-favsil="${esc(x.id)}" aria-label="${esc(x.ad||'Yer')} kaydını sil">${ikon('x',16)}</button>`:''}</div>`).join(''):'<p>Aradığınız bir yeri yıldızla kaydedin, burada dursun.</p>'}</details>
${okulYetki()?`<button type="button" class="ka-map-okul" data-map-act="okul">${ikon('school',18)}<span>${ayarlar().konum?'Okulun yerini değiştir':'Okulun yerini işaretle'}</span></button>`:''}`
}
function yolTarifi(n){const k=p=>`${p.lat.toFixed(6)},${p.lng.toFixed(6)}`,ara=n.slice(1,-1).slice(0,9);return `https://www.google.com/maps/dir/?api=1&travelmode=driving&origin=${k(n[0])}&destination=${k(n[n.length-1])}${ara.length?`&waypoints=${encodeURIComponent(ara.map(k).join('|'))}`:''}`}
const kopukYazi=k=>`${k.map(i=>i+1).join(', ')}. durağa giden yol harita verisinde yok.`;
function ayrintiHtml(s){
 const b=bilgiler.get(s.id)||{},n=b.noktalar||[],tel=String(s.soforTelefon||'').replace(/[^\d+]/g,''),o=ogrenci(s.id);
 return `<button type="button" class="ka-map-geri" data-map-act="kapat">${ikon('chev',18)}<span>Bütün servisler</span></button>
<div class="ka-map-secili${pasif(s)?'':` ka-map-r${renkNo(s)}`}"><span class="ka-map-route-icon" aria-hidden="true">${ikon('bus',20)}</span><div><h3>${esc(serviceName(s))}</h3><small>${esc([fold(s.guzergah)!==fold(serviceName(s))?s.guzergah:'',s.plaka].filter(Boolean).join(', '))}</small></div></div>
<dl class="ka-map-bilgi"><div><dt>Yol</dt><dd>${b.km?`${sayi(b.km)} km`:'Çizilmemiş'}</dd></div><div><dt>Süre</dt><dd>${b.dk?`${b.dk} dk`:'Bilinmiyor'}</dd></div><div><dt>Öğrenci</dt><dd>${o}</dd></div></dl>
${b.tahmin?'<p class="ka-map-not">Bu yol, servis kaydındaki yer adlarından tahmin edildi. Durakları kontrol edip kaydedin.</p>':b.duz?'<p class="ka-map-not">Yol servisine ulaşılamadı; çizgi kuş uçuşudur.</p>':b.yok?`<p class="ka-map-not">${b.ag?'İnternet bağlantısı kurulamadığı için yol aranamadı.':s.guzergah?'Güzergâh yazısındaki yerler haritada bulunamadı. Durakları haritadan ekleyin.':'Servis kaydında güzergâh yazılı değil. Durakları haritadan ekleyin.'}</p>`:''}
${b.kopuk?.length&&!b.tahmin?`<p class="ka-map-not">${esc(kopukYazi(b.kopuk))} ${yazabilir()?'“Güzergâhı düzenle”ye dokunup o yolu elle çizebilirsiniz.':''}</p>`:''}
${n.length?`<ol class="ka-map-duraklar">${n.map(p=>`<li>${esc(p.ad)}</li>`).join('')}</ol>`:''}
<div class="ka-map-eylem">${yazabilir()&&!pasif(s)?`<button type="button" class="ka-btn" data-map-act="duzenle">${n.length?(b.tahmin?'Kontrol et ve kaydet':'Güzergâhı düzenle'):'Güzergâh çiz'}</button>`:''}${n.length>1?`<a class="ka-btn ka-btn--secondary" href="${esc(yolTarifi(n))}" target="_blank" rel="noopener">Yol tarifi aç</a>`:''}${tel?`<a class="ka-btn ka-btn--secondary" href="tel:${esc(tel)}">Şoförü ara</a>`:''}</div>`
}
/* İki durak arasındaki yol satırı: otomatik ya da elle çizilmiş */
function bacakHtml(p,i){const d=duzen,kopuk=d.kopuk?.includes(i)||d.kopuk?.includes(i-1);return `<li class="ka-map-bacak${kopuk&&!p.yolu?' is-kopuk':''}"><span>${p.yolu?'Yol elle çizildi':kopuk?'Haritada yol eksik':'Yol otomatik'}</span>${p.yolu?`<button type="button" data-map-otomatik="${i}">Otomatiğe dön</button><button type="button" data-map-elle="${i}">Çizime devam et</button>`:`<button type="button" data-map-elle="${i}">Yolu elle çiz</button>`}</li>`}
function duzenHtml(){
 const d=duzen,n=d.noktalar;
 return `<div class="ka-map-panel__bas"><div><h3>${d.id?esc(serviceName(servis(d.id))):'Mesafe ölç'}</h3><small>Haritaya dokunarak durak ekleyin, sürükleyerek yerini değiştirin.</small></div></div>
${yazabilir()?`<label class="ka-field"><span class="ka-field__label">Kaydedilecek servis</span><select id="mapServiceSelect"><option value="">Seçilmedi, yalnız ölç</option>${aktifler().map(s=>`<option value="${esc(s.id)}"${s.id===d.id?' selected':''}>${esc(serviceName(s))}</option>`).join('')}</select></label>`:''}
${n.length?`<ol class="ka-map-duzliste">${n.map((p,i)=>`${i?bacakHtml(p,i):''}<li><b>${i+1}</b><input value="${esc(p.ad)}" data-map-ad="${i}" aria-label="${i+1}. durağın adı" maxlength="60"><span><button type="button" data-map-yukari="${i}" aria-label="Yukarı al"${i?'':' disabled'}>${ikon('chevu',16)}</button><button type="button" data-map-asagi="${i}" aria-label="Aşağı al"${i<n.length-1?'':' disabled'}>${ikon('chevd',16)}</button><button type="button" data-map-cikar="${i}" aria-label="Durağı sil">${ikon('x',16)}</button></span></li>`).join('')}</ol>`:'<p class="ka-map-not">Henüz durak yok. İlk durağı haritada işaretleyin ya da yer arayıp ekleyin.</p>'}
<div class="ka-map-eylem">${okulYeri&&!n.some(p=>uzak(p,okulYeri)<200)?'<button type="button" class="ka-btn ka-btn--secondary ka-btn--sm" data-map-act="okulekle">Okulu son durak yap</button>':''}<button type="button" class="ka-btn ka-btn--secondary ka-btn--sm" data-map-act="konumekle">Bulunduğum yeri ekle</button>${n.length?'<button type="button" class="ka-btn ka-btn--secondary ka-btn--sm" data-map-act="temizle">Durakları temizle</button>':''}</div>`
}
function seritHtml(){
 if(okulKipi)return `<div class="ka-map-serit__yazi"><strong>Okulun yeri</strong><span>${okulKipi.p?'Yerini sürükleyerek düzeltebilirsiniz.':'Haritada okulun olduğu yere dokunun.'}</span></div><div><button type="button" class="ka-btn ka-btn--secondary ka-btn--sm" data-map-act="okulvazgec">Vazgeç</button><button type="button" class="ka-btn ka-btn--sm" data-map-act="okulkaydet"${okulKipi.p?'':' disabled'}>Kaydet</button></div>`;
 if(!duzen)return'';const d=duzen,kay=yazabilir();
 if(d.ciz)return `<div class="ka-map-serit__yazi"><strong>${d.ciz} ile ${d.ciz+1}. durak arası</strong><span>Yolun üstüne sırayla dokunun. Yalnız haritada olmayan kısmı çizmeniz yeter.</span></div><div><button type="button" class="ka-btn ka-btn--secondary ka-btn--sm" data-map-act="gerial"${d.gecmis.length?'':' disabled'}>Geri al</button><button type="button" class="ka-btn ka-btn--sm" data-map-act="cizbitti">Çizim bitti</button></div>`;
 return `<div class="ka-map-serit__yazi"><strong>${d.hesap?'Hesaplanıyor…':d.noktalar.length>1?`${sayi(d.km)} km${d.duz?' (kuş uçuşu)':d.dk?`, ${d.dk} dk`:''}`:'Durak ekleyin'}</strong><span>${d.noktalar.length} durak</span></div><div><button type="button" class="ka-btn ka-btn--secondary ka-btn--sm" data-map-act="gerial"${d.gecmis.length?'':' disabled'}>Geri al</button><button type="button" class="ka-btn ka-btn--secondary ka-btn--sm" data-map-act="vazgec">${kay&&d.id?'Vazgeç':'Kapat'}</button>${kay&&d.id?`<button type="button" class="ka-btn ka-btn--sm" data-map-act="kaydet" data-ka-permission="tools.map" data-ka-write="tools.map"${d.hesap||d.noktalar.length<2?' disabled':''}>Kaydet</button>`:''}</div>`
}
function serit(){const e=bul('[data-map-serit]');if(!e)return;const h=seritHtml();e.hidden=!h;e.innerHTML=h;bul('.ka-map-canvas-wrap')?.classList.toggle('is-duzen',!!(duzen||okulKipi))}
function panel(){const p=bul('[data-map-panel]');if(!p)return;const s=secili&&servis(secili);p.innerHTML=duzen?duzenHtml():s?ayrintiHtml(s):listeHtml();serit()}
function haritayaGel(){const c=bul('.ka-map-canvas-wrap');if(!c)return;const r=c.getBoundingClientRect();if(r.top<0||r.top>global.innerHeight*.45)c.scrollIntoView({block:'center',behavior:global.matchMedia?.('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})}
function sec(id){secili=id;yerIsaret?.remove();vurgula();panel();if(id){const b=bilgiler.get(id);if(b?.cizgi)sigdir(b.cizgi.flat());haritayaGel()}else hepsiniGoster()}

/* ── güzergâh düzenleme ── */
function duzenAc(id){
 const s=id&&servis(id),b=s&&bilgiler.get(s.id);okulKipi=null;
 duzen={id:s?.id||'',noktalar:JSON.parse(JSON.stringify(b?.noktalar||[])),kopuk:b?.kopuk||[],ciz:0,gecmis:[],isaretler:[],hat:null,alt:null,km:b?.km||0,dk:b?.dk||0,duz:!!b?.duz,hesap:false,no:0};
 if(s)sil(s.id);vurgula();duzCiz();yolGuncelle();panel();if(b?.cizgi)sigdir(b.cizgi.flat());haritayaGel()
}
function duzCiz(){const d=duzen;d.isaretler.forEach(m=>m.remove());const s=d.id&&servis(d.id),r='ka-map-r'+(s?renkNo(s):1);
 d.isaretler=d.noktalar.map((p,i)=>{const m=isaret(p,String(i+1),r+' is-durak is-tasinir',{draggable:true,zIndexOffset:600}).addTo(map).bindTooltip(esc(p.ad),{direction:'top',offset:[0,-12],className:'ka-map-ipucu'});m.on('dragstart',()=>gecmisEkle()).on('dragend',()=>{const k=m.getLatLng();Object.assign(d.noktalar[i],{lat:k.lat,lng:k.lng});yolGuncelle();serit()});return m});
 if(d.ciz)d.noktalar[d.ciz]?.yolu?.forEach(p=>{const m=isaret(p,'',r+' is-iz is-tasinir',{draggable:true,zIndexOffset:650}).addTo(map);m.on('dragstart',()=>gecmisEkle()).on('dragend',()=>{const k=m.getLatLng();p.lat=k.lat;p.lng=k.lng;yolGuncelle()});d.isaretler.push(m)})}
const gecmisEkle=()=>{duzen.gecmis.push(JSON.stringify(duzen.noktalar));if(duzen.gecmis.length>40)duzen.gecmis.shift()};
/* Her değişiklikte tek yol sorulur; geç gelen eski yanıt yenisinin üstüne yazamaz. */
async function yolGuncelle(){
 const d=duzen,no=++d.no,temiz=()=>{d.hat?.remove();d.alt?.remove();d.hat=d.alt=null};
 if(d.noktalar.length<2){temiz();Object.assign(d,{km:0,dk:0,duz:false,kopuk:[],hesap:false});serit();return}
 d.hesap=true;serit();await new Promise(r=>setTimeout(r,250));if(duzen!==d||d.no!==no)return;
 const y=await yol(d.noktalar,d.id);if(duzen!==d||d.no!==no||!map)return;temiz();
 const s=d.id&&servis(d.id),r='ka-map-r'+(s?renkNo(s):1);d.alt=L.polyline(y.cizgi,{className:'ka-map-altcizgi',weight:11,interactive:false}).addTo(map);d.hat=L.polyline(y.cizgi,{className:`ka-map-cizgi ${r}${y.duz?' is-kesik':''}`,weight:6,interactive:false}).addTo(map);
 const eski=String(d.kopuk);Object.assign(d,{km:y.km,dk:y.dk,duz:!!y.duz,kopuk:y.kopuk||[],hesap:false});if(eski!==String(d.kopuk)&&!document.activeElement?.closest?.('[data-map-panel] input'))panel();else serit()
}
function degistir(f){gecmisEkle();f(duzen.noktalar);duzCiz();panel();yolGuncelle()}
/* Son durak okulsa yeni durak okuldan sonraya değil, yolu en az uzatan yere girer; elle çizilmiş yolun üstüne düşerse çizim ikiye bölünür. */
function durakYeri(n,p){
 if(n.length<2||!okulYeri||uzak(n[n.length-1],okulYeri)>400)return{i:n.length};
 let en=null;for(let i=1;i<n.length;i++){const l=[n[i-1],...(n[i].yolu||[]),n[i]];for(let k=0;k<l.length-1;k++){const m=uzak(l[k],p)+uzak(p,l[k+1])-uzak(l[k],l[k+1]);if(!en||m<en.m)en={i,k,m}}}
 return en
}
function durakEkle(lat,lng,ad=''){
 const p={lat:Number(lat),lng:Number(lng)};let y;
 degistir(n=>{y=durakYeri(n,p);p.ad=String(ad||`Durak ${n.length+1}`).slice(0,60);const s=n[y.i];if(s?.yolu){p.yolu=s.yolu.slice(0,y.k);s.yolu=s.yolu.slice(y.k)}n.splice(y.i,0,p)});
 if(y.i<duzen.noktalar.length-1)bildir(`${y.i+1}. durak olarak araya eklendi.`)
}
/* Elle çizim: i. durağa gelen yol. Yol uydu görüntüsünde görüldüğü için uyduya geçilir. */
function elleCiz(i){const d=duzen,p=d.noktalar[i];if(!i||!p)return;if(!p.yolu){gecmisEkle();p.yolu=[]}d.ciz=i;if(katmanAd!=='uydu')katmanSec('uydu');sigdir([d.noktalar[i-1],...p.yolu,p].map(k=>[k.lat,k.lng]));duzCiz();panel();yolGuncelle();haritayaGel()}
function izEkle(k){gecmisEkle();duzen.noktalar[duzen.ciz].yolu.push({lat:k.lat,lng:k.lng});duzCiz();yolGuncelle()}
function cizBitti(){const d=duzen,p=d.noktalar[d.ciz];d.ciz=0;duzCiz();panel();yolGuncelle()}
/* Sırası değişen durağın çevresindeki elle çizimler artık başka durakları bağlar; otomatiğe döner. */
const cizimSil=(n,...l)=>l.forEach(i=>{if(n[i])delete n[i].yolu});
function duzenBitir(){const d=duzen;if(!d)return;d.no++;d.isaretler.forEach(m=>m.remove());d.hat?.remove();d.alt?.remove();duzen=null;const s=d.id&&servis(d.id);if(s)ciz(s);secili=s?s.id:'';vurgula();panel()}
async function saveRoute(){
 const d=duzen;if(!d?.id||d.noktalar.length<2||d.hesap)return;const id=d.id,n=d.noktalar.map((p,i)=>({lat:p.lat,lng:p.lng,ad:p.ad.trim()||`Durak ${i+1}`,...(i&&p.yolu?{yolu:p.yolu.map(k=>({lat:Number(k.lat.toFixed(6)),lng:Number(k.lng.toFixed(6))}))}:{})})),km=Number(d.km.toFixed(2));
 try{requireRoute();await global.DeviceData.update('servisler',global.COL.servisler,id,{guzergahMesafe:km,guzergahKoordinatlar:n});
  const y=await yol(n,id);bilgiler.set(id,{...y,noktalar:n});if(duzen===d)duzenBitir();imza=imzaAl();bildir(`${serviceName(servis(id))} güzergâhı kaydedildi: ${sayi(km)} km${d.duz?' (kuş uçuşu)':''}`)}
 catch(e){hata(e,'Güzergâh kaydedilemedi. Bağlantınızı kontrol edip yeniden deneyin.')}
}

/* ── okulun yeri ── */
function okulKoy(k){okulKipi.m?.remove();okulKipi.p={lat:k.lat,lng:k.lng};okulKipi.m=isaret(okulKipi.p,ikon('school',18),'is-okul is-tasinir',{draggable:true,zIndexOffset:700}).addTo(map).on('dragend',e=>{const p=e.target.getLatLng();okulKipi.p={lat:p.lat,lng:p.lng}});serit()}
function okulAc(){secili='';okulKipi={p:null};okulIsaret?.remove();vurgula();panel();if(okulYeri){okulKoy(okulYeri);map.setView([okulYeri.lat,okulYeri.lng],15)}serit();haritayaGel()}
function okulKapat(){okulKipi?.m?.remove();okulKipi=null;okulCiz();panel()}
async function okulKaydet(){const p=okulKipi?.p;if(!p)return;const konum={lat:Number(p.lat.toFixed(6)),lng:Number(p.lng.toFixed(6))};try{await global.DeviceData.set('okulBilgileri',global.COL.okulBilgileri,ayarlar().id||'ayarlar',{konum},{merge:true});okulYeri={...konum,kesin:true};okulKapat();bildir('Okulun yeri kaydedildi.');yukle(false)}catch(e){hata(e,'Okulun yeri kaydedilemedi.')}}

/* ── arama, konum, kayıtlı yerler ── */
function sonucGoster(h){const b=document.getElementById('mapSearchResults');if(b){b.hidden=!h;b.innerHTML=h||''}}
async function search(q){
 const no=++aramaNo;sonucGoster('<p>Aranıyor…</p>');
 try{const l=await yerSor(q,6);if(no!==aramaNo)return;sonuclar=(Array.isArray(l)?l:[]).map(r=>{const p=String(r.display_name||'').split(',').map(x=>x.trim());return{ad:p[0],alt:p.slice(1).filter(x=>!/Bölgesi$|^Türkiye$|^\d+$/.test(x)).slice(0,3).join(', '),lat:Number(r.lat),lng:Number(r.lon)}});
  sonucGoster(sonuclar.length?sonuclar.map((r,i)=>`<div class="ka-map-search-row"><button type="button" class="ka-map-row-main" data-map-sonuc="${i}"><strong>${esc(r.ad)}</strong><small>${esc(r.alt)}</small></button><button type="button" class="ka-map-mini-action" data-map-yildiz="${i}" aria-label="${esc(r.ad)} yerini kaydet" title="Bu yeri kaydet">${ikon('star',17)}</button></div>`).join(''):'<p>Bu adla bir yer bulunamadı. İl ya da ilçe adını ekleyip yeniden arayın.</p>')}
 catch(e){if(no===aramaNo)sonucGoster('<p>Arama yapılamadı. İnternet bağlantınızı kontrol edin.</p>')}
}
function yereGit(p){if(!map)return;if(duzen?.ciz){map.setView([p.lat,p.lng],15);return}if(duzen){durakEkle(p.lat,p.lng,p.ad);map.setView([p.lat,p.lng],Math.max(map.getZoom(),14));return}if(okulKipi){okulKoy(p);map.setView([p.lat,p.lng],16);return}yerIsaret?.remove();yerIsaret=isaret(p,ikon('map',17),'is-yer',{zIndexOffset:400}).addTo(map).bindTooltip(esc(p.ad||''),{permanent:true,direction:'top',offset:[0,-12],className:'ka-map-ipucu'});map.setView([p.lat,p.lng],14);haritayaGel()}
function konumAl(){return new Promise((ok,no)=>{if(!navigator.geolocation)return no(new Error('Bu cihaz konum özelliğini desteklemiyor.'));bildir('Konum alınıyor…');navigator.geolocation.getCurrentPosition(p=>ok({lat:p.coords.latitude,lng:p.coords.longitude,m:p.coords.accuracy}),e=>no(new Error({1:'Konum izni verilmedi. Cihaz ayarlarından izin verebilirsiniz.',2:'Konum alınamadı.',3:'Konum zamanında alınamadı, yeniden deneyin.'}[e.code]||'Konum alınamadı.')),{enableHighAccuracy:true,timeout:12000,maximumAge:30000})})}
async function goLocation(ekle){try{const p=await konumAl();if(!map)return;konumKatman?.remove();konumKatman=L.layerGroup([L.circle([p.lat,p.lng],{radius:Math.max(10,p.m),className:'ka-map-konum-alan',interactive:false}),isaret(p,'','is-ben',{interactive:false})]).addTo(map);if(ekle&&duzen)durakEkle(p.lat,p.lng,'Bulunduğum yer');map.setView([p.lat,p.lng],Math.max(map.getZoom(),15))}catch(e){bildir(e.message)}}
async function saveFavorite(r){try{requireEdit();if(favorites().some(f=>uzak({lat:Number(f.lat),lng:Number(f.lng)},r)<30)){bildir(`${r.ad} zaten kayıtlı.`);return}await global.HaritaService.favoriEkle({ad:r.ad,aciklama:r.alt||'',lat:r.lat,lng:r.lng});bildir(`${r.ad} kayıtlı yerlere eklendi.`);if(!duzen)panel()}catch(e){hata(e,'Yer kaydedilemedi.')}}
async function favoriSil(id){const f=favorites().find(x=>String(x.id)===id);if(!f||!global.confirm(`${f.ad||'Bu yer'} kayıtlı yerlerden silinsin mi?`))return;try{await global.HaritaService.favoriSil(f.id,f);panel()}catch(e){hata(e,'Kayıt silinemedi.')}}

/* ── olaylar ── */
const EYLEM={hepsi(){if(duzen){sigdir(duzen.noktalar.map(p=>[p.lat,p.lng]));return}secili='';vurgula();panel();hepsiniGoster()},konum(){goLocation()},yeni(){duzenAc('')},kapat(){sec('')},duzenle(){duzenAc(secili)},okul(){okulAc()},okulvazgec(){okulKapat()},okulkaydet(){okulKaydet()},
 okulekle(){durakEkle(okulYeri.lat,okulYeri.lng,'Okul')},konumekle(){goLocation(true)},temizle(){degistir(n=>{n.length=0})},kaydet(){saveRoute()},cizbitti(){cizBitti()},
 gerial(){const g=duzen.gecmis.pop();if(!g)return;duzen.noktalar=JSON.parse(g);if(duzen.ciz&&!duzen.noktalar[duzen.ciz]?.yolu)duzen.ciz=0;duzCiz();panel();yolGuncelle()},
 vazgec(){if(duzen.gecmis.length&&duzen.id&&!global.confirm('Kaydetmediğiniz değişiklikler silinsin mi?'))return;duzenBitir()}};
function tikla(e){
 const b=e.target.closest('button');if(!b){if(!e.target.closest('.ka-map-ara'))sonucGoster('');return}const d=b.dataset;
 if(!map&&!('mapFavsil' in d)){bildir('Harita henüz açılmadı.');return}
 if(d.mapLayer){katmanSec(d.mapLayer);yaz('katman',katmanAd)}
 else if(d.mapServis)sec(d.mapServis);
 else if(d.mapSonuc){yereGit(sonuclar[d.mapSonuc]);sonucGoster('')}
 else if(d.mapYildiz)saveFavorite(sonuclar[d.mapYildiz]);
 else if(d.mapFav){const f=favorites().find(x=>String(x.id)===d.mapFav);if(gecerli(f))yereGit({lat:Number(f.lat),lng:Number(f.lng),ad:f.ad})}
 else if(d.mapFavsil)favoriSil(d.mapFavsil);
 else if(duzen&&d.mapYukari){const i=Number(d.mapYukari);degistir(n=>{n.splice(i-1,2,n[i],n[i-1]);cizimSil(n,0,i-1,i,i+1)})}
 else if(duzen&&d.mapAsagi){const i=Number(d.mapAsagi);degistir(n=>{n.splice(i,2,n[i+1],n[i]);cizimSil(n,0,i,i+1,i+2)})}
 else if(duzen&&d.mapCikar){const i=Number(d.mapCikar);degistir(n=>{n.splice(i,1);cizimSil(n,0,i)})}
 else if(duzen&&d.mapElle)elleCiz(Number(d.mapElle));
 else if(duzen&&d.mapOtomatik)degistir(n=>cizimSil(n,Number(d.mapOtomatik)));
 else EYLEM[d.mapAct]?.()
}
function bind(){
 const a=bul('.ka-map-page');a.addEventListener('click',tikla);
 a.addEventListener('input',e=>{const t=e.target;if(t.id==='mapSearchInput'){clearTimeout(aramaSaat);const q=t.value.trim();if(q.length<3){aramaNo++;sonucGoster('');return}aramaSaat=setTimeout(()=>search(q),650)}else if(duzen&&t.dataset.mapAd){const p=duzen.noktalar[t.dataset.mapAd];if(p){p.ad=t.value;duzen.isaretler[t.dataset.mapAd]?.setTooltipContent(esc(p.ad))}}});
 a.addEventListener('keydown',e=>{if(e.target.id!=='mapSearchInput')return;if(e.key==='Enter'){e.preventDefault();clearTimeout(aramaSaat);const q=e.target.value.trim();if(q.length>1)search(q)}else if(e.key==='Escape')sonucGoster('')});
 a.addEventListener('change',e=>{if(e.target.id==='mapServiceSelect'&&duzen){const eski=duzen.id&&servis(duzen.id);duzen.id=e.target.value;if(eski)ciz(eski);if(duzen.id)sil(duzen.id);vurgula();duzCiz();panel();yolGuncelle()}})
}
async function mount(root){
 if(!root)return false;unmount();kok=root;root.innerHTML=shell();bind();panel();
 try{await Promise.all([ensureLibs(),bellekAc()]);if(kok!==root||!root.isConnected)return false;initMap();yukle(true).catch(e=>console.warn('[Harita]',e));return true}
 catch(e){console.warn('[Harita/Leaflet]',e?.message||e);const c=root.querySelector('#toolsLeafletMap');if(c&&kok===root)c.innerHTML='<div class="ka-map-load-error"><strong>Harita açılamadı</strong><span>İnternet bağlantınızı kontrol edip sayfayı yeniden açın.</span></div>';return false}
}
/* Kayıtlar başka cihazda ya da sayfada değişince yalnız değişen veri için yeniden çizilir; düzenleme sürerken dokunulmaz. */
function refresh(){if(!kok)return;map?.invalidateSize();if(duzen||okulKipi)return;if(map&&imza!==imzaAl())yukle(!cizimler.size).catch(()=>{});else if(document.activeElement?.closest?.('[data-map-panel]')==null)panel()}
function unmount(){oturum++;clearTimeout(aramaSaat);aramaNo++;if(duzen)duzen.no++;if(map){try{map.remove()}catch(_){}map=null}cizimler=new Map();bilgiler=new Map();katman=konumKatman=yerIsaret=okulIsaret=okulYeri=null;duzen=okulKipi=null;secili='';imza='';sonuclar=[];kok=null}
global.HaritaUI={mount,unmount,refresh,saveRoute,loadService:sec};
global.HaritaCekirdek={yakin,cizilenler,durakYeri,coz,yerAdlari,uzak,yolTarifi,duraklar};
})(window);
