/* Okul Asistanı — yenilik duyuruları ve sayfa önerileri (yalnız veri).
 * Yenilik: {id, tarih, kime:'ogretmen'|'idareci'|'' (herkes), sayfa: menü kataloğundaki sayfa kimliği}. Yeni özellik yayımlanınca en üste eklenir; 30 gün sonra gösterilmez. */
(function(g){
'use strict';
g.OkulAsistaniVeri=Object.freeze({
YENILIKLER:[
  {id:'tahta',tarih:'2026-12-30',kime:'',sayfa:'tahta',simge:'1f5a5',ad:'Tahtaya Gönder',metin:'Telefondaki fotoğrafı ve PDF’i akıllı tahtada açın, telefondan kumanda edin.'},
  {id:'mal-bildirim',tarih:'2026-12-30',kime:'',sayfa:'mal-bildirim',simge:'1f3e0',ad:'Mal Bildirim Formu',metin:'Bilgileriniz dolu gelir; tek kâğıda önlü arkalı yazdırın.'},
  {id:'harita-yeni',tarih:'2026-12-30',kime:'idareci',sayfa:'map',simge:'1f5fa',ad:'Harita yenilendi',metin:'Servis güzergâhları kendiliğinden çiziliyor; uydu görünümü de var.'},
  {id:'asistan-sayfa',tarih:'2026-12-30',kime:'',sayfa:'',simge:'1f4e2',ad:'Artık her sayfadayım',metin:'Takıldığınız sayfada bana dokunun; ne yapılacağını adım adım göstereyim.'},
  {id:'maas-form',tarih:'2026-12-30',kime:'idareci',sayfa:'payroll',simge:'1f4bc',ad:'Maaş Değişikliği yenilendi',metin:'Personel sayıları kayıtlardan gelir, bütün başlıklar düzenlenebilir.'},
  {id:'izin-dilekce',tarih:'2026-12-30',kime:'',sayfa:'dilekce-izin',simge:'270f',ad:'İzin dilekçesi hazırlayın',metin:'Öğretmenler de izin dilekçesini buradan hazırlayıp yazdırabilir.'},
  {id:'izin-pencere',tarih:'2026-12-30',kime:'idareci',sayfa:'staff-leaves',simge:'1f4c6',ad:'İzin İşlemleri yenilendi',metin:'Bütün izinler tek listede; ekleme ve düzenleme tek pencerede.'},
  {id:'evrak-ogretmen',tarih:'2026-12-30',kime:'idareci',sayfa:'form-diger',simge:'1f4c1',ad:'Evraklara öğretmen seçiliyor',metin:'Evraklar öğretmenin sayfasında ve raporunda da görünüyor.'},
  {id:'yazili-kart',tarih:'2026-12-30',kime:'',sayfa:'written',simge:'1f4dd',ad:'Yazılı Sınavlar yenilendi',metin:'Sınavlar tarih sırasında, takvim yaprağıyla görünüyor.'},
  {id:'sinav-analizi',tarih:'2026-12-28',kime:'ogretmen',sayfa:'sinav-analizi',simge:'1f4ca',ad:'Sınav Analizi',metin:'Puanları girin; kazanım analizi, grafikler ve çıktı hazır olsun.'}
],
ONERILER:[
  {sayfa:'sinav-analizi',kime:'ogretmen',simge:'1f4ca',ad:'Sınav Analizi',metin:'Soru ve kazanım analizini puanlardan kendisi hazırlar.'},
  {sayfa:'student-list',kime:'',simge:'1f4cb',ad:'Öğrenci Liste Oluşturucu',metin:'İstediğiniz sütunlarla sınıf listesi hazırlayıp yazdırın.'},
  {sayfa:'class-seats',kime:'ogretmen',simge:'1fa91',ad:'Sınıf Oturma Planı',metin:'Öğrencileri sıralara yerleştirip çıktısını alın.'},
  {sayfa:'veli-toplantisi',kime:'ogretmen',simge:'1f46a',ad:'Veli Toplantısı',metin:'Dilekçe, davet pusulası, tutanak ve imza sirküsü bir arada.'},
  {sayfa:'plans',kime:'ogretmen',simge:'1f4d6',ad:'Yıllık Plan',metin:'Bu haftanın kazanımlarını görün, planı indirin.'},
  {sayfa:'dilimiz',kime:'',simge:'1f4da',ad:'Dilimizin Zenginlikleri',metin:'Haftanın atasözü ve deyim çalışması hazır.'},
  {sayfa:'gezi',kime:'',simge:'1f68c',ad:'Gezi Planı',metin:'Gezi planı ve izin belgelerini tek yerden hazırlayın.'},
  {sayfa:'notes',kime:'',simge:'1f5d2',ad:'Notlarım',metin:'Metin, liste, çizim ve görselli kişisel not defteriniz.'},
  {sayfa:'idareci-pano',kime:'idareci',simge:'1f4c8',ad:'İdareci Panosu',metin:'Nöbet, izin ve sınıfların o anki durumu tek ekranda.'},
  {sayfa:'attendance',kime:'idareci',simge:'1f4c5',ad:'Personel Devamsızlık Çizelgesi',metin:'Aylık çizelge izinlerden ve programdan kendiliğinden dolar.'},
  {sayfa:'teftis',kime:'idareci',simge:'2611',ad:'Teftişe Hazırlık',metin:'Denetim sorularını işaretleyin, eksikleri görün.'},
  {sayfa:'pdf-merge',kime:'',simge:'1f4d1',ad:'PDF Araçları',metin:'PDF açın, imzalayın, birleştirin, bölün.'}
]});
})(window);
