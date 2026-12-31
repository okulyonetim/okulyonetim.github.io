/* Koruk Asistan — NavEditor
 * "Menüyü düzenle" ekranları: alt menüdeki 5 yuva, kullanıcının kendi menüleri ve her menünün sayfaları.
 * Düzen verisi AppNav'dadır (layoutRaw / saveLayout / resetLayout); bu dosya yalnız ekranları çizer ve
 * NavPages'e menu-edit, bar-pick ve menu-add sayfa türlerini kaydeder. Her değişiklik anında kaydedilir ve hesaba eşitlenir. */
(function(global){
'use strict';
if(global.NavEditor)return;
const nav=()=>global.AppNav,pages=()=>global.NavPages,ui=()=>global.ShellUI;
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fold=v=>String(v||'').trim().toLocaleLowerCase('tr-TR').normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/ı/g,'i');
const h=()=>pages().helpers;
const role=()=>nav().role();
const read=()=>nav().layoutRaw(role());
const toast=m=>{try{global.toast?.(m)}catch(_){}};
const TONE_NAMES={blue:'Mavi',violet:'Mor',green:'Yeşil',orange:'Turuncu',rose:'Pembe',cyan:'Turkuaz',amber:'Sarı',indigo:'Lacivert',slate:'Gri'};
const newId=()=>`m${Date.now().toString(36)}${Math.random().toString(36).slice(2,5)}`;
const swap=(list,i,d)=>{const j=i+d;if(j<0||j>=list.length)return false;[list[i],list[j]]=[list[j],list[i]];return true};

/* Alt menü yuvasının görünümü: yerleşik sayfa, menü ya da tek sayfa. */
function describe(key,L){
  const r=role();
  const label=k=>nav().TAB_LABEL[k](r);
  if(key==='home')return{label:label('home'),kind:'Sayfa',hint:'Günün özeti ve ana sayfa',icon:'home',tone:'blue'};
  if(key==='program')return{label:label('program'),kind:'Sayfa',hint:'Ders, nöbet ve takvim',icon:'calendar',tone:'green'};
  if(key==='tools')return{label:label('tools'),kind:'Sayfa',hint:'Tüm menüleriniz, arama ve sık kullandıklarınız',icon:'grid',tone:'amber'};
  if(key==='me')return{label:label('me'),kind:'Sayfa',hint:'Profil, ayarlar ve menü düzeni',icon:'user',tone:'slate'};
  if(key.startsWith('menu:')){
    const m=L.menus.find(x=>x.id===key.slice(5));
    return m?{label:m.ad,kind:`Menü · ${m.ids.length} sayfa`,hint:nav().menu(m.id)?'':'Boş menü alt menüde görünmez',icon:m.icon,tone:m.tone}:{label:'Silinmiş menü',kind:'Menü',icon:'grid',tone:'slate'};
  }
  const t=nav().tool(key.slice(5));
  return t?{label:t.label,kind:'Tek sayfa',icon:t.icon,tone:t.tone}:{label:'Bilinmeyen sayfa',kind:'Tek sayfa',icon:'grid',tone:'slate'};
}
const ibtn=(act,icon,label,disabled,attrs='')=>`<button type="button" class="ka-ne-ibtn" data-ne="${act}" ${attrs} aria-label="${esc(label)}"${disabled?' disabled':''}>${h().ic(icon,18)}</button>`;
const filterBox=ph=>`<label class="ka-nav-search">${h().ic('search',18)}<input type="search" class="ka-field-bare" data-ne-filter placeholder="${esc(ph)}" autocomplete="off" aria-label="${esc(ph)}"></label>`;

/* ── Menüyü düzenle (ana ekran) ── */
function homeHtml(){
  const L=read(),H=h(),okul=nav().hasSchoolDefault(role());
  const slots=L.bar.map((key,i)=>{
    const d=describe(key,L);
    return `<div class="ka-ne-row">${H.ico(d.icon,d.tone,40,20)}<span class="ka-ne-copy"><strong>${esc(d.label)}</strong><small>${i+1}. yuva${i===2?' · ortada':''} · ${esc(d.kind)}</small></span><span class="ka-ne-acts">${ibtn('slot-move','chevu','Bir yuva öne al',i===0,`data-i="${i}" data-d="-1"`)}${ibtn('slot-move','chevd','Bir yuva geriye al',i===L.bar.length-1,`data-i="${i}" data-d="1"`)}<button type="button" class="ka-btn ka-btn--secondary ka-btn--sm" data-nav-page-go="bar-pick:${i}">Değiştir</button></span></div>`;
  }).join('');
  const orphan=nav().inNoMenu(role()).length;
  const pinned=new Set(L.bar.filter(k=>k.startsWith('menu:')).map(k=>k.slice(5)));
  const menus=L.menus.map((m,i)=>`<div class="ka-ne-row">${H.ico(m.icon,m.tone,40,20,nav().menuSimge(m.id))}<button type="button" class="ka-ne-main" data-nav-page-go="menu-edit:${esc(m.id)}"><span class="ka-ne-copy"><strong>${esc(m.ad)}</strong><small>${m.ids.length} sayfa${pinned.has(m.id)?' · alt menüde':''}</small></span>${H.chevron()}</button><span class="ka-ne-acts">${ibtn('menu-move','chevu','Menüyü yukarı al',i===0,`data-i="${i}" data-d="-1"`)}${ibtn('menu-move','chevd','Menüyü aşağı al',i===L.menus.length-1,`data-i="${i}" data-d="1"`)}</span></div>`).join('');
  return H.pageRoot('menu-edit',H.head('Menüyü düzenle','Alt menüyü ve menülerinizi kendiniz belirleyin')
    +`<div class="ka-nav-section"><h3>Alt menü<span>5 yuva</span></h3><p class="ka-nav-hint">Ekranın altındaki beş düğmeyi seçin. Her yuvaya bir menü ya da tek bir sayfa koyabilirsiniz. Beş yuvanın hepsini değiştirebilirsiniz; yalnız “Menü” ya da “Ben”den biri alt menüde kalmalıdır, profil, çıkış ve menü düzenine onlardan ulaşılır.${(document.documentElement?.getAttribute?.('data-tema')||'klasik')!=='klasik'?' <b>Bu temada</b> Ana Sayfa, Ara ve Modüller sabittir; 2. ve 4. düğmeye, bu listedeki ilk iki sayfa ya da menü gelir (Ana Sayfa, Menü ve Ben sayılmaz).':''}</p>${H.rowCard(slots)}</div>`
    +`<div class="ka-nav-section"><h3>Menülerim<span>${L.menus.length}</span></h3>${H.rowCard(menus||H.emptyState('Henüz menü yok.'))}<button type="button" class="ka-btn ka-btn--primary ka-ne-wide" data-ne="menu-new">${H.ic('plus',18)}<span>Yeni menü oluştur</span></button></div>`
    +(orphan?`<div class="ka-nav-section"><p class="ka-nav-hint">${orphan} sayfa hiçbir menüde değil. Bunlar Menü ekranında klasörlerin altında A'dan Z'ye listelenir; bir menüye eklediğinizde oradan kalkar.</p><button type="button" class="ka-btn ka-btn--secondary ka-ne-wide" data-ne="orphans">${H.ic('plus',18)}<span>Hepsini uygun menüye ekle</span></button></div>`:'')
    +`<button type="button" class="ka-btn ka-btn--secondary ka-ne-wide" data-nav-page-go="simgeler">${H.ic('grid',18)}<span>Simgeleri değiştir</span></button>`
    +(L.custom?`<button type="button" class="ka-btn ka-btn--secondary ka-ne-wide" data-ne="reset">${H.ic('swap',18)}<span>${okul?'Okulun varsayılan düzenine dön':'Varsayılan düzene dön'}</span></button>`:`<p class="ka-nav-hint">Şu an ${okul?'okulun varsayılan düzenini':'varsayılan düzeni'} kullanıyorsunuz.</p>`)
    +(nav().canPublishDefault()?defaultHtml(okul):''));
}
/* Yönetici: bu rolün düzenini okulun varsayılanı yapar ya da kaldırır. Kendi düzenini kaydetmemiş herkes varsayılanı görür; kaydedenler etkilenmez. */
function defaultHtml(okul){
  const H=h(),who=nav().roleLabel(role());
  return `<div class="ka-nav-section"><h3>Okul varsayılanı<span>${esc(who)}</span></h3><p class="ka-nav-hint">${okul?`${esc(who)} arayüzü için okulun varsayılan düzeni tanımlı.`:`${esc(who)} arayüzü için okulun varsayılan düzeni yok; uygulamanın kendi düzeni kullanılıyor.`} Yukarıdaki düzeni okul varsayılanı yaparsanız, kendi düzenini kaydetmemiş herkes bunu görür. Kendi düzenini kaydedenler etkilenmez.</p>`
    +`<button type="button" class="ka-btn ka-btn--primary ka-ne-wide" data-ne="publish">${H.ic('check',18)}<span>Bu düzeni okul varsayılanı yap</span></button>`
    +(okul?`<button type="button" class="ka-btn ka-btn--secondary ka-ne-wide" data-ne="unpublish">${H.ic('x',18)}<span>Okul varsayılanını kaldır</span></button>`:'')
    +`</div>`;
}

/* ── Bir menüyü düzenle ── */
function menuHtml(id){
  const L=read(),m=L.menus.find(x=>x.id===id),H=h();
  if(!m)return null;
  const icons=nav().MENU_ICONS.map(n=>`<button type="button" class="ka-ne-chip${m.icon===n?' is-on':''}" data-ne="menu-icon" data-v="${n}" aria-pressed="${m.icon===n}" aria-label="Simge: ${n}">${H.ic(n,20)}</button>`).join('');
  const tones=nav().MENU_TONES.map(n=>`<button type="button" class="ka-ne-swatch${m.tone===n?' is-on':''}" data-ne="menu-tone" data-v="${n}" aria-pressed="${m.tone===n}" aria-label="Renk: ${TONE_NAMES[n]}"><span class="ka-nav-ico" data-tone="${n}" data-size="30"></span></button>`).join('');
  const rows=m.ids.map((tid,i)=>{
    const t=nav().tool(tid);
    if(!t)return '';
    const closed=!nav().toolAllowed(t);
    return `<div class="ka-ne-row"><button type="button" class="ka-ne-simgedugme" data-nav-page-go="simge-sec:s:${esc(t.id)}" aria-label="${esc(t.label)} simgesini değiştir">${H.gico(t.glyph,t.tone,40,nav().simge(t.id))}</button><span class="ka-ne-copy"><strong>${esc(t.label)}</strong><small>${closed?'Bu hesapta açık değil':esc(t.sub||'')}</small></span><span class="ka-ne-acts">${ibtn('item-move','chevu','Yukarı al',i===0,`data-i="${i}" data-d="-1"`)}${ibtn('item-move','chevd','Aşağı al',i===m.ids.length-1,`data-i="${i}" data-d="1"`)}${ibtn('item-del','x','Menüden çıkar',false,`data-id="${esc(tid)}"`)}</span></div>`;
  }).join('');
  return H.pageRoot(`menu-edit:${m.id}`,H.head(m.ad,'Adı, simgesi, rengi ve sayfaları')
    +`<article class="ka-ne-card"><label class="ka-ne-label" for="neName">Menü adı</label><input id="neName" class="ka-ne-input" type="text" maxlength="${nav().MENU_NAME_MAX}" value="${esc(m.ad)}" data-ne-name autocomplete="off"><span class="ka-ne-label">Simge</span>${nav().yeniGorunum()?`<button type="button" class="ka-ne-main ka-ne-simgesec" data-nav-page-go="simge-sec:m:${esc(m.id)}">${simgeResmi(`m:${m.id}`,48)}<span class="ka-ne-copy"><strong>Simgeyi değiştir</strong><small>Geniş paletten seçin</small></span>${H.chevron()}</button>`:`<div class="ka-ne-chips">${icons}</div>`}<span class="ka-ne-label">Renk</span><div class="ka-ne-chips">${tones}</div></article>`
    +`<div class="ka-nav-section"><h3>Sayfalar<span>${m.ids.length}</span></h3>${rows?'<p class="ka-nav-hint">Bir sayfanın simgesini değiştirmek için simgesine dokunun.</p>':''}${H.rowCard(rows||H.emptyState('Bu menüde sayfa yok. Aşağıdan sayfa ekleyin.'))}<button type="button" class="ka-btn ka-btn--primary ka-ne-wide" data-nav-page-go="menu-add:${esc(m.id)}">${H.ic('plus',18)}<span>Sayfa ekle</span></button></div>`
    +`<button type="button" class="ka-btn ka-btn--secondary ka-ne-wide ka-ne-danger" data-ne="menu-del" data-id="${esc(m.id)}">${H.ic('x',18)}<span>Menüyü sil</span></button>`);
}

/* ── Simgeler: sayfa ve menü simgelerini paletten seçme ── */
let herkes=true;   /* yalnız yöneticide geçerli */
const simgeHerkes=()=>herkes&&nav().canPublishDefault();
const simgeResmi=(a,px=40)=>`<img class="ka-ne-simge" src="${esc(nav().simgeYolu(nav().simgeKod(a))||nav().simgeYolu('1f4c4'))}" alt="" width="${px}" height="${px}" loading="lazy">`;
function simgeAdi(a){const id=a.slice(2);return a.startsWith('m:')?read().menus.find(m=>m.id===id)?.ad||nav().menuTree().find(m=>m.id===id)?.ad||'':nav().tool(id)?.label||''}
function kimeHtml(){
  if(!nav().canPublishDefault())return '';
  const b=(v,ad)=>`<button type="button" class="ka-btn ${herkes===v?'ka-btn--primary':'ka-btn--secondary'} ka-btn--sm" data-ne="simge-kime" data-v="${v?1:0}" aria-pressed="${herkes===v}">${ad}</button>`;
  return `<div class="ka-ne-kime" role="group" aria-label="Kimin için"><span>Değişiklik</span>${b(true,'Herkes için')}${b(false,'Yalnız benim için')}</div>`;
}
const klasikNotu=()=>nav().yeniGorunum()?'':'<p class="ka-nav-hint">Klasik temada menülerde çizgi simgeler görünür. Seçtiğiniz renkli simgeler diğer temalarda kullanılır.</p>';
function simgelerHtml(){
  const H=h(),L=read(),satir=(a,ad,alt)=>`<div data-ne-hay="${esc(fold(`${ad} ${alt}`))}"><button type="button" class="ka-nav-row ka-nav-row__main" data-nav-page-go="simge-sec:${esc(a)}">${simgeResmi(a)}<span class="ka-nav-row__copy"><strong>${esc(ad)}</strong><small>${esc(alt)}</small></span>${H.chevron()}</button></div>`;
  const bolum=(ad,ic)=>ic?`<div class="ka-nav-section"><h3>${esc(ad)}</h3>${H.rowCard(ic)}</div>`:'';
  const bos=nav().inNoMenu(role());
  return H.pageRoot('simgeler',H.head('Simgeler','Simgesini değiştirmek istediğiniz sayfaya ya da menüye dokunun')+'<p class="ka-nav-hint">Her menünün altında kendi sayfaları sıralanır. Simgesini değiştirmek istediğinize dokunun.</p>'+kimeHtml()+klasikNotu()+filterBox('Sayfa ya da menü ara')
    /* her menü kendi simgesi, hemen altında da sayfaları */
    +L.menus.map(m=>bolum(m.ad,satir(`m:${m.id}`,m.ad,'Menünün kendi simgesi')+m.ids.map(id=>nav().tool(id)).filter(t=>t&&nav().toolAllowed(t)).map(t=>satir(`s:${t.id}`,t.label,m.ad)).join(''))).join('')
    +bolum('Menüsüz sayfalar',bos.map(t=>satir(`s:${t.id}`,t.label,'Menüsüz')).join('')));
}
function simgeSecHtml(a){
  const ad=simgeAdi(a),H=h();if(!/^[sm]:/.test(a)||!ad)return null;
  setTimeout(()=>paletCiz(a),0);
  return H.pageRoot(`simge-sec:${a}`,H.head(ad,a.startsWith('m:')?'Menü simgesi':'Sayfa simgesi')+kimeHtml()+klasikNotu()
    +`<div class="ka-ne-secili">${simgeResmi(a,72)}<span><strong>${esc(ad)}</strong><small>Şu anki simgesi. Yenisine dokununca hemen değişir.</small></span><button type="button" class="ka-btn ka-btn--secondary ka-btn--sm" data-ne="simge-geri">İlk simgesine dön</button></div>`
    +filterBox('Simge ara: kitap, takvim, servis, yemek')+`<div class="ka-ne-palet" data-ne-palet><p class="ka-nav-hint">Simgeler hazırlanıyor…</p></div>`);
}
async function paletCiz(a){
  try{if(!global.SimgePaleti)await global.AppLoader?.loadScript?.('js/core/simge-paleti.js')}catch(_){}
  const yer=$('[data-ne-palet]',$('#v2ModuleRoot')||document);if(!yer)return;
  if(!global.SimgePaleti){yer.innerHTML='<p class="ka-nav-hint">Simgeler yüklenemedi. Bağlantınızı kontrol edip sayfayı yeniden açın.</p>';return}
  const su=nav().simgeKod(a);
  yer.innerHTML=global.SimgePaleti.map(([ad,l])=>`<section><h3>${esc(ad)}</h3><div class="ka-ne-izgara">${l.map(([k,s])=>`<button type="button" class="ka-ne-sec${k===su?' is-on':''}" data-ne="simge-al" data-v="${k}" data-ne-hay="${esc(fold(`${s} ${ad}`))}" aria-pressed="${k===su}" aria-label="${esc(s)}"><img src="${nav().simgeYolu(k)}" alt="" width="46" height="46" loading="lazy" decoding="async"></button>`).join('')}</div></section>`).join('')+'<p class="ka-nav-hint" data-ne-yok hidden>Bu sözcükle simge bulunamadı.</p>';
}
function simgeYaz(kod){
  if(busy)return;const a=currentMenuId(),kime=simgeHerkes();busy=true;
  nav().simgeSec(a,kod,{herkes:kime}).then(()=>{toast(kod?(kime?'Simge herkes için değişti.':'Simge değişti.'):'İlk simgesine döndü.');if(kod){ui()?.back?.();setTimeout(()=>$$('[data-nav-page-go]',$('#v2ModuleRoot')).find(b=>b.dataset.navPageGo===`simge-sec:${a}`)?.scrollIntoView({block:'center'}),350)}},()=>toast('Kaydedilemedi. Yönetici yetkisi ve bağlantı gerekir.')).finally(()=>{busy=false});
}

/* ── Menüye sayfa ekle (işaretlenen sayfa bu menüye taşınır; bir sayfa tek menüde durur) ── */
/* Sayfanın alt yazısı: başka menüdeyse hangisinde olduğu da yazılır. */
function rowSub(t,L,menuId){
  const at=L.menus.find(x=>x.ids.includes(t.id));
  return at&&at.id!==menuId?`${t.sub||''}${t.sub?' · ':''}Şu an: ${at.ad}`:(t.sub||'');
}
function addHtml(id){
  const L=read(),m=L.menus.find(x=>x.id===id),H=h();
  if(!m)return null;
  const have=new Set(m.ids);
  const rows=nav().allTools().map((t,i)=>`<label class="ka-ne-check${i===0?' is-first':''}" data-ne-hay="${esc(fold(`${t.label} ${t.sub}`))}"><input type="checkbox" data-ne-add="${esc(t.id)}"${have.has(t.id)?' checked':''}>${H.gico(t.glyph,t.tone,40,nav().simge(t.id))}<span class="ka-ne-copy"><strong>${esc(t.label)}</strong><small>${esc(rowSub(t,L,m.id))}</small></span></label>`).join('');
  return H.pageRoot(`menu-add:${m.id}`,H.head('Sayfa ekle',`${m.ad} menüsü`)+filterBox('Sayfa ara')
    +`<p class="ka-nav-hint"><b data-ne-count>${m.ids.length}</b> sayfa seçili. İşaretlediğiniz sayfa bu menüye taşınır, başka menüdeyse oradan çıkar. İşareti kaldırırsanız sayfa menüsüz kalır ve Menü ekranında listelenir.</p>`
    +`<div class="ka-nav-rowcard" data-ne-list>${rows}</div><button type="button" class="ka-btn ka-btn--primary ka-ne-wide" data-ne="back">Bitti</button>`);
}

/* ── Alt menü yuvası seç ── */
function pickHtml(slot){
  const L=read(),H=h();
  if(!(slot>=0&&slot<L.bar.length))return null;
  const cur=L.bar[slot];
  const opt=(key,i)=>{
    const d=describe(key,L);
    return `<button type="button" class="ka-nav-row ka-nav-row__main${i===0?' is-first':''}${key===cur?' is-on':''}" data-ne="pick" data-key="${esc(key)}" data-slot="${slot}">${H.ico(d.icon,d.tone,40,20)}<span class="ka-nav-row__copy"><strong>${esc(d.label)}</strong><small>${esc(d.hint||d.kind)}</small></span>${key===cur?`<span class="ka-ne-tick" aria-label="Şu an seçili">${H.ic('check',20,2.4)}</span>`:''}</button>`;
  };
  const fixed=['home','program','tools','me'].map(opt).join('');
  const menus=L.menus.map((m,i)=>opt(`menu:${m.id}`,i)).join('');
  const tools=nav().allTools().map((t,i)=>`<div data-ne-hay="${esc(fold(`${t.label} ${t.sub}`))}">${opt(`tool:${t.id}`,i)}</div>`).join('');
  return H.pageRoot(`bar-pick:${slot}`,H.head(`${slot+1}. yuva`,slot===2?'Ortadaki vurgulu düğme':'Alt menüde bu yuvada ne görünsün?')
    +`<div class="ka-nav-section"><h3>Sayfalar</h3>${H.rowCard(fixed)}</div>`
    +(menus?`<div class="ka-nav-section"><h3>Menülerim</h3>${H.rowCard(menus)}</div>`:'')
    +`<div class="ka-nav-section"><h3>Tek sayfa</h3>${filterBox('Sayfa ara')}<div class="ka-nav-rowcard" data-ne-list>${tools}</div></div>`);
}

/* ── eylemler ── */
function mutate(fn,{silent=false}={}){
  const L=read();
  if(fn(L)===false)return false;
  nav().saveLayout(L,role(),{silent});
  return true;
}
function pick(slot,key){
  const L=read(),prev=L.bar[slot];
  if(prev===key){ui()?.back?.();return}
  const j=L.bar.indexOf(key);
  if(j>=0)L.bar[j]=prev;
  L.bar[slot]=key;
  if(!L.bar.includes('tools')&&!L.bar.includes('me')){toast('Menü ya da Ben alt menüde kalmalı; profil, çıkış ve menü düzenine bunlardan biriyle ulaşırsınız.');return}
  nav().saveLayout(L,role());
  ui()?.back?.();
}
function currentMenuId(){const id=pages().current();return id.includes(':')?id.slice(id.indexOf(':')+1):''}
let busy=false;
function defaultAction(job,done){
  if(busy)return;
  busy=true;
  job.then(()=>toast(done),()=>toast('Kaydedilemedi. Yönetici yetkisi ve bağlantı gerekir.')).finally(()=>{busy=false});
}
function onClick(e){
  const root=$('#v2ModuleRoot'),btn=e.target.closest?.('[data-ne]');
  if(!btn||!root||!root.contains(btn)||!$('[data-nav-page]',root))return;
  e.preventDefault();
  const act=btn.dataset.ne,id=currentMenuId(),d=Number(btn.dataset.d)||0,i=Number(btn.dataset.i);
  if(act==='slot-move')mutate(L=>swap(L.bar,i,d));
  else if(act==='menu-move')mutate(L=>swap(L.menus,i,d));
  else if(act==='item-move')mutate(L=>{const m=L.menus.find(x=>x.id===id);return m?swap(m.ids,i,d):false});
  else if(act==='item-del')mutate(L=>{const m=L.menus.find(x=>x.id===id);if(!m)return false;m.ids=m.ids.filter(x=>x!==btn.dataset.id)});
  else if(act==='menu-icon')mutate(L=>{const m=L.menus.find(x=>x.id===id);if(!m)return false;m.icon=btn.dataset.v});
  else if(act==='menu-tone')mutate(L=>{const m=L.menus.find(x=>x.id===id);if(!m)return false;m.tone=btn.dataset.v});
  else if(act==='menu-new'){
    const nid=newId();
    if(read().menus.length>=nav().MENU_MAX){toast(`En çok ${nav().MENU_MAX} menü oluşturabilirsiniz.`);return}
    if(mutate(L=>{L.menus.push({id:nid,ad:'Yeni menü',icon:'grid',tone:'slate',ids:[]})}))ui()?.openPage?.(`menu-edit:${nid}`);
  }
  else if(act==='menu-del'){
    const m=read().menus.find(x=>x.id===id);
    if(m&&global.confirm?.(`“${m.ad}” menüsü silinsin mi? İçindeki sayfalar silinmez; menüsüz kalır ve Menü ekranında listelenir.`)){
      if(mutate(L=>{L.menus=L.menus.filter(x=>x.id!==id)}))ui()?.back?.();
    }
  }
  else if(act==='orphans'){
    const n=nav().placeOrphans(role());
    toast(n?'Menüde olmayan sayfalar kendi menülerine eklendi.':'Eklenecek sayfa yok.');
  }
  else if(act==='reset'){
    if(global.confirm?.(`Alt menü, menüler ve sık kullandıklarınız ${nav().hasSchoolDefault(role())?'okulun varsayılan düzenine':'varsayılan düzene'} dönsün mü?`))nav().resetLayout(role());
  }
  else if(act==='publish'){
    if(global.confirm?.(`Bu düzen ${nav().roleLabel(role())} arayüzünün okul varsayılanı olsun mu? Kendi düzenini kaydetmemiş herkes bunu görür.`))defaultAction(nav().publishDefault(role()),'Okul varsayılanı kaydedildi.');
  }
  else if(act==='unpublish'){
    if(global.confirm?.(`${nav().roleLabel(role())} arayüzünün okul varsayılanı kaldırılsın mı? Kendi düzenini kaydetmemiş herkes uygulamanın kendi düzenine döner.`))defaultAction(nav().clearDefault(role()),'Okul varsayılanı kaldırıldı.');
  }
  else if(act==='simge-kime'){herkes=btn.dataset.v==='1';$$('[data-ne=simge-kime]',root).forEach(b=>{const on=b===btn;b.setAttribute('aria-pressed',String(on));b.classList.toggle('ka-btn--primary',on);b.classList.toggle('ka-btn--secondary',!on)})}
  else if(act==='simge-al')simgeYaz(btn.dataset.v);
  else if(act==='simge-geri')simgeYaz('');
  else if(act==='pick')pick(Number(btn.dataset.slot),btn.dataset.key);
  else if(act==='back')ui()?.back?.();
}
function onChange(e){
  const root=$('#v2ModuleRoot');
  if(!root||!root.contains(e.target)||!$('[data-nav-page]',root))return;
  const name=e.target.closest?.('[data-ne-name]');
  if(name){
    const v=name.value.trim().slice(0,nav().MENU_NAME_MAX),id=currentMenuId();
    if(!v){toast('Menü adı boş olamaz.');name.value=read().menus.find(x=>x.id===id)?.ad||'';return}
    mutate(L=>{const m=L.menus.find(x=>x.id===id);if(!m||m.ad===v)return false;m.ad=v});
    return;
  }
  const add=e.target.closest?.('[data-ne-add]');
  if(add){
    const id=currentMenuId(),tid=add.dataset.neAdd;
    mutate(L=>{
      const m=L.menus.find(x=>x.id===id);
      if(!m)return false;
      if(add.checked)nav().moveTool(L.menus,tid,id);else m.ids=m.ids.filter(x=>x!==tid);
    },{silent:true});
    const L=read(),t=nav().tool(tid),sub=add.closest('label')?.querySelector('small');
    if(sub&&t)sub.textContent=rowSub(t,L,id);
    const n=$('[data-ne-count]',root);
    if(n)n.textContent=String(L.menus.find(x=>x.id===id)?.ids.length||0);
  }
}
function onInput(e){
  const f=e.target.closest?.('[data-ne-filter]');
  if(!f)return;
  const q=fold(f.value),root=$('#v2ModuleRoot');
  $$('[data-ne-hay]',root).forEach(el=>{el.hidden=!!q&&!q.split(/\s+/).every(s=>el.dataset.neHay.includes(s))});
  /* boş kalan bölümün başlığı da gizlenir */
  $$('.ka-ne-palet>section,.ka-nav-section',root).forEach(s=>{const l=$$('[data-ne-hay]',s);if(l.length)s.hidden=l.every(x=>x.hidden)});
  const yok=$('[data-ne-yok]',root);if(yok)yok.hidden=$$('.ka-ne-palet>section',root).some(s=>!s.hidden);
}

/* Düzenleme sayfaları Ben'e bağlıdır; Ben alt menüde değilse Menü'ye bağlanır. */
const door=r=>{const keys=nav().tabs(r).map(t=>t.key);return keys.includes('me')?'me':'tools'};
pages().register('menu-edit',{
  info:(arg,r)=>arg?{id:`menu-edit:${arg}`,tab:door(r),title:'Menüyü düzenle',parent:'menu-edit'}:{id:'menu-edit',tab:door(r),title:'Menüyü düzenle',parent:door(r)},
  html:arg=>arg?menuHtml(arg):homeHtml()
});
pages().register('simgeler',{
  info:(arg,r)=>({id:'simgeler',tab:door(r),title:'Simgeler',parent:'menu-edit'}),
  html:()=>simgelerHtml()
});
pages().register('simge-sec',{
  info:(arg,r)=>({id:`simge-sec:${arg}`,tab:door(r),title:'Simge seç',parent:'simgeler'}),
  html:arg=>simgeSecHtml(arg)
});
pages().register('bar-pick',{
  info:(arg,r)=>({id:`bar-pick:${arg}`,tab:door(r),title:`${Number(arg)+1}. yuva`,parent:'menu-edit'}),
  html:arg=>pickHtml(Number(arg))
});
pages().register('menu-add',{
  info:(arg,r)=>({id:`menu-add:${arg}`,tab:door(r),title:'Sayfa ekle',parent:`menu-edit:${arg}`}),
  html:arg=>addHtml(arg)
});
document.addEventListener('click',onClick);
document.addEventListener('change',onChange);
document.addEventListener('input',onInput);
global.NavEditor={describe};
})(window);
