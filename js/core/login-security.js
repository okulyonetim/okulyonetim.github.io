/* Okul Yönetim — profil güvenliği + local-first giriş konumları
 * Konum kaydı mevcut kullanıcı istatistik belgesinde tutulur.
 * Veri akışı: DeviceData -> IndexedDB/AppStore -> SyncEngine -> Firestore.
 */
(function(global){
'use strict';
if(global.LoginSecurityFeature)return;

const STATS_TYPE='kullaniciIstatistikleri';
const LEAFLET_JS='https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
const LEAFLET_CSS='https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
let locationAttempted=false,locationSaving=false,locationSaved=false,leafletPromise=null,loginMap=null,locationLayer=null,loginMarkers=new Map(),lastMapSignature='',mapFitted=false,observer=null;
/* Konum bölümünün süzgeci: yalnız kişilerin son girişi ya da bütün girişler; platform */
const KONUM={hepsi:false,platform:'',cok:false};
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const user=()=>global.AKTIF_KULLANICI||global.AppStore?.get?.('session.user')||null;
const isAdmin=()=>user()?.admin===true;
const validCoordinate=(lat,lng)=>Number.isFinite(Number(lat))&&Number.isFinite(Number(lng))&&Number(lat)>=-90&&Number(lat)<=90&&Number(lng)>=-180&&Number(lng)<=180;

function platform(){
  try{
    if(global.Capacitor?.isNativePlatform?.()){
      const p=global.Capacitor.getPlatform?.();
      return p==='ios'?'ios':'android';
    }
  }catch(_){}
  return 'web';
}
function platformLabel(value){const p=String(value||'web').toLowerCase();if(p.includes('android'))return'Android Uygulaması';if(p.includes('ios')||p.includes('iphone')||p.includes('ipad'))return'iOS Uygulaması';return'Web';}
function dateFrom(value){
  if(!value)return null;
  try{
    if(typeof value.toDate==='function')return value.toDate();
    if(Number.isFinite(Number(value.seconds)))return new Date(Number(value.seconds)*1000);
    if(Number.isFinite(Number(value._seconds)))return new Date(Number(value._seconds)*1000);
    const d=new Date(value);return Number.isNaN(d.getTime())?null:d;
  }catch(_){return null}
}
function dateText(value){const d=dateFrom(value);return d?d.toLocaleString('tr-TR',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'}):'—';}
function displayNameForUid(uid,fallback=''){
  const users=global.AppStore?.data?.('kullanicilar')||[],u=users.find(x=>String(x.uid||x.id||'')===String(uid||''));
  return u?.adSoyad||u?.ad||u?.displayName||u?.kullaniciAdi||fallback||'Kullanıcı';
}

async function prepareStats(all=false){
  const u=user();if(!u?.uid||!global.IstatistikService?.prepare||!global.DeviceData||!global.COL?.kullaniciIstatistikleri)return false;
  return global.IstatistikService.prepare(all&&u.admin===true);
}
async function saveLocation(lat,lng){
  if(locationSaved||locationSaving||!validCoordinate(lat,lng))return false;
  locationSaving=true;
  try{
    const u=user();if(!u?.uid)return false;
    await new Promise(resolve=>setTimeout(resolve,180));
    await prepareStats(false);
    const current=global.DeviceData.get(STATS_TYPE,u.uid)||{id:u.uid,uid:u.uid,ad:u.ad||u.adSoyad||u.kullaniciAdi||'Kullanıcı'};
    const record={lat:Number(lat),lng:Number(lng),platform:platform(),timestamp:new Date().toISOString()};
    const history=[...(Array.isArray(current.girisKayitlari)?current.girisKayitlari:[]),record];
    await global.DeviceData.set(STATS_TYPE,global.COL.kullaniciIstatistikleri,u.uid,{uid:u.uid,ad:current.ad||u.ad||u.adSoyad||u.kullaniciAdi||'Kullanıcı',girisKayitlari:history,sonGirisKonumu:record,guncellenmeTarihi:new Date().toISOString()},{merge:true});
    locationSaved=true;
    return true;
  }catch(e){console.warn('[Giriş konumu]',e?.message||e);return false}finally{locationSaving=false}
}
function recordLoginLocation(){
  if(!user()?.uid||locationAttempted||locationSaved)return;
  locationAttempted=true;
  const known=global.sonKonum;
  if(validCoordinate(known?.lat,known?.lng)){void saveLocation(known.lat,known.lng);return;}
  if(!navigator.geolocation)return;
  navigator.geolocation.getCurrentPosition(pos=>{
    const lat=Number(pos.coords?.latitude),lng=Number(pos.coords?.longitude);
    if(!validCoordinate(lat,lng))return;
    global.sonKonum={lat,lng};void saveLocation(lat,lng);
  },err=>console.warn('[Giriş konumu]',err?.message||'Konum izni alınamadı.'),{enableHighAccuracy:false,timeout:8000,maximumAge:60000});
}
const KonumGirisService={__localFirst:true,kaydet:recordLoginLocation,prepare:prepareStats,kayitlar(){return flattenLoginRecords()}};
global.KonumGirisService=KonumGirisService;

function passwordErrorMessage(error){
  const code=String(error?.code||error?.message||'');
  if(code.includes('wrong-password')||code.includes('invalid-credential'))return'Mevcut şifreniz hatalı.';
  if(code.includes('weak-password'))return'Yeni şifre en az 6 karakter olmalıdır.';
  if(code.includes('too-many-requests'))return'Çok fazla deneme yapıldı. Lütfen bir süre sonra tekrar deneyin.';
  if(code.includes('network-request-failed'))return'Şifre değişikliği için internet bağlantısı gerekiyor.';
  if(code.includes('oturum-yok'))return'Oturum bulunamadı. Lütfen yeniden giriş yapın.';
  return'Şifre değiştirilemedi. Lütfen bilgileri kontrol edip tekrar deneyin.';
}
function closePasswordModal(){document.querySelector('[data-profile-password-modal]')?.remove()}
function openPasswordModal(){
  closePasswordModal();
  const ov=document.createElement('div');ov.className='ka-modal-backdrop';ov.dataset.profilePasswordModal='';
  ov.innerHTML=`<form class="ka-modal" data-password-form><div class="ka-modal__header"><div><strong>Şifre Değiştir</strong><div class="ka-muted">Mevcut şifrenizi doğrulayarak yeni şifrenizi oluşturun.</div></div><button class="ka-icon-button" type="button" data-password-close aria-label="Kapat">×</button></div><div class="ka-modal__body ka-stack"><label class="ka-field"><span class="ka-field__label">Mevcut Şifre</span><input type="password" autocomplete="current-password" data-password-current required></label><label class="ka-field"><span class="ka-field__label">Yeni Şifre</span><input type="password" autocomplete="new-password" minlength="6" data-password-new required></label><label class="ka-field"><span class="ka-field__label">Yeni Şifre Tekrar</span><input type="password" autocomplete="new-password" minlength="6" data-password-repeat required></label><p class="ka-muted" data-password-message hidden></p></div><div class="ka-modal__footer"><button class="ka-btn ka-btn--secondary" type="button" data-password-close>Vazgeç</button><button class="ka-btn" type="submit" data-password-save>Şifreyi Güncelle</button></div></form>`;
  document.body.appendChild(ov);
  ov.querySelectorAll('[data-password-close]').forEach(b=>b.addEventListener('click',closePasswordModal));
  ov.addEventListener('click',e=>{if(e.target===ov)closePasswordModal()});
  ov.querySelector('[data-password-form]')?.addEventListener('submit',async e=>{
    e.preventDefault();
    const current=ov.querySelector('[data-password-current]')?.value||'',next=ov.querySelector('[data-password-new]')?.value||'',repeat=ov.querySelector('[data-password-repeat]')?.value||'',msg=ov.querySelector('[data-password-message]'),btn=ov.querySelector('[data-password-save]');
    const show=text=>{if(msg){msg.hidden=false;msg.textContent=text}};
    if(!navigator.onLine)return show('Şifre değişikliği için internet bağlantısı gerekiyor.');
    if(!current||!next||!repeat)return show('Tüm şifre alanlarını doldurun.');
    if(next.length<6)return show('Yeni şifre en az 6 karakter olmalıdır.');
    if(next!==repeat)return show('Yeni şifreler birbiriyle eşleşmiyor.');
    if(current===next)return show('Yeni şifre mevcut şifreden farklı olmalıdır.');
    if(typeof global.kendiSifremiDegistir!=='function')return show('Şifre değiştirme servisi hazır değil.');
    if(btn){btn.disabled=true;btn.textContent='Güncelleniyor…'}if(msg)msg.hidden=true;
    try{await global.kendiSifremiDegistir(current,next);closePasswordModal();global.toast?.('Şifreniz başarıyla değiştirildi.');}
    catch(err){show(passwordErrorMessage(err));if(btn){btn.disabled=false;btn.textContent='Şifreyi Güncelle'}}
  });
  setTimeout(()=>ov.querySelector('[data-password-current]')?.focus(),30);
}
function enhanceProfile(){
  const page=document.querySelector('.ka-profile-page');if(!page||page.querySelector('[data-profile-password-card]'))return;
  const section=document.createElement('section');section.className='ka-profile-section';section.dataset.profilePasswordCard='';
  section.innerHTML=`<article class="ka-card"><div class="ka-card__body ka-row"><span class="ka-avatar" aria-hidden="true">🔐</span><div class="ka-grow"><strong>Hesap Güvenliği</strong><div class="ka-muted">Mevcut şifrenizi doğrulayarak giriş şifrenizi değiştirebilirsiniz.</div></div><button class="ka-btn ka-btn--secondary ka-btn--sm" type="button" data-profile-password-open>Şifre Değiştir</button></div></article>`;
  const logout=page.querySelector('[data-profile-logout]');if(logout)page.insertBefore(section,logout);else page.appendChild(section);
  section.querySelector('[data-profile-password-open]')?.addEventListener('click',openPasswordModal);
}

function flattenLoginRecords(){
  const stats=global.AppStore?.data?.(STATS_TYPE)||[],out=[];
  for(const s of stats){const uid=String(s.uid||s.id||''),fallback=s.ad||'';const history=Array.isArray(s.girisKayitlari)?s.girisKayitlari:[];for(const r of history){if(!validCoordinate(r?.lat,r?.lng))continue;out.push({...r,uid,displayName:displayNameForUid(uid,fallback)})}}
  return out.sort((a,b)=>(dateFrom(b.timestamp)?.getTime()||0)-(dateFrom(a.timestamp)?.getTime()||0));
}
function ensureLeafletCss(){
  if([...document.styleSheets].some(s=>String(s.href||'').includes('leaflet@1.9.4/dist/leaflet.css')))return Promise.resolve();
  return new Promise((resolve,reject)=>{const existing=[...document.querySelectorAll('link[rel="stylesheet"]')].find(x=>String(x.href||'').includes('leaflet@1.9.4/dist/leaflet.css'));if(existing){if(existing.sheet)return resolve();existing.addEventListener('load',resolve,{once:true});existing.addEventListener('error',reject,{once:true});return}const link=document.createElement('link');link.rel='stylesheet';link.href=LEAFLET_CSS;link.onload=resolve;link.onerror=()=>reject(new Error('Harita stili yüklenemedi.'));document.head.appendChild(link)});
}
function ensureLeaflet(){
  if(global.L)return ensureLeafletCss().then(()=>true);
  if(leafletPromise)return leafletPromise;
  leafletPromise=Promise.all([ensureLeafletCss(),new Promise((resolve,reject)=>{const existing=[...document.scripts].find(s=>String(s.src||'').includes('leaflet@1.9.4/dist/leaflet.js'));if(existing){existing.addEventListener('load',resolve,{once:true});existing.addEventListener('error',reject,{once:true});return}const script=document.createElement('script');script.src=LEAFLET_JS;script.async=true;script.onload=resolve;script.onerror=()=>reject(new Error('Harita kütüphanesi yüklenemedi.'));document.head.appendChild(script)})]).then(()=>!!global.L).catch(e=>{leafletPromise=null;throw e});
  return leafletPromise;
}
const platformKey=v=>{const p=platformLabel(v);return p.startsWith('Android')?'android':p.startsWith('iOS')?'ios':'web'};
const initialsOf=n=>String(n||'').trim().split(/\s+/).slice(0,2).map(x=>x[0]||'').join('').toLocaleUpperCase('tr')||'K';
const LIST_LIMIT=8,MAP_LIMIT=80;
function visibleRecords(){
  let l=flattenLoginRecords();
  if(KONUM.platform)l=l.filter(r=>platformKey(r.platform)===KONUM.platform);
  if(!KONUM.hepsi){const seen=new Set();l=l.filter(r=>!seen.has(r.uid)&&seen.add(r.uid))}
  return l;
}
/* Kayıt anahtarı: aynı kayıt yeniden geldiğinde işaretçisi yerinde kalır. */
const recordKey=r=>[r.uid,dateFrom(r.timestamp)?.getTime()||0,r.lat,r.lng].join('|');
function locationListHtml(records){
  if(!records.length)return`<div class="ka-empty">${KONUM.platform?'Bu platformdan konumlu giriş yok.':'Konum izni verilen giriş olduğunda burada ve haritada görünür.'}</div>`;
  const rows=KONUM.cok?records:records.slice(0,LIST_LIMIT);
  return rows.map(r=>`<button type="button" class="ka-ist-konum" data-login-location-focus="${esc(recordKey(r))}" data-platform="${platformKey(r.platform)}"><i aria-hidden="true">${esc(initialsOf(r.displayName))}</i><span><strong>${esc(r.displayName)}</strong><small>${esc(platformLabel(r.platform))}, ${esc(dateText(r.timestamp))}</small></span></button>`).join('')+(records.length>LIST_LIMIT?`<button type="button" class="ka-btn ka-btn--secondary" data-login-location-toggle>${KONUM.cok?'Daha az göster':`Tümünü göster (${records.length})`}</button>`:'');
}
function shellHtml(){
  const sec=(ad,k,deger,l)=>`<div class="ka-tabs" role="group" aria-label="${ad}">${l.map(([v,t])=>`<button type="button" class="ka-tab${deger===v?' active':''}" data-konum-${k}="${v}" aria-pressed="${deger===v}">${t}</button>`).join('')}</div>`;
  return `<div class="ka-ist-baslik"><h3>Giriş Konumları ve Platformlar</h3><span data-login-location-status></span></div><div class="ka-ist-arac">${sec('Gösterilen girişler','hepsi',KONUM.hepsi?'1':'',[['','Son girişler'],['1','Bütün girişler']])}${sec('Platform','platform',KONUM.platform,[['','Tümü'],['android','Android'],['ios','iOS'],['web','Web']])}</div><div class="ka-ist-harita__govde"><div class="ka-map-canvas-wrap"><div class="ka-map-canvas" data-login-location-map role="application" aria-label="Kullanıcı giriş konumları haritası"><div class="ka-map-loading">Harita hazırlanıyor…</div></div></div><div class="ka-ist-konumlar" data-login-location-list></div></div>`;
}
function dropMap(){if(loginMap){try{loginMap.remove()}catch(_){}}loginMap=null;locationLayer=null;loginMarkers=new Map();lastMapSignature='';mapFitted=false}
function updateLoginMarkers(records){
  const wanted=new Map(records.slice(0,MAP_LIMIT).map(r=>[recordKey(r),r]));
  for(const [k,m] of loginMarkers)if(!wanted.has(k)){locationLayer.removeLayer(m);loginMarkers.delete(k)}
  for(const [k,r] of wanted){
    if(loginMarkers.has(k))continue;
    const marker=global.L.marker([Number(r.lat),Number(r.lng)],{title:r.displayName,icon:global.L.divIcon({className:'ka-ist-igne',html:`<b data-platform="${platformKey(r.platform)}">${esc(initialsOf(r.displayName))}</b>`,iconSize:[38,38],iconAnchor:[19,19],popupAnchor:[0,-18]})}).addTo(locationLayer);
    marker.bindPopup(`<div class="ka-login-map-popup"><strong>${esc(r.displayName)}</strong><span>${esc(platformLabel(r.platform))}</span><span>${esc(dateText(r.timestamp))}</span></div>`);
    loginMarkers.set(k,marker);
  }
}
function fitMap(){const p=[...loginMarkers.values()].map(m=>m.getLatLng());if(!p.length)return;if(p.length===1)loginMap.setView(p[0],14,{animate:false});else loginMap.fitBounds(global.L.latLngBounds(p),{padding:[34,34],maxZoom:15,animate:false})}
async function drawLoginMap(section,records,{fit=false}={}){
  const el=section.querySelector('[data-login-location-map]');if(!el)return;
  const signature=records.slice(0,MAP_LIMIT).map(recordKey).join('~');
  if(loginMap&&loginMap.getContainer?.()===el&&signature===lastMapSignature&&!fit)return;
  try{
    await ensureLeaflet();if(!el.isConnected)return;
    if(!loginMap||loginMap.getContainer?.()!==el){
      dropMap();el.textContent='';
      loginMap=global.L.map(el,{zoomControl:true,scrollWheelZoom:false}).setView([39,35],5);
      global.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© OpenStreetMap',maxZoom:19}).addTo(loginMap);
      locationLayer=global.L.layerGroup().addTo(loginMap);
    }
    updateLoginMarkers(records);lastMapSignature=signature;
    /* Görünüm yalnız ilk kayıtlarda ve süzgeç değişince ayarlanır; eşitleme kullanıcının baktığı yeri değiştirmez. */
    if((!mapFitted||fit)&&loginMarkers.size){fitMap();mapFitted=true}
  }catch(e){console.warn('[Giriş konum haritası]',e?.message||e);if(!loginMap)el.innerHTML='<div class="ka-map-loading">Harita yüklenemedi. Konumlar listede duruyor; internet bağlantınızı kontrol edip sayfayı yeniden açın.</div>'}
}
function focusRecord(section,key){const m=loginMarkers.get(key);if(!m||!loginMap)return;if(global.innerWidth<900)section.querySelector('[data-login-location-map]')?.scrollIntoView({behavior:'smooth',block:'center'});loginMap.setView(m.getLatLng(),16,{animate:true});m.openPopup()}
function bindLocations(section){
  section.addEventListener('click',e=>{
    const f=e.target.closest('[data-login-location-focus]');if(f){focusRecord(section,f.dataset.loginLocationFocus);return}
    if(e.target.closest('[data-login-location-toggle]')){KONUM.cok=!KONUM.cok;updateLocations(section);return}
    const h=e.target.closest('[data-konum-hepsi]'),p=e.target.closest('[data-konum-platform]');if(!h&&!p)return;
    if(h)KONUM.hepsi=h.dataset.konumHepsi==='1';else KONUM.platform=p.dataset.konumPlatform;KONUM.cok=false;
    (h||p).parentElement.querySelectorAll('button').forEach(b=>{const on=b===(h||p);b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on))});
    updateLocations(section,{fit:true});
  });
}
/* Ayarlar → Kullanıcı istatistikleri çağırır. Bölüm bir kez kurulur; sonraki çağrılar yalnız değişen listeyi ve işaretçileri günceller. */
function updateLocations(section,opts={}){
  if(!section)return;if(!isAdmin())return;
  if(!section.firstElementChild){section.innerHTML=shellHtml();bindLocations(section)}
  const records=visibleRecords(),list=section.querySelector('[data-login-location-list]'),status=section.querySelector('[data-login-location-status]'),html=locationListHtml(records),durum=records.length?`${records.length} ${KONUM.hepsi?'giriş':'kişi'}${records.length>MAP_LIMIT?`, son ${MAP_LIMIT} kayıt haritada`:''}`:'';
  if(list&&list._ist!==html){list._ist=html;const y=list.scrollTop;list.innerHTML=html;list.scrollTop=y}
  if(status&&status.textContent!==durum)status.textContent=durum;
  void drawLoginMap(section,records,opts);
}
function enhance(){enhanceProfile()}
function bind(){
  if(observer)return;
  observer=new MutationObserver(()=>queueMicrotask(enhance));observer.observe(document.body,{childList:true,subtree:true});
  global.addEventListener('koruk:app-ready',()=>{recordLoginLocation();enhance()});
  global.addEventListener('koruk:auth-local-restored',()=>recordLoginLocation());
  if(global.AppStore?.subscribe){global.AppStore.subscribe('session.user',u=>{if(u?.uid)recordLoginLocation()},{immediate:true})}
  setTimeout(()=>{recordLoginLocation();enhance()},0);
  let checks=0;const authWatch=setInterval(()=>{checks++;if(user()?.uid){recordLoginLocation();clearInterval(authWatch)}else if(checks>=40)clearInterval(authWatch)},500);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bind,{once:true});else bind();
global.LoginSecurityFeature={openPasswordModal,recordLoginLocation,enhance,flattenLoginRecords,updateLocations};
})(window);
