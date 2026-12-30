// Okul Asistanı "Bana sorun": yanıtlar cihazdaki veriden gelir, ağ çağrısı yapılmaz.
const fs=require('fs'),assert=require('assert'),Q=require('../js/modules/okul-asistani-soru.js'),C=require('../js/modules/okul-asistani-core.js');
const v={now:new Date('2026-10-14T10:00'),tid:'t1',simdi:2,saatler:[1,2,3,4].map(i=>({saat:i,bas:`0${7+i}:30`,bit:`0${8+i}:10`.slice(-5)})),
ogretmenler:[{id:'t1',ad:'Ünal BALIK',brans:'Matematik'},{id:'t2',ad:'Elif ŞAHİN',brans:'Türkçe'},{id:'t3',ad:'Fatma ŞENOCAK',brans:'Sınıf'}],siniflar:[{id:'c1',ad:'5/A',ogretmenId:'t1'},{id:'c2',ad:'6/A',ogretmenId:'t2'}],
program:[{ogretmenId:'t1',gun:3,saat:1,sinif:'5/A',ders:'Matematik'},{ogretmenId:'t1',gun:3,saat:2,sinif:'6/A',ders:'Matematik'},{ogretmenId:'t1',gun:4,saat:3,sinif:'6/A',ders:'Matematik'},{ogretmenId:'t2',gun:4,saat:1,sinif:'6/A',ders:'Türkçe'}],
nobetler:[{tarih:'2026-10-14',ogretmenId:'t2',ad:'Elif ŞAHİN',yer:'Bahçe'},{tarih:'2026-10-20',ogretmenId:'t1',ad:'Ünal BALIK',yer:'Zemin Kat'}],
sinavlar:[{id:'s1',ders:'Matematik',siniflar:['6/A'],tarih:'2026-10-22',saat:'3'},{id:'s2',ders:'Türkçe',siniflar:['5/A'],tarih:'2026-10-23',saat:''}],
ogrenciler:[{id:'o1',ad:'Ahmet YILMAZ',no:'352',sinifId:'c2',sinif:'6/A'},{id:'o2',ad:'Zeynep KAYA',no:'12',sinifId:'c1',sinif:'5/A'}],belirli:[{ad:'Kızılay Haftası',bas:'2026-10-29',bit:'2026-11-04',ogretmenler:['t1']}],tatiller:[{tarih:'2026-10-28',ad:'Cumhuriyet Bayramı'},{tarih:'2026-10-29',ad:'Cumhuriyet Bayramı'}],
yemek:g=>g==='2026-10-14'?['Ezogelin','Pilav']:[],izinliler:g=>g==='2026-10-14'?[{ad:'Fatma ŞENOCAK'}]:[],kazanim:p=>[`${p.ders} kazanımı`],yonetici:false,hava:'Hava durumu: 18 derece, Açık.',eksikler:id=>id==='t1'?[{ad:'Zümre Toplantısı',alt:'3 gün gecikti',kala:-3},{ad:'Nöbet defteri doldurulmadı',alt:'',kala:null}]:id==='t2'?[{ad:'ŞÖK',alt:'2 gün kaldı',kala:2}]:[],sayfa:id=>({ad:id,alt:'',izin:!['transport','settings:users'].includes(id)})};
const b=s=>Q.yanitla(s,v).baslik,n=s=>Q.yanitla(s,v).satirlar;
assert.strictEqual(b('Ne zaman nöbetçiyim?'),'Nöbetiniz 20 Ekim Salı günü.');
assert.strictEqual(n('Bugün kim nöbetçi?')[0].ad,'Elif ŞAHİN');
assert.strictEqual(b('bu hafta nöbetim var mı'),'Bu hafta nöbetiniz yok.');
assert(b('Elif Şahin ne zaman nöbetçi').startsWith('Elif ŞAHİN nöbet'));
assert.strictEqual(b('Yarın hangi derslerim var?'),'Yarın 1 dersiniz var:');
assert.strictEqual(n('perşembe 6/A dersleri neler').length,2);
assert.strictEqual(b('6A matematiğe kim giriyor').includes('Ünal BALIK'),true);
assert.strictEqual(b('Elif Şahin şu an nerede?'),'Elif ŞAHİN şu an derste değil.');
assert.strictEqual(b('bugün boş saatlerim'),'Bugün boş saatleriniz:');
assert.strictEqual(b('6/A matematik yazılısı ne zaman'),'6/A Matematik yazılısı 22 Ekim Perşembe günü.');
assert.strictEqual(n('yaklaşan yazılılar').length,2);
assert.strictEqual(b('Bugün yemekte ne var?'),'Bugün yemekte: Ezogelin, Pilav.');
assert.strictEqual(b('yarın yemek ne'),'Yarın için yemek menüsü girilmemiş.');
assert.strictEqual(n('Bugün kim izinli?')[0].ad,'Fatma ŞENOCAK');
assert.strictEqual(b('5/A sınıf öğretmeni kim'),'5/A sınıfının öğretmeni Ünal BALIK.');
assert.strictEqual(b('Ahmet Yılmaz hangi sınıfta?').includes('6/A'),true);
assert.strictEqual(b('352 numaralı öğrenci kim').startsWith('Ahmet YILMAZ'),true);
assert.strictEqual(b('6/A mevcudu kaç'),'6/A sınıfında 1 öğrenci var.');
assert.strictEqual(n('ne zaman tatil')[0].alt,'28 Ekim Çarşamba – 29 Ekim Perşembe');
assert.strictEqual(n('6/A matematik kazanımı')[0].alt,'Matematik kazanımı');
assert.strictEqual(n('Oturma planı nasıl yapılır')[0].sayfa,'class-seats');
assert.strictEqual(n('dilekçe hazırlamak istiyorum')[0].sayfa,'dilekce-olustur');
assert.strictEqual(Q.yanitla('kuantum fiziği nedir',v).bos,true);
assert.strictEqual(Q.yanitla('Ahmet Yılmaz hangi sınıfta',{...v,ogrenciler:null}).bos,true,'Öğrenci yetkisi olmayana öğrenci bilgisi verilmez.');
/* yönlendirme */
const y=s=>Q.yanitla(s,v),sf=(s,id,ac)=>{const r=y(s);assert.strictEqual(r.satirlar[0]?.sayfa,id,`${s} → ${r.baslik} ${r.satirlar[0]?.sayfa}`);if(ac!==undefined)assert.strictEqual(!!r.ac,ac,`${s} açma`)};
sf('sınıf listesi oluşturmam lazım','student-list',true);sf('6/A sınıf listesi hazırla','student-list',true);assert.strictEqual(y('6/A sınıf listesi hazırla').satirlar[0].sinif.id,'c2');
sf('nöbet programını aç','duty',true);sf('yazılı tarihlerini nereden giriyorum','written');sf('ders programını yazdır','schedule',true);sf('yemek menüsünü gireceğim','food',true);
sf('öğrencinin fotoğrafını nasıl eklerim','students',false);sf('okulun logosunu değiştireceğim','school-info');sf('temayı koyu yap','settings:appearance');sf('yıllık planımı indirmek istiyorum','plans',true);
assert(y('servis güzergahlarını düzenlemek istiyorum').baslik.includes('hesabınıza açık değil'));
/* bilgi soruları sayfaya kaçmaz */
assert.strictEqual(b('yarın hangi derslere gireceğim'),'Yarın 1 dersiniz var:');assert.strictEqual(b('bugün nerede nöbetçiyim').includes('nöbetiniz yok'),true);
/* eksikler */
for(const s of['eksik evraklarım neler','Eksik evraklarım neler?','bekleyen işlerim','yapılacaklar neler','geciken raporlarım var mı','eksiklerim','bugün ne yapmam lazım','vermediğim evraklar neler'])assert.strictEqual(b(s),'2 eksik ya da bekleyen işiniz var, 1 tanesi gecikmiş:',s);
assert.strictEqual(b('hangi öğretmenlerin eksik evrakı var'),'Başka öğretmenlerin evrak durumunu yalnız okul yönetimi görebilir.');
const id=s=>Q.yanitla(s,{...v,yonetici:true,tid:''});
assert.strictEqual(id('hangi öğretmenlerin eksik evrakı var').satirlar.length,2);assert.strictEqual(id('Elif Şahin eksik evrakları').satirlar[0].ad,'ŞÖK');assert.strictEqual(id('hangi öğretmenlerin eksiği var?').satirlar.length,2);
assert.strictEqual(Q.yanitla('eksik evraklarım neler',{...v,eksikler:()=>[]}).baslik,'Uygulamadaki kayıtlara göre eksik evrakınız yok.');
assert(b('bugün hava nasıl').startsWith('Hava durumu'));
/* hitap */
assert.strictEqual(C.hitapli('Günaydın! Bugün nöbetçisiniz.','Sedat Bey'),'Günaydın Sedat Bey! Bugün nöbetçisiniz.');
assert.strictEqual(C.hitapli('Nöbet defterini doldurdunuz mu?','Fatma Hanım'),'Fatma Hanım, nöbet defterini doldurdunuz mu?');
assert.strictEqual(C.hitapli('İşiniz var.','Sedat Bey'),'Sedat Bey, işiniz var.');
assert.strictEqual(C.hitapli('Kızılay Haftası dosyası','Sedat Bey',true),'Sedat Bey, Kızılay Haftası dosyası');
assert.strictEqual(C.hitapli('Tamam, sonra hatırlatırım.',''),'Tamam, sonra hatırlatırım.');
for(const f of['okul-asistani.js','okul-asistani-core.js','okul-asistani-soru.js','okul-asistani-rehber.js'])assert(!/\bfetch\(|XMLHttpRequest|https?:\/\//.test(fs.readFileSync('js/modules/'+f,'utf8')),`${f} dışarıya veri göndermemeli.`);
assert(!fs.existsSync('js/modules/assistant.js'),'Öğrenci listesini dışarı gönderen eski sayfa kalmamalı.');
console.log('okul-asistani-soru: OK');
