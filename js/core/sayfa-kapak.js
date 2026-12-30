/* Koruk Asistan — Sayfa kapağı (yeni görünümlü temalar; Klasik temada kapalı)
 * Her sayfanın üstünde: menüsünün rengi, üç boyutlu simge, ad, açıklama, sık kullanılan yıldızı ve aynı menüdeki diğer sayfalara geçiş.
 * Ad, açıklama, simge ve kardeş sayfalar AppNav kataloğundan gelir; modüllerin kendi başlık yazısı gizlenir, düğmeleri yerinde kalır.
 * Ayrıntı görünümünde (öğrenci, öğretmen, sınıf dosyası…) modülün kendi başlığı durur, kapak kapanır. */
(function(global){
'use strict';
if(global.SayfaKapak)return;
const doc=global.document,$=(s,r=doc)=>r.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fold=v=>String(v||'').trim().toLocaleLowerCase('tr-TR').normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/ı/g,'i').replace(/&/g,' ve ').replace(/[^a-z0-9]+/g,' ').trim();
const nav=()=>global.AppNav,ui=()=>global.ShellUI;
/* Ortak sayfa başlığı sınıfları (design-system-base.css "SAYFA BAŞLIĞI" listesiyle aynı aile) ve ayrıntı görünümleri. */
const BASLIK='.ka-page-head,.ka-cizelge-page-head,.ka-guidance-page-head,.ka-gradebook-hero,.ka-transport-page-hero,.ka-map-hero,.ka-schedule-hero,.ka-teacher-list-hero,.ka-people-page-head,.ogm-head,.ka-notes-hero,.ka-communication-heading,.ka-management-intro,.ka-evrak-page-head,.ka-payroll-header,.ka-plan-hero,.ka-meeting-page__intro,.ka-settings-toolbar,.ka-checklist-hero,.ka-results-hero,.ka-search-hero,.ka-nav-head,.ka-teacher-intro';
const AYRINTI='.ka-detail-topbar,.ka-class-hero,.ka-student-hero,.ka-transport-service-hero,.ka-profile-hero';
const DENETIM='button,a[href],input,select,textarea,label';
/* aciklama: modülün kendi başlığındaki açıklama; katalogdaki kısa yazının yerine kapakta gösterilir */
let kapak=null,imza='',izleyici=null,acikYazi=false;
const aciklama=Object.create(null);
const acik=()=>(doc.documentElement.getAttribute('data-tema')||'klasik')!=='klasik';
/* Görünümün kapak bilgisi: sayfa ya da menü; ana sayfa, profil ve arama gibi yüzeylerde yok. */
function bilgi(v){
 const n=nav();if(!n||!v)return null;
 if(v.kind==='nav'){
  const s=String(v.page||'');
  if(s==='tools')return{id:'tools',ad:'Modüller',alt:'Bütün sayfalar, konularına göre',simge:n.menuSimge('belge'),ton:'violet',menu:'',kardes:[]};
  if(s==='all')return{id:'all',ad:'Tüm sayfalar',alt:'A’dan Z’ye liste',simge:n.simge('search'),ton:'slate',menu:'',kardes:[]};
  if(s==='me')return{id:'me',ad:'Ben',alt:'Profilim, görünüm ve ayarlar',simge:n.simge('staff'),ton:'indigo',menu:'',kardes:[]};
  if(!s.startsWith('menu:'))return v.title?{id:s,ad:v.title,alt:'',simge:n.menuSimge('ayar'),ton:'slate',menu:'',kardes:[]}:null;
  const m=n.menu(s.slice(5));if(!m)return null;
  return{id:s,ad:m.ad,alt:`${m.tools.length} sayfa`,simge:n.menuSimge(m.id),ton:m.tone,menu:'Modüller',ust:'tools',kardes:n.menus().map(x=>({id:`menu:${x.id}`,ad:x.ad,icon:x.icon,simge:n.menuSimge(x.id),on:x.id===m.id}))};
 }
 if(v.kind!=='route'||v.name==='dashboard'&&!v.page)return null;
 const tam=n.findTool(v.name,v.page),t=tam||n.findTool(v.name,'');if(!t)return null;
 /* katalogda olmayan alt sayfa (ör. Ayarlar → Ders Saatleri): kapakta kendi adı */
 const alt=!tam&&v.page&&v.title&&v.title!==t.label?v.title:'';
 const m=n.menus().find(x=>x.tools.some(y=>y.id===t.id));
 return{id:alt?`${t.id}/${v.page}`:t.id,ad:alt||t.label,alt:alt?'':t.sub,simge:n.simge(t.id),ton:m?.tone||t.tone||'slate',menu:m?.ad||'',ust:m?`menu:${m.id}`:'',yildiz:!alt,arac:true,kardes:(m?.tools||[]).map(y=>({id:y.id,ad:y.label,icon:y.icon,simge:n.simge(y.id),on:y.id===t.id,arac:true}))};
}
const resim=(s,b)=>s?`<img src="${esc(s)}" width="${b}" height="${b}" alt="" decoding="async">`:'';
function html(b){
 const on=b.yildiz&&nav().isFavorite(b.id);
 return `<div class="ka-kapak__ust"><div class="ka-kapak__yazi"><h2>${esc(b.ad)}</h2>${b.alt?`<p${acikYazi?' class="is-acik"':''} data-kapak-yazi-ac>${esc(aciklama[b.id]||b.alt)}</p>`:''}${b.yildiz?`<button type="button" class="ka-kapak__yildiz${on?' is-on':''}" data-kapak-yildiz="${esc(b.id)}" aria-pressed="${on}">${nav().icon('star',18)}<span>${on?'Sık kullandıklarımda':'Sık kullandıklarıma ekle'}</span></button>`:''}</div>${resim(b.simge,128)}</div>`
  +(b.kardes.length>1?`<nav class="ka-kapak__kardes" aria-label="${esc(b.menu||'Sayfalar')}">${b.kardes.map(k=>`<button type="button" ${k.arac?'data-kapak-arac':'data-kapak-git'}="${esc(k.id)}"${k.on?' class="is-on" aria-current="page"':''}>${nav().gercek(k.simge,nav().icon(k.icon,30,1.9),46)}<span>${esc(k.ad)}</span></button>`).join('')}</nav>`:'');
}
/* Telefonda üst çubuk sahnenin parçasıdır: okul adı yerine geri düğmesi ve menünün adı; ana sayfada kişi düğmesi. */
function ustCubuk(b){
 const h=$('.ka-app-header');if(!h)return;
 let u=$('.ka-ust-geri',h);
 if(!u){
  u=doc.createElement('div');u.className='ka-ust-geri';h.prepend(u);
  u.addEventListener('click',e=>{if(e.target.closest('[data-kapak-geri]')){e.stopPropagation();ui()?.back?.();return}const g=e.target.closest('[data-kapak-git]');if(g)ui()?.openPage?.(g.dataset.kapakGit,{fresh:true})});
  const ben=doc.createElement('button');ben.type='button';ben.className='ka-icon-button ka-ust-ben';ben.setAttribute('aria-label','Ben: profilim ve ayarlar');ben.innerHTML=nav().icon('user',22);
  ben.addEventListener('click',()=>ui()?.openTab?.('me'));$('.ka-header-actions',h)?.append(ben);
 }
 const geri=!$('[data-ka-shell-backbar]')?.hidden,s=b?`${geri?`<button type="button" class="ka-icon-button" data-kapak-geri aria-label="Önceki sayfaya dön">${nav().icon('chev',22)}</button>`:''}${b.menu?`<button type="button" class="ka-ust-geri__menu" data-kapak-git="${esc(b.ust)}">${esc(b.menu)}</button>`:''}`:'';
 if(u.dataset.s!==s){u.dataset.s=s;u.innerHTML=s}
}
/* Modülün kendi başlığı: yazısı gizlenir, içinde düğme varsa satır kalır. Bulunan başlık yoksa sayfanın adıyla aynı ilk başlık aranır. */
function baslikBul(kok,b){
 const ayrinti=$(AYRINTI,kok);if(ayrinti)return{ayrinti:true};
 let h=$(BASLIK,kok);
 if(!h){const y=[...kok.querySelectorAll('h1,h2')].slice(0,3).find(x=>fold(x.textContent).includes(fold(b.ad))||fold(b.ad).includes(fold(x.textContent))&&fold(x.textContent).length>3);h=y?.closest('header,.ka-row,.ka-card')||y?.parentElement;if(h===kok||h&&h.querySelectorAll('h1,h2,h3').length>1&&h.children.length>4)h=y}
 return{h};
}
/* Bir başlığı işaretler: yazı bloğu gizlenir (data-kapak-yazi), düğmesi yoksa başlığın tamamı ("bos"), varsa yalnız düğmeler kalır ("dolu"). */
function basligiIsaretle(h,b){
 const once=h.getAttribute('data-kapakli');
 if(once==='dolu'||once==='bos'&&!h.querySelector(DENETIM))return;
 const y=h.matches('h1,h2')?h:h.querySelector('h1,h2');if(!y)return;
 let blok=y;while(blok!==h&&blok.parentElement!==h&&!blok.parentElement.querySelector(DENETIM))blok=blok.parentElement;
 const p=h.querySelector('p')?.textContent.trim()||'';if(p.length>40&&!aciklama[b.id])aciklama[b.id]=p;
 if(blok===y&&y!==h)[...y.parentElement.children].forEach(x=>{if(!x.matches(DENETIM)&&!x.querySelector(DENETIM))x.setAttribute('data-kapak-yazi','')});
 if(blok!==h)blok.setAttribute('data-kapak-yazi','');
 h.setAttribute('data-kapakli',h.querySelector(DENETIM)?'dolu':'bos');
}
function isaretle(kok,b){
 const {ayrinti,h}=baslikBul(kok,b);
 if(ayrinti)return false;
 if(h){basligiIsaretle(h,b);}
 /* sayfada adı yineleyen ikinci başlık */
 kok.querySelectorAll('h1,h2').forEach(x=>{if(h&&h.contains(x)||fold(x.textContent)!==fold(b.ad))return;const k=x.closest('header,.ka-card,.ka-row')||x;if(k!==kok&&k.textContent.length<320)basligiIsaretle(k,b)});
 ekleDugmesi(kok,b);
 return true;
}
/* Sayfanın tek "Yeni / Ekle" düğmesi telefonda sağ altta yüzer (css: [data-yuzen]); kart, form ve tablo içindekiler yerinde kalır. */
const EKLE=/^\W*(Yeni\s\S.*|\S.{0,22}\sEkle|(?:\+|＋)\s?\S.*)$/;
function ekleDugmesi(kok,b){
 const l=b.arac?[...kok.querySelectorAll('button')].filter(x=>{const t=x.textContent.replace(/\s+/g,' ').trim(),ad=x.getAttribute('aria-label')||'';return t.length<30&&(EKLE.test(t)||/ka-class-add/.test(x.className)||(!t||t==='+'||t==='＋')&&/^(Yeni|.*ekle$)/i.test(ad))&&x.getClientRects().length>0&&!x.closest('.ka-card,article,table,li,details,form,.ka-modal,[class*="action-grid"],[class*="holiday-form"],.ka-form-eylem')}):[];
 kok.querySelectorAll('[data-yuzen]').forEach(x=>{if(l.length!==1||x!==l[0])x.removeAttribute('data-yuzen')});
 if(l.length===1&&!l[0].hasAttribute('data-yuzen'))l[0].setAttribute('data-yuzen','');
}
/* Seçili sayfa düğmesi şeritte yarım kalmaz: ortalanır; simge ve yazı tipi sonradan yüklenince yeniden. */
function seciliyiOrtala(on){const s=on.parentElement,yap=()=>{if(!on.isConnected)return;const a=on.getBoundingClientRect(),b=s.getBoundingClientRect();s.scrollLeft+=a.left+a.width/2-(b.left+b.width/2)};global.requestAnimationFrame(yap);doc.fonts?.ready?.then(()=>global.requestAnimationFrame(yap))}
function guncelle(){
 const kok=doc.getElementById('v2ModuleRoot');if(!kok)return;
 const b=acik()?bilgi(ui()?.currentView?.()):null,goster=!!b&&isaretle(kok,b);
 const kokEl=doc.documentElement,ayrinti=!goster&&!!b&&!!$('.kcl-detail',kok),ton=goster?b.ton:ayrinti?'violet':'';
 kokEl.toggleAttribute('data-kapak-ayrinti',ayrinti);
 kokEl.toggleAttribute('data-ana-sahne',acik()&&!!$('.ka-home',kok));
 if((kokEl.dataset.kapakTon||'')!==ton){if(ton)kokEl.dataset.kapakTon=ton;else delete kokEl.dataset.kapakTon}
 kokEl.style.setProperty('--sayfa-simge',goster&&b.simge?`url("${new URL(b.simge,doc.baseURI).href}")`:'none');
 if(acik())ustCubuk(goster?b:null);
 if(!goster){if(kapak)kapak.hidden=true;if(!b)imza='';return}
 if(!kapak){
  kapak=doc.createElement('section');kapak.className='ka-kapak';kok.before(kapak);
  kapak.addEventListener('click',e=>{
   const p=e.target.closest('[data-kapak-yazi-ac]');if(p){acikYazi=!acikYazi;p.classList.toggle('is-acik',acikYazi);return}
   const y=e.target.closest('[data-kapak-yildiz]');if(y){nav().toggleFavorite(y.dataset.kapakYildiz);imza='';guncelle();return}
   const a=e.target.closest('[data-kapak-arac]');if(a){const t=nav().tool(a.dataset.kapakArac);if(t&&!a.classList.contains('is-on'))Promise.resolve(ui()?.routeModule?.(t.route,{page:t.page,title:t.label})).catch(()=>global.toast?.('Sayfa açılamadı.'));return}
   const g=e.target.closest('[data-kapak-git]');if(g&&!g.classList.contains('is-on'))ui()?.openPage?.(g.dataset.kapakGit,{fresh:true});
  });
 }
 const s=JSON.stringify(b)+nav().isFavorite(b.id)+(aciklama[b.id]||'');
 if(s!==imza){if(kapak.dataset.id!==b.id)acikYazi=false;kapak.dataset.id=b.id;imza=s;kapak.innerHTML=html(b);const on=$('.ka-kapak__kardes .is-on',kapak);if(on)seciliyiOrtala(on)}
 kapak.hidden=false;
}
function baslat(){
 const kok=doc.getElementById('v2ModuleRoot');if(!kok||izleyici)return;
 /* Modüller sayfayı yeniden çizdiğinde başlık aynı karede yeniden işaretlenir (titreme olmaz). */
 izleyici=new MutationObserver(guncelle);izleyici.observe(kok,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden','class','style']});
 for(const e of ['koruk:shell-route','koruk:tema-changed','koruk:nav-layout-changed','koruk:nav-role-changed','koruk:permissions-changed'])global.addEventListener(e,guncelle);
 guncelle();
}
if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',baslat,{once:true});else baslat();
global.SayfaKapak=Object.freeze({guncelle,bilgi});
})(window);
