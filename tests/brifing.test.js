/* Brifing Dosyası: otomatik sayılar, alan önceliği, yıla bağlı değerler, sayfalama ve uygulama bağlantıları */
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const read=p=>fs.readFileSync(p,'utf8');
const coreSrc=read('js/modules/brifing-core.js'),uiSrc=read('js/modules/brifing.js'),wordSrc=read('js/modules/brifing-word.js'),nav=read('js/core/app-nav.js'),shell=read('js/core/shell-ui.js'),sw=read('service-worker.js'),css=read('css/design-system-base.css');
const ctx={console};ctx.window=ctx;vm.createContext(ctx);vm.runInContext(coreSrc,ctx);new Function(uiSrc);new Function(wordSrc);
const C=ctx.BrifingCore,J=x=>JSON.parse(JSON.stringify(x)),eq=(a,b,m)=>assert.deepStrictEqual(J(a),J(b),m);

/* yıl ve yaş */
const G=new Date(2026,11,23);
eq(C.yillar('2027-2028'),['2027-2028','2026-2027','2025-2026']);eq(C.yilKaydir('2025-2026',-4),'2021-2022');
eq([C.yasOf('2020-12-23',G),C.yasOf('2020-12-24',G),C.yasOf('15.03.2019',G),C.yasOf('',G)],[6,5,7,null],'Yaş, o günkü doldurulmuş yaş (e-Okul ile aynı).');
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
const O=C.otomatik(veri,'2026-2027',G),d=O.d;
eq([d['yon:mudur:e'],d['yon:myrd:k'],d['ogrt:sinif:kad:k'],d['ogrt:sinif:gor:k'],d['ogrt:genel:kad:e'],d['brans:fen:e'],d['brans:matematik:e'],d['brans:rehberlik:e']],[1,1,1,1,1,1,0,1],'Yönetici yalnız branşta sayılır; pasif ve cinsiyetsiz öğretmen sayılmaz.');
eq([d['per:hizmetli:e'],d['per:asci:k'],d['per:memur:k'],d['per:memur:e']],[1,1,0,0]);
eq([d['sinif:1:k'],d['sinif:1:e'],d['tas:1:k'],d['gun:1:e'],d['tas:5:e'],d['ana:top:k'],d['ana:5:k'],d['yas:6:1:k'],d['yer:aydinlar-balibey:1:k'],d['ogrenci:toplam']],[1,1,1,1,1,1,1,1,1,4]);
eq(O.satir.yer,[['aydinlar-balibey','Aydınlar - Balıbey']]);assert(O.eksik.length===4&&O.eksik.every(x=>x.m&&x.git.length===2),'Eksik kayıtlar sayfasıyla bildirilir.');
eq([d.kod,d.yenikayit,d['kapak:il'],d['imza:ad']],['719060 - 719089','1.sınıf: 2, 5.sınıf: 1','ELAZIĞ VALİLİĞİ','ALİ VELİ']);

/* belge modeli */
/* personel formundaki görevler Brifing satırlarına düşer; elle eklenmiş aynı adlı satır iki kez sayılmaz */
{const ym=require('fs').readFileSync(require('path').join(__dirname,'../js/modules/management.js'),'utf8'),l=eval(ym.match(/const PERSONEL_GOREV_SECENEKLERI=(\[[^\]]*\])/)[1]);
 const tablo=['Veri Hazırlama ve Kontrol İşletmeni','Memur','Hizmetli','Geçici Personel (Hizmet Alımı)','Geçici Personel (TYP)','Güvenlik Görevlisi','Temizlik Görevlisi','Sürekli İşçi'];
 eq(l.slice(0,8),tablo,'Personel görev listesi Brifing tablosuyla aynı adları taşır.');
 const canli=C.otomatik({...veri,personel:tablo.map((gorev,i)=>({id:'g'+i,gorev,cinsiyet:i%2?'Erkek':'Kadın'}))},'2026-2027',G);
 eq(canli.satir.personel.map(x=>x[1]),tablo,'Her görev kendi satırında, tekrar etmeden sayılır.');
 const M=C.model({yil:'2026-2027',simdiki:'2026-2027',canli,kayitlar:[{id:'brifing-2026-2027',elle:{'personel+':[{ad:'Sürekli İşçi',k:'',e:'1'},{ad:'Bahçıvan',k:'',e:'1'}]}}]});
 const satir=M.bolumler.flatMap(b=>b.maddeler).find(m=>m.ad==='Diğer Personel Sayıları').parca[0].satir,ad=satir.map(r=>r.c[0].a?.v||r.c[0].m);
 eq(ad,[...tablo,'Bahçıvan','TOPLAM']);eq(satir.at(-1).c[3].a.v,'9','Elle satır personel kaydıyla çift sayılmaz.');}
const bul=(M,k)=>{for(const b of M.bolumler)for(const m of [...b.maddeler,{parca:[b.son||{}]}])for(const p of m.parca){if(p.a?.k===k)return p.a;for(const r of [...(p.satir||[]),{c:p.c||[]}])for(const c of r.c)if(c.a?.k===k)return c.a}};
const M25=C.model({yil:'2025-2026',simdiki:'2026-2027',kayitlar:[]}),v25=k=>bul(M25,k)?.v;
eq(M25.bolumler.map(b=>[b.no,b.maddeler.length]),[['I',14],['II',11],['III',15],['IV',5],['V',15],['VI',9],['VII',11]],'Bölüm ve madde yapısı belgedeki gibi.');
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
/* yıl kaydı: geçmiş yıl kaydedildiği hâliyle açılır; elle değişiklikte toplam yeniden hesaplanır */
{const C26=C.cozucu({yil:'2026-2027',simdiki:'2026-2027',kayitlar:[kayit],canli:O}),harita=new Map();const M=C.model({yil:'2026-2027',simdiki:'2026-2027',kayitlar:[kayit],canli:O,bugun:'23/12/2026'});
 for(const b of M.bolumler){for(const m of b.maddeler)for(const p of m.parca){if(p.a)harita.set(p.a.k,p.a);for(const r of p.satir||[])for(const c of r.c)if(c.a)harita.set(c.a.k,c.a)}for(const c of b.son?.c||[])if(c.a)harita.set(c.a.k,c.a)}
 const son=C.sonHal(harita,C26);assert(son.l.mudurler.length===5&&son.a.ogrenim==='Tam gün'&&!Object.keys(son.a).some(k=>k.startsWith('L:')));
 const eski=[{id:'brifing-2025-2026',elle:{misyon:'sonradan değişti'}},{...kayit,oto:JSON.stringify({d:O.d,satir:O.satir}),son:JSON.stringify(son)}];
 const G=C.model({yil:'2026-2027',simdiki:'2027-2028',kayitlar:eski,bugun:'01/01/2028'}),g=k=>bul(G,k).v;
 assert(g('misyon').startsWith('Öğrencilerimiz')&&g('imza:tarih')==='23/12/2026'&&g('yon:T:t')==='5'&&g('L:mudurler:4:ad')==='Bilal BAYKAR','Geçmiş yıl sonradan değişmez.');
 eski[1].elle={...kayit.elle,'yon:mudur:k':'1'};eq(bul(C.model({yil:'2026-2027',simdiki:'2027-2028',kayitlar:eski}),'yon:T:t').v,'3')}

/* kapak resmi: yılın resmi, yoksa önceki yılınki; boş metin kaldırılmış demektir */
{const R='data:image/jpeg;base64,AAAA',k=(y,resim)=>({id:C.kapakKimligi(y),resim}),r=(l,y)=>C.kapakResmi(l,y);
 eq([r([],'2026-2027'),r([k('2025-2026',R)],'2026-2027'),r([k('2025-2026',R),k('2026-2027','')],'2026-2027'),r([k('2026-2027',R)],'2025-2026'),r([k('2026-2027','javascript:x')],'2026-2027')],['',R,'','','']);
 const h=C.kapakHtml({...M26.kapak,foto:R}),b=C.kapakHtml(M26.kapak);assert(h.includes('brf-kapak--foto')&&h.includes(R)&&h.includes('BRİFİNG DOSYASI')&&!b.includes('<img')&&b.includes('BRİFİNG<br>DOSYASI'));
 for(const [ad,mm] of [['KAPAK_FOTO',276],['KAPAK',276]]){const m=new RegExp(`${ad}=\\[([\\d,]+)\\]`).exec(wordSrc)[1].split(',').map(Number);assert.strictEqual(m.reduce((a,b)=>a+b),mm);assert(css.includes('grid-template-rows:'+m.map(x=>x+'mm').join(' ')),`${ad}: Word ve kâğıt satırları aynı.`)}
 assert(uiSrc.includes("/^brifing-\\d{4}-\\d{4}$/"),'Kapak resmi belgesi yıl dosyası sayılmaz.')}

/* açılır listeler */
vm.runInContext(read('js/modules/brifing-secenek.js'),ctx);const SC=ctx.BrifingSecenek,ort={yil:'2026-2027',bugun:'23/12/2026',ogretmenler:[{ad:'A B'},{ad:'M D',yonetici:true}],dersler:['Seçmeli Satranç','Matematik'],branslar:['Rehberlik'],gecmis:k=>k==='deger'?['Hoşgörü\nDürüstlük']:k==='ogrenim'?['Yarım gün']:[]};
eq(SC.al('L:mudurler:0:ad',ort).l,['M D','A B'],'Yönetici adları önce.');eq(SC.al('L:brans+:0:ad',ort).l,['Rehberlik']);
assert(SC.al('secmeli:5:ders',ort).l.includes('Seçmeli Satranç')&&!SC.al('secmeli:5:ders',ort).l.includes('Matematik'));
assert(SC.al('ogrenim',ort).l.includes('Yarım gün')&&SC.al('deger',ort).l.includes('Hoşgörü')&&SC.al('deger',ort).l.filter(x=>x==='Dürüstlük').length===1,'Önceki yıllarda yazılanlar listeye girer, yinelenmez.');
eq([SC.al('yon:mudur:k',ort),SC.al('telefon',ort)],[null,null]);eq([SC.degistir('a, b','c',', '),SC.degistir('a, b','a',', '),SC.degistir('eski','yeni','')],['a, b, c','b','yeni']);
/* sayı ve metin alanlarının listeleri: bütün bölümlerde seçenek var */
for(const k of ['amac','misyon','vizyon','deger','ilke','calisan','ozellik','kayitkabul','yatili','alan','derslik','guvenlik','lojman','kantin','p:kapasite','s:bina','s:ogretmen','s:personel','s:kontenjan','s:kapasite','s:tasimali','s:diger','s:oneri','b:spor','b:sanat','b:ulusal','b:uluslararasi','b:proje','imza:unvan','L:odalar:0:ad','L:teknoloji:0:s','L:katlar:0:idari','L:bina:0:yapi'])assert(SC.al(k,ort)?.l.length,`${k} için seçenek olmalı.`);

/* başka okul: hazır değerler gelmez, satır adları gelir */
const B=C.model({yil:'2025-2026',simdiki:'2025-2026',kayitlar:[],canli:C.otomatik({},'2025-2026'),tohum:false});eq([bul(B,'misyon').v,bul(B,'L:odalar:0:ad').v,bul(B,'L:odalar:0:s').v],['','Müdür Odası','']);
assert(!JSON.stringify(B).includes('Koruk')&&!JSON.stringify(B).includes('BAYKAR'),'Başka okulun dosyasında bu okulun bilgisi bulunmaz.');

/* sayfalama: her madde bir kez, sırayla; hiçbir sayfa taşmaz; uzun metin kayıpsız bölünür (ölçü: satır sayısı) */
const olc=h=>{const metin=h.replace(/<br>/g,'\n').split(/<\/tr>|<\/div>/).map(x=>x.replace(/<[^>]*>/g,'')).filter(x=>x.trim());return metin.reduce((t,x)=>t+x.split('\n').reduce((n,s)=>n+Math.max(1,Math.ceil(s.length/80)),0),0)};
const uzun=Array.from({length:120},(_,i)=>`${i+1}. satır `+'sözcük '.repeat(20).trim()).join('\n');
for(const elle of [{},{tarihce:uzun}]){
 const M=C.model({yil:'2026-2027',simdiki:'2026-2027',kayitlar:[{id:'brifing-2026-2027',elle}],canli:O}),Y=C.yerlestir(M,olc,60);
 Y.sayfalar.forEach((h,i)=>assert(olc(h)<=60,`Sayfa ${i+1} taşmamalı.`));
 eq(Y.icindekiler.filter(x=>!x.bolum).length,80,'Her madde içindekilerde bir kez.');
 Y.icindekiler.reduce((o,x)=>(assert(x.sayfa>=o,'Sayfa numaraları artan sırada.'),x.sayfa),1);
 if(elle.tarihce){const p=[...Y.sayfalar.join('').matchAll(/data-k="tarihce" data-dilim="\d+" data-bag="(\w*)">([\s\S]*?)<\/div>/g)];assert(p.length>1);eq(p.map(x=>x[2].replace(/<br>/g,'\n')+({satir:'\n',bosluk:' '}[x[1]]||'')).join(''),uzun,'Bölünen metin kayıpsız birleşir.')}
}
/* LGS yerleşme ve bursluluk: toplam ve oran hesaplanır, sınava giren LGS tablosundan gelir, içindekilerde yer alır */
{const M=C.model({yil:'2026-2027',simdiki:'2026-2027',canli:O,kayitlar:[{id:'brifing-2026-2027',elle:{'lgsyer:2024-2025:kazanan':'4','lgsyer:2024-2025:fen':'1','lgsyer:2024-2025:anadolu':'2','burs:2024-2025:5:kat':'10','burs:2024-2025:8:kat':'10','burs:2024-2025:5:kaz':'1','burs:2024-2025:8:kaz':'4','s:tasimali':'Yol sorunu'}}]}),v=k=>bul(M,k).v;
 eq(['lgsyer:2024-2025:giren','lgsyer:2024-2025:t','lgsyer:2024-2025:oran','burs:2024-2025:kat','burs:2024-2025:kaz','burs:2024-2025:oran','burs:2025-2026:oran','s:tasimali'].map(v),['14','3','%21','20','5','%25','','Yol sorunu']);
 const ad=C.yerlestir(M,olc,60).icindekiler.map(x=>x.ad);for(const a of ['LGS Nitelikli Liselere Yerleşme Durumu','Bursluluk Sınavı (İOKBS) Sonuçları','Taşımalı Eğitim ile İlgili Sorunlar'])assert(ad.includes(a),`${a} içindekilerde olmalı.`)}

/* içerik seçimi: gizlenen bölüm/madde/alt tablo/satır düşer, numaralar ve toplamlar yenilenir; bölüm ve madde eklenir */
{const M0=C.model({yil:'2026-2027',simdiki:'2026-2027',kayitlar:[],canli:O}),kim=new Set(M0.tum.flatMap(b=>[b.kod,...b.maddeler.flatMap(m=>[m.id,...m.alt.map(a=>a.id)])]));
 assert.strictEqual(kim.size,M0.tum.reduce((t,b)=>t+1+b.maddeler.reduce((n,m)=>n+1+m.alt.length,0),0),'Kimlikler tek.');
 for(const k of C.KONULAR)for(const x of k.icerik)assert(kim.has(x),`${x} belgede bulunmalı.`);
 const el={};for(const k of C.KONULAR)for(const [ad,l] of C.konuYaz(k,x=>el[x]||[],false))el[ad]=l;
 assert(C.KONULAR.every(k=>!C.konuAcik(k,x=>el[x]||[])));
 Object.assign(el,{'bolum+':[{id:'b-1',ad:'Taşımalı Eğitim'}],'madde+':[{id:'m-1',bolum:'b-1',ad:'Taşıma Sorunları',tur:'tablo',kolon:'Güzergâh|Sorun'},{id:'m-2',bolum:'VI',ad:'Servis Sorunları',tur:'metin',sonra:'VI/personel-ile-ilgili-sorunlar'}],'tablo-m-1':[{ad:'Aydınlar',c1:'Yol'}],'ek:m-2':'Gecikme','yon-':['mbas'],'yon+':[{ad:'Müdür Vekili',k:'2',e:''}],'lgs-':['2023-2024'],'lgs+':[{ad:'2022-2023',c1:'1'}]});
 const ky=[{id:'brifing-2026-2027',elle:el}],M=C.model({yil:'2026-2027',simdiki:'2026-2027',kayitlar:ky,canli:O});
 eq(M.bolumler.map(b=>[b.no,b.kod]),[['I','I'],['II','II'],['III','III'],['IV','V'],['V','VI'],['VI','VII'],['VII','b-1']],'Pansiyon bölümü kalkınca numaralar yeniden verilir.');
 assert(!/okul öncesi|pansiyon/i.test(C.yerlestir(M,olc,60).sayfalar.join('')),'Okul öncesi ve pansiyon hiçbir yerde kalmaz.');
 eq([bul(M,'yon:T:t').v,bul(M,'yon:mbas:k'),bul(M,'ek:m-2').v,bul(M,'L:tablo-m-1:0:c1').v,bul(M,'L:lgs+:0:c1').v,M.bolumler[4].maddeler[3].ad,!!M.bolumler[6].son,!!M.bolumler[5].son],['4',null,'Gecikme','Yol','1','Servis Sorunları',true,false].map((x,i)=>i===1?undefined:x));
 const Y=C.yerlestir(M,olc,60);Y.sayfalar.forEach((h,i)=>assert(olc(h)<=60,`Sayfa ${i+1} taşmamalı.`));
 for(let H=40;H<90;H++)C.yerlestir(M,olc,H).sayfalar.forEach(h=>assert(h.lastIndexOf('data-madde=')>=h.lastIndexOf('data-bolum='),'Bölüm başlığı sayfa sonunda yalnız kalmaz.'));
 eq(Y.icindekiler.filter(x=>!x.bolum).length,M.bolumler.reduce((t,b)=>t+b.maddeler.length,0));
 /* sonraki yıl aynı seçimle başlar; hepsi kapatılsa da hata olmaz */
 eq(C.model({yil:'2027-2028',simdiki:'2027-2028',kayitlar:ky,canli:O}).bolumler.length,7);
 const hic=C.model({yil:'2026-2027',simdiki:'2026-2027',kayitlar:[{id:'brifing-2026-2027',elle:{'icerik-':['I','II','III','IV','V','VI','VII']}}],canli:O});eq([hic.bolumler.length,C.yerlestir(hic,olc,60).sayfalar.length],[0,0]);
 /* yeniden açmak yalnız o konunun satırlarını getirir */
 eq(C.konuYaz(C.KONULAR[0],x=>({'brans-':['okuloncesi','fen']})[x]||[],true).find(x=>x[0]==='brans-')[1],['fen'])}

assert(C.icindekilerSayfalari(Array.from({length:87},(_,i)=>i%12?{no:i,ad:'x',sayfa:1}:{bolum:'I',ad:'y',sayfa:1})).length===2);
/* üst başlık ve kapak yazıları büyük harf (Türkçe i/İ), okul adı tek satır */
eq([M26.ust.okul.v,M26.ust.ad,M26.kapak.okul.v,M26.kapak.alt.v],['KORUK İLKOKULU / ŞEHİT REMZİ YEMEZ ORTAOKULU MÜDÜRLÜĞÜ','2026-2027 EĞİTİM VE ÖĞRETİM YILI BRİFİNG DOSYASI','KORUK İLKOKULU / ŞEHİT REMZİ YEMEZ ORTAOKULU MÜDÜRLÜĞÜ','ELAZIĞ 2026']);
assert.strictEqual(M26.ust.okul.v,M26.ust.okul.v.toLocaleUpperCase('tr'),'Dokunup çıkmak elle kayıt oluşturmaz.');
assert(/\.brf-okul\{white-space:nowrap\}/.test(css)&&/tekSatir\(o\.el,M\.ust\.okul/.test(uiSrc),'Okul adı tek satıra sığdırılır.');
/* kapanış çizgileri: birleşik hücreler dahil sağ sütun ve alt satır */
{const h=C.tabloHtml({gen:[1,1,1],bas:[[{m:'a',rs:2},{m:'b'},{m:'c',rs:2}],[{m:'d'}]],satir:[{c:[{m:'e',rs:2},{m:'f'},{m:'g'}]},{c:[{m:'h'},{m:'i'}]}]}),k=m=>new RegExp(`<t[hd]([^>]*)>${m}<`).exec(h)[1];
 eq(['a','c','d','e','f','g','h','i'].map(m=>[/brf-sag/.test(k(m)),/brf-dip/.test(k(m))].map(Number).join('')),['00','10','00','01','00','10','01','11'])}
/* kaçış */
assert(!C.tabloHtml({gen:[1],bas:[[{m:'<b>'}]],satir:[{c:[{a:{k:'"x',v:'<img>',s:'elle'}}]}]}).includes('<img'),'Metinler kaçışlanır.');

/* uygulama bağlantıları */
assert(/\['brifing','Brifing Dosyası','doc'[^\]]*\{y:1,need:adminOrManager\}\]/.test(nav)&&nav.includes("'brifing:'"),'Yalnız yönetici menüsünde.');
assert(/if\(name==='brifing'\)\{[\s\S]*?BrifingModule\.open\(\)/.test(shell));
for(const f of ['js/modules/brifing-core.js?v=8','js/modules/brifing.js?v=11','js/modules/brifing-secenek.js?v=3','js/modules/brifing-word.js?v=8','assets/brifing/meb.png','assets/brifing/bayrak.png'])assert(sw.includes(f)&&fs.existsSync(f.split('?')[0]),`${f} önbelleğe alınmalı.`);
assert(/data-staff-gender/.test(read('js/modules/management.js'))&&(read('js/modules/settings.js').match(/tur!=='brifing'/g)||[]).length===2,'Personel cinsiyeti ve idari bilgi ayrımı.');
assert(/kenarBosluk:10/.test(uiSrc)&&/akis:false/.test(uiSrc),'Her sayfada 10 mm üst / alt boşluk.');
assert(/\.brf-sayfa\{[\s\S]{0,900}?width:190mm;height:276mm/.test(css),'Kâğıt yazdırılabilir alana sığar (276 + 2×10 < 297).');
assert(/data-brf-kaydet/.test(uiSrc)&&/son:JSON\.stringify/.test(uiSrc)&&/SyncEngine\?\.pull/.test(uiSrc),'Kaydet düğmesi, son hâl kaydı ve önce veritabanından çekme.');
for(const r of css.match(/[^\n]*\.brf-t(?: tr th|\{)[^\n]*border-color[^\n]*/g)||[])assert(!/border:0 solid var/.test(r));assert((css.match(/border-style:solid!important;border-color:var\(--brf-tablo\)!important/g)||[]).length===1,'Tablo çizgileri tek renk, tek kalınlık; rapora gömülünce kaybolmaz.');
assert(css.includes('.ka-report:not(#_x):not(#_y) .brf-sayfa :is(span,b,small){color:inherit!important}'),'Koyu temada kâğıttaki yazılar okunur kalır.');
assert(!/localStorage\.setItem/.test(coreSrc+uiSrc+wordSrc));
console.log('brifing: OK');
