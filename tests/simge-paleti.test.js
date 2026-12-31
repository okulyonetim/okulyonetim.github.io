/* Simge paleti: her kodun dosyası var, yinelenmez; seçim sırası kişi > okul > yerleşik; geçersiz kod kullanılmaz. */
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const w={};w.window=w;vm.createContext(w);vm.runInContext(fs.readFileSync('js/core/simge-paleti.js','utf8'),w);
const kod=w.SimgePaleti.flatMap(([ad,l])=>l.map(([k,s])=>{assert(ad&&s.trim(),'Ad ve arama sözcüğü olmalı: '+k);return k}));
assert(kod.length>350,'Palet geniş olmalı: '+kod.length);assert.strictEqual(new Set(kod).size,kod.length,'Simge yinelenmemeli');
kod.forEach(k=>assert(fs.existsSync(`assets/tema/simge/${k}.webp`),'Dosya yok: '+k));
const nav=fs.readFileSync('js/core/app-nav.js','utf8');
for(const ad of ['SIMGE_SAYFA','SIMGE_MENU'])for(const [,k] of nav.match(new RegExp(ad+'=\\{(.*?)\\};'))[1].matchAll(/:'([^']+)'/g))assert(kod.includes(k),`Yerleşik simge palette de bulunmalı: ${k}`);
/* seçim sırası */
const i=nav.indexOf('const SIMGE_SAYFA='),j=nav.indexOf('/* Gerçekçi simge + çizgi simge',i),depo={},cfg={v:{}},uzak=[];
const g={AppConfig:{simgeler:()=>cfg.v,save:async p=>{cfg.v=p.simgeler}},KaPrefs:{remoteSet:o=>uzak.push(o)}};let admin=true;
const N=new Function('global','store','user','canPublishDefault','emitLayoutChanged','role',nav.slice(i,j)+';return{simge,menuSimge,simgeKod,simgeSec}')(g,{get:k=>depo[k]??null,set:(k,v)=>{depo[k]=v}},()=>({uid:'u1',admin}),()=>admin,()=>{},()=>'ogretmen');
(async()=>{
 const ilk=N.simgeKod('s:classes');assert(ilk);assert.strictEqual(N.simgeKod('m:benim'),'1f5c2');
 await N.simgeSec('s:classes','1f3eb',{herkes:true});assert.strictEqual(N.simgeKod('s:classes'),'1f3eb');assert.strictEqual(uzak.length,0);
 await N.simgeSec('s:classes','1f98b');assert.strictEqual(N.simgeKod('s:classes'),'1f98b');assert.strictEqual(cfg.v['s:classes'],'1f3eb');assert.strictEqual(JSON.parse(uzak[0].simgeler)['s:classes'],'1f98b');
 await N.simgeSec('s:classes','');assert.strictEqual(N.simgeKod('s:classes'),'1f3eb');
 await N.simgeSec('s:classes','../x');assert.strictEqual(N.simgeKod('s:classes'),'1f3eb','Geçersiz kod kaydedilmemeli');
 await N.simgeSec('s:classes','',{herkes:true});assert.strictEqual(N.simgeKod('s:classes'),ilk);
 admin=false;await assert.rejects(()=>N.simgeSec('s:classes','1f3eb',{herkes:true}));
 console.log('Simge paleti testleri geçti.')
})().catch(e=>{console.error(e);process.exit(1)});
