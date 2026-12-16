/* Arama sonuçları: öğretmen, öğrenci, personel, servis ve not sonucu liste sayfası yerine kaydın kendi detayını açar.
   Satırlar kayıt kimliğini taşır; kabuk bu kimliği rotaya (detay) iletir ve ilgili modül detay açıcısını çağırır. */
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const ui=fs.readFileSync('js/core/shell-ui.js','utf8');
const start=ui.indexOf('function norm(v){'),end=ui.indexOf('function setSearchCategory',start);
assert(start>=0&&end>start,'Arama bloğu bulunmalı.');
const data={
  ogretmenler:[{id:'t1',adSoyad:'Ali Veli',brans:'Matematik'}],
  personel:[{id:'p1',adSoyad:'Ayten Hanım',gorev:'Hizmetli'}],
  notlar:[{id:'n1',baslik:'Toplantı notu',icerik:'x'}],
  sosyalKulupler:[],siniflar:[{id:'c1',ad:'3/A'}],
  servisler:[{id:'s1',guzergah:'Köy Hattı',plaka:'34 AB 1'}],
  veliler:[{id:'v1',ogrenciAdi:'Ayşe Kaya',sinifId:'c1'}]
};
const ctx={arr:t=>data[t]||[],nav:()=>({search:()=>[]}),pageAllowed:()=>true,$$:()=>[]};
vm.runInNewContext(`${ui.slice(start,end)};this.searchRows=searchRows`,ctx);
const rows=Array.from(ctx.searchRows('',{category:'all',classes:new Set(),services:new Set(),clubs:new Set(),gender:''}));
const idOf=cat=>rows.find(r=>r.cat===cat)?.id;
assert.strictEqual(idOf('teacher'),'t1');assert.strictEqual(idOf('student'),'v1');assert.strictEqual(idOf('staff'),'p1');
assert.strictEqual(idOf('service'),'s1');assert.strictEqual(idOf('note'),'n1');

/* Kabuk: tıklama detay kimliğini iletir, rota hatırlanır ve geri yüklenir; modüller detayı açar. */
assert(ui.includes("detay:r.id||''"),'Arama tıklaması detay kimliğini iletmeli.');
assert(ui.includes('applySubpage(name,page,title,detay)'),'Alt sayfa detayı almalı.');
assert(ui.includes("(a.detay||'')===(b.detay||'')"),'Aynı sayfadaki farklı detaylar ayrı görünüm sayılmalı.');
assert(ui.includes("detay:view.detay||''"),'Geri dönüşte detay korunmalı.');
assert(/PeopleModule\?\.openStudent\?\.\(detay\)/.test(ui)&&/PeopleModule\?\.openTeacherDetail\?\.\(detay\)/.test(ui));
assert(fs.readFileSync('js/modules/transport.js','utf8').includes('openServiceDetail(detayId)'));
assert(fs.readFileSync('js/modules/management.js','utf8').includes('personelDetayAc(page,detayId)'));
assert(fs.readFileSync('js/modules/communication.js','utf8').includes('openNoteDetail(item)}return true}'));
console.log('OK search-detail-route');
/* Öğrenci bilgi raporu: okul adı ve logo öğrencinin sınıf kademesine göre seçilir (ilkokul → Koruk İlkokulu, ortaokul → Şehit Remzi Yemez Ortaokulu). */
const rep=fs.readFileSync('js/modules/people-reports.js','utf8');
assert(rep.includes("sinif:sinifKaydi?.ad||''")&&rep.includes("duzey:sinifKaydi?.seviye||''"),'Öğrenci raporu sınıf kademesini rapor motoruna iletmeli.');
