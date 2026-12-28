/* Koruk Asistan — Teftişe Hazırlık (ilkokul ve ortaokul): MEB Teftiş Kurulu denetim rehberlerine göre kontrol listesi, sorumlu ve not takibi,
 * Denetim Kitabı ve klasör sırtlığı çıktısı. Yalnız yönetim kullanır; her madde ayrı belge olarak saklanır (oy_idariBilgiler/teftis-…, tur:'teftis'). */
(function(global){
'use strict';
if(global.TeftisModule)return;
const C=global.TeftisCore,B=global.SinifBaglam;
if(!C||!B)return;
const TIP='idariBilgiler';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const buyuk=v=>String(v||'').toLocaleUpperCase('tr');
let veri=null,S=null,unsubs=[],zaman=new Map();

async function veriYukle(){if(veri)return veri;const r=await fetch('data/teftis/maddeler.json?v=2');if(!r.ok)throw new Error('Denetim maddeleri yüklenemedi.');return veri=await r.json()}
const kokBul=()=>document.querySelector('#v2ModuleRoot [data-tft-page]');
const depo=()=>B.rows(TIP);
/* Okulda bulunan kademeler: sınıf düzeyleri ve kayıtlı okul adları; hiçbiri yoksa ikisi de sunulur. */
function kademeler(){
 const d=B.siniflar().liste.map(c=>B.duzeyOf(c.ad)),o=B.okulKaydi(),ad=String(o.okulAdi||o.ad||'').toLocaleLowerCase('tr');
 const l=Object.keys(C.KADEMELER).filter(k=>d.some(x=>k==='ilkokul'?x>=1&&x<=4:x>=5)||!!o[`${k}Adi`]||ad.includes(k));
 return l.length?l:Object.keys(C.KADEMELER);
}
function durum(){
 const yil=B.egitimYili(),kayit=C.kayitlar(depo(),yil,S.kademe),ayar={...(kayit[C.AYAR]?.secim||{}),...S.secim};
 /* Henüz gönderilmemiş yazmalar ekranda korunur. */
 for(const [id,v] of Object.entries(S.yerel[S.kademe]||{}))kayit[id]={...kayit[id],...v};
 const liste=C.maddeler(veri,S.kademe,ayar);
 return{yil,kayit,secim:ayar,liste,bolumler:C.bolumlu(veri,liste),ozet:C.ozet(liste,kayit)};
}
async function yaz(id,alanlar){
 const D=global.DeviceData,kol=global.COL?.[TIP];if(!D?.set||!kol){global.toast?.('Kayıt hazır değil; biraz sonra yeniden deneyin.');return}
 const yil=B.egitimYili(),kademe=S.kademe,belge=C.kimlik(yil,kademe,id),yerel=S.yerel[kademe]||(S.yerel[kademe]={});
 yerel[id]={...yerel[id],...alanlar};
 try{await D.set(TIP,kol,belge,{tur:'teftis',yil,kademe,maddeId:id,...alanlar,guncelleyen:String(B.user().adSoyad||B.user().ad||''),kayitZamani:new Date().toISOString()},{merge:true})}
 catch(e){console.error('[Teftis/kayıt]',e);global.toast?.('Kaydedilemedi: '+(e?.message||e))}
}
const baglantiHtml=ids=>(ids||[]).map(id=>{const t=global.AppNav?.tool?.(id);return t&&global.AppNav.toolAllowed(t)?`<button type="button" class="ka-btn ka-btn--ghost ka-btn--sm" data-tft-ac="${esc(id)}">${esc(t.label)} →</button>`:''}).join('');
function maddeHtml(m,no,k={}){
 return`<li class="tft-madde" data-tft-madde="${m.id}">
 <label class="tft-soru"><input type="checkbox" data-tft-hazir ${k.hazir?'checked':''}><span><b>${no}.</b> ${esc(m.s)}</span></label>
 <details class="tft-ayrinti"${S.acik.has(m.id)?' open':''}><summary>${esc([k.sorumlu||'Sorumlu atanmadı',k.not?'notlu':''].filter(Boolean).join(' · '))}</summary>
  <p class="ka-muted"><b>Bakılacak belge:</b> ${esc(m.e)}</p>
  <p class="ka-muted"><b>Dayanak:</b> ${esc(m.d)}</p>
  <label class="ka-field"><span class="ka-field__label">Sorumlu <small class="ka-muted">(öneri: ${esc(m.r)})</small></span><input class="ka-input" list="tft-kisiler" data-tft-sorumlu value="${esc(k.sorumlu||'')}" placeholder="Ad soyad"></label>
  <label class="ka-field"><span class="ka-field__label">Not / eksik</span><textarea class="ka-textarea" rows="2" data-tft-not>${esc(k.not||'')}</textarea></label>
  <div class="tft-bag">${baglantiHtml(m.u)}</div>
 </details></li>`;
}
function ilerlemeYaz(d=durum()){
 const p=kokBul();if(!p)return;
 p.querySelector('[data-tft-ilerleme]').innerHTML=`<progress max="${d.ozet.toplam}" value="${d.ozet.hazir}"></progress><span><b>${d.ozet.hazir} / ${d.ozet.toplam}</b> madde hazır (%${d.ozet.yuzde})</span>`;
 for(const b of d.bolumler){const e=p.querySelector(`[data-tft-say="${b.id}"]`);if(e)e.textContent=`${C.ozet(b.liste,d.kayit).hazir}/${b.liste.length}`}
}
function ciz(){
 const p=kokBul();if(!p||!veri)return;
 /* Yazı yazılırken liste yeniden kurulmaz. */
 if(p.contains(document.activeElement)&&/^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName)&&document.activeElement.type!=='checkbox'){ilerlemeYaz();return}
 const d=durum(),ks=kademeler();
 p.querySelector('[data-tft-kademe]').innerHTML=ks.length>1?ks.map(k=>`<button type="button" role="tab" class="ka-tab${k===S.kademe?' is-active':''}" aria-selected="${k===S.kademe}" data-tft-k="${k}">${C.KADEMELER[k]}</button>`).join(''):`<b>${C.KADEMELER[S.kademe]} · ${d.yil}</b>`;
 p.querySelector('[data-tft-secim]').innerHTML=C.SECENEKLER.map(([id,ad])=>`<label class="tft-secim"><input type="checkbox" data-tft-sec="${id}" ${d.secim[id]?'checked':''}> ${ad}</label>`).join('');
 p.querySelector('#tft-kisiler').innerHTML=[...new Set(B.rows('ogretmenler').map(t=>B.adBicimi(B.adSoyad(t))).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'tr')).map(a=>`<option value="${esc(a)}">`).join('');
 p.querySelector('[data-tft-liste]').innerHTML=d.bolumler.map(b=>`<details class="ka-card tft-bolum" data-tft-bolum="${b.id}"${S.bolum.has(b.id)?' open':''}><summary><span>${b.no}. ${esc(b.ad)}</span><small data-tft-say="${b.id}"></small></summary><ol>${b.liste.map((m,i)=>maddeHtml(m,i+1,d.kayit[m.id])).join('')}</ol></details>`).join('');
 ilerlemeYaz(d);
}
function ac(id){const t=global.AppNav?.tool?.(id);if(t)global.ShellUI?.routeModule?.(t.route,{page:t.page,title:t.label})}
function baglan(p){
 p.addEventListener('click',e=>{
  const x=e.target.closest('button');if(!x)return;const d=x.dataset;
  if(d.tftK){S.kademe=d.tftK;S.secim={};ciz()}
  else if(d.tftAc)ac(d.tftAc);
  else if('tftKitap' in d)yazdir('kitap').catch(hata);
  else if('tftSirt' in d)yazdir('sirt').catch(hata);
 });
 p.addEventListener('change',e=>{
  const x=e.target,id=x.closest('[data-tft-madde]')?.dataset.tftMadde;
  if('tftSec' in x.dataset){S.secim={...durum().secim,[x.dataset.tftSec]:x.checked};yaz(C.AYAR,{secim:S.secim});ciz()}
  else if(!id)return;
  else if('tftHazir' in x.dataset){yaz(id,{hazir:x.checked});ilerlemeYaz()}
  else{const alan='tftSorumlu' in x.dataset?'sorumlu':'not';yaz(id,{[alan]:x.value.trim()});const k=durum().kayit[id]||{};x.closest('details').querySelector('summary').textContent=[k.sorumlu||'Sorumlu atanmadı',k.not?'notlu':''].filter(Boolean).join(' · ')}
 });
 p.addEventListener('toggle',e=>{const x=e.target,kume=x.dataset.tftBolum?S.bolum:x.classList.contains('tft-ayrinti')?S.acik:null;if(!kume)return;const id=x.dataset.tftBolum||x.closest('[data-tft-madde]').dataset.tftMadde;x.open?kume.add(id):kume.delete(id)},true);
}
const hata=e=>{console.error('[Teftis]',e);global.toast?.(e?.message||'Çıktı hazırlanamadı.')};

/* ── çıktılar ── */
const STIL=`<style>
.ka-report .tft-r{font-size:10pt;color:#111}
.ka-report .tft-kapak{display:flex;flex-direction:column;justify-content:center;align-items:center;gap:8mm;height:230mm;text-align:center;break-after:page;page-break-after:always}
.ka-report .tft-kapak h1{font-size:26pt;margin:0}.ka-report .tft-kapak h2{font-size:15pt;margin:0}
.ka-report .tft-r h3{font-size:11.5pt;margin:5mm 0 2mm;break-after:avoid;page-break-after:avoid}
.ka-report .tft-r table{width:100%;border-collapse:collapse;table-layout:fixed}
.ka-report .tft-r th,.ka-report .tft-r td{border:1px solid #555;padding:1.2mm 1.6mm;vertical-align:top;overflow-wrap:anywhere;text-align:left}
.ka-report .tft-r th{background:#e8eef6}.ka-report .tft-r tr{break-inside:avoid;page-break-inside:avoid}
.ka-report .tft-r .o{text-align:center}
.ka-report .tft-imza{margin:12mm 0 0 auto;width:65mm;text-align:center;break-inside:avoid;page-break-inside:avoid}
.ka-report .tft-sirtlar{display:flex;gap:6mm;justify-content:center;break-inside:avoid;page-break-inside:avoid;break-after:page;page-break-after:always}
.ka-report .tft-sirtlar:last-child{break-after:auto;page-break-after:auto}
.ka-report .tft-sirt{width:52mm;height:250mm;border:1.5px solid #111;display:flex;flex-direction:column;align-items:center;justify-content:space-between;padding:5mm 2mm;box-sizing:border-box;text-align:center;color:#111}
.ka-report .tft-sirt i{font-style:normal;font-size:30pt;font-weight:800}
.ka-report .tft-sirt b{writing-mode:vertical-rl;transform:rotate(180deg);font-size:17pt;line-height:1.25;max-height:170mm}
.ka-report .tft-sirt small{font-size:9pt}
</style>`;
const tablo=(basliklar,genislik,satirlar,orta=[])=>`<table><colgroup>${genislik.map(g=>`<col style="width:${g}%">`).join('')}</colgroup><thead><tr>${basliklar.map(b=>`<th>${b}</th>`).join('')}</tr></thead><tbody>${satirlar.map(r=>`<tr>${r.map((h,i)=>`<td${orta.includes(i)?' class="o"':''}>${h}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
function kitapHtml(d,okul){
 const k=id=>d.kayit[id]||{},eksik=d.bolumler.flatMap(b=>b.liste.map((m,i)=>({b,m,no:`${b.no}.${i+1}`}))).filter(x=>!k(x.m.id).hazir&&k(x.m.id).not),mudur=B.okulMuduru();
 return`<div class="tft-r">${STIL}
 <div class="tft-kapak"><h2>${esc(buyuk(okul))}</h2><h1>DENETİM KİTABI</h1><h2>${d.yil} EĞİTİM-ÖĞRETİM YILI</h2><p>Teftişe hazırlık: ${d.ozet.hazir} / ${d.ozet.toplam} madde hazır (%${d.ozet.yuzde})</p></div>
 <h3>DOSYA LİSTESİ VE GÖREV DAĞILIMI</h3>
 ${tablo(['No','Dosya / konu','Sorumlular','Hazır'],[7,45,36,12],d.bolumler.map(b=>[b.no,esc(b.ad),esc([...new Set(b.liste.map(m=>k(m.id).sorumlu).filter(Boolean))].join(', ')),`${C.ozet(b.liste,d.kayit).hazir}/${b.liste.length}`]),[0,3])}
 ${d.bolumler.map(b=>`<h3>${b.no}. ${esc(buyuk(b.ad))}</h3>${tablo(['No','Kontrol edilecek husus','Belge / dayanak','Var','Sorumlu ve açıklama'],[7,38,28,6,21],b.liste.map((m,i)=>{const x=k(m.id);return[`${b.no}.${i+1}`,esc(m.s),`${esc(m.e)}<br><small>${esc(m.d)}</small>`,x.hazir?'✓':'',esc(x.sorumlu||'')+(x.not?`<br><small>${esc(x.not)}</small>`:'')]}),[0,3])}`).join('')}
 ${eksik.length?`<h3>EKSİKLİK GİDERME PLANI</h3>${tablo(['No','Eksik husus','Yapılacak iş','Sorumlu','Hedef tarih'],[7,38,27,17,11],eksik.map(x=>[x.no,esc(x.m.s),esc(k(x.m.id).not||''),esc(k(x.m.id).sorumlu||''),'']),[0])}`:''}
 <div class="tft-imza">${esc(mudur)}<br>Okul Müdürü</div></div>`;
}
function sirtHtml(d,okul){
 const l=d.bolumler,sayfa=[];for(let i=0;i<l.length;i+=3)sayfa.push(l.slice(i,i+3));
 return`<div class="tft-r">${STIL}${sayfa.map(s=>`<div class="tft-sirtlar">${s.map(b=>`<div class="tft-sirt"><small>${esc(buyuk(okul))}</small><b>${esc(buyuk(b.ad))}</b><div><i>${b.no}</i><br><small>${d.yil}</small></div></div>`).join('')}</div>`).join('')}</div>`;
}
async function yazdir(tur){
 if(!global.ReportEngine?.printReport)throw new Error('Rapor motoru hazır değil.');
 const d=durum(),duzey=S.kademe==='ortaokul'?5:1,okul=B.okulAdi(duzey),sirt=tur==='sirt',ad=sirt?'Klasör Sırtlıkları':'Denetim Kitabı';
 return global.ReportEngine.printReport(ad,sirt?sirtHtml(d,okul):kitapHtml(d,okul),{fileName:`${d.yil} ${C.KADEMELER[S.kademe]} ${ad}`,yon:'dikey',logoGoster:false,tarihGoster:false,baslikGoster:false,okulAdi:' ',duzey,akis:true,kenarBosluk:10,ozellestirilebilir:false,sablon:false});
}

function render(kok=document.getElementById('v2ModuleRoot')){
 if(!kok)return false;
 kok.innerHTML=`<section class="tft-page" data-tft-page>
 <header><h2>Teftişe Hazırlık</h2><p class="ka-muted">MEB Teftiş Kurulu denetim rehberlerine göre hazırlık listesi. Hazır olanı işaretleyin, sorumlu ve not ekleyin.</p></header>
 <div class="tft-kademe" role="tablist" aria-label="Kademe" data-tft-kademe></div>
 <div class="tft-secimler" data-tft-secim></div>
 <div class="tft-ilerleme" data-tft-ilerleme></div>
 <div class="tft-eylem"><button type="button" class="ka-btn ka-btn--primary" data-tft-kitap>Denetim Kitabı</button><button type="button" class="ka-btn ka-btn--secondary" data-tft-sirt>Klasör Sırtlıkları</button></div>
 <datalist id="tft-kisiler"></datalist>
 <div class="tft-liste" data-tft-liste><p class="ka-muted">Maddeler yükleniyor…</p></div>
 </section>`;
 baglan(kokBul());return true;
}
function temizle(){unsubs.forEach(f=>{try{f()}catch(_){}});unsubs=[]}
function open(){
 temizle();S={kademe:kademeler()[0],secim:{},yerel:{},bolum:new Set(),acik:new Set()};
 const ok=render(),yenile=()=>{if(!kokBul())return temizle();if(!kademeler().includes(S.kademe))S.kademe=kademeler()[0];ciz()};
 B.abonelik([TIP]).forEach(y=>{const u=global.AppStore?.subscribe?.(y,yenile);if(u)unsubs.push(u)});
 veriYukle().then(async()=>{yenile();await B.hazirla([TIP]);yenile();if(navigator.onLine)try{await global.SyncEngine?.pull?.([TIP],{force:true})}catch(e){console.warn('[Teftis/cek]',e?.message||e)}yenile()}).catch(hata);
 return ok;
}
global.TeftisModule={open,render,ciz,yazdir,durum,kitapHtml,sirtHtml};
})(window);
