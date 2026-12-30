const fs=require('fs');
const assert=require('assert');
const academic=fs.readFileSync('js/modules/academic.js','utf8');
const loader=fs.readFileSync('js/app-loader.js','utf8');
const core=fs.readFileSync('js/core/core.js','utf8');
const classicParity=fs.readFileSync('js/modules/classic-parity.js','utf8');
const build=fs.readFileSync('scripts/build-client-bundles.mjs','utf8');
const shell=fs.readFileSync('js/core/shell-ui.js','utf8');
const css=require('./helpers/design-css.js')();

assert(!academic.includes('data-academic-tab'),'Academic modülü iç sekme üretmemeli.');
assert(academic.includes("function openPage(page,title='')"),'AcademicModule doğrudan sayfa açma API sözleşmesi sağlamalı.');
for(const page of ['schedule','written','trial','results','plans','calendar'])assert(academic.includes(`'${page}'`),`Academic ayrı sayfa hedefi eksik: ${page}`);
assert(academic.includes('denemeSayacBaslat')&&academic.includes('denemeSayacDurdur')&&academic.includes('timerState'),'Deneme sınavı sayaç davranışı korunmalı.');
for(const token of ['ka-trial-page','ka-trial-summary','Toplam deneme','Aktif sayaç','trialSort','trialSchedule','trialCounterState','data-trial-open','ka-trial-card__live','ka-trial-modal-intro','ka-trial-class-picker','openTrialCounter','renderTrialCounter','kaTrialCounterOverlay','ka-trial-counter__ring','ka-trial-counter__schedule','ka-trial-counter__follow']) assert(academic.includes(token),`Deneme Sınavları görünür paritesi eksik: ${token}`);
for(const token of ['.ka-trial-page','.ka-trial-card','.ka-trial-summary','.ka-trial-modal','.ka-trial-counter','.ka-trial-counter__ring','.ka-trial-counter__row','.ka-trial-counter__follow']) assert(css.includes(token),`Deneme Sınavları merkezi CSS yüzeyi eksik: ${token}`);
assert(!fs.existsSync('js/modules/deneme-sinavlari-modern.js'),'Deneme Sınavları ayrı modern runtime dosyasına geri bölünmemeli.');
assert(!fs.existsSync('js/modules/deneme-sayac-modern-v4.js'),'Deneme sayacı ayrı modern runtime dosyasına geri bölünmemeli.');
for(const token of ['examDayDiff','ka-written-page','Geçmiş yazılılar','writtenGecti','ka-written-card','ka-written-yaprak','ka-written-modal-intro','ka-written-class-picker']) assert(academic.includes(token),`Yazılı Sınavlar görünür paritesi eksik: ${token}`);
assert(academic.includes("ready=false")&&academic.includes("if(!mounted||!ready)return")&&academic.includes("await prepareLocal();if(!mounted)return false;subscribe();ready=true;render();"),'Academic ilk boyamada önce local hydrate etmeli ve tek hazır render üretmeli.');
assert(!academic.includes('ka-written-hero')&&!academic.includes('ka-trial-hero'),'Yazılı/Deneme kendi ikinci hero başlığını üretmemeli; ortak Academic başlığı tek görsel owner olmalı.');
assert(!css.includes('.ka-written-hero')&&!css.includes('.ka-trial-hero'),'Emekli ikinci sınav hero tasarımları merkezi CSS içinde yama/ölü katman olarak kalmamalı.');
assert(!classicParity.includes('injectAcademicSummary')&&!classicParity.includes('data-classic-written-summary')&&!classicParity.includes('data-classic-trial-summary')&&!classicParity.includes('injectAcademicModalIntro'),'Classic parity Academic ekranına ikinci özet veya modal katmanı eklememeli.');
for(const token of ['function ownedAcademicHost()','if(!root.contains(host))host.remove()','const academicHost=ownedAcademicHost();if(!academicHost)return',"academicHost.querySelector('#academicContent')"])assert(academic.includes(token),`Academic tek DOM sahibi sözleşmesi eksik: ${token}`);
assert(academic.includes('data-academic-title')&&academic.includes('data-academic-description')&&academic.includes('applyAcademicMeta(title)'),'Academic ayrı sayfa başlığı ortak tek shell owner üzerinden yönetilmeli.');

// Yazılı sınav görünürlüğü: seçilen öğretmen kayıt alanıdır; oluşturan hesap sahipUid olarak kalır.
assert(academic.includes("ogretmenId:teacherLocked?linkedTeacherId:ov.querySelector('[data-w-teacher]').value"),'Yazılı formu adminin seçtiği öğretmeni, öğretmen hesabında ise bağlı öğretmeni ogretmenId alanına kaydetmeli.');
assert(academic.includes("linkedTeacherId=String(u.bagliOgretmenId||u.ogretmenId||'')")&&academic.includes('teacherLocked=!u.admin&&!!linkedTeacherId'),'Öğretmen hesabı yazılı formunda merkezi bağlı öğretmen kimliğini kullanmalı.');
assert(academic.includes("<select data-w-teacher ${teacherLocked?'disabled':''}"),'Öğretmen hesabı başka öğretmene yazılı atayamamalı; öğretmen alanı kendi adına kilitlenmeli.');
assert(academic.includes('sahipUid:u.uid'),'Yazılı kaydının oluşturan hesap sahipliği korunmalı.');
assert(academic.includes("tid=String(u.bagliOgretmenId||u.ogretmenId||'')")&&academic.includes("String(s?.ogretmenId||'')===tid"),'Adminin oluşturduğu yazılı atanmış öğretmen tarafından düzenlenebilmeli.');
assert(academic.includes('sinavSilinebilirMi(s)')&&academic.includes('sinavSilinebilirMi(m)'),'Atanmış öğretmen düzenleme hakkı yazılı silme hakkını otomatik genişletmemeli.');
assert(academic.includes('function openWrittenExam(id)')&&academic.includes('openWrittenExam,openPlanForLesson'),'AcademicModule profil derin bağlantısı için belirli yazılıyı açma API sağlamalı.');
for(const token of ["type!=='sinavlar'","u.bagliOgretmenId||u.ogretmenId","row?.ogretmenId","row?.sahipUid===u.uid","if(u.admin===true)return value"]){
  assert(core.includes(token),`Yazılı sınav öğretmen görünürlüğü merkezi AppStore katmanında eksik: ${token}`);
}
assert(core.includes('data:t=>dataVisibility(t,state.data[t])'),'AppStore.data yazılı sınav görünürlüğünü merkezi veri kapısından uygulamalı.');

// Ana modüllerde aynı route yüzeyi ikinci kez mount edilmemeli; eski modül kökü yeni modüle taşınmamalı.
for(const token of ['const MODULE_ROOT_SELECTORS=Object.freeze','function moduleMounted(name)','function clearModuleRoot()','if(!moduleMounted(name))window.dispatchEvent','unmountModule(previous);clearModuleRoot()']){
  assert(loader.includes(token),`Merkezi tek-render lifecycle sözleşmesi eksik: ${token}`);
}
assert(!css.includes('.ka-route-switching{visibility:hidden!important}'),'Render geçişi CSS visibility yamasıyla gizlenmemeli.');

/* Yıllık Plan: ekranlar yillik-plan-ui/-dialog/-excel, okuma kuralları -core, Word çıktısı -word modüllerindedir (academic.js yalnız kabuğa bağlar). */
const ypRead=f=>fs.readFileSync(`js/modules/${f}.js`,'utf8'),ypCore=ypRead('yillik-plan-core'),ypUi=ypRead('yillik-plan-ui'),ypDialog=ypRead('yillik-plan-dialog'),ypWord=ypRead('yillik-plan-word'),ypExcel=ypRead('yillik-plan-excel');
for(const token of ['ogretmenYillikPlanSecimleri','yillikPlanNotlari','data-yp-secim','data-yp-not-kaydet','data-yp-buhafta','data-yp-satir-ac','data-yp-sinif','data-yp-filtre','data-yp-indir']) assert(ypUi.includes(token),`Yıllık Plan hub/sınıf/ders takip sözleşmesi eksik: ${token}`);
for(const token of ['planUi()','YillikPlanUI.create','planUiInstance?.geri()']) assert(academic.includes(token),`Academic yıllık plan ekranını yeni modüle bağlamalı: ${token}`);
for(const token of ['ka-plan-week--overlay','data-plan-wake','bindPlanWeekGestures','navigator.wakeLock','mammoth','printAnnualPlan','openPlanWeekEditor','planCurrentWeekIndex']) assert(!academic.includes(token)&&!ypUi.includes(token)&&!ypDialog.includes(token),`Eski yıllık plan yapısı geri dönmemeli: ${token}`);
assert(!fs.existsSync('js/modules/yillik-plan.js'),'Yıllık Plan ayrı runtime JS dosyasına geri bölünmemeli.');
for(const token of ['data-yp-word','data-yp-excel','data-yp-menu','data-yp-tanim','data-yp-satir']) assert(ypUi.includes(token),`Yıllık Plan yönetim eylemi eksik: ${token}`);
for(const token of ['baslikEkle','baslikSil','tanimEkle','tanimGuncelle','tanimSil','secimKaydet']) assert(ypDialog.includes(token),`Yıllık Plan yönetim sözleşmesi eksik: ${token}`);
for(const token of ['docxAyristir','belgeOku','kayitHazirla']) assert(ypDialog.includes(token),`Yıllık Plan Word içe aktarma sözleşmesi eksik: ${token}`);
for(const token of ['async function olustur','async function indir','assets/yillik-plan/sablon.docx','assets/vendor/jszip.min.js']) assert(ypWord.includes(token),`Yıllık Plan Word çıktı sözleşmesi eksik: ${token}`);
assert(ypWord.includes('betikYukle')&&!ypDialog.includes('cdnjs'),'Word paketleyici yerel kopyadan, uygulama açılışında değil gerektiğinde yüklenmeli.');
assert(ypExcel.includes('exceljs()')&&ypExcel.includes('C.satirYukselt'),'Excel içe aktarma ExcelJS yükleyicisini ve çekirdek satır biçimini kullanmalı.');
assert(ypCore.includes('function docxAyristir')&&ypCore.includes('function buHafta')&&ypCore.includes('function numaralandir'),'Yıllık Plan çekirdeği ayrıştırma, bu-hafta ve numaralama kurallarını tek yerde taşımalı.');
assert(academic.includes("PermissionService?.can?.('academic.plans','edit')")&&academic.includes("PermissionService?.can?.('academic.plans','read')"),'Yıllık Plan merkezi PermissionService kullanmalı.');
assert(academic.includes("title==='Deneme Sonuçları'")&&academic.includes("title==='Test Sonuçları'"),'Deneme ve Test Sonuçları ayrı filtrelenmiş sayfa davranışını korumalı.');
for(const token of ['ka-results-page','ka-results-summary','ssResultCard','ssResultDetail','data-ss-open','data-ss-back','ka-results-detail__actions','ka-results-table','ka-results-modal','ka-results-entry-grid']) assert(academic.includes(token),`Sınav Sonuçları görünür paritesi eksik: ${token}`);
for(const token of ['.ka-results-page','.ka-results-card','.ka-results-summary','.ka-results-detail','.ka-results-table','.ka-results-modal','.ka-results-entry-row']) assert(css.includes(token),`Sınav Sonuçları merkezi CSS yüzeyi eksik: ${token}`);
assert(!fs.existsSync('js/modules/sinav-sonuclari.js'),'Sınav Sonuçları ayrı legacy runtime dosyasına geri bölünmemeli.');
assert(shell.includes("name==='academic'&&['schedule','written','trial','results','plans','calendar'].includes(page)"),'Shell Academic sayfalarını doğrudan route etmelidir.');
assert(shell.includes('AcademicModule?.openPage?.(page,title)'),'Shell Academic sayfasını tab click ile değil openPage API ile açmalıdır.');
assert(!shell.includes('[data-academic-tab='),'Shell Academic tab selector kullanmamalı.');
assert(academic.includes('async function openPlanForLesson'),'AcademicModule ders ve sınıftan yıllık plan açma API si sağlamalı.');
assert(ypUi.includes('C.sinifSayisi')&&ypUi.includes('C.dersAnahtari')&&ypUi.includes('C.buHafta'),'Ders-sınıf yıllık plan eşleşmesi sınıf seviyesi, ders adı ve mevcut hafta üzerinden çekirdekle yapılmalı.');
assert(ypUi.includes('new Set(secilenPlanlar().map'),'Takip edilen yıllık plan eşleşmede öncelikli olmalı.');

// Akademik Takvim: tam poster çalışma alanı doğrudan canonical AcademicModule içinde yaşamalı.
assert(!fs.existsSync('js/modules/academic-calendar-parity.js'),'Akademik Takvim ayrı parity dosyası olarak geri dönmemeli.');
for(const token of ['kaAcademicCalendarOverlay','AkademikTakvimService.gorselYukle','data-academic-calendar-file','data-academic-calendar-progress','touchstart','touchmove','dblclick','Math.min(6','zoom=2.2','caches.open','ACADEMIC_CALENDAR_CACHE','openAcademicCalendar','closeAcademicCalendar']) assert(academic.includes(token),`Akademik Takvim canonical çalışma alanı sözleşmesi eksik: ${token}`);
assert(academic.includes("page==='calendar'"),'Akademik Takvim yalnız academic/calendar sayfasında otomatik açılmalı.');
assert(academic.includes('calendarAdmin()'),'Takvim görseli değiştirme yönetici sınırında kalmalı.');
for(const forbidden of ['db.collection','firebase.firestore','localStorage.setItem'])assert(!academic.includes(forbidden),`Academic UI doğrudan legacy veri erişimi yapmamalı: ${forbidden}`);
const academicDef=(loader.match(/define\('academic',\[([^\]]*)\]/)||[])[1]||'';
assert(academicDef.startsWith('FIREBASE_STORAGE_SDK')&&academicDef.includes('js/modules/report-engine.js')&&/js\/modules\/academic\.js\?v=\d+'$/.test(academicDef),'Academic loader Storage SDK + ReportEngine + yıllık plan modülleri ve en sonda canonical Academic yüklemeli.');
assert(!loader.includes('academic-calendar-parity.js'),'Academic loader ayrı takvim parity dosyası yüklememeli.');
assert(loader.includes("if(name==='academic'||name==='documents')window.firebaseStorageHazirla?.();"),'Academic ve Documents açıldığında Firebase Storage örneği merkezi loader tarafından hazırlanmalı.');
assert(build.includes("'academic.js':['js/modules/academic.js']"),'Academic üretim bundle tek canonical kaynak kullanmalı.');
assert(!build.includes('academic-calendar-parity.js'),'Academic bundle üretimi parity kaynağına bağımlı olmamalı.');

console.log('Ders-sınıf yıllık plan doğrudan açma sözleşmesi başarılı.');
console.log('Akademik Takvim tam ekran poster + admin yükleme + çevrimdışı Cache Storage paritesi başarılı.');

const academicUi=academic.split('/* ========================= ACADEMIC UI ========================= */')[1]||'';
assert(academicUi&&!/\bglobal\./.test(academicUi),'Academic UI browser scope içinde tanımsız global.* kullanmamalı.');
assert(academicUi.includes("globalThis.PermissionService?.can?.('academic.exams.edit','edit')"),'Sınav düzenleme yetkisi browser-safe globalThis üzerinden okunmalı.');
assert(!academic.includes('stabilizeExamRecords('),'Sınav görünürlüğü runtime DOM/style yamasıyla zorlanmamalı.');
assert(!css.includes('ACADEMIC EXAM MOBILE VISIBILITY — CANONICAL')&&!css.includes('.ka-written-card,.ka-trial-card{width:100%!important'),'Sınav görünürlüğü !important yamasıyla sahiplenilmemeli.');
assert(css.includes('.ka-written-list{display:grid;grid-template-columns:repeat(auto-fill')&&css.includes('.ka-trial-list{display:grid;gap:var(--ka-sp-10)}')&&css.includes('.ka-written-page,.ka-trial-page{width:100%;min-width:0}'),'Yazılı/Deneme listeleri tek merkezi design-system CSS akışında görünür kalmalı.');
const productionShell=fs.readFileSync('index.html','utf8');
assert(/css\/design-system\.css\?v=\d+/.test(productionShell)&&/js\/app-loader\.js\?v=\d+/.test(productionShell),'Academic scope düzeltmesi sürümlü CSS/AppLoader ile eski PWA cache tarafından maskelenmemeli.');
console.log('Academic ayrı sayfa + deneme sayacı + sonuç filtreleme sözleşmesi başarılı.');
