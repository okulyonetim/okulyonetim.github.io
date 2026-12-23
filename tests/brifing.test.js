/* Brifing Dosyası: otomatik sayılar, alan önceliği, yıla bağlı değerler, sayfalama ve uygulama bağlantıları */
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const read=p=>fs.readFileSync(p,'utf8');
const coreSrc=read('js/modules/brifing-core.js'),uiSrc=read('js/modules/brifing.js'),wordSrc=read('js/modules/brifing-word.js'),nav=read('js/core/app-nav.js'),shell=read('js/core/shell-ui.js'),sw=read('service-worker.js'),css=read('css/design-system-base.css');
const ctx={console};ctx.window=ctx;vm.createContext(ctx);vm.runInContext(coreSrc,ctx);new Function(uiSrc);new Function(wordSrc);
const C=ctx.BrifingCore,J=x=>JSON.parse(JSON.stringify(x)),eq=(a,b,m)=>assert.deepStrictEqual(J(a),J(b),m);

/* yıl ve yaş */
eq(C.yillar('2027-2028'),['2027-2028','2026-2027','2025-2026']);eq(C.yilKaydir('2025-2026',-4),'2021-2022');
eq([C.yasOf('2020-09-30','2026-2027'),C.yasOf('2020-10-01','2026-2027'),C.yasOf('15.03.2019','2026-2027'),C.yasOf('','2026-2027')],[6,5,7,null],'Yaş 30 Eylül itibarıyla.');
/* okul adı ve görevlendirme */
eq([C.birlesikAd('Koruk İlkokulu','Koruk Ortaokulu'),C.birlesikAd('Koruk İlkokulu','Örnek Ortaokulu'),C.birlesikAd('','Koruk Ortaokulu')],['Koruk İlkokulu / Ortaokulu','Koruk İlkokulu / Örnek Ortaokulu','Koruk Ortaokulu']);
const okullar=['Koruk İlkokulu','Şehit Remzi Yemez Ortaokulu'],gor=k=>C.gorevlendirme({kadrosu:k},okullar);
eq(['','Koruk İlkokulu','ŞEHİT REMZİ YEMEZ ORTAOKULU','Görevlendirme','Ücretli','Cumhuriyet İlkokulu'].map(gor),[false,false,false,true,true,true]);

/* otomatik sayılar */
const veri={okul:{il:'ELAZIĞ',mudurId:'t1',ilkokulKurumKodu:'719060',ortaokulKurumKodu:'719089',kademeler:['ilkokul','ortaokul']},okulAdlari:{ilkokul:okullar[0],ortaokul:okullar[1]},mudur:'Ali VELİ',
 siniflar:[{id:'a',ad:'1/A'},{id:'b',ad:'5-B'},{id:'c',ad:'Anasınıfı'}],servisler:[{id:'s',guzergah:'Aydınlar  –  Balıbey'}],
 ogretmenler:[{id:'t1',brans:'Fen Bilimleri',cinsiyet:'Erkek',unvan:'Öğretmen'},{id:'t2',unvan:'Müdür Yardımcısı',brans:'Türkçe',cinsiyet:'Kadın'},{id:'t3',brans:'Sınıf Öğretmenliği',cinsiyet:'Kadın'},{id:'t4',brans:'Sınıf Öğretmenliği',cinsiyet:'Kadın',kadrosu:'Görevlendirme'},{id:'t5',brans:'Rehberlik',cinsiyet:'Erkek'},{id:'t6',brans:'Matematik',cinsiyet:''},{id:'t7',brans:'Matematik',cinsiyet:'Erkek',aktif:false}],
 personel:[{id:'p1',gorev:'Hizmetli',cinsiyet:'Erkek'},{id:'p2',gorev:'Aşçı',cinsiyet:'Kadın'},{id:'p3',gorev:'Memur'}],
 veliler:[{sinifId:'a',cinsiyet:'Kız',servisId:'s',dogumTarihi:'2020-01-05'},{sinifId:'a',cinsiyet:'Erkek',dogumTarihi:'2020-02-05'},{sinifId:'b',cinsiyet:'Erkek',servisId:'s'},{sinifId:'c',cinsiyet:'Kız',dogumTarihi:'2021-05-01'},{sinifId:'a',cinsiyet:''},{sinifId:'yok',cinsiyet:'Kız'}]};
const O=C.otomatik(veri,'2026-2027'),d=O.d;
eq([d['yon:mudur:e'],d['yon:myrd:k'],d['ogrt:sinif:kad:k'],d['ogrt:sinif:gor:k'],d['ogrt:genel:kad:e'],d['brans:fen:e'],d['brans:matematik:e'],d['brans:rehberlik:e']],[1,1,1,1,1,1,0,1],'Yönetici yalnız branşta sayılır; pasif ve cinsiyetsiz öğretmen sayılmaz.');
eq([d['per:hizmetli:e'],d['per:asci:k'],d['per:memur:k'],d['per:memur:e']],[1,1,0,0]);
eq([d['sinif:1:k'],d['sinif:1:e'],d['tas:1:k'],d['gun:1:e'],d['tas:5:e'],d['ana:top:k'],d['ana:5:k'],d['yas:6:1:k'],d['yer:aydinlar-balibey:1:k'],d['ogrenci:toplam']],[1,1,1,1,1,1,1,1,1,4]);
eq(O.satir.yer,[['aydinlar-balibey','Aydınlar - Balıbey']]);assert(O.eksik.length===4&&O.eksik.every(x=>x.m&&x.git.length===2),'Eksik kayıtlar sayfasıyla bildirilir.');
eq([d.kod,d.yenikayit,d['kapak:il'],d['imza:ad']],['719060 - 719089','1.sınıf: 2, 5.sınıf: 1','ELAZIĞ VALİLİĞİ','ALİ VELİ']);

/* belge modeli */
const bul=(M,k)=>{for(const b of M.bolumler)for(const m of [...b.maddeler,{parca:[b.son||{}]}])for(const p of m.parca){if(p.a?.k===k)return p.a;for(const r of [...(p.satir||[]),{c:p.c||[]}])for(const c of r.c)if(c.a?.k===k)return c.a}};
const M25=C.model({yil:'2025-2026',simdiki:'2026-2027',kayitlar:[]}),v25=k=>bul(M25,k)?.v;
eq(M25.bolumler.map(b=>[b.no,b.maddeler.length]),[['I',14],['II',11],['III',15],['IV',5],['V',15],['VI',8],['VII',9]],'Bölüm ve madde yapısı belgedeki gibi.');
eq(['yon:T:t','brans:T:t','per:T:t','sinif:T:t','tas:T:t','yas:iT:e','yeni:2025-2026:T:t','mezun:2024-2025:t','odul:2024-2025:1:teso'].map(v25).slice(0,3),['2','12','2']);
eq(['tas:T:t','yas:iT:e','yas:iT:k','yeni:2025-2026:T:t','mezun:2024-2025:t','odul:2024-2025:1:teso','misyon'].map(k=>v25(k).slice(0,14)),['87','26','12','26','17','%28','Öğrencilerimiz'],'2025-2026 okulun belgesindeki değerlerle gelir.');
const kayit={id:'brifing-2026-2027',elle:{'yon:mudur:k':'3',ogrenim:'Tam gün',vizyon:null}};
const M26=C.model({yil:'2026-2027',simdiki:'2026-2027',kayitlar:[kayit],canli:O,bugun:'23/12/2026'}),a26=k=>bul(M26,k);
eq([a26('yon:mudur:k').s,a26('yon:mudur:k').v,a26('yon:mudur:k').oto,a26('yon:T:t').v],['elle','3','0','5'],'Elle yazılan öne geçer, toplam ona göre hesaplanır, uygulamadaki değer saklanır.');
eq([a26('ogrenim').v,a26('vizyon').s,a26('misyon').s,a26('imza:tarih').v],['Tam gün','miras','miras','23/12/2026'],'null elle kaydı kaldırır; metinler önceki yıldan gelir.');
eq([a26('tekrar:2026-2027:1:e').v,a26('lgs:2024-2025:tur').v,a26('mezun:2025-2026:t').v,a26('devam:2024-2025:oran10').v],['','6,43','15',''],'Yıla bağlı sayı yeni yıla taşınmaz; geçmiş yıllar yılıyla gelir; mezun sayısı önceki yılın 8. sınıfından.');
eq(bul(C.model({yil:'2027-2028',simdiki:'2027-2028',kayitlar:[{id:'brifing-2026-2027',elle:{'mezun:2025-2026:k':'9'}}],canli:O}),'mezun:2025-2026:k').v,'9','Geçmiş yıl düzeltmesi sonraki yıllarda korunur.');
/* veri yoksa önceki yılın sayısı yeni yılınmış gibi görünmez */
const bosM=C.model({yil:'2026-2027',simdiki:'2026-2027',kayitlar:[],canli:C.otomatik({},'2026-2027')});eq([bul(bosM,'yon:mudur:e').v,bul(bosM,'yon:mudur:e').s],['','bos']);
/* geçmiş yıl, o yıl saklanan anlık değerle açılır */
const M27=C.model({yil:'2026-2027',simdiki:'2027-2028',kayitlar:[{id:'brifing-2026-2027',elle:{},oto:JSON.stringify({d:O.d,satir:O.satir})}]});eq(bul(M27,'sinif:1:k').v,'1');
/* başka okul: hazır değerler gelmez, satır adları gelir */
const B=C.model({yil:'2025-2026',simdiki:'2025-2026',kayitlar:[],canli:C.otomatik({},'2025-2026'),tohum:false});eq([bul(B,'misyon').v,bul(B,'L:odalar:0:ad').v,bul(B,'L:odalar:0:s').v],['','Müdür Odası','']);
assert(!JSON.stringify(B).includes('Koruk')&&!JSON.stringify(B).includes('BAYKAR'),'Başka okulun dosyasında bu okulun bilgisi bulunmaz.');

/* sayfalama: her madde bir kez, sırayla; hiçbir sayfa taşmaz; uzun metin kayıpsız bölünür (ölçü: satır sayısı) */
const olc=h=>{const metin=h.replace(/<br>/g,'\n').split(/<\/tr>|<\/div>/).map(x=>x.replace(/<[^>]*>/g,'')).filter(x=>x.trim());return metin.reduce((t,x)=>t+x.split('\n').reduce((n,s)=>n+Math.max(1,Math.ceil(s.length/80)),0),0)};
const uzun=Array.from({length:120},(_,i)=>`${i+1}. satır `+'sözcük '.repeat(20).trim()).join('\n');
for(const elle of [{},{tarihce:uzun}]){
 const M=C.model({yil:'2026-2027',simdiki:'2026-2027',kayitlar:[{id:'brifing-2026-2027',elle}],canli:O}),Y=C.yerlestir(M,olc,60);
 Y.sayfalar.forEach((h,i)=>assert(olc(h)<=60,`Sayfa ${i+1} taşmamalı.`));
 eq(Y.icindekiler.filter(x=>!x.bolum).length,77,'Her madde içindekilerde bir kez.');
 Y.icindekiler.reduce((o,x)=>(assert(x.sayfa>=o,'Sayfa numaraları artan sırada.'),x.sayfa),1);
 if(elle.tarihce){const p=[...Y.sayfalar.join('').matchAll(/data-k="tarihce" data-dilim="\d+" data-bag="(\w*)">([\s\S]*?)<\/div>/g)];assert(p.length>1);eq(p.map(x=>x[2].replace(/<br>/g,'\n')+({satir:'\n',bosluk:' '}[x[1]]||'')).join(''),uzun,'Bölünen metin kayıpsız birleşir.')}
}
assert(C.icindekilerSayfalari(Array.from({length:84},(_,i)=>i%12?{no:i,ad:'x',sayfa:1}:{bolum:'I',ad:'y',sayfa:1})).length===2);
/* kaçış */
assert(!C.tabloHtml({gen:[1],bas:[[{m:'<b>'}]],satir:[{c:[{a:{k:'"x',v:'<img>',s:'elle'}}]}]}).includes('<img'),'Metinler kaçışlanır.');

/* uygulama bağlantıları */
assert(/\['brifing','Brifing Dosyası','doc'[^\]]*\{y:1,need:adminOrManager\}\]/.test(nav)&&nav.includes("'brifing:'"),'Yalnız yönetici menüsünde.');
assert(/if\(name==='brifing'\)\{[\s\S]*?BrifingModule\.open\(\)/.test(shell));
for(const f of ['js/modules/brifing-core.js?v=1','js/modules/brifing.js?v=1','js/modules/brifing-word.js?v=1','assets/brifing/meb.png','assets/brifing/bayrak.png'])assert(sw.includes(f)&&fs.existsSync(f.split('?')[0]),`${f} önbelleğe alınmalı.`);
assert(/data-staff-gender/.test(read('js/modules/management.js'))&&(read('js/modules/settings.js').match(/tur!=='brifing'/g)||[]).length===2,'Personel cinsiyeti ve idari bilgi ayrımı.');
assert(/kenarBosluk:10/.test(uiSrc)&&/akis:false/.test(uiSrc),'Her sayfada 10 mm üst / alt boşluk.');
assert(/\.brf-sayfa\{[\s\S]{0,900}?width:190mm;height:276mm/.test(css),'Kâğıt yazdırılabilir alana sığar (276 + 2×10 < 297).');
assert(!/localStorage\.setItem/.test(coreSrc+uiSrc+wordSrc));
console.log('brifing: OK');
