/* Koruk Asistan — TYMM Etkinlik Ölçekleri (TYMM Ölçekleri sayfasının sekmesi)
 * Ders kitabındaki etkinliğin ölçeği bir kez tanımlanır (maddeler yapıştırılır), sınıfa uygulanır ve yazdırılır.
 * Türler: kontrol listesi, analitik ve bütüncül puanlama anahtarı, gözlem formu.
 * Tanımlar ve puanlar oy_tymmOlcekleri koleksiyonunda (kayit: etkinlik-tanim / etkinlik-puan) tutulur; her öğretmen kendininkini görür.
 */
(function(global){
'use strict';
if(global.TymmEtkinlik)return;

const T='tymmOlcekleri';
const TURLER={
 kontrol:{ad:'Kontrol Listesi',dereceler:['Evet','Hayır'],ipucu:'Her satıra bir ölçüt yazın.'},
 analitik:{ad:'Analitik Dereceli Puanlama Anahtarı',dereceler:['Geliştirilmeli','Kısmen Yeterli','Yeterli'],ipucu:'Her satıra bir ölçüt. Düzey açıklaması da yazacaksanız | ile ayırın: Ölçüt | 1. düzey | 2. düzey | 3. düzey'},
 butuncul:{ad:'Bütüncül Dereceli Puanlama Anahtarı',dereceler:['Geliştirilmeli','Kısmen Yeterli','Yeterli','Çok Yeterli'],ipucu:'Her satıra bir düzeyin açıklaması, 1. düzeyden 4. düzeye doğru.'},
 gozlem:{ad:'Gözlem Formu',dereceler:['Hiçbir zaman','Bazen','Sıklıkla','Her zaman'],ipucu:'Her satıra bir gözlenecek davranış yazın.'}
};
const EN_COK=30;

/* ── saf mantık ── */
/* Yapıştırılan metinden ölçütler: baştaki sıra numarası ve madde imi atılır. */
function olcutAyikla(metin){
 return String(metin||'').split('\n').map(s=>s.replace(/^\s*(?:\d{1,2}\s*[.)-]|[-•*▪●])\s*/,'').trim()).filter(Boolean).slice(0,EN_COK)
  .map(s=>{const [ad,...d]=s.split('|').map(x=>x.trim());return d.length?{metin:ad,duzeyler:d}:{metin:ad}}).filter(o=>o.metin);
}
const olcutMetni=l=>(l||[]).map(o=>[o.metin,...(o.duzeyler||[])].join(' | ')).join('\n');
/* Bütüncül anahtarda öğrenciye tek puan verilir; diğerlerinde her ölçüte ayrı. */
const haneSayisi=t=>t.tur==='butuncul'?1:t.olcutler.length;
const derece=t=>TURLER[t.tur].dereceler.length;
/* Hücre rengi 1–4 puan paletinden: kontrol listesinde Evet en iyi, Hayır en zayıf renk. */
const renk=(t,v)=>t.tur==='kontrol'?[0,4,1][v]||0:v;
/* Puan kaydı öğrenci başına kısa metin: her hane bir ölçüt (0 boş). */
const hane=(s,i)=>Number(String(s||'')[i])||0;
function haneYaz(s,i,v,n){const a=Array.from({length:n},(_,k)=>hane(s,k));a[i]=v;return a.some(x=>x)?a.join(''):''}
function sonuc(t,s){
 const n=haneSayisi(t),d=Array.from({length:n},(_,i)=>hane(s,i)),dolu=d.filter(x=>x).length;
 if(!dolu)return'';
 if(t.tur==='kontrol')return`Evet ${d.filter(x=>x===1).length}/${n}`;
 const top=d.reduce((a,b)=>a+b,0);
 return`${top}/${n*derece(t)}`;
}

/* ── ekran ── */
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const B=()=>global.SinifBaglam;
const rows=t=>B().rows(t);
const toast=m=>global.toast?.(m);
const uid=()=>B().user().uid||'';
const S={view:'liste',id:'',sinifId:'',doc:null,taslak:null,dirty:false};
let kutu=null,zaman=0;
const bugun=()=>{const d=new Date();return`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
const tanimlar=()=>rows(T).filter(r=>r.kayit==='etkinlik-tanim'&&r.sahipUid===uid()&&TURLER[r.tur]).sort((a,b)=>(a.sinif-b.sinif)||String(a.ders).localeCompare(String(b.ders),'tr')||String(a.ad).localeCompare(String(b.ad),'tr'));
const tanim=()=>tanimlar().find(r=>r.id===S.id)||null;
function siniflar(t){
 const tum=B().siniflar().liste,uyan=rows('siniflar').filter(c=>B().duzeyOf(c.ad||c.sinifAdi)===Number(t.sinif)).map(c=>String(c.id));
 const benim=tum.filter(c=>uyan.includes(String(c.id)));
 const liste=benim.length?benim:rows('siniflar').filter(c=>uyan.includes(String(c.id))).map(c=>({id:String(c.id),ad:c.ad||c.sinifAdi}));
 return liste.sort((a,b)=>String(a.ad).localeCompare(String(b.ad),'tr',{numeric:true}));
}
const ogrenciler=()=>S.sinifId?B().ogrencilerOf(S.sinifId):[];
const belgeId=(tid,sid)=>['etk',uid(),tid,sid].join('.').replace(/\//g,'-');
function puanBelgesi(){
 const id=belgeId(S.id,S.sinifId),d=rows(T).find(r=>r.id===id);
 return d?JSON.parse(JSON.stringify(d)):{id,kayit:'etkinlik-puan',sahipUid:uid(),tanimId:S.id,sinifId:S.sinifId,tarih:bugun(),puanlar:{}};
}
const yaz=d=>Promise.resolve(global.DeviceData.set(T,global.COL.tymmOlcekleri,d.id,d,{merge:false}));
function kaydet(){
 clearTimeout(zaman);
 if(!S.dirty||!S.doc)return;
 S.dirty=false;S.doc.guncelleme=new Date().toISOString();
 yaz(JSON.parse(JSON.stringify(S.doc))).then(()=>durum('Kaydedildi')).catch(e=>{console.warn('[TYMM etkinlik]',e);S.dirty=true;durum('Kaydedilemedi')});
}
function degisti(){S.dirty=true;durum('Kaydedilmedi');clearTimeout(zaman);zaman=setTimeout(kaydet,800)}
function durum(t){const e=kutu?.querySelector('[data-te-durum]');if(e)e.textContent=t}

const alan=(l,h)=>`<label class="ka-field"><span class="ka-field__label">${esc(l)}</span>${h}</label>`;
const dugme=(a,m,tur='secondary',ek='')=>`<button type="button" class="ka-btn ka-btn--${tur}" data-te="${a}" ${ek}>${m}</button>`;
function listeHtml(){
 const l=tanimlar();
 const kartlar=l.map(t=>`<button type="button" class="ka-tm-course" data-te="ac" data-id="${esc(t.id)}"><strong>${esc(t.ad)}</strong><small>${esc(t.sinif)}. sınıf · ${esc(t.ders)}${t.sayfa?` · s. ${esc(t.sayfa)}`:''}</small><small>${TURLER[t.tur].ad}</small></button>`).join('');
 return`<p class="ka-muted">Ders kitabındaki etkinliğin ölçeğini bir kez ekleyin, istediğiniz şubeye uygulayıp yazdırın.</p>
 <div class="ka-tm-actions">${dugme('yeni','Yeni ölçek ekle','primary')}</div>
 ${l.length?`<div class="ka-tm-courses">${kartlar}</div>`:'<p class="ka-tm-empty">Henüz etkinlik ölçeği eklemediniz.</p>'}`;
}
function formHtml(){
 const t=S.taslak,sec=(k,l,v)=>`<select class="ka-input" data-te-alan="${k}">${l.map(([a,b])=>`<option value="${a}"${String(a)===String(v)?' selected':''}>${b}</option>`).join('')}</select>`;
 const gir=(k,v,ph='')=>`<input class="ka-input" type="text" data-te-alan="${k}" value="${esc(v)}" placeholder="${esc(ph)}" autocomplete="off">`;
 return`<article class="ka-card"><div class="ka-card__body ka-stack"><strong>${S.id?'Ölçeği düzenle':'Yeni etkinlik ölçeği'}</strong>
 ${alan('Ölçek adı',gir('ad',t.ad,'Etkinliğin adı'))}
 <div class="ka-grid">${alan('Tür',sec('tur',Object.entries(TURLER).map(([k,v])=>[k,v.ad]),t.tur))}${alan('Sınıf düzeyi',sec('sinif',Array.from({length:12},(_,i)=>[i+1,`${i+1}. sınıf`]),t.sinif))}${alan('Ders',gir('ders',t.ders,'Sosyal Bilgiler'))}${alan('Ders kitabı sayfası',gir('sayfa',t.sayfa))}</div>
 ${alan('Ölçütler',`<textarea class="ka-input" rows="10" data-te-alan="metin">${esc(t.metin)}</textarea>`)}
 <small class="ka-muted">${TURLER[t.tur].ipucu}</small>
 <div class="ka-tm-actions">${dugme('tanim-kaydet','Kaydet','primary')}${dugme('vazgec','Vazgeç')}${S.id?dugme('tanim-sil','Ölçeği sil','ghost'):''}</div></div></article>`;
}
function olcekTablosu(t){
 const d=TURLER[t.tur].dereceler;
 if(t.tur==='butuncul')return`<ol>${t.olcutler.map(o=>`<li>${esc(o.metin)}</li>`).join('')}</ol>`;
 return`<ol>${t.olcutler.map(o=>`<li>${esc(o.metin)}${o.duzeyler?`<br><small class="ka-muted">${o.duzeyler.map((x,i)=>`${i+1}) ${esc(x)}`).join(' · ')}</small>`:''}</li>`).join('')}</ol><p class="ka-muted">${t.tur==='kontrol'?'E: Evet, H: Hayır':d.map((x,i)=>`${i+1}: ${x}`).join(' · ')}</p>`;
}
const degerler=t=>TURLER[t.tur].dereceler.map((ad,i)=>[i+1,t.tur==='kontrol'?ad[0]:String(i+1)]);
function puanTablosu(t,l){
 const n=haneSayisi(t),opt=v=>degerler(t).map(([x,a])=>`<option value="${x}"${x===v?' selected':''}>${a}</option>`).join('');
 const bas=t.tur==='butuncul'?['Puan']:t.olcutler.map((_,i)=>i+1);
 return`<div class="ka-tm-scroll" data-te-kaydir><table class="ka-tm-table"><thead><tr><th class="ka-tm-name">Öğrenci</th>${bas.map((b,i)=>`<th>${b}<br><select class="ka-tm-cell" data-te-sutun="${i}" aria-label="${b}: herkese aynı puanı ver"><option value="">⚡</option>${opt(0)}<option value="0">Boşalt</option></select></th>`).join('')}<th>Sonuç</th></tr></thead><tbody>${l.map(o=>`<tr><th class="ka-tm-name" scope="row"><span class="ka-tm-no">${esc(o.no)}</span> ${esc(o.ad)}</th>${Array.from({length:n},(_,i)=>{const v=hane(S.doc.puanlar[o.id],i);return`<td><select class="ka-tm-cell" data-p="${renk(t,v)}" data-te-hucre="${i}" data-o="${esc(o.id)}" aria-label="${esc(o.ad)}, ${i+1}. ölçüt"><option value="0"></option>${opt(v)}</select></td>`}).join('')}<td data-te-sonuc="${esc(o.id)}"><b>${sonuc(t,S.doc.puanlar[o.id])}</b></td></tr>`).join('')}</tbody></table></div>`;
}
function uygulaHtml(t){
 const sl=siniflar(t),l=ogrenciler();
 return`<div class="ka-tm-actions">${dugme('geri','← Ölçekler')}${dugme('duzenle','Düzenle','ghost')}</div>
 <article class="ka-card"><div class="ka-card__body ka-stack"><strong>${esc(t.ad)}</strong><small class="ka-muted">${esc(t.sinif)}. sınıf · ${esc(t.ders)} · ${TURLER[t.tur].ad}${t.sayfa?` · s. ${esc(t.sayfa)}`:''} <span data-te-durum></span></small>
 <details><summary>Ölçütler</summary>${olcekTablosu(t)}</details>
 ${sl.length?`<div class="ka-grid">${alan('Şube',`<select class="ka-input" data-te-sinif>${sl.map(c=>`<option value="${esc(c.id)}"${String(c.id)===S.sinifId?' selected':''}>${esc(c.ad)}</option>`).join('')}</select>`)}${alan('Çıktıdaki tarih',`<input class="ka-input" type="date" data-te-tarih value="${esc(S.doc?.tarih||'')}">`)}</div>`:`<p class="ka-muted">${esc(t.sinif)}. sınıf şubesi bulunamadı.</p>`}
 ${S.doc&&l.length?puanTablosu(t,l):(sl.length?'<p class="ka-muted">Bu şubede kayıtlı öğrenci yok.</p>':'')}
 <div class="ka-tm-actions">${S.doc&&l.length?dugme('yaz-ogrenci','Her öğrenciye ölçek','primary')+dugme('yaz-cizelge','Sınıf çizelgesi'):''}${dugme('yaz-bos','Boş ölçek')}</div></div></article>`;
}
function ciz(){
 if(!kutu)return;
 const x=kutu.querySelector('[data-te-kaydir]')?.scrollLeft||0,y=global.scrollY;
 let t=S.view==='uygula'?tanim():null;
 if(S.view==='uygula'&&!t)S.view='liste';
 if(t){
  const sl=siniflar(t);
  if(!sl.some(c=>String(c.id)===S.sinifId)){kaydet();S.sinifId=sl[0]?String(sl[0].id):'';S.doc=S.sinifId?puanBelgesi():null}
 }
 kutu.innerHTML=S.view==='form'?formHtml():t?uygulaHtml(t):listeHtml();
 const k=kutu.querySelector('[data-te-kaydir]');if(k)k.scrollLeft=x;
 if(y)global.scrollTo?.(0,y);
}

/* ── olaylar ── */
function ac(id){kaydet();S.id=id;S.view='uygula';S.sinifId='';S.doc=null;ciz();global.scrollTo?.(0,0)}
async function tanimKaydet(){
 const x=S.taslak,olcutler=olcutAyikla(x.metin);
 if(!x.ad.trim()||!x.ders.trim()){toast('Ölçek adını ve dersi yazın.');return}
 if(!olcutler.length){toast('En az bir ölçüt yazın.');return}
 const eski=S.id?tanim():null;
 const d={id:S.id||['etk-tanim',uid(),Date.now().toString(36)].join('.'),kayit:'etkinlik-tanim',sahipUid:uid(),ad:x.ad.trim(),tur:x.tur,sinif:Number(x.sinif),ders:x.ders.trim(),sayfa:x.sayfa.trim(),olcutler,guncelleme:new Date().toISOString()};
 /* Ölçüt sayısı ya da tür değişirse eski puanlar yeni sütunlara oturmaz. */
 if(eski&&(eski.tur!==d.tur||haneSayisi(eski)!==haneSayisi(d))&&rows(T).some(r=>r.kayit==='etkinlik-puan'&&r.tanimId===d.id)){
  if(!global.confirm?.('Tür veya ölçüt sayısı değişti. Bu ölçeğe girilmiş puanlar silinecek. Devam edilsin mi?'))return;
  await puanlariSil(d.id);
 }
 try{await yaz(d)}catch(e){toast('Kaydedilemedi: '+(e?.message||e));return}
 S.id=d.id;S.view='uygula';S.sinifId='';S.doc=null;ciz();
}
async function puanlariSil(tid){
 for(const r of rows(T).filter(r=>r.kayit==='etkinlik-puan'&&r.tanimId===tid&&r.sahipUid===uid()))await global.DeviceData.remove(T,global.COL.tymmOlcekleri,r.id);
}
async function tanimSil(){
 if(!global.confirm?.('Bu ölçek ve girilmiş puanları silinsin mi?'))return;
 try{await puanlariSil(S.id);await global.DeviceData.remove(T,global.COL.tymmOlcekleri,S.id);S.id='';S.view='liste';S.doc=null;S.dirty=false;ciz();toast('Ölçek silindi.')}
 catch(e){toast('Silinemedi: '+(e?.message||e))}
}
const bosTaslak=()=>({ad:'',tur:'kontrol',sinif:5,ders:'',sayfa:'',metin:''});
function tikla(e){
 const b=e.target.closest('[data-te]');if(!b)return;
 const a=b.dataset.te;
 if(a==='yeni'){S.id='';S.taslak=bosTaslak();S.view='form';ciz()}
 else if(a==='ac')ac(b.dataset.id);
 else if(a==='geri'){kaydet();S.view='liste';S.doc=null;ciz()}
 else if(a==='duzenle'){kaydet();const t=tanim();S.taslak={ad:t.ad,tur:t.tur,sinif:t.sinif,ders:t.ders,sayfa:t.sayfa||'',metin:olcutMetni(t.olcutler)};S.view='form';ciz()}
 else if(a==='vazgec'){S.view=S.id?'uygula':'liste';S.sinifId='';ciz()}
 else if(a==='tanim-kaydet')tanimKaydet();
 else if(a==='tanim-sil')tanimSil();
 else if(a.startsWith('yaz-'))yazdir(a.slice(4));
}
function degisim(e){
 const el=e.target,t=S.view==='uygula'?tanim():null;
 if(el.dataset.teAlan){S.taslak[el.dataset.teAlan]=el.value;if(el.dataset.teAlan==='tur')ciz();return}
 if(!t)return;
 if(el.matches('[data-te-sinif]')){kaydet();S.sinifId=el.value;S.doc=puanBelgesi();ciz()}
 else if(el.matches('[data-te-tarih]')){if(S.doc){S.doc.tarih=el.value;degisti()}}
 else if(el.matches('[data-te-hucre]')){
  const id=el.dataset.o,v=Number(el.value)||0,s=haneYaz(S.doc.puanlar[id],Number(el.dataset.teHucre),v,haneSayisi(t));
  if(s)S.doc.puanlar[id]=s;else delete S.doc.puanlar[id];
  el.dataset.p=String(renk(t,v));
  const h=kutu.querySelector(`[data-te-sonuc="${CSS.escape(id)}"] b`);if(h)h.textContent=sonuc(t,s);
  degisti();
 }else if(el.matches('[data-te-sutun]')){
  if(el.value==='')return;
  for(const o of ogrenciler()){const s=haneYaz(S.doc.puanlar[o.id],Number(el.dataset.teSutun),Number(el.value),haneSayisi(t));if(s)S.doc.puanlar[o.id]=s;else delete S.doc.puanlar[o.id]}
  degisti();ciz();durum('Kaydedilmedi');
 }
}
function yazarken(e){const k=e.target.dataset?.teAlan;if(k&&S.taslak)S.taslak[k]=e.target.value}

/* ── rapor ── */
const STIL=`.te-r{font-size:9.5pt;line-height:1.35}.te-r table{width:100%;border-collapse:collapse}.te-r th,.te-r td{border:.25mm solid #444;padding:1.2mm 1.4mm;text-align:center;vertical-align:middle}.te-r th{background:#eef1f4}.te-r td.sol{text-align:left}.te-r .te-kunye{margin:0 0 2mm}.te-r .te-imza{display:flex;justify-content:space-between;text-align:center;margin-top:9mm;break-inside:avoid;break-before:avoid}.te-r .te-imza div{min-width:55mm}.te-r .te-sayfa+.te-sayfa{break-before:page}.te-r ol{margin:0 0 3mm;padding-left:6mm}`;
function ogretmenAdi(){
 const t=rows('ogretmenler').find(x=>String(x.id)===B().teacherId());
 return B().adBicimi(B().adSoyad(t)||B().user().adSoyad||B().user().ad||'');
}
const imza=()=>`<div class="te-imza"><div>${esc(ogretmenAdi())}<br>Ders Öğretmeni</div><div>${esc(B().okulMuduru())}<br>Okul Müdürü</div></div>`;
const kunye=(t,ek)=>`<p class="te-kunye"><b>${TURLER[t.tur].ad}</b> · ${esc(t.ders)}${t.sayfa?` · Ders kitabı s. ${esc(t.sayfa)}`:''}${ek}</p>`;
/* Tek öğrencinin (ya da boş) ölçeği: işaretler verilen puan kaydından gelir. */
function formTablosu(t,s=''){
 const d=TURLER[t.tur].dereceler,isaret=v=>`<td>${v?'✓':''}</td>`;
 if(t.tur==='butuncul')return`<table><thead><tr><th>Puan</th><th>Ölçütler</th><th>Alınan</th></tr></thead><tbody>${t.olcutler.map((o,i)=>`<tr><td>${i+1}${d[i]?`<br>${d[i]}`:''}</td><td class="sol">${esc(o.metin)}</td>${isaret(hane(s,0)===i+1)}</tr>`).join('')}</tbody></table>`;
 return`<table><thead><tr><th>Ölçütler</th>${d.map((x,i)=>`<th>${x}${t.tur==='kontrol'?'':` (${i+1})`}</th>`).join('')}</tr></thead><tbody>${t.olcutler.map((o,k)=>`<tr><td class="sol">${esc(o.metin)}</td>${d.map((_,i)=>o.duzeyler?`<td class="sol">${hane(s,k)===i+1?'<b>✓</b> ':''}${esc(o.duzeyler[i]||'')}</td>`:isaret(hane(s,k)===i+1)).join('')}</tr>`).join('')}</tbody></table>`;
}
function raporGovdesi(tip){
 const t=tanim();if(!t)return'';
 const sinifAd=siniflar(t).find(c=>String(c.id)===S.sinifId)?.ad||'',tarih=S.doc?.tarih?S.doc.tarih.split('-').reverse().join('.'):'';
 const sayfa=ic=>`<section class="te-sayfa">${ic}${imza()}</section>`;
 if(tip==='bos')return`<div class="te-r">${sayfa(`${kunye(t,'')}<p class="te-kunye">Adı Soyadı: ……………………… &nbsp; Sınıfı: ……… &nbsp; No: ……… &nbsp; Tarih: ${'…'.repeat(8)}</p>${formTablosu(t)}`)}</div>`;
 const l=ogrenciler();
 if(tip==='ogrenci')return`<div class="te-r">${l.map(o=>sayfa(`${kunye(t,'')}<p class="te-kunye">Adı Soyadı: <b>${esc(o.ad)}</b> &nbsp; Sınıfı: ${esc(sinifAd)} &nbsp; No: ${esc(o.no)} &nbsp; Tarih: ${esc(tarih)}</p>${formTablosu(t,S.doc.puanlar[o.id])}<p><b>Sonuç:</b> ${sonuc(t,S.doc.puanlar[o.id])||'—'}</p>`)).join('')}</div>`;
 const n=haneSayisi(t),harf=v=>v?(degerler(t)[v-1]?.[1]||''):'';
 return`<div class="te-r">${kunye(t,` · ${esc(sinifAd)} · ${esc(tarih)}`)}${t.tur==='butuncul'?'':`<ol>${t.olcutler.map(o=>`<li>${esc(o.metin)}</li>`).join('')}</ol>`}<table><thead><tr><th>No</th><th>Adı Soyadı</th>${t.tur==='butuncul'?'<th>Puan</th>':t.olcutler.map((_,i)=>`<th>${i+1}</th>`).join('')}<th>Sonuç</th></tr></thead><tbody>${l.map(o=>`<tr><td>${esc(o.no)}</td><td class="sol">${esc(o.ad)}</td>${Array.from({length:n},(_,i)=>`<td>${harf(hane(S.doc.puanlar[o.id],i))}</td>`).join('')}<td><b>${sonuc(t,S.doc.puanlar[o.id])}</b></td></tr>`).join('')}</tbody></table>${imza()}</div>`;
}
function yazdir(tip){
 const t=tanim();if(!t)return false;
 if(!global.ReportEngine?.printReport){toast('Rapor motoru hazır değil.');return false}
 kaydet();
 const n=Number(t.sinif),sinifAd=siniflar(t).find(c=>String(c.id)===S.sinifId)?.ad||'';
 const yatay=tip==='cizelge'?haneSayisi(t)>6:t.olcutler.some(o=>o.duzeyler);
 global.ReportEngine.printReport(t.ad,raporGovdesi(tip),{fileName:`Olcek ${t.ad} ${tip==='bos'?'':String(sinifAd).replace(/\//g,'-')}`.trim(),yon:yatay?'yatay':'dikey',akis:true,kenarBosluk:10,baslikHiza:'orta',tarihGoster:false,okulAdi:B().okulAdi(n),duzey:n,ekStil:`<style>${STIL}</style>`,sablon:false});
 return true;
}

/* ── açılış ── tymm-olcek.js sekme içeriği için bir kutu verir. */
async function mount(el){
 kutu=el;
 el.addEventListener('click',tikla);el.addEventListener('change',degisim);el.addEventListener('input',yazarken);
 ciz();
 await B().hazirla([]);
 if(kutu===el&&el.isConnected&&!S.dirty&&S.view!=='form'){if(S.view==='uygula'&&S.sinifId)S.doc=puanBelgesi();ciz()}
}

global.TymmEtkinlik={mount,kaydet,raporGovdesi,yazdir,TURLER,olcutAyikla,olcutMetni,sonuc,haneYaz};
})(window);
