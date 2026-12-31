/* Koruk Asistan — Read Optimized Sync compatibility facade
 *
 * Local-first mimaride IndexedDB ilk açılış kaynağıdır; ancak yeni cihaz/tarayıcı
 * veya boş yerel önbellekte Firestore'dan ilk veri çekiminin mutlaka yapılmasını sağlar.
 * Remote-sync kararlarının sahibi core.js'tir (cihazlar arası anlık eşitleme de oradaki değişim işaretidir).
 * Bu dosya ikinci bir sync motoru oluşturmaz.
 */
(function(global){
'use strict';
if(global.__KA_READ_OPTIMIZED_SYNC__)return;
global.__KA_READ_OPTIMIZED_SYNC__=true;

/* Merkezi rol/yetki kataloğunu uygulama bootstrap zincirine al.
   PermissionService app-loader tarafından oluşturulsa bile bridge hazır olana
   kadar bekler; böylece ikinci bir runtime yetki sistemi oluşmaz. */
(function bootstrapRolePermissionCatalog(){
  const scripts=[
    'js/core/role-permission-catalog.js?v=2',
    'js/core/role-permission-bridge.js?v=10'
  ];
  const load=(src)=>new Promise((resolve,reject)=>{
    if([...document.scripts].some(s=>s.src.includes(src.split('?')[0])))return resolve();
    const s=document.createElement('script');
    s.src=src;
    s.async=false;
    s.onload=resolve;
    s.onerror=()=>reject(new Error(`Yetki bootstrap dosyası yüklenemedi: ${src}`));
    document.head.appendChild(s);
  });
  load(scripts[0]).then(()=>load(scripts[1])).catch(e=>console.warn('[RolePermissionBootstrap]',e?.message||e));
})();

const CRITICAL_TYPES=[
  'okulBilgileri','ogretmenler','dersProgrami','dersSaatleri','siniflar','ogrenciler','veliler','servisler',
  'nobetAtamalari','nobetYerleri','servisOturma','sinavlar','denemeSinavlari',
  'ogretmenIzinleri','notlar','yemekMenuleri'
];

const EXTRA_TYPES=[
  'sosyalKulupler','belirliGunler','zumre','sok','bepPlani','rehberlik','maarifRapor',
  'digerEvrak','nobetRotasyon','dokumanlar','yoklama','haritaFavoriler','personel',
  'dilekceler','personelIzinler','haberKaynaklari','kullanicilar','roller','ozelMenu',
  'navDuzeni','konusmalar','mesajlar','anketler','kullaniciIstatistikleri',
  'akademikTakvim','kontrolListeleri','kontrolListeTamamlama','denemeSonuclari',
  'testSonuclari','yillikPlanBasliklari','yillikPlanTanimlari',
  'ogretmenYillikPlanSecimleri','devamsizlikCizelgesi','yillikPlanNotlari',
  'ogretmenListeSablon','ogretmenListeKayit','toplantiCizelgesi','idariBilgiler','veliGorusmeleri','kurulKomisyonlar','tutanaklar','dilekceKayitlari',
  'evrak','bepDosyalari','tymmOlcekleri','sinavAnalizleri','nobetciAmirleri','resmiTatiller','periyodikIsler','periyodikSablon',
  'depolamaAyarlari','hatirlatmaAyarlari','dersListesi','bransListesi','sinifOturma','katPlanlari','kullaniciTercihleri','optikSablonlar'
];

function status(){
  const ttl=Number(global.SyncEngine?.remoteTTL||24*60*60*1000);
  return Promise.resolve({
    localFirst:true,
    realtime:global.SyncEngine?.signalState?.()==='acik',
    signal:global.SyncEngine?.signalState?.()||'kapali',
    remoteTTL:ttl,
    periodicSyncMs:null,
    policyOwner:'core.js',
    lastRemotePullAt:Number(global.AppStore?.get?.('meta.lastRemoteSyncAt')||0)
  });
}

function registeredNames(){
  return (global.SyncEngine?.definitions?.()||[]).map(x=>x?.type).filter(Boolean);
}

/* Core bootstrap devre dışı kalmış olsa bile temiz tarayıcıda kritik okul
   verileri mutlaka register edilmelidir. Böylece yalnızca EXTRA_TYPES değil,
   öğretmen/sınıf/öğrenci/veli/servis gibi ana veriler de Firestore'dan çekilebilir. */
function registerCollections(){
  if(!global.COL||!global.SyncEngine?.register)return;
  const existing=new Set(registeredNames());
  for(const type of [...CRITICAL_TYPES,...EXTRA_TYPES]){
    if(existing.has(type))continue;
    const collection=global.COL[type];
    if(!collection)continue;
    global.SyncEngine.register(type,collection);
  }
}

/* Cihazda hiç bulunmayan tipler. Koleksiyonu olmayan ya da bu hesaba kapalı tip eksik sayılmaz; sayılsaydı hiç tamamlanmaz ve her açılışta her şey yeniden istenirdi. */
async function missingTypes(){
  const u=global.KorukLocalFirst?.uid?.();
  if(!u||!global.KorukLocalFirst?.cached)return[];
  const out=[];
  for(const type of registeredNames()){
    if(global.SyncEngine.wanted?.(type)===false)continue;
    const marker=await global.KorukLocalFirst.cached(u,type,'__ka_missing__');
    if(marker==='__ka_missing__')out.push(type);
  }
  return out;
}

/* Modüllerin kendi süzgeciyle açtığı listeler de (öğretmenin göreceği dökümanlar, kullanıcının konuşmaları) sayfası hiç açılmadan cihaza iner. */
function registerPersonal(){
  const u=global.KorukLocalFirst?.uid?.(),E=global.SyncEngine,col=global.COL||{},admin=(global.AKTIF_KULLANICI||{}).admin===true;
  if(!u||!E?.register)return;
  const var_=new Set(registeredNames());
  if(!admin&&col.dokumanlar){
    if(!var_.has('dokumanlarAcik'))E.register('dokumanlarAcik',col.dokumanlar,{query:q=>q.where('gorunurluk','==','herkes')});
    if(!var_.has('dokumanlarBenim'))E.register('dokumanlarBenim',col.dokumanlar,{query:q=>q.where('olusturanUid','==',u)});
  }
  for(const k of global.AppStore?.data?.('konusmalar')||[]){
    const t=`mesajlar:${k?.id}`;
    if(k?.id&&col.mesajlar&&(k.katilimciUidler||[]).includes(u)&&!var_.has(t))E.register(t,col.mesajlar,{query:q=>q.where('konusmaId','==',k.id)});
  }
}

let initialRunning=null;
function initialRemoteSync(){
  return initialRunning||(initialRunning=runInitialSync().finally(()=>{initialRunning=null}));
}
async function runInitialSync(){
  if(!global.SyncEngine?.sync||!global.KorukLocalFirst)return false;
  const u=global.KorukLocalFirst.uid?.();
  if(!u)return false;
  registerCollections();
  /* Cihazdaki kopya belleğe alınır; güncelleme değişim işaretiyle ve süre dolunca artımlı gelir. Sunucudan yalnız eksik tipler istenir. */
  await global.SyncEngine.localLoad?.(registeredNames());
  registerPersonal();
  await global.SyncEngine.localLoad?.(registeredNames());
  if(!navigator.onLine)return false;
  const missing=await missingTypes();
  if(!missing.length)return false;
  await global.SyncEngine.sync(missing,{force:true});
  registerPersonal();
  const kisisel=(await missingTypes()).filter(t=>/^(mesajlar:|dokumanlar[AB])/.test(t));
  if(kisisel.length)await global.SyncEngine.sync(kisisel,{force:true});
  return true;
}

async function waitAndSync(){
  for(let i=0;i<240;i++){
    if(global.SyncEngine&&global.AppStore&&global.KorukLocalFirst&&global.COL&&global.AKTIF_KULLANICI?.uid){
      await initialRemoteSync();
      return;
    }
    await new Promise(resolve=>setTimeout(resolve,250));
  }
}

function boot(){
  waitAndSync().catch(e=>console.warn('[ReadOptimizedSync]',e?.message||e));
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
global.addEventListener('koruk:app-ready',()=>{initialRemoteSync().catch(e=>console.warn('[ReadOptimizedSync]',e?.message||e))});
global.addEventListener('online',()=>{initialRemoteSync().catch(e=>console.warn('[ReadOptimizedSync]',e?.message||e))},{passive:true});
global.addEventListener('koruk:store-change',event=>{if(event.detail?.path==='session.user'&&event.detail?.value?.uid)initialRemoteSync().catch(e=>console.warn('[ReadOptimizedSync]',e?.message||e))},{passive:true});

global.KorukReadOptimized={
  remoteTTL:Number(global.SyncEngine?.remoteTTL||24*60*60*1000),
  periodicSyncMs:null,
  periodicTypes:[],
  forceSync:async function(types){
    registerCollections();
    if(types?.length)return global.SyncEngine?.sync?.(types,{force:true,manual:true});
    return global.SyncEngine?.sync?.(registeredNames(),{force:true,manual:true});
  },
  status,
  initialRemoteSync
};
})(window);