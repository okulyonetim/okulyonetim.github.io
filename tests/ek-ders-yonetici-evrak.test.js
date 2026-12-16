/* Ek Ders İşlemleri: yönetici rolü başkalarının yüklediği Ek Ders evraklarını da görür (yalnız bu kategori). */
const fs=require('fs'),assert=require('assert');
const ek=fs.readFileSync('js/modules/ek-ders.js','utf8'),doc=fs.readFileSync('js/modules/documents.js','utf8'),fr=fs.readFileSync('firestore.rules','utf8'),sr=fs.readFileSync('storage.rules','utf8');
assert(ek.includes("SE.register('dokumanlarEkDers',col,{query:q=>q.where('kategori','==',KATEGORI)})"),'Yönetici yalnız Ek Ders kategorisini eşitlemeli.');
assert(ek.includes("...arr('dokumanlarEkDers')"),'Liste yönetici evraklarını içermeli.');
assert(doc.includes("const yoneticiEkDers=d=>d?.kategori==='Ek Ders İşlemleri'")&&doc.includes('b.adminMi||yoneticiEkDers(d)'),'Servis yönetici için Ek Ders evrakını görünür saymalı.');
assert(fr.includes("(yoneticiMi() && resource.data.kategori == 'Ek Ders İşlemleri')"),'Firestore kuralı kategoriyle sınırlı olmalı.');
assert(/function yoneticiMi\(\)/.test(sr)&&sr.includes('adminMi() || yoneticiMi() || request.auth.uid == sahipUid'),'Storage kuralı yönetici okumasına izin vermeli.');
console.log('OK ek-ders-yonetici-evrak');
