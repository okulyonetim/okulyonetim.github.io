/* Resmî Yazı ve Tebliğ: evrak teslimi, tebliğ-tebellüğ ve evrak takibi — okula göre ayrılan belgeler ve muhatap seçimi */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=f=>fs.readFileSync(f,'utf8');
const D={
 ogretmenler:[{id:'i1',ad:'Ayşe',soyad:'Kaya',brans:'Sınıf Öğretmenliği',ilkokul:true},{id:'i2',ad:'Can',soyad:'Er',brans:'Sınıf Öğretmenliği',ilkokul:true},{id:'o1',ad:'Derya',soyad:'Ak',brans:'Türkçe',ortaokul:true},{id:'o2',ad:'Efe',soyad:'Su',brans:'Matematik',ortaokul:true},{id:'md',ad:'Sedat',soyad:'Kaya',unvan:'Müdür',brans:'Sınıf Öğretmenliği'}],
 siniflar:[{id:'c1',ad:'2/A',sinifOgretmeniId:'i1'},{id:'c2',ad:'6/A',sinifOgretmeniId:'o1'}],kurulKomisyonlar:[],sosyalKulupler:[],belirliGunler:[],personel:[{id:'p',adSoyad:'Ali Koç',gorev:'Memur'}],
 okulBilgileri:[{id:'ayarlar',mudurId:'md',il:'Elazığ',ilce:'Merkez',kademeler:['ilkokul','ortaokul']}],
 evrak:[{id:'e1',evrakAdi:'<b>x</b>',tur:'Gelen Evrak',tarih:'2026-10-02',durum:'Beklemede'},{id:'e2',evrakAdi:'Giden',tur:'Giden Evrak',tarih:'2026-11-02',durum:'Tamamlandı'}]
};
const w={console,setTimeout,clearTimeout,addEventListener(){},document:{addEventListener(){}},AppStore:{data:t=>D[t],get:()=>({uid:'u'})},SchoolIdentity:{okulAdi:k=>k==='ilkokul'?'Koruk İlkokulu':k==='ortaokul'?'Remzi Yemez Ortaokulu':'Koruk İlk-Ortaokulu',logo:()=>''}};w.window=w;vm.createContext(w);
for(const f of['okul-gorevleri','muhatap-secici','evrak-katalog','evrak-teslim','teblig','evrak-takip'])vm.runInContext(read(`js/modules/${f}.js`),w,{filename:f});
const E=w.EvrakTeslimPage;

test('dönem sonu tebliği iki okul için ayrı hazırlanır; yazılı işleri ilkokula, gelişim raporu ortaokula yazılmaz',()=>{
 E.durum({});const l=E.belgeler('donem1'),[il,or]=l;
 assert.deepEqual([...l.map(b=>b.okul)],['Koruk İlkokulu','Remzi Yemez Ortaokulu']);
 assert.deepEqual([...il.kisiler.map(k=>k.id)],['i1','i2']);assert.deepEqual([...or.kisiler.map(k=>k.id)],['o1','o2'],'müdür listede olmaz');
 assert.ok(!il.satirlar.some(e=>/yazılı|ŞÖK/i.test(e.ad)));assert.ok(or.satirlar.some(e=>/yazılı/i.test(e.ad))&&!or.satirlar.some(e=>/gelişim raporları/i.test(e.ad)));
 assert.deepEqual([...il.satirlar.map(e=>e.no)],[...il.satirlar.map((_,i)=>i+1)]);
});
test('muhatap tek tek seçilebilir ve eski kayıt okunur',()=>{
 const id=E.KATALOG.find(e=>e.donem==='donem1'&&/ŞÖK/.test(e.ad)).id;
 E.durum({hedef:{[id]:{gruplar:[],ekle:['i2'],haric:[]}},okul:'ilkokul'});
 const b=E.belgeler('donem1');assert.equal(b.length,1);const s=b[0].satirlar.find(e=>e.id===id);assert.deepEqual([...s.muhatap],['i2']);assert.equal(s.kimdenMetin,'Can ER');
 assert.deepEqual(JSON.parse(JSON.stringify(E.durum({kimden:{x:'zumre'}}).hedef)),{x:{gruplar:['zumre'],ekle:[],haric:[]}});
});
test('kişiye özel tebliğde her öğretmen yalnız kendi evraklarını görür; çizelge ve EBYS metni üretilir',()=>{
 E.durum({});const k=E.rapor('kisi','donem1');assert.equal((k.match(/class="evb evb-kisi"/g)||[]).length,4);
 const can=k.slice(k.indexOf('CAN ER'),k.indexOf('DERYA AK'));assert.ok(!/veli toplantısı/i.test(can),'sınıfı olmayan öğretmenden rehberlik evrakı istenmez');
 assert.ok(E.rapor('cizelge','donem1').includes('class="yok"'));assert.ok(E.ebysKodu(E.belgeler('donem1')[0]).includes('Tebliğ tarihi'));
 assert.equal(E.aralik([1,2,3,5,7,8]),'1–3, 5, 7, 8');
});
test('imza sirküsü okullara ayrılır, tebliğ eden kendi listesinde yer almaz; belge iki nüshadır',()=>{
 const T=w.TebligPage;T.durum({hedef:{gruplar:['herkes'],ekle:['p_p'],haric:['o2']},eden:'Sedat Kaya',konu:'<i>Konu</i>',sayi:'E-1'});
 assert.deepEqual([...T.listeler().map(x=>x.k+':'+x.l.map(k=>k.id).join())],['ilkokul:i1,i2','ortaokul:o1',':p_p']);
 const h=T.sirkuHtml();assert.ok(h.includes('KORUK İLKOKULU')&&h.includes('&lt;i&gt;')&&!h.includes('<i>Konu'));assert.ok(h.includes('Sınıf Öğretmeni<')&&h.includes('Türkçe Öğretmeni'));
 assert.equal((T.belgeHtml().match(/tbb-nusha/g)||[]).length,8);
});
test('evrak kayıt defteri tür ve tarih aralığına göre süzülür, metni kaçırır',()=>{
 const F=w.EvrakTakipPage.defterHtml;assert.equal(F().adet,2);assert.equal(F({tur:'Gelen Evrak'}).adet,1);assert.equal(F({bas:'2026-11-01'}).adet,1);assert.ok(F().html.includes('&lt;b&gt;x'));
});
test('bağlantılar: rota, yükleyici, önbellek, hatırlatma; ortak kök öğede yalnız kendi dinleyicisi bırakılır',()=>{
 const l=read('js/app-loader.js'),sw=read('service-worker.js');
 for(const f of['muhatap-secici','teblig','evrak-takip'])assert.ok(l.includes(`js/modules/${f}.js?v=`)&&sw.includes(`js/modules/${f}.js?v=`),f);
 assert.ok(read('js/core/shell-ui.js').includes('global.TebligPage.open(root)'));assert.ok(read('js/modules/dashboard.js').includes('dayDiff(x.sonTarih||x.tarih)'));
 for(const f of['teblig','evrak-takip','evrak-teslim']){const s=read(`js/modules/${f}.js`);assert.match(s,/if\(root\.onclick===\w+\)root\.onclick=null/);assert.ok(!/db\.collection|style="(?!width|height|margin|border|text-|font-)/.test(s),f);assert.ok(s.includes('akis:true'))}
});
test('diploma dilekçesi: dolgusuz bilgiler, telefon satırı, metinde yalnız baş harfler büyük',()=>{
 const p=read('js/modules/personnel-documents.js');
 assert.ok(p.includes('.ka-report .pd-doc .pd-info tbody tr td{background:none!important}')&&p.includes('Telefon: ${esc(v.cepNo')&&p.includes('pd-head--sag'));
 const f=vm.runInNewContext(p.match(/const basHarf=(.+);/)[1]);assert.equal(f('ŞEHİT REMZİ YEMEZ ORTAOKULU'),'Şehit Remzi Yemez Ortaokulu');assert.equal(f('KORUK İLK-ORTAOKULU'),'Koruk İlk-Ortaokulu');
});
