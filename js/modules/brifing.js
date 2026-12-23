/* Koruk Asistan — Brifing Dosyası
 * Okulun brifing dosyası ekranda A4 sayfalar hâlinde açılır; her alan sayfanın üzerinde düzenlenir ve kendiliğinden kaydedilir.
 * Öğretmen, öğrenci, cinsiyet, yaş, taşıma ve personel sayıları uygulama kayıtlarından dolar; elle değiştirilen alan yeniden otomatiğe döndürülebilir.
 * Sayfalar ekranda ölçülerek yerleşir: her sayfa A4'e tam sığar, uzayan metin sonraki sayfaya geçer, içindekiler ve sayfa numaraları kendiliğinden güncellenir.
 * Kayıt: oy_idariBilgiler/brifing-<yıl> (yönetici). Mantık: brifing-core.js · Word: brifing-word.js · Yazdır/PDF: ReportEngine · Stil: css/design-system-base.css (.brf-*).
 */
(function(global){
'use strict';
if(global.BrifingModule)return;
const C=global.BrifingCore,B=global.SinifBaglam;
if(!C||!B)throw new Error('Brifing Dosyası için gerekli bileşenler yüklenmedi.');
const {esc}=C,{rows}=B,EK=['personel','servisler','idariBilgiler'],TIP='idariBilgiler';
const MM=96/25.4,OLCEK_ENCOK=2.1,BOS_PAY=.985; /* sayfa gövdesinin en çok %98,5'i dolar: başka cihazın yazı ölçüsü farkına pay */
const KAYNAK={oto:'Uygulama kayıtlarından',hesap:'Tablodan hesaplandı',elle:'Elle yazıldı',liste:'Elle yazılan tablo',belge:'Okulun 2025-2026 dosyasından',miras:'Önceki yılın dosyasından',bos:'Boş alan'};
let S=null,unsubs=[],zaman=0,cizZaman=0;

/* ── veri ── */
const okulKaydi=()=>B.okulKaydi();
const tohumMu=()=>{const o=okulKaydi(),k=`${o.ilkokulKurumKodu||''} ${o.ortaokulKurumKodu||''}`;return/719060|719089/.test(k)||!k.trim()&&/^koruk\b/.test(C.fold(o.okulAdi||'koruk'))};
function canli(){
 const ad=k=>global.SchoolIdentity?.okulAdi?.(k)||okulKaydi()[`${k}Adi`]||'';
 return C.otomatik({okul:okulKaydi(),ogretmenler:rows('ogretmenler'),siniflar:rows('siniflar'),veliler:rows('veliler'),servisler:rows('servisler'),personel:rows('personel'),okulAdlari:{ilkokul:ad('ilkokul'),ortaokul:ad('ortaokul')},mudur:B.okulMuduru()},C.egitimYili());
}
const bugun=()=>new Date().toLocaleDateString('tr-TR',{day:'2-digit',month:'2-digit',year:'numeric'}).replace(/\./g,'/');
function depodan(){return rows(TIP).filter(x=>/^brifing-/.test(String(x?.id||'')))}
function baglam(){
 const kendi=C.belgeKimligi(S.yil),kayitlar=depodan().filter(x=>x.id!==kendi);
 if(S.belge)kayitlar.push(S.belge);
 return{yil:S.yil,simdiki:C.egitimYili(),kayitlar,canli:S.canli,tohum:tohumMu(),bugun:bugun()};
}
const guncelMi=()=>S.yil===C.egitimYili();
function belgeAl(){const x=depodan().find(r=>r.id===C.belgeKimligi(S.yil));S.belge=x?{...x,elle:{...(x.elle||{})}}:{id:C.belgeKimligi(S.yil),elle:{}}}

/* ── kayıt: yazıldıkça, kısa aralıkla ── */
async function kaydet(){
 clearTimeout(zaman);zaman=0;if(!S?.kirli)return true;
 const D=global.DeviceData,kol=global.COL?.idariBilgiler;if(!D?.set||!kol){global.toast?.('Kayıt hazır değil; biraz sonra yeniden deneyin.');return false}
 S.kirli=false;const veri={tur:'brifing',yil:S.yil,elle:S.belge.elle};
 if(guncelMi()&&S.canli)veri.oto=JSON.stringify({d:S.canli.d,satir:S.canli.satir});
 try{await D.set(TIP,kol,S.belge.id,veri,{merge:true});durumYaz('Kaydedildi');return true}
 catch(e){if(S)S.kirli=true;console.error('[Brifing/kayıt]',e);global.toast?.('Brifing kaydedilemedi: '+(e?.message||e));return false}
}
function kirlet(){S.kirli=true;durumYaz('Kaydediliyor…');clearTimeout(zaman);zaman=setTimeout(kaydet,700)}
function yaz(k,v){
 S.geri.push([k,k in S.belge.elle?S.belge.elle[k]:null]);if(S.geri.length>60)S.geri.shift();
 S.belge.elle[k]=v;kirlet();
}
function geriAl(){const x=S.geri.pop();if(!x)return;S.belge.elle[x[0]]=x[1];kirlet();ciz()}

/* ── alan düzenleme ── */
const cozucu=()=>C.cozucu(baglam());
const listeAnahtari=k=>{const m=/^L:([^:]+):(\d+):(.+)$/.exec(k);return m?{ad:m[1],i:Number(m[2]),kol:m[3]}:null};
/* Alanı yazar; değer uygulamadan gelenle aynıysa elle kayıt kaldırılır. Değişiklik olduysa true. */
function degistir(k,v){
 const L=listeAnahtari(k),c=cozucu();
 if(L){const l=c.liste(L.ad).map(r=>({...r}));if(!l[L.i]||String(l[L.i][L.kol]??'')===v)return false;l[L.i][L.kol]=v;yaz(L.ad,l);return true}
 const a=S.alanlar.get(k);if(a&&a.v===v)return false;
 yaz(k,a&&a.oto!==undefined&&String(a.oto)===v&&S.belge.elle[k]!=null?null:v);return true;
}
function otomatigeDon(k){if(S.belge.elle[k]==null)return false;yaz(k,null);return true}
function satirEkle(ad){const l=cozucu().liste(ad).map(r=>({...r}));const bos=l.length?Object.fromEntries(Object.keys(l[0]).map(k=>[k,''])):YENI[ad]||{ad:''};l.push({...bos});yaz(ad,l);return l.length-1}
const YENI={'brans+':{ad:'',k:'',e:''},'personel+':{ad:'',k:'',e:''},'yer+':{ad:''},mudurler:{bas:'',bit:'',ad:''},odalar:{ad:'',s:''},teknoloji:{ad:'',s:''},alanlar:{bina:'',bahce:'',top:''},katlar:{ad:'',idari:'',sinif:''},bina:{yapi:'',kat:'',isinma:'',su:'',yil:''},pbina:{yapi:'',kat:'',isinma:'',su:'',yil:''}};
function satirSil(ad,i){const l=cozucu().liste(ad).slice();l.splice(i,1);yaz(ad,l)}
function satirGizle(ad,id){yaz(`${ad}-`,[...new Set([...cozucu().liste(`${ad}-`),id])])}

/* ── sayfalama ── */
function olcer(kok){
 const d=document.createElement('div');d.className='ka-report brf-olcer';d.innerHTML='<section class="brf-sayfa"><div class="brf-govde"></div></section>';kok.appendChild(d);
 const s=d.firstChild,g=s.firstChild;s.style.cssText='height:auto;overflow:visible;--brf-s:1';const bellek=new Map();
 return{el:d,olc(html){let h=bellek.get(html);if(h===undefined){g.innerHTML=html;h=g.getBoundingClientRect().height;bellek.set(html,h)}return h},olcek(html,H){
  const sigar=x=>{s.style.setProperty('--brf-s',x);return g.getBoundingClientRect().height<=H};g.innerHTML=html;
  let lo=1,hi=OLCEK_ENCOK;if(!sigar(1)){lo=.6;hi=1}else if(sigar(hi)){s.style.setProperty('--brf-s',1);return hi}
  for(let i=0;i<7;i++){const o=(lo+hi)/2;if(sigar(o))lo=o;else hi=o}
  s.style.setProperty('--brf-s',1);return Math.floor(lo*100)/100}};
}
function govdeYuksekligi(d,ust){const s=document.createElement('div');s.innerHTML=C.sayfaHtml(ust,'','1');d.appendChild(s);const h=s.querySelector('.brf-govde').getBoundingClientRect().height;s.remove();return h}
/* → .brf-sayfa HTML dizisi */
function sayfala(kok){
 const M=C.model(baglam()),o=olcer(kok);S.model=M;S.alanlar=new Map();
 const topla=a=>{if(a?.k)S.alanlar.set(a.k,a)};[M.ust.okul,M.kapak.il,M.kapak.okul,M.kapak.alt].forEach(topla);
 for(const b of M.bolumler){for(const m of b.maddeler)for(const p of m.parca){topla(p.a);(p.satir||[]).forEach(r=>r.c.forEach(c=>topla(c.a)))}b.son?.c.forEach(c=>topla(c.a))}
 try{
  const H=govdeYuksekligi(o.el,M.ust)*BOS_PAY,y=C.yerlestir(M,o.olc,H),ic=C.icindekilerSayfalari(y.icindekiler);
  return[C.kapakHtml(M.kapak),...ic.map((h,i)=>C.sayfaHtml(M.ust,h,C.ROMA[i+2],{sinif:'brf-onsayfa',olcek:o.olcek(h,H)})),...y.sayfalar.map((h,i)=>C.sayfaHtml(M.ust,h,i+1,{olcek:o.olcek(h,H)}))];
 }finally{o.el.remove()}
}

/* ── ekran ── */
const kokBul=()=>document.querySelector('[data-brf-page]');
const DUZ=(()=>{try{const d=document.createElement('div');d.contentEditable='plaintext-only';return d.contentEditable==='plaintext-only'?'plaintext-only':'true'}catch(_){return'true'}})();
function durumYaz(t){const e=kokBul()?.querySelector('[data-brf-kayit]');if(e)e.textContent=t}
function olcekUygula(){
 const p=kokBul(),t=p?.querySelector('[data-brf-tuval]'),k=p?.querySelector('[data-brf-kagitlar]');if(!k)return;
 const sig=Math.min(1,Math.max(.25,(t.clientWidth-2)/(210*MM)));S.sig=sig;k.style.zoom=S.zoom||sig;
 const e=p.querySelector('[data-brf-olcek]');if(e)e.textContent=`%${Math.round((S.zoom||sig)*100)}`;
}
const yakin=n=>{S.zoom=Math.max(.3,Math.min(2,Math.round(((S.zoom||S.sig)+n)*10)/10));olcekUygula()};
function eksikKarti(){
 const l=guncelMi()?S.canli?.eksik||[]:[];if(!l.length)return'';
 return`<article class="ka-card"><div class="ka-card__body ka-stack"><strong>Sayıları tamamlamak için eksik kayıtlar</strong><ul class="brf-eksik">${l.map((x,i)=>`<li><span>${esc(x.m)}</span><button type="button" class="ka-btn ka-btn--ghost ka-btn--sm" data-brf-git="${i}">Kayıtlara git</button></li>`).join('')}</ul></div></article>`;
}
function render(kok=document.getElementById('v2ModuleRoot')){
 if(!kok)return false;
 kok.innerHTML=`<section class="brf-page" data-brf-page>
 <header class="brf-head"><h2>Brifing Dosyası</h2><p class="ka-muted">Sayfaların üzerine dokunup yazın; değişiklikler kendiliğinden kaydedilir. Yeşil çizgili alanlar uygulama kayıtlarından dolar, turuncu çizgililer elle yazılmıştır. Çizgiler çıktıda görünmez.</p></header>
 <article class="ka-card"><div class="ka-card__body ka-stack"><div class="ka-grid"><label class="ka-field"><span class="ka-field__label">Eğitim-öğretim yılı</span><select class="ka-select" data-brf-yil>${C.yillar().map(y=>`<option${y===S.yil?' selected':''}>${y}</option>`).join('')}</select></label><label class="ka-field"><span class="ka-field__label">Bölüme git</span><select class="ka-select" data-brf-bolum></select></label></div>
 <div class="brf-eylem brf-eylem--yazdir"><button type="button" class="ka-btn ka-btn--primary" data-brf-yazdir>Yazdır / PDF</button><button type="button" class="ka-btn ka-btn--secondary" data-brf-word>Word olarak indir</button></div></div></article>
 <div data-brf-eksik>${eksikKarti()}</div>
 <div class="brf-tuval" data-brf-tuval><div class="ka-report brf-kagitlar" data-brf-kagitlar></div></div>
 <div class="brf-arac" data-brf-arac><button type="button" class="ka-btn ka-btn--ghost ka-btn--sm" data-brf-kucult aria-label="Uzaklaştır">−</button><span data-brf-olcek></span><button type="button" class="ka-btn ka-btn--ghost ka-btn--sm" data-brf-buyut aria-label="Yakınlaştır">+</button><button type="button" class="ka-btn ka-btn--ghost ka-btn--sm" data-brf-sigdir>Sığdır</button><span data-brf-durum></span><span data-brf-eylemler class="brf-eylem"></span><button type="button" class="ka-btn ka-btn--ghost ka-btn--sm" data-brf-geri>Geri al</button><small class="ka-muted" data-brf-kayit></small></div>
 </section>`;
 baglan(kok.querySelector('[data-brf-page]'));ciz();return true;
}
/* Sayfaları yeniden kurar; odak (varsa) aynı alana döner. */
function ciz(odak=''){
 const p=kokBul();if(!p||!S)return;clearTimeout(cizZaman);
 if(guncelMi())S.canli=canli();else S.canli=null;
 const k=p.querySelector('[data-brf-kagitlar]'),t=p.querySelector('[data-brf-tuval]'),x=t.scrollLeft;
 S.ciziliyor=true;
 S.sayfalar=sayfala(p);k.innerHTML=S.sayfalar.map(h=>`<div class="brf-kagit">${h}</div>`).join('');
 k.querySelectorAll('.brf-a').forEach(e=>{e.setAttribute('contenteditable',DUZ);e.setAttribute('spellcheck','false');e.tabIndex=0});
 p.querySelector('[data-brf-eksik]').innerHTML=eksikKarti();
 const b=p.querySelector('[data-brf-bolum]');b.innerHTML='<option value="">Seçin…</option>'+S.model.bolumler.map(z=>`<option value="${z.no}">${z.no}. ${esc(z.ad)}</option>`).join('');
 olcekUygula();t.scrollLeft=x;
 if(odak){const e=k.querySelector(`[data-k="${CSS.escape(odak)}"]`);if(e){e.focus({preventScroll:true});sonaGit(e)}}else aracCiz(null);
 S.ciziliyor=false;p.querySelector('[data-brf-geri]').disabled=!S.geri.length;
}
function sonaGit(e){try{const r=document.createRange();r.selectNodeContents(e);r.collapse(false);const s=getSelection();s.removeAllRanges();s.addRange(r)}catch(_){}}
const metinOku=e=>String(e.innerText??e.textContent??'').replace(/\u200b/g,'').replace(/\u00a0/g,' ').replace(/\r/g,'').replace(/\n+$/,'');
function alanDegeri(e){
 if(!e.dataset.dilim)return e.matches('.brf-metin,.brf-kapak-alt')?metinOku(e):metinOku(e).trim();
 /* sayfalara bölünmüş uzun metin: bütün parçalar birleştirilir */
 const l=[...kokBul().querySelectorAll(`.brf-kagit [data-k="${CSS.escape(e.dataset.k)}"]`)];
 return l.map((x,i)=>metinOku(x)+(i<l.length-1?{satir:'\n',bosluk:' '}[x.dataset.bag]||'':'')).join('');
}
function aracCiz(e){
 const p=kokBul();if(!p)return;const d=p.querySelector('[data-brf-durum]'),y=p.querySelector('[data-brf-eylemler]');if(!d||!y)return;
 if(!e){d.textContent='Düzenlemek için bir alana dokunun.';y.innerHTML='';return}
 const k=e.dataset.k,a=S.alanlar.get(k),ad=e.closest('.brf-madde')?.querySelector('.brf-ad span')?.textContent||'',t=e.closest('table'),tr=e.closest('tr'),dg=[];
 const elle=S.belge.elle[k]!=null,oto=a?.oto;
 d.textContent=[ad,KAYNAK[elle?'elle':a?.s]||'',elle&&oto!==undefined?`uygulamadaki değer: ${oto===''?'boş':oto}`:''].filter(Boolean).join(' · ');
 if(elle)dg.push(`<button type="button" class="ka-btn ka-btn--secondary ka-btn--sm" data-is="oto">${oto!==undefined?'Otomatik değere dön':'İlk hâline dön'}</button>`);
 const l=t?.dataset.liste||(t?.dataset.ekle?t.dataset.ekle+'+':'');
 if(l){dg.push('<button type="button" class="ka-btn ka-btn--secondary ka-btn--sm" data-is="ekle">Satır ekle</button>');if(tr?.dataset.ek!==undefined||tr?.dataset.id!==undefined)dg.push('<button type="button" class="ka-btn ka-btn--ghost ka-btn--sm" data-is="sil">Satırı sil</button>');if(t.dataset.ekle&&cozucu().liste(`${t.dataset.ekle}-`).length)dg.push('<button type="button" class="ka-btn ka-btn--ghost ka-btn--sm" data-is="getir">Silinen satırları getir</button>')}
 y.innerHTML=dg.join('');y.dataset.alan=k;y.dataset.liste=l;y.dataset.ekle=t?.dataset.ekle||'';y.dataset.ek=tr?.dataset.ek??'';y.dataset.id=tr?.dataset.id??'';
}
function isYap(y,is){
 const {alan:k,liste,ekle,ek,id}=y.dataset;
 if(is==='oto'){if(otomatigeDon(k))ciz(k)}
 else if(is==='ekle'){const i=satirEkle(liste),kol=Object.keys(YENI[liste]||{ad:''});ciz(`L:${liste}:${i}:${kol.includes('ad')?'ad':kol[0]}`)}
 else if(is==='sil'){if(ek!=='')satirSil(liste,Number(ek));else satirGizle(ekle,id);ciz()}
 else if(is==='getir'){yaz(`${ekle}-`,[]);ciz()}
}
function baglan(p){
 const k=p.querySelector('[data-brf-kagitlar]');
 const isle=e=>{const v=alanDegeri(e);return degistir(e.dataset.k,v)};
 k.addEventListener('focusin',ev=>{const e=ev.target.closest('.brf-a');if(!e)return;aracCiz(e);if(!S.ciziliyor&&(S.zoom||S.sig)<.7){S.zoom=.95;olcekUygula();requestAnimationFrame(()=>e.scrollIntoView({block:'center',inline:'center'}))}});
 k.addEventListener('focusout',ev=>{
  const e=ev.target.closest('.brf-a');if(!e||S.ciziliyor||!e.isConnected)return;
  const sonraki=ev.relatedTarget?.closest?.('.brf-a')?.dataset.k||'';
  if(isle(e)){clearTimeout(cizZaman);if(ev.relatedTarget?.closest?.('[data-brf-arac]'))S.bekleyenCizim=true;else cizZaman=setTimeout(()=>ciz(sonraki),0)}
 });
 k.addEventListener('keydown',ev=>{
  const e=ev.target.closest('.brf-a');if(!e)return;
  if(ev.key==='Escape'){ev.preventDefault();e.textContent=S.alanlar.get(e.dataset.k)?.v??'';e.blur();return}
  if(ev.key==='Enter'&&!e.classList.contains('brf-metin')){ev.preventDefault();const l=[...k.querySelectorAll('.brf-a')],n=l[l.indexOf(e)+1];n?n.focus():e.blur()}
 });
 if(DUZ==='true')k.addEventListener('paste',ev=>{ev.preventDefault();document.execCommand('insertText',false,ev.clipboardData?.getData('text/plain')||'')});
 p.addEventListener('mousedown',ev=>{if(ev.target.closest('[data-is]'))ev.preventDefault()});
 p.addEventListener('click',ev=>{
  const b=ev.target.closest('button');if(!b)return;
  if(b.dataset.is){const y=b.closest('[data-brf-eylemler]'),e=document.activeElement?.closest?.('.brf-kagit .brf-a');if(e&&b.dataset.is!=='oto')isle(e);S.bekleyenCizim=false;isYap(y,b.dataset.is);return}
  if(b.matches('[data-brf-kucult]'))yakin(-.1);else if(b.matches('[data-brf-buyut]'))yakin(.1);else if(b.matches('[data-brf-sigdir]')){S.zoom=0;olcekUygula()}
  else if(b.matches('[data-brf-geri]'))geriAl();else if(b.matches('[data-brf-yazdir]'))mesgul(b,yazdir);else if(b.matches('[data-brf-word]'))mesgul(b,()=>word());
  else if(b.dataset.brfGit!==undefined){const g=S.canli.eksik[Number(b.dataset.brfGit)]?.git;if(g)global.ShellUI?.routeModule?.(g[0],{page:g[1]})}
  if(S?.bekleyenCizim){S.bekleyenCizim=false;ciz()}
 });
 p.querySelector('[data-brf-yil]').addEventListener('change',async ev=>{const y=ev.target.value;await kaydet();S={...yeniDurum(),yil:y};belgeAl();ciz()});
 p.querySelector('[data-brf-bolum]').addEventListener('change',ev=>{k.querySelector(`[data-bolum="${ev.target.value}"]`)?.closest('.brf-kagit')?.scrollIntoView({behavior:'smooth',block:'start'});ev.target.value=''});
}
async function mesgul(b,f){if(b.disabled)return;const t=b.textContent;b.disabled=true;b.textContent='Hazırlanıyor…';try{await f()}catch(e){console.error('[Brifing]',e);global.toast?.('Brifing hazırlanamadı: '+(e?.message||e))}finally{b.disabled=false;b.textContent=t}}

/* ── çıktı ── */
const resimBellek=new Map();
function tuval(src,w,h){return new Promise((ok,no)=>{const im=new Image();im.onload=()=>{try{const c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').drawImage(im,0,0,w,h);ok(c.toDataURL('image/png'))}catch(e){no(e)}};im.onerror=()=>no(new Error('Logo yüklenemedi.'));im.src=src})}
/* Yazdırma belgesi uygulamanın dosyalarına erişemez (Android): logolar küçültülüp belgeye gömülür. */
async function resimler(){
 const y={bayrak:['assets/brifing/bayrak.png',320,320],meb:['assets/brifing/meb.png',325,325],okul:[global.SchoolIdentity?.LOGO?.genel||'assets/logo.png',320,320],kapak:['data:image/svg+xml;charset=utf-8,'+encodeURIComponent(C.KAPAK_SVG.replace('<svg ','<svg width="1140" height="1656" ')),1140,1656]},out={};
 for(const [ad,a] of Object.entries(y)){if(!resimBellek.has(ad))resimBellek.set(ad,await tuval(...a));out[ad]=resimBellek.get(ad)}
 return out;
}
const dosyaAdi=()=>`Brifing Dosyası ${S.yil}`;
/* Açık alan varsa önce onu işler, sonra sayfaları güncel veriyle kurar. */
async function hazirla(){const e=document.activeElement?.closest?.('.brf-kagit .brf-a');if(e)degistir(e.dataset.k,alanDegeri(e));clearTimeout(cizZaman);ciz();if(guncelMi())S.kirli=true;await kaydet();return resimler()}
async function wordIndir(kok){
 if(!global.WordBelge?.kaydet)await global.AppLoader?.loadScript?.('js/modules/word-belge.js?v=1');
 if(!global.BrifingWord)await global.AppLoader?.loadScript?.('js/modules/brifing-word.js?v=1');
 const blob=await global.BrifingWord.paketle(kok,await resimler());await global.WordBelge.kaydet(blob,`${dosyaAdi()}.docx`);global.toast?.('Word belgesi hazırlandı.');
}
async function word(){await hazirla();const d=document.createElement('div');d.innerHTML=S.sayfalar.join('');await wordIndir(d)}
async function yazdir(){
 if(!global.ReportEngine?.printReport)throw new Error('Rapor motoru hazır değil.');
 const r=await hazirla();
 const stil=`<style>${['bayrak','meb','okul'].map(a=>`.ka-report .brf-sayfa .brf-g--${a}{background-image:url("${r[a]}")}`).join('')}@media screen{.ka-report .brf-sayfa{margin-bottom:6mm;outline:.3mm solid #ccc}}</style>`;
 return global.ReportEngine.printReport('Brifing Dosyası',`<div class="brf-belge">${S.sayfalar.join('')}</div>`,{fileName:dosyaAdi(),yon:'dikey',logoGoster:false,tarihGoster:false,baslikGoster:false,okulAdi:' ',akis:false,kenarBosluk:10,ozellestirilebilir:false,sablon:false,extraHead:stil,
  word:({html})=>wordIndir(new DOMParser().parseFromString(html,'text/html'))});
}

/* ── açılış ── */
const yeniDurum=()=>({yil:C.egitimYili(),belge:null,canli:null,model:null,alanlar:new Map(),sayfalar:[],geri:[],zoom:0,sig:1,kirli:false,ciziliyor:false});
function temizle(){unsubs.forEach(f=>{try{f()}catch(_){}});unsubs=[]}
let bekle=0;
function veriDegisti(){
 clearTimeout(bekle);bekle=setTimeout(()=>{
  const p=kokBul();if(!p){kaydet();temizle();return}
  if(p.contains(document.activeElement)&&document.activeElement.closest('.brf-a')){veriDegisti();return} /* yazarken sayfa yenilenmez */
  if(!S.kirli)belgeAl();ciz();
 },250);
}
function open(){
 temizle();S=yeniDurum();belgeAl();const ok=render();
 B.abonelik(EK).forEach(y=>{const u=global.AppStore?.subscribe?.(y,veriDegisti);if(u)unsubs.push(u)});
 const boyut=()=>{if(kokBul())olcekUygula()},gizli=()=>{if(document.visibilityState==='hidden')kaydet()};
 global.addEventListener?.('resize',boyut);document.addEventListener('visibilitychange',gizli);unsubs.push(()=>global.removeEventListener?.('resize',boyut),()=>document.removeEventListener('visibilitychange',gizli));
 B.hazirla(EK).then(()=>global.KorukUzaktanTazele?.([TIP])).catch(e=>console.warn('[Brifing]',e?.message||e));
 return ok;
}
global.BrifingModule={open,render,ciz,kaydet,yazdir,word,durum:()=>S};
})(window);
