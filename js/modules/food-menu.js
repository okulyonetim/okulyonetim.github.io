/* Koruk Asistan — Yemek Menüsü modülü
 * Günlük / Haftalık / Aylık menü + Aylık Yemek Denetim Formu tek dosyada.
 * Veri: DeviceData 'yemekMenuleri' koleksiyonu, ay bazlı ({id:'YYYY-MM', menu:{gün:{items:[]}}}).
 * Görünüm (ekran + A4 çıktı) tamamen merkezi CSS'tedir: css/design-system-base.css → TEMA MERKEZİ --ka-food-* + "YEMEK MENÜSÜ" bölümü.
 * Bu dosya yalnızca işaretleme üretir: ekran sınıfları ka-fm-*, çıktı sınıfları ka-fmp-*; hafta günü rengi data-dow özniteliğinden gelir.
 */
(function(global){
'use strict';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const arr=t=>{const v=global.AppStore?.data?.(t);return Array.isArray(v)?v:[]};
function toast(msg){global.toast?.(msg)}

const FOOD_DATA_TYPE='yemekMenuleri';

/* 2026 Aralık Taşımalı Okullar Ortak Yemek Listesi (30.11.2026 onaylı) — yalnızca Aralık 2026 menüsü boşsa ilk kurulum verisi olarak kullanılır. */
const OFFICIAL_FOOD_MENU_2026_12=Object.freeze({
  1:['Kuru Köfte','Makarna','Ayran','Ekmek(75 g)'],
  2:['Etli Kuru Fasulye','Pirinç Pilavı','Kakaolu Kek','Ekmek(75 g)'],
  3:['Orman Kebabı','Bulgur Pilavı','Mevsim Meyvesi','Ekmek(75 g)'],
  4:['Tavuk Sote','Şehriyeli Pirinç Pilavı','Yoğurt','Ekmek(75 g)'],
  7:['Mevsim Türlü','Makarna','Ayran','Ekmek(75 g)'],
  8:['Etli Nohut','Bulgur Pilavı','Turşu','Ekmek(75 g)'],
  9:['Patates Musakka','Makarna','Mevsim Meyvesi','Ekmek(75 g)'],
  10:['Tavuk Haşlama','Bulgur Pilavı','Salata','Ekmek(75 g)'],
  11:['Tas Kebabı','Mercimek Çorbası','Meyve','Ekmek(75 g)'],
  14:['Patlıcan Musakka','Bulgur Pilavı','Havuçlu Tarçınlı Kek','Ekmek(75 g)'],
  15:['Terbiyeli Köfte','Makarna','Ayran','Ekmek(75 g)'],
  16:['Tavuk Sote','Pirinç Pilavı','İrmik Helvası','Ekmek(75 g)'],
  17:['Etli Barbunya','Pirinç Pilavı','Mevsim Salata','Ekmek(75 g)'],
  18:['Salçalı Tavuk','Pirinç Pilavı','Cacık','Ekmek(75 g)'],
  21:['Tas Kebabı','Bulgur Pilavı','Ayran','Ekmek(75 g)'],
  22:['Kıymalı Makarna','Ezogelin Çorba','Yoğurt','Ekmek(75 g)'],
  23:['Etli Sulu Patates','Şehriyeli Pirinç Pilavı','Mevsim Salata','Ekmek(75 g)'],
  24:['Haşlanmış Tavuk','Salça Soslu Bulgur Pilavı','Haydari','Ekmek(75 g)'],
  25:['Etli Kuru Fasulye','Pirinç Pilavı','Karışık Turşu','Ekmek(75 g)'],
  28:['Etli Havuçlu Bezelye','Köri Soslu Makarna','Mevsim Salata','Ekmek(75 g)'],
  29:['Mercimek Çorbası','Tavuklu Bulgur Pilavı','Meyve','Ekmek(75 g)'],
  30:['İzmir Köfte','Soslu Makarna','Ayran','Ekmek(75 g)'],
  31:['Etli Nohut','Bulgur Pilavı','Şam Tatlısı','Ekmek(75 g)']
});

/* 2026 Kasım Ortak Yemek Listesi — yalnızca Kasım 2026 menüsü boşsa ilk kurulum verisi olarak kullanılır. */
const OFFICIAL_FOOD_MENU_2026_11=Object.freeze({
  2:['Tavuklu Bahçıvan Kebabı','Bulgur Pilavı','Ayran','Ekmek(75 g)'],
  3:['Kıymalı Kabak Musakka','Soslu Makarna','Şekerpare','Ekmek(75 g)'],
  4:['Mercimek Çorbası','Etli Patates Oturtma','Mandalina','Ekmek(75 g)'],
  5:['Etli Nohut','Pirinç Pilavı','Yoğurt','Ekmek(75 g)'],
  6:['Sebzeli Tavuk','Bulgur Pilavı','Salata','Ekmek(75 g)'],
  9:['Et Sote','Soslu Makarna','Ayran','Ekmek(75 g)'],
  10:['Yayla Çorbası','Kıymalı Patates','Elma','Ekmek(75 g)'],
  11:['Sebzeli Tavuk','Soslu Makarna','Şekerpare','Ekmek(75 g)'],
  12:['Güveç','Şehriyeli Pirinç Pilavı','Ayran','Ekmek(75 g)'],
  13:['İzmir Köfte','Soslu Makarna','Salata','Ekmek(75 g)'],
  /* 16-20 Kasım Ara Tatil */
  23:['Etli Kuru Fasulye','Pirinç Pilavı','Yoğurt','Ekmek(75 g)'],
  24:['Etli Patates Oturtma','Salçalı Bulgur Pilavı','Kek/Kurabiye','Ekmek(75 g)'],
  25:['Tavuk Haşlama','Soslu Makarna','Ayran','Ekmek(75 g)'],
  26:['Etli Türlü','Mercimek Çorbası','Salata','Ekmek(75 g)'],
  27:['Patlıcan Musakka','Pirinç Pilavı','Ayran','Ekmek(75 g)'],
  30:['Tavuk Sote','Bulgur Pilavı','Mandalina','Ekmek(75 g)']
});

/* 2026 Ekim Ortak Yemek Listesi — yalnızca Ekim 2026 menüsü boşsa ilk kurulum verisi olarak kullanılır. */
const OFFICIAL_FOOD_MENU_2026_10=Object.freeze({
  1:['Kıymalı Kabak Musakka','Bulgur Pilavı','Ayran','Ekmek(75 g)'],
  2:['Tas Kebabı','Bezelyeli Pirinç Pilavı','Ayran','Ekmek(75 g)'],
  5:['Etli Taze Fasulye','Yayla Çorbası','İrmik Helvası','Ekmek(75 g)'],
  6:['Terbiyeli Köfte','Fırında Patates','Ayran','Ekmek(75 g)'],
  7:['Fırın Tavuk','Soslu Makarna','Ayran','Ekmek(75 g)'],
  8:['Etli Patates','Bulgur Pilavı','Çoban Salata','Ekmek(75 g)'],
  9:['Kıymalı Barbunya','Pirinç Pilavı','Turşu','Ekmek(75 g)'],
  12:['Orman Kebabı','Şehriyeli Pirinç Pilavı','Meyve','Ekmek(75 g)'],
  13:['Sebzeli Tavuk','Mercimek Çorbası','Yoğurt','Ekmek(75 g)'],
  14:['Güveç','Pirinç Pilavı','Haydari','Ekmek(75 g)'],
  15:['Kuru Köfte','Bulgur Pilavı','Salata','Ekmek(75 g)'],
  16:['Ezogelin Çorba','Tavuklu Köri Soslu Makarna','Meyve','Ekmek(75 g)'],
  19:['Etli Kuru Fasulye','Bulgur Pilavı','Meyve','Ekmek(75 g)'],
  20:['Et Sote','Bezelyeli Pirinç Pilavı','Haydari','Ekmek(75 g)'],
  21:['Tavuk Haşlama','Soslu Makarna','Ayran','Ekmek(75 g)'],
  22:['Kıymalı Bezelye','Mercimek Çorbası','Salata','Ekmek(75 g)'],
  23:['Patates Oturtma','Salçalı Bulgur Pilavı','Kek/Kurabiye','Ekmek(75 g)'],
  26:['Patlıcan Musakka','Bulgur Pilavı','Yoğurt','Ekmek(75 g)'],
  27:['Tavuklu Şehriyeli Nohut Ç.','Pirinç Pilavı','Sigara Böreği','Ekmek(75 g)'],
  28:['Etli Taze Fasulye','Sade Makarna','Ayran','Ekmek(75 g)'],
  30:['Kıymalı Kabak Musakka','Soslu Makarna','Şekerpare','Ekmek(75 g)']
});

/* Ay anahtarı → resmî ortak yemek listesi. Yeni ay eklemek için yalnızca sabit tanımlayıp bu tabloya yazmak yeterlidir. */
const OFFICIAL_FOOD_MENUS=Object.freeze({'2026-10':OFFICIAL_FOOD_MENU_2026_10,'2026-11':OFFICIAL_FOOD_MENU_2026_11,'2026-12':OFFICIAL_FOOD_MENU_2026_12});

function localIso(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
let active='monthly',mounted=false,unsubs=[],pendingPage=null;
let foodMenuCurrentMonth=foodMenuMonthKey(localIso(new Date())),foodMenuViewDate=localIso(new Date()),foodMenuCache={};

const WD_LONG=['Pazar','Pazartesi','Salı','Çarşamba','Perşembe','Cuma','Cumartesi'];
const trd=(d,o)=>d.toLocaleDateString('tr-TR',o);

function foodMenuMonthKey(date){const d=new Date(date+'T00:00:00');return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')}

/* Resmî listeler yalnızca sunucudan güncel veri alındıktan sonra (publish=true) ve yalnızca hâlâ boş kalan aylar için tohumlanır.
 * Düzenleme yetkisi olan kullanıcıda menü senkronizasyon kuyruğuna da yazılır; böylece sonraki eşitleme yerel satırı silmez ve diğer cihazlar menüyü alır.
 * Yetkisi olmayan ya da çevrimdışı cihazda yalnızca yerel taslak olarak yazılır. */
const foodCanPublish=()=>{const u=global.AKTIF_KULLANICI||global.AppStore?.get?.('session.user')||{};return u.admin===true||global.PermissionService?.can?.('food.menu.edit','edit')===true};
async function seedOfficialMonths(publish=false){
 const all=foodMenuLoad(),seeded={};
 for(const[key,data]of Object.entries(OFFICIAL_FOOD_MENUS)){
  if(Object.values(all[key]||{}).some(v=>foodDayItems(v).length))continue;
  const[y,m]=key.split('-').map(Number),days=new Date(y,m,0).getDate(),menu={};
  for(let day=1;day<=days;day++)menu[day]={items:Array.isArray(data[day])?[...data[day]]:[]};
  all[key]=menu;seeded[key]=menu;
 }
 const keys=Object.keys(seeded);
 if(!keys.length)return false;
 if(publish&&foodCanPublish()&&global.DeviceData?.set&&global.COL?.yemekMenuleri){
  foodSelfSaving=true;
  try{
   for(const key of keys)await global.DeviceData.set(FOOD_DATA_TYPE,global.COL.yemekMenuleri,key,{menu:seeded[key]},{merge:false});
   console.info('[FoodMenu] Resmî ortak yemek listeleri kaydedildi ve senkronizasyon kuyruğuna alındı.');
   return true;
  }catch(e){console.warn('[FoodMenu] Resmî liste kuyruğa alınamadı:',e?.message||e);return false}
  finally{foodSelfSaving=false}
 }
 const saved=await foodMenuLocalSave();
 if(saved)console.info('[FoodMenu] Resmî ortak yemek listeleri cihaza taslak olarak aktarıldı.');
 return saved;
}
/* Aylık denetim ayarları aynı koleksiyonda 'denetim-YYYY-MM' kaydında tutulur (menü kayıtlarından ayrı; menü kaydı merge:false ile yazıldığı için karışmaz). */
const FOOD_AUDIT_PREFIX='denetim-';
const foodIsAuditId=id=>String(id||'').startsWith(FOOD_AUDIT_PREFIX);
function foodAuditRows(){return(global.AppStore?.data?.(FOOD_DATA_TYPE)||[]).filter(r=>foodIsAuditId(r?.id))}
function foodAuditCfg(key){
 const r=foodAuditRows().find(x=>x.id===FOOD_AUDIT_PREFIX+key)||{};
 return{
  ozelTatiller:(Array.isArray(r.ozelTatiller)?r.ozelTatiller:[]).filter(t=>/^\d{4}-\d{2}-\d{2}$/.test(String(t?.tarih||''))),
  sayiMod:['otomatik','bos','elle'].includes(r.sayiMod)?r.sayiMod:'otomatik',
  sayi:Math.max(0,parseInt(r.sayi,10)||0),
  nobet:r.nobet&&typeof r.nobet==='object'?r.nobet:{}
 };
}
/* Ayar değişiklikleri önce taslakta tutulur; yalnız “Kaydet” ile kalıcı olur. Çıktı (yazdır / PDF) kaydedilmiş ayarları kullanır. */
const foodAuditDrafts={};
const foodAuditDirty=key=>!!foodAuditDrafts[key];
function foodAuditEff(key){return{...foodAuditCfg(key),...(foodAuditDrafts[key]||{})}}
async function foodAuditSave(key,patch){
 if(!global.DeviceData?.set||!global.COL?.yemekMenuleri)return false;
 const cfg={...foodAuditCfg(key),...patch};
 foodSelfSaving=true;
 try{await global.DeviceData.set(FOOD_DATA_TYPE,global.COL.yemekMenuleri,FOOD_AUDIT_PREFIX+key,cfg,{merge:false});return true}
 catch(e){console.warn('[FoodMenu] Denetim ayarı kaydedilemedi:',e?.message||e);return false}
 finally{foodSelfSaving=false}
}
let foodMenuHydrated=false,foodSelfSaving=false,foodSaveSeq=0,foodMenuStoreRef=null;
function foodMenuLoad(){
 const storeRows=global.AppStore?.data?.(FOOD_DATA_TYPE);
 if(storeRows!==foodMenuStoreRef){
  const rows=Array.isArray(storeRows)?storeRows:(global.DeviceData?.list?.(FOOD_DATA_TYPE)||[]),out={};
  rows.forEach(r=>{if(r?.id&&!foodIsAuditId(r.id))out[r.id]=r.menu||{}});
  foodMenuCache=out;foodMenuStoreRef=storeRows;foodMenuHydrated=true;
 }
 if(!foodMenuHydrated){
  const rows=global.DeviceData?.list?.(FOOD_DATA_TYPE)||[],out={};
  rows.forEach(r=>{if(r?.id&&!foodIsAuditId(r.id))out[r.id]=r.menu||{}});
  foodMenuCache=out;foodMenuStoreRef=global.AppStore?.data?.(FOOD_DATA_TYPE)||null;foodMenuHydrated=true;
 }
 return foodMenuCache;
}
function foodMenuPersistRows(x){return Object.entries(x||{}).map(([id,menu])=>({id,menu:menu||{}})).concat(foodAuditRows())}
function foodMenuClean(key){
 const id=String(key||foodMenuCurrentMonth||'').trim(),menu=foodMenuLoad()[id]||{};
 return Object.fromEntries(Object.entries(menu).map(([day,v])=>[day,{...(v||{}),items:foodDayItems(v)}]));
}
async function foodMenuLocalSave(){
 const rows=foodMenuPersistRows(foodMenuLoad());
 if(!global.DeviceData?.persist)return false;
 foodSelfSaving=true;
 try{await global.DeviceData.persist(FOOD_DATA_TYPE,rows);return true}
 catch(e){console.warn('[FoodMenu] Yerel kayıt başarısız:',e?.message||e);return false}
 finally{foodSelfSaving=false}
}
async function foodMenuSave(x,key=foodMenuCurrentMonth){
 foodMenuCache=x;
 const id=String(key||foodMenuCurrentMonth||'').trim();
 if(!id||!global.DeviceData?.set||!global.COL?.yemekMenuleri)return false;
 const clean=foodMenuClean(id),seq=++foodSaveSeq;
 foodSelfSaving=true;
 try{
  await global.DeviceData.set(FOOD_DATA_TYPE,global.COL.yemekMenuleri,id,{menu:clean},{merge:false});
  return true;
 }catch(e){
  console.warn('[FoodMenu] Firestore kayıt kuyruğa alınamadı:',e?.message||e);
  return false;
 }finally{if(seq===foodSaveSeq)foodSelfSaving=false}
}
function foodMenuData(key){
 const all=foodMenuLoad(),id=String(key||'').trim(),isNew=!all[id];
 if(!id)return {};
 if(isNew)all[id]={};
 for(let i=1;i<=31;i++)all[id][i]??={items:[]};
 return all[id];
}
function foodDayItems(x){
 const old=[x?.corba,x?.ana,x?.yardimci,x?.tatli].map(v=>String(v||'').trim()).filter(Boolean);
 const items=Array.isArray(x?.items)?x.items.map(v=>String(v??'').trim()).filter(Boolean):[];
 return items.length?items:old;
}
function foodDayRaw(x){
 const items=Array.isArray(x?.items)?x.items.map(v=>String(v??'')):[];
 if(items.some(v=>v.trim()))return items;
 const old=foodDayItems({corba:x?.corba,ana:x?.ana,yardimci:x?.yardimci,tatli:x?.tatli});
 return old.length?old:items;
}
function foodDayEnsure(x){if(!x||typeof x!=='object')x={};x.items=foodDayRaw(x);return x}
const monthKeyOf=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');
const monthLabel=key=>trd(new Date(Number(key.slice(0,4)),Number(key.slice(5,7))-1,1),{month:'long',year:'numeric'});
function foodMenuMonthOptions(selected){
 const now=new Date(),keys=new Set([selected]);
 for(let n=-12;n<=12;n++)keys.add(monthKeyOf(new Date(now.getFullYear(),now.getMonth()+n,1)));
 return [...keys].filter(Boolean).sort().map(k=>'<option value="'+k+'"'+(k===selected?' selected':'')+'>'+esc(monthLabel(k))+'</option>').join('');
}
function foodMenuShiftMonth(key,step){return monthKeyOf(new Date(Number(key.slice(0,4)),Number(key.slice(5,7))-1+step,1))}
/* Hafta sonu atlanır: günlük menüde ‹ › düğmeleri bir önceki / sonraki iş gününe götürür. */
function foodShiftWeekday(iso,step){const d=new Date(iso+'T00:00:00');do{d.setDate(d.getDate()+step)}while(d.getDay()===0||d.getDay()===6);return localIso(d)}
function foodWeekStart(iso){const b=new Date(iso+'T00:00:00'),dow=b.getDay()||7;b.setDate(b.getDate()-dow+1);return b}
function isToday(iso){return iso===localIso(new Date())}

/* Ayın Pzt–Cum hücreleri, sütunlar gerçek haftaya hizalı (boş günler boş hücre). */
function foodMenuPrintWeeks(key){
 const y=Number(key.slice(0,4)),m=Number(key.slice(5,7))-1,last=new Date(y,m+1,0).getDate();
 const firstDow=new Date(y,m,1).getDay(),weeks=[];
 for(let start=1-((firstDow+6)%7);start<=last;start+=7){
  const row=[];
  for(let ci=0;ci<5;ci++){const day=start+ci;row.push(day>=1&&day<=last?day:0)}
  if(row.some(Boolean))weeks.push(row);
 }
 return weeks;
}
/* Yazı boyutu: en kalabalık haftaya göre 10,5pt'den 4,5pt'ye kadar, sayfaya sığan en büyük değer.
   Ölçüler ka-fmp-* çıktı düzenine göredir: A4 yatay, kenar 6 mm → ızgara alanı ≈ 150 mm, hücre genişliği ≈ 52 mm. */
function foodMenuPrintFontSize(weeks,data){
 const AVAIL_MM=148,ROW_OVERHEAD_MM=9,GAP_MM=1.6*(weeks.length-1);
 for(let fs=10.5;fs>=4.5;fs-=.5){
  const cpl=Math.max(8,Math.floor(50/(fs*0.2))),lineMm=fs*0.3528*1.22+0.6;
  let total=GAP_MM;
  weeks.forEach(row=>{
   const lines=Math.max(0,...row.map(d=>d?foodDayItems(data[d]||{}).reduce((n,t)=>n+Math.max(1,Math.ceil(t.length/cpl)),0):0));
   total+=Math.max(17,ROW_OVERHEAD_MM+lines*lineMm);
  });
  if(total<=AVAIL_MM)return fs;
 }
 return 4.5;
}
/* ── A4 çıktı: ortak parçalar ── */
function foodPrintHead(kind,whenHtml){
 const sc=foodSchool(),logo=global.ReportEngine?.logoUrl?.()||'assets/logo.png';
 return '<header class="ka-fmp-head"><img class="ka-fmp-logo" src="'+esc(logo)+'" alt=""><div class="ka-fmp-school"><b>'+esc(sc.okulAdi)+'</b>'+(sc.ilce?'<i>'+esc(sc.ilce)+'</i>':'')+'</div>'
  +'<div class="ka-fmp-title"><div class="ka-fmp-when">'+whenHtml+'</div><b>'+esc(kind)+'</b></div></header><div class="ka-fmp-stripe" aria-hidden="true"></div>';
}
function foodPrintFoot(){
 const name=foodPrincipal();
 return '<footer class="ka-fmp-foot"><i class="ka-fmp-wish">Afiyet olsun.</i>'+(name?'<div class="ka-fmp-sign"><b>'+esc(name.toLocaleUpperCase('tr-TR'))+'</b><i>Okul Müdürü</i></div>':'')+'</footer>';
}
function foodPrintCell(day,dow,items){
 const none=!items.length;
 return '<div class="ka-fmp-cell'+(none?' is-off':'')+'" data-dow="'+dow+'"><div class="ka-fmp-d"><em>'+String(day).padStart(2,'0')+'</em></div>'
  +items.map(v=>'<div class="ka-fmp-i">'+esc(v)+'</div>').join('')+'</div>';
}
function foodPrintGridHead(){let h='';for(let dow=1;dow<=5;dow++)h+='<div class="ka-fmp-h" data-dow="'+dow+'">'+WD_LONG[dow]+'</div>';return h}
/* Aylık: tüm ay, Pzt–Cum sütunları gerçek haftaya hizalı. */
function foodMenuPrintBody(key,data){
 const y=Number(key.slice(0,4)),m=Number(key.slice(5,7))-1,weeks=foodMenuPrintWeeks(key),fs=foodMenuPrintFontSize(weeks,data);
 const mon=trd(new Date(y,m,1),{month:'long'});
 let grid=foodPrintGridHead();
 weeks.forEach(row=>row.forEach((day,ci)=>{grid+=day?foodPrintCell(day,ci+1,foodDayItems(data[day]||{})):'<div class="ka-fmp-cell is-blank" aria-hidden="true"></div>'}));
 return '<div class="ka-fmp ka-fmp--month" style="--fm-fs:'+fs+'pt;--fm-rows:'+weeks.length+'">'+foodPrintHead('Yemek menüsü','<em>'+esc(mon)+'</em><i>'+y+'</i>')
  +'<div class="ka-fmp-grid">'+grid+'</div>'+foodPrintFoot()+'</div>';
}
/* Haftalık: seçili haftanın Pzt–Cum günleri, tek sayfa yatay, büyük yazı. */
function foodWeekPrintBody(iso){
 const mon=foodWeekStart(iso),fri=new Date(mon);fri.setDate(mon.getDate()+4);
 let grid=foodPrintGridHead(),most=0;
 for(let i=0;i<5;i++){
  const d=new Date(mon);d.setDate(mon.getDate()+i);
  const items=foodDayItems(foodMenuData(monthKeyOf(d))[d.getDate()]||{});most=Math.max(most,items.length);
  grid+=foodPrintCell(d.getDate(),d.getDay(),items);
 }
 const fs=most<=4?16:most<=6?14:most<=8?12:10,y=fri.getFullYear();
 const same=mon.getMonth()===fri.getMonth(),when=same?mon.getDate()+'–'+fri.getDate()+' '+trd(fri,{month:'long'}):mon.getDate()+' '+trd(mon,{month:'short'})+' – '+fri.getDate()+' '+trd(fri,{month:'short'});
 return '<div class="ka-fmp ka-fmp--week" style="--fm-fs:'+fs+'pt">'+foodPrintHead('Haftalık yemek menüsü','<em>'+esc(when)+'</em><i>'+y+'</i>')
  +'<div class="ka-fmp-grid">'+grid+'</div>'+foodPrintFoot()+'</div>';
}
/* Günlük: seçili günün menüsü, A4 dikey, yemekhane panosuna asılacak büyüklükte. */
function foodDayPrintBody(iso){
 const d=new Date(iso+'T00:00:00'),items=foodDayItems(foodMenuData(monthKeyOf(d))[d.getDate()]||{}),n=items.length,fs=n<=5?30:n<=7?24:n<=10?19:15,dow=d.getDay();
 const list=n?'<ul class="ka-fmp-dishes">'+items.map(v=>'<li>'+esc(v)+'</li>').join('')+'</ul>':'<div class="ka-fmp-none">Bu gün için menü girilmemiş.</div>';
 return '<div class="ka-fmp ka-fmp--day" data-dow="'+dow+'" style="--fm-fs:'+fs+'pt">'+foodPrintHead('Günlük yemek menüsü','<em>'+esc(trd(d,{month:'long'}))+'</em><i>'+d.getFullYear()+'</i>')
  +'<section class="ka-fmp-hero"><em>'+String(d.getDate()).padStart(2,'0')+'</em><div><b>'+WD_LONG[dow]+'</b><i>'+esc(trd(d,{day:'numeric',month:'long',year:'numeric'}))+'</i></div></section>'
  +list+foodPrintFoot()+'</div>';
}

const TITLES={daily:'Günlük Menü',weekly:'Haftalık Menü',monthly:'Aylık Menü',audit:'Aylık Yemek Denetim Formu'};
const SUBTITLES={daily:'Seçili günün öğle yemeği menüsü.',weekly:'Pazartesiden Cumaya haftalık menü.',monthly:'Pazartesiden Cumaya. Her güne istediğiniz kadar yemek ekleyebilirsiniz.',audit:'Ücretsiz öğle yemeği aylık denetim ve kontrol formu.'};

/* ── Ekran: ortak parçalar ── */
const stepBtn=(attr,val,label,glyph)=>'<button class="ka-fm-step" type="button" '+attr+'="'+val+'" aria-label="'+label+'">'+glyph+'</button>';
function dayTab(day,d,today){
 return '<div class="ka-fm-day__tab"><em class="ka-fm-day__no">'+String(day).padStart(2,'0')+'</em><i class="ka-fm-day__wd">'+esc(trd(d,{weekday:'short'}))+'</i>'+(today?'<i class="ka-fm-day__now">Bugün</i>':'')+'</div>';
}
function foodMenuProgress(weeks,data){let total=0,filled=0;weeks.forEach(r=>r.forEach(d=>{if(!d)return;total++;if(foodDayItems(data[d]||{}).length)filled++}));return{total,filled}}

function dailyView(){
 const viewDate=foodMenuViewDate||localIso(new Date()),vd=new Date(viewDate+'T00:00:00'),key=monthKeyOf(vd),day=vd.getDate(),dow=vd.getDay(),weekend=dow===0||dow===6;
 const items=foodDayItems(foodDayEnsure(foodMenuData(key)[day]||{})),today=isToday(viewDate);
 const bar='<div class="ka-card ka-fm-bar"><div class="ka-card__body ka-stack"><div class="ka-fm-stepper">'+stepBtn('data-fm-day-step','-1','Önceki gün','‹')
  +'<label class="ka-fm-month"><span class="ka-fm-month__name">'+esc(trd(vd,{day:'numeric',month:'long'}))+'</span><input type="date" data-fm-day value="'+esc(viewDate)+'" aria-label="Tarih seç"></label>'+stepBtn('data-fm-day-step','1','Sonraki gün','›')+'</div>'
  +'<div class="ka-fm-actions">'+(today?'':'<button class="ka-btn ka-btn--secondary" type="button" data-fm-today>Bugün</button>')+'<button class="ka-btn" type="button" data-fm-print="daily">🖨 A4 çıktı</button></div></div></div>';
 let body;
 if(items.length){
  body='<article class="ka-fm-hero" data-dow="'+dow+'"><div class="ka-fm-hero__date"><em class="ka-fm-hero__no">'+String(day).padStart(2,'0')+'</em><div class="ka-fm-hero__meta"><b>'+WD_LONG[dow]+'</b><i>'+esc(trd(vd,{month:'long',year:'numeric'}))+'</i>'+(today?'<i class="ka-fm-day__now">Bugün</i>':'')+'</div></div>'
   +'<ul class="ka-fm-dishes">'+items.map(v=>'<li>'+esc(v)+'</li>').join('')+'</ul></article>';
 }else if(weekend){
  body='<div class="ka-fm-empty"><i class="ka-fm-empty__icon" aria-hidden="true">🍽️</i><div><b>Hafta sonu</b><p>Okulda yemek servisi yapılmaz. Bir iş günü seçin.</p></div></div>';
 }else{
  body='<div class="ka-fm-empty" data-dow="'+dow+'"><i class="ka-fm-empty__icon" aria-hidden="true">🍽️</i><div><b>Bu gün için menü girilmemiş</b><p>Aylık menüde bu güne yemek ekleyebilirsiniz.</p></div><button class="ka-btn ka-btn--secondary" type="button" data-fm-goto="monthly">Aylık menüde ekle</button></div>';
 }
 return bar+body;
}

function weeklyView(){
 const viewDate=foodMenuViewDate||localIso(new Date()),mon=foodWeekStart(viewDate),fri=new Date(mon);fri.setDate(mon.getDate()+4);
 const range=mon.getMonth()===fri.getMonth()?mon.getDate()+'–'+fri.getDate()+' '+trd(fri,{month:'long'}):mon.getDate()+' '+trd(mon,{month:'short'})+' – '+fri.getDate()+' '+trd(fri,{month:'short'});
 const bar='<div class="ka-card ka-fm-bar"><div class="ka-card__body ka-stack"><div class="ka-fm-stepper">'+stepBtn('data-fm-week-step','-1','Önceki hafta','‹')
  +'<label class="ka-fm-month"><span class="ka-fm-month__name">'+esc(range)+'</span><input type="date" data-fm-week-date value="'+esc(viewDate)+'" aria-label="Haftadan bir tarih seç"></label>'+stepBtn('data-fm-week-step','1','Sonraki hafta','›')+'</div>'
  +'<div class="ka-fm-actions"><button class="ka-btn" type="button" data-fm-print="weekly">🖨 A4 çıktı</button></div></div></div>';
 const days=Array.from({length:5},(_,i)=>{
  const d=new Date(mon);d.setDate(mon.getDate()+i);
  const iso=localIso(d),items=foodDayItems(foodMenuData(monthKeyOf(d))[d.getDate()]||{});
  return '<article class="ka-fm-day ka-fm-day--view'+(items.length?'':' is-empty')+(isToday(iso)?' is-today':'')+'" data-dow="'+d.getDay()+'">'+dayTab(d.getDate(),d,isToday(iso))
   +'<div class="ka-fm-day__body">'+(items.length?'<ul class="ka-fm-dishes">'+items.map(v=>'<li>'+esc(v)+'</li>').join('')+'</ul>':'<div class="ka-fm-day__none">Menü girilmemiş</div>')+'</div></article>';
 }).join('');
 return bar+'<div class="ka-fm-days">'+days+'</div>';
}

function monthlyView(){
 const key=foodMenuCurrentMonth||monthKeyOf(new Date()),data=foodMenuData(key),y=Number(key.slice(0,4)),m=Number(key.slice(5,7))-1,weeks=foodMenuPrintWeeks(key),prog=foodMenuProgress(weeks,data);
 const pct=prog.total?Math.round(prog.filled/prog.total*100):0;
 const bar='<div class="ka-card ka-fm-bar"><div class="ka-card__body ka-stack"><div class="ka-fm-stepper">'+stepBtn('data-fm-month-step','-1','Önceki ay','‹')
  +'<label class="ka-fm-month"><span class="ka-fm-month__name">'+esc(monthLabel(key))+'</span><select data-fm-month aria-label="Ay seç">'+foodMenuMonthOptions(key)+'</select></label>'+stepBtn('data-fm-month-step','1','Sonraki ay','›')+'</div>'
  +'<div class="ka-fm-meter" style="--fm-p:'+pct+'%" role="img" aria-label="'+prog.filled+' / '+prog.total+' gün dolu"><i></i></div><div class="ka-fm-meter__text">'+prog.filled+' / '+prog.total+' iş günü için menü girildi</div>'
  +'<div class="ka-fm-actions"><button class="ka-btn" type="button" data-fm-save>💾 Kaydet</button><button class="ka-btn ka-btn--secondary" type="button" data-fm-print="monthly">🖨 A4 çıktı</button></div></div></div>';
 const wk=weeks.map(row=>{
  const nums=row.filter(Boolean),a=nums[0],b=nums[nums.length-1],label=a===b?a+' '+trd(new Date(y,m,a),{month:'long'}):a+'–'+b+' '+trd(new Date(y,m,a),{month:'long'});
  const cards=row.map((day,ci)=>{
   if(!day)return '<div class="ka-fm-day ka-fm-day--blank" aria-hidden="true"></div>';
   const d=new Date(y,m,day),iso=localIso(d),today=isToday(iso),items=foodDayRaw(foodDayEnsure(data[day]||{})),filled=items.some(v=>String(v).trim());
   return '<article class="ka-fm-day'+(today?' is-today':'')+(filled?'':' is-empty')+'" data-dow="'+d.getDay()+'" data-fm-day-card="'+day+'">'+dayTab(day,d,today)
    +'<div class="ka-fm-day__body"><div class="ka-fm-items">'+items.map((v,j)=>'<div class="ka-fm-item"><input class="ka-input ka-fm-input" type="text" data-fm-item="'+day+'" value="'+esc(v)+'" placeholder="Yemek adı"><button class="ka-fm-x" type="button" data-fm-remove="'+day+':'+j+'" aria-label="Sil">×</button></div>').join('')+'</div>'
    +'<button class="ka-fm-add" type="button" data-fm-add="'+day+'">+ Yemek ekle</button></div></article>';
  }).join('');
  return '<section class="ka-fm-week"><div class="ka-fm-week__label" role="heading" aria-level="3">'+esc(label)+'</div><div class="ka-fm-days">'+cards+'</div></section>';
 }).join('');
 return bar+wk;
}

/* --- Yemek Denetim Formu --- */
function foodInspectors(){const ts=arr('ogretmenler').filter(x=>x?.id).slice().sort((a,b)=>String(a.ad||'').localeCompare(String(b.ad||''),'tr'));const school=arr('okulBilgileri').find(x=>x.id==='ayarlar')||arr('okulBilgileri')[0]||{};const mudur=school.mudurId?ts.find(x=>x.id===school.mudurId):null;const yard=ts.find(x=>/müdür yardımc|mudur yardimc/i.test(String(x.unvan||x.gorev||x.gorevi||'')));return{ts,mudur:mudur?.id||'',yard:yard?.id||''}}
const FOOD_CHECKS=['Yemekler paslanmaz çelik-krom ve ısı yalıtımlı kaplarda taze ve sıcak bir şekilde okula getirildi mi? (Teknik Şartname)','Yemekler, yemek saatinden önce okulda hazır oldu mu? (Millî Eğitim Bakanlığı Taşıma Yoluyla Eğitime Erişim Yönetmeliği 20/3, Teknik Şartname)','Yemekler "Aylık Yemek Listesine" uygun olarak getirildi mi? (Teknik Şartname)','Yemeklerin miktarı ve bozuk olup olmadığı durumu "Muayene Kabul Komisyonu" tarafından teslim alınırken ve öğrencilere servis yapılmadan önce kontrol edildi mi? (Millî Eğitim Bakanlığı Taşıma Yoluyla Eğitime Erişim Yönetmeliği 20/3, Teknik Şartname)','Getirilen yemekler imza karşılığı sevk irsaliyesi veya tutanakla okula teslim edildi mi? (Teknik Şartname)','Ambalajlı gıdaların kullanım tarihleri uygun mu? (Teknik Şartname)','Gelen yemeklerden ilgili mevzuatta belirtilen süreye uygun olarak günlük numune alındı mı? (Millî Eğitim Bakanlığı Taşıma Yoluyla Eğitime Erişim Yönetmeliği 20/3, Teknik Şartname)','Yemekler öğrencilere zamanında ve sıcak bir şekilde servis edildi mi? (Millî Eğitim Bakanlığı Taşıma Yoluyla Eğitime Erişim Yönetmeliği 13/3-d, 13/4-d, 20/3, Teknik Şartname)','Yemekler, sıhhi ve disposable (tek kullanımlık) malzemelerden oluşan setlerle servis edildi mi? (Teknik Şartname)','Yemekte görevli personel dağıtım esnasında takılması gereken ekipmanları kullanarak yemek servisini gerçekleştirdi mi? (Millî Eğitim Bakanlığı Taşıma Yoluyla Eğitime Erişim Yönetmeliği 13/4-e, Teknik Şartname)','Yemekte görevli personel yemek dağıtımı yaparken hijyen şartlarına uygun bir şekilde hareket etti mi? (Millî Eğitim Bakanlığı Taşıma Yoluyla Eğitime Erişim Yönetmeliği 20/3, Teknik Şartname)','Yemek sonrası; yemek yenilen bölümün temizliği yapıldı mı? (Millî Eğitim Bakanlığı Taşıma Yoluyla Eğitime Erişim Yönetmeliği 20/3, Teknik Şartname)'];
let foodState={month:monthKeyOf(new Date())};
function foodSchool(){const x=arr('okulBilgileri').find(r=>r.id==='ayarlar')||arr('okulBilgileri')[0]||global.okulBilgileriAyari||{};return{il:x.il||x.ili||x.sehir||x.ilAdi||'',ilce:x.ilce||x.ilceAdi||x.mudurluk||'',okulAdi:globalThis.SchoolIdentity?.okulAdi?.()||x.okulAdi||x.ad||'KORUK İLK-ORTAOKULU'}}
/* Çıktıdaki imza: okul bilgilerindeki müdür (öğretmen kaydından); kayıt yoksa imza bloğu çıkmaz. */
function foodPrincipal(){
 const x=arr('okulBilgileri').find(r=>r.id==='ayarlar')||arr('okulBilgileri')[0]||global.okulBilgileriAyari||{},t=x.mudurId?arr('ogretmenler').find(o=>String(o.id)===String(x.mudurId)):null;
 return t?`${t.ad||''} ${t.soyad||''}`.replace(/\s+/g,' ').trim():String(x.mudurAdSoyad||x.mudurAdi||x.mudur||'').trim();
}
function foodInspectorName(id){const x=arr('ogretmenler').find(t=>String(t.id)===String(id));return x?`${x.ad||''} ${x.soyad||''}`.replace(/\s+/g,' ').trim():''}
/* Aylık denetim çizelgesi: satırlar iş günleri (hafta sonu yok), sütunlar denetim maddeleri.
 * Otomatik alanlar: okul adı, müdür / müdür yardımcısı (okul bilgileri + öğretmen kayıtları), günlük bahçe nöbetçisi (nöbet atamaları),
 * öğrenci sayısı = servise yerleştirilmiş öğrenciler (silinmiş/boş servisi olanlar sayılmaz). */
const foodNorm=v=>String(v||'').toLocaleLowerCase('tr').normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/ı/g,'i');
const foodFullName=t=>t?`${t.ad||''} ${t.soyad||''}`.replace(/\s+/g,' ').trim():'';
function foodServiceStudentCount(){const ids=new Set(arr('servisler').map(x=>String(x.id)));return arr('veliler').filter(v=>v?.servisId&&ids.has(String(v.servisId))).length}
function foodGardenPlaceIds(){const ps=arr('nobetYerleri').filter(x=>foodNorm(x.ad).includes('bahce'));ps.sort((a,b)=>(foodNorm(a.ad)==='bahce'?0:1)-(foodNorm(b.ad)==='bahce'?0:1));return ps.map(x=>String(x.id))}
function foodGardenDuty(iso,placeIds){const list=arr('nobetAtamalari');for(const id of placeIds){const a=list.find(x=>x.tarih===iso&&String(x.yerId)===id);if(!a)continue;const t=a.ogretmenId?arr('ogretmenler').find(o=>String(o.id)===String(a.ogretmenId)):null,name=foodFullName(t)||String(a.ogretmenAdSoyad||'').trim();if(name)return name}return''}
function foodHoliday(iso,cfg){
 const own=(cfg?.ozelTatiller||[]).find(t=>t.tarih===iso);
 if(own)return String(own.ad||'').trim()||'Yemek dağıtılmadı';
 let t=null;
 try{t=global.DutyHolidayModeSource?.holidayForDate?.(iso)||null}catch(_){}
 if(!t){const list=arr('resmiTatiller');t=global.NobetService?.tatilMi?.(list,iso)||list.find(x=>String(x?.tarih||'').slice(0,10)===iso)||null}
 if(!t)return'';
 const n=String(t.aciklama||t.ad||t.adi||'').trim();
 return!n||/^tatil modu$/i.test(n)?'Tatil':n;
}
function foodAuditCount(cfg,auto){return cfg.sayiMod==='bos'?0:cfg.sayiMod==='elle'?cfg.sayi:auto}
function foodAuditDuty(iso,gardens,cfg){const o=cfg.nobet?.[iso];if(o!==undefined&&o!=='')return o==='__bos__'?'':String(o);return foodGardenDuty(iso,gardens)}
function foodAuditDays(key){
 const y=Number(key.slice(0,4)),m=Number(key.slice(5,7))-1,last=new Date(y,m+1,0).getDate(),out=[];
 for(let d=1;d<=last;d++){const dt=new Date(y,m,d),dow=dt.getDay();if(dow===0||dow===6)continue;const mon=new Date(y,m,d-((dow+6)%7));out.push({iso:localIso(dt),dt,dow,week:localIso(mon)})}
 return out;
}
/* Ay iki sayfaya bölünür; kesim hafta sınırındadır ve iki sayfanın satır sayısı en dengeli olacak yerden seçilir. */
function foodAuditPages(days){
 const groups=[];days.forEach(d=>{const g=groups[groups.length-1];if(g&&g.week===d.week)g.rows.push(d);else groups.push({week:d.week,rows:[d]})});
 if(groups.length<=1)return[days];
 let best=1,bestMax=Infinity;
 for(let k=1;k<groups.length;k++){const a=groups.slice(0,k).reduce((n,g)=>n+g.rows.length,0),mx=Math.max(a,days.length-a);if(mx<bestMax){bestMax=mx;best=k}}
 const cut=groups.slice(0,best).reduce((n,g)=>n+g.rows.length,0);
 return[days.slice(0,cut),days.slice(cut)];
}
const FOOD_COL_LABEL=q=>q.replace(/\s*\([^()]*\)\s*$/,'');
const FOOD_WD_SHORT=['Paz','Pzt','Sal','Çar','Per','Cum','Cmt'];
const foodDateTr=d=>String(d.getDate()).padStart(2,'0')+'.'+String(d.getMonth()+1).padStart(2,'0')+'.'+d.getFullYear();
const FOOD_AUDIT_CSS='<style>.fa-sheet{font-family:Arial,sans-serif;color:#111!important;-webkit-text-size-adjust:100%;text-size-adjust:100%}.fa-sheet .fa-page{box-sizing:border-box;height:180mm;display:flex!important;flex-direction:column;page-break-after:always;break-after:page}.fa-sheet .fa-page:last-child{page-break-after:auto;break-after:auto}.fa-sheet .fa-head{border:1.2px solid #111;text-align:center;padding:1.4mm 0;line-height:1.35}.fa-sheet .fa-head .a{font-size:11px;font-weight:700}.fa-sheet .fa-head .b{font-size:13.5px;font-weight:700}.fa-sheet .fa-head .c{font-size:9px}.fa-sheet .fa-info{display:flex;justify-content:space-between;font-size:9px;margin:1mm 0}.fa-sheet .fa-table{width:100%;border-collapse:collapse;table-layout:fixed;border:0}.fa-sheet .fa-table th,.fa-sheet .fa-table td{border:1px solid #111!important;text-align:center;color:#111!important;box-shadow:none;padding:0!important;line-height:1.1!important}.fa-sheet .fa-table th{background:#eef1f0!important;font-size:8.5px!important;font-weight:700!important;padding:1.5mm 1mm!important;vertical-align:bottom!important;height:50mm}.fa-sheet .fa-table th.m{padding:1mm 0!important}.fa-sheet .fa-table td{height:var(--fa-row,7.4mm);font-size:9px!important;background:#fff!important;vertical-align:middle!important}.fa-sheet .fa-table tr{height:var(--fa-row,7.4mm)}.fa-sheet .fa-table td.tar{font-size:10px!important;white-space:nowrap}.fa-sheet .fa-table td.tar span{font-size:8px;color:#555!important}.fa-sheet .fa-table td.ad{font-size:8.5px!important;padding:0 1.5mm!important;text-align:left!important}.fa-sheet .fa-table tbody tr:nth-child(even) td{background:#f7f9f8!important}.fa-sheet .fa-table tbody tr.fa-hol td{background:#d6e4f2!important}.fa-sheet .fa-table td.hol{font-size:10px!important;font-weight:700;letter-spacing:.3px}.fa-sheet .fa-sig{margin-top:auto;display:flex;justify-content:space-between;font-size:11px;padding-top:2mm}.fa-sheet .fa-sig div{width:80mm;text-align:center}.fa-sheet .fa-sig i{display:block;height:11mm}.fa-sheet .fa-sig b{display:block;margin-bottom:2px;min-height:4mm}.fa-sheet .fa-sig span{display:block;line-height:1.3}</style>';
/* Dikey başlık: yazı tuval (canvas) üzerinde döndürülüp görsel olarak basılır. CSS writing-mode ve SVG metni bazı telefon yazdırma/önizleme yollarında
 * (özellikle ilk sayfada) bozuk çıktığı için yazı düzeni cihazdan bağımsız, tek bir görselde sabitlenir. Tuval yoksa SVG'ye düşer. Ölçüler mm. */
function foodVertImage(text){
 const doc=global.document;
 try{
  const canvas=doc?.createElement?.('canvas'),ctx=canvas?.getContext?.('2d');
  if(!ctx)return foodVertSvg(text);
  const W=13.2,H=48,K=16,fs=2.25,lh=2.55,maxW=45;
  canvas.width=Math.round(W*K);canvas.height=Math.round(H*K);
  ctx.font=(fs*K)+'px Arial,Helvetica,sans-serif';ctx.fillStyle='#111';ctx.textBaseline='alphabetic';ctx.textAlign='left';
  const words=String(text).split(/\s+/),lines=[];let cur='';
  for(const w of words){const t=cur?cur+' '+w:w;if(cur&&ctx.measureText(t).width>maxW*K){lines.push(cur);cur=w}else cur=t}
  if(cur)lines.push(cur);
  const x0=(W-lines.length*lh)/2+fs*0.78;
  lines.forEach((l,i)=>{ctx.save();ctx.translate((x0+i*lh)*K,(H-1)*K);ctx.rotate(-Math.PI/2);ctx.fillText(l,0,0);ctx.restore()});
  return'<img class="fa-vt" alt="'+esc(text)+'" src="'+canvas.toDataURL('image/png')+'" style="display:block;width:100%;height:'+H+'mm;object-fit:contain;object-position:center bottom">';
 }catch(_){return foodVertSvg(text)}
}
/* Dikey başlık: yazı SVG içinde döndürülür (CSS writing-mode bazı telefon yazdırma yollarında uygulanmıyor). Ölçüler mm. */
function foodVertSvg(text){
 const W=13.2,H=48,fs=2.2,lh=2.5,maxW=45,cw=fs*0.54,words=String(text).split(/\s+/),lines=[];let cur='';
 for(const w of words){const t=cur?cur+' '+w:w;if(cur&&t.length*cw>maxW){lines.push(cur);cur=w}else cur=t}
 if(cur)lines.push(cur);
 const x0=(W-lines.length*lh)/2+fs*0.78;
 const tx=lines.map((l,i)=>'<text transform="translate('+(x0+i*lh).toFixed(2)+','+(H-1)+') rotate(-90)" font-size="'+fs+'">'+esc(l)+'</text>').join('');
 return'<svg class="fa-vt" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+W+' '+H+'" preserveAspectRatio="xMidYMax meet" font-family="Arial,Helvetica,sans-serif" font-weight="400" fill="#111" style="display:block;width:100%;height:'+H+'mm;overflow:visible">'+tx+'</svg>';
}
function foodAuditBody(key,only){
 const cfg=foodAuditCfg(key),sc=foodSchool(),ins=foodInspectors(),count=foodAuditCount(cfg,foodServiceStudentCount()),gardens=foodGardenPlaceIds(),days=foodAuditDays(key),pages=foodAuditPages(days);
 const y=Number(key.slice(0,4)),m=Number(key.slice(5,7))-1,mon=trd(new Date(y,m,1),{month:'long'}).toLocaleUpperCase('tr-TR');
 const top=[sc.il&&sc.il.toLocaleUpperCase('tr-TR')+' İLİ',sc.ilce&&sc.ilce.toLocaleUpperCase('tr-TR')+' İLÇESİ',String(sc.okulAdi||'').toLocaleUpperCase('tr-TR')].filter(Boolean).join(' - ');
 const ths=FOOD_CHECKS.map(q=>'<th class="m">'+foodVertImage(FOOD_COL_LABEL(q))+'</th>').join('');
 const maxRows=Math.max(1,...pages.map(p=>p.length)),rowH=maxRows<=11?7.2:maxRows<=12?6.8:maxRows<=13?6.4:maxRows<=14?6:5.6;
 const yard=foodInspectorName(ins.yard),mudur=foodInspectorName(ins.mudur);
 const sig='<div class="fa-sig"><div><i></i><b>'+esc(yard)+'</b><span>Denetleyen<br>Müdür Yardımcısı</span></div><div><i></i><b>'+esc(mudur)+'</b><span>Denetleyen<br>Okul Müdürü</span></div></div>';
 const parts=pages.map(rows=>{
  const body=rows.map(d=>{
   const hol=foodHoliday(d.iso,cfg),tar='<td class="tar">'+foodDateTr(d.dt)+' <span>'+FOOD_WD_SHORT[d.dow]+'</span></td>';
   if(hol)return'<tr class="fa-hol">'+tar+'<td class="hol" colspan="16">'+esc(hol.toLocaleUpperCase('tr-TR'))+'</td></tr>';
   return'<tr>'+tar+'<td>'+(count?count:'')+'</td>'+'<td></td>'.repeat(FOOD_CHECKS.length)+'<td></td><td class="ad">'+esc(foodAuditDuty(d.iso,gardens,cfg))+'</td><td></td></tr>';
  }).join('');
  return'<section class="fa-page" style="--fa-row:'+rowH+'mm"><div class="fa-head"><div class="a">'+esc(top)+'</div><div class="b">ÜCRETSİZ ÖĞLE YEMEĞİ AYLIK DENETİM VE KONTROL FORMU</div><div class="c">(TAŞIMA MERKEZ OKUL/KURUM MÜDÜRLÜĞÜNCE KULLANILACAK)</div></div>'
   +'<div class="fa-info"><span><b>AY / YIL:</b> '+esc(mon)+' '+y+'</span><span>Evet: <b>✓</b> &nbsp; Hayır: <b>✗</b> &nbsp;(Hayır işaretlenen maddelerde Açıklama sütununa madde ve gerekçe yazılır.)</span></div>'
   +'<table class="fa-table"><colgroup><col style="width:23mm"><col style="width:14mm">'+'<col style="width:12.5mm">'.repeat(FOOD_CHECKS.length)+'<col><col style="width:36mm"><col style="width:22mm"></colgroup>'
   +'<thead><tr><th>TARİH</th><th>YEMEK SUNULAN ÖĞRENCİ SAYISI</th>'+ths+'<th>AÇIKLAMA</th><th>NÖBETÇİ ÖĞRETMEN</th><th>İMZA</th></tr></thead><tbody>'+body+'</tbody></table>'+sig+'</section>';
 });
 const html=(Number.isInteger(only)?parts.slice(only,only+1):parts).join('');
 return'<div class="fa-sheet">'+FOOD_AUDIT_CSS+html+'</div>';
}
function saveBar(key){
 const d=foodAuditDirty(key);
 return'<div class="ka-card ka-fm-savebar'+(d?' is-dirty':'')+'"><div class="ka-card__body ka-stack"><p class="ka-muted" role="status" data-fa-savestate>'+(d?'⚠ Kaydedilmemiş değişiklikler var. Çıktıda kaydedilmiş ayarlar kullanılır.':'✓ Ayarlar kayıtlı.')+'</p>'
  +'<div class="ka-fm-actions"><button class="ka-btn" type="button" data-fa-save'+(d?'':' disabled')+'>💾 Kaydet</button>'+(d?'<button class="ka-btn ka-btn--secondary" type="button" data-fa-discard>Vazgeç</button>':'')+'</div></div></div>';
}
function auditSettingsView(key,cfg,days,auto,gardens){
 const fmt=iso=>{const d=new Date(iso+'T00:00:00');return foodDateTr(d)+' '+FOOD_WD_SHORT[d.getDay()]};
 const first=days[0]?.iso||key+'-01',last=foodAuditDays(key).length?days[days.length-1].iso:key+'-28';
 const mine=cfg.ozelTatiller.filter(t=>t.tarih.slice(0,7)===key).sort((a,b)=>a.tarih.localeCompare(b.tarih));
 const hol='<div class="ka-card"><div class="ka-card__body ka-stack"><b>Yemeğe özel tatil</b><p class="ka-muted">Resmî tatil olmayan ama yemek dağıtılmayan günler (örn. servis aracı arızası). Formda tatil satırı olarak çıkar, öğrenci sayısı boş kalır.</p>'
  +'<div class="ka-stack"><input class="ka-input" type="date" data-fa-hdate min="'+first.slice(0,8)+'01" max="'+key+'-31" aria-label="Tatil tarihi"><input class="ka-input" type="text" data-fa-hname maxlength="60" placeholder="Açıklama (örn. Yemek dağıtılmadı)" aria-label="Tatil açıklaması"><button class="ka-btn ka-btn--secondary" type="button" data-fa-hadd>+ Özel tatil ekle</button></div>'
  +(mine.length?mine.map(t=>'<div class="ka-row ka-row--between"><span><b>'+esc(fmt(t.tarih))+'</b> · '+esc(t.ad||'Yemek dağıtılmadı')+'</span><button class="ka-btn ka-btn--ghost" type="button" data-fa-hdel="'+esc(t.tarih)+'" aria-label="Kaldır">✕</button></div>').join(''):'<p class="ka-muted">Bu ay için özel tatil eklenmedi.</p>')
  +'</div></div>';
 const mode=(v,l)=>'<label class="ka-row"><input type="radio" name="fa-sayimod" value="'+v+'" data-fa-sayimod'+(cfg.sayiMod===v?' checked':'')+'><span>'+l+'</span></label>';
 const cnt='<div class="ka-card"><div class="ka-card__body ka-stack"><b>Öğrenci sayısı</b><p class="ka-muted">Rapor öncesi sayının forma nasıl yazılacağını seçin.</p>'
  +mode('otomatik','Otomatik: servise yerleşen öğrenci sayısı ('+auto+')')+mode('bos','Boş bırak (elle yazılacak)')+mode('elle','Elle yaz: tüm günlere aynı sayı')
  +'<input class="ka-input" type="number" inputmode="numeric" min="0" max="9999" data-fa-sayi value="'+(cfg.sayi||'')+'" placeholder="Öğrenci sayısı"'+(cfg.sayiMod==='elle'?'':' disabled')+' aria-label="Öğrenci sayısı"></div></div>';
 const teachers=arr('ogretmenler').filter(x=>x?.id).map(foodFullName).filter(Boolean).sort((a,b)=>a.localeCompare(b,'tr'));
 const work=days.filter(d=>!foodHoliday(d.iso,cfg));
 const duty='<div class="ka-card"><div class="ka-card__body ka-stack"><details><summary><b>Nöbetçi öğretmen (yemek için farklı girilecekse)</b></summary><p class="ka-muted">Varsayılan, o günün bahçe nöbetçisidir. Yemek dağıtımında başka biri görevliyse günü seçip değiştirin.</p>'
  +work.map(d=>{const o=cfg.nobet[d.iso]||'',names=o&&o!=='__bos__'&&!teachers.includes(o)?teachers.concat(o):teachers,a=foodGardenDuty(d.iso,gardens);
   return'<div class="ka-row ka-row--between"><span>'+esc(fmt(d.iso))+'</span><select class="ka-select" data-fa-nobet="'+d.iso+'"><option value="">Otomatik'+(a?' ('+esc(a)+')':' (atama yok)')+'</option><option value="__bos__"'+(o==='__bos__'?' selected':'')+'>Boş bırak</option>'+names.map(n=>'<option value="'+esc(n)+'"'+(o===n?' selected':'')+'>'+esc(n)+'</option>').join('')+'</select></div>'}).join('')
  +'</details></div></div>';
 return saveBar(key)+hol+cnt+duty;
}
function auditView(){
 const key=foodState.month,cfg=foodAuditEff(key),days=foodAuditDays(key),ins=foodInspectors(),sc=foodSchool(),auto=foodServiceStudentCount(),count=foodAuditCount(cfg,auto),gardens=foodGardenPlaceIds();
 const work=days.filter(d=>!foodHoliday(d.iso,cfg)),missing=gardens.length?work.filter(d=>!foodAuditDuty(d.iso,gardens,cfg)):work.filter(d=>!foodAuditDuty(d.iso,gardens,cfg));
 const row=(k,v)=>'<div class="ka-row ka-row--between"><span class="ka-muted">'+k+'</span><b>'+(v?esc(v):'—')+'</b></div>';
 const bar='<div class="ka-card ka-fm-bar"><div class="ka-card__body ka-stack"><div class="ka-fm-stepper">'+stepBtn('data-fa-step','-1','Önceki ay','‹')
  +'<label class="ka-fm-month"><span class="ka-fm-month__name">'+esc(monthLabel(key))+'</span><select data-fa-month aria-label="Ay seç">'+foodMenuMonthOptions(key)+'</select></label>'+stepBtn('data-fa-step','1','Sonraki ay','›')+'</div>'
  +'<div class="ka-fm-actions"><button class="ka-btn" type="button" data-food-print>🖨 A4 / PDF Yazdır</button><button class="ka-btn ka-btn--secondary" type="button" data-food-pdf>📄 PDF olarak paylaş</button></div></div></div>';
 let warn='';
 if(!gardens.length)warn='Nöbet yerleri arasında “Bahçe” bulunamadı; nöbetçi öğretmen sütunu boş çıkar.';
 else if(missing.length)warn=missing.length+' iş gününde bahçe nöbetçisi atanmamış; bu satırlarda nöbetçi öğretmen adı boş çıkar.';
 const missDates=gardens.length?missing.map(d=>foodDateTr(d.dt).slice(0,5)+' '+FOOD_WD_SHORT[d.dow]):[];
 if(cfg.sayiMod==='otomatik'&&!auto)warn=(warn?warn+' ':'')+'Servise yerleştirilmiş öğrenci bulunamadı; öğrenci sayısı boş çıkar.';
 return bar+'<div class="ka-card"><div class="ka-card__body ka-stack">'
  +row('Okul',sc.okulAdi)+row('Okul müdürü',foodInspectorName(ins.mudur))+row('Müdür yardımcısı',foodInspectorName(ins.yard))
  +row(cfg.sayiMod==='elle'?'Yemek sunulan öğrenci (elle yazılan)':cfg.sayiMod==='bos'?'Yemek sunulan öğrenci (boş bırakılacak)':'Yemek sunulan öğrenci (servise yerleşen)',count?String(count):'')+row('Ders günü (tatil hariç)',String(work.length))+(days.length>work.length?row('Tatil günü',String(days.length-work.length)):'')
  +(warn?'<div class="ka-fm-warn" role="status"><b>⚠ Eksik bilgi</b><p>'+esc(warn)+'</p>'+(missDates.length?'<p class="ka-fm-warn__days" data-fa-missing>'+missDates.map(x=>'<span>'+esc(x)+'</span>').join('')+'</p><small>Nöbet çizelgesinden bu günlere bahçe nöbetçisi atayın; form otomatik güncellenir.</small>':'')+'</div>':'')
  +'<p class="ka-muted">Tarihler, öğrenci sayısı, bahçe nöbetçisi ve imza adları otomatik gelir (aşağıdan değiştirilebilir). Evet / Hayır ve Açıklama alanları ile nöbetçi öğretmen imzası çıktı üzerinde elle doldurulur.</p></div></div>'+auditSettingsView(key,cfg,days,auto,gardens);
}

const FOOD_AUDIT_TITLE='Aylık Ücretsiz Öğle Yemeği Denetim ve Kontrol Formu';
const FOOD_AUDIT_OPTS={yon:'yatay',logoGoster:false,baslikGoster:false,tarihGoster:false,kenarBosluk:10,fontSize:8,compact:true,ozellestirilebilir:false};
/* Önizleme açmadan: her form sayfası ayrı görüntülenir, tek PDF olarak paylaşılır/kaydedilir. */
function foodAuditUnsavedGuard(key){if(!foodAuditDirty(key))return false;toast('Kaydedilmemiş ayar değişiklikleri var. Önce “Kaydet”e basın.');return true}
async function auditPdf(btn){
 if(!global.ReportEngine?.reportToPdf){toast?.('PDF bileşeni yüklenemedi.');return}

 const key=foodState.month||monthKeyOf(new Date());if(foodAuditUnsavedGuard(key))return;
 const n=foodAuditPages(foodAuditDays(key)).length,old=btn?.textContent;
 if(btn){btn.disabled=true;btn.textContent='PDF hazırlanıyor…'}
 try{await global.ReportEngine.reportToPdf(FOOD_AUDIT_TITLE,Array.from({length:n},(_,i)=>foodAuditBody(key,i)),FOOD_AUDIT_OPTS,{share:true,fileName:'Aylik_Ogle_Yemegi_Denetim_Formu_'+key})}
 catch(e){if(e?.name!=='AbortError')toast?.('PDF hazırlanamadı: '+(e?.message||e))}
 finally{if(btn){btn.disabled=false;btn.textContent=old}}
}
async function printMode(mode){
 if(!global.ReportEngine?.printReport){toast?.('Yazdırma bileşeni yüklenemedi.');return}
 try{
  if(mode==='monthly'){
   const key=foodMenuCurrentMonth||monthKeyOf(new Date());
   await global.ReportEngine.printReport('Aylık Yemek Menüsü',foodMenuPrintBody(key,foodMenuData(key)),{yon:'yatay',logoGoster:false,baslikGoster:false,tarihGoster:false,kenarBosluk:6,fontSize:8,compact:true,fileName:'Aylik_Yemek_Menusu_'+key});
  }else if(mode==='weekly'){
   const iso=foodMenuViewDate||localIso(new Date());
   await global.ReportEngine.printReport('Haftalık Yemek Menüsü',foodWeekPrintBody(iso),{yon:'yatay',logoGoster:false,baslikGoster:false,tarihGoster:false,kenarBosluk:6,fontSize:8,compact:true,fileName:'Haftalik_Yemek_Menusu_'+localIso(foodWeekStart(iso))});
  }else if(mode==='daily'){
   const iso=foodMenuViewDate||localIso(new Date());
   await global.ReportEngine.printReport('Günlük Yemek Menüsü',foodDayPrintBody(iso),{yon:'dikey',logoGoster:false,baslikGoster:false,tarihGoster:false,kenarBosluk:8,fontSize:8,compact:true,fileName:'Gunluk_Yemek_Menusu_'+iso});
  }else{
   const key=foodState.month||monthKeyOf(new Date());
   if(foodAuditUnsavedGuard(key))return;
   await global.ReportEngine.printReport(FOOD_AUDIT_TITLE,foodAuditBody(key),{...FOOD_AUDIT_OPTS,fileName:'Aylik_Ogle_Yemegi_Denetim_Formu_'+key});
  }
 }catch(e){toast?.('A4 çıktı hazırlanamadı: '+(e?.message||e))}
}

function shell(){return '<section class="ka-page ka-stack ka-fm" data-food-menu-module><header class="ka-page-head"><span class="ka-page-head__icon" aria-hidden="true">🍽️</span><div><small>YEMEK</small><h2 data-food-title>Menü</h2><p data-food-sub></p></div></header><div id="foodMenuContent" class="ka-stack"></div></section>'}

const VIEW_TABS=[['daily','Günlük'],['weekly','Haftalık'],['monthly','Aylık']];
function viewTabs(){return '<div class="ka-fm-views" role="tablist" aria-label="Menü görünümü">'+VIEW_TABS.map(([k,l])=>'<button class="ka-tab'+(k===active?' is-active':'')+'" type="button" role="tab" aria-selected="'+(k===active)+'" data-fm-view="'+k+'">'+l+'</button>').join('')+'</div>'}
function setViewDate(iso){foodMenuViewDate=iso;foodMenuCurrentMonth=monthKeyOf(new Date(iso+'T00:00:00'))}
function render(){
 if(!mounted)return;
 const out=document.getElementById('foodMenuContent');
 if(!out)return;
 const html=active==='daily'?dailyView():active==='weekly'?weeklyView():active==='monthly'?monthlyView():auditView();
 out.innerHTML=(active==='audit'?'':viewTabs())+html;
 out.querySelectorAll('[data-fm-view]').forEach(b=>b.addEventListener('click',()=>{if(b.dataset.fmView===active)return;active=b.dataset.fmView;render()}));
 const h=document.querySelector('[data-food-title]');
 if(h)h.textContent=TITLES[active]||'Yemek';
 const sub=document.querySelector('[data-food-sub]');
 if(sub)sub.textContent=SUBTITLES[active]||'';
 if(active==='monthly'){
  out.querySelector('[data-fm-month]')?.addEventListener('change',e=>{foodMenuCurrentMonth=e.target.value;render()});
  out.querySelectorAll('[data-fm-month-step]').forEach(b=>b.addEventListener('click',()=>{foodMenuCurrentMonth=foodMenuShiftMonth(foodMenuCurrentMonth||monthKeyOf(new Date()),Number(b.dataset.fmMonthStep));render()}));
  if(!out.__foodMonthlyEventsBound){
   out.__foodMonthlyEventsBound=true;
   out.addEventListener('input',e=>{
    const inp=e.target?.closest?.('[data-fm-item]');
    if(!inp)return;
    const day=Number(inp.dataset.fmItem),d=foodMenuData(foodMenuCurrentMonth)[day]||{};
    if(!Number.isInteger(day)||day<1||day>31)return;
    foodDayEnsure(d);
    const rows=[...out.querySelectorAll('[data-fm-item="'+day+'"]')];
    d.items=rows.map(x=>x.value);
    void foodMenuLocalSave();
   });
   out.addEventListener('click',e=>{
    const add=e.target?.closest?.('[data-fm-add]');
    if(add){
     e.preventDefault();
     e.stopPropagation();
     const day=Number(add.dataset.fmAdd);
     if(!Number.isInteger(day)||day<1||day>31)return;
     const d=foodMenuData(foodMenuCurrentMonth)[day]||{};
     foodDayEnsure(d);
     d.items.push('');
     void foodMenuLocalSave();
     render();
     requestAnimationFrame(()=>out.querySelector('[data-fm-item="'+day+'"]')?.focus());
     return;
    }
    const remove=e.target?.closest?.('[data-fm-remove]');
    if(remove){
     e.preventDefault();
     e.stopPropagation();
     const [day,j]=String(remove.dataset.fmRemove).split(':').map(Number);
     if(!Number.isInteger(day)||day<1||day>31||!Number.isInteger(j))return;
     const d=foodMenuData(foodMenuCurrentMonth)[day]||{};
     foodDayEnsure(d);
     d.items.splice(j,1);
     void foodMenuLocalSave();
     render();
     return;
    }
    if(e.target?.closest?.('[data-fm-save]')){
     e.preventDefault();
     e.stopPropagation();
     foodMenuSave(foodMenuLoad(),foodMenuCurrentMonth);
     toast?.('Yemek menüsü kaydedildi ve senkronizasyon kuyruğuna alındı.');
    }
   });
  }
 }else{
  out.onclick=null;
 }
 if(active==='daily'){
  const di=out.querySelector('[data-fm-day]');
  di?.addEventListener('change',e=>{if(e.target.value){setViewDate(e.target.value);render()}});
  di?.addEventListener('click',()=>{try{di.showPicker?.()}catch(_){}});
  out.querySelectorAll('[data-fm-day-step]').forEach(b=>b.addEventListener('click',()=>{setViewDate(foodShiftWeekday(foodMenuViewDate||localIso(new Date()),Number(b.dataset.fmDayStep)));render()}));
  out.querySelector('[data-fm-today]')?.addEventListener('click',()=>{setViewDate(localIso(new Date()));render()});
  out.querySelector('[data-fm-goto]')?.addEventListener('click',e=>{
   active=e.currentTarget.dataset.fmGoto==='monthly'?'monthly':active;render();
   const day=new Date((foodMenuViewDate||localIso(new Date()))+'T00:00:00').getDate();
   requestAnimationFrame(()=>document.querySelector('[data-fm-day-card="'+day+'"]')?.scrollIntoView({block:'center'}));
  });
 }
 if(active==='weekly'){
  const wi=out.querySelector('[data-fm-week-date]');
  wi?.addEventListener('change',e=>{if(e.target.value){setViewDate(e.target.value);render()}});
  wi?.addEventListener('click',()=>{try{wi.showPicker?.()}catch(_){}});
  out.querySelectorAll('[data-fm-week-step]').forEach(b=>b.addEventListener('click',()=>{const d=new Date((foodMenuViewDate||localIso(new Date()))+'T00:00:00');d.setDate(d.getDate()+7*Number(b.dataset.fmWeekStep));setViewDate(localIso(d));render()}));
 }
 out.querySelector('[data-fm-print]')?.addEventListener('click',e=>printMode(e.currentTarget.dataset.fmPrint));
 if(active==='audit'){
  out.querySelector('[data-fa-month]')?.addEventListener('change',e=>{foodState.month=e.target.value;render()});
  out.querySelectorAll('[data-fa-step]').forEach(b=>b.addEventListener('click',()=>{foodState.month=foodMenuShiftMonth(foodState.month,Number(b.dataset.faStep));render()}));
  out.querySelector('[data-food-print]')?.addEventListener('click',()=>printMode('audit'));
  out.querySelector('[data-food-pdf]')?.addEventListener('click',e=>auditPdf(e.currentTarget));
  const key=foodState.month,again=patch=>{foodAuditDrafts[key]={...(foodAuditDrafts[key]||{}),...patch};render()};
  out.querySelector('[data-fa-save]')?.addEventListener('click',async e=>{const b=e.currentTarget;b.disabled=true;if(await foodAuditSave(key,foodAuditDrafts[key]||{})){delete foodAuditDrafts[key];toast('Ayarlar kaydedildi.');render()}else{b.disabled=false;toast('Kaydedilemedi, tekrar deneyin.')}});
  out.querySelector('[data-fa-discard]')?.addEventListener('click',()=>{delete foodAuditDrafts[key];render()});
  out.querySelector('[data-fa-hadd]')?.addEventListener('click',()=>{
   const d=out.querySelector('[data-fa-hdate]')?.value||'',ad=(out.querySelector('[data-fa-hname]')?.value||'').trim();
   if(!d||d.slice(0,7)!==key){toast('Gösterilen aya ait bir tarih seçin.');return}
   const cfg=foodAuditEff(key);again({ozelTatiller:cfg.ozelTatiller.filter(t=>t.tarih!==d).concat({tarih:d,ad})});
  });
  out.querySelectorAll('[data-fa-hdel]').forEach(b=>b.addEventListener('click',()=>again({ozelTatiller:foodAuditEff(key).ozelTatiller.filter(t=>t.tarih!==b.dataset.faHdel)})));
  out.querySelectorAll('[data-fa-sayimod]').forEach(r=>r.addEventListener('change',()=>again({sayiMod:r.value})));
  out.querySelector('[data-fa-sayi]')?.addEventListener('change',e=>again({sayi:Math.max(0,parseInt(e.target.value,10)||0)}));
  out.querySelectorAll('[data-fa-nobet]').forEach(sel=>sel.addEventListener('change',()=>{const n={...foodAuditEff(key).nobet};if(sel.value)n[sel.dataset.faNobet]=sel.value;else delete n[sel.dataset.faNobet];again({nobet:n})}));
 }
 global.PermissionService?.apply?.(document.getElementById('v2ModuleRoot')||document);
}

function subscribe(){unsubs.forEach(f=>{try{f()}catch(_){}});unsubs=[];const u=global.AppStore?.subscribe?.('data.yemekMenuleri',()=>{if(foodSelfSaving)return;foodMenuHydrated=false;requestAnimationFrame(render)});if(u)unsubs.push(u)}

async function prepareLocal(){
 if(!global.SyncEngine)return;
 global.SyncEngine.register?.('yemekMenuleri',global.COL?.yemekMenuleri);
 global.SyncEngine.register?.('resmiTatiller',global.COL?.resmiTatiller);
 await global.SyncEngine.localHydrate?.(['yemekMenuleri','resmiTatiller']);
 try{await global.DutyHolidayModeSource?.ensureSettingsLoaded?.()}catch(_){}
 let synced=false;
 if(global.navigator?.onLine&&typeof global.SyncEngine.sync==='function'){
  try{await global.SyncEngine.sync(['yemekMenuleri']);synced=true}
  catch(e){console.warn('[FoodMenu] Uzak menü senkronizasyonu başarısız:',e?.message||e);global.SyncEngine.schedule?.(100)}
 }else{
  global.SyncEngine.schedule?.(100);
 }
 await seedOfficialMonths(synced);
}

async function mount(root=document.getElementById('v2ModuleRoot')){
 if(!root)return false;
 mounted=true;
 root.innerHTML=shell();
 subscribe();
 await prepareLocal();
 if(pendingPage){active=pendingPage.page;pendingPage=null}
 render();
 return true;
}
function unmount(){mounted=false;unsubs.forEach(f=>{try{f()}catch(_){}});unsubs=[]}
function openPage(page,title=''){
 const map={daily:'daily',weekly:'weekly',monthly:'monthly',audit:'audit',foodDaily:'daily',foodWeekly:'weekly',foodMonthly:'monthly',food:'audit'};
 const target=map[page];
 if(!target)return false;
 if(!mounted){pendingPage={page:target,title};return true}
 active=target;
 render();
 return true;
}
function back(){return false}

window.FoodMenuModule={mount,unmount,render,prepareLocal,openPage,back,printBody:key=>foodMenuPrintBody(key,foodMenuData(key)),auditBody:foodAuditBody,printWeekBody:foodWeekPrintBody,printDayBody:foodDayPrintBody};
window.addEventListener('koruk:module-ready',e=>{if(e.detail?.name==='food')mount()});
})(window);
