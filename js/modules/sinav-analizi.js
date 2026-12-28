/* Koruk Asistan — Sınav Analizi
 * Yazılı sınavın soru bazlı analizi: sınıf ve öğrenciler uygulamadan gelir, soruların kazanımı dersin yıllık planından seçilir,
 * öğrencinin toplam puanı girilince sorulara otomatik dağıtılır ya da soru puanları tek tek girilir; A4 rapor merkezi ReportEngine ile yazdırılır.
 * Tek sayfada beş sekme (core TURLER): genel, dil dersleri, Türkçe (70), dil ve Türkçe dinleme-konuşma.
 * Kayıtlar oy_sinavAnalizleri koleksiyonunda DeviceData/SyncEngine ile tutulur; her öğretmen kendi analizlerini görür. Mantık: sinav-analizi-core.js.
 */
(function(global){
'use strict';
if(global.SinavAnaliziModule)return;
const C=global.SinavAnaliziCore,B=global.SinifBaglam,P=global.YillikPlanCore;
if(!C||!B||!P)throw new Error('Sınav analizi için gerekli bileşenler yüklenmedi.');

const T='sinavAnalizleri';
const EK=['dersProgrami','dersListesi','sinavlar','yillikPlanTanimlari','yillikPlanBasliklari'];
const {rows,user,isManager,adBicimi,adSoyad,teacherId,egitimYili,duzeyOf}=B;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const tr=n=>String(n??'').replace('.',',');
const device=()=>global.DeviceData;
const toast=m=>global.toast?.(m);
const kok=()=>document.querySelector('[data-sa-page]');

let S=null,unsubs=[],zaman=0;
const katalog=new Map();
const tur=()=>C.TURLER[S.tur];

/* ── veri ── */
function siniflar(){
 const hepsi=B.siniflar().liste,tid=teacherId();
 const tum=rows('siniflar').map(c=>({id:String(c.id),ad:String(c.ad||c.sinifAdi||'').trim(),ogretmenId:String(c.sinifOgretmeniId||c.ogretmenId||'')})).filter(c=>c.ad)
  .sort((a,b)=>a.ad.localeCompare(b.ad,'tr',{numeric:true}));
 if(isManager()||!tid)return tum;
 const ders=new Set(rows('dersProgrami').filter(d=>String(d.ogretmenId||'')===tid).map(d=>P.key(d.sinif||d.sinifAdi)));
 const benim=tum.filter(c=>c.ogretmenId===tid||ders.has(P.key(c.ad)));
 return benim.length?benim:hepsi;
}
const sinif=()=>siniflar().find(c=>c.id===S.sinifId)||null;
const duzey=()=>duzeyOf(sinif()?.ad);
const ogrenciler=()=>S.sinifId?B.ogrencilerOf(S.sinifId):[];
function dersler(){
 const c=sinif(),tid=teacherId(),ad=new Map();
 const ekle=x=>{const s=String(x||'').trim();if(s&&!ad.has(P.dersAnahtari(s)))ad.set(P.dersAnahtari(s),s)};
 if(c){
  const prog=rows('dersProgrami').filter(d=>P.key(d.sinif||d.sinifAdi)===P.key(c.ad));
  const benim=prog.filter(d=>String(d.ogretmenId||'')===tid);
  (benim.length&&!isManager()?benim:prog).forEach(d=>ekle(d.ders||d.dersAdi));
 }
 if(!ad.size)rows('dersListesi').forEach(d=>ekle(d.ad));
 const uyar=x=>!tur().ders||tur().ders.test(P.key(x));
 if(tur().ders&&![...ad.values()].some(uyar))rows('dersListesi').forEach(d=>{if(uyar(d.ad))ekle(d.ad)});
 if(S.ders&&uyar(S.ders))ekle(S.ders);
 return[...ad.values()].filter(uyar).sort((a,b)=>a.localeCompare(b,'tr'));
}

/* ── yıllık plan ── */
function katalogYukle(n){
 if(!n||katalog.has(n))return;
 katalog.set(n,[]);
 global.fetch(`data/yillik-plan/${n}.json`,{cache:'no-cache'}).then(r=>r.ok?r.json():null).then(j=>{if(!j?.planlar?.length)return;katalog.set(n,j.planlar);if(kok()&&!kok().contains(document.activeElement))render()}).catch(()=>{});
}
function kazanimGruplari(){
 const n=duzey(),k=P.dersAnahtari(S.ders);if(!n||!k)return[];
 katalogYukle(n);
 const uygun=p=>p&&Number(p.seviye)===n&&P.dersAnahtari(p.dersAdi)===k;
 const yil=S.yil,sirala=(a,b)=>Number(b.egitimOgretimYili===yil)-Number(a.egitimOgretimYili===yil);
 const baslik=new Map(rows('yillikPlanBasliklari').map(h=>[String(h.id),P.baslikBilgisi(h.ad).key]));
 for(const p of[...rows('yillikPlanTanimlari').filter(uygun).sort(sirala),...(katalog.get(n)||[]).filter(uygun).sort(sirala)]){
  const g=C.planKazanimlari(p,x=>baslik.get(x)||String(x).replace(/^katalog_/,''));
  if(g.length)return g;
 }
 return[];
}

/* ── kayıt ── */
const belgeId=()=>[user().uid||'',...(S.tur==='genel'?[]:[S.tur]),S.sinifId,P.dersAnahtari(S.ders).replace(/[^a-z0-9]+/g,'-'),S.yil,S.donem,S.yazili].join('_').replace(/\//g,'-');
const kayitlilar=()=>rows(T).filter(r=>r.sahipUid===user().uid&&(r.tur||'genel')===S.tur).sort((a,b)=>String(b.guncelleme||'').localeCompare(String(a.guncelleme||'')));
function sinavTarihi(){
 const c=sinif();
 const x=rows('sinavlar').find(s=>P.dersAnahtari(s.ders)===P.dersAnahtari(S.ders)&&parseInt(s.donem,10)===S.donem&&parseInt(s.yaziliSirasi,10)===S.yazili
  &&String(s.siniflar||s.sinif||'').split(/[,;]+/).some(a=>P.key(a)===P.key(c?.ad)));
 return x?.tarih||'';
}
const bugun=()=>{const d=new Date();return`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
/* Sınıf, ders, dönem ve yazılı seçimine ait kayıt varsa açar; yoksa boş analiz hazırlar. */
function yukle(){
 kaydet();
 const d=S.sinifId&&S.ders?rows(T).find(r=>r.id===belgeId()):null;
 S.kayitli=!!d;S.kirli=false;
 S.sorular=d?d.sorular.map(s=>({puan:s.puan,kazanim:s.kazanim||''})):C.esitPuanlar(10).map(puan=>({puan,kazanim:''}));
 S.kayitlar=d?JSON.parse(JSON.stringify(d.kayitlar||{})):{};
 S.tarih=d?.tarih||sinavTarihi()||bugun();
 S.sinir=d?.sinir??tur().sinir;
 S.metin=d?.degerlendirme||'';
}
function degisti(){
 S.kirli=true;durumYaz('Kaydedilmedi');
 clearTimeout(zaman);zaman=setTimeout(kaydet,800);
}
function durumYaz(t){const e=kok()?.querySelector('[data-sa-durum]');if(e)e.textContent=t}
function kaydet(){
 clearTimeout(zaman);
 if(!S?.kirli||!S.sinifId||!S.ders||!user().uid)return;
 const adlar=new Map(ogrenciler().map(o=>[o.id,o])),kayitlar={};
 Object.entries(S.kayitlar).forEach(([id,k])=>{const o=adlar.get(id);kayitlar[id]={...k,ad:o?.ad||k.ad||'',no:o?.no||k.no||''}});
 const v={id:belgeId(),tur:S.tur,sahipUid:user().uid,ogretmenId:teacherId(),sinifId:S.sinifId,sinifAd:sinif()?.ad||'',ders:S.ders,yil:S.yil,donem:S.donem,yazili:S.yazili,
  tarih:S.tarih,sinir:S.sinir,sorular:S.sorular,kayitlar,degerlendirme:S.metin,guncelleme:new Date().toISOString()};
 S.kirli=false;S.kayitli=true;
 Promise.resolve(device().set(T,global.COL.sinavAnalizleri,v.id,v,{merge:false})).then(()=>durumYaz('Kaydedildi')).catch(e=>{console.warn('[Sınav analizi kayıt]',e);S.kirli=true;durumYaz('Kaydedilemedi')});
}

/* ── puanlar ── */
const kayit=id=>S.kayitlar[id]||(S.kayitlar[id]={p:[]});
function notVer(id,deger,yeniTohum=false){
 const k=kayit(id),n=C.sayi(deger);
 if(/^g$/i.test(String(deger).trim())){S.kayitlar[id]={girmedi:true,p:[]};return}
 delete k.girmedi;
 delete k.dagitildi;
 if(n===null){k.p=[];delete k.not;delete k.oto;return}
 if(yeniTohum||!k.tohum)k.tohum=`${id}:${Math.random().toString(36).slice(2,8)}`;
 k.not=Math.max(0,Math.min(C.toplam(S.sorular.map(s=>s.puan)),n));
 k.p=C.dagit(k.not,S.sorular.map(s=>s.puan),k.tohum);k.oto=true;
}
const satirToplami=k=>C.puanliMi(k)?C.toplam(k.p.slice(0,S.sorular.length)):null;
/* Soru sayısı ya da puanı değişince otomatik dağıtılan satırlar yeni puanlara göre yeniden dağıtılır. */
function yenidenDagit(){Object.values(S.kayitlar).forEach(k=>{if(k.oto&&!k.girmedi)k.p=C.dagit(k.not,S.sorular.map(s=>s.puan),k.tohum)})}
const analiz=()=>C.analiz(S.sorular,ogrenciler(),S.kayitlar,S.sinir,tur().beceri);
const puanMetni=k=>{const t=satirToplami(k);if(t===null)return'—';const p=C.sinavPuani(t,C.sayi(k.dinleme),C.sayi(k.konusma));return p===null?'—':tr(p)};

/* ── ekran ── */
const alan=(l,h)=>`<label class="ka-field"><span class="ka-field__label">${esc(l)}</span>${h}</label>`;
const secim=(k,l,deger)=>`<select class="ka-select" data-sa="${k}">${l.map(([v,a])=>`<option value="${esc(v)}"${String(v)===String(deger)?' selected':''}>${esc(a)}</option>`).join('')}</select>`;
function soruSatiri(s,i,gruplar){
 let secenek='';
 if(gruplar.length){
  const var_=gruplar.some(g=>g.ciktilar.includes(s.kazanim));
  secenek=`<select class="ka-select" data-sa-kazanim="${i}" aria-label="${i+1}. sorunun kazanımı"><option value="">— Kazanım seçin —</option>${gruplar.map(g=>`<optgroup label="${esc(g.tema||'Plan')}">${g.ciktilar.map(c=>`<option value="${esc(c)}"${c===s.kazanim?' selected':''}>${esc(c)}</option>`).join('')}</optgroup>`).join('')}${s.kazanim&&!var_?`<option value="${esc(s.kazanim)}" selected>${esc(s.kazanim)}</option>`:''}</select>${s.kazanim?`<small class="ka-muted">${esc(s.kazanim)}</small>`:''}`;
 }else secenek=`<input class="ka-input" type="text" data-sa-kazanim="${i}" value="${esc(s.kazanim)}" placeholder="Kazanım (elle yazın)" aria-label="${i+1}. sorunun kazanımı">`;
 return`<div class="ka-sa-soru"><b>${i+1}.</b><input class="ka-input ka-sa-puan" type="number" inputmode="decimal" min="0" max="100" value="${esc(s.puan)}" data-sa-puan="${i}" aria-label="${i+1}. sorunun puanı"><div class="ka-sa-kazanim">${secenek}</div></div>`;
}
function notTablosu(liste){
 const beceri=tur().beceri,tam=C.toplam(S.sorular.map(s=>s.puan));
 const bh=(o,k,a,ad)=>`<td><input class="ka-input ka-sa-not" type="number" inputmode="decimal" min="0" max="100" value="${esc(k?.[a]??'')}" data-sa-beceri="${a}" data-o="${esc(o.id)}" ${k?.girmedi?'disabled':''} aria-label="${esc(o.ad)} ${ad} notu"></td>`;
 const hucre=(o,k,i)=>`<td><input class="ka-input ka-sa-hucre" type="number" inputmode="decimal" min="0" max="${esc(S.sorular[i].puan)}" value="${esc(k?.p?.[i]??'')}" data-sa-hucre="${i}" data-o="${esc(o.id)}" ${k?.girmedi?'disabled':''} aria-label="${esc(o.ad)}, ${i+1}. soru"></td>`;
 const satir=o=>{
  const k=S.kayitlar[o.id],t=satirToplami(k);
  const sol=`<th class="ka-tm-name" scope="row"><span class="ka-tm-no">${esc(o.no)}</span> ${esc(o.ad)}</th>`;
  const top=`<td><input class="ka-input ka-sa-not" type="number" inputmode="decimal" min="0" max="${esc(tam)}" value="${esc(k?.girmedi?'':t??'')}" data-sa-not="${esc(o.id)}" ${k?.girmedi?'disabled':''} aria-label="${esc(o.ad)} toplam puanı"></td>`;
  const gir=`<td><input type="checkbox" data-sa-girmedi="${esc(o.id)}" ${k?.girmedi?'checked':''} aria-label="${esc(o.ad)} sınava girmedi"></td>`;
  const bec=beceri?`${bh(o,k,'dinleme','dinleme')}${bh(o,k,'konusma','konuşma')}<td data-sa-puani="${esc(o.id)}"><b>${k?.girmedi?'G':puanMetni(k)}</b></td>`:'';
  return`<tr>${sol}${top}${gir}${S.sorular.map((_,i)=>hucre(o,k,i)).join('')}${bec}</tr>`;
 };
 return`<div class="ka-sa-tablo"><table class="ka-tm-table"><thead><tr><th class="ka-tm-name">Öğrenci</th><th>${beceri?'Yazılı toplam':'Toplam puan'}</th><th>Girmedi</th>${S.sorular.map((s,i)=>`<th>S${i+1}<br><small>${tr(s.puan)}</small></th>`).join('')}${beceri?'<th>Dinleme</th><th>Konuşma</th><th>Sınav puanı</th>':''}</tr></thead><tbody>${liste.map(satir).join('')}</tbody></table></div>`;
}
function ozetHtml(){
 const a=analiz(),o=a.ozet;
 if(!o.giren)return'<p class="ka-muted">Puan girildikçe sonuçlar burada görünür.</p>';
 const k=(b,s)=>`<div><b>${b}</b><span>${s}</span></div>`;
 const bec=a.beceri?`${k(tr(a.beceri.yazili),'Yazılı ort.')}${k(tr(a.beceri.dinleme),'Dinleme ort.')}${k(tr(a.beceri.konusma),'Konuşma ort.')}`:'';
 return`<div class="ka-sa-ozet">${bec}${k(tr(o.ortalama),'Sınıf ortalaması')}${k('%'+tr(o.basari),'Başarı')}${k(tr(o.enYuksek),'En yüksek')}${k(tr(o.enDusuk),'En düşük')}</div>${a.eksik.length?`<p class="ka-muted">${a.eksik.length} öğrencinin puanı girilmedi; analize katılmıyor.</p>`:''}${a.beceriEksik.length?`<p class="ka-muted">${a.beceriEksik.length} öğrencinin dinleme ya da konuşma notu eksik; sınav puanı hesaplanmadı.</p>`:''}`;
}
function ozetYenile(){
 const e=kok()?.querySelector('[data-sa-ozet]');if(e)e.innerHTML=ozetHtml();
 const m=kok()?.querySelector('[data-sa-metin]');if(m&&!S.metin)m.value=C.degerlendirme(analiz(),S.sinir);
}
function render(yer=document.getElementById('v2ModuleRoot')){
 if(!yer||!S)return false;
 const y=global.scrollY,yatay=yer.querySelector('.ka-sa-tablo')?.scrollLeft||0;
 const liste=siniflar();
 if(!S.sinifId&&liste.length){S.sinifId=liste[0].id;S.ders=dersler()[0]||'';yukle()}
 else if(!S.ders&&S.sinifId&&dersler().length){S.ders=dersler()[0];yukle()}
 const d=dersler(),gruplar=kazanimGruplari(),ogr=ogrenciler(),kayitli=kayitlilar(),tam=C.toplam(S.sorular.map(s=>s.puan));
 const kart=(baslik,ic)=>`<article class="ka-card"><div class="ka-card__body ka-stack"><strong>${baslik}</strong>${ic}</div></article>`;
 const sekmeler=Object.entries(C.TURLER).map(([k,t])=>`<button type="button" role="tab" class="ka-tab${S.tur===k?' active':''}" aria-selected="${S.tur===k}" data-sa-sekme="${k}">${t.sekme}</button>`).join('');
 yer.innerHTML=`<section class="ka-sa-page" data-sa-page>
 <header class="ytt-head"><h2>Sınav Analizi</h2><nav class="ka-tabs ka-sa-sekmeler" role="tablist" aria-label="Analiz türü">${sekmeler}</nav><p class="ka-muted">${tur().beceri?'Sınav puanı: yazılı %50 + dinleme %25 + konuşma %25. Soru ve kazanım analizi yazılıdan yapılır.':'Yazılı sınavın soru ve kazanım analizi.'} <span data-sa-durum>${S.kayitli?'Kaydedildi':''}</span></p></header>
 ${kayitli.length?kart('Kayıtlı analizler',secim('ac',[['','— Seçin —'],...kayitli.map(r=>[r.id,`${r.sinifAd} · ${r.ders} · ${r.donem}. dönem ${r.yazili}. yazılı`])],S.kayitli?belgeId():'')):''}
 ${kart('Sınav',`<div class="ka-grid">${alan('Sınıf',secim('sinifId',liste.map(c=>[c.id,c.ad]),S.sinifId))}${alan('Ders',secim('ders',d.map(x=>[x,x]),S.ders))}${alan('Dönem',secim('donem',[[1,'1. Dönem'],[2,'2. Dönem']],S.donem))}${alan('Yazılı',secim('yazili',[[1,'1. Yazılı'],[2,'2. Yazılı'],[3,'3. Yazılı']],S.yazili))}${alan('Sınav tarihi',`<input class="ka-input" type="date" data-sa="tarih" value="${esc(S.tarih)}">`)}${alan('Başarı sınırı',`<input class="ka-input" type="number" min="0" max="100" data-sa="sinir" value="${esc(S.sinir)}">`)}</div>`)}
 ${kart('Sorular ve kazanımlar',`<div class="ka-grid">${alan('Soru sayısı',`<input class="ka-input" type="number" inputmode="numeric" min="1" max="40" data-sa="adet" value="${S.sorular.length}">`)}</div><small class="ka-muted">${gruplar.length?'Kazanımlar dersin yıllık planından gelir.':'Bu sınıf ve ders için yıllık plan bulunamadı. Planı Yıllık Plan sayfasına ekleyince kazanımlar buradan seçilir.'}</small>${S.sorular.map((s,i)=>soruSatiri(s,i,gruplar)).join('')}<small data-sa-tam class="ka-muted">Toplam ${tr(tam)} puan${tam===100?'':' · 100 olmalı'}</small>`)}
 ${kart('Puanlar',`<small class="ka-muted">Toplam puanı yazın, sorulara kendiliğinden dağıtılır; ya da soru puanlarını tek tek girin, toplam kendisi hesaplanır. Dağıtılan puanlar tahminidir, rapora da bu not düşülür.</small>
 <details><summary>Notları toplu yapıştır</summary><div class="ka-stack"><textarea class="ka-input" rows="5" data-sa-yapistir placeholder="${tur().beceri?'Her satıra okul numarası, yazılı, dinleme, konuşma:&#10;101 80 90 70':'Her satıra okul numarası ve toplam puan:&#10;101 85&#10;102 G'}"></textarea><button type="button" class="ka-btn ka-btn--secondary" data-sa-aktar>Notları aktar</button></div></details>
 ${Object.values(S.kayitlar).some(k=>k.oto&&!k.girmedi)?'<button type="button" class="ka-btn ka-btn--ghost" data-sa-dagit>Yeniden dağıt</button>':''}
 ${ogr.length?notTablosu(ogr):'<p class="ka-muted">Bu sınıfta kayıtlı öğrenci yok.</p>'}`)}
 ${kart('Sonuç',`<div data-sa-ozet>${ozetHtml()}</div>${alan('Genel değerlendirme (raporda görünür, değiştirebilirsiniz)',`<textarea class="ka-input" rows="6" data-sa-metin>${esc(S.metin||C.degerlendirme(analiz(),S.sinir))}</textarea>`)}<div class="ka-sa-eylem"><button type="button" class="ka-btn ka-btn--primary" data-sa-yazdir>Rapor: Yazdır / PDF</button>${S.kayitli?'<button type="button" class="ka-btn ka-btn--ghost" data-sa-sil>Bu analizi sil</button>':''}</div>`)}
 </section>`;
 baglan(yer);
 const t=yer.querySelector('.ka-sa-tablo');if(t)t.scrollLeft=yatay;
 if(y)global.scrollTo?.(0,y);
 return true;
}
function baglan(yer){
 const hepsi=(s,olay,fn)=>yer.querySelectorAll(s).forEach(e=>e.addEventListener(olay,()=>fn(e)));
 hepsi('[data-sa]','change',e=>{
  const k=e.dataset.sa,v=e.value;
  if(k==='ac'){const r=rows(T).find(x=>x.id===v);if(r){kaydet();Object.assign(S,{sinifId:r.sinifId,ders:r.ders,yil:r.yil,donem:r.donem,yazili:r.yazili});yukle();render()}return}
  if(k==='sinifId'||k==='ders'||k==='donem'||k==='yazili'){
   kaydet();S[k]=k==='donem'||k==='yazili'?Number(v):v;S.yil=egitimYili();
   if(k==='sinifId'&&!dersler().includes(S.ders))S.ders=dersler()[0]||'';
   yukle();render();return;
  }
  if(k==='tarih')S.tarih=v;
  else if(k==='sinir')S.sinir=Math.max(0,Math.min(100,C.sayi(v)??tur().sinir));
  else if(k==='adet'){const yeni=C.esitPuanlar(v);S.sorular=yeni.map((puan,i)=>({puan,kazanim:S.sorular[i]?.kazanim||''}));Object.values(S.kayitlar).forEach(x=>{if(x.p)x.p=x.p.slice(0,yeni.length)});yenidenDagit()}
  degisti();render();
 });
 hepsi('[data-sa-puan]','change',e=>{S.sorular[Number(e.dataset.saPuan)].puan=Math.max(0,C.sayi(e.value)??0);yenidenDagit();degisti();render()});
 hepsi('[data-sa-kazanim]','change',e=>{S.sorular[Number(e.dataset.saKazanim)].kazanim=e.value.trim();degisti();if(e.tagName==='SELECT')render();else ozetYenile()});
 hepsi('[data-sa-sekme]','click',e=>sekme(e.dataset.saSekme));
 hepsi('[data-sa-girmedi]','change',e=>{const id=e.dataset.saGirmedi;if(e.checked)S.kayitlar[id]={girmedi:true,p:[]};else delete S.kayitlar[id];degisti();render()});
 /* Yazarken tablo yeniden çizilmez (klavye kapanmasın); yalnız satır toplamı ve sonuçlar güncellenir. */
 hepsi('[data-sa-hucre]','input',e=>{
  const i=Number(e.dataset.saHucre),id=e.dataset.o,k=kayit(id),max=Number(S.sorular[i].puan)||0;
  let n=C.sayi(e.value);if(n!==null&&(n<0||n>max)){n=Math.max(0,Math.min(max,n));e.value=n;toast(`${i+1}. soru en fazla ${tr(max)} puan.`)}
  for(let j=0;j<S.sorular.length;j++)if(k.p[j]===undefined)k.p[j]=null;
  k.p[i]=n;k.not=C.toplam(k.p);if(k.oto){delete k.oto;k.dagitildi=true}const sp=yer.querySelector(`[data-sa-puani="${CSS.escape(id)}"] b`);if(sp)sp.textContent=puanMetni(k);
  const g=yer.querySelector(`[data-sa-not="${CSS.escape(id)}"]`);if(g)g.value=satirToplami(k)??'';
  degisti();ozetYenile();
 });
 hepsi('[data-sa-beceri]','input',e=>{
  const id=e.dataset.o,k=kayit(id);let n=C.sayi(e.value);if(n!==null&&(n<0||n>100)){n=Math.max(0,Math.min(100,n));e.value=n}
  if(n===null)delete k[e.dataset.saBeceri];else k[e.dataset.saBeceri]=n;
  const sp=yer.querySelector(`[data-sa-puani="${CSS.escape(id)}"] b`);if(sp)sp.textContent=puanMetni(k);degisti();ozetYenile();
 });
 hepsi('[data-sa-not]','change',e=>{const id=e.dataset.saNot,girilen=C.sayi(e.value),tam=C.toplam(S.sorular.map(s=>s.puan));if(girilen!==null&&(girilen<0||girilen>tam))toast(`Toplam puan 0 ile ${tr(tam)} arasında olmalı.`);notVer(id,e.value);const k=S.kayitlar[id];const sp=yer.querySelector(`[data-sa-puani="${CSS.escape(id)}"] b`);if(sp)sp.textContent=puanMetni(k);if(k?.not!==undefined)e.value=k.not;yer.querySelectorAll(`[data-sa-hucre][data-o="${CSS.escape(id)}"]`).forEach(h=>{h.value=k?.p?.[Number(h.dataset.saHucre)]??''});degisti();ozetYenile()});
 yer.querySelector('[data-sa-dagit]')?.addEventListener('click',()=>{Object.entries(S.kayitlar).forEach(([id,k])=>{if(k.oto&&!k.girmedi)notVer(id,k.not,true)});degisti();render()});
 yer.querySelector('[data-sa-aktar]')?.addEventListener('click',()=>{
  const{sonuc,eslesmeyen}=C.notlariAyikla(yer.querySelector('[data-sa-yapistir]').value,ogrenciler(),tur().beceri);
  Object.entries(sonuc).forEach(([id,v])=>{
   if(v.girmedi){notVer(id,'G');return}
   notVer(id,v.not);
   if(tur().beceri){const k=kayit(id);delete k.girmedi;k.dinleme=v.dinleme;k.konusma=v.konusma}
  });
  const n=Object.keys(sonuc).length;
  toast(`${n} öğrencinin notu aktarıldı.${eslesmeyen.length?` ${eslesmeyen.length} satır eşleşmedi.`:''}`);
  if(n){degisti();render()}
 });
 yer.querySelector('[data-sa-metin]')?.addEventListener('input',e=>{S.metin=e.target.value;degisti()});
 yer.querySelector('[data-sa-yazdir]')?.addEventListener('click',yazdir);
 yer.querySelector('[data-sa-sil]')?.addEventListener('click',async()=>{
  if(global.confirm&&!global.confirm('Bu sınav analizi silinsin mi?'))return;
  clearTimeout(zaman);S.kirli=false;
  try{await device().remove(T,global.COL.sinavAnalizleri,belgeId());yukle();S.kayitlar={};S.kayitli=false;render();toast('Analiz silindi.')}catch(e){toast('Silinemedi: '+(e?.message||e))}
 });
}

/* ── rapor ── */
/* Rapor stili: rapor motorunun !important tablo kurallarını geçmek için .ka-report ile başlar. Sayfalar .sa-sayfa ile belli yerde biter. */
const R='.ka-report .sa-r';
const STIL=[
`${R}{font-size:9pt;line-height:1.35}${R} *{-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important}`,
`${R} .sa-sayfa+.sa-sayfa{break-before:page;page-break-before:always}`,
`${R} .sa-blok,${R} tr{break-inside:avoid;page-break-inside:avoid}${R} h3{font-size:10.5pt;margin:4mm 0 1.5mm;padding:1.2mm 2.5mm;border-radius:1.5mm;background:#1f4e79;color:#fff;break-after:avoid}`,
`${R} table{width:100%;border-collapse:collapse;margin:0}${R} table th,${R} table td{border:.25mm solid #9aa9b8!important;padding:.9mm 1.1mm!important;text-align:center!important;vertical-align:middle!important}`,
`${R} table th{background:#dbe8f6!important;color:#12304f!important}${R} table td.sol{text-align:left!important}`,
`${R} .sa-kartlar{display:grid;grid-template-columns:repeat(4,1fr);gap:2mm;margin-top:3mm}${R} .sa-kart{border-radius:2mm;padding:2mm;text-align:center;color:#fff}${R} .sa-kart b{display:block;font-size:15pt;line-height:1.15}${R} .sa-kart span{font-size:7.5pt}`,
`${R} .k1{background:#1f4e79}${R} .k2{background:#1e7a46}${R} .k3{background:#6b3fa0}${R} .k4{background:#b03a5b}`,
`${R} .sa-graf{display:flex;align-items:stretch;gap:2mm;height:40mm}${R} .sa-graf>div{flex:1;display:flex;flex-direction:column;align-items:center;font-size:7.5pt;min-width:0}${R} .sa-graf .alan{flex:1;width:100%;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;border-bottom:.3mm solid #667}${R} .sa-graf i{display:block;width:68%;border-radius:1mm 1mm 0 0}`,
`${R} .sa-yatay{display:grid;grid-template-columns:44mm 1fr 14mm;gap:2mm;align-items:center;margin-bottom:1.4mm;font-size:8pt}${R} .sa-iz{background:#e9eef3;border-radius:1mm;height:4.2mm;overflow:hidden}${R} .sa-iz i{display:block;height:100%}`,
`${R} .cokiyi{background:#1e7a46!important;color:#fff!important}${R} .iyi{background:#2f74b5!important;color:#fff!important}${R} .orta{background:#f2b705!important;color:#1d1d1d!important}${R} .zayif{background:#c0392b!important;color:#fff!important}`,
`${R} table td.a-cokiyi{background:#cdebd8!important}${R} table td.a-iyi{background:#d6e6f7!important}${R} table td.a-orta{background:#fdeeb3!important}${R} table td.a-zayif{background:#f8d0cb!important}`,
`${R} .sa-halka{display:flex;align-items:center;gap:6mm}${R} .sa-halka svg{width:36mm;height:36mm}${R} .sa-anahtar div{margin:1mm 0}${R} .sa-anahtar i{display:inline-block;width:3.5mm;height:3.5mm;margin-right:1.5mm;border-radius:.6mm;vertical-align:-.5mm}`,
`${R} .sa-iki{display:grid;grid-template-columns:1fr 1fr;gap:4mm}${R} .sa-not{font-size:7.5pt;margin-top:1mm}${R} .sa-imza{display:flex;justify-content:space-between;text-align:center;margin-top:9mm;break-inside:avoid;break-before:avoid}${R} .sa-imza div{min-width:55mm}`
].join('');
const ton=y=>y>=85?'cokiyi':y>=70?'iyi':y>=50?'orta':'zayif';
const DILIM_TON=['zayif','orta','orta','iyi','cokiyi'];
function raporGovdesi(){
 const a=analiz(),o=a.ozet,e=C.ekAnaliz(a,S.sorular,S.sinir);
 const t=rows('ogretmenler').find(x=>String(x.id)===teacherId()),ogretmen=adBicimi(adSoyad(t)||user().adSoyad||user().ad||''),mudur=B.okulMuduru();
 const tablo=(bas,satirlar)=>`<table><thead><tr>${bas.map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody>${satirlar.map(r=>`<tr>${r.join('')}</tr>`).join('')}</tbody></table>`;
 const td=(v,c='')=>`<td${c?` class="${c}"`:''}>${v}</td>`,sol=v=>td(v,'sol');
 const blok=(bas,ic)=>`<div class="sa-blok"><h3>${bas}</h3>${ic}</div>`;
 const enCok=Math.max(1,...a.dagilim.map(d=>d.say));
 const graf=l=>`<div class="sa-graf">${l.map(([ad,yuzde,deger,renk])=>`<div><div class="alan"><span>${deger}</span><i class="${renk}" style="height:${Math.round(yuzde*.85)}%"></i></div><span>${ad}</span></div>`).join('')}</div>`;
 const yatay=(ad,yuzde)=>`<div class="sa-yatay sa-blok"><span>${ad}</span><span class="sa-iz"><i class="${ton(yuzde)}" style="width:${Math.max(0,Math.min(100,yuzde))}%"></i></span><b>%${tr(yuzde)}</b></div>`;
 const cevre=2*Math.PI*15,pay=o.giren?o.gecen/o.giren*cevre:0;
 const halka=`<div class="sa-halka"><svg viewBox="0 0 40 40" width="136" height="136" role="img" aria-label="Başarı oranı"><circle cx="20" cy="20" r="15" fill="none" stroke="#c0392b" stroke-width="8"/><circle cx="20" cy="20" r="15" fill="none" stroke="#1e7a46" stroke-width="8" stroke-dasharray="${pay.toFixed(2)} ${cevre.toFixed(2)}" transform="rotate(-90 20 20)"/><text x="20" y="22.5" text-anchor="middle" font-size="7" font-weight="700">%${Math.round(o.basari)}</text></svg><div class="sa-anahtar"><div><i class="cokiyi"></i>Başarılı: ${o.gecen}</div><div><i class="zayif"></i>Başarısız: ${o.kalan}</div><div>Ortalamanın üstünde: ${e.ustunde}</div><div>Ortalamanın altında: ${e.altinda}</div></div></div>`;
 const tarih=S.tarih?S.tarih.split('-').reverse().join('.'):'';
 const oto=a.giren.some(x=>S.kayitlar[x.id]?.oto||S.kayitlar[x.id]?.dagitildi),bec=a.beceri,n2=v=>v===null?'—':tr(v);
 const kart=(v,ad,c)=>`<div class="sa-kart ${c}"><b>${v}</b><span>${ad}</span></div>`;
 const kisa=m=>esc(m.length>60?m.slice(0,58).trim()+'…':m);
 const soruListe=l=>tablo(['Soru','Başarı %','Kazanım'],l.map(s=>[td(s.no),td(tr(s.basari),'a-'+ton(s.basari)),sol(kisa(s.kazanim||'—'))]));
 const zorKolay=e.zor.length?`${blok('En çok zorlanılan sorular',soruListe(e.zor))}${blok('En başarılı sorular',soruListe(e.kolay))}`:'';
 const sira=new Map(a.sirali.map((x,i)=>[x.id,i+1]));
 /* Stil gövdeyle birlikte gider: açık kalmış eski bir uygulama kabuğu rapor seçeneklerini değiştirse de kaybolmaz. */
 return`<style>${STIL}</style><div class="sa-r">
 <section class="sa-sayfa">
 ${tablo(['Sınıf','Ders','Sınav','Tarih','Öğretmen'],[[td(esc(sinif()?.ad)),td(esc(S.ders)),td(`${S.donem}. Dönem ${S.yazili}. Yazılı`),td(esc(tarih)),td(esc(ogretmen))]])}
 <div class="sa-kartlar sa-blok">${kart(tr(o.ortalama),'Sınıf ortalaması','k1')}${kart('%'+tr(o.basari),'Başarı oranı','k2')}${kart(tr(e.ortanca),'Ortanca','k3')}${kart(tr(o.sapma),'Standart sapma','k4')}</div>
 ${blok('Sınıfın başarı durumu',tablo(['Mevcut','Giren','Girmeyen','Başarılı','Başarısız','En yüksek','En düşük'],[[o.mevcut,o.giren,o.girmeyen,o.gecen,o.kalan,tr(o.enYuksek),tr(o.enDusuk)].map(v=>td(v))]))}
 ${bec?blok('Beceri ortalamaları',tablo(['Yazılı (%50)','Dinleme (%25)','Konuşma (%25)','Sınav puanı'],[[td(tr(bec.yazili)),td(tr(bec.dinleme)),td(tr(bec.konusma)),td(tr(o.ortalama))]])):''}
 <div class="sa-iki sa-blok"><div><h3>Başarılı / başarısız</h3>${halka}</div><div><h3>Puan dağılımı (öğrenci)</h3>${graf(a.dagilim.map((d,i)=>[d.ad,d.say/enCok*100,d.say,DILIM_TON[i]]))}</div></div>
 ${blok('Başarı düzeyleri',tablo(['Düzey','Puan','Öğrenci','Öğrenciler'],e.duzeyler.map(d=>[td(d.ad,d.ton),td(d.aralik),td(d.l.length),sol(d.l.map(x=>esc(x.ad)).join(', ')||'—')])))}
 ${blok('Genel değerlendirme',`<p>${esc(S.metin||C.degerlendirme(a,S.sinir))}</p>`)}
 </section>
 <section class="sa-sayfa">
 ${blok('Soru başarı oranları (%)',graf(a.soru.map(s=>['S'+s.no,s.basari,Math.round(s.basari),ton(s.basari)])))}
 <h3>Soru ve kazanım analizi</h3>
 ${tablo(['Soru','Kazanım','Puan','Ortalama','Başarı %','Tam puan','Sıfır','Ayırıcılık'],a.soru.map(s=>[td(s.no),sol(esc(s.kazanim||'—')),td(tr(s.puan)),td(tr(s.ortalama)),td(tr(s.basari),'a-'+ton(s.basari)),td(s.tam),td(s.sifir),td(s.ayiricilik===null?'—':`${tr(s.ayiricilik.toFixed(2))}<br>${C.ayiricilikAdi(s.ayiricilik)}`)]))}
 ${a.kazanimlar.length?'':zorKolay}
 </section>
 ${a.kazanimlar.length?`<section class="sa-sayfa">
 <h3>Kazanım başarısı</h3>${a.kazanimlar.map(k=>yatay(`${kisa(k.kazanim)} (S${k.sorular.join(', S')})`,k.basari)).join('')}
 ${zorKolay}
 <h3>Kazanım bazında destek gereken öğrenciler (%50 altı)</h3>
 ${tablo(['Kazanım','Sorular','Öğrenciler'],e.telafi.map(k=>[sol(esc(k.kazanim)),td(k.sorular.join(', ')),sol(k.ogrenciler.map(x=>esc(x.ad)).join(', ')||'Yok')]))}
 </section>`:''}
 <section class="sa-sayfa">
 <h3>Öğrenci puanları</h3>
 ${tablo(['No','Adı Soyadı',...a.soru.map(s=>'S'+s.no),...(bec?['Yazılı','Dinleme','Konuşma','Puan']:['Toplam']),'Sıra','Sonuç'],a.giren.map(x=>[td(esc(x.no)),sol(esc(x.ad)),...x.p.map((v,i)=>td(tr(v),'a-'+ton(a.soru[i].puan?v/a.soru[i].puan*100:0))),...(bec?[td(tr(x.toplam)),td(n2(x.dinleme)),td(n2(x.konusma))]:[]),td(`<b>${n2(x.puan)}</b>`,x.puan===null?'':'a-'+ton(x.puan)),td(sira.get(x.id)||'—'),td(x.puan===null?'—':x.gecti?'Başarılı':'Başarısız',x.puan===null?'':x.gecti?'cokiyi':'zayif')]))}
 <p class="sa-not">Hücre renkleri: yeşil 85 ve üzeri, mavi 70-84, sarı 50-69, kırmızı 50'nin altı (soru puanına oranla).${oto?' Soru puanları, sınav toplam notundan otomatik dağıtılmıştır.':''}</p>
 ${a.girmeyen.length?blok('Sınava girmeyen öğrenciler',tablo(['No','Adı Soyadı'],a.girmeyen.map(x=>[td(esc(x.no)),sol(esc(x.ad))]))):''}
 <div class="sa-imza"><div>${esc(ogretmen)}<br>Ders Öğretmeni</div><div>${esc(mudur)}<br>Okul Müdürü</div></div>
 </section></div>`;
}
function yazdir(){
 if(!analiz().ozet.giren){
  if(analiz().beceriEksik.length){toast('Dinleme ve konuşma notlarını girin.');return false}toast('Önce öğrenci puanlarını girin.');return false}
 if(!global.ReportEngine?.printReport){toast('Rapor motoru hazır değil.');return false}
 kaydet();
 const n=duzey(),baslik=`${S.yil} ${sinif()?.ad||''} ${S.ders} ${tur().beceri?'Yazılı, Dinleme ve Konuşma Sınav Analizi':'Sınav Analizi'}`;
 global.ReportEngine.printReport(baslik,raporGovdesi(),{fileName:`Sinav Analizi ${String(sinif()?.ad||'').replace(/\//g,'-')} ${S.ders} ${S.donem}-${S.yazili}`,yon:S.sorular.length>(tur().beceri?11:15)?'yatay':'dikey',akis:true,kenarBosluk:10,baslikHiza:'orta',tarihGoster:false,okulAdi:B.okulAdi(n),duzey:n,sablon:false});
 return true;
}

/* ── sekme ── sınıf, dönem ve yazılı seçimi korunur; ders sekmenin süzgecine uymuyorsa ilk uygun derse geçilir. */
function sekme(t){
 if(!C.TURLER[t]||t===S.tur)return;
 kaydet();S.tur=t;S.yil=egitimYili();
 if(!dersler().includes(S.ders))S.ders=dersler()[0]||'';
 yukle();render();
}

/* ── açılış ── */
function temizle(){unsubs.forEach(f=>{try{f()}catch(_){}});unsubs=[]}
async function hazirla(){
 await B.hazirla(EK);
 const SE=global.SyncEngine,col=global.COL?.sinavAnalizleri;if(!SE||!col)return;
 const uid=user().uid;
 SE.register(T,col,{query:q=>uid?q.where('sahipUid','==',uid):q});
 await SE.localHydrate([T]);SE.schedule?.(100);
 if(navigator.onLine)Promise.resolve(SE.sync?.([T],{force:true,full:true})).catch(e=>console.warn('[Sınav analizi eşitleme]',e?.message||e));
}
function open(t='genel'){
 kaydet();temizle();
 const T_=C.TURLER[t]?t:'genel';
 S={tur:T_,sinifId:'',ders:'',yil:egitimYili(),donem:(new Date().getMonth()>=1&&new Date().getMonth()<8)?2:1,yazili:1,sorular:C.esitPuanlar(10).map(puan=>({puan,kazanim:''})),kayitlar:{},tarih:bugun(),sinir:C.TURLER[T_].sinir,metin:'',kirli:false,kayitli:false};
 const ok=render();
 B.abonelik([...EK,T]).forEach(p=>{
  const u=global.AppStore?.subscribe?.(p,()=>{
   if(!kok()){kaydet();return temizle()}
   if(kok().contains(document.activeElement)||S.kirli)return;
   /* Senkronla gelen kayıt (başka cihazdan) ekrandakinin yerine geçer. */
   if(p===`data.${T}`&&S.sinifId)yukle();
   render();
  });
  if(u)unsubs.push(u);
 });
 hazirla().then(()=>{if(kok()&&!S.kirli){if(S.sinifId&&S.ders)yukle();render()}}).catch(e=>console.warn('[Sınav analizi]',e?.message||e));
 return ok;
}

global.SinavAnaliziModule={open,render,yazdir,raporGovdesi,kaydet};
})(window);
