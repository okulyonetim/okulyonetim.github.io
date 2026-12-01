/* Aylık denetim: yemeğe özel tatil, öğrenci sayısı seçenekleri, yemek için ayrı nöbetçi. */
const assert=require('assert'),fs=require('fs'),vm=require('vm');
const src=fs.readFileSync('js/modules/food-menu.js','utf8');
function build(cfg){
 const DATA={ogretmenler:[{id:'t1',ad:'Ayşe',soyad:'Yılmaz'}],servisler:[{id:'s1'}],veliler:[{servisId:'s1'},{servisId:'s1'},{servisId:'yok'}],nobetYerleri:[{id:'b',ad:'Bahçe'}],
  nobetAtamalari:[{tarih:'2026-11-24',yerId:'b',ogretmenId:'t1'},{tarih:'2026-11-25',yerId:'b',ogretmenId:'t1'}],resmiTatiller:[],okulBilgileri:[{id:'ayarlar',okulAdi:'Okul'}],
  yemekMenuleri:[{id:'2026-11',menu:{}}].concat(cfg?[{id:'denetim-2026-11',...cfg}]:[])};
 const win={AppStore:{data:t=>DATA[t]||[],subscribe:()=>()=>{}},COL:{},addEventListener(){},console};win.window=win;
 vm.runInNewContext(src,win,{filename:'food-menu.js'});return win.FoodMenuModule.auditBody('2026-11');
}
const rows=h=>h.split('<tr').slice(1);
const find=(h,d)=>rows(h).find(r=>r.includes(d))||'';
// varsayılan: otomatik sayı (servisi olan 2 öğrenci), bahçe nöbetçisi
let h=build(null);
assert(/<td>2<\/td>/.test(find(h,'24.11.2026')),'Otomatik: servise yerleşen sayısı yazılmalı.');
assert(find(h,'24.11.2026').includes('Ayşe Yılmaz'),'Varsayılan nöbetçi bahçe nöbetçisi olmalı.');
// özel tatil
h=build({ozelTatiller:[{tarih:'2026-11-23',ad:'Servis arızası'}],sayiMod:'otomatik'});
const t=find(h,'23.11.2026');
assert(t.includes('fa-hol')&&t.includes('SERVİS ARIZASI')&&!/<td>2<\/td>/.test(t),'Yemeğe özel tatil, tatil satırı olarak çıkmalı (sayı boş).');
// sayı: boş
h=build({sayiMod:'bos'});assert(!/<td>2<\/td>/.test(find(h,'24.11.2026')),'Boş seçeneğinde sayı yazılmamalı.');
// sayı: elle
h=build({sayiMod:'elle',sayi:45});assert(/<td>45<\/td>/.test(find(h,'24.11.2026'))&&/<td>45<\/td>/.test(find(h,'25.11.2026')),'Elle yazılan sayı her güne yazılmalı.');
// nöbetçi: başka biri / boş
h=build({sayiMod:'otomatik',nobet:{'2026-11-24':'Mehmet Kaya','2026-11-25':'__bos__'}});
assert(find(h,'24.11.2026').includes('Mehmet Kaya')&&!find(h,'24.11.2026').includes('Ayşe'),'Yemek için girilen nöbetçi kullanılmalı.');
assert(!find(h,'25.11.2026').includes('Ayşe'),'Boş bırak seçilen günde nöbetçi adı çıkmamalı.');
// menü önbelleği denetim kaydını menü sanmaz; yerel kayıtta korunur
assert(src.includes('foodIsAuditId(r.id)')&&src.includes('.concat(foodAuditRows())'),'Denetim kaydı menü kayıtlarına karışmamalı ve yerelde korunmalı.');
assert(['data-fa-hadd','data-fa-sayimod','data-fa-nobet'].every(k=>src.includes(k)),'Ayar arayüzü olmalı.');
console.log('food-audit-ayarlar: OK');
/* Kaydet düğmesi: değişiklikler taslakta kalır, yalnız Kaydet ile kalıcı olur; çıktı kaydedilmiş ayarı kullanır. */
for(const k of ['data-fa-save','data-fa-discard','foodAuditDrafts','foodAuditEff(','foodAuditUnsavedGuard('])assert(src.includes(k),'Eksik: '+k);
const bind=src.slice(src.indexOf("const key=foodState.month,again="));
assert(/again=patch=>\{foodAuditDrafts\[key\]=/.test(bind),'Değişiklikler önce taslağa yazılmalı.');
assert(!/again=async/.test(bind)&&bind.indexOf('foodAuditSave(key,foodAuditDrafts[key]')>0,'Kalıcı kayıt yalnız Kaydet düğmesinde olmalı.');
assert((src.match(/foodAuditUnsavedGuard\(key\)\)return/g)||[]).length>=2,'Yazdır ve PDF kaydedilmemiş taslakta uyarmalı.');
assert(/function foodAuditBody\(key,only\)\{\n const cfg=foodAuditCfg\(key\)/.test(src),'Çıktı kaydedilmiş ayarı (taslağı değil) kullanmalı.');
console.log('food-audit-kaydet: OK');
