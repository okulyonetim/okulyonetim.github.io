/* Koruk Asistan — Klasör Sırtlığı › Serbest tasarım
 * Kullanıcı yazı, logo, resim, kutu ve çizgiyi sırtlığın üstüne kendisi yerleştirir; istediği kadar şablon hazırlar, her biri kendiliğinden kaydedilir ve seri basılır.
 * Yerleştirme: yerlesim-motoru.js · Seri, sayfa düzeni ve kâğıt belgesi: folder-spine.js (hazır şablonla aynı).
 * Her şablon ayrı kayıttır: oy_tymmOlcekleri (kişiye özel ölçek ve şablon koleksiyonu), kayit:'sirtlik-sablon', sahipUid. DeviceData ile yazılır; çevrimdışı çalışır, hesabın bütün cihazlarında görünür.
 * Eski sürümün yalnız cihazda duran tasarımları ve şablonları ilk açılışta bu kayıtlara taşınır. Görünüm merkezi CSS'tedir (".ka-tv-", ".ka-spine-serbest").
 */
(function(global){
'use strict';
if(global.FolderSpineTasarim)return;
const document=global.document,Y=global.YerlesimMotoru;
const {MM,$,$$,esc,kimlik,klon,yuv,kucuk,svg,bildir,hataBildir,sor,dosyaSec,resimAl,nesneYap,nesneHtml,NESNE_AD,Tuval,Gecmis,ozellikPaneli}=Y;
/* ───────── kayıt ───────── */
const TUR='tymmOlcekleri',KAYIT='sirtlik-sablon',ESKI={tasarim:'folder-spine-tasarim',sablon:'folder-spine-sablon'},ENCOK=900000;
const uid=()=>global.AKTIF_KULLANICI?.uid||global.KorukLocalFirst?.uid?.()||'';
const belgeId=id=>`sirtlik_${id}`;
const kayitlar=()=>(global.DeviceData?.list?.(TUR)||[]).filter(x=>x?.kayit===KAYIT&&x.sahipUid===uid());
/* kayıt ↔ şablon: nesneler tek metinde durur, Firestore iç içe dizi kabul etmez */
function kayittan(x){try{const t=JSON.parse(x.tasarim);return{id:String(x.id).replace(/^sirtlik_/,''),ad:x.ad||'Şablon',w:Number(x.w)||5,h:Number(x.h)||28,arka:t.arka||'#ffffff',nesneler:Array.isArray(t.nesneler)?t.nesneler:[],seri:{...SERI,...t.seri},zaman:x.guncelleme||''}}catch(_){return null}}
const liste=()=>kayitlar().map(kayittan).filter(Boolean).sort((a,b)=>b.zaman.localeCompare(a.zaman));
const metni=t=>JSON.stringify({arka:t.arka,nesneler:t.nesneler,seri:t.seri});
/* Bir kayıt en çok 1 MB olabilir: sığmıyorsa içindeki resimler kademeli küçültülür. */
async function sigdir(t){
  for(const en of[1000,700,450,300]){
    if(metni(t).length<=ENCOK)return;
    for(const n of t.nesneler)if(/^data:image\//.test(n.kaynak||'')&&n.kaynak.length>60000)n.kaynak=await new Promise(ok=>{const im=new Image();im.onerror=()=>ok(n.kaynak);im.onload=()=>{const k=Math.min(1,en/Math.max(im.naturalWidth,im.naturalHeight)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(im.naturalWidth*k));c.height=Math.max(1,Math.round(im.naturalHeight*k));c.getContext('2d').drawImage(im,0,0,c.width,c.height);const v=c.toDataURL('image/webp',.85);ok(v.length<n.kaynak.length?v:n.kaynak)};im.src=n.kaynak});
  }
  if(metni(t).length>ENCOK)throw new Error('Şablondaki resimler çok büyük. Birini çıkarıp yeniden deneyin.');
}
async function yaz(t){
  const D=global.DeviceData,kol=global.COL?.[TUR],u=uid();if(!D?.set||!kol||!u)throw new Error('Kayıt hazır değil; biraz sonra yeniden deneyin.');
  await sigdir(t);await D.set(TUR,kol,belgeId(t.id),{kayit:KAYIT,sahipUid:u,ad:t.ad,w:t.w,h:t.h,tasarim:metni(t),guncelleme:new Date().toISOString()},{merge:false});return t;
}
const sil=t=>global.DeviceData.remove(TUR,global.COL[TUR],belgeId(t.id));
/* Yalnız cihazda duran eski tasarım ve şablonlar kayda taşınır. Kaydı olana dokunulmaz; taşıma bitmeden eski kopya silinmez. */
async function eskileriTasi(){
  const L=global.KorukLocalFirst,u=uid();if(!u||!L?.meta)return;
  const [t,s]=await Promise.all([L.meta(u,ESKI.tasarim),L.meta(u,ESKI.sablon)]),l=[...(Array.isArray(t?.liste)?t.liste:[]),...(Array.isArray(s)?s:[])].filter(x=>x?.id&&Array.isArray(x.nesneler));
  if(!l.length)return;const var_=new Set(kayitlar().map(x=>x.id));
  for(const x of l)if(!var_.has(belgeId(x.id)))await yaz({...klon(x),seri:{...SERI,...x.seri}});
  await L.meta(u,ESKI.tasarim,null);await L.meta(u,ESKI.sablon,null);
}
let hazirSoz=null,hazirUid='';
function hazirla(){
  const u=uid();if(hazirSoz&&hazirUid===u)return hazirSoz;hazirUid=u;
  return hazirSoz=(async()=>{const SE=global.SyncEngine,k=global.COL?.[TUR];if(SE&&k){SE.register?.(TUR,k);if(!kayitlar().length)await SE.localHydrate?.([TUR])}await eskileriTasi()})().catch(e=>{hazirSoz=null;console.warn('[FolderSpineTasarim] hazırlık',e)});
}
/* Başka cihazda eklenenler: galeri açılınca bir kez sorulur, gelince galeri kendini yeniler. */
const uzaktanAl=()=>{if(global.navigator?.onLine)global.SyncEngine?.pull?.([TUR],{force:true})?.catch?.(e=>console.warn('[FolderSpineTasarim] çekme',e?.message||e))};
const okulu=()=>global.FolderSpine.okul()||'';
Y.logo=()=>global.FolderSpine.logo();
/* Yazdırılan belge ayrı bir adresten açılabilir (Android): Inter yazı tipi belgeye gömülür, yoksa yazılar farklı genişlikte çıkar */
let yaziCssSoz=null;
function yaziCss(){return yaziCssSoz||(yaziCssSoz=(async()=>{const al=async(f,a)=>{const b=await (await fetch('assets/fonts/'+f)).blob();const d=await new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=no;r.readAsDataURL(b)});return `@font-face{font-family:Inter;font-weight:100 900;src:url(${d}) format("woff2");unicode-range:${a}}`};
  try{return await al('inter-latin-wght-normal.woff2','U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212')+await al('inter-latin-ext-wght-normal.woff2','U+0100-0130,U+0132-0151,U+0154-02BA,U+20A0-20AB,U+20AD-20C0')}catch(e){yaziCssSoz=null;return ''}})())}

const ALANLAR=[['{başlık}','Başlık'],['{alt başlık}','Alt başlık'],['{yıl}','Dönem'],['{no}','Klasör no'],['{kod}','Arşiv kodu'],['{okul}','Okul adı']];
const SERI={mode:'single',title:'Klasör Başlığı',sub:'',year:'',no:'',code:'',copies:4,from:1,count:8,months:'okul',list:'',cut:'line',margin:6,gap:0,yon:'dikey'};
const yilYaz=()=>{const d=new Date(),y=d.getMonth()>=8?d.getFullYear():d.getFullYear()-1;return`${y}-${y+1}`};
const tasarimYap=(ad,w,h,nesneler=[],seri={})=>({id:kimlik(),ad,w,h,arka:'#ffffff',nesneler,seri:{...SERI,year:yilYaz(),...seri}});
const alanDoldur=v=>m=>String(m).replace(/\{(başlık|alt başlık|yıl|no|kod|okul)\}/gi,(_,a)=>v[{'başlık':'title','alt başlık':'sub','yıl':'year','no':'no','kod':'code','okul':'school'}[kucuk(a)]]||'');
/* Tasarımın küçük resmi */
function tasarimKucuk(x,boy=150){const w=x.w*10*MM,h=x.h*10*MM,z=Math.min(boy/h,130/w),it=global.FolderSpine.engine.buildItems(x.seri,okulu())[0]||{};return`<span style="position:relative;display:block;width:${w*z}px;height:${h*z}px;background:${esc(x.arka)};box-shadow:0 1px 5px rgba(0,0,0,.3);overflow:hidden;margin:0 auto"><span style="position:absolute;left:0;top:0;display:block;width:${w}px;height:${h}px;transform:scale(${z});transform-origin:0 0">${x.nesneler.map(n=>nesneHtml(n,alanDoldur(it))).join('')}</span></span>`}
/* ── Serbest şablonlarım: bütün şablonlar, yenisini açma, kopyalama, ad ve silme ── */
const adSor=(ad,dugme='Kaydet')=>sor('Şablonun adı','',dugme,{alan:ad});
const kopyasi=t=>({...klon(t),id:kimlik(),ad:`${t.ad} kopyası`,nesneler:t.nesneler.map(n=>({...klon(n),id:kimlik()}))});
function galeri(el,ac){
  let imza='';
  const ciz=()=>{
    const l=liste(),y=l.map(x=>x.id+x.zaman+x.ad).join();if(y===imza&&el.firstElementChild)return;imza=y;
    el.innerHTML=`<article class="ka-card"><div class="ka-card__body ka-stack"><h3 class="ka-spine-h">Yeni şablon</h3><div class="ka-spine-actions"><button type="button" class="ka-btn" data-yeni="bos">Boş sırtlık</button><button type="button" class="ka-btn ka-btn--secondary" data-yeni="hazir">Hazır şablondan başla</button></div><p class="ka-muted ka-spine-note">İstediğiniz kadar şablon oluşturabilirsiniz. Her biri kendiliğinden kaydedilir ve hesabınızın açık olduğu bütün cihazlarda görünür.</p></div></article>
<article class="ka-card"><div class="ka-card__body ka-stack"><h3 class="ka-spine-h">Şablonlarım${l.length?` (${l.length})`:''}</h3>${l.length?`<div class="ka-tv-sbl">${l.map(x=>`<div data-s="${esc(x.id)}"><button type="button" data-g="ac" aria-label="${esc(x.ad)} şablonunu aç">${tasarimKucuk(x)}</button><b title="${esc(x.ad)}">${esc(x.ad)}</b><span class="ka-tv-soluk ka-tv-kucuk">${String(x.w).replace('.',',')} × ${String(x.h).replace('.',',')} cm</span><span class="ka-tv-satir ka-tv-sbl-is"><button type="button" class="ka-tv-d ka-tv-ikon" data-g="kopya" title="Kopyasını oluştur" aria-label="Kopyasını oluştur">${svg('cift',17)}</button><button type="button" class="ka-tv-d ka-tv-ikon" data-g="ad" title="Adını değiştir" aria-label="Adını değiştir">${svg('degis',17)}</button><button type="button" class="ka-tv-d ka-tv-ikon ka-tv-tehlike" data-g="sil" title="Şablonu sil" aria-label="Şablonu sil">${svg('sil',17)}</button></span></div>`).join('')}</div>`:'<p class="ka-muted">Henüz şablonunuz yok. Yukarıdan ilkini oluşturun.</p>'}</div></article>`;
  };
  const tikla=async e=>{
    const b=e.target.closest('button');if(!b)return;const d=b.dataset;
    try{
      if(d.yeni){const ad=await adSor(d.yeni==='bos'?'Yeni sırtlık':global.FolderSpine.durum().title||'Yeni sırtlık','Oluştur');if(!ad)return;const t=d.yeni==='bos'?tasarimYap(ad,5,28):{...sablondanTasarim(global.FolderSpine.durum()),ad};await yaz(t);return ac(t.id)}
      const x=liste().find(s=>s.id===b.closest('[data-s]')?.dataset.s);if(!x)return;
      if(d.g==='ac')return ac(x.id);
      if(d.g==='kopya'){const ad=await adSor(`${x.ad} kopyası`,'Oluştur');if(ad){await yaz({...kopyasi(x),ad});bildir('Kopyası oluşturuldu.')}}
      else if(d.g==='ad'){const ad=await adSor(x.ad);if(ad)await yaz({...x,ad})}
      else if(d.g==='sil'&&await sor(`“${x.ad}” şablonu silinsin mi?`,'Bütün cihazlarınızdan silinir.','Sil')){await sil(x);bildir('Şablon silindi.')}
      ciz();
    }catch(h){hataBildir(h)}
  };
  el.onclick=tikla;ciz();uzaktanAl();const birak=global.AppStore?.subscribe?.(`data.${TUR}`,()=>{if(el.isConnected)ciz()});
  return()=>{birak?.();el.onclick=null};
}
/* Hazır şablonun çizilmiş hâlini ölçüp nesnelere çevirir */
function sablondanTasarim(s){
  const E=global.FolderSpine.engine,P=E.pageLayout(s),o=okulu(),it={title:s.title||'Klasör Başlığı',sub:s.sub||(['list','monthly'].includes(s.mode)?'Alt başlık':''),no:s.no||(['list','numbered'].includes(s.mode)?'1':''),code:s.code||'',year:s.year||'',school:s.school?o:''},kap=document.createElement('div');
  kap.className='ka-tv-olc';kap.innerHTML=E.labelHtml(it,P,s);document.body.append(kap);
  try{
    const kok=kap.firstElementChild,R=kok.getBoundingClientRect(),c=.75,l=[],hex=v=>{const m=v.match(/[\d.]+/g);return!m||m[3]==='0'?'':'#'+m.slice(0,3).map(x=>Math.round(x).toString(16).padStart(2,'0')).join('')};
    const yer=e=>{const r=e.getBoundingClientRect();return{x:yuv((r.left-R.left)*c),y:yuv((r.top-R.top)*c),w:yuv(r.width*c),h:yuv(r.height*c)}},bs=getComputedStyle(kok),t=tasarimYap(s.title||'Yeni şablon',yuv(P.W/10),yuv(P.H/10),l,{mode:s.mode,title:s.title||'Klasör Başlığı',sub:s.sub,year:s.year,no:s.no,code:s.code,copies:s.copies,from:s.from,count:s.count,months:s.months,list:s.list,cut:s.cut,margin:Math.max(5,s.margin),gap:s.gap,yon:s.yon||'dikey'});
    t.arka=hex(bs.backgroundColor)||'#ffffff';
    for(const a of['box','top','band','foot','no']){const e=$('.ka-spine__'+a,kok);if(!e)continue;const g=getComputedStyle(e),z=hex(g.backgroundColor),y=yer(e);if(z&&y.h>1)l.push(nesneYap('dortgen',{...y,dolgu:z,cizgi:'',kalinlik:0,kose:parseFloat(g.borderTopLeftRadius)*c||0}));const b=parseFloat(g.borderTopWidth)*c;if(b>0)l.push(nesneYap('cizgi',{x:y.x,y:y.y,w:y.w,h:0,cizgi:hex(g.borderTopColor),kalinlik:yuv(b)}))}
    const lg=$('.ka-spine__logo',kok);if(lg){const g=getComputedStyle(lg),y=yer(lg),b=parseFloat(g.borderTopWidth)*c;if(b>0)l.push(nesneYap('dortgen',{...y,dolgu:'',cizgi:hex(g.borderTopColor),kalinlik:yuv(b),kose:parseFloat(g.borderTopLeftRadius)*c||0}));const p=(parseFloat(g.paddingTop)||0)*c+b;l.push(nesneYap('resim',{x:y.x+p,y:y.y+p,w:y.w-2*p,h:y.h-2*p,kaynak:'logo'}))}
    const dik=s.dir!=='flat';for(const [a,m] of[['band','{okul}'],['school','{okul}'],['no','{no}'],['title','{başlık}'],['sub','{alt başlık}'],['year','{yıl}'],['code','{kod}']]){const e=$('.ka-spine__'+a,kok);if(!e||!e.textContent.trim())continue;const g=getComputedStyle(e),ana=a==='title'||a==='sub';let y=yer(e);
      if(ana){const mn=yer($('.ka-spine__main',kok));if(dik){y.y=mn.y+4;y.h=mn.h-8;y.x-=2;y.w+=4}else{y.x=6;y.w=P.W*MM-12}}else if(a!=='no'){y.x=5;y.w=P.W*MM-10}
      l.push(nesneYap('metin',{...y,metin:m,font:'Inter',boyut:yuv(parseFloat(g.fontSize)*c*(ana?1.25:1.05),10),renk:hex(g.color)||'#000000',kalin:Number(g.fontWeight)>=650,hiza:'center',dikey:'orta',sigdir:true,buyuk:!!s.upper&&a!=='sub'&&a!=='code',yon:ana&&dik?(s.dir==='up'?'yukari':'asagi'):'yatay',aralik:1.16}))}
    if(s.frame!==false&&s.theme!=='cerceve'){const g=getComputedStyle(kok,'::after');l.push(nesneYap('dortgen',{x:0,y:0,w:yuv(P.W*MM),h:yuv(P.H*MM),dolgu:'',cizgi:hex(g.borderTopColor)||'#000000',kalinlik:yuv(parseFloat(g.borderTopWidth)*c||2.2),kilit:true}))}
    if(s.theme==='cerceve')for(const [b,a] of[[2,.7],[3.6,.35]])l.push(nesneYap('dortgen',{x:b*MM,y:b*MM,w:(P.W-2*b)*MM,h:(P.H-2*b)*MM,dolgu:'',cizgi:hex(getComputedStyle(kok,'::before').borderTopColor),kalinlik:yuv(a*MM),kilit:true}));
    return t;
  }finally{kap.remove()}
}
function sirtlikTasarimi(k,kapat,acik){
  const E=global.FolderSpine.engine;const dp={liste:liste()};let t,g,k0=0,ornek=0,yasiyor=true;
  if(!dp.liste.length)throw new Error('Şablon bulunamadı.');
  const satirlar=()=>{const l=E.buildItems({...t.seri},okulu());return l.length?l:[{title:'',sub:'',no:'',year:t.seri.year,code:'',school:okulu()}]};
  const veri=()=>satirlar()[ornek]||satirlar()[0];
  k.innerHTML=`<div class="ka-tv-tas" data-dar><div class="ka-tv-cubuk">${kapat?`<button class="ka-tv-d ka-tv-ikon ka-tv-kapat" data-close aria-label="Şablonlarıma dön" title="Şablonlarıma dön">${svg('sol',20)}</button>`:''}<select data-tasarim aria-label="Şablon" style="width:min(190px,32vw);min-height:34px"></select><button class="ka-tv-d ka-tv-ince" data-is="kaydet" style="min-height:34px" title="Kaydet"><span data-durum aria-live="polite">Kaydedildi</span></button><button class="ka-tv-d ka-tv-ikon" data-is="kopya" title="Kopyasını oluştur" aria-label="Kopyasını oluştur">${svg('cift',17)}</button><button class="ka-tv-d ka-tv-ikon" data-is="ad" title="Adını değiştir" aria-label="Adını değiştir">${svg('degis',17)}</button><button class="ka-tv-d ka-tv-ikon ka-tv-tehlike" data-is="tsil" title="Şablonu sil" aria-label="Şablonu sil">${svg('sil',17)}</button><span class="ka-tv-ayr"></span><button class="ka-tv-d ka-tv-ikon" data-is="geri" title="Geri al (Ctrl+Z)" aria-label="Geri al">${svg('geri',18)}</button><button class="ka-tv-d ka-tv-ikon" data-is="ileri" title="Yinele (Ctrl+Y)" aria-label="Yinele">${svg('ileri',18)}</button><span class="ka-tv-ayr"></span><span class="ka-tv-yakin"><button class="ka-tv-d ka-tv-ikon" data-is="kucult" title="Uzaklaştır" aria-label="Uzaklaştır">${svg('eksi',17)}</button><button class="ka-tv-d ka-tv-ince" data-is="sigdir" data-yuzde title="Ekrana sığdır" aria-label="Ekrana sığdır" style="min-width:58px"></button><button class="ka-tv-d ka-tv-ikon" data-is="buyut" title="Yakınlaştır" aria-label="Yakınlaştır">${svg('arti',17)}</button><button class="ka-tv-d ka-tv-ikon ka-tv-panelac" data-is="panel" title="Paneli aç / kapat" aria-label="Paneli aç / kapat"></button></span><span style="flex:1"></span><span class="ka-tv-satir" data-orn style="gap:0;flex-wrap:nowrap"></span><button class="ka-tv-d ka-tv-ana" data-is="yazdir">Önizle ve yazdır</button></div>
   <div class="ka-tv-alts" role="tablist">${[['ekle','Ekle'],['katman','Katmanlar'],['ayar','Sırtlık ayarları']].map(([a,b])=>`<button role="tab" data-altsec="${a}">${b}</button>`).join('')}</div><div class="ka-tv-sol ka-tv-yigin ka-tv-sik"><div class="ka-tv-yigin ka-tv-sik" data-altb="ekle"><h2>Ekle</h2><div class="ka-tv-ekl"><button class="ka-tv-d" data-e="metin">${svg('yazi')}Yazı</button><button class="ka-tv-d" data-e="logo">${svg('okul')}Okul logosu</button><button class="ka-tv-d" data-e="resim">${svg('resim')}Resim</button><button class="ka-tv-d" data-e="dortgen">${svg('kutu')}Kutu</button><button class="ka-tv-d" data-e="elips">${svg('elips')}Daire</button><button class="ka-tv-d" data-e="cizgi">${svg('cizgi')}Çizgi</button></div><label class="ka-tv-alan">Değişen alan ekle<select data-alan><option value="">Seçin</option>${ALANLAR.map(([a,b])=>`<option value="${a}">${b}</option>`).join('')}</select></label></div><div class="ka-tv-yigin ka-tv-sik" data-altb="katman"><h2>Katmanlar</h2><div class="ka-tv-katman" data-kat></div></div></div>
   <div class="ka-tv-sahne"><div class="ka-tv-tkagit"><div data-kag data-metinsiz="1"></div></div></div><div class="ka-tv-sagk" data-sag></div></div>`;
  const S=$('.ka-tv-sahne',k),kg=$('.ka-tv-tkagit',k),sag=$('[data-sag]',k),A=k.firstElementChild;let yp;
  /* Telefonda tuvalin altındaki sabit panel: seçim varsa öğenin özellikleri, yoksa Ekle / Katmanlar / Sırtlık ayarları */
  const altSec=a=>{A.dataset.alt=a;$$('[data-altsec]',A).forEach(b=>b.setAttribute('aria-selected',b.dataset.altsec===a))};altSec('ekle');
  /* Panel yalnız gerektiğinde açılır: öğe seçilince ya da sekmeye dokununca. Parmak basılıyken açılmaz, yoksa tuval parmağın altından kayar */
  const dar=()=>global.matchMedia('(max-width:899px)').matches;let basili=false,elle=false;
  const panelAc=a=>{A.toggleAttribute('data-dar',!a);$('[data-is=panel]',A).innerHTML=svg(a?'kis':'ac',18)};panelAc(false);
  function panelUygula(){if(basili||!yp)return;const v=T.liste().length>0;if(v){if(!elle)panelAc(true);gorunur()}else{elle=false;if(panelUygula.v)panelAc(false)}panelUygula.v=v}
  /* Seçili öğe panelin arkasında ya da ekran dışında kaldıysa görünen alana kaydırır */
  function gorunur(){const c=$('.ka-tv-tsec',yp.kat);if(!c||!dar())return;const a=c.getBoundingClientRect(),r=S.getBoundingClientRect(),b=22;if(a.bottom>r.bottom-b)S.scrollTop+=Math.min(a.bottom-r.bottom+b,a.top-r.top-b);else if(a.top<r.top+b)S.scrollTop-=r.top+b-a.top;if(a.right>r.right-b)S.scrollLeft+=Math.min(a.right-r.right+b,a.left-r.left-b);else if(a.left<r.left+b)S.scrollLeft-=r.left+b-a.left}
  const kaydir=e=>{if(S.scrollHeight<=S.clientHeight+2&&S.scrollWidth<=S.clientWidth+2)return null;const l=S.scrollLeft,t0=S.scrollTop;return v=>{S.scrollLeft=l-(v.clientX-e.clientX);S.scrollTop=t0-(v.clientY-e.clientY)}};
  const T=Tuval({kaydir,doldur:m=>alanDoldur(veri())(m)||m,secildi:()=>panel(),degisti:e=>{t.nesneler=yp.nesneler;g.kaydet(e);kaydet();katman()}});T.bitti=e=>{t.nesneler=yp.nesneler;g.kaydet(e);kaydet();katman()};
  /* Değişiklik kısa bir aradan sonra kendiliğinden yazılır; şablon değişince, sayfadan çıkınca ve uygulama arka plana geçince beklemeden. */
  let kirli=null,zaman=0;const durum=m=>{const e=$('[data-durum]',k);if(e)e.textContent=m};
  const kaydet=()=>{kirli=t;durum('Kaydet');clearTimeout(zaman);zaman=setTimeout(bosalt,1500)};
  async function bosalt(){clearTimeout(zaman);const x=kirli;if(!x)return true;kirli=null;durum('Kaydediliyor…');try{await yaz(x);if(!kirli)durum('Kaydedildi');return true}catch(e){kirli=kirli||x;durum('Kaydet');hataBildir(e);return false}}
  const gizlendi=()=>{if(document.hidden)bosalt()};document.addEventListener('visibilitychange',gizlendi);
  const hal=()=>({w:t.w,h:t.h,arka:t.arka,nesneler:t.nesneler,seri:t.seri});
  function sec(id){bosalt();t=dp.liste.find(x=>x.id===id)||dp.liste[0];ornek=0;k0=0;if(yp)T.yaprakSil(yp);yp=T.yaprakEkle(kg,$('[data-kag]',k),{en:0,boy:0,nesneler:t.nesneler,dizi:l=>(t.nesneler=l)});g=Gecmis(hal,h=>{Object.assign(t,h);T.sec(yp,[]);yerles();panel();kaydet()},dugmeler);yerles();panel();dugmeler();
    $('[data-tasarim]',k).innerHTML=dp.liste.map(x=>`<option value="${x.id}" ${x===t?'selected':''}>${esc(x.ad)}</option>`).join('')}
  function dugmeler(){if(!g)return;$('[data-is=geri]',k).disabled=!g.geriVar;$('[data-is=ileri]',k).disabled=!g.ileriVar}
  /* k0: elle verilen yakınlık, 0 = ekrana sığdır */
  function olcek(z){const w=t.w*10*MM,h=t.h*10*MM,e=yp.kat;yerles.z=z;kg.style.width=w*z+'px';kg.style.height=h*z+'px';e.style.transform=`scale(${z})`;$('[data-yuzde]',k).textContent='%'+Math.round(z*75);T.cerceve()}
  const sigan=()=>{const b=dar()?[44,28]:[62,50];return Math.max(.2,Math.min((S.clientHeight-b[0])/(t.h*10*MM),(S.clientWidth-b[1])/(t.w*10*MM),4))};
  function yerles(){const e=yp.kat;yp.en=t.w*10*MM;yp.boy=t.h*10*MM;yp.nesneler=t.nesneler;kg.style.background=t.arka;e.style.width=yp.en+'px';e.style.height=yp.boy+'px';olcek(k0||sigan());T.ciz(yp);katman();ornekler()}
  /* (cx,cy) altındaki nokta yakınlaşırken yerinde kalır; tut verilirse o nokta parmakların ortasına taşınır */
  const oranla=(x,y)=>{const r=kg.getBoundingClientRect();return[(x-r.left)/r.width,(y-r.top)/r.height]};
  function yakinlas(z,cx,cy,tut=oranla(cx,cy)){k0=Math.max(.2,Math.min(8,z));olcek(k0);const r=kg.getBoundingClientRect();S.scrollLeft+=r.left+tut[0]*r.width-cx;S.scrollTop+=r.top+tut[1]*r.height-cy}
  function ornekler(){const n=satirlar().length;ornek=Math.min(ornek,n-1);$('[data-orn]',k).innerHTML=n>1&&t.seri.mode!=='single'?`<button class="ka-tv-d ka-tv-ikon" data-is="orn-" aria-label="Önceki sırtlık" ${ornek?'':'disabled'}>${svg('sol',16)}</button><span class="ka-tv-kucuk ka-tv-soluk">Sırtlık ${ornek+1} / ${n}</span><button class="ka-tv-d ka-tv-ikon" data-is="orn+" aria-label="Sonraki sırtlık" ${ornek<n-1?'':'disabled'}>${svg('sagok',16)}</button>`:''}
  function katman(){$('[data-kat]',k).innerHTML=[...yp.nesneler].reverse().map(n=>`<button data-kid="${n.id}" ${T.secili.has(n.id)?'data-acik':''}>${svg({metin:'yazi',resim:'resim',dortgen:'kutu',elips:'elips',cizgi:'cizgi'}[n.tur]||'kutu',14)}<span>${esc(n.tur==='metin'?n.metin.split('\n')[0]||'Yazı':n.kaynak==='logo'?'Okul logosu':NESNE_AD[n.tur])}</span>${n.kilit?svg('kilit',12):''}</button>`).join('')||'<span class="ka-tv-soluk ka-tv-kucuk">Henüz nesne yok.</span>'}
  function panel(){
    katman();const v=T.liste().length>0;if(v!==A.hasAttribute('data-secili')){A.toggleAttribute('data-secili',v);sag.scrollTop=0}if(v){ozellikPaneli(sag,T);panelUygula();if(T.liste().length===1&&T.liste()[0].tur==='metin')$('[data-o=metin]',sag)?.closest('label').insertAdjacentHTML('afterend','<span class="ka-tv-soluk ka-tv-kucuk">{başlık}, {yıl}, {no} gibi alanlar her sırtlıkta kendi bilgisiyle dolar.</span>');return}
    panelUygula();const s=t.seri,al=(a,b,x='')=>`<label class="ka-tv-alan">${b}<input data-r="${a}" value="${esc(s[a]??'')}" ${x}></label>`,sel=(a,l)=>`<select data-r="${a}">${l.map(([v,b])=>`<option value="${v}" ${String(s[a])===v?'selected':''}>${b}</option>`).join('')}</select>`;
    sag.onclick=null;sag.innerHTML=`<div class="ka-tv-yigin ka-tv-sik"><h2>Sırtlık ölçüsü</h2><div class="ka-tv-satir" style="gap:4px">${[3,5,8].map(x=>`<button class="ka-tv-d ka-tv-ince" data-gen="${x}" ${t.w===x?'data-acik':''}>${x} cm</button>`).join('')}</div><div class="ka-tv-satir ka-tv-esit"><label class="ka-tv-alan">En (cm)<input type="number" data-m="w" min="2" max="28.5" step="0.1" value="${t.w}"></label><label class="ka-tv-alan">Boy (cm)<input type="number" data-m="h" min="2" max="28.5" step="0.1" value="${t.h}"></label></div><label class="ka-tv-alan">Zemin rengi<input type="color" data-m="arka" value="${esc(t.arka)}"></label>
    <h2 style="margin-top:8px">Bilgiler</h2>${al('title','Başlık')}${al('sub','Alt başlık')}<div class="ka-tv-satir ka-tv-esit">${al('year','Dönem')}${al('no','No')}</div>${al('code','Arşiv kodu')}
    <h2 style="margin-top:8px">Kaç sırtlık?</h2>${sel('mode',[['single','Aynısından'],['numbered','Numaralı'],['monthly','Aylık'],['list','Listeden']])}${s.mode==='single'?al('copies','Adet','type="number" min="1" max="60"'):s.mode==='numbered'?`<div class="ka-tv-satir ka-tv-esit">${al('from','İlk no','type="number"')}${al('count','Adet','type="number" min="1" max="120"')}</div>`:s.mode==='monthly'?sel('months',[['okul','Eylül – Haziran'],['takvim','Ocak – Aralık']])+'<span class="ka-tv-soluk ka-tv-kucuk">Ay adı “Alt başlık” alanına yazılır.</span>':`<label class="ka-tv-alan">Her satır bir sırtlık<textarea data-r="list" rows="5" placeholder="5-A&#10;5-B | Sınıf dosyası | 2">${esc(s.list)}</textarea></label><span class="ka-tv-soluk ka-tv-kucuk">Başlık | Alt başlık | No</span>`}
    <h2 style="margin-top:8px">Kâğıt</h2><label class="ka-tv-alan">Sayfa yönü${sel('yon',[['dikey','Dikey A4'],['yatay','Yatay A4']])}</label><label class="ka-tv-alan">Kesim çizgisi${sel('cut',[['line','Kesik çizgi'],['marks','Köşe işareti'],['none','Yok']])}</label><div class="ka-tv-satir ka-tv-esit">${al('margin','Kenar (mm)','type="number" min="5" max="25"')}${al('gap','Ara (mm)','type="number" min="0" max="15"')}</div><span class="ka-tv-soluk ka-tv-kucuk" data-dizilim></span></div>`;
    dizilim();
    sag.oninput=e=>{const x=e.target,d=x.dataset;if(d.r){t.seri[d.r]=x.type==='number'?Number(x.value):x.value;T.ciz(yp);ornekler()}else if(d.m==='arka'){t.arka=x.value;kg.style.background=t.arka}else return;dizilim();g.kaydet('seri-'+(d.r||d.m));kaydet()};
    sag.onchange=async e=>{const x=e.target,d=x.dataset;if(d.m&&d.m!=='arka'){olcuVer(d.m,Number(x.value))}else if(d.r==='mode'){ornek=0;T.ciz(yp);ornekler();panel()}};
    sag.onclick=e=>{const b=e.target.closest('[data-gen]');if(b)olcuVer('w',Number(b.dataset.gen))};
  }
  const duzen=()=>E.pageLayout({size:'ozel',w:t.w,h:t.h,margin:Math.max(5,t.seri.margin||5),gap:t.seri.gap,cut:t.seri.cut,yon:t.seri.yon});
  function dizilim(){const P=duzen(),n=satirlar().length,e=$('[data-dizilim]',sag);if(e)e.textContent=`${P.A.w>P.A.h?'Yatay':'Dikey'} A4 sayfasına ${P.per} sırtlık sığar${P.don?' (yan yatırılarak)':''}. ${n} sırtlık, ${Math.ceil(n/P.per)} sayfa.`}
  /* Ölçü değişince nesneler aynı oranda yeni ölçüye yayılır; logo ve yazı boyu bozulmaz */
  function olcuVer(a,v){if(!isFinite(v))return;v=Math.min(t[a==='w'?'h':'w']>19.5?19.5:28.5,Math.max(2,v));const o=v/t[a];if(o===1)return;t[a]=v;for(const n of t.nesneler){const x=a==='w'?'x':'y',y=a==='w'?'w':'h';if(n.tur==='resim'&&n.sigma!=='fill'){const m=(n[x]+n[y]/2)*o;if(a==='w'){const q=Math.min(o,Math.max(.2,o)),yh=n.h*q,ym=n.y+n.h/2;n.w*=q;n.h=yh;n.y=yuv(ym-yh/2)}n[x]=yuv(m-n[y]/2)}else{n[x]=yuv(n[x]*o);n[y]=yuv(n[y]*o);if(n.tur==='metin'&&!n.sigdir)T.boyla(n)}}yerles();panel();g.kaydet();kaydet()}
  async function ekle(a,alan){
    const W=yp.en,H=yp.boy,orta=(w,h)=>({x:yuv((W-w)/2),y:yuv((H-h)/2),w:yuv(w),h:yuv(h)});let n;
    if(a==='metin')n=nesneYap('metin',{...orta(W*.8,H*.35),metin:alan||'Yazı',font:'Inter',boyut:36,kalin:true,hiza:'center',sigdir:true,yon:H>W*1.6&&(!alan||/başlık/.test(alan))?'asagi':'yatay'});if(a==='metin'&&n.yon==='yatay')Object.assign(n,orta(W*.86,24),{boyut:20});
    if(a==='logo')n=nesneYap('resim',{...orta(W*.7,W*.7),kaynak:'logo'});if(a==='dortgen')n=nesneYap('dortgen',orta(W*.7,W*.4));if(a==='elips')n=nesneYap('elips',orta(W*.5,W*.5));if(a==='cizgi')n=nesneYap('cizgi',{...orta(W*.8,0),h:0});
    if(a==='resim'){const [f]=await dosyaSec('image/*');if(!f)return;const r=await resimAl(f),w=Math.min(W*.8,H*.5*r.en/r.boy);n=nesneYap('resim',{...orta(w,w*r.boy/r.en),kaynak:r.kaynak})}
    T.ekle(yp,n);if(a==='metin'&&!alan)T.yazdir(yp,n);
  }
  /* Kâğıt düzeni hazır şablonla aynı belgeden gelir (docHtml); yalnız sırtlığın içi buradaki nesnelerle çizilir */
  async function yazdir(){
    if(!global.ReportEngine?.previewHtml)await global.AppLoader?.loadScript?.('js/modules/report-engine.js?v=19');
    const P=duzen(),l=satirlar();await document.fonts?.ready;
    const ic=v=>`<div class="ka-spine-serbest"><div class="ka-spine-serbest-ic" style="background:${esc(t.arka)};width:${yp.en}px;height:${yp.boy}px">${t.nesneler.map(n=>nesneHtml(n,alanDoldur(v))).join('')}</div></div>`;
    global.ReportEngine.previewHtml(global.FolderSpine.docHtml(l,P,{cut:t.seri.cut},ic,await yaziCss()),{title:t.ad,fileName:t.ad,yon:P.A.w>P.A.h?'yatay':'dikey'});
  }
  const buyut=o=>{const c=$('.ka-tv-tsec',yp.kat),r=S.getBoundingClientRect(),q=c?.getBoundingClientRect();q?yakinlas(yerles.z*o,q.left+q.width/2,q.top+q.height/2):yakinlas(yerles.z*o,r.left+r.width/2,r.top+r.height/2);if(q)gorunur()};
  k.onclick=async e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;if('close' in d)return kapat?.();if(d.altsec){const ayni=A.dataset.alt===d.altsec&&!A.hasAttribute('data-dar');altSec(d.altsec);return panelAc(!ayni)}if(d.e)return ekle(d.e).catch(hataBildir);if(d.kid)return T.sec(yp,e.shiftKey?[...T.secili,d.kid]:[d.kid]);
    const a=d.is;if(!a)return;if(a==='geri')g.geri();else if(a==='ileri')g.ileri();else if(a==='kucult')buyut(1/1.2);else if(a==='buyut')buyut(1.2);else if(a==='sigdir'){k0=0;yerles();S.scrollTo(0,0)}else if(a==='panel'){const y=A.hasAttribute('data-dar');elle=!y&&T.liste().length>0;panelAc(y);if(y&&T.liste().length)gorunur()}else if(a==='orn-'||a==='orn+'){ornek+=a==='orn+'?1:-1;T.ciz(yp);ornekler()}else if(a==='yazdir')yazdir();else if(a==='kaydet'){if(await bosalt())bildir(`“${t.ad}” kaydedildi.`)}
    else if(a==='kopya'){await bosalt();const ad=await adSor(`${t.ad} kopyası`,'Oluştur');if(!ad)return;const y={...kopyasi(t),ad};try{await yaz(y)}catch(h){return hataBildir(h)}dp.liste.unshift(y);sec(y.id);bildir('Kopyası oluşturuldu; şimdi onu düzenliyorsunuz.')}
    else if(a==='ad'){const y=await adSor(t.ad);if(y){t.ad=y;kaydet();sec(t.id)}}
    else if(a==='tsil'){const x=t;if(!await sor(`“${t.ad}” şablonu silinsin mi?`,'Bütün cihazlarınızdan silinir.','Sil',{}))return;clearTimeout(zaman);kirli=null;try{await sil(x)}catch(h){return hataBildir(h)}bildir('Şablon silindi.');kapat?.()}};
  $('[data-tasarim]',k).onchange=e=>sec(e.target.value);$('[data-alan]',k).onchange=e=>{const v=e.target.value;e.target.value='';if(v)ekle('metin',v)};
  /* Parmakla: tek parmak öğeyi ya da yakınlaşmış tuvali kaydırır, iki parmak yakınlaştırır ve kaydırır */
  /* parmaklar pencereden izlenir: öğe sürüklenirken yeniden çizildiği için dokunma olayı öğeyle birlikte kaybolurdu */
  let iki=null,onceki=[];const parmak=new Map(),orta=()=>{const [a,b]=[...parmak.values()];return{x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)||1}};
  const oynat=e=>{if(!parmak.has(e.pointerId))return;parmak.set(e.pointerId,{x:e.clientX,y:e.clientY});if(iki&&parmak.size===2){const o=orta();yakinlas(iki.z*o.d/iki.d,o.x,o.y,iki.tut)}};
  const birak=e=>{parmak.delete(e.pointerId);if(!parmak.size)setTimeout(()=>{if(!parmak.size)iki=null});if(!e.isPrimary)return;basili=false;panelUygula()};
  S.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'){if(e.isPrimary)parmak.clear();parmak.set(e.pointerId,{x:e.clientX,y:e.clientY});if(parmak.size===2){T.sec(yp,onceki);const o=orta();iki={d:o.d,z:yerles.z,tut:oranla(o.x,o.y)}}}if(!e.isPrimary)return;onceki=[...T.secili];basili=true;if(e.pointerType==='touch'&&kapat)global.KorukPlatformAdapter?.setPullToRefreshEnabled?.(false)?.catch?.(()=>{})},true);
  S.addEventListener('pointerdown',e=>{if(e.target!==S)return;const v=e.pointerType==='touch'&&e.isPrimary?kaydir(e):null;let o=false;if(!v){T.sec(yp,[]);return}
    const m=x=>{if(x.pointerId!==e.pointerId||iki)return;if(o||Math.hypot(x.clientX-e.clientX,x.clientY-e.clientY)>8){o=true;v(x)}},u=x=>{if(x.pointerId!==e.pointerId)return;global.removeEventListener('pointermove',m);global.removeEventListener('pointerup',u);global.removeEventListener('pointercancel',u);if(!o&&!iki)T.sec(yp,[])};global.addEventListener('pointermove',m);global.addEventListener('pointerup',u);global.addEventListener('pointercancel',u)});
  global.addEventListener('pointermove',oynat);global.addEventListener('pointerup',birak);global.addEventListener('pointercancel',birak);
  S.addEventListener('wheel',e=>{if(e.ctrlKey){e.preventDefault();yakinlas(yerles.z*(e.deltaY<0?1.12:1/1.12),e.clientX,e.clientY)}},{passive:false});
  const tus=e=>{if($('dialog[open],#kaReportPreview')||T.yazi||e.target.closest?.('input,textarea,select'))return;const c=e.ctrlKey||e.metaKey,a=e.key.toLowerCase();if(c&&a==='z'){e.preventDefault();e.shiftKey?g.ileri():g.geri()}else if(c&&a==='y'){e.preventDefault();g.ileri()}else if(c&&a==='a'){e.preventDefault();T.sec(yp,yp.nesneler.filter(n=>!n.kilit).map(n=>n.id))}else if(T.tus(e))e.preventDefault()};
  document.addEventListener('keydown',tus);let olcu='';const ro=new ResizeObserver(()=>{/* telefonda panelin açılıp kapanması yakınlığı değiştirmez, yalnız ekran değişince yeniden sığdırılır */const o=dar()?A.clientWidth+'x'+A.clientHeight:S.clientWidth+'x'+S.clientHeight;if(o===olcu)return;olcu=o;if(!k0&&yasiyor)yerles()});sec(acik);if(!t.nesneler.length&&dar())panelAc(true);ro.observe(S);document.fonts?.load?.('800 20px Inter').then(()=>yasiyor&&T.ciz(yp));
  return()=>{yasiyor=false;ro.disconnect();global.removeEventListener('pointermove',oynat);global.removeEventListener('pointerup',birak);global.removeEventListener('pointercancel',birak);document.removeEventListener('keydown',tus);document.removeEventListener('visibilitychange',gizlendi);bosalt()};
}

let kapan=null,sira=0;
const close=()=>{sira++;try{kapan?.()}catch(e){console.error(e)}kapan=null};
/* Önce galeri açılır; şablona dokununca düzenleyici gelir, kapatınca galeriye dönülür. */
async function open(el,{ac=''}={}){
  close();const n=sira;if(!el.firstElementChild)el.innerHTML='<p class="ka-muted">Şablonlar açılıyor…</p>';
  await hazirla();if(n!==sira||!el.isConnected)return;
  if(ac)return duzenle(el,ac);
  el.replaceChildren();kapan=galeri(el,id=>duzenle(el,id));
}
/* Telefonda tam ekran açılır. role="dialog" + data-close: Android geri tuşu kabuk tarafından bu düğmeye çevrilir */
function duzenle(el,id){
  close();el.replaceChildren();const kapat=()=>open(el);
  if(!global.matchMedia('(max-width:899px)').matches){kapan=sirtlikTasarimi(el,kapat,id);return}
  const p=document.createElement('div');p.className='ka-tv-tam';p.setAttribute('role','dialog');p.setAttribute('aria-modal','true');p.setAttribute('aria-label','Serbest şablon');document.body.append(p);
  let bitir;try{bitir=sirtlikTasarimi(p,kapat,id)}catch(e){p.remove();throw e}
  kapan=()=>{try{bitir()}finally{p.remove();global.KorukPlatformAdapter?.setPullToRefreshEnabled?.(true)?.catch?.(()=>{})}};
}
global.FolderSpineTasarim={open,close,sablondan:sablondanTasarim,async ekle(t){await hazirla();await yaz(t);return t.id},kayittan,liste};
})(window);
