/* Koruk Asistan — Tebliğ-Tebellüğ
 * Yazının bilgileri bir kez girilir, muhataplar grup ya da tek tek seçilir (muhatap-secici.js); aynı bilgilerden iki belge alınır:
 *  imza sirküsü (herkes tek listede) ve kişiye özel tebliğ-tebellüğ belgesi (her kişiye A4'te iki nüsha).
 * İlkokul ve ortaokul öğretmenleri birlikte seçildiyse sirkü iki okul için ayrı ayrı basılır.
 * Hazırlanan tebliğler kullanıcının kendi tercih belgesinde saklanır (KaPrefs → oy_kullaniciTercihleri), sonradan açılıp yeniden basılabilir. */
(function(global){
'use strict';
if(global.TebligPage)return;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const arr=t=>{const v=global.AppStore?.data?.(t);return Array.isArray(v)?v:[]};
const OG=()=>global.OkulGorevleri,MS=()=>global.MuhatapSecici;
const user=()=>global.AKTIF_KULLANICI||global.AppStore?.get?.('session.user')||{};
const canView=()=>global.PermissionService?.can?.('documents.view','preview')!==false,canEdit=()=>global.PermissionService?.can?.('documents.edit','edit')!==false;
const ustHarf=s=>String(s||'').replace(/\s+/g,' ').trim().toLocaleUpperCase('tr');
const adi=o=>String(o?.adSoyad||[o?.ad,o?.soyad].filter(Boolean).join(' ')||'').replace(/\s+/g,' ').trim();
const trTarih=v=>/^\d{4}-\d{2}-\d{2}$/.test(String(v||''))?String(v).split('-').reverse().join('.'):'';
const iki=n=>String(n).padStart(2,'0'),bugun=()=>{const d=new Date();return`${d.getFullYear()}-${iki(d.getMonth()+1)}-${iki(d.getDate())}`};
const okul=()=>{const l=arr('okulBilgileri');return l.find(x=>x.id==='ayarlar')||l[0]||global.okulBilgileriAyari||{}};
const ANAHTAR='tebligler',EN_COK=40;

let root=null,mounted=false,off=[],s=null,kayitlar=[],dinleme=null,yazma=0,cizildi=false;

function yeni(){
  const o=okul(),ilce=String(o.ilce||'').trim(),md=arr('ogretmenler').find(x=>String(x.id)===String(o.mudurId||o.mudirId||''));
  return{id:`t${Date.now().toString(36)}`,yaziTarih:'',sayi:'',makam:ilce&&!/merkez/i.test(ilce)?`${ilce} İlçe Millî Eğitim Müdürlüğü`:o.il?`${o.il} İl Millî Eğitim Müdürlüğü`:'',konu:'',ozet:'',tebligTarih:bugun(),tebligSaat:'',eden:md?adi(md):String(o.mudurAdSoyad||o.mudurAdi||''),edenGorev:'Okul Müdürü',hedef:{gruplar:[],ekle:[],haric:[]}};
}
/* ── saklama ── */
const yerel=()=>`${ANAHTAR}:${user().uid||'-'}`;
const oku=v=>{try{const x=JSON.parse(v||'null');return x&&Array.isArray(x.l)?x:{t:0,l:[]}}catch(_){return{t:0,l:[]}}};
function yukle(){kayitlar=oku(global.KaPrefs?.get?.(yerel(),'')).l}
function yaz(){const v=JSON.stringify({t:Date.now(),l:kayitlar});global.KaPrefs?.set?.(yerel(),v);clearTimeout(yazma);const uid=user().uid;yazma=setTimeout(()=>{if(user().uid===uid)global.KaPrefs?.remoteSet?.({[ANAHTAR]:v})},600)}
function sakla(){if(!s.konu&&!s.sayi)return;kayitlar=[{...s,hedef:MS().temiz(s.hedef),z:Date.now()},...kayitlar.filter(x=>x.id!==s.id)].slice(0,EN_COK);yaz()}
function uzakGeldi(v){const y=oku(v?.[ANAHTAR]);if(!y.t||y.t<=oku(global.KaPrefs?.get?.(yerel(),'')).t)return;global.KaPrefs.set(yerel(),JSON.stringify(y));kayitlar=y.l;if(!root?.contains(document.activeElement))render()}

/* ── kişiler ── */
const personel=()=>arr('personel').filter(p=>p.aktif!==false).map(p=>({id:`p_${p.id}`,ad:adi(p),alt:p.gorev||p.unvan||'Personel'})).filter(p=>p.ad);
const gorevi=o=>{const u=String(o?.unvan||'').trim(),b=String(o?.brans||'').trim();return u&&u!=='Öğretmen'?u:b?(/öğretmen/i.test(b)?b.replace(/Öğretmenliği/i,'Öğretmeni'):`${b} Öğretmeni`):'Öğretmen'};
function kisiler(){const om=new Map(arr('ogretmenler').map(o=>[String(o.id),o]));const ek=new Set((s.hedef?.ekle||[]).map(String));/* Tebliğ eden, grupla seçildiyse kendi listesinde yer almaz. */return MS().kisiler(s.hedef,personel()).filter(k=>ek.has(k.id)||ustHarf(k.ad)!==ustHarf(s.eden)).map(k=>{const o=om.get(k.id);return{id:k.id,ad:k.ad,gorev:o?gorevi(o):k.alt,okul:o?(OG()?.kademeleri?.(k.id)||[]):[]}})}
/* Sirkü: ilkokul ve ortaokul öğretmenleri ayrı listelerde; iki okulda da görevli olan ya da personel ortak listede kalır. */
function listeler(){
  const l=kisiler(),ortak=OG()?.ortakOkul?.();if(!ortak)return[{k:'',l}];
  const il=l.filter(x=>x.okul.length===1&&x.okul[0]==='ilkokul'),or=l.filter(x=>x.okul.length===1&&x.okul[0]==='ortaokul'),her=l.filter(x=>x.okul.length!==1);
  if(!il.length||!or.length)return[{k:il.length&&!her.length?'ilkokul':or.length&&!her.length?'ortaokul':il.length?'ilkokul':or.length?'ortaokul':'',l}];
  return[{k:'ilkokul',l:[...il,...her.filter(x=>x.okul.includes('ilkokul'))].sort((a,b)=>a.ad.localeCompare(b.ad,'tr'))},{k:'ortaokul',l:or},{k:'',l:her.filter(x=>!x.okul.length)}].filter(x=>x.l.length);
}
const okulAdi=k=>String((k?global.SchoolIdentity?.okulAdi?.(k):global.SchoolIdentity?.okulAdi?.({siniflar:['1','5']}))||okul().okulAdi||'').trim();
const logo=k=>global.SchoolIdentity?.logo?.(k||{siniflar:['1','5']})||'';
const ustMakam=()=>{const o=okul(),il=String(o.il||'').trim(),ilce=String(o.ilce||'').trim();return(!ilce||/merkez/i.test(ilce))&&il?`${il} Valiliği`:`${ilce||'…………'} Kaymakamlığı`};

/* ── ekran ── */
function pageHtml(){
  const ed=canEdit(),ro=ed?'':'readonly',f=(k,ad,t='text',ph='',genis=false)=>`<label class="ka-field${genis?' is-genis':''}"><span class="ka-field__label">${ad}</span>${t==='alan'?`<textarea rows="2" data-teblig-field="${k}" placeholder="${ph}" ${ro}>${esc(s[k])}</textarea>`:`<input type="${t}" data-teblig-field="${k}" value="${esc(s[k])}" placeholder="${ph}" ${ro}>`}</label>`,l=kisiler();
  return `<section class="ka-page ka-stack evt" data-teblig-page><header class="ka-page-head"><div><h2>Tebliğ-Tebellüğ İmza Sirküsü</h2></div></header>
<article class="ka-card"><div class="ka-card__body ka-stack"><div class="evt-bas"><h3>Tebliğ edilecek yazı</h3></div><div class="evt-alanlar">${f('konu','Konusu','text','Örn. Ortak sınav uygulama kılavuzu',true)}${f('sayi','Sayısı','text','E-...')}${f('yaziTarih','Tarihi','date')}${f('makam','Gönderen makam','text','',true)}${f('ozet','Kısa açıklama','alan','İsteğe bağlı; sirkünün üstünde yazar',true)}</div></div></article>
<article class="ka-card"><div class="ka-card__body ka-stack"><div class="evt-bas"><h3>Muhataplar</h3><p>${l.length?`${esc(MS().etiket(s.hedef,personel()))}, toplam ${l.length} kişi`:'Grup seçin ya da kişileri tek tek işaretleyin.'}</p></div>${ed?`<button type="button" class="ka-btn${l.length?' ka-btn--secondary':''}" data-teblig-sec>${l.length?'Muhatapları değiştir':'Muhatap seç'}</button>`:''}${l.length?`<div class="evt-kisiler">${l.map(k=>`<span>${esc(k.ad)}<small>${esc(k.gorev)}</small></span>`).join('')}</div>`:''}</div></article>
<article class="ka-card"><div class="ka-card__body ka-stack"><div class="evt-bas"><h3>Tebliğ</h3></div><div class="evt-alanlar">${f('eden','Tebliğ eden')}${f('edenGorev','Görevi')}${f('tebligTarih','Tebliğ tarihi','date')}${f('tebligSaat','Saati','time')}</div>
<div class="evt-cikti"><button type="button" class="is-ana" data-teblig-cikti="sirku"><strong>İmza sirküsü</strong><small>Bütün muhataplar tek listede imzalar</small></button><button type="button" data-teblig-cikti="belge"><strong>Kişiye tebliğ belgesi</strong><small>${l.length>1?`${l.length} kişinin her birine ayrı sayfa, iki nüsha`:'A4’te iki nüsha; biri kişide, biri dosyada kalır'}</small></button></div></div></article>
${kayitlar.length?`<article class="ka-card"><div class="ka-card__body ka-stack"><div class="evt-bas evt-bas--yan"><h3>Önceki tebliğler</h3><button type="button" class="ka-btn ka-btn--secondary ka-btn--sm" data-teblig-yeni>Yeni tebliğ</button></div><div class="evt-gecmis">${kayitlar.map(k=>`<div${k.id===s.id?' class="is-acik"':''}><button type="button" data-teblig-ac="${esc(k.id)}"><strong>${esc(k.konu||k.sayi||'Konusuz')}</strong><small>${esc([k.sayi,trTarih(k.tebligTarih),MS().etiket(k.hedef,personel())].filter(Boolean).join(', '))}</small></button>${ed?`<button type="button" class="ka-icon-button" data-teblig-sil="${esc(k.id)}" aria-label="${esc(k.konu||'Tebliğ')} kaydını sil">×</button>`:''}</div>`).join('')}</div></div></article>`:''}</section>`;
}
function render(){
  if(!mounted||!root)return;if(cizildi&&!root.querySelector('[data-teblig-page]')){unmount();return}
  if(!canView()){root.innerHTML='<div class="ka-empty">Bu sayfayı görüntüleme yetkiniz yok.</div>';return}
  root.innerHTML=pageHtml();cizildi=true;global.PermissionService?.apply?.(root);
}

/* ── çıktılar ── */
const CSS=`<style>.ka-report .evb table{table-layout:fixed!important}.ka-report .evb :is(th,td){font-size:inherit!important;line-height:1.25!important;box-sizing:border-box}.ka-report table.tbb-tablo{width:99.7%!important}.ka-report .tbb-tablo td{border-color:#444!important;font-size:10pt!important;padding:1.4mm 2mm!important}.ka-report .tbb-l{width:42%}.ka-report .tbb-imza{min-height:25mm;margin-top:4mm;gap:1mm 4mm}.ka-report .tbb-imza>div{gap:.8mm}.ka-report .tbb-kes{margin:3mm 0 5mm}.ka-report .evb{font-family:"Times New Roman",Times,serif;font-size:11.5pt;line-height:1.35;color:#000}.ka-report .evb+.evb,.ka-report .tbb-sayfa+.tbb-sayfa{break-before:page;page-break-before:always}.ka-report .evb-ust{display:grid;grid-template-columns:19mm 1fr 19mm;align-items:center;margin:0 0 5mm;text-align:center;line-height:1.3}.ka-report .evb-ust img{width:18mm;height:18mm;object-fit:contain}.ka-report .evb-ust b{display:block}.ka-report .evb-baslik{margin:0 0 5mm;text-align:center;font-weight:700;font-size:13pt}.ka-report .evb p{margin:0 0 4mm;text-align:justify}.ka-report .evb table{width:99.7%!important;border-collapse:collapse!important;margin:0 0 5mm!important;font-size:11pt!important}.ka-report .evb th,.ka-report .evb td{border:.25mm solid #444!important;padding:1.4mm 2.2mm!important;text-align:left!important;vertical-align:middle!important}.ka-report .evb thead th{background:#eef2f7!important;text-align:center!important}.ka-report .evb .b th{width:38mm!important;background:#f7f7f4!important}.ka-report .evb .l tbody tr{height:9.5mm!important}.ka-report .evb tr{break-inside:avoid!important;page-break-inside:avoid!important}.ka-report .evb .o{text-align:center!important}.ka-report .evb-imza{margin:9mm 0 0 auto;width:62mm;text-align:center;break-inside:avoid;page-break-inside:avoid}.ka-report .evb-imza span{display:block}</style>`;
const ust=k=>`<div class="evb-ust">${logo(k)?`<img src="${esc(logo(k))}" alt="">`:'<i></i>'}<div><b>T.C.</b><b>${esc(ustHarf(ustMakam()))}</b><b>${esc(ustHarf(okulAdi(k)))} MÜDÜRLÜĞÜ</b></div><i></i></div>`;
function sirkuHtml(){
  return listeler().map(({k,l})=>`<section class="evb">${ust(k)}<div class="evb-baslik">TEBLİĞ-TEBELLÜĞ İMZA SİRKÜSÜ</div><table class="b"><tbody><tr><th>Gönderen makam</th><td colspan="3">${esc(s.makam)}</td></tr><tr><th>Yazının tarihi</th><td>${trTarih(s.yaziTarih)}</td><th>Sayısı</th><td>${esc(s.sayi)}</td></tr><tr><th>Konusu</th><td colspan="3">${esc(s.konu)}</td></tr>${s.ozet?`<tr><th>Açıklama</th><td colspan="3">${esc(s.ozet)}</td></tr>`:''}</tbody></table><p>Yukarıda tarihi, sayısı ve konusu belirtilen yazıyı okudum ve bilgi edindim.</p><table class="l"><thead><tr><th style="width:10mm">Sıra</th><th>Adı soyadı</th><th style="width:48mm">Görevi</th><th style="width:26mm">Tarih</th><th style="width:34mm">İmza</th></tr></thead><tbody>${l.map((x,i)=>`<tr><td class="o">${i+1}</td><td>${esc(x.ad)}</td><td>${esc(x.gorev)}</td><td class="o">${trTarih(s.tebligTarih)}</td><td></td></tr>`).join('')}</tbody></table><div class="evb-imza"><b>Tebliğ eden</b><span>${esc(s.eden)}</span><span>${esc(s.edenGorev)}</span></div></section>`).join('');
}
function nusha(x){
  const k=x.okul.length===1?x.okul[0]:'',yer=okulAdi(k),satir=(a,v,sag='')=>`<tr><td class="tbb-l">${a}</td><td class="tbb-c">:</td><td class="tbb-v" colspan="2">${esc(v)}${sag?`<span class="tbb-sag">${esc(sag)}</span>`:''}</td></tr>`,yt=trTarih(s.yaziTarih);
  return `<section class="tbb-nusha"><div class="tbb-ust"><b>T.C.</b><b>${esc(ustHarf(ustMakam()))}</b><b>${esc(ustHarf(yer))} MÜDÜRLÜĞÜ</b></div><div class="tbb-baslik">TEBLİĞ/TEBELLÜĞ BELGESİ</div><table class="ka-table tbb-tablo"><tbody>${satir('Tebliğ Edilen Yazının Kime Gönderildiği',x.ad)}${satir('Tebliğ Tarihindeki Görevi ve Yeri',x.gorev,yer)}${satir('Tebliğ Edenin Adı Soyadı ve Görevi',s.eden,s.edenGorev)}${satir('Yazıyı Gönderen Makam',s.makam)}${satir('Tebliğ Yazısının Tarih ve Sayısı',yt,s.sayi)}${satir('Yazının/Tebliğin Konusu',s.konu)}${satir('Tebliğin Yapıldığı Tarih ve Saat',trTarih(s.tebligTarih),s.tebligSaat)}<tr><td class="tbb-beyan" colspan="4">${esc(s.makam||'……………………')}’nün yukarıdaki ${yt||'…/…/……'} tarih ve ${esc(s.sayi||'……')} sayılı yazısını tebellüğ ettim.</td></tr></tbody></table><div class="tbb-imza"><div><b>TEBLİĞ EDEN</b><span>${esc(s.eden)}</span><span>${esc(s.edenGorev)}</span><small>(İmza-Mühür)</small></div><div><b>TEBLİĞ TARİHİ VE SAATİ</b><span>${trTarih(s.tebligTarih)}</span><span>${esc(s.tebligSaat)}</span></div><div><b>TEBELLÜĞ EDEN</b><span>${esc(x.ad)}</span><span>${esc(x.gorev)}</span></div></div></section>`;
}
const belgeHtml=()=>kisiler().map(x=>`<div class="tbb-sayfa">${nusha(x)}<div class="tbb-kes" aria-hidden="true"></div>${nusha(x)}</div>`).join('');
async function yazdir(tur){
  if(!kisiler().length)return global.toast?.('Önce muhatap seçin.');
  try{
    if(!global.ReportEngine?.printReport)await global.AppLoader?.loadScript?.('js/modules/report-engine.js?v=18');
    sakla();const b=tur==='belge';
    await global.ReportEngine.printReport(b?'Tebliğ-Tebellüğ Belgesi':'Tebliğ-Tebellüğ İmza Sirküsü',b?belgeHtml():sirkuHtml(),{fileName:b?'Teblig_Tebellug_Belgesi':'Teblig_Tebellug_Imza_Sirkusu',yon:'dikey',logoGoster:false,baslikGoster:false,tarihGoster:false,okulAdi:' ',ozellestirilebilir:false,duzenle:true,kenarBosluk:b?15:20,fontSize:11.5,extraHead:CSS,akis:true});
    render();
  }catch(e){global.toast?.(e?.message||'Belge oluşturulamadı.')}
}

/* ── olaylar ── */
function tikla(e){
  const t=e.target.closest?.('button');if(!t||!root?.contains(t))return;const v=t.dataset;
  if('tebligSec'in v)return void MS().ac({baslik:'Kime tebliğ edilecek?',kicker:s.konu||'Tebliğ-tebellüğ',hedef:s.hedef,ekKisiler:personel(),onay:h=>{s.hedef=h;render()}});
  if('tebligCikti'in v)return void yazdir(v.tebligCikti);
  if('tebligYeni'in v){s=yeni();return render()}
  if('tebligAc'in v){const k=kayitlar.find(x=>x.id===v.tebligAc);if(k){s={...yeni(),...JSON.parse(JSON.stringify(k))};render();root.scrollIntoView?.({block:'start'})}return}
  if('tebligSil'in v){if(global.confirm&&!global.confirm('Bu tebliğ kaydı silinsin mi?'))return;kayitlar=kayitlar.filter(x=>x.id!==v.tebligSil);yaz();return render()}
}
const girdi=e=>{const k=e.target?.dataset?.tebligField;if(k)s[k]=e.target.value};
async function open(target=document.getElementById('v2ModuleRoot')){
  if(!target)return false;unmount();root=target;mounted=true;MS()?.sahiplen?.('teblig');const SE=global.SyncEngine,C=global.COL;
  if(SE&&C){const t=['ogretmenler','personel','siniflar','kurulKomisyonlar','sosyalKulupler','belirliGunler','okulBilgileri'].filter(k=>C[k]);t.forEach(k=>SE.register(k,C[k]));await SE.localHydrate(t);SE.schedule?.(100)}
  if(!mounted||root!==target)return false;
  s=yeni();yukle();root.onclick=tikla;root.oninput=girdi;dinleme=global.KaPrefs?.remoteListen?.(uzakGeldi)||null;
  ['data.ogretmenler','data.personel','data.okulBilgileri'].forEach(p=>{const u=global.AppStore?.subscribe?.(p,()=>{if(!root?.contains(document.activeElement)||!/^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName||''))requestAnimationFrame(render)});if(u)off.push(u)});
  render();return true;
}
function unmount(){off.forEach(f=>{try{f()}catch(_){}});off=[];try{dinleme?.()}catch(_){}dinleme=null;MS()?.kapat?.('teblig');if(root){/* Kök öğe sayfalar arasında ortaktır: yalnız kendi dinleyicimiz bırakılır, yeni sayfanınki korunur. */if(root.onclick===tikla)root.onclick=null;if(root.oninput===girdi)root.oninput=null}root=null;mounted=false;cizildi=false}
global.addEventListener('koruk:module-ready',e=>{if(mounted&&e.detail?.name&&(!root||!root.querySelector('[data-teblig-page]')))unmount()});
global.TebligPage={open,unmount,render,sirkuHtml,belgeHtml,listeler,durum:v=>{if(v)s={...yeni(),...v};return s}};
})(window);
