/* Yemek menüsü A4 çıktısı (.ka-fmp-*) stilsiz basılmasın:
   1) rapor motoru .ka-fmp kurallarını belgeye gömmeli, 2) menü çıktısında kullanılan her .ka-fmp sınıfının merkezi CSS'te kuralı olmalı. */
const fs=require('fs'),assert=require('assert');
const engine=fs.readFileSync('js/modules/report-engine.js','utf8'),food=fs.readFileSync('js/modules/food-menu.js','utf8');
const css=require('./helpers/design-css.js')();

const stil=(q,t)=>({type:1,selectorText:q,cssText:`${q}{${t}}`});
const w={document:{styleSheets:[{cssRules:[stil(':root','--ka-food-d1:#00f'),stil('.ka-fmp-cell','border:1px solid'),stil('.ka-fmp--week .ka-fmp-cell','padding:3mm'),stil('#v2ModuleRoot .ka-fm-card','display:flex')]}]},location:{href:'https://localhost/index.html'}};w.window=w;
new Function('window',engine)(w);
const out=w.ReportEngine.inlineReportCss('<head><link rel="stylesheet" href="https://localhost/css/design-system.css"></head>');
for(const k of ['.ka-fmp-cell{','.ka-fmp--week .ka-fmp-cell{','--ka-food-d1:#00f'])assert(out.includes(k),k+' çıktı belgesine gömülmeli (yemek menüsü stilsiz basılır).');
assert(!out.includes('#v2ModuleRoot'),'Ekran stilleri gömülmemeli.');

const used=new Set([...food.matchAll(/ka-fmp(?:-[a-z0-9]+|--[a-z0-9]+)*/g)].map(m=>m[0]));
assert(used.size>5,'Menü çıktısı .ka-fmp sınıfları kullanmalı.');
const missing=[...used].filter(c=>!c.includes('--')&&!css.includes('.'+c));/* --mod sınıfları yalnız işaret olabilir */
assert.deepStrictEqual(missing,[],'Merkezi CSS\'te kuralı olmayan .ka-fmp sınıfları: '+missing.join(', '));
console.log('food-menu-print-style: OK');
