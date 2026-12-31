const fs=require('fs');
const vm=require('vm');
const assert=require('assert');
const JSZip=require('../assets/vendor/jszip.min.js');
const zip=require('./helpers/zip');

/* Sosyal Kulüpler: hazır kulüp kataloğu (data/kulup), mantık (kulup-core), Word çıktısı (kulup-dosya + assets/kulup/sablon), A4 önizleme (word-onizleme) ve kayıt noktaları. */
const J=x=>JSON.parse(JSON.stringify(x));
const dosyaAl=async u=>{const p=String(u).replace(/^\.\//,'');if(!fs.existsSync(p))return{ok:false,status:404};const b=fs.readFileSync(p);return{ok:true,status:200,arrayBuffer:async()=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)}};
const win={console,JSZip,Blob,URL,setTimeout,clearTimeout,fetch:dosyaAl};win.window=win;win.globalThis=win;vm.createContext(win);
['ogretmen-dosyasi-core','kulup-core','kulup-dosya','word-onizleme'].forEach(f=>vm.runInContext(fs.readFileSync(`js/modules/${f}.js`,'utf8'),win,{filename:f}));
const K=win.KulupCore,D=win.KulupDosya,O=win.OgretmenDosyasiCore,W=win.WordOnizleme;
/* TYMM biçimli paketler (PDF'ten hazırlanan Word şablonları; gönderilmeyen ayların raporları yıllık plandan): toplum hizmeti planı yok */
const TYMM=['matematik','cocuk-oyunlari'];

(async()=>{
/* ── katalog: kulüp başına data/kulup/{id}.json (özet bilgi, dönem/yıl sonu metinleri) + assets/kulup/{id}/*.docx (kulübün kendi evrakları) ── */
const katalog=JSON.parse(fs.readFileSync('data/kulup/katalog.json','utf8'));
const paketler=Object.fromEntries(katalog.kulupler.map(k=>[k.id,JSON.parse(fs.readFileSync(`data/kulup/${k.id}.json`,'utf8'))]));
assert.deepStrictEqual(J(katalog.kulupler.map(k=>k.id)),['afet-hazirlik','beyazay','cocuk-oyunlari','kizilay','matematik','saglikli-yasam','siberay','tabiat-yasanabilir-cevre','tarih-kulturel-miras','yasam-becerileri','yesilay'],'Enerji Verimliliği yerine Matematik, Çocuk Hakları yerine Çocuk Oyunları.');
assert(!fs.existsSync('assets/kulup/enerji-verimliligi')&&!fs.existsSync('assets/kulup/cocuk-haklari')&&!fs.existsSync('data/kulup/enerji-verimliligi.json')&&!fs.existsSync('data/kulup/cocuk-haklari.json'),'Kaldırılan kulüplerin evrakı kalmaz.');
for(const k of katalog.kulupler){
 const p=paketler[k.id];
 assert.strictEqual(p.id,k.id);assert.deepStrictEqual(J(k.sayilar),{aylik:p.aylar.length},`${k.id}: katalog sayıları`);assert(p.tema.ad&&p.yil===k.yil&&k.anahtar.length,`${k.id}: tema, yıl, eşleşme anahtarı`);
 {const duz=p.aylar.flatMap(a=>a.split('-'));assert.deepStrictEqual(J(duz),J(TYMM.includes(k.id)?K.AYLAR.slice(0,duz.length):K.AYLAR),`${k.id}: aylık raporlar Eylül'den başlayıp ay sırasıyla (birleşik rapor etiketi 'EYLÜL-EKİM' iki ayı kapsar; TYMM paketinde gelen aylar kadar).`)}
 assert.strictEqual(p.aylar.length,{'afet-hazirlik':9}[k.id]||10,`${k.id}: rapor sayısı (Afet'te Eylül–Ekim birleşik dokuz rapor; diğerleri Eylül–Haziran on rapor)`);
 if(k.id==='afet-hazirlik')assert.strictEqual(p.aylar[0],'EYLÜL-EKİM');
 assert.strictEqual(p.yilSonu.aylar.length,10);assert(p.yilSonu.aylar.every(a=>a.ay&&a.calisma),`${k.id}: yıl sonunda her ayın özeti dolu.`);
 if(['kizilay','afet-hazirlik',...TYMM].includes(k.id))assert(!p.yilSonu.b&&!p.yilSonu.c&&!p.yilSonu.d,`${k.id}: dosyada değerlendirme yazısı yok (Word’de noktalı satır kalır).`);
 else assert(p.yilSonu.b&&p.yilSonu.c&&p.yilSonu.d,`${k.id}: hazır değerlendirme metinleri gelir.`);
 /* kulübün kendi evrakları: paketin evraklar listesi = assets/kulup/{id}/ dosyaları (kademeye özel plan ek dosya) */
 const EVRAK_DOSYA={tuzuk:['tuzuk.docx'],plan:['yillik-plan.docx'],toplum:['toplum-hizmeti.docx'],aylik:['aylik-rapor.docx'],veli:['veli-izin.docx'],toplanti:K.TOPLANTILAR.map(t=>t.dosya)};
 assert.deepStrictEqual(J(p.evraklar),{matematik:['tuzuk','plan','aylik'],'cocuk-oyunlari':['tuzuk','plan','aylik','veli','toplanti']}[k.id]||['tuzuk','plan','toplum','aylik'],`${k.id}: evrak listesi`);
 assert.deepStrictEqual(fs.readdirSync(`assets/kulup/${k.id}`).sort(),[...p.evraklar.flatMap(e=>EVRAK_DOSYA[e]),...Object.values(p.planlar||{})].sort(),`${k.id}: kulübün evrakları paketteki listeyle aynı`);
 assert.strictEqual(p.kademe,{matematik:'ortaokul','cocuk-oyunlari':'ilkokul'}[k.id],`${k.id}: TYMM paketinin kademesi`);
 assert.deepStrictEqual(J(p.planlar||null),k.id==='yesilay'?{ortaokul:'yillik-plan-ortaokul.docx'}:null,`${k.id}: kademeye özel plan yalnız tanımlıysa kayıtlıdır`);
}
const paket=paketler.siberay;
assert.strictEqual(paket.tema.kod,'B');assert.strictEqual(paket.tema.ad,'Bilim');assert.strictEqual(paketler.beyazay.tema.ad,'Doğa-Çevre-Toplum');
assert.strictEqual(paket.donemSonu.aylar.length,5);assert(paket.donemSonu.b);assert.strictEqual(paketler.beyazay.donemSonu,null,'Dönem sonu dosyası gelmeyen kulüpte dönem raporu yıl sonu metinlerinden hazırlanır.');assert.strictEqual(paketler.kizilay.tema.ad,'Doğa-Çevre-Toplum');
/* kulübün evrakları kişisel bilgi taşımaz: ad, okul ve müdür {{ALAN}} olmalı (dosyayı indiren öğretmenin bilgileri başka kulüplere sızmaz) */
for(const k of katalog.kulupler){
 for(const f of fs.readdirSync(`assets/kulup/${k.id}`)){
  const d=zip.oku(fs.readFileSync(`assets/kulup/${k.id}/${f}`)),x=Object.keys(d).filter(n=>/^word\/(document|header\d*|footer\d*)\.xml$/.test(n)).map(n=>d[n].toString('utf8')).join('');
  const duz=[...x.matchAll(/<w:t(?: [^>]*)?>([^<]*)<\/w:t>/g)].map(m=>m[1]).join('').toLocaleLowerCase('tr');
  ['karagöz','baykar','koruk','remzi','15.12.2026'].forEach(a=>assert(!duz.includes(a),`${k.id}/${f}: kişisel bilgi (${a}) şablonda kalmamalı`));
  assert(!Object.keys(d).some(n=>n.endsWith('/')&&TYMM.includes(k.id)),`${k.id}/${f}: klasör girdisi yok`);
  assert(/\{\{[A-Z_]+\}\}/.test(x),`${k.id}/${f}: doldurulacak alan olmalı`);
 }
 assert(!/karagöz|baykar|koruk|remzi/i.test(fs.readFileSync(`data/kulup/${k.id}.json`,'utf8')),`${k.id}.json kişisel bilgi taşımaz`);
}

/* ── eşleşme ── */
assert.strictEqual(K.katalogBul({id:'a',ad:'Siberay'},katalog)?.id,'siberay');
assert.strictEqual(K.katalogBul({id:'a',ad:'Siberay Kulübü'},katalog)?.id,'siberay');
assert.strictEqual(K.katalogBul({id:'a',kulupAdi:'SİBERAY KULÜBÜ (TYMM)'},katalog)?.id,'siberay');
assert.strictEqual(K.katalogBul({id:'a',ad:'Beyazay Kulübü'},katalog)?.id,'beyazay');assert.strictEqual(K.katalogBul({id:'a',ad:'Beyaz Ay'},katalog)?.id,'beyazay');
assert.strictEqual(K.katalogBul({id:'a',ad:'Kızılay Kulübü'},katalog)?.id,'kizilay');assert.strictEqual(K.katalogBul({id:'a',ad:'KIZILAY'},katalog)?.id,'kizilay');
assert.strictEqual(K.katalogBul({id:'a',ad:'Yeşilay Kulübü'},katalog)?.id,'yesilay');assert.strictEqual(K.katalogBul({id:'a',ad:'YEŞİLAY'},katalog)?.id,'yesilay');assert.strictEqual(K.katalogBul({id:'a',ad:'Yeşil Ay Kulübü'},katalog)?.id,'yesilay');
assert.strictEqual(K.katalogBul({id:'a',ad:'Yaşam Becerileri Kulübü'},katalog)?.id,'yasam-becerileri');assert.strictEqual(K.katalogBul({id:'a',ad:'YAŞAM BECERİLERİ'},katalog)?.id,'yasam-becerileri');
assert.strictEqual(K.katalogBul({id:'a',ad:'Tarih ve Kültürel Miras Kulübü'},katalog)?.id,'tarih-kulturel-miras');assert.strictEqual(K.katalogBul({id:'a',ad:'TARİH VE KÜLTÜREL MİRAS'},katalog)?.id,'tarih-kulturel-miras');
assert.strictEqual(K.katalogBul({id:'a',ad:'Tabiat ve Yaşanabilir Çevre Kulübü'},katalog)?.id,'tabiat-yasanabilir-cevre');assert.strictEqual(K.katalogBul({id:'a',ad:'Matematik Kulübü'},katalog)?.id,'matematik');assert.strictEqual(K.katalogBul({id:'a',ad:'MATEMATİK'},katalog)?.id,'matematik');
assert.strictEqual(K.katalogBul({id:'a',ad:'Enerji Verimliliği Kulübü'},katalog),null,'Enerji Verimliliği kataloğdan çıktı (kulüp kaydı Matematik olarak adlandırılır ya da elle eşlenir).');
assert.strictEqual(K.katalogBul({id:'a',ad:'Çocuk Oyunları Kulübü'},katalog)?.id,'cocuk-oyunlari');assert.strictEqual(K.katalogBul({id:'a',ad:'ÇOCUK OYUNLARI'},katalog)?.id,'cocuk-oyunlari');assert.strictEqual(K.katalogBul({id:'a',ad:'Geleneksel Çocuk Oyunları Kulübü'},katalog)?.id,'cocuk-oyunlari');
assert.strictEqual(K.katalogBul({id:'a',ad:'Çocuk Hakları Kulübü'},katalog),null);assert.strictEqual(K.katalogBul({id:'a',ad:'Akıl ve Zekâ Oyunları'},katalog),null,'Yalnız “çocuk oyunları” sözcükleri birlikte eşleşir.');
assert.strictEqual(K.katalogBul({id:'k5',ad:'Enerji Verimliliği Kulübü'},katalog,{k5:'matematik'})?.id,'matematik','Adı değişmemiş kulüp elle eşlenir.');
assert.strictEqual(K.katalogBul({id:'a',ad:'Afet Hazırlık Kulübü'},katalog)?.id,'afet-hazirlik');assert.strictEqual(K.katalogBul({id:'a',ad:'AFET HAZIRLIK'},katalog)?.id,'afet-hazirlik');assert.strictEqual(K.katalogBul({id:'a',ad:'Afet Farkındalığı Kulübü'},katalog)?.id,'afet-hazirlik');
assert.strictEqual(K.katalogBul({id:'a',ad:'Sağlıklı Yaşam ve Fiziksel Aktivite Kulübü'},katalog)?.id,'saglikli-yasam');assert.strictEqual(K.katalogBul({id:'a',ad:'SAĞLIKLI YAŞAM'},katalog)?.id,'saglikli-yasam');assert.strictEqual(K.katalogBul({id:'a',ad:'Fiziksel Aktivite Kulübü'},katalog)?.id,'saglikli-yasam');
assert.strictEqual(K.katalogBul({id:'a',ad:'Satranç Kulübü'},katalog),null);
/* yıllık plan kademeye göre: yalnız ortaokul sınıflarındaki kulüp ortaokul planını alır */
assert.strictEqual(K.kulupKademesi([5,6,8]),'ortaokul');assert.strictEqual(K.kulupKademesi([1,4]),'ilkokul');assert.strictEqual(K.kulupKademesi([4,5]),'','Karışık kademe → genel plan');assert.strictEqual(K.kulupKademesi([]),'');assert.strictEqual(K.kulupKademesi([0,0]),'','Düzeyi bilinmeyen sınıf kademe sayılmaz');
assert.deepStrictEqual(J(K.planSecimi(paketler.yesilay,'ortaokul')),{dosya:'yillik-plan-ortaokul.docx',kademe:'ortaokul'});
assert.deepStrictEqual(J(K.planSecimi(paketler.yesilay,'ilkokul')),{dosya:'yillik-plan.docx',kademe:''});assert.deepStrictEqual(J(K.planSecimi(paketler.yesilay,'')),{dosya:'yillik-plan.docx',kademe:''});
assert.deepStrictEqual(J(K.planSecimi(paketler.beyazay,'ortaokul')),{dosya:'yillik-plan.docx',kademe:''},'Kademeye özel planı olmayan kulüp her zaman genel planı alır.');
assert.strictEqual(K.katalogBul({id:'a',ad:'Siberayan Kültür'},katalog)?.id,undefined,'Yalnız tam sözcük eşleşir.');
assert.strictEqual(K.katalogBul({id:'k9',ad:'Satranç'},katalog,{k9:'siberay'})?.id,'siberay','Elle eşleme önceliklidir.');
assert.strictEqual(K.kulupAdi('Siberay'),'Siberay Kulübü');assert.strictEqual(K.kulupAdi('Siberay Kulübü'),'Siberay Kulübü');assert.strictEqual(K.kulupYonelme('Siberay'),'Siberay Kulübüne');

/* ── yetki, üyeler, durum ── */
assert.strictEqual(K.kulupBenim({ogretmenIdler:['t1','t2']},'t2'),true);assert.strictEqual(K.kulupBenim({ogretmenIdler:['t1']},'t2'),false);assert.strictEqual(K.kulupBenim({ogretmenIdler:['t1']},''),false);
let durum=K.bosDurum();
K.ayarla(durum,'gorev:o1','Kulüp Başkanı',10);K.ayarla(durum,'gorev:o2','Sekreter',10);K.ayarla(durum,'gorev:o3','Başkan Yardımcısı',10);
const siniflar=[{id:'s1',ad:'5/A'},{id:'s2',ad:'6/B'},{id:'s3',ad:'10/A'}];
const veliler=[{id:'o1',ogrenciAdi:'Zeynep Demir',sinifId:'s2',kulupId:'k1'},{id:'o2',ogrenciAdi:'Mehmet Kaya',sinifId:'s1',kulupId:'k1'},{id:'o3',ogrenciAdi:'Ali Yılmaz',sinifId:'s1',kulupId:'k1'},{id:'o4',ogrenciAdi:'Başka',sinifId:'s1',kulupId:'k2'},{id:'o5',ogrenciAdi:'Ece Su',sinifId:'s3',kulupId:'k1'}];
const uyeler=K.uyeler('k1',veliler,siniflar,durum);
assert.deepStrictEqual(J(uyeler.map(u=>u.ad)),['Ali Yılmaz','Mehmet Kaya','Zeynep Demir','Ece Su'],'Sınıfa (sayısal), sonra ada göre sıralı; başka kulübün öğrencisi yok.');
assert.strictEqual(K.gorevAdi(uyeler,'baskan',durum,'baskan'),'Zeynep Demir','Başkan yardımcısı başkan sayılmaz.');assert.strictEqual(K.gorevAdi(uyeler,'baskan',durum,'baskanYrd',true),'Ali Yılmaz','Başkan yardımcısı görevinden gelir.');assert.strictEqual(K.gorevAdi(uyeler,'sekreter',durum,'sekreter'),'Mehmet Kaya');
K.ayarla(durum,'baskan','Elle Yazılan',11);assert.strictEqual(K.gorevAdi(uyeler,'baskan',durum,'baskan'),'Elle Yazılan','Elle yazılan alan öncelikli.');
const a=K.bosDurum(),b=K.bosDurum();K.ayarla(a,'x','eski',1);K.ayarla(a,'y','yalnız a',1);K.ayarla(b,'x','yeni',2);
const m=K.durumBirlestir(a,b);assert.strictEqual(K.deger(m,'x'),'yeni');assert.strictEqual(K.deger(m,'y'),'yalnız a');assert(K.durumAyni(m,K.durumBirlestir(b,a)));
assert.deepStrictEqual(J(K.durumTemizle({k:{ok:{v:'1',t:5},kotu:{v:'1'}}}).k),{ok:{v:'1',t:5}},'Zaman damgasız girdi atılır.');
assert.strictEqual(K.egitimYili(new Date(2026,9,1)),'2026-2027');assert.strictEqual(K.egitimYili(new Date(2027,5,1)),'2026-2027');
assert(/^kulup_k_1_2026_2027$/.test(K.durumAnahtari('k-1','2026-2027')));

/* ── Word çıktıları: üç kulüp (Siberay: tablolu/maddeli evraklar; Beyazay: 2 aylık plan, 5 sütunlu toplum hizmeti, maddesiz tüzük; Kızılay: iki aylık yıl sonu satırları, değerlendirme yazısız) ── */
const okul={okul:'Atatürk Ortaokulu',il:'Ankara',ilce:'Çankaya',mudur:'Ali Veli',yil:'2026-2027',danismanlar:['Ayşe Öğretmen'],kulup:{id:'k1',ad:'Siberay'},uyeler,paket};
K.ayarla(durum,'toplantiTarihi','2026-09-21',12);K.ayarla(durum,'toplantiYeri','Fen Laboratuvarı',12);K.ayarla(durum,'toplantiNo','2',12);
K.ayarla(durum,'toplanti:basi:tarih','2026-09-21',12);K.ayarla(durum,'toplanti:basi:saat','14:30',12);K.ayarla(durum,'toplanti:basi:yer','Fen Laboratuvarı',12);
K.ayarla(durum,'d1katilim:EYLÜL','24 öğrenci',12);K.ayarla(durum,'d1sonuc:EYLÜL','Başarılı',12);K.ayarla(durum,'d2katilim:MART','19 öğrenci',12);
K.ayarla(durum,'ygenel','Yıl sonu özel metni.',12);K.ayarla(durum,'denetleme1','Deniz Kurt',12);K.ayarla(durum,'inceleme','2027-01-15',12);K.ayarla(durum,'yRaporTarihi','2027-06-18',12);
const metin=x=>x.replace(/<w:br\/>/g,'\n').replace(/<\/w:p>/g,'\n').replace(/<[^>]+>/g,'').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>');
function dengeli(xml,ad){
 const st=[];for(const t of xml.match(/<[^>!?][^>]*>/g)||[]){if(/\/>$/.test(t))continue;const n=/^<\/?([A-Za-z0-9:_.-]+)/.exec(t)[1];if(t[1]==='/'){assert.strictEqual(st.pop(),n,`${ad}: kapanış etiketi uyumsuz (${n})`)}else st.push(n)}
 assert.strictEqual(st.length,0,`${ad}: açık etiket kaldı`);
}
async function uretK(bag,kod,girdi){
 const {blob,ad}=await D.olustur(kod,bag,girdi);const dosyalar=zip.oku(Buffer.from(await blob.arrayBuffer()));
 const xml=dosyalar['word/document.xml'].toString('utf8');
 return{ad,xml,metin:metin(xml),dosyalar};
}
const sayfaSonlari=xml=>(xml.match(/<w:br w:type="page"\/>/g)||[]).length;
async function kulupSinamasi(id,ad,kulupRe){
 const pk=paketler[id],b0={...okul,paket:pk,kulup:{id:'k1',ad},durum};
 const uret=(kod,girdi,bag=b0)=>uretK(bag,kod,girdi);
 const sonuc={};
 for(const bl of K.BELGELER.filter(b=>K.evrakVar(pk,b.k))){
  const girdi=bl.k==='donem'||bl.k==='denetleme'?{donem:1}:{};
  const o=sonuc[bl.k]=await uret(bl.k,girdi);
  assert(/^[A-Za-z0-9_.-]+\.docx$/.test(o.ad),`${id}/${bl.k}: dosya adı ASCII olmalı (${o.ad})`);assert(o.ad.startsWith(`${ad.replace(/ı/g,'i').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ /g,'_')}_`),`${id}/${bl.k}: dosya adı kulüple başlar (${o.ad})`);
  for(const dosya of Object.keys(o.dosyalar).filter(n=>/^word\/(document|header\d*|footer\d*)\.xml$/.test(n))){
   const x=o.dosyalar[dosya].toString('utf8');
   assert(!/\{\{|\}\}|\[\[|\]\]/.test(x),`${id}/${bl.k}/${dosya}: doldurulmamış alan kaldı`);dengeli(x,`${id}/${bl.k}/${dosya}`);
  }
  /* A4 ve her bölümde üst/alt boşluk ≥ 15 mm (851 twip) */
  const sayfalar=[...o.xml.matchAll(/<w:pgSz[^>]*w:w="(\d+)"[^>]*w:h="(\d+)"[^>]*\/>/g)];assert(sayfalar.length,`${id}/${bl.k}: sayfa boyutu`);
  const a4=(v,hedef)=>Math.abs(Number(v)-hedef)<=2;
  sayfalar.forEach(([,w,h])=>assert((a4(w,11906)&&a4(h,16838))||(a4(w,16838)&&a4(h,11906)),`${id}/${bl.k}: A4 olmalı (${w}x${h})`));
  const kenarlar=[...o.xml.matchAll(/<w:pgMar([^>]*)\/>/g)];assert(kenarlar.length,`${id}/${bl.k}: kenar boşlukları`);
  kenarlar.forEach(([,k])=>{const ust=Number(/w:top="(-?\d+)"/.exec(k)[1]),alt=Number(/w:bottom="(-?\d+)"/.exec(k)[1]);assert(ust>=851&&alt>=851,`${id}/${bl.k}: üst/alt boşluk en az 15 mm olmalı (${ust}/${alt})`)});
  /* ortak alanlar: okul adı ve kulüp adı */
  assert(/Atatürk Ortaokulu|ATATÜRK ORTAOKULU/.test(o.metin),`${id}/${bl.k}: okul adı`);
  assert(kulupRe.test(o.metin),`${id}/${bl.k}: kulüp adı`);
 }
 const t=k=>sonuc[k].metin;
 /* kulübün kendi evrakları: müdür ve danışman adı uygulamadan (Siberay'ın toplum hizmeti planında danışman alanı yok) */
 for(const k of ['tuzuk','plan','toplum'].filter(x=>sonuc[x]))assert(t(k).includes('Ali VELİ'),`${id}/${k}: müdür adı`);
 for(const k of ['toplum','veli'].filter(x=>!K.evrakVar(pk,x)))await assert.rejects(()=>D.olustur(k,b0,{}),/evrakı yok/,`${id}/${k}: pakette olmayan evrak`);
 for(const k of ['tuzuk','plan'])assert(t(k).includes('Ayşe ÖĞRETMEN'),`${id}/${k}: danışman adı`);
 /* tutanak: davet + tutanak + karar (3 bölüm), girilen toplantı bilgileri. Kulübün kendi toplantıları varsa: dilekçe + tutanak + katılımcı imza çizelgesi */
 assert.strictEqual((sonuc.tutanak.xml.match(/<w:pageBreakBefore\/>/g)||[]).length,2,'Tutanak 3 bölüm.');
 assert(t('tutanak').includes('21.09.2026')&&t('tutanak').includes('Fen Laboratuvarı'));assert(t('tutanak').includes('Elle Yazılan')&&t('tutanak').includes('Mehmet Kaya'),'Kulüp temsilcisi / başkan elle yazılandan, sekreter üye görevinden gelir.');
 if(K.kulubunToplantilari(pk)){
  assert(t('tutanak').includes('saat 14.30’da Fen Laboratuvarı adlı yerde'),'Davet: saat okunuşuna göre ekle yazılır.');
  assert(/SENE BAŞI TOPLANTISI TUTANAĞI/.test(t('tutanak'))&&t('tutanak').includes('KATILIMCI İMZA ÇİZELGESİ'),'Kulübün sene başı toplantısı.');
  assert(t('tutanak').includes('kulüp başkanlığına Elle Yazılan, başkan yardımcılığına Ali Yılmaz, kulüp sekreterliğine Mehmet Kaya seçilmiştir'),'Seçim kararı görevlerden yazılır.');
  const imz=sonuc.tutanak.xml.slice(sonuc.tutanak.xml.indexOf('KATILIMCI İMZA ÇİZELGESİ'));assert((imz.match(/<w:tr[ >]/g)||[]).length>=25&&metin(imz).includes('Zeynep Demir')&&metin(imz).includes('Başkan Yardımcısı'),'İmza çizelgesi üyelerle ve en az 24 satırla.');
  assert(sonuc.tutanak.ad.includes('Sene_Basi_Toplantisi_Tutanagi'),sonuc.tutanak.ad);
 }
 /* üye listesi: sıralı öğrenciler, en az 25 satır */
 {const x=t('uyeler'),sira=['Ali Yılmaz','Mehmet Kaya','Zeynep Demir','Ece Su'].map(n=>x.indexOf(n));assert(sira.every(i=>i>=0)&&sira.every((v,i)=>!i||v>sira[i-1]),'Üyeler sınıf ve ada göre sıralı yazılır.');
  assert((sonuc.uyeler.xml.match(/<w:tr[ >]/g)||[]).length>=26,'Başlık + en az 25 satır.');assert(x.includes('Elle Yazılan'),'Başkan elle yazılan alandan.');}
 /* aylık raporlar: bütün aylar tek dosyada = her rapor bir bölüm (rapor sayısı−1 sayfa sonu); tek rapor = 1 rapor, sayfa sonu yok */
 {const hepsi=sonuc.aylik,ay1=pk.aylar[0].split('-')[0],ay2=pk.aylar[1],ay3=pk.aylar[2],son=pk.aylar[pk.aylar.length-1],ascii=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'');assert.strictEqual(sayfaSonlari(hepsi.xml),pk.aylar.length-1,`${id}: bütün aylar ${pk.aylar.length} rapor`);
  const ekim=await uret('aylik',{aylar:[ay2]}),EK=TYMM.includes(id)?K.buyuk(ekim.metin):ekim.metin;assert.strictEqual(sayfaSonlari(ekim.xml),0);assert(EK.includes(ay2)&&!EK.includes(ay3)&&!EK.includes(ay1)&&ekim.ad.endsWith(`_${ascii(ay2).replace(/-/g,'_')}.docx`),`${id}: yalnız ekim raporu`);
  const iki=await uret('aylik',{aylar:[pk.aylar[0],son]});assert.strictEqual(sayfaSonlari(iki.xml),1,`${id}: seçilen iki rapor`);assert(K.buyuk(iki.metin).includes(ay1)&&K.buyuk(iki.metin).includes(son.split('-')[0]));
  assert(hepsi.xml.length>ekim.xml.length*1.5,'Bütün aylar tek ay raporundan çok daha uzun.');
  await assert.rejects(()=>D.olustur('aylik',b0,{aylar:['TEMMUZ']}),/rapor bulunamadı/);}
 /* dönem sonu: dönemin ayları + katılım/sonuç; yıl sonu: 10 ay + özel metin */
 assert(t('donem').includes('EYLÜL')&&t('donem').includes('OCAK')&&!t('donem').includes('HAZİRAN'));assert(t('donem').includes('24 öğrenci')&&t('donem').includes('Başarılı')&&t('donem').includes('1. Dönem'));
 assert(t('donem').includes((pk.donemSonu||pk.yilSonu).b.slice(0,30)),'Kazanımlar hazır metinle gelir.');
 assert(t('donem').includes(pk.yilSonu.aylar[0].calisma.slice(0,25)),'Ay özeti kulüp kataloğundan gelir.');
 {const d2=await uret('donem',{donem:2});assert(d2.metin.includes('HAZİRAN')&&d2.metin.includes('ŞUBAT')&&!d2.metin.includes('EYLÜL'));assert(d2.metin.includes('19 öğrenci')&&!d2.metin.includes('24 öğrenci'),'Katılım dönem başına ayrı tutulur.');assert(d2.ad.endsWith('_2_Donem.docx'));}
 K.AYLAR.forEach(ay=>assert(t('yil').includes(ay),`Yıl sonu ${ay}`));assert(t('yil').includes('Yıl sonu özel metni.')&&(!pk.yilSonu.b||!t('yil').includes(pk.yilSonu.b.slice(0,30))),'Öğretmenin yazdığı değerlendirme hazır metnin yerine geçer.');assert(t('yil').includes('18.06.2027'));
 /* denetleme */
 assert(t('denetleme').includes('1. Dönem')&&t('denetleme').includes('15.01.2027')&&t('denetleme').includes('Deniz Kurt'));
 {const dn=await uret('denetleme',{donem:2});assert(dn.metin.includes('2. Dönem')&&!dn.metin.includes('1. Dönem /'));}
 return sonuc;
}
const si=await kulupSinamasi('siberay','Siberay Kulübü',/Siberay|S[Iİ]BERAY/);
const by=await kulupSinamasi('beyazay','Beyazay Kulübü',/Beyazay|BEYAZAY/);
const kz=await kulupSinamasi('kizilay','Kızılay Kulübü',/Kızılay|KIZILAY/);
const ye=await kulupSinamasi('yesilay','Yeşilay Kulübü',/Yeşilay|YEŞİLAY/);
const yb=await kulupSinamasi('yasam-becerileri','Yaşam Becerileri Kulübü',/Yaşam Becerileri|YAŞAM BECERİLERİ/);
const tk=await kulupSinamasi('tarih-kulturel-miras','Tarih ve Kültürel Miras Kulübü',/Tarih ve Kültürel Miras|TARİH VE KÜLTÜREL MİRAS/);
const tb=await kulupSinamasi('tabiat-yasanabilir-cevre','Tabiat ve Yaşanabilir Çevre Kulübü',/Tabiat ve Yaşanabilir Çevre|TABİAT VE YAŞANABİLİR ÇEVRE/);
const ma=await kulupSinamasi('matematik','Matematik Kulübü',/Matematik Kulübü|MATEMATİK KULÜBÜ/);
const af=await kulupSinamasi('afet-hazirlik','Afet Hazırlık Kulübü',/Afet Hazırlık|AFET HAZIRLIK/);
const co=await kulupSinamasi('cocuk-oyunlari','Çocuk Oyunları Kulübü',/Çocuk Oyunları Kulübü|ÇOCUK OYUNLARI KULÜBÜ/);
const sg=await kulupSinamasi('saglikli-yasam','Sağlıklı Yaşam ve Fiziksel Aktivite Kulübü',/Sağlıklı Yaşam ve Fiziksel Aktivite|SAĞLIKLI YAŞAM VE FİZİKSEL AKTİVİTE/);
/* Afet Hazırlık: aylık rapor iki aylık birleşik (Eylül–Ekim) → dokuz rapor; etiket, dosya adı ve yıl sonu ay satırları */
{assert.strictEqual(K.baslikHarfi('EYLÜL-EKİM'),'Eylül-Ekim');assert.strictEqual(K.baslikHarfi('EKİM'),'Ekim');assert.strictEqual(K.baslikHarfi('ortaokul'),'Ortaokul');
 assert.strictEqual(af.aylik.metin.split('AYLIK ÇALIŞMA RAPORU').length-1,9,'Afet Hazırlık: dokuz aylık rapor.');
 const r=await uretK({...okul,durum,paket:paketler['afet-hazirlik'],kulup:{id:'k1',ad:'Afet Hazırlık Kulübü'}},'aylik',{aylar:['EYLÜL-EKİM']});
 assert(/\(\s*EYLÜL-EKİM\s*\)/.test(r.metin)&&!/KASIM/.test(r.metin)&&r.ad.endsWith('_EYLUL_EKIM.docx'),`Birleşik rapor tek dosya olarak iner (${r.ad}).`);
 const y=paketler['afet-hazirlik'].yilSonu.aylar;assert(y.length===10&&y.every(a=>a.calisma&&!/\n/.test(a.calisma)),'Afet: iki aylık satırlar ay ay açılır, her ayın tek satırlık özeti vardır.');
 assert.strictEqual(y.find(a=>a.ay==='EYLÜL').calisma,y.find(a=>a.ay==='EKİM').calisma,'Birleşik raporun özeti iki ayda da yer alır.');}
/* Matematik (ortaokul, Bilim): on aylık rapor (Eylül–Kasım gönderilen raporlar, Aralık–Haziran yıllık plandan), tüzük, yıllık plan; toplum hizmeti planı ve veli izin belgesi yok */
{const pm=paketler.matematik;assert.deepStrictEqual(J(pm.tema),{kod:'B',ad:'Bilim'});
 assert.strictEqual((ma.aylik.metin.match(/Faaliyet ayı:/g)||[]).length,10,'Matematik: on aylık rapor.');
 {const ar=await uretK({...okul,durum,paket:pm,kulup:{id:'k1',ad:'Matematik Kulübü'}},'aylik',{aylar:['ARALIK']}),hz=await uretK({...okul,durum,paket:pm,kulup:{id:'k1',ad:'Matematik Kulübü'}},'aylik',{aylar:['HAZİRAN']});
  assert(ar.metin.includes('Faaliyet ayı: Aralık 2026')&&ar.metin.includes('Rapor no: 4')&&ar.metin.includes('Okul Bütçesi Problemi')&&ar.metin.includes('B / B.3')&&ar.metin.includes('Tutum, Yatırım ve Türk Malları Haftası (12-18 Aralık)')&&ar.metin.includes('ARALIK AYI ÖZETİ'),'Aralık raporu yıllık plandan: etkinlik, alt hedef, belirli gün.');
  assert(hz.metin.includes('Faaliyet ayı: Haziran 2027')&&hz.metin.includes('Rapor no: 10')&&hz.metin.includes('Yıl Sonu Problem Seçkisi')&&hz.metin.includes('HAZİRAN AYI ÖZETİ')&&hz.metin.includes('Rapor tarihi: …/…/2027')&&hz.metin.includes('Sene sonu kulüp toplantısı yapılmış'),'Haziran raporu: sene sonu toplantısı, 2027 tarihi.');}
 const r=await uretK({...okul,durum,paket:pm,kulup:{id:'k1',ad:'Matematik Kulübü'}},'aylik',{aylar:['KASIM']});
 assert(r.metin.includes('Faaliyet ayı: Kasım 2026')&&r.metin.includes('Rapor no: 3')&&r.metin.includes('Harezmi ve Cebirin Doğuşu')&&!r.metin.includes('Eylül 2026')&&r.ad.endsWith('_KASIM.docx'),`Kasım raporu (${r.ad})`);
 assert(r.metin.includes('ATATÜRK ORTAOKULU MÜDÜRLÜĞÜNE')&&r.metin.includes('Ayşe ÖĞRETMEN')&&!r.metin.includes('UYGUNDUR')&&!r.metin.includes('Ali VELİ'),'Okul ve danışman uygulamadan; müdür onay bölümü varsayılan olarak yok.');
 {const d2=K.bosDurum();K.ayarla(d2,'mudurOnay','1');const ro=await uretK({...okul,durum:d2,paket:pm,kulup:{id:'k1',ad:'Matematik Kulübü'}},'aylik',{aylar:['KASIM']});
  assert(ro.metin.includes('UYGUNDUR')&&ro.metin.includes('Ali VELİ'),'Müdür onayı açılınca bölüm ve müdür adı gelir.');}
 assert(ma.plan.metin.includes('MATEMATİK KULÜBÜ YILLIK ÇALIŞMA PLANI (ORTAOKUL)')&&ma.plan.metin.includes('ETKİNLİK KAYNAK, GÜVENLİK VE KAVRAM TABLOSU')&&ma.plan.metin.includes('Pi Günü Etkinlikleri'),'Plan: iki tablo.');
 assert(/w:orient="landscape"/.test(ma.plan.xml),'Yıllık plan yatay A4.');
 assert(ma.tuzuk.metin.includes('MATEMATİK KULÜBÜ ÇALIŞMA ESASLARI (TÜZÜK)')&&ma.tuzuk.metin.includes('Atatürk Ortaokulu bünyesinde')&&ma.tuzuk.metin.includes('14. Yürürlük'),'Tüzük: okul adı metin içinde de uygulamadan.');
 assert(/Elle Yazılan[\s\S]*Ali Yılmaz[\s\S]*Mehmet Kaya/.test(ma.tuzuk.metin),'Tüzük imzaları: başkan, başkan yardımcısı, sekreter.');
 assert(ma.tutanak.metin.includes('Toplantı Tutanağı')||/TOPLANTI/.test(ma.tutanak.metin),'Kendi toplantısı olmayan kulüp ortak tutanağı alır.');assert(!K.kulubunToplantilari(pm));
 const y=pm.yilSonu.aylar;assert(y.find(a=>a.ay==='EKİM').calisma.startsWith('Haftanın Problemi Panosu')&&y.every(a=>!/\n/.test(a.calisma)),'Ay özetleri aylık rapor ve plandan.');}
/* Çocuk Oyunları (ilkokul, Spor): on aylık rapor (Eylül–Aralık gönderilen, Ocak–Haziran yıllık plandan), veli izin belgesi (öğrenci başına sayfa), üç toplantı tutanağı */
{const pc=paketler['cocuk-oyunlari'];assert.deepStrictEqual(J(pc.tema),{kod:'SP',ad:'Spor'});
 assert.strictEqual((co.aylik.metin.match(/Faaliyet ayı:/g)||[]).length,10,'Çocuk Oyunları: on aylık rapor.');
 {const ns=await uretK({...okul,durum,paket:pc,kulup:{id:'k1',ad:'Çocuk Oyunları Kulübü'}},'aylik',{aylar:['NİSAN']});
  assert(ns.metin.includes('23 Nisan Oyun Şenliği')&&ns.metin.includes('SP / SP.2')&&/Velilere açık etkinlik:\s*1/.test(ns.metin)&&ns.metin.includes('Rapor no: 8'),'Nisan raporu: velilere açık şenlik.');}
 assert(pc.yilSonu.aylar.find(a=>a.ay==='OCAK').calisma.includes('Sınıf İçi Hareket Oyunları:'),'Yıl sonu ay özeti plandan hazırlanan raporla aynı.');
 const b={...okul,durum,paket:pc,kulup:{id:'k1',ad:'Çocuk Oyunları Kulübü'}};
 const bos=await uretK(b,'veli',{ogrenciler:'bos'});assert(bos.metin.includes('Velisi bulunduğum ……… sınıfı ……… numaralı')&&bos.metin.includes('Çocuk Oyunları Kulübü çalışmalarına')&&!/w:pageBreakBefore/.test(bos.xml),'Boş veli izin belgesi tek sayfa, noktalı.');
 const hep=await uretK(b,'veli',{ogrenciler:'uyeler'});
 assert.strictEqual((hep.xml.match(/<w:pageBreakBefore\/>/g)||[]).length,uyeler.length-1,'Her öğrenciye bir sayfa.');
 assert(hep.metin.includes('Velisi bulunduğum 6/B sınıfı')&&hep.metin.includes('Zeynep Demir adlı öğrencinin')&&hep.metin.includes('Ece Su adlı')&&hep.ad.endsWith('_Uyeler.docx'),hep.ad);
 await assert.rejects(()=>D.olustur('veli',{...b,uyeler:[]},{ogrenciler:'uyeler'}),/kayıtlı öğrenci yok/);
 const ikinci=await uretK(b,'tutanak',{toplanti:'ikinci'}),sonu=await uretK(b,'tutanak',{toplanti:'sonu'});
 assert(/İKİNCİ DÖNEM BAŞI TOPLANTISI TUTANAĞI/.test(ikinci.metin)&&ikinci.metin.includes('…/…/2027')&&ikinci.metin.includes('……:……’te')&&!ikinci.metin.includes('Fen Laboratuvarı'),'Tarihi girilmemiş toplantı noktalı, ikinci dönemde yıl 2027.');
 assert(/SENE SONU TOPLANTISI TUTANAĞI/.test(sonu.metin)&&sonu.ad.includes('Sene_Sonu_Toplantisi_Tutanagi'),sonu.ad);
 dengeli(ikinci.xml,'ikinci dönem toplantısı');dengeli(hep.xml,'veli izin');
 assert(co.plan.metin.includes('ÇOCUK OYUNLARI KULÜBÜ YILLIK ÇALIŞMA PLANI (İLKOKUL)')&&co.plan.metin.includes('23 Nisan Oyun Şenliği'));}
/* saat eki (okunuşa göre) */
assert.deepStrictEqual(['14:00','10:30','09:45','16:00','20:00','12:40','15:50'].map(K.saatEki),['’te','’da','’te','’da','’de','’ta','’de']);assert.strictEqual(K.saatEki(''),'');
/* A4 önizleme: doldurulmuş Word → kâğıt (uygulamadan gelen değerler data-sablon-veri); düzenlenmiş kâğıt → Word (özgün sayfa düzeni) */
{const b={...okul,durum,paket:paketler['cocuk-oyunlari'],kulup:{id:'k1',ad:'Çocuk Oyunları Kulübü'},kademe:'ilkokul'};
 for(const [kod,girdi] of [['aylik',{aylar:['EKİM']}],['tutanak',{toplanti:'basi'}],['veli',{ogrenciler:'uyeler'}],['plan',{}],['uyeler',{}],['yil',{}]]){
  const o=await D.onizleme(kod,b,girdi);
  assert(o.html.startsWith('<div class="wb-kagit"')&&!/[-]/.test(o.html),`${kod}: önizleme kâğıdı, işaret karakteri kalmaz`);
  assert(o.baslik.startsWith('Çocuk Oyunları Kulübü · ')&&/\.docx$/.test(o.ad)&&o.kenarBosluk>=3&&o.kenarBosluk<=20,`${kod}: başlık, dosya adı, kenar`);
  assert.strictEqual(o.yatay,kod==='plan',`${kod}: sayfa yönü`);
  const ozgun=metin(zip.oku(Buffer.from(await o.blob.arrayBuffer()))['word/document.xml'].toString('utf8'));assert(!/[-]/.test(ozgun),`${kod}: Word'e işaret girmez`);
  const geri=zip.oku(Buffer.from(await (await W.htmlDocx(o.html.replace('Danışman Öğretmen','Danışman Öğretmeni (düzenlendi)'),o.blob)).arrayBuffer())),gx=geri['word/document.xml'].toString('utf8');
  dengeli(gx,`${kod}: önizlemeden Word`);assert(!/[-]/.test(gx)&&/<w:pgSz[^>]*\/>/.test(gx),`${kod}: sayfa düzeni korunur`);
  if(o.html.includes('Danışman Öğretmen'))assert(metin(gx).includes('Danışman Öğretmeni (düzenlendi)'),`${kod}: kâğıttaki düzeltme Word'e geçer`);
 }
 const o=await D.onizleme('tutanak',b,{toplanti:'basi'});assert(o.html.includes('data-sablon-veri="DANISMAN">Ayşe ÖĞRETMEN<')&&o.html.includes('data-sablon-veri="TOPLANTI_YERI">Fen Laboratuvarı<'),'Uygulamadan gelen değerler şablona girmez (data-sablon-veri).');
 assert.strictEqual(o.baslik,'Çocuk Oyunları Kulübü · Sene Başı Toplantısı Tutanağı');
 const ay=await D.onizleme('aylik',b,{aylar:['EKİM']});assert.strictEqual(ay.baslik,'Çocuk Oyunları Kulübü · Aylık Faaliyet Raporları (Ekim)');assert(!ay.html.includes('Eylül 2026'));}
/* Yeşilay: iki yıllık plan; ortaokul kulübü ortaokul planını (ay ay satırlı), diğeri genel planı (iki aylık satırlı) alır */
{const gen=await uretK({...okul,durum,paket:paketler.yesilay,kulup:{id:'k1',ad:'Yeşilay Kulübü'},kademe:''},'plan',{}),oo=await uretK({...okul,durum,paket:paketler.yesilay,kulup:{id:'k1',ad:'Yeşilay Kulübü'},kademe:'ortaokul'},'plan',{});
 assert(!/\(\s*ORTAOKUL\s*\)/.test(gen.metin)&&/EYLÜL\s*-\s*EKİM/.test(gen.metin),'Genel plan: kademe yazmaz, iki aylık satırlar.');
 assert(/\(\s*ORTAOKUL\s*\)/.test(oo.metin)&&/KADEME\s*Ortaokul/.test(oo.metin)&&!/EYLÜL\s*-\s*EKİM/.test(oo.metin),'Ortaokul planı: kademe yazar, ay ay satırlar.');
 assert(oo.ad.endsWith('_Ortaokul.docx')&&!/Ortaokul/.test(gen.ad),`Ortaokul planının dosya adı kademeyi taşır (${oo.ad}; ${gen.ad})`);
 for(const o of [gen,oo]){assert(!/\{\{|\}\}/.test(o.xml));dengeli(o.xml,'Yeşilay planı');}
 const so=await uretK({...okul,durum,paket:paketler.beyazay,kulup:{id:'k1',ad:'Beyazay Kulübü'},kademe:'ortaokul'},'plan',{});assert(!/Ortaokul/.test(so.ad),'Beyazay ortaokul kulübü de genel planı alır (kademeye özel planı yok).');}
{const kulupSrc=fs.readFileSync('js/modules/kulup.js','utf8');assert(kulupSrc.includes('kd=kademe(k)')&&kulupSrc.includes('kademe:kd')&&kulupSrc.includes("SB.okulAdi(kd==='ilkokul'?1:kd==='ortaokul'?5:0)")&&kulupSrc.includes("||String(S.paket?.kademe||'')")&&kulupSrc.includes('K.kulupKademesi(ids.map(id=>SB.duzeyOf(')&&kulupSrc.includes('K.planSecimi(paket,kademe(kulup()))'),'Ekran kulübün sınıflarından (yoksa paketten) kademeyi bulur; okul adı kademeden, plan kartında hangi planın verileceğini söyler.');}
{const bos=await uretK({...okul,durum:K.bosDurum(),paket:paketler.kizilay,kulup:{id:'k1',ad:'Kızılay Kulübü'}},'yil',{});assert(bos.metin.includes(K.NOKTA),'Dosyada değerlendirme yazısı yoksa noktalı satır kalır.');assert(/Kızılay Kulübü[^]*Eylül ayında|EYLÜL/.test(bos.metin)&&bos.metin.includes(paketler.kizilay.yilSonu.aylar[0].calisma.slice(0,30)),'Ay özetleri aylık raporlardan gelir.');}
/* kulübe özgü içerik kulübün kendi dosyasından gelir */
assert.strictEqual((si.tuzuk.metin.match(/MADDE \d+ –/g)||[]).length,23);assert(si.plan.metin.includes('Bilim (B)')&&(si.plan.xml.match(/<w:tr[ >]/g)||[]).length>=42,'Siberay planı: tema ve 41 hafta.');
assert(si.aylik.metin.split('AYLIK FAALİYET RAPORU').length-1===10&&si.aylik.metin.includes('Rapor No: 10'));
assert(by.plan.metin.includes('Doğa-Çevre-Toplum')&&by.plan.metin.includes('DÇT.1')&&by.plan.metin.includes('YILLIK ÇALIŞMA PLANI'));
assert(by.toplum.metin.includes('KATILANLAR')&&by.toplum.metin.includes('Kulüp Öğrencileri ve Danışman Öğretmen'));
assert(by.aylik.metin.split('AYLIK ÇALIŞMA RAPORU').length-1===10&&by.tuzuk.metin.includes('DAYANAK')&&!/MADDE \d/.test(by.tuzuk.metin));
assert(/Kulüp Başkanı:\s*(Zeynep Demir|Elle Yazılan)/.test(by.tuzuk.metin),'Maddesiz tüzükte kulüp başkanı alanı doldurulur.');

/* katalogsuz kulüp: genel evraklar çalışır, katalog gerektirenler anlaşılır hata verir */
{const kb={...okul,durum,paket:null,kulup:{id:'k2',ad:'Satranç'}};
 for(const k of ['tutanak','uyeler','denetleme']){const o=await uretK(kb,k,{donem:1});assert(o.metin.includes('Satranç Kulübü')||o.metin.includes('SATRANÇ KULÜBÜ'),`${k}: kulüp adı`)}
 for(const k of ['tuzuk','plan','toplum','aylik','donem','yil'])await assert.rejects(()=>D.olustur(k,kb,{}),/hazır evrakları henüz eklenmedi/,`${k}: katalogsuz kulüp için açıklayıcı hata`);}
/* eksik bilgi noktalı kalır, boş bırakılmaz */
{const bos=await uretK({...okul,durum:K.bosDurum(),danismanlar:[],uyeler:[],mudur:'',kulup:{id:'k1',ad:'Beyazay'},paket:paketler.beyazay},'tuzuk',{});assert(bos.metin.includes('……'),'Eksik alanlar noktalı kalır.');assert(!/undefined|null|NaN/.test(bos.metin));}
{const bos=await uretK({...okul,durum:K.bosDurum(),danismanlar:[],uyeler:[],mudur:''},'tutanak',{});assert(bos.metin.includes('……'));assert(!/undefined|null|NaN/.test(bos.metin));}
/* XML kaçışı */
{const ozel=await uretK({...okul,durum,uyeler:[{id:'x',ad:'A & B <C>',sinif:'5/A',no:'',gorev:'"Üye"'}]},'uyeler',{});assert(ozel.metin.includes('A & B <C>'));dengeli(ozel.xml,'özel karakter');}

/* ── aylık rapor bölümleme (kulup-core): en dış öğelerde sayfa sonu paragrafı; tablo içi ve metinli sayfa sonu bölmez ── */
{const p=t=>`<w:p><w:r><w:t>${t}</w:t></w:r></w:p>`,kir='<w:p><w:r><w:br w:type="page"/></w:r></w:p>',tbl=`<w:tbl><w:tr><w:tc>${p('hücre')}${kir}</w:tc></w:tr></w:tbl>`;
 const sect='<w:sectPr><w:pgMar w:top="900" w:bottom="900"/></w:sectPr>';
 const xml=`<w:document><w:body>${p('A1')}${tbl}${kir}${p('B1')}<w:p><w:r><w:t>metinli</w:t><w:br w:type="page"/></w:r></w:p>${p('B2')}${kir}${kir}${p('C1')}${kir}${sect}</w:body></w:document>`;
 const r=K.bolumle(xml.slice(xml.indexOf('<w:body>')+8,xml.indexOf(sect)));
 assert.strictEqual(r.bolumler.length,3,'Üç bölüm: boş bölümler atılır, tablo içi sayfa sonu bölmez.');assert(r.bolumler[0].includes('A1')&&r.bolumler[0].includes('hücre')&&r.bolumler[1].includes('metinli')&&r.bolumler[1].includes('B2')&&r.bolumler[2].includes('C1'));
 const bir=K.bolumSec(xml,[2]);assert(bir.includes('C1')&&!bir.includes('B1')&&!bir.includes('A1')&&bir.includes(sect)&&!bir.includes('w:type="page"'));
 const iki=K.bolumSec(xml,[0,2]);assert.strictEqual((iki.match(/w:type="page"/g)||[]).length,2,'Seçilen bölümler arasına tek sayfa sonu (tablo içindeki dahil 2).');assert(iki.indexOf('A1')<iki.indexOf('C1')&&!iki.includes('B1'));
 assert(K.bolumSec(xml).includes('B1')&&K.bolumSec(xml,[]).includes('C1'),'Seçim boşsa hepsi.');assert.throws(()=>K.bolumSec(xml,[7]),/bulunamadı/);
 assert.throws(()=>K.bolumle('<w:p><w:r>'),/kapanmıyor/);}

/* ── öğretmen: evrak teslim durumu (salt okunur) ── */
{const kayit={id:'k1',ad:'Siberay',aktif:true,yillikPlanTarihi:'2026-10-15',toplumHizmetiTarihi:'2026-10-20',kontroller:[true,false,true,true]};
 const d=K.takipDurumu(kayit,new Date(2026,10,2));
 assert.strictEqual(d.toplam,12,'Teslim listesi: 2 plan + 9 ay + yıl sonu raporu.');
 assert.strictEqual(d.tamam,3,'İşaretli evraklar sayılır.');
 assert.strictEqual(d.gecikti,1,'Toplum hizmeti planı: son tarih geçti, işaret yok → gecikti; Ekim (işaretli) ve yıllık plan (işaretli) gecikmez.');
 assert(d.planlar[0].tamam&&!d.planlar[0].gecikti&&d.planlar[1].gecikti);
 assert(d.aylar[0].tamam&&!d.aylar[0].gecikti&&d.aylar[1].simdi&&!d.aylar[1].gecikti,'Kasım şimdiki aydır; bitmediği için gecikmiş sayılmaz.');
 const bos=K.takipDurumu({id:'k2',ad:'X'},new Date(2027,2,10));
 assert.strictEqual(bos.tamam,0);assert.strictEqual(bos.gecikti,5,'Mart: Ekim–Şubat 5 ay işaretsiz → 5 gecikme.');
 const pasif=K.takipDurumu({id:'k3',aktif:false,kontroller:[]},new Date(2027,2,10));assert.strictEqual(pasif.gecikti,0,'Pasif kulüp gecikmez.');
 assert.strictEqual(K.takipDurumu(null).tamam,0,'Kayıt yoksa çökmez.');
 assert(K.kulupBenim({ogretmenIdler:['t1']},'t1')&&!K.kulupBenim({ogretmenIdler:['t2']},'t1')&&!K.kulupBenim({ogretmenIdler:['t1']},''),'Kulüp yalnız danışmanına aittir.');}

/* ── kayıt noktaları ── */
const nav=fs.readFileSync('js/core/app-nav.js','utf8'),shell=fs.readFileSync('js/core/shell-ui.js','utf8'),sw=fs.readFileSync('service-worker.js','utf8'),css=fs.readFileSync('css/design-system-base.css','utf8'),bridge=fs.readFileSync('js/core/role-permission-bridge.js','utf8');
const gizli=nav.match(/const TEACHER_HIDDEN=new Set\(\[([^\]]*)\]/)[1];
assert(!/'tools:form-kulup'/.test(gizli)&&gizli.includes("'tools:form-kulup-kayit'"),'Öğretmen yeni Sosyal Kulüpler sayfasını görür; klasik kayıt tablosu öğretmenden gizli kalır.');
assert(nav.includes("['form-kulup','Sosyal Kulüpler','star'")&&nav.includes("'tools','form-kulup'],"),'Menü aracı aynı rotada kalır.');
assert(/FORM_PAGES=Object\.freeze\(\{[^}]*'form-kulup-kayit':'Sosyal Kulüpler'/.test(shell)&&!/FORM_PAGES=Object\.freeze\(\{[^}]*'form-kulup':/.test(shell),'Klasik tablo form-kulup-kayit sayfasına taşınır.');
assert(shell.includes("page==='form-kulup'")&&shell.includes('KulupModule.open')&&shell.includes('kulup-core.js?v=8')&&shell.includes('kulup.js?v=13'),'Kabukta Sosyal Kulüpler rotası tanımlı olmalı.');
assert(bridge.includes("'tools:form-kulup-kayit':'tools.formKulup'"));
/* Öğretmen görünürlüğü ve gizlilik: sayfa rol matrisine takılmaz, yalnız kendi kulübünü görür, profilde "Sosyal kulübüm" bölümü açar */
{const ui=fs.readFileSync('js/modules/kulup.js','utf8'),cz=fs.readFileSync('js/modules/rubric-settings-core.js','utf8');
 assert(/teacherOwnPage=\(name,page\)=>name==='tools'&&page==='form-kulup'&&window\.PermissionService\?\.isTeacherAccount\?\.\(\)===true/.test(bridge)&&bridge.includes('if(isAdmin()||teacherOwnPage(name,page))return true;'),'Öğretmen hesabı kendi kulüp sayfasını rol matrisinden bağımsız açar.');
 assert(!/teacherOwnPage[^;]*form-kulup-kayit/.test(bridge),'Klasik kayıt tablosu için istisna yok.');
 assert(ui.includes("(yonetici||K.kulupBenim(k,tid))")&&ui.includes("${yonetici?'':takipKarti()}"),'Öğretmen yalnız danışmanı olduğu kulüpleri listeler; teslim kartı yalnız öğretmene.');
 assert(ui.includes('S.istenenId&&liste.some(k=>String(k.id)===S.istenenId)'),'Profilden gelen kulüp yalnız görebildiği kulüpler arasındaysa seçilir.');
 assert(cz.includes('arr(\'sosyalKulupler\').filter(clubVisible)')&&cz.includes('catch(_){return false}};'),'Klasik tabloda öğretmen yalnız kendi kulüplerini görür (hata halinde kapalı).');
 assert(!shell.includes("['sosyalKulupler','Sosyal Kulüp'"),'Kulüpler “Diğer Görevlerim”de değil, kendi bölümünde.');
 assert(shell.includes("data-profile-kulup-section")&&shell.includes("clubs.length>1?'Sosyal kulüplerim':'Sosyal kulübüm'")&&shell.includes("routeModule('tools',{page:'form-kulup',title:'Sosyal Kulüpler',kulupId:b.dataset.profileKulup})"),'Profilde “Sosyal kulübüm” bölümü kendi kulüp sayfasını açar.');
 assert(shell.includes('profileRecordTeacherIds(\'sosyalKulupler\',k).map(String).includes(String(tid))')&&shell.includes('k.aktif!==false'),'Profil yalnız öğretmenin danışmanı olduğu aktif kulüpleri listeler.');
 assert(shell.includes('KulupModule.open({kulupId})')&&shell.includes("title:'Sosyal Kulüpler',kulupId})")&&shell.includes("kulupId:view.kulupId||''")&&/a\.title===b\.title&&\(a\.kulupId\|\|''\)===\(b\.kulupId\|\|''\)/.test(shell),'Kulüp kimliği geri/yeniden yükleme yığınında korunur.');
 assert(css.includes('#v2ModuleRoot .klp-takip__bar')&&css.includes('#v2ModuleRoot .klp-durum--gecikti'),'Teslim kartı stilleri tasarım sistemi CSS dosyasında.');}
/* Evrak takibi sekmesi: kulüp seçiliyse yalnız o kulübün takibi (klasik çizelge sayfası takipKulubu kapsamıyla çizilir) */
{const ui=fs.readFileSync('js/modules/kulup.js','utf8'),cz=fs.readFileSync('js/modules/rubric-settings-core.js','utf8');
 assert(ui.includes('data-klp-act="takip">Evrak takibi</button>')&&!ui.includes('Kulüp kayıtları')&&ui.includes('S.takipId=S.kulupId')&&ui.includes('takipKulubu:()=>S.takipId'),'Sekme “Evrak takibi” olur ve seçili kulübü takip sayfasına bildirir.');
 assert(cz.includes('global.KulupModule?.takipKulubu?.()')&&cz.includes("tek?'Evrak Takibi':c.title")&&cz.includes('all.find(x=>String(x.id)===tek)')&&cz.includes('tek?\'\':kind===\'bep\''),'Klasik kulüp çizelgesi kapsam varsa yalnız o kulübü çizer (özet ve araç çubuğu yok).');}
['kulup-core.js?v=8','kulup.js?v=13','kulup-dosya.js?v=7','word-onizleme.js?v=1','report-engine.js?v=19'].forEach(f=>assert(sw.includes(`./js/modules/${f}`),`${f} önbelleğe alınmalı.`));
{const ui=fs.readFileSync('js/modules/kulup.js','utf8');assert(ui.includes('kulup-dosya.js?v=7')&&ui.includes('word-onizleme.js?v=1')&&ui.includes('report-engine.js?v=19'),'Kulüp ekranı aynı sürümleri yükler.');}
fs.readdirSync('assets/kulup/sablon').forEach(f=>assert(sw.includes(`./assets/kulup/sablon/${f}`),`${f} çevrimdışı için önbelleğe alınmalı.`));
assert.deepStrictEqual(fs.readdirSync('assets/kulup/sablon').sort(),['denetleme.docx','donem-sonu.docx','tutanak.docx','uye-listesi.docx','yil-sonu.docx'],'Ortak şablonlar: kulübe bağlı olmayan beş evrak.');
assert(sw.includes('./data/kulup/katalog.json'),'Katalog önbelleğe alınmalı (kulüplerin evrakları seçilince yüklenir).');
assert(fs.readFileSync('js/modules/kulup.js','utf8').includes('ogretmen-dosyasi-core.js?v=5')&&sw.includes('ogretmen-dosyasi-core.js?v=5'),'Ortak Word çekirdeği aynı sürümle yüklenir.');
for(const f of ['kulup','kulup-core','kulup-dosya','word-onizleme']){
 const k=fs.readFileSync(`js/modules/${f}.js`,'utf8');
 assert(!/localStorage\s*\.\s*setItem/.test(k)&&!/<style|createElement\('style'\)/.test(k),`${f}.js depolamaya yazmaz, stil gömmez.`);
}
/* APK: data/ klasörü uygulamaya girmezse kulüp kataloğu telefonda hiç yüklenmez; katalog hatası da kalıcı olmaz */
{const wf=fs.readFileSync('.github/workflows/build-apk.yml','utf8'),ui=fs.readFileSync('js/modules/kulup.js','utf8');
 assert(wf.includes('cp -r data www/')&&wf.includes("- 'data/**'"),'APK derlemesi data/ klasörünü www/ içine kopyalar ve veri değişince yeniden derlenir.');
 assert(/catch\(e\)\{[^}]*S\.katalogHata=true\}/.test(ui)&&!ui.includes('S.katalog={kulupler:[]}'),'Katalog yüklenemezse boş katalog kalıcı yazılmaz; açılışta yeniden denenir.');
 assert(ui.includes('Hazır evrak kataloğu yüklenemedi')&&ui.includes('(!S.katalog&&!S.katalogHata)'),'Hata ve yükleniyor durumu “henüz eklenmedi” diye gösterilmez.');}
assert(css.includes('#v2ModuleRoot .klp-page')&&css.includes('#v2ModuleRoot .klp-evrak__ust'),'Stiller tasarım sistemi CSS dosyasında olmalı.');
assert(!/color:\s*#fff[^;]*;[^}]*background[^}]*warning/.test(css.slice(css.indexOf('/* ===== SOSYAL KULÜPLER'),css.indexOf('/* ===== A4 — Yazılı Kâğıdı'))),'Sarı dolgu üzerine beyaz yazı olmaz.');
/* Önizleme: evrak kartları A4 önizlemeyi açar (Düzenle, Yazdır / PDF, Word); Word düğmesi düzenlenmiş kâğıdı yazar; pakette olmayan kulübe özel evrak gösterilmez */
{const ui=fs.readFileSync('js/modules/kulup.js','utf8'),eng=fs.readFileSync('js/modules/report-engine.js','utf8');
 assert(ui.includes('data-klp-act="onizle"')&&!ui.includes('data-klp-act="indir"')&&ui.includes('global.KulupDosya.onizleme(kod,baglam(),girdi)'),'Kartlar önizlemeyi açar.');
 assert(ui.includes('ozellestirilebilir:false')&&ui.includes('akis:true')&&ui.includes("duzenlendi?await W.htmlDocx(html,o.blob):o.blob")&&ui.includes('sablon:{belge:`kulup-${S.paket?.id'),'Önizleme: özelleştirme sihirbazı açılmaz, Word düzenlenmiş kâğıttan, şablon kulüp ve evrak başına.');
 assert(ui.includes('const gorunenBelgeler=()=>K.BELGELER.filter(b=>S.paket?K.evrakVar(S.paket,b.k):!b.secimli)'),'Pakette olmayan evrak gösterilmez.');
 assert(ui.includes('toplantilarDuzenle')&&ui.includes('`toplanti:${t.k}:tarih`')&&ui.includes("data-klp-ogrenci=\"uyeler\"")&&ui.includes("girdi('baskanYrd'"),'Toplantı alanları, veli izin seçimi ve başkan yardımcısı.');
 assert(eng.includes('data-report-word')&&eng.includes('await word({html:currentHtml(),duzenlendi:edited})')&&eng.includes("word:typeof opts.word==='function'?opts.word:null"),'Rapor önizlemesinde Word düğmesi.');
 assert(css.includes('.ka-report .wb-kagit{')&&css.includes('.ka-report-preview__main--word{')&&css.includes('#v2ModuleRoot .klp-toplanti{'),'Önizleme kâğıdı ve kulüp stilleri tasarım sistemi CSS dosyasında.');}
console.log('kulup.test.js OK');
})().catch(e=>{console.error(e);process.exit(1)});
