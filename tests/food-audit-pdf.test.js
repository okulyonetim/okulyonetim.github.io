const assert=require('assert'),fs=require('fs'),vm=require('vm');
const src=fs.readFileSync('js/modules/food-menu.js','utf8'),engine=fs.readFileSync('js/modules/report-engine.js','utf8');
const DATA={ogretmenler:[],servisler:[],veliler:[],nobetYerleri:[],nobetAtamalari:[],resmiTatiller:[],okulBilgileri:[{id:'ayarlar',okulAdi:'Okul'}],yemekMenuleri:[]};
const win={AppStore:{data:t=>DATA[t]||[],subscribe:()=>()=>{}},COL:{},addEventListener(){},console};win.window=win;
vm.runInNewContext(src,win,{filename:'food-menu.js'});
const all=win.FoodMenuModule.auditBody('2026-11'),p0=win.FoodMenuModule.auditBody('2026-11',0),p1=win.FoodMenuModule.auditBody('2026-11',1);
const n=h=>(h.match(/<section class="fa-page"/g)||[]).length;
assert.strictEqual(n(all),2);assert.strictEqual(n(p0),1,'0. sayfa tek sayfa olmalı.');assert.strictEqual(n(p1),1,'1. sayfa tek sayfa olmalı.');
assert(p0.includes('fa-sheet')&&p0.includes('<style>'),'Tek sayfa gövdesi de stil taşımalı (ayrı görüntülenir).');
assert(!p0.includes('30.11.2026')&&p1.includes('30.11.2026'),'Sayfalar ayrı günleri içermeli.');
assert(src.includes('data-food-pdf')&&src.includes('auditPdf'),'Ekranda PDF paylaş düğmesi olmalı.');
assert(/reportToPdf,imagesToPdf/.test(engine)&&engine.includes('async function reportToPdf('),'Rapor motoru reportToPdf sunmalı.');
assert(engine.includes("orientation:o.yon==='yatay'?'landscape':'portrait'"),'PDF yatay/dikey yönü korumalı.');
console.log('food-audit-pdf: OK');
/* Atanmamış bahçe nöbeti günleri ekranda tarihleriyle uyarılır. */
assert(src.includes('data-fa-missing')&&src.includes('ka-fm-warn'),'Eksik nöbet günleri tarihleriyle listelenmeli.');
assert(require('./helpers/design-css.js')().includes('.ka-fm-warn{'),'Uyarı kutusunun merkezi stili olmalı.');
assert(!/\.ka-fm-warn\{[^}]*color:#fff/.test(require('./helpers/design-css.js')()),'Sarı uyarı üzerinde beyaz yazı olmaz.');
console.log('food-audit-warn: OK');
/* PDF: görüntü kenara dayanmasın (üst/alt boşluk), SVG geçerli XHTML ve kirletmeyen data: adresiyle yüklensin, hata gerçek Error olsun. */
assert(!/imagesToPdf\(files,\{margin:0/.test(engine),'PDF sayfalarında kenar boşluğu olmalı.');
assert(engine.includes('new XMLSerializer()')&&!engine.includes('const bodyHtml=doc.body.innerHTML'),'Sayfa görüntüsü XMLSerializer ile geçerli XHTML olmalı.');
assert(engine.includes("'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)"),'SVG data: adresiyle yüklenmeli (blob: Chrome tuvalini kirletir).');
assert(!/img\.onerror=reject[;}]/.test(engine),'Görüntü hatası Event değil Error olmalı.');
console.log('food-audit-pdf-render: OK');
