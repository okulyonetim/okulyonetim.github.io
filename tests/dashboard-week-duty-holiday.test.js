/* Ana sayfa "Haftanın Nöbet Programı": tatil olan gün için nöbetçi gösterilmez, tatil adı yazılır.
   Gerçek fonksiyonlar dashboard.js'ten çıkarılıp sahte veriyle çalıştırılır. */
const fs=require('fs');
const assert=require('assert');
const src=fs.readFileSync('js/modules/dashboard.js','utf8');

function extractFunction(name){
  const start=src.indexOf(`function ${name}(`);
  assert(start>=0,`${name} dashboard.js içinde bulunamadı.`);
  let i=src.indexOf('{',start),depth=0;
  for(;i<src.length;i++){
    const c=src[i];
    if(c==='{')depth++;
    else if(c==='}'&&--depth===0)return src.slice(start,i+1);
  }
  throw new Error(`${name} gövdesi kapanmıyor.`);
}
const names=['normalizeDay','dayName','weekDatesLegacy','teacherLabel','dutyPlace','isDutyChief','dutyPlaceKind','dutyPlaceRank','sortDuties','dutyPlaceHtml','dutyHolidayOn','dutyHolidayName','weekDutySection'];
const dayNames=src.match(/const DAY_NAMES=\[[^\]]+\];/)[0];
const resimler=src.match(/const NOBET_YERI_RESMI=\{[^}]*\};/)[0];
const code=`${dayNames}\n${resimler}\nlet weekDutyDay='';\n${names.map(extractFunction).join('\n')}\nreturn weekDutySection;`;

// Sahte "bugün": Çarşamba 9 Aralık 2026 (hafta 7–11 Aralık).
class FakeDate extends Date{constructor(...a){a.length?super(...a):super(2026,11,9,12,0,0)}}

function build({holidays=[],resmi=[],assignments}){
  const data={
    nobetAtamalari:assignments,
    nobetYerleri:[{id:'y1',ad:'BAHÇE'},{id:'y2',ad:'OKUL BİNASI'},{id:'y3',ad:'GENEL'}],
    ogretmenler:[],
    resmiTatiller:resmi
  };
  const win={
    AppStore:{data:t=>data[t]||[]},
    DutyHolidayModeSource:{holidayForDate:iso=>holidays.find(h=>h.tarih===iso)||null}
  };
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const arr=t=>{const v=win.AppStore.data(t);return Array.isArray(v)?v:[]};
  const factory=new Function('window','Date','arr','esc','isoToday','teacherId','isManagerView','dashboardHoliday','sectionArt',code);
  return factory(win,FakeDate,arr,esc,()=>'2026-12-09',()=>'',()=>true,()=>null,()=>'');
}
const duty=(tarih,ad,yerId)=>({tarih,ogretmenAdSoyad:ad,yerId});
const assignments=[
  duty('2026-12-07','EBRU KÖSE','y3'),          // Pazartesi: yalnız 3. nöbet yerinde kayıt kalmış
  duty('2026-12-09','UYGAR HALİSDEMİR','y1'),
  duty('2026-12-09','FATMA ŞENOCAK','y2')
];

// 1) Tatil günü (Pazartesi): nöbetçi görünmez, tatil adı yazılır; diğer günler etkilenmez.
let html=build({holidays:[{tarih:'2026-12-07',ad:'Kar Tatili'}],assignments})();
assert(!html.includes('EBRU KÖSE'),'Tatil gününde 3. nöbet yerindeki öğretmen bile gösterilmemeli.');
assert(html.includes('Kar Tatili'),'Tatil gününün adı yazılmalı.');
assert(html.includes('UYGAR HALİSDEMİR')&&html.includes('FATMA ŞENOCAK'),'Tatil olmayan günün nöbetçileri görünmeli.');

// 2) Resmî tatil kaydı (merkezi kaynak yanıt vermese bile) aynı şekilde çalışır.
html=build({resmi:[{tarih:'2026-12-09',ad:'Resmî Tatil'}],assignments})();
assert(!html.includes('UYGAR HALİSDEMİR')&&!html.includes('FATMA ŞENOCAK'),'Resmî tatil gününde nöbetçi gösterilmemeli.');
assert(html.includes('Resmî Tatil'),'Resmî tatilin adı yazılmalı.');
assert(html.includes('EBRU KÖSE'),'Tatil olmayan günün nöbetçisi görünmeli.');

// 3) Tatil adı yoksa genel "Tatil" yazılır.
html=build({holidays:[{tarih:'2026-12-07'}],assignments})();
assert(html.includes('>Tatil<'),'Adı olmayan tatil için "Tatil" yazılmalı.');

// 4) Tatil yoksa davranış değişmez.
html=build({assignments})();
assert(html.includes('EBRU KÖSE')&&html.includes('UYGAR HALİSDEMİR'),'Tatil yokken tüm nöbetçiler görünmeli.');
assert(!html.includes('Tatil'),'Tatil yokken tatil yazısı çıkmamalı.');

console.log('dashboard-week-duty-holiday: OK');
