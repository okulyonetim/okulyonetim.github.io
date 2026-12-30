/* Mal bildirim formu: öğretmenden gelen bilgiler, tek kâğıda iki sayfa, özel verinin kaydedilmemesi. */
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const src=fs.readFileSync('js/modules/mal-bildirim.js','utf8'),w={console,document:{}};w.window=w;vm.runInNewContext(src,w);
const C=w.MalBildirimCekirdek;
const f=C.yeniForm({id:'t',ad:'Ayşe Nur',soyad:'Demir',brans:'Türkçe',tcKimlikNo:'11111111110',dogumTarihi:'1985-06-15'},'Deneme Ortaokulu');
assert.strictEqual(f.gorev,'Türkçe Öğretmeni');assert.strictEqual(f.kisi[0].tc,'11111111110');assert.strictEqual(f.kisi[0].dogum,'15.06.1985');
assert.strictEqual(C.yeniForm({unvan:'Müdür Yardımcısı',brans:'Türkçe'}).gorev,'Müdür Yardımcısı');
f.kisi.push({ad:'Can Demir',yakin:'Eşi',tc:'22222222220'});f.tasinmaz.push({deger:'2750000',cins:'Bina',adres:'Uzun '.repeat(20),sahip:1},{sahip:0});
const h=C.belge(f);
assert.strictEqual((h.match(/class="mbf-sayfa"/g)||[]).length,2,'Ön ve arka yüz: tam iki sayfa.');
assert(h.includes('2.750.000 TL')&&h.includes('Deneme Ortaokulu')&&h.includes('>Ayşe Nur<')&&h.includes('DEMİR'));
assert.strictEqual((h.match(/22222222220/g)||[]).length,2,'Malın sahibinin T.C. numarası kimlik bölümünden gelir.');
assert.strictEqual((h.match(/11111111110/g)||[]).length,1,'Boş eklenen satır basılmaz.');
/* satır yükseklikleri sayfayı taşırmaz: bütün satırlar uzun olsa da olmasa da */
const boy=x=>[...x.split('class="mbf-sayfa"')[1].matchAll(/<tr style="height:([\d.]+)mm"/g)].reduce((t,m)=>t+Number(m[1]),0);
assert(boy(h)<=164.5,'Ön yüz satırları ayrılan yere sığmalı: '+boy(h));
f.kisi[0].ad='<b>x</b>';assert(!C.belge(f).includes('<b>x</b>'));
assert(!/DeviceData|localStorage|indexedDB/.test(src),'Mal varlığı bilgisi kaydedilmez.');
C.BOLUM.forEach(b=>assert.strictEqual(9+b.s.reduce((t,s)=>t+s[3],0),190,b.id+' sütunları sayfa genişliğini doldurur.'));
console.log('Mal bildirim testleri geçti.');
