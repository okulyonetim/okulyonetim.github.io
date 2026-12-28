const fs=require('fs');
const vm=require('vm');
const assert=require('assert');
const win={console};win.window=win;win.globalThis=win;vm.createContext(win);
vm.runInContext(fs.readFileSync('js/modules/sinav-analizi-core.js','utf8'),win);
const C=win.SinavAnaliziCore,eq=(a,b,m)=>assert.strictEqual(JSON.stringify(a),JSON.stringify(b),m);

eq(C.esitPuanlar(7).reduce((a,b)=>a+b),100);
for(const n of[1,7,10,25,40])for(const not of[0,1,33,45,72.5,99,100]){
 const p=C.esitPuanlar(n),s=C.dagit(not,p,'t'+n+not);
 assert.strictEqual(C.toplam(s),not,`dağıtım toplamı ${n}/${not}`);
 assert(s.every((v,i)=>v>=0&&v<=p[i]),'soru puanı sınırı');
}
eq(C.dagit(70,[10,20,30,40],'a'),C.dagit(70,[10,20,30,40],'a'),'aynı tohum aynı sonuç');

const ogr=[1,2,3].map(i=>({id:'o'+i,ad:'Ö'+i,no:'10'+i}));
const soru=[{puan:50,kazanim:'K1'},{puan:50,kazanim:'K2'}];
const a=C.analiz(soru,ogr,{o1:{p:[50,30]},o2:{p:[20,0]},o3:{girmedi:true}},50);
assert.strictEqual(a.soru[0].basari,70,'başarı = ortalama / soru puanı');
assert.strictEqual(a.soru[1].basari,30);
assert.strictEqual(a.soru[0].ayiricilik,null,'az öğrencide ayırıcılık yok');
eq([a.ozet.giren,a.ozet.girmeyen,a.ozet.gecen,a.ozet.ortalama],[2,1,1,50]);
assert(C.degerlendirme(a,50).includes('K2'));

const b=C.analiz(soru,ogr,{o1:{p:[40,40],dinleme:90,konusma:70},o2:{p:[30,30]}},70,true);
assert.strictEqual(b.giren[0].puan,80,'yazılı %50 + dinleme %25 + konuşma %25');
eq([b.ozet.giren,b.beceriEksik.length,b.eksik.length],[1,1,1]);

eq(C.notlariAyikla('101 Ali Veli 85\n102 G\nyanlış',ogr).sonuc,{o1:{not:85},o2:{girmedi:true}});
eq(C.notlariAyikla('101\tAli Veli\t80\t90\t70\t80',ogr,true).sonuc,{o1:{not:80,dinleme:90,konusma:70}});

eq(C.planKazanimlari({satirlar:[{degerler:{unite_tema:'T1',ogrenme_ciktilari:'MAT.5.1.1. Birinci çıktı MAT.5.1.2. İkinci çıktı'}},{degerler:{ogrenme_ciktilari:'MAT.5.1.1. Birinci çıktı'}}]}),
 [{tema:'T1',ciktilar:['MAT.5.1.1. Birinci çıktı','MAT.5.1.2. İkinci çıktı']}]);

const rd=f=>fs.readFileSync(f,'utf8'),{N}=require('./helpers/app-nav').loadNav(),shell=rd('js/core/shell-ui.js');
assert.strictEqual(N.catalog().filter(x=>String(x.route).startsWith('sinav-analizi')).length,1,'menüde tek Sınav Analizi');
assert(shell.includes("name==='sinav-analizi'"),'yönlendirme');
assert(Object.values(C.TURLER).every(t=>t.sekme),'her türün sekme adı var');
assert(/sinavAnalizleri:'oy_sinavAnalizleri'/.test(rd('js/firebase-init.js')));
assert(/match \/oy_sinavAnalizleri\/\{id\}[\s\S]{0,200}sahipUid == request\.auth\.uid/.test(rd('firestore.rules')));
console.log('sinav-analizi testleri geçti.');

/* Ek analiz ve rapor stili */
{
 const g=globalThis.SinavAnaliziCore||require('../js/modules/sinav-analizi-core.js')&&globalThis.SinavAnaliziCore;
 const fs2=require('fs'),assert2=require('assert');
 const sorular=[{puan:50,kazanim:'A'},{puan:50,kazanim:'B'}],ogr=[{id:'1',ad:'Bir'},{id:'2',ad:'İki'}];
 const e=g.ekAnaliz(g.analiz(sorular,ogr,{1:{p:[50,40]},2:{p:[10,45]}}),sorular);
 assert2.strictEqual(e.ortanca,72.5);
 assert2.strictEqual(e.telafi[0].ogrenciler.map(x=>x.id).join(),'2');
 assert2.strictEqual(e.duzeyler.reduce((t,d)=>t+d.l.length,0),2);
 assert2(fs2.readFileSync(__dirname+'/../js/core/schedule-report-column-zebra.js','utf8').includes("+(opts.ekStil||'')"),'Raporun kendi stili ortak stille birlikte gitmeli.');
}
