/* Resmî ortak yemek listeleri (Ekim/Kasım/Aralık 2026): sunucu eşitlemesinden SONRA, yalnızca boş kalan aylara tohumlanır.
 * Yetkili kullanıcıda senkronizasyon kuyruğuna (DeviceData.set) yazılır; yetkisiz/çevrimdışıysa yerel taslak olur. */
const assert=require('assert'),fs=require('fs'),vm=require('vm');
const src=fs.readFileSync('js/modules/food-menu.js','utf8'),dataSrc=fs.readFileSync('js/modules/food-official-menus.js','utf8');

async function run({existing=[],remote=[],online=true,admin=true}={}){
 let cur=existing.slice();const calls=[];
 const win={
  AppStore:{data:t=>t==='yemekMenuleri'?cur:[],get:()=>({}),subscribe:()=>()=>{}},
  DeviceData:{
   list:()=>cur,
   persist:async(t,rows)=>{calls.push({op:'persist',ids:rows.map(r=>r.id)});cur=rows.slice();return rows},
   set:async(t,col,id,data,opts)=>{calls.push({op:'set',id,data,opts});cur=cur.filter(r=>r.id!==id).concat({id,...data});return true}
  },
  SyncEngine:{register(){},localHydrate:async()=>{},schedule(){},sync:async()=>{calls.push({op:'sync'});if(remote.length)cur=cur.concat(remote)}},
  PermissionService:{can:()=>false},
  AKTIF_KULLANICI:{admin},
  COL:{yemekMenuleri:'yemekMenuleri',resmiTatiller:'resmiTatiller'},
  addEventListener(){},console:{info(){},warn(){},log(){}}
 };
 if(online)win.navigator={onLine:true};
 win.window=win;
 vm.runInNewContext(dataSrc,win,{filename:'food-official-menus.js'});
 vm.runInNewContext(src,win,{filename:'food-menu.js'});
 await win.FoodMenuModule.prepareLocal();
 return {calls,rows:cur};
}
const items=(rows,key,day)=>{const r=rows.find(x=>x.id===key);return Array.from(r?.menu?.[day]?.items||[])};
const sets=c=>c.calls.filter(x=>x.op==='set');

(async()=>{
 // 1) Yetkili + çevrimiçi: önce eşitleme, sonra üç ay kuyruğa yazılır
 const a=await run();
 const order=a.calls.map(x=>x.op);
 assert(order.indexOf('sync')>=0&&order.indexOf('sync')<order.indexOf('set'),'Tohumlama sunucu eşitlemesinden sonra yapılmalı.');
 assert.deepStrictEqual(sets(a).map(x=>x.id).sort(),['2026-10','2026-11','2026-12'],'Üç ay da senkronizasyon kuyruğuna yazılmalı.');
 assert(sets(a).every(x=>x.opts&&x.opts.merge===false),'Menü kaydı merge:false ile yazılmalı.');
 assert(!a.calls.some(x=>x.op==='persist'),'Kuyruğa yazılan aylar ayrıca yerel taslak olarak yazılmamalı.');

 // Aralık içeriği (ilk, ortadaki, son gün) ve iş günü sayısı
 assert.deepStrictEqual(items(a.rows,'2026-12',1),['Kuru Köfte','Makarna','Ayran','Ekmek(75 g)']);
 assert.deepStrictEqual(items(a.rows,'2026-12',24),['Haşlanmış Tavuk','Salça Soslu Bulgur Pilavı','Haydari','Ekmek(75 g)']);
 assert.deepStrictEqual(items(a.rows,'2026-12',31),['Etli Nohut','Bulgur Pilavı','Şam Tatlısı','Ekmek(75 g)']);
 const dec=a.rows.find(r=>r.id==='2026-12').menu;
 const filled=Object.keys(dec).filter(d=>items(a.rows,'2026-12',d).length);
 assert.strictEqual(filled.length,23,'Aralık 2026’da 23 iş günü menüsü olmalı.');
 filled.forEach(d=>{
  const dow=new Date(2026,11,Number(d)).getDay();
  assert(dow>=1&&dow<=5,d+' Aralık hafta sonuna denk geliyor.');
  assert.strictEqual(items(a.rows,'2026-12',d).length,4,d+' Aralık: 4 kalem olmalı.');
  assert.strictEqual(items(a.rows,'2026-12',d)[3],'Ekmek(75 g)',d+' Aralık: son kalem ekmek olmalı.');
 });
 ['5','6','12','13','19','20','26','27'].forEach(d=>assert.strictEqual(items(a.rows,'2026-12',d).length,0,d+' Aralık hafta sonu boş olmalı.'));
 assert.deepStrictEqual(items(a.rows,'2026-11',2),['Tavuklu Bahçıvan Kebabı','Bulgur Pilavı','Ayran','Ekmek(75 g)']);
 assert.deepStrictEqual(items(a.rows,'2026-10',1),['Kıymalı Kabak Musakka','Bulgur Pilavı','Ayran','Ekmek(75 g)']);

 // 2) Sunucuda zaten dolu olan aya (başkasının düzenlemesine) dokunulmamalı
 const remoteDec={id:'2026-12',menu:{3:{items:['Uzaktaki Yemek']}}};
 const b=await run({remote:[remoteDec]});
 assert(!sets(b).some(x=>x.id==='2026-12'),'Sunucudaki dolu Aralık menüsü ezilmemeli.');
 assert.deepStrictEqual(items(b.rows,'2026-12',3),['Uzaktaki Yemek']);
 assert.deepStrictEqual(sets(b).map(x=>x.id).sort(),['2026-10','2026-11'],'Yalnızca boş kalan aylar yazılmalı.');

 // 3) Yetkisiz kullanıcı: Firestore kuyruğuna yazmaz, yerel taslak olur
 const c=await run({admin:false});
 assert.strictEqual(sets(c).length,0,'Yetkisiz kullanıcı menüyü kuyruğa yazmamalı.');
 assert(c.calls.some(x=>x.op==='persist'),'Yetkisiz kullanıcıda yerel taslak yazılmalı.');
 assert.strictEqual(items(c.rows,'2026-12',1)[0],'Kuru Köfte');

 // 4) Çevrimdışı: eşitleme yok, kuyruğa yazma yok, yerel taslak var
 const d=await run({online:false});
 assert(!d.calls.some(x=>x.op==='sync'||x.op==='set'),'Çevrimdışıyken ne eşitleme ne kuyruk yazımı olmalı.');
 assert.strictEqual(items(d.rows,'2026-12',1)[0],'Kuru Köfte');

 // 5) Aylar zaten doluysa hiçbir yazma yapılmamalı
 const full=['2026-10','2026-11','2026-12'].map(id=>({id,menu:{2:{items:['X']}}}));
 const e=await run({existing:full});
 assert(!e.calls.some(x=>x.op==='set'||x.op==='persist'),'Dolu aylarda gereksiz kayıt yapılmamalı.');

 // 6) Kopya tohum fonksiyonları kalmamalı; kabuk sürümleri yükseltilmiş olmalı
 assert(!/seedOfficialOctober2026|seedOfficialNovember2026/.test(src),'Ay başına ayrı tohum fonksiyonu kalmamalı.');
 const ver=(text,re)=>Number((text.match(re)||[])[1]||0);
 const index=fs.readFileSync('index.html','utf8'),beta=fs.readFileSync('beta.html','utf8'),sw=fs.readFileSync('service-worker.js','utf8'),loader=fs.readFileSync('js/app-loader.js','utf8');
 const re=/app-loader\.js\?v=(\d+)/;
 assert(ver(index,re)>=1121&&ver(beta,re)===ver(index,re)&&ver(sw,re)===ver(index,re),'app-loader.js sürümü index/beta/service-worker’da aynı ve yükseltilmiş olmalı (eski yükleyici önbellekten gelmesin).');
 const fm=/food-menu\.js\?v=(\d+)/;
 assert(ver(loader,fm)>=1052&&ver(sw,fm)===ver(loader,fm),'food-menu.js sürümü app-loader ve service-worker’da aynı olmalı.');
 assert(!/OFFICIAL_FOOD_MENU/.test(src),'Resmî liste verisi food-menu.js içinde kopyalanmamalı; food-official-menus.js tek kaynak olmalı.');
 assert(/define\('food',\[[^\]]*food-official-menus\.js[^\]]*food-menu\.js/.test(loader),'food modülü veri dosyasını food-menu.js’ten önce yüklemeli.');
 assert(/define\('dashboard',\[[^\]]*food-official-menus\.js[^\]]*dashboard\.js/.test(loader),'Ana Sayfa veri dosyasını dashboard.js’ten önce yüklemeli.');
 assert(sw.includes('./js/modules/food-official-menus.js?v='),'Veri dosyası service-worker önbellek listesinde olmalı.');
 const dv=/dashboard\.js\?v=(\d+)/;
 assert(ver(loader,dv)>=1116&&ver(sw,dv)===ver(loader,dv),'dashboard.js sürümü app-loader ve service-worker’da aynı ve yükseltilmiş olmalı.');

 // 7) Ana Sayfa kartı: resmî liste yedeği (yemek sayfası açılmadan da dolu olmalı)
 const dash=fs.readFileSync('js/modules/dashboard.js','utf8');
 const grab=n=>{const i=dash.indexOf('function '+n+'(');assert(i>=0,n+' bulunamadı');let d=0,j=dash.indexOf('{',i);for(let k=j;k<dash.length;k++){if(dash[k]==='{')d++;else if(dash[k]==='}'&&--d===0)return dash.slice(i,k+1)}};
 const board=(store)=>{
  const w={};vm.runInNewContext(dataSrc,Object.assign(w,{window:w}));
  const env={window:w,arr:t=>t==='yemekMenuleri'?store:[]};
  return vm.runInNewContext(grab('foodMenuTodayItems')+grab('foodMenuTodayRow')+';({row:foodMenuTodayRow,items:foodMenuTodayItems})',env);
 };
 let h=board([]);
 assert.deepStrictEqual(Array.from(h.items(h.row('2026-12-01'))),['Kuru Köfte','Makarna','Ayran','Ekmek(75 g)'],'Kayıt yokken Ana Sayfa 1 Aralık için resmî listeyi göstermeli.');
 assert.strictEqual(h.items(h.row('2026-12-05')).length,0,'Hafta sonu günü resmî listede yok; kart boş kalmalı.');
 assert.strictEqual(h.items(h.row('2027-01-04')).length,0,'Resmî listesi olmayan ayda kart boş kalmalı.');
 h=board([{id:'2026-12',menu:{1:{items:['Kayıttaki Yemek']}}}]);
 assert.deepStrictEqual(Array.from(h.items(h.row('2026-12-01'))),['Kayıttaki Yemek'],'Kayıt varsa kayıt geçerli olmalı.');
 assert.strictEqual(h.items(h.row('2026-12-02')).length,0,'Kayıtlı ayda boş bırakılan güne resmî liste karıştırılmamalı.');
 h=board([{id:'2026-12',menu:{}}]);
 assert.strictEqual(h.items(h.row('2026-12-03'))[0],'Orman Kebabı','Boş kayıt (kalem yok) resmî listeyi engellememeli.');
 console.log('food-menu-official-seed.test.js OK');
})().catch(e=>{console.error(e);process.exit(1)});
