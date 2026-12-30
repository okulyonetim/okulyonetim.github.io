// Telefonun konumu hesaba yazılır, konum veremeyen bilgisayar onu kullanır; tema seçimi cihaz başınadır, istenirse ortaktır.
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const src=fs.readFileSync('js/modules/school-live-status.js','utf8'),gor=fs.readFileSync('js/core/gorunum.js','utf8');
const bulut={veri:null,fns:new Set(),yazma:0};
const prefs=()=>({remoteSet(o){bulut.yazma++;bulut.veri={...bulut.veri,...JSON.parse(JSON.stringify(o))};bulut.fns.forEach(f=>f(bulut.veri));return Promise.resolve()},remoteListen(fn){bulut.fns.add(fn);if(bulut.veri)fn(bulut.veri);return()=>{}}});
function cihaz(ua,geo,sehir=''){const store={'session.user':{uid:'u1'},'data.okulBilgileri':[{id:'ayarlar',il:'Elazığ'}]},ls={},urls=[];
 const w={AppStore:{get:k=>store[k],set:(k,v)=>{store[k]=v},subscribe(){}},AppConfig:{option:()=>sehir,get:()=>({})},KaPrefs:prefs(),localStorage:{getItem:k=>ls[k]??null,setItem:(k,v)=>{ls[k]=v}},navigator:{onLine:true,userAgent:ua,geolocation:{getCurrentPosition(ok,no){geo?ok({coords:{latitude:geo[0],longitude:geo[1]}}):no({code:1,message:'yok'})}}},
 document:{hidden:false,documentElement:{dataset:{},a:{},getAttribute(k){return this.a[k]??null},setAttribute(k,v){this.a[k]=v},toggleAttribute(){}},querySelector:()=>null,querySelectorAll:()=>[],addEventListener(){},body:{classList:{add(){},remove(){}}}},addEventListener(){},dispatchEvent(){},CustomEvent:function(){},setInterval:()=>1,clearInterval(){},requestAnimationFrame:f=>f(),
 fetch:async u=>{u=String(u);urls.push(u);return{ok:true,json:async()=>u.includes('geocoding')?{results:[{name:'Elazığ',admin1:'Elazığ',latitude:38.67,longitude:39.22}]}:u.includes('nominatim')?{address:{village:'Koruk',town:'Karakoçan'}}:{current:{temperature_2m:7,weather_code:1},hourly:{time:[]},daily:{time:[]}}}},console,Date,JSON,Promise,Number,String,Array,Math,Error,Set,encodeURIComponent,AbortSignal,setTimeout};
 w.global=w;w.window=w;vm.createContext(w);vm.runInContext(src,w);vm.runInContext(gor,w);return{w,store,ls,urls,hava:()=>store['ui.weather']}}
const bekle=()=>new Promise(r=>setTimeout(r,30));
(async()=>{
 const pc=cihaz('Mozilla/5.0 (Windows NT 10.0)',null);pc.w.SchoolLiveStatus.start();await bekle();
 assert.strictEqual(pc.hava().lat,38.67,'Telefon konumu yokken bilgisayar okulun ilini kullanmalı.');
 const tel=cihaz('Mozilla/5.0 (Linux; Android 14) Mobile',[38.9512,40.0338]);tel.w.SchoolLiveStatus.start();await bekle();
 assert.deepStrictEqual([bulut.veri.havaKonum.lat,bulut.veri.havaKonum.lon],[38.95,40.03],'Konum yaklaşık yazılmalı.');
 assert.strictEqual(pc.hava().lat,38.95,'Telefondan gelen konum açık bilgisayarda hemen kullanılmalı.');
 assert.strictEqual(pc.hava().location,'Koruk, Karakoçan');
 const n=bulut.yazma;await tel.w.SchoolLiveStatus.refreshWeather();assert.strictEqual(bulut.yazma,n,'Yer değişmediyse yeniden yazılmamalı.');
 const sehirli=cihaz('Mozilla/5.0 (Linux; Android 14) Mobile',[10,10],'Elazığ');sehirli.w.SchoolLiveStatus.start();await bekle();
 assert.strictEqual(sehirli.hava().lat,38.67);assert.strictEqual(bulut.yazma,n,'Şehir yazılıysa telefon konumu paylaşılmaz.');
 // tema
 const A=tel.w.Gorunum,B=pc.w.Gorunum;bulut.fns.add(A.uzakGeldi);bulut.fns.add(B.uzakGeldi);
 B.sec('zarif');A.sec('cam');assert.strictEqual(B.secim(),'zarif','Telefonda tema değişince bilgisayarınki değişmemeli.');
 await bekle();A.ortakSec(true);assert.strictEqual(B.secim(),'cam');await bekle();A.sec('klasik');assert.strictEqual(B.secim(),'klasik','Ortak tema açıkken seçim bütün cihazlara geçmeli.');
 A.ortakSec(false);A.sec('canli');assert.strictEqual(B.secim(),'klasik');
 console.log('hava-telefon-konumu: OK');process.exit(0);
})().catch(e=>{console.error(e);process.exit(1)});
