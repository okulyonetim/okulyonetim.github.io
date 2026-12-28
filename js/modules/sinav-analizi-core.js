/* Koruk Asistan — Sınav Analizi çekirdeği (DOM'suz saf mantık): puan dağıtımı, not yapıştırma, istatistik, yıllık plandan kazanım listesi. */
(function(global){
'use strict';
if(global.SinavAnaliziCore)return;

/* Sekme türleri: ders süzgeci, başarı sınırı ve dinleme/konuşma sütunları. Sınav puanı: yazılı %50 + dinleme %25 + konuşma %25. */
const YABANCI=/ingilizce|almanca|fransizca|arapca|yabanci dil|english/,TURKCE=/turkce/;
const TURLER={
 genel:{sekme:'Genel',ad:'Sınav Analizi',sinir:50,beceri:false,ders:null},
 dil:{sekme:'Dil',ad:'Dil Dersleri Sınav Analizi',sinir:50,beceri:false,ders:YABANCI},
 turkce:{sekme:'Türkçe (70)',ad:'Türkçe Sınav Analizi (70)',sinir:70,beceri:false,ders:TURKCE},
 dk:{sekme:'Dil Dinleme-Konuşma',ad:'Dil Dinleme-Konuşma Sınav Analizi',sinir:50,beceri:true,ders:YABANCI},
 tdk:{sekme:'Türkçe Dinleme-Konuşma',ad:'Türkçe Dinleme-Konuşma Sınav Analizi',sinir:70,beceri:true,ders:TURKCE}
};
const sinavPuani=(yazili,d,k)=>d===null||k===null?null:yuvarla(yazili*.5+d*.25+k*.25);

const sayi=v=>{const s=String(v??'').trim().replace(',','.');if(!s)return null;const n=Number(s);return Number.isFinite(n)?n:null};
const yuvarla=(n,k=2)=>Math.round(n*10**k)/10**k;
const toplam=l=>yuvarla(l.reduce((a,b)=>a+(Number(b)||0),0));
const ortalama=l=>l.length?l.reduce((a,b)=>a+b,0)/l.length:0;

/* 100 puanı n soruya tam sayılarla böler (ör. 7 soru: 15,15,14,14,14,14,14). */
function esitPuanlar(n,tam=100){
 n=Math.max(1,Math.min(40,Math.round(Number(n)||10)));
 const b=Math.floor(tam/n),k=tam-b*n;
 return Array.from({length:n},(_,i)=>b+(i<k?1:0));
}

/* Aynı tohum aynı dağıtımı verir; "Yeniden dağıt" tohumu değiştirir. */
function rastgele(tohum){
 let h=2166136261;for(const c of String(tohum)){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}
 return()=>{h+=0x6D2B79F5;let t=Math.imul(h^h>>>15,1|h);t^=t+Math.imul(t^t>>>7,61|t);return((t^t>>>14)>>>0)/4294967296};
}
/* Toplam notu sorulara dağıtır: her soru 0…soru puanı arasında kalır, satır toplamı nota eşittir. */
function dagit(not,puanlar,tohum=''){
 const max=puanlar.map(p=>Math.max(0,Number(p)||0)),tam=toplam(max);
 const hedef=Math.max(0,Math.min(tam,sayi(not)??0));
 if(!tam)return max.map(()=>0);
 if(hedef===tam)return max.slice();
 const r=rastgele(tohum),oran=hedef/tam,oynama=Math.min(oran,1-oran);
 const s=max.map(m=>Math.max(0,Math.min(m,Math.round(m*(oran+(r()-.5)*2*oynama)))));
 const sira=max.map((_,i)=>[r(),i]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]);
 let fark=yuvarla(hedef-toplam(s));
 for(let tur=0;Math.abs(fark)>0.001&&tur<1000;tur++){
  const i=sira[tur%sira.length];
  const adim=fark>0?Math.min(1,fark,max[i]-s[i]):-Math.min(1,-fark,s[i]);
  if(adim){s[i]=yuvarla(s[i]+adim);fark=yuvarla(fark-adim)}
 }
 return s;
}

/* Yapıştırılan liste: her satırda okul numarası ve not ("G" ya da "Girmedi" = sınava girmedi).
 * Tek notlu sayfada son değer nottur; dinleme/konuşma sayfasında numaradan sonraki ilk üç değer yazılı, dinleme, konuşmadır. */
function notlariAyikla(metin,ogrenciler,beceri=false){
 const numara=new Map(ogrenciler.filter(o=>o.no).map(o=>[String(Number(o.no)),o.id]));
 const sonuc={},eslesmeyen=[];
 const gecerli=x=>{const n=sayi(x);return n!==null&&n>=0&&n<=100?n:null};
 for(const satir of String(metin||'').split(/\r?\n/)){
  const p=satir.trim().split(/[\t; ]+/).filter(Boolean);if(!p.length)continue;
  const i=p.findIndex((x,k)=>/^\d+$/.test(x)&&numara.has(String(Number(x)))&&k<p.length-1);
  let kayit=null;
  if(i>=0){
   const son=p[p.length-1];
   if(/^(g|girmedi)$/i.test(son))kayit={girmedi:true};
   else if(beceri){
    const n=p.slice(i+1).filter(x=>sayi(x)!==null).slice(0,3).map(gecerli);
    if(n.length===3&&n.every(v=>v!==null))kayit={not:n[0],dinleme:n[1],konusma:n[2]};
   }else if(gecerli(son)!==null)kayit={not:gecerli(son)};
  }
  if(kayit)sonuc[numara.get(String(Number(p[i])))]=kayit;else eslesmeyen.push(satir.trim());
 }
 return{sonuc,eslesmeyen};
}

/* Bir öğrencinin soru puanları girilmiş mi? Boş hücre 0 sayılır, hiç puanı olmayan öğrenci hesaba katılmaz. */
const puanliMi=k=>!!k&&!k.girmedi&&Array.isArray(k.p)&&k.p.some(v=>sayi(v)!==null);

const DILIMLER=[['0-49',0],['50-59',50],['60-69',60],['70-84',70],['85-100',85]];
const ayiricilikAdi=d=>d>=.4?'Çok iyi':d>=.3?'İyi':d>=.2?'Geliştirilmeli':'Zayıf';

/* sorular:[{puan,kazanim}], ogrenciler:[{id,ad,no}], kayitlar:{id:{girmedi,p:[]}} */
function analiz(sorular,ogrenciler,kayitlar,sinir=50,beceri=false){
 const giren=[],girmeyen=[],eksik=[];
 for(const o of ogrenciler){
  const k=kayitlar[o.id];
  if(k?.girmedi){girmeyen.push(o);continue}
  if(!puanliMi(k)){eksik.push(o);continue}
  const p=sorular.map((s,i)=>Math.max(0,Math.min(Number(s.puan)||0,sayi(k.p[i])??0)));
  const t=toplam(p),d=sayi(k.dinleme),kn=sayi(k.konusma),puan=beceri?sinavPuani(t,d,kn):t;
  giren.push({...o,p,toplam:t,dinleme:d,konusma:kn,puan,gecti:puan!==null&&puan>=sinir});
 }
 const hesap=giren.filter(x=>x.puan!==null),n=hesap.length,notlar=hesap.map(x=>x.puan),ort=ortalama(notlar);
 const sapma=n>1?Math.sqrt(notlar.reduce((a,x)=>a+(x-ort)**2,0)/(n-1)):0;
 const adSira=(a,b)=>String(a.ad).localeCompare(String(b.ad),'tr');
 const sirali=hesap.slice().sort((a,b)=>b.puan-a.puan||adSira(a,b));
 /* Soru analizi yazılı puanına göredir. */
 const yazSirali=giren.slice().sort((a,b)=>b.toplam-a.toplam||adSira(a,b)),yn=giren.length;
 /* Ayırıcılık: üst %27 ile alt %27'nin soru ortalamaları farkı / soru puanı; 6 öğrenciden azında hesaplanmaz. */
 const g=yn>=6?Math.max(2,Math.round(yn*.27)):0,ust=yazSirali.slice(0,g),alt=yazSirali.slice(yn-g);
 const soru=sorular.map((s,i)=>{
  const max=Number(s.puan)||0,d=giren.map(x=>x.p[i]),o=ortalama(d);
  const ayir=g&&max?yuvarla((ortalama(ust.map(x=>x.p[i]))-ortalama(alt.map(x=>x.p[i])))/max):null;
  return{no:i+1,puan:max,kazanim:String(s.kazanim||'').trim(),ortalama:yuvarla(o),basari:max?yuvarla(o/max*100,1):0,
   tam:d.filter(v=>max&&v===max).length,sifir:d.filter(v=>v===0).length,ayiricilik:ayir};
 });
 const grup=new Map();
 soru.forEach(s=>{
  if(!s.kazanim)return;
  const x=grup.get(s.kazanim)||{kazanim:s.kazanim,sorular:[],max:0,ort:0};
  x.sorular.push(s.no);x.max+=s.puan;x.ort+=s.ortalama;grup.set(s.kazanim,x);
 });
 const kazanimlar=[...grup.values()].map(x=>({kazanim:x.kazanim,sorular:x.sorular,basari:x.max?yuvarla(x.ort/x.max*100,1):0})).sort((x,y)=>kazanimKodu(x.kazanim).localeCompare(kazanimKodu(y.kazanim),'tr',{numeric:true}));
 const gecen=hesap.filter(x=>x.gecti).length;
 const ortOf=k=>yuvarla(ortalama(giren.map(x=>x[k]).filter(v=>v!==null)));
 const beceriEksik=beceri?giren.filter(x=>x.puan===null):[];
 const dagilim=DILIMLER.map(([ad,alt_],i)=>({ad,say:notlar.filter(v=>v>=alt_&&(i===DILIMLER.length-1||v<DILIMLER[i+1][1])).length}));
 return{giren,girmeyen,eksik,beceriEksik,sirali,soru,kazanimlar,dagilim,
  beceri:beceri?{yazili:ortOf('toplam'),dinleme:ortOf('dinleme'),konusma:ortOf('konusma')}:null,
  ozet:{mevcut:ogrenciler.length,giren:n,girmeyen:girmeyen.length,gecen,kalan:n-gecen,basari:n?yuvarla(gecen/n*100,1):0,
   ortalama:yuvarla(ort),sapma:yuvarla(sapma),enYuksek:n?Math.max(...notlar):0,enDusuk:n?Math.min(...notlar):0}};
}

/* Rapordaki ek analizler: ortanca, ortalamanın üstü/altı, başarı düzeyleri ve kazanım bazında destek gereken öğrenciler. */
function ekAnaliz(a,sorular,sinir=50){
 const hesap=a.giren.filter(x=>x.puan!==null),p=hesap.map(x=>x.puan).sort((x,y)=>x-y),n=p.length;
 const ortanca=n?yuvarla(n%2?p[(n-1)/2]:(p[n/2-1]+p[n/2])/2):0;
 const orta=Math.max(sinir,70);
 const duzeyler=[
  {ad:'Çok iyi',aralik:'85-100',ton:'cokiyi',l:hesap.filter(x=>x.puan>=85&&x.puan>=sinir)},
  {ad:'İyi',aralik:`${orta}-84`,ton:'iyi',l:hesap.filter(x=>x.puan>=orta&&x.puan<85)},
  ...(sinir<70?[{ad:'Orta',aralik:`${sinir}-69`,ton:'orta',l:hesap.filter(x=>x.puan>=sinir&&x.puan<70)}]:[]),
  {ad:'Desteklenmeli',aralik:`0-${sinir-1}`,ton:'zayif',l:hesap.filter(x=>x.puan<sinir)}
 ];
 const telafi=a.kazanimlar.map(k=>{
  const max=k.sorular.reduce((t,no)=>t+(Number(sorular[no-1]?.puan)||0),0);
  return{...k,ogrenciler:a.giren.filter(x=>max&&k.sorular.reduce((t,no)=>t+x.p[no-1],0)/max<.5)};
 });
 const sirali=a.soru.slice().sort((x,y)=>y.basari-x.basari||x.no-y.no),adet=Math.min(3,Math.floor(sirali.length/2));
 return{ortanca,ustunde:p.filter(v=>v>=a.ozet.ortalama).length,altinda:p.filter(v=>v<a.ozet.ortalama).length,duzeyler,telafi,
  kolay:sirali.slice(0,adet),zor:sirali.slice(sirali.length-adet).reverse()};
}

const tr=n=>String(n).replace('.',',');
/* "FB.5.1.1. Güneş'in…" → "FB.5.1.1"; kodu olmayan kazanım kısaltılır. */
const BAS_KOD=/^\s*(\p{Lu}\p{L}{0,7}\d{0,2}(?:(?:\.| (?=\d))[\p{Lu}0-9]{1,6}){2,})\.?(?=\s|$|\p{Lu}\p{Ll})/u;
const kazanimKodu=m=>{const s=String(m||'').trim();return s.match(BAS_KOD)?.[1]||(s.length>40?s.slice(0,38).trim()+'…':s)};
function degerlendirme(a,sinir=50){
 const o=a.ozet;if(!o.giren)return'';
 const beceriMetni=a.beceri?`Yazılı ortalaması ${tr(a.beceri.yazili)}, dinleme ortalaması ${tr(a.beceri.dinleme)}, konuşma ortalaması ${tr(a.beceri.konusma)} olmuştur.`:'';
 const c=[`Sınava ${o.giren} öğrenci girmiş${o.girmeyen?`, ${o.girmeyen} öğrenci girmemiştir`:'tir'}. Sınıf ortalaması ${tr(o.ortalama)}, en yüksek puan ${tr(o.enYuksek)}, en düşük puan ${tr(o.enDusuk)} olmuştur.`,
  `${tr(sinir)} ve üzeri puan alan öğrenci sayısı ${o.gecen}, başarı oranı %${tr(o.basari)}'dir.`];
 if(o.giren>1)c.push(o.sapma>=20?`Standart sapma ${tr(o.sapma)} olduğundan öğrenciler arasındaki başarı farkı yüksektir; destek gerektiren öğrencilerle ek çalışma yapılacaktır.`:`Standart sapma ${tr(o.sapma)} olup sınıfın başarı düzeyi birbirine yakındır.`);
 if(beceriMetni)c.push(beceriMetni);
 const zayifK=a.kazanimlar.filter(k=>k.basari<50),zayifS=a.soru.filter(s=>s.basari<50);
 if(zayifK.length)c.push(`Başarının %50'nin altında kaldığı kazanımlar tekrar edilecektir: ${[...new Set(zayifK.map(k=>kazanimKodu(k.kazanim)))].join(', ')}.`);
 else if(zayifS.length)c.push(`Başarının %50'nin altında kaldığı ${zayifS.map(s=>s.no+'.').join(', ')} ${zayifS.length>1?'sorular':'soru'} sınıfta yeniden çözülecektir.`);
 else c.push('Bütün sorularda başarı %50 ve üzerindedir.');
 return c.join(' ');
}

/* ── yıllık plandan kazanım listesi ── */
const CIKTI=['ogrenme_ciktilari','kazanim'];
const KOD=/(?=(?:^|\s)\p{Lu}{1,5}(?:\.[\p{Lu}]{1,3})?\.\d+\.\d+(?:\.\d+)*\.?\s)/u;
const bol=m=>String(m||'').split(/\n+/).flatMap(s=>s.split(KOD)).map(s=>s.replace(/\s+/g,' ').trim()).filter(s=>s.length>3);
/* satirlar[].degerler anahtarını başlık anahtarına çevirmek için anahtarOf verilir. Dönüş: [{tema, ciktilar:[]}] (plan sırasıyla). */
function planKazanimlari(plan,anahtarOf=k=>k){
 const temalar=new Map(),gorulen=new Set();let tema='';
 for(const r of plan?.satirlar||[]){
  const d={};for(const[k,v]of Object.entries(r.degerler||{}))d[anahtarOf(k)]=v;
  tema=String(d.unite_tema||'').replace(/\s+/g,' ').trim()||tema;
  for(const c of CIKTI)for(const x of bol(d[c])){
   const k=x.toLocaleLowerCase('tr');if(gorulen.has(k))continue;gorulen.add(k);
   if(!temalar.has(tema))temalar.set(tema,[]);temalar.get(tema).push(x);
  }
 }
 return[...temalar].map(([t,ciktilar])=>({tema:t,ciktilar}));
}

global.SinavAnaliziCore={TURLER,sinavPuani,sayi,toplam,esitPuanlar,dagit,notlariAyikla,puanliMi,analiz,ekAnaliz,kazanimKodu,degerlendirme,ayiricilikAdi,planKazanimlari};
})(typeof window!=='undefined'?window:globalThis);
