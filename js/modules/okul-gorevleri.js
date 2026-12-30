/* Koruk Asistan — Okul görevleri (tek kaynak)
 * "Bu işi kim yapacak?" sorusunu okulun güncel verisinden yanıtlar. Kişiler kayıtlara bağlıdır, ad listesi saklanmaz:
 *  sınıf rehber öğretmenleri → Sınıflar (sınıf öğretmeni) · zümre başkanları → Kurul ve Komisyonlar (Zümre Başkanları Kurulu)
 *  kulüp danışmanları → Sosyal Kulüpler · belirli gün/hafta görevlileri → Belirli Gün ve Haftalar
 *  idareciler → Okul Bilgileri (müdür) + öğretmen unvanı · kademe ve branş → öğretmen kartı · kurul/komisyon → üyeleri
 * Sınıf öğretmeni ya da kulüp danışmanı değişince görev kendiliğinden yeni kişiye geçer.
 * Kullananlar: tools.js (Kontrol Listeleri), dashboard.js (hatırlatmalar), muhatap-secici.js (evrak teslimi, tebliğ, evrak takibi).
 * Hedef: {gruplar:['rehber','brans:Matematik','kurul:<id>'], ekle:[öğretmenId], haric:[öğretmenId], adlar:{id:ad}}
 *  gruplar birleşimi + ekle − haric = görevli öğretmenler. adlar yalnız silinmiş kişilerin adını göstermek içindir. */
(function(global){
'use strict';
if(global.OkulGorevleri)return;

const rows=t=>{const v=global.AppStore?.data?.(t);return Array.isArray(v)?v:[]};
const norm=v=>String(v||'').toLocaleLowerCase('tr').normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/ı/g,'i').replace(/\s+/g,' ').trim();
const evet=v=>v===true||v===1||v==='on'||v==='true';
const egitimYili=(d=new Date())=>{const y=d.getFullYear();return d.getMonth()+1>=9?`${y}-${y+1}`:`${y-1}-${y}`};
const duzeyOf=v=>{const n=parseInt(String(v??'').trim(),10);return n>=1&&n<=8?n:0};
const kademeOf=n=>n>=1&&n<=4?'ilkokul':n>=5&&n<=8?'ortaokul':'';
const okul=()=>{const l=rows('okulBilgileri');return l.find(x=>x.id==='ayarlar')||l[0]||{}};
const sinifAdi=c=>String(c?.ad||c?.sinifAdi||c?.sinif||'').trim();
const sinifOgretmeni=c=>String(c?.sinifOgretmeniId||c?.rehberOgretmenId||c?.ogretmenId||'');
const yilOf=r=>String(r?.egitimOgretimYili||r?.egitimYili||r?.ogretimYili||r?.yil||'').trim();
/* Bu eğitim yılına ait kayıt varsa yalnız onlar; hiç yoksa (yıl alanı kullanılmıyorsa) hepsi. */
const guncel=list=>{const y=egitimYili(),cur=list.filter(r=>yilOf(r)===y);return cur.length?cur:list};
const listOf=v=>Array.isArray(v)?v.filter(Boolean).map(String):[];
const adSoyad=t=>t?(`${t.ad||''} ${t.soyad||''}`.trim()||String(t.adSoyad||'').trim()):'';

/* Okul tek kademeliyse kademe ayrımı yapılmaz (Okul Bilgileri → kademeler). */
function kademeler(){const l=okul().kademeler;if(!Array.isArray(l))return['ilkokul','ortaokul'];const k=l.filter(x=>x==='ilkokul'||x==='ortaokul');return k.length?k:['ilkokul','ortaokul']}
const ortakOkul=()=>kademeler().length>1;

const GRUPLAR=[
 {key:'herkes',ad:'Tüm öğretmenler',kisa:'Öğretmen',kaynak:'Öğretmenler sayfası'},
 {key:'ilkokul',ad:'İlkokul öğretmenleri',kisa:'İlkokul öğretmeni',kaynak:'Öğretmen kartı → fiilen çalıştığı okul',kademe:1},
 {key:'ortaokul',ad:'Ortaokul öğretmenleri',kisa:'Ortaokul öğretmeni',kaynak:'Öğretmen kartı → fiilen çalıştığı okul',kademe:1},
 {key:'rehber',ad:'Sınıf rehber öğretmenleri',kisa:'Sınıf rehber öğretmeni',kaynak:'Sınıflar → sınıf öğretmeni'},
 {key:'rehber-ilkokul',ad:'Sınıf öğretmenleri (1–4. sınıflar)',kisa:'Sınıf öğretmeni',kaynak:'Sınıflar → sınıf öğretmeni',kademe:1},
 {key:'rehber-ortaokul',ad:'Sınıf rehber öğretmenleri (5–8. sınıflar)',kisa:'Sınıf rehber öğretmeni',kaynak:'Sınıflar → sınıf öğretmeni',kademe:1},
 {key:'okuloncesi',ad:'Okul öncesi öğretmenleri',kisa:'Okul öncesi öğretmeni',kaynak:'Öğretmen kartı → branş',kademe:1},
 {key:'zumre',ad:'Zümre başkanları',kisa:'Zümre başkanı',kaynak:'Kurul ve Komisyonlar → Zümre Başkanları Kurulu'},
 {key:'kulup',ad:'Kulüp danışman öğretmenleri',kisa:'Kulüp danışmanı',kaynak:'Sosyal Kulüpler'},
 {key:'belirli',ad:'Belirli gün ve hafta görevlileri',kisa:'Belirli gün görevlisi',kaynak:'Belirli Gün ve Haftalar'},
 {key:'idareci',ad:'Müdür ve müdür yardımcıları',kisa:'İdareci',kaynak:'Okul Bilgileri ve öğretmen unvanı'}
];
const SABIT=Object.fromEntries(GRUPLAR.map(g=>[g.key,g]));

/* ── önbellek: kaynak diziler değişmedikçe üyelikler yeniden hesaplanmaz ── */
const KAYNAKLAR=['ogretmenler','siniflar','kurulKomisyonlar','sosyalKulupler','belirliGunler','okulBilgileri'];
let memo=null;
function durum(){
 const refs=KAYNAKLAR.map(rows);
 if(memo&&memo.refs.every((r,i)=>r===refs[i]))return memo;
 memo={refs,uyelik:new Map(),aktif:null};return memo;
}
function aktifOgretmenler(){
 const m=durum();if(m.aktif)return m.aktif;
 const seen=new Set();m.aktif=rows('ogretmenler').filter(t=>{const id=String(t?.id||'');if(!id||t.aktif===false||seen.has(id))return false;seen.add(id);return true});
 return m.aktif;
}
const ogretmenMap=()=>new Map(aktifOgretmenler().map(t=>[String(t.id),t]));

/* id → ayrıntı listesi (ör. sınıf adları, kulüp adları) */
function ekle(map,id,detay){id=String(id||'');if(!id)return;if(!map.has(id))map.set(id,[]);if(detay&&!map.get(id).includes(detay))map.get(id).push(detay)}
function idareciMi(t){const o=okul(),mudur=String(o.mudurId||o.mudirId||'');return!!t&&(String(t.id)===mudur||norm(t.unvan).includes('mudur'))}
function ogretmenKademeleri(t){
 const k=new Set(),il=evet(t.ilkokul),or=evet(t.ortaokul);
 if(il)k.add('ilkokul');if(or)k.add('ortaokul');if(k.size)return k;
 rows('siniflar').forEach(c=>{if(sinifOgretmeni(c)===String(t.id)){const x=kademeOf(duzeyOf(sinifAdi(c)||c.seviye));if(x)k.add(x)}});if(k.size)return k;
 const tek=kademeler();if(tek.length===1){k.add(tek[0]);return k}
 const b=norm(t.brans);if(b.includes('sinif ogretmen')||b.includes('okul oncesi'))k.add('ilkokul');else if(b)k.add('ortaokul');
 return k;
}
function zumreKurullari(){return guncel(rows('kurulKomisyonlar').filter(k=>{const n=norm(k.ad);return n.includes('zumre baskanlari')&&!n.includes('bolge')}))}
function hesapla(key){
 const map=new Map(),om=ogretmenMap();
 if(key==='herkes'){aktifOgretmenler().forEach(t=>ekle(map,t.id));return map}
 if(key==='ilkokul'||key==='ortaokul'){aktifOgretmenler().forEach(t=>{if(ogretmenKademeleri(t).has(key))ekle(map,t.id)});return map}
 if(key==='okuloncesi'){aktifOgretmenler().forEach(t=>{if(/okul oncesi|ana ?sinifi/.test(norm(t.brans)))ekle(map,t.id)});return map}
 if(key==='rehber'||key==='rehber-ilkokul'||key==='rehber-ortaokul'){
  const want=key==='rehber'?'':key.slice(7);
  rows('siniflar').slice().sort((a,b)=>sinifAdi(a).localeCompare(sinifAdi(b),'tr',{numeric:true})).forEach(c=>{const tid=sinifOgretmeni(c);if(!tid)return;if(want&&kademeOf(duzeyOf(sinifAdi(c)||c.seviye))!==want)return;ekle(map,tid,sinifAdi(c))});
  return map;
 }
 if(key==='zumre'){
  /* Zümre Başkanları Kurulu'nun asıl üyeleri; kurulu yöneten müdür zümre başkanı sayılmaz. */
  zumreKurullari().forEach(k=>{(Array.isArray(k.asilUyeler)?k.asilUyeler:[]).forEach(m=>{if(m&&m.tur!=='ogrenci'&&m.id)ekle(map,m.id,String(om.get(String(m.id))?.brans||'').trim())});const bas=om.get(String(k.baskanId||''));if(bas&&!idareciMi(bas))ekle(map,bas.id,String(bas.brans||'').trim())});
  return map;
 }
 if(key==='kulup'){guncel(rows('sosyalKulupler')).forEach(k=>{const ids=Array.isArray(k.ogretmenIdler)?k.ogretmenIdler:[k.ogretmenId,k.danismanOgretmenId];ids.filter(Boolean).forEach(id=>ekle(map,id,String(k.ad||k.kulupAdi||'').trim()))});return map}
 if(key==='belirli'){guncel(rows('belirliGunler')).forEach(k=>{const ids=Array.isArray(k.ogretmenIdler)?k.ogretmenIdler:[k.ogretmenId];ids.filter(Boolean).forEach(id=>ekle(map,id,String(k.ad||'').trim()))});return map}
 if(key==='idareci'){const o=okul(),mudur=String(o.mudurId||o.mudirId||'');if(mudur)ekle(map,mudur,'Okul müdürü');aktifOgretmenler().forEach(t=>{if(norm(t.unvan).includes('mudur'))ekle(map,t.id,String(t.unvan).trim())});return map}
 if(key.startsWith('brans:')){const b=norm(key.slice(6));aktifOgretmenler().forEach(t=>{if(b&&norm(t.brans)===b)ekle(map,t.id)});return map}
 if(key.startsWith('kurul:')){const k=rows('kurulKomisyonlar').find(x=>String(x.id)===key.slice(6));if(!k)return map;if(k.baskanId)ekle(map,k.baskanId,'başkan');(Array.isArray(k.asilUyeler)?k.asilUyeler:[]).forEach(m=>{if(m&&m.tur!=='ogrenci'&&m.id)ekle(map,m.id)});return map}
 return map;
}
/* Grup üyeleri — yalnız etkin öğretmen kaydı olanlar. */
function uyeler(key){
 const m=durum();if(m.uyelik.has(key))return m.uyelik.get(key);
 const om=ogretmenMap(),raw=hesapla(String(key||'')),out=new Map();
 raw.forEach((d,id)=>{if(om.has(id))out.set(id,d)});
 m.uyelik.set(key,out);return out;
}

/* ── grup adları ── */
function kurulBul(id){return rows('kurulKomisyonlar').find(x=>String(x.id)===String(id))||null}
function grupAdi(key){
 key=String(key||'');if(SABIT[key])return SABIT[key].ad;
 if(key.startsWith('brans:'))return`${key.slice(6)} öğretmenleri`;
 if(key.startsWith('kurul:')){const k=kurulBul(key.slice(6));return k?`${k.ad||'Kurul'} üyeleri`:'Silinmiş kurul'}
 return key;
}
function grupKisa(key){
 key=String(key||'');if(SABIT[key])return SABIT[key].kisa;
 if(key.startsWith('brans:'))return`${key.slice(6)} öğretmeni`;
 if(key.startsWith('kurul:')){const k=kurulBul(key.slice(6));return k?String(k.ad||'Kurul'):'Kurul'}
 return key;
}
function grupKaynak(key){
 key=String(key||'');if(SABIT[key])return SABIT[key].kaynak;
 if(key.startsWith('brans:'))return'Öğretmen kartı → branş';
 if(key.startsWith('kurul:'))return'Kurul ve Komisyonlar';
 return'';
}
function branslar(){const c=new Map();aktifOgretmenler().forEach(t=>{const b=String(t.brans||'').trim();if(!b)return;const k=norm(b);if(!c.has(k))c.set(k,{ad:b,sayi:0});c.get(k).sayi++});return[...c.values()].sort((a,b)=>a.ad.localeCompare(b.ad,'tr'))}
function kurullar(){const y=egitimYili(),l=rows('kurulKomisyonlar').filter(k=>k?.id&&k.ad),cur=l.filter(k=>!yilOf(k)||yilOf(k)===y);return(cur.length?cur:l).slice().sort((a,b)=>String(a.ad).localeCompare(String(b.ad),'tr'))}
/* Seçilebilir bütün gruplar ve canlı kişi sayıları. tur: sabit | brans | kurul */
function gruplar(){
 const ortak=ortakOkul();
 return[
  ...GRUPLAR.filter(g=>ortak||!g.kademe).map(g=>({key:g.key,ad:g.ad,kaynak:g.kaynak,tur:'sabit',sayi:uyeler(g.key).size})),
  ...branslar().map(b=>({key:'brans:'+b.ad,ad:`${b.ad} öğretmenleri`,kaynak:'Öğretmen kartı → branş',tur:'brans',sayi:uyeler('brans:'+b.ad).size})),
  ...kurullar().map(k=>({key:'kurul:'+k.id,ad:String(k.ad),kaynak:'Kurul ve Komisyonlar',tur:'kurul',sayi:uyeler('kurul:'+k.id).size}))
 ];
}

/* ── hedef ── */
/* Eski maddeler (hedefTip: herkes | ilkokul | ortaokul | ozel) okunurken yeni biçime çevrilir. */
function normalize(src){
 const h=src&&typeof src==='object'?(src.hedef&&typeof src.hedef==='object'?src.hedef:null):null;
 if(h)return{gruplar:[...new Set(listOf(h.gruplar))],ekle:[...new Set(listOf(h.ekle))],haric:[...new Set(listOf(h.haric))],adlar:h.adlar&&typeof h.adlar==='object'?{...h.adlar}:{}};
 const tip=String(src?.hedefTip||'herkes');
 if(tip==='ozel')return{gruplar:[],ekle:listOf(src?.hedefOgretmenIdler),haric:[],adlar:src?.hedefOgretmenAdlari&&typeof src.hedefOgretmenAdlari==='object'?{...src.hedefOgretmenAdlari}:{}};
 return{gruplar:[tip==='ilkokul'||tip==='ortaokul'?tip:'herkes'],ekle:[],haric:[],adlar:{}};
}
function ad(id,yedek=''){const t=rows('ogretmenler').find(x=>String(x?.id||'')===String(id||''));const n=adSoyad(t);return n||String(yedek||'').trim()||'Silinmiş öğretmen'}
const detayMetni=d=>!d.length?'':d.length<=3?d.join(', '):`${d.slice(0,3).join(', ')} +${d.length-3}`;
/* Görevli öğretmenler: [{id, ad, brans, nedenler:['Sınıf rehber öğretmeni · 3/A', …]}] ada göre sıralı. */
function cozumle(hedef){
 const h=normalize({hedef}),om=ogretmenMap(),haric=new Set(h.haric),out=new Map();
 const push=(id,neden)=>{if(haric.has(id)||!om.has(id))return;if(!out.has(id))out.set(id,[]);if(neden&&!out.get(id).includes(neden))out.get(id).push(neden)};
 h.gruplar.forEach(key=>uyeler(key).forEach((d,id)=>{const kisa=grupKisa(key),det=detayMetni(d);push(id,key==='herkes'?'':det?`${kisa} · ${det}`:kisa)}));
 h.ekle.forEach(id=>push(String(id),h.gruplar.length?'Ayrıca eklendi':'Elle seçildi'));
 return[...out.entries()].map(([id,nedenler])=>{const t=om.get(id);return{id,ad:adSoyad(t)||'İsimsiz öğretmen',brans:String(t?.brans||'').trim(),nedenler}}).sort((a,b)=>a.ad.localeCompare(b.ad,'tr'));
}
function kapsar(hedef,tid){
 if(!tid)return false;tid=String(tid);const h=normalize({hedef});
 if(h.haric.includes(tid))return false;if(h.ekle.includes(tid))return true;
 return h.gruplar.some(key=>uyeler(key).has(tid));
}
function nedenler(hedef,tid){return cozumle(hedef).find(x=>x.id===String(tid))?.nedenler||[]}
/* "Sınıf rehber öğretmenleri + 2 kişi · 1 hariç" */
function etiket(hedef){
 const h=normalize({hedef}),parts=h.gruplar.map(grupAdi);
 let s=parts.join(' + ');
 if(h.ekle.length)s=s?`${s} + ${h.ekle.length} kişi`:h.ekle.map(id=>ad(id,h.adlar[id])).join(', ');
 if(h.haric.length)s+=`${s?' · ':''}${h.haric.length} kişi hariç`;
 return s||'Kimse seçilmedi';
}
/* Hedefteki boş gruplar: veri girilmemişse nereye bakılacağını söylemek için. */
function bosGruplar(hedef){return normalize({hedef}).gruplar.filter(k=>!uyeler(k).size).map(k=>({key:k,ad:grupAdi(k),kaynak:grupKaynak(k)}))}
/* Eski sürümlerin okuyabilmesi için hedefin o anki karşılığı. */
function uyumlu(hedef){
 const h=normalize({hedef});
 if(!h.ekle.length&&!h.haric.length&&h.gruplar.length===1&&['herkes','ilkokul','ortaokul'].includes(h.gruplar[0]))return{hedefTip:h.gruplar[0],hedefOgretmenIdler:[],hedefOgretmenAdlari:{}};
 const list=cozumle(h);return{hedefTip:'ozel',hedefOgretmenIdler:list.map(x=>x.id),hedefOgretmenAdlari:Object.fromEntries(list.map(x=>[x.id,x.ad]))};
}

/* ── madde metninden öneri ── */
const ONERILER=[
 [/zumre/,'zumre'],
 [/kulup|toplum hizmet/,'kulup'],
 [/belirli gun|belirli hafta/,'belirli'],
 [/rehber|sinif ogretmen|sube ogretmenler kurulu|\bsok\b|veli toplanti|veli gorusme|veli iletisim|veli bilgi|oturma plan|sinif listesi|sinif kural|ogrenci tanima|risk harita|devamsizlik|sosyal medya veli|sinif defter|kaynastirma|sinif ici/,'rehber'],
 [/ilkokul|1\s*[-–]\s*4\.?\s*sinif/,'ilkokul'],
 [/ortaokul|5\s*[-–]\s*8\.?\s*sinif/,'ortaokul']
];
function oner(metin){
 const n=norm(metin);if(!n)return'';
 for(const [re,key] of ONERILER.slice(0,3))if(re.test(n))return key;
 for(const b of branslar()){const k=norm(b.ad);if(k.length>=5&&!k.includes('sinif ogretmen')&&n.includes(k))return'brans:'+b.ad}
 for(const [re,key] of ONERILER.slice(3))if(re.test(n))return ortakOkul()||!SABIT[key]?.kademe?key:'';
 return'';
}


global.OkulGorevleri={GRUPLAR,KAYNAKLAR,gruplar,grupAdi,grupKisa,grupKaynak,uyeler,normalize,cozumle,kapsar,nedenler,etiket,bosGruplar,uyumlu,oner,ad,kademeleri:id=>{const t=ogretmenMap().get(String(id));return t?[...ogretmenKademeleri(t)]:[]},ortakOkul,idareciMi:id=>idareciMi(ogretmenMap().get(String(id))),ogretmenler:()=>aktifOgretmenler().slice(),egitimYili,norm};
})(window);
