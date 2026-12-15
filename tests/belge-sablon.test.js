/* Belge şablonları: kişisel / okul geneli, birden çok adlı şablon, varsayılan önceliği, güvenli biçim; önizleme ve modüller bağlı. */
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const read=f=>fs.readFileSync(f,'utf8');

function ortam(kullanici){
 const ls=new Map(),uzak={},yazilan=[];
 const data={okulBilgileri:[{id:'ayarlar',okulAdi:'KORUK'}],roller:[{id:'r1',ad:'Öğretmen'},{id:'r2',ad:'Yönetici'}]};
 const ctx={console,setTimeout,clearTimeout,Promise,JSON,CustomEvent:class{constructor(t,o){this.type=t;this.detail=o?.detail}},navigator:{onLine:false},
  AppStore:{get:k=>k==='session.user'?kullanici:null,data:t=>data[t]||[]},
  KaPrefs:{get:(k,d='')=>ls.has(k)?ls.get(k):d,set:(k,v)=>ls.set(k,String(v)),remoteSet:o=>{Object.assign(uzak,o);return Promise.resolve()},remoteListen:()=>()=>{}},
  COL:{okulBilgileri:'oy_okulBilgileri'},
  DeviceData:{set:async(t,c,id,v,o)=>{yazilan.push({t,id,v:JSON.parse(JSON.stringify(v)),o});const l=data[t],i=l.findIndex(x=>x.id===id);l[i]={...l[i],...v}}},
  SyncEngine:{register(){},localHydrate:async()=>{},pull:async()=>{}},
  olaylar:[]};
 ctx.dispatchEvent=e=>{ctx.olaylar.push(e.detail)};ctx.addEventListener=()=>{};ctx.removeEventListener=()=>{};
 ctx.window=ctx;vm.createContext(ctx);
 vm.runInContext(read('js/core/belge-sablon.js'),ctx);
 return{BS:ctx.BelgeSablon,ls,uzak,yazilan,data,ctx};
}

(async()=>{
 const yonetici={uid:'u-a',admin:true,adSoyad:'Müdür'},ogretmen={uid:'u-t',admin:false,rolId:'r1',adSoyad:'Ayşe Kaya'};
 /* anahtar */
 {const{BS}=ortam(ogretmen);
  assert.strictEqual(BS.anahtar('Veli Toplantısı Tutanak'),'veli-toplantisi-tutanak');
  assert.strictEqual(BS.raporAnahtari('Rehberlik Planı 5/A'),BS.raporAnahtari('Rehberlik Planı 6/B'),'Başlıktan türeyen anahtarda sınıf/yıl sayıları atılır.');
  assert.strictEqual(BS.raporAnahtari('x','Dilekçe'),'dilekce','Modülün verdiği anahtar kullanılır.');}

 /* kayıt temizliği: izinli etiket, biçim beyaz listesi */
 {const{BS}=ortam(ogretmen);
  assert.strictEqual(BS.yamaTemiz({t:'script',o:'a',h:'x'}),null,'Yalnız paragraf türü öğeler yama alır.');
  assert.strictEqual(BS.yamaTemiz({t:'p',o:'',h:'x'}),null,'Bağlanacak metni olmayan yama atılır.');
  assert.strictEqual(BS.bicimTemiz({yaziTipi:'x;}body{background:url(//kotu)',satir:'9'}),null,'Yazı tipi ve satır aralığı yalnız listeden seçilir (CSS enjeksiyonu yok).');
  const kok={a:{},setAttribute(k,v){this.a[k]=v},removeAttribute(k){delete this.a[k]}};
  BS.bicimUygula({documentElement:kok},{yaziTipi:'times',satir:'1.5'});
  assert.strictEqual(JSON.stringify(kok.a),JSON.stringify({'data-ka-yazi':'times','data-ka-satir':'1-5'}),'Belge geneli biçim kâğıdın köküne öznitelik olarak yazılır (stil enjeksiyonu yok).');
  BS.bicimUygula({documentElement:kok},null);assert.strictEqual(Object.keys(kok.a).length,0,'Biçimsiz şablon öznitelikleri kaldırır.');
  assert.strictEqual(BS.kayitTemiz({belge:'b'}),null,'Adsız şablon kaydedilmez.');}

 /* kişisel kaydetme, aynı ad, üzerine yazma + birleştirme, varsayılan tekliği */
 {const{BS,uzak,ls}=ortam(ogretmen);
  const r1=await BS.kaydet({belge:'veli-toplantisi-icerik',ad:'Benim gündemim',varsayilan:true,alanlar:{duzeyler:{5:{g:[{b:'Açılış',p:[]}],k:['K1']}}}});
  assert.strictEqual(r1.kapsam,'kisisel');
  assert.ok([...ls.keys()].some(k=>k==='belgeSablonlari:u-t'),'Kişisel şablonlar yerelde hesap başına saklanır.');
  assert.strictEqual(typeof uzak.belgeSablonlari,'string','Kişisel şablonlar hesabın tercih belgesine yazılır.');
  await assert.rejects(()=>BS.kaydet({belge:'veli-toplantisi-icerik',ad:'benim GÜNDEMİM',alanlar:{}}),e=>e.code==='var','Aynı adlı şablon sessizce ezilmez.');
  await BS.kaydet({belge:'veli-toplantisi-icerik',ad:'Benim gündemim',alanlar:{duzeyler:{6:{g:[],k:['K6']}}}},{ustuneYaz:true,birlestir:(e,y)=>({duzeyler:{...e.duzeyler,...y.duzeyler}})});
  const l=BS.liste('veli-toplantisi-icerik');
  assert.strictEqual(l.length,1,'Üzerine yazmak yeni şablon açmaz.');
  assert.deepStrictEqual(Object.keys(l[0].alanlar.duzeyler).sort(),['5','6'],'Başka sınıf düzeyinden kaydetmek o düzeyi ekler.');
  assert.strictEqual(l[0].varsayilan,true,'Üzerine yazınca varsayılanlık korunur.');
  const r2=await BS.kaydet({belge:'veli-toplantisi-icerik',ad:'İkinci',varsayilan:true,alanlar:{duzeyler:{5:{g:[],k:[]}}}});
  assert.strictEqual(JSON.stringify(BS.liste('veli-toplantisi-icerik').filter(x=>x.varsayilan).map(x=>x.id)),JSON.stringify([r2.id]),'Bir kapsamda tek varsayılan olur.');
  await BS.varsayilanYap(r2.id,'kisisel',false);
  assert.strictEqual(BS.varsayilan('veli-toplantisi-icerik'),null,'Varsayılan kaldırılabilir.');
  await BS.sil(r2.id,'kisisel');
  assert.strictEqual(BS.liste('veli-toplantisi-icerik').length,1,'Şablon silinir.');
  await assert.rejects(()=>BS.kaydet({belge:'x',ad:'Okul',alanlar:{}},{kapsam:'okul'}),/yönetici/,'Öğretmen okul geneli şablonu kaydedemez.');}

 /* okul geneli: okul belgesine birleştirerek yazılır; öncelik kişisel > okul > hazır metin */
 {const{BS,yazilan,data}=ortam(yonetici);
  assert.strictEqual(BS.okulYetkili(),true);
  const o=await BS.kaydet({belge:'tutanak-metin',ad:'Okul kalıbı',varsayilan:true,alanlar:{anlatim:'Okul'}},{kapsam:'okul'});
  assert.strictEqual(o.kapsam,'okul');
  assert.deepStrictEqual([yazilan[0].t,yazilan[0].id,yazilan[0].o.merge],['okulBilgileri','ayarlar',true],'Okul şablonları oy_okulBilgileri/ayarlar belgesine birleştirilerek yazılır.');
  assert.ok(Array.isArray(data.okulBilgileri[0].belgeSablonlari)&&data.okulBilgileri[0].okulAdi==='KORUK','Okul belgesinin öteki alanları korunur.');
  assert.strictEqual(BS.varsayilan('tutanak-metin').ad,'Okul kalıbı','Kişisel varsayılan yoksa okulun varsayılanı gelir.');
  await BS.kaydet({belge:'tutanak-metin',ad:'Benim kalıbım',varsayilan:true,alanlar:{anlatim:'Ben'}});
  assert.strictEqual(BS.varsayilan('tutanak-metin').ad,'Benim kalıbım','Kişisel varsayılan okulunkinden önce gelir.');
  assert.strictEqual(BS.varsayilan('tutanak-metin',r=>r.kapsam==='okul').ad,'Okul kalıbı','Uymayan varsayılan atlanır, sıradakine bakılır.');}

 /* yönetici rolü (admin değil) okul şablonu yazabilir; düz öğretmen yazamaz */
 {const{BS}=ortam({uid:'u-y',admin:false,rolId:'r2'});assert.strictEqual(BS.okulYetkili(),true,'Yönetici rolü Firestore kuralındaki gibi yetkilidir.');}
 {const{BS}=ortam(ogretmen);assert.strictEqual(BS.okulYetkili(),false);}

 /* bağlantılar */
 const re=read('js/modules/report-engine.js'),loader=read('js/app-loader.js'),sw=read('service-worker.js'),set=read('js/modules/settings.js'),
  vt=read('js/modules/veli-toplantisi.js'),ttn=read('js/modules/tutanak.js'),dlk=read('js/modules/dilekce.js'),reh=read('js/modules/rehberlik.js'),css=read('css/design-system-base.css');
 assert.ok(loader.includes("'js/modules/report-engine.js':['js/core/report-customizer.js?v=1006','js/core/belge-sablon.js?v=1']"),'Rapor motoru yüklenince şablon servisi de gelir.');
 assert.ok(sw.includes("'./js/core/belge-sablon.js?v=1'"),'Şablon servisi çevrimdışı önbellekte.');
 assert.ok(/function previewFormatBar\(\)/.test(re)&&['data-rf="font"','data-rf="size"',"'bold'","'italic'","'underline'",'data-rf="line"','data-rf="align"','insertUnorderedList','data-rf="docFont"','data-rf="docLine"'].every(x=>re.includes(x)),'Önizleme düzenleyicisinde yazı tipi, boyut, kalın, italik, altı çizili, satır aralığı, hizalama, liste ve belge geneli biçim var.');
 assert.ok(re.includes('data-report-sablon')&&re.includes('BS().panelBagla(')&&re.includes('BS().yakala(frameDoc(),iz)')&&re.includes('BS().varsayilan(sablon.belge'),'Önizlemede şablon kaydedilir, seçilir; varsayılan açılışta uygulanır.');
 assert.ok(re.includes("sablon:sablonBilgisi(title,opts)")&&re.includes("opts.sablon===false"),'Tüm raporlar şablon alır; modül kapatabilir.');
 assert.ok(re.includes("root.querySelectorAll('[data-ka-b],[data-ka-u]')"),'Yazdırılan belgeye iç işaretler girmez.');
 assert.ok(/OKUL_EK_ALANLAR=Object\.freeze\(\['belgeSablonlari'/.test(set)&&set.includes('...okulEkAlanlari(kaynak)'),'Okul bilgisi kaydı şablonları silmez.');
 assert.ok(vt.includes("const ICERIK_BELGE='veli-toplantisi-icerik'")&&vt.includes('data-vtp-eylem="sablonlar"')&&vt.includes('sablonIcerik(duzey)')&&vt.includes("sablon:{belge:`veli-toplantisi-${k}`"),'Veli toplantısı gündem/karar şablonları ve belge şablonları.');
 assert.ok(vt.includes(`V('tarih',tarihMetni(c.tarih))`)&&vt.includes(`V('ogretmen',adi)`),'Veli toplantısında tarih ve ad şablona girmez.');
 assert.ok(ttn.includes("const SABLON_BELGE='tutanak-metin'")&&ttn.includes('function yeniTutanak()')&&ttn.includes('data-ttn-sablonlar')&&ttn.includes("sablon:{belge:'tutanak'"),'Tutanak şablonları; varsayılan yeni tutanağa gelir.');
 assert.ok(dlk.includes(`data-sablon-veri="\${k}"`)&&dlk.includes("sablon:{belge:'dilekce'"),'Dilekçede kişisel bilgiler şablona girmez.');
 assert.ok(reh.includes('sablon:{belge:`rehberlik-${tur}`'),'Rehberlik belgeleri tür başına şablon alır.');
 assert.ok(/html\[data-ka-yazi="times"\] \.ka-report,/.test(css)&&/html\[data-ka-satir="1-5"\] \.ka-report /.test(css)&&!/createElement\(\s*['"]style['"]/.test(read('js/core/belge-sablon.js')),'Belge geneli biçim rapor stilinde; JS stil enjekte etmez.');
 assert.ok(css.includes('.ka-report-preview__format{')&&css.includes('html[data-theme] .ka-bs{')&&css.includes('.ka-report-preview__sheetcard{'),'Biçim çubuğu ve şablon paneli stilleri.');
 console.log('belge-sablon: tamam');
})().catch(e=>{console.error(e);process.exit(1)});
