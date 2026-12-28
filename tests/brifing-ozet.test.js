/* Brifing özeti ve sunumu: tam dosyanın modelinden kurulur, sayılar tutar, bilgi taşımayan satırlar girmez. */
const fs=require('fs'),path=require('path'),assert=require('assert'),kok=path.join(__dirname,'..'),oku=f=>fs.readFileSync(path.join(kok,f),'utf8');
const w=global.window=global;for(const f of ['brifing-core','brifing-ozet'])require('vm').runInThisContext(oku(`js/modules/${f}.js`),{filename:f});
const C=w.BrifingCore,O=w.BrifingOzet,eq=(a,b,m)=>assert.deepStrictEqual(JSON.parse(JSON.stringify(a)),b,m),yil='2026-2027';
const veri={okul:{il:'Elazığ',mudurId:'t1',kademeler:['ilkokul','ortaokul']},okulAdlari:{ilkokul:'Koruk İlkokulu',ortaokul:'Koruk Ortaokulu'},mudur:'Ali Veli',
 siniflar:[{id:'a',ad:'1/A'},{id:'b',ad:'5/A'},{id:'c',ad:'Anasınıfı'}],servisler:[{id:'s',guzergah:'Aydınlar'}],
 ogretmenler:[{id:'t1',brans:'Fen Bilimleri',cinsiyet:'Erkek'},{id:'t2',brans:'Sınıf Öğretmenliği',cinsiyet:'Kadın'},{id:'t3',brans:'Matematik',cinsiyet:'Kadın'}],
 personel:[{id:'p',gorev:'Geçici Personel (TYP)',cinsiyet:'Kadın'}],
 veliler:[{sinifId:'a',cinsiyet:'Kız',servisId:'s'},{sinifId:'a',cinsiyet:'Erkek'},{sinifId:'b',cinsiyet:'Erkek',servisId:'s'},{sinifId:'c',cinsiyet:'Kız'}]};
const kur=elle=>{const b={yil,simdiki:yil,canli:C.otomatik(veri,yil),kayitlar:[{id:C.belgeKimligi(yil),elle}]};const M=C.model(b);M.kapak.foto='';return{M,V:O.veri(M,C.cozucu(b))}};
const {M,V}=kur({'s:bina':'Çatı su alıyor.\nBinada başka sorun bulunmamaktadır.','s:tasimali':'Herhangi bir sorun yaşanmamaktadır.',derslik:'4','b:proje':'TÜBİTAK 4006 yapıldı.'});
/* sayılar */
eq([V.ogrT.k,V.ogrT.e,V.ogrT.t,V.ogrT.tas],[2,2,4,2],'Doğum tarihi olmayan okul öncesi öğrencisi de sayılır.');
eq(V.kutu.map(x=>[x.ad,x.v]),[['Öğrenci','4'],['Öğretmen','2'],['Diğer personel','1'],['Derslik','4'],['Taşımalı öğrenci','2'],['Derslik başına öğrenci','1']]);
eq([V.kadroT.t,V.kadro.map(x=>x.ad),V.tasima.map(x=>[x.ad,x.t])],[4,['Yönetici','Sınıf öğretmeni','Branş öğretmeni','Geçici Personel (TYP)'],[['Aydınlar',2]]]);
/* metinler */
const sorun=V.metin('sorun').map(x=>[x.ad,x.a.v]);
eq(sorun,[['Bina','Çatı su alıyor.'],['Personel','Okulumuzda kadrolu hizmetli personel bulunmamaktadır.']],'Yalnız gerçek sorunlar; personel yokluğu sorundur, "sorun yok" cümlesi değildir.');
assert(V.metin('basari').some(x=>x.a.v==='TÜBİTAK 4006 yapıldı.')&&!V.metin('basari').some(x=>/bulunmamakta|kazanamam/.test(x.a.v)));
/* kısaltma tam dosyayı değiştirmez; gizlenen girmez; tam dosyada gizlenen madde de girmez */
{const x=kur({'s:bina':'Uzun metin','ozet:s:bina':'Kısa','ozet-':['kutu','metin:s:personel'],'icerik-':['V/siniflara-gore-ogrenci-sayilari']});
 eq(x.V.metin('sorun').map(y=>y.a.v),['Kısa']);eq([x.V.kutu.length,x.V.ogrenci.length],[0,0]);
 const b=x.M.bolumler.find(y=>y.kod==='VI').maddeler[0].parca[0].a;eq(b.v,'Uzun metin');
 assert(x.V.secim.find(y=>y.id==='metin:s:bina').elle&&!x.V.secim.find(y=>y.id==='kutu').acik);}
/* sayfalar: ölçü yerine satır sayısı */
const olcer={olc:h=>h.length/100,olcek:()=>2.1},oz=O.ozetSayfalari(M,V,olcer,1e6),sl=O.slaytlar(M,V,()=>1);
assert(oz.length===1&&/BRİFİNG ÖZETİ/.test(oz[0])&&/data-olcek="1.7"/.test(oz[0])&&/brf-imza/.test(oz[0]));
assert(sl.length>6&&/brf-sl-kapak/.test(sl[0])&&sl.every(h=>/^<section class="brf-sayfa brf-slayt/.test(h))&&sl[1].includes(`2 / ${sl.length}`));
assert(!/undefined|NaN/.test(oz.join('')+sl.join('')));
assert(!kur({'s:bina':'<img src=x>'}).V.metin('sorun').length||!O.ozetSayfalari(M,kur({'s:bina':'<img src=x>'}).V,olcer,1e6).join('').includes('<img src=x>'),'Metinler kaçışlanır.');
/* bağlantılar */
const ui=oku('js/modules/brifing.js'),mod=oku('js/modules/brifing-ozet.js'),shell=oku('js/core/shell-ui.js'),sw=oku('service-worker.js');
assert(shell.indexOf('brifing-ozet.js?v=1')<shell.indexOf('brifing.js?v=11')&&shell.includes('brifing-ozet.js?v=1')&&sw.includes('brifing-ozet.js?v=1'),'Modül Brifing sayfasından önce yüklenir ve çevrimdışı çalışır.');
assert(/S\.ozet\.metinler\.forEach\(x=>topla/.test(ui)&&/yon:gorunum==='sunum'\?'yatay':'dikey'/.test(ui));
assert(/setAttribute\('role','dialog'\)/.test(mod)&&/data-close/.test(mod),'Sunum Android geri tuşuyla kapanır.');
console.log('brifing-ozet: OK');
