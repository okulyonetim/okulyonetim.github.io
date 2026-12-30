// Okul Asistanı sayfa yardımı: her sayfanın yardımı var; "nasıl" ve "burada ne yapabilirim" soruları adımlarla yanıtlanır; asistan ana sayfa dışında da görünür.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const Y=require('../js/modules/okul-asistani-yardim.js'),R=require('../js/modules/okul-asistani-rehber.js'),S=require('../js/modules/okul-asistani-soru.js'),C=require('../js/modules/okul-asistani-core.js');
const oku=f=>fs.readFileSync(f,'utf8');
const v=(o={})=>({now:new Date('2026-10-14T10:00'),tid:'t1',simdi:0,saatler:[{saat:1,bas:'08:30',bit:'09:10'}],ogretmenler:[{id:'t1',ad:'Ayşe Kaya',brans:'Türkçe'}],siniflar:[],program:[],nobetler:[{tarih:'2026-10-15',ogretmenId:'t1',ad:'Ayşe Kaya',yer:'Bahçe'}],sinavlar:[],ogrenciler:[],belirli:[],tatiller:[],yemek:()=>[],izinliler:()=>[],kazanim:()=>[],yonetici:false,eksikler:()=>[],hava:'',adlar:{},sayfa:id=>({ad:id,alt:'',izin:true}),...o});

test('kataloğun ve ayarların her sayfasının yardımı vardır',()=>{
 const l=[...Object.keys(R.SAYFALAR),...Object.keys(R.AYARLAR)];
 assert.deepEqual(l.filter(x=>!Y.YARDIM[x]),[],'okul-asistani-yardim.js’e satır ekleyin');assert.deepEqual(Object.keys(Y.YARDIM).filter(x=>!l.includes(x)),[]);
 for(const id of l){const h=Y.bul(id);assert.ok(h.ne.endsWith('.')&&h.adimlar.length>=1&&h.adimlar.length<=4,id);h.adimlar.forEach(a=>assert.ok(a.length<130&&!a.startsWith('!')&&!/—/.test(a),`${id}: ${a}`))}
 for(const k in Y.KONU){assert.ok(C.KONULAR.some(x=>x[0]===k),k);Y.KONU[k].forEach(s=>assert.ok(R.SAYFALAR[s],s))}
});
test('canlı sorular okul verisinden yanıt alır',()=>{for(const id in Y.YARDIM)for(const s of[Y.bul(id).ogretmen,Y.bul(id).idareci].filter(Boolean)){const y=S.yanitla(s,v({yonetici:true}));assert.ok(y&&!y.bos&&!y.adimlar&&!y.ac,`${id}: ${s} → ${y?.baslik}`)}});
test('yetkisi olmayana düzenleme adımı gösterilmez',()=>{
 assert.equal(Y.bul('duty',{yonetim:true}).adimlar.length,3);assert.deepEqual(Y.bul('duty',{yonetim:false,metin:'Öğretmen Nöbet Çizelgesi'}).adimlar,['Aylık çizelgeyi “Öğretmen Nöbet Çizelgesi”nden yazdırın']);
 assert.ok(Y.bul('written',{yonetim:false,metin:'＋ Yazılı Ekle Yazdır'}).adimlar[0].includes('Yazılı Ekle'));
});
test('açık sayfa hakkında sorular o sayfanın adımlarıyla yanıtlanır',()=>{
 for(const s of['burada ne yapabilirim','bu sayfa ne işe yarar','yardım','nasıl yapılır'])assert.equal(S.yanitla(s,v({acik:'gezi'})).baslik,Y.bul('gezi').ne,s);
 const y=S.yanitla('tutanak nasıl tutulur',v({acik:'gezi'}));assert.deepEqual(y.adimlar,Y.bul('tutanak').adimlar);assert.equal(y.satirlar[0].sayfa,'tutanak');
 assert.deepEqual(S.yanitla('tutanak nasıl tutulur',v({acik:'tutanak'})).satirlar,[],'Zaten açık sayfaya düğme konmaz.');
 assert.ok(S.yanitla('zürafa kaç kilo',v({acik:'gezi'})).adimlar);assert.ok(S.yanitla('zürafa kaç kilo',v()).bos);
 assert.ok(S.yanitla('ne zaman nöbetçiyim',v({acik:'gezi'})).baslik.includes('15 Ekim'),'Bilgi sorusu sayfadan bağımsız yanıtlanır.');
});
test('asistan sayfalarda görünür, kapatılabilir; bağlantılar tamam',()=>{
 const a=oku('js/modules/okul-asistani.js'),css=oku('css/design-system.css');assert.ok(C.KONULAR.some(x=>x[0]==='sayfa'));
 assert.match(a,/S\.kapali\.includes\('sayfa'\)/);assert.match(a,/dataset\.as==='gizleOnay'\)\{konuAyarla\('sayfa',false\)/,'Kapatmadan önce onay sorulur.');assert.match(a,/!s\.size\|\|!saatlik/);assert.match(css,/\.ka-asistan\.is-sayfa\.is-kenarda/);
 for(const f of['js/app-loader.js','service-worker.js'])assert.ok(oku(f).includes('js/modules/okul-asistani-yardim.js?v='),f);assert.match(oku('js/core/shell-ui.js'),/openNotifications,openGuideHelp/);
});
test('yükleyicide kayıtlı olmayan sayfa açılırken önceki modül kapatılır',()=>{const s=oku('js/core/shell-ui.js'),i=s.indexOf('list?.().some(m=>m.name===name))suspendModuleForShellSurface()');assert.ok(i>0&&i<s.indexOf("if(name==='tutanak'){"))});
