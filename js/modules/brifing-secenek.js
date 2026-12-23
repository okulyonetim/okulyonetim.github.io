/* Koruk Asistan — Brifing Dosyası: açılır liste seçenekleri
 * Her alan için hazır seçenekler + uygulama kayıtları (öğretmen, ders, branş, servis güzergâhı, personel görevi) + önceki yıllarda o alana yazılanlar.
 * al(anahtar, ortam) → {l:[metin…], ayrac:''|'\n'|', '} ; ayrac doluysa birden çok seçenek işaretlenir ve bu ayraçla birleşir. Seçenek yoksa null.
 */
(function(global){
'use strict';
if(global.BrifingSecenek)return;
const L=(l,ayrac='')=>({l,ayrac}),SATIR='\n',VIRGUL=', ';
const SAYI=['Yok',...Array.from({length:20},(_,i)=>String(i+1))],ADET=Array.from({length:21},(_,i)=>String(i));
const METIN={
 ogrenim:L(['Tam gün','Sabahçı','Öğlenci','İkili öğretim','Tam gün - Taşımalı eğitim']),
 seviye:L(['İlkokul','Ortaokul','İlkokul-Ortaokul','Anaokulu-İlkokul','Anaokulu-İlkokul-Ortaokul']),
 dil:L(['İngilizce','Almanca','Fransızca','Arapça','İspanyolca','Rusça'],VIRGUL),
 amac:L(['Öğrencilerimizi millî, manevî ve ahlaki değerlerine bağlı, sorumluluk sahibi ve üretken bireyler olarak yetiştirmek.','Her öğrencinin ilgi, yetenek ve gelişim düzeyine uygun nitelikli eğitim almasını sağlamak.','Öğrencilerimizi bir üst öğrenime ve hayata hazırlamak.','Okul, aile ve çevre iş birliğiyle güvenli ve destekleyici bir öğrenme ortamı oluşturmak.'],SATIR),
 misyon:L(['Öğrencilerimizi temel bilgi, beceri ve değerlerle donatarak bir üst öğrenime ve hayata hazırlamak.','Düşünen, sorgulayan, üreten, vatanını ve milletini seven bireyler yetiştirmek.','Her öğrencinin güçlü yönlerini keşfettiği, eşit fırsatlar sunan bir eğitim ortamı sağlamak.']),
 vizyon:L(['Nitelikli eğitimi ve güçlü okul kültürüyle çevresine örnek olan bir okul olmak.','Öğrencilerinin akademik, sosyal ve kültürel alanlarda başarı gösterdiği, tercih edilen bir okul olmak.','Kendini sürekli yenileyen, bilimi ve değerleri birlikte esas alan bir okul olmak.']),
 deger:L(['Vatan ve millet sevgisi','Adalet ve eşitlik','Saygı ve sevgi','Sorumluluk ve öz denetim','Dürüstlük','Yardımlaşma ve dayanışma','Çevreye duyarlılık','Bilimsellik'],SATIR),
 ilke:L(['Eğitimde fırsat eşitliğini gözetmek','Öğrenciyi merkeze alan öğretim yapmak','Okul-aile iş birliğini güçlendirmek','Planlı ve verimli çalışmak','Kararları katılımcı anlayışla almak','Okul güvenliğini her zaman öncelikli tutmak'],SATIR),
 calisan:L(['Öğrenci merkezli eğitim ve öğretim yapmak','Öğrencileri birey olarak görüp onlara model olmak','Meslekî gelişimi sürekli kılmak','Veli ve paydaşlarla etkili iletişim kurmak','Kurum kültürüne ve etik ilkelere uygun davranmak','Ekip çalışmasına katkı sağlamak'],SATIR),
 ozellik:L(['Okulumuz taşıma merkezi okuldur; öğrencilerimiz çevre yerleşim yerlerinden taşınmaktadır.','İlkokul ve ortaokul aynı binada eğitim vermektedir.','Taşımalı öğrencilerimize öğle yemeği verilmektedir.','Okulumuzda her sınıf düzeyinde tek şube bulunmaktadır.','Okulumuzda destekleme ve yetiştirme kursları açılmaktadır.'],SATIR),
 kayitkabul:L(['İlköğretim kurumları yönetmeliğinde belirlenen kurallara bağlı olarak kayıtlarımız yapılmaktadır.','Kayıtlar adrese dayalı olarak e-Okul sistemi üzerinden yapılmaktadır.','Nakil ve geçişler e-Okul üzerinden mevzuata uygun yürütülmektedir.'],SATIR),
 yatili:L(['Okulumuzda yatılı pansiyon bulunmamaktadır.','Okulumuzda yatılı pansiyon bulunmaktadır.']),
 alan:L(['MEB’in belirlediği yıllık ve günlük planlar çerçevesinde belirlenen alanlar.','Millî Eğitim Bakanlığının haftalık ders çizelgelerinde yer alan dersler okutulmaktadır.']),
 guvenlik:L(['Okulumuzda personel eksikliğinden ötürü gece nöbeti tutulmamaktadır.','Okulumuzda güvenlik görevlisi bulunmaktadır.','Okulumuzda güvenlik görevlisi bulunmamaktadır.','Okul bina ve bahçesi güvenlik kamerasıyla izlenmektedir.','Gün içinde nöbetçi öğretmenler görev yapmaktadır.'],SATIR),
 lojman:L(['Okulumuza ait lojman bulunmamaktadır.','Okulumuza ait 1 lojman bulunmaktadır.','Okulumuza ait 2 lojman bulunmaktadır.']),
 kantin:L(['Okulumuzda kantin bulunmamaktadır.','Okulumuzda kantin bulunmaktadır.']),
 'p:kapasite':L(['Okulumuzda pansiyon bulunmamaktadır.']),'p:belletici':L(['Okulumuzda pansiyon bulunmadığından belletici öğretmen odası yoktur.',...ADET.slice(1,6)]),
 'p:yemekhane':L(['Yemekhane bulunmaktadır.','Yemekhane bulunmamaktadır.','Etüt salonu bulunmamaktadır.','Dinlenme salonu bulunmamaktadır.'],SATIR),'p:idari':L(['Pansiyon idari odası bulunmamaktadır.',...ADET.slice(1,6)]),
 's:bina':L(['Okul binası ile ilgili herhangi bir sorun yaşanmamaktadır.','Bahçe zemin düzenlemesine ihtiyaç vardır.','Çatı onarımına ihtiyaç vardır.','Isınma sisteminin bakıma ihtiyacı vardır.','Spor salonuna ihtiyaç vardır.','Boya ve badana ihtiyacı vardır.'],SATIR),
 's:ogretmen':L(['Öğretmen ve yöneticilerle ilgili herhangi bir sorun yaşanmamaktadır.','Bazı branşlarda öğretmen ihtiyacı görevlendirme ile karşılanmaktadır.','Rehber öğretmen ihtiyacı bulunmaktadır.','Bazı dersler branş dışı öğretmenlerce okutulmaktadır.'],SATIR),
 's:personel':L(['Okulumuzda kadrolu hizmetli personel bulunmamaktadır.','Hizmetli personel ihtiyacı bulunmaktadır.','Memur ihtiyacı bulunmaktadır.','Güvenlik görevlisi ihtiyacı bulunmaktadır.','Personelle ilgili herhangi bir sorun yaşanmamaktadır.'],SATIR),
 's:kontenjan':L(['Okulumuzda kontenjan problemi yoktur.','Sınıf mevcutları kontenjanın üzerindedir.']),
 's:kapasite':L(['Okulumuzun kapasitesi yeterlidir.','Derslik sayısı yetersizdir.','Boş derslikler farklı amaçlarla değerlendirilmektedir.'],SATIR),
 's:tasimali':L(['Taşımalı eğitimle ilgili herhangi bir sorun yaşanmamaktadır.','Kış aylarında yol koşulları nedeniyle servislerde gecikmeler yaşanmaktadır.','Servis araçlarının giriş ve çıkış saatlerinde aksamalar olmaktadır.','Bazı güzergâhlarda öğrenci sayısı araç kapasitesini aşmaktadır.','Servislerde rehber personel ihtiyacı bulunmaktadır.','Servis durağı ve bekleme alanı yetersizdir.','Öğle yemeği hizmetinde aksamalar yaşanmaktadır.','Taşımalı öğrenciler servis saatleri nedeniyle kurs ve etkinliklere katılamamaktadır.','Taşımalı öğrencilerin velileriyle iletişimde güçlük yaşanmaktadır.'],SATIR),
 's:diger':L(['Çözülemeyen başka sorun bulunmamaktadır.','Ulaşım ve yol koşullarından kaynaklı sorunlar yaşanmaktadır.','İnternet bağlantısı yetersiz kalmaktadır.'],SATIR),
 's:oneri':L(['Üst makamlara iletilen öneri bulunmamaktadır.','Hizmetli personel görevlendirilmesi talep edilmiştir.','Bakım ve onarım ödeneği talep edilmiştir.','Öğretmen ihtiyacının giderilmesi talep edilmiştir.','Talebimizle ilgili cevap beklenmektedir.'],SATIR),
 'b:uluslararasi':L(['Okulumuz uluslararası yarışmalarda herhangi bir başarı kazanamamıştır.']),
 'imza:unvan':L(['Okul Müdürü','Okul Müdürü V.','Müdür Yardımcısı','Müdür Yetkili Öğretmen'])
};
for(const k of ['derslik','kutuphane','atolye','spor','konferans','depo','sosyal'])METIN[k]=L(SAYI);
const BINA={yapi:['Betonarme','Yığma','Çelik','Prefabrik','Ahşap'],kat:['1','2','3','4','1+1','2+1','3+1','4+1'],isinma:['Kalorifer','Doğal gaz','Kömür','Soba','Klima','Elektrikli'],su:['Var','Yok']};
const LISTE={
 odalar:{ad:['Müdür Odası','Müdür Başyardımcısı Odası','Müdür Yardımcısı Odası','Memur Odası','Öğretmenler Odası','Rehberlik Servisi Odası','Hizmetli Odası','Arşiv'],s:ADET},
 teknoloji:{ad:['Bilgisayar Sayısı (İdari İşlerde kullanılan)','Bilgisayar Sayısı (Eğitimde kullanılan)','Yazıcı','Tarayıcı','Kesintisiz Güç Kaynağı (UPS)','Projeksiyon Cihazı','Fotoğraf Makinası','Kamera','Etkileşimli Tahta','Akıllı Tahta','Fotokopi Makinası','Ses Sistemi','Televizyon'],s:ADET},
 katlar:{ad:['Bodrum Kat','Zemin Kat','1.Kat','2.Kat','3.Kat'],idari:['✓','—'],sinif:['✓','—']}
};
const SECMELI=['Ahlak ve Yurttaşlık Eğitimi','Çevre Eğitimi ve İklim Değişikliği','Drama','Düşünme Eğitimi','Geleneksel Sanatlar','Görgü Kuralları ve Nezaket','Görsel Sanatlar','Halk Kültürü','Hukuk ve Adalet','Kur’an-ı Kerim','Kültür ve Medeniyetimize Yön Verenler','Masal ve Destanlarımız','Matematik ve Bilim Uygulamaları','Medya Okuryazarlığı','Müzik','Okuma Becerileri','Peygamberimizin Hayatı','Robotik Kodlama','Spor ve Fizikî Etkinlikler','Şehrimiz','Temel Dinî Bilgiler','Yabancı Dil','Yapay Zekâ Uygulamaları','Yazarlık ve Yazma Becerileri','Zekâ Oyunları'];
const tekil=l=>{const g=new Set();return l.map(x=>String(x??'').trim()).filter(x=>{const k=x.toLocaleLowerCase('tr');return x&&!g.has(k)&&g.add(k)})};
const sirali=l=>tekil(l).sort((a,b)=>a.localeCompare(b,'tr'));

const secmeliler=d=>sirali([...SECMELI,...d('dersler').filter(x=>/se[çc]meli/i.test(x))]);

/* ortam: {yil, bugun, ogretmenler:[{ad,yonetici}], dersler, branslar, gorevler, guzergahlar, gecmis(k)→önceki yıllarda yazılanlar} */
function al(k,o={}){
 const d=x=>Array.isArray(o[x])?o[x]:[],y=parseInt(o.yil,10)||new Date().getFullYear(),yillar=Array.from({length:40},(_,i)=>String(y+1-i)),ogr=[...d('ogretmenler').filter(t=>t.yonetici),...d('ogretmenler').filter(t=>!t.yonetici)].map(t=>t.ad);
 let s=METIN[k]||null,m;
 if(!s&&(m=/^L:([^:]+):\d+:(.+)$/.exec(k))){const [,ad,kol]=m,l=
  ad==='mudurler'?(kol==='ad'?ogr:yillar):ad==='bina'||ad==='pbina'?(kol==='yil'?yillar:BINA[kol]):ad==='secmeli+'?(kol==='c1'?secmeliler(d):kol==='c2'?ADET.slice(1,11):null):LISTE[ad]?.[kol]||(kol==='ad'?{'brans+':d('branslar'),'personel+':d('gorevler'),'yer+':d('guzergahlar')}[ad]:null);
  s=l?.length?L(l):null}
 else if(k==='hizmet')s=L(yillar);
 else if(/^secmeli:\d:ders$/.test(k))s=L(secmeliler(d),VIRGUL);
 else if(/^secmeli:\d:saat$/.test(k))s=L(ADET.slice(1,11));
 else if(k==='imza:ad')s=L(ogr.map(x=>x.toLocaleUpperCase('tr')));
 else if(k==='imza:tarih')s=L([o.bugun]);
 else if(k==='b:spor')s=L(['Bilek güreşi','Futbol','Voleybol','Atletizm','Masa tenisi','Satranç'].flatMap(x=>[`${o.yil} yılında ${x.toLocaleLowerCase('tr')} dalında il birinciliği.`,`${o.yil} yılında ${x.toLocaleLowerCase('tr')} dalında il ikinciliği.`]).concat('Okulumuzun spor alanında herhangi bir başarısı bulunmamaktadır.'),SATIR);
 else if(k==='b:sanat')s=L([`${o.yil} yılında resim yarışmasında il derecesi.`,`${o.yil} yılında şiir yarışmasında il derecesi.`,`${o.yil} yılında kompozisyon yarışmasında il derecesi.`,'Okulumuzun sanat alanında herhangi bir başarısı bulunmamaktadır.'],SATIR);
 else if(k==='b:ulusal')s=L(['Okulumuz ulusal yarışmalarda herhangi bir başarı kazanamamıştır.',`${o.yil} yılında TÜBİTAK proje yarışmasına katılım sağlanmıştır.`],SATIR);
 else if(k==='b:proje')s=L(['TÜBİTAK 4006 Bilim Fuarı','TÜBİTAK 4007 Bilim Şenliği','eTwinning','Beslenme Dostu Okul','Beyaz Bayrak','Sıfır Atık','Okulum Temiz','Dilimizin Zenginlikleri'],SATIR);
 if(!s)return null;
 const eski=typeof o.gecmis==='function'?o.gecmis(k)||[]:[],ayrik=s.ayrac?eski.flatMap(x=>String(x).split(s.ayrac===SATIR?SATIR:',')):eski,l=tekil([...s.l,...ayrik]);
 return l.length?{l,ayrac:s.ayrac}:null;
}
/* Çoklu alanda seçeneği ekler; zaten varsa çıkarır. */
const parcala=(v,ayrac)=>String(v||'').split(ayrac===SATIR?SATIR:',').map(x=>x.trim()).filter(Boolean);
function degistir(v,secenek,ayrac){if(!ayrac)return secenek;const l=parcala(v,ayrac),i=l.indexOf(secenek);if(i>=0)l.splice(i,1);else l.push(secenek);return l.join(ayrac)}
global.BrifingSecenek={al,degistir,parcala};
})(window);
