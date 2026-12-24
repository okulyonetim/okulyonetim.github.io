/* Koruk Asistan — Brifing Dosyası: saf mantık (ekrandan bağımsız, testlenir)
 * Okulun "Brifing Dosyası" (kapak, içindekiler, I–VII. bölüm) tek modelden kurulur; ekran, yazdırma ve Word aynı modeli kullanır.
 *
 * Bir alanın değeri şu sırayla bulunur:
 *  1) elle: o öğretim yılının dosyasında elle yazılan değer,
 *  2) oto:  uygulama kayıtlarından hesaplanan değer (öğretmen, öğrenci, cinsiyet, yaş, taşıma…). Geçmiş yıllarda o yıl saklanan anlık değer kullanılır,
 *  3) hesap: tablodaki öteki hücrelerden çıkan toplam / oran,
 *  4) miras: önceki yılın dosyasındaki metin (misyon, vizyon, bina bilgileri…). Yıla bağlı sayılar anahtarında yılı taşır, yanlış yıla geçmez.
 * 2025-2026 dosyası okulun gönderdiği belgedeki değerlerle hazır gelir (TOHUM).
 * Kayıt: oy_idariBilgiler/brifing-<yıl> → { tur:'brifing', yil, elle:{anahtar:değer|null}, oto:'<json>', son:'<json>', kaydeden, kayitZamani }. null = elle yazılan değer kaldırıldı.
 * son: dosyanın kaydedildiği andaki bütün alanları ve tabloları; geçmiş yılın dosyası bu kayıttan, o günkü hâliyle açılır.
 * Ekran: brifing.js · Word: brifing-word.js · Kâğıt stili: css/design-system-base.css (.brf-*).
 */
(function(global){
'use strict';
if(global.BrifingCore)return;

const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const arr=v=>Array.isArray(v)?v:[];
const fold=v=>String(v??'').toLocaleLowerCase('tr').replace(/ı/g,'i').replace(/ş/g,'s').replace(/ğ/g,'g').replace(/ü/g,'u').replace(/ö/g,'o').replace(/ç/g,'c').replace(/â/g,'a').replace(/î/g,'i').replace(/\s+/g,' ').trim();
const slug=v=>fold(v).replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,60)||'x';
const dolu=v=>v!==undefined&&v!==null&&String(v).trim()!=='';
const sayi=v=>{const s=String(v??'').trim().replace(',','.');return/^-?\d+(\.\d+)?$/.test(s)?Number(s):NaN};
const ILK_YIL='2025-2026';
const yilKaydir=(yil,n)=>{const a=parseInt(yil,10)+n;return`${a}-${a+1}`};
const egitimYili=(d=new Date())=>{const y=d.getFullYear();return d.getMonth()+1>=9?`${y}-${y+1}`:`${y-1}-${y}`};
const belgeKimligi=yil=>`brifing-${yil}`;
/* 2025-2026'dan içinde bulunulan yıla kadar (yeni → eski). */
function yillar(simdi=egitimYili()){const l=[];for(let y=ILK_YIL;y<=simdi;y=yilKaydir(y,1))l.unshift(y);return l.length?l:[ILK_YIL]}

const SINIFLAR=[1,2,3,4,5,6,7,8],ILK=[1,2,3,4],ORTA=[5,6,7,8];
/* [kimlik, belgedeki ad, eşleşen branş yazımları] */
const BRANSLAR=[
 ['beden','Beden Eğitimi',/^beden/],['turkce','Türkçe',/^turkce/],['sosyal','Sosyal Bilgiler',/^sosyal bilg/],['fen','Fen ve Teknoloji',/^fen/],
 ['gorsel','Görsel Sanatlar',/^(gorsel|resim)/],['ingilizce','İngilizce',/^(ingilizce|yabanci dil)/],['din','Din Kültürü ve Ahlak Bil.',/^din /],
 ['sinif','Sınıf Öğretmeni',/^sinif/],['okuloncesi','Okul öncesi',/^(okul ?oncesi|ana ?sinif)/],['matematik','Matematik',/^(ilkogretim )?matematik/],
 ['bilisim','Bilişim Teknolojileri',/^bilisim/],['teknoloji','Teknoloji Tasarım',/^teknoloji/],['muzik','Müzik',/^muzik/]
];
const PERSONEL=[
 ['vhki','Veri Hazırlama ve Kontrol İşletmeni',/veri hazirlama|vhki/],['memur','Memur',/^memur/],['hizmetli','Hizmetli',/^hizmetli/],
 ['hizmetalimi','Geçici Personel (Hizmet Alımı)',/hizmet alim/],['typ','Geçici Personel (TYP)',/\btyp\b|toplum yararina|iskur/]
];
const YASLAR={ilk:[5,11],orta:[9,13]};

/* ── uygulama verisi → otomatik değerler ──
 * veri: {okul, ogretmenler, siniflar, veliler, servisler, personel, okulAdlari:{ilkokul,ortaokul}, mudur}  ·  sonuç: {d:{anahtar:değer}, satir:{brans,personel,yer}, eksik:[…]} */
const cins=v=>{const c=fold(v)[0];return c==='k'?'k':c==='e'?'e':''};
function dogumOku(v){
 if(v&&typeof v.toDate==='function')v=v.toDate();
 if(v instanceof Date)return Number.isFinite(v.getTime())?[v.getFullYear(),v.getMonth()+1,v.getDate()]:null;
 const s=String(v||'').trim();let m=/^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s);if(m)return[+m[1],+m[2],+m[3]];
 m=/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})/.exec(s);return m?[+m[3],+m[2],+m[1]]:null;
}
/* Verilen günde doldurulmuş yaş; e-Okul yaş listesiyle aynı hesap. */
function yasOf(dogum,gun=new Date()){const g=dogumOku(dogum);if(!g)return null;const y=gun.getFullYear()-g[0]-((gun.getMonth()+1)*100+gun.getDate()<g[1]*100+g[2]?1:0);return y>=2&&y<=20?y:null}
function sinifBilgisi(c){
 const ad=fold(c?.ad||c?.sinifAdi),n=parseInt(ad,10)||parseInt(c?.seviye,10)||0;
 if(/ana ?sinif|okul ?oncesi/.test(ad))return{tur:'ana'};
 if(/ozel egitim/.test(ad))return{tur:'ozel',duzey:n};
 return n>=1&&n<=8?{tur:'sinif',duzey:n}:{tur:''};
}
function yoneticiTuru(t,mudurId){
 const u=fold(`${t.unvan||''} ${t.gorev||''}`);
 if(/bas ?yardimci/.test(u))return'mbas';if(/mudur (yardimci|yrd)/.test(u))return'myrd';
 return/mudur/.test(u)||(mudurId&&String(t.id)===String(mudurId))?'mudur':'';
}
/* Kadro alanında "görevlendirme / ücretli / vekil" yazan ya da kadrosu başka bir okulda olan öğretmen görevlendirmedir. */
function gorevlendirme(t,okullar){
 const k=fold(t.kadrosu);if(!k)return false;
 if(/gorevlendir|ucretli|vekil/.test(k))return true;
 if(!/okul|lise|anaokul/.test(k))return false;
 const ozgun=arr(okullar).flatMap(o=>fold(o).split(/[^a-z0-9]+/)).filter(w=>w.length>2&&!/^(ilk|orta|ilkokulu?|ortaokulu?|okulu?|mudurlugu?|sehit)$/.test(w));
 return ozgun.length>0&&!ozgun.some(w=>k.includes(w));
}
/* "Koruk İlkokulu" + "Koruk Ortaokulu" → "Koruk İlkokulu / Ortaokulu"; adlar farklıysa ikisi de tam yazılır. */
function birlesikAd(a,b,ayrac=' / ',kisalt=true){
 a=String(a||'').trim();b=String(b||'').trim();if(!a||!b)return a||b;
 const x=a.split(/\s+/),y=b.split(/\s+/),ayni=x.length>1&&x.length===y.length&&x.slice(0,-1).join(' ')===y.slice(0,-1).join(' ');
 return kisalt&&ayni?`${a}${ayrac}${y[y.length-1]}`:`${a}${ayrac}${b}`;
}
const mudurluk=ad=>ad?(/m[üu]d[üu]rl[üu][ğg][üu]$/i.test(ad)?ad:`${ad} Müdürlüğü`):'';
const basHarf=s=>{const t=String(s||'').trim();return t.charAt(0).toLocaleUpperCase('tr')+t.slice(1).toLocaleLowerCase('tr')};

function otomatik(veri={},yil=egitimYili(),gun=new Date()){
 const d={},eksik=[],o=veri.okul||{},satir={brans:BRANSLAR.map(b=>[b[0],b[1]]),personel:PERSONEL.map(p=>[p[0],p[1]]),yer:[]};
 const kod=k=>String(o[`${k}KurumKodu`]||'').trim(),adlar=veri.okulAdlari||{},ilkAd=String(adlar.ilkokul||'').trim(),ortaAd=String(adlar.ortaokul||'').trim();
 const kademeler=arr(o.kademeler),var_=k=>!kademeler.length||kademeler.includes(k),A=var_('ilkokul')?ilkAd:'',B=var_('ortaokul')?ortaAd:'';
 const il=String(o.il||'').trim(),koy=(k,v)=>{if(dolu(v))d[k]=String(v)};
 const art=(k,n=1)=>{d[k]=(d[k]||0)+n};
 /* kimlik */
 koy('ust:okul',mudurluk(birlesikAd(A,B)));koy('kapak:okul',mudurluk(birlesikAd(A,B)));koy('ad',mudurluk(birlesikAd(A,B,' – ',false)));
 if(il){koy('kapak:il',`${il.toLocaleUpperCase('tr')} VALİLİĞİ`);koy('kapak:alt',`${basHarf(il)} ${parseInt(yil,10)}`)}
 const kodlar=['ilkokul','ortaokul'].filter(var_).map(kod).filter(Boolean);
 koy('kod',kodlar.join(' - '));koy('eposta',kodlar.map(k=>`${k}@meb.k12.tr`).join('   -   '));koy('adres',o.adres);
 koy('web',[...new Set(arr(o.sosyalLinkler).map(x=>String(x?.url||x?.link||x?.adres||'').trim()).filter(u=>/meb\.k12\.tr/i.test(u)))].join('\n'));
 if(kademeler.length)koy('seviye',[['okulOncesi','Okul Öncesi'],['anaokulu','Anaokulu'],['ilkokul','İlkokul'],['ortaokul','Ortaokul'],['lise','Lise']].filter(x=>kademeler.includes(x[0])).map(x=>x[1]).join('-'));
 koy('imza:ad',String(veri.mudur||'').toLocaleUpperCase('tr'));
 /* öğretmenler */
 const ogr=arr(veri.ogretmenler).filter(t=>t&&t.aktif!==false),okullar=[ilkAd,ortaAd,o.okulAdi];
 if(ogr.length){
  for(const g of ['k','e']){for(const y of ['mudur','mbas','myrd'])d[`yon:${y}:${g}`]=0;for(const t of ['okuloncesi','sinif','ozel','genel'])for(const s of ['kad','gor'])d[`ogrt:${t}:${s}:${g}`]=0;for(const b of BRANSLAR)d[`brans:${b[0]}:${g}`]=0}
  let cinsiyetsiz=0,branssiz=0;
  for(const t of ogr){
   const c=cins(t.cinsiyet);if(!c){cinsiyetsiz++;continue}
   const br=fold(t.brans),y=yoneticiTuru(t,o.mudurId);
   if(br){let b=BRANSLAR.find(x=>x[2].test(br))?.[0];if(!b){b=slug(br);if(!satir.brans.some(x=>x[0]===b)){satir.brans.push([b,String(t.brans).trim()]);d[`brans:${b}:k`]=0;d[`brans:${b}:e`]=0}}art(`brans:${b}:${c}`)}else branssiz++;
   if(y){art(`yon:${y}:${c}`);continue}
   const tur=/^(okul ?oncesi|ana ?sinif)/.test(br)?'okuloncesi':/^sinif/.test(br)?'sinif':/^ozel egitim/.test(br)?'ozel':'genel';
   art(`ogrt:${tur}:${gorevlendirme(t,okullar)?'gor':'kad'}:${c}`);
  }
  if(cinsiyetsiz)eksik.push({m:`${cinsiyetsiz} öğretmenin cinsiyeti yazılmamış; sayılara katılmadı.`,git:['people','teachers']});
  if(branssiz)eksik.push({m:`${branssiz} öğretmenin branşı yazılmamış; branş tablosunda görünmez.`,git:['people','teachers']});
 }else eksik.push({m:'Öğretmen kaydı bulunamadı.',git:['people','teachers']});
 /* personel */
 const per=arr(veri.personel).filter(p=>p&&p.aktif!==false);
 if(per.length){
  for(const p of PERSONEL)for(const g of ['k','e'])d[`per:${p[0]}:${g}`]=0;
  let cinsiyetsiz=0;
  for(const p of per){
   const g=String(p.gorev||p.unvan||'Diğer').trim(),f=fold(g);let id=PERSONEL.find(x=>x[2].test(f))?.[0];
   if(!id){id=slug(g);if(!satir.personel.some(x=>x[0]===id)){satir.personel.push([id,g]);d[`per:${id}:k`]=0;d[`per:${id}:e`]=0}}
   const c=cins(p.cinsiyet);if(c)art(`per:${id}:${c}`);else cinsiyetsiz++;
  }
  if(cinsiyetsiz)eksik.push({m:`${cinsiyetsiz} personelin cinsiyeti yazılmamış; sayılara katılmadı.`,git:['management','staff']});
 }
 /* öğrenciler */
 const sinifMap=new Map(arr(veri.siniflar).filter(Boolean).map(c=>[String(c.id),sinifBilgisi(c)])),servisMap=new Map(arr(veri.servisler).filter(Boolean).map(s=>[String(s.id),s]));
 const og=arr(veri.veliler).filter(v=>v&&sinifMap.has(String(v.sinifId)));
 if(og.length){
  const G=['k','e'];
  for(const g of G){for(const n of SINIFLAR){d[`sinif:${n}:${g}`]=0;d[`tas:${n}:${g}`]=0;d[`gun:${n}:${g}`]=0}for(const n of ORTA)d[`ozel:${n}:${g}`]=0;for(const y of [3,4,5,6])d[`ana:${y}:${g}`]=0;d[`ana:top:${g}`]=0;d[`gun:ana:${g}`]=0}
  let cinsiyetsiz=0,dogumsuz=0;const yer=new Map();
  for(const v of og){
   const s=sinifMap.get(String(v.sinifId));if(!s.tur)continue;
   const c=cins(v.cinsiyet);if(!c){cinsiyetsiz++;continue}
   const yas=yasOf(v.dogumTarihi,gun);if(yas===null)dogumsuz++;
   const servisId=String(v.servisId||'').trim(),tasima=!!servisId;
   if(s.tur==='ana'){art(`ana:top:${c}`);if(yas!==null)art(`ana:${Math.min(6,Math.max(3,yas))}:${c}`);if(!tasima)art(`gun:ana:${c}`);continue}
   if(s.tur==='ozel'){if(ORTA.includes(s.duzey))art(`ozel:${s.duzey}:${c}`);continue}
   const n=s.duzey;art(`sinif:${n}:${c}`);art(`${tasima?'tas':'gun'}:${n}:${c}`);
   if(yas!==null)art(`yas:${yas}:${n}:${c}`);
   if(tasima){
    const sv=servisMap.get(servisId),ad=String(sv?.guzergah||sv?.servisAdi||v.servisAdi||'Servis').replace(/\s+/g,' ').replace(/\s*[-–]\s*/g,' - ').trim(),id=slug(ad);
    if(!yer.has(id))yer.set(id,ad);art(`yer:${id}:${n}:${c}`);
   }
  }
  satir.yer=[...yer].sort((a,b)=>a[1].localeCompare(b[1],'tr'));
  let toplam=0;for(const n of SINIFLAR){const t=d[`sinif:${n}:k`]+d[`sinif:${n}:e`];toplam+=t;d[`secmeli:${n}:ogr`]=t}
  d['ogrenci:toplam']=toplam+d['ana:top:k']+d['ana:top:e'];
  const yk=[var_('ilkokul')?`1.sınıf: ${d['secmeli:1:ogr']}`:'',var_('ortaokul')?`5.sınıf: ${d['secmeli:5:ogr']}`:''].filter(Boolean).join(', ');koy('yenikayit',yk);
  if(cinsiyetsiz)eksik.push({m:`${cinsiyetsiz} öğrencinin cinsiyeti yazılmamış; sayılara katılmadı.`,git:['people','students']});
  if(dogumsuz)eksik.push({m:`${dogumsuz} öğrencinin doğum tarihi yazılmamış; yaş tablosunda görünmez.`,git:['people','students'],yas:true});
 }else eksik.push({m:'Öğrenci kaydı bulunamadı.',git:['people','students']});
 return{d,satir,eksik};
}

/* ── okulun gönderdiği 2025-2026 dosyası ── */
const TOHUM=(()=>{
 const e={
  'ust:okul':'Koruk İlkokulu / Ortaokulu Müdürlüğü','kapak:il':'ELAZIĞ VALİLİĞİ','kapak:okul':'Koruk İlkokulu-Ortaokulu Müdürlüğü','kapak:alt':'Elâzığ 2025',
  ad:'Koruk İlkokulu – Koruk Ortaokulu Müdürlüğü',kod:'719060 - 719089',adres:'KORUK KÖYÜ MERKEZ / ELAZIĞ',eposta:'719060@meb.k12.tr   -   719089@meb.k12.tr',
  web:'https://korukilkokulu.meb.k12.tr/\nhttps://korukortaokulu.meb.k12.tr/',
  amac:'Öğrencilerimizi, çağın gereksinimlerine ayak uyduran, kendilerini düzgün ve akıcı bir şekilde ifade eden, ailesi ve ülkesine faydalı birer fert olarak yetiştirmek.',
  seviye:'İlkokul-Ortaokul',ogrenim:'Öğlenci',hizmet:'2026',dil:'İngilizce',yenikayit:'1.sınıf: 10, 5.sınıf: 15',
  mudurler:[{bas:'',bit:'',ad:''},{bas:'',bit:'',ad:''},{bas:'',bit:'',ad:''},{bas:'',bit:'2023',ad:'Mustafa ERCAN'},{bas:'2023',bit:'',ad:'Bilal BAYKAR'}],
  misyon:'Öğrencilerimizi; ailesine, yaşadığı topluma ve ülkesine yararlı, araştıran, sorgulayan, üreten, ruhen ve bedenen sağlıklı bireyler olarak yetiştirmek, onları bir üst öğrenime hazırlamak.',
  vizyon:'Sağladığımız eğitim ve öğretim olanakları sonucu, yaşadığı topluma yön verecek, ülke kalkınmasına birçok alanda katkı sağlayacak, belli bir meslek ve kariyer sahibi, mutlu ve sağlıklı nesillerin yetiştirildiği model bir okul olmaktır.',
  deger:'Türk milletinin saygı duyduğu örf, adet, gelenek ve görenekler.',ilke:'Öğrencilerimizin hazır bulunuşluk seviyelerini bir üst kademeye hazır hale getirmek.',
  calisan:'Öğrenci merkezli eğitim ve öğretim yapmak\nÖğrencileri birey olarak görüp onlara model olmak',
  kayitkabul:'İlköğretim kurumları yönetmeliğinde belirlenen kurallara bağlı olarak kayıtlarımız yapılmaktadır.',yatili:'Okulumuzda yatılı pansiyon bulunmamaktadır.',
  alan:'MEB’in belirlediği yıllık ve günlük planlar çerçevesinde belirlenen alanlar.',
  'secmeli:5:ders':'Yazarlık, Spor, Ahlak','secmeli:5:saat':'5','secmeli:5:ogr':'15','secmeli:6:ders':'Kuran, Görgü Kuralları, Şehrimiz','secmeli:6:saat':'5','secmeli:6:ogr':'9',
  'secmeli:7:ders':'Matematik ve Bilim Uyg, Masal, Ahlak','secmeli:7:saat':'5','secmeli:7:ogr':'13','secmeli:8:ders':'Çevre, Görgü Kuralları, Kültür','secmeli:8:saat':'6','secmeli:8:ogr':'15',
  bina:[{yapi:'Betonarme',kat:'3+1',isinma:'Kalorifer',su:'1',yil:'2026'}],
  odalar:[['Müdür Odası','1'],['Müdür Başyardımcısı Odası',''],['Müdür Yardımcısı Odası','1'],['Memur Odası','1'],['Rehberlik Servisi Odası','1'],['Hizmetli Odası','1']].map(([ad,s])=>({ad,s})),
  derslik:'8',kutuphane:'1',atolye:'1',konferans:'1',depo:'2',sosyal:'1',
  teknoloji:[['Bilgisayar Sayısı (İdari İşlerde kullanılan)','2'],['Yazıcı','3'],['Tarayıcı',''],['Kesintisiz Güç Kaynağı (UPS)',''],['Projeksiyon Cihazı','1'],['Fotoğraf Makinası',''],['Kamera',''],['Etkileşimli Tahta',''],['Akıllı Tahta',''],['Fotokopi Makinası','3']].map(([ad,s])=>({ad,s})),
  guvenlik:'Okulumuzda personel eksikliğinden ötürü gece nöbeti tutulmamaktadır.',alanlar:[{bina:'601',bahce:'437',top:'1724'},{bina:'686',bahce:'',top:''}],
  katlar:[['Bodrum Kat','',''],['Zemin Kat','✓','✓'],['1.Kat','✓','✓'],['2.Kat','✓','✓']].map(([ad,idari,sinif])=>({ad,idari,sinif})),
  lojman:'Okulumuza ait lojman bulunmamaktadır.',kantin:'Okulumuzda kantin bulunmamaktadır.',pbina:[{yapi:'Betonarme',kat:'3+1',isinma:'Kalorifer',su:'Var',yil:'2026'}],
  's:ogretmen':'Öğretmen ve yöneticilerle ilgili herhangi bir sorun yaşanmamaktadır.','s:personel':'Okulumuzda kadrolu hizmetli personel bulunmamaktadır.','s:kontenjan':'Okulumuzda kontenjan problemi yoktur.',
  'b:spor':'2023-2024 yılında erkeklerde yıldız bilek güreşinde kendi kilolarında il birinciliği, il ikinciliği, il üçüncülüğü, yıldız kızlarda il birinciliği, il ikincisi 2 il üçüncülüğü ve Van ilinde 1 kız öğrencimiz bölge 3.sü olmuştur.\n2024-2025 yılında 2 erkek öğrencimiz il ikincisi, 2 erkek öğrencimiz il üçüncüsü, kızlarda 1 il birinciliği, kızlarda 2 öğrenci il üçüncüsü olmuştur.\n2025-2026 yılında bilek güreşinde kız ve erkeklerde sol kolda il birinciliği.',
  'b:sanat':'Okulumuzun sanat alanında herhangi bir başarısı bulunmamaktadır.','b:uluslararasi':'Okulumuz uluslararası yarışmalarda herhangi bir başarı kazanamamıştır.',
  'devam:2024-2025:10':'8','devam:2024-2025:20':'0','devam:2024-2025:40':'1','devam:2024-2025:top':'9','devam:2024-2025:oran10':'','devam:2024-2025:oran20':'','devam:2024-2025:oran40':'',
  'odul:2024-2025:1:top':'100','odul:2024-2025:1:tes':'28','odul:2024-2025:1:tak':'17','odul:2024-2025:2:top':'100','odul:2024-2025:2:tes':'24','odul:2024-2025:2:tak':'19','odul:2025-2026:1:top':'92','odul:2025-2026:2:top':'92',
  'tekrar:2025-2026:1:k':'0','tekrar:2025-2026:1:e':'1','imza:tarih':'08/09/2025','imza:ad':'BİLAL BAYKAR','imza:unvan':'Okul Müdürü',
  'yeni:2025-2026:ana:k':'0','yeni:2025-2026:ana:e':'0','yeni:2025-2026:1:k':'3','yeni:2025-2026:1:e':'7','yeni:2025-2026:5:k':'11','yeni:2025-2026:5:e':'5'
 };
 const ke=(on,l)=>l.forEach(([id,k,er])=>{e[`${on}:${id}:k`]=String(k);e[`${on}:${id}:e`]=String(er)});
 ke('yon',[['mudur',0,1],['mbas',0,0],['myrd',0,1]]);
 ke('ogrt',[['okuloncesi:kad',0,0],['okuloncesi:gor',0,0],['sinif:kad',2,1],['sinif:gor',1,0],['ozel:kad',0,0],['ozel:gor',0,0],['genel:kad',4,3],['genel:gor',0,0]]);
 ke('brans',[['beden',0,2],['turkce',1,0],['sosyal',1,0],['fen',0,2],['gorsel',0,0],['ingilizce',1,0],['din',1,0],['sinif',2,1],['okuloncesi',0,0],['matematik',0,1],['bilisim',0,0],['teknoloji',0,0],['muzik',0,0]]);
 ke('per',[['vhki',0,0],['memur',0,0],['hizmetli',0,1],['hizmetalimi',0,0],['typ',0,1]]);
 ke('ana',[[3,0,0],[4,0,0],[5,0,0],[6,0,0],['top',0,0]]);
 ke('sinif',[[1,3,7],[2,3,4],[3,7,3],[4,2,9],[5,10,5],[6,7,2],[7,5,8],[8,6,9]]);ke('ozel',ORTA.map(n=>[n,0,0]));
 ke('tas',[[1,2,7],[2,3,3],[3,2,7],[4,2,9],[5,9,6],[6,7,2],[7,5,8],[8,6,9]]);
 e['gun:ana:k']=e['gun:ana:e']='0';e['gun:2:e']='1';e['gun:3:k']='1';
 ke('mezun',[['2021-2022',5,5],['2022-2023',5,2],['2023-2024',7,3],['2024-2025',8,9]]);
 for(const [k,v] of [['anadolu',8],['mtal',3],['aihl',5],['acik',1]])e[`devamettigi:2024-2025:${k}`]=String(v);
 /* yaş tablosu: yaş → [E,K] sınıf sırasıyla */
 const yas=(ss,t)=>{for(const [y,l] of Object.entries(t))l.forEach((v,i)=>{if(v!=='')e[`yas:${y}:${ss[i>>1]}:${i%2?'k':'e'}`]=String(v)})};
 yas(ILK,{5:[3,1],6:[3,2,2,1],7:['','',1,2,3],8:[1,'',1,'',2,3,2,1],9:['','','','',1,1,5,1],10:['','','','','','',1],11:['','','','','','',1]});
 yas(ORTA,{9:['',1],10:[5,7,1,5],11:[1,1,1,2,1,3],12:['','','','',6,2,2,4],13:['','','','',1,'',4,5]});
 /* taşınan yerleşim yerleri: [K,E] sınıf sırasıyla */
 const YER=[['muratcik-dallica','Muratçık - Dallıca',['','','','','',1,'',2,3,'',2,1,3,3,2,1]],['fatmali-besevler','Fatmalı - Beşevler',['',1,'',1,'',1,'',4,2,1,2,'',1,2,3,2]],['bekiroglu-koruk','Bekiroğlu - Koruk',[1,1,2,1,1,1,2,1,3,2,'','','',1]],['hidirbaba','Hıdırbaba',[1,4,1,1,4,'','',2,1,1,2,1,'',2,1,6]],['aydinlar-balibey','Aydınlar - Balıbey',['','','','',1,'','','',1,1,1,'',1]]];
 for(const [id,,l] of YER)l.forEach((v,i)=>{if(v!=='')e[`yer:${id}:${(i>>1)+1}:${i%2?'e':'k'}`]=String(v)});
 for(const [y,l] of [['2023-2024',[1,18,'6,02','2,56','6,23','2,8','7,20','5,85']],['2024-2025',[1,14,'6,43','1,93','6,86','2,2','6,79','5']]])['sube','ogr','tur','mat','fen','dil','din','ink'].forEach((k,i)=>{e[`lgs:${y}:${k}`]=String(l[i])});
 for(let i=-3;i<=0;i++)for(const k of ['kurul','kinama','uzak','degis','disina','oran'])e[`disiplin:${yilKaydir(ILK_YIL,i)}:${k}`]='0';
 return{yil:ILK_YIL,elle:e,satir:{brans:BRANSLAR.map(b=>[b[0],b[1]]),personel:PERSONEL.map(p=>[p[0],p[1]]),yer:YER.map(y=>[y[0],y[1]])}};
})();

/* ── alan çözücü ──
 * kayitlar: oy_idariBilgiler içindeki brifing belgeleri · canli: otomatik() sonucu (yalnız içinde bulunulan yıl için) */
const otoCoz=k=>{if(k?.oto&&typeof k.oto==='object')return k.oto;try{return JSON.parse(k?.oto||'null')}catch(_){return null}};
const ISKELET=(()=>{const T=TOHUM.elle,bos=(l,...k)=>l.map(r=>Object.fromEntries(Object.keys(r).map(x=>[x,k.includes(x)?r[x]:''])));return{odalar:bos(T.odalar,'ad'),teknoloji:bos(T.teknoloji,'ad'),katlar:bos(T.katlar,'ad'),bina:bos(T.bina),pbina:bos(T.pbina),alanlar:bos(T.alanlar.slice(0,1)),mudurler:bos(T.mudurler.slice(0,1)),'imza:unvan':'Okul Müdürü'}})();
/* tohum=false: dosya bu okulun değilse hazır değerler gelmez, tabloların yalnız satır adları gelir. */
function cozucu({yil,simdiki=egitimYili(),kayitlar=[],canli=null,tohum:hazir=true}){
 const belge=y=>arr(kayitlar).find(x=>x&&x.id===belgeKimligi(y))||null,kendi=belge(yil),guncel=yil===simdiki;
 const anlik=guncel&&canli?canli:otoCoz(kendi)||{d:{},satir:hazir||!TOHUM.satir?TOHUM.satir:{...TOHUM.satir,yer:[]}};
 const son=(()=>{if(guncel)return{};try{return JSON.parse(kendi?.son||'{}')||{}}catch(_){return{}}})();
 const tohum=y=>y===ILK_YIL?(hazir?TOHUM.elle:ISKELET):null;
 const elleVar=(y,k)=>{const v=belge(y)?.elle?.[k];return v!==undefined&&v!==null};
 const elleOku=(y,k)=>elleVar(y,k)?belge(y).elle[k]:tohum(y)?.[k];
 const oncekiler=[];for(let y=yil;y>ILK_YIL;){y=yilKaydir(y,-1);oncekiler.push(y)}
 /* Geçmiş bir yılın kendi değeri: elle → o yılın anlık otomatik değeri. */
 const gecmis=(y,k)=>{const v=elleOku(y,k);if(v!==undefined)return v;return otoCoz(belge(y))?.d?.[k]};
 /* gecmisYil: anahtarı geçmiş bir yıla ait değer; önceki dosyalarda elle yazılmışsa otomatik değerden önce gelir. */
 function al(k,{oto,otoVar=false,hesap,miras,gecmisYil=false}={}){
  const ot=oto!==undefined?oto:anlik.d?.[k],otomu=otoVar||oto!==undefined||anlik.d?.[k]!==undefined;
  if(elleVar(yil,k))return{k,v:String(belge(yil).elle[k]),s:'elle',oto:ot!==undefined?String(ot):hesap!==undefined?String(hesap):tohum(yil)?.[k]};
  if(son.a?.[k]!==undefined&&hesap===undefined)return{k,v:String(son.a[k]),s:'kayit'};
  if(tohum(yil)?.[k]!==undefined&&!(guncel&&canli&&otomu))return{k,v:String(tohum(yil)[k]),s:'belge'};
  const oncekiElle=()=>{for(const y of oncekiler){const v=elleOku(y,k);if(v!==undefined)return{k,v:String(v),s:'miras'}}return null};
  if(gecmisYil){const o=oncekiElle();if(o)return o}
  if(ot!==undefined&&ot!==null)return{k,v:String(ot),s:'oto'};
  if(hesap!==undefined)return{k,v:String(hesap),s:'hesap'};
  if(miras===undefined?!otoVar:miras){const o=oncekiElle();if(o)return o}
  return{k,v:'',s:'bos'};
 }
 /* Satır eklenip silinebilen elle tablolar. */
 function liste(k){if(!elleVar(yil,k)&&son.l)return arr(son.l[k]);for(const y of [yil,...oncekiler]){const v=elleOku(y,k);if(Array.isArray(v))return v}return[]}
 const listeAdlari=()=>[...new Set([...[yil,...oncekiler].flatMap(y=>[belge(y)?.elle,tohum(y)]),son.l].flatMap(e=>Object.keys(e||{}).filter(k=>Array.isArray(e[k]))))];
 const satirlar=ad=>{const l=arr(anlik.satir?.[ad]),gizli=new Set(liste(`${ad}-`));return l.filter(x=>!gizli.has(x[0]))};
 return{yil,al,liste,listeAdlari,gecmis,satirlar,anlik,guncel,elleVar:k=>elleVar(yil,k)};
}

/* Modeldeki bütün alan değerleri ve tablolar: yıl kaydına yazılan "son hâl". */
function sonHal(alanlar,coz){const a={},l={};for(const [k,x] of alanlar)if(!k.startsWith('L:'))a[k]=x.v;for(const k of coz.listeAdlari()){const v=coz.liste(k);if(v.length)l[k]=v}return{a,l}}

/* ── belge modeli ──
 * bölüm: {no, ad, maddeler:[{ad, parca:[…]}], bitisik?}
 * parça: {t:'metin', a:alan, ...} · {t:'alt', m} · {t:'tablo', gen:[mm…], bas:[[hücre]], satir:[[hücre]], …} · {t:'imza', …}
 * hücre: {m:sabit metin} | {a:alan} + {o:ortalı, b:kalın, cs, rs, d:dikey yazı}  ·  alan: {k, v, s, oto?} */
const H=(m,x={})=>({m,...x});
const toplaHucre=l=>{let t=0,var_=false;for(const a of l){const n=sayi(a?.v);if(Number.isFinite(n)){t+=n;var_=true}}return var_?t:undefined};
function model(baglam){
 const C=cozucu(baglam),{al,yil}=C,Y=n=>yilKaydir(yil,n),bosYap=v=>String(v)==='0'?'':v;
 const m=(k,x)=>({t:'metin',a:al(k,x)});
 const T=(o)=>({t:'tablo',...o});
 const hesapla=(k,l,x={})=>al(k,{hesap:toplaHucre(l)??'',...x});
 /* Kadın/Kız – Erkek – Toplam tablosu */
 function ke({bas,ilk='Görevi / Unvanı',on,satirlar,sira='ke',adOrta=false,topAd='TOPLAM',topla=true,ekle=on.replace(/:/g,'-'),gen=[62,18,18,18],adDuz=true,otoVar=true,bosSifir=false}){
  const adlar={k:bas[0],e:bas[1]},[p,q]=sira,topK=[],topE=[];
  const gz=new Set(C.liste(`${ekle}-`)),hucre=(id,g,f)=>{const a=al(`${on}:${id}:${g}`,{otoVar,oto:f?.(g)});if(bosSifir&&a.v==='0')a.v='';return a};
  const govde=satirlar.filter(x=>!gz.has(String(x[0]))).map(([id,ad,f])=>{const x={k:hucre(id,'k',f),e:hucre(id,'e',f)};topK.push(x.k);topE.push(x.e);const t=hesapla(`${on}:${id}:t`,[x.k,x.e]);return{id,c:[adDuz?{a:al(`${on}:${id}:ad`,{oto:ad}),o:adOrta}:H(ad,{o:adOrta}),{a:x[p],o:1},{a:x[q],o:1},{a:t,o:1}]}});
  /* Elle eklenmiş personel satırı, aynı görev personel kayıtlarından da geliyorsa yazılmaz: iki kez sayılırdı */
  const otoAd=new Set(ekle==='personel'&&C.guncel?satirlar.filter(x=>!gz.has(String(x[0]))&&['k','e'].some(g=>Number(C.anlik.d?.[`${on}:${x[0]}:${g}`])>0)).map(x=>fold(x[1])):[]);
  C.liste(`${ekle}+`).forEach((r,i)=>{if(otoAd.has(fold(r.ad)))return;const f=k=>({k:`L:${ekle}+:${i}:${k}`,v:String(r[k]??''),s:'elle'}),x={k:f('k'),e:f('e')};topK.push(x.k);topE.push(x.e);const t=toplaHucre([x.k,x.e]);govde.push({ek:i,c:[{a:f('ad'),o:adOrta},{a:x[p],o:1},{a:x[q],o:1},H(t??'',{o:1})]})});
  const s={k:hesapla(`${on}:T:k`,topK),e:hesapla(`${on}:T:e`,topE)};
  if(topla)govde.push({top:1,c:[H(topAd,{o:1,b:1}),{a:s[p],o:1,b:1},{a:s[q],o:1,b:1},{a:hesapla(`${on}:T:t`,[s.k,s.e]),o:1,b:1}]});
  return T({gen,bas:[[H(ilk),H(adlar[p]),H(adlar[q]),H('Toplam')]],satir:govde,ekle,gizli:gz.size});
 }
 /* Satırları silinip geri getirilebilen, sonuna elle satır eklenebilen tablo. id: silinecek satır (aynı id'li satırlar birlikte silinir). */
 function ekli(ad,p){
  const gz=new Set(C.liste(`${ad}-`)),ek=C.liste(`${ad}+`).map((x,i)=>({ek:i,c:p.gen.map((_,j)=>{const k=j?`c${j}`:'ad';return{a:{k:`L:${ad}+:${i}:${k}`,v:String(x?.[k]??''),s:'elle'},o:1}})}));
  return T({...p,satir:[...p.satir.filter(x=>!gz.has(String(x.id))),...ek],ekle:ad,gizli:gz.size});
 }
 const listeTablo=(ad,gen,bas,kolon,{no=false,yeni}={})=>T({gen:no?[8,...gen]:gen,bas:[no?[H('S.No',{d:1}),...bas]:bas],liste:ad,yeni:yeni||Object.fromEntries(kolon.map(k=>[k[0],''])),satir:C.liste(ad).map((r,i)=>({ek:i,c:[...(no?[H(`${i+1}.`,{o:1,b:1})]:[]),...kolon.map(([k,x])=>({a:{k:`L:${ad}:${i}:${k}`,v:String(r?.[k]??''),s:'liste'},...x}))]}))});
 const O={o:1},sn=n=>`${n}. Sınıf`;

 const binaKolon=[['yapi',O],['kat',O],['isinma',O],['su',O],['yil',O]],binaBas=[H('Yapı Tipi'),H('Kat Sayısı\n(Zemin Dahil)'),H('Isınma\nDurumu'),H('Su ve\nKanalizasyon'),H('Hizmete\nGiriş Yılı')];
 const ogrt=(tur,ad1,ad2='Öğretmen (Görevlendirme)')=>[{t:'alt',m:'İlgili Okul/Kurumlar'},ke({bas:['Kadın','Erkek'],ilk:'',on:`ogrt:${tur}`,satirlar:[['kad',ad1],['gor',ad2]]})];

 /* yaş tablosu (belgedeki sıra: E – K) */
 function yasTablo(ss,[a,b],kim){
  const yaslar=new Set();
  for(const src of [C.anlik.d||{},yil===ILK_YIL&&baglam.tohum!==false?TOHUM.elle:{}])for(const k of Object.keys(src)){const x=/^yas:(\d+):(\d+):/.exec(k);if(x&&ss.includes(+x[2]))yaslar.add(+x[1])}
  /* kayıt yoksa belgedeki yaş aralığı; varsa en küçük–en büyük yaş arası (arada boş yaş atlanmaz) */
  const uc=yaslar.size?[Math.min(...yaslar),Math.max(...yaslar)]:[a,b];for(let y=uc[0];y<=uc[1];y++)yaslar.add(y);
  const ad=`yas-${kim}`,gz=new Set(C.liste(`${ad}-`)),te=[],tk=[],satir=[...yaslar].filter(y=>!gz.has(String(y))).sort((x,y)=>x-y).map(y=>{const E=[],K=[],c=ss.flatMap(n=>['e','k'].map(g=>{const v=al(`yas:${y}:${n}:${g}`,{otoVar:true});v.v=bosYap(v.v);(g==='e'?E:K).push(v);return{a:v,o:1}}));const e=hesapla(`yas:${y}:${kim}T:e`,E),k=hesapla(`yas:${y}:${kim}T:k`,K);te.push(e);tk.push(k);return{id:y,c:[H(String(y),{o:1,b:1}),...c,{a:e,o:1},{a:k,o:1}]}});
  C.liste(`${ad}+`).forEach((x,i)=>{const f=k=>({k:`L:${ad}+:${i}:${k}`,v:String(x?.[k]??''),s:'elle'}),E=ss.map(n=>f(`e${n}`)),K=ss.map(n=>f(`k${n}`)),e=toplaHucre(E)??'',k=toplaHucre(K)??'';te.push({v:e});tk.push({v:k});satir.push({ek:i,c:[{a:f('ad'),o:1},...ss.flatMap((_,j)=>[{a:E[j],o:1},{a:K[j],o:1}]),H(e,{o:1}),H(k,{o:1})]})});
  satir.push({top:1,c:[H('TOPLAM',{o:1,b:1,cs:9}),{a:hesapla(`yas:${kim}T:e`,te),o:1,b:1},{a:hesapla(`yas:${kim}T:k`,tk),o:1,b:1}]});
  return T({gen:[16,...Array(10).fill(10)],bas:[[H('Yaş',{rs:2}),...ss.map(n=>H(sn(n),{cs:2})),H('Toplam',{cs:2})],Array.from({length:10},(_,i)=>H(i%2?'K':'E'))],satir,ekle:ad,gizli:gz.size,sik:1});
 }
 /* taşınan yerleşim yeri tablosu (K – E) */
 function yerTablo(ss,kim){
  const tk=ss.map(()=>[]),te=ss.map(()=>[]);
  const govde=(ad,f,ek)=>{const K=[],E=[],c=ss.flatMap((n,i)=>['k','e'].map(g=>{const v=f(n,g);v.v=bosYap(v.v);(g==='k'?K:E).push(v);(g==='k'?tk:te)[i].push(v);return{a:v,o:1}}));return{...ek,c:[ad,...c,H(toplaHucre(K)??'',{o:1,b:1}),H(toplaHucre(E)??'',{o:1,b:1})],K,E}};
  const satir=C.satirlar('yer').map(([id,ad])=>govde({a:al(`yer:${id}:ad`,{oto:ad})},(n,g)=>al(`yer:${id}:${n}:${g}`,{otoVar:true}),{id}));
  C.liste('yer+').forEach((r,i)=>satir.push(govde({a:{k:`L:yer+:${i}:ad`,v:String(r.ad??''),s:'elle'}},(n,g)=>({k:`L:yer+:${i}:${g}${n}`,v:String(r[g+n]??''),s:'elle'}),{ek:i})));
  const son=ss.flatMap((n,i)=>[{a:hesapla(`yer:${kim}T:${n}:k`,tk[i]),o:1,b:1},{a:hesapla(`yer:${kim}T:${n}:e`,te[i]),o:1,b:1}]);
  satir.push({top:1,c:[H('TOPLAM',{o:1,b:1}),...son,{a:hesapla(`yer:${kim}T:k`,son.filter((_,i)=>!(i%2)).map(x=>x.a)),o:1,b:1},{a:hesapla(`yer:${kim}T:e`,son.filter((_,i)=>i%2).map(x=>x.a)),o:1,b:1}]});
  return T({gen:[36,...Array(10).fill(9)],bas:[[H('Taşınan Yerleşim\nYeri',{rs:2}),...ss.map(n=>H(`${n}.Sınıf`,{cs:2})),H('Toplam',{cs:2})],Array.from({length:10},(_,i)=>H(i%2?'E':'K'))],satir,ekle:'yer',gizli:C.liste('yer-').length,sik:1});
 }
 const mezunAl=(y,g)=>al(`mezun:${y}:${g}`,{gecmisYil:true,oto:C.gecmis(y,`sinif:8:${g}`)});
 const mezunYillari=[-4,-3,-2,-1].map(Y),mezunlar=mezunYillari.map(y=>{const k=mezunAl(y,'k'),e=mezunAl(y,'e');return{y,k,e,t:hesapla(`mezun:${y}:t`,[k,e],{gecmisYil:true})}});
 const DEVAM=[['fen','Fen Lisesi'],['sosyal','Sosyal Bilimler\nLisesi'],['anadolu','Anadolu Lisesi'],['mtal','Mesleki ve Teknik\nAnadolu Lisesi'],['aihl','Anadolu İmam\nHatip Lisesi'],['cok','Çok Programlı\nAnadolu Lisesi'],['guzel','Güzel Sanatlar ve\nSpor Lisesi'],['acik','Açık Öğretim\nLisesi']];
 const yuzde=(a,b)=>{const x=sayi(a?.v),y=sayi(b?.v);return Number.isFinite(x)&&y>0?`%${Math.round(x/y*100)}`:''};
 const topOgr=y=>y===yil?C.anlik.d?.['ogrenci:toplam']:C.gecmis(y,'ogrenci:toplam');

 /* öğrenci devamsızlığı: her yıl üç satır */
 const devamsiz=[-2,-1,0].map(Y).flatMap(y=>{const top=al(`devam:${y}:top`,{gecmisYil:true,oto:topOgr(y)});return[['10','10-20 Gün Arası'],['20','20-40 Gün Arası'],['40','40 Günden Fazla']].map(([k,ad],i)=>{const s=al(`devam:${y}:${k}`);return{id:y,c:[...(i?[]:[H(y,{o:1,rs:3})]),H(ad,O),{a:s,o:1},...(i?[]:[{a:top,o:1,rs:3}]),{a:al(`devam:${y}:oran${k}`,{gecmisYil:true,hesap:yuzde(s,top)}),o:1}],grup:i>0}})});
 const lgs=[-3,-2,-1].map(Y).map(y=>({id:y,c:[H(y,O),...['sube','ogr','tur','mat','fen','dil','din','ink'].map(k=>({a:al(`lgs:${y}:${k}`),o:1}))]}));
 /* LGS yerleşme: nitelikli (merkezî sınav puanıyla alan) liselere yerleşenler türüne göre; oran = nitelikli liseye yerleşen / sınava giren */
 const NITELIKLI=[['fen','Fen Lisesi'],['sosyal','Sosyal Bilimler\nLisesi'],['anadolu','Anadolu Lisesi'],['aihl','Anadolu İmam\nHatip Lisesi'],['mtal','Mesleki ve Teknik\nAnadolu Lisesi']];
 const sinavYillari=[-3,-2,-1].map(Y),lgsYer=sinavYillari.map(y=>{const g=al(`lgsyer:${y}:giren`,{gecmisYil:true,hesap:al(`lgs:${y}:ogr`).v}),n=NITELIKLI.map(x=>al(`lgsyer:${y}:${x[0]}`)),t=hesapla(`lgsyer:${y}:t`,n,{gecmisYil:true});return{id:y,c:[H(y,O),...[g,al(`lgsyer:${y}:kazanan`),...n,t,al(`lgsyer:${y}:yerel`),al(`lgsyer:${y}:oran`,{gecmisYil:true,hesap:yuzde(t,g)})].map(a=>({a,o:1}))]}});
 /* Bursluluk sınavı (İOKBS): sınıf sınıf katılan ve kazanan */
 const burs=sinavYillari.map(y=>{const s=ORTA.map(n=>['kat','kaz'].map(k=>al(`burs:${y}:${n}:${k}`))),kat=hesapla(`burs:${y}:kat`,s.map(x=>x[0]),{gecmisYil:true}),kaz=hesapla(`burs:${y}:kaz`,s.map(x=>x[1]),{gecmisYil:true});return{id:y,c:[H(y,O),...[...s.flat(),kat,kaz,al(`burs:${y}:oran`,{gecmisYil:true,hesap:yuzde(kaz,kat)})].map(a=>({a,o:1}))]}});
 const disiplin=[-3,-2,-1,0].map(Y).map(y=>{const c=['kinama','uzak','degis','disina'].map(k=>al(`disiplin:${y}:${k}`));return{id:y,c:[H(y,O),{a:al(`disiplin:${y}:kurul`),o:1},...c.map(a=>({a,o:1})),{a:hesapla(`disiplin:${y}:t`,c,{gecmisYil:true}),o:1},{a:al(`disiplin:${y}:oran`),o:1}]}});
 const odul=[-2,-1,0].map(Y).flatMap(y=>[1,2].map(n=>{const top=al(`odul:${y}:${n}:top`,{gecmisYil:true,oto:topOgr(y)});return{id:y,grup:n>1,c:[...(n>1?[]:[H(y,{o:1,rs:2})]),H(`${n}. Dönem`,O),{a:top,o:1},...['tes','tak','onur'].flatMap(k=>{const a=al(`odul:${y}:${n}:${k}`);return[{a,o:1},{a:al(`odul:${y}:${n}:${k}o`,{gecmisYil:true,hesap:yuzde(a,top)}),o:1}]})]}}));
 const yeniKayit=ke({bas:['Kız','Erkek'],ilk:'Sınıfı',on:`yeni:${yil}`,ekle:'yeni',adOrta:1,adDuz:false,otoVar:false,satirlar:[['ana','Okul Öncesi',g=>C.anlik.d?.[`ana:top:${g}`]],[1,sn(1),g=>C.anlik.d?.[`sinif:1:${g}`]],[5,sn(5),g=>C.anlik.d?.[`sinif:5:${g}`]]]});
 const anaYas=[3,4,5,6],anaE=anaYas.map(y=>al(`ana:${y}:e`,{otoVar:true})),anaK=anaYas.map(y=>al(`ana:${y}:k`,{otoVar:true}));

 const madde=(ad,...parca)=>({ad,parca:parca.flat()});
 const bolumler=[
  {no:'I',ad:'Okul/Kurum Kimliği',maddeler:[
   madde('Adı',{...m('ad',{miras:true}),b:1}),madde('Kurum Kodu',m('kod',{miras:true})),madde('Telefon Numarası',m('telefon')),madde('Adresi',m('adres',{miras:true})),madde('Elektronik Posta Adresi',m('eposta',{miras:true})),madde('WEB Adresi',m('web',{miras:true})),
   madde('Okul/Kurumun Amaçları',m('amac')),madde('Seviyesi / Türü',m('seviye',{miras:true})),madde('Öğrenim Şekli',m('ogrenim')),madde('Hizmete Giriş Tarihi',m('hizmet')),
   madde('Müdürleri (Öncekiler Dâhil)',listeTablo('mudurler',[26,26,70],[H('Başlama\nTarihi'),H('Bitiş\nTarihi'),H('Adı Soyadı')],[['bas',O],['bit',O],['ad',{}]],{no:true})),
   madde('Okutulan Yabancı Diller',m('dil')),madde('Yeni Kayıt',m('yenikayit',{miras:false})),madde('Kurum Açma Tarih ve Sayısı',m('acma'))]},
  {no:'II',ad:'Okul/Kurumun Genel Özellikleri',maddeler:[
   madde('Okul/Kurumun Tarihçesi',m('tarihce')),madde('Okul/Kurumun Misyonu',m('misyon')),madde('Okul/Kurumun Vizyonu',m('vizyon')),madde('Okul/Kurumun Değerleri',m('deger')),madde('Okul/Kurumun İlkeleri',m('ilke')),
   madde('Okul/Kurumun Çalışanlarının İlkeleri',m('calisan')),madde('Okul/Kurumun Özellikleri',m('ozellik')),madde('Okul/Kurumun Kayıt-Kabul Şartları',m('kayitkabul')),madde('Okul/Kurum Yatılı Giriş Şartları',m('yatili')),madde('Okul/Kurumda Eğitimi Verilen Alanlar',m('alan')),
   madde('Okul/Kurumda Okutulan Seçmeli Dersler',ekli('secmeli',{gen:[16,72,20,20],bas:[[H('Sınıfı'),H('Dersin Adı'),H('Haftalık\nDers Saati'),H('Öğrenci\nSayısı')]],satir:ORTA.map(n=>({id:n,c:[H(String(n),O),{a:al(`secmeli:${n}:ders`)},{a:al(`secmeli:${n}:saat`),o:1},{a:al(`secmeli:${n}:ogr`,{otoVar:true}),o:1}]}))}))]},
  {no:'III',ad:'Okul/Kurum Binasının Durumu',maddeler:[
   madde('Binanın Özellikleri',listeTablo('bina',[26,26,24,28,20],binaBas,binaKolon,{no:true})),
   madde('İdari Odalar',listeTablo('odalar',[90,34],[H('Oda Adı'),H('Sayısı')],[['ad',{}],['s',O]])),
   madde('Derslik',m('derslik')),madde('Kütüphane',m('kutuphane')),madde('Atölye, Laboratuvarlar ve BT Sınıfı',m('atolye')),madde('Spor Salonu',m('spor')),madde('Konferans Salonu / Çok Amaçlı Salon',m('konferans')),madde('Depo, Ambar ve Arşiv',m('depo')),madde('Diğer Sosyal Faaliyetler İçin Ayrılmış Olan Yerler',m('sosyal')),
   madde('Teknolojik Alt Yapı',listeTablo('teknoloji',[90,34],[H('Araç ve Gereç Adı'),H('Sayısı')],[['ad',{}],['s',O]])),
   madde('Okul/Kurum Güvenliği',m('guvenlik')),
   madde('Kurum Yerleşim Alanı',listeTablo('alanlar',[38,38,38],[H('Binaların Alanı\n(m²)'),H('Bahçe Alanı\n(m²)'),H('Toplam Alan\n(m²)')],[['bina',O],['bahce',O],['top',O]],{no:true})),
   madde('Katlara Göre Yerleşim Planı',listeTablo('katlar',[44,40,40],[H('Kat'),H('İdari Oda'),H('Sınıf')],[['ad',O],['idari',O],['sinif',O]])),
   madde('Lojman Sayısı',m('lojman')),madde('Kantin Durumu',m('kantin'))]},
  {no:'IV',ad:'Okul/Kurum Binasının Durumu',bitisik:true,maddeler:[
   madde('Binanın Özellikleri',listeTablo('pbina',[28,28,24,28,20],binaBas,binaKolon)),madde('Pansiyon Kapasitesi',m('p:kapasite')),madde('Belletici Öğretmen Oda Sayısı',m('p:belletici')),madde('Yemekhane, Etüt ve Dinlenme Salonu',m('p:yemekhane')),madde('İdari Odalar',m('p:idari'))]},
  {no:'V',ad:'Öğretmen, Personel ve Öğrenci Sayısı',maddeler:[
   madde('Yönetici Sayısı',ke({bas:['Kadın','Erkek'],on:'yon',satirlar:[['mudur','Okul Müdürü'],['mbas','Müdür Başyardımcısı'],['myrd','Müdür Yardımcısı']]})),
   madde('Okul Öncesi Öğretmeni Sayısı',ogrt('okuloncesi','Öğretmen (Kadrolu)')),madde('Sınıf Öğretmeni Sayısı',ogrt('sinif','Öğretmen (Kadrolu)')),madde('Özel Eğitim Öğretmeni Sayısı',ogrt('ozel','Öğretmen (Sözleşmeli)')),madde('Genel Bilgi ve Meslek Dersleri Öğretmeni Sayısı',ogrt('genel','Öğretmen (Kadrolu)')),
   madde('Branşlara Göre Öğretmen Sayısı (Yöneticiler Dâhil)',ke({bas:['Kadın','Erkek'],ilk:'Branşı',on:'brans',satirlar:C.satirlar('brans'),ekle:'brans'})),
   madde('Diğer Personel Sayıları',ke({bas:['Kadın','Erkek'],on:'per',satirlar:C.satirlar('personel'),ekle:'personel'})),
   madde('Sınıflara Göre Öğrenci Sayıları',
    {t:'alt',m:'Okul Öncesi Eğitim'},ke({bas:['Kız','Erkek'],ilk:'Sınıfı',on:'ana',adOrta:1,adDuz:false,satirlar:[[3,'3 Yaş Grubu'],[4,'4 Yaş Grubu'],[5,'5 Yaş Grubu']]}),
    {t:'alt',m:'İlkokul'},ke({bas:['Kız','Erkek'],ilk:'Sınıfı',on:'sinif',ekle:'sinif-ilk',adOrta:1,adDuz:false,satirlar:ILK.map(n=>[n,sn(n)])}),
    {t:'alt',m:'Ortaokul'},ke({bas:['Kız','Erkek'],ilk:'Sınıfı',on:'sinif',ekle:'sinif-orta',adOrta:1,adDuz:false,satirlar:ORTA.map(n=>[n,sn(n)])}),
    {t:'alt',m:'Özel Eğitim Uygulama Merkezi (II. Kademe)'},ke({bas:['Kız','Erkek'],ilk:'Sınıfı',on:'ozel',adOrta:1,adDuz:false,topla:false,satirlar:ORTA.map(n=>[n,sn(n)])})),
   madde('Yaş Gruplarına Göre Öğrenci Sayıları',
    {t:'alt',m:'Okul Öncesi Eğitim'},T({sik:1,gen:[26,...Array(10).fill(9)],bas:[[H('',{rs:2}),...anaYas.map(y=>H(`${y} Yaş`,{cs:2})),H('Toplam',{cs:2})],Array.from({length:10},(_,i)=>H(i%2?'K':'E'))],satir:[{c:[H('Anasınıfı'),...anaYas.flatMap((_,i)=>[{a:anaE[i],o:1},{a:anaK[i],o:1}]),{a:hesapla('ana:yasT:e',anaE),o:1},{a:hesapla('ana:yasT:k',anaK),o:1}]}]}),
    {t:'alt',m:'İlkokul'},yasTablo(ILK,YASLAR.ilk,'i'),{t:'alt',m:'Ortaokul'},yasTablo(ORTA,YASLAR.orta,'o')),
   madde('Sınıflara Göre Gündüzlü Öğrenci Sayıları',ke({bas:['Kız','Erkek'],ilk:'Sınıfı',on:'gun',sira:'ek',adOrta:1,adDuz:false,bosSifir:true,satirlar:[['ana','Okul Öncesi'],...SINIFLAR.map(n=>[n,sn(n)])]})),
   madde('Sınıflara Göre Taşımalı Eğitim Öğrenci Sayıları',ke({bas:['Kız','Erkek'],ilk:'Sınıfı',on:'tas',adOrta:1,adDuz:false,satirlar:SINIFLAR.map(n=>[n,sn(n)])})),
   madde('Taşınan Yerleşim Yerine Göre Taşımalı Eğitim Öğrenci Sayısı',{t:'alt',m:'İlkokul'},yerTablo(ILK,'i'),{t:'alt',m:'Ortaokul'},yerTablo(ORTA,'o')),
   madde('Yeni Kayıt Öğrenci Sayısı',yeniKayit),
   madde('Mezun Öğrenci Sayısı',ekli('mezun',{gen:[62,18,18,18],bas:[[H('Eğitim ve\nÖğretim Yılı'),H('Kız'),H('Erkek'),H('Toplam')]],satir:mezunlar.map(r=>({id:r.y,c:[H(r.y,O),{a:r.k,o:1},{a:r.e,o:1},{a:r.t,o:1}]}))})),
   madde('Mezun Öğrencilerin Devam Ettiği Kurumlar',{t:'alt',m:'Ortaokul'},ekli('devamettigi',{gen:[24,...Array(9).fill(12)],bas:[[H('Eğitim ve\nÖğretim Yılı'),H('Mezun Öğrenci\nSayısı',{d:1}),...DEVAM.map(x=>H(x[1],{d:1}))]],satir:mezunlar.map(r=>({id:r.y,c:[H(r.y,O),{a:al(`devamettigi:${r.y}:top`,{gecmisYil:true,hesap:r.t.v}),o:1},...DEVAM.map(x=>({a:al(`devamettigi:${r.y}:${x[0]}`),o:1}))]}))}))]},
  {no:'VI',ad:'Okul/Kurumun Sorunları ve Çözümü',maddeler:[
   madde('Okul/Kurum Binası ile İlgili Sorunlar',m('s:bina')),madde('Öğretmen ve Yönetici ile İlgili Sorunlar',m('s:ogretmen')),madde('Personel ile İlgili Sorunlar',m('s:personel')),madde('Kontenjan ile İlgili Sorunlar',m('s:kontenjan')),madde('Okul Kapasitesi ile İlgili Sorunlar',m('s:kapasite')),madde('Taşımalı Eğitim ile İlgili Sorunlar',m('s:tasimali')),
   madde('Öğrenci Devam-Devamsızlığı ile İlgili Sorunlar',ekli('devam',{gen:[26,34,24,24,20],bas:[[H('Eğitim ve\nÖğretim Yılı'),H('Devamsız\nGün Sayısı'),H('Devamsız\nÖğrenci Sayısı'),H('Toplam\nÖğrenci Sayısı'),H('Oranı\n(%)')]],satir:devamsiz})),
   madde('Çözülemeyen Diğer Sorunlar',m('s:diger')),madde('Üst Makamlara Öneriler ve Cevapları',m('s:oneri'))]},
  {no:'VII',ad:'Okul/Kurumun Başarıları',maddeler:[
   madde('Spor Alanındaki Başarılar',m('b:spor')),madde('Sanat Alanındaki Başarılar',m('b:sanat')),
   madde('Merkezi Sınav Başarıları',{t:'alt',m:'LGS Sınavı'},ekli('lgs',{gen:[28,...Array(8).fill(13)],bas:[[H('Eğitim ve\nÖğretim Yılı',{rs:2}),H('8.Sınıf',{cs:2}),H('Ortalama Net Sayısı',{cs:6})],['Şube Sayısı','Öğrenci Sayısı','Türkçe','Matematik','Fen Bilimleri','Yabancı Dil','Din Kültürü ve\nAhlak Bilgisi','T.C. İnkılâp Tarihi\nve Atatürkçülük'].map(x=>H(x,{d:1}))],satir:lgs})),
   madde('LGS Nitelikli Liselere Yerleşme Durumu',ekli('lgsyer',{gen:[24,...Array(9).fill(12),14],bas:[[H('Eğitim ve\nÖğretim Yılı',{rs:2}),H('Sınava Giren\nÖğrenci Sayısı',{rs:2,d:1}),H('Nitelikli Lise\nKazanan',{rs:2,d:1}),H('Nitelikli Liseye Yerleşen Öğrenci Sayısı',{cs:6}),H('Yerel Yerleştirme\nile Yerleşen',{rs:2,d:1}),H('Nitelikli Liseye\nYerleşme Oranı',{rs:2,d:1})],[...NITELIKLI.map(x=>H(x[1],{d:1})),H('Toplam',{d:1})]],satir:lgsYer})),
   madde('Bursluluk Sınavı (İOKBS) Sonuçları',ekli('burs',{sik:1,gen:[24,...Array(10).fill(12),16],bas:[[H('Eğitim ve\nÖğretim Yılı',{rs:2}),...ORTA.map(n=>H(sn(n),{cs:2})),H('Toplam',{cs:2}),H('Kazanma\nOranı',{rs:2})],Array.from({length:10},(_,i)=>H(i%2?'Kazanan':'Katılan',{d:1}))],satir:burs})),
   madde('Ulusal Yarışmalardaki Başarılar',m('b:ulusal')),madde('Uluslararası Yarışmalardaki Başarılar',m('b:uluslararasi')),madde('Ulusal Projeler',m('b:proje')),
   madde('Disiplin Durumu',ekli('disiplin',{gen:[26,22,12,14,14,14,12,18],bas:[[H('Eğitim ve\nÖğretim Yılı',{rs:2}),H('Disiplin Kurulu\nToplantı Sayısı',{rs:2}),H('Disiplin Cezalarının Dağılımı',{cs:5}),H('Ceza Alan\nÖğrenci\nOranı %',{rs:2})],['Kınama','Kısa Süreli\nUzaklaştırma','Okul\nDeğiştirme','Örgün Eğitim\nDışına Çıkarma','Toplam'].map(x=>H(x,{d:1}))],satir:disiplin})),
   madde('Ödüller, Teşekkür ve Takdir Belgeleri',ekli('odul',{gen:[24,20,14,12,14,12,14,12,14],bas:[[H('Eğitim ve\nÖğretim Yılı',{rs:2}),H('Dönemi',{rs:2}),H('Toplam Öğrenci\nSayısı',{rs:2,d:1}),H('Teşekkür\nBelgesi',{cs:2}),H('Takdir\nBelgesi',{cs:2}),H('Onur\nBelgesi',{cs:2})],Array.from({length:6},(_,i)=>H(i%2?'Oranı':'Öğrenci Sayısı',{d:1}))],satir:odul})),
   madde('Sınıf Tekrarı Yapan Öğrenci Sayısı',ke({bas:['Kız','Erkek'],ilk:'Sınıfı',on:`tekrar:${yil}`,ekle:'tekrar',adOrta:1,adDuz:false,otoVar:false,satirlar:SINIFLAR.map(n=>[n,sn(n)])}))],
   son:{t:'imza',c:[H('Kayıtlarımıza Uygundur.',{b:1}),{a:al('imza:tarih',{oto:baglam.bugun,miras:false})},{a:al('imza:ad',{miras:true})},{a:al('imza:unvan')}]}}
 ];
 /* İçerik seçimi: her bölüm, madde ve alt tablo kalıcı bir kimlik alır; 'icerik-' listesindekiler belgeye girmez.
  * Kullanıcının ekledikleri 'bolum+' ({id,ad}) ve 'madde+' ({id,bolum,ad,tur,kolon,sonra}) listelerindedir. Numaralar görünenlere göre verilir. */
 const kapali=new Set(C.liste('icerik-')),tum=[...bolumler.map(b=>({...b,kod:b.no})),...C.liste('bolum+').map(b=>({kod:b.id,ad:b.ad,ek:true,bitisik:true,maddeler:[]}))];
 for(const b of tum){
  for(const x of b.maddeler)x.id=`${b.kod}/${slug(x.ad)}`;
  for(const e of C.liste('madde+').filter(e=>e.bolum===b.kod)){
   const kol=String(e.kolon||'').split('|').map(x=>x.trim()).filter(Boolean),n=kol.length,x=e.tur==='tablo'&&n?madde(e.ad,listeTablo(`tablo-${e.id}`,n>1?[44,...Array(n-1).fill(80/(n-1))]:[124],kol.map(k=>H(k)),kol.map((_,i)=>[i?`c${i}`:'ad',i?O:{}]))):madde(e.ad,m(`ek:${e.id}`));
   x.id=e.id;x.ek=true;const y=b.maddeler.findIndex(z=>z.id===e.sonra);b.maddeler.splice(e.sonra==='bas'?0:y<0?b.maddeler.length:y+1,0,x);
  }
  b.gizli=kapali.has(b.kod);
  for(const x of b.maddeler){
   x.gizli=kapali.has(x.id);x.alt=[];
   if(x.parca.filter(p=>p.t==='alt').length>1){let a=null;x.parca.forEach(p=>{if(p.t==='alt'){a={id:`${x.id}/${slug(p.m)}`,ad:p.m};a.gizli=kapali.has(a.id);x.alt.push(a)}p.gizli_=!!a?.gizli})}
  }
 }
 const gorunen=[];
 for(const [i,b] of tum.entries()){
  if(b.gizli)continue;const l=b.maddeler.filter(x=>!x.gizli).map(x=>({...x,parca:x.parca.filter(p=>!p.gizli_)})).filter(x=>x.parca.length);if(!l.length)continue;
  gorunen.push({...b,no:ROMA[gorunen.length+1]||String(gorunen.length+1),maddeler:l,son:null,bitisik:b.bitisik&&(b.ek||gorunen[gorunen.length-1]?.kod===tum[i-1]?.kod)});
 }
 const imza=bolumler[bolumler.length-1].son;if(gorunen.length)gorunen[gorunen.length-1].son=imza;
 /* Üst başlık ve kapak yazıları her zaman büyük harftir; oto değer de öyle karşılaştırılır. */
 const buyuk=(k)=>{const a=al(k,{miras:true}),f=v=>v===undefined?v:String(v).toLocaleUpperCase('tr');return{...a,v:f(a.v),oto:f(a.oto)}};
 return{yil,bolumler:gorunen,tum,imza,
  kapak:{tc:'T.C.',il:buyuk('kapak:il'),okul:buyuk('kapak:okul'),baslik:'BRİFİNG\nDOSYASI',yil,yazi:'EĞİTİM VE ÖĞRETİM YILI',alt:buyuk('kapak:alt')},
  ust:{okul:buyuk('ust:okul'),ad:`${yil} EĞİTİM VE ÖĞRETİM YILI BRİFİNG DOSYASI`},eksik:C.anlik.eksik||[]};
}

/* ── HTML ── */
const nl=s=>esc(s).replace(/\n/g,'<br>');
/* Düzenlenebilir alan (a.pt: tek satıra sığan yazı boyu); ek: bölünmüş uzun metnin parça bilgisi. */
const alan=(a,etiket='span',sinif='',ek='')=>`<${etiket} class="brf-a brf-a--${a.s}${sinif?' '+sinif:''}" data-k="${esc(a.k)}"${a.pt?` style="font-size:${a.pt}pt"`:''}${ek}>${nl(a.v)}</${etiket}>`;
const hucreHtml=(c,et,kenar='')=>{
 const s=[kenar,c.o||et==='th'?'brf-o':'',c.b?'brf-b':'',c.d?'brf-dikey':''].filter(Boolean).join(' ');
 const ic=c.a?null:c.d?`<span class="brf-dy">${nl(c.m)}</span>`:nl(c.m),oz=`${c.cs>1?` colspan="${c.cs}"`:''}${c.rs>1?` rowspan="${c.rs}"`:''}`;
 return c.a?`<td class="brf-a brf-a--${c.a.s}${s?' '+s:''}" data-k="${esc(c.a.k)}"${oz}>${nl(c.a.v)}</td>`:`<${et}${s?` class="${s}"`:''}${oz}>${ic}</${et}>`;
};
/* Tablonun sağ ve alt kenarına değen hücreler (birleşik hücreler dahil): kapanış çizgisini onlar çizer. */
function kenarSiniflari(satirlar,sutun){
 const dolu_=[];
 return satirlar.map((r,y)=>{let x=0;return r.map(c=>{while(dolu_[y]?.[x])x++;const cs=c.cs||1,rs=c.rs||1;for(let j=0;j<rs;j++)for(let i=0;i<cs;i++)(dolu_[y+j]||(dolu_[y+j]=[]))[x+i]=1;x+=cs;return[x>=sutun?'brf-sag':'',y+rs>=satirlar.length?'brf-dip':''].filter(Boolean).join(' ')})});
}
function tabloHtml(p,satir=p.satir){
 const kn=kenarSiniflari([...p.bas,...satir.map(r=>r.c)],p.gen.length),nb=p.bas.length;
 const top=p.gen.reduce((a,b)=>a+b,0);
 return`<table class="brf-t${p.sik?' brf-t--sik':''}"${p.liste?` data-liste="${esc(p.liste)}"`:''}${p.ekle?` data-ekle="${esc(p.ekle)}"`:''}><colgroup>${p.gen.map(g=>`<col style="width:${(g/top*100).toFixed(2)}%">`).join('')}</colgroup><thead>${p.bas.map((r,y)=>`<tr>${r.map((c,i)=>hucreHtml(c,'th',kn[y][i])).join('')}</tr>`).join('')}</thead><tbody>${satir.map((r,i)=>`<tr class="${r.top?'brf-top':i%2?'brf-cift':''}"${r.id!==undefined?` data-id="${esc(r.id)}"`:''}${r.ek!==undefined?` data-ek="${r.ek}"`:''}>${r.c.map((c,j)=>hucreHtml(c,'td',kn[nb+i][j])).join('')}</tr>`).join('')}</tbody></table>`;
}
const parcaHtml=p=>p.t==='metin'?alan(p.a,'div',`brf-metin${p.b?' brf-b':''}`,p.dilim?` data-dilim="${p.dilim}" data-bag="${p.bag==='\n'?'satir':p.bag?'bosluk':''}"`:''):p.t==='alt'?`<div class="brf-alt">${esc(p.m)}</div>`:tabloHtml(p);
/* Bir maddenin bir sayfadaki parçası. birimler: [[parça…]…] */
const maddeHtml=(x,birimler)=>`<div class="brf-madde" data-madde="${esc(x.kimlik)}" data-icerik="${esc(x.id||'')}"><div class="brf-ad"><b>${x.no}</b><span>${esc(x.ad)}${x.devam?' (devamı)':''}</span></div><div class="brf-ic">${birimler.map(b=>`<div class="brf-birim">${b.map(parcaHtml).join('')}</div>`).join('')}</div></div>`;
const bolumHtml=b=>`<div class="brf-bolum" data-bolum="${b.no}"><div class="brf-bolum-no">${b.no}</div><div class="brf-bolum-ad"><small>${b.no}. BÖLÜM</small>${esc(b.ad)}</div></div>`;
const imzaHtml=p=>`<div class="brf-imza">${p.c.map(c=>c.a?alan(c.a,'div'):`<div class="${c.b?'brf-b':''}">${esc(c.m)}</div>`).join('')}</div>`;
const G=ad=>`<i class="brf-g brf-g--${ad}" aria-hidden="true"></i>`;
const ustHtml=u=>`<div class="brf-ust">${G('meb')}<div>${alan(u.okul,'div','brf-okul')}<div class="brf-ust-ad">${esc(u.ad)}</div></div>${G('okul')}</div>`;
const sayfaHtml=(u,govde,no,{olcek=1,sinif=''}={})=>`<section class="brf-sayfa${sinif?' '+sinif:''}" data-no="${esc(no)}" data-olcek="${olcek}" style="--brf-s:${olcek}">${ustHtml(u)}<div class="brf-govde">${govde}</div><div class="brf-altlik"><span>Sayfa ${esc(no)}</span></div></section>`;
/* Kapak süsü: logodaki güneşin ışınları, okul logosunun arkasında ufuk çizgisinin iki yanına yayılır.
 * Okul binasının resmi varsa ufkun üstünü resim doldurur; süs, resmin üzerine bindiği için o bölge saydamdır. Ölçüler (mm): FOTO. */
const FOTO={x:0,y:82,w:190,h:104};
const kapakSvg=foto=>{
 const X=95,Y=foto?FOTO.y+FOTO.h:151,r=foto?24:32,p=(a,b)=>`${(X+b*Math.cos(a)).toFixed(2)} ${(Y+b*Math.sin(a)).toFixed(2)}`,N=13;
 const isin=(bas,b,renk)=>Array.from({length:N},(_,i)=>{const w=Math.PI/(2*N-1),a=bas+2*i*w;return`<path d="M${X} ${Y}L${p(a,b)}A${b} ${b} 0 0 1 ${p(a+w,b)}z" fill="${renk}"/>`}).join('');
 return`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 190 276" preserveAspectRatio="none"><path d="M0 ${Y}h190V276H0z" fill="#0f5a3c"/>${foto?'<path d="M0 81h190v2H0z" fill="#e0b12f"/>':isin(Math.PI,96,'#fff3cc')}${isin(0,foto?82:92,'#176a48')}<path d="M0 ${Y-1}h190v2H0z" fill="#e0b12f"/><circle cx="95" cy="${Y}" r="${r}" fill="#fff"/><path d="M0 0h190v1.6H0z" fill="#0f5a3c"/><path d="M75 ${foto?250:239}h40v.6H75z" fill="#e0b12f"/></svg>`};
const kapakHtml=k=>`<section class="brf-sayfa brf-kapak${k.foto?' brf-kapak--foto':''}" data-no="kapak">${k.foto?`<img class="brf-kapak-foto" src="${esc(k.foto)}" alt="Okul binası">`:''}${kapakSvg(!!k.foto)}<div class="brf-kapak-ust">${G('bayrak')}<div><div>${esc(k.tc)}</div>${alan(k.il,'div')}</div>${G('meb')}</div>${alan(k.okul,'div','brf-okul')}<div class="brf-kapak-baslik">${k.foto?esc(k.baslik.replace('\n',' ')):nl(k.baslik)}</div>${G('okul')}<div class="brf-kapak-yil">${esc(k.yil)}</div><div class="brf-kapak-yazi">${esc(k.yazi)}</div>${alan(k.alt,'div','brf-kapak-alt')}</section>`;
/* Yılın kapak resmi: o yıl seçilen, yoksa en yakın önceki yılın resmi; boş metin "resim kaldırıldı" demektir. Kayıt: oy_idariBilgiler/brifing-kapak-<yıl>. */
const kapakKimligi=yil=>`brifing-kapak-${yil}`;
function kapakResmi(kayitlar,yil){for(let y=yil;y>=ILK_YIL;y=yilKaydir(y,-1)){const v=arr(kayitlar).find(x=>x?.id===kapakKimligi(y))?.resim;if(typeof v==='string')return/^data:image\/(jpeg|png|webp);base64,/.test(v)?v:''}return''}
const ROMA=['','I','II','III','IV','V','VI','VII','VIII','IX','X'].concat(['I','II','III','IV','V','VI','VII','VIII','IX','X'].map(x=>'X'+x));
/* Okulda bulunmayan bir birimle ilgili her şey tek seçimle kapatılır: icerik = bölüm/madde/alt tablo kimlikleri, satir = tablolardaki satırlar. */
const KONULAR=[
 {id:'okuloncesi',ad:'Okul öncesi',icerik:['V/okul-oncesi-ogretmeni-sayisi','V/siniflara-gore-ogrenci-sayilari/okul-oncesi-egitim','V/yas-gruplarina-gore-ogrenci-sayilari/okul-oncesi-egitim'],satir:{brans:['okuloncesi'],gun:['ana'],yeni:['ana']}},
 {id:'pansiyon',ad:'Pansiyon ve yatılılık',icerik:['IV','II/okul-kurum-yatili-giris-sartlari'],satir:{}},
 {id:'ozelegitim',ad:'Özel eğitim',icerik:['V/ozel-egitim-ogretmeni-sayisi','V/siniflara-gore-ogrenci-sayilari/ozel-egitim-uygulama-merkezi-ii-kademe'],satir:{}}
];
/* Konu açık mı (liste: listenin adı → değeri) ve açıp kapatmak için yazılacak listeler. */
const konuSatirlari=k=>[['icerik-',k.icerik],...Object.entries(k.satir).map(([ad,l])=>[`${ad}-`,l])];
const konuAcik=(k,liste)=>k.icerik.some(x=>!liste('icerik-').includes(x));
const konuYaz=(k,liste,acik)=>konuSatirlari(k).map(([ad,l])=>[ad,acik?liste(ad).filter(x=>!l.includes(x)):[...new Set([...liste(ad),...l])]]);

/* Maddeleri sayfaya bölünebilir birimlere ayırır: alt başlık + tablo tek birimdir. */
function birimler(parca){const l=[];let b=[];for(const p of parca){b.push(p);if(p.t!=='alt'){l.push(b);b=[]}}if(b.length)l.push(b);return l}

/* Belgeyi sayfalara yerleştirir. olc(html)→{h, birim:[h…], ad} : bir sayfa gövdesine konan HTML'in yüksekliği (mm değil, aynı birimde); H_: kullanılabilir gövde yüksekliği.
 * Bölüm yeni sayfada başlar (bitisik olan sığarsa sürer); madde bölünmeden sığmıyorsa sonraki sayfaya geçer, uzunsa birim birim / satır satır / cümle cümle bölünür. */
function yerlestir(M,olc,H_){
 const sayfalar=[];let s=null;const yeni=()=>{s={html:[],h:0,m:[]};sayfalar.push(s);return s};
 const koy=(html,h,ic=null)=>{s.html.push(html);s.m.push({h,ic});s.h+=h},icindekiler=[];
 const uzunBol=(p,sig,x)=>{ /* tek birimi sığacak parçalara böl */
  if(p.t==='tablo'){const l=[];let a=0;while(a<p.satir.length){let n=p.satir.length-a;while(n>1&&(p.satir[a+n]?.grup||olc(maddeHtml(x,[[{...p,satir:p.satir.slice(a,a+n)}]]))>sig(l.length)))n--;l.push({...p,satir:p.satir.slice(a,a+n)});a+=n}return l}
  if(p.t!=='metin')return[p];
  const l=[];let kalan=p.a.v;
  while(kalan){
   const parca=v=>olc(maddeHtml(x,[[{...p,a:{...p.a,v}}]]))<=sig(l.length);
   if(parca(kalan)){l.push({v:kalan,bag:''});break}
   let lo=1,hi=kalan.length;while(lo<hi){const o=(lo+hi+1)>>1;if(parca(kalan.slice(0,o)))lo=o;else hi=o-1}
   let n=kalan.lastIndexOf('\n',lo),bag='\n';if(n<lo*.6){n=kalan.lastIndexOf(' ',lo);bag=' '}
   if(n<=0){l.push({v:kalan.slice(0,lo),bag:''});kalan=kalan.slice(lo);continue}
   l.push({v:kalan.slice(0,n),bag});kalan=kalan.slice(n+1);
  }
  return l.map((q,i)=>({...p,a:{...p.a,v:q.v},dilim:i+1,bag:q.bag}));
 };
 for(const [bi,b] of M.bolumler.entries()){
  const bh=bolumHtml(b),bH=olc(bh);
  const ilkH=()=>{const x={...b.maddeler[0],no:1,kimlik:`${b.no}.1`};return olc(maddeHtml(x,birimler(x.parca)))};
  if(!s||!b.bitisik||s.h+bH+ilkH()>H_)yeni();
  const basSayfa=sayfalar.length;const bas={bolum:b.no,ad:b.ad,sayfa:sayfalar.length};koy(bh,bH,bas);icindekiler.push(bas);
  b.maddeler.forEach((md,i)=>{
   const x={...md,no:i+1,kimlik:`${b.no}.${i+1}`};
   let br=birimler(md.parca),h=olc(maddeHtml(x,br));
   if(s.h+h>H_){
    const kalan=H_-s.h;
    if(h<=H_&&!(br.length>1&&kalan>H_*.3)&&!s.m[s.m.length-1]?.ic?.bolum)yeni(); /* başlığın hemen ardındaki uzun madde bölünür, başlık yalnız kalmaz */
    else{ /* birim birim yerleştir */
     let grup=[],devam=false;const kapat=()=>{if(!grup.length)return;const z={...x,devam};koy(maddeHtml(z,grup),olc(maddeHtml(z,grup)));if(!devam)icindekiler.push({no:x.no,ad:md.ad,sayfa:sayfalar.length});devam=true;grup=[]};
     for(let u of br){
      if(s.h+olc(maddeHtml({...x,devam},[...grup,u]))<=H_){grup.push(u);continue}
      if(grup.length){kapat();yeni()}else if(s.html.length>1&&olc(maddeHtml({...x,devam},[u]))<=H_)yeni();
      if(s.h+olc(maddeHtml({...x,devam},[u]))<=H_){grup=[u];continue}
      const bas=u.slice(0,-1),p=u[u.length-1];if(H_-s.h<H_*.15)yeni();
      const ilkBos=H_-s.h-(bas.length?olc(`<div class="brf-birim">${bas.map(parcaHtml).join('')}</div>`):0);
      uzunBol(p,n=>n?H_:ilkBos,{...x,devam}).forEach((q,n)=>{if(n){kapat();yeni()}grup=[n?[q]:[...bas,q]]});
     }
     kapat();return;
    }
   }
   const ic={no:x.no,ad:md.ad,sayfa:sayfalar.length};koy(maddeHtml(x,br),h,ic);icindekiler.push(ic);
  });
  /* Bölümün son sayfası büyük ölçüde boş kaldıysa önceki sayfanın sonundaki bütün maddeler ona kaydırılır (ardından bitişik bölüm gelecekse gerek yoktur). */
  const o=sayfalar[sayfalar.length-2];
  if(o&&sayfalar.length>basSayfa&&!M.bolumler[bi+1]?.bitisik&&s.h<H_*.45){
   const tasi=()=>{const m=o.m.pop();s.html.unshift(o.html.pop());s.m.unshift(m);s.h+=m.h;o.h-=m.h;m.ic.sayfa=sayfalar.length},son=()=>o.m[o.m.length-1];
   while(o.m.length>1&&son().ic&&!son().ic.bolum&&s.h<o.h-son().h)tasi();
   if(o.m.length>1&&son().ic?.bolum)tasi(); /* bölüm başlığı sayfa sonunda tek başına kalmaz */
  }
  if(b.son){const ih=imzaHtml(b.son),h=olc(ih);if(s.h+h>H_)yeni();s.html.push(ih);s.h+=h}
 }
 return{sayfalar:sayfalar.map(x=>x.html.join('')),icindekiler};
}
const icSatir=x=>`<div class="brf-ics${x.bolum?' brf-ics--bolum':''}">${x.bolum?`<em>${x.bolum}</em>`:''}<span>${x.bolum?esc(x.ad):`${x.no}. ${esc(x.ad)}`}</span><i></i><b>${x.sayfa}</b></div>`;
/* İçindekiler: bölüm başlığı sayfa sonunda yalnız kalmaz; satırlar sayfalara eşit dağılır. */
function icindekilerSayfalari(l,satirSay=46){
 const n=Math.max(1,Math.ceil(l.length/satirSay)),hedef=Math.ceil(l.length/n),out=[];let a=0;
 for(let i=0;i<n&&a<l.length;i++){let b=i===n-1?l.length:Math.min(l.length,a+hedef);while(b<l.length&&l[b-1]?.bolum)b--;out.push(`${i?'':'<div class="brf-ic-baslik">İÇİNDEKİLER</div>'}<div class="brf-icl">${l.slice(a,b).map(icSatir).join('')}</div>`);a=b}
 return out;
}

global.BrifingCore={ILK_YIL,TOHUM,BRANSLAR,PERSONEL,esc,fold,slug,sayi,yillar,yilKaydir,egitimYili,belgeKimligi,otomatik,yasOf,gorevlendirme,birlesikAd,cozucu,sonHal,model,birimler,yerlestir,icindekilerSayfalari,
 kapakHtml,sayfaHtml,maddeHtml,imzaHtml,alan,bolumHtml,tabloHtml,kapakSvg,kapakResmi,kapakKimligi,FOTO,ROMA,KONULAR,konuAcik,konuYaz};
})(window);
