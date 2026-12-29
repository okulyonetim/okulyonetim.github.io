/* RSS taraması: koleksiyonun tamamı okunmaz, yalnız beslemedeki maddeler ve süresi dolanlar sorgulanır. */
const assert=require('assert'),Module=require('module'),y=Module._load;
Module._load=(n,...a)=>n==='firebase-admin'?{}:y(n,...a);
const r=require('../scripts/rss-fetch.js');
const gun=n=>new Date(Date.now()-n*864e5).toISOString();
const kayit=Object.fromEntries(Array.from({length:500},(_,i)=>['h'+i,{kaynakAdi:'A',link:'l'+i,guid:'g'+i,baslik:'b'+i,tarih:gun(i<4?40:5)}]));
kayit.b1={kaynakAdi:'B',link:'l10',guid:'',baslik:'x',tarih:gun(2)};
let okunan=0;const silinen=[];
const db={collection:()=>({get(){throw new Error('Koleksiyonun tamamı okunmamalı')},where:(alan,op,d)=>({async get(){
  const docs=Object.entries(kayit).filter(([,v])=>op==='in'?(assert(d.length<=30),d.includes(v[alan])):typeof v[alan]===typeof d&&v[alan]<d).map(([id,v])=>({id,ref:id,data:()=>v}));okunan+=docs.length;return{docs}}})}),
  batch:()=>({delete:x=>silinen.push(x),async commit(){}})};
(async()=>{
  assert.equal(await r.eskiHaberleriTemizle(db),4);assert.deepEqual(silinen,['h0','h1','h2','h3']);
  const m=await r.mevcutKayitlariBul(db,'A',[{link:'l10',guid:'g10',baslik:'b10'},{link:'yeni',guid:'g20',baslik:'?'},{link:'yeni2',guid:'',baslik:'b30'},{link:'yok',guid:'yok',baslik:'yok'}]);
  assert.deepEqual(m.map(x=>x.link).sort(),['l10','l20','l30'],'Link, guid ve başlık eşleşmesi bulunmalı; başka kaynağın kaydı sayılmamalı.');
  assert(okunan<=8,'Okuma sayısı eşleşen kayıt kadar olmalı: '+okunan);
  assert(r.kotaDolduMu({code:8})&&r.kotaDolduMu(new Error('8 RESOURCE_EXHAUSTED: Quota exceeded.'))&&!r.kotaDolduMu(new Error('ağ')));
  console.log('RSS kota sözleşmesi başarılı.');
})().catch(e=>{console.error(e);process.exit(1)});
