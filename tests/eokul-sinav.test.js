/* e-Okul sınav tarihleri metni → yazılı sınav takvimi */
const assert=require('assert'),C=require('../js/modules/eokul-sinav.js');
const sayfa=`Kurum İşlemleri Sınav Tarihleri 8. Sınıf / A Şubesi
8. Sınıf / A Şubesi Sınav ve Proje Tarihleri Listesi
24 adet kayıt listelenmiştir.
Sınıf/Şube\tDers Adı\tTür\tTarih
8. Sınıf / A Şubesi\tMATEMATİK\t1. Sınav\t05/11/2026
8. Sınıf / A Şubesi\tMATEMATİK\t2. Sınav\t04/01/2027
8. Sınıf / A Şubesi\tT.C. İNKILAP TARİHİ VE ATATÜRKÇÜLÜK\t2. Sınav\t12/01/2027
8. Sınıf / A Şubesi
SEÇMELİ KUR\`AN-I KERIM
2. Sınav
05/01/2027
8. Sınıf / A Şubesi\tTÜRKÇE\t1. Proje\t05/01/2027
8. Sınıf / A Şubesi\tYABANCI DİL\t2. Sınav\t11/01/2027
9. Sınıf / C Şubesi\tTÜRKÇE\t1. Sınav\t03/03/2027`;
const r=C.oku(sayfa);
assert.deepStrictEqual(r.satirlar.map(x=>[x.sinif,x.ders,x.no,x.tarih]),[['8A','MATEMATİK',1,'2026-11-05'],['8A','MATEMATİK',2,'2027-01-04'],['8A','T.C. İNKILAP TARİHİ VE ATATÜRKÇÜLÜK',2,'2027-01-12'],['8A','SEÇMELİ KUR`AN-I KERIM',2,'2027-01-05'],['8A','YABANCI DİL',2,'2027-01-11'],['9C','TÜRKÇE',1,'2027-03-03']],'Başlık ve proje satırları karışmaz; hücreler ayrı satırda da okunur.');
assert.strictEqual(r.proje,1);
assert.strictEqual(C.oku('').satirlar.length,0);
assert.strictEqual(C.dersYaz('SEÇMELİ KUR`AN-I KERIM'),"Seçmeli Kur'an-ı Kerim");
assert.strictEqual(C.dersYaz('T.C. İNKILAP TARİHİ VE ATATÜRKÇÜLÜK'),'T.C. İnkılap Tarihi ve Atatürkçülük');
const D=['Matematik','İngilizce','Beden Eğitimi','Türkçe','Din Kültürü','T.C. İnkılap Tarihi','Seçmeli Görgü Kuralları ve Nezaket'];
assert.strictEqual(C.dersBul('YABANCI DİL',D),'İngilizce');
assert.strictEqual(C.dersBul('BEDEN EĞİTİMİ VE SPOR',D),'Beden Eğitimi');
assert.strictEqual(C.dersBul('DİN KÜLTÜRÜ VE AHLAK BİLGİSİ',D),'Din Kültürü');
assert.strictEqual(C.dersBul('T.C. İNKILAP TARİHİ VE ATATÜRKÇÜLÜK',D),'T.C. İnkılap Tarihi');
assert.strictEqual(C.dersBul('SEÇMELİ GÖRGÜ KURALLARI VE NEZAKET',D),'Seçmeli Görgü Kuralları ve Nezaket');
assert.strictEqual(C.dersBul('SEÇMELİ MATEMATİK VE BİLİM UYGULAMALARI',D),'','Seçmeli ders, asıl dersle karışmaz.');
for(const a of['8-A','8/A','8A','8 - A','8. Sınıf / A Şubesi'])assert.strictEqual(C.sinifKey(a),'8A',a);
const v={siniflar:['8/A'],dersler:D,program:[{sinif:'8/A',ders:'Matematik'}],sinavlar:[
 {id:'a',ders:'Matematik',siniflar:'8/A',donem:'1. Dönem',yaziliSirasi:'1. Yazılı',tarih:'2026-11-05'},
 {id:'b',ders:'Matematik',siniflar:'8/A',donem:'1. Dönem',yaziliSirasi:'2. Yazılı',tarih:'2027-01-05'},
 {id:'c',ders:'İngilizce',siniflar:'7/A, 8/A',donem:'1. Dönem',yaziliSirasi:'2. Yazılı',tarih:'2027-01-12'},
 {id:'d',ders:'T.C. İnkılap Tarihi',siniflar:'8/A',donem:'1. Dönem',yaziliSirasi:'2. Yazılı',tarih:'2026-01-12'}]};
const e=C.esle(r.satirlar,v);
assert.deepStrictEqual(e.map(x=>x.durum),['ayni','degisti','yeni','yeni','elle','sinifyok'],'Geçen yılın kaydı değiştirilmez; çok sınıflı kayda dokunulmaz.');
assert.strictEqual(e[1].kayit.id,'b');assert(e[3].bilinmiyor);
assert.deepStrictEqual([e[2].donem,e[2].sira,e[5].donem],['1. Dönem','2. Yazılı','2. Dönem']);
console.log('eokul-sinav: tamam');
