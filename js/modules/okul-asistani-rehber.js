/* Koruk Asistan — Okul Asistanı sayfa rehberi: uygulamadaki her sayfanın günlük dilde nasıl istendiği ve soruyu sayfaya eşleyen puanlama.
 * SAYFALAR anahtarı menü kataloğundaki sayfa kimliğidir (app-nav.js KATALOG). Kataloğa yeni sayfa eklenince buraya da satır eklenir; tests/okul-asistani-rehber.test.js eksikleri bildirir.
 * AYARLAR: menüde ayrı satırı olmayan ayar sayfaları (kimlik: "settings:<sayfa>"). */
(function(kok,kur){const a=kur();if(typeof module==='object'&&module.exports)module.exports=a;else kok.OkulAsistaniRehber=a})(typeof window!=='undefined'?window:globalThis,function(){
'use strict';
const SAYFALAR={
'classes':'sınıflar; şubeler; sınıf ekle; şube ekle; sınıf öğretmeni ata; sınıf öğretmenini değiştir; sınıf bilgileri; sınıf mevcudu',
'students':'öğrenciler; öğrenci ekle; öğrenci kaydı; öğrenci bilgileri; öğrenci fotoğrafı; öğrenci telefonu; veli telefonu; öğrenci ara; öğrenci sil; nakil gelen öğrenci; excel öğrenci aktar',
'student-attendance':'yoklama; öğrenci yoklama; yoklama al; gelmeyen öğrenciler; öğrenci devamsızlık; devamsız öğrenciler; bugün kim gelmedi',
'student-list':'sınıf listesi; öğrenci listesi; liste oluşturucu; imza listesi; isim listesi; boş çizelge; sınıf listesi yazdır; öğrenci isimleri listesi; liste; okul numaralı liste',
'class-seats':'sınıf oturma planı; oturma düzeni; sıra düzeni; öğrencileri sıralara yerleştir; kim nerede oturuyor; sınıf yerleşimi',
'school-age-calculator':'ilkokula başlama yaşı; kayıt yaşı; okula başlama ay hesabı; 69 ay; birinci sınıfa kayıt yaşı hesapla',
'parentmeeting':'veli görüşme formu; veli görüşmesi; veliyle görüştüm; bireysel veli görüşme tutanağı; veli görüşme kaydı',
'veli-toplantisi':'veli toplantısı; veli toplantısı tutanağı; veli toplantısı davet; davet pusulası; veli imza sirküsü; veli toplantısı dilekçesi',
'diploma-request':'diploma kayıt talep dilekçesi; diploma kayıt örneği; diplomasını kaybeden; kayıp diploma başvurusu',
'diploma-response':'diploma okul dilekçesi; diploma kayıt cevabı; diploma cevap yazısı',
'sinif-rehberlik':'sınıf rehberlik; sınıf rehberlik planı; rehberlik yıllık planı; sınıf risk haritası; risk haritası; rehberlik dönem sonu raporu; rehberlik kazanımları; rehberlik aylık raporu',
'form-rehberlik':'rehberlik raporları takibi; rehberlik çalışma raporları; rehberlik raporu teslim takibi',
'tahta':'tahtaya gönder; akıllı tahta; etkileşimli tahta; tahtaya fotoğraf gönder; tahtada pdf aç; tahta kumandası',
'mal-bildirim':'mal bildirimi; mal beyanı; mal bildirim formu; mal beyannamesi; mal varlığı bildirimi',
'bep-hazirla':'bep; bep dosyası; bep planı hazırla; bireyselleştirilmiş eğitim programı; kaynaştırma öğrencisi; özel eğitim öğrencisi planı',
'written':'yazılı sınavlar; yazılı tarihi gir; yazılı takvimi; yazılı ekle; sınav tarihi; sınav takvimi; yazılı haftası; yazılı programı',
'yazili-teslim':'yazılı kağıdı teslim tutanağı; yazılı kağıtlarını teslim; sınav kağıdı teslim',
'trial':'deneme sınavları; deneme sınavı ekle; deneme sayacı; deneme süresi; lgs denemesi; bursluluk denemesi',
'results':'sınav sonuçları; deneme sonuçları; deneme sonucu gir; sıralama; net hesapla; deneme netleri; test sonuçları',
'sinav-analizi':'sınav analizi; yazılı analizi; soru analizi; kazanım analizi; yazılı kağıdı puanla; sınıf başarı ortalaması grafiği; yazılı değerlendirme raporu',
'grades':'not çizelgesi; not gir; notlar; karne notu; dönem notu; öğrenci notları; puan çizelgesi',
'homework':'ödev; ödev takip; ödev çizelgesi; ödev yapmayanlar; ödev kontrolü',
'rubric':'katılım puanı; ders etkinliği puanı; performans puanı dağıt; ders içi katılım; sözlü notu; performans notu',
'project':'proje ödevi; proje değerlendirme; proje puanı; proje ölçeği; proje notu',
'tymm-olcek':'tymm ölçekleri; gözlem formu; süreç değerlendirme; öğrenme çıktısı ölçeği; ilkokul gözlem formu; etkinlik ölçeği; ders kitabı ölçeği',
'ortak-gorevler':'ortak sınav gözetmen görevleri; gözetmen ne yapar; gözetmen kuralları; sınav kuralları',
'ortak-tutanak':'ortak sınav evrakı teslim tutanağı; soru kitapçığı teslim; ortak yazılı evrak teslim',
'plans':'yıllık plan; yıllık planlar; günlük plan; ünitelendirilmiş yıllık plan; bu haftanın kazanımı; kazanımlar; plan indir; ders planı',
'form-maarif':'maarif model raporları; maarif raporu; maarif aylık rapor',
'form-bep':'plan teslim takibi; yıllık plan teslim eden öğretmenler; bep teslim takibi; planını vermeyen öğretmenler',
'schedule':'ders programı; haftalık program; ders programı yazdır; öğretmen programı; sınıf programı; ders dağıtımı; ders programım',
'duty':'nöbet programı; nöbet çizelgesi; nöbet listesi; nöbet yaz; nöbet dağıt; nöbetçi öğretmenler; nöbet yerleri; nöbet defteri; nöbet raporu',
'meeting-schedule':'toplantı çizelgesi; toplantı tarihi; toplantı planla; öğretmenler kurulu tarihi; toplantılar',
'calendar':'takvim; hatırlatıcı ekle; görev ekle; randevu; ajanda; etkinlik ekle',
'acad-calendar':'akademik takvim; iş günü takvimi; eğitim öğretim yılı takvimi; karne günü; okullar ne zaman kapanıyor; ara tatil tarihleri',
'notes':'notlarım; kendime not; kişisel not; not al; not defteri; yapılacaklar listesi; çizim yap',
'ogretmen-dosyasi':'öğretmen dosyası; kapak ve ayraç; dosya kapağı; ayraç; öğretmen dosyası formları; öğretmen evrak dosyası',
'form-sok':'şök; şube öğretmenler kurulu; şök tutanağı; şök toplantısı',
'form-zumre':'zümre; zümre toplantısı; zümre tutanağı; zümre raporu',
'tutanak':'tutanak; tutanak tut; olay tutanağı; kavga tutanağı; durum tutanağı; toplantı tutanağı',
'dilekce-olustur':'dilekçe; dilekçe yaz; dilekçe örneği; dilekçe oluştur; hazır dilekçe',
'ders-kesim':'ders kesim raporu; dönem sonu ders kesim; müfredat tamamlama raporu; yıl sonu ders kesimi',
'form-diger':'diğer evraklar; evrak kaydet; evrak ekle; öğretmenden alınan evrak; teslim alınan evrak',
'gezi':'gezi; gezi planı; gezi düzenle; gezi veli izin belgesi; gezi oluru; okul gezisi',
'etkinlik-izni':'etkinlik dilekçesi; sosyal etkinlik dilekçesi; etkinlik oluru; kulüp etkinliği izni; sınıf etkinliği izni; etkinlik onay sayısı; katılacak öğrenci listesi',
'sosyal-etkinlik':'sosyal etkinlikler kurulu; sosyal etkinlik planı; toplum hizmeti; etkinlik olur yazısı; sosyal etkinlik izin yazısı',
'form-kulup':'sosyal kulüp; kulüp evrakları; kulüp yıllık planı; kulüp tutanağı; kulüp raporu; kulüp üyeleri; kulüp öğrenci listesi; kulübüm',
'form-belirli':'belirli gün ve haftalar; belirli günler; anma programı; kutlama programı; pano görevi; belirli gün görevlileri; 29 ekim; 23 nisan; öğretmenler günü',
'dilimiz':'dilimizin zenginlikleri; atasözü; deyim; kelime çalışması; söz varlığı',
'oyun-nedir':'maarifin kalbinde oyun; oyun projesi; oyun yaklaşımı',
'oyun-aylik':'ayın oyunları; geleneksel çocuk oyunları; oyun nasıl oynanır; bahçe oyunları; teneffüste oynanacak oyun; çocuklara oyun; tekerleme',
'oyun-ilkokul':'ilkokul oyun yıllık planı; ilkokul oyun planı',
'oyun-ortaokul':'ortaokul oyun yıllık planı; ortaokul oyun planı',
'kudus-benim':'kudüs benim projesi; kudüs projesi; kudüs etkinlikleri',
'transport':'servisler; servis güzergahı; taşımalı öğrenciler; servis şoförü; servis plakası; servis öğrenci listesi; servis listesi; taşıma',
'bus-seats':'servis oturma planı; servis koltuk; serviste kim nerede oturuyor',
'food':'yemek menüsü; yemek listesi; aylık menü; yemek gir',
'food-audit':'yemek denetim formu; yemek denetimi; yemekhane denetimi; yemek kontrol çizelgesi',
'messages':'mesaj; mesaj gönder; mesaj at; öğretmene mesaj; veliye mesaj; grup mesajı; yazışma; sohbet',
'news':'haberler; meb haberleri; eğitim haberleri; son dakika',
'announcements':'duyuru; duyuru yap; duyuru yayınla; duyuruyu kim okudu; öğretmenlere duyur',
'polls':'anket; anket oluştur; oylama; oy ver',
'search':'arama; uygulamada ara; kişi ara',
'documents':'dökümanlar; dosyalar; dosya yükle; okul belgeleri; arşiv; paylaşılan dosyalar',
'pdf-images':'belge tara; belge tarayıcı; fotoğrafı pdf yap; resimden pdf; kamera ile tara; tarayıcı',
'pdf-merge':'pdf birleştir; pdf düzenle; pdf böl; pdf imzala; pdf sayfa sil; pdf döndür; pdf aç',
'checklists':'kontrol listeleri; kontrol listesi; yapılacak iş listesi; görev kontrol listem',
'folder-spine':'klasör sırtlığı; dosya sırtlığı; klasör etiketi; dosya etiketi',
'idareci-pano':'pano; idareci panosu; okulun anlık durumu; televizyon ekranı; şu an okulda kim nerede',
'teachers':'öğretmenler; öğretmen ekle; öğretmen bilgileri; öğretmen telefonu; öğretmen profili; öğretmen raporu; öğretmen kadrosu',
'staff':'personel; personeller; hizmetli; memur; personel ekle; işçi bilgileri; temizlik görevlisi',
'isg':'isg dosyası; iş sağlığı ve güvenliği; risk değerlendirmesi; iş kazası; kkd zimmet; talimatlar; çalışan temsilcisi',
'teftis':'teftiş; teftişe hazırlık; denetim; müfettiş; denetim kitabı; denetim soruları',
'brifing':'brifing dosyası; brifing; okul tanıtım dosyası; okul istatistikleri dosyası',
'acil-plan':'acil durum eylem planı; acil durum ekipleri; yangın tatbikatı; deprem tatbikatı; tatbikat; tahliye ekibi; afet planı; acil telefonlar',
'reports':'okul raporları; raporlar; rapor al; istatistik raporu; toplu rapor',
'committees':'kurul ve komisyonlar; komisyon; satın alma komisyonu; muayene kabul komisyonu; kurul üyeleri; komisyon görevlendirme',
'monthflow':'aylık yönetim akışı; bu ay yapılacak işler; aylık iş takvimi; ay ay işler; idarecinin aylık işleri',
'tasks':'periyodik işler; aylık tekrarlayan işler; her ay yapılan işler; tekrarlayan iş ekle',
'kat-plani':'kat planı; kroki; tahliye planı çiz; kaçış planı; yangın tüpü yerleri; okul krokisi',
'map':'harita; okulun konumu; yol tarifi; köy haritası',
'staff-leaves':'izin işlemleri; öğretmene izin yaz; izin gir; izin kaydet; rapor gir; sağlık raporu işle; raporlu öğretmen; mazeret izni; yıllık izin; izin kayıtları; refakat izni',
'puantaj':'puantaj; imza sirküsü; işçi puantajı; aylık puantaj; imza çizelgesi personel; işkur puantaj',
'dilekce-izin':'izin dilekçesi; öğretmen izin dilekçesi; izin almak; izin talebi; izin dilekçesi yaz; hizmetli izin dilekçesi',
'attendance':'personel devamsızlık çizelgesi; öğretmen devamsızlık çizelgesi; aylık devam çizelgesi; öğretmen devam takip',
'payroll':'maaş değişikliği; maaş değişikliği bildirimi; maaş; bordro değişikliği; aile yardımı değişikliği',
'ek-ders':'ek ders; ek ders onayı; ek ders ücreti; ek ders çizelgesi; ek ders excel',
'teacher-list-builder':'öğretmen listesi; öğretmen isim listesi; öğretmen imza listesi; öğretmen listesi yazdır',
'evrak':'evrak takibi; gelen evrak; giden evrak; resmi yazı takibi; evrak kayıt; dys yazısı',
'evrak-teslim':'evrak teslim imza çizelgesi; öğretmenden istenecek evraklar; öğretmenlerden evrak iste; evrak isteme listesi',
'evrak-teblig-donem1':'dönem sonu evrak teslimi tebliği; birinci dönem sonu evrak tebliği; dönem sonu istenen evraklar',
'evrak-teblig-sonu':'sene sonu evrak teslimi tebliği; yıl sonu evrak tebliği; yıl sonu istenen evraklar',
'teblig':'tebliğ tebellüğ; tebliğ imza sirküsü; resmi yazı tebliğ; öğretmenlere tebliğ; imza karşılığı duyur',
'ortak-teblig':'ortak sınav görevlendirme tebliği; gözetmen görevlendirme; ortak yazılı gözetmenleri',
'settings':'ayarlar; uygulama ayarları',
'school-info':'okul bilgileri; okulun adı; okul logosu; logoyu değiştir; müdür adı; okul adresi; kurum kodu; okul kurulumu; okul telefonu',
'holiday':'tatil modu; tatil ekle; planlı tatil; kar tatili gir; resmi tatil ekle; okulu tatil yap',
'guide':'kullanım kılavuzu; yardım; uygulama nasıl kullanılır; kılavuz',
'about':'uygulama hakkında; sürüm; hangi sürüm; yenilikler; uygulama sürümü'
};
const AYARLAR={
'settings:appearance':['Görünüm','tema değiştir; koyu tema; karanlık mod; açık tema; gece modu; görünümü değiştir; renkleri değiştir; canlı tema; cam tema'],
'settings:account':['Hesabım','şifremi değiştir; parola; hesabım; profilim; kullanıcı adım; çıkış yap; oturumu kapat'],
'settings:reminders':['Okul asistanı','hatırlatmaları kapat; asistan ayarları; baykuşu kapat; hatırlatma ayarları; bana hatırlatma'],
'settings:permissions':['İzinler','bildirim izni; bildirimler gelmiyor; konum izni; bildirimleri aç'],
'settings:sync':['Senkronizasyon','senkronizasyon; eşitleme; veriler gelmiyor; diğer cihazda görünmüyor'],
'settings:lesson-hours':['Ders Saatleri','ders saatleri; zil saatleri; zil saatini değiştir; öğle arası saati; teneffüs süresi'],
'settings:lesson-list':['Ders Listesi','ders listesi; ders ekle; haftalık ders saati sayısı; ders kısaltması'],
'settings:branch-list':['Branş Listesi','branş listesi; branş ekle; öğretmen branşları'],
'settings:users':['Kullanıcı İşlemleri','kullanıcı ekle; kullanıcı onayla; kullanıcılar; öğretmene hesap aç; öğretmenin şifresini sıfırla; onay bekleyen kullanıcı'],
'settings:roles':['Roller','roller; yetki ver; yetkiler; öğretmenlerin yetkisi; rol düzenle'],
'settings:statistics':['Kullanıcı İstatistikleri','kullanıcı istatistikleri; kim girdi; kimler kullanıyor; kullanım istatistiği; son giriş'],
'settings:social':['Sosyal Medya','sosyal medya; instagram adresi; facebook; okul web sitesi adresi'],
'settings:app':['Ana Sayfa','ana sayfa kartları; ana sayfa düzeni; ana sayfayı düzenle; kartların sırası; konum ayarı'],
'settings:storage':['Veriler','yedek al; yedekle; çevrimdışı kullanım; internetsiz kullan; yedekten geri yükle; veriler; depolama; şablon indir']
};
const norm=v=>String(v||'').toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ı/g,'i').replace(/['’]/g,' ').replace(/[^a-z0-9]+/g,' ').trim();
/* İşi anlatmayan sözcükler: hangi sayfanın istendiğini belirlemez. */
const DOLGU=/^(bir|bu|su|o|ve|ile|icin|de|da|ki|mi|mu|ne|neden|nasil|nerede|nereden|nereye|hangi|ben|bana|beni|benim|biz|bize|bizi|bizim|siz|sen|bi|cok|daha|en|her|artik|simdi|lutfen|yeni|tum|butun|olan|gibi|kadar|sonra|once|var|yok|uygun|ilgili|sayfa\w*|bolum\w*|ekran\w*|menu(su|sune|ye|den)?|uygulama(da|dan|nin|yi|ya|yla)?|lazim\w*|gerek\w*|ister\w*|istiyor\w*|istedi\w*|yap\w*|et(mek|mem|menin|tir\w*|sene|er|erim)?|ed(iyor|ecek|elim|erim|ebilir|er|in)\w*|olustur\w*|hazirla\w*|cikar\w*|cikart\w*|bak\w*|gor(mek|ebilir|uyor|ecegim|sem)\w*|goster\w*|ac(ar|sana|mak|alim|iver|ip|abilir)?\w{0,4}|gotur\w*|git\w*|gid\w*|yonlendir\w*|ulas\w*|bul\w*|gir(mek|ebilir|ecegim|iyor|erim|eyim)\w*|ekle\w*|kaydet\w*|yaz(dir\w*|mak|acagim|iyorum|arim|abilir\w*|alim|ayim)|indir\w*|al(mak|acagim|abilir\w*|ayim|mam|irim)|ver(mek|ecegim|ir)\w*|degis\w*|duzenle(mek|yecegim|yebilir|r|yelim)\w*|kullan(mak|abilir|aca|il|iyor|ma)\w*|musun\w*|misin\w*|miyim|muyum|yardim(ci)?|edin\w*|edil\w*|eder\w*|olur|olsun|olacak|olarak|hakkinda|tane|kisa|hizli|bugun|yarin)$/;
const kok=w=>w.replace(/^izn/,'izin').replace(/^sinavl/,'sinavl');
const sozcukler=t=>norm(t).split(' ').map(kok).filter(w=>w&&!DOLGU.test(w));
const KISA_EK=/^(lar|ler|lari|leri|larim|lerim|i|u|im|um|in|un|ini|unu|a|e|ta|te|tan|ten|da|de|dan|den|ya|ye|si|su|sini|sunu|larini|lerini|larimi|lerimi|umu|imi)$/;
function ayni(a,b){
  if(a===b)return 1;const k=a.length<=b.length?a:b,u=k===a?b:a;
  if(k.length<4)return u.startsWith(k)&&KISA_EK.test(u.slice(k.length))?.95:0;
  let n=0;while(n<k.length&&k[n]===u[n])n++;
  if(n===k.length)return u.length-k.length<=7?.95:.6;
  /* ünsüz yumuşaması ve farklı ek: kulüp/kulübü, çizelge/çizelgeyi */
  return n>=4&&n>=k.length-1?.85:n>=5&&n>=k.length-3&&u.length-n<=5?.75:0;
}
let dizin=null;
function kur(adlar){
  const l=[];
  const ek=(id,metin,ad)=>{const p=[...String(metin).split(';'),ad||''].map(sozcukler).filter(x=>x.length);l.push({id,p})};
  Object.entries(SAYFALAR).forEach(([id,m])=>ek(id,m,adlar?.[id]));Object.entries(AYARLAR).forEach(([id,[ad,m]])=>ek(id,m,ad));
  const say=new Map();l.forEach(s=>{new Set(s.p.flat().map(w=>w.slice(0,5))).forEach(w=>say.set(w,(say.get(w)||0)+1))});
  return{l,agirlik:w=>Math.log(1+l.length/(say.get(w.slice(0,5))||.7))};
}
/* Soruya en uygun sayfalar: [{id, puan}] puan 0–1. Her sayfanın en iyi uyan söz öbeği sayılır (hem sorunun hem öbeğin kapsanma payı). */
function esle(soru,adlar){
  dizin=dizin||kur(adlar);
  /* "6A nın listesi" → "sınıf listesi" */
  const n=norm(soru).replace(/\b\d{1,2} ?[a-z]\b( (nin|nun|in|un|ya|ye|yi|yu|da|de|dan|den|sinifi\w*|subesi\w*))?/g,' sinif '),q=[...new Set(sozcukler(n))];
  if(!q.length)return/^yardim\w*$/.test(n)?[{id:'guide',puan:1}]:/uygulama/.test(n)?/kullan|ogren/.test(n)?[{id:'guide',puan:1}]:/hakkinda/.test(n)?[{id:'about',puan:1}]:[]:[];
  const A=dizin.agirlik,tq=q.reduce((t,w)=>t+A(w),0);
  return dizin.l.map(s=>{
    let en=0;for(const p of s.p){
      let sq=0,sp=0;const kul=new Set();
      for(const w of q){let m=0,mi=-1;p.forEach((x,i)=>{const y=kul.has(i)?0:ayni(w,x);if(y>m){m=y;mi=i}});if(mi>=0){kul.add(mi);sq+=A(w)*m;sp+=A(p[mi])*m}}
      if(!sq)continue;const r=sq/tq,k=sp/p.reduce((t,w)=>t+A(w),0),f=1.8*r*k/(.8*k+r);if(f>en)en=f;
    }
    return{id:s.id,puan:en};
  }).filter(x=>x.puan>.28).sort((a,b)=>b.puan-a.puan);
}
return{SAYFALAR,AYARLAR,esle,sozcukler};
});
