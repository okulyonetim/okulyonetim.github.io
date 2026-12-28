/* Koruk Asistan — TYMM ilkokul ölçekleri çekirdeği
 * DOM'suz saf mantık: katalog arama, form başlıkları, puan kaydı (kısa metin), ortalama/düzey, ilerleme.
 * Ekran: tymm-olcek.js · Çıktı: tymm-olcek-print.js · Katalog: data/tymm/{sinif}.json (scripts/tymm-pdf-katalog.py üretir)
 *
 * Puan kaydı: bir derste her öğrenci için her form tek bir kısa metindir; her ölçüt bir hane (0 boş, 1–4 puan).
 * Örnek: puanlar['tema-1']['ogr7']='3402'. Ölçüt sırası katalogdaki sıradır (kodlar bir formda tekrar edebilir).
 */
(function(global){
'use strict';
if(global.TymmCore)return;

const SURUM=1;
const PUANLAR=[{n:1,ad:'Geliştirilmeli'},{n:2,ad:'Yeterli'},{n:3,ad:'İyi'},{n:4,ad:'Çok İyi'}];
const DONEMLER=[{n:1,ad:'1. Dönem'},{n:2,ad:'2. Dönem'}];
const SINIFLAR=[1,2,3,4];

const str=(v,n=200)=>String(v??'').trim().slice(0,n);
const pad=n=>String(n).padStart(2,'0');
function isoDay(d=new Date()){return`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`}
/* Eğitim öğretim yılı: Ağustos'tan itibaren yeni yıl sayılır. */
function schoolYear(d=new Date()){const y=d.getFullYear(),m=d.getMonth();return m>=7?`${y}-${y+1}`:`${y-1}-${y}`}
/* Dönem: Eylül–Ocak 1. dönem, Şubat–Haziran 2. dönem. */
function currentTerm(d=new Date()){const m=d.getMonth();return m>=1&&m<=7?2:1}

/* ── sınıf / öğrenci ── */
function gradeOf(v){const m=String(v??'').match(/\d+/),n=m?Number(m[0]):0;return n>=1&&n<=12?n:0}
function classGrade(c){return gradeOf(c?.seviye)||gradeOf(c?.ad??c?.sinifAdi??c?.sinif)}
function classLabel(c){return str(c?.ad??c?.sinifAdi??c?.sinif,40)}
function branchOf(label){const m=String(label??'').match(/(?:^|[\s\d\-/.])([A-ZÇĞİÖŞÜ])\s*$/i);return m?m[1].toLocaleUpperCase('tr'):''}
/* Yalnız 1–4. sınıflar; kademe bilgisi olmayan sınıf adından anlaşılır. */
const isPrimary=c=>{const g=classGrade(c);return g>=1&&g<=4};
function studentName(v){return str(v?.ogrenciAdi||v?.adSoyad||[v?.ad,v?.soyad].filter(Boolean).join(' ')||'Öğrenci',120)}
function studentNo(v){return str(v?.ogrenciNo??v?.no,20)}
function sortStudents(list){
 return[...list].sort((a,b)=>{
  const an=Number(studentNo(a))||0,bn=Number(studentNo(b))||0;
  if(an!==bn&&an&&bn)return an-bn;
  if(!an!==!bn)return an?-1:1;
  return studentName(a).localeCompare(studentName(b),'tr');
 });
}

/* ── katalog ── */
const termOf=(cat,donem)=>cat?.donemler?.[String(donem)]||null;
const coursesOf=(cat,donem)=>termOf(cat,donem)?.dersler||[];
const courseOf=(cat,donem,key)=>coursesOf(cat,donem).find(d=>d.key===key)||null;
const formOf=(course,key)=>course?.formlar?.find(f=>f.key===key)||null;
const criteriaCount=course=>(course?.formlar||[]).reduce((n,f)=>n+f.olcutler.length,0);

/* Ekran başlığı: {etiket:'1. Tema', ad:'MÜZİK DİLİ', parca:'Dinleme · 1/2'} */
function formLabel(f){
 const no=f.no||0;
 let etiket='';
 if(f.tur==='tema')etiket=no?`${no}. Tema`:'Tema';
 else if(f.tur==='ünite')etiket=no?`${no}. Ünite`:'Ünite';
 else if(f.tur==='alan')etiket=`${f.harf||no}. Öğrenme Alanı`;
 else if(f.tur==='konu')etiket=`${no}. Konu`;
 const parca=f.parca?[f.parcaAd?capital(f.parcaAd):'',`${f.parca[0]}/${f.parca[1]}`].filter(Boolean).join(' · '):'';
 return{etiket,ad:f.ad,parca,alt:f.alt||''};
}
function capital(s){const t=String(s||'').toLocaleLowerCase('tr');return t.charAt(0).toLocaleUpperCase('tr')+t.slice(1)}
function formText(f){const l=formLabel(f);return[l.etiket,l.ad,l.parca].filter(Boolean).join(' · ')}
/* Basılı form başlığı, MEB gözlem formundaki yazımla. */
function printTitle(f){
 const no=f.no||0,q=t=>`“${t}”`;
 let h;
 if(f.tur==='tema')h=no?`${no}. TEMA ${q(f.ad)}`:`${q(f.ad)} TEMASI`;
 else if(f.tur==='ünite')h=no?`${no}. ÜNİTE ${q(f.ad)}`:`${q(f.ad)} ÜNİTESİ`;
 else if(f.tur==='alan')h=`${f.harf||no}. ÖĞRENME ALANI ${q(f.ad)}`;
 else if(f.tur==='konu')h=`${no}. KONU ${q(f.ad)}`;
 else h=f.ad;
 const parts=[h];
 if(f.parcaAd)parts.push(f.parcaAd);
 if(f.alt)parts.push(f.alt);
 let t=parts.join(' – ')+' – GÖZLEM FORMU';
 if(f.parca)t+=` (${f.parca[0]}/${f.parca[1]})`;
 if(f.not)t+=` (${f.not})`;
 return t;
}

/* ── puan kaydı ── */
const safe=v=>String(v??'').replace(/[^\w.-]+/g,'_').slice(0,80);
function docId({sahipUid,sinifId,yil,donem,ders}){return['tymm',safe(sahipUid),safe(sinifId),safe(yil),String(donem),safe(ders)].join('.')}
function blank(ctx={}){
 const d={
  surum:SURUM,sahipUid:str(ctx.sahipUid,80),sinifId:str(ctx.sinifId,80),sinifAd:str(ctx.sinifAd,40),
  sinif:gradeOf(ctx.sinif)||gradeOf(ctx.sinifAd),sube:str(ctx.sube,10),yil:str(ctx.yil,12)||schoolYear(),
  donem:Number(ctx.donem)===2?2:1,ders:str(ctx.ders,40),puanlar:{},olusturma:ctx.olusturma||new Date().toISOString(),guncelleme:ctx.guncelleme||''
 };
 d.id=str(ctx.id,200)||docId(d);
 return d;
}
/* Kayıtlı dosyayı okur: bozuk haneleri ayıklar, katalog değiştiyse uzunluğu ölçüt sayısına getirir. */
function normalize(raw,course){
 const d=blank({...raw,sahipUid:raw?.sahipUid,id:raw?.id});
 d.olusturma=str(raw?.olusturma,40)||d.olusturma;d.guncelleme=str(raw?.guncelleme,40);
 const src=raw?.puanlar&&typeof raw.puanlar==='object'?raw.puanlar:{};
 for(const f of course?.formlar||[]){
  const byStudent=src[f.key];if(!byStudent||typeof byStudent!=='object')continue;
  const n=f.olcutler.length,out={};
  for(const [ogr,v] of Object.entries(byStudent)){
   const s=String(v??'').replace(/[^0-4]/g,'0').slice(0,n).padEnd(n,'0');
   if(/[1-4]/.test(s))out[ogr]=s;
  }
  if(Object.keys(out).length)d.puanlar[f.key]=out;
 }
 if(!course)d.puanlar=src;
 return d;
}
const cells=(d,f,ogr)=>{const s=d?.puanlar?.[f.key]?.[ogr];return s&&s.length===f.olcutler.length?s:'0'.repeat(f.olcutler.length)};
function score(d,f,ogr,i){return Number(cells(d,f,ogr)[i])||0}
function store(d,f,ogr,s){
 if(/[1-4]/.test(s)){(d.puanlar[f.key]??={})[ogr]=s}
 else if(d.puanlar[f.key]){delete d.puanlar[f.key][ogr];if(!Object.keys(d.puanlar[f.key]).length)delete d.puanlar[f.key]}
}
function setScore(d,f,ogr,i,v){
 const n=f.olcutler.length;if(!(i>=0&&i<n))return d;
 const p=[...cells(d,f,ogr)];p[i]=String(Math.max(0,Math.min(4,Number(v)||0)));store(d,f,ogr,p.join(''));return d;
}
function fillRow(d,f,ogr,v){store(d,f,ogr,String(Math.max(0,Math.min(4,Number(v)||0))).repeat(f.olcutler.length));return d}
function fillColumn(d,f,ogrIds,i,v){for(const o of ogrIds)setScore(d,f,o,i,v);return d}
function clearForm(d,f,ogrIds){
 if(!ogrIds){delete d.puanlar[f.key];return d}
 for(const o of ogrIds)store(d,f,o,'');
 return d;
}

/* ── ortalama ve düzey ── */
/* Ortalamanın ondalığı 0,5 ve üstüyse üst düzey, altıysa kendi düzeyi (tam sayı hesabıyla, kayan nokta hatası olmaz). */
function level(sum,count){
 if(!count)return 0;
 const base=Math.floor(sum/count),rest=sum-base*count;
 return Math.max(1,Math.min(4,base+(rest*2>=count?1:0)));
}
const levelName=n=>PUANLAR.find(p=>p.n===n)?.ad||'';
function avgText(sum,count){
 if(!count)return'';
 return(Math.round(sum/count*100)/100).toLocaleString('tr-TR',{minimumFractionDigits:0,maximumFractionDigits:2});
}
function rowSummary(d,f,ogr){
 const s=cells(d,f,ogr);let sum=0,count=0;
 for(const ch of s){const n=Number(ch);if(n){sum+=n;count++}}
 const total=f.olcutler.length,lv=level(sum,count);
 return{dolu:count,toplam:total,tam:count===total,ort:count?sum/count:null,ortMetin:avgText(sum,count),duzey:lv,duzeyAd:levelName(lv)};
}
function formProgress(d,f,ogrIds){
 let dolu=0;for(const o of ogrIds)for(const ch of cells(d,f,o))if(ch!=='0')dolu++;
 return{dolu,toplam:ogrIds.length*f.olcutler.length};
}
function courseProgress(d,course,ogrIds){
 let dolu=0,toplam=0;
 for(const f of course?.formlar||[]){const p=formProgress(d,f,ogrIds);dolu+=p.dolu;toplam+=p.toplam}
 return{dolu,toplam,yuzde:toplam?Math.round(dolu/toplam*100):0};
}
/* Sütun ortalaması (ölçütün sınıf ortalaması). */
function columnAverage(d,f,ogrIds,i){
 let sum=0,count=0;for(const o of ogrIds){const n=score(d,f,o,i);if(n){sum+=n;count++}}
 return{ort:count?sum/count:null,ortMetin:avgText(sum,count),say:count};
}

/* ── ortaokul (5–8): formlar yıllık plandan ──
 * Temanın süreç bileşenleri (a, b, c…) ölçüt olur, kodu öğrenme çıktısından gelir: SB.5.1.1.a. Bileşen yazılmamışsa çıktının kendisi ölçüttür.
 * Dönem planın hafta tarihinden bulunur; bir formda en çok EN_COK_OLCUT ölçüt olur, fazlası parçalara bölünür. */
/* TYMM 2024-2025'te 1. ve 5. sınıfta başladı, her yıl bir üst sınıfa geçer: 4 ve 8. sınıflar 2027-2028'de. */
const isScaleClass=(c,yil)=>{const g=classGrade(c);return g>=1&&g<=8&&Number(String(yil).split('-')[0])>=2024+(g-1)%4};
const EN_COK_OLCUT=12;
const KOD=/(?<![\p{L}\d.])([A-ZÇĞİÖŞÜ]\p{L}{0,7}\d{0,2}(?:(?:\.| (?=\d+\.))[A-ZÇĞİÖŞÜ0-9]{1,6}){2,})\.?(?=\s|$|:|[A-ZÇĞİÖŞÜ][a-zçğıöşü])/gu;
const duz=v=>String(v??'').replace(/\s+/g,' ').trim();
/* Plan hücresindeki tırnak, birleşik harf ve satır sonu tiresi ölçüte taşınmaz. */
const temizMetin=v=>duz(String(v??'').normalize('NFKC').replace(/["“”]/g,'').replace(/(\p{L})- (\p{Ll})/gu,'$1$2')).replace(KOD,'').replace(/\s*\p{Lu}[\p{L} ]{2,25}:$/u,'').replace(/\s*(?:SINAV HAFTASI|Sınav Haftası|OKUL TEMELLİ PLANLAMA).*$/,'').trim();
const temaAdi=v=>duz(String(v??'').replace(/(?:SINAV HAFTASI|Sınav Haftası)(?:\s+[\d\s–-]+[A-ZÇĞİÖŞÜa-zçğıöşü]+)?/g,'').replace(/OKUL TEMELLİ PLANLAMA\*?/g,'').replace(/["“”*]/g,''));
/* SB.5.2.1 → 2. tema. Koddan tema numarası çıkmayan derslerde plandaki tema yazısı kullanılır. */
const temaNumarasi=kod=>Number(String(kod).match(/^[^.]+\.\d+\.(\d+)\.\d+/)?.[1])||0;
const enSik=m=>[...m].sort((a,b)=>b[1]-a[1])[0]?.[0]||'';
/* Koddaki numara ancak plandaki tema yazısıyla tutarlıysa tema numarasıdır (eski programda aynı sıra beceriyi gösterir). */
function kodTemayiGosteriyor(satirlar,anahtarOf){
 const m=new Map();let tema='',toplam=0;
 for(const r of satirlar){
  const d={};for(const[k,v]of Object.entries(r.degerler||{}))d[anahtarOf(k)]=v;
  tema=temaAdi(satirTemasi(d))||tema;
  for(const k of satirCiktisi(d).matchAll(KOD)){const no=temaNumarasi(k[1]);if(!no||!tema)continue;if(!m.has(no))m.set(no,new Map());m.get(no).set(tema,(m.get(no).get(tema)||0)+1);toplam++}
 }
 return toplam>0&&[...m.values()].reduce((a,x)=>a+Math.max(...x.values()),0)>=toplam*.6;
}
const slug=v=>String(v).toLocaleLowerCase('tr').replace(/ç/g,'c').replace(/ğ/g,'g').replace(/ı/g,'i').replace(/ö/g,'o').replace(/ş/g,'s').replace(/ü/g,'u').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,50);
function satirOlcutleri(ciktiMetni,surecMetni){
 const cikti=duz(ciktiMetni),kodlar=[...cikti.matchAll(KOD)];
 const metinler=kodlar.map((m,i)=>temizMetin(cikti.slice(m.index+m[0].length,kodlar[i+1]?.index??cikti.length)));
 const parcalar=duz(String(surecMetni??'').replace(/["“”]/g,' ')).split(/(?:^|\s)([a-zçğ])\)\s*/);
 const out=[];let sira=0,onceki='';
 for(let i=1;i<parcalar.length;i+=2){
  const harf=parcalar[i],metin=temizMetin(parcalar[i+1]);
  if(!metin)continue;
  if(harf==='a'&&onceki&&sira<kodlar.length-1)sira++;
  onceki=harf;
  out.push({kod:kodlar[sira]?`${kodlar[sira][1]}.${harf}`:harf,metin});
 }
 return out.length?out:kodlar.map((m,i)=>({kod:m[1],metin:metinler[i]})).filter(o=>o.metin);
}
/* Ayrı çıktı sütunu olmayan planlarda (Türkçe: dinleme, konuşma, okuma, yazma) her kodun bileşenleri kendi başlığının altındadır. */
function hucreOlcutleri(metin){
 const t=duz(metin),kodlar=[...t.matchAll(KOD)];
 return kodlar.flatMap((m,i)=>{const bolum=t.slice(m.index,kodlar[i+1]?.index??t.length);return satirOlcutleri(bolum,/(?:^|\s)a\)/.test(bolum)?bolum:'')});
}
const BECERI=/^(dinleme|konusma|okuma|yazma)/;
function satirCiktisi(d){return duz(d.ogrenme_ciktilari||d.kazanimlar||d.kazanim)}
const satirTemasi=d=>d.unite_tema||Object.entries(d).find(([k,v])=>/unite|^tema|ogrenme.?alani/.test(k)&&temaAdi(v))?.[1];
const satirDonemi=(r,i,n)=>{const m=Number(String(r.baslangic||'').split('-')[1]);return m?(m>=2&&m<=8?2:1):(i<n/2?1:2)};
/* planlar: [{dersAdi,satirlar}] (ders başına tek plan); anahtarOf: okulun sütun kimliğini alan adına çevirir. */
function planKatalogu(planlar,sinif,yil,anahtarOf=k=>k){
 const cat={sinif,yil,donemler:{1:{dersler:[]},2:{dersler:[]}}};
 for(const plan of planlar){
  const satirlar=plan.satirlar||[],temalar=new Map(),adlar=new Map(),nolar=new Map();let tema='',sonCikti='',temaNo=0;
  const kodlaTema=kodTemayiGosteriyor(satirlar,anahtarOf);
  satirlar.forEach((r,i)=>{
   const d={};for(const[k,v]of Object.entries(r.degerler||{}))d[anahtarOf(k)]=v;
   tema=temaAdi(satirTemasi(d))||tema;
   /* Çıktı hücresi boş bırakılan devam haftaları bir önceki çıktıya aittir. */
   const hucre=satirCiktisi(d);if([...hucre.matchAll(KOD)].length)sonCikti=hucre;
   const donem=satirDonemi(r,i,satirlar.length);
   const beceriler=sonCikti?[]:Object.entries(d).filter(([k])=>BECERI.test(k)).flatMap(([,v])=>hucreOlcutleri(v));
   for(const o of sonCikti?satirOlcutleri(sonCikti,d.surec_becerileri||d.surec_bilesenleri):beceriler){
    const no=kodlaTema?temaNumarasi(o.kod):0,anahtar=no?'t'+no:slug(tema);if(!anahtar)continue;
    if(!nolar.has(anahtar))nolar.set(anahtar,no||++temaNo);
    if(!adlar.has(anahtar))adlar.set(anahtar,new Map());
    if(tema)adlar.get(anahtar).set(tema,(adlar.get(anahtar).get(tema)||0)+1);
    const k=`${donem}|${anahtar}`;
    if(!temalar.has(k))temalar.set(k,{donem,anahtar,olcutler:new Map()});
    const l=temalar.get(k).olcutler,metin=o.metin.toLocaleLowerCase('tr'),id=o.kod.includes('.')?o.kod:metin;
    if(!l.has(id)&&![...l.values()].some(x=>x.metin.toLocaleLowerCase('tr')===metin))l.set(id,o);
   }
  });
  /* Süreç bileşeni yazılmış bir çıktı, bileşensiz haftasında ayrıca ölçüt olmaz. */
  const bilesenli=new Set([...temalar.values()].flatMap(t=>[...t.olcutler.values()].map(o=>o.kod.match(/^(.+)\.[a-zçğ]$/)?.[1]).filter(Boolean)));
  for(const t of temalar.values())for(const[id,o]of t.olcutler)if(bilesenli.has(o.kod))t.olcutler.delete(id);
  for(const donem of[1,2]){
   const formlar=[];
   for(const t of temalar.values()){
    if(t.donem!==donem||!t.olcutler.size)continue;
    const l=[...t.olcutler.values()],n=Math.ceil(l.length/EN_COK_OLCUT),boy=Math.ceil(l.length/n);
    for(let p=0;p<n;p++)formlar.push({key:`p-${t.anahtar}${n>1?'-'+(p+1):''}`,tur:/sosyal/i.test(plan.dersAdi)?'alan':'tema',no:nolar.get(t.anahtar),ad:(enSik(adlar.get(t.anahtar))||plan.dersAdi).toLocaleUpperCase('tr'),...(n>1?{parca:[p+1,n]}:{}),olcutler:l.slice(p*boy,(p+1)*boy)});
   }
   if(formlar.length)cat.donemler[donem].dersler.push({key:'plan-'+slug(plan.dersAdi),ad:plan.dersAdi,formlar});
  }
 }
 return cat;
}

global.TymmCore={isScaleClass,planKatalogu,
 SURUM,PUANLAR,DONEMLER,SINIFLAR,schoolYear,currentTerm,isoDay,
 gradeOf,classGrade,classLabel,branchOf,isPrimary,studentName,studentNo,sortStudents,
 termOf,coursesOf,courseOf,formOf,criteriaCount,formLabel,formText,printTitle,capital,
 docId,blank,normalize,score,setScore,fillRow,fillColumn,clearForm,cells,
 level,levelName,avgText,rowSummary,formProgress,courseProgress,columnAverage
};
})(typeof window!=='undefined'?window:globalThis);
