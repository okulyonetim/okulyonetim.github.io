/* guncellenmeTarihi metin (ISO) olarak yazılırsa artımlı (delta) sorgu belgeyi göremez; bu yüzden yazımda Tarih'e çevrilir,
   okumada da eski metin damgalı belgeler ikinci sorguyla yakalanır (Android'de eklenen tatiller web'de görünmüyordu). */
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const core=fs.readFileSync('js/core/core.js','utf8');
const m=core.match(/function writeTimestamp\(data\)\{[^\n]*\}/);assert(m,'writeTimestamp bulunmalı.');
const tarihMi=x=>Object.prototype.toString.call(x)==='[object Date]';
const wt=vm.runInNewContext(`(${m[0].replace('function writeTimestamp','function')})`);
const r1=wt({guncellenmeTarihi:'2026-12-18T05:00:00.000Z'});
assert(tarihMi(r1.guncellenmeTarihi)&&r1.guncellenmeTarihi.toISOString()==='2026-12-18T05:00:00.000Z','Metin damga Tarih olmalı.');
assert(tarihMi(wt({guncellenmeTarihi:'bozuk'}).guncellenmeTarihi),'Geçersiz metin yerine şimdiki zaman yazılmalı.');
assert(tarihMi(wt({}).guncellenmeTarihi)&&tarihMi(wt({}).updatedAt));
const d=vm.runInNewContext('new Date()');assert.strictEqual(wt({guncellenmeTarihi:d}).guncellenmeTarihi,d,'Tarih değeri değişmemeli.');
assert(core.includes(".where('guncellenmeTarihi','>',new Date(since).toISOString())"),'Delta okuma eski metin damgalı belgeleri de yakalamalı.');
console.log('OK guncelleme-tarihi-tur');
assert(core.includes('metinDamga:${def.type}')&&core.includes("typeof metinDamgali==='boolean'"),'Metin damgalı koleksiyon bilgisi bir kez tam çekimle öğrenilmeli.');
