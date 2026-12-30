/* Koruk Asistan — Ana sayfa: canlı Dijital Pano
 * Kartlar (zil sayacı + hava, kayan haberler, yemek, nöbetçiler, şu an kim nerede, gelmeyen öğretmenler, duyuru…) rol başına
 * AppConfig.dashboardCards(rol) listesine göre dizilir; rol unvana göre AppNav.role() ile gelir (idareci / öğretmen).
 * Kalıcı veri kaynağı AppStore/DeviceData; Firestore yalnız SyncEngine arka planıdır.
 * Hatırlatma motoru (aşağıda) tek kaynaktır; eğitim-öğretim yılı sınırı KorukTeacherReminderAcademicYear'dan uygulanır.
 */
(function(){
'use strict';if(window.DashboardModule)return;
let mounted=false,mountPromise=null,unsubs=[],reminderShown=false,trialTimer=null,calendarSelectedDay='',backTopHandler=null,renderFrame=0,renderTimer=0,scrollIdleTimer=null,scrolling=false,pendingRender=false,lastLiveRenderKey='',panoTab='';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const arr=t=>{const v=window.AppStore?.data?.(t);return Array.isArray(v)?v:[]};
const opt=(card,key)=>window.AppConfig?.option?.(card,key);
function isoToday(){const d=new Date(),p=n=>String(n).padStart(2,'0');return`${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}`}
function date(v){if(!v)return'—';try{if(typeof v.toDate==='function')return v.toDate().toLocaleDateString('tr-TR');const d=new Date(String(v).length===10?v+'T00:00:00':v);return Number.isNaN(d.getTime())?String(v):d.toLocaleDateString('tr-TR')}catch(_){return String(v)}}
function user(){return window.AppStore?.get?.('session.user')||window.AKTIF_KULLANICI||{}}
function isAdmin(){return user().admin===true}
function displayName(){const u=user(),tid=u.bagliOgretmenId||u.ogretmenId||'',t=tid?arr('ogretmenler').find(x=>x.id===tid):null;return String(t?.adSoyad||[t?.ad,t?.soyad].filter(Boolean).join(' ')||u.adSoyad||[u.ad,u.soyad].filter(Boolean).join(' ')||u.displayName||u.kullaniciAdi||'Kullanıcı').trim()}
function firstName(){return displayName().split(/\s+/)[0]||'Kullanıcı'}
function teacherId(){const u=user();return u.bagliOgretmenId||u.ogretmenId||''}
function greeting(){const h=new Date().getHours();return h<6?'İyi geceler':h<12?'Günaydın':h<18?'İyi günler':'İyi akşamlar'}
/* Karşılama simgesi günün saatine göre değişir */
function vakitSimgesi(){const h=new Date().getHours();return h>=6&&h<18?'gunes':'ay'}
/* Karşılama adı: öğretmen kaydındaki cinsiyete göre "Sedat Bey" / "Ebru Hanım". Cinsiyet kayıtlı değilse tahmin edilmez, ad soyad yazılır. */
function hitap(){
  const u=user(),l=arr('ogretmenler'),tam=displayName(),es=x=>String(x||'').toLocaleLowerCase('tr').replace(/\s+/g,' ').trim(),adi=x=>x.adSoyad||[x.ad,x.soyad].filter(Boolean).join(' ');
  const t=l.find(x=>x.id===(u.bagliOgretmenId||u.ogretmenId))||l.find(x=>es(adi(x))===es(tam)),g=genderOf(t||{})||genderOf(u);
  if(!g)return tam;
  const p=tam.split(/\s+/),ad=(t?.soyad&&t?.ad?t.ad:p.length>1?p.slice(0,-1).join(' '):tam).toLocaleLowerCase('tr').replace(/(^|[\s-])(\S)/g,(_,a,b)=>a+b.toLocaleUpperCase('tr'));
  return `${ad} ${g==='k'?'Hanım':'Bey'}`;
}
function upcoming(list,field,days=14){const now=new Date(isoToday()+'T00:00:00'),max=new Date(now.getTime()+days*86400000);return list.filter(x=>{if(!x?.[field])return false;const d=new Date(String(x[field]).slice(0,10)+'T00:00:00');return !Number.isNaN(d.getTime())&&d>=now&&d<=max}).sort((a,b)=>String(a[field]).localeCompare(String(b[field])))}
function eventSortKey(dateValue,timeValue=''){const d=String(dateValue||'').slice(0,10),t=String(timeValue||'23:59').slice(0,5)||'23:59';return`${d} ${t}`}
function meetingScope(x){if(x?.tur!=='zumre')return'';if(x?.kademe==='ilkokul'){const levels=(x.zumreSeviyeleri||[]).map(Number).filter(Boolean).sort((a,b)=>a-b);return levels.map(n=>`${n}. Sınıf`).join(', ')}return String(x?.dersAdi||x?.bransAdi||'').trim()}
function meetingTitle(x){const type=x?.tur==='sok'?'ŞÖK':x?.tur==='zumre'?'Zümre':'Toplantı',scope=meetingScope(x),topic=String(x?.konu||'').trim();return scope?`${type}: ${scope}`:topic?`${type}: ${topic}`:type}
function meetingUpcomingRows(days=14){return upcoming(arr('toplantiCizelgesi'),'tarih',days).map(x=>({icon:'👥',title:meetingTitle(x),when:`${date(x.tarih)}${x.saat?` · ${x.saat}`:''}`,kind:'Toplantı',dateKey:String(x.tarih||'').slice(0,10),timeKey:String(x.saat||''),sortKey:eventSortKey(x.tarih,x.saat),route:'management',page:'meeting-schedule',routeTitle:'Toplantı Çizelgesi'}))}
function isManagerView(){return(window.AppNav?.role?.()||(isManagerView()?'idareci':'ogretmen'))==='idareci'}
const roleKey=()=>isManagerView()?'idareci':'ogretmen';
function cards(){return(window.AppConfig?.dashboardCards?.(roleKey())||[]).filter(x=>x.visible!==false).sort((a,b)=>Number(a.order||0)-Number(b.order||0))}
const DAY_NAMES=['Pazar','Pazartesi','Salı','Çarşamba','Perşembe','Cuma','Cumartesi'];
function dayName(d=new Date()){return DAY_NAMES[d.getDay()]}
function normalizeDay(v){return String(v||'').toLocaleLowerCase('tr').replace(/ı/g,'i').replace(/ş/g,'s').replace(/ğ/g,'g').replace(/ü/g,'u').replace(/ö/g,'o').replace(/ç/g,'c')}
function sameDay(a,b){return normalizeDay(a)===normalizeDay(b)}
function sortHour(a,b){return String(a?.saat??a?.dersSaati??'').localeCompare(String(b?.saat??b?.dersSaati??''),'tr',{numeric:true})}
function lessonLabel(x){return x.ders||x.dersAdi||x.brans||'Ders'}
function classLabel(x){return x.sinif||x.sinifAdi||x.sube||'Sınıf'}
function teacherLabel(x){if(x.ogretmenAdSoyad||x.ogretmenAdi)return x.ogretmenAdSoyad||x.ogretmenAdi;const t=arr('ogretmenler').find(o=>o.id===x.ogretmenId);return t?.adSoyad||[t?.ad,t?.soyad].filter(Boolean).join(' ')||'Öğretmen'}
function todayLessons({mine=false}={}){const tid=teacherId(),name=dayName();if(mine&&!tid)return[];return arr('dersProgrami').filter(x=>sameDay(x.gun,name)&&(!mine||x.ogretmenId===tid)).sort(sortHour)}
function isDone(x){return x?.tamamlandi===true||['Tamamlandı','Tamamlandi','tamamlandi'].includes(x?.durum)}
function sectionArt(id,icon){
 const m={
  'food-menu':'🍴',
  'announcements':'📢',
  'news':'📰',
  'upcoming':'📋',
  'lessons':'📚',
  'calendar':'📅',
  'week-duty':'🗓️',
  'notes':'📝',
  'social':'🌐',
  'duty':'🛡️',
  'today-duty':'🛡️',
  'absences':'👤',
  'exams':'📝',
  'polls':'📊',
  'trial-counter':'⏱️',
  'quick':'⚡',
  'moduller':'🧩',
  'stats':'🏫',
  'where-now':'📍',
  'special-days':'📅',
  'exam-countdown':'⏳',
  'sozler':'📖',
  'onur-panosu':'🏆'
 };
 return '<span class="kh-section-emoji" aria-hidden="true">'+(m[id]||icon||'📌')+'</span>';
}
function section(title,icon,id,body,extra=''){return `<section class="ka-home-section ${extra}" data-home-section="${id}"><div class="ka-home-section__head"><div><span class="ka-home-section__icon">${sectionArt(id,icon)}</span><h3>${esc(title)}</h3></div></div><div class="ka-home-section__body">${body}</div></section>`}
function liveClock(sec){const s=Math.max(0,Math.floor(Number(sec)||0));return `${String(Math.floor(s/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`}
function hmSec(sec){if(!Number.isFinite(Number(sec)))return'—';sec=((Math.round(Number(sec))%86400)+86400)%86400;return`${String(Math.floor(sec/3600)).padStart(2,'0')}:${String(Math.floor((sec%3600)/60)).padStart(2,'0')}`}
function bellSvg(type='bell'){const paths={bell:'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>',book:'<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V4H6.5A2.5 2.5 0 0 0 4 6.5v13Z"/><path d="M8 7h8M8 11h6"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',check:'<path d="m5 12 4 4L19 6"/>',coffee:'<path d="M4 8h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V8Z"/><path d="M16 10h2a2 2 0 0 1 0 4h-2M6 3v2M10 3v2M14 3v2"/>',utensils:'<path d="M7 3v6M4 3v4a3 3 0 0 0 6 0V3M7 10v11"/><path d="M16 3v18M16 3c3 1 4 4 4 7h-4"/>',home:'<path d="m3 11 9-8 9 8"/><path d="M5 10v10h14V10M9 20v-6h6v6"/>',sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.42 1.42M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.42-1.42M17.66 6.34l1.41-1.41"/>'};return`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[type]||paths.bell}</svg>`}
function bellSegmentMeta(seg){const lesson=seg?.type==='lesson',lunch=seg?.type==='lunch';return{label:lesson?`${seg.period}. Ders`:lunch?'Öğle Arası':'Teneffüs',icon:lesson?'book':lunch?'utensils':'coffee'}}
function bellNextSegment(live){const segs=Array.isArray(live?.segments)?live.segments:[],end=Number(live?.end);if(!segs.length)return null;if(!Number.isFinite(end))return segs.find(x=>x?.type==='lesson')||segs[0]||null;return segs.find(x=>Number(x?.start)>=end&&Number(x?.end)>end)||null}
function weekendNextLabel(live){const first=(live?.segments||[]).find(x=>x?.type==='lesson'),next=window.SchoolLiveStatus?.sonrakiOkulGunu?.()||new Date(),gun=(next-new Date())/864e5>6?next.toLocaleDateString('tr-TR',{day:'numeric',month:'long',weekday:'short'}):dayName(next);return first?`${gun} · ${hmSec(first.start)}`:gun}
function holidayBellSvg(){return'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21V9"/><path d="M12 10c-2.7-3.6-6.3-3.6-9-1 3.2-.3 5.6.7 7.2 3"/><path d="M12 10c2.7-3.6 6.3-3.6 9-1-3.2-.3-5.6.7-7.2 3"/><path d="M12 9c-.5-3-2.1-5-4.8-6 3.2-.2 5.3 1.3 6.1 4.2"/><path d="M12 9c.5-3 2.1-5 4.8-6-3.2-.2-5.3 1.3-6.1 4.2"/><path d="M5 21h14"/></svg>'}
function specialBell(type,title,sub,badge,icon){return{className:`kh-live-card kh-bell-modern kh-bell-${type}`,progress:'',html:`<div class="kh-bell-special"><div class="kh-bell-special-icon kh-icon-${esc(icon)}">${bellSvg(icon)}</div><div class="kh-bell-special-copy"><strong>${esc(title)}</strong><span>${esc(sub)}</span><em>${esc(badge)}</em></div></div>`}}
function weekendBell(live){const next=weekendNextLabel(live);return{className:'kh-live-card kh-bell-modern kh-bell-weekend-v2',progress:'',html:`<div class="kh-bell-rest-v2"><div class="kh-bell-rest-icon">${bellSvg('home')}</div><div class="kh-bell-rest-copy"><small>${live?.resmi?'TATİL':'HAFTA SONU'}</small><strong>${live?.resmi?esc(live.resmi):'Bugün ders yok'}</strong><span>${live?.resmi?'Bugün ders yok. İyi tatiller.':'İyi dinlenmeler. Hafta sonunun tadını çıkarın.'}</span></div><div class="kh-bell-rest-next"><span>${bellSvg('clock')}<small>SIRADAKİ DERS</small></span><b>${esc(next)}</b></div></div>`}}
function holidayBell(live){const days=Number.isFinite(Number(live?.remainingDays))?Number(live.remainingDays):null,pct=Math.round(Math.max(0,Math.min(1,Number(live?.holidayProgress)||0))*100),opening=live?.openingLabel||'',message=String(live?.message||'İyi tatiller! Okul açılışında görüşmek üzere.').trim(),countdown=days==null?(live?.countdownLabel||'Tatil devam ediyor'):days===1?'Okulun açılmasına 1 gün kaldı':`Okulun açılmasına ${days} gün kaldı`;return{className:'kh-live-card kh-bell-modern kh-bell-holiday-v2',progress:`${pct}%`,html:`<div class="kh-bell-holiday-v2"><div class="kh-bell-holiday-icon">${holidayBellSvg()}</div><div class="kh-bell-holiday-copy"><small>TATİL MODU</small><strong>Tatilin tadını çıkarın</strong><span>${esc(countdown)}</span></div><div class="kh-bell-holiday-countdown"><b>${days==null?'—':esc(days)}</b><span>GÜN</span></div><div class="kh-bell-holiday-message">${holidayBellSvg()}<span>${esc(message)}</span></div><div class="kh-bell-holiday-opening"><small>OKULUN AÇILIŞI</small><b>${esc(opening||'Açılış tarihi ayarlardan belirlenebilir')}</b></div></div>`}}
function bellTimeline(live){const isLesson=live?.mode==='lesson',isLunch=live?.mode==='lunch',isBreak=live?.mode==='break'||isLunch,title=isLesson?`${live.period}. Ders`:isLunch?'Öğle Arası':isBreak?'Teneffüs':`${live.nextPeriod||1}. Derse`,status=isLesson?'CANLI DERS':isLunch?'ÖĞLE ARASI':isBreak?'TENEFFÜS':'DERSE HAZIRLIK',orb=isLesson?'book':isLunch?'utensils':isBreak?'coffee':'bell',next=bellNextSegment(live),nextMeta=next?bellSegmentMeta(next):{label:'Gün sonu',icon:'check'},pct=Math.round(Math.max(0,Math.min(1,Number(live?.progress)||0))*100),remaining=live?.remaining==null?'—':liveClock(live.remaining),start=hmSec(live?.start),end=hmSec(live?.end);return{className:`kh-live-card kh-bell-modern kh-bell-timeline-card ${isBreak?'kh-bell-break':''}`,progress:`${pct}%`,html:`<div class="kh-bell-timeline-v2"><div class="kh-bell-timeline-head"><span class="kh-bell-timeline-current-icon">${bellSvg(orb)}</span><span class="kh-bell-timeline-copy"><small>${esc(status)}</small><strong>${esc(title)}</strong><span>${esc(start)}–${esc(end)}</span></span><span class="kh-bell-timeline-chip">${isLesson?'CANLI':isBreak?'AKTİF':'YAKLAŞIYOR'}</span></div><div class="kh-bell-timeline" role="group" aria-label="Canlı ders zaman çizgisi"><span class="kh-bell-step is-start"><i>${bellSvg('clock')}</i><small>Başlangıç</small><b>${esc(start)}</b></span><span class="kh-bell-step is-countdown"><span class="kh-bell-countdown-ring"><b>${esc(remaining)}</b><small>KALAN SÜRE</small></span></span><span class="kh-bell-step is-end"><i>${bellSvg('check')}</i><small>Bitiş</small><b>${esc(end)}</b></span><span class="kh-bell-step is-next"><i>${bellSvg(nextMeta.icon)}</i><small>Sıradaki</small><b>${esc(nextMeta.label)}</b>${next?`<span>${esc(hmSec(next.start))}</span>`:''}</span></div><div class="kh-bell-progress-v2" role="progressbar" aria-label="Aktif zaman dilimi ilerlemesi" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><span>İlerleme</span><i><b></b></i><strong>%${pct}</strong></div></div>`}}
function bellModel(live=window.SchoolLiveStatus?.status?.()||{}){if(live.mode==='holiday')return holidayBell(live);if(live.mode==='weekend')return weekendBell(live);if(live.mode==='empty')return specialBell('idle','Zil sayacı','Ders saatleri yükleniyor','HAZIRLANIYOR','clock');if(live.mode==='after')return specialBell('idle','Dersler tamamlandı','Bugünkü ders programı sona erdi','GÜN TAMAMLANDI','check');if(live.mode==='idle'){const first=(live.segments||[]).find(x=>x.type==='lesson');return specialBell('idle','Ders saatleri',first?`İlk ders ${hmSec(first.start)}’da başlayacak.`:'Program bekleniyor','PROGRAM HAZIR','clock')}return bellTimeline(live)}
function weatherCardModel(){const m=window.SchoolLiveStatus?.weatherCard?.();return m||{cls:'',html:'<span class="kh-live-main"><b>—</b><small>Hava durumu</small></span>',sig:'none',label:'Hava durumu'}}
let sahneAn=0;
function refreshWeatherScene(){if(Date.now()-sahneAn<5000)return;sahneAn=Date.now();const el=document.querySelector('.ka-home .kh-sahne'),h=window.SchoolLiveStatus?.weatherScene?.();if(!el||!h)return;const d=document.createElement('div');d.innerHTML=h;if(d.firstElementChild.className!==el.className)el.replaceWith(d.firstElementChild)}
function refreshWeatherCard(){sahneAn=0;refreshWeatherScene();const card=document.getElementById('khWeather');if(!card)return;const m=weatherCardModel();if(card.__wxSig===m.sig&&card.querySelector('.ka-wx-body'))return;card.__wxSig=m.sig;const cls=`kh-live-card kh-weather-card ${m.cls}`;if(card.className!==cls)card.className=cls;window.DomPatch.apply(card,m.html);card.setAttribute('aria-label',m.label)}
function clockText(){return new Intl.DateTimeFormat('tr-TR',{hour:'2-digit',minute:'2-digit'}).format(new Date())}
function refreshHeroLive(live=window.SchoolLiveStatus?.status?.()||{}){
  refreshWeatherScene();
  const card=document.getElementById('khBell')||document.querySelector('[data-dash-live-status]');
  if(card){
    /* Zil kartı her saniye güncellenir; yalnız değişen metin (kalan süre) yazılır, simge animasyonları yeniden başlamaz. */
    const model=bellModel(live);
    if(card.className!==model.className)card.className=model.className;
    window.DomPatch.apply(card,model.html);
    if(model.progress){if(card.style.getPropertyValue('--kb-progress')!==model.progress)card.style.setProperty('--kb-progress',model.progress)}
    else if(card.style.getPropertyValue('--kb-progress'))card.style.removeProperty('--kb-progress');
  }
  document.querySelectorAll('[data-dash-clock]').forEach(el=>{const v=clockText();if(el.textContent!==v)el.textContent=v});
  refreshWeatherCard();
}
function hero(){const live=window.SchoolLiveStatus?.status?.()||{},w=weatherCardModel(),bell=bellModel(live),showBell=opt('welcome','zil')!==false,showWeather=opt('welcome','hava')!==false,liveStack=showBell||showWeather?`<div class="kh-live-stack">${showBell?`<button type="button" class="${bell.className}" id="khBell" data-dash-route="settings" data-dash-page="lesson-hours" data-dash-title="Ders Saatleri" data-dash-live-status${bell.progress?` style="--kb-progress:${bell.progress}"`:''}>${bell.html}</button>`:''}${showWeather?`<button type="button" class="kh-live-card kh-weather-card ${w.cls}" id="khWeather" data-dash-weather aria-label="${esc(w.label)}">${w.html}</button>`:''}</div>`:'';return `<header class="kh-hero" data-dashboard-card="welcome">${window.SchoolLiveStatus?.weatherScene?.()||''}<div class="kh-brand">KORUK ASİSTAN</div><div class="kh-greeting">${esc(greeting())} ${esc(hitap())} <img class="kh-vakit" src="assets/tema/hava/${vakitSimgesi()}.webp" alt="" width="64" height="64"></div><div class="kh-clock" data-dash-clock aria-label="Saat">${esc(clockText())}</div><div class="kh-date">${esc(new Intl.DateTimeFormat('tr-TR',{weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(new Date()))}</div>${liveStack}</header>`}
function announcementDateTime(v){if(!v)return'';try{const d=new Date(v);if(Number.isNaN(d.getTime()))return date(v);return d.toLocaleString('tr-TR',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}catch(_){return date(v)}}
function announcementSection(){const d=arr('duyurular').filter(x=>x&&!x.arsivlendi&&x.aktif!==false&&!x.pasif).sort((a,b)=>String(b.tarih||b.eklenmeTarihi||'').localeCompare(String(a.tarih||a.eklenmeTarihi||'')))[0];if(!d)return'';const ok=!!d?.okuyanlar?.[user().uid||''],readerRows=Object.values(d.okuyanlar||{}).filter(Boolean).sort((a,b)=>String(b?.tarih||'').localeCompare(String(a?.tarih||''))),readers=readerRows.length,readerDetails=isAdmin()&&readerRows.length?`<details class="kh-home-readers"><summary>Okuyanları göster</summary>${readerRows.map(r=>`<div><strong>${esc(r?.ad||'Kullanıcı')}</strong><small>${esc(announcementDateTime(r?.tarih||''))}</small></div>`).join('')}</details>`:'',raw=String(d.icerik||d.aciklama||'').replace(/<[^>]*>/g,'').trim(),short=raw.length>180?raw.slice(0,180).trim()+'…':raw;return `<div class="kh-dynamic" data-home-section="announcements"><article class="kh-announcement ${ok?'is-read':'is-unread'}" data-duyuru-id="${esc(d.id||'')}"><div class="kh-announcement-accent"></div><div class="kh-announcement-head"><div class="kh-announcement-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="m3 11 18-5v12L3 14v-3Z"/><path d="M11.6 16.5 13 21H7l-1.2-6"/></svg></div><div class="kh-announcement-title-wrap"><div class="kh-announcement-kicker">DUYURU</div><h3>${esc(d.baslik||d.ad||'Duyuru')}</h3><div class="kh-announcement-meta">${esc(d.olusturanAdi||'Yönetim')}${d.tarih?' · '+esc(announcementDateTime(d.tarih)):''}</div></div><span class="kh-announcement-status ${ok?'read':'new'}">${ok?'✓ OKUNDU':'YENİ'}</span></div>${window.DashboardAnnouncementMedia?.renderGallery?.(d)||''}${short?`<button type="button" class="kh-announcement-body" data-dash-route="communication" data-dash-page="announcements" data-dash-title="Duyurular">${esc(short)}</button>`:''}<div class="kh-announcement-footer"><label class="kh-read-check ${ok?'checked':''}"><input type="checkbox" data-dash-announcement-read="${esc(d.id||'')}" ${ok?'checked disabled':''}><span class="kh-read-box" aria-hidden="true">✓</span><span>${ok?'Okundu olarak işaretlendi':'Okudum'}</span></label>${isAdmin()?`<button type="button" class="kh-read-count" data-dash-route="communication" data-dash-page="announcements" data-dash-title="Duyurular"><span>👁</span><b>${readers}</b> kişi okudu <span class="arrow">›</span></button>`:`<span class="kh-read-count is-static"><span>👁</span><b>${readers}</b> kişi okudu</span>`}</div>${readerDetails}</article></div>`}
/* Yemeğin adına göre tabak görseli (assets/tema/yemek). Sıra önemli: "Tavuklu Makarna" makarna, "Etli Nohut" bakliyattır. */
const YEMEK_TURU=[['ayran',/ayran/],['yogurt',/yogurt|cacik|haydari/],['tursu',/tursu/],['salata',/salata|sogus/],['ekmek',/ekmek|pide$|lavas/],['corba',/corba|\bc\.?$/],['borek',/borek|pogaca|pizza|gozleme|simit/],['kek',/\bkek\b|kurabiye|pasta|browni/],['tatli',/tatli|helva|sekerpare|baklava|kemalpasa|sutlac|puding|muhallebi|revani|komposto|hosaf|lokma|recel/],['meyve',/meyve|mandalina|elma|portakal|muz|uzum|karpuz|kavun|armut|cilek/],['makarna',/makarna|eriste|manti|spagetti/],['bulgur',/bulgur/],['pilav',/pilav/],['kofte',/kofte|hamburger/],['bakliyat',/kuru fasulye|nohut|barbunya|mercimek|borulce/],['tavuk',/tavuk|pilic|hindi|balik/],['sebze',/taze fasulye|bezelye|musakka|turlu|kabak|ispanak|pirasa|karnabahar|dolma|sarma|sebze|imam|mucver/],['etli',/etli|kiymali|\bet\b|kebab|kebap|guvec|sote|kavurma|yahni/]];
function yemekGorseli(ad){const n=normalizeDay(ad).trim();return `assets/tema/yemek/${(YEMEK_TURU.find(([,r])=>r.test(n))||['sebze'])[0]}.webp`}
function foodMenuSection(){
 const key=foodMenuTodayKey(),live=window.SchoolLiveStatus?.status?.()||{},items=foodMenuTodayItems(foodMenuTodayRow(key));
 const tarih=new Date(key+'T00:00:00').toLocaleDateString('tr-TR',{weekday:'long',day:'numeric',month:'long'});
 const kutu=(ic,git='')=>`<section class="kh-section kh-food-section" data-home-section="food-menu"><div class="kh-section-head"><div class="kh-section-title"><span class="kh-section-art" aria-hidden="true">${sectionArt('food-menu','')}</span><span>Günün Yemek Menüsü<small class="kh-alt-baslik">${esc(tarih)}</small></span></div>${git?`<button type="button" class="kh-more" ${git}>Tümü ›</button>`:''}</div>${ic}</section>`;
 const durum=(resim,baslik,alt)=>kutu(`<div class="kh-yemek-durum"><img src="assets/tema/simge/${resim}.webp?v=2" alt="" width="64" height="64"><div><b>${esc(baslik)}</b><small>${esc(alt)}</small></div></div>`);
 if(live.mode==='holiday')return durum('1f3d6','Bugün tatil',String(live.message||'Bugün okul tatil.').trim());
 if(live.mode==='weekend')return durum('1f3e0',live.resmi||'Hafta sonu','Bugün yemek servisi bulunmuyor.');
 if(!items.length)return'';
 const git='data-dash-route="food" data-dash-page="daily" data-dash-title="Günlük Menü"';
 return kutu(`<button type="button" class="kh-yemek" ${git} aria-label="${esc('Bugünün menüsü: '+items.join(', '))}">${items.map(v=>`<span class="kh-yemek__tabak"><img src="${yemekGorseli(v)}" alt="" width="96" height="96" loading="lazy"><b>${esc(v)}</b></span>`).join('')}</button>`,git);
}
function foodMenuTodayKey(){
 const d=new Date(),p=n=>String(n).padStart(2,'0');
 return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate());
}
function foodMenuTodayRow(key){
 const rows=arr('yemekMenuleri'),month=String(key).slice(0,7),day=String(Number(String(key).slice(8,10)));
 const record=rows.find(x=>String(x?.id||'')===month),menu=record?.menu||{};
 /* Ayın menüsü hiç girilmemişse resmî ortak liste gösterilir (yemek sayfası açılmadan ya da yetkisiz kullanıcıda da kart dolu olsun); kayıt varsa her zaman kayıt geçerlidir. */
 if(!Object.values(menu).some(v=>foodMenuTodayItems(v).length)){const official=window.FoodOfficialMenus?.[month]?.[day];if(Array.isArray(official))return{items:[...official]}}
 return menu[day]||menu[Number(day)]||{};
}
function foodMenuTodayItems(row){
 const items=Array.isArray(row?.items)?row.items.map(v=>String(v??'').trim()).filter(Boolean):[];
 if(items.length)return items;
 return [row?.corba,row?.ana,row?.yardimci,row?.tatli].map(v=>String(v||'').trim()).filter(Boolean);
}
function pollSection(){const list=arr('anketler').filter(x=>x.aktif!==false&&x.arsivlendi!==true&&!x.kapali).slice(0,2);if(!list.length)return'';const chart='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3v18h18"/><path d="m7 16 4-5 4 3 5-7"/></svg>';return `<div class="kh-dynamic" data-home-section="polls">${list.map(x=>`<button type="button" class="kh-dyn-item" data-dash-route="communication" data-dash-page="polls" data-dash-title="Anketler"><span class="kh-dyn-icon">${chart}</span><span class="kh-row-main"><b>${esc(x.baslik||x.soru||'Aktif anket')}</b><small>${esc(x.aciklama||'Katılım bekleniyor')}</small></span><span class="kh-chip">ANKET</span></button>`).join('')}</div>`}
/* Haber tarihi (yayın tarihi; yoksa eklenme tarihi) — Haberler sayfasıyla aynı sıralama anahtarı. */
function newsStamp(x){const v=x?.tarih||x?.eklenmeTarihi||'';try{return typeof v.toDate==='function'?v.toDate().toISOString():String(v)}catch(_){return String(v)}}
function newsSection(){
  const items=arr('haberler').filter(x=>x&&x.aktif!==false).sort((a,b)=>newsStamp(b).localeCompare(newsStamp(a))).slice(0,10);if(!items.length)return'';
  const icon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V5H6.5A2.5 2.5 0 0 0 4 7.5v12Z"/><path d="M8 9h8M8 13h6"/></svg>';
  const text=items.map(x=>{const url=x?.url||x?.link,action=url?`data-dash-external="${esc(url)}"`:'data-dash-route="communication" data-dash-page="news" data-dash-title="Haberler"';return `<button type="button" class="kh-news-item" ${action}>${esc(x.baslik||x.ad||'Haber')}</button><span class="kh-news-dot">•</span>`}).join('');const signature=items.map(x=>[x.id||'',x.baslik||x.ad||'',x.url||x.link||''].join('~')).join('|');
  const tickerTime=Math.max(22,items.length*8),tickerDelay=-((Date.now()/1000)%tickerTime);return `<div class="kh-news" data-home-section="news" data-news-signature="${esc(signature)}" data-patch-sig="${esc(signature)}" style="--kh-ticker-time:${tickerTime}s;--kh-ticker-delay:${tickerDelay.toFixed(2)}s"><button type="button" class="kh-news-label" aria-label="Haberler" data-dash-route="communication" data-dash-page="news" data-dash-title="Haberler">${icon} HABERLER</button><div class="kh-news-viewport"><div class="kh-news-track"><div class="kh-news-loop">${text}</div><div class="kh-news-loop" aria-hidden="true">${text}</div></div></div></div>`
}
function stabilizeNewsTicker(root=document){root.querySelector?.('.kh-news')?.classList.add('is-ready')}
function trialTotalMin(d){return d?.oturumTuru==='İki Oturum'?(Number(d.sozelSuresiDk)||0)+(Number(d.araSureDk)||0)+(Number(d.sayisalSuresiDk)||0):Number(d?.sinavSuresiDk)||0}
function trialStartClock(d){return d?.oturumTuru==='İki Oturum'?(d.sozelBaslama||d.baslamaSaati||''):d?.baslamaSaati||''}
function trialStartMs(d){const clock=String(trialStartClock(d)||'').slice(0,5);if(!d?.tarih||!/^\d{1,2}:\d{2}$/.test(clock))return 0;const ms=new Date(`${d.tarih}T${clock}:00`).getTime();return Number.isNaN(ms)?0:ms}
function trialTimerState(d,nowMs=Date.now()){
const mins=trialTotalMin(d),total=Math.max(0,mins*60),manualActive=d?.sayacDurumu?.aktif===true,manualRaw=manualActive&&d?.sayacDurumu?.baslatmaTarihi?new Date(d.sayacDurumu.baslatmaTarihi).getTime():0,manualStart=Number.isFinite(manualRaw)?manualRaw:0,start=manualStart||trialStartMs(d),end=start&&total?start+total*1000:0,multiSession=d?.oturumTuru==='İki Oturum';
if(!start||total<=0)return{run:false,status:'ready',remaining:Math.max(0,total),segmentRemaining:Math.max(0,total),label:total>0?'Başlangıç bekleniyor':'Süre eksik',progress:0,segmentProgress:0,multiSession,start,end,secondsUntilStart:0};
const until=(start-nowMs)/1000;if(until>0)return{run:false,status:'scheduled',remaining:total,segmentRemaining:total,label:'Başlamayı bekliyor',progress:0,segmentProgress:0,multiSession,start,end,secondsUntilStart:until};
const elapsed=Math.max(0,(nowMs-start)/1000),remaining=Math.max(0,total-elapsed),progress=Math.max(0,Math.min(100,elapsed/total*100));
if(remaining<=0)return{run:false,status:'done',remaining:0,segmentRemaining:0,label:'Tamamlandı',progress:100,segmentProgress:100,multiSession,start,end,secondsUntilStart:0};
if(multiSession){
  const verbal=Math.max(0,(Number(d.sozelSuresiDk)||0)*60),br=Math.max(0,(Number(d.araSureDk)||0)*60),numeric=Math.max(0,total-verbal-br);
  let label='Sayısal oturum',segmentElapsed=Math.max(0,elapsed-verbal-br),segmentTotal=numeric,status='active';
  if(elapsed<verbal){label='Sözel oturum';segmentElapsed=elapsed;segmentTotal=verbal}
  else if(elapsed<verbal+br){label='Ara';segmentElapsed=Math.max(0,elapsed-verbal);segmentTotal=br;status='break'}
  const segmentRemaining=Math.max(0,segmentTotal-segmentElapsed),segmentProgress=segmentTotal?Math.max(0,Math.min(100,segmentElapsed/segmentTotal*100)):100;
  return{run:true,status,remaining,segmentRemaining,label,progress,segmentProgress,multiSession:true,start,end,secondsUntilStart:0};
}
return{run:true,status:'active',remaining,segmentRemaining:remaining,label:'Sınav sürüyor',progress,segmentProgress:progress,multiSession:false,start,end,secondsUntilStart:0};
}
function trialFmt(sec){sec=Math.max(0,Math.floor(Number(sec)||0));return`${String(Math.floor(sec/3600)).padStart(2,'0')}:${String(Math.floor((sec%3600)/60)).padStart(2,'0')}:${String(sec%60).padStart(2,'0')}`}
function trialLiveRows(){return arr('denemeSinavlari').map(exam=>({exam,state:trialTimerState(exam)})).filter(x=>x.state.run&&x.state.remaining>0).sort((a,b)=>a.state.end-b.state.end)}
function trialClock(ms){return new Date(ms).toLocaleTimeString('tr-TR',{hour:'2-digit',minute:'2-digit'})}
function trialRingLabel(st){if(!st.multiSession)return'kaldı';return`${st.label.split(' ')[0].toLocaleLowerCase('tr-TR')} kaldı`}
function trialSegments(x,st){const total=(st.end-st.start)/1000;if(!st.multiSession||total<=0)return[{from:0,to:100,kind:'tek'}];const v=Math.max(0,(Number(x.sozelSuresiDk)||0)*60)/total*100,a=v+Math.max(0,(Number(x.araSureDk)||0)*60)/total*100;return[{from:0,to:v,kind:'sozel'},{from:v,to:a,kind:'ara'},{from:a,to:100,kind:'sayisal'}].filter(g=>g.to>g.from)}
function trialSegmentFill(progress,from,to){return Math.max(0,Math.min(100,(progress-from)/(to-from)*100))}
/* Tek deneme kartı: halka çok oturumlu sınavda geçerli oturumu, tek oturumluda tüm sınavı sayar. */
function trialCard(x,st,index){
 const classes=x.sinflar||x.siniflar||'—',multi=st.multiSession,name=esc(x.ad||x.baslik||'Deneme sınavı'),left=(100-(multi?st.segmentProgress:st.progress)).toFixed(1);
 const verbalEnd=st.start+(Number(x.sozelSuresiDk)||0)*60000,numericStart=verbalEnd+(Number(x.araSureDk)||0)*60000;
 const info=multi?[['Sözel bitiş',trialClock(verbalEnd)],['Sayısal başlama',trialClock(numericStart)],['Bitiş',trialClock(st.end)]]:[['Başlama',trialClock(st.start)],['Bitiş',trialClock(st.end)],['Süre',`${Math.round((st.end-st.start)/60000)} dk`]];
 return`<button type="button" class="kh-trial-live__card${multi?' is-multi':''}" data-tone="${index%2}" data-dash-route="academic" data-dash-page="trial" data-dash-title="Deneme Sınavları" data-dash-trial-open="${esc(x.id)}"><span class="kh-trial-live__head"><span class="kh-trial-live__name"><b>${name}</b><small>${esc(classes)}</small></span><span class="kh-trial-live__state" data-dash-trial-label="${esc(x.id)}">${esc(st.label)}</span></span><span class="kh-trial-live__main"><span class="kh-trial-live__ring"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="52"/><circle class="is-left" cx="60" cy="60" r="52" pathLength="100" stroke-dasharray="${left} 100" transform="rotate(-90 60 60)" ${multi?'data-dash-trial-session-progress':'data-dash-trial-progress'}="${esc(x.id)}"/></svg><span class="kh-trial-live__time">${multi?`<strong data-dash-trial-session-timer="${esc(x.id)}">${esc(trialFmt(st.segmentRemaining))}</strong>`:`<strong data-dash-trial-timer="${esc(x.id)}">${esc(trialFmt(st.remaining))}</strong>`}<small data-dash-trial-ring-label="${esc(x.id)}">${esc(trialRingLabel(st))}</small></span></span><span class="kh-trial-live__timers">${info.map(([k,v])=>`<span><small>${k}</small><b>${esc(v)}</b></span>`).join('')}</span></span><span class="kh-trial-live__bar" role="img" aria-label="Sınav ilerlemesi">${trialSegments(x,st).map(g=>`<span class="is-${g.kind}" style="flex:${(g.to-g.from).toFixed(2)}"><i data-dash-trial-seg="${esc(x.id)}" data-from="${g.from}" data-to="${g.to}" style="width:${trialSegmentFill(st.progress,g.from,g.to).toFixed(1)}%"></i></span>`).join('')}</span>${multi?`<span class="kh-trial-live__total"><span>Tüm sınav</span><b data-dash-trial-timer="${esc(x.id)}">${esc(trialFmt(st.remaining))}</b></span>`:''}</button>`;
}
function trialFrame(list,title,variant){return `<section class="kh-trial-live${variant?' is-'+variant:''}" data-home-section="trial-counter"><span class="kh-trial-live__badge"><i></i> ${title}</span><div class="kh-trial-live__grid" data-count="${list.length}">${list.map(({exam,state},i)=>trialCard(exam,state,i)).join('')}</div></section>`}
function trialCounterMulti(list){return trialFrame(list,'AKTİF DENEME SINAVLARI')}
function trialCounterSection(){const list=trialLiveRows();if(list.length>1)return trialCounterMulti(list);if(!list.length)return'';return trialFrame(list,'AKTİF DENEME SINAVI')}
/* Pano ve tam ekran sunumu aynı kartı büyük ölçüde kullanır. */
function trialBoardHtml(variant){const list=trialLiveRows();return list.length?trialFrame(list,list.length>1?'AKTİF DENEME SINAVLARI':'AKTİF DENEME SINAVI',variant):''}
function trialBoardKey(){return trialLiveRows().map(x=>String(x.exam.id)).join(',')}
function refreshTrialTimers(root=document){
 const live=trialLiveRows(),nodes=[...root.querySelectorAll?.('[data-dash-trial-timer]')||[]],wanted=live.map(x=>String(x.exam.id)).join('|'),shown=[...new Set(nodes.map(x=>String(x.dataset.dashTrialTimer||'')))].join('|');
 if(wanted!==shown){if(mounted)queueRender();return}
 const each=(attr,key,fn)=>root.querySelectorAll?.(`[${attr}]`).forEach(el=>{const item=live.find(x=>String(x.exam.id)===String(el.dataset[key]));if(item)fn(el,item.state)});
 each('data-dash-trial-timer','dashTrialTimer',(el,st)=>{el.textContent=trialFmt(st.remaining)});
 each('data-dash-trial-session-timer','dashTrialSessionTimer',(el,st)=>{el.textContent=trialFmt(st.segmentRemaining)});
 each('data-dash-trial-label','dashTrialLabel',(el,st)=>{el.textContent=st.label});
 each('data-dash-trial-ring-label','dashTrialRingLabel',(el,st)=>{el.textContent=trialRingLabel(st)});
 each('data-dash-trial-progress','dashTrialProgress',(el,st)=>{el.setAttribute('stroke-dasharray',`${(100-st.progress).toFixed(1)} 100`)});
 each('data-dash-trial-session-progress','dashTrialSessionProgress',(el,st)=>{el.setAttribute('stroke-dasharray',`${(100-st.segmentProgress).toFixed(1)} 100`)});
 each('data-dash-trial-seg','dashTrialSeg',(el,st)=>{el.style.width=`${trialSegmentFill(st.progress,Number(el.dataset.from),Number(el.dataset.to)).toFixed(1)}%`});
}

function schoolClassLevel(row){const raw=String(row?.seviye||row?.ad||'').match(/\d+/)?.[0]||'';return Number(raw)||0}
function schoolStageForStudent(student,classMap){const cls=classMap.get(student?.sinifId),level=schoolClassLevel(cls);return level>=1&&level<=4?'primary':level>=5&&level<=8?'secondary':'other'}
function schoolGender(v){const n=normalizeDay(v);if(['k','kadin','bayan','female','kiz'].includes(n)||n.includes('kadin')||n.includes('kiz'))return'k';if(['e','erkek','bay','male'].includes(n)||n.includes('erkek'))return'e';return''}
function genderOf(x){return schoolGender(x?.cinsiyet??x?.cinsiyeti??x?.cins??x?.gender??'')}
/* Okul Özeti kartı: resim, sayı, ad ve altta kırılım kutuları; hepsi ortalı. parts: [etiket, sayı, ayrıntı?] */
function summaryCard(cls,resim,label,value,parts,go){return `<button type="button" class="ka-ozet is-${cls}" data-dash-route="${go.module}" data-dash-page="${go.page}" data-dash-title="${esc(go.title)}"><img class="ka-ozet__resim" src="assets/tema/ikon/${resim}.webp?v=2" alt="" width="88" height="88"><b class="ka-ozet__sayi">${value}</b><span class="ka-ozet__ad">${esc(label)}</span><span class="ka-ozet__alt">${parts.map(([k,v,d])=>`<span><b>${v}</b>${esc(k)}${d?`<small>${esc(d)}</small>`:''}</span>`).join('')}</span></button>`}
function statsSection(){
  const teachers=arr('ogretmenler'),students=arr('veliler'),classes=arr('siniflar'),services=arr('servisler'),classMap=new Map(classes.map(x=>[x.id,x]));
  const say=(l,g)=>l.filter(x=>genderOf(x)===g).length,kademe=k=>students.filter(x=>schoolStageForStudent(x,classMap)===k),kizErkek=l=>{const k=say(l,'k'),e=say(l,'e');return k||e?`${k} kız, ${e} erkek`:''};
  const kadin=say(teachers,'k'),erkek=say(teachers,'e'),belirsiz=teachers.length-kadin-erkek,ilk=kademe('primary'),orta=kademe('secondary'),diger=kademe('other'),sinif=(a,b)=>classes.filter(x=>{const n=schoolClassLevel(x);return n>=a&&n<=b}).length,sIlk=sinif(1,4),sOrta=sinif(5,8),sDiger=classes.length-sIlk-sOrta;
  const servisli=students.filter(x=>x.servisId&&services.some(s=>s.id===x.servisId)).length;
  const ek=(l,k,v)=>v>0?[...l,[k,v]]:l;
  return section('Okul Özeti','▥','stats',`<div class="ka-school-summary-grid">${
    summaryCard('teacher','ogretmen','Öğretmen',teachers.length,ek([['Kadın',kadin],['Erkek',erkek]],'Belirsiz',belirsiz),{module:'people',page:'teachers',title:'Öğretmenler'})}${
    summaryCard('student','ogrenci','Öğrenci',students.length,ek([['İlkokul',ilk.length,kizErkek(ilk)],['Ortaokul',orta.length,kizErkek(orta)]],'Sınıfsız',diger.length),{module:'people',page:'students',title:'Öğrenciler'})}${
    summaryCard('class','sinif','Sınıf',classes.length,ek([['İlkokul',sIlk],['Ortaokul',sOrta]],'Diğer',sDiger),{module:'people',page:'classes',title:'Sınıflar'})}${
    summaryCard('service','servis','Servis',services.length,[['Servisle gelen öğrenci',servisli]],{module:'transport',page:'services',title:'Servisler'})}</div>`,'ka-school-summary-section')
}
function dashboardHoliday(){const live=window.SchoolLiveStatus?.status?.()||{};return live.mode==='holiday'?live:null}
function holidayCardBody(live){const opening=live?.openingLabel?`Okul ${live.openingLabel} tarihinde açılacak.`:'Okul açılış tarihi ayarlardan belirlenebilir.',countdown=live?.countdownLabel||'',message=live?.message||'İyi tatiller!',days=Number.isFinite(Number(live?.remainingDays))?Number(live.remainingDays):null;return `<div class="kh-holiday-status"><span class="kh-holiday-status-icon">${bellSvg('sun')}</span><div><strong>Tatil Modu</strong>${days!=null?`<b class="kh-holiday-status-days">${esc(days)} gün kaldı</b>`:countdown?`<b>${esc(countdown)}</b>`:''}<small>${esc(opening)}</small><small>${esc(message)}</small></div></div>`}
function dutyRowHtml(x,{showBook=false,showMine=false}={}){const p=dutyPlace(x)||'Nöbet yeri',mine=!!teacherId()&&x.ogretmenId===teacherId();return `<div class="kh-row${showMine&&mine?' is-me':''}"><div class="kh-row-main"><b>${esc(teacherLabel(x))}</b><small>${dutyPlaceHtml(p)}</small></div>${mine?'<span class="kh-chip green">SİZ</span>':x.defterDolduruldu?'<span class="kh-chip green">TAMAM</span>':'<span class="kh-chip">BUGÜN</span>'}</div>${showBook&&mine?`<label class="kh-duty-check"><input type="checkbox" data-dash-duty-book="${esc(x.id)}" ${x.defterDolduruldu?'checked':''}><span>Nöbet defterini doldurdum</span></label>`:''}`}
function dutySection(){const shield='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/></svg>',holiday=dashboardHoliday();if(holiday)return `<section class="kh-section" data-home-section="duty"><div class="kh-section-head"><div class="kh-section-title">${shield}<span>${isManagerView()?'Bugünün Nöbetçileri':'Bugünkü Nöbetim'}</span></div></div><div class="kh-card">${holidayCardBody(holiday)}</div></section>`;const dayOff=dutyHolidayOn(isoToday()),list=dayOff?[]:arr('nobetAtamalari').filter(x=>String(x.tarih||'').slice(0,10)===isoToday());if(isManagerView()){const rows=list.length?sortDuties(list).map(x=>dutyRowHtml(x)).join(''):`<div class="kh-empty">${dayOff?esc(dutyHolidayName(dayOff)):'Bugün için nöbet kaydı yok.'}</div>`;return `<section class="kh-section" data-home-section="duty"><div class="kh-section-head"><div class="kh-section-title">${shield}<span>Bugünün Nöbetçileri</span></div><button type="button" class="kh-more" data-dash-route="management" data-dash-page="duty" data-dash-title="Nöbet Programı">Tümü ›</button></div><div class="kh-card">${rows}</div></section>`}const tid=teacherId(),mine=list.filter(x=>tid&&x.ogretmenId===tid);if(!mine.length)return'';return `<section class="kh-section" data-home-section="duty"><div class="kh-section-head"><div class="kh-section-title">${shield}<span>Bugünkü Nöbetim</span></div><button type="button" class="kh-more" data-dash-route="management" data-dash-page="duty" data-dash-title="Nöbet Programı">Program ›</button></div><div class="kh-card">${mine.map(x=>dutyRowHtml(x,{showBook:true,showMine:true})).join('')}</div></section>`}
function leaveReminderMatches(r){
  const d=String(r?.tarih||'').slice(0,10),text=normalizeDay(`${r?.title||r?.baslik||''} ${r?.subtitle||r?.altBaslik||r?.aciklama||''}`);
  if(!d||!text)return false;
  return [...arr('ogretmenIzinleri'),...arr('personelIzinler')].some(x=>{
    const start=String(x?.baslangic||x?.baslangicTarihi||x?.tarih||'').slice(0,10),end=String(x?.bitis||x?.bitisTarihi||x?.tarih||start).slice(0,10);
    if(!start||d<start||d>end)return false;
    const name=String(x?.ogretmenAdi||x?.personelAdi||(x?.ogretmenId?teacherLabel({ogretmenId:x.ogretmenId}):'')).trim();
    const type=String(x?.tur||x?.izinTuru||x?.raporTuru||'').trim();
    if(!name||!text.includes(normalizeDay(name)))return false;
    return !type||text.includes(normalizeDay(type))||text.includes('izin')||text.includes('rapor');
  });
}
function absencesSection(){if(!isManagerView())return'';const active=activeLeaveRows(),detail=opt('absences','detay')!=='adlar';if(!active.length)return'';const calendar='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18"/></svg>';return `<section class="kh-section" data-home-section="absences"><div class="kh-section-head"><div class="kh-section-title">${calendar}<span>Bugün Gelmeyen Öğretmenler</span></div><button type="button" class="kh-more" data-dash-route="management" data-dash-page="staff-leaves" data-dash-title="İzin İşlemleri">Tümü ›</button></div><div class="kh-card">${active.map(x=>`<div class="kh-row"><div class="kh-row-main"><b>${esc(x.ogretmenAdi||teacherLabel(x))}</b>${detail&&leaveKind(x)?`<small>${esc(leaveKind(x))}</small>`:''}</div>${detail?'<span class="kh-chip amber">İZİNLİ</span>':''}</div>`).join('')}</div></section>`}
/* Deneme sınavları burada yer almaz: kendi sayaç kartları ve Deneme Sınavları sayfası vardır. */
function upcomingRows(){const calendarRoute={route:'communication',page:'calendar',routeTitle:'Takvim'};const reminders=upcoming(arr('hatirlaticilar'),'tarih',14).filter(x=>!x.tamamlandi&&!leaveReminderMatches({title:x.baslik,subtitle:x.aciklama,tarih:x.tarih})).map(x=>({icon:'🔔',title:x.baslik||'Hatırlatıcı',when:`${date(x.tarih)}${x.saat?` · ${x.saat}`:''}`,kind:'Hatırlatıcı',sortKey:eventSortKey(x.tarih,x.saat),id:x.id,...calendarRoute}));const _tid=teacherId();const tasks=upcoming(arr('gorevler'),'sonTarih',14).filter(x=>!isDone(x)&&(!_tid||(x.sorumluOgretmenIdler||[]).includes(_tid))).map(x=>({icon:'✓',title:x.baslik||'Görev',when:date(x.sonTarih),kind:'Görev',sortKey:eventSortKey(x.sonTarih,x.saat),id:x.id,...calendarRoute}));const specialDays=upcoming(arr('belirliGunler').filter(x=>!(x.kontroller||[])[0]),'tarihBaslangic',14).map(x=>({icon:'🎉',title:x.ad||'Belirli Gün / Hafta',when:date(x.tarihBaslangic),kind:'Belirli Gün / Hafta',sortKey:eventSortKey(x.tarihBaslangic),route:'tools',page:'form-belirli',routeTitle:'Belirli Gün ve Haftalar'}));return[...reminders,...tasks,...specialDays,...meetingUpcomingRows(14)].sort((a,b)=>a.sortKey.localeCompare(b.sortKey,'tr')).slice(0,8)}
function teacherUpcomingRows(){const reminders=collectReminders(30).filter(x=>x.kaynak!=='sinav').map(x=>({...x,_time:'23:59'})),meetings=meetingUpcomingRows(30).map(x=>({kaynak:'toplanti',baslik:x.title,altBaslik:`${x.when} · Toplantı`,gunFarki:dayDiff(x.dateKey),_time:x.timeKey||'23:59',git:route('management','meeting-schedule','Toplantı Çizelgesi')}));return[...reminders,...meetings].filter(x=>x.gunFarki>=0).sort((a,b)=>a.gunFarki-b.gunFarki||String(a._time||'23:59').localeCompare(String(b._time||'23:59'))).slice(0,8)}
function upcomingSection(){if(isManagerView()){const rows=upcomingRows();if(!rows.length)return'';return `<section class="kh-section" data-home-section="upcoming"><div class="kh-section-head"><div class="kh-section-title"><span class="kh-section-art" aria-hidden="true">${sectionArt('upcoming','')}</span><span>Yaklaşan Etkinlik / Görevler</span></div><button type="button" class="kh-more" data-dash-route="communication" data-dash-page="calendar" data-dash-title="Takvim">Tümü ›</button></div><div class="kh-card">${rows.map(r=>`<button type="button" class="kh-row" data-dash-route="${esc(r.route||'communication')}" data-dash-page="${esc(r.page||'calendar')}" data-dash-title="${esc(r.routeTitle||'Takvim')}" data-dash-kayit="${esc(r.id||'')}"><div class="kh-row-main"><b>${esc(r.title)}</b><small>${esc(r.when||'')}</small></div><div class="kh-side">${esc(r.kind||'Yaklaşıyor')}</div></button>`).join('')}</div></section>`}const rows=teacherUpcomingRows();if(!rows.length)return'';return `<section class="kh-section" data-home-section="upcoming"><div class="kh-section-head"><div class="kh-section-title"><span class="kh-section-art" aria-hidden="true">${sectionArt('upcoming','')}</span><span>Yaklaşan Etkinlik / Görevler</span></div><button type="button" class="kh-more" data-dash-route="communication" data-dash-page="calendar" data-dash-title="Takvim">Tümü ›</button></div><div class="kh-card">${rows.map((r,i)=>{const s=reminderStatus(r);return `<button type="button" class="kh-row" data-dash-reminder-index="${i}"><div class="kh-row-main"><b>${esc(r.baslik)}</b><small>${esc(r.altBaslik||'')}</small></div><div class="kh-side ${s.cls==='ka-badge--danger'?'is-danger':s.cls==='ka-badge--warning'?'is-warning':''}">${esc(s.label)}</div></button>`}).join('')}</div></section>`}
/* Yıllık plan okuma kuralları (ders eşleme, hafta, sütun) YillikPlanCore'dadır; ekran ve ana sayfa aynı çekirdeği kullanır. */
function teacherPlanForLesson(lesson){
 const core=window.YillikPlanCore,level=core.sinifSayisi(classLabel(lesson)),name=core.dersAnahtari(lessonLabel(lesson));if(!level||!name)return null;
 const tid=teacherId(),selected=arr('ogretmenYillikPlanSecimleri').find(x=>x.id===tid||x.ogretmenId===tid),tracked=new Set(selected?.planIdler||[]),year=core.okulYili();
 return arr('yillikPlanTanimlari').filter(p=>Number(p.seviye)===level&&core.dersAnahtari(p.dersAdi)===name)
  .sort((a,b)=>Number((b.egitimOgretimYili||year)===year)-Number((a.egitimOgretimYili||year)===year)||Number(tracked.has(b.id))-Number(tracked.has(a.id)))[0]||null;
}
function teacherLessonOutcomes(lesson){
 const p=teacherPlanForLesson(lesson);if(!p)return{items:[],all:[]};
 const core=window.YillikPlanCore,g=core.satirGorunumu(p)[core.suAnkiHafta(p)];if(!g)return{items:[],all:[]};
 if(g.ozel)return{items:[g.ozel],all:[g.ozel]};
 const vals=g.r.degerler&&typeof g.r.degerler==='object'?g.r.degerler:g.r,kolonlar=core.sutunBilgileri(p,arr('yillikPlanBasliklari')),cikti=kolonlar.find(c=>c.key==='ogrenme_ciktilari')||kolonlar.find(c=>c.key==='kazanim'),satirlar=t=>String(t??'').split('\n').map(x=>x.trim()).filter(Boolean),all=[];
 if(cikti)all.push(...satirlar(vals[cikti.id]));
 if(!all.length){const skip=new Set(['ay','hafta','saat','degerler']);Object.entries(vals||{}).forEach(([k,v])=>{if(skip.has(k)||k.startsWith('_')||v==null)return;const text=Array.isArray(v)?v.join(' · '):String(v);if(text.trim())all.push(text.trim())})}
 return{items:all.slice(0,3),all};
}
function teacherFocusSection(){if(isManagerView())return'';const tid=teacherId(),today=tid?todayLessons({mine:true}):[],live=window.SchoolLiveStatus?.status?.();if(!tid||!today.length||['after','weekend','holiday'].includes(live?.mode))return'';let lesson=null,mode='';if(live?.mode==='lesson'){lesson=today.find(x=>Number(x.saat??x.dersSaati)===Number(live.period));if(lesson)mode='now'}if(!lesson&&live?.nextPeriod){lesson=today.find(x=>Number(x.saat??x.dersSaati)===Number(live.nextPeriod));if(lesson)mode='next'}if(!lesson)return'';const period=Number(lesson.saat??lesson.dersSaati)||'',label=mode==='now'?'● CANLI':'HAZIRLIK',book='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V5H6.5A2.5 2.5 0 0 0 4 7.5v12Z"/><path d="M8 9h8M8 13h6"/></svg>';return `<section class="kh-section" data-home-section="lesson-focus"><div class="kh-section-head"><div class="kh-section-title">${book}<span>${mode==='now'?'Şu Anki Dersim':'Sonraki Dersim'}</span></div></div><div class="kh-card"><div class="kh-focus"><div class="kh-focus-top"><span class="kh-focus-label">${label}</span><span class="kh-chip">${esc(String(period))}. Ders</span></div><h3>${esc(classLabel(lesson))} · ${esc(lessonLabel(lesson))}</h3><button type="button" class="kh-plan-button" data-dash-lesson-plan data-lesson="${esc(lessonLabel(lesson))}" data-class="${esc(classLabel(lesson))}">Yıllık Planı Aç ›</button></div></section>`}
function weekDatesLegacy(){const d=new Date(),diff=(d.getDay()+6)%7,mon=new Date(d);mon.setDate(d.getDate()-diff);mon.setHours(0,0,0,0);return Array.from({length:5},(_,i)=>{const x=new Date(mon);x.setDate(mon.getDate()+i);return x})}
function dutyPlace(x){return x?.yerAdi||arr('nobetYerleri').find(y=>y.id===x?.yerId)?.ad||''}
function isDutyChief(x){const y=normalizeDay(dutyPlace(x)),r=normalizeDay(x?.rol||x?.gorev||x?.tur||'');if(r.includes('mudur')||r.includes('idareci')||r.includes('sorumlu'))return true;return y.includes('mudur yardimci')||y.includes('mudur yrd')||y.includes('idare')||y==='mudur'||y==='mudurluk'}
function dutyPlaceKind(v){const n=normalizeDay(v);if(n.includes('bahce'))return{type:'yard',ico:'🌳'};if(n.includes('bina')||n.includes('kat')||n.includes('koridor'))return{type:'building',ico:'🏫'};if(n.includes('mudur')||n.includes('idare'))return{type:'admin',ico:'🧑‍💼'};return{type:'other',ico:'📍'}}
function dutyPlaceRank(v){return({yard:0,building:1,other:2,admin:3})[dutyPlaceKind(v).type]??4}
function sortDuties(list){return[...list].sort((a,b)=>dutyPlaceRank(dutyPlace(a))-dutyPlaceRank(dutyPlace(b))||teacherLabel(a).localeCompare(teacherLabel(b),'tr'))}
function dutyPlaceHtml(v){const p=dutyPlaceKind(v);return `<span class="kh-place ${p.type}"><span class="kh-place-ico">${p.ico}</span><b>${esc(v||'—')}</b></span>`}
function dutyHolidayOn(iso){try{const h=window.DutyHolidayModeSource?.holidayForDate?.(iso);if(h)return h}catch(_){}return arr('resmiTatiller').find(x=>String(x?.tarih||'').slice(0,10)===iso)||null}
function dutyHolidayName(h){return String(h?.ad||h?.aciklama||'').trim()||'Tatil'}
/* Haftanın nöbet programı: telefonda gün seçilir ve o günün nöbetçileri görünür (açılışta bugün; hafta sonu pazartesi). Kart genişse beş gün yan yana durur (css: .kh-hafta). */
const NOBET_YERI_RESMI={yard:'yemek/bahce.webp',building:'simge/1f3eb.webp?v=2',admin:'simge/1f4bc.webp?v=2',other:'simge/1f4cd.webp?v=2'};
let weekDutyDay='';
function weekDutySection(){
  const dates=weekDatesLegacy(),iso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`,keys=dates.map(iso),all=arr('nobetAtamalari'),today=isoToday(),tid=teacherId(),teacherMode=!isManagerView()&&!!tid,holiday=dashboardHoliday();
  const bolum=(ic,git='')=>`<section class="kh-section" data-home-section="week-duty"><div class="kh-section-head"><div class="kh-section-title"><span class="kh-section-art" aria-hidden="true">${sectionArt('week-duty','')}</span><span>Haftanın Nöbet Programı</span></div>${git}</div>${ic}</section>`;
  if(holiday)return bolum(`<div class="kh-card">${holidayCardBody(holiday)}</div>`);
  if(!all.some(x=>keys.includes(String(x.tarih||'').slice(0,10))))return'';
  const secili=keys.includes(weekDutyDay)?weekDutyDay:keys.includes(today)?today:keys[0],ogretmen=id=>arr('ogretmenler').find(o=>o.id===id)||{};
  const gunler=dates.map((d,i)=>{const key=keys[i],off=dutyHolidayOn(key),list=off?[]:sortDuties(all.filter(x=>String(x.tarih||'').slice(0,10)===key&&!isDutyChief(x)));return{d,key,off,list,mine:teacherMode&&list.some(x=>x.ogretmenId===tid)}});
  const kisi=x=>{const ad=teacherLabel(x),yer=dutyPlace(x)||'—',o=ogretmen(x.ogretmenId),foto=String(o.profilFotoUrl||o.fotograf||o.foto||o.photoURL||'').trim(),bas=ad.split(/\s+/).slice(0,2).map(p=>p[0]||'').join('');return `<div class="kh-nobetci${teacherMode&&x.ogretmenId===tid?' is-me':''}"><span class="kh-nobetci__resim" aria-hidden="true">${/^(https?:|data:image\/)/i.test(foto)?`<img src="${esc(foto)}" alt="" loading="lazy">`:esc(bas)}</span><span class="kh-nobetci__ad"><b>${esc(ad)}</b><small>${esc(yer)}</small></span><img class="kh-nobetci__yer" src="assets/tema/${NOBET_YERI_RESMI[dutyPlaceKind(yer).type]}" alt="" width="44" height="44" loading="lazy"></div>`};
  const bos=t=>`<div class="kh-nobet-bos"><span>${esc(t)}</span></div>`;
  return bolum(`<div class="kh-hafta"><div class="kh-hafta__gunler" role="group" aria-label="Gün seç">${gunler.map(g=>`<button type="button" class="kh-hafta__gun${g.key===secili?' is-on':''}${g.key===today?' is-today':''}" data-dash-week-day="${g.key}" aria-pressed="${g.key===secili}" aria-label="${esc(dayName(g.d)+' '+g.d.getDate()+(g.key===today?', bugün':'')+(g.mine?', nöbetiniz var':''))}"><small>${['Pzt','Sal','Çar','Per','Cum'][keys.indexOf(g.key)]}</small><b>${g.d.getDate()}</b>${g.mine?'<i aria-hidden="true">★</i>':''}</button>`).join('')}</div><div class="kh-hafta__gunluk">${gunler.map(g=>`<div class="kh-weekday${g.key===today?' today':''}${g.key===secili?' is-on':''}"><div class="kh-weekday-head"><span>${esc(dayName(g.d))}</span><small>${esc(g.d.toLocaleDateString('tr-TR',{day:'numeric',month:'long'}))}</small>${g.key===today?'<span class="kh-chip">Bugün</span>':''}</div>${g.off?bos(dutyHolidayName(g.off)):g.list.length?g.list.map(kisi).join(''):bos('Nöbet kaydı yok')}</div>`).join('')}</div></div>`,'<button type="button" class="kh-more" data-dash-route="management" data-dash-page="duty" data-dash-title="Nöbet Programı">Tümü ›</button>');
}
function examsSection(){const teacherMode=!isManagerView(),tid=teacherId();if(teacherMode&&!tid)return'';const list=upcoming(arr('sinavlar'),'tarih',30).filter(x=>!teacherMode||x.ogretmenId===tid).slice(0,6);if(!list.length)return'';const examIcon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1 2-2V5a2 2 0 0 1 2-2h11"/></svg>',groups=[];for(const x of list){const key=String(x.tarih||'').slice(0,10);let g=groups.find(a=>a.key===key);if(!g){g={key,items:[]};groups.push(g)}g.items.push(x)}const body=groups.map(g=>{const dt=new Date(g.key+'T00:00:00'),head=Number.isNaN(dt.getTime())?g.key:dt.toLocaleDateString('tr-TR',{weekday:'long',day:'numeric',month:'long'}).toLocaleUpperCase('tr'),rows=g.items.map(x=>{const d=dayDiff(x.tarih),status=d===0?'Bugün':d===1?'Yarın':`${d} gün`;return `<button type="button" class="kh-row" data-dash-route="academic" data-dash-page="written" data-dash-title="Yazılı Sınavlar"><div class="kh-row-main"><b>${esc(x.ders||x.ad||x.sinavAdi||'Sınav')}</b><small>${esc(x.siniflar||x.sinif||x.sinifAdi||'')}${x.saat?` · ${esc(x.saat)}`:''}</small></div><span class="kh-side">${esc(status)}</span></button>`}).join('');return `<div class="kh-exam-date">${esc(head)}</div>${rows}`}).join('');return `<section class="kh-section" data-home-section="exams"><div class="kh-section-head"><div class="kh-section-title">${examIcon}<span>${teacherMode?'Yaklaşan Yazılı Sınavlar':'Yaklaşan Sınavlar'}</span></div><button type="button" class="kh-more" data-dash-route="academic" data-dash-page="written" data-dash-title="Yazılı Sınavlar">Tümü ›</button></div><div class="kh-card">${body}</div></section>`}
function todayMyLessonsSection(){
 const admin=isManagerView(),tid=teacherId(),name=dayName();
 /*
  * Ana sayfada yalnızca kullanıcının bugünkü dersleri gösterilir.
  * Ders satırına dokunulduğunda doğrudan ilgili yıllık plan açılır.
  */
 const list=tid
   ? arr('dersProgrami').filter(x=>sameDay(x.gun,name)&&String(x.ogretmenId||'')===String(tid)).sort(sortHour)
   : [];
 const title=admin?'Bugünkü Dersler':'Bugünkü Derslerim';
 const live=window.SchoolLiveStatus?.status?.();
 const rows=list.length?list.map(x=>{
   const period=Number(x.saat??x.dersSaati),isNow=live?.mode==='lesson'&&Number(live.period)===period;
   const main=`${period||'•'}. Ders · ${lessonLabel(x)}`;
   const sub=classLabel(x);
   return `<div class="kh-row${isNow?' is-now':''}">
     <button type="button" class="kh-row-main-button" data-dash-lesson-plan data-lesson="${esc(lessonLabel(x))}" data-class="${esc(classLabel(x))}" aria-label="${esc(lessonLabel(x))} yıllık planını aç">
       <span class="kh-row-main"><b>${esc(main)}</b><small>${esc(sub)}</small></span>
       ${isNow?'<span class="kh-chip green">ŞİMDİ</span>':''}
     </button>
   </div>`;
 }).join(''):`<div class="kh-empty">${esc(admin?'Bugün dersin yok.':(!tid?'Profilinize bağlı öğretmen bulunamadı.':'Bugün size atanmış ders bulunmuyor.'))}</div>`;
 return `<section class="kh-section" data-home-section="today-lessons"><div class="kh-section-head"><div class="kh-section-title"><span class="kh-section-art">${sectionArt('lessons','')}</span><span>${title}</span></div><button type="button" class="kh-more" data-dash-route="academic" data-dash-page="schedule" data-dash-title="Ders Programı">Program ›</button></div><div class="kh-card">${rows}</div></section>`;
}
function notesSection(){const u=user(),list=arr('notlar').filter(x=>u.admin||!x.sahipUid||x.sahipUid===u.uid).sort((a,b)=>String(b.tarih||b.olusturmaTarihi||b.eklenmeTarihi||'').localeCompare(String(a.tarih||a.olusturmaTarihi||a.eklenmeTarihi||''))).slice(0,4),noteIcon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M8 13h8M8 17h6"/></svg>';const rows=list.length?list.map(x=>{const raw=String(x.icerik||x.not||x.metin||'').replace(/<[^>]*>/g,'').trim(),title=x.baslik||raw||'Not',stamp=x.tarih||x.olusturmaTarihi||x.eklenmeTarihi||'';return `<button type="button" class="kh-row" data-dash-route="communication" data-dash-page="notes" data-dash-title="Notlar"><div class="kh-row-main"><b>${esc(title)}</b><small>${esc(stamp?date(stamp):'Kişisel not')}</small></div><span class="kh-note-arrow" aria-hidden="true">›</span></button>`}).join(''):'<div class="kh-empty">Henüz kişisel notunuz yok.</div>';return `<section class="kh-section" data-home-section="notes"><div class="kh-section-head"><div class="kh-section-title"><span class="kh-section-art" aria-hidden="true">${sectionArt('notes','')}</span><span>Notlarım</span></div><button type="button" class="kh-more" data-dash-route="communication" data-dash-page="notes" data-dash-title="Notlar">Tümü ›</button></div><div class="kh-card">${rows}</div></section>`}
function quickSection(){const exam='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1 2-2V5a2 2 0 0 1 2-2h11"/></svg>',note='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M8 13h8M8 17h6"/></svg>',message='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a4 4 0 0 1-4 4H8l-5 3V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4v8Z"/></svg>',megaphone='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3 11 18-5v12L3 14v-3Z"/><path d="M11.6 16.5 13 21H7l-1.2-6"/></svg>';return `<section class="kh-section" data-home-section="quick"><div class="kh-section-head"><div class="kh-section-title"><span class="kh-section-art" aria-hidden="true">${sectionArt('quick','')}</span><span>Hızlı İşlemler</span></div></div><div class="kh-quick"><button type="button" data-dash-route="academic" data-dash-page="written" data-dash-title="Yazılı Sınavlar">${exam}<b>Sınav Ekle</b></button><button type="button" data-dash-quick-note>${note}<b>Not Ekle</b></button><button type="button" data-dash-route="communication" data-dash-page="messages" data-dash-title="Mesajlaşma">${message}<b>Mesaj Gönder</b></button><button type="button" data-dash-route="communication" data-dash-page="announcements" data-dash-title="Duyurular">${megaphone}<b>Duyurular</b></button></div></section>`}
function calendarIso(d){const p=n=>String(n).padStart(2,'0');return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}`}
function calendarSection(){
  const base=new Date(),today=new Date(isoToday()+'T00:00:00'),diff=(base.getDay()+6)%7,mon=new Date(base);
  mon.setDate(base.getDate()-diff);
  mon.setHours(0,0,0,0);
  const dates=Array.from({length:7},(_,i)=>{const d=new Date(mon);d.setDate(mon.getDate()+i);return d}),personal=collectReminders(6).filter(x=>x.gunFarki>=0&&x.gunFarki<=6),personalCounts=Array.from({length:7},(_,i)=>personal.filter(x=>x.gunFarki===i).length),todayKey=isoToday();
  let selected=calendarSelectedDay&&dates.some(d=>calendarIso(d)===calendarSelectedDay)?calendarSelectedDay:todayKey;
  if(!dates.some(d=>calendarIso(d)===selected))selected=calendarIso(dates[0]);
  const selectedDate=dates.find(d=>calendarIso(d)===selected)||dates[0],selectedOffset=Math.round((selectedDate-today)/86400000),reminders=selectedOffset>=0&&selectedOffset<=6?personal.map((r,i)=>({...r,_calendarIndex:i})).filter(r=>r.gunFarki===selectedOffset):[],calendarIcon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18"/></svg>';
  const dayButtons=dates.map((d,i)=>{const key=calendarIso(d),offset=Math.round((d-today)/86400000),count=offset>=0&&offset<=6?personalCounts[offset]:0,has=count>0;return `<button type="button" class="kh-day ${key===selected?'today':''} ${has?'has':''}" data-dash-calendar-day="${key}">${['Pzt','Sal','Çar','Per','Cum','Cmt','Paz'][i]}<b>${d.getDate()}</b></button>`}).join('');
  const agenda=reminders.map(r=>`<button type="button" class="kh-row" data-dash-calendar-reminder="${r._calendarIndex}"><div class="kh-row-main"><b>${esc(r.baslik)}</b><small>${esc(r.altBaslik||'Tüm gün')}</small></div><span class="kh-calendar-row-icon" aria-hidden="true">🔔</span></button>`).join('');
  return `<section class="kh-section" data-home-section="calendar"><div class="kh-section-head"><div class="kh-section-title"><span class="kh-section-art" aria-hidden="true">${sectionArt('calendar','')}</span><span>Takvim</span></div><button type="button" class="kh-more" data-dash-route="communication" data-dash-page="calendar" data-dash-title="Takvim">${esc(base.toLocaleDateString('tr-TR',{month:'long',year:'numeric'}))} ›</button></div><div class="kh-card"><div class="kh-calendar">${dayButtons}</div><div class="kh-agenda-title">${esc(selectedDate.toLocaleDateString('tr-TR',{day:'numeric',month:'long',weekday:'long'}).toLocaleUpperCase('tr'))}</div>${agenda||'<div class="kh-empty">Bu gün için kayıt bulunmuyor.</div>'}</div></section>`;
}
/* Bağlantı türü önce adresten, sonra seçilen simge ve etiketten anlaşılır. Marka simgeleri assets/tema/baglanti (Simple Icons), diğerleri gerçekçi simgedir. */
const BAGLANTI_TURU=[['instagram',/instagram|📷/],['facebook',/facebook|fb\.com|📘/],['youtube',/youtu\.?be|▶/],['tiktok',/tiktok|🎵/],['whatsapp',/whatsapp|wa\.me|💬/],['telegram',/telegram|t\.me\//],['x',/twitter|\/\/(www\.)?x\.com|𝕏|(^|\s)x(\s|$)/],['eposta',/mailto:|e-?posta|gmail|✉/],['konum',/maps\.|goo\.gl\/maps|konum|harita|📍/],['okul',/meb\.k12|okul|ilkokul|ortaokul|lise/],['web',/web|site|🌐/]];
const BAGLANTI_RESMI={eposta:'1f4e7',konum:'1f4cd',okul:'1f3eb',ilkokul:'1f3eb',ortaokul:'1f3eb',web:'1f310',diger:'1f4ce'};
function baglantiTuru(x){const n=v=>String(v||'').toLocaleLowerCase('tr').replace(/ı/g,'i').replace(/ş/g,'s').replace(/ğ/g,'g').replace(/ü/g,'u').replace(/ö/g,'o').replace(/ç/g,'c');for(const v of[n(x.url),n(x.etiket),n(x.ikon)]){const b=BAGLANTI_TURU.find(([,r])=>r.test(v));if(b)return b[0]!=='okul'?b[0]:[n(x.etiket),n(x.url)].map(k=>/(ilk|orta)okul/.exec(k)?.[0]).find(Boolean)||'okul'}return'diger'}
function socialSection(){
  const kayit=arr('okulBilgileri'),school=window.DeviceData?.get?.('okulBilgileri','ayarlar')||window.DeviceData?.list?.('okulBilgileri')?.find?.(x=>x.id==='ayarlar')||kayit.find(x=>x.id==='ayarlar')||kayit[0]||{},list=(Array.isArray(school.sosyalLinkler)?school.sosyalLinkler:[]).filter(x=>String(x?.url||'').trim());
  const adet=Math.min(list.length,12),sutun=adet>5?Math.ceil(adet/2):adet; // telefonda beşe kadar tek satır, fazlası iki eşit satır
  const dugme=x=>{const t=baglantiTuru(x),r=BAGLANTI_RESMI[t],ad=x.etiket||'Okul Sitesi';return `<button type="button" class="kh-bag" data-tur="${t}" data-dash-external="${esc(x.url)}"><span class="kh-bag__simge" aria-hidden="true">${r?`<img src="assets/tema/simge/${r}.webp?v=2" alt="" width="46" height="46" loading="lazy">`:'<i></i>'}</span><span class="kh-bag__ad">${esc(ad)}</span></button>`};
  return `<section class="kh-section" data-home-section="social"><div class="kh-section-head"><div class="kh-section-title"><span class="kh-section-art" aria-hidden="true">${sectionArt('social','')}</span><span>Sosyal Medya ve Okul Siteleri</span></div></div>${list.length?`<div class="kh-social" style="--sutun:${sutun}">${list.slice(0,12).map(dugme).join('')}</div>`:'<div class="kh-card"><div class="kh-empty">Henüz bağlantı eklenmemiş. Ayarlar içindeki Sosyal Medya bölümünden ekleyebilirsiniz.</div></div>'}</section>`;
}
function allTodayDutySection(){if(isManagerView())return'';const shield='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/></svg>',holiday=dashboardHoliday();if(holiday)return `<section class="kh-section" data-home-section="today-duty"><div class="kh-section-head"><div class="kh-section-title">${shield}<span>Bugünün Nöbetçileri</span></div></div><div class="kh-card">${holidayCardBody(holiday)}</div></section>`;const list=dutyHolidayOn(isoToday())?[]:arr('nobetAtamalari').filter(x=>String(x.tarih||'').slice(0,10)===isoToday());if(!list.length)return'';return `<section class="kh-section" data-home-section="today-duty"><div class="kh-section-head"><div class="kh-section-title">${shield}<span>Bugünün Nöbetçileri</span></div><button type="button" class="kh-more" data-dash-route="management" data-dash-page="duty" data-dash-title="Nöbet Programı">Tümü ›</button></div><div class="kh-card">${sortDuties(list).map(x=>dutyRowHtml(x,{showMine:true})).join('')}</div></section>`}
function safeSection(fn,name){try{return fn()||''}catch(err){console.warn('[Dashboard]',name||'section',err);return''}}
/* ========================= DİJİTAL PANO KARTLARI ========================= */
const periodOf=x=>Number(x?.saat??x?.dersSaati);
const PANO_TEXT={rooms:'Derslikler',teachers:'Öğretmenler'};
function panoPeriod(live){
  if(live?.mode==='lesson')return{p:Number(live.period),label:`${live.period}. Ders`,now:true};
  if(['break','lunch','before'].includes(live?.mode)&&Number(live.nextPeriod)>0)return{p:Number(live.nextPeriod),label:`Sıradaki: ${live.nextPeriod}. ders`,now:false};
  return null;
}
function activeLeaveRows(){const today=isoToday();return arr('ogretmenIzinleri').filter(x=>{const a=String(x.baslangic||x.baslangicTarihi||x.tarih||'').slice(0,10),b=String(x.bitis||x.bitisTarihi||x.tarih||a).slice(0,10);return a&&a<=today&&(!b||b>=today)})}
function leaveKind(x){return String(x?.tur||x?.izinTuru||x?.raporTuru||'').trim()}
function teacherStatusRows(period){
  const lessons=todayLessons({mine:false}).filter(x=>periodOf(x)===period),duties=arr('nobetAtamalari').filter(x=>String(x.tarih||'').slice(0,10)===isoToday()),leaves=activeLeaveRows();
  const rank={lesson:0,duty:1,free:2,leave:3};
  return arr('ogretmenler').filter(t=>t&&t.aktif!==false).map(t=>{
    const name=teacherLabel({ogretmenId:t.id}),leave=leaves.find(x=>x.ogretmenId===t.id),lesson=lessons.find(x=>x.ogretmenId===t.id),duty=duties.find(x=>x.ogretmenId===t.id);
    if(leave)return{name,s:'leave',text:leaveKind(leave)||'İzinli',rank:rank.leave};
    if(lesson)return{name,s:'lesson',text:`${classLabel(lesson)} · ${lessonLabel(lesson)}`,rank:rank.lesson};
    if(duty)return{name,s:'duty',text:`Nöbetçi${dutyPlace(duty)?' · '+dutyPlace(duty):''}`,rank:rank.duty};
    return{name,s:'free',text:'Boşta',rank:rank.free};
  }).sort((a,b)=>a.rank-b.rank||a.name.localeCompare(b.name,'tr'));
}
function whereNowSection(){
  const live=window.SchoolLiveStatus?.status?.()||{},head=(more)=>`<div class="kh-section-head"><div class="kh-section-title"><span class="kh-section-art" aria-hidden="true">${sectionArt('where-now','')}</span><span>Şu An Kim Nerede?</span></div>${more}</div>`;
  if(live.mode==='holiday')return `<section class="kh-section" data-home-section="where-now">${head('')}<div class="kh-card">${holidayCardBody(live)}</div></section>`;
  const per=panoPeriod(live),more='<button type="button" class="kh-more" data-dash-route="academic" data-dash-page="schedule" data-dash-title="Ders Programı">Program ›</button>';
  if(!per)return `<section class="kh-section" data-home-section="where-now">${head(more)}<div class="kh-card"><div class="kh-empty">${esc(live.mode==='weekend'?'Bugün ders bulunmuyor.':'Şu anda aktif ders yok.')}</div></div></section>`;
  const lessons=todayLessons({mine:false}).filter(x=>periodOf(x)===per.p).sort((a,b)=>String(classLabel(a)).localeCompare(String(classLabel(b)),'tr',{numeric:true}));
  const rooms=lessons.length?lessons.slice(0,24).map(x=>`<div class="kh-row${per.now?' is-now':''}"><div class="kh-row-main"><b>${esc(classLabel(x))}</b><small>${esc(teacherLabel(x))} · ${esc(lessonLabel(x))}</small></div></div>`).join(''):'<div class="kh-empty">Bu ders saatinde program kaydı yok.</div>';
  const chip={lesson:'blue',duty:'green',free:'slate',leave:'amber'};
  const people=teacherStatusRows(per.p).slice(0,40).map(r=>`<div class="kh-row"><div class="kh-row-main"><b>${esc(r.name)}</b><small>${esc(r.text)}</small></div><span class="kh-chip ${chip[r.s]}">${r.s==='lesson'?'DERSTE':r.s==='duty'?'NÖBETÇİ':r.s==='leave'?'İZİNLİ':'BOŞTA'}</span></div>`).join('')||'<div class="kh-empty">Öğretmen kaydı yok.</div>';
  const tab=(panoTab||opt('whereNow','sekme'))==='teachers'?'teachers':'rooms';
  return `<section class="kh-section" data-home-section="where-now">${head(`<span class="kh-pill">${esc(per.label)}</span>`)}<div class="kh-tabs" role="tablist" aria-label="Şu an kim nerede">${Object.entries(PANO_TEXT).map(([k,l])=>`<button type="button" role="tab" class="kh-tab${k===tab?' is-active':''}" aria-selected="${k===tab}" data-dash-tab="${k}">${l}</button>`).join('')}</div><div class="kh-card" data-dash-tabpanel="rooms"${tab==='rooms'?'':' hidden'}><div class="kh-scroll">${rooms}</div></div><div class="kh-card" data-dash-tabpanel="teachers"${tab==='teachers'?'':' hidden'}><div class="kh-scroll">${people}</div></div></section>`;
}
/* Okulun Belirli Gün ve Haftalar sayfasında seçtiği (kaydettiği) günler + resmî bayram ve anma günleri (Cumhuriyet Bayramı, 23 Nisan, 19 Mayıs, Atatürk Haftası);
   hazır katalogdaki diğer günler ana sayfaya karışmaz. Okul aynı günü kaydettiyse tek satır görünür.
   Kaç gün önceden, kaç satır ve resmî günlerin görünüp görünmeyeceği Ayarlar > Ana Sayfa'daki kart seçeneklerinden gelir. */
function specialDaysSection(){
  const days=Number(opt('specialDays','gun'))||14,max=Number(opt('specialDays','adet'))||5,resmi=opt('specialDays','resmi')!==false,
   chosen=arr('belirliGunler'),key=x=>`${String(x.ad||'').trim().toLocaleLowerCase('tr')}|${String(x.tarihBaslangic||'').slice(0,10)}`,have=new Set(chosen.map(key)),
   official=resmi?(window.BelirliGunlerCatalog?.resmiGunler?.()||[]).filter(x=>!have.has(key(x))):[],
   rows=[...chosen,...official].map(x=>{const start=String(x.tarihBaslangic||'').slice(0,10);return{x,start,end:String(x.tarihBitis||start).slice(0,10)}}).map(r=>({...r,d0:dayDiff(r.start),d1:dayDiff(r.end||r.start)})).filter(r=>/^\d{4}-\d{2}-\d{2}$/.test(r.start)&&r.d1>=0&&r.d0<=days).sort((x,y)=>x.d0-y.d0).slice(0,max),
   body=rows.length?rows.map(r=>{const on=r.d0<=0,status=on?(r.d0===0?'Bugün':'Devam ediyor'):r.d0===1?'Yarın':`${r.d0} gün`;return `<button type="button" class="kh-row${on?' is-now':''}" data-dash-route="tools" data-dash-page="form-belirli" data-dash-title="Belirli Gün ve Haftalar"><div class="kh-row-main"><b>${esc(r.x.ad||'Belirli Gün / Hafta')}</b><small>${esc(date(r.start))}${r.end&&r.end!==r.start?' – '+esc(date(r.end)):''}</small></div><span class="kh-side">${esc(status)}</span></button>`}).join(''):`<div class="kh-empty">Önümüzdeki ${days} günde ${resmi?'':'okulunuzun seçtiği '}belirli gün veya hafta yok.</div>`;
  return `<section class="kh-section" data-home-section="special-days"><div class="kh-section-head"><div class="kh-section-title"><span class="kh-section-art" aria-hidden="true">${sectionArt('special-days','')}</span><span>Belirli Gün ve Haftalar</span></div><button type="button" class="kh-more" data-dash-route="tools" data-dash-page="form-belirli" data-dash-title="Belirli Gün ve Haftalar">Tümü ›</button></div><div class="kh-card">${body}</div></section>`;
}
/* Sınav geri sayımı: her sınav Ayarlar > Ana Sayfa'da kendi satırıdır (ad, tarih, saat, Göster). Saat yoksa sınav günü bitene dek geçerlidir.
   Biçim 'canli': ay · gün · saat · dakika · saniye her saniye güncellenir; 'gun': yalnız kalan gün. */
const pad2=n=>String(n).padStart(2,'0');
function examTarget(x){const t=new Date(`${x.tarih}T${x.saat||'23:59'}:00`);return Number.isNaN(t.getTime())?null:t}
function countdownParts(target,now=new Date()){
  if(!target||target<=now)return null;
  let months=(target.getFullYear()-now.getFullYear())*12+target.getMonth()-now.getMonth(),anchor=new Date(now);
  anchor.setMonth(now.getMonth()+months);
  if(anchor>target){months--;anchor=new Date(now);anchor.setMonth(now.getMonth()+months)}
  let ms=target-anchor;const days=Math.floor(ms/864e5);ms-=days*864e5;const h=Math.floor(ms/36e5);ms-=h*36e5;const m=Math.floor(ms/6e4);ms-=m*6e4;
  return{months,days,h,m,s:Math.floor(ms/1e3),totalDays:Math.max(0,Math.ceil((target-now)/864e5)-1)};
}
const CD_LABELS=[['months','Ay'],['days','Gün'],['h','Saat'],['m','Dakika'],['s','Saniye']];
function examCountdownSection(){
  const live=opt('examCountdown','bicim')!=='gun',now=new Date(),
   list=(window.AppConfig?.get?.()?.examCountdowns||[]).filter(x=>x.goster!==false&&/^\d{4}-\d{2}-\d{2}$/.test(x.tarih)).map(x=>({...x,target:examTarget(x)})).filter(x=>x.target&&x.target>now).sort((a,b)=>a.target-b.target).slice(0,4);
  if(!list.length)return'';
  const when=x=>`${new Intl.DateTimeFormat('tr-TR',{day:'numeric',month:'long',year:'numeric'}).format(x.target)}${x.saat?` · ${x.saat}`:''}`,
   card=x=>{const p=countdownParts(x.target,now);return live
    ?`<div class="kh-card kh-countdown kh-countdown--live" data-exam-countdown="${x.target.getTime()}" data-exam-name="${esc(x.ad)}"><span class="kh-pill">${esc(x.ad)}</span><b class="kh-cd-date">${esc(when(x))}</b><div class="kh-cd-parts">${CD_LABELS.map(([k,l],i)=>`${i?'<i class="kh-cd-sep" aria-hidden="true">:</i>':''}<span class="kh-cd-part"><b data-cd="${k}">${pad2(p[k])}</b><small>${l}</small></span>`).join('')}</div></div>`
    :`<div class="kh-card kh-countdown" data-exam-countdown="${x.target.getTime()}" data-exam-days data-exam-name="${esc(x.ad)}"><b data-cd="totalDays">${p.totalDays}</b><small>gün kaldı</small><span>${esc(x.ad)}</span><em>${esc(when(x))}</em></div>`};
  return `<section class="kh-section" data-home-section="exam-countdown"><div class="kh-section-head"><div class="kh-section-title"><span class="kh-section-art" aria-hidden="true">${sectionArt('exam-countdown','')}</span><span>Sınav Geri Sayımı</span></div></div><div class="kh-countdowns">${list.map(card).join('')}</div></section>`;
}
function refreshExamCountdowns(root=document){
  const now=new Date();
  root.querySelectorAll?.('[data-exam-countdown]').forEach(el=>{
    const p=countdownParts(new Date(Number(el.dataset.examCountdown)),now);
    if(!p){if(mounted)queueRender();return}
    el.querySelectorAll('[data-cd]').forEach(b=>{const v=b.dataset.cd==='totalDays'?String(p.totalDays):pad2(p[b.dataset.cd]);if(b.textContent!==v)b.textContent=v});
  });
}
/* Otomatik geçişli kartlar (haftanın sözleri, slayt resimleri): aynı alanda sırayla görünür, noktalar ve kaydırma ile elle geçilir.
   Süre kartın seçeneğinden gelir; imleç üstündeyken, klavye odağındayken, elle geçildikten sonra ve hareket azaltma tercihinde otomatik geçiş durur. */
const CAROUSEL_HOLD_MS=20000,carousels={saying:{at:0,hold:0,timer:0,ms:()=>(Number(opt('sozler','sure'))||8)*1000},slayt:{at:0,hold:0,timer:0,ms:()=>(Number(opt('slayt','sure'))||8)*1000}};
const carouselCard=name=>document.querySelector(`[data-carousel="${name}"]`);
function showSlide(name,i,hold){
  const st=carousels[name],card=carouselCard(name),slides=card?[...card.querySelectorAll('[data-slide]')]:[];
  if(slides.length<2)return;
  const at=((i%slides.length)+slides.length)%slides.length;
  st.at=at;if(hold)st.hold=Date.now()+CAROUSEL_HOLD_MS;
  slides.forEach((el,k)=>{el.classList.toggle('is-active',k===at);if(k===at)el.removeAttribute('aria-hidden');else el.setAttribute('aria-hidden','true')});
  card.querySelectorAll('[data-slide-dot]').forEach((d,k)=>{d.classList.toggle('is-active',k===at);d.setAttribute('aria-selected',k===at?'true':'false')});
  if(slides[at].dataset.slideKind)card.dataset.slideActive=slides[at].dataset.slideKind;
}
function bindCarousels(root){
  Object.keys(carousels).forEach(name=>{
    const sel=`[data-carousel="${name}"]`,card=root.matches?.(sel)?root:root.querySelector(sel);if(!card)return;
    card.querySelectorAll('[data-slide-dot]').forEach(d=>d.addEventListener('click',()=>showSlide(name,Number(d.dataset.slideDot),true)));
    let x0=0,y0=0;
    card.addEventListener('pointerdown',e=>{x0=e.clientX;y0=e.clientY;carousels[name].hold=Date.now()+CAROUSEL_HOLD_MS});
    card.addEventListener('pointerup',e=>{const dx=e.clientX-x0,dy=e.clientY-y0;if(Math.abs(dx)>40&&Math.abs(dx)>Math.abs(dy)*1.5)showSlide(name,carousels[name].at+(dx<0?1:-1),true)});
  });
}
function scheduleCarousel(name){
  const st=carousels[name];clearTimeout(st.timer);
  st.timer=setTimeout(()=>{
    const card=carouselCard(name);
    if(card&&!document.hidden&&Date.now()>=st.hold&&!card.matches(':hover')&&!card.querySelector(':focus-visible')&&!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)showSlide(name,st.at+1,false);
    if(mounted)scheduleCarousel(name);
  },st.ms());
}
const startCarousels=()=>Object.keys(carousels).forEach(scheduleCarousel);
const stopCarousels=()=>Object.values(carousels).forEach(st=>{clearTimeout(st.timer);st.timer=0});
const dotsHtml=(items,at,label)=>items.length>1?`<div class="kh-dots" role="tablist" aria-label="${esc(label)}">${items.map((x,i)=>`<button type="button" role="tab" class="kh-dot${i===at?' is-active':''}" aria-selected="${i===at}" aria-label="${esc(x)}" data-slide-dot="${i}"></button>`).join('')}</div>`:'';
/* Günün ayeti / hadisi / özlü sözü: tek kart; her tür kendi havuzundan (GununSozleri) takvim gününe göre değişir.
   Kartın seçeneklerinden kapatılan türler ve havuzu boş olan türler atlanır. */
function sayingSlides(){const G=window.GununSozleri,pool=window.AppConfig?.get?.()?.sozHavuzu;return(G?.TURLER||[]).filter(t=>opt('sozler',t.key)!==false).map(t=>({t,pick:G.bugun(t.key,pool)})).filter(x=>x.pick)}
function dailySayingsSection(){
  const slides=sayingSlides();
  if(!slides.length)return'';
  const at=carousels.saying.at%slides.length;
  return `<section class="kh-section" data-home-section="sozler"><div class="kh-card kh-saying-card" data-carousel="saying" data-slide-active="${slides[at].t.key}" role="group" aria-roledescription="carousel" aria-label="Günün sözleri"><div class="kh-saying-stage">${slides.map((x,i)=>`<figure class="kh-saying${i===at?' is-active':''}" data-slide data-slide-kind="${x.t.key}" ${i===at?'':'aria-hidden="true"'}><figcaption class="kh-saying-label">${esc(x.t.baslik)}</figcaption><blockquote>${esc(x.pick.metin)}</blockquote>${x.pick.kaynak?`<p class="kh-saying-src">${esc(x.pick.kaynak)}</p>`:''}</figure>`).join('')}</div>${dotsHtml(slides.map(x=>x.t.baslik),at,'Söz türü')}</div></section>`;
}
/* Slayt resimleri: Ayarlar > Ana Sayfa'dan yüklenen resimler (appConfig türünde 'slayt-N' belgeleri) sırayla gösterilir. */
const slaytImages=()=>arr('appConfig').filter(x=>/^slayt-\d+$/.test(String(x?.id||''))&&/^data:image\//.test(String(x?.veri||''))).sort((a,b)=>Number(a.sira||0)-Number(b.sira||0));
function slaytSection(){
  const imgs=slaytImages();
  if(!imgs.length)return'';
  const at=carousels.slayt.at%imgs.length;
  return `<section class="kh-section" data-home-section="slayt"><div class="kh-card kh-slayt-card" data-carousel="slayt" role="group" aria-roledescription="carousel" aria-label="Slayt resimleri"><div class="kh-slayt-stage">${imgs.map((x,i)=>`<figure class="kh-slayt${i===at?' is-active':''}" data-slide ${i===at?'':'aria-hidden="true"'}><img src="${esc(x.veri)}" alt="${esc(x.ad||`Slayt ${i+1}`)}" decoding="async"></figure>`).join('')}</div>${dotsHtml(imgs.map((x,i)=>x.ad||`Slayt ${i+1}`),at,'Slayt')}</div></section>`;
}
/* Onur panosu: Ayarlar > Ana Sayfa'da tanımlanan bölümler (ör. Ayın Öğrencisi, En Temiz Sınıf) ve altındaki kişi/sınıflar. */
function onurPanosuSection(){
  const parts=(window.AppConfig?.get?.()?.onurPanosu||[]).filter(b=>b.kisiler.length);
  if(!parts.length)return'';
  return `<section class="kh-section" data-home-section="onur-panosu"><div class="kh-section-head"><div class="kh-section-title"><span class="kh-section-art" aria-hidden="true">${sectionArt('onur-panosu','')}</span><span>Onur Panosu</span></div></div><div class="kh-card kh-onur">${parts.map(b=>`<div class="kh-onur-part"><div class="kh-onur-title">${b.ikon?`<span aria-hidden="true">${esc(b.ikon)}</span>`:''}<b>${esc(b.baslik)}</b></div><ul>${b.kisiler.map(k=>`<li><strong>${esc(k.ad)}</strong>${k.aciklama?`<small>${esc(k.aciklama)}</small>`:''}</li>`).join('')}</ul></div>`).join('')}</div></section>`;
}
/* Modül düğmeleri: önce kişinin sık kullandıkları (Menü'deki yıldızlar), boş kalan yerlere rolün temel sayfaları; yetkisi olmayan sayfa çıkmaz. */
const MODUL_TEMEL={idareci:['students','teachers','classes','schedule','duty','evrak','written','reports'],ogretmen:['student-attendance','classes','schedule','duty','written','plans','ogretmen-dosyasi','food']},MODUL_ADET=8;
function modulesSection(){
  const n=window.AppNav;if(!n?.tool)return'';
  const temel=MODUL_TEMEL[roleKey()].map(id=>n.tool(id)).filter(t=>t&&n.toolAllowed(t)),gorulen=new Set(),list=[...(n.favorites?.()||[]),...temel].filter(t=>!gorulen.has(t.id)&&gorulen.add(t.id)).slice(0,MODUL_ADET);
  if(!list.length)return'';
  return `<section class="kh-moduller" data-home-section="moduller" aria-label="Modüller">${list.map(t=>`<button type="button" class="kh-modul" data-dash-route="${esc(t.route)}" data-dash-page="${esc(t.page||'')}" data-dash-title="${esc(t.label)}"><i aria-hidden="true">${n.gercek(n.simge(t.id),n.icon(t.icon,30),50)}</i><span>${esc(t.label)}</span></button>`).join('')}</section>`;
}
const CARD_RENDERERS={welcome:()=>hero(),moduller:modulesSection,news:newsSection,food:foodMenuSection,duty:dutySection,whereNow:whereNowSection,absences:absencesSection,announcements:announcementSection,polls:pollSection,trial:trialCounterSection,stats:statsSection,upcoming:upcomingSection,specialDays:specialDaysSection,examCountdown:examCountdownSection,sozler:dailySayingsSection,onurPanosu:onurPanosuSection,slayt:slaytSection,quick:quickSection,todayLessons:todayMyLessonsSection,teacherFocus:teacherFocusSection,exams:examsSection,calendar:calendarSection,notes:notesSection,weekDuty:weekDutySection,todayDuty:allTodayDutySection,social:socialSection};
const cardSignature=list=>list.map(x=>`${x.key}:${x.column||''}`).join('|');
/* Bölümün kök öğesine sütun bilgisi yazılır; web-shell.js masaüstü ızgarasını buna ve karta verilen sıraya göre dizer. */
const withColumn=(html,column)=>html.replace(/^(\s*<[a-z]+)/i,`$1 data-col="${column||'sol'}"`);
function shell(){const list=cards(),signature=cardSignature(list);return`<section class="ka-home" data-dashboard-module data-dashboard-role="${roleKey()}" data-card-signature="${esc(signature)}">${list.map(c=>CARD_RENDERERS[c.key]?withColumn(safeSection(CARD_RENDERERS[c.key],c.key),c.column):'').join('')}</section><button type="button" class="kh-backtop" data-dash-backtop aria-label="Yukarı dön">↑</button>`}
function bindPresentation(root){
  /* DomPatch yalnız yeni eklenen öğeleri verir: öğenin kendisi de eşleşebilir, değişmeyen öğelerin dinleyicisi zaten yerindedir. */
  const q=sel=>[...(root.matches?.(sel)?[root]:[]),...root.querySelectorAll(sel)];
  bindCarousels(root);
  stabilizeNewsTicker(root);
  q('[data-dash-backtop]')[0]?.addEventListener('click',e=>{e.preventDefault();window.scrollTo({top:0,behavior:'smooth'})});
  q('[data-dash-weather]')[0]?.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();window.SchoolLiveStatus?.openWeather?.()});
  q('[data-dash-external]').forEach(btn=>btn.addEventListener('click',e=>{e.stopPropagation();const url=btn.dataset.dashExternal;if(url)window.open(url,'_blank','noopener,noreferrer')}));
  q('[data-dash-route]').forEach(btn=>btn.addEventListener('click',async e=>{e.preventDefault();e.stopPropagation();const kayit=btn.dataset.dashKayit,ok=kayit?await window.ShellUI?.kayitAc?.({module:btn.dataset.dashRoute,page:btn.dataset.dashPage||'',routeTitle:btn.dataset.dashTitle||'',id:kayit}):await window.ShellUI?.routeModule?.(btn.dataset.dashRoute,{page:btn.dataset.dashPage||'',title:btn.dataset.dashTitle||''});if(ok===false)return false;const trialId=btn.dataset.dashTrialOpen;if(trialId)requestAnimationFrame(()=>window.AcademicModule?.openTrialCounter?.(trialId));return ok}));
  q('[data-dash-lesson-plan]').forEach(btn=>btn.addEventListener('click',async e=>{e.preventDefault();e.stopPropagation();const ok=await window.ShellUI?.routeModule?.('academic',{title:'Yıllık Plan'});if(ok===false)return;const opened=await window.AcademicModule?.openPlanForLesson?.(btn.dataset.lesson||'',btn.dataset.class||'');if(opened===false)window.toast?.('Bu ders ve sınıf için eşleşen yıllık plan bulunamadı.')}));
  q('[data-dash-duty-book]').forEach(box=>box.addEventListener('change',async()=>{const atama=arr('nobetAtamalari').find(x=>x.id===box.dataset.dashDutyBook);if(!atama)return;box.disabled=true;try{await window.DutyBookService?.toggle?.(atama,box.checked);window.toast?.(box.checked?'✅ Nöbet defteri işaretlendi.':'Nöbet defteri işareti kaldırıldı.')}catch(e){box.checked=!box.checked;window.toast?.(e?.message==='sahip-degil'?'Bu nöbet size ait değil.':'Nöbet defteri durumu güncellenemedi.')}finally{box.disabled=false}}));
  q('[data-dash-reminder-index]').forEach(btn=>btn.addEventListener('click',()=>teacherUpcomingRows()[Number(btn.dataset.dashReminderIndex)]?.git?.()));
  q('[data-dash-announcement-read]').forEach(box=>{box.addEventListener('click',e=>e.stopPropagation());box.addEventListener('change',async e=>{e.preventDefault();e.stopPropagation();if(!box.checked)return;box.disabled=true;try{if(!window.DuyurularService?.okunduIsaretle)await window.AppLoader?.load?.('communication');if(!window.DuyurularService?.okunduIsaretle)throw new Error('Duyuru servisi yüklenemedi.');await window.DuyurularService.okunduIsaretle(box.dataset.dashAnnouncementRead);window.toast?.('Duyuru okundu olarak işaretlendi.');requestAnimationFrame(render)}catch(err){box.checked=false;window.toast?.(err?.message||'Duyuru güncellenemedi.')}finally{box.disabled=false}})});
  q('[data-dash-week-day]').forEach(btn=>btn.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();weekDutyDay=btn.dataset.dashWeekDay||'';requestAnimationFrame(render)}));
  q('[data-dash-calendar-day]').forEach(btn=>btn.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();calendarSelectedDay=btn.dataset.dashCalendarDay||'';requestAnimationFrame(render)}));
  q('[data-dash-calendar-reminder]').forEach(btn=>btn.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();collectReminders(6).filter(x=>x.gunFarki>=0&&x.gunFarki<=6)[Number(btn.dataset.dashCalendarReminder)]?.git?.()}));
  q('[data-dash-tab]').forEach(btn=>btn.addEventListener('click',e=>{e.preventDefault();const sec=btn.closest('.kh-section'),key=btn.dataset.dashTab;if(!sec)return;panoTab=key;sec.querySelectorAll('[data-dash-tab]').forEach(b=>{const on=b===btn;b.classList.toggle('is-active',on);b.setAttribute('aria-selected',String(on))});sec.querySelectorAll('[data-dash-tabpanel]').forEach(p=>{p.hidden=p.dataset.dashTabpanel!==key})}));
  q('[data-dash-quick-note]')[0]?.addEventListener('click',()=>window.ShellUI?.openQuickNote?.())
}

/* ========================= LOCAL-FIRST HATIRLATMA MOTORU ========================= */
const REMINDER_DEFS={siniflar:'siniflar',kurulKomisyonlar:'kurulKomisyonlar',evrakTakibi:'evrak',sosyalKulupler:'sosyalKulupler',rehberlik:'rehberlik',maarifRapor:'maarifRapor',zumre:'zumre',sok:'sok',bepPlani:'bepPlani',belirliGunler:'belirliGunler',kontrolListeleri:'kontrolListeleri',kontrolListeTamamlama:'kontrolListeTamamlama',hatirlatmaAyarlari:'hatirlatmaAyarlari',dersSaatleri:'dersSaatleri',ogretmenIzinleri:'ogretmenIzinleri',anketler:'anketler',okulBilgileri:'okulBilgileri',yillikPlanTanimlari:'yillikPlanTanimlari',ogretmenYillikPlanSecimleri:'ogretmenYillikPlanSecimleri',periyodikIsler:'periyodikIsler',periyodikSablon:'periyodikSablon'};
const MONTH_NAMES=['Oca','Şub','Mar','Nis','May','Haz','Tem','Ağu','Eyl','Eki','Kas','Ara'];
const MONTHLY={sosyalKulupler:{aylar:['Eki','Kas','Ara','Oca','Şub','Mar','Nis','May','Haz'],start:2,label:'Sosyal Kulüp Aylık Rapor',teacherField:'ogretmenIdler'},rehberlik:{aylar:['Eki','Kas','Ara','Oca','Şub','Mar','Nis','May','Haz'],start:1,label:'Rehberlik Aylık Rapor',teacherField:'ogretmenId'},maarifRapor:{aylar:['Eyl','Eki','Kas','Ara','Oca','Şub','Mar','Nis','May','Haz'],start:0,label:'Maarif Model Aylık Rapor',teacherField:'ogretmenId'}};
const ONE_OFF=[{type:'sosyalKulupler',field:'yillikPlanTarihi',index:0,label:'Sosyal Kulüp — Yıllık Plan',teacherField:'ogretmenIdler'},{type:'sosyalKulupler',field:'toplumHizmetiTarihi',index:1,label:'Sosyal Kulüp — Toplum Hizmeti Planı',teacherField:'ogretmenIdler'},{type:'rehberlik',field:'yillikPlanTarihi',index:0,label:'Rehberlik — Yıllık Çalışma Planı',teacherField:'ogretmenId'},{type:'bepPlani',field:'yillikDersPlaniTarihi',index:0,label:'Yıllık Ders Planı',teacherField:'ogretmenId',flag:'yillikPlanVar'},{type:'bepPlani',field:'bepPlaniTarihi',index:1,label:'BEP Planı',teacherField:'ogretmenId',flag:'bepPlanVar'}];
function reminderSettings(){return{gunSayisi:3,erteleSaat:4,...(arr('hatirlatmaAyarlari').find(x=>x.id==='ayarlar')||arr('hatirlatmaAyarlari')[0]||{})}}
function dayDiff(iso){if(!iso)return 99999;const a=new Date(isoToday()+'T00:00:00'),b=new Date(String(iso).slice(0,10)+'T00:00:00');return Number.isNaN(b.getTime())?99999:Math.round((b-a)/86400000)}
function nextMonthFirstWeek(year,month0){let m=month0+1,y=year;if(m>11){m=0;y++}return`${y}-${String(m+1).padStart(2,'0')}-07`}
function academicMonthDeadline(shortName){const idx=MONTH_NAMES.indexOf(shortName);if(idx<0)return null;const now=new Date();let iso=nextMonthFirstWeek(now.getFullYear(),idx);if(new Date(iso+'T00:00:00')>now)iso=nextMonthFirstWeek(now.getFullYear()-1,idx);return iso}
function belongs(row,id,field){return field==='ogretmenIdler'?(row?.[field]||[]).includes(id):row?.[field]===id}
function route(module,page='',title='',id=''){return()=>id?window.ShellUI?.kayitAc?.({module,page,routeTitle:title,id}):window.ShellUI?.routeModule?.(module,{page,title})}
function reminder(type,title,subtitle,diff,module,page='',pageTitle='',id=''){return{kaynak:type,baslik:title,altBaslik:subtitle||'',gunFarki:diff,module,page,git:route(module,page,pageTitle,id)}}
const REMINDER_ROUTE_MAP=Object.freeze({sosyalKulupler:['tools','form-kulup','Sosyal Kulüpler'],rehberlik:['tools','form-rehberlik','Rehberlik'],maarifRapor:['tools','form-maarif','Maarif Model'],zumre:['tools','form-zumre','Zümre'],sok:['tools','form-sok','ŞÖK'],bepPlani:['tools','form-bep','BEP Planları'],belirliGunler:['tools','form-belirli','Belirli Günler ve Haftalar'],kontrolListesi:['tools','checklists','Kontrol Listeleri'],nobet:['management','duty','Nöbet Programı'],periyodik:['management','tasks','Periyodik İşler'],sinav:['academic','written','Yazılı Sınavlar']});
function exactReminder(type,title,subtitle,diff,id=''){const target=REMINDER_ROUTE_MAP[type];if(!target)throw new Error('Hatırlatma hedefi tanımsız: '+type);return reminder(type,title,subtitle,diff,target[0],target[1],target[2],id)}
function scanTasks(id,days){return arr('gorevler').filter(x=>(x.sorumluOgretmenIdler||[]).includes(id)&&!['tamamlandi','Tamamlandı','Tamamlandi'].includes(x.durum)&&x.sonTarih).map(x=>reminder('gorev',`Görev: ${x.baslik||'Görev'}`,x.aciklama,dayDiff(x.sonTarih),'communication','calendar','Takvim',x.id)).filter(x=>x.gunFarki<=days)}
function scanDocuments(id,days){return arr('evrakTakibi').filter(x=>(x.sorumluOgretmenIdler||[]).includes(id)&&!['Tamamlandı','Tamamlandi','Arşivlendi','Arsivlendi'].includes(x.durum)&&x.tarih).map(x=>reminder('evrak',`Evrak: ${x.evrakAdi||x.baslik||'Evrak'}`,x.aciklama,dayDiff(x.tarih),'documents','evrak','Evrak Takibi')).filter(x=>x.gunFarki<=days)}
function scanDuty(id){const today=isoToday(),places=arr('nobetYerleri');return arr('nobetAtamalari').filter(x=>x.tarih===today&&x.ogretmenId===id&&!x.defterDolduruldu).map(x=>exactReminder('nobet',`Bugün nöbetçisiniz: ${places.find(p=>p.id===x.yerId)?.ad||x.yerAdi||'Nöbet'}`,'Nöbet defterini doldurmayı unutmayın',0))}
function scanMonthly(id,days){const out=[];Object.entries(MONTHLY).forEach(([type,cfg])=>arr(type).forEach(row=>{if(!belongs(row,id,cfg.teacherField))return;cfg.aylar.forEach((shortName,i)=>{if((row.kontroller||[])[cfg.start+i])return;const target=academicMonthDeadline(shortName),diff=dayDiff(target);if(diff>=-400&&diff<=days)out.push(exactReminder(type,`${cfg.label} — ${shortName}`,row.ders||row.sinif||row.rapor||'',diff))})}));return out}
function scanPeriods(id,days){const out=[];for(const type of ['zumre','sok'])arr(type).forEach(row=>{if(row.ogretmenId!==id)return;['tarih1','tarih2','tarih3'].forEach((field,i)=>{const target=row[field];if(!target||(row.kontroller||[])[i])return;const diff=dayDiff(target);if(diff<=days)out.push(exactReminder(type,`${type==='zumre'?'Zümre Toplantısı':'ŞÖK'} — ${['1. Dönem','2. Dönem','Yıl Sonu'][i]}: ${row.brans||row.konu||row.sinif||''}`.trim(),row.sinif&&row.brans?row.sinif:'',diff))})});return out}
function reminderTeacherName(id){const t=arr('ogretmenler').find(x=>String(x?.id||'')===String(id||''));return String(t?.adSoyad||[t?.ad,t?.soyad].filter(Boolean).join(' ')||'').trim()}function scanOneOff(id,days){const out=[];ONE_OFF.forEach(cfg=>arr(cfg.type).forEach(row=>{if(!belongs(row,id,cfg.teacherField))return;if(cfg.flag&&row[cfg.flag]===false)return;const target=row[cfg.field];if(!target||(row.kontroller||[])[cfg.index])return;const diff=dayDiff(target);if(diff<=days){const subtitle=cfg.type==='bepPlani'?([row.brans,row.sinif].filter(Boolean).join(' · ')||reminderTeacherName(row.ogretmenId)):(row.ad||row.brans||row.sinif||'');out.push(exactReminder(cfg.type,cfg.label,subtitle,diff))}}));return out}
function scanSpecialDays(id,days){return arr('belirliGunler').filter(x=>(x.ogretmenIdler||[]).includes(id)&&!(x.kontroller||[])[0]&&x.tarihBaslangic).map(x=>exactReminder('belirliGunler',`Belirli Gün/Hafta: ${x.ad||''}`,'',dayDiff(x.tarihBaslangic))).filter(x=>x.gunFarki<=days)}
function scanExams(id,days){return arr('sinavlar').filter(x=>x.ogretmenId===id&&x.tarih).map(x=>exactReminder('sinav',`Yazılı Sınav: ${x.ders||''} ${x.sinif||''}`.trim(),x.saat?`Saat: ${x.saat}`:'',dayDiff(x.tarih),x.id)).filter(x=>x.gunFarki>=0&&x.gunFarki<=days)}
/* Yıllık / BEP planı sınıf bazında bağımsız atanabilir: geçerli olmayan plan hatırlatma ve kontrol listesi hesabına girmez. */
function planOff(type,row,i){return type==='bepPlani'&&(i===0?row?.yillikPlanVar===false:i===1?row?.bepPlanVar===false:false)}
function linkedTeacherIds(row){if(Array.isArray(row?.ogretmenIdler))return row.ogretmenIdler;if(row?.ogretmenId)return[row.ogretmenId];return[]}
function linkedDate(type,row,index){if(!row)return null;if(type==='zumre'||type==='sok')return row[`tarih${index+1}`]||null;if(type==='sosyalKulupler'){if(index===0)return row.yillikPlanTarihi||null;if(index===1)return row.toplumHizmetiTarihi||null;const short=MONTHLY.sosyalKulupler.aylar[index-2];return short?academicMonthDeadline(short):null}if(type==='rehberlik'){if(index===0)return row.yillikPlanTarihi||null;const short=MONTHLY.rehberlik.aylar[index-1];return short?academicMonthDeadline(short):null}if(type==='bepPlani')return index===0?(row.yillikDersPlaniTarihi||null):(row.bepPlaniTarihi||null);if(type==='maarifRapor'){const short=MONTHLY.maarifRapor.aylar[index];return short?academicMonthDeadline(short):null}if(type==='belirliGunler')return row.tarihBaslangic||null;return row.tarih||row.sonTarih||null}
function itemTargetsTeacher(item,id){if(item.baglıEvrak){const ids=item.baglıEvrak.kayitIdler||(item.baglıEvrak.kayitId?[item.baglıEvrak.kayitId]:[]);return ids.some(rid=>linkedTeacherIds(arr(item.baglıEvrak.tip).find(x=>x.id===rid)).includes(id))}/* Kimin yapacağı okul verisinden canlı çözülür (okul-gorevleri.js): sınıf rehberi, zümre başkanı, kademe, branş… */const G=window.OkulGorevleri;return G?G.kapsar(G.normalize(item),id):true}
function scanChecklists(id,days){const out=[];for(const list of arr('kontrolListeleri').filter(x=>x.yayinda!==false)){const complete=new Set((arr('kontrolListeTamamlama').find(x=>x.id===`${id}_${list.id}`||x.ogretmenId===id&&x.listeId===list.id)?.tamamlananMaddeIdler)||[]);for(const item of list.maddeler||[]){if(!itemTargetsTeacher(item,id))continue;let target=item.tarih,done=complete.has(item.id);if(item.baglıEvrak){const ids=item.baglıEvrak.kayitIdler||(item.baglıEvrak.kayitId?[item.baglıEvrak.kayitId]:[]),indices=item.baglıEvrak.kontrolIndexler||(item.baglıEvrak.kontrolIndex!==undefined?[item.baglıEvrak.kontrolIndex]:[]),row=ids.map(rid=>arr(item.baglıEvrak.tip).find(x=>x.id===rid)).find(x=>x&&linkedTeacherIds(x).includes(id));if(!row)continue;const relevant=indices.length?indices:[0];const live=relevant.filter(i=>!planOff(item.baglıEvrak.tip,row,i));done=live.every(i=>(row.kontroller||[])[i]);target=live.map(i=>linkedDate(item.baglıEvrak.tip,row,i)).filter(Boolean).sort()[0]||null}if(!target||done)continue;const diff=dayDiff(target);if(diff<=days)out.push(exactReminder('kontrolListesi',`Kontrol Listesi: ${list.ad||'Liste'}`,item.metin||'',diff))}}return out}
function periodicEditor(){return !!(window.PermissionService?.can?.('management.periodic.edit','edit')||window.PermissionService?.can?.('management.periodic','edit')||globalThis.duzenleyebilir?.('periyodikIsler'))}
function scanPeriodic(days){if(!periodicEditor())return[];return arr('periyodikIsler').filter(x=>!x.tamamlandi&&(x.bitis||x.baslangic)).map(x=>({x,diff:dayDiff(x.bitis||x.baslangic),hg:Number.isFinite(Number(x.hatirlatGun))?Number(x.hatirlatGun):3})).filter(r=>r.hg>0&&r.diff>=-90&&r.diff<=Math.max(r.hg,days>6?days:0)).map(r=>exactReminder('periyodik',`Aylık İş: ${r.x.isAdi||'İş'}`,`Son gün: ${String(r.x.bitis||r.x.baslangic).slice(0,10).split('-').reverse().join('.')}`,r.diff))}
let periodicAutoDone='';
async function periodicAutoGenerate(){
  const ay=isoToday().slice(0,7);
  if(periodicAutoDone===ay||!periodicEditor())return;
  try{
    /* Üretim/birleştirme tek yerde (PeriyodikService): önce sunucudaki güncel şablon ve işler çekilir; çekilemezse üretilmez, sonraki denemede yeniden bakılır. */
    await window.AppLoader?.load?.('management');
    const r=await window.PeriyodikService?.otomatikCalistir?.();
    if(r?.taze)periodicAutoDone=ay;
  }catch(e){console.warn('[Aylık işler]',e?.message||e)}
}
function collectRemindersRaw(daysOverride=null){const id=teacherId(),days=Number.isFinite(Number(daysOverride))?Math.max(0,Number(daysOverride)):(Number(reminderSettings().gunSayisi)||3);if(!id)return scanPeriodic(days).sort((a,b)=>a.gunFarki-b.gunFarki);return[...scanTasks(id,days),...scanDocuments(id,days),...scanDuty(id),...scanMonthly(id,days),...scanPeriods(id,days),...scanOneOff(id,days),...scanSpecialDays(id,days),...scanExams(id,days),...scanChecklists(id,days),...scanPeriodic(days)].filter(x=>Number.isFinite(x.gunFarki)).sort((a,b)=>a.gunFarki-b.gunFarki)}
function collectReminders(daysOverride=null){const days=Number.isFinite(Number(daysOverride))?Math.max(0,Number(daysOverride)):(Number(reminderSettings().gunSayisi)||3),list=collectRemindersRaw(daysOverride);return window.KorukTeacherReminderAcademicYear?.normalizeList?.(list,days)||list}
function holidayMode(){return window.SchoolLiveStatus?.status?.()?.mode==='holiday'}
async function reminderSnoozed(){const u=user().uid;if(!u||!window.KorukLocalFirst)return false;const until=await KorukLocalFirst.meta(u,'reminderSnoozeUntil');return Number(until||0)>Date.now()}
async function snoozeReminders(){const hours=Number(reminderSettings().erteleSaat)||4,u=user().uid;if(u&&window.KorukLocalFirst)await KorukLocalFirst.meta(u,'reminderSnoozeUntil',Date.now()+hours*3600000);closeReminderPopup()}
function closeReminderPopup(){const ov=document.getElementById('dashboardReminderModal');if(!ov)return;if(ov._reminderKeyHandler)document.removeEventListener('keydown',ov._reminderKeyHandler);ov.remove()}
const REMINDER_KIND_META=Object.freeze({
  gorev:{icon:'✅',label:'Görev',tone:'task'},
  evrak:{icon:'📄',label:'Evrak',tone:'document'},
  nobet:{icon:'🛡️',label:'Nöbet',tone:'duty'},
  sosyalKulupler:{icon:'👥',label:'Sosyal Kulüp',tone:'club'},
  rehberlik:{icon:'🧭',label:'Rehberlik',tone:'guidance'},
  maarifRapor:{icon:'📊',label:'Maarif Raporu',tone:'report'},
  zumre:{icon:'👥',label:'Zümre',tone:'meeting'},
  sok:{icon:'🏫',label:'ŞÖK',tone:'meeting'},
  bepPlani:{icon:'📋',label:'BEP Planı',tone:'plan'},
  belirliGunler:{icon:'📅',label:'Belirli Gün',tone:'calendar'},
  kontrolListesi:{icon:'☑️',label:'Kontrol Listesi',tone:'checklist'},
  sinav:{icon:'📝',label:'Sınav',tone:'exam'},
  periyodik:{icon:'🔁',label:'Aylık İş',tone:'task'}
});
function reminderKind(r){return REMINDER_KIND_META[r?.kaynak]||{icon:'🔔',label:'Hatırlatma',tone:'default'}}
function reminderSummary(items){return{overdue:items.filter(x=>x.gunFarki<0).length,today:items.filter(x=>x.gunFarki===0).length,upcoming:items.filter(x=>x.gunFarki>0).length}}
function reminderStatus(r){if(r.gunFarki<0)return{label:`${Math.abs(r.gunFarki)} gün gecikti`,cls:'ka-badge--danger',state:'is-overdue'};if(r.gunFarki===0)return{label:'Bugün son gün',cls:'ka-badge--warning',state:'is-today'};return{label:`${r.gunFarki} gün kaldı`,cls:'',state:'is-upcoming'}}
function reminderChevron(){return'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>'}
function reminderCloseIcon(){return'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>'}
function openReminderPopup(items){
  closeReminderPopup();
  const settings=reminderSettings(),hours=Number(settings.erteleSaat)||4,summary=reminderSummary(items),ov=document.createElement('div');
  ov.id='dashboardReminderModal';
  ov.className='ka-modal-backdrop';
  ov.classList.add('ka-reminder-backdrop');
  ov.innerHTML=`<section class="ka-modal ka-reminder-modal" role="dialog" aria-modal="true" aria-labelledby="dashboardReminderTitle" aria-describedby="dashboardReminderDescription">
    <header class="ka-reminder-head">
      <span class="ka-reminder-head__mark">${bellSvg('bell')}</span>
      <div class="ka-reminder-head__copy"><small>ÖĞRETMEN HATIRLATMALARI</small><h2 id="dashboardReminderTitle">Hatırlatmalarınız</h2><p id="dashboardReminderDescription"><b>${esc(firstName())}</b>, ${items.length} işlemi gözden geçirmeniz gerekiyor.</p></div>
      <button class="ka-reminder-close" type="button" data-reminder-close aria-label="Hatırlatmaları kapat">${reminderCloseIcon()}</button>
    </header>
    <div class="ka-reminder-summary" aria-label="Hatırlatma özeti">
      <div class="is-overdue"><span>!</span><small>Geciken</small><strong>${summary.overdue}</strong></div>
      <div class="is-today"><span>●</span><small>Bugün</small><strong>${summary.today}</strong></div>
      <div class="is-upcoming"><span>→</span><small>Yaklaşan</small><strong>${summary.upcoming}</strong></div>
    </div>
    <div class="ka-reminder-list-head"><div><strong>Yapılacaklar</strong><small>Öncelikli olanlar listenin üstünde</small></div><b>${items.length}</b></div>
    <div class="ka-reminder-list" role="list">${items.map((r,i)=>{const status=reminderStatus(r),kind=reminderKind(r);return`<button class="ka-reminder-item ka-reminder-item--${kind.tone} ${status.state}" type="button" data-reminder-index="${i}" role="listitem"><span class="ka-reminder-item__icon" aria-hidden="true">${kind.icon}</span><span class="ka-reminder-item__copy"><small>${esc(kind.label)}</small><strong>${esc(r.baslik)}</strong>${r.altBaslik?`<span>${esc(r.altBaslik)}</span>`:''}</span><span class="ka-reminder-item__side"><b>${esc(status.label)}</b><i>${reminderChevron()}</i></span></button>`}).join('')}</div>
    <footer class="ka-reminder-footer">
      <button class="ka-reminder-snooze" type="button" data-reminder-snooze>${bellSvg('clock')}<span><strong>${hours} saat sonra</strong><small>Tekrar hatırlat</small></span></button>
      <button class="ka-btn ka-reminder-done" type="button" data-reminder-ok><span>✓</span> Tamam, gördüm</button>
    </footer>
  </section>`;
  document.body.appendChild(ov);
  const close=()=>closeReminderPopup();
  ov.querySelector('[data-reminder-close]').onclick=close;
  ov.querySelector('[data-reminder-ok]').onclick=close;
  ov.querySelector('[data-reminder-snooze]').onclick=snoozeReminders;
  ov.querySelectorAll('[data-reminder-index]').forEach(btn=>btn.onclick=()=>{const r=items[Number(btn.dataset.reminderIndex)];closeReminderPopup();r?.git?.()});
  ov.addEventListener('click',e=>{if(e.target===ov)close()});
  ov._reminderKeyHandler=e=>{if(e.key==='Escape')close()};
  document.addEventListener('keydown',ov._reminderKeyHandler);
  requestAnimationFrame(()=>ov.querySelector('[data-reminder-index]')?.focus({preventScroll:true}));
}
async function maybeShowReminders(){if(reminderShown||holidayMode()||await reminderSnoozed())return;const items=collectReminders();if(!items.length)return;reminderShown=true;openReminderPopup(items)}
async function prepareFoodData(){
 if(!window.SyncEngine||!window.COL?.yemekMenuleri)return;
 try{
  window.SyncEngine.register?.('yemekMenuleri',window.COL.yemekMenuleri);
  await window.SyncEngine.localHydrate?.(['yemekMenuleri']);
  if(navigator.onLine&&typeof window.SyncEngine.sync==='function'){
   await window.SyncEngine.sync(['yemekMenuleri']);
  }else{
   window.SyncEngine.schedule?.(120);
  }
 }catch(e){
  console.warn('[Dashboard/Food]',e?.message||e);
  window.SyncEngine.schedule?.(120);
 }
}
async function prepareReminderData(){if(!window.SyncEngine||!window.COL)return;const types=[];for(const[type,colKey]of Object.entries(REMINDER_DEFS)){const col=COL[colKey];if(!col)continue;SyncEngine.register(type,col);types.push(type)}if(COL.toplantiCizelgesi){SyncEngine.register('toplantiCizelgesi',COL.toplantiCizelgesi);types.push('toplantiCizelgesi')}if(types.length){await SyncEngine.localHydrate([...new Set(types)]);SyncEngine.schedule(120)}}
function render(){
  if(!mounted)return;
  const root=document.querySelector('[data-dashboard-module]');if(!root)return;
  const parent=root.parentElement||document.getElementById('v2ModuleRoot'),signature=cardSignature(cards()),role=roleKey();
  /* Kart dizisi ya da rol değiştiyse sayfa baştan kurulur; aksi halde yalnız değişen öğeler yazılır (DomPatch):
     görüntüler, animasyonlar, kaydırma konumu ve dinleyiciler korunur, ana sayfa her veri değişikliğinde titremez. */
  if(root.dataset.cardSignature!==signature||root.dataset.dashboardRole!==role){parent.innerHTML=shell();bindPresentation(parent)}
  else window.DomPatch.apply(parent,shell(),{eklenince:bindPresentation});
  stabilizeNewsTicker(parent);refreshHeroLive();lastLiveRenderKey=liveRenderKey(window.SchoolLiveStatus?.status?.()||{});
}
function queueRender(){
  if(!mounted)return;
  if(scrolling){pendingRender=true;return}
  // Yenileme/senkronizasyon sırasında birçok AppStore bildirimi peş peşe gelir.
  // Her bildirimi ayrı ayrı render etmek ana ekranın titremesine neden olur.
  // Debounce ile son veri değişikliğinden sonra tek bir render yap.
  if(renderTimer){clearTimeout(renderTimer);renderTimer=0}
  renderTimer=setTimeout(()=>{
    renderTimer=0;
    if(!mounted||scrolling)return;
    if(renderFrame)return;
    renderFrame=requestAnimationFrame(()=>{
      renderFrame=0;
      if(mounted&&!scrolling)render();
    });
  },350);
}
function subscribe(){unsubs.forEach(f=>{try{f()}catch(_){}});unsubs=[];const base=['data.yemekMenuleri','data.ogretmenler','data.dersProgrami','data.siniflar','data.veliler','data.servisler','data.hatirlaticilar','data.gorevler','data.sinavlar','data.denemeSinavlari','data.duyurular','data.haberler','data.anketler','data.nobetAtamalari','data.nobetYerleri','data.ogretmenIzinleri','data.notlar','data.yillikPlanTanimlari','data.ogretmenYillikPlanSecimleri','data.okulBilgileri','data.appConfig','data.toplantiCizelgesi','data.belirliGunler','data.ogretmenIzinleri','session.user'],paths=[...new Set([...base,...Object.keys(REMINDER_DEFS).map(t=>'data.'+t)])];paths.forEach(p=>{const u=window.AppStore?.subscribe?.(p,queueRender);if(u)unsubs.push(u)})}
function liveRenderKey(live){return[ live?.mode||'',live?.remainingDays??'',live?.openingDate||'' ].join('|')}
const liveTickHandler=e=>{const live=e?.detail||window.SchoolLiveStatus?.status?.()||{},key=liveRenderKey(live);if(key!==lastLiveRenderKey){lastLiveRenderKey=key;queueRender();return}refreshHeroLive(live)};
function mount(root=document.getElementById('v2ModuleRoot')){if(!root)return Promise.resolve(false);if(mounted&&root.querySelector('[data-dashboard-module]'))return mountPromise||Promise.resolve(true);if(mountPromise)return mountPromise;mounted=true;mountPromise=(async()=>{root.innerHTML=shell();bindPresentation(root);await prepareFoodData();await prepareReminderData();if(!mounted)return false;subscribe();render();clearInterval(trialTimer);trialTimer=setInterval(()=>{refreshTrialTimers();refreshExamCountdowns()},1000);startCarousels();window.removeEventListener('koruk:school-live-tick',liveTickHandler);window.addEventListener('koruk:school-live-tick',liveTickHandler);if(backTopHandler)window.removeEventListener('scroll',backTopHandler);backTopHandler=()=>{document.querySelector('[data-dash-backtop]')?.classList.toggle('is-visible',window.scrollY>520);scrolling=true;clearTimeout(scrollIdleTimer);scrollIdleTimer=setTimeout(()=>{scrolling=false;if(pendingRender){pendingRender=false;queueRender()}},150)};window.addEventListener('scroll',backTopHandler,{passive:true});document.querySelector('[data-dash-backtop]')?.classList.toggle('is-visible',window.scrollY>520);requestAnimationFrame(()=>maybeShowReminders());[0,6000,25000].forEach(t=>setTimeout(periodicAutoGenerate,t));return true})().finally(()=>{mountPromise=null});return mountPromise}
function unmount(){mounted=false;mountPromise=null;if(renderFrame)cancelAnimationFrame(renderFrame);renderFrame=0;if(renderTimer)clearTimeout(renderTimer);renderTimer=0;clearInterval(trialTimer);trialTimer=null;stopCarousels();if(backTopHandler)window.removeEventListener('scroll',backTopHandler);backTopHandler=null;clearTimeout(scrollIdleTimer);scrollIdleTimer=null;scrolling=false;pendingRender=false;lastLiveRenderKey='';window.removeEventListener('koruk:school-live-tick',liveTickHandler);closeReminderPopup();unsubs.forEach(f=>{try{f()}catch(_){}});unsubs=[]}
window.DashboardModule={yemekGorseli,mount,unmount,render,trialBoardHtml,trialBoardKey,refreshTrialTimers,collectReminders,maybeShowReminders,prepareReminderData,meetingUpcomingRows};
window.uygulamaBaslat=function(){window.AppLoader?.load?.('dashboard').then(()=>mount()).catch(e=>console.warn('[Dashboard]',e?.message||e))};
window.addEventListener('koruk:module-ready',e=>{if(e.detail?.name==='dashboard')mount()});
for(const ev of ['koruk:app-config-changed','koruk:nav-role-changed','koruk:permissions-changed'])window.addEventListener(ev,()=>{if(mounted)requestAnimationFrame(render)});
})();
