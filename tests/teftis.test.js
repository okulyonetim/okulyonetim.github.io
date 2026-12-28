const assert=require('assert'),fs=require('fs'),path=require('path');
const rd=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const C=require('../js/modules/teftis-core.js');
const veri=JSON.parse(rd('data/teftis/maddeler.json'));
const ids=veri.maddeler.map(m=>m.id);
assert.strictEqual(new Set(ids).size,ids.length,'madde kimlikleri benzersiz');
for(const m of veri.maddeler){assert(m.s&&m.d&&m.e&&m.r,m.id);assert(veri.bolumler.some(b=>b[0]===m.b),m.id);if(m.o)assert(C.SECENEKLER.some(s=>s[0]===m.o),m.id);for(const u of m.u||[])assert(rd('js/core/app-nav.js').includes(`['${u}',`),`${m.id}: sayfa yok ${u}`)}
const ilk=C.maddeler(veri,'ilkokul'),orta=C.maddeler(veri,'ortaokul');
assert(ilk.every(m=>m.k!=='ortaokul'&&!m.o));assert(orta.every(m=>m.k!=='ilkokul'));
assert(C.maddeler(veri,'ortaokul',{servis:true}).length>orta.length);
const k=C.kayitlar([{id:C.kimlik('2026-2027','ilkokul',orta[0].id),hazir:true},{id:C.kimlik('2026-2027','ortaokul',orta[1].id),hazir:true}],'2026-2027','ortaokul');
assert.strictEqual(C.ozet(orta,k).hazir,1);
assert(C.kimlik('y','k','m').startsWith('teftis-'));
assert(/tur:'teftis'/.test(rd('js/modules/teftis.js')));
assert.strictEqual(rd('js/modules/settings.js').split("x?.tur!=='teftis'").length-1,2,'idari bilgiler ayarı teftiş belgesini seçmemeli');
assert(/match \/oy_idariBilgiler\/\{id\}[\s\S]{0,120}yoneticiMi/.test(rd('firestore.rules')));
console.log('teftis: tamam');
