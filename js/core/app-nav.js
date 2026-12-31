/* Koruk Asistan — AppNav
 * Arayüz rolü (Öğretmen / İdareci), sayfa kataloğu, menü düzeni (alt menü yuvaları, menüler, sık kullanılanlar) ve sayfa kapıları TEK burada durur.
 *   • Rol, Öğretmenler listesindeki unvandan seçilir ("Müdür", "Müdür Yardımcısı", "İdari Personel" → İdareci; diğer → Öğretmen).
 *     Unvanı olmayan hesapta admin / yönetici rolü İdareci, diğerleri Öğretmen sayılır. Hem yöneten hem ders veren kişi
 *     Ben sayfasından diğer arayüze geçebilir (tercih bu cihazda hatırlanır).
 *   • Rol yalnız hangi varsayılan menü düzeninin geleceğini belirler. Hangi sayfaya girilebileceğini PermissionService belirler;
 *     burada yalnız öğretmen hesabı için gizli sayfalar (TEACHER_HIDDEN) ve yönetici-yalnız sayfalar süzülür.
 *   • Sayfa kataloğu menüye göre gruplu yazılır (KATALOG): her sayfa tek bir sayfadır, gerçek bir ShellUI rotasına (route + page)
 *     bağlıdır ve satırının durduğu menüde varsayılan olarak çıkar; menüsüz sayfa yazılamaz. Ekranları nav-pages.js çizer,
 *     menü düzenleme ekranlarını nav-editor.js çizer. Alt menü yuvaları, menüler ve içindeki sayfaları kullanıcı seçer.
 */
(function(global){
'use strict';
if(global.AppNav)return;
const arr=t=>{const v=global.AppStore?.data?.(t);return Array.isArray(v)?v:[]};
const user=()=>global.AppStore?.get?.('session.user')||global.AKTIF_KULLANICI||{};
const fold=v=>String(v||'').trim().toLocaleLowerCase('tr-TR').normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/ı/g,'i');
const store={get(k){try{return localStorage.getItem(k)}catch(_){return null}},set(k,v){try{localStorage.setItem(k,v)}catch(_){}},del(k){try{localStorage.removeItem(k)}catch(_){}}};

/* ── simgeler (çizgi, 24×24) ── */
const ICONS={
  home:'<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>',
  calendar:'<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  grid:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/>',
  school:'<path d="M3 21h18M5 21V8l7-5 7 5v13M9 21v-5h6v5M12 11h.01"/>',
  user:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  users:'<circle cx="9" cy="8" r="4"/><path d="M2 21a7 7 0 0 1 14 0M16 4a4 4 0 0 1 0 8M22 21a7 7 0 0 0-4-6.3"/>',
  message:'<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
  bell:'<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  search:'<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
  check:'<path d="M20 6 9 17l-5-5"/>',
  clip:'<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="m9 14 2 2 4-4"/>',
  doc:'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h8"/>',
  folder:'<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.7-.9L9.6 3.9A2 2 0 0 0 7.9 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2z"/>',
  bus:'<path d="M4 6h16a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2zM2 12h20M6 18v2M18 18v2"/>',
  food:'<path d="M3 2v7a2 2 0 0 0 2 2h4a2 2 0 0 0 2-2V2M7 2v20M21 15V2a5 5 0 0 0-5 5v6a2 2 0 0 0 2 2h3zm0 0v7"/>',
  shield:'<path d="M20 13c0 5-3.5 7.5-7.7 8.9a1 1 0 0 1-.6 0C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.2-2.7a1.2 1.2 0 0 1 1.6 0C14.5 3.8 17 5 19 5a1 1 0 0 1 1 1z"/>',
  sliders:'<path d="M4 6h8M18 6h2M4 12h2M12 12h8M4 18h10M20 18h0"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>',
  book:'<path d="M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2zM22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z"/>',
  chart:'<path d="M3 3v18h18M8 17V9M13 17V5M18 17v-6"/>',
  clock:'<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  mega:'<path d="m3 11 18-5v12L3 14zM11.6 16.8a3 3 0 1 1-5.8-1.6"/>',
  pen:'<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  award:'<circle cx="12" cy="8" r="6"/><path d="M15.5 13.5 17 22l-5-3-5 3 1.5-8.5"/>',
  star:'<path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.9L12 17.8 5.8 21.1 7 14.2 2 9.3l6.9-1z"/>',
  swap:'<path d="M8 3 4 7l4 4M4 7h16M16 21l4-4-4-4M20 17H4"/>',
  logout:'<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  note:'<path d="M15 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V9z"/><path d="M15 3v6h6"/>',
  map:'<path d="M9 3 3 5v16l6-2 6 2 6-2V3l-6 2zM9 3v16M15 5v16"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  chev:'<path d="m9 18 6-6-6-6"/>',
  chevd:'<path d="m6 9 6 6 6-6"/>',
  chevu:'<path d="m18 15-6-6-6 6"/>',
  back:'<path d="M19 12H5M12 19l-7-7 7-7"/>',
  sparkle:'<path d="m12 3 1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9zM19 16l.7 1.8 1.8.7-1.8.7L19 21l-.7-1.8-1.8-.7 1.8-.7z"/>',
  briefcase:'<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2M2 13h20"/>',
  ruler:'<path d="M21.3 8.7 8.7 21.3a1 1 0 0 1-1.4 0l-4.6-4.6a1 1 0 0 1 0-1.4L15.3 2.7a1 1 0 0 1 1.4 0l4.6 4.6a1 1 0 0 1 0 1.4zM7.5 10.5l2 2M10.5 7.5l2 2M13.5 4.5l2 2M4.5 13.5l2 2"/>',
  wallet:'<path d="M19 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0 0 4h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5"/><path d="M16 13h.01"/>',
  inbox:'<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5.1 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.5-6.9A2 2 0 0 0 16.8 4H7.2a2 2 0 0 0-1.7 1.1z"/>',
  trophy:'<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6M18 9h1.5a2.5 2.5 0 0 0 0-5H18M4 22h16M10 14.7V17c0 .6-.5 1-1.1 1.2C7.8 18.7 7 20.2 7 22M14 14.7V17c0 .6.5 1 1.1 1.2 1.1.5 1.9 2 1.9 3.8M18 2H6v7a6 6 0 0 0 12 0z"/>',
  edit:'<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  x:'<path d="M18 6 6 18M6 6l12 12"/>',
  lock:'<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  moon:'<path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8Z"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.42 1.42M17.65 17.65l1.42 1.42M2 12h2M20 12h2M4.93 19.07l1.42-1.42M17.65 6.35l1.42-1.42"/>',
  info:'<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>'
};
function icon(name,size=20,sw=2){
  return `<svg class="ka-ni" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]||ICONS.grid}</svg>`;
}

/* ── araç simgeleri: eski menüdeki emoji; bilinenler CSS maskesiyle çizgi simgeye çevrilir (css: [data-ka-glyph]), bilinmeyenler emoji kalır ── */
const GLYPHS={
  'student-attendance':'☑️','classes':'🏫','students':'🎓','student-list':'📋','written':'☑️','trial':'🧪','results':'🏅','grades':'📊','homework':'✅','rubric':'📊','project':'📏',
  'plans':'📋','form-maarif':'🏅','form-bep':'📋','tutanak':'📝','dilekce-olustur':'📄','form-sok':'🛡️','form-zumre':'👥','form-diger':'📁','parentmeeting':'💬','veli-toplantisi':'👨‍👩‍👧','yazili-teslim':'📦','sinav-analizi':'📊','ortak-teblig':'📨','ortak-gorevler':'📋','ortak-tutanak':'📝','ders-kesim':'📝','sinif-rehberlik':'🧩','form-rehberlik':'🧭',
  'gezi':'🚌','form-kulup':'♡','form-belirli':'📅','dilimiz':'🗣️','search':'🔎','documents':'📁','pdf-images':'🖼️','pdf-merge':'📑','checklists':'📋','school-age-calculator':'🎯','folder-spine':'🗂️','kat-plani':'🏢',
  'staff-leaves':'📋','puantaj':'🕘','dilekce-izin':'📄','payroll':'💵','ek-ders':'🧾','diploma-request':'🎓','diploma-response':'🏫','teblig':'🔔','attendance':'📅','evrak':'📄','evrak-teslim':'✍️','evrak-teblig-donem1':'📨','evrak-teblig-sonu':'📬','tasks':'🕘','monthflow':'📆',
  'reports':'📊','food-audit':'📝','teacher-list-builder':'📋','school-info':'🏫','holiday':'☀️','acad-calendar':'📅','teachers':'👩‍🏫','staff':'🧑‍💼','schedule':'📅','duty':'🛡️','meeting-schedule':'📅',
  'committees':'🏛️','transport':'🚌','bus-seats':'💺','class-seats':'🪑','map':'🗺️','food':'🍽️','messages':'💬','news':'📰','announcements':'📣','polls':'📋','calendar':'📆','notes':'📒','settings':'⚙️','guide':'📖','about':'ℹ️'
};
GLYPHS['bep-hazirla']='📝';
GLYPHS['mal-bildirim']='🏠';
GLYPHS['tahta']='🖥️';
GLYPHS['kudus-benim']='🕌';GLYPHS['oyun-nedir']='🏅';GLYPHS['oyun-aylik']='📅';GLYPHS['oyun-ilkokul']='📋';GLYPHS['oyun-ortaokul']='📋';
GLYPHS['idareci-pano']='🖥️';
GLYPHS['brifing']='📘';GLYPHS['teftis']='✅';GLYPHS['sosyal-etkinlik']='🎭';GLYPHS['etkinlik-izni']='✍️';GLYPHS['isg']='🦺';
GLYPHS['acil-plan']='🚨';
GLYPHS['tymm-olcek']='📏';
GLYPHS['ogretmen-dosyasi']='📁';
/* Üç boyutlu simgeler (assets/tema/simge/<kod>.webp): sayfa ve menü kimliğine göre; yeni görünümlü temalar kullanır, Klasik tema çizgi simgede kalır. */
const SIMGE_SAYFA={'etkinlik-izni':'270d','classes':'1f6aa','students':'1f9d2','student-attendance':'2705','student-list':'1f4cb','class-seats':'1f4ba','school-age-calculator':'1f382','parentmeeting':'1f4ac','veli-toplantisi':'1f46a','diploma-request':'1f393','diploma-response':'1f4dc','sinif-rehberlik':'1f9ed','form-rehberlik':'1f4cb','bep-hazirla':'1f9e9','mal-bildirim':'1f3e0','tahta':'1f5a5','written':'270f','yazili-teslim':'1f4e6','trial':'23f1','results':'1f3c5','sinav-analizi':'1f4ca','grades':'1f522','homework':'1f4d3','rubric':'1f64b','project':'1f4d0','tymm-olcek':'1f4cf','ortak-gorevler':'1f575','ortak-tutanak':'1f5c3','plans':'1f4c5','form-maarif':'1f331','form-bep':'1f4e5','schedule':'1f5d3','duty':'1f6e1','meeting-schedule':'1f9d1-200d-1f91d-200d-1f9d1','calendar':'1f4c6','acad-calendar':'1f4c6','notes':'1f5d2','ogretmen-dosyasi':'1f4c2','form-sok':'1f91d','form-zumre':'1f4da','tutanak':'1f4dd','dilekce-olustur':'1f4c4','ders-kesim':'1f4d1','form-diger':'1f4ce','gezi':'1f5fa','sosyal-etkinlik':'1f3ad','form-kulup':'2b50','form-belirli':'1f389','dilimiz':'1f4d6','oyun-nedir':'1fa81','oyun-aylik':'1f3b2','oyun-ilkokul':'1f9f8','oyun-ortaokul':'1f3c0','kudus-benim':'1f54c','transport':'1f68c','bus-seats':'1f68d','food':'1f372','food-audit':'1f37d','messages':'1f4ac','news':'1f4f0','announcements':'1f4e2','polls':'1f5f3','search':'1f50e','documents':'1f4c1','pdf-images':'1f4f7','pdf-merge':'1f4d1','checklists':'2611','folder-spine':'1f5c2','idareci-pano':'1f4fa','teachers':'1f469-200d-1f3eb','staff':'1f9d1-200d-1f4bc','isg':'1f9ba','teftis':'1f50d','brifing':'1f4d8','acil-plan':'1f6a8','reports':'1f4c8','committees':'1f3db','monthflow':'1f504','tasks':'1f501','kat-plani':'1f3e2','map':'1f30d','staff-leaves':'1f3d6','puantaj':'1f558','dilekce-izin':'1f58a','attendance':'1f4c5','payroll':'1f4b5','ek-ders':'1f9fe','teacher-list-builder':'1f4c7','evrak':'1f4e8','evrak-teslim':'270d','evrak-teblig-donem1':'1f4ee','evrak-teblig-sonu':'1f4ec','teblig':'1f4cc','ortak-teblig':'1f4e3','settings':'2699','school-info':'1f3eb','holiday':'1f31e','guide':'1f4a1','about':'2139'};
const SIMGE_MENU={'ogrenci':'1f392','rehberlik':'1f9ed','sinav':'1f4af','program':'1f5d3','evrak':'1f4dd','etkinlik':'1f3ad','hizmet':'1f68c','iletisim':'1f4ac','belge':'1f9f0','okul':'1f3eb','personel':'1f4bc','resmi':'1f4ec','ayar':'2699'};
const simgeYolu=k=>k?`assets/tema/simge/${k}.webp?v=2`:'';
/* Seçilen simgeler: anahtar 's:<sayfa>' ya da 'm:<menü>'. Sıra: kişinin kendi seçimi, okulun seçimi (AppConfig.simgeler, yönetici), yerleşik simge. */
const SIMGE_KOD=/^[0-9a-f]{2,6}(-[0-9a-f]{2,6}){0,6}$/;
const temizSimge=o=>Object.fromEntries(Object.entries(o&&typeof o==='object'&&!Array.isArray(o)?o:{}).filter(([k,v])=>/^[sm]:[a-z0-9_-]{1,40}$/.test(k)&&typeof v==='string'&&SIMGE_KOD.test(v)).slice(0,400));
const simgeAnahtari=()=>`ka-simgeler:${user().uid||'-'}`;
let simgeOnbellek={};
function kendiSimge(){
  const k=simgeAnahtari();if(simgeOnbellek.k===k)return simgeOnbellek.v;
  let o={};try{o=JSON.parse(store.get(k)||'{}')||{}}catch(_){}
  simgeOnbellek={k,v:{t:Number(o.t)||0,s:temizSimge(o.s)}};return simgeOnbellek.v;
}
const yerlesikSimge=a=>a.startsWith('m:')?SIMGE_MENU[a.slice(2)]||'1f5c2':SIMGE_SAYFA[a.slice(2)]||'';
const simgeKod=a=>kendiSimge().s[a]||global.AppConfig?.simgeler?.()?.[a]||yerlesikSimge(a);
const simge=id=>simgeYolu(simgeKod(`s:${id}`));
const menuSimge=id=>simgeYolu(simgeKod(`m:${id}`));
/* kod boşsa seçim kalkar. herkes: yönetici okulun simgesini değiştirir (kendi seçimi de kalkar ki aynısını görsün). */
async function simgeSec(anahtar,kod,{herkes=false}={}){
  const uygula=o=>{const y={...o};if(kod)y[anahtar]=kod;else delete y[anahtar];return temizSimge(y)};
  if(herkes){if(!canPublishDefault())throw new Error('yetkisiz');await global.AppConfig.save({simgeler:uygula(global.AppConfig.simgeler())})}
  const kendi=kendiSimge().s,s=herkes?(({[anahtar]:_,...k})=>k)(kendi):uygula(kendi);
  if(!herkes||anahtar in kendi)kendiSimgeYaz({t:Date.now(),s});
  emitLayoutChanged(role());
}
function kendiSimgeYaz(v,uzak=true){store.set(simgeAnahtari(),JSON.stringify(v));simgeOnbellek={};if(uzak)global.KaPrefs?.remoteSet?.({simgeler:JSON.stringify(v.s),simgelerT:v.t})}
/* Gerçekçi simge + çizgi simge birlikte yazılır; hangisinin görüneceğini tema belirler (css: .ka-gercek) */
const gercek=(yol,cizgi,px=30)=>`${yol?`<img class="ka-gercek" src="${yol}" alt="" width="${px}" height="${px}" loading="lazy">`:''}${cizgi}`;
/* Fotoğrafı olmayan öğrencinin resmi: beş farklı görünümden biri, öğrenciye göre hep aynı */
const ogrenciResmi=id=>'r'+([...String(id||'')].reduce((n,c)=>(n*31+c.charCodeAt(0))>>>0,7)%5+1);
const glyphOf=id=>GLYPHS[id]||'📌';
function glyph(g,cls=''){return `<span class="ka-glyph${cls?' '+cls:''}" data-ka-glyph="${String(g).replace(/"/g,'&quot;')}" aria-hidden="true">${g}</span>`}
/* Bilinen emojiye CSS bir çizgi simge (--ic) verir; maskelenebilenler .has-ic alır, bilinmeyenler emoji kalır. */
function markGlyphs(root=document){
  root.querySelectorAll?.('.ka-glyph[data-ka-glyph]').forEach(el=>{let known=false;try{known=getComputedStyle(el).getPropertyValue('--ic').trim().length>0}catch(_){}el.classList.toggle('has-ic',known)});
}

/* ── rol ── */
const VIEW_KEY='ka-nav-view';
const viewKey=()=>`${VIEW_KEY}:${user().uid||'-'}`;
function linkedTeacher(){
  const u=user(),id=u.bagliOgretmenId||u.ogretmenId||'';
  return id?arr('ogretmenler').find(x=>String(x.id)===String(id))||null:null;
}
function titleText(){return fold(linkedTeacher()?.unvan||user().unvan||'')}
function canManage(){
  const P=global.PermissionService;
  return user().admin===true||P?.isManager?.()===true||P?.grantsModule?.('management','read')===true;
}
function derivedRole(){
  const title=titleText();
  if(title)return /mudur|idari/.test(title)?'idareci':'ogretmen';
  return user().admin===true||global.PermissionService?.isManager?.()===true?'idareci':'ogretmen';
}
function allowedRole(r){return r==='ogretmen'||(r==='idareci'&&(derivedRole()==='idareci'||canManage()))}
function role(){
  const d=derivedRole(),p=store.get(viewKey());
  return (p==='ogretmen'||p==='idareci')&&p!==d&&allowedRole(p)?p:d;
}
function canSwitch(){return role()==='idareci'||allowedRole('idareci')}
function otherRole(){return role()==='idareci'?'ogretmen':'idareci'}
function setRole(next){
  if(next!=='ogretmen'&&next!=='idareci')return false;
  if(!allowedRole(next))return false;
  if(next===derivedRole())store.del(viewKey());else store.set(viewKey(),next);
  try{global.dispatchEvent(new CustomEvent('koruk:nav-role-changed',{detail:{role:next}}))}catch(_){}
  return true;
}
const roleLabel=r=>r==='idareci'?'İdareci':'Öğretmen';

/* ── sayfa kapıları ── */
/* Öğretmen hesabına (PermissionService.isTeacherAccount) kapalı sayfalar; rol arayüzünden bağımsızdır. */
const TEACHER_HIDDEN=new Set(['idareci-pano:','brifing:','teftis:','sosyal-etkinlik:','isg:','committees:home','documents:evrak','management:staff','management:evrak-teslim','management:evrak-teblig-donem1','management:evrak-teblig-sonu','management:tasks','management:diploma-request','management:diploma-response','tools:form-kulup-kayit','tools:form-zumre','tools:form-sok','tools:form-bep','tools:form-rehberlik','tools:form-maarif','tools:form-diger','kat-plani:','transport:services','transport:','food:audit','ortak-sinav:teblig','ortak-sinav:gorevler','ortak-sinav:tutanak']);
const isTeacherUser=()=>global.PermissionService?.isTeacherAccount?.()===true;
const pageAllowed=(name,page='')=>!isTeacherUser()||!TEACHER_HIDDEN.has(`${name}:${page||''}`);
function moduleAllowed(name){
  const meta=global.AppConfig?.module?.(name);
  return meta?.visible!==false&&global.PermissionService?.moduleLevel?.(name)!=='hidden';
}
const canOpen=(name,page='')=>moduleAllowed(name)&&pageAllowed(name,page)&&global.RolePermissionBridge?.allowedRoute?.(name,page||'')!==false;
const adminOrManager=()=>user().admin===true||global.PermissionService?.isManager?.()===true;

/* ── sayfa kataloğu: menüye göre gruplu; bir sayfanın menüsü, satırının yazıldığı yerdir ──
 * Menü:  [id, ad, simge, ton, [sayfa satırları]]
 * Satır: [id, ad, simge, alt yazı, rota, sayfa, ek?]   ek: {need: () => bool, y: true}
 *   y = yalnız İdareci arayüzünde varsayılan menüde çıkar (öğretmen arayüzünde çıkmaz); need = ek koşul.
 * Yeni sayfa eklemek = doğru menünün altına bir satır yazmak; ayrı bir varsayılan menü listesi yoktur.
 * Hangi menü? Sayfa neyle uğraşıyor:
 *   öğrenci → Öğrenciler · sınav, not, ölçek → Sınav ve Not · plan ve teslim takibi → Planlar · zaman ve çizelge → Program ve Takvim
 *   resmî yazı, tutanak → Tutanak ve Evrak · personel hakları → Personel İşleri · gezi, kulüp, anma → Etkinlik ve Gezi
 *   servis, yemek → Servis ve Yemek · duyuru, mesaj → İletişim · dosya ve PDF aracı → Belgeler ve PDF
 *   okul çapında proje ve kampanya (Maarif'in Kalbinde Oyun…) → Projeler
 *   okulun kendisi, kadro, kurul → Okul · hesap ve yardım → Ayarlar ve Yardım
 * Sayfa rengi menüsünün rengidir. */
const KATALOG=[
 ['ogrenci','Öğrenci ve Veli','users','blue',[
  ['classes','Sınıflar','school','Sınıflar ve sınıf öğretmenleri','people','classes'],
  ['students','Öğrenciler','users','Öğrenci listesi ve bilgileri','people','students'],
  ['student-attendance','Öğrenci Yoklama','clip','Sınıf yoklamasını al ve kaydet','tools','student-attendance'],
  ['student-list','Öğrenci Listesi','doc','Sınıf ve öğrenci listesi hazırla','tools','student-list'],
  ['class-seats','Sınıf Oturma Planı','school','Sınıf oturma planını hazırla ve yazdır','transport','classSeats'],
  ['school-age-calculator','İlkokula Başlama Yaşı','calendar','Kayıt yaşı durumunu hesapla','documents','school-age-calculator'],
  ['parentmeeting','Veli Görüşme Formu','users','Veli görüşmesini kaydet ve yazdır','parentmeeting'],
  ['veli-toplantisi','Veli Toplantısı','users','Dilekçe, tutanak, imza sirküsü ve davet pusulası','veli-toplantisi'],
  ['diploma-request','Diploma Kayıt Talep Dilekçesi','doc','Diploma kayıt talebi','management','diploma-request',{y:1}],
  ['diploma-response','Diploma Okul Dilekçesi','school','Okuldan diploma cevabı','management','diploma-response',{y:1}]
 ]],
 ['rehberlik','Rehberlik ve BEP','shield','rose',[
  ['sinif-rehberlik','Sınıf Rehberlik','users','Yıllık plan, aylık ve yıl sonu raporları, risk haritası, kazanımlar','sinif-rehberlik'],
  ['form-rehberlik','Rehberlik Raporları','shield','Rehberlik çalışma raporları','tools','form-rehberlik'],
  ['bep-hazirla','BEP Dosyası','pen','Öğrenci BEP dosyası hazırla ve yazdır','bep-hazirla']
 ]],
 ['sinav','Sınav ve Değerlendirme','clip','violet',[
  ['written','Yazılı Sınavlar','edit','Yazılı sınav planı ve tutanağı','academic','written'],
  ['yazili-teslim','Yazılı Kâğıdı Teslim Tutanağı','doc','Yazılı sınav kâğıtlarını teslim tutanağı','yazili-teslim'],
  ['trial','Deneme Sınavları','clip','Deneme sınavı ve süre sayacı','academic','trial'],
  ['results','Sınav Sonuçları','chart','Deneme ve test sonuç listeleri, sıralamalar','academic','results'],
  ['sinav-analizi','Sınav Analizi','chart','Soru ve kazanım analizi: genel, dil, Türkçe, dinleme-konuşma','sinav-analizi'],
  ['grades','Not Çizelgesi','chart','Dönem not çizelgesi','tools','grades'],
  ['homework','Ödev Takip Çizelgesi','check','Ödev teslim takibi','tools','homework'],
  ['rubric','Katılım Puanı Dağıtımı','ruler','Ders etkinliği katılım puanı','tools','rubric'],
  ['project','Proje Değerlendirme Ölçeği','ruler','Proje puanlama ölçeği','tools','project'],
  ['tymm-olcek','TYMM Ölçekleri','ruler','Dönem gözlem formları ve ders kitabı etkinlik ölçekleri','tymm-olcek'],
  ['ortak-gorevler','Ortak Sınav Gözetmen Görevleri','check','Gözetmenin iş ve işlemleri, sınav kuralları','ortak-sinav','gorevler',{y:1}],
  ['ortak-tutanak','Ortak Sınav Evrakı Teslim Tutanağı','doc','Ortak sınav evrakı alma ve teslim tutanağı','ortak-sinav','tutanak',{y:1}]
 ]],
 ['program','Plan ve Program','calendar','green',[
  ['plans','Yıllık Plan','calendar','Yıllık planlar ve haftalık kazanımlar','academic','plans'],
  ['form-maarif','Maarif Model Raporları','award','Maarif Model aylık raporları','tools','form-maarif'],
  ['form-bep','Plan Teslim Takibi','doc','Öğretmenlerin yıllık plan ve BEP teslim takibi','tools','form-bep'],
  ['schedule','Ders Programı','calendar','Okulun ders programı','academic','schedule'],
  ['duty','Nöbet Programı','shield','Nöbet çizelgesi','management','duty'],
  ['meeting-schedule','Toplantı Çizelgesi','users','Toplantı ve kurul çizelgesi','management','meeting-schedule'],
  ['calendar','Takvim','calendar','Takvim ve hatırlatıcılar','communication','calendar'],
  ['acad-calendar','Akademik Takvim','calendar','Eğitim öğretim yılı takvimi','academic','calendar'],
  ['notes','Notlarım','note','Kişisel notlar','communication','notes']
 ]],
 ['evrak','Toplantı ve Evrak','pen','orange',[
  ['ogretmen-dosyasi','Öğretmen Dosyası','folder','Evrak listesi, hazır formlar ve teslim takibi','ogretmen-dosyasi'],
  ['form-sok','Şube Öğretmenler Kurulu','users','ŞÖK toplantı evrakı','tools','form-sok'],
  ['form-zumre','Zümre Toplantısı','book','Zümre toplantı tutanağı','tools','form-zumre'],
  ['tutanak','Tutanak','pen','Toplantı ve olay tutanakları','tutanak'],
  ['dilekce-olustur','Dilekçe','doc','Hazır dilekçe örnekleri','dilekcehazirla'],
  ['mal-bildirim','Mal Bildirim Formu','wallet','Kimlik bilgileri dolu, önlü arkalı tek kâğıt','mal-bildirim'],
  ['ders-kesim','Ders Kesim Raporu','doc','Dönem ve yıl sonu ders kesim durumu raporu','ders-kesim'],
  ['form-diger','Diğer Evraklar','folder','Diğer okul evrakları','tools','form-diger']
 ]],
 ['etkinlik','Etkinlik ve Projeler','star','amber',[
  ['gezi','Gezi Planı','bus','Gezi planı ve izin belgeleri','gezi'],
  ['sosyal-etkinlik','Sosyal Etkinlik','star','Sosyal Etkinlikler Kurulu, yıllık plan, toplum hizmeti ve olur yazıları','sosyal-etkinlik','',{y:1,need:adminOrManager}],
  ['etkinlik-izni','Etkinlik Dilekçesi ve Oluru','pen','Kulüp ve sınıf etkinliği dilekçesi, olur yazısı ve öğrenci listesi','etkinlik-izni'],
  ['form-kulup','Sosyal Kulüpler','star','Kulüp evrakları: tüzük, planlar, tutanak, üye listesi, raporlar','tools','form-kulup'],
  ['form-belirli','Belirli Gün ve Haftalar','calendar','Belirli gün ve hafta etkinlikleri','tools','form-belirli'],
  ['dilimiz','Dilimizin Zenginlikleri','book','Atasözü ve deyim çalışması','documents','dilimiz'],
  ['oyun-nedir',"Maarif'in Kalbinde Oyun",'award','Oyun yaklaşımı, okulda uygulama ve güvenlik','maarif-oyun','nedir'],
  ['oyun-aylik','Ayın Oyunları (20 Oyun)','calendar','Ayın geleneksel oyunları ve nasıl oynanır','maarif-oyun','oyunlar'],
  ['oyun-ilkokul','Oyun İlkokul Yıllık Planı','doc','1–4. sınıf haftalık oyun planı (Word)','maarif-oyun','ilkokul'],
  ['oyun-ortaokul','Oyun Ortaokul Yıllık Planı','doc','5–8. sınıf aylık tema ve oyun planı (Word)','maarif-oyun','ortaokul'],
  ['kudus-benim','Kudüs Ben’im Projesi','moon','Ekip, yıllık plan, etkinlik havuzu, EK-1 · EK-2 formları (Word / PDF)','kudus-benim','nedir']
 ]],
 ['hizmet','Servis ve Yemek','bus','cyan',[
  ['transport','Servisler','bus','Servisler ve güzergâhlar','transport','services',{y:1}],
  ['bus-seats','Servis Oturma Planı','bus','Servis oturma planı','transport','busSeats'],
  ['food','Yemek Menüsü','food','Günlük, haftalık, aylık menü','food','daily'],
  ['food-audit','Aylık Yemek Denetim Formu','food','Aylık denetim çizelgesi','food','audit',{y:1}]
 ]],
 ['iletisim','İletişim','message','blue',[
  ['messages','Mesajlaşma','message','Kişi ve grup mesajları','communication','messages'],
  ['news','Haberler','mega','Okul haberleri','communication','news'],
  ['announcements','Duyurular','mega','Duyurular ve okundu bilgisi','communication','announcements'],
  ['polls','Anketler','chart','Anket ve oylamalar','communication','polls']
 ]],
 ['belge','Araçlar','grid','slate',[
  ['tahta','Tahtaya Gönder','sparkle','Telefondan akıllı tahtaya fotoğraf, PDF ve bağlantı','tahta'],
  ['search','Arama','search','Sayfa, öğretmen, öğrenci, servis ve notlarda ara','dashboard','search'],
  ['documents','Dökümanlar','folder','Okul dökümanları','documents'],
  ['pdf-images','Belge Tarayıcı (Resimden PDF)','doc','Kamerayla tara veya fotoğraftan PDF yap','documents','pdf-images'],
  ['pdf-merge','PDF Araçları','doc','PDF aç, düzenle, imzala, birleştir, böl','documents','pdf-merge'],
  ['checklists','Kontrol Listeleri','check','Kontrol listeleri ve tamamlama','tools','checklists'],
  ['folder-spine','Klasör Sırtlığı','folder','Sırtlık tasarla, seri üret, yazdır','documents','folder-spine',{y:1,need:adminOrManager}]
 ]],
 ['okul','Okul','school','indigo',[
  ['idareci-pano','Pano','chart','Okulun anlık durumu: nöbet, izin, sınıflar, takvim','idareci-pano','',{y:1}],
  ['teachers','Öğretmenler','users','Öğretmen kadrosu','people','teachers'],
  ['staff','Personeller','briefcase','Personel kadrosu','management','staff',{y:1}],
  ['isg','İSG Dosyası','shield','İş sağlığı ve güvenliği: görevlendirmeler, risk değerlendirmesi, iş kazası, talimatlar ve bakım takibi','isg','',{y:1,need:adminOrManager}],
  ['teftis','Teftişe Hazırlık','check','İlkokul ve ortaokul denetim listesi, Denetim Kitabı ve klasör sırtlığı','teftis','',{y:1,need:adminOrManager}],
  ['brifing','Brifing Dosyası','doc','Okulun brifing dosyası: sayılar kayıtlardan dolar, PDF ve Word çıktısı','brifing','',{y:1,need:adminOrManager}],
  ['acil-plan','Acil Durum Eylem Planı','shield','Ekipler, telefonlar, talimatlar ve krokiler; PDF ve Word çıktısı','acil-plan'],
  ['reports','Okul Raporları','chart','Okul raporları ve listeler','reports','home',{y:1}],
  ['committees','Kurul ve Komisyonlar','shield','Kurul ve komisyon görevleri','committees','home',{y:1}],
  ['monthflow','Aylık Yönetim Akışı','calendar','Ay ay yönetim iş akışı','monthflow','',{y:1}],
  ['tasks','Periyodik İşler','clock','Her ay tekrarlayan işler ve görevler','management','tasks',{y:1}],
  ['kat-plani','Kat Planı','map','Acil durum kaçış ve yangın tahliye planı','kat-plani','',{y:1,need:adminOrManager}],
  ['map','Harita','map','Okul ve servis haritası','tools','map']
 ]],
 ['personel','Personel İşleri','briefcase','indigo',[
  ['staff-leaves','İzin İşlemleri','calendar','İzin kayıtları ve talepleri','management','staff-leaves',{y:1}],
  ['puantaj','Puantaj & İmza Sirküsü','clock','Aylık puantaj ve imza','management','puantaj',{y:1}],
  ['dilekce-izin','İzin Dilekçeleri','doc','Öğretmen ve personel için izin dilekçesi','management','dilekce',{y:1}],
  ['attendance','Personel Devamsızlık Çizelgesi','calendar','Personel devamsızlık çizelgesi','tools','attendance',{y:1}],
  ['payroll','Maaş Değişikliği','wallet','Maaş değişikliği bildirimi','payroll','',{y:1}],
  ['ek-ders','Ek Ders İşlemleri','wallet','Ek ders ücret onay belgeleri, ek ders ve maaş Excel dosyaları','ek-ders','',{y:1}],
  ['teacher-list-builder','Öğretmen Listesi','doc','Öğretmen listesi hazırla','management','teacher-list-builder',{y:1}]
 ]],
 ['resmi','Resmî Yazı ve Tebliğ','inbox','orange',[
  ['evrak','Evrak Takibi','inbox','Gelen ve giden evrak','documents','evrak',{y:1}],
  ['evrak-teslim','Evrak Teslim İmza Çizelgesi','check','Öğretmenden istenecek evraklar ve imza çizelgesi','management','evrak-teslim',{y:1}],
  ['evrak-teblig-donem1','Dönem Sonu Evrak Teslimi Tebliği','doc','Dönem sonu evrak teslimi tebliği','management','evrak-teblig-donem1',{y:1}],
  ['evrak-teblig-sonu','Sene Sonu Evrak Teslimi Tebliği','doc','Sene sonu evrak teslimi tebliği','management','evrak-teblig-sonu',{y:1}],
  ['teblig','Tebliğ-Tebellüğ İmza Sirküsü','pen','Tebliğ ve tebellüğ imzaları','documents','teblig',{y:1}],
  ['ortak-teblig','Ortak Sınav Görevlendirme Tebliği','pen','Ortak yazılı sınav gözetmen görevlendirme tebliği','ortak-sinav','teblig',{y:1}]
 ]],
 ['ayar','Ayarlar ve Yardım','sliders','slate',[
  ['settings','Ayarlar','sliders','Okul, kullanıcılar, hesap','settings'],
  ['school-info','Okul Bilgileri ve Kurulum','school','Okul adı, kademeler, tatiller','settings','school',{y:1}],
  ['holiday','Tatil Modu','calendar','Planlı tatiller ve otomatik tarih aralıkları','settings','holiday',{y:1}],
  ['guide','Kullanım Kılavuzu','book','Adım adım kullanım','dashboard','guide'],
  ['about','Uygulama Hakkında','sparkle','Sürüm ve bilgiler','dashboard','about']
 ]]
];
const TOOLS={},MENU_TREE=[];
for(const [mid,mad,micon,mtone,rows] of KATALOG){
  MENU_TREE.push({id:mid,ad:mad,icon:micon,tone:mtone});
  for(const [id,label,ic,sub,route,page='',ek={}] of rows){
    if(TOOLS[id])throw new Error(`AppNav katalogu: "${id}" iki kez yazılmış.`);
    TOOLS[id]={id,label,icon:ic,glyph:glyphOf(id),tone:mtone,sub,route,page,need:ek.need,y:!!ek.y,kat:mid};
  }
}

/* ── menü düzeni ──
 * Varsayılan düzen KATALOG'dan üretilir (buildDefault): menü sırası rol başınadır, sayfalar katalogdaki menülerinde durur.
 * Alt menü (5 yuva), menüler ve sık kullanılanlar kullanıcıya aittir: kullanıcı değiştirince kendi kopyası bu cihazda saklanır ve
 * hesabına eşitlenir (oy_kullaniciTercihleri). Kayıt `v` (düzen sürümü) ve `gorulen` (kullanıcının bildiği sayfalar) taşır:
 *   • v eski/eksik → menüler ve alt çubuk yeni varsayılana döner, sık kullandıklar korunur (bir kerelik sıfırlama);
 *   • katalogdaki yeni sayfa `gorulen`'de yoksa kullanıcının kendi menüsüne otomatik eklenir (o menü yoksa sayfa menüsüz kalır, Menü ekranında A'dan Z'ye listelenir).
 * Her sayfa tek bir sayfadır; çok sayfalı ya da sekmeli sayfa yoktur, her sayfa istenen menüye ve alt menüye ayrı eklenir. */
const MENU_ICONS=['grid','folder','doc','pen','users','school','calendar','clip','chart','shield','bus','food','star','award','book','inbox','wallet','briefcase','message','mega','clock','map','sliders'];
const MENU_TONES=['blue','violet','green','orange','rose','cyan','amber','indigo','slate'];
const BAR_SLOTS=5,MENU_MAX=24,MENU_ITEMS_MAX=60,MENU_NAME_MAX=32;
const LAYOUT_SURUM=3;  /* 3: menüler 13 kategoride yeniden düzenlendi (2026-12) */
const BAR_FIXED=['home','program','tools','me'];                  /* yerleşik sayfalar; geri kalan yuvalar menü ya da tek sayfadır */
/* Rolün menü sırası: her biri KATALOG'daki tüm menülerin bir sıralamasıdır; rolde sayfası olmayan menü gizlenir. */
const MENU_SIRA={
  ogretmen:['ogrenci','rehberlik','sinav','program','evrak','etkinlik','hizmet','iletisim','belge','personel','okul','resmi','ayar'],
  idareci:['okul','personel','resmi','ogrenci','rehberlik','sinav','program','evrak','etkinlik','hizmet','iletisim','belge','ayar']
};
const BAR_VARSAYILAN={ogretmen:['home','program','tools','menu:iletisim','me'],idareci:['home','menu:okul','tools','tool:idareci-pano','me']};
const FAV_VARSAYILAN={ogretmen:['student-attendance','written','tutanak','plans'],idareci:[]};
const inScope=(t,r)=>r==='idareci'||!t.y;
const scopeIds=r=>Object.values(TOOLS).filter(t=>inScope(t,r)).map(t=>t.id);
function buildDefault(r){
  const menus=MENU_SIRA[r].map(mid=>{
    const m=MENU_TREE.find(x=>x.id===mid);
    return{id:m.id,ad:m.ad,icon:m.icon,tone:m.tone,ids:Object.values(TOOLS).filter(t=>t.kat===mid&&inScope(t,r)).map(t=>t.id)};
  }).filter(m=>m.ids.length);
  return{bar:[...BAR_VARSAYILAN[r]],menus,fav:[...FAV_VARSAYILAN[r]]};
}
const DEFAULT_LAYOUT={ogretmen:buildDefault('ogretmen'),idareci:buildDefault('idareci')};
/* Eski sürümde çok sayfalı araç olan kimlikler: yalnız eski sık kullanılan kayıtlarını ilk sayfaya taşımak için. */
const LEGACY_IDS={'aylik-yonetim':'monthflow','evrak-belge':'tutanak','ogretmenden-istenecekler':'evrak-teslim','personel-isleri':'staff-leaves','diploma-isleri':'diploma-request','dokumanlar':'documents','sinav-isleri':'written'};
/* Arama eş anlamlıları: ad ve alt yazıda geçmeyen ama insanların yazdığı sözcükler (eski sayfa adları dahil). */
const KEYWORDS={
  'student-attendance':'yoklama devamsızlık yok yazma','students':'öğrenci liste kayıt','student-list':'öğrenci sınıf listesi çizelge oluşturucu','classes':'şube sınıf rehber',
  'written':'yazılı sınav ölçme','trial':'deneme sınav sayaç','results':'sonuç sıralama deneme ve test sonuçları','grades':'not karne puan','homework':'ödev takip çizelgesi','rubric':'puan katılım rubrik ders etkinliği dağıtımı','project':'proje performans ölçek',
  'plans':'yıllık plan ünite kazanım word','form-maarif':'maarif model rapor','form-bep':'bep plan takip teslim çizelge yıllık plan yıllık ve bep plan takibi','idareci-pano':'idareci pano dijital panosu müdür nöbet izin gelmeyen şu an sınıf tv ekran terfi','bep-hazirla':'bep hazırla bireyselleştirilmiş eğitim programı özel eğitim kaynaştırma rapor öğrenci','tymm-olcek':'etkinlik ölçeği kontrol listesi puanlama anahtarı ilkokul tymm ölçek gözlem formu ilkokul süreç değerlendirme maarif model puan karne e-okul 1 2 3 4 sınıf',
  'ogretmen-dosyasi':'öğretmen dosyası kapak evrak form kontrol listesi teslim dosya hazırlık',
  'kudus-benim':'kudüs kudus benim ben’im projesi mescid-i aksa din öğretimi genel müdürlüğü proje ekibi yıllık plan etkinlik havuzu ek-1 ek-2 çalışma kâğıdı ilkokul ortaokul','oyun-nedir':'maarif kalbinde oyun nedir proje geleneksel çocuk oyunları','oyun-aylik':'ayın oyunları 20 oyun geleneksel çocuk oyunları nasıl oynanır tekerleme sayışmaca maarif kalbinde oyun','oyun-ilkokul':'maarif kalbinde oyun ilkokul yıllık çalışma planı word haftalık oyun','oyun-ortaokul':'maarif kalbinde oyun ortaokul yıllık tema ve oyun planı word',
  'tahta':'akıllı tahta etkileşimli tahta gönder yansıt kumanda sunum slayt','mal-bildirim':'mal bildirimi beyanı mal beyannamesi 3628 taşınmaz taşıt banka altın form','tutanak':'tutanak hazırla toplantı olay','dilekce-olustur':'dilekçe oluştur hazır örnek','form-sok':'şök şube öğretmenler kurulu','form-zumre':'zümre toplantı','form-diger':'evrak form',
  'parentmeeting':'veli görüşme','veli-toplantisi':'veli toplantı tutanak imza sirküsü dilekçe davet pusulası','sinav-analizi':'sınav analizi yazılı soru kazanım puan başarı ortalama rapor türkçe 70 ingilizce arapça almanca dil dinleme konuşma','yazili-teslim':'yazılı kağıdı kâğıdı teslim tutanağı sınav top','ortak-teblig':'ortak sınav görevlendirme tebliği gözetmen öğretmen ülke geneli ortak yazılı','ortak-gorevler':'gözetmen öğretmen görevleri iş ve işlemler sınavda uyulması gereken kurallar ortak yazılı','ortak-tutanak':'ortak sınav evrakı teslim tutanağı soru kitapçığı gözetmen koordinatör','ders-kesim':'ders kesim raporu müfredat tamamlandı dönem sonu yıl sonu ders kesimi','sinif-rehberlik':'sınıf rehberlik yıllık plan aylık rapor dönem sonu yıl sonu kazanım risk haritası sınıf risk','form-rehberlik':'rehberlik çalışma','gezi':'gezi izin belge','form-kulup':'kulüp sosyal etkinlik','form-belirli':'belirli gün hafta anma','dilimiz':'atasözü deyim türkçe',
  'documents':'döküman dosya arşiv','pdf-images':'resim pdf foto tara tarayıcı kamera scanner camscanner belge','pdf-merge':'pdf birleştir böl düzenle düzenleyici görüntüle yazı ekle imza mühür karart sayfa sil döndür','checklists':'kontrol liste','search':'arama ara bul öğrenci öğretmen telefon kişi','school-age-calculator':'kayıt yaş ilkokul başlama','folder-spine':'klasör sırtlık sırtlığı oluşturucu dosya etiket serbest tasarım şablon','kat-plani':'kat planı kroki acil durum kaçış yangın tahliye planı söndürücü',
  'staff-leaves':'izin rapor mazeret','puantaj':'puantaj imza sirküsü çizelge','dilekce-izin':'izin dilekçe dilekçe ve izinler','payroll':'maaş ek ders bordro','ek-ders':'ek ders ücret onay yazısı onay çizelgesi excel xlsx ilkokul ortaokul maaş bordro yatay a4 pdf','diploma-request':'diploma kayıt talep','diploma-response':'diploma okul cevap',
  'teblig':'tebliğ tebellüğ tebliğ-tebellüğ imza','attendance':'devamsızlık personel çizelge','evrak':'evrak gelen giden takip','evrak-teslim':'evrak teslim imza öğretmenden istenecek teslim imza çizelgesi','evrak-teblig-donem1':'tebliğ yazı dönem sonu','evrak-teblig-sonu':'tebliğ yazı sene sonu',
  'tasks':'aylık iş işler görev periyodik','monthflow':'aylık yönetim akış iş takvim','reports':'rapor liste','food-audit':'yemek denetim','teacher-list-builder':'öğretmen liste oluşturucu',
  'acil-plan':'acil durum eylem planı afet deprem yangın sel tahliye tatbikat ekip söndürme kurtarma koruma ilk yardım toplanma telefon isg pdf word',
  'etkinlik-izni':'sosyal etkinlik dilekçesi etkinlik izni olur onay kulüp etkinliği sınıf etkinliği katılacak öğrenci listesi e-okul onay sayısı',
  'sosyal-etkinlik':'sosyal etkinlik kurulu yıllık çalışma planı toplum hizmeti olur onay yazısı tutanak e-okul',
  'isg':'isg iş sağlığı güvenliği risk değerlendirme iş kazası ramak kala kkd zimmet talimat afiş çalışan temsilcisi işveren vekili bakım tatbikat',
  'teftis':'teftiş teftişe hazırlık denetim kitabı müfettiş kontrol listesi klasör dosya sırtlığı',
  'brifing':'brifing dosyası okul bilgi formu istatistik öğrenci öğretmen sayısı taşımalı mevcut okul tanıtım pdf word',
  'school-info':'okul bilgi kurulum ayar müdür','holiday':'tatil günleri','acad-calendar':'akademik takvim eğitim öğretim yılı','teachers':'öğretmen kadro','staff':'personel kadro','schedule':'ders programı','duty':'nöbet','meeting-schedule':'toplantı kurul çizelge',
  'committees':'kurul komisyon','transport':'servis taşıma işlemleri güzergah','bus-seats':'servis oturma','class-seats':'sınıf oturma sıra yerleşim','map':'harita','food':'yemek menü','messages':'mesaj yazışma','news':'haber','announcements':'duyuru','polls':'anket oy','calendar':'takvim hatırlatıcı','notes':'not','settings':'ayar kullanıcı hesap','guide':'yardım kılavuz kullanım kılavuzu','about':'sürüm uygulama hakkında'
};
const clone=v=>JSON.parse(JSON.stringify(v));
const deviceKey=r=>`ka-nav-layout:${user().uid||'-'}:${r}`;
const legacyFavKey=r=>`ka-nav-fav:${user().uid||'-'}:${r}`;
let overrideCache={};
const cacheKey=r=>`${user().uid||'-'}:${r}`;
function readOverride(r){
  const k=cacheKey(r);
  if(k in overrideCache)return overrideCache[k];
  let v=null;
  try{const raw=store.get(deviceKey(r));if(raw){const o=JSON.parse(raw);if(o&&typeof o==='object'&&!Array.isArray(o))v=o}}catch(_){}
  return overrideCache[k]=v;
}
function cleanIds(list){
  const seen=new Set();
  return (Array.isArray(list)?list:[]).map(x=>LEGACY_IDS[x]||x).filter(id=>typeof id==='string'&&TOOLS[id]&&!seen.has(id)&&seen.add(id)).slice(0,MENU_ITEMS_MAX);
}
/* Bir sayfa tek menüde durur: aynı sayfa birden çok menüde kayıtlıysa ilk menüsünde kalır. Hiçbir menüde olmayan sayfa Menü ekranında A'dan Z'ye listelenir. */
function cleanMenus(list){
  const seen=new Set(),used=new Set(),out=[];
  for(const m of Array.isArray(list)?list:[]){
    const id=String(m?.id||'').toLowerCase().replace(/[^a-z0-9_-]/g,'').slice(0,32),ad=String(m?.ad||'').trim().slice(0,MENU_NAME_MAX);
    if(!id||!ad||seen.has(id))continue;
    seen.add(id);
    out.push({id,ad,icon:MENU_ICONS.includes(m.icon)?m.icon:'grid',tone:MENU_TONES.includes(m.tone)?m.tone:'slate',ids:cleanIds(m.ids).filter(x=>!used.has(x)&&used.add(x))});
    if(out.length>=MENU_MAX)break;
  }
  return out;
}
/* Sayfayı bir menüye taşır: başka menülerdeki yerinden çıkar (bir sayfa tek menüde durur). */
function moveTool(menus,id,menuId){
  const m=menus.find(x=>x.id===menuId);
  if(!m||!TOOLS[id])return false;
  menus.forEach(x=>{x.ids=x.ids.filter(y=>y!==id)});
  m.ids.push(id);
  return true;
}
const barKeyValid=(key,menus)=>typeof key==='string'&&(BAR_FIXED.includes(key)||(key.startsWith('menu:')&&menus.some(m=>m.id===key.slice(5)))||(key.startsWith('tool:')&&!!TOOLS[key.slice(5)]));
function cleanBar(list,menus,r,fill=defaultOf(r).bar){
  const seen=new Set(),out=[];
  const add=k=>{if(out.length<BAR_SLOTS&&barKeyValid(k,menus)&&!seen.has(k)){seen.add(k);out.push(k)}};
  (Array.isArray(list)?list:[]).forEach(add);
  fill.forEach(add);
  ['home','tools','me'].forEach(add);
  /* Alt menü her zaman tam beş yuvadır: varsayılanlar yetmezse (ör. varsayılan menü silinmişse) sayfası olan menüler, sonra yerleşik sayfalar, sonra tek sayfalar sırayla boş yuvaları doldurur. */
  menus.filter(m=>m.ids.length).forEach(m=>add(`menu:${m.id}`));
  BAR_FIXED.forEach(add);
  scopeIds(r).forEach(id=>add(`tool:${id}`));
  /* Beş yuvanın hepsi serbesttir; yalnız Menü ya da Ben'den biri kalmalıdır: profil, çıkış ve menü düzeni bu ikisinden açılır. */
  if(!out.includes('tools')&&!out.includes('me'))out[BAR_SLOTS-1]='tools';
  return out;
}
function legacyFav(r){
  try{const raw=store.get(legacyFavKey(r));if(raw!==null){const v=JSON.parse(raw);if(Array.isArray(v))return cleanIds(v)}}catch(_){}
  return null;
}
/* Sayfayı kendi menüsüne yerleştirir. Kendi menüsü kullanıcıda yoksa: menü kullanıcı için yeniyse (known: kullanıcının bildiği
 * sayfalar; menüsündeki hiçbirini görmemiş) menü kullanıcının düzenine eklenir; değilse (menüyü bilerek silmiştir) sayfa menüsüz kalır
 * ve Menü ekranında listelenir. Yerleştirdiyse true. */
function placeInto(menus,id,known=null){
  const t=TOOLS[id];
  if(!t||menus.some(m=>m.ids.includes(id)))return false;
  let m=menus.find(x=>x.id===t.kat);
  if(!m&&known&&menus.length<MENU_MAX&&!Object.values(TOOLS).some(x=>x.kat===t.kat&&known.has(x.id))){
    const k=MENU_TREE.find(x=>x.id===t.kat);
    if(k){m={id:k.id,ad:k.ad,icon:k.icon,tone:k.tone,ids:[]};menus.push(m)}
  }
  if(!m||m.ids.length>=MENU_ITEMS_MAX)return false;
  m.ids.push(id);
  return true;
}
/* Kayıtlı (özelleştirilmiş) düzeni güncel katalogla uzlaştırır:
 *   • düzen sürümü eski/eksikse menüler ve alt çubuk yeni varsayılana döner (sık kullandıklar korunur), bir kez haber verilir;
 *   • katalogdaki yeni sayfa kullanıcının "gorulen" listesinde yoksa menüsüne eklenir; kullanıcının bilerek çıkardığı sayfa geri gelmez. */
/* Katalogda başka menüye taşınan sayfalar: [sayfa, eski menü, yeni menü]. Kullanıcının kayıtlı düzeninde bir kez taşınır
 * (yapıldığı `gorulen` içinde "tasi:sayfa>yeni" ile işaretlenir; sonra kullanıcı sayfayı istediği yere koyabilir).
 * Taşıma, sayfa eski menüdeyse ve yeni menü kullanıcıda varsa olur; sayfa yeni menüde katalogdaki sırasına girer. */
const TASINANLAR=[['yazili-teslim','evrak','sinav']];
const tasiIsareti=([id,,yeni])=>`tasi:${id}>${yeni}`;
const gorulenListesi=r=>[...scopeIds(r),...TASINANLAR.map(tasiIsareti)];
function tasi(menus,[id,eski,yeni]){
  const a=menus.find(m=>m.id===eski),b=menus.find(m=>m.id===yeni);
  if(!a||!b||!a.ids.includes(id)||b.ids.includes(id))return;
  a.ids=a.ids.filter(x=>x!==id);
  const sira=Object.values(TOOLS).filter(t=>t.kat===yeni).map(t=>t.id),onceki=sira[sira.indexOf(id)-1],i=b.ids.indexOf(onceki);
  b.ids.splice(i<0?b.ids.length:i+1,0,id);
}
function settle(r,o){
  if(!o||!(o.menus||o.bar))return o;
  if((Number(o.v)||0)<LAYOUT_SURUM){
    commitOverride(r,{v:LAYOUT_SURUM,...(Array.isArray(o.fav)?{fav:cleanIds(o.fav)}:{}),t:Date.now()});
    try{global.toast?.('Menüler yenilendi: sayfalar yeniden gruplandı.')}catch(_){}
    return readOverride(r);
  }
  if(!o.menus)return o;
  const ids=scopeIds(r),known=new Set(Array.isArray(o.gorulen)?o.gorulen:[]);
  const tasinacak=TASINANLAR.filter(t=>!known.has(tasiIsareti(t)));
  if(ids.every(id=>known.has(id))&&!tasinacak.length)return o;
  const menus=cleanMenus(o.menus);
  tasinacak.forEach(t=>tasi(menus,t));
  ids.filter(id=>!known.has(id)).forEach(id=>placeInto(menus,id,known));
  writeOverride(r,{menus,gorulen:gorulenListesi(r)},{silent:true});
  return readOverride(r);
}
/* Etkin varsayılan düzen: okulun varsayılanı (AppConfig.menuVarsayilan; yönetici "okul varsayılanı yap" ile kaydeder) varsa o, yoksa katalog varsayılanı.
 * Kendi düzenini kaydetmemiş herkes bunu görür. Okul varsayılanı düzen sürümüne bağlı değildir: yöneticinin bilerek kaydettiği düzen katalog yeniden
 * gruplansa da korunur. Katalogdaki sonradan eklenen sayfalar kayıtlı düzendeki gibi `gorulen` listesine göre buna da yerleşir; bu yalnız hesaplanır, hiçbir yere yazılmaz. */
const okulOnbellek={};
function defaultOf(r){
  const src=global.AppConfig?.menuDefault?.(r)||null,hit=okulOnbellek[r];
  if(hit&&hit.src===src)return hit.val;
  let val=DEFAULT_LAYOUT[r];
  const menus=src?cleanMenus(src.menus):[];
  if(menus.length){
    const known=new Set(Array.isArray(src.gorulen)?src.gorulen:[]);
    TASINANLAR.filter(t=>!known.has(tasiIsareti(t))).forEach(t=>tasi(menus,t));
    scopeIds(r).filter(id=>!known.has(id)).forEach(id=>placeInto(menus,id,known));
    val={bar:cleanBar(src.bar,menus,r,DEFAULT_LAYOUT[r].bar),menus,fav:Array.isArray(src.fav)?cleanIds(src.fav):[...DEFAULT_LAYOUT[r].fav]};
  }
  okulOnbellek[r]={src,val};
  return val;
}
const hasSchoolDefault=r=>defaultOf(r)!==DEFAULT_LAYOUT[r];
/* Düzenlenebilir düzen: yalnız kullanıcının değiştirdiği parçalar saklanır; kalanı etkin varsayılandan gelir. */
function layoutRaw(r=role()){
  const o=settle(r,readOverride(r)),def=defaultOf(r),menus=o?.menus?cleanMenus(o.menus):clone(def.menus);
  return{bar:cleanBar(o?.bar||def.bar,menus,r),menus,fav:o?.fav?cleanIds(o.fav):(legacyFav(r)||clone(def.fav)),custom:!!(o&&(o.bar||o.menus))};
}
function emitLayoutChanged(r){try{global.dispatchEvent(new CustomEvent('koruk:nav-layout-changed',{detail:{role:r}}))}catch(_){}}
let pushTimers={};
function pushOverride(r){
  clearTimeout(pushTimers[r]);
  pushTimers[r]=setTimeout(()=>{const o=readOverride(r);global.KaPrefs?.remoteSet?.({[`menuDuzeni_${r}`]:o?JSON.stringify(o):'',[`menuDuzeniT_${r}`]:o?.t||Date.now()})},800);
}
/* Kaydı olduğu gibi yazar (cihaz + hesap eşitlemesi); sessiz, olay göndermez. */
function commitOverride(r,next){
  store.set(deviceKey(r),JSON.stringify(next));overrideCache[cacheKey(r)]=next;pushOverride(r);
}
function writeOverride(r,patch,{reset=false,silent=false}={}){
  if(reset){const k=cacheKey(r);store.del(deviceKey(r));overrideCache[k]=null;store.del(legacyFavKey(r));global.KaPrefs?.remoteSet?.({[`menuDuzeni_${r}`]:'',[`menuDuzeniT_${r}`]:Date.now()})}
  else commitOverride(r,{...(readOverride(r)||{}),...patch,t:Date.now()});
  if(!silent)emitLayoutChanged(r);
}
/* Düzeni kaydeder: tek yer, tüm düzenleme buradan geçer. Kullanıcının gördüğü sayfalar `gorulen`'e yazılır. */
function saveLayout(next,r=role(),{silent=false}={}){
  const menus=cleanMenus(next?.menus);
  writeOverride(r,{v:LAYOUT_SURUM,menus,bar:cleanBar(next?.bar,menus,r),fav:cleanIds(next?.fav??layoutRaw(r).fav),gorulen:gorulenListesi(r)},{silent});
  return layoutRaw(r);
}
const resetLayout=(r=role())=>writeOverride(r,null,{reset:true});
/* Okul varsayılanı: yalnız yönetici (AppConfig.save yöneticiye açıktır; kurallar da aynısını ister).
 * Yayımlayınca yöneticinin kendi kopyası kalkar; aynı düzen artık okul varsayılanından gelir ve ileride onu izler. */
const canPublishDefault=()=>user().admin===true&&typeof global.AppConfig?.save==='function';
async function publishDefault(r=role()){
  if(!canPublishDefault())throw new Error('yetkisiz');
  const L=layoutRaw(r),all=global.AppConfig.get().menuVarsayilan||{};
  await global.AppConfig.save({menuVarsayilan:{...all,[r]:{v:LAYOUT_SURUM,bar:[...L.bar],menus:clone(L.menus),fav:[...L.fav],gorulen:gorulenListesi(r),t:Date.now()}}});
  writeOverride(r,null,{reset:true});
  return layoutRaw(r);
}
async function clearDefault(r=role()){
  if(!canPublishDefault())throw new Error('yetkisiz');
  const {[r]:_,...rest}=global.AppConfig.get().menuVarsayilan||{};
  await global.AppConfig.save({menuVarsayilan:rest});
  emitLayoutChanged(r);
}
/* Hiçbir menüde olmayan sayfaları kendi menülerine ekler (kendi menüsü yoksa menüsüz kalır); eklenen sayfa sayısını döner. */
function placeOrphans(r=role()){
  const L=layoutRaw(r),menus=clone(L.menus);
  const n=scopeIds(r).filter(id=>placeInto(menus,id)).length;
  if(n)saveLayout({...L,menus},r);
  return n;
}
/* Hesaba eşitleme: hesap belgesi canlı dinlenir; başka cihazdaki daha yeni düzen bu cihaza hemen gelir, cihazdaki daha yeniyse hesaba gider. */
function applyRemoteLayouts(x){
  if(!x)return;
  const st=Number(x.simgelerT)||0,sy=kendiSimge();
  if(st>sy.t){let s={};try{s=JSON.parse(x.simgeler||'{}')}catch(_){}kendiSimgeYaz({t:st,s:temizSimge(s)},false);emitLayoutChanged(role())}
  else if(sy.t>st)kendiSimgeYaz(sy);
  for(const r of ['ogretmen','idareci']){
    const rt=Number(x[`menuDuzeniT_${r}`])||0,local=readOverride(r),lt=local?.t||0;
    if(rt>lt){
      let rem=null;try{rem=x[`menuDuzeni_${r}`]?JSON.parse(x[`menuDuzeni_${r}`]):null}catch(_){continue}
      if(rem&&typeof rem==='object')store.set(deviceKey(r),JSON.stringify(rem));else store.del(deviceKey(r));
      overrideCache[cacheKey(r)]=undefined;delete overrideCache[cacheKey(r)];
      emitLayoutChanged(r);
    }else if(lt>rt)pushOverride(r);
  }
}
let pulledFor='';
function pullLayouts(){
  const uid=user().uid;
  if(!uid||pulledFor===uid)return;
  if(!global.KaPrefs?.remoteListen?.(applyRemoteLayouts))return;
  pulledFor=uid;
}
try{global.addEventListener('koruk:app-ready',pullLayouts)}catch(_){}

/* ── çözülmüş düzen (yetkiye göre süzülür) ── */
const tool=id=>TOOLS[id]||null;
function toolAllowed(t){return!!t&&canOpen(t.route,t.page)&&(!t.need||t.need()===true)}
const visible=ids=>ids.map(tool).filter(toolAllowed);
function menus(r=role()){
  return layoutRaw(r).menus.map(m=>({...m,tools:visible(m.ids)})).filter(m=>m.tools.length);
}
function menu(id,r=role()){return menus(r).find(m=>m.id===id)||null}
const TAB_LABEL={home:()=>'Ana Sayfa',program:()=>'Programım',tools:()=>'Menü',me:()=>'Ben',ara:()=>'Ara'};
const TAB_ICON={home:'home',program:'calendar',tools:'grid',me:'user',ara:'search'};
function barItem(key,r){
  if(BAR_FIXED.includes(key))return{key,label:TAB_LABEL[key](r),icon:TAB_ICON[key],kind:'page'};
  if(key.startsWith('menu:')){const m=menu(key.slice(5),r);return m?{key,label:m.ad,icon:m.icon,kind:'menu',tone:m.tone}:null}
  if(key.startsWith('tool:')){const t=tool(key.slice(5));return t&&toolAllowed(t)?{key,label:t.label,icon:t.icon,kind:'tool',tone:t.tone}:null}
  return null;
}
/* Alt menü: kullanıcının seçtiği 5 yuva. Yetkisiz ya da silinmiş bir yuva varsayılan değerle dolar; böylece çubuk hiç boş kalmaz. */
function tabs(r=role()){
  const raw=layoutRaw(r).bar,out=[],seen=new Set();
  const take=k=>{const it=barItem(k,r);if(it&&!seen.has(it.key)){seen.add(it.key);out.push(it);return true}return false};
  raw.forEach(take);
  for(const k of [...defaultOf(r).bar,'home','tools','me',...menus(r).map(m=>`menu:${m.id}`),...BAR_FIXED,...allTools().map(t=>`tool:${t.id}`)])if(out.length<BAR_SLOTS)take(k);
  return yeniGorunum()?yeniSekmeler(out,r):out.slice(0,BAR_SLOTS);
}
/* Yeni görünümlü temalarda alt menü düzdür: Ana sayfa · 1. yuva · Ara · 2. yuva · Modüller. İki yuva kullanıcının seçtiği sayfalardır;
   alt menüyü hiç değiştirmediyse Öğrenciler ve Ders Programı gelir. Ben, üst çubuktaki kişi düğmesindedir. */
const yeniGorunum=()=>{const t=global.document?.documentElement?.getAttribute?.('data-tema');return!!t&&t!=='klasik'};
const KISA_AD={'tool:schedule':'Program','tool:students':'Öğrenciler'};
function yeniSekmeler(secili,r){
  const kendi=JSON.stringify(layoutRaw(r).bar)!==JSON.stringify(defaultOf(r).bar),yuva=[];
  const ekle=k=>{let it=barItem(k,r);if(it&&KISA_AD[k])it={...it,label:KISA_AD[k]};if(it&&yuva.length<2&&!yuva.some(x=>x.key===it.key))yuva.push(it)};
  if(kendi)secili.filter(t=>!['home','tools','me'].includes(t.key)).forEach(t=>ekle(t.key));
  ['tool:students',r==='ogretmen'?'program':'tool:schedule','tool:classes','tool:notes'].forEach(ekle);
  const sabit=(key,label)=>({key,label:label||TAB_LABEL[key](r),icon:TAB_ICON[key],kind:'page'});
  return [sabit('home'),yuva[0],sabit('ara'),yuva[1],sabit('tools','Modüller')].filter(Boolean);
}
const tab=(key,r=role())=>tabs(r).find(t=>t.key===key)||null;
const homeTab=()=>'home';
const hub=()=>({title:'Menü',search:'Sayfa ara: izin, evrak, tebliğ, BEP'});
const toolCount=(r=role())=>new Set([...menus(r).flatMap(m=>m.tools.map(t=>t.id)),...inNoMenu(r).map(t=>t.id)]).size;
function allTools(){
  return Object.values(TOOLS).filter(toolAllowed).sort((a,b)=>a.label.localeCompare(b.label,'tr'));
}
/* Rolün sayfalarından hiçbir menüde olmayanlar (yetkisi olanlar), A'dan Z'ye; Menü ekranında klasörlerin altında doğrudan listelenir. */
const inNoMenu=(r=role())=>{const used=new Set(layoutRaw(r).menus.flatMap(m=>m.ids));return scopeIds(r).map(tool).filter(t=>toolAllowed(t)&&!used.has(t.id)).sort((a,b)=>a.label.localeCompare(b.label,'tr'))};
function findTool(route,page=''){
  route=String(route||'');page=String(page||'');
  return Object.values(TOOLS).find(t=>t.route===route&&t.page===page)||null;
}
const ME_TOOLS=new Set(['settings','guide','about','notes']);
/* Bir sayfa hangi alt menü yuvasını aydınlatır: önce tek başına eklenmişse onu, sonra onu içeren menüyü, sonra Ben (alt menüdeyse) ya da Menü'yü. */
function tabOf(route,page=''){
  route=String(route||'');page=String(page||'');
  if(route==='dashboard'&&!page)return 'home';
  const r=role(),keys=tabs(r).map(t=>t.key),t=findTool(route,page);
  if(t){
    if(keys.includes(`tool:${t.id}`))return `tool:${t.id}`;
    const m=layoutRaw(r).menus.find(x=>keys.includes(`menu:${x.id}`)&&x.ids.includes(t.id));
    if(m)return `menu:${m.id}`;
    if(ME_TOOLS.has(t.id)&&keys.includes('me'))return 'me';
  }
  /* Ayarlar ve katalogda olmayan ana sayfa alt sayfaları Ben'e bağlıdır; Arama gibi katalog sayfaları Menü'ye. */
  if((route==='settings'||route==='dashboard'&&!t)&&keys.includes('me'))return 'me';
  return keys.includes('tools')?'tools':'';
}
/* Bir sayfanın geri dönüş sayfası: alt menüde sabit olan menü; yoksa Ben sayfasındakiler (Ayarlar, Notlarım…) için Ben (alt menüdeyse), diğerleri için ilk içeren menü, o da yoksa Menü. */
function parentOf(route,page=''){
  const t=findTool(route,page),r=role();
  if(!t)return route==='settings'||route==='dashboard'?'me':'';
  const all=layoutRaw(r).menus.filter(x=>x.ids.includes(t.id)&&menu(x.id,r)),keys=tabs(r).map(x=>x.key);
  const pinned=all.find(x=>keys.includes(`menu:${x.id}`));
  if(pinned)return `menu:${pinned.id}`;
  if(ME_TOOLS.has(t.id)&&keys.includes('me'))return 'me';
  return all[0]?`menu:${all[0].id}`:'tools';
}
const menuNamesOf=(id,r)=>layoutRaw(r).menus.filter(m=>m.ids.includes(id)).map(m=>m.ad);
/* ── sık kullanılanlar ve son açılanlar ── */
const favIds=(r=role())=>layoutRaw(r).fav;
function favorites(r=role()){return favIds(r).map(tool).filter(toolAllowed)}
const isFavorite=(id,r=role())=>favIds(r).includes(id);
function toggleFavorite(id,r=role()){
  const cur=favIds(r),next=cur.includes(id)?cur.filter(x=>x!==id):[...cur,id];
  writeOverride(r,{fav:cleanIds(next)});
  try{global.dispatchEvent(new CustomEvent('koruk:nav-favorites-changed',{detail:{id,role:r}}))}catch(_){}
  return next.includes(id);
}
const RECENT_KEY='ka-nav-recent',RECENT_MAX=6;
function recentIds(){try{const v=JSON.parse(store.get(`${RECENT_KEY}:${user().uid||'-'}`)||'[]');return Array.isArray(v)?v.filter(id=>typeof id==='string'):[]}catch(_){return[]}}
function noteOpened(route,page=''){
  const t=findTool(route,page);if(!t||ME_TOOLS.has(t.id))return;
  store.set(`${RECENT_KEY}:${user().uid||'-'}`,JSON.stringify([t.id,...recentIds().filter(x=>x!==t.id)].slice(0,RECENT_MAX)));
}
const recent=(limit=3)=>recentIds().map(tool).filter(toolAllowed).slice(0,limit);

/* ── arama: tüm sayfalar, menü düzeninden bağımsız; sözcükler ad, alt yazı ve eş anlamlılarda aranır ── */
function search(q,r=role()){
  const n=fold(q);
  if(!n)return[];
  const words=n.split(/\s+/).filter(Boolean),rows=[],list=Object.values(TOOLS).filter(toolAllowed);
  /* Önce sözcük başı eşleşir ("izin" → İzin İşlemleri, Dilimizin değil); hiç sonuç yoksa sözcük içi eşleşmeye bakılır. */
  for(const mode of ['prefix','inside']){
    for(const t of list){
      const hay=fold(`${t.label} ${t.sub} ${KEYWORDS[t.id]||''}`),parts=hay.split(/[^a-z0-9]+/).filter(Boolean);
      const hit=mode==='prefix'?words.every(w=>parts.some(x=>x.startsWith(w))):words.every(w=>hay.includes(w));
      if(!hit)continue;
      const lab=fold(t.label);
      rows.push({t,score:lab===n?0:lab.startsWith(n)?1:words.every(w=>lab.includes(w))?2:3});
    }
    if(rows.length)break;
  }
  rows.sort((a,b)=>a.score-b.score||a.t.label.localeCompare(b.t.label,'tr'));
  return rows.map(({t})=>({...t,where:menuNamesOf(t.id,r).slice(0,2).join(' · ')||'Tüm sayfalar'}));
}

/* ── web yan menüsü: alt menüdeki yuvalar; Menü'nün altında alt menüde olmayan menüler ── */
function webMenu(){
  /* yeni görünüm: tek sütun; Ana sayfa, Modüller ve bütün menüler aynı düzeyde */
  if(yeniGorunum()){const r=role();return [{key:'home',label:TAB_LABEL.home(r),icon:TAB_ICON.home,children:[]},{key:'tools',label:'Modüller',icon:TAB_ICON.tools,children:[]},...menus(r).map(m=>({key:`menu:${m.id}`,label:m.ad,icon:m.icon,children:[]}))]}
  const r=role(),list=tabs(r),pinned=new Set(list.filter(t=>t.key.startsWith('menu:')).map(t=>t.key.slice(5)));
  return list.map(t=>({key:t.key,label:t.label,icon:t.icon,children:t.key==='tools'?menus(r).filter(m=>!pinned.has(m.id)).map(m=>({key:`menu:${m.id}`,label:m.ad,icon:m.icon,count:m.tools.length})):[]}));
}

global.AppNav={
  icon,ICONS,simge,menuSimge,simgeKod,yerlesikSimge,simgeSec,kendiSimgeVar:a=>a in kendiSimge().s,yeniGorunum,gercek,simgeYolu,ogrenciResmi,glyph,glyphOf,markGlyphs,role,derivedRole,setRole,canSwitch,otherRole,roleLabel,allowedRole,linkedTeacher,
  tabs,tab,homeTab,tabOf,parentOf,hub,menus,menu,toolCount,tool,findTool,allTools,inNoMenu,
  layoutRaw,saveLayout,resetLayout,placeOrphans,moveTool,defaultLayout:r=>clone(defaultOf(r)),hasSchoolDefault,canPublishDefault,publishDefault,clearDefault,MENU_ICONS,MENU_TONES,BAR_SLOTS,MENU_MAX,MENU_NAME_MAX,TAB_LABEL,
  catalog:()=>Object.values(TOOLS).map(t=>({id:t.id,label:t.label,kat:t.kat,y:t.y,route:t.route,page:t.page})),menuTree:()=>MENU_TREE.map(m=>({...m})),menuOrder:r=>[...MENU_SIRA[r]],scopeIds,LAYOUT_SURUM,
  favorites,isFavorite,toggleFavorite,recent,noteOpened,search,webMenu,
  pageAllowed,moduleAllowed,canOpen,isTeacherUser,toolAllowed,TEACHER_HIDDEN
};
})(window);
