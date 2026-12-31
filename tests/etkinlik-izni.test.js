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
/* e-Okul alanları: listeler ekrandakiyle aynı sayıda, yinelenen yok */
assert.deepStrictEqual(C.TEMALAR.map(t=>[t.kod,t.alt.length,t.kategori.length]),[['B',5,27],['DÇT',6,22],['KD',5,75],['S',5,59],['SP',5,84]]);
for(const t of C.TEMALAR){assert.strictEqual(new Set(t.kategori).size,t.kategori.length);assert(t.kategori.includes('Sosyal Sorumluluk')&&t.alt.every(a=>/(tir|tır|dir|dır)\.$/.test(a)),t.kod)}
assert.strictEqual(C.KURUMLAR.length,9);
/* birden çok gün */
{const x=b(3,{kulup:'X Kulübü'});x.etkinlikler[0].sonTarih='2027-02-20';x.etkinlikler[0].kulupAdlari=['X Kulübü','Y Kulübü'];
 assert(duz(C.dilekce({tarih:''},x)).includes('18.02.2027-20.02.2027 tarihlerinde “Satranç')&&duz(C.dilekce({tarih:''},x)).includes('X Kulübü, Y Kulübü')&&duz(C.olur({tarih:''},x)).includes('20.02.2027 tarihlerinde 14.00-15.20 saatleri'));
 const o=C.eokul({olurTarihi:'2027-02-10',olurSayisi:'123',ek1Sayi:'456'},x.etkinlikler)[0],m=Object.fromEntries(o.satirlar);
 assert(m['Etkinlik Türü']==='Okul Etkinliği'&&m['Bitiş Tarihi']==='20/02/2027'&&m['Ek-1 Onay Tarihi']==='10/02/2027'&&m['Ek-1 Onay Sayısı']==='456'&&m['Etkinlik Teması']==='Spor'&&m['Etkinliği Düzenleyen Kulüp(ler)']==='X Kulübü, Y Kulübü'&&!('Kurum-Kuruluş Adı' in m)&&o.siniflar[0][1].length===3);}
/* okul dışı bireysel etkinlik */
{const x=b(3,{sinif:'6/B'});Object.assign(x.etkinlikler[0],{kurum:C.KURUMLAR[2],kurumAdi:'Demo Belediyesi'});const k={tarih:'',eTur:'dis'},d=duz(C.dilekce(k,x)),o=duz(C.olur(k,x)),m=Object.fromEntries(C.eokul(k,x.etkinlikler)[0].satirlar);
 assert(d.includes('Demo Belediyesi tarafından 18.02.2027 Perşembe günü düzenlenen “Satranç Turnuvası” adlı etkinliğe okul dışı bireysel')&&!d.includes('13 üncü')&&o.includes('yazılı 3 öğrencinin, Demo Belediyesi')&&!o.includes('gözetim'));
 assert(m['Kurum-Kuruluş Adı']==='Demo Belediyesi'&&!('Etkinliği Düzenleyen Kulüp(ler)' in m));}
/* eski kayıt: yeni alanlar boş gelir */
{const e=C.temizEtkinlik({id:'a',ad:'X',tarih:'2027-01-01'});assert(e.sonTarih===''&&Array.isArray(e.kulupler)&&!e.kulupler.length);assert.deepStrictEqual(C.eksikler({kapsam:'sinif',sinifId:'1',etkinlikler:[{...e,sonTarih:'2026-12-31'}]}).length,1)}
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
