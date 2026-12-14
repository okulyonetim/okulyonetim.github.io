/* Öğrenci ve sınıf için ayrıntılı (ekle/düzenle/sil) yetkiler katalogdadır.
 * Katalogun tek kaynağı js/app-loader.js içindeki PermissionService'tir (BASE_PERMISSION_CATALOG / LEGACY_PERMISSION_ALIASES). */
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const catalog=fs.readFileSync(path.join(__dirname,'..','js','app-loader.js'),'utf8');

test('student CRUD permissions are catalogued',()=>{
  for(const entry of ["['people.students','Öğrenciler','section']","['people.students.create','Öğrenci ekleme','action']","['people.students.edit','Öğrenci düzenleme','action']","['people.students.delete','Öğrenci silme','action']"])
    assert.ok(catalog.includes(entry),`Katalogda eksik: ${entry}`);
});

test('class CRUD permissions are catalogued',()=>{
  for(const entry of ["['people.classes','Sınıflar','section']","['people.classes.create','Sınıf oluşturma','action']","['people.classes.edit','Sınıf düzenleme','action']","['people.classes.delete','Sınıf silme','action']"])
    assert.ok(catalog.includes(entry),`Katalogda eksik: ${entry}`);
});

test('legacy aliases remain available for migration compatibility',()=>{
  assert.ok(catalog.includes("'people.students.create':['ogrenciler']"));
  assert.ok(catalog.includes("'people.classes.create':['siniflar']"));
});
