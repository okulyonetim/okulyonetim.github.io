/* Koruk Asistan — Acil Durum Eylem Planı: saf mantık (ekrandan bağımsız, testlenir)
 * Planın değişmeyen metni data/acil-plan/metin.json dosyasındadır; okula özel bilgiler (okul adı, ekipler, telefonlar, tarihler) tek sayfalık formdan gelir ve metindeki {{alan}} yerlerine yazılır.
 *
 * Bir bilginin değeri şu sırayla bulunur:
 *  1) elle:  o öğretim yılının planında yazılan değer,
 *  2) miras: önceki yılın planındaki değer (yıla bağlı tarihler hariç),
 *  3) oto:   uygulama kayıtları (okul adı, il, müdür, müdür yardımcısı),
 *  4) hazır: okulun gönderdiği belgedeki değer (yalnız kendi okulunda) ya da genel varsayılan.
 * Kayıt: oy_idariBilgiler/acil-plan-<yıl> → { tur:'acil-plan', yil, elle:{anahtar:değer|null}, kaydeden, kayitZamani }. null = elle yazılan değer kaldırıldı.
 * Anahtarlar: f:<alan> (form) · ekip:<ekip> ve telefon (liste) · satir:<öğe> (metin tablosunda satır eklenip silindiyse satır sırası) · m:<öğe>[…] (belge üzerinde değiştirilen metin; '' = metin silindi).
 * Yüklenen krokiler: oy_idariBilgiler/acil-plan-gorsel-<kimlik> → { tur:'acil-plan', yer:'kat'|'toplanma'|'kapak', ad, resim }.
 * Ekran: acil-plan.js · Word: acil-plan-word.js · Kâğıt stili: css/design-system-base.css (.adp-*, ortak kâğıt .brf-*).
 */
(function(global){
'use strict';
if(global.AcilPlanCore)return;
const K=global.BrifingCore;if(!K)throw new Error('Acil Durum Eylem Planı için brifing-core.js gerekli.');
const {esc,fold,egitimYili,yillar}=K,arr=v=>Array.isArray(v)?v:[],dolu=v=>v!==undefined&&v!==null&&String(v).trim()!=='';
const TUR='acil-plan',belgeKimligi=yil=>`${TUR}-${yil}`,gorselKimligi=id=>`${TUR}-gorsel-${id}`,NOKTA='……………………';
const buyuk=s=>String(s??'').toLocaleUpperCase('tr');

/* ── form alanları: [anahtar, ad, ipucu] ── */
const GRUPLAR=[
 {id:'kurum',ad:'Kurum bilgileri',alan:[['okul','Okulun adı','Örnek: Koruk İlk-Ortaokulu'],['il','İl'],['universite','İldeki üniversite','Kriz heyetinde yer alır']]},
 {id:'belge',ad:'Belge bilgileri',alan:[['belgeNo','Doküman No'],['belgeTarih','Doküman tarihi','GG.AA.YYYY'],['revNo','Revizyon No'],['revTarih','Revizyon tarihi','Boşsa noktalı çıkar'],['kapakYil','Kapaktaki yıl'],['kapakTarih','Hazırlanma tarihi','Örnek: Ocak 2026'],['gecerlilik','Geçerlilik tarihi','GG/AA/YYYY']]},
 {id:'onay',ad:'Hazırlayanlar ve onay',alan:[['kulupAd','Afete Hazırlık Kulübü öğretmeni',,'kisi'],['kulupUnvan','Görevi'],['vekilAd','İşveren vekili',,'kisi'],['vekilUnvan','Görevi'],['isverenAd','İşveren',,'kisi'],['isverenUnvan','Görevi'],['onayTarih','Onay tarihi']]}
];
const TEL_ALAN=[['dahiliTel','Dahili telefon','Müdahale tablolarında yer alır'],['disTel','Dış telefon'],['sivilTel','Sivil savunma telefonu'],['zehirTel','Ulusal Zehir Danışma hattı']];
const TATBIKAT=[['tatbikatSaat','Deprem tatbikatının saati'],['tatbikatBuyukluk','Varsayılan deprem büyüklüğü']];
/* Yeni yıla taşınmayan alanlar */
const YILLIK=new Set(['kapakYil','kapakTarih','onayTarih','belgeTarih','revTarih']);
const EKIPLER=[
 {id:'koordinator',ad:'ACİL DURUM KOORDİNATÖRLERİ',kisa:'Acil durum koordinatörleri',uye:'Acil Durum Koordinatörü Üyesi',en:6},
 {id:'sondurme',ad:'SÖNDÜRME EKİBİ LİSTESİ',kisa:'Söndürme ekibi',uye:'Söndürme Ekibi Üyesi',en:6},
 {id:'kurtarma',ad:'KURTARMA EKİBİ LİSTESİ',kisa:'Kurtarma ekibi',uye:'Kurtarma Ekibi Üyesi',en:6},
 {id:'koruma',ad:'KORUMA EKİBİ LİSTESİ',kisa:'Koruma ekibi',uye:'Koruma Ekibi Üyesi',en:4},
 {id:'ilkyardim',ad:'İLK YARDIM EKİBİ LİSTESİ',kisa:'İlk yardım ekibi',uye:'İlk Yardım Ekibi Üyesi',en:5},
 {id:'enerji',ad:'ENERJİ KAYNAKLARI MÜDAHALE EKİBİ LİSTESİ',kisa:'Enerji kaynakları müdahale ekibi',uye:'Enerji Kaynakları Müdahale Ekip Üyesi',en:2}
];
const ILK_GOREV={koordinator:['Acil Durum Koordinatörü','Acil Durum Koordinatör Yrd.'],sondurme:['Söndürme Ekibi Lideri'],kurtarma:['Kurtarma Ekibi Lideri'],koruma:['Koruma Ekibi Lideri'],ilkyardim:['İlk Yardım Ekibi Lideri'],enerji:['Enerji Kaynakları Müdahale Ekip Lideri']};
/* Okulun gönderdiği belgedeki görevliler. Depo herkese açık olduğundan ad yazılmaz: her değer kişinin adının izidir (kisiIzi) ve öğretmen/personel kayıtlarında karşılığı bulununca ad oradan gelir. */
const HAZIR_EKIP={
 koordinator:['37c214dd','814879a4','7abd96ff','dcda0cb7','840422ba','dcfd5310'],sondurme:['37c214dd','dcfd5310','17b8a312','dcda0cb7'],kurtarma:['814879a4','15160622','05583578'],
 koruma:['7abd96ff','99f51be8','3f591e3b'],ilkyardim:['@mudur','840422ba','58431ede'],enerji:['dcda0cb7','dcfd5310']
};
const HAZIR={okul:'Koruk İlk-Ortaokulu',universite:'Fırat Üniversitesi',kulupAd:'7abd96ff'},HAZIR_YIL={'2026-2027':{belgeTarih:'15.08.2026',kapakTarih:'Ocak 2026'}};
const VARSAYILAN={belgeNo:'1',revNo:'1',gecerlilik:'01/01/2032',tatbikatSaat:'09.45',tatbikatBuyukluk:'7,3',zehirTel:'0800 314 79 00, 0312 433 70 01',kulupUnvan:'Afete Hazırlık Kulübü Danışman Öğretmeni',vekilUnvan:'Müdür Yardımcısı',isverenUnvan:'Okul Müdürü'};
const TELEFONLAR=[['İtfaiye','112'],['Afet ve Acil Durum Müdürlüğü (AFAD)','112'],['Ambulans','112'],['Devlet Hastanesi – Santral',''],['Devlet Hastanesi – Kriz Masası',''],['Polis','112'],['İl Emniyet Müdürlüğü',''],['Kolluk Görevlisi',''],['Koordinasyon Görevlisi',''],['Jandarma','112'],['UZEM – Ulusal Zehir Danışma Merkezi','114'],['Doğalgaz Acil','187'],['İl/İlçe Millî Eğitim Müdürlüğü',''],['Acil Durum Koordinatörü',''],['Acil Durum Koordinatör Yardımcısı','']];

function kisiIzi(ad){let h=0x811c9dc5;for(const b of new TextEncoder().encode(fold(ad)))h=Math.imul(h^b,0x01000193)>>>0;return h.toString(16).padStart(8,'0')}
/* Uygulama kayıtlarındaki kişiler: [{ad,unvan,iz}] (öğretmenler, sonra personel) */
function kisiler({ogretmenler=[],personel=[],mudurId='',adBicimi=x=>x}={}){
 const l=[],var_=new Set(),koy=(ad,unvan)=>{ad=adBicimi(String(ad||'').replace(/\s+/g,' ').trim());const iz=kisiIzi(ad);if(!ad||var_.has(iz))return;var_.add(iz);l.push({ad,unvan,iz})};
 const adi=t=>`${t.ad||''} ${t.soyad||''}`.trim()||t.adSoyad||'';
 for(const t of arr(ogretmenler))if(t&&t.aktif!==false)koy(adi(t),String(t.unvan||'').trim()||(mudurId&&String(t.id)===String(mudurId)?'Okul Müdürü':'Öğretmen'));
 for(const p of arr(personel))if(p&&p.aktif!==false)koy(adi(p),String(p.gorev||p.unvan||'Personel').trim());
 return l;
}
/* Uygulama kayıtlarından gelen form değerleri */
function otomatik({okulAdlari={},il='',mudur='',kisi=[],tohum=false}={},yil=egitimYili()){
 const o={il:String(il||'').trim(),isverenAd:mudur,vekilAd:kisi.find(k=>/müdür (yardımcısı|yrd)/i.test(k.unvan)||/mudur (yardimci|yrd)/.test(fold(k.unvan)))?.ad||'',kapakYil:String(parseInt(yil,10)),onayTarih:`…../09/${parseInt(yil,10)}`};
 if(o.il)o.il=o.il.charAt(0).toLocaleUpperCase('tr')+o.il.slice(1).toLocaleLowerCase('tr');
 if(!tohum)o.okul=K.birlesikAd(okulAdlari.ilkokul,okulAdlari.ortaokul,' / ');
 return Object.fromEntries(Object.entries(o).filter(([,v])=>dolu(v)));
}

/* b: {yil, kayitlar:[…], oto, kisi, tohum} */
function cozucu(b){
 const yil=b.yil,harita=new Map(arr(b.kayitlar).filter(x=>/^acil-plan-\d{4}-\d{4}$/.test(x?.id||'')).map(x=>[String(x.id||'').slice(TUR.length+1),x.elle||{}])),kendi=harita.get(yil)||{};
 const onceki=[...harita.keys()].filter(y=>y<yil).sort().reverse().map(y=>harita.get(y)),izli=new Map(arr(b.kisi).map(k=>[k.iz,k])),yok=new Set();
 const miras=k=>{for(const e of onceki)if(e[k]!==undefined&&e[k]!==null)return e[k]};
 const kisiBul=iz=>{if(iz==='@mudur')return b.oto?.isverenAd?izli.get(kisiIzi(b.oto.isverenAd))||{ad:b.oto.isverenAd,unvan:'Okul Müdürü'}:null;const k=izli.get(iz);if(!k&&izli.size)yok.add(iz);return k};
 const hazir=a=>{
  const oto=b.oto?.[a];if(dolu(oto))return{v:oto,s:'oto'};
  const t=b.tohum?(HAZIR_YIL[yil]?.[a]??HAZIR[a]):undefined;if(dolu(t))return a.endsWith('Ad')?{v:kisiBul(t)?.ad||'',s:'oto'}:{v:t,s:'hazir'};
  return dolu(VARSAYILAN[a])?{v:VARSAYILAN[a],s:'hazir'}:{v:'',s:'bos'};
 };
 const alan=a=>{const k=`f:${a}`,h=hazir(a);if(kendi[k]!==undefined&&kendi[k]!==null)return{k,v:String(kendi[k]),s:'elle',ilk:h.v};const m=YILLIK.has(a)?undefined:miras(k);return m!==undefined?{k,v:String(m),s:'miras',ilk:h.v}:{k,...h,ilk:h.v}};
 const hazirListe=ad=>{
  if(ad==='telefon')return TELEFONLAR.map(([yer,tel])=>({yer,tel}));
  const e=EKIPLER.find(x=>`ekip:${x.id}`===ad);if(!e)return[];
  const izler=b.tohum?HAZIR_EKIP[e.id]:e.id==='koordinator'||e.id==='sondurme'?[kisiIzi(b.oto?.vekilAd||'')]:[];
  return Array.from({length:e.en},(_,i)=>{const k=izler[i]?kisiBul(izler[i]):null;return{ad:k?.ad||'',gorev:ILK_GOREV[e.id][i]||e.uye,unvan:k?.unvan||''}});
 };
 const liste=ad=>{const v=Array.isArray(kendi[ad])?kendi[ad]:miras(ad);return Array.isArray(v)?v:hazirListe(ad)};
 return{kendi,alan,liste,elleListe:ad=>Array.isArray(kendi[ad]),metin:k=>{const v=kendi[k]??miras(k);return typeof v==='string'?v:undefined},
  /* Belgedeki görevlilerden uygulama kaydında karşılığı bulunmayanların sayısı (elle doldurulmamış listelerde) */
  bulunamayan(){yok.clear();EKIPLER.forEach(e=>liste(`ekip:${e.id}`));return yok.size}};
}

/* ── metin: {{alan}} yerleri ve **kalın** ── */
const YER=/\{\{(\w+)\}\}/g,SAYFA='\u2060#\u2060';
const yerDeger=(ad,c)=>{if(ad==='sayfaSayisi')return SAYFA;if(ad==='OKUL')return buyuk(c.alan('okul').v)||NOKTA;return c.alan(ad).v||NOKTA};
const doldur=(m,c)=>String(m).replace(YER,(_,ad)=>yerDeger(ad,c));
const bicim=s=>esc(s).replace(/\*\*([^*]+)\*\*/g,'<b>$1</b>').replace(/\n/g,'<br>');
/* Belge üzerinde düzenlenen metni şablona çevirir: şablondaki alanların görünen değerleri yeniden {{alan}} olur; böylece form değişince metin de değişir. */
function sablonaCevir(yeni,sablon,c,sayfa=0){
 let son='',i=0;const s=String(yeni);
 for(const [yer,ad] of String(sablon).matchAll(YER)){const v=ad==='sayfaSayisi'?String(sayfa):yerDeger(ad,c),j=v?s.indexOf(v,i):-1;if(j<0)continue;son+=s.slice(i,j)+yer;i=j+v.length}
 return son+s.slice(i);
}

/* ── şema motoru ──
 * Satırlar kutulara ve bağlantı çizgilerine çevrilir; bütün ölçüler mm'dir ve kâğıt genişliği (190 mm) içinde hesaplanır. Kutu yükseklikleri ekranda ölçülür, çizgiler kutuların gerçek kenarlarına bağlanır.
 * Satır türleri: 'metin' ('?' soru, '!' acil, '|' sorumlu) · {k, yan:[etiket, kutu(lar)], yw, et} yan kutu ve aşağı okun etiketi · {dal:[[ad, satırlar, {w,son}]…]} dallanma (son: aşağıya bağlanmaz)
 *              {iki:[satırlar, satırlar]} iki sütunda süren akış · {not:metin} bağlantısız not. Ekran/PDF: semaHtml · Word: acil-plan-word.js (aynı koordinatlar). */
const SEMA_EN=190,OK_ET=/^(EVET|HAYIR|YOK|VAR)$/;
const TURLER={'?':'soru','!':'acil'};
function semaHazirla(l,kutu){
 const tek=(m,tur='')=>{const t=TURLER[m[0]]||tur;return{html:kutu(TURLER[m[0]]?m.slice(1):m,t),tur:t}};
 return l.map(r=>typeof r==='string'?{b:tek(r)}:r.not?{not:tek(r.not,'not')}:r.iki?{iki:r.iki.map(x=>semaHazirla(x,kutu))}:r.dal?{dal:r.dal.map(([ad,x,o])=>({ad:ad&&!OK_ET.test(ad)?tek(ad,'bas'):null,et:OK_ET.test(ad)?ad:'',w:o?.w||1,son:!!o?.son,l:semaHazirla(x,kutu)}))}:{b:tek(r.k),et:r.et||'',yw:r.yw||0,yan:r.yan?{et:r.yan[0],l:[].concat(r.yan[1]).map(m=>tek(m))}:null});
}
/* olcu(html,sınıf,genişlik) → mm · ARA: kutular arası boşluk */
function semaKur(plan,olcu,ARA=5.6){
 const turu=new Map(),gez=l=>l.forEach(r=>{for(const b of [r.b,r.not,...(r.yan?.l||[]),...(r.dal||[]).map(k=>k.ad)])if(b)turu.set(b.html,b.tur);(r.dal||[]).forEach(k=>gez(k.l));(r.iki||[]).forEach(gez)});gez(plan);
 const olc=(html,w,kucuk)=>olcu(html,kutuSinif(turu.get(html),kucuk),w);
 const K=[],C=[],E=[],y2=n=>Math.round(n*100)/100,cizgi=(n,ok=true)=>{const l=n.filter((p,i)=>!i||Math.abs(p[0]-n[i-1][0])>.01||Math.abs(p[1]-n[i-1][1])>.01).map(p=>p.map(y2));if(l.length>1)C.push({n:l,ok})};
 const koy=(b,x,y,w,h,kucuk)=>K.push({...b,x:y2(x),y:y2(y),w:y2(w),h:y2(h),kucuk});
 /* önceki satırın çıkışlarını tek eksende toplayıp aşağı indirir */
 const bagla=(cikis,cx,ust,y)=>{
  if(!cikis.length)return;if(cikis.length===1&&Math.abs(cikis[0][0]-cx)<.05){cizgi([[cx,cikis[0][1]],[cx,ust]]);return}
  const yj=y+ARA*.42;cikis.forEach(([x,a])=>cizgi([[x,a],[x,yj]],false));const xs=[cx,...cikis.map(q=>q[0])];cizgi([[Math.min(...xs),yj],[Math.max(...xs),yj]],false);cizgi([[cx,yj],[cx,ust]]);
 };
 function yer(l,x0,x1,y,cikis){
  const W=x1-x0,tam=W>150,yanli=l.some(r=>r.yan),en=yanli?W*(tam?.56:.68):Math.min(W,tam?136:W),sol=yanli?x0:(x0+x1-en)/2,cx=sol+en/2,kucuk=!tam;let et='';
  for(const r of l){
   if(r.not){const w=Math.min(W,tam?170:W),h=olc(r.not.html,w,true),u=y+(K.length?ARA*.8:0);koy(r.not,(x0+x1-w)/2,u,w,h,true);y=u+h;if(l.indexOf(r)===0)cikis=[];continue}
   if(r.dal){
    const n=r.dal.length,b=n>4||W<70?2:4,top=r.dal.reduce((a,k)=>a+k.w,0),bir=(W-b*(n-1))/top,var_=cikis.length>0,ek=et?1.6:0,yb=y+ARA*.42+ek,etli=r.dal.some(k=>k.et),ust=var_?yb+(etli?5.2:ARA*.62):y;let x=x0;
    const hizali=yanli&&n===2&&r.dal[0].w===r.dal[1].w; /* yan kutulu şemada ilk dal ana eksende kalır */
    const m=r.dal.map((k,i)=>{const w=hizali?(i?W-en-b:en):bir*k.w,o={k,x,w,cx:x+w/2};x+=w+b;return o});
    if(var_){
     const eks=cikis.length===1?cikis[0][0]:cx;if(cikis.length===1)cizgi([[eks,cikis[0][1]],[eks,yb]],false);else{cikis.forEach(([a,c])=>cizgi([[a,c],[a,yb]],false))}
     const xs=[...m.map(q=>q.cx),...cikis.map(q=>q[0])];cizgi([[Math.min(...xs),yb],[Math.max(...xs),yb]],false);if(et)E.push({x:eks+1.4,y:y+.6,m:et});
     m.forEach(q=>{cizgi([[q.cx,yb],[q.cx,ust]]);if(q.k.et)E.push({x:q.cx+1.4,y:yb+.5,m:q.k.et})});
    }
    const bh=Math.max(0,...m.filter(q=>q.k.ad).map(q=>olc(q.k.ad.html,q.w,true)));let alt=ust;cikis=[];et='';
    for(const q of m){
     let yy=ust,c0=[];if(q.k.ad){koy(q.k.ad,q.x,ust,q.w,bh,true);yy=ust+bh;c0=[[q.cx,yy]]}
     const z=yer(q.k.l,q.x,q.x+q.w,yy,c0);alt=Math.max(alt,z.y);if(!q.k.son)cikis.push(...z.cikis);
    }
    y=alt;continue;
   }
   if(r.iki){
    const w=(W-12)/2,ust=y+(cikis.length?ARA:0),a=yer(r.iki[0],x0,x0+w,ust,[]),xo=x0+W/2,t=ust+4,c2=x1-w,bz=yer(r.iki[1],c2,x1,t,[]),[ax,ay]=a.cikis[0],ilk=K.find(q=>q.y===y2(t)&&q.x>=c2-.1);
    const cx2=ilk?ilk.x+ilk.w/2:c2+w/2;cizgi([[ax,ay],[ax,ay+2.6],[xo,ay+2.6],[xo,ust+1],[cx2,ust+1],[cx2,t]]);y=Math.max(ay+2.6,bz.y);cikis=bz.cikis;et='';continue;
   }
   /* tek kutu ve varsa yanındaki kutular */
   const h0=olc(r.b.html,en,kucuk),yw=r.yw||(tam?62:W*.22),yh=r.yan?r.yan.l.map(b=>olc(b.html,yw,true)):[],yt=yh.reduce((a,b)=>a+b,0)+Math.max(0,yh.length-1)*ARA*.9,sat=Math.max(h0,yt),ust=y+(cikis.length?ARA+(et?1.4:0):K.length&&y>0&&!cikis.length&&K[K.length-1].tur==='not'?ARA*.8:0);
   bagla(cikis,cx,ust+(sat-h0)/2,y);if(et&&cikis.length)E.push({x:cx+1.4,y:y+.9+(sat-h0)/4,m:et});
   koy(r.b,sol,ust+(sat-h0)/2,en,h0,kucuk);
   if(r.yan){let yy=ust+(sat-yt)/2;const xy=x1-yw,orta=ust+sat/2;r.yan.l.forEach((b,i)=>{koy(b,xy,yy,yw,yh[i],true);if(i)cizgi([[xy+yw/2,yy-ARA*.9],[xy+yw/2,yy]]);if(!i){const g=Math.min(Math.max(orta,yy+2),yy+yh[0]-2);if(Math.abs(g-orta)<.1)cizgi([[sol+en,orta],[xy,orta]]);else{const xm=(sol+en+xy)/2;cizgi([[sol+en,orta],[xm,orta],[xm,g],[xy,g]])}if(r.yan.et)E.push({x:sol+en+1.6,y:orta-4.2,m:r.yan.et})}yy+=yh[i]+ARA*.9})}
   y=ust+sat;cikis=[[cx,ust+(sat+h0)/2]];et=r.et||'';
  }
  return{y,cikis};
 }
 const z=yer(plan,0,SEMA_EN,0,[]);return{kutu:K,cizgi:C,etiket:E,h:y2(z.y+.3)};
}
const OK_BOY=2.1,OK_EN=1.15;
/* Ok ucu: son parçanın yönünde küçük üçgen; çizgi üçgenin tabanında biter. */
function okUcu(n){const [a,b]=n.slice(-2),d=Math.hypot(b[0]-a[0],b[1]-a[1])||1,u=[(b[0]-a[0])/d,(b[1]-a[1])/d],t=[b[0]-u[0]*OK_BOY,b[1]-u[1]*OK_BOY],f=p=>p.map(v=>v.toFixed(2)).join(' ');return{taban:t,ucgen:`M${f(b)}L${f([t[0]-u[1]*OK_EN,t[1]+u[0]*OK_EN])}L${f([t[0]+u[1]*OK_EN,t[1]-u[0]*OK_EN])}z`}}
function semaHtml(r){
 let yol='',uc='';for(const c of r.cizgi){const n=c.n.slice();if(c.ok){const o=okUcu(n);n[n.length-1]=o.taban;uc+=o.ucgen}yol+=`M${n.map(p=>p.map(v=>v.toFixed(2)).join(' ')).join('L')}`}
 const st=q=>`left:${q.x}mm;top:${q.y}mm;width:${q.w}mm;height:${q.h}mm`;
 return`<div class="adp-cizim" style="height:${r.h}mm"><svg viewBox="0 0 ${SEMA_EN} ${r.h}" style="width:${SEMA_EN}mm;height:${r.h}mm" data-cizgi="${esc(JSON.stringify(r.cizgi))}" aria-hidden="true"><path class="adp-yol" d="${yol}"/><path class="adp-uc" d="${uc}"/></svg>${r.kutu.map(q=>`<div class="${kutuSinif(q.tur,q.kucuk)}" style="${st(q)}">${q.html}</div>`).join('')}${r.etiket.map(e=>`<b class="adp-et" style="left:${y3(e.x)}mm;top:${y3(e.y)}mm">${esc(e.m)}</b>`).join('')}</div>`;
}
const y3=n=>Math.round(n*100)/100,kutuSinif=(tur,kucuk)=>`adp-kutu${tur?` adp-kutu--${tur}`:''}${kucuk?' adp-kutu--dal':''}`;

/* Hazırlayanlar ve onaylayanlar: kapakta ve son sayfada aynı bilgiler */
const imzaAlani=(c,a)=>`<span class="brf-a" data-k="f:${a}">${esc(c.alan(a).v||NOKTA)}</span>`;
const imzaKisileri=c=>[['kulup',''],['vekil','İşveren Vekili'],['isveren','İşveren']].map(([k,rol])=>`<div><b>${imzaAlani(c,`${k}Ad`)}</b>${imzaAlani(c,`${k}Unvan`)}${rol?`<span>${rol}</span>`:''}</div>`);

/* Metin tablosunun satır anahtarları: belgedeki satır "0","1"…; sonradan eklenen "x…". Hücre: m:<öğe>:<satır>:<sütun> */
const tabloSatirlari=(o,c)=>{const l=c.liste(`satir:${o.id}`);return l.length?l:o.satir.map((_,i)=>String(i))};
const SAYI=/^(\**)\d+\.(?=\s|$)/;
/* Yeni satır sırasını yazar; bütün satırları "1." diye numaralı tabloda numaralar yenilenir. → [[anahtar,değer]] */
function tabloDegistir(o,c,sira){
 const k=`m:${o.id}`,oku=a=>c.metin(`${k}:${a}:0`)??o.satir[a]?.[0]??'',cikti=[[`satir:${o.id}`,sira]];
 if(o.satir.every(x=>SAYI.test(x[0])))sira.forEach((a,i)=>{const v=oku(a),y=v?v.replace(SAYI,`$1${i+1}.`):`${i+1}. `;if(y!==v)cikti.push([`${k}:${a}:0`,y])});
 return cikti;
}

/* ── belge modeli ── → [{t, …, birimler}] : her öğe sayfaya yerleşen birimlere çevrilir */
function belge(metin,c,{gorseller=[],kaynak=x=>x}={}){
 const sablon=new Map(),birim=[],ic=[];
 const al=(k,ilk)=>{const e=c.metin(k),v=e??ilk;sablon.set(k,{sablon:v,ilk,elle:e!==undefined});return v};
 const alanH=(k,ilk,et='span',sinif='')=>{const v=al(k,ilk);return`<${et} class="brf-a${c.metin(k)!==undefined?' brf-a--elle':''}${sinif?' '+sinif:''}" data-k="${esc(k)}">${bicim(doldur(v,c))}</${et}>`};
 const listeH=(ad,i,kol,v,et='td',sinif='')=>`<${et} class="brf-a${sinif?' '+sinif:''}" data-k="${esc(`${ad}:${i}:${kol}`)}">${bicim(v)}</${et}>`;
 const kenar=(i,n,j,m)=>`${j===m-1?' brf-sag':''}${i===n-1?' brf-dip':''}`;
 const tablo=(gen,bas,satir,{sinif=''}={})=>{const t=gen.reduce((a,b)=>a+b,0),n=satir.length;return`<table class="brf-t${sinif}"><colgroup>${gen.map(g=>`<col style="width:${(g/t*100).toFixed(2)}%">`).join('')}</colgroup><thead><tr>${bas.map((x,j)=>`<th class="brf-o${kenar(0,n?2:1,j,bas.length)}">${bicim(doldur(x,c))}</th>`).join('')}</tr></thead><tbody>${satir.map((r,i)=>`<tr class="${i%2?'brf-cift':''}">${r(i,n)}</tr>`).join('')}</tbody></table>`};
 const baslikH=(k,ilk,et)=>ilk||c.metin(k)?`<div class="adp-tab-ad" data-et="${et}">${alanH(k,ilk)}</div>`:'';
 const icKoy=(ad,d,no,capa)=>ic.push({ad,d,no,capa});
 for(const o of metin.ogeler){
  const k=`m:${o.id}`;
  if(o.t==='h'){
   if(al(k,o.m)==='')continue;const capa=`c${ic.length}`,gor=doldur(al(k,o.m),c).replace(/\*\*/g,'');
   if(o.d<4)icKoy(gor,o.d,o.no,capa);
   birim.push({capa,yeni:!!o.yeni,kal:true,bas:o.d,html:o.d===1?`<div class="brf-bolum${o.no?'':' adp-nosuz'}" data-capa="${capa}">${o.no?`<div class="brf-bolum-no">${o.no}</div>`:''}<div class="brf-bolum-ad">${alanH(k,o.m)}</div></div>`:`<div class="adp-h adp-h${o.d}${o.orta?' adp-orta':''}" data-capa="${capa}">${o.no?`<b>${o.no}.</b>`:''}${alanH(k,o.m)}</div>`});
  }else if(o.t==='p'){if(al(k,o.m)!=='')birim.push({html:`<div class="adp-p">${alanH(k,o.m,'div')}</div>`})}
  else if(o.t==='l'){if(al(k,o.m)!=='')birim.push({html:`<div class="adp-l${o.sv?' adp-l--alt':''}"><i>${esc(o.i)}</i>${alanH(k,o.m,'div')}</div>`})}
  else if(o.t==='t'){
   const satir=tabloSatirlari(o,c).map(a=>[a,o.satir[a]||o.bas.map(()=>'')]),capa=`c${ic.length}`;if(o.ad)icKoy(`${doldur(al(`${k}:ad`,o.ad),c)} (TABLO)`,3,'',capa);
   const sar=(l,devam)=>`<div class="adp-tab"${o.ad&&!devam?` data-capa="${capa}"`:''}>${devam?'':baslikH(`${k}:ad`,o.ad||'','tablo')}${tablo(o.gen,o.bas,l.map(([i,r])=>(y,n)=>r.map((h,j)=>alanH(`${k}:${i}:${j}`,h,'td',`${o.orta||o.bas.length===3&&j?'brf-o':''}${kenar(y,n,j,r.length)}`)).join('')),{sinif:' adp-t'})}</div>`;
   birim.push({parca:satir,sar,html:sar(satir),sec:'tbody>tr'});
  }else if(o.t==='s'){
   const capa=`c${ic.length}`,sayac=new Map();icKoy(`${doldur(al(`${k}:ad`,o.ad),c)} (ŞEMA)`,3,'',capa);
   /* kutunun anahtarı ilk metninden türer: şemaya kutu eklenip çıkarılınca elle yazılanlar başka kutuya kaymaz */
   const anahtar=m=>{const h=kisiIzi(m).slice(0,6),n=sayac.get(h)||0;sayac.set(h,n+1);return`${k}:${h}${n?`-${n}`:''}`};
   const kutu=(m,tur)=>{const [y,sor]=m.split('|'),kk=anahtar(m);return`<div class="adp-ic">${alanH(kk,y,'div')}${sor?`<small>${alanH(`${kk}s`,sor)}</small>`:''}</div>`};
   const ad=baslikH(`${k}:ad`,o.ad,'sema'),plan=semaHazirla(o.satir,kutu);
   birim.push({sema:plan,yuzer:true,capa,kur:(olc,ara)=>{const r=semaKur(plan,olc,ara);return`<div class="adp-sema" data-capa="${capa}">${ad}${semaHtml(r)}</div>`}});
  }else if(o.t==='ekip'){
   const e=EKIPLER.find(x=>x.id===o.k),l=c.liste(`ekip:${e.id}`);
   birim.push({html:`<div class="adp-tab"><div class="adp-tab-ad" data-et="tablo"><span>${e.ad}</span></div>${tablo([14,58,66,34,24],['SIRA NO','ADI SOYADI','GÖREVİ','ÜNVANI','İMZA'],l.map((r,i)=>(y,n)=>`<td class="brf-o brf-b${kenar(y,n,0,5)}">${i+1}</td>${listeH(`ekip:${e.id}`,i,'ad',r.ad||'','td',kenar(y,n,1,5).trim())}${listeH(`ekip:${e.id}`,i,'gorev',r.gorev||'','td',kenar(y,n,2,5).trim())}${listeH(`ekip:${e.id}`,i,'unvan',r.unvan||'','td',kenar(y,n,3,5).trim())}<td class="${kenar(y,n,4,5).trim()}"></td>`),{sinif:' adp-t adp-t--ekip'})}</div>`});
  }else if(o.t==='tel'){
   const l=c.liste('telefon');
   birim.push({html:`<div class="adp-tab">${tablo([112,78],['ARANACAK YER','TELEFON'],l.map((r,i)=>(y,n)=>`${listeH('telefon',i,'yer',r.yer||'','td',`brf-b${kenar(y,n,0,2)}`)}${listeH('telefon',i,'tel',r.tel||NOKTA,'td',`brf-o brf-b${kenar(y,n,1,2)}`)}`),{sinif:' adp-t adp-t--tel'})}</div>`});
  }else if(o.t==='kroki'){
   const l=gorseller.filter(g=>g.yer===o.k);
   if(!l.length)birim.push({html:`<div class="adp-kroki-bos"><span class="adp-ekran">Kroki yok. Kat Planı bölümünde çizilen planlar buraya kendiliğinden gelir; formdan resim de ekleyebilirsiniz.</span></div>`});
   for(const g of l)birim.push({html:`<figure class="adp-kroki${o.k==='toplanma'?' adp-kroki--tam':''}"><img src="${esc(g.resim)}" alt="${esc(g.ad||'Kroki')}"></figure>`});
  }else if(o.t==='resim')birim.push({kal:o.w<60,html:`<figure class="adp-resim"><img src="${esc(kaynak(o.src))}" alt="${esc(o.m)}" style="width:${o.w}mm;height:${o.h}mm"></figure>`});
  else if(o.t==='imza'){
   const [kulup,vekil,isveren]=imzaKisileri(c);
   birim.push({html:`<div class="adp-imza">${kulup}${vekil}<em>${imzaAlani(c,'onayTarih')}</em>${isveren}</div>`});
  }
 }
 return{birim,ic,sablon};
}

/* ── kâğıt ── */
const G=ad=>`<i class="brf-g brf-g--${ad}" aria-hidden="true"></i>`;
function ustHtml(c){
 const d=[['Doküman No',c.alan('belgeNo').v],['Tarih',c.alan('belgeTarih').v],['Revizyon Tarihi',c.alan('revTarih').v||'…../…../……'],['Revizyon No',c.alan('revNo').v]];
 return`<div class="brf-ust adp-ust">${G('meb')}<div><div class="brf-okul">${esc(buyuk(c.alan('okul').v)||NOKTA)} MÜDÜRLÜĞÜ</div><div class="brf-ust-ad">ACİL DURUM PLANI</div></div><div class="adp-dok">${d.map(([a,v])=>`<span>${a}</span><b>${esc(v||'……')}</b>`).join('')}</div></div>`;
}
/* ust: '' ise sayfa üst başlıksızdır (yalnız içindekilerin ve planın ilk sayfasında başlık bulunur) */
const sayfaHtml=(ust,govde,no,{olcek=1,sinif=''}={})=>`<section class="brf-sayfa adp-sayfa${sinif?' '+sinif:''}" data-no="${esc(no)}" data-olcek="${olcek}" style="--brf-s:${olcek}">${ust}<div class="brf-govde">${govde}</div><div class="brf-altlik"><span>Sayfa ${esc(no)}</span></div></section>`;
/* Kapak: Brifing Dosyası kapağının zemini ve üst düzeni; altında yıl, hazırlayanlar ve hazırlanma tarihi. Satır yükseklikleri: css .adp-kapak ve acil-plan-word.js KAPAK. */
const kapakSvg=foto=>K.kapakSvg(foto).replace(/<path d="M75 \d+h40v\.6H75z"[^>]*>/,'');
function kapakHtml(c,foto){
 const a=(k,v)=>({k,v,s:'oto'}),okul=`${buyuk(c.alan('okul').v)||NOKTA} MÜDÜRLÜĞÜ`,yil=c.alan('kapakYil').v;
 return K.kapakHtml({foto,tc:'T.C.',il:a('-il',`${buyuk(c.alan('il').v)||NOKTA} İL MİLLÎ EĞİTİM MÜDÜRLÜĞÜ`),okul:{...a('-okul',okul),pt:Math.min(22,Math.floor(22*40/Math.max(40,okul.length)*10)/10)},baslik:'ACİL DURUM\nPLANI',yil:yil?`${yil} YILI`:'',yazi:'',alt:a('-alt',buyuk(c.alan('kapakTarih').v))})
  .replace('brf-sayfa brf-kapak','brf-sayfa adp-sayfa adp-kapak brf-kapak').replace(/<svg[\s\S]*?<\/svg>/,kapakSvg(!!foto)).replace('<div class="brf-kapak-yazi"></div>',`<div class="adp-hazirlayan"><strong>HAZIRLAYANLAR</strong>${imzaKisileri(c).join('')}</div>`);
}
const icHtml=x=>x.d===1?`<div class="brf-ics brf-ics--bolum"><em>${esc(x.no)}</em><span>${esc(x.ad)}</span><i></i><b>${x.sayfa??''}</b></div>`:`<div class="brf-ics adp-ics${x.d}"><span>${x.no?esc(x.no)+'. ':''}${esc(x.ad)}</span><i></i><b>${x.sayfa??''}</b></div>`;

/* Birimleri konu konu sayfalara dizer. o: {olc(html)→yükseklik, parca(html,seçici)→[yükseklik…], H(sayfa sırası)→gövde yüksekliği, sigar(html,H)→satır aralığı daraltılınca sığar mı}.
 * Konu: başlığı, maddeleri, şeması ve tablosu (1. ve 2. düzey başlıkla başlar). Konu bölünmez: kalan yere sığmıyorsa sonraki sayfaya geçer; kısa konular sayfayı paylaşır.
 * Tek sayfadan uzun konu, sayfanın yarıya yakını boş değilse yeni sayfada başlar ve alt başlıklarından (3., 4. düzey) bölünür. Alt başlığı da uzunsa maddeleri akar; şema ve tablolar yine bütün kalır, şemanın önündeki boşluğu aynı alt başlığın metni doldurur. */
function bolKonu(l,duzey){const y=[];let g=null,dolu_=false;for(const b of l){const bas=b.bas&&duzey.includes(b.bas);if(!g||b.yeni||bas&&dolu_){g=[];dolu_=false;y.push(g)}g.push(b);if(!b.bas)dolu_=true}return y}
function yerlestir(birim,o){
 const P=[];let s=null;const {olc,H,sigar=()=>false}=o,ac=()=>{s={html:[],h:0};P.push(s)},sinir=()=>H(P.length-1),kalan=()=>sinir()-s.h,boy=g=>g.reduce((a,b)=>a+olc(b.html),0),koy=b=>{const h=typeof b==='string'?b:b.html;s.html.push(h);s.h+=olc(h)};
 const birlesik=g=>g.map(b=>b.html).join('');
 /* g bütün olarak s sayfasına (bos: yeni sayfaya) girer mi → yerleşecek hâli */
 const uyan=(g,on,h0,Hs)=>{for(const k of g.some(b=>b.dar)?[-1,0,1,2]:[-1]){const d=k<0?g:g.map(b=>b.dar?{...b,html:b.dar[k]}:b);if(h0+boy(d)<=Hs||sigar(on+birlesik(d),Hs))return d}return null};
 function konu(g,duzey){
  if(!s)ac();if(g[0].yeni&&s.html.length)ac();
  let d=uyan(g,s.html.join(''),s.h,sinir());if(d){d.forEach(koy);return}
  if(s.html.length){d=uyan(g,'',0,H(P.length));if(d){ac();d.forEach(koy);return}if(kalan()<sinir()*.45)ac()}
  for(let k=duzey+1;k<5;k++){const l=bolKonu(g,[k]);if(l.length>1){l.forEach(x=>konu(x,k));return}}
  akit(g);
 }
 function akit(g){
  const bekleyen=[];const bosalt=()=>{while(bekleyen.length&&(!s.html.length||olc(bekleyen[0].html)<=kalan()))koy(bekleyen.shift())},yeni=()=>{ac();bosalt()};
  for(let i=0;i<g.length;i++){
   let j=i;while(g[j].kal&&j<g.length-1)j++;const z=g.slice(i,j+1),son=g[j];i=j;
   if(z.length===1&&son.yuzer&&(bekleyen.length||boy(z)>kalan())){const d=!bekleyen.length&&son.dar?.find(h=>olc(h)<=kalan());if(d)koy(d);else{bekleyen.push(son);if(!s.html.length)bosalt()}continue}
   let n=0;while(boy(z)>kalan()&&s.html.length&&n++<40)yeni();
   if(boy(z)<=kalan()||!son.parca){z.forEach(koy);continue}
   /* tek sayfadan uzun tablo satır satır bölünür */
   z.slice(0,-1).forEach(koy);const p=o.parca(son.html,son.sec),taban=olc(son.html)-p.reduce((a,b)=>a+b,0);let a=0,devam=false;
   while(a<son.parca.length){let m=0,h=taban;while(a+m<p.length&&h+p[a+m]<=kalan()){h+=p[a+m];m++}if(!m){if(s.html.length){ac();continue}m=1}koy(son.sar(son.parca.slice(a,a+m),devam));a+=m;devam=true;if(a<son.parca.length)ac()}
  }
  while(bekleyen.length){bosalt();if(bekleyen.length)ac()}
 }
 bolKonu(birim,[1,2]).forEach(g=>konu(g,2));
 return P.map(x=>x.html.join(''));
}
global.AcilPlanCore={TUR,NOKTA,SAYFA,GRUPLAR,TEL_ALAN,TATBIKAT,EKIPLER,TELEFONLAR,YILLIK,esc,fold,egitimYili,yillar,belgeKimligi,gorselKimligi,kisiIzi,kisiler,otomatik,cozucu,doldur,bicim,sablonaCevir,belge,ustHtml,sayfaHtml,kapakHtml,kapakSvg,tabloSatirlari,tabloDegistir,icHtml,yerlestir,semaHazirla,semaKur};
})(window);
