// Okul Asistanı: doğru kişiye, doğru zamanda, tek konu; yanıtlanan konu yeniden sorulmaz.
const fs=require('fs'),assert=require('assert'),C=require('../js/modules/okul-asistani-core.js');
const seg=[];let t=8*3600+1800;for(let i=1;i<=7;i++){seg.push({type:'lesson',period:i,start:t,end:t+2400});t+=2400;if(i<7){seg.push({type:'break',start:t,end:t+600});t+=600}}
const son=seg.at(-1).end;
function durumu(now){const s=now.getHours()*3600+now.getMinutes()*60;if([0,6].includes(now.getDay()))return{mode:'weekend',segments:seg};const x=seg.find(x=>s>=x.start&&s<x.end);return x?{mode:x.type,period:x.period,segments:seg}:{mode:s>=son?'after':'before',segments:seg}}
function ctx(z,o={},y={}){const now=new Date(z);return{now,st:durumu(now),tid:'t1',rol:'ogretmen',admin:false,izinli:false,durum:id=>y[id]||'',kapali:[],acilan:[],nobetler:[],dersler:[],tumDersler:[],haftalar:[],sinavlar:[],analizler:null,oturma:null,sinifim:[],belirli:[],evraklar:[],idare:null,yenilikler:[],oneriler:[],acilir:()=>true,...o}}
const id=l=>l.map(a=>a.id);
/* nöbet */
const nb=[{id:'n1',tarih:'2026-10-14',yer:'Bahçe',dolu:false}];
assert.deepStrictEqual(id(C.adaylar(ctx('2026-10-14T08:00',{nobetler:nb}))),['nobet:2026-10-14']);
assert.deepStrictEqual(id(C.adaylar(ctx('2026-10-14T15:30',{nobetler:nb}))),['defter:n1'],'Defter yalnız derslerden sonra sorulur.');
assert.deepStrictEqual(id(C.adaylar(ctx('2026-10-15T08:00',{nobetler:nb}))),['defter:n1'],'Yanıtlanmayan defter ertesi sabah sorulur.');
assert.deepStrictEqual(C.adaylar(ctx('2026-10-15T08:00',{nobetler:[{...nb[0],dolu:true}]})),[]);
assert.deepStrictEqual(C.adaylar(ctx('2026-10-14T08:00',{nobetler:nb,izinli:true})),[],'İzinliyken sessiz.');
/* kazanım: art arda aynı ders tek soru */
const d=[{saat:1,sinif:'6/A',ders:'Matematik'},{saat:2,sinif:'6/A',ders:'Matematik'},{saat:4,sinif:'7/B',ders:'Matematik'}],g='2026-10-14';
assert.strictEqual(C.bloklar(d,seg).length,2);
assert.deepStrictEqual(C.adaylar(ctx(`${g}T09:12`,{dersler:d})),[],'Blok sürerken sorulmaz.');
let a=C.adaylar(ctx(`${g}T10:05`,{dersler:d}))[0];assert.strictEqual(a.id,`kaz:${g}:1`);assert(a.baslik.startsWith('6/A dersiniz bitti'));
assert.deepStrictEqual(C.adaylar(ctx(`${g}T10:05`,{dersler:d},{[`kaz:${g}:1`]:'bitti'})),[]);
a=C.adaylar(ctx(`${g}T15:30`,{dersler:d}))[0];assert.strictEqual(a.secim.length,2,'Gün sonunda kalanlar tek balonda.');
assert.deepStrictEqual(C.adaylar(ctx(`${g}T15:30`,{dersler:d,kapali:['kazanimGun']})),[]);
assert.deepStrictEqual(C.adaylar(ctx('2026-10-17T10:05',{dersler:d})),[],'Hafta sonu sorulmaz.');
/* yazılı haftası */
const h=[{donem:'1. Dönem',sira:'1. Yazılı',bas:'2026-10-19',bit:'2026-10-30'}],td=[...d,{saat:1,sinif:'5/A',ders:'Beden Eğitimi ve Spor'},{saat:2,sinif:'2/A',ders:'Matematik'}];
a=C.adaylar(ctx(`${g}T12:00`,{haftalar:h,tumDersler:td}))[0];assert.strictEqual(a.satirlar.length,2,'Beden eğitimi ve 2. sınıf sorulmaz.');
a=C.adaylar(ctx(`${g}T12:00`,{haftalar:h,tumDersler:td,sinavlar:[{id:'s',ders:'Matematik',siniflar:'6-A',tarih:'2026-10-20',donem:'1. Dönem',yaziliSirasi:'1. Yazılı',ogretmenId:'t1'}]}))[0];
assert(a.baslik.includes('7/B Matematik')&&a.dugmeler[0].on.tarih==='2026-10-19','Tarihi girilen sınıf bir daha sorulmaz.');
assert.deepStrictEqual(C.adaylar(ctx('2026-10-05T12:00',{haftalar:h,tumDersler:td})),[],'Haftaya on günden çok varken sorulmaz.');
assert.deepStrictEqual(C.adaylar(ctx('2026-11-02T12:00',{haftalar:h,tumDersler:td})),[]);
assert.strictEqual(C.adaylar(ctx(`${g}T12:00`,{admin:true}))[0].id.split(':')[0],'haftagir');
/* sınav analizi */
const sv=[{id:'s1',ders:'Matematik',sinif:'6/A',tarih:'2026-10-09',donem:'1. Dönem',yaziliSirasi:'1. Yazılı',ogretmenId:'t1'}];
assert.deepStrictEqual(C.adaylar(ctx(`${g}T12:00`,{sinavlar:sv})),[],'Analizler yüklenmeden sorulmaz.');
assert.deepStrictEqual(id(C.adaylar(ctx(`${g}T12:00`,{sinavlar:sv,analizler:[]}))),['analiz:s1']);
assert.deepStrictEqual(C.adaylar(ctx(`${g}T12:00`,{sinavlar:sv,analizler:[{sinifAd:'6-A',ders:'Matematik',donem:1,yazili:1}]})),[]);
/* belirli gün, oturma planı, idare */
const b={id:'b1',ad:'Kızılay Haftası',bas:'2026-10-19',bit:'2026-10-23',yapildi:false,teslim:false};
assert.deepStrictEqual(id(C.adaylar(ctx(`${g}T12:00`,{belirli:[b]}))),['bgo:b1']);
assert.deepStrictEqual(C.adaylar(ctx('2026-10-21T12:00',{belirli:[b]})),[]);
assert.deepStrictEqual(id(C.adaylar(ctx('2026-10-26T12:00',{belirli:[b]}))),['bgs:b1']);
assert.deepStrictEqual(C.adaylar(ctx('2026-10-26T12:00',{belirli:[{...b,teslim:true}]})),[]);
const s5=[{id:'c1',ad:'5/A',ogrenci:24}];
assert.deepStrictEqual(C.adaylar(ctx(`${g}T12:00`,{sinifim:s5})),[],'Plan bilgisi gelmeden sorulmaz.');
assert.deepStrictEqual(id(C.adaylar(ctx(`${g}T12:00`,{sinifim:s5,oturma:new Set()}))),['oturma:2026-2027:1:c1']);
assert.deepStrictEqual(C.adaylar(ctx(`${g}T12:00`,{sinifim:s5,oturma:new Set(['c1'])})),[]);
assert.strictEqual(C.adaylar(ctx(`${g}T15:30`,{idare:{defter:['Derya Erdoğan'],dersler:null,teslim:[]}}))[0].satirlar.length,1);
/* sıkmama kuralları */
const l=C.adaylar(ctx(`${g}T12:00`,{belirli:[b],oneriler:[{sayfa:'x',ad:'X',metin:'',simge:'1'}]})),sec=o=>C.sec(l,{derste:false,anaSayfa:true,sonGosterim:0,bugunSayi:0,haftaKesif:0,now:new Date(`${g}T12:00`),...o});
assert.strictEqual(sec({}).konu,'belirli');assert.strictEqual(sec({derste:true}),null);assert.strictEqual(sec({anaSayfa:false}),null);assert.strictEqual(sec({bugunSayi:3}),null);
assert.strictEqual(sec({now:new Date(`${g}T22:30`)}),null);assert.strictEqual(sec({sonGosterim:new Date(`${g}T11:55`).getTime()}),null);
const kl=C.adaylar(ctx(`${g}T12:00`,{oneriler:[{sayfa:'x',ad:'X',metin:'',simge:'1'}]}));
assert.strictEqual(C.sec(kl,{derste:false,anaSayfa:true,sonGosterim:0,bugunSayi:0,haftaKesif:2,now:new Date(`${g}T12:00`)}),null,'Öneri haftada en fazla iki kez.');
/* bağlantılar */
const ui=fs.readFileSync('js/modules/okul-asistani.js','utf8'),dash=fs.readFileSync('js/modules/dashboard.js','utf8'),kural=fs.readFileSync('firestore.rules','utf8'),nav=fs.readFileSync('js/core/app-nav.js','utf8');
assert(!/db\.collection|onSnapshot|localStorage/.test(ui)&&ui.includes('KaPrefs?.remoteSet'),'Yanıtlar kişisel tercih belgesinde eşitlenir.');
assert(dash.includes('OkulAsistani?.basla()')&&!dash.includes('openReminderPopup'),'Eski hatırlatma penceresi kalmamalı.');
assert(kural.includes("hasOnly(['defterDolduruldu', 'guncellenmeTarihi', 'updatedAt'])")&&kural.includes("hasOnly(['ogretmenTeslim', 'guncellenmeTarihi', 'updatedAt'])"),'Öğretmen kendi defter ve teslim işaretini yazabilmeli.');
const w={};new Function('window',fs.readFileSync('js/modules/okul-asistani-veri.js','utf8'))(w);
[...w.OkulAsistaniVeri.YENILIKLER,...w.OkulAsistaniVeri.ONERILER].forEach(x=>{assert(!x.sayfa||nav.includes(`['${x.sayfa}',`),`Menüde olmayan sayfa: ${x.sayfa}`);assert(fs.existsSync(`assets/tema/simge/${x.simge}.webp`),`Simge yok: ${x.simge}`)});
console.log('okul-asistani: OK');

/* rozet: bugün ertelenen ve hâlâ tamamlanmayan konular */
{
  const l=[{id:'defter:n1',konu:'defter'},{id:'yazili:2026-2027:1-1',konu:'yazili'},{id:'kazg:2026-10-14',konu:'kazanimGun'},{id:'kesif:gezi',konu:'kesif'}],e=(...x)=>C.ertelenenler(l,x).map(a=>a.id);
  assert.deepStrictEqual(e(),[]);assert.deepStrictEqual(e('defter:n1','defter:eski'),['defter:n1'],'Tamamlanan (listeden düşen) sayılmaz.');
  assert.deepStrictEqual(e('yazili:2026-2027:1-1:6a|matematik'),['yazili:2026-2027:1-1']);assert.deepStrictEqual(e('kaz:2026-10-14:1'),['kazg:2026-10-14']);assert.deepStrictEqual(e('kesif:gezi'),[]);
}
