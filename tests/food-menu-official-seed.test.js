/* Resmî ortak yemek listeleri (Ekim/Kasım/Aralık 2026): boş aya ilk kurulum verisi olarak yazılır, dolu aya dokunulmaz. */
const assert=require('assert'),fs=require('fs'),vm=require('vm');
const src=fs.readFileSync('js/modules/food-menu.js','utf8');

async function run(existing){
 const store=existing.slice(),persisted=[];
 const win={
  AppStore:{data:t=>t==='yemekMenuleri'?store:[],subscribe:()=>()=>{}},
  DeviceData:{list:()=>store,persist:async(t,rows)=>{persisted.push(rows);return true}},
  SyncEngine:{register(){},localHydrate:async()=>{},schedule(){}},
  COL:{yemekMenuleri:'yemekMenuleri',resmiTatiller:'resmiTatiller'},
  addEventListener(){},console:{info(){},warn(){},log(){}}
 };
 win.window=win;
 vm.runInNewContext(src,win,{filename:'food-menu.js'});
 await win.FoodMenuModule.prepareLocal();
 const rows=persisted.length?persisted[persisted.length-1]:[];
 return {rows:Array.from(rows),saves:persisted.length};
}
const items=(rows,key,day)=>{const r=rows.find(x=>x.id===key);const d=r?.menu?.[day];return Array.from(d?.items||[])};

(async()=>{
 const {rows,saves}=await run([]);
 assert.strictEqual(saves,1,'Üç ay tek kayıtla cihaza yazılmalı.');
 ['2026-10','2026-11','2026-12'].forEach(k=>assert(rows.some(r=>r.id===k),k+' menüsü yazılmalı.'));

 // Aralık: ilk, ortadaki ve son iş günü
 assert.deepStrictEqual(items(rows,'2026-12',1),['Kuru Köfte','Makarna','Ayran','Ekmek(75 g)']);
 assert.deepStrictEqual(items(rows,'2026-12',24),['Haşlanmış Tavuk','Salça Soslu Bulgur Pilavı','Haydari','Ekmek(75 g)']);
 assert.deepStrictEqual(items(rows,'2026-12',31),['Etli Nohut','Bulgur Pilavı','Şam Tatlısı','Ekmek(75 g)']);

 // Yalnızca 23 iş günü menülü; hafta sonları boş
 const dec=rows.find(r=>r.id==='2026-12').menu;
 const filled=Object.keys(dec).filter(d=>items(rows,'2026-12',d).length);
 assert.strictEqual(filled.length,23,'Aralık 2026’da 23 iş günü menüsü olmalı.');
 filled.forEach(d=>{
  const dow=new Date(2026,11,Number(d)).getDay();
  assert(dow>=1&&dow<=5,d+' Aralık hafta sonuna denk geliyor.');
  assert.strictEqual(items(rows,'2026-12',d).length,4,d+' Aralık: 4 kalem olmalı.');
  assert.strictEqual(items(rows,'2026-12',d)[3],'Ekmek(75 g)',d+' Aralık: son kalem ekmek olmalı.');
 });
 ['5','6','12','13','19','20','26','27'].forEach(d=>assert.strictEqual(items(rows,'2026-12',d).length,0,d+' Aralık hafta sonu boş olmalı.'));

 // Mevcut ayların verisi bozulmamalı
 assert.deepStrictEqual(items(rows,'2026-11',2),['Tavuklu Bahçıvan Kebabı','Bulgur Pilavı','Ayran','Ekmek(75 g)']);
 assert.deepStrictEqual(items(rows,'2026-10',1),['Kıymalı Kabak Musakka','Bulgur Pilavı','Ayran','Ekmek(75 g)']);

 // Kullanıcı Aralık menüsünü düzenlemişse üzerine yazılmamalı
 const mine={id:'2026-12',menu:{3:{items:['Benim Yemeğim']}}};
 const r2=await run([mine]);
 assert.deepStrictEqual(items(r2.rows,'2026-12',3),['Benim Yemeğim'],'Dolu Aralık menüsü korunmalı.');
 assert.strictEqual(items(r2.rows,'2026-12',1).length,0,'Dolu Aralık menüsüne resmî liste karıştırılmamalı.');

 // Üç ay da doluysa hiç yazma yapılmamalı
 const full=['2026-10','2026-11','2026-12'].map(id=>({id,menu:{2:{items:['X']}}}));
 assert.strictEqual((await run(full)).saves,0,'Dolu aylarda gereksiz kayıt yapılmamalı.');

 // Eski tohum fonksiyonlarının kopyaları kalmamalı
 assert(!/seedOfficialOctober2026|seedOfficialNovember2026/.test(src),'Ay başına ayrı tohum fonksiyonu kalmamalı.');
 console.log('food-menu-official-seed.test.js OK');
})().catch(e=>{console.error(e);process.exit(1)});
