/* Koruk Asistan — Merkezi Rapor + PDF Motoru
 * Tek sahip: A4 rapor önizleme/yazdırma + resimlerden PDF + PDF önizleme/kaydetme/arşivleme.
 * PDF düzenleme, birleştirme ve bölme: js/modules/pdf-araclari.js.
 * Uygulama görünümü css/design-system.css üzerinden gelir; yeni stil/yama dosyası yoktur.
 */
(function(global){
'use strict';
if(global.ReportEngine)return;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const PX_PER_MM=96/25.4;
const JSPDF_SRC='https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
let pdfObjectUrl=null,reportBackBound=false,nativeBackBound=false;
function fileName(v){return String(v||'Koruk_Rapor').replace(/[^\w\sÇĞİÖŞÜçğıöşü-]/g,'').trim().replace(/\s+/g,'_')||'Koruk_Rapor';}
function pdfFileName(v,def='Koruk_Belge'){let s=String(v||def).trim().replace(/[\u0000-\u001f<>:"/\\|?*]+/g,'-').replace(/\s+/g,' ').replace(/[. ]+$/g,'');if(!s)s=def;if(!/\.pdf$/i.test(s))s+='.pdf';return s;}
function styleUrl(){try{return new URL('css/design-system.css',global.location.href).href}catch(_){return'css/design-system.css'}}
/* Logo ve okul adı okul kimliğinden gelir (js/core/school-identity.js): 1–4. sınıf / ilkokul öğretmeni → ilkokul, 5–8. sınıf / ortaokul öğretmeni → ortaokul. ctx: kademe, düzey ya da sınıf adı. */
const LOGO_VARSAYILAN='assets/logo.png';
function logoYolu(ctx){try{return global.SchoolIdentity?.logo?.(ctx)||LOGO_VARSAYILAN}catch(_){return LOGO_VARSAYILAN}}
function mutlak(yol){try{return new URL(yol,global.location.href).href}catch(_){return yol}}
function logoUrl(ctx){return mutlak(logoYolu(ctx))}
/* Logo kaynağı 2248 px / 1,1 MB; rapora her kopyada (ör. her davet pusulasında) gömüldüğü için en çok 256 px'e küçültülür (en çok 12 mm basılır). */
const REPORT_LOGO_PX=256;
function reportLogoKucult(blob){return new Promise(ok=>{let u='';try{u=URL.createObjectURL(blob);const im=new Image();im.onload=()=>{try{const k=Math.min(1,REPORT_LOGO_PX/Math.max(im.naturalWidth,im.naturalHeight,1)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(im.naturalWidth*k));c.height=Math.max(1,Math.round(im.naturalHeight*k));c.getContext('2d').drawImage(im,0,0,c.width,c.height);ok(c.toDataURL('image/png'))}catch(_){ok('')}finally{URL.revokeObjectURL(u)}};im.onerror=()=>{URL.revokeObjectURL(u);ok('')};im.src=u}catch(_){try{URL.revokeObjectURL(u)}catch(__){}ok('')}})}
const reportLogoDataUrlPromise=new Map();
function reportLogoDataUrl(url){const u=url||logoUrl();if(reportLogoDataUrlPromise.has(u))return reportLogoDataUrlPromise.get(u);const p=(async()=>{try{const r=await fetch(u,{cache:'force-cache'});if(!r.ok)throw new Error('logo-fetch');const b=await r.blob(),kucuk=await reportLogoKucult(b);return kucuk||await new Promise((ok,no)=>{const fr=new FileReader();fr.onload=()=>ok(String(fr.result||''));fr.onerror=()=>no(fr.error||new Error('logo-read'));fr.readAsDataURL(b)})}catch(_){reportLogoDataUrlPromise.delete(u);return''}})();reportLogoDataUrlPromise.set(u,p);return p;}
/* Belgede hangi logo varsa (ilkokul, ortaokul ya da ortak) yalnız o küçültülüp gömülür. */
async function inlineReportAssets(html){let out=String(html);const yollar=global.SchoolIdentity?.logolar?.()||[LOGO_VARSAYILAN];for(const yol of yollar){const mut=mutlak(yol);if(!out.includes(mut)&&!out.includes(yol))continue;const data=await reportLogoDataUrl(mut);if(!data)continue;out=out.split(mut).join(data).split(yol).join(data)}return out;}
/* Android'in yazdırma WebView'ı uygulamanın stil dosyasını getiremez (içerik ayrı bir adresten yüklenir): kâğıt kuralları ve değişkenler belgenin içine gömülür. */
function reportInlineCss(){try{const sade=(rules)=>{let s='';for(const r of rules){if(r.type===1){const q=String(r.selectorText||'').trim();if(q.includes('.ka-report')||q.includes('.ka-fmp')||q===':root')s+=r.cssText;}else if(r.styleSheet){try{s+=sade(r.styleSheet.cssRules)}catch(_){}}else if(r.cssRules&&r.type!==5&&r.type!==7){if(/prefers-color-scheme/.test(r.conditionText||r.media?.mediaText||''))continue;const i=sade(r.cssRules);if(i)s+=String(r.cssText).slice(0,String(r.cssText).indexOf('{')).trim()+'{'+i+'}';}}return s};let css='';for(const sh of Array.from(global.document?.styleSheets||[])){try{css+=sade(sh.cssRules)}catch(_){}}return css}catch(_){return''}}
function inlineReportCss(html){const css=reportInlineCss();if(!css)return html;return String(html).replace(/<link rel="stylesheet" href="[^"]*design-system\.css[^"]*">/,()=>`<style>${css}</style>`);}
function schoolInfo(ctx){const rows=global.AppStore?.data?.('okulBilgileri'),list=Array.isArray(rows)?rows:[],x=list.find(r=>r.id==='ayarlar')||list[0]||global.okulBilgileriAyari||{};let kimlik='';try{kimlik=global.SchoolIdentity?.okulAdi?.(ctx)||''}catch(_){}return{okulAdi:kimlik||x.okulAdi||x.ad||'Koruk İlkokulu - Ortaokulu',mudurluk:x.mudurluk||x.ilce||''};}
function normalizeOptions(opts={}){return{yon:opts.yon==='yatay'?'yatay':'dikey',logoGoster:opts.logoGoster!==false,tarihGoster:opts.tarihGoster!==false,baslikGoster:opts.baslikGoster!==false,ustBaslik:opts.ustBaslik||'',baslikHiza:opts.baslikHiza==='orta'?'orta':'sol',okulAdi:opts.okulAdi||schoolInfo(opts).okulAdi,kademe:opts.kademe,ogretmenId:opts.ogretmenId,duzey:opts.duzey,sinif:opts.sinif,siniflar:opts.siniflar,kenarBosluk:Number.isFinite(Number(opts.kenarBosluk))?Math.max(3,Math.min(20,Number(opts.kenarBosluk))):8,fontSize:Number.isFinite(Number(opts.fontSize))?Math.max(7,Math.min(14,Number(opts.fontSize))):9.5,compact:opts.compact===true,native:opts.native===true,extraHead:opts.extraHead||'',ekStil:opts.ekStil||'',akis:opts.akis===true||(opts.akis!==false&&!String(opts.extraHead||'').trim())};}
function headerHtml(title,o){if(!o.baslikGoster&&!o.logoGoster&&!o.ustBaslik)return'';const tarih=new Date().toLocaleDateString('tr-TR',{day:'2-digit',month:'long',year:'numeric'});return `<header class="ka-report-head${o.baslikHiza==='orta'?' ka-report-head--orta':''}">${o.logoGoster?`<img class="ka-report-logo" src="${esc(logoUrl(o))}" alt="">`:''}<div class="ka-report-headcopy">${o.ustBaslik?`<small>${esc(o.ustBaslik)}</small>`:''}<strong data-sablon-veri="baslik">${esc(title||'Rapor')}</strong><span data-sablon-veri="okul">${esc(o.okulAdi)}</span>${o.tarihGoster?`<time data-sablon-veri="tarih">${esc(tarih)}</time>`:''}</div></header>`;}
function documentHtml(title,body,opts={}){const o=normalizeOptions(opts),page=o.yon==='yatay'?'A4 landscape':'A4 portrait',w=o.yon==='yatay'?'297mm':'210mm',h=o.yon==='yatay'?'210mm':'297mm',printCss=o.akis?`@media print{html,body{width:auto!important;min-width:0!important;max-width:none!important;height:auto!important;min-height:0!important;margin:0!important;padding:0!important}html body .ka-report{width:auto!important;min-width:0!important;max-width:none!important;min-height:0!important;margin:0!important;padding:0!important;box-shadow:none!important;transform:none!important;zoom:1!important}.ka-report-content{width:100%!important}.ka-report .bolum-baslik{break-after:avoid;page-break-after:avoid}tr{break-inside:avoid;page-break-inside:avoid}}`:`@media print{html,body{width:${w}!important;min-width:${w}!important;max-width:${w}!important;height:${h}!important;min-height:${h}!important;margin:0!important;padding:0!important}.ka-report{width:${w}!important;min-width:${w}!important;max-width:${w}!important;min-height:${h}!important;margin:0!important;padding:${o.kenarBosluk}mm!important;box-shadow:none!important;transform:none!important;zoom:1!important}.ka-report-content{width:100%!important}tr{break-inside:avoid;page-break-inside:avoid}}`;const nativeOn=o.native||!o.akis,sp=`<div class="ka-pagepad-sp" style="height:${o.kenarBosluk}mm"></div>`,content=`${headerHtml(title,o)}<section class="ka-report-content">${body}</section>`,
 /* Üst/alt boşluk HER sayfada olmalı. Android WebView @page kenar boşluğunu yok sayar (PrintAttributes NO_MARGINS); sabit kâğıt (akis kapalı: extraHead'li raporlar) ise @page boşluğunu 0 tutup yalnız ilk/son sayfaya padding verirdi, 2. ve sonraki sayfalarda boşluk kalmıyordu. İkisinde de üst/alt boşluğu her sayfada yinelenen thead/tfoot ile, yan boşluğu padding ile veriyoruz. */
 nativeBody=nativeOn?`<table class="ka-pagepad"><thead><tr><td>${sp}</td></tr></thead><tbody><tr><td>${content}</td></tr></tbody><tfoot><tr><td>${sp}</td></tr></tfoot></table>`:content,
 nativeCss=nativeOn?`@page{margin:0}html body .ka-report{padding:0 ${o.kenarBosluk}mm!important}.ka-report table.ka-pagepad{width:100%!important;border:0!important}.ka-report table.ka-pagepad>thead>tr>td,.ka-report table.ka-pagepad>tfoot>tr>td,.ka-report table.ka-pagepad>tbody>tr>td{padding:0!important;border:0!important;background:transparent!important;font-size:inherit!important;vertical-align:top!important}.ka-report table.ka-pagepad>tbody>tr{break-inside:auto!important;page-break-inside:auto!important}`:'';
return `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title||'Rapor')}</title><link rel="stylesheet" href="${esc(styleUrl())}"><style>@page{size:${page};margin:${o.akis?o.kenarBosluk+'mm':'0'}}html::before,html::after,body::before,body::after{content:none!important;display:none!important}html,body{box-sizing:border-box;margin:0;padding:0;background:#fff!important;color:#111;-webkit-print-color-adjust:exact;print-color-adjust:exact}body{width:${w};min-height:${h}}.ka-report{box-sizing:border-box;width:${w}!important;min-height:${h}!important;margin:0!important;padding:${o.kenarBosluk}mm!important;box-shadow:none!important;font-size:${o.fontSize}pt!important;overflow:visible!important}.ka-report-head{display:grid;grid-template-columns:${o.logoGoster?(o.baslikHiza==='orta'?'48px 1fr 48px':'48px 1fr'):'1fr'};align-items:center;gap:10px;padding-bottom:7px;margin-bottom:8px;border-bottom:1.6px solid #17684f}.ka-report-logo{width:46px;height:46px;object-fit:contain}.ka-report-headcopy{display:flex;flex-direction:column;min-width:0}${o.baslikHiza==='orta'?'.ka-report-head--orta .ka-report-headcopy{align-items:center;text-align:center}'+(o.logoGoster?'.ka-report-head--orta::after{content:""}':''):''}.ka-report-headcopy small{font-size:7.5pt;font-weight:700;color:#65766f;text-transform:uppercase;letter-spacing:.04em}.ka-report-headcopy strong{font-size:14pt;line-height:1.15;color:#17684f}.ka-report-headcopy span{margin-top:2px;font-size:8.5pt;font-weight:700;color:#384b43}.ka-report-headcopy time{margin-top:2px;font-size:7pt;color:#78857f}.ka-report table{width:100%!important;border-collapse:collapse!important;border-spacing:0!important;page-break-inside:auto}.ka-report thead{display:table-header-group}.ka-report tr{break-inside:avoid;page-break-inside:avoid}.ka-report th{padding:${o.compact?'3px 3px':'5px 4px'}!important;border:1px solid #397461!important;background:#17684f!important;color:#fff!important;font-size:${o.compact?'7pt':'8pt'}!important;font-weight:800!important;text-align:center!important;line-height:1.15}.ka-report td{padding:${o.compact?'3px 3px':'5px 4px'}!important;border:1px solid #d5ded9!important;background:#fff!important;color:#17221e!important;font-size:${o.compact?'7pt':'8.5pt'}!important;vertical-align:middle!important;line-height:1.18}.ka-report tbody tr:nth-child(even) td{background:#f7faf8!important}.ka-report .bolum-baslik{margin:9px 0 5px!important;padding:5px 7px!important;border-left:3px solid #17684f!important;background:#eaf4ef!important;color:#17684f!important;font-weight:800!important}.ka-report .sayfa-sonu{break-before:page;page-break-before:always}${printCss}${nativeCss}</style>${o.extraHead}${o.ekStil}</head><body><main class="ka-report">${nativeBody}</main></body></html>`;}
function nativePlugin(){try{return global.Capacitor?.isNativePlatform?.()&&global.Capacitor?.Plugins?.PrintPlugin}catch(_){return null}}
/* Android'in yazdırma ekranı (uygulama de, telefon tarayıcısı da) @page kenar boşluğunu yok sayar; bu yüzden üst/alt boşluk her sayfada tekrar eden thead/tfoot ile verilir. */
function androidYazdirma(){try{return!!nativePlugin()||/Android/i.test(global.navigator?.userAgent||'')}catch(_){return false}}
async function printHtml(html,name='Koruk_Rapor',yon='dikey'){const plugin=nativePlugin();if(plugin?.yazdir)return plugin.yazdir({html,isAdi:fileName(name),yon:yon==='yatay'?'yatay':'dikey'});return new Promise((resolve,reject)=>{const f=document.createElement('iframe');f.setAttribute('aria-hidden','true');f.style.cssText='position:fixed;right:0;bottom:0;width:1px;height:1px;border:0;opacity:0;pointer-events:none';document.body.appendChild(f);let done=false;const clean=()=>{if(done)return;done=true;setTimeout(()=>f.remove(),600)};f.onload=()=>setTimeout(()=>{try{f.contentWindow?.focus();f.contentWindow?.print();resolve({web:true});}catch(e){reject(e)}finally{clean()}},160);f.srcdoc=html;setTimeout(()=>{if(!done){clean();reject(new Error('Yazdırma önizlemesi açılamadı.'));}},15000);});}
function pagePx(yon){return yon==='yatay'?{w:297*PX_PER_MM,h:210*PX_PER_MM}:{w:210*PX_PER_MM,h:297*PX_PER_MM};}
function rearmShellBack(){try{if(history.state?.kaShellGuard!=='active')history.pushState({...history.state,kaShellGuard:'active'},'')}catch(_){} }
function closeTopReportSurface({fromBack=false}={}){if(document.getElementById('kaReportPreview')){closePreview({fromBack});return true}if(document.getElementById('kaPdfPreview')){closePdfPreview({fromBack});return true}return false;}
function installReportBackGuard(){if(!reportBackBound){reportBackBound=true;global.addEventListener('popstate',e=>{if(!closeTopReportSurface({fromBack:true}))return;e.stopImmediatePropagation();},true)}if(nativeBackBound)return;try{const app=global.Capacitor?.Plugins?.App;if(app?.addListener){nativeBackBound=true;app.addListener('backButton',()=>{if(closeTopReportSurface())return;global.ShellUI?.back?.();});}}catch(_){} }
function closePreview({fromBack=false}={}){const ov=document.getElementById('kaReportPreview');try{ov?._reportResizeObserver?.disconnect?.()}catch(_){}ov?.remove();global.KorukPlatformAdapter?.setPullToRefreshEnabled?.(true).catch?.(()=>{});if(fromBack)rearmShellBack();}
function reportImagePageSize(yon){return yon==='yatay'?{width:3508,height:2480}:{width:2480,height:3508};}
async function renderReportPagePng(html,yon='dikey'){const size=reportImagePageSize(yon),page=pagePx(yon);const frame=document.createElement('iframe');frame.setAttribute('aria-hidden','true');frame.style.cssText=`position:fixed;left:-100000px;top:0;width:${page.w}px;height:${page.h}px;border:0;visibility:hidden;pointer-events:none`;document.body.appendChild(frame);try{await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(new Error('Görsel oluşturma zaman aşımına uğradı.')),20000);frame.onload=()=>{clearTimeout(timer);resolve();};frame.srcdoc=html;});const doc=frame.contentDocument;if(!doc?.body)throw new Error('Rapor içeriği bulunamadı.');for(const img of [...doc.images]){if(!img.complete)await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(new Error('Rapor görseli yüklenemedi.'));});}/* SVG foreignObject XML ister: <br>, <col> gibi kapanmamış HTML etiketleri görüntüyü yüklenemez yapar; XMLSerializer geçerli XHTML üretir. */const ser=new XMLSerializer(),bodyHtml=[...doc.body.childNodes].map(n=>ser.serializeToString(n)).join('');const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${size.width}" height="${size.height}" viewBox="0 0 ${page.w} ${page.h}"><foreignObject x="0" y="0" width="${page.w}" height="${page.h}"><div xmlns="http://www.w3.org/1999/xhtml" style="width:${page.w}px;min-height:${page.h}px;background:#fff;overflow:visible">${bodyHtml}</div></foreignObject></svg>`;/* blob: adresi Chrome'da tuvali kirletir (toBlob SecurityError); data: adresi kirletmez. */const url='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg),img=new Image();try{await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(new Error('Sayfa görüntüsü oluşturulamadı.'));img.src=url;});const canvas=document.createElement('canvas');canvas.width=size.width;canvas.height=size.height;const ctx=canvas.getContext('2d',{alpha:false});if(!ctx)throw new Error('Yüksek kalite görsel motoru başlatılamadı.');ctx.fillStyle='#fff';ctx.fillRect(0,0,size.width,size.height);ctx.drawImage(img,0,0,size.width,size.height);return await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('PNG oluşturulamadı.')),'image/png'));}finally{URL.revokeObjectURL(url);}}finally{frame.remove();}}
function downloadImageBlob(blob,name){const a=document.createElement('a'),url=URL.createObjectURL(blob);a.href=url;a.download=fileName(name)+'.png';a.rel='noopener';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);}
async function saveOrShareReportImage(html,name,yon,share=false){const blob=await renderReportPagePng(html,yon),safe=fileName(name)+'.png',file=new File([blob],safe,{type:'image/png'});if(share&&typeof global.uygulamaDosyaKaydet==='function'){const r=new FileReader();const b64=await new Promise((resolve,reject)=>{r.onload=()=>resolve(String(r.result||'').split(',')[1]||'');r.onerror=reject;r.readAsDataURL(blob);});return global.uygulamaDosyaKaydet(b64,safe,'image/png',true);}if(share&&navigator.share&&(!navigator.canShare||navigator.canShare({files:[file]})))return navigator.share({title:name,files:[file]});downloadImageBlob(blob,name);return{downloaded:true};}
/* word: (isteğe bağlı) async ({html, duzenlendi}) → Word dosyasını kaydeder; verilirse araç çubuğunda "Word" düğmesi çıkar (düzenlenmiş önizleme Word'e yazılır). */
function previewHtml(html,{title='Rapor Önizleme',fileName:name=title,yon='dikey',duzenle=false,sablon=null,word=null}={}){
  closePreview();installReportBackGuard();global.KorukPlatformAdapter?.setPullToRefreshEnabled?.(false).catch?.(()=>{});
  const safeYon=yon==='yatay'?'yatay':'dikey',page=pagePx(safeYon),ov=document.createElement('div');
  ov.id='kaReportPreview';ov.className='dv3 ka-report-preview';
  ov.innerHTML=`<header class="ka-report-preview__toolbar"><div class="ka-report-preview__main${word?' ka-report-preview__main--word':''}"><button class="dv3btn ka-report-preview__close" data-report-close type="button" aria-label="Kapat" title="Kapat">✕</button><div class="ka-report-preview__title"><b>${esc(title)}</b><small data-report-durum>${safeYon==='yatay'?'Yatay':'Dikey'} A4 önizleme</small></div><button class="dv3btn primary ka-report-preview__print" data-report-print type="button" aria-label="Yazdır / PDF">🖨 Yazdır</button><button class="dv3btn ka-report-preview__image" data-report-image type="button" aria-label="Yüksek kaliteli görsel" title="Görsel">🖼<span> Görsel</span></button><button class="dv3btn ka-report-preview__share" data-report-share type="button" aria-label="Raporu paylaş" title="Paylaş">↗<span> Paylaş</span></button>${word?'<button class="dv3btn ka-report-preview__word" data-report-word type="button" aria-label="Word olarak indir" title="Word olarak indir">W<span> Word</span></button>':''}</div><div class="ka-report-preview__zoom${sablon?' ka-report-preview__zoom--sablon':''}"><button class="dv3btn" data-report-minus type="button" aria-label="Uzaklaştır">−</button><span class="dv3pdfpageinfo" data-report-zoom>100%</span><button class="dv3btn" data-report-plus type="button" aria-label="Yakınlaştır">+</button><button class="dv3btn ka-report-preview__fit" data-report-fit type="button">Sığdır</button><button class="dv3btn ka-report-preview__actual" data-report-100 type="button">%100</button><button class="dv3btn ka-report-preview__edit" data-report-edit type="button" aria-pressed="false">✏️ Düzenle</button>${sablon?'<button class="dv3btn ka-report-preview__sablon" data-report-sablon type="button" aria-haspopup="dialog">📄 Şablon</button>':''}</div>${previewFormatBar()}</header><div class="ka-report-preview__body"><div class="ka-report-preview__viewport" data-report-viewport><div class="ka-report-preview__scene" data-report-scene><iframe id="kaReportFrame" scrolling="no" class="dv3frame ka-report-preview__frame" title="${esc(title)}"></iframe></div></div></div><div class="ka-report-preview__sheet" data-report-sheet hidden></div>`;
  document.body.appendChild(ov);
  const frame=ov.querySelector('#kaReportFrame'),viewport=ov.querySelector('[data-report-viewport]'),scene=ov.querySelector('[data-report-scene]'),label=ov.querySelector('[data-report-zoom]');
  let scale=1,contentH=page.h,autoFit=true,fitTimer=0;
  function alignScene(){const scaledW=page.w*scale,room=Math.max(0,viewport.clientWidth-16),center=scaledW<=room;scene.style.marginLeft=center?'auto':'0';scene.style.marginRight=center?'auto':'0';}
  function apply(){scale=Math.max(.25,Math.min(2.5,scale));frame.style.width=page.w+'px';frame.style.height=contentH+'px';frame.style.transform=`scale(${scale})`;scene.style.width=Math.ceil(page.w*scale)+'px';scene.style.height=Math.ceil(contentH*scale)+'px';label.textContent=Math.round(scale*100)+'%';alignScene();}
  function fit(){const width=viewport.clientWidth;if(width<80){clearTimeout(fitTimer);fitTimer=setTimeout(fit,60);return;}autoFit=true;const bosluk=global.innerWidth>=768?28:8,tekSayfa=contentH<=page.h+4&&global.innerWidth>=768&&viewport.clientHeight>200;scale=Math.min(1,Math.max(.25,Math.min((width-bosluk)/page.w,tekSayfa?(viewport.clientHeight-bosluk)/page.h:1)));apply();viewport.scrollTo({left:0,top:0,behavior:'auto'});}
  function scheduleFit(){requestAnimationFrame(()=>requestAnimationFrame(fit));clearTimeout(fitTimer);fitTimer=setTimeout(fit,120);}
  function zoom(delta){autoFit=false;scale+=delta;apply();}
  function actual(){autoFit=false;scale=1;apply();viewport.scrollTo({left:0,top:0,behavior:'auto'});}
  const busy=(btn,text)=>{btn.disabled=true;const old=btn.innerHTML;btn.textContent=btn.offsetWidth&&btn.offsetWidth<60?'⏳':text;return()=>{btn.disabled=false;btn.innerHTML=old;};};
  /* Önizleme düzenlenebilir: her metin alanı değiştirilebilir; Yazdır / Görsel / Paylaş düzenlenmiş belgeyi kullanır.
   * Düzenle açıkken biçim çubuğu (yazı tipi, boyut, kalın, italik, altı çizili, satır aralığı, hizalama, liste) görünür. */
  let edited=false,editing=false,savedRange=null;const editBtn=ov.querySelector('[data-report-edit]'),formatBar=ov.querySelector('[data-report-format]');
  const frameDoc=()=>{try{return frame.contentDocument||null}catch(_){return null}};
  function measure(){const d=frameDoc();if(!d?.documentElement)return;contentH=Math.max(page.h,d.documentElement.scrollHeight||0,d.body?.scrollHeight||0);apply();}
  function changed(){edited=true;measure();}
  function currentHtml(){
    if(!edited)return html;
    const d=frameDoc();if(!d?.documentElement)return html;
    try{
      d.querySelectorAll('input').forEach(x=>x.setAttribute('value',x.value));
      d.querySelectorAll('textarea').forEach(x=>{x.textContent=x.value});
      const live=[...d.querySelectorAll('select')],root=d.documentElement.cloneNode(true);
      root.querySelectorAll('[contenteditable]').forEach(x=>x.removeAttribute('contenteditable'));
      root.querySelectorAll('[data-ka-b],[data-ka-u]').forEach(x=>{x.removeAttribute('data-ka-b');x.removeAttribute('data-ka-u')});
      root.querySelectorAll('select').forEach((sel,i)=>{const t=d.createElement('span');t.textContent=String(live[i]?.selectedOptions?.[0]?.textContent||'').trim();sel.replaceWith(t)});
      return '<!doctype html>'+root.outerHTML;
    }catch(_){return html}
  }
  function setEdit(on){
    const d=frameDoc();if(!d)return;
    editing=!!on;d.designMode=editing?'on':'off';
    editBtn.setAttribute('aria-pressed',editing?'true':'false');editBtn.classList.toggle('primary',editing);editBtn.textContent=editing?'✓ Düzenleniyor':'✏️ Düzenle';
    if(formatBar)formatBar.hidden=!editing;
    if(editing){try{d.execCommand('styleWithCSS',false,false)}catch(_){}try{d.body?.focus()}catch(_){}}
    measureSoon();
  }
  function measureSoon(){requestAnimationFrame(()=>{if(autoFit)scheduleFit();else alignScene();});}
  /* Biçim komutları çerçevedeki son seçime uygulanır (araç çubuğuna dokunmak seçimi bozmasın diye seçim saklanır). */
  function restoreSel(){const d=frameDoc();if(!d)return null;try{frame.contentWindow.focus()}catch(_){}const s=d.getSelection?.();if(s&&savedRange&&d.body?.contains(savedRange.startContainer)){s.removeAllRanges();s.addRange(savedRange)}return s}
  function selBlocks(d,s){
    if(!s?.rangeCount)return[];const r=s.getRangeAt(0),blok='p,li,h1,h2,h3,h4,h5,h6,blockquote,dd,dt,div,td,th';
    const leaf=el=>!el.querySelector('p,li,h1,h2,h3,h4,h5,h6,blockquote,div,table,ul,ol');
    let l=r.collapsed?[]:[...d.body.querySelectorAll(blok)].filter(el=>leaf(el)&&r.intersectsNode(el));
    if(!l.length){const n=r.startContainer.nodeType===1?r.startContainer:r.startContainer.parentElement,b=n?.closest?.(blok);if(b&&d.body.contains(b)&&b!==d.body)l=[b];}
    return l;
  }
  function format(cmd,val){
    const d=frameDoc();if(!d||!editing)return;const s=restoreSel();
    try{
      if(cmd==='fontSize'){
        if(!s||s.isCollapsed){global.toast?.('Önce boyutunu değiştireceğiniz metni seçin.');return;}
        d.execCommand('styleWithCSS',false,false);d.execCommand('fontSize',false,'7');
        d.querySelectorAll('font[size="7"]').forEach(f=>{const sp=d.createElement('span');sp.style.fontSize=val+'pt';sp.append(...f.childNodes);f.replaceWith(sp);});
        d.querySelectorAll('span[style*="xxx-large"]').forEach(x=>{x.style.fontSize=val+'pt';});
      }else if(cmd==='lineHeight'){selBlocks(d,s).forEach(el=>{el.style.lineHeight=val||'';});}
      else d.execCommand(cmd,false,val??null);
    }catch(e){console.warn('[ReportEngine/biçim]',e);}
    changed();
  }
  if(formatBar){
    formatBar.addEventListener('pointerdown',e=>{if(e.target.closest('button'))e.preventDefault();});
    formatBar.addEventListener('mousedown',e=>{if(e.target.closest('button'))e.preventDefault();});
    formatBar.addEventListener('click',e=>{const b=e.target.closest('[data-rc]');if(b)format(b.dataset.rc);});
    formatBar.addEventListener('change',e=>{
      const el=e.target.closest('[data-rf]');if(!el)return;const v=el.value,k=el.dataset.rf;
      if(k==='docFont'||k==='docLine'){bicim[k==='docFont'?'yaziTipi':'satir']=v;global.BelgeSablon?.bicimUygula?.(frameDoc(),bicim);changed();return;}
      if(!v)return;
      if(k==='font')format('fontName',v);else if(k==='size')format('fontSize',v);else if(k==='line')format('lineHeight',v);else if(k==='align')format(v);
      el.value='';
    });
  }
  /* Belge şablonları (js/core/belge-sablon.js): varsayılan şablon açılışta uygulanır; düzeltmeler ve biçim şablon olarak kaydedilir. */
  let iz=null,aktif=null,ilkAcilis=true,bekleyen,bicim={},panelOff=null;
  const BS=()=>global.BelgeSablon||null,sheet=ov.querySelector('[data-report-sheet]'),durum=ov.querySelector('[data-report-durum]');
  const durumYaz=()=>{if(durum)durum.textContent=`${safeYon==='yatay'?'Yatay':'Dikey'} A4 önizleme${aktif?` · Şablon: ${aktif.ad}`:''}`;};
  function bicimSecimleri(){if(!formatBar)return;const f=formatBar.querySelector('[data-rf="docFont"]'),l=formatBar.querySelector('[data-rf="docLine"]');if(f)f.value=bicim.yaziTipi||'';if(l)l.value=bicim.satir||'';}
  function sablonHazirla(doc){
    if(!sablon||!BS()||!doc?.body)return;
    try{
      iz=BS().isaretle(doc);
      const t=bekleyen!==undefined?bekleyen:(ilkAcilis?BS().varsayilan(sablon.belge,r=>r.yamalar.length>0||!!r.bicim):null);
      bekleyen=undefined;ilkAcilis=false;aktif=t||null;bicim={...(t?.bicim||{})};
      if(t){BS().uygula(doc,t);edited=true;}
    }catch(e){console.warn('[ReportEngine/şablon]',e);}
    bicimSecimleri();durumYaz();
  }
  function sablonUygula(r){bekleyen=r||null;edited=false;frame.srcdoc=html;}
  function sablonKapat(){panelOff?.();panelOff=null;if(sheet){sheet.hidden=true;sheet.innerHTML='';}}
  async function sablonAc(){
    if(!sablon||!sheet)return;
    if(!BS()){try{await global.AppLoader?.loadScript?.(BELGE_SABLON_SRC);}catch(_){}}
    if(!BS()){global.toast?.('Şablonlar yüklenemedi; uygulamayı yenileyip tekrar deneyin.');return;}
    if(!iz){ilkAcilis=false;sablonHazirla(frameDoc());}
    BS().hazirla();
    sheet.hidden=false;
    sheet.innerHTML=`<section class="ka-report-preview__sheetcard" role="dialog" aria-modal="true" aria-label="Belge şablonları"><header class="ka-report-preview__sheethead"><div><b>Belge şablonları</b><small>${esc(sablon.ad)}</small></div><button class="dv3btn" data-report-sheet-close type="button" aria-label="Kapat">✕</button></header><div data-report-sheet-body></div></section>`;
    panelOff=BS().panelBagla(sheet.querySelector('[data-report-sheet-body]'),{
      belge:sablon.belge,secili:aktif?.id||'',hazirEtiket:'Şablonsuz (uygulamanın metni)',
      aciklama:'Düzenle ile yaptığınız metin ve biçim değişiklikleri şablona kaydedilir. Öğrenci, sınıf, tarih ve ad gibi bilgiler şablona girmez; her belgede kayıtlardan gelir.',
      ozet:r=>[r.yamalar.length?`${r.yamalar.length} düzeltme`:'',r.bicim?'belge biçimi':''].filter(Boolean).join(', '),
      yakala:()=>({yamalar:BS().yakala(frameDoc(),iz),bicim:BS().bicimTemiz(bicim)}),
      uygula:async r=>{sablonKapat();sablonUygula(r);},
      kaydedildi:r=>{aktif=r;durumYaz();}
    });
  }
  ov.querySelector('[data-report-sablon]')?.addEventListener('click',sablonAc);
  sheet?.addEventListener('click',e=>{if(e.target===sheet||e.target.closest('[data-report-sheet-close]'))sablonKapat();});
  editBtn.onclick=()=>setEdit(!editing);
  ov.querySelector('[data-report-close]').onclick=()=>closePreview();ov.querySelector('[data-report-minus]').onclick=()=>zoom(-.1);ov.querySelector('[data-report-plus]').onclick=()=>zoom(.1);ov.querySelector('[data-report-fit]').onclick=fit;ov.querySelector('[data-report-100]').onclick=actual;
  ov.querySelector('[data-report-print]').onclick=async()=>{const b=ov.querySelector('[data-report-print]'),restore=busy(b,'Hazırlanıyor…');try{await printHtml(currentHtml(),name,safeYon);}catch(e){global.toast?.('Yazdırma açılamadı: '+(e?.message||e));}finally{restore();}};
  ov.querySelector('[data-report-image]').onclick=async()=>{const b=ov.querySelector('[data-report-image]'),restore=busy(b,'Oluşturuluyor…');try{await saveOrShareReportImage(currentHtml(),name,safeYon,false);global.toast?.('Yüksek kaliteli PNG hazırlandı.');}catch(e){console.error('[ReportImage]',e);global.toast?.('Görsel oluşturulamadı: '+(e?.message||e));}finally{restore();}};
  ov.querySelector('[data-report-share]').onclick=async()=>{const b=ov.querySelector('[data-report-share]'),restore=busy(b,'Hazırlanıyor…');try{await saveOrShareReportImage(currentHtml(),name,safeYon,true);}catch(e){if(e?.name!=='AbortError')global.toast?.('Paylaşım başarısız: '+(e?.message||e));}finally{restore();}};
  ov.querySelector('[data-report-word]')?.addEventListener('click',async()=>{const b=ov.querySelector('[data-report-word]'),restore=busy(b,'Hazırlanıyor…');try{await word({html:currentHtml(),duzenlendi:edited});}catch(e){console.warn('[ReportEngine/word]',e);global.toast?.('Word belgesi hazırlanamadı: '+(e?.message||e));}finally{restore();}});
  if(global.ResizeObserver){const ro=new ResizeObserver(()=>{if(autoFit)scheduleFit();else alignScene();});ro.observe(viewport);ov._reportResizeObserver=ro;}
  frame.onload=()=>{try{const doc=frame.contentDocument;sablonHazirla(doc);contentH=Math.max(page.h,doc?.documentElement?.scrollHeight||0,doc?.body?.scrollHeight||0);doc.addEventListener('input',changed);doc.addEventListener('selectionchange',()=>{const s=doc.getSelection?.();if(s?.rangeCount&&doc.body?.contains(s.anchorNode))savedRange=s.getRangeAt(0).cloneRange();});if(duzenle||editing)setEdit(true);doc.fonts?.ready?.then(()=>{measure();if(autoFit)fit();});}catch(_){}scheduleFit();};
  if(sablon&&!BS())global.AppLoader?.loadScript?.(BELGE_SABLON_SRC)?.catch?.(()=>{});
  BS()?.hazirla?.();
  scheduleFit();frame.srcdoc=html;
  return ov;
}
/* Önizleme biçim çubuğu (Düzenle açıkken görünür). Seçili metne: yazı tipi, boyut, K/T/A, satır aralığı, hizalama, liste; tüm belgeye: yazı tipi ve satır aralığı (şablona kaydedilir). */
const BELGE_SABLON_SRC='js/core/belge-sablon.js?v=1';
function previewFormatBar(){
  const fonts=global.BelgeSablon?.YAZI_TIPLERI||[['','Belgenin kendi yazı tipi',''],['times','Times New Roman','"Times New Roman",Times,"Liberation Serif",serif'],['arial','Arial','Arial,Helvetica,"Liberation Sans",sans-serif']];
  const lines=global.BelgeSablon?.SATIRLAR||[['','Belgenin kendi aralığı'],['1','Tek (1,0)'],['1.15','1,15'],['1.5','1,5'],['2','Çift (2,0)']];
  const opt=(l,ilk)=>`<option value="">${esc(ilk)}</option>`+l.filter(x=>x[0]).map(([v,t])=>`<option value="${esc(v)}">${esc(t)}</option>`).join('');
  const btn=(c,t,a)=>`<button class="dv3btn" type="button" data-rc="${c}" aria-label="${esc(a)}" title="${esc(a)}">${t}</button>`;
  return`<div class="ka-report-preview__format" data-report-format role="toolbar" aria-label="Metin biçimi" hidden>
<select class="dv3btn" data-rf="font" aria-label="Seçili metnin yazı tipi">${opt(fonts.map(([,t,y])=>[y,t]),'Yazı tipi')}</select>
<select class="dv3btn" data-rf="size" aria-label="Seçili metnin boyutu">${opt([8,9,10,10.5,11,12,13,14,16,18,20,24].map(n=>[String(n),String(n).replace('.',',')+' pt']),'Boyut')}</select>
${btn('bold','<b>K</b>','Kalın')}${btn('italic','<i>T</i>','İtalik')}${btn('underline','<u>A</u>','Altı çizili')}
<select class="dv3btn" data-rf="line" aria-label="Paragrafın satır aralığı">${opt(lines.concat([['2.5','2,5']]),'Satır aralığı')}</select>
<select class="dv3btn" data-rf="align" aria-label="Hizalama">${opt([['justifyLeft','Sola'],['justifyCenter','Ortala'],['justifyRight','Sağa'],['justifyFull','İki yana']],'Hizala')}</select>
${btn('insertUnorderedList','• Liste','Madde işaretli liste')}${btn('insertOrderedList','1. Liste','Numaralı liste')}${btn('removeFormat','Biçimi sil','Seçili metnin biçimini temizle')}${btn('undo','↶','Geri al')}${btn('redo','↷','Yinele')}
<span class="ka-report-preview__formatsep">Tüm belge:</span>
<select class="dv3btn" data-rf="docFont" aria-label="Tüm belgenin yazı tipi">${opt(fonts,'Yazı tipi')}</select>
<select class="dv3btn" data-rf="docLine" aria-label="Tüm belgenin satır aralığı">${opt(lines,'Satır aralığı')}</select></div>`;
}
/* Sayfa gövdelerinden (her biri bir A4 sayfa) tek PDF üretir; önizleme/yazdırma yolundan bağımsız, doğrudan paylaşım/kayıt içindir. */
async function reportToPdf(title,bodies,opts={},{share=true,fileName:name}={}){const list=(Array.isArray(bodies)?bodies:[bodies]).filter(Boolean);if(!list.length)throw new Error('PDF için sayfa bulunamadı.');const o=normalizeOptions({...opts,native:false}),files=[];for(let i=0;i<list.length;i++){let html=documentHtml(title,list[i],o);html=inlineReportCss(await inlineReportAssets(html));const blob=await renderReportPagePng(html,o.yon);files.push(new File([blob],'sayfa-'+(i+1)+'.png',{type:'image/png'}))}const pdf=await imagesToPdf(files,{margin:Number.isFinite(Number(opts.kenarBosluk))?Number(opts.kenarBosluk):10,orientation:o.yon==='yatay'?'landscape':'portrait'});return savePdfBlob(pdf,name||opts.fileName||title,share)}
async function printReport(title,body,opts={}){const o=normalizeOptions({...opts,native:androidYazdirma()});let html=documentHtml(title,body,o);html=inlineReportCss(await inlineReportAssets(html));return previewHtml(html,{title,fileName:opts.fileName||title,yon:o.yon,duzenle:opts.duzenle===true,sablon:sablonBilgisi(title,opts),word:typeof opts.word==='function'?opts.word:null});}
/* Belge şablonu anahtarı (js/core/belge-sablon.js): modül opts.sablon={belge, ad} verir; vermezse başlıktan türetilir (sınıf adları ve sayılar atılır: "5/A" ile "6/B" aynı şablonu kullanır). opts.sablon===false şablonu kapatır. */
function sablonBilgisi(title,opts={}){if(opts.sablon===false)return null;const s=opts.sablon&&typeof opts.sablon==='object'?opts.sablon:{},anahtar=v=>String(v||'').replace(/ı/g,'i').replace(/İ/g,'I').toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,70);const belge=s.belge?anahtar(s.belge):'rapor-'+(anahtar(String(title||'').replace(/\d+\s*[\/.-]\s*\p{Lu}(?!\p{L})/gu,' ').replace(/\d+/g,' '))||'belge');return{belge,ad:String(s.ad||title||'Belge').slice(0,80)};}

/* ========================= PDF ARAÇLARI ========================= */
async function ensureExternal(src,test){if(test())return true;if(!global.AppLoader?.loadScript)throw new Error('Kütüphane yükleyicisi hazır değil.');await global.AppLoader.loadScript(src);if(!test())throw new Error('PDF kütüphanesi yüklenemedi.');return true;}
const ensureJsPdf=()=>ensureExternal(JSPDF_SRC,()=>!!global.jspdf?.jsPDF);
function imageElement(src){return new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(new Error('Görsel açılamadı.'));img.src=src;});}
function fileDataUrl(file){return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result||''));r.onerror=()=>reject(r.error||new Error('Dosya okunamadı.'));r.readAsDataURL(file);});}
async function normalizedImage(file,{maxLongSide=2400,quality=.88}={}){const src=await fileDataUrl(file),img=await imageElement(src),iw=img.naturalWidth||img.width,ih=img.naturalHeight||img.height;if(!iw||!ih)throw new Error(`“${file?.name||'Görsel'}” boyutu okunamadı.`);const ratio=Math.min(1,Number(maxLongSide||2400)/Math.max(iw,ih)),w=Math.max(1,Math.round(iw*ratio)),h=Math.max(1,Math.round(ih*ratio)),canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;const ctx=canvas.getContext('2d',{alpha:false});ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h);ctx.drawImage(img,0,0,w,h);return{dataUrl:canvas.toDataURL('image/jpeg',Number(quality)||.88),w,h};}
async function imagesToPdf(files,opts={}){const list=Array.from(files||[]).filter(Boolean);if(!list.length)throw new Error('Önce resim seçin.');await ensureJsPdf();const {jsPDF}=global.jspdf,margin=Number.isFinite(Number(opts.margin))?Number(opts.margin):7,orientation=opts.orientation||'auto';let pdf=null;for(let i=0;i<list.length;i++){const im=await normalizedImage(list[i],opts),landscape=orientation==='landscape'||(orientation==='auto'&&im.w>im.h),pageW=landscape?297:210,pageH=landscape?210:297;if(!pdf)pdf=new jsPDF({unit:'mm',format:'a4',orientation:landscape?'l':'p',compress:true,putOnlyUsedFonts:true});else pdf.addPage('a4',landscape?'l':'p');const ratio=Math.min((pageW-margin*2)/im.w,(pageH-margin*2)/im.h),w=im.w*ratio,h=im.h*ratio;pdf.addImage(im.dataUrl,'JPEG',(pageW-w)/2,(pageH-h)/2,w,h,undefined,'FAST');await new Promise(r=>setTimeout(r,0));}return pdf.output('blob');}
function revokePdfUrl(){if(!pdfObjectUrl)return;try{URL.revokeObjectURL(pdfObjectUrl)}catch(_){}pdfObjectUrl=null;}
function closePdfPreview({fromBack=false}={}){document.getElementById('kaPdfPreview')?.remove();revokePdfUrl();global.KorukPlatformAdapter?.setPullToRefreshEnabled?.(true).catch?.(()=>{});if(fromBack)rearmShellBack();}
function previewPdfBlob(blob,{title='PDF Önizleme',fileName:name='Koruk_Belge.pdf'}={}){if(!(blob instanceof Blob))throw new Error('PDF verisi bulunamadı.');closePdfPreview();installReportBackGuard();global.KorukPlatformAdapter?.setPullToRefreshEnabled?.(false).catch?.(()=>{});pdfObjectUrl=URL.createObjectURL(blob);const ov=document.createElement('div');ov.id='kaPdfPreview';ov.className='dv3';ov.innerHTML=`<header class="dv3h"><button class="dv3btn" data-pdf-close type="button">✕ Kapat</button><div class="dv3title"><b>${esc(title)}</b><small>${esc(pdfFileName(name))}</small></div><button class="dv3btn" data-pdf-save type="button">⬇ Kaydet</button><button class="dv3btn primary" data-pdf-share type="button">↗ Paylaş</button></header><div class="dv3body dv3pdfbody"><iframe class="dv3frame" data-pdf-frame title="${esc(title)}" src="${esc(pdfObjectUrl)}"></iframe></div>`;document.body.appendChild(ov);ov.querySelector('[data-pdf-close]').onclick=()=>closePdfPreview();ov.querySelector('[data-pdf-save]').onclick=()=>savePdfBlob(blob,name,false);ov.querySelector('[data-pdf-share]').onclick=()=>savePdfBlob(blob,name,true);return ov;}
function blobBase64(blob){return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result||'').split(',')[1]||'');r.onerror=()=>reject(r.error||new Error('Dosya okunamadı.'));r.readAsDataURL(blob);});}
async function savePdfBlob(blob,name='Koruk_Belge.pdf',share=false){const safe=pdfFileName(name);if(typeof global.uygulamaDosyaKaydet==='function'){const b64=await blobBase64(blob);return global.uygulamaDosyaKaydet(b64,safe,'application/pdf',!!share);}if(share&&navigator.share&&typeof File==='function'){try{return await navigator.share({files:[new File([blob],safe,{type:'application/pdf'})],title:safe})}catch(e){if(e?.name!=='AbortError')console.warn('[ReportEngine/share]',e)}}const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=safe;a.rel='noopener';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1200);return{web:true};}
async function archivePdf(blob,{title='PDF Belgesi',category='Diğer',description='',visibility='kisisel'}={}){if(!global.DokumanlarService?.dokumanEkle)throw new Error('Döküman arşivi hazır değil.');const name=pdfFileName(title,'PDF Belgesi'),file=new File([blob],name,{type:'application/pdf',lastModified:Date.now()});return global.DokumanlarService.dokumanEkle({ad:String(title||'PDF Belgesi').replace(/\.pdf$/i,''),kategori:category,aciklama:description,gorunurluk:visibility},file);}

global.ReportEngine={esc,fileName,pdfFileName,styleUrl,logoUrl,schoolInfo,normalizeOptions,documentHtml,inlineReportCss,inlineReportAssets,printHtml,previewHtml,closePreview,printReport,reportToPdf,imagesToPdf,previewPdfBlob,closePdfPreview,savePdfBlob,archivePdf};
/* Customizer yüklüyse hemen uygula; değilse watch() zaten takip ediyor */
if(global.ReportCustomizer)global.ReportCustomizer.patch();
global.uygulamaHtmlYazdir=(html,dosyaAdi,yon)=>previewHtml(html,{title:dosyaAdi||'Rapor Önizleme',fileName:dosyaAdi||'Koruk_Rapor',yon:yon||'dikey'});
})(window);
