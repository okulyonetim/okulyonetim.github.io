/* ====================================================================
   FIREBASE YAPILANDIRMASI
   Bu bilgileri Firebase Console > Proje Ayarları > Genel sekmesinden,
   "Web uygulaması" eklediğinizde size verilen değerlerle doldurun.
   ==================================================================== */
const firebaseConfig = {
  apiKey: "AIzaSyDJUE-Guw0JD04xXMHPnQURtLXG91H9pCI",
  authDomain: "okul-6e302.firebaseapp.com",
  projectId: "okul-6e302",
  storageBucket: "okul-6e302.firebasestorage.app",
  messagingSenderId: "738103486583",
  appId: "1:738103486583:web:da91129b1a08f2463efe72"
};
const VAPID_KEY = "BATuvupnzSActFxWlfg12dtT-hYMIkND9S_lfA1B-FYHIwJ0aya0HHJ4fRRfifZ5PlKETpRLnnugzOz5zjgi3u4";

const COL = {
  ogretmenler:'oy_ogretmenler', dersProgrami:'oy_dersProgrami', hatirlaticilar:'oy_hatirlaticilar', gorevler:'oy_gorevler', evrak:'oy_evrakTakibi', notlar:'oy_notlar', cihazlar:'oy_cihazTokenleri',
  sosyalKulupler:'oy_sosyalKulupler', belirliGunler:'oy_belirliGunler', zumre:'oy_zumre', sok:'oy_sok', bepPlani:'oy_bepPlani', bepDosyalari:'oy_bepDosyalari', tymmOlcekleri:'oy_tymmOlcekleri', sinavAnalizleri:'oy_sinavAnalizleri', rehberlik:'oy_rehberlik', maarifRapor:'oy_maarifRapor', digerEvrak:'oy_digerEvrak',
  nobetYerleri:'oy_nobetYerleri', nobetAtamalari:'oy_nobetAtamalari', nobetciAmirleri:'oy_nobetciAmirleri', resmiTatiller:'oy_resmiTatiller', periyodikIsler:'oy_periyodikIsler', dersSaatleri:'oy_dersSaatleri',
  depolamaAyarlari:'oy_depolamaAyarlari', hatirlatmaAyarlari:'oy_hatirlatmaAyarlari', siniflar:'oy_siniflar', veliler:'oy_veliler', servisler:'oy_servisler', periyodikSablon:'oy_periyodikSablon',
  sinavlar:'oy_sinavlar', denemeSinavlari:'oy_denemeSinavlari', okulBilgileri:'oy_okulBilgileri', dersListesi:'oy_dersListesi', bransListesi:'oy_bransListesi', servisOturma:'oy_servisOturma', sinifOturma:'oy_sinifOturma', katPlanlari:'oy_katPlanlari', nobetRotasyon:'oy_nobetRotasyon',
  dokumanlar:'oy_dokumanlar', yoklama:'oy_yoklama', haritaFavoriler:'oy_haritaFavoriler', personel:'oy_personel', odevTakip:'oy_odevTakip', notCizelgesi:'oy_notCizelgesi', dilekceler:'oy_dilekceler', veliGorusmeleri:'oy_veliGorusmeleri',
  personelIzinler:'oy_personelIzinler', ogretmenIzinleri:'oy_ogretmenIzinleri', haberler:'oy_haberler', haberKaynaklari:'oy_haberKaynaklari', kullanicilar:'oy_kullanicilar', roller:'oy_roller', ozelMenu:'oy_ozelMenu', navDuzeni:'oy_navDuzeni',
  konusmalar:'oy_konusmalar', mesajlar:'oy_mesajlar', duyurular:'oy_duyurular', anketler:'oy_anketler', kullaniciIstatistikleri:'oy_kullaniciIstatistikleri', akademikTakvim:'oy_akademikTakvim', kontrolListeleri:'oy_kontrolListeleri',
  kontrolListeTamamlama:'oy_kontrolListeTamamlama', denemeSonuclari:'oy_denemeSonuclari', testSonuclari:'oy_testSonuclari', yillikPlanBasliklari:'oy_yillikPlanBasliklari', yillikPlanTanimlari:'oy_yillikPlanTanimlari',
  ogretmenYillikPlanSecimleri:'oy_ogretmenYillikPlanSecimleri', devamsizlikCizelgesi:'oy_devamsizlikCizelgesi', yillikPlanNotlari:'oy_yillikPlanNotlari',
  ogretmenListeSablon:'oy_ogretmenListeSablon', ogretmenListeKayit:'oy_ogretmenListeKayit', toplantiCizelgesi:'oy_toplantiCizelgesi', idariBilgiler:'oy_idariBilgiler', yemekMenuleri:'oy_yemekMenuleri', kurulKomisyonlar:'oy_kurulKomisyonlar', tutanaklar:'oy_tutanaklar', dilekceKayitlari:'oy_dilekceKayitlari', kullaniciTercihleri:'oy_kullaniciTercihleri', optikSablonlar:'oy_optikSablonlar'
};
window.firebaseConfig = firebaseConfig;
window.VAPID_KEY = VAPID_KEY;
window.COL = COL;
let db = null, auth = null, messaging = null, storage = null, firebaseHazir = false;
window.db = null; window.auth = null; window.messaging = null; window.storage = null; window.firebaseHazir = false;
function yapilandirmaEksikMi(){ return firebaseConfig.apiKey === "BURAYA_API_KEY"; }
/* Dosya depolama: Firebase Storage yerine Supabase Storage. Yükleme/okuma/silme yalnız Firebase girişi doğrulayan
   "dosya" Edge Function'ı üzerinden yapılır (gizli anahtar uygulamada yoktur). Firebase Storage API'sinin kullanılan
   kısmı (ref/child/put/getDownloadURL/delete) aynı imzayla sunulur, çağıran modüller değişmez. */
const DOSYA_SERVISI = 'https://ljmjtliprcsbwpfbqwsr.supabase.co/functions/v1/quick-endpoint';
function dosyaDeposuHazirla(){
  async function cagri(islem, yol){
    const kullanici = window.auth && window.auth.currentUser;
    if(!kullanici || typeof kullanici.getIdToken !== 'function') throw new Error('Dosya işlemi için internet bağlantılı oturum gerekir.');
    const yanit = await fetch(DOSYA_SERVISI, { method:'POST', headers:{ 'Content-Type':'application/json', Authorization:'Bearer ' + await kullanici.getIdToken() }, body:JSON.stringify({ islem, yol }) });
    const veri = await yanit.json().catch(() => ({}));
    if(!yanit.ok) throw new Error(veri.hata === 'yetkisiz' ? 'Dosya işlemi için yetkiniz yok.' : (veri.hata || 'Dosya servisi yanıt vermedi.'));
    return veri;
  }
  function ref(yol){
    const temiz = String(yol || '').replace(/^\/+/, '');
    const r = {
      fullPath: temiz, name: temiz.split('/').pop(),
      child: alt => ref(temiz ? temiz + '/' + String(alt).replace(/^\/+/, '') : String(alt)),
      put(dosya, meta){
        const boyut = Math.max(1, Number(dosya && dosya.size) || 1), dinleyici = {};
        const gorev = { snapshot:{ ref:r, bytesTransferred:0, totalBytes:boyut } };
        const bitti = (async () => {
          const { url } = await cagri('yukle', temiz);
          await new Promise((tamam, hata) => {
            const xhr = new XMLHttpRequest();
            xhr.open('PUT', url); xhr.setRequestHeader('x-upsert', 'true');
            xhr.upload.onprogress = e => { gorev.snapshot = { ref:r, bytesTransferred:e.loaded, totalBytes:e.total || boyut }; if(dinleyici.sonraki) dinleyici.sonraki(gorev.snapshot); };
            xhr.onload = () => (xhr.status >= 200 && xhr.status < 300) ? tamam() : hata(new Error('Dosya yüklenemedi (' + xhr.status + ').'));
            xhr.onerror = () => hata(new Error('Dosya yüklenemedi. Bağlantıyı kontrol edin.'));
            const form = new FormData(); form.append('cacheControl', '3600'); form.append('', dosya);
            xhr.send(form);
          });
          gorev.snapshot = { ref:r, bytesTransferred:boyut, totalBytes:boyut };
          window.KorukDosyalar?.sakla?.(temiz, dosya);
          return gorev.snapshot;
        })();
        gorev.then = (a, b) => bitti.then(a, b);
        gorev.catch = a => bitti.catch(a);
        gorev.on = (olay, sonraki, hata, tamam) => { dinleyici.sonraki = sonraki; bitti.then(() => { if(sonraki) sonraki(gorev.snapshot); if(tamam) tamam(); }, e => { if(hata) hata(e); }); return () => {}; };
        return gorev;
      },
      /* Ağ yoksa cihazdaki kopyanın adresi (js/core/cevrimdisi.js) döner; {ag:true} yalnız sunucu adresini ister. */
      async getDownloadURL({ ag=false } = {}){ try{ return (await cagri('oku', temiz)).url; }catch(e){ const yerel = ag ? '' : await window.KorukDosyalar?.yerelAdres?.(temiz); if(yerel) return yerel; throw e; } },
      async delete(){ await cagri('sil', temiz); window.KorukDosyalar?.sil?.(temiz); },
      async getMetadata(){ return { customMetadata:{} }; },
      async updateMetadata(m){ return m; }
    };
    return r;
  }
  return { ref:yol => ref(yol) };
}
function firebaseStorageHazirla(){
  if(storage) return storage;
  storage = dosyaDeposuHazirla(); window.storage = storage; return storage;
}
window.firebaseStorageHazirla = firebaseStorageHazirla;

/* Supabase Storage kalıcı yol çözücü: Firestore'daki eski/geçici imzalı URL'lere bağımlı kalma. */
(function kurSupabaseDosyaUrlCozucu(){
  const cache=new Map(),inFlight=new Map(),TTL=4*60*1000;
  async function url(path,fallback){
    const key=String(path||'').replace(/^\/+/, '');
    if(!key)return fallback||'';
    const hit=cache.get(key);if(hit&&hit.expires>Date.now())return hit.url;
    if(inFlight.has(key))return inFlight.get(key);
    const task=(async()=>{
      if(navigator.onLine===false){const yerel=await window.KorukDosyalar?.yerelAdres?.(key);if(yerel)return yerel}
      const current=window.auth?.currentUser;
      if(!current||typeof current.getIdToken!=='function')throw new Error('Dosya bağlantısı için oturum gerekli.');
      const store=window.storage||window.firebaseStorageHazirla?.();
      if(!store)throw new Error('Supabase dosya servisi hazır değil.');
      const fresh=await store.ref(key).getDownloadURL();
      if(!/^(https?:\/\/|blob:)/i.test(String(fresh||'')))throw new Error('Dosya bağlantısı geçersiz.');
      if(!/^blob:/.test(fresh))cache.set(key,{url:fresh,expires:Date.now()+TTL});
      return fresh;
    })().finally(()=>inFlight.delete(key));
    inFlight.set(key,task);
    try{return await task}catch(error){if(fallback)return fallback;throw error}
  }
  window.SupabaseDosyaUrlService={url,refresh:schedule,clear:path=>path?cache.delete(String(path)):cache.clear()};
  let queued=false;
  function scan(){
    queued=false;
    document.querySelectorAll('img[data-supabase-path]').forEach(img=>{
      const path=img.dataset.supabasePath||'';
      if(!path||img.dataset.supabaseResolved===path)return;
      img.dataset.supabaseResolved=path;
      /* Eski imzalı URL'yi başarılı çözüm gibi işaretleme: oturum henüz hazır değilse
         auth-state değişiminde Supabase'den yeniden istenebilmesi için hata boş dönmeli. */
      url(path,'').then(fresh=>{
        if(img.isConnected&&img.dataset.supabasePath===path&&fresh){
          img.src=fresh;
          img.dataset.supabaseResolved=path;
        }else{
          img.dataset.supabaseResolved='';
        }
      }).catch(()=>{
        if(img.dataset.supabasePath===path)img.dataset.supabaseResolved='';
      });
    });
  }
  function schedule(){if(queued)return;queued=true;requestAnimationFrame(scan)}
  if(typeof MutationObserver!=='undefined'){
    new MutationObserver(schedule).observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:['data-supabase-path']});
    document.addEventListener('DOMContentLoaded',scan,{once:true});
    window.addEventListener('koruk:firebase-ready',schedule);
    schedule();
  }
})();
function baglantiUyarisiGoster(mesaj){
  const uyari = document.getElementById('configWarning');
  if(uyari){ uyari.classList.remove('ka-hidden'); uyari.classList.add('active'); const govde = uyari.querySelector('.ka-card__body p'); if(govde && mesaj) govde.textContent = mesaj; }
}
async function yerelAuthUidBul(){
  if(typeof indexedDB==='undefined')return '';
  return new Promise(resolve=>{ let settled=false,request; const finish=value=>{if(settled)return;settled=true;resolve(value||'')}; try{
    request=indexedDB.open('koruk-local-first-v1',1); request.onerror=()=>finish(''); request.onupgradeneeded=()=>{}; request.onsuccess=()=>{ const dbLocal=request.result; if(!dbLocal.objectStoreNames.contains('kv')){finish('');return} try{
      const tx=dbLocal.transaction('kv','readonly'),store=tx.objectStore('kv'),cursor=store.openCursor(); let newest=null; cursor.onerror=()=>finish(''); cursor.onsuccess=()=>{ const c=cursor.result; if(!c){finish(newest?.uid||'');return} const key=String(c.key||''),m=key.match(/^u:([^:]+):meta:authSession$/),value=c.value; if(m&&value?.user?.uid===m[1]&&(!newest||Number(value.cachedAt||0)>Number(newest.cachedAt||0)))newest={uid:m[1],cachedAt:Number(value.cachedAt||0)}; c.continue(); };
    }catch(_){finish('')} }; }catch(_){finish('')} });
}
function yerelAuthFallbackHazirla(){
  if(auth)return auth; const listeners=new Set(); let currentUser=null;
  auth={currentUser:null,onAuthStateChanged(callback){ if(typeof callback!=='function')return()=>{}; listeners.add(callback); yerelAuthUidBul().then(uid=>{ if(!uid){callback(null);return} currentUser={uid,offline:true}; auth.currentUser=currentUser; callback(currentUser); }).catch(()=>callback(null)); return()=>listeners.delete(callback); },signOut(){ currentUser=null; auth.currentUser=null; listeners.forEach(fn=>{try{fn(null)}catch(_){}}); return Promise.resolve(); }};
  window.auth=auth; window.firebaseHazir=true; firebaseHazir=true; window.dispatchEvent(new CustomEvent('koruk:firebase-ready')); return auth;
}
function firebaseyiBaslat(){
  if(yapilandirmaEksikMi()){baglantiUyarisiGoster();return false}
  try{
    if(typeof firebase==='undefined')throw new Error('firebase is not defined');
    if(!firebase.apps.length) firebase.initializeApp(firebaseConfig); db=firebase.firestore(); db.settings({experimentalAutoDetectLongPolling:true,merge:true}); auth=firebase.auth(); auth.onAuthStateChanged(()=>window.SupabaseDosyaUrlService?.refresh?.()); storage=dosyaDeposuHazirla(); firebaseHazir=true;
    window.db=db; window.auth=auth; window.storage=storage; window.firebaseHazir=true;
    db.enablePersistence({synchronizeTabs:true}).catch(err=>{if(err.code==='failed-precondition')console.warn('Offline destek: birden fazla sekme açık, sadece ilk sekmede etkin.');else if(err.code==='unimplemented')console.warn('Offline destek: bu tarayıcı desteklemiyor.');else console.warn('Offline destek etkinleştirilemedi:',err)});
    try{if(firebase.messaging.isSupported()) messaging=firebase.messaging(); window.messaging=messaging}catch(e){console.warn('Bu tarayıcı push bildirimlerini desteklemiyor.',e)}
    window.dispatchEvent(new CustomEvent('koruk:firebase-ready')); return true;
  }catch(e){ console.error(e); const hataMetni=String(e?.message||e||''); const hataKodu=String(e?.code||''); const sdkYuklemeSorunu=/firebase is not defined|firebase\.(?:firestore|auth|messaging) is not a function|firebase\.(?:firestore|auth|messaging) is undefined|failed to fetch|networkerror|network request failed|load failed|script error|err_internet_disconnected|err_name_not_resolved|auth\/network-request-failed|network-request-failed|net::err_/i.test(hataMetni+' '+hataKodu); if(typeof navigator==='undefined'||navigator.onLine===false||sdkYuklemeSorunu){yerelAuthFallbackHazirla();return true} const agSorunuMu=/firebase is not defined/i.test(hataMetni); baglantiUyarisiGoster(agSorunuMu?'Sunucu bağlantı dosyaları (Firebase) yüklenemedi. İnternet bağlantınızı, güvenlik duvarı/reklam engelleyici ayarlarınızı kontrol edip sayfayı yenileyin.':'Firebase başlatılamadı. Yapılandırma ve bağlantı bilgileri kontrol edilmelidir.'); return false }
}
(function appNavigationBehaviorFeatureLoad(){if(document.querySelector('script[data-app-navigation-behavior]'))return;const script=document.createElement('script');script.src='js/core/app-navigation-behavior.js?v=949';script.async=false;script.dataset.appNavigationBehavior='';document.head.appendChild(script)})();
(function teacherDeleteLifecycleFeatureLoad(){if(document.querySelector('script[data-teacher-delete-lifecycle]'))return;const script=document.createElement('script');script.src='js/core/teacher-delete-lifecycle.js?v=934';script.async=false;script.dataset.teacherDeleteLifecycle='';document.head.appendChild(script)})();
(function loginSecurityFeatureLoad(){if(document.querySelector('script[data-login-security-feature]'))return;const script=document.createElement('script');script.src='js/core/login-security.js?v=890';script.async=false;script.dataset.loginSecurityFeature='';document.head.appendChild(script)})();
(function dutyReportLivePlacesFeatureLoad(){if(document.querySelector('script[data-duty-report-live-places]'))return;const script=document.createElement('script');script.src='js/core/duty-report-live-places.js?v=913';script.async=false;script.dataset.dutyReportLivePlaces='';document.head.appendChild(script)})();
(function dutyHolidayModeSourceFeatureLoad(){if(document.querySelector('script[data-duty-holiday-mode-source]'))return;const script=document.createElement('script');script.src='js/core/duty-holiday-mode-source.js?v=930';script.async=false;script.dataset.dutyHolidayModeSource='';document.head.appendChild(script)})();
(function transportHolidayModeBridgeFeatureLoad(){if(document.querySelector('script[data-transport-holiday-mode-bridge]'))return;const script=document.createElement('script');script.src='js/core/transport-holiday-mode-bridge.js?v=931';script.async=false;script.dataset.transportHolidayModeBridge='';document.head.appendChild(script)})();
(function scheduleDataIntegrityFeatureLoad(){if(document.querySelector('script[data-schedule-data-integrity]'))return;const script=document.createElement('script');script.src='js/core/schedule-data-integrity.js?v=917';script.async=false;script.dataset.scheduleDataIntegrity='';document.head.appendChild(script)})();
(function scheduleReportRedesignFeatureLoad(){if(document.querySelector('script[data-schedule-report-redesign]'))return;const script=document.createElement('script');script.src='js/core/schedule-report-redesign.js?v=944';script.async=false;script.dataset.scheduleReportRedesign='';document.head.appendChild(script)})();
(function scheduleReportColumnZebraFeatureLoad(){if(document.querySelector('script[data-schedule-report-column-zebra]'))return;const script=document.createElement('script');script.src='js/core/schedule-report-column-zebra.js?v=941';script.async=false;script.dataset.scheduleReportColumnZebra='';document.head.appendChild(script)})();
(function dashboardAnnouncementMediaFeatureLoad(){if(document.querySelector('script[data-dashboard-announcement-media]'))return;const script=document.createElement('script');script.src='js/core/dashboard-announcement-media.js?v=922';script.async=false;script.dataset.dashboardAnnouncementMedia='';document.head.appendChild(script)})();
(function studentExamResultDetailsFeatureLoad(){if(document.querySelector('script[data-student-exam-result-details]'))return;const script=document.createElement('script');script.src='js/core/student-exam-result-details.js?v=925';script.async=false;script.dataset.studentExamResultDetails='';document.head.appendChild(script)})();
(function adminPasswordResetFeatureLoad(){if(document.querySelector('script[data-admin-password-reset]'))return;const script=document.createElement('script');script.src='js/core/admin-password-reset.js?v=949';script.async=false;script.dataset.adminPasswordReset='';document.head.appendChild(script)})();
(function teacherReminderAcademicYearFeatureLoad(){if(document.querySelector('script[data-teacher-reminder-academic-year]'))return;const script=document.createElement('script');script.src='js/core/teacher-reminder-academic-year.js?v=953';script.async=false;script.dataset.teacherReminderAcademicYear='';document.head.appendChild(script)})();
/* report-customizer.js artık app-loader.js bağımlılık zincirinde yükleniyor (report-engine.js öncesinde).
   firebase-init.js'den dinamik enjeksiyon kaldırıldı — race condition önleme. */

/* Firestore read guard: local-first açılış; tekrar eden tam pull'lar 5 dk bastırılır. Cihazlar arası anlık eşitleme core.js'teki değişim işaretindedir (koruk:app-ready ile başlar). */
(function installFirestoreReadGuard(){
  const TTL=5*60*1000,KEY='ka:firestore-read-sync:v2:',CRITICAL_TYPES=['ogretmenler','siniflar','veliler'];let installed=false;
  const uid=()=>String(window.AKTIF_KULLANICI?.uid||window.AppStore?.get?.('session.user')?.uid||'');
  const stampKey=()=>KEY+uid();
  const getStamp=()=>{try{return Number(localStorage.getItem(stampKey())||0)}catch(_){return 0}};
  const setStamp=()=>{try{localStorage.setItem(stampKey(),String(Date.now()))}catch(_) {}};
  const fresh=()=>{const t=getStamp();return !!t&&(Date.now()-t<TTL)};
  const criticalCacheReady=async()=>{const u=uid();if(!u||!window.KorukLocalFirst?.cached)return false;for(const type of CRITICAL_TYPES){const marker=await window.KorukLocalFirst.cached(u,type,'__ka_missing__');if(marker==='__ka_missing__')return false}return true};
  function registerCoreTypes(){
    if(!window.COL||!window.SyncEngine)return;
    const pairs={ogretmenler:COL.ogretmenler,dersProgrami:COL.dersProgrami,siniflar:COL.siniflar,veliler:COL.veliler,servisler:COL.servisler,nobetAtamalari:COL.nobetAtamalari,nobetYerleri:COL.nobetYerleri,sinavlar:COL.sinavlar,denemeSinavlari:COL.denemeSinavlari,duyurular:COL.duyurular,haberler:COL.haberler,gorevler:COL.gorevler,hatirlaticilar:COL.hatirlaticilar,ogretmenIzinleri:COL.ogretmenIzinleri,notlar:COL.notlar,yemekMenuleri:COL.yemekMenuleri,odevTakip:COL.odevTakip,notCizelgesi:COL.notCizelgesi,katPlanlari:COL.katPlanlari};
    Object.entries(pairs).forEach(([type,col])=>{if(col)window.SyncEngine.register(type,col)});
  }
  function install(){
    if(installed||!window.SyncEngine||!window.AppBootstrap||!window.AppStore||!window.KorukLocalFirst)return;installed=true;
    const originalSchedule=window.SyncEngine.schedule;
    if(typeof originalSchedule==='function')window.SyncEngine.schedule=async function readGuardedSchedule(ms=1200,options={}){if(fresh()&&await criticalCacheReady())return;return originalSchedule(ms,options)};
    const originalStart=window.AppBootstrap.start;
    if(typeof originalStart==='function')window.AppBootstrap.start=async function readOptimizedBootstrap(){
      if(!uid()||!fresh()||!(await criticalCacheReady())){const result=await originalStart();if(result)setTimeout(async()=>{if(window.AppStore?.get?.('ui.lastSyncAt')&&await criticalCacheReady())setStamp()},1500);return result}
      registerCoreTypes();
      const types=Array.isArray(window.AppBootstrap.CORE_TYPES)?window.AppBootstrap.CORE_TYPES:[];
      try{
        window.AppStore.set('session.user',window.AKTIF_KULLANICI);window.AppStore.set('session.role',window.AKTIF_ROL||null);
        await window.SyncEngine.localHydrate(types);window.AppStore.set('session.ready',true);window.AppStore.set('meta.hydrated',true);
        window.dispatchEvent(new CustomEvent('koruk:app-ready',{detail:{source:'device-cache'}}));
        window.AppStore.set('meta.booted',true);return true;
      }catch(error){console.warn('[FirestoreReadGuard] local bootstrap failed, using normal bootstrap:',error?.message||error);return originalStart()}
    };
  }
  const wait=()=>{if(window.SyncEngine&&window.AppBootstrap&&window.AppStore&&window.KorukLocalFirst)install();else setTimeout(wait,50)};wait();
})();

/* Okuma-ağırlıklı kullanım: IndexedDB birincil okuma kaynağı, Firestore yalnız senkronizasyon. */
(function readOptimizedSyncFeatureLoad(){
  if(document.querySelector('script[data-read-optimized-sync]'))return;
  const script=document.createElement('script');
  script.src='js/core/read-optimized-sync.js?v=1114';
  script.async=false;
  script.dataset.readOptimizedSync='';
  document.head.appendChild(script);
})();
