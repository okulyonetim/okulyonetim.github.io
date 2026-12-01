const assert=require('assert');
const fs=require('fs');
const vm=require('vm');
const src=fs.readFileSync('js/modules/food-menu.js','utf8');

const DATA={
  ogretmenler:[{id:'t1',ad:'Ayşe',soyad:'Yılmaz'},{id:'t2',ad:'Mehmet',soyad:'Kaya'},{id:'m1',ad:'Bilal',soyad:'Baykar',unvan:'Müdür'},{id:'y1',ad:'Sedat',soyad:'Karagöz',unvan:'Müdür Yardımcısı'}],
  servisler:[{id:'s1'},{id:'s2'}],
  /* 30 + 20 servisli; 5 öğrenci silinmiş servise, 5 öğrenci servissiz bağlı: sayıya girmez. */
  veliler:Array.from({length:60},(_,i)=>({id:'v'+i,servisId:i<30?'s1':i<50?'s2':i<55?'silinmis':''})),
  nobetYerleri:[{id:'p1',ad:'Bahçe'},{id:'p2',ad:'Okul Binası'}],
  nobetAtamalari:[
    {tarih:'2026-11-02',yerId:'p1',ogretmenId:'t1',ogretmenAdSoyad:'eski ad'},
    {tarih:'2026-11-02',yerId:'p2',ogretmenId:'t2'},
    {tarih:'2026-11-03',yerId:'p2',ogretmenId:'t2'}
  ],
  resmiTatiller:[{tarih:'2026-11-10',aciklama:'Atatürk’ü Anma'}],
  okulBilgileri:[{id:'ayarlar',il:'Elazığ',ilce:'Merkez',okulAdi:'Koruk İlk-Ortaokulu',mudurId:'m1'}],
  yemekMenuleri:[]
};
/* Ayarlar > Tatil Modu (ara tatil) merkezi kaynaktan gelir. */
const win={DutyHolidayModeSource:{holidayForDate:iso=>iso>='2026-11-16'&&iso<='2026-11-20'?{aciklama:'Ara Tatil'}:null},AppStore:{data:t=>DATA[t]||[],subscribe:()=>()=>{}},COL:{},addEventListener(){},console};
win.window=win;
vm.runInNewContext(src,win,{filename:'food-menu.js'});
const html=win.FoodMenuModule.auditBody('2026-11');

/* Ay iki sayfa; her sayfada iki hafta ve altta müdür yardımcısı (sol) ile müdür (sağ) imzası. */
assert.strictEqual((html.match(/<section class="fa-page"/g)||[]).length,2,'Ay 2 sayfaya sığmalı.');
assert.strictEqual((html.match(/<div class="fa-sig">/g)||[]).length,2,'Her sayfanın altında imza alanı olmalı.');
assert(html.indexOf('Sedat Karagöz')<html.indexOf('Bilal Baykar'),'Müdür yardımcısı solda, müdür sağda olmalı.');
/* Okul adı uygulamadan. */
assert(html.includes('ELAZIĞ İLİ - MERKEZ İLÇESİ - KORUK İLK-ORTAOKULU'),'Başlık okul bilgilerinden gelmeli.');
/* Hafta sonu satırı yok; iş günleri var. */
assert(!html.includes('01.11.2026')&&!html.includes('07.11.2026')&&!html.includes('08.11.2026'),'Hafta sonu satırı olmamalı.');
assert(html.includes('02.11.2026')&&html.includes('30.11.2026'),'İş günleri listelenmeli.');
const holRows=html.match(/<tr class="fa-hol">.*?<\/tr>/g)||[];
assert.strictEqual(holRows.length,6,'Resmî tatil (1) + ara tatil (5) renkli satır olmalı.');
assert(holRows.some(r=>r.includes('>ATATÜRK’Ü ANMA<'))&&holRows.filter(r=>r.includes('>ARA TATİL<')).length===5,'Satırda tatilin adı yazmalı.');
assert(holRows.every(r=>!/<td>\d+<\/td>/.test(r)),'Tatil satırında öğrenci sayısı boş olmalı.');
/* Öğrenci sayısı yalnız servise yerleşenler (50). */
assert(html.includes('<td>50</td>')&&!html.includes('<td>60</td>')&&!html.includes('<td>55</td>'),'Öğrenci sayısı servise yerleşenler olmalı.');
/* Bahçe nöbetçisi o günün atamasından (öğretmen kaydındaki güncel ad); bahçe dışı yer yazılmaz. */
assert(html.includes('<td class="ad">Ayşe Yılmaz</td>'),'Bahçe nöbetçisi yazılmalı.');
assert(!/02\.11\.2026[^]*?Mehmet Kaya/.test(html.split('03.11.2026')[0]),'Bina nöbetçisi bahçe sütununa yazılmamalı.');
/* Sütun başlıkları numara değil madde metni. */
assert(html.includes('Yemekler paslanmaz çelik-krom')&&html.includes('temizliği yapıldı mı?'),'Madde metinleri başlıkta olmalı.');
assert((html.match(/<svg class="fa-vt"/g)||[]).length===24&&html.includes('rotate(-90)'),'Madde başlıkları (her sayfada 12) dikey yazılmalı.');
assert(html.includes('<th>NÖBETÇİ ÖĞRETMEN</th>')&&!html.includes('ADI SOYADI'),'Sütun başlığı yalnız Nöbetçi Öğretmen olmalı.');
assert(html.includes('td.ad{font-size:8.5px!important;padding:0 1.5mm!important;text-align:left!important}'),'Nöbetçi isimleri sola dayalı olmalı.');
assert(/<i><\/i><b>Sedat Karagöz<\/b>/.test(html)&&/<i><\/i><b>Bilal Baykar<\/b>/.test(html),'İmza boşluğu isimlerin üstünde olmalı.');
/* Sayfa başına üst/alt boşluğu rapor motoru verir: yatay A4 ve kenarBosluk. */
assert(/FOOD_AUDIT_OPTS=\{yon:'yatay'[^}]*kenarBosluk:10/.test(src)&&src.includes('...FOOD_AUDIT_OPTS'),'Çıktı yatay ve kenar boşluklu olmalı.');
/* Her ay şekli 2 sayfa: 22-23 iş günlü aylar da. */
for(const k of ['2026-10','2026-12','2027-02','2027-03','2027-05']){
  assert.strictEqual((win.FoodMenuModule.auditBody(k).match(/<section class="fa-page"/g)||[]).length,2,k+' 2 sayfa olmalı.');
}
console.log('food-audit-monthly: OK');
