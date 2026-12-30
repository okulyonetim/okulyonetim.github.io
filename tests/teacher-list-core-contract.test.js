const fs=require('fs');
const assert=require('assert');

const firebase=fs.readFileSync('js/firebase-init.js','utf8');
const rules=fs.readFileSync('firestore.rules','utf8');
/* Liste oluşturucu üç dosyadır: teacher-list.js (giriş/vekil), teacher-list-core.js (servis + depo), student-list-page.js (sayfa). */
const ui=['js/modules/teacher-list.js','js/modules/teacher-list-core.js','js/modules/student-list-page.js'].map(f=>fs.readFileSync(f,'utf8')).join('\n');

assert(firebase.includes("ogretmenListeSablon:'oy_ogretmenListeSablon'"),'Öğretmen liste şablonu merkezi COL haritasında kalmalı.');
assert(firebase.includes("ogretmenListeKayit:'oy_ogretmenListeKayit'"),'Öğretmen liste kayıtları merkezi COL haritasında kalmalı.');
assert(rules.includes('match /oy_ogretmenListeSablon/{id}'),'Öğretmen liste şablonu sahiplik kuralı korunmalı.');
assert(rules.includes('match /oy_ogretmenListeKayit/{id}'),'Öğretmen liste kayıt sahiplik kuralı korunmalı.');
assert(rules.includes('request.resource.data.ogretmenId == kendiOgretmenIdsi()'),'Öğretmen liste yazmaları bağlı öğretmen kimliğiyle sınırlandırılmalı.');

for(const token of [
  'secilenKeyler','sutunSirasi','ozelSutunlar','satirlar','sutunGenislikleri','sutunHizalama','baslikBilgisi',
  'Sıra No','Ad Soyad','Öğrenci No','Cinsiyet','Veli Adı','Telefon 1','Telefon 2','Adres','Servis','Sosyal Kulüp','Notlar',
  'data-teacher-list-column','data-teacher-list-move','data-teacher-list-align','data-teacher-list-width','data-teacher-list-custom-add',
  'data-teacher-list-report','data-teacher-list-excel','data-teacher-list-save','data-teacher-list-template-save',
  'A4 Önizleme / PDF',"Excel'e Aktar",'Dikey A4','Yatay A4'
]) assert(ui.includes(token),`Öğrenci Listesi Oluşturucu gerçek davranış sözleşmesi eksik: ${token}`);

assert(ui.includes("SyncEngine.register('ogretmenListeSablon'"),'Liste şablonları merkezi SyncEngine ile hydrate edilmeli.');
assert(ui.includes("SyncEngine.register('ogretmenListeKayit'"),'Kayıtlı çizelgeler merkezi SyncEngine ile hydrate edilmeli.');
assert(ui.includes("device().set('ogretmenListeSablon'"),'Şablon yazımı merkezi DeviceData üzerinden kalmalı.');
assert(ui.includes("device().add('ogretmenListeKayit'"),'Çizelge yazımı merkezi DeviceData üzerinden kalmalı.');
for(const token of ['global.OgretmenListeUI={','open:openUI','render:renderUI','newDraft','openRecord','openReport','exportExcel','close:closeUI']) {
  assert(ui.includes(token),`Zengin Liste Oluşturucu UI API/lifecycle sözleşmesi eksik: ${token}`);
}

console.log('Öğrenci Listesi Oluşturucu: gerçek koleksiyon + local-first + sütun/şablon/A4/Excel + lifecycle sözleşmesi başarılı.');
{
  const l=require('fs').readFileSync('js/app-loader.js','utf8');
  require('assert')(l.includes("${kutu('leftFooter')}${kutu('rightFooter')}")&&l.includes("'Düzenleyen\\nMüdür Yardımcısı'")&&l.includes("'Onaylayan\\nOkul Müdürü'")&&/\.tl-imza\{display:flex;justify-content:space-between/.test(l),'Öğretmen listesi: solda düzenleyen müdür yardımcısı, sağda onaylayan okul müdürü.');
}
