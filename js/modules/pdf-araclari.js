/* Koruk Asistan — PDF Araçları
 * Görüntüle ve düzenle (yazı değiştir / ekle, imza, çizim, vurgulama, kapatma, sayfa işlemleri), birleştir, böl.
 * Her şey cihazda yapılır; dosya hiçbir yere gönderilmez ve internet gerekmez (kütüphaneler: assets/vendor/pdf).
 * Yerleştirme: yerlesim-motoru.js · Kaydetme, paylaşma, arşiv ve yazdırma penceresi: report-engine.js.
 * Görünüm merkezi CSS'tedir: css/design-system-base.css → ".ka-tv-" kuralları.
 */
(function(global){
'use strict';
if(global.PdfAraclari)return;
const document=global.document,Y=global.YerlesimMotoru,RE=()=>global.ReportEngine;
const {$,$$,esc,kimlik,yuv,sadeYaz,gecikmeli,svg,bildir,hataBildir,sor,dosyaSec,resimAl,nesneYap,metinBicim,VARSAYILAN,Tuval,Gecmis,ozellikPaneli}=Y;
const KOK='assets/vendor/pdf/',PDF_KABUL='application/pdf,.pdf',mutlak=y=>new URL(y,global.location.href).href;

/* ───────── kütüphaneler ve yazı tipleri ───────── */
async function yukle(yol,hazir){if(hazir())return;await global.AppLoader.loadScript(KOK+yol);if(!hazir())throw new Error('PDF bileşeni yüklenemedi. Sayfayı yenileyip yeniden deneyin.')}
async function pdfjs(){await yukle('pdf.min.js',()=>!!global.pdfjsLib?.getDocument);const m=global.pdfjsLib,w=mutlak(KOK+'pdf.worker.min.js');if(m.GlobalWorkerOptions.workerSrc!==w)m.GlobalWorkerOptions.workerSrc=w;return m}
const pdflib=async()=>{await yukle('pdf-lib.min.js',()=>!!global.PDFLib?.PDFDocument);return global.PDFLib};
/* Kaydedilen dosyaya gömülebilen tipler; ekranda da aynı dosyalar kullanılır ki satırlar birebir tutsun */
const TIP={'Arial':'Sans','Times New Roman':'Serif','Courier New':'Mono'},PDF_FONT=Object.keys(TIP),tipDosya=n=>`${TIP[n.font]||'Sans'}-${n.kalin?(n.italik?'BoldItalic':'Bold'):n.italik?'Italic':'Regular'}`;
const tipVeri=new Map(),tipOku=f=>{if(!tipVeri.has(f))tipVeri.set(f,fetch(KOK+'fonts/'+f+'.ttf').then(r=>{if(!r.ok)throw new Error('Yazı tipi okunamadı.');return r.arrayBuffer()}).catch(e=>{tipVeri.delete(f);throw e}));return tipVeri.get(f)};
let tipSoz=null;
function tipleriYukle(){return tipSoz||(tipSoz=Promise.all(Object.entries(TIP).flatMap(([ad,t])=>[['Regular','400','normal'],['Bold','700','normal'],['Italic','400','italic'],['BoldItalic','700','italic']].map(async([s,w,i])=>{const f=new FontFace('KA '+ad,(await tipOku(t+'-'+s)).slice(0),{weight:w,style:i});await f.load();document.fonts.add(f)}))).then(()=>{for(const a of PDF_FONT)Y.tipler[a]='KA '+a}).catch(e=>{tipSoz=null;throw e}))}

const pdfMi=f=>/pdf$/i.test(f.type)||/\.pdf$/i.test(f.name||'');
async function pdfOku(kaynak,parola){
  const m=await pdfjs(),veri=kaynak instanceof Uint8Array?kaynak:new Uint8Array(await kaynak.arrayBuffer()),ad=kaynak.name||'PDF';
  try{const d=await m.getDocument({data:veri.slice(),password:parola,standardFontDataUrl:mutlak(KOK+'standard_fonts/'),isEvalSupported:false}).promise;d.sifreli=!!parola;return{d,veri}}
  catch(e){if(e.name==='PasswordException'){const y=await sor(parola?'Parola yanlış':'Bu PDF parolalı',`“${ad}” dosyasını açmak için parolayı yazın.`,'Aç',{alan:'',gizli:true});if(y)return pdfOku(kaynak,y);throw new Error(`“${ad}” açılmadı: parola gerekiyor.`)}
    throw new Error(`“${ad}” açılamadı: dosya PDF değil ya da bozuk.`)}
}
async function pdfKucuk(d,i,en=240){
  const s=await d.getPage(i+1),v0=s.getViewport({scale:1}),v=s.getViewport({scale:en/Math.max(v0.width,v0.height)}),c=document.createElement('canvas');
  c.width=Math.max(1,v.width);c.height=Math.max(1,v.height);await s.render({canvasContext:c.getContext('2d'),viewport:v}).promise;return c.toDataURL('image/jpeg',.82);
}

/* ───────── üretim: sayfalar + eklenen nesneler → PDF ─────────
   sayfalar: {veri|null,sayfa,don,en,boy,jpeg?,matris?,nesneler?}. veri ve jpeg yoksa boş sayfa. */
async function kaynakAc(PDFDocument,veri){try{return await PDFDocument.load(veri,{updateMetadata:false})}catch(e){throw new Error(/encrypt/i.test(e.message)?'PDF korumalı olduğu için işlenemiyor.':'PDF dosyası bozuk olduğu için işlenemiyor.')}}
async function pdfUret(sayfalar){
  const P=await pdflib(),{PDFDocument,degrees}=P,veriler=[...new Set(sayfalar.filter(s=>s.veri).map(s=>s.veri))];let c,sayfa;
  const tek=veriler.length===1&&sayfalar.every((s,i)=>s.veri&&s.sayfa===i)?await kaynakAc(PDFDocument,veriler[0]):null;
  if(tek&&tek.getPageCount()===sayfalar.length){c=tek;sayfa=tek.getPages()}   /* sayfa düzeni değişmediyse belgenin kendisi güncellenir: yer imleri ve form alanları korunur */
  else{
    c=await PDFDocument.create();const kop=new Map();
    for(const v of veriler){const k=tek||await kaynakAc(PDFDocument,v),ix=sayfalar.map((s,i)=>s.veri===v?[s.sayfa,i]:null).filter(Boolean),p=await c.copyPages(k,ix.map(x=>x[0]));ix.forEach((x,i)=>kop.set(x[1],p[i]))}
    sayfa=[];for(const [i,s] of sayfalar.entries()){if(s.veri){c.addPage(kop.get(i));sayfa.push(kop.get(i));continue}const p=c.addPage([s.en,s.boy]);if(s.jpeg)p.drawImage(await c.embedJpg(s.jpeg),{x:0,y:0,width:s.en,height:s.boy});sayfa.push(p)}
  }
  const tipler=new Map(),resimler=new Map();
  const tip=async n=>{const f=tipDosya(n);if(!tipler.has(f)){await yukle('fontkit.umd.min.js',()=>!!global.fontkit);c.registerFontkit(global.fontkit);const v=await tipOku(f),font=await c.embedFont(v.slice(0)),fk=global.fontkit.create(new Uint8Array(v.slice(0)));tipler.set(f,{font,a:fk.ascent/fk.unitsPerEm,d:-fk.descent/fk.unitsPerEm})}return tipler.get(f)};
  const resim=async k=>{if(!resimler.has(k))resimler.set(k,await(/^data:image\/jpe?g/.test(k)?c.embedJpg(k):c.embedPng(k)));return resimler.get(k)};
  for(const [i,s] of sayfalar.entries()){
    const p=sayfa[i];
    if(s.nesneler?.length){p.pushOperators(P.pushGraphicsState(),P.concatTransformationMatrix(...(s.matris||[1,0,0,1,0,0])));for(const n of s.nesneler)if(!n.gizli)await nesneCiz(P,p,n,s.boy,tip,resim);p.pushOperators(P.popGraphicsState())}
    if(s.don)p.setRotation(degrees(((p.getRotation().angle+s.don)%360+360)%360));
  }
  return new Blob([await c.save()],{type:'application/pdf'});
}
const renk=(P,h)=>{const m=/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(h||'');return m?P.rgb(...m.slice(1).map(x=>parseInt(x,16)/255)):undefined};
/* Nesne kendi kutusunun sol üstünü başlangıç alan, y'si aşağı bakan ölçülerle çizilir; Y(…) PDF'in yukarı bakan eksenine çevirir */
async function nesneCiz(P,p,n,boy,tip,resim){
  const cx=n.x+n.w/2,cy=boy-n.y-n.h/2,a=-(n.don||0)*Math.PI/180,co=Math.cos(a),si=Math.sin(a),X=x=>x-n.w/2,Yy=y=>n.h/2-y,op=n.opak??1;
  p.pushOperators(P.pushGraphicsState(),P.concatTransformationMatrix(co,si,-si,co,cx,cy));
  const k=n.cizgi?n.kalinlik||0:0,cz=renk(P,n.cizgi),dl=renk(P,n.dolgu),uc=P.LineCapStyle.Round;
  if(n.tur==='vurgu'||n.tur==='kapat')p.drawRectangle({x:X(0),y:Yy(n.h),width:n.w,height:n.h,color:dl,opacity:op,...(n.tur==='vurgu'?{blendMode:P.BlendMode.Multiply}:{})});
  else if(n.tur==='dortgen'){const i=k/2,w=Math.max(0,n.w-k),h=Math.max(0,n.h-k),r=Math.min(n.kose||0,w/2,h/2);p.drawSvgPath(`M${r} 0H${w-r}A${r} ${r} 0 0 1 ${w} ${r}V${h-r}A${r} ${r} 0 0 1 ${w-r} ${h}H${r}A${r} ${r} 0 0 1 0 ${h-r}V${r}A${r} ${r} 0 0 1 ${r} 0Z`.replace(/A0 0 0 0 1 [\d.]+ [\d.]+/g,''),{x:X(i),y:Yy(i),color:dl,borderColor:k?cz:undefined,borderWidth:k,opacity:dl?op:0,borderOpacity:op})}
  else if(n.tur==='elips')p.drawEllipse({x:0,y:0,xScale:Math.max(0,n.w/2-k/2),yScale:Math.max(0,n.h/2-k/2),color:dl,borderColor:k?cz:undefined,borderWidth:k,opacity:dl?op:0,borderOpacity:op});
  else if(n.tur==='cizgi'){const [x1,y1,x2,y2]=n.ters?[0,n.h,n.w,0]:[0,0,n.w,n.h],g=(b,s)=>p.drawLine({start:{x:X(b[0]),y:Yy(b[1])},end:{x:X(s[0]),y:Yy(s[1])},thickness:k,color:cz,opacity:op,lineCap:uc});g([x1,y1],[x2,y2]);
    if(n.uc){const [bx,by,tx,ty]=n.uc==='bas'?[x2,y2,x1,y1]:[x1,y1,x2,y2],q=Math.atan2(ty-by,tx-bx),u=6+k*3;for(const z of[2.65,-2.65])g([tx,ty],[tx+Math.cos(q+z)*u,ty+Math.sin(q+z)*u])}}
  else if(n.tur==='kalem')p.drawSvgPath(n.yollar.map(q=>'M'+q.map(([x,y])=>`${yuv(x*n.w)} ${yuv(y*n.h)}`).join('L')).join(''),{x:X(0),y:Yy(0),borderColor:cz,borderWidth:k,borderOpacity:op,borderLineCap:uc});
  else if(n.tur==='resim'){const r=await resim(n.kaynak),o=n.sigma==='fill'?null:Math.min(n.w/r.width,n.h/r.height),w=o?r.width*o:n.w,h=o?r.height*o:n.h;p.drawImage(r,{x:-w/2,y:-h/2,width:w,height:h,opacity:op})}
  else if(n.tur==='metin'){
    const {font,a:ust,d:alt}=await tip(n),b=n.boyut,sa=(n.aralik||1.2)*b,en=t=>font.widthOfTextAtSize(t,b);let l=[];
    if(n.arka)p.drawRectangle({x:X(0),y:Yy(n.h),width:n.w,height:n.h,color:renk(P,n.arka),opacity:op});
    for(const q of String(n.buyuk?Y.buyuk(n.metin):n.metin).normalize('NFC').replace(/\t/g,'    ').split('\n')){if(!n.sabit){l.push(q);continue}let c='';for(const s of q.split(/(?<=\s)/)){if(c&&en((c+s).trimEnd())>n.w+.5){l.push(c.trimEnd());c=s}else c+=s}l.push(c.trimEnd())}
    const y0=n.sabit&&n.dikey!=='ust'?(n.h-l.length*sa)/(n.dikey==='alt'?1:2):0;
    l.forEach((q,i)=>{if(!q)return;const w=en(q),x=n.hiza==='center'?(n.w-w)/2:n.hiza==='right'?n.w-w:0,y=y0+i*sa+(sa-(ust+alt)*b)/2+ust*b;p.drawText(q,{x:X(x),y:Yy(y),size:b,font,color:renk(P,n.renk),opacity:op});if(n.alti)p.drawLine({start:{x:X(x),y:Yy(y+b*.12)},end:{x:X(x+w),y:Yy(y+b*.12)},thickness:b*.06,color:renk(P,n.renk),opacity:op})});
  }
  p.pushOperators(P.popGraphicsState());
}

/* ───────── yazdırma ve önizleme ───────── */
async function pdfYazdir(blob,ad,b){
  const y=b?.textContent;if(b)b.disabled=true;const {d}=await pdfOku(new Uint8Array(await blob.arrayBuffer())),r=[];
  try{for(let i=0;i<d.numPages;i++){if(b)b.textContent=`${i+1} / ${d.numPages}`;const p=await d.getPage(i+1),v0=p.getViewport({scale:1}),v=p.getViewport({scale:Math.min(200/72,2400/Math.max(v0.width,v0.height)),rotation:p.rotate+(v0.width>v0.height?90:0)}),c=document.createElement('canvas');c.width=v.width;c.height=v.height;await p.render({canvasContext:c.getContext('2d'),viewport:v,intent:'print'}).promise;r.push(c.toDataURL('image/jpeg',.88));p.cleanup()}}
  finally{d.destroy();if(b){b.disabled=false;b.textContent=y}}
  /* Sayfalar kâğıda kenar boşluğuyla sığdırılır: üstte ve altta en az 6 mm */
  RE().previewHtml(`<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>${esc(ad)}</title><style>@page{size:A4 portrait;margin:0}body{margin:0}div{width:210mm;height:296.8mm;padding:6mm;box-sizing:border-box;display:grid;place-items:center;break-after:page;overflow:hidden}div:last-child{break-after:auto}img{width:198mm;height:284mm;object-fit:contain}</style></head><body>${r.map(x=>`<div><img src="${x}" alt=""></div>`).join('')}</body></html>`,{title:ad.replace(/\.pdf$/i,''),fileName:ad.replace(/\.pdf$/i,''),yon:'dikey'});
}
/* Sonuç, uygulamanın PDF önizleme penceresinde gösterilir; oradan kaydedilir, paylaşılır, yazdırılır ya da arşive eklenir */
async function pdfOnizle(blob,ad,kaydedildi){
  const {d}=await pdfOku(new Uint8Array(await blob.arrayBuffer())),ov=RE().previewPdfBlob(blob,{title:'Önizleme',fileName:ad}),g=$('.dv3pdfbody',ov),l=await pdfSayfalari(d);
  g.innerHTML='<div class="ka-tv-pkay ka-tv-tam"></div>';const kap=g.firstElementChild,G=PdfGoruntu(kap,{degisti:()=>{const n=$('.dv3title small',ov);if(n)n.textContent=`${ad} · Sayfa ${G.simdi+1} / ${l.length}`}});G.ver(l);G.olcek('en');
  const dg=(a,f)=>{const b=document.createElement('button');b.type='button';b.className='dv3btn';b.textContent=a;b.onclick=()=>f(b).catch(hataBildir);$('[data-pdf-save]',ov).before(b)};
  dg('🖨 Yazdır',b=>pdfYazdir(blob,ad,b));if(global.DokumanlarService?.dokumanEkle)dg('🗄 Arşive ekle',async b=>{b.disabled=true;try{await RE().archivePdf(blob,{title:ad.replace(/\.pdf$/i,'')});bildir('PDF doküman arşivine eklendi.');b.textContent='✓ Arşivde'}catch(e){b.disabled=false;throw e}});
  for(const s of['save','share'])$(`[data-pdf-${s}]`,ov).addEventListener('click',()=>kaydedildi?.());
  const mo=new MutationObserver(()=>{if(!ov.isConnected){mo.disconnect();G.kapat();d.destroy()}});mo.observe(document.body,{childList:true});
}
const birakHtml=(b,a,d='Dosya seç')=>`<div class="ka-tv-birak"><b>${b}</b><span>${a}</span><button type="button" class="ka-btn" data-sec>${d}</button></div>`;
function birakAlani(el,f){const v=e=>e.dataTransfer?.types?.includes('Files');el.addEventListener('dragover',e=>{if(v(e)){e.preventDefault();el.classList.add('ka-tv-uzerinde')}});el.addEventListener('dragleave',e=>{if(!el.contains(e.relatedTarget))el.classList.remove('ka-tv-uzerinde')});el.addEventListener('drop',e=>{if(!v(e))return;e.preventDefault();el.classList.remove('ka-tv-uzerinde');const l=[...e.dataTransfer.files].filter(pdfMi);l.length?f(l):bildir('PDF dosyası bırakın.',{tur:'hata'})})}
const mesgul=(k,m)=>{const d=document.createElement('div');d.className='ka-tv-mesgul';d.textContent=m;k.append(d);return()=>d.remove()};

/* ───────── sayfa listesi görüntüleyicisi ───────── */
/* Ortalanmış sayfa listesi: yalnız ekrana yaklaşan sayfalar çizilir, uzaklaşanlar bellekten atılır.
   sayfa: {id,d(belge)|null,i,don,en,boy} — en/boy belgenin kendi yönündeki ölçü (punto) */
const donMat=(don,en,boy,k)=>{don=((don%360)+360)%360;return don===90?[0,k,-k,0,boy*k,0]:don===180?[-k,0,0,-k,en*k,boy*k]:don===270?[0,-k,k,0,0,en*k]:[k,0,0,k,0,0]};
function PdfGoruntu(kap,{kur,degisti=()=>{}}={}){
  const G={k:1,kip:'en',sayfalar:[],simdi:0};let goz,yer=new Map();
  const olcu=s=>s.don%180?[s.boy,s.en]:[s.en,s.boy];
  const hesap=()=>{if(!G.sayfalar.length)return;const e=Math.max(...G.sayfalar.map(s=>olcu(s)[0]));if(G.kip==='en')G.k=Math.max(.1,Math.min(2.2,(kap.clientWidth-(kap.clientWidth<600?20:46))/e));else if(G.kip==='sayfa'){const [w,h]=olcu(G.sayfalar[G.simdi]||G.sayfalar[0]);G.k=Math.max(.1,Math.min((kap.clientWidth-46)/w,(kap.clientHeight-38)/h))}};
  const bosalt=y=>{y.is?.cancel();y.is=null;y.cizili=0;$('canvas',y.e)?.remove()};
  async function ciz(y){
    if(y.cizili===G.k||!y.s.d)return;bosalt(y);y.cizili=G.k;const no=y.no=(y.no||0)+1;
    try{const p=await y.s.d.getPage(y.s.i+1);if(no!==y.no||!y.e.isConnected)return;const [w,h]=olcu(y.s);let q=G.k*Math.min(2,devicePixelRatio||1);q=Math.min(q,Math.sqrt(16e6/(w*h)));const v=p.getViewport({scale:q,rotation:p.rotate+y.s.don}),c=document.createElement('canvas');c.width=v.width;c.height=v.height;
      y.is=p.render({canvasContext:c.getContext('2d'),viewport:v});await y.is.promise;if(no!==y.no)return;$('canvas',y.e)?.remove();y.e.prepend(c);
      if(!y.metin&&kur){y.metin=true;const t=document.createElement('div');t.className='textLayer ka-tv-metin';const v0=p.getViewport({scale:1,rotation:0});y.tl=t;y.ham=[v0.width,v0.height,p.rotate];await global.pdfjsLib.renderTextLayer({textContentSource:await p.getTextContent(),container:t,viewport:v0}).promise;t.style.width=v0.width+'px';t.style.height=v0.height+'px';$('canvas',y.e)?.after(t);yerlestir(y)}
    }catch(e){if(e?.name!=='RenderingCancelledException')console.error('sayfa çizilemedi',e.message)}
  }
  function yerlestir(y){const [w,h]=olcu(y.s);y.e.style.width=w*G.k+'px';y.e.style.height=h*G.k+'px';if(y.kat){y.kat.style.width=y.s.en+'px';y.kat.style.height=y.s.boy+'px';y.kat.style.transform=`matrix(${donMat(y.s.don,y.s.en,y.s.boy,G.k)})`}if(y.bul)y.bul.style.transform=y.kat.style.transform;if(y.tl)y.tl.style.transform=`matrix(${donMat(y.ham[2]+y.s.don,y.ham[0],y.ham[1],G.k)})`}
  /* Sayfa kümesi değişince: var olan sayfa kutuları yeniden kullanılır */
  G.ver=l=>{
    G.sayfalar=l;hesap();const eski=yer;yer=new Map();goz?.disconnect();
    goz=new IntersectionObserver(x=>x.forEach(o=>{const y=yer.get(o.target.dataset.id);if(!y)return;y.yakin=o.isIntersecting;o.isIntersecting?ciz(y):bosalt(y)}),{root:kap,rootMargin:'900px 0px'});
    for(const s of l){let y=eski.get(s.id);if(y){eski.delete(s.id);if(y.don!==s.don){bosalt(y);y.don=s.don}y.s=s}else{const e=document.createElement('div');e.className='ka-tv-psf';e.dataset.id=s.id;y={e,s,don:s.don};if(kur){y.kat=document.createElement('div');y.bul=document.createElement('div');y.bul.className='ka-tv-bulk';e.append(y.bul,y.kat)}}yer.set(s.id,y);yerlestir(y)}
    kap.replaceChildren(...l.map(s=>yer.get(s.id).e));for(const y of eski.values()){bosalt(y);y.birak?.()}
    for(const y of yer.values()){if(kur&&!y.kuruldu){y.kuruldu=true;kur(y)}goz.observe(y.e)}G.simdi=Math.min(G.simdi,l.length-1);bak();
  };
  G.olcek=(k,merkez)=>{if(typeof k==='string')G.kip=k;else{G.kip='';G.k=Math.max(.1,Math.min(6,k))}const o=kap.scrollHeight?(kap.scrollTop+(merkez??kap.clientHeight/2))/kap.scrollHeight:0;hesap();for(const y of yer.values())yerlestir(y);kap.scrollTop=o*kap.scrollHeight-(merkez??kap.clientHeight/2);clearTimeout(G.t);G.t=setTimeout(()=>{for(const y of yer.values())if(y.yakin)ciz(y)},120);G.olcekte?.();degisti()};
  G.git=(i,y0)=>{const y=yer.get(G.sayfalar[i]?.id);if(y){kap.scrollTop=y.e.offsetTop-12+(y0||0);G.simdi=i;degisti()}};G.yer=id=>yer.get(id);G.yenile=()=>{for(const y of yer.values())yerlestir(y)};
  const bak=()=>{const o=kap.scrollTop+kap.clientHeight/3;let i=0;G.sayfalar.forEach((s,j)=>{const e=yer.get(s.id)?.e;if(e&&e.offsetTop<=o)i=j});if(i!==G.simdi){G.simdi=i}degisti()};
  kap.addEventListener('scroll',gecikmeli(bak,40));kap.addEventListener('wheel',e=>{if(!e.ctrlKey)return;e.preventDefault();G.olcek(G.k*(e.deltaY<0?1.12:1/1.12),e.clientY-kap.getBoundingClientRect().top)},{passive:false});
  const ro=new ResizeObserver(gecikmeli(()=>{if(G.kip&&kap.isConnected){const k=G.k;hesap();if(Math.abs(k-G.k)>.002)G.olcek(G.kip)}},80));ro.observe(kap);
  /* İki parmak: yakınlaştır ve kaydır (tek parmak seçili araca aittir) */
  let tut=null;const orta=t=>({x:(t[0].clientX+t[1].clientX)/2,y:(t[0].clientY+t[1].clientY)/2,d:Math.hypot(t[0].clientX-t[1].clientX,t[0].clientY-t[1].clientY)});
  kap.addEventListener('touchstart',x=>{if(x.touches.length===2)tut={...orta(x.touches),k:G.k,sl:kap.scrollLeft,st:kap.scrollTop,ok:G.k}},{passive:true});
  kap.addEventListener('touchmove',x=>{if(!tut||x.touches.length!==2)return;x.preventDefault();const o=orta(x.touches),r=kap.getBoundingClientRect(),k=Math.max(.1,Math.min(6,tut.k*o.d/tut.d));if(Math.abs(k/G.k-1)>.03){G.olcek(k,o.y-r.top);tut.sl=kap.scrollLeft;tut.st=kap.scrollTop;tut.x=o.x;tut.y=o.y}else{kap.scrollLeft=tut.sl-(o.x-tut.x);kap.scrollTop=tut.st-(o.y-tut.y)}},{passive:false});
  kap.addEventListener('touchend',()=>{tut=null});
  G.kapat=()=>{ro.disconnect();goz?.disconnect();yer.forEach(bosalt)};return G;
}
const pdfSayfalari=async d=>{const l=[];for(let i=0;i<d.numPages;i++){const p=await d.getPage(i+1),v=p.getViewport({scale:1});l.push({id:kimlik(),d,i,don:0,en:v.width,boy:v.height})}return l};
const cubukOlcek=`<button class="ka-tv-d ka-tv-ikon" data-g="kucult" title="Uzaklaştır" aria-label="Uzaklaştır">${svg('eksi',17)}</button><select data-olc aria-label="Yakınlık" style="width:158px;min-height:32px"><option value="en">Genişliğe sığdır</option><option value="sayfa">Sayfayı sığdır</option>${[50,75,100,125,150,200,300].map(x=>`<option value="${x/100}">%${x}</option>`).join('')}<option value="?" hidden></option></select><button class="ka-tv-d ka-tv-ikon" data-g="buyut" title="Yakınlaştır" aria-label="Yakınlaştır">${svg('arti',17)}</button>`;
function olcekBagla(k,G){$('[data-g=kucult]',k).onclick=()=>G.olcek(G.k/1.2);$('[data-g=buyut]',k).onclick=()=>G.olcek(G.k*1.2);$('[data-olc]',k).onchange=e=>G.olcek(isNaN(e.target.value)?e.target.value:Number(e.target.value))}
function olcekYaz(k,G){const s=$('[data-olc]',k);if(!s)return;const d=G.kip||String(yuv(G.k));s.value=d;if(s.value!==d){const o=s.lastElementChild;o.value='?';o.textContent='%'+Math.round(G.k*100);s.value='?'}}

/* ───────── görüntüle ve düzenle ───────── */
/* Açık belge sayfa değişince kaybolmasın diye durumu burada tutulur. */
let PD=null;
function pdfDuzenleSayfasi(k){
  const ACIKLAMA={sec:'Seç ve yazı kopyala',degistir:'Yazıyı değiştir: sayfadaki yazıya tıklayın',metin:'Yazı ekle',kalem:'Kalem',vurgu:'Fosforlu kalem',cizgi:'Çizgi',ok:'Ok',dortgen:'Dikdörtgen',elips:'Elips',onay:'Onay işareti',resim:'Resim, imza ya da mühür ekle',kapat:'Kapat: yazıyı beyaz ya da siyahla ört'};
  const ikn={sec:'imlec',degistir:'degis',metin:'yazi',kalem:'kalem',vurgu:'vurgu',cizgi:'cizgi',ok:'ok2',dortgen:'kutu',elips:'elips',onay:'onay',resim:'resim',kapat:'kapat2'};
  k.innerHTML=`<div data-bos>${birakHtml('PDF seçin','Okuyun, üzerine yazın, imza ekleyin, sayfalarını düzenleyin.','PDF aç')}</div><div class="ka-tv-pdfe" data-dolu hidden><div class="ka-tv-cubuk"><button class="ka-tv-d ka-tv-ince" data-is="ac">Aç</button><span class="ka-tv-ayr"></span>${Object.keys(ikn).map(a=>`<button class="ka-tv-d ka-tv-ikon" data-arac="${a}" title="${ACIKLAMA[a]}" aria-label="${ACIKLAMA[a]}">${svg(ikn[a],19)}</button>`).join('')}<span class="ka-tv-ayr"></span><button class="ka-tv-d ka-tv-ikon" data-is="geri" title="Geri al (Ctrl+Z)" aria-label="Geri al">${svg('geri',18)}</button><button class="ka-tv-d ka-tv-ikon" data-is="ileri" title="Yinele (Ctrl+Y)" aria-label="Yinele">${svg('ileri',18)}</button><span class="ka-tv-ayr"></span>${cubukOlcek}<span class="ka-tv-ayr"></span><button class="ka-tv-d ka-tv-ikon" data-is="don" title="Sayfayı sağa çevir" aria-label="Sayfayı sağa çevir">${svg('sag',18)}</button><button class="ka-tv-d ka-tv-ikon ka-tv-tehlike" data-is="sayfasil" title="Sayfayı sil" aria-label="Sayfayı sil">${svg('sil',18)}</button><select data-ekle aria-label="Sayfa ekle"><option value="">Sayfa ekle</option><option value="bos">Boş sayfa</option><option value="pdf">Başka PDF’ten</option></select><button class="ka-tv-d ka-tv-ikon ka-tv-kucukac" data-is="kucukler" title="Sayfalar" aria-label="Sayfalar">${svg('cift',18)}</button><span class="ka-tv-bosluk"></span><input type="search" data-bul placeholder="Belgede ara" aria-label="Belgede ara"><span class="ka-tv-kucuk ka-tv-soluk ka-tv-sayi" data-bulno></span><button class="ka-tv-d ka-tv-ince" data-is="yazdir">Yazdır</button><button class="ka-tv-d ka-tv-ana ka-tv-ince" data-is="kaydet">Önizle ve kaydet</button></div><div class="ka-tv-kucukl"></div><div class="ka-tv-pkay"></div><div class="ka-tv-ozk" hidden></div></div><div class="ka-tv-satir ka-tv-arali ka-tv-kucuk ka-tv-soluk" data-alt style="margin-top:8px"><span data-bilgi></span><span data-no></span></div>`;
  const D=$('[data-dolu]',k),K=$('.ka-tv-kucukl',k),O=$('.ka-tv-ozk',k),P=$('.ka-tv-pkay',k);let bulunan=[],bulS=-1,yasiyor=true;
  const AYAR={kalem:{},vurgu:{},cizgi:{cizgi:'#c2352f'},dortgen:{dolgu:'',cizgi:'#c2352f'},elips:{},kapat:{},metin:{},onay:{}};
  const T=Tuval({kilavuz:false,secildi:()=>panel(),degisti:e=>{PD.g.kaydet(e);kucukler()},tikla:(a,y,p)=>{
    if(a==='degistir'){yaziDegistir(y,p);return true}
    if(a==='onay'){const n=nesneYap('kalem',{yollar:[[[0,.55],[.36,1],[1,0]]],kalinlik:2.4,w:14,h:13});n.x=yuv(p.x-7);n.y=yuv(p.y-7);y.nesneler.push(n);T.yaprak=y;T.ciz(y);PD.g.kaydet();kucukler();return true}
    if(a==='resim'){resimKoy(y,p);return true}return false}});
  T.bitti=e=>{PD.g.kaydet(e);kucukler()};
  const G=PdfGoruntu(P,{kur:y=>{const v=T.yaprakEkle(y.e,y.kat,{en:y.s.en,boy:y.s.boy,nesneler:y.s.nesneler,s:y.s,dizi:l=>(y.s.nesneler=l)});y.v=v;y.birak=()=>T.yaprakSil(v)},degisti:()=>{if(!yasiyor)return;$('[data-no]',k).textContent=PD?.sayfalar.length?`Sayfa ${G.simdi+1} / ${PD.sayfalar.length}`:'';olcekYaz(D,G);T.cerceve();const e=$('[aria-current=true]',K),y=K.children[G.simdi];if(e!==y){e?.setAttribute('aria-current','false');y?.setAttribute('aria-current','true');y?.scrollIntoView({block:'nearest'})}}});olcekBagla(D,G);
  const goz=new IntersectionObserver(l=>l.forEach(x=>{if(x.isIntersecting)kucukCiz(PD?.sayfalar.find(s=>s.id===x.target.dataset.id))}),{root:K,rootMargin:'300px'});let sira=Promise.resolve();
  function kucukCiz(s){if(!s||s.kr||!s.d)return;s.kr='…';sira=sira.then(()=>pdfKucuk(s.d,s.i,220)).then(r=>{s.kr=r;const e=$(`[data-id="${s.id}"] .ka-tv-yer`,K);if(e)e.outerHTML=kRes(s)}).catch(e=>console.error(e.message))}
  const kRes=s=>{const yan=s.don%180,o=s.en/s.boy,w=yan?Math.min(104,104*o):104;return s.kr&&s.kr!=='…'?`<img class="ka-tv-yerr" src="${s.kr}" alt="" draggable="false" style="width:${w}px;transform:rotate(${s.don}deg)">`:`<div class="ka-tv-yer" style="width:${w}px;aspect-ratio:${o}"></div>`};
  const kucukler=gecikmeli(()=>{if(!PD||!yasiyor)return;$('[data-is=geri]',D).disabled=!PD.g.geriVar;$('[data-is=ileri]',D).disabled=!PD.g.ileriVar;$('[data-bilgi]',k).textContent=PD.ad+(kaydedilmemis()?' (kaydedilmemiş değişiklik var)':'')},30);
  const kListe=()=>{K.innerHTML=PD.sayfalar.map((s,i)=>`<div class="ka-tv-pk" draggable="true" data-id="${s.id}" data-i="${i}" aria-current="${i===G.simdi}">${kRes(s)}${i+1}</div>`).join('');goz.disconnect();$$('.ka-tv-pk',K).forEach(e=>goz.observe(e))};
  function yansit(){G.ver(PD.sayfalar);for(const s of PD.sayfalar){const y=G.yer(s.id);y.v.nesneler=s.nesneler;y.v.s=s;T.ciz(y.v)}kListe();kucukler();bulTemiz()}
  const durum=()=>PD.sayfalar.map(({id,b,i,don,en,boy,nesneler})=>({id,b,i,don,en,boy,nesneler}));
  function gecmisKur(){PD.g=Gecmis(durum,l=>{T.sec(null,[]);const e=new Map(PD.sayfalar.map(s=>[s.id,s]));PD.sayfalar=l.map(s=>({...s,d:s.b==null?null:PD.belgeler[s.b].d,kr:e.get(s.id)?.kr}));yansit();panel()},kucukler)}
  async function belgeSayfalari(dosya){const {d,veri}=await pdfOku(dosya),b=PD.belgeler.push({ad:dosya.name,veri,d})-1;return(await pdfSayfalari(d)).map(s=>({...s,b,nesneler:[]}))}
  async function ac(dosya){
    if(kaydedilmemis()&&!await sor('Değişiklikler kaydedilmedi',`“${PD.ad}” kapatılıp yeni belge açılsın mı?`,'Kaydetmeden aç'))return;
    const eski=PD;PD={ad:dosya.name,belgeler:[],sayfalar:[]};const bk=mesgul(k,'PDF açılıyor…');try{PD.sayfalar=await belgeSayfalari(dosya)}catch(e){PD=eski;return hataBildir(e)}finally{bk()}
    eski?.belgeler.forEach(b=>b.d.loadingTask?.destroy());PD.ilk=PD.kayitli=simdiki();gecmisKur();if(!yasiyor)return;goster();G.simdi=0;P.scrollTop=0;G.olcek('en');if(PD.belgeler[0].d.sifreli)bildir('Parolalı belge yalnızca görüntülenebilir ve yazdırılabilir.');
  }
  function goster(){$('[data-bos]',k).hidden=!!PD;D.hidden=!PD;if(PD){aracSec('sec');yansit();panel()}}
  function aracSec(a){$$('[data-arac]',D).forEach(b=>b.dataset.arac===a?b.setAttribute('data-acik',''):b.removeAttribute('data-acik'));T.aktif=a;T.aracSec(a==='ok'?'cizgi':a,a==='ok'?{...AYAR.cizgi,uc:'son'}:{...AYAR[a]});panel()}
  /* Seçili nesne varsa onun, yoksa seçili aracın ayarları */
  function panel(){
    const s=T.liste();O.hidden=true;if(s.length){O.hidden=false;ozellikPaneli(O,T,{sade:true,olcu:false,fontlar:PDF_FONT});return}
    const a=T.aktif==='ok'?'cizgi':T.aktif,ip={degistir:'Değiştirmek istediğiniz yazıya tıklayın. Eski yazı örtülür, üstüne düzenlenebilir hâli gelir. Araç, düğmesine yeniden basana ya da Esc’e basana kadar açık kalır.',kapat:'Örtmek istediğiniz yerin üstünde sürükleyin. Kaydederken altındaki bilgi tamamen silinebilir.',onay:'İşaret koymak istediğiniz yere tıklayın.',resim:'Resmin geleceği yere tıklayın; dosyayı sonra seçersiniz.',metin:'Yazının başlayacağı yere tıklayın.'}[a];
    if(['sec',undefined].includes(a))return;O.hidden=false;O.onclick=O.oninput=O.onchange=null;const v={...VARSAYILAN[a],...AYAR[a]};
    O.innerHTML=`<div class="ka-tv-yigin ka-tv-sik"><h2>${ACIKLAMA[a].split(':')[0]}</h2>${ip?`<span class="ka-tv-soluk ka-tv-kucuk">${ip}</span>`:''}${a==='metin'?`<label class="ka-tv-alan">Yazı tipi<select data-v="font">${PDF_FONT.map(f=>`<option ${f===v.font?'selected':''}>${f}</option>`).join('')}</select></label><div class="ka-tv-satir ka-tv-esit"><label class="ka-tv-alan">Boy<input type="number" data-v="boyut" value="${v.boyut}" min="4" max="200"></label><label class="ka-tv-alan">Renk<input type="color" data-v="renk" value="${v.renk}"></label></div>`:''}${['kalem','cizgi','dortgen','elips'].includes(a)?`<div class="ka-tv-satir ka-tv-esit"><label class="ka-tv-alan">Kalınlık<input type="number" data-v="kalinlik" value="${v.kalinlik}" min="0.25" max="40" step="0.25"></label><label class="ka-tv-alan">Renk<input type="color" data-v="cizgi" value="${v.cizgi}"></label></div>`:''}${['vurgu','kapat'].includes(a)?`<label class="ka-tv-alan">Renk<input type="color" data-v="dolgu" value="${v.dolgu}"></label>`:''}</div>`;
    O.oninput=e=>{const x=e.target;if(!x.dataset.v)return;AYAR[a][x.dataset.v]=x.type==='number'?Number(x.value)||1:x.value;T.ayar={...AYAR[a],...(T.aktif==='ok'?{uc:'son'}:{})}};
  }
  async function resimKoy(y,p){const [f]=await dosyaSec('image/*');aracSec('sec');if(!f)return;try{const r=await resimAl(f),w=Math.min(170,y.en*.4,r.en*.75),h=w*r.boy/r.en;T.ekle(y,nesneYap('resim',{kaynak:r.kaynak,x:yuv(Math.max(0,p.x-w/2)),y:yuv(Math.max(0,p.y-h/2)),w:yuv(w),h:yuv(h)}))}catch(e){hataBildir(e)}}

  /* ── Sayfadaki yazılar: konumları belgenin görünen yönüne çevrilir ── */
  async function yazilar(s){
    if(s.yz||!s.d)return s.yz||[];const m=global.pdfjsLib,p=await s.d.getPage(s.i+1),v=p.getViewport({scale:1}),c=await p.getTextContent();
    s.yz=c.items.filter(i=>i.str&&i.str.trim()&&i.width).map(i=>{const t=m.Util.transform(v.transform,i.transform),h=Math.hypot(t[2],t[3])||i.height,st=c.styles[i.fontName]||{},a=Math.atan2(t[1],t[0]),as=(st.ascent>0?st.ascent:st.descent?1+st.descent:.8)||.8;let ad='';try{ad=p.commonObjs.get(i.fontName)?.name||''}catch{}
      return{m:i.str,x:t[4]+Math.sin(a)*h*as,y:t[5]-Math.cos(a)*h*as,w:i.width,h,a:a*180/Math.PI,as,aile:st.fontFamily||'',ad}});return s.yz;
  }
  let degisiyor=false;
  async function yaziDegistir(y,p){if(degisiyor)return;degisiyor=true;try{await yaziDegistirIc(y,p)}catch(e){hataBildir(e)}finally{degisiyor=false}}
  async function yaziDegistirIc(y,p){
    /* Yazmayı bitirmek için boş yere tıklanmışsa uyarı gösterilmez; daha önce örtülmüş yazılar yeniden bulunmaz */
    const bitti=T.yaziBitti,ortulu=i=>y.nesneler.some(n=>n.tur==='kapat'&&i.x+i.w/2>n.x&&i.x+i.w/2<n.x+n.w&&i.y+i.h/2>n.y&&i.y+i.h/2<n.y+n.h),l=(await yazilar(y.s)).filter(i=>!ortulu(i)),x=l.find(i=>Math.abs(i.a)<2&&p.x>=i.x-2&&p.x<=i.x+i.w+2&&p.y>=i.y-1&&p.y<=i.y+i.h*1.15);
    if(!x){T.sec(y,[]);if(bitti)return;return bildir((await yazilar(y.s)).length?'Burada düzenlenebilir yazı yok.':'Bu sayfa taranmış resim; yazıları doğrudan değiştirilemez. “Kapat” ile örtüp üstüne yazabilirsiniz.')}
    /* Aynı satırda bitişik parçalar tek yazı sayılır */
    const st=l.filter(i=>Math.abs(i.a)<2&&Math.abs(i.y+i.h*i.as-x.y-x.h*x.as)<x.h*.25&&Math.abs(i.h-x.h)<x.h*.35).sort((a,b)=>a.x-b.x);let a=st.indexOf(x),z=a;while(a>0&&st[a].x-(st[a-1].x+st[a-1].w)<x.h*.9)a--;while(z<st.length-1&&st[z+1].x-(st[z].x+st[z].w)<x.h*.9)z++;
    const g=st.slice(a,z+1);let m='';g.forEach((i,j)=>{if(j&&i.x-(g[j-1].x+g[j-1].w)>x.h*.12&&!/\s$/.test(m)&&!/^\s/.test(i.m))m+=' ';m+=i.m});
    const kx=g[0].x,kw=g.at(-1).x+g.at(-1).w-kx,ky=Math.min(...g.map(i=>i.y)),kh=x.h*1.22,bilgi=x.aile+' '+x.ad,renk=await renkAl(y.s,kx,ky,kw,kh);
    const n=nesneYap('metin',{metin:m,boyut:yuv(x.h,10),font:/times|serif(?!.*sans)|roman|cambria|garamond/i.test(bilgi)&&!/sans/i.test(bilgi)?'Times New Roman':/courier|mono/i.test(bilgi)?'Courier New':'Arial',kalin:/bold|black|heavy/i.test(x.ad),italik:/ital|obli/i.test(x.ad),renk:renk[1],aralik:1.15,dikey:'ust',x:yuv(kx),y:yuv(ky)});T.boyla(n);
    const ort={x:yuv(kx-1),y:yuv(ky-x.h*.06),w:yuv(kw+2),h:yuv(kh)};n.y=yuv(ky+x.h*x.as-x.h*.985);
    y.nesneler.push(nesneYap('kapat',{...ort,dolgu:renk[0],kilit:true,eskiYazi:true}),n);T.ciz(y);PD.g.kaydet();kucukler();T.yazdir(y,n);
  }
  /* Yazının zemin ve mürekkep rengi: zemin kenarlardaki en sık renk, mürekkep zemine en uzak renk */
  async function renkAl(s,x,yy,w,h){try{const p=await s.d.getPage(s.i+1),q=2,v=p.getViewport({scale:q}),c=document.createElement('canvas'),b=document.createElement('canvas');c.width=Math.max(1,Math.ceil((w+4)*q));c.height=Math.max(1,Math.ceil(h*q));b.width=v.width;b.height=v.height;await p.render({canvasContext:b.getContext('2d'),viewport:v}).promise;const t=c.getContext('2d',{willReadFrequently:true});t.drawImage(b,-(x-2)*q,-yy*q);const d=t.getImageData(0,0,c.width,c.height).data,say=new Map();
      for(let i=0;i<d.length;i+=4){const a=(d[i]>>3)<<10|(d[i+1]>>3)<<5|d[i+2]>>3;const z=say.get(a);z?z[0]++:say.set(a,[1,d[i],d[i+1],d[i+2]])}const hx=z=>'#'+z.slice(1).map(u=>u.toString(16).padStart(2,'0')).join(''),l=[...say.values()].sort((a,b)=>b[0]-a[0]),z=l[0];let en=null,u=0;for(const a of l){const f=Math.abs(a[1]-z[1])+Math.abs(a[2]-z[2])+Math.abs(a[3]-z[3]);if(f>u){u=f;en=a}}return[hx(z),en&&u>60?hx(en):'#000000']}catch{return['#ffffff','#000000']}}

  /* ── Belgede ara ── */
  const bulTemiz=()=>{bulunan=[];bulS=-1;$$('.ka-tv-bulk',P).forEach(x=>x.innerHTML='');$('[data-bulno]',k).textContent=''};
  const bulGit=i=>{if(!bulunan.length)return;bulS=(i+bulunan.length)%bulunan.length;$$('.ka-tv-bulk i.ka-tv-simdi',P).forEach(x=>x.classList.remove('ka-tv-simdi'));const b=bulunan[bulS],j=PD.sayfalar.indexOf(b.s);$(`.ka-tv-bulk [data-b="${bulS}"]`,P)?.classList.add('ka-tv-simdi');const [,u,,v,,f]=donMat(b.s.don,b.s.en,b.s.boy,G.k);G.git(j,Math.max(0,b.x*u+b.y*v+f-P.clientHeight/3));$('[data-bulno]',k).textContent=`${bulS+1} / ${bulunan.length}`};
  async function belgedeAra(q){bulTemiz();q=sadeYaz(q.trim());if(!q)return;const bl=PD,l=[];for(const s of PD.sayfalar)for(const i of await yazilar(s)){const m=sadeYaz(i.m);for(let a=m.indexOf(q);a>=0;a=m.indexOf(q,a+q.length))l.push({s,x:i.x+i.w*a/m.length,y:i.y,w:i.w*q.length/m.length,h:i.h*1.15,a:i.a})}
    if(bl!==PD||!yasiyor)return;bulunan=l;l.forEach((b,i)=>{const e=G.yer(b.s.id)?.bul;if(e)e.insertAdjacentHTML('beforeend',`<i data-b="${i}" style="left:${b.x}px;top:${b.y}px;width:${b.w}px;height:${b.h}px;transform:rotate(${b.a}deg);transform-origin:0 0"></i>`)});if(l.length)bulGit(Math.max(0,l.findIndex(b=>PD.sayfalar.indexOf(b.s)>=G.simdi)));else $('[data-bulno]',k).textContent='Bulunamadı'}

  /* ── Kaydetme ── */
  const simdiki=()=>JSON.stringify(durum()),degisik=()=>simdiki()!==PD.ilk,kaydedilmemis=()=>!!PD&&simdiki()!==PD.kayitli;
  /* Kaydedilecek sayfaların üretim listesi; sil: kapatılan yerlerin altındaki bilgi sayfayı resme çevirerek yok edilir */
  async function hazirla(sil,durumYaz){
    const l=[];for(const [i,s] of PD.sayfalar.entries()){
      const o={veri:s.b==null?null:PD.belgeler[s.b].veri,sayfa:s.i,don:s.don,en:s.en,boy:s.boy,nesneler:s.nesneler};
      if(s.nesneler.length&&s.d){
        const kp=s.nesneler.filter(n=>n.tur==='kapat'&&!n.eskiYazi),p=await s.d.getPage(s.i+1);
        if(sil&&kp.length){durumYaz(`Sayfa ${i+1}…`);const q=Math.min(200/72,5000/Math.max(s.en,s.boy)),v=p.getViewport({scale:q}),c=document.createElement('canvas');c.width=v.width;c.height=v.height;const t=c.getContext('2d');await p.render({canvasContext:t,viewport:v,intent:'print'}).promise;
          for(const n of kp){t.save();t.scale(q,q);t.translate(n.x+n.w/2,n.y+n.h/2);t.rotate((n.don||0)*Math.PI/180);t.fillStyle=n.dolgu;t.fillRect(-n.w/2,-n.h/2,n.w,n.h);t.restore()}
          o.jpeg=new Uint8Array(await(await new Promise(r=>c.toBlob(r,'image/jpeg',.9))).arrayBuffer());o.veri=null}
        else{const v=p.getViewport({scale:1}),a=v.convertToPdfPoint(0,s.boy),x=v.convertToPdfPoint(1,s.boy),y=v.convertToPdfPoint(0,s.boy-1);o.matris=[x[0]-a[0],x[1]-a[1],y[0]-a[0],y[1]-a[1],a[0],a[1]]}
      }
      l.push(o)}
    return l;
  }
  async function cikar(b){
    if(PD.belgeler.some(x=>x.d.sifreli)){bildir('Parolalı belge düzenlenip kaydedilemez.',{tur:'hata'});return null}
    let sil=false;if(PD.sayfalar.some(s=>s.nesneler.some(n=>n.tur==='kapat'&&!n.eskiYazi))){sil=await sor('Kapatılan bilgiler silinsin mi?','“Sil” derseniz kapatılan yerlerin altındaki bilgi dosyadan tamamen çıkar; o sayfalar resme dönüşür ve yazıları seçilemez. “Yalnız ört” derseniz alttaki yazı başka programlarla okunabilir.','Sil (güvenli)',{hayir:'Yalnız ört'});if(sil===null)return null}
    const y=b.textContent;b.disabled=true;try{b.textContent='Hazırlanıyor…';return await pdfUret(await hazirla(sil,m=>b.textContent=m))}finally{b.disabled=false;b.textContent=y}
  }
  const cikisAdi=()=>PD.ad.replace(/\.pdf$/i,'')+(degisik()?' (düzenlenmiş)':'')+'.pdf';
  async function komut(a,b){
    if(a==='ac'){const [f]=await dosyaSec(PDF_KABUL);if(f)ac(f)}else if(a==='geri')PD.g.geri();else if(a==='ileri')PD.g.ileri();
    else if(a==='kucukler')D.classList.toggle('ka-tv-kucukgoster');
    else if(a==='don'){const s=PD.sayfalar[G.simdi];s.don=(s.don+90)%360;yansit();PD.g.kaydet()}
    else if(a==='sayfasil'){if(PD.sayfalar.length<2)return bildir('Belgede en az bir sayfa kalmalı.',{tur:'hata'});T.sec(null,[]);const i=G.simdi;PD.sayfalar=PD.sayfalar.filter((_,j)=>j!==i);yansit();PD.g.kaydet();bildir(`${i+1}. sayfa silindi. Geri almak için geri al düğmesini kullanın.`)}
    else if(a==='yazdir'){try{const blob=degisik()?await cikar(b):new Blob([PD.belgeler[0].veri],{type:'application/pdf'});if(blob)await pdfYazdir(blob,cikisAdi(),b)}catch(e){hataBildir(e)}}
    else if(a==='kaydet'){try{const blob=await cikar(b);if(blob)await pdfOnizle(blob,cikisAdi(),()=>{PD.kayitli=simdiki();kucukler()})}catch(e){hataBildir(e)}}
  }
  D.onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.arac){aracSec(b.dataset.arac===T.aktif?'sec':b.dataset.arac);b.blur()}else if(b.dataset.is)komut(b.dataset.is,b)};
  $('[data-sec]',k).onclick=()=>komut('ac');birakAlani(k,l=>ac(l[0]));
  $('[data-ekle]',k).onchange=async e=>{const v=e.target.value,i=G.simdi+1;e.target.value='';let l=[];if(v==='bos'){const s=PD.sayfalar[G.simdi];l=[{id:kimlik(),d:null,b:null,i:0,don:s.don,en:s.en,boy:s.boy,nesneler:[]}]}else{const f=await dosyaSec(PDF_KABUL,true);for(const p of f)try{l.push(...await belgeSayfalari(p))}catch(x){hataBildir(x)}}if(!l.length)return;PD.sayfalar=[...PD.sayfalar.slice(0,i),...l,...PD.sayfalar.slice(i)];yansit();PD.g.kaydet();G.git(i)};
  P.addEventListener('pointerdown',e=>{if(T.arac==='sec'&&!e.target.closest('.ka-tv-nsn,.ka-tv-tsec'))T.sec(T.yaprak,[])});
  K.onclick=e=>{const x=e.target.closest('.ka-tv-pk');if(x)G.git(Number(x.dataset.i))};let su=-1;
  K.ondragstart=e=>{su=Number(e.target.closest('.ka-tv-pk').dataset.i);e.dataTransfer.setData('text/plain','s')};K.ondragend=()=>{su=-1;$$('.ka-tv-hedef',K).forEach(x=>x.classList.remove('ka-tv-hedef'))};K.ondragover=e=>{if(su<0)return;e.preventDefault();const s=e.target.closest('.ka-tv-pk');$$('.ka-tv-hedef',K).forEach(x=>x!==s&&x.classList.remove('ka-tv-hedef'));s?.classList.add('ka-tv-hedef')};
  K.ondrop=e=>{if(su<0)return;e.preventDefault();const s=e.target.closest('.ka-tv-pk');if(!s)return;const h=Number(s.dataset.i),l=[...PD.sayfalar],[x]=l.splice(su,1);l.splice(su<h?h-1:h,0,x);su=-1;PD.sayfalar=l;yansit();PD.g.kaydet()};
  const bg=$('[data-bul]',k),ab=gecikmeli(()=>belgedeAra(bg.value),250);bg.oninput=ab;bg.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();bulGit(bulS+(e.shiftKey?-1:1))}};
  const tus=e=>{if(!PD||$('dialog[open],#kaPdfPreview,#kaReportPreview'))return;const c=e.ctrlKey||e.metaKey,a=e.key.toLowerCase();if(c&&a==='f'){e.preventDefault();bg.focus();bg.select();return}if(T.yazi||e.target.closest?.('input,textarea,select'))return;
    if(c&&a==='z'){e.preventDefault();e.shiftKey?PD.g.ileri():PD.g.geri()}else if(c&&a==='y'){e.preventDefault();PD.g.ileri()}else if(c&&a==='s'){e.preventDefault();komut('kaydet',$('[data-is=kaydet]',D))}else if(e.key==='Escape'&&T.arac!=='sec')aracSec('sec');else if(T.tus(e))e.preventDefault()};
  document.addEventListener('keydown',tus);
  if(PD){goster();G.olcek('en')}
  return()=>{yasiyor=false;document.removeEventListener('keydown',tus);G.kapat();goz.disconnect()};
}

/* ───────── birleştir ───────── */
function birlestirSayfasi(k){
  const belge=[];let l=[],su=-1,sira=Promise.resolve();
  k.innerHTML=`<div data-bos>${birakHtml('Birleştirilecek PDF’leri seçin','Bütün sayfalar yan yana açılır; sıralayın, çevirin ya da çıkarın.','PDF seç')}</div><div data-dolu hidden class="ka-stack"><div class="ka-tv-satir ka-tv-arali"><span class="ka-muted" data-say></span><div class="ka-tv-satir"><button type="button" class="ka-btn ka-btn--secondary" data-ekle>PDF ekle</button><button type="button" class="ka-btn ka-btn--secondary" data-temizle>Temizle</button><button type="button" class="ka-btn" data-yap>Önizle ve kaydet</button></div></div><div class="ka-tv-kucukler"></div><p class="ka-muted ka-spine-note">E-imzalı bir PDF birleştirildiğinde ya da bölündüğünde yeni dosyada e-imza geçerli olmaz; imzalı aslını saklayın.</p></div>`;
  const izg=$('.ka-tv-kucukler',k),res=s=>s.r?`<img src="${s.r}" alt="" draggable="false" style="transform:rotate(${s.don}deg)${s.don%180?' scale(.72)':''}">`:'…';
  const goz=new IntersectionObserver(x=>x.forEach(o=>{if(!o.isIntersecting)return;goz.unobserve(o.target);const s=l.find(z=>z.id===o.target.dataset.id);if(s&&!s.r)sira=sira.then(()=>pdfKucuk(belge[s.b].d,s.i)).then(r=>{s.r=r;const e=$(`[data-id="${s.id}"] .ka-tv-res`,k);if(e)e.innerHTML=res(s)}).catch(e=>console.error(e.message))}),{rootMargin:'400px'});
  const ciz=()=>{$('[data-bos]',k).hidden=!!l.length;$('[data-dolu]',k).hidden=!l.length;$('[data-say]',k).textContent=`${new Set(l.map(s=>s.b)).size} dosya, ${l.length} sayfa`;goz.disconnect();
    izg.innerHTML=l.map((s,i)=>`<div class="ka-tv-sf" draggable="true" data-id="${s.id}" data-i="${i}"><div class="ka-tv-res">${res(s)}</div><div class="ka-tv-ad"><b>${i+1}</b> · ${esc(belge[s.b].ad)}, s. ${s.i+1}</div><div class="ka-tv-satir ka-tv-arali"><span class="ka-tv-satir ka-tv-dar"><button type="button" class="ka-tv-d ka-tv-ikon" data-is="once" ${i?'':'disabled'} aria-label="Öne al">${svg('sol',16)}</button><button type="button" class="ka-tv-d ka-tv-ikon" data-is="sonra" ${i<l.length-1?'':'disabled'} aria-label="Arkaya al">${svg('sagok',16)}</button></span><span class="ka-tv-satir ka-tv-dar"><button type="button" class="ka-tv-d ka-tv-ikon" data-is="don" aria-label="Sağa çevir">${svg('sag',16)}</button><button type="button" class="ka-tv-d ka-tv-ikon ka-tv-tehlike" data-is="sil" aria-label="Sayfayı çıkar">${svg('sil',16)}</button></span></div></div>`).join('');$$('.ka-tv-sf',izg).forEach(e=>goz.observe(e))};
  const ekle=async f=>{const bit=mesgul(k,'PDF açılıyor…');try{for(const x of f)try{const {d,veri}=await pdfOku(x);if(d.sifreli)throw new Error(`“${x.name}” parolalı olduğu için birleştirilemez.`);const b=belge.push({ad:x.name,d,veri})-1;for(const s of await pdfSayfalari(d))l.push({id:s.id,b,i:s.i,don:0,en:s.en,boy:s.boy})}catch(e){hataBildir(e)}}finally{bit()}ciz()};
  const tasi=(a,b)=>{const [x]=l.splice(a,1);l.splice(b,0,x);ciz()};birakAlani(k,ekle);
  k.onclick=async e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset,i=Number(b.closest('.ka-tv-sf')?.dataset.i);
    if('sec' in d||'ekle' in d)ekle(await dosyaSec(PDF_KABUL,true));else if('temizle' in d){l=[];ciz()}else if(d.is==='don'){l[i].don=(l[i].don+90)%360;$('.ka-tv-res',b.closest('.ka-tv-sf')).innerHTML=res(l[i])}else if(d.is==='sil'){l.splice(i,1);ciz()}else if(d.is==='once')tasi(i,i-1);else if(d.is==='sonra')tasi(i,i+1);
    else if('yap' in d){b.disabled=true;try{await pdfOnizle(await pdfUret(l.map(s=>({veri:belge[s.b].veri,sayfa:s.i,don:s.don,en:s.en,boy:s.boy}))),'Birleştirilmiş.pdf')}catch(x){hataBildir(x)}b.disabled=false}};
  izg.ondragstart=e=>{su=Number(e.target.closest('.ka-tv-sf').dataset.i);e.dataTransfer.setData('text/plain','s')};izg.ondragend=()=>{su=-1;$$('.ka-tv-hedef',izg).forEach(x=>x.classList.remove('ka-tv-hedef'))};
  izg.ondragover=e=>{if(su<0)return;e.preventDefault();const s=e.target.closest('.ka-tv-sf');$$('.ka-tv-hedef',izg).forEach(x=>x!==s&&x.classList.remove('ka-tv-hedef'));s?.classList.add('ka-tv-hedef')};izg.ondrop=e=>{if(su<0)return;e.preventDefault();const s=e.target.closest('.ka-tv-sf'),a=su;su=-1;if(s){const h=Number(s.dataset.i);if(h!==a)tasi(a,a<h?h-1:h)}};
  return()=>{goz.disconnect();belge.forEach(b=>b.d.destroy())};
}

/* ───────── böl ───────── */
function araliklar(metin,n){
  const p=String(metin||'').split(/[,;]/).map(x=>x.trim()).filter(Boolean);if(!p.length)throw new Error('Sayfaları yazın. Örnek: 1-3, 5');
  return p.map(x=>{const m=x.match(/^(\d+)?\s*([-–])?\s*(\d+)?$/);if(!m||(!m[1]&&!m[3])||(m[1]&&m[3]&&!m[2]))throw new Error(`“${x}” anlaşılamadı. Örnek: 1-3, 5`);const a=m[1]?+m[1]:1,b=m[2]?(m[3]?+m[3]:n):a;if(a<1||b>n||a>b)throw new Error(`“${x}” geçersiz. Belge ${n} sayfa.`);return Array.from({length:b-a+1},(_,i)=>a-1+i)});
}
function bolSayfasi(k){
  let d=null,veri=null,ad='',res=[],sf=[],goz=null,sira=Promise.resolve(),g=null;
  k.innerHTML=`<div data-bos>${birakHtml('Bölünecek PDF’i seçin','Oluşacak dosyaları kaydetmeden önce burada görürsünüz.','PDF seç')}</div><div class="ka-stack" data-dolu hidden><article class="ka-card"><div class="ka-card__body ka-stack"><div class="ka-spine-seg" role="group"><button type="button" class="ka-tab active" data-b="her">Eşit parçalara</button><button type="button" class="ka-tab" data-b="aralik">Seçtiğim sayfalara</button></div><div class="ka-spine-grid"><label class="ka-field" data-her><span class="ka-field__label">Her dosyada sayfa sayısı</span><input class="ka-input" type="number" min="1" value="1" name="her"></label><label class="ka-field" data-aralik hidden><span class="ka-field__label">Sayfalar (her bölüm ayrı dosya)</span><input class="ka-input" name="aralik" placeholder="Örn. 1-3, 5, 8-"></label></div><div class="ka-tv-satir ka-tv-arali"><span class="ka-muted" data-ozet></span><span class="ka-tv-satir"><button type="button" class="ka-btn ka-btn--secondary" data-sec>Başka PDF</button><button type="button" class="ka-btn" data-yap>Böl ve kaydet</button></span></div></div></article><div class="ka-tv-gruplar"></div></div>`;
  const G=$('.ka-tv-gruplar',k);let bicim='her';
  const parcaAdi=s=>`${ad} - sayfa ${s.length>1?`${s[0]+1}-${s[s.length-1]+1}`:s[0]+1}.pdf`;
  const ciz=()=>{if(!d)return;const n=d.numPages;let h='';g=null;try{const b=Math.max(1,Number($('[name=her]',k).value)||1);g=bicim==='aralik'?araliklar($('[name=aralik]',k).value,n):Array.from({length:Math.ceil(n/b)},(_,i)=>Array.from({length:Math.min(b,n-i*b)},(_,j)=>i*b+j))}catch(e){h=e.message}
    $('[data-ozet]',k).textContent=h||`${ad}: ${n} sayfadan ${g.length} dosya oluşacak`;$('[data-yap]',k).disabled=!g;
    G.innerHTML=(g||[Array.from({length:n},(_,i)=>i)]).slice(0,120).map(s=>`<div class="ka-tv-gr">${g?`<b>${esc(parcaAdi(s))}</b>`:''}<div>${s.slice(0,40).map(i=>`<span data-p="${i}">${res[i]?`<img src="${res[i]}" alt="">`:'<i class="ka-tv-yer"></i>'}${i+1}</span>`).join('')}${s.length>40?`<span>+${s.length-40}</span>`:''}</div></div>`).join('');
    goz?.disconnect();goz=new IntersectionObserver(x=>x.forEach(o=>{if(!o.isIntersecting)return;goz.unobserve(o.target);const i=Number(o.target.dataset.p),b=d;if(!res[i])sira=sira.then(async()=>{if(b!==d||res[i])return;res[i]=await pdfKucuk(d,i,260);$$(`[data-p="${i}"] .ka-tv-yer`,k).forEach(y=>{y.outerHTML=`<img src="${res[i]}" alt="">`})}).catch(e=>console.error(e.message))}),{rootMargin:'300px'});$$('[data-p]',G).forEach(x=>goz.observe(x))};
  const al=async f=>{if(!f[0])return;const bit=mesgul(k,'PDF açılıyor…');try{const o=await pdfOku(f[0]);if(o.d.sifreli)throw new Error('Parolalı PDF bölünemez.');d?.destroy();({d,veri}=o);ad=f[0].name.replace(/\.pdf$/i,'');res=[];sf=await pdfSayfalari(d);$('[data-bos]',k).hidden=true;$('[data-dolu]',k).hidden=false;ciz()}catch(e){hataBildir(e)}finally{bit()}};
  birakAlani(k,al);k.oninput=gecikmeli(ciz,200);
  k.onclick=async e=>{const b=e.target.closest('button');if(!b)return;if('sec' in b.dataset)return al(await dosyaSec(PDF_KABUL));
    if(b.dataset.b){bicim=b.dataset.b;$$('[data-b]',k).forEach(x=>x.classList.toggle('active',x===b));$('[data-her]',k).hidden=bicim!=='her';$('[data-aralik]',k).hidden=bicim!=='aralik';ciz()}
    else if('yap' in b.dataset&&g){const y=b.textContent;b.disabled=true;try{const p=[];for(const s of g){b.textContent=`${p.length+1} / ${g.length}`;p.push([parcaAdi(s),await pdfUret(s.map(i=>({veri,sayfa:i,don:0,en:sf[i].en,boy:sf[i].boy})))])}
      if(p.length===1)await pdfOnizle(p[0][1],p[0][0]);else{if(!global.JSZip)await global.AppLoader.loadScript('assets/vendor/jszip.min.js');const z=new global.JSZip(),gor=new Set();for(const [a,v] of p){let t=a,i=2;while(gor.has(t))t=a.replace(/\.pdf$/,` (${i++}).pdf`);gor.add(t);z.file(t,v)}await zipKaydet(await z.generateAsync({type:'blob'}),ad+' - bölünmüş.zip');bildir(`${p.length} dosya tek bir ZIP içinde kaydedildi.`)}}catch(x){hataBildir(x)}b.disabled=false;b.textContent=y}};
  return()=>{goz?.disconnect();d?.destroy()};
}
async function zipKaydet(blob,ad){
  if(typeof global.uygulamaDosyaKaydet==='function'){const b=await new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(String(r.result).split(',')[1]);r.onerror=no;r.readAsDataURL(blob)});return global.uygulamaDosyaKaydet(b,ad,'application/zip',false)}
  const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=ad;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1500);
}

/* ───────── sayfa ───────── */
const BOLUM=[['duzenle','Görüntüle ve düzenle',pdfDuzenleSayfasi],['birlestir','Birleştir',birlestirSayfasi],['bol','Böl',bolSayfasi]];
let kapan=null,acik='duzenle';
async function open(kok){
  close();if(!kok)return false;
  kok.innerHTML=`<section class="ka-page ka-stack" data-pdf-araclari><header class="ka-page-head"><span class="ka-page-head__icon" aria-hidden="true">📑</span><div><small>BELGELER</small><h2>PDF Araçları</h2><p>PDF’i okuyun, üzerine yazın, imza ekleyin, birleştirin ya da bölün. Dosyanız cihazınızdan çıkmaz.</p></div></header><div class="ka-spine-seg" role="group" aria-label="PDF işlemi">${BOLUM.map(([a,b])=>`<button type="button" class="ka-tab" data-bolum="${a}" aria-pressed="false">${b}</button>`).join('')}</div><div data-govde><p class="ka-muted">Hazırlanıyor…</p></div></section>`;
  const s=$('[data-pdf-araclari]',kok),govde=$('[data-govde]',s);
  try{await Promise.all([pdfjs(),tipleriYukle()])}catch(e){govde.innerHTML=`<p class="ka-muted">${esc(e.message)}</p>`;return true}
  if(!s.isConnected)return true;
  const ac=a=>{close();acik=a;$$('[data-bolum]',s).forEach(b=>{const on=b.dataset.bolum===a;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on))});const y=document.createElement('div');y.className='ka-tv-bolum';govde.replaceChildren(y);const f=BOLUM.find(b=>b[0]===a)[2](y);
    const mo=new MutationObserver(()=>{if(!y.isConnected)kapat()});mo.observe(document.getElementById('v2ModuleRoot')||document.body,{childList:true});const kapat=()=>{mo.disconnect();f?.();if(kapan===kapat)kapan=null};kapan=kapat};
  $$('[data-bolum]',s).forEach(b=>b.onclick=()=>{if(b.dataset.bolum!==acik||!kapan)ac(b.dataset.bolum)});ac(acik);return true;
}
function close(){const k=kapan;kapan=null;try{k?.()}catch(e){console.error(e)}}
global.PdfAraclari={open,close,uret:pdfUret,araliklar};
})(window);
