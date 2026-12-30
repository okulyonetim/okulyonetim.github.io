/* Koruk Asistan — WEB KABUĞU (≥1100px)
   Geniş ekranda (tarayıcı, tablet yatay) alt gezinme çubuğu yerine sol menü + üst çubuk gösterir.
   Sol menü AppNav.webMenu()'den (rolün sekmeleri; Menü altında menüler) kurulur, sayfalar ShellUI.openTab / openPage /
   routeModule ile açılır ve rota olayı (koruk:shell-route) dinlenir. Telefon / APK görünümü aynı yönlendirmeyi kullanır.
   Tüm görünüm css/design-system-base.css içindeki "WEB ARAYÜZÜ" bölümündeki --ka-web-* belirteçlerinden gelir; ≥1100px dışında bu öğeler CSS ile gizlidir. */
(function(global){
'use strict';
if(global.__korukWebShell)return;global.__korukWebShell=true;
const doc=document;
const $=(s,r=doc)=>r.querySelector(s),$$=(s,r=doc)=>[...r.querySelectorAll(s)];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const RECENT_MAX=3;
const SVG={
  chevron:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  down:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  back:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 6-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  search:'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="2"/><path d="m20 20-4-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  plus:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>'
};
let model=[],openKey='',lastSig='',renderQueued=false,canBackNow=false;
const ui=()=>global.ShellUI;
const nav=()=>global.AppNav;
const isWeb=()=>ui()?.webMode?.()===true;

/* ── iskelet: yan menü + üst çubuk eklentileri (bir kez) ── */
function build(){
  const app=$('#app');if(!app||$('.ka-web-side',app))return;
  const side=doc.createElement('aside');side.className='ka-web-side';side.setAttribute('aria-label','Ana menü');
  side.innerHTML=`<button class="ka-web-brand" type="button" data-ka-home-trigger aria-label="Ana sayfaya git"><img class="ka-web-brand__logo" src="assets/icon-192.png" width="44" height="44" alt=""><span class="ka-web-brand__text"><strong data-ka-web-school>KORUK İLK-ORTAOKULU</strong><small>Koruk Asistan</small></span></button><nav class="ka-web-nav" aria-label="Sayfalar"><div class="ka-web-groups" data-ka-web-groups></div><div class="ka-web-recent" data-ka-web-recent hidden><h3>Son kullanılanlar</h3><div data-ka-web-recent-list></div></div></nav><div class="ka-web-me"><button class="ka-web-me__card" type="button" data-ka-web-profile aria-label="Ben"><span class="ka-web-me__avatar" data-ka-web-avatar>K</span><span class="ka-web-me__text"><strong data-ka-web-name>Kullanıcı</strong><small data-ka-web-role></small></span></button><button class="ka-web-me__switch" type="button" data-ka-web-switch hidden><span data-ka-web-switch-label></span></button></div>`;
  app.insertBefore(side,app.firstChild);
  const header=$('.ka-app-header',app);
  if(header){
    const crumb=doc.createElement('div');crumb.className='ka-web-crumb';
    crumb.innerHTML=`<button class="ka-web-crumb__back" type="button" data-ka-shell-back aria-label="Önceki sayfaya dön" title="Geri" hidden>${SVG.back}</button><button type="button" class="ka-web-crumb__group" data-ka-web-crumb-group hidden></button><i class="ka-web-crumb__sep" aria-hidden="true" hidden>${SVG.chevron}</i><button type="button" class="ka-web-crumb__title" data-ka-web-crumb-title aria-haspopup="menu" aria-expanded="false" disabled><span>Ana Sayfa</span><i aria-hidden="true" hidden>${SVG.chevron}</i></button>`;
    const search=doc.createElement('label');search.className='ka-web-search';
    search.innerHTML=`${SVG.search}<input type="search" class="ka-field-bare" data-ka-web-search placeholder="Sayfa, öğretmen, öğrenci veya personel ara…" autocomplete="off" aria-label="Ara"><kbd aria-hidden="true">Ctrl K</kbd>`;
    const wx=doc.createElement('button');wx.type='button';wx.className='ka-web-wx';wx.hidden=true;wx.setAttribute('data-ka-web-wx','');wx.setAttribute('aria-label','Hava durumu');
    wx.innerHTML='<span class="ka-web-wx__icon" data-ka-web-wx-icon></span><b data-ka-web-wx-temp></b><span class="ka-web-wx__text" data-ka-web-wx-text></span>';
    const note=doc.createElement('button');note.type='button';note.className='ka-primary ka-web-note';note.setAttribute('data-ka-web-note','');
    note.innerHTML=`${SVG.plus}<span>Hızlı not</span>`;
    header.insertBefore(note,header.firstChild);header.insertBefore(wx,header.firstChild);header.insertBefore(search,header.firstChild);header.insertBefore(crumb,header.firstChild);
  }
  bind(side);
}

/* ── yan menü içeriği: rolün sekmeleri; Menü sekmesi menüleri açar ── */
function readModel(){try{return nav()?.webMenu?.()||[]}catch(e){console.warn('[WebShell/menu]',e);return[]}}
function tabHtml(t){
  const kids=t.children||[],open=kids.length&&t.key===openKey;
  const head=`<button class="ka-web-link${kids.length?' ka-web-link--group':''}" type="button" data-ka-web-tab="${esc(t.key)}"${kids.length?` aria-expanded="${!!open}"`:''}><span class="ka-web-ico" aria-hidden="true">${nav().gercek(t.key==='home'?nav().simgeYolu('1f3e0'):t.key==='tools'?nav().simgeYolu('1f9e9'):t.key.startsWith('menu:')?nav().menuSimge(t.key.slice(5)):'',nav().icon(t.icon,20),30)}</span><span class="ka-web-link__label">${esc(t.label)}</span>${kids.length?`<span class="ka-web-link__chev" aria-hidden="true">${SVG.chevron}</span>`:''}</button>`;
  if(!kids.length)return `<div class="ka-web-group" data-ka-web-group-wrap="${esc(t.key)}">${head}</div>`;
  return `<div class="ka-web-group${open?' is-open':''}" data-ka-web-group-wrap="${esc(t.key)}">${head}<div class="ka-web-sub" ${open?'':'hidden'}>${kids.map(k=>`<button class="ka-web-sublink" type="button" data-ka-web-page="${esc(k.key)}" data-ka-web-title="${esc(k.label)}"><span class="ka-web-ico ka-web-ico--sub" aria-hidden="true">${nav().icon(k.icon,18)}</span><span>${esc(k.label)}</span><span class="ka-web-count">${k.count}</span></button>`).join('')}</div></div>`;
}
function renderMenu(){
  renderQueued=false;
  const side=$('.ka-web-side');if(!side||!isWeb()||!nav())return;
  model=readModel();
  const host=$('[data-ka-web-groups]',side);if(!host)return;
  const scroller=$('.ka-web-nav',side),top=scroller?scroller.scrollTop:0;
  const act=resolveActive(ui()?.currentView?.());
  if(act.tab==='tools')openKey='tools';
  host.innerHTML=model.map(tabHtml).join('');nav().markGlyphs(host);
  if(scroller)scroller.scrollTop=top;
  paintActive();renderRecent();renderIdentity();renderCrumb(ui()?.currentView?.());
}
function queueRender(){if(renderQueued)return;renderQueued=true;(global.requestAnimationFrame||setTimeout)(renderMenu)}

/* ── aktif sayfa ── */
function resolveActive(view){
  if(!view||(view.kind==='route'&&view.name==='dashboard'&&!view.page))return{tab:'home',page:''};
  if(view.kind==='nav')return{tab:view.bottom,page:view.page};
  if(view.kind==='route'){const p=nav()?.parentOf?.(view.name,view.page)||'';return{tab:view.bottom||nav()?.tabOf?.(view.name,view.page)||'',page:p.startsWith('menu:')?p:''}}
  if(view.kind==='profile'||view.kind==='profile-detail')return{tab:'me',page:''};
  return{tab:'',page:''};
}
function paintActive(){
  const side=$('.ka-web-side');if(!side)return;
  const act=resolveActive(ui()?.currentView?.());
  $$('[data-ka-web-tab]',side).forEach(b=>{const k=b.dataset.kaWebTab,on=act.page&&side.querySelector(`[data-ka-web-tab="${act.page}"]`)?k===act.page:k===act.tab;b.classList.toggle('is-active',on);if(on)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});
  $$('.ka-web-sublink',side).forEach(b=>{const on=b.dataset.kaWebPage===act.page;b.classList.toggle('is-active',on);if(on)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});
  $('[data-ka-web-profile]',side)?.classList.toggle('is-active',act.tab==='me');
}
function applyOpen(){
  $$('.ka-web-group').forEach(w=>{const kids=$('.ka-web-sub',w);if(!kids)return;const on=w.dataset.kaWebGroupWrap===openKey;w.classList.toggle('is-open',on);$('[data-ka-web-tab]',w)?.setAttribute('aria-expanded',String(on));kids.hidden=!on});
}

/* ── üst çubuk: kırıntı ── */
/* Sayfa yolundaki adlar tıklanır: menü adı menüyü açar, sayfa adı aynı menüdeki sayfaların (menüde ise öteki menülerin) listesini gösterir. */
const menuler=acik=>(nav()?.menus?.()||[]).map(m=>({ad:m.ad,secili:`menu:${m.id}`===acik,ac:()=>ui().openPage(`menu:${m.id}`)}));
let yolListe=null;
function yolKapat(odak=false){
  if(!yolListe)return;yolListe.remove();yolListe=null;doc.removeEventListener('pointerdown',yolDis,true);doc.removeEventListener('keydown',yolTus,true);
  const t=$('[data-ka-web-crumb-title]');t?.setAttribute('aria-expanded','false');if(odak)t?.focus();
}
const yolDis=e=>{if(!yolListe?.contains(e.target)&&!e.target.closest?.('[data-ka-web-crumb-title]'))yolKapat()};
function yolTus(e){
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();return yolKapat(true)}
  if(e.key!=='ArrowDown'&&e.key!=='ArrowUp')return;e.preventDefault();
  const l=$$('button',yolListe),i=l.indexOf(doc.activeElement);l[(i+(e.key==='ArrowDown'?1:-1)+l.length)%l.length]?.focus();
}
function yolAc(dugme){
  if(yolListe)return yolKapat();const l=crumbOf(ui()?.currentView?.()).kardes||[];if(l.length<2)return;
  const k=yolListe=doc.createElement('div');k.className='ka-web-yol';k.setAttribute('role','menu');
  k.innerHTML=l.map((x,i)=>`<button type="button" role="menuitem" data-i="${i}"${x.secili?' aria-current="page"':''}>${esc(x.ad)}</button>`).join('');
  const r=dugme.getBoundingClientRect();k.style.left=`${Math.max(8,Math.min(r.left,innerWidth-308))}px`;k.style.top=`${r.bottom+8}px`;
  k.addEventListener('click',e=>{const b=e.target.closest('[data-i]');if(!b)return;const x=l[Number(b.dataset.i)];yolKapat();if(!x.secili)x.ac()});
  doc.body.appendChild(k);dugme.setAttribute('aria-expanded','true');doc.addEventListener('pointerdown',yolDis,true);doc.addEventListener('keydown',yolTus,true);
  ($('[aria-current]',k)||$('button',k))?.focus();
}
function crumbOf(view){
  const t=nav();
  if(!view||(view.kind==='route'&&view.name==='dashboard'&&!view.page))return{group:'',title:t?.tab?.('home')?.label||'Ana Sayfa'};
  if(view.kind==='nav'){
    const tab=t?.tab?.(view.bottom)?.label||'';
    return view.page.startsWith('menu:')&&view.bottom==='tools'?{group:t?.tab?.('tools')?.label||'',ust:'tools',title:view.title,kardes:menuler(view.page)}:{group:'',title:tab||view.title};
  }
  if(view.kind==='route'){
    const p=t?.parentOf?.(view.name,view.page)||'';
    let group='',kardes=[];
    const tool=t?.findTool?.(view.name,view.page);
    if(p.startsWith('menu:')){const m=t.menu(p.slice(5));group=m?.ad||'';kardes=(m?.tools||[]).map(x=>({ad:x.label,secili:x.id===tool?.id,ac:()=>ui().routeModule(x.route,{page:x.page||'',title:x.label})}))}
    else if(p)group=t.tab(p)?.label||'';
    return{group,ust:p,kardes,title:tool?.label||view.title||$('#v2ModuleTitle')?.textContent?.trim()||''};
  }
  return{group:'',title:view.title||$('#v2ModuleTitle')?.textContent?.trim()||''};
}
function renderCrumb(view){
  const g=$('[data-ka-web-crumb-group]'),t=$('[data-ka-web-crumb-title]'),sep=$('.ka-web-crumb__sep'),back=$('.ka-web-crumb__back');
  if(!t)return;
  const c=crumbOf(view);
  yolKapat();const liste=(c.kardes||[]).length>1;
  $('span',t).textContent=c.title||'Ana Sayfa';$('i',t).hidden=!liste;t.disabled=!liste;t.title=liste?'Bu menüdeki öteki sayfalar':'';
  t.onclick=()=>yolAc(t);
  if(g){g.textContent=c.group;g.hidden=!c.group;g.disabled=!c.ust;g.title=c.ust?`${c.group} menüsünü aç`:'';g.onclick=()=>c.ust&&ui()?.openPage?.(c.ust)}
  if(sep)sep.hidden=!c.group;
  if(back)back.hidden=!canBackNow;
}

/* ── son kullanılanlar ── */
function renderRecent(){
  const wrap=$('[data-ka-web-recent]'),list=$('[data-ka-web-recent-list]');if(!wrap||!list||!nav())return;
  const cur=ui()?.currentView?.(),curTool=cur?.kind==='route'?nav().findTool(cur.name,cur.page):null;
  const rows=nav().recent(RECENT_MAX+1).filter(t=>t.id!==curTool?.id).slice(0,RECENT_MAX);
  wrap.hidden=!rows.length;
  list.innerHTML=rows.map(t=>`<button class="ka-web-sublink ka-web-sublink--recent" type="button" data-ka-web-tool="${esc(t.id)}"><span class="ka-web-ico ka-web-ico--sub" aria-hidden="true">${nav().glyph(t.glyph)}</span><span>${esc(t.label)}</span></button>`).join('');nav().markGlyphs(list);
}

/* ── kimlik (okul adı, hesap kartı, hava) ── */
function renderIdentity(){
  const side=$('.ka-web-side');if(!side)return;
  const school=$('.ka-app-brand strong')?.textContent?.trim(),logo=$('.ka-school-logo')?.getAttribute('src');
  const s=$('[data-ka-web-school]',side);if(s&&school)s.textContent=school;
  const l=$('.ka-web-brand__logo',side);if(l&&logo&&l.getAttribute('src')!==logo)l.setAttribute('src',logo);
  let info=null;try{info=ui()?.profileInfo?.()}catch(_){}
  if(info){
    const initials=String(info.name||'').split(/\s+/).slice(0,2).map(x=>x[0]||'').join('').toLocaleUpperCase('tr')||'K';
    const av=$('[data-ka-web-avatar]',side);if(av)av.innerHTML=info.photo?`<img src="${esc(info.photo)}" alt="">`:esc(initials);
    const n=$('[data-ka-web-name]',side);if(n)n.textContent=info.name||'Kullanıcı';
    const r=$('[data-ka-web-role]',side);if(r)r.textContent=info.role||nav()?.roleLabel?.(nav().role())||'';
  }
  const sw=$('[data-ka-web-switch]',side);
  if(sw&&nav()){
    const can=nav().canSwitch();sw.hidden=!can;
    if(can){sw.dataset.kaWebSwitch=nav().otherRole();$('[data-ka-web-switch-label]',sw).textContent=nav().otherRole()==='ogretmen'?'Öğretmen menüsüne geç':'Yönetim menüsüne geç'}
  }
}
function renderWeather(){
  const btn=$('[data-ka-web-wx]');if(!btn)return;
  let v=null;try{v=global.SchoolLiveStatus?.weatherView?.()}catch(_){}
  const chip=$('[data-ka-weather]');
  if(v&&v.temp!==undefined&&v.temp!=='—'&&v.temp!==''){
    {const i=$('[data-ka-web-wx-icon]',btn),h=`<img src="${v.simge}" alt="" width="30" height="30">`;if(i.innerHTML!==h)i.innerHTML=h}
    $('[data-ka-web-wx-temp]',btn).textContent=`${v.temp}°`;
    $('[data-ka-web-wx-text]',btn).textContent=[v.text,String(v.location||'').split(/[,·]/)[0].trim()].filter(Boolean).join(' · ');
    btn.hidden=false;return;
  }
  if(chip&&!chip.hidden&&chip.textContent.trim()){
    const m=chip.textContent.trim().match(/^(\S+)\s*(.*)$/);
    $('[data-ka-web-wx-icon]',btn).textContent=m?m[1]:'';$('[data-ka-web-wx-temp]',btn).textContent=m?m[2]:chip.textContent.trim();$('[data-ka-web-wx-text]',btn).textContent='';btn.hidden=false;return;
  }
  btn.hidden=true;
}

/* ── etkileşim ── */
function bind(side){
  side.addEventListener('click',e=>{
    const tab=e.target.closest('[data-ka-web-tab]');
    if(tab){
      e.preventDefault();
      const key=tab.dataset.kaWebTab,w=tab.closest('.ka-web-group');
      if(w&&$('.ka-web-sub',w)){openKey=openKey===key?'':key;applyOpen();if(openKey===key)ui()?.openTab?.(key);return}
      ui()?.openTab?.(key);return;
    }
    const page=e.target.closest('[data-ka-web-page]');if(page){e.preventDefault();ui()?.openPage?.(page.dataset.kaWebPage,{fresh:true});return}
    const tool=e.target.closest('[data-ka-web-tool]');
    if(tool){e.preventDefault();const t=nav()?.tool?.(tool.dataset.kaWebTool);if(t)Promise.resolve(ui()?.routeModule?.(t.route,{page:t.page,title:t.label})).catch(err=>{console.error('[WebShell/route]',err);global.toast?.('Sayfa açılamadı.')});return}
    const sw=e.target.closest('[data-ka-web-switch]');if(sw){e.preventDefault();if(nav()?.setRole?.(sw.dataset.kaWebSwitch))ui()?.openTab?.('home');return}
    const me=e.target.closest('[data-ka-web-profile]');if(me){e.preventDefault();ui()?.openTab?.('me')}
  });
  doc.addEventListener('click',e=>{
    const note=e.target.closest('[data-ka-web-note]');if(note){e.preventDefault();ui()?.openQuickNote?.();return}
    const wx=e.target.closest('[data-ka-web-wx]');if(wx){e.preventDefault();global.SchoolLiveStatus?.openWeather?.()}
  });
  const input=$('[data-ka-web-search]');
  if(input){
    /* Arama sayfası rota ile açılır (eşzamansız): açılış bitince sayfa kutusu bulunur; açılırken yazılan harfler de aktarılır. */
    let opening=null;
    const openPage=()=>opening||(opening=Promise.resolve(ui()?.renderSearch?.()).finally(()=>{opening=null}));
    const sync=async()=>{
      let page=$('[data-shell-search-input]');
      if(!page){if(!input.value.trim())return;await openPage();page=$('[data-shell-search-input]');try{input.focus();input.setSelectionRange(input.value.length,input.value.length)}catch(_){}}
      const q=input.value;
      if(page&&page.value!==q){page.value=q;page.dispatchEvent(new Event('input',{bubbles:true}))}
    };
    input.addEventListener('input',sync);
    input.addEventListener('keydown',async e=>{if(e.key==='Enter'){e.preventDefault();if(!$('[data-shell-search-input]'))await openPage();sync()}else if(e.key==='Escape'){input.value='';input.blur()}});
    input.addEventListener('focus',()=>{if(!$('[data-shell-search-input]')&&input.value.trim())sync()});
  }
  doc.addEventListener('keydown',e=>{
    if(!isWeb())return;
    if((e.ctrlKey||e.metaKey)&&String(e.key).toLowerCase()==='k'){e.preventDefault();$('[data-ka-web-search]')?.focus();$('[data-ka-web-search]')?.select()}
  });
}

/* ── ana sayfa: kısa özet cümlesi + sütunlar arası duvar örgüsü (satır yüksekliği ölçümü) ── */
const DAY_NAMES=['Pazar','Pazartesi','Salı','Çarşamba','Perşembe','Cuma','Cumartesi'];
const pad2=n=>String(n).padStart(2,'0');
const isoOf=d=>`${d.getFullYear()}-${pad2(d.getMonth()+1)}-${pad2(d.getDate())}`;
const fold=v=>String(v||'').toLocaleLowerCase('tr').replace(/ı/g,'i').replace(/ş/g,'s').replace(/ğ/g,'g').replace(/ü/g,'u').replace(/ö/g,'o').replace(/ç/g,'c');
const rows=t=>{try{const v=global.AppStore?.data?.(t);return Array.isArray(v)?v:[]}catch(_){return[]}};
const bold=v=>`<b>${esc(v)}</b>`;
function briefHtml(){
  const now=new Date(),today=isoOf(now),u=global.AppStore?.get?.('session.user')||global.AKTIF_KULLANICI||{},tid=u.bagliOgretmenId||u.ogretmenId||'',admin=u.admin===true;
  const parts=[];
  const duties=rows('nobetAtamalari').filter(x=>String(x?.tarih||'').slice(0,10)===today);
  if(admin||!tid){
    const day=fold(DAY_NAMES[now.getDay()]);
    const activeTeachers=rows('ogretmenler').filter(x=>x&&x.aktif!==false);
    const lessonTeacherIds=new Set(rows('dersProgrami')
      .filter(x=>x&&fold(x.gun)===day&&x.ogretmenId!=null&&String(x.ogretmenId).trim())
      .map(x=>String(x.ogretmenId)));
    /* İdareciler ders programlarında dersleri olmasa da günlük görevli sayısına dahildir. */
    const workingTeachers=activeTeachers.filter(t=>{
      const title=fold(t.unvan||t.gorev||t.kadroUnvani||t.personelGorevi||'');
      const manager=/mudur|idari personel|yonetici/.test(title);
      return manager||lessonTeacherIds.has(String(t.id));
    });
    const teachers=workingTeachers.length;
    if(teachers)parts.push(`Bugün ${bold(teachers+' öğretmen ve yönetici')} görevde${duties.length?`, ${bold(duties.length+' nöbetçi')} var`:''}.`);
    else if(duties.length)parts.push(`Bugün ${bold(duties.length+' nöbetçi')} var.`);
  }else{
    const day=fold(DAY_NAMES[now.getDay()]),mine=rows('dersProgrami').filter(x=>fold(x?.gun)===day&&x?.ogretmenId===tid).length;
    if(mine)parts.push(`Bugün ${bold(mine+' dersiniz')} var.`);
    const myDuty=duties.find(x=>x?.ogretmenId===tid);
    if(myDuty)parts.push(`Bugün ${bold('nöbetçisiniz')}${myDuty.nobetYeri?` (${esc(myDuty.nobetYeri)})`:''}.`);
  }
  const key=today.slice(0,7),dayKey=String(now.getDate()),rec=rows('yemekMenuleri').find(x=>String(x?.id||'')===key),row=rec?.menu?.[dayKey]||rec?.menu?.[now.getDate()]||{};
  const items=(Array.isArray(row?.items)?row.items:[row?.corba,row?.ana]).map(v=>String(v??'').trim()).filter(Boolean);
  if(items.length&&now.getDay()>0&&now.getDay()<6)parts.push(`Öğle yemeğinde ${bold(items.slice(0,2).join(', '))} var.`);
  const base=new Date(today+'T00:00:00'),next=rows('belirliGunler').map(x=>({n:x?.ad,d:String(x?.tarihBaslangic||'').slice(0,10)})).filter(x=>x.n&&/^\d{4}-\d{2}-\d{2}$/.test(x.d)).map(x=>({...x,days:Math.round((new Date(x.d+'T00:00:00')-base)/86400000)})).filter(x=>x.days>=0&&x.days<=30).sort((a,b)=>a.days-b.days)[0];
  if(next)parts.push(`En yakın özel gün: ${bold(next.n)} (${next.days===0?'bugün':next.days+' gün sonra'}).`);
  return parts.join(' ');
}
function decorateHome(){
  const hero=$('#v2ModuleRoot .ka-home>.kh-hero');if(!hero)return;
  const html=briefHtml(),cur=$('.ka-web-brief',hero);
  if(!html){cur?.remove();return}
  if(cur){if(cur.innerHTML!==html)cur.innerHTML=html;return}
  const p=doc.createElement('p');p.className='ka-web-brief';p.innerHTML=html;
  const anchor=$('.kh-date',hero)||$('.kh-greeting',hero);if(anchor)anchor.after(p);else hero.appendChild(p);
}
let homeRO=null,homeMO=null,layoutQueued=false,homeNode=null;
function layoutHome(){
  layoutQueued=false;
  const home=$('#v2ModuleRoot .ka-home');
  if(!home||!isWeb())return;
  const row=parseFloat(getComputedStyle(home).gridAutoRows)||4;
  if(!homeRO&&global.ResizeObserver)homeRO=new ResizeObserver(queueLayout);
  /* Sıra ve sütun Ayarlar > Ana Sayfa'dan gelir: bölümler DOM sırasıyla, data-col'daki sütuna alt alta dizilir. */
  const wide=global.matchMedia?.('(min-width:1280px)').matches===true,items=[...home.children];
  const colOf=el=>['sol','sag'].includes(el.dataset.col)?el.dataset.col:'tam';
  const hasSol=items.some(el=>colOf(el)==='sol'),hasSag=items.some(el=>colOf(el)==='sag');
  const area={sol:!hasSag?'1 / -1':wide?'1 / 3':'1',sag:!hasSol?'1 / -1':wide?'3':'2',tam:'1 / -1'};
  /* Sol sütunda art arda gelen yemek ve nöbet kartları geniş ekranda yan yana durur. */
  const duo=el=>colOf(el)==='sol'&&['food-menu','duty','today-duty'].includes(el.dataset.homeSection);
  const groups=[];
  for(let i=0;i<items.length;i++){
    if(wide&&duo(items[i])&&items[i+1]&&duo(items[i+1])){groups.push([items[i],items[i+1]]);i++}else groups.push([items[i]]);
  }
  /* önce genişlikler verilir, doğal yükseklikler sonra ölçülür */
  for(const g of groups)g.forEach((el,i)=>{
    el.classList.remove('is-pair');
    const col=colOf(el),both=!hasSag||!hasSol;
    el.style.gridColumn=g.length===2?(both&&!hasSag?(i?'3 / -1':'1 / 3'):String(i+1)):area[col];
    el.toggleAttribute('data-wide',g.length===1&&(area[col]==='1 / -1'||(wide&&col==='sol')));
  });
  const top={sol:0,sag:0};
  for(const g of groups){
    let n=1;
    for(const el of g){
      const m=parseFloat(getComputedStyle(el).marginBottom)||0,h=el.getBoundingClientRect().height+m;
      n=Math.max(n,Math.ceil(h/row));
      if(g.length===2)homeRO?.unobserve(el);else homeRO?.observe(el);
    }
    const col=colOf(g[0]),start=col==='tam'?Math.max(top.sol,top.sag):top[col];
    if(col==='tam')top.sol=top.sag=start+n;else top[col]=start+n;
    for(const el of g){const v=`${start+1} / span ${n}`;if(el.style.gridRow!==v)el.style.gridRow=v;if(g.length===2)el.classList.add('is-pair')}
  }
}
function queueLayout(){if(layoutQueued)return;layoutQueued=true;(global.requestAnimationFrame||setTimeout)(layoutHome)}
function onModuleRootChange(){
  const home=$('#v2ModuleRoot .ka-home');
  if(!home){homeNode=null;return}
  if(!isWeb())return;
  decorateHome();layoutHome();
  if(home!==homeNode){homeNode=home;try{homeRO?.disconnect()}catch(_){}}
  layoutHome();
}
/* Ana sayfa yerinde yamanır (DomPatch): şablonda olmayan satır aralığı, çift sınıfı ve özet cümlesi silinir → yamadan sonra yeniden kurulur */
function onHomePatched(e){
  const home=$('#v2ModuleRoot .ka-home'),kap=e?.detail?.kap;
  if(!home||!isWeb()||!kap||!(kap.contains(home)||home.contains(kap)))return;
  decorateHome();layoutHome();
}
function watchHome(){
  const root=$('#v2ModuleRoot');if(!root||homeMO||!global.MutationObserver)return;
  homeMO=new MutationObserver(onModuleRootChange);homeMO.observe(root,{childList:true});
  doc.addEventListener('ka:dompatch',onHomePatched);
  global.addEventListener('resize',queueLayout,{passive:true});
  onModuleRootChange();
}

/* ── olaylar ── */
function onRoute(e){
  const view=e?.detail?.view||ui()?.currentView?.();
  canBackNow=e?.detail?.canBack===true;
  const sig=JSON.stringify([view?.kind,view?.name,view?.page,view?.title,canBackNow]);
  if(sig===lastSig)return;
  lastSig=sig;
  if(!isWeb())return;
  if(view?.kind!=='search'){const i=$('[data-ka-web-search]');if(i&&i.value&&doc.activeElement!==i)i.value=''}
  const act=resolveActive(view);
  if(act.tab==='tools')openKey='tools';
  applyOpen();paintActive();renderRecent();renderCrumb(view);
}
function wire(){
  global.addEventListener('koruk:shell-route',onRoute);
  for(const ev of ['koruk:app-ready','koruk:app-config-changed','koruk:permissions-changed','koruk:auth-local-restored','koruk:nav-role-changed','koruk:nav-layout-changed','koruk:tema-changed'])global.addEventListener(ev,queueRender);
  global.AppStore?.subscribe?.('session.user',queueRender);
  global.AppStore?.subscribe?.('ui.weather',renderWeather);
  for(const t of ['ogretmenler','nobetAtamalari','yemekMenuleri','belirliGunler','dersProgrami'])global.AppStore?.subscribe?.('data.'+t,()=>{if(isWeb())decorateHome()});
  global.AppStore?.subscribe?.('ui.theme',()=>{queueRender()});
  for(const t of ['ogretmenler','kullanicilar','okulBilgileri'])global.AppStore?.subscribe?.('data.'+t,renderIdentity);
  const brand=$('.ka-brand-home');
  if(brand&&global.MutationObserver){new MutationObserver(()=>{renderIdentity();renderWeather()}).observe(brand,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['src','hidden']})}
  const title=$('#v2ModuleTitle');
  if(title&&global.MutationObserver)new MutationObserver(()=>renderCrumb(ui()?.currentView?.())).observe(title,{childList:true,characterData:true,subtree:true});
  const mq=global.matchMedia?.('(min-width:1100px)');
  const onMq=()=>{if(mq?.matches){queueRender();renderWeather();onModuleRootChange()}};
  if(mq?.addEventListener)mq.addEventListener('change',onMq);else mq?.addListener?.(onMq);
  setInterval(()=>{if(isWeb())renderWeather()},15000);
}
/* ── Seçili menü öğesi sağdaki içerikle birleşir ──
   Öğenin sağında o an ne görünüyorsa (sayfa sahnesi ya da sayfa zemini) sekmeye aynı renk verilir; sayfa kayınca renk de izler.
   Yalnız yeni görünümlü temalarda çalışır (css/tema-*.css: --bir-*). */
const rgbOku=v=>{const m=String(v||'').match(/rgba?\(([^)]+)\)/);if(!m)return null;const p=m[1].split(/[\s,\/]+/).map(Number);return{r:p[0],g:p[1],b:p[2],a:p.length>3?p[3]:1}};
const ustune=(u,z)=>({r:u.r*u.a+z.r*(1-u.a),g:u.g*u.a+z.g*(1-u.a),b:u.b*u.a+z.b*(1-u.a),a:1});
function zeminRengi(x,y){
  let renk=null;const ust=[];
  for(const el of doc.elementsFromPoint(x,y)){
    if(el.closest('.ka-web-side,.ka-modal-backdrop'))continue;
    const cs=getComputedStyle(el),r=el.getBoundingClientRect(),on=getComputedStyle(el,'::before');
    const g=(cs.backgroundImage.match(/^linear-gradient\((rgba?\([^)]+\))(?: 0%)?, (rgba?\([^)]+\))(?: 100%)?\)$/)||[]).slice(1).map(rgbOku);
    if(on.content!=='none'&&on.backgroundImage.includes('linear-gradient(90deg')){const o=rgbOku(on.backgroundImage);if(o)ust.push(o)}
    if(g.length===2){const t=Math.max(0,Math.min(1,(y-r.top)/(r.height||1)));renk={r:g[0].r+(g[1].r-g[0].r)*t,g:g[0].g+(g[1].g-g[0].g)*t,b:g[0].b+(g[1].b-g[0].b)*t,a:1,alt:r.bottom}}
    else{const d=rgbOku(cs.backgroundColor);if(d&&d.a>.98)renk={...d,alt:r.bottom}}
    if(renk)break;
  }
  if(!renk)return null;
  const alt=renk.alt;for(const o of ust.reverse())renk=ustune(o,renk);
  return{css:`rgb(${renk.r.toFixed(1)} ${renk.g.toFixed(1)} ${renk.b.toFixed(1)})`,koyu:renk.r*.299+renk.g*.587+renk.b*.114<140,alt};
}
let birKare=0,ekDeneme=0;
function birlestir(){
  birKare=0;const yan=$('.ka-web-side');if(!yan||!isWeb()||/^(klasik|cam|zarif)$/.test(doc.documentElement.dataset.tema)||doc.querySelector('.ka-modal-backdrop'))return;
  const sinir=yan.getBoundingClientRect().right,liste=$('.ka-web-nav',yan).getBoundingClientRect();
  $$('.ka-web-link.is-active,.ka-web-sublink.is-active',yan).forEach(el=>{
    const r=el.getBoundingClientRect();if(r.bottom<liste.top||r.top>liste.bottom)return;
    const y=v=>Math.max(1,Math.min(global.innerHeight-1,v)),x=sinir+2,ust=zeminRengi(x,y(r.top+1)),alt=zeminRengi(x,y(r.bottom-1));if(!ust||!alt)return;
    const orta=zeminRengi(x,y(r.top+r.height/2))||ust,yaz=(k,v)=>{if(el.style.getPropertyValue(k)!==v)el.style.setProperty(k,v)};
    /* Sekme tek renktir. Sahnenin düz kenarı (köşe yuvarlağı hariç) sekmenin ya da kıvrımlarının yanında bitiyorsa sahne biraz uzatılır; iki renk yan yana gelmez. */
    if(global.scrollY<1&&ekDeneme<3){const kok=doc.documentElement,ek=parseFloat(kok.style.getPropertyValue('--sahne-ek'))||0,taban=ust.alt-ek,kose=28,kivrim=22,yeni=taban-kose>r.top-kivrim&&taban-kose<r.bottom+kivrim?Math.ceil(r.bottom+kivrim+kose+2-taban):0;if(ust.alt<global.innerHeight&&Math.abs(yeni-ek)>1){ekDeneme++;kok.style.setProperty('--sahne-ek',yeni+'px');birlestirSirala();return}ekDeneme=0}
    const ayni=ust.css===alt.css||Math.abs(ust.alt-alt.alt)<2;yaz('--bir-zemin',ayni?`linear-gradient(180deg,${ust.css},${alt.css})`:orta.css);
    yaz('--bir-ust',ayni?ust.css:orta.css);yaz('--bir-alt',ayni?alt.css:orta.css);
    if(el.dataset.birKoyu!==String(orta.koyu))el.dataset.birKoyu=String(orta.koyu);
  });
}
function birlestirSirala(){if(!birKare)birKare=requestAnimationFrame(birlestir)}
/* Menü yatay duran temalarda (Cam, Zarif): fare tekerleği menüyü kaydırır, açık sayfanın düğmesi görünür kalır. */
function yatayMenu(yan){
  const l=$('.ka-web-nav',yan);if(!l)return;
  l.addEventListener('wheel',e=>{if(l.scrollWidth>l.clientWidth+4&&!e.shiftKey&&Math.abs(e.deltaY)>Math.abs(e.deltaX)&&l.clientHeight<140){l.scrollLeft+=e.deltaY;e.preventDefault()}},{passive:false});
  let son=null;new MutationObserver(()=>{const a=$('.ka-web-link.is-active,.ka-web-group.has-active>.ka-web-link',yan);if(!a||a===son||l.clientHeight>=140)return;son=a;const p=a.getBoundingClientRect(),q=l.getBoundingClientRect();if(p.left<q.left+30||p.right>q.right-30)l.scrollLeft+=p.left+p.width/2-(q.left+q.width/2)}).observe(yan,{subtree:true,childList:true,attributes:true,attributeFilter:['class']});
}
function birlesmeyiIzle(){
  const yan=$('.ka-web-side'),kok=doc.getElementById('v2ModuleRoot');
  yatayMenu(yan);
  global.addEventListener('scroll',birlestirSirala,{passive:true});global.addEventListener('resize',birlestirSirala,{passive:true});
  $('.ka-web-nav',yan)?.addEventListener('scroll',birlestirSirala,{passive:true});
  new MutationObserver(birlestirSirala).observe(yan,{subtree:true,childList:true,attributes:true,attributeFilter:['class','aria-expanded']});
  if(kok)new MutationObserver(()=>{ekDeneme=0;birlestirSirala()}).observe(kok.parentElement,{childList:true,subtree:true});
  new MutationObserver(birlestirSirala).observe(doc.documentElement,{attributes:true,attributeFilter:['data-theme','data-tema','data-kapak-ton','data-ana-sahne','data-kapakli','data-hava']});
  birlestirSirala();
}
function init(){
  build();wire();watchHome();birlesmeyiIzle();
  if(isWeb()){queueRender();renderWeather()}
}
global.KorukWebShell={init,renderMenu:queueRender,renderWeather};
if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',()=>setTimeout(init,0),{once:true});else setTimeout(init,0);
})(window);
