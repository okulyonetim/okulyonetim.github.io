/* Arama sayfası bir menü öğesidir (dashboard:search): menülere ve alt menüye eklenebilir; açılınca klavye kendiliğinden açılmaz. */
const fs=require('fs'),assert=require('assert');
const {loadNav}=require('./helpers/app-nav');
const plain=x=>JSON.parse(JSON.stringify(x===undefined?null:x));
const R='idareci',K='ka-nav-layout:u1:idareci';

const {N}=loadNav();
const t=N.tool('search');
assert(t&&t.route==='dashboard'&&t.page==='search'&&t.kat==='belge','Arama, Araçlar menüsünde dashboard:search sayfası olarak katalogda bulunmalı.');
for(const r of ['ogretmen','idareci'])assert(N.defaultLayout(r).menus.find(m=>m.id==='belge').ids.includes('search'),`${r}: varsayılan Araçlar menüsünde Arama olmalı.`);
assert(N.search('arama').some(x=>x.id==='search'),'Menü aramasında "arama" Arama sayfasını bulmalı.');

/* kayıtlı düzeni olan kullanıcı: yeni sayfa kendi Araçlar menüsüne eklenir */
{
  const def=N.defaultLayout(R),menus=def.menus.map(m=>({...m,ids:m.ids.filter(id=>id!=='search')}));
  const {N:N2}=loadNav({store:{[K]:JSON.stringify({v:N.LAYOUT_SURUM,menus,bar:def.bar,fav:[],gorulen:N.scopeIds(R).filter(id=>id!=='search'),t:1})}});
  assert(N2.layoutRaw(R).menus.find(m=>m.id==='belge').ids.includes('search'),'Kayıtlı düzene Arama otomatik eklenmeli.');
}
/* alt menüye eklenebilir ve kendi yuvasını aydınlatır; eklenmemişse Ben değil Menü aydınlanır */
{
  const def=N.defaultLayout(R),bar=['home','menu:okul','tools','tool:search','me'];
  const {N:N3}=loadNav({store:{[K]:JSON.stringify({v:N.LAYOUT_SURUM,menus:def.menus,bar,fav:[],gorulen:N.scopeIds(R),t:1})}});
  assert.deepStrictEqual(plain(N3.tabs(R).map(x=>x.key)),bar,'Arama alt menü yuvası olabilmeli.');
  assert.strictEqual(N3.tabOf('dashboard','search'),'tool:search','Arama açılınca kendi yuvası aydınlanmalı.');
  assert.strictEqual(N.tabOf('dashboard','search'),'tools','Alt menüde değilse Menü aydınlanmalı (Ben değil).');
  assert.strictEqual(N.tabOf('dashboard','guide'),'me','Kılavuz yine Ben\'e bağlı kalmalı.');
}

/* kabuk: tek rota, klavye kendiliğinden açılmaz */
const ui=fs.readFileSync('js/core/shell-ui.js','utf8');
assert(ui.includes("registerPageRoute('search',"),'Arama sayfa rotası kayıtlı olmalı.');
assert(ui.includes("function renderSearch(){return routeModule('dashboard',{page:'search',title:'Arama'})}"),'Üst çubuk düğmesi de aynı rotayı açmalı.');
const start=ui.indexOf('function mountSearch(root){'),end=ui.indexOf('\nfunction ',start+10),block=ui.slice(start,end);
assert(start>0&&!/\.focus\(\),\s*\d+\)|autofocus/.test(block.replace("input?.focus()});",'')),'Arama sayfası açılınca girdiye odaklanmamalı (klavye açılmasın).');
assert(!/kind:'search'|kind==='search'/.test(ui),'Arama için ayrı görünüm türü kalmamalı; rota kullanılır.');
assert(fs.readFileSync('js/core/web-shell.js','utf8').includes('await openPage()'),'Web arama kutusu sayfanın açılmasını beklemeli.');
console.log('arama-menu-ogesi: OK');
