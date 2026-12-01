const fs=require('fs'),vm=require('vm'),assert=require('assert');
const src=fs.readFileSync('js/modules/school-live-status.js','utf8');
const store={};let geoCalls=0,fetchUrls=[];
const ls={};
const win={AppStore:{get:k=>store[k],set:(k,v)=>{store[k]=v},subscribe(){}},localStorage:{getItem:k=>ls[k]??null,setItem:(k,v)=>{ls[k]=v}},
 navigator:{onLine:true,geolocation:{getCurrentPosition(){geoCalls++}}},
 document:{querySelector(){return null},addEventListener(){},body:{classList:{add(){},remove(){}}}},
 addEventListener(){},dispatchEvent(){},CustomEvent:function(){},setInterval(){return 1},clearInterval(){},requestAnimationFrame:f=>f(),
 fetch:async u=>{fetchUrls.push(String(u));return{ok:true,json:async()=>({current:{temperature_2m:7,weather_code:1},hourly:{time:[]},daily:{time:[]}})}},
 console,Date,JSON,Promise,Number,String,Array,Math,Error,encodeURIComponent,AbortSignal};
win.global=win;win.window=win;
ls['koruk.weather.snapshot.v1']=JSON.stringify({temp:3,code:0,lat:38.6,lon:39.2,city:'',location:'Merkez',posAt:Date.now()-3600e3,updatedAt:Date.now()-3600e6});
vm.createContext(win);vm.runInContext(src,win);
// 1) önbellek senkron yerleşir (oturum/IndexedDB beklemeden)
assert.strictEqual(store['ui.weather']?.temp,3,'önbellek ilk boyamadan önce yerleşmeli');
(async()=>{
 await win.SchoolLiveStatus.refreshWeather();
 // 2) taze konum varken GPS beklenmez
 assert.strictEqual(geoCalls,0,'taze konum varken geolocation çağrılmamalı');
 assert(fetchUrls.some(u=>u.includes('latitude=38.6')),'kayıtlı koordinatla istek atılmalı');
 assert.strictEqual(store['ui.weather'].temp,7);
 assert(JSON.parse(ls['koruk.weather.snapshot.v1']).temp===7,'yeni veri localStorage a yazılmalı');
 console.log('weather-fast-start: OK');
})().catch(e=>{console.error(e);process.exit(1)});
