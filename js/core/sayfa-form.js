/* Koruk Asistan — Form düzeni (yeni görünümlü temalar; Klasik temada kapalı)
 * Bölümleri olan her formda: numaralı adımlar ve doluluk (telefonda üstte şerit, bilgisayarda solda sütun), simgeli alan kutuları,
 * yan yana kısa alanlar (tarih, saat, sayı) ve altta sabit Kaydet / Yazdır.
 * Adımlar ve eylem çubuğu #v2ModuleRoot'un dışındadır; modülün alanlarına ve kayıt akışına dokunulmaz, düğmeler modülün kendi düğmesini tıklar. */
(function(global){
'use strict';
if(global.SayfaForm)return;
const doc=global.document,$=(s,r=doc)=>r.querySelector(s),$$=(s,r=doc)=>[...r.querySelectorAll(s)];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const acik=()=>(doc.documentElement.getAttribute('data-tema')||'klasik')!=='klasik';
const DENETIM='input:not([type=hidden]):not([type=file]):not([type=checkbox]):not([type=radio]):not([type=search]):not([type=button]):not([type=color]),select,textarea';
/* Kendi çalışma alanı olan sayfalar: satır satır listeler ve hesap ekranları */
const DISI=new Set(['teftis','isg','search','students','teachers','classes','schedule','duty','payroll','puantaj','notes','news','settings','student-attendance','attendance','class-seats','bus-seats','map','calendar']);
/* bölümleri kendi numaralı akışını gösteren sayfa: adım şeridi yok, alan kutuları ve eylem çubuğu var */
const ADIMSIZ=new Set(['school-info']);
const EN_COK=10,EN_AZ_ALAN=4;
/* alanın türü: etiketindeki sözcüğe, yoksa giriş türüne göre; simgeler css/tema-*.css'tedir */
const TUR=[[/^ara(ma)?$/i,'ara'],[/müdürlüğü/i,'okul'],[/müdür|soyad|öğretmen/i,'kisi'],[/numara|(^|\s)no\.?(\s|$)|kimlik/i,'sayi'],[/tarih|gün(ü|leri)?\b/i,'tarih'],[/saat/i,'saat'],[/telefon|cep|tel\b/i,'telefon'],[/e-?posta/i,'posta'],[/adres|(^|\s)yer(i|leri)?(\s|$|\()|semt|güzergâh|il\b|ilçe/i,'yer'],[/okul|kurum|makam/i,'okul'],[/sınıf|şube|seviye|derslik/i,'sinif'],[/ders\b|branş|konu|kazanım/i,'ders'],[/yıl|dönem/i,'donem'],[/^ad[ıi]?\s*\*?$|anne|baba|soyad|öğretmen|müdür|öğrenci|veli|kişi|üye|temsilci|sorumlu|başkan|şoför|unvan|görev/i,'kisi'],[/sayı|numara|\bno\b|kimlik|puan|adet|süre|tutar|plaka/i,'sayi']];
let adim=null,eylem=null,izleyici=null,bekliyor=false,bolumler=[],kaynak={},imza='';
const gorunur=e=>e.offsetParent!==null;
const metin=e=>(e?.textContent||'').replace(/\s+/g,' ').trim();
function turu(alan,g){
 const ad=metin($('.ka-field__label,span',alan))||metin(alan.firstChild&&alan.firstChild.nodeType===3?{textContent:alan.firstChild.nodeValue}:null);
 if(g.type==='date'||g.type==='month')return 'tarih';if(g.type==='time')return 'saat';
 for(const [re,t] of TUR)if(re.test(ad))return t;
 return g.type==='number'?'sayi':g.tagName==='SELECT'?'liste':'yazi';
}
function alanlariIsaretle(kok){
 for(const alan of $$('.ka-field,.ka-gradebook-toolbar>label,.ka-schedule-class-picker,.kpd-field',kok)){
  const g=[...alan.children].find(x=>x.matches(DENETIM));
  if(!g||alan.closest('table,[class*="satir"],.kpl-root,.bts-root')){if(alan.hasAttribute('data-alan'))alan.removeAttribute('data-alan');continue}
  const t=turu(alan,g);if(alan.dataset.alan!==t)alan.dataset.alan=t;
 }
 /* art arda gelen iki kısa alan aynı satırı paylaşır; tek kalan tam genişlik alır */
 const kisa=a=>{const g=[...a.children].find(x=>x.matches(DENETIM));return !!g&&(['date','time','number','month'].includes(g.type)||g.tagName==='SELECT'&&[...g.options].every(o=>o.text.length<12))&&!$('small,.ka-muted',a)&&metin($('.ka-field__label',a)).length<22};
 for(const kap of new Set($$('[data-alan]',kok).map(a=>a.parentElement))){
  if(!kap.matches('.ka-row')&&!kap.hasAttribute('data-alan-kap'))kap.setAttribute('data-alan-kap','');
  let onceki=null;
  for(const a of kap.children){
   if(a.hasAttribute('data-alan')&&kisa(a)){if(onceki){onceki.setAttribute('data-alan-kisa','');a.setAttribute('data-alan-kisa','');onceki=null}else{a.removeAttribute('data-alan-kisa');onceki=a}}
   else{if(a.hasAttribute('data-alan-kisa'))a.removeAttribute('data-alan-kisa');onceki=null}
  }
 }
}
const BASLIK='h2,h3,h4,legend,summary strong,summary b,summary:not(:has(strong,b)),.ka-card__header,strong';
function bolumleriBul(kok){
 const s=$$('.ka-card,details',kok).filter(k=>gorunur(k)&&!k.parentElement.closest('.ka-card,details')&&!k.closest('table'));
 const l=s.map(k=>{const b=[...k.querySelectorAll(BASLIK)].find(x=>gorunur(x)&&metin(x)&&!x.closest('button,label,table'));return{k,b,ad:metin(b).replace(/^[^\p{L}\d]+/u,'').replace(/^\d+\s*[.)·]\s*/,'').replace(/\s*[·(].*$/,'').slice(0,48)}}).filter(x=>x.b&&x.ad);
 return l.length>=2&&l.length<=EN_COK&&l.some(x=>$('.ka-field,textarea',x.k))?l:[];
}
const doluMu=g=>g.tagName==='SELECT'?!!g.value:!!String(g.value||'').trim();
const durum=k=>{const a=$$(DENETIM,k).filter(g=>!g.disabled&&!g.readOnly&&!g.hasAttribute('data-form-disi'));return{n:a.length,d:a.filter(doluMu).length}};
/* Eylem düğmesi: sayfada tek (ya da üstte ve altta iki kez aynı yazıyla) duran Kaydet ve Yazdır. Birden çok belge basan sayfalarda yerinde kalır. */
function eylemBul(kok){
 const d=$$('button',kok).filter(b=>!b.closest('[hidden],table,li,details .ka-stack,[class*="belge__"],.dlk-ek,.ka-modal')),yazi=b=>metin(b).replace(/^[^\p{L}\d]+/u,''),sec=re=>{const l=d.filter(b=>re.test(yazi(b)));if(!l.length)return[];const ayni=l.filter(b=>yazi(b)===yazi(l[0]));return ayni.length<=2?ayni:[]};
 return{kaydet:sec(/^(Tümünü )?Kaydet(\s*\(\d+\))?$|^Okul Bilgilerini Kaydet$/i),yazdir:sec(/^(Rapor: )?(Yazdır \/ PDF|Önizle( ve yazdır)?( \/ Yazdır)?( \/ PDF)?|A4 Önizle(me)?.*|A4 \/ PDF Yazdır|Yazdır)$/i)};
}
function sil(){for(const x of [adim,eylem])if(x)x.hidden=true;imza='';bolumler=[];doc.documentElement.removeAttribute('data-form');$$('[data-form-vekil]').forEach(x=>x.removeAttribute('data-form-vekil'))}
function kur(){
 const kok=doc.getElementById('v2ModuleRoot');
 adim=doc.createElement('nav');adim.className='ka-form-adim';adim.setAttribute('aria-label','Formun bölümleri');adim.hidden=true;kok.before(adim);
 eylem=doc.createElement('div');eylem.className='ka-form-eylem';eylem.hidden=true;kok.after(eylem);
 adim.addEventListener('click',e=>{const b=e.target.closest('[data-adim]');if(!b)return;const x=bolumler[Number(b.dataset.adim)];if(!x)return;if(x.k.matches('details'))x.k.open=true;
  const ust=($('.ka-app-header')?.getBoundingClientRect().height||0)+(global.matchMedia('(min-width:1100px)').matches?16:adim.getBoundingClientRect().height+10);
  global.scrollTo({top:x.k.getBoundingClientRect().top+global.scrollY-ust,behavior:global.matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})});
 eylem.addEventListener('click',e=>{const b=e.target.closest('[data-eylem]');if(b)kaynak[b.dataset.eylem]?.[0]?.click()});
}
function ciz(){
 const kok=doc.getElementById('v2ModuleRoot'),v=global.SayfaKapak?.bilgi?.(global.ShellUI?.currentView?.());
 if(!kok)return;
 const uygun=acik()&&!!v?.arac&&doc.documentElement.hasAttribute('data-kapak-ton')&&!doc.documentElement.hasAttribute('data-kapak-ayrinti');
 if(!uygun){sil();return}
 alanlariIsaretle(kok);
 if(DISI.has(v.id)||v.id.startsWith('settings/')&&v.id!=='settings/reminders'){sil();return}
 if(!adim)kur();
 let l=ADIMSIZ.has(v.id)?[]:bolumleriBul(kok);
 if(l.reduce((a,x)=>a+durum(x.k).n,0)<EN_AZ_ALAN)l=[];
 $$('[data-form-no]',kok).forEach(k=>{if(!l.some(x=>x.k===k))k.removeAttribute('data-form-no')});
 l.forEach((x,i)=>{if(x.k.dataset.formNo!==String(i+1))x.k.dataset.formNo=i+1;if(!x.b.hasAttribute('data-form-baslik')){$$('[data-form-baslik]',x.k).forEach(y=>y.removeAttribute('data-form-baslik'));x.b.setAttribute('data-form-baslik',/^\D{0,3}\d+\s*[.)·]/.test(metin(x.b))?'kendi':'')}});
 bolumler=l;kaynak=l.length||$('[data-alan]',kok)?eylemBul(kok):{};
 const kay=kaynak.kaydet||[],yaz=kaynak.yazdir||[],vekil=new Set([...kay,...yaz]);
 $$('[data-form-vekil]',kok).forEach(b=>{if(!vekil.has(b))b.removeAttribute('data-form-vekil')});vekil.forEach(b=>b.setAttribute('data-form-vekil',''));
 const d=l.map(x=>durum(x.k)),n=d.reduce((a,x)=>a+x.n,0),dolu=d.reduce((a,x)=>a+x.d,0),oran=n?Math.round(dolu/n*100):0;
 const h=l.length?`<div class="ka-form-adim__oran" role="img" aria-label="Alanların yüzde ${oran} kadarı dolu"><i data-oran="${oran}"></i><b>%${oran}</b><span>${dolu} / ${n} alan dolu</span></div><ol>${l.map((x,i)=>`<li><button type="button" data-adim="${i}" class="${d[i].n&&d[i].d===d[i].n?'is-tamam':''}"><i>${d[i].n&&d[i].d===d[i].n?'✓':i+1}</i><span>${esc(x.ad)}</span>${d[i].n?`<small>${d[i].d}/${d[i].n}</small>`:''}</button></li>`).join('')}</ol>`:'';
 const e=[['kaydet',kay,'Kaydet'],['yazdir',yaz,'Yazdır / PDF']].filter(x=>x[1].length).map(([k,b,ad])=>`<button type="button" data-eylem="${k}"${b[0].disabled?' disabled':''}>${global.AppNav.icon(k==='kaydet'?'check':'doc',20)}<span>${k==='kaydet'?esc(metin(b[0]).replace(/^[^\p{L}\d]+/u,'')):ad}</span></button>`).join('');
 const s=h+'|'+e;
 if(s!==imza){
  imza=s;const kaydir=$('ol',adim)?.scrollLeft||0;adim.innerHTML=h;eylem.innerHTML=e;const i=$('[data-oran]',adim);if(i)i.style.setProperty('--oran',oran+'%');const o=$('ol',adim);if(o)o.scrollLeft=kaydir;
 }
 adim.hidden=!h;eylem.hidden=!e;
 const f=h?(e?'adim eylem':'adim'):e?'eylem':'';if((doc.documentElement.getAttribute('data-form')||'')!==f){if(f)doc.documentElement.setAttribute('data-form',f);else doc.documentElement.removeAttribute('data-form')}
}
/* açılan pencereler: alanları sayfadakiyle aynı kutulara döner */
function pencereler(){if(acik())$$('.ka-modal,.ka-rubric-workspace').forEach(m=>{if(!m.closest('#v2ModuleRoot'))alanlariIsaretle(m)})}
function iste(){if(bekliyor)return;bekliyor=true;Promise.resolve().then(()=>{bekliyor=false;try{pencereler();ciz()}catch(e){console.warn('[SayfaForm]',e);sil()}})}
function baslat(){
 const kok=doc.getElementById('v2ModuleRoot');if(!kok||izleyici)return;
 izleyici=new MutationObserver(iste);izleyici.observe(kok,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['disabled','hidden','open']});
 kok.addEventListener('input',iste);kok.addEventListener('change',iste);
 for(const e of ['koruk:shell-route','koruk:tema-changed'])global.addEventListener(e,iste);
 /* pencereler gövdeye eklenir; yalnız açık pencerenin içi izlenir */
 const pencere=new MutationObserver(iste);
 new MutationObserver(k=>{for(const x of k)for(const n of x.addedNodes)if(n.nodeType===1&&(n.matches('.ka-modal-backdrop,.ka-modal,.ka-rubric-workspace')||n.querySelector?.('.ka-modal')))pencere.observe(n,{childList:true,subtree:true});iste()}).observe(doc.body,{childList:true});
 iste();
}
if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',baslat,{once:true});else baslat();
global.SayfaForm=Object.freeze({ciz});
})(window);
