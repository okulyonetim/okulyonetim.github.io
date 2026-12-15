/* Koruk Asistan — Belge şablonları (raporlar, tutanaklar, dilekçeler)
 * Kullanıcının ve okul yönetiminin kaydettiği metin + biçim şablonları. Tek merkez: veli toplantısı, Tutanak Hazırla ve
 * yazdırma önizlemesi (ReportEngine) hepsi buradan okur ve buraya yazar.
 *
 * Kapsam
 *  - Kişisel: hesabın kendi tercih belgesi (oy_kullaniciTercihleri/{uid}, KaPrefs "belgeSablonlari"; yerelde hesap başına).
 *  - Okul geneli: oy_okulBilgileri/ayarlar.belgeSablonlari (admin, Yönetici rolü ya da okul bilgisi düzenleme yetkisi).
 *  Mevcut Firestore kuralları ikisine de izin verir; yeni koleksiyon yoktur.
 *  Bir belge türünde birden çok adlı şablon olur; her kapsamda biri varsayılandır.
 *  Öncelik: kişisel varsayılan > okul varsayılanı > uygulamanın hazır metni.
 *
 * Şablon içeriği
 *  - alanlar: modülün ekran alanları (veli toplantısı gündem/görüşme/kararları, tutanak metni ve imza unvanları…)
 *  - yamalar: önizlemede yapılan metin ve biçim düzeltmeleri. Her yama özgün paragrafın metnine bağlıdır ({t, o, h}):
 *    aynı paragraf bir sonraki belgede görülünce düzeltilmiş hâli konur. Tablo hücreleri (öğrenci, veli listeleri) yama almaz.
 *  - bicim: belge geneli yazı tipi ve satır aralığı.
 *  Öğrenci, sınıf, tarih, öğretmen adı gibi bilgiler şablona girmez: belgede [data-sablon-veri="anahtar"] ile işaretli yerler
 *  "{anahtar}" olarak saklanır ve uygulanırken o belgenin güncel değeriyle doldurulur.
 */
(function(global){
'use strict';
if(global.BelgeSablon)return;

const ALAN='belgeSablonlari',OLAY='koruk:belge-sablon-degisti';
const MAX_SABLON=40,MAX_YAMA=400,MAX_KISISEL=400000,MAX_OKUL=600000;
/* [anahtar, ad, yazı tipi yığını]. Belge geneli biçim kâğıdın kökünde data-ka-yazi / data-ka-satir olarak durur; karşılığı
 * css/design-system-base.css "BELGE ŞABLONU BİÇİMİ" bölümündedir (rapor stiliyle birlikte yazdırılan belgeye taşınır). */
const YAZI_TIPLERI=Object.freeze([
 ['','Belgenin kendi yazı tipi',''],
 ['times','Times New Roman','"Times New Roman",Times,"Liberation Serif",serif'],
 ['arial','Arial','Arial,Helvetica,"Liberation Sans",sans-serif'],
 ['calibri','Calibri','Calibri,Carlito,"Segoe UI",sans-serif'],
 ['georgia','Georgia','Georgia,"DejaVu Serif",serif'],
 ['verdana','Verdana','Verdana,"DejaVu Sans",sans-serif'],
 ['tahoma','Tahoma','Tahoma,"DejaVu Sans",sans-serif'],
 ['courier','Courier New','"Courier New",Courier,monospace']
]);
const SATIRLAR=Object.freeze([['','Belgenin kendi aralığı'],['1','Tek (1,0)'],['1.15','1,15'],['1.5','1,5'],['2','Çift (2,0)']]);
const satirKodu=v=>String(v||'').replace('.','-');
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clone=v=>v==null?v:JSON.parse(JSON.stringify(v));
const user=()=>global.AppStore?.get?.('session.user')||global.AKTIF_KULLANICI||{};
const uid=()=>user().uid||global.auth?.currentUser?.uid||'';
const adSoyad=()=>{const u=user();return String(u.adSoyad||[u.ad,u.soyad].filter(Boolean).join(' ')||u.kullaniciAdi||'').trim()};
const yeniId=()=>'bs'+Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const toast=m=>{try{global.toast?.(m)}catch(_){}};
const kucuk=v=>String(v||'').trim().toLocaleLowerCase('tr');
/* Belge anahtarı: "Veli Toplantısı Tutanak" → "veli-toplantisi-tutanak". */
const anahtar=v=>String(v||'').replace(/ı/g,'i').replace(/İ/g,'I').toLocaleLowerCase('tr').normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,70);
/* Açık anahtar verilmemiş raporlar başlıklarından anahtarlanır; sayılar (sınıf, yıl) atılır ki "5/A" ile "6/B" aynı şablonu kullansın. */
const raporAnahtari=(baslik,acik)=>acik?anahtar(acik):('rapor-'+(anahtar(String(baslik||'').replace(/\d+\s*[\/.-]\s*\p{Lu}(?!\p{L})/gu,' ').replace(/\d+/g,' '))||'belge'));

/* ── kayıt biçimi ── */
const YAMA_ETIKET=/^(p|h[1-6]|li|dt|dd|blockquote|figcaption|caption|div)$/;
function yamaTemiz(y){
 if(!y||typeof y!=='object')return null;
 const t=String(y.t||'').toLowerCase(),o=String(y.o??'').slice(0,3000),h=String(y.h??'').slice(0,12000);
 return YAMA_ETIKET.test(t)&&o?{t,o,h}:null;
}
function bicimTemiz(b){
 const f=YAZI_TIPLERI.some(x=>x[0]&&x[0]===b?.yaziTipi)?b.yaziTipi:'';
 const s=SATIRLAR.some(x=>x[0]&&x[0]===String(b?.satir??''))?String(b.satir):'';
 return f||s?{yaziTipi:f,satir:s}:null;
}
function kayitTemiz(x){
 if(!x||typeof x!=='object')return null;
 const belge=String(x.belge||'').trim().slice(0,80),ad=String(x.ad||'').trim().slice(0,80);
 if(!belge||!ad)return null;
 let alanlar=null;
 if(x.alanlar&&typeof x.alanlar==='object'){try{const j=JSON.stringify(x.alanlar);if(j.length<=200000)alanlar=JSON.parse(j)}catch(_){}}
 const yamalar=(Array.isArray(x.yamalar)?x.yamalar:[]).map(yamaTemiz).filter(Boolean).slice(0,MAX_YAMA);
 return{id:String(x.id||yeniId()).slice(0,40),belge,ad,varsayilan:x.varsayilan===true,alanlar,yamalar,bicim:bicimTemiz(x.bicim),t:Number(x.t)||0,yazan:String(x.yazan||'').slice(0,80)};
}

/* ── kişisel şablonlar: KaPrefs (yerel, hesap başına) + hesabın tercih belgesi ── */
const kisiselAnahtar=()=>`${ALAN}:${uid()||'anonim'}`;
function kisiselOku(){
 let x=null;try{x=JSON.parse(global.KaPrefs?.get?.(kisiselAnahtar(),'')||'null')}catch(_){}
 return{t:Number(x?.t)||0,l:(Array.isArray(x?.l)?x.l:[]).map(kayitTemiz).filter(Boolean)};
}
function kisiselYaz(l){
 const j=JSON.stringify({t:Date.now(),l});
 if(j.length>MAX_KISISEL)throw new Error('Kişisel şablonlar çok büyüdü; kullanmadığınız şablonları silin.');
 global.KaPrefs?.set?.(kisiselAnahtar(),j);
 global.KaPrefs?.remoteSet?.({[ALAN]:j});
}
let dinleyen='';
function uzakDinle(){
 const u=uid();if(!u||dinleyen===u)return;
 const off=global.KaPrefs?.remoteListen?.(veri=>{
  const j=veri?.[ALAN];if(typeof j!=='string')return;
  let x=null;try{x=JSON.parse(j)}catch(_){return}
  if((Number(x?.t)||0)>kisiselOku().t){global.KaPrefs?.set?.(kisiselAnahtar(),j);duyur('kisisel')}
 });
 if(off)dinleyen=u;
}

/* ── okul geneli şablonlar: oy_okulBilgileri/ayarlar ── */
function okulBelgesi(){
 const l=global.AppStore?.data?.('okulBilgileri'),r=Array.isArray(l)?l.find(x=>x?.id==='ayarlar'):null;
 return r||(global.okulBilgileriAyari&&typeof global.okulBilgileriAyari==='object'?global.okulBilgileriAyari:null);
}
function okulOku(){const l=okulBelgesi()?.[ALAN];return(Array.isArray(l)?l:[]).map(kayitTemiz).filter(Boolean)}
const rolAdi=()=>{
 const u=user(),roller=global.AppStore?.data?.('roller'),r=global.AKTIF_ROL||global.AppStore?.get?.('session.role')||(Array.isArray(roller)?roller.find(x=>x.id===u.rolId):null)||{};
 return String(r.ad||r.rolAdi||u.rolAdi||'').trim().toLocaleLowerCase('tr').normalize('NFD').replace(/[̀-ͯ]/g,'');
};
/* Firestore kuralıyla aynı: admin || Yönetici rolü || okulBilgileri düzenleme yetkisi. */
function okulYetkili(){
 const u=user();if(!uid())return false;
 if(u.admin===true)return true;
 try{if(typeof global.OkulBilgileriService?._duzenleyebilir==='function')return global.OkulBilgileriService._duzenleyebilir()===true}catch(_){}
 if(rolAdi()==='yonetici')return true;
 try{return global.PermissionService?.can?.('okulBilgileri','edit')===true}catch(_){return false}
}
function sureli(p,ms){return Promise.race([Promise.resolve(p).catch(()=>false),new Promise(r=>setTimeout(()=>r(false),ms))])}
let hazirP=null;
/* Okul belgesini cihazdan yükler, kişisel şablonları canlı dinler. Ekran açılırken çağrılır; hata olursa sessizce yerelle çalışır. */
function hazirla(){
 uzakDinle();
 if(hazirP)return hazirP;
 hazirP=(async()=>{
  try{const SE=global.SyncEngine,C=global.COL?.okulBilgileri;if(SE&&C){SE.register?.('okulBilgileri',C);if(uid())await SE.localHydrate?.(['okulBilgileri'])}}
  catch(e){console.warn('[BelgeSablon]',e?.message||e)}
  return true;
 })();
 setTimeout(()=>{hazirP=null},60000);
 return hazirP;
}
/* Okul listesine yazmadan önce başka cihazdaki son hâli çekilir (öteki yöneticinin şablonu ezilmesin). */
async function okulTazele(){
 await hazirla();
 if(navigator.onLine&&global.SyncEngine?.pull)await sureli(global.SyncEngine.pull(['okulBilgileri'],{force:true}),5000);
}
async function okulYaz(l){
 if(!okulYetkili())throw new Error('Okul geneli şablonu yalnız yönetici kaydedebilir.');
 const D=global.DeviceData,C=global.COL?.okulBilgileri;
 if(!D?.set||!C)throw new Error('Okul bilgileri hazır değil; biraz sonra yeniden deneyin.');
 if(JSON.stringify(l).length>MAX_OKUL)throw new Error('Okul şablonları çok büyüdü; kullanılmayanları silin.');
 await D.set('okulBilgileri',C,'ayarlar',{[ALAN]:clone(l)},{merge:true});
}

function duyur(kapsam){try{global.dispatchEvent(new CustomEvent(OLAY,{detail:{kapsam}}))}catch(_){}}
function dinle(fn){if(typeof fn!=='function')return()=>{};const h=e=>{try{fn(e.detail||{})}catch(x){console.warn('[BelgeSablon]',x)}};global.addEventListener(OLAY,h);return()=>global.removeEventListener(OLAY,h)}

/* ── okuma ── */
function liste(belge){
 const k=String(belge||'');
 return[...kisiselOku().l.filter(x=>x.belge===k).map(x=>({...x,kapsam:'kisisel'})),...okulOku().filter(x=>x.belge===k).map(x=>({...x,kapsam:'okul'}))];
}
function bul(id,kapsam){const l=kapsam==='okul'?okulOku():kapsam==='kisisel'?kisiselOku().l:[...kisiselOku().l,...okulOku()];const r=l.find(x=>x.id===id);return r?{...r,kapsam:kapsam||(okulOku().some(x=>x.id===id)?'okul':'kisisel')}:null}
/* uygun(kayit): bu bağlamda kullanılabilir mi (ör. bu sınıf düzeyinin metni var mı); uymayan varsayılan atlanır, sıradakine bakılır. */
function varsayilan(belge,uygun){
 const f=typeof uygun==='function'?uygun:()=>true,l=liste(belge);
 return l.find(x=>x.kapsam==='kisisel'&&x.varsayilan&&f(x))||l.find(x=>x.kapsam==='okul'&&x.varsayilan&&f(x))||null;
}

/* ── yazma ── */
async function degistir(kapsam,fn){
 if(!uid())throw new Error('Şablon kaydetmek için giriş yapın.');
 if(kapsam==='okul'){await okulTazele();await okulYaz(fn(okulOku()))}
 else kisiselYaz(fn(kisiselOku().l));
 duyur(kapsam);
}
/* Aynı adlı şablon varsa ustuneYaz olmadan "var" hatası verir (ekran onay sorar). birlestir(eski, yeni): alanların birleşimi (ör. sınıf düzeyleri). */
async function kaydet(girdi,{kapsam='kisisel',ustuneYaz=false,birlestir=null}={}){
 const k=kapsam==='okul'?'okul':'kisisel',yeni=kayitTemiz({...girdi,t:Date.now(),yazan:adSoyad()});
 if(!yeni)throw new Error('Şablon adı yazın.');
 let sonuc=null;
 await degistir(k,l=>{
  let i=girdi?.id?l.findIndex(x=>x.id===girdi.id):-1;
  if(i<0)i=l.findIndex(x=>x.belge===yeni.belge&&kucuk(x.ad)===kucuk(yeni.ad));
  if(i>=0){
   if(!ustuneYaz&&l[i].id!==girdi?.id)throw Object.assign(new Error(`“${l[i].ad}” adlı bir şablon zaten var.`),{code:'var'});
   const eski=l[i];yeni.id=eski.id;
   if(typeof birlestir==='function')yeni.alanlar=clone(birlestir(clone(eski.alanlar),clone(yeni.alanlar)));
   if(!yeni.yamalar.length&&girdi?.yamalar==null)yeni.yamalar=eski.yamalar;
   if(!yeni.bicim&&girdi?.bicim===undefined)yeni.bicim=eski.bicim;
   if(girdi?.varsayilan===undefined)yeni.varsayilan=eski.varsayilan;
   l[i]=yeni;
  }else{
   if(l.filter(x=>x.belge===yeni.belge).length>=MAX_SABLON)throw new Error(`Bu belge için en çok ${MAX_SABLON} şablon kaydedilir.`);
   l.push(yeni);
  }
  if(yeni.varsayilan)l.forEach(x=>{if(x!==yeni&&x.belge===yeni.belge)x.varsayilan=false});
  sonuc={...yeni,kapsam:k};
  return l;
 });
 return sonuc;
}
async function sil(id,kapsam){await degistir(kapsam==='okul'?'okul':'kisisel',l=>l.filter(x=>x.id!==id))}
async function varsayilanYap(id,kapsam,acik=true){
 await degistir(kapsam==='okul'?'okul':'kisisel',l=>{
  const r=l.find(x=>x.id===id);if(!r)throw new Error('Şablon bulunamadı.');
  l.forEach(x=>{if(x.belge!==r.belge)return;if(acik)x.varsayilan=x.id===id;else if(x.id===id)x.varsayilan=false});
  return l;
 });
}

/* ═════════ belge (DOM) işlemleri: önizleme çerçevesi içinde çalışır ═════════ */
const IZLENEN='p,h1,h2,h3,h4,h5,h6,li,dt,dd,blockquote,figcaption,caption,div';
const YENI_SEC='p,h1,h2,h3,h4,h5,h6,li,dt,dd,blockquote,div,ul,ol';
const BLOK_RE=/^(P|H[1-6]|LI|DT|DD|DL|BLOCKQUOTE|FIGCAPTION|CAPTION|DIV|UL|OL|TABLE|THEAD|TBODY|TFOOT|TR|TD|TH|SECTION|ARTICLE|HEADER|FOOTER|ASIDE|NAV|MAIN|FORM|FIELDSET|PRE|HR|FIGURE|IMG|SVG|IFRAME|CANVAS)$/;
function yaprak(el){for(const c of el.getElementsByTagName('*'))if(BLOK_RE.test(String(c.tagName).toUpperCase()))return false;return true}
/* Veri tablosu hücresi mi? (Sayfa boşluğu sarmalayıcısı table.ka-pagepad sayılmaz.) */
function veriHucresi(el){const c=el.closest('td,th');return!!c&&!c.parentElement?.parentElement?.parentElement?.classList?.contains('ka-pagepad')}
function izlenir(el){
 if(el.closest('[data-sablon-yok],script,style,svg,.ka-pagepad-sp,[contenteditable="false"]'))return false;
 return!veriHucresi(el)&&yaprak(el)&&!!String(el.textContent||'').trim();
}
/* Paragrafın bağlandığı metin: veri yerleri {anahtar} olur, boşluklar sadeleşir. */
function anahtarMetin(el){
 const c=el.cloneNode(true);
 c.querySelectorAll('[data-sablon-veri]').forEach(x=>{x.textContent='{'+(x.getAttribute('data-sablon-veri')||'')+'}'});
 return String(c.textContent||'').replace(/ /g,' ').replace(/\s+/g,' ').trim();
}
const IZINLI=new Set('P DIV SPAN B STRONG I EM U S STRIKE SUB SUP BR OL UL LI H1 H2 H3 H4 H5 H6 SMALL MARK BLOCKQUOTE DT DD DL FONT SECTION ARTICLE HEADER FOOTER TIME LABEL CAPTION FIGCAPTION'.split(' '));
const ATILAN=/^(SCRIPT|STYLE|IFRAME|OBJECT|EMBED|LINK|META|SVG|MATH|IMG|PICTURE|VIDEO|AUDIO|SOURCE|CANVAS|INPUT|TEXTAREA|SELECT|OPTION|BUTTON|FORM|TEMPLATE|NOSCRIPT|BASE|FRAME|FRAMESET|TABLE|THEAD|TBODY|TFOOT|TR|TD|TH|COL|COLGROUP)$/;
const OZNITELIK=new Set(['class','style','data-sablon-veri','data-ka-b','data-ka-u','face','size','color','align','dir','lang']);
const stilTemiz=v=>{const s=String(v||'');return /url\s*\(|expression|javascript:|@import|behavior|binding|[<>\\]/i.test(s)?'':s.slice(0,800)};
function temizDugum(n){
 for(const c of [...n.childNodes]){
  if(c.nodeType===3)continue;
  if(c.nodeType!==1){c.remove();continue}
  const t=String(c.tagName).toUpperCase();
  if(ATILAN.test(t)){c.remove();continue}
  temizDugum(c);
  if(!IZINLI.has(t)){c.replaceWith(...c.childNodes);continue}
  for(const a of [...c.attributes]){
   const ad=a.name.toLowerCase();
   if(!OZNITELIK.has(ad)){c.removeAttribute(a.name);continue}
   if(ad==='style'){const v=stilTemiz(a.value);if(v)c.setAttribute('style',v);else c.removeAttribute('style')}
   else if(ad==='class')c.setAttribute('class',String(a.value).replace(/[^\w\s-]/g,'').slice(0,200));
   else c.setAttribute(ad,String(a.value).replace(/[<>"]/g,'').slice(0,80));
  }
 }
}
/* Şablon HTML'i yalnız izinli etiket ve özniteliklerle kalır (betik, bağlantı, resim, olay özniteliği girmez). */
function temizHtml(html,{doc=global.document,veriBosalt=false,izSil=true}={}){
 const t=doc.createElement('template');t.innerHTML=String(html||'');
 temizDugum(t.content);
 /* Saklanacak hâlde düzenleyicinin bıraktığı boş paragraflar atılır (ör. listeye çevirmede <p></p>). */
 if(veriBosalt)t.content.querySelectorAll('p,div,h1,h2,h3,h4,h5,h6,li').forEach(e=>{if(!e.children.length&&!String(e.textContent||'').trim())e.remove()});
 t.content.querySelectorAll('*').forEach(e=>{if(izSil){e.removeAttribute('data-ka-b');e.removeAttribute('data-ka-u')}if(veriBosalt&&e.hasAttribute('data-sablon-veri'))e.textContent=''});
 return t.innerHTML;
}
/* Belge açılınca: izlenen paragraflar numaralanır, özgün hâlleri saklanır. Dönen iz yakala() ve uygula() için gerekir. */
function isaretle(doc){
 const iz={b:[],ilk:new WeakSet()};
 const kok=doc?.body;if(!kok)return iz;
 kok.querySelectorAll('*').forEach(e=>iz.ilk.add(e));
 kok.querySelectorAll(IZLENEN).forEach(el=>{
  if(!izlenir(el))return;
  el.setAttribute('data-ka-b',String(iz.b.length));
  iz.b.push({t:el.tagName.toLowerCase(),o:anahtarMetin(el),h:temizHtml(el.outerHTML,{doc})});
 });
 return iz;
}
const enDis=doc=>[...doc.body.querySelectorAll('[data-ka-b]')].filter(e=>!e.parentElement?.closest('[data-ka-b]'));
function onceki(el,doc){
 let once=null,sonra=null;
 for(const t of enDis(doc)){if(t.compareDocumentPosition(el)&4)once=t;else{sonra=t;break}}
 const r=once||sonra;return r?r.getAttribute('data-ka-b'):null;
}
/* Düzenlerken yeni oluşan paragraf/liste, içerdiği ya da hemen öncesindeki izlenen paragrafa bağlanır. */
function yeniEtiketle(doc,iz){
 doc.body.querySelectorAll(YENI_SEC).forEach(el=>{
  if(iz.ilk.has(el)||el.closest('[data-ka-b]')||!String(el.textContent||'').trim())return;
  if(veriHucresi(el)||el.closest('[data-sablon-yok]')||el.querySelector('table,img,svg'))return;
  const ic=[...el.querySelectorAll('[data-ka-b]')].map(x=>Number(x.getAttribute('data-ka-b'))).filter(Number.isFinite);
  const idx=ic.length?String(Math.min(...ic)):onceki(el,doc);
  if(idx!=null)el.setAttribute('data-ka-b',idx);
 });
}
/* Özgün belgeyle karşılaştırıp değişen paragrafları yama olarak verir. */
function yakala(doc,iz){
 if(!doc?.body||!iz?.b)return[];
 yeniEtiketle(doc,iz);
 const gruplar=new Map();
 enDis(doc).forEach(el=>{const i=Number(el.getAttribute('data-ka-b'));if(!gruplar.has(i))gruplar.set(i,[]);gruplar.get(i).push(el)});
 const out=[];
 iz.b.forEach((o,i)=>{
  const h=(gruplar.get(i)||[]).map(e=>temizHtml(e.outerHTML,{doc})).join('');
  if(h!==o.h)out.push({t:o.t,o:o.o,h:temizHtml(h,{doc,veriBosalt:true})});
 });
 return out.slice(0,MAX_YAMA);
}
function veriTopla(el){const m=new Map();el.querySelectorAll('[data-sablon-veri]').forEach(x=>{const k=x.getAttribute('data-sablon-veri');if(!m.has(k))m.set(k,[]);m.get(k).push(x.innerHTML)});return m}
function veriDoldur(kok,m){const say=new Map();kok.querySelectorAll('[data-sablon-veri]').forEach(x=>{const k=x.getAttribute('data-sablon-veri'),l=m.get(k)||[],i=say.get(k)||0;x.innerHTML=l.length?l[Math.min(i,l.length-1)]:'';say.set(k,i+1)})}
/* Belge geneli biçim: kâğıdın kök öğesine yazılır (stil kuralı rapor CSS'inde; seçili metne verilen yazı tipi ve satır aralığı bundan etkilenmez). */
function bicimUygula(doc,b){
 const k=doc?.documentElement;if(!k)return;
 const x=bicimTemiz(b);
 if(x?.yaziTipi)k.setAttribute('data-ka-yazi',x.yaziTipi);else k.removeAttribute('data-ka-yazi');
 if(x?.satir)k.setAttribute('data-ka-satir',satirKodu(x.satir));else k.removeAttribute('data-ka-satir');
}
/* Şablonu belgeye uygular: biçim + bağlı olduğu metin görülen her paragrafa yama. Uygulanan yama sayısını döner. */
function uygula(doc,kayit){
 if(!doc?.body)return 0;
 bicimUygula(doc,kayit?.bicim);
 const yl=(Array.isArray(kayit?.yamalar)?kayit.yamalar:[]).map(yamaTemiz).filter(Boolean);if(!yl.length)return 0;
 const h=new Map();yl.forEach(y=>{const k=y.t+'\u0001'+y.o;if(!h.has(k))h.set(k,y)});
 let n=0;
 [...doc.body.querySelectorAll('[data-ka-b]')].forEach(el=>{
  if(!el.isConnected||el.hasAttribute('data-ka-u')||el.parentElement?.closest('[data-ka-b]'))return;
  const y=h.get(el.tagName.toLowerCase()+'\u0001'+anahtarMetin(el));if(!y)return;
  const veri=veriTopla(el),t=doc.createElement('template'),idx=el.getAttribute('data-ka-b');
  t.innerHTML=temizHtml(y.h,{doc});veriDoldur(t.content,veri);
  [...t.content.children].forEach(c=>{c.setAttribute('data-ka-b',idx);c.setAttribute('data-ka-u','')});
  el.replaceWith(t.content);n++;
 });
 return n;
}

/* ═════════ ekran: şablon listesi + kaydetme formu (önizleme sayfasında ve modül ekranlarında aynı) ═════════
 * cfg: {belge, aciklama, secili, uygun(kayit)→true|"neden", ozet(kayit)→metin, yakala()→{alanlar,yamalar,bicim}, birlestir, uygula(kayit|null), hazirEtiket, kaydetEtiket}
 */
const kapsamAdi=k=>k==='okul'?'Okul geneli':'Kişisel';
function duzenleyebilir(r){return r.kapsam==='okul'?okulYetkili():!!uid()}
function panelHtml(cfg){
 const l=liste(cfg.belge),sec=cfg.secili||'',yetkili=okulYetkili();
 const satir=r=>{
  const u=typeof cfg.uygun==='function'?cfg.uygun(r):true,neden=u===true?'':String(u||'Bu belgeye uymuyor'),ozet=typeof cfg.ozet==='function'?cfg.ozet(r):'';
  const bilgi=[kapsamAdi(r.kapsam),r.varsayilan?'Varsayılan':'',ozet,neden].filter(Boolean).join(' · ');
  return`<li class="ka-bs__sablon${sec===r.id?' is-secili':''}"><div class="ka-bs__bilgi"><b>${esc(r.ad)}</b><small>${esc(bilgi)}</small></div><div class="ka-bs__eylemler">
<button class="ka-btn ka-btn--sm" type="button" data-bs-uygula="${esc(r.id)}" data-bs-k="${r.kapsam}" ${neden?'disabled':''}>${sec===r.id?'Uygulandı':'Uygula'}</button>
${duzenleyebilir(r)?`<button class="ka-btn ka-btn--ghost ka-btn--sm" type="button" data-bs-varsayilan="${esc(r.id)}" data-bs-k="${r.kapsam}" data-bs-acik="${r.varsayilan?'0':'1'}">${r.varsayilan?'Varsayılanı kaldır':'Varsayılan yap'}</button><button class="ka-btn ka-btn--ghost ka-btn--sm" type="button" data-bs-sil="${esc(r.id)}" data-bs-k="${r.kapsam}" aria-label="${esc(r.ad)} şablonunu sil">Sil</button>`:''}</div></li>`;
 };
 const hazir=cfg.hazirEtiket===false?'':`<li class="ka-bs__sablon${sec?'':' is-secili'}"><div class="ka-bs__bilgi"><b>${esc(cfg.hazirEtiket||'Hazır metin')}</b><small>Uygulamanın kendi metni, şablonsuz</small></div><div class="ka-bs__eylemler"><button class="ka-btn ka-btn--sm" type="button" data-bs-uygula="" ${sec?'':'disabled'}>${sec?'Kullan':'Kullanılıyor'}</button></div></li>`;
 /* Form, uygulanan şablon kullanıcının düzenleyebileceği bir şablonsa onunla dolu gelir (aynı adla kaydetmek üzerine yazar). */
 const bulunan=sec?l.find(x=>x.id===sec):null,seciliKayit=bulunan&&duzenleyebilir(bulunan)?bulunan:null,onerAd=seciliKayit?.ad||'';
 return`<div class="ka-bs" data-bs>
${cfg.aciklama?`<p class="ka-bs__not">${esc(cfg.aciklama)}</p>`:''}
<ul class="ka-bs__liste">${hazir}${l.map(satir).join('')}</ul>
${l.length?'':'<p class="ka-bs__bos">Bu belge için henüz kaydedilmiş şablon yok.</p>'}
<form class="ka-bs__form" data-bs-form novalidate><strong>${esc(cfg.kaydetEtiket||'Şablon olarak kaydet')}</strong>
<label class="ka-field"><span class="ka-field__label">Şablon adı</span><input class="ka-input" name="ad" maxlength="80" value="${esc(onerAd)}" placeholder="Örn. 1. dönem veli toplantısı" autocomplete="off"></label>
<div class="ka-bs__secim" role="radiogroup" aria-label="Kimler kullanır"><label class="ka-check"><input type="radio" name="kapsam" value="kisisel" ${seciliKayit?.kapsam==='okul'&&yetkili?'':'checked'}><span>Yalnız ben</span></label><label class="ka-check"><input type="radio" name="kapsam" value="okul" ${yetkili?'':'disabled'} ${seciliKayit?.kapsam==='okul'&&yetkili?'checked':''}><span>Okul geneli (tüm kullanıcılar)</span></label></div>
${yetkili?'':'<small class="ka-muted">Okul geneli şablonu yönetici kaydeder; sizin şablonlarınız yalnız sizde görünür.</small>'}
<label class="ka-check"><input type="checkbox" name="varsayilan" ${seciliKayit?.varsayilan?'checked':''}><span>Varsayılan yap (her açılışta bu şablon gelsin)</span></label>
<button class="ka-btn" type="submit" data-bs-kaydet>💾 Kaydet</button></form></div>`;
}
function panelBagla(kok,cfg){
 if(!kok)return()=>{};
 let mesgul=false;
 const ciz=()=>{kok.innerHTML=panelHtml(cfg)};
 const calis=async(btn,fn)=>{if(mesgul)return;mesgul=true;if(btn)btn.disabled=true;try{await fn()}catch(e){if(e?.code!=='iptal')toast(String(e?.message||e||'İşlem yapılamadı.'))}finally{mesgul=false;ciz()}};
 kok.addEventListener('click',e=>{
  const u=e.target.closest('[data-bs-uygula]'),v=e.target.closest('[data-bs-varsayilan]'),s=e.target.closest('[data-bs-sil]');
  if(u){const id=u.dataset.bsUygula,r=id?bul(id,u.dataset.bsK):null;if(id&&!r)return toast('Şablon bulunamadı.');calis(u,async()=>{await cfg.uygula?.(r);cfg.secili=r?.id||''});return}
  if(v){calis(v,async()=>{const ac=v.dataset.bsAcik==='1';await varsayilanYap(v.dataset.bsVarsayilan,v.dataset.bsK,ac);toast(ac?'Varsayılan şablon ayarlandı.':'Varsayılan kaldırıldı.')});return}
  if(s){const r=bul(s.dataset.bsSil,s.dataset.bsK);if(!r||(global.confirm&&!global.confirm(`“${r.ad}” şablonu silinsin mi?`)))return;calis(s,async()=>{await sil(r.id,r.kapsam);if(cfg.secili===r.id)cfg.secili='';toast('Şablon silindi.')})}
 });
 kok.addEventListener('submit',e=>{
  const f=e.target.closest('[data-bs-form]');if(!f)return;e.preventDefault();
  const ad=String(f.elements.ad?.value||'').trim(),kapsam=f.querySelector('[name="kapsam"]:checked')?.value==='okul'?'okul':'kisisel',vars=!!f.elements.varsayilan?.checked;
  if(!ad){f.elements.ad?.focus();return toast('Şablon adı yazın.')}
  calis(f.querySelector('[data-bs-kaydet]'),async()=>{
   const icerik=await cfg.yakala?.()||{},girdi={belge:cfg.belge,ad,varsayilan:vars,alanlar:icerik.alanlar??null,yamalar:icerik.yamalar||[],bicim:icerik.bicim??null};
   let r;
   try{r=await kaydet(girdi,{kapsam,birlestir:cfg.birlestir})}
   catch(x){if(x?.code!=='var')throw x;if(global.confirm&&!global.confirm(`${x.message} Üzerine kaydedilsin mi?`))throw Object.assign(new Error('iptal'),{code:'iptal'});r=await kaydet(girdi,{kapsam,ustuneYaz:true,birlestir:cfg.birlestir})}
   cfg.secili=r.id;await cfg.kaydedildi?.(r);
   toast(`“${r.ad}” ${kapsam==='okul'?'okul geneli ':''}şablon olarak kaydedildi${r.varsayilan?' ve varsayılan yapıldı':''}.`);
  });
 });
 const off=dinle(()=>{if(!mesgul&&kok.isConnected&&!kok.contains(kok.ownerDocument.activeElement))ciz()});
 ciz();
 return off;
}
/* Modül ekranları için pencere. */
function pencere(cfg){
 document.querySelector('[data-bs-pencere]')?.remove();
 const ov=document.createElement('div');ov.className='ka-modal-backdrop';ov.setAttribute('data-bs-pencere','');
 ov.innerHTML=`<section class="ka-modal ka-bs-pencere" role="dialog" aria-modal="true" aria-label="${esc(cfg.baslik||'Şablonlar')}"><div class="ka-modal__header"><h2>${esc(cfg.baslik||'Şablonlar')}</h2><button type="button" class="ka-icon-button" data-bs-kapat aria-label="Kapat">×</button></div><div class="ka-modal__body" data-bs-govde></div></section>`;
 document.body.appendChild(ov);
 hazirla();
 const off=panelBagla(ov.querySelector('[data-bs-govde]'),{...cfg,uygula:async r=>{await cfg.uygula?.(r);kapat()}});
 function kapat(){off();ov.remove();cfg.kapaninca?.()}
 ov.addEventListener('click',e=>{if(e.target===ov||e.target.closest('[data-bs-kapat]'))kapat()});
 ov.addEventListener('keydown',e=>{if(e.key==='Escape')kapat()});
 return{kapat};
}

global.BelgeSablon=Object.freeze({
 ALAN,OLAY,YAZI_TIPLERI,SATIRLAR,anahtar,raporAnahtari,kayitTemiz,yamaTemiz,bicimTemiz,
 hazirla,liste,bul,varsayilan,kaydet,sil,varsayilanYap,okulYetkili,dinle,
 isaretle,yakala,uygula,bicimUygula,anahtarMetin,temizHtml,
 panelHtml,panelBagla,pencere,
 _depo:{kisiselOku,okulOku}
});
})(window);
