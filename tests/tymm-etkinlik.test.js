const fs=require('fs');
const vm=require('vm');
const assert=require('assert');
const win={console};win.window=win;win.globalThis=win;vm.createContext(win);
vm.runInContext(fs.readFileSync('js/modules/tymm-etkinlik.js','utf8'),win);
const E=win.TymmEtkinlik,eq=(a,b,m)=>assert.strictEqual(JSON.stringify(a),JSON.stringify(b),m);
eq(E.olcutAyikla('1. Hazırlık yapılmıştır.\n\n- Katılım sağlanmıştır.\nPlanlama | az | orta | iyi'),
 [{metin:'Hazırlık yapılmıştır.'},{metin:'Katılım sağlanmıştır.'},{metin:'Planlama',duzeyler:['az','orta','iyi']}]);
eq(E.olcutAyikla(E.olcutMetni(E.olcutAyikla('A | x | y | z'))),[{metin:'A',duzeyler:['x','y','z']}]);
let s=E.haneYaz('',2,1,3);assert.strictEqual(s,'001');
assert.strictEqual(E.haneYaz(s,2,0,3),'','boşalan kayıt silinir');
const o=[{metin:'a'},{metin:'b'},{metin:'c'}];
assert.strictEqual(E.sonuc({tur:'kontrol',olcutler:o},'120'),'Evet 1/3');
assert.strictEqual(E.sonuc({tur:'analitik',olcutler:o},'321'),'6/9');
assert.strictEqual(E.sonuc({tur:'gozlem',olcutler:o},'444'),'12/12');
assert.strictEqual(E.sonuc({tur:'butuncul',olcutler:o},'3'),'3/4');
assert.strictEqual(E.sonuc({tur:'kontrol',olcutler:o},''),'');
assert(fs.readFileSync('js/modules/tymm-olcek.js','utf8').includes('js/modules/tymm-etkinlik.js'),'sekme modülü yükler');
console.log('tymm-etkinlik testleri geçti.');
