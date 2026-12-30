/* Koruk Asistan — Muhatap seçici
 * "Kime tebliğ edilecek / kimden istenecek" sorusunun tek penceresi: üstte gruplar (okul kayıtlarından canlı), altta kişi listesi.
 * Kişinin kutusu gruptan gelen durumu gösterir; işareti kaldırılan kişi hariç tutulur, işaretlenen kişi ayrıca eklenir.
 * Hedef biçimi okul-gorevleri.js ile aynıdır: {gruplar, ekle, haric}.
 * Kullananlar: evrak-teslim.js · teblig.js · evrak-takip.js. */
(function(global){
'use strict';
if(global.MuhatapSecici)return;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const OG=()=>global.OkulGorevleri;
const norm=v=>OG()?.norm?.(v)||String(v||'').toLocaleLowerCase('tr');
let acik=null,tus=null,sahip='';

/* ── pencere ── */
/* kapat('teblig'): sayfa kapanırken yalnız kendi açtığı pencereyi kapatır; sonra açılan sayfanınkine dokunmaz. */
function kapat(kim){if(!acik||(typeof kim==='string'&&kim!==sahip))return false;acik.remove();acik=null;if(tus)document.removeEventListener('keydown',tus);tus=null;if(!document.querySelector('.ka-modal-backdrop'))document.body.classList.remove('ka-layer-open');return true}
/* onay(FormData, form) false döndürürse pencere açık kalır. ek: alt satırda sola yaslanan düğme. */
function pencere({baslik,kicker='',govde,kaydet='Kaydet',onay=null,ek='',odak=true}){
 kapat();const ov=document.createElement('div');ov.className='ka-modal-backdrop';ov.style.zIndex='1400';
 ov.innerHTML=`<form class="ka-modal kcz-form kkl-sheet" role="dialog" aria-modal="true" aria-label="${esc(baslik)}"><div class="ka-modal__header kkl-sheet__head"><div class="kkl-sheet__title">${kicker?`<small class="ka-people-kicker">${esc(kicker)}</small>`:''}<h2>${esc(baslik)}</h2></div><button class="ka-icon-button" type="button" data-ms-kapat aria-label="Kapat">×</button></div><div class="kkl-sheet__govde"><div class="ka-modal__body ka-stack">${govde}</div></div><div class="ka-modal__footer">${ek}<span class="ka-grow"></span><button class="ka-btn ka-btn--secondary" type="button" data-ms-kapat>${onay?'Vazgeç':'Kapat'}</button>${onay?`<button class="ka-btn ka-btn--primary" type="submit">${esc(kaydet)}</button>`:''}</div></form>`;
 document.body.appendChild(ov);document.body.classList.add('ka-layer-open');acik=ov;
 ov.querySelectorAll('[data-ms-kapat]').forEach(b=>b.onclick=kapat);ov.onclick=e=>{if(e.target===ov)kapat()};
 tus=e=>{if(e.key==='Escape'){e.preventDefault();kapat()}};document.addEventListener('keydown',tus);
 ov.querySelector('form').onsubmit=async e=>{e.preventDefault();if(!onay)return kapat();const d=e.currentTarget.querySelector('[type="submit"]');d.disabled=true;try{if(await onay(new FormData(e.currentTarget),e.currentTarget)!==false&&acik===ov)kapat()}finally{d.disabled=false}};
 if(odak)requestAnimationFrame(()=>ov.querySelector('input:not([type=hidden]):not([type=checkbox]),select,textarea')?.focus());
 return ov;
}

/* ── hedef yardımcıları ── */
const temiz=h=>{const n=OG()?.normalize?.({hedef:h||{gruplar:[]}})||{gruplar:[],ekle:[],haric:[]};return{gruplar:n.gruplar,ekle:n.ekle,haric:n.haric}};
/* ekKisiler: öğretmen kaydı olmayanlar (personel, elle eklenen öğretmen): [{id, ad, alt, gruplar:['ilkokul']}] */
function kisiler(hedef,ekKisiler=[]){
 const h=temiz(hedef),l=(OG()?.cozumle?.(h)||[]).map(p=>({id:p.id,ad:p.ad,alt:p.brans}));
 ekKisiler.forEach(p=>{if(!h.haric.includes(p.id)&&(h.ekle.includes(p.id)||(p.gruplar||[]).some(g=>h.gruplar.includes(g))))l.push({id:p.id,ad:p.ad,alt:p.alt||''})});
 return l.sort((a,b)=>a.ad.localeCompare(b.ad,'tr'));
}
/* Kısa ad: "Ortaokul öğretmenleri", "Ayşe Demir, Can Ak", "Kulüp danışmanları, 2 kişi hariç" */
function etiket(hedef,ekKisiler=[]){
 const h=temiz(hedef);if(!h.gruplar.length){const l=kisiler(h,ekKisiler);return!l.length?'Muhatap seçilmedi':l.length<=2?l.map(x=>x.ad).join(', '):`${l[0].ad} ve ${l.length-1} kişi daha`}
 return h.gruplar.map(k=>OG()?.grupAdi?.(k)||k).join(' + ')+(h.ekle.length?` + ${h.ekle.length} kişi`:'')+(h.haric.length?`, ${h.haric.length} kişi hariç`:'');
}

/* ── seçici ── */
function ac({baslik='Muhatapları seçin',kicker='',hedef,ekKisiler=[],ekBaslik='Diğer personel',onay}){
 let h=temiz(hedef);const gr=(OG()?.gruplar?.()||[]).filter(g=>g.sayi||h.gruplar.includes(g.key));
 const tum=[...(OG()?.ogretmenler?.()||[]).map(o=>({id:String(o.id),ad:OG().ad(o.id),alt:String(o.brans||'').trim()})).sort((a,b)=>a.ad.localeCompare(b.ad,'tr')),...ekKisiler.map(p=>({...p,ek:true}))];
 const grupCip=t=>gr.filter(g=>g.tur===t).map(g=>`<label class="kcz-pick__item"><input type="checkbox" data-ms-grup value="${esc(g.key)}"><span>${esc(g.ad)} <small class="kkl-n">${g.sayi}</small></span></label>`).join('');
 const kisi=p=>`<label class="mse-kisi" data-ms-ad="${esc(norm(`${p.ad} ${p.alt||''}`))}"><input type="checkbox" data-ms-kisi value="${esc(p.id)}"><span><b>${esc(p.ad)}</b>${p.alt?`<small>${esc(p.alt)}</small>`:''}</span></label>`;
 const ek=tum.filter(p=>p.ek),ogr=tum.filter(p=>!p.ek);
 const bolum=(t,ad)=>{const c=grupCip(t);return c?`<details class="kkl-more"${gr.some(g=>g.tur===t&&h.gruplar.includes(g.key))?' open':''}><summary>${ad}</summary><div class="kcz-pick">${c}</div></details>`:''};
 const ov=pencere({baslik,kicker,odak:false,kaydet:'Tamam',onay:()=>{onay?.({gruplar:h.gruplar,ekle:h.ekle,haric:h.haric});return true},
  govde:`<section class="ka-stack"><span class="ka-field__label">Grup</span><div class="kcz-pick kkl-groups">${grupCip('sabit')}</div>${bolum('brans','Branşa göre')}${bolum('kurul','Kurul ve komisyona göre')}</section>
<section class="ka-stack"><div class="mse-bas"><strong data-ms-sayi aria-live="polite"></strong><button type="button" class="ka-btn ka-btn--secondary ka-btn--sm" data-ms-temizle>Seçimi temizle</button></div>${tum.length>8?'<input class="kcz-pick-filter" type="search" data-ms-ara placeholder="Ad veya branş ara" autocomplete="off" aria-label="Kişi ara">':''}<div class="mse-liste">${ogr.map(kisi).join('')||'<p class="ka-muted">Öğretmen kaydı bulunamadı.</p>'}</div>${ek.length?`<span class="ka-field__label">${esc(ekBaslik)}</span><div class="mse-liste">${ek.map(kisi).join('')}</div>`:''}</section>`});
 const ciz=()=>{const sec=new Set(kisiler(h,ekKisiler).map(p=>p.id));ov.querySelectorAll('[data-ms-grup]').forEach(c=>{c.checked=h.gruplar.includes(c.value)});ov.querySelectorAll('[data-ms-kisi]').forEach(c=>{c.checked=sec.has(c.value)});ov.querySelector('[data-ms-sayi]').textContent=sec.size?`${sec.size} kişi seçili`:'Henüz kimse seçilmedi'};
 ov.addEventListener('change',e=>{
  const t=e.target,v=t.value;
  if(t.matches('[data-ms-grup]')){
   if(t.checked)h.gruplar=v==='herkes'?['herkes']:[...h.gruplar.filter(k=>k!=='herkes'),v];else h.gruplar=h.gruplar.filter(k=>k!==v);
   /* Grup değişince eski "hariç" işaretleri anlamını yitirir. */
   h.haric=[];
  }else if(t.matches('[data-ms-kisi]')){
   h.ekle=h.ekle.filter(x=>x!==v);h.haric=h.haric.filter(x=>x!==v);
   const gruptan=kisiler({gruplar:h.gruplar,ekle:[],haric:[]},ekKisiler).some(p=>p.id===v);
   if(t.checked&&!gruptan)h.ekle=[...h.ekle,v];if(!t.checked&&gruptan)h.haric=[...h.haric,v];
  }else return;
  ciz();
 });
 ov.querySelector('[data-ms-temizle]').onclick=()=>{h={gruplar:[],ekle:[],haric:[]};ciz()};
 ov.querySelector('[data-ms-ara]')?.addEventListener('input',e=>{const q=norm(e.target.value);ov.querySelectorAll('[data-ms-ad]').forEach(x=>{x.hidden=!!q&&!x.dataset.msAd.includes(q)})});
 ciz();return ov;
}
global.MuhatapSecici={ac,pencere,kapat,sahiplen:k=>{sahip=k},kisiler,etiket,temiz};
})(window);
