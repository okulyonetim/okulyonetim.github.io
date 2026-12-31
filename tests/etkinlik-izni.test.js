const assert=require('assert'),fs=require('fs'),vm=require('vm'),{execFileSync}=require('child_process');
const C=require('../js/modules/etkinlik-izni-core.js');
/* Türkçe ekler */
assert.deepStrictEqual(['Çok amaçlı salon','Kütüphane','Okul bahçesi','6/B sınıfı','Derslik'].map(C.yerde),['çok amaçlı salonunda','kütüphanesinde','bahçesinde','6/B sınıfında','dersliğinde']);
assert.deepStrictEqual(['Ayşe YILMAZ','Mehmet ÖZTÜRK','Ali KAYA'].map(C.tamlayan),['’ın','’ün','’nın']);
assert.strictEqual(C.belirtme('Satranç Turnuvası'),'nı');assert.strictEqual(C.belirtme('Mozaikler'),' etkinliğini');
assert.strictEqual(C.gun('2027-02-18'),'Perşembe');
assert.strictEqual(C.katilan([{sinif:'5/A'},{sinif:'6/B'},{sinif:'8/A'}]),'3 öğrenci (5, 6 ve 8. sınıflar)');assert.strictEqual(C.katilan([{sinif:'6/B'}]),'1 öğrenci (6/B)');
/* belgeler */
const duz=h=>h.replace(/<[^>]+>/g,' ').replace(/\s+/g,' '),ogr=n=>Array.from({length:n},(_,i)=>({no:i,ad:'A'+i,sinif:'6/B'})),b=(n,ek)=>({okul:'Demo Ortaokulu',yer:'DEMO KAYMAKAMLIĞI',mudur:'M',yil:'2026-2027',ogretmen:'Ayşe YILMAZ',sunan:'D',etkinlikler:[{...C.bosEtkinlik('a'),ad:'Satranç Turnuvası',tarih:'2027-02-18',bas:'14:00',bit:'15:20',yer:'Kütüphane',alt:'SP.4',ogrenciler:ogr(n)}],...ek});
const kd=duz(C.dilekce({tarih:'2027-02-08'},b(13,{kulup:'Satranç Kulübü'})));
assert(kd.includes('DEMO ORTAOKULU MÜDÜRLÜĞÜNE')&&kd.includes('Satranç Kulübünün 2026-2027')&&kd.includes('18.02.2027 Perşembe günü “Satranç Turnuvası” düzenlenmesi')&&kd.includes('SP.4 - Geleneksel')&&kd.includes('Listesi (1 Sayfa)'));
const ko=duz(C.olur({tarih:'2027-02-08'},b(13,{kulup:'Satranç Kulübü'})));
assert(ko.includes('“Satranç Turnuvası”nı 18.02.2027 Perşembe günü 14.00-15.20 saatleri arasında okulumuz kütüphanesinde')&&ko.includes('Ayşe YILMAZ’ın 08.02.2027')&&ko.includes('13 öğrencinin'));
assert(duz(C.olur({tarih:'',planDisi:true},b(1,{kulup:'X Kulübü'}))).includes('ek planlamaya alınması ve danışman öğretmenin'));
assert(duz(C.olur({tarih:''},b(1,{sinif:'6/B'}))).includes('Okulumuz 6/B Sınıfı Sorumlu Öğretmeni'));
{const x=b(90,{kulup:'X Kulübü'});x.etkinlikler.push({...x.etkinlikler[0],ogrenciler:ogr(5)});const h=C.dilekce({tarih:''},x);assert(duz(h).includes('Listeleri (3 Sayfa)'));assert.strictEqual(h.split('data-wb-sayfa').length-1,3,'80 öğrenciden sonrası yeni sayfaya geçer.')}
/* tek liste: aynı öğrenci bir kez yazılır, katılım farklıysa etkinlik numarası çıkar */
{const x=b(13,{kulup:'X Kulübü'});x.etkinlikler.push({...x.etkinlikler[0],ad:'Şenlik',ogrenciler:ogr(20)});
 const t=C.dilekce({tarih:'',liste:'tek'},x),d=C.dilekce({tarih:'',liste:'devam'},x),n=h=>h.split('KATILACAK ÖĞRENCİ LİSTESİ').length-1;
 assert(n(t)===1&&t.split('data-wb-sayfa').length===2&&duz(t).includes('Listesi (1 Sayfa)')&&duz(t).includes('öğrencilerin listesi ekte')&&duz(t).includes('Etkinlik')&&(t.match(/>A5</g)||[]).length===1);
 assert(n(d)===1&&!d.includes('data-wb-sayfa'),'Belgenin altında: yeni sayfa açılmaz.');
 assert(duz(C.olur({tarih:'',liste:'tek'},x)).includes('ekli listede adları'));assert.strictEqual(n(C.dilekce({tarih:'',liste:'ayri'},x)),2);}
assert.deepStrictEqual(C.eksikler({kapsam:'kulup',kulupId:'',etkinlikler:[C.bosEtkinlik('a')]}),['kulüp','adı','tarihi']);
/* öneriler: her kod gerçek bir alt hedefe karşılık gelir */
const o=JSON.parse(fs.readFileSync('data/kulup/etkinlikler.json','utf8')),kat=JSON.parse(fs.readFileSync('data/kulup/katalog.json','utf8'));
for(const k of kat.kulupler){assert(o[k.id]?.length>5,k.id);for(const [ay,ad,kod] of o[k.id])assert(ay&&ad&&(!kod||C.altMetin(kod)),`${k.id}: ${ad}`)}
/* aylık rapor tarihi bütün kulüplerde yalnız seçilen aya yazılır */
const w={console};w.window=w;vm.runInNewContext(fs.readFileSync('js/modules/kulup-core.js','utf8'),w);const K=w.KulupCore;
for(const k of kat.kulupler){
 const xml=execFileSync('python3',['-c',"import sys,zipfile;sys.stdout.buffer.write(zipfile.ZipFile(sys.argv[1]).read('word/document.xml'))",`assets/kulup/${k.id}/aylik-rapor.docx`],{maxBuffer:1<<28}).toString('utf8');
 const y=K.raporTarihleri(xml,['','04.01.2027']);assert.strictEqual(y.split('04.01.2027').length,2,k.id);assert(!K.bolumSec(y,[0]).includes('04.01.2027')&&K.bolumSec(y,[1]).includes('04.01.2027'),k.id);
}
/* kayıt noktaları */
const rd=p=>fs.readFileSync(p,'utf8'),shell=rd('js/core/shell-ui.js'),sw=rd('service-worker.js');
assert(shell.includes("name==='etkinlik-izni'")&&rd('js/core/app-nav.js').includes("['etkinlik-izni','Etkinlik Dilekçesi ve Oluru'"));
for(const f of ['js/modules/etkinlik-izni-core.js','js/modules/etkinlik-izni.js','data/kulup/etkinlikler.json'])assert(sw.includes(`./${f}`),f);
assert(rd('js/modules/dilekce.js').includes("x.tur!=='etkinlik'"),'Etkinlik kayıtları genel dilekçe listesine karışmaz.');
assert(rd('js/modules/kulup.js').includes("routeModule?.('etkinlik-izni'")&&rd('js/modules/sosyal-etkinlik.js').includes("routeModule?.('etkinlik-izni'"));
console.log('etkinlik izni: tamam');
