/* Ek Ders İşlemleri: yönetici rolü başkalarının yüklediği Ek Ders evraklarını da görür (yalnız bu kategori). */
const fs=require('fs'),assert=require('assert');
const ek=fs.readFileSync('js/modules/ek-ders.js','utf8'),doc=fs.readFileSync('js/modules/documents.js','utf8'),fr=fs.readFileSync('firestore.rules','utf8');
assert(ek.includes("SE.register('dokumanlarEkDers',col,{query:q=>q.where('kategori','==',KATEGORI)})"),'Yönetici yalnız Ek Ders kategorisini eşitlemeli.');
assert(ek.includes("...arr('dokumanlarEkDers')"),'Liste yönetici evraklarını içermeli.');
assert(doc.includes("const yoneticiEkDers=d=>d?.kategori==='Ek Ders İşlemleri'")&&doc.includes('b.adminMi||yoneticiEkDers(d)'),'Servis yönetici için Ek Ders evrakını görünür saymalı.');
assert(fr.includes("(yoneticiMi() && resource.data.kategori == 'Ek Ders İşlemleri')"),'Firestore kuralı kategoriyle sınırlı olmalı.');
console.log('OK ek-ders-yonetici-evrak');
/* Güvenlik: rol adı kuralı uygulamayla aynı (yönetici/müdür, harf biçimi gözetmez); dosya servisi yetkiyi Firestore kurallarına sorar. */
assert(fr.includes("ad.matches('(?i).*(y[oö]net[iıİ]c[iıİ]|m[uü]d[uü]r).*')"),'Rol adı kuralı yönetici ve müdür adlarını biçimden bağımsız tanımalı.');
const fn=fs.readFileSync('supabase/functions/quick-endpoint/index.ts','utf8');
for(const parca of ['jwtVerify','sinifla(yol)','yetkiVarMi(islem','dokumanVarMi(jeton','["kategori", EK_DERS]','y.sahip === uid','return false;'])assert(fn.includes(parca),'Dosya servisi yetki denetimi eksik: '+parca);
assert(!fn.includes('yol.includes(uid)'),'Eski zayıf sahiplik denetimi kalmamalı.');
console.log('OK dosya-servisi-guvenlik');
