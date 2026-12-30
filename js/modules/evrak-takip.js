/* Koruk Asistan — Evrak Takibi
 * Gelen ve giden evrakın kaydı, sorumlusu, son işlem günü ve kayıt defteri çıktısı. Veri: AppStore 'evrak' (oy_evrakTakibi).
 * Sorumlular muhatap-secici.js ile seçilir; seçim o anki öğretmen kimliklerine çözülür (sorumluOgretmenIdler), hatırlatmalar bu alanı okur. */
(function(global){
'use strict';if(global.EvrakTakipPage)return;
const TUR=['Gelen Evrak','Giden Evrak','İç Yazışma','Tutanak','Diğer'];
const DURUM=['Beklemede','İşlemde','Tamamlandı','Arşivlendi'];
const BITTI=new Set(['Tamamlandı','Tamamlandi','Arşivlendi','Arsivlendi']);
const device=()=>global.DeviceData,MS=()=>global.MuhatapSecici;
const arr=t=>{const v=global.AppStore?.data?.(t);return Array.isArray(v)?v:[]};
const rows=()=>arr('evrak');
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=v=>String(v||'').toLocaleLowerCase('tr');
const iki=n=>String(n).padStart(2,'0'),today=()=>{const d=new Date();return`${d.getFullYear()}-${iki(d.getMonth()+1)}-${iki(d.getDate())}`};
const tr=v=>/^\d{4}-\d{2}-\d{2}/.test(String(v||''))?String(v).slice(0,10).split('-').reverse().join('.'):'';
const link=u=>/^https?:\/\//i.test(String(u||'').trim())?String(u).trim():'';
const canView=()=>global.PermissionService?.can?.('documents.tracking','read')??(typeof global.gorebilir==='function'?global.gorebilir('evrak'):true);
const canEdit=()=>global.PermissionService?.can?.('documents.tracking.edit','edit')??(typeof global.duzenleyebilir==='function'?global.duzenleyebilir('evrak'):global.AKTIF_KULLANICI?.admin===true);
const EvrakTakipRepository={dinle:cb=>device().listen('evrak',cb),ekle:v=>device().add('evrak',COL.evrak,v),guncelle:(id,v)=>device().update('evrak',COL.evrak,id,v),sil:id=>device().remove('evrak',COL.evrak,id)};
const EvrakTakipService={kaydet(id,v){if(!canEdit())return Promise.reject(new Error('yetkisiz'));return id?EvrakTakipRepository.guncelle(id,v):EvrakTakipRepository.ekle(v)},sil(id){if(!canEdit())return Promise.reject(new Error('yetkisiz'));return EvrakTakipRepository.sil(id)}};
global.EvrakTakipRepository=EvrakTakipRepository;global.EvrakTakipService=EvrakTakipService;
let mounted=false,root=null,query='',off=[],cizildi=false,bitenAcik=false;
const adi=o=>`${o?.ad||''} ${o?.soyad||''}`.trim()||o?.adSoyad||'';
const sorumlular=x=>{const s=new Set((x.sorumluOgretmenIdler||[]).map(String));return arr('ogretmenler').filter(o=>s.has(String(o.id))).map(adi).filter(Boolean).sort((a,b)=>a.localeCompare(b,'tr'))};
const adKisa=l=>l.length>2?`${l[0]}, ${l[1]} ve ${l.length-2} kişi`:l.join(', ');
const son=x=>String(x.sonTarih||'').slice(0,10);
const kala=x=>{const g=son(x);return g?Math.round((new Date(g+'T00:00:00')-new Date(today()+'T00:00:00'))/864e5):null};
const bitti=x=>BITTI.has(x.durum);
const hata=e=>global.toast?.(e?.message==='yetkisiz'?'Bu işlem için yetkiniz yok.':'Kaydedilemedi: '+(e?.message||e));
function visible(){const q=norm(query.trim());return rows().filter(x=>!q||[x.evrakAdi,x.tur,x.durum,x.aciklama,x.sayi,x.kurum,tr(x.tarih),...sorumlular(x)].some(v=>norm(v).includes(q)))}

/* ── kayıt penceresi ── */
function pencere(x=null){
  let hedef={gruplar:[],ekle:(x?.sorumluOgretmenIdler||[]).map(String),haric:[]};
  const alan=(ad,ic,g='')=>`<label class="ka-field${g}"><span class="ka-field__label">${ad}</span>${ic}</label>`,sec=(n,l,v)=>`<select name="${n}">${l.map(t=>`<option ${t===v?'selected':''}>${esc(t)}</option>`).join('')}</select>`;
  /* Sorumlu seçici ikinci pencere açtığı için formdaki yazılanlar saklanıp geri verilir. */
  const ac=v=>{
    const y=n=>esc(v[n]??''),ov=MS().pencere({baslik:x?'Evrakı düzenle':'Evrak ekle',kicker:'Evrak takibi',ek:x?'<button class="ka-btn ka-btn--danger" type="button" data-et-sil>Sil</button>':'',
      govde:`${alan('Evrakın adı / konusu *',`<input name="evrakAdi" required maxlength="200" value="${y('evrakAdi')}">`)}<div class="ka-izin-tarih">${alan('Türü',sec('tur',TUR,v.tur||'Gelen Evrak'))}${alan('Durumu',sec('durum',DURUM,v.durum||'Beklemede'))}</div><div class="ka-izin-tarih">${alan('Sayısı',`<input name="sayi" value="${y('sayi')}" placeholder="E-...">`)}${alan('Nereden / nereye',`<input name="kurum" value="${y('kurum')}" placeholder="Örn. İlçe Millî Eğitim">`)}</div><div class="ka-izin-tarih">${alan('Tarihi',`<input name="tarih" type="date" value="${y('tarih')||today()}">`)}${alan('Son işlem günü',`<input name="sonTarih" type="date" value="${y('sonTarih')}">`)}</div>
<div class="ka-field"><span class="ka-field__label">Sorumlu öğretmenler</span><button type="button" class="evt-kime" data-et-sorumlu><b>${esc(MS().etiket(hedef)==='Muhatap seçilmedi'?'Sorumlu seçilmedi':MS().etiket(hedef))}</b><small>Dokunup seçin; son gün yaklaşınca hatırlatılır</small></button></div>
${alan('Dosya bağlantısı',`<input name="dosyaLinki" type="url" value="${y('dosyaLinki')}" placeholder="https://...">`)}${alan('Açıklama',`<textarea name="aciklama" rows="2">${y('aciklama')}</textarea>`)}`,
      onay:async fd=>{const al=n=>String(fd.get(n)||'').trim(),v2=Object.fromEntries(['evrakAdi','tur','durum','sayi','kurum','tarih','sonTarih','dosyaLinki','aciklama'].map(n=>[n,al(n)]));if(!v2.evrakAdi)return false;if(v2.dosyaLinki&&!link(v2.dosyaLinki)){global.toast?.('Bağlantı https:// ile başlamalı.');return false}try{await EvrakTakipService.kaydet(x?.id||null,{...v2,sorumluOgretmenIdler:MS().kisiler(hedef).map(p=>p.id)});global.toast?.('Evrak kaydedildi.');return true}catch(e){hata(e);return false}}});
    ov.querySelector('[data-et-sil]')?.addEventListener('click',async()=>{if(!confirm('Bu evrak kaydı silinsin mi?'))return;try{await EvrakTakipService.sil(x.id);MS().kapat();global.toast?.('Evrak silindi.')}catch(e){hata(e)}});
    ov.querySelector('[data-et-sorumlu]').onclick=()=>{const eski=Object.fromEntries(new FormData(ov.querySelector('form'))),geri=()=>setTimeout(()=>ac(eski),0),s=MS().ac({baslik:'Kim sorumlu?',kicker:eski.evrakAdi||'Evrak takibi',hedef,onay:h=>{hedef=h;geri()}});s.querySelectorAll('[data-ms-kapat]').forEach(b=>b.addEventListener('click',geri))};
  };
  ac(x||{});
}

/* ── kayıt defteri ── */
const DEFTER_CSS=`<style>.ka-report .evd table{table-layout:fixed!important}.ka-report .evd :is(th,td){font-size:inherit!important;box-sizing:border-box}.ka-report .evd{font-family:Arial,Helvetica,sans-serif;font-size:8.5pt;color:#111}.ka-report .evd-ust{display:grid;grid-template-columns:16mm 1fr auto;align-items:center;gap:4mm;margin:0 0 4mm}.ka-report .evd-ust img{width:15mm;height:15mm;object-fit:contain}.ka-report .evd-ust b,.ka-report .evd-ust span{display:block}.ka-report .evd-ust b{font-size:12pt}.ka-report .evd-ust small{text-align:right;font-size:8.5pt}.ka-report .evd table{width:100%!important;border-collapse:collapse!important;font-size:8.5pt!important}.ka-report .evd th,.ka-report .evd td{border:.2mm solid #666!important;padding:1.3mm 1.6mm!important;text-align:left!important;vertical-align:middle!important}.ka-report .evd thead{display:table-header-group!important}.ka-report .evd thead th{background:#eef2f7!important}.ka-report .evd tr{break-inside:avoid!important;page-break-inside:avoid!important}</style>`;
function defterHtml({tur='',bas='',bit=''}={}){
  const l=rows().filter(x=>(!tur||(x.tur||'Diğer')===tur)&&(!bas||String(x.tarih||'')>=bas)&&(!bit||String(x.tarih||'')<=bit)).sort((a,b)=>String(a.tarih||'').localeCompare(String(b.tarih||''))),SI=global.SchoolIdentity,ctx={siniflar:['1','5']},ad=String(SI?.okulAdi?.(ctx)||'').toLocaleUpperCase('tr'),lg=SI?.logo?.(ctx)||'';
  return{adet:l.length,html:`<section class="evd"><div class="evd-ust">${lg?`<img src="${esc(lg)}" alt="">`:'<i></i>'}<div><b>${esc(ad)}</b><span>${esc(`${tur||'Gelen ve giden evrak'} kayıt defteri`.toLocaleUpperCase('tr'))}</span></div><small>${bas||bit?`${tr(bas)||'…'} – ${tr(bit)||'…'}<br>`:''}${l.length} kayıt</small></div><table><thead><tr><th style="width:9mm">Sıra</th><th style="width:19mm">Tarih</th><th style="width:38mm">Sayı</th>${tur?'':'<th style="width:21mm">Türü</th>'}<th style="width:42mm">Nereden / nereye</th><th>Konusu</th><th style="width:42mm">Sorumlu</th><th style="width:19mm">Son gün</th><th style="width:21mm">Durumu</th></tr></thead><tbody>${l.map((x,i)=>`<tr><td>${i+1}</td><td>${tr(x.tarih)}</td><td>${esc(x.sayi||'')}</td>${tur?'':`<td>${esc(x.tur||'Diğer')}</td>`}<td>${esc(x.kurum||'')}</td><td>${esc(x.evrakAdi||'')}</td><td>${esc(sorumlular(x).join(', '))}</td><td>${tr(x.sonTarih)}</td><td>${esc(x.durum||'Beklemede')}</td></tr>`).join('')}</tbody></table></section>`};
}
function defterAc(){
  const y=new Date(),yil=y.getMonth()>=8?y.getFullYear():y.getFullYear()-1;
  MS().pencere({baslik:'Kayıt defteri',kicker:'Evrak takibi',kaydet:'Önizle / Yazdır',odak:false,govde:`<label class="ka-field"><span class="ka-field__label">Hangi evraklar</span><select name="tur"><option value="">Gelen ve giden, hepsi</option>${TUR.map(t=>`<option>${esc(t)}</option>`).join('')}</select></label><div class="ka-izin-tarih"><label class="ka-field"><span class="ka-field__label">Başlangıç</span><input type="date" name="bas" value="${yil}-09-01"></label><label class="ka-field"><span class="ka-field__label">Bitiş</span><input type="date" name="bit" value="${today()}"></label></div>`,
    onay:async fd=>{const r=defterHtml({tur:fd.get('tur'),bas:fd.get('bas'),bit:fd.get('bit')});if(!r.adet){global.toast?.('Bu aralıkta kayıt yok.');return false}try{if(!global.ReportEngine?.printReport)await global.AppLoader?.loadScript?.('js/modules/report-engine.js?v=18');setTimeout(()=>global.ReportEngine.printReport('Evrak Kayıt Defteri',r.html,{fileName:'Evrak_Kayit_Defteri',yon:'yatay',logoGoster:false,baslikGoster:false,tarihGoster:false,okulAdi:' ',ozellestirilebilir:false,duzenle:true,kenarBosluk:15,fontSize:8.5,extraHead:DEFTER_CSS,akis:true}),0);return true}catch(e){hata(e);return false}}});
}

/* ── ekran ── */
function kart(x){
  const t=/^\d{4}-\d{2}-\d{2}/.test(String(x.tarih||''))?new Date(String(x.tarih).slice(0,10)+'T00:00:00'):null,ad=o=>t.toLocaleDateString('tr-TR',o),g=bitti(x)?null:kala(x),s=adKisa(sorumlular(x)),u=link(x.dosyaLinki),ed=canEdit();
  return `<article class="ka-written-card evt-kart" data-kayit="${esc(x.id)}">${t?`<time class="ka-written-yaprak" datetime="${esc(x.tarih)}"><span>${esc(ad({month:'short'}))}${t.getFullYear()!==new Date().getFullYear()?` ${t.getFullYear()}`:''}</span><b>${t.getDate()}</b><span>${esc(ad({weekday:'long'}))}</span></time>`:'<div class="ka-written-yaprak"><b>—</b><span>Tarih yok</span></div>'}<div class="ka-written-card__govde"><div class="ka-written-card__bas"><strong>${esc(x.evrakAdi||'Evrak')}</strong>${g===null?'':`<em class="${g<0?'is-late':g<=3?'is-soon':''}">${g<0?`${-g} gün geçti`:g===0?'Bugün son gün':`${g} gün kaldı`}</em>`}</div><small>${esc([x.tur||'Diğer',x.kurum,x.sayi].filter(Boolean).join(', '))}</small><div class="ka-written-card__etiket"><span>${esc(x.durum||'Beklemede')}</span>${s?`<span>${esc(s)}</span>`:''}</div>${x.aciklama?`<p title="${esc(x.aciklama)}">${esc(x.aciklama)}</p>`:''}${ed||u?`<div class="ka-dilekce-kart__is">${ed&&!bitti(x)?`<button class="ka-btn ka-btn--sm" type="button" data-et-bitir="${esc(x.id)}">Tamamlandı</button>`:''}${u?`<a class="ka-btn ka-btn--secondary ka-btn--sm" href="${esc(u)}" target="_blank" rel="noopener">Dosyayı aç</a>`:''}${ed?`<button class="ka-btn ka-btn--secondary ka-btn--sm" type="button" data-et-duzenle="${esc(x.id)}">Düzenle</button>`:''}</div>`:''}</div></article>`;
}
function listeHtml(){
  const l=visible(),acik=l.filter(x=>!bitti(x)).sort((a,b)=>(son(a)||'9999').localeCompare(son(b)||'9999')||String(b.tarih||'').localeCompare(String(a.tarih||''))),biten=l.filter(bitti).sort((a,b)=>String(b.tarih||'').localeCompare(String(a.tarih||'')));
  if(!l.length)return `<div class="ka-empty">${query?'Aramaya uyan evrak yok.':'Henüz evrak kaydı yok. İlk evrakı “Evrak Ekle” ile kaydedin.'}</div>`;
  return `${acik.length?`<section class="ka-stack"><h3>İşlem bekleyenler</h3><div class="ka-written-list">${acik.map(kart).join('')}</div></section>`:''}${biten.length?`<details class="evt-biten" ${bitenAcik||query||!acik.length?'open':''}><summary><strong>Tamamlanan ve arşivlenenler</strong><small>${biten.length} evrak</small></summary><div class="ka-written-list">${biten.map(kart).join('')}</div></details>`:''}`;
}
function render(){
  if(!mounted||!root)return;
  /* başka sayfaya geçildiyse sonradan gelen veri o sayfanın üstüne çizilmez */
  if(cizildi&&!root.querySelector('[data-evrak-page]')){unmount();return}
  if(!canView()){root.innerHTML='<div class="ka-empty">Evrak Takibi için görüntüleme yetkiniz yok.</div>';return}
  const kutu=root.querySelector('[data-et-liste]');
  if(kutu){kutu.innerHTML=listeHtml();return}
  root.innerHTML=`<section class="ka-stack ka-evrak-page" data-evrak-page><header class="ka-page-head"><div><h2>Evrak Takibi</h2></div></header><label class="ka-field"><span class="ka-field__label">Ara</span><input type="search" data-evrak-search value="${esc(query)}" placeholder="Konu, sayı, kurum veya sorumlu"></label><div class="ka-exam-toolbar">${canEdit()?'<button class="ka-btn" type="button" data-evrak-new>＋ Evrak Ekle</button>':''}<button class="ka-btn ka-btn--secondary" type="button" data-et-defter>Kayıt defteri</button></div><div class="ka-stack" data-et-liste>${listeHtml()}</div></section>`;
  root.querySelector('[data-evrak-search]').addEventListener('input',e=>{query=e.target.value;render()});
}
function tikla(e){
  const b=e.target.closest?.('button');if(!b||!root?.contains(b))return;const v=b.dataset,bul=id=>rows().find(x=>x.id===id);
  if('evrakNew'in v)return pencere();if('etDefter'in v)return defterAc();
  if('etDuzenle'in v){const x=bul(v.etDuzenle);return x&&pencere(x)}
  if('etBitir'in v){b.disabled=true;EvrakTakipService.kaydet(v.etBitir,{durum:'Tamamlandı'}).then(()=>global.toast?.('Evrak tamamlandı.')).catch(hata).finally(()=>{b.disabled=false})}
}
async function prepare(){const SE=global.SyncEngine,C=global.COL;if(!SE||!C?.evrak)return;const t={evrak:C.evrak,ogretmenler:C.ogretmenler,siniflar:C.siniflar,kurulKomisyonlar:C.kurulKomisyonlar,sosyalKulupler:C.sosyalKulupler,belirliGunler:C.belirliGunler,okulBilgileri:C.okulBilgileri},n=Object.keys(t).filter(k=>t[k]);n.forEach(k=>SE.register(k,t[k]));await SE.localHydrate(n);SE.schedule(80)}
const ac=e=>{if(e.target?.classList?.contains('evt-biten'))bitenAcik=e.target.open};
async function open(target=document.getElementById('v2ModuleRoot')){if(!target)return false;unmount();mounted=true;root=target;MS()?.sahiplen?.('evrak-takip');root.innerHTML='';root.onclick=tikla;root.addEventListener('toggle',ac,true);off.push(AppStore.subscribe('data.evrak',()=>requestAnimationFrame(render)));off.push(AppStore.subscribe('data.ogretmenler',()=>requestAnimationFrame(render)));await prepare();if(!mounted||root!==target)return false;render();cizildi=!!target.querySelector('[data-evrak-page]');return true}
function unmount(){if(root){/* Kök öğe sayfalar arasında ortaktır: yalnız kendi dinleyicimiz bırakılır, yeni sayfanınki korunur. */if(root.onclick===tikla)root.onclick=null;root.removeEventListener('toggle',ac,true)}mounted=false;root=null;cizildi=false;query='';off.forEach(f=>{try{f()}catch(_){}});off=[];MS()?.kapat?.('evrak-takip')}
global.EvrakTakipPage={open,unmount,render,prepare,defterHtml};
})(window);
