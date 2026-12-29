/* Koruk Asistan — Acil Durum Eylem Planı
 * İki görünüm: "Bilgi Formu" (okula özel bütün bilgiler tek sayfada) ve "Plan" (A4 sayfalar; metinler sayfanın üzerinde de düzenlenir).
 * Okul adı, müdür, müdür yardımcısı ve ekip üyeleri uygulama kayıtlarından, tahliye krokileri Kat Planı bölümünden gelir. Her yılın planı ayrı saklanır; yeni yıl önceki yılın bilgileriyle başlar.
 * Yönetim dışındaki hesaplar (öğretmen) planı yalnız okur, yazdırır ve Word olarak indirir; profildeki "Acil durum görevim" bölümü gorevler() ile dolar.
 * Kayıt: oy_katPlanlari/acil-plan-<yıl> (yönetim yazar). Mantık: acil-plan-core.js · Word: acil-plan-word.js · Metin: data/acil-plan/metin.json · Stil: css/design-system-base.css (.adp-*, .brf-*).
 */
(function(global){
'use strict';
if(global.AcilPlanModule)return;
const C=global.AcilPlanCore,B=global.SinifBaglam,K=global.BrifingCore;
if(!C||!B||!K)throw new Error('Acil Durum Eylem Planı için gerekli bileşenler yüklenmedi.');
/* Plan kayıtları ve görselleri katPlanlari'ndadır: giriş yapan herkes okur, yönetim yazar. */
const {esc}=C,{rows}=B,TIP='katPlanlari',KAT=TIP,ESKI='idariBilgiler',EK=['personel',TIP],MM=96/25.4,BOS_PAY=.97,OLCEK_ENCOK=1.7;
const KAT_SRC=['js/modules/kat-plani-core.js?v=4','js/modules/kat-plani-simge.js?v=4','js/modules/kat-plani-cizim.js?v=4'];
const KAYNAK={oto:'Kendiliğinden dolduruldu',hazir:'Hazır bilgi',miras:'Önceki yılın planından',elle:'Elle yazıldı',bos:''};
let S=null,unsubs=[],zaman=0,metin=null,gorunum='form';
const resimBellek=new Map(),katBellek=new Map(),olcuBellek=new Map(),olcekBellek=new Map();

/* ── veri ── */
const kokBul=()=>document.querySelector('[data-adp-page]');
const okulKaydi=()=>B.okulKaydi();
const tohumMu=()=>{const o=okulKaydi(),k=`${o.ilkokulKurumKodu||''} ${o.ortaokulKurumKodu||''}`;return/719060|719089/.test(k)||!k.trim()&&/^koruk\b/.test(C.fold(o.okulAdi||'koruk'))};
const depodan=()=>rows(TIP).filter(x=>x?.tur===C.TUR);
const adBicimi=x=>B.adBicimi(x);
function belgeAl(){const id=C.belgeKimligi(S.yil),x=depodan().find(r=>r.id===id);S.belge=x?{...x,elle:{...(x.elle||{})}}:{id,elle:{}}}
function cozucu(){const k=cozucuKur(S.yil,S.belge);S.kisi=k.kisi;return k.c}
function cozucuKur(yil,belge){
 const kisi=C.kisiler({ogretmenler:rows('ogretmenler'),personel:rows('personel'),mudurId:okulKaydi().mudurId,adBicimi}),tohum=tohumMu(),ad=k=>global.SchoolIdentity?.okulAdi?.(k)||okulKaydi()[`${k}Adi`]||'';
 return{kisi,c:C.cozucu({yil,kayitlar:[...depodan().filter(x=>x.id!==belge.id),belge],kisi,tohum,oto:C.otomatik({okulAdlari:{ilkokul:ad('ilkokul'),ortaokul:ad('ortaokul')},il:okulKaydi().il,mudur:B.okulMuduru(),kisi,tohum},yil)})};
}
/* Öğretmenin bu yılki plandaki görevleri (ekip üyeliği ve imza yetkisi). → {yil, liste:[{ekip, gorev}]} */
function gorevler(ogretmenId){
 const yil=C.egitimYili(),t=rows('ogretmenler').find(x=>String(x.id)===String(ogretmenId));if(!t)return{yil,liste:[]};
 const id=C.belgeKimligi(yil),{c}=cozucuKur(yil,depodan().find(x=>x.id===id)||{id,elle:{}}),iz=C.kisiIzi(B.adSoyad(t)),benim=v=>!!v&&C.kisiIzi(v)===iz,liste=[];
 for(const e of C.EKIPLER)for(const r of c.liste(`ekip:${e.id}`))if(benim(r.ad))liste.push({ekip:e.kisa,gorev:r.gorev||e.uye});
 for(const [a,gorev] of [['isverenAd','İşveren'],['vekilAd','İşveren Vekili'],['kulupAd','Afete Hazırlık Kulübü Danışman Öğretmeni']])if(benim(c.alan(a).v))liste.push({ekip:'Planı hazırlayanlar',gorev});
 return{yil,liste};
}
const koleksiyonlar=async()=>{await B.hazirla(EK);/* Çekme başarısız olsa da cihazdaki kayıtlarla devam edilir. */if(navigator.onLine)try{await global.SyncEngine?.pull?.([TIP],{force:true})}catch(e){console.warn('[AcilPlan/cek]',e?.message||e)}};
/* Eski sürüm planı yalnız yönetimin okuyabildiği idariBilgiler'e yazardı; yönetim hesabı planı açınca kayıtlar taşınır. */
async function eskiKayitlariTasi(){
 const D=global.DeviceData;if(!B.isManager()||!navigator.onLine||!D?.set||!D.remove)return;
 await B.hazirla([ESKI]);await global.SyncEngine?.pull?.([ESKI,TIP],{force:true});
 for(const {id,...veri} of rows(ESKI).filter(x=>x?.tur===C.TUR)){
  if(!depodan().some(x=>x.id===id))await D.set(TIP,global.COL[TIP],id,veri,{merge:true});
  await D.remove(ESKI,global.COL[ESKI],id);
 }
}
const kullanici=()=>{const u=B.user();return String(u.adSoyad||[u.ad,u.soyad].filter(Boolean).join(' ')||u.kullaniciAdi||'').trim()};
async function kaydet({zorla=false}={}){
 clearTimeout(zaman);if(!S||!S.duzenler||!S.kirli&&!zorla)return true;
 const D=global.DeviceData,kol=global.COL?.[TIP];if(!D?.set||!kol){global.toast?.('Kayıt hazır değil; biraz sonra yeniden deneyin.');return false}
 const durum=S;durum.kirli=false;const veri={tur:C.TUR,yil:S.yil,elle:S.belge.elle,kaydeden:kullanici(),kayitZamani:new Date().toISOString()};
 try{await D.set(TIP,kol,S.belge.id,veri,{merge:true});Object.assign(durum.belge,veri);if(S===durum){durumYaz('Kaydedildi');bilgiYaz()}return true}
 catch(e){durum.kirli=true;console.error('[AcilPlan/kayıt]',e);global.toast?.('Plan kaydedilemedi: '+(e?.message||e));return false}
}
async function ulastiMi(id){const Q=global.KorukLocalFirst;if(!Q?.flush||!Q.pending)return true;if(!navigator.onLine)return false;try{await Q.flush();return!(await Q.pending()).some(x=>x?.id===id)}catch(_){return false}}
async function kaydetDugmesi(){
 alaniIsle();if(!await kaydet({zorla:true}))return;const ok=await ulastiMi(S.belge.id);
 durumYaz(ok?'Veritabanına kaydedildi':'Cihaza kaydedildi');global.toast?.(ok?`${S.yil} acil durum eylem planı veritabanına kaydedildi.`:'Cihaza kaydedildi; internet bağlantısı gelince veritabanına gönderilecek.');
}
function yazHepsi(l){if(!S.duzenler)return;S.geri.push(l.map(([k])=>[k,k in S.belge.elle?S.belge.elle[k]:null]));if(S.geri.length>60)S.geri.shift();for(const [k,v] of l)S.belge.elle[k]=v;S.kirli=true;S.eski=true;durumYaz('Kaydediliyor…');clearTimeout(zaman);zaman=setTimeout(kaydet,700)}
const yaz=(k,v)=>yazHepsi([[k,v]]);
const listeAnahtari=k=>{const m=/^(ekip:\w+|telefon):(\d+):(\w+)$/.exec(k);return m?{ad:m[1],i:Number(m[2]),kol:m[3]}:null};
/* Bir alanın yeni değerini yazar (form ve belge aynı yolu kullanır). Değişiklik olduysa true. */
function degistir(k,v){
 const c=S.c,L=listeAnahtari(k);
 if(L){
  const l=c.liste(L.ad).map(r=>({...r})),r=l[L.i];if(v===C.NOKTA)v='';if(!r||String(r[L.kol]??'')===v)return false;r[L.kol]=v;
  if(L.kol==='ad'&&L.ad!=='telefon'){const kisi=S.kisi.find(x=>x.iz===C.kisiIzi(v));if(kisi)r.unvan=kisi.unvan;else if(!v)r.unvan=''}
  yaz(L.ad,l);S.c=cozucu();return true;
 }
 if(k.startsWith('f:')){const a=c.alan(k.slice(2));if(v===C.NOKTA)v='';if(a.v===v)return false;yaz(k,v);S.c=cozucu();return true}
 const x=S.belgeModeli?.sablon.get(k);if(!x)return false;const y=C.sablonaCevir(v,x.sablon,c,S.sayfalar.length);if(y===x.sablon)return false;
 yaz(k,y===x.ilk?null:y);S.c=cozucu();return true;
}
/* Satır ekleme ve silme: ekipler, telefonlar (ad=liste) ve metin tabloları (ad=m:<öğe>). i: satır; eklenen satır onun altına gelir. → yeni satırın ilk alanı */
const satirBul=k=>{const L=listeAnahtari(k),m=/^(m:[^:]+):(\w+):\d+$/.exec(k);return L?{ad:L.ad,i:String(L.i)}:m?{ad:m[1],i:m[2]}:null};
const tabloOgesi=ad=>metin?.ogeler.find(o=>o.t==='t'&&`m:${o.id}`===ad);
function satirEkle(ad,i){
 const o=tabloOgesi(ad);let odak;
 if(o){const l=C.tabloSatirlari(o,S.c).slice(),y='x'+Date.now().toString(36);l.splice(l.indexOf(i)+1,0,y);yazHepsi(C.tabloDegistir(o,S.c,l));odak=`${ad}:${y}:0`}
 else{const l=S.c.liste(ad).map(r=>({...r})),n=i===undefined?l.length:Number(i)+1,tel=ad==='telefon';l.splice(n,0,tel?{yer:'',tel:''}:{ad:'',gorev:C.EKIPLER.find(e=>`ekip:${e.id}`===ad).uye,unvan:''});yaz(ad,l);odak=`${ad}:${n}:${tel?'yer':'ad'}`}
 S.c=cozucu();ciz(odak);
}
function satirSil(ad,i){
 const o=tabloOgesi(ad),l=(o?C.tabloSatirlari(o,S.c):S.c.liste(ad)).slice();if(l.length<2){global.toast?.('Son satır silinemez.');return}
 l.splice(o?l.indexOf(i):Number(i),1);if(o)yazHepsi(C.tabloDegistir(o,S.c,l));else yaz(ad,l);
 S.c=cozucu();ciz();if(gorunum==='plan')global.toast?.('Satır silindi. “Geri al” ile dönebilirsiniz.');
}
function geriAl(){const l=S.geri.pop();if(!l)return;for(const [k,v] of l)S.belge.elle[k]=v;S.kirli=true;S.eski=true;clearTimeout(zaman);zaman=setTimeout(kaydet,700);S.c=cozucu();ciz()}

/* ── görseller ── */
const resimOku=src=>new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>no(new Error('Resim açılamadı.'));i.src=src});
async function gomulu(src,w,h,tip='image/png'){if(!resimBellek.has(src)){const i=await resimOku(src),c=document.createElement('canvas');c.width=w||i.naturalWidth;c.height=h||i.naturalHeight;const t=c.getContext('2d');if(tip==='image/jpeg'){t.fillStyle='white';t.fillRect(0,0,c.width,c.height)}t.drawImage(i,0,0,c.width,c.height);resimBellek.set(src,c.toDataURL(tip,.9))}return resimBellek.get(src)}
const kaynak=ad=>resimBellek.get(`assets/acil-plan/${ad}`)||`assets/acil-plan/${ad}`;
/* Kat Planı bölümündeki katlar; adında toplanma/bahçe geçen kat toplanma bölgesi krokisidir (formdan değiştirilebilir). */
function katlar(){
 const l=rows(KAT).filter(r=>r?.tur==='kat').slice().sort((a,b)=>(a.sira||0)-(b.sira||0)||String(a.ad).localeCompare(String(b.ad),'tr')),gizli=S.c.liste('kroki-'),sec=S.c.alan('toplanmaKat').v;
 return l.map(k=>({id:String(k.id),ad:String(k.ad||'Kat'),acik:!gizli.includes(String(k.id)),yer:(sec?sec===String(k.id):/toplan|bahce|vaziyet|yerleske/.test(C.fold(k.ad)))?'toplanma':'kat',kayit:k}));
}
const yuklenen=yer=>depodan().filter(x=>x.resim&&(!yer||x.yer===yer));
const katAnahtari=k=>`${k.id}|${k.kayit.guncellendi||''}|${String(rows(KAT).find(r=>r?.tur==='altlik'&&String(r.katId)===k.id)?.veri||'').length}`;
let katIs=null;
function krokiHazirla(){
 const eksik=katlar().filter(k=>k.acik&&!katBellek.has(katAnahtari(k)));if(!eksik.length)return Promise.resolve(false);
 return katIs||(katIs=(async()=>{
  for(const [i,ad] of ['KatPlaniCore','KatPlaniSimge','KatPlaniCizim'].entries())if(!global[ad])await global.AppLoader?.loadScript?.(KAT_SRC[i]);
  const P=global.KatPlaniCore,Z=global.KatPlaniCizim;if(!P||!Z)throw new Error('Kat Planı bileşenleri yüklenemedi.');
  const ay=P.normalizeAyar(rows(KAT).find(r=>r?.tur==='ayar')||{}),d=new Date(),ayar={...ay,okulAdi:ay.okulAdi||S.c.alan('okul').v,onayAd:ay.onayAd||S.c.alan('isverenAd').v,onayTarih:ay.onayTarih||d.toLocaleDateString('tr-TR',{day:'2-digit',month:'2-digit',year:'numeric'})};
  for(const k of eksik){
   const a=katAnahtari(k);try{const alt=rows(KAT).find(r=>r?.tur==='altlik'&&String(r.katId)===k.id),im=await Z.resimYukle(alt?.veri||'');katBellek.set(a,Z.sayfaCiz(P.normalizeKat(k.kayit),im,ayar,-1,{boyut:'A4',ppm:7}).toDataURL('image/jpeg',.86))}
   catch(e){console.warn('[AcilPlan/kroki]',k.ad,e);katBellek.set(a,'')}
   await new Promise(r=>setTimeout(r,0));
  }
  return true;
 })().finally(()=>{katIs=null}));
}
function gorseller(){
 const l=katlar().filter(k=>k.acik).map(k=>({yer:k.yer,ad:k.ad,resim:katBellek.get(katAnahtari(k))||''})).filter(x=>x.resim);
 return[...l,...yuklenen('kat'),...yuklenen('toplanma')];
}
const kapakFoto=()=>yuklenen('kapak')[0]?.resim||K.kapakResmi(rows(ESKI),S.yil);
/* Veritabanı belgesi 1 MB ile sınırlıdır; resim bu sınırın altına sıkıştırılır. */
async function resimKaydet(f,yer){
 const u=URL.createObjectURL(f);let im;try{im=await resimOku(u)}finally{URL.revokeObjectURL(u)}
 const k=Math.min(1,2000/Math.max(im.naturalWidth,im.naturalHeight)),c=document.createElement('canvas');c.width=Math.round(im.naturalWidth*k);c.height=Math.round(im.naturalHeight*k);const t=c.getContext('2d');t.fillStyle='white';t.fillRect(0,0,c.width,c.height);t.drawImage(im,0,0,c.width,c.height);
 let q=.88,v=c.toDataURL('image/jpeg',q);while(v.length>650000&&q>.3){q-=.08;v=c.toDataURL('image/jpeg',q)}
 if(v.length>950000)throw new Error('Resim çok büyük; daha küçük bir resim seçin.');
 const D=global.DeviceData,kol=global.COL?.[TIP];if(!D?.set||!kol)throw new Error('Kayıt hazır değil; biraz sonra yeniden deneyin.');
 const id=yer==='kapak'?C.gorselKimligi('kapak'):C.gorselKimligi(Date.now().toString(36));
 await D.set(TIP,kol,id,{tur:C.TUR,yer,ad:String(f.name||'Resim').replace(/\.[^.]+$/,'').slice(0,80),resim:v,kaydeden:kullanici()},{merge:false});
 S.eski=true;ciz();const ok=await ulastiMi(id);global.toast?.(ok?'Resim veritabanına kaydedildi.':'Resim cihaza kaydedildi; internet gelince gönderilecek.');
}
async function resimSil(id){await global.DeviceData.remove(TIP,global.COL[TIP],id);S.eski=true;ciz();global.toast?.('Resim kaldırıldı.')}

/* ── sayfalama ── */
function olcer(kok){
 const d=document.createElement('div');d.className='ka-report brf-olcer';d.innerHTML='<section class="brf-sayfa adp-sayfa"><div class="brf-govde"></div></section>';kok.appendChild(d);const s=d.firstChild,g=s.firstChild;s.style.cssText='height:auto;overflow:visible;--brf-s:1';
 return{el:d,
  /* Bütün birimler tek yerleşimde ölçülür; yalnız değişen birim yeniden ölçülür. */
  toplu(l){const y=[...new Set(l)].filter(h=>!olcuBellek.has(h));if(!y.length)return;g.innerHTML=y.map(h=>`<div style="display:flow-root">${h}</div>`).join('');[...g.children].forEach((e,i)=>olcuBellek.set(y[i],e.getBoundingClientRect().height));g.innerHTML=''},
  olc(h){if(!olcuBellek.has(h))this.toplu([h]);return olcuBellek.get(h)},
  parca(h,sec){g.innerHTML=h;const l=[...(sec.startsWith(':scope')?g.firstChild:g).querySelectorAll(sec)].map(e=>e.getBoundingClientRect().height);g.innerHTML='';return l},
  /* Satır aralığı en çok %30 daraltılınca sığıyor mu (yazı boyu değişmez) */
  sigar(h,H){const a='s'+Math.round(H)+h;if(!olcekBellek.has(a)){s.style.setProperty('--brf-s',.7);g.innerHTML=h;olcekBellek.set(a,g.getBoundingClientRect().height<=H);s.style.setProperty('--brf-s',1);g.innerHTML=''}return olcekBellek.get(a)},
  olcek(h,H){const ad=Math.round(H)+h;if(olcekBellek.has(ad))return olcekBellek.get(ad);g.innerHTML=h;const sigar=x=>{s.style.setProperty('--brf-s',x);return g.getBoundingClientRect().height<=H};let r=1;
   if(!sigar(1)){let lo=.6,hi=1;for(let i=0;i<6;i++){const o=(lo+hi)/2;if(sigar(o))lo=o;else hi=o}r=Math.floor(lo*100)/100}
   else if(g.getBoundingClientRect().height>H*.62){let lo=1,hi=OLCEK_ENCOK;if(sigar(hi))r=hi;else{for(let i=0;i<6;i++){const o=(lo+hi)/2;if(sigar(o))lo=o;else hi=o}r=Math.floor(lo*100)/100}}
   s.style.setProperty('--brf-s',1);g.innerHTML='';olcekBellek.set(ad,r);return r}};
}
function sayfala(kok){
 if(!S.eski&&S.sayfalar.length)return S.sayfalar;if(olcuBellek.size>4000)olcuBellek.clear();if(olcekBellek.size>1500)olcekBellek.clear();
 S.c=cozucu();const c=S.c,M=S.belgeModeli=C.belge(metin,c,{gorseller:gorseller(),kaynak,duzenler:S.duzenler}),o=olcer(kok),ust=C.ustHtml(c);
 try{
  const boy=u=>{const k=document.createElement('div');k.innerHTML=C.sayfaHtml(u,'','1');o.el.appendChild(k);const h=k.querySelector('.brf-govde').getBoundingClientRect().height*BOS_PAY;k.remove();return h},Hust=boy(ust),H=boy(''),Hs=i=>i?H:Hust,yer_={olc:h=>o.olc(h),parca:(h,s)=>o.parca(h,s),H:Hs,sigar:(h,x)=>o.sigar(h,x)};
  /* şemalar: önce bütün kutular topluca ölçülür, sonra kutu ve çizgiler yerleştirilir */
  const kutuH=(h,sinif,w)=>`<div class="${sinif}" style="position:static;width:${Math.round(w*100)/100}mm">${h}</div>`,sema=M.birim.filter(b=>b.kur),liste=[];sema.forEach(b=>b.kur((h,c,w)=>{liste.push(kutuH(h,c,w));return 10}));o.toplu(liste);const olcM=(h,c,w)=>o.olc(kutuH(h,c,w))/MM;sema.forEach(b=>{b.html=b.kur(olcM)});o.toplu(sema.map(b=>b.html));
  for(const b of sema)for(let ara=5;ara>=3.4&&o.olc(b.html)>H;ara-=.4)b.html=b.kur(olcM,ara); /* tek sayfaya sığmayan şemada aralıklar daralır */
  for(const b of sema)b.dar=[4.8,4.1,3.4].map(ara=>b.kur(olcM,ara));o.toplu(sema.flatMap(b=>b.dar));
  o.toplu(M.birim.map(b=>b.html));
  const govde=C.yerlestir(M.birim,yer_);
  const yer=new Map();govde.forEach((h,i)=>{for(const m of h.matchAll(/data-capa="(c\d+)"/g))if(!yer.has(m[1]))yer.set(m[1],i+1)});
  M.ic.forEach(x=>{x.sayfa=yer.get(x.capa)});
  const icb=[{html:'<div class="brf-ic-baslik">İÇİNDEKİLER</div>',kal:true},...M.ic.filter(x=>x.ad).map(x=>({html:C.icHtml(x)}))];o.toplu(icb.map(b=>b.html));const icS=C.yerlestir(icb,{...yer_,H:i=>Hs(i)*.96,sigar:undefined});
  const n=1+icS.length+govde.length,sayi=h=>h.split(C.SAYFA).join(String(n));
  S.sayfalar=[C.kapakHtml(c,kapakFoto()),...icS.map((h,i)=>C.sayfaHtml(i?'':ust,h,K.ROMA[i+2],{sinif:'brf-onsayfa'})),...govde.map((h,i)=>C.sayfaHtml(i?'':ust,sayi(h),i+1,{olcek:o.olcek(h,Hs(i))}))];
  S.eski=false;return S.sayfalar;
 }finally{o.el.remove()}
}

/* ── form ── */
const alanH=([a,ad,ip,tur])=>{const x=S.c.alan(a),geri=x.s==='elle'&&x.ilk!==undefined&&x.ilk!==x.v&&x.ilk!=='';return`<label class="ka-field"><span class="ka-field__label">${esc(ad)}</span><input class="ka-input" data-k="f:${a}" value="${esc(x.v)}"${ip?` placeholder="${esc(ip)}"`:''}${tur==='kisi'?' list="adp-kisiler"':''} autocomplete="off"><small class="ka-muted adp-kaynak">${KAYNAK[x.s]||'Henüz yazılmadı'}${geri?` · <button type="button" class="adp-bag" data-adp-oto="f:${a}">“${esc(x.ilk)}” değerine dön</button>`:''}</small></label>`};
const kart=(id,ad,ic,alt='')=>`<article class="ka-card adp-kart" data-adp-kart="${id}"><div class="ka-card__body ka-stack"><div><h3>${esc(ad)}</h3>${alt?`<p class="ka-muted">${alt}</p>`:''}</div>${ic}</div></article>`;
const girdi=(ad,i,kol,v,et,liste='')=>`<label class="ka-field"><span class="ka-field__label">${et}</span><input class="ka-input" data-k="${ad}:${i}:${kol}" value="${esc(v||'')}"${liste?` list="${liste}"`:''} autocomplete="off"></label>`;
const silD=(ad,i,m)=>`<button type="button" class="ka-btn ka-btn--ghost ka-btn--sm adp-sil" data-adp-satir-sil="${ad}" data-i="${i}" aria-label="${esc(m)} satırını sil">Sil</button>`;
function ekipH(e){
 const ad=`ekip:${e.id}`,l=S.c.liste(ad);
 return`<details class="adp-ekip" data-adp-ac="${ad}"${S.acik.has(ad)?' open':''}><summary><span>${esc(e.kisa)}</span><small class="ka-muted">${l.filter(r=>r.ad).length} kişi</small></summary><div class="ka-stack">${l.map((r,i)=>`<div class="adp-satir"><b>${i+1}</b>${girdi(ad,i,'ad',r.ad,'Adı soyadı','adp-kisiler')}${girdi(ad,i,'gorev',r.gorev,'Görevi')}${girdi(ad,i,'unvan',r.unvan,'Ünvanı')}${silD(ad,i,r.ad||'Boş')}</div>`).join('')}<div class="brf-eylem"><button type="button" class="ka-btn ka-btn--secondary ka-btn--sm" data-adp-satir-ekle="${ad}">Kişi ekle</button>${S.c.elleListe(ad)?`<button type="button" class="ka-btn ka-btn--ghost ka-btn--sm" data-adp-oto="${ad}">İlk hâline dön</button>`:''}</div></div></details>`;
}
function krokiH(){
 const l=katlar(),y=yuklenen(),satir=x=>`<li><span>${esc(x.ad)}<small class="ka-muted"> — ${{kat:'yerleşim krokisi',toplanma:'toplanma bölgesi',kapak:'kapak resmi'}[x.yer]}</small></span><button type="button" class="ka-btn ka-btn--ghost ka-btn--sm" data-adp-resim-sil="${esc(x.id)}">Kaldır</button></li>`;
 return`${l.length?`<div class="brf-ic-konu">${l.map(k=>`<label><input type="checkbox" data-adp-kat="${esc(k.id)}"${k.acik?' checked':''}><span>${esc(k.ad)}</span></label>`).join('')}</div><label class="ka-field"><span class="ka-field__label">Toplanma bölgesi krokisi</span><select class="ka-select" data-adp-toplanma><option value="">Ada göre kendiliğinden seçilsin</option>${l.map(k=>`<option value="${esc(k.id)}"${S.c.alan('toplanmaKat').v===k.id?' selected':''}>${esc(k.ad)}</option>`).join('')}</select></label>`:'<p class="ka-muted">Kat Planı bölümünde kayıtlı plan yok. Planları orada çizebilir ya da aşağıdan resim yükleyebilirsiniz.</p>'}
 ${y.length?`<ul class="brf-eksik">${y.map(satir).join('')}</ul>`:''}<div class="brf-eylem"><button type="button" class="ka-btn ka-btn--secondary ka-btn--sm" data-adp-yukle="kat">Yerleşim krokisi yükle</button><button type="button" class="ka-btn ka-btn--secondary ka-btn--sm" data-adp-yukle="toplanma">Toplanma krokisi yükle</button><button type="button" class="ka-btn ka-btn--secondary ka-btn--sm" data-adp-yukle="kapak">Kapak resmi yükle</button><button type="button" class="ka-btn ka-btn--ghost ka-btn--sm" data-adp-katplani>Kat Planı’nı aç</button></div>`;
}
function formH(){
 S.c=cozucu();const g=(l,dar)=>`<div class="ka-grid adp-izgara${dar?' adp-izgara--dar':''}">${l.map(alanH).join('')}</div>`,yok=S.c.bulunamayan(),tel=S.c.liste('telefon'),mt=Object.entries(S.belge.elle).filter(([k,v])=>k.startsWith('m:')&&typeof v==='string'||k.startsWith('satir:')&&Array.isArray(v));
 return`<datalist id="adp-kisiler">${S.kisi.map(k=>`<option value="${esc(k.ad)}">${esc(k.unvan)}</option>`).join('')}</datalist>
 ${C.GRUPLAR.map(x=>kart(x.id,x.ad,g(x.alan,x.id==='belge'))).join('')}
 ${kart('ekip','Acil durum ekipleri',(yok?`<p class="adp-uyari" role="status">Belgedeki ${yok} görevlinin adı öğretmen ve personel kayıtlarında bulunamadı; o satırlar boş kaldı.</p>`:'')+C.EKIPLER.map(ekipH).join(''),'Adı listeden seçince ünvanı kendiliğinden dolar; listede olmayan kişiyi yazabilirsiniz.')}
 ${kart('telefon','Acil durum telefonları',`<div class="ka-stack">${tel.map((r,i)=>`<div class="adp-satir adp-satir--tel">${girdi('telefon',i,'yer',r.yer,'Aranacak yer')}${girdi('telefon',i,'tel',r.tel,'Telefon')}${silD('telefon',i,r.yer||'Boş')}</div>`).join('')}</div><div class="brf-eylem"><button type="button" class="ka-btn ka-btn--secondary ka-btn--sm" data-adp-satir-ekle="telefon">Telefon ekle</button></div>${g(C.TEL_ALAN)}`,'Boş bırakılan numaralar planda noktalı çıkar.')}
 ${kart('tatbikat','Tatbikat',g(C.TATBIKAT,true))}
 ${kart('kroki','Krokiler ve kapak',krokiH(),'Kat Planı bölümündeki planlar kendiliğinden eklenir; işareti kaldırılanlar plana girmez.')}
 ${mt.length?kart('metin','Değiştirilen metinler',`<p class="ka-muted">Plan üzerinde ${mt.length} metin ya da tablo satırı değişikliği var.</p><div class="brf-eylem"><button type="button" class="ka-btn ka-btn--ghost ka-btn--sm" data-adp-metin-sifirla>Hepsini ilk hâline döndür</button></div>`):''}`;
}

/* ── ekran ── */
const DUZ=(()=>{try{const d=document.createElement('div');d.contentEditable='plaintext-only';return d.contentEditable==='plaintext-only'?'plaintext-only':'true'}catch(_){return'true'}})();
let durumZaman=0;
function durumYaz(t){const e=kokBul()?.querySelector('[data-adp-kayit]');if(!e)return;e.textContent=t;clearTimeout(durumZaman);durumZaman=setTimeout(()=>{e.textContent=''},4000);const g=kokBul().querySelector('[data-adp-geri]');if(g)g.hidden=!S.geri.length}
function bilgiYaz(){const e=kokBul()?.querySelector('[data-adp-bilgi]');if(!e||!S.duzenler)return;const t=new Date(S.belge.kayitZamani||NaN);e.textContent=Number.isFinite(t.getTime())?`${S.yil} planının son kaydı: ${t.toLocaleString('tr-TR',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'})}${S.belge.kaydeden?` · ${S.belge.kaydeden}`:''}`:`${S.yil} planı henüz kaydedilmedi.`}
function olcekUygula(){const p=kokBul(),t=p?.querySelector('[data-adp-tuval]'),k=p?.querySelector('[data-adp-kagitlar]');if(!k||t.hidden)return;S.sig=Math.min(1,Math.max(.25,(t.clientWidth-2)/(210*MM)));const z=S.zoom||S.sig;k.style.transform=`scale(${z})`;k.style.marginLeft=`${Math.max(0,(t.clientWidth-k.offsetWidth*z)/2)}px`;k.style.marginRight=`${-k.offsetWidth*(1-z)}px`;k.style.marginBottom=`${-k.offsetHeight*(1-z)}px`;p.querySelector('[data-adp-olcek]').textContent=`%${Math.round((S.zoom||S.sig)*100)}`}
const yakin=n=>{S.zoom=Math.max(.3,Math.min(2,Math.round(((S.zoom||S.sig)+n)*10)/10));olcekUygula()};
function render(kok=document.getElementById('v2ModuleRoot')){
 if(!kok)return false;
 kok.innerHTML=`<section class="brf-page adp-page" data-adp-page>
 <header class="brf-head"><h2>Acil Durum Eylem Planı</h2><p class="ka-muted">${S.duzenler?'Okula özel bilgileri formda doldurun; planın ilgili her yerine kendiliğinden yazılır. Plan sayfalarındaki metinleri de dokunup değiştirebilirsiniz.':'Okulun acil durum eylem planı. Planı okuyabilir, yazdırabilir ve Word olarak indirebilirsiniz.'}</p></header>
 ${S.duzenler?`<div class="brf-gorunum" role="tablist" aria-label="Görünüm"><button type="button" role="tab" class="ka-tab" data-adp-gor="form">Bilgi Formu</button><button type="button" role="tab" class="ka-tab" data-adp-gor="plan">Plan</button></div>`:''}
 <article class="ka-card"><div class="ka-card__body ka-stack"><div class="ka-grid"><label class="ka-field"><span class="ka-field__label">Eğitim-öğretim yılı</span><select class="ka-select" data-adp-yil>${C.yillar().map(y=>`<option value="${y}"${y===S.yil?' selected':''}>${y}</option>`).join('')}</select></label><label class="ka-field" data-adp-yalniz="plan"><span class="ka-field__label">Bölüme git</span><select class="ka-select" data-adp-bolum></select></label></div>
 <div class="brf-eylem brf-eylem--yazdir">${S.duzenler?'<button type="button" class="ka-btn ka-btn--primary" data-adp-kaydet>Kaydet</button>':''}<button type="button" class="ka-btn ka-btn--secondary" data-adp-yazdir>Yazdır / PDF</button><button type="button" class="ka-btn ka-btn--secondary" data-adp-word>Word olarak indir</button></div><small class="ka-muted" data-adp-bilgi></small></div></article>
 <input type="file" accept="image/*" data-adp-dosya hidden>
 <div class="adp-form" data-adp-form></div>
 <div class="brf-tuval" data-adp-tuval><div class="ka-report brf-kagitlar" data-adp-kagitlar></div></div>
 <div class="brf-arac" data-adp-arac><span class="brf-bilgi" data-adp-durum></span><span data-adp-eylemler class="brf-eylem"></span><small class="ka-muted" data-adp-kayit role="status"></small><button type="button" class="ka-btn ka-btn--ghost ka-btn--sm" data-adp-geri hidden>Geri al</button><span class="brf-zum" role="group" aria-label="Sayfa boyutu" data-adp-yalniz="plan"><button type="button" class="ka-btn ka-btn--ghost ka-btn--sm" data-adp-kucult aria-label="Uzaklaştır">−</button><button type="button" class="ka-btn ka-btn--ghost ka-btn--sm" data-adp-sigdir aria-label="Sayfayı ekrana sığdır"><span data-adp-olcek></span></button><button type="button" class="ka-btn ka-btn--ghost ka-btn--sm" data-adp-buyut aria-label="Yakınlaştır">+</button></span></div>
 </section>`;
 baglan(kokBul());ciz();return true;
}
function ciz(odak=''){
 const p=kokBul();if(!p||!S)return;S.ciziliyor=true;S.imza=imza();
 p.querySelectorAll('[data-adp-gor]').forEach(b=>{const v=b.dataset.adpGor===gorunum;b.setAttribute('aria-selected',v);b.classList.toggle('active',v)});p.querySelectorAll('[data-adp-yalniz]').forEach(e=>{e.hidden=e.dataset.adpYalniz!==gorunum});
 const f=p.querySelector('[data-adp-form]'),t=p.querySelector('[data-adp-tuval]');f.hidden=gorunum!=='form';t.hidden=gorunum!=='plan';
 if(gorunum==='form')f.innerHTML=formH();
 else if(!metin)t.firstChild.innerHTML='<p class="ka-muted">Plan yükleniyor…</p>';
 else{
  f.innerHTML='';const x=t.scrollLeft;sayfala(p);const k=t.firstChild;k.innerHTML=S.sayfalar.map(h=>`<div class="brf-kagit">${h}</div>`).join('');
  k.querySelectorAll('.brf-a:not([data-k^="-"])').forEach(e=>{if(!S.duzenler){e.classList.remove('brf-a--elle');return}e.setAttribute('contenteditable',DUZ);e.setAttribute('spellcheck','false');e.tabIndex=0});
  p.querySelector('[data-adp-bolum]').innerHTML='<option value="">Seçin…</option>'+S.belgeModeli.ic.filter(z=>z.ad).map(z=>`<option value="${z.capa}">${z.d>1?'\u00a0\u00a0':''}${z.no?z.no+'. ':''}${esc(z.ad)}</option>`).join('');
  olcekUygula();t.scrollLeft=x;krokiHazirla().then(y=>{if(y&&S){S.eski=true;if(gorunum==='plan'&&!yaziyor())ciz()}}).catch(e=>console.warn('[AcilPlan/kroki]',e?.message||e));
 }
 aracCiz(null);S.ciziliyor=false;const g=p.querySelector('[data-adp-geri]');g.hidden=!S.geri.length;bilgiYaz();
 if(odak){const e=p.querySelector(`[data-k="${CSS.escape(odak)}"]`);e?.focus({preventScroll:true});if(gorunum==='plan')e?.scrollIntoView({block:'nearest',inline:'nearest'})}
}
/* Belge üzerindeki metin: <b> kalın yazıdır, satır sonu korunur. */
function metinOku(e){let s='';const gez=n=>{for(const c of n.childNodes){if(c.nodeType===3)s+=c.nodeValue;else if(c.nodeType===1){const t=c.tagName;if(t==='BR')s+='\n';else if(t==='B'||t==='STRONG'){const b=s;s='';gez(c);const ic=s;s=b+(ic.trim()?`**${ic}**`:ic)}else{if(/^(DIV|P)$/.test(t)&&s&&!s.endsWith('\n'))s+='\n';gez(c)}}}};gez(e);return s.replace(/\u200b/g,'').replace(/\u00a0/g,' ').replace(/\r/g,'').replace(/\n+$/,'').trim()}
const yaziyor=()=>{const e=document.activeElement,p=kokBul();return!!(p&&e&&p.contains(e)&&e.matches('.brf-a,input:not([type="checkbox"]),select'))};
function alaniIsle(){const e=document.activeElement;if(!e?.closest?.('[data-adp-page]')||!e.dataset.k)return false;return e.matches('.brf-a')?degistir(e.dataset.k,metinOku(e)):degistir(e.dataset.k,e.value.trim())}
function aracCiz(e){
 const p=kokBul();if(!p)return;const d=p.querySelector('[data-adp-durum]'),y=p.querySelector('[data-adp-eylemler]');d.textContent='';y.innerHTML='';if(!e)return;
 const k=e.dataset.k,elle=S.belge.elle[k]!=null,L=listeAnahtari(k),r=satirBul(k);
 d.textContent=k.startsWith('f:')?`Formdaki bilgi · ${KAYNAK[S.c.alan(k.slice(2)).s]||'boş'}`:L?'Formdaki liste':elle?KAYNAK.elle:'';
 y.innerHTML=(elle&&!L?`<button type="button" class="ka-btn ka-btn--secondary ka-btn--sm" data-adp-oto="${esc(k)}">İlk hâline dön</button>`:'')+(/^m:[^:]+$/.test(k)?`<button type="button" class="ka-btn ka-btn--ghost ka-btn--sm" data-adp-metin-sil="${esc(k)}">Metni sil</button>`:'')+(r?`<button type="button" class="ka-btn ka-btn--secondary ka-btn--sm" data-adp-satir-ekle="${esc(r.ad)}" data-i="${esc(r.i)}">Altına satır ekle</button><button type="button" class="ka-btn ka-btn--ghost ka-btn--sm" data-adp-satir-sil="${esc(r.ad)}" data-i="${esc(r.i)}">Satırı sil</button>`:'');
}
async function mesgul(b,f){if(b.disabled)return;const t=b.textContent;b.disabled=true;b.textContent=b.matches('[data-adp-kaydet]')?'Kaydediliyor…':'Hazırlanıyor…';try{await f()}catch(e){console.error('[AcilPlan]',e);global.toast?.('İşlem tamamlanamadı: '+(e?.message||e))}finally{b.disabled=false;b.textContent=t}}
function baglan(p){
 const k=p.querySelector('[data-adp-kagitlar]'),f=p.querySelector('[data-adp-form]'),dosya=p.querySelector('[data-adp-dosya]');let yer='kat';
 /* plan üzerinde düzenleme */
 k.addEventListener('focusin',ev=>{const e=ev.target.closest('.brf-a');if(!e||S.ciziliyor)return;aracCiz(e);if((S.zoom||S.sig)<.7){S.zoom=.95;olcekUygula();requestAnimationFrame(()=>e.scrollIntoView({block:'center',inline:'center'}))}});
 k.addEventListener('focusout',ev=>{const e=ev.target.closest('.brf-a');if(!e||S.ciziliyor||!e.isConnected)return;const sonraki=ev.relatedTarget?.closest?.('.brf-a')?.dataset.k||'',arac=ev.relatedTarget?.closest?.('[data-adp-arac]');if(degistir(e.dataset.k,metinOku(e))&&!arac)setTimeout(()=>ciz(sonraki),0)});
 k.addEventListener('keydown',ev=>{const e=ev.target.closest('.brf-a');if(!e)return;if(ev.key==='Escape'){ev.preventDefault();S.ciziliyor=true;e.blur();S.ciziliyor=false;ciz()}else if(ev.key==='Enter'&&!ev.shiftKey&&!/^m:/.test(e.dataset.k)){ev.preventDefault();e.blur()}});
 if(DUZ==='true')k.addEventListener('paste',ev=>{ev.preventDefault();document.execCommand('insertText',false,ev.clipboardData?.getData('text/plain')||'')});
 /* form: yazıldıkça kaydedilir; alandan çıkınca türetilen bilgiler (ünvan, kaynak notu) tazelenir */
 f.addEventListener('input',ev=>{const e=ev.target;if(!e.matches('input[data-k]'))return;const L=listeAnahtari(e.dataset.k);if(degistir(e.dataset.k,e.value.trim())&&L?.kol==='ad'){const u=f.querySelector(`[data-k="${CSS.escape(`${L.ad}:${L.i}:unvan`)}"]`);if(u)u.value=S.c.liste(L.ad)[L.i].unvan||''}});
 f.addEventListener('change',ev=>{
  const e=ev.target;
  if(e.dataset.adpKat){const l=S.c.liste('kroki-').filter(x=>x!==e.dataset.adpKat);yaz('kroki-',e.checked?l:[...l,e.dataset.adpKat]);S.c=cozucu();return}
  if(e.matches('[data-adp-toplanma]')){yaz('f:toplanmaKat',e.value||null);S.c=cozucu();return}
  if(e.dataset.k?.startsWith('f:')){const y=document.createElement('div'),a=[...C.GRUPLAR.flatMap(g=>g.alan),...C.TEL_ALAN,...C.TATBIKAT].find(x=>`f:${x[0]}`===e.dataset.k);y.innerHTML=alanH(a);e.parentElement.querySelector('.adp-kaynak')?.replaceWith(y.querySelector('.adp-kaynak'))}
 });
 f.addEventListener('toggle',ev=>{const a=ev.target.dataset?.adpAc;if(a)S.acik[ev.target.open?'add':'delete'](a)},true);
 p.addEventListener('mousedown',ev=>{if(ev.target.closest('[data-adp-eylemler] button'))ev.preventDefault()});
 p.addEventListener('click',ev=>{
  const b=ev.target.closest('button');if(!b)return;const d=b.dataset;
  if(d.adpGor){if(d.adpGor!==gorunum){alaniIsle();gorunum=d.adpGor;S.zoom=0;ciz()}return}
  if(d.adpOto){ev.preventDefault();yaz(d.adpOto,null);S.c=cozucu();ciz();return}
  if(d.adpMetinSil){yaz(d.adpMetinSil,'');S.c=cozucu();ciz();global.toast?.('Metin plandan çıkarıldı. “Geri al” ile dönebilirsiniz.');return}
  if('adpMetinSifirla' in d){yazHepsi(Object.keys(S.belge.elle).filter(x=>/^(m|satir):/.test(x)).map(x=>[x,null]));S.c=cozucu();ciz();return}
  if(d.adpSatirEkle||d.adpSatirSil){alaniIsle();d.adpSatirEkle?satirEkle(d.adpSatirEkle,d.i):satirSil(d.adpSatirSil,d.i);return}
  if(d.adpYukle){yer=d.adpYukle;dosya.click();return}
  if(d.adpResimSil){mesgul(b,()=>resimSil(d.adpResimSil));return}
  if('adpKatplani' in d){global.ShellUI?.routeModule?.('kat-plani');return}
  if('adpKucult' in d)yakin(-.1);else if('adpBuyut' in d)yakin(.1);else if('adpSigdir' in d){S.zoom=0;olcekUygula()}
  else if('adpGeri' in d)geriAl();else if('adpKaydet' in d)mesgul(b,kaydetDugmesi);else if('adpYazdir' in d)mesgul(b,yazdir);else if('adpWord' in d)mesgul(b,word);
 });
 p.querySelector('[data-adp-yil]').addEventListener('change',async ev=>{const y=ev.target.value;await kaydet();S={...yeniDurum(),yil:y,acik:S.acik};belgeAl();S.c=cozucu();ciz()});
 p.querySelector('[data-adp-bolum]').addEventListener('change',ev=>{k.querySelector(`[data-capa="${ev.target.value}"]`)?.scrollIntoView({behavior:'smooth',block:'start'});ev.target.value=''});
 dosya.addEventListener('change',async ev=>{const x=ev.target.files?.[0];ev.target.value='';if(!x)return;try{await resimKaydet(x,yer)}catch(e){console.error('[AcilPlan/resim]',e);global.toast?.(e?.message||'Resim eklenemedi.')}});
}

/* ── çıktı ── */
/* Kâğıdın yazı tipi uygulamayla gelir (Calibri ölçülerinde): sayfalar her telefonda, PDF'te ve Word'de aynı yerden bölünür. */
const YAZI=[['400','assets/fonts/carlito-regular.woff2'],['700','assets/fonts/carlito-bold.woff2']];let yaziIs=null;
const yaziYukle=()=>yaziIs||(yaziIs=Promise.all(YAZI.map(([w])=>document.fonts?.load?.(`${w} 12pt AdpYazi`,'ağıŞ'))).then(()=>{olcuBellek.clear();olcekBellek.clear();if(S)S.eski=true}).catch(e=>console.warn('[AcilPlan/yazı]',e?.message||e)));
async function yaziStili(){const oku=async u=>{const b=await(await fetch(u)).blob();return new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(String(r.result).replace(/^data:[^;,]*/,'data:font/woff2'));r.onerror=no;r.readAsDataURL(b)})};try{return(await Promise.all(YAZI.map(async([w,u])=>`@font-face{font-family:AdpYazi;font-weight:${w};src:url(${await oku(u)}) format("woff2")}`))).join('')}catch(e){console.warn('[AcilPlan/yazı]',e?.message||e);return''}}
async function metinYukle(){await yaziYukle();if(metin)return;const r=await fetch('data/acil-plan/metin.json?v=5');if(!r.ok)throw new Error('Plan metni yüklenemedi.');metin=await r.json()}
/* Yazdırma belgesi uygulamanın dosyalarına erişemez (Android): resimler belgeye gömülür. */
async function hazirla(){
 alaniIsle();await metinYukle();await Promise.all(metin.ogeler.filter(o=>o.t==='resim').map(o=>gomulu(`assets/acil-plan/${o.src}`,0,0,/\.jpg$/.test(o.src)?'image/jpeg':'image/png')));await krokiHazirla();S.eski=true;
 const p=kokBul();sayfala(p);if(gorunum==='plan')ciz();if(S.kirli)await kaydet();
 return{meb:await gomulu('assets/brifing/meb.png',325,325),bayrak:await gomulu('assets/brifing/bayrak.png',320,320),okul:await gomulu(global.SchoolIdentity?.LOGO?.genel||'assets/logo.png',320,320)};
}
/* Word kapağının arka planı: (varsa) okul resmi ve süs tek görüntüde birleşir. */
async function kapakZemini(foto){
 const c=document.createElement('canvas');c.width=1520;c.height=2208;const k=c.width/190,t=c.getContext('2d'),F=K.FOTO;t.fillStyle='white';t.fillRect(0,0,c.width,c.height);
 if(foto){const i=await resimOku(foto),w=F.w*k,h=F.h*k,o=Math.max(w/i.naturalWidth,h/i.naturalHeight),sw=w/o,sh=h/o;t.drawImage(i,(i.naturalWidth-sw)/2,(i.naturalHeight-sh)/2,sw,sh,F.x*k,F.y*k,w,h)}
 t.drawImage(await resimOku('data:image/svg+xml;charset=utf-8,'+encodeURIComponent(C.kapakSvg(!!foto).replace('<svg ',`<svg width="${c.width}" height="${c.height}" `))),0,0);return c.toDataURL('image/jpeg',.9);
}
const dosyaAdi=()=>`Acil Durum Eylem Planı ${S.yil}`;
async function wordIndir(kok,r){
 for(const [ad,src] of [['WordBelge','js/modules/word-belge.js?v=1'],['BrifingWord','js/modules/brifing-word.js?v=8'],['AcilPlanWord','js/modules/acil-plan-word.js?v=5']])if(!global[ad])await global.AppLoader?.loadScript?.(src);
 const blob=await global.AcilPlanWord.paketle(kok,r);await global.WordBelge.kaydet(blob,`${dosyaAdi()}.docx`);global.toast?.('Word belgesi hazırlandı.');
}
async function word(){const r=await hazirla(),d=document.createElement('div');d.innerHTML=S.sayfalar.join('');await wordIndir(d,r)}
async function yazdir(){
 if(!global.ReportEngine?.printReport)throw new Error('Rapor motoru hazır değil.');const r=await hazirla();
 const stil=`<style>${await yaziStili()}${['bayrak','meb','okul'].map(a=>`.ka-report .brf-sayfa .brf-g--${a}{background-image:url("${r[a]}")}`).join('')}.adp-ekran{display:none}@media screen{.ka-report .brf-sayfa{margin-bottom:6mm;outline:.3mm solid #ccc}}</style>`;
 return global.ReportEngine.printReport('Acil Durum Eylem Planı',`<div class="brf-belge">${S.sayfalar.join('')}</div>`,{fileName:dosyaAdi(),yon:'dikey',logoGoster:false,tarihGoster:false,baslikGoster:false,okulAdi:' ',akis:false,kenarBosluk:10,ozellestirilebilir:false,sablon:false,extraHead:stil,word:({html})=>wordIndir(new DOMParser().parseFromString(html,'text/html'),r)});
}

/* ── açılış ── */
const yeniDurum=()=>({duzenler:B.isManager(),yil:C.egitimYili(),belge:null,c:null,kisi:[],acik:new Set(['ekip:koordinator']),geri:[],sayfalar:[],belgeModeli:null,eski:true,zoom:0,sig:1,kirli:false,ciziliyor:false,imza:''});
const imza=()=>JSON.stringify([S.belge.elle,okulKaydi(),rows('ogretmenler').length,rows('ogretmenler').map(t=>`${t?.ad}${t?.soyad}${t?.unvan}${t?.aktif}`).join(),rows('personel').map(t=>`${t?.ad}${t?.soyad}${t?.gorev}`).join(),depodan().map(x=>`${x.id}${x.kayitZamani||''}${(x.resim||'').length}`),rows(KAT).map(x=>`${x?.id}${x?.guncellendi||''}`)]);
let bekle=0;
function veriDegisti(){clearTimeout(bekle);bekle=setTimeout(()=>{const p=kokBul();if(!p){kaydet();temizle();return}if(yaziyor()||S.kirli){veriDegisti();return}belgeAl();if(imza()===S.imza){bilgiYaz();return}S.eski=true;S.c=cozucu();ciz()},300)}
function temizle(){clearTimeout(bekle);unsubs.forEach(f=>{try{f()}catch(_){}});unsubs=[]}
function open(){
 temizle();S=yeniDurum();gorunum=S.duzenler?'form':'plan';belgeAl();S.c=cozucu();const ok=render();
 B.abonelik(EK).forEach(y=>{const u=global.AppStore?.subscribe?.(y,veriDegisti);if(u)unsubs.push(u)});
 const boyut=()=>{if(kokBul())olcekUygula()},gizli=()=>{if(document.visibilityState==='hidden')kaydet()};global.addEventListener?.('resize',boyut);document.addEventListener('visibilitychange',gizli);unsubs.push(()=>global.removeEventListener?.('resize',boyut),()=>document.removeEventListener('visibilitychange',gizli));
 metinYukle().then(()=>{if(gorunum==='plan')ciz()}).catch(e=>{console.error('[AcilPlan/metin]',e);global.toast?.(e.message)});
 B.hazirla(EK).then(async()=>{veriDegisti();await koleksiyonlar();veriDegisti();await eskiKayitlariTasi();veriDegisti()}).catch(e=>console.warn('[AcilPlan]',e?.message||e));
 return ok;
}
global.AcilPlanModule={open,gorevler,koleksiyonlar,render,ciz,kaydet,yazdir,word,kapakZemini,durum:()=>S};
})(window);
