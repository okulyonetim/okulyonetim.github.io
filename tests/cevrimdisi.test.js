const assert=require('assert'),fs=require('fs'),vm=require('vm'),{execFileSync}=require('child_process');
const rd=p=>fs.readFileSync(p,'utf8'),fb=rd('js/firebase-init.js'),sync=rd('js/core/read-optimized-sync.js'),core=rd('js/core/core.js'),sw=rd('service-worker.js');
/* Her koleksiyon cihaza iner: COL'a eklenip eşitleme listesine konmayan tür burada yakalanır. */
const col=Object.fromEntries([...fb.slice(fb.indexOf('const COL'),fb.indexOf('window.COL')).matchAll(/(\w+):'(oy_\w+)'/g)].map(m=>[m[1],m[2]]));
const cekilen=new Set([...(sync.slice(sync.indexOf('CRITICAL_TYPES=['),sync.indexOf('function status'))+core.match(/const ALL_SYNC_TYPES=\[[^\]]*\]/)[0]).matchAll(/'(\w+)'/g)].map(m=>m[1]));
assert(Object.keys(col).length>60);
assert.deepStrictEqual(Object.keys(col).filter(t=>!cekilen.has(t)),['cihazlar'],'Çevrimdışı kullanım: her koleksiyon CRITICAL_TYPES / EXTRA_TYPES / ALL_SYNC_TYPES içinde olmalı (cihaz jetonları hariç).');
/* Kuralı olan her koleksiyon COL'dadır; yoksa ne iner ne yedeklenir. */
const kural=[...rd('firestore.rules').matchAll(/match \/(oy_\w+)\//g)].map(m=>m[1]),gecici=['oy_senkron','oy_tahta','oy_ogrenciler'];
assert.deepStrictEqual([...new Set(kural)].filter(k=>!Object.values(col).includes(k)&&!gecici.includes(k)),[],'firestore.rules’daki koleksiyon COL’da olmalı.');
/* Yedek */
const w={console,COL:col,AppStore:{state:{data:{dokumanlarBenim:[{id:'d1',storagePath:'dokumanlar/u/a.pdf'}],notlar:[{id:'n1',ad:'x'}]}}},KorukLocalFirst:{uid:()=>'u',userSnapshot:async()=>({caches:{'mesajlar:k1':[{id:'m1'}],notlar:[{id:'n1',ad:'eski'}]}})},SyncEngine:{definitions:()=>[{type:'dokumanlarBenim',collection:'oy_dokumanlar'}]}};
w.window=w;vm.runInNewContext(rd('js/modules/yedek.js'),w);const Y=w.KorukYedek,J=x=>JSON.parse(JSON.stringify(x));
assert.deepStrictEqual(J(Y.turler()).sort(),Object.keys(col).filter(t=>t!=='cihazlar').sort(),'Yedek bütün koleksiyonları kapsar.');
for(const t of Y.turler())assert(Y.ad(t)!==t||t==='sok',`Yedek dökümünde “${t}” türünün adı yazılmalı.`);
assert.deepStrictEqual(J(Y.yazilir({a:new Date(1500),b:{toDate:()=>new Date(2000)},c:[1,null],d:{seconds:1,nanoseconds:500000123}})),{a:{seconds:1,nanoseconds:5e8},b:{seconds:2,nanoseconds:0},c:[1,null],d:{seconds:1,nanoseconds:5e8}});
assert.strictEqual(+Y.okunur({t:{seconds:1,nanoseconds:5e8}}).t,1500);
assert.strictEqual(Y.oz({b:1,a:2,guncellenmeTarihi:1}),Y.oz({a:2,b:1,guncellenmeTarihi:9}),'Yalnız damgası değişen kayıt aynı sayılır.');
(async()=>{
 const{veri}=await Y.kayitlariTopla();assert.deepStrictEqual(J(veri),{mesajlar:[{id:'m1'}],notlar:[{id:'n1',ad:'x'}],dokumanlar:[{id:'d1',storagePath:'dokumanlar/u/a.pdf'}]});
 /* önemli dosyalar dökümde kendi adıyla durur */
 const on=Object.fromEntries(Y.onemliler({katPlanlari:[{id:'acil-plan-2026',tur:'acil-plan'},{id:'k',tur:'altlik'}],idariBilgiler:[{tur:'brifing'},{tur:'isg'},{tur:'teftis'},{id:'ayarlar'}],kullaniciTercihleri:[{id:'u',kulup_a_2026:'{}',ogretmenDosyasi_2026:'{}'}]}));
 for(const a of['Acil Durum Eylem Planı','Brifing Dosyası','İSG Dosyası','Teftişe Hazırlık','Kulüp evrakları','Öğretmen Dosyası','Kat planları'])assert.strictEqual(on[a],1,a);
 assert.strictEqual(on['Tutanaklar'],0);
 assert.strictEqual(new Map(Y.onemliler({tymmOlcekleri:[{kayit:'sirtlik-sablon'},{kayit:'etkinlik-tanim'}]})).get('Klasör sırtlığı şablonları'),1);
 const c={console,location:{href:'https://x/'},URL,Response};c.window=c;vm.runInNewContext(rd('js/core/cevrimdisi.js'),c);
 assert.deepStrictEqual(J(c.KorukDosyalar.yollar({a:[{storagePath:'dokumanlar/u/a b.pdf'}],b:'https://s/object/sign/okul_dosyalar/duyurular/r%20s.jpg?token=1',c:'dokumanlar'})),['dokumanlar/u/a b.pdf','duyurular/r s.jpg']);
 /* kütüphaneler uygulamanın içindedir */
 const dis=execFileSync('git',['grep','-lE','https://(cdnjs\\.cloudflare|cdn\\.jsdelivr|unpkg)\\.','--','js']).toString().trim().split('\n').filter(f=>!['js/modules/document-viewer.js','js/core/report-image-native-fix.js'].includes(f));
 assert.deepStrictEqual(dis,[],'Kütüphaneler dış sunucudan yüklenmez.');
 assert(sw.includes('./js/core/cevrimdisi.js?v=')&&sw.includes('./js/modules/yedek.js'));
 execFileSync('node',['scripts/cevrimdisi-liste.mjs','--denetle'],{stdio:'inherit'});
 console.log('çevrimdışı ve yedek: tamam');
})().catch(e=>{console.error(e);process.exit(1)});
