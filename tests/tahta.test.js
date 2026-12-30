/* Tahtaya Gönder: kod ayıklama, dosya türü, öğrenci adı, tahta sayfası sözleşmesi. */
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const oku=f=>fs.readFileSync(f,'utf8');
const w={console,document:{}};w.window=w;vm.createContext(w);vm.runInContext(oku('js/core/tahta-servis.js'),w);vm.runInContext(oku('js/modules/tahta.js'),w);
const S=w.TahtaServis,C=w.TahtaCekirdek;
assert.strictEqual(S.temizKod(' k7m 4px '),'K7M4PX');
assert.strictEqual(S.koddan('https://okulyonetim.github.io/tahta/?K7M4PX'),'K7M4PX');assert.strictEqual(S.koddan('?tahta=k7m4px'),'K7M4PX');assert.strictEqual(S.koddan('https://baska.example/sayfa'),'');
assert.strictEqual(C.turu('Not.PDF'),'pdf');assert.strictEqual(C.turu('a','image/jpeg'),'foto');assert.strictEqual(C.turu('sunu.pptx'),'dosya');assert.strictEqual(C.turu('film.mp4','video/mp4'),'');assert.strictEqual(C.turu('x.exe'),'');
assert.strictEqual(C.kisaAd('Ali Emre Yıldız'),'Ali Emre Y.');assert.strictEqual(C.kisaAd('Can'),'Can');
const t=oku('tahta/tahta.js'),h=oku('tahta/index.html');
assert(!/collection\('(?!oy_tahta)/.test(t),'Tahta yalnız kendi kaydına erişir.');assert(!/\.set\(|\.delete\(/.test(t.replace(/styles?\./g,'')),'Tahta kayıt açmaz, silmez.');
assert((t.match(/ref\.update\(\{(\w+):/g)||[]).every(x=>x==='ref.update({tahta:'),'Tahta yalnız "tahta" alanını yazar.');
assert(!/auth-compat|storage-compat/.test(h),'Tahtada giriş kitaplığı yoktur.');
for(const f of h.match(/(?:src|href)="(?!https)([^"?]+)/g))assert(fs.existsSync('tahta/'+f.split('"')[1]),'Eksik dosya: '+f);
assert(!/yol:/.test(/belge:true[^}]*/.exec(oku('js/modules/tahta.js'))[0]),'Dökümanlardan açılan belge ders bitince silinmez.');
console.log('Tahta testleri geçti.');
