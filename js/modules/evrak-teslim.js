/* Koruk Asistan — Evrak teslimi: imza çizelgesi, dönem sonu ve sene sonu tebliği
 * Üç menü sayfası aynı düzeni kullanır: okul ve tarih → evraklar (her satırda muhatabı) → öğretmenler → çıktılar.
 * Her evrakın muhatabı grup ya da tek tek kişi olarak seçilir (muhatap-secici.js); ilkokul ve ortaokul için belgeler ayrı ayrı, kendi okul adıyla hazırlanır.
 * Evrak listesi ve varsayılan muhataplar evrak-katalog.js, kişiler okul-gorevleri.js kaynağından gelir.
 * Ayarlar kullanıcının personelOgretmenListeleri kaydındadır (DeviceData → SyncEngine → Firestore); telefon ve bilgisayar aynı durumu görür. */
(function(global){
'use strict';
if(global.EvrakTeslimPage)return;

const TYPE='personelOgretmenListeleri';
const {DONEMLER,KIMDEN,GRUPLAR,KATALOG,egitimYili}=global.EvrakKatalog||{};
if(!KATALOG)throw new Error('evrak-katalog.js yüklenmedi.');
const OG=()=>global.OkulGorevleri,MS=()=>global.MuhatapSecici;

const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const arr=t=>{const v=global.AppStore?.data?.(t);return Array.isArray(v)?v:[]};
const clone=v=>JSON.parse(JSON.stringify(v));
const user=()=>global.AKTIF_KULLANICI||global.AppStore?.get?.('session.user')||{};
const uid=()=>String(user().uid||'').trim();
const recordId=()=>`evrak_teslim_${uid()}`.replace(/[^\w-]/g,'_');
const upper=s=>String(s||'').replace(/\s+/g,' ').trim().toLocaleUpperCase('tr');
const norm=s=>String(s||'').toLocaleLowerCase('tr');
const tempId=()=>`o_${Date.now().toString(36)}_${Math.random().toString(36).slice(2,6)}`;
const teacherName=t=>String(t?.adSoyad||[t?.ad,t?.soyad].filter(Boolean).join(' ')||'').replace(/\s+/g,' ').trim();
function school(){const l=arr('okulBilgileri');return l.find(x=>x.id==='ayarlar')||l[0]||global.okulBilgileriAyari||{}}
const imzaAd=s=>{const w=String(s||'').trim().split(/\s+/).filter(Boolean);if(!w.length)return'';const son=w.pop().toLocaleUpperCase('tr');return[...w.map(x=>x.charAt(0).toLocaleUpperCase('tr')+x.slice(1).toLocaleLowerCase('tr')),son].join(' ')};
const trTarih=v=>/^\d{4}-\d{2}-\d{2}$/.test(String(v||''))?String(v).split('-').reverse().join('.'):'';
const KADEME_AD={ilkokul:'İlkokul',ortaokul:'Ortaokul'};
const SAYFA={
  cizelge:{baslik:'Evrak Teslim İmza Çizelgesi',ana:'cizelge'},
  donem1:{baslik:'Dönem Sonu Evrak Teslimi Tebliği',ana:'teblig',vurgu:'birinci dönem sonu',dosya:'Donem_Sonu_Evrak_Teslimi_Tebligi'},
  sonu:{baslik:'Sene Sonu Evrak Teslimi Tebliği',ana:'teblig',vurgu:'sene sonu',dosya:'Sene_Sonu_Evrak_Teslimi_Tebligi'}
};
const DONEM_KONU={basi:{baslik:'Sene Başı Evrak Teslimi Tebliği',vurgu:'sene başı',dosya:'Sene_Basi_Evrak_Teslimi_Tebligi'},donem1:SAYFA.donem1,sonu:SAYFA.sonu};
const CIKTILAR=[
  ['teblig','Tebliğ yazısı','Resmî yazı: yapılacak işler, muhatapları ve tebellüğ imza listesi'],
  ['kisi','Kişiye özel tebliğ','Her öğretmene ayrı sayfa; yalnız kendisinden istenenler yazar'],
  ['cizelge','Teslim imza çizelgesi','Evraklar sütunda, öğretmenler satırda; teslim edildikçe imzalanır']
];

let view='cizelge',root=null,mounted=false,cizildi=false,unsubs=[],preparedFor='',persistTimer=null,renderQueued=false,acikGrup=new Set();
let state=blank();

function blank(){return{donem:'basi',okul:'',secili:{basi:null,donem1:null,sonu:null},hedef:{},ozel:[],cikarilan:[],eklenen:[],yazi:{}}}
async function prepare(){
  const id=uid(),col=global.COL;if(!global.SyncEngine||!col)return false;
  const defs={ogretmenler:col.ogretmenler,siniflar:col.siniflar,kurulKomisyonlar:col.kurulKomisyonlar,sosyalKulupler:col.sosyalKulupler,belirliGunler:col.belirliGunler,okulBilgileri:col.okulBilgileri},types=[];
  Object.entries(defs).forEach(([t,c])=>{if(c){global.SyncEngine.register(t,c);types.push(t)}});
  if(id&&col.ogretmenListeKayit&&preparedFor!==id){preparedFor=id;global.SyncEngine.register(TYPE,col.ogretmenListeKayit,{query:q=>q.where('sahipUid','==',id)});types.push(TYPE)}
  await global.SyncEngine.localHydrate(types);global.SyncEngine.schedule?.(100);return true;
}
function durumOku(s){
  const d=blank(),pick=k=>Array.isArray(s.secili?.[k])?s.secili[k].map(String):null,donem=k=>DONEMLER.some(x=>x[0]===k),hedef={};
  /* Eski kayıtlar tek grup saklıyordu (kimden: {id:'zumre'}). */
  Object.entries(s.kimden||{}).forEach(([k,v])=>{if(typeof v==='string'&&v)hedef[k]={gruplar:[v],ekle:[],haric:[]}});
  Object.entries(s.hedef||{}).forEach(([k,v])=>{if(v&&typeof v==='object')hedef[k]=MS()?.temiz?.(v)||clone(v)});
  return{donem:donem(s.donem)?s.donem:d.donem,okul:['ilkokul','ortaokul'].includes(s.okul)?s.okul:'',secili:{basi:pick('basi'),donem1:pick('donem1'),sonu:pick('sonu')},hedef,
    ozel:(Array.isArray(s.ozel)?clone(s.ozel):[]).map(o=>({...o,donem:donem(o.donem)?o.donem:'basi'})),cikarilan:Array.isArray(s.cikarilan)?s.cikarilan.map(String):[],eklenen:Array.isArray(s.eklenen)?clone(s.eklenen):[],yazi:s.yazi&&typeof s.yazi==='object'?clone(s.yazi):{}};
}
function loadState(){const rec=global.DeviceData?.list?.(TYPE)?.find?.(x=>x.id===recordId()&&x.sahipUid===uid());state=rec?.state&&typeof rec.state==='object'?durumOku(rec.state):blank()}
function persist(){
  const id=uid(),col=global.COL?.ogretmenListeKayit;if(!id||!col||!global.DeviceData)return Promise.resolve(false);
  return global.DeviceData.set(TYPE,col,recordId(),{scope:'evrak-teslim-cizelgesi',sahipUid:id,state:clone(state),guncellenme:new Date().toISOString()},{merge:false}).catch(e=>{console.warn('[EvrakTeslim]',e?.message||e);return false});
}
function persistSoon(){clearTimeout(persistTimer);persistTimer=setTimeout(()=>void persist(),350)}

/* ── model ── */
const donemi=()=>view==='cizelge'?state.donem:view;
const okullar=()=>OG()?.ortakOkul?.()?(state.okul?[state.okul]:['ilkokul','ortaokul']):[''];
const okulAdi=k=>String((k?global.SchoolIdentity?.okulAdi?.(k):global.SchoolIdentity?.okulAdi?.({siniflar:['1','5']}))||school().okulAdi||'').trim();
const items=(d=donemi())=>[...KATALOG.filter(e=>e.donem===d),...state.ozel.filter(o=>o.donem===d).map(o=>({id:o.id,donem:d,grup:'ozel',ad:o.ad,yazi:o.ad,kimden:'herkes'}))];
const hedefi=e=>state.hedef[e.id]||{gruplar:[e.kimden],ekle:[],haric:[]};
function selectedIds(d=donemi()){const all=items(d).map(e=>e.id),s=state.secili[d];return s?new Set(s.filter(id=>all.includes(id))):new Set(all)}
/* Kayıtta olmayan (ör. ücretli) öğretmenler elle eklenir; okulu bilindiği için gruplara katılır. */
const elleKisiler=()=>state.eklenen.map(t=>({id:String(t.id),ad:upper(t.ad),alt:String(t.brans||'').trim(),gruplar:['herkes',...(t.okul?[t.okul]:['ilkokul','ortaokul'])]}));
function teachers(k=''){
  const gone=new Set(state.cikarilan),l=(OG()?.ogretmenler?.()||[]).filter(t=>!OG().idareciMi(t.id)).map(t=>({id:String(t.id),ad:upper(teacherName(t)),brans:String(t.brans||'').trim(),okul:OG().kademeleri(t.id)}));
  return[...l,...state.eklenen.map(t=>({id:String(t.id),ad:upper(t.ad),brans:String(t.brans||'').trim(),okul:t.okul?[t.okul]:['ilkokul','ortaokul'],elle:true}))]
    .map(t=>({...t,cikti:!gone.has(t.id)})).filter(t=>!k||!t.okul.length||t.okul.includes(k)).sort((a,b)=>a.ad.localeCompare(b.ad,'tr'));
}
const muhatap=e=>new Set((MS()?.kisiler?.(hedefi(e),elleKisiler())||[]).map(p=>p.id));
/* Bir okulun belgesi: o okulda çalışanlar, onlardan en az birinden istenen seçili evraklar ve kimin neyi vereceği. */
function belge(k,d=donemi()){
  const sel=selectedIds(d),kisiler=teachers(k).filter(t=>t.cikti),ids=new Set(kisiler.map(t=>t.id));let no=0;
  const sira=['idari','ozel','rehberlik','kulup'],satirlar=items(d).filter(e=>sel.has(e.id)).map(e=>{const m=[...muhatap(e)].filter(id=>ids.has(id));return{...e,muhatap:new Set(m)}}).filter(e=>e.muhatap.size)
    .sort((a,b)=>sira.indexOf(a.grup)-sira.indexOf(b.grup)).map(e=>({...e,no:++no}));
  const o=school(),il=String(o.il||'').trim(),ilce=String(o.ilce||'').trim(),md=arr('ogretmenler').find(x=>String(x.id)===String(o.mudurId||o.mudirId||'')),y=state.yazi[d]||{};
  return{k,d,konu:y.konu||DONEM_KONU[d].baslik,vurgu:DONEM_KONU[d].vurgu,yil:egitimYili(),satirlar,kisiler:kisiler.filter(t=>satirlar.some(e=>e.muhatap.has(t.id))),bosta:kisiler.filter(t=>!satirlar.some(e=>e.muhatap.has(t.id))),
    gruplar:sira.map(g=>({key:g,ad:g==='ozel'?'Diğer İş ve Evraklar':GRUPLAR[g],rows:satirlar.filter(e=>e.grup===g)})).filter(g=>g.rows.length),
    okul:okulAdi(k)||'............................',logo:global.SchoolIdentity?.logo?.(k||{siniflar:['1','5']})||'',ustMakam:(!ilce||/merkez/i.test(ilce))&&il?`${il} Valiliği`:`${ilce||'............'} Kaymakamlığı`,
    mudur:y.mudur||imzaAd(md?teacherName(md):String(o.mudurAdSoyad||o.mudurAdi||''))||'..........................',unvan:'Okul Müdürü',sayi:y.sayi||'',tarih:trTarih(y.tarih),son:trTarih(y.son),not:String(y.not||'').trim()};
}
/* Yazıda "kimden": o okulun bütün öğretmenleriyse boş; az kişiyse adları, değilse grup adı. */
function kimdenMetni(e,b){
  if(e.muhatap.size===b.toplamKisi)return'Tüm öğretmenler';
  const h=hedefi(e),adlar=b.herkes.filter(t=>e.muhatap.has(t.id)).map(t=>imzaAd(t.ad));
  if(h.gruplar.length===1&&!h.ekle.length&&!h.haric.length&&!['herkes','ilkokul','ortaokul'].includes(h.gruplar[0]))return (OG()?.grupAdi?.(h.gruplar[0])||'').replace(/ \([^)]*\)$/,'');
  return adlar.length<=3?adlar.join(', '):`${adlar.length} öğretmen`;
}
const tamBelge=(k,d)=>{const b=belge(k,d);b.herkes=[...b.kisiler,...b.bosta];b.toplamKisi=b.herkes.length;b.satirlar.forEach(e=>{e.kimdenMetin=kimdenMetni(e,b)});return b};
const belgeler=(d=donemi())=>okullar().map(k=>tamBelge(k,d)).filter(b=>b.satirlar.length&&b.kisiler.length);
/* 1, 2, 3, 5 → "1–3, 5" */
function aralik(l){const out=[];l.forEach(n=>{const s=out[out.length-1];if(s&&n===s[1]+1)s[1]=n;else out.push([n,n])});return out.map(([a,b])=>a===b?`${a}`:b===a+1?`${a}, ${b}`:`${a}–${b}`).join(', ')}

/* ── ekran ── */
const okulEtiketi=e=>{const s=new Set();muhatap(e).forEach(id=>{const t=teacherMap.get(id);(t?.okul||[]).forEach(k=>s.add(k))});return s.size===1&&OG()?.ortakOkul?.()?[...s][0]:''};
let teacherMap=new Map();
function itemRow(e,on){
  const n=[...muhatap(e)].filter(id=>teacherMap.get(id)?.cikti).length,ok=okulEtiketi(e);
  return `<div class="evt-satir${on?'':' is-kapali'}${on&&!n?' is-bos':''}" data-ev-row="${esc(e.id)}"><label><input type="checkbox" data-ev-check="${esc(e.id)}" ${on?'checked':''}><span>${esc(e.ad)}</span></label><button type="button" class="evt-kime${ok?` is-${ok}`:''}" data-ev-kime="${esc(e.id)}" aria-label="${esc(`${e.ad}: muhatabı değiştir`)}">${n?`<b>${esc(MS()?.etiket?.(hedefi(e),elleKisiler())||'')}</b><small>${n} kişi</small>`:'<b>Muhatap yok</b><small>Kişi seçin</small>'}</button>${e.grup==='ozel'?`<button type="button" class="ka-icon-button" data-ev-ozel-sil="${esc(e.id)}" aria-label="${esc(e.ad)} maddesini sil">×</button>`:''}</div>`;
}
function itemsHtml(){
  const sel=selectedIds(),k=okullar(),list=items(),tek=k.length===1&&k[0]?k[0]:'';
  /* Tek okul seçiliyken öteki okula özgü evraklar listelenmez. */
  const gor=tek?list.filter(e=>{const ok=okulEtiketi(e);return!ok||ok===tek}):list;
  return ['idari','rehberlik','kulup','ozel'].map(g=>{
    const rows=gor.filter(e=>e.grup===g);if(!rows.length)return'';const n=rows.filter(e=>sel.has(e.id)).length,acik=acikGrup.has(g);
    return `<section class="evt-grup"><div class="evt-grup__bas"><button type="button" data-ev-grup="${g}" aria-expanded="${acik}"><strong>${esc(GRUPLAR[g])}</strong><small>${n} / ${rows.length} seçili</small><i aria-hidden="true">${acik?'⌃':'⌄'}</i></button>${acik?`<button type="button" class="ka-btn ka-btn--secondary ka-btn--sm" data-ev-toplu="${g}:${n===rows.length?0:1}">${n===rows.length?'Hiçbiri':'Hepsi'}</button>`:''}</div>${acik?rows.map(e=>itemRow(e,sel.has(e.id))).join(''):''}</section>`;
  }).join('');
}
const alan=(ad,ic)=>`<label class="ka-field"><span class="ka-field__label">${ad}</span>${ic}</label>`;
const seg=(l,sec,attr,ad)=>`<nav class="ka-tabs" role="tablist" aria-label="${ad}">${l.map(([k,t])=>`<button type="button" role="tab" class="ka-tab${sec===k?' active':''}" aria-selected="${sec===k}" ${attr}="${k}">${esc(t)}</button>`).join('')}</nav>`;
function ozetHtml(){
  const l=belgeler();if(!l.length)return'<p class="evt-ozet is-bos">Belge için en az bir evrak seçin ve muhatabını belirleyin.</p>';
  return `<div class="evt-ozet">${l.map(b=>`<div><span>${esc(b.okul)}</span><small>${b.satirlar.length} evrak, ${b.kisiler.length} öğretmen${b.bosta.length?`; ${b.bosta.length} öğretmenden evrak istenmiyor`:''}</small></div>`).join('')}</div>`;
}
function ogretmenHtml(){
  const l=teachers(okullar().length===1?okullar()[0]:'');
  return `<div class="mse-liste">${l.map(t=>`<label class="mse-kisi"><input type="checkbox" data-ev-kisi="${esc(t.id)}" ${t.cikti?'checked':''}><span><b>${esc(t.ad)}</b><small>${esc([t.brans,t.okul.map(k=>KADEME_AD[k]).join(', ')].filter(Boolean).join(', ')||'Branşı yazılmamış')}</small></span>${t.elle?`<button type="button" class="ka-icon-button" data-ev-elle-sil="${esc(t.id)}" aria-label="${esc(t.ad)} kaydını sil">×</button>`:''}</label>`).join('')||'<p class="ka-muted">Öğretmen kaydı bulunamadı.</p>'}</div>`;
}
function pageHtml(){
  const d=donemi(),y=state.yazi[d]||{},ana=SAYFA[view].ana,sirali=[...CIKTILAR].sort((a,b)=>(b[0]===ana)-(a[0]===ana)),ortak=OG()?.ortakOkul?.();
  teacherMap=new Map(teachers().map(t=>[t.id,t]));
  return `<section class="ka-page ka-stack evt" data-evrak-teslim-page data-ev-view="${view}">
<header class="ka-page-head"><div><h2>${esc(SAYFA[view].baslik)}</h2></div></header>
<article class="ka-card"><div class="ka-card__body ka-stack"><div class="evt-bas"><h3>Okul, tarih ve çıktılar</h3></div>${view==='cizelge'?seg(DONEMLER,state.donem,'data-ev-donem','Dönem'):''}${ortak?seg([['','İki okul ayrı ayrı'],['ilkokul','İlkokul'],['ortaokul','Ortaokul']],state.okul,'data-ev-okul','Okul'):''}
<div class="evt-alanlar">${alan('Son teslim tarihi',`<input type="date" data-ev-yazi="son" value="${esc(y.son||'')}">`)}${alan('Yazının tarihi',`<input type="date" data-ev-yazi="tarih" value="${esc(y.tarih||'')}">`)}${alan('Sayı',`<input type="text" data-ev-yazi="sayi" value="${esc(y.sayi||'')}" placeholder="E-...">`)}</div>
<div data-ev-ozet>${ozetHtml()}</div><div class="evt-cikti">${sirali.map(([k,ad,alt],i)=>`<button type="button" class="${i?'':'is-ana'}" data-ev-cikti="${k}"><strong>${esc(ad)}</strong><small>${esc(alt)}</small></button>`).join('')}</div></div></article>
<article class="ka-card"><div class="ka-card__body ka-stack"><div class="evt-bas"><h3>Evraklar ve muhatapları</h3><p>Renkli kutuya dokunup evrakın kimden isteneceğini değiştirin. Grup ya da tek tek kişi seçebilirsiniz.</p></div><div data-ev-items>${itemsHtml()}</div>
<div class="evt-ekle"><input class="ka-input" data-ev-new-item data-form-disi maxlength="160" placeholder="Listede olmayan evrak ya da iş" aria-label="Listede olmayan evrak ya da iş"><button class="ka-btn" type="button" data-ev-add-item>Ekle</button></div>${Object.keys(state.hedef).some(id=>items().some(e=>e.id===id))?'<button type="button" class="ka-btn ka-btn--secondary ka-btn--sm" data-ev-varsayilan>Muhatapları ilk hâline döndür</button>':''}</div></article>
<details class="ka-card evt-ac" ${acikGrup.has('ogretmen')?'open':''} data-ev-ac="ogretmen"><summary><strong>Öğretmenler</strong><small>${teachers().filter(t=>t.cikti).length} kişi listede; uzun süreli izinli olanı çıkarabilir, kaydı olmayanı ekleyebilirsiniz</small></summary><div class="ka-card__body ka-stack">${ogretmenHtml()}
<div class="evt-ekle"><input class="ka-input" data-ev-new-teacher data-form-disi maxlength="60" placeholder="Kaydı olmayan öğretmen: ad soyad" aria-label="Kaydı olmayan öğretmenin adı soyadı">${ortak?'<select class="ka-input" data-ev-new-okul data-form-disi aria-label="Okulu"><option value="ilkokul">İlkokul</option><option value="ortaokul">Ortaokul</option><option value="">İki okul</option></select>':''}<button class="ka-btn" type="button" data-ev-add-teacher>Ekle</button></div></div></details>
<details class="ka-card evt-ac" ${acikGrup.has('yazi')?'open':''} data-ev-ac="yazi"><summary><strong>Yazı metni ve EBYS</strong><small>Konu, ek açıklama, imza ve EBYS’ye yapıştırılacak metin</small></summary><div class="ka-card__body ka-stack"><div class="evt-alanlar">${alan('Konu',`<input type="text" data-ev-yazi="konu" value="${esc(y.konu||DONEM_KONU[d].baslik)}">`)}${alan('İmzalayan',`<input type="text" data-ev-yazi="mudur" value="${esc(y.mudur||'')}" placeholder="Okul müdürü">`)}</div>${alan('Yazıya eklenecek açıklama',`<textarea rows="2" data-ev-yazi="not" placeholder="Boş bırakılabilir">${esc(y.not||'')}</textarea>`)}
<p class="evt-not">EBYS’de Evrak Oluştur, Editör, Kaynak alanına yapıştırın. Başlık, sayı, tarih ve imzayı EBYS kendisi basar; konu Bilgileri sekmesine yazılır.</p><div class="ka-row ka-wrap">${belgeler().map(b=>`<button class="ka-btn ka-btn--secondary" type="button" data-ev-copy="${b.k}">${esc(b.k?`${KADEME_AD[b.k]} yazısını kopyala`:'Yazıyı kopyala')}</button>`).join('')}</div><textarea class="ka-input evt-kod" data-ev-code readonly hidden rows="4" aria-label="EBYS metni"></textarea></div></details>
</section>`;
}
function keepScroll(fn){
  let el=root?.parentElement;while(el&&!(el.scrollHeight>el.clientHeight&&/(auto|scroll)/.test(getComputedStyle(el).overflowY)))el=el.parentElement;
  const sc=el||document.scrollingElement,top=sc?sc.scrollTop:0;fn();if(sc)sc.scrollTop=top;
}
function render(){
  if(!mounted||!root)return;
  /* başka sayfaya geçildiyse sonradan gelen veri o sayfanın üstüne çizilmez */
  if(cizildi&&!root.querySelector('[data-evrak-teslim-page]')){unmount();return}
  keepScroll(()=>{root.innerHTML=pageHtml()});cizildi=true;global.PermissionService?.apply?.(root);
}
function renderSoon(){if(renderQueued)return;renderQueued=true;requestAnimationFrame(()=>{renderQueued=false;render()})}
function ozetYenile(){teacherMap=new Map(teachers().map(t=>[t.id,t]));const o=root?.querySelector('[data-ev-ozet]');if(o)o.innerHTML=ozetHtml()}

/* ── çıktılar ── */
const RAPOR_CSS=`<style>.ka-report .evb{font-family:"Times New Roman",Times,serif;font-size:11.5pt;line-height:1.35;color:#000}.ka-report .evb+.evb{break-before:page;page-break-before:always}.ka-report .evb-ust{display:grid;grid-template-columns:19mm 1fr 19mm;align-items:center;margin:0 0 5mm;text-align:center;line-height:1.3}.ka-report .evb-ust img{width:18mm;height:18mm;object-fit:contain}.ka-report .evb-ust b{display:block}.ka-report .evb-bilgi{display:flex;justify-content:space-between;gap:8mm;margin:0 0 5mm}.ka-report .evb-bilgi span{display:block}.ka-report .evb-hitap{margin:0 0 5mm;text-align:center;font-weight:700}.ka-report .evb p{margin:0 0 3mm;text-align:justify;text-indent:12mm}.ka-report .evb table{width:99.7%!important;border-collapse:collapse!important;margin:0 0 4mm!important;font-size:10pt!important}.ka-report .evb th,.ka-report .evb td{border:.25mm solid #444!important;padding:1mm 1.8mm!important;text-align:left!important;vertical-align:middle!important}.ka-report .evb thead th{background:#eef2f7!important;font-weight:700!important;text-align:center!important}.ka-report .evb tr{break-inside:avoid!important;page-break-inside:avoid!important}.ka-report .evb .g td{background:#f7f7f4!important;font-weight:700!important}.ka-report .evb .o{text-align:center!important}.ka-report .evb-imza{margin:9mm 0 0 auto;width:60mm;text-align:center;break-inside:avoid;page-break-inside:avoid}.ka-report .evb-imza span{display:block}.ka-report .evb table{table-layout:fixed!important}.ka-report .evb :is(th,td){font-size:inherit!important;line-height:1.25!important;box-sizing:border-box}.ka-report .evb-liste{margin-top:10mm;break-inside:avoid;page-break-inside:avoid}.ka-report .evb-son{break-inside:avoid;page-break-inside:avoid}.ka-report .evb-kisi table{font-size:10pt!important}.ka-report .evb-kisi :is(th,td){padding:.7mm 1.6mm!important}.ka-report .evb-baslik{margin:0 0 4mm;text-align:center;font-weight:700;font-size:12.5pt}.ka-report .evb-iki{display:grid;grid-template-columns:1fr 1fr;gap:20mm;margin-top:10mm;text-align:center;break-inside:avoid;page-break-inside:avoid}.ka-report .evb-iki span{display:block}</style>`;
const ust=b=>`<div class="evb-ust">${b.logo?`<img src="${esc(b.logo)}" alt="">`:'<i></i>'}<div><b>T.C.</b><b>${esc(upper(b.ustMakam))}</b><b>${esc(upper(b.okul))} MÜDÜRLÜĞÜ</b></div><i></i></div>`;
const NOKTA='…… / …… / 20……';
const giris=b=>`${b.yil} eğitim öğretim yılı ${b.vurgu} itibarıyla tamamlanması gereken iş ve işlemler ile okul idaresine teslim edilecek evraklar, sorumlu öğretmenleriyle birlikte aşağıda belirtilmiştir.`;
const gerek=b=>`Belirtilen iş ve işlemlerin tamamlanarak evrakların en geç <b>${b.son||NOKTA}</b> tarihine kadar okul idaresine teslim edilmesi hususunda gereğini rica ederim.`;
const imza=b=>`<div class="evb-imza"><span>${esc(b.mudur)}</span><span>${esc(b.unvan)}</span></div>`;
function isTablosu(b,satirlar=b.satirlar,teslim=false){
  const gr=b.gruplar.map(g=>({ad:g.ad,rows:g.rows.filter(e=>satirlar.includes(e))})).filter(g=>g.rows.length),n=teslim?4:3;let i=0;
  return `<table><thead><tr><th style="width:9mm">Sıra</th><th>Yapılacak iş / teslim edilecek evrak</th>${teslim?'<th style="width:26mm">Teslim tarihi</th><th style="width:26mm">Teslim alan</th>':'<th style="width:50mm">Sorumlu</th>'}</tr></thead><tbody>${gr.map(g=>`${gr.length>1?`<tr class="g"><td colspan="${n}">${esc(g.ad)}</td></tr>`:''}${g.rows.map(e=>`<tr><td class="o">${teslim?++i:e.no}</td><td>${esc(e.yazi||e.ad)}</td>${teslim?'<td></td><td></td>':`<td>${esc(e.kimdenMetin)}</td>`}</tr>`).join('')}`).join('')}</tbody></table>`;
}
function tebligYazisi(b){
  return `<section class="evb">${ust(b)}<div class="evb-bilgi"><div><span>Sayı : ${esc(b.sayi||'E-………………')}</span><span>Konu : ${esc(b.konu)}</span></div><span>${b.tarih||NOKTA}</span></div><div class="evb-hitap">OKULUMUZ ÖĞRETMENLERİNE</div><p>${esc(giris(b))}</p>${isTablosu(b)}<div class="evb-son">${b.not?`<p>${esc(b.not)}</p>`:''}<p>${gerek(b)}</p>${imza(b)}</div><div class="evb-liste"><div class="evb-baslik">TEBELLÜĞ İMZA LİSTESİ</div><p>${esc(b.konu)} konulu yazıyı okudum. Karşımda sıra numarası yazılı iş ve evraklardan sorumlu olduğumu öğrendim.</p><table><thead><tr><th style="width:9mm">Sıra</th><th style="width:46mm">Adı soyadı</th><th style="width:34mm">Branşı</th><th>Sorumlu olduğu maddeler</th><th style="width:23mm">Tebliğ tarihi</th><th style="width:27mm">İmza</th></tr></thead><tbody>${b.kisiler.map((t,i)=>`<tr style="height:9mm"><td class="o">${i+1}</td><td>${esc(t.ad)}</td><td>${esc(t.brans)}</td><td>${aralik(b.satirlar.filter(e=>e.muhatap.has(t.id)).map(e=>e.no))}</td><td></td><td></td></tr>`).join('')}</tbody></table></div></section>`;
}
function kisiTebligi(b){
  return b.kisiler.map(t=>{const l=b.satirlar.filter(e=>e.muhatap.has(t.id));return `<section class="evb evb-kisi">${ust(b)}<div class="evb-bilgi"><div><span>Sayı : ${esc(b.sayi||'E-………………')}</span><span>Konu : ${esc(b.konu)}</span></div><span>${b.tarih||NOKTA}</span></div><div class="evb-hitap">Sayın ${esc(t.ad)}${t.brans?`<br>${esc(/öğretmen/i.test(t.brans)?t.brans.replace(/Öğretmenliği/i,'Öğretmeni'):`${t.brans} Öğretmeni`)}`:''}</div><p>${b.yil} eğitim öğretim yılı ${esc(b.vurgu)} itibarıyla sorumlu olduğunuz iş ve işlemler ile teslim edeceğiniz evraklar aşağıdadır. En geç <b>${b.son||NOKTA}</b> tarihine kadar tamamlanarak okul idaresine teslim edilmesini rica ederim.</p>${isTablosu(b,l,true)}${b.not?`<p>${esc(b.not)}</p>`:''}<div class="evb-iki"><div><b>Tebliğ eden</b><span>${esc(b.mudur)}</span><span>${esc(b.unvan)}</span></div><div><b>Tebellüğ eden</b><span>${esc(imzaAd(t.ad))}</span><span>${NOKTA}</span></div></div></section>`}).join('');
}
/* Çizelge: okunaklı kalması için bir sayfaya en çok 24 evrak sütunu; bölüm sınırında bölünür, her sayfada yalnız o evraklardan sorumlu öğretmenler olur. */
const SUTUN_ENCOK=24;
function cizelge(b){
  const sayfalar=[];b.gruplar.forEach(g=>{const parca=Math.ceil(g.rows.length/SUTUN_ENCOK),n=Math.ceil(g.rows.length/parca);for(let i=0;i<g.rows.length;i+=n)sayfalar.push([{ad:g.ad,rows:g.rows.slice(i,i+n)}])});
  /* Küçük bölümler aynı sayfada birleşir. */
  const son=[];sayfalar.forEach(s=>{const o=son[son.length-1],say=l=>l.reduce((t,g)=>t+g.rows.length,0);if(o&&say(o)+say(s)<=SUTUN_ENCOK)o.push(...s);else son.push([...s])});
  const donem=DONEMLER.find(x=>x[0]===b.d)?.[1]||'';
  return son.map((gr,s)=>{
    const cols=gr.flatMap(g=>g.rows),kisi=b.kisiler.filter(t=>cols.some(e=>e.muhatap.has(t.id))),w=Math.min(22,(267-8-46)/cols.length),fs=cols.length>16?7:8;
    return `<section class="evb evc"><div class="evc-ust">${b.logo?`<img src="${esc(b.logo)}" alt="">`:''}<div><b>${esc(upper(b.okul))}</b><span>${esc(upper(`${b.yil} eğitim öğretim yılı ${donem} evrak teslim imza çizelgesi`))}</span></div><small>${b.son?`Son teslim: ${b.son}<br>`:''}Sayfa ${s+1} / ${son.length}</small></div><table style="width:${Math.min(267,54+w*cols.length)}mm"><colgroup><col style="width:8mm"><col style="width:46mm">${cols.map(()=>`<col style="width:${w}mm">`).join('')}</colgroup><thead><tr><th rowspan="2">Sıra</th><th rowspan="2">Adı soyadı</th>${gr.map(g=>`<th colspan="${g.rows.length}">${esc(g.ad)}</th>`).join('')}</tr><tr>${cols.map(e=>`<th class="v"><span style="font-size:${fs}pt">${esc(e.ad)}</span></th>`).join('')}</tr></thead><tbody>${kisi.map((t,i)=>`<tr><td class="o">${i+1}</td><td>${esc(t.ad)}</td>${cols.map(e=>e.muhatap.has(t.id)?'<td></td>':'<td class="yok">–</td>').join('')}</tr>`).join('')}</tbody></table><small class="evc-not">Çizgili gri kutudaki evrak o öğretmenden istenmez. Teslim edilen evrakın kutusu imzalanır.</small></section>`}).join('');
}
const CIZELGE_CSS=`<style>.ka-report .evc :is(th,td){font-size:inherit!important}.ka-report .evc{font-family:Arial,Helvetica,sans-serif;font-size:8.5pt}.ka-report .evc-ust{display:grid;grid-template-columns:16mm 1fr auto;align-items:center;gap:4mm;margin:0 0 3mm}.ka-report .evc-ust img{width:15mm;height:15mm;object-fit:contain}.ka-report .evc-ust b,.ka-report .evc-ust span{display:block}.ka-report .evc-ust b{font-size:12pt}.ka-report .evc-ust small{text-align:right;font-size:8.5pt}.ka-report .evc table{table-layout:fixed!important;font-size:8.5pt!important;margin:0 0 2mm!important}.ka-report .evc th,.ka-report .evc td{padding:.6mm 1mm!important}.ka-report .evc tbody tr{height:8.2mm!important}.ka-report .evc th.v{height:50mm!important;padding:1mm 0!important;vertical-align:bottom!important;font-weight:400!important}.ka-report .evc th.v span{display:block!important;max-height:48mm!important;margin:0 auto!important;writing-mode:vertical-rl!important;transform:rotate(180deg)!important;text-align:left!important;line-height:1.12!important;overflow:hidden!important}.ka-report .evc td.yok{background:#d5d8dc!important;color:#666!important;text-align:center!important}.ka-report .evc-not{font-size:7.5pt}</style>`;
function rapor(tur,d=donemi()){const l=belgeler(d);return l.map(tur==='kisi'?kisiTebligi:tur==='cizelge'?cizelge:tebligYazisi).join('')}
async function yazdir(tur){
  const l=belgeler();if(!l.length)return global.toast?.('Önce en az bir evrak seçin ve muhatabını belirleyin.');
  try{
    if(!global.ReportEngine?.printReport)await global.AppLoader.loadScript('js/modules/report-engine.js?v=19');
    const d=donemi(),yatay=tur==='cizelge',ad=tur==='cizelge'?'Evrak Teslim İmza Çizelgesi':tur==='kisi'?'Kişiye Özel Evrak Teslim Tebliği':DONEM_KONU[d].baslik;
    return await global.ReportEngine.printReport(ad,rapor(tur),{fileName:tur==='cizelge'?`Evrak_Teslim_Imza_Cizelgesi_${d}`:`${DONEM_KONU[d].dosya}${tur==='kisi'?'_Kisiye_Ozel':''}`,yon:yatay?'yatay':'dikey',logoGoster:false,baslikGoster:false,tarihGoster:false,ozellestirilebilir:false,duzenle:true,okulAdi:' ',kenarBosluk:yatay?15:20,fontSize:yatay?8.5:11.5,extraHead:RAPOR_CSS+(yatay?CIZELGE_CSS:''),akis:true});
  }catch(e){global.toast?.(e?.message||'Belge oluşturulamadı.')}
}
/* EBYS Editör > Kaynak alanına yapıştırılacak gövde: başlık, sayı, konu ve imzayı EBYS basar. */
function ebysKodu(b){
  const sp=t=>`<span style="font-family:'Times New Roman'">${t}</span>`,p=t=>`<p style="margin:0 0 10pt; text-indent:35.4pt; text-align:justify">${sp(t)}</p>`,h=(t,al='left')=>`<td style="border:1px solid #000; padding:3pt 5pt; text-align:${al}">${sp(t)}</td>`,tablo=(bas,rows)=>`<table border="1" cellspacing="0" cellpadding="4" style="border-collapse:collapse; width:100%"><thead><tr>${bas.map(c=>`<th style="text-align:center">${sp(c)}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table>`;
  return[p(esc(giris(b))),tablo(['Sıra','Yapılacak iş / teslim edilecek evrak','Sorumlu'],b.satirlar.map(e=>`<tr>${h(e.no,'center')}${h(esc(e.yazi||e.ad))}${h(esc(e.kimdenMetin))}</tr>`)),b.not?p(esc(b.not)):'',p(gerek(b)),tablo(['Sıra','Adı soyadı','Branşı','Sorumlu olduğu maddeler','Tebliğ tarihi','İmza'],b.kisiler.map((t,i)=>`<tr>${h(i+1,'center')}${h(esc(t.ad))}${h(esc(t.brans))}${h(aralik(b.satirlar.filter(e=>e.muhatap.has(t.id)).map(e=>e.no)))}${h('&nbsp;')}${h('&nbsp;')}</tr>`))].filter(Boolean).join('\n');
}
async function kopyala(metin){
  try{await navigator.clipboard.writeText(metin);return global.toast?.('Yazı kopyalandı. EBYS’de Kaynak alanına yapıştırın.')}catch(_){}
  const ta=root?.querySelector('[data-ev-code]');if(ta){ta.hidden=false;ta.value=metin;ta.focus();ta.select();try{if(document.execCommand('copy'))return global.toast?.('Yazı kopyalandı.')}catch(_){}}
  global.toast?.('Kopyalanamadı; metni kutudan seçip kopyalayın.');
}

/* ── olaylar ── */
const kaydetCiz=()=>{persistSoon();render()};
function handleClick(e){
  const t=e.target.closest?.('button');if(!t||!root?.contains(t))return;const v=t.dataset,q=a=>t.hasAttribute(a);
  if(q('data-ev-donem')){state.donem=v.evDonem;return kaydetCiz()}
  if(q('data-ev-okul')){state.okul=v.evOkul;return kaydetCiz()}
  if(q('data-ev-grup')){acikGrup.has(v.evGrup)?acikGrup.delete(v.evGrup):acikGrup.add(v.evGrup);return render()}
  if(q('data-ev-toplu')){const[g,ac]=v.evToplu.split(':'),s=selectedIds();[...root.querySelectorAll('[data-ev-check]')].map(x=>x.dataset.evCheck).filter(id=>items().find(x=>x.id===id)?.grup===g).forEach(id=>ac==='1'?s.add(id):s.delete(id));state.secili[donemi()]=[...s];return kaydetCiz()}
  if(q('data-ev-kime')){const it=items().find(x=>x.id===v.evKime);if(it)MS().ac({baslik:'Kimden istenecek?',kicker:it.ad,hedef:hedefi(it),ekKisiler:elleKisiler(),ekBaslik:'Elle eklenen öğretmenler',onay:h=>{state.hedef[it.id]=h;const s=selectedIds();s.add(it.id);state.secili[donemi()]=[...s];kaydetCiz()}});return}
  if(q('data-ev-varsayilan')){if(global.confirm&&!global.confirm('Bu dönemdeki evrakların muhatapları ilk hâline dönsün mü?'))return;items().forEach(x=>{delete state.hedef[x.id]});return kaydetCiz()}
  if(q('data-ev-add-item')){const ad=String(root.querySelector('[data-ev-new-item]')?.value||'').replace(/\s+/g,' ').trim();if(!ad)return;const id=tempId(),s=selectedIds();state.ozel.push({id,ad,donem:donemi()});s.add(id);state.secili[donemi()]=[...s];acikGrup.add('ozel');return kaydetCiz()}
  if(q('data-ev-ozel-sil')){state.ozel=state.ozel.filter(x=>x.id!==v.evOzelSil);delete state.hedef[v.evOzelSil];return kaydetCiz()}
  if(q('data-ev-add-teacher')){const ad=String(root.querySelector('[data-ev-new-teacher]')?.value||'').replace(/\s+/g,' ').trim();if(!ad)return;state.eklenen.push({id:tempId(),ad,okul:root.querySelector('[data-ev-new-okul]')?.value||''});acikGrup.add('ogretmen');return kaydetCiz()}
  if(q('data-ev-elle-sil')){e.preventDefault();state.eklenen=state.eklenen.filter(x=>String(x.id)!==v.evElleSil);state.cikarilan=state.cikarilan.filter(x=>x!==v.evElleSil);return kaydetCiz()}
  if(q('data-ev-cikti'))return void yazdir(v.evCikti);
  if(q('data-ev-copy')){const b=belgeler().find(x=>x.k===v.evCopy);if(b)void kopyala(ebysKodu(b))}
}
function handleChange(e){
  const el=e.target,v=el?.dataset;if(!el||!root?.contains(el))return;
  if(el.matches('[data-ev-check]')){const s=selectedIds();el.checked?s.add(v.evCheck):s.delete(v.evCheck);state.secili[donemi()]=[...s];return kaydetCiz()}
  if(el.matches('[data-ev-kisi]')){state.cikarilan=el.checked?state.cikarilan.filter(x=>x!==v.evKisi):[...new Set([...state.cikarilan,v.evKisi])];return kaydetCiz()}
  if(el.matches('[data-ev-yazi]')){const d=donemi(),y={...(state.yazi[d]||{})},x=el.value.trim();if(!x||(v.evYazi==='konu'&&x===DONEM_KONU[d].baslik))delete y[v.evYazi];else y[v.evYazi]=x;state.yazi[d]=y;persistSoon();ozetYenile()}
}
function handleKey(e){
  if(e.key!=='Enter')return;const el=e.target,d=el.matches?.('[data-ev-new-item]')?'[data-ev-add-item]':el.matches?.('[data-ev-new-teacher]')?'[data-ev-add-teacher]':'';
  if(d){e.preventDefault();root.querySelector(d)?.click()}
}
function handleToggle(e){const k=e.target?.dataset?.evAc;if(k)e.target.open?acikGrup.add(k):acikGrup.delete(k)}
function bind(){if(!root)return;root.onclick=handleClick;root.onchange=handleChange;root.onkeydown=handleKey;root.addEventListener('toggle',handleToggle,true)}
function subscribe(){
  unsubs.forEach(f=>{try{f()}catch(_){}});unsubs=[];
  ['data.ogretmenler','data.siniflar','data.kurulKomisyonlar','data.sosyalKulupler','data.belirliGunler','data.okulBilgileri'].forEach(p=>{const u=global.AppStore?.subscribe?.(p,()=>{if(!root?.contains(document.activeElement)||!/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName||''))renderSoon()});if(u)unsubs.push(u)});
}
async function open(target=document.getElementById('v2ModuleRoot'),sayfa='cizelge'){
  if(!target)return false;
  unmount();root=target;mounted=true;MS()?.sahiplen?.('evrak-teslim');view=SAYFA[sayfa]?sayfa:'cizelge';acikGrup=new Set(['idari']);
  await prepare();if(!mounted||root!==target)return false;loadState();
  bind();subscribe();render();return true;
}
function unmount(){
  cizildi=false;MS()?.kapat?.('evrak-teslim');if(persistTimer){clearTimeout(persistTimer);persistTimer=null;if(mounted)void persist()}unsubs.forEach(f=>{try{f()}catch(_){}});unsubs=[];
  if(root){/* Kök öğe sayfalar arasında ortaktır: yalnız kendi dinleyicimiz bırakılır, yeni sayfanınki korunur. */if(root.onclick===handleClick)root.onclick=null;if(root.onchange===handleChange)root.onchange=null;if(root.onkeydown===handleKey)root.onkeydown=null;root.removeEventListener('toggle',handleToggle,true)}
  root=null;mounted=false;
}
global.addEventListener('koruk:module-ready',e=>{if(mounted&&e.detail?.name&&(!root||!root.querySelector('[data-evrak-teslim-page]')))unmount()});
global.EvrakTeslimPage={open,unmount,render,KATALOG,KIMDEN,rapor,belgeler,ebysKodu,aralik,durum:(s)=>{if(s)state=durumOku(s);return state}};
})(window);
