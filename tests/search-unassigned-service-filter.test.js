/* Arama sayfası: "Servise atanmayan" süzgeci. servisId boş ya da silinmiş bir servisi gösteren öğrenciler servissiz sayılır;
   seçili servislerle birlikte kullanılırsa "veya" mantığıyla birleşir. Kaynak gerçek shell-ui.js bloğundan çalıştırılır. */
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const ui=fs.readFileSync('js/core/shell-ui.js','utf8');
const start=ui.indexOf('function norm(v){');
const end=ui.indexOf('function setSearchCategory',start);
assert(start>=0&&end>start,'Arama bloğu bulunmalı.');
const data={
  ogretmenler:[],personel:[],notlar:[],sosyalKulupler:[],
  siniflar:[{id:'c1',ad:'3/A'}],
  servisler:[{id:'s1',servisAdi:'Servis 1'},{id:'s2',guzergah:'Köy Hattı'}],
  veliler:[
    {id:'v1',ogrenciAdi:'Ayşe Kaya',sinifId:'c1',servisId:'s1'},
    {id:'v2',ogrenciAdi:'Mehmet Demir',sinifId:'c1',servisId:'s2'},
    {id:'v3',ogrenciAdi:'Servissiz Öğrenci',sinifId:'c1'},
    {id:'v4',ogrenciAdi:'Silinmiş Servisli',sinifId:'c1',servisId:'s-silinmis'},
    {id:'v5',ogrenciAdi:'Boş Servisli',sinifId:'c1',servisId:''}
  ]
};
const ctx={arr:t=>data[t]||[],nav:()=>({search:()=>[]}),pageAllowed:()=>true,$$:()=>[]};
vm.runInNewContext(`${ui.slice(start,end)};this.searchRows=searchRows;this.studentServiceKey=studentServiceKey;this.NONE=SEARCH_NO_SERVICE`,ctx);
const base=(services)=>({category:'all',classes:new Set(),services:new Set(services),clubs:new Set(),gender:''});
const titles=rows=>Array.from(rows,r=>r.title).sort(); // vm bağlamından gelen diziyi ana dünyaya al (deepStrictEqual prototip karşılaştırır)

assert.strictEqual(ctx.NONE,'__none__');
assert.strictEqual(ctx.studentServiceKey({servisId:'s1'},data.servisler),'s1');
for(const x of [{},{servisId:''},{servisId:null},{servisId:'s-silinmis'}])assert.strictEqual(ctx.studentServiceKey(x,data.servisler),'__none__',JSON.stringify(x));

const none=ctx.searchRows('',base(['__none__']));
assert.deepStrictEqual(titles(none),['Boş Servisli','Servissiz Öğrenci','Silinmiş Servisli'],'Yalnız servisi olmayan (boş ya da silinmiş servisli) öğrenciler gelmeli.');
assert(none.every(r=>r.cat==='student'&&r.meta.includes('Servis atanmamış')),'Sonuçta "Servis atanmamış" gösterilmeli.');

const mixed=ctx.searchRows('',base(['__none__','s1']));
assert.deepStrictEqual(titles(mixed),['Ayşe Kaya','Boş Servisli','Servissiz Öğrenci','Silinmiş Servisli'],'Servise atanmayan + seçili servis birlikte "veya" olmalı.');

const only=ctx.searchRows('',base(['s2']));
assert.deepStrictEqual(titles(only),['Mehmet Demir'],'Normal servis süzgeci değişmemeli.');
assert(!only[0].meta.includes('Servis atanmamış'));

const q=ctx.searchRows('silinmiş',base(['__none__']));
assert.deepStrictEqual(titles(q),['Silinmiş Servisli'],'Arama metni servissiz süzgeciyle birlikte çalışmalı.');
assert.deepStrictEqual(titles(ctx.searchRows('servissiz',base([]))),['Servissiz Öğrenci'],'Süzgeç yokken arama davranışı aynı kalmalı.');

assert(ui.includes('data-search-service value="${SEARCH_NO_SERVICE}"')&&ui.includes('Servise atanmayan · ${unassigned}'),'Servisler grubunda "Servise atanmayan" seçeneği ve sayısı görünmeli.');
assert(ui.includes("id===SEARCH_NO_SERVICE?'Servise atanmayan'"),'Yazdırılan süzgeç özeti "Servise atanmayan" demeli.');
console.log('Arama: servise atanmayan öğrenci süzgeci başarılı.');
