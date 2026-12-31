/* Koruk Asistan — Sosyal Kulüpler (danışman öğretmen)
 * Kulübü seçin: iç tüzük, yıllık plan, toplum hizmeti planı, toplantı tutanakları, üye listesi, veli izin belgesi, aylık / dönem sonu / yıl sonu raporları ve
 * denetleme kurulu raporu A4 önizlemede açılır: kâğıt üzerinde düzenlenir, Yazdır ile PDF, Word ile .docx olarak alınır (ReportEngine + WordOnizleme).
 * Kulübe özel evraklardan yalnız kulübün paketinde olanlar (paket.evraklar) gösterilir.
 * Kulüp kaydı (oy_sosyalKulupler), danışmanlar, üyeler (öğrenci kaydındaki kulüp) ve okul bilgileri uygulamadan gelir; kulübün hazır evrakları data/kulup/{id}.json ve assets/kulup/{id}/ kataloğundadır.
 * Öğretmenin yazdıkları (üye görevleri, toplantı bilgisi, katılım ve sonuç, değerlendirme yazıları) hesabın tercih belgesinde (KaPrefs → oy_kullaniciTercihleri/{uid}) eğitim yılı ve kulüp başına tutulur.
 * Mantık: kulup-core.js · Word çıktısı: kulup-dosya.js · Stil: css/design-system-base.css (.klp-*)
 */
(function(global){
'use strict';
if(global.KulupModule)return;
if(!global.SinifBaglam||!global.KulupCore)throw new Error('Sosyal Kulüpler bileşenleri yüklenmeden açılamaz.');

const SB=global.SinifBaglam,K=global.KulupCore;
const WORD_CORE='js/modules/ogretmen-dosyasi-core.js?v=5',WORD_DOSYA='js/modules/kulup-dosya.js?v=7',WORD_ONIZLEME='js/modules/word-onizleme.js?v=1',RAPOR_MOTORU='js/modules/report-engine.js?v=18';
const toast=m=>global.toast?.(m);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const S={yil:'',kulupId:'',istenenId:'',takipId:'',katalog:null,katalogHata:false,paket:null,paketId:'',yukleniyor:false,durum:null,acik:new Set(),uyeSinif:'',ay:''};
let mounted=false,bagli=false,unsubs=[],offPrefs=null,pushT=0,yazT=0;

/* ── bağlam: kulüpler, danışmanlar, üyeler ── */
const rows=t=>SB.rows(t);
function gorunenKulupler(){
 const tid=SB.teacherId(),yonetici=SB.isManager();
 return rows('sosyalKulupler').filter(k=>k&&k.aktif!==false&&String(k.ad||k.kulupAdi||'').trim()&&(yonetici||K.kulupBenim(k,tid)))
  .sort((a,b)=>String(a.ad||a.kulupAdi).localeCompare(String(b.ad||b.kulupAdi),'tr'));
}
const kulup=()=>gorunenKulupler().find(k=>String(k.id)===String(S.kulupId))||null;
const kulupAd=k=>K.kulupAdi(k?.ad||k?.kulupAdi);
function danismanlar(k){
 const ogr=rows('ogretmenler');
 return K.kulupOgretmenIdleri(k).map(id=>SB.adBicimi(SB.adSoyad(ogr.find(t=>String(t.id)===id)))).filter(Boolean);
}
/* Kulübün kademesi: kulübe tanımlı sınıflar (sinifIdler), belirsizse üye öğrencilerin sınıfları, o da yoksa kulüp paketinin kademesi (TYMM paketleri: ilkokul / ortaokul).
 * Hangi yıllık planın verileceğini ve evraklarda hangi okulun (ilkokul / ortaokul) adının yazılacağını belirler. */
function kademe(k){
 const ad=c=>c?.ad||c?.sinifAdi||'',siniflar=rows('siniflar'),ids=Array.isArray(k?.sinifIdler)?k.sinifIdler.map(String):[];
 return K.kulupKademesi(ids.map(id=>SB.duzeyOf(ad(siniflar.find(c=>String(c.id)===id)))))||K.kulupKademesi(uyeler().map(u=>SB.duzeyOf(u.sinif)))||String(S.paket?.kademe||'');
}
function uyeler(){
 const siniflar=rows('siniflar').map(c=>({id:c.id,ad:c.ad||c.sinifAdi}));
 return S.kulupId?K.uyeler(S.kulupId,rows('veliler'),siniflar,S.durum):[];
}
/* Okul adı kulübün kademesinden: ilkokul kulübünde ilkokulun, ortaokul kulübünde ortaokulun adı (belirsizse giriş yapan öğretmenin okulu). */
function baglam(){
 const k=kulup(),o=SB.okulKaydi(),kd=kademe(k);
 return{okul:SB.okulAdi(kd==='ilkokul'?1:kd==='ortaokul'?5:0),il:o.il,ilce:o.ilce,mudur:SB.okulMuduru(),yil:S.yil,danismanlar:danismanlar(k),kulup:k,uyeler:uyeler(),kademe:kd,durum:S.durum,paket:S.paket};
}

/* ── katalog ── */
async function jsonAl(yol){
 const r=await global.fetch(yol);
 if(!r.ok)throw new Error(`${yol}: ${r.status}`);
 return r.json();
}
async function katalogYukle(){
 if(S.katalog)return;
 /* Hata kalıcı sayılmaz: katalog null kalır, kulüp sayfası her açılışta yeniden dener. */
 try{S.katalog=await jsonAl('./data/kulup/katalog.json');S.katalogHata=false}catch(e){console.warn('[Sosyal Kulüpler/katalog]',e?.message||e);S.katalogHata=true}
}
function katalogKaydi(){
 const k=kulup();if(!k||!S.katalog)return null;
 return K.katalogBul(k,S.katalog,{[k.id]:K.deger(S.durum,'eslesme')});
}
/* Seçili kulübün hazır evrak paketini (data/kulup/{id}.json) yükler; kulüp ya da eşleşme değişince yeniden. */
function paketiSec(){
 const e=katalogKaydi();
 if(!e){S.paket=null;S.paketId='';S.yukleniyor=false;return}
 if(S.paketId===e.id&&(S.paket||S.yukleniyor))return;
 S.paketId=e.id;S.paket=null;S.yukleniyor=true;
 jsonAl(`./data/kulup/${encodeURIComponent(e.id)}.json`).then(p=>{if(S.paketId===e.id){S.paket=p;S.yukleniyor=false;yenile()}})
  .catch(err=>{console.warn('[Sosyal Kulüpler/paket]',err?.message||err);if(S.paketId===e.id){S.yukleniyor=false;yenile()}});
}

/* ── durum: yerelde KaPrefs, hesapta oy_kullaniciTercihleri ── */
const anahtar=()=>K.durumAnahtari(S.kulupId,S.yil);
function yerelOku(){try{return K.durumTemizle(JSON.parse(global.KaPrefs?.get?.(anahtar(),'')||'null'))}catch(_){return K.bosDurum()}}
function yerelYaz(){global.KaPrefs?.set?.(anahtar(),JSON.stringify(S.durum))}
function uzagaYaz(){clearTimeout(pushT);const a=anahtar(),j=JSON.stringify(S.durum);pushT=setTimeout(()=>{global.KaPrefs?.remoteSet?.({[a]:j})},700)}
function kaydet(){yerelYaz();uzagaYaz()}
function kaydetGec(){clearTimeout(yazT);yazT=setTimeout(kaydet,400)}
function uzakGeldi(x){
 if(!mounted||!document.querySelector('[data-klp-page]'))return temizle();
 const j=x?.[anahtar()];if(!j||!S.kulupId)return;
 let r;try{r=K.durumTemizle(JSON.parse(j))}catch(_){return}
 const m=K.durumBirlestir(S.durum,r);
 if(!K.durumAyni(m,r))uzagaYaz();
 if(!K.durumAyni(m,S.durum)){S.durum=m;yerelYaz();yenile()}
}
function temizle(){offPrefs?.();offPrefs=null;unsubs.forEach(f=>{try{f()}catch(_){}});unsubs=[];mounted=false}

/* ── ortak parçalar ── */
const field=(etiket,html,sinif='')=>`<label class="ka-field ${sinif}"><span class="ka-field__label">${esc(etiket)}</span>${html}</label>`;
const girdi=(anah,tip,deger,ek='')=>`<input class="ka-input" type="${tip}" value="${esc(deger)}" data-klp-k="${esc(anah)}" autocomplete="off" ${ek}>`;
const metin=(anah,deger,satir=3)=>`<textarea class="ka-input" rows="${satir}" data-klp-k="${esc(anah)}">${esc(deger)}</textarea>`;
const ONIZLE_IKON='<svg class="klp-ik" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
/* Evrak A4 önizlemede açılır (düzenle, Yazdır / PDF, Word). sinif verilmezse ana eylem (ikonlu); 'ka-btn--secondary ka-btn--sm' gibi verilirse yalnız yazı. */
const dugme=(belge,ad,ek='',sinif='ka-btn--primary')=>`<button type="button" class="ka-btn ${sinif}" data-klp-act="onizle" data-klp-belge="${belge}" ${ek}>${sinif==='ka-btn--primary'?ONIZLE_IKON:''}<span>${ad}</span></button>`;
const aylar=()=>K.AYLAR;
const duzenleAc=(id,baslik,icerik)=>`<details class="klp-duzenle" data-klp-ac="${id}" ${S.acik.has(id)?'open':''}><summary>${esc(baslik)}</summary><div class="klp-duzenle__govde ka-stack">${icerik}</div></details>`;
const deger=a=>K.deger(S.durum,a);

/* ── evraklara özgü alanlar ── */
/* Üye öğrenci seçimi: sınıf seçilir, öğrenciler işaretlenir; kayıt öğrencinin “Kulüp” alanına yazılır (danışman öğretmen kendi kulübü için yapabilir). */
function uyeSecici(){
 const k=kulup(),ids=Array.isArray(k?.sinifIdler)?k.sinifIdler.map(String):[],ad=c=>String(c.ad||c.sinifAdi||'');
 const siniflar=rows('siniflar').filter(c=>!ids.length||ids.includes(String(c.id))).sort((a,b)=>ad(a).localeCompare(ad(b),'tr',{numeric:true,sensitivity:'base'}));
 if(!siniflar.length)return'';
 const ogr=S.uyeSinif?rows('veliler').filter(v=>String(v.sinifId||'')===S.uyeSinif&&String(v.ogrenciAdi||v.adSoyad||'').trim()).sort((a,b)=>String(a.ogrenciAdi||a.adSoyad).localeCompare(String(b.ogrenciAdi||b.adSoyad),'tr')):[];
 const liste=ogr.map(v=>{const bu=String(v.kulupId||'')===S.kulupId,baska=!!v.kulupId&&!bu;
  return`<li><label class="klp-uye__sec"><input type="checkbox" data-klp-uye="${esc(v.id)}" ${bu?'checked':''} ${baska?'disabled':''}><span class="klp-uye__ad"><strong>${esc(v.ogrenciAdi||v.adSoyad)}</strong>${baska?`<small>Başka kulüpte: ${esc(v.kulupAdi||'')}</small>`:v.ogrenciNo?`<small>No: ${esc(v.ogrenciNo)}</small>`:''}</span></label></li>`}).join('');
 return`<div class="klp-uyesec"><label class="ka-field"><span class="ka-field__label">Kulübe öğrenci ekle / çıkar — sınıf seçin</span><select class="ka-input" data-klp-alan="uyesinif"><option value="">Sınıf seçiniz</option>${siniflar.map(c=>`<option value="${esc(c.id)}" ${String(c.id)===S.uyeSinif?'selected':''}>${esc(ad(c))}</option>`).join('')}</select></label>${S.uyeSinif?(liste?`<ul class="klp-uyeler klp-uyeler--sec">${liste}</ul>`:'<p class="ka-muted">Bu sınıfta öğrenci yok.</p>'):''}</div>`;
}
async function uyeDegistir(el){
 const id=el.dataset.klpUye,k=kulup(),secili=el.checked;
 try{
  if(global.ToolsData?.prepareClubStudents)await global.ToolsData.prepareClubStudents();
  if(!global.SiniflarService?.ogrenciKulupGuncelle)await global.AppLoader?.loadScript?.('js/modules/people.js');
  if(!global.SiniflarService?.ogrenciKulupGuncelle)throw new Error('Öğrenci servisi hazır değil.');
  await global.SiniflarService.ogrenciKulupGuncelle(id,secili?S.kulupId:'',secili?(k?.ad||k?.kulupAdi||''):'');
  toast(secili?'Öğrenci kulübe eklendi.':'Öğrenci kulüpten çıkarıldı.');
 }catch(e){el.checked=!secili;toast(String(e?.message||'')==='yetkisiz'?'Bu kulübün öğrencilerini düzenleme yetkiniz yok.':'Kaydedilemedi: '+(e?.message||e))}
 render();
}
function uyelerDuzenle(){
 const l=uyeler();
 const liste=l.length?`<ul class="klp-uyeler">${l.map(u=>`<li><span class="klp-uye__ad"><strong>${esc(u.ad)}</strong><small>${esc(u.sinif)}</small></span>${girdi(`gorev:${u.id}`,'text',u.gorev,'maxlength="60" placeholder="Görevi (örn. Başkan)" aria-label="'+esc(u.ad)+' görevi"')}</li>`).join('')}</ul>`
  :'<p class="ka-muted">Bu kulübe kayıtlı öğrenci yok. Yukarıdan sınıf seçip öğrencileri işaretleyin.</p>';
 return uyeSecici()+`<div class="ka-grid">${field('Kulüp başkanı (imzada)',girdi('baskan','text',deger('baskan'),`maxlength="80" placeholder="${esc(K.gorevAdi(l,'baskan',S.durum,'baskan')||'Görevi “Başkan” olan üye')}"`))}${field('Başkan yardımcısı',girdi('baskanYrd','text',deger('baskanYrd'),`maxlength="80" placeholder="${esc(K.gorevAdi(l,'baskan',S.durum,'baskanYrd',true)||'Görevi “Başkan Yardımcısı” olan üye')}"`))}${field('Sekreter',girdi('sekreter','text',deger('sekreter'),`maxlength="80" placeholder="${esc(K.gorevAdi(l,'sekreter',S.durum,'sekreter')||'Görevi “Sekreter” olan üye')}"`))}</div>${liste}`;
}
/* Kulübün kendi toplantıları: her toplantının tarihi, saati ve yeri ayrı tutulur (sene başı / ikinci dönem başı / sene sonu). */
const toplantilarDuzenle=()=>K.TOPLANTILAR.map(t=>`<div class="klp-toplanti"><strong>${esc(t.ad.replace(/^./,c=>c.toLocaleUpperCase('tr')))}</strong><div class="ka-grid">${field('Tarih',girdi(`toplanti:${t.k}:tarih`,'date',deger(`toplanti:${t.k}:tarih`)))}${field('Saat',girdi(`toplanti:${t.k}:saat`,'time',deger(`toplanti:${t.k}:saat`)))}${field('Yer',girdi(`toplanti:${t.k}:yer`,'text',deger(`toplanti:${t.k}:yer`),'maxlength="80" placeholder="Örn. Kütüphane"'))}</div></div>`).join('');
const tutanakDuzenle=()=>`<div class="ka-grid">${field('Toplantı no',girdi('toplantiNo','text',deger('toplantiNo'),'maxlength="10" placeholder="1"'))}${field('Toplantı tarihi',girdi('toplantiTarihi','date',deger('toplantiTarihi')))}${field('Toplantı saati',girdi('toplantiSaati','time',deger('toplantiSaati')))}${field('Toplantı yeri',girdi('toplantiYeri','text',deger('toplantiYeri'),'maxlength="80" placeholder="Okul"'))}</div>`;
const denetlemeDuzenle=()=>`<div class="ka-grid">${field('İnceleme tarihi',girdi('inceleme','date',deger('inceleme')))}${[1,2,3].map(i=>field(`Denetleme kurulu üyesi ${i}`,girdi(`denetleme${i}`,'text',deger(`denetleme${i}`),'maxlength="80" placeholder="Adı Soyadı"'))).join('')}</div>`;
/* Dönem / yıl sonu: ay ay Katılım ve Sonuç + üç değerlendirme yazısı (hazır metinle gelir). onEk: d1 | d2 | y */
function raporDuzenle(onEk,aylarListesi,paket,etiketler){
 const v=K.degerlendirme(paket,onEk,S.durum);
 const satirlar=aylarListesi.map(a=>`<div class="klp-ay"><strong>${esc(K.baslikHarfi(a))}</strong>${girdi(`${onEk}katilim:${a}`,'text',deger(`${onEk}katilim:${a}`),'maxlength="60" placeholder="Katılım" aria-label="'+esc(K.baslikHarfi(a))+' katılım"')}${girdi(`${onEk}sonuc:${a}`,'text',deger(`${onEk}sonuc:${a}`),'maxlength="120" placeholder="Sonuç" aria-label="'+esc(K.baslikHarfi(a))+' sonuç"')}</div>`).join('');
 return `<div class="klp-aylar-liste">${satirlar}</div>${field(etiketler[0],metin(`${onEk}genel`,v.GENEL))}${field(etiketler[1],metin(`${onEk}gucluk`,v.GUCLUK,2))}${field(etiketler[2],metin(`${onEk}oneri`,v.ONERI,2))}`;
}

/* ── aylık rapor: sayfadaki canlı önizleme ──
 * Seçilen ayın raporu, tarih ve onay tercihiyle kart içinde A4 olarak durur; kart görünür olunca hazırlanır, aynı seçim yeniden üretilmez. */
const seciliAy=l=>l.includes(S.ay)?S.ay:l.find(a=>a.split('-').includes(K.AYLAR[(new Date().getMonth()+4)%12]))||l[0]||'';
let onIz={anahtar:'',html:''},onGoz=null;
function onizlemeCiz(){
 onGoz?.disconnect?.();const kutu=document.querySelector('[data-klp-onizleme]');if(!kutu||!S.paket)return;
 const ay=seciliAy(S.paket.aylar||[]),an=JSON.stringify([S.kulupId,S.paket.id,ay,deger(`aylikTarih:${ay}`),deger('mudurOnay'),danismanlar(kulup()),baglam().okul,SB.okulMuduru()]);
 const goster=html=>{
  if(!kutu.isConnected)return;
  const f=document.createElement('iframe');f.title=`${K.baslikHarfi(ay)} raporu önizlemesi`;f.tabIndex=-1;
  f.onload=()=>{const h=Math.max(1123,f.contentDocument?.documentElement?.scrollHeight||0),k=Math.min(1,kutu.clientWidth/794);f.style.height=`${h}px`;f.style.transform=`scale(${k})`;kutu.style.height=`${Math.ceil(h*k)}px`};
  f.srcdoc=html;kutu.replaceChildren(f);
 };
 if(onIz.anahtar===an)return goster(onIz.html);
 const uret=async()=>{
  try{
   await yukleDosya();
   const o=await global.KulupDosya.onizleme('aylik',baglam(),{aylar:[ay]}),R=global.ReportEngine;
   const html=R.inlineReportCss(await R.inlineReportAssets(R.documentHtml(o.baslik,o.html,R.normalizeOptions(raporSecenek(o)))));
   onIz={anahtar:an,html};goster(html);
  }catch(e){console.warn('[Sosyal Kulüpler/aylık önizleme]',e);if(kutu.isConnected)kutu.innerHTML='<p class="ka-muted">Önizleme hazırlanamadı. İnternet bağlantınızı kontrol edip sayfayı yeniden açın.</p>'}
 };
 if(!global.IntersectionObserver)return void uret();
 onGoz=new IntersectionObserver(l=>{if(l.some(x=>x.isIntersecting)){onGoz.disconnect();uret()}},{rootMargin:'300px'});onGoz.observe(kutu);
}

/* ── evrak kartları ── */
function ciktilar(kod,paket){
 if(kod==='tutanak'&&K.kulubunToplantilari(paket))return `<div class="klp-cikti">${K.TOPLANTILAR.map(t=>dugme('tutanak',esc(t.ad.replace(/^./,c=>c.toLocaleUpperCase('tr')).replace(/ toplantısı$/,'')),`data-klp-toplanti="${t.k}"`)).join('')}</div>`;
 if(kod==='veli'){const n=uyeler().length;return `<div class="klp-cikti">${n?dugme('veli',`Üyeler için (${n} öğrenci)`,'data-klp-ogrenci="uyeler"'):''}${dugme('veli','Boş belge','data-klp-ogrenci="bos"',n?'ka-btn--secondary':'ka-btn--primary')}</div>${n?'<p class="ka-muted">Her öğrenciye bir sayfa: sınıf, numara ve ad öğrenci kaydından yazılır.</p>':''}`}
 if(kod==='aylik'){
  const l=paket.aylar||[],ay=seciliAy(l);
  return `<div class="ka-grid">${field('Ay',`<select class="ka-input" data-klp-alan="raporay">${l.map(a=>`<option value="${esc(a)}" ${a===ay?'selected':''}>${esc(K.baslikHarfi(a))}</option>`).join('')}</select>`)}${field('Rapor tarihi',girdi(`aylikTarih:${ay}`,'date',deger(`aylikTarih:${ay}`)))}</div>
<label class="klp-onay"><input type="checkbox" data-klp-onay ${deger('mudurOnay')==='1'?'checked':''}><span>Okul müdürü onay ve imza bölümünü ekle (isteğe bağlı)</span></label>
<div class="klp-onizleme" data-klp-onizleme><p class="ka-muted">Önizleme hazırlanıyor…</p></div>
<div class="klp-cikti">${dugme('aylik','Düzenle, yazdır ya da Word al',`data-klp-ay="${esc(ay)}"`)}${dugme('aylik','Bütün aylar (tek dosya)','data-klp-ay=""','ka-btn--secondary')}</div>`;
 }
 if(kod==='denetleme')return `<div class="klp-cikti">${dugme('denetleme','1. Dönem','data-klp-donem="1"')}${dugme('denetleme','2. Dönem','data-klp-donem="2"')}</div>`;
 if(kod==='donem')return `<div class="klp-cikti">${dugme('donem','1. Dönem raporu','data-klp-donem="1"')}${dugme('donem','2. Dönem raporu','data-klp-donem="2"')}</div>`;
 if(kod==='plan'&&paket.planlar){const p=K.planSecimi(paket,kademe(kulup()));
  return `<div class="klp-cikti">${dugme(kod,'Önizle ve indir')}</div><p class="ka-muted">${p.kademe?`Kulübünüzün sınıflarına uygun ${p.kademe} planı verilir.`:`Genel plan verilir; ${Object.keys(paket.planlar).join(', ')} planı yalnız o kademedeki kulüplere verilir.`}</p>`;
 }
 return `<div class="klp-cikti">${dugme(kod,'Önizle ve indir')}</div>`;
}
function donemBloklari(paket){
 const ay=K.DONEM_AYLARI;
 return [1,2].map(d=>duzenleAc(`donem${d}`,`${d}. Dönem: katılım, sonuç ve değerlendirme`,raporDuzenle(`d${d}`,ay[d],paket,['B. Kazanımlar','C. Güçlükler','D. Öneriler']))).join('');
}
function duzenleyici(kod,paket){
 switch(kod){
  case 'uyeler':return duzenleAc('uyeler','Üyeler: öğrenci seç, başkan ve görevler',uyelerDuzenle());
  case 'tutanak':return K.kulubunToplantilari(paket)?duzenleAc('toplantilar','Toplantı tarihleri, saatleri ve yerleri',toplantilarDuzenle()):duzenleAc('tutanak','Toplantı tarihi, saati ve yeri',tutanakDuzenle());
  case 'denetleme':return duzenleAc('denetleme','İnceleme tarihi ve kurul üyeleri',denetlemeDuzenle());
  case 'donem':return donemBloklari(paket);
  case 'yil':return duzenleAc('yil','Katılım, sonuç ve değerlendirme',raporDuzenle('y',aylar(),paket,['B. Genel Değerlendirme','C. Karşılaşılan Güçlükler','D. Gelecek Yıl İçin Öneriler'])+`<div class="ka-grid">${field('Rapor tarihi',girdi('yRaporTarihi','date',deger('yRaporTarihi')))}</div>`);
 }
 return '';
}
/* Gösterilecek evraklar: kulübün paketinde olmayan kulübe özel evrak (örn. toplum hizmeti planı olmayan kulüp) gösterilmez; seçimli evrak (veli izin belgesi) yalnız paketinde varsa. */
const gorunenBelgeler=()=>K.BELGELER.filter(b=>S.paket?K.evrakVar(S.paket,b.k):!b.secimli);
const ACIKLAMA_TOPLANTI='Sene başı, ikinci dönem başı ve sene sonu toplantıları: dilekçe, tutanak ve katılımcı imza çizelgesi.';
function evrakKarti({k:kod,ad,aciklama,katalog},sira){
 if(kod==='tutanak'&&K.kulubunToplantilari(S.paket)){ad='Toplantı Tutanakları';aciklama=ACIKLAMA_TOPLANTI}
 const hazir=!katalog||!!S.paket;
 const alt=hazir?`${ciktilar(kod,S.paket||{})}${duzenleyici(kod,S.paket)}`
  :`<p class="ka-muted">${S.yukleniyor||(!S.katalog&&!S.katalogHata)?'Evrak hazırlanıyor…':S.katalogHata?'Katalog yüklenemedi; sayfayı yeniden açın.':'Bu kulüp için henüz hazır değil.'}</p>`;
 return `<article class="ka-card klp-evrak${hazir?'':' klp-evrak--yok'}" data-klp-evrak="${kod}"><div class="ka-card__body ka-stack"><div class="klp-evrak__ust"><span class="klp-no" aria-hidden="true">${sira}</span><div><strong>${esc(ad)}</strong><small>${esc(aciklama)}</small></div></div>${alt}</div></article>`;
}

/* ── ekran ── */
function kulupKarti(liste){
 const k=kulup(),secenek=liste.map(x=>`<option value="${esc(x.id)}" ${String(x.id)===String(S.kulupId)?'selected':''}>${esc(kulupAd(x))}</option>`).join('');
 const secici=field('Kulüp',`<select class="ka-input" data-klp-alan="kulup"><option value="">${liste.length?'Seçiniz':'Kulüp yok'}</option>${secenek}</select>`);
 let ozet='';
 if(k){
  const d=danismanlar(k),n=uyeler().length,tema=S.paket?.tema;
  ozet=`<dl class="klp-ozet"><div><dt>Danışman</dt><dd>${esc(d.join(' / ')||'—')}</dd></div><div><dt>Üye</dt><dd>${n?`${n} öğrenci`:'Kayıtlı öğrenci yok'}</dd></div>${tema?.ad?`<div><dt>Tema</dt><dd>${esc(tema.ad)}${tema.kod?` (${esc(tema.kod)})`:''}</dd></div>`:''}</dl>`;
 }
 return `<article class="ka-card"><div class="ka-card__body ka-stack">${secici}${ozet}${k?'<p class="ka-muted klp-ipucu">Evrak A4 önizlemede açılır: <b>Düzenle</b> ile kâğıt üzerinde değiştirin, <b>Yazdır</b> ile PDF, <b>Word</b> ile .docx olarak alın.</p>':''}</div></article>`;
}
/* ── öğretmen: kendi kulübünün evrak teslim durumu (salt okunur; işaretleri okul yönetimi koyar). Yalnız seçili, yani kendi kulübü gösterilir. ── */
const durumDili=x=>x.tamam?['tamam','Teslim edildi']:x.gecikti?['gecikti','Gecikti']:['bekliyor','Bekliyor'];
function takipKarti(){
 const k=kulup();if(!k)return '';
 const d=K.takipDurumu(k);
 const satir=x=>{const [t,e]=durumDili(x);return `<li class="klp-satir"><span class="klp-satir__ad"><strong>${esc(x.ad)}</strong>${x.son?`<small>Son tarih ${esc(K.gunAy(x.son))}</small>`:''}</span><span class="klp-durum klp-durum--${t}">${e}</span></li>`};
 const ay=x=>{const [t,e]=durumDili(x);return `<li class="klp-ayrozet klp-ayrozet--${t}${x.simdi?' klp-ayrozet--simdi':''}" aria-label="${esc(x.ad)}: ${e}${x.simdi?' (bu ay)':''}"><span class="klp-ayrozet__isaret" aria-hidden="true">${x.tamam?'✓':x.gecikti?'!':''}</span>${esc(x.ad)}</li>`};
 return `<article class="ka-card klp-takip" data-klp-takip><div class="ka-card__body ka-stack"><div class="klp-evrak__ust"><span class="klp-no" aria-hidden="true">✓</span><div><strong>Evrak teslim durumu</strong><small>Okul yönetiminin kaydettiği teslimler; yalnız bu kulübünüz gösterilir.</small></div></div>
<div class="klp-takip__ozet"><progress class="klp-takip__bar" value="${d.tamam}" max="${d.toplam}" aria-label="Teslim edilen evrak"></progress><b>${d.tamam}/${d.toplam}</b></div>${d.gecikti?`<p class="klp-takip__uyari">${d.gecikti} evrakın teslimi gecikti.</p>`:''}
<ul class="klp-satirlar">${d.planlar.map(satir).join('')}</ul>
<div class="klp-takip__baslik">Aylık faaliyet raporları</div><ul class="klp-ayrozetler">${d.aylar.map(ay).join('')}</ul>
<ul class="klp-satirlar">${satir(d.yilSonu)}</ul></div></article>`;
}
/* Katalogda karşılığı olmayan kulüp: hazır evrakları olan bir kulüple elle eşleştirilebilir. */
function eslesmeKarti(){
 const l=S.katalog?.kulupler||[];
 if(S.paket||S.yukleniyor||!kulup()||(!S.katalog&&!S.katalogHata))return '';
 if(S.katalogHata)return `<article class="ka-card klp-uyari"><div class="ka-card__body ka-stack"><strong>Hazır evrak kataloğu yüklenemedi</strong><p class="ka-muted">Üye listesi, toplantı tutanağı ve denetleme kurulu raporu hazırlanır. Kulübün iç tüzük, yıllık plan, toplum hizmeti ve raporları için bağlantınızı kontrol edip sayfayı yeniden açın.</p></div></article>`;
 const secenek=l.map(x=>`<option value="${esc(x.id)}">${esc(x.ad)}</option>`).join('');
 return `<article class="ka-card klp-uyari"><div class="ka-card__body ka-stack"><strong>Bu kulübün hazır evrakları henüz eklenmedi</strong><p class="ka-muted">Üye listesi, toplantı tutanağı ve denetleme kurulu raporu hemen hazırlanır. İç tüzük, yıllık plan, toplum hizmeti ve raporlar için kulübün evrakları kataloğa eklenmelidir.</p>${l.length?field('Hazır evrakları olan bir kulüple eşleştir',`<select class="ka-input" data-klp-alan="eslesme"><option value="">Seçiniz</option>${secenek}</select>`):''}</div></article>`;
}
function viewHtml(){
 const liste=gorunenKulupler(),yonetici=SB.isManager();
 const sekmeler=yonetici?`<nav class="ka-tabs klp-tabs" role="tablist" aria-label="Sosyal Kulüpler"><button type="button" role="tab" class="active" aria-selected="true">Kulüp evrakları</button><button type="button" role="tab" aria-selected="false" data-klp-act="takip">Evrak takibi</button></nav>`:'';
 const bos=!liste.length?`<div class="klp-bos"><strong>${yonetici?'Kayıtlı kulüp yok':'Danışmanı olduğunuz kulüp yok'}</strong><p>${yonetici?'Kulüpler “Evrak takibi” bölümünden eklenir.':'Kulüp danışmanlığınız okul yönetimi tarafından tanımlanır; tanımlandığında evraklarınız burada görünür.'}</p></div>`:'';
 const icerik=kulup()?`${eslesmeKarti()}<article class="ka-card"><div class="ka-card__body ka-stack"><div class="klp-evrak__ust"><span class="klp-no" aria-hidden="true">1</span><div><strong>Etkinlik dilekçesi${yonetici?' ve oluru':''}</strong><small>Kulübün planındaki etkinlik için izin dilekçesi${yonetici?', olur yazısı':''} ve katılacak üye listesi.</small></div></div><div class="klp-cikti"><button type="button" class="ka-btn ka-btn--primary" data-klp-act="etkinlik">Etkinlik dilekçesi hazırla</button></div></div></article><div class="klp-liste">${gorunenBelgeler().map((b,i)=>evrakKarti(b,i+2)).join('')}</div>`
  :liste.length?'<div class="klp-bos"><strong>Kulübü seçin</strong><p>İç tüzük, planlar, tutanak, üye listesi ve raporlar seçtiğiniz kulübe göre hazırlanır.</p></div>':'';
 return `<section class="ka-page ka-stack klp-page" data-klp-page>
<header class="ka-page-head"><span class="ka-page-head__icon" aria-hidden="true">🌟</span><div><small>${esc(S.yil)} EĞİTİM ÖĞRETİM YILI</small><h2>Sosyal Kulüpler</h2></div></header>
${sekmeler}${liste.length?kulupKarti(liste):''}${bos}${yonetici?'':takipKarti()}${icerik}</section>`;
}
function render(){
 const r=document.getElementById('v2ModuleRoot');if(!r||!S.yil)return false;
 const y=global.scrollY;
 r.innerHTML=viewHtml();mounted=true;onizlemeCiz();
 if(!bagli)baglan();
 global.scrollTo?.(0,y);
 return true;
}
/* Yazarken sayfa yeniden çizilmez (odak ve imleç korunur). */
function yenile(){
 if(!mounted||!document.querySelector('[data-klp-page]'))return temizle();
 if(document.activeElement?.closest?.('[data-klp-page]')&&/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName))return;
 const liste=gorunenKulupler();
 if(!S.kulupId&&S.istenenId&&liste.some(k=>String(k.id)===S.istenenId))kulupSec(S.istenenId);
 else if(!S.kulupId&&liste.length===1)kulupSec(String(liste[0].id));
 else paketiSec();
 render();
}

/* ── olaylar ── */
const inPage=e=>!!e.target?.closest?.('[data-klp-page]');
function kulupSec(id){
 S.kulupId=String(id||'');S.durum=S.kulupId?yerelOku():K.bosDurum();S.paket=null;S.paketId='';S.yukleniyor=false;S.acik=new Set();
 paketiSec();
}
async function yukleDosya(){
 const yukle=src=>global.AppLoader?.loadScript?.(src);
 if(!global.OgretmenDosyasiCore)await yukle(WORD_CORE);
 if(!global.KulupDosya)await yukle(WORD_DOSYA);
 if(!global.WordOnizleme)await yukle(WORD_ONIZLEME);
 if(!global.ReportEngine?.printReport)await yukle(RAPOR_MOTORU);
 if(!global.KulupDosya||!global.OgretmenDosyasiCore||!global.WordOnizleme||!global.ReportEngine?.printReport)throw new Error('Önizleme bileşeni yüklenemedi.');
}
/* Evrak: doldurulmuş Word → A4 önizleme. Önizlemede Düzenle / Yazdır (PDF) / Word; Word düğmesi düzenlenmemiş belgede kulübün dosyasını aynen,
 * düzenlenmişte kâğıttaki hâli (özgün sayfa düzeniyle) yazar. Belge şablonu kulüp ve evrak başına tutulur. */
const raporSecenek=o=>({yon:o.yatay?'yatay':'dikey',akis:true,kenarBosluk:o.kenarBosluk,logoGoster:false,tarihGoster:false,baslikGoster:false,okulAdi:' ',ozellestirilebilir:false});
async function onizle(b){
 if(!kulup())return toast('Önce kulübü seçin.');
 const kod=b.dataset.klpBelge,girdi={};
 if(kod==='aylik'&&b.dataset.klpAy)girdi.aylar=[b.dataset.klpAy];
 if(b.dataset.klpDonem)girdi.donem=Number(b.dataset.klpDonem);
 if(b.dataset.klpToplanti)girdi.toplanti=b.dataset.klpToplanti;
 if(b.dataset.klpOgrenci)girdi.ogrenciler=b.dataset.klpOgrenci;
 const eski=b.innerHTML;b.disabled=true;b.textContent='Hazırlanıyor…';
 try{
  await yukleDosya();
  const o=await global.KulupDosya.onizleme(kod,baglam(),girdi),C=global.OgretmenDosyasiCore,W=global.WordOnizleme;
  const word=async({html,duzenlendi})=>{const blob=duzenlendi?await W.htmlDocx(html,o.blob):o.blob;await C.dosyaKaydet(blob,o.ad);toast('Word dosyası indirildi.')};
  await global.ReportEngine.printReport(o.baslik,o.html,{...raporSecenek(o),fileName:o.ad.replace(/\.docx$/,''),sablon:{belge:`kulup-${S.paket?.id||'ortak'}-${kod}${girdi.toplanti?`-${girdi.toplanti}`:''}`,ad:o.baslik},word});
 }catch(e){console.warn('[Sosyal Kulüpler/önizleme]',e);toast(String(e?.message||'Evrak açılamadı.'))}
 finally{b.disabled=false;b.innerHTML=eski}
}
const ISLEMLER={
 onizle,
 etkinlik:()=>global.ShellUI?.routeModule?.('etkinlik-izni',{title:'Etkinlik Dilekçesi',kulupId:S.kulupId}),
 /* Evrak takibi: kulüp seçiliyse yalnız o kulübün takibi (ClassicCizelgelerParity, takipKulubu üzerinden okur); seçili değilse tüm kulüpler. */
 takip:()=>{S.takipId=S.kulupId;Promise.resolve(global.ShellUI?.routeModule?.('tools',{page:'form-kulup-kayit',title:'Evrak takibi'})).catch(e=>{console.warn('[Sosyal Kulüpler/takip]',e);toast('Evrak takibi açılamadı.')})}
};
function onClick(e){
 if(!inPage(e))return;
 const b=e.target.closest('[data-klp-act]');if(!b||b.disabled)return;
 ISLEMLER[b.dataset.klpAct]?.(b,e);
}
function onChange(e){
 if(!inPage(e))return;
 const el=e.target,a=el.dataset?.klpAlan;
 if(a==='kulup'){kulupSec(el.value);render();return}
 if(a==='raporay'){S.ay=el.value;render();return}
 if(a==='uyesinif'){S.uyeSinif=el.value;S.acik.add('uyeler');render();return}
 if(el.dataset?.klpUye){uyeDegistir(el);return}
 if(el.dataset?.klpOnay!==undefined){K.ayarla(S.durum,'mudurOnay',el.checked?'1':'0');kaydet();onizlemeCiz();return}
 if(a==='eslesme'){K.ayarla(S.durum,'eslesme',el.value);kaydet();S.paket=null;S.paketId='';paketiSec();render();return}
 if(el.dataset?.klpK&&(el.type==='date'||el.type==='time')){K.ayarla(S.durum,el.dataset.klpK,el.value);kaydet();if(el.dataset.klpK.startsWith('aylikTarih:'))onizlemeCiz()}
}
function onInput(e){
 if(!inPage(e))return;
 const el=e.target;
 if(el.dataset?.klpK&&(el.tagName==='TEXTAREA'||el.type==='text')){K.ayarla(S.durum,el.dataset.klpK,el.value);kaydetGec()}
}
function onToggle(e){
 const d=e.target;if(!d?.matches?.('details[data-klp-ac]'))return;
 d.open?S.acik.add(d.dataset.klpAc):S.acik.delete(d.dataset.klpAc);
}
function baglan(){
 bagli=true;
 document.addEventListener('click',onClick);
 document.addEventListener('change',onChange);
 document.addEventListener('input',onInput);
 document.addEventListener('toggle',onToggle,true);
}

/* ── açılış ── */
/* kulupId: profildeki "Sosyal kulübüm" bağlantısı gibi doğrudan bir kulüple açılış; yalnız kullanıcının görebildiği kulüpler seçilir. */
function open({kulupId=''}={}){
 S.yil=K.egitimYili();temizle();S.istenenId=String(kulupId||'');
 const liste=gorunenKulupler();
 kulupSec(S.istenenId&&liste.some(k=>String(k.id)===S.istenenId)?S.istenenId:liste.length===1?String(liste[0].id):'');
 const ok=render();
 offPrefs=global.KaPrefs?.remoteListen?.(uzakGeldi)||null;
 SB.abonelik(['sosyalKulupler']).forEach(p=>{const u=global.AppStore?.subscribe?.(p,yenile);if(u)unsubs.push(u)});
 SB.hazirla(['sosyalKulupler']).then(yenile).catch(e=>console.warn('[Sosyal Kulüpler]',e?.message||e));
 katalogYukle().then(()=>{paketiSec();yenile()});
 return ok;
}
function unmount(){clearTimeout(pushT);clearTimeout(yazT);temizle()}

global.KulupModule={open,render,unmount,baglam,kulupSec,takipKulubu:()=>S.takipId,get durum(){return S.durum},get paket(){return S.paket}};
})(window);
