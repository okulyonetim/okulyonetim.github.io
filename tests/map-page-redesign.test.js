const fs=require('fs');
const assert=require('assert');
const {cacheVersion,assetVersion}=require('./helpers/version-contract');
const map=fs.readFileSync('js/modules/map-ui.js','utf8');
const tools=fs.readFileSync('js/modules/tools.js','utf8');
const css=require('./helpers/design-css.js')();
const sw=fs.readFileSync('service-worker.js','utf8');
for(const token of ['data-map-workspace','ka-map-hero','Servis güzergâhları','data-map-layer','Uydu','World_Imagery','tahmin(s)','Güzergâhı düzenle'])assert(map.includes(token),`Harita sayfası eksik: ${token}`);
assert(!/cartocdn|api[_-]?key=/i.test(map),'Harita kaynakları anahtarsız olmalı.');
/* çekirdek: yol çözme, yer adları, yol tarifi */
{const w={window:null,console,localStorage:null,document:{}};w.window=w;require('vm').runInNewContext(map,w);const C=w.HaritaCekirdek,eq=(a,b,m)=>assert.deepStrictEqual(JSON.parse(JSON.stringify(a)),b,m);
eq(C.coz('_p~iF~ps|U_ulLnnqC'),[[38.5,-120.2],[40.7,-120.95]],'Sıkıştırılmış yol çözülür.');
eq(C.yerAdlari({guzergah:'Aydınlar - Balıbey / Koruk'}),['Aydınlar','Balıbey','Koruk']);
eq(C.duraklar({guzergahKoordinatlar:[{lat:38,lng:42,ad:'A'},{lat:null,lng:1},{lat:'38.1',lng:'42.1'}]}),[{lat:38,lng:42,ad:'A'},{lat:38.1,lng:42.1,ad:'Durak 2'}],'Bozuk durak haritayı düşürmez.');
assert(/origin=38\.000000,42\.000000&destination=39/.test(C.yolTarifi([{lat:38,lng:42},{lat:39,lng:43}])));}
/* art arda çizilen yollar tek yol sayılır; çizim başka yerde kesilirse ayrılır */
{const w={console,document:{}};w.window=w;require('vm').runInNewContext(map,w);const C=w.HaritaCekirdek,P=(a,b,y)=>({lat:a,lng:b,...(y?{yolu:y}:{})});
const l=C.cizilenler([P(38,42),P(38.1,42,[P(38.05,42)]),P(38.2,42,[]),P(38.3,42),P(38.4,42,[])]);assert.deepStrictEqual(Array.from(l,x=>x.length),[4,2]);
const y=C.yakin(P(38.05,42.01),[P(38,42),P(38.1,42)]);assert(y.i===0&&y.m>800&&y.m<950&&Math.abs(y.p.lat-38.05)<1e-6);
assert.strictEqual(C.durakYeri([P(38,42),P(38.1,42)],P(38.05,42)).i,2,'Son durak okul değilse sona eklenir.');}
assert(map.includes('uzak(n[n.length-1],okulYeri)>400'),'Son durak okulsa yeni durak araya girer.');
/* elle çizilen yol: kayıtta durağın "yolu" alanında durur, bozuk noktalar elenir */
{const w={console,document:{}};w.window=w;require('vm').runInNewContext(map,w);const d=JSON.parse(JSON.stringify(w.HaritaCekirdek.duraklar({guzergahKoordinatlar:[{lat:38,lng:42,yolu:[{lat:1,lng:1}]},{lat:39,lng:43,yolu:[{lat:38.5,lng:42.5},{lat:null}]}]})));
assert(!d[0].yolu&&d[1].yolu.length===1,'Elle çizim okunur, ilk durakta yok sayılır.');assert(/yolu:p\.yolu\.map/.test(map),'Elle çizim servise kaydedilir.');}
assert(map.includes("d.no!==no"),'Geç gelen eski yol yanıtı yenisinin üstüne yazamaz.');assert(map.includes("'transport.services.edit','edit'"),'Güzergâh kaydı taşıma yetkisi ister (Firestore kuralı).');
for(const token of ["global.HaritaUI.mount(content)","content.querySelector('[data-map-workspace]')","previous==='map'&&page!=='map'","global.HaritaUI?.unmount?.()","ka-tools-map-active"])assert(tools.includes(token),`Tools→Harita canonical lifecycle eksik: ${token}`);
assert(!map.includes('data-tools-tab'),'Emekli Harita tab köprüsü geri dönmemeli.');
assert(!map.includes('MutationObserver'),'Harita runtime DOM gözlemci parity katmanı kullanmamalı.');
for(const token of ['.ka-map-duzen{','.ka-map-floating-tools{','.ka-map-katman{','--k-map-1:'])assert(css.includes(token),`Merkezi Harita tasarımı eksik: ${token}`);
assert(map.includes("global.DeviceData.update('servisler'"),'Harita rota kaydı local-first DeviceData hattında kalmalı.');
assert(map.includes("PermissionService?.require?.('tools.map','edit')"),'Harita düzenleme yetkisi merkezi PermissionService üzerinde kalmalı.');
assert(css.includes('.ka-map-panel{max-height:none;overflow:visible}')&&!/\.ka-map-panel\{[^}]*overscroll-behavior/.test(css),'Telefonda servis listesi parmakla kaydırmayı sayfaya iletmeli.');
assert(cacheVersion(sw)>=872,'Yeni Harita CSS/JS için PWA cache sürümü yükseltilmeli.');
console.log('Harita açık/koyu premium sayfa redesign sözleşmesi başarılı.');
