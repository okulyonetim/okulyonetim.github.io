const fs=require('fs');
const assert=require('assert');
const dashboard=fs.readFileSync('js/modules/dashboard.js','utf8');
const core=fs.readFileSync('js/core/core.js','utf8');
const html=fs.readFileSync('index.html','utf8');
const shell=fs.readFileSync('js/core/shell-ui.js','utf8');
const settings=fs.readFileSync('js/modules/settings.js','utf8');
const css=require('./helpers/design-css.js')();

new Function(shell);
new Function(settings);
new Function(dashboard);

assert(html.includes("localStorage.getItem('ka-theme')"),'İlk boyamada merkezi tema tercihi okunmalı.');
assert(html.includes("document.documentElement.setAttribute('data-theme',t)"),'İlk boyama açık/koyu tema attribute sözleşmesini uygulamalı.');
assert(shell.includes("document.documentElement.setAttribute('data-theme',next)"),'Shell açık ve koyu temayı aynı merkezi attribute üzerinden uygulamalı.');
assert(shell.includes("localStorage.setItem('ka-theme',next)"),'İlk boyama için tema tercihi hafif bootstrap aynasına yazılmalı.');
assert(shell.includes("KorukLocalFirst.meta(uid,'theme',next)"),'Kullanıcı tema tercihi mevcut local-first meta altyapısında kalmalı.');
assert(settings.includes("['appearance','Görünüm','Tema seçimi, açık ve koyu']"),'Ayarlar ekranında merkezi Görünüm sayfası bulunmalı.');
assert(settings.includes("ShellUI?.applyTheme?.(b.dataset.themeChoice)"),'Ayarlar ikinci tema motoru açmadan ShellUI merkezi tema API sini kullanmalı.');
assert(css.includes('[data-theme="dark"]'),'Tek Design System koyu tema tokenlarını içermeli.');
assert(css.includes('--ka-primary:var(--t-accent)'),'Ana vurgu merkezi tema vurgusundan (koyu temada sarı) gelmeli.');
assert(css.includes('.ka-theme-picker'),'Tema seçici ayrı CSS dosyası değil merkezi Design System içinde olmalı.');
assert(css.includes('.ka-home .kh-social'),'Güncel dashboard sosyal bağlantıları merkezi Design System tarafından stillenmeli.');

assert(dashboard.includes('function announcementSection(){')&&dashboard.includes("[0];if(!d)return'';"),'Duyuru yoksa dashboard boş duyuru kartı üretmemeli.');
assert(dashboard.includes("function trialLiveRows(){return arr('denemeSinavlari').map(exam=>({exam,state:trialTimerState(exam)})).filter(x=>x.state.run&&x.state.remaining>0)"),'Deneme kartı yalnız tarih/saat hesabına göre gerçekten çalışan sayaçlar için görünmeli.');
assert(dashboard.includes("function trialCounterSection(){const list=trialLiveRows();")&&dashboard.includes("if(!list.length)return'';"),'Dashboard deneme kartı canonical canlı sayaç listesini kullanmalı.');
/* Kart sırası rol başına kullanıcı ayarıdır (AppConfig.dashboardCards); öğretmen kartlarının hepsi kayıtlı renderera bağlı olmalı. */
for(const k of ['welcome','food','stats','announcements','polls','trial','news','teacherFocus','todayLessons','duty','exams','upcoming','quick','calendar','notes','todayDuty','weekDuty','social'])assert(new RegExp(`[{,]${k}:`).test(dashboard.slice(dashboard.indexOf('const CARD_RENDERERS='))),`Ana sayfa kartı renderer kaydında olmalı: ${k}`);
assert(dashboard.includes("window.AppConfig?.dashboardCards?.(roleKey())"),'Kart sırası rol başına AppConfig.dashboardCards üzerinden gelmeli.');
assert(dashboard.includes('function socialSection(){')&&dashboard.includes('Array.isArray(school.sosyalLinkler)'),'Sosyal medya kartları gerçek okulBilgileri.sosyalLinkler modelinden gelmeli.');
assert(dashboard.includes("function allTodayDutySection(){if(isManagerView())return''"),'Öğretmen ana sayfası okulun bugünkü nöbetçilerini ayrıca gösterebilmeli.');
assert(dashboard.includes('function weekDutySection(){')&&dashboard.includes('const dates=weekDatesLegacy()'),'Haftalık nöbet programı güncel hafta hesaplamasıyla kullanılabilir olmalı.');
console.log('Merkezi açık/koyu tema ve öğretmen dashboard sözleşmesi başarılı.');

assert(dashboard.includes('data-dash-page="written"'),'Sınav Ekle doğrudan Yazılı Sınavlar sayfasına gitmeli.');
assert(dashboard.includes('data-dash-page="messages"'),'Mesaj Gönder doğrudan Mesajlaşma sayfasına gitmeli.');
assert(dashboard.includes("page:btn.dataset.dashPage||''"),'Dashboard route binding sayfa hedefini ShellUI routeModule API sine aktarmalı.');
assert(dashboard.includes('data-dash-quick-note'),'Hızlı Not mevcut merkezi quick-note akışını korumalı.');
assert(dashboard.includes('data-dash-lesson-plan'),'Öğretmenin bugünkü ders kartı yıllık plan hedefi taşımalı.');
assert(dashboard.includes('data-dash-lesson-plan data-lesson="${esc(lessonLabel(x))}" data-class="${esc(classLabel(x))}"'),'Yıllık plan hedefi gerçek ders ve sınıf bağlamını taşımalı.');
assert(dashboard.includes("routeModule?.('academic',{title:'Yıllık Plan'});if(ok===false)return;"),'Ders kartı Academic modülünü güvenli lifecycle ile yüklemeli.');
assert(dashboard.includes('AcademicModule?.openPlanForLesson?.'),'Dashboard ders kartı Academic yıllık plan API sine bağlanmalı.');
assert(dashboard.includes("if(opened===false)window.toast?.('Bu ders ve sınıf için eşleşen yıllık plan bulunamadı.')"),'Eşleşme yoksa tahmini plan açılmamalı; kullanıcı bilgilendirilmeli.');
console.log('Dashboard ders kartı yıllık plan doğrudan rota sözleşmesi başarılı.');
assert(dashboard.includes('data-dash-duty-book'),'Öğretmenin kendi nöbetinde Dashboard nöbet defteri kutusu görünmeli.');
assert(dashboard.includes('DutyBookService?.toggle?.'),'Dashboard nöbet defteri ikinci yazma yolu açmadan ortak servisi kullanmalı.');
assert(core.includes('window.DutyBookService={teacherId:dutyBookTeacherId,canToggle:dutyBookCanToggle,toggle:dutyBookToggle}'),'Nöbet defteri sahiplik ve yazma davranışı ortak çekirdekte tek servis olmalı.');
assert(core.includes("deviceUpdate('nobetAtamalari',COL.nobetAtamalari,atama.id,{defterDolduruldu:!!deger})"),'Ortak nöbet defteri servisi DeviceData local-first yazma kapısını kullanmalı.');
assert(core.includes("u.admin===true||(tid&&atama?.ogretmenId===tid)"),'Nöbet defteri yalnız yönetici veya nöbet sahibi tarafından işaretlenebilmeli.');
console.log('Nöbet defteri Dashboard ortak servis sözleşmesi başarılı.');
console.log('Dashboard hızlı işlem doğrudan rota sözleşmesi başarılı.');
