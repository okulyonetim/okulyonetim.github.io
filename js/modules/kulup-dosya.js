/* Koruk Asistan — Sosyal Kulüpler: Word çıktıları ve A4 önizleme
 * Kulübe özel evraklar (iç tüzük, yıllık plan, toplum hizmeti, aylık raporlar, veli izin belgesi, kulübün toplantı tutanakları) kulübün kendi dosyasıdır
 * (assets/kulup/{id}/*.docx; içerik ve görünüm kulüpten geldiği gibi); diğerleri ortak şablondur (assets/kulup/sablon/*.docx). Kulübün hangi evrakları olduğu
 * paketin "evraklar" listesindedir. Hepsinde okul, danışman, müdür, üye sayısı… {{ALAN}} olarak uygulamadan doldurulur; tekrarlanan satırlar
 * OgretmenDosyasiCore.satirCogalt ile çoğaltılır. Dönem / yıl sonu ay özetleri ve hazır değerlendirme metinleri data/kulup/{id}.json'dan, öğretmenin yazdıkları
 * (katılım, sonuç, tarihler, görevler) kulüp durumundan gelir. Çıktı A4; her sayfada üst/alt boşluk ≥15 mm.
 * Önizleme: doldurulmuş Word belgesi WordOnizleme ile A4 kâğıda çevrilir (ReportEngine önizlemesi: düzenle, yazdır / PDF, Word). Uygulamadan gelen değerler
 * önizlemede [data-sablon-veri] olarak işaretlidir; belge şablonuna kişisel bilgi girmez.
 */
(function(global){
'use strict';
if(global.KulupDosya)return;

const KOK='./assets/kulup/';
const K=()=>global.KulupCore,O=()=>global.OgretmenDosyasiCore,W=()=>global.WordOnizleme;

/* Evrak başına Word dosyası. kulube: kulübün kendi dosyası (assets/kulup/{id}/…); değilse ortak şablon (assets/kulup/sablon/…). gruplar: çoğaltılan satır türleri. */
const SABLON={
 tuzuk:{dosya:'tuzuk.docx',kulube:true},
 plan:{dosya:'yillik-plan.docx',kulube:true},
 toplum:{dosya:'toplum-hizmeti.docx',kulube:true},
 tutanak:{dosya:'tutanak.docx'},
 uyeler:{dosya:'uye-listesi.docx',gruplar:[['UYE']]},
 veli:{dosya:'veli-izin.docx',kulube:true},
 aylik:{dosya:'aylik-rapor.docx',kulube:true},
 donem:{dosya:'donem-sonu.docx',gruplar:[['ISL']]},
 yil:{dosya:'yil-sonu.docx',gruplar:[['ISL']]},
 denetleme:{dosya:'denetleme.docx'}
};
const BELGELER=K().BELGELER.map(b=>({...b,...SABLON[b.k]}));
const belge=k=>BELGELER.find(b=>b.k===k)||null;

/* ── evrak başına alanlar ──
 * b = { okul, il, ilce, mudur, yil, danismanlar, kulup, uyeler, durum, paket, kademe }
 * girdi = { aylar: ['EYLÜL'…], donem: 1|2, toplanti: 'basi'|'ikinci'|'sonu', ogrenciler: 'uyeler'|'bos' } */
function hazirla(kod,b,girdi={}){
 const bl=belge(kod);if(!bl)throw new Error('Evrak bulunamadı.');
 const k=K(),paket=b.paket||null;
 if(bl.katalog&&!paket)throw new Error('Bu kulübün hazır evrakları henüz eklenmedi.');
 if(bl.katalog&&!k.evrakVar(paket,kod))throw new Error(`Bu kulübün ${bl.ad.toLocaleLowerCase('tr')} evrakı yok.`);
 const ortak=k.ortakDegerler(b,O()),d=b.durum,al=a=>k.deger(d,a);
 const cikti={bl,v:ortak,satirlar:null,gruplar:bl.gruplar,donustur:null,bolumler:null,ek:'',etiket:''};   // ek: dosya adına, etiket: önizleme başlığına
 switch(kod){
  case 'tutanak':{
   /* Kulübün kendi toplantıları varsa seçilen toplantının dilekçe + tutanak + katılımcı imza çizelgesi; yoksa ortak toplantı tutanağı. */
   if(k.kulubunToplantilari(paket)){
    const t=k.TOPLANTILAR.find(x=>x.k===girdi.toplanti)||k.TOPLANTILAR[0];
    cikti.bl={...bl,ad:t.belge,dosya:t.dosya,kulube:true};cikti.gruplar=[['IMZ']];
    Object.assign(cikti.v,k.toplantiDegerleri(t,b.yil,d));cikti.satirlar=k.imzaSatirlari(b.uyeler||[]);
    break;
   }
   Object.assign(cikti.v,{TOPLANTI_NO:al('toplantiNo')||'1',TARIH:k.gunAy(al('toplantiTarihi'))||k.NOKTA,SAAT:al('toplantiSaati')||'……:……',YER:al('toplantiYeri')||'Okul'});break;
  }
  case 'plan':{const p=k.planSecimi(paket,b.kademe);cikti.bl={...bl,dosya:p.dosya};if(p.kademe)cikti.ek=cikti.etiket=k.baslikHarfi(p.kademe);break}   // kademeye özel plan varsa onun dosyası
  case 'uyeler':cikti.satirlar=k.uyeSatirlari(b.uyeler||[]);break;
  case 'veli':{
   /* Üyeler için: her öğrenciye bir sayfa (sınıf, numara, ad öğrenci kaydından); boş belge: tek sayfa, noktalı. */
   const liste=b.uyeler||[];
   if(girdi.ogrenciler==='uyeler'){
    if(!liste.length)throw new Error('Bu kulübe kayıtlı öğrenci yok; boş belgeyi indirin.');
    cikti.bolumler=liste.map(u=>({v:{...cikti.v,...k.veliOgrencisi(u)}}));cikti.ek='Uyeler';cikti.etiket=`${liste.length} öğrenci`;
   }else Object.assign(cikti.v,k.VELI_BOS);
   break;
  }
  case 'aylik':{
   const secim=(girdi.aylar||[]).map(a=>(paket.aylar||[]).indexOf(a));
   if(secim.some(i=>i<0))throw new Error('Seçilen ay için rapor bulunamadı.');
   const onayYok=al('mudurOnay')!=='1';   // müdür onay ve imza bölümü isteğe bağlı; varsayılan: yok
   const tarihler=(paket.aylar||[]).map(a=>{const t=al(`aylikTarih:${a}`);return t?k.gunAy(t):''});
   cikti.donustur=(xml,yaz)=>{if(onayYok)xml=k.onaySil(xml);xml=k.raporTarihleri(xml,tarihler,yaz);return secim.length?k.bolumSec(xml,secim):xml};
   if(secim.length===1){cikti.ek=girdi.aylar[0];cikti.etiket=k.baslikHarfi(girdi.aylar[0])}
   break;
  }
  case 'donem':case 'yil':{
   const donem=kod==='donem'?(girdi.donem===2?2:1):0,onEk=kod==='yil'?'y':`d${donem}`;
   const aylar=(paket.yilSonu?.aylar?.length?paket.yilSonu.aylar:paket.donemSonu?.aylar||[]).filter(a=>kod==='yil'||k.DONEM_AYLARI[donem].includes(a.ay));
   Object.assign(cikti.v,k.degerlendirme(paket,onEk,d));
   for(const a of ['GENEL','GUCLUK','ONERI'])cikti.v[a]=cikti.v[a]||k.NOKTA;   // kulübün dosyasında değerlendirme yazısı yoksa yazılacak noktalı satır
   if(kod==='donem'){cikti.v.DONEM=`${donem}. Dönem`;cikti.ek=`${donem}_Donem`;cikti.etiket=`${donem}. Dönem`}else cikti.v.RAPOR_TARIHI=k.gunAy(al('yRaporTarihi'))||k.NOKTA;
   cikti.satirlar=k.islerSatirlari(aylar,d,onEk);break;
  }
  case 'denetleme':
   Object.assign(cikti.v,{DONEM:girdi.donem===2?'2. Dönem':girdi.donem===1?'1. Dönem':'1. Dönem / 2. Dönem',INCELEME_TARIHI:k.gunAy(al('inceleme'))||k.NOKTA,
    DENETLEME_UYE1:al('denetleme1')||k.NOKTA,DENETLEME_UYE2:al('denetleme2')||k.NOKTA,DENETLEME_UYE3:al('denetleme3')||k.NOKTA});cikti.etiket=cikti.v.DONEM;break;
 }
 return cikti;
}
async function sablon(bl,paket){
 const yol=`${KOK}${bl.kulube?`${encodeURIComponent(paket.id)}/`:'sablon/'}${bl.dosya}`;
 const r=await global.fetch(yol);
 if(!r.ok)throw new Error(`Evrak şablonu alınamadı (${r.status}).`);
 return r.arrayBuffer();
}
/* Şablon + alanlar → Word Blob. isaretle: alan değerleri önizleme için işaretlenir (WordOnizleme.isaretle). */
function doldur(c,tampon,isaretle){
 const v=isaretle?Object.fromEntries(Object.entries(c.v).map(([a,x])=>[a,isaretle(a,x)])):c.v;
 if(c.bolumler)return O().docxBolumlu(tampon,c.bolumler.map(x=>({v:isaretle?Object.fromEntries(Object.entries(x.v).map(([a,y])=>[a,isaretle(a,y)])):x.v,satirlar:c.satirlar})),c.gruplar);
 return O().docxDoldur(tampon,v,c.satirlar,c.gruplar,c.donustur&&(xml=>c.donustur(xml,isaretle?x=>isaretle('RAPOR_TARIHI',x):undefined)));
}
const dosyaAdi=(c,b)=>O().dosyaAdi(`${K().kulupAdi(b.kulup?.ad||b.kulup?.kulupAdi)||'Kulup'} ${c.bl.ad}${c.ek?` ${c.ek}`:''}`,'','docx');
/* → { blob, ad } */
async function olustur(kod,b,girdi={}){
 const c=hazirla(kod,b,girdi),tampon=await sablon(c.bl,b.paket);
 return{blob:await doldur(c,tampon),ad:dosyaAdi(c,b)};
}
async function indir(kod,b,girdi){const {blob,ad}=await olustur(kod,b,girdi);await O().dosyaKaydet(blob,ad);return ad}
/* A4 önizleme: { blob (doldurulmuş Word), ad, baslik, html (kâğıt), yatay, kenarBosluk }.
 * Önizleme kopyası işaretli değerlerle ayrıca doldurulur; Word'e yazılan dosya işaretsizdir. */
async function onizleme(kod,b,girdi={}){
 const c=hazirla(kod,b,girdi),tampon=await sablon(c.bl,b.paket);
 const [blob,isaretli]=await Promise.all([doldur(c,tampon),doldur(c,tampon,W().isaretle)]);
 const sayfa=await W().docxHtml(isaretli);
 const kulup=K().kulupAdi(b.kulup?.ad||b.kulup?.kulupAdi)||'Kulüp';
 return{blob,ad:dosyaAdi(c,b),baslik:`${kulup} · ${c.bl.ad}${c.etiket?` (${c.etiket})`:''}`,...sayfa};
}

global.KulupDosya={BELGELER,belge,hazirla,olustur,indir,onizleme};
})(window);
